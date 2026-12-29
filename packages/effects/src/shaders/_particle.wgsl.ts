// Shared by particle.ts and particle-explode.ts.

// Hash for spawn jitter (life, color, position).
export const WGSL_HASH = /* wgsl */ `
fn hash21(p: vec2f) -> f32 {
    return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453);
}
`;

// Disc sprite with a smooth falloff, premultiplied, so additive blend
// brightens overlaps. Pair with a vertex stage that outputs VertexOut.
export const WGSL_PARTICLE_VARYINGS = /* wgsl */ `
struct VertexOut {
    @builtin(position) position: vec4f,
    @location(0) corner: vec2f,
    @location(1) color: vec4f,
};
`;

export const WGSL_PARTICLE_FRAGMENT = /* wgsl */ `
@fragment
fn fs(in: VertexOut) -> @location(0) vec4f {
    let d = length(in.corner) * 2.0;
    let fall = 1.0 - smoothstep(0.6, 1.0, d);
    if (fall <= 0.0) {
        discard;
    }
    let a = in.color.a * fall;
    return vec4f(in.color.rgb * a, a);
}
`;

// trailFade applies to the whole trail, so dead-particle pixels fade at
// the same rate. blendMode matches the stamp blend: 0 add, 1 premultiplied over.
export const WGSL_TRAIL_COMPOSITE = /* wgsl */ `
struct Uniforms {
    trailFade: f32,
    blendMode: i32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var trailPrev: texture_2d<f32>;
@group(0) @binding(2) var trailPrevSampler: sampler;
@group(0) @binding(3) var particleStamp: texture_2d<f32>;
@group(0) @binding(4) var particleStampSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let prev = textureSample(trailPrev, trailPrevSampler, uv);
    let stamp = textureSample(particleStamp, particleStampSampler, uv);
    let faded = prev * u.trailFade;
    if (u.blendMode == 1) {
        return vec4f(
            stamp.rgb + faded.rgb * (1.0 - stamp.a),
            clamp(stamp.a + faded.a * (1.0 - stamp.a), 0.0, 1.0),
        );
    }
    return vec4f(faded.rgb + stamp.rgb, clamp(faded.a + stamp.a, 0.0, 1.0));
}
`;

// Copy of a target to the output.
export const WGSL_COPY = /* wgsl */ `
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var texSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    return textureSample(tex, texSampler, uv);
}
`;
