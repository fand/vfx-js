import { isShaderPreset } from "./preset-shaders.js";
import type { VFXPass, VFXPostEffect } from "./types.js";

/** @internal */
export function isPass(pe: VFXPostEffect | VFXPass): pe is VFXPass {
    return "frag" in pe || "wgsl" in pe;
}

/**
 * Throw when a post effect can't run on `backend`.
 * Runs in the constructor, before the device exists, so every
 * combination fails the same way.
 * @internal
 */
export function checkPostEffects(
    postEffects: readonly (VFXPostEffect | VFXPass)[],
    backend: "webgl" | "webgpu",
): void {
    const webgpu = backend === "webgpu";
    for (const pe of postEffects) {
        if (isPass(pe)) {
            if (webgpu && pe.wgsl === undefined) {
                throw new Error(
                    "[VFX-JS] The WebGPU backend needs `wgsl` on every post-effect pass. GLSL needs the WebGL backend.",
                );
            }
            if (!webgpu && pe.frag === undefined) {
                throw new Error(
                    "[VFX-JS] The WebGL backend needs `frag` on every post-effect pass. WGSL needs the WebGPU backend.",
                );
            }
            continue;
        }
        if (pe.effect !== undefined && postEffects.length === 1) {
            continue;
        }
        if (pe.shader === undefined) {
            throw new Error(
                "[VFX-JS] A post effect needs `shader`, or `effect` as the only post effect.",
            );
        }
        if (isShaderPreset(pe.shader)) {
            continue;
        }
        // One word is never a shader, so it is a misspelled preset.
        if (/^\s*\w+\s*$/.test(pe.shader)) {
            throw new Error(
                `[VFX-JS] "${pe.shader.trim()}" is not a shader preset.`,
            );
        }
        if (webgpu) {
            throw new Error(
                "[VFX-JS] On the WebGPU backend, pass the post effect as a preset name or `VFXPass[]` with `wgsl`. GLSL needs the WebGL backend.",
            );
        }
    }
}
