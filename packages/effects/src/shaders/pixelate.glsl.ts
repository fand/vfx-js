// Generated from pixelate.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "4790c1080e83b676";

export const glsl = {
    pixelate: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec2 cellUv;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uvContent = _vs2fs_location1;
    bool local = false;
    vec2 uvUp = vec2(uvContent.x, (1.0 - uvContent.y));
    vec2 _e8 = _group_0_binding_0_fs.cellUv;
    vec2 _e16 = _group_0_binding_0_fs.cellUv;
    vec2 cellUp = clamp(((floor((uvUp / _e8)) + vec2(0.5)) * _e16), vec2(0.0), vec2(1.0));
    vec2 cell = vec2(cellUp.x, (1.0 - cellUp.y));
    vec4 _e32 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e36 = _group_0_binding_0_fs.srcRectUv;
    vec4 c = vfxTexture(src, vec2((_e32.xy + (cell * _e36.zw))));
    if (all(greaterThanEqual(uvContent, vec2(0.0)))) {
        local = all(lessThanEqual(uvContent, vec2(1.0)));
    } else {
        local = false;
    }
    bool inside = local;
    _fs2p_location0 = (inside ? c : vec4(0.0));
    return;
}

`,
};
