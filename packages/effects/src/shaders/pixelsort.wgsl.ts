// Sort cells, runs and the rotation work with y up, as in the earlier GLSL
// version, so "up" and `angle` keep their on-screen meaning.

const OUTSIDE = /* wgsl */ `
fn outside(uv: vec2f) -> bool {
    return any(uv < vec2f(0.0)) || any(uv > vec2f(1.0));
}
`;

// Shared by the rank and gather passes. `src` is the low-res buffer.
const SORT = /* wgsl */ `
struct Uniforms {
    lowSize: vec2f,
    boxSize: vec2f,
    imgSize: vec2f,
    rot: vec2f,
    threshold: f32,
    thresholdHigh: f32,
    keyMode: i32,
    direction: i32,
    axis: i32,
    masked: i32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;

fn key(c: vec3f, mode: i32) -> f32 {
    if (mode == 0) {
        return dot(c, vec3f(0.299, 0.587, 0.114));
    }
    if (mode == 1) {
        return c.r;
    }
    if (mode == 2) {
        return c.g;
    }
    if (mode == 3) {
        return c.b;
    }
    let mx = max(max(c.r, c.g), c.b);
    let mn = min(min(c.r, c.g), c.b);
    let d = mx - mn;
    if (mode == 5) {
        return select(0.0, d / mx, mx > 0.0);
    }
    if (d < 1e-5) {
        return 0.0;
    }
    var h: f32;
    if (mx == c.r) {
        h = (c.g - c.b) / d + select(0.0, 6.0, c.g < c.b);
    } else if (mx == c.g) {
        h = (c.b - c.r) / d + 2.0;
    } else {
        h = (c.r - c.g) / d + 4.0;
    }
    return h / 6.0;
}

fn toXY(a: i32, b: i32) -> vec2i {
    return select(vec2i(b, a), vec2i(a, b), u.axis == 0);
}

// Texel of a low-res buffer at a y-up cell.
fn loadCell(tex: texture_2d<f32>, p: vec2i) -> vec4f {
    return textureLoad(tex, vec2i(p.x, i32(u.lowSize.y) - 1 - p.y), 0);
}

// Map a box point (centred coords) back into source pixel space: the same
// box-to-source rotation rotateIn uses.
fn boxToSrc(boxPx: vec2f) -> vec2f {
    let rot = u.rot;
    let dSrc = vec2f(rot.x * boxPx.x + rot.y * boxPx.y, -rot.y * boxPx.x + rot.x * boxPx.y);
    return dSrc + u.imgSize * 0.5;
}

// Rotated path: does the low-res cell (a along axis, b across) overlap the
// source rect? The bound is grown by one cell so a boundary cell that
// straddles the source edge still counts as inside. That keeps every
// full-res inside pixel backed by a sorted cell; the gather clips the crisp
// edge per output pixel. Without the slack, boundary cells fall out of the
// run at coarse sortRes and the gather shows a staircase along the edge.
fn insideSrc(a: i32, b: i32) -> bool {
    let boxPx = (vec2f(toXY(a, b)) + 0.5) / u.lowSize * u.boxSize - u.boxSize * 0.5;
    let sp = boxToSrc(boxPx);
    let m = select(u.boxSize.y / u.lowSize.y, u.boxSize.x / u.lowSize.x, u.axis == 0);
    return sp.x >= -m && sp.x <= u.imgSize.x + m && sp.y >= -m && sp.y <= u.imgSize.y + m;
}

// A cell belongs to a sort run when it is inside the source AND its key falls
// in the [threshold, thresholdHigh] band. Both ends are inclusive so the
// defaults 0 / 1 keep every source pixel instead of dropping pure black or
// pure white ones. In the rotated path the source bound comes from insideSrc,
// apart from the band, so the run never extends into padding.
fn runActive(a: i32, b: i32) -> bool {
    if (u.masked == 1 && !insideSrc(a, b)) {
        return false;
    }
    let k = key(loadCell(src, toXY(a, b)).rgb, u.keyMode);
    return k >= u.threshold && k <= u.thresholdHigh;
}

// Start and end (exclusive) of the run through cell a.
fn scanSegment(a: i32, b: i32, len: i32) -> vec2i {
    var segStart = a;
    for (var i = 0; i < 8192; i++) {
        if (segStart <= 0 || i >= len || !runActive(segStart - 1, b)) {
            break;
        }
        segStart--;
    }
    var segEnd = a + 1;
    for (var i = 0; i < 8192; i++) {
        if (segEnd >= len || i >= len || !runActive(segEnd, b)) {
            break;
        }
        segEnd++;
    }
    return vec2i(segStart, segEnd);
}

fn axisLength() -> i32 {
    return i32(select(u.lowSize.y, u.lowSize.x, u.axis == 0));
}
`;

export const wgsl = {
    rank: /* wgsl */ `${SORT}
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let pTop = vec2i(pos.xy);
    let p = vec2i(pTop.x, i32(u.lowSize.y) - 1 - pTop.y);
    let a = select(p.y, p.x, u.axis == 0);
    let b = select(p.x, p.y, u.axis == 0);
    if (!runActive(a, b)) {
        return vec4f(0.0, 0.0, 0.0, 1.0);
    }
    let myKey = key(loadCell(src, p).rgb, u.keyMode);
    let seg = scanSegment(a, b, axisLength());
    var rank = 0;
    for (var i = seg.x; i < seg.y; i++) {
        if (i == a) {
            continue;
        }
        let k = key(loadCell(src, toXY(i, b)).rgb, u.keyMode);
        let before = select(k > myKey, k < myKey, u.direction == 0);
        if (before || (k == myKey && i < a)) {
            rank++;
        }
    }
    return vec4f(f32(rank), f32(seg.y - seg.x), 0.0, 1.0);
}
`,

    // Unrotated: writes the padded ctx.target, so the low-res buffers use
    // uvContent and srcHi (ctx.src) uses uvSrc.
    // Rotated: writes the box-sized sortedRT, so every buffer uses uv.
    gather: /* wgsl */ `${SORT}
@group(0) @binding(2) var srcHi: texture_2d<f32>;
@group(0) @binding(3) var srcHiSampler: sampler;
@group(0) @binding(4) var rankTex: texture_2d<f32>;
${OUTSIDE}
@fragment
fn main(
    @location(0) uv: vec2f,
    @location(1) uvContent: vec2f,
    @location(2) uvSrc: vec2f,
) -> @location(0) vec4f {
    let pTop = select(uvContent, uv, u.masked == 1);
    let hi = textureSampleLevel(srcHi, srcHiSampler, select(uvSrc, uv, u.masked == 1), 0.0);
    if (outside(pTop)) {
        return vec4f(0.0);
    }
    let p = vec2f(pTop.x, 1.0 - pTop.y);
    // Crisp source edge at full output resolution. The lenient low-res run
    // membership lets sorted content spill up to a cell into the padding;
    // clip it back to the exact rotated rect here.
    if (u.masked == 1) {
        let sp = boxToSrc(p * u.boxSize - u.boxSize * 0.5);
        if (sp.x < 0.0 || sp.x > u.imgSize.x || sp.y < 0.0 || sp.y > u.imgSize.y) {
            return vec4f(0.0);
        }
    }
    let lowA = select(i32(p.y * u.lowSize.y), i32(p.x * u.lowSize.x), u.axis == 0);
    let b = select(i32(p.x * u.lowSize.x), i32(p.y * u.lowSize.y), u.axis == 0);
    // Padding and out-of-band pixels skip the low-res buffer entirely.
    if (!runActive(lowA, b)) {
        return hi;
    }
    let seg = scanSegment(lowA, b, axisLength());
    let targetRank = lowA - seg.x;
    for (var i = seg.x; i < seg.y; i++) {
        let r = i32(loadCell(rankTex, toXY(i, b)).r + 0.5);
        if (r == targetRank) {
            // Unmoved pixels keep the hi-res source; moved pixels take the low-res sorted color.
            if (i == lowA) {
                return hi;
            }
            return loadCell(src, toXY(i, b));
        }
    }
    return hi;
}
`,

    // src is premultiplied, so it composites as is.
    bypass: /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;

@fragment
fn main(@location(2) uvSrc: vec2f) -> @location(0) vec4f {
    return textureSample(src, srcSampler, uvSrc);
}
`,

    // Copy src into the whole target.
    copy: /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    return textureSample(src, srcSampler, uv);
}
`,

    // Rotate the source into the centre of a bounding-box buffer so the sort
    // axis can run at any angle. Rotation is in pixel space (uv × size) so
    // non-square inputs keep their aspect ratio. Pixels outside the source
    // clamp to the nearest edge rather than going black, so the downsample
    // never mixes padding into edge cells; the sort masks the padding out by
    // coordinate, not color. rot is [cos(angle), sin(angle)].
    rotateIn: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    srcSize: vec2f,
    boxSize: vec2f,
    rot: vec2f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let dBox = vec2f(uv.x, 1.0 - uv.y) * u.boxSize - u.boxSize * 0.5;
    let dSrc = vec2f(
        u.rot.x * dBox.x + u.rot.y * dBox.y,
        -u.rot.y * dBox.x + u.rot.x * dBox.y,
    );
    let uvS = clamp((dSrc + u.srcSize * 0.5) / u.srcSize, vec2f(0.0), vec2f(1.0));
    return textureSample(src, srcSampler, u.srcRectUv.xy + vec2f(uvS.x, 1.0 - uvS.y) * u.srcRectUv.zw);
}
`,

    // Inverse of rotateIn: sample the sorted bounding-box buffer at the
    // rotated location, restoring the original orientation.
    // Transparent outside the content, so a padded target doesn't stretch the box edge.
    rotateOut: /* wgsl */ `
struct Uniforms {
    srcSize: vec2f,
    boxSize: vec2f,
    rot: vec2f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
${OUTSIDE}
@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let dSrc = vec2f(uvContent.x, 1.0 - uvContent.y) * u.srcSize - u.srcSize * 0.5;
    let dBox = vec2f(
        u.rot.x * dSrc.x - u.rot.y * dSrc.y,
        u.rot.y * dSrc.x + u.rot.x * dSrc.y,
    );
    let uvB = (dBox + u.boxSize * 0.5) / u.boxSize;
    let color = textureSampleLevel(src, srcSampler, vec2f(uvB.x, 1.0 - uvB.y), 0.0);
    return select(color, vec4f(0.0), outside(uvContent));
}
`,
};
