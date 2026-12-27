import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    invert: presetModule(
        "",
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let color = readTex(uvAt(position));
    return vec4f(1.0 - color.rgb, color.a);
}
`,
    ),
};
