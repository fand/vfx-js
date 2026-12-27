import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    tritone: presetModule(
        `
    color1: vec4f,
    color2: vec4f,
    color3: vec4f,
    speed: f32,`,
        /* wgsl */ `
@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let color = readTex(uvAt(position));

    let gray = dot(color.rgb, vec3f(0.2, 0.7, 0.08));
    let t = floorMod(gray * 3.0 + u.time * u.speed, 3.0);

    var out: vec4f;
    if (t < 1.0) {
        out = mix(u.color1, u.color2, fract(t));
    } else if (t < 2.0) {
        out = mix(u.color2, u.color3, fract(t));
    } else {
        out = mix(u.color3, u.color1, fract(t));
    }
    return out * color.a;
}
`,
    ),
};
