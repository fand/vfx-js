// Generated from rainbow.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "21835638941bf3db";

export const glsl = {
    rainbow: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    float time;
    float aspect;
    float frequency;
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

vec3 hsv2rgb(vec3 c_1) {
    vec4 K = vec4(1.0, 0.6666667, 0.33333334, 3.0);
    vec3 p = abs(((fract((c_1.xxx + K.xyz)) * 6.0) - K.www));
    return (c_1.z * mix(K.xxx, clamp((p - K.xxx), vec3(0.0), vec3(1.0)), c_1.y));
}

vec3 rgb2hsv(vec3 c_2) {
    vec4 K_1 = vec4(0.0, -0.33333334, 0.6666667, -1.0);
    vec4 p_1 = mix(vec4(c_2.zy, K_1.wz), vec4(c_2.yz, K_1.xy), step(c_2.z, c_2.y));
    vec4 q = mix(vec4(p_1.xyw, c_2.x), vec4(c_2.x, p_1.yzx), step(p_1.x, c_2.x));
    float d = (q.x - min(q.w, q.y));
    return vec3(abs((q.z + ((q.w - q.y) / ((6.0 * d) + 1e-10)))), (d / (q.x + 1e-10)), q.x);
}

vec3 hueShift(vec3 rgb, float t) {
    vec3 hsv = vec3(0.0);
    vec3 _e2 = rgb2hsv(rgb);
    hsv = _e2;
    float _e6 = hsv.x;
    hsv.x = fract((_e6 + t));
    vec3 _e9 = hsv;
    vec3 _e10 = hsv2rgb(_e9);
    return _e10;
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    float _e4 = _group_0_binding_0_fs.aspect;
    float _e12 = _group_0_binding_0_fs.frequency;
    float _e16 = _group_0_binding_0_fs.time;
    float x = ((((uvContent.x * _e4) - (1.0 - uvContent.y)) * _e12) - fract(_e16));
    vec4 _e19 = readTex(uvContent);
    float gray = length(_e19.xyz);
    vec3 _e26 = hueShift(vec3(1.0, 0.0, 0.0), x);
    _fs2p_location0 = vec4((_e26 * gray), _e19.w);
    return;
}

`,
};
