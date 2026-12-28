import { ShaderTransition, type TransitionEffectContext } from "@vfx-js/core";
import { targetHeight } from "./_shared.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/lens-distortion.wgsl.js";

const SHADER = wgslModules(
    wgsl,
    () => import("./shaders/lens-distortion.glsl.js"),
).lensDistortion;

export type LensDistortionParams = {
    /** Scales the warp. Default 1. */
    strength?: number;
    /** Splits the warp into a rainbow; 0 turns it off. Default 0.6. */
    dispersion?: number;
    /** Extra scale over the whole run; 0 turns it off. Default 3. */
    zoom?: number;
};

/**
 * A lens warps the content harder and harder, swaps it at the peak and relaxes.
 * The old content zooms in as it fades out; the new one zooms back out to normal.
 * At the peak the center is magnified and the edges fold back into it.
 */
export class LensDistortion extends ShaderTransition<LensDistortionParams> {
    readonly name = "lens_distortion";
    /** @internal */
    readonly wgsl = SHADER;

    uniforms(ctx: TransitionEffectContext) {
        return {
            targetHeight: targetHeight(ctx),
            strength: this.params.strength ?? 1,
            dispersion: Math.max(0, this.params.dispersion ?? 0.6),
            zoom: Math.max(0, this.params.zoom ?? 3),
        };
    }
}
