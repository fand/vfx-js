// Refracts the image through a repeating lens pattern, with chromatic
// dispersion and selectable edge sampling. Ported from Figma's
// "Pattern refraction" shader effect (Lenticular / Waves / Circular).
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/pattern-refraction.wgsl.js";

const SHADERS = wgslModules(
    wgsl,
    () => import("./shaders/pattern-refraction.glsl.js"),
);

export type RefractionPattern = "lenticular" | "waves" | "circular";

const REFRACTION_PATTERNS: Record<RefractionPattern, number> = {
    lenticular: 0,
    waves: 1,
    circular: 2,
};

export type RefractionEdgeWrap = "zero" | "clamp" | "repeat" | "mirror";

const REFRACTION_EDGE_WRAPS: Record<RefractionEdgeWrap, number> = {
    zero: 0,
    clamp: 1,
    repeat: 2,
    mirror: 3,
};

export type PatternRefractionParams = {
    /** Refraction pattern. */
    pattern: RefractionPattern;
    /** Refraction amount. */
    strength: number;
    /** Smooth the displacement across pattern boundaries, in [0, 1]. */
    smoothness: number;
    /** Frosted-glass jitter, in [0, 1]. */
    frost: number;
    /** Chromatic dispersion (per-channel refraction offset), in [0, 1]. */
    dispersion: number;
    /** Out-of-range edge sampling. */
    edgeWrap: RefractionEdgeWrap;
    /** Pattern center X, in [0, 1]. */
    centerX: number;
    /** Pattern center Y, in [0, 1]. */
    centerY: number;
    /** Width of one strip/cell, as a fraction of the element, in (0, 1]. */
    stripWidth: number;
    /** Pattern rotation, in degrees. */
    angle: number;
};

const DEFAULT_PARAMS: PatternRefractionParams = {
    pattern: "lenticular",
    strength: 0.5,
    smoothness: 0,
    frost: 0,
    dispersion: 0.04,
    edgeWrap: "zero",
    centerX: 0.5,
    centerY: 0.5,
    stripWidth: 0.05,
    angle: 0,
};

export class PatternRefractionEffect implements Effect {
    params: PatternRefractionParams;

    constructor(initial: Partial<PatternRefractionParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<PatternRefractionParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.patternRefraction });
    }

    render(ctx: EffectContext): void {
        const p = this.params;
        const [w, h] = ctx.dims.element;
        ctx.draw({
            wgsl: SHADERS.patternRefraction,
            uniforms: {
                src: ctx.src,
                center: [p.centerX, p.centerY],
                pattern: REFRACTION_PATTERNS[p.pattern] ?? 0,
                edgeWrap: REFRACTION_EDGE_WRAPS[p.edgeWrap] ?? 0,
                strength: p.strength,
                smoothness: Math.min(1, Math.max(0, p.smoothness)),
                frost: Math.max(0, p.frost),
                dispersion: Math.max(0, p.dispersion),
                stripWidth: Math.min(1, Math.max(0.001, p.stripWidth)),
                angle: p.angle,
                aspect: (w || 1) / (h || 1),
            },
            target: ctx.target,
        });
    }
}
