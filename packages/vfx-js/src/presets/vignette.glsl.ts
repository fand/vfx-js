// Generated from vignette.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "27d726ddf2180467";

export const glsl = {
    vignette: `#version 300 es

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
    float intensity;
    float radius;
    float power;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

vec2 fragCoordAt(vec4 position_1) {
    vec2 _e4 = _group_0_binding_0_fs.offset;
    vec2 p_1 = (position_1.xy - _e4);
    float _e9 = _group_0_binding_0_fs.vfxOffsetHeight;
    return vec2(p_1.x, (_e9 - p_1.y));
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

void main() {
    vec4 position = vfxFragCoord();
    vec2 p = vec2(0.0);
    vec2 _e1 = uvAt(position);
    vec4 _e2 = readTex(_e1);
    p = ((_e1 * 2.0) - vec2(1.0));
    float _e10 = p.x;
    float _e14 = _group_0_binding_0_fs.resolution.x;
    float _e18 = _group_0_binding_0_fs.resolution.y;
    p.x = (_e10 * (_e14 / _e18));
    vec2 _e21 = p;
    float _e25 = _group_0_binding_0_fs.radius;
    float l = max((length(_e21) - _e25), 0.0);
    float _e31 = _group_0_binding_0_fs.power;
    float _e35 = _group_0_binding_0_fs.intensity;
    _fs2p_location0 = (_e2 * (1.0 - (pow(l, _e31) * _e35)));
    return;
}

`,
};
