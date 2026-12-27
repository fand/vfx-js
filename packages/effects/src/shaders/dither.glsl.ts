// Generated from dither.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "d13f62f4cd645d08";

export const glsl = {
    dither: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec4 monoColor;
    vec2 resolution;
    int style;
    float size;
    float levels;
    float brightness;
    float contrast;
    float mono;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

float bayer2_(vec2 p) {
    vec2 a_3 = floor(p);
    return fract(((a_3.x / 2.0) + ((a_3.y * a_3.y) * 0.75)));
}

float bayer4_(vec2 a) {
    float _e3 = bayer2_((0.5 * a));
    float _e6 = bayer2_(a);
    return ((_e3 * 0.25) + _e6);
}

float bayer8_(vec2 a_1) {
    float _e3 = bayer4_((0.5 * a_1));
    float _e6 = bayer2_(a_1);
    return ((_e3 * 0.25) + _e6);
}

float bayer16_(vec2 a_2) {
    float _e3 = bayer8_((0.5 * a_2));
    float _e6 = bayer2_(a_2);
    return ((_e3 * 0.25) + _e6);
}

float hash12_(vec2 p_1) {
    vec3 p3_ = vec3(0.0);
    p3_ = fract((vec3(p_1.xyx) * 0.1031));
    vec3 _e7 = p3_;
    vec3 _e8 = p3_;
    vec3 _e9 = p3_;
    p3_ = (_e7 + vec3(dot(_e8, (_e9.yzx + vec3(33.33)))));
    float _e18 = p3_.x;
    float _e20 = p3_.y;
    float _e23 = p3_.z;
    return fract(((_e18 + _e20) * _e23));
}

float threshold(vec2 cell) {
    int _e3 = _group_0_binding_0_fs.style;
    switch(_e3) {
        case 0: {
            float _e4 = bayer2_(cell);
            return _e4;
        }
        case 1: {
            float _e5 = bayer4_(cell);
            return _e5;
        }
        case 2: {
            float _e6 = bayer8_(cell);
            return _e6;
        }
        case 3: {
            float _e7 = bayer16_(cell);
            return _e7;
        }
        case 4: {
            float _e8 = hash12_(cell);
            return _e8;
        }
        default: {
            return 0.5;
        }
    }
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uvContent = _vs2fs_location1;
    vec3 c = vec3(0.0);
    float _e4 = _group_0_binding_0_fs.size;
    float cellSize = max(1.0, _e4);
    vec2 fragUp = vec2(position.x, -(position.y));
    vec2 uvUp = vec2(uvContent.x, (1.0 - uvContent.y));
    vec2 _e18 = _group_0_binding_0_fs.resolution;
    vec2 originPx = floor(((fragUp - (uvUp * _e18)) + vec2(0.5)));
    vec2 _e28 = _group_0_binding_0_fs.resolution;
    vec2 centerPx = ((fragUp - originPx) - (0.5 * _e28));
    vec2 cell_1 = floor((centerPx / vec2(cellSize)));
    vec2 _e41 = _group_0_binding_0_fs.resolution;
    vec2 cellUp = ((((cell_1 + vec2(0.5)) * cellSize) / _e41) + vec2(0.5));
    vec2 cellUv = vec2(cellUp.x, (1.0 - cellUp.y));
    vec4 _e55 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e59 = _group_0_binding_0_fs.srcRectUv;
    vec4 tex = vfxTexture(src, vec2((_e55.xy + (cellUv * _e59.zw))));
    c = ((tex.w > 0.0) ? (tex.xyz / vec3(tex.w)) : vec3(0.0));
    vec3 _e75 = c;
    float _e81 = _group_0_binding_0_fs.contrast;
    c = (((_e75 - vec3(0.5)) * _e81) + vec3(0.5));
    vec3 _e86 = c;
    float _e89 = _group_0_binding_0_fs.brightness;
    c = (_e86 * _e89);
    float _e91 = threshold(cell_1);
    float _e94 = _group_0_binding_0_fs.levels;
    float steps = max(1.0, (_e94 - 1.0));
    float _e101 = _group_0_binding_0_fs.mono;
    if ((_e101 > 0.5)) {
        vec3 _e104 = c;
        float l = dot(_e104, vec3(0.299, 0.587, 0.114));
        float q = clamp((floor(((l * steps) + _e91)) / steps), 0.0, 1.0);
        float _e121 = _group_0_binding_0_fs.monoColor.w;
        float a_4 = (tex.w * _e121);
        vec4 _e125 = _group_0_binding_0_fs.monoColor;
        _fs2p_location0 = vec4(((_e125.xyz * q) * a_4), a_4);
        return;
    }
    vec3 _e130 = c;
    vec3 q_1 = clamp((floor(((_e130 * steps) + vec3(_e91))) / vec3(steps)), vec3(0.0), vec3(1.0));
    _fs2p_location0 = vec4((q_1 * tex.w), tex.w);
    return;
}

`,
};
