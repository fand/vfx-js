// The card shader of HoloEffect's Nebula material (holospot engine/shaders/materials, MIT © 2026 Dmitry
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
    uBaseColor: vec3f,`;

const MAIN = (f: HoloFlags) => /* wgsl */ `
const NEBULA_FBAR: f32 = 0.092;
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
  let w: f32 = uni.uCoverage * wr.mottle;
  let Lf: f32 = f32(uni.uLayers);
  let c1: f32 = uni.uFlakeArea / (uni.uCell * uni.uCell);
  let cF: f32 = 1.0 - pow(max(1.0 - c1, 0.0), Lf);
  let Nfp: f32 = Lf / (uni.uCell * uni.uCell) * F.area;
  let wB: f32 = smoothstep(2.0, 8.0, Nfp); let wC: f32 = smoothstep(128.0, 256.0, Nfp);
  let Vp: vec3f = refractIn(V, fF[2], uni.uNc);
  let coIn: f32 = dot(fF[2], Vp);
  for (var k: i32 = 0; k < DISCRETE_LIGHTS; k++) { fl[k] = flightNone(); }
  var Lcoat: vec3f = vec3f(0.0); var Lpaper: vec3f = vec3f(0.0);
  var Eb: vec3f = vec3f(0.0);
  var Ed: vec3f = vec3f(0.0);
  var mfOA: vec3f = vec3f(0.0); var mfMA: vec3f = vec3f(0.0);
  var mfOB: vec3f = vec3f(0.0);
  var mfOall: vec3f = vec3f(0.0); var mfMall: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < MAX_LIGHTS; k++) {
    let i: i32 = uni.uLightOrder[k];
    if (i < 0) { break; }
    let g: GLight = lightSummary(i, X, V, fF[0], fF[1], fF[2]);
    if (g.A <= 0.0) { continue; }
    let Ti: f32 = coatT(fC[2], g.L, V);
    let Lp: vec3f = refractIn(g.L, fF[2], uni.uNc);
    let diff: vec3f = (g.rad * g.A / PI) * g.rgb;
    Lcoat += coatDirect(g, X, V, fC[2], uni.uCoatAlpha + wr.alphaAdd, wr.gloss, sig2Coat);
    if (k < DISCRETE_LIGHTS) { Lcoat += scratchLobe(g, V, fC, p, F, ScCard); }
    Lpaper += pr.W * pr.onWhite * diff;
    Eb += Ti * diff;
    Ed += g.rad * g.A * g.rgb;
    let P0: vec3f = specProject(vec4f(1.0), g.spd);
    let P1: vec3f = specProject(mirrorF1(uni.uDepthNm, uni.uNc, dot(fF[2], Lp), coIn, uni.uEtaMir[i]), g.spd);
    var l: FLight = flightMake(i, g, Lp, Ti, mix(P0, P1, w), ScCard);
    if (wB > 0.0 || k >= DISCRETE_LIGHTS) {
      var mo: vec3f; var mm: vec3f;
      glitterMeanField(l, Vp, fF, ScCard, w,&mo,&mm);
      l.ring = mo;
      if (k >= DISCRETE_LIGHTS) { mfOA += mo; mfMA += mm; }
      if (k >= DISCRETE_LIGHTS_B) { mfOB += mo; }
      mfOall += mo; mfMall += mm;
    }
    if (k < DISCRETE_LIGHTS) { fl[min(k, DISCRETE_LIGHTS - 1)] = l; }
  }
  let mirEnv: vec3f = mix(specProject(vec4f(1.0), 0), specProject(mirrorF1(uni.uDepthNm, uni.uNc, coIn, coIn, uni.uEtaEnv), 0), w);
  let ga: GlitterA = glitterA(p, F, fF, V, Vp, ScCard, 1.0 - wB, w, mirEnv);
  let below: f32 = 1.0 - ga.coverS;
  let bw: f32 = wB * below;
  var fOrd: vec3f = ga.ord + ga.kept * mfOA;
  var fMir: vec3f = ga.mir + ga.kept * mfMA;
  if (bw > 0.0) {
    var bOrd: vec3f = vec3f(0.0);
    if (wC < 1.0) {
      for (var k: i32 = 0; k < DISCRETE_LIGHTS_B; k++) { bOrd += glitterB(fl[k], Vp, fF, p, F, ScCard, wB, w, cF); }
      bOrd = below * bOrd + bw * cF * mfOB;
    }
    fOrd += mix(bOrd, below * cF * mfOall, wC);
    fMir += bw * cF * mfMall;
  }
  let baseW: f32 = (1.0 - wB) * (1.0 - ga.cover) + bw * (1.0 - cF);
  let fBase: vec3f = baseW * uni.uBaseColor * Eb;
  let envIrrC: vec3f = envIrradiance(fC[2]);
  var envMean = vec3f(0.0);
  if (bw > 0.0 || FLAKE_ENV == 0) { envMean = glitterEnvMean(V, Vp, fF, ScCard, mirEnv, w); }
${
    f.flakeEnv
        ? /* wgsl */ `
  let fEnv: vec3f = ga.env + bw * cF * envMean;
`
        : /* wgsl */ `
  let fEnv: vec3f = (ga.kept + bw * cF) * envMean;
`
}
  let fBaseEnv: vec3f = (1.0 - NEBULA_FBAR) * (1.0 - fresnelDiel(max(dot(fC[2], V), 0.0), 1.5)) * baseW * uni.uBaseColor * envIrrC / PI;
  let Lce: vec3f = coatEnv(V, fC[2], sqrt(sq(uni.uCoatAlpha + wr.alphaAdd) + sig2Coat), wr.gloss);
  let Lpe: vec3f = pr.W * pr.onWhite * envIrrC / PI;
  let tint: vec3f = (1.0 - pr.W) * pr.T2;
  let foil: vec3f = fOrd + fMir + fBase + fEnv + fBaseEnv;
  var L: vec3f = Lcoat + Lce + Lpaper + Lpe + tint * foil;
  L = mix(L, dustRadiance(Ed + envIrrC, V, fC[2]), wr.dust);
  fragColor = encodeCardCovered(L);
}
`;

export const glslChunks = true;

/** The Nebula card shader by quality tier. */
export const wgsl = lazyShaders(TIER_KEYS, (key) => {
    const f = holoFlags(key as Tier);
    return cardModule(f, {
        uniforms: UNIFORMS,
        code: `${GLITTER(f)}${MAIN(f)}`,
    });
});
