import type { Backbuffer } from "./backbuffer.js";
import type {
    BackendRenderTarget,
    BackendTexture,
    Uniforms,
} from "./backend.js";
import type { ShaderPreset } from "./constants.js";
import type { EffectChain } from "./effect-chain.js";
import type { GlslVersion } from "./glsl-version.js";
import type { IntersectionState } from "./intersection-state.js";
import type { ElementRect, Margin, MarginOpts } from "./rect.js";
import type { Pass } from "./render-target.js";

export type { GlslVersion } from "./glsl-version.js";

/**
 * @deprecated Use `float?: boolean` instead.
 */
export type VFXTextureFormat = "RGBA" | "Float";

/**
 * A single render pass in a multipass shader pipeline.
 *
 * Each pass renders to a named buffer (specified by `target`), which can be
 * referenced as a `sampler2D` uniform in subsequent passes.
 * The last pass in the array renders to the screen.
 *
 * Every pass gets `resolution` = element size and `offset` = element origin
 * inside the render target, both in physical pixels.
 * So `uv = (gl_FragCoord.xy - offset) / resolution` is element space.
 * `viewport` is the render target rect `(x, y, w, h)` in physical pixels.
 *
 * With `overflow`, buffers VFX-JS renders (`<target>`, `backbuffer`, and
 * `src` after the first pass) cover the whole buffer.
 * Read them with `(uv * resolution + offset - viewport.xy) / viewport.zw`.
 *
 * Note: auto-bind matches only `uniform sampler2D <name>;` declarations
 * (`var <name>: texture_2d<f32>;` in WGSL).
 * `isampler2D` / `usampler2D` are not supported yet.
 */
export type VFXPass = {
    /**
     * Vertex shader code.
     * If omitted, the default vertex shader is used.
     */
    vert?: string;

    /**
     * Fragment shader code (GLSL), used by the WebGL backend.
     * Optional when only `wgsl` is given.
     */
    frag?: string;

    /**
     * Fragment shader code (WGSL), used by the `"webgpu"` backend.
     * Give both `frag` and `wgsl` to run on either backend.
     *
     * Write one `@fragment` entry point. VFX-JS supplies the vertex stage.
     * Its inputs are `@builtin(position)` and `@location(0) uv: vec2f`.
     * Unlike GLSL, y = 0 is the top in WGSL: for `position`, `uv`, and the
     * `offset`, `mouse` and `viewport` uniforms. Textures read top row first.
     * Put the uniforms in one struct bound as `var<uniform>` at group 0;
     * fields are filled by name. Read a texture `<name>` as
     * `var <name>: texture_2d<f32>` with `var <name>Sampler: sampler`.
     *
     * @experimental
     */
    wgsl?: string;

    /**
     * Name of the buffer to write this pass's output to.
     * Later passes can reference it as `uniform sampler2D <target>;`.
     *
     * If specified, output is written to a named render target.
     * If omitted on an intermediate pass, auto-assigned as `pass0`, `pass1`, etc.
     * If omitted on the last pass, renders to screen.
     */
    target?: string;

    /**
     * Whether the render target should persist across frames.
     * If enabled, the previous output is available as `sampler2D <target>`.
     */
    persistent?: boolean;

    /**
     * Use 32-bit floating point render target. (Default: `false`)
     */
    float?: boolean;

    /**
     * Render target size in pixels `[width, height]`.
     * When set, the backbuffer and intermediate buffer are created at this
     * fixed size instead of the viewport resolution.
     * This pass uses the whole buffer: `resolution` = `size`, `offset` = 0.
     */
    size?: [number, number];

    /**
     * Uniform values to be passed to this pass's shader.
     * Works the same way as element uniforms. Texture values are ignored
     * here, since passes are on the shader path.
     */
    uniforms?: VFXUniforms;

    /** See {@link GlslVersion}. */
    glslVersion?: GlslVersion;
};

/**
 * Options to initialize `VFX` class.
 */
export type VFXOpts = {
    /**
     * The pixelRatio of the canvas.
     *
     * VFX-JS renders the output with `window.devicePixelRatio` by default.
     * This means the resolution of the canvas gets larger in high-DPI display devices (e.g. iPhone).
     *
     * However, you might find VFX-JS not being rendered smoothly, especially in low-end devices.
     * In such case, you can pass lower values to `pixelRatio` so VFX-JS can render in lower resolutions.
     *
     * For example, if `pixelRatio` is 0.5, VFX-JS renders in the half resolution of the native resolution.
     *
     * ref. https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio
     */
    pixelRatio?: number;

    /**
     * `z-index` for the canvas.
     * This is useful if you want to place the canvas behind other DOM element, or vice versa.
     */
    zIndex?: number;

    /**
     * Whether VFX-JS should start playing animations automatically (Default: `true`).
     *
     * If false, you have to call `VFX.play()` manually to start animation,
     * or render frames only when it's necessary by calling `VFX.render()`.
     */
    autoplay?: boolean;

    /**
     * Option to control the dynamic scroll technique to reduce scroll jank (Default: `0.1`).
     *
     * If a number is given, VFX-JS will use the number as the padding ratio.
     * For example, if 0.2 is given, VFX-JS will add 20% of padding to the canvas.
     * (= the canvas width & height will be 140% of the window width & height)
     *
     * If `[number, number]` is given, VFX-JS will use the numbers as the horizontal & vertical padding ratio.
     * For example, if `[0, 0.2]` is given, VFX-JS will only add the vertical padding with 20% height.
     *
     * If you prefer not using the scroll jank technique, specify `false`.
     */
    scrollPadding?: number | [number, number] | false;

    /**
     * A wrapper element to append the canvas to instead of `document.body`.
     * Prevents scroll overflow caused by the canvas extending beyond the page.
     *
     * The wrapper must have `position: relative` and `overflow: hidden`,
     * and should be at the page origin (0, 0) containing all page content.
     *
     * @example
     * ```html
     * <div id="wrapper" style="position: relative; overflow: hidden;">
     *   <!-- page content -->
     * </div>
     * ```
     */
    wrapper?: HTMLElement;

    /**
     * Post effect to be applied to the final output.
     * You can specify a custom fragment shader to process the entire canvas output.
     * You can also pass `VFXPass[]` for a multipass post-effect chain.
     */
    postEffect?: VFXPostEffect | VFXPass[];

    /**
     * Keep the WebGL drawing buffer across frames (Default: `false`).
     * Ignored on the `"webgpu"` backend.
     *
     * Enable this to read the canvas (via `VFX.canvas`) outside the frame
     * it was rendered in — e.g. to composite the output into another
     * canvas. It can slightly raise memory and GPU cost, so leave it off
     * unless you need it.
     *
     * This is a context-creation flag, so it is fixed for the life of the
     * VFX instance and cannot be changed at runtime.
     */
    preserveDrawingBuffer?: boolean;

    /**
     * Playback rate of the animation clock that drives the `time` uniform
     * (Default: `1`).
     *
     * `1` is realtime, `0.5` is half speed, `2` is double speed, `0`
     * pauses the animation (frames still render, so scroll / mouse stay
     * live), and negative values run time backwards.
     *
     * Can be changed at runtime via `VFX.timeScale`, and the clock can be
     * pinned to an exact value with `VFX.setTime` (useful for scrubbing or
     * deterministic snapshots).
     */
    timeScale?: number;

    /**
     * GPU API to render with. (Default: `"webgl"`)
     *
     * `"webgpu"` is experimental. Shader presets, `@vfx-js/effects`,
     * `@vfx-js/transitions` and `capture()` run on it. Your own shaders,
     * effects and transitions need WGSL there (`VFXPass.wgsl`,
     * `EffectDrawOpts.wgsl`, `transitionWgsl`); GLSL throws.
     * It throws when WebGPU is missing, and `add()` rejects when no GPU
     * device can be created.
     *
     * @experimental
     */
    backend?: "webgl" | "webgpu";
};

/** @internal */
export type VFXOptsInner = {
    pixelRatio: number;
    zIndex: number | undefined;
    autoplay: boolean;
    fixedCanvas: boolean;
    scrollPadding: [number, number];
    wrapper: HTMLElement | undefined;
    postEffects: (VFXPostEffect | VFXPass)[];
    preserveDrawingBuffer: boolean;
    timeScale: number;
    backend: "webgl" | "webgpu";
};

/**
 * Parse VFXOpts and fill in the default values.
 * @internal
 */
export function getVFXOpts(opts: VFXOpts): VFXOptsInner {
    const defaultPixelRatio =
        typeof window !== "undefined" ? window.devicePixelRatio : 1;

    let scrollPadding: [number, number];
    if (opts.scrollPadding === undefined) {
        scrollPadding = [0.1, 0.1];
    } else if (opts.scrollPadding === false) {
        scrollPadding = [0, 0];
    } else if (Array.isArray(opts.scrollPadding)) {
        scrollPadding = [
            opts.scrollPadding[0] ?? 0.1,
            opts.scrollPadding[1] ?? 0.1,
        ];
    } else {
        scrollPadding = [opts.scrollPadding, opts.scrollPadding];
    }

    let postEffects: (VFXPostEffect | VFXPass)[];
    if (opts.postEffect === undefined) {
        postEffects = [];
    } else if (Array.isArray(opts.postEffect)) {
        postEffects = opts.postEffect;
    } else {
        postEffects = [opts.postEffect];
    }

    return {
        pixelRatio: opts.pixelRatio ?? defaultPixelRatio,
        zIndex: opts.zIndex ?? undefined,
        autoplay: opts.autoplay ?? true,
        fixedCanvas: opts.scrollPadding === false,
        scrollPadding,
        wrapper: opts.wrapper,
        postEffects,
        preserveDrawingBuffer: opts.preserveDrawingBuffer ?? false,
        timeScale: opts.timeScale ?? 1,
        backend: opts.backend ?? "webgl",
    };
}

/**
 * Properties for the element passed to `VFX.add()`.
 */
export type VFXProps = {
    /**
     * Shader code or preset name.
     *
     * You can pass the preset name listed in {@link ShaderPreset},
     * then VFX-JS will use the corresponding shader preset.
     *
     * You can also write the shader by yourself, and pass the shader code here.
     * Alpha is straight: `src` is not premultiplied, and the output must not be.
     */
    shader?: ShaderPreset | string | VFXPass[];

    /**
     * The release time for the element. (Default: `Infinity`)
     *
     * Basically, VFX-JS starts rendering the element when the element entered the viewport,
     * and it stops rendering after it got out of the viewport by scroll etc.
     *
     * Setting `release` will let VFX-JS to continue rendering the element after it goes out the viewport for the given duration.
     * This is useful when the element has overflow and it has to be rendered after it left the viewport.
     */
    release?: number;

    /**
     * Uniform values to be passed to the shader.
     * `uniforms` should be a map of the uniform variable name and the value.
     *
     * ```js
     * vfx.add(element, { shader, uniforms: {
     *   myParam1: 1,
     *   myParam2: [1.0, 2.0],
     *   myColor:  [0, 0, 1, 1], // blue
     * }});
     * ```
     *
     * Then these values are available inside GLSL shader.
     *
     * ```glsl
     * uniform float myParam1;
     * uniform vec2 myParam2;
     * uniform vec4 myColor;
     * ```
     *
     * You can also use a function to return the value every frame.
     * This is useful to make a parameters that can change by time or user interactions.
     *
     * ```js
     * vfx.add(element, { shader, uniforms: {
     *   scroll: () => window.scrollY,
     * }});
     * ```
     *
     * Supported uniform types are defined as {@link VFXUniformValue}.
     * A texture (e.g. `capture.texture`) works with `effect` only; the
     * effect reads it from `ctx.uniforms`.
     */
    uniforms?: VFXUniforms;

    /**
     * The opacity for the original HTML element. (Default: `false`)
     *
     * By default, VFX-JS hides the original element by setting its opacity to 0.
     * However, in some cases you might want not to hide the original element.
     * `overlay` allows you to specify the opacity to be set explicitly.
     *
     * If you pass `true`, VFX-JS will preserve the original element's opacity.
     *
     * You can also specify the opacity by passing a number.
     * For example, `overlay: 0.5` will set the opacity of the orignal element to 0.5.
     */
    overlay?: true | number;

    /**
     * Options to control transition behaviour.
     * These properties work similarly to the IntersectionObsrever options.
     */
    intersection?: {
        /** Threshold for the element to be considered "entered" to the viewport. */
        threshold?: number;

        /**
         * The element leaves when the ratio falls below this value.
         * At or below `threshold`, it stops flicker at the edge.
         * Above `threshold`, the element enters at `threshold` when scrolling in
         * and leaves at `leaveThreshold` when scrolling out.
         * Then small scrolls around `leaveThreshold` can flip enter and leave. (Default: `threshold`)
         */
        leaveThreshold?: number;

        /** Margin of the viewport to be used in intersection calculcation. */
        rootMargin?: MarginOpts;

        /**
         * Seconds for the enter and leave transitions.
         * Drives the `enterProgress` / `leaveProgress` uniforms. (Default: `1`)
         * Keep `release` at or above `duration`, or the leave stops before it finishes.
         */
        duration?: number;
    };

    /**
     * Allow shader outputs to oveflow the original element area. (Default: `0`)
     *
     * If true, REACT-VFX will render the shader in fullscreen.
     * If number is specified, REACT-VFX adds paddings with the given value.
     *
     * You can also specify the overflow size for each direction like CSS's `padding` property.
     * If you pass an array, it will be parsed as the top, right, bottom and left overflow.
     * For example, `<VFXImg overflow={[0, 100, 200, 0]} />` will render the image with
     * 100px right padding and 200px bottom padding.
     *
     * If you pass an object like `<VFXImg overflow={{ top: 100 }} />`,
     * REACT-VFX will add paddings only to the given direction (only to the `top` in this example).
     *
     * SHADER PATH ONLY. Ignored by the effect path — effects control
     * their dst rect via each effect's own `outputRect` return (use
     * `dims.canvasRect` to reach canvas edges). Setting both `overflow`
     * and `effect` emits a dev warning.
     */
    overflow?: true | MarginOpts;

    /**
     * Texture wrapping mode. (Default: `"repeat"`)
     *
     * You can pass a single value to specify both horizontal and vertical wrapping at once,
     * or you can provide a tuple to spefify different modes for horizontal / vertical wrapping.
     *
     * If not provided, VFX-JS will use "repeat" mode for both horizontal and vertical wrapping.
     */
    wrap?: VFXWrap | [VFXWrap, VFXWrap];

    /**
     * Z-index inside WebGL world. (Default: `0`)
     *
     * VFX-JS renders elements in ascending order by `zIndex`.
     * For example, when we have elements with `zIndex: 1` and `zIndex: -1`, the second element is rendered first.
     * When elements have the same `zIndex`, they are rendered in the order they were added.
     */
    zIndex?: number;

    /**
     * Whether the shader uses the backbuffer or not.
     * The backbuffer holds the previous output, premultiplied.
     */
    backbuffer?: boolean;

    /**
     * Whether the input texture should be cropped to the element bounds. (Default: `true`)
     * If `true`, The preset shaders will crop the input texture automatically.
     *
     * Note: if you use custom shaders, you have to implement the cropping manually.
     * VFX-JS provides `uniform bool autoCrop;` to help this.
     */
    autoCrop?: boolean;

    /** See {@link GlslVersion}. */
    glslVersion?: GlslVersion;

    /**
     * Effect (or pipeline of effects) applied to this element.
     *
     * Mutually exclusive with `shader`. When both are specified, `effect`
     * takes precedence and a dev warning is emitted.
     *
     * A single Effect is normalized internally to a length-1 array. An empty
     * array emits a dev warning and copies the element capture directly to
     * the final target (identity chain).
     *
     * Effect instances are stateful: do NOT reuse the same Effect object
     * across multiple elements. Use a factory that returns a new Effect
     * per call.
     */
    effect?: Effect | readonly Effect[];
};

/**
 * Texture wrapping mode.
 * This corresponds to `gl.CLAMP_TO_EDGE`, `gl.REPEAT` and `gl.MIRRORED_REPEAT` in WebGL API.
 *
 * ref. https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/Tutorial/Using_textures_in_WebGL
 */
export type VFXWrap = "clamp" | "repeat" | "mirror";

export type VFXUniforms = {
    [name: string]: VFXUniformValue | (() => VFXUniformValue);
};

/**
 * Type for the values of uniform variables.
 * Scalars/tuples map to GLSL `float`/`vec2`/`vec3`/`vec4`. Flat numeric
 * arrays (e.g. `Float32Array`) map to array uniforms — a `Float32Array`
 * of length `N*4` feeds `uniform vec4 foo[N]` (or `uniform float foo[N*4]`).
 *
 * An {@link EffectTexture} (e.g. `capture.texture` from `VFX.capture`) is
 * passed to the effect as `ctx.uniforms[name]`. It works with `effect`
 * only: with `shader`, it is ignored with a warning.
 */
export type VFXUniformValue =
    | number // float
    | [number, number] // vec2
    | [number, number, number] // vec3
    | [number, number, number, number] // vec4
    | number[]
    | Float32Array
    | Int32Array
    | Uint32Array
    | EffectTexture;

/**
 * @internal
 */
export type VFXElementType = "img" | "video" | "text" | "canvas" | "hic";

/**
 * @internal
 */
export type VFXElementPass = {
    pass: Pass;
    uniforms: Uniforms;
    uniformGenerators: { [name: string]: () => VFXUniformValue };
    target?: string;
    persistent?: boolean;
    float?: boolean;
    size?: [number, number];
    backbuffer?: Backbuffer;
};

/**
 * @internal
 */
export type VFXElement = {
    type: VFXElementType;
    element: HTMLElement;
    isInViewport: boolean;
    /** Enter/leave state that drives `enterProgress` / `leaveProgress`. */
    intersectionState: IntersectionState;
    width: number;
    height: number;
    passes: VFXElementPass[];
    bufferTargets: Map<string, BackendRenderTarget>;
    startTime: number;
    enterTime: number;
    leaveTime: number;
    release: number;
    isGif: boolean;
    isFullScreen: boolean;
    overflow: Margin;
    intersection: VFXElementIntersection;
    originalOpacity: number;
    srcTexture: BackendTexture;
    zIndex: number;
    backbuffer?: Backbuffer;
    autoCrop: boolean;

    /** Skipped by render while a transition holds its plain content. */
    frozen?: boolean;

    /**
     * Opacity to hide the element with once its shaders are built.
     * Set while they build; the element shows as plain HTML until then.
     */
    pendingOpacity?: string | null;

    /** Opacity that hides the element under its overlay; null to leave it. */
    hiddenOpacity?: string | null;

    /** Rendered even when off screen, so a transition can finish. */
    forceRender?: boolean;

    /** Present only for effect-path elements. */
    chain?: EffectChain;

    /** Per-frame evaluated generators for effect-path uniforms. */
    effectUniformGenerators?: Record<string, () => EffectUniformValue>;

    /** Static effect-path uniforms (merged with generator results). */
    effectStaticUniforms?: Record<string, EffectUniformValue>;

    /** Wall-clock seconds of the previous render. Used for ctx.deltaTime. */
    effectLastRenderTime?: number;
};

export type VFXElementIntersection = {
    threshold: number;
    leaveThreshold: number;
    rootMargin: Margin;
    duration: number;
};

/** Configuration for post effects that are applied to the final canvas output. */
export type VFXPostEffect = {
    /**
     * Fragment shader code or preset name to be applied as a post effect.
     * You can pass a preset name from ShaderPreset (e.g., "invert", "grayscale")
     * or provide custom shader code.
     *
     * The shader will receive the whole canvas as `sampler2D src`.
     * Alpha is premultiplied: `src` is, and the output must be too.
     *
     * A post effect the backend can't run makes `new VFX()` throw:
     * GLSL on WebGPU, or a name that is not a preset.
     *
     * Standard uniforms available:
     * - `sampler2D src`: The input texture (rendered canvas)
     * - `vec2 resolution`: Canvas resolution in pixels
     * - `vec2 offset`: Element origin inside the render target in physical pixels (0 for post effects)
     * - `vec4 viewport`: Render target rect `(x, y, w, h)` in physical pixels
     * - `float time`: Time in seconds since VFX started
     * - `vec2 mouse`: Mouse position in pixels
     * - `sampler2D backbuffer`: Previous frame texture (if persistent is enabled)
     *
     * Optional: `shader` and `effect` are mutually exclusive.
     * If both are present, `effect` takes precedence.
     */
    shader?: ShaderPreset | string;

    /**
     * Custom uniform values to be passed to the post effect shader.
     * Works the same way as element uniforms.
     * A capture cannot come through here, since `VFX.capture` needs the
     * VFX instance first. Give the capture to the effect itself instead.
     */
    uniforms?: VFXUniforms;

    /**
     * Whether the post effect should persist across frames.
     * If enabled, the previous output is available as `sampler2D backbuffer`.
     */
    persistent?: boolean;

    /**
     * Use 32-bit floating point render target. (Default: `false`)
     */
    float?: boolean;

    /** See {@link GlslVersion}. */
    glslVersion?: GlslVersion;

    /**
     * Effect (or pipeline of effects) to apply in this post-effect slot.
     */
    effect?: Effect | readonly Effect[];
};

/** Options for `VFX.capture`. */
export type VFXCaptureOpts = {
    /**
     * Hide the source element. (Default: `false`)
     * A hidden element keeps its layout and stays interactive.
     *
     * With html-in-canvas, the element is always moved into a wrapper
     * canvas. Without `hide`, the canvas shows the latest capture, so the
     * element looks unchanged.
     * The wrap is the same as `addHTML`'s, so the same layout rules apply:
     * CSS that depends on the parent may change, and an inline element becomes a block.
     * While wrapped, the element's parent is the wrapper canvas, so a
     * framework's `parent.removeChild(el)` throws. Dispose the capture first.
     */
    hide?: boolean;
};

/**
 * Where a captured element is.
 * CSS px, relative to the viewport, like `getBoundingClientRect()`.
 * See {@link VFXCapture.rect} for when there is none.
 *
 * `x` / `y` are measured at the start of every rendered frame.
 * For `<img>`, `<video>` and `<canvas>`, so are `width` / `height`.
 * For other elements, `width` / `height` are the size when the current
 * texture was captured, so the texture is never stretched after a resize.
 */
export type VFXCaptureRect = {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
};

/**
 * An element captured as a texture by `VFX.capture`, without drawing it.
 * Pass `texture` to any effect of the same VFX instance.
 */
export type VFXCapture = {
    /** The captured pixels. The same object for the life of the capture. */
    readonly texture: EffectTexture;

    /**
     * Where the element is, or `null` while it has no layout: it is not in
     * the document (e.g. an `<img>` made with `new Image()` and never
     * inserted), or it is `display: none`, or the page removed it from its
     * html-in-canvas wrapper. Checked every frame.
     *
     * While it is not `null` it is the same object, and its fields change.
     * The texture works either way.
     */
    readonly rect: VFXCaptureRect | null;

    /**
     * Capture again. Resolves to `true` once the new pixels are in
     * `texture`, or `false` when none came: with html-in-canvas the
     * repaint did not arrive within 1 second, the snapshot came out empty,
     * or the capture is disposed.
     * With the DOM snapshot fallback (no html-in-canvas), and for images,
     * the texture changes only when you call this.
     */
    update(): Promise<boolean>;

    /** Stop capturing, free the texture and restore the element. Idempotent. */
    dispose(): void;
};

// ---------------------------------------------------------------------------
// Effect API (public)
// ---------------------------------------------------------------------------

/**
 * A handle to a GPU texture.
 *
 * Effect APIs (`ctx.src`, `ctx.wrapTexture()`) returns
 * `EffectTexture` as the handle of a GPU texture.
 * To use these textures, you need to pass this handle as `uniform`.
 *
 * `width` / `height` are physical pixels of the source's native size
 * (`0` for images / videos that haven't loaded yet).
 *
 * Call `dispose()` to release the underlying GL texture eagerly. Idempotent.
 * Only textures you created via {@link EffectContext.wrapTexture} are freed;
 * framework-owned textures (e.g. `ctx.src`) ignore the call. Do not use the
 * handle after disposing it. Effects that rebuild a wrapped texture (e.g. a
 * regenerated atlas) should dispose the previous handle to avoid leaking it
 * until the effect is removed.
 */
export type EffectTexture = {
    readonly width: number;
    readonly height: number;
    readonly __brand: "EffectTexture";
    dispose(): void;

    /**
     * Re-upload from the source on the next draw.
     * Use it with `autoUpdate: false` when the source changes now and then.
     * For a texture from {@link EffectContext.createDataTexture}, it uploads
     * the same array again: change the array in place, then call it.
     * It throws for one made with `keepData: false`.
     * No-op for framework-owned textures and wrapped `WebGLTexture`s.
     */
    update(): void;
};

/**
 * A handle to an offscreen render target.
 *
 * `ctx.createRenderTarget(...)` returns `EffectRenderTarget` as
 * the handle of a GPU render target.
 * You can use it as a draw target (`ctx.draw({ target: rt })`) and
 * as a `sampler2D` uniform to read it back in a later pass.
 *
 * `width` / `height` are physical pixels.
 *
 * Call `dispose()` to release the underlying GL resources eagerly.
 * Idempotent. Framework-owned RTs (e.g. `ctx.target`, `ctx.src`) ignore
 * the call. Do not use the handle after disposing it.
 */
export type EffectRenderTarget = {
    readonly width: number;
    readonly height: number;
    readonly __brand: "EffectRenderTarget";
    dispose(): void;

    /**
     * Regenerate mips from level 0. No-op when the RT was not created
     * with `mipmap: true | "manual"`. Auto mode regenerates after every
     * draw already; call this in `"manual"` mode after the last draw
     * before the RT is sampled at non-zero LOD.
     */
    generateMipmaps(): void;

    /**
     * Depth buffer of the target, as a texture.
     * Present only when the target was created with `depth: true`.
     * For a `persistent: true` target, it is the depth of the read side.
     *
     * Values are raw, non-linear depth in [0, 1], sampled with nearest
     * filtering. Convert them to linear depth in your shader if needed.
     * In WGSL, declare it as `texture_2d<f32>` with no sampler and read it
     * with `textureLoad`; WebGPU can't filter depth.
     * A WGSL `@vertex` stage writes clip z in 0..1 (WebGPU's range). The GLSL
     * that `@vfx-js/effects` builds from it maps z to GL's range, so both
     * backends store the same depth.
     * Don't sample a target, or its depth, while drawing into it.
     * To read the previous frame, use `persistent: true`.
     */
    readonly depthTexture?: EffectTexture;
};

/**
 * Source types accepted by {@link EffectContext.wrapTexture}.
 */
export type EffectTextureSource =
    | WebGLTexture
    | HTMLImageElement
    | HTMLCanvasElement
    | HTMLVideoElement
    | ImageBitmap
    | OffscreenCanvas;

/**
 * Format of {@link EffectContext.createDataTexture}.
 * `rgba8` takes a `Uint8Array` (0..255 read as 0..1), the float formats a
 * `Float32Array`. `rgba16f` saves memory and filters linearly everywhere.
 */
export type EffectDataTextureFormat = "rgba8" | "rgba16f" | "rgba32f";

/** Options of {@link EffectContext.createDataTexture}. */
export type EffectDataTextureOpts = {
    /** `[width, height]` in texels. The data holds `width * height * 4` values. */
    size: readonly [number, number];

    /**
     * Default: `"rgba8"` for a `Uint8Array`, `"rgba32f"` for a `Float32Array`.
     * Linear filtering of `rgba32f` throws when the GPU can't do it
     * (see {@link EffectCapabilities.float32Filterable}).
     */
    format?: EffectDataTextureFormat;

    /** Default: `"nearest"`. */
    filter?: EffectTextureFilter;

    /** Default: `"clamp"`. Tuple form specifies `[wrapS, wrapT]`. */
    wrap?: EffectTextureWrap | readonly [EffectTextureWrap, EffectTextureWrap];

    /**
     * Mip levels below level 0, in the same array type. Level `i` is
     * `max(1, width >> i)` by `max(1, height >> i)` texels.
     * With them, `filter` also blends between levels (trilinear for
     * `"linear"`), and `texture.update()` uploads them again too.
     */
    mipmaps?: readonly (Uint8Array | Float32Array)[];

    /**
     * Keep `data` (and `mipmaps`) to upload them again. Default: `true`.
     * Pass `false` for large data that never changes: the texture lets go of
     * the arrays once they are on the GPU. Then `texture.update()` throws, and
     * after a lost context or device the texture is blank: make a new one
     * from {@link EffectContext.onContextRestored}.
     */
    keepData?: boolean;
};

/** What the GPU can do. See {@link EffectContext.capabilities}. */
export type EffectCapabilities = {
    /** Largest texture or render target side, in px. */
    readonly maxTextureSize: number;

    /** Most targets one `ctx.draw()` can write. */
    readonly maxDrawTargets: number;

    /** 32-bit float textures and targets can be filtered linearly. */
    readonly float32Filterable: boolean;

    /** 32-bit float targets can be blended. */
    readonly float32Blendable: boolean;

    /**
     * The GPU's name as the browser reports it, or `""` when it hides it.
     * The format differs between browsers and backends; use it only for hints.
     */
    readonly renderer: string;
};

export type EffectTextureWrap = "clamp" | "repeat" | "mirror";
export type EffectTextureFilter = "nearest" | "linear";

/**
 * A value you can assign to a shader uniform.
 * The upload variant (`uniform1f` etc) is picked automatically
 * from the shader's declared uniform type.
 */
export type EffectUniformValue =
    | number
    | boolean
    | [number, number]
    | [number, number, number]
    | [number, number, number, number]
    | number[]
    | Float32Array
    | Int32Array
    | Uint32Array
    | EffectTexture
    | EffectRenderTarget;

export type EffectUniforms = { [name: string]: EffectUniformValue };

export type EffectRenderTargetOpts = {
    /**
     * Size in physical pixels.
     * If omitted, the target size will follow the source element size
     * (`element size * pixelRatio`, auto-resized)
     */
    size?: readonly [number, number];

    /** Use 16F/32F render target. (Default: `false`) */
    float?: boolean;

    /**
     * Color format. Overrides `float`.
     * Leave it out to get RGBA, 8-bit or float as `float` says.
     * R and RG formats save memory: missing color channels read 0, alpha reads 1.
     * 32-bit formats throw rather than lose precision when the GPU lacks:
     * - WebGL: `EXT_float_blend`, plus `OES_texture_float_linear` for linear
     *   filtering or mipmaps.
     * - WebGPU: `float32-blendable` and `float32-filterable`.
     */
    format?: "rgba8" | "r16f" | "rg16f" | "rgba16f" | "rgba32f" | "rg32f";

    /**
     * Whether the target content should persist across frames (Default: `false`).
     * Useful for feedback effects like trails or motion blur.
     */
    persistent?: boolean;

    /** Default: `"clamp"`. Tuple form specifies `[wrapS, wrapT]`. */
    wrap?: EffectTextureWrap | readonly [EffectTextureWrap, EffectTextureWrap];

    /** Default: `"linear"`. */
    filter?: EffectTextureFilter;

    /**
     * Allocate a full mip chain (Default: `false`).
     *
     * - `false`: no mip storage, single level. Identical to the
     *   pre-mipmap behaviour.
     * - `true`: full mip chain allocated, auto-regenerated after every
     *   draw whose `target` is this RT.
     * - `"manual"`: full mip chain allocated, regenerated only when
     *   `rt.generateMipmaps()` is called.
     *
     * When mipmap is enabled, `filter` is auto-promoted on the MIN side:
     * `"linear"` → trilinear, `"nearest"` → nearest-mip-nearest. MAG
     * stays bilinear / nearest.
     */
    mipmap?: boolean | "manual";

    /**
     * Give the target a depth buffer (Default: `false`).
     * Needed for `depthTest` / `depthWrite` in `ctx.draw()`.
     * Read it back with `rt.depthTexture`.
     *
     * Each side of a `persistent: true` target has its own depth.
     * Depth does not carry over between frames:
     * the side you draw into holds depth from two frames ago.
     * So with `persistent: true`, clear depth every frame before drawing,
     * with `ctx.clear(rt, { color: false })`.
     */
    depth?: boolean;

    /**
     * Samples per pixel (Default: `1`). `4` turns on multisampling,
     * which smooths triangle edges.
     * The target still samples and blits like a normal texture.
     * It uses about 5 times the memory, or 10 times with `depth: true`.
     * If the GPU can't take 4 samples for the format, it uses 1 and warns.
     * With `float: true` and no `format`, asking for 4 samples always gives
     * 16-bit float, also when the GPU falls back to 1.
     * Other values are ignored with a warning.
     */
    samples?: 1 | 4;
};

export type EffectAttributeTypedArray =
    | Float32Array
    | Uint8Array
    | Uint16Array
    | Uint32Array
    | Int8Array
    | Int16Array
    | Int32Array;

export type EffectAttributeDescriptor =
    | EffectAttributeTypedArray
    | {
          data: EffectAttributeTypedArray;
          itemSize: 1 | 2 | 3 | 4;
          normalized?: boolean;

          /** One value per instance instead of per vertex. */
          perInstance?: boolean;
      };

/**
 * Custom geometry for `ctx.draw({ geometry })`.
 *
 * With WGSL, the module needs a `@vertex` entry point, and attribute names
 * match its `@location` inputs (parameters or struct members).
 * On WebGPU:
 * - Points are 1 px wide. For bigger points, draw instanced quads.
 * - 8- and 16-bit attributes need `itemSize` 1, 2 or 4.
 */
export type EffectGeometry = {
    /** Primitive type to draw. (Default: `"triangles"`) */
    mode?: "triangles" | "lines" | "lineStrip" | "points";

    /**
     * Vertex attributes keyed by name.
     * Names must match the `in` declarations of your GLSL vertex shader,
     * or the `@location` inputs of your WGSL `@vertex` entry point
     * (`"position"` is conventional).
     * Without indices, the vertex count comes from `"position"`.
     */
    attributes: Record<string, EffectAttributeDescriptor>;

    /** Optional index buffer for indexed drawing. */
    indices?: Uint16Array | Uint32Array;

    /** Number of instances for instanced drawing. */
    instanceCount?: number;

    /** Restrict the draw call to a sub-range of vertices/indices. */
    drawRange?: { start?: number; count?: number };
};

/**
 * Opaque handle for the default fullscreen quad.
 * `ctx.draw()` uses it by default when `geometry` is omitted.
 * See `EffectContext.quad` for details.
 */
export type EffectQuad = { readonly __brand: "EffectQuad" };

export type EffectBlendMode = "normal" | "premultiplied" | "additive" | "none";

/** Comparison for the depth test. See {@link EffectDrawOpts.depthFunc}. */
export type EffectDepthFunc =
    | "never"
    | "less"
    | "equal"
    | "lequal"
    | "greater"
    | "notequal"
    | "gequal"
    | "always";

/** Which faces to skip. See {@link EffectDrawOpts.cull}. */
export type EffectCullMode = "none" | "back" | "front";

/** Options for {@link EffectContext.clear}. */
export type EffectClearOpts = {
    /** Clear the color to `(0, 0, 0, 0)`. Default: `true`. */
    color?: boolean;

    /**
     * Clear the depth to 1. Default: `true`.
     * Ignored when the target has no depth.
     */
    depth?: boolean;
};

export type EffectDrawOpts = {
    /**
     * Fragment shader (GLSL), used by the WebGL backend.
     * Optional when only `wgsl` is given.
     *
     * The default vertex shader gives it three varyings, all running 0 to 1
     * with y = 0 at the bottom (GL convention):
     * - `uv`: over the whole destination buffer (content + pad).
     * - `uvContent`: over the element; outside 0..1 is the pad.
     * - `uvSrc`: over the source buffer.
     */
    frag?: string;

    /**
     * Vertex shader (GLSL). Omit for the default one. WebGL only:
     * in WGSL, put a `@vertex` entry point in {@link EffectDrawOpts.wgsl}.
     */
    vert?: string;

    /**
     * Fragment shader (WGSL), used by the `"webgpu"` backend.
     * Give both `frag` and `wgsl` to run on either backend.
     * Each backend throws when its language is missing.
     *
     * Write a complete module with one `@fragment` entry point.
     * Without a `@vertex` entry point, VFX-JS supplies the vertex stage,
     * which passes these inputs, all running 0 to 1 with y = 0 at the top:
     * - `@location(0) uv`: over the whole destination buffer (content + pad).
     * - `@location(1) uvContent`: over the element; outside 0..1 is the pad.
     * - `@location(2) uvSrc`: over the source buffer.
     *
     * With a `@vertex` entry point, the draw needs `geometry`. The stage
     * returns clip space as WebGPU defines it: y up, z in 0..1, front faces
     * counter-clockwise. It reads the same uniforms and textures as the
     * fragment stage; add `contentRectUv` / `srcRectUv` to the struct to get
     * the rects. VFX-JS maps clip space to the draw's viewport.
     *
     * `@builtin(position)` is in target pixels, y = 0 at the top.
     * Bindings follow {@link VFXPass.wgsl}: one uniform struct at group 0,
     * filled by field name (`contentRectUv` and `srcRectUv` included),
     * and a texture `<name>` read with the sampler `<name>Sampler`.
     * A texture with no sampler is read with `textureLoad` (any float
     * format, depth too). Group 1 belongs to VFX-JS.
     *
     * Several targets: return a struct with `@location(0)` to `@location(n - 1)`.
     *
     * Call `fwidth`, `dpdx` and `dpdy` only outside branches and loops.
     *
     * Built-in effects pass an {@link EffectWgslModule} here instead, with
     * GLSL made at build time, and give no `frag`.
     *
     * @experimental
     */
    wgsl?: string | EffectWgslModule;

    /** Default: `ctx.quad`. */
    geometry?: EffectQuad | EffectGeometry;
    uniforms?: EffectUniforms;

    /**
     * Render target of the effect.
     * It renders to the Canvas if omitted (or `null`).
     *
     * Pass an array to write several targets in one draw.
     * Element `i` is written by `layout(location = i) out` in GLSL,
     * or `@location(i)` of the fragment output in WGSL.
     */
    target?: EffectRenderTarget | readonly EffectRenderTarget[] | null;

    /**
     * Blend mode override. Default: `"premultiplied"` when drawing to
     * the canvas (`target` null/omitted), `"none"` when drawing to a
     * user-allocated render target. Use `"additive"` for accumulating
     * draws like sparkles or particle stamps.
     */
    blend?: EffectBlendMode;

    /**
     * Whether to advance the persistent RT's read/write buffers after
     * this draw. Default: `true`.
     *
     * Set to `false` when you need to write to the same physical buffer
     * across multiple draws in one frame — e.g. a full-screen pass that
     * fills every texel followed by a sparse pass that surgically
     * overwrites a few. Without `swap: false`, the second draw would
     * land in the other (stale) buffer of the ping-pong pair and the
     * first draw's output would be lost.
     *
     * No-op for non-persistent RTs and for canvas writes.
     */
    swap?: boolean;

    /**
     * Test each fragment against the target's depth. Default: `false`.
     * Needs a target created with `depth: true`.
     * On other targets it is ignored with a warning.
     */
    depthTest?: boolean;

    /** Comparison for {@link EffectDrawOpts.depthTest}. Default: `"lequal"`. */
    depthFunc?: EffectDepthFunc;

    /**
     * Write each fragment's depth to the target.
     * Default: same as {@link EffectDrawOpts.depthTest}.
     * Works without `depthTest` too: then every fragment passes.
     * Needs a target created with `depth: true`.
     */
    depthWrite?: boolean;

    /**
     * Skip back- or front-facing triangles. Default: `"none"`.
     * Front faces wind counter-clockwise.
     */
    cull?: EffectCullMode;
};

/**
 * GLSL made from a WGSL module: the fragment shader, or both stages when the
 * module has a `@vertex` entry point.
 *
 * @experimental
 */
export type EffectGlsl =
    | string
    | { readonly vert: string; readonly frag: string };

/**
 * A WGSL module with GLSL made from it at build time, so one
 * source runs on both backends. Pass it as {@link EffectDrawOpts.wgsl}.
 *
 * `@vfx-js/effects` makes these with its shader build. The GLSL follows
 * conventions of that build that may change in any release, so do not
 * write one by hand.
 *
 * @experimental
 */
export type EffectWgslModule = {
    /** The WGSL source, run on WebGPU. */
    readonly code: string;

    /**
     * Loads the GLSL made from `code`. Called once, on WebGL only.
     * Until it resolves, the effect shows as with pipelines not built yet.
     */
    readonly glsl: () => Promise<EffectGlsl>;
};

/**
 * What {@link EffectContext.prepare} needs to build a draw's pipeline:
 * a draw without its uniforms.
 * @experimental
 */
export type EffectPrepareOpts = Omit<EffectDrawOpts, "uniforms" | "swap">;

export type EffectBlitOpts = {
    /**
     * Blend mode override. Same default as {@link EffectDrawOpts.blend}:
     * `"premultiplied"` to the canvas, `"none"` to a render target.
     */
    blend?: EffectBlendMode;

    /**
     * Advance a persistent target's read/write buffers after the copy.
     * Default: `true`. See {@link EffectDrawOpts.swap}.
     */
    swap?: boolean;
};

/** Subset of `VFXProps` exposed to effects via `ctx.vfxProps`. */
export type EffectVFXProps = {
    /** Default: `true`. */
    readonly autoCrop: boolean;

    /** Default: `"300 es"`. */
    readonly glslVersion: "100" | "300 es";
};

/**
 * Context passed to each Effect lifecycle hook.
 * Fields are updated each frame automatically.
 */
export type EffectContext = {
    readonly time: number;
    readonly deltaTime: number;
    readonly pixelRatio: number;

    /** Canvas resolution, physical px. */
    readonly resolution: readonly [number, number];

    /**
     * Mouse position on the element, element-local physical px, top-left
     * origin (y down). GLSL's `uv` runs bottom-up: pass
     * `elementPixel[1] - mouse[1]` to a shader that wants GL space.
     */
    readonly mouse: readonly [number, number];

    /** Mouse position in the viewport, physical px, top-left origin (y down). */
    readonly mouseViewport: readonly [number, number];

    readonly intersection: number;
    readonly enterTime: number;
    readonly leaveTime: number;

    /** Enter transition progress, 0 to 1. Plays backward on reversal. */
    readonly enterProgress: number;

    /** Leave transition progress, 0 to 1. Stays 0 until enter finishes. */
    readonly leaveProgress: number;

    /** Element capture texture (read-only input for the first stage). */
    readonly src: EffectTexture;

    /** Destination assigned to this stage. `null` means the canvas. */
    readonly target: EffectRenderTarget | null;

    /**
     * User-defined uniforms from `VFXProps.uniforms`
     * Values are re-evaluated every frame efore `update()`.
     * Built-in uniforms (time etc) are exposed as top-level ctx fields instead.
     */
    readonly uniforms: Readonly<Record<string, EffectUniformValue>>;
    readonly vfxProps: EffectVFXProps;

    /**
     * Per-stage layout snapshot — same shape as `Effect.outputRect`'s
     * `dims` argument. Fresh in `update` and `render`; in `init` it
     * holds placeholder values until the first frame resolves.
     */
    readonly dims: EffectDims;

    /** Default fullscreen quad (NDC -1..1), mapped to the target's viewport. */
    readonly quad: EffectQuad;

    /**
     * The backend this effect runs on, as picked with `new VFX({ backend })`.
     * Use it to pass values in the space each shader language expects,
     * or to skip `ctx.gl` work on WebGPU.
     * @experimental
     */
    readonly backend: "webgl" | "webgpu";

    /**
     * What the GPU can do: texture size limits, float filtering and blending,
     * and its name. Same fields on both backends.
     *
     * @example
     * ```ts
     * const side = Math.min(2048, ctx.capabilities.maxTextureSize);
     * const format = ctx.capabilities.float32Filterable ? "rgba32f" : "rgba16f";
     * ```
     */
    readonly capabilities: EffectCapabilities;

    /**
     * Start building the pipeline a draw needs, and tell whether it is ready.
     * Pass the draw's options without `uniforms`.
     * The target's format comes from `target`; omit it for the stage's output.
     * For the stage's output the answer is for where the stage draws now
     * (the canvas, or the next stage).
     *
     * On WebGPU, pipelines build in the background, so the page never freezes.
     * - Called in `init()`: the effect does not appear until every pipeline
     *   prepared there is ready. The element shows as plain HTML until then.
     * - Called later: it only starts the build. To switch shaders without a gap,
     *   keep drawing with the old one until `prepare()` returns `true`.
     *
     * A draw whose pipeline is not ready yet is not drawn,
     * and neither is the rest of the element's effect chain in that frame:
     * the element shows as plain HTML instead.
     * Preparing in `init()` avoids that blink.
     *
     * On WebGL it always returns `true`.
     *
     * @example
     * ```ts
     * init(ctx) {
     *     this.rt = ctx.createRenderTarget({ float: true });
     *     ctx.prepare({ frag: BLUR, wgsl: BLUR_WGSL, target: this.rt });
     *     ctx.prepare({ frag: FRAG, wgsl: WGSL });
     * }
     * update(ctx) {
     *     if (this.next && ctx.prepare({ wgsl: this.next })) {
     *         this.current = this.next;
     *         this.next = undefined;
     *     }
     * }
     * ```
     *
     * @experimental
     */
    prepare(opts: EffectPrepareOpts): boolean;

    /** Allocate a render target. */
    createRenderTarget(opts?: EffectRenderTargetOpts): EffectRenderTarget;

    /**
     * Create a texture from typed data, 4 values (RGBA) per texel.
     * The texture keeps `data`: change it in place and call `texture.update()`
     * to upload it again before the next draw that reads it. Upload once per
     * frame at most, before the draws that read it.
     * It is uploaded again after a lost context or device.
     * With `keepData: false` it is not kept (see {@link EffectDataTextureOpts.keepData}).
     *
     * Row 0 of `data` is row 0 for `textureLoad` in WGSL (y = 0 at the top),
     * on both backends. GLSL sees it like an image: row 0 at the top, so
     * `texelFetch(tex, ivec2(x, height - 1 - row), 0)`.
     *
     * @example
     * ```ts
     * init(ctx) {
     *     this.data = new Float32Array(64 * 4);
     *     this.tex = ctx.createDataTexture(this.data, { size: [64, 1] });
     * }
     * render(ctx) {
     *     this.data[0] = ctx.time;
     *     this.tex.update();
     *     ctx.draw({ wgsl: WGSL, uniforms: { state: this.tex } });
     * }
     * ```
     */
    createDataTexture(
        data: Uint8Array | Float32Array,
        opts: EffectDataTextureOpts,
    ): EffectTexture;

    /**
     * Free the GPU buffers compiled for a geometry.
     *
     * Call before dropping or replacing an `EffectGeometry` (e.g. on a
     * density change); otherwise its buffers live until the effect
     * chain is disposed.
     */
    releaseGeometry(geometry: EffectGeometry): void;

    /**
     * Wrap an externally-produced texture for use as a uniform.
     *
     * Each call allocates a new GPU texture (no caching), so call this
     * once in `init()` and reuse the result across frames.
     *
     * - DOM sources: dimensions are read automatically, and the texture
     *   is restored after a lost WebGL context or WebGPU device.
     * - `WebGLTexture`: you must pass `opts.size`, and you must re-wrap
     *   the texture yourself from `onContextRestored(cb)`.
     *   It throws on the `"webgpu"` backend.
     *
     * `autoUpdate` defaults to `true` for `HTMLVideoElement`,
     * `HTMLCanvasElement`, and `OffscreenCanvas`, and `false` for
     * everything else.
     * With `autoUpdate: false`, call `texture.update()` after the source changes.
     */
    wrapTexture(
        source: EffectTextureSource,
        opts?: {
            size?: readonly [number, number];
            autoUpdate?: boolean;
            wrap?:
                | EffectTextureWrap
                | readonly [EffectTextureWrap, EffectTextureWrap];
            filter?: EffectTextureFilter;
        },
    ): EffectTexture;

    /**
     * Run a draw call.
     * Only valid during `Effect.render()`; other calls are ignored.
     */
    draw(opts: EffectDrawOpts): void;

    /**
     * Copy a texture / render target into `target` (the stage's assigned
     * output, or the canvas, when `target` is omitted / `null`).
     *
     * Samples through the `uvSrc` varying, so the captured content maps
     * into the destination buffer exactly like the framework's built-in
     * passthrough. Use it instead of hand-written `texture(src, uvSrc)`
     * copy passes (capture, downsample, source passthrough).
     *
     * Only valid during `Effect.render()`; other calls are ignored.
     */
    blit(
        source: EffectTexture | EffectRenderTarget,
        target?: EffectRenderTarget | null,
        opts?: EffectBlitOpts,
    ): void;

    /**
     * Zero a render target with a fast GPU clear, instead of a full-screen
     * draw. Use it to reset accumulation / trail buffers each frame.
     *
     * Omit `target` (or pass `null`) to clear the stage's assigned output.
     * Clears both sides of a ping-pong (`persistent: true`) RT.
     * Clears color and depth by default; pick one with `opts`.
     * The stage's assigned output has no depth, so only color applies.
     *
     * Only valid during `Effect.render()`; other calls are ignored.
     */
    clear(target?: EffectRenderTarget | null, opts?: EffectClearOpts): void;

    /**
     * Read a render target's pixels back to the CPU, without stalling the GPU.
     *
     * The copy is queued when you call it, so the result is the target's content at that
     * moment, even if you draw into it, resize it or dispose it before the promise resolves.
     * It resolves a frame or so later.
     *
     * - 8-bit targets give a `Uint8Array`, float targets a `Float32Array`.
     *   4 values per pixel (RGBA), also for R and RG formats.
     *   Premultiplied like everything VFX-JS draws.
     * - `samples: 4` targets are resolved first.
     * - `persistent: true` targets give the side last written.
     *
     * Rows are top-down, like `ImageData`.
     * The promise rejects when the effect is disposed or the WebGL context
     * or WebGPU device is lost before it resolves.
     *
     * Valid in `init()`, `update()` and `render()`. Read in `render()`, after the draw
     * you want to read, to get this frame's pixels.
     *
     * @example
     * ```ts
     * render(ctx) {
     *     ctx.blit(ctx.src, this.small);
     *     if (this.wantPixels) {
     *         this.wantPixels = false;
     *         ctx.readPixels(this.small).then(
     *             (px) => this.analyze(px),
     *             () => {}, // disposed or context lost
     *         );
     *     }
     *     ctx.blit(ctx.src);
     * }
     * ```
     */
    readPixels(target: EffectRenderTarget): Promise<Uint8Array | Float32Array>;

    /**
     * Raw WebGL2 context, for low-level operations the Effect API lacks.
     * For data uploads and GPU limits, use {@link EffectContext.createDataTexture}
     * and {@link EffectContext.capabilities}: they run on both backends.
     *
     * Resources allocated here are the caller's responsibility: free in
     * `dispose()`, rebuild in `onContextRestored(cb)`.
     *
     * Every draw sets its own framebuffer, viewport, program, VAO,
     * texture bindings and blend state. `ctx.draw()`, `ctx.blit()` and
     * `ctx.clear()` also turn off `SCISSOR_TEST`, but the rest of the
     * frame (other elements, post effects, the per-frame canvas clear)
     * does not touch scissor.
     *
     * When a draw asks for `depthTest`, `depthWrite` or `cull`, it sets
     * the depth test, depth mask, depth func and face culling for that
     * draw only, and puts them back to the baseline below afterwards.
     *
     * The rest of the GL state is never set per draw. VFX-JS assumes:
     * - `SCISSOR_TEST`, `DEPTH_TEST`, `CULL_FACE`, `STENCIL_TEST`,
     *   `POLYGON_OFFSET_FILL`, `RASTERIZER_DISCARD` and
     *   `SAMPLE_ALPHA_TO_COVERAGE` disabled.
     * - `depthMask(true)`, `colorMask(true, true, true, true)`,
     *   `frontFace(CCW)` and `clearColor(0, 0, 0, 0)`.
     * - No sampler objects, `PIXEL_UNPACK_BUFFER` or transform feedback
     *   bound.
     * - `UNPACK_ROW_LENGTH`, `UNPACK_SKIP_*` and `UNPACK_IMAGE_HEIGHT`
     *   at 0, and `UNPACK_COLORSPACE_CONVERSION_WEBGL` at
     *   `BROWSER_DEFAULT_WEBGL`. Texture uploads set
     *   `UNPACK_FLIP_Y_WEBGL`, `UNPACK_PREMULTIPLY_ALPHA_WEBGL` and
     *   `UNPACK_ALIGNMENT` themselves, so don't rely on their values in
     *   raw uploads.
     *
     * If you change any of this, call {@link EffectContext.resetState}
     * when you are done: before the next `ctx.draw()` / `ctx.blit()` /
     * `ctx.clear()`, and before `render()` returns.
     *
     * Reading it throws on the WebGPU backend. Check {@link EffectContext.backend} first.
     */
    readonly gl: WebGL2RenderingContext;

    /**
     * Put the GL state back to the baseline VFX-JS's pipeline assumes,
     * whatever raw `ctx.gl` calls changed. It only writes state; it
     * never queries it.
     *
     * Resets:
     * - Draw and read framebuffer to the canvas, `drawBuffers([BACK])`,
     *   and the viewport to the whole canvas.
     * - `DEPTH_TEST`, `CULL_FACE`, `STENCIL_TEST`, `SCISSOR_TEST`,
     *   `BLEND`, `POLYGON_OFFSET_FILL`, `RASTERIZER_DISCARD`,
     *   `SAMPLE_ALPHA_TO_COVERAGE` and `SAMPLE_COVERAGE` disabled.
     * - `depthMask(true)`, `depthFunc(LESS)`, `colorMask(true × 4)`,
     *   `stencilMask(~0)`, `frontFace(CCW)`, `cullFace(BACK)`,
     *   `clearColor(0, 0, 0, 0)`.
     * - Program, VAO and the `ARRAY_BUFFER`, `PIXEL_PACK_BUFFER`,
     *   `PIXEL_UNPACK_BUFFER`, `UNIFORM_BUFFER`, `COPY_READ_BUFFER`,
     *   `COPY_WRITE_BUFFER` bindings unbound. Transform feedback unbound.
     * - Sampler objects unbound on every texture unit, and the active
     *   texture unit set to `TEXTURE0`.
     * - Pixel store parameters set to the WebGL defaults.
     *
     * Call it after raw `ctx.gl` work in `render()`: before the next
     * `ctx.draw()` / `ctx.blit()` / `ctx.clear()`, and before `render()`
     * returns. Calling it in `init()` or `update()` is allowed but rarely
     * needed, since nothing is drawn there. It does nothing while the
     * WebGL context is lost, or after the effect is disposed.
     *
     * If you use transform feedback, call `gl.endTransformFeedback()`
     * first. While transform feedback is active, unbinding it and the
     * program is an `INVALID_OPERATION`.
     *
     * @example
     * ```ts
     * render(ctx) {
     *     const gl = ctx.gl;
     *     gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
     *     gl.enable(gl.DEPTH_TEST);
     *     // ... custom drawing ...
     *     ctx.resetState();
     *     ctx.blit(this.result);
     * }
     * ```
     */
    resetState(): void;

    /**
     * Called after a lost WebGL context or WebGPU device is restored, to
     * rebuild resources allocated via raw `ctx.gl` and data textures made
     * with `keepData: false`. High-level API resources (`createRenderTarget`,
     * `wrapTexture`, `createDataTexture`, `EffectGeometry`) are restored
     * automatically.
     *
     * Returns an unsubscribe function; auto-unsubscribed on dispose.
     */
    onContextRestored(cb: () => void): () => void;
};

/**
 * Per-stage layout snapshot. Same shape on `EffectContext.dims`
 * (frame-fresh in `update` / `render`) and as the argument to
 * `Effect.outputRect`.
 *
 * Units:
 * - Physical pixels: `contentRect`, `srcRect`, `canvasRect`, `elementPixel`, `canvasPixel`.
 * - Logical (CSS) pixels: `element`, `canvas`. Multiply by
 *   `pixelRatio` to get the matching `elementPixel` / `canvasPixel`.
 *
 * In a post-effect there is no element, so `element` / `elementPixel`
 * mirror `canvas` / `canvasPixel`, and `contentRect` mirrors
 * `canvasRect`.
 */
export type EffectDims = {
    readonly element: readonly [number, number];
    readonly elementPixel: readonly [number, number];
    readonly canvas: readonly [number, number];
    readonly canvasPixel: readonly [number, number];
    readonly pixelRatio: number;

    /** Element rect in element-local px: `[0, 0, elementPixel[0], elementPixel[1]]`. */
    readonly contentRect: ElementRect;

    /** Src buffer's rect in element-local px (= prev stage's `outputRect`, or `contentRect` at stage 0). */
    readonly srcRect: ElementRect;

    /** Canvas rect in element-local px. */
    readonly canvasRect: ElementRect;
};

/**
 * Effect interface.
 *
 * Lifecycle hooks:
 * - `init`: called once on effect register
 * - `update`: called every frame, before `render`
 * - `render`: called every frame. Bypassed if omitted
 * - `dispose`: called once on removal
 *
 * `outputRect` declares the rect this stage writes into, in
 * element-local physical px. Defaults to the source rect (no growth).
 */
export interface Effect {
    /**
     * Whether this effect renders. (Default: `true`)
     *
     * Set to `false` to skip this effect's `render()`: the chain passes
     * its input straight through to the next stage (or to the canvas if
     * it is the last stage), with no draw. Re-checked every frame, so it
     * is a cheap runtime toggle — the effect stays attached and keeps its
     * buffers, paying no re-init cost.
     *
     * `init` and `update` still run while disabled, so stateful effects
     * stay warm and re-enable seamlessly. Omitting the field (or
     * `undefined`) means enabled.
     */
    enabled?: boolean;

    init?(ctx: EffectContext): void | Promise<void>;

    /**
     * State-update phase. `ctx.src` / `ctx.target` may point to stale /
     * previous-frame handles here, so `ctx.draw()` MUST NOT be called.
     * If called, the orchestrator silently ignores it.
     */
    update?(ctx: EffectContext): void;

    /**
     * Render phase. Omit to make this effect transparent in the chain.
     */
    render?(ctx: EffectContext): void;

    dispose?(): void;

    /**
     * The rect this stage draws into, as `[x, y, w, h]`.
     *
     * Coordinates are in physical pixels, relative to the element, with
     * the origin at the top-left (y down), like `dims.srcRect` and
     * `dims.canvasRect`.
     *
     * Omit this method (or return `undefined`) when the effect does not
     * change the size of the content, such as a grayscale or invert
     * filter. The stage then draws into the same rect as its input.
     *
     * Some common rects to return:
     * - `dims.contentRect` — just the element, with no extra space.
     * - The element plus `px` extra pixels on every side, for effects
     *   like blur, glow, or drop shadow:
     *   `[-px, -px, elementPixel[0] + 2 * px, elementPixel[1] + 2 * px]`.
     * - `dims.canvasRect` — the whole canvas, including the
     *   `scrollPadding` area around the viewport.
     *
     * Each stage picks its own rect. If one stage returns 100×100 and
     * the next returns 50×50, those are the sizes used; rects do not
     * grow as the chain runs.
     */
    outputRect?(dims: EffectDims): ElementRect | undefined;
}
