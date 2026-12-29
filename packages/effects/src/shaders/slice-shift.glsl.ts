// Generated from slice-shift.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "b3674dac57c619d1";

export const glsl = {
    sliceShift: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec2 center;
    vec2 resolution;
    float angle;
    float size;
    float shift;
    float jitter;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

float hash11_(float x) {
    float p = 0.0;
    p = fract((x * 0.1031));
    float _e5 = p;
    float _e6 = p;
    p = (_e5 * (_e6 + 33.33));
    float _e10 = p;
    float _e11 = p;
    float _e12 = p;
    p = (_e10 * (_e11 + _e12));
    float _e15 = p;
    return fract(_e15);
}

vec4 readTex(vec2 c) {
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e10 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = vfxTexture(src, vec2((_e5.xy + (fract(c) * _e10.zw))));
    return _e14;
}

float stripShift(float n) {
    float _e3 = _group_0_binding_0_fs.shift;
    float _e5 = hash11_(n);
    float _e12 = _group_0_binding_0_fs.jitter;
    return ((n * _e3) + (((_e5 * 2.0) - 1.0) * _e12));
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 uv = vec2(uvContent.x, (1.0 - uvContent.y));
    float _e8 = _group_0_binding_0_fs.angle;
    float a = radians(_e8);
    vec2 dir = vec2(cos(a), sin(a));
    vec2 _e15 = _group_0_binding_0_fs.center;
    vec2 _e19 = _group_0_binding_0_fs.resolution;
    float t = dot(((uv - _e15) * _e19), dir);
    float _e24 = _group_0_binding_0_fs.size;
    float n_1 = floor(((t / _e24) + 0.5));
    float _e29 = stripShift(n_1);
    float _e32 = _group_0_binding_0_fs.size;
    vec2 _e37 = _group_0_binding_0_fs.resolution;
    vec2 shifted = (uv - (((_e29 * _e32) * dir) / _e37));
    vec4 _e45 = readTex(vec2(shifted.x, (1.0 - shifted.y)));
    _fs2p_location0 = _e45;
    return;
}

`,
};
