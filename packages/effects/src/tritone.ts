// Three-tone gradient map driven by source luminance, with an animated
// cycle. Ported from the `tritone` shader preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import type { Rgba } from "./duotone.js";
import { wgsl } from "./shaders/tritone.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/tritone.glsl.js"));

export type TritoneParams = {
    /** First tone. */
    color1: Rgba;
    /** Second tone. */
    color2: Rgba;
    /** Third tone. */
    color3: Rgba;
    /** Gradient cycling speed. `0` keeps the mapping static. */
    speed: number;
};

const DEFAULT_PARAMS: TritoneParams = {
    color1: [1, 0, 0, 1],
    color2: [0, 1, 0, 1],
    color3: [0, 0, 1, 1],
    speed: 0.2,
};

export class TritoneEffect implements Effect {
    params: TritoneParams;

    constructor(initial: Partial<TritoneParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<TritoneParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.tritone });
    }

    render(ctx: EffectContext): void {
        ctx.draw({
            wgsl: SHADERS.tritone,
            uniforms: {
                src: ctx.src,
                time: ctx.time,
                color1: this.params.color1,
                color2: this.params.color2,
                color3: this.params.color3,
                speed: this.params.speed,
            },
            target: ctx.target,
        });
    }
}
