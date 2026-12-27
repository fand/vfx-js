import { presetModule, ROW_NOISE } from "./_common.wgsl.js";

export const wgsl = {
    rgbShift: presetModule(
        "",
        /* wgsl */ `
${ROW_NOISE}
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);
    var uvr = uv;
    var uvg = uv;
    var uvb = uv;

    let t = floorMod(u.time, 30.0);
    let amp = 10.0 / u.resolution.x;

    if (abs(nn(uv.y, t)) > 1.0) {
        uvr.x += nn(uv.y, t) * amp;
        uvg.x += nn(uv.y, t + 10.0) * amp;
        uvb.x += nn(uv.y, t + 20.0) * amp;
    }

    let cr = readTex(uvr);
    let cg = readTex(uvg);
    let cb = readTex(uvb);
    return vec4f(cr.r, cg.g, cb.b, smoothstep(0.0, 1.0, cr.a + cg.a + cb.a));
}
`,
    ),
};
