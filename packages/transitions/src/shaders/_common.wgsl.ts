import { type TransitionWgslOpts, transitionWgsl } from "@vfx-js/core";

export type YUpWgslOpts = TransitionWgslOpts & {
    /** Add `fragCoordYUp()`, the GLSL `gl_FragCoord`. The preset fills the `targetHeight` uniform. */
    fragCoord?: boolean;
};

/**
 * Build a transition module whose body works with y = 0 at the bottom, as the GLSL presets did.
 * The body defines `fn transitionYUp(uv: vec2f, t: f32) -> vec4f` and reads with `fromYUp` / `toYUp`.
 */
export function yUpWgsl(body: string, opts: YUpWgslOpts = {}): string {
    const uniforms = [
        opts.uniforms?.trim(),
        opts.fragCoord && "targetHeight: f32,",
    ]
        .filter(Boolean)
        .join("\n    ");
    const fragCoord = opts.fragCoord
        ? /* wgsl */ `
fn fragCoordYUp() -> vec2f {
    return vec2f(fragCoord.x, u.targetHeight - fragCoord.y);
}
`
        : "";
    return transitionWgsl(
        /* wgsl */ `
fn flipY(p: vec2f) -> vec2f {
    return vec2f(p.x, 1.0 - p.y);
}

fn fromYUp(p: vec2f) -> vec4f {
    return readFrom(flipY(p));
}

fn toYUp(p: vec2f) -> vec4f {
    return readTo(flipY(p));
}
${fragCoord}${body}
fn transition(uv: vec2f, t: f32) -> vec4f {
    return transitionYUp(flipY(uv), t);
}
`,
        uniforms ? { uniforms } : {},
    );
}

/** Reads R, G and B at their own uvs from the old or new content. */
export const SPLIT_READ = /* wgsl */ `
fn splitRead(uvr: vec2f, uvg: vec2f, uvb: vec2f, to: bool) -> vec4f {
    var r: vec4f;
    var g: vec4f;
    var b: vec4f;
    if (to) {
        r = toYUp(uvr);
        g = toYUp(uvg);
        b = toYUp(uvb);
    } else {
        r = fromYUp(uvr);
        g = fromYUp(uvg);
        b = fromYUp(uvb);
    }
    return vec4f(r.r, g.g, b.b, (r.a + g.a + b.a) / 3.0);
}
`;

/** Interleaved gradient noise: a per-pixel offset that hides the bands between blur taps. */
export const IGN = /* wgsl */ `
fn ign(p: vec2f) -> f32 {
    return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715))));
}
`;

/** Mirrors reads past the edge, so a warp shows content instead of holes. */
export const MIRROR = /* wgsl */ `
fn mirror(p: vec2f) -> vec2f {
    return 1.0 - abs(1.0 - (p - 2.0 * floor(p / 2.0)));
}
`;
