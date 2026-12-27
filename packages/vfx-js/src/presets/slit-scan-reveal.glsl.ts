// Generated from slit-scan-reveal.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "99325a896cadac70";

export const glsl = {
    slitScanReveal: `#version 300 es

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
    float enterProgress;
    float leaveProgress;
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

vec4 sampleSrc(vec2 uv_1) {
    vec4 _e9 = vfxTextureLod(src, vec2(vec2(uv_1.x, (1.0 - uv_1.y))), 0.0);
    return _e9;
}

vec4 readTex(vec2 uv_2) {
    bool local = false;
    bool local_1 = false;
    if (!(any(lessThan(uv_2, vec2(0.0))))) {
        local = any(greaterThan(uv_2, vec2(1.0)));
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
    vec4 _e25 = sampleSrc(uv_2);
    return _e25;
}

float floorMod(float x, float y) {
    return (x - (y * floor((x / y))));
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uv = vec2(0.0);
    vec2 _e1 = uvAt(position);
    uv = _e1;
    float _e5 = _group_0_binding_0_fs.enterProgress;
    if ((_e5 == 0.0)) {
        discard;
    }
    float _e10 = _group_0_binding_0_fs.leaveProgress;
    if ((0.0 < _e10)) {
        float _e15 = _group_0_binding_0_fs.leaveProgress;
        float t = (1.0 - _e15);
        float _e20 = uv.y;
        float _e22 = uv.y;
        uv.y = ((_e22 < t) ? _e20 : t);
    } else {
        float _e27 = _group_0_binding_0_fs.enterProgress;
        if ((_e27 < 1.0)) {
            float _e32 = _group_0_binding_0_fs.enterProgress;
            float t_1 = (1.0 - _e32);
            float _e37 = uv.y;
            float _e39 = uv.y;
            uv.y = ((_e39 < t_1) ? t_1 : _e37);
        }
    }
    vec2 _e42 = uv;
    vec4 _e43 = readTex(_e42);
    _fs2p_location0 = _e43;
    return;
}

`,
};
