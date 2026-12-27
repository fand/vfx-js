// Generated from voronoi.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "2a486c5a6a623e45";

export const glsl = {
    voronoi: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTexture(highp sampler2D s, vec2 c) { return texture(s, vfxFlipUV(c)); }
vec4 vfxTexture(highp sampler2D s, vec2 c, float bias) { return texture(s, vfxFlipUV(c), bias); }

struct Uniforms {
    vec4 srcRectUv;
    vec4 bgColor;
    vec2 mouseUv;
    vec2 elementPx;
    float cellSize;
    float pressRadius;
    float press;
    float seed;
    float flatCells;
    float time;
    float speed;
    float breatheSpeed;
    float breathe;
    float breatheScale;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec2 hash22_(vec2 q) {
    vec2 p = vec2(dot(q, vec2(127.1, 311.7)), dot(q, vec2(269.5, 183.3)));
    return fract((sin(p) * 43758.547));
}

vec3 mod289v3_(vec3 x) {
    return (x - (floor((x * 0.0034602077)) * 289.0));
}

vec4 mod289v4_(vec4 x_1) {
    return (x_1 - (floor((x_1 * 0.0034602077)) * 289.0));
}

vec4 permute(vec4 x_2) {
    vec4 _e7 = mod289v4_((((x_2 * 34.0) + vec4(1.0)) * x_2));
    return _e7;
}

vec4 taylorInvSqrt(vec4 r) {
    return (vec4(1.7928429) - (0.85373473 * r));
}

float snoise(vec3 v) {
    vec3 i_1 = vec3(0.0);
    vec4 m = vec4(0.0);
    vec2 C = vec2(0.16666667, 0.33333334);
    vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    i_1 = floor((v + vec3(dot(v, C.yyy))));
    vec3 _e15 = i_1;
    vec3 _e17 = i_1;
    vec3 x0_ = ((v - _e15) + vec3(dot(_e17, C.xxx)));
    vec3 g = step(x0_.yzx, x0_.xyz);
    vec3 l = (vec3(1.0) - g);
    vec3 i1_ = min(g.xyz, l.zxy);
    vec3 i2_ = max(g.xyz, l.zxy);
    vec3 x1_ = ((x0_ - i1_) + C.xxx);
    vec3 x2_ = ((x0_ - i2_) + C.yyy);
    vec3 x3_ = (x0_ - D.yyy);
    vec3 _e42 = i_1;
    vec3 _e43 = mod289v3_(_e42);
    i_1 = _e43;
    float _e45 = i_1.z;
    vec4 _e53 = permute((vec4(_e45) + vec4(0.0, i1_.z, i2_.z, 1.0)));
    float _e55 = i_1.y;
    vec4 _e64 = permute(((_e53 + vec4(_e55)) + vec4(0.0, i1_.y, i2_.y, 1.0)));
    float _e66 = i_1.x;
    vec4 _e75 = permute(((_e64 + vec4(_e66)) + vec4(0.0, i1_.x, i2_.x, 1.0)));
    vec3 ns = ((0.14285715 * D.wyz) - D.xzx);
    vec4 j_1 = (_e75 - (49.0 * floor(((_e75 * ns.z) * ns.z))));
    vec4 x_3 = floor((j_1 * ns.z));
    vec4 y = floor((j_1 - (7.0 * x_3)));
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
    vec4 _e171 = taylorInvSqrt(vec4(dot(vec3(a0_.xy, h.x), vec3(a0_.xy, h.x)), dot(vec3(a0_.zw, h.y), vec3(a0_.zw, h.y)), dot(vec3(a1_.xy, h.z), vec3(a1_.xy, h.z)), dot(vec3(a1_.zw, h.w), vec3(a1_.zw, h.w))));
    vec3 p0_ = (vec3(a0_.xy, h.x) * _e171.x);
    vec3 p1_ = (vec3(a0_.zw, h.y) * _e171.y);
    vec3 p2_ = (vec3(a1_.xy, h.z) * _e171.z);
    vec3 p3_ = (vec3(a1_.zw, h.w) * _e171.w);
    m = max((vec4(0.6) - vec4(dot(x0_, x0_), dot(x1_, x1_), dot(x2_, x2_), dot(x3_, x3_))), vec4(0.0));
    vec4 _e204 = m;
    vec4 _e205 = m;
    m = (_e204 * _e205);
    vec4 _e207 = m;
    vec4 _e208 = m;
    return (42.0 * dot((_e207 * _e208), vec4(dot(p0_, x0_), dot(p1_, x1_), dot(p2_, x2_), dot(p3_, x3_))));
}

vec2 jitterFor(vec2 cell) {
    vec2 base = vec2(0.0);
    float _e3 = _group_0_binding_0_fs.seed;
    vec2 _e6 = hash22_((cell + vec2(_e3)));
    base = _e6;
    float _e10 = _group_0_binding_0_fs.speed;
    if ((_e10 > 0.0)) {
        float _e15 = _group_0_binding_0_fs.seed;
        vec2 _e20 = hash22_((cell + vec2((_e15 + 100.0))));
        vec2 phase = (_e20 * 6.2831855);
        vec2 _e23 = base;
        float _e26 = _group_0_binding_0_fs.time;
        float _e29 = _group_0_binding_0_fs.speed;
        float _e36 = _group_0_binding_0_fs.time;
        float _e39 = _group_0_binding_0_fs.speed;
        base = (_e23 + (0.25 * vec2(sin(((_e26 * _e29) + phase.x)), cos(((_e36 * _e39) + phase.y)))));
    }
    vec2 _e48 = base;
    return _e48;
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 sites[9] = vec2[9](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0));
    vec2 nearestSite = vec2(0.0);
    vec2 nearestG = vec2(0.0);
    float minDistSq = 1000000000.0;
    int j = -1;
    int i = 0;
    float noiseShrink = 0.0;
    float minEdgeOrig = 1000000000.0;
    float minEdgeShrunk = 1000000000.0;
    int k = 0;
    vec2 uvUp = vec2(uvContent.x, (1.0 - uvContent.y));
    vec2 _e8 = _group_0_binding_0_fs.elementPx;
    vec2 contentPx = (uvUp * _e8);
    float _e12 = _group_0_binding_0_fs.cellSize;
    vec2 p_1 = (contentPx / vec2(_e12));
    vec2 ipart = floor(p_1);
    vec2 fpart = fract(p_1);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e63 = j;
            j = (_e63 + 1);
        }
        loop_init = false;
        int _e28 = j;
        if ((_e28 <= 1)) {
        } else {
            break;
        }
        {
            i = -1;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e60 = i;
                    i = (_e60 + 1);
                }
                loop_init_1 = false;
                int _e33 = i;
                if ((_e33 <= 1)) {
                } else {
                    break;
                }
                {
                    int _e36 = i;
                    int _e38 = j;
                    vec2 g_1 = vec2(float(_e36), float(_e38));
                    vec2 _e42 = jitterFor((ipart + g_1));
                    vec2 site = (g_1 + _e42);
                    int _e44 = j;
                    int _e49 = i;
                    sites[(((_e44 + 1) * 3) + (_e49 + 1))] = site;
                    float d = dot((site - fpart), (site - fpart));
                    float _e57 = minDistSq;
                    if ((d < _e57)) {
                        minDistSq = d;
                        nearestSite = site;
                        nearestG = g_1;
                    }
                }
            }
        }
    }
    vec2 _e65 = nearestG;
    vec2 ownerCell = (ipart + _e65);
    vec2 _e67 = nearestSite;
    float _e71 = _group_0_binding_0_fs.cellSize;
    vec2 siteWorldPx = ((ipart + _e67) * _e71);
    vec2 _e75 = _group_0_binding_0_fs.mouseUv;
    vec2 _e78 = _group_0_binding_0_fs.elementPx;
    vec2 mousePx = (_e75 * _e78);
    float _e82 = _group_0_binding_0_fs.pressRadius;
    float falloff = smoothstep(_e82, 0.0, distance(siteWorldPx, mousePx));
    float _e90 = _group_0_binding_0_fs.breathe;
    if ((_e90 > 0.0)) {
        float _e95 = _group_0_binding_0_fs.cellSize;
        float _e99 = _group_0_binding_0_fs.breatheScale;
        float _e104 = _group_0_binding_0_fs.seed;
        float _e111 = _group_0_binding_0_fs.time;
        float _e114 = _group_0_binding_0_fs.breatheSpeed;
        vec3 noisePos = vec3((((ownerCell * _e95) / vec2(_e99)) + vec2((_e104 + 200.0))), (_e111 * _e114));
        float _e119 = _group_0_binding_0_fs.breathe;
        float _e120 = snoise(noisePos);
        noiseShrink = (_e119 * max(0.0, _e120));
    }
    float _e124 = noiseShrink;
    float _e127 = _group_0_binding_0_fs.press;
    float shrink = (_e124 + (_e127 * falloff));
    bool loop_init_2 = true;
    while(true) {
        if (!loop_init_2) {
            int _e165 = k;
            k = (_e165 + 1);
        }
        loop_init_2 = false;
        int _e136 = k;
        if ((_e136 < 9)) {
        } else {
            break;
        }
        {
            int _e139 = k;
            vec2 site_1 = sites[_e139];
            vec2 _e142 = nearestSite;
            vec2 d_1 = (site_1 - _e142);
            float dlen2_ = dot(d_1, d_1);
            if ((dlen2_ > 0.0001)) {
                float dlen = sqrt(dlen2_);
                vec2 _e148 = nearestSite;
                float t = dot((((site_1 + _e148) * 0.5) - fpart), (d_1 / vec2(dlen)));
                float _e156 = minEdgeOrig;
                minEdgeOrig = min(_e156, t);
                float _e158 = minEdgeShrunk;
                minEdgeShrunk = min(_e158, (t - ((dlen * 0.5) * shrink)));
            }
        }
    }
    float _e167 = minEdgeOrig;
    float _e170 = _group_0_binding_0_fs.cellSize;
    float edgePx = (_e167 * _e170);
    float _e172 = minEdgeShrunk;
    float _e175 = _group_0_binding_0_fs.cellSize;
    float wallDist = (_e172 * _e175);
    float cellScale = max(0.001, (1.0 - shrink));
    vec2 _e183 = _group_0_binding_0_fs.elementPx;
    vec2 siteUv = (siteWorldPx / _e183);
    vec2 scaledUv = (siteUv + ((uvUp - siteUv) / vec2(cellScale)));
    float _e191 = _group_0_binding_0_fs.flatCells;
    vec2 sampleUp = mix(scaledUv, siteUv, _e191);
    vec2 sampleContent = vec2(sampleUp.x, (1.0 - sampleUp.y));
    vec4 _e202 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e206 = _group_0_binding_0_fs.srcRectUv;
    vec4 base_1 = vfxTexture(src, vec2((_e202.xy + (sampleContent * _e206.zw))));
    float aa = fwidth(edgePx);
    float visibleMask = smoothstep(-(aa), 0.0, wallDist);
    vec4 _e217 = _group_0_binding_0_fs.bgColor;
    float _e222 = _group_0_binding_0_fs.bgColor.w;
    float _e227 = _group_0_binding_0_fs.bgColor.w;
    vec4 bg = vec4((_e217.xyz * _e222), _e227);
    _fs2p_location0 = mix(bg, base_1, visibleMask);
    return;
}

`,
};
