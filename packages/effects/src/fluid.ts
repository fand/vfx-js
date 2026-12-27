// Stable Fluid simulation as a single Effect. Self-contained: allocates
// its own sim render targets in `init` and runs the full advect → curl →
// vorticity → divergence → pressure-jacobi → gradient-subtract pipeline
// per frame. State (velocity, dye) lives in `persistent: true, float: true`
// RTs so the host's automatic ping-pong handles read-during-write.
//
// Compared to the legacy `VFXPass[]` form in `stable-fluid.ts`, this
// version composes with other effects (`vfx.add(el, { effect: [fluid,
// bloom] })`), is reusable per element, and tracks its own mouse delta.
import type { Effect, EffectContext, EffectRenderTarget } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/fluid.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/fluid.glsl.js"));

export type FluidParams = {
    /** Simulation grid resolution in physical px. */
    simSize: [number, number];
    /** Jacobi iterations per frame (1 is the established default). */
    pressureIterations: number;
    /** Vorticity confinement strength. */
    curlStrength: number;
    /** Per-frame velocity decay. */
    velocityDissipation: number;
    /** Per-frame dye decay. */
    densityDissipation: number;
    /** Velocity injected per uv-unit of mouse motion. */
    splatForce: number;
    /** Velocity-splat falloff (uv² units). */
    splatRadius: number;
    /** Dye-splat falloff (uv² units). */
    dyeSplatRadius: number;
    /** Dye intensity per uv-unit/sec of mouse speed. */
    dyeSplatIntensity: number;
    /** When true, output is the raw dye buffer instead of advected src. */
    showDye: boolean;
};

const DEFAULT_PARAMS: FluidParams = {
    simSize: [256, 256],
    pressureIterations: 1,
    curlStrength: 13,
    velocityDissipation: 0.6,
    densityDissipation: 0.65,
    splatForce: 6000,
    splatRadius: 0.002,
    dyeSplatRadius: 0.001,
    dyeSplatIntensity: 0.005,
    showDye: false,
};

/**
 * Stable Fluid as a single Effect. Mutate `params` directly for runtime
 * tweaks; tracked sim state is owned by the effect and reset on dispose.
 */
export class FluidEffect implements Effect {
    params: FluidParams;

    #curl: EffectRenderTarget | null = null;
    #vortVel: EffectRenderTarget | null = null;
    #divergence: EffectRenderTarget | null = null;
    #pA: EffectRenderTarget | null = null;
    #pB: EffectRenderTarget | null = null;
    #projVel: EffectRenderTarget | null = null;
    #velocity: EffectRenderTarget | null = null;
    #dye: EffectRenderTarget | null = null;

    #prevMouseUv: [number, number] = [0, 0];
    #prevMouseValid = false;

    constructor(initial: Partial<FluidParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    init(ctx: EffectContext): void {
        const sim = this.params.simSize;
        const opts = { size: sim, float: true } as const;
        this.#curl = ctx.createRenderTarget(opts);
        this.#vortVel = ctx.createRenderTarget(opts);
        this.#divergence = ctx.createRenderTarget(opts);
        this.#pA = ctx.createRenderTarget(opts);
        this.#pB = ctx.createRenderTarget(opts);
        this.#projVel = ctx.createRenderTarget(opts);
        // Velocity persists across frames so curl/vorticity read prior
        // step. Dye persists so trails accumulate. Dye auto-resizes to
        // element size for crisp output.
        this.#velocity = ctx.createRenderTarget({
            size: sim,
            float: true,
            persistent: true,
        });
        this.#dye = ctx.createRenderTarget({ float: true, persistent: true });
        const { display, ...steps } = SHADERS;
        for (const step of Object.values(steps)) {
            ctx.prepare({ wgsl: step, target: this.#curl });
        }
        ctx.prepare({ wgsl: display });
    }

    render(ctx: EffectContext): void {
        if (
            !this.#curl ||
            !this.#vortVel ||
            !this.#divergence ||
            !this.#pA ||
            !this.#pB ||
            !this.#projVel ||
            !this.#velocity ||
            !this.#dye
        ) {
            return;
        }

        const {
            simSize,
            pressureIterations,
            curlStrength,
            velocityDissipation,
            densityDissipation,
            splatForce,
            splatRadius,
            dyeSplatRadius,
            dyeSplatIntensity,
            showDye,
        } = this.params;
        const simTexel: [number, number] = [1 / simSize[0], 1 / simSize[1]];

        const [elementW, elementH] = ctx.dims.elementPixel;
        const aspect = elementW / elementH;
        const mouseUv: [number, number] = [
            ctx.mouse[0] / elementW,
            ctx.mouse[1] / elementH,
        ];
        const mouseDeltaUv: [number, number] = this.#prevMouseValid
            ? [
                  mouseUv[0] - this.#prevMouseUv[0],
                  mouseUv[1] - this.#prevMouseUv[1],
              ]
            : [0, 0];
        this.#prevMouseUv = mouseUv;
        this.#prevMouseValid = true;

        ctx.draw({
            wgsl: SHADERS.curl,
            uniforms: { velocity: this.#velocity, simTexel },
            target: this.#curl,
        });

        ctx.draw({
            wgsl: SHADERS.vorticity,
            uniforms: {
                velocity: this.#velocity,
                curl: this.#curl,
                simTexel,
                aspect,
                mouseUv,
                mouseDeltaUv,
                curlStrength,
                splatForce,
                splatRadius,
            },
            target: this.#vortVel,
        });

        ctx.draw({
            wgsl: SHADERS.divergence,
            uniforms: { vortVel: this.#vortVel, simTexel },
            target: this.#divergence,
        });

        ctx.clear(this.#pA);

        // Jacobi: ping-pong pA ↔ pB; pCurr holds the latest pressure.
        let pCurr = this.#pA;
        let pNext = this.#pB;
        for (let i = 0; i < pressureIterations; i++) {
            ctx.draw({
                wgsl: SHADERS.pressure,
                uniforms: {
                    pressure: pCurr,
                    divergence: this.#divergence,
                    simTexel,
                },
                target: pNext,
            });
            const tmp = pCurr;
            pCurr = pNext;
            pNext = tmp;
        }

        ctx.draw({
            wgsl: SHADERS.gradient,
            uniforms: {
                vortVel: this.#vortVel,
                pressure: pCurr,
                simTexel,
            },
            target: this.#projVel,
        });

        ctx.draw({
            wgsl: SHADERS.advectVel,
            uniforms: {
                projVel: this.#projVel,
                simTexel,
                velocityDissipation,
            },
            target: this.#velocity,
        });

        ctx.draw({
            wgsl: SHADERS.advectDye,
            uniforms: {
                velocity: this.#velocity,
                dye: this.#dye,
                time: ctx.time,
                aspect,
                mouseUv,
                mouseDeltaUv,
                simSize,
                densityDissipation,
                dyeSplatRadius,
                dyeSplatIntensity,
            },
            target: this.#dye,
        });

        ctx.draw({
            wgsl: SHADERS.display,
            uniforms: {
                src: ctx.src,
                dye: this.#dye,
                velocity: this.#velocity,
                simSize,
                showDye: showDye ? 1 : 0,
                time: ctx.time,
            },
            target: ctx.target,
        });
    }

    dispose(): void {
        this.#curl = null;
        this.#vortVel = null;
        this.#divergence = null;
        this.#pA = null;
        this.#pB = null;
        this.#projVel = null;
        this.#velocity = null;
        this.#dye = null;
        this.#prevMouseValid = false;
    }
}
