// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
//
// Datamosh: simulates an H.264-style block codec to fake the classic
// "datamosh" smear. Each input frame is treated as a fresh source (an
// I-frame from the stream's view); the effect re-encodes consecutive
// inputs as motion + residual and decodes them onto a HELD reference.
//
// - disabled: every frame decoded as intra -> straight passthrough.
// - enabled: frames decoded as inter -> motion-compensate the held
//   accumulator + residual, so motion keeps dragging stale texture around
//   (the mosh). Only heal-refreshed blocks go back to the clean frame.
//
// Pipeline per frame (RGB path):
//   capture  ctx.src        -> curRT
//   ME       cur vs prev    -> mvRT   (one fragment per block)
//   residual cur - mc(prev) -> resRT
//   decode   intra ? cur : mc(accum, mv) + res -> accRT (persistent)
//            (per-block intra refresh heals the mosh back to the source)
//   display  accRT          -> ctx.target
//   capture  ctx.src        -> prevRT (persistent; next frame's reference)
//
// The YCbCr 4:2:0 path swaps decode for luma (full res) + chroma (half
// res, truncated MV); the truncation is what makes color drift off edges.
import type { Effect, EffectContext, EffectRenderTarget } from "@vfx-js/core";
import { captureContent, prepareCapture } from "./_capture.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/datamosh.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/datamosh.glsl.js"));

export type DatamoshColorSpace = "rgb" | "ycbcr";

/** Stage routed to the canvas; non-`output` views are for debugging. */
export type DatamoshView =
    | "output"
    | "motion"
    | "residual"
    | "current"
    | "previous";

export type DatamoshParams = {
    /** Motion-estimation block size in px. */
    blockSize: number;
    /** Motion search radius, in steps. Coverage = searchRange * searchStep px. */
    searchRange: number;
    /** Pixels per search step. Widens coverage at a fixed candidate count. */
    searchStep: number;
    /** Add the residual during decode (off = pure motion). */
    useResidual: boolean;
    /**
     * P-frame duplication: re-apply the frame's motion this many extra
     * times per frame, dragging the accumulator further along the field
     * (the bloom/smear amplifier). 0 = one normal application.
     */
    dup: number;
    /** Color model. `"ycbcr"` is 4:2:0 (half-res chroma w/ truncated MV). */
    colorSpace: DatamoshColorSpace;
    /** Chroma saturation boost (YCbCr output). 1 = unchanged. */
    chromaGain: number;
    /**
     * Chance per block per frame to refresh from the clean frame (0..1).
     * Ramp up to heal the mosh gradually.
     * Works with `healThreshold`: a block refreshes if either one hits.
     */
    healRate: number;
    /**
     * Refresh blocks whose best motion match is worse than this.
     * Mean abs diff per channel (0..1); 1 = never.
     */
    healThreshold: number;
    /** Stage shown on the canvas. */
    view: DatamoshView;
};

const DEFAULT_PARAMS: DatamoshParams = {
    blockSize: 16,
    searchRange: 5,
    searchStep: 2,
    useResidual: true,
    dup: 0,
    colorSpace: "ycbcr",
    chromaGain: 1,
    healRate: 0,
    healThreshold: 1,
    view: "output",
};

/**
 * Pseudo-datamosh via a faked H.264 block codec. Passes the input
 * through until `enable()`, then holds a motion-compensated accumulator
 * so motion smears stale texture around. Mutate `params` directly or via
 * `setParams`; toggle the mosh with `enable()` / `disable()`.
 */
export class DatamoshEffect implements Effect {
    params: DatamoshParams;

    #enabled = false;
    // Re-seed the accumulator from a clean frame on the next mosh frame.
    #seed = true;

    #curRT: EffectRenderTarget | null = null;
    #prevRT: EffectRenderTarget | null = null;
    #mvRT: EffectRenderTarget | null = null;
    #resRT: EffectRenderTarget | null = null;
    #accRT: EffectRenderTarget | null = null;
    // Half-res chroma accumulator (YCbCr path). Luma reuses #accRT (.r).
    #chromaAccRT: EffectRenderTarget | null = null;
    // Half-res chroma residual (YCbCr path). Luma reuses #resRT (.r).
    #chromaResRT: EffectRenderTarget | null = null;
    #w = 0;
    #h = 0;
    #cw = 0;
    #ch = 0;
    #block = 0;
    #frame = 0;
    // Re-seed when the color model flips (accumulators change meaning).
    #lastColorSpace: DatamoshColorSpace;
    // The color model and view drawn now. They follow `params` once the
    // shaders they need are ready, so a switch never drops a frame.
    #colorSpace: DatamoshColorSpace;
    #view: DatamoshView;
    // Whether the shaders for #colorSpace / #view are ready.
    #ready = false;
    #readyKeys = new Set<string>();
    // 1x1 targets to prepare pipelines for each target format.
    #standIns: { rgba8: EffectRenderTarget; float: EffectRenderTarget } | null =
        null;

    constructor(initial: Partial<DatamoshParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
        this.#lastColorSpace = this.params.colorSpace;
        this.#colorSpace = this.params.colorSpace;
        this.#view = this.params.view;
    }

    // Prepare only what the current params draw: compiling every variant
    // up front is slow on WebGL, and the effect starts disabled.
    update(ctx: EffectContext): void {
        if (!this.#enabled) {
            return;
        }
        const { colorSpace, view } = this.params;
        if (this.#prepare(ctx, colorSpace, view)) {
            this.#colorSpace = colorSpace;
            this.#view = view;
            this.#ready = true;
        }
    }

    // Whether the shaders for this color model and view are ready.
    #prepare(
        ctx: EffectContext,
        colorSpace: DatamoshColorSpace,
        view: DatamoshView,
    ): boolean {
        const key = `${colorSpace}/${view}`;
        if (this.#readyKeys.has(key)) {
            return true;
        }
        // Pipelines depend on the target format, so prepare them on
        // stand-in targets; the real ones depend on the element size.
        this.#standIns ??= {
            rgba8: ctx.createRenderTarget({ size: [1, 1] }),
            float: ctx.createRenderTarget({ size: [1, 1], float: true }),
        };
        const { rgba8, float } = this.#standIns;
        const ycbcr = colorSpace === "ycbcr";
        const toFloat = ycbcr
            ? [SHADERS.residualChroma, SHADERS.decodeLuma, SHADERS.decodeChroma]
            : [SHADERS.decode];
        toFloat.push(SHADERS.motionEstimate, SHADERS.residual);
        const toStage =
            view === "motion"
                ? SHADERS.viewMotion
                : view === "residual"
                  ? SHADERS.viewResidual
                  : view === "output" && ycbcr
                    ? SHADERS.displayYcbcr
                    : SHADERS.display;
        let ready = prepareCapture(ctx, rgba8);
        for (const shader of toFloat) {
            ready = ctx.prepare({ wgsl: shader, target: float }) && ready;
        }
        ready = ctx.prepare({ wgsl: toStage }) && ready;
        if (ready) {
            this.#readyKeys.add(key);
        }
        return ready;
    }

    setParams(partial: Partial<DatamoshParams>): void {
        Object.assign(this.params, partial);
    }

    enable(): void {
        this.#enabled = true;
    }

    disable(): void {
        this.#enabled = false;
        this.#seed = true;
    }

    /**
     * Whether the mosh is on. After `enable()`, the input passes through
     * until the shaders have loaded.
     */
    get enabled(): boolean {
        return this.#enabled;
    }

    #disposeTargets(): void {
        this.#curRT?.dispose();
        this.#prevRT?.dispose();
        this.#mvRT?.dispose();
        this.#resRT?.dispose();
        this.#accRT?.dispose();
        this.#chromaAccRT?.dispose();
        this.#chromaResRT?.dispose();
        this.#curRT = null;
        this.#prevRT = null;
        this.#mvRT = null;
        this.#resRT = null;
        this.#accRT = null;
        this.#chromaAccRT = null;
        this.#chromaResRT = null;
    }

    #ensureSize(ctx: EffectContext): void {
        const [w, h] = ctx.dims.elementPixel;
        const block = Math.max(2, this.params.blockSize);
        if (this.#w === w && this.#h === h && this.#block === block) {
            return;
        }
        this.#disposeTargets();
        this.#w = w;
        this.#h = h;
        this.#cw = Math.ceil(w / 2);
        this.#ch = Math.ceil(h / 2);
        this.#block = block;
        this.#seed = true;

        const cols = Math.ceil(w / block);
        const rows = Math.ceil(h / block);
        // Full-res content buffers; residual/accumulator are float to
        // hold signed values and accumulation overflow.
        this.#curRT = ctx.createRenderTarget({ size: [w, h] });
        this.#prevRT = ctx.createRenderTarget({
            size: [w, h],
            persistent: true,
        });
        this.#resRT = ctx.createRenderTarget({ size: [w, h], float: true });
        this.#accRT = ctx.createRenderTarget({
            size: [w, h],
            float: true,
            persistent: true,
        });
        // Half-res chroma accumulator (4:2:0). RG = (Cb, Cr).
        this.#chromaAccRT = ctx.createRenderTarget({
            size: [this.#cw, this.#ch],
            float: true,
            persistent: true,
        });
        // Half-res chroma residual (zero-centered, truncated-MV).
        this.#chromaResRT = ctx.createRenderTarget({
            size: [this.#cw, this.#ch],
            float: true,
        });
        // Motion field: one texel per block, nearest so reads snap to the
        // block's vector.
        this.#mvRT = ctx.createRenderTarget({
            size: [cols, rows],
            float: true,
            filter: "nearest",
        });
    }

    render(ctx: EffectContext): void {
        // Pass the input through until the shaders have loaded.
        if (!this.#ready) {
            ctx.blit(ctx.src);
            return;
        }
        this.#ensureSize(ctx);
        const cur = this.#curRT;
        const prev = this.#prevRT;
        const mv = this.#mvRT;
        const res = this.#resRT;
        const acc = this.#accRT;
        const chromaAcc = this.#chromaAccRT;
        const chromaResidual = this.#chromaResRT;
        if (
            !cur ||
            !prev ||
            !mv ||
            !res ||
            !acc ||
            !chromaAcc ||
            !chromaResidual
        ) {
            return;
        }

        // Flipping the color model repurposes the accumulators, so re-seed.
        if (this.#colorSpace !== this.#lastColorSpace) {
            this.#lastColorSpace = this.#colorSpace;
            this.#seed = true;
        }

        const resolution: [number, number] = [this.#w, this.#h];

        // Capture the current frame into uv-space.
        captureContent(ctx, cur);

        // ME + residual feed both the decoder and the debug views, so run
        // them whenever moshing OR inspecting an intermediate stage.
        const debug = this.#view !== "output";
        if (this.#enabled || debug) {
            ctx.draw({
                wgsl: SHADERS.motionEstimate,
                uniforms: {
                    curTex: cur,
                    refTex: prev,
                    resolution,
                    blockGrid: [mv.width, mv.height],
                    blockSize: this.#block,
                    search: this.params.searchRange,
                    stepPx: this.params.searchStep,
                    healRate: this.params.healRate,
                    healThreshold: this.params.healThreshold,
                    frame: this.#frame++ % 65536,
                },
                target: mv,
            });
            ctx.draw({
                wgsl: SHADERS.residual,
                uniforms: {
                    curTex: cur,
                    refTex: prev,
                    mvTex: mv,
                    resolution,
                },
                target: res,
            });
        }

        if (this.#enabled) {
            // Decode onto the held accumulator. First mosh frame seeds
            // intra (1 pass); inter re-applies the motion 1 + dup times,
            // chaining through the persistent RT's ping-pong to compound
            // the smear. Residual lands on the first pass only.
            const reps = this.#seed ? 1 : 1 + this.params.dup;
            const chromaRes: [number, number] = [this.#cw, this.#ch];
            if (this.#colorSpace === "ycbcr") {
                // Chroma residual with the truncated MV (matches DECC's
                // prediction so it cancels when residual is on).
                ctx.draw({
                    wgsl: SHADERS.residualChroma,
                    uniforms: {
                        curTex: cur,
                        refTex: prev,
                        mvTex: mv,
                        chromaRes,
                    },
                    target: chromaResidual,
                });
            }
            for (let r = 0; r < reps; r++) {
                const useResidual = this.params.useResidual && r === 0;
                if (this.#colorSpace === "ycbcr") {
                    ctx.draw({
                        wgsl: SHADERS.decodeLuma,
                        uniforms: {
                            accumTex: acc,
                            mvTex: mv,
                            videoTex: cur,
                            residualTex: res,
                            resolution,
                            intra: this.#seed,
                            useResidual,
                        },
                        target: acc,
                    });
                    ctx.draw({
                        wgsl: SHADERS.decodeChroma,
                        uniforms: {
                            chromaAccTex: chromaAcc,
                            mvTex: mv,
                            videoTex: cur,
                            residualChromaTex: chromaResidual,
                            chromaRes,
                            intra: this.#seed,
                            useResidual,
                        },
                        target: chromaAcc,
                    });
                } else {
                    ctx.draw({
                        wgsl: SHADERS.decode,
                        uniforms: {
                            accumTex: acc,
                            mvTex: mv,
                            videoTex: cur,
                            residualTex: res,
                            resolution,
                            intra: this.#seed,
                            useResidual,
                        },
                        target: acc,
                    });
                }
            }
            this.#seed = false;
        } else {
            // Never refresh acc while disabled; re-seed on the next mosh frame.
            this.#seed = true;
        }

        this.#display(ctx, cur, prev, mv, res, acc, chromaAcc);

        // Reference for next frame's motion estimation.
        captureContent(ctx, prev);
    }

    // Route the selected stage to the canvas. "output" shows the decoded
    // accumulator while moshing, the live frame otherwise.
    #display(
        ctx: EffectContext,
        cur: EffectRenderTarget,
        prev: EffectRenderTarget,
        mv: EffectRenderTarget,
        res: EffectRenderTarget,
        acc: EffectRenderTarget,
        chromaAcc: EffectRenderTarget,
    ): void {
        switch (this.#view) {
            case "motion":
                ctx.draw({
                    wgsl: SHADERS.viewMotion,
                    uniforms: {
                        mvTex: mv,
                        mvScale:
                            this.params.searchRange * this.params.searchStep,
                    },
                    target: ctx.target,
                });
                return;
            case "residual":
                ctx.draw({
                    wgsl: SHADERS.viewResidual,
                    uniforms: { residualTex: res },
                    target: ctx.target,
                });
                return;
            case "current":
                ctx.draw({
                    wgsl: SHADERS.display,
                    uniforms: { tex: cur },
                    target: ctx.target,
                });
                return;
            case "previous":
                ctx.draw({
                    wgsl: SHADERS.display,
                    uniforms: { tex: prev },
                    target: ctx.target,
                });
                return;
            default:
                // "output": decoded result while moshing, live frame otherwise.
                if (this.#enabled && this.#colorSpace === "ycbcr") {
                    ctx.draw({
                        wgsl: SHADERS.displayYcbcr,
                        uniforms: {
                            lumaAccTex: acc,
                            chromaAccTex: chromaAcc,
                            chromaGain: this.params.chromaGain,
                        },
                        target: ctx.target,
                    });
                } else {
                    ctx.draw({
                        wgsl: SHADERS.display,
                        uniforms: { tex: this.#enabled ? acc : cur },
                        target: ctx.target,
                    });
                }
        }
    }

    dispose(): void {
        this.#disposeTargets();
        this.#w = 0;
        this.#h = 0;
        this.#cw = 0;
        this.#ch = 0;
        this.#block = 0;
        this.#seed = true;
        this.#standIns?.rgba8.dispose();
        this.#standIns?.float.dispose();
        this.#standIns = null;
        this.#readyKeys.clear();
        this.#ready = false;
    }
}
