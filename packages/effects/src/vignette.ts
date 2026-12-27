// Radial edge darkening. Ported from the `vignette` shader preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/vignette.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/vignette.glsl.js"));

export type VignetteParams = {
    /** Strength of the edge darkening. */
    intensity: number;
    /** Radius (in normalised units) where the darkening begins. */
    radius: number;
    /** Falloff exponent of the darkening curve. */
    power: number;
};

const DEFAULT_PARAMS: VignetteParams = {
    intensity: 0.5,
    radius: 1.0,
    power: 2.0,
};

export class VignetteEffect implements Effect {
    params: VignetteParams;

    constructor(initial: Partial<VignetteParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<VignetteParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.vignette });
    }

    render(ctx: EffectContext): void {
        const [w, h] = ctx.dims.element;
        ctx.draw({
            wgsl: SHADERS.vignette,
            uniforms: {
                src: ctx.src,
                aspect: (w || 1) / (h || 1),
                intensity: this.params.intensity,
                radius: this.params.radius,
                power: this.params.power,
            },
            target: ctx.target,
        });
    }
}
