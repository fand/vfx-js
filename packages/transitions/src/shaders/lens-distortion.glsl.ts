// Generated from lens-distortion.wgsl.ts by packages/vfx-js/scripts/gen-glsl.mjs. Do not edit.
// GLSL ES 3.00 for the WebGL2 backend, made by naga and patched to read top-left.
export const hash = "9fc94a1e7974227b";

export const glsl = {
    lensDistortion: `#version 300 es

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
    float strength;
    float dispersion;
    float zoom;
    float targetHeight;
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

vec2 fragCoordYUp() {
    float _e2 = fragCoord.x;
    float _e5 = _group_0_binding_0_fs.targetHeight;
    float _e8 = fragCoord.y;
    return vec2(_e2, (_e5 - _e8));
}

float ign(vec2 p_8) {
    return fract((52.982918 * fract(dot(p_8, vec2(0.06711056, 0.00583715)))));
}

vec2 mirror(vec2 p_9) {
    return (vec2(1.0) - abs((vec2(1.0) - (p_9 - (2.0 * floor((p_9 / vec2(2.0))))))));
}

vec4 transitionYUp(vec2 uv, float t) {
    vec2 p_10 = vec2(0.0);
    float amount = 0.0;
    vec3 rgb = vec3(0.0);
    vec3 total = vec3(0.0);
    float alpha = 0.0;
    float n = 0.0;
    vec2 q = vec2(0.0);
    vec4 c = vec4(0.0);
    bool _e2 = inRange(uv);
    if (!(_e2)) {
        return vec4(0.0);
    }
    float mixT = smoothstep(0.35, 0.65, t);
    float _e12 = _group_0_binding_0_fs.resolution.x;
    float _e16 = _group_0_binding_0_fs.resolution.y;
    float aspect = (_e12 / _e16);
    p_10 = ((uv * 2.0) - vec2(1.0));
    float _e25 = p_10.x;
    p_10.x = (_e25 * aspect);
    vec2 _e27 = p_10;
    float l = length(_e27);
    amount = sin((t * 3.141593));
    if ((t < 0.5)) {
        float reach = ((t * 2.0) * (length(vec2(aspect, 1.0)) + 0.5));
        amount = (1.0 - smoothstep((reach - 0.5), reach, l));
    }
    vec2 _e48 = fragCoordYUp();
    float _e49 = ign(_e48);
    float _e52 = _group_0_binding_0_fs.zoom;
    float zoomFrom = (1.0 + (_e52 * t));
    float _e58 = _group_0_binding_0_fs.zoom;
    float zoomTo = (1.0 + (_e58 * (1.0 - t)));
    bool loop_init = true;
    while(true) {
        if (!loop_init) {
            float _e167 = n;
            n = (_e167 + 1.0);
        }
        loop_init = false;
        float _e74 = n;
        if ((_e74 < 12.0)) {
        } else {
            break;
        }
        {
            float _e77 = n;
            float k = ((_e77 + _e49) / 12.0);
            float _e81 = amount;
            float _e84 = _group_0_binding_0_fs.strength;
            float _e88 = _group_0_binding_0_fs.dispersion;
            float s = ((_e81 * _e84) * (1.0 + ((_e88 * (k - 0.5)) * 2.0)));
            vec2 _e97 = p_10;
            q = (_e97 * (1.0 - (l * s)));
            float _e104 = q.x;
            q.x = (_e104 / aspect);
            c = vec4(0.0);
            if ((mixT < 1.0)) {
                vec4 _e111 = c;
                vec2 _e112 = q;
                vec2 _e120 = mirror((((_e112 / vec2(zoomFrom)) * 0.5) + vec2(0.5)));
                vec4 _e121 = fromYUp(_e120);
                c = (_e111 + (_e121 * (1.0 - mixT)));
            }
            if ((mixT > 0.0)) {
                vec4 _e128 = c;
                vec2 _e129 = q;
                vec2 _e137 = mirror((((_e129 / vec2(zoomTo)) * 0.5) + vec2(0.5)));
                vec4 _e138 = toYUp(_e137);
                c = (_e128 + (_e138 * mixT));
            }
            vec3 w = max(vec3(0.0), (vec3(1.0) - (abs((vec3(k) - vec3(0.0, 0.5, 1.0))) * 2.0)));
            vec3 _e156 = rgb;
            vec4 _e157 = c;
            rgb = (_e156 + (_e157.xyz * w));
            vec3 _e161 = total;
            total = (_e161 + w);
            float _e163 = alpha;
            float _e165 = c.w;
            alpha = (_e163 + _e165);
        }
    }
    vec3 _e170 = rgb;
    vec3 _e171 = total;
    float _e173 = alpha;
    return vec4((_e170 / _e171), (_e173 / 12.0));
}

vec4 transition(vec2 uv_1, float t_1) {
    vec2 _e2 = flipY(uv_1);
    vec4 _e3 = transitionYUp(_e2, t_1);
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
