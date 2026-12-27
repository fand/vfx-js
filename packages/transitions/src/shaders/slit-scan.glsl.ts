// Generated from slit-scan.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "105043187ea42f00";

export const glsl = {
    slitScan: `#version 300 es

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
const vec3 LAG = vec3(0.0, 0.2, 0.4);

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

vec4 splitRead(float xr, float xg, float xb, float y, bool to) {
    vec4 r = vec4(0.0);
    vec4 g = vec4(0.0);
    vec4 b = vec4(0.0);
    if (to) {
        vec4 _e9 = toYUp(vec2(xr, y));
        r = _e9;
        vec4 _e11 = toYUp(vec2(xg, y));
        g = _e11;
        vec4 _e13 = toYUp(vec2(xb, y));
        b = _e13;
    } else {
        vec4 _e15 = fromYUp(vec2(xr, y));
        r = _e15;
        vec4 _e17 = fromYUp(vec2(xg, y));
        g = _e17;
        vec4 _e19 = fromYUp(vec2(xb, y));
        b = _e19;
    }
    float _e21 = r.x;
    float _e23 = g.y;
    float _e25 = b.z;
    float _e27 = r.w;
    float _e29 = g.w;
    float _e32 = b.w;
    return vec4(_e21, _e23, _e25, (((_e27 + _e29) + _e32) / 3.0));
}

vec4 transitionYUp(vec2 uv, float t) {
    vec4 c = vec4(0.0);
    bool _e2 = inRange(uv);
    if (!(_e2)) {
        return vec4(0.0);
    }
    float mixT = smoothstep(0.48, 0.52, t);
    if ((mixT < 1.0)) {
        vec3 line = (vec3((clamp((t / 0.48), 0.0, 1.0) * 1.4)) - LAG);
        vec3 x = clamp(max(vec3(uv.x), line), vec3(0.0), vec3(1.0));
        vec4 _e32 = c;
        vec4 _e38 = splitRead(x.x, x.y, x.z, uv.y, false);
        c = (_e32 + (_e38 * (1.0 - mixT)));
    }
    if ((mixT > 0.0)) {
        vec3 line_1 = (vec3((clamp(((t - 0.52) / 0.48), 0.0, 1.0) * 1.4)) - LAG);
        vec3 x_1 = clamp(min(vec3(uv.x), line_1), vec3(0.0), vec3(1.0));
        vec4 _e64 = c;
        vec4 _e70 = splitRead(x_1.x, x_1.y, x_1.z, uv.y, true);
        c = (_e64 + (_e70 * mixT));
    }
    vec4 _e73 = c;
    return _e73;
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
