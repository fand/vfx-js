// Generated from pixel-scan.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "8d6d830ea0a31f45";

export const glsl = {
    pixelScan: `#version 300 es

precision highp float;
precision highp int;

uniform float vfxTargetHeight;
vec4 vfxFragCoord() { return vec4(gl_FragCoord.x, vfxTargetHeight - gl_FragCoord.y, gl_FragCoord.zw); }
vec2 vfxFlipUV(vec2 c) { return vec2(c.x, 1.0 - c.y); }
vec4 vfxTextureLod(highp sampler2D s, vec2 c, float lod) { return textureLod(s, vfxFlipUV(c), lod); }

struct Uniforms {
    float t;
    float reverse;
    vec2 resolution;
    float time;
    vec4 srcRectUv;
    float blackout;
    vec2 sweep;
};
layout(std140) uniform Uniforms_block_0Fragment { Uniforms _group_0_binding_0_fs; };

uniform highp sampler2D fromTexture;

uniform highp sampler2D src;

vec4 fragCoord = vec4(0.0);

smooth in vec2 _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;

bool inRange(vec2 p) {
    bool local = false;
    if (all(greaterThanEqual(p, vec2(0.0)))) {
        local = all(lessThanEqual(p, vec2(1.0)));
    } else {
        local = false;
    }
    bool _e12 = local;
    return _e12;
}

vec4 sampleFrom(vec2 p_1) {
    vec4 _e4 = vfxTextureLod(fromTexture, vec2(p_1), 0.0);
    return _e4;
}

vec4 sampleTo(vec2 p_2) {
    vec4 _e5 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e9 = _group_0_binding_0_fs.srcRectUv;
    vec4 _e14 = vfxTextureLod(src, vec2((_e5.xy + (p_2 * _e9.zw))), 0.0);
    return _e14;
}

vec4 readFrom(vec2 p_3) {
    bool _e1 = inRange(p_3);
    if (!(_e1)) {
        return vec4(0.0);
    }
    float _e7 = _group_0_binding_0_fs.reverse;
    if ((_e7 > 0.5)) {
        vec4 _e10 = sampleTo(p_3);
        return _e10;
    }
    vec4 _e11 = sampleFrom(p_3);
    return _e11;
}

vec4 readTo(vec2 p_4) {
    bool _e1 = inRange(p_4);
    if (!(_e1)) {
        return vec4(0.0);
    }
    float _e7 = _group_0_binding_0_fs.reverse;
    if ((_e7 > 0.5)) {
        vec4 _e10 = sampleFrom(p_4);
        return _e10;
    }
    vec4 _e11 = sampleTo(p_4);
    return _e11;
}

vec2 flipY(vec2 p_5) {
    return vec2(p_5.x, (1.0 - p_5.y));
}

vec4 fromYUp(vec2 p_6) {
    vec2 _e1 = flipY(p_6);
    vec4 _e2 = readFrom(_e1);
    return _e2;
}

vec4 toYUp(vec2 p_7) {
    vec2 _e1 = flipY(p_7);
    vec4 _e2 = readTo(_e1);
    return _e2;
}

float hash(vec2 p_8) {
    return fract((sin(dot(p_8, vec2(4859.0, 3985.0))) * 3984.0));
}

vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 0.6666667, 0.33333334, 3.0);
    vec3 p_14 = abs(((fract((c.xxx + K.xyz)) * 6.0) - K.www));
    return (c.z * mix(K.xxx, clamp((p_14 - K.xxx), vec3(0.0), vec3(1.0)), c.y));
}

float sdBox(vec2 p_9, float r) {
    vec2 q = (abs(p_9) - vec2(r));
    return min(length(q), max(q.y, q.x));
}

float aspect() {
    float _e3 = _group_0_binding_0_fs.resolution.y;
    float _e7 = _group_0_binding_0_fs.resolution.x;
    return (_e3 / _e7);
}

float cellPos(vec2 pi, float scale) {
    float _e2 = aspect();
    vec2 size = vec2(1.0, _e2);
    vec2 _e7 = _group_0_binding_0_fs.sweep;
    if (all(equal(_e7, vec2(0.0)))) {
        return (length((pi / vec2(scale))) / length(size));
    }
    vec2 _e23 = _group_0_binding_0_fs.sweep;
    return (0.5 + dot((pi / ((scale * size) * 2.0)), _e23));
}

vec4 cell(vec2 p_10, vec2 pi_1, float scale_1, float t, float edge) {
    vec2 uvc = vec2(0.0);
    vec4 color = vec4(0.0);
    vec2 pc = (pi_1 + vec2(0.5));
    uvc = (pc / vec2(scale_1));
    float _e12 = uvc.y;
    float _e13 = aspect();
    uvc.y = (_e12 / _e13);
    vec2 _e15 = uvc;
    uvc = ((_e15 * 0.5) + vec2(0.5));
    vec2 _e21 = uvc;
    bool _e22 = inRange(_e21);
    if (!(_e22)) {
        return vec4(0.0);
    }
    vec2 _e26 = uvc;
    vec4 _e27 = fromYUp(_e26);
    vec2 _e29 = uvc;
    vec4 _e30 = toYUp(_e29);
    float alpha = smoothstep(0.0, 0.1, max(_e27.w, _e30.w));
    vec3 _e48 = hsv2rgb(vec3(((((pc.x * 13.0) / pc.y) * 17.0) * 0.3), 1.0, 1.0));
    color = vec4(_e48, 1.0);
    float _e52 = cellPos(pi_1, scale_1);
    float _e53 = hash(pi_1);
    float anim = smoothstep(0.12, 0.0, abs(((_e52 + (_e53 * 0.2)) - t)));
    vec4 _e62 = color;
    color = (_e62 * anim);
    vec4 _e64 = color;
    float _e67 = sdBox((p_10 - pc), 0.5);
    color = (_e64 * mix(1.0, clamp((0.3 / abs(_e67)), 0.0, 10.0), (edge * pow(anim, 10.0))));
    vec4 _e80 = color;
    return (_e80 * alpha);
}

vec4 cellsColor(vec2 p_11, float scale_2, float t_1) {
    vec4 cc = vec4(0.0);
    vec2 pi_2 = floor(p_11);
    vec2 d = vec2(0.0, 1.0);
    vec4 _e8 = cell(p_11, pi_2, scale_2, t_1, 0.2);
    cc = (_e8 * 4.0);
    vec4 _e12 = cc;
    vec4 _e16 = cell(p_11, (pi_2 + d.xy), scale_2, t_1, 0.9);
    cc = (_e12 + _e16);
    vec4 _e18 = cc;
    vec4 _e22 = cell(p_11, (pi_2 - d.xy), scale_2, t_1, 0.9);
    cc = (_e18 + _e22);
    vec4 _e24 = cc;
    vec4 _e28 = cell(p_11, (pi_2 + d.yx), scale_2, t_1, 0.9);
    cc = (_e24 + _e28);
    vec4 _e30 = cc;
    vec4 _e34 = cell(p_11, (pi_2 - d.yx), scale_2, t_1, 0.9);
    cc = (_e30 + _e34);
    vec4 _e36 = cc;
    return (_e36 / vec4(8.0));
}

vec4 draw(vec2 uv, vec2 p_12, float t_2, float scale_3) {
    vec2 pi_3 = floor((p_12 * scale_3));
    float _e6 = cellPos(pi_3, scale_3);
    float _e7 = hash(pi_3);
    float h = (_e6 + (_e7 * 0.2));
    float tIn = (t_2 - 0.6);
    float fadeOut = smoothstep(t_2, (t_2 - 0.2), h);
    float fadeIn = smoothstep(tIn, (tIn - 0.2), h);
    vec4 _e19 = fromYUp(uv);
    vec4 _e20 = toYUp(uv);
    float a = max(_e19.w, _e20.w);
    float _e26 = _group_0_binding_0_fs.blackout;
    float gap = (_e26 * (fadeOut - fadeIn));
    vec4 c_2 = (((_e19 * (1.0 - fadeOut)) + (_e20 * fadeIn)) + (vec4(0.0, 0.0, 0.0, a) * gap));
    vec4 _e41 = cellsColor((p_12 * scale_3), scale_3, t_2);
    vec4 _e43 = cellsColor((p_12 * scale_3), scale_3, tIn);
    vec4 glow = (_e41 + _e43);
    return (c_2 + (glow * 1.5));
}

vec4 transitionYUp(vec2 uv_1, float progress) {
    vec2 p_13 = vec2(0.0);
    vec4 c_1 = vec4(0.0);
    float i = 0.0;
    bool _e2 = inRange(uv_1);
    if (!(_e2)) {
        return vec4(0.0);
    }
    p_13 = ((uv_1 * 2.0) - vec2(1.0));
    float _e13 = p_13.y;
    float _e14 = aspect();
    p_13.y = (_e13 * _e14);
    float t_4 = mix(-0.12, 2.12, progress);
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            float _e38 = i;
            i = (_e38 + 1.0);
        }
        loop_init = false;
        float _e24 = i;
        if ((_e24 < 3.0)) {
        } else {
            break;
        }
        {
            vec4 _e27 = c_1;
            vec2 _e28 = p_13;
            float _e29 = i;
            vec4 _e36 = draw(uv_1, _e28, t_4, abs(((cos(_e29) * 7.3) + 10.0)));
            c_1 = (_e27 + _e36);
        }
    }
    vec4 _e41 = c_1;
    c_1 = (_e41 / vec4(3.0));
    vec4 _e45 = c_1;
    float _e48 = c_1.w;
    return vec4(_e45.xyz, min(_e48, 1.0));
}

vec4 transition(vec2 uv_2, float t_3) {
    vec2 _e2 = flipY(uv_2);
    vec4 _e3 = transitionYUp(_e2, t_3);
    return _e3;
}

void main() {
    vec4 position = vfxFragCoord();
    vec2 uvContent = _vs2fs_location1;
    fragCoord = position;
    float _e5 = _group_0_binding_0_fs.t;
    float _e8 = _group_0_binding_0_fs.t;
    float _e13 = _group_0_binding_0_fs.reverse;
    vec4 _e17 = transition(uvContent, ((_e13 > 0.5) ? (1.0 - _e8) : _e5));
    _fs2p_location0 = _e17;
    return;
}

`,
};
