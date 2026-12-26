import type { PixelRect, Uniform, Uniforms } from "../backend.js";
import { Vec2, Vec4 } from "../vec.js";

/*
 * The renderer works in top-left origin. GL is bottom-left, so the WebGL
 * backend converts here: viewports, scissors, and the uniforms that GLSL
 * reads with a y in them.
 */

/**
 * A top-left rect in a target `height` px tall, as bottom-left.
 * Float noise from the round trip is snapped, so GL's truncation of
 * viewport values gives the same pixels as before.
 * @internal
 */
export function flipRect(rect: PixelRect, height: number): PixelRect {
    return {
        x: snap(rect.x),
        y: snap(height - rect.y - rect.h),
        w: snap(rect.w),
        h: snap(rect.h),
    };
}

function snap(v: number): number {
    const r = Math.round(v);
    return Math.abs(v - r) < 1e-6 ? r : v;
}

function flipValue(u: Uniform): Uniform["value"] {
    const value = u.value;
    const flip = u.glFlip;
    if (!flip) {
        return value;
    }
    const size = flip.size ?? 0;
    if (value instanceof Vec2) {
        return new Vec2(value.x, flip.height - value.y - size);
    }
    if (value instanceof Vec4) {
        return new Vec4(
            value.x,
            flip.height - value.y - value.w,
            value.z,
            value.w,
        );
    }
    if (Array.isArray(value) && value.length === 4) {
        return [
            value[0],
            flip.height - value[1] - value[3],
            value[2],
            value[3],
        ];
    }
    if (Array.isArray(value) && value.length === 2) {
        return [value[0], flip.height - value[1] - size];
    }
    return value;
}

/**
 * The uniforms GLSL reads: values with `glFlip` turned bottom-left.
 * Returns `uniforms` itself when none has one.
 * @internal
 */
export function toBottomLeft(uniforms: Uniforms): Uniforms {
    let out: Uniforms | null = null;
    for (const [name, u] of Object.entries(uniforms)) {
        if (!u.glFlip || u.value === null) {
            continue;
        }
        out ??= { ...uniforms };
        out[name] = { value: flipValue(u) };
    }
    return out ?? uniforms;
}
