import type { GlslVersion } from "./glsl-version.js";
import type { EffectGeometry, EffectTexture } from "./types.js";
import type { Vec2, Vec4 } from "./vec.js";

/*
 * Internal GPU backend interface. The renderer talks only to this;
 * `gl/` holds the WebGL2 implementation.
 * Draws and clears take all their state, so nothing leaks between calls.
 */

/** @internal */
export type TextureWrap = "clamp" | "repeat" | "mirror";

/** @internal */
export type TextureFilter = "nearest" | "linear";

/** @internal */
export type TextureSource =
    | HTMLImageElement
    | HTMLVideoElement
    | HTMLCanvasElement
    | OffscreenCanvas
    | ImageBitmap;

/**
 * Blending preset for a draw.
 *   - `"normal"`: non-premultiplied (SRC_ALPHA, ONE_MINUS_SRC_ALPHA).
 *   - `"premultiplied"`: premultiplied (ONE, ONE_MINUS_SRC_ALPHA).
 *   - `"additive"`: premultiplied additive (ONE, ONE). Source RGB and
 *     alpha both accumulate onto the destination.
 *   - `"none"`: no blending. The output replaces the destination.
 * @internal
 */
export type BlendMode = "normal" | "premultiplied" | "additive" | "none";

/** @internal */
export type DepthFunc =
    | "never"
    | "less"
    | "equal"
    | "lequal"
    | "greater"
    | "notequal"
    | "gequal"
    | "always";

/** @internal */
export type CullMode = "none" | "back" | "front";

/** Per-draw depth and cull state. @internal */
export type DrawState = {
    depthTest: boolean;
    depthWrite: boolean;
    depthFunc: DepthFunc;
    cull: CullMode;
};

/** @internal */
export type UniformValue =
    | number
    | boolean
    | Vec2
    | Vec4
    | BackendTexture
    | [number, number]
    | [number, number, number]
    | [number, number, number, number]
    | number[]
    | Float32Array
    | Int32Array
    | Uint32Array
    // Effect-path handle. Effects resolve it; the shader path skips it.
    | EffectTexture;

/** @internal */
export type Uniform = {
    value: UniformValue | null;

    /**
     * Set when `value` holds a y in top-left origin.
     * The WebGL backend uses it to give GLSL the bottom-left value.
     */
    glFlip?: GlFlip;
};

/**
 * How a top-left y becomes GL's bottom-left: `y' = height - y - size`.
 * A point has `size` 0. A `[x, y, w, h]` value uses its own `h`.
 * @internal
 */
export type GlFlip = {
    /** Height of the space the y is measured in. */
    height: number;

    /** Height of the rect whose top edge the y is. Default 0. */
    size?: number;
};

/** @internal */
export type Uniforms = { [name: string]: Uniform };

/** Device-px rect, top-left origin. @internal */
export type PixelRect = { x: number; y: number; w: number; h: number };

/** @internal */
export type ShaderLanguage = "glsl" | "wgsl";

/**
 * Shader code in one shading language.
 * A backend throws on a language it can't run.
 * @internal
 */
export type ShaderSource =
    | {
          readonly language: "glsl";
          readonly vert: string;
          readonly frag: string;
          /** Auto-detected from `frag` when omitted. */
          readonly glslVersion?: GlslVersion;
      }
    | {
          readonly language: "wgsl";
          /** Fragment module. The backend supplies the vertex stage. */
          readonly frag: string;
      }
    | {
          /**
           * GLSL ES 3.00 the build made from `wgsl` (`scripts/gen-glsl.mjs`).
           * It reads top-left like the WGSL. The backend supplies the vertex stage.
           */
          readonly language: "glsl-from-wgsl";
          readonly frag: string;
          readonly wgsl: string;
      };

/** @internal */
export interface BackendTexture {
    /** Source image/canvas/video; exposed for identity comparison. */
    source: TextureSource | null;
    wrapS: TextureWrap;
    wrapT: TextureWrap;
    minFilter: TextureFilter;
    magFilter: TextureFilter;

    /** Premultiply alpha on upload. */
    premultiplyAlpha: boolean;

    /** Upload from `source` again before the next draw that samples it. */
    needsUpdate: boolean;
    dispose(): void;
}

/**
 * Color format of a render target.
 * R and RG formats read 0 for missing color channels and 1 for alpha.
 * @internal
 */
export type RenderTargetFormat = (typeof RENDER_TARGET_FORMATS)[number];

/**
 * A render target format, or `"canvas"`: the canvas's own 8-bit format.
 * Targets that stand in for the canvas use it, so a pass draws to them
 * and to the canvas with one pipeline. Effects can't pick it.
 * @internal
 */
export type TargetFormat = RenderTargetFormat | "canvas";

/** @internal */
export const RENDER_TARGET_FORMATS = [
    "rgba8",
    "r16f",
    "rg16f",
    "rgba16f",
    "rgba32f",
    "rg32f",
] as const;

/** @internal */
export type RenderTargetOpts = {
    /** Default: `"rgba8"`. */
    format?: TargetFormat;
    wrap?: TextureWrap | readonly [TextureWrap, TextureWrap];
    filter?: TextureFilter;
    mipmap?: boolean;
    depth?: boolean;
    samples?: 1 | 4;
};

/** @internal */
export interface BackendRenderTarget {
    readonly width: number;
    readonly height: number;

    readonly format: TargetFormat;

    /** Actual sample count. 1 when the GPU can't do the requested 4. */
    readonly samples: 1 | 4;
    readonly texture: BackendTexture;
    readonly depthTexture: BackendTexture | null;
    setSize(width: number, height: number): void;

    /** Make {@link texture} hold the latest draws. Call before sampling it. */
    resolveColor(): void;

    /** Make {@link depthTexture} hold the latest draws. Call before sampling it. */
    resolveDepth(): void;

    /** Regenerate mips from level 0. No-op without `mipmap: true`. */
    generateMipmaps(): void;
    dispose(): void;
}

/**
 * Several render targets drawn in one draw.
 * Members stay owned by the caller.
 * @internal
 */
export interface BackendTargetGroup {
    readonly members: readonly BackendRenderTarget[];
    readonly width: number;
    readonly height: number;
    dispose(): void;
}

/** Compiled shader program. @internal */
export interface BackendProgram {
    dispose(): void;
}

/** Vertex data built for one program. @internal */
export interface BackendGeometry {
    dispose(): void;
}

/** @internal */
export type DrawCommand = {
    program: BackendProgram;
    uniforms: Uniforms;

    /** Null draws to the canvas. */
    target: BackendRenderTarget | BackendTargetGroup | null;
    viewport: PixelRect;
    blend: BlendMode;

    /** Depth and cull state. Omit for none. */
    drawState?: DrawState | null;

    /** Defaults to {@link Backend.quad}. */
    geometry?: BackendGeometry;
};

/** @internal */
export type ClearCommand = {
    /** Null clears the canvas. */
    target: BackendRenderTarget | null;
    color: boolean;
    depth: boolean;

    /** Clear only this rect. Omit to clear the whole target. */
    scissor?: PixelRect;
};

/** An async readback in flight. @internal */
export interface PendingRead {
    readonly promise: Promise<Uint8Array | Float32Array>;

    /** True once the promise resolved or rejected. */
    readonly settled: boolean;

    /** Reject the read and free its resources. No-op once settled. */
    cancel(err: Error): void;
}

/**
 * Raw WebGL access, only on the WebGL backend.
 * Backs public APIs that expose WebGL (`ctx.gl`, `WebGLTexture` sources).
 * @internal
 */
export interface WebGLAccess {
    readonly gl: WebGL2RenderingContext;

    /** Wrap a caller-owned texture. The caller keeps ownership. */
    wrapTexture(handle: WebGLTexture): BackendTexture;

    /** Write the GL state baseline the renderer assumes. */
    resetState(): void;
}

/**
 * GPU backend for one canvas.
 * Resources survive a lost device: the backend rebuilds them on restore.
 * @internal
 */
export interface Backend {
    /** Language of the shaders this backend runs. */
    readonly shaderLanguage: ShaderLanguage;
    readonly maxTextureSize: number;

    /** Max render targets in one draw. */
    readonly maxDrawTargets: number;

    /** True between a device loss and its restore. */
    readonly isLost: boolean;

    /** Undefined on non-WebGL backends. */
    readonly webgl: WebGLAccess | undefined;

    /** The fullscreen quad (NDC -1..1). */
    readonly quad: BackendGeometry;

    /** Resize the canvas drawing buffer. */
    setSize(width: number, height: number, pixelRatio: number): void;

    /** Returns an unsubscribe function. */
    onLost(cb: () => void): () => void;

    /** Called after resources are rebuilt. Returns an unsubscribe function. */
    onRestored(cb: () => void): () => void;

    /** Without a source, the texture samples as transparent 1x1. */
    createTexture(source?: TextureSource): BackendTexture;

    /** Upload now. Throws when the upload throws. */
    uploadTexture(texture: BackendTexture): void;

    /** Whether `texture` was made by this backend. */
    ownsTexture(texture: BackendTexture): boolean;

    /** The RGBA float format a `float: true` target with `samples` gets. */
    floatFormat(samples: 1 | 4): RenderTargetFormat;

    /**
     * Throws when the device can't render to or sample `format` as asked.
     */
    createRenderTarget(
        width: number,
        height: number,
        opts?: RenderTargetOpts,
    ): BackendRenderTarget;

    /** `depthSource` supplies the group's depth buffer. */
    createTargetGroup(
        members: readonly BackendRenderTarget[],
        depthSource: BackendRenderTarget | null,
    ): BackendTargetGroup;
    createProgram(source: ShaderSource): BackendProgram;

    /**
     * Start building what a draw with this state needs.
     * `formats` lists the target formats, one per member of a target group.
     * Use `"canvas"` for the canvas.
     * Returns true once such a draw renders. Draws skip until then.
     * Building never blocks: WebGPU builds pipelines async, WebGL is always ready.
     */
    prepare(
        program: BackendProgram,
        blend: BlendMode,
        formats: readonly TargetFormat[],
    ): boolean;
    createGeometry(
        geometry: EffectGeometry,
        program: BackendProgram,
    ): BackendGeometry;
    /** Call before the first draw or clear of a frame. */
    beginFrame(): void;

    /** Submit the frame's work. */
    endFrame(): void;

    /**
     * Group the draws and clears that follow, until {@link endBatch}.
     * Batches don't nest.
     */
    beginBatch(): void;

    /**
     * Close the batch. With `commit` false, its draws and clears are dropped,
     * as if they never ran. WebGL runs each call right away and can't drop them;
     * its draws never skip, so callers only drop on WebGPU.
     */
    endBatch(commit: boolean): void;

    /** Returns false when the draw skipped because its pipeline is not built yet. */
    draw(command: DrawCommand): boolean;

    /** Returns false when the clear skipped because its pipeline is not built yet. */
    clear(command: ClearCommand): boolean;

    /**
     * Read a target's color, rows top-down.
     * `onSettle` runs when the read settles.
     */
    readPixels(
        target: BackendRenderTarget,
        onSettle: (read: PendingRead) => void,
    ): PendingRead;
    dispose(): void;
}
