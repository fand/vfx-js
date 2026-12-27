// Generated from pattern-refraction.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "17ff8bfb63973c17";

export const glsl = {
    patternRefraction: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec4 srcRectUv;
    vec2 center;
    int pattern;
    int edgeWrap;
    float strength;
    float smoothness;
    float frost;
    float dispersion;
    float stripWidth;
    float angle;
    float aspect;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

mat2x2 rot2d(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2x2(vec2(c, -(s)), vec2(s, c));
}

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

float valueNoise(vec2 p_1) {
    vec2 i = floor(p_1);
    vec2 f = fract(p_1);
    vec2 w = ((f * f) * (vec2(3.0) - (2.0 * f)));
    float _e10 = hash12_(i);
    float _e15 = hash12_((i + vec2(1.0, 0.0)));
    float _e22 = hash12_((i + vec2(0.0, 1.0)));
    float _e27 = hash12_((i + vec2(1.0, 1.0)));
    return mix(mix(_e10, _e15, w.x), mix(_e22, _e27, w.x), w.y);
}

vec4 readTexWrap(vec2 uvIn) {
    vec2 uv = vec2(0.0);
    bool inside = true;
    bool local = false;
    uv = uvIn;
    int _e6 = _group_0_binding_0_fs.edgeWrap;
    if ((_e6 == 0)) {
        vec2 _e9 = uv;
        if (all(greaterThanEqual(_e9, vec2(0.0)))) {
            vec2 _e16 = uv;
            local = all(lessThanEqual(_e16, vec2(1.0)));
        } else {
            local = false;
        }
        bool _e22 = local;
        inside = _e22;
    } else {
        int _e25 = _group_0_binding_0_fs.edgeWrap;
        if ((_e25 == 1)) {
            vec2 _e28 = uv;
            uv = clamp(_e28, vec2(0.0), vec2(1.0));
        } else {
            int _e36 = _group_0_binding_0_fs.edgeWrap;
            if ((_e36 == 2)) {
                vec2 _e39 = uv;
                uv = fract(_e39);
            } else {
                vec2 _e41 = uv;
                vec2 _e42 = uv;
                vec2 m = (_e41 - (2.0 * floor((_e42 / vec2(2.0)))));
                uv = mix(m, (vec2(2.0) - m), step(vec2(1.0), m));
            }
        }
    }
    vec4 _e59 = _group_0_binding_0_fs.srcRectUv;
    float _e62 = uv.x;
    float _e64 = uv.y;
    vec4 _e70 = _group_0_binding_0_fs.srcRectUv;
    vec2 st = (_e59.xy + (vec2(_e62, (1.0 - _e64)) * _e70.zw));
    vec4 color = vfxTextureLod(src, vec2(st), 0.0);
    bool _e80 = inside;
    return (_e80 ? color : vec4(0.0));
}

vec2 patternSample(vec2 uv_1, float stGrid, float stDisp) {
    vec2 q = vec2(0.0);
    float taper = 0.0;
    float gx = 0.0;
    float soft = 0.0;
    float _e5 = _group_0_binding_0_fs.angle;
    mat2x2 _e8 = rot2d(-(radians(_e5)));
    vec2 _e11 = _group_0_binding_0_fs.center;
    q = (_e8 * (uv_1 - _e11));
    float _e17 = _group_0_binding_0_fs.stripWidth;
    float count = (1.0 / _e17);
    int _e22 = _group_0_binding_0_fs.pattern;
    if ((_e22 == 2)) {
        float _e26 = q.x;
        float _e29 = _group_0_binding_0_fs.aspect;
        float _e32 = q.y;
        vec2 qa = vec2((_e26 * _e29), _e32);
        vec2 g = (qa * count);
        vec2 cl = (fract(g) - vec2(0.5));
        float r = length(cl);
        float edge = (r * 2.0);
        taper = step(edge, 1.0);
        float _e47 = _group_0_binding_0_fs.smoothness;
        if ((_e47 > 0.0)) {
            float _e52 = _group_0_binding_0_fs.smoothness;
            taper = (1.0 - smoothstep((1.0 - _e52), 1.0, edge));
        }
        float _e59 = taper;
        float mask = ((r < 0.5) ? _e59 : 0.0);
        float _e67 = _group_0_binding_0_fs.aspect;
        vec2 offset = (vec2((cl.x / _e67), cl.y) / vec2(count));
        vec2 _e73 = q;
        q = (_e73 + ((offset * stDisp) * mask));
        float _e79 = _group_0_binding_0_fs.angle;
        mat2x2 _e81 = rot2d(radians(_e79));
        vec2 _e82 = q;
        vec2 _e86 = _group_0_binding_0_fs.center;
        return ((_e81 * _e82) + _e86);
    }
    float _e89 = q.x;
    gx = _e89;
    float _e92 = q.y;
    float _e99 = _group_0_binding_0_fs.stripWidth;
    float bendPhase = (((_e92 + 0.5) * 6.2831855) / (5.0 * _e99));
    int _e105 = _group_0_binding_0_fs.pattern;
    if ((_e105 == 1)) {
        float _e108 = gx;
        float _e115 = _group_0_binding_0_fs.stripWidth;
        gx = (_e108 + (((sin(bendPhase) * stGrid) * 0.5) * _e115));
    }
    float _e118 = gx;
    float n = ((fract((_e118 * count)) * 2.0) - 1.0);
    float sharp = (sign(n) * pow(abs(n), 8.0));
    soft = sin(((n * 6.2831855) * 0.5));
    int _e138 = _group_0_binding_0_fs.pattern;
    if ((_e138 == 1)) {
        float _e141 = soft;
        soft = (_e141 * (n * n));
    }
    float _e144 = soft;
    float _e147 = _group_0_binding_0_fs.smoothness;
    float shape = mix(sharp, _e144, _e147);
    float _e151 = _group_0_binding_0_fs.stripWidth;
    float disp = (((0.3 * _e151) * stDisp) * shape);
    float _e157 = q.x;
    q.x = (_e157 + disp);
    int _e161 = _group_0_binding_0_fs.pattern;
    if ((_e161 == 1)) {
        float _e165 = q.y;
        q.y = (_e165 + (((((disp * cos(bendPhase)) * stGrid) * 0.5) * 6.2831855) / 5.0));
    }
    float _e178 = _group_0_binding_0_fs.angle;
    mat2x2 _e180 = rot2d(radians(_e178));
    vec2 _e181 = q;
    vec2 _e185 = _group_0_binding_0_fs.center;
    return ((_e180 * _e181) + _e185);
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 uvR = vec2(0.0);
    vec2 uvG = vec2(0.0);
    vec2 uvB = vec2(0.0);
    vec2 uv_2 = vec2(uvContent.x, (1.0 - uvContent.y));
    float _e8 = _group_0_binding_0_fs.strength;
    float _e11 = _group_0_binding_0_fs.strength;
    float _e14 = _group_0_binding_0_fs.dispersion;
    vec2 _e18 = patternSample(uv_2, _e8, (_e11 * (1.0 + _e14)));
    uvR = _e18;
    float _e22 = _group_0_binding_0_fs.strength;
    float _e25 = _group_0_binding_0_fs.strength;
    vec2 _e26 = patternSample(uv_2, _e22, _e25);
    uvG = _e26;
    float _e30 = _group_0_binding_0_fs.strength;
    float _e33 = _group_0_binding_0_fs.strength;
    float _e36 = _group_0_binding_0_fs.dispersion;
    vec2 _e40 = patternSample(uv_2, _e30, (_e33 * (1.0 - _e36)));
    uvB = _e40;
    float _e44 = _group_0_binding_0_fs.frost;
    if ((_e44 > 0.0)) {
        float _e49 = valueNoise((uv_2 * 1024.0));
        float _e55 = valueNoise(((uv_2 * 1024.0) + vec2(19.0)));
        float _e62 = _group_0_binding_0_fs.frost;
        vec2 j = (((vec2(_e49, _e55) - vec2(0.5)) * _e62) * 0.05);
        vec2 _e66 = uvR;
        uvR = (_e66 + j);
        vec2 _e68 = uvG;
        uvG = (_e68 + j);
        vec2 _e70 = uvB;
        uvB = (_e70 + j);
    }
    vec2 _e72 = uvG;
    vec4 _e73 = readTexWrap(_e72);
    vec2 _e74 = uvR;
    vec4 _e75 = readTexWrap(_e74);
    vec2 _e78 = uvB;
    vec4 _e79 = readTexWrap(_e78);
    _fs2p_location0 = vec4(_e75.x, _e73.y, _e79.z, _e73.w);
    return;
}

`,
};
