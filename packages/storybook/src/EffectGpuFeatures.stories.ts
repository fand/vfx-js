import type { Meta, StoryObj } from "@storybook/html-vite";
import type {
    Effect,
    EffectContext,
    EffectDataTextureFormat,
    EffectGeometry,
    EffectRenderTarget,
    EffectRenderTargetOpts,
    EffectTexture,
    EffectWgslModule,
    VFX,
} from "@vfx-js/core";
import Jellyfish from "./assets/jellyfish.webp";
import { wgsl } from "./shaders/gpu-features.wgsl";
import { initVFX, isChromatic } from "./utils";
import "./preset.css";

// GPU features of the Effect API, from one WGSL source on both backends:
// custom vertex stages and geometry, depth, cull, MSAA, several targets,
// mipmaps, data textures and readPixels. Both backends must draw the same image.
type Args = {
    backend: "webgpu" | "webgl";
    /** Omit for `devicePixelRatio`. */
    pixelRatio?: number;
};

export default {
    title: "Effect GPU Features",
    parameters: { layout: "fullscreen" },
    args: { backend: "webgpu" },
    argTypes: {
        backend: { control: "inline-radio", options: ["webgpu", "webgl"] },
    },
} satisfies Meta<Args>;

type Shader = keyof typeof wgsl;

const SHADERS = Object.fromEntries(
    Object.entries(wgsl).map(([key, code]) => [
        key,
        {
            code,
            glsl: () =>
                import("./shaders/gpu-features.glsl").then(
                    (m) => m.glsl[key as Shader],
                ),
        },
    ]),
) as Record<Shader, EffectWgslModule>;

function vfxFor(args: Args): VFX {
    return initVFX({
        backend: args.backend,
        pixelRatio: args.pixelRatio,
        ...(isChromatic() ? { timeScale: 0 } : {}),
    });
}

function addImage(css = "display: block; margin: 40px auto; width: 60vw;") {
    const img = document.createElement("img");
    img.src = Jellyfish;
    img.style.cssText = css;
    return img;
}

function render(args: Args, effect: () => Effect, css?: string) {
    const img = addImage(css);
    const vfx = vfxFor(args);
    img.onload = () => {
        vfx.add(img, { effect: effect() });
    };
    return img;
}

function aspectOf(ctx: EffectContext): number {
    const [w, h] = ctx.dims.elementPixel;
    return w / h;
}

// ---------------------------------------------------------------------------
// Depth, cull, instancing and MSAA: crossing bars.
// ---------------------------------------------------------------------------

const BAR_COUNT = 12;

function makeCube(): { position: Float32Array; normal: Float32Array } {
    // Each face is [normal, u, v] with u x v = normal, so triangles wind CCW from outside.
    const faces: [number[], number[], number[]][] = [
        [
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1],
        ],
        [
            [-1, 0, 0],
            [0, 0, 1],
            [0, 1, 0],
        ],
        [
            [0, 1, 0],
            [0, 0, 1],
            [1, 0, 0],
        ],
        [
            [0, -1, 0],
            [1, 0, 0],
            [0, 0, 1],
        ],
        [
            [0, 0, 1],
            [1, 0, 0],
            [0, 1, 0],
        ],
        [
            [0, 0, -1],
            [0, 1, 0],
            [1, 0, 0],
        ],
    ];
    const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
    ];
    const position: number[] = [];
    const normal: number[] = [];
    for (const [n, u, v] of faces) {
        for (const [a, b] of corners) {
            for (let i = 0; i < 3; i++) {
                position.push(n[i] + a * u[i] + b * v[i]);
                normal.push(n[i]);
            }
        }
    }
    return {
        position: new Float32Array(position),
        normal: new Float32Array(normal),
    };
}

function makeBars(): EffectGeometry {
    const cube = makeCube();
    const bar = new Float32Array(BAR_COUNT * 4);
    for (let i = 0; i < BAR_COUNT; i++) {
        bar[i * 4] = (i / BAR_COUNT) * Math.PI;
        bar[i * 4 + 1] = ((i % 3) - 1) * 0.35;
        bar[i * 4 + 2] = i / BAR_COUNT;
    }
    return {
        attributes: {
            position: { data: cube.position, itemSize: 3 },
            normal: { data: cube.normal, itemSize: 3 },
            bar: { data: bar, itemSize: 4, perInstance: true },
        },
        instanceCount: BAR_COUNT,
    };
}

type BarsOpts = {
    depth?: boolean;
    samples?: 1 | 4;
    float?: boolean;
    trail?: boolean;
    view?: "color" | "depth";
};

class BarsEffect implements Effect {
    #opts: BarsOpts;
    #bars = makeBars();
    #rt: EffectRenderTarget | null = null;

    constructor(opts: BarsOpts) {
        this.#opts = opts;
    }

    init(ctx: EffectContext): void {
        const { depth = true, samples = 4, float, trail } = this.#opts;
        const rt = ctx.createRenderTarget({
            depth,
            samples,
            float,
            persistent: trail,
        });
        this.#rt = rt;
        ctx.prepare({
            wgsl: SHADERS.bars,
            geometry: this.#bars,
            target: rt,
            depthTest: depth,
            cull: "back",
        });
        ctx.prepare({ wgsl: SHADERS.fade, target: rt });
        ctx.prepare({ wgsl: SHADERS.depthView });
    }

    render(ctx: EffectContext): void {
        const rt = this.#rt;
        if (!rt) {
            return;
        }
        const { depth = true, trail, view } = this.#opts;
        if (trail) {
            ctx.clear(rt, { color: false });
            ctx.draw({
                wgsl: SHADERS.fade,
                uniforms: { previous: rt },
                target: rt,
                swap: false,
            });
        } else {
            ctx.clear(rt);
        }
        ctx.draw({
            wgsl: SHADERS.bars,
            geometry: this.#bars,
            uniforms: {
                time: isChromatic() ? 2 : ctx.time,
                aspect: rt.width / rt.height,
            },
            target: rt,
            depthTest: depth,
            cull: "back",
        });
        if (view === "depth" && rt.depthTexture) {
            ctx.draw({
                wgsl: SHADERS.depthView,
                uniforms: { depthTexture: rt.depthTexture },
            });
            return;
        }
        ctx.blit(ctx.src);
        ctx.blit(rt, null, { blend: "premultiplied" });
    }
}

export const DepthMsaa: StoryObj<Args> = {
    render: (args) => render(args, () => new BarsEffect({})),
};

export const DepthSamples1: StoryObj<Args> = {
    render: (args) => render(args, () => new BarsEffect({ samples: 1 })),
};

export const NoDepth: StoryObj<Args> = {
    render: (args) =>
        render(args, () => new BarsEffect({ depth: false, samples: 1 })),
};

export const DepthView: StoryObj<Args> = {
    render: (args) => render(args, () => new BarsEffect({ view: "depth" })),
};

export const DepthViewSamples1: StoryObj<Args> = {
    render: (args) =>
        render(args, () => new BarsEffect({ view: "depth", samples: 1 })),
};

export const DepthTrailFloat: StoryObj<Args> = {
    render: (args) =>
        render(
            args,
            () => new BarsEffect({ trail: true, float: true, samples: 1 }),
        ),
};

// ---------------------------------------------------------------------------
// Custom vertex stage: an asymmetric shape, front faces green, back faces red.
// ---------------------------------------------------------------------------

/** An "F": the stem and top bar wind CCW (front), the middle bar CW (back). */
function makeShape(): EffectGeometry {
    const rects: [number, number, number, number, boolean][] = [
        [-0.6, -0.8, -0.3, 0.8, true],
        [-0.3, 0.5, 0.6, 0.8, true],
        [-0.3, -0.1, 0.3, 0.2, false],
    ];
    const corner: number[] = [];
    const indices: number[] = [];
    for (const [x0, y0, x1, y1, ccw] of rects) {
        const base = corner.length / 2;
        corner.push(x0, y0, x1, y0, x1, y1, x0, y1);
        const quad = ccw ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        indices.push(...quad.map((i) => base + i));
    }
    return {
        attributes: { corner: { data: new Float32Array(corner), itemSize: 2 } },
        indices: new Uint16Array(indices),
    };
}

type Cull = "none" | "back" | "front";

class ShapeEffect implements Effect {
    #cull: Cull;
    #toTarget: boolean;
    #shape = makeShape();
    #rt: EffectRenderTarget | null = null;

    constructor(cull: Cull, toTarget = false) {
        this.#cull = cull;
        this.#toTarget = toTarget;
    }

    init(ctx: EffectContext): void {
        if (this.#toTarget) {
            this.#rt = ctx.createRenderTarget({ samples: 4 });
        }
        ctx.prepare({
            wgsl: SHADERS.shape,
            geometry: this.#shape,
            target: this.#rt,
            cull: this.#cull,
            blend: this.#rt ? "none" : undefined,
        });
    }

    render(ctx: EffectContext): void {
        const draw = {
            wgsl: SHADERS.shape,
            geometry: this.#shape,
            uniforms: { src: ctx.src, angle: 0.25, aspect: aspectOf(ctx) },
            cull: this.#cull,
        };
        const rt = this.#rt;
        if (rt) {
            ctx.clear(rt);
            ctx.draw({ ...draw, target: rt });
            ctx.blit(ctx.src);
            ctx.blit(rt, null, { blend: "premultiplied" });
            return;
        }
        ctx.blit(ctx.src);
        ctx.draw(draw);
    }
}

export const VertexCullNone: StoryObj<Args> = {
    render: (args) => render(args, () => new ShapeEffect("none")),
};

export const VertexCullBack: StoryObj<Args> = {
    render: (args) => render(args, () => new ShapeEffect("back")),
};

export const VertexCullFront: StoryObj<Args> = {
    render: (args) => render(args, () => new ShapeEffect("front")),
};

export const VertexToTarget: StoryObj<Args> = {
    render: (args) => render(args, () => new ShapeEffect("none", true)),
};

/** The element hangs off the top and left of the viewport, so its viewport is clipped. */
export const VertexClipped: StoryObj<Args> = {
    render: (args) =>
        render(
            args,
            () => new ShapeEffect("none"),
            "display: block; margin: -120px 0 0 -160px; width: 80vw;",
        ),
};

// ---------------------------------------------------------------------------
// Points and lines, 1 px wide on both backends.
// ---------------------------------------------------------------------------

function pointGrid(): EffectGeometry {
    const position: number[] = [];
    for (let y = 0; y < 12; y++) {
        for (let x = 0; x < 16; x++) {
            position.push(-0.9 + (x / 15) * 1.8, -0.9 + (y / 11) * 1.4);
        }
    }
    return {
        mode: "points",
        attributes: { position: new Float32Array(position) },
    };
}

function zigzag(mode: "lines" | "lineStrip"): EffectGeometry {
    const position: number[] = [];
    for (let i = 0; i < 9; i++) {
        position.push(
            -0.9 + i * 0.225,
            (i % 2 ? 0.95 : 0.65) - (mode === "lines" ? 0.1 : 0),
        );
    }
    return { mode, attributes: { position: new Float32Array(position) } };
}

class PointsEffect implements Effect {
    #points = pointGrid();
    #strip = zigzag("lineStrip");
    #lines = zigzag("lines");

    init(ctx: EffectContext): void {
        for (const geometry of [this.#points, this.#strip, this.#lines]) {
            ctx.prepare({ wgsl: SHADERS.solid, geometry });
        }
    }

    render(ctx: EffectContext): void {
        ctx.blit(ctx.src);
        ctx.draw({
            wgsl: SHADERS.solid,
            geometry: this.#points,
            uniforms: { color: [1, 1, 0, 1] },
        });
        ctx.draw({
            wgsl: SHADERS.solid,
            geometry: this.#strip,
            uniforms: { color: [0, 1, 1, 1] },
        });
        ctx.draw({
            wgsl: SHADERS.solid,
            geometry: this.#lines,
            uniforms: { color: [1, 0, 1, 1] },
        });
    }
}

export const PointsAndLines: StoryObj<Args> = {
    render: (args) => render(args, () => new PointsEffect()),
};

// ---------------------------------------------------------------------------
// MSAA edges: a thin star, drawn with 1 or 4 samples.
// ---------------------------------------------------------------------------

function star(): EffectGeometry {
    const position: number[] = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.1;
        const b = a + 0.06;
        position.push(0, 0, Math.cos(a) * 0.9, Math.sin(a) * 0.9);
        position.push(Math.cos(b) * 0.9, Math.sin(b) * 0.9);
    }
    return { attributes: { position: new Float32Array(position) } };
}

class StarEffect implements Effect {
    #samples: 1 | 4;
    #star = star();
    #rt: EffectRenderTarget | null = null;

    constructor(samples: 1 | 4) {
        this.#samples = samples;
    }

    init(ctx: EffectContext): void {
        this.#rt = ctx.createRenderTarget({ samples: this.#samples });
        ctx.prepare({
            wgsl: SHADERS.solid,
            geometry: this.#star,
            target: this.#rt,
        });
    }

    render(ctx: EffectContext): void {
        const rt = this.#rt;
        if (!rt) {
            return;
        }
        ctx.clear(rt);
        ctx.draw({
            wgsl: SHADERS.solid,
            geometry: this.#star,
            uniforms: { color: [1, 1, 1, 1] },
            target: rt,
        });
        ctx.blit(ctx.src);
        ctx.blit(rt, null, { blend: "premultiplied" });
    }
}

export const MsaaEdges: StoryObj<Args> = {
    render: (args) => render(args, () => new StarEffect(4)),
};

export const MsaaEdgesSamples1: StoryObj<Args> = {
    render: (args) => render(args, () => new StarEffect(1)),
};

// ---------------------------------------------------------------------------
// Several targets in one draw.
// ---------------------------------------------------------------------------

class SplitEffect implements Effect {
    #opts: EffectRenderTargetOpts;
    #targets: EffectRenderTarget[] = [];

    constructor(opts: EffectRenderTargetOpts = {}) {
        this.#opts = opts;
    }

    init(ctx: EffectContext): void {
        this.#targets = [
            ctx.createRenderTarget(this.#opts),
            ctx.createRenderTarget({ ...this.#opts, format: "rgba16f" }),
        ];
        ctx.prepare({ wgsl: SHADERS.split, target: this.#targets });
        ctx.prepare({ wgsl: SHADERS.sideBySide });
    }

    render(ctx: EffectContext): void {
        const [first, second] = this.#targets;
        ctx.draw({
            wgsl: SHADERS.split,
            uniforms: { src: ctx.src },
            target: this.#targets,
        });
        ctx.draw({ wgsl: SHADERS.sideBySide, uniforms: { first, second } });
    }
}

export const SeveralTargets: StoryObj<Args> = {
    render: (args) => render(args, () => new SplitEffect()),
};

export const SeveralTargetsMsaa: StoryObj<Args> = {
    render: (args) => render(args, () => new SplitEffect({ samples: 4 })),
};

// ---------------------------------------------------------------------------
// Mipmaps: level and gradient reads.
// ---------------------------------------------------------------------------

class MipEffect implements Effect {
    #filter: "linear" | "nearest";
    #rt: EffectRenderTarget | null = null;

    constructor(filter: "linear" | "nearest") {
        this.#filter = filter;
    }

    init(ctx: EffectContext): void {
        this.#rt = ctx.createRenderTarget({
            mipmap: true,
            filter: this.#filter,
        });
        ctx.prepare({ wgsl: SHADERS.mipSplit });
    }

    render(ctx: EffectContext): void {
        if (!this.#rt) {
            return;
        }
        ctx.blit(ctx.src, this.#rt);
        ctx.draw({
            wgsl: SHADERS.mipSplit,
            uniforms: { mip: this.#rt, lod: 3.5 },
        });
    }
}

export const Mipmap: StoryObj<Args> = {
    render: (args) => render(args, () => new MipEffect("linear")),
};

export const MipmapNearest: StoryObj<Args> = {
    render: (args) => render(args, () => new MipEffect("nearest")),
};

// ---------------------------------------------------------------------------
// Data textures: rows read with textureLoad, and a filtered float ramp.
// ---------------------------------------------------------------------------

class DataEffect implements Effect {
    #format: EffectDataTextureFormat;
    #cells = new Uint8Array(4 * 3 * 4);
    #cellsTex: EffectTexture | null = null;
    #rampTex: EffectTexture | null = null;
    #paletteTex: EffectTexture | null = null;
    #filled = false;

    constructor(format: EffectDataTextureFormat) {
        this.#format = format;
    }

    init(ctx: EffectContext): void {
        // Uploaded empty here, filled and uploaded again in the first render().
        this.#cellsTex = ctx.createDataTexture(this.#cells, { size: [4, 3] });
        const ramp = new Float32Array([
            1,
            1,
            1,
            1,
            1,
            1,
            0,
            1, // row 0: white, yellow
            0,
            1,
            1,
            1,
            1,
            0,
            1,
            1, // row 1: cyan, magenta
        ]);
        this.#rampTex = ctx.createDataTexture(ramp, {
            size: [2, 2],
            format: this.#format,
            filter: "linear",
        });
        // Level 0 is a rainbow; the levels below are flat colors, so the
        // picture shows they are the given data, not generated.
        const palette = new Float32Array(8 * 4);
        for (let i = 0; i < 8; i++) {
            const h = i / 8;
            palette.set(
                [0, 0.33, 0.67].map(
                    (o) => 0.5 + 0.5 * Math.cos(6.2832 * (h + o)),
                ),
                i * 4,
            );
            palette[i * 4 + 3] = 1;
        }
        const flat = (n: number, rgb: number[]) =>
            new Float32Array(
                Array.from({ length: n }, () => [...rgb, 1]).flat(),
            );
        this.#paletteTex = ctx.createDataTexture(palette, {
            size: [8, 1],
            format: "rgba16f",
            filter: "linear",
            mipmaps: [
                flat(4, [0.2, 0.2, 0.2]),
                flat(2, [0.9, 0.5, 0.1]),
                flat(1, [0.1, 0.5, 0.9]),
            ],
        });
        ctx.prepare({ wgsl: SHADERS.dataGrid });
    }

    render(ctx: EffectContext): void {
        const cells = this.#cellsTex;
        const ramp = this.#rampTex;
        const palette = this.#paletteTex;
        if (!cells || !ramp || !palette) {
            return;
        }
        if (!this.#filled) {
            this.#filled = true;
            // Row 0 red, row 1 green, row 2 blue; brighter to the right.
            for (let y = 0; y < 3; y++) {
                for (let x = 0; x < 4; x++) {
                    const i = (y * 4 + x) * 4;
                    this.#cells[i + y] = 80 + x * 55;
                    this.#cells[i + 3] = 255;
                }
            }
            cells.update();
        }
        ctx.draw({
            wgsl: SHADERS.dataGrid,
            uniforms: { cells, ramp, palette },
        });
    }
}

export const DataTexture: StoryObj<Args> = {
    render: (args) => render(args, () => new DataEffect("rgba16f")),
};

export const DataTexture32f: StoryObj<Args> = {
    render: (args) => render(args, () => new DataEffect("rgba32f")),
};

// ---------------------------------------------------------------------------
// readPixels: the read-back pixels drawn to a 2D canvas next to the element.
// ---------------------------------------------------------------------------

type ReadFormat = NonNullable<EffectRenderTargetOpts["format"]> | "canvas";

class ReadEffect implements Effect {
    #format: ReadFormat;
    #canvas: HTMLCanvasElement;
    #rt: EffectRenderTarget | null = null;
    #pending = false;

    constructor(format: ReadFormat, canvas: HTMLCanvasElement) {
        this.#format = format;
        this.#canvas = canvas;
    }

    init(ctx: EffectContext): void {
        if (this.#format !== "canvas") {
            this.#rt = ctx.createRenderTarget({
                size: [64, 40],
                format: this.#format,
            });
        }
    }

    render(ctx: EffectContext): void {
        const rt = this.#rt;
        if (rt) {
            ctx.blit(ctx.src, rt);
        }
        ctx.blit(ctx.src);
        const read = rt ?? ctx.target;
        if (!read || this.#pending) {
            return;
        }
        this.#pending = true;
        const { width, height } = read;
        ctx.readPixels(read).then(
            (px) => {
                this.#pending = false;
                this.#show(px, width, height);
            },
            () => {
                this.#pending = false;
            },
        );
    }

    #show(px: Uint8Array | Float32Array, w: number, h: number): void {
        const canvas = this.#canvas;
        canvas.width = w;
        canvas.height = h;
        const image = new ImageData(w, h);
        const scale = px instanceof Uint8Array ? 1 : 255;
        for (let i = 0; i < w * h * 4; i += 4) {
            // Premultiplied in, straight out.
            const a = px[i + 3] * scale;
            const k = a > 0 ? 255 / a : 0;
            image.data[i] = px[i] * scale * k;
            image.data[i + 1] = px[i + 1] * scale * k;
            image.data[i + 2] = px[i + 2] * scale * k;
            image.data[i + 3] = a;
        }
        canvas.getContext("2d")?.putImageData(image, 0, 0);
    }
}

function renderRead(args: Args, format: ReadFormat) {
    const box = document.createElement("div");
    box.style.cssText =
        "display: flex; gap: 24px; align-items: flex-start; margin: 40px;";
    const img = addImage("display: block; width: 40vw;");
    const canvas = document.createElement("canvas");
    canvas.style.cssText =
        "width: 40vw; image-rendering: pixelated; outline: 1px solid #888;";
    box.append(img, canvas);
    const vfx = vfxFor(args);
    // The stage output is a chain buffer only when another stage follows.
    const next: Effect = { render: (ctx) => ctx.blit(ctx.src) };
    img.onload = () => {
        const read = new ReadEffect(format, canvas);
        vfx.add(img, { effect: format === "canvas" ? [read, next] : read });
    };
    return box;
}

export const ReadPixelsRgba8: StoryObj<Args> = {
    render: (args) => renderRead(args, "rgba8"),
};

export const ReadPixelsRgba16f: StoryObj<Args> = {
    render: (args) => renderRead(args, "rgba16f"),
};

export const ReadPixelsR16f: StoryObj<Args> = {
    render: (args) => renderRead(args, "r16f"),
};

export const ReadPixelsRg32f: StoryObj<Args> = {
    render: (args) => renderRead(args, "rg32f"),
};

export const ReadPixelsRgba32f: StoryObj<Args> = {
    render: (args) => renderRead(args, "rgba32f"),
};

/** Reads the stage output, which has the canvas format (BGRA on most WebGPU devices). */
export const ReadPixelsStageOutput: StoryObj<Args> = {
    render: (args) => renderRead(args, "canvas"),
};

// ---------------------------------------------------------------------------
// A heavy custom-vertex, geometry and depth pipeline, built without a freeze.
// ---------------------------------------------------------------------------

// A fresh salt per load keeps the shader cache from hiding the build.
function heavyWgsl(salt: number, terms: number): string {
    const lines: string[] = [];
    for (let i = 0; i < terms; i++) {
        lines.push(
            `    v = sin(v * ${(1.0001 + i * 1e-4).toFixed(5)} + vec4f(${salt}.0 + ${i}.0)) * 0.5 + cos(v.yzwx * ${(i % 7) + 1}.0) * 0.5;`,
        );
    }
    return `struct Uniforms { time: f32, aspect: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
struct VertexOut { @builtin(position) position: vec4f, @location(0) normal: vec3f };
@vertex
fn vs(@location(0) position: vec3f, @location(1) normal: vec3f, @location(2) bar: vec4f) -> VertexOut {
    let c = cos(bar.x + u.time * 0.3);
    let s = sin(bar.x + u.time * 0.3);
    let p = vec3f(c * position.x * 0.1 - s * position.z, position.y * 0.1 + bar.y, s * position.x * 0.1 + c * position.z);
    var out: VertexOut;
    out.position = vec4f(p.x / u.aspect, p.y, p.z * 0.25 + 0.5, 1.0);
    out.normal = normal;
    return out;
}
@fragment
fn fs(in: VertexOut) -> @location(0) vec4f {
    var v = vec4f(in.normal, u.time);
${lines.join("\n")}
    return vec4f(abs(v.xyz), 1.0);
}`;
}

class HeavyGeometryEffect implements Effect {
    #wgsl = heavyWgsl(
        Math.floor(Math.random() * 1e6),
        Number(new URLSearchParams(location.search).get("terms") ?? 800),
    );
    #bars = makeBars();
    #rt: EffectRenderTarget | null = null;

    init(ctx: EffectContext) {
        const rt = ctx.createRenderTarget({ depth: true, samples: 4 });
        this.#rt = rt;
        ctx.prepare({
            wgsl: this.#wgsl,
            geometry: this.#bars,
            target: rt,
            depthTest: true,
            cull: "back",
        });
    }

    render(ctx: EffectContext) {
        const rt = this.#rt;
        if (!rt) {
            return;
        }
        ctx.clear(rt);
        ctx.draw({
            wgsl: this.#wgsl,
            geometry: this.#bars,
            uniforms: { time: ctx.time, aspect: rt.width / rt.height },
            target: rt,
            depthTest: true,
            cull: "back",
        });
        ctx.blit(ctx.src);
        ctx.blit(rt, null, { blend: "premultiplied" });
    }
}

export const HeavyGeometry: StoryObj<Args> = {
    render: (args) => render(args, () => new HeavyGeometryEffect()),
    args: { backend: "webgpu" },
    argTypes: { backend: { control: false } },
};
