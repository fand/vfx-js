import { transitionWgsl } from "@vfx-js/core";

export const wgsl = {
    // Hard cut at halfway.
    hardCut: transitionWgsl(/* wgsl */ `
fn transition(uv: vec2f, t: f32) -> vec4f {
    if (t < 0.5) {
        return readFrom(uv);
    }
    return readTo(uv);
}
`),
    // Always lands on the new content, in both directions.
    datamosh: transitionWgsl(/* wgsl */ `
fn transition(uv: vec2f, t: f32) -> vec4f {
    if (u.reverse > 0.5) {
        return readFrom(uv);
    }
    return readTo(uv);
}
`),
};
