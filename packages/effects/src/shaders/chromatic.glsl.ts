// Generated from chromatic.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "9078a204a908ea09";

export const glsl = {
    chromatic: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    float aspect;
    float intensity;
    float radius;
    float power;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec4 mirrorTex(vec2 uv) {
    vec2 m = (uv - (2.0 * floor((uv / vec2(2.0)))));
    vec2 uv2_ = (vec2(1.0) - abs((vec2(1.0) - m)));
    vec4 _e19 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e23 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e27 = vfxTexture(src, vec2((_e19.xy + (uv2_ * _e23.zw))));
    return _e27;
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 p = vec2(0.0);
    p = ((uvContent * 2.0) - vec2(1.0));
    float _e8 = p.x;
    float _e11 = _group_0_binding_0_fs.aspect;
    p.x = (_e8 * _e11);
    vec2 _e13 = p;
    float _e17 = _group_0_binding_0_fs.radius;
    float l = max((length(_e13) - _e17), 0.0);
    float _e23 = _group_0_binding_0_fs.power;
    float _e27 = _group_0_binding_0_fs.intensity;
    float d = (pow(l, _e23) * (_e27 * 0.1));
    vec4 _e43 = mirrorTex((((uvContent - vec2(0.5)) / vec2((1.0 + (d * 1.0)))) + vec2(0.5)));
    vec4 _e56 = mirrorTex((((uvContent - vec2(0.5)) / vec2((1.0 + (d * 2.0)))) + vec2(0.5)));
    vec4 _e69 = mirrorTex((((uvContent - vec2(0.5)) / vec2((1.0 + (d * 3.0)))) + vec2(0.5)));
    _fs2p_location0 = vec4(_e43.x, _e56.y, _e69.z, (((_e43.w + _e56.w) + _e69.w) / 3.0));
    return;
}

`,
};
