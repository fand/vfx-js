// Jittered-grid voronoi: cells appear as a hover effect near the
// mouse. Each affected cell scales uniformly around its site
// (preserves polygon shape); gaps fall back to bgColor.
import type { Effect, EffectContext } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/voronoi.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/voronoi.glsl.js"));

export type VoronoiParams = {
    /** Cell pitch in physical px. */
    cellSize: number;
    /** Distance from mouse at which `press` fades to 0, in physical px. */
    pressRadius: number;
    /**
     * Mouse-driven shrink, as a fraction of the cell half-width.
     * 0 = no shrink, 1 = the cell collapses to its site.
     */
    press: number;
    /** Sample at the cell's site only — mosaic / stained-glass look. */
    flatCells: boolean;
    /** Hash seed; change for a different cell layout. */
    seed: number;
    /** Animation rate, rad/sec. 0 = static. */
    speed: number;
    /** Noise-driven shrink for cells outside mouse falloff, in [0, 1]. */
    breathe: number;
    /** Animation rate of `breathe`. 0 = static. */
    breatheSpeed: number;
    /** Spatial scale of `breathe` noise, in physical px. */
    breatheScale: number;
    /**
     * Hex fill for shrunk-cell gaps. `#rgb`, `#rgba`, `#rrggbb`, or
     * `#rrggbbaa`; alpha defaults to ff. Default `#00000000`.
     */
    bgColor: string;
};

const DEFAULT_PARAMS: VoronoiParams = {
    cellSize: 40,
    pressRadius: 200,
    press: 1,
    flatCells: false,
    seed: 0,
    speed: 0,
    breathe: 0,
    breatheSpeed: 0,
    breatheScale: 40,
    bgColor: "#00000000",
};

function parseHexColor(hex: string): [number, number, number, number] {
    let s = hex.startsWith("#") ? hex.slice(1) : hex;
    if (s.length === 3 || s.length === 4) {
        s = s
            .split("")
            .map((c) => c + c)
            .join("");
    }
    if (s.length === 6) {
        s += "ff";
    }
    if (s.length !== 8) {
        return [0, 0, 0, 0];
    }
    const r = Number.parseInt(s.slice(0, 2), 16) / 255;
    const g = Number.parseInt(s.slice(2, 4), 16) / 255;
    const b = Number.parseInt(s.slice(4, 6), 16) / 255;
    const a = Number.parseInt(s.slice(6, 8), 16) / 255;
    return [r, g, b, a];
}

export class VoronoiEffect implements Effect {
    params: VoronoiParams;

    constructor(initial: Partial<VoronoiParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<VoronoiParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ wgsl: SHADERS.voronoi });
    }

    render(ctx: EffectContext): void {
        const [w, h] = ctx.dims.elementPixel;
        const ew = Math.max(1, w);
        const eh = Math.max(1, h);
        const p = this.params;

        ctx.draw({
            wgsl: SHADERS.voronoi,
            uniforms: {
                src: ctx.src,
                // The shader lays cells out bottom-up; ctx.mouse is top-left.
                mouseUv: [ctx.mouse[0] / ew, 1 - ctx.mouse[1] / eh],
                elementPx: [ew, eh],
                cellSize: p.cellSize,
                pressRadius: p.pressRadius,
                press: p.press,
                flatCells: p.flatCells ? 1 : 0,
                seed: p.seed,
                time: ctx.time,
                speed: Math.max(0, p.speed),
                breathe: Math.max(0, p.breathe),
                breatheSpeed: Math.max(0, p.breatheSpeed),
                breatheScale: Math.max(1, p.breatheScale),
                bgColor: parseHexColor(p.bgColor),
            },
            target: ctx.target,
        });
    }
}
