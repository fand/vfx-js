import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    shine: presetModule(
        "",
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);

    let p = uv * 2.0 - 1.0;
    let a = atan2(p.y, p.x);

    let col = readTex(uv);
    let level = 1.0 + sin(a * 10.0 + u.time * 3.0) * 0.2;
    return vec4f(1.0, 1.0, 0.5, col.a) * level;
}
`,
    ),
};
