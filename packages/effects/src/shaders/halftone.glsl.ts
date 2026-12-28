// Generated from halftone.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "0aa56a1267762f49";

export const glsl = {
    halftone: `#version 300 es

precision highp float;
precision highp int;

vec4 vfxTexelFetch(highp sampler2D s, ivec2 p, int lod) { return texelFetch(s, ivec2(p.x, textureSize(s, lod).y - 1 - p.y), lod); }

struct Uniforms {
    vec4 srcRectUv;
    vec4 background;
    vec4 cInk;
    vec4 mInk;
    vec4 yInk;
    vec4 kInk;
    vec4 rInk;
    vec4 gInk;
    vec4 bInk;
    vec2 srcSizePx;
    vec2 elementPx;
    float gridSize;
    float dotSize;
    float smoothing;
    float angle;
    float blackAmount;
    int ymck;
    int trimEdge;
};
const vec3 RGB_ANGLES = vec3(15.0, 45.0, 75.0);
const vec4 CMYK_ANGLES = vec4(15.0, 75.0, 0.0, 45.0);
const vec2 BLOCK_OFFSETS[4] = vec2[4](vec2(0.0), vec2(1.0, 0.0), vec2(0.0, 1.0), vec2(1.0));
const vec2 CELL_OFFSETS[9] = vec2[9](vec2(0.0), vec2(-1.0, 0.0), vec2(1.0, 0.0), vec2(0.0, -1.0), vec2(0.0, 1.0), vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(1.0));

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec4 sampleSrcNearest(vec2 px) {
    vec2 _e3 = _group_0_binding_0_fs.elementPx;
    vec2 uvUp = clamp((px / _e3), vec2(0.0), vec2(1.0));
    vec2 uv = vec2(uvUp.x, (1.0 - uvUp.y));
    vec4 _e17 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e21 = _group_0_binding_0_fs.srcRectUv;
    vec2 texUv = (_e17.xy + (uv * _e21.zw));
    vec2 _e28 = _group_0_binding_0_fs.srcSizePx;
    vec4 _e32 = vfxTexelFetch(src, ivec2((texUv * _e28)), 0);
    return _e32;
}

float cmykChannel(vec3 rgb, int i_1) {
    float _e4 = _group_0_binding_0_fs.blackAmount;
    float k = (_e4 * (1.0 - max(rgb.x, max(rgb.y, rgb.z))));
    if ((i_1 == 3)) {
        return k;
    }
    return (((1.0 - rgb[i_1]) - k) / max((1.0 - k), 1e-6));
}

vec3 inkMix(vec4 cmyk) {
    vec4 _e5 = _group_0_binding_0_fs.cInk;
    vec4 _e13 = _group_0_binding_0_fs.mInk;
    vec4 _e22 = _group_0_binding_0_fs.yInk;
    vec4 _e31 = _group_0_binding_0_fs.kInk;
    return (((mix(vec3(1.0), _e5.xyz, cmyk.x) * mix(vec3(1.0), _e13.xyz, cmyk.y)) * mix(vec3(1.0), _e22.xyz, cmyk.z)) * mix(vec3(1.0), _e31.xyz, cmyk.w));
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    bool local = false;
    int cellCount = 9;
    vec4 amounts = vec4(0.0);
    int i = 0;
    int j = 0;
    bool local_1 = false;
    bool local_2 = false;
    vec4 dotColor = vec4(0.0);
    float channelAmount = 0.0;
    vec4 fg = vec4(0.0);
    vec2 _e8 = _group_0_binding_0_fs.elementPx;
    vec2 fragCoord = (vec2(uvContent.x, (1.0 - uvContent.y)) * _e8);
    vec2 _e12 = _group_0_binding_0_fs.elementPx;
    vec2 gridCenter = (_e12 * 0.5);
    int _e17 = _group_0_binding_0_fs.ymck;
    bool isRgb = (_e17 == 0);
    int channelCount = (isRgb ? 3 : 4);
    float _e25 = _group_0_binding_0_fs.gridSize;
    float _e28 = _group_0_binding_0_fs.dotSize;
    float maxDotRadius = ((_e25 * _e28) * 0.7071068);
    float _e34 = _group_0_binding_0_fs.dotSize;
    if ((_e34 >= 0.7071068)) {
        float _e41 = _group_0_binding_0_fs.gridSize;
        local = (maxDotRadius < _e41);
    } else {
        local = false;
    }
    bool useBlock = local;
    float _e49 = _group_0_binding_0_fs.dotSize;
    if ((_e49 < 0.7071068)) {
        cellCount = 1;
    } else {
        if (useBlock) {
            cellCount = 4;
        }
    }
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e208 = i;
            i = (_e208 + 1);
        }
        loop_init = false;
        int _e59 = i;
        if ((_e59 < 4)) {
        } else {
            break;
        }
        {
            int _e62 = i;
            if ((_e62 >= channelCount)) {
                break;
            }
            int _e65 = i;
            int _e68 = i;
            float channelAngle = (isRgb ? RGB_ANGLES[min(_e68, 2)] : CMYK_ANGLES[_e65]);
            float _e75 = _group_0_binding_0_fs.angle;
            float rotRad = radians((channelAngle + _e75));
            float c = cos(rotRad);
            float s = sin(rotRad);
            mat2x2 ccTrans = mat2x2(vec2(c, s), vec2(-(s), c));
            mat2x2 cTrans = mat2x2(vec2(c, -(s)), vec2(s, c));
            vec2 gridFragLoc = (cTrans * (fragCoord - gridCenter));
            float _e92 = _group_0_binding_0_fs.gridSize;
            vec2 gridOriginLoc = floor(((gridFragLoc / vec2(_e92)) - vec2((useBlock ? 0.5 : 0.0))));
            j = 0;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e205 = j;
                    j = (_e205 + 1);
                }
                loop_init_1 = false;
                int _e103 = j;
                if ((_e103 < 9)) {
                } else {
                    break;
                }
                {
                    int _e106 = j;
                    int _e107 = cellCount;
                    if ((_e106 >= _e107)) {
                        break;
                    }
                    int _e110 = j;
                    int _e113 = j;
                    vec2 cell = (gridOriginLoc + (useBlock ? BLOCK_OFFSETS[min(_e113, 3)] : CELL_OFFSETS[_e110]));
                    float _e121 = _group_0_binding_0_fs.gridSize;
                    float _e125 = _group_0_binding_0_fs.gridSize;
                    vec2 gridDotLoc = ((cell * _e121) + vec2((_e125 / 2.0)));
                    vec2 renderDotLoc = ((ccTrans * gridDotLoc) + gridCenter);
                    vec2 toDot = (fragCoord - renderDotLoc);
                    float distanceSq = dot(toDot, toDot);
                    if ((distanceSq > (maxDotRadius * maxDotRadius))) {
                        continue;
                    }
                    float fragDistanceToDotCenter = sqrt(distanceSq);
                    int _e139 = _group_0_binding_0_fs.trimEdge;
                    if ((_e139 == 1)) {
                        if (!(any(lessThan(renderDotLoc, vec2(maxDotRadius))))) {
                            vec2 _e152 = _group_0_binding_0_fs.elementPx;
                            local_2 = any(greaterThan(renderDotLoc, (_e152 - vec2(maxDotRadius))));
                        } else {
                            local_2 = true;
                        }
                        bool _e158 = local_2;
                        local_1 = _e158;
                    } else {
                        local_1 = false;
                    }
                    bool _e160 = local_1;
                    if (_e160) {
                        continue;
                    }
                    vec4 _e161 = sampleSrcNearest(renderDotLoc);
                    dotColor = _e161;
                    vec4 _e165 = dotColor;
                    float _e168 = dotColor.w;
                    float _e172 = dotColor.w;
                    float _e177 = dotColor.w;
                    dotColor = vec4(((_e172 > 0.0) ? (_e165.xyz / vec3(_e168)) : vec3(0.0)), _e177);
                    channelAmount = 0.0;
                    if (isRgb) {
                        int _e181 = i;
                        float _e183 = dotColor[_e181];
                        channelAmount = _e183;
                    } else {
                        vec4 _e184 = dotColor;
                        int _e186 = i;
                        float _e187 = cmykChannel(_e184.xyz, _e186);
                        channelAmount = _e187;
                    }
                    float _e188 = channelAmount;
                    float _e190 = dotColor.w;
                    float dotRadius = ((_e188 * _e190) * maxDotRadius);
                    if ((fragDistanceToDotCenter < dotRadius)) {
                        int _e194 = i;
                        float _e196 = amounts[_e194];
                        float _e199 = _group_0_binding_0_fs.smoothing;
                        amounts[_e194] = (_e196 + smoothstep(dotRadius, (dotRadius - (dotRadius * _e199)), fragDistanceToDotCenter));
                    }
                }
            }
        }
    }
    if (isRgb) {
        float _e214 = _group_0_binding_0_fs.rInk.w;
        float _e218 = _group_0_binding_0_fs.gInk.w;
        float _e222 = _group_0_binding_0_fs.bInk.w;
        vec3 rgbDensity = vec3(_e214, _e218, _e222);
        vec4 _e224 = amounts;
        vec3 rgbInks = clamp((clamp(_e224.xyz, vec3(0.0), vec3(1.0)) * rgbDensity), vec3(0.0), vec3(1.0));
        vec4 _e239 = _group_0_binding_0_fs.rInk;
        vec4 _e245 = _group_0_binding_0_fs.gInk;
        vec4 _e252 = _group_0_binding_0_fs.bInk;
        vec3 weighted = (((_e239.xyz * rgbInks.x) + (_e245.xyz * rgbInks.y)) + (_e252.xyz * rgbInks.z));
        float maxComp = max(max(weighted.x, weighted.y), weighted.z);
        vec3 inkColor = ((maxComp > 0.0) ? (weighted / vec3(maxComp)) : vec3(0.0));
        float dotMask = (1.0 - (((1.0 - rgbInks.x) * (1.0 - rgbInks.y)) * (1.0 - rgbInks.z)));
        fg = vec4(inkColor, dotMask);
    } else {
        float _e286 = _group_0_binding_0_fs.cInk.w;
        float _e290 = _group_0_binding_0_fs.mInk.w;
        float _e294 = _group_0_binding_0_fs.yInk.w;
        float _e298 = _group_0_binding_0_fs.kInk.w;
        vec4 cmykDensity = vec4(_e286, _e290, _e294, _e298);
        vec4 _e300 = amounts;
        vec4 inks = clamp((clamp(_e300, vec4(0.0), vec4(1.0)) * cmykDensity), vec4(0.0), vec4(1.0));
        float maxInk = max(max(inks.x, inks.y), max(inks.z, inks.w));
        vec4 normInks = ((maxInk > 0.0) ? (inks / vec4(maxInk)) : vec4(0.0));
        vec3 _e326 = inkMix(normInks);
        float inkCoverage = (1.0 - ((((1.0 - inks.x) * (1.0 - inks.y)) * (1.0 - inks.z)) * (1.0 - inks.w)));
        fg = vec4(_e326, inkCoverage);
    }
    float _e346 = fg.w;
    float _e350 = _group_0_binding_0_fs.background.w;
    float _e352 = fg.w;
    float outA = (_e346 + (_e350 * (1.0 - _e352)));
    vec4 _e357 = fg;
    float _e360 = fg.w;
    vec4 _e364 = _group_0_binding_0_fs.background;
    float _e369 = _group_0_binding_0_fs.background.w;
    float _e372 = fg.w;
    vec3 outRgbPremul = ((_e357.xyz * _e360) + ((_e364.xyz * _e369) * (1.0 - _e372)));
    _fs2p_location0 = vec4(outRgbPremul, outA);
    return;
}

`,
};
