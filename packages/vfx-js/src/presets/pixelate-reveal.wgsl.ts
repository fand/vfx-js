import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    pixelateReveal: presetModule(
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
    } else if (t < 1.0) {
        let b = max(1.0, floor(t * 64.0));
        uv = (floor(uv * b) + 0.5) / b;
    }
    return readTex(uv);
}
`,
    ),
};
