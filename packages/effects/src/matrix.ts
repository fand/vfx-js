// The "code rain" effect from the movie "Matrix".
// Generate rain drops on a grid, and show random text glyphs with colors.
// The output color is multiplied with the input source image's grayscale value.

import type { Effect, EffectContext, EffectTexture } from "@vfx-js/core";
import { wgslModules } from "./_wgsl-module.js";
import { MAX_STOPS, wgsl } from "./shaders/matrix.wgsl.js";

const SHADERS = wgslModules(wgsl, () => import("./shaders/matrix.glsl.js"));

/** RGBA colour, each channel in [0, 1]. */
export type MatrixColor = [number, number, number, number];

/**
 * Trail colour: a single {@link MatrixColor}, or an array of two or more
 * colour stops forming a gradient along each drop's trail (first stop at the
 * head, last at the tail end). Stops are interpolated in OKLCH.
 */
export type MatrixTrailColor = MatrixColor | MatrixColor[];

/**
 * The pool of glyphs rained down the columns. Pass a string (split per
 * Unicode code point) or an array of single chars. The order is irrelevant
 * — a random glyph is picked for every cell.
 */
export type MatrixGlyphs = string | readonly string[];

/**
 * Default glyph pool: half-width katakana (the look the film used) plus
 * digits and a few symbols. Mirrored katakana isn't reproducible from a
 * normal font, so these render upright.
 */
export const MATRIX_GLYPHS =
    'ﾊﾋﾌﾍﾎｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜｦﾝ0123456789Z:."=*+-<>|';

export type MatrixParams = {
    /**
     * Cell size in CSS px. A single number is a square cell; a
     * `[width, height]` tuple sets the axes independently. Glyphs keep
     * their native aspect (contain-fitted), so a non-square cell
     * letterboxes rather than stretching.
     */
    grid: number | [number, number];

    /**
     * Glyph pool rained down the columns, picked at random per cell.
     * Defaults to {@link MATRIX_GLYPHS}. Baked into the atlas at `init()`;
     * change it (or `font` / `fontWeight`) then call
     * {@link MatrixEffect.updateAtlas} (or re-add the effect) to rebuild.
     */
    glyphs?: MatrixGlyphs;

    /** CSS font family used to render the glyph atlas. */
    font: string;

    /** CSS font weight for the glyph atlas (`"normal"`, `"bold"`, 100–900). */
    fontWeight: string | number;

    /**
     * Character box aspect ratio (width / height). Omit to auto-measure it
     * from the font (advance over em height).
     */
    charAspect?: number;

    /**
     * Trail colour — the classic phosphor green. Pass an array of two or
     * more {@link MatrixColor} stops for a gradient along each drop's trail
     * (first at the head, last at the tail end), interpolated in OKLCH. Pair
     * with `tailFade: 0` to fade purely via the gradient.
     */
    color: MatrixTrailColor;

    /** Leading-glyph colour at the head of each stream (usually near-white). */
    headColor: MatrixColor;

    /** Cell backdrop behind the rain, non-premultiplied. */
    background: MatrixColor;

    /** Base fall speed in cells per second. Per-column randomised ±50%. */
    speed: number;

    /** Trail length in cells (how far the trail extends behind the head). */
    tail: number;

    /**
     * How much the trail dims toward its tail, in `[0, 1]`. `1` is the
     * classic bright-head / dim-tail falloff; `0` keeps the whole trail at
     * full brightness so you control the fade yourself via the colour
     * gradient (e.g. a `color` stop fading to transparent or black).
     */
    tailFade: number;

    /**
     * Drop spawn rate: how many new falling streams are born per second in
     * each column. Higher values spawn drops frequently (a busy, dense
     * downpour — drops overlap into near-continuous streams); lower values
     * leave long gaps between drops (sparse, intermittent rain).
     */
    birthRate: number;

    /** Glyph reshuffle rate in changes per second (`0` = static glyphs). */
    glyphSpeed: number;

    /** Overall gain on the rain brightness. */
    brightness: number;

    /**
     * Contrast of the source luminance, pivoting around mid-grey (0.5).
     * `1` leaves the input unchanged; `< 1` flattens it toward grey; `> 1`
     * deepens the split between dark and bright regions, so the picture
     * reads more sharply through the rain.
     */
    contrast: number;

    /** Flip the source luminance (rain shows through dark areas instead). */
    invert: boolean;

    /**
     * Random seed for the rain pattern (per-column speed/phase and the glyph
     * sequence). Any number; the same seed always reproduces the same
     * pattern, so pin it (with `VFX.setTime`) for deterministic
     * snapshots / visual regression tests. `0` is the default look.
     */
    seed: number;
};

const DEFAULT_PARAMS: MatrixParams = {
    grid: [12, 16],
    font: "monospace",
    fontWeight: "normal",
    color: [0.18, 1, 0.36, 1],
    headColor: [0.85, 1, 0.9, 1],
    background: [0, 0, 0, 1],
    speed: 10,
    tail: 18,
    tailFade: 1,
    birthRate: 0.6,
    glyphSpeed: 8,
    brightness: 1,
    contrast: 1,
    invert: false,
    seed: 0,
};

// Atlas glyph cell height (physical px). Oversized vs. typical on-screen
// cells so linear minification keeps glyphs crisp. Cell width tracks the
// widest glyph's advance so wide glyphs stay within their cell.
const GLYPH_PX = 64;

/** Split a glyph pool into single chars (per Unicode code point). */
function resolveGlyphs(glyphs: MatrixGlyphs): string[] {
    return Array.isArray(glyphs) ? [...glyphs] : Array.from(glyphs as string);
}

/** Normalize `grid` to a `[width, height]` pair in CSS px. */
function resolveGrid(grid: number | [number, number]): [number, number] {
    return typeof grid === "number" ? [grid, grid] : grid;
}

/**
 * Best-effort wait for `font` to be ready before rasterising the atlas. No-op
 * outside the browser / when the Font Loading API is unavailable.
 */
async function ensureFont(
    font: string,
    weight: string | number,
): Promise<void> {
    const fonts = (
        typeof document !== "undefined"
            ? (document as Document & { fonts?: FontFaceSet }).fonts
            : undefined
    ) as FontFaceSet | undefined;
    if (!fonts?.load) {
        return;
    }
    try {
        await fonts.load(`${weight} ${GLYPH_PX}px ${font}`);
        await fonts.ready;
    } catch {
        // Font unavailable — fall through and let canvas pick a fallback.
    }
}

/** Result of building the glyph atlas: the canvas plus its grid metrics. */
type AtlasBuild = {
    canvas: HTMLCanvasElement;
    cols: number;
    rows: number;
    cellW: number;
    cellH: number;
};

/**
 * Render the glyph pool into a single atlas canvas, laid out as a near-
 * square grid. Cell height is `GLYPH_PX`; cell width tracks the widest
 * glyph's advance so wide glyphs (e.g. full-width CJK) stay within their
 * cell. White glyphs on transparent; the shader reads coverage from the
 * alpha channel.
 */
function buildAtlas(
    chars: string[],
    font: string,
    weight: string | number,
    aspectOverride?: number,
): AtlasBuild {
    const n = Math.max(1, chars.length);
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const fontStr = `${weight} ${GLYPH_PX}px ${font}`;

    const canvas = document.createElement("canvas");
    // Measure cell width before resizing (resizing resets context state).
    let cellW: number;
    if (aspectOverride && aspectOverride > 0) {
        cellW = Math.max(1, Math.round(aspectOverride * GLYPH_PX));
    } else {
        const probe = canvas.getContext("2d");
        cellW = GLYPH_PX;
        if (probe) {
            probe.font = fontStr;
            // Size the cell to the widest glyph in the pool — not a fixed
            // probe char — so wide glyphs (e.g. full-width CJK) don't spill
            // into the neighbouring cell in the atlas.
            let maxAdvance = 0;
            for (const ch of chars) {
                maxAdvance = Math.max(maxAdvance, probe.measureText(ch).width);
            }
            if (maxAdvance > 0) {
                cellW = Math.max(1, Math.ceil(maxAdvance));
            }
        }
    }

    canvas.width = cols * cellW;
    canvas.height = rows * GLYPH_PX;

    const g = canvas.getContext("2d");
    if (g) {
        g.clearRect(0, 0, canvas.width, canvas.height);
        g.fillStyle = "#fff";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = fontStr;
        for (let i = 0; i < chars.length; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const cx = col * cellW + cellW / 2;
            const cy = row * GLYPH_PX + GLYPH_PX / 2;
            // Clip to the cell so ink that overshoots the advance can't bleed
            // into the next cell (extra guard on top of the max-advance width).
            g.save();
            g.beginPath();
            g.rect(col * cellW, row * GLYPH_PX, cellW, GLYPH_PX);
            g.clip();
            g.fillText(chars[i], cx, cy);
            g.restore();
        }
    }
    return { canvas, cols, rows, cellW, cellH: GLYPH_PX };
}

// --- Trail-colour gradient -------------------------------------------------
//
// The trail colour is one colour or a list of stops, passed straight to the
// shader as sRGB; OKLCH interpolation happens on the GPU (see `oklchMix`).

/** Is the value a list of colour stops (vs. a single RGBA colour)? */
function isColorStops(c: MatrixTrailColor): c is MatrixColor[] {
    return Array.isArray(c[0]);
}

/** Normalize the trail-colour param to a non-empty stop list. */
function resolveColorStops(c: MatrixTrailColor): MatrixColor[] {
    if (isColorStops(c)) {
        return c.length > 0 ? c : [DEFAULT_PARAMS.color as MatrixColor];
    }
    return [c as MatrixColor];
}

/**
 * Pack the stops into the shader's fixed-size `vec4[MAX_STOPS]` uniform
 * (extra stops past the cap are dropped). Returns the flat array and the
 * active stop count.
 */
function buildStops(c: MatrixTrailColor): {
    data: Float32Array;
    count: number;
} {
    const stops = resolveColorStops(c).slice(0, MAX_STOPS);
    const data = new Float32Array(MAX_STOPS * 4);
    for (let i = 0; i < stops.length; i++) {
        data.set(stops[i], i * 4);
    }
    return { data, count: stops.length };
}

/**
 * Params in the form the shader and atlas builder consume: grid and the
 * scalar knobs sanitized, the trail colour packed into gradient stops. Built
 * once in the constructor and patched in `setParams`, so `render` reads it
 * straight without re-sanitizing each frame.
 */
type MatrixInternalParams = {
    grid: [number, number];
    glyphs?: MatrixGlyphs;
    font: string;
    fontWeight: string | number;
    charAspect?: number;
    stops: ReturnType<typeof buildStops>;
    headColor: MatrixColor;
    background: MatrixColor;
    speed: number;
    tail: number;
    tailFade: number;
    birthRate: number;
    glyphSpeed: number;
    brightness: number;
    contrast: number;
    invert: number;
    seed: number;
};

/** Sanitize the given params and patch the set keys into `target`. */
function applyParams(
    target: MatrixInternalParams,
    p: Partial<MatrixParams>,
): void {
    if (p.grid !== undefined) {
        const [gx, gy] = resolveGrid(p.grid);
        target.grid = [Math.max(1, gx), Math.max(1, gy)];
    }
    if (p.glyphs !== undefined) {
        target.glyphs = p.glyphs;
    }
    if (p.font !== undefined) {
        target.font = p.font;
    }
    if (p.fontWeight !== undefined) {
        target.fontWeight = p.fontWeight;
    }
    if (p.charAspect !== undefined) {
        target.charAspect = p.charAspect;
    }
    if (p.color !== undefined) {
        target.stops = buildStops(p.color);
    }
    if (p.headColor !== undefined) {
        target.headColor = p.headColor;
    }
    if (p.background !== undefined) {
        target.background = p.background;
    }
    if (p.speed !== undefined) {
        target.speed = p.speed;
    }
    if (p.tail !== undefined) {
        target.tail = Math.max(1, p.tail);
    }
    if (p.tailFade !== undefined) {
        target.tailFade = Math.min(1, Math.max(0, p.tailFade));
    }
    if (p.birthRate !== undefined) {
        target.birthRate = Math.max(0, p.birthRate);
    }
    if (p.glyphSpeed !== undefined) {
        target.glyphSpeed = Math.max(0, p.glyphSpeed);
    }
    if (p.brightness !== undefined) {
        target.brightness = Math.max(0, p.brightness);
    }
    if (p.contrast !== undefined) {
        target.contrast = Math.max(0, p.contrast);
    }
    if (p.invert !== undefined) {
        target.invert = p.invert ? 1 : 0;
    }
    if (p.seed !== undefined) {
        target.seed = p.seed;
    }
}

/** Build a full internal-params set from a complete {@link MatrixParams}. */
function toInternalParams(p: MatrixParams): MatrixInternalParams {
    const target = {} as MatrixInternalParams;
    applyParams(target, p);
    return target;
}

/**
 * "Digital rain" / Matrix-movie effect.
 *
 * @example
 * ```ts
 * vfx.add(el, { effect: new MatrixEffect({ grid: [12, 16] }) });
 * vfx.add(el, { effect: new MatrixEffect({ glyphs: "01", color: [0, 1, 0, 1] }) });
 * ```
 *
 * Splits the element into a grid and rains a random glyph down each column,
 * with a bright leading tip and a fading green trail. The source image's
 * grayscale is multiplied into the rain, so the picture emerges from the
 * falling characters.
 *
 * `grid`, `color`, `headColor`, `background`, `speed`, `tail`, `tailFade`,
 * `birthRate`, `glyphSpeed`, `brightness`, `contrast`, `invert`, and `seed`
 * are live (read every frame). `glyphs` / `font` / `fontWeight` / `charAspect` are
 * baked into the atlas at `init()` — after changing them via `setParams`,
 * call {@link MatrixEffect.updateAtlas} (or re-add the effect) to rebuild.
 */
export class MatrixEffect implements Effect {
    // Sanitized / pre-packed params; the raw MatrixParams is never kept.
    #params: MatrixInternalParams;

    #atlas: EffectTexture | null = null;
    #cols = 1;
    #rows = 1;
    #glyphCount = 1;
    #glyphAspect = 1;
    #ctx: EffectContext | null = null;

    constructor(initial: Partial<MatrixParams> = {}) {
        this.#params = toInternalParams({ ...DEFAULT_PARAMS, ...initial });
    }

    setParams(updates: Partial<MatrixParams>): void {
        applyParams(this.#params, updates);
    }

    async init(ctx: EffectContext): Promise<void> {
        if (typeof document === "undefined") {
            return;
        }
        this.#ctx = ctx;
        ctx.prepare({ wgsl: SHADERS.matrix });
        await this.#build(ctx);
    }

    /**
     * Rebuild the atlas from the current params, applying changes to the
     * baked fields (`glyphs` / `font` / `fontWeight` / `charAspect`) without
     * removing and re-adding the effect. Async — it may load fonts. No-op
     * before `init()`.
     *
     * Allocates a fresh atlas texture and disposes the previous one once the
     * swap is live, so repeated calls don't leak. Still rasterises the
     * atlas, so prefer occasional calls (e.g. on a settings change) over
     * per-frame use.
     */
    async updateAtlas(): Promise<void> {
        if (!this.#ctx) {
            return;
        }
        await this.#build(this.#ctx);
    }

    async #build(ctx: EffectContext): Promise<void> {
        const chars = resolveGlyphs(this.#params.glyphs ?? MATRIX_GLYPHS);
        if (chars.length === 0) {
            console.warn(
                "[VFX-JS] MatrixEffect: empty glyph pool; nothing will be rendered.",
            );
        }
        this.#glyphCount = Math.max(1, chars.length);
        await ensureFont(this.#params.font, this.#params.fontWeight);
        const built = buildAtlas(
            chars,
            this.#params.font,
            this.#params.fontWeight,
            this.#params.charAspect,
        );

        // Swap in the new atlas, then free the old one. Disposing after the
        // swap means any render() that ran between the awaits above still
        // sampled the previous, valid texture. No-op on the first build.
        const previous = this.#atlas;
        this.#cols = built.cols;
        this.#rows = built.rows;
        this.#glyphAspect = built.cellW / built.cellH;
        this.#atlas = ctx.wrapTexture(built.canvas, {
            autoUpdate: false,
            filter: "linear",
        });
        previous?.dispose();
    }

    render(ctx: EffectContext): void {
        if (!this.#atlas) {
            return;
        }
        const p = this.#params;
        const [ew, eh] = ctx.dims.elementPixel;
        const cellPx: [number, number] = [
            p.grid[0] * ctx.pixelRatio,
            p.grid[1] * ctx.pixelRatio,
        ];
        ctx.draw({
            wgsl: SHADERS.matrix,
            uniforms: {
                src: ctx.src,
                atlas: this.#atlas,
                elementPx: [Math.max(1, ew), Math.max(1, eh)],
                cellPx,
                cols: this.#cols,
                rows: this.#rows,
                glyphCount: this.#glyphCount,
                glyphAspect: this.#glyphAspect,
                time: ctx.time,
                colorStops: p.stops.data,
                colorStopCount: p.stops.count,
                headColor: p.headColor,
                background: p.background,
                speed: p.speed,
                tail: p.tail,
                tailFade: p.tailFade,
                birthRate: p.birthRate,
                glyphSpeed: p.glyphSpeed,
                brightness: p.brightness,
                contrast: p.contrast,
                invert: p.invert,
                seed: p.seed,
            },
            target: ctx.target,
        });
    }

    dispose(): void {
        this.#atlas?.dispose();
        this.#atlas = null;
        this.#ctx = null;
    }
}
