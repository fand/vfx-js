// CMYK/RGB halftone. Per-channel rotated dot grids; dot radius tracks
// channel intensity at the dot centre. SRC-OVER onto `background`.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/halftone.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/halftone.glsl.js"));

export type HalftoneMode = "rgb" | "cmyk";

// Per-ink tuple: [r, g, b, density]. Density in [0, 1] scales the
// channel's dot coverage (0 disables, 1 = full). Values >1 don't add
// ink — they just collapse the AA band — so the slider caps at 1.
export type HalftoneInk = [number, number, number, number];

export type HalftoneInkPalette = {
    cyan: HalftoneInk;
    magenta: HalftoneInk;
    yellow: HalftoneInk;
    black: HalftoneInk;
    red: HalftoneInk;
    green: HalftoneInk;
    blue: HalftoneInk;
};

export type HalftoneInkPresetName = "pure" | "newsprint" | "fogra51" | "swop";

// FOGRA51 / SWOP values are CIELab(D50) solids from the standards
// converted to sRGB (rounded to 3dp), so they're representative not
// colorimetrically exact — the gamuts don't fit losslessly in sRGB.
export const HALFTONE_INK_PRESETS: Record<
    HalftoneInkPresetName,
    Partial<HalftoneInkPalette>
> = {
    pure: {
        cyan: [0, 1, 1, 1],
        magenta: [1, 0, 1, 1],
        yellow: [1, 1, 0, 1],
        black: [0, 0, 0, 1],
        red: [1, 0, 0, 1],
        green: [0, 1, 0, 1],
        blue: [0, 0, 1, 1],
    },
    newsprint: {
        cyan: [0.15, 0.73, 0.88, 1],
        magenta: [0.88, 0.12, 0.55, 1],
        yellow: [0.97, 0.93, 0.08, 1],
        black: [0.1, 0.1, 0.1, 1],
    },
    fogra51: {
        cyan: [0.0, 0.525, 0.765, 1],
        magenta: [0.827, 0.0, 0.486, 1],
        yellow: [0.984, 0.91, 0.0, 1],
        black: [0.145, 0.145, 0.145, 1],
    },
    swop: {
        cyan: [0.0, 0.557, 0.769, 1],
        magenta: [0.827, 0.02, 0.478, 1],
        yellow: [0.984, 0.902, 0.027, 1],
        black: [0.169, 0.169, 0.169, 1],
    },
};

export type HalftoneParams = {
    /** Grid pitch in physical px. */
    gridSize: number;
    /**
     * Dot size relative to the cell. 1.0 = dot exactly reaches the
     * cell corners (saturation threshold); >1.0 lets dots overlap
     * into neighbours.
     */
    dotSize: number;
    /** Soft-edge fraction of the dot radius, in [0, 1]. */
    smoothing: number;
    /** Global grid rotation in degrees, added to per-channel angles. */
    angle: number;
    /** `"rgb"` (additive) or `"cmyk"` (subtractive ink simulation). */
    mode: HalftoneMode;
    /**
     * How much black ink to use during CMYK separation, [0, 1]. CMYK
     * only: `1` = max GCR (`k = 1 - max(rgb)`); `0` = pure CMY, no K.
     * Lowering it preserves hue in dark regions that max-GCR would
     * collapse to a flat K stack.
     */
    blackAmount: number;
    /** Skip dots whose maximum extent would cross the image edge. */
    trimEdge: boolean;
    /**
     * SRC-OVER backdrop behind the dots, RGBA in [0, 1] (non-premul).
     * Default `[0, 0, 0, 0]`.
     */
    background: [number, number, number, number];
    /**
     * Per-channel inks. CMYK mode uses `cyan/magenta/yellow/black`,
     * RGB mode uses `red/green/blue`. Each ink is `[r, g, b, density]`,
     * with `density` in [0, 1] scaling coverage independently of
     * colour. Use {@link HalftoneEffect.setInkPreset} to apply named
     * presets, or write into the palette directly for custom inks.
     */
    inkPalette: HalftoneInkPalette;
};

// Default: pure RGB inks + newsprint CMYK inks.
const DEFAULT_INK_PALETTE: HalftoneInkPalette = {
    ...(HALFTONE_INK_PRESETS.pure as HalftoneInkPalette),
    ...HALFTONE_INK_PRESETS.newsprint,
};

const DEFAULT_PARAMS: HalftoneParams = {
    gridSize: 10,
    dotSize: 1.0,
    smoothing: 0.15,
    angle: 0,
    mode: "rgb",
    blackAmount: 1,
    trimEdge: true,
    background: [0, 0, 0, 0],
    inkPalette: DEFAULT_INK_PALETTE,
};

export class HalftoneEffect implements Effect {
    params: HalftoneParams;

    constructor(initial: Partial<HalftoneParams> = {}) {
        this.params = {
            ...DEFAULT_PARAMS,
            ...initial,
            // Shallow-clone the palette dict so swapping a whole ink
            // (`palette.cyan = [...]`) doesn't bleed across effects.
            // Tuples are still shared; replace, don't mutate in place.
            inkPalette: {
                ...DEFAULT_INK_PALETTE,
                ...(initial.inkPalette ?? {}),
            },
        };
    }

    setParams(updates: Partial<HalftoneParams>): void {
        Object.assign(this.params, updates);
    }

    /**
     * Apply a named ink preset. Presets are partial overlays — applying
     * a CMYK-only preset (e.g. `"fogra51"`) leaves the RGB inks alone
     * and vice versa, so a story can switch presets per mode without
     * resetting the other side.
     */
    setInkPreset(name: HalftoneInkPresetName): void {
        Object.assign(this.params.inkPalette, HALFTONE_INK_PRESETS[name]);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.halftone });
    }

    render(ctx: EffectContext): void {
        const [w, h] = ctx.dims.elementPixel;
        const ew = Math.max(1, w);
        const eh = Math.max(1, h);
        const p = this.params;
        const ink = p.inkPalette;

        ctx.draw({
            wgsl: SHADERS.halftone,
            uniforms: {
                src: ctx.src,
                srcSizePx: [ctx.src.width || 1, ctx.src.height || 1],
                elementPx: [ew, eh],
                gridSize: Math.max(1, p.gridSize),
                dotSize: Math.max(0, p.dotSize),
                smoothing: Math.max(0, Math.min(1, p.smoothing)),
                angle: p.angle,
                blackAmount: Math.max(0, Math.min(1, p.blackAmount)),
                ymck: p.mode === "cmyk" ? 1 : 0,
                trimEdge: p.trimEdge ? 1 : 0,
                background: p.background,
                cInk: ink.cyan,
                mInk: ink.magenta,
                yInk: ink.yellow,
                kInk: ink.black,
                rInk: ink.red,
                gInk: ink.green,
                bInk: ink.blue,
            },
            target: ctx.target,
        });
    }
}
