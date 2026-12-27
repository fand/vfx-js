import { describe, expect, it } from "vitest";
import { attributeBytes, geometryLayout, vertexFormat } from "./geometry.js";

const INPUTS = [
    { name: "normal", location: 1, type: "vec3f" },
    { name: "position", location: 0, type: "vec3f" },
];

describe("vertexFormat", () => {
    it.each([
        [new Float32Array(1), 1, false, "float32"],
        [new Float32Array(1), 3, false, "float32x3"],
        [new Uint8Array(1), 4, true, "unorm8x4"],
        [new Uint8Array(1), 2, false, "uint8x2"],
        [new Int8Array(1), 4, true, "snorm8x4"],
        [new Uint16Array(1), 1, true, "unorm16"],
        [new Int16Array(1), 2, false, "sint16x2"],
        [new Uint32Array(1), 3, false, "uint32x3"],
        [new Int32Array(1), 4, false, "sint32x4"],
    ] as const)("%o × %i (normalized %s) is %s", (data, size, norm, format) => {
        expect(vertexFormat("a", data, size, norm)).toBe(format);
    });

    it("throws on formats WebGPU lacks", () => {
        expect(() => vertexFormat("a", new Uint8Array(1), 3, true)).toThrow(
            /itemSize 4/,
        );
        expect(() => vertexFormat("a", new Int32Array(1), 2, true)).toThrow(
            /normalize 32-bit/,
        );
    });
});

describe("geometryLayout", () => {
    it("matches attributes to inputs by name, in location order", () => {
        const layout = geometryLayout(
            {
                attributes: {
                    position: { data: new Float32Array(9), itemSize: 3 },
                    normal: { data: new Float32Array(9), itemSize: 3 },
                    unused: { data: new Float32Array(3), itemSize: 1 },
                },
            },
            INPUTS,
        );
        expect(layout.attributes.map((a) => a.name)).toEqual([
            "position",
            "normal",
        ]);
        expect(layout.buffers).toEqual([
            {
                arrayStride: 12,
                stepMode: "vertex",
                attributes: [
                    { shaderLocation: 0, offset: 0, format: "float32x3" },
                ],
            },
            {
                arrayStride: 12,
                stepMode: "vertex",
                attributes: [
                    { shaderLocation: 1, offset: 0, format: "float32x3" },
                ],
            },
        ]);
        expect(layout.topology).toBe("triangle-list");
        expect(layout.count).toBe(3);
        expect(layout.start).toBe(0);
    });

    it("throws when an input has no attribute", () => {
        expect(() =>
            geometryLayout(
                { attributes: { position: new Float32Array(4) } },
                INPUTS,
            ),
        ).toThrow(/no attribute "normal" for @location\(1\)/);
    });

    it("counts like WebGL: indices, else position, then drawRange", () => {
        const position = { data: new Float32Array(30), itemSize: 3 } as const;
        const normal = position;
        const base = { attributes: { position, normal } };
        expect(geometryLayout(base, INPUTS).count).toBe(10);
        expect(
            geometryLayout({ ...base, indices: new Uint16Array(6) }, INPUTS),
        ).toMatchObject({ count: 6, indexFormat: "uint16" });
        expect(
            geometryLayout({ ...base, drawRange: { start: 4 } }, INPUTS),
        ).toMatchObject({ start: 4, count: 6 });
        expect(
            geometryLayout(
                {
                    ...base,
                    drawRange: { start: 1, count: 2 },
                    instanceCount: 5,
                },
                INPUTS,
            ),
        ).toMatchObject({ start: 1, count: 2, instanceCount: 5 });
    });

    it("keys on topology, formats, strides and step modes", () => {
        const geo = (mode?: "points" | "lineStrip", perInstance = false) =>
            geometryLayout(
                {
                    mode,
                    attributes: {
                        position: { data: new Float32Array(6), itemSize: 3 },
                        normal: {
                            data: new Float32Array(6),
                            itemSize: 3,
                            perInstance,
                        },
                    },
                    indices:
                        mode === "lineStrip" ? new Uint32Array(2) : undefined,
                },
                INPUTS,
            );
        const keys = new Set([
            geo().key,
            geo("points").key,
            geo("lineStrip").key,
            geo(undefined, true).key,
        ]);
        expect(keys.size).toBe(4);
        expect(geo("points").topology).toBe("point-list");
        expect(geo("lineStrip")).toMatchObject({
            topology: "line-strip",
            indexFormat: "uint32",
        });
        // Same layout, same key.
        expect(geo().key).toBe(geo().key);
    });
});

describe("attributeBytes", () => {
    it("pads rows to a 4-byte stride", () => {
        const layout = geometryLayout(
            {
                attributes: {
                    position: {
                        data: new Uint8Array([1, 2, 3, 4]),
                        itemSize: 2,
                        normalized: true,
                    },
                },
            },
            [{ name: "position", location: 0, type: "vec2f" }],
        );
        const [a] = layout.attributes;
        expect(a.stride).toBe(4);
        expect([...attributeBytes(a)]).toEqual([1, 2, 0, 0, 3, 4, 0, 0]);
    });

    it("keeps tight float data as it is", () => {
        const data = new Float32Array([1, 2, 3]);
        const layout = geometryLayout(
            { attributes: { position: { data, itemSize: 3 } } },
            [{ name: "position", location: 0, type: "vec3f" }],
        );
        expect(attributeBytes(layout.attributes[0]).byteLength).toBe(12);
    });
});
