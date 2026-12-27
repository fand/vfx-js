import type { PendingRead } from "../backend.js";

const MAP_READ = 0x0001;

/** Bytes per texel of the color formats a WebGPU target can have. @internal */
export function bytesPerTexel(format: GPUTextureFormat): number {
    switch (format) {
        case "rgba8unorm":
        case "bgra8unorm":
        case "rg16float":
            return 4;
        case "r16float":
            return 2;
        case "rgba16float":
        case "rg32float":
            return 8;
        case "rgba32float":
            return 16;
        default:
            throw new Error(`[VFX-JS] readPixels() can't read ${format}.`);
    }
}

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

/** IEEE half float bits to a number. @internal */
export function halfToFloat(h: number): number {
    const sign = h & 0x8000 ? -1 : 1;
    const exp = (h >> 10) & 0x1f;
    const frac = h & 0x3ff;
    if (exp === 0) {
        return sign * 2 ** -14 * (frac / 1024);
    }
    if (exp === 31) {
        return frac ? Number.NaN : sign * Number.POSITIVE_INFINITY;
    }
    return sign * 2 ** (exp - 15) * (1 + frac / 1024);
}

/** A number to IEEE half float bits, rounding to nearest even. @internal */
export function floatToHalf(value: number): number {
    f32[0] = value;
    const x = u32[0];
    const sign = (x >>> 16) & 0x8000;
    const exp = (x >>> 23) & 0xff;
    let mant = x & 0x7fffff;
    if (exp === 0xff) {
        return sign | 0x7c00 | (mant ? 0x200 : 0);
    }
    const e = exp - 127 + 15;
    if (e >= 31) {
        return sign | 0x7c00;
    }
    if (e <= 0) {
        if (e < -10) {
            return sign;
        }
        mant |= 0x800000;
        const shift = 14 - e;
        let half = mant >>> shift;
        const rest = mant & ((1 << shift) - 1);
        const mid = 1 << (shift - 1);
        if (rest > mid || (rest === mid && half & 1)) {
            half++;
        }
        return sign | half;
    }
    let half = (e << 10) | (mant >>> 13);
    const rest = mant & 0x1fff;
    if (rest > 0x1000 || (rest === 0x1000 && half & 1)) {
        half++;
    }
    return sign | half;
}

/**
 * Rows of a copied texture to RGBA, 4 values per pixel, rows top-down.
 * 8-bit formats give bytes, float formats floats.
 * Missing color channels read 0 and a missing alpha reads 1, as WebGL's readPixels does.
 * @internal
 */
export function unpackRows(
    src: ArrayBuffer,
    width: number,
    height: number,
    bytesPerRow: number,
    format: GPUTextureFormat,
): Uint8Array | Float32Array {
    if (format === "rgba8unorm" || format === "bgra8unorm") {
        const bytes = new Uint8Array(src);
        const out = new Uint8Array(width * height * 4);
        for (let y = 0; y < height; y++) {
            const row = bytes.subarray(
                y * bytesPerRow,
                y * bytesPerRow + width * 4,
            );
            out.set(row, y * width * 4);
        }
        if (format === "bgra8unorm") {
            for (let i = 0; i < out.length; i += 4) {
                const b = out[i];
                out[i] = out[i + 2];
                out[i + 2] = b;
            }
        }
        return out;
    }
    const half = format.endsWith("16float");
    const channels = format.startsWith("rgba")
        ? 4
        : format.startsWith("rg")
          ? 2
          : 1;
    const out = new Float32Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        const row = half
            ? new Uint16Array(src, y * bytesPerRow, width * channels)
            : new Float32Array(src, y * bytesPerRow, width * channels);
        for (let x = 0; x < width; x++) {
            const o = (y * width + x) * 4;
            out[o + 3] = 1;
            for (let c = 0; c < channels; c++) {
                const v = row[x * channels + c];
                out[o + c] = half ? halfToFloat(v) : v;
            }
        }
    }
    return out;
}

/**
 * One readback: a copy into a mappable buffer, mapped once the copy is submitted.
 * @internal
 */
export class GPUPixelRead implements PendingRead {
    readonly promise: Promise<Uint8Array | Float32Array>;
    #buffer: GPUBuffer;
    #unpack: (data: ArrayBuffer) => Uint8Array | Float32Array;
    #onSettle: (read: PendingRead) => void;
    #settled = false;
    #resolve!: (px: Uint8Array | Float32Array) => void;
    #reject!: (err: Error) => void;

    constructor(
        buffer: GPUBuffer,
        unpack: (data: ArrayBuffer) => Uint8Array | Float32Array,
        onSettle: (read: PendingRead) => void,
    ) {
        this.#buffer = buffer;
        this.#unpack = unpack;
        this.#onSettle = onSettle;
        this.promise = new Promise((resolve, reject) => {
            this.#resolve = resolve;
            this.#reject = reject;
        });
    }

    get settled(): boolean {
        return this.#settled;
    }

    /** Call once the copy is submitted. */
    map(): void {
        if (this.#settled) {
            return;
        }
        this.#buffer.mapAsync(MAP_READ).then(
            () => {
                if (this.#settled) {
                    return;
                }
                const out = this.#unpack(this.#buffer.getMappedRange());
                this.#buffer.unmap();
                this.#settle();
                this.#resolve(out);
            },
            (e: unknown) => {
                this.cancel(e instanceof Error ? e : new Error(String(e)));
            },
        );
    }

    cancel(err: Error): void {
        if (this.#settled) {
            return;
        }
        this.#settle();
        this.#reject(err);
    }

    #settle(): void {
        this.#settled = true;
        this.#buffer.destroy();
        this.#onSettle(this);
    }
}
