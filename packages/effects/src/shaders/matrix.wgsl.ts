// Max number of trail-colour gradient stops the shader interpolates between.
// Stops are passed straight through as sRGB and interpolated in OKLCH on the
// GPU, per fragment — exact at any `tail`, no precomputed ramp.
export const MAX_STOPS = 8;

export const wgsl = {
    matrix: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    // Trail-colour gradient stops (sRGB), head -> tail.
    colorStops: array<vec4f, ${MAX_STOPS}>,
    // Leading-glyph colour, non-premultiplied.
    headColor: vec4f,
    // Cell backdrop, non-premultiplied.
    background: vec4f,
    // Element size, physical px.
    elementPx: vec2f,
    // Cell size, physical px.
    cellPx: vec2f,
    // Atlas columns and rows.
    cols: f32,
    rows: f32,
    // Number of glyphs in the pool.
    glyphCount: f32,
    // Font's character box aspect (advance / em).
    glyphAspect: f32,
    // Seconds since VFX start.
    time: f32,
    // Shifts the random pattern (columns + glyphs).
    seed: f32,
    // Number of active stops (>= 1).
    colorStopCount: i32,
    // Base fall speed, cells / second.
    speed: f32,
    // Trail length, cells.
    tail: f32,
    // 1 = fade to the tail, 0 = no fade (gradient only).
    tailFade: f32,
    // New drops per second, per column.
    birthRate: f32,
    // Glyph reshuffle rate, changes / second.
    glyphSpeed: f32,
    // Overall gain on the rain.
    brightness: f32,
    // Source-luminance contrast about 0.5 (1 = off).
    contrast: f32,
    // 1 = flip source luminance.
    invert: i32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@group(0) @binding(3) var atlas: texture_2d<f32>;
@group(0) @binding(4) var atlasSampler: sampler;

// Box-average a TAPS x TAPS grid per cell for the source luminance. 2x2 is
// plenty here: the luminance only scales the rain's brightness (a small
// error is invisible) and the moving glyphs mask any residual aliasing.
const TAPS = 2;

// OKLCH gradient (Björn Ottosson's sRGB <-> OKLab).
fn srgbToLinear(c: vec3f) -> vec3f {
    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3f(2.4)), step(vec3f(0.04045), c));
}
fn linearToSrgb(color: vec3f) -> vec3f {
    let c = clamp(color, vec3f(0.0), vec3f(1.0));
    return mix(c * 12.92, 1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, step(vec3f(0.0031308), c));
}
fn linSrgbToOklab(c: vec3f) -> vec3f {
    let l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
    let m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
    let s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
    let lms = pow(max(vec3f(l, m, s), vec3f(0.0)), vec3f(1.0 / 3.0));
    return vec3f(
        0.2104542553 * lms.x + 0.7936177850 * lms.y - 0.0040720468 * lms.z,
        1.9779984951 * lms.x - 2.4285922050 * lms.y + 0.4505937099 * lms.z,
        0.0259040371 * lms.x + 0.7827717662 * lms.y - 0.8086757660 * lms.z,
    );
}
fn oklabToLinSrgb(lab: vec3f) -> vec3f {
    let l_ = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
    let m_ = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
    let s_ = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
    var lms = vec3f(l_, m_, s_);
    lms = lms * lms * lms;
    return vec3f(
        4.0767416621 * lms.x - 3.3077115913 * lms.y + 0.2309699292 * lms.z,
        -1.2684380046 * lms.x + 2.6097574011 * lms.y - 0.3413193965 * lms.z,
        -0.0041960863 * lms.x - 0.7034186147 * lms.y + 1.7076147010 * lms.z,
    );
}

// Interpolate two sRGB colours in OKLCH at t: lightness + chroma linearly,
// hue along the shortest path (achromatic endpoints borrow the other's hue,
// matching CSS oklch). Alpha is interpolated linearly.
fn oklchMix(c0: vec4f, c1: vec4f, t: f32) -> vec4f {
    let lab0 = linSrgbToOklab(srgbToLinear(c0.rgb));
    let lab1 = linSrgbToOklab(srgbToLinear(c1.rgb));
    let chroma0 = length(lab0.yz);
    let chroma1 = length(lab1.yz);
    var h0 = atan2(lab0.z, lab0.y);
    var h1 = atan2(lab1.z, lab1.y);
    if (chroma0 < 1e-4) { h0 = h1; }
    if (chroma1 < 1e-4) { h1 = h0; }
    var dh = h1 - h0;
    // Wrap to [-pi, pi].
    dh -= 6.283185307 * floor(dh / 6.283185307 + 0.5);
    let lightness = mix(lab0.x, lab1.x, t);
    let chroma = mix(chroma0, chroma1, t);
    let h = h0 + dh * t;
    let rgb = oklabToLinSrgb(vec3f(lightness, chroma * cos(h), chroma * sin(h)));
    return vec4f(linearToSrgb(rgb), mix(c0.a, c1.a, t));
}

// Sample the trail-colour gradient at t in [0, 1] (0 = head, 1 = tail end).
fn sampleGradient(t: f32) -> vec4f {
    if (u.colorStopCount <= 1) {
        return u.colorStops[0];
    }
    let f = clamp(t, 0.0, 1.0) * f32(u.colorStopCount - 1);
    let i = min(i32(floor(f)), u.colorStopCount - 2);
    return oklchMix(u.colorStops[i], u.colorStops[i + 1], f - f32(i));
}

fn readSrc(contentUv: vec2f) -> vec4f {
    let p = clamp(contentUv, vec2f(0.0), vec2f(1.0));
    return textureSampleLevel(src, srcSampler, u.srcRectUv.xy + p * u.srcRectUv.zw, 0.0);
}

// GLSL mod(): the result takes the sign of y.
fn modulo(x: f32, y: f32) -> f32 {
    return x - y * floor(x / y);
}

// Sine-free hashes (Dave Hoskins), stable across GPUs.
fn hash11(x: f32) -> f32 {
    var p = fract(x * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}
fn hash13(v: vec3f) -> f32 {
    var p3 = fract(v * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    if (any(uvContent < vec2f(0.0)) || any(uvContent > vec2f(1.0))) {
        return vec4f(0.0);
    }

    let fragPx = uvContent * u.elementPx;

    // Center the grid on the element so partial cells split evenly between
    // edges (matches AsciiEffect).
    let gridOrigin = u.elementPx * 0.5;
    // 1/100 px keeps a pixel centre on a cell edge from flipping with rounding.
    let cellIdx = floor((fragPx - gridOrigin + 0.01) / u.cellPx);
    let cellOrigin = gridOrigin + cellIdx * u.cellPx;
    let colId = cellIdx.x;
    // Row from the top edge, so drops start at the top wherever the grid lands.
    let topRow = floor(-gridOrigin.y / u.cellPx.y);
    let rowId = cellIdx.y - topRow;

    // Per-column drop train: each column has its own speed and phase and births
    // a stream ~every 1/birthRate s (jittered). seed shifts the pattern.
    let colSpeed = max(0.0001, u.speed * mix(0.5, 1.5, hash11(colId * 1.37 + 3.1 + u.seed)));
    let colPhase = hash11(colId * 0.71 + 7.3 + u.seed * 7.77);
    let spawnInterval = 1.0 / max(u.birthRate, 0.0001);

    // Scan recent drops and keep the one whose head is closest above this cell
    // (smallest d); bestD < 0 means none reach here. Centring the scan on the
    // drop at THIS cell lets deep cells catch older drops. The fixed 5-drop
    // window can clip a long dim tail — cosmetic; widen the loop if needed.
    var bestD = -1.0;
    let headSlot = (u.time - rowId / colSpeed) / spawnInterval - colPhase;
    let kStart = floor(headSlot) + 1.0;
    for (var i = 0; i < 5; i++) {
        let kk = kStart - f32(i);
        // Birth time, jittered within ±0.3 of its slot.
        let jit = (hash11(kk * 3.7 + colId * 1.9 + u.seed * 11.13) - 0.5) * 0.6;
        let tb = (kk + colPhase + jit) * spawnInterval;
        let elapsed = u.time - tb;
        if (elapsed < 0.0) {
            continue;
        }
        // Cells above the head (d >= 0) form the trail; below it is dark.
        let d = elapsed * colSpeed - rowId;
        if (d < 0.0 || d > u.tail) {
            continue;
        }
        if (bestD < 0.0 || d < bestD) {
            bestD = d;
        }
    }

    // Trail brightness (head = 1), blend toward headColor at the tip, and
    // colour-ramp position (0 at head, 1 at tail end).
    var trail = 0.0;
    var headMix = 0.0;
    var gradT = 0.0;
    if (bestD >= 0.0) {
        // tailFade scales the dim-toward-tail falloff: 0 = flat trail (fade via
        // gradient), 1 = classic bright head / dim tail.
        let fade = pow(1.0 - bestD / u.tail, 1.5);
        trail = mix(1.0, fade, u.tailFade);
        // Blend toward headColor over the first ~2 cells.
        headMix = clamp(1.0 - bestD * 0.6, 0.0, 1.0);
        gradT = clamp(bestD / u.tail, 0.0, 1.0);
    }

    // Random glyph per cell, reshuffled in steps; per-column phase desyncs
    // neighbours.
    let gstep = floor(u.time * u.glyphSpeed + hash11(colId + u.seed * 3.3) * 17.0);
    let gi = hash13(vec3f(colId + u.seed * 13.0, rowId, gstep));
    let idx = clamp(floor(gi * u.glyphCount), 0.0, u.glyphCount - 1.0);
    let atlasCol = modulo(idx, u.cols);
    let atlasRow = floor(idx / u.cols);

    // Contain-fit the glyph so non-square cells letterbox instead of stretching.
    // Clamped so a pixel on the cell's top or left edge stays in its glyph.
    let local = max((fragPx - cellOrigin) / u.cellPx, vec2f(0.0));
    let cellAspect = u.cellPx.x / u.cellPx.y;
    let frac = min(vec2f(1.0), vec2f(u.glyphAspect / cellAspect, cellAspect / u.glyphAspect));
    let gloc = (local - 0.5) / frac + 0.5;

    var cover = 0.0;
    if (all(gloc >= vec2f(0.0)) && all(gloc <= vec2f(1.0))) {
        let atlasUv = (vec2f(atlasCol, atlasRow) + gloc) / vec2f(u.cols, u.rows);
        cover = textureSampleLevel(atlas, atlasSampler, atlasUv, 0.0).a;
    }

    // Box-averaged source luminance, multiplied into the rain so the picture
    // shows through.
    var acc = vec4f(0.0);
    for (var y = 0; y < TAPS; y++) {
        for (var x = 0; x < TAPS; x++) {
            let o = (vec2f(f32(x), f32(y)) + 0.5) / f32(TAPS);
            acc += readSrc((cellOrigin + o * u.cellPx) / u.elementPx);
        }
    }
    acc /= f32(TAPS * TAPS);
    // src is premultiplied; take luminance of the straight colour.
    let accRgb = select(vec3f(0.0), acc.rgb / acc.a, acc.a > 0.0);
    var lum = dot(accRgb, vec3f(0.299, 0.587, 0.114));
    // Contrast about mid-grey: < 1 flattens, > 1 deepens.
    lum = clamp((lum - 0.5) * u.contrast + 0.5, 0.0, 1.0);
    if (u.invert == 1) {
        lum = 1.0 - lum;
    }

    let trailColor = sampleGradient(gradT);

    // Rain lights up only where the picture is bright; blend hue and alpha
    // toward headColor at the tip. Transparent source falls back to background.
    let hue = mix(trailColor.rgb, u.headColor.rgb, headMix);
    let colA = mix(trailColor.a, u.headColor.a, headMix);
    let fgA = clamp(cover * trail * lum * acc.a * colA * u.brightness, 0.0, 1.0);

    let outA = fgA + u.background.a * (1.0 - fgA);
    let premul = hue * fgA + u.background.rgb * u.background.a * (1.0 - fgA);
    return vec4f(premul, outA);
}
`,
};
