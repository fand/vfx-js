// Generated from pixelsort.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "cb160dfbb976cc97";

export const glsl = {
    rank: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec2 lowSize;
    vec2 boxSize;
    vec2 imgSize;
    vec2 rot;
    float threshold;
    float thresholdHigh;
    int keyMode;
    int direction;
    int axis;
    int masked;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

float key(vec3 c, int mode) {
    float h = 0.0;
    if ((mode == 0)) {
        return dot(c, vec3(0.299, 0.587, 0.114));
    }
    if ((mode == 1)) {
        return c.x;
    }
    if ((mode == 2)) {
        return c.y;
    }
    if ((mode == 3)) {
        return c.z;
    }
    float mx = max(max(c.x, c.y), c.z);
    float mn = min(min(c.x, c.y), c.z);
    float d = (mx - mn);
    if ((mode == 5)) {
        return ((mx > 0.0) ? (d / mx) : 0.0);
    }
    if ((d < 1e-5)) {
        return 0.0;
    }
    if ((mx == c.x)) {
        h = (((c.y - c.z) / d) + ((c.y < c.z) ? 6.0 : 0.0));
    } else {
        if ((mx == c.y)) {
            h = (((c.z - c.x) / d) + 2.0);
        } else {
            h = (((c.x - c.y) / d) + 4.0);
        }
    }
    float _e67 = h;
    return (_e67 / 6.0);
}

ivec2 toXY(int a, int b) {
    int _e6 = _group_0_binding_0_fs.axis;
    return ((_e6 == 0) ? ivec2(a, b) : ivec2(b, a));
}

vec4 loadCell(highp sampler2D tex, ivec2 p) {
    float _e6 = _group_0_binding_0_fs.lowSize.y;
    vec4 _e14 = vfxTexelFetch(tex, ivec2(p.x, ((int(_e6) - 1) - p.y)), 0);
    return _e14;
}

vec2 boxToSrc(vec2 boxPx) {
    vec2 rot = _group_0_binding_0_fs.rot;
    vec2 dSrc = vec2(((rot.x * boxPx.x) + (rot.y * boxPx.y)), ((-(rot.y) * boxPx.x) + (rot.x * boxPx.y)));
    vec2 _e22 = _group_0_binding_0_fs.imgSize;
    return (dSrc + (_e22 * 0.5));
}

bool insideSrc(int a_1, int b_1) {
    bool local_2 = false;
    bool local_3 = false;
    bool local_4 = false;
    ivec2 _e2 = toXY(a_1, b_1);
    vec2 _e9 = _group_0_binding_0_fs.lowSize;
    vec2 _e13 = _group_0_binding_0_fs.boxSize;
    vec2 _e17 = _group_0_binding_0_fs.boxSize;
    vec2 boxPx_1 = ((((vec2(_e2) + vec2(0.5)) / _e9) * _e13) - (_e17 * 0.5));
    vec2 _e21 = boxToSrc(boxPx_1);
    float _e25 = _group_0_binding_0_fs.boxSize.y;
    float _e29 = _group_0_binding_0_fs.lowSize.y;
    float _e34 = _group_0_binding_0_fs.boxSize.x;
    float _e38 = _group_0_binding_0_fs.lowSize.x;
    int _e42 = _group_0_binding_0_fs.axis;
    float m = ((_e42 == 0) ? (_e34 / _e38) : (_e25 / _e29));
    if ((_e21.x >= -(m))) {
        float _e55 = _group_0_binding_0_fs.imgSize.x;
        local_2 = (_e21.x <= (_e55 + m));
    } else {
        local_2 = false;
    }
    bool _e59 = local_2;
    if (_e59) {
        local_3 = (_e21.y >= -(m));
    } else {
        local_3 = false;
    }
    bool _e66 = local_3;
    if (_e66) {
        float _e73 = _group_0_binding_0_fs.imgSize.y;
        local_4 = (_e21.y <= (_e73 + m));
    } else {
        local_4 = false;
    }
    bool _e77 = local_4;
    return _e77;
}

bool runActive(int a_2, int b_2) {
    bool local_5 = false;
    bool local_6 = false;
    int _e4 = _group_0_binding_0_fs.masked;
    if ((_e4 == 1)) {
        bool _e9 = insideSrc(a_2, b_2);
        local_5 = !(_e9);
    } else {
        local_5 = false;
    }
    bool _e12 = local_5;
    if (_e12) {
        return false;
    }
    ivec2 _e15 = toXY(a_2, b_2);
    vec4 _e16 = loadCell(src, _e15);
    int _e20 = _group_0_binding_0_fs.keyMode;
    float _e21 = key(_e16.xyz, _e20);
    float _e24 = _group_0_binding_0_fs.threshold;
    if ((_e21 >= _e24)) {
        float _e30 = _group_0_binding_0_fs.thresholdHigh;
        local_6 = (_e21 <= _e30);
    } else {
        local_6 = false;
    }
    bool _e33 = local_6;
    return _e33;
}

ivec2 scanSegment(int a_3, int b_3, int len) {
    int segStart = 0;
    int i_1 = 0;
    bool local_7 = false;
    bool local_8 = false;
    int segEnd = 0;
    int i_2 = 0;
    bool local_9 = false;
    bool local_10 = false;
    segStart = a_3;
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e33 = i_1;
            i_1 = (_e33 + 1);
        }
        loop_init = false;
        int _e6 = i_1;
        if ((_e6 < 8192)) {
        } else {
            break;
        }
        {
            int _e9 = segStart;
            if (!((_e9 <= 0))) {
                int _e15 = i_1;
                local_7 = (_e15 >= len);
            } else {
                local_7 = true;
            }
            bool _e18 = local_7;
            if (!(_e18)) {
                int _e22 = segStart;
                bool _e25 = runActive((_e22 - 1), b_3);
                local_8 = !(_e25);
            } else {
                local_8 = true;
            }
            bool _e28 = local_8;
            if (_e28) {
                break;
            }
            int _e30 = segStart;
            segStart = (_e30 - 1);
        }
    }
    segEnd = (a_3 + 1);
    bool loop_init_1 = true;
    while(true) {
        if (!loop_init_1) {
            int _e64 = i_2;
            i_2 = (_e64 + 1);
        }
        loop_init_1 = false;
        int _e40 = i_2;
        if ((_e40 < 8192)) {
        } else {
            break;
        }
        {
            int _e43 = segEnd;
            if (!((_e43 >= len))) {
                int _e48 = i_2;
                local_9 = (_e48 >= len);
            } else {
                local_9 = true;
            }
            bool _e51 = local_9;
            if (!(_e51)) {
                int _e55 = segEnd;
                bool _e56 = runActive(_e55, b_3);
                local_10 = !(_e56);
            } else {
                local_10 = true;
            }
            bool _e59 = local_10;
            if (_e59) {
                break;
            }
            int _e61 = segEnd;
            segEnd = (_e61 + 1);
        }
    }
    int _e66 = segStart;
    int _e67 = segEnd;
    return ivec2(_e66, _e67);
}

int axisLength() {
    float _e3 = _group_0_binding_0_fs.lowSize.y;
    float _e7 = _group_0_binding_0_fs.lowSize.x;
    int _e10 = _group_0_binding_0_fs.axis;
    return int(((_e10 == 0) ? _e7 : _e3));
}

void main() {
    vec4 pos = vfxFragCoord();
    int rank = 0;
    int i = 0;
    bool local = false;
    bool local_1 = false;
    ivec2 pTop = ivec2(pos.xy);
    float _e7 = _group_0_binding_0_fs.lowSize.y;
    ivec2 p_1 = ivec2(pTop.x, ((int(_e7) - 1) - pTop.y));
    int _e18 = _group_0_binding_0_fs.axis;
    int a_4 = ((_e18 == 0) ? p_1.x : p_1.y);
    int _e26 = _group_0_binding_0_fs.axis;
    int b_4 = ((_e26 == 0) ? p_1.y : p_1.x);
    bool _e30 = runActive(a_4, b_4);
    if (!(_e30)) {
        _fs2p_location0 = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
    vec4 _e38 = loadCell(src, p_1);
    int _e42 = _group_0_binding_0_fs.keyMode;
    float _e43 = key(_e38.xyz, _e42);
    int _e44 = axisLength();
    ivec2 _e45 = scanSegment(a_4, b_4, _e44);
    i = _e45.x;
    bool loop_init_2 = true;
    while(true) {
        if (!loop_init_2) {
            int _e88 = i;
            i = (_e88 + 1);
        }
        loop_init_2 = false;
        int _e50 = i;
        if ((_e50 < _e45.y)) {
        } else {
            break;
        }
        {
            int _e53 = i;
            if ((_e53 == a_4)) {
                continue;
            }
            int _e56 = i;
            ivec2 _e57 = toXY(_e56, b_4);
            vec4 _e58 = loadCell(src, _e57);
            int _e62 = _group_0_binding_0_fs.keyMode;
            float _e63 = key(_e58.xyz, _e62);
            int _e68 = _group_0_binding_0_fs.direction;
            bool before = ((_e68 == 0) ? (_e63 < _e43) : (_e63 > _e43));
            if (!(before)) {
                if ((_e63 == _e43)) {
                    int _e78 = i;
                    local_1 = (_e78 < a_4);
                } else {
                    local_1 = false;
                }
                bool _e81 = local_1;
                local = _e81;
            } else {
                local = true;
            }
            bool _e83 = local;
            if (_e83) {
                int _e85 = rank;
                rank = (_e85 + 1);
            }
        }
    }
    int _e90 = rank;
    _fs2p_location0 = vec4(float(_e90), float((_e45.y - _e45.x)), 0.0, 1.0);
    return;
}

`,
    gather: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec2 lowSize;
    vec2 boxSize;
    vec2 imgSize;
    vec2 rot;
    float threshold;
    float thresholdHigh;
    int keyMode;
    int direction;
    int axis;
    int masked;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

uniform highp sampler2D srcHi;

uniform highp sampler2D rankTex;

smooth in vec2 _vs2fs_location0;
smooth in vec2 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

float key(vec3 c, int mode) {
    float h = 0.0;
    if ((mode == 0)) {
        return dot(c, vec3(0.299, 0.587, 0.114));
    }
    if ((mode == 1)) {
        return c.x;
    }
    if ((mode == 2)) {
        return c.y;
    }
    if ((mode == 3)) {
        return c.z;
    }
    float mx = max(max(c.x, c.y), c.z);
    float mn = min(min(c.x, c.y), c.z);
    float d = (mx - mn);
    if ((mode == 5)) {
        return ((mx > 0.0) ? (d / mx) : 0.0);
    }
    if ((d < 1e-5)) {
        return 0.0;
    }
    if ((mx == c.x)) {
        h = (((c.y - c.z) / d) + ((c.y < c.z) ? 6.0 : 0.0));
    } else {
        if ((mx == c.y)) {
            h = (((c.z - c.x) / d) + 2.0);
        } else {
            h = (((c.x - c.y) / d) + 4.0);
        }
    }
    float _e67 = h;
    return (_e67 / 6.0);
}

ivec2 toXY(int a, int b) {
    int _e6 = _group_0_binding_0_fs.axis;
    return ((_e6 == 0) ? ivec2(a, b) : ivec2(b, a));
}

vec4 loadCell(highp sampler2D tex, ivec2 p) {
    float _e6 = _group_0_binding_0_fs.lowSize.y;
    vec4 _e14 = vfxTexelFetch(tex, ivec2(p.x, ((int(_e6) - 1) - p.y)), 0);
    return _e14;
}

vec2 boxToSrc(vec2 boxPx) {
    vec2 rot = _group_0_binding_0_fs.rot;
    vec2 dSrc = vec2(((rot.x * boxPx.x) + (rot.y * boxPx.y)), ((-(rot.y) * boxPx.x) + (rot.x * boxPx.y)));
    vec2 _e22 = _group_0_binding_0_fs.imgSize;
    return (dSrc + (_e22 * 0.5));
}

bool insideSrc(int a_1, int b_1) {
    bool local_3 = false;
    bool local_4 = false;
    bool local_5 = false;
    ivec2 _e2 = toXY(a_1, b_1);
    vec2 _e9 = _group_0_binding_0_fs.lowSize;
    vec2 _e13 = _group_0_binding_0_fs.boxSize;
    vec2 _e17 = _group_0_binding_0_fs.boxSize;
    vec2 boxPx_1 = ((((vec2(_e2) + vec2(0.5)) / _e9) * _e13) - (_e17 * 0.5));
    vec2 _e21 = boxToSrc(boxPx_1);
    float _e25 = _group_0_binding_0_fs.boxSize.y;
    float _e29 = _group_0_binding_0_fs.lowSize.y;
    float _e34 = _group_0_binding_0_fs.boxSize.x;
    float _e38 = _group_0_binding_0_fs.lowSize.x;
    int _e42 = _group_0_binding_0_fs.axis;
    float m = ((_e42 == 0) ? (_e34 / _e38) : (_e25 / _e29));
    if ((_e21.x >= -(m))) {
        float _e55 = _group_0_binding_0_fs.imgSize.x;
        local_3 = (_e21.x <= (_e55 + m));
    } else {
        local_3 = false;
    }
    bool _e59 = local_3;
    if (_e59) {
        local_4 = (_e21.y >= -(m));
    } else {
        local_4 = false;
    }
    bool _e66 = local_4;
    if (_e66) {
        float _e73 = _group_0_binding_0_fs.imgSize.y;
        local_5 = (_e21.y <= (_e73 + m));
    } else {
        local_5 = false;
    }
    bool _e77 = local_5;
    return _e77;
}

bool runActive(int a_2, int b_2) {
    bool local_6 = false;
    bool local_7 = false;
    int _e4 = _group_0_binding_0_fs.masked;
    if ((_e4 == 1)) {
        bool _e9 = insideSrc(a_2, b_2);
        local_6 = !(_e9);
    } else {
        local_6 = false;
    }
    bool _e12 = local_6;
    if (_e12) {
        return false;
    }
    ivec2 _e15 = toXY(a_2, b_2);
    vec4 _e16 = loadCell(src, _e15);
    int _e20 = _group_0_binding_0_fs.keyMode;
    float _e21 = key(_e16.xyz, _e20);
    float _e24 = _group_0_binding_0_fs.threshold;
    if ((_e21 >= _e24)) {
        float _e30 = _group_0_binding_0_fs.thresholdHigh;
        local_7 = (_e21 <= _e30);
    } else {
        local_7 = false;
    }
    bool _e33 = local_7;
    return _e33;
}

ivec2 scanSegment(int a_3, int b_3, int len) {
    int segStart = 0;
    int i_1 = 0;
    bool local_8 = false;
    bool local_9 = false;
    int segEnd = 0;
    int i_2 = 0;
    bool local_10 = false;
    bool local_11 = false;
    segStart = a_3;
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e33 = i_1;
            i_1 = (_e33 + 1);
        }
        loop_init = false;
        int _e6 = i_1;
        if ((_e6 < 8192)) {
        } else {
            break;
        }
        {
            int _e9 = segStart;
            if (!((_e9 <= 0))) {
                int _e15 = i_1;
                local_8 = (_e15 >= len);
            } else {
                local_8 = true;
            }
            bool _e18 = local_8;
            if (!(_e18)) {
                int _e22 = segStart;
                bool _e25 = runActive((_e22 - 1), b_3);
                local_9 = !(_e25);
            } else {
                local_9 = true;
            }
            bool _e28 = local_9;
            if (_e28) {
                break;
            }
            int _e30 = segStart;
            segStart = (_e30 - 1);
        }
    }
    segEnd = (a_3 + 1);
    bool loop_init_1 = true;
    while(true) {
        if (!loop_init_1) {
            int _e64 = i_2;
            i_2 = (_e64 + 1);
        }
        loop_init_1 = false;
        int _e40 = i_2;
        if ((_e40 < 8192)) {
        } else {
            break;
        }
        {
            int _e43 = segEnd;
            if (!((_e43 >= len))) {
                int _e48 = i_2;
                local_10 = (_e48 >= len);
            } else {
                local_10 = true;
            }
            bool _e51 = local_10;
            if (!(_e51)) {
                int _e55 = segEnd;
                bool _e56 = runActive(_e55, b_3);
                local_11 = !(_e56);
            } else {
                local_11 = true;
            }
            bool _e59 = local_11;
            if (_e59) {
                break;
            }
            int _e61 = segEnd;
            segEnd = (_e61 + 1);
        }
    }
    int _e66 = segStart;
    int _e67 = segEnd;
    return ivec2(_e66, _e67);
}

int axisLength() {
    float _e3 = _group_0_binding_0_fs.lowSize.y;
    float _e7 = _group_0_binding_0_fs.lowSize.x;
    int _e10 = _group_0_binding_0_fs.axis;
    return int(((_e10 == 0) ? _e7 : _e3));
}

bool outside(vec2 uv_1) {
    bool local_12 = false;
    if (!(any(lessThan(uv_1, vec2(0.0))))) {
        local_12 = any(greaterThan(uv_1, vec2(1.0)));
    } else {
        local_12 = true;
    }
    bool _e13 = local_12;
    return _e13;
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec2 uvContent = _vs2fs_location1;
    vec2 uvSrc = _vs2fs_location2;
    bool local = false;
    bool local_1 = false;
    bool local_2 = false;
    int i = 0;
    int _e5 = _group_0_binding_0_fs.masked;
    vec2 pTop = ((_e5 == 1) ? uv : uvContent);
    int _e13 = _group_0_binding_0_fs.masked;
    vec4 hi = vfxTextureLod(srcHi, vec2(((_e13 == 1) ? uv : uvSrc)), 0.0);
    bool _e19 = outside(pTop);
    if (_e19) {
        _fs2p_location0 = vec4(0.0);
        return;
    }
    vec2 p_1 = vec2(pTop.x, (1.0 - pTop.y));
    int _e29 = _group_0_binding_0_fs.masked;
    if ((_e29 == 1)) {
        vec2 _e34 = _group_0_binding_0_fs.boxSize;
        vec2 _e38 = _group_0_binding_0_fs.boxSize;
        vec2 _e42 = boxToSrc(((p_1 * _e34) - (_e38 * 0.5)));
        if (!((_e42.x < 0.0))) {
            float _e53 = _group_0_binding_0_fs.imgSize.x;
            local = (_e42.x > _e53);
        } else {
            local = true;
        }
        bool _e56 = local;
        if (!(_e56)) {
            local_1 = (_e42.y < 0.0);
        } else {
            local_1 = true;
        }
        bool _e64 = local_1;
        if (!(_e64)) {
            float _e72 = _group_0_binding_0_fs.imgSize.y;
            local_2 = (_e42.y > _e72);
        } else {
            local_2 = true;
        }
        bool _e75 = local_2;
        if (_e75) {
            _fs2p_location0 = vec4(0.0);
            return;
        }
    }
    float _e82 = _group_0_binding_0_fs.lowSize.y;
    float _e89 = _group_0_binding_0_fs.lowSize.x;
    int _e94 = _group_0_binding_0_fs.axis;
    int lowA = ((_e94 == 0) ? int((p_1.x * _e89)) : int((p_1.y * _e82)));
    float _e102 = _group_0_binding_0_fs.lowSize.x;
    float _e109 = _group_0_binding_0_fs.lowSize.y;
    int _e114 = _group_0_binding_0_fs.axis;
    int b_4 = ((_e114 == 0) ? int((p_1.y * _e109)) : int((p_1.x * _e102)));
    bool _e118 = runActive(lowA, b_4);
    if (!(_e118)) {
        _fs2p_location0 = hi;
        return;
    }
    int _e120 = axisLength();
    ivec2 _e121 = scanSegment(lowA, b_4, _e120);
    int targetRank = (lowA - _e121.x);
    i = _e121.x;
    bool loop_init_2 = true;
    while(true) {
        if (!loop_init_2) {
            int _e145 = i;
            i = (_e145 + 1);
        }
        loop_init_2 = false;
        int _e126 = i;
        if ((_e126 < _e121.y)) {
        } else {
            break;
        }
        {
            int _e130 = i;
            ivec2 _e131 = toXY(_e130, b_4);
            vec4 _e132 = loadCell(rankTex, _e131);
            int r = int((_e132.x + 0.5));
            if ((r == targetRank)) {
                int _e138 = i;
                if ((_e138 == lowA)) {
                    _fs2p_location0 = hi;
                    return;
                }
                int _e141 = i;
                ivec2 _e142 = toXY(_e141, b_4);
                vec4 _e143 = loadCell(src, _e142);
                _fs2p_location0 = _e143;
                return;
            }
        }
    }
    _fs2p_location0 = hi;
    return;
}

`,
    bypass: `#version 300 es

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
    copy: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 _e3 = vfxTexture(src, vec2(uv));
    _fs2p_location0 = _e3;
    return;
}

`,
    rotateIn: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec2 srcSize;
    vec2 boxSize;
    vec2 rot;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec2 _e8 = _group_0_binding_0_fs.boxSize;
    vec2 _e12 = _group_0_binding_0_fs.boxSize;
    vec2 dBox = ((vec2(uv.x, (1.0 - uv.y)) * _e8) - (_e12 * 0.5));
    float _e19 = _group_0_binding_0_fs.rot.x;
    float _e25 = _group_0_binding_0_fs.rot.y;
    float _e32 = _group_0_binding_0_fs.rot.y;
    float _e39 = _group_0_binding_0_fs.rot.x;
    vec2 dSrc = vec2(((_e19 * dBox.x) + (_e25 * dBox.y)), ((-(_e32) * dBox.x) + (_e39 * dBox.y)));
    vec2 _e46 = _group_0_binding_0_fs.srcSize;
    vec2 _e52 = _group_0_binding_0_fs.srcSize;
    vec2 uvS = clamp(((dSrc + (_e46 * 0.5)) / _e52), vec2(0.0), vec2(1.0));
    vec4 _e63 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e72 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e76 = vfxTexture(src, vec2((_e63.xy + (vec2(uvS.x, (1.0 - uvS.y)) * _e72.zw))));
    _fs2p_location0 = _e76;
    return;
}

`,
    rotateOut: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 srcSize;
    vec2 boxSize;
    vec2 rot;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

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
    vec2 _e8 = _group_0_binding_0_fs.srcSize;
    vec2 _e12 = _group_0_binding_0_fs.srcSize;
    vec2 dSrc = ((vec2(uvContent.x, (1.0 - uvContent.y)) * _e8) - (_e12 * 0.5));
    float _e19 = _group_0_binding_0_fs.rot.x;
    float _e25 = _group_0_binding_0_fs.rot.y;
    float _e32 = _group_0_binding_0_fs.rot.y;
    float _e38 = _group_0_binding_0_fs.rot.x;
    vec2 dBox = vec2(((_e19 * dSrc.x) - (_e25 * dSrc.y)), ((_e32 * dSrc.x) + (_e38 * dSrc.y)));
    vec2 _e45 = _group_0_binding_0_fs.boxSize;
    vec2 _e51 = _group_0_binding_0_fs.boxSize;
    vec2 uvB = ((dBox + (_e45 * 0.5)) / _e51);
    vec4 color = vfxTextureLod(src, vec2(vec2(uvB.x, (1.0 - uvB.y))), 0.0);
    bool _e64 = outside(uvContent);
    _fs2p_location0 = (_e64 ? vec4(0.0) : color);
    return;
}

`,
};
