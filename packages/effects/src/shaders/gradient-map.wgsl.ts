export const MAX_STOPS = 8;

export const wgsl = {
    gradientMap: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    // sRGB stops in .rgb.
    colors: array<vec4f, ${MAX_STOPS}>,
    colorCount: i32,
    scatter: f32,
    offset: f32,
    repeatType: i32,
    frequency: f32,
    mixSpace: i32,
    time: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn hash12(p: vec2f) -> f32 {
    var p3 = fract(vec3f(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

fn srgb2lin(c: vec3f) -> vec3f { return pow(max(c, vec3f(0.0)), vec3f(2.2)); }
// Clamp first: OKLab interpolation can leave the gamut, and pow() of a
// negative value is NaN (renders as garbage/magenta).
fn lin2srgb(c: vec3f) -> vec3f { return pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.2)); }

fn lin2oklab(c: vec3f) -> vec3f {
    let l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
    let m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
    let s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
    let lms = pow(max(vec3f(l, m, s), vec3f(0.0)), vec3f(1.0 / 3.0));
    return vec3f(
        0.2104542553 * lms.x + 0.7936177850 * lms.y - 0.0040720468 * lms.z,
        1.9779984951 * lms.x - 2.4285922050 * lms.y + 0.4505937099 * lms.z,
        0.0259040371 * lms.x + 0.7827717662 * lms.y - 0.8086757660 * lms.z
    );
}
fn oklab2lin(lab: vec3f) -> vec3f {
    let l_ = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
    let m_ = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
    let s_ = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
    var lms = vec3f(l_, m_, s_);
    lms = lms * lms * lms;
    return vec3f(
        4.0767416621 * lms.x - 3.3077115913 * lms.y + 0.2309699292 * lms.z,
        -1.2684380046 * lms.x + 2.6097574011 * lms.y - 0.3413193965 * lms.z,
        -0.0041960863 * lms.x - 0.7034186147 * lms.y + 1.7076147010 * lms.z
    );
}

// Interpolate two sRGB colors in the selected space, returning sRGB.
fn mixColor(a: vec3f, b: vec3f, t: f32) -> vec3f {
    if (u.mixSpace == 1) {
        return lin2srgb(mix(srgb2lin(a), srgb2lin(b), t));
    } else if (u.mixSpace == 2) {
        let oa = lin2oklab(srgb2lin(a));
        let ob = lin2oklab(srgb2lin(b));
        return lin2srgb(oklab2lin(mix(oa, ob, t)));
    }
    return mix(a, b, t);
}

// Fold t into [0, 1] per the repeat mode (none = clamp).
fn applyRepeat(t: f32) -> f32 {
    if (u.repeatType == 1) {
        return fract(t);
    }
    if (u.repeatType == 2) {
        return 1.0 - abs(1.0 - fract(t * 0.5) * 2.0);
    }
    return clamp(t, 0.0, 1.0);
}

fn sampleGradient(t: f32) -> vec3f {
    let f = t * f32(u.colorCount - 1);
    let i = clamp(i32(floor(f)), 0, u.colorCount - 2);
    let frac = clamp(f - f32(i), 0.0, 1.0);
    return clamp(mixColor(u.colors[i].rgb, u.colors[i + 1].rgb, frac), vec3f(0.0), vec3f(1.0));
}

@fragment
fn main(
    @builtin(position) position: vec4f,
    @location(1) uvContent: vec2f,
) -> @location(0) vec4f {
    let tex = textureSample(src, srcSampler, u.srcRectUv.xy + uvContent * u.srcRectUv.zw);
    // src is premultiplied; take luma of the straight color.
    let rgb = select(vec3f(0.0), tex.rgb / tex.a, tex.a > 0.0);
    var l = dot(rgb, vec3f(0.299, 0.587, 0.114));
    // Hash in pixel space; hash12 degenerates on tiny [0,1] uv inputs.
    // It runs top-down, so the scatter noise differs from the earlier GLSL.
    l += u.scatter * (hash12(position.xy) - 0.5);

    // offset (and time drift) advance one full cycle per unit, so a 0->1
    // offset sweep runs (frequency) cycles.
    let t = applyRepeat((l + u.offset + u.time) * u.frequency);
    // Premultiply: the final blit is premultiplied, so non-zero rgb in
    // transparent areas would add to the background as stray color.
    return vec4f(sampleGradient(t) * tex.a, tex.a);
}
`,
};
