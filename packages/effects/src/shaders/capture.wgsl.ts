// Copies into custom-sized render targets (see ../_capture.ts).
export const wgsl = {
    // The content rect of `src` (no pad) into the whole target.
    capture: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    return textureSample(src, srcSampler, u.srcRectUv.xy + uv * u.srcRectUv.zw);
}
`,
};
