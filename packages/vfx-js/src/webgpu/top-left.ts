import type { PixelRect } from "../backend.js";
import { Vec2, Vec4 } from "../vec.js";

/*
 * The player works in WebGL's bottom-left origin.
 * WGSL sees WebGPU's top-left origin, so the WebGPU backend converts here.
 */

/** A bottom-left rect in a target `height` px tall, as top-left. @internal */
export function flipRect(rect: PixelRect, height: number): PixelRect {
    return { x: rect.x, y: height - rect.y - rect.h, w: rect.w, h: rect.h };
}

/**
 * Built-in uniforms with a y, converted to top-left for a target
 * `height` px tall:
 *   - `mouse`: a point.
 *   - `offset`: the bottom-left corner of a `resolution`-sized rect,
 *     so it becomes the rect's top-left corner.
 *   - `viewport`: a rect `(x, y, w, h)`.
 * Only the player's `Vec2` / `Vec4` values are converted; user values
 * are numbers or arrays and pass through as given.
 * @internal
 */
export function toTopLeft(
    values: Readonly<Record<string, unknown>>,
    height: number,
): Record<string, unknown> {
    const out: Record<string, unknown> = { ...values };
    const { mouse, offset, resolution, viewport } = values;
    if (mouse instanceof Vec2) {
        out.mouse = new Vec2(mouse.x, height - mouse.y);
    }
    if (offset instanceof Vec2) {
        const h = resolution instanceof Vec2 ? resolution.y : 0;
        out.offset = new Vec2(offset.x, height - offset.y - h);
    }
    if (viewport instanceof Vec4) {
        out.viewport = new Vec4(
            viewport.x,
            height - viewport.y - viewport.w,
            viewport.z,
            viewport.w,
        );
    }
    return out;
}
