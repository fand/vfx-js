import type { Meta, StoryObj } from "@storybook/html-vite";
import type { Effect, EffectContext, VFXPass } from "@vfx-js/core";

import Logo from "./assets/logo-640w-20p.svg";
import { initVFX } from "./utils";
import "./preset.css";

export default {
    title: "Mouse Position",
} satisfies Meta;

// Show green cross on mouse
const DEBUG_SHADER = `
precision highp float;
uniform vec2 mouse;
uniform sampler2D src;
out vec4 outColor;

void main() {
    vec2 dm = gl_FragCoord.xy - mouse;
    outColor += step(abs(dm.x), 1.) + step(abs(dm.y), 1.) * vec4(0,1,0,1);
}
`;

function addReferenceDot(container: HTMLElement, pos: [number, number]) {
    const dot = document.createElement("div");
    dot.style.cssText = `
        position: fixed;
        left: ${pos[0] - 10}px;
        top: ${pos[1] - 10}px;
        width: 20px;
        height: 20px;
        background: red;
        z-index: 9999;
        pointer-events: none;
    `;
    container.appendChild(dot);
}

function movePointer(pos: [number, number]) {
    window.dispatchEvent(
        new PointerEvent("pointermove", {
            clientX: pos[0],
            clientY: pos[1],
            pointerId: 1,
            pointerType: "mouse",
            bubbles: true,
        }),
    );
}

const render = (scrollable: boolean, pos: [number, number]): StoryObj => ({
    render: () => {
        const root = document.getElementById("storybook-root") as HTMLElement;
        root.style.height = "auto";
        root.style.display = "block";

        const container = document.createElement("div");

        if (scrollable) {
            // Force page scroll (paddingY > 0)
            const block = document.createElement("div");
            block.style.width = "100%";
            block.style.height = "2000px";
            block.style.background = "#222";
            container.appendChild(block);
        }

        // target element with overflow: true
        const img = document.createElement("img");
        img.src = Logo;
        img.style.position = "fixed";
        img.style.left = "0";
        img.style.top = "0";
        img.style.width = "200px";
        img.style.height = "200px";
        container.appendChild(img);

        addReferenceDot(container, pos);

        const vfx = initVFX({ pixelRatio: 1 });
        vfx.add(img, {
            shader: DEBUG_SHADER,
            overlay: true,
            overflow: true,
        });

        return container;
    },
    play: async ({ canvasElement }) => {
        const img = canvasElement.querySelector("img") as HTMLImageElement;
        if (img && !img.complete) {
            await new Promise((r) => {
                img.onload = r;
            });
        }
        movePointer(pos);
        // The shader has no `time` uniform, so once the auto-render picks
        // up the new `mouse` uniform the output is stable. Two rAFs is
        // enough for the uniform update to land on the canvas before
        // Chromatic captures.
        await new Promise((r) => requestAnimationFrame(r));
        await new Promise((r) => requestAnimationFrame(r));
    },
    parameters: {
        layout: "fullscreen",
        viewport: {
            defaultViewport: "small",
        },
    },
});

export const MousePosition = render(false, [200, 250]);
export const MousePositionInScrollablePage = render(true, [200, 250]);

const CROSS_FRAG = `#version 300 es
precision highp float;
in vec2 uv;
in vec2 uvSrc;
out vec4 outColor;
uniform sampler2D src;
uniform vec2 size;
uniform vec2 mouse;
void main() {
    vec2 dm = uv * size - mouse;
    float cross = max(step(abs(dm.x), 1.), step(abs(dm.y), 1.));
    outColor = mix(texture(src, uvSrc), vec4(0, 1, 0, 1), cross);
}
`;

// Green cross at `ctx.mouse`.
class CrossEffect implements Effect {
    render(ctx: EffectContext) {
        const [w, h] = ctx.dims.elementPixel;
        ctx.draw({
            frag: CROSS_FRAG,
            uniforms: {
                src: ctx.src,
                size: [w, h],
                // GLSL uv runs bottom-up; ctx.mouse is top-left.
                mouse: [ctx.mouse[0], h - ctx.mouse[1]],
            },
        });
    }
}

// A classic horizontal scrollbar makes `innerHeight` taller than the canvas.
// The cross must stay on the red dot.
const withScrollbar = (add: (img: HTMLImageElement) => void): StoryObj => ({
    render: () => {
        const root = document.getElementById("storybook-root") as HTMLElement;
        root.style.height = "auto";
        root.style.display = "block";

        const container = document.createElement("div");
        const style = document.createElement("style");
        style.textContent = `
            html::-webkit-scrollbar { width: 24px; height: 24px; background: #444; }
            html::-webkit-scrollbar-thumb { background: #888; }
        `;
        container.appendChild(style);

        const wide = document.createElement("div");
        wide.style.cssText = "width: 2000px; height: 10px;";
        container.appendChild(wide);

        const img = document.createElement("img");
        img.src = Logo;
        img.style.cssText =
            "position: absolute; left: 100px; top: 100px; width: 300px; height: 300px;";
        container.appendChild(img);

        addReferenceDot(container, [250, 320]);
        add(img);

        return container;
    },
    play: async ({ canvasElement }) => {
        const img = canvasElement.querySelector("img") as HTMLImageElement;
        if (img && !img.complete) {
            await new Promise((r) => {
                img.onload = r;
            });
        }
        movePointer([250, 320]);
        await new Promise((r) => requestAnimationFrame(r));
        await new Promise((r) => requestAnimationFrame(r));
    },
    parameters: {
        layout: "fullscreen",
        viewport: {
            defaultViewport: "small",
        },
    },
});

export const EffectMouseWithScrollbar = withScrollbar((img) => {
    initVFX({ pixelRatio: 1 }).add(img, { effect: new CrossEffect() });
});

// Green cross at the `mouse` uniform.
const crossPass = {
    frag: `
precision highp float;
uniform vec2 resolution;
uniform vec2 offset;
uniform vec2 mouse;
uniform sampler2D src;
out vec4 outColor;
void main() {
    vec2 dm = gl_FragCoord.xy - mouse;
    float cross = max(step(abs(dm.x), 1.), step(abs(dm.y), 1.));
    vec4 img = texture(src, (gl_FragCoord.xy - offset) / resolution);
    outColor = mix(img, vec4(0, 1, 0, 1), cross);
}`,
    wgsl: `
struct Uniforms {
    resolution: vec2f,
    offset: vec2f,
    mouse: vec2f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let dm = pos.xy - u.mouse;
    let cross = max(step(abs(dm.x), 1.0), step(abs(dm.y), 1.0));
    let img = textureSample(src, srcSampler, (pos.xy - u.offset) / u.resolution);
    return mix(img, vec4f(0.0, 1.0, 0.0, 1.0), cross);
}`,
};

export const ShaderMouseWithScrollbar = withScrollbar((img) => {
    initVFX({ backend: "webgl", pixelRatio: 1 }).add(img, {
        shader: [crossPass],
    });
});

export const ShaderMouseWithScrollbarWebGPU = withScrollbar((img) => {
    initVFX({ backend: "webgpu", pixelRatio: 1 }).add(img, {
        shader: [crossPass],
    });
});

const withBackbuffer = (
    pass: VFXPass,
    backend: "webgl" | "webgpu",
    path: [number, number][],
): StoryObj => ({
    render: () => {
        const container = document.createElement("div");
        const img = document.createElement("img");
        img.src = Logo;
        img.style.cssText =
            "position: absolute; left: 150px; top: 150px; width: 300px; height: 300px;";
        container.appendChild(img);
        for (const pos of path) {
            addReferenceDot(container, pos);
        }
        initVFX({ backend, pixelRatio: 1 }).add(img, {
            shader: [pass],
            backbuffer: true,
            overflow: [20, 40, 60, 80],
        });
        return container;
    },
    play: async ({ canvasElement }) => {
        const img = canvasElement.querySelector("img") as HTMLImageElement;
        if (img && !img.complete) {
            await new Promise((r) => {
                img.onload = r;
            });
        }
        // Let the element start rendering first.
        for (let i = 0; i < 30; i++) {
            await new Promise((r) => requestAnimationFrame(r));
        }
        for (const pos of path) {
            movePointer(pos);
            await new Promise((r) => requestAnimationFrame(r));
            await new Promise((r) => requestAnimationFrame(r));
        }
    },
    parameters: { layout: "fullscreen" },
});

// The cross must stay on the red dot, though the pass draws into the backbuffer.
export const ShaderMouseBackbuffer = withBackbuffer(crossPass, "webgl", [
    [100, 330],
]);
export const ShaderMouseBackbufferWebGPU = withBackbuffer(crossPass, "webgpu", [
    [100, 330],
]);

// Keeps the last frame and adds a ring at `mouse`: a ring on every red dot.
const trailPass = {
    frag: `
precision highp float;
uniform vec2 resolution;
uniform vec2 offset;
uniform vec2 mouse;
uniform vec4 viewport;
uniform sampler2D src;
uniform sampler2D backbuffer;
out vec4 outColor;
void main() {
    vec2 p = gl_FragCoord.xy;
    vec4 prev = texture(backbuffer, (p - viewport.xy) / viewport.zw);
    vec4 img = texture(src, (p - offset) / resolution);
    float ring = step(abs(length(p - mouse) - 14.), 2.);
    outColor = max(max(prev, img), vec4(0, 1, 0, 1) * ring);
}`,
    wgsl: `
struct Uniforms {
    resolution: vec2f,
    offset: vec2f,
    mouse: vec2f,
    viewport: vec4f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@group(0) @binding(3) var backbuffer: texture_2d<f32>;
@group(0) @binding(4) var backbufferSampler: sampler;
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let p = pos.xy;
    let prev = textureSample(backbuffer, backbufferSampler, (p - u.viewport.xy) / u.viewport.zw);
    let img = textureSample(src, srcSampler, (p - u.offset) / u.resolution);
    let ring = step(abs(length(p - u.mouse) - 14.0), 2.0);
    return max(max(prev, img), vec4f(0.0, 1.0, 0.0, 1.0) * ring);
}`,
};

const TRAIL: [number, number][] = [
    [100, 160],
    [470, 250],
    [340, 400],
    [460, 470],
];
export const ShaderMouseBackbufferTrail = withBackbuffer(
    trailPass,
    "webgl",
    TRAIL,
);
export const ShaderMouseBackbufferTrailWebGPU = withBackbuffer(
    trailPass,
    "webgpu",
    TRAIL,
);
