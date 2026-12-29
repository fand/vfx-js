// The silhouette's signed distance field in WGSL (see ../_silhouette.ts).
// WGSL_SD2 is the 2D lookup, WGSL_EXTRUDE the rounded extrusion. An effect
// with its own extrusion takes WGSL_SD2 and defines `sdf3` itself.

/** Fields of the uniform struct that WGSL_SD2 and WGSL_EXTRUDE read. */
export const SD2_UNIFORMS = /* wgsl */ `
    sdfRect: vec4f,
    halfDepth: f32,
    rounding: f32,`;

/** The field texture, at bindings `first` and `first + 1`. */
export function sd2Bindings(first: number): string {
    return /* wgsl */ `
@group(0) @binding(${first}) var sdfTex: texture_2d<f32>;
@group(0) @binding(${first + 1}) var sdfTexSampler: sampler;
`;
}

// Rows of the field run along +y of the world, as the CPU builds them.
export const WGSL_SD2 = /* wgsl */ `
fn sd2(p: vec2f) -> vec3f {
    let uv = (p - u.sdfRect.xy) / u.sdfRect.zw;
    let cuv = clamp(uv, vec2f(0.0), vec2f(1.0));
    let s = textureSampleLevel(sdfTex, sdfTexSampler, cuv, 0.0);
    let outside = (uv - cuv) * u.sdfRect.zw;
    let lo = length(outside);
    let g = select(s.gb, normalize(outside + s.gb * 0.05), lo > 0.0);
    let gLen = length(g);
    return vec3f(s.r + lo, select(vec2f(0.0, 1.0), g / gLen, gLen > 1e-5));
}
`;

export const WGSL_EXTRUDE = /* wgsl */ `
// The extrusion of a 2D sample s (from sd2) at depth z.
// x = distance, yzw = unit gradient.
fn extrude(s: vec3f, z: f32) -> vec4f {
    let sz = select(-1.0, 1.0, z >= 0.0);
    let w = vec2f(s.x + u.rounding, abs(z) - u.halfDepth + u.rounding);
    if (w.x > 0.0 && w.y > 0.0) {
        let l = length(w);
        return vec4f(l - u.rounding, vec3f(s.yz * w.x, sz * w.y) / l);
    }
    if (w.x > w.y) {
        return vec4f(w.x - u.rounding, s.yz, 0.0);
    }
    return vec4f(w.y - u.rounding, 0.0, 0.0, sz);
}

fn sdf3(p: vec3f) -> vec4f {
    return extrude(sd2(p.xy), p.z);
}
`;
