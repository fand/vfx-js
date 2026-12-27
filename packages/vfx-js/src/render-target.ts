import type {
    Backend,
    BackendProgram,
    BackendRenderTarget,
    BlendMode,
    RenderTargetFormat,
    ShaderSource,
    Uniforms,
} from "./backend.js";
import {
    DEFAULT_VERTEX_SHADER,
    DEFAULT_VERTEX_SHADER_100,
} from "./constants.js";
import { detectGlslVersion, type GlslVersion } from "./glsl-version.js";

/**
 * A fullscreen shader pass: program, uniforms and blend mode.
 * @internal
 */
export type Pass = {
    program: BackendProgram;
    uniforms: Uniforms;
    blend: BlendMode;
    dispose(): void;
};

/** @internal */
export function createPass(
    backend: Backend,
    source: ShaderSource,
    uniforms: Uniforms,
    blend: BlendMode,
): Pass {
    const program = backend.createProgram(source);
    return { program, uniforms, blend, dispose: () => program.dispose() };
}

/**
 * The format for a target made with the `float` option.
 * @internal
 */
export function targetFormat(
    backend: Backend,
    float: boolean | undefined,
    samples: 1 | 4 = 1,
): RenderTargetFormat {
    return float ? backend.floatFormat(samples) : "rgba8";
}

/**
 * Create a framebuffer matching the options passed to element/post-effect passes.
 * @internal
 */
export function createRenderTarget(
    backend: Backend,
    width: number,
    height: number,
    opts: { float?: boolean } = {},
): BackendRenderTarget {
    return backend.createRenderTarget(width, height, {
        format: targetFormat(backend, opts.float),
    });
}

/**
 * Create a {@link Pass} for a fullscreen render. Maps the old
 * `createPassMaterial` behaviour:
 *   - Rendering to an intermediate buffer → NoBlending.
 *   - Rendering to the screen with `premultipliedAlpha` → premultiplied blend.
 *   - Otherwise (element passes) → non-premultiplied normal blend.
 * @internal
 */
export function createPassMaterial(
    backend: Backend,
    opts: {
        vertexShader?: string;
        fragmentShader: string;
        /** WGSL that `fragmentShader` was made from by the build (presets). */
        generatedFrom?: string;
        uniforms: Uniforms;

        /** True when this pass renders into an intermediate RT. */
        renderingToBuffer?: boolean;
        premultipliedAlpha?: boolean;
        glslVersion?: GlslVersion;
    },
): Pass {
    const renderingToBuffer = opts.renderingToBuffer ?? false;
    let blend: BlendMode;
    if (renderingToBuffer) {
        blend = "none";
    } else if (opts.premultipliedAlpha) {
        blend = "premultiplied";
    } else {
        blend = "normal";
    }
    if (backend.shaderLanguage === "wgsl") {
        if (opts.vertexShader !== undefined) {
            throw new Error(
                "[VFX-JS] `vert` is not supported on the WebGPU backend yet.",
            );
        }
        return createPass(
            backend,
            { language: "wgsl", frag: opts.fragmentShader },
            opts.uniforms,
            blend,
        );
    }
    if (opts.generatedFrom !== undefined) {
        return createPass(
            backend,
            {
                language: "glsl-from-wgsl",
                frag: opts.fragmentShader,
                wgsl: opts.generatedFrom,
            },
            opts.uniforms,
            blend,
        );
    }
    const glslVersion =
        opts.glslVersion ?? detectGlslVersion(opts.fragmentShader);
    const vertexShader =
        opts.vertexShader ??
        (glslVersion === "100"
            ? DEFAULT_VERTEX_SHADER_100
            : DEFAULT_VERTEX_SHADER);
    return createPass(
        backend,
        {
            language: "glsl",
            vert: vertexShader,
            frag: opts.fragmentShader,
            glslVersion,
        },
        opts.uniforms,
        blend,
    );
}
