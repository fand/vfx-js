import { ShaderTransition, type TransitionEffectContext } from "@vfx-js/core";
import { targetHeight } from "./_shared.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/crosszoom.wgsl.js";

const SHADER = wgslModules(
    wgsl,
    () => import("./shaders/crosszoom.glsl.js"),
).crosszoom;

/** Crossfade through a zoom blur toward the center that peaks halfway. */
export class Crosszoom extends ShaderTransition {
    readonly name = "crosszoom";
    overflow = true as const;
    /** @internal */
    readonly wgsl = SHADER;

    uniforms(ctx: TransitionEffectContext) {
        return { targetHeight: targetHeight(ctx) };
    }
}
