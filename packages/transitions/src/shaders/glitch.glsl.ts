// Generated from glitch.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "faa386abe053179f";

export const glsl = {
    glitch: `#version 300 es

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
    float amount;
    float speed;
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

float gnoise(float y) {
    return ((sin((y * 7.0)) * sin((y * 17.0))) * sin((y * 59.0)));
}

vec2 gnoise2_(vec2 p_8) {
    float _e2 = gnoise(p_8.x);
    float _e6 = gnoise((p_8.y + 100.0));
    return vec2(_e2, _e6);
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

vec4 transitionYUp(vec2 uv, float t) {
    vec2 uvr_1 = vec2(0.0);
    vec2 uvg_1 = vec2(0.0);
    vec2 uvb_1 = vec2(0.0);
    bool _e2 = inRange(uv);
    if (!(_e2)) {
        return vec4(0.0);
    }
    float _e18 = _group_0_binding_0_fs.amount;
    float shift = (sin(((floor(((t * 10.0) + 0.5)) / 10.0) * 3.141593)) * _e18);
    float _e22 = _group_0_binding_0_fs.speed;
    float n = (t * _e22);
    uvr_1 = uv;
    uvg_1 = uv;
    uvb_1 = uv;
    float _e31 = gnoise(((n * 3.0) + 10.0));
    if ((_e31 > 0.0)) {
        vec2 _e34 = uvr_1;
        vec2 _e42 = gnoise2_(vec2(floor((n * 21.0)), floor((n * 31.0))));
        uvr_1 = (_e34 + ((_e42 * vec2(1.0, 0.1)) * shift));
        vec2 _e49 = uvg_1;
        vec2 _e57 = gnoise2_(vec2(floor((n * 22.0)), floor((n * 32.0))));
        uvg_1 = (_e49 + ((_e57 * vec2(1.0, 0.1)) * shift));
        vec2 _e64 = uvb_1;
        vec2 _e72 = gnoise2_(vec2(floor((n * 23.0)), floor((n * 33.0))));
        uvb_1 = (_e64 + ((_e72 * vec2(1.0, 0.1)) * shift));
    }
    vec2 _e79 = uvr_1;
    uvr_1 = fract(_e79);
    vec2 _e81 = uvg_1;
    uvg_1 = fract(_e81);
    vec2 _e83 = uvb_1;
    uvb_1 = fract(_e83);
    vec2 _e85 = uvr_1;
    vec2 _e86 = uvg_1;
    vec2 _e87 = uvb_1;
    vec4 _e89 = splitRead(_e85, _e86, _e87, false);
    vec2 _e90 = uvr_1;
    vec2 _e91 = uvg_1;
    vec2 _e92 = uvb_1;
    vec4 _e94 = splitRead(_e90, _e91, _e92, true);
    return mix(_e89, _e94, step(0.5, t));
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
