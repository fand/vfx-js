import { ShaderTransition } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/slit-scan.wgsl.js";

const SHADER = wgslModules(
    wgsl,
    () => import("./shaders/slit-scan.glsl.js"),
).slitScan;

/**
 * A scan line sweeps left to right and smears the old content into stripes.
 * A second sweep draws the new content out of its own stripes.
 * Each color channel lags behind the last.
 */
export class SlitScan extends ShaderTransition {
    readonly name = "slit_scan";
    /** @internal */
    readonly wgsl = SHADER;
}
