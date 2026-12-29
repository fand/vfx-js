// Hashes that tell whether generated GLSL is stale, without running naga.
// Shared by gen-glsl.mjs and the tests that check its output.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const NAGA_VERSION = "30.0.2";

const here = dirname(fileURLToPath(import.meta.url));

// Files whose change changes the output.
const GENERATOR_FILES = [
    join(here, "gen-glsl.mjs"),
    join(here, "glsl-hash.mjs"),
    join(here, "../src/wgsl-to-glsl/patch.ts"),
    join(here, "../src/wgsl-to-glsl/optimize.ts"),
];

function sha256(text) {
    return createHash("sha256").update(text).digest("hex");
}

/** Hash of the generator: its files and the naga version. */
export function generatorHash() {
    const files = GENERATOR_FILES.map((f) =>
        readFileSync(f, "utf8").replace(/\r\n/g, "\n"),
    );
    return sha256([NAGA_VERSION, ...files].join("\0"));
}

/** Hash stored in a generated file: the generator and every WGSL entry. */
export function sourceHash(wgsl) {
    const entries = Object.keys(wgsl)
        .sort()
        .map((k) => `${k}\0${wgsl[k]}`);
    return sha256([generatorHash(), ...entries].join("\0")).slice(0, 16);
}
