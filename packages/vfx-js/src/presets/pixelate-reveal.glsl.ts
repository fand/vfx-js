// Generated from pixelate-reveal.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "eb5502cb623ed0b3";

export const glsl = {
    pixelateReveal: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 resolution;
    vec2 offset;
    float time;
    uint autoCrop;
    float vfxOffsetHeight;
    float enterProgress;
    float leaveProgress;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

vec2 fragCoordAt(vec4 position_1) {
    vec2 _e4 = _group_0_binding_0_fs.offset;
    vec2 p = (position_1.xy - _e4);
    float _e9 = _group_0_binding_0_fs.vfxOffsetHeight;
    return vec2(p.x, (_e9 - p.y));
}

vec2 uvAt(vec4 position_2) {
    vec2 _e1 = fragCoordAt(position_2);
    vec2 _e4 = _group_0_binding_0_fs.resolution;
    return (_e1 / _e4);
}

vec4 sampleSrc(vec2 uv_1) {
    vec4 _e9 = vfxTextureLod(src, vec2(vec2(uv_1.x, (1.0 - uv_1.y))), 0.0);
    return _e9;
}

vec4 readTex(vec2 uv_2) {
    bool local = false;
    bool local_1 = false;
    if (!(any(lessThan(uv_2, vec2(0.0))))) {
        local = any(greaterThan(uv_2, vec2(1.0)));
    } else {
        local = true;
    }
    bool outside = local;
    uint _e16 = _group_0_binding_0_fs.autoCrop;
    if ((_e16 != 0u)) {
        local_1 = outside;
    } else {
        local_1 = false;
    }
    bool _e22 = local_1;
    if (_e22) {
        return vec4(0.0);
    }
    vec4 _e25 = sampleSrc(uv_2);
    return _e25;
}

float floorMod(float x, float y) {
    return (x - (y * floor((x / y))));
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uv = vec2(0.0);
    vec2 _e1 = uvAt(position);
    uv = _e1;
    float _e5 = _group_0_binding_0_fs.enterProgress;
    float _e8 = _group_0_binding_0_fs.leaveProgress;
    float t = (_e5 * (1.0 - _e8));
    if ((t == 0.0)) {
        discard;
    } else {
        if ((t < 1.0)) {
            float b = max(1.0, floor((t * 64.0)));
            vec2 _e21 = uv;
            uv = ((floor((_e21 * b)) + vec2(0.5)) / vec2(b));
        }
    }
    vec2 _e29 = uv;
    vec4 _e30 = readTex(_e29);
    _fs2p_location0 = _e30;
    return;
}

`,
};
