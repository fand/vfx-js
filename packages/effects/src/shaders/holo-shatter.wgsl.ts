// The card shader of HoloEffect's Shattered Glass material (holospot engine/shaders/materials, MIT © 2026 Dmitry
// Kurash), one per quality tier. See _holo-card.wgsl.ts.
import type { Tier } from "../_holo/types.js";
import {
    cardModule,
    type HoloFlags,
    holoFlags,
    lazyShaders,
    TIER_KEYS,
} from "./_holo-card.wgsl.js";

const UNIFORMS = /* wgsl */ `
    uShardSize: f32,
    uShardJit: f32,
    uChords: f32,
    uShardTilt: f32,
    uChirp: f32,
    uRidgeH: f32,
    uRidgeW: f32,
    uCreaseShare: f32,
    uOrientK: i32,
    uInvDSet: vec3f,
    uDepthNm: f32,
    uCoverage: f32,
    uFanQ: f32,
    uNc: f32,
    uSigS: f32,
    uSeed: u32,`;

const MAIN = (f: HoloFlags) => /* wgsl */ `
const SALT_VOR: u32 = 0x3C6EF372u;
const SALT_NCH: u32 = 0x7F4A7C15u;
const SALT_CHORD: u32 = 0x2545F491u;
const SALT_A: u32 = 0x51ED270Bu;
const SALT_B: u32 = 0xA2F1C3D5u;
const SALT_CREASE: u32 = 0x68E31DA4u;
const SALT_DBG: u32 = 0x1B873593u;
fn keyKernels(X: vec3f, V: vec3f, T: vec3f, B: vec3f, Nf: vec3f, snK: f32, qK: ptr<function, vec2f>) -> mat2x2f {
  let key: bool = uni.uKeyLight >= 0 && uni.uKeyLight < MAX_LIGHTS;
  let ki: i32 = clamp(uni.uKeyLight, 0, MAX_LIGHTS - 1);
  let Lk: vec3f = select(reflect(-V, Nf), normalize(uni.uLightPos[ki] - X), key);
  (*qK) = vec2f(dot(Lk + V, T), dot(Lk + V, B));
  let w: vec2f = fwidth((*qK));
  let cap: f32 = 0.09 * snK * snK;
  var S: mat2x2f = mat2x2f(min(w.x * w.x / TAU, cap), 0.0, 0.0, min(w.y * w.y / TAU, cap));
  if (key) {
    let Rrel: mat3x3f = uni.uPrevCardRot * transpose(uni.uCardRot);
    let Hp: vec3f = normalize(uni.uPrevLightPos[ki] - vPrevWorldPos) + normalize(uni.cameraPosition - vPrevWorldPos);
    var dq: vec2f = (*qK) - vec2f(dot(Hp, Rrel * T), dot(Hp, Rrel * B));
    let l: f32 = length(dq);
    if (l > 0.2) { dq *= 0.2 / l; }
    S += outer2(dq, dq) * (1.0 / 12.0);
  }
  return S;
}
struct Vor {
  id: vec2i,
  nid: vec2i,
  dE: f32,
  e: vec2f,
  cOwn: vec2f,
  cNb: vec2f,
}
fn voronoiShards(p: vec2f) -> Vor {
  let S2: f32 = 2.0 * uni.uShardSize;
  let La: Lattice = latticeOf(mat2Diag(1.0), S2);
  let x: vec2f = La.Gi * p; let nn: vec2f = floor(x); let f: vec2f = x - nn;
  let n: vec2i = vec2i(nn);
  var V: Vor; var md: f32 = 8.0 * S2 * S2; var mr: vec2f = vec2f(0.0); var mg: vec2i = vec2i(0);
  for (var j: i32 = -1; j <= 1; j++) { for (var i: i32 = -1; i <= 1; i++) {
    let gi: vec2i = vec2i(i, j);
    let r: vec2f = La.G * (vec2f(gi) + 0.5 + uni.uShardJit * (rnd3(latticeCell(La, n + gi), uni.uSeed ^ SALT_VOR).xy - 0.5) - f);
    let d: f32 = dot(r, r);
    if (d < md) { md = d; mr = r; mg = gi; }
  } }
  V.id = latticeCell(La, n + mg); V.cOwn = p + mr;
  V.nid = V.id; V.e = vec2f(1.0, 0.0); V.cNb = V.cOwn;
  md = 8.0 * S2;
  for (var j: i32 = -uni.uVorR; j <= uni.uVorR; j++) { for (var i: i32 = -uni.uVorR; i <= uni.uVorR; i++) {
    let gi: vec2i = mg + vec2i(i, j);
    let r: vec2f = La.G * (vec2f(gi) + 0.5 + uni.uShardJit * (rnd3(latticeCell(La, n + gi), uni.uSeed ^ SALT_VOR).xy - 0.5) - f);
    let dr: vec2f = r - mr;
    if (dot(dr, dr) > 1e-6 * S2 * S2) {
      let e: vec2f = normalize(dr);
      let d: f32 = dot(0.5 * (mr + r), e);
      if (d < md) { md = d; V.nid = latticeCell(La, n + gi); V.e = e; V.cNb = p + r; }
    }
  } }
  V.dE = max(md, 0.0);
  return V;
}
fn chordCount(c: vec2i) -> i32 { return min(3, i32(floor(uni.uChords + rnd3(c, uni.uSeed ^ SALT_NCH).x))); }
fn chordOf(c: vec2i, k: i32, cF: vec2f, ck: ptr<function, vec2f>, nk: ptr<function, vec2f>) {
  let h: vec3f = rnd3(c, uni.uSeed ^ (SALT_CHORD + u32(k)));
  (*ck) = cF + 0.6 * uni.uShardSize * (h.xy - 0.5);
  let a: f32 = PI * h.z;
  (*nk) = vec2f(-sin(a), cos(a));
}
fn chordBits(c: vec2i, cF: vec2f, q: vec2f) -> u32 {
  let nc: i32 = chordCount(c);
  var bits: u32 = 0u;
  for (var k: i32 = 0; k < 3; k++) {
    if (k >= nc) { break; }
    var ck: vec2f; var nk: vec2f; chordOf(c, k, cF,&ck,&nk);
    if (dot(nk, q - ck) > 0.0) { bits |= 1u << u32(k); }
  }
  return bits;
}
fn creaseHeight(a: vec2i, ba: u32, b: vec2i, bb: u32) -> f32 {
  let swp: bool = a.x > b.x || (a.x == b.x && (a.y > b.y || (a.y == b.y && ba > bb)));
  let lo: vec2i = select(a, b, swp); let hi: vec2i = select(b, a, swp);
  let bl: u32 = select(ba, bb, swp); let bh: u32 = select(bb, ba, swp);
  let dd: vec2u = vec2u(hi - lo + vec2i(32)) & vec2u(63u);
  let h: vec3f = rnd3(lo, uni.uSeed ^ SALT_CREASE ^ (bl << 4u) ^ (bh << 8u) ^ (dd.x << 12u) ^ (dd.y << 18u));
  return select(0.0, uni.uRidgeH * h.y, h.x < uni.uCreaseShare);
}
struct Shard {
  id: vec2i,
  bits: u32,
  cF: vec2f,
  d: f32,
  e: vec2f,
  kind: i32,
  kC: i32,
  nid: vec2i,
  cNb: vec2f,
  nb: u32,
  H: f32,
}
fn shardAt(p: vec2f) -> Shard {
  let v: Vor = voronoiShards(p);
  var S: Shard;
  S.id = v.id; S.cF = v.cOwn; S.nid = v.nid; S.cNb = v.cNb;
  let nc: i32 = chordCount(v.id);
  var bits: u32 = 0u; var dC: f32 = 1e9; var sC: f32 = 1.0; var nC: vec2f = vec2f(1.0, 0.0); var kC: i32 = 0;
  for (var k: i32 = 0; k < 3; k++) {
    if (k >= nc) { break; }
    var ck: vec2f; var nk: vec2f; chordOf(v.id, k, v.cOwn,&ck,&nk);
    let s: f32 = dot(nk, p - ck);
    if (s > 0.0) { bits |= 1u << u32(k); }
    if (abs(s) < dC) { dC = abs(s); sC = s; nC = nk; kC = k; }
  }
  S.bits = bits; S.kC = kC;
  if (dC < v.dE) {
    S.kind = 1; S.d = dC; S.e = select(nC, -nC, sC > 0.0);
    S.nb = bits ^ (1u << u32(kC));
    S.H = creaseHeight(S.id, S.bits, S.id, S.nb);
  } else {
    S.kind = 0; S.d = v.dE; S.e = v.e;
    S.nb = chordBits(v.nid, v.cNb, p + v.dE * v.e);
    S.H = creaseHeight(S.id, S.bits, v.nid, S.nb);
  }
  return S;
}
fn shardElem(id: vec2i, bits: u32, cS: vec2f, p: vec2f, extraSlope: vec2f, fF: mat3x3f, mottle: f32) -> Elem {
  let salt: u32 = uni.uSeed ^ (bits << 4u);
  let a: vec3f = rnd3(id, salt ^ SALT_A); let b: vec3f = rnd3(id, salt ^ SALT_B);
  let th: f32 = select(a.x * PI, (floor(a.x * f32(uni.uOrientK)) + 0.5) * PI / f32(uni.uOrientK), uni.uOrientK > 0);
  let gc: vec2f = vec2f(cos(th), sin(th));
  let gCard: vec3f = gc.x * fF[0] + gc.y * fF[1];
  let s: vec2f = uni.uShardTilt * gauss2(a.yz) + extraSlope;
  let f: i32 = min(i32(b.x * 3.0), 2);
  var e: Elem;
  e.n = normalize(fF[2] - s.x * fF[0] - s.y * fF[1]);
  e.g = normalize(gCard - e.n * dot(gCard, e.n));
  e.invD = uni.uInvDSet[f] * (1.0 + uni.uChirp * (b.y - 0.5) * dot(p - cS, gc) / uni.uShardSize);
  e.hNm = uni.uDepthNm; e.nc = uni.uNc; e.sigS = uni.uSigS; e.tauF = 0.002; e.fanQ = uni.uFanQ;
  e.sigTheta = 0.0; e.sigFrel = 0.0;
  e.iso2 = sq(0.44 * 0.55 / (uni.uShardSize * 1000.0));
  e.w = clamp(clamp(uni.uCoverage + 0.2 * (b.z - 0.5), 0.0, 1.0) * mottle, 0.0, 1.0);
  e.fam = f32(f);
  return e;
}
fn ghNode(k: i32, x: ptr<function, f32>, w: ptr<function, f32>) {
  if (uni.uGhB >= 4) {
    let X4: vec4f = vec4f(-2.3344142, -0.7419637, 0.7419637, 2.3344142);
    let W4: vec4f = vec4f(0.0458758, 0.4541242, 0.4541242, 0.0458758);
    (*x) = X4[k]; (*w) = W4[k];
  } else {
    (*x) = select(1.0, -1.0, k == 0); (*w) = 0.5;
  }
}
fn nodeElem(S: Shard, k: i32, sE: f32, nb: u32, p: vec2f, fF: mat3x3f, mottle: f32, wk: ptr<function, f32>, own: ptr<function, bool>) -> Elem {
  var xk: f32; ghNode(k, &xk, wk);
  let W: f32 = max(uni.uRidgeW, 1e-6);
  let dk: f32 = S.d + xk * sE; let ad: f32 = abs(dk); let u: f32 = ad / W;
  let dh: f32 = select(0.0, -4.0 * S.H * ad / (W * W) * (1.0 - u * u), u < 1.0);
  (*own) = dk >= 0.0;
  let slope: vec2f = dh * (select(S.e, -S.e, (*own)));
  if ((*own)) { return shardElem(S.id, S.bits, S.cF, p, slope, fF, mottle); }
  return shardElem(select(S.nid, S.id, S.kind == 1), nb, select(S.cNb, S.cF, S.kind == 1), p, slope, fF, mottle);
}
fn shardMirror(g: GLight, X: vec3f, V: vec3f, Lp: vec3f, Vp: vec3f, e: Elem, ScCard: mat2x2f, fF: mat3x3f, kTilt: f32, Ti: f32, mir: vec3f) -> vec3f {
${
    f.rectLtc
        ? /* wgsl */ `
  if (g.kind == 2) { return elemMirrorRect(g, X, V, e, ScCard, fF[0], fF[1], fF[2], kTilt, Ti, mir); }
`
        : ""
}
  return elemMirror(g, Lp, Vp, e, ScCard, fF[0], fF[1], Ti, mir);
}
fn shardOrders(g: GLight, Lp: vec3f, Vp: vec3f, e: Elem, ScCard: mat2x2f, fF: mat3x3f, Ti: f32, eta: vec4f) -> vec3f {
  return elemOrders(g, Lp, Vp, e, ScCard, fF[0], fF[1], Ti, eta);
}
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
  var qK: vec2f;
  let ScCard: mat2x2f = keyKernels(X, V, T, B, fF[2], snK,&qK) + snK * snK * SgB + SgC;
  let sig2: f32 = SgB[0][0] + SgB[1][1] + SgC[0][0] + SgC[1][1];
  let pr: Print = printLayer(p, dUv);
  let wr: Wear = wearAt(p, F);
  let S: Shard = shardAt(p);
  let sE: f32 = sigmaAlong(F, S.e);
  let edge: bool = S.d <= max(uni.uRidgeW, 0.0) + 3.0 * sE;
  let nGh: i32 = min(uni.uGhB, 4);
  let eo: Elem = shardElem(S.id, S.bits, S.cF, p, vec2f(0.0), fF, wr.mottle);
  let Vp: vec3f = refractIn(V, fF[2], uni.uNc);
  let coIn: f32 = dot(fF[2], Vp);
  var nbits: vec4u = vec4u(S.nb);
  if (edge && S.kind == 0) {
    for (var n: i32 = 0; n < 4; n++) { if (n >= nGh) { break; }
      var xn: f32; var wn: f32; ghNode(n,&xn,&wn);
      if (S.d + xn * sE < 0.0) { nbits[n] = chordBits(S.nid, S.cNb, p - xn * sE * S.e); }
    }
  }
  var Lc: vec3f = vec3f(0.0); var Lpap: vec3f = vec3f(0.0); var Lz: vec3f = vec3f(0.0); var Lo: vec3f = vec3f(0.0); var Ed: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < MAX_LIGHTS; k++) {
    let i: i32 = uni.uLightOrder[k];
    if (i < 0) { break; }
    let g: GLight = lightSummary(i, X, V, fF[0], fF[1], fF[2]);
    if (g.A <= 0.0) { continue; }
    let Ti: f32 = coatT(fC[2], g.L, V);
    let Lp: vec3f = refractIn(g.L, fF[2], uni.uNc);
    let ciIn: f32 = dot(fF[2], Lp);
    let P0: vec3f = specProject(vec4f(1.0), g.spd);
    let P1: vec3f = specProject(mirrorF1(uni.uDepthNm, uni.uNc, ciIn, coIn, uni.uEtaMir[i]), g.spd);
    let kTilt: f32 = uni.uNc * (ciIn + coIn) / max(dot(fF[2], g.L + V), 1e-3);
    var ord: vec3f = vec3f(0.0); var zer: vec3f = vec3f(0.0);
    if (edge && k < DISCRETE_LIGHTS) {
      for (var n: i32 = 0; n < 4; n++) { if (n >= nGh) { break; }
        var wn: f32; var own: bool;
        let en: Elem = nodeElem(S, n, sE, nbits[n], p, fF, wr.mottle,&wn,&own);
        ord += wn * shardOrders(g, Lp, Vp, en, ScCard, fF, Ti, etaOrdFor(i, en.fam));
        zer += wn * shardMirror(g, X, V, Lp, Vp, en, ScCard, fF, kTilt, Ti, mix(P0, P1, en.w));
      }
    } else {
      ord = shardOrders(g, Lp, Vp, eo, ScCard, fF, Ti, etaOrdFor(i, eo.fam));
      zer = shardMirror(g, X, V, Lp, Vp, eo, ScCard, fF, kTilt, Ti, mix(P0, P1, eo.w));
    }
    Lc += coatDirect(g, X, V, fC[2], uni.uCoatAlpha + wr.alphaAdd, wr.gloss, sig2);
    if (k < DISCRETE_LIGHTS) { Lc += scratchLobe(g, V, fC, p, F, ScCard); }
    Lpap += pr.W * pr.onWhite * (g.rad * g.A / PI) * g.rgb;
    Lz += zer;
    Lo += ord;
    Ed += g.rad * g.A * g.rgb;
  }
  let Ee: vec3f = envIrradiance(fC[2]);
  Lc += coatEnv(V, fC[2], sqrt(sq(uni.uCoatAlpha + wr.alphaAdd) + sig2), wr.gloss);
  Lpap += pr.W * pr.onWhite * Ee / PI;
  let P0e: vec3f = specProject(vec4f(1.0), 0);
  let P1e: vec3f = specProject(mirrorF1(uni.uDepthNm, uni.uNc, coIn, coIn, uni.uEtaEnv), 0);
  if (edge) {
    var wOwn: f32 = 0.0;
    for (var n: i32 = 0; n < 4; n++) { if (n >= nGh) { break; }
      var wn: f32; var own: bool;
      let en: Elem = nodeElem(S, n, sE, nbits[n], p, fF, wr.mottle,&wn,&own);
      Lz += wn * envMirror(V, Vp, en, fF[2], ScCard, mix(P0e, P1e, en.w));
      if (own) { wOwn += wn; }
    }
${
    f.nb > 0
        ? /* wgsl */ `
    if (wOwn > 0.0) { Lo += wOwn * envDiffraction(V, eo, ScCard, fF[0], fF[1]); }
    if (wOwn < 1.0) {
      let eNb: Elem = shardElem(select(S.nid, S.id, S.kind == 1), S.nb, select(S.cNb, S.cF, S.kind == 1), p, vec2f(0.0), fF, wr.mottle);
      Lo += (1.0 - wOwn) * envDiffraction(V, eNb, ScCard, fF[0], fF[1]);
    }
`
        : ""
}
  } else {
    Lz += envMirror(V, Vp, eo, fF[2], ScCard, mix(P0e, P1e, eo.w));
${
    f.nb > 0
        ? /* wgsl */ `
    Lo += envDiffraction(V, eo, ScCard, fF[0], fF[1]);
`
        : ""
}
  }
  let tint: vec3f = (1.0 - pr.W) * pr.T2;
  let L: vec3f = mix(Lc + Lpap + tint * (Lz + Lo), dustRadiance(Ed + Ee, V, fC[2]), wr.dust);
  fragColor = encodeCardCovered(L);
}
`;

export const glslChunks = true;

/** The Shattered Glass card shader by quality tier. */
export const wgsl = lazyShaders(TIER_KEYS, (key) => {
    const f = holoFlags(key as Tier);
    return cardModule(f, {
        uniforms: UNIFORMS,
        code: `${MAIN(f)}`,
    });
});
