import type { Backend, BackendRenderTarget } from "./backend.js";
import {
    EffectHost,
    makeEffectRenderTargetFromFb,
    makeEffectTexture,
} from "./effect-host.js";
import type { ProgramCache } from "./program-cache.js";
import {
    createMargin,
    type ElementRect,
    type Margin,
    rectInRect,
} from "./rect.js";
import type {
    Effect,
    EffectDims,
    EffectRenderTarget,
    EffectTexture,
    EffectUniformValue,
    EffectVFXProps,
} from "./types.js";

/** @internal */
export type ChainFrameInput = {
    time: number;
    deltaTime: number;
    mouse: [number, number];
    mouseViewport: [number, number];
    intersection: number;
    enterTime: number;
    leaveTime: number;
    enterProgress: number;
    leaveProgress: number;
    resolvedUniforms: Record<string, EffectUniformValue>;

    /** Canvas size (= viewport-inner + scrollPadding on each side), CSS px. */
    canvasSize: readonly [number, number];

    /** Canvas size, device px. */
    canvasBufferSize: readonly [number, number];

    /** Element rect (inner, no overflow), CSS px. Mirrors canvas for post effects. */
    elementSize: readonly [number, number];

    /** Element rect (inner, no overflow), device px. Mirrors canvas for post effects. */
    elementBufferSize: readonly [number, number];

    /**
     * Element's content rect on canvas, top-left origin, device px.
     * Used to position the final-stage draw viewport (canvas-space) and
     * to derive `dims.canvasRect` in element-local coords (the canvas
     * itself is `(0, 0, canvasBufferSize)` in canvas coords).
     */
    elementRectOnCanvasPx: { x: number; y: number; w: number; h: number };

    /**
     * Destination for the last rendering stage. `null` draws to the
     * canvas; otherwise the handle's underlying FBO is used (e.g. when
     * a post-effect chain reads this chain's output as its input).
     */
    finalTarget: EffectRenderTarget | null;

    isVisible: boolean;
};

/** @internal */
type StageLayout = {
    /** Stage's rect in element-local device px (top-left). */
    dstRect: ElementRect;

    /** Dst buffer size (device px): cached for FBO sizing. */
    dstBufferSize: [number, number];

    /** Content sub-rect within dst buffer UV (xy = origin, zw = size). */
    contentRectUv: [number, number, number, number];

    /**
     * Device-px viewport on the canvas / final FBO for this stage's
     * draw. Only meaningful for the last rendering stage; intermediate
     * stages use `(0, 0, dstBufferSize[0], dstBufferSize[1])`.
     */
    outputViewport: { x: number; y: number; w: number; h: number };
};

/** @internal */
type IntermediateEntry = {
    fb: BackendRenderTarget;

    /** Write handle (passed as `ctx.target`). */
    rtHandle: EffectRenderTarget;

    /** Read handle (passed as `ctx.src` to the next stage). */
    texHandle: EffectTexture;
    bufferSize: [number, number];
};

/**
 * Pipeline orchestrator for a single element's Effect chain.
 *
 * Rect model:
 * - Each rendering stage declares its own `dstRect` in element-local
 *   device px (top-left). Stage 0's `srcRect` is `contentRect`
 *   (= `[0, 0, elementBufferSize[0], elementBufferSize[1]]`); stage k's `srcRect`
 *   = stage k-1's `dstRect`.
 * - Each effect's `outputRect(dims)` returns the dst rect, or `undefined`
 *   to inherit `srcRect` (no growth). Stages are independent — no
 *   accumulation, no monotonic clamp.
 * - `dims.canvasRect` is the canvas rect in element-local px (= viewport
 *   + scrollPadding from element top-left). Use it directly for
 *   "reach canvas edges" effects.
 * - The last rendering effect's `outputRect` is honored too, but no
 *   intermediate buffer is allocated — the dst remains the fixed final
 *   target, and `dstRect` only positions / sizes the canvas-space draw
 *   viewport (the host still receives `outputBufferW/H = dstRect[2..3]`
 *   so internal RTs auto-size to include the rect).
 * - `srcRectUv` / `contentRectUv` are derived per stage from the rect map
 *   (`rectInRect(content, dst)` and `rectInRect(srcRect, dst)`) and
 *   uploaded as uniforms so the default vertex shader can emit `uvSrc`
 *   (src-sampling UV) and `uvContent` (dst-space 0..1 over element).
 *
 * Error handling:
 * - `init` throws → reverse-dispose prior effects, bubble rejection.
 * - `update`/`render` throw → `console.warn` once per (chain, effect),
 *   render failures fall back to a passthrough copy so the output doesn't
 *   disappear.
 *
 * @internal
 */
export class EffectChain {
    #backend: Backend;
    #pixelRatio: number;
    #vfxProps: EffectVFXProps;
    #programCache: ProgramCache;
    #effects: readonly Effect[];
    #hosts: EffectHost[];
    #renderingIndices: number[];
    #intermediates: IntermediateEntry[] = [];
    #stages: StageLayout[] = [];
    #capture: EffectTexture;
    #warnedEffects = new Set<`${number}:${"update" | "render"}`>();
    #disposed = false;

    /** Post-effect context (element mirrors canvas; contentRect == canvasRect). */
    #isPostEffect: boolean;

    /**
     * Hit-test pad (per side, device px) derived from the last
     * rendering stage's `dstRect`: how far the rect extends past the
     * element's content rect. Used by the host to grow the visibility
     * rect so glow / trail outside the element keeps the chain running
     * while still on-screen. Lags by one frame (initial entry uses 0);
     * acceptable since rects are typically static or `canvasRect`-derived
     * and update immediately on the next frame.
     */
    #lastHitTestPad: Margin = createMargin(0);

    /**
     * Chain-owned passthrough host, used when `effects` is empty so
     * a transparent blit still works without a special-case "no chain"
     * branch. `null` means reuse `#hosts[0]`.
     */
    #ownedPassthroughHost: EffectHost | null = null;

    constructor(
        backend: Backend,
        pixelRatio: number,
        effects: readonly Effect[],
        vfxProps: EffectVFXProps,
        capture: EffectTexture,
        isPostEffect: boolean,
        programCache: ProgramCache,
    ) {
        this.#backend = backend;
        this.#pixelRatio = pixelRatio;
        this.#vfxProps = vfxProps;
        this.#programCache = programCache;
        this.#effects = effects;
        this.#capture = capture;
        this.#isPostEffect = isPostEffect;
        this.#hosts = effects.map(() => this.#newHost());
        if (effects.length === 0) {
            this.#ownedPassthroughHost = this.#newHost();
        }
        this.#renderingIndices = this.#computeRenderingIndices();
    }

    /**
     * Indices of effects that render this frame: those with a `render()`
     * that are not disabled (`enabled !== false`). Recomputed each frame
     * so `effect.enabled` is a live toggle without restructuring the chain.
     */
    #computeRenderingIndices(): number[] {
        return this.#effects
            .map((e, i) =>
                typeof e.render === "function" && e.enabled !== false ? i : -1,
            )
            .filter((i) => i >= 0);
    }

    get effects(): readonly Effect[] {
        return this.#effects;
    }

    get hosts(): readonly EffectHost[] {
        return this.#hosts;
    }

    get renderingIndices(): readonly number[] {
        return this.#renderingIndices;
    }

    /** Test-only accessor for per-stage layout data. @internal */
    get stages(): readonly StageLayout[] {
        return this.#stages;
    }

    /**
     * Per-side pad in **device px** to grow the visibility hit-test
     * rect by, so glow / trail extending past the element rect keeps
     * the chain running while the padded region is on-screen. Reflects
     * the most recent rendered frame; empty / first-frame chains
     * return zero margins. Caller divides by `pixelRatio` to convert
     * to CSS px before passing to `growRect`.
     */
    get hitTestPadBuffer(): Margin {
        return this.#lastHitTestPad;
    }

    /**
     * Sequentially run each effect's `init`. On throw, dispose prior
     * effects in reverse order (the failing effect's own `dispose` is
     * NOT called) and rethrow.
     */
    async initAll(): Promise<void> {
        for (let i = 0; i < this.#effects.length; i++) {
            const e = this.#effects[i];
            const host = this.#hosts[i];
            host.setPhase("init");
            try {
                if (e.init) {
                    await e.init(host.ctx);
                }
            } catch (err) {
                console.error(`[VFX-JS] effect[${i}].init() failed:`, err);
                for (let j = i - 1; j >= 0; j--) {
                    this.#safeDispose(j);
                    this.#hosts[j].dispose();
                }
                this.#hosts[i].dispose();
                throw err;
            }
            host.setPhase("update");
        }
    }

    /** Whether every pipeline the effects prepared in `init()` is built. */
    declaredReady(): boolean {
        let ready = true;
        for (const host of this.#hosts) {
            ready = host.declaredReady() && ready;
        }
        return ready;
    }

    /**
     * One frame. No-op when `!isVisible`.
     * Returns true when the frame was drawn. On WebGPU a frame is drawn whole
     * or not at all: when a pipeline it needs is not built yet, all its draws
     * are dropped, and the caller shows the element as plain HTML.
     */
    run(input: ChainFrameInput): boolean {
        if (this.#disposed) {
            return false;
        }
        if (!input.isVisible) {
            return false;
        }

        // Recompute the active render stages each frame so toggling
        // `effect.enabled` takes effect immediately (no restructuring).
        this.#renderingIndices = this.#computeRenderingIndices();
        const stageCount = this.#renderingIndices.length;

        // Reflect state + uniforms into each host's ctx.
        for (const host of this.#hosts) {
            host.setFrameState({
                time: input.time,
                deltaTime: input.deltaTime,
                mouse: input.mouse,
                mouseViewport: input.mouseViewport,
                intersection: input.intersection,
                enterTime: input.enterTime,
                leaveTime: input.leaveTime,
                enterProgress: input.enterProgress,
                leaveProgress: input.leaveProgress,
                uniforms: input.resolvedUniforms,
            });
        }

        // Resolve per-stage pad / buffers / srcRectUv / contentRectUv.
        // Allocates / reuses intermediate RTs.
        this.#resolveStages(input);

        // Apply per-host frame dims + per-host EffectDims (the same
        // shape outputRect saw for this stage, exposed on ctx.dims).
        for (let k = 0; k < this.#hosts.length; k++) {
            this.#hosts[k].setFrameDims(this.#hostFrameDims(k, input));
            this.#hosts[k].setEffectDims(this.#hostEffectDims(k, input));
        }

        // Route each stage first: a stage's default blend follows its output.
        for (let k = 0; k < stageCount; k++) {
            this.#hosts[this.#renderingIndices[k]].setOutput(
                k === stageCount - 1
                    ? input.finalTarget
                    : this.#intermediates[k].rtHandle,
            );
        }
        if (!this.declaredReady()) {
            return false;
        }

        // Update phase (array order). ctx.draw() is a no-op here.
        for (let i = 0; i < this.#effects.length; i++) {
            const e = this.#effects[i];
            if (!e.update) {
                continue;
            }
            const host = this.#hosts[i];
            host.setPhase("update");
            try {
                e.update(host.ctx);
            } catch (err) {
                const key = `${i}:update` as const;
                if (!this.#warnedEffects.has(key)) {
                    this.#warnedEffects.add(key);
                    console.warn(
                        `[VFX-JS] effect[${i}].update() threw; skipping this frame's update:`,
                        err,
                    );
                }
            }
        }

        const frameHosts = this.#ownedPassthroughHost
            ? [...this.#hosts, this.#ownedPassthroughHost]
            : this.#hosts;
        for (const host of frameHosts) {
            host.beginFrame();
        }
        this.#backend.beginBatch();
        let drawn = false;
        try {
            this.#render(input, stageCount);
            drawn = frameHosts.every((host) => !host.frameSkipped);
        } finally {
            this.#backend.endBatch(drawn);
        }
        if (!drawn) {
            for (const host of frameHosts) {
                host.undoFrameSwaps();
            }
        }
        return drawn;
    }

    #render(input: ChainFrameInput, stageCount: number): void {
        // No rendering effects: passthrough copy.
        // Reuse `#hosts[0]` if any; otherwise fall back to the
        // chain-owned `#ownedPassthroughHost` (effects is empty).
        if (stageCount === 0) {
            const host = this.#ownedPassthroughHost ?? this.#hosts[0];
            host.passthroughCopy(
                this.#capture,
                input.finalTarget,
                input.elementRectOnCanvasPx,
            );
            return;
        }

        // Render phase: walk renderingIndices.
        for (let k = 0; k < stageCount; k++) {
            const i = this.#renderingIndices[k];
            const host = this.#hosts[i];
            const effect = this.#effects[i];
            if (!effect.render) {
                // Defensive: renderingIndices filters on render presence +
                // enabled, so this is unreachable unless the Effect mutated
                // its own shape post-construction.
                continue;
            }
            host.setPhase("render");
            host.tickAutoUpdates();

            const srcHandle =
                k === 0 ? this.#capture : this.#intermediates[k - 1].texHandle;
            host.setSrc(srcHandle);

            let outputHandle: EffectRenderTarget | null;
            if (k === stageCount - 1) {
                outputHandle = input.finalTarget;
            } else {
                outputHandle = this.#intermediates[k].rtHandle;
                host.clearRt(outputHandle);
            }
            host.setOutput(outputHandle);

            try {
                // Call on the effect (not a destructured ref) so class-based
                // Effects keep their `this` binding.
                effect.render(host.ctx);
            } catch (err) {
                const key = `${i}:render` as const;
                if (!this.#warnedEffects.has(key)) {
                    this.#warnedEffects.add(key);
                    console.warn(
                        `[VFX-JS] effect[${i}].render() threw; falling back to passthrough:`,
                        err,
                    );
                }
                const vp = this.#stages[k].outputViewport;
                if (outputHandle === null) {
                    host.passthroughCopy(srcHandle, null, vp);
                } else if (k === stageCount - 1) {
                    host.passthroughCopy(srcHandle, outputHandle, vp);
                } else {
                    host.passthroughCopy(srcHandle, outputHandle, {
                        x: 0,
                        y: 0,
                        w: outputHandle.width,
                        h: outputHandle.height,
                    });
                }
            }

            host.setPhase("update");
        }
    }

    dispose(): void {
        if (this.#disposed) {
            return;
        }
        this.#disposed = true;
        for (let i = this.#effects.length - 1; i >= 0; i--) {
            this.#safeDispose(i);
            this.#hosts[i].dispose();
        }
        if (this.#ownedPassthroughHost) {
            this.#ownedPassthroughHost.dispose();
            this.#ownedPassthroughHost = null;
        }
        for (const im of this.#intermediates) {
            im.fb.dispose();
        }
        this.#intermediates = [];
        this.#stages = [];
    }

    /**
     * Replace the chain's effects with a new array, preserving hosts /
     * init state for effects whose reference is unchanged. Reordering
     * the same set of effects calls no `init` / `dispose`. Newly added
     * effects get a fresh host and `init`; removed effects' `dispose`
     * runs and their host is destroyed. Intermediate RTs are torn down
     * and lazily rebuilt on the next frame (sizes follow the new chain).
     *
     * On `init` failure of a newly-added effect, the freshly-created
     * hosts are rolled back and the existing chain is left intact.
     */
    async replaceEffects(newEffects: readonly Effect[]): Promise<void> {
        if (this.#disposed) {
            throw new Error("[VFX-JS] replaceEffects on disposed chain");
        }

        const oldEffects = this.#effects;
        const oldHosts = this.#hosts;
        const reusedHostByEffect = new Map<Effect, EffectHost>();
        for (let i = 0; i < oldEffects.length; i++) {
            reusedHostByEffect.set(oldEffects[i], oldHosts[i]);
        }

        const nextHosts: EffectHost[] = new Array(newEffects.length);
        const newlyCreated: { host: EffectHost; effect: Effect }[] = [];
        for (let i = 0; i < newEffects.length; i++) {
            const e = newEffects[i];
            const reused = reusedHostByEffect.get(e);
            if (reused) {
                nextHosts[i] = reused;
                reusedHostByEffect.delete(e);
            } else {
                const host = this.#newHost();
                nextHosts[i] = host;
                newlyCreated.push({ host, effect: e });
            }
        }

        for (let i = 0; i < newlyCreated.length; i++) {
            const { host, effect } = newlyCreated[i];
            host.setPhase("init");
            try {
                if (effect.init) {
                    await effect.init(host.ctx);
                }
                host.setPhase("update");
            } catch (err) {
                console.error(
                    "[VFX-JS] replaceEffects: new effect init() failed:",
                    err,
                );
                for (let j = i - 1; j >= 0; j--) {
                    const prior = newlyCreated[j];
                    if (prior.effect.dispose) {
                        try {
                            prior.effect.dispose();
                        } catch (e2) {
                            console.error(
                                "[VFX-JS] dispose during init rollback threw:",
                                e2,
                            );
                        }
                    }
                    prior.host.dispose();
                }
                host.dispose();
                throw err;
            }
        }

        for (const [effect, host] of reusedHostByEffect) {
            if (effect.dispose) {
                try {
                    effect.dispose();
                } catch (err) {
                    console.error(
                        "[VFX-JS] effect.dispose() threw during replaceEffects:",
                        err,
                    );
                }
            }
            host.dispose();
        }

        for (const im of this.#intermediates) {
            im.fb.dispose();
        }
        this.#intermediates = [];
        this.#stages = [];

        if (newEffects.length === 0 && !this.#ownedPassthroughHost) {
            this.#ownedPassthroughHost = this.#newHost();
        } else if (newEffects.length > 0 && this.#ownedPassthroughHost) {
            this.#ownedPassthroughHost.dispose();
            this.#ownedPassthroughHost = null;
        }

        this.#effects = newEffects;
        this.#hosts = nextHosts;
        this.#renderingIndices = this.#computeRenderingIndices();
        this.#warnedEffects.clear();
    }

    // -- internals ----------------------------------------------------------

    #newHost(): EffectHost {
        return new EffectHost(
            this.#backend,
            this.#pixelRatio,
            this.#capture,
            this.#vfxProps,
            this.#programCache,
        );
    }

    #safeDispose(i: number): void {
        const e = this.#effects[i];
        if (!e.dispose) {
            return;
        }
        try {
            e.dispose();
        } catch (err) {
            console.error(`[VFX-JS] effect[${i}].dispose() threw:`, err);
        }
    }

    /**
     * Compute per-stage layout (dstRect, buffer size, srcRectUv,
     * contentRectUv, outputViewport) for every rendering stage. Allocates
     * / reuses intermediate RTs.
     *
     */
    #resolveStages(input: ChainFrameInput): void {
        const stageCount = this.#renderingIndices.length;
        this.#stages = new Array(stageCount);
        if (stageCount === 0) {
            return;
        }
        // Post-effect: element mirrors canvas, so contentRect spans canvasBufferSize.
        const elementPixel: readonly [number, number] = this.#isPostEffect
            ? input.canvasBufferSize
            : input.elementBufferSize;
        const contentRect: ElementRect = [
            0,
            0,
            elementPixel[0],
            elementPixel[1],
        ];
        const canvasRect = this.#canvasRectInElementLocal(input);
        let srcRect: ElementRect = contentRect;
        for (let k = 0; k < stageCount; k++) {
            const i = this.#renderingIndices[k];
            const effect = this.#effects[i];
            const isLast = k === stageCount - 1;

            const resolved = this.#callOutputRect(
                effect,
                srcRect,
                contentRect,
                canvasRect,
                input,
            );
            const dstRect: ElementRect = resolved ?? srcRect;
            const dstBufferSize: [number, number] = [dstRect[2], dstRect[3]];
            const contentRectUv = rectInRect(contentRect, dstRect);

            const outputViewport = isLast
                ? {
                      x: input.elementRectOnCanvasPx.x + dstRect[0],
                      y: input.elementRectOnCanvasPx.y + dstRect[1],
                      w: dstBufferSize[0],
                      h: dstBufferSize[1],
                  }
                : { x: 0, y: 0, w: dstBufferSize[0], h: dstBufferSize[1] };

            this.#stages[k] = {
                dstRect,
                dstBufferSize,
                contentRectUv,
                outputViewport,
            };

            if (!isLast) {
                this.#ensureIntermediate(k, dstBufferSize);
            }
            srcRect = dstRect;
        }
        const [lx, ly, lw, lh] = this.#stages[stageCount - 1].dstRect;
        this.#lastHitTestPad = createMargin({
            top: Math.max(0, -ly),
            right: Math.max(0, lx + lw - elementPixel[0]),
            bottom: Math.max(0, ly + lh - elementPixel[1]),
            left: Math.max(0, -lx),
        });
    }

    /**
     * Invoke `effect.outputRect` and return the resolved rect, or
     * `undefined` to inherit `srcRect`.
     */
    #callOutputRect(
        effect: Effect,
        srcRect: ElementRect,
        contentRect: ElementRect,
        canvasRect: ElementRect,
        input: ChainFrameInput,
    ): ElementRect | undefined {
        if (!effect.outputRect) {
            return undefined;
        }
        return effect.outputRect(
            this.#buildDims(input, contentRect, srcRect, canvasRect),
        );
    }

    #buildDims(
        input: ChainFrameInput,
        contentRect: ElementRect,
        srcRect: ElementRect,
        canvasRect: ElementRect,
    ): EffectDims {
        const pixelRatio = input.canvasBufferSize[0] / input.canvasSize[0] || 1;
        return {
            element: this.#isPostEffect ? input.canvasSize : input.elementSize,
            elementPixel: this.#isPostEffect
                ? input.canvasBufferSize
                : input.elementBufferSize,
            canvas: input.canvasSize,
            canvasPixel: input.canvasBufferSize,
            pixelRatio,
            contentRect,
            srcRect,
            canvasRect,
        };
    }

    /**
     * Per-host EffectDims for `ctx.dims`. Stage k sees the same dims
     * its `outputRect` was called with: contentRect = full element
     * rect, srcRect = prev rendering stage's dstRect (or contentRect
     * at stage 0). Non-rendering hosts get srcRect = contentRect since
     * they have no own stage.
     */
    #hostEffectDims(k: number, input: ChainFrameInput): EffectDims {
        const elementPixel = this.#isPostEffect
            ? input.canvasBufferSize
            : input.elementBufferSize;
        const contentRect: ElementRect = [
            0,
            0,
            elementPixel[0],
            elementPixel[1],
        ];
        const canvasRect = this.#canvasRectInElementLocal(input);
        const renderPos = this.#renderingIndices.indexOf(k);
        const srcRect: ElementRect =
            renderPos <= 0 ? contentRect : this.#stages[renderPos - 1].dstRect;
        return this.#buildDims(input, contentRect, srcRect, canvasRect);
    }

    #ensureIntermediate(k: number, bufferSize: [number, number]): void {
        const current = this.#intermediates[k];
        if (
            current &&
            current.fb.width === bufferSize[0] &&
            current.fb.height === bufferSize[1]
        ) {
            return;
        }
        if (current) {
            current.fb.dispose();
        }
        // The canvas format, like the other stage outputs, so one pipeline
        // serves a stage wherever it sits in the chain.
        const fb = this.#backend.createRenderTarget(
            bufferSize[0],
            bufferSize[1],
            { format: "canvas" },
        );
        const rtHandle = makeEffectRenderTargetFromFb(fb);
        const texHandle = makeEffectTexture(
            () => fb.texture,
            () => fb.width,
            () => fb.height,
        );
        this.#intermediates[k] = {
            fb,
            rtHandle,
            texHandle,
            bufferSize,
        };
    }

    /**
     * Canvas rect in element-local device px (top-left). Post-effect
     * chains: canvas == element, so `[0, 0, canvasBufferSize[0], canvasBufferSize[1]]`.
     * Element chains: shifted by the element's canvas offset so the
     * element's top-left lies at (0, 0).
     */
    #canvasRectInElementLocal(input: ChainFrameInput): ElementRect {
        const [cw, ch] = input.canvasBufferSize;
        if (this.#isPostEffect) {
            return [0, 0, cw, ch];
        }
        const { x, y } = input.elementRectOnCanvasPx;
        return [-x, -y, cw, ch];
    }

    #hostFrameDims(
        k: number,
        input: ChainFrameInput,
    ): {
        outputBufferW: number;
        outputBufferH: number;
        canvasBufferSize: readonly [number, number];
        outputViewport: { x: number; y: number; w: number; h: number };
        elementBufferW: number;
        elementBufferH: number;
        contentRectUv: [number, number, number, number];
        srcRectUv: [number, number, number, number];
    } {
        const renderPos = this.#renderingIndices.indexOf(k);
        let outputW: number;
        let outputH: number;
        let outputViewport: { x: number; y: number; w: number; h: number };
        let contentRectUv: [number, number, number, number];
        let srcRectUv: [number, number, number, number];

        if (renderPos < 0) {
            // Not a rendering effect; placeholders.
            outputW = input.elementBufferSize[0];
            outputH = input.elementBufferSize[1];
            outputViewport = { x: 0, y: 0, w: outputW, h: outputH };
            contentRectUv = [0, 0, 1, 1];
            srcRectUv = [0, 0, 1, 1];
        } else {
            const stage = this.#stages[renderPos];
            outputW = stage.dstBufferSize[0];
            outputH = stage.dstBufferSize[1];
            outputViewport = stage.outputViewport;
            contentRectUv = stage.contentRectUv;
            // Stage k's src buffer is stage k-1's dst buffer; stage 0's
            // src is the capture (no pad), so srcRectUv = (0, 0, 1, 1).
            srcRectUv =
                renderPos === 0
                    ? [0, 0, 1, 1]
                    : this.#stages[renderPos - 1].contentRectUv;
        }

        return {
            outputBufferW: outputW,
            outputBufferH: outputH,
            canvasBufferSize: input.canvasBufferSize,
            outputViewport,
            elementBufferW: input.elementBufferSize[0],
            elementBufferH: input.elementBufferSize[1],
            contentRectUv,
            srcRectUv,
        };
    }
}
