import type { EffectGlsl, EffectWgslModule } from "@vfx-js/core";

/**
 * Pair each WGSL shader with the GLSL made from it by `pnpm gen:glsl`.
 * `loadGlsl` should be a dynamic import, so the GLSL loads only on WebGL.
 */
export function wgslModules<K extends string>(
    wgsl: Record<K, string>,
    loadGlsl: () => Promise<{ glsl: Record<K, EffectGlsl> }>,
): Record<K, EffectWgslModule> {
    const modules = {} as Record<K, EffectWgslModule>;
    for (const key of Object.keys(wgsl) as K[]) {
        modules[key] = {
            code: wgsl[key],
            glsl: () => loadGlsl().then((m) => m.glsl[key]),
        };
    }
    return modules;
}

/**
 * As {@link wgslModules}, for a source with `glslChunks` (see
 * `gen-glsl.mjs`): each shader's GLSL loads on its own. The WGSL is read
 * only when drawn, so a source may build its variants lazily.
 */
export function wgslChunkModules<K extends string>(
    wgsl: Record<K, string>,
    glsl: Record<K, () => Promise<EffectGlsl>>,
): Record<K, EffectWgslModule> {
    const modules = {} as Record<K, EffectWgslModule>;
    for (const key of Object.keys(glsl) as K[]) {
        modules[key] = {
            get code() {
                return wgsl[key];
            },
            glsl: glsl[key],
        };
    }
    return modules;
}
