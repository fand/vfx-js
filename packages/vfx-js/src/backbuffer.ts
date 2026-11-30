import type {
    Backend,
    BackendRenderTarget,
    BackendTexture,
    TargetFormat,
    TextureFilter,
    TextureWrap,
} from "./backend.js";
import { type CanvasRect, getCanvasRect } from "./canvas-rect.js";

/**
 * Double-buffered render target. Pass 0 is read, pass 1 is written;
 * swap() rotates them each frame so a shader can read its previous
 * output without a feedback loop.
 * @internal
 */
export class Backbuffer {
    #width: number;
    #height: number;
    #pixelRatio: number;
    #buffers: [BackendRenderTarget, BackendRenderTarget];

    constructor(
        backend: Backend,
        width: number,
        height: number,
        pixelRatio: number,
        format: TargetFormat,
        opts: {
            wrap?: TextureWrap | readonly [TextureWrap, TextureWrap];
            filter?: TextureFilter;
            mipmap?: boolean;
            depth?: boolean;
            samples?: 1 | 4;
        } = {},
    ) {
        this.#width = width;
        this.#height = height;
        this.#pixelRatio = pixelRatio;

        const pwidth = width * pixelRatio;
        const pheight = height * pixelRatio;
        const fbOpts = {
            format,
            wrap: opts.wrap,
            filter: opts.filter,
            mipmap: opts.mipmap,
            depth: opts.depth,
            samples: opts.samples,
        };
        this.#buffers = [
            backend.createRenderTarget(pwidth, pheight, fbOpts),
            backend.createRenderTarget(pwidth, pheight, fbOpts),
        ];
    }

    /** Read side (the previous frame's output). */
    get read(): BackendRenderTarget {
        return this.#buffers[0];
    }

    /** Read texture (the previous frame's output). */
    get texture(): BackendTexture {
        return this.#buffers[0].texture;
    }

    /** Write target for the current frame. */
    get target(): BackendRenderTarget {
        return this.#buffers[1];
    }

    /** Both sides, in no particular order. */
    get framebuffers(): readonly BackendRenderTarget[] {
        return this.#buffers;
    }

    resize(width: number, height: number): void {
        if (width === this.#width && height === this.#height) {
            return;
        }
        this.#width = width;
        this.#height = height;
        const pw = width * this.#pixelRatio;
        const ph = height * this.#pixelRatio;
        this.#buffers[0].setSize(pw, ph);
        this.#buffers[1].setSize(pw, ph);
    }

    /** Rotate the double-buffers. Call after rendering to `target`. */
    swap(): void {
        this.#buffers = [this.#buffers[1], this.#buffers[0]];
    }

    getViewport(): CanvasRect {
        return getCanvasRect(0, 0, this.#width, this.#height);
    }

    dispose(): void {
        this.#buffers[0].dispose();
        this.#buffers[1].dispose();
    }
}
