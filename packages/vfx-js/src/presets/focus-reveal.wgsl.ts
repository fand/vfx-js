import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    focusReveal: presetModule(
        `
    intersection: f32,`,
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);
    let t = smoothstep(0.0, 1.0, u.intersection);
    return mix(
        readTex(uv + vec2f(1.0 - t, 0.0)),
        readTex(uv + vec2f(-(1.0 - t), 0.0)),
        0.5,
    ) * u.intersection;
}
`,
    ),
};
