import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    warpReveal: presetModule(
        `
    enterProgress: f32,
    leaveProgress: f32,`,
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    var uv = uvAt(position);

    let t = u.enterProgress * (1.0 - u.leaveProgress);
    if (t == 0.0) {
        discard;
    }
    if (t < 1.0) {
        uv.x += sin(floor(uv.y * 300.0)) * 3.0 * exp(t * -10.0);
    }
    return readTex(uv);
}
`,
    ),
};
