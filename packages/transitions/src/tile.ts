import { type EffectWgslModule, ShaderTransition } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/tile.wgsl.js";

/** Where the tiles start to shrink. `center` spreads out in rings; the others sweep toward that side. */
export type TileDirection = "center" | "left" | "right" | "up" | "down";

export type TileShape = "hex" | "square";

export type TileParams = {
    /** Default `"center"`. */
    direction?: TileDirection;
    /** Default `"hex"`. */
    shape?: TileShape;
    /** Tiles along the longer side. Default 12. */
    count?: number;
    /** Opacity of the drop shadow under the shrinking tiles; 0 turns it off. Default 0.5. */
    shadow?: number;
};

// The side the sweep moves toward, in tile space (y up). Zero spreads out in rings.
const SWEEPS: Record<TileDirection, [number, number]> = {
    center: [0, 0],
    left: [-1, 0],
    right: [1, 0],
    up: [0, 1],
    down: [0, -1],
};

// The shape changes the shader, so each one is its own.
const SHADERS = wgslModules(wgsl, () => import("./shaders/tile.glsl.js"));

/** The old content splits into tiles that shrink away and show the new content. */
export class Tile extends ShaderTransition<TileParams> {
    readonly name = "tile";

    get wgsl(): EffectWgslModule {
        return SHADERS[this.params.shape ?? "hex"];
    }

    uniforms() {
        return {
            count: Math.max(1, Math.round(this.params.count ?? 12)),
            shadow: Math.min(Math.max(this.params.shadow ?? 0.5, 0), 1),
            sweep: SWEEPS[this.params.direction ?? "center"],
        };
    }
}
