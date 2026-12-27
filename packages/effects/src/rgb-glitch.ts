// Random block-based per-channel RGB displacement glitch.
// Ported from the `rgbGlitch` shader preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/rgb-glitch.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/rgb-glitch.glsl.js"));

export type RgbGlitchParams = {
    /** Time scale applied to the animation. */
    speed: number;
    /** Block shift magnitude, as a fraction of the element width (0..1). */
    amount: number;
};

const DEFAULT_PARAMS: RgbGlitchParams = { speed: 1, amount: 0.05 };

export class RgbGlitchEffect implements Effect {
    params: RgbGlitchParams;

    constructor(initial: Partial<RgbGlitchParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<RgbGlitchParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.rgbGlitch });
    }

    render(ctx: EffectContext): void {
        ctx.draw({
            wgsl: SHADERS.rgbGlitch,
            uniforms: {
                src: ctx.src,
                time: ctx.time * this.params.speed,
                amount: this.params.amount,
            },
            target: ctx.target,
        });
    }
}
