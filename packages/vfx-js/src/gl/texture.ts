import type {
    BackendTexture,
    DataTextureDesc,
    TextureFilter,
    TextureSource,
    TextureWrap,
} from "../backend.js";
import type { GLContext, Restorable } from "./context.js";

/** @internal */
export type TextureOpts = {
    /** Default true. Pass false for FBO attachment textures. */
    autoRegister?: boolean;

    /**
     * Externally-owned raw WebGL texture handle. When provided, the
     * Texture wrapper skips creation / upload / deletion — the caller
     * retains lifetime ownership. Used by
     * {@link EffectContext.wrapTexture} for WebGLTexture sources.
     */
    externalHandle?: WebGLTexture;

    /** Typed data to upload instead of an image, row 0 first. */
    data?: DataTextureDesc;
};

/**
 * Texture wrapper over a WebGL2 `TEXTURE_2D`.
 *
 * Matches the behaviour of the Three.js texture types previously used
 * by VFX-JS: Y-flipped unpack, non-premultiplied alpha (unless
 * {@link premultiplyAlpha}), linear filter,
 * and RGBA format. Use {@link needsUpdate} to re-upload from a live
 * canvas/video source on the next bind.
 *
 * Self-registers with {@link GLContext} unless `autoRegister: false` is
 * passed — opt out when the Texture is owned by a {@link Framebuffer}
 * (its storage is managed by the FBO's own `restore()`).
 * @internal
 */
export class Texture implements BackendTexture, Restorable {
    gl: WebGL2RenderingContext;
    texture!: WebGLTexture;
    wrapS: TextureWrap = "clamp";
    wrapT: TextureWrap = "clamp";
    minFilter: TextureFilter = "linear";
    magFilter: TextureFilter = "linear";
    needsUpdate = true;

    /** Premultiply alpha on upload. Effect-path sources use this. */
    premultiplyAlpha = false;

    /** Source image/canvas/video; exposed for identity comparison. */
    source: TextureSource | null = null;

    /** Typed data of a data texture. */
    data: DataTextureDesc | null = null;

    #ctx: GLContext;
    #uploaded = false;
    #registered: boolean;
    #external: boolean;

    constructor(ctx: GLContext, source?: TextureSource, opts?: TextureOpts) {
        this.#ctx = ctx;
        this.gl = ctx.gl;
        const external = opts?.externalHandle;
        this.#external = external !== undefined;
        if (external !== undefined) {
            // Caller owns the handle; skip create/upload/restore/delete.
            this.texture = external;
            this.#uploaded = true;
            this.needsUpdate = false;
        } else {
            this.#create();
        }
        if (source) {
            this.source = source;
        }
        this.data = opts?.data ?? null;
        this.#registered = opts?.autoRegister !== false && !this.#external;
        if (this.#registered) {
            ctx.addResource(this);
        }
    }

    #create(): void {
        const tex = this.gl.createTexture();
        if (!tex) {
            throw new Error("[VFX-JS] Failed to create texture");
        }
        this.texture = tex;
    }

    restore(): void {
        // External handles are dead after context loss; caller rebuilds
        // them via their onContextRestored subscription and hands a new
        // Texture back. No-op here.
        if (this.#external) {
            return;
        }
        // Old handle is invalid; create a fresh one and flag for re-upload.
        this.#create();
        this.#uploaded = false;
        this.needsUpdate = true;
    }

    bind(unit: number): void {
        const gl = this.gl;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        if (this.needsUpdate) {
            this.#upload(false);
            this.needsUpdate = false;
        }
    }

    /** Bind and upload now. Throws when the upload throws, instead of logging. */
    upload(unit: number): void {
        const gl = this.gl;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        this.#upload(true);
        this.needsUpdate = false;
    }

    #upload(strict: boolean): void {
        const gl = this.gl;
        const src = this.source;
        // Flip so row 0 is row 0 for generated GLSL too, as for images.
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        if (this.data) {
            this.#uploadData(this.data);
            return;
        }
        gl.pixelStorei(
            gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
            this.premultiplyAlpha,
        );
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        if (src) {
            try {
                gl.texImage2D(
                    gl.TEXTURE_2D,
                    0,
                    gl.RGBA,
                    gl.RGBA,
                    gl.UNSIGNED_BYTE,
                    src as TexImageSource,
                );
            } catch (e) {
                if (strict) {
                    throw e;
                }
                // Some sources (e.g. cross-origin videos before playback)
                // can fail temporarily; log and keep the previous pixels.
                console.error(e);
            }
        } else if (!this.#uploaded) {
            // Allocate 1x1 transparent pixel so the sampler is valid even
            // without a real source.
            const pixel = new Uint8Array([0, 0, 0, 0]);
            gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA,
                1,
                1,
                0,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                pixel,
            );
        }
        this.#applyParams();
        this.#uploaded = true;
    }

    #uploadData(desc: DataTextureDesc): void {
        const gl = this.gl;
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        const [internal, type] =
            desc.format === "rgba8"
                ? [gl.RGBA8, gl.UNSIGNED_BYTE]
                : [
                      desc.format === "rgba16f" ? gl.RGBA16F : gl.RGBA32F,
                      gl.FLOAT,
                  ];
        const levels = [desc.data, ...(desc.levels ?? [])];
        levels.forEach((data, level) => {
            gl.texImage2D(
                gl.TEXTURE_2D,
                level,
                internal,
                Math.max(1, desc.width >> level),
                Math.max(1, desc.height >> level),
                0,
                gl.RGBA,
                type,
                data,
            );
        });
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        this.#applyParams();
        if (levels.length > 1) {
            gl.texParameteri(
                gl.TEXTURE_2D,
                gl.TEXTURE_MIN_FILTER,
                this.minFilter === "nearest"
                    ? gl.NEAREST_MIPMAP_NEAREST
                    : gl.LINEAR_MIPMAP_LINEAR,
            );
            gl.texParameteri(
                gl.TEXTURE_2D,
                gl.TEXTURE_MAX_LEVEL,
                levels.length - 1,
            );
        }
        this.#uploaded = true;
    }

    #applyParams(): void {
        const gl = this.gl;
        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_WRAP_S,
            wrapEnum(gl, this.wrapS),
        );
        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_WRAP_T,
            wrapEnum(gl, this.wrapT),
        );
        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_MIN_FILTER,
            filterEnum(gl, this.minFilter),
        );
        gl.texParameteri(
            gl.TEXTURE_2D,
            gl.TEXTURE_MAG_FILTER,
            filterEnum(gl, this.magFilter),
        );
    }

    dispose(): void {
        if (this.#registered) {
            this.#ctx.removeResource(this);
        }
        if (!this.#external) {
            this.gl.deleteTexture(this.texture);
        }
    }
}

function wrapEnum(gl: WebGL2RenderingContext, w: TextureWrap): number {
    if (w === "repeat") {
        return gl.REPEAT;
    }
    if (w === "mirror") {
        return gl.MIRRORED_REPEAT;
    }
    return gl.CLAMP_TO_EDGE;
}

function filterEnum(gl: WebGL2RenderingContext, f: TextureFilter): number {
    return f === "nearest" ? gl.NEAREST : gl.LINEAR;
}
