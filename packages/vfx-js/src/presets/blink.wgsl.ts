import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    blink: presetModule(
        "",
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);
    return readTex(uv) * (sin(u.time * 5.0) * 0.2 + 0.8);
}
`,
    ),
};
