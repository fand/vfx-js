export const wgsl = {
    ascii: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    // Fixed glyph colour (when colorFromSource == 0).
    color: vec4f,
    // Cell backdrop, non-premultiplied.
    background: vec4f,
    // Element size, physical px.
    elementPx: vec2f,
    // Cell size, physical px.
    cellPx: vec2f,
    // Atlas cell size in texels (for edge inset).
    atlasCellPx: vec2f,
    // Atlas columns and rows.
    cols: f32,
    rows: f32,
    // Number of glyphs in the ramp.
    charCount: f32,
    // Font's character box aspect (advance / em).
    glyphAspect: f32,
    // Ordered-dither amount in index units (0 = off).
    dither: f32,
    // 1 = tint glyph with the cell's average colour.
    colorFromSource: i32,
    // 1 = flip the luminance -> glyph mapping.
    invert: i32,
    // 1 = use the atlas tile's own RGBA (image tiles).
    tileColor: i32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@group(0) @binding(3) var atlas: texture_2d<f32>;
@group(0) @binding(4) var atlasSampler: sampler;

// Box-average TAPS x TAPS samples per cell. A single centre tap throws
// away most of the cell; this keeps the glyph choice representative. 3x3
// keeps the luminance stable enough for the discrete glyph mapping while
// costing far fewer fetches than a 4x4 grid.
const TAPS = 3;

fn readSrc(contentUv: vec2f) -> vec4f {
    let p = clamp(contentUv, vec2f(0.0), vec2f(1.0));
    return textureSampleLevel(src, srcSampler, u.srcRectUv.xy + p * u.srcRectUv.zw, 0.0);
}

// GLSL mod(): the result takes the sign of y.
fn modulo(x: f32, y: f32) -> f32 {
    return x - y * floor(x / y);
}

// 4x4 ordered (Bayer) dither threshold in (0, 1), keyed by cell index so
// the offset is constant across a cell (one character per cell).
fn bayer4x4(cell: vec2f) -> f32 {
    let x = i32(modulo(cell.x, 4.0));
    let y = i32(modulo(cell.y, 4.0));
    var m = array<f32, 16>(
        0.0, 8.0, 2.0, 10.0,
        12.0, 4.0, 14.0, 6.0,
        3.0, 11.0, 1.0, 9.0,
        15.0, 7.0, 13.0, 5.0,
    );
    return (m[y * 4 + x] + 0.5) / 16.0;
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    if (any(uvContent < vec2f(0.0)) || any(uvContent > vec2f(1.0))) {
        return vec4f(0.0);
    }

    // Anchor the grid at the element (srcRect) centre so cells are
    // symmetric about the middle instead of growing from a corner — any
    // partial cells split evenly between opposite edges.
    let fragPx = uvContent * u.elementPx;
    let gridOrigin = u.elementPx * 0.5;
    let rel = fragPx - gridOrigin;
    let cellIdx = floor(rel / u.cellPx);
    let cellOriginPx = gridOrigin + cellIdx * u.cellPx;

    var acc = vec4f(0.0);
    for (var y = 0; y < TAPS; y++) {
        for (var x = 0; x < TAPS; x++) {
            let o = (vec2f(f32(x), f32(y)) + 0.5) / f32(TAPS);
            let samplePx = cellOriginPx + o * u.cellPx;
            acc += readSrc(samplePx / u.elementPx);
        }
    }
    acc /= f32(TAPS * TAPS);

    var lum = dot(acc.rgb, vec3f(0.299, 0.587, 0.114));
    if (u.invert == 1) {
        lum = 1.0 - lum;
    }

    // Ordered dither perturbs the continuous index by up to ±0.5 cell
    // (at dither == 1), so neighbouring cells round to different glyphs
    // and short ramps gain apparent tonal steps without banding.
    var li = lum * u.charCount;
    if (u.dither > 0.0) {
        // Bottom-up cell rows keep the dither pattern of the earlier GLSL version.
        let cellUp = vec2f(cellIdx.x, -1.0 - cellIdx.y);
        li += (bayer4x4(cellUp) - 0.5) * u.dither;
    }
    let idx = clamp(floor(li), 0.0, u.charCount - 1.0);
    let col = modulo(idx, u.cols);
    let row = floor(idx / u.cols);

    // Fit the glyph's character box into the cell with its native
    // aspect preserved (contain): scale by the limiting axis and centre,
    // so a wide cell letterboxes left/right and a tall cell top/bottom
    // instead of stretching the glyph to the cell's aspect.
    let local = fract(rel / u.cellPx);
    let cellAspect = u.cellPx.x / u.cellPx.y;
    let frac = min(vec2f(1.0), vec2f(u.glyphAspect / cellAspect, cellAspect / u.glyphAspect));
    let gloc = (local - 0.5) / frac + 0.5;

    var tile = vec4f(0.0);
    if (all(gloc >= vec2f(0.0)) && all(gloc <= vec2f(1.0))) {
        // Image tiles can fill the cell edge-to-edge, so linear filtering
        // would bleed a neighbouring tile's colour across the shared
        // border — inset the sample by half a texel to stop it. Glyphs
        // have transparent side bearings, so they need no inset.
        let inset = select(vec2f(0.0), 0.5 / u.atlasCellPx, u.tileColor == 1);
        let g2 = mix(inset, 1.0 - inset, gloc);
        let atlasUv = (vec2f(col, row) + g2) / vec2f(u.cols, u.rows);
        tile = textureSampleLevel(atlas, atlasSampler, atlasUv, 0.0);
    }

    // Image tiles keep their own RGBA; glyph tiles are a coverage mask in
    // .a, tinted by color (or the cell's average colour). The alpha is the
    // same either way: tile coverage x color.a (global opacity) x the
    // cell's source alpha, so transparent regions (e.g. text captures)
    // fall back to the background.
    // acc is premultiplied. Un-premultiply it, since fgA applies the alpha below.
    let srcRgb = select(vec3f(0.0), acc.rgb / acc.a, acc.a > 0.0);
    var fg: vec3f;
    if (u.tileColor == 1) {
        fg = tile.rgb;
    } else {
        fg = select(u.color.rgb, srcRgb, u.colorFromSource == 1);
    }
    let fgA = tile.a * u.color.a * acc.a;

    let outA = fgA + u.background.a * (1.0 - fgA);
    let premul = fg * fgA + u.background.rgb * u.background.a * (1.0 - fgA);
    return vec4f(premul, outA);
}
`,
};
