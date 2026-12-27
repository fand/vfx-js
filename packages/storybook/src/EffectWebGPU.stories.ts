import type { Meta, StoryObj } from "@storybook/html-vite";
import type { Effect, EffectContext, VFX, VFXOpts } from "@vfx-js/core";
import {
    BloomEffect,
    ChromaticEffect,
    DitherEffect,
    DuotoneEffect,
    FluidEffect,
    GradientMapEffect,
    HalftoneEffect,
    PixelateEffect,
    RgbShiftEffect,
    TilePixelateEffect,
    VoronoiEffect,
} from "@vfx-js/effects";
import Jellyfish from "./assets/jellyfish.webp";
import { initVFX, isChromatic } from "./utils";
import "./preset.css";

// Effects that run on both backends, so `backend` switches between them.
// Both backends must draw the same image.
type Args = {
    backend: "webgpu" | "webgl";
    /** Omit for `devicePixelRatio`. */
    pixelRatio?: number;
};

export default {
    title: "Effect WebGPU",
    parameters: { layout: "fullscreen" },
    args: { backend: "webgpu" },
    argTypes: {
        backend: { control: "inline-radio", options: ["webgpu", "webgl"] },
    },
} satisfies Meta<Args>;

type Story = StoryObj<Args>;

// Under VRT the clock stands still, so every frame is the same.
function vfxFor(args: Args, opts: VFXOpts = {}): VFX {
    return initVFX({
        backend: args.backend,
        pixelRatio: args.pixelRatio,
        ...(isChromatic() ? { timeScale: 0 } : {}),
        ...opts,
    });
}

function addImage(css = "display: block; margin: 40px auto; width: 60vw;") {
    const img = document.createElement("img");
    img.src = Jellyfish;
    img.style.cssText = css;
    return img;
}

/** Text with a mark in its top-left corner, so a flip shows. */
function addText(): HTMLElement {
    const box = document.createElement("div");
    box.style.cssText =
        "position: relative; width: 300px; margin: 120px auto; padding: 24px; color: #fff; font: bold 40px sans-serif; background: #234;";
    box.innerHTML =
        '<div style="position:absolute;top:0;left:0;width:40px;height:40px;background:#f30"></div>Bloom<br><span style="font-size:20px;color:#fd0">top-left mark ↖</span>';
    return box;
}

const bloomParams = {
    threshold: 0.2,
    softness: 0.1,
    intensity: 5,
    scatter: 1,
    dither: 0,
    edgeFade: 0,
    pad: 50,
};

export const Duotone: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, { effect: new DuotoneEffect() });
        return img;
    },
};

export const Chromatic: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, {
            effect: new ChromaticEffect({ intensity: 2 }),
        });
        return img;
    },
};

export const Bloom: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, { effect: new BloomEffect(bloomParams) });
        return img;
    },
};

// Text, added once it is on the page.
export const BloomText: Story = {
    render: (args) => {
        const text = addText();
        const vfx = vfxFor(args);
        setTimeout(() =>
            vfx.add(text, {
                effect: new BloomEffect({ ...bloomParams, pad: 80 }),
            }),
        );
        return text;
    },
};

// The pad reaches past the canvas: the draw is clipped to it.
export const BloomOverflow: Story = {
    render: (args) => {
        const img = addImage(
            "position: absolute; top: 10px; left: 10px; width: 50vw;",
        );
        vfxFor(args, { scrollPadding: false }).add(img, {
            effect: new BloomEffect({ ...bloomParams, pad: 120 }),
        });
        return img;
    },
};

export const Chain: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, {
            effect: [
                new ChromaticEffect({ intensity: 2 }),
                new DuotoneEffect({ color1: [0.1, 0, 0.3, 1] }),
                new BloomEffect(bloomParams),
            ],
        });
        return img;
    },
};

export const PostEffectChain: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args, {
            postEffect: {
                effect: [
                    new ChromaticEffect({ intensity: 3 }),
                    new BloomEffect({ ...bloomParams, intensity: 2 }),
                ],
            },
        }).add(img, { effect: new DuotoneEffect() });
        return img;
    },
};

// A shader-path element and an effect element on one canvas.
export const Mixed: Story = {
    render: (args) => {
        const wrap = document.createElement("div");
        const a = addImage("display: block; margin: 20px auto; width: 40vw;");
        const b = addImage("display: block; margin: 20px auto; width: 40vw;");
        wrap.append(a, b);
        const vfx = vfxFor(args);
        vfx.add(a, {
            shader: [
                {
                    frag: `precision highp float;
uniform vec2 resolution;
uniform vec2 offset;
uniform sampler2D src;
out vec4 outColor;
void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    vec4 c = texture(src, uv);
    outColor = vec4(c.rgb * vec3(uv.y, 1.0, 1.0 - uv.y), c.a);
}`,
                    wgsl: `struct Uniforms { resolution: vec2f, offset: vec2f };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let uv = (pos.xy - u.offset) / u.resolution;
    let c = textureSample(src, srcSampler, uv);
    return vec4f(c.rgb * vec3f(1.0 - uv.y, 1.0, uv.y), c.a);
}`,
                },
            ],
        });
        vfx.add(b, { effect: new BloomEffect(bloomParams) });
        return wrap;
    },
};

export const Scrolled: Story = {
    render: (args) => {
        const page = document.createElement("div");
        page.style.cssText =
            "position: absolute; top: 0; left: 0; width: 100%; height: 300vh; padding-top: 100vh; box-sizing: border-box;";
        const img = addImage("display: block; width: 60vw; margin: 0 auto;");
        page.append(img);
        const vfx = vfxFor(args);
        setTimeout(() => {
            window.scrollTo(0, window.innerHeight * 0.7);
            vfx.add(img, {
                effect: [
                    new ChromaticEffect({ intensity: 2 }),
                    new BloomEffect(bloomParams),
                ],
            });
        });
        return page;
    },
};

export const RgbShift: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, { effect: new RgbShiftEffect({ amount: 30 }) });
        return img;
    },
};

export const Voronoi: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, {
            effect: new VoronoiEffect({ breathe: 0.5, bgColor: "#203040" }),
        });
        return img;
    },
};

export const Halftone: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, { effect: new HalftoneEffect({ angle: 10 }) });
        return img;
    },
};

export const HalftoneCmyk: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, {
            effect: new HalftoneEffect({ mode: "cmyk", gridSize: 7 }),
        });
        return img;
    },
};

export const Dither: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, { effect: new DitherEffect({ size: 3 }) });
        return img;
    },
};

export const GradientMap: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, {
            effect: new GradientMapEffect({
                colors: ["#110022", "#ff3366", "#ffee88", "#ffffff"],
                mixSpace: "oklab",
            }),
        });
        return img;
    },
};

export const TilePixelate: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, {
            effect: new TilePixelateEffect({
                shape: "triangle",
                size: 14,
                dissolve: 0.3,
                falloff: 1,
            }),
        });
        return img;
    },
};

export const Pixelate: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, { effect: new PixelateEffect({ size: 13 }) });
        return img;
    },
};

// Hand-written GLSL, so the Mixed stories chain it with generated GLSL.
// Rows sway more towards the top of the image, so a flip shows.
const ROW_SWAY = `#version 300 es
precision highp float;
in vec2 uvSrc;
out vec4 outColor;
uniform sampler2D src;
void main() {
    float shift = sin(uvSrc.y * 40.0) * 0.03 * uvSrc.y;
    outColor = texture(src, vec2(uvSrc.x + shift, uvSrc.y));
}
`;

class RowSwayGlsl implements Effect {
    render(ctx: EffectContext): void {
        ctx.draw({
            frag: ROW_SWAY,
            uniforms: { src: ctx.src },
            target: ctx.target,
        });
    }
}

// WebGL only: the GLSL effect has no WGSL. Generated GLSL and
// hand-written GLSL share one orientation, so they chain in any order.
export const MixedGlslFirst: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, {
            effect: [
                new RowSwayGlsl(),
                new DuotoneEffect({ color1: [0.1, 0, 0.3, 1] }),
                new HalftoneEffect({ angle: 10 }),
            ],
        });
        return img;
    },
    args: { backend: "webgl" },
    argTypes: { backend: { control: false } },
};

export const MixedGlslLast: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, {
            effect: [
                new RgbShiftEffect({ amount: 30 }),
                new PixelateEffect({ size: 9 }),
                new RowSwayGlsl(),
            ],
        });
        return img;
    },
    args: { backend: "webgl" },
    argTypes: { backend: { control: false } },
};

// Same driver as the Fluid story in Effect.stories.ts: under VRT the
// pointer sweeps a circle with a fixed time step, one frame per step.
async function drive(vfx: VFX, element: HTMLElement): Promise<void> {
    const rect = element.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = Math.min(rect.width, rect.height) * 0.3;
    const steps = 60;
    for (let i = 0; i < steps; i++) {
        await new Promise<void>((r) => setTimeout(r, 0));
        // A quarter turn, so the stir is not symmetric.
        const angle = (i / steps) * Math.PI * 0.5;
        window.dispatchEvent(
            new MouseEvent("pointermove", {
                clientX: cx + Math.cos(angle) * radius,
                clientY: cy - Math.sin(angle) * radius,
                bubbles: true,
            }),
        );
        vfx.setTime((i + 1) / 60);
        vfx.render();
    }
}

export const Fluid: Story = {
    render: (args) => {
        const img = addImage();
        const vrt = isChromatic();
        const vfx = initVFX({
            backend: args.backend,
            pixelRatio: args.pixelRatio,
            ...(vrt ? { autoplay: false } : {}),
        });
        img.onload = async () => {
            await vfx.add(img, { effect: new FluidEffect() });
            if (vrt) {
                await waitUntilShown(img);
                await drive(vfx, img);
            }
        };
        return img;
    },
};

/**
 * Draw frames until the effect replaces the element.
 * Frames drawn before that are dropped whole, so both backends start the
 * sweep after the same single drawn frame.
 */
async function waitUntilShown(el: HTMLElement): Promise<void> {
    const vfx = (window as unknown as { vfx: VFX }).vfx;
    for (let i = 0; i < 600; i++) {
        vfx.render();
        if (el.style.opacity === "0") {
            return;
        }
        await new Promise<void>((r) => setTimeout(r, 10));
    }
}

// A fragment that takes long to compile. A fresh salt per load keeps the
// shader cache from hiding it. The element shows as HTML until it is built.
function heavyWgsl(salt: number, terms: number): string {
    const lines: string[] = [];
    for (let i = 0; i < terms; i++) {
        lines.push(
            `    v = sin(v * ${(1.0001 + i * 1e-4).toFixed(5)} + vec4f(${salt}.0 + ${i}.0)) * 0.5 + cos(v.yzwx * ${(i % 7) + 1}.0) * 0.5;`,
        );
    }
    return `struct Uniforms { time: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@fragment
fn main(@location(2) uvSrc: vec2f) -> @location(0) vec4f {
    let c = textureSample(src, srcSampler, uvSrc);
    var v = vec4f(uvSrc, u.time, 1.0);
${lines.join("\n")}
    return mix(c, vec4f(abs(v.xyz), 1.0) * c.a, 0.3);
}`;
}

class HeavyEffect implements Effect {
    // `?terms=` in the iframe URL sets the size.
    #wgsl = heavyWgsl(
        Math.floor(Math.random() * 1e6),
        Number(new URLSearchParams(location.search).get("terms") ?? 800),
    );
    init(ctx: EffectContext) {
        ctx.prepare({ wgsl: this.#wgsl });
    }
    render(ctx: EffectContext) {
        ctx.draw({
            wgsl: this.#wgsl,
            uniforms: { src: ctx.src, time: ctx.time },
        });
    }
}

export const HeavyShader: Story = {
    render: (args) => {
        const img = addImage();
        vfxFor(args).add(img, { effect: new HeavyEffect() });
        return img;
    },
    args: { backend: "webgpu" },
    argTypes: { backend: { control: false } },
};
