import { ShaderTransition } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/glitch-slide.wgsl.js";

const SHADER = wgslModules(
    wgsl,
    () => import("./shaders/glitch-slide.glsl.js"),
).glitchSlide;

/** Horizontal stripes slide sideways with RGB split, from the old content into the new. */
export class GlitchSlide extends ShaderTransition {
    readonly name = "glitch_slide";
    /** @internal */
    readonly wgsl = SHADER;
}
