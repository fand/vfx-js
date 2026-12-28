// Generated from halftone.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "f57e39baf4751464";

export const glsl = {
    halftone: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    vec2 resolution;
    vec2 offset;
    float time;
    uint autoCrop;
    float vfxOffsetHeight;
};
const float gridRot[3] = float[3](15.0, 45.0, 75.0);
const vec2 originOffsets[4] = vec2[4](vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(1.0, 0.0), vec2(0.0, -1.0));

layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D src;

layout(location = 0) out vec4 _fs2p_location0;

vec2 fragCoordAt(vec4 position_1) {
    vec2 _e4 = _group_0_binding_0_fs.offset;
    vec2 p = (position_1.xy - _e4);
    float _e9 = _group_0_binding_0_fs.vfxOffsetHeight;
    return vec2(p.x, (_e9 - p.y));
}

vec2 uvAt(vec4 position_2) {
    vec2 _e1 = fragCoordAt(position_2);
    vec2 _e4 = _group_0_binding_0_fs.resolution;
    return (_e1 / _e4);
}

vec4 sampleSrc(vec2 uv) {
    vec4 _e9 = vfxTextureLod(src, vec2(vec2(uv.x, (1.0 - uv.y))), 0.0);
    return _e9;
}

vec4 readTex(vec2 uv_1) {
    bool local = false;
    bool local_1 = false;
    if (!(any(lessThan(uv_1, vec2(0.0))))) {
        local = any(greaterThan(uv_1, vec2(1.0)));
    } else {
        local = true;
    }
    bool outside = local;
    uint _e16 = _group_0_binding_0_fs.autoCrop;
    if ((_e16 != 0u)) {
        local_1 = outside;
    } else {
        local_1 = false;
    }
    bool _e22 = local_1;
    if (_e22) {
        return vec4(0.0);
    }
    vec4 _e25 = sampleSrc(uv_1);
    return _e25;
}

float dotCoverage(vec2 fragCoord, vec2 dotLoc, int channel, float radiusScale) {
    bool local_2 = false;
    bool local_3 = false;
    if (all(greaterThanEqual(dotLoc, vec2(-0.01)))) {
        vec2 _e12 = _group_0_binding_0_fs.resolution;
        local_2 = all(lessThanEqual(dotLoc, (_e12 + vec2(0.01))));
    } else {
        local_2 = false;
    }
    bool inside = local_2;
    uint _e22 = _group_0_binding_0_fs.autoCrop;
    if ((_e22 != 0u)) {
        local_3 = !(inside);
    } else {
        local_3 = false;
    }
    bool _e29 = local_3;
    if (_e29) {
        return 0.0;
    }
    vec2 _e33 = _group_0_binding_0_fs.resolution;
    vec4 _e35 = sampleSrc((dotLoc / _e33));
    float amount = _e35[channel];
    float radius = (amount * radiusScale);
    float dist = distance(fragCoord, dotLoc);
    if ((dist < radius)) {
        return smoothstep(radius, (radius - (radius * 0.15)), dist);
    }
    return 0.0;
}

void main() {
    vec4 position = vfxFragCoord();
    vec3 rgbAmounts = vec3(0.0);
    int i = 0;
    int j = 0;
    vec2 _e1 = fragCoordAt(position);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            int _e94 = i;
            i = (_e94 + 1);
        }
        loop_init = false;
        int _e7 = i;
        if ((_e7 < 3)) {
        } else {
            break;
        }
        {
            int _e11 = i;
            float rotRad = radians(gridRot[_e11]);
            mat2x2 ccTrans = mat2x2(vec2(cos(rotRad), sin(rotRad)), vec2((-1.0 * sin(rotRad)), cos(rotRad)));
            mat2x2 cTrans = mat2x2(vec2(cos(rotRad), (-1.0 * sin(rotRad))), vec2(sin(rotRad), cos(rotRad)));
            vec2 gridFragLoc = (cTrans * _e1);
            vec2 gridOriginLoc = vec2(floor((gridFragLoc.x / 10.0)), floor((gridFragLoc.y / 10.0)));
            vec2 gridDotLoc = (vec2((gridOriginLoc.x * 10.0), (gridOriginLoc.y * 10.0)) + vec2(5.0));
            int _e52 = i;
            float _e54 = rgbAmounts[_e52];
            int _e56 = i;
            float _e58 = dotCoverage(_e1, (ccTrans * gridDotLoc), _e56, 7.0);
            rgbAmounts[_e52] = (_e54 + _e58);
            j = 0;
            bool loop_init_1 = true;
            while(true) {
                if (!loop_init_1) {
                    int _e91 = j;
                    j = (_e91 + 1);
                }
                loop_init_1 = false;
                int _e62 = j;
                if ((_e62 < 4)) {
                } else {
                    break;
                }
                {
                    int _e66 = j;
                    vec2 offset = originOffsets[_e66];
                    vec2 nextDotLoc = (vec2(((gridOriginLoc.x + offset.x) * 10.0), ((gridOriginLoc.y + offset.y) * 10.0)) + vec2(5.0));
                    int _e82 = i;
                    float _e84 = rgbAmounts[_e82];
                    int _e86 = i;
                    float _e88 = dotCoverage(_e1, (ccTrans * nextDotLoc), _e86, 7.5);
                    rgbAmounts[_e82] = (_e84 + _e88);
                }
            }
        }
    }
    vec2 _e96 = uvAt(position);
    vec4 _e97 = readTex(_e96);
    float _e99 = rgbAmounts.x;
    float _e101 = rgbAmounts.y;
    float _e104 = rgbAmounts.z;
    float alpha = step(0.1, (((_e99 + _e101) + _e104) + _e97.w));
    float _e111 = rgbAmounts.x;
    float _e113 = rgbAmounts.y;
    float _e115 = rgbAmounts.z;
    _fs2p_location0 = vec4(_e111, _e113, _e115, alpha);
    return;
}

`,
};
