// Shaped-cell mosaic with color trim and dissolve. Ported from Figma's
// "Pixelate" shader effect. Named TilePixelate to avoid colliding with
// the existing square PixelateEffect.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/tile-pixelate.wgsl.js";

const SHADERS = wgslModules(
    wgsl,
    () => import("./shaders/tile-pixelate.glsl.js"),
);

export type TilePixelateShape =
    | "rectangle"
    | "ellipse"
    | "hexagon"
    | "triangle";

const PIXELATE_SHAPES: Record<TilePixelateShape, number> = {
    rectangle: 0,
    ellipse: 1,
    hexagon: 2,
    triangle: 3,
};

export type TilePixelateParams = {
    /** Cell shape. */
    shape: TilePixelateShape;
    /** Cell size, in px. */
    size: number;
    /** Cell width factor (1 = square; >1 wider). */
    stretch: number;
    /** Gap between cells, as a fraction of the cell (0 = touching). */
    gap: number;
    /** Color posterization amount (0 = none; higher = fewer colors). */
    colorTrim: number;
    /** Blend toward the in-cell average color, in [0, 1]. */
    averageColor: number;
    /** Fraction of cells dropped at random, in [0, 1]. */
    dissolve: number;
    /** Spatial bias of the dissolve, in [0, 1]. */
    falloff: number;
    /** Punch transparency in gaps/dropped cells instead of showing source. */
    knockout: boolean;
};

const DEFAULT_PARAMS: TilePixelateParams = {
    shape: "rectangle",
    size: 10,
    stretch: 1,
    gap: 0,
    colorTrim: 2,
    averageColor: 0.8,
    dissolve: 0,
    falloff: 0,
    knockout: true,
};

export class TilePixelateEffect implements Effect {
    params: TilePixelateParams;

    constructor(initial: Partial<TilePixelateParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<TilePixelateParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.tilePixelate });
    }

    render(ctx: EffectContext): void {
        const p = this.params;
        const [w, h] = ctx.dims.elementPixel;
        const size = Math.max(1, p.size);
        ctx.draw({
            wgsl: SHADERS.tilePixelate,
            uniforms: {
                src: ctx.src,
                resolution: [Math.max(1, w), Math.max(1, h)],
                shape: PIXELATE_SHAPES[p.shape] ?? 0,
                cellPx: [size * Math.max(0.1, p.stretch), size],
                gap: Math.min(1, Math.max(0, p.gap)),
                colorTrim: Math.max(0, p.colorTrim),
                averageColor: Math.min(1, Math.max(0, p.averageColor)),
                dissolve: Math.min(1, Math.max(0, p.dissolve)),
                falloff: Math.min(1, Math.max(0, p.falloff)),
                knockout: p.knockout ? 1 : 0,
            },
            target: ctx.target,
        });
    }
}
