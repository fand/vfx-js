// The card pass of HoloEffect (see ../holo.ts): holospot's material programs
// (https://github.com/dmitrykurash/holospot, engine/shaders/lib at 7ca9873f7834, MIT © 2026 Dmitry Kurash), in WGSL.
// Each material module (holo-<material>.wgsl.ts) adds its uniforms, chunks and main, one shader per quality tier.
//
// holospot works in GL's bottom-up coordinates (card uv, the decoded tables, frag coords). The WGSL keeps them:
// every read of such a coordinate goes through upUv / upGrad, and dFdy becomes -dpdy, so the generated GLSL does
// what holospot's GLSL did.
//
// Adaptations to holospot's code:
//   spectral   the 2D-array CMF tables are 2D atlases with the 5 SPD layers stacked (../_holo/spectral/atlas.ts)
//   ibl        the cube environment (PMREM) is an octahedral atlas of prefiltered levels (../_holo/scene/env.ts)
//   print      the procedural card print is the element itself, a translucent ink over the foil
import { ENV_LEVELS, ENV_SIZE } from "../_holo/scene/env.js";
import { TIERS } from "../_holo/tier.js";
import type { Tier } from "../_holo/types.js";
import { WGSL_OCT, WGSL_UP } from "./_holo-common.wgsl.js";

/** What a card shader compiles in: holospot's quality defines for a tier, and the emboss ground. */
export type HoloFlags = {
    rectExact: boolean;
    rectLtc: boolean;
    /** Wavelength bins of the environment diffraction (0: off). */
    nb: number;
    iblOrders: number;
    flakeEnv: boolean;
    wearCells: number;
    lights: number;
    lightsB: number;
    pomSteps: number;
    shadowSteps: number;
    paperLayers: number;
    /** Emboss with the element as its logo and no ground: only the logo is drawn. */
    clearPaper: boolean;
};

export function holoFlags(tier: Tier, clearPaper = false): HoloFlags {
    const d = TIERS[tier].defines;
    return {
        rectExact: d.RECT_EXACT !== 0,
        rectLtc: d.RECT_LTC !== 0,
        nb: d.NB,
        iblOrders: d.IBL_ORDERS,
        flakeEnv: d.FLAKE_ENV !== 0,
        wearCells: d.WEAR_CELLS,
        lights: d.DISCRETE_LIGHTS,
        lightsB: d.DISCRETE_LIGHTS_B,
        pomSteps: tier === "high" ? 16 : tier === "medium" ? 10 : 6,
        shadowSteps: tier === "high" ? 12 : tier === "medium" ? 8 : 5,
        paperLayers: tier === "low" ? 1 : 2,
        clearPaper,
    };
}

// Helpers for GLSL builtins WGSL lacks.
const HELPERS = /* wgsl */ `
fn mat2Diag(s: f32) -> mat2x2f { return mat2x2f(s, 0.0, 0.0, s); }
fn outer2(a: vec2f, b: vec2f) -> mat2x2f { return mat2x2f(a * b.x, a * b.y); }
fn inverse2(m: mat2x2f) -> mat2x2f {
  return mat2x2f(m[1][1], -m[0][1], -m[1][0], m[0][0]) * (1.0 / determinant(m));
}
`;
const COMMON = /* wgsl */ `const PI: f32 = 3.14159265359;
const TAU: f32 = 6.28318530718;

fn sq(x: f32) -> f32 { return x * x; }
fn max3(c: vec3f) -> f32 { return max(max(c.x, c.y), c.z); }
fn pcg3d(v_in: vec3u) -> vec3u {
  var v = v_in;
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
fn rnd3(c: vec2i, salt: u32) -> vec3f {
  return vec3f(pcg3d(vec3u(vec2u(c + vec2i(1 << 20)), salt)) >> vec3u(8u)) * (1.0 / 16777216.0);
}
fn gauss2(u: vec2f) -> vec2f { let r: f32 = sqrt(-2.0 * log(max(u.x, 1e-7))); return r * vec2f(cos(TAU * u.y), sin(TAU * u.y)); }
fn erfA(x: f32) -> f32 {
  let x2: f32 = x * x;
  return sign(x) * sqrt(max(1.0 - exp(-x2 * (1.2732395 + 0.147 * x2) / (1.0 + 0.147 * x2)), 0.0));
}
fn gaussPdf(u: f32) -> f32 { return 0.39894228 * exp(-0.5 * u * u); }
fn gaussCdf(u: f32) -> f32 {
  let z: f32 = abs(u) * 0.70710678;
  let t: f32 = 1.0 / (1.0 + 0.3275911 * z);
  let y: f32 = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
          * exp(-z * z);
  return select(0.5 * y, 1.0 - 0.5 * y, u >= 0.0);
}
fn gauss1(x: f32, s_in: f32) -> f32 {
  var s = s_in; s = max(s, 1e-12); return exp(-0.5 * x * x / (s * s)) * (0.39894228 / s); }
fn besselJ(m: i32, x: f32) -> f32 {
  let h: f32 = 0.5 * x; var term: f32 = 1.0;
  for (var i: i32 = 1; i <= 8; i++) { if (i <= m) { term *= h / f32(i); } }
  var s: f32 = term; let h2: f32 = h * h;
  for (var k: i32 = 1; k < 8; k++) { term *= -h2 / f32(k * (k + m)); s += term; }
  return s;
}
fn i0e(k_in: f32) -> f32 {
  var k = k_in;
  k = abs(k);
  if (k < 3.75) {
    var t: f32 = k / 3.75; t *= t;
    return exp(-k) * (1.0 + t * (3.5156229 + t * (3.0899424 + t * (1.2067492 + t * (0.2659732 + t * (0.0360768 + t * 0.0045813))))));
  }
  let u: f32 = 3.75 / k;
  return (0.39894228 + u * (0.01328592 + u * (0.00225319 + u * (-0.00157565 + u * (0.00916281 + u * (-0.02057706
         + u * (0.02635537 + u * (-0.01647633 + u * 0.00392377)))))))) / sqrt(k);
}
fn cosInside(cAir: f32, nc: f32) -> f32 { return sqrt(max(1.0 - (1.0 - cAir * cAir) / (nc * nc), 0.0)); }
fn fresnelDiel(cAir: f32, nc: f32) -> f32 {
  let ci: f32 = clamp(cAir, 0.0, 1.0); let ct: f32 = cosInside(ci, nc);
  let rs: f32 = (ci - nc * ct) / max(ci + nc * ct, 1e-12); let rp: f32 = (nc * ci - ct) / max(nc * ci + ct, 1e-12);
  return 0.5 * (rs * rs + rp * rp);
}
fn refractIn(D: vec3f, N: vec3f, nc: f32) -> vec3f {
  let Dt: vec3f = D - N * dot(D, N);
  return Dt / nc + N * sqrt(max(1.0 - dot(Dt, Dt) / (nc * nc), 0.0));
}
fn refractOut(Dp: vec3f, N: vec3f, nc: f32) -> vec3f {
  let c: f32 = dot(Dp, N);
  let Dt: vec3f = (Dp - N * c) * nc;
  let k: f32 = 1.0 - dot(Dt, Dt);
  return select(Dt + N * sqrt(k), vec3f(0.0), (k <= 0.0 || c <= 0.0));
}
fn psd2(S: mat2x2f, eps: f32) -> mat2x2f {
  let a: f32 = S[0][0]; let c: f32 = S[1][1]; let b: f32 = 0.5 * (S[0][1] + S[1][0]);
  let m: f32 = 0.5 * (a + c); let d: f32 = 0.5 * (a - c); let r: f32 = sqrt(d * d + b * b);
  let l1: f32 = m + r; let l2: f32 = m - r;
  if (l2 >= eps) { return mat2x2f(a, b, b, c); }
  if (r <= 1e-6 * abs(m) + 1e-30) { return mat2Diag(max(m, eps)); }
  var e: vec2f = select(vec2f(b, r - d), vec2f(d + r, b), d >= 0.0);
  e /= length(e);
  let f: vec2f = vec2f(-e.y, e.x);
  return max(l1, eps) * outer2(e, e) + max(l2, eps) * outer2(f, f);
}
fn sanitize(c: vec3f) -> vec3f {
  let b: vec3u = bitcast<vec3u>(c) & vec3u(0x7fffffffu);
  return select(c, vec3f(0.0), b >= vec3u(0x7f800000u));
}
const ENC_S: f32 = 0.25;
fn encodeCard(c_in: vec3f) -> vec4f {
  var c = c_in;
  c = clamp(sanitize(c), vec3f(-6.0e4), vec3f(6.0e4)) * (1.0 - vOcc);
  let m: f32 = max(max3(c), 0.0) * ENC_S;
  return vec4f(c * ENC_S / (1.0 + m), 1.0);
}
const LUMA_SRGB: vec3f = vec3f(0.2126, 0.7152, 0.0722);
const LUMA_P3: vec3f = vec3f(0.2290, 0.6917, 0.0793);
fn gamutMapLuma(c: vec3f, lumaW: vec3f) -> vec3f {
  let Y: f32 = dot(c, lumaW); let mn: f32 = min(c.r, min(c.g, c.b));
  if (Y <= 0.0) { return vec3f(0.0); }
  if (mn >= 0.0) { return c; }
  let e: vec3f = max(-c, vec3f(0.0));
  let e15: vec3f = e * sqrt(e);
  let S: f32 = Y + pow(e15.r + e15.g + e15.b, 2.0 / 3.0);
  return Y + (c - Y) * (Y / S);
}
`;

const SPECTRAL = /* wgsl */ `const CMF_L0: f32 = 300.0;
const CMF_SPAN: f32 = 1024.0;
const CMF_ROWS: f32 = 41.0;

fn cmfRow(sigL: f32) -> f32 { return (4.0 * log2(clamp(sigL, 0.5, 512.0) / 0.5) + 0.5) / CMF_ROWS; }
const CMF_LO: f32 = 301.0;
const CMF_HI: f32 = 1323.0;
const CMF_CENTROID: vec3f = vec3f(600.0, 550.0, 460.0);
fn cmfMills(x: vec3f) -> vec3f {
  let t: vec3f = 1.0 / (1.0 + 0.3275911 * 0.70710678 * max(x, vec3f(0.0)));
  return 1.25331414 * t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
}
fn cmfConv(lam: f32, sigL: f32, spd: i32) -> vec3f {
  let s: f32 = clamp(sigL, 0.5, 512.0); let le: f32 = clamp(lam, CMF_LO, CMF_HI);
  var c: vec3f = cmfAtlas(uCmfConv, uCmfConvSampler,  vec3f((le - CMF_L0) / CMF_SPAN, cmfRow(s), f32(spd)), 0.0).rgb;
  if (lam != le) {
    let d: f32 = abs(lam - le);
    let A: vec3f = select(CMF_HI - CMF_CENTROID, CMF_CENTROID - CMF_LO, lam < le);
    c *= exp(-d * (d + 2.0 * A) / (2.0 * s * s));
  }
  return c;
}
fn cmfCum(lam: f32, sigL: f32, spd: i32) -> vec3f {
  return cmfAtlas(uCmfCum, uCmfCumSampler,  vec3f((lam - CMF_L0) / CMF_SPAN, cmfRow(sigL), f32(spd)), 0.0).rgb;
}
fn cmfCumExt(lam: f32, sigL: f32, spd: i32) -> vec3f {
  let s: f32 = clamp(sigL, 0.5, 512.0);
  if (s <= 24.0) { return cmfCum(lam, s, spd); }
  let row: f32 = cmfRow(s);
  let cLo: vec3f = cmfAtlas(uCmfConv, uCmfConvSampler,  vec3f((CMF_LO - CMF_L0) / CMF_SPAN, row, f32(spd)), 0.0).rgb;
  let A: vec3f = (CMF_CENTROID - CMF_LO) / s;
  if (lam < CMF_L0) {
    let x2: vec3f = (CMF_CENTROID - lam) / s;
    return cLo * s * cmfMills(x2) * exp(-0.5 * (x2 * x2 - A * A));
  }
  let x0: vec3f = (CMF_CENTROID - CMF_L0) / s;
  var c: vec3f = cmfCum(min(lam, CMF_HI), s, spd) + cLo * s * cmfMills(x0) * exp(-0.5 * (x0 * x0 - A * A));
  if (lam > CMF_HI) {
    let cHi: vec3f = cmfAtlas(uCmfConv, uCmfConvSampler,  vec3f((CMF_HI - CMF_L0) / CMF_SPAN, row, f32(spd)), 0.0).rgb;
    let Bq: vec3f = (CMF_HI - CMF_CENTROID) / s; let x2: vec3f = (lam - CMF_CENTROID) / s;
    c += cHi * s * (cmfMills(Bq) - cmfMills(x2) * exp(-0.5 * (x2 * x2 - Bq * Bq)));
  }
  return c;
}
// The SPD layers are stacked vertically in one 2D atlas. c = (u, v within the layer, layer). v lies in [0.5, 40.5]/41
// (cmfRow clamps σ), so bilinear filtering never mixes layers.
fn cmfAtlas(t: texture_2d<f32>, s: sampler, c: vec3f, lod: f32) -> vec4f {
  return textureSampleLevel(t, s, upUv(vec2f(c.x, (c.z + c.y) / f32(NSPD))), lod);
}
const SPEC_NODES: vec4f = vec4f(430.0, 510.0, 590.0, 670.0);
fn specProject(f: vec4f, spd: i32) -> vec3f { return (uni.uSpecProj[spd] * f).rgb; }
fn etaAt(e: vec4f, lam: f32) -> f32 {
  let x: f32 = clamp((lam - 430.0) / 80.0, 0.0, 3.0);
  let w: vec4f = max(vec4f(0.0), 1.0 - abs(vec4f(x) - vec4f(0.0, 1.0, 2.0, 3.0)));
  return dot(e, w);
}
`;

const LTC = (f: HoloFlags) => /* wgsl */ `
fn ltcUv(N: vec3f, V: vec3f, roughness: f32) -> vec2f {
  let LUT_SIZE: f32 = 64.0;
  let LUT_SCALE: f32 = (LUT_SIZE - 1.0) / LUT_SIZE;
  let LUT_BIAS: f32 = 0.5 / LUT_SIZE;
  let dotNV: f32 = saturate(dot(N, V));
  var uv: vec2f = vec2f(roughness, sqrt(1.0 - dotNV));
  uv = uv * LUT_SCALE + LUT_BIAS;
  return uv;
}
fn ltcClippedSphereFF(f: vec3f) -> f32 {
  let l: f32 = length(f);
  return max((l * l + f.z) / (l + 1.0), 0.0);
}
fn ltcEdgeVFF(v1: vec3f, v2: vec3f) -> vec3f {
  let x: f32 = dot(v1, v2);
  let y: f32 = abs(x);
  let a: f32 = 0.8543985 + (0.4965155 + 0.0145206 * y) * y;
  let b: f32 = 3.4175940 + (4.1616724 + y) * y;
  let v: f32 = a / b;
  let theta_sintheta: f32 = select(0.5 * inverseSqrt(max(1.0 - x * x, 1e-7)) - v, v, (x > 0.0));
  return cross(v1, v2) * theta_sintheta;
}
fn ltcEvaluate(N: vec3f, V: vec3f, P: vec3f, mInv: mat3x3f, rectCoords: array<vec3f, 4>) -> vec3f {
  let v1: vec3f = rectCoords[1] - rectCoords[0];
  let v2: vec3f = rectCoords[3] - rectCoords[0];
  let lightNormal: vec3f = cross(v1, v2);
  if (dot(lightNormal, P - rectCoords[0]) < 0.0) { return vec3f(0.0); }
  var T1: vec3f; var T2: vec3f;
  let Vt: vec3f = V - N * dot(V, N);
  T1 = select(normalize(Vt), normalize(cross(N, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(N.x) < 0.9))), dot(Vt, Vt) < 1e-8);
  T2 = -cross(N, T1);
  let mat_: mat3x3f = mInv * transpose(mat3x3f(T1, T2, N));
  var coords: array<vec3f, 4>;
  coords[0] = mat_ * (rectCoords[0] - P);
  coords[1] = mat_ * (rectCoords[1] - P);
  coords[2] = mat_ * (rectCoords[2] - P);
  coords[3] = mat_ * (rectCoords[3] - P);
  coords[0] = normalize(coords[0]);
  coords[1] = normalize(coords[1]);
  coords[2] = normalize(coords[2]);
  coords[3] = normalize(coords[3]);
  var vectorFormFactor: vec3f = vec3f(0.0);
  vectorFormFactor += ltcEdgeVFF(coords[0], coords[1]);
  vectorFormFactor += ltcEdgeVFF(coords[1], coords[2]);
  vectorFormFactor += ltcEdgeVFF(coords[2], coords[3]);
  vectorFormFactor += ltcEdgeVFF(coords[3], coords[0]);
  let result: f32 = ltcClippedSphereFF(vectorFormFactor);
  return vec3f(result);
}
fn ltcFormFactor(N: vec3f, V: vec3f, P: vec3f, c: array<vec3f, 4>) -> f32 { return ltcEvaluate(N, V, P, mat3x3f(1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0), c).x; }
${
    f.rectLtc
        ? /* wgsl */ `
fn ltcGGX(N: vec3f, V: vec3f, P: vec3f, alpha: f32, F0: f32, c: array<vec3f, 4>) -> f32 {
  let uv: vec2f = ltcUv(N, V, sqrt(clamp(alpha, 1e-4, 1.0)));
  let t1: vec4f = textureSampleLevel(uLtc1, uLtc1Sampler, upUv(uv), 0.0); let t2: vec4f = textureSampleLevel(uLtc2, uLtc2Sampler, upUv(uv), 0.0);
  let mInv: mat3x3f = mat3x3f(vec3f(t1.x, 0.0, t1.y), vec3f(0.0, 1.0, 0.0), vec3f(t1.z, 0.0, t1.w));
  return (F0 * t2.x + (1.0 - F0) * t2.y) * ltcEvaluate(N, V, P, mInv, c).x;
}
`
        : ""
}
`;

const LIGHTS = /* wgsl */ `
struct GLight {
  kind: i32,
  spd: i32,
  rad: f32,
  A: f32,
  rAng: f32,
  L: vec3f,
  rgb: vec3f,
  S: mat2x2f,
  C: vec2f,
  c: array<vec3f, 4>,
  P: array<vec2f, 5>,
  nP: i32,
}
fn lightSummary(i: i32, X: vec3f, V: vec3f, T: vec3f, B: vec3f, N: vec3f) -> GLight {
  var g: GLight;
  let s: i32 = clamp(i, 0, MAX_LIGHTS - 1);
  g.kind = select(0, uni.uLightType[s], (i == s));
  g.spd = clamp(uni.uLightSpd[s], 0, NSPD - 1);
  g.rad = uni.uLightRad[s]; g.rgb = uni.uLightRGB[s];
  g.A = 0.0; g.rAng = 0.0; g.L = N; g.S = mat2Diag(1e-8); g.C = vec2f(0.0); g.nP = 0;
  for (var k: i32 = 0; k < 4; k++) { g.c[k] = vec3f(0.0); }
  for (var k: i32 = 0; k < 5; k++) { g.P[k] = vec2f(0.0); }
  if (g.kind == 1) {
    let dP: vec3f = uni.uLightPos[s] - X; let dist: f32 = max(length(dP), 1e-6);
    g.L = dP / dist;
    let sa: f32 = clamp(uni.uLightRadius[s] / dist, 1e-5, 0.999);
    g.rAng = asin(sa);
    let lc: vec2f = vec2f(dot(g.L, T), dot(g.L, B));
    let cc: f32 = max(dot(g.L, N), 0.0); let r: f32 = length(lc);
    let er: vec2f = select(vec2f(1.0, 0.0), lc / r, r > 1e-5); let ep: vec2f = vec2f(-er.y, er.x);
    let ar: f32 = max(sa * cc, 1e-5); let ap: f32 = sa;
    g.A = PI * ar * ap;
    g.S = 0.5 * ar * ar * outer2(er, er) + 0.5 * ap * ap * outer2(ep, ep);
    g.C = lc;
    if (cc <= 0.0) { g.A = 0.0; }
  } else if (g.kind == 2) {
    let P0: vec3f = uni.uLightPos[s]; let U: vec3f = uni.uLightU[s]; let W: vec3f = uni.uLightW[s];
    g.c[0] = P0 + U + W; g.c[1] = P0 + U - W; g.c[2] = P0 - U - W; g.c[3] = P0 - U + W;
    var Q: array<vec3f, 5>; var nQ: i32 = 0;
    for (var k: i32 = 0; k < 5; k++) { Q[k] = vec3f(0.0); }
    for (var k: i32 = 0; k < 4; k++) {
      let a: vec3f = g.c[k] - X; let b: vec3f = g.c[(k + 1) & 3] - X;
      let da: f32 = dot(N, a) - 1e-4 * length(a); let db: f32 = dot(N, b) - 1e-4 * length(b);
      if (da >= 0.0) { Q[nQ] = a; nQ++; }
      if ((da >= 0.0) != (db >= 0.0)) { Q[nQ] = a + (b - a) * (da / (da - db)); nQ++; }
    }
    g.nP = nQ; g.rAng = 0.0;
    if (nQ < 3) { g.A = 0.0; return g; }
    for (var k: i32 = 0; k < 5; k++) {
      if (k >= nQ) { break; }
      let u: vec3f = Q[k] * inverseSqrt(max(dot(Q[k], Q[k]), 1e-30));
      g.P[k] = vec2f(dot(u, T), dot(u, B));
    }
    let o: vec2f = g.P[0]; var A2: f32 = 0.0; var Ixx: f32 = 0.0; var Iyy: f32 = 0.0; var Ixy: f32 = 0.0; var Cn: vec2f = vec2f(0.0);
    for (var k: i32 = 1; k < 4; k++) {
      if (k + 1 >= nQ) { break; }
      let a: vec2f = g.P[k] - o; let b: vec2f = g.P[k + 1] - o; let cr: f32 = a.x * b.y - b.x * a.y;
      A2 += cr; Cn += (a + b) * cr;
      Ixx += (a.x * a.x + a.x * b.x + b.x * b.x) * cr;
      Iyy += (a.y * a.y + a.y * b.y + b.y * b.y) * cr;
      Ixy += (a.x * b.y + 2.0 * a.x * a.y + 2.0 * b.x * b.y + b.x * a.y) * cr;
    }
    let ln: vec3f = cross(g.c[1] - g.c[0], g.c[3] - g.c[0]);
    var F: vec3f = vec3f(0.0);
    for (var k: i32 = 0; k < 5; k++) {
      if (k >= nQ) { break; }
      let a: vec3f = Q[k]; let b: vec3f = Q[select(0, k + 1, k + 1 < nQ)];
      F += ltcEdgeVFF(a * inverseSqrt(max(dot(a, a), 1e-30)), b * inverseSqrt(max(dot(b, b), 1e-30)));
    }
    g.A = select(PI * max(-dot(F, N), 0.0), 0.0, dot(ln, X - g.c[0]) < 0.0);
    if (g.A <= 0.0) { return g; }
    let wChord: f32 = select(smoothstep(0.25, 0.6, 0.5 * abs(A2) / g.A), 0.0, abs(A2) < 1e-9);
    if (wChord > 0.0) {
      let Cl: vec2f = Cn / (3.0 * A2);
      let E2: mat2x2f = mat2x2f(Ixx / 6.0, Ixy / 12.0, Ixy / 12.0, Iyy / 6.0) * (1.0 / A2);
      g.S = psd2(2.0 * (E2 - outer2(Cl, Cl)), 1e-8);
      g.C = o + Cl;
    }
    if (wChord < 1.0) {
      let Ld: vec3f = normalize(-F);
      let Cr: vec2f = vec2f(dot(Ld, T), dot(Ld, B));
      var Vs: mat2x2f = mat2Diag(0.0);
      for (var k: i32 = 0; k < 5; k++) { if (k >= nQ) { break; } let dv: vec2f = g.P[k] - Cr; Vs += outer2(dv, dv); }
      Vs *= 1.0 / f32(nQ);
      let va: f32 = Vs[0][0]; let vc: f32 = Vs[1][1]; let vb: f32 = Vs[0][1];
      let vm: f32 = 0.5 * (va + vc); let vd: f32 = 0.5 * (va - vc); let vr: f32 = sqrt(vd * vd + vb * vb);
      let e1: vec2f = select(normalize(select(vec2f(vb, vr - vd), vec2f(vd + vr, vb), vd >= 0.0)), vec2f(1.0, 0.0), vr <= 1e-12);
      let e2: vec2f = vec2f(-e1.y, e1.x);
      let s1: f32 = max(0.6666667 * (vm + vr), 1e-8); let s2: f32 = clamp(sq(g.A / TAU) / s1, 1e-8, s1);
      let Sr: mat2x2f = s1 * outer2(e1, e1) + s2 * outer2(e2, e2);
      g.S = (1.0 - wChord) * Sr + wChord * g.S;
      g.C = mix(Cr, g.C, wChord);
    }
    g.L = normalize(g.C.x * T + g.C.y * B + sqrt(max(1.0 - dot(g.C, g.C), 0.0)) * N);
    g.rAng = sqrt(g.A / (PI * max(dot(N, g.L), 0.05)));
  }
  return g;
}
fn keySn(X: vec3f, V: vec3f, N: vec3f) -> f32 {
  if (uni.uKeyLight < 0 || uni.uKeyLight >= MAX_LIGHTS) { return 2.0; }
  let dL: vec3f = uni.uLightPos[uni.uKeyLight] - X;
  let L: vec3f = dL * inverseSqrt(max(dot(dL, dL), 1e-20));
  return max(dot(N, L + V), 0.25);
}
`;

const RELIEF = /* wgsl */ `
const LATTICE_OPEN_MM: f32 = 2048.0;
struct Lattice {
  G: mat2x2f,
  Gi: mat2x2f,
  ku: vec2i,
  kv: vec2i,
  det: i32,
  wrap: bool,
}
fn latticeOf(E: mat2x2f, pitch: f32) -> Lattice {
  var L: Lattice;
  L.G = pitch * E; L.Gi = transpose(E) * (1.0 / pitch);
  L.ku = vec2i(0); L.kv = vec2i(0); L.det = 1; L.wrap = false;
  if (uni.uWrapMm.x <= 0.0 && uni.uWrapMm.y <= 0.0) { return L; }
  let P: vec2f = vec2f(select(LATTICE_OPEN_MM, uni.uWrapMm.x, uni.uWrapMm.x > 0.0), select(LATTICE_OPEN_MM, uni.uWrapMm.y, uni.uWrapMm.y > 0.0));
  let Et: mat2x2f = transpose(E);
  let ku: vec2f = round(Et * vec2f(P.x / pitch, 0.0)); let kv: vec2f = round(Et * vec2f(0.0, P.y / pitch));
  let iu: vec2i = vec2i(ku); let iv: vec2i = vec2i(kv);
  let det: i32 = iu.x * iv.y - iv.x * iu.y;
  if (det == 0) { return L; }
  let K: mat2x2f = mat2x2f(ku, kv);
  L.G = mat2x2f(P.x, 0.0, 0.0, P.y) * inverse2(K);
  L.Gi = K * mat2x2f(1.0 / P.x, 0.0, 0.0, 1.0 / P.y);
  L.ku = iu; L.kv = select(-iv, iv, det > 0); L.det = select(-det, det, det > 0); L.wrap = true;
  return L;
}
// One division: select() would run both.
fn floorDivPos(a: i32, b: i32) -> i32 { return (a - select(0, b - 1, a < 0)) / b; }
fn latticeCell(L: Lattice, k: vec2i) -> vec2i {
  if (!L.wrap) { return k; }
  let zx: i32 = floorDivPos(L.kv.y * k.x - L.kv.x * k.y, L.det);
  let zy: i32 = floorDivPos(L.ku.x * k.y - L.ku.y * k.x, L.det);
  return k - zx * L.ku - zy * L.kv;
}
fn wrapDelta(d_in: vec2f) -> vec2f {
  var d = d_in;
  if (uni.uWrapMm.x > 0.0) { d.x -= uni.uWrapMm.x * round(d.x / uni.uWrapMm.x); }
  if (uni.uWrapMm.y > 0.0) { d.y -= uni.uWrapMm.y * round(d.y / uni.uWrapMm.y); }
  return d;
}
fn wrapFreq(f_in: vec2f) -> vec2f {
  var f = f_in;
  if (uni.uWrapMm.x > 0.0) { f.x = round(f.x * uni.uWrapMm.x) / uni.uWrapMm.x; }
  if (uni.uWrapMm.y > 0.0) { f.y = round(f.y * uni.uWrapMm.y) / uni.uWrapMm.y; }
  return f;
}
struct Footprint {
  S: mat2x2f,
  area: f32,
  sMaj: f32,
  sMin: f32,
  eMaj: vec2f,
}
const FOOTPRINT_KA: f32 = 16.0;
fn footprintOf(p: vec2f) -> Footprint {
  let dx: vec2f = dpdx(p); let dy: vec2f = -dpdy(p);
  var F: Footprint;
  let S: mat2x2f = 0.15915494 * (outer2(dx, dx) + outer2(dy, dy));
  F.area = abs(dx.x * dy.y - dx.y * dy.x);
  let a: f32 = S[0][0]; let b: f32 = S[0][1]; let c: f32 = S[1][1];
  let m: f32 = 0.5 * (a + c); let r: f32 = sqrt(max(m * m - (a * c - b * b), 0.0));
  let l1: f32 = m + r; let l2: f32 = max(m - r, l1 / (FOOTPRINT_KA * FOOTPRINT_KA));
  F.eMaj = select((select(vec2f(0.0, 1.0), vec2f(1.0, 0.0), a >= c)), normalize(vec2f(l1 - c, b)), abs(b) > 1e-20);
  let eMin: vec2f = vec2f(-F.eMaj.y, F.eMaj.x);
  F.S = l1 * outer2(F.eMaj, F.eMaj) + l2 * outer2(eMin, eMin);
  F.sMaj = sqrt(l1); F.sMin = sqrt(l2);
  return F;
}
fn sigmaAlong(F: Footprint, n: vec2f) -> f32 { return sqrt(max(dot(n, F.S * n), 1e-14)); }
fn bowSlope(p: vec2f) -> vec2f {
  let c: vec2f = p - 0.5 * uni.uCardSizeMm;
  return select(vec2f(8.0 * uni.uBowMm * c.x / (uni.uCardSizeMm.x * uni.uCardSizeMm.x), 0.0), vec2f(0.0, 8.0 * uni.uBowMm * c.y / (uni.uCardSizeMm.y * uni.uCardSizeMm.y)), uni.uBowAxis == 1);
}
fn wavesSlope(range: vec2i, p: vec2f, F: Footprint, slope: ptr<function, vec2f>, sig: ptr<function, mat2x2f>) {
  (*slope) = vec2f(0.0); (*sig) = mat2Diag(0.0);
  let n: i32 = min(range.y, 32 - clamp(range.x, 0, 32));
  for (var k: i32 = 0; k < 32; k++) {
    if (k >= n) { break; }
    let w: vec4f = uni.uWave[range.x + k];
    let G: f32 = exp(-19.7392088 * dot(w.xy, F.S * w.xy));
    let gA: vec2f = TAU * w.z * w.xy;
    let ph: f32 = fract(dot(w.xy, p) + w.w);
    (*slope) += G * gA * cos(TAU * ph);
    (*sig) += 0.5 * (1.0 - G * G) * outer2(gA, gA);
  }
}
fn bumpSlope(p: vec2f, F: Footprint, s: ptr<function, vec2f>, Sg: ptr<function, mat2x2f>) {
  (*s) = vec2f(0.0); (*Sg) = mat2Diag(0.0);
  if (uni.uBumpMode == 0) { return; }
  let uv: vec2f = p * uni.uBumpScale;
  let gMaj: vec2f = (2.50662827 * F.sMaj) * F.eMaj * uni.uBumpScale;
  let gMin: vec2f = (2.50662827 * F.sMin) * vec2f(-F.eMaj.y, F.eMaj.x) * uni.uBumpScale;
  let m: vec4f = textureSampleGrad(uBumpMom, uBumpMomSampler, upUv(uv), upGrad(gMaj), upGrad(gMin));
  let mxy: f32 = textureSampleGrad(uBumpCross, uBumpCrossSampler, upUv(uv), upGrad(gMaj), upGrad(gMin)).r;
  let vxx: f32 = max(m.z - m.x * m.x, 0.0); let vyy: f32 = max(m.w - m.y * m.y, 0.0);
  let c: f32 = sqrt(vxx * vyy); let vxy: f32 = clamp(mxy - m.x * m.y, -c, c);
  (*s) = uni.uBumpK * m.xy;
  let kxy: f32 = uni.uBumpK.x * uni.uBumpK.y;
  (*Sg) = mat2x2f(vxx * uni.uBumpK.x * uni.uBumpK.x, vxy * kxy, vxy * kxy, vyy * uni.uBumpK.y * uni.uBumpK.y);
}
fn frameFromSlope(T: vec3f, B: vec3f, N: vec3f, s: vec2f) -> mat3x3f {
  let n: vec3f = normalize(N - s.x * T - s.y * B); let t: vec3f = normalize(T - n * dot(T, n));
  return mat3x3f(t, cross(n, t), n);
}
`;

const COAT = (f: HoloFlags) => /* wgsl */ `
fn D_GGX(NoH: f32, a: f32) -> f32 {
  let a2: f32 = a * a; let d: f32 = NoH * NoH * (a2 - 1.0) + 1.0;
  return a2 / (PI * max(d * d, 1e-20));
}
fn V_SmithGGXCorrelated(NoL: f32, NoV: f32, a: f32) -> f32 {
  let a2: f32 = a * a;
  let gv: f32 = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2); let gL: f32 = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
  return 0.5 / max(gv + gL, 1e-6);
}
fn coatDirect(g: GLight, X: vec3f, V: vec3f, Nc: vec3f, alpha: f32, gloss: f32, sig2: f32) -> vec3f {
  if (g.A <= 0.0) { return vec3f(0.0); }
  var a: f32 = sqrt(max(alpha * alpha + sig2, 1e-6));
${
    f.rectLtc
        ? /* wgsl */ `
  if (g.kind == 2) { return gloss * g.rad * g.rgb * ltcGGX(Nc, V, X, a, 0.04, g.c); }
`
        : ""
}
  let ci: f32 = dot(Nc, g.L); let co: f32 = dot(Nc, V);
  if (ci <= 0.0 || co <= 0.0) { return vec3f(0.0); }
  let H: vec3f = normalize(g.L + V);
  a = sqrt(a * a + 0.25 * g.rAng * g.rAng);
  return gloss * g.rad * g.A * g.rgb * D_GGX(max(dot(Nc, H), 0.0), a) * V_SmithGGXCorrelated(ci, co, a)
       * fresnelDiel(dot(H, g.L), 1.5);
}
fn coatT(Nc: vec3f, L: vec3f, V: vec3f) -> f32 {
  return (1.0 - fresnelDiel(max(dot(Nc, L), 0.0), 1.5)) * (1.0 - fresnelDiel(max(dot(Nc, V), 0.0), 1.5));
}
`;

const WEAR = (f: HoloFlags) => /* wgsl */ `
struct Wear {
  alphaAdd: f32,
  gloss: f32,
  mottle: f32,
  dust: f32,
}
const WEAR_SEED: u32 = 11u;
fn wearSmudge(p: vec2f) -> f32 {
  var m: f32 = 0.0;
  for (var k: i32 = 0; k < 3; k++) {
    let a: vec3f = rnd3(vec2i(k, 0), WEAR_SEED ^ 0x53D6E000u);
    let b: vec3f = rnd3(vec2i(k, 1), WEAR_SEED ^ 0x53D6E000u);
    let c: vec2f = vec2f(6.0, 8.0) + a.xy * (uni.uCardSizeMm - vec2f(12.0, 16.0));
    let s: vec2f = 0.5 * mix(vec2f(6.0), vec2f(14.0), b.xy);
    let e: vec2f = vec2f(cos(PI * b.z), sin(PI * b.z));
    let d: vec2f = wrapDelta(p - c);
    let u: vec2f = vec2f(dot(d, e), dot(d, vec2f(-e.y, e.x))) / s;
    m = max(m, exp(-0.5 * dot(u, u)));
  }
  return m;
}
fn wearMottle(p: vec2f, F: Footprint) -> f32 {
  var M: f32 = 0.0;
  for (var k: i32 = 0; k < 3; k++) {
    let a: vec3f = rnd3(vec2i(k, 2), WEAR_SEED ^ 0x0A77E000u);
    let lam: f32 = 5.0 * exp2(2.0 * a.x);
    let f: vec2f = wrapFreq(vec2f(cos(PI * a.y), sin(PI * a.y)) / lam);
    let G: f32 = exp(-19.7392088 * dot(f, F.S * f));
    M += G * sin(TAU * fract(dot(f, p) + a.z));
  }
  return M / 3.0;
}
fn wearDust(p: vec2f, F: Footprint) -> f32 {
  let CELL: f32 = 5.0;
  let La: Lattice = latticeOf(mat2Diag(1.0), CELL);
  let cell: vec2i = vec2i(floor(La.Gi * p)); let hc: vec2i = latticeCell(La, cell);
  let h: vec3f = rnd3(hc, WEAR_SEED ^ 0xD0570000u);
  if (h.z >= 0.3 * uni.uWear) { return 0.0; }
  let h2: vec3f = rnd3(hc, WEAR_SEED ^ 0xD0571000u);
  let c: vec2f = La.G * (vec2f(cell) + 0.15 + 0.7 * h.xy);
  let r: f32 = mix(0.015, 0.050, h2.x);
  let S: mat2x2f = F.S + mat2Diag(0.25 * r * r);
  let det: f32 = max(determinant(S), 1e-20);
  let d: vec2f = p - c;
  let e: f32 = dot(d, inverse2(S) * d);
  return min(PI * r * r * exp(-0.5 * e) / (TAU * sqrt(det)), 1.0);
}
fn wearAt(p: vec2f, F: Footprint) -> Wear {
  var w: Wear;
  w.alphaAdd = 0.0; w.gloss = 1.0; w.mottle = 1.0; w.dust = 0.0;
  if (uni.uWear <= 0.0) { return w; }
  let m: f32 = wearSmudge(p);
  w.alphaAdd = 0.12 * uni.uWear * m;
  w.gloss = 1.0 - 0.15 * uni.uWear * m;
  w.mottle = 1.0 + 0.35 * uni.uWear * wearMottle(p, F);
  w.dust = wearDust(p, F);
  return w;
}
fn scratchLobe(g: GLight, V: vec3f, fC: mat3x3f, p: vec2f, F: Footprint, ScCard: mat2x2f) -> vec3f {
  if (uni.uWear <= 0.0 || g.kind != 1 || g.A <= 0.0) { return vec3f(0.0); }
  let Nc: vec3f = fC[2]; let Hs: vec3f = g.L + V;
  let sn: f32 = dot(Hs, Nc);
  if (sn <= 0.0 || dot(Nc, g.L) <= 0.0 || dot(Nc, V) <= 0.0) { return vec3f(0.0); }
  let Fr: f32 = fresnelDiel(dot(normalize(Hs), g.L), 1.5);
  let CELL: f32 = 2.0; let TAN_TS: f32 = 0.57735027;
  let halfW: f32 = sn * TAN_TS; let edge: f32 = 0.05 * sn;
  let base2: f32 = sq(sn * 0.02) + 0.5 * (g.S[0][0] + g.S[1][1]);
  let La: Lattice = latticeOf(mat2Diag(1.0), CELL);
  let cf: vec2f = La.Gi * p;
${
    f.wearCells >= 3
        ? /* wgsl */ `
  const NC: i32 = 3; let c0: vec2i = vec2i(floor(cf)) - 1;
`
        : /* wgsl */ `
  const NC: i32 = 2; let c0: vec2i = vec2i(floor(cf - 0.5));
`
}
  var acc: f32 = 0.0;
  for (var j: i32 = 0; j < NC; j++) { for (var i: i32 = 0; i < NC; i++) {
    let cell: vec2i = c0 + vec2i(i, j); let hc: vec2i = latticeCell(La, cell);
    for (var k: i32 = 0; k < 2; k++) {
      let h: vec3f = rnd3(hc, WEAR_SEED ^ (0x5C7A0000u + u32(k)));
      if (h.z >= 0.6 * uni.uWear) { continue; }
      let h2: vec3f = rnd3(hc, WEAR_SEED ^ (0x5C7B0000u + u32(k)));
      let c: vec2f = La.G * (vec2f(cell) + h.xy);
      let dir: vec2f = vec2f(cos(PI * h2.x), sin(PI * h2.x)); let nrm: vec2f = vec2f(-dir.y, dir.x);
      let hl: f32 = mix(0.2, 1.0, h2.y) * CELL;
      let ws: f32 = mix(0.002, 0.004, h2.z);
      let d: vec2f = p - c;
      let along: f32 = dot(d, dir); let across: f32 = dot(d, nrm);
      let sPerp: f32 = max(sigmaAlong(F, nrm), ws); let sPar: f32 = sigmaAlong(F, dir);
      let lenW: f32 = gaussCdf((hl - along) / sPar) - gaussCdf((-hl - along) / sPar);
      let cov: f32 = ws * gauss1(across, sPerp) * lenW;
      if (cov < 1e-8) { continue; }
      let t3: vec3f = normalize(dir.x * fC[0] + dir.y * fC[1]);
      let n3: vec3f = cross(Nc, t3);
      let qPar: f32 = dot(Hs, t3); let qPerp: f32 = dot(Hs, n3);
      let sPar2: f32 = base2 + dot(dir, ScCard * dir);
      let win: f32 = 1.0 - smoothstep(halfW - edge, halfW + edge, abs(qPerp));
      acc += cov * gauss1(qPar, sqrt(sPar2)) * win;
    }
  } }
  return g.rad * g.A * Fr * acc / (2.0 * halfW) * g.rgb;
}
fn dustRadiance(E: vec3f, V: vec3f, Nc: vec3f) -> vec3f {
  let co: f32 = clamp(dot(Nc, V), 0.0, 1.0);
  return (0.4 / PI) * E * (1.0 + 3.0 * sq(1.0 - co));
}
`;

const GRATING = (f: HoloFlags) => /* wgsl */ `struct Elem {
  n: vec3f,
  g: vec3f,
  invD: f32,
  hNm: f32,
  nc: f32,
  sigS: f32,
  tauF: f32,
  fanQ: f32,
  sigTheta: f32,
  sigFrel: f32,
  iso2: f32,
  w: f32,
  fam: f32,
}
fn etaOrdFor(light: i32, fam: f32) -> vec4f {
  let li: i32 = clamp(light, 0, MAX_LIGHTS - 1);
  let fc: f32 = clamp(fam, 0.0, 2.0);
  let f0: i32 = i32(floor(fc)); let f1: i32 = min(f0 + 1, 2);
  return mix(uni.uEtaOrd[3 * li + f0], uni.uEtaOrd[3 * li + f1], fc - f32(f0));
}
fn orderEff(m: i32, lam: f32, hNm: f32, nc: f32, ciIn: f32, coIn: f32) -> f32 {
  let x: f32 = min(PI * nc * hNm * (ciIn + coIn) / max(lam, 1.0), 5.5);
  let j: f32 = besselJ(abs(m), x);
  return j * j;
}
// Unrolled by hand: WebGPU compilers keep loops (a guard per loop), and this one runs per order and wavelength.
fn besselJPair(m: i32, x: f32) -> vec2f {
  let h: f32 = 0.5 * x; var t: f32 = 1.0;
${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `  if (${i} < m) { t *= h / ${i}.0; }`).join("\n")}
  var jm1: f32 = 0.0; var jm: f32 = 0.0; let h2: f32 = h * h; let fm: f32 = f32(m);
${[0, 1, 2, 3, 4, 5, 6, 7].map((k) => `  jm1 += t; jm += t * h / (${k}.0 + fm); t *= -h2 / ((${k}.0 + 1.0) * (${k}.0 + fm));`).join("\n")}
  return vec2f(jm, jm1);
}
fn orderEffD(m: i32, lam: f32, hNm: f32, nc: f32, ciIn: f32, coIn: f32, dlnEta: ptr<function, f32>) -> f32 {
  let l: f32 = max(lam, 1.0); let xr: f32 = PI * nc * hNm * (ciIn + coIn) / l; let x: f32 = min(xr, 5.5);
  let j: vec2f = besselJPair(max(m, 1), x);
  (*dlnEta) = select(0.0, 2.0 * (f32(m) - x * j.y / j.x) / l, (xr < 5.5 && abs(j.x) > 1e-3));
  return j.x * j.x;
}
fn etaSlope(e: vec4f, lam: f32) -> f32 {
  let x: f32 = (lam - 430.0) / 80.0;
  if (x <= 0.0 || x >= 3.0) { return 0.0; }
  return select(select((e.w - e.z) / 80.0, (e.z - e.y) / 80.0, x < 2.0), (e.y - e.x) / 80.0, x < 1.0);
}
fn lobeColour(m: i32, lam: f32, sigL: f32, hNm: f32, nc: f32, ciIn: f32, coIn: f32, eta: vec4f, spd: i32) -> vec3f {
  var dEta: f32; let eff: f32 = orderEffD(m, lam, hNm, nc, ciIn, coIn,&dEta);
  let en: f32 = etaAt(eta, lam);
  let a: f32 = dEta + etaSlope(eta, lam) / max(en, 1e-6);
  let sh: f32 = clamp(a * sigL * sigL, -0.5 * sigL, 0.5 * sigL);
  return eff * en * exp(0.5 * sq(sh / sigL)) * cmfConv(lam + sh, sigL, spd);
}
fn mirrorF1(hNm: f32, nc: f32, ciIn: f32, coIn: f32, etaM: vec4f) -> vec4f {
  var f: vec4f;
  for (var k: i32 = 0; k < 4; k++) {
    let j0: f32 = besselJ(0, min(PI * nc * hNm * (ciIn + coIn) / SPEC_NODES[k], 5.5));
    f[k] = etaM[k] * j0 * j0;
  }
  return f;
}
fn elemOrders(g: GLight, Lp: vec3f, Vp: vec3f, e: Elem, ScCard: mat2x2f, T: vec3f, B: vec3f, Tc: f32, eta: vec4f) -> vec3f {
  let ciIn: f32 = dot(e.n, Lp); let coIn: f32 = dot(e.n, Vp);
  if (ciIn <= 0.0 || coIn <= 0.0 || e.w <= 0.0 || g.A <= 0.0) { return vec3f(0.0); }
  let t: vec3f = cross(e.n, e.g);
  let H: vec3f = e.nc * (Lp + Vp);
  let qg: f32 = dot(H, e.g); let qt: f32 = dot(H, t); let sn: f32 = dot(H, e.n);
  let R: mat2x2f = mat2x2f(dot(T, e.g), dot(T, t), dot(B, e.g), dot(B, t));
  let Sx: mat2x2f = R * (ScCard + g.S) * transpose(R);
  let rho: f32 = length(vec2f(qg, qt));
  let iso2: f32 = sq(sn * e.sigS) + sq(sn * e.tauF) + e.iso2;
  let sgg: f32 = max(Sx[0][0] + iso2 + sq(rho * e.sigFrel), 1e-10);
  let stt0: f32 = Sx[1][1] + iso2 + sq(rho * e.sigTheta);
  let sgt: f32 = Sx[0][1];
  let d: f32 = 1.0 / max(e.invD, 1e-6);
  var acc: vec3f = vec3f(0.0);
  for (var m: i32 = 1; m <= MAX_ORDER; m++) {
    if (m > uni.uMaxOrder) { break; }
    let stt: f32 = max(stt0 + f32(m) * sq(e.fanQ), 1e-10);
    let qgc: f32 = qg - (sgt / stt) * qt;
    let sgc: f32 = sqrt(max(sgg - sgt * sgt / stt, 1e-10));
    let lam: f32 = d * abs(qgc) / f32(m); let sigL: f32 = clamp(d * sgc / f32(m), 0.5, 512.0);
    if (lam + 3.0 * sigL < 360.0 || lam - 3.0 * sigL > 830.0) { continue; }
    let n1: f32 = exp(-0.5 * qt * qt / stt) * inverseSqrt(TAU * stt);
    acc += n1 * (d / f32(m)) * lobeColour(m, lam, sigL, e.hNm, e.nc, ciIn, coIn, eta, g.spd);
  }
  return g.rad * g.A * Tc * e.w * acc;
}
fn elemMirror(g: GLight, Lp: vec3f, Vp: vec3f, e: Elem, ScCard: mat2x2f, T: vec3f, B: vec3f, Tc: f32, mirRgb: vec3f) -> vec3f {
  let ciIn: f32 = dot(e.n, Lp); let coIn: f32 = dot(e.n, Vp);
  if (ciIn <= 0.0 || coIn <= 0.0 || g.A <= 0.0) { return vec3f(0.0); }
  let t: vec3f = cross(e.n, e.g); let H: vec3f = e.nc * (Lp + Vp);
  let q: vec2f = vec2f(dot(H, e.g), dot(H, t));
  let sn: f32 = dot(H, e.n);
  let R: mat2x2f = mat2x2f(dot(T, e.g), dot(T, t), dot(B, e.g), dot(B, t));
  let S: mat2x2f = psd2(R * (ScCard + g.S) * transpose(R) + mat2Diag(sq(sn * e.sigS) + sq(sn * e.tauF) + e.iso2), 1e-10);
  let det: f32 = max(S[0][0] * S[1][1] - S[0][1] * S[0][1], 1e-14);
  let e0: f32 = max((S[1][1] * q.x * q.x - 2.0 * S[0][1] * q.x * q.y + S[0][0] * q.y * q.y) / det, 0.0);
  return g.rad * g.A * Tc * exp(-0.5 * e0) / (TAU * sqrt(det)) * mirRgb;
}
${
    f.rectLtc
        ? /* wgsl */ `
fn elemMirrorRect(g: GLight, X: vec3f, V: vec3f, e: Elem, ScCard: mat2x2f, Tf: vec3f, Bf: vec3f, Nf: vec3f, kTilt: f32, Tc: f32, mirRgb: vec3f) -> vec3f {
  if (g.A <= 0.0) { return vec3f(0.0); }
  let s: vec2f = -vec2f(dot(e.n, Tf), dot(e.n, Bf)) / max(dot(e.n, Nf), 1e-3);
  let nEq: vec3f = normalize(Nf - kTilt * (s.x * Tf + s.y * Bf));
  let co: f32 = max(dot(nEq, V), 1e-3); let coIn: f32 = cosInside(co, e.nc);
  let sp: f32 = e.nc * 2.0 * coIn;
  let sq2: f32 = sq(sp * e.sigS) + sq(sp * e.tauF) + e.iso2 + 0.5 * (ScCard[0][0] + ScCard[1][1]);
  let a0: f32 = clamp(0.70710678 * sqrt(sq2) / co, 0.002, 1.0);
  return g.rad * Tc * mirRgb * ltcGGX(nEq, V, X, a0, 1.0, g.c);
}
`
        : ""
}
${
    f.rectExact
        ? /* wgsl */ `
fn elemOrdersRect(g: GLight, V: vec3f, e: Elem, ScCard: mat2x2f, T: vec3f, B: vec3f, Tc: f32, eta: vec4f) -> vec3f {
  let co: f32 = dot(e.n, V);
  if (co <= 0.0 || e.w <= 0.0 || g.nP < 3 || g.A <= 0.0) { return vec3f(0.0); }
  let t: vec3f = cross(e.n, e.g);
  let R: mat2x2f = mat2x2f(dot(T, e.g), dot(T, t), dot(B, e.g), dot(B, t));
  let v: vec2f = vec2f(dot(V, e.g), dot(V, t)); let cen: vec2f = R * g.C;
  var P: array<vec2f, 5>; var lo2: vec2f = vec2f(1e9); var hi2: vec2f = vec2f(-1e9); var area2: f32 = 0.0;
  for (var k: i32 = 0; k < 5; k++) { P[k] = vec2f(0.0); }
  for (var k: i32 = 0; k < 5; k++) { if (k >= g.nP) { break; } P[k] = R * g.P[k]; lo2 = min(lo2, P[k]); hi2 = max(hi2, P[k]); }
  for (var k: i32 = 0; k < 5; k++) { if (k >= g.nP) { break; } let a: vec2f = P[k]; let b: vec2f = P[select(0, k + 1, k + 1 < g.nP)]; area2 += a.x * b.y - b.x * a.y; }
  let orient: f32 = select(-1.0, 1.0, area2 >= 0.0);
  let wChord: f32 = smoothstep(0.25, 0.6, 0.5 * abs(area2) / g.A);
  var acc: vec3f = vec3f(0.0);
  if (wChord > 0.0) {
    let ciIn: f32 = cosInside(max(dot(e.n, g.L), 1e-3), e.nc); let coIn: f32 = cosInside(co, e.nc);
    let Sx: mat2x2f = R * ScCard * transpose(R);
    let rho: f32 = length(v + cen);
    let iso2: f32 = sq(e.nc * (ciIn + coIn) * e.sigS) + e.iso2;
    let sg: f32 = sqrt(max(Sx[0][0] + iso2 + sq(rho * e.sigFrel), 0.0));
    let st0: f32 = Sx[1][1] + iso2 + sq(rho * e.sigTheta);
    let t0: f32 = -v.y; let d: f32 = 1.0 / max(e.invD, 1e-6);
    for (var m: i32 = 1; m <= MAX_ORDER; m++) {
      if (m > uni.uMaxOrder) { break; }
      let st: f32 = sqrt(max(st0 + f32(m) * sq(e.fanQ), 1e-8)); let sigL: f32 = clamp(d * sg / f32(m), 0.5, 512.0);
      for (var s: i32 = -1; s <= 1; s += 2) {
        let k: f32 = f32(s * m) * e.invD;
        let la: f32 = (lo2.x + v.x) / k; let lb: f32 = (hi2.x + v.x) / k;
        if (max(la, lb) < CMF_L0 || min(la, lb) > CMF_L0 + CMF_SPAN) { continue; }
        let lc: f32 = clamp((cen.x + v.x) / k, 380.0, 780.0);
        var sum: vec3f = vec3f(0.0);
        for (var j: i32 = 0; j < 5; j++) {
          if (j >= g.nP) { break; }
          let a: vec2f = P[j]; let b: vec2f = P[select(0, j + 1, j + 1 < g.nP)];
          let dt: f32 = b.y - a.y;
          if (abs(dt) < 1e-7) { continue; }
          let ua: f32 = (min(a.y, b.y) - t0) / st; let ub: f32 = (max(a.y, b.y) - t0) / st;
          let Pe: f32 = gaussCdf(ub) - gaussCdf(ua);
          if (Pe < 1e-6) { continue; }
          let pa: f32 = gaussPdf(ua); let pb: f32 = gaussPdf(ub);
          let mu: f32 = st * (pa - pb) / Pe;
          let var_: f32 = st * st * max(1.0 + (ua * pa - ub * pb) / Pe - sq((pa - pb) / Pe), 0.0);
          let dgdt: f32 = (b.x - a.x) / dt;
          let lam: f32 = (a.x + (t0 + mu - a.y) * dgdt + v.x) / k;
          let sc: f32 = clamp(sqrt(sigL * sigL + sq(dgdt / k) * var_), 0.5, 512.0);
          sum += orient * sign(dt) * f32(s) * Pe * cmfCumExt(lam, sc, g.spd);
        }
        acc += orderEff(m, lc, e.hNm, e.nc, ciIn, coIn) * etaAt(eta, lc) * sum;
      }
    }
    acc *= g.rad * Tc * e.w;
  }
  if (wChord < 1.0) {
    let Lp: vec3f = refractIn(g.L, e.n, e.nc); let Vp: vec3f = refractIn(V, e.n, e.nc);
    acc = mix(elemOrders(g, Lp, Vp, e, ScCard, T, B, Tc, eta), acc, wChord);
  }
  return acc;
}
`
        : ""
}
fn ringKernel(g: GLight, Lp: vec3f, Vp: vec3f, N: vec3f, T: vec3f, B: vec3f, invDm: f32, sigFrel: f32, sigQ: f32, hNm: f32, nc: f32, tiltRMS: f32, Tc: f32, eta: vec4f) -> vec3f {
  let ciIn: f32 = dot(N, Lp); let coIn: f32 = dot(N, Vp); if (ciIn <= 0.0 || coIn <= 0.0 || g.A <= 0.0) { return vec3f(0.0); }
  let H: vec3f = nc * (Lp + Vp); let q: vec2f = vec2f(dot(H, T), dot(H, B));
  let sT: f32 = dot(H, N) * tiltRMS;
  let rho: f32 = max(sqrt(dot(q, q) + 2.0 * sT * sT), 1e-4);
  let sr: f32 = sqrt(sigQ * sigQ + sT * sT + 0.5 * (g.S[0][0] + g.S[1][1]) + sq(rho * sigFrel));
  let d: f32 = 1.0 / max(invDm, 1e-6);
  var acc: vec3f = vec3f(0.0);
  for (var k: i32 = 1; k <= MAX_ORDER; k++) {
    if (k > uni.uMaxOrder) { break; }
    let lam: f32 = d * rho / f32(k); let sigL: f32 = clamp(d * sr / f32(k), 0.5, 512.0);
    if (lam + 3.0 * sigL < 360.0 || lam - 3.0 * sigL > 830.0) { continue; }
    acc += (d / (PI * f32(k) * rho)) * lobeColour(k, lam, sigL, hNm, nc, ciIn, coIn, eta, g.spd);
  }
  return g.rad * g.A * Tc * acc;
}
fn mirrorMeanField(g: GLight, Lp: vec3f, Vp: vec3f, N: vec3f, T: vec3f, B: vec3f, nc: f32, sigQ: f32, tiltRMS: f32, Tc: f32, mirRgb: vec3f) -> vec3f {
  if (g.A <= 0.0) { return vec3f(0.0); }
  let H: vec3f = nc * (Lp + Vp); let q: vec2f = vec2f(dot(H, T), dot(H, B));
  let s2: f32 = max(sigQ * sigQ + sq(dot(H, N) * tiltRMS) + 0.5 * (g.S[0][0] + g.S[1][1]), 1e-10);
  return g.rad * g.A * Tc * exp(-0.5 * dot(q, q) / s2) / (TAU * s2) * mirRgb;
}
`;

const IBL = (f: HoloFlags) => /* wgsl */ `    
${
    f.nb > 0
        ? /* wgsl */ `

`
        : ""
}
// uEnv is an octahedral atlas of ENV_LEVELS prefiltered tiles stacked vertically; the level blends the two nearest
// tiles, like a trilinear lookup of the PMREM mips.
fn envOctLod(d: vec3f, lod: f32) -> vec3f {
  let N = f32(ENV_LEVELS);
  let uv = clamp(octEncode(d), vec2f(0.5 / ENV_SIZE), vec2f(1.0 - 0.5 / ENV_SIZE));
  let l = clamp(lod, 0.0, N - 1.0);
  let l0 = floor(l);
  let l1 = min(l0 + 1.0, N - 1.0);
  let a = textureSampleLevel(uEnv, uEnvSampler, upUv(vec2f(uv.x, (l0 + uv.y) / N)), 0.0).rgb;
  let b = textureSampleLevel(uEnv, uEnvSampler, upUv(vec2f(uv.x, (l1 + uv.y) / N)), 0.0).rgb;
  return mix(a, b, l - l0);
}
fn envRadiance(dirW: vec3f, r_in: f32) -> vec3f {
  var r = r_in;
  if (uni.uEnvUniform == 1) { return vec3f(1.0); }
  r = clamp(r, 0.045, 1.0);
  return envOctLod(uni.uEnvRot * dirW, uni.uEnvMaxLod * r * (2.0 - r)) * uni.uEnvIntensity;
}
fn envIrradiance(N: vec3f) -> vec3f { return PI * envRadiance(N, 1.0); }
fn sigmaToRough(sigDir: f32) -> f32 { return sqrt(max(sigDir, 0.0) * 0.70710678); }
fn dfgApprox(NoV: f32, rough: f32) -> vec2f {
  let c0: vec4f = vec4f(-1.0, -0.0275, -0.572, 0.022);
  let c1: vec4f = vec4f(1.0, 0.0425, 1.04, -0.04);
  let r: vec4f = rough * c0 + c1;
  let a004: f32 = min(r.x * r.x, exp2(-9.28 * saturate(NoV))) * r.x + r.y;
  return vec2f(-1.04, 1.04) * a004 + r.zw;
}
fn coatEnv(V: vec3f, Nc: vec3f, alpha: f32, gloss: f32) -> vec3f {
  let NoV: f32 = max(dot(Nc, V), 0.0); let rough: f32 = sqrt(clamp(alpha, 0.0, 1.0));
  let ab: vec2f = dfgApprox(NoV, rough);
  return gloss * envRadiance(reflect(-V, Nc), rough) * (0.04 * ab.x + ab.y);
}
fn envMirror(V: vec3f, Vp: vec3f, e: Elem, Nf: vec3f, ScCard: mat2x2f, mirRgbEnv: vec3f) -> vec3f {
  let co: f32 = dot(Nf, V); let coIn: f32 = dot(e.n, Vp);
  if (co <= 0.0 || coIn <= 0.0) { return vec3f(0.0); }
  let R: vec3f = refractOut(reflect(-Vp, e.n), Nf, e.nc);
  let cr: f32 = dot(R, Nf);
  if (cr <= 0.0) { return vec3f(0.0); }
  let sn: f32 = 2.0 * e.nc * coIn;
  let sig: f32 = sqrt(sq(sn * e.sigS) + sq(sn * e.tauF) + e.iso2 + 0.5 * (ScCard[0][0] + ScCard[1][1]));
  let sDir: f32 = sig / max(co, 0.05);
  let Tc: f32 = (1.0 - fresnelDiel(co, 1.5)) * (1.0 - fresnelDiel(cr, 1.5));
  return Tc * mirRgbEnv * envRadiance(R, sigmaToRough(sDir));
}
${
    f.nb > 0
        ? /* wgsl */ `
fn envDiffraction(V: vec3f, e: Elem, ScCard: mat2x2f, T: vec3f, B: vec3f) -> vec3f {
  let Nf: vec3f = normalize(cross(T, B));
  let co: f32 = dot(Nf, V);
  if (co <= 0.0 || e.w <= 0.0) { return vec3f(0.0); }
  let Vp: vec3f = refractIn(V, Nf, e.nc);
  let coIn: f32 = dot(e.n, Vp);
  if (coIn <= 0.0) { return vec3f(0.0); }
  let t: vec3f = cross(e.n, e.g);
  let To: f32 = 1.0 - fresnelDiel(co, 1.5);
  let vp: vec2f = e.nc * vec2f(dot(Vp, e.g), dot(Vp, t));
  let R: mat2x2f = mat2x2f(dot(T, e.g), dot(T, t), dot(B, e.g), dot(B, t));
  let Sx: mat2x2f = R * ScCard * transpose(R);
  var acc: vec3f = vec3f(0.0);
  for (var k: i32 = 1; k <= IBL_ORDERS; k++) { for (var s: i32 = -1; s <= 1; s += 2) { for (var j: i32 = 0; j < (NB + min(uni.uMaxOrder, 0)); j++) {
    let lam: f32 = uni.uBinLam[j / 4][j % 4];
    let lt: vec2f = (vec2f(f32(s * k) * lam * e.invD, 0.0) - vp) / e.nc;
    let r2: f32 = dot(lt, lt);
    if (r2 >= 1.0) { continue; }
    let ciIn: f32 = sqrt(1.0 - r2);
    let L: vec3f = refractOut(lt.x * e.g + lt.y * t + ciIn * e.n, Nf, e.nc);
    let ci: f32 = dot(L, Nf);
    if (ci <= 0.0) { continue; }
    let sn: f32 = e.nc * (ciIn + coIn);
    let base2: f32 = sq(sn * e.sigS) + sq(sn * e.tauF) + e.iso2;
    let rq: f32 = f32(k) * lam * e.invD;
    let sg: f32 = sqrt(base2 + Sx[0][0] + sq(rq * e.sigFrel));
    let st: f32 = sqrt(base2 + Sx[1][1] + sq(rq * e.sigTheta) + f32(k) * sq(e.fanQ));
    let sDir: f32 = max(sqrt(sg * st), 0.5 * f32(k) * uni.uBinWidth * e.invD) / sqrt(ci);
    let Le: vec3f = envRadiance(L, sigmaToRough(sDir));
    let Tc: f32 = (1.0 - fresnelDiel(ci, 1.5)) * To;
    acc += Tc * orderEff(k, lam, e.hNm, e.nc, ciIn, coIn) * etaAt(uni.uEtaEnv, lam) * (uni.uBinW[j] * Le);
  } } }
  return e.w * acc;
}
`
        : ""
}
`;

// The element as the print layer: bare foil under a translucent ink of the element's colour (W = 0).
// holospot composes R ≈ (1 − W)·T2·R_foil + W·onWhite. Here W = 0 everywhere (the output pass composites the
// element's pixels outside the foil) and T2 = mix(1, element colour, uInk). The foil's coverage comes from the
// element too (uMask: 0 its alpha, 1 its luma × alpha, 2 everywhere) and goes into the card target's alpha.
const PRINT = (f: HoloFlags) => /* wgsl */ `
struct Print { W: f32, T2: vec3f, onWhite: vec3f, silver: f32, }
fn printUvDerivs(p: vec2f) -> vec4f { return vec4f(0.0); }
fn printSrgbToLinear(c: vec3f) -> vec3f {
  return select(pow((c + 0.055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(0.04045));
}
// the element at a card uv (bottom-up)
fn printSrc(uv: vec2f) -> vec4f {
  return textureSampleLevel(uPrintSrc, uPrintSrcSampler, uni.srcRectUv.xy + upUv(uv) * uni.srcRectUv.zw, 0.0);
}
fn printLayer(pMm: vec2f, dUv: vec4f) -> Print {
  var pr: Print; pr.W = 0.0; pr.onWhite = vec3f(0.85); pr.silver = 0.0;
  let s = printSrc(pMm / uni.uCardSizeMm);
  let c = select(vec3f(1.0), printSrgbToLinear(clamp(s.rgb / s.a, vec3f(0.0), vec3f(1.0))), s.a > 1e-4);
  pr.T2 = mix(vec3f(1.0), c, uni.uInk);
  return pr;
}
fn printCoverage() -> f32 {
${
    f.clearPaper
        ? "  return holoPaperAlpha();"
        : /* wgsl */ `
  if (uni.uMask == 2) { return 1.0; }
  let s = printSrc(vHoloUv);
  if (uni.uMask == 0) { return clamp(s.a, 0.0, 1.0); }
  let c = select(vec3f(0.0), clamp(s.rgb / s.a, vec3f(0.0), vec3f(1.0)), s.a > 1e-4);
  return clamp(dot(c, LUMA_SRGB) * s.a, 0.0, 1.0);`
}
}
// Foil Emboss's printed picture: the element, or the emboss.print image (uPrintOwn, fitted by uPrintRect); linear
// colour, straight alpha.
fn holoPrintSample(uv: vec2f, dx: vec2f, dy: vec2f) -> vec4f {
  var s: vec4f;
  if (uni.uPrintOwn == 1) {
    s = textureSampleGrad(uPrintImg, uPrintImgSampler, upUv(uni.uPrintRect.xy + uv * uni.uPrintRect.zw),
      upGrad(dx * uni.uPrintRect.zw), upGrad(dy * uni.uPrintRect.zw));
  } else {
    s = textureSampleGrad(uPrintSrc, uPrintSrcSampler, uni.srcRectUv.xy + upUv(uv) * uni.srcRectUv.zw,
      upGrad(dx) * uni.srcRectUv.zw, upGrad(dy) * uni.srcRectUv.zw);
  }
  return vec4f(select(vec3f(1.0), printSrgbToLinear(clamp(s.rgb / s.a, vec3f(0.0), vec3f(1.0))), s.a > 1e-4), s.a);
}
// The material mains end with fragColor = encodeCardCovered(L): premultiplied by the coverage.
fn encodeCardCovered(L: vec3f) -> vec4f { return encodeCard(L) * printCoverage(); }
`;

const SHARED_UNIFORMS = /* wgsl */ `
  cameraPosition: vec3f,
  srcRectUv: vec4f,
  uCardRot: mat3x3f,
  uPrevCardRot: mat3x3f,
  uVisRot: mat3x3f,
  uViewProj: mat4x4f,
  uCardWorldMm: vec2f,
  uCardSizeMm: vec2f,
  uPersp: i32,
  uMaxOrder: i32,
  uGhB: i32,
  uVorR: i32,
  uFlakeR: i32,
  uBCells: i32,
  uBBins: i32,
  uBLevels: i32,
  uSpecProj: array<mat4x4f, 5>,
  uLightType: vec4i,
  uLightOrder: vec4i,
  uLightSpd: vec4i,
  uLightRadius: vec4f,
  uLightRad: vec4f,
  uLightPos: array<vec3f, 4>,
  uPrevLightPos: array<vec3f, 4>,
  uLightU: array<vec3f, 4>,
  uLightW: array<vec3f, 4>,
  uLightRGB: array<vec3f, 4>,
  uEtaOrd: array<vec4f, 12>,
  uEtaMir: array<vec4f, 4>,
  uEtaEnv: vec4f,
  uKeyLight: i32,
  uBowMm: f32,
  uBowAxis: i32,
  uWave: array<vec4f, 32>,
  uWaveBoard: vec2i,
  uWaveCoat: vec2i,
  uBumpMode: i32,
  uBumpScale: vec2f,
  uBumpK: vec2f,
  uWrapMm: vec2f,
  uCoatAlpha: f32,
  uWear: f32,
  uEnvMaxLod: f32,
  uEnvRot: mat3x3f,
  uEnvIntensity: f32,
  uEnvUniform: i32,
  uBinLam: array<vec4f, 2>,
  uBinW: array<mat3x3f, 8>,
  uBinWidth: f32,
  uInk: f32,
  uMask: i32,
  uPrintRect: vec4f,
  uPrintOwn: i32,
  uDebugLight: i32,`;

const SHARED_TEXTURES = [
    "uCmfConv",
    "uCmfCum",
    "uLtc1",
    "uLtc2",
    "uBumpMom",
    "uBumpCross",
    "uEnv",
    "uPrintSrc",
    "uPrintImg",
];

// A flat card of uCardWorldMm centred at the origin, rotated by uCardRot for its shading. Flat view (uPersp 0): the
// card fills the target. 3D view (uPersp 1): the card turned by uVisRot is projected by holospot's camera.
const CARD_VERTEX = /* wgsl */ `
struct CardOut {
  @builtin(position) position: vec4f,
  @location(0) worldPos: vec3f,
  @location(1) prevWorldPos: vec3f,
  @location(2) uv: vec2f,
}
@vertex
fn vs(@location(0) position: vec2f) -> CardOut {
  let uv = position * 0.5 + 0.5;
  let local = vec3f((uv - 0.5) * uni.uCardWorldMm * 0.001, 0.0);
  var o: CardOut;
  o.worldPos = uni.uCardRot * local;
  o.prevWorldPos = uni.uPrevCardRot * local;
  o.uv = uv;
  let clip = uni.uViewProj * vec4f(uni.uVisRot * local, 1.0);
  // holospot's projection gives GL depth (-1..1)
  o.position = select(vec4f(position, 0.0, 1.0), vec4f(clip.xy, (clip.z + clip.w) * 0.5, clip.w), uni.uPersp == 1);
  return o;
}
var<private> vWorldPos: vec3f;
var<private> vPrevWorldPos: vec3f;
var<private> vUv: vec2f;
var<private> vHoloUv: vec2f;
var<private> vN: vec3f;
var<private> vT: vec3f;
var<private> vB: vec3f;
var<private> vOcc: f32;
var<private> fragColor: vec4f;
`;

const CARD_FRAGMENT = /* wgsl */ `
@fragment
fn fs(i: CardOut) -> @location(0) vec4f {
  vWorldPos = i.worldPos;
  vPrevWorldPos = i.prevWorldPos;
  vUv = i.uv;
  vHoloUv = i.uv;
  vN = uni.uCardRot[2];
  vT = uni.uCardRot[0];
  vB = uni.uCardRot[1];
  holoMain();
  return fragColor;
}
`;

/** A material's part of the card shader. */
export type CardMaterial = {
    /** Fields of the uniform struct. */
    uniforms: string;
    /** Its own textures, each read with `<name>Sampler`. */
    textures?: readonly string[];
    /** Its chunks and its `holoMain`. */
    code: string;
};

/** The card shader of a material for these flags. */
export function cardModule(f: HoloFlags, m: CardMaterial): string {
    const textures = [...SHARED_TEXTURES, ...(m.textures ?? [])];
    const bindings = textures
        .map(
            (t, i) =>
                `@group(0) @binding(${2 * i + 1}) var ${t}: texture_2d<f32>;\n@group(0) @binding(${2 * i + 2}) var ${t}Sampler: sampler;`,
        )
        .join("\n");
    return /* wgsl */ `
const NSPD: i32 = 5;
const MAX_LIGHTS: i32 = 4;
// The highest uMaxOrder of any tier.
const MAX_ORDER: i32 = 3;
const NB: i32 = ${f.nb};
const IBL_ORDERS: i32 = ${f.iblOrders};
const DISCRETE_LIGHTS: i32 = ${f.lights};
const DISCRETE_LIGHTS_B: i32 = ${f.lightsB};
const WEAR_CELLS: i32 = ${f.wearCells};
const FLAKE_ENV: i32 = ${f.flakeEnv ? 1 : 0};
const EMB_POM_STEPS: i32 = ${f.pomSteps};
const EMB_SHADOW_STEPS: i32 = ${f.shadowSteps};
const PAPER_LAYERS: i32 = ${f.paperLayers};
const ENV_LEVELS: i32 = ${ENV_LEVELS};
const ENV_SIZE: f32 = ${ENV_SIZE.toFixed(1)};
struct Uniforms {${SHARED_UNIFORMS}${m.uniforms}
}
@group(0) @binding(0) var<uniform> uni: Uniforms;
${bindings}
${CARD_VERTEX}${HELPERS}${WGSL_UP}${WGSL_OCT}${COMMON}${SPECTRAL}${LTC(f)}${LIGHTS}${RELIEF}${COAT(f)}${WEAR(f)}${GRATING(f)}${IBL(f)}${PRINT(f)}${m.code}${CARD_FRAGMENT}`;
}

/** Quality tiers, the keys of each material's shaders. */
export const TIER_KEYS = ["high", "medium", "low"] as const;

/** Shaders by key, each built when first read. */
export function lazyShaders(
    keys: readonly string[],
    build: (key: string) => string,
): Record<string, string> {
    const out: Record<string, string> = {};
    for (const key of keys) {
        let code: string | undefined;
        Object.defineProperty(out, key, {
            enumerable: true,
            get: () => {
                code ??= build(key);
                return code;
            },
        });
    }
    return out;
}
