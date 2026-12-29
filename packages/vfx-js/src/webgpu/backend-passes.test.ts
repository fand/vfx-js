import { describe, expect, it, vi } from "vitest";
import type {
    BackendRenderTarget,
    BackendTargetGroup,
    DrawState,
} from "../backend.js";
import { WebGPUBackend } from "./backend.js";

/*
 * How draws, clears and other work become render passes on the WebGPU backend.
 */

const FRAG = `
@fragment fn main() -> @location(0) vec4f { return vec4f(1.0); }
`;

const READ_FRAG = `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;
@fragment fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    return textureSample(src, srcSampler, uv);
}
`;

const MRT_FRAG = `
struct Out { @location(0) a: vec4f, @location(1) b: vec4f };
@fragment fn main() -> Out { return Out(vec4f(1.0), vec4f(0.0)); }
`;

type Op =
    | {
          kind: "pass";
          desc: GPURenderPassDescriptor;
          calls: string[];
          ended: boolean;
      }
    | { kind: "copy" };

function makeDevice() {
    const encoders: { ops: Op[] }[] = [];
    let built: (() => void)[] = [];
    const device = {
        features: new Set<string>(),
        limits: { maxTextureDimension2D: 8192, maxColorAttachments: 8 },
        lost: new Promise(() => {}),
        encoders,
        createTexture: vi.fn((desc: GPUTextureDescriptor) => ({
            desc,
            mipLevelCount: desc.mipLevelCount ?? 1,
            createView: () => ({ desc }),
            destroy: vi.fn(),
        })),
        createShaderModule: vi.fn((d: { code: string }) => ({ code: d.code })),
        createBindGroupLayout: vi.fn(() => ({})),
        createPipelineLayout: vi.fn(() => ({})),
        createRenderPipelineAsync: vi.fn(
            (desc: GPURenderPipelineDescriptor) =>
                new Promise((resolve) => {
                    built.push(() =>
                        resolve({ desc, getBindGroupLayout: () => ({}) }),
                    );
                }),
        ),
        createCommandEncoder: vi.fn(() => {
            const encoder = {
                ops: [] as Op[],
                beginRenderPass: (desc: GPURenderPassDescriptor) => {
                    const op = {
                        kind: "pass" as const,
                        desc,
                        calls: [] as string[],
                        ended: false,
                    };
                    encoder.ops.push(op);
                    const record =
                        (name: string) =>
                        (...args: unknown[]) => {
                            op.calls.push(
                                name === "draw" || name === "setScissorRect"
                                    ? `${name}(${args.join(",")})`
                                    : name,
                            );
                        };
                    return {
                        setPipeline: record("setPipeline"),
                        setBindGroup: record("setBindGroup"),
                        setViewport: record("setViewport"),
                        setScissorRect: record("setScissorRect"),
                        setVertexBuffer: record("setVertexBuffer"),
                        setIndexBuffer: record("setIndexBuffer"),
                        draw: record("draw"),
                        drawIndexed: record("drawIndexed"),
                        end: () => {
                            op.ended = true;
                        },
                    };
                },
                copyTextureToBuffer: () => {
                    encoder.ops.push({ kind: "copy" });
                },
                finish: () => ({ encoder }),
            };
            encoders.push(encoder);
            return encoder;
        }),
        createBindGroup: vi.fn(() => ({})),
        createSampler: vi.fn(() => ({})),
        createBuffer: vi.fn(() => ({
            mapAsync: () => new Promise(() => {}),
            destroy: vi.fn(),
        })),
        destroy: vi.fn(),
        queue: {
            submit: vi.fn(),
            writeBuffer: vi.fn(),
            writeTexture: vi.fn(),
            copyExternalImageToTexture: vi.fn(),
        },
        build: async () => {
            const pending = built;
            built = [];
            for (const b of pending) {
                b();
            }
            await Promise.resolve();
            await Promise.resolve();
        },
    };
    return device;
}

async function setup() {
    const device = makeDevice();
    const context = {
        getCurrentTexture: () => ({
            width: 16,
            height: 16,
            createView: () => ({ canvas: true }),
        }),
    };
    const backend = new WebGPUBackend(
        { width: 16, height: 16 } as HTMLCanvasElement,
        context as unknown as GPUCanvasContext,
        {
            adapter: {},
            device,
            vertexModule: {},
            vertexLayout: {},
            canvasFormat: "bgra8unorm",
        } as never,
    );
    const programs = {
        plain: backend.createProgram({ language: "wgsl", frag: FRAG }),
        read: backend.createProgram({ language: "wgsl", frag: READ_FRAG }),
        mrt: backend.createProgram({ language: "wgsl", frag: MRT_FRAG }),
    };
    const DEPTH: DrawState = {
        depthTest: true,
        depthWrite: true,
        depthFunc: "lequal",
        cull: "none",
    };
    const draw = (
        target: BackendRenderTarget | BackendTargetGroup | null,
        opts: {
            read?: BackendRenderTarget;
            depth?: boolean;
            mrt?: boolean;
        } = {},
    ) =>
        backend.draw({
            program: opts.mrt
                ? programs.mrt
                : opts.read
                  ? programs.read
                  : programs.plain,
            uniforms: opts.read ? { src: { value: opts.read.texture } } : {},
            target,
            viewport: { x: 0, y: 0, w: 8, h: 8 },
            blend: "none",
            drawState: opts.depth ? DEPTH : null,
        });
    // Build every pipeline the test draws with, outside a frame.
    const warm = async (fn: () => void) => {
        backend.beginFrame();
        fn();
        await device.build();
        backend.endFrame();
        device.encoders.length = 0;
    };
    const ops = () => device.encoders.flatMap((e) => e.ops);
    const passes = () =>
        ops().filter(
            (o): o is Extract<Op, { kind: "pass" }> => o.kind === "pass",
        );
    const color = (p: { desc: GPURenderPassDescriptor }, i = 0) =>
        [...p.desc.colorAttachments][i];
    return { backend, device, draw, warm, ops, passes, color };
}

const loads = (p: { desc: GPURenderPassDescriptor }) =>
    [...p.desc.colorAttachments].map((a) => `${a?.loadOp}/${a?.storeOp}`);

describe("WebGPUBackend render passes", () => {
    it("folds a clear into the next draw into the same target", async () => {
        const { backend, draw, warm, passes } = await setup();
        const rt = backend.createRenderTarget(8, 8);
        await warm(() => draw(rt));
        backend.beginFrame();
        backend.clear({ target: rt, color: true, depth: false });
        draw(rt);
        backend.endFrame();
        expect(passes().map(loads)).toEqual([["clear/store"]]);
        expect(passes()[0].calls).toContain("draw(6)");
        expect(passes()[0].ended).toBe(true);
    });

    it("folds the canvas clear and joins consecutive draws into one pass", async () => {
        const { backend, draw, warm, passes } = await setup();
        await warm(() => draw(null));
        backend.beginFrame();
        backend.clear({ target: null, color: true, depth: false });
        draw(null);
        draw(null);
        draw(null);
        backend.endFrame();
        expect(passes().map(loads)).toEqual([["clear/store"]]);
        expect(passes()[0].calls.filter((c) => c === "draw(6)")).toHaveLength(
            3,
        );
    });

    it("encodes a clear with no draw after it at the end of the frame", async () => {
        const { backend, device, passes } = await setup();
        const rt = backend.createRenderTarget(8, 8);
        backend.beginFrame();
        backend.clear({ target: rt, color: true, depth: false });
        expect(passes()).toHaveLength(0);
        backend.endFrame();
        expect(passes().map(loads)).toEqual([["clear/store"]]);
        expect(passes()[0].calls).toEqual([]);
        expect(device.queue.submit).toHaveBeenCalledTimes(1);
    });

    it("starts a new pass for another target, and loads when it comes back", async () => {
        const { backend, draw, warm, passes } = await setup();
        const a = backend.createRenderTarget(8, 8);
        const b = backend.createRenderTarget(8, 8);
        await warm(() => draw(a));
        backend.beginFrame();
        draw(a);
        draw(b);
        draw(a);
        backend.endFrame();
        expect(passes().map(loads)).toEqual([
            ["load/store"],
            ["load/store"],
            ["load/store"],
        ]);
    });

    it("keeps a clear pending past draws into other targets", async () => {
        const { backend, draw, warm, passes } = await setup();
        const a = backend.createRenderTarget(8, 8);
        const b = backend.createRenderTarget(8, 8);
        await warm(() => {
            draw(a);
            draw(b, { read: a });
        });
        backend.beginFrame();
        backend.clear({ target: a, color: true, depth: false });
        backend.clear({ target: b, color: true, depth: false });
        draw(b);
        draw(a);
        backend.endFrame();
        expect(passes().map(loads)).toEqual([["clear/store"], ["clear/store"]]);
    });

    it("encodes a pending clear before a draw that samples the target", async () => {
        const { backend, draw, warm, passes } = await setup();
        const a = backend.createRenderTarget(8, 8);
        const b = backend.createRenderTarget(8, 8);
        await warm(() => draw(b, { read: a }));
        backend.beginFrame();
        backend.clear({ target: a, color: true, depth: false });
        draw(b, { read: a });
        backend.endFrame();
        const [first, second] = passes();
        expect(first.calls).toEqual([]);
        expect(color(first)?.view).toBe(
            (a as unknown as { renderView: unknown }).renderView,
        );
        expect(loads(first)).toEqual(["clear/store"]);
        expect(loads(second)).toEqual(["load/store"]);
        function color(p: { desc: GPURenderPassDescriptor }) {
            return [...p.desc.colorAttachments][0];
        }
    });

    it("folds color and depth into a depth draw", async () => {
        const { backend, draw, warm, passes } = await setup();
        const rt = backend.createRenderTarget(8, 8, { depth: true });
        await warm(() => draw(rt, { depth: true }));
        backend.beginFrame();
        backend.clear({ target: rt, color: true, depth: true });
        draw(rt, { depth: true });
        draw(rt, { depth: true });
        backend.endFrame();
        expect(passes()).toHaveLength(1);
        expect(loads(passes()[0])).toEqual(["clear/store"]);
        expect(passes()[0].desc.depthStencilAttachment).toMatchObject({
            depthLoadOp: "clear",
            depthClearValue: 1,
            depthStoreOp: "store",
        });
    });

    it("keeps the depth clear pending past a draw without depth", async () => {
        const { backend, draw, warm, passes } = await setup();
        const rt = backend.createRenderTarget(8, 8, { depth: true });
        await warm(() => {
            draw(rt);
            draw(rt, { depth: true });
        });
        backend.beginFrame();
        backend.clear({ target: rt, color: true, depth: true });
        draw(rt);
        backend.endFrame();
        const [drawn, depthOnly] = passes();
        expect(loads(drawn)).toEqual(["clear/store"]);
        expect(drawn.desc.depthStencilAttachment).toBeUndefined();
        expect(loads(depthOnly)).toEqual([]);
        expect(depthOnly.desc.depthStencilAttachment).toMatchObject({
            depthLoadOp: "clear",
        });

        // A depth draw after it still sees the clear.
        backend.beginFrame();
        backend.clear({ target: rt, color: true, depth: true });
        draw(rt);
        draw(rt, { depth: true });
        backend.endFrame();
        const [, withDepth] = passes().slice(2);
        expect(loads(withDepth)).toEqual(["load/store"]);
        expect(withDepth.desc.depthStencilAttachment).toMatchObject({
            depthLoadOp: "clear",
        });
        expect(passes()).toHaveLength(4);
    });

    it("folds the clears of several targets into one draw to all of them", async () => {
        const { backend, draw, warm, passes } = await setup();
        const a = backend.createRenderTarget(8, 8);
        const b = backend.createRenderTarget(8, 8);
        const group = backend.createTargetGroup([a, b], null);
        await warm(() => draw(group, { mrt: true }));
        backend.beginFrame();
        backend.clear({ target: a, color: true, depth: false });
        backend.clear({ target: b, color: true, depth: false });
        draw(group, { mrt: true });
        backend.endFrame();
        expect(passes().map(loads)).toEqual([["clear/store", "clear/store"]]);
    });

    it("ends the open pass at a clear of its target", async () => {
        const { backend, draw, warm, passes } = await setup();
        const rt = backend.createRenderTarget(8, 8);
        await warm(() => draw(rt));
        backend.beginFrame();
        draw(rt);
        backend.clear({ target: rt, color: true, depth: false });
        draw(rt);
        backend.endFrame();
        expect(passes().map(loads)).toEqual([["load/store"], ["clear/store"]]);
    });

    it("joins a partial clear to the open pass and resets the scissor after it", async () => {
        const { backend, draw, warm, passes } = await setup();
        const rt = backend.createRenderTarget(8, 8);
        const scissor = { x: 2, y: 2, w: 4, h: 4 };
        await warm(() => {
            draw(rt);
            backend.clear({ target: rt, color: true, depth: false, scissor });
        });
        backend.beginFrame();
        draw(rt);
        backend.clear({ target: rt, color: true, depth: false, scissor });
        draw(rt);
        backend.endFrame();
        expect(passes()).toHaveLength(1);
        expect(
            passes()[0].calls.filter((c) => c.startsWith("setScissorRect")),
        ).toEqual(["setScissorRect(2,2,4,4)", "setScissorRect(0,0,8,8)"]);
    });

    it("ends the pass and encodes the clear before a readback", async () => {
        const { backend, draw, warm, ops } = await setup();
        const rt = backend.createRenderTarget(8, 8);
        await warm(() => draw(rt));
        backend.beginFrame();
        draw(rt);
        backend.readPixels(rt, () => {});
        draw(rt);
        backend.clear({ target: rt, color: true, depth: false });
        backend.readPixels(rt, () => {});
        backend.endFrame();
        expect(
            ops().map((o) => (o.kind === "pass" ? loads(o)[0] : "copy")),
        ).toEqual(["load/store", "copy", "load/store", "clear/store", "copy"]);
    });

    it("ends the pass before mipmaps are made from it", async () => {
        const { backend, draw, warm, passes } = await setup();
        const rt = backend.createRenderTarget(4, 4, { mipmap: true });
        await warm(() => {
            draw(rt);
            rt.generateMipmaps();
        });
        backend.beginFrame();
        backend.clear({ target: rt, color: true, depth: false });
        draw(rt);
        expect(rt.generateMipmaps()).toBe(true);
        draw(rt);
        backend.endFrame();
        // The draw, two mip levels, then a new pass that loads level 0.
        expect(passes().map(loads)).toEqual([
            ["clear/store"],
            ["clear/store"],
            ["clear/store"],
            ["load/store"],
        ]);
        expect(passes().every((p) => p.ended)).toBe(true);
    });

    it("gives a clear taken by a dropped batch back to the frame", async () => {
        const { backend, device, draw, warm, passes } = await setup();
        await warm(() => draw(null));
        backend.beginFrame();
        backend.clear({ target: null, color: true, depth: false });
        backend.beginBatch();
        draw(null);
        backend.endBatch(false);
        backend.endFrame();
        // The dropped batch is never submitted; the clear goes out on its own.
        const submitted = device.queue.submit.mock.calls[0][0] as {
            encoder: { ops: Op[] };
        }[];
        const sent = submitted.flatMap((b) => b.encoder.ops);
        expect(sent).toHaveLength(1);
        expect(sent[0].kind === "pass" && loads(sent[0])).toEqual([
            "clear/store",
        ]);
        expect(passes()).toHaveLength(2);
    });

    it("drops a clear made in a dropped batch, and keeps one from a committed batch", async () => {
        const { backend, device, warm, draw } = await setup();
        const rt = backend.createRenderTarget(8, 8);
        await warm(() => draw(rt));
        const sentOps = (call: number) =>
            (
                device.queue.submit.mock.calls[call][0] as {
                    encoder: { ops: Op[] };
                }[]
            ).flatMap((b) => b.encoder.ops);

        backend.beginFrame();
        backend.beginBatch();
        backend.clear({ target: rt, color: true, depth: false });
        backend.endBatch(false);
        draw(rt);
        backend.endFrame();
        expect(sentOps(0).map((o) => o.kind === "pass" && loads(o))).toEqual([
            ["load/store"],
        ]);

        backend.beginFrame();
        backend.beginBatch();
        backend.clear({ target: rt, color: true, depth: false });
        backend.endBatch(true);
        draw(rt);
        backend.endFrame();
        expect(sentOps(1).map((o) => o.kind === "pass" && loads(o))).toEqual([
            ["clear/store"],
        ]);
    });

    it("forgets the clear of a disposed target", async () => {
        const { backend, passes } = await setup();
        const rt = backend.createRenderTarget(8, 8);
        backend.beginFrame();
        backend.clear({ target: rt, color: true, depth: false });
        rt.dispose();
        backend.endFrame();
        expect(passes()).toHaveLength(0);
    });
});

describe("WebGPUBackend multisampled passes", () => {
    async function msaaSetup() {
        const s = await setup();
        const rt = s.backend.createRenderTarget(8, 8, { samples: 4 });
        await s.warm(() => s.draw(rt));
        // Build the restore pipeline the target asked for.
        await s.device.build();
        const frame = (clear: boolean, draws = 1) => {
            s.backend.beginFrame();
            if (clear) {
                s.backend.clear({ target: rt, color: true, depth: false });
            }
            for (let i = 0; i < draws; i++) {
                s.draw(rt);
            }
            s.backend.endFrame();
        };
        return { ...s, rt, frame };
    }

    it("resolves the clear and the draws in one pass", async () => {
        const { passes, color, frame } = await msaaSetup();
        frame(true, 2);
        expect(passes()).toHaveLength(1);
        expect(color(passes()[0])?.resolveTarget).toBeDefined();
        expect(color(passes()[0])?.view).toMatchObject({
            desc: { sampleCount: 4 },
        });
    });

    it("drops the samples once no pass has loaded them for a few frames", async () => {
        const { passes, frame } = await msaaSetup();
        for (let i = 0; i < 5; i++) {
            frame(true);
        }
        expect(passes().map((p) => loads(p)[0])).toEqual([
            "clear/store",
            "clear/store",
            "clear/store",
            "clear/discard",
            "clear/discard",
        ]);
    });

    it("keeps the samples of a target drawn over across frames", async () => {
        const { passes, frame } = await msaaSetup();
        for (let i = 0; i < 5; i++) {
            frame(false);
        }
        expect(passes().every((p) => loads(p)[0] === "load/store")).toBe(true);
    });

    it("writes dropped samples back from the resolved texture before a pass loads them", async () => {
        const { passes, color, frame, rt } = await msaaSetup();
        for (let i = 0; i < 4; i++) {
            frame(true);
        }
        expect(loads(passes().at(-1) ?? passes()[0])).toEqual([
            "clear/discard",
        ]);
        const before = passes().length;
        frame(false);
        const [restore, drawn] = passes().slice(before);
        const renderView = (rt as unknown as { renderView: unknown })
            .renderView;
        expect(loads(restore)).toEqual(["clear/store"]);
        expect(color(restore)?.resolveTarget).toBeUndefined();
        expect(restore.calls).toContain("draw(3)");
        expect(color(drawn)?.resolveTarget).toBe(renderView);
        expect(loads(drawn)).toEqual(["load/store"]);
        // The target now keeps its samples.
        frame(true);
        expect(loads(passes().at(-1) ?? drawn)).toEqual(["clear/store"]);
    });

    it("keeps the samples between two passes into the target in one frame", async () => {
        const { backend, draw, passes, rt, warm } = await msaaSetup();
        const other = backend.createRenderTarget(8, 8);
        await warm(() => draw(other));
        for (let i = 0; i < 5; i++) {
            backend.beginFrame();
            backend.clear({ target: rt, color: true, depth: false });
            draw(rt);
            draw(other);
            draw(rt);
            backend.endFrame();
        }
        const multisampled = (p: { desc: GPURenderPassDescriptor }) =>
            (
                [...p.desc.colorAttachments][0]?.view as unknown as
                    | { desc: GPUTextureDescriptor }
                    | undefined
            )?.desc.sampleCount === 4;
        const ofRt = passes().filter(multisampled);
        expect(ofRt).toHaveLength(10);
        expect(ofRt.every((p) => loads(p)[0].endsWith("/store"))).toBe(true);
    });

    it("drops the samples again when a batch that wrote them back is dropped", async () => {
        const { backend, draw, passes, frame, rt } = await msaaSetup();
        for (let i = 0; i < 4; i++) {
            frame(true);
        }
        const before = passes().length;
        backend.beginFrame();
        backend.beginBatch();
        draw(rt);
        backend.endBatch(false);
        backend.endFrame();
        frame(false);
        // Both frames write the samples back: the first one never reached the GPU.
        expect(
            passes()
                .slice(before)
                .map((p) => loads(p)[0]),
        ).toEqual(["clear/store", "load/store", "clear/store", "load/store"]);
    });
});
