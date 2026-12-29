// Shaders of SwirlParticleEffect (see ../swirl-particle.ts).
// The camera works in buffer px with y up, so particle clip positions need no flip.
import {
    SD2_UNIFORMS,
    sd2Bindings,
    WGSL_EXTRUDE,
    WGSL_SD2,
} from "./_silhouette.wgsl.js";

// Past positions kept per particle. The trail is TRAIL_SAMPLES segments:
// current position → newest sample → … → oldest sample, cut at `streak`.
export const TRAIL_SAMPLES = 6;
// The history slots are tiled in one atlas render target.
export const HIST_COLS = Math.ceil(Math.sqrt(TRAIL_SAMPLES));
export const HIST_ROWS = Math.ceil(TRAIL_SAMPLES / HIST_COLS);
// Generations wrap at this, so they stay exact in a 16-bit float
// (integers up to 2048 are) and fit the trail's respawn check. The
// generation of a particle's first life after an `intro` is GEN_WRAP
// itself, which the wrap never reaches: that life is shortened (see
// lifeOf), and the next generation is 1.
export const GEN_WRAP = 1024;
// The first life after an `intro` is uniform in [FIRST_LIFE_MIN, 1] ×
// the particle's life, close to the life a particle has left at a random
// moment of the steady flow. So the deaths, and the wisps peeling off,
// keep their steady rate after the intro instead of coming in waves.
// Kept above 0 so no life is 0 s long.
export const FIRST_LIFE_MIN = 0.05;
// Push speed at the pointer, in radii (at the particle's depth) per
// second, at pointerStrength 1.
export const REPEL_K = 4;
// Texels of the baked palette gradient.
export const PALETTE_SIZE = 256;
// Brightness above which pixels bloom: only the HDR sparkles reach it.
export const BLOOM_THRESHOLD = 1.0;

const f = (v: number, digits = 1) => v.toFixed(digits);

// Ashima / Stefan Gustavson 3D simplex noise with analytic gradient (MIT).
// Returns (gradient, value).
const NOISE = /* wgsl */ `
fn mod289v3(x: vec3f) -> vec3f { return x - floor(x * (1.0 / 289.0)) * 289.0; }
fn mod289v4(x: vec4f) -> vec4f { return x - floor(x * (1.0 / 289.0)) * 289.0; }
fn permute(x: vec4f) -> vec4f { return mod289v4(((x * 34.0) + 10.0) * x); }
fn taylorInvSqrt(r: vec4f) -> vec4f { return 1.79284291400159 - 0.85373472095314 * r; }

fn snoiseGrad(v: vec3f) -> vec4f {
    let C = vec2f(1.0 / 6.0, 1.0 / 3.0);
    let D = vec4f(0.0, 0.5, 1.0, 2.0);
    var i = floor(v + dot(v, C.yyy));
    let x0 = v - i + dot(i, C.xxx);
    let g = step(x0.yzx, x0.xyz);
    let l = 1.0 - g;
    let i1 = min(g.xyz, l.zxy);
    let i2 = max(g.xyz, l.zxy);
    let x1 = x0 - i1 + C.xxx;
    let x2 = x0 - i2 + C.yyy;
    let x3 = x0 - D.yyy;
    i = mod289v3(i);
    let p = permute(permute(permute(
                i.z + vec4f(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4f(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4f(0.0, i1.x, i2.x, 1.0));
    let n_ = 0.142857142857;
    let ns = n_ * D.wyz - D.xzx;
    let j = p - 49.0 * floor(p * ns.z * ns.z);
    let x_ = floor(j * ns.z);
    let y_ = floor(j - 7.0 * x_);
    let x = x_ * ns.x + ns.yyyy;
    let y = y_ * ns.x + ns.yyyy;
    let h = 1.0 - abs(x) - abs(y);
    let b0 = vec4f(x.xy, y.xy);
    let b1 = vec4f(x.zw, y.zw);
    let s0 = floor(b0) * 2.0 + 1.0;
    let s1 = floor(b1) * 2.0 + 1.0;
    let sh = -step(h, vec4f(0.0));
    let a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    let a1 = b1.xzyw + s1.xzyw * sh.zzww;
    var p0 = vec3f(a0.xy, h.x);
    var p1 = vec3f(a0.zw, h.y);
    var p2 = vec3f(a1.xy, h.z);
    var p3 = vec3f(a1.zw, h.w);
    let norm = taylorInvSqrt(vec4f(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    let m = max(0.5 - vec4f(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), vec4f(0.0));
    let m2 = m * m;
    let m4 = m2 * m2;
    let pdotx = vec4f(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3));
    let temp = m2 * m * pdotx;
    var gradient = -8.0 * (temp.x * x0 + temp.y * x1 + temp.z * x2 + temp.w * x3);
    gradient += m4.x * p0 + m4.y * p1 + m4.z * p2 + m4.w * p3;
    gradient *= 105.0;
    return vec4f(gradient, 105.0 * dot(m4, pdotx));
}
`;

const HASH = /* wgsl */ `
fn pcg(v: u32) -> u32 {
    let s = v * 747796405u + 2891336453u;
    let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
    return (w >> 22u) ^ w;
}
fn rnd(v: u32) -> f32 {
    return f32(pcg(v)) * (1.0 / 4294967296.0);
}
`;

// Spawn points are a pure function of (id, generation), so the colour
// pass can find where a particle was born without storing it.
const SPAWN_UNIFORMS = /* wgsl */ `
    spawnSize: i32,
    // Share of births on the side wall, by area at the current depth.
    spawnSideShare: f32,`;

const SPAWN = /* wgsl */ `
fn spawnKey(id: u32, gen: f32) -> u32 {
    return pcg(id ^ (u32(gen) * 2654435769u));
}

// xy = world position, z = position along the depth / halfDepth (-1..1).
// The first half of the points are on the side wall, the second on the caps.
fn spawnPoint(key: u32) -> vec4f {
    let half_ = u.spawnSize * u.spawnSize / 2;
    let side = f32(key & 0xffffu) < u.spawnSideShare * 65536.0;
    let idx = i32((key >> 16u) % u32(half_)) + select(half_, 0, side);
    return textureLoad(spawnTex, vec2i(idx % u.spawnSize, idx / u.spawnSize), 0);
}
`;

// State: pos = xyz + age / life (0..1; < 0 while waiting to be born in
// an intro), vel = xyz + generation (wraps at GEN_WRAP). Both stay
// meaningful in 16-bit float targets.
const sim = /* wgsl */ `
struct Uniforms {
${SD2_UNIFORMS}
${SPAWN_UNIFORMS}
    stateWidth: i32,
    // Ids at or past \`count\` are not drawn and keep their state.
    count: i32,
    // 1: respawn every particle. 2: the state grew; copy the first
    // \`oldCount\` particles from the old, \`oldWidth\` wide state, respawn the rest.
    reset: i32,
    // Seconds over which respawned particles are born; 0: all at once.
    intro: f32,
    oldWidth: i32,
    oldCount: i32,
    // 1: the state targets are 16-bit floats.
    halfState: i32,
    frameSeed: i32,
    lifeMean: f32,
    time: f32,
    dt: f32,
    swirl: f32,
    curl: f32,
    curlScale: f32,
    speed: f32,
    attract: f32,
    peel: f32,
    // Pointer repel: strength × fade (0 = off), the smoothed pointer and the
    // radius in buffer px, and the camera that draws the particles.
    repelForce: f32,
    repelPx: vec2f,
    repelRadiusPx: f32,
    viewRot: mat3x3f,
    camDist: f32,
    focalPx: f32,
    eye: vec2f,
    principalPx: vec2f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
${sd2Bindings(1)}
@group(0) @binding(3) var spawnTex: texture_2d<f32>;
@group(0) @binding(4) var posTex: texture_2d<f32>;
@group(0) @binding(5) var velTex: texture_2d<f32>;
@group(0) @binding(6) var oldPosTex: texture_2d<f32>;
@group(0) @binding(7) var oldVelTex: texture_2d<f32>;

struct Out {
    @location(0) pos: vec4f,
    @location(1) vel: vec4f,
};

${HASH}
${NOISE}
${WGSL_SD2}
${WGSL_EXTRUDE}
${SPAWN}

fn lifeOf(id: u32, gen: f32) -> f32 {
    var life = u.lifeMean * mix(0.6, 1.4, rnd(id * 1664525u + u32(gen) * 1013904223u + 7u));
    // The first life after an intro is cut short at random, so the
    // particles born together die over a whole life, not together.
    if (gen >= ${f(GEN_WRAP)}) {
        life *= mix(${f(FIRST_LIFE_MIN, 2)}, 1.0, rnd(id * 40503u + 23u));
    }
    return life;
}

// Round onto the 16-bit float grid, up or down at random. In 16-bit
// state targets, a step smaller than half a step of the grid would
// otherwise round away every frame: the particle would never die or
// move. This way the steps add up on average.
fn roundHalf(x: f32, r: f32) -> f32 {
    let e = exp2(floor(log2(max(abs(x), 6.2e-5))) - 10.0);
    return floor(x / e + r) * e;
}

fn spawn(id: u32, gen: f32) -> vec3f {
    let key = spawnKey(id, gen);
    let s = spawnPoint(key);
    let p = vec3f(s.xy, s.z * u.halfDepth);
    // A thin fuzzy layer instead of an exact shell.
    let d = sdf3(p);
    return p + d.yzw * (rnd(key + 11u) * 0.012 - d.x);
}

@fragment
fn main(@builtin(position) position: vec4f) -> Out {
    let texel = vec2i(position.xy);
    let i = texel.y * u.stateWidth + texel.x;
    let id = u32(i);

    if (u.reset == 2 && i < u.oldCount) {
        let o = vec2i(i % u.oldWidth, i / u.oldWidth);
        return Out(textureLoad(oldPosTex, o, 0), textureLoad(oldVelTex, o, 0));
    }
    if (u.reset != 0) {
        if (u.intro > 0.0) {
            // Born at a random moment in the next \`intro\` seconds: until
            // then the age is negative and the particle waits, undrawn.
            // The births speed up (the share born by time t is
            // (t / intro)²): a few particles already show the whole
            // shape, so a steady rate would look done a third of the way in.
            let gen0 = ${f(GEN_WRAP)};
            let wait = sqrt(rnd(id * 7919u + 3u)) * u.intro;
            return Out(vec4f(spawn(id, gen0), -wait / lifeOf(id, gen0)), vec4f(0.0, 0.0, 0.0, gen0));
        }
        // Random ages, so the particles don't all respawn together.
        return Out(vec4f(spawn(id, 0.0), rnd(id * 7919u + 3u)), vec4f(0.0));
    }

    let P = textureLoad(posTex, texel, 0);
    let V = textureLoad(velTex, texel, 0);
    if (i >= u.count) {
        return Out(P, V);
    }

    var gen = V.w;
    let life = lifeOf(id, gen);
    var ageN = P.w + u.dt / life;
    if (u.halfState == 1) {
        ageN = roundHalf(ageN, rnd(id * 2654435761u + u32(u.frameSeed) * 2246822519u + 29u));
    }
    if (ageN < 0.0) {
        // Not born yet: hold on the spawn point, at rest. It grows in
        // once the age passes 0 (see lifeScale). After a refresh() it
        // flows onto the new shape from there, like the others.
        return Out(vec4f(P.xyz, ageN), vec4f(0.0, 0.0, 0.0, gen));
    }
    if (ageN >= 1.0) {
        let g = gen + 1.0;
        gen = g - ${f(GEN_WRAP)} * floor(g / ${f(GEN_WRAP)});
        return Out(vec4f(spawn(id, gen), 0.0), vec4f(0.0, 0.0, 0.0, gen));
    }

    var p = P.xyz;
    var v = V.xyz;
    let s = sdf3(p);
    let n = s.yzw;
    let d = s.x;

    // How firmly this particle still holds on to the surface.
    let peeler = smoothstep(0.5, 0.9, rnd(id * 31u + u32(gen) * 17u + 5u));
    let hold = 1.0 - u.peel * peeler * smoothstep(0.2, 0.9, ageN);

    // Tangential flow: cross(normal, A), with A a slow, low-frequency
    // vector field around a drifting main axis.
    let ga = snoiseGrad(p * 0.55 + vec3f(0.0, 0.0, u.time * 0.05)).xyz;
    let axis = normalize(vec3f(0.35 * sin(u.time * 0.11), 1.0, 0.45 * cos(u.time * 0.07)));
    let A = normalize(axis + ga * 0.35);
    let sw = cross(n, A);

    // Divergence-free noise: cross of two noise gradients.
    let q = p * u.curlScale;
    let g1 = snoiseGrad(q + vec3f(u.time * 0.09, 0.0, 0.0)).xyz;
    let g2 = snoiseGrad(q + vec3f(31.4, 17.7, 9.2) - vec3f(0.0, u.time * 0.08, 0.0)).xyz;
    let cu = cross(g1, g2) * 0.12;
    // Attached particles stay tangent; peeled ones may lift off.
    let cuT = cu - n * dot(cu, n) * hold;

    let near = exp(-max(d, 0.0) * 5.0);
    var goal = u.speed * (sw * u.swirl * mix(0.5, 1.0, near) + cuT * u.curl)
        - n * d * u.attract * hold
        + n * u.speed * 0.8 * (1.0 - hold);

    // Repel: measured on screen, with the camera that draws the particle,
    // pushed in the view plane. The push is in radii (at the particle's
    // depth) per second, so the hole is the same on any element size.
    if (u.repelForce > 0.0) {
        let qv = u.viewRot * p;
        let depth = u.camDist - qv.z;
        if (depth > 1e-3) {
            let dd = u.principalPx + (qv.xy - u.eye) * u.focalPx / depth - u.repelPx;
            let r = length(dd) / u.repelRadiusPx;
            if (r < 1.0) {
                var fall = 1.0 - r * r;
                fall *= fall;
                let a = rnd(id * 97u + 1u) * 6.2831853;
                let dir = select(vec2f(cos(a), sin(a)), dd / (r * u.repelRadiusPx), r > 1e-3);
                let radiusW = u.repelRadiusPx * depth / u.focalPx;
                // Inverse rotation: view plane → world.
                goal += (vec3f(dir, 0.0) * u.viewRot) * (u.repelForce * ${f(REPEL_K)} * radiusW * fall);
            }
        }
    }

    v = mix(v, goal, 1.0 - exp(-u.dt * 5.0));
    p += v * u.dt;
    if (u.halfState == 1) {
        // As for the age: small moves would round away, and slow particles freeze.
        let k = id * 2654435761u + u32(u.frameSeed) * 2246822519u;
        p = vec3f(
            roundHalf(p.x, rnd(k + 31u)),
            roundHalf(p.y, rnd(k + 37u)),
            roundHalf(p.z, rnd(k + 41u)),
        );
    }
    return Out(vec4f(p, ageN), vec4f(v, gen));
}
`;

// Per particle, once a frame: the lit colour the body and every segment
// of its trail share, and how far the particle is off the surface (0..1).
// Lighting here, not per vertex, saves the SDF lookups of every corner of
// every segment.
const attr = /* wgsl */ `
struct Uniforms {
${SD2_UNIFORMS}
${SPAWN_UNIFORMS}
    srcRectUv: vec4f,
    shapeHalf: vec2f,
    sourceColor: f32,
    time: f32,
    speed: f32,
    stateWidth: i32,
    count: i32,
    viewRot: mat3x3f,
    lightDir: vec3f,
    lightColor: vec3f,
    lightIntensity: f32,
    ambient: f32,
    occlusion: f32,
    glintAmount: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
${sd2Bindings(1)}
@group(0) @binding(3) var spawnTex: texture_2d<f32>;
@group(0) @binding(4) var posTex: texture_2d<f32>;
@group(0) @binding(5) var velTex: texture_2d<f32>;
@group(0) @binding(6) var paletteTex: texture_2d<f32>;
@group(0) @binding(7) var paletteTexSampler: sampler;
@group(0) @binding(8) var src: texture_2d<f32>;
@group(0) @binding(9) var srcSampler: sampler;

${HASH}
${NOISE}
${WGSL_SD2}
${WGSL_EXTRUDE}
${SPAWN}

fn ramp(t: f32) -> vec3f {
    let x = (clamp(t, 0.0, 1.0) * ${f(PALETTE_SIZE - 1)} + 0.5) / ${f(PALETTE_SIZE)};
    return textureSampleLevel(paletteTex, paletteTexSampler, vec2f(x, 0.5), 0.0).rgb;
}

// Straight colour of the source where this particle was born.
fn spawnColor(id: u32, gen: f32) -> vec3f {
    var xy = spawnPoint(spawnKey(id, gen)).xy;
    // Side-wall points sit on the contour; step inside to skip the AA edge.
    let s = sd2(xy);
    xy -= s.yz * max(s.x + 0.01, 0.0);
    // World y runs up, the source top-down.
    let uv = clamp(xy / (2.0 * u.shapeHalf) + 0.5, vec2f(0.0), vec2f(1.0));
    let c = textureSampleLevel(src, srcSampler, u.srcRectUv.xy + vec2f(uv.x, 1.0 - uv.y) * u.srcRectUv.zw, 0.0);
    return select(vec3f(0.0), c.rgb / c.a, c.a > 1e-3);
}

// rgb = the lit colour, a = how far the particle is off the surface.
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let texel = vec2i(position.xy);
    let i = texel.y * u.stateWidth + texel.x;
    if (i >= u.count) {
        return vec4f(0.0);
    }
    let id = u32(i);
    let P = textureLoad(posTex, texel, 0);
    let V = textureLoad(velTex, texel, 0);
    let p = P.xyz;
    let s = sdf3(p);
    let off = clamp(s.x / 0.08, 0.0, 1.0);
    let r = rnd(id * 2246822519u + 13u);

    // Colour attribute: slow noise over the surface + speed + per particle.
    let nz = snoiseGrad(p * 1.6 + vec3f(0.0, u.time * 0.05, 0.0)).w;
    let spd = length(V.xyz) / max(u.speed, 1e-4);
    var t = 0.3 + 0.35 * nz + 0.3 * clamp(spd - 0.5, 0.0, 1.5) + 0.3 * (r - 0.5);
    t += 0.4 * off;
    var base = ramp(t);
    var highlight = ramp(1.0);
    if (u.sourceColor > 0.0) {
        // Carried from the spawn point like paint; t keeps some texture.
        let sc = spawnColor(id, V.w);
        base = mix(base, sc * mix(0.85, 1.15, clamp(t, 0.0, 1.0)), u.sourceColor);
        highlight = mix(highlight, mix(sc, vec3f(1.0), 0.5), u.sourceColor);
    }

    // Lit once per particle, from the SDF normal at its head, in view
    // space; every segment of its trail takes this colour.
    let nv = u.viewRot * s.yzw;
    let ndl = dot(nv, u.lightDir);
    let wrap = 0.5 + 0.5 * ndl;
    // Cheap occlusion: how far the field is clear along the normal.
    let aoDist = sdf3(p + s.yzw * 0.07).x;
    let ao = mix(1.0 - u.occlusion, 1.0, clamp(aoDist / 0.07, 0.0, 1.0));
    var col = base * (u.ambient + 0.9 * u.lightIntensity * wrap * u.lightColor) * ao;
    // Some fibres catch the light.
    let glint = pow(max(ndl, 0.0), 3.0) * step(0.65, fract(r * 7.13));
    col += highlight * u.lightColor * glint * u.glintAmount * ao;
    // Peeled-off wisps get lighter.
    col = mix(col, highlight * 0.85, off * 0.5);
    return vec4f(col, off);
}
`;

type ParticlePass = "body" | "shadow" | "firefly";

// - body: instanced trails. Each instance is TRAIL_SAMPLES quads, one per
//   segment of the particle's recent path, so the fibres curve. A quad
//   runs half its width past both ends of its segment, so consecutive
//   segments overlap at bends.
// - shadow: the head segment of each body particle, flattened onto the
//   page along the light, into the shadow coverage target.
// - firefly: a sprite per instance, a quad as wide as the point it was.
function particleVertex(pass: ParticlePass): string {
    const firefly = pass === "firefly";
    const shadow = pass === "shadow";
    const body = pass === "body";
    // Newest first: slot in the history atlas, and seconds since it was written.
    const vec4s = Math.ceil(TRAIL_SAMPLES / 4);
    const passUniforms = firefly
        ? `
    fireflyIntensity: f32,
    fireflyColor: vec3f,
    time: f32,`
        : `
    streak: f32,
    histSlot: array<vec4f, ${vec4s}>,
    histAgo: array<vec4f, ${vec4s}>,${
        shadow
            ? `
    // Towards the light, z > 0; the page is at view z = -shadowDepth
    // (shadowDistance behind the front face, so shadowDepth can be negative).
    shadowLight: vec3f,
    shadowDepth: f32,`
            : ""
    }`;
    const trailBindings = firefly
        ? ""
        : `
@group(0) @binding(2) var velTex: texture_2d<f32>;
@group(0) @binding(3) var histTex: texture_2d<f32>;
@group(0) @binding(4) var attrA: texture_2d<f32>;`;
    const inputs = [
        "@location(0) position: vec2f",
        ...(body ? ["@location(1) seg: f32"] : []),
        "@builtin(instance_index) instance: u32",
    ].join(", ");
    return /* wgsl */ `
struct Uniforms {
    idOffset: i32,
    // Instances from here on are spare room in the geometry: drawn as nothing.
    idEnd: i32,${passUniforms}
    stateWidth: i32,
    viewRot: mat3x3f,
    camDist: f32,
    camNear: f32,
    camFar: f32,
    focalPx: f32,
    // The eye in view space is (eye, camDist); its axis meets the buffer at
    // principalPx (see _orbit-camera.ts).
    eye: vec2f,
    principalPx: vec2f,
    bufferPx: vec2f,
    pointPx: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var posTex: texture_2d<f32>;${trailBindings}

struct VertexOut {
    @builtin(position) position: vec4f,
    @location(0) color: vec3f,
    // Body and shadow: px across the quad. Firefly: the sprite's uv, y down.
    @location(1) local: vec2f,
    // Half length and half width of the segment, px.
    @location(2) shape: vec2f,
};

${HASH}

fn culled() -> VertexOut {
    var out: VertexOut;
    out.position = vec4f(2.0, 2.0, 2.0, 1.0);
    out.color = vec3f(0.0);
    out.local = vec2f(0.0);
    out.shape = vec2f(0.0);
    return out;
}

// Camera space: xy in buffer px, z = distance from the camera.
fn project(p: vec3f) -> vec3f {
    var q = u.viewRot * p;${
        shadow
            ? `
    // Flatten onto the page along the light. Points behind the page
    // (the page cuts the shape when shadowDistance is under depth) lie
    // on it.
    q -= u.shadowLight * (max(q.z + u.shadowDepth, 0.0) / u.shadowLight.z);`
            : ""
    }
    let depth = u.camDist - q.z;
    return vec3f(u.principalPx + (q.xy - u.eye) * u.focalPx / max(depth, 1e-3), depth);
}
${
    firefly
        ? ""
        : `
fn histAt(k: i32, texel: vec2i) -> vec4f {
    let slot = i32(u.histSlot[k / 4][k % 4]);
    let o = vec2i(slot % ${HIST_COLS}, slot / ${HIST_COLS}) * u.stateWidth;
    return textureLoad(histTex, o + texel, 0);
}
`
}
@vertex
fn vs(${inputs}) -> VertexOut {
    let i = i32(instance) + u.idOffset;
    if (i >= u.idEnd) {
        return culled();
    }
    let texel = vec2i(i % u.stateWidth, i / u.stateWidth);
    let id = u32(i);
    let P = textureLoad(posTex, texel, 0);
    let p = P.xyz;
    let ageN = P.w;

    // Grow in, shrink out: opaque particles can't fade.
    let lifeScale = smoothstep(0.0, 0.08, ageN) * (1.0 - smoothstep(0.85, 1.0, ageN));
    let c = project(p);
    if (lifeScale <= 0.01 || c.z < u.camNear) {
        return culled();
    }
    let persp = u.camDist / c.z;
    let r = rnd(id * 2246822519u + 13u);
${firefly ? fireflyMain : trailMain(shadow, body)}
}
`;
}

const fireflyMain = /* wgsl */ `
    var zLin = (c.z - u.camNear) / (u.camFar - u.camNear);
    let flick = pow(0.5 + 0.5 * sin(u.time * (3.0 + r * 5.0) + r * 40.0), 6.0);
    // Nudge towards the camera so the fibres don't bury every sparkle.
    zLin -= 0.03 / (u.camFar - u.camNear);
    // A point whose centre is out of view is not drawn at all.
    let centre = c.xy / u.bufferPx * 2.0 - 1.0;
    if (any(abs(centre) > vec2f(1.0)) || zLin < 0.0 || zLin > 1.0) {
        return culled();
    }
    // Points are at least 1 px.
    let size = max(u.pointPx * persp * (1.4 + 1.6 * flick) * lifeScale, 1.0);
    var out: VertexOut;
    out.position = vec4f((c.xy + position * size) / u.bufferPx * 2.0 - 1.0, zLin, 1.0);
    out.color = u.fireflyColor * u.fireflyIntensity * (0.25 + 1.75 * flick);
    out.local = vec2f(position.x + 0.5, 0.5 - position.y);
    out.shape = vec2f(0.0);
    return out;`;

function trailMain(shadow: boolean, body: boolean): string {
    return /* wgsl */ `
    let A = textureLoad(attrA, texel, 0);
    let off = A.w;
    let w = max(u.pointPx * persp * lifeScale * mix(1.0, 0.6, off), 1.0);
    let sg = ${body ? "i32(seg + 0.5)" : "0"};

    // Walk the trail from the head to segment sg. Point j + 1 is history
    // sample j. A sample from another generation (written before the
    // particle's last respawn, or never written: -1) ends the trail, so a
    // respawn never draws a line back. The trail is cut at \`streak\`
    // seconds and, like a speed cap, at 14 widths on screen per 0.3 s of
    // streak (the default), never fewer than 14.
    let gen = textureLoad(velTex, texel, 0).w;
    let capLen = w * 14.0 * max(u.streak / 0.3, 1.0);
    var used = 0.0;
    var pa = p;
    var ca = c;
    var agoA = 0.0;
    var cb = c;
    var reached = false;
    for (var j = 0; j < ${TRAIL_SAMPLES}; j++) {
        let h = histAt(j, texel);
        let ago = u.histAgo[j / 4][j % 4];
        // ago == agoA: the newest sample was written this frame.
        let valid = agoA < u.streak && used < capLen && ago >= agoA
            && abs(h.w - gen) < 0.5;
        var cn = ca;
        var pn = pa;
        if (valid) {
            let f = select(1.0, min((u.streak - agoA) / (ago - agoA), 1.0), ago > agoA);
            pn = mix(pa, h.xyz, f);
            cn = project(pn);
            var l = length(cn.xy - ca.xy);
            let room = capLen - used;
            if (l > room) {
                let k = room / l;
                cn = mix(ca, cn, k);
                pn = mix(pa, pn, k);
                l = room;
            }
            used += l;
        }
        if (j == sg) {
            cb = cn;
            // The head segment always draws, as a dot if need be.
            reached = valid || sg == 0;
            break;
        }
        if (!valid) {
            break;
        }
        pa = pn;
        ca = cn;
        agoA = ago;
    }
    if (!reached) {
        return culled();
    }

    // Quad from the segment's start (ca, towards the head) to its end,
    // ws wide and ws / 2 longer at each end. The body draws it whole, the
    // shadow cuts a capsule out of it.
    var ws = w * mix(1.0, 0.55, clamp(agoA / max(u.streak, 1e-4), 0.0, 1.0));${
        shadow
            ? `
    // The coverage target is half-res: twice as wide (at least one of its
    // texels), so the dense body reads as solid rather than speckled.
    ws = max(ws * 2.0, 2.0);`
            : ""
    }
    let d = ca.xy - cb.xy;
    let len = length(d);
    let ax = select(vec2f(1.0, 0.0), d / len, len > 1e-3);
    let pe = vec2f(-ax.y, ax.x);
    let mid = ca.xy - ax * len * 0.5;
    let local = position * vec2f(len + ws, ws);
    let px = mid + ax * local.x + pe * local.y;
    let zA = clamp((ca.z - u.camNear) / (u.camFar - u.camNear), 0.0, 1.0);
    let zB = clamp((cb.z - u.camNear) / (u.camFar - u.camNear), 0.0, 1.0);
    let zLin = mix(zB, zA, position.x + 0.5);
    var out: VertexOut;
    out.position = vec4f(px / u.bufferPx * 2.0 - 1.0, zLin, 1.0);
    out.local = local;
    out.shape = vec2f(len * 0.5, ws * 0.5);
    out.color = ${body ? "A.rgb" : "vec3f(1.0)"};
    return out;`;
}

const particleIn = /* wgsl */ `
struct FragmentIn {
    @location(0) color: vec3f,
    @location(1) local: vec2f,
    @location(2) shape: vec2f,
};
`;

// No discard: the quad's sides are the fibre's edges, so multisampling
// (antialias) smooths them. Round caps would be invisible at fibre
// widths anyway.
const body = /* wgsl */ `
${particleVertex("body")}
${particleIn}
@fragment
fn fs(in: FragmentIn) -> @location(0) vec4f {
    // Rounded shading across the width (shape.y = half width).
    let r = in.local.y / max(in.shape.y, 1e-3);
    return vec4f(in.color * (1.0 - 0.3 * r * r), 1.0);
}
`;

// Shadow coverage: 1 inside the flattened capsule.
const shadow = /* wgsl */ `
${particleVertex("shadow")}
${particleIn}
@fragment
fn fs(in: FragmentIn) -> @location(0) vec4f {
    let q = vec2f(max(abs(in.local.x) - in.shape.x, 0.0), in.local.y);
    if (length(q) > max(in.shape.y, 1e-3)) {
        discard;
    }
    return vec4f(1.0);
}
`;

const firefly = /* wgsl */ `
${particleVertex("firefly")}
${particleIn}
@fragment
fn fs(in: FragmentIn) -> @location(0) vec4f {
    let c = in.local * 2.0 - 1.0;
    let r2 = dot(c, c);
    // A hot core with a small 4-point star.
    let core = exp(-r2 * 10.0);
    let star = exp(-abs(c.x) * 14.0) * exp(-abs(c.y) * 2.5)
        + exp(-abs(c.y) * 14.0) * exp(-abs(c.x) * 2.5);
    let a = core + star * 0.45;
    if (a < 0.003) {
        discard;
    }
    return vec4f(in.color * a, 0.0);
}
`;

// Running average of the coverage: hist = mix(hist, cur, amount).
const shadowAccum = /* wgsl */ `
struct Uniforms { amount: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var curTex: texture_2d<f32>;
@group(0) @binding(2) var curTexSampler: sampler;
@group(0) @binding(3) var histTex: texture_2d<f32>;
@group(0) @binding(4) var histTexSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let c = textureSampleLevel(curTex, curTexSampler, uv, 0.0).r;
    let h = textureSampleLevel(histTex, histTexSampler, uv, 0.0).r;
    // amount 1 restarts the average; skip whatever the history holds.
    let v = select(mix(h, c, u.amount), c, u.amount >= 1.0);
    return vec4f(v, 0.0, 0.0, 1.0);
}
`;

// One direction of a separable gaussian on the coverage (red channel).
const shadowBlur = /* wgsl */ `
struct Uniforms {
    dir: vec2f,
    sigma: f32,
    radius: i32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var srcTexSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let k = -0.5 / (u.sigma * u.sigma);
    var sum = textureSampleLevel(srcTex, srcTexSampler, uv, 0.0).r;
    var wsum = 1.0;
    for (var i = 1; i <= 24; i++) {
        if (i > u.radius) {
            break;
        }
        let w = exp(f32(i * i) * k);
        sum += (textureSampleLevel(srcTex, srcTexSampler, uv + u.dir * f32(i), 0.0).r
            + textureSampleLevel(srcTex, srcTexSampler, uv - u.dir * f32(i), 0.0).r) * w;
        wsum += 2.0 * w;
    }
    return vec4f(sum / wsum, 0.0, 0.0, 1.0);
}
`;

// Trail history: copy the position texture into one slot of the atlas.
// A sample is the position and the generation it was written in.
const histPush = /* wgsl */ `
struct Uniforms {
    slotRect: vec4f,
    slotOrigin: vec2f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var posTex: texture_2d<f32>;
@group(0) @binding(2) var velTex: texture_2d<f32>;

@vertex
fn vs(@location(0) position: vec2f) -> @builtin(position) vec4f {
    return vec4f(mix(u.slotRect.xy, u.slotRect.zw, position + 0.5), 0.0, 1.0);
}

@fragment
fn fs(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let texel = vec2i(position.xy - u.slotOrigin);
    return vec4f(textureLoad(posTex, texel, 0).xyz, textureLoad(velTex, texel, 0).w);
}
`;

// A generation no particle has, so every sample reads as stale.
const histClear = /* wgsl */ `
@fragment
fn main() -> @location(0) vec4f {
    return vec4f(0.0, 0.0, 0.0, -1.0);
}
`;

// COD:AW (Jimenez 2014) / Unity HDRP soft-knee brightness response: the
// share of a pixel of brightness \`br\` that blooms.
const bloomPrefilter = /* wgsl */ `
struct Uniforms { texel: vec2f };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var scene: texture_2d<f32>;
@group(0) @binding(2) var sceneSampler: sampler;

fn bloomKnee(br: f32, threshold: f32, knee: f32) -> f32 {
    var rq = clamp(br - threshold + knee, 0.0, 2.0 * knee);
    rq = rq * rq / (4.0 * knee + 1e-4);
    return max(rq, br - threshold) / max(br, 1e-4);
}

fn tap(uv: vec2f) -> vec3f {
    return textureSampleLevel(scene, sceneSampler, uv, 0.0).rgb;
}

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    var c = tap(uv + u.texel * vec2f(-0.5, -0.5))
        + tap(uv + u.texel * vec2f(0.5, -0.5))
        + tap(uv + u.texel * vec2f(-0.5, 0.5))
        + tap(uv + u.texel * vec2f(0.5, 0.5));
    c *= 0.25;
    let br = max(c.r, max(c.g, c.b));
    return vec4f(c * bloomKnee(br, ${f(BLOOM_THRESHOLD)}, 0.5), 1.0);
}
`;

// 5-tap downsample of the bloom and the shadow chains.
const bloomDown = /* wgsl */ `
struct Uniforms { texel: vec2f };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var srcTexSampler: sampler;

fn tap(uv: vec2f) -> vec3f {
    return textureSampleLevel(srcTex, srcTexSampler, uv, 0.0).rgb;
}

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    var c = tap(uv) * 0.5;
    c += tap(uv + u.texel * vec2f(-1.0, -1.0)) * 0.125;
    c += tap(uv + u.texel * vec2f(1.0, -1.0)) * 0.125;
    c += tap(uv + u.texel * vec2f(-1.0, 1.0)) * 0.125;
    c += tap(uv + u.texel * vec2f(1.0, 1.0)) * 0.125;
    return vec4f(c, 1.0);
}
`;

// Premultiplied particles + bloom over transparency, over the shadow.
// Alpha covers the bloom and the shadow too, so both composite over any
// page background.
const composite = /* wgsl */ `
struct Uniforms {
    hasScene: i32,
    bloom: f32,
    // shadowOpacity, or 0 with the shadow off.
    shadowAmount: f32,
    shadowColor: vec3f,
    // Height of the target, to hash the pixel counted from the bottom.
    fragHeight: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var scene: texture_2d<f32>;
@group(0) @binding(2) var sceneSampler: sampler;
@group(0) @binding(3) var bloomTex: texture_2d<f32>;
@group(0) @binding(4) var bloomTexSampler: sampler;
@group(0) @binding(5) var shadowTex: texture_2d<f32>;
@group(0) @binding(6) var shadowTexSampler: sampler;

fn softClip(x: vec3f) -> vec3f {
    let k = 0.8 + 0.2 * (1.0 - exp(-(x - 0.8) / 0.2));
    return mix(x, k, step(vec3f(0.8), x));
}

@fragment
fn main(@builtin(position) position: vec4f, @location(0) uv: vec2f) -> @location(0) vec4f {
    if (u.hasScene == 0) {
        return vec4f(0.0);
    }
    let s = textureSampleLevel(scene, sceneSampler, uv, 0.0);
    var col = s.rgb + textureSampleLevel(bloomTex, bloomTexSampler, uv, 0.0).rgb * u.bloom;
    col = softClip(max(col, vec3f(0.0)));
    var a = clamp(max(s.a, max(col.r, max(col.g, col.b))), 0.0, 1.0);
    if (u.shadowAmount > 0.0) {
        let sh = u.shadowAmount * clamp(textureSampleLevel(shadowTex, shadowTexSampler, uv, 0.0).r, 0.0, 1.0);
        col += u.shadowColor * sh * (1.0 - a);
        a += sh * (1.0 - a);
    }
    // Noise dither against banding in the faint glow, on the alpha too:
    // the glow composites as a translucent colour, so where its wide tail
    // crosses an 8-bit alpha step it would draw a contour on a flat page.
    // The colour scales with the dithered alpha (premultiplied, hue kept)
    // and gets its own noise. Pixels with nothing drawn stay exactly 0.
    if (a <= 0.0) {
        return vec4f(0.0);
    }
    let fc = vec2f(position.x, u.fragHeight - position.y);
    let n1 = fract(sin(dot(fc, vec2f(12.9898, 78.233))) * 43758.5453) - 0.5;
    let n2 = fract(sin(dot(fc, vec2f(39.3468, 11.135))) * 24634.6345) - 0.5;
    // Slightly under ±0.5 levels, so a vanishing tail can't round up to
    // specks across the whole output rect.
    let ad = clamp(a + n1 * 0.98 / 255.0, 0.0, 1.0);
    col = clamp(col * (ad / a) + n2 / 255.0, vec3f(0.0), vec3f(ad));
    return vec4f(col, ad);
}
`;

export const wgsl = {
    sim,
    attr,
    body,
    shadow,
    firefly,
    shadowAccum,
    shadowBlur,
    histPush,
    histClear,
    bloomPrefilter,
    bloomDown,
    composite,
};
