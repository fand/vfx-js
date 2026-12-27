// Generated from swipe.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "c0b0c48e18d02d19";

export const glsl = {
    swipe: `#version 300 es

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
    vec2 direction;
    float targetHeight;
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

vec2 fragCoordYUp() {
    float _e2 = fragCoord.x;
    float _e5 = _group_0_binding_0_fs.targetHeight;
    float _e8 = fragCoord.y;
    return vec2(_e2, (_e5 - _e8));
}

float ign(vec2 p_8) {
    return fract((52.982918 * fract(dot(p_8, vec2(0.06711056, 0.00583715)))));
}

vec4 strip(vec2 p_9) {
    bool _e1 = inRange(p_9);
    if (_e1) {
        vec4 _e2 = fromYUp(p_9);
        return _e2;
    }
    vec2 _e5 = _group_0_binding_0_fs.direction;
    vec4 _e7 = toYUp((p_9 + _e5));
    return _e7;
}

vec4 transitionYUp(vec2 uv, float t) {
    vec4 c = vec4(0.0);
    float i = 0.0;
    bool _e2 = inRange(uv);
    if (!(_e2)) {
        return vec4(0.0);
    }
    float speed = sin((t * 3.141593));
    vec2 _e11 = _group_0_binding_0_fs.direction;
    vec2 scale = (vec2(1.0) + ((abs(_e11) * speed) * 0.6));
    vec2 _e28 = _group_0_binding_0_fs.direction;
    vec2 p_10 = ((((uv - vec2(0.5)) / scale) + vec2(0.5)) - (_e28 * t));
    vec2 _e31 = fragCoordYUp();
    float _e32 = ign(_e31);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            float _e58 = i;
            i = (_e58 + 1.0);
        }
        loop_init = false;
        float _e38 = i;
        if ((_e38 < 16.0)) {
        } else {
            break;
        }
        {
            float _e41 = i;
            float k = (((_e41 + _e32) / 16.0) - 0.5);
            vec4 _e47 = c;
            vec2 _e50 = _group_0_binding_0_fs.direction;
            vec4 _e56 = strip((p_10 + (((_e50 * k) * speed) * 0.2)));
            c = (_e47 + _e56);
        }
    }
    vec4 _e61 = c;
    return (_e61 / vec4(16.0));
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
