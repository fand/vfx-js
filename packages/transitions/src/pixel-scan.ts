import { ShaderTransition } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/pixel-scan.wgsl.js";

const SHADER = wgslModules(
    wgsl,
    () => import("./shaders/pixel-scan.glsl.js"),
).pixelScan;

/** Where the fronts sweep. `center` spreads out in rings. */
export type PixelScanDirection = "right" | "left" | "up" | "down" | "center";

export type PixelScanParams = {
    /** Default `"right"`. */
    direction?: PixelScanDirection;
    /** Fill the gap between the fronts with black; false leaves it transparent. Default true. */
    blackout?: boolean;
};

// The side the fronts sweep toward (y up). Zero spreads out in rings.
const SWEEPS: Record<PixelScanDirection, [number, number]> = {
    right: [1, 0],
    left: [-1, 0],
    up: [0, 1],
    down: [0, -1],
    center: [0, 0],
};

/**
 * A front of glowing pixel cells sweeps toward `direction` and takes the old content away.
 * A second front follows a little later and brings the new content in.
 */
export class PixelScan extends ShaderTransition<PixelScanParams> {
    readonly name = "pixel_scan";
    /** @internal */
    readonly wgsl = SHADER;

    uniforms() {
        return {
            blackout: (this.params.blackout ?? true) ? 1 : 0,
            sweep: SWEEPS[this.params.direction ?? "right"],
        };
    }
}
