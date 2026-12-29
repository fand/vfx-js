import type {
    EffectAttributeDescriptor,
    EffectAttributeTypedArray,
    EffectGeometry,
} from "../types.js";
import type { VertexInput } from "./wgsl.js";

/*
 * Vertex buffer layouts for `EffectGeometry` on WebGPU.
 * Attributes match the `@vertex` inputs by name, as GLSL `in` names do on WebGL.
 */

/** @internal */
export type AttributeLayout = {
    name: string;
    location: number;
    format: GPUVertexFormat;
    data: EffectAttributeTypedArray;
    itemSize: number;
    /** Bytes per vertex in the GPU buffer, a multiple of 4. */
    stride: number;
    perInstance: boolean;
};

/** @internal */
export type GeometryLayout = {
    /** One vertex buffer each, in this order. */
    attributes: AttributeLayout[];
    buffers: GPUVertexBufferLayout[];
    topology: GPUPrimitiveTopology;
    indexFormat: GPUIndexFormat | undefined;
    /** Vertices or indices to draw, and where to start. */
    start: number;
    count: number;
    instanceCount: number;
    /** Everything above that a pipeline depends on. */
    key: string;
};

type Attribute = {
    data: EffectAttributeTypedArray;
    itemSize: number;
    normalized: boolean;
    perInstance: boolean;
};

function fail(message: string): never {
    throw new Error(`[VFX-JS] ${message}`);
}

function normalize(desc: EffectAttributeDescriptor): Attribute {
    if (ArrayBuffer.isView(desc)) {
        // Shorthand: 2 components, as on WebGL.
        return {
            data: desc,
            itemSize: 2,
            normalized: false,
            perInstance: false,
        };
    }
    return {
        data: desc.data,
        itemSize: desc.itemSize,
        normalized: desc.normalized ?? false,
        perInstance: desc.perInstance ?? false,
    };
}

/** WebGPU vertex format for a typed array with `itemSize` components. */
export function vertexFormat(
    name: string,
    data: EffectAttributeTypedArray,
    itemSize: number,
    normalized: boolean,
): GPUVertexFormat {
    let base: string;
    let small = false;
    if (data instanceof Float32Array) {
        base = "float32";
    } else if (data instanceof Uint8Array) {
        base = normalized ? "unorm8" : "uint8";
        small = true;
    } else if (data instanceof Int8Array) {
        base = normalized ? "snorm8" : "sint8";
        small = true;
    } else if (data instanceof Uint16Array) {
        base = normalized ? "unorm16" : "uint16";
        small = true;
    } else if (data instanceof Int16Array) {
        base = normalized ? "snorm16" : "sint16";
        small = true;
    } else if (data instanceof Uint32Array || data instanceof Int32Array) {
        if (normalized) {
            fail(
                `Attribute "${name}": WebGPU can't normalize 32-bit integers.`,
            );
        }
        base = data instanceof Uint32Array ? "uint32" : "sint32";
    } else {
        return fail(`Attribute "${name}" has an unsupported typed array.`);
    }
    if (small && itemSize === 3) {
        fail(
            `Attribute "${name}": WebGPU has no 3-component 8- or 16-bit format. Use itemSize 4.`,
        );
    }
    return (itemSize === 1 ? base : `${base}x${itemSize}`) as GPUVertexFormat;
}

function topologyOf(mode: EffectGeometry["mode"]): GPUPrimitiveTopology {
    switch (mode) {
        case "lines":
            return "line-list";
        case "lineStrip":
            return "line-strip";
        case "points":
            return "point-list";
        default:
            return "triangle-list";
    }
}

/**
 * Layout of `geometry` for a vertex stage with `inputs`.
 * Attributes the stage does not read are left out, as on WebGL.
 * Throws when the stage reads an attribute the geometry lacks.
 * @internal
 */
export function geometryLayout(
    geometry: EffectGeometry,
    inputs: readonly VertexInput[],
): GeometryLayout {
    const attributes: AttributeLayout[] = [];
    for (const input of [...inputs].sort((a, b) => a.location - b.location)) {
        const desc = geometry.attributes[input.name];
        if (!desc) {
            fail(
                `The geometry has no attribute "${input.name}" for @location(${input.location}).`,
            );
        }
        const a = normalize(desc);
        const bytes = a.data.BYTES_PER_ELEMENT * a.itemSize;
        attributes.push({
            name: input.name,
            location: input.location,
            format: vertexFormat(input.name, a.data, a.itemSize, a.normalized),
            data: a.data,
            itemSize: a.itemSize,
            stride: Math.ceil(bytes / 4) * 4,
            perInstance: a.perInstance,
        });
    }
    const buffers: GPUVertexBufferLayout[] = attributes.map((a) => ({
        arrayStride: a.stride,
        stepMode: a.perInstance ? "instance" : "vertex",
        attributes: [
            { shaderLocation: a.location, offset: 0, format: a.format },
        ],
    }));

    const indices = geometry.indices;
    const indexFormat: GPUIndexFormat | undefined = indices
        ? indices instanceof Uint32Array
            ? "uint32"
            : "uint16"
        : undefined;
    // Same count rule as WebGL: indices, else the "position" attribute.
    let total = 0;
    if (indices) {
        total = indices.length;
    } else if (geometry.attributes.position) {
        const p = normalize(geometry.attributes.position);
        total = p.data.length / p.itemSize;
    }
    const start = geometry.drawRange?.start ?? 0;
    const count = geometry.drawRange?.count ?? Math.max(0, total - start);
    const topology = topologyOf(geometry.mode);
    const strip = topology === "line-strip" ? indexFormat : undefined;
    const key = [
        topology,
        strip ?? "",
        ...attributes.map(
            (a) =>
                `${a.location}:${a.format}:${a.stride}:${a.perInstance ? "i" : "v"}`,
        ),
    ].join(",");
    return {
        attributes,
        buffers,
        topology,
        indexFormat,
        start,
        count,
        instanceCount: geometry.instanceCount ?? 0,
        key,
    };
}

/**
 * Bytes of one attribute for its GPU buffer: rows padded to `stride`,
 * the total to a multiple of 4.
 * @internal
 */
export function attributeBytes(a: AttributeLayout): Uint8Array {
    const src = new Uint8Array(
        a.data.buffer,
        a.data.byteOffset,
        a.data.byteLength,
    );
    const row = a.data.BYTES_PER_ELEMENT * a.itemSize;
    if (row === a.stride) {
        return padTo4(src);
    }
    const n = Math.floor(a.data.length / a.itemSize);
    const out = new Uint8Array(n * a.stride);
    for (let i = 0; i < n; i++) {
        out.set(src.subarray(i * row, (i + 1) * row), i * a.stride);
    }
    return out;
}

/** A copy padded to a multiple of 4 bytes, or the same bytes when it is one. @internal */
export function padTo4(bytes: Uint8Array): Uint8Array {
    if (bytes.byteLength % 4 === 0) {
        return bytes;
    }
    const out = new Uint8Array(Math.ceil(bytes.byteLength / 4) * 4);
    out.set(bytes);
    return out;
}
