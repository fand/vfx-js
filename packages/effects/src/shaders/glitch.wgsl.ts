export const wgsl = {
    glitch: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    time: f32,
    intensity: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

// Level 0: some calls sit in branches on per-pixel noise.
fn sampleSrc(c: vec2f) -> vec4f {
    return textureSampleLevel(src, srcSampler, u.srcRectUv.xy + c * u.srcRectUv.zw, 0.0);
}

fn readTex(c: vec2f) -> vec4f {
    let inside = all(c >= vec2f(0.0)) && all(c <= vec2f(1.0));
    return select(vec4f(0.0), sampleSrc(c), inside);
}

fn nn(y: f32, t: f32) -> f32 {
    var n = (
        sin(y * 0.07 + t * 8.0 + sin(y * 0.5 + t * 10.0)) +
        sin(y * 0.7 + t * 2.0 + sin(y * 0.3 + t * 8.0)) * 0.7 +
        sin(y * 1.1 + t * 2.8) * 0.4
    );
    n += sin(y * 124.0 + t * 100.7) * sin(y * 877.0 - t * 38.8) * 0.3;
    return n;
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let uv = uvContent;
    var color = readTex(uv);

    let period = 3.14 * 10.0;
    let t = u.time - period * floor(u.time / period);

    // The noise rows run bottom-up, as in the earlier GLSL version.
    let y = 1.0 - uv.y;
    let noise = abs(nn(y, t));

    var v = fract(sin(t * 2.0) * 700.0);
    if (noise < 1.2) {
        v *= 0.01;
    }

    let focus = vec2f(0.5);
    let d = v * 0.6 * u.intensity;
    var ruv = focus + (uv - focus) * (1.0 - d);
    var guv = focus + (uv - focus) * (1.0 - 2.0 * d);
    var buv = focus + (uv - focus) * (1.0 - 3.0 * d);

    if (v > 0.1) {
        let row = floor(y * 13.0 * sin(35.0 * t)) + 1.0;
        if (sin(36.0 * row * v) > 0.9) {
            ruv.x = uv.x + sin(76.0 * row) * 0.1 * u.intensity;
            guv.x = uv.x + sin(34.0 * row) * 0.1 * u.intensity;
            buv.x = uv.x + sin(59.0 * row) * 0.1 * u.intensity;
        }

        let shift = pow(v * 1.5, 2.0) * 0.15 * u.intensity;
        color = vec4f(color.rgb * 0.3, color.a);
        color.r += readTex(vec2f(uv.x + sin(t * 123.45) * shift, uv.y)).r;
        color.g += readTex(vec2f(uv.x + sin(t * 157.67) * shift, uv.y)).g;
        color.b += readTex(vec2f(uv.x + sin(t * 143.67) * shift, uv.y)).b;
    }

    if (noise > 1.1) {
        color.r = color.r * 0.5 + color.r * sampleSrc(ruv).r;
        color.g = color.g * 0.5 + color.g * sampleSrc(guv).g;
        color.b = color.b * 0.5 + color.b * sampleSrc(buv).b;
        color *= 2.0;
    }

    return vec4f(color.rgb, smoothstep(0.0, 0.8, max(color.r, max(color.g, color.b))));
}
`,
};
