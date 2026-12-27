import { yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    glitchSlide: yUpWgsl(/* wgsl */ `
// The old content, then the new one to its right, as one strip.
fn strip(p: vec2f) -> vec4f {
    if (p.x < 1.0) {
        return fromYUp(p);
    }
    return toYUp(vec2f(p.x - 1.0, p.y));
}

// Each stripe slows down as it lands, so the end does not snap.
fn shift(x: f32) -> f32 {
    let c = clamp(x, 0.0, 1.0);
    return 1.0 - (1.0 - c) * (1.0 - c);
}

fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    // A container overflow must not show wrapped content outside the element.
    if (!inRange(uv)) {
        return vec4f(0.0);
    }
    let y = floor(uv.y * 53.0) / 53.0;
    let n = sin(y * 7.0) * sin(y * 17.0) * sin(y * 59.0) * 0.5 + 0.5;

    // Fade the shift in over the first 5% so the start matches the idle content.
    let k = min(t * 20.0, 1.0);
    let uvr = vec2f(uv.x + shift(t * 1.8 - n * 0.2 - 0.1) * k, uv.y);
    let uvg = vec2f(uv.x + shift(t * 1.8 - n * 0.2) * k, uv.y);
    let uvb = vec2f(uv.x + shift(t * 1.8 - n * 0.2 + 0.1) * k, uv.y);

    let r = strip(uvr);
    let g = strip(uvg);
    let b = strip(uvb);
    return vec4f(r.r, g.g, b.b, (r.a + g.a + b.a) / 3.0);
}
`),
};
