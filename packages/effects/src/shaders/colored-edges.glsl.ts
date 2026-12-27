// Generated from colored-edges.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "7934278833eae69b";

export const glsl = {
    coloredEdges: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec4 color1_;
    vec4 color2_;
    vec4 background;
    vec2 resolution;
    float threshold;
    float thickness;
    float intensity;
    float opacity;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec3 sampleSrc(vec2 uv) {
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e9 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e13 = vfxTexture(src, vec2((_e5.xy + (uv * _e9.zw))));
    return _e13.xyz;
}

float lum(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    float _e3 = _group_0_binding_0_fs.thickness;
    vec2 _e6 = _group_0_binding_0_fs.resolution;
    vec2 d = (vec2(_e3) / _e6);
    vec3 _e15 = sampleSrc((uvContent + vec2(-(d.x), -(d.y))));
    float _e16 = lum(_e15);
    vec3 _e22 = sampleSrc((uvContent + vec2(0.0, -(d.y))));
    float _e23 = lum(_e22);
    vec3 _e29 = sampleSrc((uvContent + vec2(d.x, -(d.y))));
    float _e30 = lum(_e29);
    vec3 _e36 = sampleSrc((uvContent + vec2(-(d.x), 0.0)));
    float _e37 = lum(_e36);
    vec3 _e42 = sampleSrc((uvContent + vec2(d.x, 0.0)));
    float _e43 = lum(_e42);
    vec3 _e49 = sampleSrc((uvContent + vec2(-(d.x), d.y)));
    float _e50 = lum(_e49);
    vec3 _e55 = sampleSrc((uvContent + vec2(0.0, d.y)));
    float _e56 = lum(_e55);
    vec3 _e61 = sampleSrc((uvContent + vec2(d.x, d.y)));
    float _e62 = lum(_e61);
    float gx = (((_e30 + (2.0 * _e43)) + _e62) - ((_e16 + (2.0 * _e37)) + _e50));
    float gy = (((_e16 + (2.0 * _e23)) + _e30) - ((_e50 + (2.0 * _e56)) + _e62));
    float g = length(vec2(gx, gy));
    float _e85 = _group_0_binding_0_fs.intensity;
    float _e89 = _group_0_binding_0_fs.threshold;
    float e = clamp(((g * _e85) - _e89), 0.0, 1.0);
    vec4 _e96 = _group_0_binding_0_fs.color1_;
    vec4 _e100 = _group_0_binding_0_fs.color2_;
    vec3 edgeCol = mix(_e96.xyz, _e100.xyz, clamp(g, 0.0, 1.0));
    vec4 _e108 = _group_0_binding_0_fs.background;
    vec3 base = mix(_e108.xyz, edgeCol, e);
    vec3 _e111 = sampleSrc(uvContent);
    float _e114 = _group_0_binding_0_fs.opacity;
    _fs2p_location0 = vec4(mix(base, _e111, _e114), 1.0);
    return;
}

`,
};
