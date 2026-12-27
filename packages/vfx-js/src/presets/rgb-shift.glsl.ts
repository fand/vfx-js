// Generated from rgb-shift.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "c384b4ad2bdd5de2";

export const glsl = {
    rgbShift: `#version 300 es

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

float nn(float y_1, float t) {
    float n = 0.0;
    n = ((sin((((y_1 * 0.07) + (t * 8.0)) + sin(((y_1 * 0.5) + (t * 10.0))))) + (sin((((y_1 * 0.7) + (t * 2.0)) + sin(((y_1 * 0.3) + (t * 8.0))))) * 0.7)) + (sin(((y_1 * 1.1) + (t * 2.8))) * 0.4));
    float _e41 = n;
    n = (_e41 + ((sin(((y_1 * 124.0) + (t * 100.7))) * sin(((y_1 * 877.0) - (t * 38.8)))) * 0.3));
    float _e58 = n;
    return _e58;
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uvr = vec2(0.0);
    vec2 uvg = vec2(0.0);
    vec2 uvb = vec2(0.0);
    vec2 _e1 = uvAt(position);
    uvr = _e1;
    uvg = _e1;
    uvb = _e1;
    float _e7 = _group_0_binding_0_fs.time;
    float _e9 = floorMod(_e7, 30.0);
    float _e13 = _group_0_binding_0_fs.resolution.x;
    float amp = (10.0 / _e13);
    float _e17 = nn(_e1.y, _e9);
    if ((abs(_e17) > 1.0)) {
        float _e22 = uvr.x;
        float _e24 = nn(_e1.y, _e9);
        uvr.x = (_e22 + (_e24 * amp));
        float _e28 = uvg.x;
        float _e32 = nn(_e1.y, (_e9 + 10.0));
        uvg.x = (_e28 + (_e32 * amp));
        float _e36 = uvb.x;
        float _e40 = nn(_e1.y, (_e9 + 20.0));
        uvb.x = (_e36 + (_e40 * amp));
    }
    vec2 _e43 = uvr;
    vec4 _e44 = readTex(_e43);
    vec2 _e45 = uvg;
    vec4 _e46 = readTex(_e45);
    vec2 _e47 = uvb;
    vec4 _e48 = readTex(_e47);
    _fs2p_location0 = vec4(_e44.x, _e46.y, _e48.z, smoothstep(0.0, 1.0, ((_e44.w + _e46.w) + _e48.w)));
    return;
}

`,
};
