import { IGN, MIRROR, yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    lensDistortion: yUpWgsl(
        /* wgsl */ `
const TAPS = 12.0;
// Width of the growing warp's edge.
const SOFT = 0.5;
${IGN}${MIRROR}
fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    // A container overflow must not show warped content outside the element.
    if (!inRange(uv)) {
        return vec4f(0.0);
    }
    let mixT = smoothstep(0.35, 0.65, t);
    // Centered, with 1 at the top and bottom edges.
    let aspect = u.resolution.x / u.resolution.y;
    var p = uv * 2.0 - 1.0;
    p.x *= aspect;
    let l = length(p);
    // The first half grows the warp out from the center; the second half relaxes it.
    var amount = sin(t * 3.141593);
    if (t < 0.5) {
        let reach = t * 2.0 * (length(vec2f(aspect, 1.0)) + SOFT);
        amount = 1.0 - smoothstep(reach - SOFT, reach, l);
    }
    let jitter = ign(fragCoordYUp());
    // The old content zooms from 1 to 1 + zoom; the new one from 1 + zoom back to 1.
    let zoomFrom = 1.0 + u.zoom * t;
    let zoomTo = 1.0 + u.zoom * (1.0 - t);

    var rgb = vec3f(0.0);
    var total = vec3f(0.0);
    var alpha = 0.0;
    for (var n = 0.0; n < TAPS; n += 1.0) {
        let k = (n + jitter) / TAPS;
        let s = amount * u.strength * (1.0 + u.dispersion * (k - 0.5) * 2.0);
        var q = p * (1.0 - l * s);
        q.x /= aspect;
        var c = vec4f(0.0);
        if (mixT < 1.0) {
            c += fromYUp(mirror(q / zoomFrom * 0.5 + 0.5)) * (1.0 - mixT);
        }
        if (mixT > 0.0) {
            c += toYUp(mirror(q / zoomTo * 0.5 + 0.5)) * mixT;
        }
        // Each tap adds to the color channels near its place in the spectrum.
        let w = max(vec3f(0.0), 1.0 - abs(vec3f(k) - vec3f(0.0, 0.5, 1.0)) * 2.0);
        rgb += c.rgb * w;
        total += w;
        alpha += c.a;
    }
    return vec4f(rgb / total, alpha / TAPS);
}
`,
        {
            uniforms: "strength: f32, dispersion: f32, zoom: f32,",
            fragCoord: true,
        },
    ),
};
