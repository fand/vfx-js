import {
    type EffectContext,
    type EffectDims,
    type EffectPrepareOpts,
    type EffectRenderTarget,
    type EffectTexture,
    ShaderTransition,
    type Transition,
    type TransitionEffect,
    type TransitionEffectContext,
    type TransitionRun,
} from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/cut.wgsl.js";

export const CUTS = wgslModules(wgsl, () => import("./shaders/cut.glsl.js"));

/** Hard cut at halfway, under effects that draw the glitch on top. */
export class HardCut extends ShaderTransition {
    readonly name = "hard_cut";
    /** @internal */
    readonly wgsl = CUTS.hardCut;
}

/** Height of the draw's target, for `fragCoordYUp()` in the shaders. */
export function targetHeight(ctx: TransitionEffectContext): number {
    return ctx.target ? ctx.target.height : ctx.dims.canvasPixel[1];
}

const isActive = (stage: TransitionEffect) =>
    typeof stage.render === "function" && stage.enabled !== false;

// A ctx whose `prepare` builds draws into `buffer` by default.
// A Proxy keeps the getters a spread would lose.
function prepareInto(
    ctx: EffectContext,
    buffer: EffectRenderTarget,
): EffectContext {
    const prepare = (opts: EffectPrepareOpts) =>
        ctx.prepare({ ...opts, target: opts.target ?? buffer });
    return new Proxy(ctx, {
        get(target, key) {
            if (key === "prepare") {
                return prepare;
            }
            const value = Reflect.get(target, key, target);
            return typeof value === "function" ? value.bind(target) : value;
        },
    });
}

// A ctx whose stage input and output are `src` and `buffer`.
function intoBuffer(
    ctx: TransitionEffectContext,
    src: EffectTexture,
    buffer: EffectRenderTarget,
): TransitionEffectContext {
    return {
        ...ctx,
        src,
        target: buffer,
        draw: (opts) => ctx.draw({ ...opts, target: opts.target ?? buffer }),
        prepare: (opts) =>
            ctx.prepare({ ...opts, target: opts.target ?? buffer }),
        blit: (source, target, opts) =>
            ctx.blit(source, target ?? buffer, opts),
        clear: (target) => ctx.clear(target ?? buffer),
    };
}

/**
 * A transition made of stages that run in order, like an effect chain.
 * Each stage but the last draws into an element-sized buffer, which the next stage reads as `src`.
 * Disabled stages are skipped. Only the last stage's `outputRect` is used.
 */
export abstract class StagedTransition<P extends object = object>
    implements Transition
{
    abstract readonly name: string;
    protected abstract readonly stages: readonly TransitionEffect[];
    params: P;
    #buffers: EffectRenderTarget[] = [];

    constructor(params: P = {} as P) {
        this.params = params;
    }

    async init(ctx: EffectContext): Promise<void> {
        this.#buffers = this.stages
            .slice(1)
            .map(() => ctx.createRenderTarget());
        // Buffers share one format, so a pipeline built for one fits them all.
        for (const [i, stage] of this.stages.entries()) {
            const buffer = this.#buffers[i];
            await stage.init?.(buffer ? prepareInto(ctx, buffer) : ctx);
        }
    }

    start(run: TransitionRun): void {
        for (const stage of this.stages) {
            stage.start?.(run);
        }
    }

    update(ctx: TransitionEffectContext): void {
        for (const stage of this.stages) {
            stage.update?.(ctx);
        }
    }

    render(ctx: TransitionEffectContext): void {
        const active = this.stages.filter(isActive);
        if (active.length === 0) {
            ctx.blit(ctx.src);
            return;
        }
        let src = ctx.src;
        for (const [i, stage] of active.entries()) {
            if (i === active.length - 1) {
                stage.render?.({ ...ctx, src });
                return;
            }
            const buffer = this.#buffers[i];
            ctx.clear(buffer);
            stage.render?.(intoBuffer(ctx, src, buffer));
            // A render target reads as a texture.
            src = buffer as unknown as EffectTexture;
        }
    }

    end(): void {
        for (const stage of this.stages) {
            stage.end?.();
        }
    }

    outputRect(dims: EffectDims) {
        const active = this.stages.filter(isActive);
        return active[active.length - 1]?.outputRect?.(dims);
    }

    dispose(): void {
        for (const stage of this.stages) {
            stage.dispose?.();
        }
        for (const buffer of this.#buffers) {
            buffer.dispose();
        }
        this.#buffers = [];
    }
}
