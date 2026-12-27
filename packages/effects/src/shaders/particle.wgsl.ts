// Particle positions, spawn uv and slot ids work with y up, as in the
// earlier GLSL version, so the noise field and spawn hashes stay as they were.
import { WGSL_CURL_NOISE } from "./_curl-noise.wgsl.js";
import {
    WGSL_PARTICLE_FRAGMENT,
    WGSL_PARTICLE_VARYINGS,
    WGSL_TRAIL_COMPOSITE,
} from "./_particle.wgsl.js";

// One point per spawn entry (slotId, uvX, uvY, dirAngle), drawn on the
// slot's state texel. Unused entries are moved outside clip space.
const SPAWN_VERTEX = /* wgsl */ `
struct SpawnOut {
    @builtin(position) position: vec4f,
    @location(0) spawn: vec4f,
};

@vertex
fn vs(@location(0) position: f32) -> SpawnOut {
    var out: SpawnOut;
    let idx = i32(position);
    if (idx >= u.uSpawnCount) {
        out.position = vec4f(2.0, 2.0, 2.0, 1.0);
        out.spawn = vec4f(0.0);
        return out;
    }
    let size = i32(u.uSpawnTexSize.x);
    let s = textureLoad(uSpawnTex, vec2i(idx % size, idx / size), 0);
    let slot = i32(s.x);
    let stateWidth = i32(u.stateSize.x);
    let t = vec2f(f32(slot % stateWidth), f32(slot / stateWidth));
    out.position = vec4f((t + 0.5) / u.stateSize * 2.0 - 1.0, 0.0, 1.0);
    out.spawn = s;
    return out;
}
`;

// One struct for all three spawn passes, so their vertex stages are the
// same shader and WebGL compiles it once.
const SPAWN_UNIFORMS = /* wgsl */ `
struct Uniforms {
    uSpawnTexSize: vec2f,
    stateSize: vec2f,
    uSpawnCount: i32,
    alphaThreshold: f32,
    colorMix: f32,
    color: vec3f,
    lifeJitterRange: vec2f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var uSpawnTex: texture_2d<f32>;
`;

export const wgsl = {
    // age 2 keeps every slot dead until a spawn writes it.
    initPos: /* wgsl */ `
@fragment
fn main() -> @location(0) vec4f {
    return vec4f(0.0, 0.0, 0.0, 2.0);
}
`,

    initZero: /* wgsl */ `
@fragment
fn main() -> @location(0) vec4f {
    return vec4f(0.0);
}
`,

    // Moves live particles from the radial spawn impulse into the curl field as they age.
    advect: /* wgsl */ `
struct Uniforms {
    elementPixel: vec2f,
    time: f32,
    dt: f32,
    noiseSpeed: f32,
    emitSpeed: f32,
    noiseDelay: f32,
    noiseScale: f32,
    noiseAnimation: f32,
    speedDecay: f32,
    life: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var posTex: texture_2d<f32>;
@group(0) @binding(2) var colorTex: texture_2d<f32>;
@group(0) @binding(3) var velTex: texture_2d<f32>;
${WGSL_CURL_NOISE}
@fragment
fn main(@builtin(position) fragPos: vec4f) -> @location(0) vec4f {
    let texel = vec2i(floor(fragPos.xy));
    let s = textureLoad(posTex, texel, 0);
    var age = s.w;
    if (age >= 1.0) {
        return s;
    }

    let curlV = sampleCurl(s.xyz, u.elementPixel, u.noiseScale, u.time * u.noiseAnimation);

    // velTex.xy is a unit direction in px; scale to uv so the blast is round on any aspect.
    let radialDirPx = textureLoad(velTex, texel, 0).xy;
    let shortAxis = min(u.elementPixel.x, u.elementPixel.y);
    let radialV = vec3f(radialDirPx * shortAxis / max(u.elementPixel, vec2f(1.0)), 0.0);

    var blend = 1.0;
    if (u.noiseDelay > 0.0) {
        blend = smoothstep(0.0, u.noiseDelay, age);
    }
    let v = mix(radialV * u.emitSpeed, curlV * u.noiseSpeed, blend);

    let taper = pow(clamp(1.0 - age, 0.0, 1.0), u.speedDecay);
    let pos = s.xyz + v * u.dt * taper;

    let lifeMul = max(textureLoad(colorTex, texel, 0).w, 1e-3);
    age += u.dt / (max(u.life, 1e-3) * lifeMul);

    return vec4f(pos, age);
}
`,

    // Spawn uv is on the element; spawns where src is transparent are born dead.
    spawnPos: /* wgsl */ `
${SPAWN_UNIFORMS}@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var srcSampler: sampler;
${SPAWN_VERTEX}
@fragment
fn fs(in: SpawnOut) -> @location(0) vec4f {
    let spawnUv = in.spawn.yz;
    let inside = step(vec2f(0.0), spawnUv) * step(spawnUv, vec2f(1.0));
    let visible = inside.x * inside.y;
    let c = clamp(spawnUv, vec2f(0.0), vec2f(1.0));
    let a = textureSampleLevel(src, srcSampler, vec2f(c.x, 1.0 - c.y), 0.0).a * visible;
    if (a < u.alphaThreshold) {
        return vec4f(0.0, 0.0, 0.0, 2.0);
    }
    return vec4f(spawnUv, 0.0, 0.0);
}
`,

    // Color, and a life multiplier hashed from the spawn entry in w.
    spawnColor: /* wgsl */ `
${SPAWN_UNIFORMS}@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var srcSampler: sampler;
${SPAWN_VERTEX}
@fragment
fn fs(in: SpawnOut) -> @location(0) vec4f {
    let uv = clamp(in.spawn.yz, vec2f(0.0), vec2f(1.0));
    let c = textureSampleLevel(src, srcSampler, vec2f(uv.x, 1.0 - uv.y), 0.0);
    // hash21 inline, so the vertex stage matches the other spawn passes.
    let p = in.spawn.yz + vec2f(in.spawn.x) * 1.7;
    let h = fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453);
    let lifeJitter = mix(u.lifeJitterRange.x, u.lifeJitterRange.y, h);
    // Unpremultiply; the particle shader multiplies by alpha.
    let rgb = select(vec3f(0.0), c.rgb / c.a, c.a > 0.0);
    return vec4f(mix(rgb, u.color, u.colorMix), lifeJitter);
}
`,

    // Unit direction in px from the spawn angle; screen spawns (angle -1) get none.
    spawnVel: /* wgsl */ `
${SPAWN_UNIFORMS}${SPAWN_VERTEX}
@fragment
fn fs(in: SpawnOut) -> @location(0) vec4f {
    let theta = in.spawn.w;
    let dir = select(vec2f(0.0), vec2f(cos(theta), sin(theta)), theta >= 0.0);
    return vec4f(dir, 0.0, 0.0);
}
`,

    particle: /* wgsl */ `
struct Uniforms {
    contentRectUv: vec4f,
    stateSize: vec2f,
    elementPixel: vec2f,
    pointSize: f32,
    particleCount: i32,
    alpha: f32,
    alphaDecay: f32,
    fadeIn: f32,
    fog: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var posTex: texture_2d<f32>;
@group(0) @binding(2) var colorTex: texture_2d<f32>;
${WGSL_PARTICLE_VARYINGS}
fn culled() -> VertexOut {
    var out: VertexOut;
    out.position = vec4f(2.0, 2.0, 2.0, 1.0);
    out.corner = vec2f(0.0);
    out.color = vec4f(0.0);
    return out;
}

@vertex
fn vs(
    @location(0) position: vec2f,
    @builtin(instance_index) instance: u32,
) -> VertexOut {
    let id = i32(instance);
    if (id >= u.particleCount) {
        return culled();
    }
    let size = vec2i(u.stateSize);
    let texel = vec2i(id % size.x, size.y - 1 - id / size.x);
    let s = textureLoad(posTex, texel, 0);
    let c = textureLoad(colorTex, texel, 0);

    let age = s.w;
    // Rise to 1 at age fadeIn, then a pow-shaped fall to 0 at age 1.
    var rise = 1.0;
    if (u.fadeIn > 0.0) {
        rise = smoothstep(0.0, u.fadeIn, age);
    }
    let fall = pow(max(1.0 - age, 0.0), u.alphaDecay);
    let lifeAlpha = rise * fall;
    if (lifeAlpha <= 0.0) {
        return culled();
    }

    var fogFactor = 1.0;
    if (u.fog > 0.0) {
        fogFactor = mix(1.0, smoothstep(1.0, -0.5, s.z), u.fog);
    }

    let bufferUv = u.contentRectUv.xy + vec2f(s.x, 1.0 - s.y) * u.contentRectUv.zw;
    let ndcPos = vec2f(bufferUv.x * 2.0 - 1.0, 1.0 - bufferUv.y * 2.0);

    let bufferPixel = u.elementPixel / max(u.contentRectUv.zw, vec2f(1e-6));
    let ndcOffset = position * u.pointSize * 2.0 / bufferPixel;

    var out: VertexOut;
    out.position = vec4f(ndcPos + ndcOffset, 0.0, 1.0);
    out.corner = position;
    out.color = vec4f(c.rgb, lifeAlpha * u.alpha * fogFactor);
    return out;
}
${WGSL_PARTICLE_FRAGMENT}
`,

    trailComposite: WGSL_TRAIL_COMPOSITE,

    // Trail over the source. The trail covers the canvas, so mask src outside the element.
    output: /* wgsl */ `
struct Uniforms {
    srcOpacity: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@group(0) @binding(3) var trail: texture_2d<f32>;
@group(0) @binding(4) var trailSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f, @location(2) uvSrc: vec2f) -> @location(0) vec4f {
    let inside = step(vec2f(0.0), uvSrc) * step(uvSrc, vec2f(1.0));
    let srcMask = inside.x * inside.y;
    let base = textureSample(src, srcSampler, clamp(uvSrc, vec2f(0.0), vec2f(1.0)))
        * u.srcOpacity * srcMask;
    let t = textureSample(trail, trailSampler, uv);
    return vec4f(base.rgb * (1.0 - t.a) + t.rgb, max(base.a, t.a));
}
`,
};
