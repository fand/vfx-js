export const wgsl = {
    scanline: /* wgsl */ `
struct Uniforms {
    innerHeight: f32,
    spacing: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

@fragment
fn main(
    @location(1) uvContent: vec2f,
    @location(2) uvSrc: vec2f,
) -> @location(0) vec4f {
    let c = textureSample(src, srcSampler, uvSrc);
    let inside = all(uvContent >= vec2f(0.0)) && all(uvContent <= vec2f(1.0));

    // Keep one 1-px line per spacing-px band, counted from the bottom as in the earlier GLSL version.
    let yPx = floor((1.0 - uvContent.y) * u.innerHeight);
    let onLine = yPx - u.spacing * floor(yPx / u.spacing) < 1.0;

    return select(vec4f(0.0), c, inside && onLine);
}
`,
};
