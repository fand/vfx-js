// Diagonal animated rainbow hue sweep tinting the source luminance.
// Ported from the `rainbow` shader preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/rainbow.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/rainbow.glsl.js"));

export type RainbowParams = {
    /** Hue sweep speed. */
    speed: number;
    /** Spatial frequency of the diagonal gradient. */
    frequency: number;
};

const DEFAULT_PARAMS: RainbowParams = { speed: 1, frequency: 1 };

export class RainbowEffect implements Effect {
    params: RainbowParams;

    constructor(initial: Partial<RainbowParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<RainbowParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.rainbow });
    }

    render(ctx: EffectContext): void {
        const [w, h] = ctx.dims.element;
        ctx.draw({
            wgsl: SHADERS.rainbow,
            uniforms: {
                src: ctx.src,
                time: ctx.time * this.params.speed,
                aspect: (w || 1) / (h || 1),
                frequency: this.params.frequency,
            },
            target: ctx.target,
        });
    }
}
