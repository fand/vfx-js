// Generated from holo-nebula.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "aa289fd08ecbd0ce";
export const glsl = { vert: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec3 cameraPosition;
    vec4 srcRectUv;
    mat3x3 uCardRot;
    mat3x3 uPrevCardRot;
    mat3x3 uVisRot;
    mat4x4 uViewProj;
    vec2 uCardWorldMm;
    vec2 uCardSizeMm;
    int uPersp;
    int uMaxOrder;
    int uGhB;
    int uVorR;
    int uFlakeR;
    int uBCells;
    int uBBins;
    int uBLevels;
    mat4x4 uSpecProj[5];
    ivec4 uLightType;
    ivec4 uLightOrder;
    ivec4 uLightSpd;
    vec4 uLightRadius;
    vec4 uLightRad;
    vec3 uLightPos[4];
    vec3 uPrevLightPos[4];
    vec3 uLightU[4];
    vec3 uLightW[4];
    vec3 uLightRGB[4];
    vec4 uEtaOrd[12];
    vec4 uEtaMir[4];
    vec4 uEtaEnv;
    int uKeyLight;
    float uBowMm;
    int uBowAxis;
    vec4 uWave[32];
    ivec2 uWaveBoard;
    ivec2 uWaveCoat;
    int uBumpMode;
    vec2 uBumpScale;
    vec2 uBumpK;
    vec2 uWrapMm;
    float uCoatAlpha;
    float uWear;
    float uEnvMaxLod;
    mat3x3 uEnvRot;
    float uEnvIntensity;
    int uEnvUniform;
    vec4 uBinLam[2];
    mat3x3 uBinW[8];
    float uBinWidth;
    float uInk;
    int uMask;
    vec4 uPrintRect;
    int uPrintOwn;
    int uDebugLight;
    float uFlakeD;
    float uCell;
    float uFlakeArea;
    float uVisFrac;
    float uTiltRMS;
    float uTauF;
    float uCoverage;
    float uDepthNm;
    float uNc;
    float uStarD;
    float uStarOcc;
    int uShape;
    int uLayers;
    vec2 uInvDRange;
    uint uSeed;
    vec3 uBaseColor;
};
struct CardOut {
    vec4 position;
    vec3 worldPos;
    vec3 prevWorldPos;
    vec2 uv;
};
struct GLight {
    int kind;
    int spd;
    float rad;
    float A;
    float rAng;
    vec3 L;
    vec3 rgb;
    mat2x2 S;
    vec2 C;
    vec3 c[4];
    vec2 P[5];
    int nP;
};
struct Lattice {
    mat2x2 G;
    mat2x2 Gi;
    ivec2 ku;
    ivec2 kv;
    int det;
    bool wrap;
};
struct Footprint {
    mat2x2 S;
    float area;
    float sMaj;
    float sMin;
    vec2 eMaj;
};
struct Wear {
    float alphaAdd;
    float gloss;
    float mottle;
    float dust;
};
struct Elem {
    vec3 n;
    vec3 g;
    float invD;
    float hNm;
    float nc;
    float sigS;
    float tauF;
    float fanQ;
    float sigTheta;
    float sigFrel;
    float iso2_;
    float w;
    float fam;
};
struct Print {
    float W;
    vec3 T2_;
    vec3 onWhite;
    float silver;
};
struct Flake {
    vec2 c;
    float rot;
    vec2 s;
    vec2 gCard;
    float invD;
    float rr;
    float h;
};
struct CovK {
    mat2x2 SI;
    float nrm;
    float kSz;
};
struct FLight {
    int slot;
    int spd;
    float radA;
    mat2x2 S;
    vec3 Lp;
    float Tc;
    vec3 mir;
    float lmin;
    float ltr;
    vec3 ring;
};
struct GlitterA {
    vec3 ord;
    vec3 mir;
    vec3 env;
    float kept;
    float cover;
    float coverS;
};
const int NSPD = 5;
const int MAX_LIGHTS = 4;
const int NB = 8;
const int IBL_ORDERS = 1;
const int DISCRETE_LIGHTS = 4;
const int DISCRETE_LIGHTS_B = 2;
const int WEAR_CELLS = 3;
const int FLAKE_ENV = 1;
const int EMB_POM_STEPS = 16;
const int EMB_SHADOW_STEPS = 12;
const int PAPER_LAYERS = 2;
const int ENV_LEVELS = 7;
const float ENV_SIZE = 128.0;
const float PI = 3.1415927;
const float TAU = 6.2831855;
const float ENC_S = 0.25;
const vec3 LUMA_SRGB = vec3(0.2126, 0.7152, 0.0722);
const vec3 LUMA_P3_ = vec3(0.229, 0.6917, 0.0793);
const float CMF_L0_ = 300.0;
const float CMF_SPAN = 1024.0;
const float CMF_ROWS = 41.0;
const float CMF_LO = 301.0;
const float CMF_HI = 1323.0;
const vec3 CMF_CENTROID = vec3(600.0, 550.0, 460.0);
const vec4 SPEC_NODES = vec4(430.0, 510.0, 590.0, 670.0);
const float LATTICE_OPEN_MM = 2048.0;
const float FOOTPRINT_KA = 16.0;
const uint WEAR_SEED = 11u;
const uint GLITTER_STAR_SALT = 1792u;
const float NEBULA_FBAR = 0.092;

layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

layout(location = 0) in vec2 _p2vs_location0;
smooth out vec3 _vs2fs_location0;
smooth out vec3 _vs2fs_location1;
smooth out vec2 _vs2fs_location2;

mat2x2 mat2Diag(float s) {
    return mat2x2(vec2(s, 0.0), vec2(0.0, s));
}

mat2x2 outer2_(vec2 a, vec2 b) {
    return mat2x2((a * b.x), (a * b.y));
}

mat2x2 inverse2_(mat2x2 m) {
    return (mat2x2(vec2(m[1].y, -(m[0].y)), vec2(-(m[1].x), m[0].x)) * (1.0 / determinant(m)));
}

vec2 upUv(vec2 uv) {
    return vec2(uv.x, (1.0 - uv.y));
}

vec2 upGrad(vec2 g) {
    return vec2(g.x, -(g.y));
}

vec2 octEncode(vec3 d_in) {
    vec3 d_2 = (d_in / vec3(((abs(d_in.x) + abs(d_in.y)) + abs(d_in.z))));
    vec2 s_12 = vec2(((d_2.x >= 0.0) ? 1.0 : -1.0), ((d_2.y >= 0.0) ? 1.0 : -1.0));
    vec2 e_15 = ((d_2.z >= 0.0) ? d_2.xy : ((vec2(1.0) - abs(d_2.yx)) * s_12));
    return ((e_15 * 0.5) + vec2(0.5));
}

vec3 octDecode(vec2 uv_1) {
    vec3 n = vec3(0.0);
    vec2 f_6 = ((uv_1 * 2.0) - vec2(1.0));
    n = vec3(f_6, ((1.0 - abs(f_6.x)) - abs(f_6.y)));
    float _e16 = n.z;
    float t_3 = max(-(_e16), 0.0);
    float _e21 = n.x;
    float _e24 = n.x;
    n.x = (_e21 + ((_e24 >= 0.0) ? -(t_3) : t_3));
    float _e30 = n.y;
    float _e33 = n.y;
    n.y = (_e30 + ((_e33 >= 0.0) ? -(t_3) : t_3));
    vec3 _e38 = n;
    return normalize(_e38);
}

float sq(float x) {
    return (x * x);
}

float max3_(vec3 c) {
    return max(max(c.x, c.y), c.z);
}

uvec3 pcg3d(uvec3 v_in) {
    uvec3 v = uvec3(0u);
    v = v_in;
    uvec3 _e2 = v;
    v = ((_e2 * 1664525u) + uvec3(1013904223u));
    uint _e9 = v.x;
    uint _e11 = v.y;
    uint _e13 = v.z;
    v.x = (_e9 + (_e11 * _e13));
    uint _e17 = v.y;
    uint _e19 = v.z;
    uint _e21 = v.x;
    v.y = (_e17 + (_e19 * _e21));
    uint _e25 = v.z;
    uint _e27 = v.x;
    uint _e29 = v.y;
    v.z = (_e25 + (_e27 * _e29));
    uvec3 _e32 = v;
    uvec3 _e33 = v;
    v = (_e32 ^ (_e33 >> uvec3(16u)));
    uint _e39 = v.x;
    uint _e41 = v.y;
    uint _e43 = v.z;
    v.x = (_e39 + (_e41 * _e43));
    uint _e47 = v.y;
    uint _e49 = v.z;
    uint _e51 = v.x;
    v.y = (_e47 + (_e49 * _e51));
    uint _e55 = v.z;
    uint _e57 = v.x;
    uint _e59 = v.y;
    v.z = (_e55 + (_e57 * _e59));
    uvec3 _e62 = v;
    return _e62;
}

vec3 rnd3_(ivec2 c_1, uint salt) {
    uvec3 _e7 = pcg3d(uvec3(uvec2((c_1 + ivec2(1048576))), salt));
    return (vec3((_e7 >> uvec3(8u))) * 5.9604645e-8);
}

vec2 gauss2_(vec2 u) {
    float r_1 = sqrt((-2.0 * log(max(u.x, 1e-7))));
    return (r_1 * vec2(cos((TAU * u.y)), sin((TAU * u.y))));
}

float erfA(float x_1) {
    float x2_ = (x_1 * x_1);
    return (sign(x_1) * sqrt(max((1.0 - exp(((-(x2_) * (1.2732395 + (0.147 * x2_))) / (1.0 + (0.147 * x2_))))), 0.0)));
}

float gaussPdf(float u_1) {
    return (0.3989423 * exp(((-0.5 * u_1) * u_1)));
}

float gaussCdf(float u_2) {
    float z = (abs(u_2) * 0.70710677);
    float t_4 = (1.0 / (1.0 + (0.3275911 * z)));
    float y = ((t_4 * (0.2548296 + (t_4 * (-0.28449672 + (t_4 * (1.4214138 + (t_4 * (-1.4531521 + (t_4 * 1.0614054))))))))) * exp((-(z) * z)));
    return ((u_2 >= 0.0) ? (1.0 - (0.5 * y)) : (0.5 * y));
}

float gauss1_(float x_2, float s_in) {
    float s_1 = 0.0;
    s_1 = s_in;
    float _e3 = s_1;
    s_1 = max(_e3, 1e-12);
    float _e9 = s_1;
    float _e10 = s_1;
    float _e14 = s_1;
    return (exp((((-0.5 * x_2) * x_2) / (_e9 * _e10))) * (0.3989423 / _e14));
}

float besselJ(int m_1, float x_3) {
    float term = 1.0;
    int i_1 = 1;
    float s_2 = 0.0;
    int k = 1;
    float h = (0.5 * x_3);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e19 = i_1;
            i_1 = (_e19 + 1);
        }
        loop_init = false;
        int _e8 = i_1;
        if ((_e8 <= 8)) {
        } else {
            break;
        }
        {
            int _e11 = i_1;
            if ((_e11 <= m_1)) {
                float _e13 = term;
                int _e14 = i_1;
                term = (_e13 * (h / float(_e14)));
            }
        }
    }
    float _e21 = term;
    s_2 = _e21;
    float h2_ = (h * h);
    bool loop_init_1 = true;
    while(true) {
        if (!loop_init_1) {
            int _e42 = k;
            k = (_e42 + 1);
        }
        loop_init_1 = false;
        int _e26 = k;
        if ((_e26 < 8)) {
        } else {
            break;
        }
        {
            float _e29 = term;
            int _e31 = k;
            int _e32 = k;
            term = (_e29 * (-(h2_) / float((_e31 * (_e32 + m_1)))));
            float _e38 = s_2;
            float _e39 = term;
            s_2 = (_e38 + _e39);
        }
    }
    float _e44 = s_2;
    return _e44;
}

float i0e(float k_in) {
    float k_1 = 0.0;
    float t = 0.0;
    k_1 = k_in;
    float _e2 = k_1;
    k_1 = abs(_e2);
    float _e4 = k_1;
    if ((_e4 < 3.75)) {
        float _e7 = k_1;
        t = (_e7 / 3.75);
        float _e11 = t;
        float _e12 = t;
        t = (_e11 * _e12);
        float _e14 = k_1;
        float _e17 = t;
        float _e18 = t;
        float _e19 = t;
        float _e20 = t;
        float _e21 = t;
        float _e22 = t;
        return (exp(-(_e14)) * (1.0 + (_e17 * (3.5156229 + (_e18 * (3.0899425 + (_e19 * (1.2067492 + (_e20 * (0.2659732 + (_e21 * (0.0360768 + (_e22 * 0.0045813)))))))))))));
    }
    float _e43 = k_1;
    float u_4 = (3.75 / _e43);
    float _e71 = k_1;
    return ((0.3989423 + (u_4 * (0.01328592 + (u_4 * (0.00225319 + (u_4 * (-0.00157565 + (u_4 * (0.00916281 + (u_4 * (-0.02057706 + (u_4 * (0.02635537 + (u_4 * (-0.01647633 + (u_4 * 0.00392377)))))))))))))))) / sqrt(_e71));
}

float cosInside(float cAir, float nc) {
    return sqrt(max((1.0 - ((1.0 - (cAir * cAir)) / (nc * nc))), 0.0));
}

float fresnelDiel(float cAir_1, float nc_1) {
    float ci = clamp(cAir_1, 0.0, 1.0);
    float _e5 = cosInside(ci, nc_1);
    float rs = ((ci - (nc_1 * _e5)) / max((ci + (nc_1 * _e5)), 1e-12));
    float rp = (((nc_1 * ci) - _e5) / max(((nc_1 * ci) + _e5), 1e-12));
    return (0.5 * ((rs * rs) + (rp * rp)));
}

vec3 refractIn(vec3 D, vec3 N, float nc_2) {
    vec3 Dt = (D - (N * dot(D, N)));
    return ((Dt / vec3(nc_2)) + (N * sqrt(max((1.0 - (dot(Dt, Dt) / (nc_2 * nc_2))), 0.0))));
}

vec3 refractOut(vec3 Dp, vec3 N_1, float nc_3) {
    bool local = false;
    float c_12 = dot(Dp, N_1);
    vec3 Dt_1 = ((Dp - (N_1 * c_12)) * nc_3);
    float k_30 = (1.0 - dot(Dt_1, Dt_1));
    if (!((k_30 <= 0.0))) {
        local = (c_12 <= 0.0);
    } else {
        local = true;
    }
    bool _e23 = local;
    return (_e23 ? vec3(0.0) : (Dt_1 + (N_1 * sqrt(k_30))));
}

mat2x2 psd2_(mat2x2 S, float eps) {
    vec2 e = vec2(0.0);
    float a_5 = S[0].x;
    float c_13 = S[1].y;
    float b_3 = (0.5 * (S[0].y + S[1].x));
    float m_9 = (0.5 * (a_5 + c_13));
    float d_3 = (0.5 * (a_5 - c_13));
    float r_2 = sqrt(((d_3 * d_3) + (b_3 * b_3)));
    float l1_ = (m_9 + r_2);
    float l2_ = (m_9 - r_2);
    if ((l2_ >= eps)) {
        return mat2x2(vec2(a_5, b_3), vec2(b_3, c_13));
    }
    if ((r_2 <= ((1e-6 * abs(m_9)) + 1e-30))) {
        mat2x2 _e36 = mat2Diag(max(m_9, eps));
        return _e36;
    }
    e = ((d_3 >= 0.0) ? vec2((d_3 + r_2), b_3) : vec2(b_3, (r_2 - d_3)));
    vec2 _e45 = e;
    vec2 _e46 = e;
    e = (_e45 / vec2(length(_e46)));
    float _e51 = e.y;
    float _e54 = e.x;
    vec2 f_7 = vec2(-(_e51), _e54);
    vec2 _e57 = e;
    vec2 _e58 = e;
    mat2x2 _e59 = outer2_(_e57, _e58);
    mat2x2 _e62 = outer2_(f_7, f_7);
    return ((max(l1_, eps) * _e59) + (max(l2_, eps) * _e62));
}

vec3 sanitize(vec3 c_2) {
    uvec3 b_4 = (floatBitsToUint(c_2) & uvec3(2147483647u));
    return mix(c_2, vec3(0.0), greaterThanEqual(b_4, uvec3(2139095040u)));
}

vec3 gamutMapLuma(vec3 c_4, vec3 lumaW) {
    float Y = dot(c_4, lumaW);
    float mn = min(c_4.x, min(c_4.y, c_4.z));
    if ((Y <= 0.0)) {
        return vec3(0.0);
    }
    if ((mn >= 0.0)) {
        return c_4;
    }
    vec3 e_16 = max(-(c_4), vec3(0.0));
    vec3 e15_ = (e_16 * sqrt(e_16));
    float S_1 = (Y + pow(((e15_.x + e15_.y) + e15_.z), 0.6666667));
    return (vec3(Y) + ((c_4 - vec3(Y)) * (Y / S_1)));
}

float cmfRow(float sigL) {
    return (((4.0 * log2((clamp(sigL, 0.5, 512.0) / 0.5))) + 0.5) / CMF_ROWS);
}

vec3 cmfMills(vec3 x_4) {
    vec3 t_5 = (vec3(1.0) / (vec3(1.0) + (0.23164189 * max(x_4, vec3(0.0)))));
    return ((1.2533141 * t_5) * (vec3(0.2548296) + (t_5 * (vec3(-0.28449672) + (t_5 * (vec3(1.4214138) + (t_5 * (vec3(-1.4531521) + (t_5 * 1.0614054)))))))));
}

vec4 cmfAtlas(highp sampler2D t_1, vec3 c_5, float lod) {
    vec2 _e11 = upUv(vec2(c_5.x, ((c_5.z + c_5.y) / 5.0)));
    vec4 _e12 = vfxTextureLod(t_1, vec2(_e11), lod);
    return _e12;
}

vec3 specProject(vec4 f, int spd_3) {
    mat4x4 _e5 = _group_0_binding_0_vs.uSpecProj[spd_3];
    return (_e5 * f).xyz;
}

float etaAt(vec4 e_1, float lam_3) {
    float x_6 = clamp(((lam_3 - 430.0) / 80.0), 0.0, 3.0);
    vec4 w_6 = max(vec4(0.0), (vec4(1.0) - abs((vec4(x_6) - vec4(0.0, 1.0, 2.0, 3.0)))));
    return dot(e_1, w_6);
}

vec2 ltcUv(vec3 N_2, vec3 V, float roughness) {
    vec2 uv_2 = vec2(0.0);
    float LUT_SCALE = ((64.0 - 1.0) / 64.0);
    float LUT_BIAS = (0.5 / 64.0);
    float dotNV = clamp(dot(N_2, V), 0.0, 1.0);
    uv_2 = vec2(roughness, sqrt((1.0 - dotNV)));
    vec2 _e16 = uv_2;
    uv_2 = ((_e16 * LUT_SCALE) + vec2(LUT_BIAS));
    vec2 _e20 = uv_2;
    return _e20;
}

float ltcClippedSphereFF(vec3 f_1) {
    float l_8 = length(f_1);
    return max((((l_8 * l_8) + f_1.z) / (l_8 + 1.0)), 0.0);
}

vec3 ltcEdgeVFF(vec3 v1_, vec3 v2_) {
    float x_7 = dot(v1_, v2_);
    float y_1 = abs(x_7);
    float a_6 = (0.8543985 + ((0.4965155 + (0.0145206 * y_1)) * y_1));
    float b_5 = (3.417594 + ((4.1616726 + y_1) * y_1));
    float v_1 = (a_6 / b_5);
    float theta_sintheta = ((x_7 > 0.0) ? v_1 : ((0.5 * inversesqrt(max((1.0 - (x_7 * x_7)), 1e-7))) - v_1));
    return (cross(v1_, v2_) * theta_sintheta);
}

vec3 ltcEvaluate(vec3 N_3, vec3 V_1, vec3 P, mat3x3 mInv, vec3 rectCoords[4]) {
    vec3 T1_ = vec3(0.0);
    vec3 T2_ = vec3(0.0);
    vec3 coords[4] = vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
    vec3 vectorFormFactor = vec3(0.0);
    vec3 v1_1 = (rectCoords[1] - rectCoords[0]);
    vec3 v2_1 = (rectCoords[3] - rectCoords[0]);
    vec3 lightNormal = cross(v1_1, v2_1);
    if ((dot(lightNormal, (P - rectCoords[0])) < 0.0)) {
        return vec3(0.0);
    }
    vec3 Vt = (V_1 - (N_3 * dot(V_1, N_3)));
    T1_ = ((dot(Vt, Vt) < 1e-8) ? normalize(cross(N_3, ((abs(N_3.x) < 0.9) ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)))) : normalize(Vt));
    vec3 _e44 = T1_;
    T2_ = -(cross(N_3, _e44));
    vec3 _e47 = T1_;
    vec3 _e48 = T2_;
    mat3x3 mat = (mInv * transpose(mat3x3(_e47, _e48, N_3)));
    coords[0] = (mat * (rectCoords[0] - P));
    coords[1] = (mat * (rectCoords[1] - P));
    coords[2] = (mat * (rectCoords[2] - P));
    coords[3] = (mat * (rectCoords[3] - P));
    vec3 _e71 = coords[0];
    coords[0] = normalize(_e71);
    vec3 _e75 = coords[1];
    coords[1] = normalize(_e75);
    vec3 _e79 = coords[2];
    coords[2] = normalize(_e79);
    vec3 _e83 = coords[3];
    coords[3] = normalize(_e83);
    vec3 _e88 = vectorFormFactor;
    vec3 _e90 = coords[0];
    vec3 _e92 = coords[1];
    vec3 _e93 = ltcEdgeVFF(_e90, _e92);
    vectorFormFactor = (_e88 + _e93);
    vec3 _e95 = vectorFormFactor;
    vec3 _e97 = coords[1];
    vec3 _e99 = coords[2];
    vec3 _e100 = ltcEdgeVFF(_e97, _e99);
    vectorFormFactor = (_e95 + _e100);
    vec3 _e102 = vectorFormFactor;
    vec3 _e104 = coords[2];
    vec3 _e106 = coords[3];
    vec3 _e107 = ltcEdgeVFF(_e104, _e106);
    vectorFormFactor = (_e102 + _e107);
    vec3 _e109 = vectorFormFactor;
    vec3 _e111 = coords[3];
    vec3 _e113 = coords[0];
    vec3 _e114 = ltcEdgeVFF(_e111, _e113);
    vectorFormFactor = (_e109 + _e114);
    vec3 _e116 = vectorFormFactor;
    float _e117 = ltcClippedSphereFF(_e116);
    return vec3(_e117);
}

float ltcFormFactor(vec3 N_4, vec3 V_2, vec3 P_1, vec3 c_8[4]) {
    vec3 _e17 = ltcEvaluate(N_4, V_2, P_1, mat3x3(vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec3(0.0, 0.0, 1.0)), c_8);
    return _e17.x;
}

GLight lightSummary(int i_2, vec3 X, vec3 V_4, vec3 T, vec3 B, vec3 N_6) {
    GLight g_1 = GLight(0, 0, 0.0, 0.0, 0.0, vec3(0.0), vec3(0.0), mat2x2(0.0), vec2(0.0), vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)), vec2[5](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0)), 0);
    int k_2 = 0;
    int k_3 = 0;
    vec3 Q[5] = vec3[5](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
    int nQ = 0;
    int k_4 = 0;
    int k_5 = 0;
    int k_6 = 0;
    float A2_ = 0.0;
    float Ixx = 0.0;
    float Iyy = 0.0;
    float Ixy = 0.0;
    vec2 Cn = vec2(0.0);
    int k_7 = 1;
    vec3 F = vec3(0.0);
    int k_8 = 0;
    mat2x2 Vs = mat2x2(0.0);
    int k_9 = 0;
    int s_13 = min(max(i_2, 0), 3);
    int _e14 = _group_0_binding_0_vs.uLightType[s_13];
    g_1.kind = ((i_2 == s_13) ? _e14 : 0);
    int _e22 = _group_0_binding_0_vs.uLightSpd[s_13];
    g_1.spd = min(max(_e22, 0), 4);
    float _e30 = _group_0_binding_0_vs.uLightRad[s_13];
    g_1.rad = _e30;
    vec3 _e35 = _group_0_binding_0_vs.uLightRGB[s_13];
    g_1.rgb = _e35;
    g_1.A = 0.0;
    g_1.rAng = 0.0;
    g_1.L = N_6;
    mat2x2 _e43 = mat2Diag(1e-8);
    g_1.S = _e43;
    g_1.C = vec2(0.0);
    g_1.nP = 0;
    bool loop_init_2 = true;
    while(true) {
        if (!loop_init_2) {
            int _e60 = k_2;
            k_2 = (_e60 + 1);
        }
        loop_init_2 = false;
        int _e51 = k_2;
        if ((_e51 < 4)) {
        } else {
            break;
        }
        {
            int _e55 = k_2;
            g_1.c[_e55] = vec3(0.0);
        }
    }
    bool loop_init_3 = true;
    while(true) {
        if (!loop_init_3) {
            int _e73 = k_3;
            k_3 = (_e73 + 1);
        }
        loop_init_3 = false;
        int _e64 = k_3;
        if ((_e64 < 5)) {
        } else {
            break;
        }
        {
            int _e68 = k_3;
            g_1.P[_e68] = vec2(0.0);
        }
    }
    int _e76 = g_1.kind;
    if ((_e76 == 1)) {
        vec3 _e82 = _group_0_binding_0_vs.uLightPos[s_13];
        vec3 dP = (_e82 - X);
        float dist = max(length(dP), 1e-6);
        g_1.L = (dP / vec3(dist));
        float _e93 = _group_0_binding_0_vs.uLightRadius[s_13];
        float ap = clamp((_e93 / dist), 1e-5, 0.999);
        g_1.rAng = asin(ap);
        vec3 _e101 = g_1.L;
        vec3 _e104 = g_1.L;
        vec2 lc_1 = vec2(dot(_e101, T), dot(_e104, B));
        vec3 _e108 = g_1.L;
        float cc = max(dot(_e108, N_6), 0.0);
        float r_3 = length(lc_1);
        vec2 er = ((r_3 > 1e-5) ? (lc_1 / vec2(r_3)) : vec2(1.0, 0.0));
        vec2 ep = vec2(-(er.y), er.x);
        float ar = max((ap * cc), 1e-5);
        g_1.A = ((PI * ar) * ap);
        mat2x2 _e136 = outer2_(er, er);
        mat2x2 _e141 = outer2_(ep, ep);
        g_1.S = ((((0.5 * ar) * ar) * _e136) + (((0.5 * ap) * ap) * _e141));
        g_1.C = lc_1;
        if ((cc <= 0.0)) {
            g_1.A = 0.0;
        }
    } else {
        int _e150 = g_1.kind;
        if ((_e150 == 2)) {
            vec3 P0_ = _group_0_binding_0_vs.uLightPos[s_13];
            vec3 U = _group_0_binding_0_vs.uLightU[s_13];
            vec3 W = _group_0_binding_0_vs.uLightW[s_13];
            g_1.c[0] = ((P0_ + U) + W);
            g_1.c[1] = ((P0_ + U) - W);
            g_1.c[2] = ((P0_ - U) - W);
            g_1.c[3] = ((P0_ - U) + W);
            bool loop_init_4 = true;
            while(true) {
                if (!loop_init_4) {
                    int _e194 = k_4;
                    k_4 = (_e194 + 1);
                }
                loop_init_4 = false;
                int _e186 = k_4;
                if ((_e186 < 5)) {
                } else {
                    break;
                }
                {
                    int _e189 = k_4;
                    Q[_e189] = vec3(0.0);
                }
            }
            bool loop_init_5 = true;
            while(true) {
                if (!loop_init_5) {
                    int _e248 = k_5;
                    k_5 = (_e248 + 1);
                }
                loop_init_5 = false;
                int _e198 = k_5;
                if ((_e198 < 4)) {
                } else {
                    break;
                }
                {
                    int _e202 = k_5;
                    vec3 _e204 = g_1.c[_e202];
                    vec3 a_7 = (_e204 - X);
                    int _e207 = k_5;
                    vec3 _e213 = g_1.c[((_e207 + 1) & 3)];
                    vec3 b_6 = (_e213 - X);
                    float da = (dot(N_6, a_7) - (0.0001 * length(a_7)));
                    float db = (dot(N_6, b_6) - (0.0001 * length(b_6)));
                    if ((da >= 0.0)) {
                        int _e227 = nQ;
                        Q[_e227] = a_7;
                        int _e230 = nQ;
                        nQ = (_e230 + 1);
                    }
                    if (((da >= 0.0) != (db >= 0.0))) {
                        int _e237 = nQ;
                        Q[_e237] = (a_7 + ((b_6 - a_7) * (da / (da - db))));
                        int _e245 = nQ;
                        nQ = (_e245 + 1);
                    }
                }
            }
            int _e251 = nQ;
            g_1.nP = _e251;
            g_1.rAng = 0.0;
            int _e254 = nQ;
            if ((_e254 < 3)) {
                g_1.A = 0.0;
                GLight _e259 = g_1;
                return _e259;
            }
            bool loop_init_6 = true;
            while(true) {
                if (!loop_init_6) {
                    int _e289 = k_6;
                    k_6 = (_e289 + 1);
                }
                loop_init_6 = false;
                int _e262 = k_6;
                if ((_e262 < 5)) {
                } else {
                    break;
                }
                {
                    int _e265 = k_6;
                    int _e266 = nQ;
                    if ((_e265 >= _e266)) {
                        break;
                    }
                    int _e268 = k_6;
                    vec3 _e270 = Q[_e268];
                    int _e271 = k_6;
                    vec3 _e273 = Q[_e271];
                    int _e274 = k_6;
                    vec3 _e276 = Q[_e274];
                    vec3 u_5 = (_e270 * inversesqrt(max(dot(_e273, _e276), 1e-30)));
                    int _e283 = k_6;
                    g_1.P[_e283] = vec2(dot(u_5, T), dot(u_5, B));
                }
            }
            vec2 o_3 = g_1.P[0];
            bool loop_init_7 = true;
            while(true) {
                if (!loop_init_7) {
                    int _e391 = k_7;
                    k_7 = (_e391 + 1);
                }
                loop_init_7 = false;
                int _e307 = k_7;
                if ((_e307 < 4)) {
                } else {
                    break;
                }
                {
                    int _e310 = k_7;
                    int _e313 = nQ;
                    if (((_e310 + 1) >= _e313)) {
                        break;
                    }
                    int _e316 = k_7;
                    vec2 _e318 = g_1.P[_e316];
                    vec2 a_8 = (_e318 - o_3);
                    int _e321 = k_7;
                    vec2 _e325 = g_1.P[(_e321 + 1)];
                    vec2 b_7 = (_e325 - o_3);
                    float cr = ((a_8.x * b_7.y) - (b_7.x * a_8.y));
                    float _e334 = A2_;
                    A2_ = (_e334 + cr);
                    vec2 _e336 = Cn;
                    Cn = (_e336 + ((a_8 + b_7) * cr));
                    float _e340 = Ixx;
                    Ixx = (_e340 + ((((a_8.x * a_8.x) + (a_8.x * b_7.x)) + (b_7.x * b_7.x)) * cr));
                    float _e354 = Iyy;
                    Iyy = (_e354 + ((((a_8.y * a_8.y) + (a_8.y * b_7.y)) + (b_7.y * b_7.y)) * cr));
                    float _e368 = Ixy;
                    Ixy = (_e368 + (((((a_8.x * b_7.y) + ((2.0 * a_8.x) * a_8.y)) + ((2.0 * b_7.x) * b_7.y)) + (b_7.x * a_8.y)) * cr));
                }
            }
            vec3 _e395 = g_1.c[1];
            vec3 _e398 = g_1.c[0];
            vec3 _e402 = g_1.c[3];
            vec3 _e405 = g_1.c[0];
            vec3 ln = cross((_e395 - _e398), (_e402 - _e405));
            bool loop_init_8 = true;
            while(true) {
                if (!loop_init_8) {
                    int _e448 = k_8;
                    k_8 = (_e448 + 1);
                }
                loop_init_8 = false;
                int _e413 = k_8;
                if ((_e413 < 5)) {
                } else {
                    break;
                }
                {
                    int _e416 = k_8;
                    int _e417 = nQ;
                    if ((_e416 >= _e417)) {
                        break;
                    }
                    int _e419 = k_8;
                    vec3 a_9 = Q[_e419];
                    int _e422 = k_8;
                    int _e425 = k_8;
                    int _e428 = nQ;
                    vec3 b_8 = Q[(((_e425 + 1) < _e428) ? (_e422 + 1) : 0)];
                    vec3 _e434 = F;
                    vec3 _e445 = ltcEdgeVFF((a_9 * inversesqrt(max(dot(a_9, a_9), 1e-30))), (b_8 * inversesqrt(max(dot(b_8, b_8), 1e-30))));
                    F = (_e434 + _e445);
                }
            }
            vec3 _e452 = F;
            vec3 _e460 = g_1.c[0];
            g_1.A = ((dot(ln, (X - _e460)) < 0.0) ? 0.0 : (PI * max(-(dot(_e452, N_6)), 0.0)));
            float _e468 = g_1.A;
            if ((_e468 <= 0.0)) {
                GLight _e471 = g_1;
                return _e471;
            }
            float _e472 = A2_;
            float _e477 = g_1.A;
            float _e482 = A2_;
            float wChord = ((abs(_e482) < 1e-9) ? 0.0 : smoothstep(0.25, 0.6, ((0.5 * abs(_e472)) / _e477)));
            if ((wChord > 0.0)) {
                vec2 _e490 = Cn;
                float _e491 = A2_;
                vec2 Cl = (_e490 / vec2((3.0 * _e491)));
                float _e496 = Ixx;
                float _e499 = Ixy;
                float _e502 = Ixy;
                float _e505 = Iyy;
                float _e511 = A2_;
                mat2x2 E2_ = (mat2x2(vec2((_e496 / 6.0), (_e499 / 12.0)), vec2((_e502 / 12.0), (_e505 / 6.0))) * (1.0 / _e511));
                mat2x2 _e516 = outer2_(Cl, Cl);
                mat2x2 _e521 = psd2_((2.0 * (E2_ - _e516)), 1e-8);
                g_1.S = _e521;
                g_1.C = (o_3 + Cl);
            }
            if ((wChord < 1.0)) {
                vec3 _e526 = F;
                vec3 Ld = normalize(-(_e526));
                vec2 Cr = vec2(dot(Ld, T), dot(Ld, B));
                mat2x2 _e533 = mat2Diag(0.0);
                Vs = _e533;
                bool loop_init_9 = true;
                while(true) {
                    if (!loop_init_9) {
                        int _e552 = k_9;
                        k_9 = (_e552 + 1);
                    }
                    loop_init_9 = false;
                    int _e537 = k_9;
                    if ((_e537 < 5)) {
                    } else {
                        break;
                    }
                    {
                        int _e540 = k_9;
                        int _e541 = nQ;
                        if ((_e540 >= _e541)) {
                            break;
                        }
                        int _e544 = k_9;
                        vec2 _e546 = g_1.P[_e544];
                        vec2 dv = (_e546 - Cr);
                        mat2x2 _e548 = Vs;
                        mat2x2 _e549 = outer2_(dv, dv);
                        Vs = (_e548 + _e549);
                    }
                }
                mat2x2 _e554 = Vs;
                int _e555 = nQ;
                Vs = (_e554 * (1.0 / float(_e555)));
                float va = Vs[0][0];
                float vc = Vs[1][1];
                float vb = Vs[0][1];
                float vm = (0.5 * (va + vc));
                float vd = (0.5 * (va - vc));
                float vr = sqrt(((vd * vd) + (vb * vb)));
                vec2 e1_ = ((vr <= 1e-12) ? vec2(1.0, 0.0) : normalize(((vd >= 0.0) ? vec2((vd + vr), vb) : vec2(vb, (vr - vd)))));
                vec2 e2_ = vec2(-(e1_.y), e1_.x);
                float s1_ = max((0.6666667 * (vm + vr)), 1e-8);
                float _e603 = g_1.A;
                float _e606 = sq((_e603 / TAU));
                float s2_ = clamp((_e606 / s1_), 1e-8, s1_);
                mat2x2 _e610 = outer2_(e1_, e1_);
                mat2x2 _e612 = outer2_(e2_, e2_);
                mat2x2 Sr = ((s1_ * _e610) + (s2_ * _e612));
                mat2x2 _e620 = g_1.S;
                g_1.S = (((1.0 - wChord) * Sr) + (wChord * _e620));
                vec2 _e625 = g_1.C;
                g_1.C = mix(Cr, _e625, wChord);
            }
            float _e630 = g_1.C.x;
            float _e634 = g_1.C.y;
            vec2 _e638 = g_1.C;
            vec2 _e640 = g_1.C;
            g_1.L = normalize((((_e630 * T) + (_e634 * B)) + (sqrt(max((1.0 - dot(_e638, _e640)), 0.0)) * N_6)));
            float _e652 = g_1.A;
            vec3 _e655 = g_1.L;
            g_1.rAng = sqrt((_e652 / (PI * max(dot(N_6, _e655), 0.05))));
        }
    }
    GLight _e662 = g_1;
    return _e662;
}

float keySn(vec3 X_1, vec3 V_5, vec3 N_7) {
    bool local_1 = false;
    int _e5 = _group_0_binding_0_vs.uKeyLight;
    if (!((_e5 < 0))) {
        int _e13 = _group_0_binding_0_vs.uKeyLight;
        local_1 = (_e13 >= MAX_LIGHTS);
    } else {
        local_1 = true;
    }
    bool _e17 = local_1;
    if (_e17) {
        return 2.0;
    }
    int _e23 = _group_0_binding_0_vs.uKeyLight;
    vec3 _e25 = _group_0_binding_0_vs.uLightPos[_e23];
    vec3 dL = (_e25 - X_1);
    vec3 L_5 = (dL * inversesqrt(max(dot(dL, dL), 1e-20)));
    return max(dot(N_7, (L_5 + V_5)), 0.25);
}

Lattice latticeOf(mat2x2 E, float pitch) {
    Lattice L = Lattice(mat2x2(0.0), mat2x2(0.0), ivec2(0), ivec2(0), 0, false);
    bool local_2 = false;
    L.G = (pitch * E);
    L.Gi = (transpose(E) * (1.0 / pitch));
    L.ku = ivec2(0);
    L.kv = ivec2(0);
    L.det = 1;
    L.wrap = false;
    float _e23 = _group_0_binding_0_vs.uWrapMm.x;
    if ((_e23 <= 0.0)) {
        float _e31 = _group_0_binding_0_vs.uWrapMm.y;
        local_2 = (_e31 <= 0.0);
    } else {
        local_2 = false;
    }
    bool _e35 = local_2;
    if (_e35) {
        Lattice _e36 = L;
        return _e36;
    }
    float _e41 = _group_0_binding_0_vs.uWrapMm.x;
    float _e45 = _group_0_binding_0_vs.uWrapMm.x;
    float _e53 = _group_0_binding_0_vs.uWrapMm.y;
    float _e57 = _group_0_binding_0_vs.uWrapMm.y;
    vec2 P_4 = vec2(((_e45 > 0.0) ? _e41 : LATTICE_OPEN_MM), ((_e57 > 0.0) ? _e53 : LATTICE_OPEN_MM));
    mat2x2 Et = transpose(E);
    vec2 ku = roundEven((Et * vec2((P_4.x / pitch), 0.0)));
    vec2 kv = roundEven((Et * vec2(0.0, (P_4.y / pitch))));
    ivec2 iu = ivec2(ku);
    ivec2 iv = ivec2(kv);
    int det = ((iu.x * iv.y) - (iv.x * iu.y));
    if ((det == 0)) {
        Lattice _e86 = L;
        return _e86;
    }
    mat2x2 K = mat2x2(ku, kv);
    mat2x2 _e96 = inverse2_(K);
    L.G = (mat2x2(vec2(P_4.x, 0.0), vec2(0.0, P_4.y)) * _e96);
    L.Gi = (K * mat2x2(vec2((1.0 / P_4.x), 0.0), vec2(0.0, (1.0 / P_4.y))));
    L.ku = iu;
    L.kv = ((det > 0) ? iv : -(iv));
    L.det = ((det > 0) ? det : -(det));
    L.wrap = true;
    Lattice _e124 = L;
    return _e124;
}

int floorDivPos(int a_1, int b_1) {
    return ((a_1 >= 0) ? (a_1 / b_1) : -((((b_1 - 1) - a_1) / b_1)));
}

ivec2 latticeCell(Lattice L_1, ivec2 k_10) {
    if (!(L_1.wrap)) {
        return k_10;
    }
    int _e14 = floorDivPos(((L_1.kv.y * k_10.x) - (L_1.kv.x * k_10.y)), L_1.det);
    int _e25 = floorDivPos(((L_1.ku.x * k_10.y) - (L_1.ku.y * k_10.x)), L_1.det);
    return ((k_10 - (_e14 * L_1.ku)) - (_e25 * L_1.kv));
}

vec2 wrapDelta(vec2 d_in_1) {
    vec2 d = vec2(0.0);
    d = d_in_1;
    float _e5 = _group_0_binding_0_vs.uWrapMm.x;
    if ((_e5 > 0.0)) {
        float _e9 = d.x;
        float _e13 = _group_0_binding_0_vs.uWrapMm.x;
        float _e15 = d.x;
        float _e19 = _group_0_binding_0_vs.uWrapMm.x;
        d.x = (_e9 - (_e13 * roundEven((_e15 / _e19))));
    }
    float _e27 = _group_0_binding_0_vs.uWrapMm.y;
    if ((_e27 > 0.0)) {
        float _e31 = d.y;
        float _e35 = _group_0_binding_0_vs.uWrapMm.y;
        float _e37 = d.y;
        float _e41 = _group_0_binding_0_vs.uWrapMm.y;
        d.y = (_e31 - (_e35 * roundEven((_e37 / _e41))));
    }
    vec2 _e46 = d;
    return _e46;
}

vec2 wrapFreq(vec2 f_in) {
    vec2 f_2 = vec2(0.0);
    f_2 = f_in;
    float _e5 = _group_0_binding_0_vs.uWrapMm.x;
    if ((_e5 > 0.0)) {
        float _e10 = f_2.x;
        float _e14 = _group_0_binding_0_vs.uWrapMm.x;
        float _e20 = _group_0_binding_0_vs.uWrapMm.x;
        f_2.x = (roundEven((_e10 * _e14)) / _e20);
    }
    float _e25 = _group_0_binding_0_vs.uWrapMm.y;
    if ((_e25 > 0.0)) {
        float _e30 = f_2.y;
        float _e34 = _group_0_binding_0_vs.uWrapMm.y;
        float _e40 = _group_0_binding_0_vs.uWrapMm.y;
        f_2.y = (roundEven((_e30 * _e34)) / _e40);
    }
    vec2 _e42 = f_2;
    return _e42;
}

float sigmaAlong(Footprint F_2, vec2 n_1) {
    return sqrt(max(dot(n_1, (F_2.S * n_1)), 1e-14));
}

vec2 bowSlope(vec2 p_1) {
    vec2 _e3 = _group_0_binding_0_vs.uCardSizeMm;
    vec2 c_14 = (p_1 - (0.5 * _e3));
    float _e9 = _group_0_binding_0_vs.uBowMm;
    float _e17 = _group_0_binding_0_vs.uCardSizeMm.x;
    float _e21 = _group_0_binding_0_vs.uCardSizeMm.x;
    float _e28 = _group_0_binding_0_vs.uBowMm;
    float _e36 = _group_0_binding_0_vs.uCardSizeMm.y;
    float _e40 = _group_0_binding_0_vs.uCardSizeMm.y;
    int _e47 = _group_0_binding_0_vs.uBowAxis;
    return ((_e47 == 1) ? vec2(0.0, (((8.0 * _e28) * c_14.y) / (_e36 * _e40))) : vec2((((8.0 * _e9) * c_14.x) / (_e17 * _e21)), 0.0));
}

void wavesSlope(ivec2 range, vec2 p_2, Footprint F_3, inout vec2 slope, inout mat2x2 sig) {
    int k_11 = 0;
    slope = vec2(0.0);
    mat2x2 _e8 = mat2Diag(0.0);
    sig = _e8;
    int n_2 = min(range.y, (32 - min(max(range.x, 0), 32)));
    bool loop_init_10 = true;
    while(true) {
        if (!loop_init_10) {
            int _e63 = k_11;
            k_11 = (_e63 + 1);
        }
        loop_init_10 = false;
        int _e19 = k_11;
        if ((_e19 < n_2)) {
        } else {
            break;
        }
        {
            int _e24 = k_11;
            vec4 w_7 = _group_0_binding_0_vs.uWave[(range.x + _e24)];
            float G_1 = exp((-19.739208 * dot(w_7.xy, (F_3.S * w_7.xy))));
            vec2 gA = ((TAU * w_7.z) * w_7.xy);
            float ph = fract((dot(w_7.xy, p_2) + w_7.w));
            vec2 _e46 = slope;
            slope = (_e46 + ((G_1 * gA) * cos((TAU * ph))));
            mat2x2 _e53 = sig;
            mat2x2 _e59 = outer2_(gA, gA);
            sig = (_e53 + ((0.5 * (1.0 - (G_1 * G_1))) * _e59));
        }
    }
    return;
}

mat3x3 frameFromSlope(vec3 T_1, vec3 B_1, vec3 N_8, vec2 s_5) {
    vec3 n_3 = normalize(((N_8 - (s_5.x * T_1)) - (s_5.y * B_1)));
    vec3 t_6 = normalize((T_1 - (n_3 * dot(T_1, n_3))));
    return mat3x3(t_6, cross(n_3, t_6), n_3);
}

float D_GGX(float NoH, float a_2) {
    float a2_ = (a_2 * a_2);
    float d_4 = (((NoH * NoH) * (a2_ - 1.0)) + 1.0);
    return (a2_ / (PI * max((d_4 * d_4), 1e-20)));
}

float V_SmithGGXCorrelated(float NoL, float NoV, float a_3) {
    float a2_1 = (a_3 * a_3);
    float gv = (NoL * sqrt((((NoV * NoV) * (1.0 - a2_1)) + a2_1)));
    float gL = (NoV * sqrt((((NoL * NoL) * (1.0 - a2_1)) + a2_1)));
    return (0.5 / max((gv + gL), 1e-6));
}

float coatT(vec3 Nc_1, vec3 L_2, vec3 V_7) {
    float _e7 = fresnelDiel(max(dot(Nc_1, L_2), 0.0), 1.5);
    float _e14 = fresnelDiel(max(dot(Nc_1, V_7), 0.0), 1.5);
    return ((1.0 - _e7) * (1.0 - _e14));
}

float wearSmudge(vec2 p_4) {
    float m_2 = 0.0;
    int k_12 = 0;
    bool loop_init_11 = true;
    while(true) {
        if (!loop_init_11) {
            int _e65 = k_12;
            k_12 = (_e65 + 1);
        }
        loop_init_11 = false;
        int _e5 = k_12;
        if ((_e5 < 3)) {
        } else {
            break;
        }
        {
            int _e8 = k_12;
            vec3 _e12 = rnd3_(ivec2(_e8, 0), 1406590987u);
            int _e13 = k_12;
            vec3 _e17 = rnd3_(ivec2(_e13, 1), 1406590987u);
            vec2 _e24 = _group_0_binding_0_vs.uCardSizeMm;
            vec2 c_15 = (vec2(6.0, 8.0) + (_e12.xy * (_e24 - vec2(12.0, 16.0))));
            vec2 s_14 = (0.5 * mix(vec2(6.0), vec2(14.0), _e17.xy));
            vec2 e_17 = vec2(cos((PI * _e17.z)), sin((PI * _e17.z)));
            vec2 _e49 = wrapDelta((p_4 - c_15));
            vec2 u_6 = (vec2(dot(_e49, e_17), dot(_e49, vec2(-(e_17.y), e_17.x))) / s_14);
            float _e58 = m_2;
            m_2 = max(_e58, exp((-0.5 * dot(u_6, u_6))));
        }
    }
    float _e67 = m_2;
    return _e67;
}

float wearMottle(vec2 p_5, Footprint F_5) {
    float M = 0.0;
    int k_13 = 0;
    bool loop_init_12 = true;
    while(true) {
        if (!loop_init_12) {
            int _e49 = k_13;
            k_13 = (_e49 + 1);
        }
        loop_init_12 = false;
        int _e6 = k_13;
        if ((_e6 < 3)) {
        } else {
            break;
        }
        {
            int _e9 = k_13;
            vec3 _e13 = rnd3_(ivec2(_e9, 2), 175628299u);
            float lam_8 = (5.0 * exp2((2.0 * _e13.x)));
            vec2 _e31 = wrapFreq((vec2(cos((PI * _e13.y)), sin((PI * _e13.y))) / vec2(lam_8)));
            float G_2 = exp((-19.739208 * dot(_e31, (F_5.S * _e31))));
            float _e38 = M;
            M = (_e38 + (G_2 * sin((TAU * fract((dot(_e31, p_5) + _e13.z))))));
        }
    }
    float _e51 = M;
    return (_e51 / 3.0);
}

float wearDust(vec2 p_6, Footprint F_6) {
    mat2x2 _e4 = mat2Diag(1.0);
    Lattice _e5 = latticeOf(_e4, 5.0);
    ivec2 cell_1 = ivec2(floor((_e5.Gi * p_6)));
    ivec2 _e10 = latticeCell(_e5, cell_1);
    vec3 _e12 = rnd3_(_e10, 3495362571u);
    float _e16 = _group_0_binding_0_vs.uWear;
    if ((_e12.z >= (0.3 * _e16))) {
        return 0.0;
    }
    vec3 _e22 = rnd3_(_e10, 3495366667u);
    vec2 c_16 = (_e5.G * ((vec2(cell_1) + vec2(0.15)) + (0.7 * _e12.xy)));
    float r_4 = mix(0.015, 0.05, _e22.x);
    mat2x2 _e41 = mat2Diag(((0.25 * r_4) * r_4));
    mat2x2 S_2 = (F_6.S + _e41);
    float det_1 = max(determinant(S_2), 1e-20);
    vec2 d_5 = (p_6 - c_16);
    mat2x2 _e47 = inverse2_(S_2);
    float e_18 = dot(d_5, (_e47 * d_5));
    return min(((((PI * r_4) * r_4) * exp((-0.5 * e_18))) / (TAU * sqrt(det_1))), 1.0);
}

Wear wearAt(vec2 p_7, Footprint F_7) {
    Wear w = Wear(0.0, 0.0, 0.0, 0.0);
    w.alphaAdd = 0.0;
    w.gloss = 1.0;
    w.mottle = 1.0;
    w.dust = 0.0;
    float _e13 = _group_0_binding_0_vs.uWear;
    if ((_e13 <= 0.0)) {
        Wear _e16 = w;
        return _e16;
    }
    float _e17 = wearSmudge(p_7);
    float _e21 = _group_0_binding_0_vs.uWear;
    w.alphaAdd = ((0.12 * _e21) * _e17);
    float _e28 = _group_0_binding_0_vs.uWear;
    w.gloss = (1.0 - ((0.15 * _e28) * _e17));
    float _e37 = _group_0_binding_0_vs.uWear;
    float _e40 = wearMottle(p_7, F_7);
    w.mottle = (1.0 + ((0.35 * _e37) * _e40));
    float _e45 = wearDust(p_7, F_7);
    w.dust = _e45;
    Wear _e46 = w;
    return _e46;
}

vec3 scratchLobe(GLight g_3, vec3 V_8, mat3x3 fC, vec2 p_8, Footprint F_8, mat2x2 ScCard) {
    bool local_4 = false;
    bool local_5 = false;
    bool local_6 = false;
    bool local_7 = false;
    float acc = 0.0;
    int j = 0;
    int i_3 = 0;
    int k_14 = 0;
    float _e8 = _group_0_binding_0_vs.uWear;
    if (!((_e8 <= 0.0))) {
        local_4 = (g_3.kind != 1);
    } else {
        local_4 = true;
    }
    bool _e18 = local_4;
    if (!(_e18)) {
        local_5 = (g_3.A <= 0.0);
    } else {
        local_5 = true;
    }
    bool _e26 = local_5;
    if (_e26) {
        return vec3(0.0);
    }
    vec3 Nc_4 = fC[2];
    vec3 Hs = (g_3.L + V_8);
    float sn = dot(Hs, Nc_4);
    if (!((sn <= 0.0))) {
        local_6 = (dot(Nc_4, g_3.L) <= 0.0);
    } else {
        local_6 = true;
    }
    bool _e43 = local_6;
    if (!(_e43)) {
        local_7 = (dot(Nc_4, V_8) <= 0.0);
    } else {
        local_7 = true;
    }
    bool _e51 = local_7;
    if (_e51) {
        return vec3(0.0);
    }
    float _e58 = fresnelDiel(dot(normalize(Hs), g_3.L), 1.5);
    float halfW = (sn * 0.57735026);
    float edge = (0.05 * sn);
    float _e66 = sq((sn * 0.02));
    float base2_ = (_e66 + (0.5 * (g_3.S[0].x + g_3.S[1].y)));
    mat2x2 _e78 = mat2Diag(1.0);
    Lattice _e79 = latticeOf(_e78, 2.0);
    vec2 cf = (_e79.Gi * p_8);
    ivec2 c0_ = (ivec2(floor(cf)) - ivec2(1));
    bool loop_init_13 = true;
    while(true) {
        if (!loop_init_13) {
            int _e208 = j;
            j = (_e208 + 1);
        }
        loop_init_13 = false;
        int _e92 = j;
        if ((_e92 < 3)) {
        } else {
            break;
        }
        {
            i_3 = 0;
            bool loop_init_14 = true;
            while(true) {
                if (!loop_init_14) {
                    int _e205 = i_3;
                    i_3 = (_e205 + 1);
                }
                loop_init_14 = false;
                int _e96 = i_3;
                if ((_e96 < 3)) {
                } else {
                    break;
                }
                {
                    int _e98 = i_3;
                    int _e99 = j;
                    ivec2 cell_2 = (c0_ + ivec2(_e98, _e99));
                    ivec2 _e102 = latticeCell(_e79, cell_2);
                    k_14 = 0;
                    bool loop_init_15 = true;
                    while(true) {
                        if (!loop_init_15) {
                            int _e202 = k_14;
                            k_14 = (_e202 + 1);
                        }
                        loop_init_15 = false;
                        int _e105 = k_14;
                        if ((_e105 < 2)) {
                        } else {
                            break;
                        }
                        {
                            int _e110 = k_14;
                            vec3 _e114 = rnd3_(_e102, (WEAR_SEED ^ (1551499264u + uint(_e110))));
                            float _e118 = _group_0_binding_0_vs.uWear;
                            if ((_e114.z >= (0.6 * _e118))) {
                                continue;
                            }
                            int _e124 = k_14;
                            vec3 _e128 = rnd3_(_e102, (WEAR_SEED ^ (1551564800u + uint(_e124))));
                            vec2 c_17 = (_e79.G * (vec2(cell_2) + _e114.xy));
                            vec2 dir = vec2(cos((PI * _e128.x)), sin((PI * _e128.x)));
                            vec2 nrm = vec2(-(dir.y), dir.x);
                            float hl = (mix(0.2, 1.0, _e128.y) * 2.0);
                            float ws = mix(0.002, 0.004, _e128.z);
                            vec2 d_6 = (p_8 - c_17);
                            float along = dot(d_6, dir);
                            float across = dot(d_6, nrm);
                            float _e159 = sigmaAlong(F_8, nrm);
                            float sPerp = max(_e159, ws);
                            float _e161 = sigmaAlong(F_8, dir);
                            float _e164 = gaussCdf(((hl - along) / _e161));
                            float _e168 = gaussCdf(((-(hl) - along) / _e161));
                            float lenW = (_e164 - _e168);
                            float _e170 = gauss1_(across, sPerp);
                            float cov = ((ws * _e170) * lenW);
                            if ((cov < 1e-8)) {
                                continue;
                            }
                            vec3 t3_ = normalize(((dir.x * fC[0]) + (dir.y * fC[1])));
                            vec3 n3_ = cross(Nc_4, t3_);
                            float qPar = dot(Hs, t3_);
                            float qPerp = dot(Hs, n3_);
                            float sPar2_ = (base2_ + dot(dir, (ScCard * dir)));
                            float win = (1.0 - smoothstep((halfW - edge), (halfW + edge), abs(qPerp)));
                            float _e195 = acc;
                            float _e197 = gauss1_(qPar, sqrt(sPar2_));
                            acc = (_e195 + ((cov * _e197) * win));
                        }
                    }
                }
            }
        }
    }
    float _e214 = acc;
    return (((((g_3.rad * g_3.A) * _e58) * _e214) / (2.0 * halfW)) * g_3.rgb);
}

vec3 dustRadiance(vec3 E_1, vec3 V_9, vec3 Nc_2) {
    float co = clamp(dot(Nc_2, V_9), 0.0, 1.0);
    float _e11 = sq((1.0 - co));
    return ((0.12732396 * E_1) * (1.0 + (3.0 * _e11)));
}

vec4 etaOrdFor(int light, float fam) {
    int li = min(max(light, 0), 3);
    float fc = clamp(fam, 0.0, 2.0);
    int f0_ = int(floor(fc));
    int f1_ = min((f0_ + 1), 2);
    vec4 _e20 = _group_0_binding_0_vs.uEtaOrd[((3 * li) + f0_)];
    vec4 _e27 = _group_0_binding_0_vs.uEtaOrd[((3 * li) + f1_)];
    return mix(_e20, _e27, (fc - float(f0_)));
}

float orderEff(int m_3, float lam_4, float hNm, float nc_4, float ciIn, float coIn) {
    float x_8 = min(((((PI * nc_4) * hNm) * (ciIn + coIn)) / max(lam_4, 1.0)), 5.5);
    float _e17 = besselJ(abs(m_3), x_8);
    return (_e17 * _e17);
}

vec2 besselJPair(int m_4, float x_5) {
    float t_2 = 1.0;
    float jm1_ = 0.0;
    float jm = 0.0;
    float h_1 = (0.5 * x_5);
    if ((1 < m_4)) {
        float _e8 = t_2;
        t_2 = (_e8 * (h_1 / 1.0));
    }
    if ((2 < m_4)) {
        float _e14 = t_2;
        t_2 = (_e14 * (h_1 / 2.0));
    }
    if ((3 < m_4)) {
        float _e20 = t_2;
        t_2 = (_e20 * (h_1 / 3.0));
    }
    if ((4 < m_4)) {
        float _e26 = t_2;
        t_2 = (_e26 * (h_1 / 4.0));
    }
    if ((5 < m_4)) {
        float _e32 = t_2;
        t_2 = (_e32 * (h_1 / 5.0));
    }
    if ((6 < m_4)) {
        float _e38 = t_2;
        t_2 = (_e38 * (h_1 / 6.0));
    }
    if ((7 < m_4)) {
        float _e44 = t_2;
        t_2 = (_e44 * (h_1 / 7.0));
    }
    if ((8 < m_4)) {
        float _e50 = t_2;
        t_2 = (_e50 * (h_1 / 8.0));
    }
    float h2_1 = (h_1 * h_1);
    float fm = float(m_4);
    float _e60 = jm1_;
    float _e61 = t_2;
    jm1_ = (_e60 + _e61);
    float _e63 = jm;
    float _e64 = t_2;
    jm = (_e63 + ((_e64 * h_1) / (0.0 + fm)));
    float _e70 = t_2;
    t_2 = (_e70 * (-(h2_1) / (1.0 * (0.0 + fm))));
    float _e78 = jm1_;
    float _e79 = t_2;
    jm1_ = (_e78 + _e79);
    float _e81 = jm;
    float _e82 = t_2;
    jm = (_e81 + ((_e82 * h_1) / (1.0 + fm)));
    float _e88 = t_2;
    t_2 = (_e88 * (-(h2_1) / (2.0 * (1.0 + fm))));
    float _e96 = jm1_;
    float _e97 = t_2;
    jm1_ = (_e96 + _e97);
    float _e99 = jm;
    float _e100 = t_2;
    jm = (_e99 + ((_e100 * h_1) / (2.0 + fm)));
    float _e106 = t_2;
    t_2 = (_e106 * (-(h2_1) / (3.0 * (2.0 + fm))));
    float _e114 = jm1_;
    float _e115 = t_2;
    jm1_ = (_e114 + _e115);
    float _e117 = jm;
    float _e118 = t_2;
    jm = (_e117 + ((_e118 * h_1) / (3.0 + fm)));
    float _e124 = t_2;
    t_2 = (_e124 * (-(h2_1) / (4.0 * (3.0 + fm))));
    float _e132 = jm1_;
    float _e133 = t_2;
    jm1_ = (_e132 + _e133);
    float _e135 = jm;
    float _e136 = t_2;
    jm = (_e135 + ((_e136 * h_1) / (4.0 + fm)));
    float _e142 = t_2;
    t_2 = (_e142 * (-(h2_1) / (5.0 * (4.0 + fm))));
    float _e150 = jm1_;
    float _e151 = t_2;
    jm1_ = (_e150 + _e151);
    float _e153 = jm;
    float _e154 = t_2;
    jm = (_e153 + ((_e154 * h_1) / (5.0 + fm)));
    float _e160 = t_2;
    t_2 = (_e160 * (-(h2_1) / (6.0 * (5.0 + fm))));
    float _e168 = jm1_;
    float _e169 = t_2;
    jm1_ = (_e168 + _e169);
    float _e171 = jm;
    float _e172 = t_2;
    jm = (_e171 + ((_e172 * h_1) / (6.0 + fm)));
    float _e178 = t_2;
    t_2 = (_e178 * (-(h2_1) / (7.0 * (6.0 + fm))));
    float _e186 = jm1_;
    float _e187 = t_2;
    jm1_ = (_e186 + _e187);
    float _e189 = jm;
    float _e190 = t_2;
    jm = (_e189 + ((_e190 * h_1) / (7.0 + fm)));
    float _e196 = t_2;
    t_2 = (_e196 * (-(h2_1) / (8.0 * (7.0 + fm))));
    float _e204 = jm;
    float _e205 = jm1_;
    return vec2(_e204, _e205);
}

float orderEffD(int m_5, float lam_5, float hNm_1, float nc_5, float ciIn_1, float coIn_1, inout float dlnEta) {
    bool local_8 = false;
    float l_9 = max(lam_5, 1.0);
    float xr = ((((PI * nc_5) * hNm_1) * (ciIn_1 + coIn_1)) / l_9);
    float x_9 = min(xr, 5.5);
    vec2 _e19 = besselJPair(max(m_5, 1), x_9);
    if ((xr < 5.5)) {
        local_8 = (abs(_e19.x) > 0.001);
    } else {
        local_8 = false;
    }
    bool _e38 = local_8;
    dlnEta = (_e38 ? ((2.0 * (float(m_5) - ((x_9 * _e19.y) / _e19.x))) / l_9) : 0.0);
    return (_e19.x * _e19.x);
}

float etaSlope(vec4 e_2, float lam_6) {
    bool local_9 = false;
    float x_10 = ((lam_6 - 430.0) / 80.0);
    if (!((x_10 <= 0.0))) {
        local_9 = (x_10 >= 3.0);
    } else {
        local_9 = true;
    }
    bool _e14 = local_9;
    if (_e14) {
        return 0.0;
    }
    return ((x_10 < 1.0) ? ((e_2.y - e_2.x) / 80.0) : ((x_10 < 2.0) ? ((e_2.z - e_2.y) / 80.0) : ((e_2.w - e_2.z) / 80.0)));
}

vec4 mirrorF1_(float hNm_3, float nc_7, float ciIn_3, float coIn_3, vec4 etaM) {
    vec4 f_3 = vec4(0.0);
    int k_15 = 0;
    bool loop_init_16 = true;
    while(true) {
        if (!loop_init_16) {
            int _e31 = k_15;
            k_15 = (_e31 + 1);
        }
        loop_init_16 = false;
        int _e8 = k_15;
        if ((_e8 < 4)) {
        } else {
            break;
        }
        {
            int _e18 = k_15;
            float _e23 = besselJ(0, min(((((PI * nc_7) * hNm_3) * (ciIn_3 + coIn_3)) / SPEC_NODES[_e18]), 5.5));
            int _e24 = k_15;
            int _e26 = k_15;
            f_3[_e24] = ((etaM[_e26] * _e23) * _e23);
        }
    }
    vec4 _e33 = f_3;
    return _e33;
}

vec3 elemMirror(GLight g_5, vec3 Lp_1, vec3 Vp_1, Elem e_4, mat2x2 ScCard_2, vec3 T_3, vec3 B_3, float Tc_1, vec3 mirRgb) {
    bool local_14 = false;
    bool local_15 = false;
    float ciIn_4 = dot(e_4.n, Lp_1);
    float coIn_4 = dot(e_4.n, Vp_1);
    if (!((ciIn_4 <= 0.0))) {
        local_14 = (coIn_4 <= 0.0);
    } else {
        local_14 = true;
    }
    bool _e21 = local_14;
    if (!(_e21)) {
        local_15 = (g_5.A <= 0.0);
    } else {
        local_15 = true;
    }
    bool _e29 = local_15;
    if (_e29) {
        return vec3(0.0);
    }
    vec3 t_7 = cross(e_4.n, e_4.g);
    vec3 H = (e_4.nc * (Lp_1 + Vp_1));
    vec2 q = vec2(dot(H, e_4.g), dot(H, t_7));
    float sn_1 = dot(H, e_4.n);
    mat2x2 R = mat2x2(vec2(dot(T_3, e_4.g), dot(T_3, t_7)), vec2(dot(B_3, e_4.g), dot(B_3, t_7)));
    float _e60 = sq((sn_1 * e_4.sigS));
    float _e63 = sq((sn_1 * e_4.tauF));
    mat2x2 _e67 = mat2Diag(((_e60 + _e63) + e_4.iso2_));
    mat2x2 _e70 = psd2_((((R * (ScCard_2 + g_5.S)) * transpose(R)) + _e67), 1e-10);
    float det_2 = max(((_e70[0].x * _e70[1].y) - (_e70[0].y * _e70[0].y)), 1e-14);
    float e0_ = max((((((_e70[1].y * q.x) * q.x) - (((2.0 * _e70[0].y) * q.x) * q.y)) + ((_e70[0].x * q.y) * q.y)) / det_2), 0.0);
    return (((((g_5.rad * g_5.A) * Tc_1) * exp((-0.5 * e0_))) / (TAU * sqrt(det_2))) * mirRgb);
}

vec3 mirrorMeanField(GLight g_9, vec3 Lp_3, vec3 Vp_3, vec3 N_10, vec3 T_6, vec3 B_6, float nc_9, float sigQ_1, float tiltRMS_1, float Tc_5, vec3 mirRgb_2) {
    if ((g_9.A <= 0.0)) {
        return vec3(0.0);
    }
    vec3 H_1 = (nc_9 * (Lp_3 + Vp_3));
    vec2 q_1 = vec2(dot(H_1, T_6), dot(H_1, B_6));
    float _e24 = sq((dot(H_1, N_10) * tiltRMS_1));
    float s2_1 = max((((sigQ_1 * sigQ_1) + _e24) + (0.5 * (g_9.S[0].x + g_9.S[1].y))), 1e-10);
    return (((((g_9.rad * g_9.A) * Tc_5) * exp(((-0.5 * dot(q_1, q_1)) / s2_1))) / (TAU * s2_1)) * mirRgb_2);
}

float sigmaToRough(float sigDir) {
    return sqrt((max(sigDir, 0.0) * 0.70710677));
}

vec2 dfgApprox(float NoV_1, float rough) {
    vec4 c0_1 = vec4(-1.0, -0.0275, -0.572, 0.022);
    vec4 c1_ = vec4(1.0, 0.0425, 1.04, -0.04);
    vec4 r_5 = ((rough * c0_1) + c1_);
    float a004_ = ((min((r_5.x * r_5.x), exp2((-9.28 * clamp(NoV_1, 0.0, 1.0)))) * r_5.x) + r_5.y);
    return ((vec2(-1.04, 1.04) * a004_) + r_5.zw);
}

vec4 printUvDerivs(vec2 p_9) {
    return vec4(0.0);
}

vec3 printSrgbToLinear(vec3 c_10) {
    return mix(pow(((c_10 + vec3(0.055)) / vec3(1.055)), vec3(2.4)), (c_10 / vec3(12.92)), lessThanEqual(c_10, vec3(0.04045)));
}

mat2x2 glitterAxes(int layer) {
    if ((layer == 1)) {
        return mat2x2(vec2(0.7986355, 0.60181504), vec2(-0.60181504, 0.7986355));
    }
    if ((layer == 2)) {
        return mat2x2(vec2(0.32556814, 0.94551855), vec2(-0.94551855, 0.32556814));
    }
    if ((layer < 0)) {
        return mat2x2(vec2(0.94551855, 0.32556814), vec2(-0.32556814, 0.94551855));
    }
    mat2x2 _e29 = mat2Diag(1.0);
    return _e29;
}

vec2 glitterOffset(int layer_1) {
    return ((layer_1 < 0) ? vec2(0.597, 0.333) : (vec2(0.371, 0.619) * float(layer_1)));
}

Flake makeFlake(ivec2 cell, ivec2 hc, uint salt_1, mat2x2 G, vec2 o_1, float tiltRMS_2) {
    Flake f_4 = Flake(vec2(0.0), 0.0, vec2(0.0), vec2(0.0), 0.0, 0.0, 0.0);
    vec3 _e6 = rnd3_(hc, salt_1);
    vec3 _e9 = rnd3_(hc, (salt_1 ^ 2654435769u));
    vec3 _e12 = rnd3_(hc, (salt_1 ^ 2246822507u));
    f_4.c = (G * (((vec2(cell) + vec2(0.5)) + (0.08 * (_e6.xy - vec2(0.5)))) - o_1));
    f_4.rot = (_e6.z * TAU);
    vec2 _e34 = gauss2_(_e9.xy);
    f_4.s = (tiltRMS_2 * _e34);
    float th = (_e9.z * PI);
    f_4.gCard = vec2(cos(th), sin(th));
    float _e47 = _group_0_binding_0_vs.uInvDRange.x;
    float _e51 = _group_0_binding_0_vs.uInvDRange.y;
    f_4.invD = mix(_e47, _e51, _e12.x);
    f_4.rr = _e12.y;
    f_4.h = _e12.z;
    Flake _e58 = f_4;
    return _e58;
}

float glitterSd(vec2 p_in, float D_1, int shape) {
    vec2 p_10 = vec2(0.0);
    p_10 = p_in;
    if ((shape == 0)) {
        vec3 k_31 = vec3(-0.8660254, 0.5, 0.57735026);
        float r_6 = (0.5 * D_1);
        vec2 _e12 = p_10;
        p_10 = abs(_e12);
        vec2 _e14 = p_10;
        vec2 _e16 = p_10;
        p_10 = (_e14 - ((2.0 * min(dot(k_31.xy, _e16), 0.0)) * k_31.xy));
        vec2 _e25 = p_10;
        float _e27 = p_10.x;
        p_10 = (_e25 - vec2(clamp(_e27, (-(k_31.z) * r_6), (k_31.z * r_6)), r_6));
        vec2 _e36 = p_10;
        float _e39 = p_10.y;
        return (length(_e36) * sign(_e39));
    }
    if ((shape == 1)) {
        vec2 _e44 = p_10;
        vec2 q_2 = (abs(_e44) - vec2((0.5 * D_1)));
        return (length(max(q_2, vec2(0.0))) + min(max(q_2.x, q_2.y), 0.0));
    }
    vec2 _e60 = p_10;
    return (length(_e60) - (0.5 * D_1));
}

float sdFlake(vec2 p_11, float D_2) {
    int _e4 = _group_0_binding_0_vs.uShape;
    float _e5 = glitterSd(p_11, D_2, _e4);
    return _e5;
}

CovK glitterCovK(Footprint F_9, float D_3, float area) {
    CovK k_21 = CovK(mat2x2(0.0), 0.0, 0.0);
    mat2x2 _e7 = mat2Diag(((D_3 * D_3) / 16.0));
    mat2x2 Sb = (F_9.S + _e7);
    mat2x2 _e11 = inverse2_(Sb);
    k_21.SI = _e11;
    k_21.nrm = (area / (TAU * sqrt(max(determinant(Sb), 1e-30))));
    k_21.kSz = smoothstep(0.5, 2.0, ((0.5 * D_3) / max(F_9.sMin, 1e-9)));
    CovK _e30 = k_21;
    return _e30;
}

float glitterCoverage(CovK k_22, Footprint F_10, vec2 dl, float sd) {
    float cPt = min((k_22.nrm * exp((-0.5 * dot(dl, (k_22.SI * dl))))), 1.0);
    float l_10 = length(dl);
    float _e21 = sigmaAlong(F_10, ((l_10 > 1e-9) ? (dl / vec2(l_10)) : F_10.eMaj));
    float cSd = clamp((0.5 - (sd / (2.5 * _e21))), 0.0, 1.0);
    return mix(cPt, cSd, k_22.kSz);
}

float glitterIso2_(float Dmm) {
    float _e7 = sq((0.242 / max((Dmm * 1000.0), 1.0)));
    return _e7;
}

float glitterFam(float invD) {
    float _e4 = _group_0_binding_0_vs.uInvDRange.y;
    float _e8 = _group_0_binding_0_vs.uInvDRange.x;
    float r_7 = (_e4 - _e8);
    float _e13 = _group_0_binding_0_vs.uInvDRange.y;
    return ((r_7 > 1e-12) ? clamp(((2.0 * (_e13 - invD)) / r_7), 0.0, 2.0) : 1.0);
}

Elem glitterElem(vec2 s_9, vec2 gCard, float invD_in, float Dmm_1, mat3x3 fF, float w_in) {
    Elem e_9 = Elem(vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    e_9.n = normalize(((fF[2] - (s_9.x * fF[0])) - (s_9.y * fF[1])));
    vec3 g0_ = ((gCard.x * fF[0]) + (gCard.y * fF[1]));
    vec3 _e27 = e_9.n;
    vec3 _e29 = e_9.n;
    e_9.g = normalize((g0_ - (_e27 * dot(g0_, _e29))));
    e_9.invD = invD_in;
    float _e38 = _group_0_binding_0_vs.uDepthNm;
    e_9.hNm = _e38;
    float _e42 = _group_0_binding_0_vs.uNc;
    e_9.nc = _e42;
    e_9.sigS = 0.0;
    float _e48 = _group_0_binding_0_vs.uTauF;
    e_9.tauF = _e48;
    e_9.fanQ = 0.0;
    e_9.sigTheta = 0.0;
    e_9.sigFrel = 0.0;
    float _e56 = glitterIso2_(Dmm_1);
    e_9.iso2_ = _e56;
    e_9.w = w_in;
    float _e59 = glitterFam(invD_in);
    e_9.fam = _e59;
    Elem _e60 = e_9;
    return _e60;
}

Elem starElem(vec2 p_12, vec2 cStar, vec2 s_10, float Dmm_2, mat3x3 fF_1, Footprint F_11, float w_1) {
    Elem e_10 = Elem(vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    vec2 r_8 = (p_12 - cStar);
    float rl = length(r_8);
    float _e20 = _group_0_binding_0_vs.uInvDRange.x;
    float _e24 = _group_0_binding_0_vs.uInvDRange.y;
    Elem _e28 = glitterElem(s_10, ((rl > 0.02) ? (r_8 / vec2(rl)) : vec2(1.0, 0.0)), (0.5 * (_e20 + _e24)), Dmm_2, fF_1, w_1);
    e_10 = _e28;
    e_10.fam = 1.0;
    e_10.sigTheta = (sqrt((0.5 * (F_11.S[0].x + F_11.S[1].y))) / max(rl, 0.02));
    Elem _e46 = e_10;
    return _e46;
}

FLight flightNone() {
    FLight l = FLight(0, 0, 0.0, mat2x2(0.0), vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0, vec3(0.0));
    l.slot = 0;
    l.spd = 0;
    l.radA = 0.0;
    mat2x2 _e9 = mat2Diag(1e-8);
    l.S = _e9;
    l.Lp = vec3(0.0, 0.0, 1.0);
    l.Tc = 0.0;
    l.mir = vec3(0.0);
    l.lmin = 0.0;
    l.ltr = 0.0;
    l.ring = vec3(0.0);
    FLight _e27 = l;
    return _e27;
}

FLight flightMake(int slot_in, GLight g_10, vec3 Lp_in, float Tc_in, vec3 mir_in, mat2x2 ScCard_7) {
    FLight l_1 = FLight(0, 0, 0.0, mat2x2(0.0), vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0, vec3(0.0));
    l_1.slot = slot_in;
    l_1.spd = g_10.spd;
    l_1.radA = ((g_10.A > 0.0) ? (g_10.rad * g_10.A) : 0.0);
    l_1.S = g_10.S;
    l_1.Lp = Lp_in;
    l_1.Tc = Tc_in;
    l_1.mir = mir_in;
    l_1.ring = vec3(0.0);
    mat2x2 St = (ScCard_7 + g_10.S);
    float m_10 = (0.5 * (St[0].x + St[1].y));
    float d_7 = (0.5 * (St[0].x - St[1].y));
    l_1.lmin = max((m_10 - sqrt(((d_7 * d_7) + (St[0].y * St[0].y)))), 0.0);
    l_1.ltr = (2.0 * m_10);
    FLight _e58 = l_1;
    return _e58;
}

GLight flightG(FLight l_2) {
    GLight g_11 = GLight(0, 0, 0.0, 0.0, 0.0, vec3(0.0), vec3(0.0), mat2x2(0.0), vec2(0.0), vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)), vec2[5](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0)), 0);
    int k_23 = 0;
    int k_24 = 0;
    g_11.kind = 1;
    g_11.spd = l_2.spd;
    g_11.rad = l_2.radA;
    g_11.A = ((l_2.radA > 0.0) ? 1.0 : 0.0);
    g_11.rAng = 0.0;
    g_11.L = l_2.Lp;
    g_11.rgb = vec3(1.0);
    g_11.S = l_2.S;
    g_11.C = vec2(0.0);
    g_11.nP = 0;
    bool loop_init_17 = true;
    while(true) {
        if (!loop_init_17) {
            int _e40 = k_23;
            k_23 = (_e40 + 1);
        }
        loop_init_17 = false;
        int _e31 = k_23;
        if ((_e31 < 4)) {
        } else {
            break;
        }
        {
            int _e35 = k_23;
            g_11.c[_e35] = vec3(0.0);
        }
    }
    bool loop_init_18 = true;
    while(true) {
        if (!loop_init_18) {
            int _e53 = k_24;
            k_24 = (_e53 + 1);
        }
        loop_init_18 = false;
        int _e44 = k_24;
        if ((_e44 < 5)) {
        } else {
            break;
        }
        {
            int _e48 = k_24;
            g_11.P[_e48] = vec2(0.0);
        }
    }
    GLight _e55 = g_11;
    return _e55;
}

vec3 glitterMirror(FLight l_4, vec3 Vp_6, Elem e_12, mat2x2 ScCard_9, mat3x3 fF_3) {
    vec3 H_2 = (e_12.nc * (l_4.Lp + Vp_6));
    vec3 t_8 = cross(e_12.n, e_12.g);
    vec2 q_3 = vec2(dot(H_2, e_12.g), dot(H_2, t_8));
    float sn_2 = dot(H_2, e_12.n);
    float _e23 = sq((sn_2 * e_12.tauF));
    float ub = (((1.1 * l_4.ltr) + (2.0 * (_e23 + e_12.iso2_))) + 1e-10);
    if ((dot(q_3, q_3) > (36.0 * ub))) {
        return vec3(0.0);
    }
    GLight _e37 = flightG(l_4);
    vec3 _e43 = elemMirror(_e37, l_4.Lp, Vp_6, e_12, ScCard_9, fF_3[0], fF_3[1], l_4.Tc, l_4.mir);
    return _e43;
}

float glitterWindow(float lo_1, float hi, float s_in_1) {
    float s_11 = 0.0;
    float f_5 = 0.0;
    int k_26 = -1;
    s_11 = s_in_1;
    float _e4 = s_11;
    s_11 = max(_e4, 1e-6);
    bool loop_init_19 = true;
    while(true) {
        if (!loop_init_19) {
            int _e30 = k_26;
            k_26 = (_e30 + 1);
        }
        loop_init_19 = false;
        int _e11 = k_26;
        if ((_e11 <= 1)) {
        } else {
            break;
        }
        {
            int _e14 = k_26;
            float o_4 = (float(_e14) * PI);
            float _e18 = f_5;
            float _e20 = s_11;
            float _e22 = gaussCdf(((hi + o_4) / _e20));
            float _e24 = s_11;
            float _e26 = gaussCdf(((o_4 - lo_1) / _e24));
            f_5 = (_e18 + (_e22 - _e26));
        }
    }
    float _e32 = f_5;
    return clamp(max(_e32, ((lo_1 + hi) / PI)), 0.0, 1.0);
}

float gatedBinomial(float N_12, float p_15, vec3 u_3) {
    bool local_30 = false;
    if (!((N_12 < 1.0))) {
        local_30 = (p_15 <= 0.0);
    } else {
        local_30 = true;
    }
    bool _e11 = local_30;
    if (_e11) {
        return 0.0;
    }
    if ((u_3.x >= (1.0 - pow((1.0 - min(p_15, 1.0)), N_12)))) {
        return 0.0;
    }
    float mu = ((N_12 - 1.0) * p_15);
    float sg = sqrt(max((mu * (1.0 - p_15)), 0.0));
    vec2 _e33 = gauss2_(u_3.yz);
    return (1.0 + max(0.0, floor(((mu + (sg * _e33.x)) + 0.5))));
}

void vfxVertexMain() {
    vec2 position = _p2vs_location0;
    CardOut o = CardOut(vec4(0.0), vec3(0.0), vec3(0.0), vec2(0.0));
    vec2 uv_5 = ((position * 0.5) + vec2(0.5));
    vec2 _e11 = _group_0_binding_0_vs.uCardWorldMm;
    vec3 local_34 = vec3((((uv_5 - vec2(0.5)) * _e11) * 0.001), 0.0);
    mat3x3 _e21 = _group_0_binding_0_vs.uCardRot;
    o.worldPos = (_e21 * local_34);
    mat3x3 _e26 = _group_0_binding_0_vs.uPrevCardRot;
    o.prevWorldPos = (_e26 * local_34);
    o.uv = uv_5;
    mat4x4 _e31 = _group_0_binding_0_vs.uViewProj;
    mat3x3 _e34 = _group_0_binding_0_vs.uVisRot;
    vec4 clip = (_e31 * vec4((_e34 * local_34), 1.0));
    int _e53 = _group_0_binding_0_vs.uPersp;
    o.position = ((_e53 == 1) ? vec4(clip.xy, ((clip.z + clip.w) * 0.5), clip.w) : vec4(position, 0.0, 1.0));
    CardOut _e57 = o;
    gl_Position = _e57.position;
    _vs2fs_location0 = _e57.worldPos;
    _vs2fs_location1 = _e57.prevWorldPos;
    _vs2fs_location2 = _e57.uv;
    return;
}


void main() {
    vfxVertexMain();
    gl_Position.z = 2.0 * gl_Position.z - gl_Position.w;
    gl_PointSize = 1.0;
}
`, frag: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }
vec4 vfxTextureGrad(highp sampler2D s, vec2 c, vec2 dx, vec2 dy) { return textureGrad(s, vfxFlipUV(c), vec2(dx.x, -dx.y), vec2(-dy.x, dy.y)); }
#define vfxDFdy(x) (-dFdy(x))

struct Uniforms {
    vec3 cameraPosition;
    vec4 srcRectUv;
    mat3x3 uCardRot;
    mat3x3 uPrevCardRot;
    mat3x3 uVisRot;
    mat4x4 uViewProj;
    vec2 uCardWorldMm;
    vec2 uCardSizeMm;
    int uPersp;
    int uMaxOrder;
    int uGhB;
    int uVorR;
    int uFlakeR;
    int uBCells;
    int uBBins;
    int uBLevels;
    mat4x4 uSpecProj[5];
    ivec4 uLightType;
    ivec4 uLightOrder;
    ivec4 uLightSpd;
    vec4 uLightRadius;
    vec4 uLightRad;
    vec3 uLightPos[4];
    vec3 uPrevLightPos[4];
    vec3 uLightU[4];
    vec3 uLightW[4];
    vec3 uLightRGB[4];
    vec4 uEtaOrd[12];
    vec4 uEtaMir[4];
    vec4 uEtaEnv;
    int uKeyLight;
    float uBowMm;
    int uBowAxis;
    vec4 uWave[32];
    ivec2 uWaveBoard;
    ivec2 uWaveCoat;
    int uBumpMode;
    vec2 uBumpScale;
    vec2 uBumpK;
    vec2 uWrapMm;
    float uCoatAlpha;
    float uWear;
    float uEnvMaxLod;
    mat3x3 uEnvRot;
    float uEnvIntensity;
    int uEnvUniform;
    vec4 uBinLam[2];
    mat3x3 uBinW[8];
    float uBinWidth;
    float uInk;
    int uMask;
    vec4 uPrintRect;
    int uPrintOwn;
    int uDebugLight;
    float uFlakeD;
    float uCell;
    float uFlakeArea;
    float uVisFrac;
    float uTiltRMS;
    float uTauF;
    float uCoverage;
    float uDepthNm;
    float uNc;
    float uStarD;
    float uStarOcc;
    int uShape;
    int uLayers;
    vec2 uInvDRange;
    uint uSeed;
    vec3 uBaseColor;
};
struct CardOut {
    vec4 position;
    vec3 worldPos;
    vec3 prevWorldPos;
    vec2 uv;
};
struct GLight {
    int kind;
    int spd;
    float rad;
    float A;
    float rAng;
    vec3 L;
    vec3 rgb;
    mat2x2 S;
    vec2 C;
    vec3 c[4];
    vec2 P[5];
    int nP;
};
struct Lattice {
    mat2x2 G;
    mat2x2 Gi;
    ivec2 ku;
    ivec2 kv;
    int det;
    bool wrap;
};
struct Footprint {
    mat2x2 S;
    float area;
    float sMaj;
    float sMin;
    vec2 eMaj;
};
struct Wear {
    float alphaAdd;
    float gloss;
    float mottle;
    float dust;
};
struct Elem {
    vec3 n;
    vec3 g;
    float invD;
    float hNm;
    float nc;
    float sigS;
    float tauF;
    float fanQ;
    float sigTheta;
    float sigFrel;
    float iso2_;
    float w;
    float fam;
};
struct Print {
    float W;
    vec3 T2_;
    vec3 onWhite;
    float silver;
};
struct Flake {
    vec2 c;
    float rot;
    vec2 s;
    vec2 gCard;
    float invD;
    float rr;
    float h;
};
struct CovK {
    mat2x2 SI;
    float nrm;
    float kSz;
};
struct FLight {
    int slot;
    int spd;
    float radA;
    mat2x2 S;
    vec3 Lp;
    float Tc;
    vec3 mir;
    float lmin;
    float ltr;
    vec3 ring;
};
struct GlitterA {
    vec3 ord;
    vec3 mir;
    vec3 env;
    float kept;
    float cover;
    float coverS;
};
const int NSPD = 5;
const int MAX_LIGHTS = 4;
const int NB = 8;
const int IBL_ORDERS = 1;
const int DISCRETE_LIGHTS = 4;
const int DISCRETE_LIGHTS_B = 2;
const int WEAR_CELLS = 3;
const int FLAKE_ENV = 1;
const int EMB_POM_STEPS = 16;
const int EMB_SHADOW_STEPS = 12;
const int PAPER_LAYERS = 2;
const int ENV_LEVELS = 7;
const float ENV_SIZE = 128.0;
const float PI = 3.1415927;
const float TAU = 6.2831855;
const float ENC_S = 0.25;
const vec3 LUMA_SRGB = vec3(0.2126, 0.7152, 0.0722);
const vec3 LUMA_P3_ = vec3(0.229, 0.6917, 0.0793);
const float CMF_L0_ = 300.0;
const float CMF_SPAN = 1024.0;
const float CMF_ROWS = 41.0;
const float CMF_LO = 301.0;
const float CMF_HI = 1323.0;
const vec3 CMF_CENTROID = vec3(600.0, 550.0, 460.0);
const vec4 SPEC_NODES = vec4(430.0, 510.0, 590.0, 670.0);
const float LATTICE_OPEN_MM = 2048.0;
const float FOOTPRINT_KA = 16.0;
const uint WEAR_SEED = 11u;
const uint GLITTER_STAR_SALT = 1792u;
const float NEBULA_FBAR = 0.092;

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D uCmfConv;

uniform highp sampler2D uLtc1;

uniform highp sampler2D uLtc2;

uniform highp sampler2D uBumpMom;

uniform highp sampler2D uBumpCross;

uniform highp sampler2D uEnv;

uniform highp sampler2D uPrintSrc;

vec3 vWorldPos = vec3(0.0);

vec3 vPrevWorldPos = vec3(0.0);

vec2 vUv = vec2(0.0);

vec2 vHoloUv = vec2(0.0);

vec3 vN = vec3(0.0);

vec3 vT = vec3(0.0);

vec3 vB = vec3(0.0);

float vOcc = 0.0;

vec4 fragColor = vec4(0.0);

FLight fl[4] = FLight[4](FLight(0, 0, 0.0, mat2x2(0.0), vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0, vec3(0.0)), FLight(0, 0, 0.0, mat2x2(0.0), vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0, vec3(0.0)), FLight(0, 0, 0.0, mat2x2(0.0), vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0, vec3(0.0)), FLight(0, 0, 0.0, mat2x2(0.0), vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0, vec3(0.0)));

smooth in vec3 _vs2fs_location0;
smooth in vec3 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

mat2x2 mat2Diag(float s) {
    return mat2x2(vec2(s, 0.0), vec2(0.0, s));
}

mat2x2 outer2_(vec2 a, vec2 b) {
    return mat2x2((a * b.x), (a * b.y));
}

mat2x2 inverse2_(mat2x2 m) {
    return (mat2x2(vec2(m[1].y, -(m[0].y)), vec2(-(m[1].x), m[0].x)) * (1.0 / determinant(m)));
}

vec2 upUv(vec2 uv) {
    return vec2(uv.x, (1.0 - uv.y));
}

vec2 upGrad(vec2 g) {
    return vec2(g.x, -(g.y));
}

vec2 octEncode(vec3 d_in) {
    vec3 d_2 = (d_in / vec3(((abs(d_in.x) + abs(d_in.y)) + abs(d_in.z))));
    vec2 s_12 = vec2(((d_2.x >= 0.0) ? 1.0 : -1.0), ((d_2.y >= 0.0) ? 1.0 : -1.0));
    vec2 e_15 = ((d_2.z >= 0.0) ? d_2.xy : ((vec2(1.0) - abs(d_2.yx)) * s_12));
    return ((e_15 * 0.5) + vec2(0.5));
}

vec3 octDecode(vec2 uv_1) {
    vec3 n = vec3(0.0);
    vec2 f_6 = ((uv_1 * 2.0) - vec2(1.0));
    n = vec3(f_6, ((1.0 - abs(f_6.x)) - abs(f_6.y)));
    float _e16 = n.z;
    float t_3 = max(-(_e16), 0.0);
    float _e21 = n.x;
    float _e24 = n.x;
    n.x = (_e21 + ((_e24 >= 0.0) ? -(t_3) : t_3));
    float _e30 = n.y;
    float _e33 = n.y;
    n.y = (_e30 + ((_e33 >= 0.0) ? -(t_3) : t_3));
    vec3 _e38 = n;
    return normalize(_e38);
}

float sq(float x) {
    return (x * x);
}

float max3_(vec3 c) {
    return max(max(c.x, c.y), c.z);
}

uvec3 pcg3d(uvec3 v_in) {
    uvec3 v = uvec3(0u);
    v = v_in;
    uvec3 _e2 = v;
    v = ((_e2 * 1664525u) + uvec3(1013904223u));
    uint _e9 = v.x;
    uint _e11 = v.y;
    uint _e13 = v.z;
    v.x = (_e9 + (_e11 * _e13));
    uint _e17 = v.y;
    uint _e19 = v.z;
    uint _e21 = v.x;
    v.y = (_e17 + (_e19 * _e21));
    uint _e25 = v.z;
    uint _e27 = v.x;
    uint _e29 = v.y;
    v.z = (_e25 + (_e27 * _e29));
    uvec3 _e32 = v;
    uvec3 _e33 = v;
    v = (_e32 ^ (_e33 >> uvec3(16u)));
    uint _e39 = v.x;
    uint _e41 = v.y;
    uint _e43 = v.z;
    v.x = (_e39 + (_e41 * _e43));
    uint _e47 = v.y;
    uint _e49 = v.z;
    uint _e51 = v.x;
    v.y = (_e47 + (_e49 * _e51));
    uint _e55 = v.z;
    uint _e57 = v.x;
    uint _e59 = v.y;
    v.z = (_e55 + (_e57 * _e59));
    uvec3 _e62 = v;
    return _e62;
}

vec3 rnd3_(ivec2 c_1, uint salt) {
    uvec3 _e7 = pcg3d(uvec3(uvec2((c_1 + ivec2(1048576))), salt));
    return (vec3((_e7 >> uvec3(8u))) * 5.9604645e-8);
}

vec2 gauss2_(vec2 u) {
    float r_1 = sqrt((-2.0 * log(max(u.x, 1e-7))));
    return (r_1 * vec2(cos((TAU * u.y)), sin((TAU * u.y))));
}

float erfA(float x_1) {
    float x2_ = (x_1 * x_1);
    return (sign(x_1) * sqrt(max((1.0 - exp(((-(x2_) * (1.2732395 + (0.147 * x2_))) / (1.0 + (0.147 * x2_))))), 0.0)));
}

float gaussPdf(float u_1) {
    return (0.3989423 * exp(((-0.5 * u_1) * u_1)));
}

float gaussCdf(float u_2) {
    float z = (abs(u_2) * 0.70710677);
    float t_4 = (1.0 / (1.0 + (0.3275911 * z)));
    float y = ((t_4 * (0.2548296 + (t_4 * (-0.28449672 + (t_4 * (1.4214138 + (t_4 * (-1.4531521 + (t_4 * 1.0614054))))))))) * exp((-(z) * z)));
    return ((u_2 >= 0.0) ? (1.0 - (0.5 * y)) : (0.5 * y));
}

float gauss1_(float x_2, float s_in) {
    float s_1 = 0.0;
    s_1 = s_in;
    float _e3 = s_1;
    s_1 = max(_e3, 1e-12);
    float _e9 = s_1;
    float _e10 = s_1;
    float _e14 = s_1;
    return (exp((((-0.5 * x_2) * x_2) / (_e9 * _e10))) * (0.3989423 / _e14));
}

float besselJ(int m_1, float x_3) {
    float term = 1.0;
    int i_1 = 1;
    float s_2 = 0.0;
    int k = 1;
    float h = (0.5 * x_3);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e19 = i_1;
            i_1 = (_e19 + 1);
        }
        loop_init = false;
        int _e8 = i_1;
        if ((_e8 <= 8)) {
        } else {
            break;
        }
        {
            int _e11 = i_1;
            if ((_e11 <= m_1)) {
                float _e13 = term;
                int _e14 = i_1;
                term = (_e13 * (h / float(_e14)));
            }
        }
    }
    float _e21 = term;
    s_2 = _e21;
    float h2_ = (h * h);
    bool loop_init_1 = true;
    while(true) {
        if (!loop_init_1) {
            int _e42 = k;
            k = (_e42 + 1);
        }
        loop_init_1 = false;
        int _e26 = k;
        if ((_e26 < 8)) {
        } else {
            break;
        }
        {
            float _e29 = term;
            int _e31 = k;
            int _e32 = k;
            term = (_e29 * (-(h2_) / float((_e31 * (_e32 + m_1)))));
            float _e38 = s_2;
            float _e39 = term;
            s_2 = (_e38 + _e39);
        }
    }
    float _e44 = s_2;
    return _e44;
}

float i0e(float k_in) {
    float k_1 = 0.0;
    float t = 0.0;
    k_1 = k_in;
    float _e2 = k_1;
    k_1 = abs(_e2);
    float _e4 = k_1;
    if ((_e4 < 3.75)) {
        float _e7 = k_1;
        t = (_e7 / 3.75);
        float _e11 = t;
        float _e12 = t;
        t = (_e11 * _e12);
        float _e14 = k_1;
        float _e17 = t;
        float _e18 = t;
        float _e19 = t;
        float _e20 = t;
        float _e21 = t;
        float _e22 = t;
        return (exp(-(_e14)) * (1.0 + (_e17 * (3.5156229 + (_e18 * (3.0899425 + (_e19 * (1.2067492 + (_e20 * (0.2659732 + (_e21 * (0.0360768 + (_e22 * 0.0045813)))))))))))));
    }
    float _e43 = k_1;
    float u_4 = (3.75 / _e43);
    float _e71 = k_1;
    return ((0.3989423 + (u_4 * (0.01328592 + (u_4 * (0.00225319 + (u_4 * (-0.00157565 + (u_4 * (0.00916281 + (u_4 * (-0.02057706 + (u_4 * (0.02635537 + (u_4 * (-0.01647633 + (u_4 * 0.00392377)))))))))))))))) / sqrt(_e71));
}

float cosInside(float cAir, float nc) {
    return sqrt(max((1.0 - ((1.0 - (cAir * cAir)) / (nc * nc))), 0.0));
}

float fresnelDiel(float cAir_1, float nc_1) {
    float ci = clamp(cAir_1, 0.0, 1.0);
    float _e5 = cosInside(ci, nc_1);
    float rs = ((ci - (nc_1 * _e5)) / max((ci + (nc_1 * _e5)), 1e-12));
    float rp = (((nc_1 * ci) - _e5) / max(((nc_1 * ci) + _e5), 1e-12));
    return (0.5 * ((rs * rs) + (rp * rp)));
}

vec3 refractIn(vec3 D, vec3 N, float nc_2) {
    vec3 Dt = (D - (N * dot(D, N)));
    return ((Dt / vec3(nc_2)) + (N * sqrt(max((1.0 - (dot(Dt, Dt) / (nc_2 * nc_2))), 0.0))));
}

vec3 refractOut(vec3 Dp, vec3 N_1, float nc_3) {
    bool local = false;
    float c_12 = dot(Dp, N_1);
    vec3 Dt_1 = ((Dp - (N_1 * c_12)) * nc_3);
    float k_30 = (1.0 - dot(Dt_1, Dt_1));
    if (!((k_30 <= 0.0))) {
        local = (c_12 <= 0.0);
    } else {
        local = true;
    }
    bool _e23 = local;
    return (_e23 ? vec3(0.0) : (Dt_1 + (N_1 * sqrt(k_30))));
}

mat2x2 psd2_(mat2x2 S, float eps) {
    vec2 e = vec2(0.0);
    float a_5 = S[0].x;
    float c_13 = S[1].y;
    float b_3 = (0.5 * (S[0].y + S[1].x));
    float m_9 = (0.5 * (a_5 + c_13));
    float d_3 = (0.5 * (a_5 - c_13));
    float r_2 = sqrt(((d_3 * d_3) + (b_3 * b_3)));
    float l1_ = (m_9 + r_2);
    float l2_ = (m_9 - r_2);
    if ((l2_ >= eps)) {
        return mat2x2(vec2(a_5, b_3), vec2(b_3, c_13));
    }
    if ((r_2 <= ((1e-6 * abs(m_9)) + 1e-30))) {
        mat2x2 _e36 = mat2Diag(max(m_9, eps));
        return _e36;
    }
    e = ((d_3 >= 0.0) ? vec2((d_3 + r_2), b_3) : vec2(b_3, (r_2 - d_3)));
    vec2 _e45 = e;
    vec2 _e46 = e;
    e = (_e45 / vec2(length(_e46)));
    float _e51 = e.y;
    float _e54 = e.x;
    vec2 f_7 = vec2(-(_e51), _e54);
    vec2 _e57 = e;
    vec2 _e58 = e;
    mat2x2 _e59 = outer2_(_e57, _e58);
    mat2x2 _e62 = outer2_(f_7, f_7);
    return ((max(l1_, eps) * _e59) + (max(l2_, eps) * _e62));
}

vec3 sanitize(vec3 c_2) {
    uvec3 b_4 = (floatBitsToUint(c_2) & uvec3(2147483647u));
    return mix(c_2, vec3(0.0), greaterThanEqual(b_4, uvec3(2139095040u)));
}

vec4 encodeCard(vec3 c_in) {
    vec3 c_3 = vec3(0.0);
    c_3 = c_in;
    vec3 _e2 = c_3;
    vec3 _e3 = sanitize(_e2);
    float _e10 = vOcc;
    c_3 = (clamp(_e3, vec3(-60000.0), vec3(60000.0)) * (1.0 - _e10));
    vec3 _e14 = c_3;
    float _e15 = max3_(_e14);
    float m_10 = (max(_e15, 0.0) * ENC_S);
    vec3 _e20 = c_3;
    return vec4(((_e20 * ENC_S) / vec3((1.0 + m_10))), 1.0);
}

vec3 gamutMapLuma(vec3 c_4, vec3 lumaW) {
    float Y = dot(c_4, lumaW);
    float mn = min(c_4.x, min(c_4.y, c_4.z));
    if ((Y <= 0.0)) {
        return vec3(0.0);
    }
    if ((mn >= 0.0)) {
        return c_4;
    }
    vec3 e_16 = max(-(c_4), vec3(0.0));
    vec3 e15_ = (e_16 * sqrt(e_16));
    float S_1 = (Y + pow(((e15_.x + e15_.y) + e15_.z), 0.6666667));
    return (vec3(Y) + ((c_4 - vec3(Y)) * (Y / S_1)));
}

float cmfRow(float sigL) {
    return (((4.0 * log2((clamp(sigL, 0.5, 512.0) / 0.5))) + 0.5) / CMF_ROWS);
}

vec3 cmfMills(vec3 x_4) {
    vec3 t_5 = (vec3(1.0) / (vec3(1.0) + (0.23164189 * max(x_4, vec3(0.0)))));
    return ((1.2533141 * t_5) * (vec3(0.2548296) + (t_5 * (vec3(-0.28449672) + (t_5 * (vec3(1.4214138) + (t_5 * (vec3(-1.4531521) + (t_5 * 1.0614054)))))))));
}

vec4 cmfAtlas(highp sampler2D t_1, vec3 c_5, float lod) {
    vec2 _e11 = upUv(vec2(c_5.x, ((c_5.z + c_5.y) / 5.0)));
    vec4 _e12 = vfxTextureLod(t_1, vec2(_e11), lod);
    return _e12;
}

vec3 cmfConv(float lam, float sigL_1, int spd) {
    vec3 c_6 = vec3(0.0);
    float s_13 = clamp(sigL_1, 0.5, 512.0);
    float le_1 = clamp(lam, CMF_LO, CMF_HI);
    float _e15 = cmfRow(s_13);
    vec4 _e19 = cmfAtlas(uCmfConv, vec3(((le_1 - CMF_L0_) / CMF_SPAN), _e15, float(spd)), 0.0);
    c_6 = _e19.xyz;
    if ((lam != le_1)) {
        float d_4 = abs((lam - le_1));
        vec3 A = ((lam < le_1) ? vec3(299.0, 249.0, 159.0) : vec3(723.0, 773.0, 863.0));
        vec3 _e35 = c_6;
        c_6 = (_e35 * exp(((-(d_4) * (vec3(d_4) + (2.0 * A))) / vec3(((2.0 * s_13) * s_13)))));
    }
    vec3 _e49 = c_6;
    return _e49;
}

vec3 specProject(vec4 f, int spd_3) {
    mat4x4 _e5 = _group_0_binding_0_fs.uSpecProj[spd_3];
    return (_e5 * f).xyz;
}

float etaAt(vec4 e_1, float lam_3) {
    float x_6 = clamp(((lam_3 - 430.0) / 80.0), 0.0, 3.0);
    vec4 w_6 = max(vec4(0.0), (vec4(1.0) - abs((vec4(x_6) - vec4(0.0, 1.0, 2.0, 3.0)))));
    return dot(e_1, w_6);
}

vec2 ltcUv(vec3 N_2, vec3 V, float roughness) {
    vec2 uv_2 = vec2(0.0);
    float LUT_SCALE = ((64.0 - 1.0) / 64.0);
    float LUT_BIAS = (0.5 / 64.0);
    float dotNV = clamp(dot(N_2, V), 0.0, 1.0);
    uv_2 = vec2(roughness, sqrt((1.0 - dotNV)));
    vec2 _e16 = uv_2;
    uv_2 = ((_e16 * LUT_SCALE) + vec2(LUT_BIAS));
    vec2 _e20 = uv_2;
    return _e20;
}

float ltcClippedSphereFF(vec3 f_1) {
    float l_8 = length(f_1);
    return max((((l_8 * l_8) + f_1.z) / (l_8 + 1.0)), 0.0);
}

vec3 ltcEdgeVFF(vec3 v1_, vec3 v2_) {
    float x_7 = dot(v1_, v2_);
    float y_1 = abs(x_7);
    float a_6 = (0.8543985 + ((0.4965155 + (0.0145206 * y_1)) * y_1));
    float b_5 = (3.417594 + ((4.1616726 + y_1) * y_1));
    float v_1 = (a_6 / b_5);
    float theta_sintheta = ((x_7 > 0.0) ? v_1 : ((0.5 * inversesqrt(max((1.0 - (x_7 * x_7)), 1e-7))) - v_1));
    return (cross(v1_, v2_) * theta_sintheta);
}

vec3 ltcEvaluate(vec3 N_3, vec3 V_1, vec3 P, mat3x3 mInv, vec3 rectCoords[4]) {
    vec3 T1_ = vec3(0.0);
    vec3 T2_ = vec3(0.0);
    vec3 coords[4] = vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
    vec3 vectorFormFactor = vec3(0.0);
    vec3 v1_1 = (rectCoords[1] - rectCoords[0]);
    vec3 v2_1 = (rectCoords[3] - rectCoords[0]);
    vec3 lightNormal = cross(v1_1, v2_1);
    if ((dot(lightNormal, (P - rectCoords[0])) < 0.0)) {
        return vec3(0.0);
    }
    vec3 Vt = (V_1 - (N_3 * dot(V_1, N_3)));
    T1_ = ((dot(Vt, Vt) < 1e-8) ? normalize(cross(N_3, ((abs(N_3.x) < 0.9) ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)))) : normalize(Vt));
    vec3 _e44 = T1_;
    T2_ = -(cross(N_3, _e44));
    vec3 _e47 = T1_;
    vec3 _e48 = T2_;
    mat3x3 mat = (mInv * transpose(mat3x3(_e47, _e48, N_3)));
    coords[0] = (mat * (rectCoords[0] - P));
    coords[1] = (mat * (rectCoords[1] - P));
    coords[2] = (mat * (rectCoords[2] - P));
    coords[3] = (mat * (rectCoords[3] - P));
    vec3 _e71 = coords[0];
    coords[0] = normalize(_e71);
    vec3 _e75 = coords[1];
    coords[1] = normalize(_e75);
    vec3 _e79 = coords[2];
    coords[2] = normalize(_e79);
    vec3 _e83 = coords[3];
    coords[3] = normalize(_e83);
    vec3 _e88 = vectorFormFactor;
    vec3 _e90 = coords[0];
    vec3 _e92 = coords[1];
    vec3 _e93 = ltcEdgeVFF(_e90, _e92);
    vectorFormFactor = (_e88 + _e93);
    vec3 _e95 = vectorFormFactor;
    vec3 _e97 = coords[1];
    vec3 _e99 = coords[2];
    vec3 _e100 = ltcEdgeVFF(_e97, _e99);
    vectorFormFactor = (_e95 + _e100);
    vec3 _e102 = vectorFormFactor;
    vec3 _e104 = coords[2];
    vec3 _e106 = coords[3];
    vec3 _e107 = ltcEdgeVFF(_e104, _e106);
    vectorFormFactor = (_e102 + _e107);
    vec3 _e109 = vectorFormFactor;
    vec3 _e111 = coords[3];
    vec3 _e113 = coords[0];
    vec3 _e114 = ltcEdgeVFF(_e111, _e113);
    vectorFormFactor = (_e109 + _e114);
    vec3 _e116 = vectorFormFactor;
    float _e117 = ltcClippedSphereFF(_e116);
    return vec3(_e117);
}

float ltcFormFactor(vec3 N_4, vec3 V_2, vec3 P_1, vec3 c_8[4]) {
    vec3 _e17 = ltcEvaluate(N_4, V_2, P_1, mat3x3(vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec3(0.0, 0.0, 1.0)), c_8);
    return _e17.x;
}

float ltcGGX(vec3 N_5, vec3 V_3, vec3 P_2, float alpha, float F0_, vec3 c_9[4]) {
    vec2 _e10 = ltcUv(N_5, V_3, sqrt(clamp(alpha, 0.0001, 1.0)));
    vec2 _e13 = upUv(_e10);
    vec4 t1_ = vfxTextureLod(uLtc1, vec2(_e13), 0.0);
    vec2 _e18 = upUv(_e10);
    vec4 t2_ = vfxTextureLod(uLtc2, vec2(_e18), 0.0);
    mat3x3 mInv_1 = mat3x3(vec3(t1_.x, 0.0, t1_.y), vec3(0.0, 1.0, 0.0), vec3(t1_.z, 0.0, t1_.w));
    vec3 _e41 = ltcEvaluate(N_5, V_3, P_2, mInv_1, c_9);
    return (((F0_ * t2_.x) + ((1.0 - F0_) * t2_.y)) * _e41.x);
}

GLight lightSummary(int i_2, vec3 X, vec3 V_4, vec3 T, vec3 B, vec3 N_6) {
    GLight g_1 = GLight(0, 0, 0.0, 0.0, 0.0, vec3(0.0), vec3(0.0), mat2x2(0.0), vec2(0.0), vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)), vec2[5](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0)), 0);
    int k_2 = 0;
    int k_3 = 0;
    vec3 Q[5] = vec3[5](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
    int nQ = 0;
    int k_4 = 0;
    int k_5 = 0;
    int k_6 = 0;
    float A2_ = 0.0;
    float Ixx = 0.0;
    float Iyy = 0.0;
    float Ixy = 0.0;
    vec2 Cn = vec2(0.0);
    int k_7 = 1;
    vec3 F = vec3(0.0);
    int k_8 = 0;
    mat2x2 Vs = mat2x2(0.0);
    int k_9 = 0;
    int s_14 = min(max(i_2, 0), 3);
    int _e14 = _group_0_binding_0_fs.uLightType[s_14];
    g_1.kind = ((i_2 == s_14) ? _e14 : 0);
    int _e22 = _group_0_binding_0_fs.uLightSpd[s_14];
    g_1.spd = min(max(_e22, 0), 4);
    float _e30 = _group_0_binding_0_fs.uLightRad[s_14];
    g_1.rad = _e30;
    vec3 _e35 = _group_0_binding_0_fs.uLightRGB[s_14];
    g_1.rgb = _e35;
    g_1.A = 0.0;
    g_1.rAng = 0.0;
    g_1.L = N_6;
    mat2x2 _e43 = mat2Diag(1e-8);
    g_1.S = _e43;
    g_1.C = vec2(0.0);
    g_1.nP = 0;
    bool loop_init_2 = true;
    while(true) {
        if (!loop_init_2) {
            int _e60 = k_2;
            k_2 = (_e60 + 1);
        }
        loop_init_2 = false;
        int _e51 = k_2;
        if ((_e51 < 4)) {
        } else {
            break;
        }
        {
            int _e55 = k_2;
            g_1.c[_e55] = vec3(0.0);
        }
    }
    bool loop_init_3 = true;
    while(true) {
        if (!loop_init_3) {
            int _e73 = k_3;
            k_3 = (_e73 + 1);
        }
        loop_init_3 = false;
        int _e64 = k_3;
        if ((_e64 < 5)) {
        } else {
            break;
        }
        {
            int _e68 = k_3;
            g_1.P[_e68] = vec2(0.0);
        }
    }
    int _e76 = g_1.kind;
    if ((_e76 == 1)) {
        vec3 _e82 = _group_0_binding_0_fs.uLightPos[s_14];
        vec3 dP = (_e82 - X);
        float dist = max(length(dP), 1e-6);
        g_1.L = (dP / vec3(dist));
        float _e93 = _group_0_binding_0_fs.uLightRadius[s_14];
        float ap = clamp((_e93 / dist), 1e-5, 0.999);
        g_1.rAng = asin(ap);
        vec3 _e101 = g_1.L;
        vec3 _e104 = g_1.L;
        vec2 lc_1 = vec2(dot(_e101, T), dot(_e104, B));
        vec3 _e108 = g_1.L;
        float cc = max(dot(_e108, N_6), 0.0);
        float r_3 = length(lc_1);
        vec2 er = ((r_3 > 1e-5) ? (lc_1 / vec2(r_3)) : vec2(1.0, 0.0));
        vec2 ep = vec2(-(er.y), er.x);
        float ar = max((ap * cc), 1e-5);
        g_1.A = ((PI * ar) * ap);
        mat2x2 _e136 = outer2_(er, er);
        mat2x2 _e141 = outer2_(ep, ep);
        g_1.S = ((((0.5 * ar) * ar) * _e136) + (((0.5 * ap) * ap) * _e141));
        g_1.C = lc_1;
        if ((cc <= 0.0)) {
            g_1.A = 0.0;
        }
    } else {
        int _e150 = g_1.kind;
        if ((_e150 == 2)) {
            vec3 P0_ = _group_0_binding_0_fs.uLightPos[s_14];
            vec3 U = _group_0_binding_0_fs.uLightU[s_14];
            vec3 W = _group_0_binding_0_fs.uLightW[s_14];
            g_1.c[0] = ((P0_ + U) + W);
            g_1.c[1] = ((P0_ + U) - W);
            g_1.c[2] = ((P0_ - U) - W);
            g_1.c[3] = ((P0_ - U) + W);
            bool loop_init_4 = true;
            while(true) {
                if (!loop_init_4) {
                    int _e194 = k_4;
                    k_4 = (_e194 + 1);
                }
                loop_init_4 = false;
                int _e186 = k_4;
                if ((_e186 < 5)) {
                } else {
                    break;
                }
                {
                    int _e189 = k_4;
                    Q[_e189] = vec3(0.0);
                }
            }
            bool loop_init_5 = true;
            while(true) {
                if (!loop_init_5) {
                    int _e248 = k_5;
                    k_5 = (_e248 + 1);
                }
                loop_init_5 = false;
                int _e198 = k_5;
                if ((_e198 < 4)) {
                } else {
                    break;
                }
                {
                    int _e202 = k_5;
                    vec3 _e204 = g_1.c[_e202];
                    vec3 a_7 = (_e204 - X);
                    int _e207 = k_5;
                    vec3 _e213 = g_1.c[((_e207 + 1) & 3)];
                    vec3 b_6 = (_e213 - X);
                    float da = (dot(N_6, a_7) - (0.0001 * length(a_7)));
                    float db = (dot(N_6, b_6) - (0.0001 * length(b_6)));
                    if ((da >= 0.0)) {
                        int _e227 = nQ;
                        Q[_e227] = a_7;
                        int _e230 = nQ;
                        nQ = (_e230 + 1);
                    }
                    if (((da >= 0.0) != (db >= 0.0))) {
                        int _e237 = nQ;
                        Q[_e237] = (a_7 + ((b_6 - a_7) * (da / (da - db))));
                        int _e245 = nQ;
                        nQ = (_e245 + 1);
                    }
                }
            }
            int _e251 = nQ;
            g_1.nP = _e251;
            g_1.rAng = 0.0;
            int _e254 = nQ;
            if ((_e254 < 3)) {
                g_1.A = 0.0;
                GLight _e259 = g_1;
                return _e259;
            }
            bool loop_init_6 = true;
            while(true) {
                if (!loop_init_6) {
                    int _e289 = k_6;
                    k_6 = (_e289 + 1);
                }
                loop_init_6 = false;
                int _e262 = k_6;
                if ((_e262 < 5)) {
                } else {
                    break;
                }
                {
                    int _e265 = k_6;
                    int _e266 = nQ;
                    if ((_e265 >= _e266)) {
                        break;
                    }
                    int _e268 = k_6;
                    vec3 _e270 = Q[_e268];
                    int _e271 = k_6;
                    vec3 _e273 = Q[_e271];
                    int _e274 = k_6;
                    vec3 _e276 = Q[_e274];
                    vec3 u_5 = (_e270 * inversesqrt(max(dot(_e273, _e276), 1e-30)));
                    int _e283 = k_6;
                    g_1.P[_e283] = vec2(dot(u_5, T), dot(u_5, B));
                }
            }
            vec2 o_3 = g_1.P[0];
            bool loop_init_7 = true;
            while(true) {
                if (!loop_init_7) {
                    int _e391 = k_7;
                    k_7 = (_e391 + 1);
                }
                loop_init_7 = false;
                int _e307 = k_7;
                if ((_e307 < 4)) {
                } else {
                    break;
                }
                {
                    int _e310 = k_7;
                    int _e313 = nQ;
                    if (((_e310 + 1) >= _e313)) {
                        break;
                    }
                    int _e316 = k_7;
                    vec2 _e318 = g_1.P[_e316];
                    vec2 a_8 = (_e318 - o_3);
                    int _e321 = k_7;
                    vec2 _e325 = g_1.P[(_e321 + 1)];
                    vec2 b_7 = (_e325 - o_3);
                    float cr = ((a_8.x * b_7.y) - (b_7.x * a_8.y));
                    float _e334 = A2_;
                    A2_ = (_e334 + cr);
                    vec2 _e336 = Cn;
                    Cn = (_e336 + ((a_8 + b_7) * cr));
                    float _e340 = Ixx;
                    Ixx = (_e340 + ((((a_8.x * a_8.x) + (a_8.x * b_7.x)) + (b_7.x * b_7.x)) * cr));
                    float _e354 = Iyy;
                    Iyy = (_e354 + ((((a_8.y * a_8.y) + (a_8.y * b_7.y)) + (b_7.y * b_7.y)) * cr));
                    float _e368 = Ixy;
                    Ixy = (_e368 + (((((a_8.x * b_7.y) + ((2.0 * a_8.x) * a_8.y)) + ((2.0 * b_7.x) * b_7.y)) + (b_7.x * a_8.y)) * cr));
                }
            }
            vec3 _e395 = g_1.c[1];
            vec3 _e398 = g_1.c[0];
            vec3 _e402 = g_1.c[3];
            vec3 _e405 = g_1.c[0];
            vec3 ln = cross((_e395 - _e398), (_e402 - _e405));
            bool loop_init_8 = true;
            while(true) {
                if (!loop_init_8) {
                    int _e448 = k_8;
                    k_8 = (_e448 + 1);
                }
                loop_init_8 = false;
                int _e413 = k_8;
                if ((_e413 < 5)) {
                } else {
                    break;
                }
                {
                    int _e416 = k_8;
                    int _e417 = nQ;
                    if ((_e416 >= _e417)) {
                        break;
                    }
                    int _e419 = k_8;
                    vec3 a_9 = Q[_e419];
                    int _e422 = k_8;
                    int _e425 = k_8;
                    int _e428 = nQ;
                    vec3 b_8 = Q[(((_e425 + 1) < _e428) ? (_e422 + 1) : 0)];
                    vec3 _e434 = F;
                    vec3 _e445 = ltcEdgeVFF((a_9 * inversesqrt(max(dot(a_9, a_9), 1e-30))), (b_8 * inversesqrt(max(dot(b_8, b_8), 1e-30))));
                    F = (_e434 + _e445);
                }
            }
            vec3 _e452 = F;
            vec3 _e460 = g_1.c[0];
            g_1.A = ((dot(ln, (X - _e460)) < 0.0) ? 0.0 : (PI * max(-(dot(_e452, N_6)), 0.0)));
            float _e468 = g_1.A;
            if ((_e468 <= 0.0)) {
                GLight _e471 = g_1;
                return _e471;
            }
            float _e472 = A2_;
            float _e477 = g_1.A;
            float _e482 = A2_;
            float wChord = ((abs(_e482) < 1e-9) ? 0.0 : smoothstep(0.25, 0.6, ((0.5 * abs(_e472)) / _e477)));
            if ((wChord > 0.0)) {
                vec2 _e490 = Cn;
                float _e491 = A2_;
                vec2 Cl = (_e490 / vec2((3.0 * _e491)));
                float _e496 = Ixx;
                float _e499 = Ixy;
                float _e502 = Ixy;
                float _e505 = Iyy;
                float _e511 = A2_;
                mat2x2 E2_ = (mat2x2(vec2((_e496 / 6.0), (_e499 / 12.0)), vec2((_e502 / 12.0), (_e505 / 6.0))) * (1.0 / _e511));
                mat2x2 _e516 = outer2_(Cl, Cl);
                mat2x2 _e521 = psd2_((2.0 * (E2_ - _e516)), 1e-8);
                g_1.S = _e521;
                g_1.C = (o_3 + Cl);
            }
            if ((wChord < 1.0)) {
                vec3 _e526 = F;
                vec3 Ld = normalize(-(_e526));
                vec2 Cr = vec2(dot(Ld, T), dot(Ld, B));
                mat2x2 _e533 = mat2Diag(0.0);
                Vs = _e533;
                bool loop_init_9 = true;
                while(true) {
                    if (!loop_init_9) {
                        int _e552 = k_9;
                        k_9 = (_e552 + 1);
                    }
                    loop_init_9 = false;
                    int _e537 = k_9;
                    if ((_e537 < 5)) {
                    } else {
                        break;
                    }
                    {
                        int _e540 = k_9;
                        int _e541 = nQ;
                        if ((_e540 >= _e541)) {
                            break;
                        }
                        int _e544 = k_9;
                        vec2 _e546 = g_1.P[_e544];
                        vec2 dv = (_e546 - Cr);
                        mat2x2 _e548 = Vs;
                        mat2x2 _e549 = outer2_(dv, dv);
                        Vs = (_e548 + _e549);
                    }
                }
                mat2x2 _e554 = Vs;
                int _e555 = nQ;
                Vs = (_e554 * (1.0 / float(_e555)));
                float va = Vs[0][0];
                float vc = Vs[1][1];
                float vb = Vs[0][1];
                float vm = (0.5 * (va + vc));
                float vd = (0.5 * (va - vc));
                float vr = sqrt(((vd * vd) + (vb * vb)));
                vec2 e1_ = ((vr <= 1e-12) ? vec2(1.0, 0.0) : normalize(((vd >= 0.0) ? vec2((vd + vr), vb) : vec2(vb, (vr - vd)))));
                vec2 e2_ = vec2(-(e1_.y), e1_.x);
                float s1_ = max((0.6666667 * (vm + vr)), 1e-8);
                float _e603 = g_1.A;
                float _e606 = sq((_e603 / TAU));
                float s2_ = clamp((_e606 / s1_), 1e-8, s1_);
                mat2x2 _e610 = outer2_(e1_, e1_);
                mat2x2 _e612 = outer2_(e2_, e2_);
                mat2x2 Sr = ((s1_ * _e610) + (s2_ * _e612));
                mat2x2 _e620 = g_1.S;
                g_1.S = (((1.0 - wChord) * Sr) + (wChord * _e620));
                vec2 _e625 = g_1.C;
                g_1.C = mix(Cr, _e625, wChord);
            }
            float _e630 = g_1.C.x;
            float _e634 = g_1.C.y;
            vec2 _e638 = g_1.C;
            vec2 _e640 = g_1.C;
            g_1.L = normalize((((_e630 * T) + (_e634 * B)) + (sqrt(max((1.0 - dot(_e638, _e640)), 0.0)) * N_6)));
            float _e652 = g_1.A;
            vec3 _e655 = g_1.L;
            g_1.rAng = sqrt((_e652 / (PI * max(dot(N_6, _e655), 0.05))));
        }
    }
    GLight _e662 = g_1;
    return _e662;
}

float keySn(vec3 X_1, vec3 V_5, vec3 N_7) {
    bool local_1 = false;
    int _e5 = _group_0_binding_0_fs.uKeyLight;
    if (!((_e5 < 0))) {
        int _e13 = _group_0_binding_0_fs.uKeyLight;
        local_1 = (_e13 >= MAX_LIGHTS);
    } else {
        local_1 = true;
    }
    bool _e17 = local_1;
    if (_e17) {
        return 2.0;
    }
    int _e23 = _group_0_binding_0_fs.uKeyLight;
    vec3 _e25 = _group_0_binding_0_fs.uLightPos[_e23];
    vec3 dL = (_e25 - X_1);
    vec3 L_5 = (dL * inversesqrt(max(dot(dL, dL), 1e-20)));
    return max(dot(N_7, (L_5 + V_5)), 0.25);
}

Lattice latticeOf(mat2x2 E, float pitch) {
    Lattice L = Lattice(mat2x2(0.0), mat2x2(0.0), ivec2(0), ivec2(0), 0, false);
    bool local_2 = false;
    L.G = (pitch * E);
    L.Gi = (transpose(E) * (1.0 / pitch));
    L.ku = ivec2(0);
    L.kv = ivec2(0);
    L.det = 1;
    L.wrap = false;
    float _e23 = _group_0_binding_0_fs.uWrapMm.x;
    if ((_e23 <= 0.0)) {
        float _e31 = _group_0_binding_0_fs.uWrapMm.y;
        local_2 = (_e31 <= 0.0);
    } else {
        local_2 = false;
    }
    bool _e35 = local_2;
    if (_e35) {
        Lattice _e36 = L;
        return _e36;
    }
    float _e41 = _group_0_binding_0_fs.uWrapMm.x;
    float _e45 = _group_0_binding_0_fs.uWrapMm.x;
    float _e53 = _group_0_binding_0_fs.uWrapMm.y;
    float _e57 = _group_0_binding_0_fs.uWrapMm.y;
    vec2 P_4 = vec2(((_e45 > 0.0) ? _e41 : LATTICE_OPEN_MM), ((_e57 > 0.0) ? _e53 : LATTICE_OPEN_MM));
    mat2x2 Et = transpose(E);
    vec2 ku = roundEven((Et * vec2((P_4.x / pitch), 0.0)));
    vec2 kv = roundEven((Et * vec2(0.0, (P_4.y / pitch))));
    ivec2 iu = ivec2(ku);
    ivec2 iv = ivec2(kv);
    int det = ((iu.x * iv.y) - (iv.x * iu.y));
    if ((det == 0)) {
        Lattice _e86 = L;
        return _e86;
    }
    mat2x2 K = mat2x2(ku, kv);
    mat2x2 _e96 = inverse2_(K);
    L.G = (mat2x2(vec2(P_4.x, 0.0), vec2(0.0, P_4.y)) * _e96);
    L.Gi = (K * mat2x2(vec2((1.0 / P_4.x), 0.0), vec2(0.0, (1.0 / P_4.y))));
    L.ku = iu;
    L.kv = ((det > 0) ? iv : -(iv));
    L.det = ((det > 0) ? det : -(det));
    L.wrap = true;
    Lattice _e124 = L;
    return _e124;
}

int floorDivPos(int a_1, int b_1) {
    return ((a_1 >= 0) ? (a_1 / b_1) : -((((b_1 - 1) - a_1) / b_1)));
}

ivec2 latticeCell(Lattice L_1, ivec2 k_10) {
    if (!(L_1.wrap)) {
        return k_10;
    }
    int _e14 = floorDivPos(((L_1.kv.y * k_10.x) - (L_1.kv.x * k_10.y)), L_1.det);
    int _e25 = floorDivPos(((L_1.ku.x * k_10.y) - (L_1.ku.y * k_10.x)), L_1.det);
    return ((k_10 - (_e14 * L_1.ku)) - (_e25 * L_1.kv));
}

vec2 wrapDelta(vec2 d_in_1) {
    vec2 d = vec2(0.0);
    d = d_in_1;
    float _e5 = _group_0_binding_0_fs.uWrapMm.x;
    if ((_e5 > 0.0)) {
        float _e9 = d.x;
        float _e13 = _group_0_binding_0_fs.uWrapMm.x;
        float _e15 = d.x;
        float _e19 = _group_0_binding_0_fs.uWrapMm.x;
        d.x = (_e9 - (_e13 * roundEven((_e15 / _e19))));
    }
    float _e27 = _group_0_binding_0_fs.uWrapMm.y;
    if ((_e27 > 0.0)) {
        float _e31 = d.y;
        float _e35 = _group_0_binding_0_fs.uWrapMm.y;
        float _e37 = d.y;
        float _e41 = _group_0_binding_0_fs.uWrapMm.y;
        d.y = (_e31 - (_e35 * roundEven((_e37 / _e41))));
    }
    vec2 _e46 = d;
    return _e46;
}

vec2 wrapFreq(vec2 f_in) {
    vec2 f_2 = vec2(0.0);
    f_2 = f_in;
    float _e5 = _group_0_binding_0_fs.uWrapMm.x;
    if ((_e5 > 0.0)) {
        float _e10 = f_2.x;
        float _e14 = _group_0_binding_0_fs.uWrapMm.x;
        float _e20 = _group_0_binding_0_fs.uWrapMm.x;
        f_2.x = (roundEven((_e10 * _e14)) / _e20);
    }
    float _e25 = _group_0_binding_0_fs.uWrapMm.y;
    if ((_e25 > 0.0)) {
        float _e30 = f_2.y;
        float _e34 = _group_0_binding_0_fs.uWrapMm.y;
        float _e40 = _group_0_binding_0_fs.uWrapMm.y;
        f_2.y = (roundEven((_e30 * _e34)) / _e40);
    }
    vec2 _e42 = f_2;
    return _e42;
}

Footprint footprintOf(vec2 p) {
    Footprint F_1 = Footprint(mat2x2(0.0), 0.0, 0.0, 0.0, vec2(0.0));
    vec2 dx_1 = dFdx(p);
    vec2 _e2 = vfxDFdy(p);
    vec2 dy_1 = -(_e2);
    mat2x2 _e5 = outer2_(dx_1, dx_1);
    mat2x2 _e6 = outer2_(dy_1, dy_1);
    mat2x2 S_2 = (0.15915494 * (_e5 + _e6));
    F_1.area = abs(((dx_1.x * dy_1.y) - (dx_1.y * dy_1.x)));
    float a_10 = S_2[0].x;
    float b_9 = S_2[0].y;
    float c_14 = S_2[1].y;
    float m_11 = (0.5 * (a_10 + c_14));
    float r_4 = sqrt(max(((m_11 * m_11) - ((a_10 * c_14) - (b_9 * b_9))), 0.0));
    float l1_1 = (m_11 + r_4);
    float l2_1 = max((m_11 - r_4), (l1_1 / 256.0));
    F_1.eMaj = ((abs(b_9) > 1e-20) ? normalize(vec2((l1_1 - c_14), b_9)) : ((a_10 >= c_14) ? vec2(1.0, 0.0) : vec2(0.0, 1.0)));
    float _e59 = F_1.eMaj.y;
    float _e63 = F_1.eMaj.x;
    vec2 eMin = vec2(-(_e59), _e63);
    vec2 _e67 = F_1.eMaj;
    vec2 _e69 = F_1.eMaj;
    mat2x2 _e70 = outer2_(_e67, _e69);
    mat2x2 _e72 = outer2_(eMin, eMin);
    F_1.S = ((l1_1 * _e70) + (l2_1 * _e72));
    F_1.sMaj = sqrt(l1_1);
    F_1.sMin = sqrt(l2_1);
    Footprint _e79 = F_1;
    return _e79;
}

float sigmaAlong(Footprint F_2, vec2 n_1) {
    return sqrt(max(dot(n_1, (F_2.S * n_1)), 1e-14));
}

vec2 bowSlope(vec2 p_1) {
    vec2 _e3 = _group_0_binding_0_fs.uCardSizeMm;
    vec2 c_15 = (p_1 - (0.5 * _e3));
    float _e9 = _group_0_binding_0_fs.uBowMm;
    float _e17 = _group_0_binding_0_fs.uCardSizeMm.x;
    float _e21 = _group_0_binding_0_fs.uCardSizeMm.x;
    float _e28 = _group_0_binding_0_fs.uBowMm;
    float _e36 = _group_0_binding_0_fs.uCardSizeMm.y;
    float _e40 = _group_0_binding_0_fs.uCardSizeMm.y;
    int _e47 = _group_0_binding_0_fs.uBowAxis;
    return ((_e47 == 1) ? vec2(0.0, (((8.0 * _e28) * c_15.y) / (_e36 * _e40))) : vec2((((8.0 * _e9) * c_15.x) / (_e17 * _e21)), 0.0));
}

void wavesSlope(ivec2 range, vec2 p_2, Footprint F_3, inout vec2 slope, inout mat2x2 sig) {
    int k_11 = 0;
    slope = vec2(0.0);
    mat2x2 _e8 = mat2Diag(0.0);
    sig = _e8;
    int n_2 = min(range.y, (32 - min(max(range.x, 0), 32)));
    bool loop_init_10 = true;
    while(true) {
        if (!loop_init_10) {
            int _e63 = k_11;
            k_11 = (_e63 + 1);
        }
        loop_init_10 = false;
        int _e19 = k_11;
        if ((_e19 < n_2)) {
        } else {
            break;
        }
        {
            int _e24 = k_11;
            vec4 w_7 = _group_0_binding_0_fs.uWave[(range.x + _e24)];
            float G_1 = exp((-19.739208 * dot(w_7.xy, (F_3.S * w_7.xy))));
            vec2 gA = ((TAU * w_7.z) * w_7.xy);
            float ph = fract((dot(w_7.xy, p_2) + w_7.w));
            vec2 _e46 = slope;
            slope = (_e46 + ((G_1 * gA) * cos((TAU * ph))));
            mat2x2 _e53 = sig;
            mat2x2 _e59 = outer2_(gA, gA);
            sig = (_e53 + ((0.5 * (1.0 - (G_1 * G_1))) * _e59));
        }
    }
    return;
}

void bumpSlope(vec2 p_3, Footprint F_4, inout vec2 s_4, inout mat2x2 Sg) {
    s_4 = vec2(0.0);
    mat2x2 _e7 = mat2Diag(0.0);
    Sg = _e7;
    int _e10 = _group_0_binding_0_fs.uBumpMode;
    if ((_e10 == 0)) {
        return;
    }
    vec2 _e15 = _group_0_binding_0_fs.uBumpScale;
    vec2 uv_5 = (p_3 * _e15);
    vec2 _e24 = _group_0_binding_0_fs.uBumpScale;
    vec2 gMaj = (((2.5066283 * F_4.sMaj) * F_4.eMaj) * _e24);
    vec2 _e38 = _group_0_binding_0_fs.uBumpScale;
    vec2 gMin = (((2.5066283 * F_4.sMin) * vec2(-(F_4.eMaj.y), F_4.eMaj.x)) * _e38);
    vec2 _e42 = upUv(uv_5);
    vec2 _e43 = upGrad(gMaj);
    vec2 _e44 = upGrad(gMin);
    vec4 m_12 = vfxTextureGrad(uBumpMom, vec2(_e42), _e43, _e44);
    vec2 _e48 = upUv(uv_5);
    vec2 _e49 = upGrad(gMaj);
    vec2 _e50 = upGrad(gMin);
    vec4 _e51 = vfxTextureGrad(uBumpCross, vec2(_e48), _e49, _e50);
    float mxy = _e51.x;
    float vxx = max((m_12.z - (m_12.x * m_12.x)), 0.0);
    float vyy = max((m_12.w - (m_12.y * m_12.y)), 0.0);
    float c_16 = sqrt((vxx * vyy));
    float vxy = clamp((mxy - (m_12.x * m_12.y)), -(c_16), c_16);
    vec2 _e77 = _group_0_binding_0_fs.uBumpK;
    s_4 = (_e77 * m_12.xy);
    float _e83 = _group_0_binding_0_fs.uBumpK.x;
    float _e87 = _group_0_binding_0_fs.uBumpK.y;
    float kxy = (_e83 * _e87);
    float _e92 = _group_0_binding_0_fs.uBumpK.x;
    float _e97 = _group_0_binding_0_fs.uBumpK.x;
    float _e104 = _group_0_binding_0_fs.uBumpK.y;
    float _e109 = _group_0_binding_0_fs.uBumpK.y;
    Sg = mat2x2(vec2(((vxx * _e92) * _e97), (vxy * kxy)), vec2((vxy * kxy), ((vyy * _e104) * _e109)));
    return;
}

mat3x3 frameFromSlope(vec3 T_1, vec3 B_1, vec3 N_8, vec2 s_5) {
    vec3 n_3 = normalize(((N_8 - (s_5.x * T_1)) - (s_5.y * B_1)));
    vec3 t_6 = normalize((T_1 - (n_3 * dot(T_1, n_3))));
    return mat3x3(t_6, cross(n_3, t_6), n_3);
}

float D_GGX(float NoH, float a_2) {
    float a2_ = (a_2 * a_2);
    float d_5 = (((NoH * NoH) * (a2_ - 1.0)) + 1.0);
    return (a2_ / (PI * max((d_5 * d_5), 1e-20)));
}

float V_SmithGGXCorrelated(float NoL, float NoV, float a_3) {
    float a2_1 = (a_3 * a_3);
    float gv = (NoL * sqrt((((NoV * NoV) * (1.0 - a2_1)) + a2_1)));
    float gL = (NoV * sqrt((((NoL * NoL) * (1.0 - a2_1)) + a2_1)));
    return (0.5 / max((gv + gL), 1e-6));
}

vec3 coatDirect(GLight g_2, vec3 X_2, vec3 V_6, vec3 Nc, float alpha_1, float gloss, float sig2_) {
    float a_4 = 0.0;
    bool local_3 = false;
    if ((g_2.A <= 0.0)) {
        return vec3(0.0);
    }
    a_4 = sqrt(max(((alpha_1 * alpha_1) + sig2_), 1e-6));
    if ((g_2.kind == 2)) {
        float _e25 = a_4;
        float _e28 = ltcGGX(Nc, V_6, X_2, _e25, 0.04, g_2.c);
        return (((gloss * g_2.rad) * g_2.rgb) * _e28);
    }
    float ci_1 = dot(Nc, g_2.L);
    float co = dot(Nc, V_6);
    if (!((ci_1 <= 0.0))) {
        local_3 = (co <= 0.0);
    } else {
        local_3 = true;
    }
    bool _e41 = local_3;
    if (_e41) {
        return vec3(0.0);
    }
    vec3 H = normalize((g_2.L + V_6));
    float _e47 = a_4;
    float _e48 = a_4;
    a_4 = sqrt(((_e47 * _e48) + ((0.25 * g_2.rAng) * g_2.rAng)));
    float _e66 = a_4;
    float _e67 = D_GGX(max(dot(Nc, H), 0.0), _e66);
    float _e69 = a_4;
    float _e70 = V_SmithGGXCorrelated(ci_1, co, _e69);
    float _e75 = fresnelDiel(dot(H, g_2.L), 1.5);
    return ((((((gloss * g_2.rad) * g_2.A) * g_2.rgb) * _e67) * _e70) * _e75);
}

float coatT(vec3 Nc_1, vec3 L_2, vec3 V_7) {
    float _e7 = fresnelDiel(max(dot(Nc_1, L_2), 0.0), 1.5);
    float _e14 = fresnelDiel(max(dot(Nc_1, V_7), 0.0), 1.5);
    return ((1.0 - _e7) * (1.0 - _e14));
}

float wearSmudge(vec2 p_4) {
    float m_2 = 0.0;
    int k_12 = 0;
    bool loop_init_11 = true;
    while(true) {
        if (!loop_init_11) {
            int _e65 = k_12;
            k_12 = (_e65 + 1);
        }
        loop_init_11 = false;
        int _e5 = k_12;
        if ((_e5 < 3)) {
        } else {
            break;
        }
        {
            int _e8 = k_12;
            vec3 _e12 = rnd3_(ivec2(_e8, 0), 1406590987u);
            int _e13 = k_12;
            vec3 _e17 = rnd3_(ivec2(_e13, 1), 1406590987u);
            vec2 _e24 = _group_0_binding_0_fs.uCardSizeMm;
            vec2 c_17 = (vec2(6.0, 8.0) + (_e12.xy * (_e24 - vec2(12.0, 16.0))));
            vec2 s_15 = (0.5 * mix(vec2(6.0), vec2(14.0), _e17.xy));
            vec2 e_17 = vec2(cos((PI * _e17.z)), sin((PI * _e17.z)));
            vec2 _e49 = wrapDelta((p_4 - c_17));
            vec2 u_6 = (vec2(dot(_e49, e_17), dot(_e49, vec2(-(e_17.y), e_17.x))) / s_15);
            float _e58 = m_2;
            m_2 = max(_e58, exp((-0.5 * dot(u_6, u_6))));
        }
    }
    float _e67 = m_2;
    return _e67;
}

float wearMottle(vec2 p_5, Footprint F_5) {
    float M = 0.0;
    int k_13 = 0;
    bool loop_init_12 = true;
    while(true) {
        if (!loop_init_12) {
            int _e49 = k_13;
            k_13 = (_e49 + 1);
        }
        loop_init_12 = false;
        int _e6 = k_13;
        if ((_e6 < 3)) {
        } else {
            break;
        }
        {
            int _e9 = k_13;
            vec3 _e13 = rnd3_(ivec2(_e9, 2), 175628299u);
            float lam_8 = (5.0 * exp2((2.0 * _e13.x)));
            vec2 _e31 = wrapFreq((vec2(cos((PI * _e13.y)), sin((PI * _e13.y))) / vec2(lam_8)));
            float G_2 = exp((-19.739208 * dot(_e31, (F_5.S * _e31))));
            float _e38 = M;
            M = (_e38 + (G_2 * sin((TAU * fract((dot(_e31, p_5) + _e13.z))))));
        }
    }
    float _e51 = M;
    return (_e51 / 3.0);
}

float wearDust(vec2 p_6, Footprint F_6) {
    mat2x2 _e4 = mat2Diag(1.0);
    Lattice _e5 = latticeOf(_e4, 5.0);
    ivec2 cell_1 = ivec2(floor((_e5.Gi * p_6)));
    ivec2 _e10 = latticeCell(_e5, cell_1);
    vec3 _e12 = rnd3_(_e10, 3495362571u);
    float _e16 = _group_0_binding_0_fs.uWear;
    if ((_e12.z >= (0.3 * _e16))) {
        return 0.0;
    }
    vec3 _e22 = rnd3_(_e10, 3495366667u);
    vec2 c_18 = (_e5.G * ((vec2(cell_1) + vec2(0.15)) + (0.7 * _e12.xy)));
    float r_5 = mix(0.015, 0.05, _e22.x);
    mat2x2 _e41 = mat2Diag(((0.25 * r_5) * r_5));
    mat2x2 S_3 = (F_6.S + _e41);
    float det_1 = max(determinant(S_3), 1e-20);
    vec2 d_6 = (p_6 - c_18);
    mat2x2 _e47 = inverse2_(S_3);
    float e_18 = dot(d_6, (_e47 * d_6));
    return min(((((PI * r_5) * r_5) * exp((-0.5 * e_18))) / (TAU * sqrt(det_1))), 1.0);
}

Wear wearAt(vec2 p_7, Footprint F_7) {
    Wear w = Wear(0.0, 0.0, 0.0, 0.0);
    w.alphaAdd = 0.0;
    w.gloss = 1.0;
    w.mottle = 1.0;
    w.dust = 0.0;
    float _e13 = _group_0_binding_0_fs.uWear;
    if ((_e13 <= 0.0)) {
        Wear _e16 = w;
        return _e16;
    }
    float _e17 = wearSmudge(p_7);
    float _e21 = _group_0_binding_0_fs.uWear;
    w.alphaAdd = ((0.12 * _e21) * _e17);
    float _e28 = _group_0_binding_0_fs.uWear;
    w.gloss = (1.0 - ((0.15 * _e28) * _e17));
    float _e37 = _group_0_binding_0_fs.uWear;
    float _e40 = wearMottle(p_7, F_7);
    w.mottle = (1.0 + ((0.35 * _e37) * _e40));
    float _e45 = wearDust(p_7, F_7);
    w.dust = _e45;
    Wear _e46 = w;
    return _e46;
}

vec3 scratchLobe(GLight g_3, vec3 V_8, mat3x3 fC, vec2 p_8, Footprint F_8, mat2x2 ScCard) {
    bool local_4 = false;
    bool local_5 = false;
    bool local_6 = false;
    bool local_7 = false;
    float acc = 0.0;
    int j = 0;
    int i_3 = 0;
    int k_14 = 0;
    float _e8 = _group_0_binding_0_fs.uWear;
    if (!((_e8 <= 0.0))) {
        local_4 = (g_3.kind != 1);
    } else {
        local_4 = true;
    }
    bool _e18 = local_4;
    if (!(_e18)) {
        local_5 = (g_3.A <= 0.0);
    } else {
        local_5 = true;
    }
    bool _e26 = local_5;
    if (_e26) {
        return vec3(0.0);
    }
    vec3 Nc_4 = fC[2];
    vec3 Hs = (g_3.L + V_8);
    float sn = dot(Hs, Nc_4);
    if (!((sn <= 0.0))) {
        local_6 = (dot(Nc_4, g_3.L) <= 0.0);
    } else {
        local_6 = true;
    }
    bool _e43 = local_6;
    if (!(_e43)) {
        local_7 = (dot(Nc_4, V_8) <= 0.0);
    } else {
        local_7 = true;
    }
    bool _e51 = local_7;
    if (_e51) {
        return vec3(0.0);
    }
    float _e58 = fresnelDiel(dot(normalize(Hs), g_3.L), 1.5);
    float halfW = (sn * 0.57735026);
    float edge = (0.05 * sn);
    float _e66 = sq((sn * 0.02));
    float base2_ = (_e66 + (0.5 * (g_3.S[0].x + g_3.S[1].y)));
    mat2x2 _e78 = mat2Diag(1.0);
    Lattice _e79 = latticeOf(_e78, 2.0);
    vec2 cf = (_e79.Gi * p_8);
    ivec2 c0_ = (ivec2(floor(cf)) - ivec2(1));
    bool loop_init_13 = true;
    while(true) {
        if (!loop_init_13) {
            int _e208 = j;
            j = (_e208 + 1);
        }
        loop_init_13 = false;
        int _e92 = j;
        if ((_e92 < 3)) {
        } else {
            break;
        }
        {
            i_3 = 0;
            bool loop_init_14 = true;
            while(true) {
                if (!loop_init_14) {
                    int _e205 = i_3;
                    i_3 = (_e205 + 1);
                }
                loop_init_14 = false;
                int _e96 = i_3;
                if ((_e96 < 3)) {
                } else {
                    break;
                }
                {
                    int _e98 = i_3;
                    int _e99 = j;
                    ivec2 cell_2 = (c0_ + ivec2(_e98, _e99));
                    ivec2 _e102 = latticeCell(_e79, cell_2);
                    k_14 = 0;
                    bool loop_init_15 = true;
                    while(true) {
                        if (!loop_init_15) {
                            int _e202 = k_14;
                            k_14 = (_e202 + 1);
                        }
                        loop_init_15 = false;
                        int _e105 = k_14;
                        if ((_e105 < 2)) {
                        } else {
                            break;
                        }
                        {
                            int _e110 = k_14;
                            vec3 _e114 = rnd3_(_e102, (WEAR_SEED ^ (1551499264u + uint(_e110))));
                            float _e118 = _group_0_binding_0_fs.uWear;
                            if ((_e114.z >= (0.6 * _e118))) {
                                continue;
                            }
                            int _e124 = k_14;
                            vec3 _e128 = rnd3_(_e102, (WEAR_SEED ^ (1551564800u + uint(_e124))));
                            vec2 c_19 = (_e79.G * (vec2(cell_2) + _e114.xy));
                            vec2 dir = vec2(cos((PI * _e128.x)), sin((PI * _e128.x)));
                            vec2 nrm = vec2(-(dir.y), dir.x);
                            float hl = (mix(0.2, 1.0, _e128.y) * 2.0);
                            float ws = mix(0.002, 0.004, _e128.z);
                            vec2 d_7 = (p_8 - c_19);
                            float along = dot(d_7, dir);
                            float across = dot(d_7, nrm);
                            float _e159 = sigmaAlong(F_8, nrm);
                            float sPerp = max(_e159, ws);
                            float _e161 = sigmaAlong(F_8, dir);
                            float _e164 = gaussCdf(((hl - along) / _e161));
                            float _e168 = gaussCdf(((-(hl) - along) / _e161));
                            float lenW = (_e164 - _e168);
                            float _e170 = gauss1_(across, sPerp);
                            float cov = ((ws * _e170) * lenW);
                            if ((cov < 1e-8)) {
                                continue;
                            }
                            vec3 t3_ = normalize(((dir.x * fC[0]) + (dir.y * fC[1])));
                            vec3 n3_ = cross(Nc_4, t3_);
                            float qPar = dot(Hs, t3_);
                            float qPerp = dot(Hs, n3_);
                            float sPar2_ = (base2_ + dot(dir, (ScCard * dir)));
                            float win = (1.0 - smoothstep((halfW - edge), (halfW + edge), abs(qPerp)));
                            float _e195 = acc;
                            float _e197 = gauss1_(qPar, sqrt(sPar2_));
                            acc = (_e195 + ((cov * _e197) * win));
                        }
                    }
                }
            }
        }
    }
    float _e214 = acc;
    return (((((g_3.rad * g_3.A) * _e58) * _e214) / (2.0 * halfW)) * g_3.rgb);
}

vec3 dustRadiance(vec3 E_1, vec3 V_9, vec3 Nc_2) {
    float co_1 = clamp(dot(Nc_2, V_9), 0.0, 1.0);
    float _e11 = sq((1.0 - co_1));
    return ((0.12732396 * E_1) * (1.0 + (3.0 * _e11)));
}

vec4 etaOrdFor(int light, float fam) {
    int li = min(max(light, 0), 3);
    float fc = clamp(fam, 0.0, 2.0);
    int f0_ = int(floor(fc));
    int f1_ = min((f0_ + 1), 2);
    vec4 _e20 = _group_0_binding_0_fs.uEtaOrd[((3 * li) + f0_)];
    vec4 _e27 = _group_0_binding_0_fs.uEtaOrd[((3 * li) + f1_)];
    return mix(_e20, _e27, (fc - float(f0_)));
}

float orderEff(int m_3, float lam_4, float hNm, float nc_4, float ciIn, float coIn) {
    float x_8 = min(((((PI * nc_4) * hNm) * (ciIn + coIn)) / max(lam_4, 1.0)), 5.5);
    float _e17 = besselJ(abs(m_3), x_8);
    return (_e17 * _e17);
}

vec2 besselJPair(int m_4, float x_5) {
    float t_2 = 1.0;
    float jm1_ = 0.0;
    float jm = 0.0;
    float h_1 = (0.5 * x_5);
    if ((1 < m_4)) {
        float _e8 = t_2;
        t_2 = (_e8 * (h_1 / 1.0));
    }
    if ((2 < m_4)) {
        float _e14 = t_2;
        t_2 = (_e14 * (h_1 / 2.0));
    }
    if ((3 < m_4)) {
        float _e20 = t_2;
        t_2 = (_e20 * (h_1 / 3.0));
    }
    if ((4 < m_4)) {
        float _e26 = t_2;
        t_2 = (_e26 * (h_1 / 4.0));
    }
    if ((5 < m_4)) {
        float _e32 = t_2;
        t_2 = (_e32 * (h_1 / 5.0));
    }
    if ((6 < m_4)) {
        float _e38 = t_2;
        t_2 = (_e38 * (h_1 / 6.0));
    }
    if ((7 < m_4)) {
        float _e44 = t_2;
        t_2 = (_e44 * (h_1 / 7.0));
    }
    if ((8 < m_4)) {
        float _e50 = t_2;
        t_2 = (_e50 * (h_1 / 8.0));
    }
    float h2_1 = (h_1 * h_1);
    float fm = float(m_4);
    float _e60 = jm1_;
    float _e61 = t_2;
    jm1_ = (_e60 + _e61);
    float _e63 = jm;
    float _e64 = t_2;
    jm = (_e63 + ((_e64 * h_1) / (0.0 + fm)));
    float _e70 = t_2;
    t_2 = (_e70 * (-(h2_1) / (1.0 * (0.0 + fm))));
    float _e78 = jm1_;
    float _e79 = t_2;
    jm1_ = (_e78 + _e79);
    float _e81 = jm;
    float _e82 = t_2;
    jm = (_e81 + ((_e82 * h_1) / (1.0 + fm)));
    float _e88 = t_2;
    t_2 = (_e88 * (-(h2_1) / (2.0 * (1.0 + fm))));
    float _e96 = jm1_;
    float _e97 = t_2;
    jm1_ = (_e96 + _e97);
    float _e99 = jm;
    float _e100 = t_2;
    jm = (_e99 + ((_e100 * h_1) / (2.0 + fm)));
    float _e106 = t_2;
    t_2 = (_e106 * (-(h2_1) / (3.0 * (2.0 + fm))));
    float _e114 = jm1_;
    float _e115 = t_2;
    jm1_ = (_e114 + _e115);
    float _e117 = jm;
    float _e118 = t_2;
    jm = (_e117 + ((_e118 * h_1) / (3.0 + fm)));
    float _e124 = t_2;
    t_2 = (_e124 * (-(h2_1) / (4.0 * (3.0 + fm))));
    float _e132 = jm1_;
    float _e133 = t_2;
    jm1_ = (_e132 + _e133);
    float _e135 = jm;
    float _e136 = t_2;
    jm = (_e135 + ((_e136 * h_1) / (4.0 + fm)));
    float _e142 = t_2;
    t_2 = (_e142 * (-(h2_1) / (5.0 * (4.0 + fm))));
    float _e150 = jm1_;
    float _e151 = t_2;
    jm1_ = (_e150 + _e151);
    float _e153 = jm;
    float _e154 = t_2;
    jm = (_e153 + ((_e154 * h_1) / (5.0 + fm)));
    float _e160 = t_2;
    t_2 = (_e160 * (-(h2_1) / (6.0 * (5.0 + fm))));
    float _e168 = jm1_;
    float _e169 = t_2;
    jm1_ = (_e168 + _e169);
    float _e171 = jm;
    float _e172 = t_2;
    jm = (_e171 + ((_e172 * h_1) / (6.0 + fm)));
    float _e178 = t_2;
    t_2 = (_e178 * (-(h2_1) / (7.0 * (6.0 + fm))));
    float _e186 = jm1_;
    float _e187 = t_2;
    jm1_ = (_e186 + _e187);
    float _e189 = jm;
    float _e190 = t_2;
    jm = (_e189 + ((_e190 * h_1) / (7.0 + fm)));
    float _e196 = t_2;
    t_2 = (_e196 * (-(h2_1) / (8.0 * (7.0 + fm))));
    float _e204 = jm;
    float _e205 = jm1_;
    return vec2(_e204, _e205);
}

float orderEffD(int m_5, float lam_5, float hNm_1, float nc_5, float ciIn_1, float coIn_1, inout float dlnEta) {
    bool local_8 = false;
    float l_9 = max(lam_5, 1.0);
    float xr = ((((PI * nc_5) * hNm_1) * (ciIn_1 + coIn_1)) / l_9);
    float x_9 = min(xr, 5.5);
    vec2 _e19 = besselJPair(max(m_5, 1), x_9);
    if ((xr < 5.5)) {
        local_8 = (abs(_e19.x) > 0.001);
    } else {
        local_8 = false;
    }
    bool _e38 = local_8;
    dlnEta = (_e38 ? ((2.0 * (float(m_5) - ((x_9 * _e19.y) / _e19.x))) / l_9) : 0.0);
    return (_e19.x * _e19.x);
}

float etaSlope(vec4 e_2, float lam_6) {
    bool local_9 = false;
    float x_10 = ((lam_6 - 430.0) / 80.0);
    if (!((x_10 <= 0.0))) {
        local_9 = (x_10 >= 3.0);
    } else {
        local_9 = true;
    }
    bool _e14 = local_9;
    if (_e14) {
        return 0.0;
    }
    return ((x_10 < 1.0) ? ((e_2.y - e_2.x) / 80.0) : ((x_10 < 2.0) ? ((e_2.z - e_2.y) / 80.0) : ((e_2.w - e_2.z) / 80.0)));
}

vec3 lobeColour(int m_6, float lam_7, float sigL_4, float hNm_2, float nc_6, float ciIn_2, float coIn_2, vec4 eta, int spd_4) {
    float dEta = 0.0;
    float _e10 = orderEffD(m_6, lam_7, hNm_2, nc_6, ciIn_2, coIn_2, dEta);
    float _e11 = etaAt(eta, lam_7);
    float _e12 = dEta;
    float _e13 = etaSlope(eta, lam_7);
    float a_11 = (_e12 + (_e13 / max(_e11, 1e-6)));
    float sh = clamp(((a_11 * sigL_4) * sigL_4), (-0.5 * sigL_4), (0.5 * sigL_4));
    float _e27 = sq((sh / sigL_4));
    vec3 _e33 = cmfConv((lam_7 + sh), sigL_4, spd_4);
    return (((_e10 * _e11) * exp((0.5 * _e27))) * _e33);
}

vec4 mirrorF1_(float hNm_3, float nc_7, float ciIn_3, float coIn_3, vec4 etaM) {
    vec4 f_3 = vec4(0.0);
    int k_15 = 0;
    bool loop_init_16 = true;
    while(true) {
        if (!loop_init_16) {
            int _e31 = k_15;
            k_15 = (_e31 + 1);
        }
        loop_init_16 = false;
        int _e8 = k_15;
        if ((_e8 < 4)) {
        } else {
            break;
        }
        {
            int _e18 = k_15;
            float _e23 = besselJ(0, min(((((PI * nc_7) * hNm_3) * (ciIn_3 + coIn_3)) / SPEC_NODES[_e18]), 5.5));
            int _e24 = k_15;
            int _e26 = k_15;
            f_3[_e24] = ((etaM[_e26] * _e23) * _e23);
        }
    }
    vec4 _e33 = f_3;
    return _e33;
}

vec3 elemOrders(GLight g_4, vec3 Lp, vec3 Vp, Elem e_3, mat2x2 ScCard_1, vec3 T_2, vec3 B_2, float Tc, vec4 eta_1) {
    bool local_10 = false;
    bool local_11 = false;
    bool local_12 = false;
    vec3 acc_1 = vec3(0.0);
    int m_7 = 1;
    bool local_13 = false;
    float ciIn_4 = dot(e_3.n, Lp);
    float coIn_4 = dot(e_3.n, Vp);
    if (!((ciIn_4 <= 0.0))) {
        local_10 = (coIn_4 <= 0.0);
    } else {
        local_10 = true;
    }
    bool _e21 = local_10;
    if (!(_e21)) {
        local_11 = (e_3.w <= 0.0);
    } else {
        local_11 = true;
    }
    bool _e29 = local_11;
    if (!(_e29)) {
        local_12 = (g_4.A <= 0.0);
    } else {
        local_12 = true;
    }
    bool _e37 = local_12;
    if (_e37) {
        return vec3(0.0);
    }
    vec3 t_7 = cross(e_3.n, e_3.g);
    vec3 H_1 = (e_3.nc * (Lp + Vp));
    float qg = dot(H_1, e_3.g);
    float qt = dot(H_1, t_7);
    float sn_1 = dot(H_1, e_3.n);
    mat2x2 R = mat2x2(vec2(dot(T_2, e_3.g), dot(T_2, t_7)), vec2(dot(B_2, e_3.g), dot(B_2, t_7)));
    mat2x2 Sx = ((R * (ScCard_1 + g_4.S)) * transpose(R));
    float rho = length(vec2(qg, qt));
    float _e69 = sq((sn_1 * e_3.sigS));
    float _e72 = sq((sn_1 * e_3.tauF));
    float iso2_ = ((_e69 + _e72) + e_3.iso2_);
    float _e81 = sq((rho * e_3.sigFrel));
    float sgg = max(((Sx[0].x + iso2_) + _e81), 1e-10);
    float _e90 = sq((rho * e_3.sigTheta));
    float stt0_ = ((Sx[1].y + iso2_) + _e90);
    float sgt = Sx[0].y;
    float d_8 = (1.0 / max(e_3.invD, 1e-6));
    bool loop_init_17 = true;
    while(true) {
        if (!loop_init_17) {
            int _e175 = m_7;
            m_7 = (_e175 + 1);
        }
        loop_init_17 = false;
        int _e104 = m_7;
        int _e107 = _group_0_binding_0_fs.uMaxOrder;
        if ((_e104 <= _e107)) {
        } else {
            break;
        }
        {
            int _e109 = m_7;
            float _e112 = sq(e_3.fanQ);
            float stt = max((stt0_ + (float(_e109) * _e112)), 1e-10);
            float qgc = (qg - ((sgt / stt) * qt));
            float sgc = sqrt(max((sgg - ((sgt * sgt) / stt)), 1e-10));
            int _e128 = m_7;
            float lam_9 = ((d_8 * abs(qgc)) / float(_e128));
            int _e132 = m_7;
            float sigL_5 = clamp(((d_8 * sgc) / float(_e132)), 0.5, 512.0);
            if (!(((lam_9 + (3.0 * sigL_5)) < 360.0))) {
                local_13 = ((lam_9 - (3.0 * sigL_5)) > 830.0);
            } else {
                local_13 = true;
            }
            bool _e152 = local_13;
            if (_e152) {
                continue;
            }
            float n1_ = (exp((((-0.5 * qt) * qt) / stt)) * inversesqrt((TAU * stt)));
            vec3 _e162 = acc_1;
            int _e163 = m_7;
            int _e167 = m_7;
            vec3 _e171 = lobeColour(_e167, lam_9, sigL_5, e_3.hNm, e_3.nc, ciIn_4, coIn_4, eta_1, g_4.spd);
            acc_1 = (_e162 + ((n1_ * (d_8 / float(_e163))) * _e171));
        }
    }
    vec3 _e183 = acc_1;
    return ((((g_4.rad * g_4.A) * Tc) * e_3.w) * _e183);
}

vec3 elemMirror(GLight g_5, vec3 Lp_1, vec3 Vp_1, Elem e_4, mat2x2 ScCard_2, vec3 T_3, vec3 B_3, float Tc_1, vec3 mirRgb) {
    bool local_14 = false;
    bool local_15 = false;
    float ciIn_5 = dot(e_4.n, Lp_1);
    float coIn_5 = dot(e_4.n, Vp_1);
    if (!((ciIn_5 <= 0.0))) {
        local_14 = (coIn_5 <= 0.0);
    } else {
        local_14 = true;
    }
    bool _e21 = local_14;
    if (!(_e21)) {
        local_15 = (g_5.A <= 0.0);
    } else {
        local_15 = true;
    }
    bool _e29 = local_15;
    if (_e29) {
        return vec3(0.0);
    }
    vec3 t_8 = cross(e_4.n, e_4.g);
    vec3 H_2 = (e_4.nc * (Lp_1 + Vp_1));
    vec2 q = vec2(dot(H_2, e_4.g), dot(H_2, t_8));
    float sn_2 = dot(H_2, e_4.n);
    mat2x2 R_1 = mat2x2(vec2(dot(T_3, e_4.g), dot(T_3, t_8)), vec2(dot(B_3, e_4.g), dot(B_3, t_8)));
    float _e60 = sq((sn_2 * e_4.sigS));
    float _e63 = sq((sn_2 * e_4.tauF));
    mat2x2 _e67 = mat2Diag(((_e60 + _e63) + e_4.iso2_));
    mat2x2 _e70 = psd2_((((R_1 * (ScCard_2 + g_5.S)) * transpose(R_1)) + _e67), 1e-10);
    float det_2 = max(((_e70[0].x * _e70[1].y) - (_e70[0].y * _e70[0].y)), 1e-14);
    float e0_ = max((((((_e70[1].y * q.x) * q.x) - (((2.0 * _e70[0].y) * q.x) * q.y)) + ((_e70[0].x * q.y) * q.y)) / det_2), 0.0);
    return (((((g_5.rad * g_5.A) * Tc_1) * exp((-0.5 * e0_))) / (TAU * sqrt(det_2))) * mirRgb);
}

vec3 elemMirrorRect(GLight g_6, vec3 X_3, vec3 V_10, Elem e_5, mat2x2 ScCard_3, vec3 Tf, vec3 Bf, vec3 Nf, float kTilt, float Tc_2, vec3 mirRgb_1) {
    if ((g_6.A <= 0.0)) {
        return vec3(0.0);
    }
    vec2 s_16 = (-(vec2(dot(e_5.n, Tf), dot(e_5.n, Bf))) / vec2(max(dot(e_5.n, Nf), 0.001)));
    vec3 nEq = normalize((Nf - (kTilt * ((s_16.x * Tf) + (s_16.y * Bf)))));
    float co_2 = max(dot(nEq, V_10), 0.001);
    float _e40 = cosInside(co_2, e_5.nc);
    float sp = ((e_5.nc * 2.0) * _e40);
    float _e47 = sq((sp * e_5.sigS));
    float _e50 = sq((sp * e_5.tauF));
    float sq2_ = (((_e47 + _e50) + e_5.iso2_) + (0.5 * (ScCard_3[0].x + ScCard_3[1].y)));
    float a0_ = clamp(((0.70710677 * sqrt(sq2_)) / co_2), 0.002, 1.0);
    float _e74 = ltcGGX(nEq, V_10, X_3, a0_, 1.0, g_6.c);
    return (((g_6.rad * Tc_2) * mirRgb_1) * _e74);
}

vec3 ringKernel(GLight g_8, vec3 Lp_2, vec3 Vp_2, vec3 N_9, vec3 T_5, vec3 B_5, float invDm, float sigFrel, float sigQ, float hNm_4, float nc_8, float tiltRMS, float Tc_4, vec4 eta_3) {
    bool local_20 = false;
    bool local_21 = false;
    vec3 acc_3 = vec3(0.0);
    int k_19 = 1;
    bool local_22 = false;
    float ciIn_6 = dot(N_9, Lp_2);
    float coIn_6 = dot(N_9, Vp_2);
    if (!((ciIn_6 <= 0.0))) {
        local_20 = (coIn_6 <= 0.0);
    } else {
        local_20 = true;
    }
    bool _e24 = local_20;
    if (!(_e24)) {
        local_21 = (g_8.A <= 0.0);
    } else {
        local_21 = true;
    }
    bool _e32 = local_21;
    if (_e32) {
        return vec3(0.0);
    }
    vec3 H_3 = (nc_8 * (Lp_2 + Vp_2));
    vec2 q_1 = vec2(dot(H_3, T_5), dot(H_3, B_5));
    float sT = (dot(H_3, N_9) * tiltRMS);
    float rho_1 = max(sqrt((dot(q_1, q_1) + ((2.0 * sT) * sT))), 0.0001);
    float _e64 = sq((rho_1 * sigFrel));
    float sr = sqrt(((((sigQ * sigQ) + (sT * sT)) + (0.5 * (g_8.S[0].x + g_8.S[1].y))) + _e64));
    float d_9 = (1.0 / max(invDm, 1e-6));
    bool loop_init_18 = true;
    while(true) {
        if (!loop_init_18) {
            int _e120 = k_19;
            k_19 = (_e120 + 1);
        }
        loop_init_18 = false;
        int _e76 = k_19;
        int _e79 = _group_0_binding_0_fs.uMaxOrder;
        if ((_e76 <= _e79)) {
        } else {
            break;
        }
        {
            int _e82 = k_19;
            float lam_10 = ((d_9 * rho_1) / float(_e82));
            int _e86 = k_19;
            float sigL_6 = clamp(((d_9 * sr) / float(_e86)), 0.5, 512.0);
            if (!(((lam_10 + (3.0 * sigL_6)) < 360.0))) {
                local_22 = ((lam_10 - (3.0 * sigL_6)) > 830.0);
            } else {
                local_22 = true;
            }
            bool _e106 = local_22;
            if (_e106) {
                continue;
            }
            vec3 _e107 = acc_3;
            int _e109 = k_19;
            int _e114 = k_19;
            vec3 _e116 = lobeColour(_e114, lam_10, sigL_6, hNm_4, nc_8, ciIn_6, coIn_6, eta_3, g_8.spd);
            acc_3 = (_e107 + ((d_9 / ((PI * float(_e109)) * rho_1)) * _e116));
        }
    }
    vec3 _e126 = acc_3;
    return (((g_8.rad * g_8.A) * Tc_4) * _e126);
}

vec3 mirrorMeanField(GLight g_9, vec3 Lp_3, vec3 Vp_3, vec3 N_10, vec3 T_6, vec3 B_6, float nc_9, float sigQ_1, float tiltRMS_1, float Tc_5, vec3 mirRgb_2) {
    if ((g_9.A <= 0.0)) {
        return vec3(0.0);
    }
    vec3 H_4 = (nc_9 * (Lp_3 + Vp_3));
    vec2 q_2 = vec2(dot(H_4, T_6), dot(H_4, B_6));
    float _e24 = sq((dot(H_4, N_10) * tiltRMS_1));
    float s2_1 = max((((sigQ_1 * sigQ_1) + _e24) + (0.5 * (g_9.S[0].x + g_9.S[1].y))), 1e-10);
    return (((((g_9.rad * g_9.A) * Tc_5) * exp(((-0.5 * dot(q_2, q_2)) / s2_1))) / (TAU * s2_1)) * mirRgb_2);
}

vec3 envOctLod(vec3 d_1, float lod_1) {
    vec2 _e3 = octEncode(d_1);
    vec2 uv_6 = clamp(_e3, vec2(0.00390625), vec2(0.99609375));
    float l_10 = clamp(lod_1, 0.0, (7.0 - 1.0));
    float l0_ = floor(l_10);
    float l1_2 = min((l0_ + 1.0), (7.0 - 1.0));
    vec2 _e26 = upUv(vec2(uv_6.x, ((l0_ + uv_6.y) / 7.0)));
    vec4 _e28 = vfxTextureLod(uEnv, vec2(_e26), 0.0);
    vec3 a_12 = _e28.xyz;
    vec2 _e37 = upUv(vec2(uv_6.x, ((l1_2 + uv_6.y) / 7.0)));
    vec4 _e39 = vfxTextureLod(uEnv, vec2(_e37), 0.0);
    vec3 b_10 = _e39.xyz;
    return mix(a_12, b_10, (l_10 - l0_));
}

vec3 envRadiance(vec3 dirW, float r_in) {
    float r = 0.0;
    r = r_in;
    int _e5 = _group_0_binding_0_fs.uEnvUniform;
    if ((_e5 == 1)) {
        return vec3(1.0);
    }
    float _e10 = r;
    r = clamp(_e10, 0.045, 1.0);
    mat3x3 _e16 = _group_0_binding_0_fs.uEnvRot;
    float _e20 = _group_0_binding_0_fs.uEnvMaxLod;
    float _e21 = r;
    float _e23 = r;
    vec3 _e27 = envOctLod((_e16 * dirW), ((_e20 * _e21) * (2.0 - _e23)));
    float _e30 = _group_0_binding_0_fs.uEnvIntensity;
    return (_e27 * _e30);
}

vec3 envIrradiance(vec3 N_11) {
    vec3 _e3 = envRadiance(N_11, 1.0);
    return (PI * _e3);
}

float sigmaToRough(float sigDir) {
    return sqrt((max(sigDir, 0.0) * 0.70710677));
}

vec2 dfgApprox(float NoV_1, float rough) {
    vec4 c0_1 = vec4(-1.0, -0.0275, -0.572, 0.022);
    vec4 c1_ = vec4(1.0, 0.0425, 1.04, -0.04);
    vec4 r_6 = ((rough * c0_1) + c1_);
    float a004_ = ((min((r_6.x * r_6.x), exp2((-9.28 * clamp(NoV_1, 0.0, 1.0)))) * r_6.x) + r_6.y);
    return ((vec2(-1.04, 1.04) * a004_) + r_6.zw);
}

vec3 coatEnv(vec3 V_12, vec3 Nc_3, float alpha_2, float gloss_1) {
    float NoV_2 = max(dot(Nc_3, V_12), 0.0);
    float rough_1 = sqrt(clamp(alpha_2, 0.0, 1.0));
    vec2 _e11 = dfgApprox(NoV_2, rough_1);
    vec3 _e14 = envRadiance(reflect(-(V_12), Nc_3), rough_1);
    return ((gloss_1 * _e14) * ((0.04 * _e11.x) + _e11.y));
}

vec3 envMirror(vec3 V_13, vec3 Vp_4, Elem e_7, vec3 Nf_1, mat2x2 ScCard_5, vec3 mirRgbEnv) {
    bool local_23 = false;
    float co_3 = dot(Nf_1, V_13);
    float coIn_7 = dot(e_7.n, Vp_4);
    if (!((co_3 <= 0.0))) {
        local_23 = (coIn_7 <= 0.0);
    } else {
        local_23 = true;
    }
    bool _e17 = local_23;
    if (_e17) {
        return vec3(0.0);
    }
    vec3 _e24 = refractOut(reflect(-(Vp_4), e_7.n), Nf_1, e_7.nc);
    float cr_1 = dot(_e24, Nf_1);
    if ((cr_1 <= 0.0)) {
        return vec3(0.0);
    }
    float sn_3 = ((2.0 * e_7.nc) * coIn_7);
    float _e36 = sq((sn_3 * e_7.sigS));
    float _e39 = sq((sn_3 * e_7.tauF));
    float sig_1 = sqrt((((_e36 + _e39) + e_7.iso2_) + (0.5 * (ScCard_5[0].x + ScCard_5[1].y))));
    float sDir = (sig_1 / max(co_3, 0.05));
    float _e56 = fresnelDiel(co_3, 1.5);
    float _e60 = fresnelDiel(cr_1, 1.5);
    float Tc_6 = ((1.0 - _e56) * (1.0 - _e60));
    float _e65 = sigmaToRough(sDir);
    vec3 _e66 = envRadiance(_e24, _e65);
    return ((Tc_6 * mirRgbEnv) * _e66);
}

vec3 envDiffraction(vec3 V_14, Elem e_8, mat2x2 ScCard_6, vec3 T_7, vec3 B_7) {
    bool local_24 = false;
    vec3 acc_4 = vec3(0.0);
    int k_20 = 1;
    int s_7 = 0;
    int j_2 = 0;
    vec3 Nf_2 = normalize(cross(T_7, B_7));
    float co_4 = dot(Nf_2, V_14);
    if (!((co_4 <= 0.0))) {
        local_24 = (e_8.w <= 0.0);
    } else {
        local_24 = true;
    }
    bool _e17 = local_24;
    if (_e17) {
        return vec3(0.0);
    }
    vec3 _e21 = refractIn(V_14, Nf_2, e_8.nc);
    float coIn_8 = dot(e_8.n, _e21);
    if ((coIn_8 <= 0.0)) {
        return vec3(0.0);
    }
    vec3 t_9 = cross(e_8.n, e_8.g);
    float _e32 = fresnelDiel(co_4, 1.5);
    float To = (1.0 - _e32);
    vec2 vp = (e_8.nc * vec2(dot(_e21, e_8.g), dot(_e21, t_9)));
    mat2x2 R_2 = mat2x2(vec2(dot(T_7, e_8.g), dot(T_7, t_9)), vec2(dot(B_7, e_8.g), dot(B_7, t_9)));
    mat2x2 Sx_1 = ((R_2 * ScCard_6) * transpose(R_2));
    bool loop_init_19 = true;
    while(true) {
        if (!loop_init_19) {
            int _e208 = k_20;
            k_20 = (_e208 + 1);
        }
        loop_init_19 = false;
        int _e58 = k_20;
        if ((_e58 <= IBL_ORDERS)) {
        } else {
            break;
        }
        {
            s_7 = -1;
            bool loop_init_20 = true;
            while(true) {
                if (!loop_init_20) {
                    int _e204 = s_7;
                    s_7 = (_e204 + 2);
                }
                loop_init_20 = false;
                int _e63 = s_7;
                if ((_e63 <= 1)) {
                } else {
                    break;
                }
                {
                    j_2 = 0;
                    bool loop_init_21 = true;
                    while(true) {
                        if (!loop_init_21) {
                            int _e202 = j_2;
                            j_2 = (_e202 + 1);
                        }
                        loop_init_21 = false;
                        int _e68 = j_2;
                        int _e72 = _group_0_binding_0_fs.uMaxOrder;
                        if ((_e68 < (NB + min(_e72, 0)))) {
                        } else {
                            break;
                        }
                        {
                            int _e79 = j_2;
                            int _e83 = j_2;
                            float lam_11 = _group_0_binding_0_fs.uBinLam[(_e79 / 4)][(_e83 % 4)];
                            int _e88 = s_7;
                            int _e89 = k_20;
                            vec2 lt = ((vec2(((float((_e88 * _e89)) * lam_11) * e_8.invD), 0.0) - vp) / vec2(e_8.nc));
                            float r2_ = dot(lt, lt);
                            if ((r2_ >= 1.0)) {
                                continue;
                            }
                            float ciIn_7 = sqrt((1.0 - r2_));
                            vec3 _e117 = refractOut((((lt.x * e_8.g) + (lt.y * t_9)) + (ciIn_7 * e_8.n)), Nf_2, e_8.nc);
                            float ci_2 = dot(_e117, Nf_2);
                            if ((ci_2 <= 0.0)) {
                                continue;
                            }
                            float sn_4 = (e_8.nc * (ciIn_7 + coIn_8));
                            float _e126 = sq((sn_4 * e_8.sigS));
                            float _e129 = sq((sn_4 * e_8.tauF));
                            float base2_1 = ((_e126 + _e129) + e_8.iso2_);
                            int _e133 = k_20;
                            float rq = ((float(_e133) * lam_11) * e_8.invD);
                            float _e143 = sq((rq * e_8.sigFrel));
                            float sg = sqrt(((base2_1 + Sx_1[0].x) + _e143));
                            float _e151 = sq((rq * e_8.sigTheta));
                            int _e153 = k_20;
                            float _e156 = sq(e_8.fanQ);
                            float st = sqrt((((base2_1 + Sx_1[1].y) + _e151) + (float(_e153) * _e156)));
                            int _e162 = k_20;
                            float _e168 = _group_0_binding_0_fs.uBinWidth;
                            float sDir_1 = (max(sqrt((sg * st)), (((0.5 * float(_e162)) * _e168) * e_8.invD)) / sqrt(ci_2));
                            float _e175 = sigmaToRough(sDir_1);
                            vec3 _e176 = envRadiance(_e117, _e175);
                            float _e178 = fresnelDiel(ci_2, 1.5);
                            float Tc_7 = ((1.0 - _e178) * To);
                            vec3 _e182 = acc_4;
                            int _e183 = k_20;
                            float _e186 = orderEff(_e183, lam_11, e_8.hNm, e_8.nc, ciIn_7, coIn_8);
                            vec4 _e190 = _group_0_binding_0_fs.uEtaEnv;
                            float _e191 = etaAt(_e190, lam_11);
                            int _e195 = j_2;
                            mat3x3 _e197 = _group_0_binding_0_fs.uBinW[_e195];
                            acc_4 = (_e182 + (((Tc_7 * _e186) * _e191) * (_e197 * _e176)));
                        }
                    }
                }
            }
        }
    }
    vec3 _e211 = acc_4;
    return (e_8.w * _e211);
}

vec4 printUvDerivs(vec2 p_9) {
    return vec4(0.0);
}

vec3 printSrgbToLinear(vec3 c_10) {
    return mix(pow(((c_10 + vec3(0.055)) / vec3(1.055)), vec3(2.4)), (c_10 / vec3(12.92)), lessThanEqual(c_10, vec3(0.04045)));
}

vec4 printSrc(vec2 uv_3) {
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec2 _e7 = upUv(uv_3);
    vec4 _e10 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e15 = vfxTextureLod(uPrintSrc, vec2((_e5.xy + (_e7 * _e10.zw))), 0.0);
    return _e15;
}

Print printLayer(vec2 pMm, vec4 dUv) {
    Print pr = Print(0.0, vec3(0.0), vec3(0.0), 0.0);
    pr.W = 0.0;
    pr.onWhite = vec3(0.85);
    pr.silver = 0.0;
    vec2 _e12 = _group_0_binding_0_fs.uCardSizeMm;
    vec4 _e14 = printSrc((pMm / _e12));
    vec3 _e26 = printSrgbToLinear(clamp((_e14.xyz / vec3(_e14.w)), vec3(0.0), vec3(1.0)));
    vec3 c_20 = ((_e14.w > 0.0001) ? _e26 : vec3(1.0));
    float _e36 = _group_0_binding_0_fs.uInk;
    pr.T2_ = mix(vec3(1.0), c_20, _e36);
    Print _e38 = pr;
    return _e38;
}

float printCoverage() {
    int _e2 = _group_0_binding_0_fs.uMask;
    if ((_e2 == 2)) {
        return 1.0;
    }
    vec2 _e7 = vHoloUv;
    vec4 _e8 = printSrc(_e7);
    int _e11 = _group_0_binding_0_fs.uMask;
    if ((_e11 == 0)) {
        return clamp(_e8.w, 0.0, 1.0);
    }
    vec3 c_21 = ((_e8.w > 0.0001) ? clamp((_e8.xyz / vec3(_e8.w)), vec3(0.0), vec3(1.0)) : vec3(0.0));
    return clamp((dot(c_21, LUMA_SRGB) * _e8.w), 0.0, 1.0);
}

vec4 encodeCardCovered(vec3 L_3) {
    vec4 _e1 = encodeCard(L_3);
    float _e2 = printCoverage();
    return (_e1 * _e2);
}

mat2x2 glitterAxes(int layer) {
    if ((layer == 1)) {
        return mat2x2(vec2(0.7986355, 0.60181504), vec2(-0.60181504, 0.7986355));
    }
    if ((layer == 2)) {
        return mat2x2(vec2(0.32556814, 0.94551855), vec2(-0.94551855, 0.32556814));
    }
    if ((layer < 0)) {
        return mat2x2(vec2(0.94551855, 0.32556814), vec2(-0.32556814, 0.94551855));
    }
    mat2x2 _e29 = mat2Diag(1.0);
    return _e29;
}

vec2 glitterOffset(int layer_1) {
    return ((layer_1 < 0) ? vec2(0.597, 0.333) : (vec2(0.371, 0.619) * float(layer_1)));
}

Flake makeFlake(ivec2 cell, ivec2 hc, uint salt_1, mat2x2 G, vec2 o_1, float tiltRMS_2) {
    Flake f_4 = Flake(vec2(0.0), 0.0, vec2(0.0), vec2(0.0), 0.0, 0.0, 0.0);
    vec3 _e6 = rnd3_(hc, salt_1);
    vec3 _e9 = rnd3_(hc, (salt_1 ^ 2654435769u));
    vec3 _e12 = rnd3_(hc, (salt_1 ^ 2246822507u));
    f_4.c = (G * (((vec2(cell) + vec2(0.5)) + (0.08 * (_e6.xy - vec2(0.5)))) - o_1));
    f_4.rot = (_e6.z * TAU);
    vec2 _e34 = gauss2_(_e9.xy);
    f_4.s = (tiltRMS_2 * _e34);
    float th = (_e9.z * PI);
    f_4.gCard = vec2(cos(th), sin(th));
    float _e47 = _group_0_binding_0_fs.uInvDRange.x;
    float _e51 = _group_0_binding_0_fs.uInvDRange.y;
    f_4.invD = mix(_e47, _e51, _e12.x);
    f_4.rr = _e12.y;
    f_4.h = _e12.z;
    Flake _e58 = f_4;
    return _e58;
}

float glitterSd(vec2 p_in, float D_1, int shape) {
    vec2 p_10 = vec2(0.0);
    p_10 = p_in;
    if ((shape == 0)) {
        vec3 k_31 = vec3(-0.8660254, 0.5, 0.57735026);
        float r_7 = (0.5 * D_1);
        vec2 _e12 = p_10;
        p_10 = abs(_e12);
        vec2 _e14 = p_10;
        vec2 _e16 = p_10;
        p_10 = (_e14 - ((2.0 * min(dot(k_31.xy, _e16), 0.0)) * k_31.xy));
        vec2 _e25 = p_10;
        float _e27 = p_10.x;
        p_10 = (_e25 - vec2(clamp(_e27, (-(k_31.z) * r_7), (k_31.z * r_7)), r_7));
        vec2 _e36 = p_10;
        float _e39 = p_10.y;
        return (length(_e36) * sign(_e39));
    }
    if ((shape == 1)) {
        vec2 _e44 = p_10;
        vec2 q_3 = (abs(_e44) - vec2((0.5 * D_1)));
        return (length(max(q_3, vec2(0.0))) + min(max(q_3.x, q_3.y), 0.0));
    }
    vec2 _e60 = p_10;
    return (length(_e60) - (0.5 * D_1));
}

float sdFlake(vec2 p_11, float D_2) {
    int _e4 = _group_0_binding_0_fs.uShape;
    float _e5 = glitterSd(p_11, D_2, _e4);
    return _e5;
}

CovK glitterCovK(Footprint F_9, float D_3, float area) {
    CovK k_21 = CovK(mat2x2(0.0), 0.0, 0.0);
    mat2x2 _e7 = mat2Diag(((D_3 * D_3) / 16.0));
    mat2x2 Sb = (F_9.S + _e7);
    mat2x2 _e11 = inverse2_(Sb);
    k_21.SI = _e11;
    k_21.nrm = (area / (TAU * sqrt(max(determinant(Sb), 1e-30))));
    k_21.kSz = smoothstep(0.5, 2.0, ((0.5 * D_3) / max(F_9.sMin, 1e-9)));
    CovK _e30 = k_21;
    return _e30;
}

float glitterCoverage(CovK k_22, Footprint F_10, vec2 dl, float sd) {
    float cPt = min((k_22.nrm * exp((-0.5 * dot(dl, (k_22.SI * dl))))), 1.0);
    float l_11 = length(dl);
    float _e21 = sigmaAlong(F_10, ((l_11 > 1e-9) ? (dl / vec2(l_11)) : F_10.eMaj));
    float cSd = clamp((0.5 - (sd / (2.5 * _e21))), 0.0, 1.0);
    return mix(cPt, cSd, k_22.kSz);
}

float glitterIso2_(float Dmm) {
    float _e7 = sq((0.242 / max((Dmm * 1000.0), 1.0)));
    return _e7;
}

float glitterFam(float invD) {
    float _e4 = _group_0_binding_0_fs.uInvDRange.y;
    float _e8 = _group_0_binding_0_fs.uInvDRange.x;
    float r_8 = (_e4 - _e8);
    float _e13 = _group_0_binding_0_fs.uInvDRange.y;
    return ((r_8 > 1e-12) ? clamp(((2.0 * (_e13 - invD)) / r_8), 0.0, 2.0) : 1.0);
}

Elem glitterElem(vec2 s_9, vec2 gCard, float invD_in, float Dmm_1, mat3x3 fF, float w_in) {
    Elem e_9 = Elem(vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    e_9.n = normalize(((fF[2] - (s_9.x * fF[0])) - (s_9.y * fF[1])));
    vec3 g0_ = ((gCard.x * fF[0]) + (gCard.y * fF[1]));
    vec3 _e27 = e_9.n;
    vec3 _e29 = e_9.n;
    e_9.g = normalize((g0_ - (_e27 * dot(g0_, _e29))));
    e_9.invD = invD_in;
    float _e38 = _group_0_binding_0_fs.uDepthNm;
    e_9.hNm = _e38;
    float _e42 = _group_0_binding_0_fs.uNc;
    e_9.nc = _e42;
    e_9.sigS = 0.0;
    float _e48 = _group_0_binding_0_fs.uTauF;
    e_9.tauF = _e48;
    e_9.fanQ = 0.0;
    e_9.sigTheta = 0.0;
    e_9.sigFrel = 0.0;
    float _e56 = glitterIso2_(Dmm_1);
    e_9.iso2_ = _e56;
    e_9.w = w_in;
    float _e59 = glitterFam(invD_in);
    e_9.fam = _e59;
    Elem _e60 = e_9;
    return _e60;
}

Elem starElem(vec2 p_12, vec2 cStar, vec2 s_10, float Dmm_2, mat3x3 fF_1, Footprint F_11, float w_1) {
    Elem e_10 = Elem(vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    vec2 r_9 = (p_12 - cStar);
    float rl = length(r_9);
    float _e20 = _group_0_binding_0_fs.uInvDRange.x;
    float _e24 = _group_0_binding_0_fs.uInvDRange.y;
    Elem _e28 = glitterElem(s_10, ((rl > 0.02) ? (r_9 / vec2(rl)) : vec2(1.0, 0.0)), (0.5 * (_e20 + _e24)), Dmm_2, fF_1, w_1);
    e_10 = _e28;
    e_10.fam = 1.0;
    e_10.sigTheta = (sqrt((0.5 * (F_11.S[0].x + F_11.S[1].y))) / max(rl, 0.02));
    Elem _e46 = e_10;
    return _e46;
}

FLight flightNone() {
    FLight l = FLight(0, 0, 0.0, mat2x2(0.0), vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0, vec3(0.0));
    l.slot = 0;
    l.spd = 0;
    l.radA = 0.0;
    mat2x2 _e9 = mat2Diag(1e-8);
    l.S = _e9;
    l.Lp = vec3(0.0, 0.0, 1.0);
    l.Tc = 0.0;
    l.mir = vec3(0.0);
    l.lmin = 0.0;
    l.ltr = 0.0;
    l.ring = vec3(0.0);
    FLight _e27 = l;
    return _e27;
}

FLight flightMake(int slot_in, GLight g_10, vec3 Lp_in, float Tc_in, vec3 mir_in, mat2x2 ScCard_7) {
    FLight l_1 = FLight(0, 0, 0.0, mat2x2(0.0), vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0, vec3(0.0));
    l_1.slot = slot_in;
    l_1.spd = g_10.spd;
    l_1.radA = ((g_10.A > 0.0) ? (g_10.rad * g_10.A) : 0.0);
    l_1.S = g_10.S;
    l_1.Lp = Lp_in;
    l_1.Tc = Tc_in;
    l_1.mir = mir_in;
    l_1.ring = vec3(0.0);
    mat2x2 St = (ScCard_7 + g_10.S);
    float m_13 = (0.5 * (St[0].x + St[1].y));
    float d_10 = (0.5 * (St[0].x - St[1].y));
    l_1.lmin = max((m_13 - sqrt(((d_10 * d_10) + (St[0].y * St[0].y)))), 0.0);
    l_1.ltr = (2.0 * m_13);
    FLight _e58 = l_1;
    return _e58;
}

GLight flightG(FLight l_2) {
    GLight g_11 = GLight(0, 0, 0.0, 0.0, 0.0, vec3(0.0), vec3(0.0), mat2x2(0.0), vec2(0.0), vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)), vec2[5](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0)), 0);
    int k_23 = 0;
    int k_24 = 0;
    g_11.kind = 1;
    g_11.spd = l_2.spd;
    g_11.rad = l_2.radA;
    g_11.A = ((l_2.radA > 0.0) ? 1.0 : 0.0);
    g_11.rAng = 0.0;
    g_11.L = l_2.Lp;
    g_11.rgb = vec3(1.0);
    g_11.S = l_2.S;
    g_11.C = vec2(0.0);
    g_11.nP = 0;
    bool loop_init_22 = true;
    while(true) {
        if (!loop_init_22) {
            int _e40 = k_23;
            k_23 = (_e40 + 1);
        }
        loop_init_22 = false;
        int _e31 = k_23;
        if ((_e31 < 4)) {
        } else {
            break;
        }
        {
            int _e35 = k_23;
            g_11.c[_e35] = vec3(0.0);
        }
    }
    bool loop_init_23 = true;
    while(true) {
        if (!loop_init_23) {
            int _e53 = k_24;
            k_24 = (_e53 + 1);
        }
        loop_init_23 = false;
        int _e44 = k_24;
        if ((_e44 < 5)) {
        } else {
            break;
        }
        {
            int _e48 = k_24;
            g_11.P[_e48] = vec2(0.0);
        }
    }
    GLight _e55 = g_11;
    return _e55;
}

vec3 glitterOrders(FLight l_3, vec3 Vp_5, Elem e_11, mat2x2 ScCard_8, mat3x3 fF_2) {
    vec3 H_5 = (e_11.nc * (l_3.Lp + Vp_5));
    vec3 t_10 = cross(e_11.n, e_11.g);
    float qg_1 = dot(H_5, e_11.g);
    float qt_1 = dot(H_5, t_10);
    float sn_5 = dot(H_5, e_11.n);
    float _e22 = sq((sn_5 * e_11.tauF));
    float _e30 = sq((length(vec2(qg_1, qt_1)) * e_11.sigTheta));
    float lb = (((((0.9 * l_3.lmin) + _e22) + e_11.iso2_) + _e30) + 1e-10);
    if (((qt_1 * qt_1) > (36.0 * lb))) {
        return vec3(0.0);
    }
    GLight _e40 = flightG(l_3);
    vec4 _e47 = etaOrdFor(l_3.slot, e_11.fam);
    vec3 _e48 = elemOrders(_e40, l_3.Lp, Vp_5, e_11, ScCard_8, fF_2[0], fF_2[1], l_3.Tc, _e47);
    return _e48;
}

vec3 glitterMirror(FLight l_4, vec3 Vp_6, Elem e_12, mat2x2 ScCard_9, mat3x3 fF_3) {
    vec3 H_6 = (e_12.nc * (l_4.Lp + Vp_6));
    vec3 t_11 = cross(e_12.n, e_12.g);
    vec2 q_4 = vec2(dot(H_6, e_12.g), dot(H_6, t_11));
    float sn_6 = dot(H_6, e_12.n);
    float _e23 = sq((sn_6 * e_12.tauF));
    float ub = (((1.1 * l_4.ltr) + (2.0 * (_e23 + e_12.iso2_))) + 1e-10);
    if ((dot(q_4, q_4) > (36.0 * ub))) {
        return vec3(0.0);
    }
    GLight _e37 = flightG(l_4);
    vec3 _e43 = elemMirror(_e37, l_4.Lp, Vp_6, e_12, ScCard_9, fF_3[0], fF_3[1], l_4.Tc, l_4.mir);
    return _e43;
}

GlitterA glitterA(vec2 p_13, Footprint F_12, mat3x3 fF_4, vec3 V_15, vec3 Vp_7, mat2x2 ScCard_10, float keepA, float w_2, vec3 mirEnv) {
    GlitterA o_2 = GlitterA(vec3(0.0), vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0);
    int lay = -1;
    bool local_25 = false;
    bool local_26 = false;
    bool local_27 = false;
    bool local_28 = false;
    vec3 lo = vec3(0.0);
    vec3 lm = vec3(0.0);
    vec3 le = vec3(0.0);
    float lw = 0.0;
    float lc = 0.0;
    int j_3 = 0;
    int i_4 = 0;
    float D_4 = 0.0;
    float keep = 0.0;
    float c_11 = 0.0;
    Elem e_13 = Elem(vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    vec3 eo = vec3(0.0);
    vec3 em = vec3(0.0);
    int k_25 = 0;
    o_2.ord = vec3(0.0);
    o_2.mir = vec3(0.0);
    o_2.env = vec3(0.0);
    o_2.kept = 0.0;
    o_2.cover = 0.0;
    o_2.coverS = 0.0;
    float sP = sqrt((0.5 * (F_12.S[0].x + F_12.S[1].y)));
    float _e37 = _group_0_binding_0_fs.uFlakeD;
    float _e40 = _group_0_binding_0_fs.uFlakeArea;
    CovK _e41 = glitterCovK(F_12, _e37, _e40);
    bool loop_init_24 = true;
    while(true) {
        if (!loop_init_24) {
            int _e382 = lay;
            lay = (_e382 + 1);
        }
        loop_init_24 = false;
        int _e44 = lay;
        int _e47 = _group_0_binding_0_fs.uMaxOrder;
        if ((_e44 < (3 + min(_e47, 0)))) {
        } else {
            break;
        }
        {
            int _e53 = lay;
            int _e56 = _group_0_binding_0_fs.uLayers;
            if (!((_e53 >= _e56))) {
                float _e62 = o_2.cover;
                local_25 = ((1.0 - _e62) < 0.02);
            } else {
                local_25 = true;
            }
            bool _e68 = local_25;
            if (_e68) {
                break;
            }
            int _e69 = lay;
            bool star = (_e69 < 0);
            if (star) {
                float _e76 = _group_0_binding_0_fs.uStarOcc;
                local_26 = (_e76 <= 0.0);
            } else {
                local_26 = false;
            }
            bool _e80 = local_26;
            if (_e80) {
                continue;
            }
            if (!(star)) {
                local_27 = (keepA <= 0.0);
            } else {
                local_27 = false;
            }
            bool _e87 = local_27;
            if (_e87) {
                break;
            }
            float _e90 = _group_0_binding_0_fs.uCell;
            float _e93 = _group_0_binding_0_fs.uStarD;
            float cellMm = (star ? (1.25 * _e93) : _e90);
            int _e97 = lay;
            mat2x2 _e98 = glitterAxes(_e97);
            Lattice _e99 = latticeOf(_e98, cellMm);
            int _e100 = lay;
            vec2 _e101 = glitterOffset(_e100);
            uint _e104 = _group_0_binding_0_fs.uSeed;
            int _e105 = lay;
            uint salt_2 = (_e104 ^ (star ? GLITTER_STAR_SALT : (uint(_e105) << 8u)));
            vec2 u_7 = ((_e99.Gi * p_13) + _e101);
            int _e117 = _group_0_binding_0_fs.uFlakeR;
            if ((_e117 > 0)) {
                local_28 = (sP > (0.2 * cellMm));
            } else {
                local_28 = false;
            }
            bool _e126 = local_28;
            int R_3 = (star ? ((sP > (0.14 * cellMm)) ? 1 : 0) : (_e126 ? 1 : 0));
            ivec2 c0_2 = ((R_3 == 0) ? ivec2(floor((u_7 - vec2(0.5)))) : (ivec2(floor(u_7)) - ivec2(1)));
            int nC = (2 + R_3);
            float _e153 = o_2.cover;
            float vis = (1.0 - _e153);
            lo = vec3(0.0);
            lm = vec3(0.0);
            le = vec3(0.0);
            lw = 0.0;
            lc = 0.0;
            j_3 = 0;
            bool loop_init_25 = true;
            while(true) {
                if (!loop_init_25) {
                    int _e345 = j_3;
                    j_3 = (_e345 + 1);
                }
                loop_init_25 = false;
                int _e171 = j_3;
                if ((_e171 < nC)) {
                } else {
                    break;
                }
                {
                    i_4 = 0;
                    bool loop_init_26 = true;
                    while(true) {
                        if (!loop_init_26) {
                            int _e342 = i_4;
                            i_4 = (_e342 + 1);
                        }
                        loop_init_26 = false;
                        int _e175 = i_4;
                        if ((_e175 < nC)) {
                        } else {
                            break;
                        }
                        {
                            int _e177 = i_4;
                            int _e178 = j_3;
                            ivec2 cell_3 = (c0_2 + ivec2(_e177, _e178));
                            ivec2 _e181 = latticeCell(_e99, cell_3);
                            float _e185 = _group_0_binding_0_fs.uTiltRMS;
                            float _e188 = _group_0_binding_0_fs.uTiltRMS;
                            Flake _e192 = makeFlake(cell_3, _e181, salt_2, _e99.G, _e101, (star ? (0.5 * _e188) : _e185));
                            float _e195 = _group_0_binding_0_fs.uFlakeD;
                            D_4 = _e195;
                            keep = 1.0;
                            if (star) {
                                float _e202 = _group_0_binding_0_fs.uStarOcc;
                                if ((_e192.rr >= _e202)) {
                                    continue;
                                }
                                float _e206 = _group_0_binding_0_fs.uStarD;
                                D_4 = (_e206 * (0.6 + (0.8 * _e192.h)));
                            } else {
                                keep = smoothstep(max(0.0, (_e192.rr - 0.1)), min(1.0, (_e192.rr + 0.1)), keepA);
                            }
                            vec2 dl_1 = (p_13 - _e192.c);
                            float _e227 = D_4;
                            float _e232 = sq((_e227 + (4.0 * F_12.sMaj)));
                            if ((dot(dl_1, dl_1) > _e232)) {
                                continue;
                            }
                            float cr_2 = cos(_e192.rot);
                            float sr_1 = sin(_e192.rot);
                            vec2 pl = vec2(((cr_2 * dl_1.x) + (sr_1 * dl_1.y)), ((-(sr_1) * dl_1.x) + (cr_2 * dl_1.y)));
                            c_11 = 0.0;
                            if (star) {
                                float _e252 = D_4;
                                float _e253 = D_4;
                                float _e256 = D_4;
                                CovK _e258 = glitterCovK(F_12, _e252, ((0.7853982 * _e253) * _e256));
                                float _e259 = D_4;
                                float _e261 = glitterSd(pl, _e259, 2);
                                float _e262 = glitterCoverage(_e258, F_12, dl_1, _e261);
                                c_11 = _e262;
                            } else {
                                float _e263 = D_4;
                                float _e264 = sdFlake(pl, _e263);
                                float _e265 = glitterCoverage(_e41, F_12, dl_1, _e264);
                                c_11 = _e265;
                            }
                            float _e266 = c_11;
                            if ((_e266 < 0.0001)) {
                                continue;
                            }
                            float _e269 = lc;
                            float _e270 = c_11;
                            lc = (_e269 + _e270);
                            float _e272 = keep;
                            float _e273 = c_11;
                            float om = (_e272 * _e273);
                            if ((om <= 0.0)) {
                                continue;
                            }
                            e_13 = Elem(vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
                            if (star) {
                                float _e281 = D_4;
                                Elem _e282 = starElem(p_13, _e192.c, _e192.s, _e281, fF_4, F_12, w_2);
                                e_13 = _e282;
                            } else {
                                float _e286 = D_4;
                                Elem _e287 = glitterElem(_e192.s, _e192.gCard, _e192.invD, _e286, fF_4, w_2);
                                e_13 = _e287;
                            }
                            eo = vec3(0.0);
                            em = vec3(0.0);
                            k_25 = 0;
                            bool loop_init_27 = true;
                            while(true) {
                                if (!loop_init_27) {
                                    int _e323 = k_25;
                                    k_25 = (_e323 + 1);
                                }
                                loop_init_27 = false;
                                int _e296 = k_25;
                                if ((_e296 < DISCRETE_LIGHTS)) {
                                } else {
                                    break;
                                }
                                {
                                    int _e300 = k_25;
                                    float _e303 = fl[_e300].radA;
                                    if ((_e303 <= 0.0)) {
                                        continue;
                                    }
                                    vec3 _e306 = eo;
                                    int _e308 = k_25;
                                    FLight _e310 = fl[_e308];
                                    Elem _e311 = e_13;
                                    vec3 _e312 = glitterOrders(_e310, Vp_7, _e311, ScCard_10, fF_4);
                                    eo = (_e306 + _e312);
                                    vec3 _e314 = em;
                                    int _e316 = k_25;
                                    FLight _e318 = fl[_e316];
                                    Elem _e319 = e_13;
                                    vec3 _e320 = glitterMirror(_e318, Vp_7, _e319, ScCard_10, fF_4);
                                    em = (_e314 + _e320);
                                }
                            }
                            vec3 _e325 = lo;
                            vec3 _e326 = eo;
                            lo = (_e325 + (om * _e326));
                            vec3 _e329 = lm;
                            vec3 _e330 = em;
                            lm = (_e329 + (om * _e330));
                            vec3 _e333 = le;
                            Elem _e334 = e_13;
                            vec3 _e336 = envMirror(V_15, Vp_7, _e334, fF_4[2], ScCard_10, mirEnv);
                            le = (_e333 + (om * _e336));
                            float _e339 = lw;
                            lw = (_e339 + om);
                        }
                    }
                }
            }
            float _e347 = lc;
            float nrm_1 = (vis / max(_e347, 1.0));
            vec3 _e352 = o_2.ord;
            vec3 _e353 = lo;
            o_2.ord = (_e352 + (nrm_1 * _e353));
            vec3 _e357 = o_2.mir;
            vec3 _e358 = lm;
            o_2.mir = (_e357 + (nrm_1 * _e358));
            vec3 _e362 = o_2.env;
            vec3 _e363 = le;
            o_2.env = (_e362 + (nrm_1 * _e363));
            float _e367 = o_2.kept;
            float _e368 = lw;
            o_2.kept = (_e367 + (nrm_1 * _e368));
            float _e372 = o_2.cover;
            float _e373 = lc;
            o_2.cover = (_e372 + (vis * min(_e373, 1.0)));
            if (star) {
                float _e380 = o_2.cover;
                o_2.coverS = _e380;
            }
        }
    }
    GlitterA _e384 = o_2;
    return _e384;
}

void glitterMeanField(FLight l_5, vec3 Vp_8, mat3x3 fF_5, mat2x2 ScCard_11, float w_3, inout vec3 mo, inout vec3 mm) {
    mo = vec3(0.0);
    mm = vec3(0.0);
    if ((l_5.radA <= 0.0)) {
        return;
    }
    GLight _e14 = flightG(l_5);
    float _e17 = _group_0_binding_0_fs.uNc;
    float sP_1 = dot((_e17 * (l_5.Lp + Vp_8)), fF_5[2]);
    float _e32 = _group_0_binding_0_fs.uTauF;
    float _e34 = sq((sP_1 * _e32));
    float _e38 = _group_0_binding_0_fs.uFlakeD;
    float _e39 = glitterIso2_(_e38);
    float sigQ_2 = sqrt((((0.5 * (ScCard_11[0].x + ScCard_11[1].y)) + _e34) + _e39));
    float _e45 = _group_0_binding_0_fs.uInvDRange.x;
    float _e49 = _group_0_binding_0_fs.uInvDRange.y;
    float invDm_1 = (0.5 * (_e45 + _e49));
    float _e56 = _group_0_binding_0_fs.uInvDRange.y;
    float _e60 = _group_0_binding_0_fs.uInvDRange.x;
    float _e65 = _group_0_binding_0_fs.uInvDRange.x;
    float _e69 = _group_0_binding_0_fs.uInvDRange.y;
    float sigF = ((_e56 - _e60) / (1.7320508 * max((_e65 + _e69), 1e-12)));
    float _e82 = _group_0_binding_0_fs.uDepthNm;
    float _e85 = _group_0_binding_0_fs.uNc;
    float _e88 = _group_0_binding_0_fs.uTiltRMS;
    vec4 _e92 = etaOrdFor(l_5.slot, 1.0);
    vec3 _e93 = ringKernel(_e14, l_5.Lp, Vp_8, fF_5[2], fF_5[0], fF_5[1], invDm_1, sigF, sigQ_2, _e82, _e85, _e88, l_5.Tc, _e92);
    mo = (w_3 * _e93);
    float _e101 = _group_0_binding_0_fs.uNc;
    float _e104 = _group_0_binding_0_fs.uTiltRMS;
    vec3 _e107 = mirrorMeanField(_e14, l_5.Lp, Vp_8, fF_5[2], fF_5[0], fF_5[1], _e101, sigQ_2, _e104, l_5.Tc, l_5.mir);
    mm = _e107;
    return;
}

vec3 glitterEnvMean(vec3 V_16, vec3 Vp_9, mat3x3 fF_6, mat2x2 ScCard_12, vec3 mirEnv_1, float w_4) {
    Elem e_14 = Elem(vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    float _e14 = _group_0_binding_0_fs.uInvDRange.x;
    float _e18 = _group_0_binding_0_fs.uInvDRange.y;
    float _e24 = _group_0_binding_0_fs.uFlakeD;
    Elem _e25 = glitterElem(vec2(0.0), vec2(1.0, 0.0), (0.5 * (_e14 + _e18)), _e24, fF_6, w_4);
    e_14 = _e25;
    float _e30 = _group_0_binding_0_fs.uTauF;
    float _e31 = sq(_e30);
    float _e34 = _group_0_binding_0_fs.uTiltRMS;
    float _e35 = sq(_e34);
    e_14.tauF = sqrt((_e31 + _e35));
    Elem _e38 = e_14;
    vec3 _e40 = envMirror(V_16, Vp_9, _e38, fF_6[2], ScCard_12, mirEnv_1);
    return _e40;
}

float glitterWindow(float lo_1, float hi, float s_in_1) {
    float s_11 = 0.0;
    float f_5 = 0.0;
    int k_26 = -1;
    s_11 = s_in_1;
    float _e4 = s_11;
    s_11 = max(_e4, 1e-6);
    bool loop_init_28 = true;
    while(true) {
        if (!loop_init_28) {
            int _e30 = k_26;
            k_26 = (_e30 + 1);
        }
        loop_init_28 = false;
        int _e11 = k_26;
        if ((_e11 <= 1)) {
        } else {
            break;
        }
        {
            int _e14 = k_26;
            float o_4 = (float(_e14) * PI);
            float _e18 = f_5;
            float _e20 = s_11;
            float _e22 = gaussCdf(((hi + o_4) / _e20));
            float _e24 = s_11;
            float _e26 = gaussCdf(((o_4 - lo_1) / _e24));
            f_5 = (_e18 + (_e22 - _e26));
        }
    }
    float _e32 = f_5;
    return clamp(max(_e32, ((lo_1 + hi) / PI)), 0.0, 1.0);
}

vec3 glitterB(FLight l_6, vec3 Vp_10, mat3x3 fF_7, vec2 p_14, Footprint F_13, mat2x2 ScCard_13, float wB, float w_5, float cF) {
    bool local_29 = false;
    float psi = 0.0;
    float levA = 0.0;
    float wA = 0.0;
    vec3 acc_5 = vec3(0.0);
    int kl = 0;
    int j_4 = 0;
    int i_5 = 0;
    int b_2 = 0;
    float frac = 0.0;
    if (!((l_6.radA <= 0.0))) {
        local_29 = (wB <= 0.0);
    } else {
        local_29 = true;
    }
    bool _e18 = local_29;
    if (_e18) {
        return vec3(0.0);
    }
    float _e23 = _group_0_binding_0_fs.uNc;
    vec3 H_7 = (_e23 * (l_6.Lp + Vp_10));
    vec2 q_5 = vec2(dot(H_7, fF_7[0]), dot(H_7, fF_7[1]));
    float rho_2 = length(q_5);
    float sP_2 = dot(H_7, fF_7[2]);
    vec2 ePerp = ((rho_2 > 1e-6) ? (vec2(-(q_5.y), q_5.x) / vec2(rho_2)) : vec2(0.0, 1.0));
    float _e49 = _group_0_binding_0_fs.uTauF;
    float _e51 = sq((sP_2 * _e49));
    float _e67 = _group_0_binding_0_fs.uFlakeD;
    float _e68 = glitterIso2_(_e67);
    float st2_ = (((_e51 + (0.5 * (l_6.S[0].x + l_6.S[1].y))) + dot(ePerp, (ScCard_13 * ePerp))) + _e68);
    float _e72 = _group_0_binding_0_fs.uTiltRMS;
    float _e74 = sq((sP_2 * _e72));
    float sTh = (sqrt((st2_ + _e74)) / max(rho_2, 0.0001));
    psi = atan(q_5.y, q_5.x);
    float _e84 = psi;
    if ((_e84 < 0.0)) {
        float _e87 = psi;
        psi = (_e87 + PI);
    }
    float _e90 = psi;
    if ((_e90 >= PI)) {
        float _e93 = psi;
        psi = (_e93 - PI);
    }
    float _e98 = _group_0_binding_0_fs.uFlakeD;
    float _e101 = _group_0_binding_0_fs.uFlakeArea;
    CovK _e102 = glitterCovK(F_13, _e98, _e101);
    int _e105 = _group_0_binding_0_fs.uBCells;
    bool cells3_ = (_e105 >= 3);
    float _e115 = _group_0_binding_0_fs.uCell;
    float lodF = max(0.0, log2((((cells3_ ? 6.0 : 8.0) * F_13.sMaj) / _e115)));
    float l0_1 = floor(lodF);
    float wHiB = (lodF - l0_1);
    int _e124 = _group_0_binding_0_fs.uBLevels;
    int nLev = min(max(_e124, 1), 2);
    levA = l0_1;
    wA = (1.0 - wHiB);
    if ((nLev == 1)) {
        mat2x2 _e135 = mat2Diag(1.0);
        float _e138 = _group_0_binding_0_fs.uCell;
        Lattice _e143 = latticeOf(_e135, (_e138 * exp2((l0_1 + 1.0))));
        ivec2 _e150 = latticeCell(_e143, ivec2(floor((_e143.Gi * p_14))));
        uint _e153 = _group_0_binding_0_fs.uSeed;
        vec3 _e160 = rnd3_(_e150, ((_e153 ^ 1592590336u) ^ (uint(l0_1) << 26u)));
        levA = ((_e160.x < wHiB) ? (l0_1 + 1.0) : l0_1);
        wA = 1.0;
    }
    bool loop_init_29 = true;
    while(true) {
        if (!loop_init_29) {
            int _e367 = kl;
            kl = (_e367 + 1);
        }
        loop_init_29 = false;
        int _e170 = kl;
        if ((_e170 < nLev)) {
        } else {
            break;
        }
        {
            float _e172 = levA;
            int _e173 = kl;
            float lev = (_e172 + float(_e173));
            float _e176 = wA;
            int _e177 = kl;
            float wLev = (wB * ((_e177 == 0) ? _e176 : wHiB));
            if ((wLev <= 0.0)) {
                continue;
            }
            float _e186 = _group_0_binding_0_fs.uCell;
            float cellL = (_e186 * exp2(lev));
            mat2x2 _e190 = mat2Diag(1.0);
            Lattice _e191 = latticeOf(_e190, cellL);
            int _e194 = _group_0_binding_0_fs.uLayers;
            int nTh = (_e194 << uint((2 * int(lev))));
            float binW = (PI / float(nTh));
            int _e205 = _group_0_binding_0_fs.uBBins;
            int K_1 = min(_e205, nTh);
            float _e207 = psi;
            float uA = (_e207 / binW);
            int a0_1 = int(floor(((uA + 0.5) - (0.5 * float(K_1)))));
            int nCell = (cells3_ ? 3 : 2);
            vec2 ub_1 = (_e191.Gi * p_14);
            ivec2 c0_3 = (cells3_ ? (ivec2(floor(ub_1)) - ivec2(1)) : ivec2(floor((ub_1 - vec2(0.5)))));
            j_4 = 0;
            bool loop_init_30 = true;
            while(true) {
                if (!loop_init_30) {
                    int _e344 = j_4;
                    j_4 = (_e344 + 1);
                }
                loop_init_30 = false;
                int _e235 = j_4;
                if ((_e235 < nCell)) {
                } else {
                    break;
                }
                {
                    i_5 = 0;
                    bool loop_init_31 = true;
                    while(true) {
                        if (!loop_init_31) {
                            int _e341 = i_5;
                            i_5 = (_e341 + 1);
                        }
                        loop_init_31 = false;
                        int _e239 = i_5;
                        if ((_e239 < nCell)) {
                        } else {
                            break;
                        }
                        {
                            int _e241 = i_5;
                            int _e242 = j_4;
                            ivec2 cell_4 = (c0_3 + ivec2(_e241, _e242));
                            ivec2 _e245 = latticeCell(_e191, cell_4);
                            b_2 = 0;
                            bool loop_init_32 = true;
                            while(true) {
                                if (!loop_init_32) {
                                    int _e338 = b_2;
                                    b_2 = (_e338 + 1);
                                }
                                loop_init_32 = false;
                                int _e248 = b_2;
                                if ((_e248 < K_1)) {
                                } else {
                                    break;
                                }
                                {
                                    int _e250 = b_2;
                                    int a_13 = (((a0_1 + _e250) + nTh) % nTh);
                                    uint _e256 = _group_0_binding_0_fs.uSeed;
                                    uint salt_3 = ((_e256 ^ (uint(lev) << 26u)) ^ (uint(a_13) * 2654435761u));
                                    vec3 _e265 = rnd3_(_e245, salt_3);
                                    float keep_1 = smoothstep(max(0.0, (_e265.z - 0.1)), min(1.0, (_e265.z + 0.1)), wLev);
                                    if ((keep_1 <= 0.0)) {
                                        continue;
                                    }
                                    vec2 dx_2 = ((_e191.G * (vec2(cell_4) + _e265.xy)) - p_14);
                                    float ws_1 = (_e102.nrm * exp((-0.5 * dot(dx_2, (_e102.SI * dx_2)))));
                                    if ((ws_1 < 1e-7)) {
                                        continue;
                                    }
                                    vec3 _e297 = rnd3_(_e245, (salt_3 ^ 1759714724u));
                                    vec3 _e300 = rnd3_(_e245, (salt_3 ^ 3039394381u));
                                    float th_1 = ((float(a_13) + _e297.x) * binW);
                                    float _e307 = _group_0_binding_0_fs.uTiltRMS;
                                    vec2 _e309 = gauss2_(_e297.yz);
                                    float _e317 = _group_0_binding_0_fs.uInvDRange.x;
                                    float _e321 = _group_0_binding_0_fs.uInvDRange.y;
                                    float _e326 = _group_0_binding_0_fs.uFlakeD;
                                    Elem _e327 = glitterElem((_e307 * _e309), vec2(cos(th_1), sin(th_1)), mix(_e317, _e321, _e300.x), _e326, fF_7, w_5);
                                    vec3 _e328 = acc_5;
                                    float _e332 = _group_0_binding_0_fs.uVisFrac;
                                    vec3 _e334 = glitterOrders(l_6, Vp_10, _e327, ScCard_13, fF_7);
                                    acc_5 = (_e328 + (((keep_1 * ws_1) * _e332) * _e334));
                                }
                            }
                        }
                    }
                }
            }
            frac = 1.0;
            if ((K_1 < nTh)) {
                float _e356 = glitterWindow(((uA - float(a0_1)) * binW), ((float((a0_1 + K_1)) - uA) * binW), sTh);
                frac = _e356;
            }
            vec3 _e357 = acc_5;
            float _e358 = frac;
            acc_5 = (_e357 + (((wLev * (1.0 - _e358)) * cF) * l_6.ring));
        }
    }
    vec3 _e369 = acc_5;
    return _e369;
}

float gatedBinomial(float N_12, float p_15, vec3 u_3) {
    bool local_30 = false;
    if (!((N_12 < 1.0))) {
        local_30 = (p_15 <= 0.0);
    } else {
        local_30 = true;
    }
    bool _e11 = local_30;
    if (_e11) {
        return 0.0;
    }
    if ((u_3.x >= (1.0 - pow((1.0 - min(p_15, 1.0)), N_12)))) {
        return 0.0;
    }
    float mu = ((N_12 - 1.0) * p_15);
    float sg_1 = sqrt(max((mu * (1.0 - p_15)), 0.0));
    vec2 _e33 = gauss2_(u_3.yz);
    return (1.0 + max(0.0, floor(((mu + (sg_1 * _e33.x)) + 0.5))));
}

void holoMain() {
    vec2 sB = vec2(0.0);
    vec2 sC = vec2(0.0);
    mat2x2 SgB = mat2x2(0.0);
    mat2x2 SgC = mat2x2(0.0);
    vec2 sM = vec2(0.0);
    mat2x2 SgM = mat2x2(0.0);
    bool local_31 = false;
    vec2 dq = vec2(0.0);
    int k_27 = 0;
    vec3 Lcoat = vec3(0.0);
    vec3 Lpaper = vec3(0.0);
    vec3 Eb = vec3(0.0);
    vec3 Ed = vec3(0.0);
    vec3 mfOA = vec3(0.0);
    vec3 mfMA = vec3(0.0);
    vec3 mfOB = vec3(0.0);
    vec3 mfOall = vec3(0.0);
    vec3 mfMall = vec3(0.0);
    int k_28 = 0;
    FLight l_7 = FLight(0, 0, 0.0, mat2x2(0.0), vec3(0.0), 0.0, vec3(0.0), 0.0, 0.0, vec3(0.0));
    bool local_32 = false;
    vec3 mo_1 = vec3(0.0);
    vec3 mm_1 = vec3(0.0);
    vec3 fOrd = vec3(0.0);
    vec3 fMir = vec3(0.0);
    vec3 bOrd = vec3(0.0);
    int k_29 = 0;
    vec3 envMean = vec3(0.0);
    bool local_33 = false;
    vec3 L_4 = vec3(0.0);
    vec3 X_4 = vWorldPos;
    vec3 _e4 = _group_0_binding_0_fs.cameraPosition;
    vec3 V_17 = normalize((_e4 - X_4));
    vec3 _e8 = vT;
    vec3 T_8 = normalize(_e8);
    vec3 _e11 = vB;
    vec3 B_8 = normalize(_e11);
    vec3 _e14 = vN;
    vec3 N_13 = normalize(_e14);
    vec2 _e17 = vUv;
    vec2 _e20 = _group_0_binding_0_fs.uCardSizeMm;
    vec2 p_16 = (_e17 * _e20);
    Footprint _e22 = footprintOf(p_16);
    vec4 _e23 = printUvDerivs(p_16);
    ivec2 _e30 = _group_0_binding_0_fs.uWaveBoard;
    wavesSlope(_e30, p_16, _e22, sB, SgB);
    ivec2 _e33 = _group_0_binding_0_fs.uWaveCoat;
    wavesSlope(_e33, p_16, _e22, sC, SgC);
    bumpSlope(p_16, _e22, sM, SgM);
    int _e38 = _group_0_binding_0_fs.uBumpMode;
    if ((_e38 == 2)) {
        vec2 _e41 = sC;
        vec2 _e42 = sM;
        sC = (_e41 + _e42);
        mat2x2 _e44 = SgC;
        mat2x2 _e45 = SgM;
        SgC = (_e44 + _e45);
    } else {
        vec2 _e47 = sB;
        vec2 _e48 = sM;
        sB = (_e47 + _e48);
        mat2x2 _e50 = SgB;
        mat2x2 _e51 = SgM;
        SgB = (_e50 + _e51);
    }
    vec2 _e53 = sB;
    vec2 _e54 = bowSlope(p_16);
    sB = (_e53 + _e54);
    float _e56 = keySn(X_4, V_17, N_13);
    vec2 _e57 = sB;
    vec2 _e60 = sC;
    mat3x3 _e63 = frameFromSlope(T_8, B_8, N_13, (_e57 - ((1.0 / _e56) * _e60)));
    vec2 _e64 = sB;
    vec2 _e65 = sC;
    mat3x3 _e67 = frameFromSlope(T_8, B_8, N_13, (_e64 + _e65));
    int _e70 = _group_0_binding_0_fs.uKeyLight;
    if ((_e70 >= 0)) {
        int _e77 = _group_0_binding_0_fs.uKeyLight;
        local_31 = (_e77 < MAX_LIGHTS);
    } else {
        local_31 = false;
    }
    bool hasKey = local_31;
    int _e84 = _group_0_binding_0_fs.uKeyLight;
    int ik = min(max(_e84, 0), 3);
    vec3 _e94 = _group_0_binding_0_fs.uLightPos[ik];
    vec3 Hk = ((hasKey ? normalize((_e94 - X_4)) : reflect(-(V_17), _e63[2])) + V_17);
    vec2 qK = vec2(dot(Hk, _e63[0]), dot(Hk, _e63[1]));
    vec2 fw = fwidth(qK);
    float snF = max(dot(Hk, _e63[2]), 0.001);
    vec2 s2px = min(((0.15915494 * fw) * fw), vec2(((0.09 * snF) * snF)));
    mat3x3 _e119 = _group_0_binding_0_fs.uPrevCardRot;
    mat3x3 _e122 = _group_0_binding_0_fs.uCardRot;
    mat3x3 Rrel = (_e119 * transpose(_e122));
    vec3 Xq = vPrevWorldPos;
    vec3 _e129 = _group_0_binding_0_fs.cameraPosition;
    vec3 Vq = normalize((_e129 - Xq));
    vec3 _e139 = _group_0_binding_0_fs.uPrevLightPos[ik];
    vec3 Hq = ((hasKey ? normalize((_e139 - Xq)) : reflect(-(Vq), (Rrel * _e63[2]))) + Vq);
    dq = (qK - vec2(dot(Hq, (Rrel * _e63[0])), dot(Hq, (Rrel * _e63[1]))));
    vec2 _e153 = dq;
    float dqn = length(_e153);
    if ((dqn > 0.2)) {
        vec2 _e157 = dq;
        dq = (_e157 * (0.2 / dqn));
    }
    vec2 _e168 = dq;
    vec2 _e169 = dq;
    mat2x2 _e170 = outer2_(_e168, _e169);
    mat2x2 _e175 = SgB;
    mat2x2 _e178 = SgC;
    mat2x2 ScCard_14 = (((mat2x2(vec2(s2px.x, 0.0), vec2(0.0, s2px.y)) + (_e170 * 0.083333336)) + ((_e56 * _e56) * _e175)) + _e178);
    float _e182 = SgB[0][0];
    float _e185 = SgB[1][1];
    float _e189 = SgC[0][0];
    float _e193 = SgC[1][1];
    float sig2Coat = (((_e182 + _e185) + _e189) + _e193);
    Print _e195 = printLayer(p_16, _e23);
    Wear _e196 = wearAt(p_16, _e22);
    float _e199 = _group_0_binding_0_fs.uCoverage;
    float w_8 = (_e199 * _e196.mottle);
    int _e204 = _group_0_binding_0_fs.uLayers;
    float Lf = float(_e204);
    float _e208 = _group_0_binding_0_fs.uFlakeArea;
    float _e211 = _group_0_binding_0_fs.uCell;
    float _e214 = _group_0_binding_0_fs.uCell;
    float c1_1 = (_e208 / (_e211 * _e214));
    float cF_1 = (1.0 - pow(max((1.0 - c1_1), 0.0), Lf));
    float _e226 = _group_0_binding_0_fs.uCell;
    float _e229 = _group_0_binding_0_fs.uCell;
    float Nfp = ((Lf / (_e226 * _e229)) * _e22.area);
    float wB_1 = smoothstep(2.0, 8.0, Nfp);
    float wC = smoothstep(128.0, 256.0, Nfp);
    float _e243 = _group_0_binding_0_fs.uNc;
    vec3 _e244 = refractIn(V_17, _e63[2], _e243);
    float coIn_9 = dot(_e63[2], _e244);
    bool loop_init_33 = true;
    while(true) {
        if (!loop_init_33) {
            int _e257 = k_27;
            k_27 = (_e257 + 1);
        }
        loop_init_33 = false;
        int _e249 = k_27;
        if ((_e249 < DISCRETE_LIGHTS)) {
        } else {
            break;
        }
        {
            int _e253 = k_27;
            FLight _e255 = flightNone();
            fl[_e253] = _e255;
        }
    }
    bool loop_init_34 = true;
    while(true) {
        if (!loop_init_34) {
            int _e423 = k_28;
            k_28 = (_e423 + 1);
        }
        loop_init_34 = false;
        int _e288 = k_28;
        if ((_e288 < MAX_LIGHTS)) {
        } else {
            break;
        }
        {
            int _e293 = k_28;
            int i_6 = _group_0_binding_0_fs.uLightOrder[_e293];
            if ((i_6 < 0)) {
                break;
            }
            GLight _e301 = lightSummary(i_6, X_4, V_17, _e63[0], _e63[1], _e63[2]);
            if ((_e301.A <= 0.0)) {
                continue;
            }
            float _e307 = coatT(_e67[2], _e301.L, V_17);
            float _e312 = _group_0_binding_0_fs.uNc;
            vec3 _e313 = refractIn(_e301.L, _e63[2], _e312);
            vec3 diff = (((_e301.rad * _e301.A) / PI) * _e301.rgb);
            vec3 _e321 = Lcoat;
            float _e325 = _group_0_binding_0_fs.uCoatAlpha;
            vec3 _e329 = coatDirect(_e301, X_4, V_17, _e67[2], (_e325 + _e196.alphaAdd), _e196.gloss, sig2Coat);
            Lcoat = (_e321 + _e329);
            int _e331 = k_28;
            if ((_e331 < DISCRETE_LIGHTS)) {
                vec3 _e334 = Lcoat;
                vec3 _e335 = scratchLobe(_e301, V_17, _e67, p_16, _e22, ScCard_14);
                Lcoat = (_e334 + _e335);
            }
            vec3 _e337 = Lpaper;
            Lpaper = (_e337 + ((_e195.W * _e195.onWhite) * diff));
            vec3 _e343 = Eb;
            Eb = (_e343 + (_e307 * diff));
            vec3 _e346 = Ed;
            Ed = (_e346 + ((_e301.rad * _e301.A) * _e301.rgb));
            vec3 _e356 = specProject(vec4(1.0), _e301.spd);
            float _e359 = _group_0_binding_0_fs.uDepthNm;
            float _e362 = _group_0_binding_0_fs.uNc;
            vec4 _e368 = _group_0_binding_0_fs.uEtaMir[i_6];
            vec4 _e369 = mirrorF1_(_e359, _e362, dot(_e63[2], _e313), coIn_9, _e368);
            vec3 _e371 = specProject(_e369, _e301.spd);
            FLight _e373 = flightMake(i_6, _e301, _e313, _e307, mix(_e356, _e371, w_8), ScCard_14);
            l_7 = _e373;
            if (!((wB_1 > 0.0))) {
                int _e380 = k_28;
                local_32 = (_e380 >= DISCRETE_LIGHTS);
            } else {
                local_32 = true;
            }
            bool _e384 = local_32;
            if (_e384) {
                mo_1 = vec3(0.0);
                mm_1 = vec3(0.0);
                FLight _e389 = l_7;
                glitterMeanField(_e389, _e244, _e63, ScCard_14, w_8, mo_1, mm_1);
                vec3 _e391 = mo_1;
                l_7.ring = _e391;
                int _e392 = k_28;
                if ((_e392 >= DISCRETE_LIGHTS)) {
                    vec3 _e395 = mfOA;
                    vec3 _e396 = mo_1;
                    mfOA = (_e395 + _e396);
                    vec3 _e398 = mfMA;
                    vec3 _e399 = mm_1;
                    mfMA = (_e398 + _e399);
                }
                int _e401 = k_28;
                if ((_e401 >= DISCRETE_LIGHTS_B)) {
                    vec3 _e404 = mfOB;
                    vec3 _e405 = mo_1;
                    mfOB = (_e404 + _e405);
                }
                vec3 _e407 = mfOall;
                vec3 _e408 = mo_1;
                mfOall = (_e407 + _e408);
                vec3 _e410 = mfMall;
                vec3 _e411 = mm_1;
                mfMall = (_e410 + _e411);
            }
            int _e413 = k_28;
            if ((_e413 < DISCRETE_LIGHTS)) {
                int _e417 = k_28;
                FLight _e421 = l_7;
                fl[min(_e417, 3)] = _e421;
            }
        }
    }
    vec3 _e428 = specProject(vec4(1.0), 0);
    float _e431 = _group_0_binding_0_fs.uDepthNm;
    float _e434 = _group_0_binding_0_fs.uNc;
    vec4 _e437 = _group_0_binding_0_fs.uEtaEnv;
    vec4 _e438 = mirrorF1_(_e431, _e434, coIn_9, coIn_9, _e437);
    vec3 _e440 = specProject(_e438, 0);
    vec3 mirEnv_2 = mix(_e428, _e440, w_8);
    GlitterA _e444 = glitterA(p_16, _e22, _e63, V_17, _e244, ScCard_14, (1.0 - wB_1), w_8, mirEnv_2);
    float below = (1.0 - _e444.coverS);
    float bw = (wB_1 * below);
    vec3 _e451 = mfOA;
    fOrd = (_e444.ord + (_e444.kept * _e451));
    vec3 _e457 = mfMA;
    fMir = (_e444.mir + (_e444.kept * _e457));
    if ((bw > 0.0)) {
        if ((wC < 1.0)) {
            bool loop_init_35 = true;
            while(true) {
                if (!loop_init_35) {
                    int _e481 = k_29;
                    k_29 = (_e481 + 1);
                }
                loop_init_35 = false;
                int _e470 = k_29;
                if ((_e470 < DISCRETE_LIGHTS_B)) {
                } else {
                    break;
                }
                {
                    vec3 _e473 = bOrd;
                    int _e475 = k_29;
                    FLight _e477 = fl[_e475];
                    vec3 _e478 = glitterB(_e477, _e244, _e63, p_16, _e22, ScCard_14, wB_1, w_8, cF_1);
                    bOrd = (_e473 + _e478);
                }
            }
            vec3 _e483 = bOrd;
            vec3 _e486 = mfOB;
            bOrd = ((below * _e483) + ((bw * cF_1) * _e486));
        }
        vec3 _e489 = fOrd;
        vec3 _e490 = bOrd;
        vec3 _e492 = mfOall;
        fOrd = (_e489 + mix(_e490, ((below * cF_1) * _e492), wC));
        vec3 _e496 = fMir;
        vec3 _e498 = mfMall;
        fMir = (_e496 + ((bw * cF_1) * _e498));
    }
    float baseW = (((1.0 - wB_1) * (1.0 - _e444.cover)) + (bw * (1.0 - cF_1)));
    vec3 _e513 = _group_0_binding_0_fs.uBaseColor;
    vec3 _e515 = Eb;
    vec3 fBase = ((baseW * _e513) * _e515);
    vec3 _e518 = envIrradiance(_e67[2]);
    if (!((bw > 0.0))) {
        local_33 = false;
    } else {
        local_33 = true;
    }
    bool _e529 = local_33;
    if (_e529) {
        vec3 _e530 = glitterEnvMean(V_17, _e244, _e63, ScCard_14, mirEnv_2, w_8);
        envMean = _e530;
    }
    vec3 _e533 = envMean;
    vec3 fEnv = (_e444.env + ((bw * cF_1) * _e533));
    float _e542 = fresnelDiel(max(dot(_e67[2], V_17), 0.0), 1.5);
    vec3 _e549 = _group_0_binding_0_fs.uBaseColor;
    vec3 fBaseEnv = (((((0.908 * (1.0 - _e542)) * baseW) * _e549) * _e518) / vec3(3.1415927));
    float _e558 = _group_0_binding_0_fs.uCoatAlpha;
    float _e561 = sq((_e558 + _e196.alphaAdd));
    vec3 _e565 = coatEnv(V_17, _e67[2], sqrt((_e561 + sig2Coat)), _e196.gloss);
    vec3 Lpe = (((_e195.W * _e195.onWhite) * _e518) / vec3(3.1415927));
    vec3 tint = ((1.0 - _e195.W) * _e195.T2_);
    vec3 _e578 = fOrd;
    vec3 _e579 = fMir;
    vec3 foil = ((((_e578 + _e579) + fBase) + fEnv) + fBaseEnv);
    vec3 _e584 = Lcoat;
    vec3 _e586 = Lpaper;
    L_4 = ((((_e584 + _e565) + _e586) + Lpe) + (tint * foil));
    vec3 _e592 = L_4;
    vec3 _e593 = Ed;
    vec3 _e596 = dustRadiance((_e593 + _e518), V_17, _e67[2]);
    L_4 = mix(_e592, _e596, _e196.dust);
    vec3 _e600 = L_4;
    vec4 _e601 = encodeCardCovered(_e600);
    fragColor = _e601;
    return;
}

void main() {
    CardOut i = CardOut(vfxFragCoord(), _vs2fs_location0, _vs2fs_location1, _vs2fs_location2);
    vWorldPos = i.worldPos;
    vPrevWorldPos = i.prevWorldPos;
    vUv = i.uv;
    vHoloUv = i.uv;
    vec3 _e13 = _group_0_binding_0_fs.uCardRot[2];
    vN = _e13;
    vec3 _e18 = _group_0_binding_0_fs.uCardRot[0];
    vT = _e18;
    vec3 _e23 = _group_0_binding_0_fs.uCardRot[1];
    vB = _e23;
    holoMain();
    vec4 _e25 = fragColor;
    _fs2p_location0 = _e25;
    return;
}

` };
