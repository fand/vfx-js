export const wgsl = {
    pixelate: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    cellUv: vec2f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    // Cells run bottom-up, as in the earlier GLSL version. Snap to cell
    // centers in dst inner uv, then remap into the src inner region via
    // srcRectUv, so sampling is correct whether src is the capture or a
    // prior stage's padded intermediate.
    let uvUp = vec2f(uvContent.x, 1.0 - uvContent.y);
    let cellUp = clamp((floor(uvUp / u.cellUv) + 0.5) * u.cellUv, vec2f(0.0), vec2f(1.0));
    let cell = vec2f(cellUp.x, 1.0 - cellUp.y);
    let c = textureSample(src, srcSampler, u.srcRectUv.xy + cell * u.srcRectUv.zw);
    let inside = all(uvContent >= vec2f(0.0)) && all(uvContent <= vec2f(1.0));
    return select(vec4f(0.0), c, inside);
}
`,
};
