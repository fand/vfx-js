// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Backend, DrawCommand, Uniforms } from "./backend";
import { flipRect, toBottomLeft } from "./gl/flip";
import { Vec2, Vec4 } from "./vec";

// Guard: GLSL on the shader path reads the same uniform values and draws
// into the same GL viewport as before the renderer went top-left.
// The expected numbers are the old bottom-left formulas, worked by hand.
// Exceptions: the old mouse was off by a horizontal scrollbar's height,
// and was in canvas space in the backbuffer pass.

type Draw = {
    target: "canvas" | number;
    viewport: { x: number; y: number; w: number; h: number };
    uniforms: Record<string, number[] | number>;
    /** What WGSL reads: the top-left values as the player hands them over. */
    raw: Record<string, number[] | number>;
    offsetHeight: unknown;
};

function pick(uniforms: Uniforms): Draw["uniforms"] {
    const out: Draw["uniforms"] = {};
    for (const name of ["offset", "mouse", "viewport", "resolution"]) {
        if (uniforms[name]) {
            out[name] = snapshot(uniforms[name].value);
        }
    }
    return out;
}
const draws: Draw[] = [];

function snapshot(value: unknown): number[] | number {
    if (value instanceof Vec2) {
        return [value.x, value.y];
    }
    if (value instanceof Vec4) {
        return [value.x, value.y, value.z, value.w];
    }
    return value as number;
}

function makeBackend(canvas: HTMLCanvasElement): Backend {
    const texture = () => ({
        source: null,
        wrapS: "clamp",
        wrapT: "clamp",
        minFilter: "linear",
        magFilter: "linear",
        premultiplyAlpha: false,
        needsUpdate: false,
        dispose() {},
    });
    return {
        shaderLanguage: "glsl",
        maxTextureSize: 4096,
        createTexture: texture,
        createProgram: () => ({ dispose() {} }),
        prepare: () => true,
        floatFormat: () => "rgba16f",
        createRenderTarget: (width: number, height: number) => ({
            width: Math.floor(width),
            height: Math.floor(height),
            format: "rgba8",
            texture: texture(),
            setSize(w: number, h: number) {
                this.width = Math.floor(w);
                this.height = Math.floor(h);
            },
            dispose() {},
        }),
        setSize: (w: number, h: number, pr: number) => {
            canvas.width = Math.floor(w * pr);
            canvas.height = Math.floor(h * pr);
        },
        onLost: () => () => {},
        beginFrame() {},
        endFrame() {},
        clear() {},
        dispose() {},
        draw(cmd: DrawCommand) {
            const target = cmd.target as { height: number } | null;
            const height = target ? target.height : canvas.height;
            draws.push({
                target: target ? target.height : "canvas",
                viewport: flipRect(cmd.viewport, height),
                uniforms: pick(toBottomLeft(cmd.uniforms)),
                raw: pick(cmd.uniforms),
                offsetHeight: cmd.uniforms["vfxOffsetHeight"]?.value,
            });
        },
    } as unknown as Backend;
}

let canvas: HTMLCanvasElement;
vi.mock("./create-backend.js", () => ({
    createBackend: () => makeBackend(canvas),
}));

import { getVFXOpts } from "./types";
import { VFXPlayer } from "./vfx-player";

const VIEW_W = 800;
const VIEW_H = 600;
const POINTER = [250, 200] as const;
const PR = 2;

// The element: 200 x 100 CSS px at (100, 150).
function makeElement(height = 100): HTMLCanvasElement {
    const el = document.createElement("canvas");
    el.width = 200;
    el.height = 100;
    el.getBoundingClientRect = () =>
        ({
            left: 100,
            top: 150,
            right: 300,
            bottom: 150 + height,
            width: 200,
            height,
        }) as DOMRect;
    document.body.append(el);
    return el;
}

let player: VFXPlayer | undefined;

// `innerHeight` minus `clientHeight`: a classic horizontal scrollbar.
let scrollbarHeight = 0;

beforeEach(() => {
    draws.length = 0;
    canvas = document.createElement("canvas");
    const root = document.documentElement;
    Object.defineProperty(root, "clientWidth", {
        value: VIEW_W,
        configurable: true,
    });
    Object.defineProperty(root, "clientHeight", {
        value: VIEW_H,
        configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
        get: () => VIEW_H + scrollbarHeight,
        configurable: true,
    });
});

afterEach(() => {
    player?.destroy();
    player = undefined;
    document.body.innerHTML = "";
});

async function renderOnce(
    props: Parameters<VFXPlayer["addElement"]>[1],
    height = 100,
) {
    player = new VFXPlayer(
        getVFXOpts({ autoplay: false, scrollPadding: false, pixelRatio: PR }),
        canvas,
    );
    await player.addElement(makeElement(height), props);
    window.dispatchEvent(
        new PointerEvent("pointermove", {
            clientX: POINTER[0],
            clientY: POINTER[1],
        }),
    );
    player.render();
    return draws;
}

const FRAG = "out vec4 c; void main() { c = vec4(1); }";

// Old bottom-left values: y measured up from the bottom.
const ELEMENT_BOTTOM_Y = (VIEW_H - 250) * PR; // canvas bottom to element bottom

// The old mouse y was measured from `innerHeight`.
const oldMouseY = (scrollbar: number) => (VIEW_H + scrollbar - POINTER[1]) * PR;

describe.each([
    // Without a scrollbar the mouse is exactly the old value.
    { name: "no scrollbar", scrollbar: 0, mouseY: oldMouseY(0) },
    // With one, the mouse is measured from the canvas, on the pointer.
    {
        name: "horizontal scrollbar",
        scrollbar: 20,
        mouseY: oldMouseY(20) - 20 * PR,
    },
])(
    "GLSL sees the old bottom-left values: $name",
    ({ scrollbar, mouseY: MOUSE_Y }) => {
        // WGSL reads the pointer as is, top-left.
        const RAW_MOUSE = [POINTER[0] * PR, POINTER[1] * PR];

        beforeEach(() => {
            scrollbarHeight = scrollbar;
        });

        test("single pass, to the canvas", async () => {
            const [draw] = await renderOnce({ shader: [{ frag: FRAG }] });
            expect(draw.target).toBe("canvas");
            expect(draw.viewport).toEqual({
                x: 200,
                y: ELEMENT_BOTTOM_Y,
                w: 400,
                h: 200,
            });
            expect(draw.uniforms).toEqual({
                resolution: [400, 200],
                offset: [200, ELEMENT_BOTTOM_Y],
                mouse: [POINTER[0] * PR, MOUSE_Y],
                viewport: [200, ELEMENT_BOTTOM_Y, 400, 200],
            });
            expect(draw.raw.mouse).toEqual(RAW_MOUSE);
            // Presets put their bottom-up uv where GLSL's offset puts it.
            expect(draw.offsetHeight).toBe(200);
        });

        test("backbuffer with overflow", async () => {
            const [pass, copy] = await renderOnce({
                shader: [{ frag: FRAG }],
                backbuffer: true,
                overflow: [10, 20, 30, 40],
            });
            // Into the backbuffer: element + overflow, offset by overflow.bottom.
            // The buffer's top-left is at (60, 140) CSS px.
            expect(pass.target).toBe((100 + 10 + 30) * PR);
            expect(pass.viewport).toEqual({ x: 0, y: 0, w: 520, h: 280 });
            expect(pass.uniforms).toEqual({
                resolution: [400, 200],
                offset: [40 * PR, 30 * PR],
                mouse: [
                    (POINTER[0] - 60) * PR,
                    (140 - (POINTER[1] - 140)) * PR,
                ],
                viewport: [0, 0, 520, 280],
            });
            // Mouse and offset share the buffer space: mouse - offset is the
            // pointer inside the element, y up for GLSL and down for WGSL.
            const sub = (a: number[], b: number[]) => [
                a[0] - b[0],
                a[1] - b[1],
            ];
            const local = [POINTER[0] - 100, POINTER[1] - 150];
            expect(
                sub(
                    pass.uniforms.mouse as number[],
                    pass.uniforms.offset as number[],
                ),
            ).toEqual([local[0] * PR, (100 - local[1]) * PR]);
            expect(
                sub(pass.raw.mouse as number[], pass.raw.offset as number[]),
            ).toEqual([local[0] * PR, local[1] * PR]);
            // The copy to the canvas: the overflow rect, bottom at 250 + 30.
            const bottom = (VIEW_H - 280) * PR;
            expect(copy.target).toBe("canvas");
            expect(copy.viewport).toEqual({
                x: 120,
                y: bottom,
                w: 520,
                h: 280,
            });
            expect(copy.uniforms).toEqual({
                resolution: [520, 280],
                offset: [120, bottom],
                viewport: [120, bottom, 520, 280],
            });
        });

        test("multipass: the buffer pass, then the canvas", async () => {
            const [buffer, final] = await renderOnce({
                shader: [{ frag: FRAG }, { frag: FRAG }],
            });
            // The pass buffer is the element rect.
            expect(buffer.target).toBe(200);
            expect(buffer.viewport).toEqual({ x: 0, y: 0, w: 400, h: 200 });
            expect(buffer.uniforms).toEqual({
                resolution: [400, 200],
                offset: [0, 0],
                mouse: [(POINTER[0] - 100) * PR, MOUSE_Y - ELEMENT_BOTTOM_Y],
                viewport: [0, 0, 400, 200],
            });
            expect(buffer.raw.mouse).toEqual([
                (POINTER[0] - 100) * PR,
                (POINTER[1] - 150) * PR,
            ]);
            expect(final.uniforms).toEqual({
                resolution: [400, 200],
                offset: [200, ELEMENT_BOTTOM_Y],
                mouse: [POINTER[0] * PR, MOUSE_Y],
                viewport: [200, ELEMENT_BOTTOM_Y, 400, 200],
            });
            expect(final.raw.mouse).toEqual(RAW_MOUSE);
        });

        test("post effect", async () => {
            player = new VFXPlayer(
                getVFXOpts({
                    autoplay: false,
                    scrollPadding: false,
                    pixelRatio: PR,
                    postEffect: { shader: FRAG },
                }),
                canvas,
            );
            await player.addElement(makeElement(), {
                shader: [{ frag: FRAG }],
            });
            window.dispatchEvent(
                new PointerEvent("pointermove", {
                    clientX: POINTER[0],
                    clientY: POINTER[1],
                }),
            );
            player.render();
            const [element, post] = draws;
            // The element draws into the canvas-sized post-effect target.
            expect(element.target).toBe(VIEW_H * PR);
            expect(element.viewport).toEqual({
                x: 200,
                y: ELEMENT_BOTTOM_Y,
                w: 400,
                h: 200,
            });
            expect(element.uniforms.offset).toEqual([200, ELEMENT_BOTTOM_Y]);
            expect(post.target).toBe("canvas");
            expect(post.viewport).toEqual({ x: 0, y: 0, w: 1600, h: 1200 });
            expect(post.uniforms).toEqual({
                resolution: [1600, 1200],
                offset: [0, 0],
                mouse: [POINTER[0] * PR, MOUSE_Y],
                viewport: [0, 0, 1600, 1200],
            });
            expect(post.raw.mouse).toEqual(RAW_MOUSE);
        });

        test("WGSL gets the mirror of GL's picture on a floored buffer", async () => {
            // 100.3 CSS px tall: the pass buffer is floor(200.6) = 200 px.
            const [buffer] = await renderOnce(
                { shader: [{ frag: FRAG }, { frag: FRAG }] },
                100.3,
            );
            expect(buffer.target).toBe(200);
            // GL anchors the layout at the bottom row: offset 0.
            expect(buffer.uniforms.offset).toEqual([0, 0]);
            // WGSL anchors at the top row, so the element starts 0.6 px above it.
            const [, y] = buffer.raw.offset as number[];
            expect(y).toBeCloseTo(200 - 200.6);
        });
    },
);
