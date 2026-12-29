import { readdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { sourceHash } from "../../../scripts/glsl-hash.mjs";

const dir = dirname(fileURLToPath(import.meta.url));
const sources = readdirSync(dir)
    .filter((f) => f.endsWith(".wgsl.ts") && !f.startsWith("_"))
    .map((f) => f.slice(0, -".wgsl.ts".length));

// Checks without naga: the hash covers the WGSL and the generator.
describe("generated GLSL", () => {
    test.each(sources)("%s.glsl.ts is up to date", async (name) => {
        const { wgsl } = await import(`./${name}.wgsl.ts`);
        const generated = await import(`./${name}.glsl.ts`).catch(() => null);
        const message = `src/transition/shaders/${name}.glsl.ts is stale. Run: pnpm --filter @vfx-js/core gen:glsl (needs naga-cli 30.0.2, see CONTRIBUTING.md)`;
        expect(generated?.hash, message).toBe(sourceHash(wgsl));
        expect(Object.keys(generated?.glsl ?? {}), message).toEqual(
            Object.keys(wgsl),
        );
    });

    test.each(sources)("%s: every GLSL chunk is up to date", async (name) => {
        const { wgsl, glslChunks } = await import(`./${name}.wgsl.ts`);
        if (!glslChunks) {
            return;
        }
        for (const key of Object.keys(wgsl)) {
            const chunk = await import(`./${name}.${key}.glsl.ts`).catch(
                () => null,
            );
            expect(
                chunk?.hash,
                `src/transition/shaders/${name}.${key}.glsl.ts is stale. Run: pnpm --filter @vfx-js/core gen:glsl`,
            ).toBe(sourceHash(wgsl));
        }
    });
});
