import { WGSL_SIMPLEX3 } from "./_simplex3.wgsl.js";

export const wgsl = {
    voronoi: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    bgColor: vec4f,
    // uv of the pointer, y = 0 at the bottom like the cell grid.
    mouseUv: vec2f,
    elementPx: vec2f,
    cellSize: f32,
    pressRadius: f32,
    press: f32,
    seed: f32,
    flatCells: f32,
    time: f32,
    speed: f32,
    breatheSpeed: f32,
    breathe: f32,
    breatheScale: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn hash22(q: vec2f) -> vec2f {
    let p = vec2f(dot(q, vec2f(127.1, 311.7)), dot(q, vec2f(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
}
${WGSL_SIMPLEX3}
fn jitterFor(cell: vec2f) -> vec2f {
    var base = hash22(cell + vec2f(u.seed));
    if (u.speed > 0.0) {
        // Amplitude capped at 0.25 so sites stay inside the 3x3
        // search neighbourhood as they orbit.
        let phase = hash22(cell + vec2f(u.seed + 100.0)) * 6.2831853;
        base += 0.25 * vec2f(
            sin(u.time * u.speed + phase.x),
            cos(u.time * u.speed + phase.y)
        );
    }
    return base;
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    // Cells are laid out from the bottom-left, so the pattern matches the
    // earlier GLSL version.
    let uvUp = vec2f(uvContent.x, 1.0 - uvContent.y);
    let contentPx = uvUp * u.elementPx;
    let p = contentPx / u.cellSize;
    let ipart = floor(p);
    let fpart = fract(p);

    var sites: array<vec2f, 9>;
    var nearestSite = vec2f(0.0);
    var nearestG = vec2f(0.0);
    var minDistSq = 1e9;
    for (var j = -1; j <= 1; j++) {
        for (var i = -1; i <= 1; i++) {
            let g = vec2f(f32(i), f32(j));
            let site = g + jitterFor(ipart + g);
            sites[(j + 1) * 3 + (i + 1)] = site;
            let d = dot(site - fpart, site - fpart);
            if (d < minDistSq) {
                minDistSq = d;
                nearestSite = site;
                nearestG = g;
            }
        }
    }
    let ownerCell = ipart + nearestG;

    // Mouse falloff + per-cell breathe noise -> total shrink.
    let siteWorldPx = (ipart + nearestSite) * u.cellSize;
    let mousePx = u.mouseUv * u.elementPx;
    let falloff = smoothstep(u.pressRadius, 0.0, distance(siteWorldPx, mousePx));

    var noiseShrink = 0.0;
    if (u.breathe > 0.0) {
        let noisePos = vec3f(
            ownerCell * u.cellSize / u.breatheScale + vec2f(u.seed + 200.0),
            u.time * u.breatheSpeed
        );
        noiseShrink = u.breathe * max(0.0, snoise(noisePos));
    }
    let shrink = noiseShrink + u.press * falloff;

    // Distance to the original cell edge (for stable AA), and to the edge
    // of the cell scaled around its site by (1 - shrink).
    var minEdgeOrig = 1e9;
    var minEdgeShrunk = 1e9;
    for (var k = 0; k < 9; k++) {
        let site = sites[k];
        let d = site - nearestSite;
        let dlen2 = dot(d, d);
        if (dlen2 > 1e-4) {
            let dlen = sqrt(dlen2);
            let t = dot((site + nearestSite) * 0.5 - fpart, d / dlen);
            minEdgeOrig = min(minEdgeOrig, t);
            minEdgeShrunk = min(minEdgeShrunk, t - dlen * 0.5 * shrink);
        }
    }
    let edgePx = minEdgeOrig * u.cellSize;
    let wallDist = minEdgeShrunk * u.cellSize;

    // Scale uv around the site.
    let cellScale = max(0.001, 1.0 - shrink);
    let siteUv = siteWorldPx / u.elementPx;
    let scaledUv = siteUv + (uvUp - siteUv) / cellScale;
    let sampleUp = mix(scaledUv, siteUv, u.flatCells);
    let sampleContent = vec2f(sampleUp.x, 1.0 - sampleUp.y);
    let base = textureSample(src, srcSampler, u.srcRectUv.xy + sampleContent * u.srcRectUv.zw);

    // fwidth on edgePx, not wallDist: shrink jumps at cell seams and
    // would spike fwidth there, leaking src through 1 px of bgColor.
    let aa = fwidth(edgePx);
    let visibleMask = smoothstep(-aa, 0.0, wallDist);

    // src is premultiplied; premultiply bgColor to match.
    let bg = vec4f(u.bgColor.rgb * u.bgColor.a, u.bgColor.a);
    return mix(bg, base, visibleMask);
}
`,
};
