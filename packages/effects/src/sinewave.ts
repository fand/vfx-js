// Horizontal sine-wave distortion with per-channel RGB split and a small
// 3-tap horizontal blur. Ported from the `sinewave` shader preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/sinewave.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/sinewave.glsl.js"));

export type SinewaveParams = {
    /** Time scale applied to the wave animation. */
    speed: number;
    /** Wave amplitude, in CSS px. */
    amount: number;
    /** Vertical spatial frequency of the wave. */
    frequency: number;
    /** Horizontal blur radius, in CSS px (`0` disables the blur). */
    blur: number;
};

const DEFAULT_PARAMS: SinewaveParams = {
    speed: 1,
    amount: 20,
    frequency: 7,
    blur: 2,
};

export class SinewaveEffect implements Effect {
    params: SinewaveParams;

    constructor(initial: Partial<SinewaveParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<SinewaveParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.sinewave });
    }

    render(ctx: EffectContext): void {
        const width = ctx.dims.element[0] || 1;
        ctx.draw({
            wgsl: SHADERS.sinewave,
            uniforms: {
                src: ctx.src,
                time: ctx.time * this.params.speed,
                amp: this.params.amount / width,
                frequency: this.params.frequency,
                blurDx: this.params.blur / width,
            },
            target: ctx.target,
        });
    }
}
