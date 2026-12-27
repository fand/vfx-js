// Motion vectors are in px with y up, and the block grid starts at the
// bottom, as in the earlier GLSL version.

// Bounds check for draws into the padded `ctx.target`.
const OUTSIDE = /* wgsl */ `
fn outside(uv: vec2f) -> bool {
    return any(uv < vec2f(0.0)) || any(uv > vec2f(1.0));
}
`;

// BT.601 luma / chroma. Both are linear, so the residual planes are
// derived from the shared RGB residual: luma(res) and chroma(res) - 0.5.
const Y601 = /* wgsl */ `
fn luma(c: vec3f) -> f32 {
    return dot(c, vec3f(0.299, 0.587, 0.114));
}
fn chroma(c: vec3f) -> vec2f {
    return vec2f(
        dot(c, vec3f(-0.168736, -0.331264, 0.5)),
        dot(c, vec3f(0.5, -0.418688, -0.081312)),
    ) + 0.5;
}
`;

export const wgsl = {
    // Copy of an internal RT (premultiplied) to the canvas.
    // Transparent outside the content, so a padded target doesn't stretch the edges.
    display: /* wgsl */ `
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var texSampler: sampler;
${OUTSIDE}
@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let color = textureSampleLevel(tex, texSampler, uvContent, 0.0);
    return select(color, vec4f(0.0), outside(uvContent));
}
`,

    // Motion estimation: one fragment per block. SAD block matching searches
    // the reference over a +/-search window and writes the displacement (px)
    // that best matches the current block into .rg.
    // A small length bias breaks ties toward (0,0) so flat blocks don't latch
    // onto spurious large vectors.
    // Also picks the block mode into .b (1 = intra): random refresh, or a
    // poor best match, like an encoder falling back to intra.
    motionEstimate: /* wgsl */ `
struct Uniforms {
    resolution: vec2f,
    blockGrid: vec2f,
    blockSize: f32,
    search: f32,
    stepPx: f32,
    healRate: f32,
    healThreshold: f32,
    frame: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var curTex: texture_2d<f32>;
@group(0) @binding(2) var curTexSampler: sampler;
@group(0) @binding(3) var refTex: texture_2d<f32>;
@group(0) @binding(4) var refTexSampler: sampler;

fn hash(p: vec3f) -> f32 {
    let q = vec3u(p) * vec3u(1597334673u, 3812015801u, 2798796415u);
    return f32((q.x ^ q.y ^ q.z) * 1597334673u) / 4294967295.0;
}

// y-up px to top-left uv.
fn toUv(pUp: vec2f) -> vec2f {
    return vec2f(pUp.x, u.resolution.y - pUp.y) / u.resolution;
}

@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let block = vec2f(floor(pos.x), u.blockGrid.y - 1.0 - floor(pos.y));
    let base = block * u.blockSize;

    // Cache the current block's 3x3 samples and their offsets in the block;
    // the offsets are the same for every candidate.
    var cs: array<vec3f, 9>;
    var off: array<vec2f, 9>;
    for (var i = 0; i < 3; i++) {
        for (var j = 0; j < 3; j++) {
            let k = i * 3 + j;
            off[k] = vec2f(f32(1 + i * 2), f32(1 + j * 2)) / 6.0 * u.blockSize;
            cs[k] = textureSampleLevel(curTex, curTexSampler, toUv(base + off[k] + 0.5), 0.0).rgb;
        }
    }

    var bestMove = vec2f(0.0);
    var bestSad = 1e9;
    var bestRaw = 0.0;
    for (var by = -u.search; by <= u.search; by += 1.0) {
        for (var bx = -u.search; bx <= u.search; bx += 1.0) {
            let cand = vec2f(bx, by) * u.stepPx;
            var sad = 0.0;
            for (var k = 0; k < 9; k++) {
                let cRef = textureSampleLevel(refTex, refTexSampler, toUv(base + off[k] + cand + 0.5), 0.0).rgb;
                sad += dot(abs(cs[k] - cRef), vec3f(1.0));
            }
            let raw = sad;
            sad += length(cand) * 0.0025;
            if (sad < bestSad) {
                bestSad = sad;
                bestRaw = raw;
                bestMove = cand;
            }
        }
    }

    // Mean abs diff per channel, 0..1.
    let err = bestRaw / 27.0;
    let intra = hash(vec3f(block, u.frame)) < u.healRate || err > u.healThreshold;
    return vec4f(bestMove, select(0.0, 1.0, intra), 1.0);
}
`,

    // Residual = cur - motionComp(ref, mv). Signed, so it needs a float RT.
    residual: /* wgsl */ `
struct Uniforms {
    resolution: vec2f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var curTex: texture_2d<f32>;
@group(0) @binding(2) var curTexSampler: sampler;
@group(0) @binding(3) var refTex: texture_2d<f32>;
@group(0) @binding(4) var refTexSampler: sampler;
@group(0) @binding(5) var mvTex: texture_2d<f32>;
@group(0) @binding(6) var mvTexSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let mv = textureSampleLevel(mvTex, mvTexSampler, uv, 0.0).rg;
    let cur = textureSampleLevel(curTex, curTexSampler, uv, 0.0).rgb;
    let pred = textureSampleLevel(refTex, refTexSampler, uv + vec2f(mv.x, -mv.y) / u.resolution, 0.0).rgb;
    return vec4f(cur - pred, 1.0);
}
`,

    // Decode. intra: seed from the clean source. inter: motion-comp the
    // held accumulator and add the residual (this is where the mosh lives).
    decode: /* wgsl */ `
struct Uniforms {
    resolution: vec2f,
    intra: f32,
    useResidual: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var accumTex: texture_2d<f32>;
@group(0) @binding(2) var accumTexSampler: sampler;
@group(0) @binding(3) var mvTex: texture_2d<f32>;
@group(0) @binding(4) var mvTexSampler: sampler;
@group(0) @binding(5) var videoTex: texture_2d<f32>;
@group(0) @binding(6) var videoTexSampler: sampler;
@group(0) @binding(7) var residualTex: texture_2d<f32>;
@group(0) @binding(8) var residualTexSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let motion = textureSampleLevel(mvTex, mvTexSampler, uv, 0.0);
    if (u.intra > 0.5 || motion.b > 0.5) {
        return vec4f(textureSampleLevel(videoTex, videoTexSampler, uv, 0.0).rgb, 1.0);
    }
    let pred = textureSampleLevel(accumTex, accumTexSampler, uv + vec2f(motion.x, -motion.y) / u.resolution, 0.0).rgb;
    var res = vec3f(0.0);
    if (u.useResidual > 0.5) {
        res = textureSampleLevel(residualTex, residualTexSampler, uv, 0.0).rgb;
    }
    // Clamp like an 8-bit decoder so the feedback can't run away to white.
    return vec4f(clamp(pred + res, vec3f(0.0), vec3f(1.0)), 1.0);
}
`,

    // Debug view: motion field as HSV (hue = direction, value = magnitude).
    viewMotion: /* wgsl */ `
struct Uniforms {
    mvScale: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var mvTex: texture_2d<f32>;
@group(0) @binding(2) var mvTexSampler: sampler;

fn hsv(c: vec3f) -> vec3f {
    let K = vec4f(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    let p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, vec3f(0.0), vec3f(1.0)), c.y);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let mv = textureSampleLevel(mvTex, mvTexSampler, uvContent, 0.0).rg;
    let ang = atan2(mv.y, mv.x) / 6.28318 + 0.5;
    let mag = clamp(length(mv) / max(u.mvScale, 1.0), 0.0, 1.0);
    return vec4f(hsv(vec3f(ang, 0.9, 0.15 + 0.85 * mag)), 1.0);
}
`,

    // Debug view: signed residual remapped to gray (0.5 = zero).
    viewResidual: /* wgsl */ `
@group(0) @binding(0) var residualTex: texture_2d<f32>;
@group(0) @binding(1) var residualTexSampler: sampler;

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let r = textureSampleLevel(residualTex, residualTexSampler, uvContent, 0.0).rgb;
    return vec4f(clamp(r * 0.5 + 0.5, vec3f(0.0), vec3f(1.0)), 1.0);
}
`,

    // Chroma residual (half res), zero-centered (Cb,Cr). Built with the SAME
    // truncated chroma MV as the decode prediction, so the two cancel when
    // residual is on, leaving the truncation drift to show only in pure motion.
    residualChroma: /* wgsl */ `
struct Uniforms {
    chromaRes: vec2f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var curTex: texture_2d<f32>;
@group(0) @binding(2) var curTexSampler: sampler;
@group(0) @binding(3) var refTex: texture_2d<f32>;
@group(0) @binding(4) var refTexSampler: sampler;
@group(0) @binding(5) var mvTex: texture_2d<f32>;
@group(0) @binding(6) var mvTexSampler: sampler;
${Y601}
@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let mvc = floor(textureSampleLevel(mvTex, mvTexSampler, uv, 0.0).rg * 0.5);
    let pred = chroma(textureSampleLevel(refTex, refTexSampler, uv + vec2f(mvc.x, -mvc.y) / u.chromaRes, 0.0).rgb);
    return vec4f(chroma(textureSampleLevel(curTex, curTexSampler, uv, 0.0).rgb) - pred, 0.0, 1.0);
}
`,

    // Luma decode (full res). Writes Y into .r of the shared accumulator.
    decodeLuma: /* wgsl */ `
struct Uniforms {
    resolution: vec2f,
    intra: f32,
    useResidual: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var accumTex: texture_2d<f32>;
@group(0) @binding(2) var accumTexSampler: sampler;
@group(0) @binding(3) var mvTex: texture_2d<f32>;
@group(0) @binding(4) var mvTexSampler: sampler;
@group(0) @binding(5) var videoTex: texture_2d<f32>;
@group(0) @binding(6) var videoTexSampler: sampler;
@group(0) @binding(7) var residualTex: texture_2d<f32>;
@group(0) @binding(8) var residualTexSampler: sampler;
${Y601}
@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let motion = textureSampleLevel(mvTex, mvTexSampler, uv, 0.0);
    // I-frame: pass the input through.
    if (u.intra > 0.5 || motion.b > 0.5) {
        return vec4f(luma(textureSampleLevel(videoTex, videoTexSampler, uv, 0.0).rgb), 0.0, 0.0, 1.0);
    }
    // P-frame: luma from the accumulator plus the residual.
    let pred = textureSampleLevel(accumTex, accumTexSampler, uv + vec2f(motion.x, -motion.y) / u.resolution, 0.0).r;
    var res = 0.0;
    if (u.useResidual > 0.5) {
        res = luma(textureSampleLevel(residualTex, residualTexSampler, uv, 0.0).rgb);
    }
    return vec4f(clamp(pred + res, 0.0, 1.0), 0.0, 0.0, 1.0);
}
`,

    // Chroma decode (half res). Writes (Cb,Cr) into .rg of the chroma plane.
    // The truncated chroma MV (floor(mv * 0.5)) is the datamosh color drift:
    // chroma moves by half the luma motion, rounded down, so color slides
    // off the luma edges.
    decodeChroma: /* wgsl */ `
struct Uniforms {
    chromaRes: vec2f,
    intra: f32,
    useResidual: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var chromaAccTex: texture_2d<f32>;
@group(0) @binding(2) var chromaAccTexSampler: sampler;
@group(0) @binding(3) var mvTex: texture_2d<f32>;
@group(0) @binding(4) var mvTexSampler: sampler;
@group(0) @binding(5) var videoTex: texture_2d<f32>;
@group(0) @binding(6) var videoTexSampler: sampler;
@group(0) @binding(7) var residualChromaTex: texture_2d<f32>;
@group(0) @binding(8) var residualChromaTexSampler: sampler;
${Y601}
@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let motion = textureSampleLevel(mvTex, mvTexSampler, uv, 0.0);
    // I-frame: pass the input through.
    if (u.intra > 0.5 || motion.b > 0.5) {
        return vec4f(chroma(textureSampleLevel(videoTex, videoTexSampler, uv, 0.0).rgb), 0.0, 1.0);
    }
    // P-frame: chroma from the accumulator plus the residual, which uses
    // the same truncated MV, so they cancel when residual is on.
    let mvc = floor(motion.xy * 0.5);
    let pred = textureSampleLevel(chromaAccTex, chromaAccTexSampler, uv + vec2f(mvc.x, -mvc.y) / u.chromaRes, 0.0).rg;
    var res = vec2f(0.0);
    if (u.useResidual > 0.5) {
        res = textureSampleLevel(residualChromaTex, residualChromaTexSampler, uv, 0.0).rg;
    }
    return vec4f(clamp(pred + res, vec2f(0.0), vec2f(1.0)), 0.0, 1.0);
}
`,

    // YCbCr 4:2:0 to RGB. Luma full res, chroma upsampled (bilinear) from
    // the half-res plane. chromaGain boosts saturation.
    displayYcbcr: /* wgsl */ `
struct Uniforms {
    chromaGain: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var lumaAccTex: texture_2d<f32>;
@group(0) @binding(2) var lumaAccTexSampler: sampler;
@group(0) @binding(3) var chromaAccTex: texture_2d<f32>;
@group(0) @binding(4) var chromaAccTexSampler: sampler;
${OUTSIDE}
@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let luma = textureSampleLevel(lumaAccTex, lumaAccTexSampler, uvContent, 0.0).r;
    let cbcr = (textureSampleLevel(chromaAccTex, chromaAccTexSampler, uvContent, 0.0).rg - 0.5) * u.chromaGain;
    let rgb = vec3f(
        luma + 1.402 * cbcr.y,
        luma - 0.344136 * cbcr.x - 0.714136 * cbcr.y,
        luma + 1.772 * cbcr.x,
    );
    return select(vec4f(clamp(rgb, vec3f(0.0), vec3f(1.0)), 1.0), vec4f(0.0), outside(uvContent));
}
`,
};
