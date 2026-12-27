// The scene pass of BubbleEffect (see ../bubble.ts), one shader per
// containment mode and kind of backdrop.
import { BUBBLE_LIST_MAX, BUBBLE_TEX_W } from "../_bubble-fill.js";
import { THIN_FILM_THICKNESS_MAX } from "../_thin-film.js";
import {
    IMAGE_MODE,
    SCENE_UNIFORMS,
    sceneBindings,
    WGSL_HEAT,
    wgslScene,
} from "./_scene3d.wgsl.js";
import {
    SD2_UNIFORMS,
    sd2Bindings,
    WGSL_EXTRUDE,
    WGSL_SD2,
} from "./_silhouette.wgsl.js";
import { WGSL_SIMPLEX3, WGSL_SIMPLEX3_GRAD } from "./_simplex3.wgsl.js";

/** Films a ray shades at most. */
export const BUBBLE_MAX_LAYERS = 16;

/** Containment modes: 0 none, 1 the shape cuts the foam flat, 2 the foam out of the shape is squashed. */
export type BubbleMode = 0 | 1 | 2;

/** The key of the shader for a containment mode and backdrop kind. */
export function bubbleKey(mode: BubbleMode, kind: number): string {
    return `c${mode}_b${kind}`;
}

// Each mode compiles only its own path, which keeps the others light on
// registers. It also compiles only the kind of backdrop in use.
function bubble(mode: BubbleMode, kind: number): string {
    const wallOn = mode === 1;
    return /* wgsl */ `
struct Uniforms {
${SD2_UNIFORMS}
    shapeHalf: vec2f,
    boxMargin: f32,
    viewRot: mat3x3f,
    camDist: f32,
    focalPx: f32,
    // The camera (see _orbit-camera.ts): the eye in view space is
    // (eye, camDist), and its axis meets the output at principalPx, in
    // output px from the bottom-left.
    eye: vec2f,
    principalPx: vec2f,
    bufferPx: vec2f,
    pixelSize: f32,
    maxLayers: i32,
    seed: u32,
    cellSize: f32,
    gridOrigin: vec3f,
    gridCell: f32,
    gridDims: vec3i,
    // The grid the borders are found with: the spheres listed by their
    // own radii. In a container the grid above lists them as far as the
    // fill blows them up, which the foam's outside does not need.
    edgeOrigin: vec3f,
    edgeCell: f32,
    edgeDims: vec3i,
    // How far any sphere can reach out of the shape, drift included.
    reachMax: f32,
    // The container: the foam ends where the shape's field reaches
    // clipOff (0: the shape itself).
    clipOff: f32,
    // Below containment 1 the part of the foam outside the shape is not
    // cut but squashed towards it: a point at distance S from the shape
    // shows the foam at S / (1 - containment). warpK = containment / (1 -
    // containment). At 1 it is cut flat instead.
    warpK: f32,
    // In a container the bubbles inside the shape are blown up with
    // depth, by up to fillG on r², reached fillDepth in: the gaps left
    // between them deep inside close, and the shape reads as full of foam.
    fillG: f32,
    fillDepth: f32,
    iridescence: f32,
    thickness: f32,
    thicknessVariation: f32,
    drain: f32,
    swirlScale: f32,
    swirlOffset: f32,
    reflection: f32,
    // The films reflect as if seen no more grazing than this cosine.
    rimCos: f32,
    // The backdrop is reflected all around (1), or only behind (0).
    backdropAround: f32,
    tint: vec3f,
    tintStrength: f32,
    bodyColor: vec3f,
    opacity: f32,
    // The borders on the foam's outside: their width in world units (0:
    // off, none of their work is done), the white line, the film's
    // thickening.
    borderWidth: f32,
    borderHighlight: f32,
    borderThickness: f32,
    debugView: i32,
${SCENE_UNIFORMS}
};
@group(0) @binding(0) var<uniform> u: Uniforms;
${sd2Bindings(1)}
// The spheres (x, y, z, r per texel, drifted for this frame) and the grid
// over them: per cell an offset into the index list and a count; the
// index list holds four sphere indices per texel. All in rows of TEX_W
// texels.
@group(0) @binding(3) var sphereTex: texture_2d<f32>;
@group(0) @binding(4) var cellTex: texture_2d<f32>;
@group(0) @binding(5) var indexTex: texture_2d<f32>;
@group(0) @binding(6) var edgeCellTex: texture_2d<f32>;
@group(0) @binding(7) var edgeIndexTex: texture_2d<f32>;
@group(0) @binding(8) var filmLut: texture_2d<f32>;
@group(0) @binding(9) var filmLutSampler: sampler;
${sceneBindings(10)}

${WGSL_SD2}
${WGSL_EXTRUDE}

// Spheres a grid cell lists, at most: the ray passes through some of them.
const MAX_CAND = ${BUBBLE_LIST_MAX};
const TEX_W = ${BUBBLE_TEX_W};
const MAX_LAYERS = ${BUBBLE_MAX_LAYERS};
const THICKNESS_MAX = ${THIN_FILM_THICKNESS_MAX.toFixed(1)};
// Brightness of the lights in reflections, the most a film reflects, and
// how much of that the walls inside the foam keep.
const LIGHT_GAIN = 8.0;
const RIM_MAX = 0.2;
const WALL_DIM = 0.35;
// Half the white line's core, as a share of the border's width.
const BORDER_LINE = 0.22;
const NO_EDGE = 1e30;

${WGSL_SIMPLEX3}
${WGSL_SIMPLEX3_GRAD}
${wgslScene(kind)}
${WGSL_HEAT}

var<private> ro: vec3f;
var<private> rd: vec3f;
// How rd changes from one pixel to the next along x and y.
var<private> rdDx: vec3f;
var<private> rdDy: vec3f;
// Radius of the pixel's cone per unit of distance.
var<private> pixCone: f32;
var<private> cost: f32 = 0.0;

fn pcg3d(vIn: vec3u) -> vec3u {
    var v = vIn * 1664525u + 1013904223u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    v ^= v >> vec3u(16u);
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    return v;
}

fn hash4(v: vec3u) -> vec4f {
    let a = pcg3d(v ^ vec3u(u.seed, u.seed * 7u, u.seed * 13u));
    let w = (a.x ^ (a.y >> 11u) ^ (a.z << 7u)) * 747796405u;
    return vec4f(vec3f(a), f32(w ^ (w >> 16u))) * (1.0 / 4294967295.0);
}

// The id of sphere i, which seeds its film's swirls.
fn sphereId(i: i32) -> f32 {
    return hash4(vec3u(u32(i), 977u, 31u)).w * 251.0;
}

// ---- shading ----

var<private> col: vec3f = vec3f(0.0);
var<private> remain: vec3f = vec3f(1.0);
var<private> films: i32 = 0;
var<private> firstId: f32 = -1.0;

// Film thickness in nm at l (from the cell's seed, per cell size):
// thinner at the top, with slow swirls flowing down.
fn filmThickness(l: vec3f, id: f32) -> f32 {
    let g = max(1.0 - u.drain * l.y, 0.05);
    let q = l * u.swirlScale + vec3f(id * 1.37, id * 0.71 - u.swirlOffset, id * 2.13);
    let n = 0.7 * snoise(q + vec3f(0.0, 0.0, u.swirlOffset * 0.5))
        + 0.3 * snoise(q * 2.3 + 11.7);
    return u.thickness * g * max(1.0 + u.thicknessVariation * n, 0.05);
}

// Reflectance of a film without interference: both faces' Fresnel
// (water, Schlick), summed incoherently.
fn plainFilm(c: f32) -> f32 {
    let f = 0.02 + 0.98 * pow(1.0 - c, 5.0);
    return 2.0 * f / (1.0 + f);
}

// How a point on a plane z = const, reached along dV from pV, moves from
// one pixel to the next, given how pV and dV move (dp, dd).
fn planeStep(dp: vec3f, dd: vec3f, dV: vec3f, dz: f32, t: f32) -> vec2f {
    let dt = -(dp.z + dd.z * t) / dz;
    return dp.xy + dd.xy * t + dV.xy * dt;
}

// The light a film of reflectance R reflects: a soft studio sky, and the
// scene's lights (or the backdrop). The lights are much brighter than
// their surroundings, as studio lights are, so a cap facing one shows a
// highlight at the few percent a film reflects head on; past that, a
// grazing film reflects them no more, so rims stay soft.
// dpx, dpy, ddx, ddy: how pV and dV move from one pixel to the next.
fn reflected(R: vec3f, pV: vec3f, dV: vec3f, dpx: vec3f, dpy: vec3f, ddx: vec3f, ddy: vec3f) -> vec3f {
    // The backdrop is behind, and with backdropAround on a plane as far
    // in front too: towards the side both planes blur to its mean.
    // It is sampled in one place: each call site is compiled apart, and
    // the patterns are the largest part of the shader.
    let behind = u.backdropMode != 0 && dV.z < -1e-4;
    let front = u.backdropAround > 0.5 && u.backdropMode != 0 && !behind;
    let dz = select(max(dV.z, 1e-4), dV.z, behind);
    let t = (select(u.backdropDistance, -u.backdropDistance, behind) - pV.z) / dz;
    let q = pV.xy + dV.xy * t;
    let hit = front || (behind && t > 0.0);
    var env = vec3f(0.0);
    if (hit) {
        // The pixel's footprint on the plane, as fwidth would give it.
        let fw = abs(planeStep(dpx, ddx, dV, dz, t)) + abs(planeStep(dpy, ddy, dV, dz, t));
        env = backdrop(q, length(fw));
    }
    let lit = lights(dV, u.lightSoftness);
    let glint = min(R, vec3f(0.05)) * LIGHT_GAIN * lit;
    if (front) {
        return R * env + glint;
    }
    let sky = u.lightIntensity * 0.35 * (0.3 + 0.7 * smoothstep(-0.7, 0.9, dV.y));
    if (behind) {
        return R * select(lit, env, hit) + R * sky;
    }
    return glint + R * sky;
}

// The white line across a border, at distance e from it: a flat core
// with a short falloff, spread over the pixel's footprint fp when it is
// thinner, so it keeps its brightness per length instead of breaking up.
fn borderLine(e: f32, fp: f32) -> f32 {
    let c = u.borderWidth * BORDER_LINE;
    let w = max(c, 0.5 * fp);
    let s = max(0.4 * c, 0.5 * fp);
    return c / w * (1.0 - smoothstep(w - s, w + s, e));
}

// The shell's warp along a piece of the ray, where it is linear: with
// warpOn, ro and rd are the piece in the unsquashed foam (t scaled by
// warpL), roReal and rdReal the ray seen. The push is along warpG (out of
// the side walls) and warpZ (out of the front or back), each when active.
// The outline is taken as straight: its field is warpA0 + warpGrad . xy.
var<private> warpOn: bool = false;
var<private> roReal: vec3f;
var<private> rdReal: vec3f;
var<private> warpL: f32;
var<private> warpG: vec3f;
var<private> warpZ: vec3f;
var<private> warpGrad: vec2f;
var<private> warpA0: f32;
// A flat film the first cell of the next walk starts with (a bubble cut
// at the middle of a gap), and its normal.
var<private> capOn: bool = false;
var<private> capN: vec3f;

// A film found along the ray, kept to be shaded a little later: the
// point and normal as seen, the point in its cell (per cell size), the
// curvature of its surface, and the rest as addFilm takes them.
struct Film {
    p: vec3f,
    n: vec3f,
    l: vec3f,
    id: f32,
    outer: f32,
    cover: f32,
    edge: f32,
    curv: f32,
    entering: bool,
};
// The films not shaded yet. A few are enough: segmentFilms shades them
// on every step, and at most FOUND_MAX are found between two. The list is
// kept short, since every pixel pays for its size.
const FOUND_MAX = 4;
var<private> found: array<Film, FOUND_MAX>;
var<private> nFound: i32 = 0;
// The share of light that passes the opaque bodies found so far: the
// walk stops when none is left.
var<private> through: f32 = 1.0;

// Keep a film at p with normal n, of the cell round \`center\` with id
// \`id\`: \`outer\` is 1 on the foam's outside, 0 on a wall inside it;
// \`cover\` is how much of the pixel it covers; \`edge\` the distance to
// the nearest border on the outside (NO_EDGE: none); \`curv\` 1 / radius
// of a round film, 0 for a flat one.
// The films are shaded apart, in as few places as can be (shadeFilms):
// each call site of the shading is compiled apart, and it is most of
// the shader.
fn addFilm(pIn: vec3f, nIn: vec3f, center: vec3f, id: f32, outer: f32, entering: bool, cover: f32, edge: f32, curv: f32) {
    let l = (pIn - center) / u.cellSize;
    var p = pIn;
    var n = nIn;
    if (warpOn) {
        // In the warped shell, keep the point and normal as seen.
        p = roReal + rdReal * (dot(pIn - ro, rd) / warpL);
        n = normalize(nIn + u.warpK * (warpG * dot(warpG, nIn) + warpZ * dot(warpZ, nIn)));
    }
    if (nFound < FOUND_MAX) {
        found[nFound] = Film(p, n, l, id, outer, cover, edge, curv, entering);
        nFound++;
    }
    if (films == 0) {
        firstId = id;
    }
    if (entering) {
        through *= 1.0 - u.opacity * cover;
    }
    films++;
}

// Shade a film, in front of those shaded before.
fn shadeFilm(film: Film) {
    let p = film.p;
    let n = film.n;
    let cover = film.cover;
    let edge = film.edge;
    var th = filmThickness(film.l, film.id);
    let back = dot(n, rd) > 0.0;
    let nf = select(n, -n, back);
    let cosI = clamp(-dot(rd, nf), 0.0, 1.0);
    let dist = dot(p - ro, rd);
    // White light scattered by the water along the borders.
    var white = 0.0;
    if (edge < u.borderWidth) {
        // The border: the water gathered where two bubbles meet. The
        // film thickens towards it, and a narrow line of it scatters.
        // The pixel's footprint on the film is longer at a grazing angle.
        let fp = pixCone * length(p - ro) / max(cosI, 0.25);
        let f = 1.0 - edge / u.borderWidth;
        th = min(th + u.borderThickness * f * f, THICKNESS_MAX);
        white = u.borderHighlight * borderLine(edge, fp);
    }
    let cosR = max(cosI, u.rimCos);
    var R = mix(
        vec3f(plainFilm(cosR)),
        textureSampleLevel(filmLut, filmLutSampler, vec2f(th / THICKNESS_MAX, cosR), 0.0).rgb,
        u.iridescence
    );
    // Grazing films reflect most, but a foam is mostly grazing films:
    // their reflectance is held down, more for the walls inside it.
    R = min(R, vec3f(RIM_MAX)) * mix(WALL_DIM, 1.0, film.outer) * cover;
    let rv = reflect(rd, nf);
    // How the film point and the reflected ray move from one pixel to the
    // next (ray differentials): the point slides along the film, and a
    // round film turns its normal with it.
    let rn = min(dot(rd, nf), -1e-3);
    let k = select(film.curv, -film.curv, back);
    let dpx = dist * (rdDx - rd * (dot(rdDx, nf) / rn));
    let dpy = dist * (rdDy - rd * (dot(rdDy, nf) / rn));
    let dnx = k * dpx;
    let dny = k * dpy;
    let drx = rdDx - 2.0 * ((dot(rdDx, nf) + dot(rd, dnx)) * nf + rn * dnx);
    let dry = rdDy - 2.0 * ((dot(rdDy, nf) + dot(rd, dny)) * nf + rn * dny);
    let refl = reflected(
        R, u.viewRot * p, u.viewRot * rv,
        u.viewRot * dpx, u.viewRot * dpy, u.viewRot * drx, u.viewRot * dry
    ) * u.reflection;
    col += remain * refl / (1.0 + refl);
    // The light that passes: some of it scattered in the tint, more at a
    // grazing angle, where the path through the film is longer.
    let T = 1.0 - R;
    let kt = (1.0 - exp(-u.tintStrength * 0.03 / max(cosI * cosI, 0.1))) * cover;
    col += remain * T * kt * u.tint;
    remain *= T * (1.0 - kt);
    if (white > 0.0) {
        // An even white, lit like the sky the films reflect: it takes
        // from what passes, and shows on the body too.
        let a = clamp(white, 0.0, 1.0) * cover;
        col += remain * a * (0.3 + 0.55 * u.lightIntensity);
        remain *= 1.0 - a;
    }
    if (film.entering && u.opacity > 0.0) {
        // A matte, softly lit body: wrapped diffuse from the upper left,
        // a little rim light.
        let nV = u.viewRot * n;
        let wrap = clamp((dot(nV, normalize(vec3f(-0.5, 0.75, 0.6))) + 0.5) / 1.5, 0.0, 1.0);
        let rim = pow(1.0 - cosI, 3.0);
        let li = 0.35 + 0.5 * u.lightIntensity;
        let body = u.bodyColor * li * (0.25 + 0.85 * wrap * wrap)
            + rim * 0.2 * li * vec3f(0.8, 0.9, 1.0);
        let o = u.opacity * cover;
        col += remain * o * body;
        remain *= 1.0 - o;
    }
}

// Shade the films found since the last call, front to back.
fn shadeFilms() {
    // The films are kept as seen: shade them along the ray seen, also
    // from inside the warped shell.
    let roWalk = ro;
    let rdWalk = rd;
    if (warpOn) {
        ro = roReal;
        rd = rdReal;
    }
    for (var i = 0; i < FOUND_MAX; i++) {
        if (i >= nFound) {
            break;
        }
        shadeFilm(found[i]);
    }
    nFound = 0;
    ro = roWalk;
    rd = rdWalk;
}

// ---- the foam: a power diagram of spheres, found through a grid ----

// The spheres of the grid cell the ray is in that it passes through on
// the segment: centre (drifted) and radius, id, and the ray's power line
// b t + k for each.
var<private> cand: array<vec4f, MAX_CAND>;
var<private> candId: array<f32, MAX_CAND>;
var<private> candBK: array<vec2f, MAX_CAND>;
var<private> nCand: i32 = 0;

// The fill along the current stretch inside the shape: the outline's
// field and gradient there, sampled at even steps of fillDt from fillT0
// and taken as straight between them.
const FILL_STEPS = 8;
var<private> fillOn: bool = false;
var<private> fillT0: f32;
var<private> fillDt: f32;
var<private> fillKnot: array<vec3f, FILL_STEPS + 1>;

fn fillOutline(t: f32) -> vec3f {
    let x = clamp((t - fillT0) / fillDt, 0.0, f32(FILL_STEPS));
    let i = min(i32(x), FILL_STEPS - 1);
    return mix(fillKnot[i], fillKnot[i + 1], x - f32(i));
}

fn texel(i: i32) -> vec2i {
    return vec2i(i % TEX_W, i / TEX_W);
}

// Load the spheres of grid cell C that the ray passes through on
// [t0, t1]. The cell's list holds every sphere that can reach into it,
// drift included, so none that owns a point of the segment is missed.
// With \`loadAll\`, every sphere of the list is loaded instead.
fn loadCell(C: vec3i, t0: f32, t1: f32, loadAll: bool) {
    nCand = 0;
    if (any(C < vec3i(0)) || any(C >= u.gridDims)) {
        return;
    }
    let head = textureLoad(cellTex, texel(C.x + u.gridDims.x * (C.y + u.gridDims.y * C.z)), 0);
    cost += 1.0;
    let off = i32(head.x);
    let count = min(i32(head.y), MAX_CAND);
    var idx = vec4f(0.0);
    for (var j = 0; j < MAX_CAND; j++) {
        if (j >= count) {
            break;
        }
        let e = off + j;
        if (j == 0 || (e & 3) == 0) {
            idx = textureLoad(indexTex, texel(e >> 2u), 0);
            cost += 1.0;
        }
        let i = i32(idx[e & 3]);
        let sph = textureLoad(sphereTex, texel(i), 0);
        cost += 1.0;
        // In the shell, only the bubbles poking out through this side.
        if (warpOn && warpA0 + dot(warpGrad, sph.xy) > 0.5 * sph.w) {
            continue;
        }
        let oc = ro - sph.xyz;
        let bk = vec2f(2.0 * dot(rd, oc), dot(oc, oc) - sph.w * sph.w);
        if (loadAll) {
            cand[nCand] = sph;
            candId[nCand] = sphereId(i);
            candBK[nCand] = bk;
            nCand++;
            continue;
        }
        // With the fill a sphere owns points beyond its radius: keep it
        // as far as it reaches with the fill.
        let disc = bk.x * bk.x - 4.0 * (bk.y - select(0.0, u.fillG, fillOn));
        if (disc <= 0.0) {
            continue;
        }
        let hit = 0.5 * (-bk.x + vec2f(-1.0, 1.0) * sqrt(disc));
        // Only spheres the ray passes through on the segment can own a
        // point inside the foam; the others are left out of the envelope.
        if (hit.x < t1 && hit.y > t0) {
            cand[nCand] = sph;
            candId[nCand] = sphereId(i);
            candBK[nCand] = bk;
            nCand++;
        }
    }
}

// ---- borders: where two bubbles meet ----

// The distance from q, in the cell of sphere \`own\` (whose power at q is
// powI), to the wall it shares with sphere s: walls lie on radical
// planes, so it is exact. Keeps the nearer of it and e; the owner itself
// is skipped.
fn nearWall(e: ptr<function, f32>, q: vec3f, own: vec4f, powI: f32, s: vec4f) {
    let dc = s.xyz - own.xyz;
    let d2 = dot(dc, dc);
    if (d2 < 1e-12) {
        return;
    }
    let m = q - s.xyz;
    let ri = inverseSqrt(d2);
    *e = min(*e, (dot(m, m) - s.w * s.w - powI) * 0.5 * ri);
}

// The distance from q to the nearest wall of its owner's cell, over
// every sphere the border grid's cell of q lists (as
// \`_sphere-foam.ts\`'s borderDist). A sphere that could bound the cell at
// q contains q or is close to it, so it reaches into that grid cell and is
// listed. The list is read again here: the one loaded for the ray keeps
// only the spheres the ray passes through.
fn borderDist(q: vec3f, own: vec4f) -> f32 {
    let C = vec3i(floor((q - u.edgeOrigin) / u.edgeCell));
    if (any(C < vec3i(0)) || any(C >= u.edgeDims)) {
        return NO_EDGE;
    }
    let head = textureLoad(edgeCellTex, texel(C.x + u.edgeDims.x * (C.y + u.edgeDims.y * C.z)), 0);
    cost += 1.0;
    let off = i32(head.x);
    let count = min(i32(head.y), MAX_CAND);
    let mo = q - own.xyz;
    let powI = dot(mo, mo) - own.w * own.w;
    var e = NO_EDGE;
    var idx = vec4f(0.0);
    for (var j = 0; j < MAX_CAND; j++) {
        if (j >= count) {
            break;
        }
        let k = off + j;
        if (j == 0 || (k & 3) == 0) {
            idx = textureLoad(edgeIndexTex, texel(k >> 2u), 0);
            cost += 1.0;
        }
        let i = i32(idx[k & 3]);
        let sph = textureLoad(sphereTex, texel(i), 0);
        cost += 1.0;
        if (warpOn && warpA0 + dot(warpGrad, sph.xy) > 0.5 * sph.w) {
            continue;
        }
        nearWall(&e, q, own, powI, sph);
    }
    return max(e, 0.0);
}

var<private> sphereInside: bool = false;

// The shape's field at t on the stretch (x), and its gradient (yzw).
fn fillField(t: f32) -> vec4f {
    let zt = ro.z + rd.z * t;
    let dz = abs(zt) - u.halfDepth;
    let o = fillOutline(t);
    let grad = select(vec3f(0.0, 0.0, select(-1.0, 1.0, zt >= 0.0)), vec3f(o.yz, 0.0), o.x > dz);
    return vec4f(max(o.x, dz), grad);
}

// What the fill adds to r² at t.
fn fillAt(t: f32) -> f32 {
    return u.fillG * smoothstep(0.0, 1.0, -fillField(t).x / u.fillDepth);
}
// The cell that owns the end of the last segment (an index into cand).
var<private> segOwn: i32 = 0;
// Whether the last grid walk ended inside a bubble, and that bubble.
var<private> endInside: bool = false;
var<private> endSph: vec4f;
var<private> endId: f32;
${
    wallOn
        ? /* wgsl */ `
// The film on the container's wall at t, where it cuts the cell of sphere i.
fn wallFilm(i: i32, t: f32, entering: bool) {
    let p = ro + rd * t;
    let s = sdf3(p);
    cost += 1.0;
    var edge = NO_EDGE;
    if (u.borderWidth > 0.0) {
        edge = borderDist(p, cand[i]);
    }
    addFilm(p, s.yzw, cand[i].xyz, candId[i], 1.0, entering, 1.0, edge, 0.0);
}
`
        : ""
}
// The film on a sphere's own surface at t.
fn sphereFilm(i: i32, t: f32, entering: bool, cover: f32) {
    let p = ro + rd * t;
    var n = (p - cand[i].xyz) / cand[i].w;
    if (fillOn) {
        // The surface is |p - c|² - r² = fill: its gradient bends with
        // the fill's.
        let sf = fillField(t);
        if (sf.x < 0.0 && sf.x > -u.fillDepth) {
            let q = -sf.x / u.fillDepth;
            n = normalize(p - cand[i].xyz + 3.0 * q * (1.0 - q) * u.fillG / u.fillDepth * sf.yzw);
        }
    }
    var edge = NO_EDGE;
    if (u.borderWidth > 0.0) {
        edge = borderDist(p, cand[i]);
    }
    addFilm(p, n, cand[i].xyz, candId[i], 1.0, entering, cover, edge, 1.0 / cand[i].w);
}

// The films of the foam on [t0, t1] with the spheres loaded: the lower
// envelope of the power lines, as in \`_sphere-foam.ts\`.
// \`first\`: t0 is where the ray enters the container, so a cell that
// holds that point starts with a film on the container's wall.
fn segmentFilms(t0: f32, t1: f32, cone: f32, layers: i32, first: bool) {
    let n = nCand;
    var own = 0;
    var lo = candBK[0].x * t0 + candBK[0].y;
    for (var i = 1; i < MAX_CAND; i++) {
        if (i >= n) {
            break;
        }
        let l = candBK[i].x * t0 + candBK[i].y;
        if (l < lo || (l == lo && candBK[i].x < candBK[own].x)) {
            lo = l;
            own = i;
        }
    }
    segOwn = own;
    // The fill over the segment, a line there: g0 + gB (t - t0).
    var g0 = 0.0;
    var gB = 0.0;
    if (fillOn && n > 0) {
        g0 = fillAt(t0);
        gB = (fillAt(t1) - g0) / max(t1 - t0, 1e-6);
    }
    var ta = t0;
    for (var guard = 0; guard <= MAX_CAND; guard++) {
        // The one place in the walk where films are shaded, in every
        // cell, empty ones too. A step finds two films at most, and the
        // walkers add two more between calls.
        shadeFilms();
        if (n == 0) {
            sphereInside = false;
            return;
        }
        if (first && guard == 0) {
            sphereInside = t0 * t0 + lo - g0 < 0.0;
${
    wallOn
        ? `            if (sphereInside) {
                wallFilm(own, t0, true);
            }`
        : `            if (sphereInside && capOn) {
                addFilm(ro + rd * t0, capN, cand[own].xyz, candId[own], 1.0, true, 1.0, NO_EDGE, 0.0);
            }`
}
        }
        if (films >= layers) {
            return;
        }
        let bo = candBK[own];
        var ts = 1e30;
        var next = -1;
        for (var j = 0; j < MAX_CAND; j++) {
            if (j >= n) {
                break;
            }
            let bj = candBK[j];
            if (bj.x < bo.x) {
                let tj = max((bj.y - bo.y) / (bo.x - bj.x), ta);
                if (tj < ts) {
                    ts = tj;
                    next = j;
                }
            }
        }
        let tb = min(ts, t1);
        // The owner's power less the fill: t² + bf.x t + bf.y.
        let bf = bo - vec2f(gB, g0 - gB * t0);
        let disc = bf.x * bf.x - 4.0 * bf.y;
        if (disc > 0.0) {
            let hh = sqrt(disc);
            let tIn = 0.5 * (-bf.x - hh);
            let tOut = 0.5 * (-bf.x + hh);
            // Edge antialiasing: a chord shorter than the pixel's
            // footprint covers part of it.
            let cover = clamp(0.5 * hh / max(cone * tIn, 1e-6), 0.0, 1.0);
            if (!sphereInside && tIn > ta && tIn <= tb && tIn > 0.0) {
                sphereFilm(own, tIn, true, cover);
                sphereInside = true;
            }
            if (sphereInside && tOut > ta && tOut <= tb && films < layers) {
                sphereFilm(own, tOut, false, cover);
                sphereInside = false;
            }
        }
        if (next < 0 || ts >= t1) {
            return;
        }
        if (sphereInside && films < layers) {
            // One flat wall on the radical plane, shared by both cells.
            let p = ro + rd * ts;
            let c = 0.5 * (cand[own].xyz + cand[next].xyz);
            addFilm(p, normalize(cand[next].xyz - cand[own].xyz), c, candId[own] + candId[next], 0.0, false, 1.0, NO_EDGE, 0.0);
        }
        own = next;
        segOwn = own;
        ta = ts;
    }
}

fn fillCut(num: f32, den: f32) -> f32 {
    return select(1e30, num / den, abs(den) > 1e-7);
}

// The films on [t0, t1]. With the fill, the stretch is split where the
// fill bends along the ray, so it is close to a line on each part.
fn sphereSegment(t0: f32, t1: f32, cone: f32, layers: i32, first: bool) {
    // Without the fill, the whole stretch in one part.
    let split = fillOn && nCand > 0;
    // The middle plane, and where the fill is full along z.
    let zFull = u.halfDepth - u.fillDepth;
    let cut = vec3f(
        fillCut(-ro.z, rd.z),
        fillCut(zFull - ro.z, rd.z),
        fillCut(-zFull - ro.z, rd.z)
    );
    var ta = t0;
    for (var k = 0; k < FILL_STEPS + 4; k++) {
        // The next sample of the outline's field.
        var tn = t1;
        if (split) {
            tn = min(t1, fillT0 + fillDt * (floor((ta - fillT0) / fillDt + 1e-3) + 1.0));
            for (var c = 0; c < 3; c++) {
                if (cut[c] > ta + 1e-5 && cut[c] < tn) {
                    tn = cut[c];
                }
            }
        }
        segmentFilms(ta, tn, cone, layers, first && k == 0);
        if (tn >= t1 || films >= layers) {
            return;
        }
        ta = tn;
    }
}

// Walk the grid on [a, b], a stretch of the ray inside the shape (or,
// in mode 1, inside the container): the foam's films there. In mode 1, a
// cell cut by the container gets a film on its wall.
fn walkGrid(a: f32, b: f32, cone: f32, layers: i32) {
    let d = select(rd, vec3f(1e-7), abs(rd) < vec3f(1e-7));
    let inv = 1.0 / d;
    let stp = vec3i(sign(d));
    let tDelta = u.gridCell * abs(inv);
    let q = (ro + rd * a - u.gridOrigin) / u.gridCell;
    var C = clamp(vec3i(floor(q)), vec3i(0), u.gridDims - vec3i(1));
    var tMax = a + (vec3f(C) + step(vec3f(0.0), d) - q) * u.gridCell * inv;
    var tw = a;
    var first = true;
    sphereInside = false;
    for (var i = 0; i < 128; i++) {
        if (films >= layers || through < 0.02) {
            return;
        }
        let tn = min(tMax.x, min(tMax.y, tMax.z));
        let te = min(tn, b);
        loadCell(C, tw, te, false);
        sphereSegment(tw, te, cone, layers, first);
        first = false;
        if (tn >= b) {
${
    wallOn
        ? `            if (sphereInside && films < layers && nCand > 0) {
                wallFilm(segOwn, b, false);
            }`
        : ""
}
            break;
        }
        tw = tn;
        let axis = select(select(2, 1, tMax.y <= tMax.z), 0, tMax.x <= tMax.y && tMax.x <= tMax.z);
        C[axis] += stp[axis];
        tMax[axis] += tDelta[axis];
        if (C[axis] < 0 || C[axis] >= u.gridDims[axis]) {
            break;
        }
    }
    endInside = sphereInside && nCand > 0;
    if (endInside) {
        endSph = cand[segOwn];
        endId = candId[segOwn];
    }
    sphereInside = false;
}
${mode === 2 ? SHELL : ""}
${mode === 0 ? TRACE_SPHERES : traceContained(mode)}

// Slab test against the shape's bounding box. x = near, y = far.
fn boundsHit() -> vec2f {
    let b = vec3f(u.shapeHalf, u.halfDepth) + u.boxMargin + 0.01;
    let inv = 1.0 / rd;
    let t0 = (-b - ro) * inv;
    let t1 = (b - ro) * inv;
    let lo = min(t0, t1);
    let hi = max(t0, t1);
    return vec2f(max(max(lo.x, lo.y), lo.z), min(min(hi.x, hi.y), hi.z));
}

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    // The camera works in output px from the bottom-left.
    let px = vec2f(uv.x, 1.0 - uv.y) * u.bufferPx;
    let dirV = vec3f((px - u.principalPx) / u.focalPx, -1.0);
    let rdV = normalize(dirV);
    let roV = vec3f(u.eye, u.camDist);
    // viewRot maps object to view; its transpose maps back.
    ro = roV * u.viewRot;
    rd = rdV * u.viewRot;
    // Next pixel: px moves by pixelSize.
    let pxStep = u.pixelSize / u.focalPx / length(dirV);
    rdDx = (vec3f(pxStep, 0.0, 0.0) - rdV * (rdV.x * pxStep)) * u.viewRot;
    rdDy = (vec3f(0.0, pxStep, 0.0) - rdV * (rdV.y * pxStep)) * u.viewRot;

    // The backdrop seen past the foam, filtered by the pixel's footprint.
    let missHit = backdropHit(roV, rdV);
    let missFw = length(fwidth(missHit.xy));
    var miss = vec3f(0.0);
    var missA = 0.0;
    if (u.backdropVisible > 0.5 && u.backdropMode != 0) {
        miss = radiance(roV, rdV, 0.0, missFw);
        missA = 1.0;
    }

    var tb = boundsHit();
    // Every sphere, drift included, is inside the grid's box.
    let gInv = 1.0 / select(rd, vec3f(1e-7), abs(rd) < vec3f(1e-7));
    let g0 = (u.gridOrigin - ro) * gInv;
    let g1 = (u.gridOrigin + vec3f(u.gridDims) * u.gridCell - ro) * gInv;
    let gLo = min(g0, g1);
    let gHi = max(g0, g1);
    tb.x = max(tb.x, max(max(gLo.x, gLo.y), gLo.z));
    tb.y = min(tb.y, min(min(gHi.x, gHi.y), gHi.z));
    if (tb.x > tb.y || tb.y < 0.0) {
        if (u.debugView != 0) {
            return select(heat(0.0), vec4f(0.0, 0.0, 0.0, 1.0), u.debugView == 3);
        }
        return vec4f(miss, missA);
    }
    // Radius of the pixel's cone per unit of distance.
    let cone = u.pixelSize / u.focalPx;
    pixCone = cone;
    ${mode === 0 ? "traceSpheres" : "traceContained"}(tb, cone, clamp(u.maxLayers, 1, MAX_LAYERS));
    shadeFilms();

    if (u.debugView == 1) {
        return heat(cost);
    }
    if (u.debugView == 2) {
        return heat(f32(films) * 40.0);
    }
    if (u.debugView == 3) {
        var c = vec3f(0.0);
        if (firstId >= 0.0) {
            c = 0.25 + 0.75 * hash4(vec3u(u32(firstId * 7.0 + 3.0), 11u, 3u)).rgb;
        }
        return vec4f(c, 1.0);
    }
    // What is behind: the backdrop when it is drawn, otherwise the page,
    // dimmed by what the films take from it.
    if (missA > 0.0) {
        return vec4f(col + remain * miss, 1.0);
    }
    let a = 1.0 - (remain.r + remain.g + remain.b) / 3.0;
    return vec4f(col, a);
}
`;
}

// Mode 2: the squashed shell outside the shape.
const SHELL = /* wgsl */ `
// Walk [ta, tb] of the shell. Out of an extruded shape the push along
// its field splits into one out of the side walls (by the outline's
// field) and one out of the front or back (by |z| - halfDepth), even
// round its edges. With the outline taken as straight near the ray, both
// are linear in t between the points where each starts, so the ray is
// straight in the unsquashed foam on each piece, and the pieces join.
fn shellWalk(ta: f32, tb: f32, cone: f32, layers: i32) {
    roReal = ro;
    rdReal = rd;
    let pm = ro + rd * (0.5 * (ta + tb));
    let s2 = sd2(pm.xy);
    cost += 1.0;
    let g = s2.yz;
    warpGrad = g;
    warpA0 = s2.x - dot(g, pm.xy);
    // The outline's field along the ray, a + b t.
    let a = warpA0 + dot(g, ro.xy);
    let b = dot(g, rd.xy);
    var bp: array<f32, 3>;
    bp[0] = select(1e30, -a / b, abs(b) > 1e-6);
    bp[1] = select(1e30, (u.halfDepth - ro.z) / rd.z, abs(rd.z) > 1e-6);
    bp[2] = select(1e30, (-u.halfDepth - ro.z) / rd.z, abs(rd.z) > 1e-6);
    for (var i = 0; i < 2; i++) {
        for (var j = 0; j < 2 - i; j++) {
            if (bp[j] > bp[j + 1]) {
                let x = bp[j];
                bp[j] = bp[j + 1];
                bp[j + 1] = x;
            }
        }
    }
    var t0 = ta;
    for (var i = 0; i <= 3; i++) {
        let t1 = select(tb, clamp(bp[min(i, 2)], ta, tb), i < 3);
        if (t1 > t0 + 1e-6) {
            let tc = 0.5 * (t0 + t1);
            let zc = roReal.z + rdReal.z * tc;
            let sz = select(-1.0, 1.0, zc >= 0.0);
            let xy = select(0.0, 1.0, a + b * tc > 0.0);
            let zz = select(0.0, 1.0, abs(zc) > u.halfDepth);
            let G = vec3f(g, 0.0) * xy;
            let Z = vec3f(0.0, 0.0, sz) * zz;
            let q0 = roReal + u.warpK * (a * G + (sz * roReal.z - u.halfDepth) * Z);
            let dq = rdReal + u.warpK * (b * G + sz * rdReal.z * Z);
            let L = length(dq);
            ro = q0;
            rd = dq / L;
            warpL = L;
            warpG = G;
            warpZ = Z;
            warpOn = true;
            walkGrid(t0 * L, t1 * L, cone / L, layers);
            warpOn = false;
            capOn = false;
            ro = roReal;
            rd = rdReal;
            if (films >= layers) {
                return;
            }
        }
        t0 = max(t0, t1);
    }
}

// The squashed shell from t, where the ray is outside the shape and in
// the container. Its stretch is found by tracing the shape's field, then
// walked by shellWalk. True when the ray enters the shape (t there).
fn shellStretch(tp_: ptr<function, f32>, tEnd: f32, cone: f32, layers: i32) -> bool {
    var t = *tp_;
    let stepMin = max(u.clipOff / 16.0, 2e-4);
    for (var part = 0; part < 3; part++) {
        let ta = t;
        var s = sdf3(ro + rd * t);
        cost += 1.0;
        if (s.x < 0.0) {
            *tp_ = t;
            return true;
        }
        let n0 = s.yzw;
        var how = 0;
        for (var i = 0; i < 48; i++) {
            let tp = t;
            let sp = s.x;
            t += max(s.x, stepMin);
            if (t >= tEnd) {
                t = tEnd;
                break;
            }
            s = sdf3(ro + rd * t);
            cost += 1.0;
            if (s.x < 0.0) {
                // Into the shape.
                t = tp + (t - tp) * sp / (sp - s.x);
                how = 1;
                break;
            }
            if (s.x > u.clipOff) {
                // Out of the container.
                t = tp + (t - tp) * (u.clipOff - sp) / (s.x - sp);
                break;
            }
            if (dot(s.yzw, n0) < 0.0) {
                // A crease: the middle of a gap, the nearest side changes.
                t = 0.5 * (tp + t);
                how = 2;
                break;
            }
        }
        if (t > ta) {
            shellWalk(ta, t, cone, layers);
        }
        if (how == 1) {
            *tp_ = t;
            return true;
        }
        if (how != 2 || films >= layers) {
            *tp_ = t;
            return false;
        }
        // The near bubble ends flat at the crease; the far side starts
        // with one.
        let nc = normalize(n0 - s.yzw + 1e-5 * rd);
        if (endInside) {
            addFilm(ro + rd * t, nc, endSph.xyz, endId, 1.0, false, 1.0, NO_EDGE, 0.0);
        }
        capOn = true;
        capN = nc;
        t += 1e-4;
    }
    *tp_ = t;
    return false;
}
`;

// Mode 0: the foam with no container.
const TRACE_SPHERES = /* wgsl */ `
fn traceSpheres(tb: vec2f, cone: f32, layers: i32) {
    var t = max(tb.x, 0.0);
    var walking = false;
    var C = vec3i(0);
    var tMax = vec3f(0.0);
    var tDelta = vec3f(0.0);
    var stp = vec3i(0);
    for (var i = 0; i < 256; i++) {
        if (t > tb.y || films >= layers || through < 0.02) {
            break;
        }
        if (!walking) {
            // Empty space: no sphere reaches farther than this out of the
            // shape.
            let s = sdf3(ro + rd * t).x;
            cost += 1.0;
            if (s > u.reachMax + 1e-4) {
                t += s - u.reachMax;
                continue;
            }
            let q = (ro + rd * t - u.gridOrigin) / u.gridCell;
            C = clamp(vec3i(floor(q)), vec3i(0), u.gridDims - vec3i(1));
            let d = select(rd, vec3f(1e-7), abs(rd) < vec3f(1e-7));
            let inv = 1.0 / d;
            stp = vec3i(sign(d));
            tMax = t + (vec3f(C) + step(vec3f(0.0), d) - q) * u.gridCell * inv;
            tDelta = u.gridCell * abs(inv);
            sphereInside = false;
            walking = true;
        }
        let tn = min(tMax.x, min(tMax.y, tMax.z));
        let te = min(tn, tb.y);
        loadCell(C, t, te, false);
        sphereSegment(t, te, cone, layers, false);
        t = tn;
        let axis = select(select(2, 1, tMax.y <= tMax.z), 0, tMax.x <= tMax.y && tMax.x <= tMax.z);
        C[axis] += stp[axis];
        tMax[axis] += tDelta[axis];
        if (C[axis] < 0 || C[axis] >= u.gridDims[axis]) {
            // Out of the grid: no sphere is left ahead.
            break;
        }
        // Out of every sphere and well away from the shape: back to
        // tracing, which skips the empty cells faster than stepping.
        if (!sphereInside) {
            let s = sdf3(ro + rd * t).x;
            cost += 1.0;
            if (s > u.reachMax + 2.0 * u.gridCell) {
                walking = false;
            }
        }
    }
}
`;

// Modes 1 and 2: the foam inside the container. The ray's stretches
// inside it are found by tracing the shape's field. In mode 1 each is
// walked through the grid and cut flat by the container. In mode 2 the
// stretches inside the shape are walked the same way, and those between
// the shape and the container, where the foam is squashed, by
// shellStretch.
function traceContained(mode: BubbleMode): string {
    const wallOn = mode === 1;
    return /* wgsl */ `
// The container's field along the ray (negative inside).
fn clipField(t: f32) -> f32 {
    cost += 1.0;
    return sdf3(ro + rd * t).x - u.clipOff;
}

fn traceContained(tb: vec2f, cone: f32, layers: i32) {
    var t = max(tb.x, 0.0);
    let eps = 1e-3;
    for (var iv = 0; iv < 6; iv++) {
        // Into the container. A ray that only grazes it is not in it: it
        // goes on, so a run of grazing points does not use up the stretches.
        var g = clipField(t);
        for (var i = 0; i < 64 && g > 0.0 && t <= tb.y; i++) {
            t += max(g, eps);
            g = clipField(t);
        }
        if (t > tb.y || films >= layers) {
            return;
        }
        if (g > 0.0) {
            // Out of steps: go on from here.
            continue;
        }
        for (var k = 0; k < 4; k++) {
${
    mode === 2
        ? `            if (!shellStretch(&t, tb.y, cone, layers)) {
                break;
            }`
        : ""
}
            // Through the ${wallOn ? "container" : "shape"}, to where the ray leaves it.
            let off = ${wallOn ? "u.clipOff" : "0.0"};
            let a = t;
            var tp = t;
            var gp = 0.0;
            g = sdf3(ro + rd * t).x - off;
            var b = tb.y;
            for (var i = 0; i < 96; i++) {
                tp = t;
                gp = g;
                t += max(-g, 2.0 * eps);
                if (t >= tb.y) {
                    break;
                }
                g = sdf3(ro + rd * t).x - off;
                cost += 1.0;
                if (g > 0.0) {
                    b = select(tp, tp + (t - tp) * gp / (gp - g), gp < 0.0);
                    break;
                }
            }
            // Inside the shape: the fill.
            fillOn = u.fillG > 0.0;
            if (fillOn) {
                fillT0 = a;
                fillDt = max(b - a, 1e-5) / f32(FILL_STEPS);
                for (var i = 0; i <= FILL_STEPS; i++) {
                    fillKnot[i] = sd2((ro + rd * (a + fillDt * f32(i))).xy);
                }
                cost += f32(FILL_STEPS + 1);
            }
            walkGrid(a, b, cone, layers);
            fillOn = false;
${
    wallOn
        ? `            t = b + 4.0 * eps;
            break;`
        : `            t = b + 1e-4;
            if (films >= layers || t >= tb.y) {
                break;
            }`
}
        }
        if (films >= layers || t >= tb.y) {
            return;
        }
        t += 4.0 * eps;
    }
}
`;
}

const KINDS = [0, 1, 2, 3, 4, IMAGE_MODE];

export const glslChunks = true;

/**
 * Every shader BubbleEffect can draw with, by {@link bubbleKey}. Each is
 * built when first read.
 */
export const wgsl: Record<string, string> = {};
for (const mode of [0, 1, 2] as const) {
    for (const kind of KINDS) {
        let code: string | undefined;
        Object.defineProperty(wgsl, bubbleKey(mode, kind), {
            enumerable: true,
            get: () => {
                code ??= bubble(mode, kind);
                return code;
            },
        });
    }
}
