/**
 * @internal
 */
export const DEFAULT_VERTEX_SHADER = `
precision highp float;
in vec3 position;
void main() {
    gl_Position = vec4(position, 1.0);
}
`;

/**
 * GLSL ES 1.00 variant of the default vertex shader. Used when the paired
 * fragment shader is GLSL 100 so vertex/fragment versions match at link time.
 * @internal
 */
export const DEFAULT_VERTEX_SHADER_100 = `
precision highp float;
attribute vec3 position;
void main() {
    gl_Position = vec4(position, 1.0);
}
`;

/**
 * @internal
 */
export const COPY_FRAGMENT_SHADER = `
precision highp float;
uniform vec2 offset;
uniform vec2 resolution;
uniform sampler2D src;
out vec4 outColor;
void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) {
        discard;
    }
    outColor = texture(src, uv);
}
`;

/** Old names of the reveal presets. Use the `*Reveal` names instead. */
type LegacyRevealPreset =
    | "slitScanTransition"
    | "warpTransition"
    | "pixelateTransition"
    | "focusTransition";

export type ShaderPreset =
    | "none"
    | "uvGradient"
    | "rainbow"
    | "glitch"
    | "rgbGlitch"
    | "rgbShift"
    | "shine"
    | "blink"
    | "spring"
    | "duotone"
    | "tritone"
    | "hueShift"
    | "sinewave"
    | "pixelate"
    | "halftone"
    | "slitScanReveal"
    | "warpReveal"
    | "pixelateReveal"
    | "focusReveal"
    | LegacyRevealPreset
    | "invert"
    | "grayscale"
    | "vignette"
    | "chromatic";
