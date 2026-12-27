import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    spring: presetModule(
        "",
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    var uv = uvAt(position);
    uv = (uv - 0.5) * (1.05 + sin(u.time * 5.0) * 0.05) + 0.5;
    return readTex(uv);
}
`,
    ),
};
