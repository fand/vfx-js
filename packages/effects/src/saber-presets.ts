import { DEFAULT_DISTORTION } from "./_saber-glow.js";
import { lightOptions, transportOptions } from "./_saber-preset-data.js";
import type { SaberOptions } from "./saber.js";

/** Named looks for SaberEffect. */
export type SaberPresetName =
    | "plasma"
    | "blaze"
    | "sunbeam"
    | "frost"
    | "toxic"
    | "ember"
    | "ghost"
    | "storm"
    | "portal"
    | "neon"
    | "flame";

// Reset appearance on every selection, retaining source, edge, pad and reveal.
const BASE = {
    thickness: 2,
    coreSoftness: 0,
    coreBlendOnTop: false,

    flickerIntensity: 0,
    flickerSpeed: 12,
    flickerSeed: 0,
} satisfies SaberOptions;

function look(name: SaberPresetName): SaberOptions {
    const light = lightOptions(name);
    const transport = transportOptions(name);
    const result: SaberOptions = {
        ...BASE,
        ...light,
        coreDistortion: Object.freeze({
            ...DEFAULT_DISTORTION,
            ...transport.core,
        }),
        glowDistortion: Object.freeze({
            ...DEFAULT_DISTORTION,
            ...transport.glow,
        }),
        glowLayers: light.glowLayers.map((layer) =>
            Object.freeze({ ...layer }),
        ) as NonNullable<SaberOptions["glowLayers"]>,
    };
    Object.freeze(result.glowLayers);
    return Object.freeze(result);
}

/**
 * Immutable appearance recipes. Use `new SaberEffect({ preset: "neon" })`
 * or `effect.setParams({ preset: "flame", color: "#ff6633" })`.
 * Explicit options override the preset; nested values are copied per instance.
 * Source, edge detection, pad and reveal settings are not part of these recipes.
 */
export const SABER_PRESETS: Readonly<Record<SaberPresetName, SaberOptions>> =
    Object.freeze({
        plasma: look("plasma"),
        blaze: look("blaze"),
        sunbeam: look("sunbeam"),
        frost: look("frost"),
        toxic: look("toxic"),
        ember: look("ember"),
        ghost: look("ghost"),
        storm: look("storm"),
        portal: look("portal"),
        neon: look("neon"),
        flame: look("flame"),
    });
