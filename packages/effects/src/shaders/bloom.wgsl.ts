// Bloom passes, shared by BloomEffect and (the upsample) SwirlParticleEffect.

// COD:AW (Jimenez 2014) / Unity HDRP soft-knee brightness response: the
// share of a pixel of brightness `br` that blooms. A quadratic ramp of
// half-width `knee` centred on `threshold`; knee 0 is a hard threshold.
const WGSL_BLOOM_KNEE = /* wgsl */ `
fn bloomKnee(br: f32, threshold: f32, knee: f32) -> f32 {
    var rq = clamp(br - threshold + knee, 0.0, 2.0 * knee);
    rq = rq * rq / (4.0 * knee + 1e-4);
    return max(rq, br - threshold) / max(br, 1e-4);
}
`;

export const wgsl = {
    // Threshold + sRGB→linear decode. Bloom math runs in linear space so
    // downsample averages reflect light intensity (not perceptual levels)
    // and Rec.709 luma coefficients apply correctly. `pow(2.2)` is the
    // standard fast approximation of the sRGB EOTF.
    //
    // The inner-rect boundary is *smoothly* masked (was a hard cutoff):
    // the pyramid would otherwise capture a bright↔0 step at the pad edge,
    // which reappears as a visible ring after gamma-encoded composite.
    // Fading `f` (and the lin*f it premultiplies) across `edgeFade` uv
    // units past the inner rect gives the cascade a continuous input and
    // kills the ring at the source.
    threshold: /* wgsl */ `
struct Uniforms {
    threshold: f32,
    softness: f32,
    edgeFade: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
${WGSL_BLOOM_KNEE}
@fragment
fn main(
    @location(1) uvContent: vec2f,
    @location(2) uvSrc: vec2f,
) -> @location(0) vec4f {
    let insideSrc = step(vec2f(0.0), uvSrc) * step(uvSrc, vec2f(1.0));
    let srcMask = insideSrc.x * insideSrc.y;
    let srgb = textureSample(src, srcSampler, clamp(uvSrc, vec2f(0.0), vec2f(1.0))).rgb * srcMask;
    let lin = pow(srgb, vec3f(2.2));

    let br = max(max(lin.r, lin.g), lin.b);
    let contribution = bloomKnee(br, u.threshold, u.threshold * u.softness);

    let outside = max(vec2f(0.0), max(-uvContent, uvContent - 1.0));
    let outDist = max(outside.x, outside.y);
    let mask = 1.0 - smoothstep(0.0, u.edgeFade, outDist);
    let f = contribution * mask;
    return vec4f(lin * f, f);
}
`,
    // 13-tap downsample. Five 2×2 boxes (4 outer + 1 inner). Default path
    // weights them 0.125×4 + 0.5 (COD:AW partial-overlap). `karis=1`
    // replaces that with a per-box Karis average — boxes are weighted
    // equally and modulated by 1/(1+luma) — to suppress fireflies on the
    // first downsample.
    downsample: /* wgsl */ `
struct Uniforms {
    texelSize: vec2f,
    karis: i32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn luma(c: vec3f) -> f32 {
    return dot(c, vec3f(0.2126, 0.7152, 0.0722));
}

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let t = u.texelSize;
    let a = textureSample(src, srcSampler, uv + vec2f(-2.0 * t.x, -2.0 * t.y));
    let b = textureSample(src, srcSampler, uv + vec2f( 0.0,       -2.0 * t.y));
    let c = textureSample(src, srcSampler, uv + vec2f( 2.0 * t.x, -2.0 * t.y));
    let d = textureSample(src, srcSampler, uv + vec2f(-2.0 * t.x,  0.0));
    let e = textureSample(src, srcSampler, uv);
    let f = textureSample(src, srcSampler, uv + vec2f( 2.0 * t.x,  0.0));
    let g = textureSample(src, srcSampler, uv + vec2f(-2.0 * t.x,  2.0 * t.y));
    let h = textureSample(src, srcSampler, uv + vec2f( 0.0,        2.0 * t.y));
    let i = textureSample(src, srcSampler, uv + vec2f( 2.0 * t.x,  2.0 * t.y));
    let j = textureSample(src, srcSampler, uv + vec2f(-1.0 * t.x, -1.0 * t.y));
    let k = textureSample(src, srcSampler, uv + vec2f( 1.0 * t.x, -1.0 * t.y));
    let l = textureSample(src, srcSampler, uv + vec2f(-1.0 * t.x,  1.0 * t.y));
    let m = textureSample(src, srcSampler, uv + vec2f( 1.0 * t.x,  1.0 * t.y));

    let box1 = (a + b + d + e) * 0.25;
    let box2 = (b + c + e + f) * 0.25;
    let box3 = (d + e + g + h) * 0.25;
    let box4 = (e + f + h + i) * 0.25;
    let box5 = (j + k + l + m) * 0.25;

    if (u.karis == 1) {
        let w1 = 1.0 / (1.0 + luma(box1.rgb));
        let w2 = 1.0 / (1.0 + luma(box2.rgb));
        let w3 = 1.0 / (1.0 + luma(box3.rgb));
        let w4 = 1.0 / (1.0 + luma(box4.rgb));
        let w5 = 1.0 / (1.0 + luma(box5.rgb));
        return (box1 * w1 + box2 * w2 + box3 * w3 + box4 * w4 + box5 * w5)
            / (w1 + w2 + w3 + w4 + w5);
    }
    return box1 * 0.125 + box2 * 0.125 + box3 * 0.125 + box4 * 0.125
        + box5 * 0.5;
}
`,
    // 3x3 tent upsample of the smaller level, added to the larger one:
    // srcLarge * weightLarge + tent(srcSmall) * weightSmall.
    upsample: /* wgsl */ `
struct Uniforms {
    texelSize: vec2f,
    weightLarge: f32,
    weightSmall: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var srcSmall: texture_2d<f32>;
@group(0) @binding(2) var srcSmallSampler: sampler;
@group(0) @binding(3) var srcLarge: texture_2d<f32>;
@group(0) @binding(4) var srcLargeSampler: sampler;

fn small(uv: vec2f) -> vec4f {
    return textureSample(srcSmall, srcSmallSampler, uv);
}

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let t = u.texelSize;
    var sum = vec4f(0.0);
    sum += small(uv + vec2f(-t.x, -t.y)) * 1.0;
    sum += small(uv + vec2f( 0.0, -t.y)) * 2.0;
    sum += small(uv + vec2f( t.x, -t.y)) * 1.0;
    sum += small(uv + vec2f(-t.x,  0.0)) * 2.0;
    sum += small(uv                    ) * 4.0;
    sum += small(uv + vec2f( t.x,  0.0)) * 2.0;
    sum += small(uv + vec2f(-t.x,  t.y)) * 1.0;
    sum += small(uv + vec2f( 0.0,  t.y)) * 2.0;
    sum += small(uv + vec2f( t.x,  t.y)) * 1.0;
    sum *= 1.0 / 16.0;
    return textureSample(srcLarge, srcLargeSampler, uv) * u.weightLarge + sum * u.weightSmall;
}
`,
    // Composite: 5×5 binomial-gaussian upsample of bloom from half-res →
    // full-res, decode the sRGB src to linear, add the linear halo, then
    // re-encode once. Doing the single pow at the end means dither can be
    // injected right before 8-bit quantisation — where banding actually
    // forms. Gaussian (vs tent) gives a round falloff with no step
    // response, so concentric rings from the pyramid's reconstruction no
    // longer show up on the visible pass.
    //
    // Output is *premultiplied*: the runtime blends with (ONE, 1-SRC_ALPHA)
    // when writing to screen, so the low-intensity halo in the pad area
    // (where sRGB-encoded `rgb` is still visibly bright due to pow(1/2.2)'s
    // infinite slope at 0) correctly fades via its alpha instead of painting
    // a visible ring.
    //
    // Dither noise runs on target pixels from the top, so with `dither` > 0 the
    // noise pattern is not the one the earlier GLSL drew. It is noise either way.
    composite: /* wgsl */ `
struct Uniforms {
    texelSize: vec2f,
    intensity: f32,
    dither: f32,
    edgeFade: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@group(0) @binding(3) var bloom: texture_2d<f32>;
@group(0) @binding(4) var bloomSampler: sampler;

fn ign(p: vec2f) -> f32 {
    return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
}

fn bloomAt(uv: vec2f) -> vec4f {
    return textureSample(bloom, bloomSampler, uv);
}

@fragment
fn main(
    @builtin(position) position: vec4f,
    @location(0) uv: vec2f,
    @location(1) uvContent: vec2f,
    @location(2) uvSrc: vec2f,
) -> @location(0) vec4f {
    let t = u.texelSize * 1.2;
    var b = vec4f(0.0);
    b += bloomAt(uv + vec2f(-t.x, -t.y)) * 25.0;
    b += bloomAt(uv + vec2f( 0.0, -t.y)) * 30.0;
    b += bloomAt(uv + vec2f( t.x, -t.y)) * 25.0;
    b += bloomAt(uv + vec2f(-t.x,  0.0)) * 30.0;
    b += bloomAt(uv                    ) * 36.0;
    b += bloomAt(uv + vec2f( t.x,  0.0)) * 30.0;
    b += bloomAt(uv + vec2f(-t.x,  t.y)) * 25.0;
    b += bloomAt(uv + vec2f( 0.0,  t.y)) * 30.0;
    b += bloomAt(uv + vec2f( t.x,  t.y)) * 25.0;
    b *= 1.0 / 256.0;

    let insideSrc = step(vec2f(0.0), uvSrc) * step(uvSrc, vec2f(1.0));
    let srcMask = insideSrc.x * insideSrc.y;
    var baseColor = textureSample(src, srcSampler, clamp(uvSrc, vec2f(0.0), vec2f(1.0))) * srcMask;
    // src is premultiplied; decode the straight color.
    baseColor = vec4f(
        select(vec3f(0.0), baseColor.rgb / baseColor.a, baseColor.a > 0.0),
        baseColor.a,
    );
    let outside = max(vec2f(0.0), max(-uvContent, uvContent - 1.0));
    let outDist = max(outside.x, outside.y);
    baseColor.a *= 1.0 - smoothstep(0.0, u.edgeFade, outDist);

    let baseLin = pow(baseColor.rgb, vec3f(2.2));
    let lin = baseLin + max(b.rgb, vec3f(0.0)) * u.intensity;
    var rgb = pow(max(lin, vec3f(0.0)), vec3f(1.0 / 2.2));

    let p = position.xy;
    let n1 = vec3f(ign(p), ign(p + 17.0), ign(p + 41.0));
    let n2 = vec3f(ign(p + 113.0), ign(p + 131.0), ign(p + 149.0));
    rgb += (n1 + n2 - 1.0) * u.dither / 255.0;

    let a = clamp(max(baseColor.a, b.a * u.intensity), 0.0, 1.0);
    return vec4f(rgb * a, a);
}
`,
};
