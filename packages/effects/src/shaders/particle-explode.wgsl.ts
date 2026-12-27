// Particle positions and slot ids work with y up, as in the earlier GLSL
// version, so the spawn hashes and the noise field stay as they were.
import { LIFE_JITTER_MAX, LIFE_JITTER_MIN } from "../_curl-noise.js";
import { WGSL_CURL_NOISE } from "./_curl-noise.wgsl.js";
import {
    WGSL_COPY,
    WGSL_HASH,
    WGSL_PARTICLE_FRAGMENT,
    WGSL_PARTICLE_VARYINGS,
    WGSL_TRAIL_COMPOSITE,
} from "./_particle.wgsl.js";

// Slot uv (texel center, y up) and slot id from the fragment position.
const SLOT = /* wgsl */ `
fn slotUv(pos: vec4f, stateSize: vec2f) -> vec2f {
    let pix = floor(pos.xy);
    return (vec2f(pix.x, stateSize.y - 1.0 - pix.y) + 0.5) / stateSize;
}
fn slotId(slot: vec2f, stateSize: vec2f) -> f32 {
    let pix = vec2i(floor(slot * stateSize));
    return f32(pix.y * i32(stateSize.x) + pix.x);
}
fn spawnUv(slot: vec2f) -> vec2f {
    return vec2f(hash21(slot * 31.7 + 11.13), hash21(slot * 73.13 + 7.71));
}
`;

export const wgsl = {
    // On burst, slots below count spawn at a hashed point on the element and
    // the rest die (age 2). Otherwise advect by curl and an outward push.
    updatePos: /* wgsl */ `
struct Uniforms {
    stateSize: vec2f,
    elementPixel: vec2f,
    time: f32,
    dt: f32,
    noiseSpeed: f32,
    noiseScale: f32,
    noiseAnimation: f32,
    speedDecay: f32,
    outwardBias: f32,
    duration: f32,
    count: f32,
    uBurst: i32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var posTex: texture_2d<f32>;
${WGSL_HASH}
${WGSL_CURL_NOISE}
${SLOT}
@fragment
fn main(@builtin(position) fragPos: vec4f) -> @location(0) vec4f {
    let slot = slotUv(fragPos, u.stateSize);
    if (u.uBurst == 1) {
        if (slotId(slot, u.stateSize) >= u.count) {
            return vec4f(0.0, 0.0, 0.0, 2.0);
        }
        let z0 = (hash21(slot * 53.7 + 0.81) - 0.5) * 0.02;
        return vec4f(spawnUv(slot), z0, 0.0);
    }

    let s = textureLoad(posTex, vec2i(floor(fragPos.xy)), 0);
    var age = s.w;
    if (age >= 1.0) {
        return s;
    }

    let vNoise = sampleCurl(s.xyz, u.elementPixel, u.noiseScale, u.time * u.noiseAnimation);
    let outward = vec3f(s.xy - vec2f(0.5), s.z) * u.outwardBias;

    let taper = pow(clamp(1.0 - age, 0.0, 1.0), u.speedDecay);
    let pos = s.xyz + (vNoise + outward) * u.noiseSpeed * u.dt * taper;

    let lifespanScale = mix(
        ${LIFE_JITTER_MIN.toFixed(4)},
        ${LIFE_JITTER_MAX.toFixed(4)},
        hash21(slot * 91.7 + 1.234),
    );
    age += u.dt / max(u.duration * lifespanScale, 1e-3);

    return vec4f(pos, age);
}
`,

    // Burst only: slots below count take the source color at their spawn point.
    burstColor: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    stateSize: vec2f,
    count: f32,
    color: vec3f,
    colorMix: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
${WGSL_HASH}
${SLOT}
@fragment
fn main(@builtin(position) fragPos: vec4f) -> @location(0) vec4f {
    let slot = slotUv(fragPos, u.stateSize);
    let spawn = spawnUv(slot);
    let sampleUv = u.srcRectUv.xy + vec2f(spawn.x, 1.0 - spawn.y) * u.srcRectUv.zw;
    let c = textureSampleLevel(src, srcSampler, sampleUv, 0.0);
    if (slotId(slot, u.stateSize) >= u.count) {
        return vec4f(0.0);
    }
    // Unpremultiply; the particle shader multiplies by alpha.
    let rgb = select(vec3f(0.0), c.rgb / c.a, c.a > 0.0);
    return vec4f(mix(rgb, u.color, u.colorMix), c.a);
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
    // Quarter-cosine fade from 1 at trigger to 0 at age 1; alphaDecay shapes it.
    var lifeAlpha = 0.0;
    if (age >= 0.0 && age < 1.0) {
        lifeAlpha = pow(cos(age * 1.5707963), u.alphaDecay);
    }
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
    out.color = vec4f(c.rgb, c.a * lifeAlpha * u.alpha * fogFactor);
    return out;
}
${WGSL_PARTICLE_FRAGMENT}
`,

    trailComposite: WGSL_TRAIL_COMPOSITE,

    // Particles only: the element stays hidden after the burst until reset().
    output: WGSL_COPY,
};
