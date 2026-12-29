import { ShaderTransition } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/distort-fade.wgsl.js";

const SHADER = wgslModules(
    wgsl,
    () => import("./shaders/distort-fade.glsl.js"),
).distortFade;

/** Simplex noise warps the content, peaking halfway, while crossfading. */
export class DistortFade extends ShaderTransition {
    readonly name = "distort_fade";
    /** @internal */
    readonly wgsl = SHADER;
}
