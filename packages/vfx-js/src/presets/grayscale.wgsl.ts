import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    grayscale: presetModule(
        "",
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let color = readTex(uvAt(position));
    let gray = dot(color.rgb, vec3f(0.299, 0.587, 0.114));
    return vec4f(vec3f(gray), color.a);
}
`,
    ),
};
