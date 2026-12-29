import { HSV, presetModule } from "./_common.wgsl.js";

export const wgsl = {
    rainbow: presetModule(
        "",
        /* wgsl */ `
${HSV}
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = uvAt(position);
    var uv2 = uv;
    uv2.x *= u.resolution.x / u.resolution.y;

    let x = (uv2.x - uv2.y) - fract(u.time);

    let img = readTex(uv);
    let gray = length(img.rgb);
    return vec4f(hueShift(vec3f(1.0, 0.0, 0.0), x) * gray, img.a);
}
`,
    ),
};
