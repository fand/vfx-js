// Generated from halftone.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "524ad1d8d62997b1";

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
    int cellCount = 9;
    vec4 amounts = vec4(0.0);
    int i = 0;
    int j = 0;
    bool local = false;
    bool local_1 = false;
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
    float _e36 = _group_0_binding_0_fs.dotSize;
    if ((_e36 < 0.7071068)) {
        cellCount = 1;
    } else {
        float _e42 = _group_0_binding_0_fs.dotSize;
        if ((_e42 < 1.0)) {
            cellCount = 5;
        }
    }
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e180 = i;
            i = (_e180 + 1);
        }
        loop_init = false;
        int _e51 = i;
        if ((_e51 < channelCount)) {
        } else {
            break;
        }
        {
            int _e54 = i;
            int _e57 = i;
            float channelAngle = (isRgb ? RGB_ANGLES[min(_e57, 2)] : CMYK_ANGLES[_e54]);
            float _e64 = _group_0_binding_0_fs.angle;
            float rotRad = radians((channelAngle + _e64));
            float c = cos(rotRad);
            float s = sin(rotRad);
            mat2x2 ccTrans = mat2x2(vec2(c, s), vec2(-(s), c));
            mat2x2 cTrans = mat2x2(vec2(c, -(s)), vec2(s, c));
            vec2 gridFragLoc = (cTrans * (fragCoord - gridCenter));
            float _e81 = _group_0_binding_0_fs.gridSize;
            vec2 gridOriginLoc = floor((gridFragLoc / vec2(_e81)));
            j = 0;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e177 = j;
                    j = (_e177 + 1);
                }
                loop_init_1 = false;
                int _e87 = j;
                int _e88 = cellCount;
                if ((_e87 < _e88)) {
                } else {
                    break;
                }
                {
                    int _e91 = j;
                    vec2 cell = (gridOriginLoc + CELL_OFFSETS[_e91]);
                    float _e96 = _group_0_binding_0_fs.gridSize;
                    float _e100 = _group_0_binding_0_fs.gridSize;
                    vec2 gridDotLoc = ((cell * _e96) + vec2((_e100 / 2.0)));
                    vec2 renderDotLoc = ((ccTrans * gridDotLoc) + gridCenter);
                    float fragDistanceToDotCenter = distance(fragCoord, renderDotLoc);
                    if ((fragDistanceToDotCenter > maxDotRadius)) {
                        continue;
                    }
                    int _e111 = _group_0_binding_0_fs.trimEdge;
                    if ((_e111 == 1)) {
                        if (!(any(lessThan(renderDotLoc, vec2(maxDotRadius))))) {
                            vec2 _e124 = _group_0_binding_0_fs.elementPx;
                            local_1 = any(greaterThan(renderDotLoc, (_e124 - vec2(maxDotRadius))));
                        } else {
                            local_1 = true;
                        }
                        bool _e130 = local_1;
                        local = _e130;
                    } else {
                        local = false;
                    }
                    bool _e132 = local;
                    if (_e132) {
                        continue;
                    }
                    vec4 _e133 = sampleSrcNearest(renderDotLoc);
                    dotColor = _e133;
                    vec4 _e137 = dotColor;
                    float _e140 = dotColor.w;
                    float _e144 = dotColor.w;
                    float _e149 = dotColor.w;
                    dotColor = vec4(((_e144 > 0.0) ? (_e137.xyz / vec3(_e140)) : vec3(0.0)), _e149);
                    channelAmount = 0.0;
                    if (isRgb) {
                        int _e153 = i;
                        float _e155 = dotColor[_e153];
                        channelAmount = _e155;
                    } else {
                        vec4 _e156 = dotColor;
                        int _e158 = i;
                        float _e159 = cmykChannel(_e156.xyz, _e158);
                        channelAmount = _e159;
                    }
                    float _e160 = channelAmount;
                    float _e162 = dotColor.w;
                    float dotRadius = ((_e160 * _e162) * maxDotRadius);
                    if ((fragDistanceToDotCenter < dotRadius)) {
                        int _e166 = i;
                        float _e168 = amounts[_e166];
                        float _e171 = _group_0_binding_0_fs.smoothing;
                        amounts[_e166] = (_e168 + smoothstep(dotRadius, (dotRadius - (dotRadius * _e171)), fragDistanceToDotCenter));
                    }
                }
            }
        }
    }
    if (isRgb) {
        float _e186 = _group_0_binding_0_fs.rInk.w;
        float _e190 = _group_0_binding_0_fs.gInk.w;
        float _e194 = _group_0_binding_0_fs.bInk.w;
        vec3 rgbDensity = vec3(_e186, _e190, _e194);
        vec4 _e196 = amounts;
        vec3 rgbInks = clamp((clamp(_e196.xyz, vec3(0.0), vec3(1.0)) * rgbDensity), vec3(0.0), vec3(1.0));
        vec4 _e211 = _group_0_binding_0_fs.rInk;
        vec4 _e217 = _group_0_binding_0_fs.gInk;
        vec4 _e224 = _group_0_binding_0_fs.bInk;
        vec3 weighted = (((_e211.xyz * rgbInks.x) + (_e217.xyz * rgbInks.y)) + (_e224.xyz * rgbInks.z));
        float maxComp = max(max(weighted.x, weighted.y), weighted.z);
        vec3 inkColor = ((maxComp > 0.0) ? (weighted / vec3(maxComp)) : vec3(0.0));
        float dotMask = (1.0 - (((1.0 - rgbInks.x) * (1.0 - rgbInks.y)) * (1.0 - rgbInks.z)));
        fg = vec4(inkColor, dotMask);
    } else {
        float _e258 = _group_0_binding_0_fs.cInk.w;
        float _e262 = _group_0_binding_0_fs.mInk.w;
        float _e266 = _group_0_binding_0_fs.yInk.w;
        float _e270 = _group_0_binding_0_fs.kInk.w;
        vec4 cmykDensity = vec4(_e258, _e262, _e266, _e270);
        vec4 _e272 = amounts;
        vec4 inks = clamp((clamp(_e272, vec4(0.0), vec4(1.0)) * cmykDensity), vec4(0.0), vec4(1.0));
        float maxInk = max(max(inks.x, inks.y), max(inks.z, inks.w));
        vec4 normInks = ((maxInk > 0.0) ? (inks / vec4(maxInk)) : vec4(0.0));
        vec3 _e298 = inkMix(normInks);
        float inkCoverage = (1.0 - ((((1.0 - inks.x) * (1.0 - inks.y)) * (1.0 - inks.z)) * (1.0 - inks.w)));
        fg = vec4(_e298, inkCoverage);
    }
    float _e318 = fg.w;
    float _e322 = _group_0_binding_0_fs.background.w;
    float _e324 = fg.w;
    float outA = (_e318 + (_e322 * (1.0 - _e324)));
    vec4 _e329 = fg;
    float _e332 = fg.w;
    vec4 _e336 = _group_0_binding_0_fs.background;
    float _e341 = _group_0_binding_0_fs.background.w;
    float _e344 = fg.w;
    vec3 outRgbPremul = ((_e329.xyz * _e332) + ((_e336.xyz * _e341) * (1.0 - _e344)));
    _fs2p_location0 = vec4(outRgbPremul, outA);
    return;
}

`,
};
