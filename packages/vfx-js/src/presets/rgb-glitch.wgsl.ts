import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    rgbGlitch: presetModule(
        "",
        /* wgsl */ `
fn random(st: vec2f) -> f32 {
    return fract(sin(dot(st, vec2f(948.0, 824.0))) * 30284.0);
}

@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);
    var uvr = uv;
    var uvg = uv;
    var uvb = uv;

    let tt = floorMod(u.time, 17.0);

    if (fract(tt * 0.73) > 0.8 || fract(tt * 0.91) > 0.8) {
        let t = floor(tt * 11.0);

        let n = random(vec2f(t, floor(uv.y * 17.7)));
        if (n > 0.7) {
            uvr.x += random(vec2f(t, 1.0)) * 0.1 - 0.05;
            uvg.x += random(vec2f(t, 2.0)) * 0.1 - 0.05;
            uvb.x += random(vec2f(t, 3.0)) * 0.1 - 0.05;
        }

        let ny = random(t * 17.0 + floor(uv * 19.7));
        if (ny > 0.7) {
            uvr.x += random(vec2f(t, 4.0)) * 0.1 - 0.05;
            uvg.x += random(vec2f(t, 5.0)) * 0.1 - 0.05;
            uvb.x += random(vec2f(t, 6.0)) * 0.1 - 0.05;
        }
    }

    let cr = readTex(uvr);
    let cg = readTex(uvg);
    let cb = readTex(uvb);
    return vec4f(cr.r, cg.g, cb.b, step(0.1, cr.a + cg.a + cb.a));
}
`,
    ),
};
