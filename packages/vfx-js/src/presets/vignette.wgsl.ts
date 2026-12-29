import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    vignette: presetModule(
        `
    intensity: f32,
    radius: f32,
    power: f32,`,
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);
    let color = readTex(uv);

    var p = uv * 2.0 - 1.0;
    p.x *= u.resolution.x / u.resolution.y;

    let l = max(length(p) - u.radius, 0.0);
    return color * (1.0 - pow(l, u.power) * u.intensity);
}
`,
    ),
};
