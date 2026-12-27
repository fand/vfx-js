import { IGN, yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    swipe: yUpWgsl(
        /* wgsl */ `
const STRETCH = 0.6;
const BLUR = 0.2;
const TAPS = 16.0;
${IGN}
// The old and new content as one strip along the move.
fn strip(p: vec2f) -> vec4f {
    if (inRange(p)) {
        return fromYUp(p);
    }
    return toYUp(p + u.direction);
}

fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    // A container overflow must not show shifted content outside the element.
    if (!inRange(uv)) {
        return vec4f(0.0);
    }
    // Peaks halfway, when the content moves fastest.
    let speed = sin(t * 3.141593);
    let scale = 1.0 + abs(u.direction) * speed * STRETCH;
    let p = (uv - 0.5) / scale + 0.5 - u.direction * t;
    let jitter = ign(fragCoordYUp());
    var c = vec4f(0.0);
    for (var i = 0.0; i < TAPS; i += 1.0) {
        let k = (i + jitter) / TAPS - 0.5;
        c += strip(p + u.direction * k * speed * BLUR);
    }
    return c / TAPS;
}
`,
        // Where the content moves, y up.
        { uniforms: "direction: vec2f,", fragCoord: true },
    ),
};
