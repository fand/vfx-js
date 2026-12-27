// Generated from bloom.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "4fc0a37e4617f7a8";

export const glsl = {
    threshold: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    float threshold;
    float softness;
    float edgeFade;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

float bloomKnee(float br, float threshold, float knee) {
    float rq = 0.0;
    rq = clamp(((br - threshold) + knee), 0.0, (2.0 * knee));
    float _e10 = rq;
    float _e11 = rq;
    rq = ((_e10 * _e11) / ((4.0 * knee) + 0.0001));
    float _e18 = rq;
    return (max(_e18, (br - threshold)) / max(br, 0.0001));
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 uvSrc = _vs2fs_location2;
    vec2 insideSrc = (step(vec2(0.0), uvSrc) * step(uvSrc, vec2(1.0)));
    float srcMask = (insideSrc.x * insideSrc.y);
    vec4 _e19 = vfxTexture(src, vec2(clamp(uvSrc, vec2(0.0), vec2(1.0))));
    vec3 srgb = (_e19.xyz * srcMask);
    vec3 lin = pow(srgb, vec3(2.2));
    float br_1 = max(max(lin.x, lin.y), lin.z);
    float _e32 = _group_0_binding_0_fs.threshold;
    float _e35 = _group_0_binding_0_fs.threshold;
    float _e38 = _group_0_binding_0_fs.softness;
    float _e40 = bloomKnee(br_1, _e32, (_e35 * _e38));
    vec2 outside = max(vec2(0.0), max(-(uvContent), (uvContent - vec2(1.0))));
    float outDist = max(outside.x, outside.y);
    float _e54 = _group_0_binding_0_fs.edgeFade;
    float mask = (1.0 - smoothstep(0.0, _e54, outDist));
    float f = (_e40 * mask);
    _fs2p_location0 = vec4((lin * f), f);
    return;
}

`,
    downsample: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 texelSize;
    int karis;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

float luma(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec2 t = _group_0_binding_0_fs.texelSize;
    vec4 a = vfxTexture(src, vec2((uv + vec2((-2.0 * t.x), (-2.0 * t.y)))));
    vec4 b = vfxTexture(src, vec2((uv + vec2(0.0, (-2.0 * t.y)))));
    vec4 c_1 = vfxTexture(src, vec2((uv + vec2((2.0 * t.x), (-2.0 * t.y)))));
    vec4 d = vfxTexture(src, vec2((uv + vec2((-2.0 * t.x), 0.0))));
    vec4 e = vfxTexture(src, vec2(uv));
    vec4 f = vfxTexture(src, vec2((uv + vec2((2.0 * t.x), 0.0))));
    vec4 g = vfxTexture(src, vec2((uv + vec2((-2.0 * t.x), (2.0 * t.y)))));
    vec4 h = vfxTexture(src, vec2((uv + vec2(0.0, (2.0 * t.y)))));
    vec4 i = vfxTexture(src, vec2((uv + vec2((2.0 * t.x), (2.0 * t.y)))));
    vec4 j = vfxTexture(src, vec2((uv + vec2((-1.0 * t.x), (-1.0 * t.y)))));
    vec4 k = vfxTexture(src, vec2((uv + vec2((1.0 * t.x), (-1.0 * t.y)))));
    vec4 l = vfxTexture(src, vec2((uv + vec2((-1.0 * t.x), (1.0 * t.y)))));
    vec4 m = vfxTexture(src, vec2((uv + vec2((1.0 * t.x), (1.0 * t.y)))));
    vec4 box1_ = ((((a + b) + d) + e) * 0.25);
    vec4 box2_ = ((((b + c_1) + e) + f) * 0.25);
    vec4 box3_ = ((((d + e) + g) + h) * 0.25);
    vec4 box4_ = ((((e + f) + h) + i) * 0.25);
    vec4 box5_ = ((((j + k) + l) + m) * 0.25);
    int _e158 = _group_0_binding_0_fs.karis;
    if ((_e158 == 1)) {
        float _e162 = luma(box1_.xyz);
        float w1_ = (1.0 / (1.0 + _e162));
        float _e168 = luma(box2_.xyz);
        float w2_ = (1.0 / (1.0 + _e168));
        float _e174 = luma(box3_.xyz);
        float w3_ = (1.0 / (1.0 + _e174));
        float _e180 = luma(box4_.xyz);
        float w4_ = (1.0 / (1.0 + _e180));
        float _e186 = luma(box5_.xyz);
        float w5_ = (1.0 / (1.0 + _e186));
        _fs2p_location0 = ((((((box1_ * w1_) + (box2_ * w2_)) + (box3_ * w3_)) + (box4_ * w4_)) + (box5_ * w5_)) / vec4(((((w1_ + w2_) + w3_) + w4_) + w5_)));
        return;
    }
    _fs2p_location0 = (((((box1_ * 0.125) + (box2_ * 0.125)) + (box3_ * 0.125)) + (box4_ * 0.125)) + (box5_ * 0.5));
    return;
}

`,
    upsample: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 texelSize;
    float weightLarge;
    float weightSmall;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D srcSmall;

uniform highp sampler2D srcLarge;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec4 small(vec2 uv_1) {
    vec4 _e3 = vfxTexture(srcSmall, vec2(uv_1));
    return _e3;
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 sum = vec4(0.0);
    vec2 t = _group_0_binding_0_fs.texelSize;
    vec4 _e7 = sum;
    vec4 _e14 = small((uv + vec2(-(t.x), -(t.y))));
    sum = (_e7 + (_e14 * 1.0));
    vec4 _e18 = sum;
    vec4 _e24 = small((uv + vec2(0.0, -(t.y))));
    sum = (_e18 + (_e24 * 2.0));
    vec4 _e28 = sum;
    vec4 _e34 = small((uv + vec2(t.x, -(t.y))));
    sum = (_e28 + (_e34 * 1.0));
    vec4 _e38 = sum;
    vec4 _e44 = small((uv + vec2(-(t.x), 0.0)));
    sum = (_e38 + (_e44 * 2.0));
    vec4 _e48 = sum;
    vec4 _e49 = small(uv);
    sum = (_e48 + (_e49 * 4.0));
    vec4 _e53 = sum;
    vec4 _e58 = small((uv + vec2(t.x, 0.0)));
    sum = (_e53 + (_e58 * 2.0));
    vec4 _e62 = sum;
    vec4 _e68 = small((uv + vec2(-(t.x), t.y)));
    sum = (_e62 + (_e68 * 1.0));
    vec4 _e72 = sum;
    vec4 _e77 = small((uv + vec2(0.0, t.y)));
    sum = (_e72 + (_e77 * 2.0));
    vec4 _e81 = sum;
    vec4 _e86 = small((uv + vec2(t.x, t.y)));
    sum = (_e81 + (_e86 * 1.0));
    vec4 _e90 = sum;
    sum = (_e90 * 0.0625);
    vec4 _e95 = vfxTexture(srcLarge, vec2(uv));
    float _e98 = _group_0_binding_0_fs.weightLarge;
    vec4 _e100 = sum;
    float _e103 = _group_0_binding_0_fs.weightSmall;
    _fs2p_location0 = ((_e95 * _e98) + (_e100 * _e103));
    return;
}

`,
    composite: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 texelSize;
    float intensity;
    float dither;
    float edgeFade;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

uniform highp sampler2D bloom;

smooth in vec2 _vs2fs_location0;
smooth in vec2 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

float ign(vec2 p) {
    return fract((52.982918 * fract(dot(p, vec2(0.06711056, 0.00583715)))));
}

vec4 bloomAt(vec2 uv_1) {
    vec4 _e3 = vfxTexture(bloom, vec2(uv_1));
    return _e3;
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uv = _vs2fs_location0;
    vec2 uvContent = _vs2fs_location1;
    vec2 uvSrc = _vs2fs_location2;
    vec4 b = vec4(0.0);
    vec4 baseColor = vec4(0.0);
    vec3 rgb = vec3(0.0);
    vec2 _e6 = _group_0_binding_0_fs.texelSize;
    vec2 t = (_e6 * 1.2);
    vec4 _e12 = b;
    vec4 _e19 = bloomAt((uv + vec2(-(t.x), -(t.y))));
    b = (_e12 + (_e19 * 25.0));
    vec4 _e23 = b;
    vec4 _e29 = bloomAt((uv + vec2(0.0, -(t.y))));
    b = (_e23 + (_e29 * 30.0));
    vec4 _e33 = b;
    vec4 _e39 = bloomAt((uv + vec2(t.x, -(t.y))));
    b = (_e33 + (_e39 * 25.0));
    vec4 _e43 = b;
    vec4 _e49 = bloomAt((uv + vec2(-(t.x), 0.0)));
    b = (_e43 + (_e49 * 30.0));
    vec4 _e53 = b;
    vec4 _e54 = bloomAt(uv);
    b = (_e53 + (_e54 * 36.0));
    vec4 _e58 = b;
    vec4 _e63 = bloomAt((uv + vec2(t.x, 0.0)));
    b = (_e58 + (_e63 * 30.0));
    vec4 _e67 = b;
    vec4 _e73 = bloomAt((uv + vec2(-(t.x), t.y)));
    b = (_e67 + (_e73 * 25.0));
    vec4 _e77 = b;
    vec4 _e82 = bloomAt((uv + vec2(0.0, t.y)));
    b = (_e77 + (_e82 * 30.0));
    vec4 _e86 = b;
    vec4 _e91 = bloomAt((uv + vec2(t.x, t.y)));
    b = (_e86 + (_e91 * 25.0));
    vec4 _e95 = b;
    b = (_e95 * 0.00390625);
    vec2 insideSrc = (step(vec2(0.0), uvSrc) * step(uvSrc, vec2(1.0)));
    float srcMask = (insideSrc.x * insideSrc.y);
    vec4 _e115 = vfxTexture(src, vec2(clamp(uvSrc, vec2(0.0), vec2(1.0))));
    baseColor = (_e115 * srcMask);
    vec4 _e120 = baseColor;
    float _e123 = baseColor.w;
    float _e127 = baseColor.w;
    float _e132 = baseColor.w;
    baseColor = vec4(((_e127 > 0.0) ? (_e120.xyz / vec3(_e123)) : vec3(0.0)), _e132);
    vec2 outside = max(vec2(0.0), max(-(uvContent), (uvContent - vec2(1.0))));
    float outDist = max(outside.x, outside.y);
    float _e146 = baseColor.w;
    float _e149 = _group_0_binding_0_fs.edgeFade;
    baseColor.w = (_e146 * (1.0 - smoothstep(0.0, _e149, outDist)));
    vec4 _e155 = baseColor;
    vec3 baseLin = pow(_e155.xyz, vec3(2.2));
    vec4 _e160 = b;
    float _e167 = _group_0_binding_0_fs.intensity;
    vec3 lin = (baseLin + (max(_e160.xyz, vec3(0.0)) * _e167));
    rgb = pow(max(lin, vec3(0.0)), vec3(0.45454547));
    vec2 p_1 = position.xy;
    float _e178 = ign(p_1);
    float _e182 = ign((p_1 + vec2(17.0)));
    float _e186 = ign((p_1 + vec2(41.0)));
    vec3 n1_ = vec3(_e178, _e182, _e186);
    float _e191 = ign((p_1 + vec2(113.0)));
    float _e195 = ign((p_1 + vec2(131.0)));
    float _e199 = ign((p_1 + vec2(149.0)));
    vec3 n2_ = vec3(_e191, _e195, _e199);
    vec3 _e201 = rgb;
    float _e208 = _group_0_binding_0_fs.dither;
    rgb = (_e201 + ((((n1_ + n2_) - vec3(1.0)) * _e208) / vec3(255.0)));
    float _e215 = baseColor.w;
    float _e217 = b.w;
    float _e220 = _group_0_binding_0_fs.intensity;
    float a = clamp(max(_e215, (_e217 * _e220)), 0.0, 1.0);
    vec3 _e226 = rgb;
    _fs2p_location0 = vec4((_e226 * a), a);
    return;
}

`,
};
