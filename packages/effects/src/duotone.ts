// Two-tone gradient map driven by source luminance, with an animated
// cycle. Ported from the `duotone` shader preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/duotone.wgsl.js";

/** RGBA colour, each channel in [0, 1]. */
export type Rgba = [number, number, number, number];

const SHADERS = wgslModules(wgsl, () => import("./shaders/duotone.glsl.js"));

export type DuotoneParams = {
    /** First tone (shadows). */
    color1: Rgba;
    /** Second tone (highlights). */
    color2: Rgba;
    /** Gradient cycling speed. `0` keeps the mapping static. */
    speed: number;
};

const DEFAULT_PARAMS: DuotoneParams = {
    color1: [1, 0, 0, 1],
    color2: [0, 0, 1, 1],
    speed: 0.2,
};

export class DuotoneEffect implements Effect {
    params: DuotoneParams;

    constructor(initial: Partial<DuotoneParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<DuotoneParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.duotone });
    }

    render(ctx: EffectContext): void {
        ctx.draw({
            wgsl: SHADERS.duotone,
            uniforms: {
                src: ctx.src,
                time: ctx.time,
                color1: this.params.color1,
                color2: this.params.color2,
                speed: this.params.speed,
            },
            target: ctx.target,
        });
    }
}
