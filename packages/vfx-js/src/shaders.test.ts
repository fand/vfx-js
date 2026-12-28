import { describe, expect, test } from "vitest";
import type { ShaderPreset } from "./constants";
import { isShaderPreset } from "./preset-shaders";
import { shaders } from "./shaders";

// tsc fails when a ShaderPreset is missing here.
const ALL_PRESETS: Record<ShaderPreset, true> = {
    none: true,
    uvGradient: true,
    rainbow: true,
    glitch: true,
    rgbGlitch: true,
    rgbShift: true,
    shine: true,
    blink: true,
    spring: true,
    duotone: true,
    tritone: true,
    hueShift: true,
    sinewave: true,
    pixelate: true,
    halftone: true,
    slitScanReveal: true,
    warpReveal: true,
    pixelateReveal: true,
    focusReveal: true,
    slitScanTransition: true,
    warpTransition: true,
    pixelateTransition: true,
    focusTransition: true,
    invert: true,
    grayscale: true,
    vignette: true,
    chromatic: true,
};

describe("shaders", () => {
    test("has GLSL for every preset name", () => {
        for (const name of Object.keys(ALL_PRESETS)) {
            expect(isShaderPreset(name)).toBe(true);
            expect(shaders[name as ShaderPreset]).toMatch(/void main\s*\(/);
        }
        expect(Object.keys(shaders).sort()).toEqual(
            Object.keys(ALL_PRESETS).sort(),
        );
    });

    test("legacy names share the reveal GLSL", () => {
        expect(shaders.warpTransition).toBe(shaders.warpReveal);
        expect(shaders.slitScanTransition).toBe(shaders.slitScanReveal);
        expect(shaders.pixelateTransition).toBe(shaders.pixelateReveal);
        expect(shaders.focusTransition).toBe(shaders.focusReveal);
    });
});
