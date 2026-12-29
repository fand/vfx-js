// The output passes of the 3D silhouette effects (see ../_scene3d.ts).
export const wgsl = {
    // Premultiplied output. The scene's alpha is 1 where the backdrop
    // shows; lights on a black backdrop are additive over the page.
    composite: /* wgsl */ `
struct Uniforms {
    raw: i32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var scene: texture_2d<f32>;
@group(0) @binding(2) var sceneSampler: sampler;

fn softClip(x: vec3f) -> vec3f {
    let k = 0.8 + 0.2 * (1.0 - exp(-(x - 0.8) / 0.2));
    return mix(x, k, step(vec3f(0.8), x));
}

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let s = textureSample(scene, sceneSampler, uv);
    if (u.raw != 0) {
        return s;
    }
    let col = softClip(max(s.rgb, vec3f(0.0)));
    let a = clamp(max(s.a, max(col.r, max(col.g, col.b))), 0.0, 1.0);
    return vec4f(min(col, vec3f(a)), a);
}
`,
    // FXAA (after the public domain FXAA 3 by Timothy Lottes, in its
    // compact form): blur along the local edge direction, unless that
    // reaches past the local luma range. Works on the premultiplied output.
    fxaa: /* wgsl */ `
struct Uniforms {
    texel: vec2f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var srcTexSampler: sampler;

fn luma(c: vec4f) -> f32 {
    return dot(c.rgb, vec3f(0.299, 0.587, 0.114));
}

fn at(p: vec2f) -> vec4f {
    return textureSampleLevel(srcTex, srcTexSampler, p, 0.0);
}

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let m = at(uv);
    let lNW = luma(at(uv + u.texel * vec2f(-1.0, -1.0)));
    let lNE = luma(at(uv + u.texel * vec2f(1.0, -1.0)));
    let lSW = luma(at(uv + u.texel * vec2f(-1.0, 1.0)));
    let lSE = luma(at(uv + u.texel * vec2f(1.0, 1.0)));
    let lM = luma(m);
    let lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
    let lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
    if (lMax - lMin < max(0.03, lMax * 0.1)) {
        return m;
    }
    var dir = vec2f(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
    let reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
    let rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
    dir = clamp(dir * rcp, vec2f(-8.0), vec2f(8.0)) * u.texel;
    let a = 0.5 * (at(uv + dir * (1.0 / 3.0 - 0.5)) + at(uv + dir * (2.0 / 3.0 - 0.5)));
    let b = a * 0.5 + 0.25 * (at(uv - dir * 0.5) + at(uv + dir * 0.5));
    let lB = luma(b);
    return select(b, a, lB < lMin || lB > lMax);
}
`,
    copy: /* wgsl */ `
@group(0) @binding(0) var srcTex: texture_2d<f32>;
@group(0) @binding(1) var srcTexSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    return textureSample(srcTex, srcTexSampler, uv);
}
`,
};
