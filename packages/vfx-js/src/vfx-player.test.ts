import { afterEach, describe, expect, test, vi } from "vitest";
import type { Uniforms } from "./backend";
import { createIntersectionState } from "./intersection-state";
import { RECT_ZERO } from "./rect";
import {
    getIntermediatePassUniforms,
    isRectInViewport,
    parseIntersectionOpts,
    parseOverflowOpts,
    setIntersectionUniforms,
    updateIntersection,
} from "./vfx-player";

describe("parseOverflowOpts", () => {
    test('true => "fullscreen"', () => {
        expect(parseOverflowOpts(true)).toStrictEqual([true, RECT_ZERO]);
    });

    test("undefined => 0", () => {
        expect(parseOverflowOpts(undefined)).toStrictEqual([
            false,
            {
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
            },
        ]);
    });

    test("number", () => {
        expect(parseOverflowOpts(100)).toStrictEqual([
            false,
            {
                top: 100,
                right: 100,
                bottom: 100,
                left: 100,
            },
        ]);
    });

    test("number array", () => {
        expect(parseOverflowOpts([0, 100, 200, 300])).toStrictEqual([
            false,
            {
                top: 0,
                right: 100,
                bottom: 200,
                left: 300,
            },
        ]);
    });

    test("object", () => {
        expect(parseOverflowOpts({})).toStrictEqual([
            false,
            {
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
            },
        ]);
        expect(parseOverflowOpts({ top: 100 })).toStrictEqual([
            false,
            {
                top: 100,
                right: 0,
                bottom: 0,
                left: 0,
            },
        ]);
        expect(parseOverflowOpts({ left: 100 })).toStrictEqual([
            false,
            {
                top: 0,
                right: 0,
                bottom: 0,
                left: 100,
            },
        ]);
        expect(parseOverflowOpts({ top: 100, left: 200 })).toStrictEqual([
            false,
            {
                top: 100,
                right: 0,
                bottom: 0,
                left: 200,
            },
        ]);
        expect(
            parseOverflowOpts({ top: 100, right: 200, bottom: 300, left: 400 }),
        ).toStrictEqual([
            false,
            {
                top: 100,
                right: 200,
                bottom: 300,
                left: 400,
            },
        ]);
    });
});

describe("isRectInViewport", () => {
    type Rect = Parameters<typeof isRectInViewport>[0];
    const rect = (x: number, y: number, w: number, h: number): Rect => {
        return {
            left: x,
            top: y,
            right: x + w,
            bottom: y + h,
        } as Rect;
    };

    test("no overflow", () => {
        expect(isRectInViewport(rect(0, 0, 1, 1), rect(0, 0, 1, 1))).toBe(true);

        // adjacent rects
        expect(
            isRectInViewport(
                rect(0, 0, 1, 1),
                rect(-1, 0, 1, 1), // left
            ),
        ).toBe(true);
        expect(
            isRectInViewport(
                rect(0, 0, 1, 1),
                rect(1, 0, 1, 1), // right
            ),
        ).toBe(true);
        expect(
            isRectInViewport(
                rect(0, 0, 1, 1),
                rect(0, -1, 1, 1), // top
            ),
        ).toBe(true);
        expect(
            isRectInViewport(
                rect(0, 0, 1, 1),
                rect(0, 1, 1, 1), // bottom
            ),
        ).toBe(true);

        // distant rects
        expect(
            isRectInViewport(
                rect(0, 0, 1, 1),
                rect(-2, 0, 1, 1), // 1px left
            ),
        ).toBe(false);
        expect(
            isRectInViewport(
                rect(0, 0, 1, 1),
                rect(2, 0, 1, 1), // 1px right
            ),
        ).toBe(false);
        expect(
            isRectInViewport(
                rect(0, 0, 1, 1),
                rect(0, -2, 1, 1), // 1px top
            ),
        ).toBe(false);
        expect(
            isRectInViewport(
                rect(0, 0, 1, 1),
                rect(0, 2, 1, 1), // 1px bottom
            ),
        ).toBe(false);
    });
});

describe("getIntermediatePassUniforms", () => {
    const pixelRatio = 2;
    const elementSize = { width: 100, height: 50 };
    // Canvas 300 CSS px tall; the element's top is 20 px down.
    const canvasH = 300;
    const rect = { x: 10, y: 20, w: 100, h: 50 };

    // The pre-top-left version: rects and mouse in bottom-left origin.
    function bottomLeftReference(
        glRect: { x: number; y: number; w: number; h: number },
        bufferGlRect: { x: number; y: number; w: number; h: number },
        passSize: readonly [number, number] | undefined,
        mouse: readonly [number, number],
        padding: readonly [number, number],
    ) {
        const mouseX = mouse[0] + padding[0] - bufferGlRect.x;
        const mouseY = mouse[1] + padding[1] - bufferGlRect.y;
        if (passSize) {
            return {
                offset: [0, 0],
                mouse: [
                    (mouseX / bufferGlRect.w) * passSize[0],
                    (mouseY / bufferGlRect.h) * passSize[1],
                ],
            };
        }
        return {
            offset: [
                (glRect.x - bufferGlRect.x) * pixelRatio,
                (glRect.y - bufferGlRect.y) * pixelRatio,
            ],
            mouse: [mouseX * pixelRatio, mouseY * pixelRatio],
        };
    }

    const flipRect = (r: typeof rect) => ({
        ...r,
        y: canvasH - r.y - r.h,
    });

    // GLSL reads `height - y - size`.
    const gl = (v: [number, number], f: { height: number; size?: number }) => [
        v[0],
        f.height - v[1] - (f.size ?? 0),
    ];

    // Each case: buffer rect, fixed size, pointer clientY, padding, and how
    // much taller `innerHeight` is than the viewport (a scrollbar).
    const cases = [
        { name: "no overflow", buffer: rect, size: undefined, extra: 0 },
        {
            name: "overflow",
            buffer: { x: 0, y: 10, w: 120, h: 70 },
            size: undefined,
            extra: 0,
        },
        {
            name: "fullscreen",
            buffer: { x: 0, y: 0, w: 400, h: canvasH },
            size: undefined,
            extra: 0,
        },
        {
            name: "fixed size",
            buffer: { x: 0, y: 10, w: 120, h: 70 },
            size: [60, 35] as const,
            extra: 0,
        },
        {
            name: "horizontal scrollbar",
            buffer: { x: 0, y: 10, w: 120, h: 70 },
            size: undefined,
            extra: 15,
        },
    ];

    for (const c of cases) {
        test(`${c.name}: GLSL gets the same values as before`, () => {
            const padding = [5, 5] as const;
            const clientY = 40;
            const innerHeight = canvasH - 2 * padding[1] + c.extra;
            const u = getIntermediatePassUniforms(
                elementSize,
                rect,
                c.buffer,
                c.size,
                [30, clientY],
                padding,
                pixelRatio,
                c.extra,
            );
            const old = bottomLeftReference(
                flipRect(rect),
                flipRect(c.buffer),
                c.size,
                [30, innerHeight - clientY],
                padding,
            );
            const offset = gl(u.offset, u.offsetGl);
            const mouse = gl(u.mouse, u.mouseGl);
            for (let i = 0; i < 2; i++) {
                expect(offset[i]).toBeCloseTo(old.offset[i]);
                expect(mouse[i]).toBeCloseTo(old.mouse[i]);
            }
        });
    }

    test("top-left values", () => {
        const buffer = { x: 0, y: 10, w: 120, h: 70 };
        const u = getIntermediatePassUniforms(
            elementSize,
            rect,
            buffer,
            undefined,
            [30, 40],
            [5, 5],
            pixelRatio,
        );
        expect(u.resolution).toEqual([200, 100]);
        // The element's top-left corner, 10 px below the buffer's top.
        expect(u.offset).toEqual([20, 20]);
        // The pointer, 35 px below the buffer's top.
        expect(u.mouse).toEqual([70, 70]);
    });

    test("fixed size uses the whole buffer", () => {
        const u = getIntermediatePassUniforms(
            elementSize,
            rect,
            { x: 0, y: 10, w: 120, h: 70 },
            [60, 35],
            [30, 40],
            [0, 0],
            pixelRatio,
        );
        expect(u.resolution).toEqual([60, 35]);
        expect(u.offset).toEqual([0, 0]);
        expect(u.mouse).toEqual([15, 15]);
    });
});

describe("parseIntersectionOpts", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    // Fresh module, so the once-per-page warning flags start unset.
    async function importFresh() {
        vi.resetModules();
        return (await import("./vfx-player")).parseIntersectionOpts;
    }

    test("defaults", () => {
        expect(parseIntersectionOpts(undefined)).toEqual({
            threshold: 0,
            leaveThreshold: 0,
            rootMargin: { top: 0, right: 0, bottom: 0, left: 0 },
            duration: 1,
        });
    });

    test("leaveThreshold defaults to threshold", () => {
        expect(parseIntersectionOpts({ threshold: 0.5 }).leaveThreshold).toBe(
            0.5,
        );
    });

    test("keeps leaveThreshold below threshold", () => {
        const opts = parseIntersectionOpts({
            threshold: 0.5,
            leaveThreshold: 0.2,
        });
        expect(opts.leaveThreshold).toBe(0.2);
    });

    test("keeps leaveThreshold above threshold", () => {
        const opts = parseIntersectionOpts({
            threshold: 0.2,
            leaveThreshold: 0.5,
        });
        expect(opts.leaveThreshold).toBe(0.5);
    });

    test("keeps a valid duration", () => {
        expect(parseIntersectionOpts({ duration: 0.5 }).duration).toBe(0.5);
    });

    test("falls back to duration 1, warns once", async () => {
        const parse = await importFresh();
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        expect(parse({ duration: 0 }).duration).toBe(1);
        expect(parse({ duration: -1 }).duration).toBe(1);
        expect(parse({ duration: Number.NaN }).duration).toBe(1);
        expect(parse({ duration: Number.POSITIVE_INFINITY }).duration).toBe(1);
        expect(warn).toHaveBeenCalledOnce();
    });
});

describe("updateIntersection", () => {
    function makeElement(now: number) {
        return {
            intersectionState: createIntersectionState(now),
            intersection: parseIntersectionOpts({ threshold: 0.5 }),
            isFullScreen: false,
            enterTime: now,
            leaveTime: Number.NEGATIVE_INFINITY,
        };
    }

    test("sets enterTime and resets leaveTime on enter", () => {
        const e = makeElement(0);
        updateIntersection(e, 1, true, 2);
        expect(e.enterTime).toBe(2);
        expect(e.leaveTime).toBe(Number.POSITIVE_INFINITY);
        expect(e.intersectionState.phase).toBe("entering");
    });

    test("sets leaveTime on leave", () => {
        const e = makeElement(0);
        updateIntersection(e, 1, true, 0);
        updateIntersection(e, 0, false, 3);
        expect(e.enterTime).toBe(0);
        expect(e.leaveTime).toBe(3);
    });

    test("resets leaveTime to +Infinity on re-enter", () => {
        const e = makeElement(0);
        updateIntersection(e, 1, true, 0);
        updateIntersection(e, 0, false, 1);
        updateIntersection(e, 1, true, 2);
        expect(e.enterTime).toBe(2);
        expect(e.leaveTime).toBe(Number.POSITIVE_INFINITY);
    });

    test("keeps the times while in/out does not change", () => {
        const e = makeElement(0);
        updateIntersection(e, 1, true, 1);
        updateIntersection(e, 1, true, 2);
        expect(e.enterTime).toBe(1);
        expect(e.leaveTime).toBe(Number.POSITIVE_INFINITY);
    });

    test("moves the progress", () => {
        const e = makeElement(0);
        updateIntersection(e, 1, true, 0);
        updateIntersection(e, 1, true, 0.25);
        expect(e.intersectionState.enterProgress).toBe(0.25);
    });

    test("full screen is always in", () => {
        const e = { ...makeElement(0), isFullScreen: true };
        updateIntersection(e, 0, false, 0);
        expect(e.intersectionState.isIn).toBe(true);
    });
});

describe("setIntersectionUniforms", () => {
    function makeUniforms(): Uniforms {
        return {
            intersection: { value: 0 },
            enterTime: { value: 0 },
            leaveTime: { value: 0 },
            enterProgress: { value: 0 },
            leaveProgress: { value: 0 },
        };
    }

    test("writes the progress and times", () => {
        const u = makeUniforms();
        const state = {
            ...createIntersectionState(0),
            enterProgress: 1,
            leaveProgress: 0.5,
        };
        setIntersectionUniforms(
            u,
            { intersectionState: state, enterTime: 1, leaveTime: 2 },
            0.75,
            3,
        );
        expect(u.intersection.value).toBe(0.75);
        expect(u.enterTime.value).toBe(2);
        expect(u.leaveTime.value).toBe(1);
        expect(u.enterProgress.value).toBe(1);
        expect(u.leaveProgress.value).toBe(0.5);
    });

    test("clamps infinite times", () => {
        const u = makeUniforms();
        setIntersectionUniforms(
            u,
            {
                intersectionState: createIntersectionState(0),
                enterTime: Number.NEGATIVE_INFINITY,
                leaveTime: Number.POSITIVE_INFINITY,
            },
            0,
            0,
        );
        expect(u.enterTime.value).toBe(1e6);
        expect(u.leaveTime.value).toBe(-1e6);
    });
});
