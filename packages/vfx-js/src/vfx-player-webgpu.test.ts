// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from "vitest";
import type { Backend } from "./backend";
import type { Effect, EffectContext, EffectRenderTarget } from "./types";

let pendingBackend: {
    resolve: (b: Backend) => void;
    reject: (err: unknown) => void;
};

vi.mock("./create-backend.js", () => ({
    createBackend: () =>
        new Promise<Backend>((resolve, reject) => {
            pendingBackend = { resolve, reject };
        }),
}));

import { getVFXOpts } from "./types";
import { VFXPlayer } from "./vfx-player";
import { WGSL_BLIT_FRAGMENT } from "./webgpu/shaders";

const WGSL = "@fragment fn main() -> @location(0) vec4f { return vec4f(1.0); }";

function makeBackend(opts: {
    ready: (program: { code: string }) => boolean;
    mipsReady?: () => boolean;
}) {
    const lostCbs: (() => void)[] = [];
    const texture = () => ({
        source: null,
        wrapS: "clamp",
        wrapT: "clamp",
        minFilter: "linear",
        magFilter: "linear",
        premultiplyAlpha: false,
        needsUpdate: false,
        dispose: vi.fn(),
    });
    return {
        shaderLanguage: "wgsl",
        maxTextureSize: 4096,
        createTexture: vi.fn(texture),
        createProgram: vi.fn((source: { frag: string }) => ({
            code: source.frag,
            dispose: vi.fn(),
        })),
        prepare: vi.fn((program: { code: string }) => opts.ready(program)),
        createRenderTarget: vi.fn(
            (
                width: number,
                height: number,
                rtOpts?: {
                    format?: string;
                    samples?: 1 | 4;
                    depth?: boolean;
                },
            ) => ({
                width,
                height,
                format: rtOpts?.format ?? "rgba8",
                samples: rtOpts?.samples ?? 1,
                texture: texture(),
                depthTexture: rtOpts?.depth ? texture() : null,
                setSize: vi.fn(),
                resolveColor: vi.fn(),
                resolveDepth: vi.fn(() => true),
                generateMipmaps: vi.fn(() => opts.mipsReady?.() ?? true),
                dispose: vi.fn(),
            }),
        ),
        createTargetGroup: vi.fn(
            (members: { width: number; height: number }[]) => ({
                members,
                width: members[0].width,
                height: members[0].height,
                dispose: vi.fn(),
            }),
        ),
        createGeometry: vi.fn(() => ({ dispose: vi.fn() })),
        createDataTexture: vi.fn(texture),
        maxDrawTargets: 8,
        floatFormat: () => "rgba16f",
        ownsTexture: () => true,
        onLost: vi.fn((cb: () => void) => {
            lostCbs.push(cb);
            return () => {};
        }),
        lose: () => {
            for (const cb of lostCbs) {
                cb();
            }
        },
        setSize: vi.fn(),
        beginFrame: vi.fn(),
        endFrame: vi.fn(),
        beginBatch: vi.fn(),
        endBatch: vi.fn(),
        clear: vi.fn(() => true),
        draw: vi.fn((cmd: { program: { code: string } }) =>
            opts.ready(cmd.program),
        ),
        dispose: vi.fn(),
    } as unknown as Backend & {
        draw: ReturnType<typeof vi.fn>;
        endBatch: ReturnType<typeof vi.fn>;
        dispose: ReturnType<typeof vi.fn>;
        lose: () => void;
    };
}

function makeElement(): HTMLCanvasElement {
    const el = document.createElement("canvas");
    el.width = 100;
    el.height = 100;
    el.getBoundingClientRect = () =>
        ({
            left: 0,
            top: 0,
            right: 100,
            bottom: 100,
            width: 100,
            height: 100,
        }) as DOMRect;
    document.body.append(el);
    return el;
}

const players: VFXPlayer[] = [];

function makePlayer(opts: Parameters<typeof getVFXOpts>[0] = {}): VFXPlayer {
    const player = new VFXPlayer(
        getVFXOpts({ backend: "webgpu", autoplay: false, ...opts }),
        document.createElement("canvas"),
    );
    players.push(player);
    return player;
}

afterEach(() => {
    for (const p of players.splice(0)) {
        p.destroy();
    }
    document.body.innerHTML = "";
});

describe("VFXPlayer on an async backend", () => {
    test("add() waits for the device", async () => {
        const player = makePlayer();
        const el = makeElement();
        const added = player.addElement(el, { shader: [{ wgsl: WGSL }] });
        await Promise.resolve();
        expect(player.hasElement(el)).toBe(false);

        pendingBackend.resolve(makeBackend({ ready: () => true }));
        await added;
        expect(player.hasElement(el)).toBe(true);
        expect(el.style.opacity).toBe("0");
    });

    test("render() before the device is a no-op", () => {
        const player = makePlayer();
        expect(() => player.render()).not.toThrow();
    });

    test("add() rejects when the device request fails", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        const player = makePlayer();
        const added = player.addElement(makeElement(), {
            shader: [{ wgsl: WGSL }],
        });
        pendingBackend.reject(new Error("[VFX-JS] no adapter"));
        await expect(added).rejects.toThrow("no adapter");
        error.mockRestore();
    });

    test("keeps the element visible until its pipelines are built", async () => {
        let ready = false;
        const backend = makeBackend({ ready: () => ready });
        const player = makePlayer();
        const el = makeElement();
        const added = player.addElement(el, { shader: [{ wgsl: WGSL }] });
        pendingBackend.resolve(backend);
        await added;
        expect(el.style.opacity).toBe("");

        player.render();
        expect(el.style.opacity).toBe("");
        expect(backend.draw).not.toHaveBeenCalled();

        ready = true;
        player.render();
        expect(el.style.opacity).toBe("0");
    });

    test("runs shader presets from their WGSL", async () => {
        const backend = makeBackend({ ready: () => true });
        const player = makePlayer();
        pendingBackend.resolve(backend);
        await player.addElement(makeElement(), { shader: "rainbow" });
        await player.addElement(makeElement(), { shader: "warpTransition" });
        const rainbow = await import("./presets/rainbow.wgsl.js");
        const warp = await import("./presets/warp-reveal.wgsl.js");
        expect(backend.createProgram).toHaveBeenCalledWith({
            language: "wgsl",
            frag: rainbow.wgsl.rainbow,
        });
        expect(backend.createProgram).toHaveBeenCalledWith({
            language: "wgsl",
            frag: warp.wgsl.warpReveal,
        });
    });

    test("draws elements in add() order, not in the order they finish", async () => {
        const backend = makeBackend({ ready: () => true });
        const player = makePlayer();
        pendingBackend.resolve(backend);
        // The preset loads first, so the first element finishes last.
        const first = player.addElement(makeElement(), { shader: "rainbow" });
        const second = player.addElement(makeElement(), {
            shader: [{ wgsl: WGSL }],
        });
        let secondDone = false;
        second.then(() => {
            secondDone = true;
        });
        await first;
        await second;
        expect(secondDone).toBe(true);
        player.render();
        const rainbow = await import("./presets/rainbow.wgsl.js");
        const codes = backend.draw.mock.calls.map(
            (c) => (c[0] as { program: { code: string } }).program.code,
        );
        expect(codes.indexOf(rainbow.wgsl.rainbow)).toBeLessThan(
            codes.indexOf(WGSL),
        );
    });

    test("runs shader presets on WebGL from the GLSL made from their WGSL", async () => {
        const backend = {
            ...makeBackend({ ready: () => true }),
            shaderLanguage: "glsl",
        } as unknown as ReturnType<typeof makeBackend>;
        const player = makePlayer();
        pendingBackend.resolve(backend);
        await player.addElement(makeElement(), { shader: "rainbow" });
        const { wgsl } = await import("./presets/rainbow.wgsl.js");
        const { glsl } = await import("./presets/rainbow.glsl.js");
        expect(backend.createProgram).toHaveBeenCalledWith({
            language: "glsl-from-wgsl",
            frag: glsl.rainbow,
            wgsl: wgsl.rainbow,
        });
    });

    test("rejects GLSL with a clear error", async () => {
        const player = makePlayer();
        pendingBackend.resolve(makeBackend({ ready: () => true }));
        await expect(
            player.addElement(makeElement(), { shader: "void main() {}" }),
        ).rejects.toThrow(/\[VFX-JS\].*WebGPU/);
        await expect(
            player.addElement(makeElement(), { shader: [{ frag: "x" }] }),
        ).rejects.toThrow(/needs `wgsl`/);
    });

    test("a GLSL post effect throws from the constructor, with or without a preset", () => {
        for (const postEffect of [
            { shader: "void main() {}" },
            [{ frag: "void main() {}" }],
            [{ shader: "invert" }, { shader: "void main() {}" }],
        ] as Parameters<typeof makePlayer>[0][]) {
            expect(() => makePlayer({ postEffect } as never)).toThrow(
                /\[VFX-JS\].*WebGPU/,
            );
        }
    });

    test("a post effect that fails to build is skipped; add() still resolves", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        const backend = makeBackend({ ready: () => true });
        const create = backend.createProgram;
        backend.createProgram = vi.fn((source) => {
            if ("frag" in source && source.frag === POST_WGSL) {
                throw new Error("bad shader");
            }
            return create(source);
        });
        const player = makePlayer({
            scrollPadding: false,
            postEffect: [{ wgsl: POST_WGSL }],
        });
        const added = player.addElement(makeElement(), {
            shader: [{ wgsl: WGSL }],
        });
        pendingBackend.resolve(backend);
        await expect(added).resolves.toBeUndefined();
        expect(error).toHaveBeenCalledWith(
            "[VFX-JS] Post effect disabled:",
            expect.objectContaining({ message: "bad shader" }),
        );
        error.mockRestore();
    });

    test("destroy() before the device disposes it on arrival", async () => {
        const player = makePlayer();
        const backend = makeBackend({ ready: () => true });
        player.destroy();
        pendingBackend.resolve(backend);
        await Promise.resolve();
        await Promise.resolve();
        expect(backend.dispose).toHaveBeenCalled();
    });
});

const POST_WGSL = `// post\n${WGSL}`;

/** The draws of one frame, as `[shader, target]`. */
function frameDraws(backend: { draw: ReturnType<typeof vi.fn> }) {
    const draws = backend.draw.mock.calls.map(([cmd]) => [
        cmd.program.code === POST_WGSL ? "post" : "element",
        cmd.target === null ? "canvas" : "target",
    ]);
    backend.draw.mockClear();
    return draws;
}

describe("VFXPlayer on WebGPU: routing and device loss", () => {
    // Give the canvas a size, so draws are not clipped away.
    const root = document.documentElement;
    Object.defineProperty(root, "clientWidth", {
        value: 800,
        configurable: true,
    });
    Object.defineProperty(root, "clientHeight", {
        value: 600,
        configurable: true,
    });

    async function setup(ready: (code: string) => boolean) {
        const backend = makeBackend({ ready: (p) => ready(p.code) });
        const player = makePlayer({
            scrollPadding: false,
            postEffect: [{ wgsl: POST_WGSL }],
        });
        const el = makeElement();
        const added = player.addElement(el, { shader: [{ wgsl: WGSL }] });
        pendingBackend.resolve(backend);
        await added;
        return { backend, player, el };
    }

    test("draws to the canvas until the post effect is built, then switches in one frame", async () => {
        let postReady = false;
        const { backend, player } = await setup(
            (code) => code !== POST_WGSL || postReady,
        );
        player.render();
        expect(frameDraws(backend)).toEqual([["element", "canvas"]]);
        player.render();
        expect(frameDraws(backend)).toEqual([["element", "canvas"]]);

        postReady = true;
        player.render();
        expect(frameDraws(backend)).toEqual([
            ["element", "target"],
            ["post", "canvas"],
        ]);
    });

    test("a preset post effect takes over once it has loaded", async () => {
        const backend = makeBackend({ ready: () => true });
        const player = makePlayer({
            scrollPadding: false,
            postEffect: { shader: "invert" },
        });
        const added = player.addElement(makeElement(), {
            shader: [{ wgsl: WGSL }],
        });
        pendingBackend.resolve(backend);
        await added;
        const { wgsl } = await import("./presets/invert.wgsl.js");
        await vi.waitFor(() => {
            backend.draw.mockClear();
            player.render();
            const last = backend.draw.mock.calls.at(-1)?.[0];
            expect(last.program.code).toBe(wgsl.invert);
            expect(last.target).toBe(null);
        });
    });

    test("the element and the post effect share the canvas format", async () => {
        const { backend, player } = await setup(() => true);
        player.render();
        const formats = new Set(
            (backend.prepare as ReturnType<typeof vi.fn>).mock.calls.map(
                ([, , f]) => f.join(","),
            ),
        );
        expect(formats).toEqual(new Set(["canvas"]));
        expect(backend.createRenderTarget).toHaveBeenCalledWith(
            800 * window.devicePixelRatio,
            600 * window.devicePixelRatio,
            { format: "canvas" },
        );
    });

    test("destroy while the post effect builds", async () => {
        const { backend, player } = await setup((code) => code !== POST_WGSL);
        player.render();
        expect(() => player.destroy()).not.toThrow();
        expect(backend.dispose).toHaveBeenCalled();
    });

    test("after a device loss the element shows as HTML until rebuilt", async () => {
        let ready = true;
        const { backend, player, el } = await setup(() => ready);
        player.render();
        expect(el.style.opacity).toBe("0");
        frameDraws(backend);

        ready = false;
        backend.lose();
        expect(el.style.opacity).toBe("1");
        player.render();
        expect(el.style.opacity).toBe("1");
        expect(frameDraws(backend)).toEqual([]);

        ready = true;
        player.render();
        expect(el.style.opacity).toBe("0");
        expect(frameDraws(backend)).toEqual([
            ["element", "target"],
            ["post", "canvas"],
        ]);
    });
});

describe("VFXPlayer on WebGPU: effects", () => {
    const root = document.documentElement;
    Object.defineProperty(root, "clientWidth", {
        value: 800,
        configurable: true,
    });
    Object.defineProperty(root, "clientHeight", {
        value: 600,
        configurable: true,
    });

    const A = `// a\n${WGSL}`;
    const B = `// b\n${WGSL}`;
    const C = `// c\n${WGSL}`;

    /** The WGSL modules drawn since the last call. */
    function drawn(backend: { draw: ReturnType<typeof vi.fn> }) {
        const codes = backend.draw.mock.calls.map(
            ([cmd]) => cmd.program.code.split("\n")[0],
        );
        backend.draw.mockClear();
        return codes;
    }

    async function setup(
        effect: Effect | Effect[],
        ready: (code: string) => boolean,
        opts: Parameters<typeof makePlayer>[0] = {},
    ) {
        const backend = makeBackend({ ready: (p) => ready(p.code) });
        const player = makePlayer({ scrollPadding: false, ...opts });
        const el = makeElement();
        const added = player.addElement(el, { effect });
        pendingBackend.resolve(backend);
        await added;
        return { backend, player, el };
    }

    /** Draws A into its own target, then B to the stage output. */
    class TwoPass implements Effect {
        rt: EffectRenderTarget | null = null;
        init(ctx: EffectContext) {
            this.rt = ctx.createRenderTarget();
        }
        render(ctx: EffectContext) {
            if (!this.rt) {
                return;
            }
            ctx.draw({ wgsl: A, uniforms: { src: ctx.src }, target: this.rt });
            ctx.draw({ wgsl: B, uniforms: { src: this.rt } });
        }
    }

    test("shows the effect only once a whole frame draws", async () => {
        let bReady = false;
        const { backend, player, el } = await setup(
            new TwoPass(),
            (code) => code !== B || bReady,
        );
        expect(el.style.opacity).toBe("");
        player.render();
        expect(el.style.opacity).toBe("");
        expect(backend.endBatch).toHaveBeenLastCalledWith(false);

        bReady = true;
        player.render();
        expect(el.style.opacity).toBe("0");
        expect(backend.endBatch).toHaveBeenLastCalledWith(true);
    });

    test("prepare() passes geometry, depth, cull, samples and every target format", async () => {
        const geometry = {
            attributes: { position: new Float32Array(6) },
        };
        class Declares implements Effect {
            init(ctx: EffectContext) {
                const rt = ctx.createRenderTarget({ depth: true, samples: 4 });
                const a = ctx.createRenderTarget({ format: "rgba16f" });
                const b = ctx.createRenderTarget({ format: "r16f" });
                ctx.prepare({
                    wgsl: C,
                    geometry,
                    target: rt,
                    depthTest: true,
                    cull: "back",
                });
                ctx.prepare({ wgsl: B, target: [a, b] });
            }
            render(ctx: EffectContext) {
                ctx.blit(ctx.src);
            }
        }
        const { backend, player } = await setup(new Declares(), () => true);
        player.render();
        const prepare = backend.prepare as ReturnType<typeof vi.fn>;
        const forC = prepare.mock.calls.find(([p]) => p.code === C);
        expect(forC?.slice(1)).toEqual([
            "none",
            ["rgba8"],
            {
                samples: 4,
                depth: true,
                drawState: {
                    depthTest: true,
                    depthWrite: true,
                    depthFunc: "lequal",
                    cull: "back",
                },
                geometry,
            },
        ]);
        const forB = prepare.mock.calls.find(([p]) => p.code === B);
        expect(forB?.slice(1, 3)).toEqual(["none", ["rgba16f", "r16f"]]);
    });

    test("drops the frame when a target's mips can't be made yet", async () => {
        let mipsReady = false;
        class Mips implements Effect {
            rt: EffectRenderTarget | null = null;
            init(ctx: EffectContext) {
                this.rt = ctx.createRenderTarget({ mipmap: true });
            }
            render(ctx: EffectContext) {
                if (this.rt) {
                    ctx.blit(ctx.src, this.rt);
                    ctx.draw({ wgsl: A, uniforms: { src: this.rt } });
                }
            }
        }
        const backend = makeBackend({
            ready: () => true,
            mipsReady: () => mipsReady,
        });
        const player = makePlayer({ scrollPadding: false });
        const el = makeElement();
        const added = player.addElement(el, { effect: new Mips() });
        pendingBackend.resolve(backend);
        await added;
        player.render();
        expect(backend.endBatch).toHaveBeenLastCalledWith(false);
        expect(el.style.opacity).toBe("");

        mipsReady = true;
        player.render();
        expect(backend.endBatch).toHaveBeenLastCalledWith(true);
        expect(el.style.opacity).toBe("0");
    });

    test("starts building the blit's pipeline after init()", async () => {
        const { backend } = await setup({ render() {} }, () => true);
        const prepared = vi
            .mocked(backend.prepare)
            .mock.calls.map(
                ([program]) => (program as unknown as { code: string }).code,
            );
        expect(prepared).toContain(WGSL_BLIT_FRAGMENT);
    });

    test("waits for every pipeline prepared in init()", async () => {
        let cReady = false;
        class Declares implements Effect {
            init(ctx: EffectContext) {
                ctx.prepare({ wgsl: C });
            }
            render(ctx: EffectContext) {
                ctx.draw({ wgsl: A, uniforms: { src: ctx.src } });
            }
        }
        const { backend, player, el } = await setup(
            new Declares(),
            (code) => code !== C || cReady,
        );
        player.render();
        expect(drawn(backend)).toEqual([]);
        expect(el.style.opacity).toBe("");

        cReady = true;
        player.render();
        expect(drawn(backend)).toEqual(["// a"]);
        expect(el.style.opacity).toBe("0");
    });

    test("waits for the stage output's blend where the stage draws, then builds the other", async () => {
        let ready = false;
        class Declares implements Effect {
            init(ctx: EffectContext) {
                ctx.prepare({ wgsl: C });
            }
            render(ctx: EffectContext) {
                ctx.draw({ wgsl: C, uniforms: { src: ctx.src } });
            }
        }
        const { backend, player } = await setup(new Declares(), () => ready);
        const prepare = backend.prepare as ReturnType<typeof vi.fn>;
        const blendsOfC = () =>
            prepare.mock.calls
                .filter(([p]) => p.code === C)
                .map(([, blend, formats]) => `${blend}:${formats.join()}`);
        player.render();
        // Drawn to the canvas: only the premultiplied pipeline is needed.
        expect(new Set(blendsOfC())).toEqual(new Set(["premultiplied:canvas"]));

        ready = true;
        prepare.mockClear();
        player.render();
        expect(blendsOfC()).toContain("none:canvas");
    });

    test("a runtime switch keeps the old pipeline until the new one is ready", async () => {
        let bReady = false;
        class Switches implements Effect {
            current = A;
            next: string | null = null;
            update(ctx: EffectContext) {
                if (this.next && ctx.prepare({ wgsl: this.next })) {
                    this.current = this.next;
                    this.next = null;
                }
            }
            render(ctx: EffectContext) {
                ctx.draw({ wgsl: this.current, uniforms: { src: ctx.src } });
            }
        }
        const effect = new Switches();
        const { backend, player, el } = await setup(
            effect,
            (code) => code !== B || bReady,
        );
        player.render();
        expect(drawn(backend)).toEqual(["// a"]);

        effect.next = B;
        player.render();
        expect(drawn(backend)).toEqual(["// a"]);
        expect(el.style.opacity).toBe("0");

        bReady = true;
        player.render();
        expect(drawn(backend)).toEqual(["// b"]);
    });

    test("undoes persistent swaps of a dropped frame", async () => {
        let bReady = false;
        const reads: unknown[] = [];
        class Feedback implements Effect {
            buf: EffectRenderTarget | null = null;
            init(ctx: EffectContext) {
                this.buf = ctx.createRenderTarget({ persistent: true });
            }
            render(ctx: EffectContext) {
                if (!this.buf) {
                    return;
                }
                ctx.draw({
                    wgsl: A,
                    uniforms: { src: ctx.src, prev: this.buf },
                    target: this.buf,
                });
                ctx.draw({ wgsl: B, uniforms: { src: this.buf } });
            }
        }
        const { backend, player } = await setup(
            new Feedback(),
            (code) => code !== B || bReady,
        );
        backend.draw.mockImplementation(
            (cmd: {
                program: { code: string };
                uniforms: Record<string, { value: unknown }>;
            }) => {
                if (cmd.program.code === A) {
                    reads.push(cmd.uniforms.prev.value);
                }
                return cmd.program.code !== B || bReady;
            },
        );
        player.render();
        player.render();
        bReady = true;
        player.render();
        player.render();
        // Dropped frames read the same side; drawn frames alternate.
        expect(reads[0]).toBe(reads[1]);
        expect(reads[1]).toBe(reads[2]);
        expect(reads[3]).not.toBe(reads[2]);
    });

    test("after a device loss the element shows as HTML until rebuilt", async () => {
        let ready = true;
        const { backend, player, el } = await setup(new TwoPass(), () => ready);
        player.render();
        expect(el.style.opacity).toBe("0");

        ready = false;
        backend.lose();
        expect(el.style.opacity).toBe("1");
        player.render();
        expect(el.style.opacity).toBe("1");

        ready = true;
        player.render();
        expect(el.style.opacity).toBe("0");
    });

    test("a post-effect chain falls back to a plain copy while it builds", async () => {
        let bReady = false;
        const backend = makeBackend({
            ready: (p) => p.code !== B || bReady,
        });
        const player = makePlayer({
            scrollPadding: false,
            postEffect: { effect: new TwoPass() },
        });
        const el = makeElement();
        const added = player.addElement(el, { shader: [{ wgsl: C }] });
        pendingBackend.resolve(backend);
        await added;
        await Promise.resolve();
        player.render();
        const codes = drawn(backend);
        expect(codes).toContain("// a");
        // The scene reaches the canvas through the copy pass.
        expect(codes.at(-1)).not.toBe("// b");
        expect(backend.endBatch).toHaveBeenLastCalledWith(false);

        bReady = true;
        player.render();
        expect(drawn(backend).at(-1)).toBe("// b");
    });

    test("exposes the backend; ctx.gl throws but spreads", async () => {
        let ctx: EffectContext | undefined;
        await setup(
            {
                init(c: EffectContext) {
                    ctx = c;
                },
            },
            () => true,
        );
        expect(ctx?.backend).toBe("webgpu");
        expect(() => ctx?.gl).toThrow(/only available on the WebGL backend/);
        expect(() => ({ ...ctx })).not.toThrow();
    });

    test("a GLSL-only effect fails with a clear error", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const { player, el } = await setup(
            {
                render(ctx: EffectContext) {
                    ctx.draw({ frag: "void main(){}" });
                },
            },
            () => true,
        );
        player.render();
        expect(String(warn.mock.calls[0]?.[1])).toMatch(/needs `wgsl`/);
        // As on WebGL, a render() that throws falls back to a plain copy.
        expect(el.style.opacity).toBe("0");
        warn.mockRestore();
    });
});
