// Generated from fluid.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "87ca3fb604101eee";

export const glsl = {
    curl: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 simTexel;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D velocity;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec4 at(highp sampler2D t, vec2 uv_1) {
    vec4 _e3 = vfxTexture(t, vec2(uv_1));
    return _e3;
}

void main() {
    vec2 uv = _vs2fs_location0;
    float _e4 = _group_0_binding_0_fs.simTexel.x;
    vec2 dx = vec2(_e4, 0.0);
    float _e10 = _group_0_binding_0_fs.simTexel.y;
    vec2 dy = vec2(0.0, _e10);
    vec4 _e16 = at(velocity, (uv - dx));
    float L = _e16.y;
    vec4 _e21 = at(velocity, (uv + dx));
    float R = _e21.y;
    vec4 _e26 = at(velocity, (uv + dy));
    float T = _e26.x;
    vec4 _e31 = at(velocity, (uv - dy));
    float B = _e31.x;
    _fs2p_location0 = vec4((0.5 * (((R - L) - T) + B)), 0.0, 0.0, 1.0);
    return;
}

`,
    vorticity: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 simTexel;
    vec2 mouseUv;
    vec2 mouseDeltaUv;
    float aspect;
    float curlStrength;
    float splatForce;
    float splatRadius;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D velocity;

uniform highp sampler2D curl;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec4 at(highp sampler2D t, vec2 uv_1) {
    vec4 _e3 = vfxTexture(t, vec2(uv_1));
    return _e3;
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec2 vel = vec2(0.0);
    vec2 force = vec2(0.0);
    vec2 diff = vec2(0.0);
    float _e4 = _group_0_binding_0_fs.simTexel.x;
    vec2 dx = vec2(_e4, 0.0);
    float _e10 = _group_0_binding_0_fs.simTexel.y;
    vec2 dy = vec2(0.0, _e10);
    vec4 _e16 = at(curl, (uv - dx));
    float L = abs(_e16.x);
    vec4 _e22 = at(curl, (uv + dx));
    float R = abs(_e22.x);
    vec4 _e28 = at(curl, (uv + dy));
    float T = abs(_e28.x);
    vec4 _e34 = at(curl, (uv - dy));
    float B = abs(_e34.x);
    vec4 _e39 = at(curl, uv);
    float C = _e39.x;
    vec4 _e43 = at(velocity, uv);
    vel = _e43.xy;
    force = vec2((T - B), (R - L));
    vec2 _e50 = force;
    float len = length(_e50);
    vec2 _e54 = force;
    force = ((len > 0.0001) ? (_e54 / vec2(len)) : vec2(0.0));
    vec2 _e60 = force;
    float _e63 = _group_0_binding_0_fs.curlStrength;
    force = (_e60 * (_e63 * C));
    float _e67 = force.y;
    force.y = (_e67 * -1.0);
    vec2 _e70 = vel;
    vec2 _e71 = force;
    vel = (_e70 + (_e71 * 0.016));
    vec2 _e75 = vel;
    vel = clamp(_e75, vec2(-1000.0), vec2(1000.0));
    vec2 _e83 = _group_0_binding_0_fs.mouseUv;
    diff = (uv - _e83);
    float _e87 = diff.x;
    float _e90 = _group_0_binding_0_fs.aspect;
    diff.x = (_e87 * _e90);
    vec2 _e92 = diff;
    vec2 _e93 = diff;
    float _e98 = _group_0_binding_0_fs.splatRadius;
    float mSplat = exp((-(dot(_e92, _e93)) / _e98));
    vec2 _e101 = vel;
    vec2 _e104 = _group_0_binding_0_fs.mouseDeltaUv;
    float _e108 = _group_0_binding_0_fs.splatForce;
    vel = (_e101 + ((_e104 * mSplat) * _e108));
    vec2 _e111 = vel;
    _fs2p_location0 = vec4(_e111, 0.0, 1.0);
    return;
}

`,
    divergence: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 simTexel;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D vortVel;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec4 at(highp sampler2D t, vec2 uv_1) {
    vec4 _e3 = vfxTexture(t, vec2(uv_1));
    return _e3;
}

void main() {
    vec2 uv = _vs2fs_location0;
    float L = 0.0;
    float R = 0.0;
    float T = 0.0;
    float B = 0.0;
    float _e4 = _group_0_binding_0_fs.simTexel.x;
    vec2 dx = vec2(_e4, 0.0);
    float _e10 = _group_0_binding_0_fs.simTexel.y;
    vec2 dy = vec2(0.0, _e10);
    vec4 _e16 = at(vortVel, (uv - dx));
    L = _e16.x;
    vec4 _e22 = at(vortVel, (uv + dx));
    R = _e22.x;
    vec4 _e28 = at(vortVel, (uv + dy));
    T = _e28.y;
    vec4 _e34 = at(vortVel, (uv - dy));
    B = _e34.y;
    vec4 _e39 = at(vortVel, uv);
    vec2 C = _e39.xy;
    float _e45 = _group_0_binding_0_fs.simTexel.x;
    if (((uv.x - _e45) < 0.0)) {
        L = -(C.x);
    }
    float _e55 = _group_0_binding_0_fs.simTexel.x;
    if (((uv.x + _e55) > 1.0)) {
        R = -(C.x);
    }
    float _e65 = _group_0_binding_0_fs.simTexel.y;
    if (((uv.y + _e65) > 1.0)) {
        T = -(C.y);
    }
    float _e75 = _group_0_binding_0_fs.simTexel.y;
    if (((uv.y - _e75) < 0.0)) {
        B = -(C.y);
    }
    float _e81 = R;
    float _e82 = L;
    float _e84 = T;
    float _e86 = B;
    _fs2p_location0 = vec4((0.5 * (((_e81 - _e82) + _e84) - _e86)), 0.0, 0.0, 1.0);
    return;
}

`,
    pressure: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 simTexel;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D pressure;

uniform highp sampler2D divergence;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec4 at(highp sampler2D t, vec2 uv_1) {
    vec4 _e3 = vfxTexture(t, vec2(uv_1));
    return _e3;
}

void main() {
    vec2 uv = _vs2fs_location0;
    float _e4 = _group_0_binding_0_fs.simTexel.x;
    vec2 dx = vec2(_e4, 0.0);
    float _e10 = _group_0_binding_0_fs.simTexel.y;
    vec2 dy = vec2(0.0, _e10);
    vec4 _e16 = at(pressure, (uv - dx));
    float L = _e16.x;
    vec4 _e21 = at(pressure, (uv + dx));
    float R = _e21.x;
    vec4 _e26 = at(pressure, (uv + dy));
    float T = _e26.x;
    vec4 _e31 = at(pressure, (uv - dy));
    float B = _e31.x;
    vec4 _e35 = at(divergence, uv);
    float div = _e35.x;
    _fs2p_location0 = vec4((((((L + R) + B) + T) - div) * 0.25), 0.0, 0.0, 1.0);
    return;
}

`,
    gradient: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 simTexel;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D vortVel;

uniform highp sampler2D pressure;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec4 at(highp sampler2D t, vec2 uv_1) {
    vec4 _e3 = vfxTexture(t, vec2(uv_1));
    return _e3;
}

void main() {
    vec2 uv = _vs2fs_location0;
    float _e4 = _group_0_binding_0_fs.simTexel.x;
    vec2 dx = vec2(_e4, 0.0);
    float _e10 = _group_0_binding_0_fs.simTexel.y;
    vec2 dy = vec2(0.0, _e10);
    vec4 _e16 = at(pressure, (uv - dx));
    float L = _e16.x;
    vec4 _e21 = at(pressure, (uv + dx));
    float R = _e21.x;
    vec4 _e26 = at(pressure, (uv + dy));
    float T = _e26.x;
    vec4 _e31 = at(pressure, (uv - dy));
    float B = _e31.x;
    vec4 _e35 = at(vortVel, uv);
    vec2 vel = (_e35.xy - vec2((R - L), (T - B)));
    _fs2p_location0 = vec4(vel, 0.0, 1.0);
    return;
}

`,
    advectVel: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 simTexel;
    float velocityDissipation;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D projVel;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec4 at(highp sampler2D t, vec2 uv_1) {
    vec4 _e3 = vfxTexture(t, vec2(uv_1));
    return _e3;
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 _e3 = at(projVel, uv);
    vec2 vel = _e3.xy;
    vec2 _e7 = _group_0_binding_0_fs.simTexel;
    vec2 coord = (uv - ((vel * _e7) * 0.016));
    vec4 _e14 = at(projVel, coord);
    float _e18 = _group_0_binding_0_fs.velocityDissipation;
    vec2 advected = (_e14.xy / vec2((1.0 + (_e18 * 0.016))));
    _fs2p_location0 = vec4(advected, 0.0, 1.0);
    return;
}

`,
    advectDye: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 mouseUv;
    vec2 mouseDeltaUv;
    vec2 simSize;
    float time;
    float aspect;
    float densityDissipation;
    float dyeSplatRadius;
    float dyeSplatIntensity;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D velocity;

uniform highp sampler2D dye;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec4 at(highp sampler2D t, vec2 uv_1) {
    vec4 _e3 = vfxTexture(t, vec2(uv_1));
    return _e3;
}

vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 0.6666667, 0.33333334, 3.0);
    vec3 p = abs(((fract((c.xxx + K.xyz)) * 6.0) - K.www));
    return (c.z * mix(K.xxx, clamp((p - K.xxx), vec3(0.0), vec3(1.0)), c.y));
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec3 d = vec3(0.0);
    vec2 diff = vec2(0.0);
    vec4 _e3 = at(velocity, uv);
    vec2 vel = _e3.xy;
    vec2 _e7 = _group_0_binding_0_fs.simSize;
    vec2 coord = (uv - ((vel / _e7) * 0.016));
    vec4 _e14 = at(dye, coord);
    d = _e14.xyz;
    vec3 _e17 = d;
    float _e20 = _group_0_binding_0_fs.densityDissipation;
    d = (_e17 / vec3((1.0 + (_e20 * 0.016))));
    vec2 _e29 = _group_0_binding_0_fs.mouseUv;
    diff = (uv - _e29);
    float _e33 = diff.x;
    float _e36 = _group_0_binding_0_fs.aspect;
    diff.x = (_e33 * _e36);
    vec2 _e38 = diff;
    vec2 _e39 = diff;
    float _e44 = _group_0_binding_0_fs.dyeSplatRadius;
    float mSplat = exp((-(dot(_e38, _e39)) / _e44));
    vec2 _e49 = _group_0_binding_0_fs.mouseDeltaUv;
    float _e54 = _group_0_binding_0_fs.simSize.x;
    float _e58 = _group_0_binding_0_fs.simSize.y;
    float mSpeed = (length(_e49) * max(_e54, _e58));
    float _e63 = _group_0_binding_0_fs.time;
    vec3 _e70 = hsv2rgb(vec3(fract((_e63 * 0.06)), 0.85, 1.0));
    vec3 _e71 = d;
    float _e75 = _group_0_binding_0_fs.dyeSplatIntensity;
    d = (_e71 + ((_e70 * mSplat) * clamp((mSpeed * _e75), 0.0, 3.0)));
    vec3 _e82 = d;
    _fs2p_location0 = vec4(max(_e82, vec3(0.0)), 1.0);
    return;
}

`,
    display: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec2 simSize;
    float showDye;
    float time;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

uniform highp sampler2D dye;

uniform highp sampler2D velocity;

smooth in vec2 _vs2fs_location0;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

vec4 at(highp sampler2D t, vec2 uv_1) {
    vec4 _e3 = vfxTexture(t, vec2(uv_1));
    return _e3;
}

vec3 spectrum(float x) {
    return cos((((vec3(x) - vec3(0.0, 0.5, 1.0)) * vec3(0.6, 1.0, 0.5)) * 3.14));
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec2 uvSrc = _vs2fs_location2;
    vec4 color = vec4(0.0);
    vec4 _e4 = at(dye, uv);
    vec3 c = _e4.xyz;
    vec4 _e8 = at(velocity, uv);
    vec2 _e12 = _group_0_binding_0_fs.simSize;
    vec2 disp = (_e8.xy / _e12);
    vec4 _e19 = at(src, (uvSrc - (disp * 0.08)));
    vec2 cr = _e19.xw;
    vec4 _e26 = at(src, (uvSrc - (disp * 0.06)));
    vec2 cg = _e26.yw;
    vec4 _e33 = at(src, (uvSrc - (disp * 0.04)));
    vec2 cb = _e33.zw;
    float _e37 = _group_0_binding_0_fs.showDye;
    if ((_e37 > 0.5)) {
        _fs2p_location0 = vec4(c, max(c.x, max(c.y, c.z)));
        return;
    }
    color = vec4(cr.x, cg.x, cb.x, (((cr.y + cg.y) + cb.y) / 3.0));
    float v = length(disp);
    vec4 _e59 = color;
    float _e64 = _group_0_binding_0_fs.time;
    vec3 _e71 = spectrum(((sin(((v * 3.0) + _e64)) * 0.4) + 0.5));
    color = (_e59 + ((vec4(_e71, 1.0) * smoothstep(0.2, 0.8, v)) * 0.2));
    vec4 _e81 = color;
    _fs2p_location0 = _e81;
    return;
}

`,
};
