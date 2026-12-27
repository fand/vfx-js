// Generated from gpu-features.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "a32a6041789e153b";

export const glsl = {
    bars: { vert: `#version 300 es

precision highp float;
precision highp int;

struct Uniforms {
    float time;
    float aspect;
};
struct VertexOut {
    vec4 position;
    vec3 normal;
    float hue;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

layout(location = 0) in vec3 _p2vs_location0;
layout(location = 1) in vec3 _p2vs_location1;
layout(location = 2) in vec4 _p2vs_location2;
smooth out vec3 _vs2fs_location0;
smooth out float _vs2fs_location1;

mat3x3 rotateX(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat3x3(vec3(1.0, 0.0, 0.0), vec3(0.0, c, s), vec3(0.0, -(s), c));
}

mat3x3 rotateY(float a_1) {
    float c_1 = cos(a_1);
    float s_1 = sin(a_1);
    return mat3x3(vec3(c_1, 0.0, -(s_1)), vec3(0.0, 1.0, 0.0), vec3(s_1, 0.0, c_1));
}

void vfxVertexMain() {
    vec3 position = _p2vs_location0;
    vec3 normal = _p2vs_location1;
    vec4 bar = _p2vs_location2;
    VertexOut out_ = VertexOut(vec4(0.0), vec3(0.0), 0.0);
    mat3x3 _e4 = rotateY(bar.x);
    float _e7 = _group_0_binding_0_vs.time;
    mat3x3 _e13 = rotateX((0.6 * sin((_e7 + bar.x))));
    mat3x3 local = (_e4 * _e13);
    mat3x3 _e16 = rotateX(1.0);
    float _e19 = _group_0_binding_0_vs.time;
    mat3x3 _e22 = rotateY((_e19 * 0.4));
    mat3x3 world = (_e16 * _e22);
    vec3 p = (world * ((local * (position * vec3(0.12, 0.12, 1.5))) + vec3(0.0, bar.y, 0.0)));
    out_.normal = ((world * local) * normal);
    out_.hue = bar.z;
    float z = (p.z - 4.0);
    float _e53 = _group_0_binding_0_vs.aspect;
    out_.position = vec4(((p.x * 2.0) / _e53), (p.y * 2.0), (((z * 7.0) / (1.0 - 7.0)) + ((7.0 * 1.0) / (1.0 - 7.0))), -(z));
    VertexOut _e67 = out_;
    gl_Position = _e67.position;
    _vs2fs_location0 = _e67.normal;
    _vs2fs_location1 = _e67.hue;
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
    float time;
    float aspect;
};
struct VertexOut {
    vec4 position;
    vec3 normal;
    float hue;
};
smooth in vec3 _vs2fs_location0;
smooth in float _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

mat3x3 rotateX(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat3x3(vec3(1.0, 0.0, 0.0), vec3(0.0, c, s), vec3(0.0, -(s), c));
}

mat3x3 rotateY(float a_1) {
    float c_1 = cos(a_1);
    float s_1 = sin(a_1);
    return mat3x3(vec3(c_1, 0.0, -(s_1)), vec3(0.0, 1.0, 0.0), vec3(s_1, 0.0, c_1));
}

void main() {
    VertexOut in_ = VertexOut(vfxFragCoord(), _vs2fs_location0, _vs2fs_location1);
    vec3 base = (vec3(0.5) + (0.5 * cos((6.2832 * (vec3(in_.hue) + vec3(0.0, 0.33, 0.67))))));
    float light = (0.3 + (0.7 * max(dot(normalize(in_.normal), vec3(0.37139064, 0.7427813, 0.557086)), 0.0)));
    _fs2p_location0 = vec4((base * light), 1.0);
    return;
}

` },
    depthView: `#version 300 es

precision highp float;
precision highp int;

vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform highp sampler2D depthTexture;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec2 size = vec2(uvec2(textureSize(depthTexture, 0).xy));
    vec4 _e12 = vfxTexelFetch(depthTexture, ivec2(min((uv * size), (size - vec2(1.0)))), 0);
    float d = _e12.x;
    float linear = ((1.0 * 7.0) / (7.0 - (d * (7.0 - 1.0))));
    _fs2p_location0 = vec4(vec3((1.0 - ((linear - 1.0) / (7.0 - 1.0)))), 1.0);
    return;
}

`,
    fade: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

uniform highp sampler2D previous;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 _e3 = vfxTexture(previous, vec2(uv));
    _fs2p_location0 = (_e3 * 0.92);
    return;
}

`,
    shape: { vert: `#version 300 es

precision highp float;
precision highp int;

struct Uniforms {
    float angle;
    float aspect;
};
struct VertexOut {
    vec4 position;
    vec2 texCoord;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

layout(location = 0) in vec2 _p2vs_location0;
smooth out vec2 _vs2fs_location0;

void vfxVertexMain() {
    vec2 corner = _p2vs_location0;
    VertexOut out_ = VertexOut(vec4(0.0), vec2(0.0));
    float _e3 = _group_0_binding_0_vs.angle;
    float c = cos(_e3);
    float _e7 = _group_0_binding_0_vs.angle;
    float s = sin(_e7);
    vec2 p = vec2(((c * corner.x) - (s * corner.y)), ((s * corner.x) + (c * corner.y)));
    float _e25 = _group_0_binding_0_vs.aspect;
    out_.position = vec4((p.x / _e25), p.y, 0.5, 1.0);
    out_.texCoord = vec2(((corner.x * 0.5) + 0.5), (0.5 - (corner.y * 0.5)));
    VertexOut _e43 = out_;
    gl_Position = _e43.position;
    _vs2fs_location0 = _e43.texCoord;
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
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    float angle;
    float aspect;
};
struct VertexOut {
    vec4 position;
    vec2 texCoord;
};
uniform highp sampler2D src;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    VertexOut in_ = VertexOut(vfxFragCoord(), _vs2fs_location0);
    bool front = gl_FrontFacing;
    vec4 c = vfxTexture(src, vec2(in_.texCoord));
    vec3 tint = (front ? vec3(0.2, 1.0, 0.4) : vec3(1.0, 0.15, 0.15));
    _fs2p_location0 = vec4(mix(c.xyz, tint, 0.5), 1.0);
    return;
}

` },
    solid: { vert: `#version 300 es

precision highp float;
precision highp int;

struct Uniforms {
    vec4 color;
};
layout(location = 0) in vec2 _p2vs_location0;

void vfxVertexMain() {
    vec2 position = _p2vs_location0;
    gl_Position = vec4(position, 0.0, 1.0);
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

struct Uniforms {
    vec4 color;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec4 _e2 = _group_0_binding_0_fs.color;
    _fs2p_location0 = _e2;
    return;
}

` },
    split: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Out {
    vec4 color;
    vec4 negative;
};
uniform highp sampler2D src;

smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;
layout(location = 1) out vec4 _fs2p_location1;

void main() {
    vec2 uvSrc = _vs2fs_location2;
    vec4 c = vfxTexture(src, vec2(uvSrc));
    Out _tmp_return = Out(c, vec4(((vec3(1.0) - c.xyz) * c.w), c.w));
    _fs2p_location0 = _tmp_return.color;
    _fs2p_location1 = _tmp_return.negative;
    return;
}

`,
    sideBySide: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

uniform highp sampler2D first;

uniform highp sampler2D second;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 a = vfxTexture(first, vec2(uv));
    vec4 b = vfxTexture(second, vec2(uv));
    _fs2p_location0 = ((uv.x < 0.5) ? a : b);
    return;
}

`,
    mipSplit: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }
vec4 vfxTextureGrad(highp sampler2D s, vec2 c, vec2 dx, vec2 dy) { return textureGrad(s, vfxFlipUV(c), vec2(dx.x, -dx.y), vec2(-dy.x, dy.y)); }

struct Uniforms {
    float lod;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D mip;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 c = vec4(0.0);
    bool local = false;
    float _e3 = _group_0_binding_0_fs.lod;
    float level = ((uv.x < 0.5) ? 0.0 : _e3);
    vec4 byLevel = vfxTextureLod(mip, vec2(uv), level);
    vec2 g = (vec2(exp2(level)) / vec2(uvec2(textureSize(mip, 0).xy)));
    vec4 byGrad = vfxTextureGrad(mip, vec2(uv), vec2(g.x, 0.0), vec2(0.0, g.y));
    c = ((uv.y > 0.7) ? byGrad : byLevel);
    if (!((abs((uv.x - 0.5)) < 0.002))) {
        local = (abs((uv.y - 0.7)) < 0.002);
    } else {
        local = true;
    }
    bool _e48 = local;
    if (_e48) {
        c = vec4(1.0, 0.0, 0.0, 1.0);
    }
    vec4 _e54 = c;
    _fs2p_location0 = _e54;
    return;
}

`,
    dataGrid: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform highp sampler2D cells;

uniform highp sampler2D ramp;

uniform highp sampler2D palette;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec2 size = vec2(uvec2(textureSize(cells, 0).xy));
    float top = (uv.y / 0.6);
    vec4 cell = vfxTexelFetch(cells, ivec2(min((vec2(uv.x, top) * size), (size - vec2(1.0)))), 0);
    vec4 r = vfxTexture(ramp, vec2(vec2(uv.x, ((uv.y - 0.6) / 0.2))));
    vec4 p = vfxTextureLod(palette, vec2(vec2(uv.x, 0.5)), ((uv.x < 0.5) ? 0.0 : 2.0));
    _fs2p_location0 = ((uv.y < 0.6) ? cell : ((uv.y < 0.8) ? r : p));
    return;
}

`,
};
