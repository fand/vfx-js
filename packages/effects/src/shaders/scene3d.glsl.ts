// Generated from scene3d.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "11514e3a8443c67b";

export const glsl = {
    composite: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    int raw;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D scene;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec3 softClip(vec3 x) {
    vec3 k = (vec3(0.8) + (0.2 * (vec3(1.0) - exp((-((x - vec3(0.8))) / vec3(0.2))))));
    return mix(x, k, step(vec3(0.8), x));
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 s = vfxTexture(scene, vec2(uv));
    int _e6 = _group_0_binding_0_fs.raw;
    if ((_e6 != 0)) {
        _fs2p_location0 = s;
        return;
    }
    vec3 _e13 = softClip(max(s.xyz, vec3(0.0)));
    float a = clamp(max(s.w, max(_e13.x, max(_e13.y, _e13.z))), 0.0, 1.0);
    _fs2p_location0 = vec4(min(_e13, vec3(a)), a);
    return;
}

`,
    fxaa: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 texel;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D srcTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

float luma(vec4 c) {
    return dot(c.xyz, vec3(0.299, 0.587, 0.114));
}

vec4 at(vec2 p) {
    vec4 _e4 = vfxTextureLod(srcTex, vec2(p), 0.0);
    return _e4;
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec2 dir = vec2(0.0);
    bool local = false;
    vec4 _e1 = at(uv);
    vec2 _e4 = _group_0_binding_0_fs.texel;
    vec4 _e10 = at((uv + (_e4 * vec2(-1.0, -1.0))));
    float _e11 = luma(_e10);
    vec2 _e14 = _group_0_binding_0_fs.texel;
    vec4 _e20 = at((uv + (_e14 * vec2(1.0, -1.0))));
    float _e21 = luma(_e20);
    vec2 _e24 = _group_0_binding_0_fs.texel;
    vec4 _e30 = at((uv + (_e24 * vec2(-1.0, 1.0))));
    float _e31 = luma(_e30);
    vec2 _e34 = _group_0_binding_0_fs.texel;
    vec4 _e40 = at((uv + (_e34 * vec2(1.0, 1.0))));
    float _e41 = luma(_e40);
    float _e42 = luma(_e1);
    float lMin = min(_e42, min(min(_e11, _e21), min(_e31, _e41)));
    float lMax = max(_e42, max(max(_e11, _e21), max(_e31, _e41)));
    if (((lMax - lMin) < max(0.03, (lMax * 0.1)))) {
        _fs2p_location0 = _e1;
        return;
    }
    dir = vec2(-(((_e11 + _e21) - (_e31 + _e41))), ((_e11 + _e31) - (_e21 + _e41)));
    float reduce = max(((((_e11 + _e21) + _e31) + _e41) * 0.03125), 0.0078125);
    float _e74 = dir.x;
    float _e77 = dir.y;
    float rcp = (1.0 / (min(abs(_e74), abs(_e77)) + reduce));
    vec2 _e83 = dir;
    vec2 _e92 = _group_0_binding_0_fs.texel;
    dir = (clamp((_e83 * rcp), vec2(-8.0), vec2(8.0)) * _e92);
    vec2 _e94 = dir;
    vec4 _e98 = at((uv + (_e94 * -0.16666667)));
    vec2 _e99 = dir;
    vec4 _e103 = at((uv + (_e99 * 0.16666667)));
    vec4 a = (0.5 * (_e98 + _e103));
    vec2 _e109 = dir;
    vec4 _e113 = at((uv - (_e109 * 0.5)));
    vec2 _e114 = dir;
    vec4 _e118 = at((uv + (_e114 * 0.5)));
    vec4 b = ((a * 0.5) + (0.25 * (_e113 + _e118)));
    float _e123 = luma(b);
    if (!((_e123 < lMin))) {
        local = (_e123 > lMax);
    } else {
        local = true;
    }
    bool _e130 = local;
    _fs2p_location0 = (_e130 ? a : b);
    return;
}

`,
    copy: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

uniform highp sampler2D srcTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 _e3 = vfxTexture(srcTex, vec2(uv));
    _fs2p_location0 = _e3;
    return;
}

`,
};
