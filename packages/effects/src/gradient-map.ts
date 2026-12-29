// Maps the source luminance onto a color gradient (tone-mapping /
// color grading). Ported from Figma's "Gradient map" shader effect.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { parseHexColor } from "./_figma-common.js";
import { wgslModules } from "./_wgsl-module.js";
import { MAX_STOPS, wgsl } from "./shaders/gradient-map.wgsl.js";

const SHADERS = wgslModules(
    wgsl,
    () => import("./shaders/gradient-map.glsl.js"),
);

export type GradientMapRepeat = "none" | "repeat" | "mirror";
export type GradientMapMixSpace = "srgb" | "linear" | "oklab";

const REPEAT_TYPES: Record<GradientMapRepeat, number> = {
    none: 0,
    repeat: 1,
    mirror: 2,
};
const MIX_SPACES: Record<GradientMapMixSpace, number> = {
    srgb: 0,
    linear: 1,
    oklab: 2,
};

export type GradientMapParams = {
    /** Gradient color stops (2–8), evenly spaced over the luminance range. */
    colors: string[];
    /** Random luminance jitter before the lookup, in [0, 1]. */
    scatter: number;
    /** Shift the lookup position along the gradient, in [0, 1]. */
    offset: number;
    /** How the lookup folds back when out of range (none = clamp). */
    repeat: GradientMapRepeat;
    /** How many times the gradient repeats across the luminance range. */
    frequency: number;
    /** Color space used to interpolate the gradient. */
    mixSpace: GradientMapMixSpace;
    /** Animate the offset over time, in [-1, 1] (0 = static). */
    speed: number;
};

const DEFAULT_PARAMS: GradientMapParams = {
    colors: ["#bbee00", "#3aa0ff", "#000000"],
    scatter: 0,
    offset: 0,
    repeat: "mirror",
    frequency: 1,
    mixSpace: "srgb",
    speed: 0,
};

export class GradientMapEffect implements Effect {
    params: GradientMapParams;

    constructor(initial: Partial<GradientMapParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<GradientMapParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.gradientMap });
    }

    render(ctx: EffectContext): void {
        const p = this.params;
        const stops = p.colors.length >= 2 ? p.colors : DEFAULT_PARAMS.colors;
        const count = Math.min(MAX_STOPS, stops.length);

        // Flatten the stops to a vec4[MAX_STOPS] array, padding with the last.
        const flat = new Float32Array(MAX_STOPS * 4);
        for (let i = 0; i < MAX_STOPS; i++) {
            const [r, g, b] = parseHexColor(stops[Math.min(i, count - 1)]);
            flat.set([r, g, b, 1], i * 4);
        }

        ctx.draw({
            wgsl: SHADERS.gradientMap,
            uniforms: {
                src: ctx.src,
                colors: flat,
                colorCount: count,
                scatter: Math.max(0, p.scatter),
                offset: p.offset,
                repeatType: REPEAT_TYPES[p.repeat] ?? 0,
                frequency: p.frequency,
                mixSpace: MIX_SPACES[p.mixSpace] ?? 0,
                time: ctx.time * p.speed,
            },
            target: ctx.target,
        });
    }
}
