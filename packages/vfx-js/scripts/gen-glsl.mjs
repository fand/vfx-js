// Make GLSL ES 3.00 from WGSL for the WebGL2 backend.
//
// Usage: node gen-glsl.mjs <dir>...
//   For each <dir>/<name>.wgsl.ts (files starting with "_" are skipped), reads
//   its `wgsl` export, a record of WGSL modules, and writes
//   <dir>/<name>.glsl.ts with the same keys: the fragment GLSL, or
//   `{ vert, frag }` for a module with a @vertex entry point.
//   Needs naga-cli 30.0.2 on PATH, or its path in $NAGA:
//   cargo install naga-cli --version 30.0.2
import { execFileSync } from "node:child_process";
import {
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { NAGA_VERSION, sourceHash } from "./glsl-hash.mjs";

// TypeScript sources import "./x.js" for "./x.ts".
registerHooks({
    resolve(specifier, context, next) {
        try {
            return next(specifier, context);
        } catch (err) {
            if (specifier.startsWith(".") && specifier.endsWith(".js")) {
                return next(specifier.replace(/\.js$/, ".ts"), context);
            }
            throw err;
        }
    },
});

const { patchFragment, patchVertex } = await import(
    "../src/wgsl-to-glsl/patch.ts"
);

const nagaBin = process.env.NAGA ?? "naga";
const version = execFileSync(nagaBin, ["--version"], {
    encoding: "utf8",
}).trim();
if (!version.endsWith(NAGA_VERSION)) {
    throw new Error(
        `gen-glsl: needs naga ${NAGA_VERSION}, got "${version}". Run: cargo install naga-cli --version ${NAGA_VERSION}`,
    );
}

const tmp = mkdtempSync(join(tmpdir(), "vfx-gen-glsl-"));

/** naga's GLSL ES 3.00 for one entry point of `wgsl`. */
function naga(wgsl, entry, ext, label) {
    const input = join(tmp, "in.wgsl");
    const output = join(tmp, `out.${ext}`);
    writeFileSync(input, wgsl);
    try {
        execFileSync(
            nagaBin,
            [
                input,
                output,
                "--profile",
                "es300",
                "--keep-coordinate-space",
                "--entry-point",
                entry,
            ],
            { stdio: ["ignore", "ignore", "pipe"] },
        );
    } catch (err) {
        throw new Error(`gen-glsl: naga failed on ${label}:\n${err.stderr}`);
    }
    return readFileSync(output, "utf8");
}

/** The patched GLSL of `wgsl`: a string, or `{ vert, frag }` with a @vertex. */
function toGlsl(wgsl, label) {
    const fragEntry = /@fragment\s+fn\s+(\w+)/.exec(wgsl)?.[1];
    if (!fragEntry) {
        throw new Error(`gen-glsl: ${label} has no @fragment entry point`);
    }
    const vertEntry = /@vertex\s+fn\s+(\w+)/.exec(wgsl)?.[1];
    try {
        const frag = patchFragment(naga(wgsl, fragEntry, "frag", label), wgsl);
        if (!vertEntry) {
            return frag;
        }
        const vert = patchVertex(naga(wgsl, vertEntry, "vert", label), wgsl);
        return { vert, frag };
    } catch (err) {
        throw new Error(
            err.message.startsWith("gen-glsl")
                ? err.message
                : `gen-glsl: ${label}: ${err.message}`,
        );
    }
}

function literal(text) {
    const escaped = text
        .replace(/\\/g, "\\\\")
        .replace(/`/g, "\\`")
        .replace(/\$\{/g, "\\${");
    return `\`${escaped}\``;
}

const HEADER = (name) => [
    `// Generated from ${name}.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.`,
    "// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.",
];

function value(glsl) {
    return typeof glsl === "string"
        ? literal(glsl)
        : `{ vert: ${literal(glsl.vert)}, frag: ${literal(glsl.frag)} }`;
}

// With `glslChunks`, each key's GLSL goes in its own file,
// `<name>.<key>.glsl.ts`, and `<name>.glsl.ts` maps keys to loaders,
// so an app loads only the GLSL of the variant it draws.
function generate(file) {
    const name = basename(file, ".wgsl.ts");
    const dir = join(file, "..");
    return import(pathToFileURL(file).href).then(({ wgsl, glslChunks }) => {
        if (!wgsl || typeof wgsl !== "object") {
            throw new Error(`gen-glsl: ${file} has no \`wgsl\` export`);
        }
        const lines = [
            ...HEADER(name),
            `export const hash = "${sourceHash(wgsl)}";`,
            "",
            "export const glsl = {",
        ];
        const chunkRe = new RegExp(
            `^${name.replace(/[.-]/g, "\\$&")}\\.(\\w+)\\.glsl\\.ts$`,
        );
        const stale = new Set(readdirSync(dir).filter((f) => chunkRe.test(f)));
        for (const key of Object.keys(wgsl)) {
            if (!/^[A-Za-z_]\w*$/.test(key)) {
                throw new Error(
                    `gen-glsl: ${file}: key "${key}" is not an identifier`,
                );
            }
            const glsl = toGlsl(wgsl[key], `${name}.${key}`);
            if (!glslChunks) {
                lines.push(`    ${key}: ${value(glsl)},`);
                continue;
            }
            const chunk = `${name}.${key}.glsl.ts`;
            stale.delete(chunk);
            writeFileSync(
                join(dir, chunk),
                [
                    ...HEADER(name),
                    `export const hash = "${sourceHash(wgsl)}";`,
                    `export const glsl = ${value(glsl)};`,
                    "",
                ].join("\n"),
            );
            lines.push(
                `    ${key}: () => import("./${name}.${key}.glsl.js").then((m) => m.glsl),`,
            );
        }
        for (const f of stale) {
            rmSync(join(dir, f));
        }
        lines.push("};", "");
        const out = join(dir, `${name}.glsl.ts`);
        writeFileSync(out, lines.join("\n"));
        console.log(`${out}: ${Object.keys(wgsl).length} shaders`);
    });
}

try {
    const dirs = process.argv.slice(2);
    if (dirs.length === 0) {
        throw new Error("gen-glsl: give one or more directories");
    }
    for (const dir of dirs) {
        const files = readdirSync(dir)
            .filter((f) => f.endsWith(".wgsl.ts") && !f.startsWith("_"))
            .sort();
        for (const f of files) {
            await generate(resolve(dir, f));
        }
    }
} finally {
    rmSync(tmp, { recursive: true, force: true });
}
