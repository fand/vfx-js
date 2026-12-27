// Generated from particle.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "a90abe1424f608be";

export const glsl = {
    initPos: `#version 300 es

precision highp float;
precision highp int;

layout(location = 0) out vec4 _fs2p_location0;

void main() {
    _fs2p_location0 = vec4(0.0, 0.0, 0.0, 2.0);
    return;
}

`,
    initZero: `#version 300 es

precision highp float;
precision highp int;

layout(location = 0) out vec4 _fs2p_location0;

void main() {
    _fs2p_location0 = vec4(0.0);
    return;
}

`,
    advect: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec2 elementPixel;
    float time;
    float dt;
    float noiseSpeed;
    float emitSpeed;
    float noiseDelay;
    float noiseScale;
    float noiseAnimation;
    float speedDecay;
    float life;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D posTex;

uniform highp sampler2D colorTex;

uniform highp sampler2D velTex;

layout(location = 0) out vec4 _fs2p_location0;

vec4 mod289v4_(vec4 x) {
    return (x - (floor((x * 0.0034602077)) * 289.0));
}

float mod289f(float x_1) {
    return (x_1 - (floor((x_1 * 0.0034602077)) * 289.0));
}

vec4 permutev4_(vec4 x_2) {
    vec4 _e7 = mod289v4_((((x_2 * 34.0) + vec4(1.0)) * x_2));
    return _e7;
}

float permutef(float x_3) {
    float _e6 = mod289f((((x_3 * 34.0) + 1.0) * x_3));
    return _e6;
}

vec4 taylorInvSqrtv4_(vec4 r) {
    return (vec4(1.7928429) - (0.85373473 * r));
}

float taylorInvSqrtf(float r_1) {
    return (1.7928429 - (0.85373473 * r_1));
}

vec4 grad4_(float j, vec4 ip) {
    vec4 p = vec4(0.0);
    vec4 ones = vec4(1.0, 1.0, 1.0, -1.0);
    p = vec4(((floor((fract((vec3(j) * ip.xyz)) * 7.0)) * ip.z) - vec3(1.0)), 0.0);
    vec4 _e23 = p;
    p.w = (1.5 - dot(abs(_e23.xyz), ones.xyz));
    vec4 _e34 = p;
    vec4 s = mix(vec4(0.0), vec4(1.0), lessThan(_e34, vec4(0.0)));
    vec4 _e39 = p;
    float _e51 = p.w;
    p = vec4((_e39.xyz + (((s.xyz * 2.0) - vec3(1.0)) * s.www)), _e51);
    vec4 _e53 = p;
    return _e53;
}

float snoise4_(vec4 v) {
    vec4 i = vec4(0.0);
    vec4 i0_ = vec4(0.0);
    vec4 p0_ = vec4(0.0);
    vec4 p1_ = vec4(0.0);
    vec4 p2_ = vec4(0.0);
    vec4 p3_ = vec4(0.0);
    vec4 p4_ = vec4(0.0);
    vec3 m0_ = vec3(0.0);
    vec2 m1_ = vec2(0.0);
    vec2 C = vec2(0.1381966, 0.309017);
    i = floor((v + vec4(dot(v, C.yyyy))));
    vec4 _e10 = i;
    vec4 _e12 = i;
    vec4 x0_ = ((v - _e10) + vec4(dot(_e12, C.xxxx)));
    vec3 isX = step(x0_.yzw, x0_.xxx);
    vec3 isYZ = step(x0_.zww, x0_.yyz);
    i0_.x = ((isX.x + isX.y) + isX.z);
    float _e31 = i0_.x;
    i0_ = vec4(_e31, (vec3(1.0) - isX));
    float _e37 = i0_.y;
    i0_.y = (_e37 + (isYZ.x + isYZ.y));
    vec4 _e42 = i0_;
    vec4 _e44 = i0_;
    i0_ = vec4(_e42.xy, ((_e44.zw + vec2(1.0)) - isYZ.xy));
    float _e53 = i0_.z;
    i0_.z = (_e53 + isYZ.z);
    float _e57 = i0_.w;
    i0_.w = (_e57 + (1.0 - isYZ.z));
    vec4 _e62 = i0_;
    vec4 i3_ = clamp(_e62, vec4(0.0), vec4(1.0));
    vec4 _e68 = i0_;
    vec4 i2_ = clamp((_e68 - vec4(1.0)), vec4(0.0), vec4(1.0));
    vec4 _e77 = i0_;
    vec4 i1_ = clamp((_e77 - vec4(2.0)), vec4(0.0), vec4(1.0));
    vec4 x1_ = ((x0_ - i1_) + (1.0 * C.xxxx));
    vec4 x2_ = ((x0_ - i2_) + (2.0 * C.xxxx));
    vec4 x3_ = ((x0_ - i3_) + (3.0 * C.xxxx));
    vec4 x4_ = ((x0_ - vec4(1.0)) + (4.0 * C.xxxx));
    vec4 _e108 = i;
    vec4 _e109 = mod289v4_(_e108);
    i = _e109;
    float _e111 = i.w;
    float _e112 = permutef(_e111);
    float _e114 = i.z;
    float _e116 = permutef((_e112 + _e114));
    float _e118 = i.y;
    float _e120 = permutef((_e116 + _e118));
    float _e122 = i.x;
    float _e124 = permutef((_e120 + _e122));
    float _e126 = i.w;
    vec4 _e134 = permutev4_((vec4(_e126) + vec4(i1_.w, i2_.w, i3_.w, 1.0)));
    float _e136 = i.z;
    vec4 _e145 = permutev4_(((_e134 + vec4(_e136)) + vec4(i1_.z, i2_.z, i3_.z, 1.0)));
    float _e147 = i.y;
    vec4 _e156 = permutev4_(((_e145 + vec4(_e147)) + vec4(i1_.y, i2_.y, i3_.y, 1.0)));
    float _e158 = i.x;
    vec4 _e167 = permutev4_(((_e156 + vec4(_e158)) + vec4(i1_.x, i2_.x, i3_.x, 1.0)));
    vec4 ip_1 = vec4(0.0034013605, 0.020408163, 0.14285715, 0.0);
    vec4 _e173 = grad4_(_e124, ip_1);
    p0_ = _e173;
    vec4 _e176 = grad4_(_e167.x, ip_1);
    p1_ = _e176;
    vec4 _e179 = grad4_(_e167.y, ip_1);
    p2_ = _e179;
    vec4 _e182 = grad4_(_e167.z, ip_1);
    p3_ = _e182;
    vec4 _e185 = grad4_(_e167.w, ip_1);
    p4_ = _e185;
    vec4 _e187 = p0_;
    vec4 _e188 = p0_;
    vec4 _e190 = p1_;
    vec4 _e191 = p1_;
    vec4 _e193 = p2_;
    vec4 _e194 = p2_;
    vec4 _e196 = p3_;
    vec4 _e197 = p3_;
    vec4 _e200 = taylorInvSqrtv4_(vec4(dot(_e187, _e188), dot(_e190, _e191), dot(_e193, _e194), dot(_e196, _e197)));
    vec4 _e201 = p0_;
    p0_ = (_e201 * _e200.x);
    vec4 _e204 = p1_;
    p1_ = (_e204 * _e200.y);
    vec4 _e207 = p2_;
    p2_ = (_e207 * _e200.z);
    vec4 _e210 = p3_;
    p3_ = (_e210 * _e200.w);
    vec4 _e213 = p4_;
    vec4 _e214 = p4_;
    vec4 _e215 = p4_;
    float _e217 = taylorInvSqrtf(dot(_e214, _e215));
    p4_ = (_e213 * _e217);
    m0_ = max((vec3(0.6) - vec3(dot(x0_, x0_), dot(x1_, x1_), dot(x2_, x2_))), vec3(0.0));
    m1_ = max((vec2(0.6) - vec2(dot(x3_, x3_), dot(x4_, x4_))), vec2(0.0));
    vec3 _e240 = m0_;
    vec3 _e241 = m0_;
    m0_ = (_e240 * _e241);
    vec2 _e243 = m1_;
    vec2 _e244 = m1_;
    m1_ = (_e243 * _e244);
    vec3 _e246 = m0_;
    vec3 _e247 = m0_;
    vec4 _e249 = p0_;
    vec4 _e251 = p1_;
    vec4 _e253 = p2_;
    vec2 _e257 = m1_;
    vec2 _e258 = m1_;
    vec4 _e260 = p3_;
    vec4 _e262 = p4_;
    return (49.0 * (dot((_e246 * _e247), vec3(dot(_e249, x0_), dot(_e251, x1_), dot(_e253, x2_))) + dot((_e257 * _e258), vec2(dot(_e260, x3_), dot(_e262, x4_)))));
}

vec3 curl3D(vec3 p_1, float t) {
    vec4 dx = vec4(0.01, 0.0, 0.0, 0.0);
    vec4 dy = vec4(0.0, 0.01, 0.0, 0.0);
    vec4 dz = vec4(0.0, 0.0, 0.01, 0.0);
    vec4 pa = vec4(p_1, t);
    vec4 pb = vec4((p_1 + vec3(31.341, 47.853, 19.287)), t);
    vec4 pc = vec4((p_1 + vec3(83.519, 71.523, 53.819)), t);
    float _e29 = snoise4_((pc + dy));
    float _e31 = snoise4_((pc - dy));
    float dPzdy = (_e29 - _e31);
    float _e34 = snoise4_((pb + dz));
    float _e36 = snoise4_((pb - dz));
    float dPydz = (_e34 - _e36);
    float _e39 = snoise4_((pa + dz));
    float _e41 = snoise4_((pa - dz));
    float dPxdz = (_e39 - _e41);
    float _e44 = snoise4_((pc + dx));
    float _e46 = snoise4_((pc - dx));
    float dPzdx = (_e44 - _e46);
    float _e49 = snoise4_((pb + dx));
    float _e51 = snoise4_((pb - dx));
    float dPydx = (_e49 - _e51);
    float _e54 = snoise4_((pa + dy));
    float _e56 = snoise4_((pa - dy));
    float dPxdy = (_e54 - _e56);
    return (vec3((dPzdy - dPydz), (dPxdz - dPzdx), (dPydx - dPxdy)) / vec3((2.0 * 0.01)));
}

vec3 sampleCurl(vec3 pos, vec2 elementPixel, float scale, float animTime) {
    float shortAxis = min(elementPixel.x, elementPixel.y);
    vec3 stretch = vec3((elementPixel / vec2(shortAxis)), 1.0);
    vec3 noiseInput = ((pos * stretch) / vec3(max(scale, 0.0001)));
    vec3 _e16 = curl3D(noiseInput, animTime);
    return (_e16 / stretch);
}

void main() {
    vec4 fragPos = vfxFragCoord();
    float age = 0.0;
    float blend = 1.0;
    ivec2 texel = ivec2(floor(fragPos.xy));
    vec4 s_1 = vfxTexelFetch(posTex, texel, 0);
    age = s_1.w;
    float _e9 = age;
    if ((_e9 >= 1.0)) {
        _fs2p_location0 = s_1;
        return;
    }
    vec2 _e15 = _group_0_binding_0_fs.elementPixel;
    float _e18 = _group_0_binding_0_fs.noiseScale;
    float _e21 = _group_0_binding_0_fs.time;
    float _e24 = _group_0_binding_0_fs.noiseAnimation;
    vec3 _e26 = sampleCurl(s_1.xyz, _e15, _e18, (_e21 * _e24));
    vec4 _e29 = vfxTexelFetch(velTex, texel, 0);
    vec2 radialDirPx = _e29.xy;
    float _e34 = _group_0_binding_0_fs.elementPixel.x;
    float _e38 = _group_0_binding_0_fs.elementPixel.y;
    float shortAxis_1 = min(_e34, _e38);
    vec2 _e43 = _group_0_binding_0_fs.elementPixel;
    vec3 radialV = vec3(((radialDirPx * shortAxis_1) / max(_e43, vec2(1.0))), 0.0);
    float _e54 = _group_0_binding_0_fs.noiseDelay;
    if ((_e54 > 0.0)) {
        float _e59 = _group_0_binding_0_fs.noiseDelay;
        float _e60 = age;
        blend = smoothstep(0.0, _e59, _e60);
    }
    float _e65 = _group_0_binding_0_fs.emitSpeed;
    float _e69 = _group_0_binding_0_fs.noiseSpeed;
    float _e71 = blend;
    vec3 v_1 = mix((radialV * _e65), (_e26 * _e69), _e71);
    float _e73 = age;
    float _e81 = _group_0_binding_0_fs.speedDecay;
    float taper = pow(clamp((1.0 - _e73), 0.0, 1.0), _e81);
    float _e86 = _group_0_binding_0_fs.dt;
    vec3 pos_1 = (s_1.xyz + ((v_1 * _e86) * taper));
    vec4 _e92 = vfxTexelFetch(colorTex, texel, 0);
    float lifeMul = max(_e92.w, 0.001);
    float _e96 = age;
    float _e99 = _group_0_binding_0_fs.dt;
    float _e102 = _group_0_binding_0_fs.life;
    age = (_e96 + (_e99 / (max(_e102, 0.001) * lifeMul)));
    float _e108 = age;
    _fs2p_location0 = vec4(pos_1, _e108);
    return;
}

`,
    spawnPos: { vert: `#version 300 es

precision highp float;
precision highp int;

vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec2 uSpawnTexSize;
    vec2 stateSize;
    int uSpawnCount;
    float alphaThreshold;
    float colorMix;
    vec3 color;
    vec2 lifeJitterRange;
};
struct SpawnOut {
    vec4 position;
    vec4 spawn;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

uniform highp sampler2D uSpawnTex;

layout(location = 0) in float _p2vs_location0;
smooth out vec4 _vs2fs_location0;

void vfxVertexMain() {
    float position = _p2vs_location0;
    SpawnOut out_ = SpawnOut(vec4(0.0), vec4(0.0));
    int idx = int(position);
    int _e5 = _group_0_binding_0_vs.uSpawnCount;
    if ((idx >= _e5)) {
        out_.position = vec4(2.0, 2.0, 2.0, 1.0);
        out_.spawn = vec4(0.0);
        SpawnOut _e16 = out_;
        gl_Position = _e16.position;
        _vs2fs_location0 = _e16.spawn;
        return;
    }
    float _e20 = _group_0_binding_0_vs.uSpawnTexSize.x;
    int size = int(_e20);
    vec4 s = vfxTexelFetch(uSpawnTex, ivec2((idx % size), (idx / size)), 0);
    int slot = int(s.x);
    float _e33 = _group_0_binding_0_vs.stateSize.x;
    int stateWidth = int(_e33);
    vec2 t = vec2(float((slot % stateWidth)), float((slot / stateWidth)));
    vec2 _e46 = _group_0_binding_0_vs.stateSize;
    out_.position = vec4(((((t + vec2(0.5)) / _e46) * 2.0) - vec2(1.0)), 0.0, 1.0);
    out_.spawn = s;
    SpawnOut _e57 = out_;
    gl_Position = _e57.position;
    _vs2fs_location0 = _e57.spawn;
    return;
}


void main() {
    vfxVertexMain();
    gl_Position.z = 2.0 * gl_Position.z - gl_Position.w;
    gl_PointSize = 1.0;
}
`, frag: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 uSpawnTexSize;
    vec2 stateSize;
    int uSpawnCount;
    float alphaThreshold;
    float colorMix;
    vec3 color;
    vec2 lifeJitterRange;
};
struct SpawnOut {
    vec4 position;
    vec4 spawn;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec4 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    SpawnOut in_ = SpawnOut(vfxFragCoord(), _vs2fs_location0);
    vec2 spawnUv = in_.spawn.yz;
    vec2 inside = (step(vec2(0.0), spawnUv) * step(spawnUv, vec2(1.0)));
    float visible = (inside.x * inside.y);
    vec2 c = clamp(spawnUv, vec2(0.0), vec2(1.0));
    vec4 _e26 = vfxTextureLod(src, vec2(vec2(c.x, (1.0 - c.y))), 0.0);
    float a = (_e26.w * visible);
    float _e31 = _group_0_binding_0_fs.alphaThreshold;
    if ((a < _e31)) {
        _fs2p_location0 = vec4(0.0, 0.0, 0.0, 2.0);
        return;
    }
    _fs2p_location0 = vec4(spawnUv, 0.0, 0.0);
    return;
}

` },
    spawnColor: { vert: `#version 300 es

precision highp float;
precision highp int;

vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec2 uSpawnTexSize;
    vec2 stateSize;
    int uSpawnCount;
    float alphaThreshold;
    float colorMix;
    vec3 color;
    vec2 lifeJitterRange;
};
struct SpawnOut {
    vec4 position;
    vec4 spawn;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

uniform highp sampler2D uSpawnTex;

layout(location = 0) in float _p2vs_location0;
smooth out vec4 _vs2fs_location0;

void vfxVertexMain() {
    float position = _p2vs_location0;
    SpawnOut out_ = SpawnOut(vec4(0.0), vec4(0.0));
    int idx = int(position);
    int _e5 = _group_0_binding_0_vs.uSpawnCount;
    if ((idx >= _e5)) {
        out_.position = vec4(2.0, 2.0, 2.0, 1.0);
        out_.spawn = vec4(0.0);
        SpawnOut _e16 = out_;
        gl_Position = _e16.position;
        _vs2fs_location0 = _e16.spawn;
        return;
    }
    float _e20 = _group_0_binding_0_vs.uSpawnTexSize.x;
    int size = int(_e20);
    vec4 s = vfxTexelFetch(uSpawnTex, ivec2((idx % size), (idx / size)), 0);
    int slot = int(s.x);
    float _e33 = _group_0_binding_0_vs.stateSize.x;
    int stateWidth = int(_e33);
    vec2 t = vec2(float((slot % stateWidth)), float((slot / stateWidth)));
    vec2 _e46 = _group_0_binding_0_vs.stateSize;
    out_.position = vec4(((((t + vec2(0.5)) / _e46) * 2.0) - vec2(1.0)), 0.0, 1.0);
    out_.spawn = s;
    SpawnOut _e57 = out_;
    gl_Position = _e57.position;
    _vs2fs_location0 = _e57.spawn;
    return;
}


void main() {
    vfxVertexMain();
    gl_Position.z = 2.0 * gl_Position.z - gl_Position.w;
    gl_PointSize = 1.0;
}
`, frag: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 uSpawnTexSize;
    vec2 stateSize;
    int uSpawnCount;
    float alphaThreshold;
    float colorMix;
    vec3 color;
    vec2 lifeJitterRange;
};
struct SpawnOut {
    vec4 position;
    vec4 spawn;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec4 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    SpawnOut in_ = SpawnOut(vfxFragCoord(), _vs2fs_location0);
    vec2 uv = clamp(in_.spawn.yz, vec2(0.0), vec2(1.0));
    vec4 c = vfxTextureLod(src, vec2(vec2(uv.x, (1.0 - uv.y))), 0.0);
    vec2 p = (in_.spawn.yz + (vec2(in_.spawn.x) * 1.7));
    float h = fract((sin(dot(p, vec2(127.1, 311.7))) * 43758.547));
    float _e36 = _group_0_binding_0_fs.lifeJitterRange.x;
    float _e40 = _group_0_binding_0_fs.lifeJitterRange.y;
    float lifeJitter = mix(_e36, _e40, h);
    vec3 rgb = ((c.w > 0.0) ? (c.xyz / vec3(c.w)) : vec3(0.0));
    vec3 _e54 = _group_0_binding_0_fs.color;
    float _e57 = _group_0_binding_0_fs.colorMix;
    _fs2p_location0 = vec4(mix(rgb, _e54, _e57), lifeJitter);
    return;
}

` },
    spawnVel: { vert: `#version 300 es

precision highp float;
precision highp int;

vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec2 uSpawnTexSize;
    vec2 stateSize;
    int uSpawnCount;
    float alphaThreshold;
    float colorMix;
    vec3 color;
    vec2 lifeJitterRange;
};
struct SpawnOut {
    vec4 position;
    vec4 spawn;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

uniform highp sampler2D uSpawnTex;

layout(location = 0) in float _p2vs_location0;
smooth out vec4 _vs2fs_location0;

void vfxVertexMain() {
    float position = _p2vs_location0;
    SpawnOut out_ = SpawnOut(vec4(0.0), vec4(0.0));
    int idx = int(position);
    int _e5 = _group_0_binding_0_vs.uSpawnCount;
    if ((idx >= _e5)) {
        out_.position = vec4(2.0, 2.0, 2.0, 1.0);
        out_.spawn = vec4(0.0);
        SpawnOut _e16 = out_;
        gl_Position = _e16.position;
        _vs2fs_location0 = _e16.spawn;
        return;
    }
    float _e20 = _group_0_binding_0_vs.uSpawnTexSize.x;
    int size = int(_e20);
    vec4 s = vfxTexelFetch(uSpawnTex, ivec2((idx % size), (idx / size)), 0);
    int slot = int(s.x);
    float _e33 = _group_0_binding_0_vs.stateSize.x;
    int stateWidth = int(_e33);
    vec2 t = vec2(float((slot % stateWidth)), float((slot / stateWidth)));
    vec2 _e46 = _group_0_binding_0_vs.stateSize;
    out_.position = vec4(((((t + vec2(0.5)) / _e46) * 2.0) - vec2(1.0)), 0.0, 1.0);
    out_.spawn = s;
    SpawnOut _e57 = out_;
    gl_Position = _e57.position;
    _vs2fs_location0 = _e57.spawn;
    return;
}


void main() {
    vfxVertexMain();
    gl_Position.z = 2.0 * gl_Position.z - gl_Position.w;
    gl_PointSize = 1.0;
}
`, frag: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }

struct Uniforms {
    vec2 uSpawnTexSize;
    vec2 stateSize;
    int uSpawnCount;
    float alphaThreshold;
    float colorMix;
    vec3 color;
    vec2 lifeJitterRange;
};
struct SpawnOut {
    vec4 position;
    vec4 spawn;
};
smooth in vec4 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    SpawnOut in_ = SpawnOut(vfxFragCoord(), _vs2fs_location0);
    float theta = in_.spawn.w;
    vec2 dir = ((theta >= 0.0) ? vec2(cos(theta), sin(theta)) : vec2(0.0));
    _fs2p_location0 = vec4(dir, 0.0, 0.0);
    return;
}

` },
    particle: { vert: `#version 300 es

precision highp float;
precision highp int;

vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform uint naga_vs_first_instance;

struct Uniforms {
    vec4 contentRectUv;
    vec2 stateSize;
    vec2 elementPixel;
    float pointSize;
    int particleCount;
    float alpha;
    float alphaDecay;
    float fadeIn;
    float fog;
};
struct VertexOut {
    vec4 position;
    vec2 corner;
    vec4 color;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

uniform highp sampler2D posTex;

uniform highp sampler2D colorTex;

layout(location = 0) in vec2 _p2vs_location0;
smooth out vec2 _vs2fs_location0;
smooth out vec4 _vs2fs_location1;

VertexOut culled() {
    VertexOut out_1 = VertexOut(vec4(0.0), vec2(0.0), vec4(0.0));
    out_1.position = vec4(2.0, 2.0, 2.0, 1.0);
    out_1.corner = vec2(0.0);
    out_1.color = vec4(0.0);
    VertexOut _e13 = out_1;
    return _e13;
}

void vfxVertexMain() {
    vec2 position = _p2vs_location0;
    uint instance = (uint(gl_InstanceID) + naga_vs_first_instance);
    float rise = 1.0;
    float fogFactor = 1.0;
    VertexOut out_ = VertexOut(vec4(0.0), vec2(0.0), vec4(0.0));
    int id = int(instance);
    int _e5 = _group_0_binding_0_vs.particleCount;
    if ((id >= _e5)) {
        VertexOut _e7 = culled();
        gl_Position = _e7.position;
        _vs2fs_location0 = _e7.corner;
        _vs2fs_location1 = _e7.color;
        return;
    }
    vec2 _e10 = _group_0_binding_0_vs.stateSize;
    ivec2 size = ivec2(_e10);
    ivec2 texel = ivec2((id % size.x), ((size.y - 1) - (id / size.x)));
    vec4 s = vfxTexelFetch(posTex, texel, 0);
    vec4 c = vfxTexelFetch(colorTex, texel, 0);
    float age = s.w;
    float _e32 = _group_0_binding_0_vs.fadeIn;
    if ((_e32 > 0.0)) {
        float _e37 = _group_0_binding_0_vs.fadeIn;
        rise = smoothstep(0.0, _e37, age);
    }
    float _e46 = _group_0_binding_0_vs.alphaDecay;
    float fall = pow(max((1.0 - age), 0.0), _e46);
    float _e48 = rise;
    float lifeAlpha = (_e48 * fall);
    if ((lifeAlpha <= 0.0)) {
        VertexOut _e52 = culled();
        gl_Position = _e52.position;
        _vs2fs_location0 = _e52.corner;
        _vs2fs_location1 = _e52.color;
        return;
    }
    float _e57 = _group_0_binding_0_vs.fog;
    if ((_e57 > 0.0)) {
        float _e66 = _group_0_binding_0_vs.fog;
        fogFactor = mix(1.0, smoothstep(1.0, -0.5, s.z), _e66);
    }
    vec4 _e71 = _group_0_binding_0_vs.contentRectUv;
    vec4 _e80 = _group_0_binding_0_vs.contentRectUv;
    vec2 bufferUv = (_e71.xy + (vec2(s.x, (1.0 - s.y)) * _e80.zw));
    vec2 ndcPos = vec2(((bufferUv.x * 2.0) - 1.0), (1.0 - (bufferUv.y * 2.0)));
    vec2 _e97 = _group_0_binding_0_vs.elementPixel;
    vec4 _e100 = _group_0_binding_0_vs.contentRectUv;
    vec2 bufferPixel = (_e97 / max(_e100.zw, vec2(1e-6)));
    float _e108 = _group_0_binding_0_vs.pointSize;
    vec2 ndcOffset = (((position * _e108) * 2.0) / bufferPixel);
    out_.position = vec4((ndcPos + ndcOffset), 0.0, 1.0);
    out_.corner = position;
    float _e124 = _group_0_binding_0_vs.alpha;
    float _e126 = fogFactor;
    out_.color = vec4(c.xyz, ((lifeAlpha * _e124) * _e126));
    VertexOut _e129 = out_;
    gl_Position = _e129.position;
    _vs2fs_location0 = _e129.corner;
    _vs2fs_location1 = _e129.color;
    return;
}


void main() {
    vfxVertexMain();
    gl_Position.z = 2.0 * gl_Position.z - gl_Position.w;
    gl_PointSize = 1.0;
}
`, frag: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }

struct Uniforms {
    vec4 contentRectUv;
    vec2 stateSize;
    vec2 elementPixel;
    float pointSize;
    int particleCount;
    float alpha;
    float alphaDecay;
    float fadeIn;
    float fog;
};
struct VertexOut {
    vec4 position;
    vec2 corner;
    vec4 color;
};
smooth in vec2 _vs2fs_location0;
smooth in vec4 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

VertexOut culled() {
    VertexOut out_1 = VertexOut(vec4(0.0), vec2(0.0), vec4(0.0));
    out_1.position = vec4(2.0, 2.0, 2.0, 1.0);
    out_1.corner = vec2(0.0);
    out_1.color = vec4(0.0);
    VertexOut _e13 = out_1;
    return _e13;
}

void main() {
    VertexOut in_ = VertexOut(vfxFragCoord(), _vs2fs_location0, _vs2fs_location1);
    float d = (length(in_.corner) * 2.0);
    float fall = (1.0 - smoothstep(0.6, 1.0, d));
    if ((fall <= 0.0)) {
        discard;
    }
    float a = (in_.color.w * fall);
    _fs2p_location0 = vec4((in_.color.xyz * a), a);
    return;
}

` },
    trailComposite: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    float trailFade;
    int blendMode;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D trailPrev;

uniform highp sampler2D particleStamp;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 prev = vfxTexture(trailPrev, vec2(uv));
    vec4 stamp = vfxTexture(particleStamp, vec2(uv));
    float _e9 = _group_0_binding_0_fs.trailFade;
    vec4 faded = (prev * _e9);
    int _e13 = _group_0_binding_0_fs.blendMode;
    if ((_e13 == 1)) {
        _fs2p_location0 = vec4((stamp.xyz + (faded.xyz * (1.0 - stamp.w))), clamp((stamp.w + (faded.w * (1.0 - stamp.w))), 0.0, 1.0));
        return;
    }
    _fs2p_location0 = vec4((faded.xyz + stamp.xyz), clamp((faded.w + stamp.w), 0.0, 1.0));
    return;
}

`,
    output: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    float srcOpacity;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

uniform highp sampler2D trail;

smooth in vec2 _vs2fs_location0;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec2 uvSrc = _vs2fs_location2;
    vec2 inside = (step(vec2(0.0), uvSrc) * step(uvSrc, vec2(1.0)));
    float srcMask = (inside.x * inside.y);
    vec4 _e19 = vfxTexture(src, vec2(clamp(uvSrc, vec2(0.0), vec2(1.0))));
    float _e22 = _group_0_binding_0_fs.srcOpacity;
    vec4 base = ((_e19 * _e22) * srcMask);
    vec4 t = vfxTexture(trail, vec2(uv));
    _fs2p_location0 = vec4(((base.xyz * (1.0 - t.w)) + t.xyz), max(base.w, t.w));
    return;
}

`,
};
