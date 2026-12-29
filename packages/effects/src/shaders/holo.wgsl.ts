// HoloEffect's own passes (see ../holo.ts): the table decoders, the studio environment, the element on the card,
// the glare chain and the output (holospot engine/shaders, MIT © 2026 Dmitry Kurash). The card passes are in
// holo-<material>.wgsl.ts.
//
// As in _holo-card.wgsl.ts, the passes keep holospot's bottom-up coordinates: frag coords count from the bottom
// (uTargetH - y) and reads of such coordinates flip (upUv, loadUp).

import { ENV_LEVELS, ENV_SIZE } from "../_holo/scene/env.js";
import { FLOAT24_BIAS } from "../_holo/spectral/float24.js";
import { WGSL_OCT, WGSL_UP } from "./_holo-common.wgsl.js";

// Bytes of a float24 image (../_holo/spectral/float24.ts) to floats, read at bottom-up texels.
const DECODE = /* wgsl */ `
struct Uniforms {
    uRowOffset: i32,
    uTargetH: f32,
}
@group(0) @binding(0) var<uniform> uni: Uniforms;
@group(0) @binding(1) var uBytes: texture_2d<f32>;

fn decodeFloat24(c: vec3f) -> f32 {
    let b = floor(c * 255.0 + 0.5);
    let e = b.x - 128.0 * floor(b.x / 128.0);
    if (e < 0.5) { return 0.0; }
    let v = (1.0 + (b.y * 256.0 + b.z) / 65536.0) * exp2(e - ${FLOAT24_BIAS.toFixed(1)});
    return select(v, -v, b.x >= 128.0);
}
fn value(x: i32, y: i32) -> f32 {
    let h = i32(textureDimensions(uBytes, 0).y);
    return decodeFloat24(textureLoad(uBytes, vec2i(x, h - 1 - y), 0).rgb);
}
`;

const ENV_FUNCS = /* wgsl */ `
const ENV_DEG: f32 = 0.017453292519943295;
const ENV_EDGE: f32 = 3.0 * ENV_DEG;
fn envPanel(d: vec3f, th: f32, ph: f32, hu: f32, hw: f32, ang: ptr<function, vec2f>) -> f32 {
  let c: vec3f = vec3f(sin(th) * cos(ph), sin(th) * sin(ph), cos(th));
  let er: vec3f = vec3f(cos(th) * cos(ph), cos(th) * sin(ph), -sin(th));
  let et: vec3f = vec3f(-sin(ph), cos(ph), 0.0);
  let z: f32 = dot(d, c);
  (*ang) = vec2f(1.0e3);
  if (z <= 1e-6) { return 0.0; }
  (*ang) = atan(vec2f(dot(d, er), dot(d, et)) / z);
  let e: f32 = 0.5 * ENV_EDGE;
  let mu: f32 = 1.0 - smoothstep(0.0, 1.0, (abs((*ang).x) - (hu - e)) / (2.0 * e));
  let mw: f32 = 1.0 - smoothstep(0.0, 1.0, (abs((*ang).y) - (hw - e)) / (2.0 * e));
  return mu * mw;
}
fn envCameraSide(d: vec3f) -> f32 {
  var B: f32 = 0.0;
  for (var k: i32 = 0; k < 5; k++) {
    let a: f32 = acos(clamp(dot(d, uni.uBlobs[k].xyz), -1.0, 1.0)) / uni.uBlobs[k].w;
    B = max(B, exp(-0.5 * a * a));
  }
  return (0.5 + 4.5 * B) / uni.uBlobNorm;
}
fn envStudio(d: vec3f) -> f32 {
  var a: vec2f; var m: f32; var cover: f32 = 0.0; var L: f32 = 0.0;
  m = envPanel(d, 78.0 * ENV_DEG, 0.0, 2.5 * ENV_DEG, 30.0 * ENV_DEG, &a);
  cover += m; L += uni.uRims * m;
  m = envPanel(d, 78.0 * ENV_DEG, 180.0 * ENV_DEG, 2.5 * ENV_DEG, 30.0 * ENV_DEG, &a);
  cover += m; L += uni.uRims * m;
  m = envPanel(d, 62.0 * ENV_DEG, 90.0 * ENV_DEG, 30.0 * ENV_DEG, 30.0 * ENV_DEG, &a);
  if (m > 0.0) { let s: vec2f = a / (30.0 * ENV_DEG); cover += m; L += uni.uFill * m * (1.0 + 0.15 * (1.0 - min(dot(s, s), 1.0))); }
  m = envPanel(d, 20.0 * ENV_DEG, 90.0 * ENV_DEG, 10.0 * ENV_DEG, 25.0 * ENV_DEG, &a);
  if (m > 0.0) { cover += m; L += uni.uScrim * m * (0.75 + 0.25 * clamp(a.x / (10.0 * ENV_DEG), -1.0, 1.0)); }
  let front: f32 = L + uni.uCameraSide * mix(1.0, envCameraSide(d), uni.uCameraTexture) * max(1.0 - cover, 0.0);
  return mix(uni.uBehind, front, smoothstep(-0.002, 0.002, d.z));
}
`;

// output.frag's helpers (tone curves, gamut map, sRGB transfer, dither, grain).
const OUTPUT_FUNCS = /* wgsl */ `
fn max3(c: vec3f) -> f32 { return max(max(c.x, c.y), c.z); }
fn pcg3d(v_in: vec3u) -> vec3u {
  var v = v_in;
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
const ENC_S: f32 = 0.25;
const LUMA_SRGB: vec3f = vec3f(0.2126, 0.7152, 0.0722);
const LUMA_P3: vec3f = vec3f(0.2290, 0.6917, 0.0793);
fn gamutMapLuma(c: vec3f, lumaW: vec3f) -> vec3f {
  let Y = dot(c, lumaW);
  let mn = min(c.r, min(c.g, c.b));
  if (Y <= 0.0) { return vec3f(0.0); }
  if (mn >= 0.0) { return c; }
  let e = max(-c, vec3f(0.0));
  let e15 = e * sqrt(e);
  let S = Y + pow(e15.r + e15.g + e15.b, 2.0 / 3.0);
  return Y + (c - Y) * (Y / S);
}
const M_SRGB_TO_P3: mat3x3f = mat3x3f(0.822462, 0.033194, 0.017083,
                                     0.177538, 0.966806, 0.072397,
                                     0.0,      0.0,      0.910520);
fn neutralTM(color_in: vec3f) -> vec3f {
  var color = color_in;
  let StartCompression: f32 = 0.8 - 0.04;
  let Desaturation: f32 = 0.15;
  let x: f32 = min(color.r, min(color.g, color.b));
  let offset: f32 = select(0.04, x - 6.25 * x * x, x < 0.08);
  color -= offset;
  let peak: f32 = max(color.r, max(color.g, color.b));
  if (peak < StartCompression) { return color; }
  let d: f32 = 1.0 - StartCompression;
  let newPeak: f32 = 1.0 - d * d / (peak + d - StartCompression);
  color *= newPeak / peak;
  let g: f32 = 1.0 - 1.0 / (Desaturation * (peak - newPeak) + 1.0);
  return mix(color, vec3f(newPeak), g);
}
const OUT_SRGB_TO_REC2020: mat3x3f = mat3x3f(vec3f(0.6274, 0.0691, 0.0164), vec3f(0.3293, 0.9195, 0.0880), vec3f(0.0433, 0.0113, 0.8956));
const OUT_REC2020_TO_SRGB: mat3x3f = mat3x3f(vec3f(1.6605, -0.1246, -0.0182), vec3f(-0.5876, 1.1329, -0.1006), vec3f(-0.0728, -0.0083, 1.1187));
fn outAgxContrast(x: vec3f) -> vec3f {
  let x2: vec3f = x * x; let x4: vec3f = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
fn agxTM(color_in: vec3f) -> vec3f {
  var color = color_in;
  let AgXInsetMatrix: mat3x3f = mat3x3f(vec3f(0.856627153315983, 0.137318972929847, 0.11189821299995),
                                   vec3f(0.0951212405381588, 0.761241990602591, 0.0767994186031903),
                                   vec3f(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  let AgXOutsetMatrix: mat3x3f = mat3x3f(vec3f(1.1271005818144368, -0.1413297634984383, -0.14132976349843826),
                                    vec3f(-0.11060664309660323, 1.157823702216272, -0.11060664309660294),
                                    vec3f(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  let AgxMinEv: f32 = -12.47393; let AgxMaxEv: f32 = 4.026069;
  color = OUT_SRGB_TO_REC2020 * color;
  color = AgXInsetMatrix * color;
  color = max(color, vec3f(1e-10));
  color = log2(color);
  color = (color - AgxMinEv) / (AgxMaxEv - AgxMinEv);
  color = clamp(color, vec3f(0.0), vec3f(1.0));
  color = outAgxContrast(color);
  color = AgXOutsetMatrix * color;
  color = pow(max(vec3f(0.0), color), vec3f(2.2));
  color = OUT_REC2020_TO_SRGB * color;
  return clamp(color, vec3f(0.0), vec3f(1.0));
}
fn toDisplay(c_in: vec3f) -> vec3f {
  var c = c_in;
  if (uni.uTone == 1) {
    c = agxTM(gamutMapLuma(c, LUMA_SRGB));
    return clamp(select(c, M_SRGB_TO_P3 * c, uni.uP3 == 1), vec3f(0.0), vec3f(1.0));
  }
  if (uni.uP3 == 1) { c = M_SRGB_TO_P3 * c; }
  c = gamutMapLuma(c, select(LUMA_SRGB, LUMA_P3, uni.uP3 == 1));
  return clamp(select(c, neutralTM(c), uni.uTone == 0), vec3f(0.0), vec3f(1.0));
}
fn min3Bg(c: vec3f) -> f32 { return min(min(c.x, c.y), c.z); }
fn srgbOETF(x_in: vec3f) -> vec3f {
  var x = x_in;
  x = clamp(x, vec3f(0.0), vec3f(1.0));
  return select(1.055 * pow(x, vec3f(1.0 / 2.4)) - 0.055, 12.92 * x, x <= vec3f(0.0031308));
}
fn triangularDither(fragCoord: vec2f) -> f32 {
  let h: vec3u = pcg3d(vec3u(vec2u(fragCoord), 0x2545f491u));
  let u: vec2f = vec2f(h.xy >> vec2u(8u)) * (1.0 / 16777216.0);
  return u.x + u.y - 1.0;
}
fn grainHash(p3_in: vec3f) -> f32 {
  var p3 = p3_in;
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
fn grainLattice(q: vec2f, z: f32) -> f32 { return grainHash(vec3f(q - 2048.0 * floor(q / 2048.0), z)) - 0.5; }
fn grainNoise(fc: vec2f, z: f32) -> f32 {
  if (uni.uGrainCell <= 1.0) { return grainLattice(floor(fc), z); }
  let x: vec2f = fc / uni.uGrainCell - 0.5;
  let i: vec2f = floor(x); let f: vec2f = x - i;
  let s: vec2f = f * f * (3.0 - 2.0 * f);
  let w: vec4f = vec4f((1.0 - s.x) * (1.0 - s.y), s.x * (1.0 - s.y), (1.0 - s.x) * s.y, s.x * s.y);
  let v: vec4f = vec4f(grainLattice(i, z), grainLattice(i + vec2f(1.0, 0.0), z),
                grainLattice(i + vec2f(0.0, 1.0), z), grainLattice(i + vec2f(1.0, 1.0), z));
  return dot(w, v) * inverseSqrt(dot(w, w));
}
`;

// One glare level from the card target: decode each texel, then the 13-tap (½) or 8 × 8 (¼) box.
const GLARE_DECODE = /* wgsl */ `
struct Uniforms {
    uSrcSize: vec2i,
    uTargetH: f32,
}
@group(0) @binding(0) var<uniform> uni: Uniforms;
@group(0) @binding(1) var tSrc: texture_2d<f32>;

fn max3(c: vec3f) -> f32 { return max(max(c.x, c.y), c.z); }
fn sanitize(c: vec3f) -> vec3f {
  let b = bitcast<vec3u>(c) & vec3u(0x7fffffffu);
  return select(c, vec3f(0.0), b >= vec3u(0x7f800000u));
}
const ENC_S: f32 = 0.25;
const LUMA_SRGB: vec3f = vec3f(0.2126, 0.7152, 0.0722);
fn decodeTexel(p: vec2i) -> vec3f {
  if (any(p < vec2i(0)) || any(p >= uni.uSrcSize)) { return vec3f(0.0); }
  let P = textureLoad(tSrc, vec2i(p.x, uni.uSrcSize.y - 1 - p.y), 0);
  let a = clamp(P.a, 0.0, 1.0);
  if (a <= 1e-5) { return vec3f(0.0); }
  let cu = P.rgb / a;
  var c = cu / (ENC_S * max(1.0 - max(max3(cu), 0.0), 1e-4));
  c = clamp(sanitize(c), vec3f(-1.0e4), vec3f(1.0e4));
  let Y = dot(c, LUMA_SRGB);
  c *= select(select(1.0, 0.0, Y < 0.0), 1.0e4 / Y, Y > 1.0e4);
  return c * a;
}
fn fragUp(pos: vec4f) -> vec2i { return vec2i(vec2f(pos.x, uni.uTargetH - pos.y)); }
`;

const GLARE_HALF = /* wgsl */ `${GLARE_DECODE}
const W13 = array<f32, 36>(
   8.0,  8.0, 16.0, 16.0,  8.0,  8.0,
   8.0, 40.0, 48.0, 48.0, 40.0,  8.0,
  16.0, 48.0, 64.0, 64.0, 48.0, 16.0,
  16.0, 48.0, 64.0, 64.0, 48.0, 16.0,
   8.0, 40.0, 48.0, 48.0, 40.0,  8.0,
   8.0,  8.0, 16.0, 16.0,  8.0,  8.0);
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let base = 2 * fragUp(pos) - 2;
  var s = vec3f(0.0);
  for (var j = 0; j < 6; j++) {
    for (var i = 0; i < 6; i++) {
      s += W13[j * 6 + i] * decodeTexel(base + vec2i(i, j));
    }
  }
  return vec4f(s * (1.0 / 1024.0), 1.0);
}
`;

const GLARE_QUARTER = /* wgsl */ `${GLARE_DECODE}
const W8 = array<f32, 8>(0.5, 1.5, 2.5, 3.5, 3.5, 2.5, 1.5, 0.5);
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let base = 4 * fragUp(pos) - 2;
  var s = vec3f(0.0);
  for (var j = 0; j < 8; j++) {
    var row = vec3f(0.0);
    for (var i = 0; i < 8; i++) { row += W8[i] * decodeTexel(base + vec2i(i, j)); }
    s += W8[j] * row;
  }
  return vec4f(s * (1.0 / 256.0), 1.0);
}
`;

// Taps of a glare level at bottom-up uv, clamped to its texel centres.
const GLARE_TAP = /* wgsl */ `
struct Uniforms {
    uSrcTexel: vec2f,
    uSrcMin: vec2f,
    uSrcMax: vec2f,
    uK: f32,
    uTargetH: f32,
}
@group(0) @binding(0) var<uniform> uni: Uniforms;
@group(0) @binding(1) var tSrc: texture_2d<f32>;
@group(0) @binding(2) var tSrcSampler: sampler;
${WGSL_UP}
fn tapSrc(uv: vec2f) -> vec3f {
  return textureSampleLevel(tSrc, tSrcSampler, upUv(clamp(uv, uni.uSrcMin, uni.uSrcMax)), 0.0).rgb;
}
`;

const GLARE_DOWN = /* wgsl */ `${GLARE_TAP}
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let c = 2.0 * vec2f(pos.x, uni.uTargetH - pos.y) * uni.uSrcTexel;
  let t = uni.uSrcTexel;
  let a = tapSrc(c + t * vec2f(-2.0, 2.0));
  let b = tapSrc(c + t * vec2f(0.0, 2.0));
  let cc = tapSrc(c + t * vec2f(2.0, 2.0));
  let d = tapSrc(c + t * vec2f(-2.0, 0.0));
  let e = tapSrc(c);
  let f = tapSrc(c + t * vec2f(2.0, 0.0));
  let g = tapSrc(c + t * vec2f(-2.0, -2.0));
  let h = tapSrc(c + t * vec2f(0.0, -2.0));
  let i = tapSrc(c + t * vec2f(2.0, -2.0));
  let j = tapSrc(c + t * vec2f(-1.0, 1.0));
  let k = tapSrc(c + t * vec2f(1.0, 1.0));
  let l = tapSrc(c + t * vec2f(-1.0, -1.0));
  let m = tapSrc(c + t * vec2f(1.0, -1.0));
  let s = e * 0.125 + (a + cc + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  return vec4f(s, 1.0);
}
`;

// The progressive 3 × 3 tent upsample, added into the level above.
const GLARE_UP = /* wgsl */ `${GLARE_TAP}
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let c = 0.5 * vec2f(pos.x, uni.uTargetH - pos.y) * uni.uSrcTexel;
  let t = uni.uSrcTexel;
  let s = 4.0 * tapSrc(c)
    + 2.0 * (tapSrc(c + vec2f(t.x, 0.0)) + tapSrc(c - vec2f(t.x, 0.0)) + tapSrc(c + vec2f(0.0, t.y)) + tapSrc(c - vec2f(0.0, t.y)))
    + tapSrc(c + t) + tapSrc(c - t) + tapSrc(c + vec2f(t.x, -t.y)) + tapSrc(c + vec2f(-t.x, t.y));
  return vec4f(uni.uK * s * (1.0 / 16.0), 0.0);
}
`;

// The element mapped onto the card (3D view, luma mask: what the output pass shows around the foil); also copies
// the element for the emboss logo readback.
const CARD_BASE = /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    uCardWorldMm: vec2f,
    uVisRot: mat3x3f,
    uViewProj: mat4x4f,
    uPersp: i32,
}
@group(0) @binding(0) var<uniform> uni: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
${WGSL_UP}
struct BaseOut {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
}
@vertex
fn vs(@location(0) position: vec2f) -> BaseOut {
  let uv = position * 0.5 + 0.5;
  let local = vec3f((uv - 0.5) * uni.uCardWorldMm * 0.001, 0.0);
  let clip = uni.uViewProj * vec4f(uni.uVisRot * local, 1.0);
  var o: BaseOut;
  o.position = select(vec4f(position, 0.0, 1.0), vec4f(clip.xy, (clip.z + clip.w) * 0.5, clip.w), uni.uPersp == 1);
  o.uv = uv;
  return o;
}
@fragment
fn fs(i: BaseOut) -> @location(0) vec4f {
  return textureSample(src, srcSampler, uni.srcRectUv.xy + upUv(i.uv) * uni.srcRectUv.zw);
}
`;

/** HoloEffect's passes other than the card shader. */
export const wgsl = {
    zero: /* wgsl */ `
@fragment
fn main() -> @location(0) vec4f { return vec4f(0.0); }
`,

    /** The spectral tables: 3 bytes texels per value, RGB. */
    decode: /* wgsl */ `${DECODE}
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let t = vec2i(vec2f(pos.x, uni.uTargetH - pos.y));
    let y = t.y + uni.uRowOffset;
    return vec4f(value(3 * t.x, y), value(3 * t.x + 1, y), value(3 * t.x + 2, y), 1.0);
}
`,

    /** The LTC tables, the logo and the paper maps: 4 values per texel. */
    decodeRgba: /* wgsl */ `${DECODE}
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let t = vec2i(vec2f(pos.x, uni.uTargetH - pos.y));
    let y = t.y + uni.uRowOffset;
    return vec4f(value(4 * t.x, y), value(4 * t.x + 1, y), value(4 * t.x + 2, y), value(4 * t.x + 3, y));
}
`,

    /** The environment atlas (ENV_SIZE × ENV_SIZE·ENV_LEVELS): the sharp level, then a GGX lobe per level. */
    envPrefilter: /* wgsl */ `
struct Uniforms {
    uRims: f32,
    uFill: f32,
    uScrim: f32,
    uCameraSide: f32,
    uCameraTexture: f32,
    uBehind: f32,
    uBlobs: array<vec4f, 5>,
    uBlobNorm: f32,
}
@group(0) @binding(0) var<uniform> uni: Uniforms;
${ENV_FUNCS}
${WGSL_OCT}
const ENV_SIZE_F: f32 = ${ENV_SIZE.toFixed(1)};
const ENV_MAX_LOD: f32 = ${(ENV_LEVELS - 1).toFixed(1)};
const SAMPLES: i32 = 192;

fn hammersley(i: i32, n: i32) -> vec2f {
  var b = u32(i);
  b = (b << 16u) | (b >> 16u);
  b = ((b & 0x55555555u) << 1u) | ((b & 0xAAAAAAAAu) >> 1u);
  b = ((b & 0x33333333u) << 2u) | ((b & 0xCCCCCCCCu) >> 2u);
  b = ((b & 0x0F0F0F0Fu) << 4u) | ((b & 0xF0F0F0F0u) >> 4u);
  b = ((b & 0x00FF00FFu) << 8u) | ((b & 0xFF00FF00u) >> 8u);
  return vec2f(f32(i) / f32(n), f32(b) * 2.3283064365386963e-10);
}

@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let fc = vec2f(pos.x, ENV_SIZE_F * ${ENV_LEVELS.toFixed(1)} - pos.y);
  let tile = floor(fc.y / ENV_SIZE_F);
  let uv = vec2f(fc.x, fc.y - tile * ENV_SIZE_F) / ENV_SIZE_F;
  let n = octDecode(uv);
  if (tile < 0.5) {
    // the sharp level: 4× supersampled over the texel, as env.frag
    let h = 0.25 / ENV_SIZE_F;
    let L = 0.25 * (envStudio(octDecode(uv + vec2f(-h, -h))) + envStudio(octDecode(uv + vec2f(h, -h)))
      + envStudio(octDecode(uv + vec2f(-h, h))) + envStudio(octDecode(uv + vec2f(h, h))));
    return vec4f(vec3f(L), 1.0);
  }
  let r = 1.0 - sqrt(max(1.0 - tile / ENV_MAX_LOD, 0.0));
  let a = max(r * r, 1e-4);
  let up = select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, 1.0), abs(n.z) < 0.999);
  let tx = normalize(cross(up, n));
  let ty = cross(n, tx);
  var sum = 0.0;
  var wsum = 0.0;
  for (var i = 0; i < SAMPLES; i++) {
    let xi = hammersley(i, SAMPLES);
    let phi = 6.28318530718 * xi.y;
    let ct = sqrt((1.0 - xi.x) / (1.0 + (a * a - 1.0) * xi.x));
    let st = sqrt(1.0 - ct * ct);
    let hv = normalize(tx * (st * cos(phi)) + ty * (st * sin(phi)) + n * ct);
    let l = reflect(-n, hv);
    let nl = dot(n, l);
    if (nl <= 0.0) { continue; }
    sum += envStudio(l) * nl;
    wsum += nl;
  }
  return vec4f(vec3f(sum / max(wsum, 1e-6)), 1.0);
}
`,

    cardBase: CARD_BASE,
    glareHalf: GLARE_HALF,
    glareQuarter: GLARE_QUARTER,
    glareDown: GLARE_DOWN,
    glareUp: GLARE_UP,

    /**
     * The element's output: decode the card target, expose, tone-map, encode, then composite with the element by
     * the foil mask.
     */
    output: /* wgsl */ `
struct Uniforms {
    uExposure: f32,
    uTone: i32,
    uP3: i32,
    uMask: i32,
    uPersp: i32,
    uGW0: f32,
    uGlare: f32,
    uG0Scale: vec2f,
    uGrain: f32,
    uGrainCell: f32,
    uGrainSeed: f32,
    uGrainRgb: i32,
    uGrainBg: i32,
    uTargetH: f32,
}
@group(0) @binding(0) var<uniform> uni: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@group(0) @binding(3) var uBase: texture_2d<f32>;
@group(0) @binding(4) var uBaseSampler: sampler;
@group(0) @binding(5) var tHdr: texture_2d<f32>;
@group(0) @binding(6) var tHdrSampler: sampler;
@group(0) @binding(7) var tG0: texture_2d<f32>;
@group(0) @binding(8) var tG0Sampler: sampler;
${WGSL_UP}
${OUTPUT_FUNCS}
@fragment
fn main(
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) uvContent: vec2f,
  @location(2) uvSrc: vec2f,
) -> @location(0) vec4f {
  // flat view: the card target covers the element; 3d view: the whole (grown) output
  let hu = select(uvContent, uv, uni.uPersp == 1);
  let element = textureSample(src, srcSampler, uvSrc);
  let base = textureSample(uBase, uBaseSampler, uv);
  let s = select(element, select(vec4f(0.0), base, uni.uMask == 1), uni.uPersp == 1);
  if (uni.uPersp == 0 && (uvContent.x < 0.0 || uvContent.x > 1.0 || uvContent.y < 0.0 || uvContent.y > 1.0)) {
    return s;
  }
  let fc = vec2f(pos.x, uni.uTargetH - pos.y);
  let P = textureSampleLevel(tHdr, tHdrSampler, clamp(hu, vec2f(0.0), vec2f(1.0)), 0.0);
  let a = clamp(P.a, 0.0, 1.0);
  var c = vec3f(0.0);
  if (a > 1e-5) {
    let cu = P.rgb / a;
    c = cu / (ENC_S * max(1.0 - max(max3(cu), 0.0), 1e-4));
  }
  // premultiplied linear glare; level 0 is anchored at the bottom left
  let G = uni.uGW0 * textureSampleLevel(tG0, tG0Sampler, upUv(upUv(hu) * uni.uG0Scale), 0.0).rgb;
  let card = toDisplay(((1.0 - uni.uGlare) * c + uni.uGlare * G) * uni.uExposure);
  let spill = toDisplay(uni.uGlare * G * uni.uExposure);
  // The foil's coverage is the card target's alpha; the foil goes over what is left of the element with the glare
  // spill on it, screened onto the page: in premultiplied output, the spill with alpha = its largest channel.
  let cov = a;
  var bg = select(vec4f(0.0), s, uni.uMask == 1);
  let se = srgbOETF(spill);
  let spillP = vec4f(se, max3(se));
  bg = spillP + (1.0 - spillP.a) * bg;
  var enc = srgbOETF(card);
  // film grain in display space, after the tone curve and before the dither
  if (uni.uGrain > 0.0) {
    var n = vec3f(grainNoise(fc, uni.uGrainSeed));
    if (uni.uGrainRgb == 1) {
      n = vec3f(grainNoise(fc, uni.uGrainSeed), grainNoise(fc, uni.uGrainSeed + 171.0), grainNoise(fc, uni.uGrainSeed + 342.0));
    }
    enc += uni.uGrain * n;
    if (uni.uGrainBg == 1) { bg = vec4f(clamp(bg.rgb + uni.uGrain * n * bg.a, vec3f(0.0), vec3f(1.0)), bg.a); }
  }
  if (cov > 0.0 || max3(spill) > 1e-4) { enc += triangularDither(fc) / 255.0; }
  return vec4f(clamp(enc, vec3f(0.0), vec3f(1.0)), 1.0) * cov + bg * (1.0 - cov);
}
`,
};
