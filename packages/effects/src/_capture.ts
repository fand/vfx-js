// Copies into custom-sized render targets.
// `ctx.blit` and the `uvSrc` / `uvContent` varyings follow the stage's rects,
// so under a padded stage they don't map onto element-sized targets.
import type { EffectContext, EffectRenderTarget } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/capture.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/capture.glsl.js"));

/** Copy the content rect of `ctx.src` (no pad) into the whole `target`. */
export function captureContent(
    ctx: EffectContext,
    target: EffectRenderTarget,
): void {
    ctx.draw({ wgsl: SHADERS.capture, uniforms: { src: ctx.src }, target });
}

/**
 * Whether {@link captureContent} into `target` is ready to draw. Called
 * in `init()` without a target, it holds the effect back until its GLSL
 * has loaded (WebGL).
 */
export function prepareCapture(
    ctx: EffectContext,
    target?: EffectRenderTarget,
): boolean {
    return ctx.prepare({ wgsl: SHADERS.capture, target });
}
