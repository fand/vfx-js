import type { Effect, EffectContext, EffectRenderTarget } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/bad-jpeg.wgsl.js";

// All passes run premultiplied so transparent texels don't bleed into the DCT
// or chroma subsampling; alpha rides along as a 4th plane using the luma table.
const SHADERS = wgslModules(wgsl, () => import("./shaders/bad-jpeg.glsl.js"));

export type BadJpegEffectOptions = {
    quality?: number;
    iterations?: number;
    downscale?: number;
};

type LowResBuffers = {
    w: number;
    h: number;
    coeff: EffectRenderTarget;
    tmp: EffectRenderTarget;
    sub: EffectRenderTarget;
    a: EffectRenderTarget;
    b: EffectRenderTarget;
};

const LOW_RES_KEYS = ["coeff", "tmp", "sub", "a", "b"] as const;

/**
 * Simulates JPEG degradation: chroma subsampling, blocky DCT quantization,
 * and generation loss from re-encoding the result `iterations` times.
 * Mutate `quality` / `iterations` / `downscale` directly for runtime tweaks.
 *
 * @see GABIBI https://amix-design.com/tl/tool-gabibi/
 * @see DCT glitch https://qiita.com/FMS_Cat/items/6943c708a875984228b9
 */
export class BadJpegEffect implements Effect {
    quality: number;
    iterations: number;
    downscale: number;
    private lowRes: LowResBuffers | null = null;

    constructor({
        quality = 8,
        iterations = 3,
        downscale = 1.0,
    }: BadJpegEffectOptions = {}) {
        this.quality = quality;
        this.iterations = iterations;
        this.downscale = downscale;
    }

    init(ctx: EffectContext) {
        // Pipelines depend on the target format, so prepare them on
        // stand-in targets; the real ones depend on the element size.
        const rgba8 = ctx.createRenderTarget({ size: [1, 1] });
        const float = ctx.createRenderTarget({ size: [1, 1], float: true });
        for (const shader of [
            SHADERS.pre,
            SHADERS.subsample,
            SHADERS.inverseRows,
        ]) {
            ctx.prepare({ wgsl: shader, target: rgba8 });
        }
        for (const shader of [
            SHADERS.forwardRows,
            SHADERS.forwardColumns,
            SHADERS.inverseColumns,
        ]) {
            ctx.prepare({ wgsl: shader, target: float });
        }
        rgba8.dispose();
        float.dispose();
    }

    // Low-res RT set sized floor(element * downscale); reallocated when dims change.
    private ensureLowRes(
        ctx: EffectContext,
        w: number,
        h: number,
    ): LowResBuffers {
        if (this.lowRes && this.lowRes.w === w && this.lowRes.h === h) {
            return this.lowRes;
        }
        this.disposeLowRes();
        const size: [number, number] = [w, h];
        this.lowRes = {
            w,
            h,
            coeff: ctx.createRenderTarget({ float: true, size }), // DCT coeffs (signed, large)
            tmp: ctx.createRenderTarget({ float: true, size }), // separable scratch
            sub: ctx.createRenderTarget({ size }), // chroma-subsampled spatial RGB
            a: ctx.createRenderTarget({ size }), // 8-bit ping-pong (generation loss)
            b: ctx.createRenderTarget({ size }),
        };
        return this.lowRes;
    }

    private disposeLowRes() {
        if (this.lowRes) {
            for (const k of LOW_RES_KEYS) {
                this.lowRes[k].dispose();
            }
            this.lowRes = null;
        }
    }

    render(ctx: EffectContext) {
        const N = Math.max(1, Math.min(10, this.iterations | 0));
        const q = Math.max(1, Math.min(100, this.quality));
        const S = q < 50 ? 5000 / q : 200 - 2 * q;
        const ds = Math.max(0.02, Math.min(1, this.downscale));

        // element size in CSS px, so the 8x8 block scale is DPI-independent
        const [W, H] = ctx.dims.element;
        const lw = Math.max(1, Math.floor(W * ds));
        const lh = Math.max(1, Math.floor(H * ds));
        const lowRes = this.ensureLowRes(ctx, lw, lh);

        // shrink source onto the low-res raster
        ctx.draw({
            wgsl: SHADERS.pre,
            uniforms: { src: ctx.src },
            target: lowRes.a,
        });
        let input: EffectRenderTarget = lowRes.a;

        // JPEG-degrade loop, entirely at low res
        for (let k = 0; k < N; k++) {
            ctx.draw({
                wgsl: SHADERS.subsample,
                uniforms: { src: input },
                target: lowRes.sub,
            });
            ctx.draw({
                wgsl: SHADERS.forwardRows,
                uniforms: { src: lowRes.sub },
                target: lowRes.tmp,
            });
            ctx.draw({
                wgsl: SHADERS.forwardColumns,
                uniforms: { src: lowRes.tmp },
                target: lowRes.coeff,
            });
            ctx.draw({
                wgsl: SHADERS.inverseColumns,
                uniforms: { src: lowRes.coeff, qualityScale: S },
                target: lowRes.tmp,
            });
            const out = k % 2 === 0 ? lowRes.b : lowRes.a;
            ctx.draw({
                wgsl: SHADERS.inverseRows,
                uniforms: { src: lowRes.tmp },
                target: out,
            });
            input = out;
        }

        // bilinear up-scale back to full output for the soft look
        ctx.blit(input, ctx.target);
    }

    dispose() {
        this.disposeLowRes();
    }
}
