import { yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    slitScan: yUpWgsl(/* wgsl */ `
const LAG = vec3f(0.0, 0.2, 0.4);

fn splitRead(xr: f32, xg: f32, xb: f32, y: f32, to: bool) -> vec4f {
    var r: vec4f;
    var g: vec4f;
    var b: vec4f;
    if (to) {
        r = toYUp(vec2f(xr, y));
        g = toYUp(vec2f(xg, y));
        b = toYUp(vec2f(xb, y));
    } else {
        r = fromYUp(vec2f(xr, y));
        g = fromYUp(vec2f(xg, y));
        b = fromYUp(vec2f(xb, y));
    }
    return vec4f(r.r, g.g, b.b, (r.a + g.a + b.a) / 3.0);
}

fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    // A container overflow must not show smeared content outside the element.
    if (!inRange(uv)) {
        return vec4f(0.0);
    }
    let span = 1.0 + LAG.b;
    // Each sweep ends fully smeared; a quick fade joins them.
    let mixT = smoothstep(0.48, 0.52, t);
    var c = vec4f(0.0);
    if (mixT < 1.0) {
        // Left of the line repeats the column under it.
        let line = clamp(t / 0.48, 0.0, 1.0) * span - LAG;
        let x = clamp(max(vec3f(uv.x), line), vec3f(0.0), vec3f(1.0));
        c += splitRead(x.r, x.g, x.b, uv.y, false) * (1.0 - mixT);
    }
    if (mixT > 0.0) {
        // Right of the line repeats the column under it.
        let line = clamp((t - 0.52) / 0.48, 0.0, 1.0) * span - LAG;
        let x = clamp(min(vec3f(uv.x), line), vec3f(0.0), vec3f(1.0));
        c += splitRead(x.r, x.g, x.b, uv.y, true) * mixT;
    }
    return c;
}
`),
};
