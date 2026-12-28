import { ShaderTransition } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/glitch.wgsl.js";

const SHADER = wgslModules(
    wgsl,
    () => import("./shaders/glitch.glsl.js"),
).glitch;

export type GlitchParams = {
    /** Scale of the block shift. Default 1. */
    amount?: number;
    /** How fast the blocks jump. Default 1. */
    speed?: number;
};

/** Jittery RGB-split blocks; the content swaps halfway. */
export class Glitch extends ShaderTransition<GlitchParams> {
    readonly name = "glitch";
    /** @internal */
    readonly wgsl = SHADER;

    uniforms() {
        return {
            amount: this.params.amount ?? 1,
            speed: this.params.speed ?? 1,
        };
    }
}
