// Generated from rgb-shift.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "c6964e8b42132207";

export const glsl = {
    rgbShift: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    float time;
    float amp;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec4 readTex(vec2 c) {
    bool local = false;
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e9 = _group_0_binding_0_fs.srcRectUv;
    vec4 color = vfxTexture(src, vec2((_e5.xy + (c * _e9.zw))));
    if (all(greaterThanEqual(c, vec2(0.0)))) {
        local = all(lessThanEqual(c, vec2(1.0)));
    } else {
        local = false;
    }
    bool inside = local;
    return (inside ? color : vec4(0.0));
}

float nn(float y, float t) {
    float n = 0.0;
    n = ((sin((((y * 0.07) + (t * 8.0)) + sin(((y * 0.5) + (t * 10.0))))) + (sin((((y * 0.7) + (t * 2.0)) + sin(((y * 0.3) + (t * 8.0))))) * 0.7)) + (sin(((y * 1.1) + (t * 2.8))) * 0.4));
    float _e41 = n;
    n = (_e41 + ((sin(((y * 124.0) + (t * 100.7))) * sin(((y * 877.0) - (t * 38.8)))) * 0.3));
    float _e58 = n;
    return _e58;
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 uvr = vec2(0.0);
    vec2 uvg = vec2(0.0);
    vec2 uvb = vec2(0.0);
    uvr = uvContent;
    uvg = uvContent;
    uvb = uvContent;
    float _e6 = _group_0_binding_0_fs.time;
    float _e9 = _group_0_binding_0_fs.time;
    float t_1 = (_e6 - (30.0 * floor((_e9 / 30.0))));
    float y_1 = (1.0 - uvContent.y);
    float _e19 = nn(y_1, t_1);
    if ((abs(_e19) > 1.0)) {
        float _e24 = uvr.x;
        float _e25 = nn(y_1, t_1);
        float _e28 = _group_0_binding_0_fs.amp;
        uvr.x = (_e24 + (_e25 * _e28));
        float _e32 = uvg.x;
        float _e35 = nn(y_1, (t_1 + 10.0));
        float _e38 = _group_0_binding_0_fs.amp;
        uvg.x = (_e32 + (_e35 * _e38));
        float _e42 = uvb.x;
        float _e45 = nn(y_1, (t_1 + 20.0));
        float _e48 = _group_0_binding_0_fs.amp;
        uvb.x = (_e42 + (_e45 * _e48));
    }
    vec2 _e51 = uvr;
    vec4 _e52 = readTex(_e51);
    vec2 _e53 = uvg;
    vec4 _e54 = readTex(_e53);
    vec2 _e55 = uvb;
    vec4 _e56 = readTex(_e55);
    _fs2p_location0 = vec4(_e52.x, _e54.y, _e56.z, smoothstep(0.0, 1.0, ((_e52.w + _e54.w) + _e56.w)));
    return;
}

`,
};
