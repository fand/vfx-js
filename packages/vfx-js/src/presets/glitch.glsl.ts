// Generated from glitch.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "5ba62b8f274bece2";

export const glsl = {
    glitch: `#version 300 es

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
    vec4 color = vec4(0.0);
    float v = 0.0;
    vec2 ruv = vec2(0.0);
    vec2 guv = vec2(0.0);
    vec2 buv = vec2(0.0);
    vec2 _e1 = uvAt(position);
    vec4 _e2 = readTex(_e1);
    color = _e2;
    float _e6 = _group_0_binding_0_fs.time;
    float _e8 = floorMod(_e6, 31.4);
    v = fract((sin((_e8 * 2.0)) * 700.0));
    float _e17 = nn(_e1.y, _e8);
    if ((abs(_e17) < 1.2)) {
        float _e21 = v;
        v = (_e21 * 0.01);
    }
    vec2 focus = vec2(0.5);
    float _e26 = v;
    float d = (_e26 * 0.6);
    ruv = (focus + ((_e1 - focus) * (1.0 - d)));
    guv = (focus + ((_e1 - focus) * (1.0 - (2.0 * d))));
    buv = (focus + ((_e1 - focus) * (1.0 - (3.0 * d))));
    float _e51 = v;
    if ((_e51 > 0.1)) {
        float y_2 = (floor(((_e1.y * 13.0) * sin((35.0 * _e8)))) + 1.0);
        float _e66 = v;
        if ((sin(((36.0 * y_2) * _e66)) > 0.9)) {
            ruv.x = (_e1.x + (sin((76.0 * y_2)) * 0.1));
            guv.x = (_e1.x + (sin((34.0 * y_2)) * 0.1));
            buv.x = (_e1.x + (sin((59.0 * y_2)) * 0.1));
        }
        float _e95 = v;
        v = (pow((_e95 * 1.5), 2.0) * 0.15);
        vec4 _e102 = color;
        float _e107 = color.w;
        color = vec4((_e102.xyz * 0.3), _e107);
        float _e110 = color.x;
        float _e115 = v;
        vec4 _e120 = readTex(vec2((_e1.x + (sin((_e8 * 123.45)) * _e115)), _e1.y));
        color.x = (_e110 + _e120.x);
        float _e124 = color.y;
        float _e129 = v;
        vec4 _e134 = readTex(vec2((_e1.x + (sin((_e8 * 157.67)) * _e129)), _e1.y));
        color.y = (_e124 + _e134.y);
        float _e138 = color.z;
        float _e143 = v;
        vec4 _e148 = readTex(vec2((_e1.x + (sin((_e8 * 143.67)) * _e143)), _e1.y));
        color.z = (_e138 + _e148.z);
    }
    float _e152 = nn(_e1.y, _e8);
    if ((abs(_e152) > 1.1)) {
        float _e158 = color.x;
        float _e162 = color.x;
        vec2 _e163 = ruv;
        vec4 _e164 = sampleSrc(_e163);
        color.x = ((_e158 * 0.5) + (_e162 * _e164.x));
        float _e170 = color.y;
        float _e174 = color.y;
        vec2 _e175 = guv;
        vec4 _e176 = sampleSrc(_e175);
        color.y = ((_e170 * 0.5) + (_e174 * _e176.y));
        float _e182 = color.z;
        float _e186 = color.z;
        vec2 _e187 = buv;
        vec4 _e188 = sampleSrc(_e187);
        color.z = ((_e182 * 0.5) + (_e186 * _e188.z));
        vec4 _e192 = color;
        color = (_e192 * 2.0);
    }
    float _e197 = color.x;
    float _e199 = color.y;
    float _e201 = color.z;
    color.w = smoothstep(0.0, 0.8, max(_e197, max(_e199, _e201)));
    vec4 _e207 = color;
    _fs2p_location0 = _e207;
    return;
}

`,
};
