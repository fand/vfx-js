// Generated from jpeg-glitch.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "b82d18f8b6f632f9";

export const glsl = {
    passthrough: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

bool outside(vec2 uv) {
    bool local = false;
    if (!(any(lessThan(uv, vec2(0.0))))) {
        local = any(greaterThan(uv, vec2(1.0)));
    } else {
        local = true;
    }
    bool _e13 = local;
    return _e13;
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 uvSrc = _vs2fs_location2;
    vec4 c = vfxTexture(src, vec2(uvSrc));
    bool _e7 = outside(uvContent);
    _fs2p_location0 = (_e7 ? vec4(0.0) : c);
    return;
}

`,
    output: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

uniform highp sampler2D tex;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

bool outside(vec2 uv) {
    bool local = false;
    if (!(any(lessThan(uv, vec2(0.0))))) {
        local = any(greaterThan(uv, vec2(1.0)));
    } else {
        local = true;
    }
    bool _e13 = local;
    return _e13;
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec4 c = vfxTexture(tex, vec2(uvContent));
    bool _e11 = outside(uvContent);
    _fs2p_location0 = (_e11 ? vec4(0.0) : vec4((c.xyz * c.w), c.w));
    return;
}

`,
};
