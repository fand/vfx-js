// Generated from bad-jpeg.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "e9adf25ab5284ac7";

export const glsl = {
    pre: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uvSrc = _vs2fs_location2;
    vec4 _e3 = vfxTexture(src, vec2(uvSrc));
    _fs2p_location0 = _e3;
    return;
}

`,
    forwardRows: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

float cc(int k) {
    return ((k == 0) ? 0.70710677 : 1.0);
}

vec3 rgb2ycc(vec3 c) {
    return vec3((((0.299 * c.x) + (0.587 * c.y)) + (0.114 * c.z)), (((-0.168736 * c.x) - (0.331264 * c.y)) + (0.5 * c.z)), (((0.5 * c.x) - (0.418688 * c.y)) - (0.081312 * c.z)));
}

vec3 ycc2rgb(vec3 y) {
    return vec3((y.x + (1.402 * y.z)), ((y.x - (0.344136 * y.y)) - (0.714136 * y.z)), (y.x + (1.772 * y.y)));
}

ivec2 texSize() {
    return ivec2(uvec2(textureSize(src, 0).xy));
}

ivec2 pixelUp(vec4 pos_1) {
    ivec2 p = ivec2(pos_1.xy);
    ivec2 _e4 = texSize();
    return ivec2(p.x, ((_e4.y - 1) - p.y));
}

vec4 load(ivec2 q) {
    ivec2 _e1 = texSize();
    ivec2 c_1 = min(max(q, ivec2(0)), (_e1 - ivec2(1)));
    vec4 _e17 = vfxTexelFetch(src, ivec2(c_1.x, ((_e1.y - 1) - c_1.y)), 0);
    return _e17;
}

void main() {
    vec4 pos = vfxFragCoord();
    vec4 sum = vec4(0.0);
    int x = 0;
    ivec2 _e1 = pixelUp(pos);
    ivec2 b = ((_e1 / ivec2(8)) * 8);
    ivec2 l = (_e1 - b);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e51 = x;
            x = (_e51 + 1);
        }
        loop_init = false;
        int _e13 = x;
        if ((_e13 < 8)) {
        } else {
            break;
        }
        {
            int _e16 = x;
            vec4 _e20 = load((b + ivec2(_e16, l.y)));
            vec3 _e22 = rgb2ycc(_e20.xyz);
            vec4 f = ((vec4(_e22, _e20.w) - vec4(0.5, 0.0, 0.0, 0.5)) * 255.0);
            vec4 _e33 = sum;
            int _e34 = x;
            sum = (_e33 + (f * cos((((float(((2 * _e34) + 1)) * float(l.x)) * 3.1415927) / 16.0))));
        }
    }
    vec4 _e53 = sum;
    float _e57 = cc(l.x);
    _fs2p_location0 = ((_e53 * 0.5) * _e57);
    return;
}

`,
    forwardColumns: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

float cc(int k) {
    return ((k == 0) ? 0.70710677 : 1.0);
}

vec3 rgb2ycc(vec3 c) {
    return vec3((((0.299 * c.x) + (0.587 * c.y)) + (0.114 * c.z)), (((-0.168736 * c.x) - (0.331264 * c.y)) + (0.5 * c.z)), (((0.5 * c.x) - (0.418688 * c.y)) - (0.081312 * c.z)));
}

vec3 ycc2rgb(vec3 y_1) {
    return vec3((y_1.x + (1.402 * y_1.z)), ((y_1.x - (0.344136 * y_1.y)) - (0.714136 * y_1.z)), (y_1.x + (1.772 * y_1.y)));
}

ivec2 texSize() {
    return ivec2(uvec2(textureSize(src, 0).xy));
}

ivec2 pixelUp(vec4 pos_1) {
    ivec2 p = ivec2(pos_1.xy);
    ivec2 _e4 = texSize();
    return ivec2(p.x, ((_e4.y - 1) - p.y));
}

vec4 load(ivec2 q) {
    ivec2 _e1 = texSize();
    ivec2 c_1 = min(max(q, ivec2(0)), (_e1 - ivec2(1)));
    vec4 _e17 = vfxTexelFetch(src, ivec2(c_1.x, ((_e1.y - 1) - c_1.y)), 0);
    return _e17;
}

void main() {
    vec4 pos = vfxFragCoord();
    vec4 sum = vec4(0.0);
    int y = 0;
    ivec2 _e1 = pixelUp(pos);
    ivec2 b = ((_e1 / ivec2(8)) * 8);
    ivec2 l = (_e1 - b);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e39 = y;
            y = (_e39 + 1);
        }
        loop_init = false;
        int _e13 = y;
        if ((_e13 < 8)) {
        } else {
            break;
        }
        {
            vec4 _e16 = sum;
            int _e18 = y;
            vec4 _e21 = load((b + ivec2(l.x, _e18)));
            int _e22 = y;
            sum = (_e16 + (_e21 * cos((((float(((2 * _e22) + 1)) * float(l.y)) * 3.1415927) / 16.0))));
        }
    }
    vec4 _e41 = sum;
    float _e45 = cc(l.y);
    _fs2p_location0 = ((_e41 * 0.5) * _e45);
    return;
}

`,
    inverseColumns: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    float qualityScale;
};
const float LQ[64] = float[64](16.0, 11.0, 10.0, 16.0, 24.0, 40.0, 51.0, 61.0, 12.0, 12.0, 14.0, 19.0, 26.0, 58.0, 60.0, 55.0, 14.0, 13.0, 16.0, 24.0, 40.0, 57.0, 69.0, 56.0, 14.0, 17.0, 22.0, 29.0, 51.0, 87.0, 80.0, 62.0, 18.0, 22.0, 37.0, 56.0, 68.0, 109.0, 103.0, 77.0, 24.0, 35.0, 55.0, 64.0, 81.0, 104.0, 113.0, 92.0, 49.0, 64.0, 78.0, 87.0, 103.0, 121.0, 120.0, 101.0, 72.0, 92.0, 95.0, 98.0, 112.0, 100.0, 103.0, 99.0);
const float CQ[64] = float[64](17.0, 18.0, 24.0, 47.0, 99.0, 99.0, 99.0, 99.0, 18.0, 21.0, 26.0, 66.0, 99.0, 99.0, 99.0, 99.0, 24.0, 26.0, 56.0, 99.0, 99.0, 99.0, 99.0, 99.0, 47.0, 66.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0, 99.0);

uniform highp sampler2D src;

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_1_fs; };

layout(location = 0) out vec4 _fs2p_location0;

float cc(int k) {
    return ((k == 0) ? 0.70710677 : 1.0);
}

vec3 rgb2ycc(vec3 c) {
    return vec3((((0.299 * c.x) + (0.587 * c.y)) + (0.114 * c.z)), (((-0.168736 * c.x) - (0.331264 * c.y)) + (0.5 * c.z)), (((0.5 * c.x) - (0.418688 * c.y)) - (0.081312 * c.z)));
}

vec3 ycc2rgb(vec3 y) {
    return vec3((y.x + (1.402 * y.z)), ((y.x - (0.344136 * y.y)) - (0.714136 * y.z)), (y.x + (1.772 * y.y)));
}

ivec2 texSize() {
    return ivec2(uvec2(textureSize(src, 0).xy));
}

ivec2 pixelUp(vec4 pos_1) {
    ivec2 p = ivec2(pos_1.xy);
    ivec2 _e4 = texSize();
    return ivec2(p.x, ((_e4.y - 1) - p.y));
}

vec4 load(ivec2 q) {
    ivec2 _e1 = texSize();
    ivec2 c_1 = min(max(q, ivec2(0)), (_e1 - ivec2(1)));
    vec4 _e17 = vfxTexelFetch(src, ivec2(c_1.x, ((_e1.y - 1) - c_1.y)), 0);
    return _e17;
}

float qstep(float base) {
    float _e3 = _group_0_binding_1_fs.qualityScale;
    return clamp(floor((((base * _e3) + 50.0) / 100.0)), 1.0, 255.0);
}

vec4 roundHalfUp(vec4 x) {
    return (sign(x) * floor((abs(x) + vec4(0.5))));
}

void main() {
    vec4 pos = vfxFragCoord();
    float lq[64] = LQ;
    float cq[64] = CQ;
    vec4 sum = vec4(0.0);
    int v = 0;
    ivec2 _e1 = pixelUp(pos);
    ivec2 b = ((_e1 / ivec2(8)) * 8);
    ivec2 l = (_e1 - b);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e67 = v;
            v = (_e67 + 1);
        }
        loop_init = false;
        int _e17 = v;
        if ((_e17 < 8)) {
        } else {
            break;
        }
        {
            int _e20 = v;
            int idx = ((_e20 * 8) + l.x);
            int _e26 = v;
            vec4 _e29 = load((b + ivec2(l.x, _e26)));
            float _e31 = lq[idx];
            float _e32 = qstep(_e31);
            float _e34 = cq[idx];
            float _e35 = qstep(_e34);
            float _e37 = cq[idx];
            float _e38 = qstep(_e37);
            float _e40 = lq[idx];
            float _e41 = qstep(_e40);
            vec4 q_1 = vec4(_e32, _e35, _e38, _e41);
            vec4 _e43 = sum;
            int _e44 = v;
            float _e45 = cc(_e44);
            vec4 _e47 = roundHalfUp((_e29 / q_1));
            int _e56 = v;
            sum = (_e43 + (((_e45 * _e47) * q_1) * cos((((float(((2 * l.y) + 1)) * float(_e56)) * 3.1415927) / 16.0))));
        }
    }
    vec4 _e69 = sum;
    _fs2p_location0 = (_e69 * 0.5);
    return;
}

`,
    inverseRows: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

float cc(int k_1) {
    return ((k_1 == 0) ? 0.70710677 : 1.0);
}

vec3 rgb2ycc(vec3 c) {
    return vec3((((0.299 * c.x) + (0.587 * c.y)) + (0.114 * c.z)), (((-0.168736 * c.x) - (0.331264 * c.y)) + (0.5 * c.z)), (((0.5 * c.x) - (0.418688 * c.y)) - (0.081312 * c.z)));
}

vec3 ycc2rgb(vec3 y) {
    return vec3((y.x + (1.402 * y.z)), ((y.x - (0.344136 * y.y)) - (0.714136 * y.z)), (y.x + (1.772 * y.y)));
}

ivec2 texSize() {
    return ivec2(uvec2(textureSize(src, 0).xy));
}

ivec2 pixelUp(vec4 pos_1) {
    ivec2 p = ivec2(pos_1.xy);
    ivec2 _e4 = texSize();
    return ivec2(p.x, ((_e4.y - 1) - p.y));
}

vec4 load(ivec2 q) {
    ivec2 _e1 = texSize();
    ivec2 c_1 = min(max(q, ivec2(0)), (_e1 - ivec2(1)));
    vec4 _e17 = vfxTexelFetch(src, ivec2(c_1.x, ((_e1.y - 1) - c_1.y)), 0);
    return _e17;
}

void main() {
    vec4 pos = vfxFragCoord();
    vec4 sum = vec4(0.0);
    int k = 0;
    ivec2 _e1 = pixelUp(pos);
    ivec2 b = ((_e1 / ivec2(8)) * 8);
    ivec2 l = (_e1 - b);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e42 = k;
            k = (_e42 + 1);
        }
        loop_init = false;
        int _e13 = k;
        if ((_e13 < 8)) {
        } else {
            break;
        }
        {
            vec4 _e16 = sum;
            int _e17 = k;
            float _e18 = cc(_e17);
            int _e19 = k;
            vec4 _e23 = load((b + ivec2(_e19, l.y)));
            int _e31 = k;
            sum = (_e16 + ((_e18 * _e23) * cos((((float(((2 * l.x) + 1)) * float(_e31)) * 3.1415927) / 16.0))));
        }
    }
    vec4 _e44 = sum;
    sum = (((_e44 * 0.5) / vec4(255.0)) + vec4(0.5, 0.0, 0.0, 0.5));
    vec4 _e56 = sum;
    vec3 _e58 = ycc2rgb(_e56.xyz);
    float _e60 = sum.w;
    _fs2p_location0 = clamp(vec4(_e58, _e60), vec4(0.0), vec4(1.0));
    return;
}

`,
    subsample: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

float cc(int k) {
    return ((k == 0) ? 0.70710677 : 1.0);
}

vec3 rgb2ycc(vec3 c) {
    return vec3((((0.299 * c.x) + (0.587 * c.y)) + (0.114 * c.z)), (((-0.168736 * c.x) - (0.331264 * c.y)) + (0.5 * c.z)), (((0.5 * c.x) - (0.418688 * c.y)) - (0.081312 * c.z)));
}

vec3 ycc2rgb(vec3 y) {
    return vec3((y.x + (1.402 * y.z)), ((y.x - (0.344136 * y.y)) - (0.714136 * y.z)), (y.x + (1.772 * y.y)));
}

ivec2 texSize() {
    return ivec2(uvec2(textureSize(src, 0).xy));
}

ivec2 pixelUp(vec4 pos_1) {
    ivec2 p = ivec2(pos_1.xy);
    ivec2 _e4 = texSize();
    return ivec2(p.x, ((_e4.y - 1) - p.y));
}

vec4 load(ivec2 q) {
    ivec2 _e1 = texSize();
    ivec2 c_1 = min(max(q, ivec2(0)), (_e1 - ivec2(1)));
    vec4 _e17 = vfxTexelFetch(src, ivec2(c_1.x, ((_e1.y - 1) - c_1.y)), 0);
    return _e17;
}

vec2 cellChroma(ivec2 cell) {
    vec2 s = vec2(0.0);
    int j = 0;
    int i = 0;
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e30 = j;
            j = (_e30 + 1);
        }
        loop_init = false;
        int _e6 = j;
        if ((_e6 < 2)) {
        } else {
            break;
        }
        {
            i = 0;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e27 = i;
                    i = (_e27 + 1);
                }
                loop_init_1 = false;
                int _e11 = i;
                if ((_e11 < 2)) {
                } else {
                    break;
                }
                {
                    vec2 _e14 = s;
                    int _e17 = i;
                    int _e18 = j;
                    vec4 _e21 = load(((cell * 2) + ivec2(_e17, _e18)));
                    vec3 _e23 = rgb2ycc(_e21.xyz);
                    s = (_e14 + _e23.yz);
                }
            }
        }
    }
    vec2 _e32 = s;
    return (_e32 * 0.25);
}

void main() {
    vec4 pos = vfxFragCoord();
    ivec2 _e1 = pixelUp(pos);
    vec4 _e2 = load(_e1);
    vec3 _e4 = rgb2ycc(_e2.xyz);
    float luma = _e4.x;
    vec2 gpos = (((vec2(_e1) + vec2(0.5)) * 0.5) - vec2(0.5));
    vec2 gi = floor(gpos);
    vec2 f = (gpos - gi);
    ivec2 c_2 = ivec2(gi);
    vec2 _e22 = cellChroma((c_2 + ivec2(0, 0)));
    vec2 _e27 = cellChroma((c_2 + ivec2(1, 0)));
    vec2 _e34 = cellChroma((c_2 + ivec2(0, 1)));
    vec2 _e39 = cellChroma((c_2 + ivec2(1, 1)));
    vec2 cb = mix(mix(_e22, _e27, f.x), mix(_e34, _e39, f.x), f.y);
    vec3 _e45 = ycc2rgb(vec3(luma, cb));
    _fs2p_location0 = vec4(clamp(_e45, vec3(0.0), vec3(1.0)), _e2.w);
    return;
}

`,
};
