// Radial chromatic aberration with mirror-wrapped sampling.
// Ported from the `chromatic` shader preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/chromatic.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/chromatic.glsl.js"));

export type ChromaticParams = {
    /** Strength of the colour separation. */
    intensity: number;
    /** Radius (in normalised units) where the aberration begins. */
    radius: number;
    /** Falloff exponent of the aberration curve. */
    power: number;
};

const DEFAULT_PARAMS: ChromaticParams = {
    intensity: 0.3,
    radius: 0.0,
    power: 2.0,
};

export class ChromaticEffect implements Effect {
    params: ChromaticParams;

    constructor(initial: Partial<ChromaticParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<ChromaticParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.chromatic });
    }

    render(ctx: EffectContext): void {
        const [w, h] = ctx.dims.element;
        ctx.draw({
            wgsl: SHADERS.chromatic,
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
