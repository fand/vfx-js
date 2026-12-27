export const wgsl = {
    chromatic: /* wgsl */ `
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

// Sample at a content-space uv mirror-wrapped into [0, 1].
fn mirrorTex(uv: vec2f) -> vec4f {
    let m = uv - 2.0 * floor(uv / 2.0);
    let uv2 = 1.0 - abs(1.0 - m);
    return textureSample(src, srcSampler, u.srcRectUv.xy + uv2 * u.srcRectUv.zw);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let uv = uvContent;

    var p = uv * 2.0 - 1.0;
    p.x *= u.aspect;

    let l = max(length(p) - u.radius, 0.0);
    let d = pow(l, u.power) * (u.intensity * 0.1);

    let cr = mirrorTex((uv - 0.5) / (1.0 + d * 1.0) + 0.5);
    let cg = mirrorTex((uv - 0.5) / (1.0 + d * 2.0) + 0.5);
    let cb = mirrorTex((uv - 0.5) / (1.0 + d * 3.0) + 0.5);

    return vec4f(cr.r, cg.g, cb.b, (cr.a + cg.a + cb.a) / 3.0);
}
`,
};
