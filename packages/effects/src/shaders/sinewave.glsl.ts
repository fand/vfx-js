// Generated from sinewave.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "2786cb2942774484";

export const glsl = {
    sinewave: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    float time;
    float amp;
    float frequency;
    float blurDx;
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

vec4 draw(vec2 uv) {
    vec2 uvr = vec2(0.0);
    vec2 uvg = vec2(0.0);
    vec2 uvb = vec2(0.0);
    uvr = uv;
    uvg = uv;
    uvb = uv;
    float _e9 = _group_0_binding_0_fs.frequency;
    float _e13 = _group_0_binding_0_fs.time;
    float phase = (((1.0 - uv.y) * _e9) + (_e13 * 3.0));
    float _e18 = uvr.x;
    float _e22 = _group_0_binding_0_fs.amp;
    uvr.x = (_e18 + (sin(phase) * _e22));
    float _e26 = uvg.x;
    float _e32 = _group_0_binding_0_fs.amp;
    uvg.x = (_e26 + (sin((phase + 0.4)) * _e32));
    float _e36 = uvb.x;
    float _e42 = _group_0_binding_0_fs.amp;
    uvb.x = (_e36 + (sin((phase + 0.8)) * _e42));
    vec2 _e45 = uvr;
    vec4 _e46 = readTex(_e45);
    vec2 _e47 = uvg;
    vec4 _e48 = readTex(_e47);
    vec2 _e49 = uvb;
    vec4 _e50 = readTex(_e49);
    return vec4(_e46.x, _e48.y, _e50.z, ((_e46.w + _e48.w) + _e50.w));
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    float _e3 = _group_0_binding_0_fs.blurDx;
    vec2 dx = vec2(_e3, 0.0);
    vec4 _e6 = draw(uvContent);
    vec4 _e10 = draw((uvContent + dx));
    vec4 _e13 = draw((uvContent - dx));
    _fs2p_location0 = ((((_e6 * 2.0) + _e10) + _e13) / vec4(4.0));
    return;
}

`,
};
