// Generated from light-streak.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "43b92d98b915eacf";

export const glsl = {
    base: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 uvSrc = _vs2fs_location2;
    vec2 inS = (step(vec2(0.0), uvSrc) * step(uvSrc, vec2(1.0)));
    vec2 inC = (step(vec2(0.0), uvContent) * step(uvContent, vec2(1.0)));
    float m = (((inS.x * inS.y) * inC.x) * inC.y);
    vec4 _e30 = vfxTexture(src, vec2(clamp(uvSrc, vec2(0.0), vec2(1.0))));
    _fs2p_location0 = (_e30 * m);
    return;
}

`,
    highlight: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    float threshold;
    float highlightClamp;
    int dim;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

float hash(uint m) {
    uint n = 0u;
    n = ((m ^ 61u) ^ (m >> 16u));
    uint _e7 = n;
    n = (_e7 * 9u);
    uint _e10 = n;
    uint _e11 = n;
    n = (_e10 ^ (_e11 >> 4u));
    uint _e15 = n;
    n = (_e15 * 668265261u);
    uint _e18 = n;
    uint _e19 = n;
    n = (_e18 ^ (_e19 >> 15u));
    uint _e23 = n;
    return (float((_e23 & 16777215u)) / 16777216.0);
}

vec2 cellUv(ivec2 cell, int dim) {
    uint i = uint(((cell.y * dim) + cell.x));
    float _e11 = hash(((i * 2u) + 1u));
    float _e16 = hash(((i * 2u) + 2u));
    vec2 j = (vec2(_e11, _e16) - vec2(0.5));
    return (((vec2(cell) + vec2(0.5)) + (j * 0.8)) / vec2(float(dim)));
}

void main() {
    vec4 pos = vfxFragCoord();
    vec3 c = vec3(0.0);
    float vmax = 0.0;
    int _e5 = _group_0_binding_0_fs.dim;
    ivec2 cell_1 = ivec2(int(pos.x), ((_e5 - 1) - int(pos.y)));
    int _e14 = _group_0_binding_0_fs.dim;
    vec2 _e15 = cellUv(cell_1, _e14);
    vec4 _e23 = vfxTexture(src, vec2(vec2(_e15.x, (1.0 - _e15.y))));
    c = _e23.xyz;
    float _e27 = c.x;
    float _e29 = c.y;
    float _e32 = c.z;
    vmax = max(max(_e27, _e29), _e32);
    float _e35 = vmax;
    float _e38 = _group_0_binding_0_fs.highlightClamp;
    if ((_e35 > _e38)) {
        vec3 _e40 = c;
        float _e43 = _group_0_binding_0_fs.highlightClamp;
        float _e44 = vmax;
        c = (_e40 * (_e43 / _e44));
        float _e49 = _group_0_binding_0_fs.highlightClamp;
        vmax = _e49;
    }
    float _e50 = vmax;
    float _e53 = _group_0_binding_0_fs.threshold;
    float _e57 = vmax;
    float gate = (max(0.0, (_e50 - _e53)) / max(_e57, 1e-5));
    vec3 _e61 = c;
    _fs2p_location0 = vec4(_e61, gate);
    return;
}

`,
    streak: { vert: `#version 300 es

precision highp float;
precision highp int;

vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform uint naga_vs_first_instance;

struct Uniforms {
    int dim;
    int rays;
    float angle;
    float lengthPx;
    float widthPx;
    vec4 srcRect;
    vec4 dstRect;
    float falloff;
    float dispersion;
    float fringe;
    float fringeCount;
};
struct VertexOut {
    vec4 position;
    float along;
    float across;
    vec3 color;
    float gate;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

uniform highp sampler2D highlight;

layout(location = 0) in vec2 _p2vs_location0;
smooth out float _vs2fs_location0;
smooth out float _vs2fs_location1;
smooth out vec3 _vs2fs_location2;
smooth out float _vs2fs_location3;

float hash(uint m) {
    uint n = 0u;
    n = ((m ^ 61u) ^ (m >> 16u));
    uint _e7 = n;
    n = (_e7 * 9u);
    uint _e10 = n;
    uint _e11 = n;
    n = (_e10 ^ (_e11 >> 4u));
    uint _e15 = n;
    n = (_e15 * 668265261u);
    uint _e18 = n;
    uint _e19 = n;
    n = (_e18 ^ (_e19 >> 15u));
    uint _e23 = n;
    return (float((_e23 & 16777215u)) / 16777216.0);
}

vec2 cellUv(ivec2 cell, int dim) {
    uint i = uint(((cell.y * dim) + cell.x));
    float _e11 = hash(((i * 2u) + 1u));
    float _e16 = hash(((i * 2u) + 2u));
    vec2 j = (vec2(_e11, _e16) - vec2(0.5));
    return (((vec2(cell) + vec2(0.5)) + (j * 0.8)) / vec2(float(dim)));
}

void vfxVertexMain() {
    vec2 position = _p2vs_location0;
    uint instance = (uint(gl_InstanceID) + naga_vs_first_instance);
    VertexOut out_ = VertexOut(vec4(0.0), 0.0, 0.0, vec3(0.0), 0.0);
    int _e4 = _group_0_binding_0_vs.dim;
    uint dim_1 = uint(_e4);
    uint cellIndex = (instance % (dim_1 * dim_1));
    uint ray = (instance / (dim_1 * dim_1));
    ivec2 cell_1 = ivec2(uvec2((cellIndex % dim_1), (cellIndex / dim_1)));
    int _e18 = _group_0_binding_0_vs.dim;
    vec4 hl = vfxTexelFetch(highlight, ivec2(cell_1.x, ((_e18 - 1) - cell_1.y)), 0);
    if ((hl.w < 0.003)) {
        out_.position = vec4(2.0, 2.0, 0.0, 1.0);
        out_.along = 0.0;
        out_.across = 0.0;
        out_.color = vec3(0.0);
        out_.gate = 0.0;
        VertexOut _e45 = out_;
        gl_Position = _e45.position;
        _vs2fs_location0 = _e45.along;
        _vs2fs_location1 = _e45.across;
        _vs2fs_location2 = _e45.color;
        _vs2fs_location3 = _e45.gate;
        return;
    }
    int _e48 = _group_0_binding_0_vs.dim;
    vec2 _e49 = cellUv(cell_1, _e48);
    vec4 _e52 = _group_0_binding_0_vs.srcRect;
    vec4 _e61 = _group_0_binding_0_vs.srcRect;
    vec2 srcPx = (_e52.xy + (vec2(_e49.x, (1.0 - _e49.y)) * _e61.zw));
    vec4 _e67 = _group_0_binding_0_vs.dstRect;
    vec4 _e72 = _group_0_binding_0_vs.dstRect;
    vec2 rel = ((srcPx - _e67.xy) / _e72.zw);
    vec2 centerNdc = vec2(((rel.x * 2.0) - 1.0), (1.0 - (rel.y * 2.0)));
    float _e88 = _group_0_binding_0_vs.angle;
    int _e94 = _group_0_binding_0_vs.rays;
    float angle = (_e88 + ((float(ray) * 6.2831855) / float(_e94)));
    vec2 dir = vec2(cos(angle), sin(angle));
    vec2 perp = vec2(-(dir.y), dir.x);
    float _e108 = _group_0_binding_0_vs.lengthPx;
    float _e114 = _group_0_binding_0_vs.widthPx;
    vec2 offPx = ((dir * (position.x * _e108)) + (perp * ((position.y * _e114) * 0.5)));
    vec4 _e124 = _group_0_binding_0_vs.dstRect;
    vec2 ndc = (centerNdc + ((offPx * 2.0) / _e124.zw));
    out_.position = vec4(ndc, 0.0, 1.0);
    out_.along = position.x;
    out_.across = position.y;
    out_.color = hl.xyz;
    out_.gate = hl.w;
    VertexOut _e140 = out_;
    gl_Position = _e140.position;
    _vs2fs_location0 = _e140.along;
    _vs2fs_location1 = _e140.across;
    _vs2fs_location2 = _e140.color;
    _vs2fs_location3 = _e140.gate;
    return;
}


void main() {
    vfxVertexMain();
    gl_Position.z = 2.0 * gl_Position.z - gl_Position.w;
    gl_PointSize = 1.0;
}
`, frag: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }

struct Uniforms {
    int dim;
    int rays;
    float angle;
    float lengthPx;
    float widthPx;
    vec4 srcRect;
    vec4 dstRect;
    float falloff;
    float dispersion;
    float fringe;
    float fringeCount;
};
struct VertexOut {
    vec4 position;
    float along;
    float across;
    vec3 color;
    float gate;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

smooth in float _vs2fs_location0;
smooth in float _vs2fs_location1;
smooth in vec3 _vs2fs_location2;
smooth in float _vs2fs_location3;
layout(location = 0) out vec4 _fs2p_location0;

float hash(uint m) {
    uint n = 0u;
    n = ((m ^ 61u) ^ (m >> 16u));
    uint _e7 = n;
    n = (_e7 * 9u);
    uint _e10 = n;
    uint _e11 = n;
    n = (_e10 ^ (_e11 >> 4u));
    uint _e15 = n;
    n = (_e15 * 668265261u);
    uint _e18 = n;
    uint _e19 = n;
    n = (_e18 ^ (_e19 >> 15u));
    uint _e23 = n;
    return (float((_e23 & 16777215u)) / 16777216.0);
}

vec2 cellUv(ivec2 cell, int dim) {
    uint i = uint(((cell.y * dim) + cell.x));
    float _e11 = hash(((i * 2u) + 1u));
    float _e16 = hash(((i * 2u) + 2u));
    vec2 j = (vec2(_e11, _e16) - vec2(0.5));
    return (((vec2(cell) + vec2(0.5)) + (j * 0.8)) / vec2(float(dim)));
}

void main() {
    VertexOut in_ = VertexOut(vfxFragCoord(), _vs2fs_location0, _vs2fs_location1, _vs2fs_location2, _vs2fs_location3);
    vec3 rgb = vec3(0.0);
    float _e3 = _group_0_binding_0_fs.falloff;
    float k = max(_e3, 0.001);
    float eEnd = exp(-(k));
    float base = max(((exp((-(k) * in_.along)) - eEnd) / max((1.0 - eEnd), 0.0001)), 0.0);
    float _e22 = _group_0_binding_0_fs.dispersion;
    float spread = (_e22 * 0.8);
    vec3 perChannel = (base * exp((((k * spread) * vec3(1.0, 0.0, -1.0)) * in_.along)));
    float crossFall = exp(((-(in_.across) * in_.across) * 2.0));
    rgb = ((in_.color * perChannel) * (crossFall * in_.gate));
    float _e50 = _group_0_binding_0_fs.fringe;
    if ((_e50 > 0.0001)) {
        float _e55 = _group_0_binding_0_fs.fringeCount;
        vec3 freq = (_e55 * vec3(0.8413, 1.0, 1.1398));
        vec3 m_1 = (vec3(0.5) + (0.5 * cos(((6.2831855 * freq) * in_.along))));
        vec3 _e71 = rgb;
        float _e76 = _group_0_binding_0_fs.fringe;
        rgb = (_e71 * mix(vec3(1.0), m_1, _e76));
    }
    float _e80 = rgb.x;
    float _e82 = rgb.y;
    float _e85 = rgb.z;
    if ((max(max(_e80, _e82), _e85) < 0.0001)) {
        discard;
    }
    vec3 _e89 = rgb;
    _fs2p_location0 = vec4(_e89, 1.0);
    return;
}

` },
    composite: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec3 tint;
    float intensity;
    float norm;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D accum;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 _e3 = vfxTexture(accum, vec2(uv));
    vec3 acc = max(_e3.xyz, vec3(0.0));
    float _e11 = _group_0_binding_0_fs.norm;
    float _e15 = _group_0_binding_0_fs.intensity;
    vec3 _e23 = _group_0_binding_0_fs.tint;
    vec3 s = ((vec3(1.0) - exp(((-(acc) * _e11) * _e15))) * _e23);
    float a = clamp(dot(s, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
    _fs2p_location0 = vec4(s, a);
    return;
}

`,
};
