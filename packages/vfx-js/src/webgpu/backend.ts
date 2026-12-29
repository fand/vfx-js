import type {
    Backend,
    BackendCapabilities,
    BackendGeometry,
    BackendProgram,
    BackendRenderTarget,
    BackendTargetGroup,
    BackendTexture,
    BlendMode,
    ClearCommand,
    CullMode,
    DataTextureDesc,
    DataTextureFormat,
    DepthFunc,
    DrawCommand,
    DrawState,
    PendingRead,
    PipelineOpts,
    PixelRect,
    RenderTargetFormat,
    RenderTargetOpts,
    ShaderSource,
    TargetFormat,
    TextureFilter,
    TextureSource,
    TextureWrap,
} from "../backend.js";
import type { EffectGeometry } from "../types.js";
import {
    attributeBytes,
    type GeometryLayout,
    geometryLayout,
    padTo4,
} from "./geometry.js";
import {
    bytesPerTexel,
    floatToHalf,
    GPUPixelRead,
    unpackRows,
} from "./read-pixels.js";
import {
    WGSL_CLEAR_FRAGMENT,
    WGSL_DEPTH_RESOLVE,
    WGSL_MIP_BLIT,
    WGSL_MSAA_RESTORE,
    WGSL_VERTEX,
    WGSL_VERTEX_INPUT_SIZE,
} from "./shaders.js";
import {
    packUniforms,
    reflectVertex,
    reflectWgsl,
    samplerTextureName,
    VERTEX_WRAPPER_ENTRY,
    type VertexEntry,
    type WgslBindings,
    wrapVertexEntry,
} from "./wgsl.js";

// WebGPU flag values. TypeScript's DOM lib types the API but not these globals.
const TextureUsage = {
    COPY_SRC: 0x01,
    COPY_DST: 0x02,
    TEXTURE_BINDING: 0x04,
    RENDER_ATTACHMENT: 0x10,
} as const;
const BufferUsage = {
    MAP_READ: 0x01,
    COPY_DST: 0x08,
    INDEX: 0x10,
    VERTEX: 0x20,
    UNIFORM: 0x40,
} as const;
const VERTEX_STAGE = 0x1;
const FRAGMENT_STAGE = 0x2;

const IDENTITY_RECT = [0, 0, 1, 1];

// Format of textures uploaded from images, videos and canvases.
const TEXTURE_FORMAT: GPUTextureFormat = "rgba8unorm";

// WebGL targets use DEPTH_COMPONENT24.
const DEPTH_FORMAT: GPUTextureFormat = "depth24plus";

const GPU_FORMATS: Record<RenderTargetFormat, GPUTextureFormat> = {
    rgba8: "rgba8unorm",
    r16f: "r16float",
    rg16f: "rg16float",
    rgba16f: "rgba16float",
    rgba32f: "rgba32float",
    rg32f: "rg32float",
};

const DATA_FORMATS: Record<DataTextureFormat, GPUTextureFormat> = {
    rgba8: "rgba8unorm",
    rgba16f: "rgba16float",
    rgba32f: "rgba32float",
};

const DEPTH_COMPARE: Record<DepthFunc, GPUCompareFunction> = {
    never: "never",
    less: "less",
    equal: "equal",
    lequal: "less-equal",
    greater: "greater",
    notequal: "not-equal",
    gequal: "greater-equal",
    always: "always",
};

// Tries to get a device back after a loss, 100 ms apart and doubling.
const RESTORE_ATTEMPTS = 6;

// Optional features that 32-bit float targets need.
const FLOAT32_FEATURES: GPUFeatureName[] = [
    "float32-filterable",
    "float32-blendable",
];

// Uniforms the player always passes; a shader may leave them out.
const BUILTIN_UNIFORMS = new Set([
    "src",
    "resolution",
    "offset",
    "viewport",
    "time",
    "mouse",
    "enterTime",
    "leaveTime",
    "enterProgress",
    "leaveProgress",
    "intersection",
    "autoCrop",
    "backbuffer",
    "passIndex",
    "contentRectUv",
    "srcRectUv",
    "vfxOffsetHeight",
]);

function isFloat32(format: TargetFormat): boolean {
    return format === "rgba32f" || format === "rg32f";
}

function hasFloat32(device: GPUDevice): boolean {
    return FLOAT32_FEATURES.every((f) => device.features.has(f));
}

function unsupported(feature: string): Error {
    return new Error(
        `[VFX-JS] ${feature} is not supported on the WebGPU backend yet.`,
    );
}

function sourceSize(src: TextureSource): [number, number] {
    if (
        typeof HTMLImageElement !== "undefined" &&
        src instanceof HTMLImageElement
    ) {
        return [src.naturalWidth, src.naturalHeight];
    }
    if (
        typeof HTMLVideoElement !== "undefined" &&
        src instanceof HTMLVideoElement
    ) {
        return [src.videoWidth, src.videoHeight];
    }
    return [src.width, src.height];
}

function snap(v: number): number {
    const r = Math.round(v);
    return Math.abs(v - r) < 1e-6 ? r : v;
}

/**
 * The pixels WebGL covers for a viewport: it truncates the bottom-left rect
 * to integers. Snapping the same way keeps both backends on the same pixels.
 */
function webglViewport(rect: PixelRect, height: number): PixelRect {
    const w = Math.trunc(snap(rect.w));
    const h = Math.trunc(snap(rect.h));
    const bottom = Math.trunc(snap(height - rect.y - rect.h));
    return { x: Math.trunc(snap(rect.x)), y: height - bottom - h, w, h };
}

function addressMode(wrap: TextureWrap): GPUAddressMode {
    if (wrap === "repeat") {
        return "repeat";
    }
    if (wrap === "mirror") {
        return "mirror-repeat";
    }
    return "clamp-to-edge";
}

function blendState(mode: BlendMode): GPUBlendState | undefined {
    const add = (
        srcFactor: GPUBlendFactor,
        dstFactor: GPUBlendFactor,
    ): GPUBlendComponent => ({ operation: "add", srcFactor, dstFactor });
    switch (mode) {
        case "none":
            return undefined;
        case "premultiplied":
            return {
                color: add("one", "one-minus-src-alpha"),
                alpha: add("one", "one-minus-src-alpha"),
            };
        case "additive":
            return { color: add("one", "one"), alpha: add("one", "one") };
        case "normal":
            return {
                color: add("src-alpha", "one-minus-src-alpha"),
                alpha: add("one", "one-minus-src-alpha"),
            };
    }
}

function mipLevels(width: number, height: number): number {
    return Math.floor(Math.log2(Math.max(width, height))) + 1;
}

/** @internal */
class GPUTextureHandle implements BackendTexture {
    source: TextureSource | null;
    wrapS: TextureWrap = "clamp";
    wrapT: TextureWrap = "clamp";
    minFilter: TextureFilter = "linear";
    magFilter: TextureFilter = "linear";
    premultiplyAlpha = false;
    needsUpdate = true;

    readonly backend: WebGPUBackend;

    /** Typed data to upload, for a data texture. */
    data: DataTextureDesc | null = null;

    /** A depth texture: bound for `textureLoad` only. */
    depth = false;

    /** The render target whose color or depth this is. */
    owner: GPURenderTargetHandle | null = null;

    /** Null for a render target's color texture, whose storage it owns. */
    gpu: GPUTexture | null = null;
    view: GPUTextureView | null = null;
    width = 0;
    height = 0;

    constructor(backend: WebGPUBackend, source: TextureSource | null) {
        this.backend = backend;
        this.source = source;
    }

    dispose(): void {
        this.backend.releaseTexture(this);
    }
}

/** @internal */
class GPURenderTargetHandle implements BackendRenderTarget {
    width: number;
    height: number;
    readonly samples: 1 | 4;
    readonly format: TargetFormat;
    readonly mipmap: boolean;
    readonly texture: GPUTextureHandle;
    readonly depthTexture: GPUTextureHandle | null;

    /** Level 0 of {@link texture}, drawn into or resolved into. */
    renderView: GPUTextureView | null = null;

    /** Multisampled color, drawn into when `samples` is 4. */
    msaa: GPUTexture | null = null;
    msaaView: GPUTextureView | null = null;

    /** Depth drawn into: multisampled when `samples` is 4. */
    depth: GPUTexture | null = null;
    depthView: GPUTextureView | null = null;

    /** The multisampled depth changed since the last resolve. */
    depthDirty = false;

    /** The last pass discarded the multisampled color; the texture holds the resolved picture. */
    msaaLost = false;

    /** The frame of the last pass that loaded the multisampled color; -1 before the first pass. */
    msaaLoadFrame = -1;

    readonly #backend: WebGPUBackend;

    constructor(
        backend: WebGPUBackend,
        width: number,
        height: number,
        format: TargetFormat,
        opts: { samples: 1 | 4; mipmap: boolean; depth: boolean },
    ) {
        this.#backend = backend;
        this.width = Math.max(1, Math.floor(width));
        this.height = Math.max(1, Math.floor(height));
        this.format = format;
        this.samples = opts.samples;
        this.mipmap = opts.mipmap;
        this.texture = new GPUTextureHandle(backend, null);
        this.texture.needsUpdate = false;
        this.texture.owner = this;
        if (opts.depth) {
            const depth = new GPUTextureHandle(backend, null);
            depth.needsUpdate = false;
            depth.depth = true;
            depth.owner = this;
            depth.minFilter = "nearest";
            depth.magFilter = "nearest";
            this.depthTexture = depth;
        } else {
            this.depthTexture = null;
        }
    }

    setSize(width: number, height: number): void {
        const w = Math.max(1, Math.floor(width));
        const h = Math.max(1, Math.floor(height));
        if (w === this.width && h === this.height) {
            return;
        }
        this.width = w;
        this.height = h;
        this.#backend.allocateTarget(this);
    }

    // Each pass resolves multisampled color into the texture.
    resolveColor(): void {}

    resolveDepth(): boolean {
        return this.#backend.resolveDepth(this);
    }

    generateMipmaps(): boolean {
        return this.#backend.generateMipmaps(this);
    }

    dispose(): void {
        this.#backend.releaseTarget(this);
    }
}

/** @internal */
class GPUTargetGroup implements BackendTargetGroup {
    readonly members: readonly GPURenderTargetHandle[];
    readonly depthSource: GPURenderTargetHandle | null;

    constructor(
        members: readonly GPURenderTargetHandle[],
        depthSource: GPURenderTargetHandle | null,
    ) {
        this.members = members;
        this.depthSource = depthSource;
    }

    get width(): number {
        return this.members[0].width;
    }

    get height(): number {
        return this.members[0].height;
    }

    // Members stay owned by the caller.
    dispose(): void {}
}

type PipelineState = { pipeline: GPURenderPipeline | null; failed: boolean };

/** Compiled user shader, shared by every program with the same code. */
type ShaderEntry = {
    code: string;
    bindings: WgslBindings;
    /** The module's `@vertex`, or null when the library supplies the vertex stage. */
    vertex: VertexEntry | null;
    /** Textures read with a sampler; the rest bind as unfilterable. */
    sampled: Set<string>;
    module: GPUShaderModule;
    pipelineLayout: GPUPipelineLayout;
    bindGroupLayout: GPUBindGroupLayout;
    pipelines: Map<string, PipelineState>;
    warned: Set<string>;
};

/** @internal */
class GPUProgramHandle implements BackendProgram {
    readonly entry: ShaderEntry;

    constructor(entry: ShaderEntry) {
        this.entry = entry;
    }

    // Shader entries are cached by code for the life of the backend.
    dispose(): void {}
}

/** Vertex and index buffers of one geometry, for one program. @internal */
class GPUGeometryHandle implements BackendGeometry {
    readonly layout: GeometryLayout;
    readonly source: EffectGeometry;
    buffers: GPUBuffer[] = [];
    index: GPUBuffer | null = null;
    readonly #backend: WebGPUBackend;

    constructor(
        backend: WebGPUBackend,
        source: EffectGeometry,
        layout: GeometryLayout,
    ) {
        this.#backend = backend;
        this.source = source;
        this.layout = layout;
    }

    dispose(): void {
        this.#backend.releaseGeometry(this);
    }
}

/** Pipeline state a draw needs beyond program, blend and formats. */
type PipelineKey = {
    samples: 1 | 4;
    depth: { write: boolean; compare: GPUCompareFunction } | null;
    cull: CullMode;
    layout: GeometryLayout | null;
};

type Device = {
    adapter: GPUAdapter;
    device: GPUDevice;
    vertexModule: GPUShaderModule;

    /** Group 1, read by the vertex stage. */
    vertexLayout: GPUBindGroupLayout;
    canvasFormat: GPUTextureFormat;
};

/** One color attachment of a draw or clear. */
type Attachment = {
    view: GPUTextureView;
    resolveTarget?: GPUTextureView;
    width: number;
    height: number;
    format: GPUTextureFormat;
};

/** A readback recorded in the open batch: encoded again if the batch is dropped. */
type BatchRead = {
    read: GPUPixelRead;
    target: GPURenderTargetHandle;
    encode: (e: GPUCommandEncoder) => void;
};

/** A whole-target clear not encoded yet. The next pass into the target loads it as a clear. */
type PendingClear = {
    color: Attachment | null;
    depthView: GPUTextureView | null;
    /** Made in the open batch, so dropped with it. */
    inBatch: boolean;
};

/** The render pass left open, so the next draw into the same attachments joins it. */
type OpenPass = {
    encoder: GPUCommandEncoder;
    pass: GPURenderPassEncoder;
    views: GPUTextureView[];
    depthView: GPUTextureView | null;
    scissored: boolean;
};

const CLEAR_COLOR = { r: 0, g: 0, b: 0, a: 0 };

// A multisampled target that no pass loaded for this many frames drops its samples at the end of each pass.
const MSAA_KEEP_FRAMES = 2;

async function requestDevice(context: GPUCanvasContext): Promise<Device> {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
        throw new Error("[VFX-JS] WebGPU found no GPU adapter.");
    }
    const device = await adapter.requestDevice({
        requiredFeatures: FLOAT32_FEATURES.filter((f) =>
            adapter.features.has(f),
        ),
        // The default limit is 8192, half of what WebGL gets on most GPUs.
        requiredLimits: adapter.limits
            ? { maxTextureDimension2D: adapter.limits.maxTextureDimension2D }
            : undefined,
    });
    // The preferred format lets the browser show the canvas without a copy.
    const canvasFormat = navigator.gpu.getPreferredCanvasFormat();
    context.configure({
        device,
        format: canvasFormat,
        alphaMode: "premultiplied",
    });
    const vertexModule = device.createShaderModule({ code: WGSL_VERTEX });
    const vertexLayout = device.createBindGroupLayout({
        entries: [
            {
                binding: 0,
                visibility: VERTEX_STAGE,
                buffer: { type: "uniform" },
            },
        ],
    });
    return { adapter, device, vertexModule, vertexLayout, canvasFormat };
}

/**
 * Create a WebGPU backend on `canvas`.
 * Rejects when WebGPU or a GPU device is not available.
 * @internal
 */
export async function createWebGPUBackend(
    canvas: HTMLCanvasElement,
): Promise<WebGPUBackend> {
    if (typeof navigator === "undefined" || !navigator.gpu) {
        throw new Error("[VFX-JS] WebGPU is not available in this browser.");
    }
    const context = canvas.getContext("webgpu") as GPUCanvasContext | null;
    if (!context) {
        throw new Error("[VFX-JS] Failed to get a WebGPU canvas context.");
    }
    return new WebGPUBackend(canvas, context, await requestDevice(context));
}

/**
 * {@link Backend} over WebGPU. Experimental.
 *
 * WGSL sees WebGPU's top-left origin: textures store the top row first,
 * and draws go straight to the canvas.
 * The renderer's rects and uniforms are top-left too, so they pass as they are.
 * @internal
 */
export class WebGPUBackend implements Backend {
    readonly shaderLanguage = "wgsl";
    readonly webgl = undefined;

    #canvas: HTMLCanvasElement;
    #context: GPUCanvasContext;
    #gpu: Device;
    #float32: boolean;
    #isLost = false;
    #disposed = false;
    #warnedSamples = false;
    #onLost = new Set<() => void>();
    #onRestored = new Set<() => void>();

    #textures = new Set<GPUTextureHandle>();
    #targets = new Set<GPURenderTargetHandle>();
    #geometries = new Set<GPUGeometryHandle>();
    #shaders = new Map<string, ShaderEntry>();
    #samplers = new Map<string, GPUSampler>();
    #uniformBuffers = new Map<number, { buffers: GPUBuffer[]; used: number }>();
    #emptyTexture: GPUTextureHandle;
    #clearProgram: GPUProgramHandle | null = null;

    /** Internal pipelines (mip blits by format, the depth resolve), built async. */
    #internal = new Map<string, PipelineState>();
    #encoder: GPUCommandEncoder | null = null;
    #inFrame = false;

    /** Open between beginBatch() and endBatch(). */
    #batch: {
        encoder: GPUCommandEncoder | null;
        reads: BatchRead[];
        /** Undoes this batch's changes to pending clears and sample state when it is dropped. */
        undo: (() => void)[];
    } | null = null;

    #pass: OpenPass | null = null;
    #pending = new Map<GPURenderTargetHandle | null, PendingClear>();
    #frame = 0;

    /** Finished work of this frame, submitted in order at endFrame(). */
    #commandBuffers: GPUCommandBuffer[] = [];

    /** Reads whose copy goes out with this frame's submit. */
    #readsToMap: GPUPixelRead[] = [];

    /** The canvas texture of the current frame. */
    #canvasTexture: GPUTexture | null = null;
    #canvasView: GPUTextureView | null = null;

    // Freed after the frame that may still use them is submitted.
    #garbage: (GPUTexture | GPUBuffer)[] = [];

    constructor(
        canvas: HTMLCanvasElement,
        context: GPUCanvasContext,
        gpu: Device,
    ) {
        this.#canvas = canvas;
        this.#context = context;
        this.#gpu = gpu;
        this.#float32 = hasFloat32(gpu.device);
        this.#emptyTexture = this.createTexture() as GPUTextureHandle;
        this.#watchLoss();
    }

    get maxTextureSize(): number {
        return this.#gpu.device.limits.maxTextureDimension2D;
    }

    get maxDrawTargets(): number {
        return this.#gpu.device.limits.maxColorAttachments;
    }

    get capabilities(): BackendCapabilities {
        const features = this.#gpu.device.features;
        const info = this.#gpu.adapter.info as GPUAdapterInfo | undefined;
        return {
            maxTextureSize: this.maxTextureSize,
            maxDrawTargets: this.maxDrawTargets,
            float32Filterable: features.has("float32-filterable"),
            float32Blendable: features.has("float32-blendable"),
            renderer: info
                ? info.description ||
                  `${info.vendor} ${info.architecture}`.trim()
                : "",
        };
    }

    get isLost(): boolean {
        return this.#isLost;
    }

    get quad(): BackendGeometry {
        throw unsupported("The quad geometry handle");
    }

    setSize(width: number, height: number, pixelRatio: number): void {
        const w = Math.floor(width * pixelRatio);
        const h = Math.floor(height * pixelRatio);
        if (this.#canvas.width !== w || this.#canvas.height !== h) {
            this.#canvas.width = w;
            this.#canvas.height = h;
        }
    }

    onLost(cb: () => void): () => void {
        this.#onLost.add(cb);
        return () => this.#onLost.delete(cb);
    }

    onRestored(cb: () => void): () => void {
        this.#onRestored.add(cb);
        return () => this.#onRestored.delete(cb);
    }

    createTexture(source?: TextureSource): BackendTexture {
        const texture = new GPUTextureHandle(this, source ?? null);
        this.#textures.add(texture);
        this.#allocateTexture(texture, 1, 1);
        if (!source) {
            texture.needsUpdate = false;
        }
        return texture;
    }

    createDataTexture(
        desc: DataTextureDesc,
        filter: TextureFilter,
    ): BackendTexture {
        if (
            desc.format === "rgba32f" &&
            filter === "linear" &&
            !this.#gpu.device.features.has("float32-filterable")
        ) {
            throw new Error(
                "[VFX-JS] Linear rgba32f data textures need the WebGPU feature float32-filterable. Use rgba16f or nearest.",
            );
        }
        const texture = new GPUTextureHandle(this, null);
        texture.data = desc;
        texture.minFilter = filter;
        texture.magFilter = filter;
        [texture.wrapS, texture.wrapT] = desc.wrap ?? ["clamp", "clamp"];
        this.#textures.add(texture);
        this.#upload(texture, true);
        if (desc.keep === false) {
            texture.data = null;
        }
        return texture;
    }

    uploadTexture(texture: BackendTexture): void {
        this.#upload(texture as GPUTextureHandle, true);
    }

    ownsTexture(texture: BackendTexture): boolean {
        return texture instanceof GPUTextureHandle && texture.backend === this;
    }

    // Fixed at creation, so targets and prepared pipelines agree after a restore.
    // 32-bit float can't take 4 samples on WebGPU, as on most WebGL GPUs.
    floatFormat(samples: 1 | 4 = 1): RenderTargetFormat {
        return this.#float32 && samples === 1 ? "rgba32f" : "rgba16f";
    }

    createRenderTarget(
        width: number,
        height: number,
        opts: RenderTargetOpts = {},
    ): BackendRenderTarget {
        const format = opts.format ?? "rgba8";
        // Shaders sample every texture with a filtering sampler.
        if (isFloat32(format) && !this.#float32) {
            throw new Error(
                `[VFX-JS] ${format} render targets need the WebGPU features ${FLOAT32_FEATURES.join(" and ")}.`,
            );
        }
        let samples: 1 | 4 = opts.samples === 4 ? 4 : 1;
        if (samples === 4 && isFloat32(format)) {
            samples = 1;
            if (!this.#warnedSamples) {
                this.#warnedSamples = true;
                console.warn(
                    "[VFX-JS] This GPU can't use samples: 4 for this render target format; using samples: 1.",
                );
            }
        }
        const target = new GPURenderTargetHandle(this, width, height, format, {
            samples,
            mipmap: opts.mipmap ?? false,
            depth: opts.depth ?? false,
        });
        const wrap = opts.wrap;
        if (wrap !== undefined) {
            target.texture.wrapS = typeof wrap === "string" ? wrap : wrap[0];
            target.texture.wrapT = typeof wrap === "string" ? wrap : wrap[1];
        }
        if (opts.filter !== undefined) {
            target.texture.minFilter = opts.filter;
            target.texture.magFilter = opts.filter;
        }
        this.#targets.add(target);
        this.allocateTarget(target);
        // Build what the target's internal passes need ahead of the first use.
        if (target.mipmap) {
            this.#mipPipeline(this.#gpuFormat(format));
        }
        if (target.depthTexture && samples === 4) {
            this.#depthResolvePipeline();
        }
        return target;
    }

    createTargetGroup(
        members: readonly BackendRenderTarget[],
        depthSource: BackendRenderTarget | null,
    ): BackendTargetGroup {
        return new GPUTargetGroup(
            members as readonly GPURenderTargetHandle[],
            depthSource as GPURenderTargetHandle | null,
        );
    }

    createProgram(source: ShaderSource): BackendProgram {
        if (source.language !== "wgsl") {
            throw new Error(
                "[VFX-JS] The WebGPU backend runs WGSL only. Pass the shader as `wgsl`.",
            );
        }
        let entry = this.#shaders.get(source.frag);
        if (!entry) {
            entry = this.#createShader(source.frag);
            this.#shaders.set(source.frag, entry);
        }
        return new GPUProgramHandle(entry);
    }

    prepare(
        program: BackendProgram,
        blend: BlendMode,
        formats: readonly TargetFormat[],
        opts: PipelineOpts = {},
    ): boolean {
        if (this.#isLost) {
            return false;
        }
        const { entry } = program as GPUProgramHandle;
        const gpuFormats = formats.map((f) => this.#gpuFormat(f));
        const state = opts.drawState ?? null;
        const key: PipelineKey = {
            samples: opts.samples ?? 1,
            depth: opts.depth ? depthState(state) : null,
            cull: state?.cull ?? "none",
            layout: opts.geometry
                ? geometryLayout(opts.geometry, this.#vertexOf(entry).inputs)
                : null,
        };
        return this.#pipeline(entry, blend, gpuFormats, key).pipeline !== null;
    }

    createGeometry(
        geometry: EffectGeometry,
        program: BackendProgram,
    ): BackendGeometry {
        const { entry } = program as GPUProgramHandle;
        const layout = geometryLayout(geometry, this.#vertexOf(entry).inputs);
        const handle = new GPUGeometryHandle(this, geometry, layout);
        this.#geometries.add(handle);
        this.#allocateGeometry(handle);
        return handle;
    }

    beginFrame(): void {
        for (const pool of this.#uniformBuffers.values()) {
            pool.used = 0;
        }
        this.#canvasTexture = null;
        this.#canvasView = null;
        this.#inFrame = true;
        this.#frame++;
    }

    endFrame(): void {
        this.#endPass();
        this.#batch = null;
        if (!this.#isLost) {
            for (const key of [...this.#pending.keys()]) {
                this.#flushClear(key);
            }
        }
        const encoder = this.#encoder;
        this.#encoder = null;
        this.#canvasTexture = null;
        this.#canvasView = null;
        this.#inFrame = false;
        if (encoder) {
            this.#commandBuffers.push(encoder.finish());
        }
        const buffers = this.#commandBuffers;
        this.#commandBuffers = [];
        if (buffers.length === 0 || this.#isLost) {
            return;
        }
        this.#gpu.device.queue.submit(buffers);
        for (const item of this.#garbage) {
            item.destroy();
        }
        this.#garbage = [];
        const reads = this.#readsToMap;
        this.#readsToMap = [];
        for (const read of reads) {
            read.map();
        }
    }

    beginBatch(): void {
        this.#endPass();
        this.#batch = { encoder: null, reads: [], undo: [] };
    }

    endBatch(commit: boolean): void {
        this.#endPass();
        const batch = this.#batch;
        this.#batch = null;
        if (!batch || this.#isLost) {
            return;
        }
        for (const [key, clear] of this.#pending) {
            if (!clear.inBatch) {
                continue;
            }
            if (commit) {
                this.#pending.set(key, { ...clear, inBatch: false });
            } else {
                this.#pending.delete(key);
            }
        }
        if (!commit) {
            for (const undo of batch.undo.reverse()) {
                undo();
            }
            // The frame's draws are dropped, but a read still reads the target.
            for (const { read, target, encode } of batch.reads) {
                encode(this.#encoderFor(target));
                this.#readsToMap.push(read);
            }
            return;
        }
        if (!batch.encoder) {
            return;
        }
        // Work before the batch goes first.
        if (this.#encoder) {
            this.#commandBuffers.push(this.#encoder.finish());
            this.#encoder = null;
        }
        this.#commandBuffers.push(batch.encoder.finish());
        for (const { read } of batch.reads) {
            this.#readsToMap.push(read);
        }
    }

    draw(command: DrawCommand): boolean {
        if (this.#isLost) {
            return false;
        }
        const target = command.target as
            | GPURenderTargetHandle
            | GPUTargetGroup
            | null;
        const members =
            target instanceof GPUTargetGroup ? target.members : [target];
        const attachments: Attachment[] = [];
        for (const member of members) {
            const a = this.#attachment(member);
            if (!a) {
                return true;
            }
            attachments.push(a);
        }
        const depthTarget =
            target instanceof GPUTargetGroup ? target.depthSource : target;
        const drawState = command.drawState ?? null;
        const depth =
            depthTarget?.depthView && usesDepth(drawState)
                ? depthState(drawState)
                : null;
        const geometry =
            (command.geometry as GPUGeometryHandle | undefined) ?? null;
        const entry = (command.program as GPUProgramHandle).entry;
        const pipeline = this.#pipeline(
            entry,
            command.blend,
            attachments.map((a) => a.format),
            {
                samples: members[0]?.samples ?? 1,
                depth,
                cull: drawState?.cull ?? "none",
                layout: geometry?.layout ?? null,
            },
        ).pipeline;
        if (!pipeline) {
            return false;
        }

        // A WebGPU viewport must stay inside the target.
        // The vertex stage stretches the clip space so the clipped part maps as before.
        const { width, height } = attachments[0];
        const vp = webglViewport(command.viewport, height);
        const x0 = Math.max(0, vp.x);
        const y0 = Math.max(0, vp.y);
        const x1 = Math.min(width, vp.x + vp.w);
        const y1 = Math.min(height, vp.y + vp.h);
        if (x1 <= x0 || y1 <= y0) {
            return true;
        }
        const w = x1 - x0;
        const h = y1 - y0;
        const quad = [
            vp.w / w,
            vp.h / h,
            ((vp.x - x0 + vp.w / 2) / w) * 2 - 1,
            1 - ((vp.y - y0 + vp.h / 2) / h) * 2,
        ];

        const bindGroup = this.#bindGroup(entry, command, members, depth);
        this.#flushReads(entry, command);
        const pass = this.#renderPass(
            members,
            attachments,
            depth && depthTarget?.depthView ? depthTarget : null,
        );
        if (!pass) {
            return false;
        }
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bindGroup);
        pass.setBindGroup(1, this.#vertexBindGroup(command, quad));
        pass.setViewport(x0, y0, w, h, 0, 1);
        if (geometry) {
            const { layout } = geometry;
            geometry.buffers.forEach((b, i) => {
                pass.setVertexBuffer(i, b);
            });
            const instances = Math.max(1, layout.instanceCount);
            if (geometry.index && layout.indexFormat) {
                pass.setIndexBuffer(geometry.index, layout.indexFormat);
                pass.drawIndexed(layout.count, instances, layout.start);
            } else {
                pass.draw(layout.count, instances, layout.start);
            }
        } else {
            pass.draw(6);
        }
        if (depth && depthTarget && depthTarget.samples === 4) {
            depthTarget.depthDirty = true;
        }
        return true;
    }

    clear(command: ClearCommand): boolean {
        if (this.#isLost) {
            return false;
        }
        const target = command.target as GPURenderTargetHandle | null;
        const depthView = command.depth ? target?.depthView : undefined;
        if (!command.color && !depthView) {
            return true;
        }
        const attachment = command.color ? this.#attachment(target) : null;
        if (command.color && !attachment) {
            return true;
        }
        const scissor = command.scissor;
        if (scissor && attachment) {
            const x0 = Math.max(0, Math.round(scissor.x));
            const y0 = Math.max(0, Math.round(scissor.y));
            const x1 = Math.min(
                attachment.width,
                Math.round(scissor.x + scissor.w),
            );
            const y1 = Math.min(
                attachment.height,
                Math.round(scissor.y + scissor.h),
            );
            if (x1 <= x0 || y1 <= y0) {
                return true;
            }
            const whole =
                x0 === 0 &&
                y0 === 0 &&
                x1 === attachment.width &&
                y1 === attachment.height;
            if (!whole) {
                // Only stage outputs clear part of themselves, and they have no depth.
                return this.#clearRect(
                    target,
                    attachment,
                    x0,
                    y0,
                    x1 - x0,
                    y1 - y0,
                );
            }
        }
        // Draws before the clear keep their pass; the clear waits for the next one.
        const open = this.#pass;
        if (
            open &&
            ((attachment && open.views.includes(attachment.view)) ||
                (depthView && open.depthView === depthView))
        ) {
            this.#endPass();
        }
        const pending = this.#pending.get(target);
        this.#setPending(target, {
            color: attachment ?? pending?.color ?? null,
            depthView: depthView ?? pending?.depthView ?? null,
            inBatch: !!this.#batch,
        });
        if (depthView && target?.samples === 4) {
            target.depthDirty = true;
        }
        return true;
    }

    // WebGPU clears only whole attachments, so part of one takes a draw.
    #clearRect(
        target: GPURenderTargetHandle | null,
        attachment: Attachment,
        x: number,
        y: number,
        w: number,
        h: number,
    ): boolean {
        this.#clearProgram ??= this.createProgram({
            language: "wgsl",
            frag: WGSL_CLEAR_FRAGMENT,
        }) as GPUProgramHandle;
        const entry = this.#clearProgram.entry;
        const pipeline = this.#pipeline(entry, "none", [attachment.format], {
            samples: target?.samples ?? 1,
            depth: null,
            cull: "none",
            layout: null,
        }).pipeline;
        if (!pipeline) {
            return false;
        }
        const pass = this.#renderPass([target], [attachment], null);
        if (!pass || !this.#pass) {
            return false;
        }
        this.#pass.scissored = true;
        pass.setViewport(0, 0, attachment.width, attachment.height, 0, 1);
        pass.setPipeline(pipeline);
        pass.setBindGroup(
            0,
            this.#gpu.device.createBindGroup({
                layout: entry.bindGroupLayout,
                entries: [],
            }),
        );
        pass.setBindGroup(1, this.#vertexBindGroup(null, [1, 1, 0, 0]));
        pass.setScissorRect(x, y, w, h);
        pass.draw(6);
        return true;
    }

    readPixels(
        target: BackendRenderTarget,
        onSettle: (read: PendingRead) => void,
    ): PendingRead {
        const rt = target as GPURenderTargetHandle;
        const { device } = this.#gpu;
        const format = this.#gpuFormat(rt.format);
        const { width, height } = rt;
        const bytesPerRow =
            Math.ceil((width * bytesPerTexel(format)) / 256) * 256;
        const buffer = device.createBuffer({
            size: bytesPerRow * height,
            usage: BufferUsage.MAP_READ | BufferUsage.COPY_DST,
        });
        const read = new GPUPixelRead(
            buffer,
            (data) => unpackRows(data, width, height, bytesPerRow, format),
            onSettle,
        );
        const gpu = rt.texture.gpu;
        if (!gpu) {
            read.cancel(
                new Error("[VFX-JS] readPixels() got a disposed target."),
            );
            return read;
        }
        // The copy is recorded now, so it reads the target as it is at this point.
        const encode = (encoder: GPUCommandEncoder) =>
            encoder.copyTextureToBuffer(
                { texture: gpu, mipLevel: 0 },
                { buffer, bytesPerRow, rowsPerImage: height },
                [width, height],
            );
        if (this.#batch) {
            encode(this.#encoderFor(rt));
            this.#batch.reads.push({ read, target: rt, encode });
        } else if (this.#inFrame) {
            encode(this.#encoderFor(rt));
            this.#readsToMap.push(read);
        } else {
            const encoder = device.createCommandEncoder();
            encode(encoder);
            device.queue.submit([encoder.finish()]);
            read.map();
        }
        return read;
    }

    dispose(): void {
        this.#disposed = true;
        this.#encoder = null;
        this.#pass = null;
        this.#pending.clear();
        this.#context.unconfigure();
        this.#gpu.device.destroy();
    }

    /** (Re)create a target's storage at its current size. @internal */
    allocateTarget(target: GPURenderTargetHandle): void {
        this.#retire(target.texture.gpu);
        this.#retire(target.msaa);
        this.#retire(target.depth);
        this.#retire(target.depthTexture?.gpu ?? null);
        const { device } = this.#gpu;
        const format = this.#gpuFormat(target.format);
        const size = [target.width, target.height];
        const levels = target.mipmap
            ? mipLevels(target.width, target.height)
            : 1;
        const gpu = device.createTexture({
            size,
            format,
            mipLevelCount: levels,
            usage:
                TextureUsage.RENDER_ATTACHMENT |
                TextureUsage.TEXTURE_BINDING |
                TextureUsage.COPY_SRC,
        });
        target.texture.gpu = gpu;
        target.texture.view = gpu.createView();
        target.texture.width = target.width;
        target.texture.height = target.height;
        target.renderView =
            levels > 1
                ? gpu.createView({ baseMipLevel: 0, mipLevelCount: 1 })
                : target.texture.view;
        const multi = target.samples === 4;
        if (multi) {
            target.msaa = device.createTexture({
                size,
                format,
                sampleCount: 4,
                usage: TextureUsage.RENDER_ATTACHMENT,
            });
            target.msaaView = target.msaa.createView();
            this.#msaaRestorePipeline(format);
        } else {
            target.msaa = null;
            target.msaaView = null;
        }
        target.msaaLost = false;
        target.msaaLoadFrame = -1;
        // A clear of the old storage has nothing left to clear.
        this.#pending.delete(target);
        const depthTexture = target.depthTexture;
        if (depthTexture) {
            const sampled = device.createTexture({
                size,
                format: DEPTH_FORMAT,
                usage:
                    TextureUsage.RENDER_ATTACHMENT |
                    TextureUsage.TEXTURE_BINDING,
            });
            depthTexture.gpu = sampled;
            depthTexture.view = sampled.createView();
            depthTexture.width = target.width;
            depthTexture.height = target.height;
            if (multi) {
                target.depth = device.createTexture({
                    size,
                    format: DEPTH_FORMAT,
                    sampleCount: 4,
                    usage:
                        TextureUsage.RENDER_ATTACHMENT |
                        TextureUsage.TEXTURE_BINDING,
                });
                target.depthView = target.depth.createView();
            } else {
                target.depth = null;
                target.depthView = depthTexture.view;
            }
            target.depthDirty = false;
        }
    }

    /** @internal */
    releaseTarget(target: GPURenderTargetHandle): void {
        this.#targets.delete(target);
        this.#pending.delete(target);
        this.#retire(target.texture.gpu);
        this.#retire(target.msaa);
        this.#retire(target.depth);
        this.#retire(target.depthTexture?.gpu ?? null);
        target.texture.gpu = null;
        target.texture.view = null;
        target.renderView = null;
        target.msaa = null;
        target.msaaView = null;
        target.depth = null;
        target.depthView = null;
        if (target.depthTexture) {
            target.depthTexture.gpu = null;
            target.depthTexture.view = null;
        }
    }

    /** @internal */
    releaseTexture(texture: GPUTextureHandle): void {
        if (!this.#textures.delete(texture)) {
            return;
        }
        this.#retire(texture.gpu);
        texture.gpu = null;
        texture.view = null;
    }

    /** @internal */
    releaseGeometry(geometry: GPUGeometryHandle): void {
        if (!this.#geometries.delete(geometry)) {
            return;
        }
        for (const b of geometry.buffers) {
            this.#retire(b);
        }
        this.#retire(geometry.index);
        geometry.buffers = [];
        geometry.index = null;
    }

    /**
     * Downsample level 0 through the mip chain, in the open encoder.
     * False while the blit pipeline builds. @internal
     */
    generateMipmaps(target: GPURenderTargetHandle): boolean {
        const gpu = target.texture.gpu;
        if (!target.mipmap || !gpu || this.#isLost) {
            return true;
        }
        const format = this.#gpuFormat(target.format);
        const pipeline = this.#mipPipeline(format).pipeline;
        if (!pipeline) {
            return false;
        }
        const { device } = this.#gpu;
        const sampler = this.#samplerFor("clamp", "clamp", "linear", "linear");
        const encoder = this.#encoderFor(target);
        for (let level = 1; level < gpu.mipLevelCount; level++) {
            const pass = encoder.beginRenderPass({
                colorAttachments: [
                    {
                        view: gpu.createView({
                            baseMipLevel: level,
                            mipLevelCount: 1,
                        }),
                        loadOp: "clear",
                        clearValue: { r: 0, g: 0, b: 0, a: 0 },
                        storeOp: "store",
                    },
                ],
            });
            pass.setPipeline(pipeline);
            pass.setBindGroup(
                0,
                device.createBindGroup({
                    layout: pipeline.getBindGroupLayout(0),
                    entries: [
                        {
                            binding: 0,
                            resource: gpu.createView({
                                baseMipLevel: level - 1,
                                mipLevelCount: 1,
                            }),
                        },
                        { binding: 1, resource: sampler },
                    ],
                }),
            );
            pass.draw(3);
            pass.end();
        }
        return true;
    }

    /**
     * Copy multisampled depth to the sampled depth texture, in the open encoder.
     * False while its pipeline builds. @internal
     */
    resolveDepth(target: GPURenderTargetHandle): boolean {
        if (!target.depthDirty || !target.depth || this.#isLost) {
            return true;
        }
        const pipeline = this.#depthResolvePipeline().pipeline;
        const view = target.depthTexture?.view;
        if (!pipeline || !view) {
            return false;
        }
        target.depthDirty = false;
        const pass = this.#encoderFor(target).beginRenderPass({
            colorAttachments: [],
            depthStencilAttachment: {
                view,
                depthLoadOp: "load",
                depthStoreOp: "store",
            },
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(
            0,
            this.#gpu.device.createBindGroup({
                layout: pipeline.getBindGroupLayout(0),
                entries: [{ binding: 0, resource: target.depth.createView() }],
            }),
        );
        pass.draw(3);
        pass.end();
        return true;
    }

    #retire(item: GPUTexture | GPUBuffer | null): void {
        if (!item) {
            return;
        }
        // Recorded work that is not submitted yet may still use it.
        if (
            this.#encoder ||
            this.#batch?.encoder ||
            this.#commandBuffers.length > 0
        ) {
            this.#garbage.push(item);
        } else {
            item.destroy();
        }
    }

    #gpuFormat(format: TargetFormat): GPUTextureFormat {
        return format === "canvas"
            ? this.#gpu.canvasFormat
            : GPU_FORMATS[format];
    }

    #vertexOf(entry: ShaderEntry): VertexEntry {
        if (!entry.vertex) {
            throw new Error(
                "[VFX-JS] Custom geometry needs a @vertex entry point in the WGSL module.",
            );
        }
        return entry.vertex;
    }

    #attachment(target: GPURenderTargetHandle | null): Attachment | null {
        if (target) {
            const view = target.renderView;
            if (!view) {
                return null;
            }
            const format = this.#gpuFormat(target.format);
            if (target.msaaView) {
                return {
                    view: target.msaaView,
                    resolveTarget: view,
                    width: target.width,
                    height: target.height,
                    format,
                };
            }
            return { view, width: target.width, height: target.height, format };
        }
        if (this.#canvas.width === 0 || this.#canvas.height === 0) {
            return null;
        }
        this.#canvasTexture ??= this.#context.getCurrentTexture();
        this.#canvasView ??= this.#canvasTexture.createView();
        const texture = this.#canvasTexture;
        return {
            view: this.#canvasView,
            width: texture.width,
            height: texture.height,
            format: this.#gpu.canvasFormat,
        };
    }

    #getEncoder(): GPUCommandEncoder {
        const batch = this.#batch;
        if (batch) {
            batch.encoder ??= this.#gpu.device.createCommandEncoder();
            return batch.encoder;
        }
        this.#encoder ??= this.#gpu.device.createCommandEncoder();
        return this.#encoder;
    }

    /** The encoder for work outside a render pass that reads or writes `target`. */
    #encoderFor(target: GPURenderTargetHandle): GPUCommandEncoder {
        this.#flushClear(target);
        this.#endPass();
        return this.#getEncoder();
    }

    #endPass(): void {
        this.#pass?.pass.end();
        this.#pass = null;
    }

    #setPending(
        target: GPURenderTargetHandle | null,
        clear: PendingClear | null,
    ): void {
        const old = this.#pending.get(target);
        if (this.#batch && old && !old.inBatch) {
            this.#batch.undo.push(() => this.#pending.set(target, old));
        }
        if (clear) {
            this.#pending.set(target, clear);
        } else {
            this.#pending.delete(target);
        }
    }

    #setMsaaLost(target: GPURenderTargetHandle, lost: boolean): void {
        const was = target.msaaLost;
        if (was === lost) {
            return;
        }
        this.#batch?.undo.push(() => {
            target.msaaLost = was;
        });
        target.msaaLost = lost;
    }

    /** Encode a pending clear in a pass of its own. */
    #flushClear(target: GPURenderTargetHandle | null): void {
        const pending = this.#pending.get(target);
        if (!pending) {
            return;
        }
        this.#setPending(target, null);
        // A target made again since the clear starts blank anyway.
        const color =
            pending.color &&
            (!target || pending.color.view === this.#attachment(target)?.view)
                ? pending.color
                : null;
        const depthView =
            pending.depthView && pending.depthView === target?.depthView
                ? pending.depthView
                : null;
        if (!color && !depthView) {
            return;
        }
        this.#endPass();
        this.#getEncoder()
            .beginRenderPass({
                colorAttachments: color
                    ? [
                          {
                              view: color.view,
                              resolveTarget: color.resolveTarget,
                              loadOp: "clear",
                              clearValue: CLEAR_COLOR,
                              storeOp: "store",
                          },
                      ]
                    : [],
                depthStencilAttachment: depthView
                    ? {
                          view: depthView,
                          depthClearValue: 1,
                          depthLoadOp: "clear",
                          depthStoreOp: "store",
                      }
                    : undefined,
            })
            .end();
        if (color && target?.msaa) {
            this.#setMsaaLost(target, false);
        }
    }

    /** Encode the pending clears of the targets a draw samples. */
    #flushReads(entry: ShaderEntry, command: DrawCommand): void {
        if (this.#pending.size === 0) {
            return;
        }
        for (const t of entry.bindings.textures) {
            const value = command.uniforms[t.name]?.value;
            if (value instanceof GPUTextureHandle && value.owner) {
                this.#flushClear(value.owner);
            }
        }
    }

    /**
     * The render pass for a draw: the open one when it has the same attachments,
     * else a new one that folds in their pending clears.
     * Null while a pipeline the pass needs builds.
     */
    #renderPass(
        members: readonly (GPURenderTargetHandle | null)[],
        attachments: readonly Attachment[],
        depthTarget: GPURenderTargetHandle | null,
    ): GPURenderPassEncoder | null {
        const depthView = depthTarget?.depthView ?? null;
        const open = this.#pass;
        if (
            open &&
            open.encoder ===
                (this.#batch ? this.#batch.encoder : this.#encoder) &&
            open.depthView === depthView &&
            open.views.length === attachments.length &&
            attachments.every((a, i) => a.view === open.views[i])
        ) {
            if (open.scissored) {
                open.scissored = false;
                const { width, height } = attachments[0];
                open.pass.setScissorRect(0, 0, width, height);
            }
            return open.pass;
        }
        this.#endPass();

        const clears = members.map(
            (m, i) => this.#pending.get(m)?.color?.view === attachments[i].view,
        );
        // A pass that loads samples a pass before it dropped gets them back from the resolved texture.
        const restores = members.filter(
            (m, i): m is GPURenderTargetHandle => !!m?.msaaLost && !clears[i],
        );
        for (const m of restores) {
            if (
                !this.#msaaRestorePipeline(this.#gpuFormat(m.format)).pipeline
            ) {
                return null;
            }
        }
        const encoder = this.#getEncoder();
        for (const m of restores) {
            this.#restoreMsaa(encoder, m);
        }

        const colorAttachments = members.map(
            (m, i): GPURenderPassColorAttachment => {
                const a = attachments[i];
                const clear = clears[i];
                if (clear) {
                    const pending = this.#pending.get(m);
                    this.#setPending(
                        m,
                        pending?.depthView ? { ...pending, color: null } : null,
                    );
                }
                let storeOp: GPUStoreOp = "store";
                if (m?.msaa) {
                    // The first pass counts as a load, so a new target keeps its samples for a few frames.
                    if (!clear || m.msaaLoadFrame < 0) {
                        m.msaaLoadFrame = this.#frame;
                    }
                    // Only the resolved texture is read; the samples matter only to a later pass that loads them.
                    if (this.#frame - m.msaaLoadFrame > MSAA_KEEP_FRAMES) {
                        storeOp = "discard";
                    }
                    this.#setMsaaLost(m, storeOp === "discard");
                }
                return clear
                    ? {
                          view: a.view,
                          resolveTarget: a.resolveTarget,
                          loadOp: "clear",
                          clearValue: CLEAR_COLOR,
                          storeOp,
                      }
                    : {
                          view: a.view,
                          resolveTarget: a.resolveTarget,
                          loadOp: "load",
                          storeOp,
                      };
            },
        );

        let depthStencilAttachment:
            | GPURenderPassDepthStencilAttachment
            | undefined;
        if (depthTarget && depthView) {
            const pending = this.#pending.get(depthTarget);
            const clear = pending?.depthView === depthView;
            if (clear) {
                this.#setPending(
                    depthTarget,
                    pending.color ? { ...pending, depthView: null } : null,
                );
            }
            depthStencilAttachment = clear
                ? {
                      view: depthView,
                      depthClearValue: 1,
                      depthLoadOp: "clear",
                      depthStoreOp: "store",
                  }
                : {
                      view: depthView,
                      depthLoadOp: "load",
                      depthStoreOp: "store",
                  };
        }

        const pass = encoder.beginRenderPass({
            colorAttachments,
            depthStencilAttachment,
        });
        this.#pass = {
            encoder,
            pass,
            views: attachments.map((a) => a.view),
            depthView,
            scissored: false,
        };
        return pass;
    }

    #restoreMsaa(
        encoder: GPUCommandEncoder,
        target: GPURenderTargetHandle,
    ): void {
        const pipeline = this.#msaaRestorePipeline(
            this.#gpuFormat(target.format),
        ).pipeline;
        if (!pipeline || !target.msaaView || !target.renderView) {
            return;
        }
        const pass = encoder.beginRenderPass({
            colorAttachments: [
                {
                    view: target.msaaView,
                    loadOp: "clear",
                    clearValue: CLEAR_COLOR,
                    storeOp: "store",
                },
            ],
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(
            0,
            this.#gpu.device.createBindGroup({
                layout: pipeline.getBindGroupLayout(0),
                entries: [{ binding: 0, resource: target.renderView }],
            }),
        );
        pass.draw(3);
        pass.end();
        target.msaaLoadFrame = this.#frame;
        this.#setMsaaLost(target, false);
    }

    #allocateTexture(
        texture: GPUTextureHandle,
        width: number,
        height: number,
        format: GPUTextureFormat = TEXTURE_FORMAT,
        mipLevelCount = 1,
    ): void {
        this.#retire(texture.gpu);
        const gpu = this.#gpu.device.createTexture({
            size: [width, height],
            format,
            mipLevelCount,
            usage:
                TextureUsage.TEXTURE_BINDING |
                TextureUsage.COPY_DST |
                TextureUsage.RENDER_ATTACHMENT,
        });
        texture.gpu = gpu;
        texture.view = gpu.createView();
        texture.width = width;
        texture.height = height;
    }

    /** Copy the source into the texture, top row first. */
    #upload(texture: GPUTextureHandle, strict: boolean): void {
        texture.needsUpdate = false;
        if (texture.data) {
            this.#uploadData(texture, texture.data);
            return;
        }
        const src = texture.source;
        if (!src) {
            return;
        }
        const [w, h] = sourceSize(src);
        if (w === 0 || h === 0) {
            return;
        }
        if (w !== texture.width || h !== texture.height) {
            this.#allocateTexture(texture, w, h);
        }
        try {
            this.#gpu.device.queue.copyExternalImageToTexture(
                { source: src },
                {
                    texture: texture.gpu as GPUTexture,
                    premultipliedAlpha: texture.premultiplyAlpha,
                },
                [w, h],
            );
        } catch (e) {
            if (strict) {
                throw e;
            }
            console.error(e);
        }
    }

    #uploadData(texture: GPUTextureHandle, desc: DataTextureDesc): void {
        const { width, height } = desc;
        const format = DATA_FORMATS[desc.format];
        const levels = [desc.data, ...(desc.levels ?? [])];
        if (
            !texture.gpu ||
            texture.width !== width ||
            texture.height !== height ||
            texture.gpu.mipLevelCount !== levels.length
        ) {
            this.#allocateTexture(
                texture,
                width,
                height,
                format,
                levels.length,
            );
        }
        levels.forEach((level, mipLevel) => {
            const w = Math.max(1, width >> mipLevel);
            const h = Math.max(1, height >> mipLevel);
            let data: Uint8Array | Uint16Array | Float32Array = level;
            if (desc.format === "rgba16f") {
                data = toHalves(level as Float32Array, w * h * 4);
            }
            this.#gpu.device.queue.writeTexture(
                { texture: texture.gpu as GPUTexture, mipLevel },
                data.buffer as ArrayBuffer,
                {
                    offset: data.byteOffset,
                    bytesPerRow: w * 4 * data.BYTES_PER_ELEMENT,
                    rowsPerImage: h,
                },
                [w, h],
            );
        });
    }

    #allocateGeometry(handle: GPUGeometryHandle): void {
        const { device } = this.#gpu;
        handle.buffers = handle.layout.attributes.map((a) => {
            const bytes = attributeBytes(a);
            const buffer = device.createBuffer({
                size: Math.max(4, bytes.byteLength),
                usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
            });
            device.queue.writeBuffer(buffer, 0, bytes);
            return buffer;
        });
        const indices = handle.source.indices;
        if (indices) {
            const bytes = padTo4(
                new Uint8Array(
                    indices.buffer,
                    indices.byteOffset,
                    indices.byteLength,
                ),
            );
            const buffer = device.createBuffer({
                size: Math.max(4, bytes.byteLength),
                usage: BufferUsage.INDEX | BufferUsage.COPY_DST,
            });
            device.queue.writeBuffer(buffer, 0, bytes);
            handle.index = buffer;
        } else {
            handle.index = null;
        }
    }

    #createShader(code: string): ShaderEntry {
        const bindings = reflectWgsl(code);
        const vertex = reflectVertex(code);
        const { device } = this.#gpu;
        const sampled = new Set(
            bindings.samplers.flatMap((s) => samplerTextureName(s.name) ?? []),
        );
        const entries: GPUBindGroupLayoutEntry[] = [];
        // A custom vertex stage may read the uniforms and textures too.
        const visibility = vertex
            ? VERTEX_STAGE | FRAGMENT_STAGE
            : FRAGMENT_STAGE;
        if (bindings.uniform) {
            entries.push({
                binding: bindings.uniform.binding,
                visibility,
                buffer: { type: "uniform" },
            });
        }
        for (const t of bindings.textures) {
            entries.push({
                binding: t.binding,
                visibility,
                texture: {
                    sampleType: sampled.has(t.name)
                        ? "float"
                        : "unfilterable-float",
                },
            });
        }
        for (const s of bindings.samplers) {
            entries.push({
                binding: s.binding,
                visibility,
                sampler: { type: "filtering" },
            });
        }
        const bindGroupLayout = device.createBindGroupLayout({ entries });
        return {
            code,
            bindings,
            vertex,
            sampled,
            module: device.createShaderModule({
                code: vertex ? wrapVertexEntry(code) : code,
            }),
            bindGroupLayout,
            pipelineLayout: device.createPipelineLayout({
                bindGroupLayouts: [bindGroupLayout, this.#gpu.vertexLayout],
            }),
            pipelines: new Map(),
            warned: new Set(),
        };
    }

    /** The pipeline for this state, built async on first use. */
    #pipeline(
        entry: ShaderEntry,
        blend: BlendMode,
        formats: readonly GPUTextureFormat[],
        state: PipelineKey,
    ): PipelineState {
        if (entry.vertex && !state.layout) {
            throw new Error(
                "[VFX-JS] A WGSL module with a @vertex entry point needs custom `geometry` in ctx.draw().",
            );
        }
        if (!entry.vertex && state.layout) {
            this.#vertexOf(entry);
        }
        const depth = state.depth;
        const key = [
            blend,
            formats.join(","),
            state.samples,
            depth ? `${depth.write ? "w" : "-"}${depth.compare}` : "",
            state.cull,
            state.layout?.key ?? "",
        ].join("|");
        let found = entry.pipelines.get(key);
        if (found) {
            return found;
        }
        const newState: PipelineState = { pipeline: null, failed: false };
        entry.pipelines.set(key, newState);
        found = newState;
        const { device, vertexModule } = this.#gpu;
        const layout = state.layout;
        const descriptor: GPURenderPipelineDescriptor = {
            layout: entry.pipelineLayout,
            vertex: layout
                ? {
                      module: entry.module,
                      entryPoint: VERTEX_WRAPPER_ENTRY,
                      buffers: layout.buffers,
                  }
                : { module: vertexModule },
            fragment: {
                module: entry.module,
                targets: formats.map((format) => ({
                    format,
                    blend: blendState(blend),
                })),
            },
            primitive: {
                topology: layout?.topology ?? "triangle-list",
                stripIndexFormat:
                    layout?.topology === "line-strip"
                        ? layout.indexFormat
                        : undefined,
                cullMode: state.cull,
                frontFace: "ccw",
            },
            depthStencil: depth
                ? {
                      format: DEPTH_FORMAT,
                      depthWriteEnabled: depth.write,
                      depthCompare: depth.compare,
                  }
                : undefined,
            multisample: { count: state.samples },
        };
        // Never the sync createRenderPipeline: it blocks the first draw.
        device
            .createRenderPipelineAsync(descriptor)
            .then((pipeline) => {
                if (device === this.#gpu.device) {
                    newState.pipeline = pipeline;
                }
            })
            .catch(async (err) => {
                newState.failed = true;
                if (device !== this.#gpu.device || entry.warned.has("build")) {
                    return;
                }
                entry.warned.add("build");
                const info = await entry.module.getCompilationInfo();
                const lines = info.messages.map(
                    (m) =>
                        `${m.type} at ${m.lineNum}:${m.linePos}: ${m.message}`,
                );
                console.error(
                    `[VFX-JS] WGSL pipeline failed: ${err?.message ?? err}\n${lines.join("\n")}`,
                );
            });
        return found;
    }

    /** An internal pipeline, built async once per device. */
    #internalPipeline(
        key: string,
        build: (device: GPUDevice) => GPURenderPipelineDescriptor,
    ): PipelineState {
        let found = this.#internal.get(key);
        if (found) {
            return found;
        }
        const state: PipelineState = { pipeline: null, failed: false };
        this.#internal.set(key, state);
        found = state;
        const { device } = this.#gpu;
        device
            .createRenderPipelineAsync(build(device))
            .then((pipeline) => {
                if (device === this.#gpu.device) {
                    state.pipeline = pipeline;
                }
            })
            .catch((err) => {
                state.failed = true;
                console.error(`[VFX-JS] WebGPU ${key} pipeline failed:`, err);
            });
        return found;
    }

    #mipPipeline(format: GPUTextureFormat): PipelineState {
        return this.#internalPipeline(`mip ${format}`, (device) => {
            const module = device.createShaderModule({ code: WGSL_MIP_BLIT });
            return {
                layout: "auto",
                vertex: { module },
                fragment: { module, targets: [{ format }] },
                primitive: { topology: "triangle-list" },
            };
        });
    }

    #msaaRestorePipeline(format: GPUTextureFormat): PipelineState {
        return this.#internalPipeline(`msaa restore ${format}`, (device) => {
            const module = device.createShaderModule({
                code: WGSL_MSAA_RESTORE,
            });
            return {
                layout: "auto",
                vertex: { module },
                fragment: { module, targets: [{ format }] },
                primitive: { topology: "triangle-list" },
                multisample: { count: 4 },
            };
        });
    }

    #depthResolvePipeline(): PipelineState {
        return this.#internalPipeline("depth resolve", (device) => {
            const module = device.createShaderModule({
                code: WGSL_DEPTH_RESOLVE,
            });
            return {
                layout: "auto",
                vertex: { module },
                fragment: { module, targets: [] },
                primitive: { topology: "triangle-list" },
                depthStencil: {
                    format: DEPTH_FORMAT,
                    depthWriteEnabled: true,
                    depthCompare: "always",
                },
            };
        });
    }

    #bindGroup(
        entry: ShaderEntry,
        command: DrawCommand,
        members: readonly (GPURenderTargetHandle | null)[],
        depth: PipelineKey["depth"],
    ): GPUBindGroup {
        const { device } = this.#gpu;
        const { bindings } = entry;
        const uniforms = command.uniforms;
        const entries: GPUBindGroupEntry[] = [];

        if (bindings.uniform) {
            const values: Record<string, unknown> = {};
            for (const [name, u] of Object.entries(uniforms)) {
                values[name] = u.value;
            }
            const data = packUniforms(bindings.uniform.layout, values);
            const buffer = this.#uniformBuffer(data.byteLength);
            device.queue.writeBuffer(buffer, 0, data);
            entries.push({
                binding: bindings.uniform.binding,
                resource: { buffer },
            });
        }
        this.#warnUnknownUniforms(entry, command);

        const drawnInto = new Set<GPUTextureHandle>();
        for (const m of members) {
            if (m) {
                drawnInto.add(m.texture);
                if (depth && m.depthTexture) {
                    drawnInto.add(m.depthTexture);
                }
            }
        }
        const textureOf = (name: string): GPUTextureHandle => {
            const value = uniforms[name]?.value;
            if (value instanceof GPUTextureHandle && value.view) {
                return value;
            }
            return this.#emptyTexture;
        };
        for (const t of bindings.textures) {
            const texture = textureOf(t.name);
            if (drawnInto.has(texture)) {
                throw new Error(
                    `[VFX-JS] "${t.name}" is the texture this pass draws to.`,
                );
            }
            if (texture.depth && entry.sampled.has(t.name)) {
                throw new Error(
                    `[VFX-JS] "${t.name}" is a depth texture. Read it with textureLoad, and declare no "${t.name}Sampler".`,
                );
            }
            if (texture.needsUpdate) {
                this.#upload(texture, false);
            }
            entries.push({
                binding: t.binding,
                resource: texture.view as GPUTextureView,
            });
        }
        for (const s of bindings.samplers) {
            const name = samplerTextureName(s.name);
            const texture = name ? textureOf(name) : this.#emptyTexture;
            entries.push({
                binding: s.binding,
                resource: this.#sampler(texture),
            });
        }
        return device.createBindGroup({
            layout: entry.bindGroupLayout,
            entries,
        });
    }

    /** Group 1: the rects behind `uvContent` and `uvSrc`, and the clip transform. */
    #vertexBindGroup(
        command: DrawCommand | null,
        quad: readonly number[],
    ): GPUBindGroup {
        const rect = (name: string): ArrayLike<number> => {
            const value = command?.uniforms[name]?.value;
            return Array.isArray(value) || value instanceof Float32Array
                ? value
                : IDENTITY_RECT;
        };
        const data = new Float32Array(WGSL_VERTEX_INPUT_SIZE / 4);
        data.set(rect("contentRectUv"), 0);
        data.set(rect("srcRectUv"), 4);
        data.set(quad, 8);
        const buffer = this.#uniformBuffer(WGSL_VERTEX_INPUT_SIZE);
        this.#gpu.device.queue.writeBuffer(buffer, 0, data);
        return this.#gpu.device.createBindGroup({
            layout: this.#gpu.vertexLayout,
            entries: [{ binding: 0, resource: { buffer } }],
        });
    }

    #warnUnknownUniforms(entry: ShaderEntry, command: DrawCommand): void {
        const known = new Set<string>([
            ...(entry.bindings.uniform?.layout.fields.map((f) => f.name) ?? []),
            ...entry.bindings.textures.map((t) => t.name),
        ]);
        for (const [name, u] of Object.entries(command.uniforms)) {
            if (
                known.has(name) ||
                BUILTIN_UNIFORMS.has(name) ||
                u.value instanceof GPUTextureHandle ||
                entry.warned.has(name)
            ) {
                continue;
            }
            entry.warned.add(name);
            console.warn(
                `[VFX-JS] WGSL shader has no uniform "${name}"; ignoring it.`,
            );
        }
    }

    #uniformBuffer(size: number): GPUBuffer {
        let pool = this.#uniformBuffers.get(size);
        if (!pool) {
            pool = { buffers: [], used: 0 };
            this.#uniformBuffers.set(size, pool);
        }
        if (pool.used === pool.buffers.length) {
            pool.buffers.push(
                this.#gpu.device.createBuffer({
                    size,
                    usage: BufferUsage.UNIFORM | BufferUsage.COPY_DST,
                }),
            );
        }
        return pool.buffers[pool.used++];
    }

    #sampler(texture: GPUTextureHandle): GPUSampler {
        return this.#samplerFor(
            texture.wrapS,
            texture.wrapT,
            texture.minFilter,
            texture.magFilter,
        );
    }

    // The mip filter follows the min filter, as WebGL's mipmapped targets do.
    #samplerFor(
        wrapS: TextureWrap,
        wrapT: TextureWrap,
        minFilter: TextureFilter,
        magFilter: TextureFilter,
    ): GPUSampler {
        const key = `${wrapS},${wrapT},${minFilter},${magFilter}`;
        let sampler = this.#samplers.get(key);
        if (!sampler) {
            sampler = this.#gpu.device.createSampler({
                addressModeU: addressMode(wrapS),
                addressModeV: addressMode(wrapT),
                minFilter,
                magFilter,
                mipmapFilter: minFilter,
            });
            this.#samplers.set(key, sampler);
        }
        return sampler;
    }

    #watchLoss(): void {
        const device = this.#gpu.device;
        device.lost.then((info) => {
            // Only our own dispose() destroys the device on purpose.
            // Any other loss is real, an unexpected destroy() included.
            if (this.#disposed || device !== this.#gpu.device) {
                return;
            }
            console.warn(
                `[VFX-JS] WebGPU device lost (${info.reason}): ${info.message}`,
            );
            this.#isLost = true;
            this.#encoder = null;
            this.#batch = null;
            this.#pass = null;
            this.#pending.clear();
            this.#canvasView = null;
            this.#commandBuffers = [];
            this.#readsToMap = [];
            this.#canvasTexture = null;
            this.#garbage = [];
            // Pipelines belong to the lost device; prepare() reports false
            // until they are built again.
            for (const entry of this.#shaders.values()) {
                entry.pipelines.clear();
            }
            this.#internal.clear();
            for (const cb of this.#onLost) {
                cb();
            }
            this.#restore().catch((err) => {
                console.error("[VFX-JS] Failed to restore WebGPU:", err);
            });
        });
    }

    /** Get a new device and rebuild every resource on it. */
    async #restore(): Promise<void> {
        let gpu: Device | undefined;
        // The GPU process may need a moment to come back.
        for (let attempt = 0; !gpu; attempt++) {
            try {
                gpu = await requestDevice(this.#context);
            } catch (err) {
                if (this.#disposed || attempt + 1 >= RESTORE_ATTEMPTS) {
                    throw err;
                }
                await new Promise((r) => setTimeout(r, 100 * 2 ** attempt));
            }
        }
        if (this.#disposed) {
            gpu.device.destroy();
            return;
        }
        this.#gpu = gpu;
        if (
            this.#float32 &&
            !hasFloat32(gpu.device) &&
            [...this.#targets].some((t) => isFloat32(t.format))
        ) {
            console.error(
                `[VFX-JS] The restored WebGPU device lacks ${FLOAT32_FEATURES.join(" or ")}. 32-bit float render targets will not draw.`,
            );
        }
        this.#samplers.clear();
        this.#uniformBuffers.clear();
        this.#internal.clear();
        for (const [code, entry] of this.#shaders) {
            const fresh = this.#createShader(code);
            entry.module = fresh.module;
            entry.bindGroupLayout = fresh.bindGroupLayout;
            entry.pipelineLayout = fresh.pipelineLayout;
            entry.pipelines.clear();
        }
        for (const texture of this.#textures) {
            texture.gpu = null;
            if (texture.data) {
                texture.needsUpdate = true;
                this.#uploadData(texture, texture.data);
                texture.needsUpdate = false;
            } else {
                this.#allocateTexture(texture, 1, 1);
                texture.needsUpdate = texture.source !== null;
            }
        }
        for (const target of this.#targets) {
            target.texture.gpu = null;
            target.msaa = null;
            target.depth = null;
            if (target.depthTexture) {
                target.depthTexture.gpu = null;
            }
            this.allocateTarget(target);
        }
        for (const geometry of this.#geometries) {
            this.#allocateGeometry(geometry);
        }
        this.#isLost = false;
        this.#watchLoss();
        for (const cb of this.#onRestored) {
            cb();
        }
    }
}

function usesDepth(state: DrawState | null): boolean {
    return !!state && (state.depthTest || state.depthWrite);
}

function depthState(state: DrawState | null): PipelineKey["depth"] {
    if (!state || !usesDepth(state)) {
        return null;
    }
    return {
        write: state.depthWrite,
        compare: state.depthTest ? DEPTH_COMPARE[state.depthFunc] : "always",
    };
}

type Float16Ctor = new (data: ArrayLike<number>) => ArrayBufferView;
// The browser converts much faster than a loop: a large field takes
// tens of ms to convert by hand, in the frame that first draws it.
const Float16 = (globalThis as { Float16Array?: Float16Ctor }).Float16Array;

/** The first `n` floats of `data` as IEEE half float bits. */
function toHalves(data: Float32Array, n: number): Uint16Array {
    if (Float16) {
        return new Uint16Array(new Float16(data.subarray(0, n)).buffer);
    }
    const halves = new Uint16Array(n);
    for (let i = 0; i < n; i++) {
        halves[i] = floatToHalf(data[i]);
    }
    return halves;
}
