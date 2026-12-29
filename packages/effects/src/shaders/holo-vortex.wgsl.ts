// The card shader of HoloEffect's Vortex material (holospot engine/shaders/materials, MIT © 2026 Dmitry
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
    uInvD0: f32,
    uSwirlR: f32,
    uHand: f32,
    uBands: f32,
    uBandContrast: f32,
    uDepthNm: f32,
    uFanQ: f32,
    uNc: f32,
    uSigS: f32,
    uVortexOff: vec2f,
    uVortexFam: vec3f,`;

const MAIN = (f: HoloFlags) => /* wgsl */ `
const VORTEX_SIG_THETA: f32 = 0.00174533;
const VORTEX_SIG_FREL: f32 = 0.002;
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
fn vortexP(x: f32) -> f32 { return 0.5 * floor(x) + min(fract(x), 0.5); }
fn vortexFam(invD: f32) -> f32 {
  if (invD >= uni.uVortexFam.x) { return 0.0; }
  if (invD >= uni.uVortexFam.y) { return (uni.uVortexFam.x - invD) / max(uni.uVortexFam.x - uni.uVortexFam.y, 1e-12); }
  return 1.0 + clamp((uni.uVortexFam.y - invD) / max(uni.uVortexFam.y - uni.uVortexFam.z, 1e-12), 0.0, 1.0);
}
fn vortexElem(p: vec2f, F: Footprint, fF: mat3x3f, mottle: f32, band: ptr<function, f32>, xi: ptr<function, f32>) -> Elem {
  let c: vec2f = 0.5 * uni.uCardSizeMm * (1.0 + uni.uVortexOff);
  let d: vec2f = wrapDelta(p - c);
  let rl: f32 = length(d); let r: f32 = max(rl, 0.02);
  let rh: vec2f = select(vec2f(1.0, 0.0), d / rl, rl > 1e-6); let th: vec2f = vec2f(-rh.y, rh.x);
  let k: f32 = uni.uHand * uni.uSwirlR / r;
  let gc: vec2f = normalize(rh + k * th);
  let sPx: f32 = sqrt(0.5 * (F.S[0][0] + F.S[1][1]));
  let r2: f32 = r * r; let rs2: f32 = uni.uSwirlR * uni.uSwirlR;
  let sThPx: f32 = sqrt(1.0 / r2 + sq(uni.uSwirlR / (r2 + rs2))) * sPx;
  let sFPx: f32 = rs2 / (r * (r2 + rs2)) * sPx;
  let rb: f32 = max(uni.uSwirlR, 1.0);
  (*xi) = uni.uBands / TAU * (atan2(d.y, d.x) + uni.uHand * r / rb);
  let h: f32 = 0.5 * (uni.uBands / TAU) * sqrt(1.0 / r2 + 1.0 / (rb * rb)) * 2.50662827 * sPx;
  var I = select(0.0, 1.0, fract((*xi)) < 0.5);
  if (h >= 1e-4) { I = (vortexP((*xi) + h) - vortexP((*xi) - h)) / (2.0 * h); }
  (*band) = select(1.0, 1.0 - uni.uBandContrast * I, uni.uBands > 0.0);
  var e: Elem;
  e.n = fF[2];
  e.g = normalize(gc.x * fF[0] + gc.y * fF[1]);
  e.invD = uni.uInvD0 * sqrt(1.0 + k * k);
  e.hNm = uni.uDepthNm; e.nc = uni.uNc; e.sigS = uni.uSigS; e.tauF = 0.0; e.fanQ = uni.uFanQ;
  e.sigTheta = sqrt(VORTEX_SIG_THETA * VORTEX_SIG_THETA + sThPx * sThPx);
  e.sigFrel = sqrt(VORTEX_SIG_FREL * VORTEX_SIG_FREL + sFPx * sFPx);
  e.iso2 = 0.0;
  e.w = clamp((*band) * mottle, 0.0, 1.0);
  e.fam = vortexFam(e.invD);
  return e;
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
  var band: f32; var xi: f32;
  let e: Elem = vortexElem(p, F, fF, wr.mottle,&band,&xi);
  let Vp: vec3f = refractIn(V, fF[2], uni.uNc);
  let coIn: f32 = dot(fF[2], Vp);
  var Lc: vec3f = vec3f(0.0); var Lpap: vec3f = vec3f(0.0); var Lz: vec3f = vec3f(0.0); var Lo: vec3f = vec3f(0.0); var Ed: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < MAX_LIGHTS; k++) {
    let i: i32 = uni.uLightOrder[k];
    if (i < 0) { break; }
    let g: GLight = lightSummary(i, X, V, fF[0], fF[1], fF[2]);
    if (g.A <= 0.0) { continue; }
    let Ti: f32 = coatT(fC[2], g.L, V);
    let Lp: vec3f = refractIn(g.L, fF[2], uni.uNc);
    let eta: vec4f = etaOrdFor(i, e.fam);
    let mir: vec3f = mix(specProject(vec4f(1.0), g.spd),
                   specProject(mirrorF1(e.hNm, e.nc, dot(fF[2], Lp), coIn, uni.uEtaMir[i]), g.spd), e.w);
    var ord: vec3f; var zer: vec3f;
    if (g.kind == 2) {
${
    f.rectExact
        ? /* wgsl */ `
      ord = elemOrdersRect(g, V, e, ScCard, fF[0], fF[1], Ti, eta);
`
        : /* wgsl */ `
      ord = elemOrders(g, Lp, Vp, e, ScCard, fF[0], fF[1], Ti, eta);
`
}
${
    f.rectLtc
        ? /* wgsl */ `
      zer = elemMirrorRect(g, X, V, e, ScCard, fF[0], fF[1], fF[2], 1.0, Ti, mir);
`
        : /* wgsl */ `
      zer = elemMirror(g, Lp, Vp, e, ScCard, fF[0], fF[1], Ti, mir);
`
}
    } else {
      ord = elemOrders(g, Lp, Vp, e, ScCard, fF[0], fF[1], Ti, eta);
      zer = elemMirror(g, Lp, Vp, e, ScCard, fF[0], fF[1], Ti, mir);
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
  let mirEnv: vec3f = mix(specProject(vec4f(1.0), 0), specProject(mirrorF1(e.hNm, e.nc, coIn, coIn, uni.uEtaEnv), 0), e.w);
  Lz += envMirror(V, Vp, e, fF[2], ScCard, mirEnv);
${
    f.nb > 0
        ? /* wgsl */ `
  Lo += envDiffraction(V, e, ScCard, fF[0], fF[1]);
`
        : ""
}
  let tint: vec3f = (1.0 - pr.W) * pr.T2;
  let L: vec3f = mix(Lc + Lpap + tint * (Lz + Lo), dustRadiance(Ed + Ee, V, fC[2]), wr.dust);
  fragColor = encodeCardCovered(L);
}
`;

export const glslChunks = true;

/** The Vortex card shader by quality tier. */
export const wgsl = lazyShaders(TIER_KEYS, (key) => {
    const f = holoFlags(key as Tier);
    return cardModule(f, {
        uniforms: UNIFORMS,
        code: `${MAIN(f)}`,
    });
});
