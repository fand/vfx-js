// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
// COD: Advanced Warfare -style bloom (Jimenez 2014):
//   threshold → 13-tap Karis downsample pyramid → 3×3 tent upsample+add
//   → composite with tent-upsample.
// Drastically cheaper than full-res separable Gaussian: fragment work is
// dominated by the pyramid (≈ output × 4/3 total), not N full-res passes.
import type {
    Effect,
    EffectContext,
    EffectDims,
    EffectRenderTarget,
} from "@vfx-js/core";
import {
    BLOOM_SHADERS,
    type BloomPyramid,
    createBloomPyramid,
    disposeBloomPyramid,
    upsampleBloomPyramid,
} from "./_bloom-common.js";
import { padOutputRect } from "./_pad.js";

export type BloomParams = {
    /** Luminance cutoff in [0,1]. */
    threshold: number;
    /**
     * Soft-knee width, 0..1. COD:AW-style quadratic knee of half-width
     * `threshold × softness` centred on the cutoff. softness=0 → hard
     * threshold; 1 → knee stretches down to zero.
     */
    softness: number;
    /** Additive gain on the bloom. */
    intensity: number;
    /**
     * Halo spread, 0..1. Linear in *octaves* of reach: each step of
     * `1/(depth−1)` activates one more pyramid level. Intensity is
     * normalised by active depth so brightness stays roughly
     * scatter-independent.
     */
    scatter: number;
    /**
     * Extra pad around the element in CSS (logical) px so the glow has
     * room to spread. `"fullscreen"` reaches the viewport edges.
     */
    pad: number | "fullscreen";
    /**
     * Dither amount 0..1. Non-zero injects ±0.5-LSB interleaved-gradient
     * noise at composite time to mask 8-bit banding.
     */
    dither: number;
    /**
     * Width (in uvContent units) over which the threshold input fades
     * to zero past the element boundary.
     */
    edgeFade: number;
};

const DEFAULT_PARAMS: BloomParams = {
    threshold: 0.7,
    softness: 0.1,
    intensity: 1.2,
    scatter: 0.7,
    pad: 50,
    dither: 0,
    edgeFade: 0.02,
};

// Tent offset in mip-texel units. 0.5 here combined with the
// base-anchored offset (`levelScale / base`) produces a 1-texel tent
// on srcSmall — the classic HDRP reconstruction kernel, fixed now
// that scatter no longer dials the filter width.
const TENT_FILTER = 0.5;

/**
 * COD:AW-style bloom. Mutate `params` directly or via `setParams` —
 * uniforms and `outputRect` read live each frame, so a reactive UI
 * (e.g. Tweakpane) can bind directly to `effect.params`.
 */
export class BloomEffect implements Effect {
    params: BloomParams;

    #bright: EffectRenderTarget | null = null;
    #pyramid: BloomPyramid | null = null;
    #lastBaseW = 0;
    #lastBaseH = 0;

    constructor(initial: Partial<BloomParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(partial: Partial<BloomParams>): void {
        Object.assign(this.params, partial);
    }

    init(ctx: EffectContext): void {
        // Full-output, auto-resize — threshold needs inner-rect gating.
        // Float storage so linear-space bloom values keep precision in
        // the dark end across the downsample chain (8-bit would band).
        this.#bright = ctx.createRenderTarget({ float: true });
        const bright = this.#bright;
        ctx.prepare({ wgsl: BLOOM_SHADERS.threshold, target: bright });
        ctx.prepare({ wgsl: BLOOM_SHADERS.downsample, target: bright });
        ctx.prepare({ wgsl: BLOOM_SHADERS.upsample, target: bright });
        ctx.prepare({ wgsl: BLOOM_SHADERS.composite });
    }

    render(ctx: EffectContext): void {
        if (!this.#bright) {
            return;
        }
        const { threshold, softness, intensity } = this.params;
        const scatter = Math.min(Math.max(this.params.scatter, 0), 1);
        const dither = Math.max(0, this.params.dither);
        const edgeFade = Math.max(1e-6, this.params.edgeFade);
        // If `pad` changed (outputRect is re-queried every frame by
        // the host), `bright` auto-resizes — rebuild the pyramid so
        // mip dims keep matching the buffer.
        if (
            !this.#pyramid ||
            this.#bright.width !== this.#lastBaseW ||
            this.#bright.height !== this.#lastBaseH
        ) {
            if (this.#pyramid) {
                disposeBloomPyramid(this.#pyramid);
            }
            // Auto-depth: halve until both axes hit 1 px, capped at 8
            // levels. Going past the 13-tap stencil's "nice" size (4 px)
            // is intentional — the deepest mips become degenerate box
            // averages over the whole buffer, which is exactly what
            // contributes the wide low-frequency halo tail that smears
            // the 8-bit cutoff across enough pixels for dither to
            // dissolve.
            this.#pyramid = createBloomPyramid(
                ctx,
                this.#bright.width,
                this.#bright.height,
                8,
            );
            this.#lastBaseW = this.#bright.width;
            this.#lastBaseH = this.#bright.height;
        }
        const mipsDown = this.#pyramid.down;
        const n = mipsDown.length;

        ctx.draw({
            wgsl: BLOOM_SHADERS.threshold,
            uniforms: { src: ctx.src, threshold, softness, edgeFade },
            target: this.#bright,
        });

        // Downsample: bright → mipsDown[0] (Karis) → ... → mipsDown[n-1]
        ctx.draw({
            wgsl: BLOOM_SHADERS.downsample,
            uniforms: {
                src: this.#bright,
                texelSize: [1 / this.#bright.width, 1 / this.#bright.height],
                karis: 1,
            },
            target: mipsDown[0],
        });
        for (let i = 1; i < n; i++) {
            const prev = mipsDown[i - 1];
            ctx.draw({
                wgsl: BLOOM_SHADERS.downsample,
                uniforms: {
                    src: prev,
                    texelSize: [1 / prev.width, 1 / prev.height],
                    karis: 0,
                },
                target: mipsDown[i],
            });
        }

        // Additive pyramid upsample with per-level weights.
        //   upsample[D-1] = mipsDown[D-1] × w[D-1]
        //   upsample[i]   = mipsDown[i]   × w[i] + tent(upsample[i+1])
        // weight[i] = clamp(activeDepth − i, 0, 1). activeDepth is
        // linear in scatter (each step of 1/(n−1) activates one more
        // level), giving ~even perceptual change across the knob.
        // A radius-linear (log2) mapping bunches all visible motion
        // into scatter < 0.2 because halo reach is dominated by the
        // outermost level — octave-linear is what "feels" linear.
        //
        // Tent offsets use the *ideal* (non-floored) texel size
        //   idealTexelUV = 2^smallLevel / base
        // where smallLevel = i + 2. Anchoring to the base dimensions
        // cancels the cumulative floor error from the halving chain.
        const baseW = this.#bright.width;
        const baseH = this.#bright.height;
        const activeDepth = 1 + scatter * Math.max(0, n - 1);
        const weightFor = (i: number) =>
            Math.min(1, Math.max(0, activeDepth - i));
        const bloomTex = upsampleBloomPyramid(ctx, this.#pyramid, (i) => {
            const levelScale = 2 ** (i + 2);
            return {
                texelSize: [
                    (TENT_FILTER * levelScale) / baseW,
                    (TENT_FILTER * levelScale) / baseH,
                ],
                weightLarge: weightFor(i),
                // Bottom mip is raw downsample — its weight is applied
                // here. Intermediate upsamples already carry per-level
                // weights baked in from previous iterations, so
                // pass-through = 1.
                weightSmall: i === n - 2 ? weightFor(n - 1) : 1.0,
            };
        });

        // Normalise by active depth so bloom amplitude stays roughly
        // constant across scatter — fully-additive pyramid sums N
        // levels, so raw amplitude scales with level count otherwise.
        const effectiveIntensity = intensity / Math.max(1, activeDepth);
        // bloomTex is always at level 1 (half of base).
        ctx.draw({
            wgsl: BLOOM_SHADERS.composite,
            uniforms: {
                src: ctx.src,
                bloom: bloomTex,
                texelSize: [
                    (TENT_FILTER * 2) / baseW,
                    (TENT_FILTER * 2) / baseH,
                ],
                intensity: effectiveIntensity,
                dither,
                edgeFade,
            },
            target: ctx.target,
        });
    }

    outputRect(dims: EffectDims): readonly [number, number, number, number] {
        return padOutputRect(this.params.pad, dims);
    }

    dispose(): void {
        this.#bright = null;
        if (this.#pyramid) {
            disposeBloomPyramid(this.#pyramid);
        }
        this.#pyramid = null;
        this.#lastBaseW = 0;
        this.#lastBaseH = 0;
    }
}
