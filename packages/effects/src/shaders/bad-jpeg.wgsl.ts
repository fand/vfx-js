// The 2D 8x8 DCT is separable: a rows pass then a columns pass, 8 taps each.
// Blocks and chroma cells run bottom-up, as in the earlier GLSL version.

const HEADER = /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;

const PI = 3.141592653589793;

fn cc(k: i32) -> f32 {
    return select(1.0, 0.7071067811865476, k == 0);
}

fn rgb2ycc(c: vec3f) -> vec3f {
    return vec3f(
        0.299 * c.r + 0.587 * c.g + 0.114 * c.b,
        -0.168736 * c.r - 0.331264 * c.g + 0.5 * c.b,
        0.5 * c.r - 0.418688 * c.g - 0.081312 * c.b,
    );
}

fn ycc2rgb(y: vec3f) -> vec3f {
    return vec3f(
        y.x + 1.402 * y.z,
        y.x - 0.344136 * y.y - 0.714136 * y.z,
        y.x + 1.772 * y.y,
    );
}

fn texSize() -> vec2i {
    return vec2i(textureDimensions(src, 0));
}

// Pixel position with y up.
fn pixelUp(pos: vec4f) -> vec2i {
    let p = vec2i(pos.xy);
    return vec2i(p.x, texSize().y - 1 - p.y);
}

// Texel at a y-up position, clamped to the edge.
fn load(q: vec2i) -> vec4f {
    let res = texSize();
    let c = clamp(q, vec2i(0), res - 1);
    return textureLoad(src, vec2i(c.x, res.y - 1 - c.y), 0);
}
`;

export const wgsl = {
    // Premultiplied capture onto the low-res raster.
    pre: /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;

@fragment
fn main(@location(2) uvSrc: vec2f) -> @location(0) vec4f {
    return textureSample(src, srcSampler, uvSrc);
}
`,

    // Forward DCT, rows: RGB to YCbCr, level shift, 1D DCT across x.
    forwardRows: /* wgsl */ `${HEADER}
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let p = pixelUp(pos);
    let b = (p / 8) * 8;
    let l = p - b;
    var sum = vec4f(0.0);
    for (var x = 0; x < 8; x++) {
        let t = load(b + vec2i(x, l.y));
        let f = (vec4f(rgb2ycc(t.rgb), t.a) - vec4f(0.5, 0.0, 0.0, 0.5)) * 255.0;
        sum += f * cos(f32(2 * x + 1) * f32(l.x) * PI / 16.0);
    }
    return sum * 0.5 * cc(l.x);
}
`,

    // Forward DCT, columns: 1D DCT across y gives the full coefficients.
    forwardColumns: /* wgsl */ `${HEADER}
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let p = pixelUp(pos);
    let b = (p / 8) * 8;
    let l = p - b;
    var sum = vec4f(0.0);
    for (var y = 0; y < 8; y++) {
        sum += load(b + vec2i(l.x, y)) * cos(f32(2 * y + 1) * f32(l.y) * PI / 16.0);
    }
    return sum * 0.5 * cc(l.y);
}
`,

    // Inverse pass 1: quantize each coefficient, 1D iDCT across columns.
    inverseColumns: /* wgsl */ `${HEADER}
struct Uniforms {
    qualityScale: f32,
};
@group(0) @binding(1) var<uniform> u: Uniforms;

const LQ = array<f32, 64>(
    16., 11., 10., 16., 24., 40., 51., 61., 12., 12., 14., 19., 26., 58., 60., 55.,
    14., 13., 16., 24., 40., 57., 69., 56., 14., 17., 22., 29., 51., 87., 80., 62.,
    18., 22., 37., 56., 68., 109., 103., 77., 24., 35., 55., 64., 81., 104., 113., 92.,
    49., 64., 78., 87., 103., 121., 120., 101., 72., 92., 95., 98., 112., 100., 103., 99.,
);
const CQ = array<f32, 64>(
    17., 18., 24., 47., 99., 99., 99., 99., 18., 21., 26., 66., 99., 99., 99., 99.,
    24., 26., 56., 99., 99., 99., 99., 99., 47., 66., 99., 99., 99., 99., 99., 99.,
    99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99.,
    99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99.,
);

// libjpeg quality scaling.
fn qstep(base: f32) -> f32 {
    return clamp(floor((base * u.qualityScale + 50.0) / 100.0), 1.0, 255.0);
}

// Half away from zero, like GLSL round() on most GPUs.
fn roundHalfUp(x: vec4f) -> vec4f {
    return sign(x) * floor(abs(x) + 0.5);
}

@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let p = pixelUp(pos);
    let b = (p / 8) * 8;
    let l = p - b;
    var lq = LQ;
    var cq = CQ;
    var sum = vec4f(0.0);
    for (var v = 0; v < 8; v++) {
        let idx = v * 8 + l.x;
        let F = load(b + vec2i(l.x, v));
        let q = vec4f(qstep(lq[idx]), qstep(cq[idx]), qstep(cq[idx]), qstep(lq[idx]));
        sum += cc(v) * roundHalfUp(F / q) * q * cos(f32(2 * l.y + 1) * f32(v) * PI / 16.0);
    }
    return sum * 0.5;
}
`,

    // Inverse pass 2: 1D iDCT across rows, un-shift, YCbCr to RGB (still premultiplied).
    inverseRows: /* wgsl */ `${HEADER}
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let p = pixelUp(pos);
    let b = (p / 8) * 8;
    let l = p - b;
    var sum = vec4f(0.0);
    for (var k = 0; k < 8; k++) {
        sum += cc(k) * load(b + vec2i(k, l.y)) * cos(f32(2 * l.x + 1) * f32(k) * PI / 16.0);
    }
    sum = sum * 0.5 / 255.0 + vec4f(0.5, 0.0, 0.0, 0.5);
    return clamp(vec4f(ycc2rgb(sum.xyz), sum.w), vec4f(0.0), vec4f(1.0));
}
`,

    // 4:2:0 chroma subsample: box-downsample Cb/Cr to half res, bilinear upsample.
    // Not a fixed point: chroma blurs further each pass, so the loop accumulates.
    subsample: /* wgsl */ `${HEADER}
fn cellChroma(cell: vec2i) -> vec2f {
    var s = vec2f(0.0);
    for (var j = 0; j < 2; j++) {
        for (var i = 0; i < 2; i++) {
            s += rgb2ycc(load(cell * 2 + vec2i(i, j)).rgb).yz;
        }
    }
    return s * 0.25;
}

@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let p = pixelUp(pos);
    let c0 = load(p);
    // Luma stays full res.
    let luma = rgb2ycc(c0.rgb).x;
    // Position on the half-res chroma grid.
    let gpos = (vec2f(p) + 0.5) * 0.5 - 0.5;
    let gi = floor(gpos);
    let f = gpos - gi;
    let c = vec2i(gi);
    let cb = mix(
        mix(cellChroma(c + vec2i(0, 0)), cellChroma(c + vec2i(1, 0)), f.x),
        mix(cellChroma(c + vec2i(0, 1)), cellChroma(c + vec2i(1, 1)), f.x),
        f.y,
    );
    return vec4f(clamp(ycc2rgb(vec3f(luma, cb)), vec3f(0.0), vec3f(1.0)), c0.a);
}
`,
};
