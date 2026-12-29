import { yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    zoom: yUpWgsl(/* wgsl */ `
fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    let uv1 = (uv - 0.5) * (1.0 - t) + 0.5;
    let uv2 = (uv - 0.5) / (t * 0.999 + 0.001) + 0.5;
    // Tile the new content only inside the element, so the overflow shows just the old one.
    var toColor = vec4f(0.0);
    if (inRange(uv)) {
        toColor = toYUp(fract(uv2));
    }
    return mix(fromYUp(uv1), toColor, t);
}
`),
};
