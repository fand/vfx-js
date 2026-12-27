// Generated from swirl-particle.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "d7780a4e80188b33";

export const glsl = {
    sim: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec4 sdfRect;
    float halfDepth;
    float rounding;
    int spawnSize;
    float spawnSideShare;
    int stateWidth;
    int count;
    int reset;
    float intro;
    int oldWidth;
    int oldCount;
    int halfState;
    int frameSeed;
    float lifeMean;
    float time;
    float dt;
    float swirl;
    float curl;
    float curlScale;
    float speed;
    float attract;
    float peel;
    float repelForce;
    vec2 repelPx;
    float repelRadiusPx;
    mat3x3 viewRot;
    float camDist;
    float focalPx;
    vec2 eye;
    vec2 principalPx;
};
struct Out {
    vec4 pos;
    vec4 vel;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D sdfTex;

uniform highp sampler2D spawnTex;

uniform highp sampler2D posTex;

uniform highp sampler2D velTex;

uniform highp sampler2D oldPosTex;

uniform highp sampler2D oldVelTex;

layout(location = 0) out vec4 _fs2p_location0;
layout(location = 1) out vec4 _fs2p_location1;

uint pcg(uint v_1) {
    uint s_1 = ((v_1 * 747796405u) + 2891336453u);
    uint w = (((s_1 >> ((s_1 >> 28u) + 4u)) ^ s_1) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(uint v_2) {
    uint _e1 = pcg(v_2);
    return (float(_e1) * 2.3283064e-10);
}

vec3 mod289v3_(vec3 x) {
    return (x - (floor((x * 0.0034602077)) * 289.0));
}

vec4 mod289v4_(vec4 x_1) {
    return (x_1 - (floor((x_1 * 0.0034602077)) * 289.0));
}

vec4 permute(vec4 x_2) {
    vec4 _e7 = mod289v4_((((x_2 * 34.0) + vec4(10.0)) * x_2));
    return _e7;
}

vec4 taylorInvSqrt(vec4 r) {
    return (vec4(1.7928429) - (0.85373473 * r));
}

vec4 snoiseGrad(vec3 v_3) {
    vec3 i = vec3(0.0);
    vec3 p0_ = vec3(0.0);
    vec3 p1_ = vec3(0.0);
    vec3 p2_ = vec3(0.0);
    vec3 p3_ = vec3(0.0);
    vec3 gradient = vec3(0.0);
    vec2 C = vec2(0.16666667, 0.33333334);
    vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    i = floor((v_3 + vec3(dot(v_3, C.yyy))));
    vec3 _e15 = i;
    vec3 _e17 = i;
    vec3 x0_ = ((v_3 - _e15) + vec3(dot(_e17, C.xxx)));
    vec3 g = step(x0_.yzx, x0_.xyz);
    vec3 l = (vec3(1.0) - g);
    vec3 i1_ = min(g.xyz, l.zxy);
    vec3 i2_ = max(g.xyz, l.zxy);
    vec3 x1_ = ((x0_ - i1_) + C.xxx);
    vec3 x2_ = ((x0_ - i2_) + C.yyy);
    vec3 x3_ = (x0_ - D.yyy);
    vec3 _e42 = i;
    vec3 _e43 = mod289v3_(_e42);
    i = _e43;
    float _e45 = i.z;
    vec4 _e53 = permute((vec4(_e45) + vec4(0.0, i1_.z, i2_.z, 1.0)));
    float _e55 = i.y;
    vec4 _e64 = permute(((_e53 + vec4(_e55)) + vec4(0.0, i1_.y, i2_.y, 1.0)));
    float _e66 = i.x;
    vec4 _e75 = permute(((_e64 + vec4(_e66)) + vec4(0.0, i1_.x, i2_.x, 1.0)));
    vec3 ns = ((0.14285715 * D.wyz) - D.xzx);
    vec4 j = (_e75 - (49.0 * floor(((_e75 * ns.z) * ns.z))));
    vec4 x_4 = floor((j * ns.z));
    vec4 y = floor((j - (7.0 * x_4)));
    vec4 x_5 = ((x_4 * ns.x) + ns.yyyy);
    vec4 y_1 = ((y * ns.x) + ns.yyyy);
    vec4 h = ((vec4(1.0) - abs(x_5)) - abs(y_1));
    vec4 b0_ = vec4(x_5.xy, y_1.xy);
    vec4 b1_ = vec4(x_5.zw, y_1.zw);
    vec4 s0_ = ((floor(b0_) * 2.0) + vec4(1.0));
    vec4 s1_ = ((floor(b1_) * 2.0) + vec4(1.0));
    vec4 sh = -(step(h, vec4(0.0)));
    vec4 a0_ = (b0_.xzyw + (s0_.xzyw * sh.xxyy));
    vec4 a1_ = (b1_.xzyw + (s1_.xzyw * sh.zzww));
    p0_ = vec3(a0_.xy, h.x);
    p1_ = vec3(a0_.zw, h.y);
    p2_ = vec3(a1_.xy, h.z);
    p3_ = vec3(a1_.zw, h.w);
    vec3 _e158 = p0_;
    vec3 _e159 = p0_;
    vec3 _e161 = p1_;
    vec3 _e162 = p1_;
    vec3 _e164 = p2_;
    vec3 _e165 = p2_;
    vec3 _e167 = p3_;
    vec3 _e168 = p3_;
    vec4 _e171 = taylorInvSqrt(vec4(dot(_e158, _e159), dot(_e161, _e162), dot(_e164, _e165), dot(_e167, _e168)));
    vec3 _e172 = p0_;
    p0_ = (_e172 * _e171.x);
    vec3 _e175 = p1_;
    p1_ = (_e175 * _e171.y);
    vec3 _e178 = p2_;
    p2_ = (_e178 * _e171.z);
    vec3 _e181 = p3_;
    p3_ = (_e181 * _e171.w);
    vec4 m = max((vec4(0.5) - vec4(dot(x0_, x0_), dot(x1_, x1_), dot(x2_, x2_), dot(x3_, x3_))), vec4(0.0));
    vec4 m2_ = (m * m);
    vec4 m4_ = (m2_ * m2_);
    vec3 _e197 = p0_;
    vec3 _e199 = p1_;
    vec3 _e201 = p2_;
    vec3 _e203 = p3_;
    vec4 pdotx = vec4(dot(_e197, x0_), dot(_e199, x1_), dot(_e201, x2_), dot(_e203, x3_));
    vec4 temp = ((m2_ * m) * pdotx);
    gradient = (-8.0 * ((((temp.x * x0_) + (temp.y * x1_)) + (temp.z * x2_)) + (temp.w * x3_)));
    vec3 _e222 = gradient;
    vec3 _e224 = p0_;
    vec3 _e227 = p1_;
    vec3 _e231 = p2_;
    vec3 _e235 = p3_;
    gradient = (_e222 + ((((m4_.x * _e224) + (m4_.y * _e227)) + (m4_.z * _e231)) + (m4_.w * _e235)));
    vec3 _e239 = gradient;
    gradient = (_e239 * 105.0);
    vec3 _e242 = gradient;
    return vec4(_e242, (105.0 * dot(m4_, pdotx)));
}

vec3 sd2_(vec2 p_1) {
    vec4 _e3 = _group_0_binding_0_fs.sdfRect;
    vec4 _e8 = _group_0_binding_0_fs.sdfRect;
    vec2 uv = ((p_1 - _e3.xy) / _e8.zw);
    vec2 cuv = clamp(uv, vec2(0.0), vec2(1.0));
    vec4 s_2 = vfxTextureLod(sdfTex, vec2(cuv), 0.0);
    vec4 _e23 = _group_0_binding_0_fs.sdfRect;
    vec2 outside = ((uv - cuv) * _e23.zw);
    float lo = length(outside);
    vec2 g_1 = ((lo > 0.0) ? normalize((outside + (s_2.yz * 0.05))) : s_2.yz);
    float gLen = length(g_1);
    return vec3((s_2.x + lo), ((gLen > 1e-5) ? (g_1 / vec2(gLen)) : vec2(0.0, 1.0)));
}

vec4 extrude(vec3 s, float z) {
    bool local_1 = false;
    float sz = ((z >= 0.0) ? 1.0 : -1.0);
    float _e10 = _group_0_binding_0_fs.rounding;
    float _e15 = _group_0_binding_0_fs.halfDepth;
    float _e19 = _group_0_binding_0_fs.rounding;
    vec2 w_1 = vec2((s.x + _e10), ((abs(z) - _e15) + _e19));
    if ((w_1.x > 0.0)) {
        local_1 = (w_1.y > 0.0);
    } else {
        local_1 = false;
    }
    bool _e31 = local_1;
    if (_e31) {
        float l_1 = length(w_1);
        float _e35 = _group_0_binding_0_fs.rounding;
        return vec4((l_1 - _e35), (vec3((s.yz * w_1.x), (sz * w_1.y)) / vec3(l_1)));
    }
    if ((w_1.x > w_1.y)) {
        float _e52 = _group_0_binding_0_fs.rounding;
        return vec4((w_1.x - _e52), s.yz, 0.0);
    }
    float _e60 = _group_0_binding_0_fs.rounding;
    return vec4((w_1.y - _e60), 0.0, 0.0, sz);
}

vec4 sdf3_(vec3 p_2) {
    vec3 _e2 = sd2_(p_2.xy);
    vec4 _e4 = extrude(_e2, p_2.z);
    return _e4;
}

uint spawnKey(uint id, float gen_1) {
    uint _e6 = pcg((id ^ (uint(gen_1) * 2654435769u)));
    return _e6;
}

vec4 spawnPoint(uint key) {
    int _e3 = _group_0_binding_0_fs.spawnSize;
    int _e6 = _group_0_binding_0_fs.spawnSize;
    int half_ = ((_e3 * _e6) / 2);
    float _e15 = _group_0_binding_0_fs.spawnSideShare;
    bool side = (float((key & 65535u)) < (_e15 * 65536.0));
    int idx = (int(((key >> 16u) % uint(half_))) + (side ? 0 : half_));
    int _e30 = _group_0_binding_0_fs.spawnSize;
    int _e34 = _group_0_binding_0_fs.spawnSize;
    vec4 _e38 = vfxTexelFetch(spawnTex, ivec2((idx % _e30), (idx / _e34)), 0);
    return _e38;
}

float lifeOf(uint id_1, float gen_2) {
    float life = 0.0;
    float _e4 = _group_0_binding_0_fs.lifeMean;
    float _e13 = rnd((((id_1 * 1664525u) + (uint(gen_2) * 1013904223u)) + 7u));
    life = (_e4 * mix(0.6, 1.4, _e13));
    if ((gen_2 >= 1024.0)) {
        float _e21 = life;
        float _e26 = rnd(((id_1 * 40503u) + 23u));
        life = (_e21 * mix(0.05, 1.0, _e26));
    }
    float _e31 = life;
    return _e31;
}

float roundHalf(float x_3, float r_1) {
    float e = exp2((floor(log2(max(abs(x_3), 6.2e-5))) - 10.0));
    return (floor(((x_3 / e) + r_1)) * e);
}

vec3 spawn(uint id_2, float gen_3) {
    uint _e2 = spawnKey(id_2, gen_3);
    vec4 _e3 = spawnPoint(_e2);
    float _e8 = _group_0_binding_0_fs.halfDepth;
    vec3 p_3 = vec3(_e3.xy, (_e3.z * _e8));
    vec4 _e11 = sdf3_(p_3);
    float _e15 = rnd((_e2 + 11u));
    return (p_3 + (_e11.yzw * ((_e15 * 0.012) - _e11.x)));
}

void main() {
    vec4 position = vfxFragCoord();
    bool local = false;
    float gen = 0.0;
    float ageN = 0.0;
    vec3 p = vec3(0.0);
    vec3 v = vec3(0.0);
    vec3 goal = vec3(0.0);
    float fall = 0.0;
    ivec2 texel = ivec2(position.xy);
    int _e6 = _group_0_binding_0_fs.stateWidth;
    int i_1 = ((texel.y * _e6) + texel.x);
    uint id_3 = uint(i_1);
    int _e13 = _group_0_binding_0_fs.reset;
    if ((_e13 == 2)) {
        int _e20 = _group_0_binding_0_fs.oldCount;
        local = (i_1 < _e20);
    } else {
        local = false;
    }
    bool _e23 = local;
    if (_e23) {
        int _e26 = _group_0_binding_0_fs.oldWidth;
        int _e30 = _group_0_binding_0_fs.oldWidth;
        ivec2 o = ivec2((i_1 % _e26), (i_1 / _e30));
        vec4 _e35 = vfxTexelFetch(oldPosTex, o, 0);
        vec4 _e38 = vfxTexelFetch(oldVelTex, o, 0);
        Out _tmp_return = Out(_e35, _e38);
        _fs2p_location0 = _tmp_return.pos;
        _fs2p_location1 = _tmp_return.vel;
        return;
    }
    int _e42 = _group_0_binding_0_fs.reset;
    if ((_e42 != 0)) {
        float _e47 = _group_0_binding_0_fs.intro;
        if ((_e47 > 0.0)) {
            float _e55 = rnd(((id_3 * 7919u) + 3u));
            float _e59 = _group_0_binding_0_fs.intro;
            float wait = (sqrt(_e55) * _e59);
            vec3 _e61 = spawn(id_3, 1024.0);
            float _e63 = lifeOf(id_3, 1024.0);
            Out _tmp_return = Out(vec4(_e61, (-(wait) / _e63)), vec4(0.0, 0.0, 0.0, 1024.0));
            _fs2p_location0 = _tmp_return.pos;
            _fs2p_location1 = _tmp_return.vel;
            return;
        }
        vec3 _e72 = spawn(id_3, 0.0);
        float _e77 = rnd(((id_3 * 7919u) + 3u));
        Out _tmp_return = Out(vec4(_e72, _e77), vec4(0.0));
        _fs2p_location0 = _tmp_return.pos;
        _fs2p_location1 = _tmp_return.vel;
        return;
    }
    vec4 P = vfxTexelFetch(posTex, texel, 0);
    vec4 V = vfxTexelFetch(velTex, texel, 0);
    int _e90 = _group_0_binding_0_fs.count;
    if ((i_1 >= _e90)) {
        Out _tmp_return = Out(P, V);
        _fs2p_location0 = _tmp_return.pos;
        _fs2p_location1 = _tmp_return.vel;
        return;
    }
    gen = V.w;
    float _e95 = gen;
    float _e96 = lifeOf(id_3, _e95);
    float _e100 = _group_0_binding_0_fs.dt;
    ageN = (P.w + (_e100 / _e96));
    int _e106 = _group_0_binding_0_fs.halfState;
    if ((_e106 == 1)) {
        float _e109 = ageN;
        int _e114 = _group_0_binding_0_fs.frameSeed;
        float _e121 = rnd((((id_3 * 2654435761u) + (uint(_e114) * 2246822519u)) + 29u));
        float _e122 = roundHalf(_e109, _e121);
        ageN = _e122;
    }
    float _e123 = ageN;
    if ((_e123 < 0.0)) {
        float _e127 = ageN;
        float _e129 = gen;
        Out _tmp_return = Out(vec4(P.xyz, _e127), vec4(0.0, 0.0, 0.0, _e129));
        _fs2p_location0 = _tmp_return.pos;
        _fs2p_location1 = _tmp_return.vel;
        return;
    }
    float _e135 = ageN;
    if ((_e135 >= 1.0)) {
        float _e138 = gen;
        float g_2 = (_e138 + 1.0);
        gen = (g_2 - (1024.0 * floor((g_2 / 1024.0))));
        float _e147 = gen;
        vec3 _e148 = spawn(id_3, _e147);
        float _e151 = gen;
        Out _tmp_return = Out(vec4(_e148, 0.0), vec4(0.0, 0.0, 0.0, _e151));
        _fs2p_location0 = _tmp_return.pos;
        _fs2p_location1 = _tmp_return.vel;
        return;
    }
    p = P.xyz;
    v = V.xyz;
    vec3 _e161 = p;
    vec4 _e162 = sdf3_(_e161);
    vec3 n = _e162.yzw;
    float d = _e162.x;
    float _e167 = gen;
    float _e174 = rnd((((id_3 * 31u) + (uint(_e167) * 17u)) + 5u));
    float peeler = smoothstep(0.5, 0.9, _e174);
    float _e180 = _group_0_binding_0_fs.peel;
    float _e182 = ageN;
    float hold = (1.0 - ((_e180 * peeler) * smoothstep(0.2, 0.9, _e182)));
    vec3 _e189 = p;
    float _e194 = _group_0_binding_0_fs.time;
    vec4 _e201 = snoiseGrad(((_e189 * 0.55) + vec3(0.0, 0.0, (_e194 * 0.05))));
    vec3 ga = _e201.xyz;
    float _e205 = _group_0_binding_0_fs.time;
    float _e213 = _group_0_binding_0_fs.time;
    vec3 axis = normalize(vec3((0.35 * sin((_e205 * 0.11))), 1.0, (0.45 * cos((_e213 * 0.07)))));
    vec3 A = normalize((axis + (ga * 0.35)));
    vec3 sw = cross(n, A);
    vec3 _e227 = p;
    float _e230 = _group_0_binding_0_fs.curlScale;
    vec3 q = (_e227 * _e230);
    float _e234 = _group_0_binding_0_fs.time;
    vec4 _e241 = snoiseGrad((q + vec3((_e234 * 0.09), 0.0, 0.0)));
    vec3 g1_ = _e241.xyz;
    float _e250 = _group_0_binding_0_fs.time;
    vec4 _e257 = snoiseGrad(((q + vec3(31.4, 17.7, 9.2)) - vec3(0.0, (_e250 * 0.08), 0.0)));
    vec3 g2_ = _e257.xyz;
    vec3 cu = (cross(g1_, g2_) * 0.12);
    vec3 cuT = (cu - ((n * dot(cu, n)) * hold));
    float near = exp((-(max(d, 0.0)) * 5.0));
    float _e274 = _group_0_binding_0_fs.speed;
    float _e277 = _group_0_binding_0_fs.swirl;
    float _e285 = _group_0_binding_0_fs.curl;
    float _e292 = _group_0_binding_0_fs.attract;
    float _e298 = _group_0_binding_0_fs.speed;
    goal = (((_e274 * (((sw * _e277) * mix(0.5, 1.0, near)) + (cuT * _e285))) - (((n * d) * _e292) * hold)) + (((n * _e298) * 0.8) * (1.0 - hold)));
    float _e309 = _group_0_binding_0_fs.repelForce;
    if ((_e309 > 0.0)) {
        mat3x3 _e314 = _group_0_binding_0_fs.viewRot;
        vec3 _e315 = p;
        vec3 qv = (_e314 * _e315);
        float _e319 = _group_0_binding_0_fs.camDist;
        float depth = (_e319 - qv.z);
        if ((depth > 0.001)) {
            vec2 _e326 = _group_0_binding_0_fs.principalPx;
            vec2 _e330 = _group_0_binding_0_fs.eye;
            float _e334 = _group_0_binding_0_fs.focalPx;
            vec2 _e341 = _group_0_binding_0_fs.repelPx;
            vec2 dd = ((_e326 + (((qv.xy - _e330) * _e334) / vec2(depth))) - _e341);
            float _e346 = _group_0_binding_0_fs.repelRadiusPx;
            float r_2 = (length(dd) / _e346);
            if ((r_2 < 1.0)) {
                fall = (1.0 - (r_2 * r_2));
                float _e354 = fall;
                float _e355 = fall;
                fall = (_e354 * _e355);
                float _e361 = rnd(((id_3 * 97u) + 1u));
                float a = (_e361 * 6.2831855);
                float _e369 = _group_0_binding_0_fs.repelRadiusPx;
                vec2 dir = ((r_2 > 0.001) ? (dd / vec2((r_2 * _e369))) : vec2(cos(a), sin(a)));
                float _e378 = _group_0_binding_0_fs.repelRadiusPx;
                float _e382 = _group_0_binding_0_fs.focalPx;
                float radiusW = ((_e378 * depth) / _e382);
                vec3 _e384 = goal;
                mat3x3 _e389 = _group_0_binding_0_fs.viewRot;
                float _e393 = _group_0_binding_0_fs.repelForce;
                float _e397 = fall;
                goal = (_e384 + ((vec3(dir, 0.0) * _e389) * (((_e393 * 4.0) * radiusW) * _e397)));
            }
        }
    }
    vec3 _e401 = v;
    vec3 _e402 = goal;
    float _e405 = _group_0_binding_0_fs.dt;
    v = mix(_e401, _e402, (1.0 - exp((-(_e405) * 5.0))));
    vec3 _e413 = p;
    vec3 _e414 = v;
    float _e417 = _group_0_binding_0_fs.dt;
    p = (_e413 + (_e414 * _e417));
    int _e422 = _group_0_binding_0_fs.halfState;
    if ((_e422 == 1)) {
        int _e429 = _group_0_binding_0_fs.frameSeed;
        uint k = ((id_3 * 2654435761u) + (uint(_e429) * 2246822519u));
        float _e435 = p.x;
        float _e438 = rnd((k + 31u));
        float _e439 = roundHalf(_e435, _e438);
        float _e441 = p.y;
        float _e444 = rnd((k + 37u));
        float _e445 = roundHalf(_e441, _e444);
        float _e447 = p.z;
        float _e450 = rnd((k + 41u));
        float _e451 = roundHalf(_e447, _e450);
        p = vec3(_e439, _e445, _e451);
    }
    vec3 _e453 = p;
    float _e454 = ageN;
    vec3 _e456 = v;
    float _e457 = gen;
    Out _tmp_return = Out(vec4(_e453, _e454), vec4(_e456, _e457));
    _fs2p_location0 = _tmp_return.pos;
    _fs2p_location1 = _tmp_return.vel;
    return;
}

`,
    attr: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec4 sdfRect;
    float halfDepth;
    float rounding;
    int spawnSize;
    float spawnSideShare;
    vec4 srcRectUv;
    vec2 shapeHalf;
    float sourceColor;
    float time;
    float speed;
    int stateWidth;
    int count;
    mat3x3 viewRot;
    vec3 lightDir;
    vec3 lightColor;
    float lightIntensity;
    float ambient;
    float occlusion;
    float glintAmount;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D sdfTex;

uniform highp sampler2D spawnTex;

uniform highp sampler2D posTex;

uniform highp sampler2D velTex;

uniform highp sampler2D paletteTex;

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

uint pcg(uint v) {
    uint s_1 = ((v * 747796405u) + 2891336453u);
    uint w = (((s_1 >> ((s_1 >> 28u) + 4u)) ^ s_1) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(uint v_1) {
    uint _e1 = pcg(v_1);
    return (float(_e1) * 2.3283064e-10);
}

vec3 mod289v3_(vec3 x) {
    return (x - (floor((x * 0.0034602077)) * 289.0));
}

vec4 mod289v4_(vec4 x_1) {
    return (x_1 - (floor((x_1 * 0.0034602077)) * 289.0));
}

vec4 permute(vec4 x_2) {
    vec4 _e7 = mod289v4_((((x_2 * 34.0) + vec4(10.0)) * x_2));
    return _e7;
}

vec4 taylorInvSqrt(vec4 r) {
    return (vec4(1.7928429) - (0.85373473 * r));
}

vec4 snoiseGrad(vec3 v_2) {
    vec3 i = vec3(0.0);
    vec3 p0_ = vec3(0.0);
    vec3 p1_ = vec3(0.0);
    vec3 p2_ = vec3(0.0);
    vec3 p3_ = vec3(0.0);
    vec3 gradient = vec3(0.0);
    vec2 C = vec2(0.16666667, 0.33333334);
    vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    i = floor((v_2 + vec3(dot(v_2, C.yyy))));
    vec3 _e15 = i;
    vec3 _e17 = i;
    vec3 x0_ = ((v_2 - _e15) + vec3(dot(_e17, C.xxx)));
    vec3 g = step(x0_.yzx, x0_.xyz);
    vec3 l = (vec3(1.0) - g);
    vec3 i1_ = min(g.xyz, l.zxy);
    vec3 i2_ = max(g.xyz, l.zxy);
    vec3 x1_ = ((x0_ - i1_) + C.xxx);
    vec3 x2_ = ((x0_ - i2_) + C.yyy);
    vec3 x3_ = (x0_ - D.yyy);
    vec3 _e42 = i;
    vec3 _e43 = mod289v3_(_e42);
    i = _e43;
    float _e45 = i.z;
    vec4 _e53 = permute((vec4(_e45) + vec4(0.0, i1_.z, i2_.z, 1.0)));
    float _e55 = i.y;
    vec4 _e64 = permute(((_e53 + vec4(_e55)) + vec4(0.0, i1_.y, i2_.y, 1.0)));
    float _e66 = i.x;
    vec4 _e75 = permute(((_e64 + vec4(_e66)) + vec4(0.0, i1_.x, i2_.x, 1.0)));
    vec3 ns = ((0.14285715 * D.wyz) - D.xzx);
    vec4 j = (_e75 - (49.0 * floor(((_e75 * ns.z) * ns.z))));
    vec4 x_3 = floor((j * ns.z));
    vec4 y = floor((j - (7.0 * x_3)));
    vec4 x_4 = ((x_3 * ns.x) + ns.yyyy);
    vec4 y_1 = ((y * ns.x) + ns.yyyy);
    vec4 h = ((vec4(1.0) - abs(x_4)) - abs(y_1));
    vec4 b0_ = vec4(x_4.xy, y_1.xy);
    vec4 b1_ = vec4(x_4.zw, y_1.zw);
    vec4 s0_ = ((floor(b0_) * 2.0) + vec4(1.0));
    vec4 s1_ = ((floor(b1_) * 2.0) + vec4(1.0));
    vec4 sh = -(step(h, vec4(0.0)));
    vec4 a0_ = (b0_.xzyw + (s0_.xzyw * sh.xxyy));
    vec4 a1_ = (b1_.xzyw + (s1_.xzyw * sh.zzww));
    p0_ = vec3(a0_.xy, h.x);
    p1_ = vec3(a0_.zw, h.y);
    p2_ = vec3(a1_.xy, h.z);
    p3_ = vec3(a1_.zw, h.w);
    vec3 _e158 = p0_;
    vec3 _e159 = p0_;
    vec3 _e161 = p1_;
    vec3 _e162 = p1_;
    vec3 _e164 = p2_;
    vec3 _e165 = p2_;
    vec3 _e167 = p3_;
    vec3 _e168 = p3_;
    vec4 _e171 = taylorInvSqrt(vec4(dot(_e158, _e159), dot(_e161, _e162), dot(_e164, _e165), dot(_e167, _e168)));
    vec3 _e172 = p0_;
    p0_ = (_e172 * _e171.x);
    vec3 _e175 = p1_;
    p1_ = (_e175 * _e171.y);
    vec3 _e178 = p2_;
    p2_ = (_e178 * _e171.z);
    vec3 _e181 = p3_;
    p3_ = (_e181 * _e171.w);
    vec4 m = max((vec4(0.5) - vec4(dot(x0_, x0_), dot(x1_, x1_), dot(x2_, x2_), dot(x3_, x3_))), vec4(0.0));
    vec4 m2_ = (m * m);
    vec4 m4_ = (m2_ * m2_);
    vec3 _e197 = p0_;
    vec3 _e199 = p1_;
    vec3 _e201 = p2_;
    vec3 _e203 = p3_;
    vec4 pdotx = vec4(dot(_e197, x0_), dot(_e199, x1_), dot(_e201, x2_), dot(_e203, x3_));
    vec4 temp = ((m2_ * m) * pdotx);
    gradient = (-8.0 * ((((temp.x * x0_) + (temp.y * x1_)) + (temp.z * x2_)) + (temp.w * x3_)));
    vec3 _e222 = gradient;
    vec3 _e224 = p0_;
    vec3 _e227 = p1_;
    vec3 _e231 = p2_;
    vec3 _e235 = p3_;
    gradient = (_e222 + ((((m4_.x * _e224) + (m4_.y * _e227)) + (m4_.z * _e231)) + (m4_.w * _e235)));
    vec3 _e239 = gradient;
    gradient = (_e239 * 105.0);
    vec3 _e242 = gradient;
    return vec4(_e242, (105.0 * dot(m4_, pdotx)));
}

vec3 sd2_(vec2 p) {
    vec4 _e3 = _group_0_binding_0_fs.sdfRect;
    vec4 _e8 = _group_0_binding_0_fs.sdfRect;
    vec2 uv = ((p - _e3.xy) / _e8.zw);
    vec2 cuv = clamp(uv, vec2(0.0), vec2(1.0));
    vec4 s_2 = vfxTextureLod(sdfTex, vec2(cuv), 0.0);
    vec4 _e23 = _group_0_binding_0_fs.sdfRect;
    vec2 outside = ((uv - cuv) * _e23.zw);
    float lo = length(outside);
    vec2 g_1 = ((lo > 0.0) ? normalize((outside + (s_2.yz * 0.05))) : s_2.yz);
    float gLen = length(g_1);
    return vec3((s_2.x + lo), ((gLen > 1e-5) ? (g_1 / vec2(gLen)) : vec2(0.0, 1.0)));
}

vec4 extrude(vec3 s, float z) {
    bool local = false;
    float sz = ((z >= 0.0) ? 1.0 : -1.0);
    float _e10 = _group_0_binding_0_fs.rounding;
    float _e15 = _group_0_binding_0_fs.halfDepth;
    float _e19 = _group_0_binding_0_fs.rounding;
    vec2 w_1 = vec2((s.x + _e10), ((abs(z) - _e15) + _e19));
    if ((w_1.x > 0.0)) {
        local = (w_1.y > 0.0);
    } else {
        local = false;
    }
    bool _e31 = local;
    if (_e31) {
        float l_1 = length(w_1);
        float _e35 = _group_0_binding_0_fs.rounding;
        return vec4((l_1 - _e35), (vec3((s.yz * w_1.x), (sz * w_1.y)) / vec3(l_1)));
    }
    if ((w_1.x > w_1.y)) {
        float _e52 = _group_0_binding_0_fs.rounding;
        return vec4((w_1.x - _e52), s.yz, 0.0);
    }
    float _e60 = _group_0_binding_0_fs.rounding;
    return vec4((w_1.y - _e60), 0.0, 0.0, sz);
}

vec4 sdf3_(vec3 p_1) {
    vec3 _e2 = sd2_(p_1.xy);
    vec4 _e4 = extrude(_e2, p_1.z);
    return _e4;
}

uint spawnKey(uint id, float gen) {
    uint _e6 = pcg((id ^ (uint(gen) * 2654435769u)));
    return _e6;
}

vec4 spawnPoint(uint key) {
    int _e3 = _group_0_binding_0_fs.spawnSize;
    int _e6 = _group_0_binding_0_fs.spawnSize;
    int half_ = ((_e3 * _e6) / 2);
    float _e15 = _group_0_binding_0_fs.spawnSideShare;
    bool side = (float((key & 65535u)) < (_e15 * 65536.0));
    int idx = (int(((key >> 16u) % uint(half_))) + (side ? 0 : half_));
    int _e30 = _group_0_binding_0_fs.spawnSize;
    int _e34 = _group_0_binding_0_fs.spawnSize;
    vec4 _e38 = vfxTexelFetch(spawnTex, ivec2((idx % _e30), (idx / _e34)), 0);
    return _e38;
}

vec3 ramp(float t_1) {
    float x_5 = (((clamp(t_1, 0.0, 1.0) * 255.0) + 0.5) / 256.0);
    vec4 _e15 = vfxTextureLod(paletteTex, vec2(vec2(x_5, 0.5)), 0.0);
    return _e15.xyz;
}

vec3 spawnColor(uint id_1, float gen_1) {
    vec2 xy = vec2(0.0);
    uint _e2 = spawnKey(id_1, gen_1);
    vec4 _e3 = spawnPoint(_e2);
    xy = _e3.xy;
    vec2 _e6 = xy;
    vec3 _e7 = sd2_(_e6);
    vec2 _e8 = xy;
    xy = (_e8 - (_e7.yz * max((_e7.x + 0.01), 0.0)));
    vec2 _e17 = xy;
    vec2 _e20 = _group_0_binding_0_fs.shapeHalf;
    vec2 uv_1 = clamp(((_e17 / (2.0 * _e20)) + vec2(0.5)), vec2(0.0), vec2(1.0));
    vec4 _e36 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e45 = _group_0_binding_0_fs.srcRectUv;
    vec4 c = vfxTextureLod(src, vec2((_e36.xy + (vec2(uv_1.x, (1.0 - uv_1.y)) * _e45.zw))), 0.0);
    return ((c.w > 0.001) ? (c.xyz / vec3(c.w)) : vec3(0.0));
}

void main() {
    vec4 position = vfxFragCoord();
    float t = 0.0;
    vec3 base = vec3(0.0);
    vec3 highlight = vec3(0.0);
    vec3 col = vec3(0.0);
    ivec2 texel = ivec2(position.xy);
    int _e6 = _group_0_binding_0_fs.stateWidth;
    int i_1 = ((texel.y * _e6) + texel.x);
    int _e12 = _group_0_binding_0_fs.count;
    if ((i_1 >= _e12)) {
        _fs2p_location0 = vec4(0.0);
        return;
    }
    uint id_2 = uint(i_1);
    vec4 P = vfxTexelFetch(posTex, texel, 0);
    vec4 V = vfxTexelFetch(velTex, texel, 0);
    vec3 p_2 = P.xyz;
    vec4 _e24 = sdf3_(p_2);
    float off = clamp((_e24.x / 0.08), 0.0, 1.0);
    float _e35 = rnd(((id_2 * 2246822519u) + 13u));
    float _e40 = _group_0_binding_0_fs.time;
    vec4 _e47 = snoiseGrad(((p_2 * 1.6) + vec3(0.0, (_e40 * 0.05), 0.0)));
    float nz = _e47.w;
    float _e53 = _group_0_binding_0_fs.speed;
    float spd = (length(V.xyz) / max(_e53, 0.0001));
    t = (((0.3 + (0.35 * nz)) + (0.3 * clamp((spd - 0.5), 0.0, 1.5))) + (0.3 * (_e35 - 0.5)));
    float _e75 = t;
    t = (_e75 + (0.4 * off));
    float _e79 = t;
    vec3 _e80 = ramp(_e79);
    base = _e80;
    vec3 _e83 = ramp(1.0);
    highlight = _e83;
    float _e87 = _group_0_binding_0_fs.sourceColor;
    if ((_e87 > 0.0)) {
        vec3 _e91 = spawnColor(id_2, V.w);
        vec3 _e92 = base;
        float _e93 = t;
        float _e103 = _group_0_binding_0_fs.sourceColor;
        base = mix(_e92, (_e91 * mix(0.85, 1.15, clamp(_e93, 0.0, 1.0))), _e103);
        vec3 _e105 = highlight;
        float _e112 = _group_0_binding_0_fs.sourceColor;
        highlight = mix(_e105, mix(_e91, vec3(1.0), 0.5), _e112);
    }
    mat3x3 _e116 = _group_0_binding_0_fs.viewRot;
    vec3 nv = (_e116 * _e24.yzw);
    vec3 _e121 = _group_0_binding_0_fs.lightDir;
    float ndl = dot(nv, _e121);
    float wrap = (0.5 + (0.5 * ndl));
    vec4 _e131 = sdf3_((p_2 + (_e24.yzw * 0.07)));
    float aoDist = _e131.x;
    float _e135 = _group_0_binding_0_fs.occlusion;
    float ao = mix((1.0 - _e135), 1.0, clamp((aoDist / 0.07), 0.0, 1.0));
    vec3 _e145 = base;
    float _e148 = _group_0_binding_0_fs.ambient;
    float _e151 = _group_0_binding_0_fs.lightIntensity;
    vec3 _e157 = _group_0_binding_0_fs.lightColor;
    col = ((_e145 * (vec3(_e148) + (((0.9 * _e151) * wrap) * _e157))) * ao);
    float glint = (pow(max(ndl, 0.0), 3.0) * step(0.65, fract((_e35 * 7.13))));
    vec3 _e174 = col;
    vec3 _e175 = highlight;
    vec3 _e178 = _group_0_binding_0_fs.lightColor;
    float _e183 = _group_0_binding_0_fs.glintAmount;
    col = (_e174 + ((((_e175 * _e178) * glint) * _e183) * ao));
    vec3 _e187 = col;
    vec3 _e188 = highlight;
    col = mix(_e187, (_e188 * 0.85), (off * 0.5));
    vec3 _e194 = col;
    _fs2p_location0 = vec4(_e194, off);
    return;
}

`,
    body: { vert: `#version 300 es

precision highp float;
precision highp int;

vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform uint naga_vs_first_instance;

struct Uniforms {
    int idOffset;
    int idEnd;
    float streak;
    vec4 histSlot[2];
    vec4 histAgo[2];
    int stateWidth;
    mat3x3 viewRot;
    float camDist;
    float camNear;
    float camFar;
    float focalPx;
    vec2 eye;
    vec2 principalPx;
    vec2 bufferPx;
    float pointPx;
};
struct VertexOut {
    vec4 position;
    vec3 color;
    vec2 local;
    vec2 shape;
};
struct FragmentIn {
    vec3 color;
    vec2 local;
    vec2 shape;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

uniform highp sampler2D posTex;

uniform highp sampler2D velTex;

uniform highp sampler2D histTex;

uniform highp sampler2D attrA;

layout(location = 0) in vec2 _p2vs_location0;
layout(location = 1) in float _p2vs_location1;
smooth out vec3 _vs2fs_location0;
smooth out vec2 _vs2fs_location1;
smooth out vec2 _vs2fs_location2;

uint pcg(uint v) {
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(uint v_1) {
    uint _e1 = pcg(v_1);
    return (float(_e1) * 2.3283064e-10);
}

VertexOut culled() {
    VertexOut out_1 = VertexOut(vec4(0.0), vec3(0.0), vec2(0.0), vec2(0.0));
    out_1.position = vec4(2.0, 2.0, 2.0, 1.0);
    out_1.color = vec3(0.0);
    out_1.local = vec2(0.0);
    out_1.shape = vec2(0.0);
    VertexOut _e16 = out_1;
    return _e16;
}

vec3 project(vec3 p) {
    vec3 q = vec3(0.0);
    mat3x3 _e3 = _group_0_binding_0_vs.viewRot;
    q = (_e3 * p);
    float _e8 = _group_0_binding_0_vs.camDist;
    float _e10 = q.z;
    float depth = (_e8 - _e10);
    vec2 _e14 = _group_0_binding_0_vs.principalPx;
    vec3 _e15 = q;
    vec2 _e19 = _group_0_binding_0_vs.eye;
    float _e23 = _group_0_binding_0_vs.focalPx;
    return vec3((_e14 + (((_e15.xy - _e19) * _e23) / vec2(max(depth, 0.001)))), depth);
}

vec4 histAt(int k, ivec2 texel) {
    float _e10 = _group_0_binding_0_vs.histSlot[(k / 4)][(k % 4)];
    int slot = int(_e10);
    int _e19 = _group_0_binding_0_vs.stateWidth;
    ivec2 o = (ivec2((slot % 3), (slot / 3)) * _e19);
    vec4 _e24 = vfxTexelFetch(histTex, (o + texel), 0);
    return _e24;
}

void vfxVertexMain() {
    vec2 position = _p2vs_location0;
    float seg = _p2vs_location1;
    uint instance = (uint(gl_InstanceID) + naga_vs_first_instance);
    bool local = false;
    float used = 0.0;
    vec3 pa = vec3(0.0);
    vec3 ca = vec3(0.0);
    float agoA = 0.0;
    vec3 cb = vec3(0.0);
    bool reached = false;
    int j = 0;
    bool local_1 = false;
    bool local_2 = false;
    bool local_3 = false;
    vec3 cn = vec3(0.0);
    vec3 pn = vec3(0.0);
    float l = 0.0;
    bool local_4 = false;
    float ws = 0.0;
    VertexOut out_ = VertexOut(vec4(0.0), vec3(0.0), vec2(0.0), vec2(0.0));
    int _e6 = _group_0_binding_0_vs.idOffset;
    int i = (int(instance) + _e6);
    int _e10 = _group_0_binding_0_vs.idEnd;
    if ((i >= _e10)) {
        VertexOut _e12 = culled();
        gl_Position = _e12.position;
        _vs2fs_location0 = _e12.color;
        _vs2fs_location1 = _e12.local;
        _vs2fs_location2 = _e12.shape;
        return;
    }
    int _e15 = _group_0_binding_0_vs.stateWidth;
    int _e19 = _group_0_binding_0_vs.stateWidth;
    ivec2 texel_1 = ivec2((i % _e15), (i / _e19));
    uint id = uint(i);
    vec4 P = vfxTexelFetch(posTex, texel_1, 0);
    vec3 p_1 = P.xyz;
    float ageN = P.w;
    float lifeScale = (smoothstep(0.0, 0.08, ageN) * (1.0 - smoothstep(0.85, 1.0, ageN)));
    vec3 _e37 = project(p_1);
    if (!((lifeScale <= 0.01))) {
        float _e46 = _group_0_binding_0_vs.camNear;
        local = (_e37.z < _e46);
    } else {
        local = true;
    }
    bool _e49 = local;
    if (_e49) {
        VertexOut _e50 = culled();
        gl_Position = _e50.position;
        _vs2fs_location0 = _e50.color;
        _vs2fs_location1 = _e50.local;
        _vs2fs_location2 = _e50.shape;
        return;
    }
    float _e53 = _group_0_binding_0_vs.camDist;
    float persp = (_e53 / _e37.z);
    float _e60 = rnd(((id * 2246822519u) + 13u));
    vec4 A = vfxTexelFetch(attrA, texel_1, 0);
    float off = A.w;
    float _e67 = _group_0_binding_0_vs.pointPx;
    float w_1 = max((((_e67 * persp) * lifeScale) * mix(1.0, 0.6, off)), 1.0);
    int sg = int((seg + 0.5));
    vec4 _e81 = vfxTexelFetch(velTex, texel_1, 0);
    float gen = _e81.w;
    float _e87 = _group_0_binding_0_vs.streak;
    float capLen = ((w_1 * 14.0) * max((_e87 / 0.3), 1.0));
    pa = p_1;
    ca = _e37;
    cb = _e37;
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e205 = j;
            j = (_e205 + 1);
        }
        loop_init = false;
        int _e104 = j;
        if ((_e104 < 6)) {
        } else {
            break;
        }
        {
            int _e107 = j;
            vec4 _e108 = histAt(_e107, texel_1);
            int _e111 = j;
            int _e115 = j;
            float ago = _group_0_binding_0_vs.histAgo[(_e111 / 4)][(_e115 % 4)];
            float _e120 = agoA;
            float _e123 = _group_0_binding_0_vs.streak;
            if ((_e120 < _e123)) {
                float _e127 = used;
                local_1 = (_e127 < capLen);
            } else {
                local_1 = false;
            }
            bool _e130 = local_1;
            if (_e130) {
                float _e133 = agoA;
                local_2 = (ago >= _e133);
            } else {
                local_2 = false;
            }
            bool _e136 = local_2;
            if (_e136) {
                local_3 = (abs((_e108.w - gen)) < 0.5);
            } else {
                local_3 = false;
            }
            bool valid = local_3;
            vec3 _e146 = ca;
            cn = _e146;
            vec3 _e148 = pa;
            pn = _e148;
            if (valid) {
                float _e152 = _group_0_binding_0_vs.streak;
                float _e153 = agoA;
                float _e155 = agoA;
                float _e160 = agoA;
                float f = ((ago > _e160) ? min(((_e152 - _e153) / (ago - _e155)), 1.0) : 1.0);
                vec3 _e164 = pa;
                pn = mix(_e164, _e108.xyz, f);
                vec3 _e167 = pn;
                vec3 _e168 = project(_e167);
                cn = _e168;
                vec3 _e169 = cn;
                vec3 _e171 = ca;
                l = length((_e169.xy - _e171.xy));
                float _e176 = used;
                float room = (capLen - _e176);
                float _e178 = l;
                if ((_e178 > room)) {
                    float _e180 = l;
                    float k_1 = (room / _e180);
                    vec3 _e182 = ca;
                    vec3 _e183 = cn;
                    cn = mix(_e182, _e183, k_1);
                    vec3 _e185 = pa;
                    vec3 _e186 = pn;
                    pn = mix(_e185, _e186, k_1);
                    l = room;
                }
                float _e188 = used;
                float _e189 = l;
                used = (_e188 + _e189);
            }
            int _e191 = j;
            if ((_e191 == sg)) {
                vec3 _e193 = cn;
                cb = _e193;
                if (!(valid)) {
                    local_4 = (sg == 0);
                } else {
                    local_4 = true;
                }
                bool _e200 = local_4;
                reached = _e200;
                break;
            }
            if (!(valid)) {
                break;
            }
            vec3 _e202 = pn;
            pa = _e202;
            vec3 _e203 = cn;
            ca = _e203;
            agoA = ago;
        }
    }
    bool _e207 = reached;
    if (!(_e207)) {
        VertexOut _e209 = culled();
        gl_Position = _e209.position;
        _vs2fs_location0 = _e209.color;
        _vs2fs_location1 = _e209.local;
        _vs2fs_location2 = _e209.shape;
        return;
    }
    float _e210 = agoA;
    float _e213 = _group_0_binding_0_vs.streak;
    ws = (w_1 * mix(1.0, 0.55, clamp((_e210 / max(_e213, 0.0001)), 0.0, 1.0)));
    vec3 _e225 = ca;
    vec3 _e227 = cb;
    vec2 d = (_e225.xy - _e227.xy);
    float len = length(d);
    vec2 ax = ((len > 0.001) ? (d / vec2(len)) : vec2(1.0, 0.0));
    vec2 pe = vec2(-(ax.y), ax.x);
    vec3 _e243 = ca;
    vec2 mid = (_e243.xy - ((ax * len) * 0.5));
    float _e249 = ws;
    float _e251 = ws;
    vec2 local_5 = (position * vec2((len + _e249), _e251));
    vec2 px = ((mid + (ax * local_5.x)) + (pe * local_5.y));
    float _e261 = ca.z;
    float _e264 = _group_0_binding_0_vs.camNear;
    float _e268 = _group_0_binding_0_vs.camFar;
    float _e271 = _group_0_binding_0_vs.camNear;
    float zA = clamp(((_e261 - _e264) / (_e268 - _e271)), 0.0, 1.0);
    float _e278 = cb.z;
    float _e281 = _group_0_binding_0_vs.camNear;
    float _e285 = _group_0_binding_0_vs.camFar;
    float _e288 = _group_0_binding_0_vs.camNear;
    float zB = clamp(((_e278 - _e281) / (_e285 - _e288)), 0.0, 1.0);
    float zLin = mix(zB, zA, (position.x + 0.5));
    vec2 _e302 = _group_0_binding_0_vs.bufferPx;
    out_.position = vec4((((px / _e302) * 2.0) - vec2(1.0)), zLin, 1.0);
    out_.local = local_5;
    float _e315 = ws;
    out_.shape = vec2((len * 0.5), (_e315 * 0.5));
    out_.color = A.xyz;
    VertexOut _e321 = out_;
    gl_Position = _e321.position;
    _vs2fs_location0 = _e321.color;
    _vs2fs_location1 = _e321.local;
    _vs2fs_location2 = _e321.shape;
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

struct Uniforms {
    int idOffset;
    int idEnd;
    float streak;
    vec4 histSlot[2];
    vec4 histAgo[2];
    int stateWidth;
    mat3x3 viewRot;
    float camDist;
    float camNear;
    float camFar;
    float focalPx;
    vec2 eye;
    vec2 principalPx;
    vec2 bufferPx;
    float pointPx;
};
struct VertexOut {
    vec4 position;
    vec3 color;
    vec2 local;
    vec2 shape;
};
struct FragmentIn {
    vec3 color;
    vec2 local;
    vec2 shape;
};
smooth in vec3 _vs2fs_location0;
smooth in vec2 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

uint pcg(uint v) {
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(uint v_1) {
    uint _e1 = pcg(v_1);
    return (float(_e1) * 2.3283064e-10);
}

VertexOut culled() {
    VertexOut out_1 = VertexOut(vec4(0.0), vec3(0.0), vec2(0.0), vec2(0.0));
    out_1.position = vec4(2.0, 2.0, 2.0, 1.0);
    out_1.color = vec3(0.0);
    out_1.local = vec2(0.0);
    out_1.shape = vec2(0.0);
    VertexOut _e16 = out_1;
    return _e16;
}

void main() {
    FragmentIn in_ = FragmentIn(_vs2fs_location0, _vs2fs_location1, _vs2fs_location2);
    float r = (in_.local.y / max(in_.shape.y, 0.001));
    _fs2p_location0 = vec4((in_.color * (1.0 - ((0.3 * r) * r))), 1.0);
    return;
}

` },
    shadow: { vert: `#version 300 es

precision highp float;
precision highp int;

vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform uint naga_vs_first_instance;

struct Uniforms {
    int idOffset;
    int idEnd;
    float streak;
    vec4 histSlot[2];
    vec4 histAgo[2];
    vec3 shadowLight;
    float shadowDepth;
    int stateWidth;
    mat3x3 viewRot;
    float camDist;
    float camNear;
    float camFar;
    float focalPx;
    vec2 eye;
    vec2 principalPx;
    vec2 bufferPx;
    float pointPx;
};
struct VertexOut {
    vec4 position;
    vec3 color;
    vec2 local;
    vec2 shape;
};
struct FragmentIn {
    vec3 color;
    vec2 local;
    vec2 shape;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

uniform highp sampler2D posTex;

uniform highp sampler2D velTex;

uniform highp sampler2D histTex;

uniform highp sampler2D attrA;

layout(location = 0) in vec2 _p2vs_location0;
smooth out vec3 _vs2fs_location0;
smooth out vec2 _vs2fs_location1;
smooth out vec2 _vs2fs_location2;

uint pcg(uint v) {
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(uint v_1) {
    uint _e1 = pcg(v_1);
    return (float(_e1) * 2.3283064e-10);
}

VertexOut culled() {
    VertexOut out_1 = VertexOut(vec4(0.0), vec3(0.0), vec2(0.0), vec2(0.0));
    out_1.position = vec4(2.0, 2.0, 2.0, 1.0);
    out_1.color = vec3(0.0);
    out_1.local = vec2(0.0);
    out_1.shape = vec2(0.0);
    VertexOut _e16 = out_1;
    return _e16;
}

vec3 project(vec3 p) {
    vec3 q = vec3(0.0);
    mat3x3 _e3 = _group_0_binding_0_vs.viewRot;
    q = (_e3 * p);
    vec3 _e6 = q;
    vec3 _e9 = _group_0_binding_0_vs.shadowLight;
    float _e11 = q.z;
    float _e14 = _group_0_binding_0_vs.shadowDepth;
    float _e21 = _group_0_binding_0_vs.shadowLight.z;
    q = (_e6 - (_e9 * (max((_e11 + _e14), 0.0) / _e21)));
    float _e27 = _group_0_binding_0_vs.camDist;
    float _e29 = q.z;
    float depth = (_e27 - _e29);
    vec2 _e33 = _group_0_binding_0_vs.principalPx;
    vec3 _e34 = q;
    vec2 _e38 = _group_0_binding_0_vs.eye;
    float _e42 = _group_0_binding_0_vs.focalPx;
    return vec3((_e33 + (((_e34.xy - _e38) * _e42) / vec2(max(depth, 0.001)))), depth);
}

vec4 histAt(int k, ivec2 texel) {
    float _e10 = _group_0_binding_0_vs.histSlot[(k / 4)][(k % 4)];
    int slot = int(_e10);
    int _e19 = _group_0_binding_0_vs.stateWidth;
    ivec2 o = (ivec2((slot % 3), (slot / 3)) * _e19);
    vec4 _e24 = vfxTexelFetch(histTex, (o + texel), 0);
    return _e24;
}

void vfxVertexMain() {
    vec2 position = _p2vs_location0;
    uint instance = (uint(gl_InstanceID) + naga_vs_first_instance);
    bool local = false;
    float used = 0.0;
    vec3 pa = vec3(0.0);
    vec3 ca = vec3(0.0);
    float agoA = 0.0;
    vec3 cb = vec3(0.0);
    bool reached = false;
    int j = 0;
    bool local_1 = false;
    bool local_2 = false;
    bool local_3 = false;
    vec3 cn = vec3(0.0);
    vec3 pn = vec3(0.0);
    float l = 0.0;
    bool local_4 = false;
    float ws = 0.0;
    VertexOut out_ = VertexOut(vec4(0.0), vec3(0.0), vec2(0.0), vec2(0.0));
    int _e5 = _group_0_binding_0_vs.idOffset;
    int i = (int(instance) + _e5);
    int _e9 = _group_0_binding_0_vs.idEnd;
    if ((i >= _e9)) {
        VertexOut _e11 = culled();
        gl_Position = _e11.position;
        _vs2fs_location0 = _e11.color;
        _vs2fs_location1 = _e11.local;
        _vs2fs_location2 = _e11.shape;
        return;
    }
    int _e14 = _group_0_binding_0_vs.stateWidth;
    int _e18 = _group_0_binding_0_vs.stateWidth;
    ivec2 texel_1 = ivec2((i % _e14), (i / _e18));
    uint id = uint(i);
    vec4 P = vfxTexelFetch(posTex, texel_1, 0);
    vec3 p_1 = P.xyz;
    float ageN = P.w;
    float lifeScale = (smoothstep(0.0, 0.08, ageN) * (1.0 - smoothstep(0.85, 1.0, ageN)));
    vec3 _e36 = project(p_1);
    if (!((lifeScale <= 0.01))) {
        float _e45 = _group_0_binding_0_vs.camNear;
        local = (_e36.z < _e45);
    } else {
        local = true;
    }
    bool _e48 = local;
    if (_e48) {
        VertexOut _e49 = culled();
        gl_Position = _e49.position;
        _vs2fs_location0 = _e49.color;
        _vs2fs_location1 = _e49.local;
        _vs2fs_location2 = _e49.shape;
        return;
    }
    float _e52 = _group_0_binding_0_vs.camDist;
    float persp = (_e52 / _e36.z);
    float _e59 = rnd(((id * 2246822519u) + 13u));
    vec4 A = vfxTexelFetch(attrA, texel_1, 0);
    float off = A.w;
    float _e66 = _group_0_binding_0_vs.pointPx;
    float w_1 = max((((_e66 * persp) * lifeScale) * mix(1.0, 0.6, off)), 1.0);
    vec4 _e78 = vfxTexelFetch(velTex, texel_1, 0);
    float gen = _e78.w;
    float _e84 = _group_0_binding_0_vs.streak;
    float capLen = ((w_1 * 14.0) * max((_e84 / 0.3), 1.0));
    pa = p_1;
    ca = _e36;
    cb = _e36;
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e202 = j;
            j = (_e202 + 1);
        }
        loop_init = false;
        int _e101 = j;
        if ((_e101 < 6)) {
        } else {
            break;
        }
        {
            int _e104 = j;
            vec4 _e105 = histAt(_e104, texel_1);
            int _e108 = j;
            int _e112 = j;
            float ago = _group_0_binding_0_vs.histAgo[(_e108 / 4)][(_e112 % 4)];
            float _e117 = agoA;
            float _e120 = _group_0_binding_0_vs.streak;
            if ((_e117 < _e120)) {
                float _e124 = used;
                local_1 = (_e124 < capLen);
            } else {
                local_1 = false;
            }
            bool _e127 = local_1;
            if (_e127) {
                float _e130 = agoA;
                local_2 = (ago >= _e130);
            } else {
                local_2 = false;
            }
            bool _e133 = local_2;
            if (_e133) {
                local_3 = (abs((_e105.w - gen)) < 0.5);
            } else {
                local_3 = false;
            }
            bool valid = local_3;
            vec3 _e143 = ca;
            cn = _e143;
            vec3 _e145 = pa;
            pn = _e145;
            if (valid) {
                float _e149 = _group_0_binding_0_vs.streak;
                float _e150 = agoA;
                float _e152 = agoA;
                float _e157 = agoA;
                float f = ((ago > _e157) ? min(((_e149 - _e150) / (ago - _e152)), 1.0) : 1.0);
                vec3 _e161 = pa;
                pn = mix(_e161, _e105.xyz, f);
                vec3 _e164 = pn;
                vec3 _e165 = project(_e164);
                cn = _e165;
                vec3 _e166 = cn;
                vec3 _e168 = ca;
                l = length((_e166.xy - _e168.xy));
                float _e173 = used;
                float room = (capLen - _e173);
                float _e175 = l;
                if ((_e175 > room)) {
                    float _e177 = l;
                    float k_1 = (room / _e177);
                    vec3 _e179 = ca;
                    vec3 _e180 = cn;
                    cn = mix(_e179, _e180, k_1);
                    vec3 _e182 = pa;
                    vec3 _e183 = pn;
                    pn = mix(_e182, _e183, k_1);
                    l = room;
                }
                float _e185 = used;
                float _e186 = l;
                used = (_e185 + _e186);
            }
            int _e188 = j;
            if ((_e188 == 0)) {
                vec3 _e190 = cn;
                cb = _e190;
                if (!(valid)) {
                    local_4 = (0 == 0);
                } else {
                    local_4 = true;
                }
                bool _e197 = local_4;
                reached = _e197;
                break;
            }
            if (!(valid)) {
                break;
            }
            vec3 _e199 = pn;
            pa = _e199;
            vec3 _e200 = cn;
            ca = _e200;
            agoA = ago;
        }
    }
    bool _e204 = reached;
    if (!(_e204)) {
        VertexOut _e206 = culled();
        gl_Position = _e206.position;
        _vs2fs_location0 = _e206.color;
        _vs2fs_location1 = _e206.local;
        _vs2fs_location2 = _e206.shape;
        return;
    }
    float _e207 = agoA;
    float _e210 = _group_0_binding_0_vs.streak;
    ws = (w_1 * mix(1.0, 0.55, clamp((_e207 / max(_e210, 0.0001)), 0.0, 1.0)));
    float _e222 = ws;
    ws = max((_e222 * 2.0), 2.0);
    vec3 _e227 = ca;
    vec3 _e229 = cb;
    vec2 d = (_e227.xy - _e229.xy);
    float len = length(d);
    vec2 ax = ((len > 0.001) ? (d / vec2(len)) : vec2(1.0, 0.0));
    vec2 pe = vec2(-(ax.y), ax.x);
    vec3 _e245 = ca;
    vec2 mid = (_e245.xy - ((ax * len) * 0.5));
    float _e251 = ws;
    float _e253 = ws;
    vec2 local_5 = (position * vec2((len + _e251), _e253));
    vec2 px = ((mid + (ax * local_5.x)) + (pe * local_5.y));
    float _e263 = ca.z;
    float _e266 = _group_0_binding_0_vs.camNear;
    float _e270 = _group_0_binding_0_vs.camFar;
    float _e273 = _group_0_binding_0_vs.camNear;
    float zA = clamp(((_e263 - _e266) / (_e270 - _e273)), 0.0, 1.0);
    float _e280 = cb.z;
    float _e283 = _group_0_binding_0_vs.camNear;
    float _e287 = _group_0_binding_0_vs.camFar;
    float _e290 = _group_0_binding_0_vs.camNear;
    float zB = clamp(((_e280 - _e283) / (_e287 - _e290)), 0.0, 1.0);
    float zLin = mix(zB, zA, (position.x + 0.5));
    vec2 _e304 = _group_0_binding_0_vs.bufferPx;
    out_.position = vec4((((px / _e304) * 2.0) - vec2(1.0)), zLin, 1.0);
    out_.local = local_5;
    float _e317 = ws;
    out_.shape = vec2((len * 0.5), (_e317 * 0.5));
    out_.color = vec3(1.0);
    VertexOut _e324 = out_;
    gl_Position = _e324.position;
    _vs2fs_location0 = _e324.color;
    _vs2fs_location1 = _e324.local;
    _vs2fs_location2 = _e324.shape;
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

struct Uniforms {
    int idOffset;
    int idEnd;
    float streak;
    vec4 histSlot[2];
    vec4 histAgo[2];
    vec3 shadowLight;
    float shadowDepth;
    int stateWidth;
    mat3x3 viewRot;
    float camDist;
    float camNear;
    float camFar;
    float focalPx;
    vec2 eye;
    vec2 principalPx;
    vec2 bufferPx;
    float pointPx;
};
struct VertexOut {
    vec4 position;
    vec3 color;
    vec2 local;
    vec2 shape;
};
struct FragmentIn {
    vec3 color;
    vec2 local;
    vec2 shape;
};
smooth in vec3 _vs2fs_location0;
smooth in vec2 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

uint pcg(uint v) {
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(uint v_1) {
    uint _e1 = pcg(v_1);
    return (float(_e1) * 2.3283064e-10);
}

VertexOut culled() {
    VertexOut out_1 = VertexOut(vec4(0.0), vec3(0.0), vec2(0.0), vec2(0.0));
    out_1.position = vec4(2.0, 2.0, 2.0, 1.0);
    out_1.color = vec3(0.0);
    out_1.local = vec2(0.0);
    out_1.shape = vec2(0.0);
    VertexOut _e16 = out_1;
    return _e16;
}

void main() {
    FragmentIn in_ = FragmentIn(_vs2fs_location0, _vs2fs_location1, _vs2fs_location2);
    vec2 q_1 = vec2(max((abs(in_.local.x) - in_.shape.x), 0.0), in_.local.y);
    if ((length(q_1) > max(in_.shape.y, 0.001))) {
        discard;
    }
    _fs2p_location0 = vec4(1.0);
    return;
}

` },
    firefly: { vert: `#version 300 es

precision highp float;
precision highp int;

vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

uniform uint naga_vs_first_instance;

struct Uniforms {
    int idOffset;
    int idEnd;
    float fireflyIntensity;
    vec3 fireflyColor;
    float time;
    int stateWidth;
    mat3x3 viewRot;
    float camDist;
    float camNear;
    float camFar;
    float focalPx;
    vec2 eye;
    vec2 principalPx;
    vec2 bufferPx;
    float pointPx;
};
struct VertexOut {
    vec4 position;
    vec3 color;
    vec2 local;
    vec2 shape;
};
struct FragmentIn {
    vec3 color;
    vec2 local;
    vec2 shape;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

uniform highp sampler2D posTex;

layout(location = 0) in vec2 _p2vs_location0;
smooth out vec3 _vs2fs_location0;
smooth out vec2 _vs2fs_location1;
smooth out vec2 _vs2fs_location2;

uint pcg(uint v) {
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(uint v_1) {
    uint _e1 = pcg(v_1);
    return (float(_e1) * 2.3283064e-10);
}

VertexOut culled() {
    VertexOut out_1 = VertexOut(vec4(0.0), vec3(0.0), vec2(0.0), vec2(0.0));
    out_1.position = vec4(2.0, 2.0, 2.0, 1.0);
    out_1.color = vec3(0.0);
    out_1.local = vec2(0.0);
    out_1.shape = vec2(0.0);
    VertexOut _e16 = out_1;
    return _e16;
}

vec3 project(vec3 p) {
    vec3 q = vec3(0.0);
    mat3x3 _e3 = _group_0_binding_0_vs.viewRot;
    q = (_e3 * p);
    float _e8 = _group_0_binding_0_vs.camDist;
    float _e10 = q.z;
    float depth = (_e8 - _e10);
    vec2 _e14 = _group_0_binding_0_vs.principalPx;
    vec3 _e15 = q;
    vec2 _e19 = _group_0_binding_0_vs.eye;
    float _e23 = _group_0_binding_0_vs.focalPx;
    return vec3((_e14 + (((_e15.xy - _e19) * _e23) / vec2(max(depth, 0.001)))), depth);
}

void vfxVertexMain() {
    vec2 position = _p2vs_location0;
    uint instance = (uint(gl_InstanceID) + naga_vs_first_instance);
    bool local = false;
    float zLin = 0.0;
    bool local_1 = false;
    bool local_2 = false;
    VertexOut out_ = VertexOut(vec4(0.0), vec3(0.0), vec2(0.0), vec2(0.0));
    int _e5 = _group_0_binding_0_vs.idOffset;
    int i = (int(instance) + _e5);
    int _e9 = _group_0_binding_0_vs.idEnd;
    if ((i >= _e9)) {
        VertexOut _e11 = culled();
        gl_Position = _e11.position;
        _vs2fs_location0 = _e11.color;
        _vs2fs_location1 = _e11.local;
        _vs2fs_location2 = _e11.shape;
        return;
    }
    int _e14 = _group_0_binding_0_vs.stateWidth;
    int _e18 = _group_0_binding_0_vs.stateWidth;
    ivec2 texel = ivec2((i % _e14), (i / _e18));
    uint id = uint(i);
    vec4 P = vfxTexelFetch(posTex, texel, 0);
    vec3 p_1 = P.xyz;
    float ageN = P.w;
    float lifeScale = (smoothstep(0.0, 0.08, ageN) * (1.0 - smoothstep(0.85, 1.0, ageN)));
    vec3 _e36 = project(p_1);
    if (!((lifeScale <= 0.01))) {
        float _e45 = _group_0_binding_0_vs.camNear;
        local = (_e36.z < _e45);
    } else {
        local = true;
    }
    bool _e48 = local;
    if (_e48) {
        VertexOut _e49 = culled();
        gl_Position = _e49.position;
        _vs2fs_location0 = _e49.color;
        _vs2fs_location1 = _e49.local;
        _vs2fs_location2 = _e49.shape;
        return;
    }
    float _e52 = _group_0_binding_0_vs.camDist;
    float persp = (_e52 / _e36.z);
    float _e59 = rnd(((id * 2246822519u) + 13u));
    float _e63 = _group_0_binding_0_vs.camNear;
    float _e67 = _group_0_binding_0_vs.camFar;
    float _e70 = _group_0_binding_0_vs.camNear;
    zLin = ((_e36.z - _e63) / (_e67 - _e70));
    float _e76 = _group_0_binding_0_vs.time;
    float flick = pow((0.5 + (0.5 * sin(((_e76 * (3.0 + (_e59 * 5.0))) + (_e59 * 40.0))))), 6.0);
    float _e92 = zLin;
    float _e95 = _group_0_binding_0_vs.camFar;
    float _e98 = _group_0_binding_0_vs.camNear;
    zLin = (_e92 - (0.03 / (_e95 - _e98)));
    vec2 _e106 = _group_0_binding_0_vs.bufferPx;
    vec2 centre = (((_e36.xy / _e106) * 2.0) - vec2(1.0));
    if (!(any(greaterThan(abs(centre), vec2(1.0))))) {
        float _e121 = zLin;
        local_1 = (_e121 < 0.0);
    } else {
        local_1 = true;
    }
    bool _e125 = local_1;
    if (!(_e125)) {
        float _e129 = zLin;
        local_2 = (_e129 > 1.0);
    } else {
        local_2 = true;
    }
    bool _e133 = local_2;
    if (_e133) {
        VertexOut _e134 = culled();
        gl_Position = _e134.position;
        _vs2fs_location0 = _e134.color;
        _vs2fs_location1 = _e134.local;
        _vs2fs_location2 = _e134.shape;
        return;
    }
    float _e137 = _group_0_binding_0_vs.pointPx;
    float size = max((((_e137 * persp) * (1.4 + (1.6 * flick))) * lifeScale), 1.0);
    vec2 _e154 = _group_0_binding_0_vs.bufferPx;
    float _e161 = zLin;
    out_.position = vec4(((((_e36.xy + (position * size)) / _e154) * 2.0) - vec2(1.0)), _e161, 1.0);
    vec3 _e167 = _group_0_binding_0_vs.fireflyColor;
    float _e170 = _group_0_binding_0_vs.fireflyIntensity;
    out_.color = ((_e167 * _e170) * (0.25 + (1.75 * flick)));
    out_.local = vec2((position.x + 0.5), (0.5 - position.y));
    out_.shape = vec2(0.0);
    VertexOut _e188 = out_;
    gl_Position = _e188.position;
    _vs2fs_location0 = _e188.color;
    _vs2fs_location1 = _e188.local;
    _vs2fs_location2 = _e188.shape;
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

struct Uniforms {
    int idOffset;
    int idEnd;
    float fireflyIntensity;
    vec3 fireflyColor;
    float time;
    int stateWidth;
    mat3x3 viewRot;
    float camDist;
    float camNear;
    float camFar;
    float focalPx;
    vec2 eye;
    vec2 principalPx;
    vec2 bufferPx;
    float pointPx;
};
struct VertexOut {
    vec4 position;
    vec3 color;
    vec2 local;
    vec2 shape;
};
struct FragmentIn {
    vec3 color;
    vec2 local;
    vec2 shape;
};
smooth in vec3 _vs2fs_location0;
smooth in vec2 _vs2fs_location1;
smooth in vec2 _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;

uint pcg(uint v) {
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(uint v_1) {
    uint _e1 = pcg(v_1);
    return (float(_e1) * 2.3283064e-10);
}

VertexOut culled() {
    VertexOut out_1 = VertexOut(vec4(0.0), vec3(0.0), vec2(0.0), vec2(0.0));
    out_1.position = vec4(2.0, 2.0, 2.0, 1.0);
    out_1.color = vec3(0.0);
    out_1.local = vec2(0.0);
    out_1.shape = vec2(0.0);
    VertexOut _e16 = out_1;
    return _e16;
}

void main() {
    FragmentIn in_ = FragmentIn(_vs2fs_location0, _vs2fs_location1, _vs2fs_location2);
    vec2 c = ((in_.local * 2.0) - vec2(1.0));
    float r2_ = dot(c, c);
    float core = exp((-(r2_) * 10.0));
    float star = ((exp((-(abs(c.x)) * 14.0)) * exp((-(abs(c.y)) * 2.5))) + (exp((-(abs(c.y)) * 14.0)) * exp((-(abs(c.x)) * 2.5))));
    float a = (core + (star * 0.45));
    if ((a < 0.003)) {
        discard;
    }
    _fs2p_location0 = vec4((in_.color * a), 0.0);
    return;
}

` },
    shadowAccum: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    float amount;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D curTex;

uniform highp sampler2D histTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    vec4 _e4 = vfxTextureLod(curTex, vec2(uv), 0.0);
    float c = _e4.x;
    vec4 _e9 = vfxTextureLod(histTex, vec2(uv), 0.0);
    float h = _e9.x;
    float _e13 = _group_0_binding_0_fs.amount;
    float _e17 = _group_0_binding_0_fs.amount;
    float v = ((_e17 >= 1.0) ? c : mix(h, c, _e13));
    _fs2p_location0 = vec4(v, 0.0, 0.0, 1.0);
    return;
}

`,
    shadowBlur: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 dir;
    float sigma;
    int radius;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D srcTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec2 uv = _vs2fs_location0;
    float sum = 0.0;
    float wsum = 1.0;
    int i = 1;
    float _e3 = _group_0_binding_0_fs.sigma;
    float _e6 = _group_0_binding_0_fs.sigma;
    float k = (-0.5 / (_e3 * _e6));
    vec4 _e13 = vfxTextureLod(srcTex, vec2(uv), 0.0);
    sum = _e13.x;
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e67 = i;
            i = (_e67 + 1);
        }
        loop_init = false;
        int _e20 = i;
        if ((_e20 <= 24)) {
        } else {
            break;
        }
        {
            int _e23 = i;
            int _e26 = _group_0_binding_0_fs.radius;
            if ((_e23 > _e26)) {
                break;
            }
            int _e28 = i;
            int _e29 = i;
            float w = exp((float((_e28 * _e29)) * k));
            float _e34 = sum;
            vec2 _e39 = _group_0_binding_0_fs.dir;
            int _e40 = i;
            vec4 _e45 = vfxTextureLod(srcTex, vec2((uv + (_e39 * float(_e40)))), 0.0);
            vec2 _e51 = _group_0_binding_0_fs.dir;
            int _e52 = i;
            vec4 _e57 = vfxTextureLod(srcTex, vec2((uv - (_e51 * float(_e52)))), 0.0);
            sum = (_e34 + ((_e45.x + _e57.x) * w));
            float _e62 = wsum;
            wsum = (_e62 + (2.0 * w));
        }
    }
    float _e69 = sum;
    float _e70 = wsum;
    _fs2p_location0 = vec4((_e69 / _e70), 0.0, 0.0, 1.0);
    return;
}

`,
    histPush: { vert: `#version 300 es

precision highp float;
precision highp int;

struct Uniforms {
    vec4 slotRect;
    vec2 slotOrigin;
};
layout(std140) uniform Uniforms_block_0Vertex { Uniforms _group_0_binding_0_vs; };

layout(location = 0) in vec2 _p2vs_location0;

void vfxVertexMain() {
    vec2 position = _p2vs_location0;
    vec4 _e3 = _group_0_binding_0_vs.slotRect;
    vec4 _e7 = _group_0_binding_0_vs.slotRect;
    gl_Position = vec4(mix(_e3.xy, _e7.zw, (position + vec2(0.5))), 0.0, 1.0);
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
vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec4 slotRect;
    vec2 slotOrigin;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D posTex;

uniform highp sampler2D velTex;

layout(location = 0) out vec4 _fs2p_location0;

void main() {
    vec4 position_1 = vfxFragCoord();
    vec2 _e4 = _group_0_binding_0_fs.slotOrigin;
    ivec2 texel = ivec2((position_1.xy - _e4));
    vec4 _e9 = vfxTexelFetch(posTex, texel, 0);
    vec4 _e13 = vfxTexelFetch(velTex, texel, 0);
    _fs2p_location0 = vec4(_e9.xyz, _e13.w);
    return;
}

` },
    histClear: `#version 300 es

precision highp float;
precision highp int;

layout(location = 0) out vec4 _fs2p_location0;

void main() {
    _fs2p_location0 = vec4(0.0, 0.0, 0.0, -1.0);
    return;
}

`,
    bloomPrefilter: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 texel;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D scene;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

float bloomKnee(float br, float threshold, float knee) {
    float rq = 0.0;
    rq = clamp(((br - threshold) + knee), 0.0, (2.0 * knee));
    float _e10 = rq;
    float _e11 = rq;
    rq = ((_e10 * _e11) / ((4.0 * knee) + 0.0001));
    float _e18 = rq;
    return (max(_e18, (br - threshold)) / max(br, 0.0001));
}

vec3 tap(vec2 uv_1) {
    vec4 _e4 = vfxTextureLod(scene, vec2(uv_1), 0.0);
    return _e4.xyz;
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec3 c = vec3(0.0);
    vec2 _e3 = _group_0_binding_0_fs.texel;
    vec3 _e9 = tap((uv + (_e3 * vec2(-0.5, -0.5))));
    vec2 _e12 = _group_0_binding_0_fs.texel;
    vec3 _e18 = tap((uv + (_e12 * vec2(0.5, -0.5))));
    vec2 _e22 = _group_0_binding_0_fs.texel;
    vec3 _e28 = tap((uv + (_e22 * vec2(-0.5, 0.5))));
    vec2 _e32 = _group_0_binding_0_fs.texel;
    vec3 _e38 = tap((uv + (_e32 * vec2(0.5, 0.5))));
    c = (((_e9 + _e18) + _e28) + _e38);
    vec3 _e41 = c;
    c = (_e41 * 0.25);
    float _e45 = c.x;
    float _e47 = c.y;
    float _e49 = c.z;
    float br_1 = max(_e45, max(_e47, _e49));
    vec3 _e52 = c;
    float _e55 = bloomKnee(br_1, 1.0, 0.5);
    _fs2p_location0 = vec4((_e52 * _e55), 1.0);
    return;
}

`,
    bloomDown: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 texel;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D srcTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec3 tap(vec2 uv_1) {
    vec4 _e4 = vfxTextureLod(srcTex, vec2(uv_1), 0.0);
    return _e4.xyz;
}

void main() {
    vec2 uv = _vs2fs_location0;
    vec3 c = vec3(0.0);
    vec3 _e1 = tap(uv);
    c = (_e1 * 0.5);
    vec3 _e5 = c;
    vec2 _e8 = _group_0_binding_0_fs.texel;
    vec3 _e14 = tap((uv + (_e8 * vec2(-1.0, -1.0))));
    c = (_e5 + (_e14 * 0.125));
    vec3 _e18 = c;
    vec2 _e21 = _group_0_binding_0_fs.texel;
    vec3 _e27 = tap((uv + (_e21 * vec2(1.0, -1.0))));
    c = (_e18 + (_e27 * 0.125));
    vec3 _e31 = c;
    vec2 _e34 = _group_0_binding_0_fs.texel;
    vec3 _e40 = tap((uv + (_e34 * vec2(-1.0, 1.0))));
    c = (_e31 + (_e40 * 0.125));
    vec3 _e44 = c;
    vec2 _e47 = _group_0_binding_0_fs.texel;
    vec3 _e53 = tap((uv + (_e47 * vec2(1.0, 1.0))));
    c = (_e44 + (_e53 * 0.125));
    vec3 _e57 = c;
    _fs2p_location0 = vec4(_e57, 1.0);
    return;
}

`,
    composite: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    int hasScene;
    float bloom;
    float shadowAmount;
    vec3 shadowColor;
    float fragHeight;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D scene;

uniform highp sampler2D bloomTex;

uniform highp sampler2D shadowTex;

smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;

vec3 softClip(vec3 x) {
    vec3 k = (vec3(0.8) + (0.2 * (vec3(1.0) - exp((-((x - vec3(0.8))) / vec3(0.2))))));
    return mix(x, k, step(vec3(0.8), x));
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uv = _vs2fs_location0;
    vec3 col = vec3(0.0);
    float a = 0.0;
    int _e4 = _group_0_binding_0_fs.hasScene;
    if ((_e4 == 0)) {
        _fs2p_location0 = vec4(0.0);
        return;
    }
    vec4 s = vfxTextureLod(scene, vec2(uv), 0.0);
    vec4 _e17 = vfxTextureLod(bloomTex, vec2(uv), 0.0);
    float _e21 = _group_0_binding_0_fs.bloom;
    col = (s.xyz + (_e17.xyz * _e21));
    vec3 _e25 = col;
    vec3 _e29 = softClip(max(_e25, vec3(0.0)));
    col = _e29;
    float _e32 = col.x;
    float _e34 = col.y;
    float _e36 = col.z;
    a = clamp(max(s.w, max(_e32, max(_e34, _e36))), 0.0, 1.0);
    float _e46 = _group_0_binding_0_fs.shadowAmount;
    if ((_e46 > 0.0)) {
        float _e51 = _group_0_binding_0_fs.shadowAmount;
        vec4 _e55 = vfxTextureLod(shadowTex, vec2(uv), 0.0);
        float sh = (_e51 * clamp(_e55.x, 0.0, 1.0));
        vec3 _e61 = col;
        vec3 _e64 = _group_0_binding_0_fs.shadowColor;
        float _e66 = a;
        col = (_e61 + ((_e64 * sh) * (1.0 - _e66)));
        float _e71 = a;
        float _e72 = a;
        a = (_e71 + (sh * (1.0 - _e72)));
    }
    float _e77 = a;
    if ((_e77 <= 0.0)) {
        _fs2p_location0 = vec4(0.0);
        return;
    }
    float _e85 = _group_0_binding_0_fs.fragHeight;
    vec2 fc = vec2(position.x, (_e85 - position.y));
    float n1_ = (fract((sin(dot(fc, vec2(12.9898, 78.233))) * 43758.547)) - 0.5);
    float n2_ = (fract((sin(dot(fc, vec2(39.3468, 11.135))) * 24634.635)) - 0.5);
    float _e109 = a;
    float ad = clamp((_e109 + ((n1_ * 0.98) / 255.0)), 0.0, 1.0);
    vec3 _e118 = col;
    float _e119 = a;
    col = clamp(((_e118 * (ad / _e119)) + vec3((n2_ / 255.0))), vec3(0.0), vec3(ad));
    vec3 _e130 = col;
    _fs2p_location0 = vec4(_e130, ad);
    return;
}

`,
};
