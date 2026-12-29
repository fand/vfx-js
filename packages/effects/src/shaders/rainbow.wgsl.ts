export const wgsl = {
    rainbow: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    time: f32,
    aspect: f32,
    frequency: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn readTex(c: vec2f) -> vec4f {
    let color = textureSample(src, srcSampler, u.srcRectUv.xy + c * u.srcRectUv.zw);
    let inside = all(c >= vec2f(0.0)) && all(c <= vec2f(1.0));
    return select(vec4f(0.0), color, inside);
}

fn hsv2rgb(c: vec3f) -> vec3f {
    let K = vec4f(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    let p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, vec3f(0.0), vec3f(1.0)), c.y);
}

fn rgb2hsv(c: vec3f) -> vec3f {
    let K = vec4f(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    let p = mix(vec4f(c.bg, K.wz), vec4f(c.gb, K.xy), step(c.b, c.g));
    let q = mix(vec4f(p.xyw, c.r), vec4f(c.r, p.yzx), step(p.x, c.r));

    let d = q.x - min(q.w, q.y);
    let e = 1.0e-10;
    return vec3f(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

fn hueShift(rgb: vec3f, t: f32) -> vec3f {
    var hsv = rgb2hsv(rgb);
    hsv.x = fract(hsv.x + t);
    return hsv2rgb(hsv);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let uv = uvContent;

    // The stripes run bottom-up, as in the earlier GLSL version.
    let x = (uv.x * u.aspect - (1.0 - uv.y)) * u.frequency - fract(u.time);

    let img = readTex(uv);
    let gray = length(img.rgb);

    return vec4f(hueShift(vec3f(1.0, 0.0, 0.0), x) * gray, img.a);
}
`,
};
