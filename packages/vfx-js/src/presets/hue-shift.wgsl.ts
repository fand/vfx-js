import { HSV, presetModule } from "./_common.wgsl.js";

export const wgsl = {
    hueShift: presetModule(
        `
    shift: f32,`,
        /* wgsl */ `
${HSV}
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let color = readTex(uvAt(position));
    return vec4f(hueShift(color.rgb, u.shift), color.a);
}
`,
    ),
};
