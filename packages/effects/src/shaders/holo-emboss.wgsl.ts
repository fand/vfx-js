// The card shader of HoloEffect's Foil Emboss material (holospot engine/shaders/materials, MIT © 2026 Dmitry
// Kurash), one per quality tier, with and without the paper ground. See _holo-card.wgsl.ts.
import type { Tier } from "../_holo/types.js";
import {
    cardModule,
    type HoloFlags,
    holoFlags,
    lazyShaders,
    TIER_KEYS,
} from "./_holo-card.wgsl.js";

const UNIFORMS = /* wgsl */ `
    uPaperOn: i32,
    uPaperMap: vec4f,
    uPaperRgb: vec3f,
    uPaperBrdf: vec4f,
    uPaperPat: vec4f,
    uPaperBump: i32,
    uPaperCard: i32,
    uEmbExposure: f32,
    uPrintK: vec4f,
    uLogoOn: i32,
    uLogoMap: vec4f,
    uLogoXf: vec4f,
    uLogoW: f32,
    uRelief: vec4f,
    uRelProfile: i32,
    uFoilType: i32,
    uInvD: f32,
    uGDir: vec2f,
    uDepthNm: f32,
    uFanQ: f32,
    uSigTheta: f32,
    uSigFrel: f32,
    uNc: f32,
    uSigS: f32,
    uFoil: vec4f,
    uFoilBump: f32,
    uSeed: u32,`;

const PAPER = (f: HoloFlags) => /* wgsl */ `
var<private> gPrint: vec3f = vec3f(1.0);
fn printTint(uv: vec2f, dx: vec2f, dy: vec2f) -> vec3f {
  if (uni.uPrintK.x < 0.5) { return vec3f(1.0); }
  let c: vec4f = holoPrintSample(clamp(uv, vec2f(0.0), vec2f(1.0)), dx, dy);
  return mix(vec3f(1.0), c.rgb, clamp(c.a * uni.uPrintK.y, 0.0, 1.0));
}
struct Paper {
  s: vec2f,
  S: mat2x2f,
  a: f32,
  hn: f32,
  hs: f32,
  hl: f32,
  trans: f32,
}
fn paperNoise(p: vec2f, cell: f32, salt: u32) -> f32 {
  let La: Lattice = latticeOf(mat2Diag(1.0), cell);
  let c: vec2f = La.Gi * p; let i: vec2f = floor(c); let f: vec2f = c - i; let u: vec2f = f * f * (3.0 - 2.0 * f);
  let k: vec2i = vec2i(i);
  let a: f32 = rnd3(latticeCell(La, k), salt).x; let b: f32 = rnd3(latticeCell(La, k + vec2i(1, 0)), salt).x;
  let e: f32 = rnd3(latticeCell(La, k + vec2i(0, 1)), salt).x; let d: f32 = rnd3(latticeCell(La, k + vec2i(1, 1)), salt).x;
  return 2.0 * mix(mix(a, b, u.x), mix(e, d, u.x), u.y) - 1.0;
}
fn paperLayer(p: vec2f, F: Footprint, Q: mat2x2f, o: vec2f, s: ptr<function, vec2f>, S: ptr<function, mat2x2f>, a: ptr<function, f32>, h: ptr<function, f32>, hv: ptr<function, f32>, hc: ptr<function, f32>) {
  let M: mat2x2f = transpose(Q) * uni.uPaperMap.x;
  let uv: vec2f = M * p + o;
  let gMaj: vec2f = M * ((2.50662827 * F.sMaj) * F.eMaj);
  let gMin: vec2f = M * ((2.50662827 * F.sMin) * vec2f(-F.eMaj.y, F.eMaj.x));
  let m: vec4f = textureSampleGrad(uPaperMom, uPaperMomSampler, upUv(uv), upGrad(gMaj), upGrad(gMin));
  let x: vec4f = textureSampleGrad(uPaperAux, uPaperAuxSampler, upUv(uv), upGrad(gMaj), upGrad(gMin));
  (*hc) = textureSampleGrad(uPaperAux, uPaperAuxSampler, upUv(uv), upGrad(6.0 * gMaj), upGrad(6.0 * gMin)).z;
  let vxx: f32 = max(m.z - m.x * m.x, 0.0); let vyy: f32 = max(m.w - m.y * m.y, 0.0); let c: f32 = sqrt(vxx * vyy);
  let vxy: f32 = clamp(x.x - m.x * m.y, -c, c);
  let k: f32 = uni.uPaperMap.y;
  (*s) = k * (Q * m.xy);
  (*S) = (k * k) * (Q * mat2x2f(vxx, vxy, vxy, vyy) * transpose(Q));
  (*a) = x.y;
  (*h) = x.z;
  (*hv) = max(x.w - x.z * x.z, 0.0);
}
fn paperSine(f: vec2f, A: f32, ph: f32, p: vec2f, F: Footprint, s: ptr<function, vec2f>, S: ptr<function, mat2x2f>, h: ptr<function, f32>) {
  let G: f32 = exp(-19.7392088 * dot(f, F.S * f));
  let arg: f32 = TAU * fract(dot(f, p) + ph);
  let gA: vec2f = TAU * A * f;
  (*s) += -G * sin(arg) * gA;
  (*S) += 0.5 * (1.0 - G * G) * outer2(gA, gA);
  (*h) += G * A * cos(arg);
}
fn paperAt(p: vec2f, F: Footprint) -> Paper {
  var P: Paper;
  P.s = vec2f(0.0); P.S = mat2Diag(0.0); P.a = 1.0; P.hn = 0.0; P.hs = 0.0; P.hl = 0.0; P.trans = 1.0;
  let pxMm: f32 = sqrt(max(F.sMaj * F.sMin, 1e-14)) * 2.50662827;
  let strength: f32 = uni.uPaperPat.z;
  let hUnit: f32 = max(uni.uPaperMap.z, 1e-6);
  if (uni.uPaperOn == 1) {
    var s0: vec2f; var S0: mat2x2f; var a0: f32; var h0: f32; var v0: f32; var c0: f32;
    paperLayer(p, F, mat2Diag(1.0), vec2f(0.0),&s0,&S0,&a0,&h0,&v0,&c0);
${
    f.paperLayers >= 2
        ? /* wgsl */ `
    var s1: vec2f; var S1: mat2x2f; var a1: f32; var h1: f32; var v1: f32; var c1: f32;
    paperLayer(p, F, 1.3127 * mat2x2f(0.83205, -0.5547, 0.5547, 0.83205), vec2f(0.371, 0.619),&s1,&S1,&a1,&h1,&v1,&c1);
    P.s = 0.70710678 * (s0 + s1); P.S = 0.5 * (S0 + S1);
    P.hn = 0.70710678 * (h0 + h1); P.hs = sqrt(0.5 * (v0 + v1));
    P.hl = 0.70710678 * (h0 + h1 - c0 - c1);
    P.a = 1.0 + uni.uPaperMap.w * 0.70710678 * (a0 + a1);
`
        : /* wgsl */ `
    P.s = s0; P.S = S0; P.hn = h0; P.hs = sqrt(v0); P.hl = h0 - c0; P.a = 1.0 + uni.uPaperMap.w * a0;
`
}
  }
  let hOn: f32 = clamp(hUnit / 0.002, 0.0, 1.0);
  P.hn *= hOn; P.hs *= hOn;
  P.hl *= hOn * (1.0 - smoothstep(0.04, 0.2, pxMm));
  let stock: i32 = i32(uni.uPaperPat.x + 0.5);
  var hPat: f32 = 0.0;
  if (stock == 3) {
    var sP: vec2f = vec2f(0.0); var SP: mat2x2f = mat2Diag(0.0);
    let A: f32 = 0.0032 * strength;
    paperSine(vec2f(0.0, 1.0 / 0.95), A, 0.0, p, F,&sP,&SP,&hPat);
    paperSine(vec2f(0.0, 2.0 / 0.95), 0.25 * A, 0.13, p, F,&sP,&SP,&hPat);
    var xc: f32 = p.x - 25.0 * floor(p.x / 25.0 + 0.5) - 6.0;
    xc -= 25.0 * floor(xc / 25.0 + 0.5);
    let w: f32 = 0.3; let sx: f32 = sqrt(max(F.S[0][0], 0.0)); let we: f32 = sqrt(w * w + sx * sx); let Ac: f32 = 0.004 * strength * w / we;
    let g: f32 = exp(-0.5 * xc * xc / (we * we));
    sP.x += -Ac * g * xc / (we * we);
    hPat += Ac * g;
    P.s += sP; P.S += SP;
    P.a *= 1.0 - 2.5 * (hPat / 0.004) * 0.006 * strength;
  } else if (stock == 4) {
    var sP: vec2f = vec2f(0.0); var SP: mat2x2f = mat2Diag(0.0);
    let A: f32 = 0.0035 * strength; let k1: f32 = 1.0 / 0.42; let k2: f32 = 0.5 / 0.42;
    paperSine(vec2f(0.0, k1), A, 0.0, p, F,&sP,&SP,&hPat);
    paperSine(vec2f(k1, 0.0), A, 0.25, p, F,&sP,&SP,&hPat);
    paperSine(vec2f(k2, k1), 0.3 * A, 0.0, p, F,&sP,&SP,&hPat);
    paperSine(vec2f(-k2, k1), 0.3 * A, 0.0, p, F,&sP,&SP,&hPat);
    paperSine(vec2f(k1, k2), 0.3 * A, 0.25, p, F,&sP,&SP,&hPat);
    paperSine(vec2f(k1, -k2), 0.3 * A, 0.25, p, F,&sP,&SP,&hPat);
    P.s += sP; P.S += SP;
  }
  P.hn += hPat / (hUnit + 0.003 * strength);
  var form: f32 = 0.0;
  {
    let seed: u32 = u32(uni.uPaperPat.w) * 0x9E37u;
    form += 0.50 * smoothstep(1.0, 2.5, 4.0 / pxMm) * paperNoise(p, 4.0, seed ^ 0xF0A10000u);
    form += 0.33 * smoothstep(1.0, 2.5, 1.8 / pxMm) * paperNoise(p, 1.8, seed ^ 0xF0A20000u);
    form += 0.17 * smoothstep(1.0, 2.5, 0.8 / pxMm) * paperNoise(p, 0.8, seed ^ 0xF0A30000u);
  }
  let fc: f32 = uni.uPaperPat.y;
  P.a *= 1.0 + 0.07 * fc * form;
  P.trans = clamp(1.0 - 0.6 * fc * form, 0.2, 2.0);
  P.a = max(P.a, 0.05);
  return P;
}
fn paperOrenNayar(n: vec3f, L: vec3f, V: vec3f, sig: f32) -> f32 {
  let s2: f32 = sig * sig;
  let A: f32 = 1.0 - 0.5 * s2 / (s2 + 0.33); let B: f32 = 0.45 * s2 / (s2 + 0.09);
  let cl: f32 = clamp(dot(n, L), 1e-4, 1.0); let cv: f32 = clamp(dot(n, V), 1e-4, 1.0);
  let lt: vec3f = L - n * cl; let vt: vec3f = V - n * cv;
  let cphi: f32 = max(dot(lt, vt), 0.0) * inverseSqrt(max(dot(lt, lt) * dot(vt, vt), 1e-12));
  let sinA: f32 = sqrt(max(1.0 - min(cl, cv) * min(cl, cv), 0.0));
  let cb: f32 = max(cl, cv); let tanB: f32 = sqrt(max(1.0 - cb * cb, 0.0)) / cb;
  return A + B * cphi * sinA * tanB;
}
fn paperDirect(g: GLight, X: vec3f, V: vec3f, Nmac: vec3f, n: vec3f, P: Paper, sig2: f32, vis: f32, alb: f32, sheenK: f32) -> vec3f {
  if (g.A <= 0.0 || vis <= 0.0) { return vec3f(0.0); }
  let cM: f32 = max(dot(Nmac, g.L), 1e-3);
  let Esr: f32 = g.rad * g.A / cM;
  let tr: f32 = uni.uPaperBrdf.w * P.trans;
  let w: f32 = 0.35 * tr;
  let cm: f32 = dot(n, g.L);
  let wrapped: f32 = max(cm + w, 0.0) / (1.0 + w);
  if (wrapped <= 0.0 && dot(n, V) <= 0.0) { return vec3f(0.0); }
  let graze: f32 = 1.0 - smoothstep(0.08, 0.6, cM);
  var ms: f32 = clamp(1.0 + graze * 0.45 * (1.0 - 0.6 * tr) * P.hl, 0.25, 1.5);
  let sgU: f32 = sqrt(max(0.5 * (P.S[0][0] + P.S[1][1]), 1e-8));
  let aS: f32 = cM / max(sgU * 1.41421356 * sqrt(max(1.0 - cM * cM, 1e-6)), 1e-6);
  let lam: f32 = select(0.0, (1.0 - 1.259 * aS + 0.396 * aS * aS) / (3.535 * aS + 2.181 * aS * aS), aS < 1.6);
  ms *= 1.0 / (1.0 + lam);
  let diff: vec3f = uni.uPaperRgb * gPrint * alb * (Esr * wrapped * ms * paperOrenNayar(n, g.L, V, uni.uPaperBrdf.x) / PI) * g.rgb;
  let sheen: vec3f = coatDirect(g, X, V, n, uni.uPaperBrdf.z, uni.uPaperBrdf.y * sheenK, sig2);
  return vis * (diff + sheen);
}
fn paperEnv(V: vec3f, n: vec3f, sig2: f32, ao: f32, alb: f32, sheenK: f32) -> vec3f {
  let diff: vec3f = uni.uPaperRgb * gPrint * alb * envIrradiance(n) / PI;
  let sheen: vec3f = coatEnv(V, n, sqrt(sq(uni.uPaperBrdf.z) + sig2), uni.uPaperBrdf.y * sheenK);
  return ao * diff + mix(1.0, ao, 0.7) * sheen;
}
`;

const EMBOSS = /* wgsl */ `
const DOME_U0: f32 = 0.28;
const DOME_WALL: f32 = 0.45;
const BEVEL_R: f32 = 0.2;
/*DEFINE EMB_OFF (uLogoOn == 0)*/
fn logoCentre() -> vec2f { return 0.5 * uni.uCardSizeMm + uni.uLogoXf.xy; }
fn logoLocal(p: vec2f) -> vec2f {
  let d: vec2f = wrapDelta(p - logoCentre());
  return vec2f(d.x * uni.uLogoXf.z + d.y * uni.uLogoXf.w, -d.x * uni.uLogoXf.w + d.y * uni.uLogoXf.z);
}
fn logoToCard(v: vec2f) -> vec2f { return vec2f(v.x * uni.uLogoXf.z - v.y * uni.uLogoXf.w, v.x * uni.uLogoXf.w + v.y * uni.uLogoXf.z); }
fn logoUvOf(q: vec2f) -> vec2f { return q / (uni.uLogoW * uni.uLogoMap.xy) + 0.5; }
fn logoLod(F: Footprint) -> f32 {
  let texelMm: f32 = max(uni.uLogoMap.z * uni.uLogoW, 1e-6);
  return max(log2(max(2.50662827 * F.sMaj, 1e-6) / texelMm), 0.0);
}
fn logoFetch(p: vec2f, lod: f32) -> vec2f {
  if ((uni.uLogoOn == 0)) { return vec2f(-1e3, 0.0); }
  let uv: vec2f = logoUvOf(logoLocal(p)); let uc: vec2f = clamp(uv, vec2f(0.0), vec2f(1.0));
  let t: vec4f = textureSampleLevel(uLogoTex, uLogoTexSampler, upUv(uc), lod);
  let ex: f32 = length((uv - uc) * uni.uLogoMap.xy);
  return vec2f((t.r - ex) * uni.uLogoW, select(t.a * uni.uLogoW * uni.uLogoW, 0.0, ex > 0.0));
}
fn logoDist(p: vec2f, lod: f32) -> f32 { return logoFetch(p, lod).x; }
struct LogoS {
  d: f32,
  g: vec2f,
  u: f32,
  gu: vec2f,
}
fn logoSample(p: vec2f, F: Footprint, wantGu: bool) -> LogoS {
  var s: LogoS;
  s.d = -1e3; s.g = vec2f(1.0, 0.0); s.u = 0.0; s.gu = vec2f(0.0);
  if ((uni.uLogoOn == 0)) { return s; }
  let q: vec2f = logoLocal(p); let uv: vec2f = logoUvOf(q); let uc: vec2f = clamp(uv, vec2f(0.0), vec2f(1.0));
  let sc: vec2f = 1.0 / (uni.uLogoW * uni.uLogoMap.xy);
  let eMaj: vec2f = (2.50662827 * F.sMaj) * F.eMaj; let eMin: vec2f = (2.50662827 * F.sMin) * vec2f(-F.eMaj.y, F.eMaj.x);
  let gx: vec2f = sc * vec2f(eMaj.x * uni.uLogoXf.z + eMaj.y * uni.uLogoXf.w, -eMaj.x * uni.uLogoXf.w + eMaj.y * uni.uLogoXf.z);
  let gy: vec2f = sc * vec2f(eMin.x * uni.uLogoXf.z + eMin.y * uni.uLogoXf.w, -eMin.x * uni.uLogoXf.w + eMin.y * uni.uLogoXf.z);
  let t: vec4f = textureSampleGrad(uLogoTex, uLogoTexSampler, upUv(uc), upGrad(gx), upGrad(gy));
  let ex: vec2f = (uv - uc) * uni.uLogoMap.xy;
  let exl: f32 = length(ex);
  var gL: vec2f = t.gb;
  if (exl > 0.0) { gL = normalize(mix(gL, -ex / exl, clamp(exl * 40.0, 0.0, 1.0))); }
  let glen: f32 = length(gL);
  if (glen > 1.0) { gL /= glen; }
  s.d = (t.r - exl) * uni.uLogoW;
  s.g = logoToCard(gL);
  s.u = select(t.a * uni.uLogoW * uni.uLogoW, 0.0, exl > 0.0);
  if (wantGu && exl <= 0.0) {
    let lod: f32 = logoLod(F);
    let tx: vec2f = vec2f(uni.uLogoMap.z / uni.uLogoMap.x, 0.0); let ty: vec2f = vec2f(0.0, uni.uLogoMap.z / uni.uLogoMap.y);
    let du: f32 = textureSampleLevel(uLogoTex, uLogoTexSampler, upUv(uc + tx), lod).a - textureSampleLevel(uLogoTex, uLogoTexSampler, upUv(uc - tx), lod).a;
    let dv: f32 = textureSampleLevel(uLogoTex, uLogoTexSampler, upUv(uc + ty), lod).a - textureSampleLevel(uLogoTex, uLogoTexSampler, upUv(uc - ty), lod).a;
    let texelMm: f32 = uni.uLogoMap.z * uni.uLogoW;
    s.gu = logoToCard(vec2f(du, dv) * (uni.uLogoW * uni.uLogoW) / (2.0 * texelMm));
  }
  return s;
}
fn wallShape(t: f32, prof: i32) -> vec2f {
  let tc: f32 = clamp(t, 0.0, 1.0);
  let ins: bool = t > 0.0 && t < 1.0;
  if (prof == 1) {
    let a: f32 = 1.0 / (1.0 - BEVEL_R);
    if (tc < BEVEL_R) { return vec2f(a * tc * tc / (2.0 * BEVEL_R), select(0.0, a * tc / BEVEL_R, ins)); }
    if (tc > 1.0 - BEVEL_R) { let v: f32 = 1.0 - tc; return vec2f(1.0 - a * v * v / (2.0 * BEVEL_R), select(0.0, a * v / BEVEL_R, ins)); }
    return vec2f(a * (tc - 0.5 * BEVEL_R), select(0.0, a, ins));
  }
  return vec2f(0.5 - 0.5 * cos(PI * tc), select(0.0, 0.5 * PI * sin(PI * tc), ins));
}
fn reliefProfile(d: f32, u: f32) -> vec3f {
  let H: f32 = uni.uRelief.x; let s: f32 = max(uni.uRelief.y, 1e-3); let hp: f32 = uni.uRelief.z; let lam: f32 = max(uni.uRelief.w, 1e-3);
  let w: vec2f = wallShape(d / s, uni.uRelProfile);
  var h: f32; var dh: f32; var dhu: f32 = 0.0;
  if (uni.uRelProfile == 2) {
    let e: f32 = exp(-max(u, 0.0) / DOME_U0);
    h = H * (DOME_WALL * w.x + (1.0 - DOME_WALL) * (1.0 - e));
    dh = H * DOME_WALL * w.y / s;
    dhu = select(0.0, H * (1.0 - DOME_WALL) * e / DOME_U0, u > 0.0);
  } else {
    let sg: f32 = select(1.0, -1.0, uni.uRelProfile == 3);
    h = sg * H * w.x;
    dh = sg * H * w.y / s;
  }
  if (d >= 0.0) { h += hp; } else {
    let b: f32 = exp(-d * d / (lam * lam));
    h += hp * b;
    dh += hp * b * (-2.0 * d) / (lam * lam);
  }
  return vec3f(h, dh, dhu);
}
fn reliefTop() -> f32 { return select(uni.uRelief.x + uni.uRelief.z, uni.uRelief.z, uni.uRelProfile == 3); }
fn reliefBottom() -> f32 { return select(0.0, uni.uRelief.z - uni.uRelief.x, uni.uRelProfile == 3); }
fn reliefHeightAt(p: vec2f, lod: f32) -> f32 { let du: vec2f = logoFetch(p, lod); return reliefProfile(du.x, du.y).x; }
fn reliefParallax(p0: vec2f, Vt: vec3f, lod: f32, hHit: ptr<function, f32>) -> vec2f {
  (*hHit) = 0.0;
  let top: f32 = reliefTop(); let bot: f32 = reliefBottom();
  if ((uni.uLogoOn == 0) || top - bot < 1e-5) { return p0; }
  let k: vec2f = Vt.xy / max(Vt.z, 0.25);
  let reach: f32 = (top - bot) * length(k);
  if (logoDist(p0, lod) < -(reach + 2.2 * uni.uRelief.w + uni.uRelief.y)) { return p0; }
  var hPrev: f32 = top; var fPrev: f32 = top - reliefHeightAt(p0 + top * k, lod);
  for (var i: i32 = 1; i <= (EMB_POM_STEPS + min(uni.uMaxOrder, 0)); i++) {
    let hr: f32 = mix(top, bot, f32(i) / f32(EMB_POM_STEPS));
    let f: f32 = hr - reliefHeightAt(p0 + hr * k, lod);
    if (f <= 0.0) {
      var a: f32 = hPrev; var fa: f32 = fPrev; var b: f32 = hr; var fb: f32 = f;
      for (var j: i32 = 0; j < 3; j++) {
        let m: f32 = a + (b - a) * fa / max(fa - fb, 1e-9);
        let fm: f32 = m - reliefHeightAt(p0 + m * k, lod);
        if (fm > 0.0) { a = m; fa = fm; } else { b = m; fb = fm; }
      }
      (*hHit) = a + (b - a) * fa / max(fa - fb, 1e-9);
      return p0 + (*hHit) * k;
    }
    hPrev = hr; fPrev = f;
  }
  (*hHit) = bot;
  return p0 + bot * k;
}
fn reliefShadow(p: vec2f, h0: f32, Lt: vec3f, rAng: f32, lod: f32) -> f32 {
  let top: f32 = reliefTop();
  if ((uni.uLogoOn == 0) || Lt.z <= 1e-3 || h0 >= top - 1e-4) { return 1.0; }
  let lxy: f32 = length(Lt.xy);
  if (lxy < 1e-4) { return 1.0; }
  let dir: vec2f = Lt.xy / lxy;
  let tanE: f32 = Lt.z / lxy; let maxT: f32 = min((top - h0) / tanE, 8.0);
  let f0: vec2f = logoFetch(p, lod);
  if (f0.x < -(maxT + uni.uRelief.y)) { return 1.0; }
  let tanR: f32 = tan(clamp(rAng, 0.002, 0.35)); var vis: f32 = 1.0;
  let stepIn: f32 = max(0.3 * uni.uRelief.y, 0.02); var t: f32 = min(max(-0.85 * f0.x, 0.01), maxT);
  for (var i: i32 = 0; i < (EMB_SHADOW_STEPS + min(uni.uMaxOrder, 0)); i++) {
    let f: vec2f = logoFetch(p + dir * t, lod);
    let hr: f32 = h0 + t * tanE; let hs: f32 = reliefProfile(f.x, f.y).x;
    vis = min(vis, clamp(0.5 + 0.5 * (hr - hs) / (t * tanR + 0.003), 0.0, 1.0));
    if (vis <= 0.0 || t >= maxT) { break; }
    t = min(t + (select(stepIn, max(-0.85 * f.x, 0.25 * stepIn), f.x < 0.0)), maxT);
  }
  return vis * vis * (3.0 - 2.0 * vis);
}
fn reliefAO(d: f32, h: f32) -> f32 {
  if ((uni.uLogoOn == 0)) { return 1.0; }
  let Hr: f32 = max(reliefTop() - h, 0.0);
  let x: f32 = (select(max(-d, 0.0), max(d - uni.uRelief.y, 0.0), uni.uRelProfile == 3)) + 0.25 * uni.uRelief.y;
  return 1.0 - 0.4 * (1.0 - x * inverseSqrt(x * x + Hr * Hr + 1e-10));
}
`;

// Emboss with the element as its logo and no ground: only the logo is drawn.
const CLEAR_PAPER = /* wgsl */ `
fn holoPaperAlpha() -> f32 {
  let d = logoFetch(vHoloUv * uni.uCardSizeMm, 0.0).x;
  let w = max(fwidth(d), 1e-4);
  return smoothstep(-w, w, d);
}
`;

const MAIN = (f: HoloFlags) => /* wgsl */ `
const GH4X: vec4f = vec4f(-2.3344142183, -0.7419637843, 0.7419637843, 2.3344142183);
const GH4W: vec4f = vec4f(0.0458758548, 0.4541243478, 0.4541243478, 0.0458758548);
fn embKeyKernels(X: vec3f, V: vec3f, T: vec3f, B: vec3f, Nf: vec3f, snK: f32, qK: ptr<function, vec2f>) -> mat2x2f {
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
fn foilEdgeNoise(p: vec2f, pxMm: f32, var_: ptr<function, f32>) -> f32 {
  let b: f32 = uni.uFoil.y;
  (*var_) = 0.0;
  if (b <= 0.0) { return 0.0; }
  let seed: u32 = uni.uSeed * 0x2C1B3u;
  let a1: f32 = 0.035 * b; let a2: f32 = 0.012 * b;
  let f1: f32 = smoothstep(1.0, 2.5, 0.06 / pxMm); let f2: f32 = smoothstep(1.0, 2.5, 0.02 / pxMm);
  var n: f32 = 0.0;
  if (f1 > 0.0) { n += f1 * a1 * paperNoise(p, 0.06, seed ^ 0xED6E1000u); }
  if (f2 > 0.0) { n += f2 * a2 * paperNoise(p, 0.02, seed ^ 0xED6E2000u); }
  (*var_) = 0.2 * ((1.0 - f1 * f1) * a1 * a1 + (1.0 - f2 * f2) * a2 * a2);
  return n;
}
fn embossElem(p: vec2f, F: Footprint, fF: mat3x3f, mottle: f32, meanW: ptr<function, f32>) -> Elem {
  var gc: vec2f = uni.uGDir;
  var sigTh: f32 = uni.uSigTheta; var invD: f32 = uni.uInvD;
  var n: vec3f = fF[2];
  (*meanW) = 0.0;
  if (uni.uFoilType == 1) {
    let r: vec2f = wrapDelta(p - logoCentre());
    let rl: f32 = length(r);
    gc = select(r / rl, vec2f(1.0, 0.0), rl < 0.05);
    let sPx: f32 = sqrt(0.5 * (F.S[0][0] + F.S[1][1])) / max(rl, 0.5);
    sigTh = sqrt(uni.uSigTheta * uni.uSigTheta + sPx * sPx);
  } else if (uni.uFoilType == 2) {
    let cell: f32 = max(uni.uFoil.w, 0.01);
    let ROT: mat2x2f = mat2x2f(0.9205, 0.3907, -0.3907, 0.9205);
    let La: Lattice = latticeOf(ROT, cell);
    let c: vec2i = vec2i(floor(La.Gi * p));
    let h: vec3f = rnd3(latticeCell(La, c), uni.uSeed ^ 0x5BA2C000u);
    let h2: vec3f = rnd3(latticeCell(La, c), uni.uSeed ^ 0x5BA2D000u);
    let th: f32 = PI * h.x;
    gc = vec2f(cos(th), sin(th));
    invD = uni.uInvD * (1.0 + 0.06 * (h.y - 0.5));
    let tilt: vec2f = 0.012 * gauss2(h2.xy);
    n = normalize(fF[2] - tilt.x * fF[0] - tilt.y * fF[1]);
    (*meanW) = smoothstep(0.4, 3.0, F.area / (cell * cell));
  }
  var e: Elem;
  e.n = n;
  let g3: vec3f = gc.x * fF[0] + gc.y * fF[1];
  e.g = normalize(g3 - n * dot(g3, n));
  e.invD = invD; e.hNm = uni.uDepthNm; e.nc = uni.uNc; e.sigS = uni.uSigS; e.tauF = 0.0; e.fanQ = uni.uFanQ;
  e.sigTheta = sigTh; e.sigFrel = uni.uSigFrel; e.iso2 = select(0.0, sq(0.44 * 0.55 / max(uni.uFoil.w * 1000.0, 1.0)), uni.uFoilType == 2);
  e.w = select(clamp(0.92 * mottle, 0.0, 1.0), 0.0, uni.uFoilType >= 3);
  e.fam = 0.0;
  return e;
}
fn holoMain() {
  let X: vec3f = vWorldPos; let V: vec3f = normalize(uni.cameraPosition - X);
  let T: vec3f = normalize(vT); let B: vec3f = normalize(vB); let N: vec3f = normalize(vN);
  let p0: vec2f = vUv * uni.uCardSizeMm;
  gPrint = printTint(vUv, dpdx(vUv), -dpdy(vUv));
  let F: Footprint = footprintOf(p0);
  let pxMm: f32 = 2.50662827 * sqrt(max(F.sMaj * F.sMin, 1e-14));
  var sB: vec2f; var sC: vec2f; var SgB: mat2x2f; var SgC: mat2x2f;
  wavesSlope(uni.uWaveBoard, p0, F,&sB,&SgB);
  var sM: vec2f; var SgM: mat2x2f;
  bumpSlope(p0, F,&sM,&SgM);
  sB += bowSlope(p0);
  let snK: f32 = keySn(X, V, N);
  let fM: mat3x3f = frameFromSlope(T, B, N, sB);
  var qK: vec2f;
  let Skey: mat2x2f = embKeyKernels(X, V, T, B, fM[2], snK,&qK);
  let wr: Wear = wearAt(p0, F);
  let burnish: f32 = wr.alphaAdd / 0.12;
  let Vt: vec3f = vec3f(dot(V, fM[0]), dot(V, fM[1]), dot(V, fM[2]));
  let lodL: f32 = logoLod(F);
  var hHit: f32;
  let p: vec2f = reliefParallax(p0, Vt, lodL,&hHit);
  let dome: bool = uni.uRelProfile == 2;
  let lg: LogoS = logoSample(p, F, dome);
  let prof: vec3f = reliefProfile(lg.d, lg.u);
  let gL: f32 = length(lg.g);
  let n1: vec2f = select(vec2f(1.0, 0.0), lg.g / gL, gL > 1e-5);
  let texelMm: f32 = uni.uLogoMap.z * uni.uLogoW;
  let sd: f32 = sqrt(sq(sigmaAlong(F, n1)) + sq(0.3 * texelMm));
  var nVar: f32;
  let dEdge: f32 = uni.uRelief.y * (1.0 - clamp(uni.uFoil.x, 0.0, 1.0)) + foilEdgeNoise(p, pxMm,&nVar);
  let sN: f32 = sqrt(nVar + 1e-8);
  var wFo: f32 = 0.0; var mF: f32 = 0.0; var qF: f32 = 0.0; var mP: f32 = 0.0; var qP: f32 = 0.0;
  for (var k: i32 = 0; k < 4; k++) {
    if (k >= uni.uGhB) { break; }
    let x: f32 = select((select(1.0, -1.0, k == 0)), GH4X[k], uni.uGhB >= 4);
    let w: f32 = select(0.5, GH4W[k], uni.uGhB >= 4);
    let dk: f32 = lg.d + sd * x;
    let sl: f32 = reliefProfile(dk, lg.u).y * gL;
    let ck: f32 = gaussCdf((dk - dEdge) / max(sN + 0.35 * sd, 1e-5));
    wFo += w * ck; mF += w * ck * sl; qF += w * ck * sl * sl;
    mP += w * (1.0 - ck) * sl; qP += w * (1.0 - ck) * sl * sl;
  }
  let wPa: f32 = 1.0 - wFo;
  var sF: f32 = mF / max(wFo, 1e-6); var vF: f32 = max(qF / max(wFo, 1e-6) - sF * sF, 0.0);
  var sP: f32 = mP / max(wPa, 1e-6); var vP: f32 = max(qP / max(wPa, 1e-6) - sP * sP, 0.0);
  if (wFo < 1e-4) { sF = prof.y * gL; vF = 0.0; }
  if (wPa < 1e-4) { sP = prof.y * gL; vP = 0.0; }
  let sDome: vec2f = prof.z * lg.gu;
  let nn: mat2x2f = outer2(n1, n1);
  let P: Paper = paperAt(p, F);
  var voidF = 0.0;
  if (uni.uFoil.y > 0.0) { voidF = uni.uFoil.y * gaussCdf((-2.2 + 0.6 * uni.uFoil.y - P.hl) / 0.3); }
  var C = 0.0;
  if (uni.uLogoOn != 0) { C = gaussCdf((lg.d - dEdge) / sqrt(sd * sd + nVar + 1e-10)) * (1.0 - voidF); }
  let sRelP: vec2f = sP * n1 + sDome; let sRelF: vec2f = sF * n1 + sDome;
  let cal: f32 = select(1.0 - 0.35 * smoothstep(-uni.uRelief.w, 0.0, lg.d), 1.0, uni.uLogoOn == 0);
  var sPap: vec2f = sB + sRelP + cal * P.s;
  var SPap: mat2x2f = SgB + vP * nn + (cal * cal) * P.S;
  if (uni.uPaperBump == 1) { sPap += sM; SPap += SgM; }
  let fPm: mat3x3f = frameFromSlope(T, B, N, sB + sRelP);
  let fPn: mat3x3f = frameFromSlope(T, B, N, sPap);
  let show: f32 = 0.5 * uni.uFoil.z;
  let sFoil: vec2f = sB + sRelF + show * P.s + uni.uFoilBump * sM;
  let SFoil: mat2x2f = SgB + vF * nn + (show * show) * P.S + (uni.uFoilBump * uni.uFoilBump) * SgM;
  let fF: mat3x3f = frameFromSlope(T, B, N, sFoil);
  let ScFoil: mat2x2f = Skey + snK * snK * SFoil;
  let sig2F: f32 = SFoil[0][0] + SFoil[1][1]; let sig2P: f32 = SPap[0][0] + SPap[1][1];
  let alphaF: f32 = uni.uCoatAlpha + wr.alphaAdd;
  let albP: f32 = P.a * (1.0 - 0.06 * burnish); let sheenP: f32 = 1.0 + 0.8 * burnish;
  let hP: f32 = prof.x;
  let ao: f32 = reliefAO(lg.d, hP);
  var Pc: Paper = P;
  Pc.s *= cal; Pc.S *= cal * cal; Pc.hl *= cal;
  var meanW: f32;
  let e: Elem = embossElem(p, F, fF, wr.mottle,&meanW);
  let Vp: vec3f = refractIn(V, fF[2], uni.uNc);
  let coIn: f32 = dot(fF[2], Vp);
  var Lpap: vec3f = vec3f(0.0); var Lc: vec3f = vec3f(0.0); var Lz: vec3f = vec3f(0.0); var Lo: vec3f = vec3f(0.0); var Ed: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < MAX_LIGHTS; k++) {
    let i: i32 = uni.uLightOrder[k];
    if (i < 0) { break; }
    let dL: vec3f = uni.uLightPos[i] - X;
    let dist: f32 = max(length(dL), 1e-4);
    let Lw: vec3f = dL / dist;
    let Lt: vec3f = vec3f(dot(Lw, fM[0]), dot(Lw, fM[1]), dot(Lw, fM[2]));
    let rA: f32 = select(sqrt(length(uni.uLightU[i]) * length(uni.uLightW[i])) / dist, uni.uLightRadius[i] / dist, uni.uLightType[i] == 1);
    let vis: f32 = reliefShadow(p, hP, Lt, rA, lodL);
    var lit: bool = false;
    if (C < 0.9999) {
      let gp: GLight = lightSummary(i, X, V, fPm[0], fPm[1], fPm[2]);
      if (gp.A > 0.0) {
        Lpap += paperDirect(gp, X, V, fPm[2], fPn[2], Pc, sig2P, vis, albP, sheenP);
        Ed += gp.rad * gp.A * gp.rgb;
        lit = true;
      }
    }
    if (C > 1e-4) {
      let g: GLight = lightSummary(i, X, V, fF[0], fF[1], fF[2]);
      if (g.A <= 0.0) { continue; }
      if (!lit) { Ed += g.rad * g.A * g.rgb; }
      let Ti: f32 = coatT(fF[2], g.L, V);
      let Lp: vec3f = refractIn(g.L, fF[2], uni.uNc);
      let eta: vec4f = etaOrdFor(i, e.fam);
      let mir: vec3f = mix(specProject(vec4f(1.0), g.spd),
                     specProject(mirrorF1(e.hNm, e.nc, dot(fF[2], Lp), coIn, uni.uEtaMir[i]), g.spd), e.w);
      var ord: vec3f = vec3f(0.0); var zer: vec3f;
      if (e.w > 0.0 && meanW < 1.0) {
        if (g.kind == 2) {
${
    f.rectExact
        ? /* wgsl */ `
          if (uni.uFoilType == 2) {
            ord = elemOrders(g, Lp, Vp, e, ScFoil, fF[0], fF[1], Ti, eta);
          } else {
            ord = elemOrdersRect(g, V, e, ScFoil, fF[0], fF[1], Ti, eta);
          }
`
        : /* wgsl */ `
          ord = elemOrders(g, Lp, Vp, e, ScFoil, fF[0], fF[1], Ti, eta);
`
}
        } else {
          ord = elemOrders(g, Lp, Vp, e, ScFoil, fF[0], fF[1], Ti, eta);
        }
      }
      if (meanW > 0.0) {
        let sigQ: f32 = sqrt(0.5 * (ScFoil[0][0] + ScFoil[1][1]));
        let ring: vec3f = e.w * ringKernel(g, Lp, Vp, fF[2], fF[0], fF[1], uni.uInvD, uni.uSigFrel + 0.017, sigQ, uni.uDepthNm, uni.uNc, 0.012, Ti, etaOrdFor(i, 1.0));
        ord = mix(ord, ring, meanW);
      }
${
    f.rectLtc
        ? /* wgsl */ `
      if (g.kind == 2) {
        zer = elemMirrorRect(g, X, V, e, ScFoil, fF[0], fF[1], fF[2], 1.0, Ti, mir);
      } else {
        zer = elemMirror(g, Lp, Vp, e, ScFoil, fF[0], fF[1], Ti, mir);
      }
`
        : /* wgsl */ `
      zer = elemMirror(g, Lp, Vp, e, ScFoil, fF[0], fF[1], Ti, mir);
`
}
      Lc += vis * coatDirect(g, X, V, fF[2], alphaF, wr.gloss, sig2F);
      if (k < DISCRETE_LIGHTS) { Lc += vis * scratchLobe(g, V, fF, p, F, ScFoil); }
      Lz += vis * zer;
      Lo += vis * ord;
    }
  }
  let Ee: vec3f = envIrradiance(fPm[2]);
  if (C < 0.9999) { Lpap += paperEnv(V, fPn[2], sig2P, ao, albP, sheenP); }
  if (C > 1e-4) {
    let aoF: f32 = mix(1.0, ao, 0.6);
    Lc += aoF * coatEnv(V, fF[2], sqrt(sq(alphaF) + sig2F), wr.gloss);
    let mirEnv: vec3f = mix(specProject(vec4f(1.0), 0), specProject(mirrorF1(e.hNm, e.nc, coIn, coIn, uni.uEtaEnv), 0), e.w);
    Lz += aoF * envMirror(V, Vp, e, fF[2], ScFoil, mirEnv);
${
    f.nb > 0
        ? /* wgsl */ `
    if (e.w > 0.0) { Lo += aoF * (1.0 - meanW) * envDiffraction(V, e, ScFoil, fF[0], fF[1]); }
`
        : ""
}
  }
  let Lfoil: vec3f = Lc + Lz + Lo;
  var L: vec3f = mix(mix(Lpap, Lfoil, C), dustRadiance(Ed + Ee, V, fM[2]), wr.dust);
  L *= uni.uEmbExposure;
  fragColor = encodeCardCovered(L);
}
`;

export const glslChunks = true;

/** The Foil Emboss card shader by quality tier (`_clear`: no ground). */
export const wgsl = lazyShaders(
    [...TIER_KEYS, ...TIER_KEYS.map((k) => `${k}_clear`)],
    (key) => {
        const f = holoFlags(key.split("_")[0] as Tier, key.endsWith("_clear"));
        return cardModule(f, {
            uniforms: UNIFORMS,
            textures: ["uPaperMom", "uPaperAux", "uLogoTex"],
            code: `${PAPER(f)}${EMBOSS}${f.clearPaper ? CLEAR_PAPER : ""}${MAIN(f)}`,
        });
    },
);
