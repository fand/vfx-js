export const wgsl = {
    tilePixelate: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    resolution: vec2f,
    cellPx: vec2f,
    shape: i32,
    gap: f32,
    colorTrim: f32,
    averageColor: f32,
    dissolve: f32,
    falloff: f32,
    knockout: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

// uv runs bottom-up, like the cell grid.
fn sampleSrc(uvUp: vec2f) -> vec4f {
    let uv = vec2f(uvUp.x, 1.0 - uvUp.y);
    let color = textureSampleLevel(src, srcSampler, u.srcRectUv.xy + uv * u.srcRectUv.zw, 0.0);
    let inside = all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0));
    return select(vec4f(0.0), color, inside);
}

fn hash12(p: vec2f) -> f32 {
    var p3 = fract(vec3f(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// GLSL mod(): the result takes the sign of y.
fn modulo(x: vec2f, y: vec2f) -> vec2f {
    return x - y * floor(x / y);
}

// Distance to a pointy-top hexagon's edge.
fn hexDist(q: vec2f) -> f32 {
    let p = abs(q);
    return max(dot(p, vec2f(0.5, 0.866025)), p.x);
}

// Nearest hexagon in a pointy-top honeycomb: local position (xy) and cell
// center (zw), in grid units.
fn hexCoords(g: vec2f, eps: f32) -> vec4f {
    let r = vec2f(1.0, 1.7320508);
    let h = r * 0.5;
    let a = modulo(g, r) - h;
    let b = modulo(g - h, r) - h;
    let gv = select(b, a, dot(a, a) < dot(b, b) - eps);
    return vec4f(gv, g - gv);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    // Cells run bottom-up, as in the earlier GLSL version.
    let uvUp = vec2f(uvContent.x, 1.0 - uvContent.y);
    let px = uvUp * u.resolution;
    let g = px / u.cellPx; // grid units (1 = one cell)
    let gapHalf = u.gap * 0.5;
    // A pixel exactly on an edge keeps the side exact math gives: 1/100 px in grid units beats rounding.
    let eps = 0.01 / min(u.cellPx.x, u.cellPx.y);
    // With no gap, square, hexagon and triangle cells cover everything.
    let noGap = u.gap <= 0.0;

    // Per shape: the cell center (grid units) and the coverage mask.
    var centerCell: vec2f;
    var mask: f32;
    if (u.shape == 0 || u.shape == 1) {
        // Rectangle / ellipse on a square grid.
        let id = floor(g);
        centerCell = id + 0.5;
        let lc = g - centerCell;
        let th = 0.5 - gapHalf;
        if (u.shape == 0) {
            mask = select(0.0, 1.0, noGap || max(abs(lc.x), abs(lc.y)) < th - eps);
        } else {
            mask = select(0.0, 1.0, length(lc) < th - eps);
        }
    } else if (u.shape == 2) {
        // Pointy-top honeycomb; Voronoi boundary sits at 0.5 for this lattice.
        let hc = hexCoords(g, eps);
        centerCell = hc.zw;
        mask = select(0.0, 1.0, noGap || hexDist(hc.xy) < 0.5 * (1.0 - u.gap) - eps);
    } else {
        // Right triangles: each square cell is split by a diagonal whose
        // direction flips per cell, tiling the plane with 45° triangles.
        let id = floor(g);
        let lc = g - (id + 0.5);
        let diag = modulo(vec2f(id.x + id.y), vec2f(2.0)).x;
        let s = select(lc.x - lc.y, lc.x + lc.y, diag < 0.5);
        let tri = step(0.0, s + eps);
        // Centroid of the selected triangle, for a distinct per-cell color.
        var cen: vec2f;
        if (diag < 0.5) {
            cen = select(vec2f(-1.0), vec2f(1.0), tri > 0.5) / 6.0;
        } else {
            cen = select(vec2f(-1.0, 1.0), vec2f(1.0, -1.0), tri > 0.5) / 6.0;
        }
        centerCell = id + 0.5 + cen;
        let dEdge = 0.5 - max(abs(lc.x), abs(lc.y));
        let dDiag = abs(s) / 1.4142136;
        mask = select(0.0, 1.0, noGap || min(dEdge, dDiag) > gapHalf + eps);
    }

    let centerUv = centerCell * u.cellPx / u.resolution;
    let centerCol = sampleSrc(centerUv);

    // Average color: blend the center tap with a 3x3 in-cell average.
    var avg = vec4f(0.0);
    for (var y = -1; y <= 1; y++) {
        for (var x = -1; x <= 1; x++) {
            let o = vec2f(f32(x), f32(y)) * u.cellPx * 0.3 / u.resolution;
            avg += sampleSrc(centerUv + o);
        }
    }
    avg /= 9.0;
    var col = mix(centerCol, avg, u.averageColor);

    // Color trim: posterize to fewer levels (more trim = fewer colors).
    let steps = max(1.0, 256.0 / exp2(u.colorTrim));
    // src is premultiplied; posterize straight color, then premultiply.
    let straight = select(vec3f(0.0), col.rgb / col.a, col.a > 0.0);
    col = vec4f(floor(straight * steps) / steps * col.a, col.a);

    // Dissolve: drop cells by hash, with falloff biasing toward the top.
    let bias = mix(1.0, smoothstep(0.0, 1.0, centerUv.y), u.falloff);
    if (hash12(centerCell) < u.dissolve * bias) {
        mask = 0.0;
    }

    if (mask > 0.5) {
        return col;
    }
    // Outside the shape / dropped: punch transparency, or fall back
    // to the untouched source when knockout is off.
    return select(sampleSrc(uvUp), vec4f(0.0), u.knockout > 0.5);
}
`,
};
