import { describe, expect, it, vi } from "vitest";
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
            present: {},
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
