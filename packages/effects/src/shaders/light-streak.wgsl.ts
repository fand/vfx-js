// Grid cells count with y up, as in the earlier GLSL version, so the
// jittered sample points stay where they were.

// Integer hash and the jittered sample point of a grid cell, in src uv
// with y up. Shared by the highlight pass and the streak vertex stage.
const CELL = /* wgsl */ `
fn hash(m: u32) -> f32 {
    var n = (m ^ 61u) ^ (m >> 16u);
    n *= 9u;
    n = n ^ (n >> 4u);
    n *= 0x27d4eb2du;
    n = n ^ (n >> 15u);
    return f32(n & 0x00ffffffu) / 16777216.0;
}

fn cellUv(cell: vec2i, dim: i32) -> vec2f {
    let i = u32(cell.y * dim + cell.x);
    let j = vec2f(hash(i * 2u + 1u), hash(i * 2u + 2u)) - 0.5;
    return (vec2f(cell) + 0.5 + j * 0.8) / f32(dim);
}
`;

export const wgsl = {
    // Base copy, masked to the inner rect so the pad doesn't repeat the edge texels.
    base: /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;

@fragment
fn main(
    @location(1) uvContent: vec2f,
    @location(2) uvSrc: vec2f,
) -> @location(0) vec4f {
    let inS = step(vec2f(0.0), uvSrc) * step(uvSrc, vec2f(1.0));
    let inC = step(vec2f(0.0), uvContent) * step(uvContent, vec2f(1.0));
    let m = inS.x * inS.y * inC.x * inC.y;
    return textureSample(src, srcSampler, clamp(uvSrc, vec2f(0.0), vec2f(1.0))) * m;
}
`,

    // Highlight pass into a dim x dim target: rgb = clamped color, a = gate.
    highlight: /* wgsl */ `
struct Uniforms {
    threshold: f32,
    highlightClamp: f32,
    dim: i32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
${CELL}
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let cell = vec2i(i32(pos.x), u.dim - 1 - i32(pos.y));
    let cuv = cellUv(cell, u.dim);
    var c = textureSample(src, srcSampler, vec2f(cuv.x, 1.0 - cuv.y)).rgb;
    // Max-channel knee, hue kept, clamped so blown-out sources don't dominate.
    var vmax = max(max(c.r, c.g), c.b);
    if (vmax > u.highlightClamp) {
        c *= u.highlightClamp / vmax;
        vmax = u.highlightClamp;
    }
    let gate = max(0.0, vmax - u.threshold) / max(vmax, 1e-5);
    return vec4f(c, gate);
}
`,

    // One quad per grid cell and ray. position.x runs 0..1 from the source
    // to the tip, position.y -1..1 across. Dim cells move off screen.
    streak: /* wgsl */ `
struct Uniforms {
    dim: i32,
    rays: i32,
    // Direction of the first ray, radians with y up.
    angle: f32,
    lengthPx: f32,
    widthPx: f32,
    // Source rect and output rect, element px, top-left.
    srcRect: vec4f,
    dstRect: vec4f,
    falloff: f32,
    dispersion: f32,
    fringe: f32,
    fringeCount: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var highlight: texture_2d<f32>;
${CELL}
struct VertexOut {
    @builtin(position) position: vec4f,
    @location(0) along: f32,
    @location(1) across: f32,
    @location(2) color: vec3f,
    @location(3) gate: f32,
};

@vertex
fn vs(
    @location(0) position: vec2f,
    @builtin(instance_index) instance: u32,
) -> VertexOut {
    // Unsigned math: signed division costs extra checks on WebGPU.
    let dim = u32(u.dim);
    let cellIndex = instance % (dim * dim);
    let ray = instance / (dim * dim);
    let cell = vec2i(vec2u(cellIndex % dim, cellIndex / dim));
    let hl = textureLoad(highlight, vec2i(cell.x, u.dim - 1 - cell.y), 0);

    var out: VertexOut;
    if (hl.a < 0.003) {
        out.position = vec4f(2.0, 2.0, 0.0, 1.0);
        out.along = 0.0;
        out.across = 0.0;
        out.color = vec3f(0.0);
        out.gate = 0.0;
        return out;
    }

    let cuv = cellUv(cell, u.dim);
    let srcPx = u.srcRect.xy + vec2f(cuv.x, 1.0 - cuv.y) * u.srcRect.zw;
    let rel = (srcPx - u.dstRect.xy) / u.dstRect.zw;
    let centerNdc = vec2f(rel.x * 2.0 - 1.0, 1.0 - rel.y * 2.0);

    let angle = u.angle + f32(ray) * 6.283185307179586 / f32(u.rays);
    let dir = vec2f(cos(angle), sin(angle));
    let perp = vec2f(-dir.y, dir.x);
    let offPx = dir * (position.x * u.lengthPx)
        + perp * (position.y * u.widthPx * 0.5);
    let ndc = centerNdc + offPx * 2.0 / u.dstRect.zw;

    out.position = vec4f(ndc, 0.0, 1.0);
    out.along = position.x;
    out.across = position.y;
    out.color = hl.rgb;
    out.gate = hl.a;
    return out;
}

// Raw color into the float buffer; tint and tone map happen in the composite.
@fragment
fn fs(in: VertexOut) -> @location(0) vec4f {
    // Exponential length fade, 1 at the source and 0 at the tip.
    let k = max(u.falloff, 1e-3);
    let eEnd = exp(-k);
    let base = max((exp(-k * in.along) - eEnd) / max(1.0 - eEnd, 1e-4), 0.0);
    // Dispersion: each channel reaches a different length, pivoting on green.
    let spread = u.dispersion * 0.8;
    let perChannel = base * exp(k * spread * vec3f(1.0, 0.0, -1.0) * in.along);
    let crossFall = exp(-in.across * in.across * 2.0);
    var rgb = in.color * perChannel * (crossFall * in.gate);

    // Diffraction fringes: period scales with wavelength (630/530/465 nm).
    if (u.fringe > 1e-4) {
        let freq = u.fringeCount * vec3f(0.8413, 1.0, 1.1398);
        let m = 0.5 + 0.5 * cos(6.2831853 * freq * in.along);
        rgb *= mix(vec3f(1.0), m, u.fringe);
    }

    if (max(max(rgb.r, rgb.g), rgb.b) < 1e-4) {
        discard;
    }
    return vec4f(rgb, 1.0);
}
`,

    // Tone-mapped streaks over the source; 1 - exp(-x) saturates toward tint.
    composite: /* wgsl */ `
struct Uniforms {
    tint: vec3f,
    intensity: f32,
    norm: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var accum: texture_2d<f32>;
@group(0) @binding(2) var accumSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let acc = max(textureSample(accum, accumSampler, uv).rgb, vec3f(0.0));
    let s = (1.0 - exp(-acc * u.norm * u.intensity)) * u.tint;
    let a = clamp(dot(s, vec3f(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
    return vec4f(s, a);
}
`,
};
