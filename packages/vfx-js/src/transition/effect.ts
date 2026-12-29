import type { ElementRect } from "../rect.js";
import type {
    Effect,
    EffectContext,
    EffectDims,
    EffectPrepareOpts,
    EffectRenderTarget,
    EffectTexture,
} from "../types.js";
import { WGSL_BLIT_FRAGMENT } from "../webgpu/shaders.js";
import type {
    TransitionEase,
    TransitionEffect,
    TransitionEffectContext,
    TransitionProgress,
    TransitionRun,
} from "./types.js";

export type TransitionStartOpts = {
    /** Seconds. Above 0. */
    duration: number;
    /** Defaults to `"smoothstep"`. */
    ease?: TransitionEase;
    /** Called once when this run finishes or is replaced. */
    onEnd?(): void;
};

/** What the transition effects of a run see. Null while idle. */
export type TransitionFrame = {
    from: EffectRenderTarget;
    progress: TransitionProgress;
    /** True while the old content is held, before the animation. */
    holding: boolean;
};

const smoothstep = (x: number) => x * x * (3 - 2 * x);

function applyEase(ease: TransitionEase | undefined, x: number): number {
    if (typeof ease === "function") {
        return ease(x);
    }
    return ease === "linear" ? x : smoothstep(x);
}

const HELD: TransitionProgress = { t: 0, x: 0 };

/** The live old content for this frame, or null before its first capture. */
export type LiveSource = () => EffectTexture | null;

/**
 * First effect of every transition chain. States:
 * - idle: disabled, the chain passes the capture through.
 * - hold: shows the snapshot of the old content while the new one is captured.
 * - playing: disabled, so the live capture goes to the transition effects; it only keeps time.
 * With a live source, `from` follows the old content each frame, and the stage stays enabled to copy it.
 */
export class TransitionStage implements Effect {
    enabled = false;

    #from: EffectRenderTarget | null = null;
    #fromSize: readonly [number, number] = [0, 0];
    #snapshotWaiters: (() => void)[] = [];
    #hold = false;
    #spec: TransitionStartOpts | null = null;
    #startTime: number | null = null;
    #progress: TransitionProgress = HELD;
    #resolveEnd: (() => void) | null = null;
    #onEnd: (() => void) | null = null;
    #liveSource: LiveSource | null = null;

    /** End the current run: call `spec.onEnd` and settle the promise from `start()`. */
    #end(): void {
        const onEnd = this.#onEnd;
        const resolve = this.#resolveEnd;
        this.#onEnd = null;
        this.#resolveEnd = null;
        try {
            onEnd?.();
        } finally {
            resolve?.();
        }
    }

    /** Copy the current capture into `from` on the next frame and hold it on screen. */
    snapshot(): Promise<void> {
        this.#end();
        this.#liveSource = null;
        this.#spec = null;
        this.enabled = true;
        return new Promise((resolve) => this.#snapshotWaiters.push(resolve));
    }

    /** Resolves when the transition ends or another one replaces it. */
    start(spec: TransitionStartOpts): Promise<void> {
        this.#end();
        this.#spec = spec;
        this.#onEnd = spec.onEnd ?? null;
        this.#startTime = null;
        this.#progress = HELD;
        this.#hold = false;
        this.enabled = this.#liveSource !== null;
        return new Promise((resolve) => {
            this.#resolveEnd = resolve;
        });
    }

    /** Stop any transition, drop a pending snapshot and pass the capture through. */
    cancel(): void {
        this.#end();
        this.#liveSource = null;
        this.#spec = null;
        this.#hold = false;
        this.enabled = false;
        this.#resolveSnapshotWaiters();
    }

    #resolveSnapshotWaiters(): void {
        const waiters = this.#snapshotWaiters;
        this.#snapshotWaiters = [];
        for (const w of waiters) {
            w();
        }
    }

    /** Copy the live old content into `from` each frame; null goes back to the last copy. */
    setLiveSource(source: LiveSource | null): void {
        this.#liveSource = source;
        if (source && (this.#hold || this.#spec)) {
            this.enabled = true;
        }
    }

    get frame(): TransitionFrame | null {
        const from = this.#from;
        if (!from || (!this.#hold && !this.#spec)) {
            return null;
        }
        return {
            from,
            progress: this.#progress,
            holding: this.#spec === null,
        };
    }

    /** End the playing run now; the live capture shows from this frame on. */
    cut(): void {
        if (this.#spec) {
            this.#spec = null;
            this.#end();
        }
    }

    update(ctx: EffectContext): void {
        const spec = this.#spec;
        if (!spec) {
            return;
        }
        if (this.#startTime === null) {
            this.#startTime = ctx.time;
        }
        const x = (ctx.time - this.#startTime) / spec.duration;
        if (x >= 1) {
            this.#spec = null;
            this.#end();
            return;
        }
        const clamped = Math.max(x, 0);
        this.#progress = { t: applyEase(spec.ease, clamped), x: clamped };
    }

    // On WebGPU a frame whose copy has no pipeline yet is dropped, and the snapshot with it.
    #copiesReady(ctx: EffectContext, from: EffectRenderTarget): boolean {
        if (ctx.backend !== "webgpu") {
            return true;
        }
        const intoFrom = ctx.prepare({
            wgsl: WGSL_BLIT_FRAGMENT,
            target: from,
        });
        const out = ctx.prepare({ wgsl: WGSL_BLIT_FRAGMENT });
        return intoFrom && out;
    }

    // Element-sized with an explicit size, so a larger stage does not resize it.
    #ensureFrom(ctx: EffectContext): EffectRenderTarget {
        const [w, h] = ctx.dims.elementPixel;
        if (!this.#from || this.#fromSize[0] !== w || this.#fromSize[1] !== h) {
            this.#from?.dispose();
            this.#from = ctx.createRenderTarget({ size: [w, h] });
            this.#fromSize = [w, h];
        }
        return this.#from;
    }

    render(ctx: EffectContext): void {
        if (this.#snapshotWaiters.length > 0) {
            const from = this.#ensureFrom(ctx);
            if (this.#copiesReady(ctx, from)) {
                ctx.blit(ctx.src, from);
                this.#hold = true;
                this.#resolveSnapshotWaiters();
            }
        }
        const live = this.#liveSource?.() ?? null;
        if (live && (this.#hold || this.#spec)) {
            ctx.blit(live, this.#ensureFrom(ctx));
        }
        if (this.#from && this.#hold) {
            ctx.blit(this.#from);
            return;
        }
        // Stay enabled to copy the live content as it comes.
        if (this.#liveSource && this.#spec) {
            ctx.blit(ctx.src);
            return;
        }
        // A snapshot waiting for its pipelines keeps the stage on.
        this.enabled = this.#snapshotWaiters.length > 0;
        ctx.blit(ctx.src);
    }

    dispose(): void {
        this.#liveSource = null;
        this.#from = null;
        this.#fromSize = [0, 0];
        this.#end();
        this.#resolveSnapshotWaiters();
    }
}

export type TransitionFrameSource = {
    readonly frame: TransitionFrame | null;
    cut(): void;
};

/**
 * Puts a `TransitionEffect` in the chain.
 * Skipped outside a run; during one it passes the run state on the context.
 */
export class TransitionSlot implements Effect {
    readonly effect: TransitionEffect;
    #source: TransitionFrameSource;
    #run: TransitionRun | null = null;
    // Pipelines the effect prepared in init(). The run waits for them while
    // the old content holds, so the chain keeps drawing meanwhile.
    #prepared: EffectPrepareOpts[] = [];
    #ready = false;

    constructor(effect: TransitionEffect, source: TransitionFrameSource) {
        this.effect = effect;
        this.#source = source;
    }

    get enabled(): boolean {
        return (
            this.#run !== null &&
            typeof this.effect.render === "function" &&
            this.effect.enabled !== false
        );
    }

    start(run: TransitionRun): void {
        this.#run = run;
        // Checked again on the frames that hold, in case the device was lost.
        this.#ready = false;
        this.effect.start?.(run);
    }

    /** Whether the pipelines the effect prepared in init() are built. */
    get ready(): boolean {
        return this.#ready || this.#prepared.length === 0;
    }

    end(): void {
        if (this.#run === null) {
            return;
        }
        this.#run = null;
        this.effect.end?.();
    }

    #context(ctx: EffectContext): TransitionEffectContext | null {
        const frame = this.#source.frame;
        const run = this.#run;
        if (!frame || !run) {
            return null;
        }
        return {
            ...ctx,
            from: frame.from,
            progress: frame.progress,
            holding: frame.holding,
            reverse: run.reverse,
            run,
            cut: () => this.#source.cut(),
        };
    }

    init(ctx: EffectContext): void | Promise<void> {
        this.#prepared = [];
        this.#ready = false;
        const prepare = (opts: EffectPrepareOpts) => {
            this.#prepared.push(opts);
            return false;
        };
        const initCtx = new Proxy(ctx, {
            get: (target, key) =>
                key === "prepare" ? prepare : Reflect.get(target, key),
        });
        return this.effect.init?.(initCtx);
    }

    #checkReady(ctx: EffectContext): void {
        let ready = true;
        for (const opts of this.#prepared) {
            ready = ctx.prepare(opts) && ready;
        }
        this.#ready = ready;
    }

    update(ctx: EffectContext): void {
        const frame = this.#source.frame;
        if (!frame || frame.holding) {
            return;
        }
        const transitionCtx = this.#context(ctx);
        if (transitionCtx) {
            this.effect.update?.(transitionCtx);
        }
    }

    // The run can end between this frame's enabled check and render, so pass through then.
    render(ctx: EffectContext): void {
        const transitionCtx = this.#context(ctx);
        if (transitionCtx?.holding) {
            this.#checkReady(ctx);
        }
        if (transitionCtx && this.effect.render) {
            this.effect.render(transitionCtx);
        } else {
            ctx.blit(ctx.src);
        }
    }

    outputRect(dims: EffectDims): ElementRect | undefined {
        return this.#run ? this.effect.outputRect?.(dims) : undefined;
    }

    dispose(): void {
        this.effect.dispose?.();
    }
}
