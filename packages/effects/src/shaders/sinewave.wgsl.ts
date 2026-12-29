export const wgsl = {
    sinewave: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    time: f32,
    amp: f32,
    frequency: f32,
    blurDx: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn readTex(c: vec2f) -> vec4f {
    let color = textureSample(src, srcSampler, u.srcRectUv.xy + c * u.srcRectUv.zw);
    let inside = all(c >= vec2f(0.0)) && all(c <= vec2f(1.0));
    return select(vec4f(0.0), color, inside);
}

fn draw(uv: vec2f) -> vec4f {
    var uvr = uv;
    var uvg = uv;
    var uvb = uv;

    // The wave runs bottom-up, as in the earlier GLSL version.
    let phase = (1.0 - uv.y) * u.frequency + u.time * 3.0;
    uvr.x += sin(phase) * u.amp;
    uvg.x += sin(phase + 0.4) * u.amp;
    uvb.x += sin(phase + 0.8) * u.amp;

    let cr = readTex(uvr);
    let cg = readTex(uvg);
    let cb = readTex(uvb);

    return vec4f(cr.r, cg.g, cb.b, cr.a + cg.a + cb.a);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let uv = uvContent;

    // blurDx == 0 collapses the 3 taps to one sample.
    let dx = vec2f(u.blurDx, 0.0);
    return (draw(uv) * 2.0 + draw(uv + dx) + draw(uv - dx)) / 4.0;
}
`,
};
