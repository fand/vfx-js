// Detects edges and tints them with a two-color gradient over a solid
// background. Ported from Figma's "Colored edges" shader effect.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { parseHexColor } from "./_figma-common.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/colored-edges.wgsl.js";

const SHADERS = wgslModules(
    wgsl,
    () => import("./shaders/colored-edges.glsl.js"),
);

export type ColoredEdgesParams = {
    /** Edge detection threshold, in [0, 1]. */
    threshold: number;
    /** Sampling radius for the Sobel kernel, in px. */
    thickness: number;
    /** Edge contrast multiplier. */
    intensity: number;
    /** Blend the source back in over the edges, in [0, 1]. */
    opacity: number;
    /** Gradient start color. Accepts a hex string. */
    color1: string;
    /** Gradient end color. Accepts a hex string. */
    color2: string;
    /** Background color for non-edge areas. Accepts a hex string. */
    background: string;
};

const DEFAULT_PARAMS: ColoredEdgesParams = {
    threshold: 0.2,
    thickness: 3,
    intensity: 4,
    opacity: 0,
    color1: "#ff0000",
    color2: "#0000ff",
    background: "#000000",
};

export class ColoredEdgesEffect implements Effect {
    params: ColoredEdgesParams;

    constructor(initial: Partial<ColoredEdgesParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<ColoredEdgesParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.coloredEdges });
    }

    render(ctx: EffectContext): void {
        const p = this.params;
        const [w, h] = ctx.dims.elementPixel;
        ctx.draw({
            wgsl: SHADERS.coloredEdges,
            uniforms: {
                src: ctx.src,
                resolution: [Math.max(1, w), Math.max(1, h)],
                threshold: p.threshold,
                thickness: Math.max(0.5, p.thickness),
                intensity: Math.max(0, p.intensity),
                opacity: Math.min(1, Math.max(0, p.opacity)),
                color1: parseHexColor(p.color1),
                color2: parseHexColor(p.color2),
                background: parseHexColor(p.background),
            },
            target: ctx.target,
        });
    }
}
