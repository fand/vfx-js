export const wgsl = {
    sliceShift: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    center: vec2f,
    resolution: vec2f,
    angle: f32,
    size: f32,
    shift: f32,
    jitter: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn hash11(x: f32) -> f32 {
    var p = fract(x * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}

fn readTex(c: vec2f) -> vec4f {
    return textureSample(src, srcSampler, u.srcRectUv.xy + fract(c) * u.srcRectUv.zw);
}

// Per-strip sample offset, in strip-size units, along the division axis.
// Strip n samples toward the center strip by n * shift; jitter adds a random offset per strip.
fn stripShift(n: f32) -> f32 {
    return n * u.shift + (hash11(n) * 2.0 - 1.0) * u.jitter;
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    // Work bottom-up, as in the earlier GLSL version, so centerY and angle keep their meaning.
    let uv = vec2f(uvContent.x, 1.0 - uvContent.y);

    // Division axis in element-pixel space; strips stack along it.
    let a = radians(u.angle);
    let dir = vec2f(cos(a), sin(a));
    let t = dot((uv - u.center) * u.resolution, dir);
    let n = floor(t / u.size + 0.5);

    let shifted = uv - stripShift(n) * u.size * dir / u.resolution;
    return readTex(vec2f(shifted.x, 1.0 - shifted.y));
}
`,
};
