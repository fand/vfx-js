import { Backbuffer } from "./backbuffer.js";
import type {
    Backend,
    BackendRenderTarget,
    BackendTexture,
    GlFlip,
    ShaderLanguage,
    TargetFormat,
    TextureSource,
    TextureWrap,
    Uniform,
    Uniforms,
} from "./backend.js";
import {
    type CanvasRect,
    getCanvasRect,
    rectToCanvasRect,
} from "./canvas-rect.js";
import { type CaptureEntry, createCapture } from "./capture.js";
import type { ShaderPreset } from "./constants.js";
import { CopyPass } from "./copy-pass.js";
import { createBackend } from "./create-backend.js";
import dom2canvas from "./dom-to-canvas.js";
import { EffectChain } from "./effect-chain.js";
import {
    makeEffectRenderTargetFromFb,
    makeEffectTexture,
} from "./effect-host.js";
import { FreezeTracker } from "./freeze.js";
import GIFData from "./gif.js";
import { isHicCanvas } from "./hic-canvas.js";
import { hideCaptures, showCaptures } from "./html-in-canvas.js";
import { getImageSourceUrl, loadImage } from "./image-source.js";
import {
    createIntersectionState,
    nextIsIn,
    pauseIntersection,
    stepIntersection,
} from "./intersection-state.js";
import { createLiveTexture, type LiveTexture } from "./live-capture.js";
import { checkPostEffects, isPass } from "./post-effect-check.js";
import { PostEffectPass } from "./post-effect-pass.js";
import {
    isShaderPreset,
    loadPreset,
    type PresetShader,
} from "./preset-shaders.js";
import { ProgramCache } from "./program-cache.js";
import {
    createMargin,
    createRect,
    getIntersection,
    growRect,
    MARGIN_ZERO,
    type Margin,
    type Rect,
    toCeiledRect,
    toRect,
} from "./rect.js";
import {
    createPassMaterial,
    createRenderTarget,
    type Pass,
    targetFormat,
} from "./render-target.js";
import type {
    Effect,
    EffectTexture,
    EffectUniformValue,
    EffectVFXProps,
    VFXCapture,
    VFXCaptureOpts,
    VFXElement,
    VFXElementIntersection,
    VFXElementPass,
    VFXElementType,
    VFXOptsInner,
    VFXPass,
    VFXPostEffect,
    VFXProps,
    VFXUniformValue,
    VFXWrap,
} from "./types.js";
import { Vec2, Vec4 } from "./vec.js";

const gifFor = new Map<HTMLElement, GIFData>();

// Warn about bad intersection options once per page.
let hasWarnedDuration = false;

// The opacity that hides an element under its overlay, or null to leave it as is.
function hiddenOpacityFor(
    type: VFXElementType,
    overlay: VFXProps["overlay"],
): string | null {
    // The wrapper canvas clears itself once captured.
    if (type === "hic" || overlay === true) {
        return null;
    }
    if (typeof overlay === "number") {
        return overlay.toString();
    }
    // Don't hide a video completely, to prevent jank frames.
    return type === "video" ? "0.0001" : "0";
}

function drawCaptureOnCanvas(
    canvas: HTMLCanvasElement,
    capture: OffscreenCanvas,
): void {
    const ctx = canvas.getContext("2d");
    if (!ctx) {
        return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(capture, 0, 0, canvas.width, canvas.height);
}

/**
 * @internal
 */
export class VFXPlayer {
    #opts: VFXOptsInner;

    #canvas: HTMLCanvasElement;
    // Set once the backend exists: at construction on WebGL, later on WebGPU.
    #backend!: Backend;
    #programCache!: ProgramCache;
    #copyPass!: CopyPass;

    /** Pending WebGPU device request. Undefined on WebGL. */
    #ready: Promise<void> | undefined;
    #destroyed = false;
    #postEffectEntries: {
        pass: PostEffectPass;
        target: string | undefined;
        generators: { [name: string]: () => VFXUniformValue };
    }[] = [];
    #postEffectTarget: BackendRenderTarget | undefined;
    #postEffectBufferTargets: Map<string, BackendRenderTarget | undefined> =
        new Map();

    // Effect-path post-effect state (mutually exclusive with the shader
    // post-effect passes above).
    #postEffectChain: EffectChain | null = null;
    #postEffectChainReady = false;

    /**
     * Tracks Effect instances currently attached (element chain or
     * postEffect chain). Used to reject reuse — Effects are stateful
     * (own RTs, dims) and cannot safely be shared across hosts.
     */
    #registeredEffects: WeakSet<Effect> = new WeakSet();
    #postEffectChainStaticUniforms: Record<string, EffectUniformValue> = {};
    #postEffectChainGenerators: Record<string, () => EffectUniformValue> = {};
    #postEffectChainLastTime = 0;

    #playRequest: number | undefined = undefined;
    #pixelRatio = 2;
    #elements: VFXElement[] = [];
    // When each element was added, so elements with the same z draw in
    // add() order, not in the order their async setup ends.
    #addOrder = new WeakMap<HTMLElement, number>();
    #addCount = 0;
    #freezes = new FreezeTracker({
        showPlain: (e) => {
            // The capture cannot see the overlay, so show the plain content.
            if (e.type === "hic") {
                const source = e.srcTexture.source;
                if (source instanceof OffscreenCanvas) {
                    drawCaptureOnCanvas(e.element as HTMLCanvasElement, source);
                }
            } else {
                e.element.style.setProperty(
                    "opacity",
                    e.originalOpacity.toString(),
                );
            }
        },
        hidePlain: (e, opacity) => {
            if (e.type === "hic") {
                const canvas = e.element as HTMLCanvasElement;
                canvas
                    .getContext("2d")
                    ?.clearRect(0, 0, canvas.width, canvas.height);
            } else {
                e.element.style.opacity = opacity;
            }
        },
        isRegistered: (e) => this.#elements.includes(e),
    });

    // Virtual animation clock. `time` exposed to effects is driven by this
    // (not raw wall time), so playback can be scaled, paused, rewound, or
    // pinned to a fixed value for deterministic rendering (e.g. VRT).
    #time = 0;
    #timeScale = 1;
    #wallPrev = Date.now() / 1000;
    // When set via `setTime`, the next `render` uses `#time` verbatim
    // (no wall-delta advance) so a `setTime(t); render()` pair is exact.
    #timeOverridden = false;

    /** Canvas extent in CSS px (= viewport + scrollPadding on each side). */
    #canvasRect: Rect = createRect(0);

    /** Visible viewport in CSS px (no scrollPadding). */
    #viewport: Rect = createRect(0);

    #canvasSize = [0, 0];
    #paddingX = 0;
    #paddingY = 0;

    /** Pointer in viewport CSS px, top-left origin. */
    #mouseX = 0;
    #mouseY = typeof window !== "undefined" ? window.innerHeight : 0;

    #isRenderingToCanvas = new WeakMap<HTMLElement, boolean>();

    #captures = new Set<CaptureEntry>();
    /** What a disposed capture samples: transparent 1×1. */
    #emptyTexture!: BackendTexture;

    constructor(opts: VFXOptsInner, canvas: HTMLCanvasElement) {
        checkPostEffects(opts.postEffects, opts.backend);
        this.#opts = opts;

        this.#canvas = canvas;
        const backend = createBackend(canvas, {
            backend: opts.backend,
            preserveDrawingBuffer: opts.preserveDrawingBuffer,
        });
        this.#pixelRatio = opts.pixelRatio;
        this.#timeScale = opts.timeScale;
        this.#wallPrev = Date.now() / 1000;

        if (backend instanceof Promise) {
            this.#ready = backend.then((b) => {
                if (this.#destroyed) {
                    b.dispose();
                    return;
                }
                this.#initBackend(b);
                this.#initPasses();
            });
            // add() rejects with the same error.
            this.#ready.catch((err) => console.error(err));
        } else {
            this.#initBackend(backend);
        }

        if (typeof window !== "undefined") {
            window.addEventListener("resize", this.#resize);
            window.addEventListener("pointermove", this.#pointermove);
        }
        this.#resize();

        if (!this.#ready) {
            this.#initPasses();
        }
    }

    #initBackend(backend: Backend): void {
        this.#backend = backend;
        this.#programCache = new ProgramCache(backend);
        this.#emptyTexture = backend.createTexture();
        // WebGPU rebuilds pipelines async after a loss: show the plain
        // elements until then. WebGL rebuilds at restore, as before.
        if (backend.shaderLanguage === "wgsl") {
            backend.onLost(() => this.#showPlainUntilReady());
        }
    }

    #showPlainUntilReady(): void {
        for (const e of this.#elements) {
            this.#showPlain(e);
        }
    }

    /** Show the element as HTML until its pipelines are ready again. */
    #showPlain(e: VFXElement): void {
        if (e.frozen || e.pendingOpacity !== undefined) {
            return;
        }
        // A wrapper canvas shows the element by drawing its capture.
        if (e.type === "hic") {
            const source = e.srcTexture.source;
            e.pendingOpacity = null;
            showCaptures(
                e.element as HTMLCanvasElement,
                source instanceof OffscreenCanvas ? source : undefined,
            );
            return;
        }
        if (e.hiddenOpacity === null || e.hiddenOpacity === undefined) {
            return;
        }
        e.pendingOpacity = e.hiddenOpacity;
        e.element.style.setProperty("opacity", e.originalOpacity.toString());
    }

    #initPasses(): void {
        this.#copyPass = new CopyPass(this.#backend);
        // Start building it now: post-effect chains fall back to it.
        this.#prepare(this.#copyPass.pass, "canvas");

        const postEffects = this.#opts.postEffects;
        const names = new Set<ShaderPreset>();
        for (const pe of postEffects) {
            if (!isPass(pe) && pe.shader && isShaderPreset(pe.shader)) {
                names.add(pe.shader);
            }
        }
        if (names.size === 0) {
            if (this.#ready) {
                this.#initPostEffectsOrSkip(postEffects, new Map());
            } else {
                this.#initPostEffects(postEffects, new Map());
            }
            return;
        }
        // Until the presets load, the scene draws straight to the canvas.
        const language = this.#backend.shaderLanguage;
        Promise.all(
            [...names].map(
                async (name) =>
                    [name, await loadPreset(name, language)] as const,
            ),
        )
            .then((presets) => {
                if (!this.#destroyed) {
                    this.#initPostEffectsOrSkip(postEffects, new Map(presets));
                }
            })
            .catch((err) => console.error(err));
    }

    /**
     * Build the post effect after the constructor has returned. A shader
     * that fails to build is logged, and the scene draws without the
     * post effect.
     */
    #initPostEffectsOrSkip(
        postEffects: (VFXPostEffect | VFXPass)[],
        presets: ReadonlyMap<string, PresetShader>,
    ): void {
        try {
            this.#initPostEffects(postEffects, presets);
        } catch (err) {
            for (const e of this.#postEffectEntries) {
                e.pass.dispose();
            }
            this.#postEffectEntries = [];
            this.#postEffectBufferTargets.clear();
            console.error("[VFX-JS] Post effect disabled:", err);
        }
    }

    get #isWebGPU(): boolean {
        return this.#opts.backend === "webgpu";
    }

    destroy(): void {
        this.#destroyed = true;
        this.stop();
        if (typeof window !== "undefined") {
            window.removeEventListener("resize", this.#resize);
            window.removeEventListener("pointermove", this.#pointermove);
        }
        // The overlay is gone, so show the elements again.
        for (const e of this.#elements) {
            e.element.style.setProperty(
                "opacity",
                e.originalOpacity.toString(),
            );
        }
        // The WebGPU device is still pending, or failed.
        if (!this.#copyPass) {
            return;
        }

        this.#postEffectTarget?.dispose();
        for (const rt of this.#postEffectBufferTargets.values()) {
            rt?.dispose();
        }
        for (const e of this.#postEffectEntries) {
            e.pass.dispose();
        }
        if (this.#postEffectChain) {
            this.#postEffectChain.dispose();
            this.#postEffectChain = null;
            this.#postEffectChainReady = false;
        }
        for (const entry of [...this.#captures]) {
            entry.capture.dispose();
        }
        this.#emptyTexture.dispose();
        this.#copyPass.dispose();
        this.#programCache.dispose();
        this.#backend.dispose();
    }

    #updateCanvasSize(): void {
        if (typeof window === "undefined") {
            return;
        }

        // Get the viewport size excluding scrollbars.
        // We need to choose the element based on the document mode (quirks / standard).
        const doc = this.#canvas.ownerDocument;
        const viewportEl =
            doc.compatMode === "BackCompat" ? doc.body : doc.documentElement;
        const width = viewportEl.clientWidth;
        const height = viewportEl.clientHeight;

        const scrollX = window.scrollX;
        const scrollY = window.scrollY;

        let paddingX: number;
        let paddingY: number;
        if (this.#opts.fixedCanvas) {
            paddingX = 0;
            paddingY = 0;
        } else if (this.#opts.wrapper) {
            // When a wrapper with overflow:hidden is used, no clamping needed.
            // The wrapper clips the canvas, so full padding is safe.
            paddingX = width * this.#opts.scrollPadding[0];
            paddingY = height * this.#opts.scrollPadding[1];
        } else {
            // No wrapper: clamp padding so that the canvas doesn't cause overflow
            const maxPaddingX = doc.body.scrollWidth - (scrollX + width);
            const maxPaddingY = doc.body.scrollHeight - (scrollY + height);

            paddingX = clamp(
                width * this.#opts.scrollPadding[0],
                0,
                maxPaddingX,
            );
            paddingY = clamp(
                height * this.#opts.scrollPadding[1],
                0,
                maxPaddingY,
            );
        }

        const widthWithPadding = width + paddingX * 2;
        const heightWithPadding = height + paddingY * 2;

        if (
            widthWithPadding !== this.#canvasSize[0] ||
            heightWithPadding !== this.#canvasSize[1]
        ) {
            this.#canvas.style.width = `${widthWithPadding}px`;
            this.#canvas.style.height = `${heightWithPadding}px`;
            this.#backend.setSize(
                widthWithPadding,
                heightWithPadding,
                this.#pixelRatio,
            );
            this.#canvasRect = createRect({
                top: -paddingY,
                left: -paddingX,
                right: width + paddingX,
                bottom: height + paddingY,
            });
            this.#viewport = createRect({
                top: 0,
                left: 0,
                right: width,
                bottom: height,
            });
            this.#canvasSize = [widthWithPadding, heightWithPadding];
            this.#paddingX = paddingX;
            this.#paddingY = paddingY;
        }

        // Sync scroll
        if (!this.#opts.fixedCanvas) {
            this.#canvas.style.setProperty(
                "transform",
                `translate(${scrollX - paddingX}px, ${scrollY - paddingY}px)`,
            );
        }
    }

    #resize = async (): Promise<void> => {
        if (typeof window !== "undefined") {
            for (const entry of this.#captures) {
                entry.resize();
            }
            // Update dom2canvas result.
            // Render elements in viewport first, then render elements outside of the viewport.
            for (const e of this.#elements) {
                if (e.type === "text" && e.isInViewport) {
                    const rect = e.element.getBoundingClientRect();
                    const w = Math.ceil(rect.width);
                    const h = Math.ceil(rect.height);
                    if (w !== e.width || h !== e.height) {
                        await this.#rerenderTextElement(e);
                        e.width = w;
                        e.height = h;
                    }
                }
            }
            for (const e of this.#elements) {
                if (e.type === "text" && !e.isInViewport) {
                    const rect = e.element.getBoundingClientRect();
                    const w = Math.ceil(rect.width);
                    const h = Math.ceil(rect.height);
                    if (w !== e.width || h !== e.height) {
                        await this.#rerenderTextElement(e);
                        e.width = w;
                        e.height = h;
                    }
                }
            }
        }
    };

    #pointermove = (e: PointerEvent): void => {
        if (typeof window !== "undefined") {
            this.#mouseX = e.clientX;
            this.#mouseY = e.clientY;
        }
    };

    async #rerenderTextElement(e: VFXElement): Promise<void> {
        if (this.#isRenderingToCanvas.get(e.element)) {
            return;
        }
        this.#isRenderingToCanvas.set(e.element, true);

        try {
            const oldTexture = e.srcTexture;
            const oldCanvas =
                oldTexture.source instanceof OffscreenCanvas
                    ? oldTexture.source
                    : undefined;

            const canvas = await dom2canvas(
                e.element,
                e.originalOpacity,
                oldCanvas,
                this.maxTextureSize,
            );
            // Element not laid out yet (0-size canvas).
            // Skip this frame and keep the previous texture.
            if (canvas.width === 0 || canvas.height === 0) {
                return;
            }

            const texture = this.#backend.createTexture(canvas);
            texture.wrapS = oldTexture.wrapS;
            texture.wrapT = oldTexture.wrapT;
            texture.premultiplyAlpha = oldTexture.premultiplyAlpha;
            texture.needsUpdate = true;
            // Effect-path uses a resolver-form EffectTexture that reads
            // `e.srcTexture` each frame, so updating the field alone is
            // enough. Shader path also needs the pass-0 src uniform
            // rewritten.
            if (!e.chain && e.passes.length > 0) {
                e.passes[0].uniforms["src"].value = texture;
            }
            e.srcTexture = texture;
            oldTexture.dispose();
        } catch (err) {
            console.error(err);
        } finally {
            this.#isRenderingToCanvas.set(e.element, false);
        }
    }

    /** Take `element`'s place in the draw order now; `add()` calls it before any wait. */
    reserveOrder(element: HTMLElement): void {
        this.#addOrder.set(element, this.#addCount++);
    }

    async addElement(
        element: HTMLElement,
        opts: VFXProps = {},
        initialCapture?: OffscreenCanvas,
    ): Promise<void> {
        if (!this.#addOrder.has(element)) {
            this.reserveOrder(element);
        }
        if (this.#ready) {
            await this.#ready;
        }
        // Effect path: mutually exclusive with `shader`. See plan.md.
        if (opts.effect !== undefined) {
            return this.#addEffectElement(
                element,
                opts,
                opts.effect,
                initialCapture,
            );
        }

        // Normalize shader input to VFXPass array
        const inputPasses = await this.#normalizePasses(opts);

        const domRect = element.getBoundingClientRect();
        const rect = isTextPathElement(element)
            ? toCeiledRect(domRect)
            : toRect(domRect);
        const [isFullScreen, overflow] = parseOverflowOpts(opts.overflow);
        const rectWithOverflow = growRect(rect, overflow);

        const intersectionOpts = parseIntersectionOpts(opts.intersection);

        const originalOpacity =
            element.style.opacity === ""
                ? 1
                : Number.parseFloat(element.style.opacity);

        // Create values for element types
        let texture: BackendTexture;
        let type: VFXElementType;
        let isGif = false;
        if (element instanceof HTMLImageElement) {
            type = "img" as VFXElementType;
            const imageUrl = getImageSourceUrl(element);
            isGif = !!imageUrl.match(/\.gif/i);

            if (isGif) {
                const gif = await GIFData.create(imageUrl, this.#pixelRatio);
                gifFor.set(element, gif);
                texture = this.#backend.createTexture(gif.getCanvas());
            } else {
                const img = await loadImage(imageUrl);
                texture = this.#backend.createTexture(img);
            }
        } else if (element instanceof HTMLVideoElement) {
            texture = this.#backend.createTexture(element);
            type = "video" as VFXElementType;
        } else if (element instanceof HTMLCanvasElement) {
            if (isHicCanvas(element) && initialCapture) {
                texture = this.#backend.createTexture(initialCapture);
                type = "hic" as VFXElementType;
            } else {
                texture = this.#backend.createTexture(element);
                type = "canvas" as VFXElementType;
            }
        } else {
            const canvas = await dom2canvas(
                element,
                originalOpacity,
                undefined,
                this.maxTextureSize,
            );
            texture = this.#backend.createTexture(canvas);
            type = "text" as VFXElementType;
        }

        const [wrapS, wrapT] = parseWrap(opts.wrap);
        texture.wrapS = wrapS;
        texture.wrapT = wrapT;
        texture.needsUpdate = true;

        const autoCrop = opts.autoCrop ?? true;

        const hiddenOpacity = hiddenOpacityFor(type, opts.overlay);

        // Create shared uniforms
        const sharedUniforms: Uniforms = {
            src: { value: texture },
            resolution: { value: new Vec2() },
            offset: { value: new Vec2() },
            time: { value: 0.0 },
            enterTime: { value: -1.0 },
            leaveTime: { value: -1.0 },
            enterProgress: { value: 0.0 },
            leaveProgress: { value: 0.0 },
            mouse: { value: new Vec2() },
            intersection: { value: 0.0 },
            viewport: { value: new Vec4() },
            autoCrop: { value: autoCrop },
        };

        const sharedUniformGenerators: {
            [name: string]: () => VFXUniformValue;
        } = {};

        if (opts.uniforms !== undefined) {
            for (const [key, value] of Object.entries(opts.uniforms)) {
                if (typeof value === "function") {
                    sharedUniforms[key] = {
                        value: value(),
                    };
                    sharedUniformGenerators[key] = value;
                } else {
                    sharedUniforms[key] = { value: value };
                }
            }
        }

        // Backbuffer
        let backbuffer: VFXElement["backbuffer"];
        if (opts.backbuffer) {
            backbuffer = (() => {
                const bw =
                    (rectWithOverflow.right - rectWithOverflow.left) *
                    this.#pixelRatio;
                const bh =
                    (rectWithOverflow.bottom - rectWithOverflow.top) *
                    this.#pixelRatio;
                return new Backbuffer(
                    this.#backend,
                    bw,
                    bh,
                    this.#pixelRatio,
                    "canvas",
                );
            })();
            sharedUniforms["backbuffer"] = { value: backbuffer.texture };
        }

        // Create buffer targets for intermediate passes
        const bufferTargets = new Map<string, BackendRenderTarget>();
        const passBackbuffers = new Map<string, Backbuffer>();
        for (let i = 0; i < inputPasses.length - 1; i++) {
            const targetName = inputPasses[i].target ?? `pass${i}`;
            inputPasses[i] = { ...inputPasses[i], target: targetName };
            const passSize = inputPasses[i].size;
            const bw = passSize
                ? passSize[0]
                : (rectWithOverflow.right - rectWithOverflow.left) *
                  this.#pixelRatio;
            const bh = passSize
                ? passSize[1]
                : (rectWithOverflow.bottom - rectWithOverflow.top) *
                  this.#pixelRatio;

            if (inputPasses[i].persistent) {
                // Persistent passes use double-buffered Backbuffer
                const pixelRatio = passSize ? 1 : this.#pixelRatio;
                const cssW = passSize
                    ? passSize[0]
                    : rectWithOverflow.right - rectWithOverflow.left;
                const cssH = passSize
                    ? passSize[1]
                    : rectWithOverflow.bottom - rectWithOverflow.top;
                passBackbuffers.set(
                    targetName,
                    new Backbuffer(
                        this.#backend,
                        cssW,
                        cssH,
                        pixelRatio,
                        targetFormat(this.#backend, inputPasses[i].float),
                    ),
                );
            } else {
                bufferTargets.set(
                    targetName,
                    createRenderTarget(this.#backend, bw, bh, {
                        float: inputPasses[i].float,
                    }),
                );
            }
        }

        // Build passes
        const passes: VFXElementPass[] = [];
        for (let i = 0; i < inputPasses.length; i++) {
            const p = inputPasses[i];
            const frag = passCode(p, this.#backend.shaderLanguage);

            // Create per-pass uniforms
            const passUniforms: Uniforms = { ...sharedUniforms };
            const passUniformGenerators: {
                [name: string]: () => VFXUniformValue;
            } = {};

            // Auto-bind buffer targets referenced in the shader
            // Skip binding the pass's own render target to avoid feedback loops
            // (persistent passes can read their own buffer via backbuffer double-buffering)
            for (const [name, rt] of bufferTargets) {
                if (name === p.target) {
                    continue;
                }
                if (declaresTexture(frag, name, this.#backend.shaderLanguage)) {
                    passUniforms[name] = { value: rt.texture };
                }
            }
            for (const [name, bb] of passBackbuffers) {
                if (declaresTexture(frag, name, this.#backend.shaderLanguage)) {
                    // Backbuffer read texture is always safe (double-buffered)
                    passUniforms[name] = { value: bb.texture };
                }
            }

            // Add per-pass uniforms
            if (p.uniforms) {
                for (const [key, value] of Object.entries(p.uniforms)) {
                    if (typeof value === "function") {
                        passUniforms[key] = {
                            value: value(),
                        };
                        passUniformGenerators[key] = value;
                    } else {
                        passUniforms[key] = {
                            value: value,
                        };
                    }
                }
            }

            const pass = createPassMaterial(this.#backend, {
                vertexShader: p.vert,
                fragmentShader: frag,
                generatedFrom: p.generatedFrom,
                uniforms: passUniforms,
                renderingToBuffer: p.target !== undefined,
                glslVersion: p.glslVersion,
            });

            passes.push({
                pass,
                uniforms: passUniforms,
                uniformGenerators: {
                    ...sharedUniformGenerators,
                    ...passUniformGenerators,
                },
                target: p.target,
                persistent: p.persistent,
                float: p.float,
                size: p.size,
                backbuffer: p.target
                    ? passBackbuffers.get(p.target)
                    : undefined,
            });
        }

        const now = this.#time;
        const elem: VFXElement = {
            type,
            element,
            isInViewport: false,
            intersectionState: createIntersectionState(now),
            // Match the (possibly-ceiled) rect so #resize's width/height
            // comparison stays in the same coordinate system.
            width: rect.right - rect.left,
            height: rect.bottom - rect.top,
            passes,
            bufferTargets,
            startTime: now,
            enterTime: now,
            leaveTime: Number.NEGATIVE_INFINITY,
            release: opts.release ?? Number.POSITIVE_INFINITY,
            isGif,
            isFullScreen,
            overflow,
            intersection: intersectionOpts,
            originalOpacity,
            srcTexture: texture,
            zIndex: opts.zIndex ?? 0,
            backbuffer,
            autoCrop,
        };

        this.#hitTest(elem, rect, now);
        this.#register(elem, hiddenOpacity);
    }

    // Hide the element under its overlay, or freeze it inside a frozen root.
    // While its shaders build, the element stays visible.
    #register(elem: VFXElement, hiddenOpacity: string | null): void {
        elem.hiddenOpacity = hiddenOpacity;
        // On WebGPU an effect chain is ready once it draws a whole frame.
        // On WebGL it is, unless generated GLSL it prepared still loads.
        const ready = elem.chain
            ? this.#backend.shaderLanguage === "glsl" &&
              elem.chain.declaredReady()
            : this.#passesReady(elem);
        if (ready) {
            this.#hide(elem, hiddenOpacity);
        } else {
            elem.pendingOpacity = hiddenOpacity;
            if (elem.type === "hic" && !elem.frozen) {
                // The first capture is still on the canvas; keep the next ones too.
                showCaptures(elem.element as HTMLCanvasElement);
            }
        }
        this.#elements.push(elem);
        const order = (e: VFXElement) =>
            this.#addOrder.get(e.element) ?? this.#addCount;
        this.#elements.sort(
            (a, b) => a.zIndex - b.zIndex || order(a) - order(b),
        );
    }

    #hide(elem: VFXElement, hiddenOpacity: string | null): void {
        if (this.#freezes.adopt(elem, hiddenOpacity)) {
            return;
        }
        if (hiddenOpacity !== null) {
            elem.element.style.setProperty("opacity", hiddenOpacity);
        } else if (elem.type === "hic") {
            hideCaptures(elem.element as HTMLCanvasElement);
        }
    }

    /**
     * Whether every pipeline of a shader-path element is built.
     * The canvas and its stand-ins (the post-effect target, backbuffers)
     * share the `"canvas"` format, so one pipeline serves all of them.
     */
    #passesReady(e: VFXElement): boolean {
        const last = e.passes.length - 1;
        // Ask for every pass, so they all start building now.
        let ready = true;
        e.passes.forEach((p, i) => {
            const format =
                i < last ? targetFormat(this.#backend, p.float) : "canvas";
            ready = this.#prepare(p.pass, format) && ready;
        });
        if (e.backbuffer) {
            ready = this.#prepare(this.#copyPass.pass, "canvas") && ready;
        }
        return ready;
    }

    /** Whether every shader post-effect pipeline is built. */
    #postEffectsReady(): boolean {
        const last = this.#postEffectEntries.length - 1;
        let ready = true;
        this.#postEffectEntries.forEach(({ pass }, i) => {
            const format =
                i < last || pass.persistent
                    ? targetFormat(this.#backend, pass.float)
                    : "canvas";
            ready = this.#prepare(pass.pass, format) && ready;
            if (i === last && pass.persistent) {
                ready = this.#prepare(this.#copyPass.pass, "canvas") && ready;
            }
        });
        return ready;
    }

    #prepare(pass: Pass, format: TargetFormat): boolean {
        return this.#backend.prepare(pass.program, pass.blend, [format]);
    }

    async #addEffectElement(
        element: HTMLElement,
        opts: VFXProps,
        rawEffect: Effect | readonly Effect[],
        initialCapture?: OffscreenCanvas,
    ): Promise<void> {
        if (opts.shader !== undefined) {
            console.warn(
                "[VFX-JS] Both `shader` and `effect` specified; `effect` takes precedence.",
            );
        }

        if (opts.overflow !== undefined) {
            console.warn(
                "[VFX-JS] `overflow` is shader-path only and is ignored by the effect path. Use each effect's own `outputRect` (with `dims.canvasRect` for fullscreen) to control its dst rect.",
            );
        }

        const effects: readonly Effect[] = Array.isArray(rawEffect)
            ? [...rawEffect]
            : [rawEffect];
        this.#assertEffectsNotReused(effects);

        // Shared prelude (mirrors shader-path addElement).
        const domRect = element.getBoundingClientRect();
        const rect = isTextPathElement(element)
            ? toCeiledRect(domRect)
            : toRect(domRect);
        const [isFullScreen, overflow] = parseOverflowOpts(opts.overflow);
        const intersectionOpts = parseIntersectionOpts(opts.intersection);

        const originalOpacity =
            element.style.opacity === ""
                ? 1
                : Number.parseFloat(element.style.opacity);

        let texture: BackendTexture;
        let type: VFXElementType;
        let isGif = false;
        if (element instanceof HTMLImageElement) {
            type = "img" as VFXElementType;
            const imageUrl = getImageSourceUrl(element);
            isGif = !!imageUrl.match(/\.gif/i);

            if (isGif) {
                const gif = await GIFData.create(imageUrl, this.#pixelRatio);
                gifFor.set(element, gif);
                texture = this.#backend.createTexture(gif.getCanvas());
            } else {
                const img = await loadImage(imageUrl);
                texture = this.#backend.createTexture(img);
            }
        } else if (element instanceof HTMLVideoElement) {
            texture = this.#backend.createTexture(element);
            type = "video" as VFXElementType;
        } else if (element instanceof HTMLCanvasElement) {
            if (isHicCanvas(element) && initialCapture) {
                texture = this.#backend.createTexture(initialCapture);
                type = "hic" as VFXElementType;
            } else {
                texture = this.#backend.createTexture(element);
                type = "canvas" as VFXElementType;
            }
        } else {
            const canvas = await dom2canvas(
                element,
                originalOpacity,
                undefined,
                this.maxTextureSize,
            );
            texture = this.#backend.createTexture(canvas);
            type = "text" as VFXElementType;
        }

        const [wrapS, wrapT] = parseWrap(opts.wrap);
        texture.wrapS = wrapS;
        texture.wrapT = wrapT;
        // Effects read `ctx.src` as premultiplied, like later stages.
        texture.premultiplyAlpha = true;
        texture.needsUpdate = true;

        const autoCrop = opts.autoCrop ?? true;

        const hiddenOpacity = hiddenOpacityFor(type, opts.overlay);

        // Effect-path specifics.
        const now = this.#time;
        const elem: VFXElement = {
            type,
            element,
            isInViewport: false,
            intersectionState: createIntersectionState(now),
            // Match the (possibly-ceiled) rect so #resize's width/height
            // comparison stays in the same coordinate system.
            width: rect.right - rect.left,
            height: rect.bottom - rect.top,
            passes: [],
            bufferTargets: new Map(),
            startTime: now,
            enterTime: now,
            leaveTime: Number.NEGATIVE_INFINITY,
            release: opts.release ?? Number.POSITIVE_INFINITY,
            isGif,
            isFullScreen,
            overflow,
            intersection: intersectionOpts,
            originalOpacity,
            srcTexture: texture,
            zIndex: opts.zIndex ?? 0,
            backbuffer: undefined,
            autoCrop,
            effectLastRenderTime: now,
        };

        // Resolver-form EffectTexture — closure over `elem.srcTexture`
        // transparently follows text-element re-renders.
        const captureHandle = makeEffectTexture(
            () => elem.srcTexture,
            () => readTextureSourceDim(elem.srcTexture, "w"),
            () => readTextureSourceDim(elem.srcTexture, "h"),
        );

        // Split user uniforms into static + generators.
        const staticUniforms: Record<string, EffectUniformValue> = {};
        const gens: Record<string, () => EffectUniformValue> = {};
        if (opts.uniforms) {
            for (const [k, v] of Object.entries(opts.uniforms)) {
                if (typeof v === "function") {
                    gens[k] = v;
                    staticUniforms[k] = v();
                } else {
                    staticUniforms[k] = v;
                }
            }
        }
        elem.effectUniformGenerators = gens;
        elem.effectStaticUniforms = staticUniforms;

        const vfxProps: EffectVFXProps = {
            autoCrop,
            glslVersion: opts.glslVersion ?? "300 es",
        };
        const chain = new EffectChain(
            this.#backend,
            this.#pixelRatio,
            effects,
            vfxProps,
            captureHandle,
            false,
            this.#programCache,
        );
        try {
            await chain.initAll();
        } catch (err) {
            // Chain has already disposed prior effects + failing host.
            // Release the source texture and restore opacity.
            this.#releaseEffects(effects);
            texture.dispose();
            element.style.setProperty("opacity", originalOpacity.toString());
            throw err;
        }
        elem.chain = chain;

        this.#hitTest(elem, rect, now);
        this.#register(elem, hiddenOpacity);
    }

    /**
     * Normalize shader input to a VFXPass array.
     * Per-pass `glslVersion` wins; otherwise `opts.glslVersion` is inherited.
     */
    async #normalizePasses(opts: VFXProps): Promise<InputPass[]> {
        const inherit = (p: VFXPass): VFXPass =>
            p.glslVersion === undefined && opts.glslVersion !== undefined
                ? { ...p, glslVersion: opts.glslVersion }
                : p;
        if (Array.isArray(opts.shader)) {
            return opts.shader.map(inherit);
        }
        const shader = opts.shader || "uvGradient";
        if (isShaderPreset(shader)) {
            // The element shows as HTML until the preset has loaded.
            return [
                presetPass(
                    await loadPreset(shader, this.#backend.shaderLanguage),
                ),
            ];
        }
        if (this.#isWebGPU) {
            throw new Error(
                "[VFX-JS] On the WebGPU backend, pass WGSL as `shader: [{ wgsl }]` or a preset name. GLSL needs the WebGL backend.",
            );
        }
        return [inherit({ frag: shader })];
    }

    /**
     * Replace the effect chain on an already-registered effect-path
     * element. Effects whose reference is unchanged keep their host /
     * init state; only added/removed effects run init/dispose. Throws
     * when the element is not registered, lives on the shader path, or
     * when a *new* effect (not already in the current chain) is already
     * attached to another element/postEffect on this player.
     */
    async updateElementEffects(
        element: HTMLElement,
        rawEffect: Effect | readonly Effect[],
    ): Promise<void> {
        const e = this.#elements.find((x) => x.element === element);
        if (!e) {
            throw new Error(
                "[VFX-JS] updateElementEffects: element not registered",
            );
        }
        if (!e.chain) {
            throw new Error(
                "[VFX-JS] updateElementEffects: element is on the shader path; effect-only updates are not supported",
            );
        }

        const newEffects: readonly Effect[] = Array.isArray(rawEffect)
            ? [...rawEffect]
            : [rawEffect];

        const oldEffects = e.chain.effects;
        const oldSet = new Set(oldEffects);
        const reallyNew: Effect[] = [];
        for (const eff of newEffects) {
            if (!oldSet.has(eff)) {
                if (this.#registeredEffects.has(eff)) {
                    throw new Error(
                        "[VFX-JS] Effect instance already attached. Construct a new instance per `vfx.add()` / `postEffect`.",
                    );
                }
                reallyNew.push(eff);
            }
        }

        await e.chain.replaceEffects(newEffects);

        const newSet = new Set(newEffects);
        for (const eff of oldEffects) {
            if (!newSet.has(eff)) {
                this.#registeredEffects.delete(eff);
            }
        }
        for (const eff of reallyNew) {
            this.#registeredEffects.add(eff);
        }
    }

    removeElement(element: HTMLElement): void {
        this.#addOrder.delete(element);
        const i = this.#elements.findIndex((e) => e.element === element);
        if (i !== -1) {
            const e = this.#elements.splice(i, 1)[0] as VFXElement;

            if (e.chain) {
                // Effect path: chain disposes its effects + hosts +
                // intermediates. Source texture + opacity are ours.
                this.#releaseEffects(e.chain.effects);
                e.chain.dispose();
            } else {
                for (const rt of e.bufferTargets.values()) {
                    rt.dispose();
                }
                for (const p of e.passes) {
                    p.pass.dispose();
                    p.backbuffer?.dispose();
                }
                e.backbuffer?.dispose();
            }
            e.srcTexture.dispose();

            // Recover the original state
            element.style.setProperty("opacity", e.originalOpacity.toString());
        }
    }

    updateTextElement(element: HTMLElement): Promise<void> {
        const i = this.#elements.findIndex((e) => e.element === element);
        if (i !== -1) {
            return this.#rerenderTextElement(this.#elements[i]);
        }

        // Do nothing if the element is not found
        // This happens when addElement is still processing
        return Promise.resolve();
    }

    /**
     * Re-capture an `<img>` whose `src` changed since `add()`.
     *
     * Image source textures are uploaded once at `add()` time (only
     * video / GIF refresh per frame), so this reloads the current `src`
     * and swaps `e.srcTexture`. No-op for GIFs, which refresh already.
     */
    async updateImageElement(element: HTMLImageElement): Promise<void> {
        const e = this.#elements.find((e) => e.element === element);
        if (e?.type !== "img" || e.isGif) {
            return;
        }

        const img = await loadImage(getImageSourceUrl(element));
        const oldTexture = e.srcTexture;
        const texture = this.#backend.createTexture(img);
        texture.wrapS = oldTexture.wrapS;
        texture.wrapT = oldTexture.wrapT;
        texture.premultiplyAlpha = oldTexture.premultiplyAlpha;
        texture.needsUpdate = true;
        // Effect path reads `e.srcTexture` each frame via a resolver, so
        // the field swap suffices; shader path also needs the src uniform.
        if (!e.chain && e.passes.length > 0) {
            e.passes[0].uniforms["src"].value = texture;
        }
        e.srcTexture = texture;
        oldTexture.dispose();
    }

    updateCanvasElement(element: HTMLCanvasElement): void {
        const e = this.#elements.find((e) => e.element === element);
        if (e) {
            const oldTexture = e.srcTexture;
            const texture = this.#backend.createTexture(element);
            texture.wrapS = oldTexture.wrapS;
            texture.wrapT = oldTexture.wrapT;
            texture.premultiplyAlpha = oldTexture.premultiplyAlpha;
            texture.needsUpdate = true;
            if (!e.chain && e.passes.length > 0) {
                e.passes[0].uniforms["src"].value = texture;
            }
            e.srcTexture = texture;
            oldTexture.dispose();
        }
    }

    updateHICTexture(
        canvas: HTMLCanvasElement,
        offscreen: OffscreenCanvas,
    ): void {
        const e = this.#elements.find((e) => e.element === canvas);
        if (e?.type !== "hic") {
            return;
        }
        if (e.frozen) {
            drawCaptureOnCanvas(canvas, offscreen);
        }

        const oldTexture = e.srcTexture;
        const texture = this.#textureFromCapture(oldTexture, offscreen);
        if (texture !== oldTexture) {
            if (!e.chain && e.passes.length > 0) {
                e.passes[0].uniforms["src"].value = texture;
            }
            e.srcTexture = texture;
        }
    }

    // Re-upload the capture, or replace and dispose the texture when the capture canvas changed.
    #textureFromCapture(
        oldTexture: BackendTexture,
        offscreen: OffscreenCanvas,
    ): BackendTexture {
        if (oldTexture.source === offscreen) {
            oldTexture.needsUpdate = true;
            return oldTexture;
        }
        const texture = this.#backend.createTexture(offscreen);
        texture.wrapS = oldTexture.wrapS;
        texture.wrapT = oldTexture.wrapT;
        texture.premultiplyAlpha = oldTexture.premultiplyAlpha;
        texture.needsUpdate = true;
        oldTexture.dispose();
        return texture;
    }

    /**
     * Capture `source` into a texture without drawing it.
     * Resolves after the first capture is in the texture.
     */
    async addCapture(
        source: HTMLElement,
        opts: VFXCaptureOpts,
        stillZIndex: number,
        onDispose?: () => void,
        signal?: AbortSignal,
    ): Promise<VFXCapture> {
        if (this.#ready) {
            await this.#ready;
        }
        const entry = await createCapture(
            {
                createTexture: (src) => this.#premultipliedTexture(src),
                uploadTexture: (texture) => this.#uploadNow(texture),
                refreshTexture: (old, offscreen) =>
                    this.#textureFromCapture(old, offscreen),
                textureSize: readTextureSourceDim,
                emptyTexture: this.#emptyTexture,
                maxTextureSize: this.maxTextureSize,
                stillZIndex,
            },
            source,
            opts,
            () => {
                this.#captures.delete(entry);
                onDispose?.();
            },
            signal,
        );
        this.#captures.add(entry);
        return entry.capture;
    }

    // Throws when the upload throws (e.g. a cross-origin image without CORS).
    // No gl.getError(): it stalls on the GPU.
    #uploadNow(texture: BackendTexture): void {
        try {
            this.#backend.uploadTexture(texture);
        } catch (err) {
            throw new Error(
                `[VFX-JS] capture() could not upload the source: ${err}`,
            );
        }
    }

    // Effects read `ctx.src` as premultiplied; match it.
    #premultipliedTexture(source: TextureSource): BackendTexture {
        const texture = this.#backend.createTexture(source);
        texture.premultiplyAlpha = true;
        return texture;
    }

    /** Whether `element` is registered with `addElement`. */
    hasElement(element: HTMLElement): boolean {
        return this.#elements.some((e) => e.element === element);
    }

    /** A transparent texture handle, for captures that render nothing. */
    emptyTexture(): EffectTexture {
        return makeEffectTexture(
            () => this.#emptyTexture,
            () => 0,
            () => 0,
        );
    }

    /**
     * A texture that follows the captures of a canvas that is not on screen.
     * `texture` is null until the first capture.
     */
    liveTexture(): LiveTexture {
        const live = createLiveTexture(
            (offscreen) => this.#premultipliedTexture(offscreen),
            (texture, offscreen) =>
                this.#textureFromCapture(texture, offscreen),
            readTextureSourceDim,
        );
        // A capture before the WebGPU device is ready goes in once it is.
        let pending: OffscreenCanvas | null = null;
        return {
            get texture() {
                return live.texture;
            },
            update: (offscreen) => {
                if (this.#backend) {
                    live.update(offscreen);
                    return;
                }
                const first = pending === null;
                pending = offscreen;
                if (first) {
                    this.#ready?.then(() => {
                        if (pending && this.#backend) {
                            live.update(pending);
                        }
                        pending = null;
                    });
                }
            },
            dispose: () => {
                pending = null;
                live.dispose();
            },
        };
    }

    /**
     * Stop rendering the elements inside `root` and show their plain
     * content, including ones added under it later.
     * Returns a function that undoes it.
     */
    freezeInside(root: HTMLElement): () => void {
        return this.#freezes.freezeInside(root, this.#elements);
    }

    /** Whether the element is frozen by `freezeInside`. */
    isFrozen(element: HTMLElement): boolean {
        return this.#elements.some((e) => e.element === element && e.frozen);
    }

    /**
     * Keep rendering the element while it is off screen.
     * Returns a function that undoes it.
     */
    forceRender(element: HTMLElement): () => void {
        const e = this.#elements.find((e) => e.element === element);
        if (!e || e.forceRender) {
            return () => {};
        }
        e.forceRender = true;
        return () => {
            e.forceRender = false;
        };
    }

    get maxTextureSize(): number {
        // WebGPU's default limit, until the device is ready.
        return this.#backend?.maxTextureSize ?? 8192;
    }

    isPlaying(): boolean {
        return this.#playRequest !== undefined;
    }

    play(): void {
        if (!this.isPlaying()) {
            // Resume from "now" so a long pause doesn't advance the clock
            // by the whole stopped duration on the first frame.
            this.#wallPrev = Date.now() / 1000;
            this.#playRequest = requestAnimationFrame(this.#playLoop);
        }
    }

    /** Current virtual animation time, in seconds. */
    get time(): number {
        return this.#time;
    }

    /**
     * Pin the virtual clock to an absolute time (seconds). The next
     * `render` uses it verbatim, so `setTime(t); render()` is exact —
     * useful for scrubbing and deterministic snapshots.
     */
    setTime(time: number): void {
        this.#time = time;
        this.#timeOverridden = true;
    }

    /** Playback rate: `1` = realtime, `0` = paused, negative = rewind. */
    get timeScale(): number {
        return this.#timeScale;
    }

    set timeScale(scale: number) {
        this.#timeScale = scale;
    }

    stop(): void {
        if (this.#playRequest !== undefined) {
            cancelAnimationFrame(this.#playRequest);
            this.#playRequest = undefined;
        }
    }

    render(): void {
        // Advance the virtual clock by the wall time elapsed since the last
        // frame, scaled by timeScale. A pending `setTime` skips the advance
        // for one frame so the pinned value renders exactly.
        const wall = Date.now() / 1000;
        if (this.#timeOverridden) {
            this.#timeOverridden = false;
        } else {
            this.#time += (wall - this.#wallPrev) * this.#timeScale;
        }
        this.#wallPrev = wall;
        const now = this.#time;

        // The WebGPU device is still pending, or failed.
        if (!this.#copyPass) {
            return;
        }

        // This must done every frame because iOS Safari doesn't fire
        // window resize event while the address bar is transforming.
        this.#updateCanvasSize();
        this.#backend.beginFrame();

        // Clear the main canvas.
        this.#backend.clear({ target: null, color: true, depth: false });

        const canvasW = this.#canvasRect.right - this.#canvasRect.left;
        const canvasH = this.#canvasRect.bottom - this.#canvasRect.top;
        const viewportRect = getCanvasRect(0, 0, canvasW, canvasH);
        const pr = this.#pixelRatio;
        const mouseGl = { height: canvasH * pr };

        // Setup post effect render target if needed. Chain-based
        // post-effect is only enabled once its async `init` resolves;
        // until then render directly to canvas (no blank frames).
        const shouldUsePostEffect = this.#shouldUsePostEffect();
        if (shouldUsePostEffect) {
            this.#setupPostEffectTarget(canvasW, canvasH);
            if (this.#postEffectTarget) {
                this.#backend.clear({
                    target: this.#postEffectTarget,
                    color: true,
                    depth: false,
                });
            }
        }

        for (const entry of this.#captures) {
            entry.tick();
        }

        for (const e of this.#elements) {
            if (e.frozen) {
                // Resume without a jump when unfrozen.
                pauseIntersection(e.intersectionState, now);
                continue;
            }
            const domRect = e.element.getBoundingClientRect();
            // text-path texture is captured at ceil dimensions — match the
            // quad so the texture maps 1:1 with no sub-pixel squish.
            const rect =
                e.type === "text" ? toCeiledRect(domRect) : toRect(domRect);
            const hit = this.#hitTest(e, rect, now);

            if (!hit.isVisible) {
                continue;
            }

            if (e.chain) {
                if (this.#renderEffectElement(e, rect, hit, now)) {
                    if (e.pendingOpacity !== undefined) {
                        this.#hide(e, e.pendingOpacity);
                        e.pendingOpacity = undefined;
                    }
                } else {
                    this.#showPlain(e);
                }
                continue;
            }

            if (e.pendingOpacity !== undefined) {
                if (!this.#passesReady(e)) {
                    continue;
                }
                this.#hide(e, e.pendingOpacity);
                e.pendingOpacity = undefined;
            }

            // Update uniforms
            const u = e.passes[0].uniforms;
            u["time"].value = now - e.startTime;
            (u["resolution"].value as Vec2).set(
                (rect.right - rect.left) * this.#pixelRatio,
                (rect.bottom - rect.top) * this.#pixelRatio,
            );
            // The canvas extends padding past the viewport.
            setTopLeft(
                u["mouse"],
                (this.#mouseX + this.#paddingX) * pr,
                (this.#mouseY + this.#paddingY) * pr,
                mouseGl,
            );

            // Update uniform generators
            for (const pass of e.passes) {
                for (const [key, gen] of Object.entries(
                    pass.uniformGenerators,
                )) {
                    pass.uniforms[key].value = gen();
                }
            }

            // Update GIF / video
            gifFor.get(e.element)?.update();
            if (e.type === "video" || e.isGif) {
                (u["src"].value as BackendTexture).needsUpdate = true;
            }

            const glRect = rectToCanvasRect(
                rect,
                this.#paddingX,
                this.#paddingY,
            );
            const glRectWithOverflow = rectToCanvasRect(
                hit.rectWithOverflow,
                this.#paddingX,
                this.#paddingY,
            );

            // Update backbuffer uniform before any pass
            if (e.backbuffer) {
                e.passes[0].uniforms["backbuffer"].value = e.backbuffer.texture;
            }

            // Resize buffer targets if needed (skip passes with custom size)
            {
                const targetRect = e.isFullScreen
                    ? viewportRect
                    : glRectWithOverflow;
                const tw = Math.max(1, targetRect.w * this.#pixelRatio);
                const th = Math.max(1, targetRect.h * this.#pixelRatio);
                const cssW = Math.max(1, targetRect.w);
                const cssH = Math.max(1, targetRect.h);
                for (let i = 0; i < e.passes.length - 1; i++) {
                    const pass = e.passes[i];
                    if (pass.size) {
                        continue; // fixed size, no resize
                    }
                    if (pass.backbuffer) {
                        pass.backbuffer.resize(cssW, cssH);
                    } else {
                        const rt = e.bufferTargets.get(pass.target as string);
                        if (rt && (rt.width !== tw || rt.height !== th)) {
                            rt.setSize(tw, th);
                        }
                    }
                }
            }

            // Track resolved buffer textures for dynamic uniform updates
            const resolvedTargets = new Map<string, BackendTexture>();

            // Pre-register persistent backbuffer textures
            for (const pass of e.passes) {
                if (pass.backbuffer && pass.target) {
                    resolvedTargets.set(pass.target, pass.backbuffer.texture);
                }
            }

            // Render intermediate passes, chaining src between passes
            // Use local inputTexture (like post-effects) to avoid corrupting
            // the shared src uniform across frames.
            let inputTexture: BackendTexture = e.srcTexture;

            for (let i = 0; i < e.passes.length - 1; i++) {
                const pass = e.passes[i];
                const defaultRect = e.isFullScreen
                    ? viewportRect
                    : glRectWithOverflow;

                // Set src from chain (not shared uniform mutation)
                pass.uniforms["src"].value = inputTexture;

                // Update auto-bound buffer uniforms from resolved targets
                for (const [name, tex] of resolvedTargets) {
                    if (pass.uniforms[name]) {
                        pass.uniforms[name].value = tex;
                    }
                }

                // Update dynamic uniforms
                for (const [key, gen] of Object.entries(
                    pass.uniformGenerators,
                )) {
                    if (pass.uniforms[key]) {
                        pass.uniforms[key].value = gen();
                    }
                }

                // Element-space uniforms, like the final pass.
                // offset and mouse are relative to this pass's buffer.
                const bufferRect = pass.size
                    ? getCanvasRect(0, 0, pass.size[0], pass.size[1])
                    : getCanvasRect(0, 0, defaultRect.w, defaultRect.h);
                const passUniforms = getIntermediatePassUniforms(
                    domRect,
                    glRect,
                    defaultRect,
                    pass.size,
                    [this.#mouseX, this.#mouseY],
                    [this.#paddingX, this.#paddingY],
                    this.#pixelRatio,
                );
                (pass.uniforms["resolution"].value as Vec2).set(
                    ...passUniforms.resolution,
                );
                setTopLeft(
                    pass.uniforms["offset"],
                    ...passUniforms.offset,
                    passUniforms.offsetGl,
                );
                setTopLeft(
                    pass.uniforms["mouse"],
                    ...passUniforms.mouse,
                    passUniforms.mouseGl,
                );

                if (pass.backbuffer) {
                    // Persistent pass: render to backbuffer, then swap
                    this.#render(
                        pass.pass,
                        pass.backbuffer.target,
                        bufferRect,
                        pass.uniforms,
                        true,
                    );
                    pass.backbuffer.swap();
                    inputTexture = pass.backbuffer.texture;
                } else {
                    const rt = e.bufferTargets.get(pass.target as string);
                    if (!rt) {
                        continue;
                    }
                    this.#render(
                        pass.pass,
                        rt,
                        bufferRect,
                        pass.uniforms,
                        true,
                    );
                    inputTexture = rt.texture;
                }

                // Update resolved target
                if (pass.target) {
                    resolvedTargets.set(pass.target, inputTexture);
                }
            }

            // Render final pass — restore element-space uniforms
            const finalPass = e.passes[e.passes.length - 1];
            finalPass.uniforms["src"].value = inputTexture;
            (finalPass.uniforms["resolution"].value as Vec2).set(
                domRect.width * this.#pixelRatio,
                domRect.height * this.#pixelRatio,
            );
            this.#setOffset(e, glRect.x, glRect.y, canvasH, glRect.h);
            setTopLeft(
                finalPass.uniforms["mouse"],
                (this.#mouseX + this.#paddingX) * pr,
                (this.#mouseY + this.#paddingY) * pr,
                mouseGl,
            );

            // Update resolved buffer uniforms for final pass
            for (const [name, tex] of resolvedTargets) {
                if (finalPass.uniforms[name]) {
                    finalPass.uniforms[name].value = tex;
                }
            }
            // Update dynamic uniforms for final pass
            for (const [key, gen] of Object.entries(
                finalPass.uniformGenerators,
            )) {
                if (finalPass.uniforms[key]) {
                    finalPass.uniforms[key].value = gen();
                }
            }

            if (e.backbuffer) {
                // Update backbuffer
                finalPass.uniforms["backbuffer"].value = e.backbuffer.texture;

                if (e.isFullScreen) {
                    e.backbuffer.resize(canvasW, canvasH);

                    this.#setOffset(e, glRect.x, glRect.y, canvasH, glRect.h);
                    this.#render(
                        finalPass.pass,
                        e.backbuffer.target,
                        viewportRect,
                        finalPass.uniforms,
                        true,
                    );
                    e.backbuffer.swap();

                    this.#copyPass.setUniforms(
                        e.backbuffer.texture,
                        this.#pixelRatio,
                        viewportRect,
                        canvasH,
                    );
                    this.#render(
                        this.#copyPass.pass,
                        shouldUsePostEffect
                            ? this.#postEffectTarget || null
                            : null,
                        viewportRect,
                        this.#copyPass.uniforms,
                        false,
                    );
                } else {
                    e.backbuffer.resize(
                        glRectWithOverflow.w,
                        glRectWithOverflow.h,
                    );

                    this.#setOffset(
                        e,
                        e.overflow.left,
                        e.overflow.top,
                        glRectWithOverflow.h,
                        glRect.h,
                    );
                    // Mouse in buffer space, like offset.
                    const bufferRect = glRectWithOverflow;
                    setTopLeft(
                        finalPass.uniforms["mouse"],
                        (this.#mouseX + this.#paddingX - bufferRect.x) * pr,
                        (this.#mouseY + this.#paddingY - bufferRect.y) * pr,
                        { height: bufferRect.h * pr },
                    );
                    this.#render(
                        finalPass.pass,
                        e.backbuffer.target,
                        e.backbuffer.getViewport(),
                        finalPass.uniforms,
                        true,
                    );
                    e.backbuffer.swap();

                    this.#copyPass.setUniforms(
                        e.backbuffer.texture,
                        this.#pixelRatio,
                        glRectWithOverflow,
                        canvasH,
                    );
                    this.#render(
                        this.#copyPass.pass,
                        shouldUsePostEffect
                            ? this.#postEffectTarget || null
                            : null,
                        glRectWithOverflow,
                        this.#copyPass.uniforms,
                        false,
                    );
                }
            } else {
                this.#setOffset(e, glRect.x, glRect.y, canvasH, glRect.h);
                this.#render(
                    finalPass.pass,
                    shouldUsePostEffect ? this.#postEffectTarget || null : null,
                    e.isFullScreen ? viewportRect : glRectWithOverflow,
                    finalPass.uniforms,
                    false,
                );
            }
        }

        // Apply post effects
        if (shouldUsePostEffect && this.#postEffectTarget) {
            if (this.#postEffectChain && this.#postEffectChainReady) {
                if (!this.#runPostEffectChain(viewportRect, now)) {
                    // Show the scene without the post effect this frame.
                    this.#copyPass.setUniforms(
                        this.#postEffectTarget.texture,
                        this.#pixelRatio,
                        viewportRect,
                        canvasH,
                    );
                    this.#render(
                        this.#copyPass.pass,
                        null,
                        viewportRect,
                        this.#copyPass.uniforms,
                        false,
                    );
                }
            } else {
                this.#renderPostEffects(viewportRect, now);
            }
        }
        this.#backend.endFrame();
    }

    #playLoop = (): void => {
        if (this.isPlaying()) {
            this.render();
            this.#playRequest = requestAnimationFrame(this.#playLoop);
        }
    };

    /**
     * Effect-path render. Assembles the ChainFrameInput for one visible
     * element and dispatches to its EffectChain.
     *
     * Hit-test is already done by the caller; `hit.isVisible === true`
     * here. Returns true when the chain drew the frame.
     */
    #renderEffectElement(
        e: VFXElement,
        rect: Rect,
        hit: {
            rectWithOverflow: Rect;
            isVisible: boolean;
            intersection: number;
            enterProgress: number;
            leaveProgress: number;
        },
        now: number,
    ): boolean {
        const chain = e.chain;
        if (!chain) {
            return false;
        }

        const pr = this.#pixelRatio;

        // Video / GIF per-frame re-upload (mirror shader path).
        gifFor.get(e.element)?.update();
        if (e.type === "video" || e.isGif) {
            e.srcTexture.needsUpdate = true;
        }

        // Resolve per-frame uniforms: static baseline + generator results.
        const resolvedUniforms: Record<string, EffectUniformValue> = {
            ...(e.effectStaticUniforms ?? {}),
        };
        if (e.effectUniformGenerators) {
            for (const [k, gen] of Object.entries(e.effectUniformGenerators)) {
                resolvedUniforms[k] = gen();
            }
        }

        const canvasW = this.#canvasRect.right - this.#canvasRect.left;
        const canvasH = this.#canvasRect.bottom - this.#canvasRect.top;

        const glRect = rectToCanvasRect(rect, this.#paddingX, this.#paddingY);
        // Mouse coordinates (top-left origin, physical px).
        //   mouse: element-local
        //   mouseViewport: viewport-local
        // `#mouseX/Y` are viewport-local logical px; adding padding maps
        // into canvas-local coords, subtracting glRect.x/y maps into
        // element-local coords.
        const relMouseX = this.#mouseX + this.#paddingX - glRect.x;
        const relMouseY = this.#mouseY + this.#paddingY - glRect.y;

        const elementInnerW = rect.right - rect.left;
        const elementInnerH = rect.bottom - rect.top;

        const prevT = e.effectLastRenderTime ?? now;
        const deltaTime = now - prevT;
        e.effectLastRenderTime = now;

        const shouldUsePostEffect = this.#shouldUsePostEffect();
        const finalTarget =
            shouldUsePostEffect && this.#postEffectTarget
                ? makeEffectRenderTargetFromFb(this.#postEffectTarget)
                : null;

        return chain.run({
            time: now - e.startTime,
            deltaTime,
            mouse: [relMouseX * pr, relMouseY * pr],
            mouseViewport: [this.#mouseX * pr, this.#mouseY * pr],
            intersection: hit.intersection,
            enterTime: clampTime(now - e.enterTime),
            leaveTime: clampTime(now - e.leaveTime),
            enterProgress: hit.enterProgress,
            leaveProgress: hit.leaveProgress,
            resolvedUniforms,
            canvasSize: [canvasW, canvasH],
            canvasBufferSize: [canvasW * pr, canvasH * pr],
            elementSize: [elementInnerW, elementInnerH],
            elementBufferSize: [elementInnerW * pr, elementInnerH * pr],
            elementRectOnCanvasPx: {
                x: glRect.x * pr,
                y: glRect.y * pr,
                w: glRect.w * pr,
                h: glRect.h * pr,
            },
            finalTarget,
            isVisible: hit.isVisible,
        });
    }

    #shouldUsePostEffect(): boolean {
        return (
            (this.#postEffectEntries.length > 0 && this.#postEffectsReady()) ||
            (this.#postEffectChain !== null &&
                this.#postEffectChainReady &&
                this.#postEffectChain.declaredReady())
        );
    }

    /**
     * Throws if any of the given Effect instances is already attached to
     * another element/postEffect on this player. Effects own per-host
     * GPU resources and dims, so reuse silently corrupts state.
     * Successful assertions register the instances; callers must release
     * via #releaseEffects on dispose.
     */
    #assertEffectsNotReused(effects: readonly Effect[]): void {
        for (const e of effects) {
            if (this.#registeredEffects.has(e)) {
                throw new Error(
                    "[VFX-JS] Effect instance already attached. Construct a new instance per `vfx.add()` / `postEffect`.",
                );
            }
        }
        for (const e of effects) {
            this.#registeredEffects.add(e);
        }
    }

    #releaseEffects(effects: readonly Effect[]): void {
        for (const e of effects) {
            this.#registeredEffects.delete(e);
        }
    }

    #chainMarginCss(chain: EffectChain): Margin {
        const padBuffer = chain.hitTestPadBuffer;
        const pr = this.#pixelRatio;
        return createMargin({
            top: padBuffer.top / pr,
            right: padBuffer.right / pr,
            bottom: padBuffer.bottom / pr,
            left: padBuffer.left / pr,
        });
    }

    /**
     * Check element intersection with the viewport.
     */
    #hitTest(
        e: VFXElement,
        rect: Rect,
        now: number,
    ): {
        rectWithOverflow: Rect;
        isVisible: boolean;
        intersection: number;
        enterProgress: number;
        leaveProgress: number;
    } {
        // Effect path uses chain's max dst pad (device px → CSS
        // for growRect) instead of `e.overflow`, which is shader-only.
        // Lags the actual chain pad by one frame on entry; acceptable.
        const visibilityMargin = e.chain
            ? this.#chainMarginCss(e.chain)
            : e.overflow;
        const rectWithOverflow = growRect(rect, visibilityMargin);

        const isInViewport =
            e.isFullScreen ||
            isRectInViewport(this.#viewport, rectWithOverflow);

        const viewportWithMargin = growRect(
            this.#viewport,
            e.intersection.rootMargin,
        );
        const intersection = getIntersection(viewportWithMargin, rect);
        updateIntersection(
            e,
            intersection,
            isRectInViewport(viewportWithMargin, rect),
            now,
        );
        const { enterProgress, leaveProgress } = e.intersectionState;

        e.isInViewport = isInViewport;

        // Quit if the element has left and the transition has ended
        const isVisible =
            (isInViewport && now - e.leaveTime <= e.release) ||
            (e.forceRender === true &&
                rect.right > rect.left &&
                rect.bottom > rect.top);

        if (isVisible && !e.chain && e.passes.length > 0) {
            setIntersectionUniforms(e.passes[0].uniforms, e, intersection, now);
        }

        return {
            isVisible,
            intersection,
            rectWithOverflow,
            enterProgress,
            leaveProgress,
        };
    }

    #render(
        pass: Pass,
        target: BackendRenderTarget | null,
        rect: CanvasRect,
        uniforms: Uniforms,
        clearTarget: boolean,
    ) {
        // Clear intermediate targets, but never touch the post-effect target
        // here (it's cleared once per frame at the top of `render`).
        if (
            clearTarget &&
            target !== null &&
            target !== this.#postEffectTarget
        ) {
            this.#backend.clear({ target, color: true, depth: false });
        }

        const pr = this.#pixelRatio;

        // Viewport uniform uses un-clipped rect for shader uv calculation.
        const vp = uniforms["viewport"];
        if (vp && vp.value instanceof Vec4) {
            vp.value.set(rect.x * pr, rect.y * pr, rect.w * pr, rect.h * pr);
            // Other targets are drawn whole, from y = 0.
            const space =
                target === null || target === this.#postEffectTarget
                    ? this.#canvasSize[1]
                    : rect.h;
            vp.glFlip = { height: space * pr };
        }

        // Clip the draw to the target.
        const targetCssW = target ? target.width / pr : this.#canvasSize[0];
        const targetCssH = target ? target.height / pr : this.#canvasSize[1];
        const cx1 = Math.max(0, rect.x);
        const cy1 = Math.max(0, rect.y);
        const cx2 = Math.min(targetCssW, rect.x + rect.w);
        const cy2 = Math.min(targetCssH, rect.y + rect.h);
        const cw = cx2 - cx1;
        const ch = cy2 - cy1;
        if (cw <= 0 || ch <= 0) {
            return;
        }
        // Round from the bottom edge, as WebGL always has, so a WebGL draw
        // covers the same pixel rows after the backend flips it.
        const targetPxH = target ? target.height : this.#canvas.height;
        anchorToTarget(pass.uniforms, targetPxH);
        setOffsetHeight(pass.uniforms);
        const h = Math.round(ch * pr);
        const bottom = Math.round((targetCssH - cy2) * pr);

        try {
            this.#backend.draw({
                program: pass.program,
                uniforms: pass.uniforms,
                target,
                viewport: {
                    x: Math.round(cx1 * pr),
                    y: targetPxH - bottom - h,
                    w: Math.round(cw * pr),
                    h,
                },
                blend: pass.blend,
            });
        } catch (e) {
            console.error(e);
        }
    }

    /**
     * Set uniforms["offset"] of the given element: the top-left corner of
     * its `size`-tall rect, in CSS px from the top-left of a target
     * `height` tall.
     */
    #setOffset(
        e: VFXElement,
        x: number,
        y: number,
        height: number,
        size: number,
    ) {
        const pr = this.#pixelRatio;
        setTopLeft(e.passes[0].uniforms["offset"], x * pr, y * pr, {
            height: height * pr,
            size: size * pr,
        });
    }

    #initPostEffects(
        postEffects: (VFXPostEffect | VFXPass)[],
        presets: ReadonlyMap<string, PresetShader>,
    ) {
        // Effect-path post-effect: a single-slot VFXPostEffect whose
        // `effect` field is set. See plan.md task 4-4.
        const pe =
            postEffects.length === 1 && !isPass(postEffects[0])
                ? (postEffects[0] as VFXPostEffect)
                : null;
        if (pe && pe.effect !== undefined) {
            this.#initPostEffectChain(pe, pe.effect);
            return;
        }

        const shaderSources: string[] = [];

        // First pass: assign auto target names for intermediate VFXPass items
        const passItems: VFXPass[] = [];
        for (const pe of postEffects) {
            if (isPass(pe)) {
                passItems.push(pe);
            }
        }
        for (let i = 0; i < passItems.length - 1; i++) {
            if (!passItems[i].target) {
                passItems[i] = { ...passItems[i], target: `pass${i}` };
            }
        }

        for (const pe of postEffects) {
            let frag: string;
            let pass: PostEffectPass;
            let target: string | undefined;

            if (isPass(pe)) {
                frag = passCode(pe, this.#backend.shaderLanguage);
                pass = new PostEffectPass(
                    this.#backend,
                    frag,
                    pe.uniforms,
                    pe.persistent ?? false,
                    pe.float ?? false,
                    pe.size,
                    pe.target !== undefined,
                    pe.glslVersion,
                );
                target = pe.target;
            } else {
                if (pe.shader === undefined) {
                    throw new Error(
                        "[VFX-JS] A post effect needs `shader`, or `effect` as the only post effect.",
                    );
                }
                const preset = presets.get(pe.shader);
                if (!preset && this.#isWebGPU) {
                    throw new Error(
                        "[VFX-JS] On the WebGPU backend, pass the post effect as a preset name or `VFXPass[]` with `wgsl`. GLSL needs the WebGL backend.",
                    );
                }
                const p = preset ? presetPass(preset) : { frag: pe.shader };
                frag = passCode(p, this.#backend.shaderLanguage);
                pass = new PostEffectPass(
                    this.#backend,
                    frag,
                    pe.uniforms,
                    pe.persistent ?? false,
                    pe.float ?? false,
                    undefined,
                    false,
                    preset ? undefined : pe.glslVersion,
                    p.generatedFrom,
                );
                if (pe.persistent) {
                    pass.registerBufferUniform("backbuffer");
                }
                target = undefined;
            }

            shaderSources.push(frag);

            const generators: { [name: string]: () => VFXUniformValue } = {};
            if (pe.uniforms) {
                for (const [key, value] of Object.entries(pe.uniforms)) {
                    if (typeof value === "function") {
                        generators[key] = value;
                    }
                }
            }

            this.#postEffectEntries.push({ pass, target, generators });
        }

        for (const p of passItems) {
            if (p.target) {
                this.#postEffectBufferTargets.set(p.target, undefined);
            }
        }

        // Auto-bind named buffer targets referenced in shaders
        const allTargetNames = this.#postEffectEntries
            .map((e) => e.target)
            .filter((n): n is string => n !== undefined);
        for (let i = 0; i < this.#postEffectEntries.length; i++) {
            for (const name of allTargetNames) {
                if (
                    declaresTexture(
                        shaderSources[i],
                        name,
                        this.#backend.shaderLanguage,
                    )
                ) {
                    this.#postEffectEntries[i].pass.registerBufferUniform(name);
                }
            }
        }
    }

    /**
     * Build the Effect-path post-effect chain (single slot). See plan.md
     * task 4-4. Init is kicked off synchronously but its Promise is
     * fire-and-forget: until it resolves, `shouldUsePostEffect` remains
     * false and the scene renders directly to canvas (no blank frame).
     */
    #initPostEffectChain(
        pe: VFXPostEffect,
        rawEffect: Effect | readonly Effect[],
    ): void {
        if (pe.shader !== undefined) {
            console.warn(
                "[VFX-JS] Both `shader` and `effect` specified on post-effect; `effect` takes precedence.",
            );
        }
        const effects: readonly Effect[] = Array.isArray(rawEffect)
            ? [...rawEffect]
            : [rawEffect];
        this.#assertEffectsNotReused(effects);

        // Capture resolver: always the current #postEffectTarget texture
        // (regenerated on viewport resize via #setupPostEffectTarget).
        const captureHandle = makeEffectTexture(
            () => {
                const target = this.#postEffectTarget;
                if (!target) {
                    throw new Error(
                        "[VFX-JS] post-effect chain active without target",
                    );
                }
                return target.texture;
            },
            () => this.#postEffectTarget?.width ?? 0,
            () => this.#postEffectTarget?.height ?? 0,
        );
        const vfxProps: EffectVFXProps = {
            autoCrop: true,
            glslVersion: pe.glslVersion ?? "300 es",
        };
        const chain = new EffectChain(
            this.#backend,
            this.#pixelRatio,
            effects,
            vfxProps,
            captureHandle,
            true,
            this.#programCache,
        );

        if (pe.uniforms) {
            for (const [k, v] of Object.entries(pe.uniforms)) {
                if (typeof v === "function") {
                    this.#postEffectChainGenerators[k] = v;
                    this.#postEffectChainStaticUniforms[k] = v();
                } else {
                    this.#postEffectChainStaticUniforms[k] = v;
                }
            }
        }

        this.#postEffectChain = chain;
        this.#postEffectChainLastTime = this.#time;

        chain
            .initAll()
            .then(() => {
                // Guard against destroy() between init kickoff and
                // resolution.
                if (this.#postEffectChain === chain) {
                    this.#postEffectChainReady = true;
                }
            })
            .catch((err) => {
                console.error(
                    "[VFX-JS] Post-effect init failed; post-effect disabled:",
                    err,
                );
                if (this.#postEffectChain === chain) {
                    this.#releaseEffects(this.#postEffectChain.effects);
                    this.#postEffectChain.dispose();
                    this.#postEffectChain = null;
                    this.#postEffectChainReady = false;
                }
            });
    }

    /** Returns true when the chain drew the frame. */
    #runPostEffectChain(viewportRect: CanvasRect, now: number): boolean {
        const chain = this.#postEffectChain;
        if (!chain) {
            return false;
        }

        const pr = this.#pixelRatio;
        const resolvedUniforms: Record<string, EffectUniformValue> = {
            ...this.#postEffectChainStaticUniforms,
        };
        for (const [k, gen] of Object.entries(
            this.#postEffectChainGenerators,
        )) {
            resolvedUniforms[k] = gen();
        }

        const canvasW = this.#canvasRect.right - this.#canvasRect.left;
        const canvasH = this.#canvasRect.bottom - this.#canvasRect.top;
        const prev = this.#postEffectChainLastTime;
        const deltaTime = now - prev;
        this.#postEffectChainLastTime = now;

        // For post-effects `element*` mirrors `canvas*`; overflow is 0.
        const canvasSize: [number, number] = [canvasW, canvasH];
        const canvasBufferSize: [number, number] = [canvasW * pr, canvasH * pr];

        const canvasOnCanvas = {
            x: viewportRect.x * pr,
            y: viewportRect.y * pr,
            w: viewportRect.w * pr,
            h: viewportRect.h * pr,
        };

        return chain.run({
            time: now,
            deltaTime,
            mouse: [this.#mouseX * pr, this.#mouseY * pr],
            mouseViewport: [this.#mouseX * pr, this.#mouseY * pr],
            intersection: 1,
            enterTime: 0,
            leaveTime: 0,
            enterProgress: 1,
            leaveProgress: 0,
            resolvedUniforms,
            canvasSize,
            canvasBufferSize,
            elementSize: canvasSize,
            elementBufferSize: canvasBufferSize,
            elementRectOnCanvasPx: canvasOnCanvas,
            finalTarget: null,
            isVisible: true,
        });
    }

    #renderPostEffects(viewportRect: CanvasRect, now: number) {
        if (!this.#postEffectTarget) {
            return;
        }

        let inputTexture: BackendTexture = this.#postEffectTarget.texture;

        const resolvedTargets = new Map<string, BackendTexture>();

        // Pre-register persistent backbuffer textures so that earlier passes
        // can read from later passes' previous-frame output.
        for (const { pass, target } of this.#postEffectEntries) {
            if (target && pass.backbuffer) {
                resolvedTargets.set(target, pass.backbuffer.texture);
            }
        }

        for (let i = 0; i < this.#postEffectEntries.length; i++) {
            const {
                pass,
                target: targetName,
                generators,
            } = this.#postEffectEntries[i];
            const isLastPass = i === this.#postEffectEntries.length - 1;

            const mouseX = this.#mouseX + this.#paddingX;
            const mouseY = this.#mouseY + this.#paddingY;

            const targetDims = pass.size;
            if (targetDims) {
                const [tw, th] = targetDims;
                pass.uniforms.src.value = inputTexture;
                (pass.uniforms.resolution.value as Vec2).set(tw, th);
                setTopLeft(pass.uniforms.offset, 0, 0, {
                    height: th,
                    size: th,
                });
                pass.uniforms.time.value = now;
                setTopLeft(
                    pass.uniforms.mouse,
                    (mouseX / viewportRect.w) * tw,
                    (mouseY / viewportRect.h) * th,
                    { height: th },
                );
            } else {
                pass.setUniforms(
                    inputTexture,
                    this.#pixelRatio,
                    viewportRect,
                    now,
                    mouseX,
                    mouseY,
                );
            }
            pass.uniforms.passIndex.value = i;
            pass.updateCustomUniforms(generators);

            // Update auto-bound buffer uniforms from previously resolved targets
            for (const [name, tex] of resolvedTargets) {
                const u: Uniform | undefined = pass.uniforms[name];
                if (u) {
                    u.value = tex;
                }
            }

            if (isLastPass) {
                if (pass.backbuffer) {
                    if (pass.uniforms.backbuffer) {
                        pass.uniforms.backbuffer.value =
                            pass.backbuffer.texture;
                    }

                    this.#render(
                        pass.pass,
                        pass.backbuffer.target,
                        viewportRect,
                        pass.uniforms,
                        true,
                    );
                    pass.backbuffer.swap();

                    this.#copyPass.setUniforms(
                        pass.backbuffer.texture,
                        this.#pixelRatio,
                        viewportRect,
                        viewportRect.h,
                    );
                    this.#render(
                        this.#copyPass.pass,
                        null,
                        viewportRect,
                        this.#copyPass.uniforms,
                        false,
                    );
                } else {
                    this.#render(
                        pass.pass,
                        null,
                        viewportRect,
                        pass.uniforms,
                        false,
                    );
                }
            } else if (pass.backbuffer) {
                if (pass.uniforms.backbuffer) {
                    pass.uniforms.backbuffer.value = pass.backbuffer.texture;
                }

                const bbRect = targetDims
                    ? getCanvasRect(
                          0,
                          0,
                          targetDims[0] / this.#pixelRatio,
                          targetDims[1] / this.#pixelRatio,
                      )
                    : viewportRect;

                this.#render(
                    pass.pass,
                    pass.backbuffer.target,
                    bbRect,
                    pass.uniforms,
                    true,
                );
                pass.backbuffer.swap();

                inputTexture = pass.backbuffer.texture;

                if (targetName) {
                    resolvedTargets.set(targetName, pass.backbuffer.texture);
                }
            } else {
                const bufferName = targetName ?? `postEffect${i}`;
                let rt = this.#postEffectBufferTargets.get(bufferName);

                const rtW = targetDims
                    ? targetDims[0]
                    : viewportRect.w * this.#pixelRatio;
                const rtH = targetDims
                    ? targetDims[1]
                    : viewportRect.h * this.#pixelRatio;

                if (!rt || rt.width !== rtW || rt.height !== rtH) {
                    rt?.dispose();
                    rt = createRenderTarget(this.#backend, rtW, rtH, {
                        float: pass.float,
                    });
                    this.#postEffectBufferTargets.set(bufferName, rt);
                }

                const renderRect = targetDims
                    ? getCanvasRect(
                          0,
                          0,
                          targetDims[0] / this.#pixelRatio,
                          targetDims[1] / this.#pixelRatio,
                      )
                    : viewportRect;

                this.#render(pass.pass, rt, renderRect, pass.uniforms, true);

                inputTexture = rt.texture;

                if (targetName) {
                    resolvedTargets.set(targetName, rt.texture);
                }
            }
        }
    }

    #setupPostEffectTarget(width: number, height: number) {
        const targetWidth = width * this.#pixelRatio;
        const targetHeight = height * this.#pixelRatio;

        if (
            !this.#postEffectTarget ||
            this.#postEffectTarget.width !== targetWidth ||
            this.#postEffectTarget.height !== targetHeight
        ) {
            this.#postEffectTarget?.dispose();
            this.#postEffectTarget = this.#backend.createRenderTarget(
                targetWidth,
                targetHeight,
                { format: "canvas" },
            );
        }

        // Initialize/resize post effect backbuffers
        for (const { pass } of this.#postEffectEntries) {
            if (pass.persistent && !pass.backbuffer) {
                pass.initializeBackbuffer(
                    this.#backend,
                    width,
                    height,
                    this.#pixelRatio,
                );
            } else if (pass.backbuffer) {
                pass.resizeBackbuffer(width, height);
            }
        }
    }
}

/**
 * Returns if the given rects intersect.
 * It returns true when the rects are adjacent (= intersection ratio is 0).
 */
export function isRectInViewport(viewport: Rect, rect: Rect): boolean {
    return (
        rect.left <= viewport.right &&
        rect.right >= viewport.left &&
        rect.top <= viewport.bottom &&
        rect.bottom >= viewport.top
    );
}

export function parseOverflowOpts(
    overflow: VFXProps["overflow"],
): [isFullScreen: boolean, Margin] {
    if (overflow === true) {
        return [true, MARGIN_ZERO];
    }
    if (overflow === undefined) {
        return [false, MARGIN_ZERO];
    }
    return [false, createMargin(overflow)];
}

/**
 * Uniforms for an intermediate pass of a multipass chain.
 * `resolution` and `offset` give the element rect inside the pass buffer.
 * Passes with a fixed `size` use the whole buffer.
 * @internal
 */
export function getIntermediatePassUniforms(
    elementSize: { width: number; height: number },
    rect: CanvasRect,
    bufferRect: CanvasRect,
    passSize: readonly [number, number] | undefined,
    mouse: readonly [number, number],
    padding: readonly [number, number],
    pixelRatio: number,
): {
    resolution: [number, number];
    offset: [number, number];
    mouse: [number, number];
    offsetGl: GlFlip;
    mouseGl: GlFlip;
} {
    // Mouse in canvas coords, relative to the buffer origin
    const mouseX = mouse[0] + padding[0] - bufferRect.x;
    const mouseY = mouse[1] + padding[1] - bufferRect.y;

    if (passSize) {
        return {
            resolution: [passSize[0], passSize[1]],
            offset: [0, 0],
            mouse: [
                (mouseX / bufferRect.w) * passSize[0],
                (mouseY / bufferRect.h) * passSize[1],
            ],
            offsetGl: { height: passSize[1], size: passSize[1] },
            mouseGl: { height: passSize[1] },
        };
    }

    return {
        resolution: [
            elementSize.width * pixelRatio,
            elementSize.height * pixelRatio,
        ],
        offset: [
            (rect.x - bufferRect.x) * pixelRatio,
            (rect.y - bufferRect.y) * pixelRatio,
        ],
        mouse: [mouseX * pixelRatio, mouseY * pixelRatio],
        offsetGl: {
            height: bufferRect.h * pixelRatio,
            size: rect.h * pixelRatio,
        },
        mouseGl: { height: bufferRect.h * pixelRatio },
    };
}

/**
 * Measure top-left uniforms from the target's top pixel row.
 * Values are set in layout px (CSS x pixelRatio), but a target's pixel
 * height is floored, and GL anchors the layout at the bottom row. The
 * shift keeps GLSL's bottom-left value and gives WGSL its mirror image.
 */
function anchorToTarget(uniforms: Uniforms, targetHeight: number): void {
    for (const u of Object.values(uniforms)) {
        const flip = u.glFlip;
        if (!flip || flip.height === targetHeight) {
            continue;
        }
        const shift = targetHeight - flip.height;
        if (u.value instanceof Vec2) {
            u.value.y += shift;
        } else if (u.value instanceof Vec4) {
            u.value.y += shift;
        } else {
            continue;
        }
        u.glFlip = { ...flip, height: targetHeight };
    }
}

/**
 * Height of the rect whose top-left corner is `offset`, as GLSL measures its
 * bottom edge. Text elements have it ceiled while `resolution` is not, so
 * presets read it to put their bottom-up uv where the GLSL put it.
 */
function setOffsetHeight(uniforms: Uniforms): void {
    const size = uniforms["offset"]?.glFlip?.size;
    if (size === undefined) {
        return;
    }
    const u = uniforms["vfxOffsetHeight"];
    if (u) {
        u.value = size;
    } else {
        uniforms["vfxOffsetHeight"] = { value: size };
    }
}

/** Set a top-left Vec2 uniform, and how GLSL gets it bottom-left. */
function setTopLeft(u: Uniform, x: number, y: number, gl: GlFlip): void {
    (u.value as Vec2).set(x, y);
    u.glFlip = gl;
}

/**
 * Update in/out, the legacy `enterTime` / `leaveTime`, and the transition state.
 * @internal
 */
export function updateIntersection(
    e: Pick<
        VFXElement,
        | "intersectionState"
        | "intersection"
        | "isFullScreen"
        | "enterTime"
        | "leaveTime"
    >,
    ratio: number,
    touching: boolean,
    now: number,
): void {
    const state = e.intersectionState;
    const wasIn = state.isIn;
    const isIn =
        e.isFullScreen ||
        nextIsIn(
            state,
            ratio,
            touching,
            e.intersection.threshold,
            e.intersection.leaveThreshold,
        );

    if (!wasIn && isIn) {
        e.enterTime = now;
        e.leaveTime = Number.POSITIVE_INFINITY;
    }
    if (wasIn && !isIn) {
        e.leaveTime = now;
    }

    stepIntersection(state, isIn, now, e.intersection.duration);
}

/**
 * Write the intersection uniforms of a shader-path element.
 * @internal
 */
export function setIntersectionUniforms(
    uniforms: Uniforms,
    e: Pick<VFXElement, "intersectionState" | "enterTime" | "leaveTime">,
    intersection: number,
    now: number,
): void {
    uniforms["intersection"].value = intersection;
    uniforms["enterTime"].value = clampTime(now - e.enterTime);
    uniforms["leaveTime"].value = clampTime(now - e.leaveTime);
    uniforms["enterProgress"].value = e.intersectionState.enterProgress;
    uniforms["leaveProgress"].value = e.intersectionState.leaveProgress;
}

export function parseIntersectionOpts(
    intersectionOpts: VFXProps["intersection"],
): VFXElementIntersection {
    const threshold = intersectionOpts?.threshold ?? 0;
    const rootMargin = createMargin(intersectionOpts?.rootMargin ?? 0);

    const leaveThreshold = intersectionOpts?.leaveThreshold ?? threshold;

    let duration = intersectionOpts?.duration ?? 1;
    if (!(Number.isFinite(duration) && duration > 0)) {
        if (!hasWarnedDuration) {
            hasWarnedDuration = true;
            console.warn(
                `[VFX-JS] \`intersection.duration\` must be a finite number above 0, got ${duration}. Using 1 instead.`,
            );
        }
        duration = 1;
    }

    return {
        threshold,
        leaveThreshold,
        rootMargin,
        duration,
    };
}

/**
 * Inspect a Texture's source and return its native width/height.
 * Used by `ctx.src` for effect-path elements. Returns 0 if the source
 * is not yet ready (e.g. HTMLImageElement pre-load).
 */
function readTextureSourceDim(tex: BackendTexture, axis: "w" | "h"): number {
    const src = tex.source;
    if (!src) {
        return 0;
    }
    if (
        typeof HTMLImageElement !== "undefined" &&
        src instanceof HTMLImageElement
    ) {
        return axis === "w" ? src.naturalWidth : src.naturalHeight;
    }
    if (
        typeof HTMLVideoElement !== "undefined" &&
        src instanceof HTMLVideoElement
    ) {
        return axis === "w" ? src.videoWidth : src.videoHeight;
    }
    const wc = src as { width: number; height: number };
    return axis === "w" ? wc.width : wc.height;
}

function parseWrapSingle(wrapOpt: VFXWrap): TextureWrap {
    if (wrapOpt === "repeat") {
        return "repeat";
    }
    if (wrapOpt === "mirror") {
        return "mirror";
    }
    return "clamp";
}

function parseWrap(
    wrapOpt: VFXWrap | [VFXWrap, VFXWrap] | undefined,
): [TextureWrap, TextureWrap] {
    if (!wrapOpt) {
        return ["clamp", "clamp"];
    }

    if (Array.isArray(wrapOpt)) {
        return [parseWrapSingle(wrapOpt[0]), parseWrapSingle(wrapOpt[1])];
    }
    const w = parseWrapSingle(wrapOpt);
    return [w, w];
}

function clamp(x: number, xmin: number, xmax: number): number {
    return Math.max(xmin, Math.min(xmax, x));
}

// Infinity in uniforms is undefined in GLSL ES, so keep time finite.
const MAX_UNIFORM_TIME = 1e6;

function clampTime(t: number): number {
    return clamp(t, -MAX_UNIFORM_TIME, MAX_UNIFORM_TIME);
}

/**
 * Whether `element` goes through the text path (i.e. `dom2canvas`). These
 * elements have their texture captured at ceiled CSS-pixel dimensions, so
 * their on-screen rect must use {@link toCeiledRect} as well.
 * @internal
 */
function isTextPathElement(element: HTMLElement): boolean {
    return !(
        element instanceof HTMLImageElement ||
        element instanceof HTMLVideoElement ||
        element instanceof HTMLCanvasElement
    );
}

/** A pass; `generatedFrom` marks `frag` as GLSL the build made from that WGSL. */
type InputPass = VFXPass & { generatedFrom?: string };

function presetPass(preset: PresetShader): InputPass {
    return preset.glsl === undefined
        ? { wgsl: preset.wgsl }
        : { wgsl: preset.wgsl, frag: preset.glsl, generatedFrom: preset.wgsl };
}

/** The pass's fragment code in the backend's shading language. */
function passCode(p: VFXPass, language: ShaderLanguage): string {
    const code = language === "wgsl" ? p.wgsl : p.frag;
    if (code === undefined) {
        throw new Error(
            language === "wgsl"
                ? "[VFX-JS] The WebGPU backend needs `wgsl` on every pass."
                : "[VFX-JS] The WebGL backend needs `frag` on every pass.",
        );
    }
    return code;
}

/** Whether the shader declares a texture named `name`. */
function declaresTexture(
    code: string,
    name: string,
    language: ShaderLanguage,
): boolean {
    const re =
        language === "wgsl"
            ? new RegExp(`var\\s+${name}\\s*:\\s*texture_2d\\b`)
            : new RegExp(`uniform\\s+sampler2D\\s+${name}\\b`);
    return re.test(code);
}
