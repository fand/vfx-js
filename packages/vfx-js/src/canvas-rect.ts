import type { Rect } from "./rect.js";

/**
 * A rect in canvas CSS px, top-left origin.
 * @internal
 */
export type CanvasRect = {
    x: number;
    y: number;
    w: number;
    h: number;
};

/**
 * Convert a viewport Rect to canvas space, which extends `padding`
 * past the viewport on each side.
 * @internal
 */
export function rectToCanvasRect(
    rect: Rect,
    paddingX: number,
    paddingY: number,
): CanvasRect {
    return {
        x: rect.left + paddingX,
        y: rect.top + paddingY,
        w: rect.right - rect.left,
        h: rect.bottom - rect.top,
    };
}

/**
 * @internal
 */
export function getCanvasRect(
    x: number,
    y: number,
    w: number,
    h: number,
): CanvasRect {
    return { x, y, w, h };
}
