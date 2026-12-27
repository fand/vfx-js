import { IGN, yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    crosszoom: yUpWgsl(
        /* wgsl */ `
const STRENGTH = 0.4;
const TAPS = 16.0;
${IGN}
// Quintic ease in/out, so the blur builds up and settles smoothly.
fn ease(x: f32) -> f32 {
    if (x < 0.5) {
        return 16.0 * x * x * x * x * x;
    }
    return 1.0 + 16.0 * pow(x - 1.0, 5.0);
}

fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    let mixT = smoothstep(0.0, 1.0, ease(t));
    let strength = sin(t * 3.141593) * STRENGTH;
    let dir = vec2f(0.5) - uv;
    let jitter = ign(fragCoordYUp());

    var c = vec4f(0.0);
    var total = 0.0;
    for (var n = 0.0; n < TAPS; n += 1.0) {
        let k = (n + jitter) / TAPS;
        // Weight taps near the pixel more, so edges stay readable.
        let w = 4.0 * (k - k * k);
        let p = uv + dir * k * strength;
        c += mix(fromYUp(p), toYUp(p), mixT) * w;
        total += w;
    }
    return c / total;
}
`,
        { fragCoord: true },
    ),
};
