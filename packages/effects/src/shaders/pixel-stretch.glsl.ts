// Generated from pixel-stretch.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "529e3f0e619b8dc6";

export const glsl = {
    pixelStretch: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec2 center;
    float angle;
    float offset;
    float reach;
    float smoothness;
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

mat2x2 rot2d(float a) {
    float c_1 = cos(a);
    float s = sin(a);
    return mat2x2(vec2(c_1, -(s)), vec2(s, c_1));
}

float smin(float a_1, float b, float kIn) {
    float k_1 = max(kIn, 0.0001);
    float h = clamp((0.5 + ((0.5 * (b - a_1)) / k_1)), 0.0, 1.0);
    return (mix(b, a_1, h) - ((k_1 * h) * (1.0 - h)));
}

float smax(float a_2, float b_1, float k) {
    float _e5 = smin(-(a_2), -(b_1), k);
    return -(_e5);
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 uvUp = vec2(uvContent.x, (1.0 - uvContent.y));
    float _e8 = _group_0_binding_0_fs.angle;
    mat2x2 _e11 = rot2d(-(radians(_e8)));
    vec2 _e14 = _group_0_binding_0_fs.center;
    vec2 pr = (_e11 * (uvUp - _e14));
    float _e19 = _group_0_binding_0_fs.offset;
    float line = (_e19 * 0.5);
    float _e24 = _group_0_binding_0_fs.smoothness;
    float _e27 = _group_0_binding_0_fs.reach;
    float k_2 = min(_e24, (max(_e27, 0.0) * 0.49));
    float _e36 = smax((pr.y - line), 0.0, k_2);
    float _e39 = _group_0_binding_0_fs.reach;
    float _e40 = smin(_e36, _e39, k_2);
    float _e43 = _group_0_binding_0_fs.angle;
    mat2x2 _e45 = rot2d(radians(_e43));
    vec2 _e53 = _group_0_binding_0_fs.center;
    vec2 uv = ((_e45 * vec2(pr.x, (pr.y - _e40))) + _e53);
    vec4 _e60 = readTex(vec2(uv.x, (1.0 - uv.y)));
    _fs2p_location0 = _e60;
    return;
}

`,
};
