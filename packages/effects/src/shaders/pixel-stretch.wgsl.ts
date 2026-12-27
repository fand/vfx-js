export const wgsl = {
    pixelStretch: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    center: vec2f,
    angle: f32,
    offset: f32,
    reach: f32,
    smoothness: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn readTex(c: vec2f) -> vec4f {
    let color = textureSample(src, srcSampler, u.srcRectUv.xy + c * u.srcRectUv.zw);
    let inside = all(c >= vec2f(0.0)) && all(c <= vec2f(1.0));
    return select(vec4f(0.0), color, inside);
}

fn rot2d(a: f32) -> mat2x2f {
    let c = cos(a);
    let s = sin(a);
    return mat2x2f(c, -s, s, c);
}

// Quadratic smooth min/max (Inigo Quilez) to round the band corners.
fn smin(a: f32, b: f32, kIn: f32) -> f32 {
    let k = max(kIn, 1e-4);
    let h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

fn smax(a: f32, b: f32, k: f32) -> f32 {
    return -smin(-a, -b, k);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    // Work y-up so center, angle and the stretch direction keep their meaning.
    let uvUp = vec2f(uvContent.x, 1.0 - uvContent.y);
    let pr = rot2d(-radians(u.angle)) * (uvUp - u.center);

    // Line position along the rotated y axis (offset 0 = center).
    let line = u.offset * 0.5;
    let k = min(u.smoothness, max(u.reach, 0.0) * 0.49);

    // Source displacement: 0 below the line, ramps to reach across the
    // band, then holds at reach (shifting the rest of the image up).
    let disp = smin(smax(pr.y - line, 0.0, k), u.reach, k);

    let uv = rot2d(radians(u.angle)) * vec2f(pr.x, pr.y - disp) + u.center;
    return readTex(vec2f(uv.x, 1.0 - uv.y));
}
`,
};
