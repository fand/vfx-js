// Domain-warp distortion with eight selectable shapes. Ported from
// Figma's "Warp" shader effect, with an added speed param so the
// wave-based types animate.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/warp.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/warp.glsl.js"));

export type WarpType = "sine wave" | "twist" | "ripple";

const WARP_MODES: Record<WarpType, number> = {
    "sine wave": 0,
    twist: 1,
    ripple: 2,
};

export type WarpParams = {
    /** Distortion shape. */
    type: WarpType;
    /** Distortion strength. */
    amplitude: number;
    /** Spatial frequency (affects the wave-based types). */
    frequency: number;
    /** Effect center X, in [0, 1]. */
    centerX: number;
    /** Effect center Y, in [0, 1]. */
    centerY: number;
    /** Animation speed for the wave-based types (0 = static). */
    speed: number;
};

const DEFAULT_PARAMS: WarpParams = {
    type: "twist",
    amplitude: 3,
    frequency: 1,
    centerX: 0.5,
    centerY: 0.5,
    speed: 0,
};

export class WarpEffect implements Effect {
    params: WarpParams;

    constructor(initial: Partial<WarpParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<WarpParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.warp });
    }

    render(ctx: EffectContext): void {
        const p = this.params;
        ctx.draw({
            wgsl: SHADERS.warp,
            uniforms: {
                src: ctx.src,
                center: [p.centerX, p.centerY],
                resolution: [
                    ctx.dims.element[0] || 1,
                    ctx.dims.element[1] || 1,
                ],
                mode: WARP_MODES[p.type] ?? 0,
                amp: p.amplitude,
                freq: p.frequency,
                time: ctx.time * p.speed,
            },
            target: ctx.target,
        });
    }
}
