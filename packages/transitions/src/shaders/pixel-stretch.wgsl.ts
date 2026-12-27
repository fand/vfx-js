import { yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    pixelStretch: yUpWgsl(/* wgsl */ `
const SMOOTH = 0.05;

// Quadratic smooth min (Inigo Quilez) to round the corner where the streaks start.
fn smin(a: f32, b: f32, k: f32) -> f32 {
    let h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

fn smax(a: f32, b: f32, k: f32) -> f32 {
    return -smin(-a, -b, k);
}

fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    // A container overflow must not show stretched content outside the element.
    if (!inRange(uv)) {
        return vec4f(0.0);
    }
    let mixT = smoothstep(0.4, 0.6, t);
    var c = vec4f(0.0);
    if (mixT < 1.0) {
        // Above the line repeats the row under it.
        let line = mix(1.0 + SMOOTH, -SMOOTH, smoothstep(0.0, 0.4, t));
        let y = clamp(smin(uv.y, line, SMOOTH), 0.0, 1.0);
        c += fromYUp(vec2f(uv.x, y)) * (1.0 - mixT);
    }
    if (mixT > 0.0) {
        // Below the line repeats the row under it.
        let line = mix(1.0 + SMOOTH, -SMOOTH, smoothstep(0.6, 1.0, t));
        let y = clamp(smax(uv.y, line, SMOOTH), 0.0, 1.0);
        c += toYUp(vec2f(uv.x, y)) * mixT;
    }
    return c;
}
`),
};
