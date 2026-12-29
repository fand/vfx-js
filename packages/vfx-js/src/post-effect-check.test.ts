import { describe, expect, test } from "vitest";
import { checkPostEffects } from "./post-effect-check";
import type { VFXPass, VFXPostEffect } from "./types";

const GLSL = "void main() { outColor = vec4(1.0); }";
const WGSL = "@fragment fn main() -> @location(0) vec4f { return vec4f(1.0); }";

type List = (VFXPostEffect | VFXPass)[];
const check = (list: List, backend: "webgl" | "webgpu") => () =>
    checkPostEffects(list, backend);

describe("checkPostEffects", () => {
    test("accepts presets, the backend's language and a lone effect", () => {
        for (const backend of ["webgl", "webgpu"] as const) {
            expect(check([{ shader: "invert" }], backend)).not.toThrow();
            expect(
                check(
                    [{ frag: GLSL, wgsl: WGSL }, { shader: "invert" }],
                    backend,
                ),
            ).not.toThrow();
            expect(check([{ effect: {} }], backend)).not.toThrow();
        }
        expect(check([{ shader: GLSL }], "webgl")).not.toThrow();
        expect(check([{ frag: GLSL }], "webgl")).not.toThrow();
        expect(check([{ wgsl: WGSL }], "webgpu")).not.toThrow();
    });

    test("GLSL on WebGPU throws, with or without a preset in the list", () => {
        const lists: List[] = [
            [{ shader: GLSL }],
            [{ frag: GLSL }],
            [{ shader: "invert" }, { shader: GLSL }],
            [{ shader: "invert" }, { frag: GLSL }],
            [{ frag: GLSL }, { shader: "invert" }],
            [{ wgsl: WGSL }, { frag: GLSL }],
        ];
        for (const list of lists) {
            expect(check(list, "webgpu")).toThrow(/\[VFX-JS\].*WebGPU/);
        }
    });

    test("WGSL-only passes on WebGL throw, with or without a preset", () => {
        for (const list of [
            [{ wgsl: WGSL }],
            [{ shader: "invert" }, { wgsl: WGSL }],
        ] as List[]) {
            expect(check(list, "webgl")).toThrow(/\[VFX-JS\].*`frag`/);
        }
    });

    test("an unknown preset name throws on both backends", () => {
        for (const backend of ["webgl", "webgpu"] as const) {
            expect(check([{ shader: "notAPreset" }], backend)).toThrow(
                '[VFX-JS] "notAPreset" is not a shader preset.',
            );
            expect(
                check(
                    [{ shader: "invert" }, { shader: "notAPreset" }],
                    backend,
                ),
            ).toThrow(/not a shader preset/);
        }
    });

    test("a post effect without shader throws unless it is a lone effect", () => {
        for (const backend of ["webgl", "webgpu"] as const) {
            expect(check([{}], backend)).toThrow(/needs `shader`/);
            expect(
                check([{ effect: {} }, { shader: "invert" }], backend),
            ).toThrow(/needs `shader`/);
        }
    });
});
