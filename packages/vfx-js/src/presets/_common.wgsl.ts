/**
 * A preset's WGSL module: the uniforms every preset gets, plus `fields`,
 * and the helpers below, then `body`.
 * Presets work in uv with y = 0 at the bottom, as the GLSL presets did,
 * so patterns that depend on y draw the same picture.
 */
export function presetModule(fields: string, body: string): string {
    return /* wgsl */ `
struct Uniforms {
    resolution: vec2f,
    offset: vec2f,
    time: f32,
    autoCrop: u32,
    vfxOffsetHeight: f32,${fields}
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

// Px from the element's bottom-left corner, as gl_FragCoord - offset was.
fn fragCoordAt(position: vec4f) -> vec2f {
    let p = position.xy - u.offset;
    return vec2f(p.x, u.vfxOffsetHeight - p.y);
}

// Element uv with y = 0 at the bottom.
fn uvAt(position: vec4f) -> vec2f {
    return fragCoordAt(position) / u.resolution;
}

// Source has no mips, so level 0 is what texture() read.
fn sampleSrc(uv: vec2f) -> vec4f {
    return textureSampleLevel(src, srcSampler, vec2f(uv.x, 1.0 - uv.y), 0.0);
}

fn readTex(uv: vec2f) -> vec4f {
    let outside = any(uv < vec2f(0.0)) || any(uv > vec2f(1.0));
    if (u.autoCrop != 0u && outside) {
        return vec4f(0.0);
    }
    return sampleSrc(uv);
}

// GLSL mod(): the result has the sign of y.
fn floorMod(x: f32, y: f32) -> f32 {
    return x - y * floor(x / y);
}
${body}`;
}

export const HSV = /* wgsl */ `
fn hsv2rgb(c: vec3f) -> vec3f {
    let K = vec4f(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    let p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, vec3f(0.0), vec3f(1.0)), c.y);
}

fn rgb2hsv(c: vec3f) -> vec3f {
    let K = vec4f(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    let p = mix(vec4f(c.bg, K.wz), vec4f(c.gb, K.xy), step(c.b, c.g));
    let q = mix(vec4f(p.xyw, c.r), vec4f(c.r, p.yzx), step(p.x, c.r));
    let d = q.x - min(q.w, q.y);
    let e = 1.0e-10;
    return vec3f(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

fn hueShift(rgb: vec3f, t: f32) -> vec3f {
    var hsv = rgb2hsv(rgb);
    hsv.x = fract(hsv.x + t);
    return hsv2rgb(hsv);
}
`;

// Row noise shared by glitch and rgbShift.
export const ROW_NOISE = /* wgsl */ `
fn nn(y: f32, t: f32) -> f32 {
    var n = sin(y * 0.07 + t * 8.0 + sin(y * 0.5 + t * 10.0)) +
        sin(y * 0.7 + t * 2.0 + sin(y * 0.3 + t * 8.0)) * 0.7 +
        sin(y * 1.1 + t * 2.8) * 0.4;
    n += sin(y * 124.0 + t * 100.7) * sin(y * 877.0 - t * 38.8) * 0.3;
    return n;
}
`;
