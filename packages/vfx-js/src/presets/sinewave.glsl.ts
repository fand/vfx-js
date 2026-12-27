// Generated from sinewave.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "ece69f1eb01a8fc9";

export const glsl = {
    sinewave: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 resolution;
    vec2 offset;
    float time;
    uint autoCrop;
    float vfxOffsetHeight;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

vec2 fragCoordAt(vec4 position_1) {
    vec2 _e4 = _group_0_binding_0_fs.offset;
    vec2 p = (position_1.xy - _e4);
    float _e9 = _group_0_binding_0_fs.vfxOffsetHeight;
    return vec2(p.x, (_e9 - p.y));
}

vec2 uvAt(vec4 position_2) {
    vec2 _e1 = fragCoordAt(position_2);
    vec2 _e4 = _group_0_binding_0_fs.resolution;
    return (_e1 / _e4);
}

vec4 sampleSrc(vec2 uv) {
    vec4 _e9 = vfxTextureLod(src, vec2(vec2(uv.x, (1.0 - uv.y))), 0.0);
    return _e9;
}

vec4 readTex(vec2 uv_1) {
    bool local = false;
    bool local_1 = false;
    if (!(any(lessThan(uv_1, vec2(0.0))))) {
        local = any(greaterThan(uv_1, vec2(1.0)));
    } else {
        local = true;
    }
    bool outside = local;
    uint _e16 = _group_0_binding_0_fs.autoCrop;
    if ((_e16 != 0u)) {
        local_1 = outside;
    } else {
        local_1 = false;
    }
    bool _e22 = local_1;
    if (_e22) {
        return vec4(0.0);
    }
    vec4 _e25 = sampleSrc(uv_1);
    return _e25;
}

float floorMod(float x, float y) {
    return (x - (y * floor((x / y))));
}

vec4 draw(vec2 uv_2) {
    vec2 uvr = vec2(0.0);
    vec2 uvg = vec2(0.0);
    vec2 uvb = vec2(0.0);
    uvr = uv_2;
    uvg = uv_2;
    uvb = uv_2;
    float _e7 = _group_0_binding_0_fs.resolution.x;
    float amp = (20.0 / _e7);
    float _e11 = uvr.x;
    float _e17 = _group_0_binding_0_fs.time;
    uvr.x = (_e11 + (sin(((uv_2.y * 7.0) + (_e17 * 3.0))) * amp));
    float _e25 = uvg.x;
    float _e31 = _group_0_binding_0_fs.time;
    uvg.x = (_e25 + (sin((((uv_2.y * 7.0) + (_e31 * 3.0)) + 0.4)) * amp));
    float _e41 = uvb.x;
    float _e47 = _group_0_binding_0_fs.time;
    uvb.x = (_e41 + (sin((((uv_2.y * 7.0) + (_e47 * 3.0)) + 0.8)) * amp));
    vec2 _e56 = uvr;
    vec4 _e57 = readTex(_e56);
    vec2 _e58 = uvg;
    vec4 _e59 = readTex(_e58);
    vec2 _e60 = uvb;
    vec4 _e61 = readTex(_e60);
    return vec4(_e57.x, _e59.y, _e61.z, ((_e57.w + _e59.w) + _e61.w));
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 _e1 = uvAt(position);
    float _e8 = _group_0_binding_0_fs.resolution.x;
    vec2 dx = (vec2(2.0, 0.0) / vec2(_e8));
    vec4 _e11 = draw(_e1);
    vec4 _e15 = draw((_e1 + dx));
    vec4 _e18 = draw((_e1 - dx));
    _fs2p_location0 = ((((_e11 * 2.0) + _e15) + _e18) / vec4(4.0));
    return;
}

`,
};
