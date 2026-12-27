// Generated from zoom-blur.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "b0b0c2c2fb31aea7";

export const glsl = {
    zoomBlur: `#version 300 es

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

vec4 splitRead(vec2 uvr, vec2 uvg, vec2 uvb, bool to) {
    vec4 r = vec4(0.0);
    vec4 g = vec4(0.0);
    vec4 b = vec4(0.0);
    if (to) {
        vec4 _e7 = toYUp(uvr);
        r = _e7;
        vec4 _e8 = toYUp(uvg);
        g = _e8;
        vec4 _e9 = toYUp(uvb);
        b = _e9;
    } else {
        vec4 _e10 = fromYUp(uvr);
        r = _e10;
        vec4 _e11 = fromYUp(uvg);
        g = _e11;
        vec4 _e12 = fromYUp(uvb);
        b = _e12;
    }
    float _e14 = r.x;
    float _e16 = g.y;
    float _e18 = b.z;
    float _e20 = r.w;
    float _e22 = g.w;
    float _e25 = b.w;
    return vec4(_e14, _e16, _e18, (((_e20 + _e22) + _e25) / 3.0));
}

float ign(vec2 p_8) {
    return fract((52.982918 * fract(dot(p_8, vec2(0.06711056, 0.00583715)))));
}

vec4 transitionYUp(vec2 uv, float t) {
    vec4 c1_ = vec4(0.0);
    vec4 c2_ = vec4(0.0);
    float n = 0.0;
    vec2 _e2 = fragCoordYUp();
    float _e3 = ign(_e2);
    float blur = sin((t * 3.141593));
    vec2 offset = ((vec2(((t * 2.0) - 1.0), 0.0) * 0.01) * blur);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            float _e79 = n;
            n = (_e79 + 1.0);
        }
        loop_init = false;
        float _e24 = n;
        if ((_e24 < 16.0)) {
        } else {
            break;
        }
        {
            float _e27 = n;
            float i = (_e27 + _e3);
            vec2 uvr_1 = ((((uv - vec2(0.5)) * (1.0 - ((blur * i) * 0.02))) + (offset * i)) + vec2(0.5));
            vec2 uvg_1 = ((((uv - vec2(0.5)) * (1.0 - ((blur * i) * 0.04))) + (offset * i)) + vec2(0.5));
            vec2 uvb_1 = ((((uv - vec2(0.5)) * (1.0 - ((blur * i) * 0.05))) + (offset * i)) + vec2(0.5));
            vec4 _e71 = c1_;
            vec4 _e73 = splitRead(uvr_1, uvg_1, uvb_1, false);
            c1_ = (_e71 + _e73);
            vec4 _e75 = c2_;
            vec4 _e77 = splitRead(uvr_1, uvg_1, uvb_1, true);
            c2_ = (_e75 + _e77);
        }
    }
    vec4 _e82 = c1_;
    vec4 _e86 = c2_;
    return mix((_e82 / vec4(16.0)), (_e86 / vec4(16.0)), t);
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
