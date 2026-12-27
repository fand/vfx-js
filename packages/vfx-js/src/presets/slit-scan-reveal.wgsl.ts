import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    slitScanReveal: presetModule(
        `
    enterProgress: f32,
    leaveProgress: f32,`,
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    var uv = uvAt(position);

    // Hidden before enter and after leave
    if (u.enterProgress == 0.0) {
        discard;
    }

    if (0.0 < u.leaveProgress) {
        let t = 1.0 - u.leaveProgress;
        uv.y = select(t, uv.y, uv.y < t);
    } else if (u.enterProgress < 1.0) {
        let t = 1.0 - u.enterProgress;
        uv.y = select(uv.y, t, uv.y < t);
    }
    return readTex(uv);
}
`,
    ),
};
