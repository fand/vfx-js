// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/scanline.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/scanline.glsl.js"));

export type ScanlineParams = {
    /** Line spacing in CSS px. */
    spacing: number;
};

const DEFAULT_PARAMS: ScanlineParams = { spacing: 4 };

export class ScanlineEffect implements Effect {
    params: ScanlineParams;

    constructor(initial: Partial<ScanlineParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<ScanlineParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.scanline });
    }

    render(ctx: EffectContext): void {
        const { spacing } = this.params;
        ctx.draw({
            wgsl: SHADERS.scanline,
            uniforms: {
                src: ctx.src,
                innerHeight: ctx.dims.element[1] || 1,
                spacing,
            },
            target: ctx.target,
        });
    }
}
