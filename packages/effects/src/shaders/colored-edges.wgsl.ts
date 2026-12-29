export const wgsl = {
    coloredEdges: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    color1: vec4f,
    color2: vec4f,
    background: vec4f,
    resolution: vec2f,
    threshold: f32,
    thickness: f32,
    intensity: f32,
    opacity: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn sampleSrc(uv: vec2f) -> vec3f {
    return textureSample(src, srcSampler, u.srcRectUv.xy + uv * u.srcRectUv.zw).rgb;
}

fn lum(c: vec3f) -> f32 {
    return dot(c, vec3f(0.299, 0.587, 0.114));
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let d = u.thickness / u.resolution;
    // Sobel gradient on luminance.
    let tl = lum(sampleSrc(uvContent + vec2f(-d.x, -d.y)));
    let tc = lum(sampleSrc(uvContent + vec2f(0.0, -d.y)));
    let tr = lum(sampleSrc(uvContent + vec2f(d.x, -d.y)));
    let ml = lum(sampleSrc(uvContent + vec2f(-d.x, 0.0)));
    let mr = lum(sampleSrc(uvContent + vec2f(d.x, 0.0)));
    let bl = lum(sampleSrc(uvContent + vec2f(-d.x, d.y)));
    let bc = lum(sampleSrc(uvContent + vec2f(0.0, d.y)));
    let br = lum(sampleSrc(uvContent + vec2f(d.x, d.y)));

    let gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
    let gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
    let g = length(vec2f(gx, gy));

    let e = clamp(g * u.intensity - u.threshold, 0.0, 1.0);
    let edgeCol = mix(u.color1.rgb, u.color2.rgb, clamp(g, 0.0, 1.0));
    let base = mix(u.background.rgb, edgeCol, e);

    // Opacity blends the untouched source back in over the edge render.
    let orig = sampleSrc(uvContent);
    return vec4f(mix(base, orig, u.opacity), 1.0);
}
`,
};
