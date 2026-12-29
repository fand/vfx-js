import type { BackendProgram, Uniforms, UniformValue } from "../backend.js";
import { detectGlslVersion, type GlslVersion } from "../glsl-version.js";
import { Vec2, Vec4 } from "../vec.js";
import { packUniforms, type StructLayout } from "../webgpu/wgsl.js";
import type { GLContext, Restorable } from "./context.js";
import { Texture } from "./texture.js";

/** @internal */
type ActiveUniform = {
    location: WebGLUniformLocation;
    type: number;
    size: number;
};

/**
 * Compiled GLSL program. Handles vertex/fragment shader compilation,
 * link, attribute binding (attribute "position" → location 0), and
 * uniform upload.
 *
 * GLSL version: `glslVersion` if given, else auto-detected from the
 * fragment shader via {@link detectGlslVersion}.
 *
 * Self-registers with {@link GLContext} so the program is recompiled
 * after a `webglcontextrestored` event.
 * @internal
 */
export class Program implements BackendProgram, Restorable {
    gl: WebGL2RenderingContext;
    program!: WebGLProgram;
    #ctx: GLContext;
    #vertSrc: string;
    #fragSrc: string;
    #glslVersion: GlslVersion;
    #uniforms = new Map<string, ActiveUniform>();
    #generated: GeneratedShader | undefined;
    #uniformBuffer: WebGLBuffer | null = null;
    #targetHeight: WebGLUniformLocation | null = null;

    /**
     * `generated` marks GLSL made from WGSL by the build: it reads top-left
     * uniforms, takes its struct uniform in a block, and needs the target height.
     */
    constructor(
        ctx: GLContext,
        vertSrc: string,
        fragSrc: string,
        glslVersion?: GlslVersion,
        generated?: GeneratedShader,
    ) {
        this.#ctx = ctx;
        this.gl = ctx.gl;
        this.#vertSrc = vertSrc;
        this.#fragSrc = fragSrc;
        this.#glslVersion = glslVersion ?? detectGlslVersion(fragSrc);
        this.#generated = generated;
        this.#compile();
        ctx.addResource(this);
    }

    /** True for GLSL generated from WGSL. */
    get isGenerated(): boolean {
        return this.#generated !== undefined;
    }

    /** True for generated GLSL with a vertex stage made from the module's `@vertex`. */
    get ownVertex(): boolean {
        return !!this.#generated?.attributes;
    }

    get glslVersion(): GlslVersion {
        return this.#glslVersion;
    }

    #compile(): void {
        const gl = this.gl;
        const vs = compileShader(
            gl,
            gl.VERTEX_SHADER,
            ensureVersion(this.#vertSrc, this.#glslVersion),
        );
        const fs = compileShader(
            gl,
            gl.FRAGMENT_SHADER,
            ensureVersion(this.#fragSrc, this.#glslVersion),
        );

        const program = gl.createProgram();
        if (!program) {
            throw new Error("[VFX-JS] Failed to create program");
        }
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        // Pin "position" to attribute location 0 so the shared Quad VAO
        // works across all programs.
        gl.bindAttribLocation(program, 0, "position");
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            const log = gl.getProgramInfoLog(program) ?? "";
            gl.deleteShader(vs);
            gl.deleteShader(fs);
            gl.deleteProgram(program);
            throw new Error(`[VFX-JS] Program link failed: ${log}`);
        }
        gl.detachShader(program, vs);
        gl.detachShader(program, fs);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        this.program = program;

        this.#uniforms.clear();
        const count = gl.getProgramParameter(
            program,
            gl.ACTIVE_UNIFORMS,
        ) as number;
        for (let i = 0; i < count; i++) {
            const info = gl.getActiveUniform(program, i);
            if (!info) {
                continue;
            }
            const name = info.name.replace(/\[0\]$/, "");
            const location = gl.getUniformLocation(program, info.name);
            if (!location) {
                continue;
            }
            this.#uniforms.set(name, {
                location,
                type: info.type,
                size: info.size,
            });
        }
        if (this.#generated) {
            this.#setupGenerated(this.#generated);
        }
    }

    #setupGenerated(generated: GeneratedShader): void {
        const gl = this.gl;
        const program = this.program;
        this.#targetHeight = gl.getUniformLocation(
            program,
            TARGET_HEIGHT_UNIFORM,
        );
        this.#uniformBuffer = null;
        const blocks = gl.getProgramParameter(
            program,
            gl.ACTIVE_UNIFORM_BLOCKS,
        ) as number;
        if (blocks === 0) {
            return;
        }
        const layout = generated.layout;
        if (!layout) {
            throw new Error(
                "[VFX-JS] Generated GLSL has a uniform block, but the WGSL has no uniform struct.",
            );
        }
        // naga gives each stage its own block for the one WGSL struct.
        let size = layout.size;
        for (let i = 0; i < blocks; i++) {
            checkBlockLayout(gl, program, i, layout);
            gl.uniformBlockBinding(program, i, UNIFORM_BLOCK_BINDING);
            size = Math.max(
                size,
                gl.getActiveUniformBlockParameter(
                    program,
                    i,
                    gl.UNIFORM_BLOCK_DATA_SIZE,
                ) as number,
            );
        }
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.UNIFORM_BUFFER, buffer);
        gl.bufferData(gl.UNIFORM_BUFFER, size, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.UNIFORM_BUFFER, null);
        this.#uniformBuffer = buffer;
    }

    /**
     * Location of a vertex attribute by name: the WGSL input name for
     * generated GLSL, else the GLSL `in` name. -1 when the program does not read it.
     */
    attributeLocation(name: string): number {
        const attributes = this.#generated?.attributes;
        if (attributes) {
            return attributes.get(name) ?? -1;
        }
        return this.gl.getAttribLocation(this.program, name);
    }

    restore(): void {
        // The old handle is dead after context loss; recompile from source.
        this.#compile();
    }

    use(): void {
        this.gl.useProgram(this.program);
    }

    hasUniform(name: string): boolean {
        return this.#uniforms.has(name);
    }

    /** Upload a set of uniforms. Samplers auto-allocate texture units. */
    uploadUniforms(uniforms: Uniforms): void {
        const gl = this.gl;
        let textureUnit = 0;
        for (const [name, info] of this.#uniforms) {
            const entry = uniforms[name];
            if (!entry) {
                continue;
            }
            const value = entry.value;
            if (value === null || value === undefined) {
                continue;
            }
            if (skipTextureHandle(value)) {
                continue;
            }

            if (isSamplerType(info.type)) {
                if (value instanceof Texture) {
                    value.bind(textureUnit);
                    gl.uniform1i(info.location, textureUnit);
                    textureUnit++;
                }
                continue;
            }
            if (value instanceof Texture) {
                continue;
            }
            uploadScalarUniform(gl, info, value);
        }
    }

    /**
     * Uniforms of generated GLSL: fill the block by field name, and set the
     * height of the target in px for its `gl_FragCoord` helper.
     */
    uploadGeneratedUniforms(uniforms: Uniforms, targetHeight: number): void {
        const gl = this.gl;
        this.uploadUniforms(uniforms);
        if (this.#targetHeight) {
            gl.uniform1f(this.#targetHeight, targetHeight);
        }
        const layout = this.#generated?.layout;
        if (!this.#uniformBuffer || !layout) {
            return;
        }
        const values: Record<string, unknown> = {};
        for (const field of layout.fields) {
            values[field.name] = uniforms[field.name]?.value;
        }
        gl.bindBuffer(gl.UNIFORM_BUFFER, this.#uniformBuffer);
        gl.bufferSubData(gl.UNIFORM_BUFFER, 0, packUniforms(layout, values));
        gl.bindBuffer(gl.UNIFORM_BUFFER, null);
        gl.bindBufferBase(
            gl.UNIFORM_BUFFER,
            UNIFORM_BLOCK_BINDING,
            this.#uniformBuffer,
        );
    }

    dispose(): void {
        this.#ctx.removeResource(this);
        this.gl.deleteProgram(this.program);
        if (this.#uniformBuffer) {
            this.gl.deleteBuffer(this.#uniformBuffer);
        }
    }
}

/**
 * Vertex stage for generated GLSL: the WGSL one in GL.
 * Clip position as given; varyings have y = 0 at the top.
 * Rect uniforms come top-left, as WGSL gets them.
 * @internal
 */
export const GENERATED_VERTEX_SHADER = `#version 300 es
precision highp float;
in vec3 position;
out vec2 _vs2fs_location0;
out vec2 _vs2fs_location1;
out vec2 _vs2fs_location2;
uniform vec4 contentRectUv;
uniform vec4 srcRectUv;
void main() {
    vec2 uv = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
    vec2 uvContent = (uv - contentRectUv.xy) / contentRectUv.zw;
    _vs2fs_location0 = uv;
    _vs2fs_location1 = uvContent;
    _vs2fs_location2 = srcRectUv.xy + uvContent * srcRectUv.zw;
    gl_Position = vec4(position, 1.0);
}
`;

/** What the WebGL backend needs to run GLSL generated from WGSL. @internal */
export type GeneratedShader = {
    /** Layout of the WGSL uniform struct, or null when it has none. */
    layout: StructLayout | null;

    /**
     * Locations of the `@vertex` inputs by WGSL name, when the module has one.
     * naga names them by location in GLSL.
     */
    attributes?: ReadonlyMap<string, number> | null;
};

/** Set by the build's patch (`src/wgsl-to-glsl/patch.ts`). */
const TARGET_HEIGHT_UNIFORM = "vfxTargetHeight";

const UNIFORM_BLOCK_BINDING = 0;

/**
 * Fail when GL laid the block out apart from the WGSL struct.
 * naga appends "_" to some names (those ending in a digit, keywords).
 */
function checkBlockLayout(
    gl: WebGL2RenderingContext,
    program: WebGLProgram,
    block: number,
    layout: StructLayout,
): void {
    const indices = [
        ...(gl.getActiveUniformBlockParameter(
            program,
            block,
            gl.UNIFORM_BLOCK_ACTIVE_UNIFORM_INDICES,
        ) as Uint32Array),
    ];
    const query = (pname: number) =>
        gl.getActiveUniforms(program, indices, pname) as number[];
    const offsets = query(gl.UNIFORM_OFFSET);
    const arrayStrides = query(gl.UNIFORM_ARRAY_STRIDE);
    const matrixStrides = query(gl.UNIFORM_MATRIX_STRIDE);
    const fields = new Map(layout.fields.map((f) => [f.name, f]));
    indices.forEach((index, i) => {
        const info = gl.getActiveUniform(program, index);
        const glName = (info?.name ?? "")
            .replace(/\[0\]$/, "")
            .split(".")
            .pop() as string;
        const field =
            fields.get(glName) ?? fields.get(glName.replace(/_$/, ""));
        const matches =
            field !== undefined &&
            field.offset === offsets[i] &&
            (field.arrayLength === 0 ||
                field.arrayStride === arrayStrides[i]) &&
            (field.columns === 1 || field.columnStride === matrixStrides[i]);
        if (!matches) {
            throw new Error(
                `[VFX-JS] Uniform "${glName}" has a different layout in the generated GLSL than in the WGSL.`,
            );
        }
    });
}

let warnedTextureHandle = false;

/**
 * True for an `EffectTexture` handle, which only the effect path can bind.
 * Warns once per page.
 * @internal
 */
export function skipTextureHandle(value: UniformValue): boolean {
    if (typeof value !== "object" || !("__brand" in value)) {
        return false;
    }
    if (!warnedTextureHandle) {
        warnedTextureHandle = true;
        console.warn(
            "[VFX-JS] Texture uniforms work with `effect` only, not with `shader`. Ignoring the value.",
        );
    }
    return true;
}

function compileShader(
    gl: WebGL2RenderingContext,
    type: number,
    src: string,
): WebGLShader {
    const sh = gl.createShader(type);
    if (!sh) {
        throw new Error("[VFX-JS] Failed to create shader");
    }
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh) ?? "";
        gl.deleteShader(sh);
        throw new Error(`[VFX-JS] Shader compile failed: ${log}\n\n${src}`);
    }
    return sh;
}

function ensureVersion(src: string, version: GlslVersion): string {
    const trimmed = src.replace(/^\s+/, "");
    if (trimmed.startsWith("#version")) {
        return src;
    }
    if (version === "100") {
        // WebGL2 default is GLSL ES 1.00 when no directive is present.
        return src;
    }
    return `#version 300 es\n${src}`;
}

function isSamplerType(type: number): boolean {
    // WebGL2 sampler enum values.
    return (
        type === 0x8b5e || // SAMPLER_2D
        type === 0x8dca || // INT_SAMPLER_2D
        type === 0x8dd2 || // UNSIGNED_INT_SAMPLER_2D
        type === 0x8b62 // SAMPLER_2D_SHADOW
    );
}

/** Track unsupported uniform types we've already warned about to avoid log spam. */
const warnedUnsupportedTypes = new Set<number>();

/** @internal — exported for testability; not part of the public API. */
export function uploadScalarUniform(
    gl: WebGL2RenderingContext,
    info: ActiveUniform,
    value: Exclude<UniformValue, Texture>,
): void {
    const loc = info.location;
    const isArray = info.size > 1;
    const fv = value as Float32Array | number[];
    const iv = value as Int32Array | number[];
    const uv = value as Uint32Array | number[];

    switch (info.type) {
        case gl.FLOAT:
            if (isArray) {
                gl.uniform1fv(loc, fv);
            } else {
                gl.uniform1f(loc, value as number);
            }
            return;
        case gl.FLOAT_VEC2:
            if (isArray) {
                gl.uniform2fv(loc, fv);
            } else if (value instanceof Vec2) {
                gl.uniform2f(loc, value.x, value.y);
            } else {
                const v = value as [number, number];
                gl.uniform2f(loc, v[0], v[1]);
            }
            return;
        case gl.FLOAT_VEC3:
            if (isArray) {
                gl.uniform3fv(loc, fv);
            } else {
                const v = value as [number, number, number];
                gl.uniform3f(loc, v[0], v[1], v[2]);
            }
            return;
        case gl.FLOAT_VEC4:
            if (isArray) {
                gl.uniform4fv(loc, fv);
            } else if (value instanceof Vec4) {
                gl.uniform4f(loc, value.x, value.y, value.z, value.w);
            } else {
                const v = value as [number, number, number, number];
                gl.uniform4f(loc, v[0], v[1], v[2], v[3]);
            }
            return;
        case gl.INT:
            if (isArray) {
                gl.uniform1iv(loc, iv);
            } else {
                gl.uniform1i(loc, value as number);
            }
            return;
        case gl.INT_VEC2:
            if (isArray) {
                gl.uniform2iv(loc, iv);
            } else {
                const v = value as [number, number];
                gl.uniform2i(loc, v[0], v[1]);
            }
            return;
        case gl.INT_VEC3:
            if (isArray) {
                gl.uniform3iv(loc, iv);
            } else {
                const v = value as [number, number, number];
                gl.uniform3i(loc, v[0], v[1], v[2]);
            }
            return;
        case gl.INT_VEC4:
            if (isArray) {
                gl.uniform4iv(loc, iv);
            } else {
                const v = value as [number, number, number, number];
                gl.uniform4i(loc, v[0], v[1], v[2], v[3]);
            }
            return;
        case gl.BOOL:
            if (isArray) {
                gl.uniform1iv(loc, iv);
            } else {
                gl.uniform1i(loc, value ? 1 : 0);
            }
            return;
        case gl.BOOL_VEC2:
            if (isArray) {
                gl.uniform2iv(loc, iv);
            } else {
                const v = value as [number, number];
                gl.uniform2i(loc, v[0] ? 1 : 0, v[1] ? 1 : 0);
            }
            return;
        case gl.BOOL_VEC3:
            if (isArray) {
                gl.uniform3iv(loc, iv);
            } else {
                const v = value as [number, number, number];
                gl.uniform3i(loc, v[0] ? 1 : 0, v[1] ? 1 : 0, v[2] ? 1 : 0);
            }
            return;
        case gl.BOOL_VEC4:
            if (isArray) {
                gl.uniform4iv(loc, iv);
            } else {
                const v = value as [number, number, number, number];
                gl.uniform4i(
                    loc,
                    v[0] ? 1 : 0,
                    v[1] ? 1 : 0,
                    v[2] ? 1 : 0,
                    v[3] ? 1 : 0,
                );
            }
            return;
        case gl.FLOAT_MAT2:
            gl.uniformMatrix2fv(loc, false, fv);
            return;
        case gl.FLOAT_MAT3:
            gl.uniformMatrix3fv(loc, false, fv);
            return;
        case gl.FLOAT_MAT4:
            gl.uniformMatrix4fv(loc, false, fv);
            return;
        case gl.UNSIGNED_INT:
            if (isArray) {
                gl.uniform1uiv(loc, uv);
            } else {
                gl.uniform1ui(loc, value as number);
            }
            return;
        case gl.UNSIGNED_INT_VEC2:
            if (isArray) {
                gl.uniform2uiv(loc, uv);
            } else {
                const v = value as [number, number];
                gl.uniform2ui(loc, v[0], v[1]);
            }
            return;
        case gl.UNSIGNED_INT_VEC3:
            if (isArray) {
                gl.uniform3uiv(loc, uv);
            } else {
                const v = value as [number, number, number];
                gl.uniform3ui(loc, v[0], v[1], v[2]);
            }
            return;
        case gl.UNSIGNED_INT_VEC4:
            if (isArray) {
                gl.uniform4uiv(loc, uv);
            } else {
                const v = value as [number, number, number, number];
                gl.uniform4ui(loc, v[0], v[1], v[2], v[3]);
            }
            return;
        default:
            if (!warnedUnsupportedTypes.has(info.type)) {
                warnedUnsupportedTypes.add(info.type);
                console.warn(
                    `[VFX-JS] Unsupported uniform type 0x${info.type.toString(16)}; skipping upload.`,
                );
            }
            return;
    }
}
