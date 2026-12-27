// Quantizes the image with an ordered/threshold dither for a retro,
// reduced-color look. Ported from Figma's "Dither" shader effect.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { parseHexColor } from "./_figma-common.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/dither.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/dither.glsl.js"));

export type DitherStyle =
    | "bayer2"
    | "bayer4"
    | "bayer8"
    | "bayer16"
    | "blueNoise"
    | "threshold";

const DITHER_STYLES: Record<DitherStyle, number> = {
    bayer2: 0,
    bayer4: 1,
    bayer8: 2,
    bayer16: 3,
    blueNoise: 4,
    threshold: 5,
};

export type DitherParams = {
    /** Dither pattern. */
    style: DitherStyle;
    /** Pattern scale, in px per dither cell. */
    size: number;
    /** Quantization steps per channel. */
    levels: number;
    /** Brightness applied before quantization (1 = unchanged). */
    brightness: number;
    /** Contrast applied before quantization (1 = unchanged). */
    contrast: number;
    /** Output a single tinted channel instead of RGB. */
    mono: boolean;
    /** Foreground tint for mono mode. Accepts a hex string. */
    monoColor: string;
};

const DEFAULT_PARAMS: DitherParams = {
    style: "bayer16",
    size: 2,
    levels: 3,
    brightness: 1,
    contrast: 1,
    mono: false,
    monoColor: "#ffffff",
};

export class DitherEffect implements Effect {
    params: DitherParams;

    constructor(initial: Partial<DitherParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<DitherParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.dither });
    }

    render(ctx: EffectContext): void {
        const p = this.params;
        const [w, h] = ctx.dims.elementPixel;
        ctx.draw({
            wgsl: SHADERS.dither,
            uniforms: {
                src: ctx.src,
                resolution: [Math.max(1, w), Math.max(1, h)],
                style: DITHER_STYLES[p.style] ?? 5,
                size: Math.max(1, p.size),
                levels: Math.max(2, p.levels),
                brightness: p.brightness,
                contrast: p.contrast,
                mono: p.mono ? 1 : 0,
                monoColor: parseHexColor(p.monoColor),
            },
            target: ctx.target,
        });
    }
}
