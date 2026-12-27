// Generated from ascii.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "3905912482f0ec2c";

export const glsl = {
    ascii: `#version 300 es

precision highp float;
precision highp int;

vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec4 srcRectUv;
    vec4 color;
    vec4 background;
    vec2 elementPx;
    vec2 cellPx;
    vec2 atlasCellPx;
    float cols;
    float rows;
    float charCount;
    float glyphAspect;
    float dither;
    int colorFromSource;
    int invert;
    int tileColor;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

uniform highp sampler2D atlas;

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

vec4 readSrc(vec2 contentUv) {
    vec2 p = clamp(contentUv, vec2(0.0), vec2(1.0));
    vec4 _e10 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e19 = vfxTextureLod(src, vec2((_e10.xy + (p * _e14.zw))), 0.0);
    return _e19;
}

float modulo(float x_1, float y_1) {
    return (x_1 - (y_1 * floor((x_1 / y_1))));
}

float bayer4x4_(vec2 cell) {
    float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    float _e3 = modulo(cell.x, 4.0);
    int x_2 = int(_e3);
    float _e7 = modulo(cell.y, 4.0);
    int y_2 = int(_e7);
    float _e31 = m[((y_2 * 4) + x_2)];
    return ((_e31 + 0.5) / 16.0);
}

void main() {
    vec2 uvContent = _vs2fs_location1;
    bool local = false;
    vec4 acc = vec4(0.0);
    int y = 0;
    int x = 0;
    float lum = 0.0;
    float li = 0.0;
    vec4 tile = vec4(0.0);
    bool local_1 = false;
    vec3 fg = vec3(0.0);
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
    vec2 rel = (fragPx - gridOrigin);
    vec2 _e28 = _group_0_binding_0_fs.cellPx;
    vec2 cellIdx = floor((rel / _e28));
    vec2 _e33 = _group_0_binding_0_fs.cellPx;
    vec2 cellOriginPx = (gridOrigin + (cellIdx * _e33));
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e76 = y;
            y = (_e76 + 1);
        }
        loop_init = false;
        int _e41 = y;
        if ((_e41 < 3)) {
        } else {
            break;
        }
        {
            x = 0;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e73 = x;
                    x = (_e73 + 1);
                }
                loop_init_1 = false;
                int _e46 = x;
                if ((_e46 < 3)) {
                } else {
                    break;
                }
                {
                    int _e49 = x;
                    int _e51 = y;
                    vec2 o = ((vec2(float(_e49), float(_e51)) + vec2(0.5)) / vec2(3.0));
                    vec2 _e62 = _group_0_binding_0_fs.cellPx;
                    vec2 samplePx = (cellOriginPx + (o * _e62));
                    vec4 _e65 = acc;
                    vec2 _e68 = _group_0_binding_0_fs.elementPx;
                    vec4 _e70 = readSrc((samplePx / _e68));
                    acc = (_e65 + _e70);
                }
            }
        }
    }
    vec4 _e78 = acc;
    acc = (_e78 / vec4(9.0));
    vec4 _e82 = acc;
    lum = dot(_e82.xyz, vec3(0.299, 0.587, 0.114));
    int _e92 = _group_0_binding_0_fs.invert;
    if ((_e92 == 1)) {
        float _e95 = lum;
        lum = (1.0 - _e95);
    }
    float _e98 = lum;
    float _e101 = _group_0_binding_0_fs.charCount;
    li = (_e98 * _e101);
    float _e106 = _group_0_binding_0_fs.dither;
    if ((_e106 > 0.0)) {
        vec2 cellUp = vec2(cellIdx.x, (-1.0 - cellIdx.y));
        float _e114 = li;
        float _e115 = bayer4x4_(cellUp);
        float _e120 = _group_0_binding_0_fs.dither;
        li = (_e114 + ((_e115 - 0.5) * _e120));
    }
    float _e123 = li;
    float _e127 = _group_0_binding_0_fs.charCount;
    float idx = clamp(floor(_e123), 0.0, (_e127 - 1.0));
    float _e134 = _group_0_binding_0_fs.cols;
    float _e135 = modulo(idx, _e134);
    float _e138 = _group_0_binding_0_fs.cols;
    float row = floor((idx / _e138));
    vec2 _e143 = _group_0_binding_0_fs.cellPx;
    vec2 local_2 = fract((rel / _e143));
    float _e149 = _group_0_binding_0_fs.cellPx.x;
    float _e153 = _group_0_binding_0_fs.cellPx.y;
    float cellAspect = (_e149 / _e153);
    float _e159 = _group_0_binding_0_fs.glyphAspect;
    float _e163 = _group_0_binding_0_fs.glyphAspect;
    vec2 frac = min(vec2(1.0), vec2((_e159 / cellAspect), (cellAspect / _e163)));
    vec2 gloc = (((local_2 - vec2(0.5)) / frac) + vec2(0.5));
    if (all(greaterThanEqual(gloc, vec2(0.0)))) {
        local_1 = all(lessThanEqual(gloc, vec2(1.0)));
    } else {
        local_1 = false;
    }
    bool _e188 = local_1;
    if (_e188) {
        vec2 _e193 = _group_0_binding_0_fs.atlasCellPx;
        int _e199 = _group_0_binding_0_fs.tileColor;
        vec2 inset = ((_e199 == 1) ? (vec2(0.5) / _e193) : vec2(0.0));
        vec2 g2_ = mix(inset, (vec2(1.0) - inset), gloc);
        float _e211 = _group_0_binding_0_fs.cols;
        float _e214 = _group_0_binding_0_fs.rows;
        vec2 atlasUv = ((vec2(_e135, row) + g2_) / vec2(_e211, _e214));
        vec4 _e220 = vfxTextureLod(atlas, vec2(atlasUv), 0.0);
        tile = _e220;
    }
    vec4 _e223 = acc;
    float _e226 = acc.w;
    float _e230 = acc.w;
    vec3 srcRgb = ((_e230 > 0.0) ? (_e223.xyz / vec3(_e226)) : vec3(0.0));
    int _e237 = _group_0_binding_0_fs.tileColor;
    if ((_e237 == 1)) {
        vec4 _e240 = tile;
        fg = _e240.xyz;
    } else {
        vec4 _e244 = _group_0_binding_0_fs.color;
        int _e248 = _group_0_binding_0_fs.colorFromSource;
        fg = ((_e248 == 1) ? srcRgb : _e244.xyz);
    }
    float _e253 = tile.w;
    float _e257 = _group_0_binding_0_fs.color.w;
    float _e260 = acc.w;
    float fgA = ((_e253 * _e257) * _e260);
    float _e265 = _group_0_binding_0_fs.background.w;
    float outA = (fgA + (_e265 * (1.0 - fgA)));
    vec3 _e270 = fg;
    vec4 _e274 = _group_0_binding_0_fs.background;
    float _e279 = _group_0_binding_0_fs.background.w;
    vec3 premul = ((_e270 * fgA) + ((_e274.xyz * _e279) * (1.0 - fgA)));
    _fs2p_location0 = vec4(premul, outA);
    return;
}

`,
};
