// Generated from holo.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "607b6a66b3190435";

export const glsl = {
    zero: `#version 300 es

precision highp float;
precision highp int;

layout(location = 0) out vec4 _fs2p_location0;

void main() {
    _fs2p_location0 = vec4(0.0);
    return;
}

`,
    decode: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    int uRowOffset;
    float uTargetH;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D uBytes;

layout(location = 0) out vec4 _fs2p_location0;

float decodeFloat24_(vec3 c) {
    vec3 b = floor(((c * 255.0) + vec3(0.5)));
    float e = (b.x - (128.0 * floor((b.x / 128.0))));
    if ((e < 0.5)) {
        return 0.0;
    }
    float v = ((1.0 + (((b.y * 256.0) + b.z) / 65536.0)) * exp2((e - 63.0)));
    return ((b.x >= 128.0) ? -(v) : v);
}

float value(int x, int y) {
    int h = int(uvec2(textureSize(uBytes, 0).xy).y);
    vec4 _e13 = vfxTexelFetch(uBytes, ivec2(x, ((h - 1) - y)), 0);
    float _e15 = decodeFloat24_(_e13.xyz);
    return _e15;
}

void main() {
    vec4 pos = vfxFragCoord();
    float _e4 = _group_0_binding_0_fs.uTargetH;
    ivec2 t = ivec2(vec2(pos.x, (_e4 - pos.y)));
    int _e12 = _group_0_binding_0_fs.uRowOffset;
    int y_1 = (t.y + _e12);
    float _e17 = value((3 * t.x), y_1);
    float _e23 = value(((3 * t.x) + 1), y_1);
    float _e29 = value(((3 * t.x) + 2), y_1);
    _fs2p_location0 = vec4(_e17, _e23, _e29, 1.0);
    return;
}

`,
    decodeRgba: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    int uRowOffset;
    float uTargetH;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D uBytes;

layout(location = 0) out vec4 _fs2p_location0;

float decodeFloat24_(vec3 c) {
    vec3 b = floor(((c * 255.0) + vec3(0.5)));
    float e = (b.x - (128.0 * floor((b.x / 128.0))));
    if ((e < 0.5)) {
        return 0.0;
    }
    float v = ((1.0 + (((b.y * 256.0) + b.z) / 65536.0)) * exp2((e - 63.0)));
    return ((b.x >= 128.0) ? -(v) : v);
}

float value(int x, int y) {
    int h = int(uvec2(textureSize(uBytes, 0).xy).y);
    vec4 _e13 = vfxTexelFetch(uBytes, ivec2(x, ((h - 1) - y)), 0);
    float _e15 = decodeFloat24_(_e13.xyz);
    return _e15;
}

void main() {
    vec4 pos = vfxFragCoord();
    float _e4 = _group_0_binding_0_fs.uTargetH;
    ivec2 t = ivec2(vec2(pos.x, (_e4 - pos.y)));
    int _e12 = _group_0_binding_0_fs.uRowOffset;
    int y_1 = (t.y + _e12);
    float _e17 = value((4 * t.x), y_1);
    float _e23 = value(((4 * t.x) + 1), y_1);
    float _e29 = value(((4 * t.x) + 2), y_1);
    float _e35 = value(((4 * t.x) + 3), y_1);
    _fs2p_location0 = vec4(_e17, _e23, _e29, _e35);
    return;
}

`,
    envPrefilter: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }

struct Uniforms {
    float uRims;
    float uFill;
    float uScrim;
    float uCameraSide;
    float uCameraTexture;
    float uBehind;
    vec4 uBlobs[5];
    float uBlobNorm;
};
const float ENV_DEG = 0.017453292;
const float ENV_EDGE = 0.05235988;
const float ENV_SIZE_F = 128.0;
const float ENV_MAX_LOD = 6.0;
const int SAMPLES = 192;

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

layout(location = 0) out vec4 _fs2p_location0;

float envPanel(vec3 d, float th, float ph, float hu, float hw, inout vec2 ang) {
    vec3 c = vec3((sin(th) * cos(ph)), (sin(th) * sin(ph)), cos(th));
    vec3 er = vec3((cos(th) * cos(ph)), (cos(th) * sin(ph)), -(sin(th)));
    vec3 et = vec3(-(sin(ph)), cos(ph), 0.0);
    float z = dot(d, c);
    ang = vec2(1000.0);
    if ((z <= 1e-6)) {
        return 0.0;
    }
    ang = atan((vec2(dot(d, er), dot(d, et)) / vec2(z)));
    float _e42 = ang.x;
    float mu = (1.0 - smoothstep(0.0, 1.0, ((abs(_e42) - (hu - 0.02617994)) / (2.0 * 0.02617994))));
    float _e55 = ang.y;
    float mw = (1.0 - smoothstep(0.0, 1.0, ((abs(_e55) - (hw - 0.02617994)) / (2.0 * 0.02617994))));
    return (mu * mw);
}

float envCameraSide(vec3 d_1) {
    float B = 0.0;
    int k = 0;
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e33 = k;
            k = (_e33 + 1);
        }
        loop_init = false;
        int _e5 = k;
        if ((_e5 < 5)) {
        } else {
            break;
        }
        {
            int _e10 = k;
            vec4 _e12 = _group_0_binding_0_fs.uBlobs[_e10];
            int _e21 = k;
            float _e24 = _group_0_binding_0_fs.uBlobs[_e21].w;
            float a_1 = (acos(clamp(dot(d_1, _e12.xyz), -1.0, 1.0)) / _e24);
            float _e26 = B;
            B = max(_e26, exp(((-0.5 * a_1) * a_1)));
        }
    }
    float _e35 = B;
    float _e42 = _group_0_binding_0_fs.uBlobNorm;
    return ((0.5 + (4.5 * _e35)) / _e42);
}

float envStudio(vec3 d_2) {
    vec2 a = vec2(0.0);
    float m = 0.0;
    float cover = 0.0;
    float L = 0.0;
    float _e11 = envPanel(d_2, 1.3613569, 0.0, 0.04363323, 0.5235988, a);
    m = _e11;
    float _e12 = cover;
    float _e13 = m;
    cover = (_e12 + _e13);
    float _e15 = L;
    float _e18 = _group_0_binding_0_fs.uRims;
    float _e19 = m;
    L = (_e15 + (_e18 * _e19));
    float _e26 = envPanel(d_2, 1.3613569, 3.1415927, 0.04363323, 0.5235988, a);
    m = _e26;
    float _e27 = cover;
    float _e28 = m;
    cover = (_e27 + _e28);
    float _e30 = L;
    float _e33 = _group_0_binding_0_fs.uRims;
    float _e34 = m;
    L = (_e30 + (_e33 * _e34));
    float _e41 = envPanel(d_2, 1.0821041, 1.5707964, 0.5235988, 0.5235988, a);
    m = _e41;
    float _e42 = m;
    if ((_e42 > 0.0)) {
        vec2 _e45 = a;
        vec2 s = (_e45 / vec2(0.5235988));
        float _e49 = cover;
        float _e50 = m;
        cover = (_e49 + _e50);
        float _e52 = L;
        float _e55 = _group_0_binding_0_fs.uFill;
        float _e56 = m;
        L = (_e52 + ((_e55 * _e56) * (1.0 + (0.15 * (1.0 - min(dot(s, s), 1.0))))));
    }
    float _e73 = envPanel(d_2, 0.34906584, 1.5707964, 0.17453292, 0.43633232, a);
    m = _e73;
    float _e74 = m;
    if ((_e74 > 0.0)) {
        float _e77 = cover;
        float _e78 = m;
        cover = (_e77 + _e78);
        float _e80 = L;
        float _e83 = _group_0_binding_0_fs.uScrim;
        float _e84 = m;
        float _e87 = a.x;
        L = (_e80 + ((_e83 * _e84) * (0.75 + (0.25 * clamp((_e87 / 0.17453292), -1.0, 1.0)))));
    }
    float _e99 = L;
    float _e102 = _group_0_binding_0_fs.uCameraSide;
    float _e103 = envCameraSide(d_2);
    float _e106 = _group_0_binding_0_fs.uCameraTexture;
    float _e110 = cover;
    float front = (_e99 + ((_e102 * mix(1.0, _e103, _e106)) * max((1.0 - _e110), 0.0)));
    float _e119 = _group_0_binding_0_fs.uBehind;
    return mix(_e119, front, smoothstep(-0.002, 0.002, d_2.z));
}

vec2 octEncode(vec3 d_in) {
    vec3 d_3 = (d_in / vec3(((abs(d_in.x) + abs(d_in.y)) + abs(d_in.z))));
    vec2 s_1 = vec2(((d_3.x >= 0.0) ? 1.0 : -1.0), ((d_3.y >= 0.0) ? 1.0 : -1.0));
    vec2 e = ((d_3.z >= 0.0) ? d_3.xy : ((vec2(1.0) - abs(d_3.yx)) * s_1));
    return ((e * 0.5) + vec2(0.5));
}

vec3 octDecode(vec2 uv) {
    vec3 n = vec3(0.0);
    vec2 f = ((uv * 2.0) - vec2(1.0));
    n = vec3(f, ((1.0 - abs(f.x)) - abs(f.y)));
    float _e16 = n.z;
    float t = max(-(_e16), 0.0);
    float _e21 = n.x;
    float _e24 = n.x;
    n.x = (_e21 + ((_e24 >= 0.0) ? -(t) : t));
    float _e30 = n.y;
    float _e33 = n.y;
    n.y = (_e30 + ((_e33 >= 0.0) ? -(t) : t));
    vec3 _e38 = n;
    return normalize(_e38);
}

vec2 hammersley(int i_1, int n_1) {
    uint b = 0u;
    b = uint(i_1);
    uint _e4 = b;
    uint _e7 = b;
    b = ((_e4 << 16u) | (_e7 >> 16u));
    uint _e11 = b;
    uint _e16 = b;
    b = (((_e11 & 1431655765u) << 1u) | ((_e16 & 2863311530u) >> 1u));
    uint _e22 = b;
    uint _e27 = b;
    b = (((_e22 & 858993459u) << 2u) | ((_e27 & 3435973836u) >> 2u));
    uint _e33 = b;
    uint _e38 = b;
    b = (((_e33 & 252645135u) << 4u) | ((_e38 & 4042322160u) >> 4u));
    uint _e44 = b;
    uint _e49 = b;
    b = (((_e44 & 16711935u) << 8u) | ((_e49 & 4278255360u) >> 8u));
    uint _e58 = b;
    return vec2((float(i_1) / float(n_1)), (float(_e58) * 2.3283064e-10));
}

void main() {
    vec4 pos = vfxFragCoord();
    float sum = 0.0;
    float wsum = 0.0;
    int i = 0;
    vec2 fc = vec2(pos.x, (896.0 - pos.y));
    float tile = floor((fc.y / ENV_SIZE_F));
    vec2 uv_1 = (vec2(fc.x, (fc.y - (tile * ENV_SIZE_F))) / vec2(128.0));
    vec3 _e19 = octDecode(uv_1);
    if ((tile < 0.5)) {
        vec3 _e27 = octDecode((uv_1 + vec2(-(0.001953125), -(0.001953125))));
        float _e28 = envStudio(_e27);
        vec3 _e32 = octDecode((uv_1 + vec2(0.001953125, -(0.001953125))));
        float _e33 = envStudio(_e32);
        vec3 _e38 = octDecode((uv_1 + vec2(-(0.001953125), 0.001953125)));
        float _e39 = envStudio(_e38);
        vec3 _e43 = octDecode((uv_1 + vec2(0.001953125, 0.001953125)));
        float _e44 = envStudio(_e43);
        float L_1 = (0.25 * (((_e28 + _e33) + _e39) + _e44));
        _fs2p_location0 = vec4(vec3(L_1), 1.0);
        return;
    }
    float r = (1.0 - sqrt(max((1.0 - (tile / ENV_MAX_LOD)), 0.0)));
    float a_2 = max((r * r), 0.0001);
    vec3 up = ((abs(_e19.z) < 0.999) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0));
    vec3 tx = normalize(cross(up, _e19));
    vec3 ty = cross(_e19, tx);
    bool loop_init_1 = true;
    while(true) {
        if (!loop_init_1) {
            int _e132 = i;
            i = (_e132 + 1);
        }
        loop_init_1 = false;
        int _e85 = i;
        if ((_e85 < SAMPLES)) {
        } else {
            break;
        }
        {
            int _e88 = i;
            vec2 _e90 = hammersley(_e88, SAMPLES);
            float phi = (6.2831855 * _e90.y);
            float ct = sqrt(((1.0 - _e90.x) / (1.0 + (((a_2 * a_2) - 1.0) * _e90.x))));
            float st = sqrt((1.0 - (ct * ct)));
            vec3 hv = normalize((((tx * (st * cos(phi))) + (ty * (st * sin(phi)))) + (_e19 * ct)));
            vec3 l = reflect(-(_e19), hv);
            float nl = dot(_e19, l);
            if ((nl <= 0.0)) {
                continue;
            }
            float _e125 = sum;
            float _e126 = envStudio(l);
            sum = (_e125 + (_e126 * nl));
            float _e129 = wsum;
            wsum = (_e129 + nl);
        }
    }
    float _e134 = sum;
    float _e135 = wsum;
    _fs2p_location0 = vec4(vec3((_e134 / max(_e135, 1e-6))), 1.0);
    return;
}

`,
    cardBase: { vert: `#version 300 es

precision highp float;
precision highp int;

struct Uniforms {
    vec4 srcRectUv;
    vec2 uCardWorldMm;
    mat3x3 uVisRot;
    mat4x4 uViewProj;
    int uPersp;
};
struct BaseOut {
    vec4 position;
    vec2 uv;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

layout(location = 0) in vec2 _p2vs_location0;
smooth out vec2 _vs2fs_location0;

vec2 upUv(vec2 uv) {
    return vec2(uv.x, (1.0 - uv.y));
}

vec2 upGrad(vec2 g) {
    return vec2(g.x, -(g.y));
}

void vfxVertexMain() {
    vec2 position = _p2vs_location0;
    BaseOut o = BaseOut(vec4(0.0), vec2(0.0));
    vec2 uv_1 = ((position * 0.5) + vec2(0.5));
    vec2 _e11 = _group_0_binding_0_vs.uCardWorldMm;
    vec3 local = vec3((((uv_1 - vec2(0.5)) * _e11) * 0.001), 0.0);
    mat4x4 _e19 = _group_0_binding_0_vs.uViewProj;
    mat3x3 _e22 = _group_0_binding_0_vs.uVisRot;
    vec4 clip = (_e19 * vec4((_e22 * local), 1.0));
    int _e42 = _group_0_binding_0_vs.uPersp;
    o.position = ((_e42 == 1) ? vec4(clip.xy, ((clip.z + clip.w) * 0.5), clip.w) : vec4(position, 0.0, 1.0));
    o.uv = uv_1;
    BaseOut _e47 = o;
    gl_Position = _e47.position;
    _vs2fs_location0 = _e47.uv;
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
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec2 uCardWorldMm;
    mat3x3 uVisRot;
    mat4x4 uViewProj;
    int uPersp;
};
struct BaseOut {
    vec4 position;
    vec2 uv;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec2 upUv(vec2 uv) {
    return vec2(uv.x, (1.0 - uv.y));
}

vec2 upGrad(vec2 g) {
    return vec2(g.x, -(g.y));
}

void main() {
    BaseOut i = BaseOut(vfxFragCoord(), _vs2fs_location0);
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec2 _e8 = upUv(i.uv);
    vec4 _e11 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e15 = vfxTexture(src, vec2((_e5.xy + (_e8 * _e11.zw))));
    _fs2p_location0 = _e15;
    return;
}

` },
    glareHalf: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    ivec2 uSrcSize;
    float uTargetH;
};
const float ENC_S = 0.25;
const vec3 LUMA_SRGB = vec3(0.2126, 0.7152, 0.0722);
const float W13_[36] = float[36](8.0, 8.0, 16.0, 16.0, 8.0, 8.0, 8.0, 40.0, 48.0, 48.0, 40.0, 8.0, 16.0, 48.0, 64.0, 64.0, 48.0, 16.0, 16.0, 48.0, 64.0, 64.0, 48.0, 16.0, 8.0, 40.0, 48.0, 48.0, 40.0, 8.0, 8.0, 8.0, 16.0, 16.0, 8.0, 8.0);

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D tSrc;

layout(location = 0) out vec4 _fs2p_location0;

float max3_(vec3 c) {
    return max(max(c.x, c.y), c.z);
}

vec3 sanitize(vec3 c_1) {
    uvec3 b = (floatBitsToUint(c_1) & uvec3(2147483647u));
    return mix(c_1, vec3(0.0), greaterThanEqual(b, uvec3(2139095040u)));
}

vec3 decodeTexel(ivec2 p) {
    bool local = false;
    vec3 c_2 = vec3(0.0);
    if (!(any(lessThan(p, ivec2(0))))) {
        ivec2 _e10 = _group_0_binding_0_fs.uSrcSize;
        local = any(greaterThanEqual(p, _e10));
    } else {
        local = true;
    }
    bool _e14 = local;
    if (_e14) {
        return vec3(0.0);
    }
    int _e22 = _group_0_binding_0_fs.uSrcSize.y;
    vec4 P = vfxTexelFetch(tSrc, ivec2(p.x, ((_e22 - 1) - p.y)), 0);
    float a = clamp(P.w, 0.0, 1.0);
    if ((a <= 1e-5)) {
        return vec3(0.0);
    }
    vec3 cu = (P.xyz / vec3(a));
    float _e42 = max3_(cu);
    c_2 = (cu / vec3((ENC_S * max((1.0 - max(_e42, 0.0)), 0.0001))));
    vec3 _e53 = c_2;
    vec3 _e54 = sanitize(_e53);
    c_2 = clamp(_e54, vec3(-10000.0), vec3(10000.0));
    vec3 _e60 = c_2;
    float Y = dot(_e60, LUMA_SRGB);
    vec3 _e63 = c_2;
    c_2 = (_e63 * ((Y > 10000.0) ? (10000.0 / Y) : ((Y < 0.0) ? 0.0 : 1.0)));
    vec3 _e75 = c_2;
    return (_e75 * a);
}

ivec2 fragUp(vec4 pos_1) {
    float _e4 = _group_0_binding_0_fs.uTargetH;
    return ivec2(vec2(pos_1.x, (_e4 - pos_1.y)));
}

void main() {
    vec4 pos = vfxFragCoord();
    vec3 s = vec3(0.0);
    int j = 0;
    int i = 0;
    ivec2 _e1 = fragUp(pos);
    ivec2 base = ((2 * _e1) - ivec2(2));
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e39 = j;
            j = (_e39 + 1);
        }
        loop_init = false;
        int _e12 = j;
        if ((_e12 < 6)) {
        } else {
            break;
        }
        {
            i = 0;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e36 = i;
                    i = (_e36 + 1);
                }
                loop_init_1 = false;
                int _e17 = i;
                if ((_e17 < 6)) {
                } else {
                    break;
                }
                {
                    vec3 _e20 = s;
                    int _e22 = j;
                    int _e25 = i;
                    int _e28 = i;
                    int _e29 = j;
                    vec3 _e32 = decodeTexel((base + ivec2(_e28, _e29)));
                    s = (_e20 + (W13_[((_e22 * 6) + _e25)] * _e32));
                }
            }
        }
    }
    vec3 _e41 = s;
    _fs2p_location0 = vec4((_e41 * 0.0009765625), 1.0);
    return;
}

`,
    glareQuarter: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    ivec2 uSrcSize;
    float uTargetH;
};
const float ENC_S = 0.25;
const vec3 LUMA_SRGB = vec3(0.2126, 0.7152, 0.0722);
const float W8_[8] = float[8](0.5, 1.5, 2.5, 3.5, 3.5, 2.5, 1.5, 0.5);

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D tSrc;

layout(location = 0) out vec4 _fs2p_location0;

float max3_(vec3 c) {
    return max(max(c.x, c.y), c.z);
}

vec3 sanitize(vec3 c_1) {
    uvec3 b = (floatBitsToUint(c_1) & uvec3(2147483647u));
    return mix(c_1, vec3(0.0), greaterThanEqual(b, uvec3(2139095040u)));
}

vec3 decodeTexel(ivec2 p) {
    bool local = false;
    vec3 c_2 = vec3(0.0);
    if (!(any(lessThan(p, ivec2(0))))) {
        ivec2 _e10 = _group_0_binding_0_fs.uSrcSize;
        local = any(greaterThanEqual(p, _e10));
    } else {
        local = true;
    }
    bool _e14 = local;
    if (_e14) {
        return vec3(0.0);
    }
    int _e22 = _group_0_binding_0_fs.uSrcSize.y;
    vec4 P = vfxTexelFetch(tSrc, ivec2(p.x, ((_e22 - 1) - p.y)), 0);
    float a = clamp(P.w, 0.0, 1.0);
    if ((a <= 1e-5)) {
        return vec3(0.0);
    }
    vec3 cu = (P.xyz / vec3(a));
    float _e42 = max3_(cu);
    c_2 = (cu / vec3((ENC_S * max((1.0 - max(_e42, 0.0)), 0.0001))));
    vec3 _e53 = c_2;
    vec3 _e54 = sanitize(_e53);
    c_2 = clamp(_e54, vec3(-10000.0), vec3(10000.0));
    vec3 _e60 = c_2;
    float Y = dot(_e60, LUMA_SRGB);
    vec3 _e63 = c_2;
    c_2 = (_e63 * ((Y > 10000.0) ? (10000.0 / Y) : ((Y < 0.0) ? 0.0 : 1.0)));
    vec3 _e75 = c_2;
    return (_e75 * a);
}

ivec2 fragUp(vec4 pos_1) {
    float _e4 = _group_0_binding_0_fs.uTargetH;
    return ivec2(vec2(pos_1.x, (_e4 - pos_1.y)));
}

void main() {
    vec4 pos = vfxFragCoord();
    vec3 s = vec3(0.0);
    int j = 0;
    vec3 row = vec3(0.0);
    int i = 0;
    ivec2 _e1 = fragUp(pos);
    ivec2 base = ((4 * _e1) - ivec2(2));
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e45 = j;
            j = (_e45 + 1);
        }
        loop_init = false;
        int _e12 = j;
        if ((_e12 < 8)) {
        } else {
            break;
        }
        {
            row = vec3(0.0);
            i = 0;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e35 = i;
                    i = (_e35 + 1);
                }
                loop_init_1 = false;
                int _e20 = i;
                if ((_e20 < 8)) {
                } else {
                    break;
                }
                {
                    vec3 _e23 = row;
                    int _e25 = i;
                    int _e27 = i;
                    int _e28 = j;
                    vec3 _e31 = decodeTexel((base + ivec2(_e27, _e28)));
                    row = (_e23 + (W8_[_e25] * _e31));
                }
            }
            vec3 _e37 = s;
            int _e39 = j;
            vec3 _e41 = row;
            s = (_e37 + (W8_[_e39] * _e41));
        }
    }
    vec3 _e47 = s;
    _fs2p_location0 = vec4((_e47 * 0.00390625), 1.0);
    return;
}

`,
    glareDown: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 uSrcTexel;
    vec2 uSrcMin;
    vec2 uSrcMax;
    float uK;
    float uTargetH;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D tSrc;

layout(location = 0) out vec4 _fs2p_location0;

vec2 upUv(vec2 uv) {
    return vec2(uv.x, (1.0 - uv.y));
}

vec2 upGrad(vec2 g) {
    return vec2(g.x, -(g.y));
}

vec3 tapSrc(vec2 uv_1) {
    vec2 _e5 = _group_0_binding_0_fs.uSrcMin;
    vec2 _e8 = _group_0_binding_0_fs.uSrcMax;
    vec2 _e10 = upUv(clamp(uv_1, _e5, _e8));
    vec4 _e12 = vfxTextureLod(tSrc, vec2(_e10), 0.0);
    return _e12.xyz;
}

void main() {
    vec4 pos = vfxFragCoord();
    float _e4 = _group_0_binding_0_fs.uTargetH;
    vec2 _e12 = _group_0_binding_0_fs.uSrcTexel;
    vec2 c = ((2.0 * vec2(pos.x, (_e4 - pos.y))) * _e12);
    vec2 t = _group_0_binding_0_fs.uSrcTexel;
    vec3 _e22 = tapSrc((c + (t * vec2(-2.0, 2.0))));
    vec3 _e28 = tapSrc((c + (t * vec2(0.0, 2.0))));
    vec3 _e34 = tapSrc((c + (t * vec2(2.0, 2.0))));
    vec3 _e40 = tapSrc((c + (t * vec2(-2.0, 0.0))));
    vec3 _e41 = tapSrc(c);
    vec3 _e47 = tapSrc((c + (t * vec2(2.0, 0.0))));
    vec3 _e53 = tapSrc((c + (t * vec2(-2.0, -2.0))));
    vec3 _e59 = tapSrc((c + (t * vec2(0.0, -2.0))));
    vec3 _e65 = tapSrc((c + (t * vec2(2.0, -2.0))));
    vec3 _e71 = tapSrc((c + (t * vec2(-1.0, 1.0))));
    vec3 _e77 = tapSrc((c + (t * vec2(1.0, 1.0))));
    vec3 _e83 = tapSrc((c + (t * vec2(-1.0, -1.0))));
    vec3 _e89 = tapSrc((c + (t * vec2(1.0, -1.0))));
    vec3 s = ((((_e41 * 0.125) + ((((_e22 + _e34) + _e53) + _e65) * 0.03125)) + ((((_e28 + _e40) + _e47) + _e59) * 0.0625)) + ((((_e71 + _e77) + _e83) + _e89) * 0.125));
    _fs2p_location0 = vec4(s, 1.0);
    return;
}

`,
    glareUp: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 uSrcTexel;
    vec2 uSrcMin;
    vec2 uSrcMax;
    float uK;
    float uTargetH;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D tSrc;

layout(location = 0) out vec4 _fs2p_location0;

vec2 upUv(vec2 uv) {
    return vec2(uv.x, (1.0 - uv.y));
}

vec2 upGrad(vec2 g) {
    return vec2(g.x, -(g.y));
}

vec3 tapSrc(vec2 uv_1) {
    vec2 _e5 = _group_0_binding_0_fs.uSrcMin;
    vec2 _e8 = _group_0_binding_0_fs.uSrcMax;
    vec2 _e10 = upUv(clamp(uv_1, _e5, _e8));
    vec4 _e12 = vfxTextureLod(tSrc, vec2(_e10), 0.0);
    return _e12.xyz;
}

void main() {
    vec4 pos = vfxFragCoord();
    float _e4 = _group_0_binding_0_fs.uTargetH;
    vec2 _e12 = _group_0_binding_0_fs.uSrcTexel;
    vec2 c = ((0.5 * vec2(pos.x, (_e4 - pos.y))) * _e12);
    vec2 t = _group_0_binding_0_fs.uSrcTexel;
    vec3 _e17 = tapSrc(c);
    vec3 _e24 = tapSrc((c + vec2(t.x, 0.0)));
    vec3 _e29 = tapSrc((c - vec2(t.x, 0.0)));
    vec3 _e35 = tapSrc((c + vec2(0.0, t.y)));
    vec3 _e41 = tapSrc((c - vec2(0.0, t.y)));
    vec3 _e47 = tapSrc((c + t));
    vec3 _e50 = tapSrc((c - t));
    vec3 _e57 = tapSrc((c + vec2(t.x, -(t.y))));
    vec3 _e64 = tapSrc((c + vec2(-(t.x), t.y)));
    vec3 s = ((((((4.0 * _e17) + (2.0 * (((_e24 + _e29) + _e35) + _e41))) + _e47) + _e50) + _e57) + _e64);
    float _e68 = _group_0_binding_0_fs.uK;
    _fs2p_location0 = vec4(((_e68 * s) * 0.0625), 0.0);
    return;
}

`,
    output: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    float uExposure;
    int uTone;
    int uP3_;
    int uMask;
    int uPersp;
    float uGW0_;
    float uGlare;
    vec2 uG0Scale;
    float uGrain;
    float uGrainCell;
    float uGrainSeed;
    int uGrainRgb;
    int uGrainBg;
    float uTargetH;
};
const float ENC_S = 0.25;
const vec3 LUMA_SRGB = vec3(0.2126, 0.7152, 0.0722);
const vec3 LUMA_P3_ = vec3(0.229, 0.6917, 0.0793);
const mat3x3 M_SRGB_TO_P3_ = mat3x3(vec3(0.822462, 0.033194, 0.017083), vec3(0.177538, 0.966806, 0.072397), vec3(0.0, 0.0, 0.91052));
const mat3x3 OUT_SRGB_TO_REC2020_ = mat3x3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.088), vec3(0.0433, 0.0113, 0.8956));
const mat3x3 OUT_REC2020_TO_SRGB = mat3x3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

uniform highp sampler2D uBase;

uniform highp sampler2D tHdr;

uniform highp sampler2D tG0;

smooth in vec2 _vs2fs_location0;
smooth in vec2 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

vec2 upUv(vec2 uv_1) {
    return vec2(uv_1.x, (1.0 - uv_1.y));
}

vec2 upGrad(vec2 g) {
    return vec2(g.x, -(g.y));
}

float max3_(vec3 c_1) {
    return max(max(c_1.x, c_1.y), c_1.z);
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

vec3 gamutMapLuma(vec3 c_2, vec3 lumaW) {
    float Y = dot(c_2, lumaW);
    float mn = min(c_2.x, min(c_2.y, c_2.z));
    if ((Y <= 0.0)) {
        return vec3(0.0);
    }
    if ((mn >= 0.0)) {
        return c_2;
    }
    vec3 e = max(-(c_2), vec3(0.0));
    vec3 e15_ = (e * sqrt(e));
    float S = (Y + pow(((e15_.x + e15_.y) + e15_.z), 0.6666667));
    return (vec3(Y) + ((c_2 - vec3(Y)) * (Y / S)));
}

vec3 neutralTM(vec3 color_in) {
    vec3 color = vec3(0.0);
    color = color_in;
    float _e5 = color.x;
    float _e7 = color.y;
    float _e9 = color.z;
    float x_2 = min(_e5, min(_e7, _e9));
    float offset = ((x_2 < 0.08) ? (x_2 - ((6.25 * x_2) * x_2)) : 0.04);
    vec3 _e20 = color;
    color = (_e20 - vec3(offset));
    float _e24 = color.x;
    float _e26 = color.y;
    float _e28 = color.z;
    float peak = max(_e24, max(_e26, _e28));
    if ((peak < 0.76)) {
        vec3 _e32 = color;
        return _e32;
    }
    float d = (1.0 - 0.76);
    float newPeak = (1.0 - ((d * d) / ((peak + d) - 0.76)));
    vec3 _e41 = color;
    color = (_e41 * (newPeak / peak));
    float g_1 = (1.0 - (1.0 / ((0.15 * (peak - newPeak)) + 1.0)));
    vec3 _e52 = color;
    return mix(_e52, vec3(newPeak), g_1);
}

vec3 outAgxContrast(vec3 x) {
    vec3 x2_ = (x * x);
    vec3 x4_ = (x2_ * x2_);
    return ((((((((15.5 * x4_) * x2_) - ((40.14 * x4_) * x)) + (31.96 * x4_)) - ((6.868 * x2_) * x)) + (0.4298 * x2_)) + (0.1191 * x)) - vec3(0.00232));
}

vec3 agxTM(vec3 color_in_1) {
    vec3 color_1 = vec3(0.0);
    color_1 = color_in_1;
    mat3x3 AgXInsetMatrix = mat3x3(vec3(0.85662717, 0.13731897, 0.11189821), vec3(0.09512124, 0.761242, 0.076799415), vec3(0.048251607, 0.10143904, 0.81130236));
    mat3x3 AgXOutsetMatrix = mat3x3(vec3(1.1271006, -0.14132977, -0.14132977), vec3(-0.11060664, 1.1578237, -0.11060664), vec3(-0.016493939, -0.016493939, 1.2519364));
    vec3 _e31 = color_1;
    color_1 = (OUT_SRGB_TO_REC2020_ * _e31);
    vec3 _e33 = color_1;
    color_1 = (AgXInsetMatrix * _e33);
    vec3 _e35 = color_1;
    color_1 = max(_e35, vec3(1e-10));
    vec3 _e39 = color_1;
    color_1 = log2(_e39);
    vec3 _e41 = color_1;
    color_1 = ((_e41 - vec3(-12.47393)) / vec3((4.026069 - -12.47393)));
    vec3 _e47 = color_1;
    color_1 = clamp(_e47, vec3(0.0), vec3(1.0));
    vec3 _e53 = color_1;
    vec3 _e54 = outAgxContrast(_e53);
    color_1 = _e54;
    vec3 _e55 = color_1;
    color_1 = (AgXOutsetMatrix * _e55);
    vec3 _e59 = color_1;
    color_1 = pow(max(vec3(0.0), _e59), vec3(2.2));
    vec3 _e65 = color_1;
    color_1 = (OUT_REC2020_TO_SRGB * _e65);
    vec3 _e67 = color_1;
    return clamp(_e67, vec3(0.0), vec3(1.0));
}

vec3 toDisplay(vec3 c_in) {
    vec3 c_3 = vec3(0.0);
    c_3 = c_in;
    int _e4 = _group_0_binding_0_fs.uTone;
    if ((_e4 == 1)) {
        vec3 _e7 = c_3;
        vec3 _e9 = gamutMapLuma(_e7, LUMA_SRGB);
        vec3 _e10 = agxTM(_e9);
        c_3 = _e10;
        vec3 _e11 = c_3;
        vec3 _e13 = c_3;
        int _e17 = _group_0_binding_0_fs.uP3_;
        return clamp(((_e17 == 1) ? (M_SRGB_TO_P3_ * _e13) : _e11), vec3(0.0), vec3(1.0));
    }
    int _e28 = _group_0_binding_0_fs.uP3_;
    if ((_e28 == 1)) {
        vec3 _e32 = c_3;
        c_3 = (M_SRGB_TO_P3_ * _e32);
    }
    vec3 _e34 = c_3;
    int _e39 = _group_0_binding_0_fs.uP3_;
    vec3 _e43 = gamutMapLuma(_e34, ((_e39 == 1) ? LUMA_P3_ : LUMA_SRGB));
    c_3 = _e43;
    vec3 _e44 = c_3;
    vec3 _e45 = c_3;
    vec3 _e46 = neutralTM(_e45);
    int _e49 = _group_0_binding_0_fs.uTone;
    return clamp(((_e49 == 0) ? _e46 : _e44), vec3(0.0), vec3(1.0));
}

float min3Bg(vec3 c_4) {
    return min(min(c_4.x, c_4.y), c_4.z);
}

vec3 srgbOETF(vec3 x_in) {
    vec3 x_1 = vec3(0.0);
    x_1 = x_in;
    vec3 _e2 = x_1;
    x_1 = clamp(_e2, vec3(0.0), vec3(1.0));
    vec3 _e8 = x_1;
    vec3 _e17 = x_1;
    vec3 _e20 = x_1;
    return mix(((1.055 * pow(_e8, vec3(0.41666666))) - vec3(0.055)), (12.92 * _e17), lessThanEqual(_e20, vec3(0.0031308)));
}

float triangularDither(vec2 fragCoord) {
    uvec3 _e4 = pcg3d(uvec3(uvec2(fragCoord), 625341585u));
    vec2 u = (vec2((_e4.xy >> uvec2(8u))) * 5.9604645e-8);
    return ((u.x + u.y) - 1.0);
}

float grainHash(vec3 p3_in) {
    vec3 p3_ = vec3(0.0);
    p3_ = p3_in;
    vec3 _e2 = p3_;
    p3_ = fract((_e2 * 0.1031));
    vec3 _e6 = p3_;
    vec3 _e7 = p3_;
    vec3 _e8 = p3_;
    p3_ = (_e6 + vec3(dot(_e7, (_e8.zyx + vec3(31.32)))));
    float _e17 = p3_.x;
    float _e19 = p3_.y;
    float _e22 = p3_.z;
    return fract(((_e17 + _e19) * _e22));
}

float grainLattice(vec2 q, float z) {
    float _e10 = grainHash(vec3((q - (2048.0 * floor((q / vec2(2048.0))))), z));
    return (_e10 - 0.5);
}

float grainNoise(vec2 fc, float z_1) {
    float _e4 = _group_0_binding_0_fs.uGrainCell;
    if ((_e4 <= 1.0)) {
        float _e8 = grainLattice(floor(fc), z_1);
        return _e8;
    }
    float _e11 = _group_0_binding_0_fs.uGrainCell;
    vec2 x_3 = ((fc / vec2(_e11)) - vec2(0.5));
    vec2 i = floor(x_3);
    vec2 f = (x_3 - i);
    vec2 s = ((f * f) * (vec2(3.0) - (2.0 * f)));
    vec4 w = vec4(((1.0 - s.x) * (1.0 - s.y)), (s.x * (1.0 - s.y)), ((1.0 - s.x) * s.y), (s.x * s.y));
    float _e47 = grainLattice(i, z_1);
    float _e52 = grainLattice((i + vec2(1.0, 0.0)), z_1);
    float _e57 = grainLattice((i + vec2(0.0, 1.0)), z_1);
    float _e62 = grainLattice((i + vec2(1.0, 1.0)), z_1);
    vec4 v_1 = vec4(_e47, _e52, _e57, _e62);
    return (dot(w, v_1) * inversesqrt(dot(w, w)));
}

void main() {
    vec4 pos = vfxFragCoord();
    vec2 uv = _vs2fs_location0;
    vec2 uvContent = _vs2fs_location1;
    vec2 uvSrc = _vs2fs_location2;
    bool local = false;
    bool local_1 = false;
    bool local_2 = false;
    bool local_3 = false;
    vec3 c = vec3(0.0);
    vec4 bg = vec4(0.0);
    vec3 enc = vec3(0.0);
    vec3 n = vec3(0.0);
    bool local_4 = false;
    int _e6 = _group_0_binding_0_fs.uPersp;
    vec2 hu = ((_e6 == 1) ? uv : uvContent);
    vec4 element = vfxTexture(src, vec2(uvSrc));
    vec4 base = vfxTexture(uBase, vec2(uv));
    int _e20 = _group_0_binding_0_fs.uMask;
    int _e26 = _group_0_binding_0_fs.uPersp;
    vec4 s_1 = ((_e26 == 1) ? ((_e20 == 1) ? base : vec4(0.0)) : element);
    int _e32 = _group_0_binding_0_fs.uPersp;
    if ((_e32 == 0)) {
        if (!((uvContent.x < 0.0))) {
            local_1 = (uvContent.x > 1.0);
        } else {
            local_1 = true;
        }
        bool _e47 = local_1;
        if (!(_e47)) {
            local_2 = (uvContent.y < 0.0);
        } else {
            local_2 = true;
        }
        bool _e55 = local_2;
        if (!(_e55)) {
            local_3 = (uvContent.y > 1.0);
        } else {
            local_3 = true;
        }
        bool _e63 = local_3;
        local = _e63;
    } else {
        local = false;
    }
    bool _e65 = local;
    if (_e65) {
        _fs2p_location0 = s_1;
        return;
    }
    float _e69 = _group_0_binding_0_fs.uTargetH;
    vec2 fc_1 = vec2(pos.x, (_e69 - pos.y));
    vec4 P = vfxTextureLod(tHdr, vec2(clamp(hu, vec2(0.0), vec2(1.0))), 0.0);
    float cov = clamp(P.w, 0.0, 1.0);
    if ((cov > 1e-5)) {
        vec3 cu = (P.xyz / vec3(cov));
        float _e95 = max3_(cu);
        c = (cu / vec3((ENC_S * max((1.0 - max(_e95, 0.0)), 0.0001))));
    }
    float _e107 = _group_0_binding_0_fs.uGW0_;
    vec2 _e110 = upUv(hu);
    vec2 _e113 = _group_0_binding_0_fs.uG0Scale;
    vec2 _e115 = upUv((_e110 * _e113));
    vec4 _e117 = vfxTextureLod(tG0, vec2(_e115), 0.0);
    vec3 G = (_e107 * _e117.xyz);
    float _e122 = _group_0_binding_0_fs.uGlare;
    vec3 _e125 = c;
    float _e129 = _group_0_binding_0_fs.uGlare;
    float _e134 = _group_0_binding_0_fs.uExposure;
    vec3 _e136 = toDisplay(((((1.0 - _e122) * _e125) + (_e129 * G)) * _e134));
    float _e139 = _group_0_binding_0_fs.uGlare;
    float _e143 = _group_0_binding_0_fs.uExposure;
    vec3 _e145 = toDisplay(((_e139 * G) * _e143));
    int _e150 = _group_0_binding_0_fs.uMask;
    bg = ((_e150 == 1) ? s_1 : vec4(0.0));
    vec3 _e155 = srgbOETF(_e145);
    float _e156 = max3_(_e155);
    vec4 spillP = vec4(_e155, _e156);
    vec4 _e161 = bg;
    bg = (spillP + ((1.0 - spillP.w) * _e161));
    vec3 _e164 = srgbOETF(_e136);
    enc = _e164;
    float _e168 = _group_0_binding_0_fs.uGrain;
    if ((_e168 > 0.0)) {
        float _e173 = _group_0_binding_0_fs.uGrainSeed;
        float _e174 = grainNoise(fc_1, _e173);
        n = vec3(_e174);
        int _e179 = _group_0_binding_0_fs.uGrainRgb;
        if ((_e179 == 1)) {
            float _e184 = _group_0_binding_0_fs.uGrainSeed;
            float _e185 = grainNoise(fc_1, _e184);
            float _e188 = _group_0_binding_0_fs.uGrainSeed;
            float _e191 = grainNoise(fc_1, (_e188 + 171.0));
            float _e194 = _group_0_binding_0_fs.uGrainSeed;
            float _e197 = grainNoise(fc_1, (_e194 + 342.0));
            n = vec3(_e185, _e191, _e197);
        }
        vec3 _e199 = enc;
        float _e202 = _group_0_binding_0_fs.uGrain;
        vec3 _e203 = n;
        enc = (_e199 + (_e202 * _e203));
        int _e208 = _group_0_binding_0_fs.uGrainBg;
        if ((_e208 == 1)) {
            vec4 _e211 = bg;
            float _e215 = _group_0_binding_0_fs.uGrain;
            vec3 _e216 = n;
            float _e219 = bg.w;
            float _e228 = bg.w;
            bg = vec4(clamp((_e211.xyz + ((_e215 * _e216) * _e219)), vec3(0.0), vec3(1.0)), _e228);
        }
    }
    if (!((cov > 0.0))) {
        float _e235 = max3_(_e145);
        local_4 = (_e235 > 0.0001);
    } else {
        local_4 = true;
    }
    bool _e239 = local_4;
    if (_e239) {
        vec3 _e240 = enc;
        float _e241 = triangularDither(fc_1);
        enc = (_e240 + vec3((_e241 / 255.0)));
    }
    vec3 _e246 = enc;
    vec4 _e255 = bg;
    _fs2p_location0 = ((vec4(clamp(_e246, vec3(0.0), vec3(1.0)), 1.0) * cov) + (_e255 * (1.0 - cov)));
    return;
}

`,
};
