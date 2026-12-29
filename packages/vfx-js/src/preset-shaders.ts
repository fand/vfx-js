import type { ShaderLanguage } from "./backend.js";
import type { ShaderPreset } from "./constants.js";

const LEGACY_NAMES = {
    slitScanTransition: "slitScanReveal",
    warpTransition: "warpReveal",
    pixelateTransition: "pixelateReveal",
    focusTransition: "focusReveal",
} as const satisfies Partial<Record<ShaderPreset, ShaderPreset>>;

type LegacyName = keyof typeof LEGACY_NAMES;
type PresetName = Exclude<ShaderPreset, LegacyName>;
type Wgsl = Promise<{ wgsl: Record<string, string> }>;
type Glsl = Promise<{ glsl: Record<string, string> }>;

// Each preset loads on its own, so an app only downloads the presets it uses.
// WebGL needs the WGSL too: its uniform layout fills the GLSL's block.
const LOADERS: Record<PresetName, [() => Wgsl, () => Glsl]> = {
    none: [
        () => import("./presets/none.wgsl.js"),
        () => import("./presets/none.glsl.js"),
    ],
    uvGradient: [
        () => import("./presets/uv-gradient.wgsl.js"),
        () => import("./presets/uv-gradient.glsl.js"),
    ],
    rainbow: [
        () => import("./presets/rainbow.wgsl.js"),
        () => import("./presets/rainbow.glsl.js"),
    ],
    glitch: [
        () => import("./presets/glitch.wgsl.js"),
        () => import("./presets/glitch.glsl.js"),
    ],
    rgbGlitch: [
        () => import("./presets/rgb-glitch.wgsl.js"),
        () => import("./presets/rgb-glitch.glsl.js"),
    ],
    rgbShift: [
        () => import("./presets/rgb-shift.wgsl.js"),
        () => import("./presets/rgb-shift.glsl.js"),
    ],
    shine: [
        () => import("./presets/shine.wgsl.js"),
        () => import("./presets/shine.glsl.js"),
    ],
    blink: [
        () => import("./presets/blink.wgsl.js"),
        () => import("./presets/blink.glsl.js"),
    ],
    spring: [
        () => import("./presets/spring.wgsl.js"),
        () => import("./presets/spring.glsl.js"),
    ],
    duotone: [
        () => import("./presets/duotone.wgsl.js"),
        () => import("./presets/duotone.glsl.js"),
    ],
    tritone: [
        () => import("./presets/tritone.wgsl.js"),
        () => import("./presets/tritone.glsl.js"),
    ],
    hueShift: [
        () => import("./presets/hue-shift.wgsl.js"),
        () => import("./presets/hue-shift.glsl.js"),
    ],
    sinewave: [
        () => import("./presets/sinewave.wgsl.js"),
        () => import("./presets/sinewave.glsl.js"),
    ],
    pixelate: [
        () => import("./presets/pixelate.wgsl.js"),
        () => import("./presets/pixelate.glsl.js"),
    ],
    halftone: [
        () => import("./presets/halftone.wgsl.js"),
        () => import("./presets/halftone.glsl.js"),
    ],
    slitScanReveal: [
        () => import("./presets/slit-scan-reveal.wgsl.js"),
        () => import("./presets/slit-scan-reveal.glsl.js"),
    ],
    warpReveal: [
        () => import("./presets/warp-reveal.wgsl.js"),
        () => import("./presets/warp-reveal.glsl.js"),
    ],
    pixelateReveal: [
        () => import("./presets/pixelate-reveal.wgsl.js"),
        () => import("./presets/pixelate-reveal.glsl.js"),
    ],
    focusReveal: [
        () => import("./presets/focus-reveal.wgsl.js"),
        () => import("./presets/focus-reveal.glsl.js"),
    ],
    invert: [
        () => import("./presets/invert.wgsl.js"),
        () => import("./presets/invert.glsl.js"),
    ],
    grayscale: [
        () => import("./presets/grayscale.wgsl.js"),
        () => import("./presets/grayscale.glsl.js"),
    ],
    vignette: [
        () => import("./presets/vignette.wgsl.js"),
        () => import("./presets/vignette.glsl.js"),
    ],
    chromatic: [
        () => import("./presets/chromatic.wgsl.js"),
        () => import("./presets/chromatic.glsl.js"),
    ],
};

/**
 * A preset's shader. `glsl` is the GLSL the build made from `wgsl`,
 * loaded on the WebGL backend only.
 * @internal
 */
export type PresetShader = { wgsl: string; glsl?: string };

/** @internal */
export function isShaderPreset(name: string): name is ShaderPreset {
    return Object.hasOwn(LOADERS, name) || Object.hasOwn(LEGACY_NAMES, name);
}

/** @internal */
export async function loadPreset(
    preset: ShaderPreset,
    language: ShaderLanguage,
): Promise<PresetShader> {
    const name = LEGACY_NAMES[preset as LegacyName] ?? (preset as PresetName);
    const [loadWgsl, loadGlsl] = LOADERS[name];
    if (language === "wgsl") {
        return { wgsl: (await loadWgsl()).wgsl[name] };
    }
    const [w, g] = await Promise.all([loadWgsl(), loadGlsl()]);
    return { wgsl: w.wgsl[name], glsl: g.glsl[name] };
}
