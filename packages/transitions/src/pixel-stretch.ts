import { ShaderTransition } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/pixel-stretch.wgsl.js";

const SHADER = wgslModules(
    wgsl,
    () => import("./shaders/pixel-stretch.glsl.js"),
).pixelStretch;

/**
 * The old content stretches from the top down into vertical streaks.
 * It fades to the new content, stretched the same way, which then settles from the top down.
 */
export class PixelStretch extends ShaderTransition {
    readonly name = "pixel_stretch";
    /** @internal */
    readonly wgsl = SHADER;
}
