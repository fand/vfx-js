import { ShaderTransition, type TransitionEffectContext } from "@vfx-js/core";
import { targetHeight } from "./_shared.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/zoom-blur.wgsl.js";

const SHADER = wgslModules(
    wgsl,
    () => import("./shaders/zoom-blur.glsl.js"),
).zoomBlur;

/** Radial blur with RGB split, peaking halfway, while crossfading. */
export class ZoomBlur extends ShaderTransition {
    readonly name = "zoom_blur";
    overflow = true as const;
    /** @internal */
    readonly wgsl = SHADER;

    uniforms(ctx: TransitionEffectContext) {
        return { targetHeight: targetHeight(ctx) };
    }
}
