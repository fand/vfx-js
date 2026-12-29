import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EffectGeometry } from "../types.js";
import { WebGPUBackend } from "./backend.js";

/*
 * Pipeline keys, custom vertex stages, geometry, depth, MSAA, mipmaps,
 * data textures and readback on the WebGPU backend, against a fake device.
 */

const FRAG = `
struct Uniforms { time: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@group(0) @binding(3) var data: texture_2d<f32>;
@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0); }
`;

const VERT = `${FRAG}
@vertex fn vs(@location(0) position: vec3f, @location(1) offset: vec2f) -> @builtin(position) vec4f {
    return vec4f(position.xy + offset, position.z, 1.0);
}
`;

const GEOMETRY: EffectGeometry = {
    attributes: {
        position: { data: new Float32Array(9), itemSize: 3 },
        offset: { data: new Float32Array(2), itemSize: 2, perInstance: true },
    },
    instanceCount: 1,
};

function makeFakeDevice(name = "device") {
    let loseDevice!: (info: { reason: string; message: string }) => void;
    const pass = {
        setPipeline: vi.fn(),
        setBindGroup: vi.fn(),
        setViewport: vi.fn(),
        setScissorRect: vi.fn(),
        setVertexBuffer: vi.fn(),
        setIndexBuffer: vi.fn(),
        draw: vi.fn(),
        drawIndexed: vi.fn(),
        end: vi.fn(),
    };
    type FakeEncoder = {
        passes: GPURenderPassDescriptor[];
        copies: unknown[];
    };
    const encoders: FakeEncoder[] = [];
    function makeEncoder() {
        const encoder = {
            passes: [] as GPURenderPassDescriptor[],
            copies: [] as unknown[],
            beginRenderPass: vi.fn((desc: GPURenderPassDescriptor) => {
                encoder.passes.push(desc);
                return pass;
            }),
            copyTextureToBuffer: vi.fn((...args: unknown[]) => {
                encoder.copies.push(args);
            }),
            finish: vi.fn(() => ({})),
        };
        encoders.push(encoder);
        return encoder;
    }
    const buffers: {
        desc: GPUBufferDescriptor;
        mapAsync: ReturnType<typeof vi.fn>;
    }[] = [];
    const textures: GPUTextureDescriptor[] = [];
    let built: (() => void)[] = [];
    const device = {
        name,
        features: new Set(["float32-filterable", "float32-blendable"]),
        limits: { maxTextureDimension2D: 8192, maxColorAttachments: 8 },
        lost: new Promise<{ reason: string; message: string }>((r) => {
            loseDevice = r;
        }),
        lose: () => loseDevice({ reason: "unknown", message: "" }),
        pass,
        encoders,
        buffers,
        textures,
        createTexture: vi.fn((desc: GPUTextureDescriptor) => {
            textures.push(desc);
            return {
                desc,
                mipLevelCount: desc.mipLevelCount ?? 1,
                createView: vi.fn((v?: GPUTextureViewDescriptor) => ({
                    desc,
                    v,
                })),
                destroy: vi.fn(),
            };
        }),
        createShaderModule: vi.fn((d: { code: string }) => ({
            code: d.code,
            getCompilationInfo: async () => ({ messages: [] }),
        })),
        createBindGroupLayout: vi.fn((d: GPUBindGroupLayoutDescriptor) => d),
        createPipelineLayout: vi.fn(() => ({})),
        // Pipelines build when the test calls `build()`.
        createRenderPipelineAsync: vi.fn(
            (desc: GPURenderPipelineDescriptor) =>
                new Promise((resolve) => {
                    built.push(() =>
                        resolve({ desc, getBindGroupLayout: () => ({}) }),
                    );
                }),
        ),
        build: async () => {
            const pending = built;
            built = [];
            for (const b of pending) {
                b();
            }
            await Promise.resolve();
            await Promise.resolve();
        },
        createCommandEncoder: vi.fn(makeEncoder),
        createBindGroup: vi.fn(() => ({})),
        createSampler: vi.fn((d: GPUSamplerDescriptor) => d),
        createBuffer: vi.fn((desc: GPUBufferDescriptor) => {
            const buffer = {
                desc,
                mapAsync: vi.fn(() => new Promise(() => {})),
                getMappedRange: vi.fn(),
                unmap: vi.fn(),
                destroy: vi.fn(),
            };
            buffers.push(buffer);
            return buffer;
        }),
        destroy: vi.fn(),
        queue: {
            submit: vi.fn(),
            writeBuffer: vi.fn(),
            writeTexture: vi.fn(),
            copyExternalImageToTexture: vi.fn(),
        },
    };
    return device;
}

type FakeDevice = ReturnType<typeof makeFakeDevice>;

function makeBackend(device: FakeDevice = makeFakeDevice()) {
    const context = {
        configure: vi.fn(),
        unconfigure: vi.fn(),
        getCurrentTexture: vi.fn(() => ({
            width: 16,
            height: 16,
            createView: () => ({ canvas: true }),
        })),
    };
    const backend = new WebGPUBackend(
        { width: 16, height: 16 } as HTMLCanvasElement,
        context as unknown as GPUCanvasContext,
        {
            adapter: {},
            device,
            vertexModule: { library: true },
            vertexLayout: {},
            canvasFormat: "bgra8unorm",
        } as never,
    );
    return { backend, device };
}

function descriptors(device: FakeDevice): GPURenderPipelineDescriptor[] {
    return device.createRenderPipelineAsync.mock.calls.map(
        (c) => c[0] as GPURenderPipelineDescriptor,
    );
}

describe("WebGPUBackend pipeline identity", () => {
    it("keys on samples, depth, cull, topology and vertex layout", () => {
        const { backend, device } = makeBackend();
        const program = backend.createProgram({ language: "wgsl", frag: VERT });
        const depth = {
            depthTest: true,
            depthWrite: true,
            depthFunc: "lequal" as const,
            cull: "back" as const,
        };
        const base = { geometry: GEOMETRY };
        backend.prepare(program, "none", ["rgba8"], base);
        backend.prepare(program, "none", ["rgba8"], base);
        backend.prepare(program, "none", ["rgba8"], { ...base, samples: 4 });
        backend.prepare(program, "none", ["rgba8"], {
            ...base,
            drawState: depth,
            depth: true,
        });
        // Depth state without a depth buffer only keeps the cull.
        backend.prepare(program, "none", ["rgba8"], {
            ...base,
            drawState: depth,
            depth: false,
        });
        backend.prepare(program, "none", ["rgba8"], {
            geometry: { ...GEOMETRY, mode: "points" },
        });
        backend.prepare(program, "none", ["rgba8", "rgba16f"], base);
        const d = descriptors(device);
        expect(d).toHaveLength(6);
        expect(d[0]).toMatchObject({
            vertex: { entryPoint: "vfx_vertex_main" },
            primitive: { topology: "triangle-list", cullMode: "none" },
            multisample: { count: 1 },
            depthStencil: undefined,
        });
        expect(d[0].vertex.buffers).toEqual([
            {
                arrayStride: 12,
                stepMode: "vertex",
                attributes: [
                    { shaderLocation: 0, offset: 0, format: "float32x3" },
                ],
            },
            {
                arrayStride: 8,
                stepMode: "instance",
                attributes: [
                    { shaderLocation: 1, offset: 0, format: "float32x2" },
                ],
            },
        ]);
        expect(d[1].multisample?.count).toBe(4);
        expect(d[2]).toMatchObject({
            depthStencil: {
                format: "depth24plus",
                depthWriteEnabled: true,
                depthCompare: "less-equal",
            },
            primitive: { cullMode: "back" },
        });
        expect(d[3]).toMatchObject({
            depthStencil: undefined,
            primitive: { cullMode: "back" },
        });
        expect(d[4].primitive?.topology).toBe("point-list");
        expect(d[5].fragment?.targets.map((t) => t?.format)).toEqual([
            "rgba8unorm",
            "rgba16float",
        ]);
    });

    it("writes depth without a test as compare always", () => {
        const { backend, device } = makeBackend();
        const program = backend.createProgram({ language: "wgsl", frag: VERT });
        backend.prepare(program, "none", ["rgba8"], {
            geometry: GEOMETRY,
            depth: true,
            drawState: {
                depthTest: false,
                depthWrite: true,
                depthFunc: "less",
                cull: "none",
            },
        });
        expect(descriptors(device)[0].depthStencil).toMatchObject({
            depthWriteEnabled: true,
            depthCompare: "always",
        });
    });

    it("pairs a @vertex with geometry, both ways", () => {
        const { backend } = makeBackend();
        const own = backend.createProgram({ language: "wgsl", frag: VERT });
        const library = backend.createProgram({ language: "wgsl", frag: FRAG });
        expect(() => backend.prepare(own, "none", ["rgba8"])).toThrow(
            /needs custom `geometry`/,
        );
        expect(() =>
            backend.prepare(library, "none", ["rgba8"], { geometry: GEOMETRY }),
        ).toThrow(/needs a @vertex/);
    });
});

describe("WebGPUBackend shader modules", () => {
    it("wraps a @vertex and shows group 0 to both stages", () => {
        const { backend, device } = makeBackend();
        backend.createProgram({ language: "wgsl", frag: VERT });
        const code = device.createShaderModule.mock.calls.at(-1)?.[0].code;
        expect(code).toContain("fn vfx_vertex_main(");
        const layout = device.createBindGroupLayout.mock.calls.at(-1)?.[0];
        expect(
            [...(layout?.entries ?? [])].map((e) => [e.binding, e.visibility]),
        ).toEqual([
            [0, 3],
            [1, 3],
            [3, 3],
            [2, 3],
        ]);
    });

    it("binds textures without a sampler as unfilterable, for textureLoad", () => {
        const { backend, device } = makeBackend();
        backend.createProgram({ language: "wgsl", frag: FRAG });
        const layout = device.createBindGroupLayout.mock.calls.at(-1)?.[0];
        const sampleType = (binding: number) =>
            [...(layout?.entries ?? [])].find((e) => e.binding === binding)
                ?.texture?.sampleType;
        expect(sampleType(1)).toBe("float");
        expect(sampleType(3)).toBe("unfilterable-float");
    });
});

describe("WebGPUBackend draws", () => {
    function drawSetup(opts: { samples?: 1 | 4; depth?: boolean } = {}) {
        const { backend, device } = makeBackend();
        const program = backend.createProgram({ language: "wgsl", frag: VERT });
        const target = backend.createRenderTarget(8, 8, {
            samples: opts.samples,
            depth: opts.depth,
        });
        const geometry = backend.createGeometry(GEOMETRY, program);
        const drawState = opts.depth
            ? {
                  depthTest: true,
                  depthWrite: true,
                  depthFunc: "lequal" as const,
                  cull: "none" as const,
              }
            : null;
        const draw = () =>
            backend.draw({
                program,
                uniforms: {},
                target,
                viewport: { x: 0, y: 0, w: 8, h: 8 },
                blend: "none",
                drawState,
                geometry,
            });
        return { backend, device, target, draw };
    }

    it("skips until the pipeline is built, then draws instanced geometry", async () => {
        const { backend, device, draw } = drawSetup();
        backend.beginFrame();
        expect(draw()).toBe(false);
        await device.build();
        expect(draw()).toBe(true);
        backend.endFrame();
        expect(device.pass.setVertexBuffer).toHaveBeenCalledTimes(2);
        expect(device.pass.draw).toHaveBeenCalledWith(3, 1, 0);
    });

    it("draws into the multisampled view and resolves into the texture", async () => {
        const { backend, device, draw } = drawSetup({
            samples: 4,
            depth: true,
        });
        backend.beginFrame();
        draw();
        await device.build();
        draw();
        backend.endFrame();
        const desc = device.encoders.flatMap((e) => e.passes).at(-1);
        const color = [...(desc?.colorAttachments ?? [])][0];
        expect(color?.view).toMatchObject({ desc: { sampleCount: 4 } });
        expect(color?.resolveTarget).toBeDefined();
        expect(desc?.depthStencilAttachment?.view).toMatchObject({
            desc: { sampleCount: 4, format: "depth24plus" },
        });
    });

    it("resolves multisampled depth only after a draw wrote it", async () => {
        const { backend, device, target, draw } = drawSetup({
            samples: 4,
            depth: true,
        });
        backend.beginFrame();
        draw();
        target.resolveDepth();
        await device.build();
        expect(target.resolveDepth()).toBe(true);
        const passes = () => device.encoders.flatMap((e) => e.passes).length;
        const before = passes();
        expect(draw()).toBe(true);
        expect(target.resolveDepth()).toBe(true);
        expect(passes()).toBe(before + 2);
        expect(target.resolveDepth()).toBe(true);
        expect(passes()).toBe(before + 2);
        backend.endFrame();
    });

    it("clears color and depth in one pass", () => {
        const { backend, device, target } = drawSetup({ depth: true });
        backend.beginFrame();
        backend.clear({ target, color: true, depth: true });
        backend.endFrame();
        const desc = device.encoders[0].passes[0];
        expect([...desc.colorAttachments][0]?.loadOp).toBe("clear");
        expect(desc.depthStencilAttachment).toMatchObject({
            depthLoadOp: "clear",
            depthClearValue: 1,
        });
    });
});

describe("WebGPUBackend samples", () => {
    it("gives float: true with 4 samples 16-bit float, and 32-bit targets 1 sample", () => {
        const { backend } = makeBackend();
        expect(backend.floatFormat(1)).toBe("rgba32f");
        expect(backend.floatFormat(4)).toBe("rgba16f");
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const rt = backend.createRenderTarget(4, 4, {
            format: "rgba32f",
            samples: 4,
        });
        expect(rt.samples).toBe(1);
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });
});

describe("WebGPUBackend mipmaps", () => {
    it("allocates a mip chain and blits it once the pipeline is built", async () => {
        const { backend, device } = makeBackend();
        const target = backend.createRenderTarget(16, 4, { mipmap: true });
        expect(device.textures.at(-1)?.mipLevelCount).toBe(5);
        backend.beginFrame();
        expect(target.generateMipmaps()).toBe(false);
        await device.build();
        expect(target.generateMipmaps()).toBe(true);
        backend.endFrame();
        expect(device.pass.draw).toHaveBeenCalledTimes(4);
    });
});

describe("WebGPUBackend data textures", () => {
    it("uploads rows top-down, rgba16f as halves", () => {
        const { backend, device } = makeBackend();
        backend.createDataTexture(
            {
                data: new Float32Array([1, 0, 0, 1, 0, 1, 0, 1]),
                width: 1,
                height: 2,
                format: "rgba16f",
            },
            "linear",
        );
        expect(device.textures.at(-1)).toMatchObject({
            size: [1, 2],
            format: "rgba16float",
        });
        const [, data, layout, size] =
            device.queue.writeTexture.mock.calls.at(-1) ?? [];
        expect(new Uint16Array(data as ArrayBuffer)[0]).toBe(0x3c00);
        expect(layout).toMatchObject({ bytesPerRow: 8, rowsPerImage: 2 });
        expect(size).toEqual([1, 2]);
    });

    it("allocates and writes the given mip levels", () => {
        const { backend, device } = makeBackend();
        backend.createDataTexture(
            {
                data: new Uint8Array(16),
                width: 4,
                height: 1,
                format: "rgba8",
                levels: [new Uint8Array(8), new Uint8Array(4)],
            },
            "linear",
        );
        expect(device.textures.at(-1)?.mipLevelCount).toBe(3);
        const writes = device.queue.writeTexture.mock.calls.map((c) => [
            (c[0] as { mipLevel: number }).mipLevel,
            c[3],
        ]);
        expect(writes).toEqual([
            [0, [4, 1]],
            [1, [2, 1]],
            [2, [1, 1]],
        ]);
    });

    it("throws on linear rgba32f without float32-filterable", () => {
        const device = makeFakeDevice();
        device.features = new Set();
        const { backend } = makeBackend(device);
        const desc = {
            data: new Float32Array(4),
            width: 1,
            height: 1,
            format: "rgba32f" as const,
        };
        expect(() => backend.createDataTexture(desc, "linear")).toThrow(
            /float32-filterable/,
        );
        expect(() => backend.createDataTexture(desc, "nearest")).not.toThrow();
    });
});

describe("WebGPUBackend readPixels", () => {
    it("copies in the frame and maps after submit", () => {
        const { backend, device } = makeBackend();
        const target = backend.createRenderTarget(3, 2, { format: "rgba16f" });
        backend.beginFrame();
        const read = backend.readPixels(target, () => {});
        const buffer = device.buffers.at(-1);
        expect(buffer?.desc.size).toBe(256 * 2);
        expect(buffer?.mapAsync).not.toHaveBeenCalled();
        backend.endFrame();
        expect(device.queue.submit).toHaveBeenCalledTimes(1);
        expect(buffer?.mapAsync).toHaveBeenCalledTimes(1);
        expect(read.settled).toBe(false);
    });

    it("keeps the copy of a dropped batch", () => {
        const { backend, device } = makeBackend();
        const target = backend.createRenderTarget(2, 2);
        backend.beginFrame();
        backend.beginBatch();
        backend.readPixels(target, () => {});
        backend.endBatch(false);
        backend.endFrame();
        const copies = device.encoders.flatMap((e) => e.copies);
        expect(copies).toHaveLength(2);
        expect(device.queue.submit).toHaveBeenCalledTimes(1);
        expect(device.buffers.at(-1)?.mapAsync).toHaveBeenCalledTimes(1);
    });

    it("submits at once outside a frame", () => {
        const { backend, device } = makeBackend();
        const target = backend.createRenderTarget(2, 2);
        backend.readPixels(target, () => {});
        expect(device.queue.submit).toHaveBeenCalledTimes(1);
        expect(device.buffers.at(-1)?.mapAsync).toHaveBeenCalledTimes(1);
    });
});

describe("WebGPUBackend device loss with every resource kind", () => {
    let next: FakeDevice[];

    beforeEach(() => {
        next = [];
        vi.stubGlobal("navigator", {
            gpu: {
                requestAdapter: async () => {
                    const device = next.shift();
                    return device
                        ? {
                              features: new Set(),
                              requestDevice: async () => device,
                          }
                        : null;
                },
                getPreferredCanvasFormat: () => "bgra8unorm",
            },
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("re-uploads data, rebuilds depth, MSAA and mip targets, and geometry", async () => {
        const first = makeFakeDevice("first");
        const second = makeFakeDevice("second");
        next.push(second);
        const { backend } = makeBackend(first);
        const program = backend.createProgram({ language: "wgsl", frag: VERT });
        const data = new Uint8Array([1, 2, 3, 4]);
        backend.createDataTexture(
            { data, width: 1, height: 1, format: "rgba8" },
            "nearest",
        );
        backend.createRenderTarget(8, 8, { depth: true, samples: 4 });
        backend.createRenderTarget(8, 8, { mipmap: true });
        backend.createGeometry(GEOMETRY, program);

        first.lose();
        await new Promise((r) => setTimeout(r, 0));
        expect(backend.isLost).toBe(false);

        const [, uploaded] = second.queue.writeTexture.mock.calls[0] ?? [];
        expect(new Uint8Array(uploaded as ArrayBuffer)).toEqual(data);
        const made = second.textures;
        expect(
            made.some((t) => t.sampleCount === 4 && t.format === "rgba8unorm"),
        ).toBe(true);
        expect(
            made.some((t) => t.sampleCount === 4 && t.format === "depth24plus"),
        ).toBe(true);
        expect(
            made.some((t) => !t.sampleCount && t.format === "depth24plus"),
        ).toBe(true);
        expect(made.some((t) => t.mipLevelCount === 4)).toBe(true);
        // Two vertex buffers, written again.
        expect(second.buffers.filter((b) => b.desc.usage & 0x20)).toHaveLength(
            2,
        );
        expect(second.queue.writeBuffer).toHaveBeenCalledTimes(2);
        // Pipelines build again on the new device.
        backend.prepare(program, "none", ["rgba8"], { geometry: GEOMETRY });
        expect(second.createRenderPipelineAsync).toHaveBeenCalled();
    });

    it("leaves a data texture made with keep: false blank", async () => {
        const first = makeFakeDevice("first");
        const second = makeFakeDevice("second");
        next.push(second);
        const { backend } = makeBackend(first);
        const texture = backend.createDataTexture(
            {
                data: new Float32Array(2 * 2 * 4),
                width: 2,
                height: 2,
                format: "rgba16f",
                wrap: ["repeat", "mirror"],
                keep: false,
            },
            "linear",
        );
        expect(first.queue.writeTexture).toHaveBeenCalledTimes(1);
        expect((texture as unknown as { data: unknown }).data).toBeNull();
        expect([texture.wrapS, texture.wrapT]).toEqual(["repeat", "mirror"]);

        first.lose();
        await new Promise((r) => setTimeout(r, 0));
        expect(backend.isLost).toBe(false);
        expect(second.queue.writeTexture).not.toHaveBeenCalled();
        expect(second.textures.at(-1)?.size).toEqual([1, 1]);
        expect(texture.needsUpdate).toBe(false);
    });
});
