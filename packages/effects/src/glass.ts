// Dispersive glass in the shape of an extruded silhouette.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
//
// 1. The silhouette is read back from the element (`ctx.src` alpha, or
//    the channel `sourceChannel` picks) and turned into a 2D signed
//    distance field; the 3D shape is its analytic extrusion (see
//    `_silhouette.ts`).
// 2. One fragment shader sphere-traces the shape from the camera, then
//    follows the refracted ray inside it: total internal reflections
//    bounce, and the ray leaves where it can refract out.
// 3. Dispersion: the inside is traced `paths` times, each with its own
//    index of refraction. The spectrum is `samples` wavelengths; the exit
//    ray of each is interpolated between the two nearest traced paths.
//    With `samples == paths` nothing is interpolated, which is the classic
//    "three glass shaders, one per channel" look.
// 4. An exit ray sees a backdrop plane behind the shape (a procedural
//    pattern or an image) and a few soft box lights around it.
import type {
    Effect,
    EffectContext,
    EffectDims,
    EffectRenderTarget,
    EffectTexture,
} from "@vfx-js/core";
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
    num,
    SceneBackdrop,
    ScenePasses,
} from "./_scene3d.js";
import { buildReliefAsync, buildShapeAsync } from "./_shape-worker.js";
import { reliefRadius, type ShapeData } from "./_silhouette.js";
import {
    SourceCapture,
    type SourceChannel,
    type SourceReadback,
    sourceChannelOf,
} from "./_source.js";
import { wgslChunkModules } from "./_wgsl-module.js";
import { glsl } from "./shaders/glass.glsl.js";
import {
    GLASS_MAX_BOUNCES,
    GLASS_MAX_PATHS,
    GLASS_MAX_SAMPLES,
    glassKey,
    wgsl,
} from "./shaders/glass.wgsl.js";

const SHADERS = wgslChunkModules(wgsl, glsl);

/**
 * A {@link GlassParams.debug} view: the SDF lookups spent per pixel on
 * finding the surface (`"outer"`), on tracing inside the glass
 * (`"inner"`), or both (`"total"`).
 */
export type GlassDebugView = "off" | "outer" | "inner" | "total";

/**
 * Profile of the {@link GlassParams.bevel}: a quarter circle, or a flat
 * 45° cut with hard edges.
 */
export type GlassBevelShape = "round" | "chamfer";

/** What the pointer does to a {@link GlassEffect}. */
export type GlassPointer = "none" | "tilt";

/**
 * The params of {@link GlassEffect}: the glass's own, and the camera's
 * ({@link OrbitCameraParams}).
 */
export type GlassParams = OrbitCameraParams & {
    /**
     * Which channel of the element is read as the silhouette: `"alpha"`
     * (where it is opaque; default), `"luminance"` (where it is bright,
     * so the text or the light parts of an opaque image) or `"none"` (the
     * whole element rect). A change reads the element back again, like
     * {@link GlassEffect.refresh | refresh()}.
     */
    sourceChannel: SourceChannel;
    /** Extrusion depth, relative to the long side of the element (= 2). */
    depth: number;
    /**
     * Size of the bevel on the edges, in the same units as `depth`. Most
     * of the dispersion shows on it, where the surface turns.
     */
    bevel: number;
    /** Profile of the bevel. */
    bevelShape: GlassBevelShape;
    /**
     * How far the caps rise in the middle, in the same units as `depth`.
     * 0 keeps them flat; more makes a lens or a gem.
     */
    bulge: number;
    /**
     * Distance from the silhouette's edge over which the caps rise to
     * the full `bulge`. Where the shape is narrower than twice this, the
     * bulge has a crease along its middle.
     */
    bulgeWidth: number;
    /**
     * Height of a relief on the front cap, in the same units as `depth`,
     * from the element's luminance: positive raises the bright parts,
     * negative the dark ones (by sinking the bright ones). It makes a
     * button's label or a photo's content show as shape. 0 is off. Read
     * back with the silhouette (see {@link GlassEffect.refresh | refresh()}),
     * so a video gives a still relief. At 0 the relief is not built;
     * moving it off 0 reads the element back again, so the relief shows
     * a few frames later.
     */
    relief: number;
    /**
     * How much the relief's height map is blurred, in the same units as
     * `depth`. More calms a busy photo and rounds a label's edges.
     * Changing it rebuilds the height map on the CPU.
     */
    reliefBlur: number;

    /** Index of refraction at the middle of the spectrum. */
    ior: number;
    /**
     * Spread of the index of refraction over the spectrum: red is
     * `ior - dispersion / 2`, violet `ior + dispersion / 2`. Real glass
     * is around 0.02; 0.1 to 0.2 gives the exaggerated rainbow look.
     */
    dispersion: number;
    /**
     * Rays traced through the glass per pixel, 1 to 4, spread over the
     * spectrum. The cost grows linearly. 2 is enough for a small
     * `dispersion`; use more when the rainbow breaks up.
     */
    paths: number;
    /**
     * Wavelengths in the spectrum, 1 to 16. They are interpolated between
     * the traced `paths`, so they are cheap. Equal to `paths`, the
     * channels split into separate bands instead of a smooth rainbow.
     */
    samples: number;
    /** Reflections inside the glass before the ray is forced out, 0 to 5. */
    bounces: number;
    /**
     * Per-pixel offset of the wavelengths, 0 to 1. Trades the banding of
     * a low `samples` for fine noise.
     */
    jitter: number;

    /** Colour of the glass, `#rrggbb`. Thicker glass is more saturated. */
    tint: string;
    /** How fast the glass takes its `tint` with thickness. 0 is clear. */
    absorption: number;
    /** Strength of the reflection on the outer surface. */
    reflection: number;
    /**
     * Ripples on the surface, 0 to 1, like hammered or old glass. Only
     * the normals are bent; the outline stays the same.
     */
    bump: number;
    /** Size of the ripples, in the same units as `depth`. */
    bumpScale: number;
    /**
     * Roughness of the surface, 0 to 1: what is seen through the glass,
     * and reflected on it, blurs with its distance from the surface.
     */
    frost: number;

    /**
     * What is seen through the glass: a pattern name, or an image (an
     * element, an `ImageBitmap` or a URL).
     */
    backdrop: BackdropPatternName | BackdropImageSource;
    /** Draw the backdrop around the glass too, not only through it. */
    backdropVisible: boolean;
    /**
     * Size of the pattern's features, or of the image, in the same units
     * as `depth`.
     */
    backdropScale: number;
    /** Distance of the backdrop plane behind the shape's centre. */
    backdropDistance: number;
    /**
     * Speed of the pattern, in pattern periods per second. The patterns
     * scroll, except `"marble"` and `"flow"`, which morph in place.
     */
    backdropSpeed: number;
    /**
     * The palette of a procedural pattern: a {@link BackdropPaletteName} or
     * two or more `#rrggbb` colours in order, each with an equal share of
     * the area. One colour is a flat fill. Stripes, marble bands and
     * the flow go round the colours, the last running into the first;
     * the grid nests them as concentric squares.
     */
    backdropColors: BackdropPaletteName | readonly string[];
    /**
     * Share of the area that the second colour covers when the palette
     * has two colours, 0 to 1: the width of the stripes and marble bands,
     * of the grid's lines. Ignored for three or more colours.
     */
    backdropRatio: number;
    /**
     * Softness of the edges between the palette's colours, 0 to 1. 0 is
     * hard bands; near 1 the pattern is a continuous gradient through
     * the colours.
     */
    backdropSoftness: number;

    /** Brightness of the soft box lights around the shape. 0 turns them off. */
    lightIntensity: number;
    /** Softness of the lights' edges, 0 to 1. */
    lightSoftness: number;

    /**
     * Render scale, 0.25 to 2. Below 1 is cheaper and softer; 2
     * supersamples the silhouette's edge.
     */
    resolution: number;
    /**
     * Smooth the edges with FXAA, a cheap pass over the final image. The
     * glass is ray-marched in one pass, so multisampling would not help;
     * the march already blends the silhouette by coverage, and FXAA
     * smooths what is left, mostly the refraction on a narrow bevel,
     * which changes faster than the pixels can follow. `resolution: 2`
     * is the thorough (and costly) fix.
     */
    antialias: boolean;
    /**
     * How the glass reacts to the pointer hovering over the page:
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
    pointer: GlassPointer;
    /**
     * Padding around the element, in CSS px, or `"fullscreen"` to draw on
     * the whole canvas. Default 100. Use `"fullscreen"` with
     * `cameraOrigin: "viewport"`, where an element off the centre leans out
     * of its rect; it costs full-canvas passes per element.
     */
    pad: number | "fullscreen";
    /**
     * Show the cost of each pixel instead of the glass, as a heat map of
     * SDF lookups: black 0, blue 64, green 128, yellow 192, red 256,
     * white 320 or more.
     */
    debug: GlassDebugView;
};

export type GlassEffectOptions = {
    /** Freeze time, for deterministic screenshots. */
    still?: boolean;
};

const DEFAULT_PARAMS: GlassParams = {
    sourceChannel: "alpha",
    depth: 0.2,
    bevel: 0.03,
    bevelShape: "round",
    bulge: 0,
    bulgeWidth: 0.15,
    relief: 0,
    reliefBlur: 0.006,
    ior: 1.5,
    dispersion: 0.12,
    paths: 2,
    samples: 8,
    bounces: 2,
    jitter: 0,
    tint: "#ffffff",
    absorption: 0,
    reflection: 1,
    bump: 0,
    bumpScale: 0.15,
    frost: 0,
    backdrop: "stripes",
    backdropVisible: false,
    backdropScale: 0.25,
    backdropDistance: 0.6,
    backdropSpeed: 0.15,
    backdropColors: "mono",
    backdropRatio: 0.5,
    backdropSoftness: 0.03,
    lightIntensity: 1.5,
    lightSoftness: 0.15,
    yaw: 29,
    pitch: 14,
    orbitAnimation: 20,
    orbitSpeed: 3.3,
    fov: 30,
    zoom: 0.7,
    drag: false,
    cameraOrigin: "element",
    pointer: "none",
    pointerStrength: 1,
    resolution: 1,
    antialias: true,
    pad: 100,
    debug: "off",
};

const DEBUG_VIEWS: Record<GlassDebugView, number> = {
    off: 0,
    outer: 1,
    inner: 2,
    total: 3,
};
const BEVEL_SHAPES: Record<GlassBevelShape, number> = {
    round: 0,
    chamfer: 1,
};
// Long side of the silhouette read back from the element, in px, and the
// box blurs of the distance field built from it. Refraction magnifies
// every bump of the normals, so the glass wants a finer and smoother
// field than the pixel staircase of a small mask gives.
const GLASS_MASK_LONG = 1024;
// The mask follows the element's size in device px down to this, so a
// small element costs less; a finer mask than its pixels adds nothing.
const GLASS_MASK_MIN = 256;
const SMOOTH_RADIUS = 4;
const SMOOTH_PASSES = 3;
// Box blurs of the relief's height map: glyph edges become a short
// smooth ramp instead of a cliff, which bounds the slope too. The radius
// comes from `reliefBlur`; the default gives 3 mask px.
const RELIEF_PASSES = 3;
const RELIEF_MAX_RADIUS = 256;
// A sunk relief keeps at least this share of the glass's thickness.
const RELIEF_MIN_THICKNESS = 0.2;

// The SDF, plus the relief's height map on the same grid. Their arrays
// are dropped once uploaded; a restored context reads the element again.
type GlassShape = ShapeData & {
    /**
     * Luminance 0..1 before the blur, kept to rebuild the relief. Null
     * while `relief` is 0: no relief is built.
     */
    reliefLum: Float32Array | null;
    /** Box blur radius of `relief`, in grid px. */
    reliefRadius: number;
    /** RGBA: height 0..1, its gradient in world units, 0. */
    relief: Float32Array;
    /** Largest length of the relief's gradient, in world units. */
    reliefMaxGrad: number;
};

const EMPTY = new Float32Array(0);

// Whether `relief` raises the cap. UI sliders leave remainders like
// 5e-17; those count as 0, so the default path stays exact.
function reliefOn(relief: number): boolean {
    return Number.isFinite(relief) && Math.abs(relief) > 1e-6;
}

// A linearly filtered field on the SDF's grid.
function fieldTexture(
    ctx: EffectContext,
    shape: GlassShape,
    data: Float32Array,
): EffectTexture {
    return ctx.createDataTexture(data, {
        size: [shape.sdfW, shape.sdfH],
        format: "rgba16f",
        filter: "linear",
        keepData: false,
    });
}

// Lipschitz constant of a field whose cap has slope up to k: the cap's
// gradient is (k * grad2, 1), k = 2 * bulge / bulgeWidth plus the
// relief's slope, and the bevel mixes it with the side's (grad2, 0). The
// worst mix is the largest singular value of [[1, k], [0, 1]], a little
// above sqrt(1 + k^2).
function capLipschitz(k: number): number {
    return Math.sqrt((2 + k * k + k * Math.sqrt(k * k + 4)) / 2);
}

/**
 * Turns the element's silhouette into a block of dispersive glass: the
 * alpha is extruded into 3D and ray-traced with refraction, internal
 * reflections and a rainbow split of the light.
 *
 * ```ts
 * vfx.add(img, { effect: new GlassEffect({ backdrop: "grid" }) });
 * ```
 *
 * The silhouette is the element's alpha (or the channel
 * {@link GlassParams.sourceChannel | sourceChannel} picks), read back
 * when the effect starts and again when the element's aspect ratio
 * changes. Call {@link GlassEffect.refresh | refresh()} after its
 * content changes. An opaque photo becomes a slab. The glass shows a
 * `backdrop` behind it, a procedural pattern or an image, not the page:
 * the output is opaque where the backdrop is seen and premultiplied over
 * transparency elsewhere.
 *
 * The camera ({@link OrbitCameraParams}: `yaw`, `pitch`,
 * `orbitAnimation`, `fov`, …) works as in {@link SwirlParticleEffect},
 * with angles in degrees. Its defaults here: the glass turned by `yaw` 29
 * and `pitch` 14, a faster orbit animation (`orbitSpeed` 3.3), and
 * `zoom` 0.7, so the glass is a little smaller than the element. Set `drag: true` to orbit it with
 * pointer drags that start on the element, and `pointer: "tilt"` to turn
 * it towards the pointer. With `cameraOrigin: "viewport"`, set
 * `pad: "fullscreen"` to leave room for an off-centre element to lean out
 * of its rect.
 *
 * All params are read every frame, so you can mutate `params` live.
 */
export class GlassEffect implements Effect {
    params: GlassParams;
    readonly #still: boolean;

    // Reads the silhouette back: when the effect starts, on refresh(),
    // and when the element's aspect ratio changes.
    readonly #source = new SourceCapture({
        longSide: GLASS_MASK_LONG,
        minLongSide: GLASS_MASK_MIN,
        onRead: (r, isCurrent) => this.#onRead(r, isCurrent),
    });
    // `sourceChannel` of the last shape read; a change reads it again.
    #channel: SourceChannel | null = null;
    #pending: GlassShape | null = null;
    #shape: GlassShape | null = null;
    readonly #passes = new ScenePasses();

    #sdfTex: EffectTexture | null = null;
    #reliefTex: EffectTexture | null = null;
    // The shader drawn last, by glassKey, and its kind of backdrop. A new
    // one takes over once its pipeline is ready.
    #shaderKey: string | null = null;
    #shaderKind = 0;
    // A relief rebuilt in the worker for a new `reliefBlur`.
    #reliefBusy = false;
    #reliefToken = 0;
    #reliefReady: {
        shape: GlassShape;
        radius: number;
        map: Float32Array;
        maxGrad: number;
    } | null = null;
    readonly #backdrop = new SceneBackdrop(BACKDROP_PALETTES, DEFAULT_PARAMS);

    #time = 0;
    // Drags, the "tilt", and the window listeners while `drag` is on or
    // `pointer` is "tilt".
    readonly #camera = new OrbitCamera(DEFAULT_PARAMS);
    #unsubRestored: (() => void) | null = null;

    constructor(
        initial: Partial<GlassParams> = {},
        opts: GlassEffectOptions = {},
    ) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
        this.#still = opts.still ?? false;
    }

    setParams(updates: Partial<GlassParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        this.#passes.prepare(ctx);
        this.#unsubRestored = ctx.onContextRestored(() => {
            // The field textures came back blank and their arrays are gone:
            // read the element again. A readback in flight was rejected;
            // start it over. The glass shows again once it is read.
            this.#source.contextRestored();
            this.#dropReliefJob();
            if (!this.#pending) {
                this.#source.refresh();
            }
            this.#sdfTex?.dispose();
            this.#sdfTex = null;
            this.#freeRelief();
            this.#shape = null;
            // Wait for the shader too, so the glass stays transparent
            // until both are back.
            this.#shaderKey = null;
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
        // A new shape replaces the current one once it has been read back.
        if (this.#pending) {
            this.#upload(ctx, this.#pending);
            // Only particle effects use the spawn points.
            this.#pending.spawn = EMPTY;
            this.#shape = this.#pending;
            this.#pending = null;
        }
        this.#updateRelief(ctx);
        this.#backdrop.update(ctx, this.params);
        if (!this.#still) {
            this.#time += Math.min(ctx.deltaTime, 0.1);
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
        const scene = this.#drawGlass(ctx, cam);
        this.#passes.output(ctx, scene, {
            pad: padOf(this.params.pad, DEFAULT_PARAMS.pad),
            antialias: this.params.antialias,
            raw: this.#debugView() !== 0,
        });
    }

    #debugView(): number {
        return DEBUG_VIEWS[this.params.debug] ?? 0;
    }

    #drawGlass(
        ctx: EffectContext,
        cam: OrbitCameraView,
    ): EffectRenderTarget | null {
        const p = this.params;
        const scene = this.#passes.scene(
            ctx,
            padOf(p.pad, DEFAULT_PARAMS.pad),
            p.resolution,
        );
        const kind = backdropKind(p.backdrop);
        const want = glassKey(kind);
        // Build the first shader while the element is read back. A new
        // one takes over once it is ready; until then the last one draws,
        // with its own kind of backdrop.
        if (
            scene &&
            this.#shaderKey !== want &&
            ctx.prepare({ wgsl: SHADERS[want], target: scene })
        ) {
            this.#shaderKey = want;
            this.#shaderKind = kind;
        }
        const shape = this.#shape;
        const sdfTex = this.#sdfTex;
        const [, , ow, oh] = padOutputRect(
            padOf(p.pad, DEFAULT_PARAMS.pad),
            ctx.dims,
        );
        if (
            !shape ||
            !sdfTex ||
            !scene ||
            this.#shaderKey === null ||
            ow <= 0 ||
            oh <= 0
        ) {
            return null;
        }
        const t = this.#time;
        const D = DEFAULT_PARAMS;
        const halfDepth = num(p.depth, 0.01, 100, D.depth) / 2;
        const bulge = num(p.bulge, 0, 100, 0);
        const bulgeWidth = num(p.bulgeWidth, 1e-3, 100, D.bulgeWidth);
        const bulgeSlope = bulge > 0 ? (2 * bulge) / bulgeWidth : 0;
        // A sunk relief must keep the front cap above the back one. Until
        // the relief is built, the cap stays flat.
        const relief =
            reliefOn(p.relief) && this.#reliefTex
                ? Math.max(
                      p.relief,
                      -2 * halfDepth * (1 - RELIEF_MIN_THICKNESS),
                  )
                : 0;
        const reliefSlope = Math.abs(relief) * shape.reliefMaxGrad;
        const backdrop = this.#backdrop.uniforms(
            p,
            t,
            halfDepth + bulge + Math.max(relief, 0),
            sdfTex,
        );
        if (this.#shaderKind !== kind) {
            backdrop.backdropMode =
                this.#shaderKind === IMAGE_MODE ? 0 : this.#shaderKind;
        }

        ctx.draw({
            wgsl: SHADERS[this.#shaderKey],
            uniforms: {
                sdfTex,
                sdfRect: shape.sdfRect,
                sdfSize: [shape.sdfW, shape.sdfH],
                halfDepth,
                rounding: Math.min(
                    num(p.bevel, 0, halfDepth, D.bevel),
                    halfDepth,
                ),
                bevelShape: BEVEL_SHAPES[p.bevelShape] ?? 0,
                bulge,
                bulgeWidth,
                stepScale: bulge > 0 ? 1 / capLipschitz(bulgeSlope) : 1,
                reliefTex: this.#reliefTex ?? sdfTex,
                relief,
                reliefScale:
                    capLipschitz(bulgeSlope) /
                    capLipschitz(bulgeSlope + reliefSlope),
                shapeHalf: shape.shapeHalf,
                viewRot: cam.viewRot,
                camDist: cam.camDist,
                focalPx: cam.focalPx,
                eye: [cam.eye[0], cam.eye[1]],
                principalPx: cam.principalPx,
                bufferPx: [ow, oh],
                pixelSize: ow / scene.width,
                sceneHeight: scene.height,
                ior: num(p.ior, 1.0001, 10, D.ior),
                dispersion: num(p.dispersion, -10, 10, D.dispersion),
                paths: clampInt(p.paths, 1, GLASS_MAX_PATHS, 2),
                samples: clampInt(p.samples, 1, GLASS_MAX_SAMPLES, 8),
                exits: clampInt(p.bounces, 0, GLASS_MAX_BOUNCES, 2) + 1,
                jitter: num(p.jitter, 0, 1, D.jitter),
                tint: hexToRgb(p.tint, DEFAULT_PARAMS.tint),
                absorption: num(p.absorption, 0, 1e3, D.absorption),
                reflection: num(p.reflection, 0, 100, D.reflection),
                bump: num(p.bump, 0, 1, D.bump),
                bumpScale: num(p.bumpScale, 1e-3, 100, D.bumpScale),
                frost: num(p.frost, 0, 1, D.frost),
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
     * The glass keeps the current shape until the new one has been read
     * back (a few frames later), then switches to it. A change of the
     * element's aspect ratio is recaptured automatically once its size
     * settles; a change of size alone needs none.
     *
     * Safe to call at any time and any number of times; a call while a
     * capture is pending restarts it, so the latest content wins.
     */
    refresh(): void {
        this.#source.refresh();
    }

    // Build the shape, and the relief when it is on, from the element
    // read back, in the worker. False when the silhouette is empty, to
    // try again later.
    async #onRead(
        r: SourceReadback,
        isCurrent: () => boolean,
    ): Promise<boolean> {
        const channel = sourceChannelOf(this.params.sourceChannel);
        const withRelief = reliefOn(this.params.relief);
        const built = await buildShapeAsync({
            pixels: r.pixels,
            mw: r.width,
            mh: r.height,
            channel,
            aspect: r.aspect,
            smoothRadius: SMOOTH_RADIUS,
            smoothPasses: SMOOTH_PASSES,
            spawn: false,
            relief: withRelief
                ? {
                      blur: this.params.reliefBlur,
                      passes: RELIEF_PASSES,
                      maxRadius: RELIEF_MAX_RADIUS,
                  }
                : undefined,
        });
        if (!built) {
            return false;
        }
        if (!isCurrent()) {
            return true; // dropped by the capture anyway
        }
        const { relief, ...shape } = built;
        this.#pending = {
            ...shape,
            reliefLum: relief?.lum ?? null,
            reliefRadius: relief?.radius ?? -1,
            relief: relief?.map ?? EMPTY,
            reliefMaxGrad: relief?.maxGrad ?? 0,
        };
        this.#channel = channel;
        return true;
    }

    #upload(ctx: EffectContext, shape: GlassShape): void {
        this.#sdfTex?.dispose();
        this.#sdfTex = fieldTexture(ctx, shape, shape.sdf);
        this.#uploadRelief(ctx, shape);
        shape.sdf = EMPTY;
        shape.relief = EMPTY;
    }

    // Rebuild the relief when `reliefBlur` changes, from the luminance
    // kept from the readback: no new capture, and the SDF stays. Free it
    // when `relief` goes to 0; when it leaves 0, read the element again
    // for its luminance.
    #updateRelief(ctx: EffectContext): void {
        const shape = this.#shape;
        if (!shape) {
            return;
        }
        if (!reliefOn(this.params.relief)) {
            if (shape.reliefLum) {
                shape.reliefLum = null;
                shape.reliefRadius = -1;
                shape.reliefMaxGrad = 0;
                this.#freeRelief();
            }
            return;
        }
        if (!shape.reliefLum) {
            if (this.#source.phase === "idle" && !this.#pending) {
                this.#source.refresh();
            }
            return;
        }
        // A relief built in the worker: take it if it is for this shape.
        const ready = this.#reliefReady;
        if (ready) {
            this.#reliefReady = null;
            if (ready.shape === shape) {
                shape.relief = ready.map;
                shape.reliefMaxGrad = ready.maxGrad;
                shape.reliefRadius = ready.radius;
                this.#uploadRelief(ctx, shape);
                shape.relief = EMPTY;
            }
        }
        const radius = reliefRadius(
            this.params.reliefBlur,
            shape,
            RELIEF_MAX_RADIUS,
        );
        if (radius === shape.reliefRadius || this.#reliefBusy) {
            return;
        }
        // One job at a time; the radius is checked again when it is back.
        this.#reliefBusy = true;
        const token = this.#reliefToken;
        buildReliefAsync({
            lum: shape.reliefLum,
            sdfRect: shape.sdfRect,
            sdfW: shape.sdfW,
            sdfH: shape.sdfH,
            radius,
            passes: RELIEF_PASSES,
        }).then(
            (r) => {
                if (token === this.#reliefToken) {
                    this.#reliefBusy = false;
                    this.#reliefReady = { shape, radius, ...r };
                }
            },
            (e) => {
                if (token === this.#reliefToken) {
                    this.#reliefBusy = false;
                    shape.reliefRadius = radius; // not asked again
                    console.warn(
                        "[VFX-JS] GlassEffect could not build the relief:",
                        e,
                    );
                }
            },
        );
    }

    // Drop a relief job in flight (dispose, restore).
    #dropReliefJob(): void {
        this.#reliefToken++;
        this.#reliefBusy = false;
        this.#reliefReady = null;
    }

    #freeRelief(): void {
        this.#reliefTex?.dispose();
        this.#reliefTex = null;
    }

    #uploadRelief(ctx: EffectContext, shape: GlassShape): void {
        this.#freeRelief();
        if (shape.reliefLum) {
            this.#reliefTex = fieldTexture(ctx, shape, shape.relief);
        }
    }

    dispose(): void {
        this.#camera.dispose();
        this.#unsubRestored?.();
        this.#unsubRestored = null;
        this.#sdfTex?.dispose();
        this.#reliefTex?.dispose();
        this.#backdrop.dispose();
        this.#reliefTex = null;
        this.#sdfTex = null;
        this.#shaderKey = null;
        this.#passes.dispose();
        this.#shape = null;
        this.#pending = null;
        // Start over like a new instance if it is added again.
        this.#source.reset();
        this.#dropReliefJob();
        this.#channel = null;
    }
}
