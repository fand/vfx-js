// holospot's glitter flakes (engine/shaders/lib/glitter.glsl, MIT © 2026 Dmitry Kurash), for the Nebula and
// Sparkle card shaders.
import type { HoloFlags } from "./_holo-card.wgsl.js";

export const GLITTER = (f: HoloFlags) => /* wgsl */ `const FLAKE_JITTER = 0.08;
const GLITTER_MAX_LAYERS = 3;

const GLITTER_STAR_SALT: u32 = 0x700u;
fn glitterAxes(layer: i32) -> mat2x2f {
  if (layer == 1) { return mat2x2f(0.79863551, 0.60181502, -0.60181502, 0.79863551); }
  if (layer == 2) { return mat2x2f(0.32556815, 0.94551858, -0.94551858, 0.32556815); }
  if (layer < 0) { return mat2x2f(0.94551858, 0.32556815, -0.32556815, 0.94551858); }
  return mat2Diag(1.0);
}
fn glitterOffset(layer: i32) -> vec2f { return select(vec2f(0.371, 0.619) * f32(layer), vec2f(0.597, 0.333), layer < 0); }
struct Flake {
  c: vec2f,
  rot: f32,
  s: vec2f,
  gCard: vec2f,
  invD: f32,
  rr: f32,
  h: f32,
}
fn makeFlake(cell: vec2i, hc: vec2i, salt: u32, G: mat2x2f, o: vec2f, tiltRMS: f32) -> Flake {
  let a: vec3f = rnd3(hc, salt); let b: vec3f = rnd3(hc, salt ^ 0x9E3779B9u); let e: vec3f = rnd3(hc, salt ^ 0x85EBCA6Bu);
  var f: Flake;
  f.c = G * (vec2f(cell) + 0.5 + FLAKE_JITTER * (a.xy - 0.5) - o);
  f.rot = a.z * TAU;
  f.s = tiltRMS * gauss2(b.xy);
  let th: f32 = b.z * PI;
  f.gCard = vec2f(cos(th), sin(th));
  f.invD = mix(uni.uInvDRange.x, uni.uInvDRange.y, e.x);
  f.rr = e.y;
  f.h = e.z;
  return f;
}
fn glitterSd(p_in: vec2f, D: f32, shape: i32) -> f32 {
  var p = p_in;
  if (shape == 0) {
    let k: vec3f = vec3f(-0.866025404, 0.5, 0.577350269);
    let r: f32 = 0.5 * D;
    p = abs(p);
    p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
    p -= vec2f(clamp(p.x, -k.z * r, k.z * r), r);
    return length(p) * sign(p.y);
  }
  if (shape == 1) { let q: vec2f = abs(p) - 0.5 * D; return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0); }
  return length(p) - 0.5 * D;
}
fn sdFlake(p: vec2f, D: f32) -> f32 { return glitterSd(p, D, uni.uShape); }
struct CovK {
  SI: mat2x2f,
  nrm: f32,
  kSz: f32,
}
fn glitterCovK(F: Footprint, D: f32, area: f32) -> CovK {
  let Sb: mat2x2f = F.S + mat2Diag(D * D / 16.0);
  var k: CovK;
  k.SI = inverse2(Sb);
  k.nrm = area / (TAU * sqrt(max(determinant(Sb), 1e-30)));
  k.kSz = smoothstep(0.5, 2.0, 0.5 * D / max(F.sMin, 1e-9));
  return k;
}
fn glitterCoverage(k: CovK, F: Footprint, dl: vec2f, sd: f32) -> f32 {
  let cPt: f32 = min(k.nrm * exp(-0.5 * dot(dl, k.SI * dl)), 1.0);
  let l: f32 = length(dl);
  let sN: f32 = sigmaAlong(F, select(F.eMaj, dl / l, l > 1e-9));
  let cSd: f32 = clamp(0.5 - sd / (2.5 * sN), 0.0, 1.0);
  return mix(cPt, cSd, k.kSz);
}
fn glitterIso2(Dmm: f32) -> f32 { return sq(0.242 / max(Dmm * 1000.0, 1.0)); }
fn glitterFam(invD: f32) -> f32 {
  let r: f32 = uni.uInvDRange.y - uni.uInvDRange.x;
  return select(1.0, clamp(2.0 * (uni.uInvDRange.y - invD) / r, 0.0, 2.0), r > 1e-12);
}
fn glitterElem(s: vec2f, gCard: vec2f, invD_in: f32, Dmm: f32, fF: mat3x3f, w_in: f32) -> Elem {
  let invD = invD_in;
  let w = w_in;
  var e: Elem;
  e.n = normalize(fF[2] - s.x * fF[0] - s.y * fF[1]);
  let g0: vec3f = gCard.x * fF[0] + gCard.y * fF[1];
  e.g = normalize(g0 - e.n * dot(g0, e.n));
  e.invD = invD; e.hNm = uni.uDepthNm; e.nc = uni.uNc;
  e.sigS = 0.0; e.tauF = uni.uTauF; e.fanQ = 0.0; e.sigTheta = 0.0; e.sigFrel = 0.0;
  e.iso2 = glitterIso2(Dmm);
  e.w = w;
  e.fam = glitterFam(invD);
  return e;
}
fn starElem(p: vec2f, cStar: vec2f, s: vec2f, Dmm: f32, fF: mat3x3f, F: Footprint, w: f32) -> Elem {
  let r: vec2f = p - cStar;
  let rl: f32 = length(r);
  var e: Elem = glitterElem(s, select(vec2f(1.0, 0.0), r / rl, rl > 0.02), 0.5 * (uni.uInvDRange.x + uni.uInvDRange.y), Dmm, fF, w);
  e.fam = 1.0;
  e.sigTheta = sqrt(0.5 * (F.S[0][0] + F.S[1][1])) / max(rl, 0.02);
  return e;
}
struct FLight {
  slot: i32,
  spd: i32,
  radA: f32,
  S: mat2x2f,
  Lp: vec3f,
  Tc: f32,
  mir: vec3f,
  lmin: f32,
  ltr: f32,
  ring: vec3f,
}
// The discrete lights' summaries, filled by the main. A private array: passed by value, it was copied for every
// flake that reads it.
var<private> fl: array<FLight, DISCRETE_LIGHTS>;
fn flightNone() -> FLight {
  var l: FLight;
  l.slot = 0; l.spd = 0; l.radA = 0.0; l.S = mat2Diag(1e-8); l.Lp = vec3f(0.0, 0.0, 1.0); l.Tc = 0.0;
  l.mir = vec3f(0.0); l.lmin = 0.0; l.ltr = 0.0; l.ring = vec3f(0.0);
  return l;
}
fn flightMake(slot_in: i32, g: GLight, Lp_in: vec3f, Tc_in: f32, mir_in: vec3f, ScCard: mat2x2f) -> FLight {
  let slot = slot_in;
  let Lp = Lp_in;
  let Tc = Tc_in;
  let mir = mir_in;
  var l: FLight;
  l.slot = slot; l.spd = g.spd; l.radA = select(0.0, g.rad * g.A, g.A > 0.0); l.S = g.S; l.Lp = Lp; l.Tc = Tc; l.mir = mir;
  l.ring = vec3f(0.0);
  let St: mat2x2f = ScCard + g.S;
  let m: f32 = 0.5 * (St[0][0] + St[1][1]); let d: f32 = 0.5 * (St[0][0] - St[1][1]);
  l.lmin = max(m - sqrt(d * d + St[0][1] * St[0][1]), 0.0);
  l.ltr = 2.0 * m;
  return l;
}
fn flightG(l: FLight) -> GLight {
  var g: GLight;
  g.kind = 1; g.spd = l.spd; g.rad = l.radA; g.A = select(0.0, 1.0, l.radA > 0.0); g.rAng = 0.0;
  g.L = l.Lp; g.rgb = vec3f(1.0); g.S = l.S; g.C = vec2f(0.0); g.nP = 0;
  for (var k: i32 = 0; k < 4; k++) { g.c[k] = vec3f(0.0); }
  for (var k: i32 = 0; k < 5; k++) { g.P[k] = vec2f(0.0); }
  return g;
}
fn glitterOrders(l: FLight, Vp: vec3f, e: Elem, ScCard: mat2x2f, fF: mat3x3f) -> vec3f {
  let H: vec3f = e.nc * (l.Lp + Vp); let t: vec3f = cross(e.n, e.g);
  let qg: f32 = dot(H, e.g); let qt: f32 = dot(H, t); let sn: f32 = dot(H, e.n);
  let lb: f32 = 0.9 * l.lmin + sq(sn * e.tauF) + e.iso2 + sq(length(vec2f(qg, qt)) * e.sigTheta) + 1e-10;
  if (qt * qt > 36.0 * lb) { return vec3f(0.0); }
  return elemOrders(flightG(l), l.Lp, Vp, e, ScCard, fF[0], fF[1], l.Tc, etaOrdFor(l.slot, e.fam));
}
fn glitterMirror(l: FLight, Vp: vec3f, e: Elem, ScCard: mat2x2f, fF: mat3x3f) -> vec3f {
  let H: vec3f = e.nc * (l.Lp + Vp); let t: vec3f = cross(e.n, e.g);
  let q: vec2f = vec2f(dot(H, e.g), dot(H, t));
  let sn: f32 = dot(H, e.n);
  let ub: f32 = 1.1 * l.ltr + 2.0 * (sq(sn * e.tauF) + e.iso2) + 1e-10;
  if (dot(q, q) > 36.0 * ub) { return vec3f(0.0); }
  return elemMirror(flightG(l), l.Lp, Vp, e, ScCard, fF[0], fF[1], l.Tc, l.mir);
}
struct GlitterA {
  ord: vec3f,
  mir: vec3f,
  env: vec3f,
  kept: f32,
  cover: f32,
  coverS: f32,
}
fn glitterA(p: vec2f, F: Footprint, fF: mat3x3f, V: vec3f, Vp: vec3f, ScCard: mat2x2f, keepA: f32, w: f32, mirEnv: vec3f) -> GlitterA {
  var o: GlitterA;
  o.ord = vec3f(0.0); o.mir = vec3f(0.0); o.env = vec3f(0.0); o.kept = 0.0; o.cover = 0.0; o.coverS = 0.0;
  let sP: f32 = sqrt(0.5 * (F.S[0][0] + F.S[1][1]));
  let kF: CovK = glitterCovK(F, uni.uFlakeD, uni.uFlakeArea);
  for (var lay: i32 = -1; lay < GLITTER_MAX_LAYERS; lay++) {
    if (lay >= uni.uLayers || 1.0 - o.cover < 0.02) { break; }
    let star: bool = lay < 0;
    if (star && uni.uStarOcc <= 0.0) { continue; }
    if (!star && keepA <= 0.0) { break; }
    let cellMm: f32 = select(uni.uCell, 1.25 * uni.uStarD, star);
    let La: Lattice = latticeOf(glitterAxes(lay), cellMm);
    let off: vec2f = glitterOffset(lay);
    let salt: u32 = uni.uSeed ^ (select((u32(lay) << 8), GLITTER_STAR_SALT, star));
    let u: vec2f = La.Gi * p + off;
    let R: i32 = select((select(0, 1, (uni.uFlakeR > 0 && sP > 0.2 * cellMm))), (select(0, 1, sP > 0.14 * cellMm)), star);
    let c0: vec2i = select(vec2i(floor(u)) - 1, vec2i(floor(u - 0.5)), R == 0);
    let nC: i32 = 2 + R;
    let vis: f32 = 1.0 - o.cover;
    var lo: vec3f = vec3f(0.0); var lm: vec3f = vec3f(0.0); var le: vec3f = vec3f(0.0);
    var lw: f32 = 0.0; var lc: f32 = 0.0;
    for (var j: i32 = 0; j < 3; j++) { if (j >= nC) { break; } for (var i: i32 = 0; i < 3; i++) { if (i >= nC) { break; }
      let cell: vec2i = c0 + vec2i(i, j);
      let f: Flake = makeFlake(cell, latticeCell(La, cell), salt, La.G, off, select(uni.uTiltRMS, 0.5 * uni.uTiltRMS, star));
      var D: f32 = uni.uFlakeD; var keep: f32 = 1.0;
      if (star) {
        if (f.rr >= uni.uStarOcc) { continue; }
        D = uni.uStarD * (0.6 + 0.8 * f.h);
      } else {
        keep = smoothstep(max(0.0, f.rr - 0.1), min(1.0, f.rr + 0.1), keepA);
      }
      let dl: vec2f = p - f.c;
      if (dot(dl, dl) > sq(D + 4.0 * F.sMaj)) { continue; }
      let cr: f32 = cos(f.rot); let sr: f32 = sin(f.rot);
      let pl: vec2f = vec2f(cr * dl.x + sr * dl.y, -sr * dl.x + cr * dl.y);
      var c: f32;
      if (star) { c = glitterCoverage(glitterCovK(F, D, 0.78539816 * D * D), F, dl, glitterSd(pl, D, 2)); } else { c = glitterCoverage(kF, F, dl, sdFlake(pl, D)); }
      if (c < 1e-4) { continue; }
      lc += c;
      let om: f32 = keep * c;
      if (om <= 0.0) { continue; }
      var e: Elem;
      if (star) { e = starElem(p, f.c, f.s, D, fF, F, w); } else { e = glitterElem(f.s, f.gCard, f.invD, D, fF, w); }
      var eo: vec3f = vec3f(0.0); var em: vec3f = vec3f(0.0);
      for (var k: i32 = 0; k < DISCRETE_LIGHTS; k++) {
        if (fl[k].radA <= 0.0) { continue; }
        eo += glitterOrders(fl[k], Vp, e, ScCard, fF);
        em += glitterMirror(fl[k], Vp, e, ScCard, fF);
      }
      lo += om * eo; lm += om * em;
${
    f.flakeEnv
        ? /* wgsl */ `
      le += om * envMirror(V, Vp, e, fF[2], ScCard, mirEnv);
`
        : ""
}
      lw += om;
    } }
    let nrm: f32 = vis / max(lc, 1.0);
    o.ord += nrm * lo; o.mir += nrm * lm; o.env += nrm * le; o.kept += nrm * lw;
    o.cover += vis * min(lc, 1.0);
    if (star) { o.coverS = o.cover; }
  }
  return o;
}
fn glitterMeanField(l: FLight, Vp: vec3f, fF: mat3x3f, ScCard: mat2x2f, w: f32, mo: ptr<function, vec3f>, mm: ptr<function, vec3f>) {
  (*mo) = vec3f(0.0); (*mm) = vec3f(0.0);
  if (l.radA <= 0.0) { return; }
  let g: GLight = flightG(l);
  let sP: f32 = dot(uni.uNc * (l.Lp + Vp), fF[2]);
  let sigQ: f32 = sqrt(0.5 * (ScCard[0][0] + ScCard[1][1]) + sq(sP * uni.uTauF) + glitterIso2(uni.uFlakeD));
  let invDm: f32 = 0.5 * (uni.uInvDRange.x + uni.uInvDRange.y);
  let sigF: f32 = (uni.uInvDRange.y - uni.uInvDRange.x) / (1.7320508 * max(uni.uInvDRange.x + uni.uInvDRange.y, 1e-12));
  (*mo) = w * ringKernel(g, l.Lp, Vp, fF[2], fF[0], fF[1], invDm, sigF, sigQ, uni.uDepthNm, uni.uNc, uni.uTiltRMS, l.Tc,
                      etaOrdFor(l.slot, 1.0));
  (*mm) = mirrorMeanField(g, l.Lp, Vp, fF[2], fF[0], fF[1], uni.uNc, sigQ, uni.uTiltRMS, l.Tc, l.mir);
}
fn glitterEnvMean(V: vec3f, Vp: vec3f, fF: mat3x3f, ScCard: mat2x2f, mirEnv: vec3f, w: f32) -> vec3f {
  var e: Elem = glitterElem(vec2f(0.0), vec2f(1.0, 0.0), 0.5 * (uni.uInvDRange.x + uni.uInvDRange.y), uni.uFlakeD, fF, w);
  e.tauF = sqrt(sq(uni.uTauF) + sq(uni.uTiltRMS));
  return envMirror(V, Vp, e, fF[2], ScCard, mirEnv);
}
fn glitterWindow(lo: f32, hi: f32, s_in: f32) -> f32 {
  var s = s_in;
  s = max(s, 1e-6);
  var f: f32 = 0.0;
  for (var k: i32 = -1; k <= 1; k++) {
    let o: f32 = f32(k) * PI;
    f += gaussCdf((hi + o) / s) - gaussCdf((o - lo) / s);
  }
  return clamp(max(f, (lo + hi) / PI), 0.0, 1.0);
}
fn glitterB(l: FLight, Vp: vec3f, fF: mat3x3f, p: vec2f, F: Footprint, ScCard: mat2x2f, wB: f32, w: f32, cF: f32) -> vec3f {
  if (l.radA <= 0.0 || wB <= 0.0) { return vec3f(0.0); }
  let H: vec3f = uni.uNc * (l.Lp + Vp);
  let q: vec2f = vec2f(dot(H, fF[0]), dot(H, fF[1]));
  let rho: f32 = length(q); let sP: f32 = dot(H, fF[2]);
  let ePerp: vec2f = select(vec2f(0.0, 1.0), vec2f(-q.y, q.x) / rho, rho > 1e-6);
  let st2: f32 = sq(sP * uni.uTauF) + 0.5 * (l.S[0][0] + l.S[1][1]) + dot(ePerp, ScCard * ePerp) + glitterIso2(uni.uFlakeD);
  let sTh: f32 = sqrt(st2 + sq(sP * uni.uTiltRMS)) / max(rho, 1e-4);
  var psi: f32 = atan2(q.y, q.x);
  if (psi < 0.0) { psi += PI; }
  if (psi >= PI) { psi -= PI; }
  let kB: CovK = glitterCovK(F, uni.uFlakeD, uni.uFlakeArea);
  let cells3: bool = uni.uBCells >= 3;
  let lodF: f32 = max(0.0, log2((select(8.0, 6.0, cells3)) * F.sMaj / uni.uCell));
  let l0: f32 = floor(lodF); let wHi: f32 = lodF - l0;
  let nLev: i32 = clamp(uni.uBLevels, 1, 2);
  var levA: f32 = l0; var wA: f32 = 1.0 - wHi; let wHiB: f32 = wHi;
  if (nLev == 1) {
    let Lc: Lattice = latticeOf(mat2Diag(1.0), uni.uCell * exp2(l0 + 1.0));
    levA = select(l0, l0 + 1.0, rnd3(latticeCell(Lc, vec2i(floor(Lc.Gi * p))), uni.uSeed ^ 0x5EED0000u ^ (u32(l0) << 26)).x < wHi);
    wA = 1.0;
  }
  var acc: vec3f = vec3f(0.0);
  for (var kl: i32 = 0; kl < nLev; kl++) {
    let lev: f32 = levA + f32(kl); let wLev: f32 = wB * (select(wHiB, wA, kl == 0));
    if (wLev <= 0.0) { continue; }
    let cellL: f32 = uni.uCell * exp2(lev);
    let Lb: Lattice = latticeOf(mat2Diag(1.0), cellL);
    let nTh: i32 = uni.uLayers << u32(2 * i32(lev));
    let binW: f32 = PI / f32(nTh);
    let K: i32 = min(uni.uBBins, nTh);
    let uA: f32 = psi / binW;
    let a0: i32 = i32(floor(uA + 0.5 - 0.5 * f32(K)));
    let nCell: i32 = select(2, 3, cells3);
    let ub: vec2f = Lb.Gi * p;
    let c0: vec2i = select(vec2i(floor(ub - 0.5)), vec2i(floor(ub)) - 1, cells3);
    for (var j: i32 = 0; j < nCell; j++) { for (var i: i32 = 0; i < nCell; i++) {
     let cell: vec2i = c0 + vec2i(i, j); let hc: vec2i = latticeCell(Lb, cell);
     for (var b: i32 = 0; b < K; b++) {
      let a: i32 = (a0 + b + nTh) % nTh;
      let salt: u32 = uni.uSeed ^ (u32(lev) << 26) ^ (u32(a) * 2654435761u);
      let r0: vec3f = rnd3(hc, salt);
      let keep: f32 = smoothstep(max(0.0, r0.z - 0.1), min(1.0, r0.z + 0.1), wLev);
      if (keep <= 0.0) { continue; }
      let dx: vec2f = Lb.G * (vec2f(cell) + r0.xy) - p;
      let ws: f32 = kB.nrm * exp(-0.5 * dot(dx, kB.SI * dx));
      if (ws < 1e-7) { continue; }
      let r1: vec3f = rnd3(hc, salt ^ 0x68E31DA4u); let r2: vec3f = rnd3(hc, salt ^ 0xB5297A4Du);
      let th: f32 = (f32(a) + r1.x) * binW;
      let e: Elem = glitterElem(uni.uTiltRMS * gauss2(r1.yz), vec2f(cos(th), sin(th)), mix(uni.uInvDRange.x, uni.uInvDRange.y, r2.x),
                            uni.uFlakeD, fF, w);
      acc += keep * ws * uni.uVisFrac * glitterOrders(l, Vp, e, ScCard, fF);
     }
    } }
    var frac: f32 = 1.0;
    if (K < nTh) { frac = glitterWindow((uA - f32(a0)) * binW, (f32(a0 + K) - uA) * binW, sTh); }
    acc += wLev * (1.0 - frac) * cF * l.ring;
  }
  return acc;
}
fn gatedBinomial(N: f32, p: f32, u: vec3f) -> f32 {
  if (N < 1.0 || p <= 0.0) { return 0.0; }
  if (u.x >= 1.0 - pow(1.0 - min(p, 1.0), N)) { return 0.0; }
  let mu: f32 = (N - 1.0) * p; let sg: f32 = sqrt(max(mu * (1.0 - p), 0.0));
  return 1.0 + max(0.0, floor(mu + sg * gauss2(u.yz).x + 0.5));
}
`;
