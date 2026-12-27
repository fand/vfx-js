// Static hue rotation in HSV space. Ported from the `hueShift` preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/hue-shift.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/hue-shift.glsl.js"));

export type HueShiftParams = {
    /** Hue rotation amount; `0..1` covers a full revolution. */
    shift: number;
};

const DEFAULT_PARAMS: HueShiftParams = { shift: 0.5 };

export class HueShiftEffect implements Effect {
    params: HueShiftParams;

    constructor(initial: Partial<HueShiftParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<HueShiftParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.hueShift });
    }

    render(ctx: EffectContext): void {
        ctx.draw({
            wgsl: SHADERS.hueShift,
            uniforms: {
                src: ctx.src,
                shift: this.params.shift,
            },
            target: ctx.target,
        });
    }
}
