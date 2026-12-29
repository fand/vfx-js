import { describe, expect, test } from "vitest";
import {
    hasVertexEntry,
    patchFragment,
    patchVertex,
    textureBindings,
} from "./patch.js";

const WGSL_HEADER = `
struct Uniforms { res: vec2f, time: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@group(0) @binding(3) var data: texture_2d<f32>;
`;

const GLSL_HEADER = `#version 300 es

precision highp float;
precision highp int;

struct Uniforms {
    vec2 res;
    float time;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D _group_0_binding_1_fs;

uniform highp sampler2D _group_0_binding_3_fs;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;
`;

/** naga 30.0.2 output for a fragment `main` whose body is `body`. */
function naga(body: string, header = GLSL_HEADER): string {
    return `${header}
void main() {
${body}
    return;
}
`;
}

function patch(body: string): string {
    return patchFragment(naga(body), WGSL_HEADER);
}

// Body lines, without the prelude.
function mainOf(glsl: string): string {
    return glsl.slice(glsl.indexOf("void main()"));
}

describe("patchFragment", () => {
    test("flips y of texture reads, with and without bias", () => {
        const out = mainOf(
            patch(`    vec2 uv = _vs2fs_location0;
    vec4 a = texture(_group_0_binding_1_fs, vec2(uv));
    vec4 b = texture(_group_0_binding_1_fs, vec2(uv), 1.0);`),
        );
        expect(out).toContain("vec4 a = vfxTexture(src, vec2(uv));");
        expect(out).toContain("vec4 b = vfxTexture(src, vec2(uv), 1.0);");
    });

    test("flips level, grad and texel fetch reads", () => {
        const out = mainOf(
            patch(`    vec4 l = textureLod(_group_0_binding_1_fs, vec2(uv), 2.0);
    vec4 g = textureGrad(_group_0_binding_1_fs, vec2(uv), _e15, _e16);
    vec4 d = texelFetch(_group_0_binding_3_fs, ivec2(pos.xy), 0);`),
        );
        expect(out).toContain("vfxTextureLod(src, vec2(uv), 2.0)");
        expect(out).toContain("vfxTextureGrad(src, vec2(uv), _e15, _e16)");
        expect(out).toContain("vfxTexelFetch(data, ivec2(pos.xy), 0)");
    });

    test("rewrites offset reads inline, keeping the offset constant", () => {
        const out = mainOf(
            patch(`    vec4 o = textureOffset(_group_0_binding_1_fs, vec2(uv), ivec2(3, 2));
    vec4 ol = textureLodOffset(_group_0_binding_1_fs, vec2(uv), 0.0, ivec2(-2, 5));
    vec4 og = textureGradOffset(_group_0_binding_1_fs, vec2(uv), vec2(0.1), vec2(0.2), ivec2(1, 1));`),
        );
        expect(out).toContain(
            "textureOffset(src, vfxFlipUV(vec2(uv)), (ivec2(3, 2)) * ivec2(1, -1))",
        );
        expect(out).toContain(
            "textureLodOffset(src, vfxFlipUV(vec2(uv)), 0.0, (ivec2(-2, 5)) * ivec2(1, -1))",
        );
        expect(out).toContain(
            "textureGradOffset(src, vfxFlipUV(vec2(uv)), ((vec2(0.1)) * vec2(1.0, -1.0)), ((vec2(0.2)) * vec2(-1.0, 1.0)), (ivec2(1, 1)) * ivec2(1, -1))",
        );
    });

    test("negates dFdy; leaves dFdx, fwidth and textureSize alone", () => {
        const out = mainOf(
            patch(`    float a = fwidth(uv.x);
    float b = dFdy(uv.y);
    float c = dFdx(uv.x);
    vec2 size = vec2(uvec2(textureSize(_group_0_binding_3_fs, 0).xy));`),
        );
        expect(out).toContain("float a = fwidth(uv.x);");
        expect(out).toContain("float b = vfxDFdy(uv.y);");
        expect(out).toContain("float c = dFdx(uv.x);");
        expect(out).toContain("textureSize(data, 0)");
    });

    test("reads gl_FragCoord through the top-left helper", () => {
        const out = patch("    vec4 pos = gl_FragCoord;");
        expect(mainOf(out)).toContain("vec4 pos = vfxFragCoord();");
        expect(out).toContain("uniform float vfxTargetHeight;");
        expect(out).toContain("vfxTargetHeight - gl_FragCoord.y");
    });

    test("patches reads inside functions and textures passed as parameters", () => {
        const glsl = naga(
            "    vec4 _e4 = sampleT(_group_0_binding_1_fs, uv);",
            `${GLSL_HEADER}
vec4 sampleT(highp sampler2D t, vec2 p) {
    vec4 _e3 = texture(t, vec2(p));
    return _e3;
}
`,
        );
        const out = patchFragment(glsl, WGSL_HEADER);
        expect(out).toContain("vec4 _e3 = vfxTexture(t, vec2(p));");
        expect(out).toContain("sampleT(src, uv)");
    });

    test("adds only the helpers it uses, after the precision lines", () => {
        const out = patch(
            "    vec4 a = texture(_group_0_binding_1_fs, vec2(uv));",
        );
        expect(out).toContain("precision highp int;\n\nvec2 vfxFlipUV(vec2 c)");
        expect(out).not.toContain("vfxTargetHeight");
        expect(out).not.toContain("vfxTexelFetch");
        expect(patch("    _fs2p_location0 = vec4(1.0);")).not.toContain("vfx");
    });

    test("names textures after the WGSL and keeps the uniform block", () => {
        const out = patch(
            "    vec4 a = texture(_group_0_binding_1_fs, vec2(uv));",
        );
        expect(out).toContain("uniform highp sampler2D src;");
        expect(out).toContain("uniform highp sampler2D data;");
        expect(out).toContain(
            "layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };",
        );
        expect(out).not.toMatch(/_group_0_binding_[13]_fs/);
    });

    test.each([
        ["textureGather", "textureGather(_group_0_binding_1_fs, vec2(uv), 0)"],
        ["textureProj", "textureProj(_group_0_binding_1_fs, vec3(uv, 1.0))"],
        [
            "textureQueryLevels",
            "float(textureQueryLevels(_group_0_binding_1_fs))",
        ],
        [
            "texelFetchOffset",
            "texelFetchOffset(_group_0_binding_1_fs, ivec2(0), 0, ivec2(1))",
        ],
        ["dFdyFine", "dFdyFine(uv.y)"],
        ["fwidthFine", "vec4(fwidthFine(uv.y))"],
    ])("throws on unknown builtin %s", (name, call) => {
        expect(() => patch(`    vec4 a = vec4(${call});`)).toThrow(name);
    });

    test.each([
        ["samplerCube", "uniform highp samplerCube _group_0_binding_1_fs;"],
        ["sampler3D", "uniform highp sampler3D _group_0_binding_1_fs;"],
        [
            "sampler2DArray",
            "uniform highp sampler2DArray _group_0_binding_1_fs;",
        ],
        ["isampler2D", "uniform highp isampler2D _group_0_binding_1_fs;"],
        [
            "sampler2DShadow",
            "uniform highp sampler2DShadow _group_0_binding_1_fs;",
        ],
    ])("throws on sampler type %s", (name, decl) => {
        const header = GLSL_HEADER.replace(
            "uniform highp sampler2D _group_0_binding_1_fs;",
            decl,
        );
        expect(() => patchFragment(naga("", header), WGSL_HEADER)).toThrow(
            name,
        );
    });

    test("throws on a texture call nested in an offset read", () => {
        expect(() =>
            patch(
                "    vec4 o = textureOffset(_group_0_binding_1_fs, texture(_group_0_binding_3_fs, uv).xy, ivec2(1, 0));",
            ),
        ).toThrow("nested");
    });

    test("throws on names that naga made from a WGSL name gl", () => {
        expect(() => patch("    float gl_1 = 1.0;")).toThrow("gl_1");
    });

    test("throws on gl_FragDepth and gl_PointCoord", () => {
        expect(() => patch("    gl_FragDepth = 0.5;")).toThrow("gl_FragDepth");
        expect(() => patch("    vec2 p = gl_PointCoord;")).toThrow(
            "gl_PointCoord",
        );
    });

    test("throws on inputs the vertex stage does not give", () => {
        const header = GLSL_HEADER.replace(
            "smooth in vec2 _vs2fs_location0;",
            "smooth in vec2 _vs2fs_location3;",
        );
        expect(() => patchFragment(naga("", header), WGSL_HEADER)).toThrow(
            "_vs2fs_location3",
        );
        const flat = GLSL_HEADER.replace(
            "smooth in vec2 _vs2fs_location0;",
            "smooth in vec4 _vs2fs_location0;",
        );
        expect(() => patchFragment(naga("", flat), WGSL_HEADER)).toThrow(
            "vec4 _vs2fs_location0",
        );
    });

    test("throws on a matCx2 in the uniform struct, not in a function", () => {
        const header = GLSL_HEADER.replace(
            "float time;",
            "float time;\n    mat2x2 rot;",
        );
        expect(() => patchFragment(naga("", header), WGSL_HEADER)).toThrow(
            "mat2x2 rot",
        );
        expect(() => patch("    mat2x2 rot = mat2x2(1.0);")).not.toThrow();
    });

    test("takes outputs @location(0) to @location(n - 1), for several targets", () => {
        const two = GLSL_HEADER.replace(
            "layout(location = 0) out vec4 _fs2p_location0;",
            "layout(location = 0) out vec4 _fs2p_location0;\nlayout(location = 1) out vec4 _fs2p_location1;",
        );
        expect(() => patchFragment(naga("", two), WGSL_HEADER)).not.toThrow();
        const gap = GLSL_HEADER.replace(
            "layout(location = 0) out vec4 _fs2p_location0;",
            "layout(location = 0) out vec4 _fs2p_location0;\nlayout(location = 2) out vec4 _fs2p_location2;",
        );
        expect(() => patchFragment(naga("", gap), WGSL_HEADER)).toThrow(
            "@location(n - 1)",
        );
    });

    test("takes any inputs when the module has its own @vertex", () => {
        const header = GLSL_HEADER.replace(
            "smooth in vec2 _vs2fs_location0;",
            "smooth in vec3 _vs2fs_location0;\nflat in uint _vs2fs_location3;",
        );
        expect(() => patchFragment(naga("", header), WGSL_HEADER)).toThrow(
            "unsupported fragment input",
        );
        const wgsl = `${WGSL_HEADER}\n@vertex fn vs() -> @builtin(position) vec4f { return vec4f(0.0); }`;
        expect(() => patchFragment(naga("", header), wgsl)).not.toThrow();
    });

    test("throws on a binding with no texture_2d<f32> in the WGSL", () => {
        const wgsl = WGSL_HEADER.replace(
            "@group(0) @binding(3) var data: texture_2d<f32>;",
            "",
        );
        expect(() => patchFragment(naga(""), wgsl)).toThrow("binding 3");
    });

    test("throws when a texture name is taken in the GLSL", () => {
        expect(() => patch("    vec4 src = vec4(0.0);")).toThrow('"src"');
        // A struct field of the same name is fine.
        expect(() => patch("    float a = foo.src;")).not.toThrow();
    });

    test("throws on non-ES 3.00 input", () => {
        expect(() => patchFragment("#version 450\n", WGSL_HEADER)).toThrow(
            "GLSL ES 3.00",
        );
    });
});

const VERT_HEADER = `#version 300 es

precision highp float;
precision highp int;

uniform uint naga_vs_first_instance;

struct Uniforms {
    vec2 res;
    float time;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

uniform highp sampler2D _group_0_binding_3_vs;

layout(location = 0) in vec3 _p2vs_location0;
smooth out vec2 _vs2fs_location0;
`;

/** naga 30.0.2 output for a vertex `main` whose body is `body`. */
function nagaVertex(body: string): string {
    return `${VERT_HEADER}
void main() {
${body}
    return;
}
`;
}

describe("patchVertex", () => {
    const WGSL = `${WGSL_HEADER}
@vertex fn vs(@location(0) position: vec3f) -> @builtin(position) vec4f { return vec4f(position, 1.0); }`;

    test("flips texel fetches and names textures after the WGSL", () => {
        const out = patchVertex(
            nagaVertex(`    vec4 s = texelFetch(_group_0_binding_3_vs, ivec2(int(ii), 0), 0);
    gl_Position = vec4(s.xy, 0.0, 1.0);`),
            WGSL,
        );
        expect(out).toContain("vfxTexelFetch(data, ivec2(int(ii), 0), 0)");
        expect(out).toContain("uniform highp sampler2D data;");
        expect(out).toContain("Uniforms _group_0_binding_0_vs;");
        expect(out).not.toMatch(/_group_0_binding_3_vs/);
    });

    test("maps clip z from 0..1 to GL's -1..1 and sets 1 px points after the stage returns", () => {
        const out = patchVertex(
            nagaVertex("    gl_Position = vec4(0.0, 0.0, 0.5, 1.0);"),
            WGSL,
        );
        expect(out).toContain("void vfxVertexMain() {");
        expect(out).toMatch(
            /void main\(\) \{\n {4}vfxVertexMain\(\);\n {4}gl_Position\.z = 2\.0 \* gl_Position\.z - gl_Position\.w;\n {4}gl_PointSize = 1\.0;\n\}/,
        );
    });

    test("throws on fragment builtins and unsupported samplers", () => {
        expect(() =>
            patchVertex(nagaVertex("    float d = dFdy(1.0);"), WGSL),
        ).toThrow("fragment builtin");
        expect(() =>
            patchVertex(
                nagaVertex("").replace(
                    "sampler2D _group_0_binding_3_vs",
                    "sampler3D _group_0_binding_3_vs",
                ),
                WGSL,
            ),
        ).toThrow("sampler3D");
    });

    test("hasVertexEntry ignores comments", () => {
        expect(hasVertexEntry(WGSL)).toBe(true);
        expect(hasVertexEntry("// @vertex\n@fragment fn f() {}")).toBe(false);
    });
});

describe("textureBindings", () => {
    test("reads group 0 texture_2d<f32> bindings, skipping comments", () => {
        const wgsl = `${WGSL_HEADER}
// @group(0) @binding(9) var old: texture_2d<f32>;
@group(0) @binding(5) var other: texture_2d < f32 >;`;
        expect([...textureBindings(wgsl)]).toEqual([
            [1, "src"],
            [3, "data"],
            [5, "other"],
        ]);
    });
});
