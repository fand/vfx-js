// Shared bits between particle.ts and particle-explode.ts.

// Quad expanded around each particle in the vertex shader; pointSize
// is applied in NDC using elementPixel so quads stay visually sized
// regardless of buffer scale.
export const QUAD_VERTS = new Float32Array([
    -0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5,
]);

// Smallest power-of-two square grid that fits `count` slots.
export function stateSizeFromCount(count: number): number {
    const n = sanitizeCount(count);
    return 2 ** Math.ceil(Math.log2(Math.sqrt(n)));
}

// Coerce user input to a valid particle count. NaN / non-finite /
// negative / fractional values fall back to a positive integer.
export function sanitizeCount(count: number): number {
    if (!Number.isFinite(count)) {
        return 1;
    }
    return Math.max(1, Math.floor(count));
}

export function hexToRgb(hex: number): [number, number, number] {
    const c = hex | 0;
    return [
        ((c >> 16) & 0xff) / 255,
        ((c >> 8) & 0xff) / 255,
        (c & 0xff) / 255,
    ];
}

// Cap dt so tab-switch pauses don't teleport particles.
export const MAX_DT = 0.1;
export function clampDt(dt: number): number {
    return Math.min(MAX_DT, Math.max(0, dt));
}
