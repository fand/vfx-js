// Per-channel horizontal RGB shift driven by a layered noise band.
// Ported from the `rgbShift` shader preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/rgb-shift.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/rgb-shift.glsl.js"));

export type RgbShiftParams = {
    /** Time scale applied to the animation. */
    speed: number;
    /** Maximum horizontal channel shift, in CSS px. */
    amount: number;
};

const DEFAULT_PARAMS: RgbShiftParams = { speed: 1, amount: 10 };

export class RgbShiftEffect implements Effect {
    params: RgbShiftParams;

    constructor(initial: Partial<RgbShiftParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<RgbShiftParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.rgbShift });
    }

    render(ctx: EffectContext): void {
        const width = ctx.dims.element[0] || 1;
        ctx.draw({
            wgsl: SHADERS.rgbShift,
            uniforms: {
                src: ctx.src,
                time: ctx.time * this.params.speed,
                amp: this.params.amount / width,
            },
            target: ctx.target,
        });
    }
}
