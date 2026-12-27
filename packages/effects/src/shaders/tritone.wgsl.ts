export const wgsl = {
    tritone: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    color1: vec4f,
    color2: vec4f,
    color3: vec4f,
    time: f32,
    speed: f32,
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

    // src is premultiplied; un-premultiply for luminance.
    let rgb = select(vec3f(0.0), color.rgb / color.a, color.a > 0.0);
    let gray = dot(rgb, vec3f(0.2, 0.7, 0.08));
    let x = gray * 3.0 + u.time * u.speed;
    let t = x - 3.0 * floor(x / 3.0);

    var out: vec4f;
    if (t < 1.0) {
        out = mix(u.color1, u.color2, fract(t));
    } else if (t < 2.0) {
        out = mix(u.color2, u.color3, fract(t));
    } else {
        out = mix(u.color3, u.color1, fract(t));
    }
    return out * color.a;
}
`,
};
