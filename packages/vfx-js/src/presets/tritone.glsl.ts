// Generated from tritone.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "5f5acf88b408534a";

export const glsl = {
    tritone: `#version 300 es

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
    vec4 color1_;
    vec4 color2_;
    vec4 color3_;
    float speed;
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

void main() {
    vec4 position = vfxFragCoord();
    vec4 out_ = vec4(0.0);
    vec2 _e1 = uvAt(position);
    vec4 _e2 = readTex(_e1);
    float gray = dot(_e2.xyz, vec3(0.2, 0.7, 0.08));
    float _e13 = _group_0_binding_0_fs.time;
    float _e16 = _group_0_binding_0_fs.speed;
    float _e20 = floorMod(((gray * 3.0) + (_e13 * _e16)), 3.0);
    if ((_e20 < 1.0)) {
        vec4 _e26 = _group_0_binding_0_fs.color1_;
        vec4 _e29 = _group_0_binding_0_fs.color2_;
        out_ = mix(_e26, _e29, fract(_e20));
    } else {
        if ((_e20 < 2.0)) {
            vec4 _e36 = _group_0_binding_0_fs.color2_;
            vec4 _e39 = _group_0_binding_0_fs.color3_;
            out_ = mix(_e36, _e39, fract(_e20));
        } else {
            vec4 _e44 = _group_0_binding_0_fs.color3_;
            vec4 _e47 = _group_0_binding_0_fs.color1_;
            out_ = mix(_e44, _e47, fract(_e20));
        }
    }
    vec4 _e50 = out_;
    _fs2p_location0 = (_e50 * _e2.w);
    return;
}

`,
};
