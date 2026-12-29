// Mouse-driven GPU particles. CPU spawn scheduler picks ring-buffer
// slots each frame and uploads them to a data texture. A full-screen
// advect pass moves every live particle through a 3D curl-noise field;
// a separate point-list spawn pass overwrites the just-advected texels
// for slots that received fresh spawns. pos uses the framework's auto-
// ping-pong (`persistent: true`); advect runs with `swap: false` so the
// subsequent spawn pass lands in the same internal buffer. color/vel
// are single-buffer — only the spawn pass writes to them, and the other
// texels persist naturally without ping-pong.
// Composited over a persistent trail buffer.
import type {
    Effect,
    EffectContext,
    EffectDims,
    EffectGeometry,
    EffectRenderTarget,
    EffectTexture,
} from "@vfx-js/core";
import { LIFE_JITTER_MAX, LIFE_JITTER_MIN } from "./_curl-noise.js";
import {
    clampDt,
    hexToRgb,
    QUAD_VERTS,
    sanitizeCount,
    stateSizeFromCount,
} from "./_particle-common.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/particle.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/particle.glsl.js"));

// State texture footprint: 4 internal buffers total (pos persistent =
// 2 internal, color + vel single = 1 each) × stateSize² × 16 B =
// 64 MB at 1024 (RGBA32F) / 32 MB at RGBA16F fallback at the 1M cap.
// color/vel can be single-buffer because only the spawn pass writes
// to them and the other texels persist naturally.

// Per-frame spawn budget. Spawn entries are uploaded to a square data
// texture (vec4 per entry: slotId, uvX, uvY, dirAngle) sampled by the
// point-list spawn pass. dirAngle = theta in [0, 2π) for mouse spawns,
// -1 sentinel for screen spawns (no radial impulse). lifeJitter is
// derived on the GPU via hash. 64×64 = 4096 spawns/frame ≈ 245k
// spawns/sec at 60 fps.
const SPAWN_TEX_SIZE = 64;
const MAX_SPAWNS_PER_FRAME = SPAWN_TEX_SIZE * SPAWN_TEX_SIZE;
// Active mouse if it moved within this window (sec) — otherwise spawn
// only when `params.spawnOnIdle` is set.
const IDLE_THRESHOLD = 0.1;

const SPAWN_TEX_SIZE_VEC: [number, number] = [SPAWN_TEX_SIZE, SPAWN_TEX_SIZE];

// Vertex index per spawn slot. The spawn vertex stage reads it as
// `i32(position)` to pick the entry in uSpawnTex; it also gives
// EffectGeometry a `position` attribute it can count.
const SPAWN_VERTEX_INDICES = new Float32Array(MAX_SPAWNS_PER_FRAME);
for (let i = 0; i < MAX_SPAWNS_PER_FRAME; i++) {
    SPAWN_VERTEX_INDICES[i] = i;
}

export type ParticleParams = {
    /** Max particles. Capped at construction by the state texture size. */
    count: number;
    /** Particles per second emitted within `radius` of the mouse while
     * the mouse is active. */
    birthRate: number;
    /** Particles per second emitted at uniform-random positions across
     * the element. Independent of mouse motion; only gated by visibility
     * and the same alpha-rejection as mouse spawns. */
    screenBirthRate: number;
    /** Base lifespan (sec); actual life is jittered per-particle. */
    life: number;
    /** Curl-noise drift speed (uv/sec, short-axis-normalized) once the
     * emit impulse decays. */
    noiseSpeed: number;
    /** Initial outward speed (uv/sec, short-axis-normalized) applied
     * to mouse-spawned particles — fades to curl-noise drift over
     * `noiseDelay`. Screen-spawned particles ignore this. */
    emitSpeed: number;
    /** Fraction of life (0..1) over which motion smoothstep-blends from
     * the radial impulse at spawn to the curl-noise field. 0 disables
     * the radial phase entirely. */
    noiseDelay: number;
    /** Approximate swirl size in uv units (larger → bigger swirls). */
    noiseScale: number;
    /** Morph rate on the 4th simplex axis (units per second). */
    noiseAnimation: number;
    /** Particle quad size in element px. */
    pointSize: number;
    /** Global alpha multiplier on each particle (0..1). */
    alpha: number;
    /** Spawn radius around the cursor in element px. */
    radius: number;
    /** Life-taper curve exponent (>1 holds full speed longer). */
    speedDecay: number;
    /** Alpha-envelope shape exponent (>1 holds peak alpha longer; <1 sharpens fade). */
    alphaDecay: number;
    /** Fraction of life over which the particle ramps from 0 to peak
     * alpha. Small values (≈0.05) keep the radial-emit phase visible;
     * larger values (≈0.5) restore the slow fade-in look. */
    fadeIn: number;
    /** Reject spawns where src.a is below this. */
    alphaThreshold: number;
    /** Emit even when the mouse is stationary. */
    spawnOnIdle: boolean;
    /** Source element opacity (0..1) shown beneath the particles. */
    srcOpacity: number;
    /** Per-frame trail decay (0..1). Higher = longer trails. */
    trailFade: number;
    /** Depth fog 0..1. */
    fog: number;
    /** Base color blended into particle rgb (hex 0xRRGGBB). */
    color: number;
    /** Mix amount between src color (0) and `color` (1). */
    colorMix: number;
    /** Stamp blend mode. "add" brightens overlaps; "normal" composites
     * with premultiplied-alpha over. */
    blend: "add" | "normal";
};

const DEFAULT_PARAMS: ParticleParams = {
    count: 1024 * 1024,
    birthRate: 30000,
    screenBirthRate: 10000,
    life: 1.0,
    noiseSpeed: 0.3,
    emitSpeed: 1.0,
    noiseDelay: 0.15,
    noiseScale: 1,
    noiseAnimation: 0.3,
    pointSize: 10.0,
    alpha: 1,
    radius: 300,
    speedDecay: 1.0,
    alphaDecay: 5.0,
    fadeIn: 0.05,
    alphaThreshold: 0.05,
    spawnOnIdle: true,
    srcOpacity: 0.0,
    trailFade: 0.75,
    fog: 0.5,
    color: 0xffffff,
    colorMix: 0.0,
    blend: "add",
};

export class ParticleEffect implements Effect {
    #params: ParticleParams;

    /** Read-only view of the current params. Use `setParam(key, value)`
     * to mutate so values like `count` are sanitized. (External tools
     * such as tweakpane bind directly to the underlying object and
     * skip the validation; the type marker is for programmatic use.) */
    get params(): Readonly<ParticleParams> {
        return this.#params;
    }

    #posTex: EffectRenderTarget | null = null;
    #colorTex: EffectRenderTarget | null = null;
    #velTex: EffectRenderTarget | null = null;
    #stampTex: EffectRenderTarget | null = null;
    #trail: EffectRenderTarget | null = null;
    #initialized = false;

    #stateSize: number;
    #stateCapacity: number;

    #spawnUniform = new Float32Array(MAX_SPAWNS_PER_FRAME * 4);
    #spawnTexHandle: EffectTexture | null = null;
    #spawnGeometry: EffectGeometry | null = null;
    #particleGeometry: EffectGeometry | null = null;
    #contextRestoredUnsub: (() => void) | null = null;
    #nextSlot = 0;
    #birthAccumulator = 0;
    #screenBirthAccumulator = 0;
    #lastMouseUv: [number, number] | null = null;
    #lastMoveTime = -Infinity;

    constructor(initial: Partial<ParticleParams> = {}) {
        this.#params = { ...DEFAULT_PARAMS, ...initial };
        this.#params.count = sanitizeCount(this.#params.count);
        this.#stateSize = stateSizeFromCount(this.#params.count);
        this.#stateCapacity = this.#stateSize * this.#stateSize;
    }

    get maxCount(): number {
        return this.#stateCapacity;
    }

    /** Validated bulk setter. Pass any subset of params; bad inputs
     * (NaN / negative `count`, etc) are coerced to valid values
     * before applying. */
    setParam(updates: Partial<ParticleParams>): void {
        const target = this.#params as Record<string, unknown>;
        for (const [k, v] of Object.entries(updates)) {
            if (v === undefined) {
                continue;
            }
            target[k] = k === "count" ? sanitizeCount(v as number) : v;
        }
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
        this.#spawnGeometry = {
            mode: "points",
            attributes: {
                position: { data: SPAWN_VERTEX_INDICES, itemSize: 1 },
            },
        };
        // Spawn entries, row 0 first; uploaded on frames that spawn.
        this.#spawnTexHandle = ctx.createDataTexture(this.#spawnUniform, {
            size: SPAWN_TEX_SIZE_VEC,
            format: "rgba32f",
        });
        // Lost state targets come back blank: seed them again.
        this.#contextRestoredUnsub = ctx.onContextRestored(() => {
            this.#initialized = false;
        });
        this.#prepare(ctx);
    }

    #prepare(ctx: EffectContext): void {
        const pos = this.#posTex;
        const stamp = this.#stampTex;
        const spawnGeometry = this.#spawnGeometry;
        const particleGeometry = this.#particleGeometry;
        if (!pos || !stamp || !spawnGeometry || !particleGeometry) {
            return;
        }
        ctx.prepare({ wgsl: SHADERS.initPos, target: pos });
        ctx.prepare({ wgsl: SHADERS.initZero, target: pos });
        ctx.prepare({ wgsl: SHADERS.advect, target: pos });
        for (const shader of [
            SHADERS.spawnPos,
            SHADERS.spawnColor,
            SHADERS.spawnVel,
        ]) {
            ctx.prepare({
                wgsl: shader,
                geometry: spawnGeometry,
                target: pos,
                blend: "none",
            });
        }
        for (const blend of ["additive", "premultiplied"] as const) {
            ctx.prepare({
                wgsl: SHADERS.particle,
                geometry: particleGeometry,
                target: stamp,
                blend,
            });
        }
        ctx.prepare({ wgsl: SHADERS.trailComposite, target: stamp });
        ctx.prepare({ wgsl: SHADERS.output });
    }

    #allocStateRTs(ctx: EffectContext): void {
        const stateOpts = {
            size: [this.#stateSize, this.#stateSize] as [number, number],
            float: true,
            wrap: "clamp" as const,
            filter: "nearest" as const,
        };
        // pos uses auto-ping-pong (`persistent: true`); advect runs
        // with `swap: false` so the subsequent spawn pass lands in the
        // same internal buffer. color/vel are single-buffer — only the
        // spawn pass writes them, other texels persist naturally.
        this.#posTex = ctx.createRenderTarget({
            ...stateOpts,
            persistent: true,
        });
        this.#colorTex = ctx.createRenderTarget(stateOpts);
        this.#velTex = ctx.createRenderTarget(stateOpts);
    }

    #disposeStateRTs(): void {
        this.#posTex?.dispose();
        this.#colorTex?.dispose();
        this.#velTex?.dispose();
        this.#posTex = null;
        this.#colorTex = null;
        this.#velTex = null;
    }

    render(ctx: EffectContext): void {
        if (
            !this.#posTex ||
            !this.#colorTex ||
            !this.#velTex ||
            !this.#stampTex ||
            !this.#trail ||
            !this.#particleGeometry ||
            !this.#spawnGeometry ||
            !this.#spawnTexHandle
        ) {
            return;
        }

        // Resize state RTs if `params.count` crossed a power-of-two
        // boundary. dispose-then-create keeps peak GPU memory minimal;
        // the init pass below seeds the fresh RTs.
        const newSize = stateSizeFromCount(this.params.count);
        if (newSize !== this.#stateSize) {
            this.#disposeStateRTs();
            this.#stateSize = newSize;
            this.#stateCapacity = newSize * newSize;
            this.#allocStateRTs(ctx);
            this.#nextSlot = 0;
            this.#initialized = false;
        }

        if (!this.#initialized) {
            // posTex's "stale" half gets overwritten on the first
            // advect+swap, so a single init draw is enough. color/vel
            // are single-buffer; one clear gives every dead slot known
            // contents until the spawn pass writes it.
            ctx.draw({ wgsl: SHADERS.initPos, target: this.#posTex });
            ctx.draw({ wgsl: SHADERS.initZero, target: this.#colorTex });
            ctx.draw({ wgsl: SHADERS.initZero, target: this.#velTex });
            this.#initialized = true;
        }

        const dt = clampDt(ctx.deltaTime);
        const elementPixel: [number, number] = [
            ctx.dims.elementPixel[0],
            ctx.dims.elementPixel[1],
        ];
        const stateSizeVec: [number, number] = [
            this.#stateSize,
            this.#stateSize,
        ];

        const nSpawn = this.#scheduleSpawns(ctx, dt, elementPixel);
        if (nSpawn > 0) {
            this.#spawnTexHandle.update();
        }

        // advect skips its swap when a spawn pass follows, so both
        // passes write into the same internal buffer of the persistent
        // posTex. The spawn pass (or advect itself when nSpawn === 0)
        // triggers the per-frame swap.
        const advectSwap = nSpawn === 0;
        ctx.draw({
            wgsl: SHADERS.advect,
            uniforms: {
                posTex: this.#posTex,
                colorTex: this.#colorTex,
                velTex: this.#velTex,
                elementPixel,
                time: ctx.time,
                dt,
                noiseSpeed: this.params.noiseSpeed,
                emitSpeed: this.params.emitSpeed,
                noiseDelay: this.params.noiseDelay,
                noiseScale: this.params.noiseScale,
                noiseAnimation: this.params.noiseAnimation,
                speedDecay: this.params.speedDecay,
                life: this.params.life,
            },
            target: this.#posTex,
            swap: advectSwap,
        });

        if (nSpawn > 0) {
            const spawnUniforms = {
                uSpawnTex: this.#spawnTexHandle,
                uSpawnTexSize: SPAWN_TEX_SIZE_VEC,
                uSpawnCount: nSpawn,
                stateSize: stateSizeVec,
            };
            ctx.draw({
                wgsl: SHADERS.spawnPos,
                geometry: this.#spawnGeometry,
                uniforms: {
                    ...spawnUniforms,
                    src: ctx.src,
                    alphaThreshold: this.params.alphaThreshold,
                },
                target: this.#posTex,
                blend: "none",
            });
            ctx.draw({
                wgsl: SHADERS.spawnColor,
                geometry: this.#spawnGeometry,
                uniforms: {
                    ...spawnUniforms,
                    src: ctx.src,
                    color: hexToRgb(this.params.color),
                    colorMix: this.params.colorMix,
                    lifeJitterRange: [LIFE_JITTER_MIN, LIFE_JITTER_MAX],
                },
                target: this.#colorTex,
                blend: "none",
            });
            ctx.draw({
                wgsl: SHADERS.spawnVel,
                geometry: this.#spawnGeometry,
                uniforms: spawnUniforms,
                target: this.#velTex,
                blend: "none",
            });
        }

        const cap = this.#cap();
        this.#particleGeometry.instanceCount = cap;
        ctx.clear(this.#stampTex);
        ctx.draw({
            wgsl: SHADERS.particle,
            uniforms: {
                posTex: this.#posTex,
                colorTex: this.#colorTex,
                stateSize: stateSizeVec,
                pointSize: this.params.pointSize,
                elementPixel,
                particleCount: cap,
                alpha: this.params.alpha,
                alphaDecay: this.params.alphaDecay,
                fadeIn: this.params.fadeIn,
                fog: this.params.fog,
            },
            geometry: this.#particleGeometry,
            target: this.#stampTex,
            blend:
                this.params.blend === "normal" ? "premultiplied" : "additive",
        });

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
            uniforms: {
                src: ctx.src,
                trail: this.#trail,
                srcOpacity: this.params.srcOpacity,
            },
            target: ctx.target,
        });
    }

    #scheduleSpawns(
        ctx: EffectContext,
        dt: number,
        elementPixel: readonly [number, number],
    ): number {
        // Particle uv runs bottom-up; ctx.mouse is top-left.
        const mouseUv: [number, number] = [
            ctx.mouse[0] / Math.max(1, elementPixel[0]),
            1 - ctx.mouse[1] / Math.max(1, elementPixel[1]),
        ];
        const moved =
            !this.#lastMouseUv ||
            Math.abs(mouseUv[0] - this.#lastMouseUv[0]) > 1e-6 ||
            Math.abs(mouseUv[1] - this.#lastMouseUv[1]) > 1e-6;
        if (moved) {
            this.#lastMoveTime = ctx.time;
        }
        this.#lastMouseUv = mouseUv;

        const visible = ctx.intersection > 0;
        const recent = ctx.time - this.#lastMoveTime < IDLE_THRESHOLD;
        const mouseActive = visible && (recent || this.params.spawnOnIdle);

        // Cap accumulators at the per-frame budget so a birthRate that
        // exceeds MAX_SPAWNS_PER_FRAME × fps doesn't queue indefinitely
        // and bleed spawns past when the user expects (e.g., still
        // emitting after the cursor stops on a high birthRate setting).
        if (mouseActive) {
            this.#birthAccumulator = Math.min(
                this.#birthAccumulator + this.params.birthRate * dt,
                MAX_SPAWNS_PER_FRAME,
            );
        } else {
            this.#birthAccumulator = 0;
        }
        if (visible) {
            this.#screenBirthAccumulator = Math.min(
                this.#screenBirthAccumulator + this.params.screenBirthRate * dt,
                MAX_SPAWNS_PER_FRAME,
            );
        } else {
            this.#screenBirthAccumulator = 0;
        }

        // Mouse takes priority for the per-frame slot budget — when the
        // user is dragging fast we'd rather show that than the ambient.
        const nMouse = Math.min(
            MAX_SPAWNS_PER_FRAME,
            Math.floor(this.#birthAccumulator),
        );
        const nScreen = Math.min(
            MAX_SPAWNS_PER_FRAME - nMouse,
            Math.floor(this.#screenBirthAccumulator),
        );
        this.#birthAccumulator -= nMouse;
        this.#screenBirthAccumulator -= nScreen;
        const total = nMouse + nScreen;
        if (total === 0) {
            return 0;
        }

        const cap = this.#cap();
        const elemPxX = Math.max(1, elementPixel[0]);
        const elemPxY = Math.max(1, elementPixel[1]);
        const buf = this.#spawnUniform;
        let i = 0;
        // .w = theta in [0, 2π) for mouse spawns. The spawnVel pass turns
        // it into a unit (cosθ, sinθ) in pixel space; the advect pass
        // divides by elementPixel for circular symmetry on non-square
        // elements.
        for (; i < nMouse; i++) {
            const r = Math.sqrt(Math.random()) * this.params.radius;
            const theta = Math.random() * Math.PI * 2;
            const dx = Math.cos(theta) * r;
            const dy = Math.sin(theta) * r;

            const o = i * 4;
            buf[o + 0] = this.#nextSlot;
            buf[o + 1] = mouseUv[0] + dx / elemPxX;
            buf[o + 2] = mouseUv[1] + dy / elemPxY;
            buf[o + 3] = theta;
            this.#nextSlot = (this.#nextSlot + 1) % cap;
        }
        // .w = -1 sentinel: no radial impulse (curl-noise only).
        for (let j = 0; j < nScreen; j++, i++) {
            const o = i * 4;
            buf[o + 0] = this.#nextSlot;
            buf[o + 1] = Math.random();
            buf[o + 2] = Math.random();
            buf[o + 3] = -1;
            this.#nextSlot = (this.#nextSlot + 1) % cap;
        }
        return total;
    }

    #cap(): number {
        return Math.max(
            1,
            Math.min(this.#stateCapacity, Math.floor(this.params.count)),
        );
    }

    dispose(): void {
        this.#contextRestoredUnsub?.();
        this.#contextRestoredUnsub = null;
        this.#spawnTexHandle?.dispose();
        this.#spawnTexHandle = null;
        this.#spawnGeometry = null;
        this.#disposeStateRTs();
        this.#stampTex?.dispose();
        this.#trail?.dispose();
        this.#stampTex = null;
        this.#trail = null;
        this.#particleGeometry = null;
        this.#initialized = false;
    }

    outputRect(dims: EffectDims): readonly [number, number, number, number] {
        return dims.canvasRect;
    }
}
