// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
// Threshold pixel sort: 3-pass (downsample → rank → gather). Scans each
// row/column for runs whose `key` falls in the `range` band and reorders them
// by `key`.
import type {
    Effect,
    EffectContext,
    EffectRenderTarget,
    EffectTexture,
} from "@vfx-js/core";
import { captureContent, prepareCapture } from "./_capture.js";
import { wgslModules } from "./_wgsl-module.js";
import { wgsl } from "./shaders/pixelsort.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/pixelsort.glsl.js"));

// Sort direction → shader (axis, direction) uniforms.
// axis 0 = horizontal scan, 1 = vertical scan; direction picks which end of
// each segment the bright pixels gather toward.
// Which set of passes a frame draws.
type SortMode = "bypass" | "flat" | "rotated";

function sortMode(angle: number, bypass: boolean): SortMode {
    if (bypass) {
        return "bypass";
    }
    return angle === 0 ? "flat" : "rotated";
}

const DIRECTIONS = {
    right: { axis: 0, direction: 0 },
    left: { axis: 0, direction: 1 },
    down: { axis: 1, direction: 1 },
    up: { axis: 1, direction: 0 },
} as const;

export type PixelSortDirection = "up" | "down" | "left" | "right";
export type PixelSortKey = "luminance" | "r" | "g" | "b" | "hue" | "saturation";

const KEY_MODE: Record<PixelSortKey, number> = {
    luminance: 0,
    r: 1,
    g: 2,
    b: 3,
    hue: 4,
    saturation: 5,
};

export type PixelSortParams = {
    /** Sort band `[lo, hi]` in [0,1]. Only pixels whose `key` lands inside are sorted. */
    range: [number, number];
    /** Number of cells the sort axis is divided into. Higher = finer sort. */
    sortRes: number;
    /** Channel ranked within each bright run. */
    key: PixelSortKey;
    /** Which end of a run the bright pixels gather toward. */
    direction: PixelSortDirection;
    /**
     * Sort axis rotation in degrees. Non-zero wraps the sort in a
     * rotate-in / rotate-out pass pair so the streaks run at any angle.
     */
    angle: number;
    /** Skip the sort and pass the source through (premultiplied). */
    bypass: boolean;
};

const DEFAULT_PARAMS: PixelSortParams = {
    range: [0, 1],
    sortRes: 128,
    key: "luminance",
    direction: "up",
    angle: 0,
    bypass: false,
};

/**
 * Threshold-based pixel sort. Scans each row/column for runs whose `key`
 * falls in the `range` band and reorders the run by `key`. Set `angle` to
 * sort along an arbitrary direction. Mutate `params` directly or via
 * `setParams`.
 *
 * Ported from "20170723_pixelSorter" by FMS_Cat:
 * https://www.shadertoy.com/view/XsBfRG
 */
export class PixelSortEffect implements Effect {
    params: PixelSortParams;

    #lowRT: EffectRenderTarget | null = null;
    #rankRT: EffectRenderTarget | null = null;
    // Bounding-box buffers, allocated only while `angle` is non-zero.
    #rotRT: EffectRenderTarget | null = null;
    #sortedRT: EffectRenderTarget | null = null;
    #w = 0;
    #h = 0;
    #angle = 0;
    #bw = 0;
    #bh = 0;
    #lowW = 0;
    #lowH = 0;
    // The angle and bypass drawn now. They follow `params` once the
    // shaders they need are ready, so a switch never drops a frame.
    #drawAngle: number;
    #drawBypass: boolean;
    #readyModes = new Set<SortMode>();
    // 1x1 targets to prepare pipelines for each target format.
    #standIns: { rgba8: EffectRenderTarget; float: EffectRenderTarget } | null =
        null;

    constructor(initial: Partial<PixelSortParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
        // Own the tuple: the spread above shares the source array, so clone it
        // to keep in-place `range[0]` writes from leaking across instances.
        this.params.range = [...this.params.range];
        this.#drawAngle = this.params.angle;
        this.#drawBypass = this.params.bypass;
    }

    // Prepare only what the current params draw: compiling every variant
    // up front is slow on WebGL.
    init(ctx: EffectContext): void {
        this.#drawAngle = this.params.angle;
        this.#drawBypass = this.params.bypass;
        this.#prepare(ctx, sortMode(this.#drawAngle, this.#drawBypass));
    }

    update(ctx: EffectContext): void {
        const { angle, bypass } = this.params;
        if (this.#prepare(ctx, sortMode(angle, bypass))) {
            this.#drawAngle = angle;
            this.#drawBypass = bypass;
        }
    }

    // Whether the shaders for this mode are ready.
    #prepare(ctx: EffectContext, mode: SortMode): boolean {
        if (this.#readyModes.has(mode)) {
            return true;
        }
        // Pipelines depend on the target format, so prepare them on
        // stand-in targets; the real ones depend on the element size.
        this.#standIns ??= {
            rgba8: ctx.createRenderTarget({ size: [1, 1] }),
            float: ctx.createRenderTarget({ size: [1, 1], float: true }),
        };
        const { rgba8, float } = this.#standIns;
        let ready: boolean;
        if (mode === "bypass") {
            ready = ctx.prepare({ wgsl: SHADERS.bypass });
        } else if (mode === "flat") {
            ready = [
                prepareCapture(ctx, rgba8),
                ctx.prepare({ wgsl: SHADERS.rank, target: float }),
                ctx.prepare({ wgsl: SHADERS.gather }),
            ].every(Boolean);
        } else {
            ready = [
                ctx.prepare({ wgsl: SHADERS.rotateIn, target: rgba8 }),
                ctx.prepare({ wgsl: SHADERS.copy, target: rgba8 }),
                ctx.prepare({ wgsl: SHADERS.rank, target: float }),
                ctx.prepare({ wgsl: SHADERS.gather, target: rgba8 }),
                ctx.prepare({ wgsl: SHADERS.rotateOut }),
            ].every(Boolean);
        }
        if (ready) {
            this.#readyModes.add(mode);
        }
        return ready;
    }

    setParams(partial: Partial<PixelSortParams>): void {
        Object.assign(this.params, partial);
        if (partial.range) {
            this.params.range = [...partial.range];
        }
    }

    #disposeTargets(): void {
        this.#lowRT?.dispose();
        this.#rankRT?.dispose();
        this.#rotRT?.dispose();
        this.#sortedRT?.dispose();
        this.#lowRT = null;
        this.#rankRT = null;
        this.#rotRT = null;
        this.#sortedRT = null;
    }

    #ensureSize(ctx: EffectContext): void {
        const [w, h] = ctx.dims.elementPixel;
        const { axis } = DIRECTIONS[this.params.direction];
        const angle = this.#drawAngle;
        const low = this.params.sortRes;
        // Bounding box that fully contains the input rotated by `angle`.
        let bw = w;
        let bh = h;
        if (angle !== 0) {
            const r = (angle * Math.PI) / 180;
            const c = Math.abs(Math.cos(r));
            const s = Math.abs(Math.sin(r));
            bw = Math.ceil(w * c + h * s);
            bh = Math.ceil(w * s + h * c);
        }
        // Sort-axis resolution. `sortRes` is calibrated against the element; the
        // rotated buffer is the larger bounding box, so scale by box/element to
        // keep the same cell size in source pixels — otherwise the sort runs
        // coarser than at angle 0 and the streak boundaries stair-step.
        const sortLow =
            axis === 0
                ? Math.max(1, Math.round((low * bw) / w))
                : Math.max(1, Math.round((low * bh) / h));
        const lowW = axis === 0 ? sortLow : bw;
        const lowH = axis === 0 ? bh : sortLow;
        if (
            this.#w === w &&
            this.#h === h &&
            this.#angle === angle &&
            this.#lowW === lowW &&
            this.#lowH === lowH
        ) {
            return;
        }
        this.#disposeTargets();
        this.#w = w;
        this.#h = h;
        this.#angle = angle;
        this.#bw = bw;
        this.#bh = bh;
        this.#lowW = lowW;
        this.#lowH = lowH;
        this.#lowRT = ctx.createRenderTarget({
            size: [lowW, lowH],
            filter: "nearest",
        });
        this.#rankRT = ctx.createRenderTarget({
            size: [lowW, lowH],
            filter: "nearest",
            float: true,
        });
        if (angle !== 0) {
            this.#rotRT = ctx.createRenderTarget({ size: [bw, bh] });
            this.#sortedRT = ctx.createRenderTarget({ size: [bw, bh] });
        }
    }

    render(ctx: EffectContext): void {
        this.#ensureSize(ctx);
        if (this.#drawBypass || !this.#lowRT || !this.#rankRT) {
            ctx.draw({
                wgsl: SHADERS.bypass,
                uniforms: { src: ctx.src },
                target: ctx.target,
            });
            return;
        }
        const { axis, direction } = DIRECTIONS[this.params.direction];
        const lowSize = [this.#lowW, this.#lowH];
        const [rangeLo, rangeHi] = this.params.range;
        const keyMode = KEY_MODE[this.params.key];
        const [w, h] = ctx.dims.elementPixel;

        // angle != 0 → rotate the input into a bounding-box buffer, sort
        // there, then rotate the result back. The sort passes are identical
        // either way; only their source/target buffers change.
        const rotRT = this.#rotRT;
        const sortedRT = this.#sortedRT;
        const rotated =
            this.#drawAngle !== 0 && rotRT !== null && sortedRT !== null;
        let sortHi: EffectTexture | EffectRenderTarget = ctx.src;
        let sortTarget = ctx.target;
        let rot = [1, 0];
        let boxSize = [w, h];
        if (rotated) {
            // Negate so positive `angle` tilts the streaks clockwise on
            // screen: rotate-in maps by -angle, rotate-out by +angle.
            const r = (-this.#drawAngle * Math.PI) / 180;
            rot = [Math.cos(r), Math.sin(r)];
            boxSize = [this.#bw, this.#bh];
            ctx.draw({
                wgsl: SHADERS.rotateIn,
                uniforms: { src: ctx.src, srcSize: [w, h], boxSize, rot },
                target: rotRT,
            });
            sortHi = rotRT;
            sortTarget = sortedRT;
        }

        if (rotated && rotRT !== null) {
            ctx.draw({
                wgsl: SHADERS.copy,
                uniforms: { src: rotRT },
                target: this.#lowRT,
            });
        } else {
            captureContent(ctx, this.#lowRT);
        }
        // Rotated path: the sort masks out the bounding-box padding by
        // coordinate (insideSrc), keeping the run boundary exact and
        // decoupled from threshold.
        const masked = rotated ? 1 : 0;
        const imgSize = [w, h];
        ctx.draw({
            wgsl: SHADERS.rank,
            uniforms: {
                src: this.#lowRT,
                lowSize,
                threshold: rangeLo,
                thresholdHigh: rangeHi,
                keyMode,
                direction,
                axis,
                masked,
                boxSize,
                imgSize,
                rot,
            },
            target: this.#rankRT,
        });
        ctx.draw({
            wgsl: SHADERS.gather,
            uniforms: {
                src: this.#lowRT,
                srcHi: sortHi,
                rankTex: this.#rankRT,
                lowSize,
                threshold: rangeLo,
                thresholdHigh: rangeHi,
                keyMode,
                direction,
                axis,
                masked,
                boxSize,
                imgSize,
                rot,
            },
            target: sortTarget,
        });

        if (rotated) {
            ctx.draw({
                wgsl: SHADERS.rotateOut,
                uniforms: { src: sortedRT, srcSize: [w, h], boxSize, rot },
                target: ctx.target,
            });
        }
    }

    dispose(): void {
        this.#disposeTargets();
        this.#w = 0;
        this.#h = 0;
        this.#angle = 0;
        this.#bw = 0;
        this.#bh = 0;
        this.#lowW = 0;
        this.#lowH = 0;
        this.#standIns?.rgba8.dispose();
        this.#standIns?.float.dispose();
        this.#standIns = null;
        this.#readyModes.clear();
    }
}
