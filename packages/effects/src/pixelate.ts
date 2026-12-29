// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/pixelate.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/pixelate.glsl.js"));

export type PixelateParams = {
    /** Cell size in CSS px. */
    size: number;
};

const DEFAULT_PARAMS: PixelateParams = { size: 10 };

export class PixelateEffect implements Effect {
    params: PixelateParams;

    constructor(initial: Partial<PixelateParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<PixelateParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.pixelate });
    }

    render(ctx: EffectContext): void {
        const [w, h] = ctx.dims.element;
        const { size } = this.params;
        ctx.draw({
            wgsl: SHADERS.pixelate,
            uniforms: {
                src: ctx.src,
                cellUv: [size / (w || 1), size / (h || 1)],
            },
            target: ctx.target,
        });
    }
}
