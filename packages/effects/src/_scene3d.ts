// The scene around the 3D silhouette effects (GlassEffect, BubbleEffect):
// the backdrop plane and its palette, the soft box lights, and the output
// passes (tone map, FXAA). Zero runtime deps.
import type {
    EffectContext,
    EffectRenderTarget,
    EffectTexture,
    EffectUniformValue,
} from "@vfx-js/core";
import { parseHexColor } from "./_figma-common.js";
import { padOutputRect } from "./_pad.js";
import { wgslModules } from "./_wgsl-module.js";
import { IMAGE_MODE } from "./shaders/_scene3d.wgsl.js";
import { wgsl } from "./shaders/scene3d.wgsl.js";

export { IMAGE_MODE };

const SHADERS = wgslModules(wgsl, () => import("./shaders/scene3d.glsl.js"));

/**
 * A procedural `backdrop` of `GlassEffect` and `BubbleEffect`,
 * coloured through the `backdropColors` palette. `"none"` is black.
 * `"marble"` is the contour bands of a slow noise field, like zebra
 * marble. `"flow"` runs through the palette diagonally, bent by a slow
 * noise field into wavering ribbons.
 */
export type BackdropPatternName =
    | "none"
    | "stripes"
    | "grid"
    | "marble"
    | "flow";

/** A preset for `backdropColors`, see {@link BACKDROP_PALETTES}. */
export type BackdropPaletteName = "mono" | "pastel" | "redblue";

/** The colours of each {@link BackdropPaletteName}, `#rrggbb`, in order. */
export const BACKDROP_PALETTES: Readonly<
    Record<BackdropPaletteName, readonly string[]>
> = {
    mono: ["#000000", "#ffffff"],
    pastel: ["#ff9f9f", "#dfdf80", "#9fff9f", "#80dfdf", "#9f9fff", "#df80df"],
    redblue: ["#e8102a", "#1a3fe0"],
};

/**
 * An image for `backdrop`. Strings other than a
 * {@link BackdropPatternName} are treated as URLs.
 */
export type BackdropImageSource =
    | HTMLImageElement
    | HTMLCanvasElement
    | HTMLVideoElement
    | ImageBitmap
    | string;

export const PATTERN_MODES: Record<BackdropPatternName, number> = {
    none: 0,
    stripes: 1,
    grid: 2,
    marble: 3,
    flow: 4,
};
// The palette texture is at least this wide, so a hard edge stays sharp
// when the pattern is magnified.
const PALETTE_MIN_TEXELS = 4096;
// Long side of the mipmapped copy of a backdrop image, at most.
const BACKDROP_MIP_LONG = 2048;

const HEX_RE = /^#?(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** RGB 0..1 of a `#rgb` / `#rrggbb` colour, or of `fallback` when it is not one. */
export function hexToRgb(
    hex: unknown,
    fallback = "#000000",
): [number, number, number] {
    const [r, g, b] = parseHexColor(
        typeof hex === "string" && HEX_RE.test(hex) ? hex : fallback,
    );
    return [r, g, b];
}

export function clampInt(
    v: number,
    lo: number,
    hi: number,
    fallback: number,
): number {
    return Number.isFinite(v)
        ? Math.min(Math.max(Math.round(v), lo), hi)
        : fallback;
}

/** `v` clamped to [lo, hi], or `fallback` when it is not a finite number. */
export function num(
    v: number,
    lo: number,
    hi: number,
    fallback: number,
): number {
    return Number.isFinite(v) ? Math.min(Math.max(v, lo), hi) : fallback;
}

export function isPattern(
    v: BackdropPatternName | BackdropImageSource,
): v is BackdropPatternName {
    return typeof v === "string" && v in PATTERN_MODES;
}

/**
 * The backdrop kind a shader for `backdrop` compiles (see `wgslScene`):
 * the pattern's mode, or the image's. An image keeps its kind while it
 * loads and shows as none, so the shader does not change when it is
 * ready.
 */
export function backdropKind(
    v: BackdropPatternName | BackdropImageSource,
): number {
    return isPattern(v) ? PATTERN_MODES[v] : IMAGE_MODE;
}

type BackdropElement = Exclude<BackdropImageSource, string>;

// Native size of a backdrop element; 0 while a video has no frame.
function sourceSize(el: BackdropElement): [number, number] {
    if (
        typeof HTMLImageElement !== "undefined" &&
        el instanceof HTMLImageElement
    ) {
        return [el.naturalWidth || el.width, el.naturalHeight || el.height];
    }
    if (
        typeof HTMLVideoElement !== "undefined" &&
        el instanceof HTMLVideoElement
    ) {
        return [el.videoWidth || el.width, el.videoHeight || el.height];
    }
    return [el.width, el.height];
}

// Whether the element has pixels to draw: an image that has loaded, a
// video with its first frame.
function sourceReady(el: BackdropElement): boolean {
    if (
        typeof HTMLImageElement !== "undefined" &&
        el instanceof HTMLImageElement
    ) {
        return el.complete && el.naturalWidth > 0;
    }
    if (
        typeof HTMLVideoElement !== "undefined" &&
        el instanceof HTMLVideoElement
    ) {
        return el.readyState >= 2;
    }
    return el.width > 0 && el.height > 0;
}

// The colours of a `backdropColors` value, at least two: one colour is a
// flat fill. Unknown names fall back to "mono".
function resolvePalette(
    v: BackdropPaletteName | readonly string[],
    presets: Readonly<Record<BackdropPaletteName, readonly string[]>>,
): string[] {
    const list =
        typeof v === "string"
            ? (presets[v as BackdropPaletteName] ?? presets.mono)
            : v;
    const colors = list.length > 0 ? [...list] : [...presets.mono];
    // A colour that is not `#rrggbb` takes the default palette's in its place.
    for (let i = 0; i < colors.length; i++) {
        if (typeof colors[i] !== "string" || !HEX_RE.test(colors[i])) {
            colors[i] = presets.mono[i % presets.mono.length];
        }
    }
    return colors.length === 1 ? [colors[0], colors[0]] : colors;
}

/**
 * The palette as a row of texels, every colour an equal run, and its
 * whole mip chain averaged exactly on the CPU, so the top level is the
 * palette's mean. The width is the number of colours times a power of
 * two, so each colour starts on a texel of every level narrower than it.
 * Two colours split at `1 - ratio` instead, so the second covers `ratio`
 * of the area and every level, the mean included, follows it; that
 * boundary can fall inside a texel, which then holds the exact mix.
 */
function bakePalette(colors: readonly string[], ratio: number): Float32Array[] {
    const n = colors.length;
    const rgb = colors.map((c) => hexToRgb(c));
    const w =
        n * 2 ** Math.max(0, Math.ceil(Math.log2(PALETTE_MIN_TEXELS / n)));
    // Prefix sums per channel, to average any range of texels.
    const sum = new Float64Array((w + 1) * 3);
    const split = (1 - ratio) * w;
    for (let i = 0; i < w; i++) {
        let c = rgb[Math.floor((i * n) / w)];
        if (n === 2) {
            // The share of the second colour in [i, i + 1].
            const t = Math.min(Math.max(i + 1 - split, 0), 1);
            c =
                t === 0
                    ? rgb[0]
                    : t === 1
                      ? rgb[1]
                      : (rgb[0].map(
                            (a, k) => a + (rgb[1][k] - a) * t,
                        ) as typeof c);
        }
        for (let k = 0; k < 3; k++) {
            sum[(i + 1) * 3 + k] = sum[i * 3 + k] + c[k];
        }
    }
    // The sum up to a fractional texel x.
    const at = (x: number, k: number) => {
        const i = Math.min(Math.floor(x), w - 1);
        return (
            sum[i * 3 + k] + (x - i) * (sum[(i + 1) * 3 + k] - sum[i * 3 + k])
        );
    };
    const levels: Float32Array[] = [];
    for (let lw = w; ; lw = Math.max(1, Math.floor(lw / 2))) {
        const data = new Float32Array(lw * 4);
        const span = w / lw;
        for (let j = 0; j < lw; j++) {
            for (let k = 0; k < 3; k++) {
                data[j * 4 + k] =
                    (at((j + 1) * span, k) - at(j * span, k)) / span;
            }
            data[j * 4 + 3] = 1;
        }
        levels.push(data);
        if (lw === 1) {
            break;
        }
    }
    return levels;
}

/** The params of the backdrop and the lights, as in GlassParams. */
export type SceneParams = {
    backdrop: BackdropPatternName | BackdropImageSource;
    backdropVisible: boolean;
    backdropScale: number;
    backdropDistance: number;
    backdropSpeed: number;
    backdropColors: BackdropPaletteName | readonly string[];
    backdropRatio: number;
    backdropSoftness: number;
    lightIntensity: number;
    lightSoftness: number;
};

/**
 * The backdrop's GPU resources: the baked palette, and the backdrop
 * image with its mipmapped copy. Call `update` once per frame, before
 * `uniforms`.
 */
export class SceneBackdrop {
    readonly #presets: Readonly<Record<BackdropPaletteName, readonly string[]>>;
    // Used in place of params that are not finite numbers.
    readonly #defaults: SceneParams;
    // The palette twice: repeating, and clamped for the grid.
    #paletteTex: EffectTexture | null = null;
    #paletteClampTex: EffectTexture | null = null;
    // The colours the palette was baked from.
    #paletteKey: string | null = null;
    #paletteSize = 2;

    // The backdrop image, and the param value it was loaded from.
    #image: EffectTexture | null = null;
    #imageKey: SceneParams["backdrop"] | null = null;
    #imageAspect = 1;
    #imageEl: BackdropElement | null = null;
    // The image copied into a mipmapped target, so it can be filtered by
    // the footprint of a pixel on it.
    #backdropMip: EffectRenderTarget | null = null;
    // Whether the target holds the image yet.
    #backdropCopied = false;
    // The image was wrapped before it had loaded: upload it again once it has.
    #imageWaiting = false;
    // Counts loads, so a stale URL load does not wrap its image.
    #loadId = 0;
    #disposed = false;

    constructor(
        presets: Readonly<Record<BackdropPaletteName, readonly string[]>>,
        defaults: SceneParams,
    ) {
        this.#presets = presets;
        this.#defaults = defaults;
    }

    update(ctx: EffectContext, p: SceneParams): void {
        this.#disposed = false;
        this.#updatePalette(ctx, p);
        this.#updateImage(ctx, p);
        this.#updateBackdropMip(ctx);
    }

    /**
     * The uniforms of `wgslScene`. `minDistance` keeps the backdrop
     * behind the shape; `fallback` fills samplers that are not ready.
     */
    uniforms(
        p: SceneParams,
        time: number,
        minDistance: number,
        fallback: EffectTexture,
    ): Record<string, EffectUniformValue> {
        const image =
            isPattern(p.backdrop) || !this.#backdropCopied
                ? null
                : this.#backdropMip;
        // An image that is still loading shows as black.
        const mode = isPattern(p.backdrop)
            ? PATTERN_MODES[p.backdrop]
            : image
              ? IMAGE_MODE
              : 0;
        const d = this.#defaults;
        return {
            backdropMode: mode,
            backdropTex: image ?? fallback,
            backdropAspect: this.#imageAspect,
            backdropVisible: p.backdropVisible ? 1 : 0,
            backdropScale: num(p.backdropScale, 1e-3, 1e3, d.backdropScale),
            backdropDistance: num(
                p.backdropDistance,
                minDistance,
                1e3,
                Math.max(d.backdropDistance, minDistance),
            ),
            backdropOffset:
                time * num(p.backdropSpeed, -1e3, 1e3, d.backdropSpeed),
            paletteTex:
                (mode === PATTERN_MODES.grid
                    ? this.#paletteClampTex
                    : this.#paletteTex) ?? fallback,
            paletteSize: this.#paletteSize,
            paletteShift:
                this.#paletteSize === 2
                    ? 0.5 - num(p.backdropRatio, 0, 1, d.backdropRatio) / 2
                    : 0,
            backdropSoftness: num(p.backdropSoftness, 0, 1, d.backdropSoftness),
            lightIntensity: num(p.lightIntensity, 0, 1e3, d.lightIntensity),
            lightSoftness: num(p.lightSoftness, 0, 1, d.lightSoftness),
        };
    }

    // Bake the palette into its texture when the colours change.
    #updatePalette(ctx: EffectContext, p: SceneParams): void {
        const colors = resolvePalette(p.backdropColors, this.#presets);
        // A two-colour palette has backdropRatio baked in.
        const r = p.backdropRatio;
        const ratio = Number.isFinite(r) ? Math.min(Math.max(r, 0), 1) : 0.5;
        const key =
            colors.length === 2
                ? `${colors.join(",")}|${ratio}`
                : colors.join(",");
        if (key === this.#paletteKey) {
            return;
        }
        this.#paletteKey = key;
        this.#paletteSize = colors.length;
        this.#paletteTex?.dispose();
        this.#paletteClampTex?.dispose();
        const [top, ...mipmaps] = bakePalette(colors, ratio);
        const upload = (repeat: boolean): EffectTexture =>
            ctx.createDataTexture(top, {
                size: [top.length / 4, 1],
                format: "rgba16f",
                filter: "linear",
                wrap: [repeat ? "repeat" : "clamp", "clamp"],
                mipmaps,
            });
        this.#paletteTex = upload(true);
        this.#paletteClampTex = upload(false);
    }

    // Load the backdrop image when `backdrop` changes to a new one.
    #updateImage(ctx: EffectContext, p: SceneParams): void {
        const src = p.backdrop;
        if (src === this.#imageKey) {
            return;
        }
        this.#imageKey = src;
        this.#image?.dispose();
        this.#image = null;
        this.#imageEl = null;
        this.#backdropMip?.dispose();
        this.#backdropMip = null;
        const loadId = ++this.#loadId;
        if (isPattern(src)) {
            return;
        }
        const wrap = (el: BackdropElement) => {
            if (this.#disposed || loadId !== this.#loadId) {
                return;
            }
            this.#image?.dispose();
            this.#imageEl = el;
            this.#imageWaiting = false;
            this.#image = ctx.wrapTexture(el, {
                filter: "linear",
                wrap: "clamp",
            });
        };
        if (typeof src !== "string") {
            wrap(src);
            return;
        }
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = src;
        img.decode().then(
            () => wrap(img),
            () => {
                if (!this.#disposed && loadId === this.#loadId) {
                    console.warn(
                        `[VFX-JS] Could not load the backdrop image: ${src}`,
                    );
                }
            },
        );
    }

    // Copy the backdrop image into its mipmapped target, every frame: a
    // video or canvas changes, and a frame that is dropped (a pipeline
    // still building, a lost context) loses the copy.
    #updateBackdropMip(ctx: EffectContext): void {
        const image = this.#image;
        const el = this.#imageEl;
        if (!image || !el) {
            return;
        }
        if (!sourceReady(el)) {
            // Not loaded yet: try again next frame.
            this.#imageWaiting = true;
            return;
        }
        if (this.#imageWaiting) {
            this.#imageWaiting = false;
            image.update();
        }
        const [iw, ih] = sourceSize(el);
        this.#imageAspect = iw / ih;
        const fit = Math.min(1, BACKDROP_MIP_LONG / Math.max(iw, ih, 1));
        const w = Math.max(1, Math.round(iw * fit));
        const h = Math.max(1, Math.round(ih * fit));
        if (this.#backdropMip?.width !== w || this.#backdropMip?.height !== h) {
            this.#backdropMip?.dispose();
            this.#backdropMip = ctx.createRenderTarget({
                size: [w, h],
                filter: "linear",
                mipmap: true,
            });
            this.#backdropCopied = false;
        }
        const copy = { wgsl: SHADERS.copy, target: this.#backdropMip };
        if (!ctx.prepare(copy)) {
            // Not ready: copy it next frame.
            return;
        }
        ctx.draw({ ...copy, uniforms: { srcTex: image } });
        this.#backdropCopied = true;
    }

    dispose(): void {
        this.#disposed = true;
        this.#paletteTex?.dispose();
        this.#paletteClampTex?.dispose();
        this.#paletteTex = null;
        this.#paletteClampTex = null;
        this.#paletteKey = null;
        this.#image?.dispose();
        this.#image = null;
        this.#imageEl = null;
        this.#imageKey = null;
        this.#imageWaiting = false;
        this.#loadId++;
        this.#backdropMip?.dispose();
        this.#backdropMip = null;
        this.#backdropCopied = false;
    }
}

/**
 * The render targets of a 3D scene: the float scene at `resolution`, and
 * the tone-mapped copy that FXAA reads.
 */
const SCENE_TARGET = { float: true, filter: "linear" } as const;

export class ScenePasses {
    #scene: EffectRenderTarget | null = null;
    #ldr: EffectRenderTarget | null = null;

    /**
     * Declare the output passes on WebGPU, where the element shows as HTML
     * while they build; call it in `init()`. WebGL hides the element at
     * `add()` and loads them in `output()`.
     */
    prepare(ctx: EffectContext): void {
        if (ctx.backend === "webgpu") {
            ctx.prepare({ wgsl: SHADERS.composite });
            ctx.prepare({ wgsl: SHADERS.fxaa });
        }
    }

    /**
     * The scene target for this frame, sized from the output rect and
     * `resolution` (0.25 to 2); null when the output is empty.
     */
    scene(
        ctx: EffectContext,
        pad: number | "fullscreen",
        resolution: number,
    ): EffectRenderTarget | null {
        const [, , ow, oh] = padOutputRect(pad, ctx.dims);
        if (ow <= 0 || oh <= 0) {
            return null;
        }
        const scale = Number.isFinite(resolution)
            ? Math.min(Math.max(resolution, 0.25), 2)
            : 1;
        const sw = Math.max(1, Math.round(ow * scale));
        const sh = Math.max(1, Math.round(oh * scale));
        if (
            !this.#scene ||
            this.#scene.width !== sw ||
            this.#scene.height !== sh
        ) {
            this.#scene?.dispose();
            this.#scene = ctx.createRenderTarget({
                ...SCENE_TARGET,
                size: [sw, sh],
            });
        }
        return this.#scene;
    }

    /**
     * Tone map `scene` into the output, through FXAA when asked. `raw`
     * copies it as is (the debug heat maps). Without a scene (not ready
     * yet) the output stays transparent.
     */
    output(
        ctx: EffectContext,
        scene: EffectRenderTarget | null,
        opts: { pad: number | "fullscreen"; antialias: boolean; raw: boolean },
    ): void {
        // The stage output starts each frame cleared.
        const composite = ctx.prepare({ wgsl: SHADERS.composite });
        const fxaaReady = ctx.prepare({ wgsl: SHADERS.fxaa });
        if (!scene || !composite || !fxaaReady) {
            return;
        }
        // FXAA reads the tone-mapped image, so it gets its own target.
        const [, , ow, oh] = padOutputRect(opts.pad, ctx.dims);
        const lw = Math.round(ow);
        const lh = Math.round(oh);
        const fxaa = opts.antialias && !opts.raw && lw > 0 && lh > 0;
        if (fxaa && (this.#ldr?.width !== lw || this.#ldr?.height !== lh)) {
            this.#ldr?.dispose();
            this.#ldr = ctx.createRenderTarget({
                size: [lw, lh],
                filter: "linear",
            });
        }
        // Without FXAA until its passes are ready.
        const ldr =
            fxaa &&
            this.#ldr &&
            ctx.prepare({ wgsl: SHADERS.composite, target: this.#ldr })
                ? this.#ldr
                : null;
        ctx.draw({
            wgsl: SHADERS.composite,
            uniforms: { scene, raw: opts.raw ? 1 : 0 },
            target: ldr ?? ctx.target,
        });
        if (ldr) {
            ctx.draw({
                wgsl: SHADERS.fxaa,
                uniforms: {
                    srcTex: ldr,
                    texel: [1 / ldr.width, 1 / ldr.height],
                },
                target: ctx.target,
            });
        }
    }

    dispose(): void {
        this.#scene?.dispose();
        this.#scene = null;
        this.#ldr?.dispose();
        this.#ldr = null;
    }
}
