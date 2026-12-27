// Generated from tile.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "097b7249a9ac0533";

export const glsl = {
    hex: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    float t;
    float reverse;
    vec2 resolution;
    float time;
    vec4 srcRectUv;
    float count;
    float shadow;
    vec2 sweep;
};
const vec2 SHADOW_OFFSET = vec2(0.05, -0.08);
const vec2 HEX = vec2(1.0, 1.7320508);

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D fromTexture;

uniform highp sampler2D src;

vec4 fragCoord = vec4(0.0);

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

bool inRange(vec2 p) {
    bool local = false;
    if (all(greaterThanEqual(p, vec2(0.0)))) {
        local = all(lessThanEqual(p, vec2(1.0)));
    } else {
        local = false;
    }
    bool _e12 = local;
    return _e12;
}

vec4 sampleFrom(vec2 p_1) {
    vec4 _e4 = vfxTextureLod(fromTexture, vec2(p_1), 0.0);
    return _e4;
}

vec4 sampleTo(vec2 p_2) {
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e9 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = vfxTextureLod(src, vec2((_e5.xy + (p_2 * _e9.zw))), 0.0);
    return _e14;
}

vec4 readFrom(vec2 p_3) {
    bool _e1 = inRange(p_3);
    if (!(_e1)) {
        return vec4(0.0);
    }
    float _e7 = _group_0_binding_0_fs.reverse;
    if ((_e7 > 0.5)) {
        vec4 _e10 = sampleTo(p_3);
        return _e10;
    }
    vec4 _e11 = sampleFrom(p_3);
    return _e11;
}

vec4 readTo(vec2 p_4) {
    bool _e1 = inRange(p_4);
    if (!(_e1)) {
        return vec4(0.0);
    }
    float _e7 = _group_0_binding_0_fs.reverse;
    if ((_e7 > 0.5)) {
        vec4 _e10 = sampleFrom(p_4);
        return _e10;
    }
    vec4 _e11 = sampleTo(p_4);
    return _e11;
}

vec2 flipY(vec2 p_5) {
    return vec2(p_5.x, (1.0 - p_5.y));
}

vec4 fromYUp(vec2 p_6) {
    vec2 _e1 = flipY(p_6);
    vec4 _e2 = readFrom(_e1);
    return _e2;
}

vec4 toYUp(vec2 p_7) {
    vec2 _e1 = flipY(p_7);
    vec4 _e2 = readTo(_e1);
    return _e2;
}

vec4 cellOf(vec2 g) {
    vec4 ids = (floor((vec4(g, (g - vec2(0.5, 1.0))) / vec4(1.0, 1.7320508, 1.0, 1.7320508))) + vec4(0.5));
    vec2 a = (g - (ids.xy * HEX));
    vec2 b = (g - ((ids.zw + vec2(0.5)) * HEX));
    vec2 local_1 = ((dot(a, a) < dot(b, b)) ? a : b);
    return vec4(local_1, (g - local_1));
}

float cellDist(vec2 q) {
    vec2 p_8 = abs(q);
    return max(dot(p_8, vec2(0.5, 0.8660254)), p_8.x);
}

vec4 transitionYUp(vec2 uv, float t) {
    float d = 0.0;
    vec4 toColor = vec4(0.0);
    bool _e2 = inRange(uv);
    if (!(_e2)) {
        return vec4(0.0);
    }
    float _e9 = _group_0_binding_0_fs.resolution.x;
    float _e13 = _group_0_binding_0_fs.resolution.y;
    float _e17 = _group_0_binding_0_fs.count;
    float tilePx = (max(_e9, _e13) / _e17);
    vec2 _e21 = _group_0_binding_0_fs.resolution;
    vec2 extent = ((_e21 * 0.5) / vec2(tilePx));
    vec2 _e31 = _group_0_binding_0_fs.resolution;
    vec4 _e35 = cellOf((((uv - vec2(0.5)) * _e31) / vec2(tilePx)));
    vec2 local_2 = _e35.xy;
    vec2 center = _e35.zw;
    vec2 _e41 = _group_0_binding_0_fs.sweep;
    if (all(equal(_e41, vec2(0.0)))) {
        d = (length(center) / length(extent));
    } else {
        vec2 _e54 = _group_0_binding_0_fs.sweep;
        d = (0.5 + dot((center / (extent * 2.0)), _e54));
    }
    float _e58 = d;
    d = clamp(_e58, 0.0, 1.0);
    float _e62 = d;
    float scale = (1.0 - smoothstep(0.0, 1.0, clamp(((t - (_e62 * 0.6)) / 0.4), 0.0, 1.0)));
    float _e76 = cellDist(local_2);
    float edge = ((_e76 - (0.5 * scale)) * tilePx);
    float inside = (1.0 - smoothstep(0.0, 1.0, edge));
    vec4 _e86 = toYUp(uv);
    toColor = _e86;
    if ((scale <= 0.0)) {
        vec4 _e90 = toColor;
        return _e90;
    }
    float lift = (1.0 - scale);
    float blur = (((0.12 * lift) * tilePx) + 1.0);
    float _e101 = cellDist((local_2 - (SHADOW_OFFSET * lift)));
    float shadowEdge = ((_e101 - (0.5 * scale)) * tilePx);
    float _e108 = _group_0_binding_0_fs.shadow;
    float shade = ((_e108 * smoothstep(0.0, 0.2, lift)) * (1.0 - smoothstep(-(blur), blur, shadowEdge)));
    vec4 _e118 = toColor;
    float _e124 = toColor.w;
    toColor = vec4((_e118.xyz * (1.0 - shade)), max(_e124, shade));
    if ((inside <= 0.0)) {
        vec4 _e129 = toColor;
        return _e129;
    }
    vec2 _e136 = _group_0_binding_0_fs.resolution;
    vec4 _e141 = fromYUp(((((center + (local_2 / vec2(scale))) * tilePx) / _e136) + vec2(0.5)));
    vec4 fromColor = (_e141 * inside);
    vec4 _e143 = toColor;
    return (fromColor + (_e143 * (1.0 - fromColor.w)));
}

vec4 transition(vec2 uv_1, float t_1) {
    vec2 _e2 = flipY(uv_1);
    vec4 _e3 = transitionYUp(_e2, t_1);
    return _e3;
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uvContent = _vs2fs_location1;
    fragCoord = position;
    float _e5 = _group_0_binding_0_fs.t;
    float _e8 = _group_0_binding_0_fs.t;
    float _e13 = _group_0_binding_0_fs.reverse;
    vec4 _e17 = transition(uvContent, ((_e13 > 0.5) ? (1.0 - _e8) : _e5));
    _fs2p_location0 = _e17;
    return;
}

`,
    square: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    float t;
    float reverse;
    vec2 resolution;
    float time;
    vec4 srcRectUv;
    float count;
    float shadow;
    vec2 sweep;
};
const vec2 SHADOW_OFFSET = vec2(0.05, -0.08);

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D fromTexture;

uniform highp sampler2D src;

vec4 fragCoord = vec4(0.0);

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

bool inRange(vec2 p) {
    bool local = false;
    if (all(greaterThanEqual(p, vec2(0.0)))) {
        local = all(lessThanEqual(p, vec2(1.0)));
    } else {
        local = false;
    }
    bool _e12 = local;
    return _e12;
}

vec4 sampleFrom(vec2 p_1) {
    vec4 _e4 = vfxTextureLod(fromTexture, vec2(p_1), 0.0);
    return _e4;
}

vec4 sampleTo(vec2 p_2) {
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e9 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = vfxTextureLod(src, vec2((_e5.xy + (p_2 * _e9.zw))), 0.0);
    return _e14;
}

vec4 readFrom(vec2 p_3) {
    bool _e1 = inRange(p_3);
    if (!(_e1)) {
        return vec4(0.0);
    }
    float _e7 = _group_0_binding_0_fs.reverse;
    if ((_e7 > 0.5)) {
        vec4 _e10 = sampleTo(p_3);
        return _e10;
    }
    vec4 _e11 = sampleFrom(p_3);
    return _e11;
}

vec4 readTo(vec2 p_4) {
    bool _e1 = inRange(p_4);
    if (!(_e1)) {
        return vec4(0.0);
    }
    float _e7 = _group_0_binding_0_fs.reverse;
    if ((_e7 > 0.5)) {
        vec4 _e10 = sampleFrom(p_4);
        return _e10;
    }
    vec4 _e11 = sampleTo(p_4);
    return _e11;
}

vec2 flipY(vec2 p_5) {
    return vec2(p_5.x, (1.0 - p_5.y));
}

vec4 fromYUp(vec2 p_6) {
    vec2 _e1 = flipY(p_6);
    vec4 _e2 = readFrom(_e1);
    return _e2;
}

vec4 toYUp(vec2 p_7) {
    vec2 _e1 = flipY(p_7);
    vec4 _e2 = readTo(_e1);
    return _e2;
}

vec4 cellOf(vec2 g) {
    vec2 center = (floor(g) + vec2(0.5));
    return vec4((g - center), center);
}

float cellDist(vec2 q) {
    vec2 p_8 = abs(q);
    return max(p_8.x, p_8.y);
}

vec4 transitionYUp(vec2 uv, float t) {
    float d = 0.0;
    vec4 toColor = vec4(0.0);
    bool _e2 = inRange(uv);
    if (!(_e2)) {
        return vec4(0.0);
    }
    float _e9 = _group_0_binding_0_fs.resolution.x;
    float _e13 = _group_0_binding_0_fs.resolution.y;
    float _e17 = _group_0_binding_0_fs.count;
    float tilePx = (max(_e9, _e13) / _e17);
    vec2 _e21 = _group_0_binding_0_fs.resolution;
    vec2 extent = ((_e21 * 0.5) / vec2(tilePx));
    vec2 _e31 = _group_0_binding_0_fs.resolution;
    vec4 _e35 = cellOf((((uv - vec2(0.5)) * _e31) / vec2(tilePx)));
    vec2 local_1 = _e35.xy;
    vec2 center_1 = _e35.zw;
    vec2 _e41 = _group_0_binding_0_fs.sweep;
    if (all(equal(_e41, vec2(0.0)))) {
        d = (length(center_1) / length(extent));
    } else {
        vec2 _e54 = _group_0_binding_0_fs.sweep;
        d = (0.5 + dot((center_1 / (extent * 2.0)), _e54));
    }
    float _e58 = d;
    d = clamp(_e58, 0.0, 1.0);
    float _e62 = d;
    float scale = (1.0 - smoothstep(0.0, 1.0, clamp(((t - (_e62 * 0.6)) / 0.4), 0.0, 1.0)));
    float _e76 = cellDist(local_1);
    float edge = ((_e76 - (0.5 * scale)) * tilePx);
    float inside = (1.0 - smoothstep(0.0, 1.0, edge));
    vec4 _e86 = toYUp(uv);
    toColor = _e86;
    if ((scale <= 0.0)) {
        vec4 _e90 = toColor;
        return _e90;
    }
    float lift = (1.0 - scale);
    float blur = (((0.12 * lift) * tilePx) + 1.0);
    float _e101 = cellDist((local_1 - (SHADOW_OFFSET * lift)));
    float shadowEdge = ((_e101 - (0.5 * scale)) * tilePx);
    float _e108 = _group_0_binding_0_fs.shadow;
    float shade = ((_e108 * smoothstep(0.0, 0.2, lift)) * (1.0 - smoothstep(-(blur), blur, shadowEdge)));
    vec4 _e118 = toColor;
    float _e124 = toColor.w;
    toColor = vec4((_e118.xyz * (1.0 - shade)), max(_e124, shade));
    if ((inside <= 0.0)) {
        vec4 _e129 = toColor;
        return _e129;
    }
    vec2 _e136 = _group_0_binding_0_fs.resolution;
    vec4 _e141 = fromYUp(((((center_1 + (local_1 / vec2(scale))) * tilePx) / _e136) + vec2(0.5)));
    vec4 fromColor = (_e141 * inside);
    vec4 _e143 = toColor;
    return (fromColor + (_e143 * (1.0 - fromColor.w)));
}

vec4 transition(vec2 uv_1, float t_1) {
    vec2 _e2 = flipY(uv_1);
    vec4 _e3 = transitionYUp(_e2, t_1);
    return _e3;
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uvContent = _vs2fs_location1;
    fragCoord = position;
    float _e5 = _group_0_binding_0_fs.t;
    float _e8 = _group_0_binding_0_fs.t;
    float _e13 = _group_0_binding_0_fs.reverse;
    vec4 _e17 = transition(uvContent, ((_e13 > 0.5) ? (1.0 - _e8) : _e5));
    _fs2p_location0 = _e17;
    return;
}

`,
};
