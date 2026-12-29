// The card shader of HoloEffect's Sparkle material (holospot engine/shaders/materials, MIT © 2026 Dmitry
// Kurash), one per quality tier. See _holo-card.wgsl.ts.
import type { Tier } from "../_holo/types.js";
import {
    cardModule,
    type HoloFlags,
    holoFlags,
    lazyShaders,
    TIER_KEYS,
} from "./_holo-card.wgsl.js";
import { GLITTER } from "./_holo-glitter.wgsl.js";

const UNIFORMS = /* wgsl */ `
    uFlakeD: f32,
    uCell: f32,
    uFlakeArea: f32,
    uVisFrac: f32,
    uTiltRMS: f32,
    uTauF: f32,
    uCoverage: f32,
    uDepthNm: f32,
    uNc: f32,
    uStarD: f32,
    uStarOcc: f32,
    uShape: i32,
    uLayers: i32,
    uInvDRange: vec2f,
    uSeed: u32,
    uDotD: f32,
    uDotCell: f32,
    uDotIrr: f32,
    uDotTilt: f32,
    uDotTauF: f32,
    uDotSigTh: f32,
    uDotSigF: f32,
    uDotFanQ: f32,
    uDotDepth: f32,
    uDotInvD: f32,
    uDotGDir: vec2f,
    uDotAreaMean: f32,
    uSpeckAreaMean: f32,
    uDotCover: f32,
    uSpeckArea: f32,
    uSpeckShare: f32,
    uSpeckInvD: f32,
    uSpeckScale: f32,
    uSpeckType: i32,
    uSpeckTint: array<vec3f, 5>,
    uMatteSigS: f32,
    uSandCell: f32,
    uSandTilt: f32,
    uSandSigS: f32,
    uHazeShare: f32,
    uHazeDepth: f32,
    uHazeSigS: f32,
    uHazeFanQ: f32,`;

const SPARKLE = (f: HoloFlags) => /* wgsl */ `
const SPARKLE_LAYERS = 2;
const SPARKLE_JITTER = 0.8;
const SAND_JITTER = 1.0;
const SAND_SOFT = 0.22;
const SPARKLE_SALT: u32 = 0x51A2C3E0u;
const SAND_SALT: u32 = 0x5A9D11C7u;
const SPARKLE_SALT_LOBE: u32 = 0x9E3779B9u;
const SPARKLE_SALT_ERR: u32 = 0x85EBCA6Bu;
const SPARKLE_SALT_TILT: u32 = 0xC2B2AE35u;
const SAND_SALT_TILT: u32 = 0x27D4EB2Fu;
const SPARKLE_DOT_SIGS: f32 = 0.0026;
const SPARKLE_REJECT: f32 = 4.5;
const SPARKLE_WIDE: f32 = 0.25;
const SPARKLE_HAZE_SIGTH: f32 = 0.0052359878;
const SPARKLE_HAZE_SIGF: f32 = 0.005;
const SAND_TILT_CLAMP: f32 = 2.5;
const SAND_TILT_NORM: f32 = 1.0227200;
fn sandTiltAt(hc: vec2i, salt: u32) -> vec2f {
  let g: vec2f = gauss2(rnd3(hc, salt ^ SAND_SALT_TILT).xy);
  return (uni.uSandTilt * SAND_TILT_NORM * min(1.0, SAND_TILT_CLAMP / max(length(g), 1e-6))) * g;
}
struct DotCore {
  c: vec2f,
  sz: f32,
  sS: f32,
  reach: f32,
}
struct Dot {
  c: vec2f,
  R: f32,
  lobe: vec4f,
  s: vec2f,
  gCard: vec2f,
  invD: f32,
  speck: f32,
  rr: f32,
}
fn dotCore(cell: vec2i, hc: vec2i, salt: u32, G: mat2x2f, o: vec2f) -> DotCore {
  let a: vec3f = rnd3(hc, salt);
  var k: DotCore;
  k.c = G * (vec2f(cell) + 0.5 + SPARKLE_JITTER * (a.xy - 0.5) - o);
  k.sz = 1.0 + 0.4 * uni.uDotIrr * (2.0 * a.z - 1.0);
  k.sS = uni.uSpeckScale * (0.9 + 0.2 * a.z);
  k.reach = 0.5 * uni.uDotD * max(k.sz, k.sS) * (1.0 + 0.3 * uni.uDotIrr);
  return k;
}
fn dotFull(k: DotCore, hc: vec2i, salt: u32) -> Dot {
  let b: vec3f = rnd3(hc, salt ^ SPARKLE_SALT_LOBE); let e: vec3f = rnd3(hc, salt ^ SPARKLE_SALT_ERR); let t: vec3f = rnd3(hc, salt ^ SPARKLE_SALT_TILT);
  var d: Dot;
  d.c = k.c;
  let speck: bool = t.z < uni.uSpeckShare;
  d.speck = select(0.0, 1.0, speck);
  d.rr = select((t.z - uni.uSpeckShare) / max(1.0 - uni.uSpeckShare, 1e-6), t.z / max(uni.uSpeckShare, 1e-6), speck);
  let a2: f32 = 0.15 * uni.uDotIrr * b.x; let p2: f32 = TAU * b.y; let a3: f32 = 0.15 * uni.uDotIrr * b.z; let p3: f32 = TAU * e.x;
  d.lobe = vec4f(a2 * cos(2.0 * p2), a2 * sin(2.0 * p2), a3 * cos(3.0 * p3), a3 * sin(3.0 * p3));
  d.s = uni.uDotTilt * gauss2(t.xy);
  if (speck && uni.uSpeckType == 1) {
    let th: f32 = PI * e.y;
    d.gCard = vec2f(cos(th), sin(th));
    d.invD = uni.uSpeckInvD;
  } else {
    let n: vec2f = gauss2(e.yz);
    let dt: f32 = uni.uDotSigTh * n.x; let c: f32 = cos(dt); let s: f32 = sin(dt);
    d.gCard = vec2f(c * uni.uDotGDir.x - s * uni.uDotGDir.y, s * uni.uDotGDir.x + c * uni.uDotGDir.y);
    d.invD = uni.uDotInvD / max(1.0 + uni.uDotSigF * n.y, 0.5);
  }
  d.R = 0.5 * uni.uDotD * (select(k.sz, k.sS, speck));
  return d;
}
fn sdDot(dl: vec2f, d: Dot) -> f32 {
  let l: f32 = length(dl);
  let u: vec2f = select(vec2f(1.0, 0.0), dl / l, l > 1e-9);
  let c2: f32 = u.x * u.x - u.y * u.y; let s2: f32 = 2.0 * u.x * u.y;
  return l - d.R * (1.0 + dot(d.lobe, vec4f(c2, s2, u.x * c2 - u.y * s2, u.y * c2 + u.x * s2)));
}
fn dotArea(d: Dot) -> f32 { return PI * d.R * d.R * (1.0 + 0.5 * dot(d.lobe, d.lobe)); }
fn dotElem(d: Dot, fF: mat3x3f, w_in: f32) -> Elem {
  let w = w_in;
  var e: Elem;
  e.n = normalize(fF[2] - d.s.x * fF[0] - d.s.y * fF[1]);
  let g0: vec3f = d.gCard.x * fF[0] + d.gCard.y * fF[1];
  e.g = normalize(g0 - e.n * dot(g0, e.n));
  e.invD = d.invD; e.hNm = uni.uDotDepth; e.nc = uni.uNc;
  e.sigS = SPARKLE_DOT_SIGS; e.tauF = uni.uDotTauF;
  let gs: bool = d.speck > 0.5;
  e.fanQ = select(uni.uDotFanQ, 0.0, gs);
  e.sigTheta = 0.0; e.sigFrel = 0.0;
  e.iso2 = glitterIso2(2.0 * d.R);
  e.w = w;
  e.fam = select(0.0, 2.0, gs);
  return e;
}
fn sparkleHazeElem(fF: mat3x3f, w_in: f32) -> Elem {
  let w = w_in;
  var e: Elem;
  e.n = fF[2];
  e.g = normalize(uni.uDotGDir.x * fF[0] + uni.uDotGDir.y * fF[1]);
  e.invD = uni.uDotInvD; e.hNm = uni.uHazeDepth; e.nc = uni.uNc;
  e.sigS = uni.uHazeSigS; e.tauF = 0.0; e.fanQ = uni.uHazeFanQ;
  e.sigTheta = SPARKLE_HAZE_SIGTH; e.sigFrel = SPARKLE_HAZE_SIGF; e.iso2 = 0.0;
  e.w = w; e.fam = 1.0;
  return e;
}
fn sparkleDotMeanElem(fF: mat3x3f, w: f32) -> Elem {
  var e: Elem = sparkleHazeElem(fF, w);
  e.hNm = uni.uDotDepth; e.sigS = SPARKLE_DOT_SIGS; e.tauF = sqrt(sq(uni.uDotTauF) + sq(uni.uDotTilt)); e.fanQ = uni.uDotFanQ;
  e.sigTheta = uni.uDotSigTh; e.sigFrel = uni.uDotSigF; e.iso2 = glitterIso2(uni.uDotD); e.fam = 0.0;
  return e;
}
fn sparkleSandElem(p: vec2f, F: Footprint, fF: mat3x3f, SgA: ptr<function, mat2x2f>, dbgId: ptr<function, vec3f>) -> Elem {
  let wS: f32 = smoothstep(1.5, 6.0, F.area / (uni.uSandCell * uni.uSandCell));
  var sm: vec2f = vec2f(0.0);
  var M2: mat2x2f = mat2Diag(0.0);
  var cov: f32 = 0.0;
  (*dbgId) = vec3f(0.35);
  if (wS < 1.0) {
    let Ls: Lattice = latticeOf(glitterAxes(2), uni.uSandCell);
    let off: vec2f = glitterOffset(2);
    let c0: vec2i = vec2i(floor(Ls.Gi * p + off)) - 1;
    let salt: u32 = uni.uSeed ^ SAND_SALT;
    var d0: f32 = 1e30; var d1: f32 = 1e30; var d2: f32 = 1e30;
    var h0: vec2i = vec2i(0); var h1: vec2i = vec2i(0); var h2: vec2i = vec2i(0);
    var q0: vec2f = vec2f(0.0); var q1: vec2f = vec2f(0.0); var q2: vec2f = vec2f(0.0);
    for (var j: i32 = 0; j < 3; j++) { for (var i: i32 = 0; i < 3; i++) {
      let cell: vec2i = c0 + vec2i(i, j); let hc: vec2i = latticeCell(Ls, cell);
      let dl: vec2f = p - Ls.G * (vec2f(cell) + 0.5 + SAND_JITTER * (rnd3(hc, salt).xy - 0.5) - off);
      let d: f32 = dot(dl, dl);
      if (d < d0) { d2 = d1; h2 = h1; q2 = q1; d1 = d0; h1 = h0; q1 = q0; d0 = d; h0 = hc; q0 = dl; } else if (d < d1) { d2 = d1; h2 = h1; q2 = q1; d1 = d; h1 = hc; q1 = dl; } else if (d < d2) { d2 = d; h2 = hc; q2 = dl; }
    } }
    let soft2: f32 = sq(SAND_SOFT * uni.uSandCell);
    let e1: vec2f = q0 - q1; let e2: vec2f = q0 - q2;
    let l1: f32 = max(length(e1), 1e-6); let l2: f32 = max(length(e2), 1e-6);
    let x1: f32 = (d1 - d0) / (2.0 * l1); let x2: f32 = (d2 - d0) / (2.0 * l2);
    let g1: f32 = sqrt(sq(sigmaAlong(F, e1 / l1)) + soft2); let g2: f32 = sqrt(sq(sigmaAlong(F, e2 / l2)) + soft2);
    var wk: vec3f = vec3f(1.0, exp(-min(1.702 * x1 / g1, 80.0)), exp(-min(1.702 * x2 / g2, 80.0)));
    wk *= (1.0 - wS) / (wk.x + wk.y + wk.z);
    let s0: vec2f = sandTiltAt(h0, salt);
    var s1 = vec2f(0.0);
    var s2 = vec2f(0.0);
    if (wk.y > 1e-4) { s1 = sandTiltAt(h1, salt); }
    if (wk.z > 1e-4) { s2 = sandTiltAt(h2, salt); }
    cov = wk.x + wk.y + wk.z;
    sm = wk.x * s0 + wk.y * s1 + wk.z * s2;
    M2 = wk.x * outer2(s0, s0) + wk.y * outer2(s1, s1) + wk.z * outer2(s2, s2);
    (*dbgId) = vec3f(0.2 + 0.3 * rnd3(h0, salt).z);
  }
  (*SgA) = M2 - outer2(sm, sm);
  let rem: f32 = max(uni.uMatteSigS * uni.uMatteSigS - uni.uSandSigS * uni.uSandSigS, 0.0);
  var e: Elem;
  e.n = normalize(fF[2] - sm.x * fF[0] - sm.y * fF[1]);
  e.g = normalize(fF[0] - e.n * dot(fF[0], e.n));
  e.invD = uni.uDotInvD; e.hNm = 0.0; e.nc = uni.uNc;
  e.sigS = sqrt(uni.uSandSigS * uni.uSandSigS + (1.0 - cov) * rem);
  e.tauF = 0.0; e.fanQ = 0.0; e.sigTheta = 0.0; e.sigFrel = 0.0; e.iso2 = 0.0;
  e.w = 0.0; e.fam = 0.0;
  return e;
}
fn sparkleMatteElem(fF: mat3x3f) -> Elem {
  var e: Elem;
  e.n = fF[2]; e.g = fF[0];
  e.invD = uni.uDotInvD; e.hNm = 0.0; e.nc = uni.uNc;
  e.sigS = uni.uMatteSigS; e.tauF = 0.0; e.fanQ = 0.0; e.sigTheta = 0.0; e.sigFrel = 0.0; e.iso2 = 0.0;
  e.w = 0.0; e.fam = 0.0;
  return e;
}
fn sparkleOrders(l: FLight, Vp: vec3f, e: Elem, ScCard: mat2x2f, fF: mat3x3f) -> vec3f {
  let H: vec3f = e.nc * (l.Lp + Vp); let t: vec3f = cross(e.n, e.g);
  let qg: f32 = dot(H, e.g); let qt: f32 = dot(H, t); let sn: f32 = dot(H, e.n);
  let ub: f32 = 1.1 * l.ltr + sq(sn * e.sigS) + sq(sn * e.tauF) + e.iso2 + sq(length(vec2f(qg, qt)) * e.sigTheta)
           + f32(uni.uMaxOrder) * sq(e.fanQ) + 1e-10;
  if (qt * qt > 36.0 * ub) { return vec3f(0.0); }
  return elemOrders(flightG(l), l.Lp, Vp, e, ScCard, fF[0], fF[1], l.Tc, etaOrdFor(l.slot, e.fam));
}
fn sparkleMirror(l: FLight, Vp: vec3f, e: Elem, ScCard: mat2x2f, fF: mat3x3f) -> vec3f {
  let H: vec3f = e.nc * (l.Lp + Vp); let t: vec3f = cross(e.n, e.g);
  let q: vec2f = vec2f(dot(H, e.g), dot(H, t));
  let sn: f32 = dot(H, e.n);
  let ub: f32 = 1.1 * l.ltr + 2.0 * (sq(sn * e.sigS) + sq(sn * e.tauF) + e.iso2) + 1e-10;
  if (dot(q, q) > 36.0 * ub) { return vec3f(0.0); }
  return elemMirror(flightG(l), l.Lp, Vp, e, ScCard, fF[0], fF[1], l.Tc, l.mir);
}
struct SparkleA {
  ord: vec3f,
  mir: vec3f,
  env: vec3f,
  kept: f32,
  keptS: f32,
  cover: f32,
  speckW: f32,
}
fn sparkleA(p: vec2f, F: Footprint, fF: mat3x3f, V: vec3f, Vp: vec3f, ScCard: mat2x2f, keepA: f32, w: f32, mirEnvDot: vec3f) -> SparkleA {
  var o: SparkleA;
  o.ord = vec3f(0.0); o.mir = vec3f(0.0); o.env = vec3f(0.0);
  o.kept = 0.0; o.keptS = 0.0; o.cover = 0.0; o.speckW = 0.0;
  let sP: f32 = sqrt(0.5 * (F.S[0][0] + F.S[1][1]));
  let R: i32 = select(1, 2, F.sMaj > SPARKLE_WIDE * uni.uDotCell);
  let nC: i32 = 2 * R + 1;
  let kD: CovK = glitterCovK(F, uni.uDotD, uni.uDotAreaMean);
  let kS: CovK = glitterCovK(F, uni.uSpeckScale * uni.uDotD, uni.uSpeckAreaMean);
  let rej: f32 = SPARKLE_REJECT * F.sMaj;
  for (var lay: i32 = 0; lay < SPARKLE_LAYERS; lay++) {
    if (1.0 - o.cover < 0.02) { break; }
    let La: Lattice = latticeOf(glitterAxes(lay), uni.uDotCell);
    let off: vec2f = glitterOffset(lay);
    let salt: u32 = uni.uSeed ^ (u32(lay) << 8) ^ SPARKLE_SALT;
    let c0: vec2i = vec2i(floor(La.Gi * p + off)) - R;
    let vis: f32 = 1.0 - o.cover;
    var lo: vec3f = vec3f(0.0); var lm: vec3f = vec3f(0.0); var le: vec3f = vec3f(0.0);
    var lw: f32 = 0.0; var lwS: f32 = 0.0; var lc: f32 = 0.0; var ls: f32 = 0.0;
    for (var j: i32 = 0; j < 5; j++) { if (j >= nC) { break; } for (var i: i32 = 0; i < 5; i++) { if (i >= nC) { break; }
      let cell: vec2i = c0 + vec2i(i, j); let hc: vec2i = latticeCell(La, cell);
      let k: DotCore = dotCore(cell, hc, salt, La.G, off);
      let dl: vec2f = p - k.c;
      if (dot(dl, dl) > sq(k.reach + rej)) { continue; }
      let d: Dot = dotFull(k, hc, salt);
      let speck: bool = d.speck > 0.5;
      var c: f32;
      if (speck) { c = glitterCoverage(kS, F, dl, sdDot(dl, d)); } else { c = glitterCoverage(kD, F, dl, sdDot(dl, d)); }
      if (c < 1e-4) { continue; }
      lc += c;
      if (speck && uni.uSpeckType == 0) { ls += c; continue; }
      let keep: f32 = smoothstep(max(0.0, d.rr - 0.1), min(1.0, d.rr + 0.1), keepA);
      let om: f32 = keep * c;
      if (om <= 0.0) { continue; }
      let e: Elem = dotElem(d, fF, w);
      var eo: vec3f = vec3f(0.0); var em: vec3f = vec3f(0.0);
      for (var q: i32 = 0; q < DISCRETE_LIGHTS; q++) {
        if (fl[q].radA <= 0.0) { continue; }
        eo += sparkleOrders(fl[q], Vp, e, ScCard, fF);
        em += sparkleMirror(fl[q], Vp, e, ScCard, fF);
      }
      lo += om * eo; lm += om * em;
${
    f.flakeEnv
        ? /* wgsl */ `
      le += om * envMirror(V, Vp, e, fF[2], ScCard, mirEnvDot);
`
        : ""
}
      if (speck) { lwS += om; } else { lw += om; }
    } }
    let nrm: f32 = vis / max(lc, 1.0);
    o.ord += nrm * lo; o.mir += nrm * lm; o.env += nrm * le;
    o.kept += nrm * lw; o.keptS += nrm * lwS; o.speckW += nrm * ls;
    o.cover += vis * min(lc, 1.0);
  }
  return o;
}
fn sparkleMeanField(l: FLight, Vp: vec3f, fF: mat3x3f, ScCard: mat2x2f, w: f32, oAl: ptr<function, vec3f>, mAl: ptr<function, vec3f>, oSp: ptr<function, vec3f>, mSp: ptr<function, vec3f>) {
  (*oAl) = vec3f(0.0); (*mAl) = vec3f(0.0); (*oSp) = vec3f(0.0); (*mSp) = vec3f(0.0);
  if (l.radA <= 0.0) { return; }
  let g: GLight = flightG(l);
  let e: Elem = sparkleDotMeanElem(fF, w);
  (*oAl) = elemOrders(g, l.Lp, Vp, e, ScCard, fF[0], fF[1], l.Tc, etaOrdFor(l.slot, 0.0));
  let sP: f32 = dot(uni.uNc * (l.Lp + Vp), fF[2]);
  let tr: f32 = 0.5 * (ScCard[0][0] + ScCard[1][1]);
  let sigQ: f32 = sqrt(tr + sq(sP * uni.uDotTauF) + sq(sP * SPARKLE_DOT_SIGS) + glitterIso2(uni.uDotD));
  (*mAl) = mirrorMeanField(g, l.Lp, Vp, fF[2], fF[0], fF[1], uni.uNc, sigQ, uni.uDotTilt, l.Tc, l.mir);
  if (uni.uSpeckType == 1) {
    let sigQs: f32 = sqrt(tr + sq(sP * uni.uDotTauF) + sq(sP * SPARKLE_DOT_SIGS) + glitterIso2(uni.uSpeckScale * uni.uDotD));
    (*oSp) = w * ringKernel(g, l.Lp, Vp, fF[2], fF[0], fF[1], uni.uSpeckInvD, 0.0, sigQs, uni.uDotDepth, uni.uNc, uni.uDotTilt, l.Tc,
                         etaOrdFor(l.slot, 2.0));
    (*mSp) = mirrorMeanField(g, l.Lp, Vp, fF[2], fF[0], fF[1], uni.uNc, sigQs, uni.uDotTilt, l.Tc, l.mir);
  }
}
fn sparkleSpeckCoverMean() -> f32 { return select(0.0, uni.uDotCover * uni.uSpeckArea, uni.uSpeckType == 0); }
fn sparkleEnvMean(V: vec3f, Vp: vec3f, fF: mat3x3f, ScCard: mat2x2f, mirEnvDot: vec3f, w: f32) -> vec3f {
  return envMirror(V, Vp, sparkleDotMeanElem(fF, w), fF[2], ScCard, mirEnvDot);
}
`;

const MAIN = (f: HoloFlags) => /* wgsl */ `
fn holoMain() {
  let X: vec3f = vWorldPos; let V: vec3f = normalize(uni.cameraPosition - X);
  let T: vec3f = normalize(vT); let B: vec3f = normalize(vB); let N: vec3f = normalize(vN);
  let p: vec2f = vUv * uni.uCardSizeMm;
  let F: Footprint = footprintOf(p);
  let dUv: vec4f = printUvDerivs(p);
  var sB: vec2f; var sC: vec2f; var SgB: mat2x2f; var SgC: mat2x2f;
  wavesSlope(uni.uWaveBoard, p, F,&sB,&SgB);
  wavesSlope(uni.uWaveCoat, p, F,&sC,&SgC);
  var sM: vec2f; var SgM: mat2x2f;
  bumpSlope(p, F,&sM,&SgM);
  if (uni.uBumpMode == 2) { sC += sM; SgC += SgM; } else { sB += sM; SgB += SgM; }
  sB += bowSlope(p);
  let snK: f32 = keySn(X, V, N);
  let fF: mat3x3f = frameFromSlope(T, B, N, sB - (1.0 / snK) * sC);
  let fC: mat3x3f = frameFromSlope(T, B, N, sB + sC);
  let hasKey: bool = uni.uKeyLight >= 0 && uni.uKeyLight < MAX_LIGHTS;
  let ik: i32 = clamp(uni.uKeyLight, 0, MAX_LIGHTS - 1);
  let Hk: vec3f = (select(reflect(-V, fF[2]), normalize(uni.uLightPos[ik] - X), hasKey)) + V;
  let qK: vec2f = vec2f(dot(Hk, fF[0]), dot(Hk, fF[1]));
  let fw: vec2f = fwidth(qK);
  let snF: f32 = max(dot(Hk, fF[2]), 1e-3);
  let s2px: vec2f = min(0.15915494 * fw * fw, vec2f(0.09 * snF * snF));
  let Rrel: mat3x3f = uni.uPrevCardRot * transpose(uni.uCardRot);
  let Xq: vec3f = vPrevWorldPos; let Vq: vec3f = normalize(uni.cameraPosition - Xq);
  let Hq: vec3f = (select(reflect(-Vq, Rrel * fF[2]), normalize(uni.uPrevLightPos[ik] - Xq), hasKey)) + Vq;
  var dq: vec2f = qK - vec2f(dot(Hq, Rrel * fF[0]), dot(Hq, Rrel * fF[1]));
  let dqn: f32 = length(dq);
  if (dqn > 0.2) { dq *= 0.2 / dqn; }
  let ScCard: mat2x2f = mat2x2f(s2px.x, 0.0, 0.0, s2px.y) + outer2(dq, dq) * (1.0 / 12.0) + snK * snK * SgB + SgC;
  let sig2Coat: f32 = SgB[0][0] + SgB[1][1] + SgC[0][0] + SgC[1][1];
  let pr: Print = printLayer(p, dUv);
  let wr: Wear = wearAt(p, F);
  let w: f32 = wr.mottle;
  let Nfp: f32 = 2.0 * F.area / (uni.uDotCell * uni.uDotCell);
  let wC: f32 = max(smoothstep(1.5, 6.0, Nfp), smoothstep(0.35, 0.5, F.sMaj / uni.uDotCell)); let keepA: f32 = 1.0 - wC;
  let Vp: vec3f = refractIn(V, fF[2], uni.uNc);
  let coIn: f32 = dot(fF[2], Vp);
  var SgA: mat2x2f; var sandId: vec3f;
  let eS: Elem = sparkleSandElem(p, F, fF,&SgA,&sandId);
  let eM: Elem = sparkleMatteElem(fF);
  let eH: Elem = sparkleHazeElem(fF, w);
  for (var k: i32 = 0; k < DISCRETE_LIGHTS; k++) { fl[k] = flightNone(); }
  var Lcoat: vec3f = vec3f(0.0); var Lpaper: vec3f = vec3f(0.0); var Ed: vec3f = vec3f(0.0);
  var sandL: vec3f = vec3f(0.0); var sandT: vec3f = vec3f(0.0);
  var hazeO: vec3f = vec3f(0.0); var hazeM: vec3f = vec3f(0.0);
  var mfOA: vec3f = vec3f(0.0); var mfMA: vec3f = vec3f(0.0); var mfSA: vec3f = vec3f(0.0); var mfZA: vec3f = vec3f(0.0);
  var mfO: vec3f = vec3f(0.0); var mfM: vec3f = vec3f(0.0); var mfS: vec3f = vec3f(0.0); var mfZ: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < MAX_LIGHTS; k++) {
    let i: i32 = uni.uLightOrder[k];
    if (i < 0) { break; }
    let g: GLight = lightSummary(i, X, V, fF[0], fF[1], fF[2]);
    if (g.A <= 0.0) { continue; }
    let Ti: f32 = coatT(fC[2], g.L, V);
    let Lp: vec3f = refractIn(g.L, fF[2], uni.uNc);
    let ciIn: f32 = dot(fF[2], Lp);
    let diff: vec3f = (g.rad * g.A / PI) * g.rgb;
    Lcoat += coatDirect(g, X, V, fC[2], uni.uCoatAlpha + wr.alphaAdd, wr.gloss, sig2Coat);
    if (k < DISCRETE_LIGHTS) { Lcoat += scratchLobe(g, V, fC, p, F, ScCard); }
    Lpaper += pr.W * pr.onWhite * diff;
    Ed += g.rad * g.A * g.rgb;
    let P0: vec3f = specProject(vec4f(1.0), g.spd);
    let P1d: vec3f = specProject(mirrorF1(uni.uDotDepth, uni.uNc, ciIn, coIn, uni.uEtaMir[i]), g.spd);
    let etaH: vec4f = etaOrdFor(i, 1.0);
    let disc: bool = k < DISCRETE_LIGHTS;
    let spS: f32 = uni.uNc * dot(Lp + Vp, select(eM.n, eS.n, disc));
    var ScS = ScCard;
    if (disc) { ScS += (spS * spS) * SgA; }
    var sd: vec3f;
    ${
        f.rectLtc
            ? /* wgsl */ `if (g.kind == 2) {
      if (disc) {
        sd = elemMirrorRect(g, X, V, eS, ScS, fF[0], fF[1], fF[2], spS / max(dot(fF[2], g.L + V), 1e-3), Ti, P0);
      } else {
        sd = elemMirrorRect(g, X, V, eM, ScS, fF[0], fF[1], fF[2], 1.0, Ti, P0);
      }
    } else `
            : ""
    }if (disc) {
      sd = elemMirror(g, Lp, Vp, eS, ScS, fF[0], fF[1], Ti, P0);
    } else {
      sd = elemMirror(g, Lp, Vp, eM, ScS, fF[0], fF[1], Ti, P0);
    }
    sandL += sd;
    sandT += sd * uni.uSpeckTint[clamp(g.spd, 0, 4)];
    if (uni.uHazeShare > 0.0) {
      let P1h: vec3f = specProject(mirrorF1(uni.uHazeDepth, uni.uNc, ciIn, coIn, etaH), g.spd);
      let mh: vec3f = mix(P0, P1h, eH.w);
      if (g.kind == 2) {
${
    f.rectExact
        ? /* wgsl */ `
        hazeO += elemOrdersRect(g, V, eH, ScCard, fF[0], fF[1], Ti, etaH);
`
        : /* wgsl */ `
        hazeO += elemOrders(g, Lp, Vp, eH, ScCard, fF[0], fF[1], Ti, etaH);
`
}
${
    f.rectLtc
        ? /* wgsl */ `
        hazeM += elemMirrorRect(g, X, V, eH, ScCard, fF[0], fF[1], fF[2], 1.0, Ti, mh);
`
        : /* wgsl */ `
        hazeM += elemMirror(g, Lp, Vp, eH, ScCard, fF[0], fF[1], Ti, mh);
`
}
      } else {
        hazeO += elemOrders(g, Lp, Vp, eH, ScCard, fF[0], fF[1], Ti, etaH);
        hazeM += elemMirror(g, Lp, Vp, eH, ScCard, fF[0], fF[1], Ti, mh);
      }
    }
    let l: FLight = flightMake(i, g, Lp, Ti, P1d, ScCard);
    if (wC > 0.0 || !disc) {
      var oAl: vec3f; var mAl: vec3f; var oSp: vec3f; var mSp: vec3f;
      sparkleMeanField(l, Vp, fF, ScCard, w,&oAl,&mAl,&oSp,&mSp);
      if (!disc) { mfOA += oAl; mfMA += mAl; mfSA += oSp; mfZA += mSp; }
      mfO += oAl; mfM += mAl; mfS += oSp; mfZ += mSp;
    }
    if (disc) { fl[min(k, DISCRETE_LIGHTS - 1)] = l; }
  }
  let mirEnvDot: vec3f = specProject(mirrorF1(uni.uDotDepth, uni.uNc, coIn, coIn, uni.uEtaEnv), 0);
  var sa: SparkleA;
  if (keepA > 0.0) { sa = sparkleA(p, F, fF, V, Vp, ScCard, keepA, w, mirEnvDot); } else {
    sa.ord = vec3f(0.0); sa.mir = vec3f(0.0); sa.env = vec3f(0.0);
    sa.kept = 0.0; sa.keptS = 0.0; sa.cover = 0.0; sa.speckW = 0.0;
  }
  let Cm: f32 = uni.uDotCover; let fs: f32 = uni.uSpeckArea;
  let aC: f32 = wC * Cm * (1.0 - fs); let sC2: f32 = wC * Cm * fs;
  let dotO: vec3f = sa.ord + sa.kept * mfOA + sa.keptS * mfSA + aC * mfO + sC2 * mfS;
  let dotM: vec3f = sa.mir + sa.kept * mfMA + sa.keptS * mfZA + aC * mfM + sC2 * mfZ;
  var speckEff = 0.0;
  if (uni.uSpeckType == 0) { speckEff = (1.0 - wC) * sa.speckW + wC * sparkleSpeckCoverMean(); }
  let coverEff: f32 = (1.0 - wC) * sa.cover + wC * Cm;
  let baseW: f32 = 1.0 - coverEff; let hz: f32 = uni.uHazeShare;
  let envIrrC: vec3f = envIrradiance(fC[2]);
  let P0e: vec3f = specProject(vec4f(1.0), 0);
  let spE: f32 = 2.0 * uni.uNc * max(dot(eS.n, Vp), 0.0);
  let envSand: vec3f = envMirror(V, Vp, eS, fF[2], ScCard + (spE * spE) * SgA, P0e);
  var envHazeM: vec3f = vec3f(0.0); var envHazeO: vec3f = vec3f(0.0);
  if (hz > 0.0) {
    envHazeM = envMirror(V, Vp, eH, fF[2], ScCard, mix(P0e, specProject(mirrorF1(uni.uHazeDepth, uni.uNc, coIn, coIn, uni.uEtaEnv), 0), eH.w));
${
    f.nb > 0
        ? /* wgsl */ `
    envHazeO = envDiffraction(V, eH, ScCard, fF[0], fF[1]);
`
        : ""
}
  }
  var envMean = vec3f(0.0);
  if (wC > 0.0 || FLAKE_ENV == 0) { envMean = sparkleEnvMean(V, Vp, fF, ScCard, mirEnvDot, w); }
  let litC: f32 = wC * Cm * (select(1.0 - fs, 1.0, uni.uSpeckType == 1));
${
    f.flakeEnv
        ? /* wgsl */ `
  let envDots: vec3f = sa.env + litC * envMean;
`
        : /* wgsl */ `
  let envDots: vec3f = (sa.kept + sa.keptS + litC) * envMean;
`
}
  var envDotsO: vec3f = vec3f(0.0);
${
    f.nb > 0
        ? /* wgsl */ `
  envDotsO = (sa.kept + wC * Cm * (1.0 - fs)) * envDiffraction(V, sparkleDotMeanElem(fF, w), ScCard, fF[0], fF[1]);
`
        : ""
}
  let envSpeck: vec3f = speckEff * envSand * uni.uSpeckTint[0];
  let Lce: vec3f = coatEnv(V, fC[2], sqrt(sq(uni.uCoatAlpha + wr.alphaAdd) + sig2Coat), wr.gloss);
  let Lpe: vec3f = pr.W * pr.onWhite * envIrrC / PI;
  let foilO: vec3f = dotO + envDotsO + baseW * hz * (hazeO + envHazeO);
  let foilZ: vec3f = dotM + speckEff * sandT + baseW * ((1.0 - hz) * sandL + hz * hazeM)
             + envDots + envSpeck + baseW * ((1.0 - hz) * envSand + hz * envHazeM);
  let tint: vec3f = (1.0 - pr.W) * pr.T2;
  var L: vec3f = Lcoat + Lce + Lpaper + Lpe + tint * (foilO + foilZ);
  L = mix(L, dustRadiance(Ed + envIrrC, V, fC[2]), wr.dust);
  fragColor = encodeCardCovered(L);
}
`;

export const glslChunks = true;

/** The Sparkle card shader by quality tier. */
export const wgsl = lazyShaders(TIER_KEYS, (key) => {
    const f = holoFlags(key as Tier);
    return cardModule(f, {
        uniforms: UNIFORMS,
        code: `${GLITTER(f)}${SPARKLE(f)}${MAIN(f)}`,
    });
});
