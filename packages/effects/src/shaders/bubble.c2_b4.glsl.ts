// Generated from bubble.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "3b750dc3f23889c2";
export const glsl = `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec4 sdfRect;
    float halfDepth;
    float rounding;
    vec2 shapeHalf;
    float boxMargin;
    mat3x3 viewRot;
    float camDist;
    float focalPx;
    vec2 eye;
    vec2 principalPx;
    vec2 bufferPx;
    float pixelSize;
    int maxLayers;
    uint seed;
    float cellSize;
    vec3 gridOrigin;
    float gridCell;
    ivec3 gridDims;
    vec3 edgeOrigin;
    float edgeCell;
    ivec3 edgeDims;
    float reachMax;
    float clipOff;
    float warpK;
    float fillG;
    float fillDepth;
    float iridescence;
    float thickness;
    float thicknessVariation;
    float drain;
    float swirlScale;
    float swirlOffset;
    float reflection;
    float rimCos;
    float backdropAround;
    vec3 tint;
    float tintStrength;
    vec3 bodyColor;
    float opacity;
    float borderWidth;
    float borderHighlight;
    float borderThickness;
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
struct Film {
    vec3 p;
    vec3 n;
    vec3 l;
    float id;
    float outer;
    float cover;
    float edge;
    float curv;
    bool entering;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D sdfTex;

uniform highp sampler2D sphereTex;

uniform highp sampler2D cellTex;

uniform highp sampler2D indexTex;

uniform highp sampler2D edgeCellTex;

uniform highp sampler2D edgeIndexTex;

uniform highp sampler2D filmLut;

uniform highp sampler2D paletteTex;

vec3 ro = vec3(0.0);

vec3 rd = vec3(0.0);

vec3 rdDx = vec3(0.0);

vec3 rdDy = vec3(0.0);

float pixCone = 0.0;

float cost = 0.0;

vec3 col_1 = vec3(0.0);

vec3 remain = vec3(1.0);

int films = 0;

float firstId = -1.0;

bool warpOn = false;

vec3 roReal = vec3(0.0);

vec3 rdReal = vec3(0.0);

float warpL = 0.0;

vec3 warpG = vec3(0.0);

vec3 warpZ = vec3(0.0);

vec2 warpGrad = vec2(0.0);

float warpA0_ = 0.0;

bool capOn = false;

vec3 capN = vec3(0.0);

Film found[4] = Film[4](Film(vec3(0.0), vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, false), Film(vec3(0.0), vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, false), Film(vec3(0.0), vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, false), Film(vec3(0.0), vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, false));

int nFound = 0;

float through = 1.0;

vec4 cand[24] = vec4[24](vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0));

float candId[24] = float[24](0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);

vec2 candBK[24] = vec2[24](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0));

int nCand = 0;

bool fillOn = false;

float fillT0_ = 0.0;

float fillDt = 0.0;

vec3 fillKnot[9] = vec3[9](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));

bool sphereInside = false;

int segOwn = 0;

bool endInside = false;

vec4 endSph = vec4(0.0);

float endId = 0.0;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec3 sd2_(vec2 p) {
    vec4 _e3 = _group_0_binding_0_fs.sdfRect;
    vec4 _e8 = _group_0_binding_0_fs.sdfRect;
    vec2 uv_1 = ((p - _e3.xy) / _e8.zw);
    vec2 cuv = clamp(uv_1, vec2(0.0), vec2(1.0));
    vec4 s_3 = vfxTextureLod(sdfTex, vec2(cuv), 0.0);
    vec4 _e23 = _group_0_binding_0_fs.sdfRect;
    vec2 outside = ((uv_1 - cuv) * _e23.zw);
    float lo_1 = length(outside);
    vec2 g_1 = ((lo_1 > 0.0) ? normalize((outside + (s_3.yz * 0.05))) : s_3.yz);
    float gLen = length(g_1);
    return vec3((s_3.x + lo_1), ((gLen > 1e-5) ? (g_1 / vec2(gLen)) : vec2(0.0, 1.0)));
}

vec4 extrude(vec3 s, float z) {
    bool local_2 = false;
    float sz = ((z >= 0.0) ? 1.0 : -1.0);
    float _e10 = _group_0_binding_0_fs.rounding;
    float _e15 = _group_0_binding_0_fs.halfDepth;
    float _e19 = _group_0_binding_0_fs.rounding;
    vec2 w_1 = vec2((s.x + _e10), ((abs(z) - _e15) + _e19));
    if ((w_1.x > 0.0)) {
        local_2 = (w_1.y > 0.0);
    } else {
        local_2 = false;
    }
    bool _e31 = local_2;
    if (_e31) {
        float l_1 = length(w_1);
        float _e35 = _group_0_binding_0_fs.rounding;
        return vec4((l_1 - _e35), (vec3((s.yz * w_1.x), (sz * w_1.y)) / vec3(l_1)));
    }
    if ((w_1.x > w_1.y)) {
        float _e52 = _group_0_binding_0_fs.rounding;
        return vec4((w_1.x - _e52), s.yz, 0.0);
    }
    float _e60 = _group_0_binding_0_fs.rounding;
    return vec4((w_1.y - _e60), 0.0, 0.0, sz);
}

vec4 sdf3_(vec3 p_1) {
    vec3 _e2 = sd2_(p_1.xy);
    vec4 _e4 = extrude(_e2, p_1.z);
    return _e4;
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
    vec3 i = vec3(0.0);
    vec4 m = vec4(0.0);
    vec2 C_2 = vec2(0.16666667, 0.33333334);
    vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    i = floor((v + vec3(dot(v, C_2.yyy))));
    vec3 _e15 = i;
    vec3 _e17 = i;
    vec3 x0_ = ((v - _e15) + vec3(dot(_e17, C_2.xxx)));
    vec3 g_2 = step(x0_.yzx, x0_.xyz);
    vec3 l_2 = (vec3(1.0) - g_2);
    vec3 i1_ = min(g_2.xyz, l_2.zxy);
    vec3 i2_ = max(g_2.xyz, l_2.zxy);
    vec3 x1_ = ((x0_ - i1_) + C_2.xxx);
    vec3 x2_ = ((x0_ - i2_) + C_2.yyy);
    vec3 x3_ = (x0_ - D.yyy);
    vec3 _e42 = i;
    vec3 _e43 = mod289v3_(_e42);
    i = _e43;
    float _e45 = i.z;
    vec4 _e53 = permute((vec4(_e45) + vec4(0.0, i1_.z, i2_.z, 1.0)));
    float _e55 = i.y;
    vec4 _e64 = permute(((_e53 + vec4(_e55)) + vec4(0.0, i1_.y, i2_.y, 1.0)));
    float _e66 = i.x;
    vec4 _e75 = permute(((_e64 + vec4(_e66)) + vec4(0.0, i1_.x, i2_.x, 1.0)));
    vec3 ns = ((0.14285715 * D.wyz) - D.xzx);
    vec4 j_4 = (_e75 - (49.0 * floor(((_e75 * ns.z) * ns.z))));
    vec4 x_3 = floor((j_4 * ns.z));
    vec4 y = floor((j_4 - (7.0 * x_3)));
    vec4 x_4 = ((x_3 * ns.x) + ns.yyyy);
    vec4 y_1 = ((y * ns.x) + ns.yyyy);
    vec4 h = ((vec4(1.0) - abs(x_4)) - abs(y_1));
    vec4 b0_ = vec4(x_4.xy, y_1.xy);
    vec4 b1_ = vec4(x_4.zw, y_1.zw);
    vec4 s0_ = ((floor(b0_) * 2.0) + vec4(1.0));
    vec4 s1_ = ((floor(b1_) * 2.0) + vec4(1.0));
    vec4 sh = -(step(h, vec4(0.0)));
    vec4 a0_ = (b0_.xzyw + (s0_.xzyw * sh.xxyy));
    vec4 a1_ = (b1_.xzyw + (s1_.xzyw * sh.zzww));
    vec4 _e171 = taylorInvSqrt(vec4(dot(vec3(a0_.xy, h.x), vec3(a0_.xy, h.x)), dot(vec3(a0_.zw, h.y), vec3(a0_.zw, h.y)), dot(vec3(a1_.xy, h.z), vec3(a1_.xy, h.z)), dot(vec3(a1_.zw, h.w), vec3(a1_.zw, h.w))));
    vec3 p0_1 = (vec3(a0_.xy, h.x) * _e171.x);
    vec3 p1_1 = (vec3(a0_.zw, h.y) * _e171.y);
    vec3 p2_1 = (vec3(a1_.xy, h.z) * _e171.z);
    vec3 p3_1 = (vec3(a1_.zw, h.w) * _e171.w);
    m = max((vec4(0.6) - vec4(dot(x0_, x0_), dot(x1_, x1_), dot(x2_, x2_), dot(x3_, x3_))), vec4(0.0));
    vec4 _e204 = m;
    vec4 _e205 = m;
    m = (_e204 * _e205);
    vec4 _e207 = m;
    vec4 _e208 = m;
    return (42.0 * dot((_e207 * _e208), vec4(dot(p0_1, x0_), dot(p1_1, x1_), dot(p2_1, x2_), dot(p3_1, x3_))));
}

vec4 snoiseD(vec3 v_1) {
    vec3 i_1 = vec3(0.0);
    vec3 p0_ = vec3(0.0);
    vec3 p1_ = vec3(0.0);
    vec3 p2_ = vec3(0.0);
    vec3 p3_ = vec3(0.0);
    vec2 C_3 = vec2(0.16666667, 0.33333334);
    vec4 D_1 = vec4(0.0, 0.5, 1.0, 2.0);
    i_1 = floor((v_1 + vec3(dot(v_1, C_3.yyy))));
    vec3 _e15 = i_1;
    vec3 _e17 = i_1;
    vec3 x0_1 = ((v_1 - _e15) + vec3(dot(_e17, C_3.xxx)));
    vec3 g_3 = step(x0_1.yzx, x0_1.xyz);
    vec3 l_3 = (vec3(1.0) - g_3);
    vec3 i1_1 = min(g_3.xyz, l_3.zxy);
    vec3 i2_1 = max(g_3.xyz, l_3.zxy);
    vec3 x1_1 = ((x0_1 - i1_1) + C_3.xxx);
    vec3 x2_1 = ((x0_1 - i2_1) + C_3.yyy);
    vec3 x3_1 = (x0_1 - D_1.yyy);
    vec3 _e42 = i_1;
    vec3 _e43 = mod289v3_(_e42);
    i_1 = _e43;
    float _e45 = i_1.z;
    vec4 _e53 = permute((vec4(_e45) + vec4(0.0, i1_1.z, i2_1.z, 1.0)));
    float _e55 = i_1.y;
    vec4 _e64 = permute(((_e53 + vec4(_e55)) + vec4(0.0, i1_1.y, i2_1.y, 1.0)));
    float _e66 = i_1.x;
    vec4 _e75 = permute(((_e64 + vec4(_e66)) + vec4(0.0, i1_1.x, i2_1.x, 1.0)));
    vec3 ns_1 = ((0.14285715 * D_1.wyz) - D_1.xzx);
    vec4 j_5 = (_e75 - (49.0 * floor(((_e75 * ns_1.z) * ns_1.z))));
    vec4 x_5 = floor((j_5 * ns_1.z));
    vec4 y_2 = floor((j_5 - (7.0 * x_5)));
    vec4 x_6 = ((x_5 * ns_1.x) + ns_1.yyyy);
    vec4 y_3 = ((y_2 * ns_1.x) + ns_1.yyyy);
    vec4 h_1 = ((vec4(1.0) - abs(x_6)) - abs(y_3));
    vec4 b0_1 = vec4(x_6.xy, y_3.xy);
    vec4 b1_1 = vec4(x_6.zw, y_3.zw);
    vec4 s0_1 = ((floor(b0_1) * 2.0) + vec4(1.0));
    vec4 s1_1 = ((floor(b1_1) * 2.0) + vec4(1.0));
    vec4 sh_1 = -(step(h_1, vec4(0.0)));
    vec4 a0_1 = (b0_1.xzyw + (s0_1.xzyw * sh_1.xxyy));
    vec4 a1_1 = (b1_1.xzyw + (s1_1.xzyw * sh_1.zzww));
    p0_ = vec3(a0_1.xy, h_1.x);
    p1_ = vec3(a0_1.zw, h_1.y);
    p2_ = vec3(a1_1.xy, h_1.z);
    p3_ = vec3(a1_1.zw, h_1.w);
    vec3 _e158 = p0_;
    vec3 _e159 = p0_;
    vec3 _e161 = p1_;
    vec3 _e162 = p1_;
    vec3 _e164 = p2_;
    vec3 _e165 = p2_;
    vec3 _e167 = p3_;
    vec3 _e168 = p3_;
    vec4 _e171 = taylorInvSqrt(vec4(dot(_e158, _e159), dot(_e161, _e162), dot(_e164, _e165), dot(_e167, _e168)));
    vec3 _e172 = p0_;
    p0_ = (_e172 * _e171.x);
    vec3 _e175 = p1_;
    p1_ = (_e175 * _e171.y);
    vec3 _e178 = p2_;
    p2_ = (_e178 * _e171.z);
    vec3 _e181 = p3_;
    p3_ = (_e181 * _e171.w);
    vec4 m_1 = max((vec4(0.6) - vec4(dot(x0_1, x0_1), dot(x1_1, x1_1), dot(x2_1, x2_1), dot(x3_1, x3_1))), vec4(0.0));
    vec4 m2_ = (m_1 * m_1);
    vec4 m4_ = (m2_ * m2_);
    vec3 _e197 = p0_;
    vec3 _e199 = p1_;
    vec3 _e201 = p2_;
    vec3 _e203 = p3_;
    vec4 pdotx = vec4(dot(_e197, x0_1), dot(_e199, x1_1), dot(_e201, x2_1), dot(_e203, x3_1));
    vec4 t_8 = ((m2_ * m_1) * pdotx);
    vec3 _e209 = p0_;
    vec3 _e212 = p1_;
    vec3 _e216 = p2_;
    vec3 _e220 = p3_;
    vec3 grad = (((((m4_.x * _e209) + (m4_.y * _e212)) + (m4_.z * _e216)) + (m4_.w * _e220)) - (8.0 * ((((t_8.x * x0_1) + (t_8.y * x1_1)) + (t_8.z * x2_1)) + (t_8.w * x3_1))));
    return (42.0 * vec4(grad, dot(m4_, pdotx)));
}

vec3 palette(float u, float w) {
    float lod = log2(max((w * float(uvec2(textureSize(paletteTex, 0).xy).x)), 0.0001));
    vec4 _e15 = vfxTextureLod(paletteTex, vec2(vec2(u, 0.5)), lod);
    return _e15.xyz;
}

vec3 backdrop(vec2 p_2, float fwIn) {
    int _e4 = _group_0_binding_0_fs.backdropMode;
    if ((_e4 == 0)) {
        return vec3(0.0);
    }
    float _e11 = _group_0_binding_0_fs.backdropScale;
    vec2 q_2 = (p_2 / vec2(max(_e11, 0.001)));
    float _e18 = _group_0_binding_0_fs.backdropScale;
    float fw_1 = clamp((fwIn / max(_e18, 0.001)), 0.0001, 4.0);
    float _e29 = _group_0_binding_0_fs.backdropOffset;
    vec3 n_3 = vec3((q_2 * 0.3), _e29);
    vec4 _e31 = snoiseD(n_3);
    vec4 _e42 = snoiseD(((n_3 * vec3(2.1, 2.1, 1.3)) + vec3(17.3, 5.1, 9.7)));
    vec2 dir = vec2(0.155562, -0.155562);
    float _e57 = _group_0_binding_0_fs.backdropOffset;
    float h_2 = ((dot(q_2, dir) + ((_e31.w + (0.25 * _e42.w)) * 0.32)) + (_e57 * 0.05));
    float uP = fract(h_2);
    float gu = length((dir + (((_e31.xy + (0.525 * _e42.xy)) * 0.32) * 0.3)));
    float _e76 = _group_0_binding_0_fs.backdropSoftness;
    float sf = clamp(_e76, 0.0, 1.0);
    float shares = ((3.0 * sf) / (1.0 + ((2.0 * sf) * sqrt(sf))));
    int _e92 = _group_0_binding_0_fs.paletteSize;
    float soft_2 = ((1.0 * shares) / float(max(_e92, 2)));
    vec3 _e99 = palette(uP, max((fw_1 * gu), soft_2));
    return _e99;
}

vec3 backdropHit(vec3 p_3, vec3 d) {
    float dz_1 = min(d.z, -0.0001);
    float _e7 = _group_0_binding_0_fs.backdropDistance;
    float t_9 = ((d.z < -0.0001) ? ((-(_e7) - p_3.z) / dz_1) : -1.0);
    return vec3((p_3.xy + (d.xy * t_9)), t_9);
}

float boxLight(vec3 d_1, vec3 cIn, vec2 halfSize, float soft) {
    vec3 c_4 = normalize(cIn);
    float k_2 = dot(d_1, c_4);
    if ((k_2 <= 0.0)) {
        return 0.0;
    }
    vec3 uAxis = normalize(cross(vec3(0.0, 1.0, 0.0), c_4));
    vec3 vAxis = cross(c_4, uAxis);
    vec2 q_3 = abs((vec2(dot(d_1, uAxis), dot(d_1, vAxis)) / vec2(k_2)));
    vec2 s_4 = max((soft * halfSize), vec2(0.001));
    vec2 e_3 = smoothstep((halfSize + s_4), (halfSize - s_4), q_3);
    return (e_3.x * e_3.y);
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
    float l_4 = (((_e16 + _e24) + (0.6 * _e33)) + _e44);
    float _e48 = _group_0_binding_0_fs.lightIntensity;
    return vec3((l_4 * _e48));
}

vec3 radiance(vec3 p_4, vec3 d_3, float rough, float fw) {
    vec3 col = vec3(0.0);
    bool local_3 = false;
    float _e6 = _group_0_binding_0_fs.lightSoftness;
    vec3 _e10 = lights(d_3, max(_e6, (rough * 0.6)));
    col = _e10;
    int _e14 = _group_0_binding_0_fs.backdropMode;
    if ((_e14 != 0)) {
        local_3 = (d_3.z < -0.0001);
    } else {
        local_3 = false;
    }
    bool _e23 = local_3;
    if (_e23) {
        float _e26 = _group_0_binding_0_fs.backdropDistance;
        float t_10 = ((-(_e26) - p_4.z) / d_3.z);
        if ((t_10 > 0.0)) {
            vec3 _e42 = backdrop((p_4.xy + (d_3.xy * t_10)), (fw + ((rough * 0.35) * t_10)));
            col = _e42;
        }
    }
    vec3 _e43 = col;
    return _e43;
}

vec4 heat(float n) {
    vec3 c_1 = vec3(0.0);
    float x_7 = clamp((n / 64.0), 0.0, 5.0);
    c_1 = mix(vec3(0.0), vec3(0.0, 0.0, 1.0), clamp(x_7, 0.0, 1.0));
    vec3 _e17 = c_1;
    c_1 = mix(_e17, vec3(0.0, 1.0, 0.0), clamp((x_7 - 1.0), 0.0, 1.0));
    vec3 _e28 = c_1;
    c_1 = mix(_e28, vec3(1.0, 1.0, 0.0), clamp((x_7 - 2.0), 0.0, 1.0));
    vec3 _e39 = c_1;
    c_1 = mix(_e39, vec3(1.0, 0.0, 0.0), clamp((x_7 - 3.0), 0.0, 1.0));
    vec3 _e50 = c_1;
    c_1 = mix(_e50, vec3(1.0), clamp((x_7 - 4.0), 0.0, 1.0));
    vec3 _e59 = c_1;
    return vec4(_e59, 1.0);
}

uvec3 pcg3d(uvec3 vIn) {
    uvec3 v_2 = uvec3(0u);
    v_2 = ((vIn * 1664525u) + uvec3(1013904223u));
    uint _e8 = v_2.x;
    uint _e10 = v_2.y;
    uint _e12 = v_2.z;
    v_2.x = (_e8 + (_e10 * _e12));
    uint _e16 = v_2.y;
    uint _e18 = v_2.z;
    uint _e20 = v_2.x;
    v_2.y = (_e16 + (_e18 * _e20));
    uint _e24 = v_2.z;
    uint _e26 = v_2.x;
    uint _e28 = v_2.y;
    v_2.z = (_e24 + (_e26 * _e28));
    uvec3 _e31 = v_2;
    uvec3 _e32 = v_2;
    v_2 = (_e31 ^ (_e32 >> uvec3(16u)));
    uint _e38 = v_2.x;
    uint _e40 = v_2.y;
    uint _e42 = v_2.z;
    v_2.x = (_e38 + (_e40 * _e42));
    uint _e46 = v_2.y;
    uint _e48 = v_2.z;
    uint _e50 = v_2.x;
    v_2.y = (_e46 + (_e48 * _e50));
    uint _e54 = v_2.z;
    uint _e56 = v_2.x;
    uint _e58 = v_2.y;
    v_2.z = (_e54 + (_e56 * _e58));
    uvec3 _e61 = v_2;
    return _e61;
}

vec4 hash4_(uvec3 v_3) {
    uint _e3 = _group_0_binding_0_fs.seed;
    uint _e6 = _group_0_binding_0_fs.seed;
    uint _e11 = _group_0_binding_0_fs.seed;
    uvec3 _e16 = pcg3d((v_3 ^ uvec3(_e3, (_e6 * 7u), (_e11 * 13u))));
    uint w_2 = (((_e16.x ^ (_e16.y >> 11u)) ^ (_e16.z << 7u)) * 747796405u);
    return (vec4(vec3(_e16), float((w_2 ^ (w_2 >> 16u)))) * 2.3283064e-10);
}

float sphereId(int i_2) {
    vec4 _e5 = hash4_(uvec3(uint(i_2), 977u, 31u));
    return (_e5.w * 251.0);
}

float filmThickness(vec3 l, float id) {
    float _e4 = _group_0_binding_0_fs.drain;
    float g_4 = max((1.0 - (_e4 * l.y)), 0.05);
    float _e13 = _group_0_binding_0_fs.swirlScale;
    float _e21 = _group_0_binding_0_fs.swirlOffset;
    vec3 q_4 = ((l * _e13) + vec3((id * 1.37), ((id * 0.71) - _e21), (id * 2.13)));
    float _e29 = _group_0_binding_0_fs.swirlOffset;
    float _e36 = snoise((q_4 + vec3(0.0, 0.0, (_e29 * 0.5))));
    float _e44 = snoise(((q_4 * 2.3) + vec3(11.7)));
    float n_4 = ((0.7 * _e36) + (0.3 * _e44));
    float _e50 = _group_0_binding_0_fs.thickness;
    float _e54 = _group_0_binding_0_fs.thicknessVariation;
    return ((_e50 * g_4) * max((1.0 + (_e54 * n_4)), 0.05));
}

float plainFilm(float c_2) {
    float f = (0.02 + (0.98 * pow((1.0 - c_2), 5.0)));
    return ((2.0 * f) / (1.0 + f));
}

vec2 planeStep(vec3 dp, vec3 dd, vec3 dV, float dz, float t) {
    float dt = (-((dp.z + (dd.z * t))) / dz);
    return ((dp.xy + (dd.xy * t)) + (dV.xy * dt));
}

vec3 reflected(vec3 R, vec3 pV, vec3 dV_1, vec3 dpx, vec3 dpy, vec3 ddx, vec3 ddy) {
    bool local_4 = false;
    bool local_5 = false;
    bool local_6 = false;
    bool local_7 = false;
    bool local_8 = false;
    vec3 env = vec3(0.0);
    int _e9 = _group_0_binding_0_fs.backdropMode;
    if ((_e9 != 0)) {
        local_4 = (dV_1.z < -0.0001);
    } else {
        local_4 = false;
    }
    bool behind = local_4;
    float _e21 = _group_0_binding_0_fs.backdropAround;
    if ((_e21 > 0.5)) {
        int _e28 = _group_0_binding_0_fs.backdropMode;
        local_5 = (_e28 != 0);
    } else {
        local_5 = false;
    }
    bool _e32 = local_5;
    if (_e32) {
        local_6 = !(behind);
    } else {
        local_6 = false;
    }
    bool front = local_6;
    float dz_2 = (behind ? dV_1.z : max(dV_1.z, 0.0001));
    float _e45 = _group_0_binding_0_fs.backdropDistance;
    float _e48 = _group_0_binding_0_fs.backdropDistance;
    float t_11 = (((behind ? -(_e48) : _e45) - pV.z) / dz_2);
    vec2 q_5 = (pV.xy + (dV_1.xy * t_11));
    if (!(front)) {
        if (behind) {
            local_8 = (t_11 > 0.0);
        } else {
            local_8 = false;
        }
        bool _e66 = local_8;
        local_7 = _e66;
    } else {
        local_7 = true;
    }
    bool hit = local_7;
    if (hit) {
        vec2 _e72 = planeStep(dpx, ddx, dV_1, dz_2, t_11);
        vec2 _e74 = planeStep(dpy, ddy, dV_1, dz_2, t_11);
        vec2 fw_2 = (abs(_e72) + abs(_e74));
        vec3 _e78 = backdrop(q_5, length(fw_2));
        env = _e78;
    }
    float _e81 = _group_0_binding_0_fs.lightSoftness;
    vec3 _e82 = lights(dV_1, _e81);
    vec3 glint = ((min(R, vec3(0.05)) * 8.0) * _e82);
    if (front) {
        vec3 _e89 = env;
        return ((R * _e89) + glint);
    }
    float _e94 = _group_0_binding_0_fs.lightIntensity;
    float sky = ((_e94 * 0.35) * (0.3 + (0.7 * smoothstep(-0.7, 0.9, dV_1.y))));
    if (behind) {
        vec3 _e106 = env;
        return ((R * (hit ? _e106 : _e82)) + (R * sky));
    }
    return (glint + (R * sky));
}

float borderLine(float e, float fp) {
    float _e4 = _group_0_binding_0_fs.borderWidth;
    float c_5 = (_e4 * 0.22);
    float w_3 = max(c_5, (0.5 * fp));
    float s_5 = max((0.4 * c_5), (0.5 * fp));
    return ((c_5 / w_3) * (1.0 - smoothstep((w_3 - s_5), (w_3 + s_5), e)));
}

void addFilm(vec3 pIn, vec3 nIn, vec3 center, float id_1, float outer, bool entering, float cover, float edge, float curv) {
    vec3 p_5 = vec3(0.0);
    vec3 n_1 = vec3(0.0);
    float _e12 = _group_0_binding_0_fs.cellSize;
    vec3 l_5 = ((pIn - center) / vec3(_e12));
    p_5 = pIn;
    n_1 = nIn;
    bool _e18 = warpOn;
    if (_e18) {
        vec3 _e20 = roReal;
        vec3 _e22 = rdReal;
        vec3 _e24 = ro;
        vec3 _e27 = rd;
        float _e30 = warpL;
        p_5 = (_e20 + (_e22 * (dot((pIn - _e24), _e27) / _e30)));
        float _e36 = _group_0_binding_0_fs.warpK;
        vec3 _e38 = warpG;
        vec3 _e40 = warpG;
        vec3 _e44 = warpZ;
        vec3 _e46 = warpZ;
        n_1 = normalize((nIn + (_e36 * ((_e38 * dot(_e40, nIn)) + (_e44 * dot(_e46, nIn))))));
    }
    int _e54 = nFound;
    if ((_e54 < 4)) {
        int _e59 = nFound;
        vec3 _e61 = p_5;
        vec3 _e62 = n_1;
        found[_e59] = Film(_e61, _e62, l_5, id_1, outer, cover, edge, curv, entering);
        int _e66 = nFound;
        nFound = (_e66 + 1);
    }
    int _e69 = films;
    if ((_e69 == 0)) {
        firstId = id_1;
    }
    if (entering) {
        float _e74 = through;
        float _e77 = _group_0_binding_0_fs.opacity;
        through = (_e74 * (1.0 - (_e77 * cover)));
    }
    int _e84 = films;
    films = (_e84 + 1);
    return;
}

void shadeFilm(Film film) {
    float th = 0.0;
    float white = 0.0;
    vec3 R_1 = vec3(0.0);
    bool local_9 = false;
    vec3 p_6 = film.p;
    vec3 n_5 = film.n;
    float cover_2 = film.cover;
    float edge_2 = film.edge;
    float _e7 = filmThickness(film.l, film.id);
    th = _e7;
    vec3 _e10 = rd;
    bool back = (dot(n_5, _e10) > 0.0);
    vec3 nf = (back ? -(n_5) : n_5);
    vec3 _e17 = rd;
    float cosI = clamp(-(dot(_e17, nf)), 0.0, 1.0);
    vec3 _e24 = ro;
    vec3 _e27 = rd;
    float dist = dot((p_6 - _e24), _e27);
    float _e33 = _group_0_binding_0_fs.borderWidth;
    if ((edge_2 < _e33)) {
        float _e36 = pixCone;
        vec3 _e38 = ro;
        float fp_1 = ((_e36 * length((p_6 - _e38))) / max(cosI, 0.25));
        float _e47 = _group_0_binding_0_fs.borderWidth;
        float f_1 = (1.0 - (edge_2 / _e47));
        float _e51 = th;
        float _e54 = _group_0_binding_0_fs.borderThickness;
        th = min((_e51 + ((_e54 * f_1) * f_1)), 1500.0);
        float _e62 = _group_0_binding_0_fs.borderHighlight;
        float _e63 = borderLine(edge_2, fp_1);
        white = (_e62 * _e63);
    }
    float _e67 = _group_0_binding_0_fs.rimCos;
    float cosR = max(cosI, _e67);
    float _e69 = plainFilm(cosR);
    float _e73 = th;
    vec4 _e78 = vfxTextureLod(filmLut, vec2(vec2((_e73 / 1500.0), cosR)), 0.0);
    float _e82 = _group_0_binding_0_fs.iridescence;
    R_1 = mix(vec3(_e69), _e78.xyz, _e82);
    vec3 _e85 = R_1;
    R_1 = ((min(_e85, vec3(0.2)) * mix(0.35, 1.0, film.outer)) * cover_2);
    vec3 _e96 = rd;
    vec3 rv = reflect(_e96, nf);
    vec3 _e99 = rd;
    float rn = min(dot(_e99, nf), -0.001);
    float k_3 = (back ? -(film.curv) : film.curv);
    vec3 _e108 = rdDx;
    vec3 _e110 = rd;
    vec3 _e112 = rdDx;
    vec3 dpx_1 = (dist * (_e108 - (_e110 * (dot(_e112, nf) / rn))));
    vec3 _e119 = rdDy;
    vec3 _e121 = rd;
    vec3 _e123 = rdDy;
    vec3 dpy_1 = (dist * (_e119 - (_e121 * (dot(_e123, nf) / rn))));
    vec3 dnx = (k_3 * dpx_1);
    vec3 dny = (k_3 * dpy_1);
    vec3 _e132 = rdDx;
    vec3 _e134 = rdDx;
    vec3 _e137 = rd;
    vec3 drx = (_e132 - (2.0 * (((dot(_e134, nf) + dot(_e137, dnx)) * nf) + (rn * dnx))));
    vec3 _e147 = rdDy;
    vec3 _e149 = rdDy;
    vec3 _e152 = rd;
    vec3 dry = (_e147 - (2.0 * (((dot(_e149, nf) + dot(_e152, dny)) * nf) + (rn * dny))));
    vec3 _e161 = R_1;
    mat3x3 _e164 = _group_0_binding_0_fs.viewRot;
    mat3x3 _e168 = _group_0_binding_0_fs.viewRot;
    mat3x3 _e172 = _group_0_binding_0_fs.viewRot;
    mat3x3 _e176 = _group_0_binding_0_fs.viewRot;
    mat3x3 _e180 = _group_0_binding_0_fs.viewRot;
    mat3x3 _e184 = _group_0_binding_0_fs.viewRot;
    vec3 _e186 = reflected(_e161, (_e164 * p_6), (_e168 * rv), (_e172 * dpx_1), (_e176 * dpy_1), (_e180 * drx), (_e184 * dry));
    float _e189 = _group_0_binding_0_fs.reflection;
    vec3 refl = (_e186 * _e189);
    vec3 _e192 = col_1;
    vec3 _e194 = remain;
    col_1 = (_e192 + ((_e194 * refl) / (vec3(1.0) + refl)));
    vec3 _e201 = R_1;
    vec3 T = (vec3(1.0) - _e201);
    float _e207 = _group_0_binding_0_fs.tintStrength;
    float kt = ((1.0 - exp(((-(_e207) * 0.03) / max((cosI * cosI), 0.1)))) * cover_2);
    vec3 _e220 = col_1;
    vec3 _e222 = remain;
    vec3 _e227 = _group_0_binding_0_fs.tint;
    col_1 = (_e220 + (((_e222 * T) * kt) * _e227));
    vec3 _e231 = remain;
    remain = (_e231 * (T * (1.0 - kt)));
    float _e236 = white;
    if ((_e236 > 0.0)) {
        float _e239 = white;
        float a_1 = (clamp(_e239, 0.0, 1.0) * cover_2);
        vec3 _e245 = col_1;
        vec3 _e247 = remain;
        float _e251 = _group_0_binding_0_fs.lightIntensity;
        col_1 = (_e245 + ((_e247 * a_1) * (0.3 + (0.55 * _e251))));
        vec3 _e259 = remain;
        remain = (_e259 * (1.0 - a_1));
    }
    if (film.entering) {
        float _e268 = _group_0_binding_0_fs.opacity;
        local_9 = (_e268 > 0.0);
    } else {
        local_9 = false;
    }
    bool _e272 = local_9;
    if (_e272) {
        mat3x3 _e275 = _group_0_binding_0_fs.viewRot;
        vec3 nV = (_e275 * n_5);
        float wrap = clamp(((dot(nV, vec3(-0.4617571, 0.69263566, 0.5541085)) + 0.5) / 1.5), 0.0, 1.0);
        float rim = pow((1.0 - cosI), 3.0);
        float _e295 = _group_0_binding_0_fs.lightIntensity;
        float li = (0.35 + (0.5 * _e295));
        vec3 _e302 = _group_0_binding_0_fs.bodyColor;
        vec3 body = (((_e302 * li) * (0.25 + ((0.85 * wrap) * wrap))) + (((rim * 0.2) * li) * vec3(0.8, 0.9, 1.0)));
        float _e321 = _group_0_binding_0_fs.opacity;
        float o = (_e321 * cover_2);
        vec3 _e324 = col_1;
        vec3 _e326 = remain;
        col_1 = (_e324 + ((_e326 * o) * body));
        vec3 _e331 = remain;
        remain = (_e331 * (1.0 - o));
        return;
    } else {
        return;
    }
}

void shadeFilms() {
    int i_3 = 0;
    vec3 roWalk = ro;
    vec3 rdWalk = rd;
    bool _e5 = warpOn;
    if (_e5) {
        vec3 _e8 = roReal;
        ro = _e8;
        vec3 _e11 = rdReal;
        rd = _e11;
    }
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e26 = i_3;
            i_3 = (_e26 + 1);
        }
        loop_init = false;
        int _e14 = i_3;
        if ((_e14 < 4)) {
        } else {
            break;
        }
        {
            int _e17 = i_3;
            int _e19 = nFound;
            if ((_e17 >= _e19)) {
                break;
            }
            int _e22 = i_3;
            Film _e24 = found[_e22];
            shadeFilm(_e24);
        }
    }
    nFound = 0;
    ro = roWalk;
    rd = rdWalk;
    return;
}

vec3 fillOutline(float t_1) {
    float _e2 = fillT0_;
    float _e5 = fillDt;
    float x_8 = clamp(((t_1 - _e2) / _e5), 0.0, 8.0);
    int i_14 = min(int(x_8), 7);
    vec3 _e15 = fillKnot[i_14];
    vec3 _e20 = fillKnot[(i_14 + 1)];
    return mix(_e15, _e20, (x_8 - float(i_14)));
}

ivec2 texel(int i_4) {
    return ivec2((i_4 % 1024), (i_4 / 1024));
}

void loadCell(ivec3 C, float t0_, float t1_, bool loadAll) {
    bool local_10 = false;
    vec4 idx = vec4(0.0);
    int j = 0;
    bool local_11 = false;
    bool local_12 = false;
    bool local_13 = false;
    nCand = 0;
    if (!(any(lessThan(C, ivec3(0))))) {
        ivec3 _e15 = _group_0_binding_0_fs.gridDims;
        local_10 = any(greaterThanEqual(C, _e15));
    } else {
        local_10 = true;
    }
    bool _e19 = local_10;
    if (_e19) {
        return;
    }
    int _e25 = _group_0_binding_0_fs.gridDims.x;
    int _e30 = _group_0_binding_0_fs.gridDims.y;
    ivec2 _e36 = texel((C.x + (_e25 * (C.y + (_e30 * C.z)))));
    vec4 head = vfxTexelFetch(cellTex, _e36, 0);
    float _e40 = cost;
    cost = (_e40 + 1.0);
    int off = int(head.x);
    int count = min(int(head.y), 24);
    bool loop_init_1 = true;
    while(true) {
        if (!loop_init_1) {
            int _e199 = j;
            j = (_e199 + 1);
        }
        loop_init_1 = false;
        int _e54 = j;
        if ((_e54 < 24)) {
        } else {
            break;
        }
        {
            int _e57 = j;
            if ((_e57 >= count)) {
                break;
            }
            int _e59 = j;
            int e_4 = (off + _e59);
            int _e61 = j;
            if (!((_e61 == 0))) {
                local_11 = ((e_4 & 3) == 0);
            } else {
                local_11 = true;
            }
            bool _e72 = local_11;
            if (_e72) {
                ivec2 _e76 = texel((e_4 >> 2u));
                vec4 _e78 = vfxTexelFetch(indexTex, _e76, 0);
                idx = _e78;
                float _e80 = cost;
                cost = (_e80 + 1.0);
            }
            float _e86 = idx[(e_4 & 3)];
            int i_15 = int(_e86);
            ivec2 _e89 = texel(i_15);
            vec4 sph = vfxTexelFetch(sphereTex, _e89, 0);
            float _e93 = cost;
            cost = (_e93 + 1.0);
            bool _e97 = warpOn;
            if (_e97) {
                float _e101 = warpA0_;
                vec2 _e103 = warpGrad;
                local_12 = ((_e101 + dot(_e103, sph.xy)) > (0.5 * sph.w));
            } else {
                local_12 = false;
            }
            bool _e112 = local_12;
            if (_e112) {
                continue;
            }
            vec3 _e114 = ro;
            vec3 oc = (_e114 - sph.xyz);
            vec3 _e118 = rd;
            vec2 bk = vec2((2.0 * dot(_e118, oc)), (dot(oc, oc) - (sph.w * sph.w)));
            if (loadAll) {
                int _e130 = nCand;
                cand[_e130] = sph;
                int _e134 = nCand;
                float _e136 = sphereId(i_15);
                candId[_e134] = _e136;
                int _e139 = nCand;
                candBK[_e139] = bk;
                int _e143 = nCand;
                nCand = (_e143 + 1);
                continue;
            }
            float _e151 = _group_0_binding_0_fs.fillG;
            bool _e153 = fillOn;
            float disc = ((bk.x * bk.x) - (4.0 * (bk.y - (_e153 ? _e151 : 0.0))));
            if ((disc <= 0.0)) {
                continue;
            }
            vec2 hit_1 = (0.5 * (vec2(-(bk.x)) + (vec2(-1.0, 1.0) * sqrt(disc))));
            if ((hit_1.x < t1_)) {
                local_13 = (hit_1.y > t0_);
            } else {
                local_13 = false;
            }
            bool _e180 = local_13;
            if (_e180) {
                int _e183 = nCand;
                cand[_e183] = sph;
                int _e187 = nCand;
                float _e189 = sphereId(i_15);
                candId[_e187] = _e189;
                int _e192 = nCand;
                candBK[_e192] = bk;
                int _e196 = nCand;
                nCand = (_e196 + 1);
            }
        }
    }
    return;
}

void nearWall(inout float e_1, vec3 q, vec4 own, float powI, vec4 s_1) {
    vec3 dc = (s_1.xyz - own.xyz);
    float d2_ = dot(dc, dc);
    if ((d2_ < 1e-12)) {
        return;
    }
    vec3 m_2 = (q - s_1.xyz);
    float ri = inversesqrt(d2_);
    float _e14 = e_1;
    e_1 = min(_e14, ((((dot(m_2, m_2) - (s_1.w * s_1.w)) - powI) * 0.5) * ri));
    return;
}

float borderDist(vec3 q_1, vec4 own_1) {
    bool local_14 = false;
    float e_2 = 1e30;
    vec4 idx_1 = vec4(0.0);
    int j_1 = 0;
    bool local_15 = false;
    bool local_16 = false;
    vec3 _e4 = _group_0_binding_0_fs.edgeOrigin;
    float _e8 = _group_0_binding_0_fs.edgeCell;
    ivec3 C_4 = ivec3(floor(((q_1 - _e4) / vec3(_e8))));
    if (!(any(lessThan(C_4, ivec3(0))))) {
        ivec3 _e22 = _group_0_binding_0_fs.edgeDims;
        local_14 = any(greaterThanEqual(C_4, _e22));
    } else {
        local_14 = true;
    }
    bool _e26 = local_14;
    if (_e26) {
        return 1e30;
    }
    int _e33 = _group_0_binding_0_fs.edgeDims.x;
    int _e38 = _group_0_binding_0_fs.edgeDims.y;
    ivec2 _e44 = texel((C_4.x + (_e33 * (C_4.y + (_e38 * C_4.z)))));
    vec4 head_1 = vfxTexelFetch(edgeCellTex, _e44, 0);
    float _e48 = cost;
    cost = (_e48 + 1.0);
    int off_1 = int(head_1.x);
    int count_1 = min(int(head_1.y), 24);
    vec3 mo = (q_1 - own_1.xyz);
    float powI_1 = (dot(mo, mo) - (own_1.w * own_1.w));
    bool loop_init_2 = true;
    while(true) {
        if (!loop_init_2) {
            int _e131 = j_1;
            j_1 = (_e131 + 1);
        }
        loop_init_2 = false;
        int _e71 = j_1;
        if ((_e71 < 24)) {
        } else {
            break;
        }
        {
            int _e74 = j_1;
            if ((_e74 >= count_1)) {
                break;
            }
            int _e76 = j_1;
            int k_4 = (off_1 + _e76);
            int _e78 = j_1;
            if (!((_e78 == 0))) {
                local_15 = ((k_4 & 3) == 0);
            } else {
                local_15 = true;
            }
            bool _e89 = local_15;
            if (_e89) {
                ivec2 _e93 = texel((k_4 >> 2u));
                vec4 _e95 = vfxTexelFetch(edgeIndexTex, _e93, 0);
                idx_1 = _e95;
                float _e97 = cost;
                cost = (_e97 + 1.0);
            }
            float _e103 = idx_1[(k_4 & 3)];
            int i_16 = int(_e103);
            ivec2 _e106 = texel(i_16);
            vec4 sph_1 = vfxTexelFetch(sphereTex, _e106, 0);
            float _e110 = cost;
            cost = (_e110 + 1.0);
            bool _e114 = warpOn;
            if (_e114) {
                float _e118 = warpA0_;
                vec2 _e120 = warpGrad;
                local_16 = ((_e118 + dot(_e120, sph_1.xy)) > (0.5 * sph_1.w));
            } else {
                local_16 = false;
            }
            bool _e129 = local_16;
            if (_e129) {
                continue;
            }
            nearWall(e_2, q_1, own_1, powI_1, sph_1);
        }
    }
    float _e133 = e_2;
    return max(_e133, 0.0);
}

vec4 fillField(float t_2) {
    float _e3 = ro.z;
    float _e6 = rd.z;
    float zt = (_e3 + (_e6 * t_2));
    float _e12 = _group_0_binding_0_fs.halfDepth;
    float dz_3 = (abs(zt) - _e12);
    vec3 _e14 = fillOutline(t_2);
    vec3 grad_1 = ((_e14.x > dz_3) ? vec3(_e14.yz, 0.0) : vec3(0.0, 0.0, ((zt >= 0.0) ? 1.0 : -1.0)));
    return vec4(max(_e14.x, dz_3), grad_1);
}

float fillAt(float t_3) {
    float _e3 = _group_0_binding_0_fs.fillG;
    vec4 _e4 = fillField(t_3);
    float _e9 = _group_0_binding_0_fs.fillDepth;
    return (_e3 * smoothstep(0.0, 1.0, (-(_e4.x) / _e9)));
}

void sphereFilm(int i_5, float t_4, bool entering_1, float cover_1) {
    vec3 n_2 = vec3(0.0);
    bool local_17 = false;
    float edge_1 = 1e30;
    vec3 _e5 = ro;
    vec3 _e7 = rd;
    vec3 p_7 = (_e5 + (_e7 * t_4));
    vec4 _e12 = cand[i_5];
    float _e18 = cand[i_5].w;
    n_2 = ((p_7 - _e12.xyz) / vec3(_e18));
    bool _e23 = fillOn;
    if (_e23) {
        vec4 _e24 = fillField(t_4);
        if ((_e24.x < 0.0)) {
            float _e33 = _group_0_binding_0_fs.fillDepth;
            local_17 = (_e24.x > -(_e33));
        } else {
            local_17 = false;
        }
        bool _e37 = local_17;
        if (_e37) {
            float _e42 = _group_0_binding_0_fs.fillDepth;
            float q_6 = (-(_e24.x) / _e42);
            vec4 _e46 = cand[i_5];
            float _e56 = _group_0_binding_0_fs.fillG;
            float _e60 = _group_0_binding_0_fs.fillDepth;
            n_2 = normalize(((p_7 - _e46.xyz) + (((((3.0 * q_6) * (1.0 - q_6)) * _e56) / _e60) * _e24.yzw)));
        }
    }
    float _e70 = _group_0_binding_0_fs.borderWidth;
    if ((_e70 > 0.0)) {
        vec4 _e75 = cand[i_5];
        float _e76 = borderDist(p_7, _e75);
        edge_1 = _e76;
    }
    vec3 _e77 = n_2;
    vec4 _e80 = cand[i_5];
    float _e84 = candId[i_5];
    float _e86 = edge_1;
    float _e90 = cand[i_5].w;
    addFilm(p_7, _e77, _e80.xyz, _e84, 1.0, entering_1, cover_1, _e86, (1.0 / _e90));
    return;
}

void segmentFilms(float t0_1, float t1_1, float cone, int layers, bool first) {
    int own_2 = 0;
    float lo = 0.0;
    int i_6 = 1;
    bool local_18 = false;
    bool local_19 = false;
    float g0_ = 0.0;
    float gB = 0.0;
    bool local_20 = false;
    float ta = 0.0;
    int guard = 0;
    bool local_21 = false;
    bool local_22 = false;
    float ts = 0.0;
    int next = 0;
    int j_2 = 0;
    bool local_23 = false;
    bool local_24 = false;
    bool local_25 = false;
    bool local_26 = false;
    bool local_27 = false;
    bool local_28 = false;
    bool local_29 = false;
    bool local_30 = false;
    int n_6 = nCand;
    float _e12 = candBK[0].x;
    float _e17 = candBK[0].y;
    lo = ((_e12 * t0_1) + _e17);
    bool loop_init_3 = true;
    while(true) {
        if (!loop_init_3) {
            int _e65 = i_6;
            i_6 = (_e65 + 1);
        }
        loop_init_3 = false;
        int _e22 = i_6;
        if ((_e22 < 24)) {
        } else {
            break;
        }
        {
            int _e25 = i_6;
            if ((_e25 >= n_6)) {
                break;
            }
            int _e28 = i_6;
            float _e31 = candBK[_e28].x;
            int _e34 = i_6;
            float _e37 = candBK[_e34].y;
            float l_6 = ((_e31 * t0_1) + _e37);
            float _e39 = lo;
            if (!((l_6 < _e39))) {
                float _e44 = lo;
                if ((l_6 == _e44)) {
                    int _e49 = i_6;
                    float _e52 = candBK[_e49].x;
                    int _e54 = own_2;
                    float _e57 = candBK[_e54].x;
                    local_19 = (_e52 < _e57);
                } else {
                    local_19 = false;
                }
                bool _e60 = local_19;
                local_18 = _e60;
            } else {
                local_18 = true;
            }
            bool _e62 = local_18;
            if (_e62) {
                lo = l_6;
                int _e63 = i_6;
                own_2 = _e63;
            }
        }
    }
    int _e68 = own_2;
    segOwn = _e68;
    bool _e74 = fillOn;
    if (_e74) {
        local_20 = (n_6 > 0);
    } else {
        local_20 = false;
    }
    bool _e80 = local_20;
    if (_e80) {
        float _e81 = fillAt(t0_1);
        g0_ = _e81;
        float _e82 = fillAt(t1_1);
        float _e83 = g0_;
        gB = ((_e82 - _e83) / max((t1_1 - t0_1), 1e-6));
    }
    ta = t0_1;
    bool loop_init_4 = true;
    while(true) {
        if (!loop_init_4) {
            int _e340 = guard;
            guard = (_e340 + 1);
        }
        loop_init_4 = false;
        int _e92 = guard;
        if ((_e92 <= 24)) {
        } else {
            break;
        }
        {
            shadeFilms();
            if ((n_6 == 0)) {
                sphereInside = false;
                return;
            }
            if (first) {
                int _e101 = guard;
                local_21 = (_e101 == 0);
            } else {
                local_21 = false;
            }
            bool _e105 = local_21;
            if (_e105) {
                float _e108 = lo;
                float _e110 = g0_;
                sphereInside = ((((t0_1 * t0_1) + _e108) - _e110) < 0.0);
                bool _e115 = sphereInside;
                if (_e115) {
                    bool _e119 = capOn;
                    local_22 = _e119;
                } else {
                    local_22 = false;
                }
                bool _e121 = local_22;
                if (_e121) {
                    vec3 _e123 = ro;
                    vec3 _e125 = rd;
                    vec3 _e129 = capN;
                    int _e131 = own_2;
                    vec4 _e133 = cand[_e131];
                    int _e136 = own_2;
                    float _e138 = candId[_e136];
                    addFilm((_e123 + (_e125 * t0_1)), _e129, _e133.xyz, _e138, 1.0, true, 1.0, 1e30, 0.0);
                }
            }
            int _e145 = films;
            if ((_e145 >= layers)) {
                return;
            }
            int _e148 = own_2;
            vec2 bo = candBK[_e148];
            ts = 1e30;
            next = -1;
            j_2 = 0;
            bool loop_init_5 = true;
            while(true) {
                if (!loop_init_5) {
                    int _e182 = j_2;
                    j_2 = (_e182 + 1);
                }
                loop_init_5 = false;
                int _e157 = j_2;
                if ((_e157 < 24)) {
                } else {
                    break;
                }
                {
                    int _e160 = j_2;
                    if ((_e160 >= n_6)) {
                        break;
                    }
                    int _e163 = j_2;
                    vec2 bj = candBK[_e163];
                    if ((bj.x < bo.x)) {
                        float _e176 = ta;
                        float tj = max(((bj.y - bo.y) / (bo.x - bj.x)), _e176);
                        float _e178 = ts;
                        if ((tj < _e178)) {
                            ts = tj;
                            int _e180 = j_2;
                            next = _e180;
                        }
                    }
                }
            }
            float _e184 = ts;
            float tb_3 = min(_e184, t1_1);
            float _e186 = gB;
            float _e187 = g0_;
            float _e188 = gB;
            vec2 bf = (bo - vec2(_e186, (_e187 - (_e188 * t0_1))));
            float disc_1 = ((bf.x * bf.x) - (4.0 * bf.y));
            if ((disc_1 > 0.0)) {
                float hh = sqrt(disc_1);
                float tIn = (0.5 * (-(bf.x) - hh));
                float tOut = (0.5 * (-(bf.x) + hh));
                float cover_3 = clamp(((0.5 * hh) / max((cone * tIn), 1e-6)), 0.0, 1.0);
                bool _e223 = sphereInside;
                if (!(_e223)) {
                    float _e227 = ta;
                    local_23 = (tIn > _e227);
                } else {
                    local_23 = false;
                }
                bool _e230 = local_23;
                if (_e230) {
                    local_24 = (tIn <= tb_3);
                } else {
                    local_24 = false;
                }
                bool _e235 = local_24;
                if (_e235) {
                    local_25 = (tIn > 0.0);
                } else {
                    local_25 = false;
                }
                bool _e241 = local_25;
                if (_e241) {
                    int _e242 = own_2;
                    sphereFilm(_e242, tIn, true, cover_3);
                    sphereInside = true;
                }
                bool _e247 = sphereInside;
                if (_e247) {
                    float _e250 = ta;
                    local_26 = (tOut > _e250);
                } else {
                    local_26 = false;
                }
                bool _e253 = local_26;
                if (_e253) {
                    local_27 = (tOut <= tb_3);
                } else {
                    local_27 = false;
                }
                bool _e258 = local_27;
                if (_e258) {
                    int _e262 = films;
                    local_28 = (_e262 < layers);
                } else {
                    local_28 = false;
                }
                bool _e265 = local_28;
                if (_e265) {
                    int _e266 = own_2;
                    sphereFilm(_e266, tOut, false, cover_3);
                    sphereInside = false;
                }
            }
            int _e270 = next;
            if (!((_e270 < 0))) {
                float _e276 = ts;
                local_29 = (_e276 >= t1_1);
            } else {
                local_29 = true;
            }
            bool _e279 = local_29;
            if (_e279) {
                return;
            }
            bool _e281 = sphereInside;
            if (_e281) {
                int _e285 = films;
                local_30 = (_e285 < layers);
            } else {
                local_30 = false;
            }
            bool _e288 = local_30;
            if (_e288) {
                vec3 _e290 = ro;
                vec3 _e292 = rd;
                float _e293 = ts;
                vec3 p_8 = (_e290 + (_e292 * _e293));
                int _e297 = own_2;
                vec4 _e299 = cand[_e297];
                int _e302 = next;
                vec4 _e304 = cand[_e302];
                vec3 c_6 = (0.5 * (_e299.xyz + _e304.xyz));
                int _e310 = next;
                vec4 _e312 = cand[_e310];
                int _e315 = own_2;
                vec4 _e317 = cand[_e315];
                int _e322 = own_2;
                float _e324 = candId[_e322];
                int _e326 = next;
                float _e328 = candId[_e326];
                addFilm(p_8, normalize((_e312.xyz - _e317.xyz)), c_6, (_e324 + _e328), 0.0, false, 1.0, 1e30, 0.0);
            }
            int _e335 = next;
            own_2 = _e335;
            int _e337 = own_2;
            segOwn = _e337;
            float _e338 = ts;
            ta = _e338;
        }
    }
    return;
}

float fillCut(float num, float den) {
    return ((abs(den) > 1e-7) ? (num / den) : 1e30);
}

void sphereSegment(float t0_2, float t1_2, float cone_1, int layers_1, bool first_1) {
    bool local_31 = false;
    float ta_1 = 0.0;
    int k = 0;
    float tn = 0.0;
    int c_3 = 0;
    bool local_32 = false;
    bool local_33 = false;
    bool local_34 = false;
    bool _e6 = fillOn;
    if (_e6) {
        int _e10 = nCand;
        local_31 = (_e10 > 0);
    } else {
        local_31 = false;
    }
    bool split = local_31;
    float _e17 = _group_0_binding_0_fs.halfDepth;
    float _e20 = _group_0_binding_0_fs.fillDepth;
    float zFull = (_e17 - _e20);
    float _e24 = ro.z;
    float _e28 = rd.z;
    float _e29 = fillCut(-(_e24), _e28);
    float _e32 = ro.z;
    float _e36 = rd.z;
    float _e37 = fillCut((zFull - _e32), _e36);
    float _e41 = ro.z;
    float _e45 = rd.z;
    float _e46 = fillCut((-(zFull) - _e41), _e45);
    vec3 cut = vec3(_e29, _e37, _e46);
    ta_1 = t0_2;
    bool loop_init_6 = true;
    while(true) {
        if (!loop_init_6) {
            int _e119 = k;
            k = (_e119 + 1);
        }
        loop_init_6 = false;
        int _e51 = k;
        if ((_e51 < 12)) {
        } else {
            break;
        }
        {
            tn = t1_2;
            if (split) {
                float _e56 = fillT0_;
                float _e58 = fillDt;
                float _e59 = ta_1;
                float _e61 = fillT0_;
                float _e64 = fillDt;
                tn = min(t1_2, (_e56 + (_e58 * (floor((((_e59 - _e61) / _e64) + 0.001)) + 1.0))));
                c_3 = 0;
                bool loop_init_7 = true;
                while(true) {
                    if (!loop_init_7) {
                        int _e96 = c_3;
                        c_3 = (_e96 + 1);
                    }
                    loop_init_7 = false;
                    int _e76 = c_3;
                    if ((_e76 < 3)) {
                    } else {
                        break;
                    }
                    {
                        int _e79 = c_3;
                        float _e81 = ta_1;
                        if ((cut[_e79] > (_e81 + 1e-5))) {
                            int _e87 = c_3;
                            float _e89 = tn;
                            local_32 = (cut[_e87] < _e89);
                        } else {
                            local_32 = false;
                        }
                        bool _e92 = local_32;
                        if (_e92) {
                            int _e93 = c_3;
                            tn = cut[_e93];
                        }
                    }
                }
            }
            float _e98 = ta_1;
            float _e99 = tn;
            if (first_1) {
                int _e102 = k;
                local_33 = (_e102 == 0);
            } else {
                local_33 = false;
            }
            bool _e106 = local_33;
            segmentFilms(_e98, _e99, cone_1, layers_1, _e106);
            float _e107 = tn;
            if (!((_e107 >= t1_2))) {
                int _e113 = films;
                local_34 = (_e113 >= layers_1);
            } else {
                local_34 = true;
            }
            bool _e116 = local_34;
            if (_e116) {
                return;
            }
            float _e117 = tn;
            ta_1 = _e117;
        }
    }
    return;
}

void walkGrid(float a, float b, float cone_2, int layers_2) {
    ivec3 C_1 = ivec3(0);
    vec3 tMax = vec3(0.0);
    float tw = 0.0;
    bool first_2 = true;
    int i_7 = 0;
    bool local_35 = false;
    bool local_36 = false;
    bool local_37 = false;
    bool local_38 = false;
    vec3 _e5 = rd;
    vec3 _e9 = rd;
    vec3 d_4 = mix(_e5, vec3(1e-7), lessThan(abs(_e9), vec3(1e-7)));
    vec3 inv = (vec3(1.0) / d_4);
    ivec3 stp = ivec3(sign(d_4));
    float _e22 = _group_0_binding_0_fs.gridCell;
    vec3 tDelta = (_e22 * abs(inv));
    vec3 _e26 = ro;
    vec3 _e28 = rd;
    vec3 _e33 = _group_0_binding_0_fs.gridOrigin;
    float _e37 = _group_0_binding_0_fs.gridCell;
    vec3 q_7 = (((_e26 + (_e28 * a)) - _e33) / vec3(_e37));
    ivec3 _e46 = _group_0_binding_0_fs.gridDims;
    C_1 = min(max(ivec3(floor(q_7)), ivec3(0)), (_e46 - ivec3(1)));
    ivec3 _e52 = C_1;
    float _e61 = _group_0_binding_0_fs.gridCell;
    tMax = (vec3(a) + ((((vec3(_e52) + step(vec3(0.0), d_4)) - q_7) * _e61) * inv));
    tw = a;
    sphereInside = false;
    bool loop_init_8 = true;
    while(true) {
        if (!loop_init_8) {
            int _e154 = i_7;
            i_7 = (_e154 + 1);
        }
        loop_init_8 = false;
        int _e74 = i_7;
        if ((_e74 < 128)) {
        } else {
            break;
        }
        {
            int _e78 = films;
            if (!((_e78 >= layers_2))) {
                float _e84 = through;
                local_35 = (_e84 < 0.02);
            } else {
                local_35 = true;
            }
            bool _e88 = local_35;
            if (_e88) {
                return;
            }
            float _e90 = tMax.x;
            float _e92 = tMax.y;
            float _e94 = tMax.z;
            float tn_1 = min(_e90, min(_e92, _e94));
            float te = min(tn_1, b);
            ivec3 _e98 = C_1;
            float _e99 = tw;
            loadCell(_e98, _e99, te, false);
            float _e101 = tw;
            bool _e102 = first_2;
            sphereSegment(_e101, te, cone_2, layers_2, _e102);
            first_2 = false;
            if ((tn_1 >= b)) {
                break;
            }
            tw = tn_1;
            float _e106 = tMax.y;
            float _e108 = tMax.z;
            float _e114 = tMax.x;
            float _e116 = tMax.y;
            if ((_e114 <= _e116)) {
                float _e121 = tMax.x;
                float _e123 = tMax.z;
                local_36 = (_e121 <= _e123);
            } else {
                local_36 = false;
            }
            bool _e126 = local_36;
            int axis = (_e126 ? 0 : ((_e106 <= _e108) ? 1 : 2));
            int _e130 = C_1[axis];
            C_1[axis] = (_e130 + stp[axis]);
            float _e134 = tMax[axis];
            tMax[axis] = (_e134 + tDelta[axis]);
            int _e138 = C_1[axis];
            if (!((_e138 < 0))) {
                int _e145 = C_1[axis];
                int _e149 = _group_0_binding_0_fs.gridDims[axis];
                local_37 = (_e145 >= _e149);
            } else {
                local_37 = true;
            }
            bool _e152 = local_37;
            if (_e152) {
                break;
            }
        }
    }
    bool _e158 = sphereInside;
    if (_e158) {
        int _e162 = nCand;
        local_38 = (_e162 > 0);
    } else {
        local_38 = false;
    }
    bool _e166 = local_38;
    endInside = _e166;
    bool _e168 = endInside;
    if (_e168) {
        int _e172 = segOwn;
        vec4 _e174 = cand[_e172];
        endSph = _e174;
        int _e178 = segOwn;
        float _e180 = candId[_e178];
        endId = _e180;
    }
    sphereInside = false;
    return;
}

void shellWalk(float ta_2, float tb_1, float cone_3, int layers_3) {
    float bp[3] = float[3](0.0, 0.0, 0.0);
    int i_8 = 0;
    int j_3 = 0;
    float t0_3 = 0.0;
    int i_9 = 0;
    vec3 _e6 = ro;
    roReal = _e6;
    vec3 _e9 = rd;
    rdReal = _e9;
    vec3 _e11 = ro;
    vec3 _e13 = rd;
    vec3 pm = (_e11 + (_e13 * (0.5 * (ta_2 + tb_1))));
    vec3 _e20 = sd2_(pm.xy);
    float _e22 = cost;
    cost = (_e22 + 1.0);
    vec2 g_5 = _e20.yz;
    warpGrad = g_5;
    warpA0_ = (_e20.x - dot(g_5, pm.xy));
    float _e33 = warpA0_;
    vec3 _e35 = ro;
    float a_2 = (_e33 + dot(g_5, _e35.xy));
    vec3 _e40 = rd;
    float b_2 = dot(g_5, _e40.xy);
    bp[0] = ((abs(b_2) > 1e-6) ? (-(a_2) / b_2) : 1e30);
    float _e55 = _group_0_binding_0_fs.halfDepth;
    float _e58 = ro.z;
    float _e62 = rd.z;
    float _e66 = rd.z;
    bp[1] = ((abs(_e66) > 1e-6) ? ((_e55 - _e58) / _e62) : 1e30);
    float _e75 = _group_0_binding_0_fs.halfDepth;
    float _e79 = ro.z;
    float _e83 = rd.z;
    float _e87 = rd.z;
    bp[2] = ((abs(_e87) > 1e-6) ? ((-(_e75) - _e79) / _e83) : 1e30);
    bool loop_init_9 = true;
    while(true) {
        if (!loop_init_9) {
            int _e132 = i_8;
            i_8 = (_e132 + 1);
        }
        loop_init_9 = false;
        int _e95 = i_8;
        if ((_e95 < 2)) {
        } else {
            break;
        }
        {
            j_3 = 0;
            bool loop_init_10 = true;
            while(true) {
                if (!loop_init_10) {
                    int _e129 = j_3;
                    j_3 = (_e129 + 1);
                }
                loop_init_10 = false;
                int _e100 = j_3;
                int _e101 = i_8;
                if ((_e100 < (2 - _e101))) {
                } else {
                    break;
                }
                {
                    int _e105 = j_3;
                    float _e107 = bp[_e105];
                    int _e108 = j_3;
                    float _e112 = bp[(_e108 + 1)];
                    if ((_e107 > _e112)) {
                        int _e114 = j_3;
                        float x_9 = bp[_e114];
                        int _e117 = j_3;
                        int _e119 = j_3;
                        float _e123 = bp[(_e119 + 1)];
                        bp[_e117] = _e123;
                        int _e124 = j_3;
                        bp[(_e124 + 1)] = x_9;
                    }
                }
            }
        }
    }
    t0_3 = ta_2;
    bool loop_init_11 = true;
    while(true) {
        if (!loop_init_11) {
            int _e255 = i_9;
            i_9 = (_e255 + 1);
        }
        loop_init_11 = false;
        int _e137 = i_9;
        if ((_e137 <= 3)) {
        } else {
            break;
        }
        {
            int _e140 = i_9;
            float _e144 = bp[min(_e140, 2)];
            int _e146 = i_9;
            float t1_3 = ((_e146 < 3) ? clamp(_e144, ta_2, tb_1) : tb_1);
            float _e150 = t0_3;
            if ((t1_3 > (_e150 + 1e-6))) {
                float _e154 = t0_3;
                float tc = (0.5 * (_e154 + t1_3));
                float _e160 = roReal.z;
                float _e163 = rdReal.z;
                float zc = (_e160 + (_e163 * tc));
                float sz_1 = ((zc >= 0.0) ? 1.0 : -1.0);
                float xy = (((a_2 + (b_2 * tc)) > 0.0) ? 1.0 : 0.0);
                float _e181 = _group_0_binding_0_fs.halfDepth;
                float zz = ((abs(zc) > _e181) ? 1.0 : 0.0);
                vec3 G = (vec3(g_5, 0.0) * xy);
                vec3 Z = (vec3(0.0, 0.0, sz_1) * zz);
                vec3 _e194 = roReal;
                float _e197 = _group_0_binding_0_fs.warpK;
                float _e201 = roReal.z;
                float _e205 = _group_0_binding_0_fs.halfDepth;
                vec3 q0_ = (_e194 + (_e197 * ((a_2 * G) + (((sz_1 * _e201) - _e205) * Z))));
                vec3 _e212 = rdReal;
                float _e215 = _group_0_binding_0_fs.warpK;
                float _e219 = rdReal.z;
                vec3 dq = (_e212 + (_e215 * ((b_2 * G) + ((sz_1 * _e219) * Z))));
                float L = length(dq);
                ro = q0_;
                rd = (dq / vec3(L));
                warpL = L;
                warpG = G;
                warpZ = Z;
                warpOn = true;
                float _e235 = t0_3;
                walkGrid((_e235 * L), (t1_3 * L), (cone_3 / L), layers_3);
                warpOn = false;
                capOn = false;
                vec3 _e245 = roReal;
                ro = _e245;
                vec3 _e248 = rdReal;
                rd = _e248;
                int _e250 = films;
                if ((_e250 >= layers_3)) {
                    return;
                }
            }
            float _e252 = t0_3;
            t0_3 = max(_e252, t1_3);
        }
    }
    return;
}

bool shellStretch(inout float tp, float tEnd, float cone_4, int layers_4) {
    float t_5 = 0.0;
    int part = 0;
    vec4 s_2 = vec4(0.0);
    int how = 0;
    int i_10 = 0;
    bool local_39 = false;
    float _e4 = tp;
    t_5 = _e4;
    float _e8 = _group_0_binding_0_fs.clipOff;
    float stepMin = max((_e8 / 16.0), 0.0002);
    bool loop_init_12 = true;
    while(true) {
        if (!loop_init_12) {
            int _e169 = part;
            part = (_e169 + 1);
        }
        loop_init_12 = false;
        int _e15 = part;
        if ((_e15 < 3)) {
        } else {
            break;
        }
        {
            float ta_3 = t_5;
            vec3 _e20 = ro;
            vec3 _e22 = rd;
            float _e23 = t_5;
            vec4 _e26 = sdf3_((_e20 + (_e22 * _e23)));
            s_2 = _e26;
            float _e29 = cost;
            cost = (_e29 + 1.0);
            float _e33 = s_2.x;
            if ((_e33 < 0.0)) {
                float _e36 = t_5;
                tp = _e36;
                return true;
            }
            vec4 _e38 = s_2;
            vec3 n0_ = _e38.yzw;
            how = 0;
            i_10 = 0;
            bool loop_init_13 = true;
            while(true) {
                if (!loop_init_13) {
                    int _e111 = i_10;
                    i_10 = (_e111 + 1);
                }
                loop_init_13 = false;
                int _e44 = i_10;
                if ((_e44 < 48)) {
                } else {
                    break;
                }
                {
                    float tp_2 = t_5;
                    float sp = s_2.x;
                    float _e50 = t_5;
                    float _e52 = s_2.x;
                    t_5 = (_e50 + max(_e52, stepMin));
                    float _e55 = t_5;
                    if ((_e55 >= tEnd)) {
                        t_5 = tEnd;
                        break;
                    }
                    vec3 _e58 = ro;
                    vec3 _e60 = rd;
                    float _e61 = t_5;
                    vec4 _e64 = sdf3_((_e58 + (_e60 * _e61)));
                    s_2 = _e64;
                    float _e66 = cost;
                    cost = (_e66 + 1.0);
                    float _e70 = s_2.x;
                    if ((_e70 < 0.0)) {
                        float _e73 = t_5;
                        float _e77 = s_2.x;
                        t_5 = (tp_2 + (((_e73 - tp_2) * sp) / (sp - _e77)));
                        how = 1;
                        break;
                    }
                    float _e83 = s_2.x;
                    float _e86 = _group_0_binding_0_fs.clipOff;
                    if ((_e83 > _e86)) {
                        float _e88 = t_5;
                        float _e92 = _group_0_binding_0_fs.clipOff;
                        float _e96 = s_2.x;
                        t_5 = (tp_2 + (((_e88 - tp_2) * (_e92 - sp)) / (_e96 - sp)));
                        break;
                    }
                    vec4 _e100 = s_2;
                    if ((dot(_e100.yzw, n0_) < 0.0)) {
                        float _e105 = t_5;
                        t_5 = (0.5 * (tp_2 + _e105));
                        how = 2;
                        break;
                    }
                }
            }
            float _e113 = t_5;
            if ((_e113 > ta_3)) {
                float _e115 = t_5;
                shellWalk(ta_3, _e115, cone_4, layers_4);
            }
            int _e116 = how;
            if ((_e116 == 1)) {
                float _e119 = t_5;
                tp = _e119;
                return true;
            }
            int _e121 = how;
            if (!((_e121 != 2))) {
                int _e128 = films;
                local_39 = (_e128 >= layers_4);
            } else {
                local_39 = true;
            }
            bool _e131 = local_39;
            if (_e131) {
                float _e132 = t_5;
                tp = _e132;
                return false;
            }
            vec4 _e134 = s_2;
            vec3 _e138 = rd;
            vec3 nc = normalize(((n0_ - _e134.yzw) + (1e-5 * _e138)));
            bool _e144 = endInside;
            if (_e144) {
                vec3 _e146 = ro;
                vec3 _e148 = rd;
                float _e149 = t_5;
                vec4 _e153 = endSph;
                float _e156 = endId;
                addFilm((_e146 + (_e148 * _e149)), nc, _e153.xyz, _e156, 1.0, false, 1.0, 1e30, 0.0);
            }
            capOn = true;
            capN = nc;
            float _e165 = t_5;
            t_5 = (_e165 + 0.0001);
        }
    }
    float _e171 = t_5;
    tp = _e171;
    return false;
}

float clipField(float t_6) {
    float _e2 = cost;
    cost = (_e2 + 1.0);
    vec3 _e6 = ro;
    vec3 _e8 = rd;
    vec4 _e11 = sdf3_((_e6 + (_e8 * t_6)));
    float _e15 = _group_0_binding_0_fs.clipOff;
    return (_e11.x - _e15);
}

void traceContained(vec2 tb_2, float cone_5, int layers_5) {
    float t_7 = 0.0;
    int iv = 0;
    float g = 0.0;
    int i_11 = 0;
    bool local_40 = false;
    bool local_41 = false;
    bool local_42 = false;
    int k_1 = 0;
    float tp_1 = 0.0;
    float gp = 0.0;
    float b_1 = 0.0;
    int i_12 = 0;
    int i_13 = 0;
    bool local_43 = false;
    bool local_44 = false;
    t_7 = max(tb_2.x, 0.0);
    bool loop_init_14 = true;
    while(true) {
        if (!loop_init_14) {
            int _e218 = iv;
            iv = (_e218 + 1);
        }
        loop_init_14 = false;
        int _e10 = iv;
        if ((_e10 < 6)) {
        } else {
            break;
        }
        {
            float _e13 = t_7;
            float _e14 = clipField(_e13);
            g = _e14;
            i_11 = 0;
            bool loop_init_15 = true;
            while(true) {
                if (!loop_init_15) {
                    int _e42 = i_11;
                    i_11 = (_e42 + 1);
                }
                loop_init_15 = false;
                int _e18 = i_11;
                if ((_e18 < 64)) {
                    float _e23 = g;
                    local_40 = (_e23 > 0.0);
                } else {
                    local_40 = false;
                }
                bool _e27 = local_40;
                if (_e27) {
                    float _e30 = t_7;
                    local_41 = (_e30 <= tb_2.y);
                } else {
                    local_41 = false;
                }
                bool _e34 = local_41;
                if (_e34) {
                } else {
                    break;
                }
                {
                    float _e35 = t_7;
                    float _e36 = g;
                    t_7 = (_e35 + max(_e36, 0.001));
                    float _e39 = t_7;
                    float _e40 = clipField(_e39);
                    g = _e40;
                }
            }
            float _e44 = t_7;
            if (!((_e44 > tb_2.y))) {
                int _e51 = films;
                local_42 = (_e51 >= layers_5);
            } else {
                local_42 = true;
            }
            bool _e54 = local_42;
            if (_e54) {
                return;
            }
            float _e55 = g;
            if ((_e55 > 0.0)) {
                continue;
            }
            k_1 = 0;
            bool loop_init_16 = true;
            while(true) {
                if (!loop_init_16) {
                    int _e200 = k_1;
                    k_1 = (_e200 + 1);
                }
                loop_init_16 = false;
                int _e60 = k_1;
                if ((_e60 < 4)) {
                } else {
                    break;
                }
                {
                    bool _e64 = shellStretch(t_7, tb_2.y, cone_5, layers_5);
                    if (!(_e64)) {
                        break;
                    }
                    float a_3 = t_7;
                    float _e68 = t_7;
                    tp_1 = _e68;
                    gp = 0.0;
                    vec3 _e73 = ro;
                    vec3 _e75 = rd;
                    float _e76 = t_7;
                    vec4 _e79 = sdf3_((_e73 + (_e75 * _e76)));
                    g = (_e79.x - 0.0);
                    b_1 = tb_2.y;
                    i_12 = 0;
                    bool loop_init_17 = true;
                    while(true) {
                        if (!loop_init_17) {
                            int _e135 = i_12;
                            i_12 = (_e135 + 1);
                        }
                        loop_init_17 = false;
                        int _e86 = i_12;
                        if ((_e86 < 96)) {
                        } else {
                            break;
                        }
                        {
                            float _e89 = t_7;
                            tp_1 = _e89;
                            float _e90 = g;
                            gp = _e90;
                            float _e91 = t_7;
                            float _e92 = g;
                            t_7 = (_e91 + max(-(_e92), (2.0 * 0.001)));
                            float _e98 = t_7;
                            if ((_e98 >= tb_2.y)) {
                                break;
                            }
                            vec3 _e102 = ro;
                            vec3 _e104 = rd;
                            float _e105 = t_7;
                            vec4 _e108 = sdf3_((_e102 + (_e104 * _e105)));
                            g = (_e108.x - 0.0);
                            float _e112 = cost;
                            cost = (_e112 + 1.0);
                            float _e115 = g;
                            if ((_e115 > 0.0)) {
                                float _e118 = tp_1;
                                float _e119 = tp_1;
                                float _e120 = t_7;
                                float _e121 = tp_1;
                                float _e123 = gp;
                                float _e125 = gp;
                                float _e126 = g;
                                float _e130 = gp;
                                b_1 = ((_e130 < 0.0) ? (_e119 + (((_e120 - _e121) * _e123) / (_e125 - _e126))) : _e118);
                                break;
                            }
                        }
                    }
                    float _e140 = _group_0_binding_0_fs.fillG;
                    fillOn = (_e140 > 0.0);
                    bool _e144 = fillOn;
                    if (_e144) {
                        fillT0_ = a_3;
                        float _e147 = b_1;
                        fillDt = (max((_e147 - a_3), 1e-5) / 8.0);
                        i_13 = 0;
                        bool loop_init_18 = true;
                        while(true) {
                            if (!loop_init_18) {
                                int _e176 = i_13;
                                i_13 = (_e176 + 1);
                            }
                            loop_init_18 = false;
                            int _e155 = i_13;
                            if ((_e155 <= 8)) {
                            } else {
                                break;
                            }
                            {
                                int _e159 = i_13;
                                vec3 _e162 = ro;
                                vec3 _e164 = rd;
                                float _e166 = fillDt;
                                int _e167 = i_13;
                                vec3 _e174 = sd2_((_e162 + (_e164 * (a_3 + (_e166 * float(_e167))))).xy);
                                fillKnot[_e159] = _e174;
                            }
                        }
                        float _e179 = cost;
                        cost = (_e179 + 9.0);
                    }
                    float _e182 = b_1;
                    walkGrid(a_3, _e182, cone_5, layers_5);
                    fillOn = false;
                    float _e185 = b_1;
                    t_7 = (_e185 + 0.0001);
                    int _e189 = films;
                    if (!((_e189 >= layers_5))) {
                        float _e194 = t_7;
                        local_43 = (_e194 >= tb_2.y);
                    } else {
                        local_43 = true;
                    }
                    bool _e198 = local_43;
                    if (_e198) {
                        break;
                    }
                }
            }
            int _e203 = films;
            if (!((_e203 >= layers_5))) {
                float _e208 = t_7;
                local_44 = (_e208 >= tb_2.y);
            } else {
                local_44 = true;
            }
            bool _e212 = local_44;
            if (_e212) {
                return;
            }
            float _e213 = t_7;
            t_7 = (_e213 + (4.0 * 0.001));
        }
    }
    return;
}

vec2 boundsHit() {
    vec2 _e2 = _group_0_binding_0_fs.shapeHalf;
    float _e5 = _group_0_binding_0_fs.halfDepth;
    float _e9 = _group_0_binding_0_fs.boxMargin;
    vec3 b_3 = ((vec3(_e2, _e5) + vec3(_e9)) + vec3(0.01));
    vec3 _e16 = rd;
    vec3 inv_1 = (vec3(1.0) / _e16);
    vec3 _e22 = ro;
    vec3 t0_4 = ((-(b_3) - _e22) * inv_1);
    vec3 _e26 = ro;
    vec3 t1_4 = ((b_3 - _e26) * inv_1);
    vec3 lo_2 = min(t0_4, t1_4);
    vec3 hi = max(t0_4, t1_4);
    return vec2(max(max(lo_2.x, lo_2.y), lo_2.z), min(min(hi.x, hi.y), hi.z));
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec3 miss = vec3(0.0);
    float missA = 0.0;
    bool local = false;
    vec2 tb = vec2(0.0);
    bool local_1 = false;
    vec3 c = vec3(0.0);
    vec2 _e8 = _group_0_binding_0_fs.bufferPx;
    vec2 px = (vec2(uv.x, (1.0 - uv.y)) * _e8);
    vec2 _e12 = _group_0_binding_0_fs.principalPx;
    float _e16 = _group_0_binding_0_fs.focalPx;
    vec3 dirV = vec3(((px - _e12) / vec2(_e16)), -1.0);
    vec3 rdV = normalize(dirV);
    vec2 _e24 = _group_0_binding_0_fs.eye;
    float _e27 = _group_0_binding_0_fs.camDist;
    vec3 roV = vec3(_e24, _e27);
    mat3x3 _e32 = _group_0_binding_0_fs.viewRot;
    ro = (roV * _e32);
    mat3x3 _e37 = _group_0_binding_0_fs.viewRot;
    rd = (rdV * _e37);
    float _e41 = _group_0_binding_0_fs.pixelSize;
    float _e44 = _group_0_binding_0_fs.focalPx;
    float pxStep = ((_e41 / _e44) / length(dirV));
    mat3x3 _e58 = _group_0_binding_0_fs.viewRot;
    rdDx = ((vec3(pxStep, 0.0, 0.0) - (rdV * (rdV.x * pxStep))) * _e58);
    mat3x3 _e70 = _group_0_binding_0_fs.viewRot;
    rdDy = ((vec3(0.0, pxStep, 0.0) - (rdV * (rdV.y * pxStep))) * _e70);
    vec3 _e72 = backdropHit(roV, rdV);
    vec2 _e74 = fwidth(_e72.xy);
    float missFw = length(_e74);
    float _e83 = _group_0_binding_0_fs.backdropVisible;
    if ((_e83 > 0.5)) {
        int _e90 = _group_0_binding_0_fs.backdropMode;
        local = (_e90 != 0);
    } else {
        local = false;
    }
    bool _e94 = local;
    if (_e94) {
        vec3 _e96 = radiance(roV, rdV, 0.0, missFw);
        miss = _e96;
        missA = 1.0;
    }
    vec2 _e98 = boundsHit();
    tb = _e98;
    vec3 _e101 = rd;
    vec3 _e105 = rd;
    vec3 gInv = (vec3(1.0) / mix(_e101, vec3(1e-7), lessThan(abs(_e105), vec3(1e-7))));
    vec3 _e116 = _group_0_binding_0_fs.gridOrigin;
    vec3 _e118 = ro;
    vec3 g0_1 = ((_e116 - _e118) * gInv);
    vec3 _e123 = _group_0_binding_0_fs.gridOrigin;
    ivec3 _e126 = _group_0_binding_0_fs.gridDims;
    float _e130 = _group_0_binding_0_fs.gridCell;
    vec3 _e134 = ro;
    vec3 g1_ = (((_e123 + (vec3(_e126) * _e130)) - _e134) * gInv);
    vec3 gLo = min(g0_1, g1_);
    vec3 gHi = max(g0_1, g1_);
    float _e141 = tb.x;
    tb.x = max(_e141, max(max(gLo.x, gLo.y), gLo.z));
    float _e150 = tb.y;
    tb.y = min(_e150, min(min(gHi.x, gHi.y), gHi.z));
    float _e158 = tb.x;
    float _e160 = tb.y;
    if (!((_e158 > _e160))) {
        float _e166 = tb.y;
        local_1 = (_e166 < 0.0);
    } else {
        local_1 = true;
    }
    bool _e170 = local_1;
    if (_e170) {
        int _e173 = _group_0_binding_0_fs.debugView;
        if ((_e173 != 0)) {
            vec4 _e177 = heat(0.0);
            int _e185 = _group_0_binding_0_fs.debugView;
            _fs2p_location0 = ((_e185 == 3) ? vec4(0.0, 0.0, 0.0, 1.0) : _e177);
            return;
        }
        vec3 _e189 = miss;
        float _e190 = missA;
        _fs2p_location0 = vec4(_e189, _e190);
        return;
    }
    float _e194 = _group_0_binding_0_fs.pixelSize;
    float _e197 = _group_0_binding_0_fs.focalPx;
    float cone_6 = (_e194 / _e197);
    pixCone = cone_6;
    vec2 _e200 = tb;
    int _e203 = _group_0_binding_0_fs.maxLayers;
    traceContained(_e200, cone_6, min(max(_e203, 1), 16));
    shadeFilms();
    int _e209 = _group_0_binding_0_fs.debugView;
    if ((_e209 == 1)) {
        float _e213 = cost;
        vec4 _e214 = heat(_e213);
        _fs2p_location0 = _e214;
        return;
    }
    int _e217 = _group_0_binding_0_fs.debugView;
    if ((_e217 == 2)) {
        int _e221 = films;
        vec4 _e225 = heat((float(_e221) * 40.0));
        _fs2p_location0 = _e225;
        return;
    }
    int _e228 = _group_0_binding_0_fs.debugView;
    if ((_e228 == 3)) {
        float _e235 = firstId;
        if ((_e235 >= 0.0)) {
            float _e239 = firstId;
            vec4 _e248 = hash4_(uvec3(uint(((_e239 * 7.0) + 3.0)), 11u, 3u));
            c = (vec3(0.25) + (0.75 * _e248.xyz));
        }
        vec3 _e255 = c;
        _fs2p_location0 = vec4(_e255, 1.0);
        return;
    }
    float _e258 = missA;
    if ((_e258 > 0.0)) {
        vec3 _e262 = col_1;
        vec3 _e264 = remain;
        vec3 _e265 = miss;
        _fs2p_location0 = vec4((_e262 + (_e264 * _e265)), 1.0);
        return;
    }
    float _e272 = remain.x;
    float _e275 = remain.y;
    float _e279 = remain.z;
    float a_4 = (1.0 - (((_e272 + _e275) + _e279) / 3.0));
    vec3 _e286 = col_1;
    _fs2p_location0 = vec4(_e286, a_4);
    return;
}

`;
