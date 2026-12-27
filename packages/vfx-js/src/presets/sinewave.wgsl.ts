import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    sinewave: presetModule(
        "",
        /* wgsl */ `
fn draw(uv: vec2f) -> vec4f {
    var uvr = uv;
    var uvg = uv;
    var uvb = uv;

    let amp = 20.0 / u.resolution.x;

    uvr.x += sin(uv.y * 7.0 + u.time * 3.0) * amp;
    uvg.x += sin(uv.y * 7.0 + u.time * 3.0 + 0.4) * amp;
    uvb.x += sin(uv.y * 7.0 + u.time * 3.0 + 0.8) * amp;

    let cr = readTex(uvr);
    let cg = readTex(uvg);
    let cb = readTex(uvb);
    return vec4f(cr.r, cg.g, cb.b, cr.a + cg.a + cb.a);
}

@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);

    // Blur along x
    let dx = vec2f(2.0, 0.0) / u.resolution.x;
    return (draw(uv) * 2.0 + draw(uv + dx) + draw(uv - dx)) / 4.0;
}
`,
    ),
};
