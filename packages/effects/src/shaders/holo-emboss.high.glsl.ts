// Generated from holo-emboss.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "bb3b15531315f96f";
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
    int uPaperOn;
    vec4 uPaperMap;
    vec3 uPaperRgb;
    vec4 uPaperBrdf;
    vec4 uPaperPat;
    int uPaperBump;
    int uPaperCard;
    float uEmbExposure;
    vec4 uPrintK;
    int uLogoOn;
    vec4 uLogoMap;
    vec4 uLogoXf;
    float uLogoW;
    vec4 uRelief;
    int uRelProfile;
    int uFoilType;
    float uInvD;
    vec2 uGDir;
    float uDepthNm;
    float uFanQ;
    float uSigTheta;
    float uSigFrel;
    float uNc;
    float uSigS;
    vec4 uFoil;
    float uFoilBump;
    uint uSeed;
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
struct Paper {
    vec2 s;
    mat2x2 S;
    float a;
    float hn;
    float hs;
    float hl;
    float trans;
};
struct LogoS {
    float d;
    vec2 g;
    float u;
    vec2 gu;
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
const float DOME_U0_ = 0.28;
const float DOME_WALL = 0.45;
const float BEVEL_R = 0.2;
const vec4 GH4X = vec4(-2.3344142, -0.7419638, 0.7419638, 2.3344142);
const vec4 GH4W = vec4(0.045875855, 0.45412436, 0.45412436, 0.045875855);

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
    vec3 d_4 = (d_in / vec3(((abs(d_in.x) + abs(d_in.y)) + abs(d_in.z))));
    vec2 s_12 = vec2(((d_4.x >= 0.0) ? 1.0 : -1.0), ((d_4.y >= 0.0) ? 1.0 : -1.0));
    vec2 e_10 = ((d_4.z >= 0.0) ? d_4.xy : ((vec2(1.0) - abs(d_4.yx)) * s_12));
    return ((e_10 * 0.5) + vec2(0.5));
}

vec3 octDecode(vec2 uv_1) {
    vec3 n = vec3(0.0);
    vec2 f_5 = ((uv_1 * 2.0) - vec2(1.0));
    n = vec3(f_5, ((1.0 - abs(f_5.x)) - abs(f_5.y)));
    float _e16 = n.z;
    float t_5 = max(-(_e16), 0.0);
    float _e21 = n.x;
    float _e24 = n.x;
    n.x = (_e21 + ((_e24 >= 0.0) ? -(t_5) : t_5));
    float _e30 = n.y;
    float _e33 = n.y;
    n.y = (_e30 + ((_e33 >= 0.0) ? -(t_5) : t_5));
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
    float t_6 = (1.0 / (1.0 + (0.3275911 * z)));
    float y = ((t_6 * (0.2548296 + (t_6 * (-0.28449672 + (t_6 * (1.4214138 + (t_6 * (-1.4531521 + (t_6 * 1.0614054))))))))) * exp((-(z) * z)));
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
    float h_4 = (0.5 * x_3);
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
                term = (_e13 * (h_4 / float(_e14)));
            }
        }
    }
    float _e21 = term;
    s_2 = _e21;
    float h2_ = (h_4 * h_4);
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
    float c_11 = dot(Dp, N_1);
    vec3 Dt_1 = ((Dp - (N_1 * c_11)) * nc_3);
    float k_23 = (1.0 - dot(Dt_1, Dt_1));
    if (!((k_23 <= 0.0))) {
        local = (c_11 <= 0.0);
    } else {
        local = true;
    }
    bool _e23 = local;
    return (_e23 ? vec3(0.0) : (Dt_1 + (N_1 * sqrt(k_23))));
}

mat2x2 psd2_(mat2x2 S, float eps) {
    vec2 e = vec2(0.0);
    float a_7 = S[0].x;
    float c_12 = S[1].y;
    float b_3 = (0.5 * (S[0].y + S[1].x));
    float m_9 = (0.5 * (a_7 + c_12));
    float d_5 = (0.5 * (a_7 - c_12));
    float r_2 = sqrt(((d_5 * d_5) + (b_3 * b_3)));
    float l1_ = (m_9 + r_2);
    float l2_ = (m_9 - r_2);
    if ((l2_ >= eps)) {
        return mat2x2(vec2(a_7, b_3), vec2(b_3, c_12));
    }
    if ((r_2 <= ((1e-6 * abs(m_9)) + 1e-30))) {
        mat2x2 _e36 = mat2Diag(max(m_9, eps));
        return _e36;
    }
    e = ((d_5 >= 0.0) ? vec2((d_5 + r_2), b_3) : vec2(b_3, (r_2 - d_5)));
    vec2 _e45 = e;
    vec2 _e46 = e;
    e = (_e45 / vec2(length(_e46)));
    float _e51 = e.y;
    float _e54 = e.x;
    vec2 f_6 = vec2(-(_e51), _e54);
    vec2 _e57 = e;
    vec2 _e58 = e;
    mat2x2 _e59 = outer2_(_e57, _e58);
    mat2x2 _e62 = outer2_(f_6, f_6);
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
    vec3 e_11 = max(-(c_4), vec3(0.0));
    vec3 e15_ = (e_11 * sqrt(e_11));
    float S_4 = (Y + pow(((e15_.x + e15_.y) + e15_.z), 0.6666667));
    return (vec3(Y) + ((c_4 - vec3(Y)) * (Y / S_4)));
}

float cmfRow(float sigL) {
    return (((4.0 * log2((clamp(sigL, 0.5, 512.0) / 0.5))) + 0.5) / CMF_ROWS);
}

vec3 cmfMills(vec3 x_4) {
    vec3 t_7 = (vec3(1.0) / (vec3(1.0) + (0.23164189 * max(x_4, vec3(0.0)))));
    return ((1.2533141 * t_7) * (vec3(0.2548296) + (t_7 * (vec3(-0.28449672) + (t_7 * (vec3(1.4214138) + (t_7 * (vec3(-1.4531521) + (t_7 * 1.0614054)))))))));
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
    vec4 w_1 = max(vec4(0.0), (vec4(1.0) - abs((vec4(x_6) - vec4(0.0, 1.0, 2.0, 3.0)))));
    return dot(e_1, w_1);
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
    float l = length(f_1);
    return max((((l * l) + f_1.z) / (l + 1.0)), 0.0);
}

vec3 ltcEdgeVFF(vec3 v1_, vec3 v2_) {
    float x_7 = dot(v1_, v2_);
    float y_1 = abs(x_7);
    float a_8 = (0.8543985 + ((0.4965155 + (0.0145206 * y_1)) * y_1));
    float b_5 = (3.417594 + ((4.1616726 + y_1) * y_1));
    float v_2 = (a_8 / b_5);
    float theta_sintheta = ((x_7 > 0.0) ? v_2 : ((0.5 * inversesqrt(max((1.0 - (x_7 * x_7)), 1e-7))) - v_2));
    return (cross(v1_, v2_) * theta_sintheta);
}

vec3 ltcEvaluate(vec3 N_3, vec3 V_1, vec3 P, mat3x3 mInv, vec3 rectCoords[4]) {
    vec3 T1_ = vec3(0.0);
    vec3 T2_ = vec3(0.0);
    vec3 coords[4] = vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
    vec3 vectorFormFactor = vec3(0.0);
    vec3 v1_2 = (rectCoords[1] - rectCoords[0]);
    vec3 v2_1 = (rectCoords[3] - rectCoords[0]);
    vec3 lightNormal = cross(v1_2, v2_1);
    if ((dot(lightNormal, (P - rectCoords[0])) < 0.0)) {
        return vec3(0.0);
    }
    vec3 Vt_1 = (V_1 - (N_3 * dot(V_1, N_3)));
    T1_ = ((dot(Vt_1, Vt_1) < 1e-8) ? normalize(cross(N_3, ((abs(N_3.x) < 0.9) ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)))) : normalize(Vt_1));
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
        vec2 lc = vec2(dot(_e101, T), dot(_e104, B));
        vec3 _e108 = g_1.L;
        float cc = max(dot(_e108, N_6), 0.0);
        float r_3 = length(lc);
        vec2 er = ((r_3 > 1e-5) ? (lc / vec2(r_3)) : vec2(1.0, 0.0));
        vec2 ep = vec2(-(er.y), er.x);
        float ar = max((ap * cc), 1e-5);
        g_1.A = ((PI * ar) * ap);
        mat2x2 _e136 = outer2_(er, er);
        mat2x2 _e141 = outer2_(ep, ep);
        g_1.S = ((((0.5 * ar) * ar) * _e136) + (((0.5 * ap) * ap) * _e141));
        g_1.C = lc;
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
                    vec3 a_9 = (_e204 - X);
                    int _e207 = k_5;
                    vec3 _e213 = g_1.c[((_e207 + 1) & 3)];
                    vec3 b_6 = (_e213 - X);
                    float da = (dot(N_6, a_9) - (0.0001 * length(a_9)));
                    float db = (dot(N_6, b_6) - (0.0001 * length(b_6)));
                    if ((da >= 0.0)) {
                        int _e227 = nQ;
                        Q[_e227] = a_9;
                        int _e230 = nQ;
                        nQ = (_e230 + 1);
                    }
                    if (((da >= 0.0) != (db >= 0.0))) {
                        int _e237 = nQ;
                        Q[_e237] = (a_9 + ((b_6 - a_9) * (da / (da - db))));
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
            vec2 o_2 = g_1.P[0];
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
                    vec2 a_10 = (_e318 - o_2);
                    int _e321 = k_7;
                    vec2 _e325 = g_1.P[(_e321 + 1)];
                    vec2 b_7 = (_e325 - o_2);
                    float cr = ((a_10.x * b_7.y) - (b_7.x * a_10.y));
                    float _e334 = A2_;
                    A2_ = (_e334 + cr);
                    vec2 _e336 = Cn;
                    Cn = (_e336 + ((a_10 + b_7) * cr));
                    float _e340 = Ixx;
                    Ixx = (_e340 + ((((a_10.x * a_10.x) + (a_10.x * b_7.x)) + (b_7.x * b_7.x)) * cr));
                    float _e354 = Iyy;
                    Iyy = (_e354 + ((((a_10.y * a_10.y) + (a_10.y * b_7.y)) + (b_7.y * b_7.y)) * cr));
                    float _e368 = Ixy;
                    Ixy = (_e368 + (((((a_10.x * b_7.y) + ((2.0 * a_10.x) * a_10.y)) + ((2.0 * b_7.x) * b_7.y)) + (b_7.x * a_10.y)) * cr));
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
                    vec3 a_11 = Q[_e419];
                    int _e422 = k_8;
                    int _e425 = k_8;
                    int _e428 = nQ;
                    vec3 b_8 = Q[(((_e425 + 1) < _e428) ? (_e422 + 1) : 0)];
                    vec3 _e434 = F;
                    vec3 _e445 = ltcEdgeVFF((a_11 * inversesqrt(max(dot(a_11, a_11), 1e-30))), (b_8 * inversesqrt(max(dot(b_8, b_8), 1e-30))));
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
                g_1.C = (o_2 + Cl);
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
                float s1_1 = max((0.6666667 * (vm + vr)), 1e-8);
                float _e603 = g_1.A;
                float _e606 = sq((_e603 / TAU));
                float s2_ = clamp((_e606 / s1_1), 1e-8, s1_1);
                mat2x2 _e610 = outer2_(e1_, e1_);
                mat2x2 _e612 = outer2_(e2_, e2_);
                mat2x2 Sr = ((s1_1 * _e610) + (s2_ * _e612));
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
    vec3 L_6 = (dL * inversesqrt(max(dot(dL, dL), 1e-20)));
    return max(dot(N_7, (L_6 + V_5)), 0.25);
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
    vec2 P_6 = vec2(((_e45 > 0.0) ? _e41 : LATTICE_OPEN_MM), ((_e57 > 0.0) ? _e53 : LATTICE_OPEN_MM));
    mat2x2 Et = transpose(E);
    vec2 ku = roundEven((Et * vec2((P_6.x / pitch), 0.0)));
    vec2 kv = roundEven((Et * vec2(0.0, (P_6.y / pitch))));
    ivec2 iu = ivec2(ku);
    ivec2 iv = ivec2(kv);
    int det = ((iu.x * iv.y) - (iv.x * iu.y));
    if ((det == 0)) {
        Lattice _e86 = L;
        return _e86;
    }
    mat2x2 K = mat2x2(ku, kv);
    mat2x2 _e96 = inverse2_(K);
    L.G = (mat2x2(vec2(P_6.x, 0.0), vec2(0.0, P_6.y)) * _e96);
    L.Gi = (K * mat2x2(vec2((1.0 / P_6.x), 0.0), vec2(0.0, (1.0 / P_6.y))));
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
    vec2 c_13 = (p_1 - (0.5 * _e3));
    float _e9 = _group_0_binding_0_vs.uBowMm;
    float _e17 = _group_0_binding_0_vs.uCardSizeMm.x;
    float _e21 = _group_0_binding_0_vs.uCardSizeMm.x;
    float _e28 = _group_0_binding_0_vs.uBowMm;
    float _e36 = _group_0_binding_0_vs.uCardSizeMm.y;
    float _e40 = _group_0_binding_0_vs.uCardSizeMm.y;
    int _e47 = _group_0_binding_0_vs.uBowAxis;
    return ((_e47 == 1) ? vec2(0.0, (((8.0 * _e28) * c_13.y) / (_e36 * _e40))) : vec2((((8.0 * _e9) * c_13.x) / (_e17 * _e21)), 0.0));
}

void wavesSlope(ivec2 range, vec2 p_2, Footprint F_3, inout vec2 slope, inout mat2x2 sig) {
    int k_11 = 0;
    slope = vec2(0.0);
    mat2x2 _e8 = mat2Diag(0.0);
    sig = _e8;
    int n_7 = min(range.y, (32 - min(max(range.x, 0), 32)));
    bool loop_init_10 = true;
    while(true) {
        if (!loop_init_10) {
            int _e63 = k_11;
            k_11 = (_e63 + 1);
        }
        loop_init_10 = false;
        int _e19 = k_11;
        if ((_e19 < n_7)) {
        } else {
            break;
        }
        {
            int _e24 = k_11;
            vec4 w_2 = _group_0_binding_0_vs.uWave[(range.x + _e24)];
            float G = exp((-19.739208 * dot(w_2.xy, (F_3.S * w_2.xy))));
            vec2 gA = ((TAU * w_2.z) * w_2.xy);
            float ph_1 = fract((dot(w_2.xy, p_2) + w_2.w));
            vec2 _e46 = slope;
            slope = (_e46 + ((G * gA) * cos((TAU * ph_1))));
            mat2x2 _e53 = sig;
            mat2x2 _e59 = outer2_(gA, gA);
            sig = (_e53 + ((0.5 * (1.0 - (G * G))) * _e59));
        }
    }
    return;
}

mat3x3 frameFromSlope(vec3 T_1, vec3 B_1, vec3 N_8, vec2 s_5) {
    vec3 n_8 = normalize(((N_8 - (s_5.x * T_1)) - (s_5.y * B_1)));
    vec3 t_8 = normalize((T_1 - (n_8 * dot(T_1, n_8))));
    return mat3x3(t_8, cross(n_8, t_8), n_8);
}

float D_GGX(float NoH, float a_2) {
    float a2_ = (a_2 * a_2);
    float d_6 = (((NoH * NoH) * (a2_ - 1.0)) + 1.0);
    return (a2_ / (PI * max((d_6 * d_6), 1e-20)));
}

float V_SmithGGXCorrelated(float NoL, float NoV, float a_3) {
    float a2_1 = (a_3 * a_3);
    float gv = (NoL * sqrt((((NoV * NoV) * (1.0 - a2_1)) + a2_1)));
    float gL_1 = (NoV * sqrt((((NoL * NoL) * (1.0 - a2_1)) + a2_1)));
    return (0.5 / max((gv + gL_1), 1e-6));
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
            vec2 c_14 = (vec2(6.0, 8.0) + (_e12.xy * (_e24 - vec2(12.0, 16.0))));
            vec2 s_14 = (0.5 * mix(vec2(6.0), vec2(14.0), _e17.xy));
            vec2 e_12 = vec2(cos((PI * _e17.z)), sin((PI * _e17.z)));
            vec2 _e49 = wrapDelta((p_4 - c_14));
            vec2 u_6 = (vec2(dot(_e49, e_12), dot(_e49, vec2(-(e_12.y), e_12.x))) / s_14);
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
            float G_1 = exp((-19.739208 * dot(_e31, (F_5.S * _e31))));
            float _e38 = M;
            M = (_e38 + (G_1 * sin((TAU * fract((dot(_e31, p_5) + _e13.z))))));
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
    vec2 c_15 = (_e5.G * ((vec2(cell_1) + vec2(0.15)) + (0.7 * _e12.xy)));
    float r_4 = mix(0.015, 0.05, _e22.x);
    mat2x2 _e41 = mat2Diag(((0.25 * r_4) * r_4));
    mat2x2 S_5 = (F_6.S + _e41);
    float det_1 = max(determinant(S_5), 1e-20);
    vec2 d_7 = (p_6 - c_15);
    mat2x2 _e47 = inverse2_(S_5);
    float e_13 = dot(d_7, (_e47 * d_7));
    return min(((((PI * r_4) * r_4) * exp((-0.5 * e_13))) / (TAU * sqrt(det_1))), 1.0);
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
    ivec2 c0_1 = (ivec2(floor(cf)) - ivec2(1));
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
                    ivec2 cell_2 = (c0_1 + ivec2(_e98, _e99));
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
                            vec2 c_16 = (_e79.G * (vec2(cell_2) + _e114.xy));
                            vec2 dir = vec2(cos((PI * _e128.x)), sin((PI * _e128.x)));
                            vec2 nrm = vec2(-(dir.y), dir.x);
                            float hl = (mix(0.2, 1.0, _e128.y) * 2.0);
                            float ws = mix(0.002, 0.004, _e128.z);
                            vec2 d_8 = (p_8 - c_16);
                            float along = dot(d_8, dir);
                            float across = dot(d_8, nrm);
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
    float h_5 = (0.5 * x_5);
    if ((1 < m_4)) {
        float _e8 = t_2;
        t_2 = (_e8 * (h_5 / 1.0));
    }
    if ((2 < m_4)) {
        float _e14 = t_2;
        t_2 = (_e14 * (h_5 / 2.0));
    }
    if ((3 < m_4)) {
        float _e20 = t_2;
        t_2 = (_e20 * (h_5 / 3.0));
    }
    if ((4 < m_4)) {
        float _e26 = t_2;
        t_2 = (_e26 * (h_5 / 4.0));
    }
    if ((5 < m_4)) {
        float _e32 = t_2;
        t_2 = (_e32 * (h_5 / 5.0));
    }
    if ((6 < m_4)) {
        float _e38 = t_2;
        t_2 = (_e38 * (h_5 / 6.0));
    }
    if ((7 < m_4)) {
        float _e44 = t_2;
        t_2 = (_e44 * (h_5 / 7.0));
    }
    if ((8 < m_4)) {
        float _e50 = t_2;
        t_2 = (_e50 * (h_5 / 8.0));
    }
    float h2_1 = (h_5 * h_5);
    float fm = float(m_4);
    float _e60 = jm1_;
    float _e61 = t_2;
    jm1_ = (_e60 + _e61);
    float _e63 = jm;
    float _e64 = t_2;
    jm = (_e63 + ((_e64 * h_5) / (0.0 + fm)));
    float _e70 = t_2;
    t_2 = (_e70 * (-(h2_1) / (1.0 * (0.0 + fm))));
    float _e78 = jm1_;
    float _e79 = t_2;
    jm1_ = (_e78 + _e79);
    float _e81 = jm;
    float _e82 = t_2;
    jm = (_e81 + ((_e82 * h_5) / (1.0 + fm)));
    float _e88 = t_2;
    t_2 = (_e88 * (-(h2_1) / (2.0 * (1.0 + fm))));
    float _e96 = jm1_;
    float _e97 = t_2;
    jm1_ = (_e96 + _e97);
    float _e99 = jm;
    float _e100 = t_2;
    jm = (_e99 + ((_e100 * h_5) / (2.0 + fm)));
    float _e106 = t_2;
    t_2 = (_e106 * (-(h2_1) / (3.0 * (2.0 + fm))));
    float _e114 = jm1_;
    float _e115 = t_2;
    jm1_ = (_e114 + _e115);
    float _e117 = jm;
    float _e118 = t_2;
    jm = (_e117 + ((_e118 * h_5) / (3.0 + fm)));
    float _e124 = t_2;
    t_2 = (_e124 * (-(h2_1) / (4.0 * (3.0 + fm))));
    float _e132 = jm1_;
    float _e133 = t_2;
    jm1_ = (_e132 + _e133);
    float _e135 = jm;
    float _e136 = t_2;
    jm = (_e135 + ((_e136 * h_5) / (4.0 + fm)));
    float _e142 = t_2;
    t_2 = (_e142 * (-(h2_1) / (5.0 * (4.0 + fm))));
    float _e150 = jm1_;
    float _e151 = t_2;
    jm1_ = (_e150 + _e151);
    float _e153 = jm;
    float _e154 = t_2;
    jm = (_e153 + ((_e154 * h_5) / (5.0 + fm)));
    float _e160 = t_2;
    t_2 = (_e160 * (-(h2_1) / (6.0 * (5.0 + fm))));
    float _e168 = jm1_;
    float _e169 = t_2;
    jm1_ = (_e168 + _e169);
    float _e171 = jm;
    float _e172 = t_2;
    jm = (_e171 + ((_e172 * h_5) / (6.0 + fm)));
    float _e178 = t_2;
    t_2 = (_e178 * (-(h2_1) / (7.0 * (6.0 + fm))));
    float _e186 = jm1_;
    float _e187 = t_2;
    jm1_ = (_e186 + _e187);
    float _e189 = jm;
    float _e190 = t_2;
    jm = (_e189 + ((_e190 * h_5) / (7.0 + fm)));
    float _e196 = t_2;
    t_2 = (_e196 * (-(h2_1) / (8.0 * (7.0 + fm))));
    float _e204 = jm;
    float _e205 = jm1_;
    return vec2(_e204, _e205);
}

float orderEffD(int m_5, float lam_5, float hNm_1, float nc_5, float ciIn_1, float coIn_1, inout float dlnEta) {
    bool local_8 = false;
    float l_1 = max(lam_5, 1.0);
    float xr = ((((PI * nc_5) * hNm_1) * (ciIn_1 + coIn_1)) / l_1);
    float x_9 = min(xr, 5.5);
    vec2 _e19 = besselJPair(max(m_5, 1), x_9);
    if ((xr < 5.5)) {
        local_8 = (abs(_e19.x) > 0.001);
    } else {
        local_8 = false;
    }
    bool _e38 = local_8;
    dlnEta = (_e38 ? ((2.0 * (float(m_5) - ((x_9 * _e19.y) / _e19.x))) / l_1) : 0.0);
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
    vec3 t_9 = cross(e_4.n, e_4.g);
    vec3 H = (e_4.nc * (Lp_1 + Vp_1));
    vec2 q_1 = vec2(dot(H, e_4.g), dot(H, t_9));
    float sn_1 = dot(H, e_4.n);
    mat2x2 R = mat2x2(vec2(dot(T_3, e_4.g), dot(T_3, t_9)), vec2(dot(B_3, e_4.g), dot(B_3, t_9)));
    float _e60 = sq((sn_1 * e_4.sigS));
    float _e63 = sq((sn_1 * e_4.tauF));
    mat2x2 _e67 = mat2Diag(((_e60 + _e63) + e_4.iso2_));
    mat2x2 _e70 = psd2_((((R * (ScCard_2 + g_5.S)) * transpose(R)) + _e67), 1e-10);
    float det_2 = max(((_e70[0].x * _e70[1].y) - (_e70[0].y * _e70[0].y)), 1e-14);
    float e0_ = max((((((_e70[1].y * q_1.x) * q_1.x) - (((2.0 * _e70[0].y) * q_1.x) * q_1.y)) + ((_e70[0].x * q_1.y) * q_1.y)) / det_2), 0.0);
    return (((((g_5.rad * g_5.A) * Tc_1) * exp((-0.5 * e0_))) / (TAU * sqrt(det_2))) * mirRgb);
}

vec3 mirrorMeanField(GLight g_9, vec3 Lp_3, vec3 Vp_3, vec3 N_10, vec3 T_6, vec3 B_6, float nc_9, float sigQ_1, float tiltRMS_1, float Tc_5, vec3 mirRgb_2) {
    if ((g_9.A <= 0.0)) {
        return vec3(0.0);
    }
    vec3 H_1 = (nc_9 * (Lp_3 + Vp_3));
    vec2 q_2 = vec2(dot(H_1, T_6), dot(H_1, B_6));
    float _e24 = sq((dot(H_1, N_10) * tiltRMS_1));
    float s2_1 = max((((sigQ_1 * sigQ_1) + _e24) + (0.5 * (g_9.S[0].x + g_9.S[1].y))), 1e-10);
    return (((((g_9.rad * g_9.A) * Tc_5) * exp(((-0.5 * dot(q_2, q_2)) / s2_1))) / (TAU * s2_1)) * mirRgb_2);
}

float sigmaToRough(float sigDir) {
    return sqrt((max(sigDir, 0.0) * 0.70710677));
}

vec2 dfgApprox(float NoV_1, float rough) {
    vec4 c0_2 = vec4(-1.0, -0.0275, -0.572, 0.022);
    vec4 c1_1 = vec4(1.0, 0.0425, 1.04, -0.04);
    vec4 r_5 = ((rough * c0_2) + c1_1);
    float a004_ = ((min((r_5.x * r_5.x), exp2((-9.28 * clamp(NoV_1, 0.0, 1.0)))) * r_5.x) + r_5.y);
    return ((vec2(-1.04, 1.04) * a004_) + r_5.zw);
}

vec4 printUvDerivs(vec2 p_9) {
    return vec4(0.0);
}

vec3 printSrgbToLinear(vec3 c_10) {
    return mix(pow(((c_10 + vec3(0.055)) / vec3(1.055)), vec3(2.4)), (c_10 / vec3(12.92)), lessThanEqual(c_10, vec3(0.04045)));
}

float paperNoise(vec2 p_10, float cell, uint salt_1) {
    mat2x2 _e4 = mat2Diag(1.0);
    Lattice _e5 = latticeOf(_e4, cell);
    vec2 c_17 = (_e5.Gi * p_10);
    vec2 i_6 = floor(c_17);
    vec2 f_7 = (c_17 - i_6);
    vec2 u_7 = ((f_7 * f_7) * (vec2(3.0) - (2.0 * f_7)));
    ivec2 k_24 = ivec2(i_6);
    ivec2 _e18 = latticeCell(_e5, k_24);
    vec3 _e19 = rnd3_(_e18, salt_1);
    float a_12 = _e19.x;
    ivec2 _e25 = latticeCell(_e5, (k_24 + ivec2(1, 0)));
    vec3 _e26 = rnd3_(_e25, salt_1);
    float b_9 = _e26.x;
    ivec2 _e32 = latticeCell(_e5, (k_24 + ivec2(0, 1)));
    vec3 _e33 = rnd3_(_e32, salt_1);
    float e_14 = _e33.x;
    ivec2 _e39 = latticeCell(_e5, (k_24 + ivec2(1, 1)));
    vec3 _e40 = rnd3_(_e39, salt_1);
    float d_9 = _e40.x;
    return ((2.0 * mix(mix(a_12, b_9, u_7.x), mix(e_14, d_9, u_7.x), u_7.y)) - 1.0);
}

void paperSine(vec2 f_4, float A, float ph, vec2 p_12, Footprint F_10, inout vec2 s_10, inout mat2x2 S_2, inout float h_1) {
    float G_2 = exp((-19.739208 * dot(f_4, (F_10.S * f_4))));
    float arg = (TAU * fract((dot(f_4, p_12) + ph)));
    vec2 gA_1 = ((TAU * A) * f_4);
    vec2 _e22 = s_10;
    s_10 = (_e22 + ((-(G_2) * sin(arg)) * gA_1));
    mat2x2 _e28 = S_2;
    mat2x2 _e34 = outer2_(gA_1, gA_1);
    S_2 = (_e28 + ((0.5 * (1.0 - (G_2 * G_2))) * _e34));
    float _e37 = h_1;
    h_1 = (_e37 + ((G_2 * A) * cos(arg)));
    return;
}

float paperOrenNayar(vec3 n_2, vec3 L_4, vec3 V_15, float sig_1) {
    float s2_2 = (sig_1 * sig_1);
    float A_1 = (1.0 - ((0.5 * s2_2) / (s2_2 + 0.33)));
    float B_9 = ((0.45 * s2_2) / (s2_2 + 0.09));
    float cl = clamp(dot(n_2, L_4), 0.0001, 1.0);
    float cv = clamp(dot(n_2, V_15), 0.0001, 1.0);
    vec3 lt = (L_4 - (n_2 * cl));
    vec3 vt = (V_15 - (n_2 * cv));
    float cphi = (max(dot(lt, vt), 0.0) * inversesqrt(max((dot(lt, lt) * dot(vt, vt)), 1e-12)));
    float sinA = sqrt(max((1.0 - (min(cl, cv) * min(cl, cv))), 0.0));
    float cb = max(cl, cv);
    float tanB = (sqrt(max((1.0 - (cb * cb)), 0.0)) / cb);
    return (A_1 + (((B_9 * cphi) * sinA) * tanB));
}

vec2 logoCentre() {
    vec2 _e2 = _group_0_binding_0_vs.uCardSizeMm;
    vec4 _e7 = _group_0_binding_0_vs.uLogoXf;
    return ((0.5 * _e2) + _e7.xy);
}

vec2 logoLocal(vec2 p_14) {
    vec2 _e1 = logoCentre();
    vec2 _e3 = wrapDelta((p_14 - _e1));
    float _e8 = _group_0_binding_0_vs.uLogoXf.z;
    float _e14 = _group_0_binding_0_vs.uLogoXf.w;
    float _e22 = _group_0_binding_0_vs.uLogoXf.w;
    float _e28 = _group_0_binding_0_vs.uLogoXf.z;
    return vec2(((_e3.x * _e8) + (_e3.y * _e14)), ((-(_e3.x) * _e22) + (_e3.y * _e28)));
}

vec2 logoToCard(vec2 v_1) {
    float _e5 = _group_0_binding_0_vs.uLogoXf.z;
    float _e11 = _group_0_binding_0_vs.uLogoXf.w;
    float _e18 = _group_0_binding_0_vs.uLogoXf.w;
    float _e24 = _group_0_binding_0_vs.uLogoXf.z;
    return vec2(((v_1.x * _e5) - (v_1.y * _e11)), ((v_1.x * _e18) + (v_1.y * _e24)));
}

vec2 logoUvOf(vec2 q) {
    float _e3 = _group_0_binding_0_vs.uLogoW;
    vec4 _e6 = _group_0_binding_0_vs.uLogoMap;
    return ((q / (_e3 * _e6.xy)) + vec2(0.5));
}

float logoLod(Footprint F_12) {
    float _e4 = _group_0_binding_0_vs.uLogoMap.z;
    float _e7 = _group_0_binding_0_vs.uLogoW;
    float texelMm = max((_e4 * _e7), 1e-6);
    return max(log2((max((2.5066283 * F_12.sMaj), 1e-6) / texelMm)), 0.0);
}

vec2 wallShape(float t_3, int prof) {
    bool local_28 = false;
    float tc = clamp(t_3, 0.0, 1.0);
    if ((t_3 > 0.0)) {
        local_28 = (t_3 < 1.0);
    } else {
        local_28 = false;
    }
    bool ins = local_28;
    if ((prof == 1)) {
        if ((tc < BEVEL_R)) {
            return vec2((((1.25 * tc) * tc) / 0.4), (ins ? ((1.25 * tc) / BEVEL_R) : 0.0));
        }
        if ((tc > 0.8)) {
            float v_3 = (1.0 - tc);
            return vec2((1.0 - (((1.25 * v_3) * v_3) / 0.4)), (ins ? ((1.25 * v_3) / BEVEL_R) : 0.0));
        }
        return vec2((1.25 * (tc - 0.1)), (ins ? 1.25 : 0.0));
    }
    return vec2((0.5 - (0.5 * cos((PI * tc)))), (ins ? (1.5707964 * sin((PI * tc))) : 0.0));
}

vec3 reliefProfile(float d_2, float u_3) {
    float h_2 = 0.0;
    float dh = 0.0;
    float dhu = 0.0;
    float H_2 = _group_0_binding_0_vs.uRelief.x;
    float _e9 = _group_0_binding_0_vs.uRelief.y;
    float s_15 = max(_e9, 0.001);
    float hp = _group_0_binding_0_vs.uRelief.z;
    float _e19 = _group_0_binding_0_vs.uRelief.w;
    float lam_9 = max(_e19, 0.001);
    int _e25 = _group_0_binding_0_vs.uRelProfile;
    vec2 _e26 = wallShape((d_2 / s_15), _e25);
    int _e33 = _group_0_binding_0_vs.uRelProfile;
    if ((_e33 == 2)) {
        float e_15 = exp((-(max(u_3, 0.0)) / DOME_U0_));
        h_2 = (H_2 * ((DOME_WALL * _e26.x) + (0.55 * (1.0 - e_15))));
        dh = (((H_2 * DOME_WALL) * _e26.y) / s_15);
        dhu = ((u_3 > 0.0) ? (((H_2 * 0.55) * e_15) / DOME_U0_) : 0.0);
    } else {
        int _e67 = _group_0_binding_0_vs.uRelProfile;
        float sg = ((_e67 == 3) ? -1.0 : 1.0);
        h_2 = ((sg * H_2) * _e26.x);
        dh = (((sg * H_2) * _e26.y) / s_15);
    }
    if ((d_2 >= 0.0)) {
        float _e82 = h_2;
        h_2 = (_e82 + hp);
    } else {
        float b_10 = exp(((-(d_2) * d_2) / (lam_9 * lam_9)));
        float _e89 = h_2;
        h_2 = (_e89 + (hp * b_10));
        float _e92 = dh;
        dh = (_e92 + (((hp * b_10) * (-2.0 * d_2)) / (lam_9 * lam_9)));
    }
    float _e100 = h_2;
    float _e101 = dh;
    float _e102 = dhu;
    return vec3(_e100, _e101, _e102);
}

float reliefTop() {
    float _e3 = _group_0_binding_0_vs.uRelief.x;
    float _e7 = _group_0_binding_0_vs.uRelief.z;
    float _e12 = _group_0_binding_0_vs.uRelief.z;
    int _e15 = _group_0_binding_0_vs.uRelProfile;
    return ((_e15 == 3) ? _e12 : (_e3 + _e7));
}

float reliefBottom() {
    float _e3 = _group_0_binding_0_vs.uRelief.z;
    float _e7 = _group_0_binding_0_vs.uRelief.x;
    int _e11 = _group_0_binding_0_vs.uRelProfile;
    return ((_e11 == 3) ? (_e3 - _e7) : 0.0);
}

float reliefAO(float d_3, float h_3) {
    int _e4 = _group_0_binding_0_vs.uLogoOn;
    if ((_e4 == 0)) {
        return 1.0;
    }
    float _e8 = reliefTop();
    float Hr = max((_e8 - h_3), 0.0);
    float _e18 = _group_0_binding_0_vs.uRelief.y;
    int _e24 = _group_0_binding_0_vs.uRelProfile;
    float _e31 = _group_0_binding_0_vs.uRelief.y;
    float x_11 = (((_e24 == 3) ? max((d_3 - _e18), 0.0) : max(-(d_3), 0.0)) + (0.25 * _e31));
    return (1.0 - (0.4 * (1.0 - (x_11 * inversesqrt((((x_11 * x_11) + (Hr * Hr)) + 1e-10))))));
}

float foilEdgeNoise(vec2 p_20, float pxMm, inout float var) {
    float n_5 = 0.0;
    float b_11 = _group_0_binding_0_vs.uFoil.y;
    var = 0.0;
    if ((b_11 <= 0.0)) {
        return 0.0;
    }
    uint _e13 = _group_0_binding_0_vs.uSeed;
    uint seed = (_e13 * 180659u);
    float a1_1 = (0.035 * b_11);
    float a2_2 = (0.012 * b_11);
    float f1_1 = smoothstep(1.0, 2.5, (0.06 / pxMm));
    float f2_ = smoothstep(1.0, 2.5, (0.02 / pxMm));
    if ((f1_1 > 0.0)) {
        float _e34 = n_5;
        float _e39 = paperNoise(p_20, 0.06, (seed ^ 3983413248u));
        n_5 = (_e34 + ((f1_1 * a1_1) * _e39));
    }
    if ((f2_ > 0.0)) {
        float _e44 = n_5;
        float _e49 = paperNoise(p_20, 0.02, (seed ^ 3983417344u));
        n_5 = (_e44 + ((f2_ * a2_2) * _e49));
    }
    var = (0.2 * ((((1.0 - (f1_1 * f1_1)) * a1_1) * a1_1) + (((1.0 - (f2_ * f2_)) * a2_2) * a2_2)));
    float _e65 = n_5;
    return _e65;
}

Elem embossElem(vec2 p_21, Footprint F_14, mat3x3 fF, float mottle, inout float meanW) {
    vec2 gc = vec2(0.0);
    float sigTh = 0.0;
    float invD = 0.0;
    vec3 n_6 = vec3(0.0);
    Elem e_9 = Elem(vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    vec2 _e7 = _group_0_binding_0_vs.uGDir;
    gc = _e7;
    float _e11 = _group_0_binding_0_vs.uSigTheta;
    sigTh = _e11;
    float _e15 = _group_0_binding_0_vs.uInvD;
    invD = _e15;
    n_6 = fF[2];
    meanW = 0.0;
    int _e22 = _group_0_binding_0_vs.uFoilType;
    if ((_e22 == 1)) {
        vec2 _e25 = logoCentre();
        vec2 _e27 = wrapDelta((p_21 - _e25));
        float rl = length(_e27);
        gc = ((rl < 0.05) ? vec2(1.0, 0.0) : (_e27 / vec2(rl)));
        float sPx = (sqrt((0.5 * (F_14.S[0].x + F_14.S[1].y))) / max(rl, 0.5));
        float _e52 = _group_0_binding_0_vs.uSigTheta;
        float _e55 = _group_0_binding_0_vs.uSigTheta;
        sigTh = sqrt(((_e52 * _e55) + (sPx * sPx)));
    } else {
        int _e62 = _group_0_binding_0_vs.uFoilType;
        if ((_e62 == 2)) {
            float _e68 = _group_0_binding_0_vs.uFoil.w;
            float cell_3 = max(_e68, 0.01);
            mat2x2 ROT = mat2x2(vec2(0.9205, 0.3907), vec2(-0.3907, 0.9205));
            Lattice _e78 = latticeOf(ROT, cell_3);
            ivec2 c_18 = ivec2(floor((_e78.Gi * p_21)));
            ivec2 _e83 = latticeCell(_e78, c_18);
            uint _e86 = _group_0_binding_0_vs.uSeed;
            vec3 _e89 = rnd3_(_e83, (_e86 ^ 1537392640u));
            ivec2 _e90 = latticeCell(_e78, c_18);
            uint _e93 = _group_0_binding_0_vs.uSeed;
            vec3 _e96 = rnd3_(_e90, (_e93 ^ 1537396736u));
            float th = (PI * _e89.x);
            gc = vec2(cos(th), sin(th));
            float _e105 = _group_0_binding_0_vs.uInvD;
            invD = (_e105 * (1.0 + (0.06 * (_e89.y - 0.5))));
            vec2 _e115 = gauss2_(_e96.xy);
            vec2 tilt = (0.012 * _e115);
            n_6 = normalize(((fF[2] - (tilt.x * fF[0])) - (tilt.y * fF[1])));
            meanW = smoothstep(0.4, 3.0, (F_14.area / (cell_3 * cell_3)));
        }
    }
    vec3 _e136 = n_6;
    e_9.n = _e136;
    float _e138 = gc.x;
    float _e142 = gc.y;
    vec3 g3_ = ((_e138 * fF[0]) + (_e142 * fF[1]));
    vec3 _e147 = n_6;
    vec3 _e148 = n_6;
    e_9.g = normalize((g3_ - (_e147 * dot(g3_, _e148))));
    float _e154 = invD;
    e_9.invD = _e154;
    float _e158 = _group_0_binding_0_vs.uDepthNm;
    e_9.hNm = _e158;
    float _e162 = _group_0_binding_0_vs.uNc;
    e_9.nc = _e162;
    float _e166 = _group_0_binding_0_vs.uSigS;
    e_9.sigS = _e166;
    e_9.tauF = 0.0;
    float _e172 = _group_0_binding_0_vs.uFanQ;
    e_9.fanQ = _e172;
    float _e174 = sigTh;
    e_9.sigTheta = _e174;
    float _e178 = _group_0_binding_0_vs.uSigFrel;
    e_9.sigFrel = _e178;
    float _e183 = _group_0_binding_0_vs.uFoil.w;
    float _e190 = sq((0.242 / max((_e183 * 1000.0), 1.0)));
    int _e193 = _group_0_binding_0_vs.uFoilType;
    e_9.iso2_ = ((_e193 == 2) ? _e190 : 0.0);
    int _e206 = _group_0_binding_0_vs.uFoilType;
    e_9.w = ((_e206 >= 3) ? 0.0 : clamp((0.92 * mottle), 0.0, 1.0));
    e_9.fam = 0.0;
    Elem _e213 = e_9;
    return _e213;
}

void vfxVertexMain() {
    vec2 position = _p2vs_location0;
    CardOut o = CardOut(vec4(0.0), vec3(0.0), vec3(0.0), vec2(0.0));
    vec2 uv_6 = ((position * 0.5) + vec2(0.5));
    vec2 _e11 = _group_0_binding_0_vs.uCardWorldMm;
    vec3 local_35 = vec3((((uv_6 - vec2(0.5)) * _e11) * 0.001), 0.0);
    mat3x3 _e21 = _group_0_binding_0_vs.uCardRot;
    o.worldPos = (_e21 * local_35);
    mat3x3 _e26 = _group_0_binding_0_vs.uPrevCardRot;
    o.prevWorldPos = (_e26 * local_35);
    o.uv = uv_6;
    mat4x4 _e31 = _group_0_binding_0_vs.uViewProj;
    mat3x3 _e34 = _group_0_binding_0_vs.uVisRot;
    vec4 clip = (_e31 * vec4((_e34 * local_35), 1.0));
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
    int uPaperOn;
    vec4 uPaperMap;
    vec3 uPaperRgb;
    vec4 uPaperBrdf;
    vec4 uPaperPat;
    int uPaperBump;
    int uPaperCard;
    float uEmbExposure;
    vec4 uPrintK;
    int uLogoOn;
    vec4 uLogoMap;
    vec4 uLogoXf;
    float uLogoW;
    vec4 uRelief;
    int uRelProfile;
    int uFoilType;
    float uInvD;
    vec2 uGDir;
    float uDepthNm;
    float uFanQ;
    float uSigTheta;
    float uSigFrel;
    float uNc;
    float uSigS;
    vec4 uFoil;
    float uFoilBump;
    uint uSeed;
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
struct Paper {
    vec2 s;
    mat2x2 S;
    float a;
    float hn;
    float hs;
    float hl;
    float trans;
};
struct LogoS {
    float d;
    vec2 g;
    float u;
    vec2 gu;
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
const float DOME_U0_ = 0.28;
const float DOME_WALL = 0.45;
const float BEVEL_R = 0.2;
const vec4 GH4X = vec4(-2.3344142, -0.7419638, 0.7419638, 2.3344142);
const vec4 GH4W = vec4(0.045875855, 0.45412436, 0.45412436, 0.045875855);

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D uCmfConv;

uniform highp sampler2D uCmfCum;

uniform highp sampler2D uLtc1;

uniform highp sampler2D uLtc2;

uniform highp sampler2D uBumpMom;

uniform highp sampler2D uBumpCross;

uniform highp sampler2D uEnv;

uniform highp sampler2D uPrintSrc;

uniform highp sampler2D uPrintImg;

uniform highp sampler2D uPaperMom;

uniform highp sampler2D uPaperAux;

uniform highp sampler2D uLogoTex;

vec3 vWorldPos = vec3(0.0);

vec3 vPrevWorldPos = vec3(0.0);

vec2 vUv = vec2(0.0);

vec2 vHoloUv = vec2(0.0);

vec3 vN = vec3(0.0);

vec3 vT = vec3(0.0);

vec3 vB = vec3(0.0);

float vOcc = 0.0;

vec4 fragColor = vec4(0.0);

vec3 gPrint = vec3(1.0);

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
    vec3 d_4 = (d_in / vec3(((abs(d_in.x) + abs(d_in.y)) + abs(d_in.z))));
    vec2 s_12 = vec2(((d_4.x >= 0.0) ? 1.0 : -1.0), ((d_4.y >= 0.0) ? 1.0 : -1.0));
    vec2 e_10 = ((d_4.z >= 0.0) ? d_4.xy : ((vec2(1.0) - abs(d_4.yx)) * s_12));
    return ((e_10 * 0.5) + vec2(0.5));
}

vec3 octDecode(vec2 uv_1) {
    vec3 n = vec3(0.0);
    vec2 f_5 = ((uv_1 * 2.0) - vec2(1.0));
    n = vec3(f_5, ((1.0 - abs(f_5.x)) - abs(f_5.y)));
    float _e16 = n.z;
    float t_5 = max(-(_e16), 0.0);
    float _e21 = n.x;
    float _e24 = n.x;
    n.x = (_e21 + ((_e24 >= 0.0) ? -(t_5) : t_5));
    float _e30 = n.y;
    float _e33 = n.y;
    n.y = (_e30 + ((_e33 >= 0.0) ? -(t_5) : t_5));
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
    float t_6 = (1.0 / (1.0 + (0.3275911 * z)));
    float y = ((t_6 * (0.2548296 + (t_6 * (-0.28449672 + (t_6 * (1.4214138 + (t_6 * (-1.4531521 + (t_6 * 1.0614054))))))))) * exp((-(z) * z)));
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
    float h_4 = (0.5 * x_3);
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
                term = (_e13 * (h_4 / float(_e14)));
            }
        }
    }
    float _e21 = term;
    s_2 = _e21;
    float h2_ = (h_4 * h_4);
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
    float c_11 = dot(Dp, N_1);
    vec3 Dt_1 = ((Dp - (N_1 * c_11)) * nc_3);
    float k_23 = (1.0 - dot(Dt_1, Dt_1));
    if (!((k_23 <= 0.0))) {
        local = (c_11 <= 0.0);
    } else {
        local = true;
    }
    bool _e23 = local;
    return (_e23 ? vec3(0.0) : (Dt_1 + (N_1 * sqrt(k_23))));
}

mat2x2 psd2_(mat2x2 S, float eps) {
    vec2 e = vec2(0.0);
    float a_7 = S[0].x;
    float c_12 = S[1].y;
    float b_3 = (0.5 * (S[0].y + S[1].x));
    float m_9 = (0.5 * (a_7 + c_12));
    float d_5 = (0.5 * (a_7 - c_12));
    float r_2 = sqrt(((d_5 * d_5) + (b_3 * b_3)));
    float l1_ = (m_9 + r_2);
    float l2_ = (m_9 - r_2);
    if ((l2_ >= eps)) {
        return mat2x2(vec2(a_7, b_3), vec2(b_3, c_12));
    }
    if ((r_2 <= ((1e-6 * abs(m_9)) + 1e-30))) {
        mat2x2 _e36 = mat2Diag(max(m_9, eps));
        return _e36;
    }
    e = ((d_5 >= 0.0) ? vec2((d_5 + r_2), b_3) : vec2(b_3, (r_2 - d_5)));
    vec2 _e45 = e;
    vec2 _e46 = e;
    e = (_e45 / vec2(length(_e46)));
    float _e51 = e.y;
    float _e54 = e.x;
    vec2 f_6 = vec2(-(_e51), _e54);
    vec2 _e57 = e;
    vec2 _e58 = e;
    mat2x2 _e59 = outer2_(_e57, _e58);
    mat2x2 _e62 = outer2_(f_6, f_6);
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
    vec3 e_11 = max(-(c_4), vec3(0.0));
    vec3 e15_ = (e_11 * sqrt(e_11));
    float S_4 = (Y + pow(((e15_.x + e15_.y) + e15_.z), 0.6666667));
    return (vec3(Y) + ((c_4 - vec3(Y)) * (Y / S_4)));
}

float cmfRow(float sigL) {
    return (((4.0 * log2((clamp(sigL, 0.5, 512.0) / 0.5))) + 0.5) / CMF_ROWS);
}

vec3 cmfMills(vec3 x_4) {
    vec3 t_7 = (vec3(1.0) / (vec3(1.0) + (0.23164189 * max(x_4, vec3(0.0)))));
    return ((1.2533141 * t_7) * (vec3(0.2548296) + (t_7 * (vec3(-0.28449672) + (t_7 * (vec3(1.4214138) + (t_7 * (vec3(-1.4531521) + (t_7 * 1.0614054)))))))));
}

vec4 cmfAtlas(highp sampler2D t_1, vec3 c_5, float lod) {
    vec2 _e11 = upUv(vec2(c_5.x, ((c_5.z + c_5.y) / 5.0)));
    vec4 _e12 = vfxTextureLod(t_1, vec2(_e11), lod);
    return _e12;
}

vec3 cmfConv(float lam, float sigL_1, int spd) {
    vec3 c_6 = vec3(0.0);
    float s_13 = clamp(sigL_1, 0.5, 512.0);
    float le = clamp(lam, CMF_LO, CMF_HI);
    float _e15 = cmfRow(s_13);
    vec4 _e19 = cmfAtlas(uCmfConv, vec3(((le - CMF_L0_) / CMF_SPAN), _e15, float(spd)), 0.0);
    c_6 = _e19.xyz;
    if ((lam != le)) {
        float d_6 = abs((lam - le));
        vec3 A_1 = ((lam < le) ? vec3(299.0, 249.0, 159.0) : vec3(723.0, 773.0, 863.0));
        vec3 _e35 = c_6;
        c_6 = (_e35 * exp(((-(d_6) * (vec3(d_6) + (2.0 * A_1))) / vec3(((2.0 * s_13) * s_13)))));
    }
    vec3 _e49 = c_6;
    return _e49;
}

vec3 cmfCum(float lam_1, float sigL_2, int spd_1) {
    float _e9 = cmfRow(sigL_2);
    vec4 _e13 = cmfAtlas(uCmfCum, vec3(((lam_1 - CMF_L0_) / CMF_SPAN), _e9, float(spd_1)), 0.0);
    return _e13.xyz;
}

vec3 cmfCumExt(float lam_2, float sigL_3, int spd_2) {
    vec3 c_7 = vec3(0.0);
    float s_14 = clamp(sigL_3, 0.5, 512.0);
    if ((s_14 <= 24.0)) {
        vec3 _e8 = cmfCum(lam_2, s_14, spd_2);
        return _e8;
    }
    float _e9 = cmfRow(s_14);
    vec4 _e16 = cmfAtlas(uCmfConv, vec3(0.0009765625, _e9, float(spd_2)), 0.0);
    vec3 cLo = _e16.xyz;
    vec3 A_2 = (vec3(299.0, 249.0, 159.0) / vec3(s_14));
    if ((lam_2 < CMF_L0_)) {
        vec3 x2_1 = ((CMF_CENTROID - vec3(lam_2)) / vec3(s_14));
        vec3 _e32 = cmfMills(x2_1);
        return (((cLo * s_14) * _e32) * exp((-0.5 * ((x2_1 * x2_1) - (A_2 * A_2)))));
    }
    vec3 x0_ = (vec3(300.0, 250.0, 160.0) / vec3(s_14));
    vec3 _e49 = cmfCum(min(lam_2, CMF_HI), s_14, spd_2);
    vec3 _e51 = cmfMills(x0_);
    c_7 = (_e49 + (((cLo * s_14) * _e51) * exp((-0.5 * ((x0_ * x0_) - (A_2 * A_2))))));
    if ((lam_2 > CMF_HI)) {
        vec4 _e70 = cmfAtlas(uCmfConv, vec3(0.99902344, _e9, float(spd_2)), 0.0);
        vec3 cHi = _e70.xyz;
        vec3 Bq = (vec3(723.0, 773.0, 863.0) / vec3(s_14));
        vec3 x2_2 = ((vec3(lam_2) - CMF_CENTROID) / vec3(s_14));
        vec3 _e83 = c_7;
        vec3 _e85 = cmfMills(Bq);
        vec3 _e86 = cmfMills(x2_2);
        c_7 = (_e83 + ((cHi * s_14) * (_e85 - (_e86 * exp((-0.5 * ((x2_2 * x2_2) - (Bq * Bq))))))));
    }
    vec3 _e97 = c_7;
    return _e97;
}

vec3 specProject(vec4 f, int spd_3) {
    mat4x4 _e5 = _group_0_binding_0_fs.uSpecProj[spd_3];
    return (_e5 * f).xyz;
}

float etaAt(vec4 e_1, float lam_3) {
    float x_6 = clamp(((lam_3 - 430.0) / 80.0), 0.0, 3.0);
    vec4 w_1 = max(vec4(0.0), (vec4(1.0) - abs((vec4(x_6) - vec4(0.0, 1.0, 2.0, 3.0)))));
    return dot(e_1, w_1);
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
    float l = length(f_1);
    return max((((l * l) + f_1.z) / (l + 1.0)), 0.0);
}

vec3 ltcEdgeVFF(vec3 v1_, vec3 v2_) {
    float x_7 = dot(v1_, v2_);
    float y_1 = abs(x_7);
    float a_8 = (0.8543985 + ((0.4965155 + (0.0145206 * y_1)) * y_1));
    float b_5 = (3.417594 + ((4.1616726 + y_1) * y_1));
    float v_2 = (a_8 / b_5);
    float theta_sintheta = ((x_7 > 0.0) ? v_2 : ((0.5 * inversesqrt(max((1.0 - (x_7 * x_7)), 1e-7))) - v_2));
    return (cross(v1_, v2_) * theta_sintheta);
}

vec3 ltcEvaluate(vec3 N_3, vec3 V_1, vec3 P, mat3x3 mInv, vec3 rectCoords[4]) {
    vec3 T1_ = vec3(0.0);
    vec3 T2_ = vec3(0.0);
    vec3 coords[4] = vec3[4](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
    vec3 vectorFormFactor = vec3(0.0);
    vec3 v1_2 = (rectCoords[1] - rectCoords[0]);
    vec3 v2_1 = (rectCoords[3] - rectCoords[0]);
    vec3 lightNormal = cross(v1_2, v2_1);
    if ((dot(lightNormal, (P - rectCoords[0])) < 0.0)) {
        return vec3(0.0);
    }
    vec3 Vt_1 = (V_1 - (N_3 * dot(V_1, N_3)));
    T1_ = ((dot(Vt_1, Vt_1) < 1e-8) ? normalize(cross(N_3, ((abs(N_3.x) < 0.9) ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)))) : normalize(Vt_1));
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
    int s_15 = min(max(i_2, 0), 3);
    int _e14 = _group_0_binding_0_fs.uLightType[s_15];
    g_1.kind = ((i_2 == s_15) ? _e14 : 0);
    int _e22 = _group_0_binding_0_fs.uLightSpd[s_15];
    g_1.spd = min(max(_e22, 0), 4);
    float _e30 = _group_0_binding_0_fs.uLightRad[s_15];
    g_1.rad = _e30;
    vec3 _e35 = _group_0_binding_0_fs.uLightRGB[s_15];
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
        vec3 _e82 = _group_0_binding_0_fs.uLightPos[s_15];
        vec3 dP = (_e82 - X);
        float dist = max(length(dP), 1e-6);
        g_1.L = (dP / vec3(dist));
        float _e93 = _group_0_binding_0_fs.uLightRadius[s_15];
        float ap = clamp((_e93 / dist), 1e-5, 0.999);
        g_1.rAng = asin(ap);
        vec3 _e101 = g_1.L;
        vec3 _e104 = g_1.L;
        vec2 lc = vec2(dot(_e101, T), dot(_e104, B));
        vec3 _e108 = g_1.L;
        float cc = max(dot(_e108, N_6), 0.0);
        float r_3 = length(lc);
        vec2 er = ((r_3 > 1e-5) ? (lc / vec2(r_3)) : vec2(1.0, 0.0));
        vec2 ep = vec2(-(er.y), er.x);
        float ar = max((ap * cc), 1e-5);
        g_1.A = ((PI * ar) * ap);
        mat2x2 _e136 = outer2_(er, er);
        mat2x2 _e141 = outer2_(ep, ep);
        g_1.S = ((((0.5 * ar) * ar) * _e136) + (((0.5 * ap) * ap) * _e141));
        g_1.C = lc;
        if ((cc <= 0.0)) {
            g_1.A = 0.0;
        }
    } else {
        int _e150 = g_1.kind;
        if ((_e150 == 2)) {
            vec3 P0_ = _group_0_binding_0_fs.uLightPos[s_15];
            vec3 U = _group_0_binding_0_fs.uLightU[s_15];
            vec3 W = _group_0_binding_0_fs.uLightW[s_15];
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
                    vec3 a_9 = (_e204 - X);
                    int _e207 = k_5;
                    vec3 _e213 = g_1.c[((_e207 + 1) & 3)];
                    vec3 b_6 = (_e213 - X);
                    float da = (dot(N_6, a_9) - (0.0001 * length(a_9)));
                    float db = (dot(N_6, b_6) - (0.0001 * length(b_6)));
                    if ((da >= 0.0)) {
                        int _e227 = nQ;
                        Q[_e227] = a_9;
                        int _e230 = nQ;
                        nQ = (_e230 + 1);
                    }
                    if (((da >= 0.0) != (db >= 0.0))) {
                        int _e237 = nQ;
                        Q[_e237] = (a_9 + ((b_6 - a_9) * (da / (da - db))));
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
            vec2 o_2 = g_1.P[0];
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
                    vec2 a_10 = (_e318 - o_2);
                    int _e321 = k_7;
                    vec2 _e325 = g_1.P[(_e321 + 1)];
                    vec2 b_7 = (_e325 - o_2);
                    float cr = ((a_10.x * b_7.y) - (b_7.x * a_10.y));
                    float _e334 = A2_;
                    A2_ = (_e334 + cr);
                    vec2 _e336 = Cn;
                    Cn = (_e336 + ((a_10 + b_7) * cr));
                    float _e340 = Ixx;
                    Ixx = (_e340 + ((((a_10.x * a_10.x) + (a_10.x * b_7.x)) + (b_7.x * b_7.x)) * cr));
                    float _e354 = Iyy;
                    Iyy = (_e354 + ((((a_10.y * a_10.y) + (a_10.y * b_7.y)) + (b_7.y * b_7.y)) * cr));
                    float _e368 = Ixy;
                    Ixy = (_e368 + (((((a_10.x * b_7.y) + ((2.0 * a_10.x) * a_10.y)) + ((2.0 * b_7.x) * b_7.y)) + (b_7.x * a_10.y)) * cr));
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
                    vec3 a_11 = Q[_e419];
                    int _e422 = k_8;
                    int _e425 = k_8;
                    int _e428 = nQ;
                    vec3 b_8 = Q[(((_e425 + 1) < _e428) ? (_e422 + 1) : 0)];
                    vec3 _e434 = F;
                    vec3 _e445 = ltcEdgeVFF((a_11 * inversesqrt(max(dot(a_11, a_11), 1e-30))), (b_8 * inversesqrt(max(dot(b_8, b_8), 1e-30))));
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
                g_1.C = (o_2 + Cl);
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
                float s1_1 = max((0.6666667 * (vm + vr)), 1e-8);
                float _e603 = g_1.A;
                float _e606 = sq((_e603 / TAU));
                float s2_ = clamp((_e606 / s1_1), 1e-8, s1_1);
                mat2x2 _e610 = outer2_(e1_, e1_);
                mat2x2 _e612 = outer2_(e2_, e2_);
                mat2x2 Sr = ((s1_1 * _e610) + (s2_ * _e612));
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
    vec3 L_6 = (dL * inversesqrt(max(dot(dL, dL), 1e-20)));
    return max(dot(N_7, (L_6 + V_5)), 0.25);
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
    vec2 P_6 = vec2(((_e45 > 0.0) ? _e41 : LATTICE_OPEN_MM), ((_e57 > 0.0) ? _e53 : LATTICE_OPEN_MM));
    mat2x2 Et = transpose(E);
    vec2 ku = roundEven((Et * vec2((P_6.x / pitch), 0.0)));
    vec2 kv = roundEven((Et * vec2(0.0, (P_6.y / pitch))));
    ivec2 iu = ivec2(ku);
    ivec2 iv = ivec2(kv);
    int det = ((iu.x * iv.y) - (iv.x * iu.y));
    if ((det == 0)) {
        Lattice _e86 = L;
        return _e86;
    }
    mat2x2 K = mat2x2(ku, kv);
    mat2x2 _e96 = inverse2_(K);
    L.G = (mat2x2(vec2(P_6.x, 0.0), vec2(0.0, P_6.y)) * _e96);
    L.Gi = (K * mat2x2(vec2((1.0 / P_6.x), 0.0), vec2(0.0, (1.0 / P_6.y))));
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
    vec2 dx_2 = dFdx(p);
    vec2 _e2 = vfxDFdy(p);
    vec2 dy_2 = -(_e2);
    mat2x2 _e5 = outer2_(dx_2, dx_2);
    mat2x2 _e6 = outer2_(dy_2, dy_2);
    mat2x2 S_5 = (0.15915494 * (_e5 + _e6));
    F_1.area = abs(((dx_2.x * dy_2.y) - (dx_2.y * dy_2.x)));
    float a_12 = S_5[0].x;
    float b_9 = S_5[0].y;
    float c_13 = S_5[1].y;
    float m_11 = (0.5 * (a_12 + c_13));
    float r_4 = sqrt(max(((m_11 * m_11) - ((a_12 * c_13) - (b_9 * b_9))), 0.0));
    float l1_1 = (m_11 + r_4);
    float l2_1 = max((m_11 - r_4), (l1_1 / 256.0));
    F_1.eMaj = ((abs(b_9) > 1e-20) ? normalize(vec2((l1_1 - c_13), b_9)) : ((a_12 >= c_13) ? vec2(1.0, 0.0) : vec2(0.0, 1.0)));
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
    vec2 c_14 = (p_1 - (0.5 * _e3));
    float _e9 = _group_0_binding_0_fs.uBowMm;
    float _e17 = _group_0_binding_0_fs.uCardSizeMm.x;
    float _e21 = _group_0_binding_0_fs.uCardSizeMm.x;
    float _e28 = _group_0_binding_0_fs.uBowMm;
    float _e36 = _group_0_binding_0_fs.uCardSizeMm.y;
    float _e40 = _group_0_binding_0_fs.uCardSizeMm.y;
    int _e47 = _group_0_binding_0_fs.uBowAxis;
    return ((_e47 == 1) ? vec2(0.0, (((8.0 * _e28) * c_14.y) / (_e36 * _e40))) : vec2((((8.0 * _e9) * c_14.x) / (_e17 * _e21)), 0.0));
}

void wavesSlope(ivec2 range, vec2 p_2, Footprint F_3, inout vec2 slope, inout mat2x2 sig) {
    int k_11 = 0;
    slope = vec2(0.0);
    mat2x2 _e8 = mat2Diag(0.0);
    sig = _e8;
    int n_7 = min(range.y, (32 - min(max(range.x, 0), 32)));
    bool loop_init_10 = true;
    while(true) {
        if (!loop_init_10) {
            int _e63 = k_11;
            k_11 = (_e63 + 1);
        }
        loop_init_10 = false;
        int _e19 = k_11;
        if ((_e19 < n_7)) {
        } else {
            break;
        }
        {
            int _e24 = k_11;
            vec4 w_2 = _group_0_binding_0_fs.uWave[(range.x + _e24)];
            float G = exp((-19.739208 * dot(w_2.xy, (F_3.S * w_2.xy))));
            vec2 gA = ((TAU * w_2.z) * w_2.xy);
            float ph_1 = fract((dot(w_2.xy, p_2) + w_2.w));
            vec2 _e46 = slope;
            slope = (_e46 + ((G * gA) * cos((TAU * ph_1))));
            mat2x2 _e53 = sig;
            mat2x2 _e59 = outer2_(gA, gA);
            sig = (_e53 + ((0.5 * (1.0 - (G * G))) * _e59));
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
    vec2 uv_6 = (p_3 * _e15);
    vec2 _e24 = _group_0_binding_0_fs.uBumpScale;
    vec2 gMaj = (((2.5066283 * F_4.sMaj) * F_4.eMaj) * _e24);
    vec2 _e38 = _group_0_binding_0_fs.uBumpScale;
    vec2 gMin = (((2.5066283 * F_4.sMin) * vec2(-(F_4.eMaj.y), F_4.eMaj.x)) * _e38);
    vec2 _e42 = upUv(uv_6);
    vec2 _e43 = upGrad(gMaj);
    vec2 _e44 = upGrad(gMin);
    vec4 m_12 = vfxTextureGrad(uBumpMom, vec2(_e42), _e43, _e44);
    vec2 _e48 = upUv(uv_6);
    vec2 _e49 = upGrad(gMaj);
    vec2 _e50 = upGrad(gMin);
    vec4 _e51 = vfxTextureGrad(uBumpCross, vec2(_e48), _e49, _e50);
    float mxy = _e51.x;
    float vxx = max((m_12.z - (m_12.x * m_12.x)), 0.0);
    float vyy = max((m_12.w - (m_12.y * m_12.y)), 0.0);
    float c_15 = sqrt((vxx * vyy));
    float vxy = clamp((mxy - (m_12.x * m_12.y)), -(c_15), c_15);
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
    vec3 n_8 = normalize(((N_8 - (s_5.x * T_1)) - (s_5.y * B_1)));
    vec3 t_8 = normalize((T_1 - (n_8 * dot(T_1, n_8))));
    return mat3x3(t_8, cross(n_8, t_8), n_8);
}

float D_GGX(float NoH, float a_2) {
    float a2_ = (a_2 * a_2);
    float d_7 = (((NoH * NoH) * (a2_ - 1.0)) + 1.0);
    return (a2_ / (PI * max((d_7 * d_7), 1e-20)));
}

float V_SmithGGXCorrelated(float NoL, float NoV, float a_3) {
    float a2_1 = (a_3 * a_3);
    float gv = (NoL * sqrt((((NoV * NoV) * (1.0 - a2_1)) + a2_1)));
    float gL_1 = (NoV * sqrt((((NoL * NoL) * (1.0 - a2_1)) + a2_1)));
    return (0.5 / max((gv + gL_1), 1e-6));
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
            vec2 c_16 = (vec2(6.0, 8.0) + (_e12.xy * (_e24 - vec2(12.0, 16.0))));
            vec2 s_16 = (0.5 * mix(vec2(6.0), vec2(14.0), _e17.xy));
            vec2 e_12 = vec2(cos((PI * _e17.z)), sin((PI * _e17.z)));
            vec2 _e49 = wrapDelta((p_4 - c_16));
            vec2 u_6 = (vec2(dot(_e49, e_12), dot(_e49, vec2(-(e_12.y), e_12.x))) / s_16);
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
            float G_1 = exp((-19.739208 * dot(_e31, (F_5.S * _e31))));
            float _e38 = M;
            M = (_e38 + (G_1 * sin((TAU * fract((dot(_e31, p_5) + _e13.z))))));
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
    vec2 c_17 = (_e5.G * ((vec2(cell_1) + vec2(0.15)) + (0.7 * _e12.xy)));
    float r_5 = mix(0.015, 0.05, _e22.x);
    mat2x2 _e41 = mat2Diag(((0.25 * r_5) * r_5));
    mat2x2 S_6 = (F_6.S + _e41);
    float det_1 = max(determinant(S_6), 1e-20);
    vec2 d_8 = (p_6 - c_17);
    mat2x2 _e47 = inverse2_(S_6);
    float e_13 = dot(d_8, (_e47 * d_8));
    return min(((((PI * r_5) * r_5) * exp((-0.5 * e_13))) / (TAU * sqrt(det_1))), 1.0);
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
    ivec2 c0_1 = (ivec2(floor(cf)) - ivec2(1));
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
                    ivec2 cell_2 = (c0_1 + ivec2(_e98, _e99));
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
                            vec2 c_18 = (_e79.G * (vec2(cell_2) + _e114.xy));
                            vec2 dir = vec2(cos((PI * _e128.x)), sin((PI * _e128.x)));
                            vec2 nrm = vec2(-(dir.y), dir.x);
                            float hl = (mix(0.2, 1.0, _e128.y) * 2.0);
                            float ws = mix(0.002, 0.004, _e128.z);
                            vec2 d_9 = (p_8 - c_18);
                            float along = dot(d_9, dir);
                            float across = dot(d_9, nrm);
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
    float h_5 = (0.5 * x_5);
    if ((1 < m_4)) {
        float _e8 = t_2;
        t_2 = (_e8 * (h_5 / 1.0));
    }
    if ((2 < m_4)) {
        float _e14 = t_2;
        t_2 = (_e14 * (h_5 / 2.0));
    }
    if ((3 < m_4)) {
        float _e20 = t_2;
        t_2 = (_e20 * (h_5 / 3.0));
    }
    if ((4 < m_4)) {
        float _e26 = t_2;
        t_2 = (_e26 * (h_5 / 4.0));
    }
    if ((5 < m_4)) {
        float _e32 = t_2;
        t_2 = (_e32 * (h_5 / 5.0));
    }
    if ((6 < m_4)) {
        float _e38 = t_2;
        t_2 = (_e38 * (h_5 / 6.0));
    }
    if ((7 < m_4)) {
        float _e44 = t_2;
        t_2 = (_e44 * (h_5 / 7.0));
    }
    if ((8 < m_4)) {
        float _e50 = t_2;
        t_2 = (_e50 * (h_5 / 8.0));
    }
    float h2_1 = (h_5 * h_5);
    float fm = float(m_4);
    float _e60 = jm1_;
    float _e61 = t_2;
    jm1_ = (_e60 + _e61);
    float _e63 = jm;
    float _e64 = t_2;
    jm = (_e63 + ((_e64 * h_5) / (0.0 + fm)));
    float _e70 = t_2;
    t_2 = (_e70 * (-(h2_1) / (1.0 * (0.0 + fm))));
    float _e78 = jm1_;
    float _e79 = t_2;
    jm1_ = (_e78 + _e79);
    float _e81 = jm;
    float _e82 = t_2;
    jm = (_e81 + ((_e82 * h_5) / (1.0 + fm)));
    float _e88 = t_2;
    t_2 = (_e88 * (-(h2_1) / (2.0 * (1.0 + fm))));
    float _e96 = jm1_;
    float _e97 = t_2;
    jm1_ = (_e96 + _e97);
    float _e99 = jm;
    float _e100 = t_2;
    jm = (_e99 + ((_e100 * h_5) / (2.0 + fm)));
    float _e106 = t_2;
    t_2 = (_e106 * (-(h2_1) / (3.0 * (2.0 + fm))));
    float _e114 = jm1_;
    float _e115 = t_2;
    jm1_ = (_e114 + _e115);
    float _e117 = jm;
    float _e118 = t_2;
    jm = (_e117 + ((_e118 * h_5) / (3.0 + fm)));
    float _e124 = t_2;
    t_2 = (_e124 * (-(h2_1) / (4.0 * (3.0 + fm))));
    float _e132 = jm1_;
    float _e133 = t_2;
    jm1_ = (_e132 + _e133);
    float _e135 = jm;
    float _e136 = t_2;
    jm = (_e135 + ((_e136 * h_5) / (4.0 + fm)));
    float _e142 = t_2;
    t_2 = (_e142 * (-(h2_1) / (5.0 * (4.0 + fm))));
    float _e150 = jm1_;
    float _e151 = t_2;
    jm1_ = (_e150 + _e151);
    float _e153 = jm;
    float _e154 = t_2;
    jm = (_e153 + ((_e154 * h_5) / (5.0 + fm)));
    float _e160 = t_2;
    t_2 = (_e160 * (-(h2_1) / (6.0 * (5.0 + fm))));
    float _e168 = jm1_;
    float _e169 = t_2;
    jm1_ = (_e168 + _e169);
    float _e171 = jm;
    float _e172 = t_2;
    jm = (_e171 + ((_e172 * h_5) / (6.0 + fm)));
    float _e178 = t_2;
    t_2 = (_e178 * (-(h2_1) / (7.0 * (6.0 + fm))));
    float _e186 = jm1_;
    float _e187 = t_2;
    jm1_ = (_e186 + _e187);
    float _e189 = jm;
    float _e190 = t_2;
    jm = (_e189 + ((_e190 * h_5) / (7.0 + fm)));
    float _e196 = t_2;
    t_2 = (_e196 * (-(h2_1) / (8.0 * (7.0 + fm))));
    float _e204 = jm;
    float _e205 = jm1_;
    return vec2(_e204, _e205);
}

float orderEffD(int m_5, float lam_5, float hNm_1, float nc_5, float ciIn_1, float coIn_1, inout float dlnEta) {
    bool local_8 = false;
    float l_1 = max(lam_5, 1.0);
    float xr = ((((PI * nc_5) * hNm_1) * (ciIn_1 + coIn_1)) / l_1);
    float x_9 = min(xr, 5.5);
    vec2 _e19 = besselJPair(max(m_5, 1), x_9);
    if ((xr < 5.5)) {
        local_8 = (abs(_e19.x) > 0.001);
    } else {
        local_8 = false;
    }
    bool _e38 = local_8;
    dlnEta = (_e38 ? ((2.0 * (float(m_5) - ((x_9 * _e19.y) / _e19.x))) / l_1) : 0.0);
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
    float a_13 = (_e12 + (_e13 / max(_e11, 1e-6)));
    float sh = clamp(((a_13 * sigL_4) * sigL_4), (-0.5 * sigL_4), (0.5 * sigL_4));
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
    vec3 t_9 = cross(e_3.n, e_3.g);
    vec3 H_1 = (e_3.nc * (Lp + Vp));
    float qg = dot(H_1, e_3.g);
    float qt = dot(H_1, t_9);
    float sn_1 = dot(H_1, e_3.n);
    mat2x2 R = mat2x2(vec2(dot(T_2, e_3.g), dot(T_2, t_9)), vec2(dot(B_2, e_3.g), dot(B_2, t_9)));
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
    float d_10 = (1.0 / max(e_3.invD, 1e-6));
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
            float lam_9 = ((d_10 * abs(qgc)) / float(_e128));
            int _e132 = m_7;
            float sigL_5 = clamp(((d_10 * sgc) / float(_e132)), 0.5, 512.0);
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
            acc_1 = (_e162 + ((n1_ * (d_10 / float(_e163))) * _e171));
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
    vec3 t_10 = cross(e_4.n, e_4.g);
    vec3 H_2 = (e_4.nc * (Lp_1 + Vp_1));
    vec2 q_1 = vec2(dot(H_2, e_4.g), dot(H_2, t_10));
    float sn_2 = dot(H_2, e_4.n);
    mat2x2 R_1 = mat2x2(vec2(dot(T_3, e_4.g), dot(T_3, t_10)), vec2(dot(B_3, e_4.g), dot(B_3, t_10)));
    float _e60 = sq((sn_2 * e_4.sigS));
    float _e63 = sq((sn_2 * e_4.tauF));
    mat2x2 _e67 = mat2Diag(((_e60 + _e63) + e_4.iso2_));
    mat2x2 _e70 = psd2_((((R_1 * (ScCard_2 + g_5.S)) * transpose(R_1)) + _e67), 1e-10);
    float det_2 = max(((_e70[0].x * _e70[1].y) - (_e70[0].y * _e70[0].y)), 1e-14);
    float e0_ = max((((((_e70[1].y * q_1.x) * q_1.x) - (((2.0 * _e70[0].y) * q_1.x) * q_1.y)) + ((_e70[0].x * q_1.y) * q_1.y)) / det_2), 0.0);
    return (((((g_5.rad * g_5.A) * Tc_1) * exp((-0.5 * e0_))) / (TAU * sqrt(det_2))) * mirRgb);
}

vec3 elemMirrorRect(GLight g_6, vec3 X_3, vec3 V_10, Elem e_5, mat2x2 ScCard_3, vec3 Tf, vec3 Bf, vec3 Nf, float kTilt, float Tc_2, vec3 mirRgb_1) {
    if ((g_6.A <= 0.0)) {
        return vec3(0.0);
    }
    vec2 s_17 = (-(vec2(dot(e_5.n, Tf), dot(e_5.n, Bf))) / vec2(max(dot(e_5.n, Nf), 0.001)));
    vec3 nEq = normalize((Nf - (kTilt * ((s_17.x * Tf) + (s_17.y * Bf)))));
    float co_2 = max(dot(nEq, V_10), 0.001);
    float _e40 = cosInside(co_2, e_5.nc);
    float sp = ((e_5.nc * 2.0) * _e40);
    float _e47 = sq((sp * e_5.sigS));
    float _e50 = sq((sp * e_5.tauF));
    float sq2_ = (((_e47 + _e50) + e_5.iso2_) + (0.5 * (ScCard_3[0].x + ScCard_3[1].y)));
    float a0_1 = clamp(((0.70710677 * sqrt(sq2_)) / co_2), 0.002, 1.0);
    float _e74 = ltcGGX(nEq, V_10, X_3, a0_1, 1.0, g_6.c);
    return (((g_6.rad * Tc_2) * mirRgb_1) * _e74);
}

vec3 elemOrdersRect(GLight g_7, vec3 V_11, Elem e_6, mat2x2 ScCard_4, vec3 T_4, vec3 B_4, float Tc_3, vec4 eta_2) {
    bool local_16 = false;
    bool local_17 = false;
    bool local_18 = false;
    vec2 P_3[5] = vec2[5](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0));
    vec2 lo2_ = vec2(1000000000.0);
    vec2 hi2_ = vec2(-1000000000.0);
    float area2_ = 0.0;
    int k_16 = 0;
    int k_17 = 0;
    int k_18 = 0;
    vec3 acc_2 = vec3(0.0);
    int m_8 = 1;
    int s_6 = 0;
    bool local_19 = false;
    vec3 sum = vec3(0.0);
    int j_1 = 0;
    float co_3 = dot(e_6.n, V_11);
    if (!((co_3 <= 0.0))) {
        local_16 = (e_6.w <= 0.0);
    } else {
        local_16 = true;
    }
    bool _e19 = local_16;
    if (!(_e19)) {
        local_17 = (g_7.nP < 3);
    } else {
        local_17 = true;
    }
    bool _e27 = local_17;
    if (!(_e27)) {
        local_18 = (g_7.A <= 0.0);
    } else {
        local_18 = true;
    }
    bool _e35 = local_18;
    if (_e35) {
        return vec3(0.0);
    }
    vec3 t_11 = cross(e_6.n, e_6.g);
    mat2x2 R_2 = mat2x2(vec2(dot(T_4, e_6.g), dot(T_4, t_11)), vec2(dot(B_4, e_6.g), dot(B_4, t_11)));
    vec2 v_3 = vec2(dot(V_11, e_6.g), dot(V_11, t_11));
    vec2 cen = (R_2 * g_7.C);
    bool loop_init_18 = true;
    while(true) {
        if (!loop_init_18) {
            int _e75 = k_16;
            k_16 = (_e75 + 1);
        }
        loop_init_18 = false;
        int _e67 = k_16;
        if ((_e67 < 5)) {
        } else {
            break;
        }
        {
            int _e70 = k_16;
            P_3[_e70] = vec2(0.0);
        }
    }
    bool loop_init_19 = true;
    while(true) {
        if (!loop_init_19) {
            int _e102 = k_17;
            k_17 = (_e102 + 1);
        }
        loop_init_19 = false;
        int _e79 = k_17;
        if ((_e79 < 5)) {
        } else {
            break;
        }
        {
            int _e82 = k_17;
            if ((_e82 >= g_7.nP)) {
                break;
            }
            int _e85 = k_17;
            int _e88 = k_17;
            P_3[_e85] = (R_2 * g_7.P[_e88]);
            vec2 _e91 = lo2_;
            int _e92 = k_17;
            vec2 _e94 = P_3[_e92];
            lo2_ = min(_e91, _e94);
            vec2 _e96 = hi2_;
            int _e97 = k_17;
            vec2 _e99 = P_3[_e97];
            hi2_ = max(_e96, _e99);
        }
    }
    bool loop_init_20 = true;
    while(true) {
        if (!loop_init_20) {
            int _e137 = k_18;
            k_18 = (_e137 + 1);
        }
        loop_init_20 = false;
        int _e106 = k_18;
        if ((_e106 < 5)) {
        } else {
            break;
        }
        {
            int _e109 = k_18;
            if ((_e109 >= g_7.nP)) {
                break;
            }
            int _e112 = k_18;
            vec2 a_14 = P_3[_e112];
            int _e115 = k_18;
            int _e118 = k_18;
            vec2 b_10 = P_3[(((_e118 + 1) < g_7.nP) ? (_e115 + 1) : 0)];
            float _e127 = area2_;
            area2_ = (_e127 + ((a_14.x * b_10.y) - (b_10.x * a_14.y)));
        }
    }
    float _e139 = area2_;
    float orient = ((_e139 >= 0.0) ? 1.0 : -1.0);
    float _e145 = area2_;
    float wChord_1 = smoothstep(0.25, 0.6, ((0.5 * abs(_e145)) / g_7.A));
    if ((wChord_1 > 0.0)) {
        float _e165 = cosInside(max(dot(e_6.n, g_7.L), 0.001), e_6.nc);
        float _e167 = cosInside(co_3, e_6.nc);
        mat2x2 Sx_1 = ((R_2 * ScCard_4) * transpose(R_2));
        float rho_1 = length((v_3 + cen));
        float _e178 = sq(((e_6.nc * (_e165 + _e167)) * e_6.sigS));
        float iso2_1 = (_e178 + e_6.iso2_);
        float _e186 = sq((rho_1 * e_6.sigFrel));
        float sg = sqrt(max(((Sx_1[0].x + iso2_1) + _e186), 0.0));
        float _e196 = sq((rho_1 * e_6.sigTheta));
        float st0_ = ((Sx_1[1].y + iso2_1) + _e196);
        float t0_ = -(v_3.y);
        float d_11 = (1.0 / max(e_6.invD, 1e-6));
        bool loop_init_21 = true;
        while(true) {
            if (!loop_init_21) {
                int _e383 = m_8;
                m_8 = (_e383 + 1);
            }
            loop_init_21 = false;
            int _e207 = m_8;
            int _e210 = _group_0_binding_0_fs.uMaxOrder;
            if ((_e207 <= _e210)) {
            } else {
                break;
            }
            {
                int _e212 = m_8;
                float _e215 = sq(e_6.fanQ);
                float st = sqrt(max((st0_ + (float(_e212) * _e215)), 1e-8));
                int _e222 = m_8;
                float sigL_6 = clamp(((d_11 * sg) / float(_e222)), 0.5, 512.0);
                s_6 = -1;
                bool loop_init_22 = true;
                while(true) {
                    if (!loop_init_22) {
                        int _e379 = s_6;
                        s_6 = (_e379 + 2);
                    }
                    loop_init_22 = false;
                    int _e230 = s_6;
                    if ((_e230 <= 1)) {
                    } else {
                        break;
                    }
                    {
                        int _e233 = s_6;
                        int _e234 = m_8;
                        float k_24 = (float((_e233 * _e234)) * e_6.invD);
                        float _e240 = lo2_.x;
                        float la = ((_e240 + v_3.x) / k_24);
                        float _e245 = hi2_.x;
                        float lb = ((_e245 + v_3.x) / k_24);
                        if (!((max(la, lb) < CMF_L0_))) {
                            local_19 = (min(la, lb) > 1324.0);
                        } else {
                            local_19 = true;
                        }
                        bool _e259 = local_19;
                        if (_e259) {
                            continue;
                        }
                        float lc_1 = clamp(((cen.x + v_3.x) / k_24), 380.0, 780.0);
                        sum = vec3(0.0);
                        j_1 = 0;
                        bool loop_init_23 = true;
                        while(true) {
                            if (!loop_init_23) {
                                int _e367 = j_1;
                                j_1 = (_e367 + 1);
                            }
                            loop_init_23 = false;
                            int _e272 = j_1;
                            if ((_e272 < 5)) {
                            } else {
                                break;
                            }
                            {
                                int _e275 = j_1;
                                if ((_e275 >= g_7.nP)) {
                                    break;
                                }
                                int _e278 = j_1;
                                vec2 a_15 = P_3[_e278];
                                int _e281 = j_1;
                                int _e284 = j_1;
                                vec2 b_11 = P_3[(((_e284 + 1) < g_7.nP) ? (_e281 + 1) : 0)];
                                float dt = (b_11.y - a_15.y);
                                if ((abs(dt) < 1e-7)) {
                                    continue;
                                }
                                float ua = ((min(a_15.y, b_11.y) - t0_) / st);
                                float ub = ((max(a_15.y, b_11.y) - t0_) / st);
                                float _e309 = gaussCdf(ub);
                                float _e310 = gaussCdf(ua);
                                float Pe = (_e309 - _e310);
                                if ((Pe < 1e-6)) {
                                    continue;
                                }
                                float _e314 = gaussPdf(ua);
                                float _e315 = gaussPdf(ub);
                                float mu = ((st * (_e314 - _e315)) / Pe);
                                float _e328 = sq(((_e314 - _e315) / Pe));
                                float var_1 = ((st * st) * max(((1.0 + (((ua * _e314) - (ub * _e315)) / Pe)) - _e328), 0.0));
                                float dgdt = ((b_11.x - a_15.x) / dt);
                                float lam_10 = (((a_15.x + (((t0_ + mu) - a_15.y) * dgdt)) + v_3.x) / k_24);
                                float _e348 = sq((dgdt / k_24));
                                float sc = clamp(sqrt(((sigL_6 * sigL_6) + (_e348 * var_1))), 0.5, 512.0);
                                vec3 _e355 = sum;
                                int _e358 = s_6;
                                vec3 _e363 = cmfCumExt(lam_10, sc, g_7.spd);
                                sum = (_e355 + ((((orient * sign(dt)) * float(_e358)) * Pe) * _e363));
                            }
                        }
                        vec3 _e369 = acc_2;
                        int _e370 = m_8;
                        float _e373 = orderEff(_e370, lc_1, e_6.hNm, e_6.nc, _e165, _e167);
                        float _e374 = etaAt(eta_2, lc_1);
                        vec3 _e376 = sum;
                        acc_2 = (_e369 + ((_e373 * _e374) * _e376));
                    }
                }
            }
        }
        vec3 _e385 = acc_2;
        acc_2 = (_e385 * ((g_7.rad * Tc_3) * e_6.w));
    }
    if ((wChord_1 < 1.0)) {
        vec3 _e396 = refractIn(g_7.L, e_6.n, e_6.nc);
        vec3 _e399 = refractIn(V_11, e_6.n, e_6.nc);
        vec3 _e400 = elemOrders(g_7, _e396, _e399, e_6, ScCard_4, T_4, B_4, Tc_3, eta_2);
        vec3 _e401 = acc_2;
        acc_2 = mix(_e400, _e401, wChord_1);
    }
    vec3 _e403 = acc_2;
    return _e403;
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
    vec2 q_2 = vec2(dot(H_3, T_5), dot(H_3, B_5));
    float sT = (dot(H_3, N_9) * tiltRMS);
    float rho_2 = max(sqrt((dot(q_2, q_2) + ((2.0 * sT) * sT))), 0.0001);
    float _e64 = sq((rho_2 * sigFrel));
    float sr = sqrt(((((sigQ * sigQ) + (sT * sT)) + (0.5 * (g_8.S[0].x + g_8.S[1].y))) + _e64));
    float d_12 = (1.0 / max(invDm, 1e-6));
    bool loop_init_24 = true;
    while(true) {
        if (!loop_init_24) {
            int _e120 = k_19;
            k_19 = (_e120 + 1);
        }
        loop_init_24 = false;
        int _e76 = k_19;
        int _e79 = _group_0_binding_0_fs.uMaxOrder;
        if ((_e76 <= _e79)) {
        } else {
            break;
        }
        {
            int _e82 = k_19;
            float lam_11 = ((d_12 * rho_2) / float(_e82));
            int _e86 = k_19;
            float sigL_7 = clamp(((d_12 * sr) / float(_e86)), 0.5, 512.0);
            if (!(((lam_11 + (3.0 * sigL_7)) < 360.0))) {
                local_22 = ((lam_11 - (3.0 * sigL_7)) > 830.0);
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
            vec3 _e116 = lobeColour(_e114, lam_11, sigL_7, hNm_4, nc_8, ciIn_6, coIn_6, eta_3, g_8.spd);
            acc_3 = (_e107 + ((d_12 / ((PI * float(_e109)) * rho_2)) * _e116));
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
    vec2 q_3 = vec2(dot(H_4, T_6), dot(H_4, B_6));
    float _e24 = sq((dot(H_4, N_10) * tiltRMS_1));
    float s2_1 = max((((sigQ_1 * sigQ_1) + _e24) + (0.5 * (g_9.S[0].x + g_9.S[1].y))), 1e-10);
    return (((((g_9.rad * g_9.A) * Tc_5) * exp(((-0.5 * dot(q_3, q_3)) / s2_1))) / (TAU * s2_1)) * mirRgb_2);
}

vec3 envOctLod(vec3 d_1, float lod_1) {
    vec2 _e3 = octEncode(d_1);
    vec2 uv_7 = clamp(_e3, vec2(0.00390625), vec2(0.99609375));
    float l_2 = clamp(lod_1, 0.0, (7.0 - 1.0));
    float l0_ = floor(l_2);
    float l1_2 = min((l0_ + 1.0), (7.0 - 1.0));
    vec2 _e26 = upUv(vec2(uv_7.x, ((l0_ + uv_7.y) / 7.0)));
    vec4 _e28 = vfxTextureLod(uEnv, vec2(_e26), 0.0);
    vec3 a_16 = _e28.xyz;
    vec2 _e37 = upUv(vec2(uv_7.x, ((l1_2 + uv_7.y) / 7.0)));
    vec4 _e39 = vfxTextureLod(uEnv, vec2(_e37), 0.0);
    vec3 b_12 = _e39.xyz;
    return mix(a_16, b_12, (l_2 - l0_));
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
    vec4 c0_2 = vec4(-1.0, -0.0275, -0.572, 0.022);
    vec4 c1_1 = vec4(1.0, 0.0425, 1.04, -0.04);
    vec4 r_6 = ((rough * c0_2) + c1_1);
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
    float co_4 = dot(Nf_1, V_13);
    float coIn_7 = dot(e_7.n, Vp_4);
    if (!((co_4 <= 0.0))) {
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
    float sig_2 = sqrt((((_e36 + _e39) + e_7.iso2_) + (0.5 * (ScCard_5[0].x + ScCard_5[1].y))));
    float sDir = (sig_2 / max(co_4, 0.05));
    float _e56 = fresnelDiel(co_4, 1.5);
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
    vec3 Nf_3 = normalize(cross(T_7, B_7));
    float co_5 = dot(Nf_3, V_14);
    if (!((co_5 <= 0.0))) {
        local_24 = (e_8.w <= 0.0);
    } else {
        local_24 = true;
    }
    bool _e17 = local_24;
    if (_e17) {
        return vec3(0.0);
    }
    vec3 _e21 = refractIn(V_14, Nf_3, e_8.nc);
    float coIn_8 = dot(e_8.n, _e21);
    if ((coIn_8 <= 0.0)) {
        return vec3(0.0);
    }
    vec3 t_12 = cross(e_8.n, e_8.g);
    float _e32 = fresnelDiel(co_5, 1.5);
    float To = (1.0 - _e32);
    vec2 vp = (e_8.nc * vec2(dot(_e21, e_8.g), dot(_e21, t_12)));
    mat2x2 R_3 = mat2x2(vec2(dot(T_7, e_8.g), dot(T_7, t_12)), vec2(dot(B_7, e_8.g), dot(B_7, t_12)));
    mat2x2 Sx_2 = ((R_3 * ScCard_6) * transpose(R_3));
    bool loop_init_25 = true;
    while(true) {
        if (!loop_init_25) {
            int _e208 = k_20;
            k_20 = (_e208 + 1);
        }
        loop_init_25 = false;
        int _e58 = k_20;
        if ((_e58 <= IBL_ORDERS)) {
        } else {
            break;
        }
        {
            s_7 = -1;
            bool loop_init_26 = true;
            while(true) {
                if (!loop_init_26) {
                    int _e204 = s_7;
                    s_7 = (_e204 + 2);
                }
                loop_init_26 = false;
                int _e63 = s_7;
                if ((_e63 <= 1)) {
                } else {
                    break;
                }
                {
                    j_2 = 0;
                    bool loop_init_27 = true;
                    while(true) {
                        if (!loop_init_27) {
                            int _e202 = j_2;
                            j_2 = (_e202 + 1);
                        }
                        loop_init_27 = false;
                        int _e68 = j_2;
                        int _e72 = _group_0_binding_0_fs.uMaxOrder;
                        if ((_e68 < (NB + min(_e72, 0)))) {
                        } else {
                            break;
                        }
                        {
                            int _e79 = j_2;
                            int _e83 = j_2;
                            float lam_12 = _group_0_binding_0_fs.uBinLam[(_e79 / 4)][(_e83 % 4)];
                            int _e88 = s_7;
                            int _e89 = k_20;
                            vec2 lt = ((vec2(((float((_e88 * _e89)) * lam_12) * e_8.invD), 0.0) - vp) / vec2(e_8.nc));
                            float r2_ = dot(lt, lt);
                            if ((r2_ >= 1.0)) {
                                continue;
                            }
                            float ciIn_7 = sqrt((1.0 - r2_));
                            vec3 _e117 = refractOut((((lt.x * e_8.g) + (lt.y * t_12)) + (ciIn_7 * e_8.n)), Nf_3, e_8.nc);
                            float ci_2 = dot(_e117, Nf_3);
                            if ((ci_2 <= 0.0)) {
                                continue;
                            }
                            float sn_4 = (e_8.nc * (ciIn_7 + coIn_8));
                            float _e126 = sq((sn_4 * e_8.sigS));
                            float _e129 = sq((sn_4 * e_8.tauF));
                            float base2_1 = ((_e126 + _e129) + e_8.iso2_);
                            int _e133 = k_20;
                            float rq = ((float(_e133) * lam_12) * e_8.invD);
                            float _e143 = sq((rq * e_8.sigFrel));
                            float sg_1 = sqrt(((base2_1 + Sx_2[0].x) + _e143));
                            float _e151 = sq((rq * e_8.sigTheta));
                            int _e153 = k_20;
                            float _e156 = sq(e_8.fanQ);
                            float st_1 = sqrt((((base2_1 + Sx_2[1].y) + _e151) + (float(_e153) * _e156)));
                            int _e162 = k_20;
                            float _e168 = _group_0_binding_0_fs.uBinWidth;
                            float sDir_1 = (max(sqrt((sg_1 * st_1)), (((0.5 * float(_e162)) * _e168) * e_8.invD)) / sqrt(ci_2));
                            float _e175 = sigmaToRough(sDir_1);
                            vec3 _e176 = envRadiance(_e117, _e175);
                            float _e178 = fresnelDiel(ci_2, 1.5);
                            float Tc_7 = ((1.0 - _e178) * To);
                            vec3 _e182 = acc_4;
                            int _e183 = k_20;
                            float _e186 = orderEff(_e183, lam_12, e_8.hNm, e_8.nc, ciIn_7, coIn_8);
                            vec4 _e190 = _group_0_binding_0_fs.uEtaEnv;
                            float _e191 = etaAt(_e190, lam_12);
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
    vec3 c_19 = ((_e14.w > 0.0001) ? _e26 : vec3(1.0));
    float _e36 = _group_0_binding_0_fs.uInk;
    pr.T2_ = mix(vec3(1.0), c_19, _e36);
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
    vec3 c_20 = ((_e8.w > 0.0001) ? clamp((_e8.xyz / vec3(_e8.w)), vec3(0.0), vec3(1.0)) : vec3(0.0));
    return clamp((dot(c_20, LUMA_SRGB) * _e8.w), 0.0, 1.0);
}

vec4 holoPrintSample(vec2 uv_4, vec2 dx, vec2 dy) {
    vec4 s_8 = vec4(0.0);
    int _e6 = _group_0_binding_0_fs.uPrintOwn;
    if ((_e6 == 1)) {
        vec4 _e13 = _group_0_binding_0_fs.uPrintRect;
        vec4 _e17 = _group_0_binding_0_fs.uPrintRect;
        vec2 _e21 = upUv((_e13.xy + (uv_4 * _e17.zw)));
        vec4 _e24 = _group_0_binding_0_fs.uPrintRect;
        vec2 _e27 = upGrad((dx * _e24.zw));
        vec4 _e30 = _group_0_binding_0_fs.uPrintRect;
        vec2 _e33 = upGrad((dy * _e30.zw));
        vec4 _e34 = vfxTextureGrad(uPrintImg, vec2(_e21), _e27, _e33);
        s_8 = _e34;
    } else {
        vec4 _e39 = _group_0_binding_0_fs.srcRectUv;
        vec2 _e41 = upUv(uv_4);
        vec4 _e44 = _group_0_binding_0_fs.srcRectUv;
        vec2 _e48 = upGrad(dx);
        vec4 _e51 = _group_0_binding_0_fs.srcRectUv;
        vec2 _e54 = upGrad(dy);
        vec4 _e57 = _group_0_binding_0_fs.srcRectUv;
        vec4 _e60 = vfxTextureGrad(uPrintSrc, vec2((_e39.xy + (_e41 * _e44.zw))), (_e48 * _e51.zw), (_e54 * _e57.zw));
        s_8 = _e60;
    }
    vec4 _e63 = s_8;
    float _e66 = s_8.w;
    vec3 _e74 = printSrgbToLinear(clamp((_e63.xyz / vec3(_e66)), vec3(0.0), vec3(1.0)));
    float _e76 = s_8.w;
    float _e81 = s_8.w;
    return vec4(((_e76 > 0.0001) ? _e74 : vec3(1.0)), _e81);
}

vec4 encodeCardCovered(vec3 L_3) {
    vec4 _e1 = encodeCard(L_3);
    float _e2 = printCoverage();
    return (_e1 * _e2);
}

vec3 printTint(vec2 uv_5, vec2 dx_1, vec2 dy_1) {
    float _e6 = _group_0_binding_0_fs.uPrintK.x;
    if ((_e6 < 0.5)) {
        return vec3(1.0);
    }
    vec4 _e16 = holoPrintSample(clamp(uv_5, vec2(0.0), vec2(1.0)), dx_1, dy_1);
    float _e24 = _group_0_binding_0_fs.uPrintK.y;
    return mix(vec3(1.0), _e16.xyz, clamp((_e16.w * _e24), 0.0, 1.0));
}

float paperNoise(vec2 p_10, float cell, uint salt_1) {
    mat2x2 _e4 = mat2Diag(1.0);
    Lattice _e5 = latticeOf(_e4, cell);
    vec2 c_21 = (_e5.Gi * p_10);
    vec2 i_6 = floor(c_21);
    vec2 f_7 = (c_21 - i_6);
    vec2 u_7 = ((f_7 * f_7) * (vec2(3.0) - (2.0 * f_7)));
    ivec2 k_25 = ivec2(i_6);
    ivec2 _e18 = latticeCell(_e5, k_25);
    vec3 _e19 = rnd3_(_e18, salt_1);
    float a_17 = _e19.x;
    ivec2 _e25 = latticeCell(_e5, (k_25 + ivec2(1, 0)));
    vec3 _e26 = rnd3_(_e25, salt_1);
    float b_13 = _e26.x;
    ivec2 _e32 = latticeCell(_e5, (k_25 + ivec2(0, 1)));
    vec3 _e33 = rnd3_(_e32, salt_1);
    float e_14 = _e33.x;
    ivec2 _e39 = latticeCell(_e5, (k_25 + ivec2(1, 1)));
    vec3 _e40 = rnd3_(_e39, salt_1);
    float d_13 = _e40.x;
    return ((2.0 * mix(mix(a_17, b_13, u_7.x), mix(e_14, d_13, u_7.x), u_7.y)) - 1.0);
}

void paperLayer(vec2 p_11, Footprint F_9, mat2x2 Q_1, vec2 o_1, inout vec2 s_9, inout mat2x2 S_1, inout float a_5, inout float h, inout float hv, inout float hc) {
    float _e14 = _group_0_binding_0_fs.uPaperMap.x;
    mat2x2 M_1 = (transpose(Q_1) * _e14);
    vec2 uv_8 = ((M_1 * p_11) + o_1);
    vec2 gMaj_1 = (M_1 * ((2.5066283 * F_9.sMaj) * F_9.eMaj));
    vec2 gMin_1 = (M_1 * ((2.5066283 * F_9.sMin) * vec2(-(F_9.eMaj.y), F_9.eMaj.x)));
    vec2 _e37 = upUv(uv_8);
    vec2 _e38 = upGrad(gMaj_1);
    vec2 _e39 = upGrad(gMin_1);
    vec4 m_13 = vfxTextureGrad(uPaperMom, vec2(_e37), _e38, _e39);
    vec2 _e43 = upUv(uv_8);
    vec2 _e44 = upGrad(gMaj_1);
    vec2 _e45 = upGrad(gMin_1);
    vec4 x_11 = vfxTextureGrad(uPaperAux, vec2(_e43), _e44, _e45);
    vec2 _e49 = upUv(uv_8);
    vec2 _e52 = upGrad((6.0 * gMaj_1));
    vec2 _e55 = upGrad((6.0 * gMin_1));
    vec4 _e56 = vfxTextureGrad(uPaperAux, vec2(_e49), _e52, _e55);
    hc = _e56.z;
    float vxx_1 = max((m_13.z - (m_13.x * m_13.x)), 0.0);
    float vyy_1 = max((m_13.w - (m_13.y * m_13.y)), 0.0);
    float c_22 = sqrt((vxx_1 * vyy_1));
    float vxy_1 = clamp((x_11.x - (m_13.x * m_13.y)), -(c_22), c_22);
    float k_26 = _group_0_binding_0_fs.uPaperMap.y;
    s_9 = (k_26 * (Q_1 * m_13.xy));
    S_1 = ((k_26 * k_26) * ((Q_1 * mat2x2(vec2(vxx_1, vxy_1), vec2(vxy_1, vyy_1))) * transpose(Q_1)));
    a_5 = x_11.y;
    h = x_11.z;
    hv = max((x_11.w - (x_11.z * x_11.z)), 0.0);
    return;
}

void paperSine(vec2 f_4, float A, float ph, vec2 p_12, Footprint F_10, inout vec2 s_10, inout mat2x2 S_2, inout float h_1) {
    float G_2 = exp((-19.739208 * dot(f_4, (F_10.S * f_4))));
    float arg = (TAU * fract((dot(f_4, p_12) + ph)));
    vec2 gA_1 = ((TAU * A) * f_4);
    vec2 _e22 = s_10;
    s_10 = (_e22 + ((-(G_2) * sin(arg)) * gA_1));
    mat2x2 _e28 = S_2;
    mat2x2 _e34 = outer2_(gA_1, gA_1);
    S_2 = (_e28 + ((0.5 * (1.0 - (G_2 * G_2))) * _e34));
    float _e37 = h_1;
    h_1 = (_e37 + ((G_2 * A) * cos(arg)));
    return;
}

Paper paperAt(vec2 p_13, Footprint F_11) {
    Paper P_4 = Paper(vec2(0.0), mat2x2(0.0), 0.0, 0.0, 0.0, 0.0, 0.0);
    vec2 s0_ = vec2(0.0);
    mat2x2 S0_ = mat2x2(0.0);
    float a0_ = 0.0;
    float h0_ = 0.0;
    float v0_ = 0.0;
    float c0_ = 0.0;
    vec2 s1_ = vec2(0.0);
    mat2x2 S1_ = mat2x2(0.0);
    float a1_ = 0.0;
    float h1_ = 0.0;
    float v1_1 = 0.0;
    float c1_ = 0.0;
    float hPat = 0.0;
    vec2 sP = vec2(0.0);
    mat2x2 SP = mat2x2(0.0);
    float xc = 0.0;
    vec2 sP_1 = vec2(0.0);
    mat2x2 SP_1 = mat2x2(0.0);
    float form = 0.0;
    P_4.s = vec2(0.0);
    mat2x2 _e8 = mat2Diag(0.0);
    P_4.S = _e8;
    P_4.a = 1.0;
    P_4.hn = 0.0;
    P_4.hs = 0.0;
    P_4.hl = 0.0;
    P_4.trans = 1.0;
    float pxMm_1 = (sqrt(max((F_11.sMaj * F_11.sMin), 1e-14)) * 2.5066283);
    float strength = _group_0_binding_0_fs.uPaperPat.z;
    float _e34 = _group_0_binding_0_fs.uPaperMap.z;
    float hUnit = max(_e34, 1e-6);
    int _e39 = _group_0_binding_0_fs.uPaperOn;
    if ((_e39 == 1)) {
        mat2x2 _e49 = mat2Diag(1.0);
        paperLayer(p_13, F_11, _e49, vec2(0.0), s0_, S0_, a0_, h0_, v0_, c0_);
        paperLayer(p_13, F_11, mat2x2(vec2(1.0922321, -0.7281547), vec2(0.7281547, 1.0922321)), vec2(0.371, 0.619), s1_, S1_, a1_, h1_, v1_1, c1_);
        vec2 _e69 = s0_;
        vec2 _e70 = s1_;
        P_4.s = (0.70710677 * (_e69 + _e70));
        mat2x2 _e75 = S0_;
        mat2x2 _e76 = S1_;
        P_4.S = (0.5 * (_e75 + _e76));
        float _e81 = h0_;
        float _e82 = h1_;
        P_4.hn = (0.70710677 * (_e81 + _e82));
        float _e87 = v0_;
        float _e88 = v1_1;
        P_4.hs = sqrt((0.5 * (_e87 + _e88)));
        float _e94 = h0_;
        float _e95 = h1_;
        float _e97 = c0_;
        float _e99 = c1_;
        P_4.hl = (0.70710677 * (((_e94 + _e95) - _e97) - _e99));
        float _e107 = _group_0_binding_0_fs.uPaperMap.w;
        float _e110 = a0_;
        float _e111 = a1_;
        P_4.a = (1.0 + ((_e107 * 0.70710677) * (_e110 + _e111)));
    }
    float hOn = clamp((hUnit / 0.002), 0.0, 1.0);
    float _e122 = P_4.hn;
    P_4.hn = (_e122 * hOn);
    float _e125 = P_4.hs;
    P_4.hs = (_e125 * hOn);
    float _e128 = P_4.hl;
    P_4.hl = (_e128 * (hOn * (1.0 - smoothstep(0.04, 0.2, pxMm_1))));
    float _e139 = _group_0_binding_0_fs.uPaperPat.x;
    int stock = int((_e139 + 0.5));
    if ((stock == 3)) {
        mat2x2 _e151 = mat2Diag(0.0);
        SP = _e151;
        float A_3 = (0.0032 * strength);
        paperSine(vec2(0.0, 1.0526316), A_3, 0.0, p_13, F_11, sP, SP, hPat);
        paperSine(vec2(0.0, 2.1052632), (0.25 * A_3), 0.13, p_13, F_11, sP, SP, hPat);
        xc = ((p_13.x - (25.0 * floor(((p_13.x / 25.0) + 0.5)))) - 6.0);
        float _e178 = xc;
        float _e179 = xc;
        xc = (_e178 - (25.0 * floor(((_e179 / 25.0) + 0.5))));
        float sx = sqrt(max(F_11.S[0].x, 0.0));
        float we = sqrt(((0.3 * 0.3) + (sx * sx)));
        float Ac = (((0.004 * strength) * 0.3) / we);
        float _e203 = xc;
        float _e206 = xc;
        float g_11 = exp((((-0.5 * _e203) * _e206) / (we * we)));
        float _e212 = sP.x;
        float _e215 = xc;
        sP.x = (_e212 + (((-(Ac) * g_11) * _e215) / (we * we)));
        float _e220 = hPat;
        hPat = (_e220 + (Ac * g_11));
        vec2 _e224 = P_4.s;
        vec2 _e225 = sP;
        P_4.s = (_e224 + _e225);
        mat2x2 _e228 = P_4.S;
        mat2x2 _e229 = SP;
        P_4.S = (_e228 + _e229);
        float _e232 = P_4.a;
        float _e233 = hPat;
        P_4.a = (_e232 * (1.0 - (((2.5 * (_e233 / 0.004)) * 0.006) * strength)));
    } else {
        if ((stock == 4)) {
            mat2x2 _e250 = mat2Diag(0.0);
            SP_1 = _e250;
            float A_4 = (0.0035 * strength);
            paperSine(vec2(0.0, 2.3809524), A_4, 0.0, p_13, F_11, sP_1, SP_1, hPat);
            paperSine(vec2(2.3809524, 0.0), A_4, 0.25, p_13, F_11, sP_1, SP_1, hPat);
            paperSine(vec2(1.1904762, 2.3809524), (0.3 * A_4), 0.0, p_13, F_11, sP_1, SP_1, hPat);
            paperSine(vec2(-(1.1904762), 2.3809524), (0.3 * A_4), 0.0, p_13, F_11, sP_1, SP_1, hPat);
            paperSine(vec2(2.3809524, 1.1904762), (0.3 * A_4), 0.25, p_13, F_11, sP_1, SP_1, hPat);
            paperSine(vec2(2.3809524, -(1.1904762)), (0.3 * A_4), 0.25, p_13, F_11, sP_1, SP_1, hPat);
            vec2 _e281 = P_4.s;
            vec2 _e282 = sP_1;
            P_4.s = (_e281 + _e282);
            mat2x2 _e285 = P_4.S;
            mat2x2 _e286 = SP_1;
            P_4.S = (_e285 + _e286);
        }
    }
    float _e289 = P_4.hn;
    float _e290 = hPat;
    P_4.hn = (_e289 + (_e290 / (hUnit + (0.003 * strength))));
    {
        float _e301 = _group_0_binding_0_fs.uPaperPat.w;
        uint seed = (uint(_e301) * 40503u);
        float _e305 = form;
        float _e316 = paperNoise(p_13, 4.0, (seed ^ 4037083136u));
        form = (_e305 + ((0.5 * smoothstep(1.0, 2.5, (4.0 / pxMm_1))) * _e316));
        float _e319 = form;
        float _e330 = paperNoise(p_13, 1.8, (seed ^ 4037148672u));
        form = (_e319 + ((0.33 * smoothstep(1.0, 2.5, (1.8 / pxMm_1))) * _e330));
        float _e333 = form;
        float _e344 = paperNoise(p_13, 0.8, (seed ^ 4037214208u));
        form = (_e333 + ((0.17 * smoothstep(1.0, 2.5, (0.8 / pxMm_1))) * _e344));
    }
    float fc_1 = _group_0_binding_0_fs.uPaperPat.y;
    float _e352 = P_4.a;
    float _e355 = form;
    P_4.a = (_e352 * (1.0 + ((0.07 * fc_1) * _e355)));
    float _e363 = form;
    P_4.trans = clamp((1.0 - ((0.6 * fc_1) * _e363)), 0.2, 2.0);
    float _e372 = P_4.a;
    P_4.a = max(_e372, 0.05);
    Paper _e375 = P_4;
    return _e375;
}

float paperOrenNayar(vec3 n_2, vec3 L_4, vec3 V_15, float sig_1) {
    float s2_2 = (sig_1 * sig_1);
    float A_5 = (1.0 - ((0.5 * s2_2) / (s2_2 + 0.33)));
    float B_9 = ((0.45 * s2_2) / (s2_2 + 0.09));
    float cl = clamp(dot(n_2, L_4), 0.0001, 1.0);
    float cv = clamp(dot(n_2, V_15), 0.0001, 1.0);
    vec3 lt_1 = (L_4 - (n_2 * cl));
    vec3 vt = (V_15 - (n_2 * cv));
    float cphi = (max(dot(lt_1, vt), 0.0) * inversesqrt(max((dot(lt_1, lt_1) * dot(vt, vt)), 1e-12)));
    float sinA = sqrt(max((1.0 - (min(cl, cv) * min(cl, cv))), 0.0));
    float cb = max(cl, cv);
    float tanB = (sqrt(max((1.0 - (cb * cb)), 0.0)) / cb);
    return (A_5 + (((B_9 * cphi) * sinA) * tanB));
}

vec3 paperDirect(GLight g_10, vec3 X_4, vec3 V_16, vec3 Nmac, vec3 n_3, Paper P_5, float sig2_1, float vis, float alb, float sheenK) {
    bool local_25 = false;
    bool local_26 = false;
    float ms = 0.0;
    if (!((g_10.A <= 0.0))) {
        local_25 = (vis <= 0.0);
    } else {
        local_25 = true;
    }
    bool _e19 = local_25;
    if (_e19) {
        return vec3(0.0);
    }
    float cM = max(dot(Nmac, g_10.L), 0.001);
    float Esr = ((g_10.rad * g_10.A) / cM);
    float _e33 = _group_0_binding_0_fs.uPaperBrdf.w;
    float tr = (_e33 * P_5.trans);
    float w_3 = (0.35 * tr);
    float cm = dot(n_3, g_10.L);
    float wrapped = (max((cm + w_3), 0.0) / (1.0 + w_3));
    if ((wrapped <= 0.0)) {
        local_26 = (dot(n_3, V_16) <= 0.0);
    } else {
        local_26 = false;
    }
    bool _e54 = local_26;
    if (_e54) {
        return vec3(0.0);
    }
    float graze = (1.0 - smoothstep(0.08, 0.6, cM));
    ms = clamp((1.0 + (((graze * 0.45) * (1.0 - (0.6 * tr))) * P_5.hl)), 0.25, 1.5);
    float sgU = sqrt(max((0.5 * (P_5.S[0].x + P_5.S[1].y)), 1e-8));
    float aS = (cM / max(((sgU * 1.4142135) * sqrt(max((1.0 - (cM * cM)), 1e-6))), 1e-6));
    float lam_13 = ((aS < 1.6) ? (((1.0 - (1.259 * aS)) + ((0.396 * aS) * aS)) / ((3.535 * aS) + ((2.181 * aS) * aS))) : 0.0);
    float _e120 = ms;
    ms = (_e120 * (1.0 / (1.0 + lam_13)));
    vec3 _e128 = _group_0_binding_0_fs.uPaperRgb;
    vec3 _e130 = gPrint;
    float _e134 = ms;
    float _e140 = _group_0_binding_0_fs.uPaperBrdf.x;
    float _e141 = paperOrenNayar(n_3, g_10.L, V_16, _e140);
    vec3 diff = ((((_e128 * _e130) * alb) * ((((Esr * wrapped) * _e134) * _e141) / PI)) * g_10.rgb);
    float _e151 = _group_0_binding_0_fs.uPaperBrdf.z;
    float _e155 = _group_0_binding_0_fs.uPaperBrdf.y;
    vec3 _e157 = coatDirect(g_10, X_4, V_16, n_3, _e151, (_e155 * sheenK), sig2_1);
    return (vis * (diff + _e157));
}

vec3 paperEnv(vec3 V_17, vec3 n_4, float sig2_2, float ao, float alb_1, float sheenK_1) {
    vec3 _e8 = _group_0_binding_0_fs.uPaperRgb;
    vec3 _e10 = gPrint;
    vec3 _e13 = envIrradiance(n_4);
    vec3 diff_1 = ((((_e8 * _e10) * alb_1) * _e13) / vec3(3.1415927));
    float _e21 = _group_0_binding_0_fs.uPaperBrdf.z;
    float _e22 = sq(_e21);
    float _e28 = _group_0_binding_0_fs.uPaperBrdf.y;
    vec3 _e30 = coatEnv(V_17, n_4, sqrt((_e22 + sig2_2)), (_e28 * sheenK_1));
    return ((ao * diff_1) + (mix(1.0, ao, 0.7) * _e30));
}

vec2 logoCentre() {
    vec2 _e2 = _group_0_binding_0_fs.uCardSizeMm;
    vec4 _e7 = _group_0_binding_0_fs.uLogoXf;
    return ((0.5 * _e2) + _e7.xy);
}

vec2 logoLocal(vec2 p_14) {
    vec2 _e1 = logoCentre();
    vec2 _e3 = wrapDelta((p_14 - _e1));
    float _e8 = _group_0_binding_0_fs.uLogoXf.z;
    float _e14 = _group_0_binding_0_fs.uLogoXf.w;
    float _e22 = _group_0_binding_0_fs.uLogoXf.w;
    float _e28 = _group_0_binding_0_fs.uLogoXf.z;
    return vec2(((_e3.x * _e8) + (_e3.y * _e14)), ((-(_e3.x) * _e22) + (_e3.y * _e28)));
}

vec2 logoToCard(vec2 v_1) {
    float _e5 = _group_0_binding_0_fs.uLogoXf.z;
    float _e11 = _group_0_binding_0_fs.uLogoXf.w;
    float _e18 = _group_0_binding_0_fs.uLogoXf.w;
    float _e24 = _group_0_binding_0_fs.uLogoXf.z;
    return vec2(((v_1.x * _e5) - (v_1.y * _e11)), ((v_1.x * _e18) + (v_1.y * _e24)));
}

vec2 logoUvOf(vec2 q) {
    float _e3 = _group_0_binding_0_fs.uLogoW;
    vec4 _e6 = _group_0_binding_0_fs.uLogoMap;
    return ((q / (_e3 * _e6.xy)) + vec2(0.5));
}

float logoLod(Footprint F_12) {
    float _e4 = _group_0_binding_0_fs.uLogoMap.z;
    float _e7 = _group_0_binding_0_fs.uLogoW;
    float texelMm = max((_e4 * _e7), 1e-6);
    return max(log2((max((2.5066283 * F_12.sMaj), 1e-6) / texelMm)), 0.0);
}

vec2 logoFetch(vec2 p_15, float lod_2) {
    int _e4 = _group_0_binding_0_fs.uLogoOn;
    if ((_e4 == 0)) {
        return vec2(-1000.0, 0.0);
    }
    vec2 _e10 = logoLocal(p_15);
    vec2 _e11 = logoUvOf(_e10);
    vec2 uc = clamp(_e11, vec2(0.0), vec2(1.0));
    vec2 _e19 = upUv(uc);
    vec4 t_13 = vfxTextureLod(uLogoTex, vec2(_e19), lod_2);
    vec4 _e24 = _group_0_binding_0_fs.uLogoMap;
    float ex = length(((_e11 - uc) * _e24.xy));
    float _e32 = _group_0_binding_0_fs.uLogoW;
    float _e37 = _group_0_binding_0_fs.uLogoW;
    float _e41 = _group_0_binding_0_fs.uLogoW;
    return vec2(((t_13.x - ex) * _e32), ((ex > 0.0) ? 0.0 : ((t_13.w * _e37) * _e41)));
}

float logoDist(vec2 p_16, float lod_3) {
    vec2 _e2 = logoFetch(p_16, lod_3);
    return _e2.x;
}

LogoS logoSample(vec2 p_17, Footprint F_13, bool wantGu) {
    LogoS s_11 = LogoS(0.0, vec2(0.0), 0.0, vec2(0.0));
    vec2 gL = vec2(0.0);
    bool local_27 = false;
    s_11.d = -1000.0;
    s_11.g = vec2(1.0, 0.0);
    s_11.u = 0.0;
    s_11.gu = vec2(0.0);
    int _e17 = _group_0_binding_0_fs.uLogoOn;
    if ((_e17 == 0)) {
        LogoS _e20 = s_11;
        return _e20;
    }
    vec2 _e21 = logoLocal(p_17);
    vec2 _e22 = logoUvOf(_e21);
    vec2 uc_1 = clamp(_e22, vec2(0.0), vec2(1.0));
    float _e30 = _group_0_binding_0_fs.uLogoW;
    vec4 _e33 = _group_0_binding_0_fs.uLogoMap;
    vec2 sc_1 = (vec2(1.0) / (_e30 * _e33.xy));
    vec2 eMaj = ((2.5066283 * F_13.sMaj) * F_13.eMaj);
    vec2 eMin_1 = ((2.5066283 * F_13.sMin) * vec2(-(F_13.eMaj.y), F_13.eMaj.x));
    float _e58 = _group_0_binding_0_fs.uLogoXf.z;
    float _e64 = _group_0_binding_0_fs.uLogoXf.w;
    float _e72 = _group_0_binding_0_fs.uLogoXf.w;
    float _e78 = _group_0_binding_0_fs.uLogoXf.z;
    vec2 gx = (sc_1 * vec2(((eMaj.x * _e58) + (eMaj.y * _e64)), ((-(eMaj.x) * _e72) + (eMaj.y * _e78))));
    float _e87 = _group_0_binding_0_fs.uLogoXf.z;
    float _e93 = _group_0_binding_0_fs.uLogoXf.w;
    float _e101 = _group_0_binding_0_fs.uLogoXf.w;
    float _e107 = _group_0_binding_0_fs.uLogoXf.z;
    vec2 gy = (sc_1 * vec2(((eMin_1.x * _e87) + (eMin_1.y * _e93)), ((-(eMin_1.x) * _e101) + (eMin_1.y * _e107))));
    vec2 _e114 = upUv(uc_1);
    vec2 _e115 = upGrad(gx);
    vec2 _e116 = upGrad(gy);
    vec4 t_14 = vfxTextureGrad(uLogoTex, vec2(_e114), _e115, _e116);
    vec4 _e121 = _group_0_binding_0_fs.uLogoMap;
    vec2 ex_1 = ((_e22 - uc_1) * _e121.xy);
    float exl = length(ex_1);
    gL = t_14.yz;
    if ((exl > 0.0)) {
        vec2 _e129 = gL;
        gL = normalize(mix(_e129, (-(ex_1) / vec2(exl)), clamp((exl * 40.0), 0.0, 1.0)));
    }
    vec2 _e140 = gL;
    float glen = length(_e140);
    if ((glen > 1.0)) {
        vec2 _e144 = gL;
        gL = (_e144 / vec2(glen));
    }
    float _e152 = _group_0_binding_0_fs.uLogoW;
    s_11.d = ((t_14.x - exl) * _e152);
    vec2 _e155 = gL;
    vec2 _e156 = logoToCard(_e155);
    s_11.g = _e156;
    float _e161 = _group_0_binding_0_fs.uLogoW;
    float _e165 = _group_0_binding_0_fs.uLogoW;
    s_11.u = ((exl > 0.0) ? 0.0 : ((t_14.w * _e161) * _e165));
    if (wantGu) {
        local_27 = (exl <= 0.0);
    } else {
        local_27 = false;
    }
    bool _e176 = local_27;
    if (_e176) {
        float _e177 = logoLod(F_13);
        float _e181 = _group_0_binding_0_fs.uLogoMap.z;
        float _e185 = _group_0_binding_0_fs.uLogoMap.x;
        vec2 tx = vec2((_e181 / _e185), 0.0);
        float _e192 = _group_0_binding_0_fs.uLogoMap.z;
        float _e196 = _group_0_binding_0_fs.uLogoMap.y;
        vec2 ty = vec2(0.0, (_e192 / _e196));
        vec2 _e203 = upUv((uc_1 + tx));
        vec4 _e204 = vfxTextureLod(uLogoTex, vec2(_e203), _e177);
        vec2 _e209 = upUv((uc_1 - tx));
        vec4 _e210 = vfxTextureLod(uLogoTex, vec2(_e209), _e177);
        float du = (_e204.w - _e210.w);
        vec2 _e216 = upUv((uc_1 + ty));
        vec4 _e217 = vfxTextureLod(uLogoTex, vec2(_e216), _e177);
        vec2 _e222 = upUv((uc_1 - ty));
        vec4 _e223 = vfxTextureLod(uLogoTex, vec2(_e222), _e177);
        float dv_1 = (_e217.w - _e223.w);
        float _e229 = _group_0_binding_0_fs.uLogoMap.z;
        float _e232 = _group_0_binding_0_fs.uLogoW;
        float texelMm_1 = (_e229 * _e232);
        float _e238 = _group_0_binding_0_fs.uLogoW;
        float _e241 = _group_0_binding_0_fs.uLogoW;
        vec2 _e248 = logoToCard(((vec2(du, dv_1) * (_e238 * _e241)) / vec2((2.0 * texelMm_1))));
        s_11.gu = _e248;
    }
    LogoS _e249 = s_11;
    return _e249;
}

vec2 wallShape(float t_3, int prof) {
    bool local_28 = false;
    float tc = clamp(t_3, 0.0, 1.0);
    if ((t_3 > 0.0)) {
        local_28 = (t_3 < 1.0);
    } else {
        local_28 = false;
    }
    bool ins = local_28;
    if ((prof == 1)) {
        if ((tc < BEVEL_R)) {
            return vec2((((1.25 * tc) * tc) / 0.4), (ins ? ((1.25 * tc) / BEVEL_R) : 0.0));
        }
        if ((tc > 0.8)) {
            float v_4 = (1.0 - tc);
            return vec2((1.0 - (((1.25 * v_4) * v_4) / 0.4)), (ins ? ((1.25 * v_4) / BEVEL_R) : 0.0));
        }
        return vec2((1.25 * (tc - 0.1)), (ins ? 1.25 : 0.0));
    }
    return vec2((0.5 - (0.5 * cos((PI * tc)))), (ins ? (1.5707964 * sin((PI * tc))) : 0.0));
}

vec3 reliefProfile(float d_2, float u_3) {
    float h_2 = 0.0;
    float dh = 0.0;
    float dhu = 0.0;
    float H_5 = _group_0_binding_0_fs.uRelief.x;
    float _e9 = _group_0_binding_0_fs.uRelief.y;
    float s_18 = max(_e9, 0.001);
    float hp = _group_0_binding_0_fs.uRelief.z;
    float _e19 = _group_0_binding_0_fs.uRelief.w;
    float lam_14 = max(_e19, 0.001);
    int _e25 = _group_0_binding_0_fs.uRelProfile;
    vec2 _e26 = wallShape((d_2 / s_18), _e25);
    int _e33 = _group_0_binding_0_fs.uRelProfile;
    if ((_e33 == 2)) {
        float e_15 = exp((-(max(u_3, 0.0)) / DOME_U0_));
        h_2 = (H_5 * ((DOME_WALL * _e26.x) + (0.55 * (1.0 - e_15))));
        dh = (((H_5 * DOME_WALL) * _e26.y) / s_18);
        dhu = ((u_3 > 0.0) ? (((H_5 * 0.55) * e_15) / DOME_U0_) : 0.0);
    } else {
        int _e67 = _group_0_binding_0_fs.uRelProfile;
        float sg_2 = ((_e67 == 3) ? -1.0 : 1.0);
        h_2 = ((sg_2 * H_5) * _e26.x);
        dh = (((sg_2 * H_5) * _e26.y) / s_18);
    }
    if ((d_2 >= 0.0)) {
        float _e82 = h_2;
        h_2 = (_e82 + hp);
    } else {
        float b_14 = exp(((-(d_2) * d_2) / (lam_14 * lam_14)));
        float _e89 = h_2;
        h_2 = (_e89 + (hp * b_14));
        float _e92 = dh;
        dh = (_e92 + (((hp * b_14) * (-2.0 * d_2)) / (lam_14 * lam_14)));
    }
    float _e100 = h_2;
    float _e101 = dh;
    float _e102 = dhu;
    return vec3(_e100, _e101, _e102);
}

float reliefTop() {
    float _e3 = _group_0_binding_0_fs.uRelief.x;
    float _e7 = _group_0_binding_0_fs.uRelief.z;
    float _e12 = _group_0_binding_0_fs.uRelief.z;
    int _e15 = _group_0_binding_0_fs.uRelProfile;
    return ((_e15 == 3) ? _e12 : (_e3 + _e7));
}

float reliefBottom() {
    float _e3 = _group_0_binding_0_fs.uRelief.z;
    float _e7 = _group_0_binding_0_fs.uRelief.x;
    int _e11 = _group_0_binding_0_fs.uRelProfile;
    return ((_e11 == 3) ? (_e3 - _e7) : 0.0);
}

float reliefHeightAt(vec2 p_18, float lod_4) {
    vec2 _e2 = logoFetch(p_18, lod_4);
    vec3 _e5 = reliefProfile(_e2.x, _e2.y);
    return _e5.x;
}

vec2 reliefParallax(vec2 p0_, vec3 Vt, float lod_5, inout float hHit) {
    bool local_29 = false;
    float hPrev = 0.0;
    float fPrev = 0.0;
    int i_4 = 1;
    float a_6 = 0.0;
    float fa = 0.0;
    float b_2 = 0.0;
    float fb = 0.0;
    int j_3 = 0;
    hHit = 0.0;
    float _e5 = reliefTop();
    float _e6 = reliefBottom();
    int _e9 = _group_0_binding_0_fs.uLogoOn;
    if (!((_e9 == 0))) {
        local_29 = ((_e5 - _e6) < 1e-5);
    } else {
        local_29 = true;
    }
    bool _e19 = local_29;
    if (_e19) {
        return p0_;
    }
    vec2 k_27 = (Vt.xy / vec2(max(Vt.z, 0.25)));
    float reach = ((_e5 - _e6) * length(k_27));
    float _e29 = logoDist(p0_, lod_5);
    float _e33 = _group_0_binding_0_fs.uRelief.w;
    float _e40 = _group_0_binding_0_fs.uRelief.y;
    if ((_e29 < -(((reach + (2.2 * _e33)) + _e40)))) {
        return p0_;
    }
    hPrev = _e5;
    float _e47 = reliefHeightAt((p0_ + (_e5 * k_27)), lod_5);
    fPrev = (_e5 - _e47);
    bool loop_init_28 = true;
    while(true) {
        if (!loop_init_28) {
            int _e122 = i_4;
            i_4 = (_e122 + 1);
        }
        loop_init_28 = false;
        int _e52 = i_4;
        int _e56 = _group_0_binding_0_fs.uMaxOrder;
        if ((_e52 <= (EMB_POM_STEPS + min(_e56, 0)))) {
        } else {
            break;
        }
        {
            int _e61 = i_4;
            float hr = mix(_e5, _e6, (float(_e61) / 16.0));
            float _e68 = reliefHeightAt((p0_ + (hr * k_27)), lod_5);
            float f_8 = (hr - _e68);
            if ((f_8 <= 0.0)) {
                float _e72 = hPrev;
                a_6 = _e72;
                float _e74 = fPrev;
                fa = _e74;
                b_2 = hr;
                fb = f_8;
                j_3 = 0;
                bool loop_init_29 = true;
                while(true) {
                    if (!loop_init_29) {
                        int _e103 = j_3;
                        j_3 = (_e103 + 1);
                    }
                    loop_init_29 = false;
                    int _e80 = j_3;
                    if ((_e80 < 3)) {
                    } else {
                        break;
                    }
                    {
                        float _e83 = a_6;
                        float _e84 = b_2;
                        float _e85 = a_6;
                        float _e87 = fa;
                        float _e89 = fa;
                        float _e90 = fb;
                        float m_14 = (_e83 + (((_e84 - _e85) * _e87) / max((_e89 - _e90), 1e-9)));
                        float _e98 = reliefHeightAt((p0_ + (m_14 * k_27)), lod_5);
                        float fm_1 = (m_14 - _e98);
                        if ((fm_1 > 0.0)) {
                            a_6 = m_14;
                            fa = fm_1;
                        } else {
                            b_2 = m_14;
                            fb = fm_1;
                        }
                    }
                }
                float _e105 = a_6;
                float _e106 = b_2;
                float _e107 = a_6;
                float _e109 = fa;
                float _e111 = fa;
                float _e112 = fb;
                hHit = (_e105 + (((_e106 - _e107) * _e109) / max((_e111 - _e112), 1e-9)));
                float _e118 = hHit;
                return (p0_ + (_e118 * k_27));
            }
            hPrev = hr;
            fPrev = f_8;
        }
    }
    hHit = _e6;
    return (p0_ + (_e6 * k_27));
}

float reliefShadow(vec2 p_19, float h0_1, vec3 Lt, float rAng, float lod_6) {
    bool local_30 = false;
    bool local_31 = false;
    float vis_1 = 1.0;
    float t_4 = 0.0;
    int i_5 = 0;
    bool local_32 = false;
    float _e5 = reliefTop();
    int _e8 = _group_0_binding_0_fs.uLogoOn;
    if (!((_e8 == 0))) {
        local_30 = (Lt.z <= 0.001);
    } else {
        local_30 = true;
    }
    bool _e18 = local_30;
    if (!(_e18)) {
        local_31 = (h0_1 >= (_e5 - 0.0001));
    } else {
        local_31 = true;
    }
    bool _e26 = local_31;
    if (_e26) {
        return 1.0;
    }
    float lxy = length(Lt.xy);
    if ((lxy < 0.0001)) {
        return 1.0;
    }
    vec2 dir_1 = (Lt.xy / vec2(lxy));
    float tanE = (Lt.z / lxy);
    float maxT = min(((_e5 - h0_1) / tanE), 8.0);
    vec2 _e42 = logoFetch(p_19, lod_6);
    float _e47 = _group_0_binding_0_fs.uRelief.y;
    if ((_e42.x < -((maxT + _e47)))) {
        return 1.0;
    }
    float tanR = tan(clamp(rAng, 0.002, 0.35));
    float _e61 = _group_0_binding_0_fs.uRelief.y;
    float stepIn = max((0.3 * _e61), 0.02);
    t_4 = min(max((-0.85 * _e42.x), 0.01), maxT);
    bool loop_init_30 = true;
    while(true) {
        if (!loop_init_30) {
            int _e134 = i_5;
            i_5 = (_e134 + 1);
        }
        loop_init_30 = false;
        int _e75 = i_5;
        int _e79 = _group_0_binding_0_fs.uMaxOrder;
        if ((_e75 < (EMB_SHADOW_STEPS + min(_e79, 0)))) {
        } else {
            break;
        }
        {
            float _e84 = t_4;
            vec2 _e87 = logoFetch((p_19 + (dir_1 * _e84)), lod_6);
            float _e88 = t_4;
            float hr_1 = (h0_1 + (_e88 * tanE));
            vec3 _e93 = reliefProfile(_e87.x, _e87.y);
            float hs = _e93.x;
            float _e95 = vis_1;
            float _e99 = t_4;
            vis_1 = min(_e95, clamp((0.5 + ((0.5 * (hr_1 - hs)) / ((_e99 * tanR) + 0.003))), 0.0, 1.0));
            float _e110 = vis_1;
            if (!((_e110 <= 0.0))) {
                float _e116 = t_4;
                local_32 = (_e116 >= maxT);
            } else {
                local_32 = true;
            }
            bool _e119 = local_32;
            if (_e119) {
                break;
            }
            float _e120 = t_4;
            t_4 = min((_e120 + ((_e87.x < 0.0) ? max((-0.85 * _e87.x), (0.25 * stepIn)) : stepIn)), maxT);
        }
    }
    float _e136 = vis_1;
    float _e137 = vis_1;
    float _e139 = vis_1;
    return ((_e136 * _e137) * (3.0 - (2.0 * _e139)));
}

float reliefAO(float d_3, float h_3) {
    int _e4 = _group_0_binding_0_fs.uLogoOn;
    if ((_e4 == 0)) {
        return 1.0;
    }
    float _e8 = reliefTop();
    float Hr = max((_e8 - h_3), 0.0);
    float _e18 = _group_0_binding_0_fs.uRelief.y;
    int _e24 = _group_0_binding_0_fs.uRelProfile;
    float _e31 = _group_0_binding_0_fs.uRelief.y;
    float x_12 = (((_e24 == 3) ? max((d_3 - _e18), 0.0) : max(-(d_3), 0.0)) + (0.25 * _e31));
    return (1.0 - (0.4 * (1.0 - (x_12 * inversesqrt((((x_12 * x_12) + (Hr * Hr)) + 1e-10))))));
}

mat2x2 embKeyKernels(vec3 X_5, vec3 V_18, vec3 T_8, vec3 B_8, vec3 Nf_2, float snK, inout vec2 qK) {
    bool local_33 = false;
    mat2x2 S_3 = mat2x2(0.0);
    vec2 dq = vec2(0.0);
    int _e9 = _group_0_binding_0_fs.uKeyLight;
    if ((_e9 >= 0)) {
        int _e16 = _group_0_binding_0_fs.uKeyLight;
        local_33 = (_e16 < MAX_LIGHTS);
    } else {
        local_33 = false;
    }
    bool key = local_33;
    int _e23 = _group_0_binding_0_fs.uKeyLight;
    int ki = min(max(_e23, 0), 3);
    vec3 _e32 = _group_0_binding_0_fs.uLightPos[ki];
    vec3 Lk = (key ? normalize((_e32 - X_5)) : reflect(-(V_18), Nf_2));
    qK = vec2(dot((Lk + V_18), T_8), dot((Lk + V_18), B_8));
    vec2 _e41 = qK;
    vec2 w_4 = fwidth(_e41);
    float cap = ((0.09 * snK) * snK);
    S_3 = mat2x2(vec2(min(((w_4.x * w_4.x) / TAU), cap), 0.0), vec2(0.0, min(((w_4.y * w_4.y) / TAU), cap)));
    if (key) {
        mat3x3 _e66 = _group_0_binding_0_fs.uPrevCardRot;
        mat3x3 _e69 = _group_0_binding_0_fs.uCardRot;
        mat3x3 Rrel = (_e66 * transpose(_e69));
        vec3 _e75 = _group_0_binding_0_fs.uPrevLightPos[ki];
        vec3 _e77 = vPrevWorldPos;
        vec3 _e82 = _group_0_binding_0_fs.cameraPosition;
        vec3 _e84 = vPrevWorldPos;
        vec3 Hp = (normalize((_e75 - _e77)) + normalize((_e82 - _e84)));
        vec2 _e88 = qK;
        dq = (_e88 - vec2(dot(Hp, (Rrel * T_8)), dot(Hp, (Rrel * B_8))));
        vec2 _e96 = dq;
        float l_3 = length(_e96);
        if ((l_3 > 0.2)) {
            vec2 _e100 = dq;
            dq = (_e100 * (0.2 / l_3));
        }
        mat2x2 _e104 = S_3;
        vec2 _e105 = dq;
        vec2 _e106 = dq;
        mat2x2 _e107 = outer2_(_e105, _e106);
        S_3 = (_e104 + (_e107 * 0.083333336));
    }
    mat2x2 _e111 = S_3;
    return _e111;
}

float foilEdgeNoise(vec2 p_20, float pxMm, inout float var) {
    float n_5 = 0.0;
    float b_15 = _group_0_binding_0_fs.uFoil.y;
    var = 0.0;
    if ((b_15 <= 0.0)) {
        return 0.0;
    }
    uint _e13 = _group_0_binding_0_fs.uSeed;
    uint seed_1 = (_e13 * 180659u);
    float a1_1 = (0.035 * b_15);
    float a2_2 = (0.012 * b_15);
    float f1_1 = smoothstep(1.0, 2.5, (0.06 / pxMm));
    float f2_ = smoothstep(1.0, 2.5, (0.02 / pxMm));
    if ((f1_1 > 0.0)) {
        float _e34 = n_5;
        float _e39 = paperNoise(p_20, 0.06, (seed_1 ^ 3983413248u));
        n_5 = (_e34 + ((f1_1 * a1_1) * _e39));
    }
    if ((f2_ > 0.0)) {
        float _e44 = n_5;
        float _e49 = paperNoise(p_20, 0.02, (seed_1 ^ 3983417344u));
        n_5 = (_e44 + ((f2_ * a2_2) * _e49));
    }
    var = (0.2 * ((((1.0 - (f1_1 * f1_1)) * a1_1) * a1_1) + (((1.0 - (f2_ * f2_)) * a2_2) * a2_2)));
    float _e65 = n_5;
    return _e65;
}

Elem embossElem(vec2 p_21, Footprint F_14, mat3x3 fF, float mottle, inout float meanW) {
    vec2 gc = vec2(0.0);
    float sigTh = 0.0;
    float invD = 0.0;
    vec3 n_6 = vec3(0.0);
    Elem e_9 = Elem(vec3(0.0), vec3(0.0), 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    vec2 _e7 = _group_0_binding_0_fs.uGDir;
    gc = _e7;
    float _e11 = _group_0_binding_0_fs.uSigTheta;
    sigTh = _e11;
    float _e15 = _group_0_binding_0_fs.uInvD;
    invD = _e15;
    n_6 = fF[2];
    meanW = 0.0;
    int _e22 = _group_0_binding_0_fs.uFoilType;
    if ((_e22 == 1)) {
        vec2 _e25 = logoCentre();
        vec2 _e27 = wrapDelta((p_21 - _e25));
        float rl = length(_e27);
        gc = ((rl < 0.05) ? vec2(1.0, 0.0) : (_e27 / vec2(rl)));
        float sPx = (sqrt((0.5 * (F_14.S[0].x + F_14.S[1].y))) / max(rl, 0.5));
        float _e52 = _group_0_binding_0_fs.uSigTheta;
        float _e55 = _group_0_binding_0_fs.uSigTheta;
        sigTh = sqrt(((_e52 * _e55) + (sPx * sPx)));
    } else {
        int _e62 = _group_0_binding_0_fs.uFoilType;
        if ((_e62 == 2)) {
            float _e68 = _group_0_binding_0_fs.uFoil.w;
            float cell_3 = max(_e68, 0.01);
            mat2x2 ROT = mat2x2(vec2(0.9205, 0.3907), vec2(-0.3907, 0.9205));
            Lattice _e78 = latticeOf(ROT, cell_3);
            ivec2 c_23 = ivec2(floor((_e78.Gi * p_21)));
            ivec2 _e83 = latticeCell(_e78, c_23);
            uint _e86 = _group_0_binding_0_fs.uSeed;
            vec3 _e89 = rnd3_(_e83, (_e86 ^ 1537392640u));
            ivec2 _e90 = latticeCell(_e78, c_23);
            uint _e93 = _group_0_binding_0_fs.uSeed;
            vec3 _e96 = rnd3_(_e90, (_e93 ^ 1537396736u));
            float th = (PI * _e89.x);
            gc = vec2(cos(th), sin(th));
            float _e105 = _group_0_binding_0_fs.uInvD;
            invD = (_e105 * (1.0 + (0.06 * (_e89.y - 0.5))));
            vec2 _e115 = gauss2_(_e96.xy);
            vec2 tilt = (0.012 * _e115);
            n_6 = normalize(((fF[2] - (tilt.x * fF[0])) - (tilt.y * fF[1])));
            meanW = smoothstep(0.4, 3.0, (F_14.area / (cell_3 * cell_3)));
        }
    }
    vec3 _e136 = n_6;
    e_9.n = _e136;
    float _e138 = gc.x;
    float _e142 = gc.y;
    vec3 g3_ = ((_e138 * fF[0]) + (_e142 * fF[1]));
    vec3 _e147 = n_6;
    vec3 _e148 = n_6;
    e_9.g = normalize((g3_ - (_e147 * dot(g3_, _e148))));
    float _e154 = invD;
    e_9.invD = _e154;
    float _e158 = _group_0_binding_0_fs.uDepthNm;
    e_9.hNm = _e158;
    float _e162 = _group_0_binding_0_fs.uNc;
    e_9.nc = _e162;
    float _e166 = _group_0_binding_0_fs.uSigS;
    e_9.sigS = _e166;
    e_9.tauF = 0.0;
    float _e172 = _group_0_binding_0_fs.uFanQ;
    e_9.fanQ = _e172;
    float _e174 = sigTh;
    e_9.sigTheta = _e174;
    float _e178 = _group_0_binding_0_fs.uSigFrel;
    e_9.sigFrel = _e178;
    float _e183 = _group_0_binding_0_fs.uFoil.w;
    float _e190 = sq((0.242 / max((_e183 * 1000.0), 1.0)));
    int _e193 = _group_0_binding_0_fs.uFoilType;
    e_9.iso2_ = ((_e193 == 2) ? _e190 : 0.0);
    int _e206 = _group_0_binding_0_fs.uFoilType;
    e_9.w = ((_e206 >= 3) ? 0.0 : clamp((0.92 * mottle), 0.0, 1.0));
    e_9.fam = 0.0;
    Elem _e213 = e_9;
    return _e213;
}

void holoMain() {
    vec2 sB = vec2(0.0);
    vec2 sC = vec2(0.0);
    mat2x2 SgB = mat2x2(0.0);
    mat2x2 SgC = mat2x2(0.0);
    vec2 sM = vec2(0.0);
    mat2x2 SgM = mat2x2(0.0);
    vec2 qK_1 = vec2(0.0);
    float hHit_1 = 0.0;
    float nVar = 0.0;
    float wFo = 0.0;
    float mF = 0.0;
    float qF = 0.0;
    float mP = 0.0;
    float qP = 0.0;
    int k_21 = 0;
    float sF = 0.0;
    float vF = 0.0;
    float sP_2 = 0.0;
    float vP = 0.0;
    float voidF = 0.0;
    float C = 0.0;
    vec2 sPap = vec2(0.0);
    mat2x2 SPap = mat2x2(0.0);
    Paper Pc = Paper(vec2(0.0), mat2x2(0.0), 0.0, 0.0, 0.0, 0.0, 0.0);
    float meanW_1 = 0.0;
    vec3 Lpap = vec3(0.0);
    vec3 Lc = vec3(0.0);
    vec3 Lz = vec3(0.0);
    vec3 Lo = vec3(0.0);
    vec3 Ed = vec3(0.0);
    int k_22 = 0;
    bool lit = false;
    vec3 ord = vec3(0.0);
    vec3 zer = vec3(0.0);
    bool local_34 = false;
    vec3 L_5 = vec3(0.0);
    vec3 X_6 = vWorldPos;
    vec3 _e4 = _group_0_binding_0_fs.cameraPosition;
    vec3 V_19 = normalize((_e4 - X_6));
    vec3 _e8 = vT;
    vec3 T_9 = normalize(_e8);
    vec3 _e11 = vB;
    vec3 B_10 = normalize(_e11);
    vec3 _e14 = vN;
    vec3 N_12 = normalize(_e14);
    vec2 _e17 = vUv;
    vec2 _e20 = _group_0_binding_0_fs.uCardSizeMm;
    vec2 p0_1 = (_e17 * _e20);
    vec2 _e24 = vUv;
    vec2 _e26 = vUv;
    vec2 _e27 = dFdx(_e26);
    vec2 _e29 = vUv;
    vec2 _e30 = vfxDFdy(_e29);
    vec3 _e32 = printTint(_e24, _e27, -(_e30));
    gPrint = _e32;
    Footprint _e33 = footprintOf(p0_1);
    float pxMm_2 = (2.5066283 * sqrt(max((_e33.sMaj * _e33.sMin), 1e-14)));
    ivec2 _e46 = _group_0_binding_0_fs.uWaveBoard;
    wavesSlope(_e46, p0_1, _e33, sB, SgB);
    bumpSlope(p0_1, _e33, sM, SgM);
    vec2 _e49 = sB;
    vec2 _e50 = bowSlope(p0_1);
    sB = (_e49 + _e50);
    float _e52 = keySn(X_6, V_19, N_12);
    vec2 _e53 = sB;
    mat3x3 _e54 = frameFromSlope(T_9, B_10, N_12, _e53);
    mat2x2 _e57 = embKeyKernels(X_6, V_19, T_9, B_10, _e54[2], _e52, qK_1);
    Wear _e58 = wearAt(p0_1, _e33);
    float burnish = (_e58.alphaAdd / 0.12);
    vec3 Vt_2 = vec3(dot(V_19, _e54[0]), dot(V_19, _e54[1]), dot(V_19, _e54[2]));
    float _e69 = logoLod(_e33);
    vec2 _e71 = reliefParallax(p0_1, Vt_2, _e69, hHit_1);
    int _e74 = _group_0_binding_0_fs.uRelProfile;
    bool dome = (_e74 == 2);
    LogoS _e77 = logoSample(_e71, _e33, dome);
    vec3 _e80 = reliefProfile(_e77.d, _e77.u);
    float gL_2 = length(_e77.g);
    vec2 n1_1 = ((gL_2 > 1e-5) ? (_e77.g / vec2(gL_2)) : vec2(1.0, 0.0));
    float _e95 = _group_0_binding_0_fs.uLogoMap.z;
    float _e98 = _group_0_binding_0_fs.uLogoW;
    float texelMm_2 = (_e95 * _e98);
    float _e100 = sigmaAlong(_e33, n1_1);
    float _e101 = sq(_e100);
    float _e104 = sq((0.3 * texelMm_2));
    float sd = sqrt((_e101 + _e104));
    float _e111 = _group_0_binding_0_fs.uRelief.y;
    float _e115 = _group_0_binding_0_fs.uFoil.x;
    float _e122 = foilEdgeNoise(_e71, pxMm_2, nVar);
    float dEdge = ((_e111 * (1.0 - clamp(_e115, 0.0, 1.0))) + _e122);
    float _e124 = nVar;
    float sN = sqrt((_e124 + 1e-8));
    bool loop_init_31 = true;
    while(true) {
        if (!loop_init_31) {
            int _e214 = k_21;
            k_21 = (_e214 + 1);
        }
        loop_init_31 = false;
        int _e140 = k_21;
        if ((_e140 < 4)) {
        } else {
            break;
        }
        {
            int _e143 = k_21;
            int _e146 = _group_0_binding_0_fs.uGhB;
            if ((_e143 >= _e146)) {
                break;
            }
            int _e148 = k_21;
            int _e155 = k_21;
            int _e159 = _group_0_binding_0_fs.uGhB;
            float x_13 = ((_e159 >= 4) ? GH4X[_e155] : ((_e148 == 0) ? -1.0 : 1.0));
            int _e164 = k_21;
            int _e168 = _group_0_binding_0_fs.uGhB;
            float w_5 = ((_e168 >= 4) ? GH4W[_e164] : 0.5);
            float dk = (_e77.d + (sd * x_13));
            vec3 _e177 = reliefProfile(dk, _e77.u);
            float sl = (_e177.y * gL_2);
            float _e187 = gaussCdf(((dk - dEdge) / max((sN + (0.35 * sd)), 1e-5)));
            float _e188 = wFo;
            wFo = (_e188 + (w_5 * _e187));
            float _e191 = mF;
            mF = (_e191 + ((w_5 * _e187) * sl));
            float _e195 = qF;
            qF = (_e195 + (((w_5 * _e187) * sl) * sl));
            float _e200 = mP;
            mP = (_e200 + ((w_5 * (1.0 - _e187)) * sl));
            float _e206 = qP;
            qP = (_e206 + (((w_5 * (1.0 - _e187)) * sl) * sl));
        }
    }
    float _e216 = wFo;
    float wPa = (1.0 - _e216);
    float _e219 = mF;
    float _e220 = wFo;
    sF = (_e219 / max(_e220, 1e-6));
    float _e225 = qF;
    float _e226 = wFo;
    float _e230 = sF;
    float _e231 = sF;
    vF = max(((_e225 / max(_e226, 1e-6)) - (_e230 * _e231)), 0.0);
    float _e237 = mP;
    sP_2 = (_e237 / max(wPa, 1e-6));
    float _e242 = qP;
    float _e246 = sP_2;
    float _e247 = sP_2;
    vP = max(((_e242 / max(wPa, 1e-6)) - (_e246 * _e247)), 0.0);
    float _e253 = wFo;
    if ((_e253 < 0.0001)) {
        sF = (_e80.y * gL_2);
        vF = 0.0;
    }
    if ((wPa < 0.0001)) {
        sP_2 = (_e80.y * gL_2);
        vP = 0.0;
    }
    vec2 sDome = (_e80.z * _e77.gu);
    mat2x2 _e267 = outer2_(n1_1, n1_1);
    Paper _e268 = paperAt(_e71, _e33);
    float _e274 = _group_0_binding_0_fs.uFoil.y;
    if ((_e274 > 0.0)) {
        float _e280 = _group_0_binding_0_fs.uFoil.y;
        float _e284 = _group_0_binding_0_fs.uFoil.y;
        float _e293 = gaussCdf((((-2.2 + (0.6 * _e284)) - _e268.hl) / 0.3));
        voidF = (_e280 * _e293);
    }
    int _e299 = _group_0_binding_0_fs.uLogoOn;
    if ((_e299 != 0)) {
        float _e305 = nVar;
        float _e311 = gaussCdf(((_e77.d - dEdge) / sqrt((((sd * sd) + _e305) + 1e-10))));
        float _e312 = voidF;
        C = (_e311 * (1.0 - _e312));
    }
    float _e316 = sP_2;
    vec2 sRelP = ((_e316 * n1_1) + sDome);
    float _e319 = sF;
    vec2 sRelF = ((_e319 * n1_1) + sDome);
    float _e325 = _group_0_binding_0_fs.uRelief.w;
    int _e336 = _group_0_binding_0_fs.uLogoOn;
    float cal = ((_e336 == 0) ? 1.0 : (1.0 - (0.35 * smoothstep(-(_e325), 0.0, _e77.d))));
    vec2 _e341 = sB;
    sPap = ((_e341 + sRelP) + (cal * _e268.s));
    mat2x2 _e347 = SgB;
    float _e348 = vP;
    SPap = ((_e347 + (_e348 * _e267)) + ((cal * cal) * _e268.S));
    int _e358 = _group_0_binding_0_fs.uPaperBump;
    if ((_e358 == 1)) {
        vec2 _e361 = sPap;
        vec2 _e362 = sM;
        sPap = (_e361 + _e362);
        mat2x2 _e364 = SPap;
        mat2x2 _e365 = SgM;
        SPap = (_e364 + _e365);
    }
    vec2 _e367 = sB;
    mat3x3 _e369 = frameFromSlope(T_9, B_10, N_12, (_e367 + sRelP));
    vec2 _e370 = sPap;
    mat3x3 _e371 = frameFromSlope(T_9, B_10, N_12, _e370);
    float _e375 = _group_0_binding_0_fs.uFoil.z;
    float show = (0.5 * _e375);
    vec2 _e378 = sB;
    float _e385 = _group_0_binding_0_fs.uFoilBump;
    vec2 _e386 = sM;
    vec2 sFoil = (((_e378 + sRelF) + (show * _e268.s)) + (_e385 * _e386));
    mat2x2 _e389 = SgB;
    float _e390 = vF;
    float _e399 = _group_0_binding_0_fs.uFoilBump;
    float _e402 = _group_0_binding_0_fs.uFoilBump;
    mat2x2 _e404 = SgM;
    mat2x2 SFoil = (((_e389 + (_e390 * _e267)) + ((show * show) * _e268.S)) + ((_e399 * _e402) * _e404));
    mat3x3 _e407 = frameFromSlope(T_9, B_10, N_12, sFoil);
    mat2x2 ScFoil = (_e57 + ((_e52 * _e52) * SFoil));
    float sig2F = (SFoil[0].x + SFoil[1].y);
    float _e418 = SPap[0][0];
    float _e421 = SPap[1][1];
    float sig2P = (_e418 + _e421);
    float _e425 = _group_0_binding_0_fs.uCoatAlpha;
    float alphaF = (_e425 + _e58.alphaAdd);
    float albP = (_e268.a * (1.0 - (0.06 * burnish)));
    float sheenP = (1.0 + (0.8 * burnish));
    float hP = _e80.x;
    float _e440 = reliefAO(_e77.d, hP);
    Pc = _e268;
    vec2 _e443 = Pc.s;
    Pc.s = (_e443 * cal);
    mat2x2 _e446 = Pc.S;
    Pc.S = (_e446 * (cal * cal));
    float _e450 = Pc.hl;
    Pc.hl = (_e450 * cal);
    Elem _e454 = embossElem(_e71, _e33, _e407, _e58.mottle, meanW_1);
    float _e458 = _group_0_binding_0_fs.uNc;
    vec3 _e459 = refractIn(V_19, _e407[2], _e458);
    float coIn_9 = dot(_e407[2], _e459);
    bool loop_init_32 = true;
    while(true) {
        if (!loop_init_32) {
            int _e707 = k_22;
            k_22 = (_e707 + 1);
        }
        loop_init_32 = false;
        int _e479 = k_22;
        if ((_e479 < MAX_LIGHTS)) {
        } else {
            break;
        }
        {
            int _e484 = k_22;
            int i_7 = _group_0_binding_0_fs.uLightOrder[_e484];
            if ((i_7 < 0)) {
                break;
            }
            vec3 _e492 = _group_0_binding_0_fs.uLightPos[i_7];
            vec3 dL_1 = (_e492 - X_6);
            float dist_1 = max(length(dL_1), 0.0001);
            vec3 Lw = (dL_1 / vec3(dist_1));
            vec3 Lt_1 = vec3(dot(Lw, _e54[0]), dot(Lw, _e54[1]), dot(Lw, _e54[2]));
            vec3 _e509 = _group_0_binding_0_fs.uLightU[i_7];
            vec3 _e514 = _group_0_binding_0_fs.uLightW[i_7];
            float _e522 = _group_0_binding_0_fs.uLightRadius[i_7];
            int _e527 = _group_0_binding_0_fs.uLightType[i_7];
            float rA = ((_e527 == 1) ? (_e522 / dist_1) : (sqrt((length(_e509) * length(_e514))) / dist_1));
            float _e531 = reliefShadow(_e71, hP, Lt_1, rA, _e69);
            lit = false;
            float _e534 = C;
            if ((_e534 < 0.9999)) {
                GLight _e540 = lightSummary(i_7, X_6, V_19, _e369[0], _e369[1], _e369[2]);
                if ((_e540.A > 0.0)) {
                    vec3 _e544 = Lpap;
                    Paper _e547 = Pc;
                    vec3 _e548 = paperDirect(_e540, X_6, V_19, _e369[2], _e371[2], _e547, sig2P, _e531, albP, sheenP);
                    Lpap = (_e544 + _e548);
                    vec3 _e550 = Ed;
                    Ed = (_e550 + ((_e540.rad * _e540.A) * _e540.rgb));
                    lit = true;
                }
            }
            float _e558 = C;
            if ((_e558 > 0.0001)) {
                GLight _e564 = lightSummary(i_7, X_6, V_19, _e407[0], _e407[1], _e407[2]);
                if ((_e564.A <= 0.0)) {
                    continue;
                }
                bool _e568 = lit;
                if (!(_e568)) {
                    vec3 _e570 = Ed;
                    Ed = (_e570 + ((_e564.rad * _e564.A) * _e564.rgb));
                }
                float _e579 = coatT(_e407[2], _e564.L, V_19);
                float _e584 = _group_0_binding_0_fs.uNc;
                vec3 _e585 = refractIn(_e564.L, _e407[2], _e584);
                vec4 _e587 = etaOrdFor(i_7, _e454.fam);
                vec3 _e591 = specProject(vec4(1.0), _e564.spd);
                vec4 _e599 = _group_0_binding_0_fs.uEtaMir[i_7];
                vec4 _e600 = mirrorF1_(_e454.hNm, _e454.nc, dot(_e407[2], _e585), coIn_9, _e599);
                vec3 _e602 = specProject(_e600, _e564.spd);
                vec3 mir = mix(_e591, _e602, _e454.w);
                ord = vec3(0.0);
                zer = vec3(0.0);
                if ((_e454.w > 0.0)) {
                    float _e615 = meanW_1;
                    local_34 = (_e615 < 1.0);
                } else {
                    local_34 = false;
                }
                bool _e619 = local_34;
                if (_e619) {
                    if ((_e564.kind == 2)) {
                        int _e625 = _group_0_binding_0_fs.uFoilType;
                        if ((_e625 == 2)) {
                            vec3 _e630 = elemOrders(_e564, _e585, _e459, _e454, ScFoil, _e407[0], _e407[1], _e579, _e587);
                            ord = _e630;
                        } else {
                            vec3 _e633 = elemOrdersRect(_e564, V_19, _e454, ScFoil, _e407[0], _e407[1], _e579, _e587);
                            ord = _e633;
                        }
                    } else {
                        vec3 _e636 = elemOrders(_e564, _e585, _e459, _e454, ScFoil, _e407[0], _e407[1], _e579, _e587);
                        ord = _e636;
                    }
                }
                float _e637 = meanW_1;
                if ((_e637 > 0.0)) {
                    float sigQ_2 = sqrt((0.5 * (ScFoil[0].x + ScFoil[1].y)));
                    float _e654 = _group_0_binding_0_fs.uInvD;
                    float _e657 = _group_0_binding_0_fs.uSigFrel;
                    float _e662 = _group_0_binding_0_fs.uDepthNm;
                    float _e665 = _group_0_binding_0_fs.uNc;
                    vec4 _e668 = etaOrdFor(i_7, 1.0);
                    vec3 _e669 = ringKernel(_e564, _e585, _e459, _e407[2], _e407[0], _e407[1], _e654, (_e657 + 0.017), sigQ_2, _e662, _e665, 0.012, _e579, _e668);
                    vec3 ring = (_e454.w * _e669);
                    vec3 _e671 = ord;
                    float _e672 = meanW_1;
                    ord = mix(_e671, ring, _e672);
                }
                if ((_e564.kind == 2)) {
                    vec3 _e681 = elemMirrorRect(_e564, X_6, V_19, _e454, ScFoil, _e407[0], _e407[1], _e407[2], 1.0, _e579, mir);
                    zer = _e681;
                } else {
                    vec3 _e684 = elemMirror(_e564, _e585, _e459, _e454, ScFoil, _e407[0], _e407[1], _e579, mir);
                    zer = _e684;
                }
                vec3 _e685 = Lc;
                vec3 _e688 = coatDirect(_e564, X_6, V_19, _e407[2], alphaF, _e58.gloss, sig2F);
                Lc = (_e685 + (_e531 * _e688));
                int _e691 = k_22;
                if ((_e691 < DISCRETE_LIGHTS)) {
                    vec3 _e694 = Lc;
                    vec3 _e695 = scratchLobe(_e564, V_19, _e407, _e71, _e33, ScFoil);
                    Lc = (_e694 + (_e531 * _e695));
                }
                vec3 _e698 = Lz;
                vec3 _e699 = zer;
                Lz = (_e698 + (_e531 * _e699));
                vec3 _e702 = Lo;
                vec3 _e703 = ord;
                Lo = (_e702 + (_e531 * _e703));
            }
        }
    }
    vec3 _e710 = envIrradiance(_e369[2]);
    float _e711 = C;
    if ((_e711 < 0.9999)) {
        vec3 _e714 = Lpap;
        vec3 _e716 = paperEnv(V_19, _e371[2], sig2P, _e440, albP, sheenP);
        Lpap = (_e714 + _e716);
    }
    float _e718 = C;
    if ((_e718 > 0.0001)) {
        float aoF = mix(1.0, _e440, 0.6);
        vec3 _e724 = Lc;
        float _e726 = sq(alphaF);
        vec3 _e730 = coatEnv(V_19, _e407[2], sqrt((_e726 + sig2F)), _e58.gloss);
        Lc = (_e724 + (aoF * _e730));
        vec3 _e736 = specProject(vec4(1.0), 0);
        vec4 _e741 = _group_0_binding_0_fs.uEtaEnv;
        vec4 _e742 = mirrorF1_(_e454.hNm, _e454.nc, coIn_9, coIn_9, _e741);
        vec3 _e744 = specProject(_e742, 0);
        vec3 mirEnv = mix(_e736, _e744, _e454.w);
        vec3 _e747 = Lz;
        vec3 _e749 = envMirror(V_19, _e459, _e454, _e407[2], ScFoil, mirEnv);
        Lz = (_e747 + (aoF * _e749));
        if ((_e454.w > 0.0)) {
            vec3 _e755 = Lo;
            float _e756 = meanW_1;
            vec3 _e762 = envDiffraction(V_19, _e454, ScFoil, _e407[0], _e407[1]);
            Lo = (_e755 + ((aoF * (1.0 - _e756)) * _e762));
        }
    }
    vec3 _e765 = Lc;
    vec3 _e766 = Lz;
    vec3 _e768 = Lo;
    vec3 Lfoil = ((_e765 + _e766) + _e768);
    vec3 _e770 = Lpap;
    float _e771 = C;
    vec3 _e773 = Ed;
    vec3 _e776 = dustRadiance((_e773 + _e710), V_19, _e54[2]);
    L_5 = mix(mix(_e770, Lfoil, _e771), _e776, _e58.dust);
    vec3 _e780 = L_5;
    float _e783 = _group_0_binding_0_fs.uEmbExposure;
    L_5 = (_e780 * _e783);
    vec3 _e786 = L_5;
    vec4 _e787 = encodeCardCovered(_e786);
    fragColor = _e787;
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
