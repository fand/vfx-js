// Generated from glass.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "72b948104b7502ea";
export const glsl = `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec4 sdfRect;
    float halfDepth;
    float rounding;
    int bevelShape;
    float bulge;
    float bulgeWidth;
    float stepScale;
    float relief;
    float reliefScale;
    vec2 sdfSize;
    vec2 shapeHalf;
    mat3x3 viewRot;
    float camDist;
    float focalPx;
    vec2 eye;
    vec2 principalPx;
    vec2 bufferPx;
    float pixelSize;
    float sceneHeight;
    float ior;
    float dispersion;
    int paths;
    int samples;
    int exits;
    float jitter;
    vec3 tint;
    float absorption;
    float reflection;
    float bump;
    float bumpScale;
    float frost;
    int debugView;
    int backdropMode;
    float backdropAspect;
    float backdropVisible;
    float backdropScale;
    float backdropDistance;
    float backdropOffset;
    float paletteShift;
    int paletteSize;
    float backdropSoftness;
    float lightIntensity;
    float lightSoftness;
};
struct Layer {
    vec3 p0_;
    vec3 n0_;
    float f0_;
    vec3 exPos[4];
    vec3 exDir[4];
    float exLen[4];
    float exW[4];
    int exN[4];
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D sdfTex;

uniform highp sampler2D reliefTex;

uniform highp sampler2D paletteTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec3 sd2_(vec2 p) {
    vec4 _e3 = _group_0_binding_0_fs.sdfRect;
    vec4 _e8 = _group_0_binding_0_fs.sdfRect;
    vec2 uv_2 = ((p - _e3.xy) / _e8.zw);
    vec2 cuv = clamp(uv_2, vec2(0.0), vec2(1.0));
    vec4 s_2 = vfxTextureLod(sdfTex, vec2(cuv), 0.0);
    vec4 _e23 = _group_0_binding_0_fs.sdfRect;
    vec2 outside = ((uv_2 - cuv) * _e23.zw);
    float lo = length(outside);
    vec2 g_1 = ((lo > 0.0) ? normalize((outside + (s_2.yz * 0.05))) : s_2.yz);
    float gLen = length(g_1);
    return vec3((s_2.x + lo), ((gLen > 1e-5) ? (g_1 / vec2(gLen)) : vec2(0.0, 1.0)));
}

vec4 extrude(vec3 s_1, vec3 hr, float z) {
    float h = 0.0;
    float k_2 = 0.0;
    bool local_4 = false;
    float b = 0.0;
    vec3 gb = vec3(0.0);
    bool tilted = false;
    bool local_5 = false;
    bool local_6 = false;
    float sz = ((z >= 0.0) ? 1.0 : -1.0);
    float _e10 = _group_0_binding_0_fs.halfDepth;
    h = _e10;
    float _e16 = _group_0_binding_0_fs.bulge;
    if ((_e16 > 0.0)) {
        float _e23 = _group_0_binding_0_fs.bulgeWidth;
        float x_3 = clamp((-(s_1.x) / _e23), 0.0, 1.0);
        float _e28 = h;
        float _e31 = _group_0_binding_0_fs.bulge;
        h = (_e28 + (_e31 * (1.0 - ((1.0 - x_3) * (1.0 - x_3)))));
        float _e43 = _group_0_binding_0_fs.bulge;
        float _e51 = _group_0_binding_0_fs.bulgeWidth;
        if ((x_3 > 0.0)) {
            local_4 = (x_3 < 1.0);
        } else {
            local_4 = false;
        }
        bool _e60 = local_4;
        k_2 = (_e60 ? (((2.0 * _e43) * (1.0 - x_3)) / _e51) : 0.0);
    }
    float _e64 = h;
    b = (abs(z) - _e64);
    float _e68 = k_2;
    gb = vec3((s_1.yz * _e68), sz);
    float _e72 = k_2;
    tilted = (_e72 > 0.0);
    float _e78 = _group_0_binding_0_fs.relief;
    if ((_e78 != 0.0)) {
        float _e81 = h;
        float _e85 = _group_0_binding_0_fs.relief;
        float bf = ((z - _e81) - (_e85 * hr.x));
        float _e90 = h;
        float bb = (-(z) - _e90);
        b = max(bf, bb);
        float _e94 = k_2;
        float _e99 = k_2;
        float _e103 = _group_0_binding_0_fs.relief;
        gb = ((bf >= bb) ? vec3(((s_1.yz * _e99) - (_e103 * hr.yz)), 1.0) : vec3((s_1.yz * _e94), -1.0));
        tilted = true;
    }
    int _e114 = _group_0_binding_0_fs.bevelShape;
    if ((_e114 == 1)) {
        float _e118 = b;
        float _e122 = _group_0_binding_0_fs.rounding;
        float c_1 = (((s_1.x + _e118) + _e122) * 0.7071);
        if ((c_1 > s_1.x)) {
            float _e130 = b;
            local_5 = (c_1 > _e130);
        } else {
            local_5 = false;
        }
        bool _e133 = local_5;
        if (_e133) {
            vec3 _e137 = gb;
            return vec4(c_1, normalize((vec3(s_1.yz, 0.0) + _e137)));
        }
        float _e142 = b;
        if ((s_1.x > _e142)) {
            return vec4(s_1.x, s_1.yz, 0.0);
        }
        float _e148 = b;
        vec3 _e149 = gb;
        vec3 _e150 = gb;
        bool _e152 = tilted;
        return vec4(_e148, (_e152 ? normalize(_e150) : _e149));
    }
    float _e158 = _group_0_binding_0_fs.rounding;
    float _e160 = b;
    float _e163 = _group_0_binding_0_fs.rounding;
    vec2 w_2 = vec2((s_1.x + _e158), (_e160 + _e163));
    if ((w_2.x > 0.0)) {
        local_6 = (w_2.y > 0.0);
    } else {
        local_6 = false;
    }
    bool _e175 = local_6;
    if (_e175) {
        float l = length(w_2);
        vec3 _e182 = gb;
        vec3 g_2 = (vec3((s_1.yz * w_2.x), 0.0) + (_e182 * w_2.y));
        float _e188 = _group_0_binding_0_fs.rounding;
        bool _e193 = tilted;
        return vec4((l - _e188), (_e193 ? normalize(g_2) : (g_2 / vec3(l))));
    }
    if ((w_2.x > w_2.y)) {
        float _e202 = _group_0_binding_0_fs.rounding;
        return vec4((w_2.x - _e202), s_1.yz, 0.0);
    }
    float _e210 = _group_0_binding_0_fs.rounding;
    vec3 _e212 = gb;
    vec3 _e213 = gb;
    bool _e215 = tilted;
    return vec4((w_2.y - _e210), (_e215 ? normalize(_e213) : _e212));
}

vec3 reliefAt(vec2 p_1) {
    vec4 _e5 = _group_0_binding_0_fs.sdfRect;
    vec4 _e10 = _group_0_binding_0_fs.sdfRect;
    vec4 _e14 = vfxTextureLod(reliefTex, vec2(((p_1 - _e5.xy) / _e10.zw)), 0.0);
    return _e14.xyz;
}

vec4 sdf3_(vec3 p_2) {
    vec4 e = vec4(0.0);
    vec3 _e2 = sd2_(p_2.xy);
    float _e5 = _group_0_binding_0_fs.relief;
    if ((_e5 == 0.0)) {
        vec4 _e11 = extrude(_e2, vec3(0.0), p_2.z);
        return _e11;
    }
    vec3 _e13 = reliefAt(p_2.xy);
    vec4 _e15 = extrude(_e2, _e13, p_2.z);
    e = _e15;
    float _e18 = e.x;
    bool out_ = (_e18 > 0.0);
    float _e23 = _group_0_binding_0_fs.relief;
    float hEnv = ((out_ == (_e23 > 0.0)) ? 1.0 : 0.0);
    vec4 _e34 = extrude(_e2, vec3(hEnv, 0.0, 0.0), p_2.z);
    float env = _e34.x;
    float _e38 = e.x;
    float _e41 = _group_0_binding_0_fs.reliefScale;
    float _e45 = e.x;
    float _e48 = _group_0_binding_0_fs.reliefScale;
    e.x = (out_ ? max(env, (_e45 * _e48)) : min(env, (_e38 * _e41)));
    vec4 _e52 = e;
    return _e52;
}

float hash12_(vec2 p_3) {
    vec3 p3_ = vec3(0.0);
    p3_ = fract((vec3(p_3.xyx) * 0.1031));
    vec3 _e7 = p3_;
    vec3 _e8 = p3_;
    vec3 _e9 = p3_;
    p3_ = (_e7 + vec3(dot(_e8, (_e9.yzx + vec3(33.33)))));
    float _e18 = p3_.x;
    float _e20 = p3_.y;
    float _e23 = p3_.z;
    return fract(((_e18 + _e20) * _e23));
}

vec3 mod289v3_(vec3 x) {
    return (x - (floor((x * 0.0034602077)) * 289.0));
}

vec4 mod289v4_(vec4 x_1) {
    return (x_1 - (floor((x_1 * 0.0034602077)) * 289.0));
}

vec4 permute(vec4 x_2) {
    vec4 _e7 = mod289v4_((((x_2 * 34.0) + vec4(1.0)) * x_2));
    return _e7;
}

vec4 taylorInvSqrt(vec4 r) {
    return (vec4(1.7928429) - (0.85373473 * r));
}

float snoise(vec3 v) {
    vec3 i_1 = vec3(0.0);
    vec4 m_1 = vec4(0.0);
    vec2 C = vec2(0.16666667, 0.33333334);
    vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    i_1 = floor((v + vec3(dot(v, C.yyy))));
    vec3 _e15 = i_1;
    vec3 _e17 = i_1;
    vec3 x0_ = ((v - _e15) + vec3(dot(_e17, C.xxx)));
    vec3 g_3 = step(x0_.yzx, x0_.xyz);
    vec3 l_1 = (vec3(1.0) - g_3);
    vec3 i1_ = min(g_3.xyz, l_1.zxy);
    vec3 i2_ = max(g_3.xyz, l_1.zxy);
    vec3 x1_ = ((x0_ - i1_) + C.xxx);
    vec3 x2_ = ((x0_ - i2_) + C.yyy);
    vec3 x3_ = (x0_ - D.yyy);
    vec3 _e42 = i_1;
    vec3 _e43 = mod289v3_(_e42);
    i_1 = _e43;
    float _e45 = i_1.z;
    vec4 _e53 = permute((vec4(_e45) + vec4(0.0, i1_.z, i2_.z, 1.0)));
    float _e55 = i_1.y;
    vec4 _e64 = permute(((_e53 + vec4(_e55)) + vec4(0.0, i1_.y, i2_.y, 1.0)));
    float _e66 = i_1.x;
    vec4 _e75 = permute(((_e64 + vec4(_e66)) + vec4(0.0, i1_.x, i2_.x, 1.0)));
    vec3 ns = ((0.14285715 * D.wyz) - D.xzx);
    vec4 j_1 = (_e75 - (49.0 * floor(((_e75 * ns.z) * ns.z))));
    vec4 x_4 = floor((j_1 * ns.z));
    vec4 y = floor((j_1 - (7.0 * x_4)));
    vec4 x_5 = ((x_4 * ns.x) + ns.yyyy);
    vec4 y_1 = ((y * ns.x) + ns.yyyy);
    vec4 h_1 = ((vec4(1.0) - abs(x_5)) - abs(y_1));
    vec4 b0_ = vec4(x_5.xy, y_1.xy);
    vec4 b1_ = vec4(x_5.zw, y_1.zw);
    vec4 s0_ = ((floor(b0_) * 2.0) + vec4(1.0));
    vec4 s1_ = ((floor(b1_) * 2.0) + vec4(1.0));
    vec4 sh = -(step(h_1, vec4(0.0)));
    vec4 a0_ = (b0_.xzyw + (s0_.xzyw * sh.xxyy));
    vec4 a1_ = (b1_.xzyw + (s1_.xzyw * sh.zzww));
    vec4 _e171 = taylorInvSqrt(vec4(dot(vec3(a0_.xy, h_1.x), vec3(a0_.xy, h_1.x)), dot(vec3(a0_.zw, h_1.y), vec3(a0_.zw, h_1.y)), dot(vec3(a1_.xy, h_1.z), vec3(a1_.xy, h_1.z)), dot(vec3(a1_.zw, h_1.w), vec3(a1_.zw, h_1.w))));
    vec3 p0_3 = (vec3(a0_.xy, h_1.x) * _e171.x);
    vec3 p1_1 = (vec3(a0_.zw, h_1.y) * _e171.y);
    vec3 p2_1 = (vec3(a1_.xy, h_1.z) * _e171.z);
    vec3 p3_2 = (vec3(a1_.zw, h_1.w) * _e171.w);
    m_1 = max((vec4(0.6) - vec4(dot(x0_, x0_), dot(x1_, x1_), dot(x2_, x2_), dot(x3_, x3_))), vec4(0.0));
    vec4 _e204 = m_1;
    vec4 _e205 = m_1;
    m_1 = (_e204 * _e205);
    vec4 _e207 = m_1;
    vec4 _e208 = m_1;
    return (42.0 * dot((_e207 * _e208), vec4(dot(p0_3, x0_), dot(p1_1, x1_), dot(p2_1, x2_), dot(p3_2, x3_))));
}

vec4 snoiseD(vec3 v_1) {
    vec3 i_2 = vec3(0.0);
    vec3 p0_1 = vec3(0.0);
    vec3 p1_ = vec3(0.0);
    vec3 p2_ = vec3(0.0);
    vec3 p3_1 = vec3(0.0);
    vec2 C_1 = vec2(0.16666667, 0.33333334);
    vec4 D_1 = vec4(0.0, 0.5, 1.0, 2.0);
    i_2 = floor((v_1 + vec3(dot(v_1, C_1.yyy))));
    vec3 _e15 = i_2;
    vec3 _e17 = i_2;
    vec3 x0_1 = ((v_1 - _e15) + vec3(dot(_e17, C_1.xxx)));
    vec3 g_4 = step(x0_1.yzx, x0_1.xyz);
    vec3 l_2 = (vec3(1.0) - g_4);
    vec3 i1_1 = min(g_4.xyz, l_2.zxy);
    vec3 i2_1 = max(g_4.xyz, l_2.zxy);
    vec3 x1_1 = ((x0_1 - i1_1) + C_1.xxx);
    vec3 x2_1 = ((x0_1 - i2_1) + C_1.yyy);
    vec3 x3_1 = (x0_1 - D_1.yyy);
    vec3 _e42 = i_2;
    vec3 _e43 = mod289v3_(_e42);
    i_2 = _e43;
    float _e45 = i_2.z;
    vec4 _e53 = permute((vec4(_e45) + vec4(0.0, i1_1.z, i2_1.z, 1.0)));
    float _e55 = i_2.y;
    vec4 _e64 = permute(((_e53 + vec4(_e55)) + vec4(0.0, i1_1.y, i2_1.y, 1.0)));
    float _e66 = i_2.x;
    vec4 _e75 = permute(((_e64 + vec4(_e66)) + vec4(0.0, i1_1.x, i2_1.x, 1.0)));
    vec3 ns_1 = ((0.14285715 * D_1.wyz) - D_1.xzx);
    vec4 j_2 = (_e75 - (49.0 * floor(((_e75 * ns_1.z) * ns_1.z))));
    vec4 x_6 = floor((j_2 * ns_1.z));
    vec4 y_2 = floor((j_2 - (7.0 * x_6)));
    vec4 x_7 = ((x_6 * ns_1.x) + ns_1.yyyy);
    vec4 y_3 = ((y_2 * ns_1.x) + ns_1.yyyy);
    vec4 h_2 = ((vec4(1.0) - abs(x_7)) - abs(y_3));
    vec4 b0_1 = vec4(x_7.xy, y_3.xy);
    vec4 b1_1 = vec4(x_7.zw, y_3.zw);
    vec4 s0_1 = ((floor(b0_1) * 2.0) + vec4(1.0));
    vec4 s1_1 = ((floor(b1_1) * 2.0) + vec4(1.0));
    vec4 sh_1 = -(step(h_2, vec4(0.0)));
    vec4 a0_1 = (b0_1.xzyw + (s0_1.xzyw * sh_1.xxyy));
    vec4 a1_1 = (b1_1.xzyw + (s1_1.xzyw * sh_1.zzww));
    p0_1 = vec3(a0_1.xy, h_2.x);
    p1_ = vec3(a0_1.zw, h_2.y);
    p2_ = vec3(a1_1.xy, h_2.z);
    p3_1 = vec3(a1_1.zw, h_2.w);
    vec3 _e158 = p0_1;
    vec3 _e159 = p0_1;
    vec3 _e161 = p1_;
    vec3 _e162 = p1_;
    vec3 _e164 = p2_;
    vec3 _e165 = p2_;
    vec3 _e167 = p3_1;
    vec3 _e168 = p3_1;
    vec4 _e171 = taylorInvSqrt(vec4(dot(_e158, _e159), dot(_e161, _e162), dot(_e164, _e165), dot(_e167, _e168)));
    vec3 _e172 = p0_1;
    p0_1 = (_e172 * _e171.x);
    vec3 _e175 = p1_;
    p1_ = (_e175 * _e171.y);
    vec3 _e178 = p2_;
    p2_ = (_e178 * _e171.z);
    vec3 _e181 = p3_1;
    p3_1 = (_e181 * _e171.w);
    vec4 m_4 = max((vec4(0.6) - vec4(dot(x0_1, x0_1), dot(x1_1, x1_1), dot(x2_1, x2_1), dot(x3_1, x3_1))), vec4(0.0));
    vec4 m2_ = (m_4 * m_4);
    vec4 m4_ = (m2_ * m2_);
    vec3 _e197 = p0_1;
    vec3 _e199 = p1_;
    vec3 _e201 = p2_;
    vec3 _e203 = p3_1;
    vec4 pdotx = vec4(dot(_e197, x0_1), dot(_e199, x1_1), dot(_e201, x2_1), dot(_e203, x3_1));
    vec4 t_2 = ((m2_ * m_4) * pdotx);
    vec3 _e209 = p0_1;
    vec3 _e212 = p1_;
    vec3 _e216 = p2_;
    vec3 _e220 = p3_1;
    vec3 grad = (((((m4_.x * _e209) + (m4_.y * _e212)) + (m4_.z * _e216)) + (m4_.w * _e220)) - (8.0 * ((((t_2.x * x0_1) + (t_2.y * x1_1)) + (t_2.z * x2_1)) + (t_2.w * x3_1))));
    return (42.0 * vec4(grad, dot(m4_, pdotx)));
}

vec3 palette(float u, float w) {
    float lod = log2(max((w * float(uvec2(textureSize(paletteTex, 0).xy).x)), 0.0001));
    vec4 _e15 = vfxTextureLod(paletteTex, vec2(vec2(u, 0.5)), lod);
    return _e15.xyz;
}

vec3 backdrop(vec2 p_4, float fwIn) {
    int _e4 = _group_0_binding_0_fs.backdropMode;
    if ((_e4 == 0)) {
        return vec3(0.0);
    }
    float _e11 = _group_0_binding_0_fs.backdropScale;
    vec2 q = (p_4 / vec2(max(_e11, 0.001)));
    float _e18 = _group_0_binding_0_fs.backdropScale;
    float fw_1 = clamp((fwIn / max(_e18, 0.001)), 0.0001, 4.0);
    float _e29 = _group_0_binding_0_fs.backdropOffset;
    vec3 n_1 = vec3((q * 0.3), _e29);
    vec4 _e31 = snoiseD(n_1);
    vec4 _e42 = snoiseD(((n_1 * vec3(2.1, 2.1, 1.3)) + vec3(17.3, 5.1, 9.7)));
    vec2 dir = vec2(0.155562, -0.155562);
    float _e57 = _group_0_binding_0_fs.backdropOffset;
    float h_3 = ((dot(q, dir) + ((_e31.w + (0.25 * _e42.w)) * 0.32)) + (_e57 * 0.05));
    float uP = fract(h_3);
    float gu = length((dir + (((_e31.xy + (0.525 * _e42.xy)) * 0.32) * 0.3)));
    float _e76 = _group_0_binding_0_fs.backdropSoftness;
    float sf = clamp(_e76, 0.0, 1.0);
    float shares = ((3.0 * sf) / (1.0 + ((2.0 * sf) * sqrt(sf))));
    int _e92 = _group_0_binding_0_fs.paletteSize;
    float soft_2 = ((1.0 * shares) / float(max(_e92, 2)));
    vec3 _e99 = palette(uP, max((fw_1 * gu), soft_2));
    return _e99;
}

vec3 backdropHit(vec3 p_5, vec3 d) {
    float dz = min(d.z, -0.0001);
    float _e7 = _group_0_binding_0_fs.backdropDistance;
    float t_3 = ((d.z < -0.0001) ? ((-(_e7) - p_5.z) / dz) : -1.0);
    return vec3((p_5.xy + (d.xy * t_3)), t_3);
}

float boxLight(vec3 d_1, vec3 cIn, vec2 halfSize, float soft) {
    vec3 c_2 = normalize(cIn);
    float k_3 = dot(d_1, c_2);
    if ((k_3 <= 0.0)) {
        return 0.0;
    }
    vec3 uAxis = normalize(cross(vec3(0.0, 1.0, 0.0), c_2));
    vec3 vAxis = cross(c_2, uAxis);
    vec2 q_1 = abs((vec2(dot(d_1, uAxis), dot(d_1, vAxis)) / vec2(k_3)));
    vec2 s_3 = max((soft * halfSize), vec2(0.001));
    vec2 e_1 = smoothstep((halfSize + s_3), (halfSize - s_3), q_1);
    return (e_1.x * e_1.y);
}

vec3 lights(vec3 d_2, float soft_1) {
    float _e4 = _group_0_binding_0_fs.lightIntensity;
    if ((_e4 <= 0.0)) {
        return vec3(0.0);
    }
    float _e16 = boxLight(d_2, vec3(-0.7, 0.55, 0.45), vec2(0.55, 0.3), soft_1);
    float _e24 = boxLight(d_2, vec3(0.95, 0.05, 0.3), vec2(0.1, 0.9), soft_1);
    float _e33 = boxLight(d_2, vec3(0.25, -0.85, 0.45), vec2(0.7, 0.15), soft_1);
    float _e44 = boxLight(d_2, vec3(0.25, 0.15, -1.0), vec2(0.8, 0.45), soft_1);
    float l_3 = (((_e16 + _e24) + (0.6 * _e33)) + _e44);
    float _e48 = _group_0_binding_0_fs.lightIntensity;
    return vec3((l_3 * _e48));
}

vec3 radiance(vec3 p_6, vec3 d_3, float rough, float fw) {
    vec3 col = vec3(0.0);
    bool local_7 = false;
    float _e6 = _group_0_binding_0_fs.lightSoftness;
    vec3 _e10 = lights(d_3, max(_e6, (rough * 0.6)));
    col = _e10;
    int _e14 = _group_0_binding_0_fs.backdropMode;
    if ((_e14 != 0)) {
        local_7 = (d_3.z < -0.0001);
    } else {
        local_7 = false;
    }
    bool _e23 = local_7;
    if (_e23) {
        float _e26 = _group_0_binding_0_fs.backdropDistance;
        float t_4 = ((-(_e26) - p_6.z) / d_3.z);
        if ((t_4 > 0.0)) {
            vec3 _e42 = backdrop((p_6.xy + (d_3.xy * t_4)), (fw + ((rough * 0.35) * t_4)));
            col = _e42;
        }
    }
    vec3 _e43 = col;
    return _e43;
}

float fresnel(float cosI, float n1_, float n2_) {
    float e_2 = (n1_ / n2_);
    float sinT2_ = ((e_2 * e_2) * (1.0 - (cosI * cosI)));
    if ((sinT2_ >= 1.0)) {
        return 1.0;
    }
    float cosT = sqrt((1.0 - sinT2_));
    float rs = (((n1_ * cosI) - (n2_ * cosT)) / ((n1_ * cosI) + (n2_ * cosT)));
    float rp = (((n1_ * cosT) - (n2_ * cosI)) / ((n1_ * cosT) + (n2_ * cosI)));
    return (0.5 * ((rs * rs) + (rp * rp)));
}

vec3 spectral(float t_1) {
    return max((vec3(1.0) - (abs((vec3(t_1) - vec3(0.16666667, 0.5, 0.8333333))) * 3.0)), vec3(0.0));
}

vec4 bicubic(highp sampler2D tex, vec2 uv_1) {
    vec2 _e5 = _group_0_binding_0_fs.sdfSize;
    vec2 st = ((uv_1 * _e5) - vec2(0.5));
    vec2 i_5 = floor(st);
    vec2 f_1 = (st - i_5);
    vec2 w0_ = ((((vec2(1.0) - f_1) * (vec2(1.0) - f_1)) * (vec2(1.0) - f_1)) / vec2(6.0));
    vec2 w1_ = (((vec2(4.0) - ((6.0 * f_1) * f_1)) + (((3.0 * f_1) * f_1) * f_1)) / vec2(6.0));
    vec2 w2_ = ((((vec2(1.0) + (3.0 * f_1)) + ((3.0 * f_1) * f_1)) - (((3.0 * f_1) * f_1) * f_1)) / vec2(6.0));
    vec2 w3_ = (((f_1 * f_1) * f_1) / vec2(6.0));
    vec2 g0_ = (w0_ + w1_);
    vec2 g1_ = (w2_ + w3_);
    vec2 _e71 = _group_0_binding_0_fs.sdfSize;
    vec2 h0_ = (((i_5 - vec2(0.5)) + (w1_ / g0_)) / _e71);
    vec2 _e80 = _group_0_binding_0_fs.sdfSize;
    vec2 h1_ = (((i_5 + vec2(1.5)) + (w3_ / g1_)) / _e80);
    vec4 _e86 = vfxTextureLod(tex, vec2(vec2(h0_.x, h0_.y)), 0.0);
    vec4 _e93 = vfxTextureLod(tex, vec2(vec2(h1_.x, h0_.y)), 0.0);
    vec4 _e103 = vfxTextureLod(tex, vec2(vec2(h0_.x, h1_.y)), 0.0);
    vec4 _e110 = vfxTextureLod(tex, vec2(vec2(h1_.x, h1_.y)), 0.0);
    return ((((_e86 * g0_.x) + (_e93 * g1_.x)) * g0_.y) + (((_e103 * g0_.x) + (_e110 * g1_.x)) * g1_.y));
}

vec3 sd2Smooth(vec2 p_7) {
    bool local_8 = false;
    vec4 _e3 = _group_0_binding_0_fs.sdfRect;
    vec4 _e8 = _group_0_binding_0_fs.sdfRect;
    vec2 uv_3 = ((p_7 - _e3.xy) / _e8.zw);
    if (!(any(lessThan(uv_3, vec2(0.0))))) {
        local_8 = any(greaterThan(uv_3, vec2(1.0)));
    } else {
        local_8 = true;
    }
    bool _e23 = local_8;
    if (_e23) {
        vec3 _e24 = sd2_(p_7);
        return _e24;
    }
    vec4 _e27 = bicubic(sdfTex, uv_3);
    float gLen_1 = length(_e27.yz);
    return vec3(_e27.x, ((gLen_1 > 1e-5) ? (_e27.yz / vec2(gLen_1)) : vec2(0.0, 1.0)));
}

vec3 normalAt(vec3 p_8, vec3 d_4) {
    vec3 hr_1 = vec3(0.0);
    vec3 g = vec3(0.0);
    vec3 m_2 = vec3(0.0);
    float _e7 = _group_0_binding_0_fs.relief;
    if ((_e7 != 0.0)) {
        vec4 _e15 = _group_0_binding_0_fs.sdfRect;
        vec4 _e20 = _group_0_binding_0_fs.sdfRect;
        vec4 _e23 = bicubic(reliefTex, ((p_8.xy - _e15.xy) / _e20.zw));
        hr_1 = _e23.xyz;
    }
    vec3 _e26 = sd2Smooth(p_8.xy);
    vec3 _e27 = hr_1;
    vec4 _e29 = extrude(_e26, _e27, p_8.z);
    vec3 n_2 = _e29.yzw;
    float _e33 = _group_0_binding_0_fs.bump;
    if ((_e33 <= 0.0)) {
        return n_2;
    }
    float _e38 = _group_0_binding_0_fs.bumpScale;
    vec4 _e41 = snoiseD((p_8 / vec3(_e38)));
    g = (_e41.xyz * 0.6);
    vec3 _e46 = g;
    vec3 _e47 = g;
    g = (_e46 - (n_2 * dot(_e47, n_2)));
    vec3 _e51 = g;
    float _e54 = _group_0_binding_0_fs.bump;
    float _e57 = _group_0_binding_0_fs.bump;
    vec3 _e59 = g;
    vec3 _e60 = g;
    m_2 = normalize((n_2 - (_e51 * ((_e54 * _e57) / sqrt((1.0 + dot(_e59, _e60)))))));
    float s_4 = ((dot(d_4, n_2) < 0.0) ? -1.0 : 1.0);
    float lim = min(abs(dot(d_4, n_2)), 0.1);
    vec3 _e80 = m_2;
    float c_3 = (dot(d_4, _e80) * s_4);
    if ((c_3 < lim)) {
        vec3 _e84 = m_2;
        m_2 = normalize((_e84 + (d_4 * (s_4 * (lim - c_3)))));
    }
    vec3 _e90 = m_2;
    return _e90;
}

vec4 heat(float n) {
    vec3 c = vec3(0.0);
    float x_8 = clamp((n / 64.0), 0.0, 5.0);
    c = mix(vec3(0.0), vec3(0.0, 0.0, 1.0), clamp(x_8, 0.0, 1.0));
    vec3 _e17 = c;
    c = mix(_e17, vec3(0.0, 1.0, 0.0), clamp((x_8 - 1.0), 0.0, 1.0));
    vec3 _e28 = c;
    c = mix(_e28, vec3(1.0, 1.0, 0.0), clamp((x_8 - 2.0), 0.0, 1.0));
    vec3 _e39 = c;
    c = mix(_e39, vec3(1.0, 0.0, 0.0), clamp((x_8 - 3.0), 0.0, 1.0));
    vec3 _e50 = c;
    c = mix(_e50, vec3(1.0), clamp((x_8 - 4.0), 0.0, 1.0));
    vec3 _e59 = c;
    return vec4(_e59, 1.0);
}

vec2 boundsHit(vec3 ro, vec3 rd) {
    vec2 _e4 = _group_0_binding_0_fs.shapeHalf;
    float _e10 = _group_0_binding_0_fs.halfDepth;
    float _e13 = _group_0_binding_0_fs.bulge;
    float _e17 = _group_0_binding_0_fs.relief;
    vec3 b_2 = vec3((_e4 + vec2(0.01)), (((_e10 + _e13) + max(_e17, 0.0)) + 0.01));
    vec3 inv = (vec3(1.0) / rd);
    vec3 t0_ = ((-(b_2) - ro) * inv);
    vec3 t1_ = ((b_2 - ro) * inv);
    vec3 lo_1 = min(t0_, t1_);
    vec3 hi = max(t0_, t1_);
    return vec2(max(max(lo_1.x, lo_1.y), lo_1.z), min(min(hi.x, hi.y), hi.z));
}

Layer trace(vec3 p0_2, vec3 rd_1, inout float innerCount_1) {
    Layer L_1 = Layer(vec3(0.0), vec3(0.0), 0.0, vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)), vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)), float[4](0.0, 0.0, 0.0, 0.0), float[4](0.0, 0.0, 0.0, 0.0), int[4](0, 0, 0, 0));
    int m_3 = 0;
    vec3 d_5 = vec3(0.0);
    vec3 p_9 = vec3(0.0);
    float w_1 = 0.0;
    float len = 0.0;
    int nb = 0;
    int b_1 = 0;
    float ti = 0.0;
    vec4 si = vec4(0.0);
    int i_3 = 0;
    bool local_9 = false;
    vec3 _e4 = normalAt(p0_2, rd_1);
    float cos0_ = clamp(-(dot(rd_1, _e4)), 0.0, 1.0);
    L_1.p0_ = p0_2;
    L_1.n0_ = _e4;
    float _e16 = _group_0_binding_0_fs.ior;
    float _e17 = fresnel(cos0_, 1.0, _e16);
    L_1.f0_ = _e17;
    int _e20 = _group_0_binding_0_fs.paths;
    int nPaths = min(max(_e20, 1), 4);
    int _e26 = _group_0_binding_0_fs.exits;
    int nExits = min(max(_e26, 1), 6);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e218 = m_3;
            m_3 = (_e218 + 1);
        }
        loop_init = false;
        int _e32 = m_3;
        if ((_e32 < 4)) {
        } else {
            break;
        }
        {
            int _e35 = m_3;
            if ((_e35 >= nPaths)) {
                break;
            }
            float _e39 = _group_0_binding_0_fs.ior;
            float _e42 = _group_0_binding_0_fs.dispersion;
            int _e43 = m_3;
            float n_3 = max((_e39 + (_e42 * (((float(_e43) + 0.5) / float(nPaths)) - 0.5))), 1.0001);
            d_5 = refract(rd_1, _e4, (1.0 / n_3));
            p_9 = (p0_2 - (_e4 * 0.0036));
            float _e64 = fresnel(cos0_, 1.0, n_3);
            w_1 = (1.0 - _e64);
            len = 0.0;
            nb = 0;
            b_1 = 0;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e187 = b_1;
                    b_1 = (_e187 + 1);
                }
                loop_init_1 = false;
                int _e74 = b_1;
                if ((_e74 < 6)) {
                } else {
                    break;
                }
                {
                    ti = 0.0;
                    si = vec4(0.0);
                    i_3 = 0;
                    bool loop_init_2 = true;
                    while(true) {
                        if (!loop_init_2) {
                            int _e120 = i_3;
                            i_3 = (_e120 + 1);
                        }
                        loop_init_2 = false;
                        int _e84 = i_3;
                        if ((_e84 < 40)) {
                        } else {
                            break;
                        }
                        {
                            vec3 _e87 = p_9;
                            vec3 _e88 = d_5;
                            float _e89 = ti;
                            vec4 _e92 = sdf3_((_e87 + (_e88 * _e89)));
                            si = _e92;
                            float _e93 = innerCount_1;
                            innerCount_1 = (_e93 + 1.0);
                            float _e97 = si.x;
                            float di = -(_e97);
                            if ((di < 0.0012)) {
                                vec3 _e103 = d_5;
                                vec4 _e104 = si;
                                local_9 = (dot(_e103, _e104.yzw) > 0.0);
                            } else {
                                local_9 = false;
                            }
                            bool _e110 = local_9;
                            if (_e110) {
                                break;
                            }
                            float _e111 = ti;
                            float _e114 = _group_0_binding_0_fs.stepScale;
                            ti = (_e111 + max((di * _e114), 0.0012));
                        }
                    }
                    float _e122 = ti;
                    float _e124 = si.x;
                    vec3 _e126 = d_5;
                    vec4 _e127 = si;
                    ti = (_e122 + clamp((-(_e124) / max(dot(_e126, _e127.yzw), 0.1)), 0.0, 0.0048));
                    vec3 _e137 = p_9;
                    vec3 _e138 = d_5;
                    float _e139 = ti;
                    p_9 = (_e137 + (_e138 * _e139));
                    float _e142 = len;
                    float _e143 = ti;
                    len = (_e142 + _e143);
                    vec3 _e145 = p_9;
                    vec3 _e146 = d_5;
                    vec3 _e147 = normalAt(_e145, _e146);
                    vec3 _e148 = d_5;
                    float cosI_1 = clamp(dot(_e148, _e147), 0.0, 1.0);
                    vec3 _e153 = d_5;
                    vec3 o = refract(_e153, -(_e147), n_3);
                    if ((dot(o, o) > 0.0)) {
                        float _e159 = w_1;
                        float _e161 = fresnel(cosI_1, n_3, 1.0);
                        w_1 = (_e159 * (1.0 - _e161));
                        d_5 = o;
                        break;
                    }
                    int _e165 = b_1;
                    if ((_e165 >= (nExits - 1))) {
                        vec3 _e169 = d_5;
                        d_5 = normalize((_e169 + (_e147 * 0.5)));
                        float _e174 = w_1;
                        w_1 = (_e174 * 0.5);
                        break;
                    }
                    vec3 _e177 = d_5;
                    d_5 = reflect(_e177, _e147);
                    vec3 _e179 = p_9;
                    p_9 = (_e179 - (_e147 * 0.0036));
                    int _e184 = nb;
                    nb = (_e184 + 1);
                }
            }
            int _e190 = m_3;
            mat3x3 _e194 = _group_0_binding_0_fs.viewRot;
            vec3 _e195 = p_9;
            L_1.exPos[_e190] = (_e194 * _e195);
            int _e198 = m_3;
            mat3x3 _e202 = _group_0_binding_0_fs.viewRot;
            vec3 _e203 = d_5;
            L_1.exDir[_e198] = (_e202 * _e203);
            int _e206 = m_3;
            float _e208 = len;
            L_1.exLen[_e206] = _e208;
            int _e210 = m_3;
            float _e212 = w_1;
            L_1.exW[_e210] = _e212;
            int _e214 = m_3;
            int _e216 = nb;
            L_1.exN[_e214] = _e216;
        }
    }
    Layer _e220 = L_1;
    return _e220;
}

vec3 shade(Layer L_2, vec3 rd_2, float fwR, float fwP_1[4], float jit) {
    vec3 acc_1 = vec3(0.0);
    vec3 wsum = vec3(0.0);
    int i_4 = 0;
    float f = 0.0;
    bool local_10 = false;
    bool local_11 = false;
    mat3x3 _e7 = _group_0_binding_0_fs.viewRot;
    vec3 pR = (_e7 * L_2.p0_);
    mat3x3 _e12 = _group_0_binding_0_fs.viewRot;
    vec3 dR = (_e12 * reflect(rd_2, L_2.n0_));
    float _e18 = _group_0_binding_0_fs.frost;
    vec3 _e19 = radiance(pR, dR, _e18, fwR);
    float _e24 = _group_0_binding_0_fs.reflection;
    vec3 col_1 = ((_e19 * L_2.f0_) * _e24);
    int _e28 = _group_0_binding_0_fs.paths;
    int nPaths_1 = min(max(_e28, 1), 4);
    int _e34 = _group_0_binding_0_fs.samples;
    int nSamples = min(max(_e34, 1), 16);
    float _e46 = _group_0_binding_0_fs.absorption;
    vec3 _e49 = _group_0_binding_0_fs.tint;
    vec3 absorb = (_e46 * (vec3(1.0) - _e49));
    bool loop_init_3 = true;
    while(true) {
        if (!loop_init_3) {
            int _e175 = i_4;
            i_4 = (_e175 + 1);
        }
        loop_init_3 = false;
        int _e56 = i_4;
        if ((_e56 < 16)) {
        } else {
            break;
        }
        {
            int _e59 = i_4;
            if ((_e59 >= nSamples)) {
                break;
            }
            int _e61 = i_4;
            float ts = clamp((((float(_e61) + 0.5) + jit) / float(nSamples)), 0.0, 1.0);
            float x_9 = ((ts * float(nPaths_1)) - 0.5);
            int a = min(max(int(floor(x_9)), 0), max((nPaths_1 - 2), 0));
            int b_3 = min((a + 1), (nPaths_1 - 1));
            f = (x_9 - float(a));
            if (!((a == b_3))) {
                local_10 = (L_2.exN[a] != L_2.exN[b_3]);
            } else {
                local_10 = true;
            }
            bool _e101 = local_10;
            if (!(_e101)) {
                local_11 = (dot(L_2.exDir[a], L_2.exDir[b_3]) < 0.9);
            } else {
                local_11 = true;
            }
            bool _e113 = local_11;
            if (_e113) {
                float _e114 = f;
                f = step(0.5, _e114);
            }
            float _e121 = f;
            vec3 p_10 = mix(L_2.exPos[a], L_2.exPos[b_3], _e121);
            float _e127 = f;
            vec3 d_6 = normalize(mix(L_2.exDir[a], L_2.exDir[b_3], _e127));
            float _e132 = f;
            float fw_2 = max(mix(fwP_1[a], fwP_1[b_3], _e132), 0.0);
            vec3 _e136 = spectral(ts);
            vec3 sw = ((nSamples == 1) ? vec3(1.0) : _e136);
            float _e146 = f;
            float len_1 = mix(L_2.exLen[a], L_2.exLen[b_3], clamp(_e146, 0.0, 1.0));
            float _e155 = f;
            float w_3 = mix(L_2.exW[a], L_2.exW[b_3], clamp(_e155, 0.0, 1.0));
            vec3 _e160 = acc_1;
            float _e163 = _group_0_binding_0_fs.frost;
            vec3 _e164 = radiance(p_10, d_6, _e163, fw_2);
            acc_1 = (_e160 + (((sw * _e164) * w_3) * exp((-(absorb) * len_1))));
            vec3 _e172 = wsum;
            wsum = (_e172 + sw);
        }
    }
    vec3 _e177 = acc_1;
    vec3 _e178 = wsum;
    return (col_1 + (_e177 / max(_e178, vec3(0.0001))));
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 pos = vfxFragCoord();
    vec3 miss = vec3(0.0);
    float missA = 0.0;
    bool local = false;
    float outerCount = 0.0;
    float innerCount = 0.0;
    float t = 0.0;
    float remain = 1.0;
    vec3 layerP[2] = vec3[2](vec3(0.0), vec3(0.0));
    float layerW[2] = float[2](0.0, 0.0);
    int layers = 0;
    bool leaving = false;
    int i = 0;
    bool local_1 = false;
    vec4 s = vec4(0.0);
    float k = 0.0;
    bool solid = false;
    int j = 0;
    vec3 p0_ = vec3(0.0);
    bool local_2 = false;
    bool local_3 = false;
    vec4 acc = vec4(0.0);
    int k_1 = 0;
    Layer L = Layer(vec3(0.0), vec3(0.0), 0.0, vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)), vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)), float[4](0.0, 0.0, 0.0, 0.0), float[4](0.0, 0.0, 0.0, 0.0), int[4](0, 0, 0, 0));
    float fwP[4] = float[4](0.0, 0.0, 0.0, 0.0);
    int m = 0;
    vec2 _e9 = _group_0_binding_0_fs.bufferPx;
    vec2 px = (vec2(uv.x, (1.0 - uv.y)) * _e9);
    vec2 _e13 = _group_0_binding_0_fs.principalPx;
    float _e17 = _group_0_binding_0_fs.focalPx;
    vec3 rdV = normalize(vec3(((px - _e13) / vec2(_e17)), -1.0));
    vec2 _e25 = _group_0_binding_0_fs.eye;
    float _e28 = _group_0_binding_0_fs.camDist;
    vec3 roV = vec3(_e25, _e28);
    mat3x3 _e32 = _group_0_binding_0_fs.viewRot;
    vec3 ro_1 = (roV * _e32);
    mat3x3 _e36 = _group_0_binding_0_fs.viewRot;
    vec3 rd_3 = (rdV * _e36);
    vec3 _e38 = backdropHit(roV, rdV);
    vec2 _e40 = fwidth(_e38.xy);
    float missFw = length(_e40);
    float _e49 = _group_0_binding_0_fs.backdropVisible;
    if ((_e49 > 0.5)) {
        vec3 _e53 = radiance(roV, rdV, 0.0, missFw);
        int _e56 = _group_0_binding_0_fs.backdropMode;
        miss = (_e53 * step(0.5, float(_e56)));
        int _e63 = _group_0_binding_0_fs.backdropMode;
        missA = ((_e63 == 0) ? 0.0 : 1.0);
    }
    vec2 _e69 = boundsHit(ro_1, rd_3);
    if (!((_e69.x > _e69.y))) {
        local = (_e69.y < 0.0);
    } else {
        local = true;
    }
    bool _e80 = local;
    bool inBox = !(_e80);
    t = max(_e69.x, 0.0);
    float _e92 = _group_0_binding_0_fs.pixelSize;
    float _e95 = _group_0_binding_0_fs.focalPx;
    float cone = (_e92 / _e95);
    bool loop_init_4 = true;
    while(true) {
        if (!loop_init_4) {
            int _e293 = i;
            i = (_e293 + 1);
        }
        loop_init_4 = false;
        int _e107 = i;
        if ((_e107 < 72)) {
            local_1 = inBox;
        } else {
            local_1 = false;
        }
        bool _e113 = local_1;
        if (_e113) {
        } else {
            break;
        }
        {
            float _e114 = t;
            vec4 _e117 = sdf3_((ro_1 + (rd_3 * _e114)));
            s = _e117;
            float _e119 = outerCount;
            outerCount = (_e119 + 1.0);
            float _e122 = t;
            float r_1 = (_e122 * cone);
            float zone = max(0.0012, r_1);
            bool _e126 = leaving;
            if (_e126) {
                float _e128 = s.x;
                if ((_e128 > zone)) {
                    leaving = false;
                }
                float _e131 = t;
                float _e133 = s.x;
                float _e136 = _group_0_binding_0_fs.stepScale;
                t = (_e131 + max((_e133 * _e136), (3.0 * r_1)));
            } else {
                float _e143 = s.x;
                if ((_e143 < zone)) {
                    float _e146 = s.x;
                    k = (_e146 / r_1);
                    solid = false;
                    j = 0;
                    bool loop_init_5 = true;
                    while(true) {
                        if (!loop_init_5) {
                            int _e194 = j;
                            j = (_e194 + 1);
                        }
                        loop_init_5 = false;
                        int _e153 = j;
                        if ((_e153 < 6)) {
                        } else {
                            break;
                        }
                        {
                            float _e157 = s.x;
                            if ((_e157 < (0.15 * r_1))) {
                                solid = true;
                                break;
                            }
                            vec4 _e162 = s;
                            float c_4 = dot(rd_3, _e162.yzw);
                            if ((c_4 > -0.02)) {
                                break;
                            }
                            float _e167 = t;
                            float _e169 = s.x;
                            float _e174 = _group_0_binding_0_fs.stepScale;
                            t = (_e167 + min(((_e169 / -(c_4)) * _e174), 0.05));
                            float _e179 = t;
                            vec4 _e182 = sdf3_((ro_1 + (rd_3 * _e179)));
                            s = _e182;
                            float _e183 = outerCount;
                            outerCount = (_e183 + 1.0);
                            float _e186 = k;
                            float _e188 = s.x;
                            float _e189 = t;
                            k = min(_e186, (_e188 / (_e189 * cone)));
                        }
                    }
                    float _e196 = k;
                    bool _e202 = solid;
                    float cov = (_e202 ? 1.0 : clamp((1.0 - _e196), 0.0, 1.0));
                    if ((cov > 0.0)) {
                        float _e207 = t;
                        p0_ = (ro_1 + (rd_3 * _e207));
                        bool _e211 = solid;
                        if (_e211) {
                            vec3 _e212 = p0_;
                            float _e214 = s.x;
                            vec4 _e215 = s;
                            p0_ = (_e212 + (rd_3 * clamp((_e214 / max(-(dot(rd_3, _e215.yzw)), 0.1)), -0.0048, 0.0048)));
                        } else {
                            vec3 _e227 = p0_;
                            vec4 _e228 = s;
                            float _e231 = s.x;
                            p0_ = (_e227 - (_e228.yzw * _e231));
                        }
                        int _e234 = layers;
                        vec3 _e238 = p0_;
                        layerP[min(_e234, 1)] = _e238;
                        int _e239 = layers;
                        float _e243 = remain;
                        layerW[min(_e239, 1)] = (_e243 * cov);
                        float _e245 = remain;
                        remain = (_e245 * (1.0 - cov));
                        int _e250 = layers;
                        layers = (_e250 + 1);
                    }
                    bool _e252 = solid;
                    if (!(_e252)) {
                        int _e256 = layers;
                        local_2 = (_e256 >= 2);
                    } else {
                        local_2 = true;
                    }
                    bool _e260 = local_2;
                    if (!(_e260)) {
                        float _e264 = remain;
                        local_3 = (_e264 < 0.02);
                    } else {
                        local_3 = true;
                    }
                    bool _e268 = local_3;
                    if (_e268) {
                        break;
                    }
                    leaving = true;
                    float _e270 = t;
                    float _e272 = s.x;
                    float _e275 = _group_0_binding_0_fs.stepScale;
                    t = (_e270 + max((_e272 * _e275), (3.0 * r_1)));
                } else {
                    float _e281 = t;
                    float _e283 = s.x;
                    float _e286 = _group_0_binding_0_fs.stepScale;
                    t = (_e281 + (_e283 * _e286));
                }
            }
            float _e289 = t;
            if ((_e289 > _e69.y)) {
                break;
            }
        }
    }
    float _e298 = _group_0_binding_0_fs.sceneHeight;
    float _e302 = hash12_(vec2(pos.x, (_e298 - pos.y)));
    float _e307 = _group_0_binding_0_fs.jitter;
    float jit_1 = ((_e302 - 0.5) * _e307);
    int _e311 = _group_0_binding_0_fs.backdropMode;
    float layerA = ((_e311 == 0) ? 0.0 : 1.0);
    float _e317 = remain;
    vec3 _e318 = miss;
    float _e319 = missA;
    acc = (_e317 * vec4(_e318, _e319));
    int _e325 = _group_0_binding_0_fs.paths;
    int nPaths_2 = min(max(_e325, 1), 4);
    bool loop_init_6 = true;
    while(true) {
        if (!loop_init_6) {
            int _e397 = k_1;
            k_1 = (_e397 + 1);
        }
        loop_init_6 = false;
        int _e331 = k_1;
        if ((_e331 < 2)) {
        } else {
            break;
        }
        {
            int _e334 = layers;
            int _e335 = k_1;
            bool here = (_e334 > _e335);
            L = Layer(vec3(0.0), vec3(0.0), 0.0, vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)), vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)), float[4](0.0, 0.0, 0.0, 0.0), float[4](0.0, 0.0, 0.0, 0.0), int[4](0, 0, 0, 0));
            if (here) {
                int _e339 = k_1;
                vec3 _e341 = layerP[_e339];
                Layer _e342 = trace(_e341, rd_3, innerCount);
                L = _e342;
            }
            mat3x3 _e345 = _group_0_binding_0_fs.viewRot;
            vec3 _e347 = L.p0_;
            mat3x3 _e351 = _group_0_binding_0_fs.viewRot;
            vec3 _e353 = L.n0_;
            vec3 _e356 = backdropHit((_e345 * _e347), (_e351 * reflect(rd_3, _e353)));
            vec2 _e358 = fwidth(_e356.xy);
            float fwR_1 = length(_e358);
            fwP = float[4](0.0, 0.0, 0.0, 0.0);
            m = 0;
            bool loop_init_7 = true;
            while(true) {
                if (!loop_init_7) {
                    int _e384 = m;
                    m = (_e384 + 1);
                }
                loop_init_7 = false;
                int _e364 = m;
                if ((_e364 < 4)) {
                } else {
                    break;
                }
                {
                    int _e367 = m;
                    if ((_e367 >= nPaths_2)) {
                        break;
                    }
                    int _e369 = m;
                    int _e372 = m;
                    vec3 _e374 = L.exPos[_e372];
                    int _e376 = m;
                    vec3 _e378 = L.exDir[_e376];
                    vec3 _e379 = backdropHit(_e374, _e378);
                    vec2 _e381 = fwidth(_e379.xy);
                    fwP[_e369] = length(_e381);
                }
            }
            if (here) {
                vec4 _e386 = acc;
                int _e387 = k_1;
                float _e389 = layerW[_e387];
                Layer _e390 = L;
                float _e391[4] = fwP;
                vec3 _e392 = shade(_e390, rd_3, fwR_1, _e391, jit_1);
                acc = (_e386 + (_e389 * vec4(_e392, layerA)));
            }
        }
    }
    int _e401 = _group_0_binding_0_fs.debugView;
    if ((_e401 != 0)) {
        if (!(inBox)) {
            vec4 _e406 = heat(0.0);
            _fs2p_location0 = _e406;
            return;
        }
        float _e407 = outerCount;
        int _e410 = _group_0_binding_0_fs.debugView;
        float _e415 = innerCount;
        int _e418 = _group_0_binding_0_fs.debugView;
        vec4 _e424 = heat((((_e410 != 2) ? _e407 : 0.0) + ((_e418 != 1) ? _e415 : 0.0)));
        _fs2p_location0 = _e424;
        return;
    }
    if (!(inBox)) {
        vec3 _e426 = miss;
        float _e427 = missA;
        _fs2p_location0 = vec4(_e426, _e427);
        return;
    }
    vec4 _e429 = acc;
    _fs2p_location0 = _e429;
    return;
}

`;
