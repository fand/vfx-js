export const wgsl = {
    rgbGlitch: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    time: f32,
    amount: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn readTex(c: vec2f) -> vec4f {
    let color = textureSample(src, srcSampler, u.srcRectUv.xy + c * u.srcRectUv.zw);
    let inside = all(c >= vec2f(0.0)) && all(c <= vec2f(1.0));
    return select(vec4f(0.0), color, inside);
}

fn random(st: vec2f) -> f32 {
    return fract(sin(dot(st, vec2f(948.0, 824.0))) * 30284.0);
}

fn shift(t: f32, seed: f32) -> f32 {
    return random(vec2f(t, seed)) * (u.amount * 2.0) - u.amount;
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let uv = uvContent;
    var uvr = uv;
    var uvg = uv;
    var uvb = uv;

    let tt = u.time - 17.0 * floor(u.time / 17.0);

    if (fract(tt * 0.73) > 0.8 || fract(tt * 0.91) > 0.8) {
        let t = floor(tt * 11.0);

        // The blocks count bottom-up, as in the earlier GLSL version.
        let uvUp = vec2f(uv.x, 1.0 - uv.y);

        let n = random(vec2f(t, floor(uvUp.y * 17.7)));
        if (n > 0.7) {
            uvr.x += shift(t, 1.0);
            uvg.x += shift(t, 2.0);
            uvb.x += shift(t, 3.0);
        }

        let ny = random(t * 17.0 + floor(uvUp * 19.7));
        if (ny > 0.7) {
            uvr.x += shift(t, 4.0);
            uvg.x += shift(t, 5.0);
            uvb.x += shift(t, 6.0);
        }
    }

    let cr = readTex(uvr);
    let cg = readTex(uvg);
    let cb = readTex(uvb);

    return vec4f(cr.r, cg.g, cb.b, step(0.1, cr.a + cg.a + cb.a));
}
`,
};
