import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Vec2 } from "../vec.js";
import { WebGPUBackend } from "./backend.js";

const WGSL = "@fragment fn main() -> @location(0) vec4f { return vec4f(1.0); }";

function makeDevice(features: string[]) {
    return {
        features: new Set(features),
        limits: { maxTextureDimension2D: 8192, maxColorAttachments: 8 },
        lost: new Promise(() => {}),
        createTexture: vi.fn(() => ({
            createView: () => ({}),
            destroy: vi.fn(),
        })),
        createShaderModule: vi.fn(() => ({})),
        createBindGroupLayout: vi.fn(() => ({})),
        createPipelineLayout: vi.fn(() => ({})),
        createRenderPipelineAsync: vi.fn(() => new Promise(() => {})),
    };
}

function makeBackend(features: string[] = []) {
    const device = makeDevice(features);
    const canvas = { width: 16, height: 16 } as HTMLCanvasElement;
    const backend = new WebGPUBackend(
        canvas,
        {} as GPUCanvasContext,
        {
            adapter: {},
            device,
            vertexModule: {},
            canvasFormat: "bgra8unorm",
        } as never,
    );
    return { backend, device };
}

const FLOAT32 = ["float32-filterable", "float32-blendable"];

describe("WebGPUBackend formats", () => {
    it("floatFormat picks rgba32f only with the float32 features", () => {
        expect(makeBackend(FLOAT32).backend.floatFormat()).toBe("rgba32f");
        expect(makeBackend(["float32-filterable"]).backend.floatFormat()).toBe(
            "rgba16f",
        );
        expect(makeBackend().backend.floatFormat()).toBe("rgba16f");
    });

    it.each([
        ["rgba8", "rgba8unorm"],
        ["r16f", "r16float"],
        ["rg16f", "rg16float"],
        ["rgba16f", "rgba16float"],
        ["rgba32f", "rgba32float"],
        ["rg32f", "rg32float"],
    ] as const)("%s allocates %s", (format, gpuFormat) => {
        const { backend, device } = makeBackend(FLOAT32);
        const rt = backend.createRenderTarget(8, 8, { format });
        expect(rt.format).toBe(format);
        expect(device.createTexture).toHaveBeenLastCalledWith(
            expect.objectContaining({ format: gpuFormat }),
        );
    });

    it("defaults to rgba8", () => {
        const { backend } = makeBackend();
        expect(backend.createRenderTarget(8, 8).format).toBe("rgba8");
    });

    it.each(["rgba32f", "rg32f"] as const)(
        "%s throws without the float32 features",
        (format) => {
            for (const feature of FLOAT32) {
                const { backend } = makeBackend([feature]);
                expect(() =>
                    backend.createRenderTarget(8, 8, { format }),
                ).toThrow("float32-");
            }
        },
    );

    it("prepare builds one pipeline per format list", () => {
        const { backend, device } = makeBackend(FLOAT32);
        const program = backend.createProgram({ language: "wgsl", frag: WGSL });
        backend.prepare(program, "none", ["r16f"]);
        backend.prepare(program, "none", ["r16f"]);
        backend.prepare(program, "none", ["rgba16f"]);
        backend.prepare(program, "none", ["r16f", "rg32f"]);
        const targets = device.createRenderPipelineAsync.mock.calls.map(
            (call) =>
                (
                    call as unknown as [GPURenderPipelineDescriptor]
                )[0].fragment?.targets.map((t) => t?.format),
        );
        expect(targets).toEqual([
            ["r16float"],
            ["rgba16float"],
            ["r16float", "rg32float"],
        ]);
    });
});

describe("WebGPUBackend top-left origin", () => {
    const UNIFORM_WGSL = `
struct Uniforms { offset: vec2f, resolution: vec2f, mouse: vec2f };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@fragment fn main() -> @location(0) vec4f { return vec4f(1.0); }
`;

    function makeFrameBackend() {
        const pass = {
            setPipeline: vi.fn(),
            setBindGroup: vi.fn(),
            setViewport: vi.fn(),
            setScissorRect: vi.fn(),
            draw: vi.fn(),
            end: vi.fn(),
        };
        const encoder = {
            beginRenderPass: vi.fn(() => pass),
            finish: vi.fn(() => ({})),
        };
        const canvasTexture = {
            width: 16,
            height: 16,
            createView: () => ({ canvas: true }),
        };
        const writes: ArrayBuffer[] = [];
        const device = Object.assign(makeDevice([]), {
            createRenderPipelineAsync: vi.fn(() => Promise.resolve({})),
            createCommandEncoder: vi.fn(() => encoder),
            createBindGroup: vi.fn(() => ({})),
            createSampler: vi.fn(() => ({})),
            createBuffer: vi.fn(() => ({})),
            queue: {
                submit: vi.fn(),
                writeBuffer: vi.fn((_b: unknown, _o: number, d: ArrayBuffer) =>
                    writes.push(d),
                ),
                copyExternalImageToTexture: vi.fn(),
            },
        });
        const context = { getCurrentTexture: vi.fn(() => canvasTexture) };
        // Swap in a context that hands out the canvas texture.
        const b = new WebGPUBackend(
            { width: 16, height: 16 } as HTMLCanvasElement,
            context as unknown as GPUCanvasContext,
            {
                adapter: {},
                device,
                vertexModule: {},
                canvasFormat: "bgra8unorm",
            } as never,
        );
        return { backend: b, device, encoder, pass, context, writes };
    }

    it("draws straight to the canvas, taking top-left rects and uniforms as they are", async () => {
        const { backend, device, encoder, pass, context, writes } =
            makeFrameBackend();
        const program = backend.createProgram({
            language: "wgsl",
            frag: UNIFORM_WGSL,
        });
        expect(backend.prepare(program, "normal", ["canvas"])).toBe(false);
        await Promise.resolve();
        expect(backend.prepare(program, "normal", ["canvas"])).toBe(true);
        expect(
            (
                device.createRenderPipelineAsync.mock.calls[0] as unknown as [
                    GPURenderPipelineDescriptor,
                ]
            )[0].fragment?.targets[0]?.format,
        ).toBe("bgra8unorm");

        const src = backend.createTexture({
            width: 4,
            height: 2,
        } as unknown as HTMLCanvasElement);
        backend.beginFrame();
        backend.clear({ target: null, color: true, depth: false });
        backend.draw({
            program,
            uniforms: {
                src: { value: src },
                offset: { value: new Vec2(2, 3) },
                resolution: { value: new Vec2(8, 4) },
                mouse: { value: new Vec2(5, 15) },
            },
            target: null,
            viewport: { x: 2, y: 3, w: 8, h: 4 },
            blend: "normal",
        });
        backend.endFrame();

        // The clear folds into the draw's pass, and there is no present pass.
        expect(encoder.beginRenderPass).toHaveBeenCalledTimes(1);
        expect(encoder.beginRenderPass).toHaveBeenCalledWith(
            expect.objectContaining({
                colorAttachments: [
                    expect.objectContaining({
                        loadOp: "clear",
                        storeOp: "store",
                    }),
                ],
            }),
        );
        expect(context.getCurrentTexture).toHaveBeenCalledTimes(1);
        expect(pass.setViewport).toHaveBeenCalledWith(2, 3, 8, 4, 0, 1);
        expect(Array.from(new Float32Array(writes[0]))).toEqual([
            2, 3, 8, 4, 5, 15, 0, 0,
        ]);
        expect(device.queue.copyExternalImageToTexture).toHaveBeenCalledWith(
            { source: expect.anything() },
            expect.anything(),
            [4, 2],
        );
        expect(device.queue.submit).toHaveBeenCalledTimes(1);
    });

    async function readyFrameBackend() {
        const setup = makeFrameBackend();
        const program = setup.backend.createProgram({
            language: "wgsl",
            frag: WGSL,
        });
        setup.backend.prepare(program, "premultiplied", ["canvas"]);
        await Promise.resolve();
        const draw = (viewport = { x: 0, y: 0, w: 16, h: 16 }) =>
            setup.backend.draw({
                program,
                uniforms: {},
                target: null,
                viewport,
                blend: "premultiplied",
            });
        return { ...setup, program, draw };
    }

    it("draw() returns false until its pipeline is built", () => {
        const { backend } = makeFrameBackend();
        const program = backend.createProgram({ language: "wgsl", frag: WGSL });
        backend.beginFrame();
        expect(
            backend.draw({
                program,
                uniforms: {},
                target: null,
                viewport: { x: 0, y: 0, w: 16, h: 16 },
                blend: "none",
            }),
        ).toBe(false);
        backend.endFrame();
    });

    it("drops a batch, and submits a committed one after the work before it", async () => {
        const { backend, device, encoder, draw } = await readyFrameBackend();
        backend.beginFrame();
        backend.clear({ target: null, color: true, depth: false });
        backend.beginBatch();
        expect(draw()).toBe(true);
        backend.endBatch(false);
        backend.endFrame();
        // Only the clear: the dropped batch is never finished.
        expect(encoder.finish).toHaveBeenCalledTimes(1);
        expect(device.queue.submit.mock.calls[0][0]).toHaveLength(1);

        backend.beginFrame();
        backend.clear({ target: null, color: true, depth: false });
        backend.beginBatch();
        draw();
        backend.endBatch(true);
        draw();
        backend.endFrame();
        // The batch, with the clear folded in, then the draw after it.
        expect(device.queue.submit.mock.calls[1][0]).toHaveLength(2);
    });

    it("clips a viewport to the target and stretches the quad to match", async () => {
        const { backend, pass, writes, draw } = await readyFrameBackend();
        backend.beginFrame();
        draw({ x: 0, y: 0, w: 16, h: 16 });
        draw({ x: -8, y: 4, w: 16, h: 16 });
        backend.endFrame();
        expect(pass.setViewport).toHaveBeenNthCalledWith(1, 0, 0, 16, 16, 0, 1);
        expect(pass.setViewport).toHaveBeenNthCalledWith(2, 0, 4, 8, 12, 0, 1);
        // Identity rects, then the quad transform.
        expect(Array.from(new Float32Array(writes[0]))).toEqual([
            0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0, 0,
        ]);
        // The left half is cut off: 2x wide, centred on the clip's left edge.
        // 16 px tall over 12 px, its centre 2 px below the clip's centre.
        expect(Array.from(new Float32Array(writes[1])).slice(8)).toEqual(
            [2, 16 / 12, -1, -1 / 3].map(Math.fround),
        );
    });

    it("clears part of a target with a draw, once its pipeline is built", async () => {
        const { backend, pass } = makeFrameBackend();
        const scissor = { x: 2, y: 2, w: 4, h: 4 };
        backend.beginFrame();
        expect(
            backend.clear({ target: null, color: true, depth: false, scissor }),
        ).toBe(false);
        backend.endFrame();
        await Promise.resolve();
        backend.beginFrame();
        expect(
            backend.clear({ target: null, color: true, depth: false, scissor }),
        ).toBe(true);
        backend.endFrame();
        expect(pass.setScissorRect).toHaveBeenCalledWith(2, 2, 4, 4);
        expect(pass.draw).toHaveBeenCalledWith(6);
    });
});

describe("WebGPUBackend device loss", () => {
    const LOSS_WGSL = `
struct Uniforms { time: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@fragment fn main() -> @location(0) vec4f { return vec4f(1.0); }
`;

    type FakeDevice = ReturnType<typeof makeLossDevice>;

    function makeLossDevice(name: string) {
        let loseDevice!: (info: { reason: string; message: string }) => void;
        const pass = {
            setPipeline: vi.fn(),
            setBindGroup: vi.fn(),
            setViewport: vi.fn(),
            draw: vi.fn(),
            end: vi.fn(),
        };
        const encoder = {
            beginRenderPass: vi.fn(() => pass),
            finish: vi.fn(() => ({})),
        };
        const device = {
            name,
            features: new Set<string>(),
            limits: { maxTextureDimension2D: 8192, maxColorAttachments: 8 },
            lost: new Promise<{ reason: string; message: string }>((r) => {
                loseDevice = r;
            }),
            lose: (reason = "unknown") => loseDevice({ reason, message: "" }),
            pass,
            createTexture: vi.fn(() => ({
                createView: () => ({}),
                destroy: vi.fn(),
            })),
            createShaderModule: vi.fn(() => ({})),
            createBindGroupLayout: vi.fn(() => ({})),
            createPipelineLayout: vi.fn(() => ({})),
            createRenderPipelineAsync: vi.fn(() =>
                Promise.resolve({ device: name }),
            ),
            createCommandEncoder: vi.fn(() => encoder),
            createBindGroup: vi.fn(() => ({})),
            createSampler: vi.fn(() => ({})),
            createBuffer: vi.fn(() => ({})),
            destroy: vi.fn(),
            queue: {
                submit: vi.fn(),
                writeBuffer: vi.fn(),
                copyExternalImageToTexture: vi.fn(),
            },
        };
        return device;
    }

    /** Devices handed out by the next `requestAdapter().requestDevice()` calls. */
    let nextDevices: (FakeDevice | null)[];
    let requestAdapter: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        nextDevices = [];
        requestAdapter = vi.fn(async () => {
            const device = nextDevices.shift();
            if (!device) {
                return null;
            }
            return {
                features: new Set(),
                requestDevice: async () => device,
            };
        });
        vi.stubGlobal("navigator", {
            gpu: {
                requestAdapter,
                getPreferredCanvasFormat: () => "bgra8unorm",
            },
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    function makeLossBackend(device: FakeDevice) {
        const context = {
            configure: vi.fn(),
            unconfigure: vi.fn(),
            getCurrentTexture: vi.fn(() => ({
                width: 16,
                height: 16,
                createView: () => ({}),
            })),
        };
        const backend = new WebGPUBackend(
            { width: 16, height: 16 } as HTMLCanvasElement,
            context as unknown as GPUCanvasContext,
            {
                adapter: {},
                device,
                vertexModule: {},
                canvasFormat: "bgra8unorm",
            } as never,
        );
        const lost = vi.fn();
        const restored = vi.fn();
        backend.onLost(lost);
        backend.onRestored(restored);
        return { backend, lost, restored };
    }

    const flush = () => new Promise((r) => setTimeout(r, 0));

    function drawFrame(
        backend: WebGPUBackend,
        program: ReturnType<WebGPUBackend["createProgram"]>,
        src: ReturnType<WebGPUBackend["createTexture"]>,
    ) {
        backend.beginFrame();
        backend.draw({
            program,
            uniforms: { src: { value: src }, time: { value: 1 } },
            target: null,
            viewport: { x: 0, y: 0, w: 16, h: 16 },
            blend: "normal",
        });
        backend.endFrame();
    }

    it("rebuilds every resource on a new device and draws again", async () => {
        const first = makeLossDevice("first");
        const second = makeLossDevice("second");
        nextDevices.push(second);
        const { backend, lost, restored } = makeLossBackend(first);
        const program = backend.createProgram({
            language: "wgsl",
            frag: LOSS_WGSL,
        });
        const src = backend.createTexture({
            width: 4,
            height: 2,
        } as unknown as HTMLCanvasElement);
        const rt = backend.createRenderTarget(8, 8);
        backend.prepare(program, "normal", ["canvas"]);
        await flush();
        expect(backend.prepare(program, "normal", ["canvas"])).toBe(true);
        drawFrame(backend, program, src);
        expect(first.pass.draw).toHaveBeenCalledTimes(1);

        first.lose();
        await Promise.resolve();
        expect(lost).toHaveBeenCalledTimes(1);
        expect(backend.isLost).toBe(true);
        // No pipeline on a lost device, and no build either.
        expect(backend.prepare(program, "normal", ["canvas"])).toBe(false);
        drawFrame(backend, program, src);
        expect(first.pass.draw).toHaveBeenCalledTimes(1);

        await flush();
        expect(requestAdapter).toHaveBeenCalledTimes(1);
        expect(restored).toHaveBeenCalledTimes(1);
        expect(backend.isLost).toBe(false);
        // Textures (empty, src) and the target are allocated again.
        expect(second.createTexture).toHaveBeenCalledTimes(3);
        expect(second.createShaderModule).toHaveBeenCalledTimes(2);
        expect(src.needsUpdate).toBe(true);
        expect(rt.texture).toBeDefined();

        expect(backend.prepare(program, "normal", ["canvas"])).toBe(false);
        await flush();
        expect(backend.prepare(program, "normal", ["canvas"])).toBe(true);
        expect(second.createRenderPipelineAsync).toHaveBeenCalledTimes(1);

        drawFrame(backend, program, src);
        expect(second.pass.draw).toHaveBeenCalledTimes(1);
        // The source is uploaded again, and the sampler and uniform buffer are new.
        expect(second.queue.copyExternalImageToTexture).toHaveBeenCalled();
        expect(second.createSampler).toHaveBeenCalledTimes(1);
        // One for the shader's uniforms, one for the vertex stage.
        expect(second.createBuffer).toHaveBeenCalledTimes(2);
        expect(second.queue.submit).toHaveBeenCalledTimes(1);
    });

    it("does not restore after its own dispose()", async () => {
        const device = makeLossDevice("only");
        const { backend, lost } = makeLossBackend(device);
        backend.dispose();
        expect(device.destroy).toHaveBeenCalled();
        device.lose("destroyed");
        await flush();
        expect(lost).not.toHaveBeenCalled();
        expect(requestAdapter).not.toHaveBeenCalled();
    });

    it("treats a destroy() it did not make as a loss", async () => {
        const first = makeLossDevice("first");
        nextDevices.push(makeLossDevice("second"));
        const { backend, lost, restored } = makeLossBackend(first);
        first.lose("destroyed");
        await flush();
        expect(lost).toHaveBeenCalledTimes(1);
        expect(restored).toHaveBeenCalledTimes(1);
        expect(backend.isLost).toBe(false);
    });

    it("restores a device lost before the backend was made", async () => {
        const first = makeLossDevice("first");
        first.lose();
        nextDevices.push(makeLossDevice("second"));
        const { restored } = makeLossBackend(first);
        await flush();
        expect(restored).toHaveBeenCalledTimes(1);
    });

    it("restores again when the new device is lost while restoring", async () => {
        const first = makeLossDevice("first");
        const second = makeLossDevice("second");
        const third = makeLossDevice("third");
        second.lose();
        nextDevices.push(second, third);
        const { backend, lost, restored } = makeLossBackend(first);
        first.lose();
        await flush();
        await flush();
        expect(requestAdapter).toHaveBeenCalledTimes(2);
        expect(lost).toHaveBeenCalledTimes(2);
        expect(restored).toHaveBeenCalledTimes(2);
        expect(backend.isLost).toBe(false);
        const program = backend.createProgram({
            language: "wgsl",
            frag: LOSS_WGSL,
        });
        backend.prepare(program, "normal", ["canvas"]);
        expect(third.createRenderPipelineAsync).toHaveBeenCalledTimes(1);
        expect(second.createRenderPipelineAsync).not.toHaveBeenCalled();
    });

    it("retries while no adapter is available", async () => {
        const first = makeLossDevice("first");
        nextDevices.push(null, makeLossDevice("second"));
        const { backend, restored } = makeLossBackend(first);
        first.lose();
        await new Promise((r) => setTimeout(r, 150));
        expect(requestAdapter).toHaveBeenCalledTimes(2);
        expect(restored).toHaveBeenCalledTimes(1);
        expect(backend.isLost).toBe(false);
    });

    it("drops a restore that finishes after dispose()", async () => {
        const first = makeLossDevice("first");
        const second = makeLossDevice("second");
        nextDevices.push(second);
        const { backend, restored } = makeLossBackend(first);
        first.lose();
        await Promise.resolve();
        backend.dispose();
        await flush();
        expect(restored).not.toHaveBeenCalled();
        expect(second.destroy).toHaveBeenCalled();
    });
});

describe("WebGPUBackend canvas format", () => {
    it("gives canvas stand-in targets the canvas format, sharing one pipeline", async () => {
        const device = makeDevice([]);
        const backend = new WebGPUBackend(
            { width: 16, height: 16 } as HTMLCanvasElement,
            {} as GPUCanvasContext,
            {
                adapter: {},
                device,
                vertexModule: {},
                canvasFormat: "bgra8unorm",
            } as never,
        );
        const rt = backend.createRenderTarget(8, 8, { format: "canvas" });
        expect(rt.format).toBe("canvas");
        expect(device.createTexture).toHaveBeenLastCalledWith(
            expect.objectContaining({ format: "bgra8unorm" }),
        );
        const program = backend.createProgram({ language: "wgsl", frag: WGSL });
        backend.prepare(program, "normal", ["canvas"]);
        backend.prepare(program, "normal", ["canvas"]);
        expect(device.createRenderPipelineAsync).toHaveBeenCalledTimes(1);
    });
});
