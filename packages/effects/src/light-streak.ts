// Anamorphic flare / aperture starburst light streaks.
// A pre-pass extracts highlights on a jittered grid; bright cells become
// instanced quads stretched along each ray, accumulated into a float
// buffer and tone-mapped over the source.
//
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type {
    Effect,
    EffectContext,
    EffectDims,
    EffectGeometry,
    EffectRenderTarget,
} from "@vfx-js/core";
import { padOutputRect } from "./_pad.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/light-streak.wgsl.js";

const SHADERS = wgslModules(
    wgsl,
    () => import("./shaders/light-streak.glsl.js"),
);

export type LightStreakParams = {
    /**
     * Number of rays. `2` → a single horizontal axis (anamorphic flare);
     * `n` → an n-pointed aperture starburst.
     */
    streaks: number;
    /** Base rotation of the ray fan, in degrees. */
    angle: number;
    /** Max streak length in CSS (logical) px. */
    length: number;
    /**
     * Streak width in CSS (logical) px — the gaussian cross-section of
     * each streak. Thinner than the sampling grid cell and the streak
     * breaks into stripes; raise `density` for thin-yet-continuous streaks.
     */
    width: number;
    /**
     * Exponential length fade decay rate. Higher concentrates the
     * brightness into a tighter core near the source and trails a fainter
     * tail; lower flattens toward an even streak.
     */
    falloff: number;
    /** Highlight cutoff in [0,1]. Only highlights above this throw streaks. */
    threshold: number;
    /**
     * Upper clamp on source highlight brightness (Blender's highlight
     * "Maximum"), so blown-out sources don't dominate the accumulation.
     * Floored to just above `threshold`; lower values have no extra effect.
     */
    highlightClamp: number;
    /**
     * Streak brightness. Drives a soft-saturating tone map
     * (`1 - exp(-acc * intensity)`), so raising it brightens without
     * clipping accumulated highlights to white.
     */
    intensity: number;
    /** Per-channel multiplier on the streak colour. */
    tint: readonly [number, number, number];
    /**
     * Chromatic dispersion, -1..1. Gives each channel a different reach so
     * the streak fringes through colour toward its tip. `+1` lets red
     * persist furthest (warm tip, like aperture diffraction); `-1` lets blue
     * persist (cool tip, refractive look); `0` is achromatic.
     */
    dispersion: number;
    /**
     * Diffraction fringe contrast, 0..1. Periodic brightness modulation
     * along the streak whose period scales with wavelength, so bands
     * converge to white at the source and separate into rainbow further
     * out. Distinct from `dispersion` (a monotone tip-ward shift); `0`
     * disables it.
     */
    fringe: number;
    /** Fringes along the streak (green channel reference); fractional. */
    fringeCount: number;
    /**
     * Source sampling grid dimension (instance count = `density²`).
     * Higher resolves finer highlights, lets streaks be thinner without
     * banding, and costs more vertex work (most instances are culled, so
     * fragment cost stays tied to highlight count).
     */
    density: number;
    /**
     * Accumulation buffer resolution relative to the output, 0..1.
     * Streaks are soft, so `0.5` looks nearly identical and cuts GPU
     * bandwidth to a quarter. `1` accumulates at full resolution.
     */
    resolution: number;
    /**
     * Extra pad around the element in CSS px so streaks aren't clipped at
     * the element edge. Should be ≥ `length`. `"fullscreen"` reaches the
     * viewport edges.
     */
    pad: number | "fullscreen";
};

// Density the brightness calibration is anchored to.
const REF_DENSITY = 256;

const DEFAULT_PARAMS: LightStreakParams = {
    streaks: 2,
    angle: 0,
    length: 300,
    width: 3,
    falloff: 2.0,
    threshold: 0.9,
    highlightClamp: 1.0,
    intensity: 0.5,
    tint: [1.0, 1.0, 1.0],
    dispersion: -0.3,
    fringe: 0.5,
    fringeCount: 1.5,
    density: 256,
    resolution: 0.2,
    pad: 300,
};

/**
 * Light-streak effect (anamorphic flare / aperture starburst) built from
 * instanced streak sprites. Mutate `params` directly or via `setParams`;
 * uniforms are read live each frame, so a reactive UI (e.g. Tweakpane)
 * can bind straight to `effect.params`.
 */
export class LightStreakEffect implements Effect {
    params: LightStreakParams;

    #geometry: EffectGeometry | null = null;
    #geometryDensity = 0;
    #accum: EffectRenderTarget | null = null;
    #highlight: EffectRenderTarget | null = null;
    #lastW = 0;
    #lastH = 0;

    constructor(initial: Partial<LightStreakParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<LightStreakParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        const dim = Math.max(2, Math.floor(this.params.density));
        this.#geometry = buildGeometry(dim);
        this.#geometryDensity = dim;
        // Pipelines depend on the target format; the real targets are made in render().
        const float = ctx.createRenderTarget({ size: [1, 1], float: true });
        ctx.prepare({ wgsl: SHADERS.base });
        ctx.prepare({ wgsl: SHADERS.highlight, target: float });
        ctx.prepare({
            wgsl: SHADERS.streak,
            geometry: this.#geometry,
            blend: "additive",
            target: float,
        });
        ctx.prepare({ wgsl: SHADERS.composite, blend: "additive" });
        float.dispose();
    }

    render(ctx: EffectContext): void {
        const dim = Math.max(2, Math.floor(this.params.density));
        if (!this.#highlight || this.#geometryDensity !== dim) {
            if (this.#geometry && this.#geometryDensity !== dim) {
                ctx.releaseGeometry(this.#geometry);
                this.#geometry = null;
            }
            this.#geometry ??= buildGeometry(dim);
            this.#geometryDensity = dim;
            this.#highlight?.dispose();
            this.#highlight = ctx.createRenderTarget({
                size: [dim, dim] as [number, number],
                float: true,
                filter: "nearest" as const,
            });
        }
        const highlight = this.#highlight;
        const geometry = this.#geometry;
        if (!highlight || !geometry) {
            return;
        }

        const dst = this.outputRect(ctx.dims);
        const src = ctx.dims.srcRect;
        const pr = ctx.dims.pixelRatio;

        // Float accumulation buffer, scaled by `resolution` (streaks
        // accumulate past 1.0, tone-mapped at composite).
        const res = Math.min(Math.max(this.params.resolution, 0.1), 1);
        const aw = Math.max(2, Math.round(dst[2] * res));
        const ah = Math.max(2, Math.round(dst[3] * res));
        if (aw !== this.#lastW || ah !== this.#lastH) {
            this.#accum?.dispose();
            this.#accum = ctx.createRenderTarget({
                size: [aw, ah] as [number, number],
                float: true,
                filter: "linear" as const,
            });
            this.#lastW = aw;
            this.#lastH = ah;
        }
        const accum = this.#accum;
        if (!accum) {
            return;
        }

        // Base image into the output (masked copy, not ctx.blit).
        ctx.draw({
            wgsl: SHADERS.base,
            target: ctx.target,
            uniforms: { src: ctx.src },
        });

        // Extract highlights once; every ray reads this small buffer.
        ctx.draw({
            wgsl: SHADERS.highlight,
            target: highlight,
            blend: "none",
            uniforms: {
                src: ctx.src,
                threshold: this.params.threshold,
                // Keep the clamp above threshold; below it the knee would
                // zero every highlight and the effect would vanish.
                highlightClamp: Math.max(
                    this.params.threshold + 1e-3,
                    this.params.highlightClamp,
                ),
                dim,
            },
        });

        // Accumulate every ray's streaks into the float buffer.
        ctx.clear(accum);

        const rays = Math.max(1, Math.round(this.params.streaks));
        const lengthPx = this.params.length * pr;
        // Streak width, taken straight as a pixel value. Thinner than the
        // sampling grid cell and streaks break into stripes; raise density.
        const widthPx = this.params.width * pr;

        // One draw for all rays: each ray is another dim² instances.
        geometry.instanceCount = dim * dim * rays;
        ctx.draw({
            wgsl: SHADERS.streak,
            geometry,
            blend: "additive",
            target: accum,
            uniforms: {
                highlight,
                dim,
                rays,
                angle: (this.params.angle * Math.PI) / 180,
                srcRect: [src[0], src[1], src[2], src[3]],
                dstRect: [dst[0], dst[1], dst[2], dst[3]],
                lengthPx,
                widthPx,
                falloff: this.params.falloff,
                dispersion: this.params.dispersion,
                fringe: this.params.fringe,
                fringeCount: this.params.fringeCount,
            },
        });

        // Sprite overlap per pixel scales with density² (width is a fixed
        // pixel value, so it cancels); divide it out against a reference
        // density so brightness holds as density changes.
        const densityNorm = (REF_DENSITY / dim) ** 2;

        // Tone-mapped, tinted composite of the accumulation over the base.
        // `norm` cancels the method's core gain (≈ rays × overlap) so the
        // streak core brightness stays stable as the ray count changes.
        ctx.draw({
            wgsl: SHADERS.composite,
            target: ctx.target,
            blend: "additive",
            uniforms: {
                accum,
                intensity: this.params.intensity,
                norm: densityNorm / (rays * 0.9),
                tint: [
                    this.params.tint[0],
                    this.params.tint[1],
                    this.params.tint[2],
                ],
            },
        });
    }

    outputRect(dims: EffectDims): readonly [number, number, number, number] {
        return padOutputRect(this.params.pad, dims);
    }

    dispose(): void {
        this.#geometry = null;
        this.#geometryDensity = 0;
        this.#accum?.dispose();
        this.#accum = null;
        this.#highlight?.dispose();
        this.#highlight = null;
        this.#lastW = 0;
        this.#lastH = 0;
    }
}

// One thin quad, instanced per grid cell. The VS derives each cell (and
// its jittered sample point) from the instance index.
function buildGeometry(dim: number): EffectGeometry {
    return {
        attributes: {
            position: {
                data: new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]),
                itemSize: 2,
            },
        },
        indices: new Uint16Array([0, 1, 2, 0, 2, 3]),
        instanceCount: dim * dim,
    };
}
