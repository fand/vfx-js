// Generated from rainbow.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "daecf9ae7ee85017";

export const glsl = {
    rainbow: `#version 300 es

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

vec4 sampleSrc(vec2 uv) {
    vec4 _e9 = vfxTextureLod(src, vec2(vec2(uv.x, (1.0 - uv.y))), 0.0);
    return _e9;
}

vec4 readTex(vec2 uv_1) {
    bool local = false;
    bool local_1 = false;
    if (!(any(lessThan(uv_1, vec2(0.0))))) {
        local = any(greaterThan(uv_1, vec2(1.0)));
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
    vec4 _e25 = sampleSrc(uv_1);
    return _e25;
}

float floorMod(float x, float y) {
    return (x - (y * floor((x / y))));
}

vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 0.6666667, 0.33333334, 3.0);
    vec3 p_1 = abs(((fract((c.xxx + K.xyz)) * 6.0) - K.www));
    return (c.z * mix(K.xxx, clamp((p_1 - K.xxx), vec3(0.0), vec3(1.0)), c.y));
}

vec3 rgb2hsv(vec3 c_1) {
    vec4 K_1 = vec4(0.0, -0.33333334, 0.6666667, -1.0);
    vec4 p_2 = mix(vec4(c_1.zy, K_1.wz), vec4(c_1.yz, K_1.xy), step(c_1.z, c_1.y));
    vec4 q = mix(vec4(p_2.xyw, c_1.x), vec4(c_1.x, p_2.yzx), step(p_2.x, c_1.x));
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
    vec4 position = vfxFragCoord();
    vec2 uv2_ = vec2(0.0);
    vec2 _e1 = uvAt(position);
    uv2_ = _e1;
    float _e4 = uv2_.x;
    float _e8 = _group_0_binding_0_fs.resolution.x;
    float _e12 = _group_0_binding_0_fs.resolution.y;
    uv2_.x = (_e4 * (_e8 / _e12));
    float _e16 = uv2_.x;
    float _e18 = uv2_.y;
    float _e22 = _group_0_binding_0_fs.time;
    float x_1 = ((_e16 - _e18) - fract(_e22));
    vec4 _e25 = readTex(_e1);
    float gray = length(_e25.xyz);
    vec3 _e32 = hueShift(vec3(1.0, 0.0, 0.0), x_1);
    _fs2p_location0 = vec4((_e32 * gray), _e25.w);
    return;
}

`,
};
