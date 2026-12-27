// A foam of soap bubbles filling an extruded silhouette.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
//
// - The silhouette is read back from the element (`ctx.src` alpha) and
//   turned into a 2D signed distance field; the 3D volume is its
//   extrusion (see `_silhouette.ts`).
// - The bubbles are placed on the CPU (`_bubble-fill.ts`): spheres
//   spread through the volume by Poisson disk sampling, sized by `cellSize`,
//   `roundness` and `cellSizeRandomness`, then smaller spheres in the
//   gaps left between them and along the outline, down to `minSize`.
//   Where spheres overlap, they are cut by their radical plane and share
//   one flat film there (a power diagram); where a sphere is exposed,
//   its own round surface is the film.
// - A soap film is thin, so it does not bend light: each camera ray is
//   straight. Along it, the power of every sphere is t² + b t + k, and
//   t² is the same for all of them, so the cell that owns a point is the
//   lower envelope of the lines b t + k. The films are found exactly,
//   with no marching inside the foam (see `_sphere-foam.ts`, which
//   mirrors the solver in TypeScript, and `sphereSegment` below). The
//   ray walks a uniform grid over the spheres; each grid cell lists
//   every sphere that can reach into it.
// - A film's colour is thin-film interference: a LUT of reflectance by
//   thickness and angle, baked once from the CIE colour matching
//   functions (`_thin-film.ts`). It reflects the same backdrop and box
//   lights as GlassEffect, softened. The films are composited front to
//   back.
import type {
    Effect,
    EffectContext,
    EffectDims,
    EffectRenderTarget,
    EffectTexture,
} from "@vfx-js/core";
import {
    BUBBLE_TEX_W,
    bubbleKernel,
    type FillOptions,
    type FoamData,
} from "./_bubble-fill.js";
import { BUBBLE_KERNEL_SOURCE } from "./_bubble-kernel-source.js";
import { KernelWorker } from "./_kernel-worker.js";
import {
    OrbitCamera,
    type OrbitCameraParams,
    type OrbitCameraView,
} from "./_orbit-camera.js";
import { padOf, padOutputRect } from "./_pad.js";
import {
    BACKDROP_PALETTES,
    type BackdropImageSource,
    type BackdropPaletteName,
    type BackdropPatternName,
    backdropKind,
    clampInt,
    hexToRgb,
    IMAGE_MODE,
    SceneBackdrop,
    ScenePasses,
} from "./_scene3d.js";
import { buildShapeAsync } from "./_shape-worker.js";
import type { ShapeData } from "./_silhouette.js";
import {
    SourceCapture,
    type SourceChannel,
    type SourceReadback,
    sourceChannelOf,
} from "./_source.js";
import { THIN_FILM_LUT_H, THIN_FILM_LUT_W, thinFilmLut } from "./_thin-film.js";
import { wgslChunkModules } from "./_wgsl-module.js";
import { glsl } from "./shaders/bubble.glsl.js";
import {
    BUBBLE_MAX_LAYERS,
    type BubbleMode,
    bubbleKey,
    wgsl,
} from "./shaders/bubble.wgsl.js";

const SHADERS = wgslChunkModules(wgsl, glsl);

/**
 * A {@link BubbleParams.debug} view: texture lookups per pixel
 * (`"cost"`), films shaded (`"layers"`), or each bubble in a flat colour
 * where the ray first meets it (`"cells"`).
 */
export type BubbleDebugView = "off" | "cost" | "layers" | "cells";

/** What the pointer does to a {@link BubbleEffect}. */
export type BubblePointer = "none" | "tilt";

/**
 * Params of {@link BubbleEffect}: the foam's own, and the camera's
 * ({@link OrbitCameraParams}). All are read every frame. The placement
 * params (`depth`, `bevel`, `cellSize`, `cellSizeRandomness`,
 * `roundness`, `seed`, `minSize`) place the bubbles again on the CPU, in
 * a worker, when they change: about 30 ms at the defaults on a desktop,
 * and up to seconds for a deep shape (`depth` 1 or more) or a small
 * `minSize`. `wobble` and `containment` rebuild the grid over them,
 * which is quicker. The last foam is drawn until the new one is ready.
 * Without workers (e.g. a CSP that blocks `blob:` URLs) the page stalls
 * for that long.
 */
export type BubbleParams = OrbitCameraParams & {
    /**
     * Which channel of the element is read as the silhouette: `"alpha"`
     * (where it is opaque; default), `"luminance"` (where it is bright,
     * so the text or the light parts of an opaque image) or `"none"` (the
     * whole element rect). A change reads the element back again, like
     * {@link BubbleEffect.refresh | refresh()}.
     */
    sourceChannel: SourceChannel;
    /**
     * Extrusion depth, relative to the long side of the element (= 2),
     * up to 2. Placement param.
     */
    depth: number;
    /**
     * Radius of the rounded edges of the extruded shape, in the same units
     * as `depth`, up to half of it. The bubbles fill the rounded shape,
     * and a container (`containment`) rounds them off along its edges.
     * Placement param.
     */
    bevel: number;

    /**
     * Size of the big bubbles: their radius is 0.86 of it, in the same
     * units as `depth`. Smaller bubbles fill the gaps between
     * them (see `minSize`). Placement param.
     */
    cellSize: number;
    /**
     * How much the big bubbles' radii vary, 0 (all alike) to 1 (each
     * shrunk by a random share, up to all of it). Placement param.
     */
    cellSizeRandomness: number;
    /**
     * How round the bubbles are, 0 to 1, at the same size: how far apart
     * the big bubbles sit. At 0 they overlap heavily (more of them, cut
     * by flat walls into a polyhedral foam with shallow caps); at 1 their
     * centres are a diameter apart, so they are whole spheres that just
     * touch, with smaller bubbles in the gaps. The filling bubbles cut
     * into their neighbours alike. Placement param.
     */
    roundness: number;
    /** Seed of the random placement. Placement param. */
    seed: number;
    /**
     * The smallest bubbles, as a share of `cellSize`, 0.05 to 1: gaps
     * between the big bubbles, and along the outline, are filled with
     * smaller ones while an empty ball of this size fits. Smaller gives
     * more, smaller bubbles; 1 turns the fill off. Placement param.
     */
    minSize: number;
    /**
     * How much the shape acts as a container, 0 to 1. 0 lets the bubbles
     * poke out of the silhouette (by 0.3 `cellSize` at most) and bulge out of its front
     * and back. Above 0, what pokes out is squashed towards the shape,
     * keeping its roundness: a cap that stood h above the shape stands
     * (1 - containment) h. At 1 the bubbles are pressed flat against the
     * shape, like a foam blown up inside a mould. They are also blown up
     * a little, which closes the smallest gaps and leaves creases
     * between them. Values between 0 and 1 cost a little more than
     * either end.
     */
    containment: number;
    /**
     * Amplitude of the bubbles' slow drift, relative to each bubble's
     * radius, 0 to 0.15: the walls breathe. Changing it rebuilds the
     * grid the shader walks (cheap).
     */
    wobble: number;
    /** Speed of the drift, in cycles per second. */
    speed: number;
    /**
     * Films composited per pixel, front to back, 1 to 16. A ray through
     * n bubbles crosses about n + 1.
     */
    maxLayers: number;

    /**
     * Interference colour, 0 (colourless reflection) to 1 (the full
     * thin-film colours).
     */
    iridescence: number;
    /** Mean thickness of the films, in nm. The colours cycle with it. */
    thickness: number;
    /** Swirls in the thickness, 0 to 1, as a share of `thickness`. */
    thicknessVariation: number;
    /**
     * Drainage, 0 to 1: films are thinner at the top of each bubble and
     * thicker at the bottom, by this share of `thickness`.
     */
    drain: number;
    /** Size of the swirls: noise frequency per cell size. */
    swirlScale: number;
    /** Speed at which the swirls flow down and change, per second. */
    swirlSpeed: number;
    /** Strength of the reflected light, without changing transparency. */
    reflection: number;
    /**
     * The bright white rim of a bubble, 0 to 1. A film seen at a grazing
     * angle reflects much more, in white. 1 is the real film; 0 keeps the
     * interference colours all the way to the edge.
     */
    rim: number;
    /**
     * Colour the soapy water gives the light it scatters (a CSS hex
     * colour). Films seen at a grazing angle, and stacks of them, take it
     * on: the depth cue of a foam.
     */
    tint: string;
    /** How much each film takes on `tint`, 0 to 1. */
    tintStrength: number;
    /**
     * 0 to 1: the bubbles' first faces turn into a matte, softly lit body
     * of `color`. 1 gives opaque balls.
     */
    opacity: number;
    /** Colour of the body that `opacity` blends in (a CSS hex colour). */
    color: string;

    /**
     * Width of the borders on the foam's outside, where two bubbles meet,
     * as a share of `cellSize`, 0 (off) to 0.5: the water gathered there.
     * The film thickens over this width, by 100 nm per 0.01 at the
     * border, so wider borders show more bands of colour. The white line
     * (see `borderHighlight`) is a sharp core about half as wide in all.
     * Walls inside the foam get no border.
     */
    borderWidth: number;
    /**
     * Brightness of the white line along the borders: the light the water
     * gathered there scatters, 0 (off) to 2.
     */
    borderHighlight: number;

    /**
     * The backdrop: a pattern name, or an image (an element, an
     * `ImageBitmap` or a URL). Films reflect it and, with
     * `backdropVisible`, it is drawn behind the foam; otherwise the page
     * shows through it.
     */
    backdrop: BackdropPatternName | BackdropImageSource;
    /** Draw the backdrop behind and around the foam. */
    backdropVisible: boolean;
    /**
     * Reflect the backdrop all around, not only behind: the films facing
     * the viewer reflect it too, in place of the even sky. The lights
     * still add their highlights.
     */
    backdropAround: boolean;
    /** Size of the pattern's features, or of the image. */
    backdropScale: number;
    /** Distance of the backdrop plane behind the shape's centre. */
    backdropDistance: number;
    /** Speed of the pattern, in pattern periods per second. */
    backdropSpeed: number;
    /** The palette of a pattern, as `GlassParams.backdropColors`. */
    backdropColors: BackdropPaletteName | readonly string[];
    /** Share of the second colour of a two-colour palette, 0 to 1. */
    backdropRatio: number;
    /** Softness of the edges between the palette's colours, 0 to 1. */
    backdropSoftness: number;

    /**
     * Brightness of the soft box lights around the shape, and of a dim
     * sky over it, which the films reflect. 0 turns them off.
     */
    lightIntensity: number;
    /** Softness of the lights' edges, 0 to 1. */
    lightSoftness: number;

    /** Render scale, 0.25 to 2. Below 1 is cheaper and softer. */
    resolution: number;
    /** Smooth the remaining stair steps with FXAA. */
    antialias: boolean;
    /**
     * How the foam reacts to the pointer hovering over the page:
     *
     * - `"none"` (default): it doesn't.
     * - `"tilt"`: hover parallax. The shape turns to face the pointer,
     *   up to 20° × {@link OrbitCameraParams.pointerStrength | pointerStrength}
     *   (capped at 90°), reached when the pointer is half a viewport
     *   away from the element's centre.
     *
     * Ignored by still frames. While `"tilt"`, it listens for pointer
     * events on `window` to tell when the pointer leaves the page.
     */
    pointer: BubblePointer;
    /**
     * Padding around the element, in CSS px, or `"fullscreen"` to draw on
     * the whole canvas. Default 100. Use `"fullscreen"` with
     * `cameraOrigin: "viewport"`, where an element off the centre leans out
     * of its rect; it costs full-canvas passes per element.
     */
    pad: number | "fullscreen";
    /**
     * Show a debug view instead of the foam: texture lookups per pixel
     * (`"cost"`: black 0, blue 64, green 128, yellow 192, red 256, white
     * 320 or more), films shaded (`"layers"`, 1.6 per colour step), or
     * the bubbles in flat colours (`"cells"`).
     */
    debug: BubbleDebugView;
};

export type BubbleEffectOptions = {
    /** Freeze time, for deterministic screenshots. */
    still?: boolean;
};

// How much thicker the film gets at a border, in nm per unit of
// borderWidth.
const BORDER_NM_PER_WIDTH = 10000;

const DEFAULT_PARAMS: BubbleParams = {
    sourceChannel: "alpha",
    depth: 0.1,
    bevel: 0.02,
    cellSize: 0.1,
    cellSizeRandomness: 0.25,
    roundness: 0.3,
    seed: 1,
    minSize: 0.25,
    containment: 0,
    wobble: 0.06,
    speed: 0.15,
    maxLayers: 6,
    iridescence: 0.5,
    thickness: 420,
    thicknessVariation: 0.35,
    drain: 0.5,
    swirlScale: 1.2,
    swirlSpeed: 0.12,
    reflection: 1.4,
    rim: 1,
    tint: "#6d8ee8",
    tintStrength: 0.3,
    opacity: 0,
    color: "#2f7fe0",
    borderWidth: 0.06,
    borderHighlight: 0.35,
    backdrop: "none",
    backdropVisible: false,
    backdropAround: false,
    backdropScale: 0.25,
    backdropDistance: 0.6,
    backdropSpeed: 0.15,
    backdropColors: "mono",
    backdropRatio: 0.5,
    backdropSoftness: 0.03,
    lightIntensity: 1.2,
    lightSoftness: 0.8,
    yaw: 20,
    pitch: 11.5,
    orbitAnimation: 11.5,
    orbitSpeed: 3.3,
    fov: 30,
    zoom: 0.75,
    drag: false,
    cameraOrigin: "element",
    pointer: "none",
    pointerStrength: 1,
    resolution: 1,
    antialias: true,
    pad: 100,
    debug: "off",
};

const DEBUG_VIEWS: Record<BubbleDebugView, number> = {
    off: 0,
    cost: 1,
    layers: 2,
    cells: 3,
};
// The depth the fill inside the shape takes to reach its full size, per
// cell size.
const FILL_DEPTH = 0.5;
const WOBBLE_MAX = 0.15;
// The cosine the films' angle is held at with `rim` 0.
const RIM_COS = 0.6;
// Long side of the silhouette read back from the element, in px, and
// the smoothing of its field. The field only places the bubbles, so it
// can be coarser than GlassEffect's.
const BUBBLE_MASK_LONG = 512;
const SMOOTH_RADIUS = 2;
const SMOOTH_PASSES = 2;

function finite(v: number, fallback: number): number {
    return Number.isFinite(v) ? v : fallback;
}

function clamp(v: number, lo: number, hi: number, fallback: number): number {
    return Math.min(Math.max(finite(v, fallback), lo), hi);
}

function colorOf(hex: string, fallback: string): [number, number, number] {
    return hexToRgb(hex, fallback);
}

function modeOf(containment: number): BubbleMode {
    return containment <= 0 ? 0 : containment >= 0.995 ? 1 : 2;
}

// The silhouette's field, filtered.
function shapeTexture(ctx: EffectContext, shape: ShapeData): EffectTexture {
    return ctx.createDataTexture(shape.sdf, {
        size: [shape.sdfW, shape.sdfH],
        format: "rgba16f",
        filter: "linear",
    });
}

// The bubbles and the grid over them, as uploaded.
type Foam = FoamData & {
    key: string;
    textures: EffectTexture[];
    sphereTex: EffectTexture;
    cellTex: EffectTexture;
    indexTex: EffectTexture;
    edgeCellTex: EffectTexture;
    edgeIndexTex: EffectTexture;
    /** The params it was built for: it is drawn with these. */
    params: FoamParams;
    /** The spheres as drifted for the frame (sphereTex's data), and when it was. */
    moved: Float32Array;
    movedTurns: number;
    /** The largest radius. */
    maxR: number;
};

function maxRadius(grid: { count: number; spheres: Float32Array }): number {
    let maxR = 0;
    for (let i = 0; i < grid.count; i++) {
        maxR = Math.max(maxR, grid.spheres[i * 4 + 3]);
    }
    return maxR;
}

// The params the foam depends on, clamped.
type FoamParams = {
    halfDepth: number;
    cellSize: number;
    fill: FillOptions;
    wobble: number;
    containment: number;
};

/**
 * Fills the element's silhouette, extruded into 3D, with a foam of
 * transparent soap bubbles in thin-film colours.
 *
 * ```ts
 * vfx.add(img, { effect: new BubbleEffect({ roundness: 0.7 }) });
 * ```
 *
 * The volume is filled with big spheres spread at random but evenly
 * (`cellSize`), and the gaps they leave, between them and along the
 * outline, with smaller ones down to `minSize`. Where spheres overlap,
 * they are cut by a flat wall they share (a power diagram); where they
 * are exposed, they keep their round outside. `roundness` goes from a
 * flat-walled foam to nearly separate spheres. The films are found
 * exactly along each ray.
 *
 * The silhouette is the element's alpha (or the channel
 * {@link BubbleParams.sourceChannel | sourceChannel} picks), read back
 * when the effect starts and again when the element's aspect ratio
 * changes. Call {@link BubbleEffect.refresh | refresh()} after its
 * content changes. Films do not bend
 * light, so the page shows through the foam, dimmed by what the films
 * reflect; the output is premultiplied over it. With `backdropVisible`,
 * a backdrop is drawn behind the foam instead.
 *
 * The camera ({@link OrbitCameraParams}: `yaw`, `pitch`,
 * `orbitAnimation`, `fov`, …) works as in {@link GlassEffect}, with
 * angles in degrees. Set `drag: true` to orbit it with pointer drags that
 * start on the element, and `pointer: "tilt"` to turn it towards the
 * pointer.
 *
 * All params are read every frame, so you can mutate `params` live. The
 * bubbles are placed on the CPU, again whenever a placement param
 * changes (see {@link BubbleParams}).
 */
export class BubbleEffect implements Effect {
    params: BubbleParams;
    readonly #still: boolean;

    // Reads the silhouette back: when the effect starts, on refresh(),
    // and when the element's aspect ratio changes.
    readonly #source = new SourceCapture({
        longSide: BUBBLE_MASK_LONG,
        onRead: (r, isCurrent) => this.#onRead(r, isCurrent),
    });
    // `sourceChannel` of the last shape read; a change reads it again.
    #channel: SourceChannel | null = null;
    #pending: ShapeData | null = null;
    #shape: ShapeData | null = null;
    // The latest shape read. It takes over once its foam is placed.
    #next: ShapeData | null = null;
    readonly #passes = new ScenePasses();

    #sdfTex: EffectTexture | null = null;
    #lutTex: EffectTexture | null = null;
    #foamData: Foam | null = null;
    // The shader drawn last, by bubbleKey, and its kind of backdrop. A new
    // one takes over once its pipeline is ready.
    #shaderKey: string | null = null;
    #shaderKind = 0;
    // Places the bubbles off the page's thread, where it can. Made when
    // first needed (again after dispose()).
    #kernel: KernelWorker | null = null;
    // One job at a time: while it runs, param changes wait, and when it
    // comes back the next frame asks for the foam of the params then. A
    // reply is drawn even if the params moved on (a step closer), unless
    // the shape changed under it. The token drops replies after dispose().
    #foamBusy = false;
    #foamReady: {
        key: string;
        version: number;
        data: FoamData;
        params: FoamParams;
    } | null = null;
    // The key whose job or upload failed, so it is not asked again every
    // frame.
    #foamFailed: string | null = null;
    #foamToken = 0;
    // The shape and fill the kernel placed bubbles for last: it keeps that
    // placement, so the next job with the same pair need not send the SDF.
    #placedKey: string | null = null;
    // Bumped by each new shape, so its foam is placed again.
    #shapeVersion = 0;
    readonly #backdrop = new SceneBackdrop(BACKDROP_PALETTES, DEFAULT_PARAMS);

    #time = 0;
    // The drift and the swirl so far: a change of speed only changes
    // their rate from then on.
    #driftTurns = 0;
    #swirlOffset = 0;
    // Drags, the "tilt", and the window listeners while `drag` is on or
    // `pointer` is "tilt".
    readonly #camera = new OrbitCamera(DEFAULT_PARAMS);
    #unsubRestored: (() => void) | null = null;

    constructor(
        initial: Partial<BubbleParams> = {},
        opts: BubbleEffectOptions = {},
    ) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
        this.#still = opts.still ?? false;
    }

    setParams(updates: Partial<BubbleParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        this.#passes.prepare(ctx);
        this.#unsubRestored = ctx.onContextRestored(() => {
            // Data textures upload their arrays again by themselves. A
            // readback in flight was rejected; start it over.
            this.#source.contextRestored();
        });
    }

    outputRect(dims: EffectDims): readonly [number, number, number, number] {
        return padOutputRect(padOf(this.params.pad, DEFAULT_PARAMS.pad), dims);
    }

    render(ctx: EffectContext): void {
        if (
            this.#source.phase === "idle" &&
            this.#channel !== null &&
            sourceChannelOf(this.params.sourceChannel) !== this.#channel
        ) {
            this.#source.refresh();
        }
        this.#source.update(ctx);
        // A new shape waits for its foam, then replaces the current one.
        if (this.#pending) {
            this.#next = this.#pending;
            this.#pending = null;
            this.#shapeVersion++;
        }
        this.#backdrop.update(ctx, this.params);
        if (!this.#still) {
            const dt = Math.min(ctx.deltaTime, 0.1);
            const p = this.params;
            const d = DEFAULT_PARAMS;
            this.#time += dt;
            this.#driftTurns += dt * Math.max(finite(p.speed, d.speed), 0);
            this.#swirlOffset += dt * finite(p.swirlSpeed, d.swirlSpeed);
        }
        const cam = this.#camera.update(this.params, {
            time: this.#time,
            dt: this.#still ? 0 : ctx.deltaTime,
            dims: ctx.dims,
            outputRect: padOutputRect(
                padOf(this.params.pad, DEFAULT_PARAMS.pad),
                ctx.dims,
            ),
            mouse: ctx.mouse,
            mouseViewport: ctx.mouseViewport,
            pixelRatio: ctx.pixelRatio,
            live: !this.#still,
            tilt: this.params.pointer === "tilt",
        });
        const scene = this.#draw(ctx, cam);
        this.#passes.output(ctx, scene, {
            pad: padOf(this.params.pad, DEFAULT_PARAMS.pad),
            antialias: this.params.antialias,
            raw: this.#debugView() !== 0,
        });
    }

    #debugView(): number {
        return DEBUG_VIEWS[this.params.debug] ?? 0;
    }

    // The params, clamped to what the shader can take, and what follows
    // from them.
    // The resolved params and their keys, made again only when an input
    // changes, so a still frame allocates nothing.
    readonly #keyIn = new Float64Array(10);
    readonly #keyLast = new Float64Array(10).fill(Number.NaN);
    #keys: { r: FoamParams; placeKey: string; key: string } | null = null;
    #foamKeys(): { r: FoamParams; placeKey: string; key: string } {
        const p = this.params;
        const a = this.#keyIn;
        a[0] = this.#shapeVersion;
        a[1] = p.depth;
        a[2] = p.bevel;
        a[3] = p.cellSize;
        a[4] = p.roundness;
        a[5] = p.cellSizeRandomness;
        a[6] = p.seed;
        a[7] = p.minSize;
        a[8] = p.wobble;
        a[9] = p.containment;
        const last = this.#keyLast;
        let same = this.#keys !== null;
        for (let i = 0; same && i < a.length; i++) {
            same = Object.is(a[i], last[i]);
        }
        if (same && this.#keys) {
            return this.#keys;
        }
        last.set(a);
        const r = this.#resolved();
        const f = r.fill;
        const placeKey = `${this.#shapeVersion}|${f.halfDepth}|${f.bevel}|${f.cellSize}|${f.roundness}|${f.cellSizeRandomness}|${f.seed}|${f.minSize}`;
        this.#keys = {
            r,
            placeKey,
            key: `${placeKey}|${r.wobble}|${r.containment}`,
        };
        return this.#keys;
    }

    #resolved(): FoamParams {
        const p = this.params;
        const d = DEFAULT_PARAMS;
        const halfDepth = clamp(p.depth / 2, 0.005, 1, d.depth / 2);
        const cellSize = Math.max(finite(p.cellSize, d.cellSize), 0.02);
        const fill: FillOptions = {
            halfDepth,
            bevel: clamp(p.bevel, 0, halfDepth, Math.min(d.bevel, halfDepth)),
            cellSize,
            roundness: clamp(p.roundness, 0, 1, d.roundness),
            cellSizeRandomness: clamp(
                p.cellSizeRandomness,
                0,
                1,
                d.cellSizeRandomness,
            ),
            seed: clampInt(p.seed, 0, 0x7fffffff, d.seed),
            minSize: clamp(p.minSize, 0.05, 1, d.minSize),
        };
        const wobble = clamp(p.wobble, 0, WOBBLE_MAX, d.wobble);
        return {
            halfDepth,
            cellSize,
            fill,
            wobble,
            containment: clamp(p.containment, 0, 1, d.containment),
        };
    }

    // The borders, in world units; a width of 0 skips them in the shader.
    #borderUniforms(cellSize: number) {
        const p = this.params;
        const d = DEFAULT_PARAMS;
        const highlight = clamp(p.borderHighlight, 0, 2, d.borderHighlight);
        const share = clamp(p.borderWidth, 0, 0.5, d.borderWidth);
        return {
            borderWidth: share * cellSize,
            borderHighlight: highlight,
            // More water: a wider border and a thicker film at it.
            borderThickness: share * BORDER_NM_PER_WIDTH,
        };
    }

    // The bubbles for the params, placed by the kernel (in a worker where
    // it can) whenever the shape or a param it depends on changes. Until
    // the new foam comes back, the last one is drawn.
    #foam(ctx: EffectContext): Foam | null {
        const ready = this.#foamReady;
        if (ready) {
            this.#foamReady = null;
            if (
                ready.version === this.#shapeVersion &&
                !this.#adopt(ctx, ready)
            ) {
                this.#foamFailed = ready.key;
            }
        }
        const shape = this.#next ?? this.#shape;
        if (!shape) {
            return null;
        }
        const { r, placeKey, key } = this.#foamKeys();
        const version = this.#shapeVersion;
        if (
            !this.#foamBusy &&
            this.#foamData?.key !== key &&
            this.#foamFailed !== key
        ) {
            this.#foamBusy = true;
            const token = this.#foamToken;
            this.#kernel ??= new KernelWorker(
                bubbleKernel as never,
                BUBBLE_KERNEL_SOURCE,
            );
            const sendShape = placeKey !== this.#placedKey;
            this.#kernel
                .run<FoamData>("buildFoam", {
                    shape: sendShape
                        ? {
                              sdf: shape.sdf,
                              sdfW: shape.sdfW,
                              sdfH: shape.sdfH,
                              sdfRect: shape.sdfRect,
                          }
                        : undefined,
                    shapeKey: version,
                    fill: r.fill,
                    wobble: r.wobble,
                    containment: r.containment,
                })
                .then(
                    (data) => {
                        if (token === this.#foamToken) {
                            this.#foamBusy = false;
                            this.#placedKey = placeKey;
                            this.#foamReady = { key, version, data, params: r };
                        }
                    },
                    (e) => {
                        if (token === this.#foamToken) {
                            this.#foamBusy = false;
                            this.#placedKey = null;
                            if (!sendShape) {
                                // The kernel lost its placement (its worker
                                // died): send the shape next frame.
                                return;
                            }
                            this.#foamFailed = key;
                            console.warn(
                                "[VFX-JS] BubbleEffect could not place its bubbles:",
                                e,
                            );
                        }
                    },
                );
        }
        return this.#foamData;
    }

    // Switch to a foam that came back, and to the shape it was placed in.
    // False when a texture could not be made; the last foam stays.
    #adopt(
        ctx: EffectContext,
        ready: { key: string; data: FoamData; params: FoamParams },
    ): boolean {
        const next = this.#next;
        let sdf: EffectTexture | null = null;
        try {
            sdf = next ? shapeTexture(ctx, next) : null;
            const foam = this.#uploadFoam(
                ctx,
                ready.key,
                ready.data,
                ready.params,
            );
            this.#freeFoam();
            this.#foamData = foam;
        } catch (e) {
            sdf?.dispose();
            console.warn(
                "[VFX-JS] BubbleEffect could not upload its bubbles:",
                e,
            );
            return false;
        }
        if (next && sdf) {
            this.#sdfTex?.dispose();
            this.#sdfTex = sdf;
            this.#shape = next;
            this.#next = null;
        }
        return true;
    }

    #uploadFoam(
        ctx: EffectContext,
        key: string,
        data: FoamData,
        params: FoamParams,
    ): Foam {
        const { grid } = data;
        const edgeGrid = data.edgeGrid ?? grid;
        // The spheres drift, so their texture holds a copy to move.
        const moved = grid.sphereData.slice();
        const layers: [Float32Array, number][] = [
            [moved, grid.sphereTexH],
            [grid.cellData, grid.cellTexH],
            [grid.index, grid.indexTexH],
        ];
        if (edgeGrid !== grid) {
            layers.push(
                [edgeGrid.cellData, edgeGrid.cellTexH],
                [edgeGrid.index, edgeGrid.indexTexH],
            );
        }
        const textures: EffectTexture[] = [];
        try {
            for (const [data, h] of layers) {
                textures.push(
                    ctx.createDataTexture(data, {
                        size: [BUBBLE_TEX_W, h],
                        format: "rgba32f",
                    }),
                );
            }
        } catch (e) {
            for (const tex of textures) {
                tex.dispose();
            }
            throw e;
        }
        return {
            ...data,
            key,
            textures,
            sphereTex: textures[0],
            cellTex: textures[1],
            indexTex: textures[2],
            edgeCellTex: textures[edgeGrid === grid ? 1 : 3],
            edgeIndexTex: textures[edgeGrid === grid ? 2 : 4],
            params,
            moved,
            movedTurns: Number.NaN,
            maxR: maxRadius(grid),
        };
    }

    // Drift the spheres and upload them: a slow wander of length <= wobble
    // times the radius, from a random phase per sphere.
    #move(foam: Foam): void {
        const wobble = foam.params.wobble;
        // Without wobble the spheres stay as uploaded.
        if (wobble <= 0 || foam.movedTurns === this.#driftTurns) {
            return;
        }
        foam.movedTurns = this.#driftTurns;
        const src = foam.grid.sphereData;
        const out = foam.moved;
        const f = foam.drift;
        const w = Math.PI * 2 * this.#driftTurns;
        for (let i = 0; i < foam.grid.count; i++) {
            const amp = wobble * src[i * 4 + 3] * 0.5774;
            for (let a = 0; a < 3; a++) {
                const phase = w * f[i * 6 + a] + Math.PI * 2 * f[i * 6 + 3 + a];
                out[i * 4 + a] = src[i * 4 + a] + amp * Math.sin(phase);
            }
        }
        foam.sphereTex.update();
    }

    // The thin-film colours, uploaded when first needed.
    #lut(ctx: EffectContext): EffectTexture {
        this.#lutTex ??= ctx.createDataTexture(thinFilmLut(), {
            size: [THIN_FILM_LUT_W, THIN_FILM_LUT_H],
            format: "rgba16f",
            filter: "linear",
        });
        return this.#lutTex;
    }

    #freeFoam(): void {
        for (const tex of this.#foamData?.textures ?? []) {
            tex.dispose();
        }
        this.#foamData = null;
    }

    #draw(ctx: EffectContext, cam: OrbitCameraView): EffectRenderTarget | null {
        const p = this.params;
        const d = DEFAULT_PARAMS;
        const scene = this.#passes.scene(
            ctx,
            padOf(p.pad, DEFAULT_PARAMS.pad),
            p.resolution,
        );
        if (scene && this.#shaderKey === null) {
            // Build the first shader while the bubbles are placed.
            const mode = modeOf(this.#foamKeys().r.containment);
            ctx.prepare({
                wgsl: SHADERS[bubbleKey(mode, backdropKind(p.backdrop))],
                target: scene,
            });
        }
        const foam = this.#foam(ctx);
        const shape = this.#shape;
        const sdfTex = this.#sdfTex;
        const lutTex = this.#lut(ctx);
        const [, , ow, oh] = padOutputRect(
            padOf(p.pad, DEFAULT_PARAMS.pad),
            ctx.dims,
        );
        if (!foam || !shape || !sdfTex || !scene || ow <= 0 || oh <= 0) {
            return null;
        }
        const t = this.#time;
        const r = foam.params;
        // The cells may be larger than asked, to fit the shape.
        const cellSize = foam.fill.cellSize;
        const grid = foam.grid;
        const maxR = foam.maxR;
        // How far any sphere reaches out of the shape, drift included,
        // with a margin for the field's filtering.
        const reach =
            foam.fill.reach + foam.grow + r.wobble * maxR + 0.02 * cellSize;
        this.#move(foam);
        const containment = r.containment;
        const mode = modeOf(containment);
        const kind = backdropKind(p.backdrop);
        const backdrop = this.#backdrop.uniforms(
            p,
            t,
            r.halfDepth + reach,
            sdfTex,
        );
        // A new shader takes over once it is ready; until then the last
        // one draws, with its own kind of backdrop.
        const want = bubbleKey(mode, kind);
        if (
            this.#shaderKey !== want &&
            ctx.prepare({ wgsl: SHADERS[want], target: scene })
        ) {
            this.#shaderKey = want;
            this.#shaderKind = kind;
        }
        if (this.#shaderKey === null) {
            return null;
        }
        if (this.#shaderKind !== kind) {
            backdrop.backdropMode =
                this.#shaderKind === IMAGE_MODE ? 0 : this.#shaderKind;
        }

        ctx.draw({
            wgsl: SHADERS[this.#shaderKey],
            uniforms: {
                sdfTex,
                sdfRect: shape.sdfRect,
                halfDepth: r.halfDepth,
                rounding: r.fill.bevel ?? 0,
                shapeHalf: shape.shapeHalf,
                boxMargin: reach,
                viewRot: cam.viewRot,
                camDist: cam.camDist,
                focalPx: cam.focalPx,
                eye: [cam.eye[0], cam.eye[1]],
                principalPx: cam.principalPx,
                bufferPx: [ow, oh],
                pixelSize: ow / scene.width,
                maxLayers: clampInt(
                    p.maxLayers,
                    1,
                    BUBBLE_MAX_LAYERS,
                    d.maxLayers,
                ),
                seed: r.fill.seed,
                cellSize,
                sphereTex: foam.sphereTex,
                cellTex: foam.cellTex,
                indexTex: foam.indexTex,
                gridOrigin: grid.origin,
                gridCell: grid.cell,
                gridDims: grid.dims,
                edgeCellTex: foam.edgeCellTex,
                edgeIndexTex: foam.edgeIndexTex,
                edgeOrigin: (foam.edgeGrid ?? grid).origin,
                edgeCell: (foam.edgeGrid ?? grid).cell,
                edgeDims: (foam.edgeGrid ?? grid).dims,
                reachMax: reach,
                clipOff: (1 - containment) * reach,
                warpK: containment / Math.max(1 - containment, 1e-3),
                fillG: foam.fillG,
                fillDepth: FILL_DEPTH * cellSize,
                filmLut: lutTex,
                iridescence: clamp(p.iridescence, 0, 1, d.iridescence),
                thickness: Math.max(finite(p.thickness, d.thickness), 0),
                thicknessVariation: clamp(
                    p.thicknessVariation,
                    0,
                    1,
                    d.thicknessVariation,
                ),
                drain: clamp(p.drain, 0, 1, d.drain),
                swirlScale: Math.max(finite(p.swirlScale, d.swirlScale), 0),
                swirlOffset: this.#swirlOffset,
                reflection: Math.max(finite(p.reflection, d.reflection), 0),
                backdropAround: p.backdropAround ? 1 : 0,
                rimCos: RIM_COS * (1 - clamp(p.rim, 0, 1, d.rim)),
                tint: colorOf(p.tint, d.tint),
                tintStrength: clamp(p.tintStrength, 0, 1, d.tintStrength),
                opacity: clamp(p.opacity, 0, 1, d.opacity),
                bodyColor: colorOf(p.color, d.color),
                ...this.#borderUniforms(cellSize),
                ...backdrop,
                debugView: this.#debugView(),
            },
            target: scene,
        });
        return scene;
    }

    /**
     * Capture the element's silhouette again, for when its content
     * changed: an image's `src` swapped, a text edit. For an `<img>`,
     * call it after `vfx.update(img)` has reloaded the image.
     *
     * The foam keeps the current shape until the new one has been read
     * back (a few frames later), then switches to it and places its
     * bubbles again. A change of the element's aspect ratio is
     * recaptured automatically once its size settles; a change of size
     * alone needs none.
     *
     * Safe to call at any time and any number of times; a call while a
     * capture is pending restarts it, so the latest content wins.
     */
    refresh(): void {
        this.#source.refresh();
    }

    // Build the shape from the element read back. False when the
    // silhouette is empty, to try again later.
    // Build the shape from the element read back, in the worker. False
    // when the silhouette is empty, to try again later.
    async #onRead(
        r: SourceReadback,
        isCurrent: () => boolean,
    ): Promise<boolean> {
        const channel = sourceChannelOf(this.params.sourceChannel);
        const built = await buildShapeAsync({
            pixels: r.pixels,
            mw: r.width,
            mh: r.height,
            channel,
            aspect: r.aspect,
            smoothRadius: SMOOTH_RADIUS,
            smoothPasses: SMOOTH_PASSES,
            spawn: false,
        });
        if (!built) {
            return false;
        }
        if (!isCurrent()) {
            return true; // dropped by the capture anyway
        }
        this.#pending = built;
        this.#channel = channel;
        return true;
    }

    dispose(): void {
        this.#camera.dispose();
        this.#unsubRestored?.();
        this.#unsubRestored = null;
        this.#sdfTex?.dispose();
        this.#lutTex?.dispose();
        this.#sdfTex = null;
        this.#lutTex = null;
        this.#freeFoam();
        this.#kernel?.dispose();
        this.#kernel = null;
        this.#foamToken++;
        this.#foamBusy = false;
        this.#placedKey = null;
        this.#foamReady = null;
        this.#foamFailed = null;
        this.#backdrop.dispose();
        this.#shaderKey = null;
        this.#passes.dispose();
        this.#shape = null;
        this.#next = null;
        this.#pending = null;
        // Start over like a new instance if it is added again.
        this.#source.reset();
        this.#channel = null;
    }
}
