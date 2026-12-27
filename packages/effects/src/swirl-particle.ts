// Particles that crawl and curl over an extruded silhouette.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
//
// 1. The silhouette is read back from the element (`ctx.src` alpha, or
//    the channel `sourceChannel` picks), and a 2D signed distance field
//    is built on the CPU. The 3D shape is the analytic extrusion of that
//    field, so its SDF and normal are cheap to evaluate anywhere in the
//    shaders.
// 2. Spawn points are scattered over the extruded surface (both caps and
//    the side walls), weighted by area.
// 3. A fragment-shader simulation (MRT: position + age, velocity +
//    generation) moves each particle with a flow tangent to the surface,
//    `cross(normal, noiseVector)`, plus curl noise, plus an attraction back
//    to the surface that weakens with age, so old particles peel off.
// 4. The particles are drawn as opaque fibres with a depth buffer,
//    shaded from the SDF, coloured by a gradient (optionally mixed with the
//    source colour at the spawn point). A few "fireflies" are drawn again
//    additively in HDR, then bloomed. The output is premultiplied over
//    transparency.
import type {
    Effect,
    EffectContext,
    EffectDims,
    EffectDrawOpts,
    EffectGeometry,
    EffectRenderTarget,
    EffectTexture,
    EffectUniforms,
} from "@vfx-js/core";
import {
    BLOOM_SHADERS,
    type BloomPyramid,
    createBloomPyramid,
    disposeBloomPyramid,
    upsampleBloomPyramid,
} from "./_bloom-common.js";
import { parseHexColor } from "./_figma-common.js";
import {
    ORBIT_CAMERA_RANGE,
    OrbitCamera,
    type OrbitCameraParams,
    type OrbitCameraView,
} from "./_orbit-camera.js";
import { padOf, padOutputRect } from "./_pad.js";
import { clampDt, QUAD_VERTS, stateSizeFromCount } from "./_particle-common.js";
import { buildShapeAsync } from "./_shape-worker.js";
import { MASK_LONG, type ShapeData, SPAWN_SIZE } from "./_silhouette.js";
import {
    SourceCapture,
    type SourceChannel,
    type SourceReadback,
    sourceChannelOf,
} from "./_source.js";
import { wgslModules } from "./_wgsl-module.js";
import {
    HIST_COLS,
    HIST_ROWS,
    PALETTE_SIZE,
    TRAIL_SAMPLES,
    wgsl,
} from "./shaders/swirl-particle.wgsl.js";

const SHADERS = wgslModules(
    wgsl,
    () => import("./shaders/swirl-particle.glsl.js"),
);

/**
 * One stop of a {@link SwirlParticleParams.palette} gradient, like a
 * stop in a CSS `linear-gradient`.
 */
export type SwirlParticleColorStop = {
    /** Position on the gradient, in [0, 1]. */
    offset: number;
    /** CSS hex colour (`"#rrggbb"` or `"#rgb"`). */
    color: string;
};

/** Name of a built-in {@link SWIRL_PARTICLE_PALETTES} gradient. */
export type SwirlParticlePaletteName =
    | "nebula"
    | "ember"
    | "aurora"
    | "mono"
    | "sakura"
    | "ocean";

// Frozen, so a preset can't be edited in place by accident.
function stops(
    list: SwirlParticleColorStop[],
): readonly SwirlParticleColorStop[] {
    return Object.freeze(list.map((s) => Object.freeze(s)));
}

/**
 * Built-in particle gradients. Low offsets colour the shaded body, high
 * offsets the fast, glinting and peeled-off particles. Frozen: copy the
 * stops to edit them.
 */
export const SWIRL_PARTICLE_PALETTES: Readonly<
    Record<SwirlParticlePaletteName, readonly SwirlParticleColorStop[]>
> = Object.freeze({
    // Deep navy → blue → violet-pink → near white.
    nebula: stops([
        { offset: 0, color: "#0e1554" },
        { offset: 0.45, color: "#3a50d4" },
        { offset: 0.8, color: "#c478e0" },
        { offset: 1, color: "#f4e6ff" },
    ]),
    ember: stops([
        { offset: 0, color: "#2a0603" },
        { offset: 0.45, color: "#b0260c" },
        { offset: 0.8, color: "#ff9a2e" },
        { offset: 1, color: "#fff3cf" },
    ]),
    aurora: stops([
        { offset: 0, color: "#03262a" },
        { offset: 0.45, color: "#0d8f72" },
        { offset: 0.8, color: "#5cf2b0" },
        { offset: 1, color: "#e4fffb" },
    ]),
    mono: stops([
        { offset: 0, color: "#141519" },
        { offset: 0.45, color: "#4b4f58" },
        { offset: 0.8, color: "#b4b8c0" },
        { offset: 1, color: "#ffffff" },
    ]),
    sakura: stops([
        { offset: 0, color: "#3b0d2f" },
        { offset: 0.45, color: "#a8357a" },
        { offset: 0.8, color: "#f5a3c7" },
        { offset: 1, color: "#fff2f7" },
    ]),
    ocean: stops([
        { offset: 0, color: "#021a35" },
        { offset: 0.45, color: "#0a61a3" },
        { offset: 0.8, color: "#2fc6da" },
        { offset: 1, color: "#e9fcff" },
    ]),
});

/** What the pointer does to a {@link SwirlParticleEffect}. */
export type SwirlParticlePointer = "none" | "repel" | "tilt";

/**
 * The params of {@link SwirlParticleEffect}: the particles' own, and the
 * camera's ({@link OrbitCameraParams}).
 */
export type SwirlParticleParams = OrbitCameraParams & {
    /**
     * Number of particles, at most 1,048,576 (2^20), and less on a GPU
     * whose textures are small (262,144 where they are 2048 px; a warning
     * says so). Each particle takes up to about 180 bytes of GPU
     * memory, so 2^20 takes about 190 MB. Live: lowering it
     * draws fewer particles without freeing memory; raising it past what
     * is allocated reallocates the particle state (the trails regrow, and
     * the new particles grow in over {@link intro}).
     */
    count: number;
    /** Extrusion depth, relative to the long side of the element (= 2). */
    depth: number;
    /** Strength of the flow tangent to the surface. */
    swirl: number;
    /** Strength of the curl noise that makes the wisps. */
    curl: number;
    /** Spatial frequency of the curl noise. */
    curlScale: number;
    /** Overall flow speed, in world units per second (the long side is 2). */
    speed: number;
    /** How strongly particles are pulled back onto the surface. */
    attract: number;
    /** How much the pull fades with age, in [0, 1]. Old particles peel off. */
    peel: number;
    /** Mean particle lifetime in seconds (randomised ±40%). */
    life: number;
    /**
     * Seconds over which the particles are born when the effect starts.
     * Each one appears at a random moment in that window, more of them
     * towards its end, and grows in, so the coat sprouts and the flow
     * builds up instead of popping in whole.
     * The first lives are shortened at random, so the particles born
     * together don't die together.
     *
     * Also applies when the WebGL context is restored and to the
     * particles added when `count` grows past what is allocated, but not
     * to {@link SwirlParticleEffect.refresh | refresh()} or an automatic
     * recapture: the flow carries on onto the new shape. 0 starts with
     * every particle already in place, at a random age. Ignored by still
     * frames.
     */
    intro: number;
    /** Particle width in CSS px at the z = 0 plane. */
    pointSize: number;
    /**
     * Trail length, in seconds of travel. Each particle draws a curved
     * fibre through its recent positions, tapering towards the tail.
     * 0 draws dots. Fast particles are capped on screen at 14 particle
     * widths per 0.3 s of streak.
     */
    streak: number;
    /** Fraction of particles drawn as bright sparkles, in [0, 1]. */
    fireflyRatio: number;
    /** HDR intensity of the sparkles. */
    fireflyIntensity: number;
    /** Sparkle colour, CSS hex. */
    fireflyColor: string;
    /** Bloom intensity. 0 turns the bloom passes off. */
    bloom: number;
    /**
     * Particle colour gradient: a preset name or your own stops. Stops are
     * sorted by offset, the ends clamp, and colours blend linearly. Read
     * every frame; edits to the stops in place are picked up too.
     */
    palette: SwirlParticlePaletteName | readonly SwirlParticleColorStop[];
    /**
     * Mix from the palette colour (0) to the source element's colour at
     * each particle's spawn point (1). Lighting still applies on top.
     */
    sourceColor: number;
    /**
     * Which channel of the element is read as the silhouette: `"alpha"`
     * (where it is opaque; default), `"luminance"` (where it is bright,
     * so the text or the light parts of an opaque image) or `"none"` (the
     * whole element rect). A change reads the element back again, like
     * {@link SwirlParticleEffect.refresh | refresh()}.
     */
    sourceChannel: SourceChannel;
    /**
     * Direction towards the light, in view space: +x right, +y up, +z
     * towards the viewer. It stays fixed to the screen while the camera
     * orbits. Normalised internally.
     */
    lightDirection: readonly [number, number, number];
    /** Light colour, CSS hex. Tints the diffuse light and the glints. */
    lightColor: string;
    /** Strength of the diffuse light. 1 is the default look. */
    lightIntensity: number;
    /** Light on the side facing away from the light, in [0, 1]. */
    ambient: number;
    /**
     * How much the creases of the shape darken, in [0, 1]. At 0.7 (the
     * default) a fibre deep in a crease keeps 30% of its light; 0 turns
     * the darkening off.
     */
    occlusion: number;
    /** Strength of the glints on the fibres that face the light. */
    glint: number;
    /**
     * Cast a soft shadow onto the page behind the shape. The page is a
     * plane parallel to the screen, {@link shadowDistance} behind the
     * shape's front face, lit by {@link lightDirection}. A light from behind
     * (z ≤ 0) casts no shadow. The shadow is clipped to the output rect
     * (see {@link pad}). Fireflies cast none.
     */
    shadow: boolean;
    /** Opacity of the shadow, in [0, 1]. */
    shadowOpacity: number;
    /** Blur radius of the shadow (gaussian sigma), in CSS px. */
    shadowSoftness: number;
    /**
     * Distance from the shape's front face to the page behind it, in
     * world units (the long side of the element is 2). The front face is
     * where the front cap is when the shape is seen front-on, `depth / 2`
     * in front of its centre; the page does not turn with the shape.
     * At 0 the page touches the front face, so only the particles that
     * peel off towards the viewer cast a shadow; at `depth` it touches
     * the back. Further means a larger offset.
     */
    shadowDistance: number;
    /** Shadow colour, CSS hex. */
    shadowColor: string;
    /**
     * How the particles react to the pointer hovering over the page:
     *
     * - `"none"` (default): they don't.
     * - `"repel"`: particles near the pointer on screen (within
     *   {@link pointerRadius}) are pushed away from it, opening a hole the
     *   flow goes around. {@link OrbitCameraParams.pointerStrength |
     *   pointerStrength} scales the push: at 1 the hole opens to about
     *   `pointerRadius` at the default `speed`. The hole stays while the
     *   pointer rests and refills once it leaves the page.
     * - `"tilt"`: hover parallax. The shape turns to face the pointer,
     *   up to 20° × {@link OrbitCameraParams.pointerStrength |
     *   pointerStrength} (capped at 90°), reached when the pointer is
     *   half a viewport away from the element's centre.
     *
     * Both ease in and out. Ignored by still frames. While not `"none"`,
     * it listens for pointer events on `window` to tell when the pointer
     * leaves the page.
     */
    pointer: SwirlParticlePointer;
    /** Radius of the `pointer: "repel"` hole, in CSS px on screen. */
    pointerRadius: number;
    /**
     * Extra pad around the element in CSS px for the particles, bloom and
     * shadow to draw into, or `"fullscreen"` to draw over the whole
     * canvas. The default, 200, holds the wisps and the drop shadow of
     * the default look on elements up to about 1000 px wide. A smaller
     * pad, a larger element, `zoom`, a large tilt, a long
     * `shadowDistance` or `cameraOrigin: "viewport"` on an element away
     * from the viewport's centre clip them.
     */
    pad: number | "fullscreen";
    /**
     * Smooth the edges of the fibres with 4× multisampling (MSAA).
     * Off by default: the particle buffer then takes about 5 times the
     * memory, 10 times with its depth buffer, which adds up fast with a
     * large pad or `"fullscreen"` on a high-DPR screen. Falls back to no
     * multisampling, with a warning, on GPUs that can't do it.
     */
    antialias: boolean;
};

/** Options for {@link SwirlParticleEffect}'s constructor. */
export type SwirlParticleEffectOptions = {
    /**
     * Render a still frame: simulate a fixed number of steps once, then
     * stop. The frame is drawn again only when params or the element's
     * size change (or, with `cameraOrigin: "viewport"`, its position in
     * the viewport), so a video source's colours stay as they were. For
     * visual tests and `prefers-reduced-motion`.
     */
    still?: boolean;
};

const DEFAULT_PARAMS: SwirlParticleParams = {
    count: 65536,
    depth: 0.22,
    swirl: 1.0,
    curl: 0.8,
    curlScale: 2.2,
    speed: 0.14,
    attract: 10.0,
    peel: 0.8,
    life: 4.0,
    intro: 1.5,
    pointSize: 1.4,
    streak: 0.3,
    fireflyRatio: 0.01,
    fireflyIntensity: 6.0,
    fireflyColor: "#ffd2ec",
    bloom: 0.9,
    palette: "nebula",
    sourceColor: 0,
    sourceChannel: "alpha",
    lightDirection: [-0.45, 0.75, 0.55],
    lightColor: "#ffffff",
    lightIntensity: 1,
    ambient: 0.25,
    occlusion: 0.7,
    glint: 0.7,
    shadow: false,
    shadowOpacity: 0.35,
    shadowSoftness: 14,
    shadowDistance: 0.26,
    shadowColor: "#1c2233",
    yaw: 0,
    pitch: 0,
    orbitAnimation: 23,
    orbitSpeed: 1,
    fov: 35,
    zoom: 1.0,
    drag: false,
    cameraOrigin: "element",
    pointer: "none",
    pointerRadius: 120,
    pointerStrength: 1,
    pad: 200,
    antialias: false,
};

// Largest `count`: 2^20, a 1024² state texture.
const MAX_COUNT = 1 << 20;
const BLOOM_LEVELS = 6;
// How much of each coarser bloom level adds into the next finer one.
const BLOOM_SCATTER = 0.85;
// Longest simulation step. A frame's dt (capped at 0.1 s by clampDt) is
// split into ceil(dt / SIM_STEP) equal steps, so the flow keeps real time
// down to 10 fps and stays as stable as at 30 fps. Below 30 fps each frame
// then runs up to MAX_SUBSTEPS sim passes (and trail pushes), the price of
// not slowing down.
const SIM_STEP = 1 / 30;
// = clampDt's 0.1 s cap / SIM_STEP.
const MAX_SUBSTEPS = 3;
const STILL_STEPS = 90;
// Share of the surface that is side wall, for spawning: the caps keep
// their area, the wall grows with the depth.
function spawnSideShare(shape: ShapeData | null, halfDepth: number): number {
    if (!shape) {
        return 0;
    }
    const side = shape.spawnSide * 2 * halfDepth;
    const total = side + shape.spawnCap;
    return total > 0 ? side / total : 0;
}

// Near / far planes relative to the camera distance.
const NEAR_K = 0.05 / 3.2;
const FAR_K = 1 + 6 / 3.2;
// The most particles a GPU can hold: the state is a power-of-two square,
// and the trail history tiles HIST_COLS × HIST_ROWS of it in one texture.
function maxCountFor(maxTex: number): number {
    const side = Math.floor(maxTex / Math.max(HIST_COLS, HIST_ROWS));
    const width = 2 ** Math.floor(Math.log2(Math.max(side, 1)));
    return Math.min(MAX_COUNT, width * width);
}
// Ago of a slot that holds no sample.
const HIST_NEVER = 1e9;
// Shadow coverage levels, from 1/2 to 1/16 of the scene resolution. The
// blur runs on the coarsest level it still needs, so wide blurs stay cheap.
const SHADOW_LEVELS = 4;
// Largest blur sigma, in texels of a shadow level, before moving down one.
const SHADOW_MAX_SIGMA = 6;
// Time constant of the shadow coverage's running average, in seconds of
// simulation. The binary coverage has holes that move every frame; the
// average hides them, at the cost of the shadow trailing a fast move.
const SHADOW_TAU = 0.1;
// `pointer: "repel"`: seconds for the push to fade in / out.
const REPEL_FADE = 0.15;
// Time constant of the smoothed pointer that "repel" pushes from, seconds.
const REPEL_POS_TAU = 0.06;

// ---------------------------------------------------------------------------
// CPU: silhouette -> SDF + surface spawn points
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Params
// ---------------------------------------------------------------------------

type Rgb = [number, number, number];

type NumKey = {
    [K in keyof SwirlParticleParams]-?: SwirlParticleParams[K] extends number
        ? K
        : never;
}[keyof SwirlParticleParams];

// [min, max] of every numeric param. A finite value is clamped into it,
// anything else (NaN, ±Infinity, not a number) falls back to the default.
const NUM_RANGE: Readonly<Record<NumKey, readonly [number, number]>> = {
    count: [1, MAX_COUNT],
    depth: [0.01, 4],
    swirl: [-10, 10],
    curl: [-10, 10],
    curlScale: [0.01, 50],
    speed: [0, 10],
    attract: [0, 100],
    peel: [0, 1],
    life: [0.1, 120],
    intro: [0, 120],
    pointSize: [0, 64],
    streak: [0, 10],
    fireflyRatio: [0, 1],
    fireflyIntensity: [0, 1000],
    bloom: [0, 100],
    sourceColor: [0, 1],
    lightIntensity: [0, 100],
    ambient: [0, 1],
    occlusion: [0, 1],
    glint: [0, 100],
    shadowOpacity: [0, 1],
    shadowSoftness: [0, 500],
    shadowDistance: [0, 100],
    ...ORBIT_CAMERA_RANGE,
    pointerRadius: [0, 10000],
};
const NUM_KEYS = Object.keys(NUM_RANGE) as NumKey[];

/** Params as the frame uses them: valid, clamped, colours parsed. */
type Resolved = Record<NumKey, number> & {
    pad: number | "fullscreen";
    shadow: boolean;
    drag: boolean;
    cameraOrigin: SwirlParticleParams["cameraOrigin"];
    antialias: boolean;
    pointer: SwirlParticlePointer;
    /** Unit vector towards the light. */
    light: Rgb;
    lightColor: Rgb;
    fireflyColor: Rgb;
    shadowColor: Rgb;
};

function clamp(x: number, lo: number, hi: number): number {
    return Math.min(Math.max(x, lo), hi);
}

const HEX_RE = /^#?(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
// Parsed colours by string, so a frame doesn't parse them again.
const rgbCache = new Map<string, Rgb>();

// RGB in [0, 1] of a CSS hex colour, or of `fallback` when it isn't one.
// The result is shared: don't mutate it.
function rgbOf(hex: unknown, fallback: string): Rgb {
    const key = typeof hex === "string" && HEX_RE.test(hex) ? hex : fallback;
    let rgb = rgbCache.get(key);
    if (!rgb) {
        if (rgbCache.size >= 64) {
            rgbCache.clear();
        }
        const [r, g, b] = parseHexColor(key);
        rgb = [r, g, b];
        rgbCache.set(key, rgb);
    }
    return rgb;
}

// Unit vector towards the light, into `out`. Falls back to the default
// for a zero or broken direction.
function lightUnit(dir: unknown, out: Rgb): void {
    const d = Array.isArray(dir) ? dir : [];
    const [x, y, z] = [Number(d[0]), Number(d[1]), Number(d[2])];
    const len = Math.hypot(x, y, z);
    if (!Number.isFinite(len) || len < 1e-6) {
        lightUnit(DEFAULT_PARAMS.lightDirection, out);
        return;
    }
    out[0] = x / len;
    out[1] = y / len;
    out[2] = z / len;
}

// The one place params are checked: once a frame, into `out`.
function resolveParams(p: SwirlParticleParams, out?: Resolved): Resolved {
    const r = out ?? ({ light: [0, 0, 1] } as unknown as Resolved);
    for (const k of NUM_KEYS) {
        const v = p[k];
        const [lo, hi] = NUM_RANGE[k];
        r[k] =
            typeof v === "number" && Number.isFinite(v)
                ? clamp(v, lo, hi)
                : DEFAULT_PARAMS[k];
    }
    r.count = Math.floor(r.count);
    r.pad = padOf(p.pad, DEFAULT_PARAMS.pad);
    r.shadow = !!p.shadow;
    r.drag = !!p.drag;
    r.cameraOrigin = p.cameraOrigin === "viewport" ? "viewport" : "element";
    r.antialias = !!p.antialias;
    r.pointer =
        p.pointer === "repel" || p.pointer === "tilt" ? p.pointer : "none";
    lightUnit(p.lightDirection, r.light);
    r.lightColor = rgbOf(p.lightColor, DEFAULT_PARAMS.lightColor);
    r.fireflyColor = rgbOf(p.fireflyColor, DEFAULT_PARAMS.fireflyColor);
    r.shadowColor = rgbOf(p.shadowColor, DEFAULT_PARAMS.shadowColor);
    return r;
}

function resolvePalette(
    palette: SwirlParticleParams["palette"],
): readonly SwirlParticleColorStop[] {
    const stops = (
        typeof palette === "string"
            ? SWIRL_PARTICLE_PALETTES[palette]
            : Array.isArray(palette)
              ? palette.filter((s) => s && typeof s === "object")
              : null
    ) as readonly SwirlParticleColorStop[] | null | undefined;
    return stops && stops.length > 0 ? stops : SWIRL_PARTICLE_PALETTES.nebula;
}

// Bake the stops into PALETTE_SIZE RGBA8 texels, like a CSS gradient:
// sorted by offset, flat beyond the ends, linear in between.
function bakePalette(palette: SwirlParticleParams["palette"]): Uint8Array {
    const stops = resolvePalette(palette)
        .map((s) => ({
            offset: Number.isFinite(s.offset) ? clamp(s.offset, 0, 1) : 0,
            rgb: rgbOf(s.color, "#000000"),
        }))
        .sort((a, b) => a.offset - b.offset);
    const out = new Uint8Array(PALETTE_SIZE * 4);
    let k = 0;
    for (let i = 0; i < PALETTE_SIZE; i++) {
        const t = i / (PALETTE_SIZE - 1);
        while (k < stops.length - 1 && stops[k + 1].offset < t) {
            k++;
        }
        const a = stops[k];
        const b = stops[Math.min(k + 1, stops.length - 1)];
        let f = 0;
        if (t <= a.offset) {
            f = 0;
        } else if (t >= b.offset) {
            f = 1;
        } else {
            f = (t - a.offset) / Math.max(b.offset - a.offset, 1e-6);
        }
        for (let c = 0; c < 3; c++) {
            const v = a.rgb[c] + (b.rgb[c] - a.rgb[c]) * f;
            out[i * 4 + c] = Math.round(v * 255);
        }
        out[i * 4 + 3] = 255;
    }
    return out;
}

// TRAIL_SAMPLES quads, one per trail segment: corner + segment index.
// Room for `n` instances, rounded up to one of 8 steps per power of two
// (at most 12.5% spare).
function instanceBucket(n: number): number {
    if (n <= 0) {
        return 0;
    }
    const step = 2 ** Math.max(Math.floor(Math.log2(n)) - 3, 0);
    return Math.ceil(n / step) * step;
}

// `segments` quads per instance, one per segment of the trail from the
// head; 1 draws only the head, for `streak` 0.
function trailGeometry(
    instanceCount: number,
    segments = TRAIL_SAMPLES,
): EffectGeometry {
    const corners = [-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5];
    const position = new Float32Array(segments * 8);
    const seg = new Float32Array(segments * 4);
    const indices = new Uint16Array(segments * 6);
    for (let s = 0; s < segments; s++) {
        position.set(corners, s * 8);
        seg.fill(s, s * 4, s * 4 + 4);
        const v = s * 4;
        indices.set([v, v + 1, v + 2, v, v + 2, v + 3], s * 6);
    }
    return {
        attributes: {
            position: { data: position, itemSize: 2 },
            seg: { data: seg, itemSize: 1 },
        },
        indices,
        instanceCount,
    };
}

function smoothstep(e0: number, e1: number, x: number): number {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Effect
// ---------------------------------------------------------------------------

type ShadowLevel = {
    a: EffectRenderTarget;
    b: EffectRenderTarget;
};

// What the composite reads: the bloom and the blurred shadow coverage,
// null when off.
type Layers = {
    bloom: EffectRenderTarget | null;
    shadow: EffectRenderTarget | null;
    shadowAmount: number;
};

const NO_LAYERS: Layers = { bloom: null, shadow: null, shadowAmount: 0 };

// A pass's draw options without the uniforms, to prepare and to draw.
type PassOpts = Omit<EffectDrawOpts, "uniforms">;

// Which passes can draw this frame. A pass the params turn off counts
// as ready.
type Passes = {
    core: boolean;
    fireflies: boolean;
    bloom: boolean;
    shadow: boolean;
    all: boolean;
};

// Whether `float: true` targets are 16-bit, as the backend picks them.
function halfFloatTargets(ctx: EffectContext): boolean {
    const caps = ctx.capabilities;
    return ctx.backend === "webgpu"
        ? !(caps.float32Filterable && caps.float32Blendable)
        : !caps.float32Filterable;
}

// The particle buffer: HDR colour + depth, multisampled with `antialias`.
function makeScene(ctx: EffectContext, samples: 1 | 4): EffectRenderTarget {
    return ctx.createRenderTarget({ float: true, depth: true, samples });
}

/**
 * Particles that flow over the surface of the element's silhouette,
 * extruded into 3D, and peel off it in curling wisps. Fibres are shaded
 * from the shape's SDF, coloured by a gradient {@link SwirlParticleParams.palette}
 * (or the source colours, with `sourceColor`), with HDR sparkles and bloom.
 *
 * ```ts
 * vfx.add(img, { effect: new SwirlParticleEffect({ palette: "ember" }) });
 * ```
 *
 * The silhouette is the element's alpha (or the channel
 * {@link SwirlParticleParams.sourceChannel | sourceChannel} picks), read
 * back when the effect starts and again when the element's aspect ratio
 * changes. Call
 * {@link SwirlParticleEffect.refresh | refresh()} after its content
 * changes. An opaque photo becomes an extruded slab. The particles are
 * born over the first {@link SwirlParticleParams.intro | intro} seconds
 * (1.5 by default). The output is premultiplied over transparency, so set
 * the page background yourself. The camera
 * ({@link OrbitCameraParams}) is the one {@link GlassEffect} has, with
 * angles in degrees; `pointer: "tilt"` turns it towards the pointer. With
 * `cameraOrigin: "viewport"`, the default `pad` of 200 can clip an
 * element near the edge of the viewport.
 *
 * All params, `count` and `fireflyRatio` included, are read every frame,
 * so you can mutate `params` live. Numbers that are not finite fall back
 * to their defaults. Set `drag: true` to orbit the camera by dragging
 * the element, `shadow: true` to cast a drop shadow onto the page
 * behind, and `antialias: true` to smooth the fibres' edges.
 */
export class SwirlParticleEffect implements Effect {
    params: SwirlParticleParams;
    readonly #still: boolean;
    // Whether float targets are 16-bit: the core falls back to RGBA16F
    // without OES_texture_float_linear.
    #halfState = false;
    // This frame's params, checked (see resolveParams).
    readonly #r: Resolved;
    // The most particles the GPU's textures can hold (see maxCountFor).
    #maxCount = MAX_COUNT;
    #warnedCount = false;

    // The params resolved, with `count` held to what the GPU can hold.
    #resolve(): Resolved {
        const r = resolveParams(this.params, this.#r);
        if (r.count > this.#maxCount) {
            if (!this.#warnedCount) {
                this.#warnedCount = true;
                console.warn(
                    `[VFX-JS] SwirlParticleEffect: count ${r.count} is more than this GPU can hold; using ${this.#maxCount}.`,
                );
            }
            r.count = this.#maxCount;
        }
        return r;
    }

    // Reads the silhouette back: when the effect starts, on refresh(),
    // and when the element's aspect ratio changes.
    readonly #source = new SourceCapture({
        longSide: MASK_LONG,
        onRead: (r, isCurrent) => this.#onRead(r, isCurrent),
    });
    // `sourceChannel` of the last shape read; a change reads it again.
    #channel: SourceChannel | null = null;
    #pending: ShapeData | null = null;
    #shape: ShapeData | null = null;
    #needsReset = true;
    #simTime = 0;
    // Sim steps so far, a seed for the age rounding.
    #steps = 0;
    #stillDone = false;
    // Count the still frame was simulated with.
    #stillCount = 0;
    // Inputs of the drawn still frame; a change draws it again.
    #stillKey: unknown[] = [];

    // Particle state, stateWidth² particles. Grows with `count`.
    #stateWidth = 0;
    #pos: EffectRenderTarget | null = null;
    #vel: EffectRenderTarget | null = null;
    #scene: EffectRenderTarget | null = null;
    // Samples #scene was created with: 4 with `antialias`.
    #sceneSamples: 1 | 4 = 1;
    // The buffer `antialias` asks for, drawn once its shaders are ready.
    #nextScene: EffectRenderTarget | null = null;
    // Whether the particles have been drawn yet. Until then, the output
    // stays transparent.
    #shown = false;
    #bloom: BloomPyramid | null = null;
    // Scene size the bloom pyramid was made for.
    #bloomBase: [number, number] = [0, 0];
    #shadow: ShadowLevel[] = [];
    #shadowBase: [number, number] = [0, 0];
    // Running average of the level 0 coverage (persistent: ping-pong).
    #shadowHist: EffectRenderTarget | null = null;
    // False restarts the average on the next shadow frame.
    #shadowHistValid = false;
    #layers: Layers = NO_LAYERS;
    // Seconds the simulation advanced this frame.
    #frameDt = 0;
    // Camera of the last drawn frame; "repel" pushes in its view.
    #cam: OrbitCameraView | null = null;
    // Per particle colour, written once a frame (see the attr shader).
    #attrA: EffectRenderTarget | null = null;

    // Trail history: TRAIL_SAMPLES copies of the position texture, tiled in
    // one atlas, written round-robin. #histTime holds the sim time each
    // slot was written (-Infinity: never).
    #hist: EffectRenderTarget | null = null;
    #histTime: number[] = new Array(TRAIL_SAMPLES).fill(-Infinity);
    #histHead = TRAIL_SAMPLES - 1;
    #lastPush = -Infinity;

    #sdfTex: EffectTexture | null = null;
    #spawnTex: EffectTexture | null = null;
    #paletteTex: EffectTexture | null = null;
    #paletteTexels = new Uint8Array(PALETTE_SIZE * 4);
    // The palette last baked: the value, and for stops, a flat copy of
    // their offsets and colours to catch edits in place.
    #paletteSrc: SwirlParticleParams["palette"] | null = null;
    #paletteSnap: unknown[] = [];
    #paletteVersion = 0;

    // Draw geometry for the current body / firefly split (fireflies take
    // the first ids), rebuilt when it changes.
    #trails: EffectGeometry | null = null;
    #heads: EffectGeometry | null = null;
    // The body with only its head segment, for `streak` 0.
    #dots: EffectGeometry | null = null;
    #fireflies: EffectGeometry | null = null;
    #nBody = -1;
    #nFire = -1;
    // Instances the geometry has room for.
    #bodyCap = -1;
    #fireCap = -1;
    #slotQuad: EffectGeometry = {
        attributes: { position: { data: QUAD_VERTS, itemSize: 2 } },
    };

    #unsubRestored: (() => void) | null = null;
    // The camera: drags, the "tilt" and whether the pointer is in the
    // page, with window listeners while `drag` is on or `pointer` is not
    // "none".
    readonly #camera = new OrbitCamera(DEFAULT_PARAMS);
    // Smoothed repel pointer, element-local physical px, and the fade.
    #repelPos: [number, number] = [0, 0];
    #repelAmount = 0;

    constructor(
        initial: Partial<SwirlParticleParams> = {},
        opts: SwirlParticleEffectOptions = {},
    ) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
        this.#still = opts.still ?? false;
        this.#r = resolveParams(this.params);
    }

    setParams(updates: Partial<SwirlParticleParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        this.#halfState = halfFloatTargets(ctx);
        this.#maxCount = maxCountFor(ctx.capabilities.maxTextureSize);
        const r = this.#resolve();
        this.#allocState(ctx, stateSizeFromCount(r.count), false);
        this.#createScene(ctx, r.antialias ? 4 : 1);
        // On WebGPU the element shows as HTML while the composite builds.
        // WebGL hides it at add() and loads the shaders in render(), with
        // the output transparent until then. The other passes start
        // building in render().
        if (ctx.backend === "webgpu") {
            ctx.prepare({ wgsl: SHADERS.composite, target: ctx.target });
        }

        this.#unsubRestored = ctx.onContextRestored(() => {
            // Data textures upload themselves again. A readback in
            // flight was rejected; start over if it was the first.
            this.#source.contextRestored();
            this.#halfState = halfFloatTargets(ctx);
            // The state and trail history targets come back empty:
            // respawn and mark every history slot stale.
            this.#needsReset = true;
            this.#stillDone = false;
            this.#shadowHistValid = false;
        });
    }

    outputRect(dims: EffectDims): readonly [number, number, number, number] {
        return padOutputRect(padOf(this.params.pad, DEFAULT_PARAMS.pad), dims);
    }

    #createScene(ctx: EffectContext, samples: 1 | 4): EffectRenderTarget {
        this.#scene?.dispose();
        this.#nextScene?.dispose();
        this.#nextScene = null;
        const scene = makeScene(ctx, samples);
        this.#scene = scene;
        this.#sceneSamples = samples;
        return scene;
    }

    // The buffer for this frame. An `antialias` change takes over once
    // the particle shaders for its sample count are ready.
    #sceneFor(ctx: EffectContext, samples: 1 | 4): EffectRenderTarget {
        const scene = this.#scene as EffectRenderTarget;
        if (samples === this.#sceneSamples) {
            this.#nextScene?.dispose();
            this.#nextScene = null;
            return scene;
        }
        if (!this.#shown) {
            return this.#createScene(ctx, samples);
        }
        this.#nextScene ??= makeScene(ctx, samples);
        const next = this.#nextScene;
        const ready =
            this.#prepare(ctx, this.#bodyOpts(next)) &&
            this.#prepare(ctx, this.#fireflyOpts(next));
        if (!ready) {
            return scene;
        }
        this.#nextScene = null;
        scene.dispose();
        this.#scene = next;
        this.#sceneSamples = samples;
        return next;
    }

    // (Re)allocate the per-particle targets, stateWidth² particles. With
    // `migrate`, the particles that exist carry over and the new ones
    // spawn; the trails regrow. Needs `render()` for the migration.
    #allocState(ctx: EffectContext, width: number, migrate: boolean): void {
        const oldPos = this.#pos;
        const oldVel = this.#vel;
        const oldWidth = this.#stateWidth;
        const stateOpts = {
            size: [width, width] as const,
            float: true,
            persistent: true,
            filter: "nearest" as const,
        };
        const pos = ctx.createRenderTarget(stateOpts);
        const vel = ctx.createRenderTarget(stateOpts);
        this.#stateWidth = width;
        if (
            migrate &&
            oldPos &&
            oldVel &&
            !this.#needsReset &&
            this.#sdfTex &&
            this.#spawnTex
        ) {
            ctx.draw({
                ...this.#simOpts(pos, vel),
                uniforms: {
                    ...this.#simUniforms(ctx),
                    posTex: oldPos,
                    velTex: oldVel,
                    oldPosTex: oldPos,
                    oldVelTex: oldVel,
                    oldWidth,
                    oldCount: oldWidth * oldWidth,
                    reset: 2,
                    dt: 0,
                },
            });
        } else {
            this.#needsReset = true;
        }
        oldPos?.dispose();
        oldVel?.dispose();
        this.#attrA?.dispose();
        this.#hist?.dispose();
        this.#pos = pos;
        this.#vel = vel;
        const attrOpts = { ...stateOpts, persistent: false };
        this.#attrA = ctx.createRenderTarget(attrOpts);
        this.#hist = ctx.createRenderTarget({
            ...attrOpts,
            size: [width * HIST_COLS, width * HIST_ROWS],
        });
        // The new atlas reads as generation 0 everywhere; mark it stale.
        if (!this.#needsReset) {
            this.#resetHistory(ctx);
        }
    }

    render(ctx: EffectContext): void {
        if (!this.#scene || !this.#pos || !this.#vel) {
            return;
        }
        const r = this.#resolve();

        if (
            this.#source.phase === "idle" &&
            this.#channel !== null &&
            sourceChannelOf(this.params.sourceChannel) !== this.#channel
        ) {
            this.#source.refresh();
        }
        // The aspect watch waits while a shape read back waits to upload.
        if (this.#source.phase !== "idle" || !this.#pending) {
            this.#source.update(ctx);
        }
        if (this.#pending) {
            this.#upload(ctx, this.#pending);
            // The first shape spawns every particle. A new one takes over
            // without a reset: the particles flow onto it and respawn on
            // it. A still frame is simulated again from scratch.
            if (!this.#shape || this.#still) {
                this.#needsReset = true;
            }
            this.#shape = this.#pending;
            this.#pending = null;
        }
        this.#updatePalette(ctx);
        this.#syncGeometry(ctx);

        // `antialias` changed: a buffer with the other sample count.
        const scene = this.#sceneFor(ctx, r.antialias ? 4 : 1);
        // Passes start building here, while the shape is still being read.
        const passes = this.#passes(ctx, scene);
        const dataReady = !!(
            this.#shape &&
            this.#sdfTex &&
            this.#spawnTex &&
            this.#paletteTex
        );
        // The first frame waits for every pass it draws; later, a pass
        // that is still building is left out until it is ready.
        const canDraw = dataReady && (this.#shown ? passes.core : passes.all);
        if (canDraw) {
            // `count` grew past the state: reallocate it.
            if (r.count > this.#stateWidth ** 2) {
                this.#allocState(ctx, stateSizeFromCount(r.count), true);
            }
            if (this.#still && r.count !== this.#stillCount) {
                this.#needsReset = true;
            }
            // A still frame that's done is drawn again only when what it
            // shows changed.
            const keyChanged =
                this.#still && this.#updateStillKey(ctx, scene, passes);
            if (
                !this.#still ||
                !this.#stillDone ||
                this.#needsReset ||
                keyChanged
            ) {
                // Capped like the sim, so a stall doesn't teleport the
                // particles; the orbit animation and fireflies follow the
                // sim time.
                const dt = clampDt(ctx.deltaTime) || 0;
                this.#updateRepel(ctx, dt);
                this.#simulate(ctx, dt);
                this.#cam = this.#updateCamera(ctx, dt);
                const shadow = this.#drawParticles(
                    ctx,
                    scene,
                    this.#cam,
                    passes,
                );
                this.#layers = {
                    bloom: passes.bloom ? this.#drawBloom(ctx, scene) : null,
                    shadow: shadow ? shadow.tex : null,
                    shadowAmount: shadow ? shadow.amount : 0,
                };
                this.#shown = true;
            }
        } else if (!this.#shown) {
            this.#layers = NO_LAYERS;
        }
        // The stage output starts each frame cleared: transparent until
        // the composite is ready.
        if (!ctx.prepare({ wgsl: SHADERS.composite, target: ctx.target })) {
            return;
        }
        const layers = this.#layers;
        ctx.draw({
            wgsl: SHADERS.composite,
            uniforms: {
                scene,
                bloomTex: layers.bloom ?? scene,
                shadowTex: layers.shadow ?? scene,
                hasScene: this.#shown ? 1 : 0,
                bloom: layers.bloom ? r.bloom : 0,
                shadowAmount: layers.shadow ? layers.shadowAmount : 0,
                shadowColor: r.shadowColor,
                fragHeight: ctx.target
                    ? ctx.target.height
                    : ctx.dims.canvasPixel[1],
            },
            target: ctx.target,
        });
    }

    // Whether a pass can draw now; starts building it if not. Null is a
    // pass that doesn't draw.
    #prepare(ctx: EffectContext, opts: PassOpts | null): boolean {
        return !opts || ctx.prepare(opts);
    }

    // Which passes this frame can draw, for what the params ask for.
    // Every pass the params don't ask for counts as ready.
    #passes(ctx: EffectContext, scene: EffectRenderTarget): Passes {
        const pos = this.#pos as EffectRenderTarget;
        const vel = this.#vel as EffectRenderTarget;
        const hist = this.#hist as EffectRenderTarget;
        const attrA = this.#attrA as EffectRenderTarget;
        // Each pass is asked every frame, so all of them start building.
        const core = [
            this.#prepare(ctx, this.#simOpts(pos, vel)),
            this.#prepare(ctx, { wgsl: SHADERS.histClear, target: hist }),
            this.#prepare(ctx, this.#histPushOpts(hist)),
            this.#prepare(
                ctx,
                this.#nBody > 0 ? { wgsl: SHADERS.attr, target: attrA } : null,
            ),
            this.#prepare(ctx, this.#bodyOpts(scene)),
        ].every(Boolean);
        const fireflies = this.#prepare(ctx, this.#fireflyOpts(scene));

        let bloom = true;
        if (this.#r.bloom > 0) {
            const { down, up } = this.#bloomPyramid(ctx, scene);
            bloom = [
                this.#prepare(ctx, {
                    wgsl: SHADERS.bloomPrefilter,
                    target: down[0],
                }),
                this.#prepare(
                    ctx,
                    down.length > 1
                        ? { wgsl: SHADERS.bloomDown, target: down[1] }
                        : null,
                ),
                this.#prepare(
                    ctx,
                    up.length > 0
                        ? { wgsl: BLOOM_SHADERS.upsample, target: up[0] }
                        : null,
                ),
            ].every(Boolean);
        }

        let shadow = true;
        if (this.#shadowAmount() > 0) {
            this.#shadowTargets(ctx, scene);
            const shadowHist = this.#shadowHist as EffectRenderTarget;
            const { a, b } = this.#shadowLevel(ctx, 0);
            shadow = [
                this.#prepare(ctx, this.#shadowOpts(a)),
                this.#prepare(ctx, {
                    wgsl: SHADERS.shadowAccum,
                    target: shadowHist,
                }),
                this.#prepare(ctx, { wgsl: SHADERS.shadowBlur, target: b }),
                this.#prepare(ctx, { wgsl: SHADERS.bloomDown, target: a }),
            ].every(Boolean);
        }
        return {
            core,
            fireflies,
            bloom,
            shadow,
            all: core && fireflies && bloom && shadow,
        };
    }

    #simOpts(pos: EffectRenderTarget, vel: EffectRenderTarget): PassOpts {
        return { wgsl: SHADERS.sim, target: [pos, vel] };
    }

    #histPushOpts(hist: EffectRenderTarget): PassOpts {
        return {
            wgsl: SHADERS.histPush,
            geometry: this.#slotQuad,
            target: hist,
        };
    }

    #bodyOpts(scene: EffectRenderTarget): PassOpts | null {
        const trails = this.#trails;
        if (this.#nBody <= 0 || !trails) {
            return null;
        }
        return {
            wgsl: SHADERS.body,
            // Without a streak only the head segment draws.
            geometry: this.#r.streak > 0 ? trails : (this.#dots ?? trails),
            target: scene,
            depthTest: true,
            blend: "none",
        };
    }

    #fireflyOpts(scene: EffectRenderTarget): PassOpts | null {
        const fireflies = this.#fireflies;
        if (this.#nFire <= 0 || !fireflies) {
            return null;
        }
        return {
            wgsl: SHADERS.firefly,
            geometry: fireflies,
            target: scene,
            depthTest: true,
            depthWrite: false,
            blend: "additive",
        };
    }

    #shadowOpts(cover: EffectRenderTarget): PassOpts | null {
        const heads = this.#heads;
        if (!heads) {
            return null;
        }
        return {
            wgsl: SHADERS.shadow,
            geometry: heads,
            target: cover,
            blend: "none",
        };
    }

    // Opacity of the shadow this frame; 0 when off. A light from behind
    // the page casts no shadow; fade it out as the light grazes the page.
    #shadowAmount(): number {
        const r = this.#r;
        const amount = r.shadowOpacity * smoothstep(0, 0.25, r.light[2]);
        return r.shadow && amount > 0 && this.#nBody > 0 ? amount : 0;
    }

    // Writes what the still frame depends on into #stillKey; true when
    // something changed.
    #updateStillKey(
        ctx: EffectContext,
        scene: EffectRenderTarget,
        passes: Passes,
    ): boolean {
        const r = this.#r;
        const key = this.#stillKey;
        let n = 0;
        let changed = false;
        const put = (v: unknown) => {
            if (key[n] !== v) {
                key[n] = v;
                changed = true;
            }
            n++;
        };
        for (const k of NUM_KEYS) {
            put(r[k]);
        }
        put(r.pad);
        put(r.shadow);
        put(r.light[0]);
        put(r.light[1]);
        put(r.light[2]);
        put(r.lightColor);
        put(r.fireflyColor);
        put(r.shadowColor);
        put(this.#paletteVersion);
        put(this.#stateWidth);
        put(scene.width);
        put(scene.height);
        put(this.#sceneSamples);
        // A pass that was still building is drawn once it is ready.
        put(passes.fireflies);
        put(passes.bloom);
        put(passes.shadow);
        // The camera frames the element in the output rect: with
        // "fullscreen" the scene keeps its size when the element doesn't.
        const dims = ctx.dims;
        const [ox, oy] = padOutputRect(r.pad, dims);
        put(dims.elementPixel[0]);
        put(dims.elementPixel[1]);
        put(ox);
        put(oy);
        // "viewport": the camera follows the element's place in it.
        put(r.cameraOrigin);
        if (r.cameraOrigin === "viewport") {
            put(dims.canvasRect[0] + dims.canvasRect[2] / 2);
            put(dims.canvasRect[1] + dims.canvasRect[3] / 2);
        }
        return changed;
    }

    /**
     * Capture the element's silhouette again, for when its content
     * changed: an image's `src` swapped, a text edit. For an `<img>`,
     * call it after `vfx.update(img)` has reloaded the image.
     *
     * The particles keep flowing over the current shape until the new
     * one has been read back (a few frames later), then flow onto it, and
     * respawn on it. A change of the element's aspect ratio is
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
            smoothRadius: 1,
            smoothPasses: 1,
            spawn: true,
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

    // Upload the SDF and spawn textures, replacing the current ones.
    #upload(ctx: EffectContext, shape: ShapeData): void {
        this.#disposeShapeTextures();
        // Half float so it can be filtered linearly everywhere.
        this.#sdfTex = ctx.createDataTexture(shape.sdf, {
            size: [shape.sdfW, shape.sdfH],
            format: "rgba16f",
            filter: "linear",
        });
        this.#spawnTex = ctx.createDataTexture(shape.spawn, {
            size: [SPAWN_SIZE, SPAWN_SIZE],
            format: "rgba32f",
        });
    }

    #disposeShapeTextures(): void {
        this.#sdfTex?.dispose();
        this.#spawnTex?.dispose();
        this.#sdfTex = null;
        this.#spawnTex = null;
    }

    // Whether the palette is the one last baked, stops edited in place
    // included. No allocation when it is.
    #paletteUnchanged(palette: SwirlParticleParams["palette"]): boolean {
        if (palette !== this.#paletteSrc) {
            return false;
        }
        if (!Array.isArray(palette)) {
            return true;
        }
        const snap = this.#paletteSnap;
        if (snap.length !== palette.length * 2) {
            return false;
        }
        for (let i = 0; i < palette.length; i++) {
            const s = palette[i];
            if (snap[i * 2] !== s?.offset || snap[i * 2 + 1] !== s?.color) {
                return false;
            }
        }
        return true;
    }

    // Re-bake the gradient texture when the palette changes.
    #updatePalette(ctx: EffectContext): void {
        const palette = this.params.palette;
        if (this.#paletteTex && this.#paletteUnchanged(palette)) {
            return;
        }
        this.#paletteTexels.set(bakePalette(palette));
        if (this.#paletteTex) {
            this.#paletteTex.update();
        } else {
            this.#paletteTex = ctx.createDataTexture(this.#paletteTexels, {
                size: [PALETTE_SIZE, 1],
                filter: "linear",
            });
        }
        this.#paletteSrc = palette;
        this.#paletteSnap = Array.isArray(palette)
            ? palette.flatMap((s) => [s?.offset, s?.color])
            : [];
        this.#paletteVersion++;
    }

    // Body and firefly geometry for this frame's count and ratio.
    // Instance counts are fixed when a geometry is compiled, so a new
    // split gets new (small) geometries.
    #syncGeometry(ctx: EffectContext): void {
        const r = this.#r;
        const nFire = Math.min(r.count, Math.round(r.count * r.fireflyRatio));
        const nBody = r.count - nFire;
        this.#nBody = nBody;
        this.#nFire = nFire;
        // The geometry is made for a bucket of counts, so animating `count`
        // or `fireflyRatio` does not rebuild it every frame.
        const bodyCap = instanceBucket(nBody);
        if (bodyCap !== this.#bodyCap) {
            if (this.#trails) {
                ctx.releaseGeometry(this.#trails);
            }
            if (this.#dots) {
                ctx.releaseGeometry(this.#dots);
            }
            if (this.#heads) {
                ctx.releaseGeometry(this.#heads);
            }
            this.#trails = trailGeometry(bodyCap);
            this.#dots = trailGeometry(bodyCap, 1);
            this.#heads = {
                attributes: { position: { data: QUAD_VERTS, itemSize: 2 } },
                instanceCount: bodyCap,
            };
            this.#bodyCap = bodyCap;
        }
        const fireCap = instanceBucket(nFire);
        if (fireCap !== this.#fireCap) {
            if (this.#fireflies) {
                ctx.releaseGeometry(this.#fireflies);
            }
            // One sprite quad per instance; the id is the instance index.
            this.#fireflies = {
                attributes: { position: { data: QUAD_VERTS, itemSize: 2 } },
                instanceCount: fireCap,
            };
            this.#fireCap = fireCap;
        }
    }

    #shapeUniforms(): EffectUniforms {
        const halfDepth = this.#r.depth / 2;
        const uniforms: EffectUniforms = {
            sdfRect: this.#shape?.sdfRect ?? [0, 0, 1, 1],
            halfDepth,
            rounding: Math.min(0.025, halfDepth * 0.5),
            stateWidth: this.#stateWidth,
            spawnSize: SPAWN_SIZE,
            spawnSideShare: spawnSideShare(this.#shape, halfDepth),
        };
        if (this.#sdfTex && this.#spawnTex) {
            uniforms.sdfTex = this.#sdfTex;
            uniforms.spawnTex = this.#spawnTex;
        }
        return uniforms;
    }

    // Once a frame: ease the repel force towards what the pointer asks
    // for, over the frame's dt (the one the sim advances by).
    // Frame-rate independent.
    #updateRepel(ctx: EffectContext, dt: number): void {
        const r = this.#r;
        const repel =
            !this.#still && r.pointer === "repel" && this.#camera.pointerIn;
        if (repel) {
            // y up, like the camera's origin and the sim.
            const mx = ctx.mouse[0];
            const my = ctx.dims.elementPixel[1] - ctx.mouse[1];
            if (this.#repelAmount <= 0) {
                // Appear under the pointer, not sweep in from where it left.
                this.#repelPos = [mx, my];
            } else {
                const k = 1 - Math.exp(-dt / REPEL_POS_TAU);
                this.#repelPos[0] += (mx - this.#repelPos[0]) * k;
                this.#repelPos[1] += (my - this.#repelPos[1]) * k;
            }
        }
        const step = dt / REPEL_FADE;
        this.#repelAmount = repel
            ? Math.min(this.#repelAmount + step, 1)
            : Math.max(this.#repelAmount - step, 0);
    }

    // The camera at the current sim time; eases the "tilt" over `dt`.
    // Also keeps the window listeners in step with `drag` and `pointer`.
    #updateCamera(ctx: EffectContext, dt: number): OrbitCameraView {
        const r = this.#r;
        return this.#camera.update(r, {
            time: this.#simTime,
            dt,
            dims: ctx.dims,
            outputRect: padOutputRect(r.pad, ctx.dims),
            mouse: ctx.mouse,
            mouseViewport: ctx.mouseViewport,
            pixelRatio: ctx.pixelRatio,
            live: !this.#still,
            tilt: r.pointer === "tilt",
            trackPointer: r.pointer !== "none",
        });
    }

    // Uniforms of every sim draw but the state and the step.
    #simUniforms(ctx: EffectContext): EffectUniforms {
        const r = this.#r;
        const spawn = this.#spawnTex;
        return {
            ...this.#shapeUniforms(),
            count: r.count,
            lifeMean: r.life,
            // A still frame is simulated from scratch: no intro.
            intro: this.#still ? 0 : r.intro,
            swirl: r.swirl,
            curl: r.curl,
            curlScale: r.curlScale,
            speed: r.speed,
            attract: r.attract,
            peel: r.peel,
            time: this.#simTime,
            halfState: this.#halfState ? 1 : 0,
            frameSeed: this.#steps,
            // Only read when the state grows; bound to something that is
            // never the target.
            ...(spawn ? { oldPosTex: spawn, oldVelTex: spawn } : {}),
            oldWidth: 1,
            oldCount: 0,
            ...this.#repelUniforms(ctx),
        };
    }

    // Advance the simulation by `frameDt` seconds (already clamped), in
    // steps of at most SIM_STEP.
    #simulate(ctx: EffectContext, frameDt: number): void {
        const pos = this.#pos;
        const vel = this.#vel;
        if (!pos || !vel || !this.#sdfTex || !this.#spawnTex) {
            return;
        }
        let steps: number;
        let dt: number;
        if (this.#still) {
            this.#frameDt = 0;
            if (this.#stillDone && !this.#needsReset) {
                return;
            }
            steps = STILL_STEPS;
            dt = 1 / 60;
        } else {
            this.#frameDt = frameDt;
            // At least one pass, as a frame with dt 0 always ran one.
            steps = clamp(Math.ceil(frameDt / SIM_STEP), 1, MAX_SUBSTEPS);
            dt = frameDt / steps;
        }
        if (this.#needsReset && this.#still) {
            // Each still starts from the same clock, so it shows the same
            // view and flow. The orbit camera follows the clock back.
            this.#simTime = 0;
            this.#steps = 0;
        }
        const base = this.#simUniforms(ctx);
        if (this.#needsReset) {
            ctx.draw({
                ...this.#simOpts(pos, vel),
                uniforms: {
                    ...base,
                    posTex: pos,
                    velTex: vel,
                    reset: 1,
                    dt: 0,
                },
            });
            this.#resetHistory(ctx);
            this.#needsReset = false;
            this.#shadowHistValid = false;
        }
        // The trail history is pushed per step: it is spaced by sim time,
        // so trails look the same whatever the frame rate.
        for (let i = 0; i < steps; i++) {
            this.#simTime += dt;
            this.#steps = (this.#steps + 1) % 0x100000;
            ctx.draw({
                ...this.#simOpts(pos, vel),
                uniforms: {
                    ...base,
                    posTex: pos,
                    velTex: vel,
                    reset: 0,
                    time: this.#simTime,
                    frameSeed: this.#steps,
                    dt,
                },
            });
            this.#pushHistory(ctx);
        }
        this.#stillDone = true;
        this.#stillCount = this.#r.count;
    }

    // Sim uniforms for "repel": the pointer in buffer px and the camera
    // of the last drawn frame, which is where the user sees the particles.
    #repelUniforms(ctx: EffectContext): EffectUniforms {
        const r = this.#r;
        const cam = this.#cam ?? this.#updateCamera(ctx, 0);
        return {
            repelForce:
                r.pointerRadius > 0 ? this.#repelAmount * r.pointerStrength : 0,
            repelPx: [
                this.#repelPos[0] - cam.origin[0],
                this.#repelPos[1] - cam.origin[1],
            ],
            repelRadiusPx: Math.max(r.pointerRadius * ctx.pixelRatio, 1),
            viewRot: cam.viewRot,
            camDist: cam.camDist,
            focalPx: cam.focalPx,
            eye: [cam.eye[0], cam.eye[1]],
            principalPx: cam.principalPx,
        };
    }

    // Mark every history slot stale: a generation no particle has.
    #resetHistory(ctx: EffectContext): void {
        if (this.#hist) {
            ctx.draw({ wgsl: SHADERS.histClear, target: this.#hist });
        }
        this.#histTime.fill(-Infinity);
        this.#histHead = TRAIL_SAMPLES - 1;
        this.#lastPush = -Infinity;
    }

    // Copy the positions into the next history slot once the sim has run
    // streak / (TRAIL_SAMPLES - 1) seconds since the last copy. Then the
    // history always spans at least `streak`, and the trail can be cut
    // at exactly `streak` seconds, frame-rate independent.
    #pushHistory(ctx: EffectContext): void {
        const hist = this.#hist;
        const pos = this.#pos;
        const vel = this.#vel;
        const streak = this.#r.streak;
        if (!hist || !pos || !vel || !(streak > 0)) {
            return;
        }
        const interval = streak / (TRAIL_SAMPLES - 1);
        if (this.#simTime - this.#lastPush < interval) {
            return;
        }
        const slot = (this.#histHead + 1) % TRAIL_SAMPLES;
        const col = slot % HIST_COLS;
        const row = Math.floor(slot / HIST_COLS);
        // Row 0 of the atlas is at the top, where clip y is 1.
        const left = (2 * col) / HIST_COLS - 1;
        const top = 1 - (2 * row) / HIST_ROWS;
        const sw = this.#stateWidth;
        ctx.draw({
            ...this.#histPushOpts(hist),
            uniforms: {
                posTex: pos,
                velTex: vel,
                slotRect: [
                    left,
                    top - 2 / HIST_ROWS,
                    left + 2 / HIST_COLS,
                    top,
                ],
                slotOrigin: [col * sw, row * sw],
            },
        });
        this.#histHead = slot;
        this.#histTime[slot] = this.#simTime;
        this.#lastPush = this.#simTime;
    }

    // Uniforms that let a vertex walk the history, newest sample first.
    #historyUniforms(): { histSlot: number[]; histAgo: number[] } {
        const histSlot: number[] = [];
        const histAgo: number[] = [];
        for (let j = 0; j < TRAIL_SAMPLES; j++) {
            const slot =
                (this.#histHead - j + TRAIL_SAMPLES * 2) % TRAIL_SAMPLES;
            const written = this.#histTime[slot];
            histSlot.push(slot);
            histAgo.push(
                Number.isFinite(written) ? this.#simTime - written : HIST_NEVER,
            );
        }
        return { histSlot, histAgo };
    }

    // Draws the particles into `scene`, and the shadow coverage when the
    // shadow is on. Returns the blurred coverage and its opacity.
    #drawParticles(
        ctx: EffectContext,
        scene: EffectRenderTarget,
        cam: OrbitCameraView,
        passes: Passes,
    ): { tex: EffectRenderTarget; amount: number } | null {
        const pos = this.#pos;
        const vel = this.#vel;
        const shape = this.#shape;
        const attrA = this.#attrA;
        const hist = this.#hist;
        if (!pos || !vel || !shape || !this.#paletteTex || !attrA || !hist) {
            return null;
        }
        const r = this.#r;
        const camDist = cam.camDist;
        const uniforms = {
            posTex: pos,
            stateWidth: this.#stateWidth,
            viewRot: cam.viewRot,
            camDist,
            camNear: camDist * NEAR_K,
            camFar: camDist * FAR_K,
            focalPx: cam.focalPx,
            eye: [cam.eye[0], cam.eye[1]] as [number, number],
            principalPx: cam.principalPx,
            bufferPx: [scene.width, scene.height] as [number, number],
            pointPx: r.pointSize * ctx.pixelRatio,
        };

        ctx.clear(scene);
        if (this.#nBody > 0) {
            // Colour per particle, shared by all segments of its trail.
            ctx.draw({
                wgsl: SHADERS.attr,
                uniforms: {
                    ...this.#shapeUniforms(),
                    posTex: pos,
                    viewRot: cam.viewRot,
                    velTex: vel,
                    count: r.count,
                    time: this.#simTime,
                    speed: r.speed,
                    paletteTex: this.#paletteTex,
                    src: ctx.src,
                    shapeHalf: shape.shapeHalf,
                    sourceColor: r.sourceColor,
                    lightDir: r.light,
                    lightColor: r.lightColor,
                    lightIntensity: r.lightIntensity,
                    ambient: r.ambient,
                    occlusion: r.occlusion,
                    glintAmount: r.glint,
                },
                target: attrA,
            });
        }
        const trail = {
            ...uniforms,
            ...this.#historyUniforms(),
            velTex: vel,
            histTex: hist,
            attrA,
            idOffset: this.#nFire,
            idEnd: r.count,
            streak: r.streak,
        };
        const body = this.#bodyOpts(scene);
        if (body) {
            ctx.draw({ ...body, uniforms: trail });
        }
        const fireflies = passes.fireflies ? this.#fireflyOpts(scene) : null;
        if (fireflies) {
            ctx.draw({
                ...fireflies,
                uniforms: {
                    ...uniforms,
                    idOffset: 0,
                    idEnd: this.#nFire,
                    time: this.#simTime,
                    fireflyIntensity: r.fireflyIntensity,
                    fireflyColor: r.fireflyColor,
                },
            });
        }

        const amount = this.#shadowAmount();
        if (!(amount > 0)) {
            // Free the targets; the average starts afresh when the
            // shadow comes back.
            this.#disposeShadow();
            return null;
        }
        const light = r.light;
        const tex = this.#drawShadow(ctx, scene, passes, {
            ...trail,
            shadowLight: [light[0], light[1], Math.max(light[2], 0.02)],
            shadowDepth: r.shadowDistance - r.depth / 2,
        });
        return tex ? { tex, amount } : null;
    }

    // The running average of the coverage, and the chain's base size, for
    // this scene size.
    #shadowTargets(
        ctx: EffectContext,
        scene: EffectRenderTarget,
    ): EffectRenderTarget {
        const bw = Math.max(1, Math.floor(scene.width / 2));
        const bh = Math.max(1, Math.floor(scene.height / 2));
        if (bw !== this.#shadowBase[0] || bh !== this.#shadowBase[1]) {
            this.#disposeShadow();
            this.#shadowBase = [bw, bh];
        }
        this.#shadowHist ??= ctx.createRenderTarget({
            size: [bw, bh],
            float: true,
            persistent: true,
            filter: "linear",
        });
        return this.#shadowHist;
    }

    // Level `i` of the shadow chain, allocated on first use.
    #shadowLevel(ctx: EffectContext, i: number): ShadowLevel {
        const levels = this.#shadow;
        while (levels.length <= i) {
            const k = 2 ** levels.length;
            const opts = {
                size: [
                    Math.max(1, Math.floor(this.#shadowBase[0] / k)),
                    Math.max(1, Math.floor(this.#shadowBase[1] / k)),
                ] as const,
                float: true,
                filter: "linear" as const,
            };
            levels.push({
                a: ctx.createRenderTarget(opts),
                b: ctx.createRenderTarget(opts),
            });
        }
        return levels[i];
    }

    // Planar projected shadow: the head capsule of each body particle,
    // flattened onto the page along the light, into a 1/2-res coverage
    // target. The coverage is averaged over the last frames, then
    // blurred on the coarsest level that holds the blur. Float targets
    // keep the soft falloff free of banding.
    #drawShadow(
        ctx: EffectContext,
        scene: EffectRenderTarget,
        passes: Passes,
        uniforms: EffectUniforms,
    ): EffectRenderTarget | null {
        const hist = this.#shadowTargets(ctx, scene);
        const cover = this.#shadowLevel(ctx, 0).a;
        const coverOpts = this.#shadowOpts(cover);
        // Still building: no shadow until it is ready.
        if (!passes.shadow || !coverOpts) {
            return null;
        }

        // The vertex shader works in scene px; NDC maps them onto this
        // smaller target as is.
        ctx.clear(cover);
        ctx.draw({ ...coverOpts, uniforms });

        // Average out the holes that move from frame to frame. Frame-rate
        // independent; a still frame has nothing to average.
        const amount =
            this.#shadowHistValid && !this.#still
                ? 1 - Math.exp(-this.#frameDt / SHADOW_TAU)
                : 1;
        ctx.draw({
            wgsl: SHADERS.shadowAccum,
            uniforms: { curTex: cover, histTex: hist, amount },
            target: hist,
        });
        this.#shadowHistValid = true;

        // Blur sigma in scene px, then in texels of the chosen level.
        const sigmaPx = this.#r.shadowSoftness * ctx.pixelRatio;
        let level = 0;
        while (
            level < SHADOW_LEVELS - 1 &&
            sigmaPx / 2 ** (level + 1) > SHADOW_MAX_SIGMA
        ) {
            level++;
        }
        // Level 0 of the chain is the average; level 0's `a` only holds
        // this frame's coverage.
        const levelSrc = (i: number) =>
            i === 0 ? hist : this.#shadowLevel(ctx, i).a;
        for (let i = 1; i <= level; i++) {
            const src = levelSrc(i - 1);
            ctx.draw({
                wgsl: SHADERS.bloomDown,
                uniforms: {
                    srcTex: src,
                    texel: [1 / src.width, 1 / src.height],
                },
                target: this.#shadowLevel(ctx, i).a,
            });
        }
        const src = levelSrc(level);
        const sigma = sigmaPx / 2 ** (level + 1);
        if (sigma < 0.3) {
            return src;
        }
        const { a, b } = this.#shadowLevel(ctx, level);
        const radius = Math.min(Math.ceil(sigma * 3), 24);
        ctx.draw({
            wgsl: SHADERS.shadowBlur,
            uniforms: { srcTex: src, dir: [1 / src.width, 0], sigma, radius },
            target: b,
        });
        ctx.draw({
            wgsl: SHADERS.shadowBlur,
            uniforms: { srcTex: b, dir: [0, 1 / b.height], sigma, radius },
            target: a,
        });
        return a;
    }

    #disposeShadow(): void {
        for (const l of this.#shadow) {
            l.a.dispose();
            l.b.dispose();
        }
        this.#shadowHist?.dispose();
        this.#shadowHist = null;
        this.#shadowHistValid = false;
        this.#shadow = [];
        this.#shadowBase = [0, 0];
    }

    #disposeBloom(): void {
        if (this.#bloom) {
            disposeBloomPyramid(this.#bloom);
        }
        this.#bloom = null;
        this.#bloomBase = [0, 0];
    }

    // The bloom targets for this scene size.
    #bloomPyramid(ctx: EffectContext, scene: EffectRenderTarget): BloomPyramid {
        if (
            !this.#bloom ||
            scene.width !== this.#bloomBase[0] ||
            scene.height !== this.#bloomBase[1]
        ) {
            this.#disposeBloom();
            this.#bloom = createBloomPyramid(
                ctx,
                scene.width,
                scene.height,
                BLOOM_LEVELS,
            );
            this.#bloomBase = [scene.width, scene.height];
        }
        return this.#bloom;
    }

    // The bloom of the sparkles: prefilter, a downsample chain, then
    // upsample and add back. Null, and no targets kept, at `bloom` 0.
    // It has to happen here, not in a chained BloomEffect: the composite
    // soft-clips the HDR sparkles, so a later effect never sees them.
    #drawBloom(
        ctx: EffectContext,
        scene: EffectRenderTarget,
    ): EffectRenderTarget | null {
        if (!(this.#r.bloom > 0)) {
            this.#disposeBloom();
            return null;
        }
        const pyramid = this.#bloomPyramid(ctx, scene);
        const down = pyramid.down;
        ctx.draw({
            wgsl: SHADERS.bloomPrefilter,
            uniforms: {
                scene,
                texel: [1 / scene.width, 1 / scene.height],
            },
            target: down[0],
        });
        for (let i = 1; i < down.length; i++) {
            const src = down[i - 1];
            ctx.draw({
                wgsl: SHADERS.bloomDown,
                uniforms: {
                    srcTex: src,
                    texel: [1 / src.width, 1 / src.height],
                },
                target: down[i],
            });
        }
        return upsampleBloomPyramid(ctx, pyramid, (_i, small) => ({
            texelSize: [1 / small.width, 1 / small.height],
            weightLarge: 1,
            weightSmall: BLOOM_SCATTER,
        }));
    }

    dispose(): void {
        this.#camera.dispose();
        this.#unsubRestored?.();
        this.#unsubRestored = null;
        this.#disposeShapeTextures();
        this.#paletteTex?.dispose();
        this.#paletteTex = null;
        this.#pos?.dispose();
        this.#vel?.dispose();
        this.#attrA?.dispose();
        this.#hist?.dispose();
        this.#scene?.dispose();
        this.#nextScene?.dispose();
        this.#nextScene = null;
        this.#shown = false;
        this.#disposeShadow();
        this.#disposeBloom();
        this.#pos = null;
        this.#vel = null;
        this.#attrA = null;
        this.#hist = null;
        this.#scene = null;
        this.#stateWidth = 0;
        // The core frees the compiled geometry with the chain.
        this.#trails = null;
        this.#dots = null;
        this.#heads = null;
        this.#fireflies = null;
        this.#nBody = -1;
        this.#nFire = -1;
        this.#bodyCap = -1;
        this.#fireCap = -1;

        // Start over like a new instance if it is added again.
        this.#source.reset();
        this.#channel = null;
        this.#pending = null;
        this.#shape = null;
        this.#needsReset = true;
        this.#simTime = 0;
        this.#steps = 0;
        this.#stillDone = false;
        this.#stillCount = 0;
        this.#stillKey = [];
        this.#layers = NO_LAYERS;
        this.#frameDt = 0;
        this.#cam = null;
        this.#histTime.fill(-Infinity);
        this.#histHead = TRAIL_SAMPLES - 1;
        this.#lastPush = -Infinity;
        this.#paletteSrc = null;
        this.#paletteSnap = [];
        this.#repelPos = [0, 0];
        this.#repelAmount = 0;
    }
}
