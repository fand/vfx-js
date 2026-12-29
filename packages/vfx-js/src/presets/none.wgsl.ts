import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    none: presetModule(
        "",
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);
    if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) {
        discard;
    }
    return sampleSrc(uv);
}
`,
    ),
};
