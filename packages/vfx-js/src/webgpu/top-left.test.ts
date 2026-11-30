import { describe, expect, it } from "vitest";
import { Vec2, Vec4 } from "../vec.js";
import { flipRect, toTopLeft } from "./top-left.js";

describe("flipRect", () => {
    it("measures y from the top of the target", () => {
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

    it("keeps a full-height rect at 0", () => {
        expect(flipRect({ x: 0, y: 0, w: 8, h: 100 }, 100).y).toBe(0);
    });
});

describe("toTopLeft", () => {
    // A 200x100 element whose bottom-left corner is at (50, 30) in a 400px tall target.
    const values = {
        resolution: new Vec2(200, 100),
        offset: new Vec2(50, 30),
        mouse: new Vec2(60, 380),
        viewport: new Vec4(0, 10, 400, 300),
        time: 1.5,
    };

    it("turns offset into the element's top-left corner", () => {
        const out = toTopLeft(values, 400);
        // Top edge: 400 - (30 + 100).
        expect(out.offset).toEqual(new Vec2(50, 270));
    });

    it("flips mouse as a point and viewport as a rect", () => {
        const out = toTopLeft(values, 400);
        expect(out.mouse).toEqual(new Vec2(60, 20));
        expect(out.viewport).toEqual(new Vec4(0, 90, 400, 300));
    });

    it("keeps the mouse at the same place relative to the element", () => {
        const out = toTopLeft(values, 400);
        const mouse = out.mouse as Vec2;
        const offset = out.offset as Vec2;
        // Bottom-left: mouse is 350px above the element's bottom edge.
        // Top-left: 100 - 350 below its top edge.
        expect(mouse.y - offset.y).toBe(100 - (380 - 30));
    });

    it("leaves sizes, scalars, user values and the input alone", () => {
        const user = { mouse: [1, 2], offset: [3, 4], resolution: [5, 6] };
        expect(toTopLeft(user, 400)).toEqual(user);
        const out = toTopLeft(values, 400);
        expect(out.resolution).toBe(values.resolution);
        expect(out.time).toBe(1.5);
        expect(values.offset).toEqual(new Vec2(50, 30));
    });

    it("flips offset as a point without a resolution", () => {
        expect(toTopLeft({ offset: new Vec2(0, 10) }, 100).offset).toEqual(
            new Vec2(0, 90),
        );
    });
});
