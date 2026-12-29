// Generated from tile-pixelate.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "3589efb54152d2e0";

export const glsl = {
    tilePixelate: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec4 srcRectUv;
    vec2 resolution;
    vec2 cellPx;
    int shape;
    float gap;
    float colorTrim;
    float averageColor;
    float dissolve;
    float falloff;
    float knockout;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec4 sampleSrc(vec2 uvUp) {
    bool local_4 = false;
    vec2 uv = vec2(uvUp.x, (1.0 - uvUp.y));
    vec4 _e10 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = _group_0_binding_0_fs.srcRectUv;
    vec4 color = vfxTextureLod(src, vec2((_e10.xy + (uv * _e14.zw))), 0.0);
    if (all(greaterThanEqual(uv, vec2(0.0)))) {
        local_4 = all(lessThanEqual(uv, vec2(1.0)));
    } else {
        local_4 = false;
    }
    bool inside = local_4;
    return (inside ? color : vec4(0.0));
}

float hash12_(vec2 p) {
    vec3 p3_ = vec3(0.0);
    p3_ = fract((vec3(p.xyx) * 0.1031));
    vec3 _e7 = p3_;
    vec3 _e8 = p3_;
    vec3 _e9 = p3_;
    p3_ = (_e7 + vec3(dot(_e8, (_e9.yzx + vec3(33.33)))));
    float _e18 = p3_.x;
    float _e20 = p3_.y;
    float _e23 = p3_.z;
    return fract(((_e18 + _e20) * _e23));
}

vec2 modulo(vec2 x_1, vec2 y_1) {
    return (x_1 - (y_1 * floor((x_1 / y_1))));
}

float hexDist(vec2 q) {
    vec2 p_1 = abs(q);
    return max(dot(p_1, vec2(0.5, 0.866025)), p_1.x);
}

vec4 hexCoords(vec2 g, float eps) {
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = (r * 0.5);
    vec2 _e7 = modulo(g, r);
    vec2 a = (_e7 - h);
    vec2 _e10 = modulo((g - h), r);
    vec2 b = (_e10 - h);
    vec2 gv = ((dot(a, a) < (dot(b, b) - eps)) ? a : b);
    return vec4(gv, (g - gv));
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 centerCell = vec2(0.0);
    float mask = 0.0;
    bool local = false;
    bool local_1 = false;
    bool local_2 = false;
    vec2 cen = vec2(0.0);
    bool local_3 = false;
    vec4 avg = vec4(0.0);
    int y = -1;
    int x = 0;
    vec4 col = vec4(0.0);
    vec2 uvUp_1 = vec2(uvContent.x, (1.0 - uvContent.y));
    vec2 _e8 = _group_0_binding_0_fs.resolution;
    vec2 px = (uvUp_1 * _e8);
    vec2 _e12 = _group_0_binding_0_fs.cellPx;
    vec2 g_1 = (px / _e12);
    float _e16 = _group_0_binding_0_fs.gap;
    float gapHalf = (_e16 * 0.5);
    float _e22 = _group_0_binding_0_fs.cellPx.x;
    float _e26 = _group_0_binding_0_fs.cellPx.y;
    float eps_1 = (0.01 / min(_e22, _e26));
    float _e32 = _group_0_binding_0_fs.gap;
    bool noGap = (_e32 <= 0.0);
    int _e39 = _group_0_binding_0_fs.shape;
    if (!((_e39 == 0))) {
        int _e47 = _group_0_binding_0_fs.shape;
        local = (_e47 == 1);
    } else {
        local = true;
    }
    bool _e51 = local;
    if (_e51) {
        vec2 id = floor(g_1);
        centerCell = (id + vec2(0.5));
        vec2 _e56 = centerCell;
        vec2 lc = (g_1 - _e56);
        float th = (0.5 - gapHalf);
        int _e62 = _group_0_binding_0_fs.shape;
        if ((_e62 == 0)) {
            if (!(noGap)) {
                local_1 = (max(abs(lc.x), abs(lc.y)) < (th - eps_1));
            } else {
                local_1 = true;
            }
            bool _e76 = local_1;
            mask = (_e76 ? 1.0 : 0.0);
        } else {
            mask = ((length(lc) < (th - eps_1)) ? 1.0 : 0.0);
        }
    } else {
        int _e88 = _group_0_binding_0_fs.shape;
        if ((_e88 == 2)) {
            vec4 _e91 = hexCoords(g_1, eps_1);
            centerCell = _e91.zw;
            if (!(noGap)) {
                float _e97 = hexDist(_e91.xy);
                float _e100 = _group_0_binding_0_fs.gap;
                local_2 = (_e97 < ((0.5 * (1.0 - _e100)) - eps_1));
            } else {
                local_2 = true;
            }
            bool _e108 = local_2;
            mask = (_e108 ? 1.0 : 0.0);
        } else {
            vec2 id_1 = floor(g_1);
            vec2 lc_1 = (g_1 - (id_1 + vec2(0.5)));
            vec2 _e123 = modulo(vec2((id_1.x + id_1.y)), vec2(2.0));
            float diag = _e123.x;
            float s = ((diag < 0.5) ? (lc_1.x + lc_1.y) : (lc_1.x - lc_1.y));
            float tri = step(0.0, (s + eps_1));
            if ((diag < 0.5)) {
                cen = (((tri > 0.5) ? vec2(1.0) : vec2(-1.0)) / vec2(6.0));
            } else {
                cen = (((tri > 0.5) ? vec2(1.0, -1.0) : vec2(-1.0, 1.0)) / vec2(6.0));
            }
            vec2 _e165 = cen;
            centerCell = ((id_1 + vec2(0.5)) + _e165);
            float dEdge = (0.5 - max(abs(lc_1.x), abs(lc_1.y)));
            float dDiag = (abs(s) / 1.4142137);
            if (!(noGap)) {
                local_3 = (min(dEdge, dDiag) > (gapHalf + eps_1));
            } else {
                local_3 = true;
            }
            bool _e184 = local_3;
            mask = (_e184 ? 1.0 : 0.0);
        }
    }
    vec2 _e188 = centerCell;
    vec2 _e191 = _group_0_binding_0_fs.cellPx;
    vec2 _e195 = _group_0_binding_0_fs.resolution;
    vec2 centerUv = ((_e188 * _e191) / _e195);
    vec4 _e197 = sampleSrc(centerUv);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e234 = y;
            y = (_e234 + 1);
        }
        loop_init = false;
        int _e203 = y;
        if ((_e203 <= 1)) {
        } else {
            break;
        }
        {
            x = -1;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e231 = x;
                    x = (_e231 + 1);
                }
                loop_init_1 = false;
                int _e208 = x;
                if ((_e208 <= 1)) {
                } else {
                    break;
                }
                {
                    int _e211 = x;
                    int _e213 = y;
                    vec2 _e218 = _group_0_binding_0_fs.cellPx;
                    vec2 _e224 = _group_0_binding_0_fs.resolution;
                    vec2 o = (((vec2(float(_e211), float(_e213)) * _e218) * 0.3) / _e224);
                    vec4 _e226 = avg;
                    vec4 _e228 = sampleSrc((centerUv + o));
                    avg = (_e226 + _e228);
                }
            }
        }
    }
    vec4 _e236 = avg;
    avg = (_e236 / vec4(9.0));
    vec4 _e240 = avg;
    float _e243 = _group_0_binding_0_fs.averageColor;
    col = mix(_e197, _e240, _e243);
    float _e248 = _group_0_binding_0_fs.colorTrim;
    float steps = max(1.0, (256.0 / exp2(_e248)));
    vec4 _e256 = col;
    float _e259 = col.w;
    float _e263 = col.w;
    vec3 straight = ((_e263 > 0.0) ? (_e256.xyz / vec3(_e259)) : vec3(0.0));
    float _e272 = col.w;
    float _e275 = col.w;
    col = vec4(((floor((straight * steps)) / vec3(steps)) * _e272), _e275);
    float _e283 = _group_0_binding_0_fs.falloff;
    float bias = mix(1.0, smoothstep(0.0, 1.0, centerUv.y), _e283);
    vec2 _e286 = centerCell;
    float _e287 = hash12_(_e286);
    float _e290 = _group_0_binding_0_fs.dissolve;
    if ((_e287 < (_e290 * bias))) {
        mask = 0.0;
    }
    float _e294 = mask;
    if ((_e294 > 0.5)) {
        vec4 _e297 = col;
        _fs2p_location0 = _e297;
        return;
    }
    vec4 _e298 = sampleSrc(uvUp_1);
    float _e303 = _group_0_binding_0_fs.knockout;
    _fs2p_location0 = ((_e303 > 0.5) ? vec4(0.0) : _e298);
    return;
}

`,
};
