import { yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    pixelScan: yUpWgsl(
        /* wgsl */ `
const W = 0.2;
// Half width of each glowing front.
const GLOW = 0.12;
// How far the front of the new content trails the old one.
const GAP = 0.6;
const LAYERS = 3.0;

fn hash(p: vec2f) -> f32 {
    return fract(sin(dot(p, vec2f(4859.0, 3985.0))) * 3984.0);
}

fn hsv2rgb(c: vec3f) -> vec3f {
    let K = vec4f(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    let p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, vec3f(0.0), vec3f(1.0)), c.y);
}

fn sdBox(p: vec2f, r: f32) -> f32 {
    let q = abs(p) - r;
    return min(length(q), max(q.y, q.x));
}

fn aspect() -> f32 {
    return u.resolution.y / u.resolution.x;
}

// Where the front reaches the cell, in [0, 1]. Cells span [-scale, scale] in x and the aspect-scaled range in y.
fn cellPos(pi: vec2f, scale: f32) -> f32 {
    let size = vec2f(1.0, aspect());
    // A zero sweep spreads out in rings.
    if (all(u.sweep == vec2f(0.0))) {
        return length(pi / scale) / length(size);
    }
    return 0.5 + dot(pi / (scale * size * 2.0), u.sweep);
}

fn cell(p: vec2f, pi: vec2f, scale: f32, t: f32, edge: f32) -> vec4f {
    let pc = pi + 0.5;
    var uvc = pc / scale;
    uvc.y /= aspect();
    uvc = uvc * 0.5 + 0.5;
    if (!inRange(uvc)) {
        return vec4f(0.0);
    }
    // Glow only where either side has content.
    let alpha = smoothstep(0.0, 0.1, max(fromYUp(uvc).a, toYUp(uvc).a));
    var color = vec4f(hsv2rgb(vec3f((pc.x * 13.0 / pc.y * 17.0) * 0.3, 1.0, 1.0)), 1.0);
    let x = cellPos(pi, scale);
    let n = hash(pi);
    let anim = smoothstep(GLOW, 0.0, abs(x + n * W - t));
    color *= anim;
    color *= mix(1.0, clamp(0.3 / abs(sdBox(p - pc, 0.5)), 0.0, 10.0), edge * pow(anim, 10.0));
    return color * alpha;
}

fn cellsColor(p: vec2f, scale: f32, t: f32) -> vec4f {
    let pi = floor(p);
    let d = vec2f(0.0, 1.0);
    var cc = cell(p, pi, scale, t, 0.2) * 4.0;
    cc += cell(p, pi + d.xy, scale, t, 0.9);
    cc += cell(p, pi - d.xy, scale, t, 0.9);
    cc += cell(p, pi + d.yx, scale, t, 0.9);
    cc += cell(p, pi - d.yx, scale, t, 0.9);
    return cc / 8.0;
}

fn draw(uv: vec2f, p: vec2f, t: f32, scale: f32) -> vec4f {
    let pi = floor(p * scale);
    let x = cellPos(pi, scale);
    let h = x + hash(pi) * W;
    // The old content leaves at the front t; the new one arrives at a second front behind it.
    let tIn = t - GAP;
    let fadeOut = smoothstep(t, t - W, h);
    let fadeIn = smoothstep(tIn, tIn - W, h);
    let fromColor = fromYUp(uv);
    let toColor = toYUp(uv);
    let a = max(fromColor.a, toColor.a);
    let gap = u.blackout * (fadeOut - fadeIn);
    let c = fromColor * (1.0 - fadeOut) + toColor * fadeIn + vec4f(0.0, 0.0, 0.0, a) * gap;
    let glow = cellsColor(p * scale, scale, t) + cellsColor(p * scale, scale, tIn);
    return c + glow * 1.5;
}

fn transitionYUp(uv: vec2f, progress: f32) -> vec4f {
    // A container overflow must not show cells outside the element.
    if (!inRange(uv)) {
        return vec4f(0.0);
    }
    var p = uv * 2.0 - 1.0;
    p.y *= aspect();
    // Start and end with both fronts and their glow fully off the element.
    let t = mix(-GLOW, 1.0 + W * 2.0 + GAP + GLOW, progress);
    var c = vec4f(0.0);
    for (var i = 0.0; i < LAYERS; i += 1.0) {
        c += draw(uv, p, t, abs(cos(i) * 7.3 + 10.0));
    }
    c /= LAYERS;
    return vec4f(c.rgb, min(c.a, 1.0));
}
`,
        { uniforms: "blackout: f32, sweep: vec2f," },
    ),
};
