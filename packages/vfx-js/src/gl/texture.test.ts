import { describe, expect, it, vi } from "vitest";
import type { GLContext } from "./context.js";
import { Texture } from "./texture.js";

function makeMockGl() {
    const noop = () => {};
    return {
        TEXTURE_2D: 0x0de1,
        TEXTURE0: 0x84c0,
        UNPACK_FLIP_Y_WEBGL: 0x9240,
        UNPACK_PREMULTIPLY_ALPHA_WEBGL: 0x9241,
        UNPACK_ALIGNMENT: 0x0cf5,
        RGBA: 0x1908,
        RGBA8: 0x8058,
        RGBA16F: 0x881a,
        RGBA32F: 0x8814,
        FLOAT: 0x1406,
        LINEAR_MIPMAP_LINEAR: 0x2703,
        NEAREST_MIPMAP_NEAREST: 0x2700,
        TEXTURE_MIN_FILTER: 0x2801,
        TEXTURE_MAX_LEVEL: 0x813d,
        UNSIGNED_BYTE: 0x1401,
        createTexture: vi.fn(() => ({})),
        deleteTexture: noop,
        activeTexture: noop,
        bindTexture: noop,
        pixelStorei: vi.fn(),
        texImage2D: vi.fn(),
        texParameteri: vi.fn(),
    };
}

function makeCtx(gl: ReturnType<typeof makeMockGl>): GLContext {
    return {
        gl,
        addResource: noopFn,
        removeResource: noopFn,
    } as unknown as GLContext;
}

function noopFn() {}

function premultiplyArg(gl: ReturnType<typeof makeMockGl>): unknown {
    const call = gl.pixelStorei.mock.calls.find(
        ([pname]) => pname === gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
    );
    return call?.[1];
}

describe("Texture alpha", () => {
    it("uploads straight alpha by default", () => {
        const gl = makeMockGl();
        const tex = new Texture(makeCtx(gl), {} as HTMLCanvasElement);
        tex.bind(0);
        expect(premultiplyArg(gl)).toBe(false);
    });

    it("uploads premultiplied alpha when premultiplyAlpha is set", () => {
        const gl = makeMockGl();
        const tex = new Texture(makeCtx(gl), {} as HTMLCanvasElement);
        tex.premultiplyAlpha = true;
        tex.bind(0);
        expect(premultiplyArg(gl)).toBe(true);
    });
});

describe("Texture data", () => {
    it.each([
        ["rgba8", new Uint8Array(8), 0x8058, 0x1401],
        ["rgba16f", new Float32Array(8), 0x881a, 0x1406],
        ["rgba32f", new Float32Array(8), 0x8814, 0x1406],
    ] as const)(
        "uploads %s flipped, so row 0 is row 0 for generated GLSL",
        (format, data, internal, type) => {
            const gl = makeMockGl();
            const tex = new Texture(makeCtx(gl), undefined, {
                data: { data, width: 1, height: 2, format },
            });
            tex.bind(0);
            const flip = gl.pixelStorei.mock.calls.filter(
                ([pname]) => pname === gl.UNPACK_FLIP_Y_WEBGL,
            );
            expect(flip.at(-1)?.[1]).toBe(true);
            expect(gl.texImage2D).toHaveBeenCalledWith(
                gl.TEXTURE_2D,
                0,
                internal,
                1,
                2,
                0,
                gl.RGBA,
                type,
                data,
            );
            // Uploaded again after restore and on needsUpdate.
            tex.needsUpdate = true;
            tex.bind(0);
            tex.restore();
            tex.bind(0);
            expect(gl.texImage2D).toHaveBeenCalledTimes(3);
        },
    );
});

describe("Texture data mipmaps", () => {
    it("uploads every level and filters between them", () => {
        const gl = makeMockGl();
        const tex = new Texture(makeCtx(gl), undefined, {
            data: {
                data: new Float32Array(16),
                width: 4,
                height: 1,
                format: "rgba16f",
                levels: [new Float32Array(8), new Float32Array(4)],
            },
        });
        tex.bind(0);
        const sizes = gl.texImage2D.mock.calls.map((c) => [c[1], c[3], c[4]]);
        expect(sizes).toEqual([
            [0, 4, 1],
            [1, 2, 1],
            [2, 1, 1],
        ]);
        expect(gl.texParameteri).toHaveBeenCalledWith(
            gl.TEXTURE_2D,
            gl.TEXTURE_MIN_FILTER,
            gl.LINEAR_MIPMAP_LINEAR,
        );
        expect(gl.texParameteri).toHaveBeenCalledWith(
            gl.TEXTURE_2D,
            gl.TEXTURE_MAX_LEVEL,
            2,
        );
    });
});
