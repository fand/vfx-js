import { describe, expect, test } from "vitest";
import { buildShape, buildShapeJob, type ShapeData } from "./_silhouette.js";

const W = 32;
const H = 16;

/**
 * Premultiplied RGBA, top-down: the left half opaque and dark, the right
 * half transparent, and a bright square inside the left half.
 */
function image(): Uint8Array {
    const px = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W / 2; x++) {
            const i = (y * W + x) * 4;
            const bright = x >= 4 && x < 12 && y >= 4 && y < 12;
            const v = bright ? 255 : 20;
            px.set([v, v, v, 255], i);
        }
    }
    return px;
}

/** The pixels of the mask inside the silhouette, read back from the SDF. */
function insideCount(shape: ReturnType<typeof buildShape>) {
    if (!shape) {
        throw new Error("no shape");
    }
    const pad = (shape.sdfW - W) / 2;
    let n = 0;
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const i = (y + pad) * shape.sdfW + x + pad;
            if (shape.sdf[i * 4] < 0) {
                n++;
            }
        }
    }
    return n;
}

// No smoothing, so the sign of the field matches the mask exactly.
const build = (
    px: Uint8Array | Float32Array,
    channel: Parameters<typeof buildShape>[3],
) => buildShape(px, W, H, channel, W / H, 0, 0);

describe("buildShape channels", () => {
    test('"alpha": where alpha ≥ 0.5', () => {
        const shape = build(image(), "alpha");
        expect(shape).not.toBeNull();
        expect(insideCount(shape)).toBe((W / 2) * H);
    });

    test('"luminance": where the premultiplied luminance ≥ 0.5', () => {
        const shape = build(image(), "luminance");
        expect(shape).not.toBeNull();
        expect(insideCount(shape)).toBe(8 * 8);

        // White at half alpha is premultiplied to 128: luminance × alpha
        // is just over 0.5. At alpha 0.4 it is under.
        const half = new Uint8Array(W * H * 4);
        for (let i = 0; i < W * H; i++) {
            half.set([128, 128, 128, 128], i * 4);
        }
        expect(insideCount(build(half, "luminance"))).toBe(W * H);
        half.fill(102);
        expect(build(half, "luminance")).toBeNull();
    });

    test('"luminance" weighs the channels (Rec. 709)', () => {
        const px = new Uint8Array(W * H * 4);
        for (let i = 0; i < W * H; i++) {
            // Pure green: 0.7152; pure red would be 0.2126.
            px.set(i % 2 ? [0, 255, 0, 255] : [255, 0, 0, 255], i * 4);
        }
        expect(insideCount(build(px, "luminance"))).toBe((W * H) / 2);
    });

    test('"none": the whole rect, even when transparent', () => {
        const shape = build(new Uint8Array(W * H * 4), "none");
        expect(shape).not.toBeNull();
        expect(insideCount(shape)).toBe(W * H);
        expect(shape?.shapeHalf).toEqual([1, H / W]);
    });

    test("float pixels are read in 0..1", () => {
        const px = new Float32Array(W * H * 4);
        for (let i = 0; i < W * H; i++) {
            px.set([0.6, 0.6, 0.6, 0.6], i * 4);
        }
        expect(insideCount(build(px, "alpha"))).toBe(W * H);
        expect(insideCount(build(px, "luminance"))).toBe(W * H);
        px.fill(0.4);
        expect(build(px, "alpha")).toBeNull();
        expect(build(px, "luminance")).toBeNull();
    });

    test("an unknown channel reads as alpha", () => {
        const shape = build(
            image(),
            "luma" as unknown as Parameters<typeof buildShape>[3],
        );
        expect(insideCount(shape)).toBe((W / 2) * H);
    });
});

// A 40 x 30 mask, top-down rows: one white block in the top-left,
// touching the top edge. In world units (long side 2, y up) it spans
// x -0.8..-0.2 and y 0.25..0.75.
const MW = 40;
const MH = 30;
function topLeftBlock(): Uint8Array {
    const px = new Uint8Array(MW * MH * 4);
    for (let y = 0; y < 10; y++) {
        for (let x = 4; x < 16; x++) {
            px.set([255, 255, 255, 255], (y * MW + x) * 4);
        }
    }
    return px;
}

/** Channel `c` of an RGBA grid on the SDF's grid, at world point (wx, wy). */
function at(
    grid: Float32Array,
    shape: Pick<ShapeData, "sdfRect" | "sdfW" | "sdfH">,
    wx: number,
    wy: number,
    c = 0,
    stride = 4,
): number {
    const [minX, minY, sizeX, sizeY] = shape.sdfRect;
    const i = Math.floor(((wx - minX) / sizeX) * shape.sdfW);
    const j = Math.floor(((wy - minY) / sizeY) * shape.sdfH);
    return grid[(j * shape.sdfW + i) * stride + c];
}

describe("orientation: top-down pixels in, y-up world out", () => {
    const shape = buildShapeJob({
        pixels: topLeftBlock(),
        mw: MW,
        mh: MH,
        channel: "alpha",
        aspect: MW / MH,
        smoothRadius: 0,
        smoothPasses: 0,
        spawn: true,
        relief: { blur: 0, passes: 0, maxRadius: 0 },
    });
    if (!shape?.relief) {
        throw new Error("no shape");
    }
    const relief = shape.relief;

    test("the SDF is inside at the top-left only (world y up, rows bottom-up)", () => {
        expect(at(shape.sdf, shape, -0.5, 0.5)).toBeLessThan(0);
        expect(at(shape.sdf, shape, -0.5, -0.5)).toBeGreaterThan(0);
        expect(at(shape.sdf, shape, 0.5, 0.5)).toBeGreaterThan(0);
        // Row 0 of the grid is the bottom: the block's top row is near the last rows.
        const pad = (shape.sdfW - MW) / 2;
        const topRow = shape.sdfH - 1 - pad;
        expect(shape.sdf[(topRow * shape.sdfW + pad + 10) * 4]).toBeLessThan(0);
        expect(shape.sdf[(pad * shape.sdfW + pad + 10) * 4]).toBeGreaterThan(0);
    });

    test("the gradient points away from the block (down below it, world y up)", () => {
        expect(at(shape.sdf, shape, -0.5, 0.1, 2)).toBeLessThan(-0.9);
        expect(at(shape.sdf, shape, -0.5, 0.74, 2)).toBeGreaterThan(0.9);
    });

    test("spawn points lie on the block, in world units (y up)", () => {
        let minY = Number.POSITIVE_INFINITY;
        let maxX = Number.NEGATIVE_INFINITY;
        for (let k = 0; k < shape.spawn.length; k += 4) {
            maxX = Math.max(maxX, shape.spawn[k]);
            minY = Math.min(minY, shape.spawn[k + 1]);
        }
        expect(minY).toBeGreaterThan(0.2);
        expect(maxX).toBeLessThan(-0.15);
    });

    test("the relief is bright at the block, on the SDF's grid (world y up)", () => {
        expect(at(relief.lum, shape, -0.5, 0.5, 0, 1)).toBe(1);
        expect(at(relief.lum, shape, -0.5, -0.5, 0, 1)).toBe(0);
        expect(at(relief.map, shape, -0.5, 0.5)).toBe(1);
        expect(at(relief.map, shape, -0.5, -0.5)).toBe(0);
    });
});
