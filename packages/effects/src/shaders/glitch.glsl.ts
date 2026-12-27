// Generated from glitch.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "aa0526164e1357b6";

export const glsl = {
    glitch: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec4 srcRectUv;
    float time;
    float intensity;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec4 sampleSrc(vec2 c) {
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e9 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = vfxTextureLod(src, vec2((_e5.xy + (c * _e9.zw))), 0.0);
    return _e14;
}

vec4 readTex(vec2 c_1) {
    bool local = false;
    if (all(greaterThanEqual(c_1, vec2(0.0)))) {
        local = all(lessThanEqual(c_1, vec2(1.0)));
    } else {
        local = false;
    }
    bool inside = local;
    vec4 _e15 = sampleSrc(c_1);
    return (inside ? _e15 : vec4(0.0));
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
    vec4 color = vec4(0.0);
    float v = 0.0;
    vec2 ruv = vec2(0.0);
    vec2 guv = vec2(0.0);
    vec2 buv = vec2(0.0);
    vec4 _e1 = readTex(uvContent);
    color = _e1;
    float _e6 = _group_0_binding_0_fs.time;
    float _e9 = _group_0_binding_0_fs.time;
    float t_1 = (_e6 - (31.4 * floor((_e9 / 31.4))));
    float y_1 = (1.0 - uvContent.y);
    float _e17 = nn(y_1, t_1);
    float noise = abs(_e17);
    v = fract((sin((t_1 * 2.0)) * 700.0));
    if ((noise < 1.2)) {
        float _e28 = v;
        v = (_e28 * 0.01);
    }
    vec2 focus = vec2(0.5);
    float _e33 = v;
    float _e38 = _group_0_binding_0_fs.intensity;
    float d = ((_e33 * 0.6) * _e38);
    ruv = (focus + ((uvContent - focus) * (1.0 - d)));
    guv = (focus + ((uvContent - focus) * (1.0 - (2.0 * d))));
    buv = (focus + ((uvContent - focus) * (1.0 - (3.0 * d))));
    float _e62 = v;
    if ((_e62 > 0.1)) {
        float row = (floor(((y_1 * 13.0) * sin((35.0 * t_1)))) + 1.0);
        float _e76 = v;
        if ((sin(((36.0 * row) * _e76)) > 0.9)) {
            float _e90 = _group_0_binding_0_fs.intensity;
            ruv.x = (uvContent.x + ((sin((76.0 * row)) * 0.1) * _e90));
            float _e102 = _group_0_binding_0_fs.intensity;
            guv.x = (uvContent.x + ((sin((34.0 * row)) * 0.1) * _e102));
            float _e114 = _group_0_binding_0_fs.intensity;
            buv.x = (uvContent.x + ((sin((59.0 * row)) * 0.1) * _e114));
        }
        float _e117 = v;
        float _e126 = _group_0_binding_0_fs.intensity;
        float shift = ((pow((_e117 * 1.5), 2.0) * 0.15) * _e126);
        vec4 _e128 = color;
        float _e133 = color.w;
        color = vec4((_e128.xyz * 0.3), _e133);
        float _e136 = color.x;
        vec4 _e145 = readTex(vec2((uvContent.x + (sin((t_1 * 123.45)) * shift)), uvContent.y));
        color.x = (_e136 + _e145.x);
        float _e149 = color.y;
        vec4 _e158 = readTex(vec2((uvContent.x + (sin((t_1 * 157.67)) * shift)), uvContent.y));
        color.y = (_e149 + _e158.y);
        float _e162 = color.z;
        vec4 _e171 = readTex(vec2((uvContent.x + (sin((t_1 * 143.67)) * shift)), uvContent.y));
        color.z = (_e162 + _e171.z);
    }
    if ((noise > 1.1)) {
        float _e178 = color.x;
        float _e182 = color.x;
        vec2 _e183 = ruv;
        vec4 _e184 = sampleSrc(_e183);
        color.x = ((_e178 * 0.5) + (_e182 * _e184.x));
        float _e190 = color.y;
        float _e194 = color.y;
        vec2 _e195 = guv;
        vec4 _e196 = sampleSrc(_e195);
        color.y = ((_e190 * 0.5) + (_e194 * _e196.y));
        float _e202 = color.z;
        float _e206 = color.z;
        vec2 _e207 = buv;
        vec4 _e208 = sampleSrc(_e207);
        color.z = ((_e202 * 0.5) + (_e206 * _e208.z));
        vec4 _e212 = color;
        color = (_e212 * 2.0);
    }
    vec4 _e215 = color;
    float _e218 = color.x;
    float _e220 = color.y;
    float _e222 = color.z;
    _fs2p_location0 = vec4(_e215.xyz, smoothstep(0.0, 0.8, max(_e218, max(_e220, _e222))));
    return;
}

`,
};
