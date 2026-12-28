// Generated from matrix.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "dfbfe0a58c9b0be7";

export const glsl = {
    matrix: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec4 srcRectUv;
    vec4 colorStops[8];
    vec4 headColor;
    vec4 background;
    vec2 elementPx;
    vec2 cellPx;
    float cols;
    float rows;
    float glyphCount;
    float glyphAspect;
    float time;
    float seed;
    int colorStopCount;
    float speed;
    float tail;
    float tailFade;
    float birthRate;
    float glyphSpeed;
    float brightness;
    float contrast;
    int invert;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

uniform highp sampler2D atlas;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec3 srgbToLinear(vec3 c) {
    return mix((c / vec3(12.92)), pow(((c + vec3(0.055)) / vec3(1.055)), vec3(2.4)), step(vec3(0.04045), c));
}

vec3 linearToSrgb(vec3 color) {
    vec3 c_2 = clamp(color, vec3(0.0), vec3(1.0));
    return mix((c_2 * 12.92), ((1.055 * pow(c_2, vec3(0.41666666))) - vec3(0.055)), step(vec3(0.0031308), c_2));
}

vec3 linSrgbToOklab(vec3 c_1) {
    float l = (((0.41222146 * c_1.x) + (0.53633255 * c_1.y)) + (0.051445995 * c_1.z));
    float m = (((0.2119035 * c_1.x) + (0.6806995 * c_1.y)) + (0.10739696 * c_1.z));
    float s = (((0.08830246 * c_1.x) + (0.28171885 * c_1.y)) + (0.6299787 * c_1.z));
    vec3 lms_1 = pow(max(vec3(l, m, s), vec3(0.0)), vec3(0.33333334));
    return vec3((((0.21045426 * lms_1.x) + (0.7936178 * lms_1.y)) - (0.004072047 * lms_1.z)), (((1.9779985 * lms_1.x) - (2.4285922 * lms_1.y)) + (0.4505937 * lms_1.z)), (((0.025904037 * lms_1.x) + (0.78277177 * lms_1.y)) - (0.80867577 * lms_1.z)));
}

vec3 oklabToLinSrgb(vec3 lab) {
    vec3 lms = vec3(0.0);
    float l_1 = ((lab.x + (0.39633778 * lab.y)) + (0.21580376 * lab.z));
    float m_1 = ((lab.x - (0.105561346 * lab.y)) - (0.06385417 * lab.z));
    float s_1 = ((lab.x - (0.08948418 * lab.y)) - (1.2914855 * lab.z));
    lms = vec3(l_1, m_1, s_1);
    vec3 _e30 = lms;
    vec3 _e31 = lms;
    vec3 _e33 = lms;
    lms = ((_e30 * _e31) * _e33);
    float _e36 = lms.x;
    float _e40 = lms.y;
    float _e45 = lms.z;
    float _e50 = lms.x;
    float _e54 = lms.y;
    float _e59 = lms.z;
    float _e64 = lms.x;
    float _e68 = lms.y;
    float _e73 = lms.z;
    return vec3((((4.0767417 * _e36) - (3.3077116 * _e40)) + (0.23096994 * _e45)), (((-1.268438 * _e50) + (2.6097574 * _e54)) - (0.34131938 * _e59)), (((-0.0041960864 * _e64) - (0.7034186 * _e68)) + (1.7076147 * _e73)));
}

vec4 oklchMix(vec4 c0_, vec4 c1_, float t) {
    float h0_ = 0.0;
    float h1_ = 0.0;
    float dh = 0.0;
    vec3 _e4 = srgbToLinear(c0_.xyz);
    vec3 _e5 = linSrgbToOklab(_e4);
    vec3 _e7 = srgbToLinear(c1_.xyz);
    vec3 _e8 = linSrgbToOklab(_e7);
    float chroma0_ = length(_e5.yz);
    float chroma1_ = length(_e8.yz);
    h0_ = atan(_e5.z, _e5.y);
    h1_ = atan(_e8.z, _e8.y);
    if ((chroma0_ < 0.0001)) {
        float _e23 = h1_;
        h0_ = _e23;
    }
    if ((chroma1_ < 0.0001)) {
        float _e26 = h0_;
        h1_ = _e26;
    }
    float _e27 = h1_;
    float _e28 = h0_;
    dh = (_e27 - _e28);
    float _e31 = dh;
    float _e32 = dh;
    dh = (_e31 - (6.2831855 * floor(((_e32 / 6.2831855) + 0.5))));
    float lightness = mix(_e5.x, _e8.x, t);
    float chroma = mix(chroma0_, chroma1_, t);
    float _e45 = h0_;
    float _e46 = dh;
    float h = (_e45 + (_e46 * t));
    vec3 _e54 = oklabToLinSrgb(vec3(lightness, (chroma * cos(h)), (chroma * sin(h))));
    vec3 _e55 = linearToSrgb(_e54);
    return vec4(_e55, mix(c0_.w, c1_.w, t));
}

vec4 sampleGradient(float t_1) {
    int _e3 = _group_0_binding_0_fs.colorStopCount;
    if ((_e3 <= 1)) {
        vec4 _e9 = _group_0_binding_0_fs.colorStops[0];
        return _e9;
    }
    int _e15 = _group_0_binding_0_fs.colorStopCount;
    float f = (clamp(t_1, 0.0, 1.0) * float((_e15 - 1)));
    int _e24 = _group_0_binding_0_fs.colorStopCount;
    int i_1 = min(int(floor(f)), (_e24 - 2));
    vec4 _e31 = _group_0_binding_0_fs.colorStops[i_1];
    vec4 _e37 = _group_0_binding_0_fs.colorStops[(i_1 + 1)];
    vec4 _e40 = oklchMix(_e31, _e37, (f - float(i_1)));
    return _e40;
}

vec4 readSrc(vec2 contentUv) {
    vec2 p_1 = clamp(contentUv, vec2(0.0), vec2(1.0));
    vec4 _e10 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e19 = vfxTextureLod(src, vec2((_e10.xy + (p_1 * _e14.zw))), 0.0);
    return _e19;
}

float modulo(float x_1, float y_1) {
    return (x_1 - (y_1 * floor((x_1 / y_1))));
}

float hash11_(float x_2) {
    float p = 0.0;
    p = fract((x_2 * 0.1031));
    float _e5 = p;
    float _e6 = p;
    p = (_e5 * (_e6 + 33.33));
    float _e10 = p;
    float _e11 = p;
    float _e12 = p;
    p = (_e10 * (_e11 + _e12));
    float _e15 = p;
    return fract(_e15);
}

float hash13_(vec3 v) {
    vec3 p3_ = vec3(0.0);
    p3_ = fract((v * 0.1031));
    vec3 _e5 = p3_;
    vec3 _e6 = p3_;
    vec3 _e7 = p3_;
    p3_ = (_e5 + vec3(dot(_e6, (_e7.zyx + vec3(31.32)))));
    float _e16 = p3_.x;
    float _e18 = p3_.y;
    float _e21 = p3_.z;
    return fract(((_e16 + _e18) * _e21));
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    bool local = false;
    float bestD = -1.0;
    int i = 0;
    bool local_1 = false;
    bool local_2 = false;
    float trail = 0.0;
    float headMix = 0.0;
    float gradT = 0.0;
    float cover = 0.0;
    bool local_3 = false;
    vec4 acc = vec4(0.0);
    int y = 0;
    int x = 0;
    float lum = 0.0;
    if (!(any(lessThan(uvContent, vec2(0.0))))) {
        local = any(greaterThan(uvContent, vec2(1.0)));
    } else {
        local = true;
    }
    bool _e13 = local;
    if (_e13) {
        _fs2p_location0 = vec4(0.0);
        return;
    }
    vec2 _e18 = _group_0_binding_0_fs.elementPx;
    vec2 fragPx = (uvContent * _e18);
    vec2 _e22 = _group_0_binding_0_fs.elementPx;
    vec2 gridOrigin = (_e22 * 0.5);
    vec2 _e31 = _group_0_binding_0_fs.cellPx;
    vec2 cellIdx = floor((((fragPx - gridOrigin) + vec2(0.01)) / _e31));
    vec2 _e36 = _group_0_binding_0_fs.cellPx;
    vec2 cellOrigin = (gridOrigin + (cellIdx * _e36));
    float colId = cellIdx.x;
    float _e45 = _group_0_binding_0_fs.cellPx.y;
    float topRow = floor((-(gridOrigin.y) / _e45));
    float rowId = (cellIdx.y - topRow);
    float _e52 = _group_0_binding_0_fs.speed;
    float _e59 = _group_0_binding_0_fs.seed;
    float _e61 = hash11_((((colId * 1.37) + 3.1) + _e59));
    float colSpeed = max(0.0001, (_e52 * mix(0.5, 1.5, _e61)));
    float _e74 = _group_0_binding_0_fs.seed;
    float _e78 = hash11_((((colId * 0.71) + 7.3) + (_e74 * 7.77)));
    float _e81 = _group_0_binding_0_fs.birthRate;
    float spawnInterval = (1.0 / max(_e81, 0.0001));
    float _e90 = _group_0_binding_0_fs.time;
    float headSlot = (((_e90 - (rowId / colSpeed)) / spawnInterval) - _e78);
    float kStart = (floor(headSlot) + 1.0);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e155 = i;
            i = (_e155 + 1);
        }
        loop_init = false;
        int _e100 = i;
        if ((_e100 < 5)) {
        } else {
            break;
        }
        {
            int _e103 = i;
            float kk = (kStart - float(_e103));
            float _e113 = _group_0_binding_0_fs.seed;
            float _e117 = hash11_((((kk * 3.7) + (colId * 1.9)) + (_e113 * 11.13)));
            float jit = ((_e117 - 0.5) * 0.6);
            float tb = (((kk + _e78) + jit) * spawnInterval);
            float _e127 = _group_0_binding_0_fs.time;
            float elapsed = (_e127 - tb);
            if ((elapsed < 0.0)) {
                continue;
            }
            float d = ((elapsed * colSpeed) - rowId);
            if (!((d < 0.0))) {
                float _e140 = _group_0_binding_0_fs.tail;
                local_1 = (d > _e140);
            } else {
                local_1 = true;
            }
            bool _e143 = local_1;
            if (_e143) {
                continue;
            }
            float _e144 = bestD;
            if (!((_e144 < 0.0))) {
                float _e150 = bestD;
                local_2 = (d < _e150);
            } else {
                local_2 = true;
            }
            bool _e153 = local_2;
            if (_e153) {
                bestD = d;
            }
        }
    }
    float _e163 = bestD;
    if ((_e163 >= 0.0)) {
        float _e166 = bestD;
        float _e169 = _group_0_binding_0_fs.tail;
        float fade = pow((1.0 - (_e166 / _e169)), 1.5);
        float _e177 = _group_0_binding_0_fs.tailFade;
        trail = mix(1.0, fade, _e177);
        float _e180 = bestD;
        headMix = clamp((1.0 - (_e180 * 0.6)), 0.0, 1.0);
        float _e188 = bestD;
        float _e191 = _group_0_binding_0_fs.tail;
        gradT = clamp((_e188 / _e191), 0.0, 1.0);
    }
    float _e198 = _group_0_binding_0_fs.time;
    float _e201 = _group_0_binding_0_fs.glyphSpeed;
    float _e205 = _group_0_binding_0_fs.seed;
    float _e209 = hash11_((colId + (_e205 * 3.3)));
    float gstep = floor(((_e198 * _e201) + (_e209 * 17.0)));
    float _e216 = _group_0_binding_0_fs.seed;
    float _e221 = hash13_(vec3((colId + (_e216 * 13.0)), rowId, gstep));
    float _e224 = _group_0_binding_0_fs.glyphCount;
    float _e229 = _group_0_binding_0_fs.glyphCount;
    float idx = clamp(floor((_e221 * _e224)), 0.0, (_e229 - 1.0));
    float _e236 = _group_0_binding_0_fs.cols;
    float _e237 = modulo(idx, _e236);
    float _e240 = _group_0_binding_0_fs.cols;
    float atlasRow = floor((idx / _e240));
    vec2 _e246 = _group_0_binding_0_fs.cellPx;
    vec2 local_4 = max(((fragPx - cellOrigin) / _e246), vec2(0.0));
    float _e254 = _group_0_binding_0_fs.cellPx.x;
    float _e258 = _group_0_binding_0_fs.cellPx.y;
    float cellAspect = (_e254 / _e258);
    float _e264 = _group_0_binding_0_fs.glyphAspect;
    float _e268 = _group_0_binding_0_fs.glyphAspect;
    vec2 frac = min(vec2(1.0), vec2((_e264 / cellAspect), (cellAspect / _e268)));
    vec2 gloc = (((local_4 - vec2(0.5)) / frac) + vec2(0.5));
    if (all(greaterThanEqual(gloc, vec2(0.0)))) {
        local_3 = all(lessThanEqual(gloc, vec2(1.0)));
    } else {
        local_3 = false;
    }
    bool _e292 = local_3;
    if (_e292) {
        float _e297 = _group_0_binding_0_fs.cols;
        float _e300 = _group_0_binding_0_fs.rows;
        vec2 atlasUv = ((vec2(_e237, atlasRow) + gloc) / vec2(_e297, _e300));
        vec4 _e306 = vfxTextureLod(atlas, vec2(atlasUv), 0.0);
        cover = _e306.w;
    }
    bool loop_init_1 = true;
    while(true) {
        if (!loop_init_1) {
            int _e348 = y;
            y = (_e348 + 1);
        }
        loop_init_1 = false;
        int _e313 = y;
        if ((_e313 < 2)) {
        } else {
            break;
        }
        {
            x = 0;
            bool loop_init_2 = true;
            while(true) {
                if (!loop_init_2) {
                    int _e345 = x;
                    x = (_e345 + 1);
                }
                loop_init_2 = false;
                int _e318 = x;
                if ((_e318 < 2)) {
                } else {
                    break;
                }
                {
                    int _e321 = x;
                    int _e323 = y;
                    vec2 o = ((vec2(float(_e321), float(_e323)) + vec2(0.5)) / vec2(2.0));
                    vec4 _e332 = acc;
                    vec2 _e335 = _group_0_binding_0_fs.cellPx;
                    vec2 _e340 = _group_0_binding_0_fs.elementPx;
                    vec4 _e342 = readSrc(((cellOrigin + (o * _e335)) / _e340));
                    acc = (_e332 + _e342);
                }
            }
        }
    }
    vec4 _e350 = acc;
    acc = (_e350 / vec4(4.0));
    vec4 _e356 = acc;
    float _e359 = acc.w;
    float _e363 = acc.w;
    vec3 accRgb = ((_e363 > 0.0) ? (_e356.xyz / vec3(_e359)) : vec3(0.0));
    lum = dot(accRgb, vec3(0.299, 0.587, 0.114));
    float _e373 = lum;
    float _e378 = _group_0_binding_0_fs.contrast;
    lum = clamp((((_e373 - 0.5) * _e378) + 0.5), 0.0, 1.0);
    int _e387 = _group_0_binding_0_fs.invert;
    if ((_e387 == 1)) {
        float _e390 = lum;
        lum = (1.0 - _e390);
    }
    float _e393 = gradT;
    vec4 _e394 = sampleGradient(_e393);
    vec4 _e398 = _group_0_binding_0_fs.headColor;
    float _e400 = headMix;
    vec3 hue = mix(_e394.xyz, _e398.xyz, _e400);
    float _e406 = _group_0_binding_0_fs.headColor.w;
    float _e407 = headMix;
    float colA = mix(_e394.w, _e406, _e407);
    float _e409 = cover;
    float _e410 = trail;
    float _e412 = lum;
    float _e415 = acc.w;
    float _e420 = _group_0_binding_0_fs.brightness;
    float fgA = clamp((((((_e409 * _e410) * _e412) * _e415) * colA) * _e420), 0.0, 1.0);
    float _e428 = _group_0_binding_0_fs.background.w;
    float outA = (fgA + (_e428 * (1.0 - fgA)));
    vec4 _e436 = _group_0_binding_0_fs.background;
    float _e441 = _group_0_binding_0_fs.background.w;
    vec3 premul = ((hue * fgA) + ((_e436.xyz * _e441) * (1.0 - fgA)));
    _fs2p_location0 = vec4(premul, outA);
    return;
}

`,
};
