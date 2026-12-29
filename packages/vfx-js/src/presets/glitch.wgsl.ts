import { presetModule, ROW_NOISE } from "./_common.wgsl.js";

export const wgsl = {
    glitch: presetModule(
        "",
        /* wgsl */ `
${ROW_NOISE}
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);
    var color = readTex(uv);

    let t = floorMod(u.time, 3.14 * 10.0);

    var v = fract(sin(t * 2.0) * 700.0);
    if (abs(nn(uv.y, t)) < 1.2) {
        v *= 0.01;
    }

    // Chromatic aberration
    let focus = vec2f(0.5);
    let d = v * 0.6;
    var ruv = focus + (uv - focus) * (1.0 - d);
    var guv = focus + (uv - focus) * (1.0 - 2.0 * d);
    var buv = focus + (uv - focus) * (1.0 - 3.0 * d);

    if (v > 0.1) {
        // Shift random rows
        let y = floor(uv.y * 13.0 * sin(35.0 * t)) + 1.0;
        if (sin(36.0 * y * v) > 0.9) {
            ruv.x = uv.x + sin(76.0 * y) * 0.1;
            guv.x = uv.x + sin(34.0 * y) * 0.1;
            buv.x = uv.x + sin(59.0 * y) * 0.1;
        }

        // RGB shift
        v = pow(v * 1.5, 2.0) * 0.15;
        color = vec4f(color.rgb * 0.3, color.a);
        color.r += readTex(vec2f(uv.x + sin(t * 123.45) * v, uv.y)).r;
        color.g += readTex(vec2f(uv.x + sin(t * 157.67) * v, uv.y)).g;
        color.b += readTex(vec2f(uv.x + sin(t * 143.67) * v, uv.y)).b;
    }

    if (abs(nn(uv.y, t)) > 1.1) {
        color.r = color.r * 0.5 + color.r * sampleSrc(ruv).r;
        color.g = color.g * 0.5 + color.g * sampleSrc(guv).g;
        color.b = color.b * 0.5 + color.b * sampleSrc(buv).b;
        color *= 2.0;
    }

    color.a = smoothstep(0.0, 0.8, max(color.r, max(color.g, color.b)));
    return color;
}
`,
    ),
};
