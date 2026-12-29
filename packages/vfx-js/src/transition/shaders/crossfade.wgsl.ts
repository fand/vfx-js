import { transitionWgsl } from "../wgsl.js";

export const wgsl = {
    crossfade: transitionWgsl(/* wgsl */ `
fn transition(uv: vec2f, t: f32) -> vec4f {
    return mix(readFrom(uv), readTo(uv), t);
}
`),
};
