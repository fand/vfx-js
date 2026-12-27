import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GLContext } from "./gl/context.js";
import type { Quad } from "./gl/quad.js";
import type { EffectTexture } from "./types.js";

// ---------------------------------------------------------------------------
// DOM class stubs — vitest's default env is node, so HTMLVideoElement
// etc. are undefined. Install minimal stubs on globalThis so the host's
// instanceof-based source-kind detection (for autoUpdate defaults) works
// as it would in a browser.
// ---------------------------------------------------------------------------

class HTMLVideoElementStub {
    videoWidth = 0;
    videoHeight = 0;
}
class HTMLImageElementStub {
    src = "";
    currentSrc = "";
    naturalWidth = 0;
    naturalHeight = 0;
}
class HTMLCanvasElementStub {
    width = 0;
    height = 0;
}
class ImageBitmapStub {
    width = 0;
    height = 0;
}
class OffscreenCanvasStub {
    width = 0;
    height = 0;
}
(globalThis as unknown as { HTMLVideoElement: unknown }).HTMLVideoElement =
    HTMLVideoElementStub;
(globalThis as unknown as { HTMLImageElement: unknown }).HTMLImageElement =
    HTMLImageElementStub;
(globalThis as unknown as { HTMLCanvasElement: unknown }).HTMLCanvasElement =
    HTMLCanvasElementStub;
(globalThis as unknown as { ImageBitmap: unknown }).ImageBitmap =
    ImageBitmapStub;
(globalThis as unknown as { OffscreenCanvas: unknown }).OffscreenCanvas =
    OffscreenCanvasStub;

// ---------------------------------------------------------------------------
// Module mocks — stand in for the real GL-backed classes so the host's
// orchestration logic can be tested without a WebGL context. Each mock
// tracks constructor args / state so tests can assert on them.
// ---------------------------------------------------------------------------

type MockTexture = {
    source: unknown;
    wrapS: string;
    wrapT: string;
    minFilter: string;
    magFilter: string;
    needsUpdate: boolean;
    externalHandle: unknown;
    autoRegister: boolean;
    disposed: boolean;
    dispose: () => void;
    texture: unknown;
};

type MockFramebuffer = {
    width: number;
    height: number;
    fbo: unknown;
    texture: unknown;
    depthTexture: unknown;
    disposed: boolean;
    dispose: () => void;
    setSize: (w: number, h: number) => void;
    generateMipmapsCount: number;
    generateMipmaps: () => void;
    markDirty: () => void;
    resolveColor: () => void;
    resolveDepth: () => void;
    samples: 1 | 4;
    version: number;
    colorAttachments: number[];
    depthAttachCount: number;
    attachColorTo: (index: number) => void;
    attachDepthTo: () => void;
    opts:
        | {
              format?: string;
              wrap?: unknown;
              filter?: string;
              mipmap?: boolean;
              depth?: boolean;
              samples?: 1 | 4;
          }
        | undefined;
};

/** Read side of a mock Backbuffer. */
type MockReadSide = {
    texture: unknown;
    depthTexture: unknown;
    resolveColor: () => void;
    resolveDepth: () => void;
};

type MockBackbuffer = {
    ctorArgs: {
        w: number;
        h: number;
        pr: number;
        format?: string;
        opts?: {
            wrap?: unknown;
            filter?: string;
            mipmap?: boolean;
            depth?: boolean;
            samples?: 1 | 4;
        };
    };
    target: MockFramebuffer;
    writeSides: [MockFramebuffer, MockFramebuffer];
    read: MockReadSide;
    readSides: [MockReadSide, MockReadSide];
    swaps: number;
    disposed: boolean;
    dispose: () => void;
    swap: () => void;
    resize: (w: number, h: number) => void;
};

type MockProgram = {
    vert: string;
    frag: string;
    glslVersion: string | undefined;
    useCount: number;
    uploads: Array<Record<string, { value: unknown }>>;
    disposed: boolean;
    use: () => void;
    uploadUniforms: (u: Record<string, { value: unknown }>) => void;
    dispose: () => void;
};

const textures: MockTexture[] = [];
const framebuffers: MockFramebuffer[] = [];
const backbuffers: MockBackbuffer[] = [];
const programs: MockProgram[] = [];

// Framebuffer events in call order, e.g. "markDirty:<label>".
const fbEvents: string[] = [];

// Tracked across tests; reset in beforeEach.
const textureCtorCalls: Array<{
    source: unknown;
    opts: { autoRegister?: boolean; externalHandle?: unknown } | undefined;
}> = [];

vi.mock("./gl/texture.js", () => {
    class Texture {
        gl: unknown;
        source: unknown;
        wrapS = "clamp";
        wrapT = "clamp";
        minFilter = "linear";
        magFilter = "linear";
        needsUpdate = true;
        externalHandle: unknown;
        autoRegister = true;
        disposed = false;
        texture = { _brand: "mock-tex" };
        data: unknown;
        uploads = 0;
        constructor(
            _ctx: unknown,
            source?: unknown,
            opts?: {
                autoRegister?: boolean;
                externalHandle?: unknown;
                data?: unknown;
            },
        ) {
            this.source = source ?? null;
            this.data = opts?.data ?? null;
            this.externalHandle = opts?.externalHandle;
            this.autoRegister = opts?.autoRegister !== false;
            this.gl = (_ctx as { gl: unknown }).gl;
            textureCtorCalls.push({ source, opts });
            textures.push(this as unknown as MockTexture);
        }
        dispose() {
            this.disposed = true;
        }
        upload() {
            this.uploads++;
        }
    }
    return { Texture };
});

vi.mock("./gl/framebuffer.js", () => {
    class Framebuffer {
        width: number;
        height: number;
        fbo = { _brand: "mock-fbo" };
        texture = { _brand: "mock-fb-tex" };
        depthTexture: unknown;
        disposed = false;
        generateMipmapsCount = 0;
        samples: 1 | 4;
        version = 0;
        colorAttachments: number[] = [];
        depthAttachCount = 0;
        opts: MockFramebuffer["opts"];
        constructor(
            ctx: { gl: unknown },
            w: number,
            h: number,
            opts?: MockFramebuffer["opts"],
        ) {
            this.width = w;
            this.height = h;
            this.opts = opts;
            this.samples = opts?.samples ?? 1;
            this.depthTexture = opts?.depth
                ? { _brand: "mock-fb-depth", gl: ctx.gl }
                : null;
            framebuffers.push(this as unknown as MockFramebuffer);
        }
        dispose() {
            this.disposed = true;
        }
        setSize(w: number, h: number) {
            this.width = w;
            this.height = h;
            this.version += 1;
        }
        generateMipmaps() {
            this.generateMipmapsCount += 1;
        }
        attachColorTo(index: number) {
            this.colorAttachments.push(index);
        }
        attachDepthTo() {
            this.depthAttachCount += 1;
        }
        markDirty() {
            fbEvents.push("markDirty:fb");
        }
        resolveColor() {
            fbEvents.push("resolveColor:fb");
        }
        resolveDepth() {
            fbEvents.push("resolveDepth:fb");
        }
    }
    const floatFormat = (_ctx: unknown, samples: 1 | 4) =>
        samples === 4 ? "rgba16f" : "rgba32f";
    return { Framebuffer, floatFormat };
});

vi.mock("./backbuffer.js", () => {
    class Backbuffer {
        ctorArgs: MockBackbuffer["ctorArgs"];
        writeSides: [MockFramebuffer, MockFramebuffer];
        swaps = 0;
        disposed = false;
        readSides: [MockReadSide, MockReadSide];
        constructor(
            backend: { webgl: { gl: unknown } },
            w: number,
            h: number,
            pr: number,
            format: string,
            opts?: MockBackbuffer["ctorArgs"]["opts"],
        ) {
            this.ctorArgs = { w, h, pr, format, opts };
            const makeReadSide = (index: number): MockReadSide => ({
                texture: { _brand: `mock-bb-tex-${index}` },
                depthTexture: opts?.depth
                    ? { _brand: `mock-bb-depth-${index}`, gl: backend.webgl.gl }
                    : null,
                resolveColor: () => fbEvents.push(`resolveColor:bb${index}`),
                resolveDepth: () => fbEvents.push(`resolveDepth:bb${index}`),
            });
            this.readSides = [makeReadSide(0), makeReadSide(1)];
            const makeWriteSide = (index: number): MockFramebuffer => ({
                width: w * pr,
                height: h * pr,
                fbo: { _brand: `mock-bb-fbo-${index}` },
                texture: { _brand: "mock-bb-target-tex" },
                // The write side's depth is the other read side's.
                depthTexture: this.readSides[1 - index].depthTexture,
                disposed: false,
                dispose: () => {},
                setSize: () => {},
                generateMipmapsCount: 0,
                generateMipmaps() {
                    this.generateMipmapsCount += 1;
                    fbEvents.push("generateMipmaps:bb-target");
                },
                markDirty: () => fbEvents.push("markDirty:bb-target"),
                resolveColor: () => {},
                resolveDepth: () => {},
                samples: opts?.samples ?? 1,
                version: 0,
                colorAttachments: [],
                depthAttachCount: 0,
                attachColorTo(index: number) {
                    this.colorAttachments.push(index);
                },
                attachDepthTo() {
                    this.depthAttachCount += 1;
                },
                opts: undefined,
            });
            // Like the real one, the first write side is the other read side.
            this.writeSides = [makeWriteSide(1), makeWriteSide(0)];
            backbuffers.push(this as unknown as MockBackbuffer);
        }
        // Read and write sides follow swaps.
        get read() {
            return this.readSides[this.swaps % 2];
        }
        get target() {
            return this.writeSides[this.swaps % 2];
        }
        get framebuffers() {
            return this.writeSides;
        }
        dispose() {
            this.disposed = true;
        }
        swap() {
            this.swaps += 1;
        }
        resize(w: number, h: number) {
            for (const side of this.writeSides) {
                side.width = w * this.ctorArgs.pr;
                side.height = h * this.ctorArgs.pr;
                side.version += 1;
            }
        }
    }
    return { Backbuffer };
});

vi.mock("./gl/program.js", () => {
    class Program {
        vert: string;
        frag: string;
        glslVersion: string | undefined;
        useCount = 0;
        uploads: MockProgram["uploads"] = [];
        disposed = false;
        constructor(
            _ctx: unknown,
            vert: string,
            frag: string,
            glslVersion?: string,
        ) {
            this.vert = vert;
            this.frag = frag;
            this.glslVersion =
                glslVersion ??
                (frag.includes("#version 300 es") ? "300 es" : "100");
            programs.push(this as unknown as MockProgram);
        }
        use() {
            this.useCount += 1;
        }
        get isGenerated() {
            return this.vert === "GENERATED_VERT";
        }
        uploadUniforms(u: Record<string, { value: unknown }>) {
            this.uploads.push(u);
        }
        uploadGeneratedUniforms(
            u: Record<string, { value: unknown }>,
            targetHeight: number,
        ) {
            this.uploads.push({ ...u, targetHeight: { value: targetHeight } });
        }
        dispose() {
            this.disposed = true;
        }
    }
    return { Program, GENERATED_VERTEX_SHADER: "GENERATED_VERT" };
});

type MockPixelRead = {
    fb: unknown;
    opts: unknown;
    settled: boolean;
    promise: Promise<Uint8Array | Float32Array>;
    resolve: (px?: Uint8Array) => void;
    cancel: (err: Error) => void;
};
const pixelReads: MockPixelRead[] = [];

vi.mock("./gl/read-pixels.js", () => {
    class PixelRead {
        fb: unknown;
        opts: unknown;
        settled = false;
        promise: Promise<Uint8Array | Float32Array>;
        #resolve!: (px: Uint8Array) => void;
        #reject!: (err: Error) => void;
        #onSettle: (r: unknown) => void;
        constructor(
            _gl: unknown,
            fb: unknown,
            opts: unknown,
            onSettle: (r: unknown) => void,
        ) {
            this.fb = fb;
            this.opts = opts;
            this.#onSettle = onSettle;
            this.promise = new Promise((resolve, reject) => {
                this.#resolve = resolve;
                this.#reject = reject;
            });
            pixelReads.push(this as unknown as MockPixelRead);
        }
        resolve(px = new Uint8Array(4)) {
            this.settled = true;
            this.#onSettle(this);
            this.#resolve(px);
        }
        cancel(err: Error) {
            this.settled = true;
            this.#onSettle(this);
            this.#reject(err);
        }
    }
    return { PixelRead };
});

vi.mock("./gl/pass.js", async (importOriginal) => ({
    ...(await importOriginal<typeof import("./gl/pass.js")>()),
    applyBlend: vi.fn(),
}));

vi.mock("./effect-geometry.js", async () => {
    const EFFECT_QUAD_TOKEN = Object.freeze({
        __brand: "EffectQuad",
    });
    return {
        EFFECT_QUAD_TOKEN,
        isEffectQuad: (g: unknown) => g === EFFECT_QUAD_TOKEN,
        EffectGeometryCache: class {
            quadDrawCount = 0;
            customResolveCount = 0;
            disposed = false;
            quad = {
                draw: () => {
                    this.quadDrawCount += 1;
                },
            };
            resolve() {
                this.customResolveCount += 1;
                return {
                    draw: () => {},
                };
            }
            dispose() {
                this.disposed = true;
            }
        },
    };
});

// Imports AFTER vi.mock.
import { EffectHost } from "./effect-host.js";
import { WebGLBackend } from "./gl/backend.js";
import { ProgramCache } from "./program-cache.js";

function makeBackend(glCtx: GLContext): WebGLBackend {
    return new WebGLBackend(glCtx, {} as Quad);
}

// ---------------------------------------------------------------------------
// Test GL stub
// ---------------------------------------------------------------------------

function makeGlStub() {
    let fboSeq = 0;
    return {
        BLEND: 0xbe2,
        FRAMEBUFFER: 0x8d40,
        COLOR_ATTACHMENT0: 0x8ce0,
        MAX_DRAW_BUFFERS: 0x8824,
        SCISSOR_TEST: 0xc11,
        COLOR_BUFFER_BIT: 0x4000,
        DEPTH_BUFFER_BIT: 0x100,
        DEPTH_TEST: 0xb71,
        CULL_FACE: 0xb44,
        drawingBufferHeight: 200,
        FRONT: 0x404,
        BACK: 0x405,
        LESS: 0x201,
        LEQUAL: 0x203,
        GREATER: 0x204,
        ALWAYS: 0x207,
        depthFunc: vi.fn(),
        depthMask: vi.fn(),
        cullFace: vi.fn(),
        clearDepth: vi.fn(),
        bindFramebuffer: vi.fn(),
        viewport: vi.fn(),
        disable: vi.fn(),
        enable: vi.fn(),
        clearColor: vi.fn(),
        clear: vi.fn(),
        scissor: vi.fn(),
        blendFunc: vi.fn(),
        getParameter: vi.fn((name: number) => (name === 0x8824 ? 4 : 16)),
        createFramebuffer: vi.fn(() => ({
            _brand: "mock-mrt-fbo",
            id: ++fboSeq,
        })),
        deleteFramebuffer: vi.fn(),
        drawBuffers: vi.fn(),
    } as unknown as WebGL2RenderingContext;
}

const lostCbs: Array<() => void> = [];

function makeCtxStub(gl: WebGL2RenderingContext): {
    ctx: GLContext;
    unsubCalls: Array<() => void>;
    restoreCbs: Array<() => void>;
} {
    const unsubCalls: Array<() => void> = [];
    const restoreCbs: Array<() => void> = [];
    return {
        ctx: {
            gl,
            isContextLost: false,
            addResource: () => {},
            removeResource: () => {},
            onContextLost: (cb: () => void) => {
                lostCbs.push(cb);
                return () => {
                    const i = lostCbs.indexOf(cb);
                    if (i >= 0) {
                        lostCbs.splice(i, 1);
                    }
                };
            },
            onContextRestored: (cb: () => void) => {
                restoreCbs.push(cb);
                const unsub = () => {};
                unsubCalls.push(unsub);
                return unsub;
            },
        } as unknown as GLContext,
        unsubCalls,
        restoreCbs,
    };
}

function makeHost(glslVersion: "100" | "300 es" = "300 es") {
    const gl = makeGlStub();
    const { ctx: glCtx } = makeCtxStub(gl);
    const backend = makeBackend(glCtx);
    const programCache = new ProgramCache(backend);
    const host = new EffectHost(
        backend,
        2,
        {
            __brand: "EffectTexture",
            width: 100,
            height: 100,
        } as unknown as EffectTexture,
        { autoCrop: true, glslVersion },
        programCache,
    );
    host.setFrameDims({
        outputBufferW: 100,
        outputBufferH: 100,
        canvasBufferSize: [200, 200],
        outputViewport: { x: 0, y: 0, w: 100, h: 100 },
        elementBufferW: 100,
        elementBufferH: 100,
        contentRectUv: [0, 0, 1, 1],
        srcRectUv: [0, 0, 1, 1],
    });
    return { host, gl, glCtx };
}

beforeEach(() => {
    textures.length = 0;
    framebuffers.length = 0;
    backbuffers.length = 0;
    programs.length = 0;
    textureCtorCalls.length = 0;
    fbEvents.length = 0;
    pixelReads.length = 0;
    lostCbs.length = 0;
});

afterEach(() => {
    vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// wrapTexture
// ---------------------------------------------------------------------------

describe("EffectHost.wrapTexture", () => {
    it("HTMLVideoElement defaults to autoUpdate: true (needsUpdate re-sets per frame)", () => {
        const { host } = makeHost();
        const video = Object.assign(new HTMLVideoElementStub(), {
            videoWidth: 640,
            videoHeight: 480,
        });
        host.ctx.wrapTexture(video as unknown as HTMLVideoElement);
        const t = textures[textures.length - 1];
        expect(t.externalHandle).toBeUndefined();
        t.needsUpdate = false;
        host.tickAutoUpdates();
        expect(t.needsUpdate).toBe(true);
    });

    it("HTMLImageElement defaults to autoUpdate: false", () => {
        const { host } = makeHost();
        const img = Object.assign(new HTMLImageElementStub(), {
            naturalWidth: 100,
            naturalHeight: 80,
        });
        host.ctx.wrapTexture(img as unknown as HTMLImageElement);
        const t = textures[textures.length - 1];
        t.needsUpdate = false;
        host.tickAutoUpdates();
        expect(t.needsUpdate).toBe(false);
    });

    it("HTMLCanvasElement defaults to autoUpdate: true", () => {
        const { host } = makeHost();
        const canvas = Object.assign(new HTMLCanvasElementStub(), {
            width: 50,
            height: 50,
        });
        host.ctx.wrapTexture(canvas as unknown as HTMLCanvasElement);
        const t = textures[textures.length - 1];
        t.needsUpdate = false;
        host.tickAutoUpdates();
        expect(t.needsUpdate).toBe(true);
    });

    it("autoUpdate: true override re-triggers for static sources", () => {
        const { host } = makeHost();
        const img = Object.assign(new HTMLImageElementStub(), {
            naturalWidth: 10,
            naturalHeight: 10,
        });
        host.ctx.wrapTexture(img as unknown as HTMLImageElement, {
            autoUpdate: true,
        });
        const t = textures[textures.length - 1];
        t.needsUpdate = false;
        host.tickAutoUpdates();
        expect(t.needsUpdate).toBe(true);
    });

    it("autoUpdate: false override suppresses auto-trigger on video-like sources", () => {
        const { host } = makeHost();
        const video = Object.assign(new HTMLVideoElementStub(), {
            videoWidth: 10,
            videoHeight: 10,
        });
        host.ctx.wrapTexture(video as unknown as HTMLVideoElement, {
            autoUpdate: false,
        });
        const t = textures[textures.length - 1];
        t.needsUpdate = false;
        host.tickAutoUpdates();
        expect(t.needsUpdate).toBe(false);
    });

    it("update() re-uploads a texture with autoUpdate: false", () => {
        const { host } = makeHost();
        const canvas = Object.assign(new HTMLCanvasElementStub(), {
            width: 50,
            height: 50,
        });
        const handle = host.ctx.wrapTexture(
            canvas as unknown as HTMLCanvasElement,
            { autoUpdate: false },
        );
        const t = textures[textures.length - 1];
        t.needsUpdate = false;
        host.tickAutoUpdates();
        expect(t.needsUpdate).toBe(false);
        handle.update();
        expect(t.needsUpdate).toBe(true);
    });

    it("update() is a no-op after dispose()", () => {
        const { host } = makeHost();
        const img = Object.assign(new HTMLImageElementStub(), {
            naturalWidth: 10,
            naturalHeight: 10,
        });
        const handle = host.ctx.wrapTexture(img as unknown as HTMLImageElement);
        const t = textures[textures.length - 1];
        handle.dispose();
        t.needsUpdate = false;
        handle.update();
        expect(t.needsUpdate).toBe(false);
    });

    it("update() is a no-op for WebGLTexture handles", () => {
        const { host } = makeHost();
        const fakeGlTex = {} as unknown as WebGLTexture;
        const handle = host.ctx.wrapTexture(fakeGlTex, { size: [8, 8] });
        const t = textures[textures.length - 1];
        t.needsUpdate = false;
        handle.update();
        expect(t.needsUpdate).toBe(false);
    });

    it("WebGLTexture requires opts.size", () => {
        const { host } = makeHost();
        // Our stub's duck-check for isWebGLTextureHandle returns true
        // when source has no width / naturalWidth / videoWidth.
        const fakeGlTex = {} as unknown as WebGLTexture;
        expect(() => host.ctx.wrapTexture(fakeGlTex)).toThrow(
            /requires opts.size/,
        );
    });

    it("WebGLTexture passes externalHandle + autoRegister: false to Texture", () => {
        const { host } = makeHost();
        const fakeGlTex = {} as unknown as WebGLTexture;
        host.ctx.wrapTexture(fakeGlTex, { size: [64, 32] });
        const last = textureCtorCalls[textureCtorCalls.length - 1];
        expect(last.opts?.externalHandle).toBe(fakeGlTex);
        expect(last.opts?.autoRegister).toBe(false);
    });

    it("wrap + filter options flow through to the underlying Texture", () => {
        const { host } = makeHost();
        const img = Object.assign(new HTMLImageElementStub(), {
            naturalWidth: 10,
            naturalHeight: 10,
        });
        host.ctx.wrapTexture(img as unknown as HTMLImageElement, {
            wrap: "repeat",
            filter: "nearest",
        });
        const t = textures[textures.length - 1];
        expect(t.wrapS).toBe("repeat");
        expect(t.wrapT).toBe("repeat");
        expect(t.minFilter).toBe("nearest");
        expect(t.magFilter).toBe("nearest");
    });

    it("tuple wrap [wrapS, wrapT] is respected", () => {
        const { host } = makeHost();
        const img = Object.assign(new HTMLImageElementStub(), {
            naturalWidth: 10,
            naturalHeight: 10,
        });
        host.ctx.wrapTexture(img as unknown as HTMLImageElement, {
            wrap: ["repeat", "mirror"],
        });
        const t = textures[textures.length - 1];
        expect(t.wrapS).toBe("repeat");
        expect(t.wrapT).toBe("mirror");
    });

    it("handle.dispose() frees the underlying texture", () => {
        const { host } = makeHost();
        const img = Object.assign(new HTMLImageElementStub(), {
            naturalWidth: 10,
            naturalHeight: 10,
        });
        const handle = host.ctx.wrapTexture(img as unknown as HTMLImageElement);
        const t = textures[textures.length - 1];
        expect(t.disposed).toBe(false);
        handle.dispose();
        expect(t.disposed).toBe(true);
    });

    it("handle.dispose() is idempotent and host.dispose() won't double-free", () => {
        const { host } = makeHost();
        const img = Object.assign(new HTMLImageElementStub(), {
            naturalWidth: 10,
            naturalHeight: 10,
        });
        const handle = host.ctx.wrapTexture(img as unknown as HTMLImageElement);
        const t = textures[textures.length - 1];
        let disposeCount = 0;
        const original = t.dispose;
        t.dispose = () => {
            disposeCount++;
            original.call(t);
        };
        handle.dispose();
        handle.dispose(); // second call is a no-op
        host.dispose(); // host teardown must not re-dispose it
        expect(disposeCount).toBe(1);
    });

    it("host.dispose() still frees textures that were never hand-disposed", () => {
        const { host } = makeHost();
        const img = Object.assign(new HTMLImageElementStub(), {
            naturalWidth: 10,
            naturalHeight: 10,
        });
        host.ctx.wrapTexture(img as unknown as HTMLImageElement);
        const t = textures[textures.length - 1];
        expect(t.disposed).toBe(false);
        host.dispose();
        expect(t.disposed).toBe(true);
    });
});

// ---------------------------------------------------------------------------
// createRenderTarget
// ---------------------------------------------------------------------------

describe("EffectHost.createRenderTarget", () => {
    it("persistent: false → Framebuffer at element size × pr by default", () => {
        const { host } = makeHost();
        const rt = host.ctx.createRenderTarget();
        expect(framebuffers).toHaveLength(1);
        expect(backbuffers).toHaveLength(0);
        expect(framebuffers[0].width).toBe(100);
        expect(framebuffers[0].height).toBe(100);
        expect(rt.__brand).toBe("EffectRenderTarget");
    });

    it("persistent: true → Backbuffer", () => {
        const { host } = makeHost();
        host.ctx.createRenderTarget({ persistent: true });
        expect(framebuffers).toHaveLength(0);
        expect(backbuffers).toHaveLength(1);
    });

    it("explicit size → fixed physical-px (Framebuffer path, pr=1 semantics)", () => {
        const { host } = makeHost();
        host.ctx.createRenderTarget({ size: [256, 128] });
        expect(framebuffers[0].width).toBe(256);
        expect(framebuffers[0].height).toBe(128);
    });

    it("explicit size on persistent → Backbuffer with pixelRatio=1 and raw physical W/H", () => {
        const { host } = makeHost();
        host.ctx.createRenderTarget({
            size: [400, 200],
            persistent: true,
        });
        const args = backbuffers[0].ctorArgs;
        expect(args.pr).toBe(1);
        expect(args.w).toBe(400);
        expect(args.h).toBe(200);
    });

    it("auto-size persistent → Backbuffer with pixelRatio=host.pr and CSS W/H", () => {
        const { host } = makeHost();
        host.ctx.createRenderTarget({ persistent: true });
        const args = backbuffers[0].ctorArgs;
        expect(args.pr).toBe(2);
        // elementBufferW / elementBufferH was 100 in makeHost; divided by 2.
        expect(args.w).toBe(50);
        expect(args.h).toBe(50);
    });

    it("float: true picks the backend float format", () => {
        const { host } = makeHost();
        host.ctx.createRenderTarget({ float: true });
        host.ctx.createRenderTarget({ float: true, samples: 4 });
        host.ctx.createRenderTarget();
        expect(framebuffers.map((fb) => fb.opts?.format)).toEqual([
            "rgba32f",
            "rgba16f",
            "rgba8",
        ]);
    });

    it("throws on an unknown format", () => {
        const { host } = makeHost();
        expect(() =>
            host.ctx.createRenderTarget({
                format: "rgba16float" as unknown as "rgba16f",
            }),
        ).toThrow('Unknown render target format "rgba16float"');
    });

    it("format overrides float", () => {
        const { host } = makeHost();
        host.ctx.createRenderTarget({ format: "rg32f" });
        host.ctx.createRenderTarget({ format: "rgba8", float: true });
        host.ctx.createRenderTarget({ format: "r16f", persistent: true });
        expect(framebuffers.map((fb) => fb.opts?.format)).toEqual([
            "rg32f",
            "rgba8",
        ]);
        expect(backbuffers[0].ctorArgs.format).toBe("r16f");
    });

    it("wrap + filter flow through to Framebuffer opts", () => {
        const { host } = makeHost();
        host.ctx.createRenderTarget({ wrap: "repeat", filter: "nearest" });
        expect(framebuffers[0].opts?.wrap).toEqual(["repeat", "repeat"]);
        expect(framebuffers[0].opts?.filter).toBe("nearest");
    });

    it("wrap + filter flow through to Backbuffer ctor opts", () => {
        const { host } = makeHost();
        host.ctx.createRenderTarget({
            persistent: true,
            wrap: ["repeat", "clamp"],
            filter: "linear",
        });
        const args = backbuffers[0].ctorArgs;
        expect(args.opts?.wrap).toEqual(["repeat", "clamp"]);
        expect(args.opts?.filter).toBe("linear");
    });

    it("auto-resize kicks in on setFrameDims (auto-tracking RT)", () => {
        const { host } = makeHost();
        host.ctx.createRenderTarget();
        // Change element size → auto-track FB.setSize path.
        host.setFrameDims({
            outputBufferW: 200,
            outputBufferH: 200,
            canvasBufferSize: [200, 200],
            outputViewport: { x: 0, y: 0, w: 200, h: 200 },
            elementBufferW: 200,
            elementBufferH: 200,
            contentRectUv: [0, 0, 1, 1],
            srcRectUv: [0, 0, 1, 1],
        });
        expect(framebuffers[0].width).toBe(200);
    });

    it("auto-size follows outputBufferW/H (= dst buffer = inner + pad), not elementBufferW/H", () => {
        const { host } = makeHost();
        // dst buffer (120x110) > inner element (100x100) — pad in play.
        host.setFrameDims({
            outputBufferW: 120,
            outputBufferH: 110,
            canvasBufferSize: [200, 200],
            outputViewport: { x: 0, y: 0, w: 120, h: 110 },
            elementBufferW: 100,
            elementBufferH: 100,
            contentRectUv: [0, 0, 1, 1],
            srcRectUv: [0, 0, 1, 1],
        });
        host.ctx.createRenderTarget();
        // Sized to outputBuffer, not elementBuffer.
        expect(framebuffers[0].width).toBe(120);
        expect(framebuffers[0].height).toBe(110);
    });

    it("fixed-size RT does NOT auto-resize", () => {
        const { host } = makeHost();
        host.ctx.createRenderTarget({ size: [50, 50] });
        host.setFrameDims({
            outputBufferW: 200,
            outputBufferH: 200,
            canvasBufferSize: [200, 200],
            outputViewport: { x: 0, y: 0, w: 200, h: 200 },
            elementBufferW: 200,
            elementBufferH: 200,
            contentRectUv: [0, 0, 1, 1],
            srcRectUv: [0, 0, 1, 1],
        });
        // Fixed: still 50×50.
        expect(framebuffers[0].width).toBe(50);
        expect(framebuffers[0].height).toBe(50);
    });

    it("rt.dispose() releases the underlying Framebuffer", () => {
        const { host } = makeHost();
        const rt = host.ctx.createRenderTarget();
        expect(framebuffers[0].disposed).toBe(false);
        rt.dispose();
        expect(framebuffers[0].disposed).toBe(true);
    });

    it("rt.dispose() on persistent RT releases the Backbuffer", () => {
        const { host } = makeHost();
        const rt = host.ctx.createRenderTarget({ persistent: true });
        expect(backbuffers[0].disposed).toBe(false);
        rt.dispose();
        expect(backbuffers[0].disposed).toBe(true);
    });

    it("rt.dispose() is idempotent", () => {
        const { host } = makeHost();
        const rt = host.ctx.createRenderTarget();
        rt.dispose();
        // Second call must not throw and must not double-dispose the fb.
        expect(() => rt.dispose()).not.toThrow();
    });

    it("disposed RT no longer auto-resizes", () => {
        const { host } = makeHost();
        const rt = host.ctx.createRenderTarget();
        rt.dispose();
        // Reset the mock fb's setSize tracking by recording size now.
        const widthAfterDispose = framebuffers[0].width;
        host.setFrameDims({
            outputBufferW: 200,
            outputBufferH: 200,
            canvasBufferSize: [200, 200],
            outputViewport: { x: 0, y: 0, w: 200, h: 200 },
            elementBufferW: 200,
            elementBufferH: 200,
            contentRectUv: [0, 0, 1, 1],
            srcRectUv: [0, 0, 1, 1],
        });
        // Disposed RT removed from auto-resize list → unchanged.
        expect(framebuffers[0].width).toBe(widthAfterDispose);
    });

    it("host.dispose() does not double-dispose a manually-disposed RT", () => {
        const { host } = makeHost();
        const rt = host.ctx.createRenderTarget();
        const fb = framebuffers[0];
        rt.dispose();
        let disposeCount = 0;
        const original = fb.dispose;
        fb.dispose = () => {
            disposeCount++;
            original.call(fb);
        };
        host.dispose();
        expect(disposeCount).toBe(0);
    });

    describe("mipmap", () => {
        const FRAG = "void main(){}";

        it("default (no opt) → mipmap:false in Framebuffer opts", () => {
            const { host } = makeHost();
            host.ctx.createRenderTarget();
            expect(framebuffers[0].opts?.mipmap).toBe(false);
        });

        it("mipmap:true → mipmap:true flows to Framebuffer opts", () => {
            const { host } = makeHost();
            host.ctx.createRenderTarget({ mipmap: true });
            expect(framebuffers[0].opts?.mipmap).toBe(true);
        });

        it("mipmap:'manual' also allocates storage (mipmap:true to Framebuffer)", () => {
            const { host } = makeHost();
            host.ctx.createRenderTarget({ mipmap: "manual" });
            expect(framebuffers[0].opts?.mipmap).toBe(true);
        });

        it("mipmap:'manual' promotes filter (mipmap:true + filter forwarded together)", () => {
            // mipmap:true at the Framebuffer level is what gates the
            // MIN_FILTER promotion (covered by framebuffer.test.ts).
            // Verify both "manual" and `true` reach Framebuffer with
            // the same mipmap flag + the user's filter intact, so the
            // downstream promotion fires in both modes.
            const { host } = makeHost();
            host.ctx.createRenderTarget({ mipmap: true, filter: "nearest" });
            host.ctx.createRenderTarget({
                mipmap: "manual",
                filter: "nearest",
            });
            expect(framebuffers[0].opts?.mipmap).toBe(true);
            expect(framebuffers[0].opts?.filter).toBe("nearest");
            expect(framebuffers[1].opts?.mipmap).toBe(true);
            expect(framebuffers[1].opts?.filter).toBe("nearest");
        });

        it("mipmap:true on persistent → flows to Backbuffer opts", () => {
            const { host } = makeHost();
            host.ctx.createRenderTarget({ persistent: true, mipmap: true });
            expect(backbuffers[0].ctorArgs.opts?.mipmap).toBe(true);
        });

        it("auto mode (mipmap:true): draw regenerates mipmaps", () => {
            const { host } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({ mipmap: true });
            host.ctx.draw({ frag: FRAG, target: rt });
            host.ctx.draw({ frag: FRAG, target: rt });
            expect(framebuffers[0].generateMipmapsCount).toBe(2);
        });

        it("manual mode (mipmap:'manual'): draw does NOT auto-regenerate", () => {
            const { host } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({ mipmap: "manual" });
            host.ctx.draw({ frag: FRAG, target: rt });
            host.ctx.draw({ frag: FRAG, target: rt });
            expect(framebuffers[0].generateMipmapsCount).toBe(0);
        });

        it("manual mode: rt.generateMipmaps() forwards to Framebuffer", () => {
            const { host } = makeHost();
            const rt = host.ctx.createRenderTarget({ mipmap: "manual" });
            rt.generateMipmaps();
            rt.generateMipmaps();
            expect(framebuffers[0].generateMipmapsCount).toBe(2);
        });

        it("auto mode: rt.generateMipmaps() is callable on top of auto-regen", () => {
            const { host } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({ mipmap: true });
            host.ctx.draw({ frag: FRAG, target: rt });
            rt.generateMipmaps();
            expect(framebuffers[0].generateMipmapsCount).toBe(2);
        });

        it("mipmap:false: rt.generateMipmaps() is a silent no-op", () => {
            const { host } = makeHost();
            const rt = host.ctx.createRenderTarget();
            expect(() => rt.generateMipmaps()).not.toThrow();
            expect(framebuffers[0].generateMipmapsCount).toBe(0);
        });

        it("auto mode + persistent: regen targets Backbuffer write FB before swap", () => {
            const { host } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({
                persistent: true,
                mipmap: true,
            });
            host.ctx.draw({ frag: FRAG, target: rt });
            expect(backbuffers[0].writeSides[0].generateMipmapsCount).toBe(1);
            expect(backbuffers[0].swaps).toBe(1);
        });

        it("non-mipmap target with canvas (null target): no regen attempted", () => {
            const { host } = makeHost();
            host.setPhase("render");
            // Default canvas draw — no target → no resolver → safe.
            expect(() => host.ctx.draw({ frag: FRAG })).not.toThrow();
        });
    });
});

// ---------------------------------------------------------------------------
// draw — program cache + phase gating
// ---------------------------------------------------------------------------

describe("EffectHost.draw", () => {
    const FRAG = "void main(){}";
    const FRAG2 = "void main(){/*v2*/}";

    it("flips the top-left stage viewport to GL's bottom-left", () => {
        const { host, gl } = makeHost();
        host.setFrameDims({
            outputBufferW: 30,
            outputBufferH: 40,
            canvasBufferSize: [200, 200],
            outputViewport: { x: 10, y: 20, w: 30, h: 40 },
            elementBufferW: 30,
            elementBufferH: 40,
            contentRectUv: [0, 0, 1, 1],
            srcRectUv: [0, 0, 1, 1],
        });
        host.setPhase("render");
        host.ctx.draw({ frag: FRAG });
        // The canvas is 200 px tall: 200 - 20 - 40.
        expect(gl.viewport).toHaveBeenLastCalledWith(10, 140, 30, 40);
    });

    it("keeps a full-size render target viewport at y = 0", () => {
        const { host, gl } = makeHost();
        const rt = host.ctx.createRenderTarget({ size: [64, 32] });
        host.setPhase("render");
        host.ctx.draw({ frag: FRAG, target: rt });
        expect(gl.viewport).toHaveBeenLastCalledWith(0, 0, 64, 32);
    });

    it("collapses two draws with identical (frag, vert) to one Program", () => {
        const { host } = makeHost();
        host.setPhase("render");
        host.ctx.draw({ frag: FRAG });
        host.ctx.draw({ frag: FRAG });
        // Host may also compile its own passthrough on demand; but we
        // didn't call passthroughCopy here.
        expect(programs).toHaveLength(1);
    });

    it("different frag → new Program", () => {
        const { host } = makeHost();
        host.setPhase("render");
        host.ctx.draw({ frag: FRAG });
        host.ctx.draw({ frag: FRAG2 });
        expect(programs).toHaveLength(2);
    });

    it("different vert with same frag → new Program", () => {
        const { host } = makeHost();
        host.setPhase("render");
        host.ctx.draw({
            frag: FRAG,
            vert: "void main(){gl_Position=vec4(0);}",
        });
        host.ctx.draw({
            frag: FRAG,
            vert: "void main(){gl_Position=vec4(1);}",
        });
        expect(programs).toHaveLength(2);
    });

    it("ctx.draw() in update() phase is a no-op and warns once", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const { host } = makeHost();
        host.setPhase("update");
        host.ctx.draw({ frag: FRAG });
        host.ctx.draw({ frag: FRAG });
        host.ctx.draw({ frag: FRAG2 });
        expect(programs).toHaveLength(0);
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    it("ctx.draw() in init() phase is also a no-op (no warning — update-only message)", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const { host } = makeHost();
        host.setPhase("init");
        host.ctx.draw({ frag: FRAG });
        expect(programs).toHaveLength(0);
        // The warning text is update-phase-specific; init draws are
        // silently ignored.
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    it("auto-uploads contentRectUv and srcRectUv, bottom-left for GLSL", () => {
        const { host } = makeHost();
        host.setFrameDims({
            outputBufferW: 100,
            outputBufferH: 100,
            canvasBufferSize: [200, 200],
            outputViewport: { x: 0, y: 0, w: 100, h: 100 },
            elementBufferW: 100,
            elementBufferH: 100,
            contentRectUv: [0.1, 0.2, 0.3, 0.4],
            srcRectUv: [0.5, 0.6, 0.7, 0.8],
        });
        host.setPhase("render");
        host.ctx.draw({ frag: FRAG });
        expect(programs).toHaveLength(1);
        const uploads = programs[0].uploads[0];
        // Top-left UV rects, flipped: y' = 1 - y - h.
        const content = uploads["contentRectUv"].value as number[];
        const src = uploads["srcRectUv"].value as number[];
        [0.1, 0.4, 0.3, 0.4].forEach((v, i) => {
            expect(content[i]).toBeCloseTo(v);
        });
        [0.5, -0.4, 0.7, 0.8].forEach((v, i) => {
            expect(src[i]).toBeCloseTo(v);
        });
    });

    it("default vertex shader emits uv / uvContent / uvSrc varyings", () => {
        const { host } = makeHost();
        host.setPhase("render");
        host.ctx.draw({ frag: FRAG });
        const vert = programs[0].vert;
        expect(vert).toMatch(/\bout vec2 uv\b/);
        expect(vert).toMatch(/\bout vec2 uvContent\b/);
        expect(vert).toMatch(/\bout vec2 uvSrc\b/);
        expect(vert).toMatch(/uniform vec4 contentRectUv\b/);
        expect(vert).toMatch(/uniform vec4 srcRectUv\b/);
    });

    it("persistent RT: default draw advances Backbuffer.swap()", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget({ persistent: true });
        expect(backbuffers).toHaveLength(1);
        host.ctx.draw({ frag: FRAG, target: rt });
        host.ctx.draw({ frag: FRAG, target: rt });
        expect(backbuffers[0].swaps).toBe(2);
    });

    it("persistent RT: swap:false skips Backbuffer.swap()", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget({ persistent: true });
        host.ctx.draw({ frag: FRAG, target: rt }); // swap → 1
        host.ctx.draw({ frag: FRAG, target: rt, swap: false }); // no-op
        host.ctx.draw({ frag: FRAG, target: rt, swap: false }); // no-op
        host.ctx.draw({ frag: FRAG, target: rt }); // swap → 2
        expect(backbuffers[0].swaps).toBe(2);
    });

    it("non-persistent RT: swap:false is harmless (no-op)", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget(); // not persistent
        host.ctx.draw({ frag: FRAG, target: rt, swap: false });
        host.ctx.draw({ frag: FRAG, target: rt });
        // No backbuffer at all; nothing to assert beyond "did not throw".
        expect(backbuffers).toHaveLength(0);
    });

    it("draws with a texture from the same context", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const tex = host.ctx.wrapTexture(new HTMLCanvasElementStub() as never);
        host.ctx.draw({ frag: FRAG, uniforms: { tex } });
        expect(programs[0].uploads[0]["tex"].value).toBe(textures[0]);
    });

    it("throws on a texture from another context", () => {
        const { host } = makeHost();
        const { host: other } = makeHost();
        other.setPhase("render");
        const tex = other.ctx.wrapTexture(new HTMLCanvasElementStub() as never);
        host.setPhase("render");
        expect(() => host.ctx.draw({ frag: FRAG, uniforms: { tex } })).toThrow(
            "[VFX-JS] This texture belongs to another VFX instance.",
        );
    });
});

// ---------------------------------------------------------------------------
// clear — fast GPU clear (no draw)
// ---------------------------------------------------------------------------

describe("EffectHost with a WGSL module", () => {
    const WGSL = `struct Uniforms { srcRectUv: vec4f, strength: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@fragment fn main() -> @location(0) vec4f { return vec4f(u.strength); }`;
    const GLSL = "#version 300 es\n// generated";

    function makeModule() {
        const glsl = vi.fn(() => Promise.resolve(GLSL));
        return { module: { code: WGSL, glsl }, glsl };
    }

    it("waits for the GLSL on WebGL, then draws it", async () => {
        const { host } = makeHost();
        const { module, glsl } = makeModule();
        expect(host.ctx.prepare({ wgsl: module })).toBe(false);
        expect(host.declaredReady()).toBe(false);

        host.setPhase("render");
        host.beginFrame();
        host.ctx.draw({ wgsl: module });
        expect(host.frameSkipped).toBe(true);
        expect(programs).toHaveLength(0);

        await Promise.resolve();
        expect(host.declaredReady()).toBe(true);
        host.beginFrame();
        host.ctx.draw({ wgsl: module, uniforms: { strength: 0.5 } });
        expect(host.frameSkipped).toBe(false);
        expect(programs).toHaveLength(1);
        expect(programs[0].frag).toBe(GLSL);
        expect(programs[0].vert).toBe("GENERATED_VERT");
        expect(glsl).toHaveBeenCalledTimes(1);
    });

    it("gives generated GLSL top-left uniforms and the target height", async () => {
        const { host } = makeHost();
        const { module } = makeModule();
        host.ctx.prepare({ wgsl: module });
        await Promise.resolve();
        host.setFrameDims({
            outputBufferW: 100,
            outputBufferH: 100,
            canvasBufferSize: [200, 200],
            outputViewport: { x: 0, y: 0, w: 100, h: 100 },
            elementBufferW: 100,
            elementBufferH: 100,
            contentRectUv: [0.1, 0.2, 0.5, 0.25],
            srcRectUv: [0, 0, 1, 1],
        });
        host.setPhase("render");
        host.ctx.draw({ wgsl: module });
        const upload = programs[0].uploads[0];
        expect(upload["contentRectUv"].value).toEqual([0.1, 0.2, 0.5, 0.25]);
        // The canvas is 200 px tall.
        expect(upload["targetHeight"].value).toBe(200);
    });

    it("throws on frag next to a WGSL module", () => {
        const { host } = makeHost();
        const { module } = makeModule();
        host.setPhase("render");
        expect(() =>
            host.ctx.draw({ frag: "void main(){}", wgsl: module }),
        ).toThrow("drop `frag`");
    });
});

describe("EffectHost.clear", () => {
    it("clears a user RT with no draw", () => {
        const { host, gl } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget();
        host.ctx.clear(rt);
        expect(programs).toHaveLength(0);
        expect(gl.clear).toHaveBeenCalled();
        expect(gl.clearColor).toHaveBeenCalledWith(0, 0, 0, 0);
    });

    it("persistent RT: zeroes both sides, leaving read/write orientation", () => {
        const { host, gl } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget({ persistent: true });
        host.ctx.clear(rt);
        // Two clears (one per buffer), two swaps that net to identity.
        expect(gl.clear).toHaveBeenCalledTimes(2);
        expect(backbuffers[0].swaps).toBe(2);
    });

    it("stage output (null target): scissors to the stage viewport", () => {
        const { host, gl } = makeHost();
        host.setFrameDims({
            outputBufferW: 100,
            outputBufferH: 100,
            canvasBufferSize: [200, 200],
            outputViewport: { x: 10, y: 20, w: 30, h: 40 },
            elementBufferW: 100,
            elementBufferH: 100,
            contentRectUv: [0, 0, 1, 1],
            srcRectUv: [0, 0, 1, 1],
        });
        host.setPhase("render");
        host.ctx.clear();
        expect(gl.enable).toHaveBeenCalledWith(gl.SCISSOR_TEST);
        // Top-left y 20 in a 200 px canvas is bottom-left y 140.
        expect(gl.scissor).toHaveBeenCalledWith(10, 140, 30, 40);
        expect(gl.bindFramebuffer).toHaveBeenCalledWith(gl.FRAMEBUFFER, null);
    });

    it("in update() phase is a no-op and warns once", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const { host, gl } = makeHost();
        host.setPhase("update");
        const rt = host.ctx.createRenderTarget();
        host.ctx.clear(rt);
        host.ctx.clear(rt);
        expect(gl.clear).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });
});

// ---------------------------------------------------------------------------
// depth — depth textures, per-draw depth / cull state, depth clears
// ---------------------------------------------------------------------------

describe("EffectHost depth", () => {
    const FRAG = "void main(){}";

    function glMocks(gl: WebGL2RenderingContext) {
        return gl as unknown as Record<string, ReturnType<typeof vi.fn>>;
    }

    /** Assert the draw left depth and cull at the baseline. */
    function expectBaselineAfterDraw(gl: WebGL2RenderingContext) {
        const m = glMocks(gl);
        const disables = m.disable.mock.calls.map((c) => c[0]);
        expect(disables.slice(-2)).toEqual([gl.DEPTH_TEST, gl.CULL_FACE]);
        expect(m.depthMask.mock.calls.at(-1)).toEqual([true]);
        expect(m.depthFunc.mock.calls.at(-1)).toEqual([gl.LESS]);
        expect(m.cullFace.mock.calls.at(-1)).toEqual([gl.BACK]);
    }

    function drawWithDepth(
        opts: Omit<Parameters<EffectHost["ctx"]["draw"]>[0], "frag">,
    ) {
        const { host, gl } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget({ depth: true });
        host.ctx.draw({ frag: FRAG, target: rt, ...opts });
        return { host, gl, m: glMocks(gl) };
    }

    describe("depthTexture", () => {
        it("absent without depth: true", () => {
            const { host } = makeHost();
            const rt = host.ctx.createRenderTarget();
            expect(rt.depthTexture).toBeUndefined();
            expect(framebuffers[0].opts?.depth).toBe(false);
        });

        it("present with depth: true, sized like the RT", () => {
            const { host } = makeHost();
            const rt = host.ctx.createRenderTarget({
                depth: true,
                size: [64, 32],
            });
            expect(framebuffers[0].opts?.depth).toBe(true);
            expect(rt.depthTexture?.__brand).toBe("EffectTexture");
            expect(rt.depthTexture?.width).toBe(64);
            expect(rt.depthTexture?.height).toBe(32);
        });

        it("samples the framebuffer's depth texture as a uniform", () => {
            const { host } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({ depth: true });
            const depth = rt.depthTexture as EffectTexture;
            host.ctx.draw({ frag: FRAG, uniforms: { depth } });
            expect(programs[0].uploads[0]["depth"].value).toBe(
                framebuffers[0].depthTexture,
            );
        });

        it("dispose on the depth handle is a no-op", () => {
            const { host } = makeHost();
            const rt = host.ctx.createRenderTarget({ depth: true });
            rt.depthTexture?.dispose();
            expect(framebuffers[0].disposed).toBe(false);
        });

        it("persistent: follows the read side across swaps", () => {
            const { host } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({
                persistent: true,
                depth: true,
            });
            expect(backbuffers[0].ctorArgs.opts?.depth).toBe(true);
            const depth = rt.depthTexture as EffectTexture;
            host.ctx.draw({ frag: FRAG, uniforms: { depth } });
            const first = programs[0].uploads[0]["depth"].value;
            host.ctx.draw({ frag: FRAG, target: rt });
            host.ctx.draw({ frag: FRAG, uniforms: { depth } });
            const second = programs[0].uploads[2]["depth"].value;
            expect(first).toBe(backbuffers[0].readSides[0].depthTexture);
            expect(second).toBe(backbuffers[0].readSides[1].depthTexture);
        });
    });

    describe("draw state", () => {
        it("no depth or cull opts → depth and cull state untouched", () => {
            const { m } = drawWithDepth({});
            expect(m.depthFunc).not.toHaveBeenCalled();
            expect(m.depthMask).not.toHaveBeenCalled();
            expect(m.cullFace).not.toHaveBeenCalled();
        });

        it("depthTest: true → DEPTH_TEST on, LEQUAL, mask on, then baseline", () => {
            const { gl, m } = drawWithDepth({ depthTest: true });
            expect(m.enable).toHaveBeenCalledWith(gl.DEPTH_TEST);
            expect(m.depthFunc).toHaveBeenCalledWith(gl.LEQUAL);
            expect(m.depthMask).toHaveBeenNthCalledWith(1, true);
            expectBaselineAfterDraw(gl);
        });

        it("depthFunc is honored", () => {
            const { gl, m } = drawWithDepth({
                depthTest: true,
                depthFunc: "greater",
            });
            expect(m.depthFunc).toHaveBeenCalledWith(gl.GREATER);
        });

        it("depthTest: true + depthWrite: false → depthMask(false)", () => {
            const { gl, m } = drawWithDepth({
                depthTest: true,
                depthWrite: false,
            });
            expect(m.depthMask).toHaveBeenNthCalledWith(1, false);
            expectBaselineAfterDraw(gl);
        });

        it("depthWrite only → DEPTH_TEST on with ALWAYS", () => {
            const { gl, m } = drawWithDepth({ depthWrite: true });
            expect(m.enable).toHaveBeenCalledWith(gl.DEPTH_TEST);
            expect(m.depthFunc).toHaveBeenCalledWith(gl.ALWAYS);
            expect(m.depthMask).toHaveBeenNthCalledWith(1, true);
            expectBaselineAfterDraw(gl);
        });

        it("cull: back / front → CULL_FACE on with the face", () => {
            for (const cull of ["back", "front"] as const) {
                const { gl, m } = drawWithDepth({ cull });
                expect(m.enable).toHaveBeenCalledWith(gl.CULL_FACE);
                expect(m.cullFace).toHaveBeenCalledWith(
                    cull === "back" ? gl.BACK : gl.FRONT,
                );
                expect(m.enable).not.toHaveBeenCalledWith(gl.DEPTH_TEST);
                expectBaselineAfterDraw(gl);
            }
        });

        it("cull works on the canvas, which has no depth", () => {
            const { host, gl } = makeHost();
            host.setPhase("render");
            host.ctx.draw({ frag: FRAG, cull: "back" });
            expect(glMocks(gl).enable).toHaveBeenCalledWith(gl.CULL_FACE);
            expectBaselineAfterDraw(gl);
        });

        it("depth on a target without depth → warns once and skips depth", () => {
            const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
            const { host, gl } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget();
            host.ctx.draw({ frag: FRAG, target: rt, depthTest: true });
            host.ctx.draw({ frag: FRAG, depthWrite: true });
            host.ctx.draw({
                frag: FRAG,
                target: host.ctx.target,
                depthTest: true,
            });
            const m = glMocks(gl);
            expect(warn).toHaveBeenCalledTimes(1);
            expect(m.enable).not.toHaveBeenCalledWith(gl.DEPTH_TEST);
            expect(m.depthFunc).not.toHaveBeenCalled();
            warn.mockRestore();
        });

        it("blit leaves depth off", () => {
            const { host, gl } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({ depth: true });
            host.ctx.blit(host.ctx.createRenderTarget(), rt);
            const m = glMocks(gl);
            expect(m.enable).not.toHaveBeenCalledWith(gl.DEPTH_TEST);
            expect(m.depthMask).not.toHaveBeenCalled();
        });
    });

    describe("clear", () => {
        it("depth RT → clears color and depth to 1", () => {
            const { host, gl } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({ depth: true });
            host.ctx.clear(rt);
            const m = glMocks(gl);
            expect(m.clearDepth).toHaveBeenCalledWith(1);
            expect(m.clear).toHaveBeenCalledWith(
                gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT,
            );
        });

        it("RT without depth → color only", () => {
            const { host, gl } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget();
            host.ctx.clear(rt);
            expect(glMocks(gl).clear).toHaveBeenCalledWith(gl.COLOR_BUFFER_BIT);
            expect(glMocks(gl).clearDepth).not.toHaveBeenCalled();
        });

        it("depth: false → color only", () => {
            const { host, gl } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({ depth: true });
            host.ctx.clear(rt, { depth: false });
            expect(glMocks(gl).clear).toHaveBeenCalledWith(gl.COLOR_BUFFER_BIT);
        });

        it("color: false → depth only", () => {
            const { host, gl } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({ depth: true });
            host.ctx.clear(rt, { color: false });
            const m = glMocks(gl);
            expect(m.clear).toHaveBeenCalledWith(gl.DEPTH_BUFFER_BIT);
            expect(m.clearColor).not.toHaveBeenCalled();
        });

        it("both false → nothing", () => {
            const { host, gl } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({ depth: true });
            host.ctx.clear(rt, { color: false, depth: false });
            expect(glMocks(gl).clear).not.toHaveBeenCalled();
            expect(glMocks(gl).bindFramebuffer).not.toHaveBeenCalled();
        });

        it("persistent depth RT → both sides get color and depth", () => {
            const { host, gl } = makeHost();
            host.setPhase("render");
            const rt = host.ctx.createRenderTarget({
                persistent: true,
                depth: true,
            });
            host.ctx.clear(rt);
            const m = glMocks(gl);
            expect(m.clear).toHaveBeenCalledTimes(2);
            for (const call of m.clear.mock.calls) {
                expect(call[0]).toBe(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            }
            expect(backbuffers[0].swaps).toBe(2);
        });

        it("stage output → color only; color: false does nothing", () => {
            const { host, gl } = makeHost();
            host.setPhase("render");
            host.ctx.clear();
            const m = glMocks(gl);
            expect(m.clear).toHaveBeenCalledWith(gl.COLOR_BUFFER_BIT);
            m.clear.mockClear();
            host.ctx.clear(null, { color: false });
            expect(m.clear).not.toHaveBeenCalled();
        });
    });
});

// ---------------------------------------------------------------------------
// samples — multisampled targets resolve lazily
// ---------------------------------------------------------------------------

describe("EffectHost samples", () => {
    const FRAG = "void main(){}";

    function glMock(gl: WebGL2RenderingContext) {
        return gl as unknown as Record<string, ReturnType<typeof vi.fn>>;
    }

    it("passes samples 4 through; other values become 1", () => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const { host } = makeHost();
        host.ctx.createRenderTarget({ samples: 4 });
        host.ctx.createRenderTarget({ samples: 2 as unknown as 4 });
        host.ctx.createRenderTarget({ persistent: true, samples: 4 });
        expect(framebuffers[0].opts?.samples).toBe(4);
        expect(framebuffers[1].opts?.samples).toBe(1);
        expect(backbuffers[0].ctorArgs.opts?.samples).toBe(4);
    });

    it("invalid samples → 1, warns once", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const { host } = makeHost();
        host.ctx.createRenderTarget({ samples: 2 as unknown as 4 });
        host.ctx.createRenderTarget({ samples: 8 as unknown as 4 });
        host.ctx.createRenderTarget({ samples: 1 });
        host.ctx.createRenderTarget({ samples: 4 });
        expect(framebuffers.map((fb) => fb.opts?.samples)).toEqual([
            1, 1, 1, 4,
        ]);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0][0]).toContain("samples must be 1 or 4");
        warn.mockRestore();
    });

    it("draw marks the target dirty", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget({ samples: 4 });
        host.ctx.draw({ frag: FRAG, target: rt });
        expect(fbEvents).toEqual(["markDirty:fb"]);
    });

    it("sampling an RT resolves it before the draw framebuffer is bound", () => {
        const { host, gl } = makeHost();
        host.setPhase("render");
        const source = host.ctx.createRenderTarget({ samples: 4 });
        const target = host.ctx.createRenderTarget();
        const resolve = vi.spyOn(
            framebuffers[0] as { resolveColor: () => void },
            "resolveColor",
        );
        host.ctx.draw({ frag: FRAG, target, uniforms: { source } });
        expect(resolve).toHaveBeenCalledTimes(1);
        const bindOrder = glMock(gl).bindFramebuffer.mock.invocationCallOrder;
        expect(bindOrder.length).toBeGreaterThan(0);
        expect(resolve.mock.invocationCallOrder[0]).toBeLessThan(
            Math.min(...bindOrder),
        );
        expect(programs[0].uploads[0]["source"].value).toBe(
            framebuffers[0].texture,
        );
    });

    it("sampling depthTexture resolves depth", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget({ samples: 4, depth: true });
        const depth = rt.depthTexture as EffectTexture;
        host.ctx.draw({ frag: FRAG, uniforms: { depth } });
        expect(fbEvents).toEqual(["resolveDepth:fb"]);
    });

    it("clear marks the target dirty; persistent marks both sides", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget({ samples: 4 });
        host.ctx.clear(rt);
        expect(fbEvents).toEqual(["markDirty:fb"]);
        fbEvents.length = 0;
        const persistent = host.ctx.createRenderTarget({
            persistent: true,
            samples: 4,
        });
        host.ctx.clear(persistent);
        expect(fbEvents).toEqual([
            "markDirty:bb-target",
            "markDirty:bb-target",
        ]);
    });

    it("persistent: resolves the read side, which follows swaps", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget({
            persistent: true,
            samples: 4,
        });
        host.ctx.draw({ frag: FRAG, uniforms: { rt } });
        host.ctx.draw({ frag: FRAG, target: rt });
        host.ctx.draw({ frag: FRAG, uniforms: { rt } });
        expect(fbEvents).toEqual([
            "resolveColor:bb0",
            "markDirty:bb-target",
            "resolveColor:bb1",
        ]);
        expect(programs[0].uploads[0]["rt"].value).toBe(
            backbuffers[0].readSides[0].texture,
        );
        expect(programs[0].uploads[2]["rt"].value).toBe(
            backbuffers[0].readSides[1].texture,
        );
    });

    it("auto mipmaps: marks dirty before regenerating, before swap", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const rt = host.ctx.createRenderTarget({
            persistent: true,
            samples: 4,
            mipmap: true,
        });
        host.ctx.draw({ frag: FRAG, target: rt });
        expect(fbEvents).toEqual([
            "markDirty:bb-target",
            "generateMipmaps:bb-target",
        ]);
        expect(backbuffers[0].swaps).toBe(1);
    });
});

// ---------------------------------------------------------------------------
// blit — uvSrc copy helper
// ---------------------------------------------------------------------------

describe("EffectHost.blit", () => {
    function makeSource(host: EffectHost): EffectTexture {
        return host.ctx.wrapTexture({
            naturalWidth: 50,
            naturalHeight: 50,
        } as unknown as HTMLImageElement);
    }

    it("samples uvSrc and binds source as the `src` uniform", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const src = makeSource(host);
        host.ctx.blit(src);
        expect(programs).toHaveLength(1);
        expect(programs[0].frag).toMatch(/texture\(src, uvSrc\)/);
        expect(programs[0].uploads[0]["src"]).toBeDefined();
    });

    it("writes transparent outside the source instead of its edge pixels", () => {
        const { host } = makeHost();
        host.setPhase("render");
        host.ctx.blit(makeSource(host));
        expect(programs[0].frag).toMatch(
            /inside \? texture\(src, uvSrc\) : vec4\(0\.0\)/,
        );
    });

    it("defaults to ctx.target when target is omitted; explicit RT overrides", () => {
        const { host } = makeHost();
        host.setPhase("render");
        const src = makeSource(host);
        const rt = host.ctx.createRenderTarget({ persistent: true });
        host.ctx.blit(src, rt);
        expect(backbuffers[0].swaps).toBe(1);
        host.ctx.blit(src, rt, { swap: false });
        expect(backbuffers[0].swaps).toBe(1);
    });

    it("in update() phase is a no-op and warns once", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const { host } = makeHost();
        host.setPhase("update");
        const src = makeSource(host);
        host.ctx.blit(src);
        host.ctx.blit(src);
        expect(programs).toHaveLength(0);
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });
});

// ---------------------------------------------------------------------------
// onContextRestored
// ---------------------------------------------------------------------------

describe("EffectHost.onContextRestored", () => {
    it("returns the GLContext's unsub and auto-unsubs all subscriptions on dispose", () => {
        const gl = makeGlStub();
        const unsubs: Array<() => void> = [];
        const callbacks: Array<() => void> = [];
        const unsubSpies: Array<ReturnType<typeof vi.fn>> = [];
        const glCtx = {
            gl,
            addResource: () => {},
            removeResource: () => {},
            onContextRestored: (cb: () => void) => {
                callbacks.push(cb);
                const spy = vi.fn();
                unsubSpies.push(spy);
                unsubs.push(spy);
                return spy;
            },
        } as unknown as GLContext;
        const backend = makeBackend(glCtx);
        const host = new EffectHost(
            backend,
            1,
            {
                __brand: "EffectTexture",
                width: 1,
                height: 1,
            } as unknown as EffectTexture,
            { autoCrop: true, glslVersion: "300 es" },
            new ProgramCache(backend),
        );
        const returned = host.ctx.onContextRestored(() => {});
        expect(returned).toBe(unsubSpies[0]);
        host.ctx.onContextRestored(() => {});
        host.dispose();
        for (const s of unsubSpies) {
            expect(s).toHaveBeenCalledTimes(1);
        }
    });
});

// ---------------------------------------------------------------------------
// dispose
// ---------------------------------------------------------------------------

describe("EffectHost.setFrameState", () => {
    it("defaults enterProgress / leaveProgress to 0", () => {
        const { host } = makeHost();
        expect(host.ctx.enterProgress).toBe(0);
        expect(host.ctx.leaveProgress).toBe(0);
    });

    it("writes enterProgress / leaveProgress to ctx", () => {
        const { host } = makeHost();
        host.setFrameState({
            time: 0,
            deltaTime: 0,
            mouse: [0, 0],
            mouseViewport: [0, 0],
            intersection: 0,
            enterTime: 0,
            leaveTime: 0,
            enterProgress: 0.25,
            leaveProgress: 0.5,
            uniforms: {},
        });
        expect(host.ctx.enterProgress).toBe(0.25);
        expect(host.ctx.leaveProgress).toBe(0.5);
    });
});

describe("EffectHost.dispose", () => {
    it("releases owned Framebuffers / Backbuffers / Textures (not Programs — those live on the shared cache)", () => {
        const { host } = makeHost();
        host.setPhase("render");
        host.ctx.draw({ frag: "a" });
        host.ctx.draw({ frag: "b" });
        host.ctx.createRenderTarget();
        host.ctx.createRenderTarget({ persistent: true });
        host.ctx.wrapTexture({
            naturalWidth: 10,
            naturalHeight: 10,
        } as unknown as HTMLImageElement);
        expect(programs.length).toBeGreaterThanOrEqual(2);
        expect(framebuffers).toHaveLength(1);
        expect(backbuffers).toHaveLength(1);
        expect(textures.length).toBe(1);

        host.dispose();
        // Programs survive host disposal — they're owned by the
        // VFX-scoped ProgramCache and shared with other hosts.
        expect(programs.every((p) => !p.disposed)).toBe(true);
        expect(framebuffers.every((f) => f.disposed)).toBe(true);
        expect(backbuffers.every((b) => b.disposed)).toBe(true);
        expect(textures.every((t) => t.disposed)).toBe(true);
    });

    it("dispose is idempotent — double-dispose does not crash or re-dispose", () => {
        const { host } = makeHost();
        host.setPhase("render");
        host.ctx.draw({ frag: "a" });
        host.dispose();
        const disposedCount = programs.filter((p) => p.disposed).length;
        host.dispose();
        // Second dispose must not somehow "un-dispose" or re-enter
        // cleanup logic in a way that mutates counts.
        expect(programs.filter((p) => p.disposed).length).toBe(disposedCount);
    });
});

// ---------------------------------------------------------------------------
// resetState
// ---------------------------------------------------------------------------

describe("EffectHost.resetState", () => {
    /** GL stub where every method is a spy and every constant is its name. */
    function makeFullGlStub() {
        const fns = new Map<string, ReturnType<typeof vi.fn>>();
        const target = {
            drawingBufferWidth: 320,
            drawingBufferHeight: 240,
        } as Record<string, unknown>;
        return new Proxy(target, {
            get(t, prop: string) {
                if (prop in t) {
                    return t[prop];
                }
                if (/^[A-Z0-9_]+$/.test(prop)) {
                    return prop;
                }
                if (prop === "getParameter") {
                    let fn = fns.get(prop);
                    if (!fn) {
                        fn = vi.fn(() => 4);
                        fns.set(prop, fn);
                    }
                    return fn;
                }
                let fn = fns.get(prop);
                if (!fn) {
                    fn = vi.fn();
                    fns.set(prop, fn);
                }
                return fn;
            },
        }) as unknown as WebGL2RenderingContext & {
            [k: string]: ReturnType<typeof vi.fn>;
        };
    }

    function makeResetHost(opts: { lost?: boolean } = {}) {
        const gl = makeFullGlStub();
        const glCtx = {
            gl,
            isContextLost: opts.lost ?? false,
            addResource: () => {},
            removeResource: () => {},
            onContextRestored: () => () => {},
        } as unknown as GLContext;
        const backend = makeBackend(glCtx);
        const host = new EffectHost(
            backend,
            1,
            {
                __brand: "EffectTexture",
                width: 1,
                height: 1,
            } as unknown as EffectTexture,
            { autoCrop: true, glslVersion: "300 es" },
            new ProgramCache(backend),
        );
        host.setPhase("render");
        return { host, gl };
    }

    it("writes the pipeline baseline without querying state", () => {
        const { host, gl } = makeResetHost();
        host.ctx.resetState();

        expect(gl.bindFramebuffer).toHaveBeenCalledWith("FRAMEBUFFER", null);
        expect(gl.drawBuffers).toHaveBeenCalledWith(["BACK"]);
        expect(gl.viewport).toHaveBeenCalledWith(0, 0, 320, 240);
        for (const cap of [
            "DEPTH_TEST",
            "CULL_FACE",
            "STENCIL_TEST",
            "SCISSOR_TEST",
            "BLEND",
            "POLYGON_OFFSET_FILL",
            "RASTERIZER_DISCARD",
            "SAMPLE_ALPHA_TO_COVERAGE",
            "SAMPLE_COVERAGE",
        ]) {
            expect(gl.disable).toHaveBeenCalledWith(cap);
        }
        expect(gl.enable).not.toHaveBeenCalled();
        expect(gl.depthMask).toHaveBeenCalledWith(true);
        expect(gl.colorMask).toHaveBeenCalledWith(true, true, true, true);
        expect(gl.frontFace).toHaveBeenCalledWith("CCW");
        expect(gl.useProgram).toHaveBeenCalledWith(null);
        expect(gl.bindVertexArray).toHaveBeenCalledWith(null);
        expect(gl.bindBuffer).toHaveBeenCalledWith("ARRAY_BUFFER", null);
        expect(gl.bindBuffer).toHaveBeenCalledWith("PIXEL_UNPACK_BUFFER", null);
        expect(gl.pixelStorei).toHaveBeenCalledWith("UNPACK_ROW_LENGTH", 0);
        expect(gl.pixelStorei).toHaveBeenCalledWith(
            "UNPACK_FLIP_Y_WEBGL",
            false,
        );
        expect(gl.readBuffer).toHaveBeenCalledWith("BACK");
        expect(gl.depthFunc).toHaveBeenCalledWith("LESS");
        expect(gl.stencilMask).toHaveBeenCalledWith(0xffffffff);
        expect(gl.cullFace).toHaveBeenCalledWith("BACK");
        expect(gl.clearColor).toHaveBeenCalledWith(0, 0, 0, 0);
        expect(gl.bindTransformFeedback).toHaveBeenCalledWith(
            "TRANSFORM_FEEDBACK",
            null,
        );
        for (const target of [
            "PIXEL_PACK_BUFFER",
            "UNIFORM_BUFFER",
            "COPY_READ_BUFFER",
            "COPY_WRITE_BUFFER",
        ]) {
            expect(gl.bindBuffer).toHaveBeenCalledWith(target, null);
        }
        expect(gl.pixelStorei).toHaveBeenCalledWith(
            "UNPACK_COLORSPACE_CONVERSION_WEBGL",
            "BROWSER_DEFAULT_WEBGL",
        );
        for (const [param, value] of [
            ["UNPACK_PREMULTIPLY_ALPHA_WEBGL", false],
            ["UNPACK_ALIGNMENT", 4],
            ["UNPACK_IMAGE_HEIGHT", 0],
            ["UNPACK_SKIP_PIXELS", 0],
            ["UNPACK_SKIP_ROWS", 0],
            ["UNPACK_SKIP_IMAGES", 0],
            ["PACK_ALIGNMENT", 4],
            ["PACK_ROW_LENGTH", 0],
            ["PACK_SKIP_PIXELS", 0],
            ["PACK_SKIP_ROWS", 0],
        ] as const) {
            expect(gl.pixelStorei).toHaveBeenCalledWith(param, value);
        }
        // Only the one-time texture unit query.
        expect(gl.getParameter).toHaveBeenCalledTimes(1);
        expect(gl.getParameter).toHaveBeenCalledWith(
            "MAX_COMBINED_TEXTURE_IMAGE_UNITS",
        );
        expect(gl.activeTexture).toHaveBeenCalledWith("TEXTURE0");
        // Stub reports 4 units.
        expect(gl.bindSampler).toHaveBeenCalledTimes(4);
        for (let i = 0; i < 4; i++) {
            expect(gl.bindSampler).toHaveBeenCalledWith(i, null);
        }
    });

    it("queries the texture unit count only once", () => {
        const { host, gl } = makeResetHost();
        host.ctx.resetState();
        host.ctx.resetState();
        expect(gl.getParameter).toHaveBeenCalledTimes(1);
    });

    it("works outside render() too", () => {
        const { host, gl } = makeResetHost();
        host.setPhase("update");
        host.ctx.resetState();
        expect(gl.useProgram).toHaveBeenCalledWith(null);
    });

    it("is a no-op after dispose", () => {
        const { host, gl } = makeResetHost();
        const ctx = host.ctx;
        host.dispose();
        ctx.resetState();
        expect(gl.bindFramebuffer).not.toHaveBeenCalled();
        expect(gl.disable).not.toHaveBeenCalled();
    });

    it("survives an object spread of the context", () => {
        const { host, gl } = makeResetHost();
        const spread = { ...host.ctx };
        spread.resetState();
        expect(gl.useProgram).toHaveBeenCalledWith(null);
    });

    it("is a no-op while the context is lost", () => {
        const { host, gl } = makeResetHost({ lost: true });
        host.ctx.resetState();
        expect(gl.bindFramebuffer).not.toHaveBeenCalled();
        expect(gl.disable).not.toHaveBeenCalled();
    });
});

describe("EffectHost.draw with several targets", () => {
    const FRAG = "#version 300 es\nvoid main(){}";

    function setup(glslVersion?: "100" | "300 es") {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const { host, gl } = makeHost(glslVersion);
        host.setPhase("render");
        const m = gl as unknown as Record<string, ReturnType<typeof vi.fn>>;
        return { host, gl, m, warn };
    }

    function drawCount() {
        return programs.reduce((sum, p) => sum + p.useCount, 0);
    }

    describe("validation", () => {
        type Host = ReturnType<typeof setup>["host"];
        const cases: Array<{
            name: string;
            message: string;
            targets: (
                host: Host,
                persistent: ReturnType<Host["ctx"]["createRenderTarget"]>,
            ) => unknown[];
        }> = [
            {
                name: "empty array",
                message: "empty target array",
                targets: () => [],
            },
            {
                name: "null element",
                message: "can't contain null",
                targets: (_host, persistent) => [persistent, null],
            },
            {
                name: "ctx.target element",
                message: "can't contain ctx.target",
                targets: (host, persistent) => {
                    const output = host.ctx.createRenderTarget();
                    host.setOutput(output);
                    return [persistent, output];
                },
            },
            {
                name: "same target twice",
                message: "same target twice",
                targets: (_host, persistent) => [persistent, persistent],
            },
            {
                name: "different sizes",
                message: "same size",
                targets: (host, persistent) => [
                    persistent,
                    host.ctx.createRenderTarget({ size: [32, 16] }),
                ],
            },
            {
                name: "different samples",
                message: "same samples",
                targets: (host, persistent) => [
                    persistent,
                    host.ctx.createRenderTarget({ samples: 4 }),
                ],
            },
            {
                name: "more targets than MAX_DRAW_BUFFERS",
                message: "at most 4",
                targets: (host, persistent) => [
                    persistent,
                    ...Array.from({ length: 4 }, () =>
                        host.ctx.createRenderTarget(),
                    ),
                ],
            },
        ];

        for (const { name, message, targets } of cases) {
            it(`${name} → warns once, no draw, no swap`, () => {
                const { host, m, warn } = setup();
                const persistent = host.ctx.createRenderTarget({
                    persistent: true,
                });
                const target = targets(host, persistent) as never;
                host.ctx.draw({ frag: FRAG, target });
                host.ctx.draw({ frag: FRAG, target });
                expect(warn).toHaveBeenCalledTimes(1);
                expect(warn.mock.calls[0][0]).toContain(message);
                expect(drawCount()).toBe(0);
                expect(m.drawBuffers).not.toHaveBeenCalled();
                expect(backbuffers[0].swaps).toBe(0);
            });
        }

        it("GLSL 100 → warns once, no draw, no swap", () => {
            const { host, m, warn } = setup("100");
            const target = [
                host.ctx.createRenderTarget({ persistent: true }),
                host.ctx.createRenderTarget(),
            ];
            host.ctx.draw({ frag: "void main(){}", target });
            host.ctx.draw({ frag: "void main(){}", target });
            expect(warn).toHaveBeenCalledTimes(1);
            expect(warn.mock.calls[0][0]).toContain("GLSL 300 es");
            expect(drawCount()).toBe(0);
            expect(m.drawBuffers).not.toHaveBeenCalled();
            expect(backbuffers[0].swaps).toBe(0);
        });

        it("queries MAX_DRAW_BUFFERS once", () => {
            const { host, gl, m } = setup();
            const target = [
                host.ctx.createRenderTarget(),
                host.ctx.createRenderTarget(),
            ];
            host.ctx.draw({ frag: FRAG, target });
            host.ctx.draw({ frag: FRAG, target });
            const queries = m.getParameter.mock.calls.filter(
                (c) => c[0] === gl.MAX_DRAW_BUFFERS,
            );
            expect(queries).toHaveLength(1);
        });
    });

    it("length-1 array draws like a single target", () => {
        const { host, gl, m, warn } = setup();
        const rt = host.ctx.createRenderTarget({ persistent: true });
        host.ctx.draw({ frag: FRAG, target: [rt] });
        expect(m.bindFramebuffer).toHaveBeenLastCalledWith(
            gl.FRAMEBUFFER,
            backbuffers[0].writeSides[0].fbo,
        );
        expect(m.createFramebuffer).not.toHaveBeenCalled();
        expect(m.drawBuffers).not.toHaveBeenCalled();
        expect(drawCount()).toBe(1);
        expect(backbuffers[0].swaps).toBe(1);
        expect(warn).not.toHaveBeenCalled();
    });

    it("binds one FBO with every target attached, then draws once", () => {
        const { host, gl, m, warn } = setup();
        const target = [
            host.ctx.createRenderTarget({ size: [64, 32] }),
            host.ctx.createRenderTarget({ size: [64, 32] }),
            host.ctx.createRenderTarget({ size: [64, 32] }),
        ];
        host.ctx.draw({ frag: FRAG, target });
        const fbo = m.createFramebuffer.mock.results[0].value;
        expect(m.createFramebuffer).toHaveBeenCalledOnce();
        expect(m.bindFramebuffer).toHaveBeenLastCalledWith(gl.FRAMEBUFFER, fbo);
        expect(framebuffers.map((fb) => fb.colorAttachments)).toEqual([
            [0],
            [1],
            [2],
        ]);
        expect(m.drawBuffers).toHaveBeenCalledExactlyOnceWith([
            gl.COLOR_ATTACHMENT0,
            gl.COLOR_ATTACHMENT0 + 1,
            gl.COLOR_ATTACHMENT0 + 2,
        ]);
        expect(m.viewport).toHaveBeenLastCalledWith(0, 0, 64, 32);
        expect(m.disable).toHaveBeenCalledWith(gl.SCISSOR_TEST);
        expect(drawCount()).toBe(1);
        expect(fbEvents.filter((e) => e === "markDirty:fb")).toHaveLength(3);
        expect(warn).not.toHaveBeenCalled();
    });

    it("regenerates auto mipmaps on members that have them", () => {
        const { host } = setup();
        const target = [
            host.ctx.createRenderTarget({ mipmap: true }),
            host.ctx.createRenderTarget({ mipmap: "manual" }),
        ];
        host.ctx.draw({ frag: FRAG, target });
        expect(framebuffers[0].generateMipmapsCount).toBe(1);
        expect(framebuffers[1].generateMipmapsCount).toBe(0);
    });

    it("swaps persistent members; swap: false skips them", () => {
        const { host } = setup();
        const target = [
            host.ctx.createRenderTarget({ persistent: true }),
            host.ctx.createRenderTarget(),
            host.ctx.createRenderTarget({ persistent: true }),
        ];
        host.ctx.draw({ frag: FRAG, target });
        expect(backbuffers.map((bb) => bb.swaps)).toEqual([1, 1]);
        host.ctx.draw({ frag: FRAG, target, swap: false });
        expect(backbuffers.map((bb) => bb.swaps)).toEqual([1, 1]);
    });

    it("caches one FBO per write side and reuses them", () => {
        const { host, m } = setup();
        const target = [
            host.ctx.createRenderTarget({ persistent: true }),
            host.ctx.createRenderTarget({ persistent: true }),
        ];
        for (let frame = 0; frame < 4; frame++) {
            host.ctx.draw({ frag: FRAG, target });
        }
        expect(m.createFramebuffer).toHaveBeenCalledTimes(2);
        expect(m.drawBuffers).toHaveBeenCalledTimes(2);
        expect(drawCount()).toBe(4);
    });

    it("disposing a target deletes its cached FBOs", () => {
        const { host, m } = setup();
        const persistent = host.ctx.createRenderTarget({ persistent: true });
        const other = host.ctx.createRenderTarget();
        const unrelated = [
            host.ctx.createRenderTarget(),
            host.ctx.createRenderTarget(),
        ];
        host.ctx.draw({ frag: FRAG, target: [persistent, other] });
        host.ctx.draw({ frag: FRAG, target: [persistent, other] });
        host.ctx.draw({ frag: FRAG, target: unrelated });
        const created = m.createFramebuffer.mock.results.map((r) => r.value);
        expect(created).toHaveLength(3);
        persistent.dispose();
        expect(m.deleteFramebuffer.mock.calls.map((c) => c[0])).toEqual([
            created[0],
            created[1],
        ]);
        // A new set builds a new FBO.
        host.ctx.draw({ frag: FRAG, target: [other, unrelated[0]] });
        expect(m.createFramebuffer).toHaveBeenCalledTimes(4);
    });

    it("host dispose deletes every cached FBO", () => {
        const { host, m } = setup();
        const a = host.ctx.createRenderTarget();
        const b = host.ctx.createRenderTarget();
        host.ctx.draw({ frag: FRAG, target: [a, b] });
        host.ctx.draw({ frag: FRAG, target: [b, a] });
        host.dispose();
        expect(m.deleteFramebuffer.mock.calls.map((c) => c[0])).toEqual(
            m.createFramebuffer.mock.results.map((r) => r.value),
        );
    });

    describe("depth", () => {
        it("several depth targets → warns once, attaches the first", () => {
            const { host, gl, m, warn } = setup();
            const target = [
                host.ctx.createRenderTarget(),
                host.ctx.createRenderTarget({ depth: true }),
                host.ctx.createRenderTarget({ depth: true }),
            ];
            host.ctx.draw({ frag: FRAG, target, depthTest: true });
            host.ctx.draw({ frag: FRAG, target, depthTest: true });
            expect(warn).toHaveBeenCalledTimes(1);
            expect(warn.mock.calls[0][0]).toContain(
                "several targets with depth",
            );
            expect(framebuffers.map((fb) => fb.depthAttachCount)).toEqual([
                0, 1, 0,
            ]);
            expect(m.enable).toHaveBeenCalledWith(gl.DEPTH_TEST);
            expect(drawCount()).toBe(2);
        });

        it("several depth targets without depth options → no warning", () => {
            const { host, warn } = setup();
            const target = [
                host.ctx.createRenderTarget({ depth: true }),
                host.ctx.createRenderTarget({ depth: true }),
            ];
            host.ctx.draw({ frag: FRAG, target });
            expect(warn).not.toHaveBeenCalled();
            expect(drawCount()).toBe(1);
        });

        it("several depth targets with depthWrite only → warns", () => {
            const { host, warn } = setup();
            const target = [
                host.ctx.createRenderTarget({ depth: true }),
                host.ctx.createRenderTarget({ depth: true }),
            ];
            host.ctx.draw({ frag: FRAG, target, depthWrite: true });
            expect(warn).toHaveBeenCalledTimes(1);
        });

        it("depthTest works with one depth target", () => {
            const { host, gl, m, warn } = setup();
            const target = [
                host.ctx.createRenderTarget(),
                host.ctx.createRenderTarget({ depth: true }),
            ];
            host.ctx.draw({ frag: FRAG, target, depthTest: true });
            expect(framebuffers[1].depthAttachCount).toBe(1);
            expect(m.enable).toHaveBeenCalledWith(gl.DEPTH_TEST);
            expect(warn).not.toHaveBeenCalled();
        });

        it("depthTest without a depth target → existing warning, depth off", () => {
            const { host, gl, m, warn } = setup();
            const target = [
                host.ctx.createRenderTarget(),
                host.ctx.createRenderTarget(),
            ];
            host.ctx.draw({ frag: FRAG, target, depthTest: true });
            expect(warn).toHaveBeenCalledTimes(1);
            expect(warn.mock.calls[0][0]).toContain(
                "depthTest / depthWrite needs a target created with depth: true",
            );
            expect(m.enable).not.toHaveBeenCalledWith(gl.DEPTH_TEST);
            expect(drawCount()).toBe(1);
        });
    });
});

describe("EffectHost.readPixels", () => {
    it("reads the framebuffer of a plain render target, rows top-down", async () => {
        const { host } = makeHost();
        const rt = host.ctx.createRenderTarget({ size: [1, 2] });
        const read = host.ctx.readPixels(rt);
        expect(pixelReads).toHaveLength(1);
        expect(pixelReads[0].fb).toBe(framebuffers[0]);
        // GL reads bottom-up; the backend asks for the flip.
        expect(pixelReads[0].opts).toEqual({ flipY: true });
        const topDown = new Uint8Array([1, 1, 1, 1, 2, 2, 2, 2]);
        pixelReads[0].resolve(topDown);
        expect(await read).toBe(topDown);
    });

    it("reads the side last written of a persistent target", () => {
        const { host } = makeHost();
        const rt = host.ctx.createRenderTarget({ persistent: true });
        const bb = backbuffers[0];
        void host.ctx.readPixels(rt);
        expect(pixelReads[0].fb).toBe(bb.readSides[0]);
        host.setPhase("render");
        host.ctx.draw({ frag: "void main(){}", target: rt });
        expect(bb.swaps).toBe(1);
        void host.ctx.readPixels(rt);
        expect(pixelReads[1].fb).toBe(bb.readSides[1]);
    });

    it("resolves with the read's pixels", async () => {
        const { host } = makeHost();
        const rt = host.ctx.createRenderTarget();
        const p = host.ctx.readPixels(rt);
        pixelReads[0].resolve();
        await expect(p).resolves.toBeInstanceOf(Uint8Array);
    });

    it("rejects pending reads on dispose, and reads after it", async () => {
        const { host } = makeHost();
        const rt = host.ctx.createRenderTarget();
        const done = host.ctx.readPixels(rt);
        pixelReads[0].resolve();
        const pending = host.ctx.readPixels(rt);
        host.dispose();
        await expect(done).resolves.toBeDefined();
        await expect(pending).rejects.toThrow("disposed");
        await expect(host.ctx.readPixels(rt)).rejects.toThrow("disposed");
        expect(pixelReads).toHaveLength(2);
        expect(lostCbs).toHaveLength(0);
    });

    it("rejects pending reads when the context is lost", async () => {
        const { host, glCtx } = makeHost();
        const rt = host.ctx.createRenderTarget();
        const pending = host.ctx.readPixels(rt);
        expect(lostCbs).toHaveLength(1);
        const second = host.ctx.readPixels(rt);
        expect(lostCbs).toHaveLength(1);
        for (const cb of lostCbs) {
            cb();
        }
        await expect(pending).rejects.toThrow("context was lost");
        await expect(second).rejects.toThrow("context was lost");
        (glCtx as { isContextLost: boolean }).isContextLost = true;
        await expect(host.ctx.readPixels(rt)).rejects.toThrow(
            "context is lost",
        );
        expect(pixelReads).toHaveLength(2);
    });
});

describe("EffectHost on WebGL: prepare and backend", () => {
    it("prepare is always ready and compiles nothing", () => {
        const { host } = makeHost();
        host.setPhase("init");
        expect(host.ctx.prepare({ frag: "void main(){}", wgsl: "x" })).toBe(
            true,
        );
        expect(host.declaredReady()).toBe(true);
        expect(programs).toHaveLength(0);
    });

    it("throws when GLSL is missing", () => {
        const { host } = makeHost();
        expect(() => host.ctx.prepare({ wgsl: "x" })).toThrow(/needs `frag`/);
        host.setPhase("render");
        expect(() => host.ctx.draw({ wgsl: "x" })).toThrow(/needs `frag`/);
    });

    it("reports the backend and keeps ctx.gl a plain property", () => {
        const { host, glCtx } = makeHost();
        expect(host.ctx.backend).toBe("webgl");
        expect({ ...host.ctx }.gl).toBe(glCtx.gl);
    });
});

describe("EffectHost.createDataTexture", () => {
    it("creates a texture from the data, nearest by default, and re-uploads on update()", () => {
        const { host } = makeHost();
        const data = new Float32Array(2 * 3 * 4);
        const tex = host.ctx.createDataTexture(data, {
            size: [2, 3],
            wrap: ["repeat", "clamp"],
        });
        expect(tex.width).toBe(2);
        expect(tex.height).toBe(3);
        const call = textureCtorCalls.at(-1) as unknown as {
            opts: { data: unknown };
        };
        expect(call.opts.data).toEqual({
            data,
            width: 2,
            height: 3,
            format: "rgba32f",
            levels: [],
            wrap: ["repeat", "clamp"],
            keep: true,
        });
        const texture = textures.at(-1) as unknown as {
            minFilter: string;
            wrapS: string;
            wrapT: string;
            needsUpdate: boolean;
            disposed: boolean;
        };
        expect(texture.minFilter).toBe("nearest");
        expect([texture.wrapS, texture.wrapT]).toEqual(["repeat", "clamp"]);
        texture.needsUpdate = false;
        tex.update();
        expect(texture.needsUpdate).toBe(true);
        tex.dispose();
        expect(texture.disposed).toBe(true);
    });

    it("drops the data with keepData: false, and update() throws", () => {
        const { host } = makeHost();
        const tex = host.ctx.createDataTexture(new Float32Array(4), {
            size: [1, 1],
            keepData: false,
        });
        const call = textureCtorCalls.at(-1) as unknown as {
            opts: { data: { keep: boolean } };
        };
        expect(call.opts.data.keep).toBe(false);
        // The WebGL backend uploads at once and lets go of the array.
        const texture = textures.at(-1) as unknown as {
            data: unknown;
            uploads: number;
        };
        expect(texture.uploads).toBe(1);
        expect(texture.data).toBeNull();
        expect(() => tex.update()).toThrow(/keepData: false/);
    });

    it("picks rgba8 for bytes and checks the array type and length", () => {
        const { host } = makeHost();
        host.ctx.createDataTexture(new Uint8Array(4), { size: [1, 1] });
        expect(
            (
                textureCtorCalls.at(-1) as unknown as {
                    opts: { data: { format: string } };
                }
            ).opts.data.format,
        ).toBe("rgba8");
        expect(() =>
            host.ctx.createDataTexture(new Uint8Array(4), {
                size: [1, 1],
                format: "rgba16f",
            }),
        ).toThrow(/takes a Float32Array/);
        expect(() =>
            host.ctx.createDataTexture(new Float32Array(4), {
                size: [1, 1],
                format: "rgba8",
            }),
        ).toThrow(/takes a Uint8Array/);
        expect(() =>
            host.ctx.createDataTexture(new Float32Array(7), { size: [2, 1] }),
        ).toThrow(/needs 8 values; got 7/);
        expect(() =>
            host.ctx.createDataTexture(new Float32Array(16), {
                size: [4, 1],
                mipmaps: [new Float32Array(8), new Float32Array(3)],
            }),
        ).toThrow(/mip level 2 needs a Float32Array of 4 values/);
        expect(() =>
            host.ctx.createDataTexture(new Float32Array(16), {
                size: [4, 1],
                mipmaps: [new Float32Array(8), new Float32Array(4)],
            }),
        ).not.toThrow();
    });
});
