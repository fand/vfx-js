import { describe, expect, test, vi } from "vitest";
import type {
    EffectContext,
    EffectRenderTarget,
    EffectWgslModule,
} from "../types";
import { WGSL_BLIT_FRAGMENT } from "../webgpu/shaders";
import { TransitionSlot, TransitionStage } from "./effect";
import { ShaderTransition } from "./shader";
import type { TransitionEffectContext } from "./types";
import { transitionWgsl } from "./wgsl";

const run = { reverse: false, duration: 1 };

const baseCtx = (backend: "webgl" | "webgpu", prepare = () => true) =>
    ({
        backend,
        time: 0,
        deltaTime: 0.1,
        src: {},
        target: null,
        dims: { elementPixel: [10, 10] },
        draw: vi.fn(),
        blit: vi.fn(),
        prepare: vi.fn(prepare),
        createRenderTarget: () => ({ dispose: () => {} }),
        ...(backend === "webgl" ? { gl: {} } : {}),
    }) as unknown as EffectContext;

const transitionCtx = (backend: "webgl" | "webgpu") =>
    ({
        ...baseCtx(backend),
        from: { from: true },
        progress: { t: 0.4, x: 0.4 },
        holding: false,
        reverse: false,
        run,
        cut: vi.fn(),
    }) as unknown as TransitionEffectContext;

describe("transitionWgsl", () => {
    test("wraps the body with the library's uniforms, textures and entry point", () => {
        const code = transitionWgsl(
            "fn transition(uv: vec2f, t: f32) -> vec4f { return vec4f(t); }",
            { uniforms: "amount: f32," },
        );
        expect(code).toMatch(/srcRectUv: vec4f,\s*amount: f32,\s*\};/);
        expect(code).toContain("var fromTexture: texture_2d<f32>;");
        expect(code).toContain("var fromTextureSampler: sampler;");
        expect(code).toContain("fn readFrom(p: vec2f)");
        expect(code).toContain("fn readTo(p: vec2f)");
        expect(code).toMatch(/@fragment\s+fn main/);
        expect(code).toContain("return vec4f(t);");
    });
});

describe("ShaderTransition on each backend", () => {
    const module: EffectWgslModule = {
        code: "/* module */",
        glsl: async () => "/* glsl */",
    };
    class Both extends ShaderTransition {
        readonly name = "both";
        readonly frag = "/* body */";
        readonly wgsl = "/* wgsl */";
    }
    class GlslOnly extends ShaderTransition {
        readonly name = "glsl_only";
        readonly frag = "/* body */";
    }
    class Generated extends ShaderTransition {
        readonly name = "generated";
        readonly wgsl = module;
    }

    test("WebGPU draws the WGSL and reads the old side as fromTexture", () => {
        const ctx = transitionCtx("webgpu");
        new Both().render(ctx);
        const draw = vi.mocked(ctx.draw).mock.calls[0][0];
        expect(draw.wgsl).toBe("/* wgsl */");
        expect(draw.frag).toBeUndefined();
        expect(draw.uniforms?.fromTexture).toBe(ctx.from);
        expect(draw.uniforms?.from).toBeUndefined();
    });

    test("WebGL draws hand-written GLSL first, with the old side as from", () => {
        const ctx = transitionCtx("webgl");
        new Both().render(ctx);
        const draw = vi.mocked(ctx.draw).mock.calls[0][0];
        expect(draw.frag).toContain("/* body */");
        expect(draw.wgsl).toBeUndefined();
        expect(draw.uniforms?.from).toBe(ctx.from);
    });

    test("WebGL draws a module's generated GLSL without frag", () => {
        const ctx = transitionCtx("webgl");
        new Generated().render(ctx);
        const draw = vi.mocked(ctx.draw).mock.calls[0][0];
        expect(draw.wgsl).toBe(module);
        expect(draw.uniforms?.fromTexture).toBe(ctx.from);
    });

    test("a GLSL-only transition throws on WebGPU at init", () => {
        expect(() => new GlslOnly().init(baseCtx("webgpu"))).toThrow(
            /has only GLSL.*transitionWgsl/,
        );
    });

    test("a GLSL-only transition cuts on WebGPU while running", () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        try {
            const ctx = transitionCtx("webgpu");
            new GlslOnly().render(ctx);
            expect(ctx.draw).not.toHaveBeenCalled();
            expect(ctx.cut).toHaveBeenCalledOnce();
            expect(ctx.blit).toHaveBeenCalledWith(ctx.src);
        } finally {
            error.mockRestore();
        }
    });

    test("init prepares the draw for the current backend", () => {
        const ctx = baseCtx("webgpu");
        new Generated().init(ctx);
        expect(ctx.prepare).toHaveBeenCalledWith({ wgsl: module });
    });
});

describe("TransitionSlot readiness", () => {
    const from = {} as EffectRenderTarget;
    const holding = {
        frame: { from, progress: { t: 0, x: 0 }, holding: true },
        cut: () => {},
    };

    test("keeps init's prepares out of the chain and checks them while holding", async () => {
        const draw = { frag: "x" };
        const effect = {
            init(ctx: EffectContext) {
                expect(ctx.prepare(draw)).toBe(false);
                expect(ctx.time).toBe(0);
            },
            render: vi.fn(),
        };
        const slot = new TransitionSlot(effect, holding);
        const initCtx = baseCtx("webgpu");
        await slot.init(initCtx);
        expect(initCtx.prepare).not.toHaveBeenCalled();
        expect(slot.ready).toBe(false);

        slot.start(run);
        let built = false;
        const frame = baseCtx("webgpu", () => built);
        slot.render(frame);
        expect(frame.prepare).toHaveBeenCalledWith(draw);
        expect(slot.ready).toBe(false);
        built = true;
        slot.render(frame);
        expect(slot.ready).toBe(true);
    });

    test("is ready when the effect prepared nothing", async () => {
        const slot = new TransitionSlot({ render: vi.fn() }, holding);
        await slot.init(baseCtx("webgpu"));
        expect(slot.ready).toBe(true);
    });
});

describe("TransitionStage snapshot", () => {
    test("on WebGPU waits until the copy pipelines are built", async () => {
        const stage = new TransitionStage();
        const taken = vi.fn();
        void stage.snapshot().then(taken);
        let built = false;
        const ctx = baseCtx("webgpu", () => built);
        stage.render(ctx);
        await Promise.resolve();
        expect(taken).not.toHaveBeenCalled();
        expect(stage.enabled).toBe(true);
        expect(ctx.prepare).toHaveBeenCalledWith(
            expect.objectContaining({ wgsl: WGSL_BLIT_FRAGMENT }),
        );
        built = true;
        stage.render(ctx);
        await Promise.resolve();
        expect(taken).toHaveBeenCalledOnce();
        expect(stage.frame?.holding).toBe(true);
    });

    test("on WebGL takes it on the next frame", async () => {
        const stage = new TransitionStage();
        const taken = vi.fn();
        void stage.snapshot().then(taken);
        const ctx = baseCtx("webgl");
        stage.render(ctx);
        await Promise.resolve();
        expect(taken).toHaveBeenCalledOnce();
        expect(ctx.prepare).not.toHaveBeenCalled();
    });
});
