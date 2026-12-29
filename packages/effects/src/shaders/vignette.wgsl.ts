export const wgsl = {
    vignette: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    aspect: f32,
    intensity: f32,
    radius: f32,
    power: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn readTex(c: vec2f) -> vec4f {
    let color = textureSample(src, srcSampler, u.srcRectUv.xy + c * u.srcRectUv.zw);
    let inside = all(c >= vec2f(0.0)) && all(c <= vec2f(1.0));
    return select(vec4f(0.0), color, inside);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let color = readTex(uvContent);

    var p = uvContent * 2.0 - 1.0;
    p.x *= u.aspect;

    let l = max(length(p) - u.radius, 0.0);
    return color * (1.0 - pow(l, u.power) * u.intensity);
}
`,
};
