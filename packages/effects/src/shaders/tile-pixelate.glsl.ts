// Generated from tile-pixelate.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "3960e58d650d97e5";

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
    bool local_1 = false;
    vec2 uv = vec2(uvUp.x, (1.0 - uvUp.y));
    vec4 _e10 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = _group_0_binding_0_fs.srcRectUv;
    vec4 color = vfxTextureLod(src, vec2((_e10.xy + (uv * _e14.zw))), 0.0);
    if (all(greaterThanEqual(uv, vec2(0.0)))) {
        local_1 = all(lessThanEqual(uv, vec2(1.0)));
    } else {
        local_1 = false;
    }
    bool inside = local_1;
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

vec4 hexCoords(vec2 g) {
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = (r * 0.5);
    vec2 _e6 = modulo(g, r);
    vec2 a = (_e6 - h);
    vec2 _e9 = modulo((g - h), r);
    vec2 b = (_e9 - h);
    vec2 gv = ((dot(a, a) < dot(b, b)) ? a : b);
    return vec4(gv, (g - gv));
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    vec2 centerCell = vec2(0.0);
    float mask = 0.0;
    bool local = false;
    vec2 cen = vec2(0.0);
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
    int _e23 = _group_0_binding_0_fs.shape;
    if (!((_e23 == 0))) {
        int _e31 = _group_0_binding_0_fs.shape;
        local = (_e31 == 1);
    } else {
        local = true;
    }
    bool _e35 = local;
    if (_e35) {
        vec2 id = floor(g_1);
        centerCell = (id + vec2(0.5));
        vec2 _e40 = centerCell;
        vec2 lc = (g_1 - _e40);
        float th = (0.5 - gapHalf);
        int _e46 = _group_0_binding_0_fs.shape;
        if ((_e46 == 0)) {
            mask = ((max(abs(lc.x), abs(lc.y)) < th) ? 1.0 : 0.0);
        } else {
            mask = ((length(lc) < th) ? 1.0 : 0.0);
        }
    } else {
        int _e65 = _group_0_binding_0_fs.shape;
        if ((_e65 == 2)) {
            vec4 _e68 = hexCoords(g_1);
            centerCell = _e68.zw;
            float _e71 = hexDist(_e68.xy);
            float _e74 = _group_0_binding_0_fs.gap;
            mask = ((_e71 < (0.5 * (1.0 - _e74))) ? 1.0 : 0.0);
        } else {
            vec2 id_1 = floor(g_1);
            vec2 lc_1 = (g_1 - (id_1 + vec2(0.5)));
            vec2 _e94 = modulo(vec2((id_1.x + id_1.y)), vec2(2.0));
            float diag = _e94.x;
            float s = ((diag < 0.5) ? (lc_1.x + lc_1.y) : (lc_1.x - lc_1.y));
            float tri = step(0.0, s);
            if ((diag < 0.5)) {
                cen = (((tri > 0.5) ? vec2(1.0) : vec2(-1.0)) / vec2(6.0));
            } else {
                cen = (((tri > 0.5) ? vec2(1.0, -1.0) : vec2(-1.0, 1.0)) / vec2(6.0));
            }
            vec2 _e135 = cen;
            centerCell = ((id_1 + vec2(0.5)) + _e135);
            float dEdge = (0.5 - max(abs(lc_1.x), abs(lc_1.y)));
            float dDiag = (abs(s) / 1.4142137);
            mask = ((min(dEdge, dDiag) > gapHalf) ? 1.0 : 0.0);
        }
    }
    vec2 _e152 = centerCell;
    vec2 _e155 = _group_0_binding_0_fs.cellPx;
    vec2 _e159 = _group_0_binding_0_fs.resolution;
    vec2 centerUv = ((_e152 * _e155) / _e159);
    vec4 _e161 = sampleSrc(centerUv);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e198 = y;
            y = (_e198 + 1);
        }
        loop_init = false;
        int _e167 = y;
        if ((_e167 <= 1)) {
        } else {
            break;
        }
        {
            x = -1;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e195 = x;
                    x = (_e195 + 1);
                }
                loop_init_1 = false;
                int _e172 = x;
                if ((_e172 <= 1)) {
                } else {
                    break;
                }
                {
                    int _e175 = x;
                    int _e177 = y;
                    vec2 _e182 = _group_0_binding_0_fs.cellPx;
                    vec2 _e188 = _group_0_binding_0_fs.resolution;
                    vec2 o = (((vec2(float(_e175), float(_e177)) * _e182) * 0.3) / _e188);
                    vec4 _e190 = avg;
                    vec4 _e192 = sampleSrc((centerUv + o));
                    avg = (_e190 + _e192);
                }
            }
        }
    }
    vec4 _e200 = avg;
    avg = (_e200 / vec4(9.0));
    vec4 _e204 = avg;
    float _e207 = _group_0_binding_0_fs.averageColor;
    col = mix(_e161, _e204, _e207);
    float _e212 = _group_0_binding_0_fs.colorTrim;
    float steps = max(1.0, (256.0 / exp2(_e212)));
    vec4 _e220 = col;
    float _e223 = col.w;
    float _e227 = col.w;
    vec3 straight = ((_e227 > 0.0) ? (_e220.xyz / vec3(_e223)) : vec3(0.0));
    float _e236 = col.w;
    float _e239 = col.w;
    col = vec4(((floor((straight * steps)) / vec3(steps)) * _e236), _e239);
    float _e247 = _group_0_binding_0_fs.falloff;
    float bias = mix(1.0, smoothstep(0.0, 1.0, centerUv.y), _e247);
    vec2 _e250 = centerCell;
    float _e251 = hash12_(_e250);
    float _e254 = _group_0_binding_0_fs.dissolve;
    if ((_e251 < (_e254 * bias))) {
        mask = 0.0;
    }
    float _e258 = mask;
    if ((_e258 > 0.5)) {
        vec4 _e261 = col;
        _fs2p_location0 = _e261;
        return;
    }
    vec4 _e262 = sampleSrc(uvUp_1);
    float _e267 = _group_0_binding_0_fs.knockout;
    _fs2p_location0 = ((_e267 > 0.5) ? vec4(0.0) : _e262);
    return;
}

`,
};
