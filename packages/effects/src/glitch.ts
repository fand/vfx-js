// CRT-style chromatic glitch — ported from the `glitch` shader preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/glitch.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/glitch.glsl.js"));

export type GlitchParams = {
    /** Time scale applied to the animation. */
    speed: number;
    /** Overall glitch strength — scales shift and aberration amounts. */
    intensity: number;
};

const DEFAULT_PARAMS: GlitchParams = { speed: 1, intensity: 1 };

export class GlitchEffect implements Effect {
    params: GlitchParams;

    constructor(initial: Partial<GlitchParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<GlitchParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.glitch });
    }

    render(ctx: EffectContext): void {
        ctx.draw({
            wgsl: SHADERS.glitch,
            uniforms: {
                src: ctx.src,
                time: ctx.time * this.params.speed,
                intensity: this.params.intensity,
            },
            target: ctx.target,
        });
    }
}
