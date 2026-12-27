import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    chromatic: presetModule(
        `
    intensity: f32,
    radius: f32,
    power: f32,`,
        /* wgsl */ `
fn mirrorTex(uv: vec2f) -> vec4f {
    let uv2 = 1.0 - abs(1.0 - (uv - 2.0 * floor(uv / 2.0)));
    return sampleSrc(uv2);
}

@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);

    var p = uv * 2.0 - 1.0;
    p.x *= u.resolution.x / u.resolution.y;

    let l = max(length(p) - u.radius, 0.0);
    let d = pow(l, u.power) * (u.intensity * 0.1);

    let uvR = (uv - 0.5) / (1.0 + d * 1.0) + 0.5;
    let uvG = (uv - 0.5) / (1.0 + d * 2.0) + 0.5;
    let uvB = (uv - 0.5) / (1.0 + d * 3.0) + 0.5;

    let cr = mirrorTex(uvR);
    let cg = mirrorTex(uvG);
    let cb = mirrorTex(uvB);
    return vec4f(cr.r, cg.g, cb.b, (cr.a + cg.a + cb.a) / 3.0);
}
`,
    ),
};
