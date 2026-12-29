import { describe, expect, it, vi } from "vitest";
import {
    bytesPerTexel,
    floatToHalf,
    GPUPixelRead,
    halfToFloat,
    unpackRows,
} from "./read-pixels.js";

describe("half floats", () => {
    it.each([0, 1, -2, 0.5, 65504, 2 ** -14, 1 / 3])("round-trips %f", (v) => {
        expect(halfToFloat(floatToHalf(v))).toBeCloseTo(v, 3);
    });

    it("rounds to nearest even and saturates to infinity", () => {
        expect(floatToHalf(1)).toBe(0x3c00);
        expect(floatToHalf(-0.5)).toBe(0xb800);
        expect(floatToHalf(1e6)).toBe(0x7c00);
        expect(halfToFloat(0x7c00)).toBe(Number.POSITIVE_INFINITY);
    });
});

/** Rows of `bytesPerRow`, row `y` filled by `fill(y, x)`. */
function rows(
    width: number,
    height: number,
    bytesPerRow: number,
    texel: (view: DataView, at: number, x: number, y: number) => void,
    texelBytes: number,
): ArrayBuffer {
    const buffer = new ArrayBuffer(bytesPerRow * height);
    const view = new DataView(buffer);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            texel(view, y * bytesPerRow + x * texelBytes, x, y);
        }
    }
    return buffer;
}

describe("unpackRows", () => {
    it("keeps rows top-down and drops the row padding (rgba8)", () => {
        const src = rows(
            2,
            3,
            256,
            (v, at, x, y) => {
                v.setUint8(at, y);
                v.setUint8(at + 1, x);
                v.setUint8(at + 2, 9);
                v.setUint8(at + 3, 255);
            },
            4,
        );
        const out = unpackRows(src, 2, 3, 256, "rgba8unorm");
        expect(out).toBeInstanceOf(Uint8Array);
        expect([...out]).toEqual([
            0, 0, 9, 255, 0, 1, 9, 255, 1, 0, 9, 255, 1, 1, 9, 255, 2, 0, 9,
            255, 2, 1, 9, 255,
        ]);
    });

    it("swaps BGRA to RGBA", () => {
        const src = rows(
            1,
            1,
            256,
            (v, at) => {
                v.setUint8(at, 1);
                v.setUint8(at + 1, 2);
                v.setUint8(at + 2, 3);
                v.setUint8(at + 3, 4);
            },
            4,
        );
        expect([...unpackRows(src, 1, 1, 256, "bgra8unorm")]).toEqual([
            3, 2, 1, 4,
        ]);
    });

    it.each([
        ["r16float", 1, true],
        ["rg16float", 2, true],
        ["rgba16float", 4, true],
        ["rg32float", 2, false],
        ["rgba32float", 4, false],
    ] as const)(
        "%s gives RGBA floats, rows top-down",
        (format, channels, half) => {
            const size = half ? 2 : 4;
            const src = rows(
                2,
                2,
                256,
                (v, at, x, y) => {
                    for (let c = 0; c < channels; c++) {
                        const value = y * 10 + x + c / 4;
                        if (half) {
                            v.setUint16(at + c * 2, floatToHalf(value), true);
                        } else {
                            v.setFloat32(at + c * 4, value, true);
                        }
                    }
                },
                channels * size,
            );
            expect(bytesPerTexel(format)).toBe(channels * size);
            const out = unpackRows(src, 2, 2, 256, format);
            expect(out).toBeInstanceOf(Float32Array);
            // Row 1, column 0: missing color reads 0, missing alpha 1.
            const at = (1 * 2 + 0) * 4;
            const want = [0, 1, 2, 3].map((c) =>
                c < channels ? 10 + c / 4 : c === 3 ? 1 : 0,
            );
            expect([...out.subarray(at, at + 4)]).toEqual(want);
        },
    );
});

describe("GPUPixelRead", () => {
    function makeBuffer(data = new ArrayBuffer(4)) {
        let finish!: () => void;
        let fail!: (e: Error) => void;
        return {
            mapAsync: vi.fn(
                () =>
                    new Promise<void>((resolve, reject) => {
                        finish = resolve;
                        fail = reject;
                    }),
            ),
            getMappedRange: vi.fn(() => data),
            unmap: vi.fn(),
            destroy: vi.fn(),
            finish: () => finish(),
            fail: (e: Error) => fail(e),
        };
    }

    it("maps after submit, unpacks and settles once", async () => {
        const buffer = makeBuffer();
        const onSettle = vi.fn();
        const read = new GPUPixelRead(
            buffer as unknown as GPUBuffer,
            () => new Uint8Array([1, 2, 3, 4]),
            onSettle,
        );
        expect(buffer.mapAsync).not.toHaveBeenCalled();
        read.map();
        buffer.finish();
        await expect(read.promise).resolves.toEqual(
            new Uint8Array([1, 2, 3, 4]),
        );
        expect(read.settled).toBe(true);
        expect(buffer.unmap).toHaveBeenCalled();
        expect(buffer.destroy).toHaveBeenCalledTimes(1);
        expect(onSettle).toHaveBeenCalledTimes(1);
    });

    it("cancel rejects, frees the buffer and ignores the late map", async () => {
        const buffer = makeBuffer();
        const onSettle = vi.fn();
        const read = new GPUPixelRead(
            buffer as unknown as GPUBuffer,
            () => new Uint8Array(4),
            onSettle,
        );
        read.map();
        read.cancel(new Error("lost"));
        buffer.finish();
        await expect(read.promise).rejects.toThrow("lost");
        expect(buffer.destroy).toHaveBeenCalledTimes(1);
        expect(buffer.getMappedRange).not.toHaveBeenCalled();
        read.cancel(new Error("again"));
        expect(onSettle).toHaveBeenCalledTimes(1);
    });

    it("rejects when mapping fails", async () => {
        const buffer = makeBuffer();
        const read = new GPUPixelRead(
            buffer as unknown as GPUBuffer,
            () => new Uint8Array(4),
            () => {},
        );
        read.map();
        buffer.fail(new Error("abort"));
        await expect(read.promise).rejects.toThrow("abort");
        expect(read.settled).toBe(true);
    });
});
