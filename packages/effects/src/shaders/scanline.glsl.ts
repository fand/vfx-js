// Generated from scanline.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "7b61b418390db864";

export const glsl = {
    scanline: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    float innerHeight;
    float spacing;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 uvSrc = _vs2fs_location2;
    bool local = false;
    bool local_1 = false;
    vec4 c = vfxTexture(src, vec2(uvSrc));
    if (all(greaterThanEqual(uvContent, vec2(0.0)))) {
        local = all(lessThanEqual(uvContent, vec2(1.0)));
    } else {
        local = false;
    }
    bool inside = local;
    float _e22 = _group_0_binding_0_fs.innerHeight;
    float yPx = floor(((1.0 - uvContent.y) * _e22));
    float _e27 = _group_0_binding_0_fs.spacing;
    float _e30 = _group_0_binding_0_fs.spacing;
    bool onLine = ((yPx - (_e27 * floor((yPx / _e30)))) < 1.0);
    if (inside) {
        local_1 = onLine;
    } else {
        local_1 = false;
    }
    bool _e42 = local_1;
    _fs2p_location0 = (_e42 ? c : vec4(0.0));
    return;
}

`,
};
