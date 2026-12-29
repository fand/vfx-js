import { ShaderTransition } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/zoom.wgsl.js";

const SHADER = wgslModules(wgsl, () => import("./shaders/zoom.glsl.js")).zoom;

/** The old content zooms in while the new one grows out of the center. */
export class Zoom extends ShaderTransition {
    readonly name = "zoom";
    overflow = true as const;
    /** @internal */
    readonly wgsl = SHADER;
}
