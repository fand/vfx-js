// The card shader of HoloEffect's Prism Rainbow material (holospot engine/shaders/materials, MIT © 2026 Dmitry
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
    uInvD: f32,
    uGDir: vec2f,
    uPattern: i32,
    uDepthNm: f32,
    uCoverage: f32,
    uFanQ: f32,
    uSigTheta: f32,
    uSigFrel: f32,
    uNc: f32,
    uSigS: f32,`;

const MAIN = (f: HoloFlags) => /* wgsl */ `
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
fn prismElem(p: vec2f, F: Footprint, fF: mat3x3f, mottle: f32) -> Elem {
  var gc: vec2f = uni.uGDir;
  var sigTh: f32 = uni.uSigTheta;
  if (uni.uPattern != 0) {
    let r: vec2f = p - 0.5 * uni.uCardSizeMm;
    let rl: f32 = length(r);
    let u: vec2f = select(r / rl, vec2f(1.0, 0.0), rl < 0.05);
    gc = select(vec2f(-u.y, u.x), u, (uni.uPattern == 1 || rl < 0.05));
    let sPx: f32 = sqrt(0.5 * (F.S[0][0] + F.S[1][1])) / max(rl, 0.5);
    sigTh = sqrt(uni.uSigTheta * uni.uSigTheta + sPx * sPx);
  }
  var e: Elem;
  e.n = fF[2];
  e.g = normalize(gc.x * fF[0] + gc.y * fF[1]);
  e.invD = uni.uInvD; e.hNm = uni.uDepthNm; e.nc = uni.uNc; e.sigS = uni.uSigS; e.tauF = 0.0; e.fanQ = uni.uFanQ;
  e.sigTheta = sigTh; e.sigFrel = uni.uSigFrel; e.iso2 = 0.0;
  e.w = clamp(uni.uCoverage * mottle, 0.0, 1.0);
  e.fam = 0.0;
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
  let e: Elem = prismElem(p, F, fF, wr.mottle);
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

/** The Prism Rainbow card shader by quality tier. */
export const wgsl = lazyShaders(TIER_KEYS, (key) => {
    const f = holoFlags(key as Tier);
    return cardModule(f, {
        uniforms: UNIFORMS,
        code: `${MAIN(f)}`,
    });
});
