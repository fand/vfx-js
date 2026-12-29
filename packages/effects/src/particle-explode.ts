// One-shot full-element burst that reuses particle.ts's curl-noise
// advection. trigger() seeds every state texel from its own uv (so the
// element "shatters" into ~one particle per state slot); particles
// then advect via 3D curl + radial outward bias and fade out over
// `duration`. Set trailFade=0 to disable the persistent trail.
import type {
    Effect,
    EffectContext,
    EffectDims,
    EffectGeometry,
    EffectRenderTarget,
} from "@vfx-js/core";
import {
    clampDt,
    hexToRgb,
    QUAD_VERTS,
    sanitizeCount,
    stateSizeFromCount,
} from "./_particle-common.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/particle-explode.wgsl.js";

const SHADERS = wgslModules(
    wgsl,
    () => import("./shaders/particle-explode.glsl.js"),
);

// State texture size is decoupled from image resolution and auto-
// derived from `count` (smallest power-of-two square grid that fits).
// Each texel is a particle slot; on burst, slots with id < params.count
// emit at a hashed random uv across the element. 1024² is the 1M cap
// at the default `count`.

export type ParticleExplodeParams = {
    /** Particle count. Hard-capped by the state texture size² (default 1M). */
    count: number;
    /** Total burst duration (sec); per-particle life is jittered. */
    duration: number;
    /** Curl-noise + outward-bias drift speed (uv/sec, short-axis-
     * normalized) at full strength. */
    noiseSpeed: number;
    /** Approximate swirl size in uv units (larger → bigger swirls). */
    noiseScale: number;
    /** Morph rate on the 4th simplex axis (units per second). */
    noiseAnimation: number;
    /** Radial outward push from element center, blended with curl. */
    outwardBias: number;
    /** Particle quad size in element px. */
    pointSize: number;
    /** Global alpha multiplier on each particle (0..1). */
    alpha: number;
    /** Alpha-envelope shape exponent (>1 holds peak alpha longer). */
    alphaDecay: number;
    /** Life-taper curve exponent (>1 holds full speed longer). */
    speedDecay: number;
    /** Depth fog 0..1. */
    fog: number;
    /** Per-frame trail decay (0..1). 0 = stamp shows directly without
     * smear; higher values leave longer trails. */
    trailFade: number;
    /** Base color blended into particle rgb (hex 0xRRGGBB). */
    color: number;
    /** Mix amount between src color (0) and `color` (1). */
    colorMix: number;
    /** Stamp blend mode. "add" brightens overlaps; "normal" composites
     * with premultiplied-alpha over. */
    blend: "add" | "normal";
};

const DEFAULT_PARAMS: ParticleExplodeParams = {
    count: 100000,
    duration: 1.0,
    noiseSpeed: 1.5,
    noiseScale: 1.0,
    noiseAnimation: 1.0,
    outwardBias: 1.0,
    pointSize: 3.0,
    alpha: 1.0,
    alphaDecay: 5.0,
    speedDecay: 2.0,
    fog: 0.0,
    trailFade: 0.5,
    color: 0xffffff,
    colorMix: 0,
    blend: "add",
};

// One-shot explode. Construct a new instance per `vfx.add()`. Call
// `trigger()` to start; query `isDone()` to detect completion.
export class ParticleExplodeEffect implements Effect {
    #params: ParticleExplodeParams;

    get params(): ParticleExplodeParams {
        return this.#params;
    }

    #posTex: EffectRenderTarget | null = null;
    #colorTex: EffectRenderTarget | null = null;
    #stampTex: EffectRenderTarget | null = null;
    #trail: EffectRenderTarget | null = null;
    #particleGeometry: EffectGeometry | null = null;
    #stateSize: [number, number];

    #triggered = false;
    #burstPending = false;
    #startTime = -1;
    #lastElapsed = 0;
    #fadeOutFrames = 0;

    constructor(initial: Partial<ParticleExplodeParams> = {}) {
        this.#params = { ...DEFAULT_PARAMS, ...initial };
        this.#params.count = sanitizeCount(this.#params.count);
        const s = stateSizeFromCount(this.#params.count);
        this.#stateSize = [s, s];
    }

    trigger(): void {
        this.#triggered = true;
        this.#burstPending = true;
        this.#startTime = -1;
        this.#lastElapsed = 0;
        this.#fadeOutFrames = 0;
    }

    reset(): void {
        this.#triggered = false;
        this.#burstPending = false;
        this.#startTime = -1;
        this.#lastElapsed = 0;
        this.#fadeOutFrames = 0;
    }

    isDone(): boolean {
        if (!this.#triggered) {
            return false;
        }
        if (this.#lastElapsed < this.params.duration) {
            return false;
        }
        return this.#fadeOutFrames >= this.#estimatedFadeFrames();
    }

    // trailFade is applied per-frame, so the trail decays geometrically
    // by trailFade^N. Stop once it falls under ~1/255 (alpha-quantized
    // invisible). Capped to prevent runaway when trailFade≈1.
    #estimatedFadeFrames(): number {
        const tf = this.params.trailFade;
        if (tf <= 0) {
            return 1;
        }
        if (tf >= 0.999) {
            return 600;
        }
        return Math.ceil(-Math.log(255) / Math.log(tf));
    }

    init(ctx: EffectContext): void {
        this.#allocStateRTs(ctx);
        this.#stampTex = ctx.createRenderTarget({
            float: false,
            wrap: "clamp",
            filter: "linear",
        });
        this.#trail = ctx.createRenderTarget({
            float: false,
            persistent: true,
            wrap: "clamp",
            filter: "linear",
        });
        this.#particleGeometry = {
            attributes: { position: QUAD_VERTS },
        };
        // Until the burst, the effect only blits. Start loading the burst
        // shaders right after init() without holding the element back; on
        // WebGL they compile at the first burst, as they did before.
        setTimeout(() => {
            this.#prepareBurst(ctx);
        }, 0);
    }

    // Whether every burst pipeline is ready. Asks for all of them.
    #prepareBurst(ctx: EffectContext): boolean {
        const pos = this.#posTex;
        const stamp = this.#stampTex;
        const geometry = this.#particleGeometry;
        if (!pos || !stamp || !geometry) {
            return false;
        }
        let ready = ctx.prepare({ wgsl: SHADERS.updatePos, target: pos });
        ready = ctx.prepare({ wgsl: SHADERS.burstColor, target: pos }) && ready;
        const blend =
            this.params.blend === "normal" ? "premultiplied" : "additive";
        ready =
            ctx.prepare({
                wgsl: SHADERS.particle,
                geometry,
                target: stamp,
                blend,
            }) && ready;
        ready =
            ctx.prepare({ wgsl: SHADERS.trailComposite, target: stamp }) &&
            ready;
        ready = ctx.prepare({ wgsl: SHADERS.output }) && ready;
        return ready;
    }

    #allocStateRTs(ctx: EffectContext): void {
        const stateBase = {
            size: this.#stateSize,
            float: true,
            wrap: "clamp" as const,
            filter: "nearest" as const,
        };
        // posTex needs ping-pong (advect reads + writes); colorTex is
        // burst-seeded once and never advected, so single-buffer is enough.
        this.#posTex = ctx.createRenderTarget({
            ...stateBase,
            persistent: true,
        });
        this.#colorTex = ctx.createRenderTarget(stateBase);
    }

    #disposeStateRTs(): void {
        this.#posTex?.dispose();
        this.#colorTex?.dispose();
        this.#posTex = null;
        this.#colorTex = null;
    }

    render(ctx: EffectContext): void {
        if (
            !this.#posTex ||
            !this.#colorTex ||
            !this.#stampTex ||
            !this.#trail ||
            !this.#particleGeometry
        ) {
            return;
        }

        // Off-screen: pause everything. The burst's elapsed timer only
        // ticks while visible, so the user sees the full animation
        // whenever they scroll into view (no silent "burst already
        // played" surprise).
        if (ctx.intersection <= 0) {
            return;
        }

        // Resize state RTs while idle. We never realloc mid-burst —
        // doing so would discard the in-flight particle state. Allowed
        // before the first trigger and after a burst has fully faded.
        const newSize = stateSizeFromCount(this.params.count);
        const idle = !this.#triggered || this.isDone();
        if (newSize !== this.#stateSize[0] && idle) {
            this.#disposeStateRTs();
            this.#stateSize = [newSize, newSize];
            this.#allocStateRTs(ctx);
        }

        // Hold a new burst until its shaders are ready.
        if (
            !this.#triggered ||
            (this.#burstPending && !this.#prepareBurst(ctx))
        ) {
            ctx.blit(ctx.src, ctx.target);
            return;
        }

        if (this.#startTime < 0) {
            this.#startTime = ctx.time;
        }
        const elapsed = ctx.time - this.#startTime;
        this.#lastElapsed = elapsed;

        const inFadeOut = elapsed >= this.params.duration;
        // Particles done AND trail decayed to invisible — stop drawing.
        if (inFadeOut && this.#fadeOutFrames >= this.#estimatedFadeFrames()) {
            ctx.clear(ctx.target);
            return;
        }

        const dt = clampDt(ctx.deltaTime);
        const elementPixel: [number, number] = [
            ctx.dims.elementPixel[0],
            ctx.dims.elementPixel[1],
        ];

        if (!inFadeOut) {
            const burst = this.#burstPending ? 1 : 0;
            this.#burstPending = false;

            const cap = this.#cap();
            ctx.draw({
                wgsl: SHADERS.updatePos,
                uniforms: {
                    posTex: this.#posTex,
                    stateSize: this.#stateSize,
                    elementPixel,
                    time: ctx.time,
                    dt,
                    noiseSpeed: this.params.noiseSpeed,
                    noiseScale: this.params.noiseScale,
                    noiseAnimation: this.params.noiseAnimation,
                    speedDecay: this.params.speedDecay,
                    outwardBias: this.params.outwardBias,
                    duration: this.params.duration,
                    count: cap,
                    uBurst: burst,
                },
                target: this.#posTex,
            });

            if (burst === 1) {
                ctx.draw({
                    wgsl: SHADERS.burstColor,
                    uniforms: {
                        src: ctx.src,
                        stateSize: this.#stateSize,
                        count: cap,
                        color: hexToRgb(this.params.color),
                        colorMix: this.params.colorMix,
                    },
                    target: this.#colorTex,
                });
                // Drop residual trail from a previous burst so the new
                // burst doesn't composite the old image on top of itself.
                ctx.clear(this.#trail);
            }

            this.#particleGeometry.instanceCount = cap;
            ctx.clear(this.#stampTex);
            ctx.draw({
                wgsl: SHADERS.particle,
                uniforms: {
                    posTex: this.#posTex,
                    colorTex: this.#colorTex,
                    stateSize: this.#stateSize,
                    pointSize: this.params.pointSize,
                    elementPixel,
                    particleCount: cap,
                    alpha: this.params.alpha,
                    alphaDecay: this.params.alphaDecay,
                    fog: this.params.fog,
                },
                geometry: this.#particleGeometry,
                target: this.#stampTex,
                blend:
                    this.params.blend === "normal"
                        ? "premultiplied"
                        : "additive",
            });
        } else {
            // Particles done; keep decaying the trail with an empty stamp
            // so trailFade can fade out gracefully instead of cutting.
            ctx.clear(this.#stampTex);
            this.#fadeOutFrames++;
        }

        ctx.draw({
            wgsl: SHADERS.trailComposite,
            uniforms: {
                trailPrev: this.#trail,
                particleStamp: this.#stampTex,
                trailFade: this.params.trailFade,
                blendMode: this.params.blend === "normal" ? 1 : 0,
            },
            target: this.#trail,
        });

        ctx.draw({
            wgsl: SHADERS.output,
            uniforms: { tex: this.#trail },
            target: ctx.target,
        });
    }

    #cap(): number {
        const max = this.#stateSize[0] * this.#stateSize[1];
        return Math.max(1, Math.min(max, Math.floor(this.params.count)));
    }

    dispose(): void {
        this.#disposeStateRTs();
        this.#stampTex?.dispose();
        this.#trail?.dispose();
        this.#stampTex = null;
        this.#trail = null;
        this.#particleGeometry = null;
    }

    // Particles can scatter past the element bounds.
    outputRect(dims: EffectDims): readonly [number, number, number, number] {
        return dims.canvasRect;
    }
}
