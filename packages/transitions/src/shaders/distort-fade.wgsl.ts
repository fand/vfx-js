import { MIRROR, yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    distortFade: yUpWgsl(/* wgsl */ `
const STRENGTH = 0.15;
const SCALE = 1.0;

// 2D simplex noise (Ashima Arts, MIT).
fn mod289v2(x: vec2f) -> vec2f {
    return x - 289.0 * floor(x / 289.0);
}

fn mod289v3(x: vec3f) -> vec3f {
    return x - 289.0 * floor(x / 289.0);
}

fn permute(x: vec3f) -> vec3f {
    return mod289v3(((x * 34.0) + 1.0) * x);
}

fn snoise(v: vec2f) -> f32 {
    const C = vec4f(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    var i = floor(v + dot(v, C.yy));
    let x0 = v - i + dot(i, C.xx);
    let i1 = select(vec2f(0.0, 1.0), vec2f(1.0, 0.0), x0.x > x0.y);
    var x12 = x0.xyxy + C.xxzz;
    x12 = vec4f(x12.xy - i1, x12.zw);
    i = mod289v2(i);
    let p = permute(permute(i.y + vec3f(0.0, i1.y, 1.0)) + i.x + vec3f(0.0, i1.x, 1.0));
    var m = max(0.5 - vec3f(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), vec3f(0.0));
    m = m * m;
    m = m * m;
    let x = 2.0 * fract(p * C.www) - 1.0;
    let h = abs(x) - 0.5;
    let ox = floor(x + 0.5);
    let a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    let g = vec3f(a0.x * x0.x + h.x * x0.y, a0.yz * x12.xz + h.yz * x12.yw);
    return 130.0 * dot(m, g);
}

// Two octaves, so the warp has both large swirls and finer ripples.
fn fbm(p: vec2f) -> f32 {
    return snoise(p) * 0.7 + snoise(p * 2.3 + 17.0) * 0.3;
}
${MIRROR}
fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    // A container overflow must not show warped content outside the element.
    if (!inRange(uv)) {
        return vec4f(0.0);
    }
    let amount = sin(t * 3.141593);
    var p = uv * u.resolution / min(u.resolution.x, u.resolution.y) * SCALE;
    // The noise drifts as the run goes, so the warp flows instead of only growing.
    p += t * 1.5;
    let offset = vec2f(fbm(p), fbm(p + vec2f(31.7, 11.3))) * STRENGTH * amount;
    let q = mirror(uv + offset);
    return mix(fromYUp(q), toYUp(q), smoothstep(0.3, 0.7, t));
}
`),
};
