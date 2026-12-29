export const wgsl = {
    rgbShift: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    time: f32,
    amp: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn readTex(c: vec2f) -> vec4f {
    let color = textureSample(src, srcSampler, u.srcRectUv.xy + c * u.srcRectUv.zw);
    let inside = all(c >= vec2f(0.0)) && all(c <= vec2f(1.0));
    return select(vec4f(0.0), color, inside);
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
    var uvr = uv;
    var uvg = uv;
    var uvb = uv;

    let t = u.time - 30.0 * floor(u.time / 30.0);

    // The noise runs bottom-up, as in the earlier GLSL version.
    let y = 1.0 - uv.y;
    if (abs(nn(y, t)) > 1.0) {
        uvr.x += nn(y, t) * u.amp;
        uvg.x += nn(y, t + 10.0) * u.amp;
        uvb.x += nn(y, t + 20.0) * u.amp;
    }

    let cr = readTex(uvr);
    let cg = readTex(uvg);
    let cb = readTex(uvb);

    return vec4f(cr.r, cg.g, cb.b, smoothstep(0.0, 1.0, cr.a + cg.a + cb.a));
}
`,
};
