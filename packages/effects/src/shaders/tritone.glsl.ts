// Generated from tritone.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "4319784c2a75caac";

export const glsl = {
    tritone: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec4 color1_;
    vec4 color2_;
    vec4 color3_;
    float time;
    float speed;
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

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec4 out_ = vec4(0.0);
    vec4 _e1 = readTex(uvContent);
    vec3 rgb = ((_e1.w > 0.0) ? (_e1.xyz / vec3(_e1.w)) : vec3(0.0));
    float gray = dot(rgb, vec3(0.2, 0.7, 0.08));
    float _e21 = _group_0_binding_0_fs.time;
    float _e24 = _group_0_binding_0_fs.speed;
    float x = ((gray * 3.0) + (_e21 * _e24));
    float t = (x - (3.0 * floor((x / 3.0))));
    if ((t < 1.0)) {
        vec4 _e38 = _group_0_binding_0_fs.color1_;
        vec4 _e41 = _group_0_binding_0_fs.color2_;
        out_ = mix(_e38, _e41, fract(t));
    } else {
        if ((t < 2.0)) {
            vec4 _e48 = _group_0_binding_0_fs.color2_;
            vec4 _e51 = _group_0_binding_0_fs.color3_;
            out_ = mix(_e48, _e51, fract(t));
        } else {
            vec4 _e56 = _group_0_binding_0_fs.color3_;
            vec4 _e59 = _group_0_binding_0_fs.color1_;
            out_ = mix(_e56, _e59, fract(t));
        }
    }
    vec4 _e62 = out_;
    _fs2p_location0 = (_e62 * _e1.w);
    return;
}

`,
};
