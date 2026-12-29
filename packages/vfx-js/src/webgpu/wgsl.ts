import { Vec2, Vec4 } from "../vec.js";

/*
 * Small WGSL reflection for user fragment shaders.
 * It reads the group 0 bindings and the layout of the uniform struct,
 * so uniforms can be filled by name.
 */

/** Scalar kind of a numeric WGSL type. @internal */
export type ScalarKind = "f32" | "i32" | "u32";

/** @internal */
export type FieldLayout = {
    name: string;
    offset: number;
    kind: ScalarKind;

    /** Components per column (1 for scalars, N for vecN, R for matCxR). */
    rows: number;

    /** Columns (1 for scalars and vectors, C for matCxR). */
    columns: number;

    /** Bytes between columns. */
    columnStride: number;

    /** Array length, or 0 when the field is not an array. */
    arrayLength: number;

    /** Bytes between array elements. */
    arrayStride: number;
};

/** @internal */
export type StructLayout = {
    name: string;
    size: number;
    fields: FieldLayout[];
};

/** @internal */
export type WgslBindings = {
    uniform: { binding: number; name: string; layout: StructLayout } | null;
    textures: { binding: number; name: string }[];
    samplers: { binding: number; name: string }[];
};

type TypeInfo = {
    kind: ScalarKind;
    rows: number;
    columns: number;
    columnStride: number;
    align: number;
    size: number;
};

const SCALARS: Record<string, ScalarKind> = {
    f: "f32",
    i: "i32",
    u: "u32",
    f32: "f32",
    i32: "i32",
    u32: "u32",
};

function roundUp(align: number, n: number): number {
    return Math.ceil(n / align) * align;
}

function fail(message: string): never {
    throw new Error(`[VFX-JS] WGSL: ${message}`);
}

function stripComments(code: string): string {
    return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}

/** Vector of `rows` components: WGSL alignment and size. */
function vectorInfo(kind: ScalarKind, rows: number): TypeInfo {
    const size = rows * 4;
    const align = rows === 3 ? 16 : size;
    return { kind, rows, columns: 1, columnStride: 0, align, size };
}

/** Layout of a numeric type in the uniform address space. */
function typeInfo(type: string): TypeInfo {
    const t = type.replace(/\s+/g, "");
    const scalar = SCALARS[t];
    if (scalar && t.length > 1) {
        return vectorInfo(scalar, 1);
    }
    const vec = /^vec([234])(?:<(f32|i32|u32)>|([fiu]))$/.exec(t);
    if (vec) {
        const kind = SCALARS[vec[2] ?? vec[3]];
        return vectorInfo(kind, Number(vec[1]));
    }
    const mat = /^mat([234])x([234])(?:<f32>|f)$/.exec(t);
    if (mat) {
        const columns = Number(mat[1]);
        const column = vectorInfo("f32", Number(mat[2]));
        const columnStride = roundUp(column.align, column.size);
        return {
            kind: "f32",
            rows: column.rows,
            columns,
            columnStride,
            align: column.align,
            size: columns * columnStride,
        };
    }
    return fail(`unsupported uniform type "${type}"`);
}

/** Split struct members on commas outside `<...>`. */
function splitFields(body: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < body.length; i++) {
        const ch = body[i];
        if (ch === "<" || ch === "(") {
            depth++;
        } else if (ch === ">" || ch === ")") {
            depth--;
        } else if (ch === "," && depth === 0) {
            out.push(body.slice(start, i));
            start = i + 1;
        }
    }
    out.push(body.slice(start));
    return out;
}

function parseStruct(code: string, name: string): StructLayout {
    const match = new RegExp(`struct\\s+${name}\\s*\\{([^}]*)\\}`).exec(code);
    if (!match) {
        return fail(`struct "${name}" not found`);
    }
    const fields: FieldLayout[] = [];
    let offset = 0;
    let structAlign = 4;
    for (const raw of splitFields(match[1])) {
        const decl = raw.trim();
        if (decl === "") {
            continue;
        }
        if (decl.startsWith("@")) {
            fail(`field attributes are not supported: "${decl}"`);
        }
        const field = /^(\w+)\s*:\s*(.+)$/.exec(decl);
        if (!field) {
            fail(`cannot read struct field "${decl}"`);
        }
        const [, fieldName, fieldType] = field;
        const array = /^array<(.+),\s*(\d+)u?\s*>$/.exec(fieldType.trim());
        let info: TypeInfo;
        let align: number;
        let size: number;
        let arrayLength = 0;
        let arrayStride = 0;
        if (array) {
            info = typeInfo(array[1]);
            arrayLength = Number(array[2]);
            arrayStride = roundUp(info.align, info.size);
            if (arrayStride % 16 !== 0) {
                fail(
                    `array "${fieldName}" needs a 16-byte stride in a uniform buffer; use vec4 elements`,
                );
            }
            align = roundUp(16, info.align);
            size = arrayLength * arrayStride;
        } else {
            info = typeInfo(fieldType);
            align = info.align;
            size = info.size;
        }
        offset = roundUp(align, offset);
        fields.push({
            name: fieldName,
            offset,
            kind: info.kind,
            rows: info.rows,
            columns: info.columns,
            columnStride: info.columnStride,
            arrayLength,
            arrayStride,
        });
        offset += size;
        structAlign = Math.max(structAlign, align);
    }
    // Uniform buffer bindings are sized in 16-byte steps.
    const size = roundUp(16, roundUp(structAlign, offset));
    return { name, size: Math.max(size, 16), fields };
}

/**
 * Read the group 0 bindings of a WGSL fragment module.
 * Throws a `[VFX-JS]` error on layouts it can't fill.
 * @internal
 */
export function reflectWgsl(source: string): WgslBindings {
    const code = stripComments(source);
    const result: WgslBindings = { uniform: null, textures: [], samplers: [] };
    const varRe =
        /((?:@\w+\s*\(\s*\w+\s*\)\s*)+)var\s*(<[^>]*>)?\s+(\w+)\s*:\s*([^;]+);/g;
    for (const m of code.matchAll(varRe)) {
        const attrs = m[1];
        const group = /@group\s*\(\s*(\d+)\s*\)/.exec(attrs);
        const binding = /@binding\s*\(\s*(\d+)\s*\)/.exec(attrs);
        if (!group || !binding) {
            continue;
        }
        const name = m[3];
        if (group[1] !== "0") {
            fail(
                `"${name}" is in group ${group[1]}; only group 0 is supported`,
            );
        }
        const index = Number(binding[1]);
        const space = m[2]?.replace(/[<>\s]/g, "");
        const type = m[4].trim();
        if (space === "uniform") {
            if (result.uniform) {
                fail("only one var<uniform> is supported");
            }
            result.uniform = {
                binding: index,
                name,
                layout: parseStruct(code, type),
            };
        } else if (/^texture_2d\s*<\s*f32\s*>$/.test(type)) {
            result.textures.push({ binding: index, name });
        } else if (type === "sampler") {
            result.samplers.push({ binding: index, name });
        } else {
            fail(`unsupported binding "${name}: ${type}"`);
        }
    }
    return result;
}

/** A `@location` input of a `@vertex` entry point. @internal */
export type VertexInput = {
    name: string;
    location: number;
    /** WGSL type, e.g. `vec3f` or `vec2<u32>`. */
    type: string;
};

/** The `@vertex` entry point of a module. @internal */
export type VertexEntry = {
    name: string;
    inputs: VertexInput[];
};

/** Index of the bracket that closes the one at `open`. */
function closing(code: string, open: number, pair = "()"): number {
    let depth = 0;
    for (let i = open; i < code.length; i++) {
        if (code[i] === pair[0]) {
            depth++;
        } else if (code[i] === pair[1] && --depth === 0) {
            return i;
        }
    }
    return fail("unbalanced brackets");
}

type Param = { attrs: string; name: string; type: string };

/** `@location(0) @interpolate(flat) name: type` → attrs, name and type. */
function parseParam(decl: string): Param {
    const m = /^((?:@\w+\s*(?:\([^)]*\))?\s*)*)(\w+)\s*:\s*([\s\S]+)$/.exec(
        decl.trim(),
    );
    if (!m) {
        return fail(`cannot read "${decl.trim()}"`);
    }
    return { attrs: m[1].trim(), name: m[2], type: m[3].trim() };
}

function locationOf(attrs: string): number | null {
    const m = /@location\s*\(\s*(\d+)\s*\)/.exec(attrs);
    return m ? Number(m[1]) : null;
}

function structFields(code: string, name: string): Param[] | null {
    const m = new RegExp(`struct\\s+${name}\\s*\\{`).exec(code);
    if (!m) {
        return null;
    }
    const open = m.index + m[0].length - 1;
    const body = code.slice(open + 1, closing(code, open, "{}"));
    return splitFields(body)
        .filter((f) => f.trim() !== "")
        .map(parseParam);
}

type VertexSignature = {
    name: string;
    /** From `@vertex` to the end of the `{` that opens the body. */
    start: number;
    end: number;
    params: Param[];
    /** Return type, attributes included. */
    returns: string;
};

function vertexSignature(code: string): VertexSignature | null {
    const m = /@vertex\s+fn\s+(\w+)\s*\(/.exec(code);
    if (!m) {
        return null;
    }
    const open = m.index + m[0].length - 1;
    const close = closing(code, open);
    const params = splitFields(code.slice(open + 1, close))
        .filter((p) => p.trim() !== "")
        .map(parseParam);
    const brace = code.indexOf("{", close);
    const ret = /^\s*->\s*([\s\S]*?)\s*$/.exec(code.slice(close + 1, brace));
    if (brace < 0 || !ret) {
        return fail(`@vertex fn ${m[1]} must return the position`);
    }
    return {
        name: m[1],
        start: m.index,
        end: brace + 1,
        params,
        returns: ret[1],
    };
}

/**
 * Read the `@vertex` entry point of a module, or null when it has none.
 * Inputs in a struct parameter are listed by member name.
 * @internal
 */
export function reflectVertex(source: string): VertexEntry | null {
    const code = stripComments(source);
    const sig = vertexSignature(code);
    if (!sig) {
        return null;
    }
    const inputs: VertexInput[] = [];
    for (const p of sig.params) {
        const location = locationOf(p.attrs);
        if (location !== null) {
            inputs.push({ name: p.name, location, type: p.type });
        } else if (!p.attrs.includes("@builtin")) {
            for (const f of structFields(code, p.type) ?? []) {
                const at = locationOf(f.attrs);
                if (at !== null) {
                    inputs.push({ name: f.name, location: at, type: f.type });
                }
            }
        }
    }
    return { name: sig.name, inputs };
}

/** Entry point VFX-JS adds around a user's `@vertex`. @internal */
export const VERTEX_WRAPPER_ENTRY = "vfx_vertex_main";

const stripAttrs = (s: string) =>
    s.replace(/@\w+\s*(?:\([^)]*\))?\s*/g, "").trim();

/**
 * Wrap the module's `@vertex` entry point, so the library can map its clip
 * position into a viewport clipped to the target (group 1, `quad`).
 * The user's function stays as a plain function; a new entry point calls it.
 * Returns the code unchanged when it has no `@vertex`.
 * @internal
 */
export function wrapVertexEntry(source: string): string {
    const code = stripComments(source);
    const sig = vertexSignature(code);
    if (!sig) {
        return source;
    }
    const params = sig.params.map((p) => `${p.name}: ${p.type}`).join(", ");
    const plainReturn = stripAttrs(sig.returns);
    const head = `fn ${sig.name}(${params}) -> ${plainReturn} {`;
    const pad = "\n".repeat(
        (code.slice(sig.start, sig.end).match(/\n/g) ?? []).length,
    );
    const args = sig.params.map((p) => p.name).join(", ");
    const entryParams = sig.params
        .map((p) => `${p.attrs} ${p.name}: ${p.type}`)
        .join(", ");
    let body: string;
    if (/@builtin\s*\(\s*position\s*\)/.test(sig.returns)) {
        body = `return vfxClip(${sig.name}(${args}));`;
    } else {
        const position = structFields(code, plainReturn)?.find((f) =>
            /@builtin\s*\(\s*position\s*\)/.test(f.attrs),
        );
        if (!position) {
            return fail(
                `@vertex fn ${sig.name} must return @builtin(position)`,
            );
        }
        body = `var o = ${sig.name}(${args});\n    o.${position.name} = vfxClip(o.${position.name});\n    return o;`;
    }
    return `${code.slice(0, sig.start)}${head}${pad}${code.slice(sig.end)}

struct VfxVertexInput { contentRectUv: vec4f, srcRectUv: vec4f, quad: vec4f };
@group(1) @binding(0) var<uniform> vfxVertexInput: VfxVertexInput;
fn vfxClip(p: vec4f) -> vec4f {
    let q = vfxVertexInput.quad;
    return vec4f(p.xy * q.xy + q.zw * p.w, p.zw);
}
@vertex
fn ${VERTEX_WRAPPER_ENTRY}(${entryParams}) -> ${sig.returns} {
    ${body}
}
`;
}

/** Sampler paired with a texture: `<name>Sampler`. @internal */
export function samplerTextureName(samplerName: string): string | null {
    return samplerName.endsWith("Sampler")
        ? samplerName.slice(0, -"Sampler".length)
        : null;
}

function flatten(value: unknown): ArrayLike<number> | null {
    if (typeof value === "number") {
        return [value];
    }
    if (typeof value === "boolean") {
        return [value ? 1 : 0];
    }
    if (value instanceof Vec2) {
        return [value.x, value.y];
    }
    if (value instanceof Vec4) {
        return [value.x, value.y, value.z, value.w];
    }
    if (Array.isArray(value)) {
        return value.map((v) => (typeof v === "boolean" ? Number(v) : v));
    }
    if (
        value instanceof Float32Array ||
        value instanceof Int32Array ||
        value instanceof Uint32Array
    ) {
        return value;
    }
    return null;
}

/**
 * Write `values` into a buffer laid out as `layout`.
 * Fields without a value stay zero. Matrices are column-major.
 * @internal
 */
export function packUniforms(
    layout: StructLayout,
    values: Readonly<Record<string, unknown>>,
): ArrayBuffer {
    const buffer = new ArrayBuffer(layout.size);
    const views = {
        f32: new Float32Array(buffer),
        i32: new Int32Array(buffer),
        u32: new Uint32Array(buffer),
    };
    for (const field of layout.fields) {
        const data = flatten(values[field.name]);
        if (!data) {
            continue;
        }
        const view = views[field.kind];
        const elements = Math.max(1, field.arrayLength);
        let i = 0;
        fill: for (let e = 0; e < elements; e++) {
            const base = field.offset + e * field.arrayStride;
            for (let c = 0; c < field.columns; c++) {
                const at = (base + c * field.columnStride) / 4;
                for (let r = 0; r < field.rows; r++) {
                    if (i >= data.length) {
                        break fill;
                    }
                    view[at + r] = data[i++];
                }
            }
        }
    }
    return buffer;
}
