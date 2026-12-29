export const wgsl = {
    warp: /* wgsl */ `
const TAU = 6.28318530718;

struct Uniforms {
    srcRectUv: vec4f,
    center: vec2f,
    resolution: vec2f,
    mode: i32,
    amp: f32,
    freq: f32,
    time: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn rot2d(a: f32) -> mat2x2f {
    let c = cos(a);
    let s = sin(a);
    return mat2x2f(c, -s, s, c);
}

fn readTex(c: vec2f) -> vec4f {
    let clamped = clamp(c, vec2f(0.0), vec2f(1.0));
    return textureSample(src, srcSampler, u.srcRectUv.xy + clamped * u.srcRectUv.zw);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    // Work bottom-up, as in the earlier GLSL version, so centerY and the warp direction keep their meaning.
    var uv = vec2f(uvContent.x, 1.0 - uvContent.y);
    var p = uv - u.center;
    let r = length(p);

    if (u.mode == 0) {
        // Sine wave: ripples per axis, centered so both diagonals stay straight.
        uv.x -= sin(p.y * u.freq * TAU + u.time) * u.amp * 0.05;
        uv.y -= sin(p.x * u.freq * TAU + u.time) * u.amp * 0.05;
    } else if (u.mode == 1) {
        // Twist: rotates most at the center and unwinds to the edge.
        // The aspect scale keeps the field circular and inside the element.
        let s = u.resolution / max(u.resolution.x, u.resolution.y);
        var tp = (uv - u.center) * 2.0 * s;
        let t = length(tp) / 1.41421356;
        tp = rot2d(u.amp * u.freq * (1.0 - t)) * tp;
        uv = tp / s * 0.5 + u.center;
    } else if (u.mode == 2) {
        // Ripple: scale the radius by a cosine of the distance from center.
        p *= 1.0 - cos((r - 0.5) * u.freq * 10.0 + u.time) * u.amp * 0.2;
        uv = p + u.center;
    }

    return readTex(vec2f(uv.x, 1.0 - uv.y));
}
`,
};
