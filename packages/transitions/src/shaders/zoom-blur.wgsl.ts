import { IGN, SPLIT_READ, yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    zoomBlur: yUpWgsl(
        /* wgsl */ `
${SPLIT_READ}${IGN}
fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    let jitter = ign(fragCoordYUp());
    let blur = sin(t * 3.141593);
    let offset = vec2f(t * 2.0 - 1.0, 0.0) * 0.01 * blur;

    var c1 = vec4f(0.0);
    var c2 = vec4f(0.0);
    for (var n = 0.0; n < 16.0; n += 1.0) {
        let i = n + jitter;
        let uvr = (uv - 0.5) * (1.0 - blur * i * 0.02) + offset * i + 0.5;
        let uvg = (uv - 0.5) * (1.0 - blur * i * 0.04) + offset * i + 0.5;
        let uvb = (uv - 0.5) * (1.0 - blur * i * 0.05) + offset * i + 0.5;
        c1 += splitRead(uvr, uvg, uvb, false);
        c2 += splitRead(uvr, uvg, uvb, true);
    }
    return mix(c1 / 16.0, c2 / 16.0, t);
}
`,
        { fragCoord: true },
    ),
};
