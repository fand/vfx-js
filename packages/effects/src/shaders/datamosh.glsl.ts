// Generated from datamosh.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "ac6c1c2e5f766dd3";

export const glsl = {
    display: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

uniform highp sampler2D tex;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

bool outside(vec2 uv) {
    bool local = false;
    if (!(any(lessThan(uv, vec2(0.0))))) {
        local = any(greaterThan(uv, vec2(1.0)));
    } else {
        local = true;
    }
    bool _e13 = local;
    return _e13;
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec4 color = vfxTextureLod(tex, vec2(uvContent), 0.0);
    bool _e7 = outside(uvContent);
    _fs2p_location0 = (_e7 ? vec4(0.0) : color);
    return;
}

`,
    motionEstimate: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 resolution;
    vec2 blockGrid;
    float blockSize;
    float search;
    float stepPx;
    float healRate;
    float healThreshold;
    float frame;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D curTex;

uniform highp sampler2D refTex;

layout(location = 0) out vec4 _fs2p_location0;

float hash(vec3 p) {
    uvec3 q = (uvec3(p) * uvec3(1597334673u, 3812015801u, 2798796415u));
    return (float((((q.x ^ q.y) ^ q.z) * 1597334673u)) / 4294967300.0);
}

vec2 toUv(vec2 pUp) {
    float _e5 = _group_0_binding_0_fs.resolution.y;
    vec2 _e11 = _group_0_binding_0_fs.resolution;
    return (vec2(pUp.x, (_e5 - pUp.y)) / _e11);
}

void main() {
    vec4 pos = vfxFragCoord();
    vec3 cs[9] = vec3[9](vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
    vec2 off[9] = vec2[9](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0));
    int i = 0;
    int j = 0;
    vec2 bestMove = vec2(0.0);
    float bestSad = 1000000000.0;
    float bestRaw = 0.0;
    float by = 0.0;
    float bx = 0.0;
    float sad = 0.0;
    int k = 0;
    bool local = false;
    float _e6 = _group_0_binding_0_fs.blockGrid.y;
    vec2 block = vec2(floor(pos.x), ((_e6 - 1.0) - floor(pos.y)));
    float _e15 = _group_0_binding_0_fs.blockSize;
    vec2 base = (block * _e15);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e72 = i;
            i = (_e72 + 1);
        }
        loop_init = false;
        int _e21 = i;
        if ((_e21 < 3)) {
        } else {
            break;
        }
        {
            j = 0;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e69 = j;
                    j = (_e69 + 1);
                }
                loop_init_1 = false;
                int _e26 = j;
                if ((_e26 < 3)) {
                } else {
                    break;
                }
                {
                    int _e29 = i;
                    int _e32 = j;
                    int k_1 = ((_e29 * 3) + _e32);
                    int _e35 = i;
                    int _e41 = j;
                    float _e53 = _group_0_binding_0_fs.blockSize;
                    off[k_1] = ((vec2(float((1 + (_e35 * 2))), float((1 + (_e41 * 2)))) / vec2(6.0)) * _e53);
                    vec2 _e59 = off[k_1];
                    vec2 _e64 = toUv(((base + _e59) + vec2(0.5)));
                    vec4 _e66 = vfxTextureLod(curTex, vec2(_e64), 0.0);
                    cs[k_1] = _e66.xyz;
                }
            }
        }
    }
    float _e83 = _group_0_binding_0_fs.search;
    by = -(_e83);
    bool loop_init_2 = true;
    while(true) {
        if (!loop_init_2) {
            float _e155 = by;
            by = (_e155 + 1.0);
        }
        loop_init_2 = false;
        float _e86 = by;
        float _e89 = _group_0_binding_0_fs.search;
        if ((_e86 <= _e89)) {
        } else {
            break;
        }
        {
            float _e93 = _group_0_binding_0_fs.search;
            bx = -(_e93);
            bool loop_init_3 = true;
            while(true) {
                if (!loop_init_3) {
                    float _e152 = bx;
                    bx = (_e152 + 1.0);
                }
                loop_init_3 = false;
                float _e96 = bx;
                float _e99 = _group_0_binding_0_fs.search;
                if ((_e96 <= _e99)) {
                } else {
                    break;
                }
                {
                    float _e101 = bx;
                    float _e102 = by;
                    float _e106 = _group_0_binding_0_fs.stepPx;
                    vec2 cand = (vec2(_e101, _e102) * _e106);
                    sad = 0.0;
                    k = 0;
                    bool loop_init_4 = true;
                    while(true) {
                        if (!loop_init_4) {
                            int _e140 = k;
                            k = (_e140 + 1);
                        }
                        loop_init_4 = false;
                        int _e112 = k;
                        if ((_e112 < 9)) {
                        } else {
                            break;
                        }
                        {
                            int _e117 = k;
                            vec2 _e119 = off[_e117];
                            vec2 _e125 = toUv((((base + _e119) + cand) + vec2(0.5)));
                            vec4 _e127 = vfxTextureLod(refTex, vec2(_e125), 0.0);
                            vec3 cRef = _e127.xyz;
                            float _e129 = sad;
                            int _e130 = k;
                            vec3 _e132 = cs[_e130];
                            sad = (_e129 + dot(abs((_e132 - cRef)), vec3(1.0)));
                        }
                    }
                    float raw = sad;
                    float _e143 = sad;
                    sad = (_e143 + (length(cand) * 0.0025));
                    float _e148 = sad;
                    float _e149 = bestSad;
                    if ((_e148 < _e149)) {
                        float _e151 = sad;
                        bestSad = _e151;
                        bestRaw = raw;
                        bestMove = cand;
                    }
                }
            }
        }
    }
    float _e158 = bestRaw;
    float err = (_e158 / 27.0);
    float _e163 = _group_0_binding_0_fs.frame;
    float _e165 = hash(vec3(block, _e163));
    float _e168 = _group_0_binding_0_fs.healRate;
    if (!((_e165 < _e168))) {
        float _e175 = _group_0_binding_0_fs.healThreshold;
        local = (err > _e175);
    } else {
        local = true;
    }
    bool intra = local;
    vec2 _e179 = bestMove;
    _fs2p_location0 = vec4(_e179, (intra ? 1.0 : 0.0), 1.0);
    return;
}

`,
    residual: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 resolution;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D curTex;

uniform highp sampler2D refTex;

uniform highp sampler2D mvTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 _e4 = vfxTextureLod(mvTex, vec2(uv), 0.0);
    vec2 mv = _e4.xy;
    vec4 _e9 = vfxTextureLod(curTex, vec2(uv), 0.0);
    vec3 cur = _e9.xyz;
    vec2 _e19 = _group_0_binding_0_fs.resolution;
    vec4 _e23 = vfxTextureLod(refTex, vec2((uv + (vec2(mv.x, -(mv.y)) / _e19))), 0.0);
    vec3 pred = _e23.xyz;
    _fs2p_location0 = vec4((cur - pred), 1.0);
    return;
}

`,
    decode: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 resolution;
    float intra;
    float useResidual;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D accumTex;

uniform highp sampler2D mvTex;

uniform highp sampler2D videoTex;

uniform highp sampler2D residualTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    bool local = false;
    vec3 res = vec3(0.0);
    vec4 motion = vfxTextureLod(mvTex, vec2(uv), 0.0);
    float _e7 = _group_0_binding_0_fs.intra;
    if (!((_e7 > 0.5))) {
        local = (motion.z > 0.5);
    } else {
        local = true;
    }
    bool _e17 = local;
    if (_e17) {
        vec4 _e21 = vfxTextureLod(videoTex, vec2(uv), 0.0);
        _fs2p_location0 = vec4(_e21.xyz, 1.0);
        return;
    }
    vec2 _e33 = _group_0_binding_0_fs.resolution;
    vec4 _e37 = vfxTextureLod(accumTex, vec2((uv + (vec2(motion.x, -(motion.y)) / _e33))), 0.0);
    vec3 pred = _e37.xyz;
    float _e44 = _group_0_binding_0_fs.useResidual;
    if ((_e44 > 0.5)) {
        vec4 _e50 = vfxTextureLod(residualTex, vec2(uv), 0.0);
        res = _e50.xyz;
    }
    vec3 _e52 = res;
    _fs2p_location0 = vec4(clamp((pred + _e52), vec3(0.0), vec3(1.0)), 1.0);
    return;
}

`,
    viewMotion: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    float mvScale;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D mvTex;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec3 hsv(vec3 c) {
    vec4 K = vec4(1.0, 0.6666667, 0.33333334, 3.0);
    vec3 p = abs(((fract((c.xxx + K.xyz)) * 6.0) - K.www));
    return (c.z * mix(K.xxx, clamp((p - K.xxx), vec3(0.0), vec3(1.0)), c.y));
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec4 _e4 = vfxTextureLod(mvTex, vec2(uvContent), 0.0);
    vec2 mv = _e4.xy;
    float ang = ((atan(mv.y, mv.x) / 6.28318) + 0.5);
    float _e16 = _group_0_binding_0_fs.mvScale;
    float mag = clamp((length(mv) / max(_e16, 1.0)), 0.0, 1.0);
    vec3 _e29 = hsv(vec3(ang, 0.9, (0.15 + (0.85 * mag))));
    _fs2p_location0 = vec4(_e29, 1.0);
    return;
}

`,
    viewResidual: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

uniform highp sampler2D residualTex;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec4 _e4 = vfxTextureLod(residualTex, vec2(uvContent), 0.0);
    vec3 r = _e4.xyz;
    _fs2p_location0 = vec4(clamp(((r * 0.5) + vec3(0.5)), vec3(0.0), vec3(1.0)), 1.0);
    return;
}

`,
    residualChroma: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 chromaRes;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D curTex;

uniform highp sampler2D refTex;

uniform highp sampler2D mvTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
}

vec2 chroma(vec3 c_1) {
    return (vec2(dot(c_1, vec3(-0.168736, -0.331264, 0.5)), dot(c_1, vec3(0.5, -0.418688, -0.081312))) + vec2(0.5));
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 _e4 = vfxTextureLod(mvTex, vec2(uv), 0.0);
    vec2 mvc = floor((_e4.xy * 0.5));
    vec2 _e17 = _group_0_binding_0_fs.chromaRes;
    vec4 _e21 = vfxTextureLod(refTex, vec2((uv + (vec2(mvc.x, -(mvc.y)) / _e17))), 0.0);
    vec2 _e23 = chroma(_e21.xyz);
    vec4 _e27 = vfxTextureLod(curTex, vec2(uv), 0.0);
    vec2 _e29 = chroma(_e27.xyz);
    _fs2p_location0 = vec4((_e29 - _e23), 0.0, 1.0);
    return;
}

`,
    decodeLuma: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 resolution;
    float intra;
    float useResidual;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D accumTex;

uniform highp sampler2D mvTex;

uniform highp sampler2D videoTex;

uniform highp sampler2D residualTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
}

vec2 chroma(vec3 c_1) {
    return (vec2(dot(c_1, vec3(-0.168736, -0.331264, 0.5)), dot(c_1, vec3(0.5, -0.418688, -0.081312))) + vec2(0.5));
}

void main() {
    vec2 uv = _vs2fs_location0;
    bool local = false;
    float res = 0.0;
    vec4 motion = vfxTextureLod(mvTex, vec2(uv), 0.0);
    float _e7 = _group_0_binding_0_fs.intra;
    if (!((_e7 > 0.5))) {
        local = (motion.z > 0.5);
    } else {
        local = true;
    }
    bool _e17 = local;
    if (_e17) {
        vec4 _e21 = vfxTextureLod(videoTex, vec2(uv), 0.0);
        float _e23 = luma(_e21.xyz);
        _fs2p_location0 = vec4(_e23, 0.0, 0.0, 1.0);
        return;
    }
    vec2 _e36 = _group_0_binding_0_fs.resolution;
    vec4 _e40 = vfxTextureLod(accumTex, vec2((uv + (vec2(motion.x, -(motion.y)) / _e36))), 0.0);
    float pred = _e40.x;
    float _e46 = _group_0_binding_0_fs.useResidual;
    if ((_e46 > 0.5)) {
        vec4 _e52 = vfxTextureLod(residualTex, vec2(uv), 0.0);
        float _e54 = luma(_e52.xyz);
        res = _e54;
    }
    float _e55 = res;
    _fs2p_location0 = vec4(clamp((pred + _e55), 0.0, 1.0), 0.0, 0.0, 1.0);
    return;
}

`,
    decodeChroma: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 chromaRes;
    float intra;
    float useResidual;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D chromaAccTex;

uniform highp sampler2D mvTex;

uniform highp sampler2D videoTex;

uniform highp sampler2D residualChromaTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
}

vec2 chroma(vec3 c_1) {
    return (vec2(dot(c_1, vec3(-0.168736, -0.331264, 0.5)), dot(c_1, vec3(0.5, -0.418688, -0.081312))) + vec2(0.5));
}

void main() {
    vec2 uv = _vs2fs_location0;
    bool local = false;
    vec2 res = vec2(0.0);
    vec4 motion = vfxTextureLod(mvTex, vec2(uv), 0.0);
    float _e7 = _group_0_binding_0_fs.intra;
    if (!((_e7 > 0.5))) {
        local = (motion.z > 0.5);
    } else {
        local = true;
    }
    bool _e17 = local;
    if (_e17) {
        vec4 _e21 = vfxTextureLod(videoTex, vec2(uv), 0.0);
        vec2 _e23 = chroma(_e21.xyz);
        _fs2p_location0 = vec4(_e23, 0.0, 1.0);
        return;
    }
    vec2 mvc = floor((motion.xy * 0.5));
    vec2 _e39 = _group_0_binding_0_fs.chromaRes;
    vec4 _e43 = vfxTextureLod(chromaAccTex, vec2((uv + (vec2(mvc.x, -(mvc.y)) / _e39))), 0.0);
    vec2 pred = _e43.xy;
    float _e50 = _group_0_binding_0_fs.useResidual;
    if ((_e50 > 0.5)) {
        vec4 _e56 = vfxTextureLod(residualChromaTex, vec2(uv), 0.0);
        res = _e56.xy;
    }
    vec2 _e58 = res;
    _fs2p_location0 = vec4(clamp((pred + _e58), vec2(0.0), vec2(1.0)), 0.0, 1.0);
    return;
}

`,
    displayYcbcr: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    float chromaGain;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D lumaAccTex;

uniform highp sampler2D chromaAccTex;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

bool outside(vec2 uv) {
    bool local = false;
    if (!(any(lessThan(uv, vec2(0.0))))) {
        local = any(greaterThan(uv, vec2(1.0)));
    } else {
        local = true;
    }
    bool _e13 = local;
    return _e13;
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec4 _e4 = vfxTextureLod(lumaAccTex, vec2(uvContent), 0.0);
    float luma = _e4.x;
    vec4 _e9 = vfxTextureLod(chromaAccTex, vec2(uvContent), 0.0);
    float _e16 = _group_0_binding_0_fs.chromaGain;
    vec2 cbcr = ((_e9.xy - vec2(0.5)) * _e16);
    vec3 rgb = vec3((luma + (1.402 * cbcr.y)), ((luma - (0.344136 * cbcr.x)) - (0.714136 * cbcr.y)), (luma + (1.772 * cbcr.x)));
    bool _e44 = outside(uvContent);
    _fs2p_location0 = (_e44 ? vec4(0.0) : vec4(clamp(rgb, vec3(0.0), vec3(1.0)), 1.0));
    return;
}

`,
};
