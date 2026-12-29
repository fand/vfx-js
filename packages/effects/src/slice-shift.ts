// Splits the image into fixed-size strips around the center and shifts each
// strip's sample toward the center. Ported from Figma's "Slice shift" effect.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/slice-shift.wgsl.js";

const SHADERS = wgslModules(
    wgsl,
    () => import("./shaders/slice-shift.glsl.js"),
);

export type SliceShiftParams = {
    /** Per-strip shift toward the center, in strip-size units. 1 = every strip shows the center strip. */
    shift: number;
    /** Per-strip random shift, in [0, 1]. */
    random: number;
    /** Effect center X, in [0, 1]. */
    centerX: number;
    /** Effect center Y, in [0, 1]. */
    centerY: number;
    /** Strip size in pixels. */
    size: number;
    /** Strip orientation, in degrees. 0 = strips stack horizontally. */
    angle: number;
};

const DEFAULT_PARAMS: SliceShiftParams = {
    shift: 0.5,
    random: 0,
    centerX: 0.5,
    centerY: 0.5,
    size: 100,
    angle: 0,
};

export class SliceShiftEffect implements Effect {
    params: SliceShiftParams;

    constructor(initial: Partial<SliceShiftParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<SliceShiftParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.sliceShift });
    }

    render(ctx: EffectContext): void {
        const p = this.params;
        const [w, h] = ctx.dims.element;
        ctx.draw({
            wgsl: SHADERS.sliceShift,
            uniforms: {
                src: ctx.src,
                center: [p.centerX, p.centerY],
                resolution: [w || 1, h || 1],
                angle: p.angle,
                size: Math.max(1, p.size),
                shift: p.shift,
                jitter: Math.min(1, Math.max(0, p.random)),
            },
            target: ctx.target,
        });
    }
}
