// Stretches a single scan line across a band of the image. Below the
// offset line the image is untouched; across `reach` above it the line's
// pixels are smeared; past that the rest of the image is shifted up by
// `reach`. Ported (and reshaped) from Figma's "Pixel stretch" effect.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/pixel-stretch.wgsl.js";

const SHADERS = wgslModules(
    wgsl,
    () => import("./shaders/pixel-stretch.glsl.js"),
);

export type PixelStretchParams = {
    /** Stretch line position along the axis, in [-1, 1] (0 = center). */
    offset: number;
    /** Height of the stretch band, as a fraction of the element. */
    reach: number;
    /** Soften the band's edges, in [0, 1]. */
    smoothness: number;
    /** Effect center X, in [0, 1]. */
    centerX: number;
    /** Effect center Y, in [0, 1]. */
    centerY: number;
    /** Stretch direction, in degrees. */
    angle: number;
};

const DEFAULT_PARAMS: PixelStretchParams = {
    offset: 0,
    reach: 0.1,
    smoothness: 0,
    centerX: 0.5,
    centerY: 0.5,
    angle: 45,
};

export class PixelStretchEffect implements Effect {
    params: PixelStretchParams;

    constructor(initial: Partial<PixelStretchParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<PixelStretchParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.pixelStretch });
    }

    render(ctx: EffectContext): void {
        const p = this.params;
        ctx.draw({
            wgsl: SHADERS.pixelStretch,
            uniforms: {
                src: ctx.src,
                center: [p.centerX, p.centerY],
                angle: p.angle,
                offset: p.offset,
                reach: Math.max(0, p.reach),
                smoothness: Math.max(0, p.smoothness),
            },
            target: ctx.target,
        });
    }
}
