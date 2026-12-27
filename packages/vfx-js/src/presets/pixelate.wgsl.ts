import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    pixelate: presetModule(
        "",
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    var uv = uvAt(position);
    let b = sin(u.time * 2.0) * 32.0 + 48.0;
    uv = floor(uv * b) / b;
    return readTex(uv);
}
`,
    ),
};
