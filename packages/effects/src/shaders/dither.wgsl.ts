export const wgsl = {
    dither: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    monoColor: vec4f,
    resolution: vec2f,
    style: i32,
    size: f32,
    levels: f32,
    brightness: f32,
    contrast: f32,
    mono: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

// Recursive Bayer ordered-dither thresholds, in [0, 1).
fn bayer2(p: vec2f) -> f32 {
    let a = floor(p);
    return fract(a.x / 2.0 + a.y * a.y * 0.75);
}
fn bayer4(a: vec2f) -> f32 { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
fn bayer8(a: vec2f) -> f32 { return bayer4(0.5 * a) * 0.25 + bayer2(a); }
fn bayer16(a: vec2f) -> f32 { return bayer8(0.5 * a) * 0.25 + bayer2(a); }

fn hash12(p: vec2f) -> f32 {
    var p3 = fract(vec3f(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

fn threshold(cell: vec2f) -> f32 {
    switch u.style {
        case 0: { return bayer2(cell); }
        case 1: { return bayer4(cell); }
        case 2: { return bayer8(cell); }
        case 3: { return bayer16(cell); }
        // Blue noise: approximated by a per-cell hash (not a true blue spectrum).
        case 4: { return hash12(cell); }
        // Threshold: no pattern, hard quantization.
        default: { return 0.5; }
    }
}

@fragment
fn main(
    @builtin(position) position: vec4f,
    @location(1) uvContent: vec2f,
) -> @location(0) vec4f {
    let cellSize = max(1.0, u.size);
    // Cells run bottom-up, as in the earlier GLSL version. fragUp is
    // gl_FragCoord less the target height, which cancels out below.
    let fragUp = vec2f(position.x, -position.y);
    let uvUp = vec2f(uvContent.x, 1.0 - uvContent.y);
    // Content origin in fragment px (constant across the element). Bucketing
    // on the integer fragment grid keeps cells square; anchoring to this
    // origin (not the raw fragment position) ties the pattern to the src
    // rect, not the screen.
    let originPx = floor(fragUp - uvUp * u.resolution + 0.5);
    // Pixel position measured from the src-rect center.
    let centerPx = fragUp - originPx - 0.5 * u.resolution;
    let cell = floor(centerPx / cellSize);
    // Sample once per cell so each cell is a single flat color.
    let cellUp = ((cell + 0.5) * cellSize) / u.resolution + 0.5;
    let cellUv = vec2f(cellUp.x, 1.0 - cellUp.y);
    let tex = textureSample(src, srcSampler, u.srcRectUv.xy + cellUv * u.srcRectUv.zw);
    // Quantize straight color.
    var c = select(vec3f(0.0), tex.rgb / tex.a, tex.a > 0.0);
    c = (c - 0.5) * u.contrast + 0.5;
    c *= u.brightness;

    let th = threshold(cell);
    let steps = max(1.0, u.levels - 1.0);

    if (u.mono > 0.5) {
        let l = dot(c, vec3f(0.299, 0.587, 0.114));
        let q = clamp(floor(l * steps + th) / steps, 0.0, 1.0);
        let a = tex.a * u.monoColor.a;
        return vec4f(u.monoColor.rgb * q * a, a);
    }
    let q = clamp(floor(c * steps + th) / steps, vec3f(0.0), vec3f(1.0));
    return vec4f(q * tex.a, tex.a);
}
`,
};
