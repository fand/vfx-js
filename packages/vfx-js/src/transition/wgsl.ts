/**
 * Options of {@link transitionWgsl}.
 * @experimental
 */
export type TransitionWgslOpts = {
    /**
     * Your uniforms, as members of the WGSL uniform struct, e.g.
     * `"direction: vec2f, amount: f32,"`. Read them as `u.direction`.
     * Fill them from {@link ShaderTransition.uniforms} by the same names.
     */
    uniforms?: string;
};

/**
 * Build the WGSL module of a {@link ShaderTransition} from a body that
 * defines `fn transition(uv: vec2f, t: f32) -> vec4f`.
 *
 * The module gives the body:
 * - `readFrom(p)` / `readTo(p)`: the old and new content at uv `p`,
 *   premultiplied, transparent outside [0, 1]. They swap roles when the
 *   run plays in reverse, so the body only writes the forward animation.
 * - `inRange(p)`: whether `p` is inside [0, 1].
 * - `fragCoord`: the pixel position in the target.
 * - `u.t`, `u.reverse`, `u.resolution` (element size in px), `u.time`,
 *   and your uniforms.
 *
 * uv and `fragCoord` have y = 0 at the top.
 * Binding numbers 0 to 4 of group 0 belong to the module; give your own
 * textures 5 and up.
 *
 * ```ts
 * class Fade extends ShaderTransition {
 *     readonly name = "fade";
 *     readonly wgsl = transitionWgsl(`
 * fn transition(uv: vec2f, t: f32) -> vec4f {
 *     return mix(readFrom(uv), readTo(uv), t);
 * }`);
 * }
 * ```
 * @experimental
 */
export function transitionWgsl(
    body: string,
    opts: TransitionWgslOpts = {},
): string {
    return /* wgsl */ `
struct Uniforms {
    t: f32,
    reverse: f32,
    resolution: vec2f,
    time: f32,
    srcRectUv: vec4f,${opts.uniforms ? `\n    ${opts.uniforms.trim()}` : ""}
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var fromTexture: texture_2d<f32>;
@group(0) @binding(2) var fromTextureSampler: sampler;
@group(0) @binding(3) var src: texture_2d<f32>;
@group(0) @binding(4) var srcSampler: sampler;

var<private> fragCoord: vec4f;

fn inRange(p: vec2f) -> bool {
    return all(p >= vec2f(0.0)) && all(p <= vec2f(1.0));
}

fn sampleFrom(p: vec2f) -> vec4f {
    return textureSampleLevel(fromTexture, fromTextureSampler, p, 0.0);
}

fn sampleTo(p: vec2f) -> vec4f {
    return textureSampleLevel(src, srcSampler, u.srcRectUv.xy + p * u.srcRectUv.zw, 0.0);
}

fn readFrom(p: vec2f) -> vec4f {
    if (!inRange(p)) {
        return vec4f(0.0);
    }
    if (u.reverse > 0.5) {
        return sampleTo(p);
    }
    return sampleFrom(p);
}

fn readTo(p: vec2f) -> vec4f {
    if (!inRange(p)) {
        return vec4f(0.0);
    }
    if (u.reverse > 0.5) {
        return sampleFrom(p);
    }
    return sampleTo(p);
}
${body}
@fragment
fn main(@builtin(position) position: vec4f, @location(1) uvContent: vec2f) -> @location(0) vec4f {
    fragCoord = position;
    return transition(uvContent, select(u.t, 1.0 - u.t, u.reverse > 0.5));
}
`;
}
