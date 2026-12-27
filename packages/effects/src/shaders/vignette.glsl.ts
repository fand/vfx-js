// Generated from vignette.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "97cf90f2cdea99a7";

export const glsl = {
    vignette: `#version 300 es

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

vec4 readTex(vec2 c) {
    bool local = false;
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e9 = _group_0_binding_0_fs.srcRectUv;
    vec4 color = vfxTexture(src, vec2((_e5.xy + (c * _e9.zw))));
    if (all(greaterThanEqual(c, vec2(0.0)))) {
        local = all(lessThanEqual(c, vec2(1.0)));
    } else {
        local = false;
    }
    bool inside = local;
    return (inside ? color : vec4(0.0));
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 p = vec2(0.0);
    vec4 _e1 = readTex(uvContent);
    p = ((uvContent * 2.0) - vec2(1.0));
    float _e9 = p.x;
    float _e12 = _group_0_binding_0_fs.aspect;
    p.x = (_e9 * _e12);
    vec2 _e14 = p;
    float _e18 = _group_0_binding_0_fs.radius;
    float l = max((length(_e14) - _e18), 0.0);
    float _e24 = _group_0_binding_0_fs.power;
    float _e28 = _group_0_binding_0_fs.intensity;
    _fs2p_location0 = (_e1 * (1.0 - (pow(l, _e24) * _e28)));
    return;
}

`,
};
