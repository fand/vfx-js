import { describe, expect, it } from "vitest";
import type { Uniforms } from "../backend.js";
import { Vec2, Vec4 } from "../vec.js";
import { flipRect, toBottomLeft } from "./flip.js";

describe("flipRect", () => {
    it("measures y from the bottom of the target", () => {
        expect(flipRect({ x: 10, y: 20, w: 30, h: 40 }, 100)).toEqual({
            x: 10,
            y: 40,
            w: 30,
            h: 40,
        });
    });

    it("is its own inverse", () => {
        const rect = { x: 1, y: 2, w: 3, h: 4 };
        expect(flipRect(flipRect(rect, 50), 50)).toEqual(rect);
    });

    it("snaps float noise, so GL's truncation keeps the old pixel", () => {
        // 10 - 3.3000000000000003 - 0.7 is 5.999999999999999, where 6 was
        // meant; GL would truncate it to 5.
        const rect = { x: 0, y: 1.1 + 2.2, w: 1, h: 0.7 };
        expect(10 - rect.y - rect.h).toBeLessThan(6);
        expect(flipRect(rect, 10).y).toBe(6);
        // Real fractions stay as they are.
        expect(flipRect({ x: 0, y: 10.25, w: 1, h: 2 }, 100).y).toBe(87.75);
    });
});

describe("toBottomLeft", () => {
    it("returns the same object when nothing needs a flip", () => {
        const uniforms: Uniforms = { time: { value: 1 } };
        expect(toBottomLeft(uniforms)).toBe(uniforms);
    });

    it("flips points, rects and UV rects, and leaves the input alone", () => {
        const uniforms: Uniforms = {
            mouse: { value: new Vec2(5, 15), glFlip: { height: 100 } },
            offset: {
                value: new Vec2(2, 30),
                glFlip: { height: 100, size: 50 },
            },
            viewport: {
                value: new Vec4(0, 10, 400, 60),
                glFlip: { height: 100 },
            },
            contentRectUv: {
                value: [0.1, 0.2, 0.3, 0.4],
                glFlip: { height: 1 },
            },
            point: { value: [3, 4], glFlip: { height: 10, size: 1 } },
            time: { value: 1 },
        };
        const out = toBottomLeft(uniforms);
        expect(out.mouse.value).toEqual(new Vec2(5, 85));
        expect(out.offset.value).toEqual(new Vec2(2, 20));
        expect(out.viewport.value).toEqual(new Vec4(0, 30, 400, 60));
        const uv = out.contentRectUv.value as number[];
        expect(uv[1]).toBeCloseTo(0.4);
        expect(out.point.value).toEqual([3, 5]);
        expect(out.time).toBe(uniforms.time);
        expect(uniforms.mouse.value).toEqual(new Vec2(5, 15));
    });

    it("skips null values", () => {
        const uniforms: Uniforms = {
            mouse: { value: null, glFlip: { height: 100 } },
        };
        expect(toBottomLeft(uniforms)).toBe(uniforms);
    });
});
