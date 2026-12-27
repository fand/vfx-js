// Generated from rgb-glitch.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "78d4f6c9f7970d20";

export const glsl = {
    rgbGlitch: `#version 300 es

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
    bool local_1 = false;
    bool local_2 = false;
    if (!(any(lessThan(uv_1, vec2(0.0))))) {
        local_1 = any(greaterThan(uv_1, vec2(1.0)));
    } else {
        local_1 = true;
    }
    bool outside = local_1;
    uint _e16 = _group_0_binding_0_fs.autoCrop;
    if ((_e16 != 0u)) {
        local_2 = outside;
    } else {
        local_2 = false;
    }
    bool _e22 = local_2;
    if (_e22) {
        return vec4(0.0);
    }
    vec4 _e25 = sampleSrc(uv_1);
    return _e25;
}

float floorMod(float x, float y) {
    return (x - (y * floor((x / y))));
}

float random(vec2 st) {
    return fract((sin(dot(st, vec2(948.0, 824.0))) * 30284.0));
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uvr = vec2(0.0);
    vec2 uvg = vec2(0.0);
    vec2 uvb = vec2(0.0);
    bool local = false;
    vec2 _e1 = uvAt(position);
    uvr = _e1;
    uvg = _e1;
    uvb = _e1;
    float _e7 = _group_0_binding_0_fs.time;
    float _e9 = floorMod(_e7, 17.0);
    if (!((fract((_e9 * 0.73)) > 0.8))) {
        local = (fract((_e9 * 0.91)) > 0.8);
    } else {
        local = true;
    }
    bool _e24 = local;
    if (_e24) {
        float t = floor((_e9 * 11.0));
        float _e33 = random(vec2(t, floor((_e1.y * 17.7))));
        if ((_e33 > 0.7)) {
            float _e37 = uvr.x;
            float _e40 = random(vec2(t, 1.0));
            uvr.x = (_e37 + ((_e40 * 0.1) - 0.05));
            float _e47 = uvg.x;
            float _e50 = random(vec2(t, 2.0));
            uvg.x = (_e47 + ((_e50 * 0.1) - 0.05));
            float _e57 = uvb.x;
            float _e60 = random(vec2(t, 3.0));
            uvb.x = (_e57 + ((_e60 * 0.1) - 0.05));
        }
        float _e73 = random((vec2((t * 17.0)) + floor((_e1 * 19.7))));
        if ((_e73 > 0.7)) {
            float _e77 = uvr.x;
            float _e80 = random(vec2(t, 4.0));
            uvr.x = (_e77 + ((_e80 * 0.1) - 0.05));
            float _e87 = uvg.x;
            float _e90 = random(vec2(t, 5.0));
            uvg.x = (_e87 + ((_e90 * 0.1) - 0.05));
            float _e97 = uvb.x;
            float _e100 = random(vec2(t, 6.0));
            uvb.x = (_e97 + ((_e100 * 0.1) - 0.05));
        }
    }
    vec2 _e106 = uvr;
    vec4 _e107 = readTex(_e106);
    vec2 _e108 = uvg;
    vec4 _e109 = readTex(_e108);
    vec2 _e110 = uvb;
    vec4 _e111 = readTex(_e110);
    _fs2p_location0 = vec4(_e107.x, _e109.y, _e111.z, step(0.1, ((_e107.w + _e109.w) + _e111.w)));
    return;
}

`,
};
