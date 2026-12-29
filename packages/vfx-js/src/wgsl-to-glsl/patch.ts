/*
 * Build-time patch for naga's GLSL ES 3.00 output.
 * naga keeps WGSL's top-left conventions as they are. The patch makes the
 * GLSL read top-left while every WebGL texture and target stays bottom-up,
 * so it draws the same image as the WGSL on WebGPU.
 * Runs only in `scripts/gen-glsl.mjs`; it never ships.
 */

import { forLoops, pruneFunctions } from "./optimize.js";

/** Uniform the WebGL backend sets to the target's height in px. */
export const TARGET_HEIGHT_UNIFORM = "vfxTargetHeight";

/** Varyings the WebGL vertex stage for generated shaders writes. */
export const VARYINGS = [
    "_vs2fs_location0",
    "_vs2fs_location1",
    "_vs2fs_location2",
] as const;

const HELPERS = {
    vfxFragCoord: `uniform float ${TARGET_HEIGHT_UNIFORM};
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, ${TARGET_HEIGHT_UNIFORM} - gl_FragCoord.y, gl_FragCoord.zw); }`,
    vfxFlipUV: "vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }",
    vfxTexture: `vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }`,
    vfxTextureLod:
        "vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }",
    // y of each gradient flips with the coordinate; the screen y flips too.
    vfxTextureGrad:
        "vec4 vfxTextureGrad(highp sampler2D s, vec2 c, vec2 dx, vec2 dy) { return textureGrad(s, vfxFlipUV(c), vec2(dx.x, -dx.y), vec2(-dy.x, dy.y)); }",
    vfxTexelFetch:
        "vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }",
    vfxDFdy: "#define vfxDFdy(x) (-dFdy(x))",
} as const;

type Helper = keyof typeof HELPERS;

const USES: Partial<Record<Helper, Helper[]>> = {
    vfxTexture: ["vfxFlipUV"],
    vfxTextureLod: ["vfxFlipUV"],
    vfxTextureGrad: ["vfxFlipUV"],
};

// Calls that need no change: size queries and sign-free derivatives.
const PASSTHROUGH = new Set(["textureSize", "dFdx", "fwidth"]);

const RENAME: Record<string, Helper> = {
    texture: "vfxTexture",
    textureLod: "vfxTextureLod",
    textureGrad: "vfxTextureGrad",
    texelFetch: "vfxTexelFetch",
    dFdy: "vfxDFdy",
};

// The offset must stay a constant expression, so these are rewritten inline.
// Values are argument indices.
const OFFSET: Record<
    string,
    { coord: number; offset: number; dx?: number; dy?: number }
> = {
    textureOffset: { coord: 1, offset: 2 },
    textureLodOffset: { coord: 1, offset: 3 },
    textureGradOffset: { coord: 1, offset: 4, dx: 2, dy: 3 },
};

// Texture and derivative builtins of GLSL ES 3.00, plus later ones naga may emit.
const GLSL_BUILTINS = new Set([
    "texture",
    "textureProj",
    "textureLod",
    "textureOffset",
    "texelFetch",
    "texelFetchOffset",
    "textureProjOffset",
    "textureLodOffset",
    "textureProjLod",
    "textureProjLodOffset",
    "textureGrad",
    "textureGradOffset",
    "textureProjGrad",
    "textureProjGradOffset",
    "textureSize",
    "textureGather",
    "textureGatherOffset",
    "textureGatherOffsets",
    "textureQueryLod",
    "textureQueryLevels",
    "textureSamples",
    "imageLoad",
    "imageStore",
    "imageSize",
    "dFdx",
    "dFdy",
    "dFdxFine",
    "dFdyFine",
    "dFdxCoarse",
    "dFdyCoarse",
    "fwidth",
    "fwidthFine",
    "fwidthCoarse",
    "interpolateAtCentroid",
    "interpolateAtSample",
    "interpolateAtOffset",
]);

// The WebGL backend binds only 2D float textures.
const UNSUPPORTED_SAMPLERS =
    /\b([iu]?sampler(?:Cube\w*|3D|2DArray\w*|2DShadow|2DMS\w*)|[iu]sampler2D)\b/;
const UNSUPPORTED_BUILTINS =
    /\b(gl_PointCoord|gl_SamplePosition|gl_SampleID|gl_FragDepth)\b/;

function fail(message: string): never {
    throw new Error(`wgsl-to-glsl: ${message}`);
}

function stripComments(code: string): string {
    return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}

/** Split "a, f(b, c), d" at top-level commas. */
function splitArgs(s: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let cur = "";
    for (const ch of s) {
        if (ch === "(" || ch === "[") {
            depth++;
        }
        if (ch === ")" || ch === "]") {
            depth--;
        }
        if (ch === "," && depth === 0) {
            out.push(cur.trim());
            cur = "";
        } else {
            cur += ch;
        }
    }
    if (cur.trim()) {
        out.push(cur.trim());
    }
    return out;
}

/** Index of the ")" that closes the "(" at `open`. */
function closeParen(src: string, open: number): number {
    let depth = 0;
    for (let i = open; i < src.length; i++) {
        if (src[i] === "(") {
            depth++;
        } else if (src[i] === ")" && --depth === 0) {
            return i;
        }
    }
    return fail("unbalanced parentheses");
}

/** Group 0 texture names by binding, read from the WGSL source. */
export function textureBindings(wgsl: string): Map<number, string> {
    const out = new Map<number, string>();
    const re =
        /@group\s*\(\s*0\s*\)\s*@binding\s*\(\s*(\d+)\s*\)\s*var\s+(\w+)\s*:\s*texture_2d\s*<\s*f32\s*>/g;
    for (const m of stripComments(wgsl).matchAll(re)) {
        out.set(Number(m[1]), m[2]);
    }
    return out;
}

/** Rewrite every texture read, derivative and `gl_FragCoord` to read top-left. */
function patchReads(glsl: string, used: Set<Helper>): string {
    const callRe = /\b([A-Za-z_]\w*)\s*\(/g;
    let out = "";
    let last = 0;
    for (let m = callRe.exec(glsl); m; m = callRe.exec(glsl)) {
        const name = m[1];
        if (!GLSL_BUILTINS.has(name) || PASSTHROUGH.has(name)) {
            continue;
        }
        const helper = RENAME[name];
        if (helper) {
            used.add(helper);
            out += `${glsl.slice(last, m.index)}${helper}(`;
            last = m.index + m[0].length;
            continue;
        }
        const spec = OFFSET[name];
        if (spec) {
            const open = m.index + m[0].length - 1;
            const close = closeParen(glsl, open);
            const args = splitArgs(glsl.slice(open + 1, close));
            // naga moves nested calls into temporaries, so none is expected here.
            if (/\b(texture\w*|texel\w*|dFd\w+)\s*\(/.test(args.join(","))) {
                fail(`nested texture call inside ${name}`);
            }
            used.add("vfxFlipUV");
            args[spec.coord] = `vfxFlipUV(${args[spec.coord]})`;
            args[spec.offset] = `(${args[spec.offset]}) * ivec2(1, -1)`;
            if (spec.dx !== undefined && spec.dy !== undefined) {
                args[spec.dx] = `((${args[spec.dx]}) * vec2(1.0, -1.0))`;
                args[spec.dy] = `((${args[spec.dy]}) * vec2(-1.0, 1.0))`;
            }
            out += `${glsl.slice(last, m.index)}${name}(${args.join(", ")})`;
            last = close + 1;
            callRe.lastIndex = last;
            continue;
        }
        fail(`unknown texture or derivative builtin "${name}"`);
    }
    out += glsl.slice(last);

    if (/\bgl_FragCoord\b/.test(out)) {
        used.add("vfxFragCoord");
        out = out.replace(/\bgl_FragCoord\b/g, "vfxFragCoord()");
    }
    return out;
}

/** naga names each texture after its binding; give it the WGSL name. */
function renameTextures(
    glsl: string,
    textures: Map<number, string>,
    stage: "vs" | "fs",
): string {
    let out = glsl;
    const declRe = new RegExp(
        `uniform\\s+highp\\s+sampler2D\\s+(_group_(\\d+)_binding_(\\w+?)_${stage})\\s*;`,
        "g",
    );
    for (const m of glsl.matchAll(declRe)) {
        const [, nagaName, group, binding] = m;
        if (group !== "0" || !/^\d+$/.test(binding)) {
            fail(`unexpected texture binding ${nagaName}`);
        }
        const name = textures.get(Number(binding));
        if (!name) {
            fail(`no texture_2d<f32> at group 0 binding ${binding}`);
        }
        // A local or function with the same name would be shadowed.
        if (new RegExp(`(?<!\\.)\\b${name}\\b`).test(out)) {
            fail(`"${name}" is used in the GLSL already; rename the texture`);
        }
        out = out.replace(new RegExp(`\\b${nagaName}\\b`, "g"), name);
    }
    // The uniform block's member is the only binding name left.
    const member = /\buniform\s+\w+\s*\{\s*\w+\s+(\w+)\s*;\s*\}/.exec(out)?.[1];
    for (const [left] of out.matchAll(/\b_group_\d+_binding_\w+?_[vf]s\b/g)) {
        if (left !== member) {
            fail(`unmapped binding ${left}`);
        }
    }
    return out;
}

/**
 * Fail on inputs and outputs the WebGL vertex stage and targets don't provide.
 * With its own vertex stage, the module passes any inputs it likes.
 */
function checkInterface(glsl: string, ownVertex: boolean): void {
    for (const m of glsl.matchAll(
        /^\s*(?:smooth\s+|flat\s+)?in\s+(\w+)\s+(\w+)\s*;/gm,
    )) {
        const [, type, name] = m;
        if (
            !ownVertex &&
            (!(VARYINGS as readonly string[]).includes(name) || type !== "vec2")
        ) {
            fail(
                `unsupported fragment input "${type} ${name}"; use @location(0..2) vec2f, or add a @vertex entry point`,
            );
        }
    }
    const outs = [
        ...glsl.matchAll(
            /^\s*layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*out\s+\w+\s+(\w+)\s*;/gm,
        ),
    ];
    // Several targets take outputs @location(0) to @location(n - 1).
    const locations = outs.map((o) => Number(o[1])).sort((a, b) => a - b);
    if (locations.length === 0 || locations.some((l, i) => l !== i)) {
        fail("expected outputs at @location(0) up to @location(n - 1)");
    }
    const blocks = glsl.match(/\buniform\s+\w+\s*\{/g) ?? [];
    if (blocks.length > 1) {
        fail("expected at most one uniform block");
    }
    // std140 puts each column of a matCx2 16 bytes apart; WGSL uses 8.
    const blockType = /\buniform\s+\w+\s*\{\s*(\w+)\s+\w+\s*;/.exec(glsl)?.[1];
    const body = blockType
        ? new RegExp(`struct\\s+${blockType}\\s*\\{([^}]*)\\}`).exec(glsl)?.[1]
        : undefined;
    const narrow = body?.match(/\bmat[234]x2\s+\w+/);
    if (narrow) {
        fail(
            `uniform "${narrow[0]}": std140 lays out matCx2 apart from WGSL; use vec4 fields`,
        );
    }
}

function prelude(used: Set<Helper>): string {
    for (const h of [...used]) {
        for (const dep of USES[h] ?? []) {
            used.add(dep);
        }
    }
    // Keep a fixed order so dependencies come first.
    return (Object.keys(HELPERS) as Helper[])
        .filter((h) => used.has(h))
        .map((h) => HELPERS[h])
        .join("\n");
}

/**
 * Patch naga's GLSL ES 3.00 fragment output of `wgsl`.
 * Throws on anything the WebGL backend can't run the same way as WebGPU.
 */
export function patchFragment(glsl: string, wgsl: string): string {
    checkCommon(glsl);
    checkInterface(glsl, hasVertexEntry(wgsl));
    const used = new Set<Helper>();
    let out = patchReads(forLoops(pruneFunctions(glsl)), used);
    out = renameTextures(out, textureBindings(wgsl), "fs");
    return withHelpers(out, used);
}

/**
 * Patch naga's GLSL ES 3.00 vertex output of the `@vertex` entry point of `wgsl`.
 * Texture reads flip like in the fragment stage. Clip z goes from WebGPU's
 * 0..1 to GL's -1..1, so both backends clip and store the same depth.
 * Points get WebGPU's 1 px size; GLSL leaves it undefined unless set.
 */
export function patchVertex(glsl: string, wgsl: string): string {
    checkCommon(glsl);
    const used = new Set<Helper>();
    let out = patchReads(forLoops(pruneFunctions(glsl)), used);
    if (used.has("vfxFragCoord") || used.has("vfxDFdy")) {
        fail("unexpected fragment builtin in the vertex stage");
    }
    out = renameTextures(out, textureBindings(wgsl), "vs");
    if (!/\bvoid\s+main\s*\(\s*\)/.test(out)) {
        fail("no main()");
    }
    out = out.replace(/\bvoid\s+main\s*\(\s*\)/, "void vfxVertexMain()");
    out += `
void main() {
    vfxVertexMain();
    gl_Position.z = 2.0 * gl_Position.z - gl_Position.w;
    gl_PointSize = 1.0;
}
`;
    return withHelpers(out, used);
}

/** Whether a WGSL module brings its own vertex stage. */
export function hasVertexEntry(wgsl: string): boolean {
    return /@vertex\b/.test(stripComments(wgsl));
}

function checkCommon(glsl: string): void {
    if (!/^#version 300 es\b/.test(glsl)) {
        fail("expected GLSL ES 3.00");
    }
    const badSampler = glsl.match(UNSUPPORTED_SAMPLERS);
    if (badSampler) {
        fail(`unsupported sampler type ${badSampler[1]}`);
    }
    const badBuiltin = glsl.match(UNSUPPORTED_BUILTINS);
    if (badBuiltin) {
        fail(`unsupported builtin ${badBuiltin[1]}`);
    }
    // naga renames a second WGSL name `gl` to `gl_1`, which GLSL reserves.
    const reserved = glsl.match(/\b(gl_\d+)\b/);
    if (reserved) {
        fail(
            `naga named a variable ${reserved[1]}, which GLSL reserves: rename the WGSL names \`gl\``,
        );
    }
}

function withHelpers(out: string, used: Set<Helper>): string {
    const anchor = "precision highp int;\n";
    const at = out.indexOf(anchor);
    if (at < 0) {
        fail("no precision line");
    }
    const helpers = prelude(used);
    if (!helpers) {
        return out;
    }
    const i = at + anchor.length;
    return `${out.slice(0, i)}\n${helpers}\n${out.slice(i)}`;
}
