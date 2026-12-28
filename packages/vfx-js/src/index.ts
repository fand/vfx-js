/**
 * This is the list of components exposed by VFX-JS.
 * @module VFX-JS
 */

export * from "./constants.js";
export { isHicCanvas, markHicCanvas } from "./hic-canvas.js";
export type { CaptureOpts } from "./html-in-canvas.js";
export { setupCapture, teardownCapture } from "./html-in-canvas.js";
export { supportsHtmlInCanvas } from "./html-in-canvas-support.js";
export type { MarginOpts } from "./rect.js";
export { shaders } from "./shaders.js";
export { Crossfade } from "./transition/crossfade.js";
export { ShaderTransition } from "./transition/shader.js";
export type {
    AddTransitionOpts,
    RunContext,
    RunOpts,
    ShowOpts,
    SlideRef,
    Transition,
    TransitionClass,
    TransitionEase,
    TransitionEffect,
    TransitionEffectContext,
    TransitionHandle,
    TransitionProgress,
    TransitionRun,
    TransitionSpec,
    TransitionUniforms,
    TransitionWaitFor,
} from "./transition/types.js";
export {
    type TransitionWgslOpts,
    transitionWgsl,
} from "./transition/wgsl.js";
export type {
    Effect,
    EffectAttributeDescriptor,
    EffectAttributeTypedArray,
    EffectBlendMode,
    EffectBlitOpts,
    EffectCapabilities,
    EffectClearOpts,
    EffectContext,
    EffectCullMode,
    EffectDataTextureFormat,
    EffectDataTextureOpts,
    EffectDepthFunc,
    EffectDims,
    EffectDrawOpts,
    EffectGeometry,
    EffectGlsl,
    EffectPrepareOpts,
    EffectQuad,
    EffectRenderTarget,
    EffectRenderTargetOpts,
    EffectTexture,
    EffectTextureFilter,
    EffectTextureSource,
    EffectTextureWrap,
    EffectUniforms,
    EffectUniformValue,
    EffectVFXProps,
    EffectWgslModule,
    GlslVersion,
    VFXCapture,
    VFXCaptureOpts,
    VFXCaptureRect,
    VFXOpts,
    VFXPass,
    VFXPostEffect,
    VFXProps,
    VFXUniforms,
    VFXUniformValue,
    VFXWrap,
} from "./types.js";
export * from "./vfx.js";
