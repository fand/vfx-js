import { SPLIT_READ, yUpWgsl } from "./_common.wgsl.js";

export const wgsl = {
    glitch: yUpWgsl(
        /* wgsl */ `
fn gnoise(y: f32) -> f32 {
    return sin(y * 7.0) * sin(y * 17.0) * sin(y * 59.0);
}

fn gnoise2(p: vec2f) -> vec2f {
    return vec2f(gnoise(p.x), gnoise(p.y + 100.0));
}
${SPLIT_READ}
fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    // A container overflow must not show wrapped content outside the element.
    if (!inRange(uv)) {
        return vec4f(0.0);
    }
    let shift = sin(floor(t * 10.0 + 0.5) / 10.0 * 3.141593) * u.amount;
    let n = t * u.speed;
    var uvr = uv;
    var uvg = uv;
    var uvb = uv;
    if (gnoise(n * 3.0 + 10.0) > 0.0) {
        uvr += gnoise2(vec2f(floor(n * 21.0), floor(n * 31.0))) * vec2f(1.0, 0.1) * shift;
        uvg += gnoise2(vec2f(floor(n * 22.0), floor(n * 32.0))) * vec2f(1.0, 0.1) * shift;
        uvb += gnoise2(vec2f(floor(n * 23.0), floor(n * 33.0))) * vec2f(1.0, 0.1) * shift;
    }
    // Wrap so shifted areas show content rather than holes.
    uvr = fract(uvr);
    uvg = fract(uvg);
    uvb = fract(uvb);

    let c1 = splitRead(uvr, uvg, uvb, false);
    let c2 = splitRead(uvr, uvg, uvb, true);
    return mix(c1, c2, step(0.5, t));
}
`,
        { uniforms: "amount: f32, speed: f32," },
    ),
};
