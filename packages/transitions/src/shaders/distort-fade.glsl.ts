// Generated from distort-fade.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "0446b903be5b2aaa";

export const glsl = {
    distortFade: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    float t;
    float reverse;
    vec2 resolution;
    float time;
    vec4 srcRectUv;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D fromTexture;

uniform highp sampler2D src;

vec4 fragCoord = vec4(0.0);

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

bool inRange(vec2 p) {
    bool local = false;
    if (all(greaterThanEqual(p, vec2(0.0)))) {
        local = all(lessThanEqual(p, vec2(1.0)));
    } else {
        local = false;
    }
    bool _e12 = local;
    return _e12;
}

vec4 sampleFrom(vec2 p_1) {
    vec4 _e4 = vfxTextureLod(fromTexture, vec2(p_1), 0.0);
    return _e4;
}

vec4 sampleTo(vec2 p_2) {
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e9 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = vfxTextureLod(src, vec2((_e5.xy + (p_2 * _e9.zw))), 0.0);
    return _e14;
}

vec4 readFrom(vec2 p_3) {
    bool _e1 = inRange(p_3);
    if (!(_e1)) {
        return vec4(0.0);
    }
    float _e7 = _group_0_binding_0_fs.reverse;
    if ((_e7 > 0.5)) {
        vec4 _e10 = sampleTo(p_3);
        return _e10;
    }
    vec4 _e11 = sampleFrom(p_3);
    return _e11;
}

vec4 readTo(vec2 p_4) {
    bool _e1 = inRange(p_4);
    if (!(_e1)) {
        return vec4(0.0);
    }
    float _e7 = _group_0_binding_0_fs.reverse;
    if ((_e7 > 0.5)) {
        vec4 _e10 = sampleFrom(p_4);
        return _e10;
    }
    vec4 _e11 = sampleTo(p_4);
    return _e11;
}

vec2 flipY(vec2 p_5) {
    return vec2(p_5.x, (1.0 - p_5.y));
}

vec4 fromYUp(vec2 p_6) {
    vec2 _e1 = flipY(p_6);
    vec4 _e2 = readFrom(_e1);
    return _e2;
}

vec4 toYUp(vec2 p_7) {
    vec2 _e1 = flipY(p_7);
    vec4 _e2 = readTo(_e1);
    return _e2;
}

vec2 mod289v2_(vec2 x) {
    return (x - (289.0 * floor((x / vec2(289.0)))));
}

vec3 mod289v3_(vec3 x_1) {
    return (x_1 - (289.0 * floor((x_1 / vec3(289.0)))));
}

vec3 permute(vec3 x_2) {
    vec3 _e7 = mod289v3_((((x_2 * 34.0) + vec3(1.0)) * x_2));
    return _e7;
}

float snoise(vec2 v) {
    vec2 i = vec2(0.0);
    vec4 x12_ = vec4(0.0);
    vec3 m = vec3(0.0);
    i = floor((v + vec2(dot(v, vec2(0.36602542, 0.36602542)))));
    vec2 _e11 = i;
    vec2 _e13 = i;
    vec2 x0_ = ((v - _e11) + vec2(dot(_e13, vec2(0.21132487, 0.21132487))));
    vec2 i1_ = ((x0_.x > x0_.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
    x12_ = (x0_.xyxy + vec4(0.21132487, 0.21132487, -0.57735026, -0.57735026));
    vec4 _e32 = x12_;
    vec4 _e35 = x12_;
    x12_ = vec4((_e32.xy - i1_), _e35.zw);
    vec2 _e38 = i;
    vec2 _e39 = mod289v2_(_e38);
    i = _e39;
    float _e41 = i.y;
    vec3 _e48 = permute((vec3(_e41) + vec3(0.0, i1_.y, 1.0)));
    float _e50 = i.x;
    vec3 _e58 = permute(((_e48 + vec3(_e50)) + vec3(0.0, i1_.x, 1.0)));
    vec4 _e60 = x12_;
    vec4 _e62 = x12_;
    vec4 _e65 = x12_;
    vec4 _e67 = x12_;
    m = max((vec3(0.5) - vec3(dot(x0_, x0_), dot(_e60.xy, _e62.xy), dot(_e65.zw, _e67.zw))), vec3(0.0));
    vec3 _e78 = m;
    vec3 _e79 = m;
    m = (_e78 * _e79);
    vec3 _e81 = m;
    vec3 _e82 = m;
    m = (_e81 * _e82);
    vec3 x_3 = ((2.0 * fract((_e58 * vec3(0.024390243, 0.024390243, 0.024390243)))) - vec3(1.0));
    vec3 h = (abs(x_3) - vec3(0.5));
    vec3 ox = floor((x_3 + vec3(0.5)));
    vec3 a0_ = (x_3 - ox);
    vec3 _e101 = m;
    m = (_e101 * (vec3(1.7928429) - (0.85373473 * ((a0_ * a0_) + (h * h)))));
    vec4 _e119 = x12_;
    vec4 _e123 = x12_;
    vec3 g = vec3(((a0_.x * x0_.x) + (h.x * x0_.y)), ((a0_.yz * _e119.xz) + (h.yz * _e123.yw)));
    vec3 _e128 = m;
    return (130.0 * dot(_e128, g));
}

float fbm(vec2 p_8) {
    float _e1 = snoise(p_8);
    float _e9 = snoise(((p_8 * 2.3) + vec2(17.0)));
    return ((_e1 * 0.7) + (_e9 * 0.3));
}

vec2 mirror(vec2 p_9) {
    return (vec2(1.0) - abs((vec2(1.0) - (p_9 - (2.0 * floor((p_9 / vec2(2.0))))))));
}

vec4 transitionYUp(vec2 uv, float t) {
    vec2 p_10 = vec2(0.0);
    bool _e2 = inRange(uv);
    if (!(_e2)) {
        return vec4(0.0);
    }
    float amount = sin((t * 3.141593));
    vec2 _e11 = _group_0_binding_0_fs.resolution;
    float _e16 = _group_0_binding_0_fs.resolution.x;
    float _e20 = _group_0_binding_0_fs.resolution.y;
    p_10 = (((uv * _e11) / vec2(min(_e16, _e20))) * 1.0);
    vec2 _e27 = p_10;
    p_10 = (_e27 + vec2((t * 1.5)));
    vec2 _e32 = p_10;
    float _e33 = fbm(_e32);
    vec2 _e34 = p_10;
    float _e39 = fbm((_e34 + vec2(31.7, 11.3)));
    vec2 offset = ((vec2(_e33, _e39) * 0.15) * amount);
    vec2 _e45 = mirror((uv + offset));
    vec4 _e46 = fromYUp(_e45);
    vec4 _e47 = toYUp(_e45);
    return mix(_e46, _e47, smoothstep(0.3, 0.7, t));
}

vec4 transition(vec2 uv_1, float t_1) {
    vec2 _e2 = flipY(uv_1);
    vec4 _e3 = transitionYUp(_e2, t_1);
    return _e3;
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uvContent = _vs2fs_location1;
    fragCoord = position;
    float _e5 = _group_0_binding_0_fs.t;
    float _e8 = _group_0_binding_0_fs.t;
    float _e13 = _group_0_binding_0_fs.reverse;
    vec4 _e17 = transition(uvContent, ((_e13 > 0.5) ? (1.0 - _e8) : _e5));
    _fs2p_location0 = _e17;
    return;
}

`,
};
