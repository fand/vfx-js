// Generated from pixel-stretch.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "24c8678ce005507d";

export const glsl = {
    pixelStretch: `#version 300 es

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
};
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

float smin(float a, float b, float k) {
    float h = clamp((0.5 + ((0.5 * (b - a)) / k)), 0.0, 1.0);
    return (mix(b, a, h) - ((k * h) * (1.0 - h)));
}

float smax(float a_1, float b_1, float k_1) {
    float _e5 = smin(-(a_1), -(b_1), k_1);
    return -(_e5);
}

vec4 transitionYUp(vec2 uv, float t) {
    vec4 c = vec4(0.0);
    bool _e2 = inRange(uv);
    if (!(_e2)) {
        return vec4(0.0);
    }
    float mixT = smoothstep(0.4, 0.6, t);
    if ((mixT < 1.0)) {
        float line = mix(1.05, -0.05, smoothstep(0.0, 0.4, t));
        float _e22 = smin(uv.y, line, 0.05);
        float y = clamp(_e22, 0.0, 1.0);
        vec4 _e26 = c;
        vec4 _e29 = fromYUp(vec2(uv.x, y));
        c = (_e26 + (_e29 * (1.0 - mixT)));
    }
    if ((mixT > 0.0)) {
        float line_1 = mix(1.05, -0.05, smoothstep(0.6, 1.0, t));
        float _e44 = smax(uv.y, line_1, 0.05);
        float y_1 = clamp(_e44, 0.0, 1.0);
        vec4 _e48 = c;
        vec4 _e51 = toYUp(vec2(uv.x, y_1));
        c = (_e48 + (_e51 * mixT));
    }
    vec4 _e54 = c;
    return _e54;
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
