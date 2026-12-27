// Generated from rgb-glitch.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "606cd140726e34e5";

export const glsl = {
    rgbGlitch: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    float time;
    float amount;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec4 readTex(vec2 c) {
    bool local_1 = false;
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e9 = _group_0_binding_0_fs.srcRectUv;
    vec4 color = vfxTexture(src, vec2((_e5.xy + (c * _e9.zw))));
    if (all(greaterThanEqual(c, vec2(0.0)))) {
        local_1 = all(lessThanEqual(c, vec2(1.0)));
    } else {
        local_1 = false;
    }
    bool inside = local_1;
    return (inside ? color : vec4(0.0));
}

float random(vec2 st) {
    return fract((sin(dot(st, vec2(948.0, 824.0))) * 30284.0));
}

float shift(float t, float seed) {
    float _e3 = random(vec2(t, seed));
    float _e6 = _group_0_binding_0_fs.amount;
    float _e12 = _group_0_binding_0_fs.amount;
    return ((_e3 * (_e6 * 2.0)) - _e12);
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 uvr = vec2(0.0);
    vec2 uvg = vec2(0.0);
    vec2 uvb = vec2(0.0);
    bool local = false;
    uvr = uvContent;
    uvg = uvContent;
    uvb = uvContent;
    float _e6 = _group_0_binding_0_fs.time;
    float _e9 = _group_0_binding_0_fs.time;
    float tt = (_e6 - (17.0 * floor((_e9 / 17.0))));
    if (!((fract((tt * 0.73)) > 0.8))) {
        local = (fract((tt * 0.91)) > 0.8);
    } else {
        local = true;
    }
    bool _e30 = local;
    if (_e30) {
        float t_1 = floor((tt * 11.0));
        vec2 uvUp = vec2(uvContent.x, (1.0 - uvContent.y));
        float _e44 = random(vec2(t_1, floor((uvUp.y * 17.7))));
        if ((_e44 > 0.7)) {
            float _e48 = uvr.x;
            float _e50 = shift(t_1, 1.0);
            uvr.x = (_e48 + _e50);
            float _e53 = uvg.x;
            float _e55 = shift(t_1, 2.0);
            uvg.x = (_e53 + _e55);
            float _e58 = uvb.x;
            float _e60 = shift(t_1, 3.0);
            uvb.x = (_e58 + _e60);
        }
        float _e69 = random((vec2((t_1 * 17.0)) + floor((uvUp * 19.7))));
        if ((_e69 > 0.7)) {
            float _e73 = uvr.x;
            float _e75 = shift(t_1, 4.0);
            uvr.x = (_e73 + _e75);
            float _e78 = uvg.x;
            float _e80 = shift(t_1, 5.0);
            uvg.x = (_e78 + _e80);
            float _e83 = uvb.x;
            float _e85 = shift(t_1, 6.0);
            uvb.x = (_e83 + _e85);
        }
    }
    vec2 _e87 = uvr;
    vec4 _e88 = readTex(_e87);
    vec2 _e89 = uvg;
    vec4 _e90 = readTex(_e89);
    vec2 _e91 = uvb;
    vec4 _e92 = readTex(_e91);
    _fs2p_location0 = vec4(_e88.x, _e90.y, _e92.z, step(0.1, ((_e88.w + _e90.w) + _e92.w)));
    return;
}

`,
};
