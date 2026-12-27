import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    uvGradient: presetModule(
        "",
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);
    let color = vec4f(uv, sin(u.time) * 0.5 + 0.5, 1.0);
    let img = readTex(uv);
    return color * smoothstep(0.0, 1.0, img.a);
}
`,
    ),
};
