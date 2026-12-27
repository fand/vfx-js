// Generated from gradient-map.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "b840ff6903a3c012";

export const glsl = {
    gradientMap: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec4 colors[8];
    int colorCount;
    float scatter;
    float offset;
    int repeatType;
    float frequency;
    int mixSpace;
    float time;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

float hash12_(vec2 p) {
    vec3 p3_ = vec3(0.0);
    p3_ = fract((vec3(p.xyx) * 0.1031));
    vec3 _e7 = p3_;
    vec3 _e8 = p3_;
    vec3 _e9 = p3_;
    p3_ = (_e7 + vec3(dot(_e8, (_e9.yzx + vec3(33.33)))));
    float _e18 = p3_.x;
    float _e20 = p3_.y;
    float _e23 = p3_.z;
    return fract(((_e18 + _e20) * _e23));
}

vec3 srgb2lin(vec3 c) {
    return pow(max(c, vec3(0.0)), vec3(2.2));
}

vec3 lin2srgb(vec3 c_1) {
    return pow(max(c_1, vec3(0.0)), vec3(0.45454547));
}

vec3 lin2oklab(vec3 c_2) {
    float l_1 = (((0.41222146 * c_2.x) + (0.53633255 * c_2.y)) + (0.051445995 * c_2.z));
    float m = (((0.2119035 * c_2.x) + (0.6806995 * c_2.y)) + (0.10739696 * c_2.z));
    float s = (((0.08830246 * c_2.x) + (0.28171885 * c_2.y)) + (0.6299787 * c_2.z));
    vec3 lms_1 = pow(max(vec3(l_1, m, s), vec3(0.0)), vec3(0.33333334));
    return vec3((((0.21045426 * lms_1.x) + (0.7936178 * lms_1.y)) - (0.004072047 * lms_1.z)), (((1.9779985 * lms_1.x) - (2.4285922 * lms_1.y)) + (0.4505937 * lms_1.z)), (((0.025904037 * lms_1.x) + (0.78277177 * lms_1.y)) - (0.80867577 * lms_1.z)));
}

vec3 oklab2lin(vec3 lab) {
    vec3 lms = vec3(0.0);
    float l_2 = ((lab.x + (0.39633778 * lab.y)) + (0.21580376 * lab.z));
    float m_1 = ((lab.x - (0.105561346 * lab.y)) - (0.06385417 * lab.z));
    float s_1 = ((lab.x - (0.08948418 * lab.y)) - (1.2914855 * lab.z));
    lms = vec3(l_2, m_1, s_1);
    vec3 _e30 = lms;
    vec3 _e31 = lms;
    vec3 _e33 = lms;
    lms = ((_e30 * _e31) * _e33);
    float _e36 = lms.x;
    float _e40 = lms.y;
    float _e45 = lms.z;
    float _e50 = lms.x;
    float _e54 = lms.y;
    float _e59 = lms.z;
    float _e64 = lms.x;
    float _e68 = lms.y;
    float _e73 = lms.z;
    return vec3((((4.0767417 * _e36) - (3.3077116 * _e40)) + (0.23096994 * _e45)), (((-1.268438 * _e50) + (2.6097574 * _e54)) - (0.34131938 * _e59)), (((-0.0041960864 * _e64) - (0.7034186 * _e68)) + (1.7076147 * _e73)));
}

vec3 mixColor(vec3 a, vec3 b, float t) {
    int _e5 = _group_0_binding_0_fs.mixSpace;
    if ((_e5 == 1)) {
        vec3 _e8 = srgb2lin(a);
        vec3 _e9 = srgb2lin(b);
        vec3 _e11 = lin2srgb(mix(_e8, _e9, t));
        return _e11;
    } else {
        int _e14 = _group_0_binding_0_fs.mixSpace;
        if ((_e14 == 2)) {
            vec3 _e17 = srgb2lin(a);
            vec3 _e18 = lin2oklab(_e17);
            vec3 _e19 = srgb2lin(b);
            vec3 _e20 = lin2oklab(_e19);
            vec3 _e22 = oklab2lin(mix(_e18, _e20, t));
            vec3 _e23 = lin2srgb(_e22);
            return _e23;
        }
    }
    return mix(a, b, t);
}

float applyRepeat(float t_1) {
    int _e3 = _group_0_binding_0_fs.repeatType;
    if ((_e3 == 1)) {
        return fract(t_1);
    }
    int _e9 = _group_0_binding_0_fs.repeatType;
    if ((_e9 == 2)) {
        return (1.0 - abs((1.0 - (fract((t_1 * 0.5)) * 2.0))));
    }
    return clamp(t_1, 0.0, 1.0);
}

vec3 sampleGradient(float t_2) {
    int _e3 = _group_0_binding_0_fs.colorCount;
    float f = (t_2 * float((_e3 - 1)));
    int _e12 = _group_0_binding_0_fs.colorCount;
    int i = min(max(int(floor(f)), 0), (_e12 - 2));
    float frac = clamp((f - float(i)), 0.0, 1.0);
    vec4 _e25 = _group_0_binding_0_fs.colors[i];
    vec4 _e32 = _group_0_binding_0_fs.colors[(i + 1)];
    vec3 _e34 = mixColor(_e25.xyz, _e32.xyz, frac);
    return clamp(_e34, vec3(0.0), vec3(1.0));
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uvContent = _vs2fs_location1;
    float l = 0.0;
    vec4 _e6 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e10 = _group_0_binding_0_fs.srcRectUv;
    vec4 tex = vfxTexture(src, vec2((_e6.xy + (uvContent * _e10.zw))));
    vec3 rgb = ((tex.w > 0.0) ? (tex.xyz / vec3(tex.w)) : vec3(0.0));
    l = dot(rgb, vec3(0.299, 0.587, 0.114));
    float _e31 = l;
    float _e34 = _group_0_binding_0_fs.scatter;
    float _e36 = hash12_(position.xy);
    l = (_e31 + (_e34 * (_e36 - 0.5)));
    float _e41 = l;
    float _e44 = _group_0_binding_0_fs.offset;
    float _e48 = _group_0_binding_0_fs.time;
    float _e52 = _group_0_binding_0_fs.frequency;
    float _e54 = applyRepeat((((_e41 + _e44) + _e48) * _e52));
    vec3 _e55 = sampleGradient(_e54);
    _fs2p_location0 = vec4((_e55 * tex.w), tex.w);
    return;
}

`,
};
