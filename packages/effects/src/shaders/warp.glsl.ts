// Generated from warp.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "95bfee247ff2bb40";

export const glsl = {
    warp: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec2 center;
    vec2 resolution;
    int mode;
    float amp;
    float freq;
    float time;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

mat2x2 rot2d(float a) {
    float c_1 = cos(a);
    float s = sin(a);
    return mat2x2(vec2(c_1, -(s)), vec2(s, c_1));
}

vec4 readTex(vec2 c) {
    vec2 clamped = clamp(c, vec2(0.0), vec2(1.0));
    vec4 _e10 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e18 = vfxTexture(src, vec2((_e10.xy + (clamped * _e14.zw))));
    return _e18;
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 uv = vec2(0.0);
    vec2 p = vec2(0.0);
    vec2 tp = vec2(0.0);
    uv = vec2(uvContent.x, (1.0 - uvContent.y));
    vec2 _e7 = uv;
    vec2 _e10 = _group_0_binding_0_fs.center;
    p = (_e7 - _e10);
    vec2 _e13 = p;
    float r = length(_e13);
    int _e17 = _group_0_binding_0_fs.mode;
    if ((_e17 == 0)) {
        float _e21 = uv.x;
        float _e23 = p.y;
        float _e26 = _group_0_binding_0_fs.freq;
        float _e32 = _group_0_binding_0_fs.time;
        float _e37 = _group_0_binding_0_fs.amp;
        uv.x = (_e21 - ((sin((((_e23 * _e26) * 6.2831855) + _e32)) * _e37) * 0.05));
        float _e43 = uv.y;
        float _e45 = p.x;
        float _e48 = _group_0_binding_0_fs.freq;
        float _e54 = _group_0_binding_0_fs.time;
        float _e59 = _group_0_binding_0_fs.amp;
        uv.y = (_e43 - ((sin((((_e45 * _e48) * 6.2831855) + _e54)) * _e59) * 0.05));
    } else {
        int _e66 = _group_0_binding_0_fs.mode;
        if ((_e66 == 1)) {
            vec2 _e71 = _group_0_binding_0_fs.resolution;
            float _e75 = _group_0_binding_0_fs.resolution.x;
            float _e79 = _group_0_binding_0_fs.resolution.y;
            vec2 s_1 = (_e71 / vec2(max(_e75, _e79)));
            vec2 _e83 = uv;
            vec2 _e86 = _group_0_binding_0_fs.center;
            tp = (((_e83 - _e86) * 2.0) * s_1);
            vec2 _e92 = tp;
            float t = (length(_e92) / 1.4142135);
            float _e98 = _group_0_binding_0_fs.amp;
            float _e101 = _group_0_binding_0_fs.freq;
            mat2x2 _e106 = rot2d(((_e98 * _e101) * (1.0 - t)));
            vec2 _e107 = tp;
            tp = (_e106 * _e107);
            vec2 _e109 = tp;
            vec2 _e115 = _group_0_binding_0_fs.center;
            uv = (((_e109 / s_1) * 0.5) + _e115);
        } else {
            int _e119 = _group_0_binding_0_fs.mode;
            if ((_e119 == 2)) {
                vec2 _e122 = p;
                float _e127 = _group_0_binding_0_fs.freq;
                float _e133 = _group_0_binding_0_fs.time;
                float _e138 = _group_0_binding_0_fs.amp;
                p = (_e122 * (1.0 - ((cos(((((r - 0.5) * _e127) * 10.0) + _e133)) * _e138) * 0.2)));
                vec2 _e145 = p;
                vec2 _e148 = _group_0_binding_0_fs.center;
                uv = (_e145 + _e148);
            }
        }
    }
    float _e151 = uv.x;
    float _e153 = uv.y;
    vec4 _e157 = readTex(vec2(_e151, (1.0 - _e153)));
    _fs2p_location0 = _e157;
    return;
}

`,
};
