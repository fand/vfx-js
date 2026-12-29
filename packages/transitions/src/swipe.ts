import { ShaderTransition, type TransitionEffectContext } from "@vfx-js/core";
import { targetHeight } from "./_shared.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/swipe.wgsl.js";

const SHADER = wgslModules(wgsl, () => import("./shaders/swipe.glsl.js")).swipe;

export type SwipeDirection = "left" | "right" | "up" | "down";

export type SwipeParams = {
    /** Where the content moves. Default `"left"`. */
    direction?: SwipeDirection;
};

// Direction the content moves, in uv space (y up).
const MOVES: Record<SwipeDirection, [number, number]> = {
    left: [-1, 0],
    right: [1, 0],
    up: [0, 1],
    down: [0, -1],
};

/**
 * The content moves toward `direction` and the new content follows it in.
 * Mid-way it stretches along the move and blurs with the motion.
 */
export class Swipe extends ShaderTransition<SwipeParams> {
    readonly name = "swipe";
    /** @internal */
    readonly wgsl = SHADER;

    uniforms(ctx: TransitionEffectContext) {
        return {
            direction: MOVES[this.params.direction ?? "left"],
            targetHeight: targetHeight(ctx),
        };
    }
}
