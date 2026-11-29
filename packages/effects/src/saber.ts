// Finds the outline once and caches it: distance and normal to the nearest contour point.
// Independent distortion animates the cached contour and its four glow layers.
// For the reveal, a traced copy of the outline gives each contour point its position along its loop, and the core pass cuts the lines by it.
import type {
    Effect,
    EffectContext,
    EffectDims,
    EffectGeometry,
    EffectRenderTarget,
} from "@vfx-js/core";
import { type Contour, traceContours } from "./_contour.js";
import { parseHexColor } from "./_figma-common.js";
import { padOutputRect } from "./_pad.js";
import { coreBlurSigma } from "./_saber-blur.js";
import { saberColorRamp } from "./_saber-color.js";
import { GLSL_LINE_COVERAGE } from "./_saber-coverage.js";
import { GLSL_SABER_FIELD } from "./_saber-field.js";
import { saberFlickerGain } from "./_saber-flicker.js";
import {
    DEFAULT_DISTORTION,
    GLSL_SABER_LAYERS,
    type SaberDistortionParams,
    type SaberGlowLayer,
    type SaberGlowLayers,
    SaberGlowPasses,
} from "./_saber-glow.js";
import { SaberPrograms } from "./_saber-programs.js";
import { SaberWarpComposer } from "./_saber-warp.js";
import { SABER_PRESETS, type SaberPresetName } from "./saber-presets.js";

export type { SaberDistortionParams, SaberGlowLayer } from "./_saber-glow.js";

// Edge value of the source, zero outside the valid src rect.
const GLSL_MASK = `
uniform sampler2D src;
uniform int edgeMode;
uniform float edgeThreshold;
uniform vec2 maskFilterStep;

float alphaAt(vec2 p) {
    vec2 inside = step(vec2(0.0), p) * step(p, vec2(1.0));
    return texture(src, clamp(p, 0.0, 1.0)).a * inside.x * inside.y;
}

float filteredAlpha(vec2 p) {
    if (maskFilterStep.x + maskFilterStep.y == 0.0) return alphaAt(p);
    // Area prefilter only when the source is minified. Four bilinear samples
    // cover a 2x2 or 4x4 source footprint without an extra render pass.
    vec2 d = maskFilterStep * 0.25;
    return (alphaAt(p + d) + alphaAt(p - d)
        + alphaAt(p + vec2(d.x, -d.y)) + alphaAt(p + vec2(-d.x, d.y))) * 0.25;
}

float lumaAt(vec2 p) {
    vec2 inside = step(vec2(0.0), p) * step(p, vec2(1.0));
    vec3 c = texture(src, clamp(p, 0.0, 1.0)).rgb;
    return dot(c, vec3(0.299, 0.587, 0.114)) * inside.x * inside.y;
}

float maskAt(vec2 p) {
    if (edgeMode == 1) {
        // Blur photos a little, so texture noise does not make tiny contours.
        vec2 t = 1.5 / vec2(textureSize(src, 0));
        float m = lumaAt(p) * 0.2;
        m += (lumaAt(p + vec2(t.x, t.y)) + lumaAt(p + vec2(-t.x, t.y))
            + lumaAt(p + vec2(t.x, -t.y)) + lumaAt(p - t)) * 0.1;
        m += (lumaAt(p + vec2(2.0 * t.x, 0.0)) + lumaAt(p - vec2(2.0 * t.x, 0.0))
            + lumaAt(p + vec2(0.0, 2.0 * t.y)) + lumaAt(p - vec2(0.0, 2.0 * t.y))) * 0.1;
        return m - max(edgeThreshold, 1e-6);
    }
    // Threshold zero includes nonzero coverage, not the transparent padding.
    return filteredAlpha(p) - max(edgeThreshold, 1e-6);
}
`;

// Marks texels next to a threshold crossing.
// Stores the px offset from the texel centre to the contour point.
// With the reveal on, it also stores the arc position from the nearest traced point.
const FRAG_SEED = `#version 300 es
precision highp float;
in vec2 uvSrc;
out vec4 outColor;
uniform sampler2D payload;
uniform int payloadOn;
uniform int compactField;
${GLSL_MASK}

// Arc position and 1 + loop length of the nearest traced point within 4 texels.
// The wide search also catches points traced a few frames ago on a moving source.
// Without one, the length part is 1, which reads as a miss.
vec2 nearestPayload() {
    vec2 best = vec2(0.0, 1.0);
    if (payloadOn == 0) {
        return best;
    }
    ivec2 p = ivec2(gl_FragCoord.xy);
    ivec2 size = textureSize(payload, 0);
    int bestDist = 100;
    for (int y = -4; y <= 4; y++) {
        for (int x = -4; x <= 4; x++) {
            ivec2 q = p + ivec2(x, y);
            if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, size))) {
                continue;
            }
            vec4 s = texelFetch(payload, q, 0);
            int dist = x * x + y * y;
            if (s.a > 0.0 && dist < bestDist) {
                bestDist = dist;
                best = vec2(s.r, 1.0 + s.g);
            }
        }
    }
    return best;
}

// Signed offset to the crossing towards each neighbour; 2 when there is none.
float crossing(float m, float a, float b) {
    float toA = (m >= 0.0) != (a >= 0.0) ? -m / (m - a) : 2.0;
    float toB = (m >= 0.0) != (b >= 0.0) ? m / (m - b) : 2.0;
    return abs(toA) < abs(toB) ? toA : toB;
}

void main() {
    vec2 dx = dFdx(uvSrc);
    vec2 dy = dFdy(uvSrc);
    float m = maskAt(uvSrc);
    vec4 neighbors = vec4(maskAt(uvSrc - dx), maskAt(uvSrc + dx),
        maskAt(uvSrc - dy), maskAt(uvSrc + dy));
    float ox = crossing(m, neighbors.x, neighbors.y);
    float oy = crossing(m, neighbors.z, neighbors.w);
    bool hasX = abs(ox) <= 1.0;
    bool hasY = abs(oy) <= 1.0;
    if (!hasX && !hasY) {
        outColor = compactField == 1 ? vec4(1e20) : vec4(0.0);
        return;
    }
    // Nearest point on the straight line through both axis crossings.
    vec2 o = vec2(ox, oy);
    o = sign(o + 1e-9) * max(abs(o), vec2(1e-4));
    vec2 inv = vec2(hasX ? 1.0 / o.x : 0.0, hasY ? 1.0 / o.y : 0.0);
    vec2 offset = inv / dot(inv, inv);
    if (hasX != hasY) {
        // One crossing alone sits on a pixel axis, not at the closest point.
        // Project it along the local mask normal to reduce oblique-edge scallops.
        vec2 grad = vec2(neighbors.y - neighbors.x, neighbors.w - neighbors.z);
        float grad2 = dot(grad, grad);
        // A one-pixel stroke can have two opposing crossings and no gradient.
        if (grad2 > 1e-8) offset = grad * dot(offset, grad) / grad2;
    }
    outColor = vec4(offset, nearestPayload());
}
`;

// Keep the full-buffer UV mapping while rasterizing only the retained field window.
const VERT_FIELD_WINDOW = `#version 300 es
precision highp float;
in vec3 position;
out vec2 uvSrc;
uniform vec4 contentRectUv;
uniform vec4 srcRectUv;
uniform vec4 fieldWindow;
uniform vec2 fieldBufferSize;
void main() {
    vec2 bufferUV = position.xy * 0.5 + 0.5;
    vec2 uvContent = (bufferUV - contentRectUv.xy) / contentRectUv.zw;
    uvSrc = srcRectUv.xy + uvContent * srcRectUv.zw;
    gl_Position = vec4((bufferUV * fieldBufferSize - fieldWindow.xy) / fieldWindow.zw * 2.0 - 1.0, 0.0, 1.0);
}
`;

// One jump flood step: keep the nearest contour point among 9 neighbours.
const FRAG_JFA = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D seed;
uniform int stepSize;
uniform int compactField;
uniform vec4 floodRect;

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    ivec2 size = textureSize(seed, 0);
    vec4 best = compactField == 1 ? vec4(1e20) : vec4(0.0);
    float bestLen = 1e20;
    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            ivec2 delta = ivec2(x, y) * stepSize;
            ivec2 q = p + delta;
            if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, size))) {
                continue;
            }
            if (q.x < int(floodRect.x) || q.y < int(floodRect.y)
                || q.x >= int(floodRect.z) || q.y >= int(floodRect.w)) continue;
            vec4 s = texelFetch(seed, q, 0);
            if (compactField == 1 ? s.r >= 1e19 : s.a == 0.0) {
                continue;
            }
            vec2 candidate = s.rg + vec2(delta);
            float len = dot(candidate, candidate);
            if (len < bestLen) {
                bestLen = len;
                best = vec4(candidate, s.ba);
            }
        }
    }
    outColor = best;
}
`;

// Signed distance in px (negative inside), outward normal, valid flag.
const FRAG_RESOLVE = `#version 300 es
precision highp float;
in vec2 uvSrc;
out vec4 outColor;
uniform sampler2D seed;
uniform int compactField;
${GLSL_MASK}

void main() {
    vec2 dx = dFdx(uvSrc);
    vec2 dy = dFdy(uvSrc);
    vec4 s = texelFetch(seed, ivec2(gl_FragCoord.xy), 0);
    if (compactField == 1 ? s.r >= 1e19 : s.a == 0.0) {
        outColor = vec4(0.0);
        return;
    }
    float side = maskAt(uvSrc) >= 0.0 ? -1.0 : 1.0;
    float d = length(s.rg);
    vec2 n;
    if (d > 1e-3) {
        n = -side * s.rg / d;
    } else {
        // On the contour: use the mask gradient instead.
        vec2 grad = vec2(
            maskAt(uvSrc + dx) - maskAt(uvSrc - dx),
            maskAt(uvSrc + dy) - maskAt(uvSrc - dy)
        );
        float len = length(grad);
        n = len > 0.0 ? -grad / len : vec2(0.0);
    }
    outColor = compactField == 1
        ? vec4(side * d, dot(n, n) > 0.0 ? atan(n.y, n.x) + 4.0 : 8.0, 0.0, 1.0)
        : vec4(side * d, n, 1.0);
}
`;

// Arc position and loop length of the nearest contour point, for the reveal.
const FRAG_ARC = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D seed;

void main() {
    vec4 s = texelFetch(seed, ivec2(gl_FragCoord.xy), 0);
    outColor = vec4(s.b, max(s.a - 1.0, 0.0), 0.0, 1.0);
}
`;

// Traced contour points, splatted as single texels into the payload target.
const VERT_SPLAT = `#version 300 es
precision highp float;
in vec4 position;
uniform vec4 outputRect;
out vec2 arc;

void main() {
    arc = position.zw;
    gl_Position = vec4((position.xy - outputRect.xy) / outputRect.zw * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = 1.0;
}
`;

const FRAG_SPLAT = `#version 300 es
precision highp float;
in vec2 arc;
out vec4 outColor;

void main() {
    outColor = vec4(arc, 0.0, 1.0);
}
`;

// Edge mask for the contour tracer, from the same edge value as the seed pass.
const FRAG_TRACE_MASK = `#version 300 es
precision highp float;
uniform vec2 maskSize;
out vec4 outColor;
${GLSL_MASK}

void main() {
    outColor = vec4(maskAt(gl_FragCoord.xy / maskSize) >= 0.0 ? 1.0 : 0.0, 0.0, 0.0, 1.0);
}
`;

// Integrate a steady contour from its distance field, with optional arc reveal.
const FRAG_CORE = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D field;
uniform sampler2D arcTex;
uniform float thickness;
uniform float pixelRatio;
uniform int reveal;
uniform float revealStart;
uniform float revealEnd;
uniform float segments;
uniform float fade;
${GLSL_LINE_COVERAGE}
${GLSL_SABER_FIELD}

const float CUT_SOFTNESS = 3.0;
const float HEAD_LENGTH = 12.0;
const float HEAD_GAIN = 1.5;
const float MIN_SEGMENT = 160.0;

void main() {
    // Decide once per derivative quad, retaining all lanes needed for coverage.
    vec4 quad = fetchSaberField(field, ivec2(gl_FragCoord.xy) & ~1);
    if (saberFieldValidity(quad) < 0.5 || abs(quad.r) > thickness + 4.0) {
        outColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
    vec4 f = decodeSaberField(fetchSaberField(field, ivec2(gl_FragCoord.xy)));
    float d = f.r;
    vec2 n = f.gb;
    vec2 q = gl_FragCoord.xy - d * n;

    // Reveal: which part of each loop shows, a long fading tail behind start, and a bright head at end.
    float shown = 1.0;
    float head = 0.0;
    if (reveal == 1) {
        vec2 arc = texelFetch(arcTex, ivec2(q), 0).rg;
        // Split each loop into segments that reveal together; short loops get fewer.
        float count = clamp(floor(arc.y / (MIN_SEGMENT * pixelRatio)), 1.0, segments);
        float along = fract(arc.x * count);
        float segmentLength = arc.y / count;
        float soft = CUT_SOFTNESS * pixelRatio;
        float fromStart = (along - revealStart) * segmentLength;
        float toEnd = (revealEnd - along) * segmentLength;
        // The tail grows with start, so nothing dims while start is still 0.
        float tail = max(soft, min(fade, revealStart * segmentLength));
        shown = smoothstep(0.0, tail, fromStart);
        shown *= revealEnd >= 1.0 ? 1.0 : smoothstep(0.0, soft, toEnd);
        // A loop the tracer missed has no length; hide it rather than show it whole.
        shown *= step(0.5, arc.y);
        // A bright head at the growing end, which fades out as the loop closes.
        float headLength = HEAD_LENGTH * pixelRatio;
        head = exp(-max(toEnd, 0.0) / headLength);
        head *= clamp((1.0 - revealEnd) * segmentLength / headLength, 0.0, 1.0);
    }

    // The tail thins out without changing the distance field's energy.
    float width = thickness * mix(0.5, 1.0, shown);
    vec2 grad = vec2(dFdx(d), dFdy(d));
    float screenGrad = length(grad);
    vec2 lineNormal = screenGrad > 1e-3 ? grad / screenGrad : n;
    // Quantized masks can have no usable normal; preserve a pixel footprint.
    if (dot(lineNormal, lineNormal) < 0.25) lineNormal = vec2(1.0, 0.0);
    // An undisplaced core is already a distance field. Dividing by its finite
    // difference gradient would thin oblique edges and modulate their energy.
    float light = lineCoverage(abs(d), width, lineNormal);
    light *= shown * (1.0 + HEAD_GAIN * head);
    outColor = vec4(vec3(light), 1.0);
}
`;

// Light = crisp core + blurred glow, burnt to white where it is bright.
// Output is premultiplied; the light adds on top of the source.
const FRAG_COMPOSITE = `#version 300 es
precision highp float;
in vec2 uv;
in vec2 uvSrc;
out vec4 outColor;
uniform sampler2D src;
uniform sampler2D core;
uniform sampler2D glowTex;
#ifdef SCALAR_GLOW
uniform sampler2D glowBase;
#endif
#ifdef WARPED_HALO
uniform sampler2D haloTex;
#endif
uniform vec3 colorRamp[33];
uniform float coreGain;
uniform float glowGain;
#ifdef CORE_OVERLAY
uniform sampler2D originalCore;
#endif
uniform int source;
uniform float edgeFade;
uniform float outputGamma;
uniform float outputBrightness;
uniform float glowOutputBrightness;
uniform float outputSaturation;
#ifdef LAYERED_GLOW
${GLSL_SABER_LAYERS}
#endif

float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

vec3 tintLight(float energy) {
    float light = clamp(energy, 0.0, 1.0);
    float coordinate = sqrt(light) * 32.0;
    int i = min(int(coordinate), 31);
    vec3 tinted = mix(colorRamp[i], colorRamp[i + 1], coordinate - float(i));
    return tinted;
}

vec3 gradeLight(vec3 energy) {
    float gray = (energy.r + energy.g + energy.b) / 3.0;
    vec3 graded = max(mix(vec3(gray), energy, outputSaturation), 0.0);
    return clamp(pow(graded, vec3(outputGamma)), 0.0, 1.0);
}

void main() {
    vec4 lights = vec4(0.0);
    if (glowGain > 0.0) {
#ifdef LAYERED_GLOW
        lights = sampleLayeredGlow();
#else
        lights = texture(glowTex, uv);
#ifdef SCALAR_GLOW
        // Only the active group is warped. Reconstruct the stationary bypass
        // and Halo from their cached base, preserving the former 16F store.
        vec2 stationary = unpackHalf2x16(packHalf2x16(texture(glowBase, uv).ga));
        lights = vec4(lights.r, stationary.x, 0.0, stationary.y);
#endif
#endif
#ifdef WARPED_HALO
        lights.a = texture(haloTex, uv).r;
#endif
        // Fade the glow out towards the buffer edge.
        vec2 edgeDist = min(uv, 1.0 - uv) * vec2(textureSize(core, 0));
        if (edgeFade > 0.0) {
            lights *= smoothstep(0.0, edgeFade, min(edgeDist.x, edgeDist.y));
        }
    }

    float coreLight = texture(core, uv).r * coreGain;
    lights = max(lights, 0.0) * glowGain;
    // AE combines scalar light before colorization, Saturation and Gamma.
    // Halo retains its measured extra Brightness factor inside core coverage.
    float haloLight = clamp(lights.a * outputBrightness, 0.0, 1.0);
    float haloContribution = haloLight * (1.0 - clamp(coreLight, 0.0, 1.0));
    float coreAndHalo = clamp((coreLight + haloContribution) * outputBrightness, 0.0, 1.0);
    vec3 glowLight = clamp(lights.rgb * glowOutputBrightness, 0.0, 1.0);
    float light = 1.0 - (1.0 - coreAndHalo)
        * (1.0 - glowLight.r) * (1.0 - glowLight.g) * (1.0 - glowLight.b);
#ifdef CORE_OVERLAY
    // Blend on Top participates in scalar Screen, before the shared grade.
    float overlay = clamp(texture(originalCore, uv).r * coreGain * outputBrightness, 0.0, 1.0);
    light = 1.0 - (1.0 - light) * (1.0 - overlay);
#endif
    vec3 rgb = gradeLight(tintLight(light));
    // TPDF dither, faded out where there is no light.
    vec2 p = gl_FragCoord.xy;
    vec3 noise = vec3(ign(p), ign(p + 17.0), ign(p + 41.0))
        + vec3(ign(p + 113.0), ign(p + 131.0), ign(p + 149.0)) - 1.0;
    float lightAlpha = max(max(rgb.r, rgb.g), rgb.b);
    rgb = max(rgb + noise / 255.0 * clamp(lightAlpha * 64.0, 0.0, 1.0), 0.0);

    vec4 base = vec4(0.0);
    if (source == 1) {
        vec2 inside = step(vec2(0.0), uvSrc) * step(uvSrc, vec2(1.0));
        base = texture(src, clamp(uvSrc, 0.0, 1.0)) * inside.x * inside.y;
    }
    float a = clamp(max(base.a, lightAlpha), 0.0, 1.0);
    outColor = vec4(base.rgb + rgb, a);
}
`;

// Optional samplers/branches disappear entirely when their feature is off.
const COMPOSITE_SHADERS = Array.from({ length: 16 }, (_, flags) =>
    FRAG_COMPOSITE.replace(
        "#version 300 es",
        "#version 300 es" +
            ["LAYERED_GLOW", "CORE_OVERLAY", "WARPED_HALO", "SCALAR_GLOW"]
                .map((name, bit) =>
                    flags & (1 << bit) ? `\n#define ${name}` : "",
                )
                .join(""),
    ),
);

export type SaberParams = {
    /** Light tint, CSS hex. */
    color: string;
    /** Output exponent, 0.1..10. 1 is neutral; below 1 lifts midtones, above 1 darkens them. */
    gamma: number;
    /** Output light multiplier before gamma, 0..5. 1 is neutral; 0 hides the light. */
    brightness: number;
    /** Output saturation about the RGB mean, 0..2. 0 is grayscale; 1 is neutral. */
    saturation: number;
    /** Core softness in CSS px (two box filters before deformation). 0 bypasses; leaves Glow unchanged. */
    coreSoftness: number;
    /** Screen original Core light before color grading when Glow and Core Distortion are active. */
    coreBlendOnTop: boolean;
    /** Layer 4 input intensity multiplier in percent, 0..1000. 100 = unchanged; 0 disables. */
    haloIntensity: number;
    /** Layer 4 radius multiplier in percent, 0..1000. 100 = unchanged; 0 disables. */
    haloSize: number;
    /** Brightness modulation depth, 0..1. 0 disables; affects core, halo and glow, not source. */
    flickerIntensity: number;
    /** Brightness-noise keyframes per second, independent of distortion clocks. 0 freezes. */
    flickerSpeed: number;
    /** Integer seed for brightness flicker, independent of distortion seeds. */
    flickerSeed: number;
    /** Width of the undistorted contour in CSS px. */
    thickness: number;
    /** Input glow gain, before per-layer Pre Gamma and nonlinear amplification. */
    glow: number;
    /** Four independent size/intensity pairs. Each size is in CSS px. */
    glowLayers: [
        SaberGlowLayer,
        SaberGlowLayer,
        SaberGlowLayer,
        SaberGlowLayer,
    ];
    /** Approximate AE layer balance, 0..5. 1 preserves layer gains; 0 suppresses layer 1. Not a contrast exponent. */
    glowBias: number;
    /** Glow layer radius multiplier. 1 = neutral, 0 = no glow. */
    glowSizeMultiplier: number;
    /** Shape each weighted, blurred layer before amplification/distortion: pow(light, gamma), 0.1..5; 1 = neutral. */
    glowPreGamma: number;
    /** Warp the visible core independently of the Glow source. */
    coreDistortion: Omit<SaberDistortionParams, "composite">;
    /** Warp/modulate glow separately, leaving visible core lines unchanged. */
    glowDistortion: SaberDistortionParams;
    /**
     * What the outline is taken from.
     * `"alpha"` for logos, text and cut-out images; `"luminance"` for photos and video.
     */
    edge: "alpha" | "luminance";
    /** Cutoff on the edge value, 0..1. */
    edgeThreshold: number;
    /** Draw the element under the light. */
    source: boolean;
    /** Rebuild the outline every frame, for video and canvas. */
    dynamic: boolean;
    /**
     * Where the lines start along each outline loop, 0..1.
     * Animate it from 0 to 1 to wipe the outline out.
     */
    start: number;
    /**
     * Where the lines end along each outline loop, 0..1.
     * Animate it from 0 to 1 to draw the outline on.
     */
    end: number;
    /**
     * Number of pieces each outline loop is split into for `start` and `end`, so several heads grow at once.
     * Short loops use fewer. 1 draws each loop from a single point.
     */
    segments: number;
    /**
     * Length of the fading tail behind `start`, in CSS px, so a wipe-out trails off gently.
     * 0 cuts crisply.
     */
    fade: number;
    /**
     * Room for the lines and glow around the element, in CSS px.
     * `"fullscreen"` fills the canvas.
     */
    pad: number | "fullscreen";
};

/** Constructor/setParams options; distortion groups accept partial updates. */
export type SaberOptions = Omit<
    Partial<SaberParams>,
    "coreDistortion" | "glowDistortion"
> & {
    /** Apply a named appearance first, then explicit overrides. Input/reveal/pad are retained. */
    preset?: SaberPresetName;
    coreDistortion?: Partial<SaberParams["coreDistortion"]>;
    glowDistortion?: Partial<SaberDistortionParams>;
};

// Distance-field support in CSS px. Preserve flood paths for core distortion.
const FIELD_REACH = 96;

// Light gain of the core line and the glow.
const CORE_GAIN = 1;
const GLOW_GAIN = 1;

const DEFAULT_PARAMS: SaberParams = {
    color: "#3399ff",
    gamma: 1,
    brightness: 1,
    saturation: 1,
    coreSoftness: 0,
    coreBlendOnTop: false,
    haloIntensity: 100,
    haloSize: 100,
    flickerIntensity: 0,
    flickerSpeed: 12,
    flickerSeed: 0,
    thickness: 2,
    glow: 1,
    glowLayers: [
        { size: 3, intensity: 3 },
        { size: 12, intensity: 6 },
        { size: 36, intensity: 9 },
        { size: 96, intensity: 12 },
    ],
    glowBias: 1,
    glowSizeMultiplier: 1,
    glowPreGamma: 1,
    coreDistortion: { ...DEFAULT_DISTORTION },
    glowDistortion: { ...DEFAULT_DISTORTION, composite: "distort", seed: 71 },
    edge: "alpha",
    edgeThreshold: 0.5,
    source: true,
    dynamic: false,
    start: 0,
    end: 1,
    segments: 3,
    fade: 100,
    pad: 80,
};

/**
 * Electric lines along the outline of an element, with a glow.
 * Defaults to the Electric preset. Independent core/glow distortion animates
 * the contour and its four glow layers.
 *
 * ```ts
 * vfx.add(img, { effect: new SaberEffect({ color: "#ff7a1a" }) });
 * ```
 *
 * The outline comes from the element's alpha, or its luminance with `edge: "luminance"`.
 * It is computed once and cached.
 * It is computed again when the element's size, `edge` or `edgeThreshold` changes.
 * After `vfx.update()` changes the content but not the size, call {@link SaberEffect.invalidate}.
 * For video, set `dynamic: true` to follow the outline every frame.
 *
 * Animate `end` from 0 to 1 to draw the outline on along each loop, and `start` from 0 to 1 to wipe it out.
 * With `segments`, each loop grows from several points at once, and `fade` makes the wiped-out end trail off gently.
 * The reveal traces the outline on the CPU once, so the lines show a few frames after it is first used.
 *
 * The lines and glow draw outside the element, within `pad` CSS px.
 * Over a white element the lines inside its edge are hard to see; use `source: false` to draw the light only.
 * All params are read every frame, so you can change `params` live.
 * Shaders are prepared asynchronously where parallel compilation is supported.
 * Initial setup waits for preparation; a new shader configuration keeps drawing
 * the last ready one until it is ready. Browsers without parallel compilation use the synchronous fallback.
 *
 * `coreDistortion` and `glowDistortion` have independent wind/noise clocks.
 * Set both `windSpeed` and `noiseSpeed`
 * to 0 to freeze a distortion. Amount 0 skips noise.
 * Four independently sized glow layers are unaffected by
 * `pad` except for clipping at the buffer boundary. Allow roughly three times
 * the largest effective radius, plus distortion reach, when choosing `pad`.
 * These controls approximate Saber concepts, not its proprietary renderer or units.
 */
export class SaberEffect implements Effect {
    params: SaberParams;

    #programs = new SaberPrograms();
    #field: EffectRenderTarget | null = null;
    #fieldWindow: readonly number[] = [0, 0, 0, 0];
    #compactSupported = false;
    #compactField = false;
    #floodScratch: EffectRenderTarget | null = null;
    #core: EffectRenderTarget | null = null;
    #region: EffectGeometry | undefined;
    #regionKey: readonly number[] = [];
    #glowPasses = new SaberGlowPasses();
    #warpComposer = new SaberWarpComposer();
    #rampColor = "";
    #colorRamp: Float32Array = new Float32Array(99);
    #dirty = true;
    #builtW = 0;
    #builtH = 0;
    #builtEdge: SaberParams["edge"] | null = null;
    #builtThreshold = Number.NaN;
    #builtLayout: readonly (number | string)[] = [];
    #builtGeometry: readonly number[] = [];
    #fieldVersion = 0;
    #coreVersion = 0;
    #coreKey: CacheKey = [];
    #visibleCore: EffectRenderTarget | null = null;
    #visibleCoreKey: CacheKey = [];
    #coreSoftener = new SaberGlowPasses();

    #softCore: EffectRenderTarget | null = null;
    #softCoreKey: CacheKey = [];
    #glowBase: EffectRenderTarget | null = null;
    #glowLayers: SaberGlowLayers | undefined;
    #preparedGlowLayers: SaberGlowLayers | undefined;
    #preparedGlowKey: CacheKey = [];
    #haloPasses = new SaberGlowPasses();
    #haloResult: EffectRenderTarget | null = null;
    #haloResultKey: CacheKey = [];
    #glowBaseVersion = 0;
    #glowBaseKey: CacheKey = [];
    #glowResult: EffectRenderTarget | null = null;
    #glowResultKey: CacheKey = [];

    // Reveal: traced contours give each contour point its arc position.
    #traceMask: EffectRenderTarget | null = null;
    #payload: EffectRenderTarget | null = null;
    #arc: EffectRenderTarget | null = null;
    #splat: EffectGeometry | null = null;
    #landed: TracedSource | null = null;
    #sourceVersion = 0;
    #traceInFlight = false;
    #traceSerial = 0;
    #traceStale = true;
    #payloadReady = false;
    #fieldHasPayload = false;
    #disposed = false;
    #readyKey = "";
    #readyParams: SaberParams | null = null;
    #warnedError: Error | null = null;

    constructor(initial: SaberOptions = {}) {
        this.params = {
            ...DEFAULT_PARAMS,
            coreDistortion: { ...DEFAULT_PARAMS.coreDistortion },
            glowDistortion: { ...DEFAULT_PARAMS.glowDistortion },
            glowLayers: DEFAULT_PARAMS.glowLayers.map((layer) => ({
                ...layer,
            })) as SaberParams["glowLayers"],
        };
        validateOptions(initial);
        this.setParams(SABER_PRESETS.electric);
        this.setParams(initial);
    }

    setParams(partial: SaberOptions): void {
        validateOptions(partial);
        const { preset, coreDistortion, glowDistortion, glowLayers, ...rest } =
            partial;
        if (preset !== undefined) {
            if (!Object.hasOwn(SABER_PRESETS, preset)) {
                throw new RangeError(`Unknown Saber preset: ${preset}`);
            }
            this.setParams(SABER_PRESETS[preset]);
        }
        Object.assign(this.params, rest);
        Object.assign(this.params.coreDistortion, coreDistortion);
        Object.assign(this.params.glowDistortion, glowDistortion);
        if (glowLayers) {
            // Preserve live UI bindings while copying caller-owned values.
            glowLayers.forEach((layer, i) => {
                Object.assign(this.params.glowLayers[i], layer);
            });
        }
    }

    /** Compute the outline again on the next frame, after the element's content changed. */
    invalidate(): void {
        this.#dirty = true;
    }

    init(ctx: EffectContext): Promise<void> {
        this.#programs.clear();
        this.#initTargets(ctx);
        this.#preparePrograms(ctx);
        // init is awaited by VFX.add; the page stays responsive while compiling.
        const ready = this.#programs.ready();
        // Restored targets and programs need preparation again.
        ctx.onContextRestored(() => {
            this.#programs.clear();
            // Every program recompiles, so the last ready set is not ready either.
            this.#readyKey = "";
            this.#readyParams = null;
            this.#warpComposer.invalidate();
            this.#compactSupported = !!(
                ctx.gl.getExtension("OES_texture_float_linear") &&
                ctx.gl.getExtension("EXT_float_blend")
            );
            this.#dirty = true;
        });
        return ready;
    }

    #initTargets(ctx: EffectContext): void {
        this.#disposed = false;
        this.#compactSupported = !!(
            ctx.gl.getExtension("OES_texture_float_linear") &&
            ctx.gl.getExtension("EXT_float_blend")
        );
        this.#compactField =
            this.#compactSupported &&
            this.params.start <= 0 &&
            this.params.end >= 1;
        this.#field = ctx.createRenderTarget(
            this.#compactField ? { format: "rg32f" } : { float: true },
        );
        this.#core = ctx.createRenderTarget({ format: "r16f" });
        this.#fieldWindow = [0, 0, this.#core.width, this.#core.height];
        this.#dirty = true;
    }

    #preparePrograms(ctx: EffectContext): void {
        // Live controls can select different shaders without setParams().
        // Shaders depend on modes and on whether values are positive, zero or negative.
        // Key only on that, so tweens, scrolling and reveals do not plan again.
        // A missed variant still renders; it just compiles when first drawn.
        const { start, end, color, ...rest } = this.params;
        const key = JSON.stringify([
            shaderShape(rest),
            start > 0 || end < 1,
            this.#fuseWarps(ctx.dims),
            this.#regionKey.length > 0,
            ctx.vfxProps.glslVersion,
        ]);
        const rect = this.outputRect(ctx.dims);
        this.#programs.prepare(ctx, key, [rect[2], rect[3]], (planning) => {
            const probe = new SaberEffect(this.params);
            try {
                probe.#initTargets(planning);
                probe.#render(planning);
                if (this.params.start > 0 || this.params.end < 1) {
                    planning.draw({ frag: FRAG_SPLAT, vert: VERT_SPLAT });
                    planning.draw({ frag: FRAG_ARC });
                }
            } finally {
                probe.dispose();
            }
        });
    }

    render(ctx: EffectContext): void {
        if (this.#disposed || !this.#core) {
            return;
        }
        this.#preparePrograms(ctx);
        const programs = this.#programs;
        if (programs.isReady && !programs.error) {
            // A failed link also reports isReady; its error lands a microtask later.
            // Save the set as ready only once that is known.
            if (!programs.isSettled) {
                try {
                    this.#render(ctx);
                } catch (e) {
                    // Next frame logs the error and draws the last ready set.
                    if (!this.#readyParams) {
                        throw e;
                    }
                }
                return;
            }
            if (programs.key !== this.#readyKey) {
                this.#readyKey = programs.key;
                this.#readyParams = structuredClone(this.params);
            }
            this.#render(ctx);
            return;
        }
        if (programs.error && programs.error !== this.#warnedError) {
            this.#warnedError = programs.error;
            console.error(programs.error);
        }
        // Keep drawing the last ready configuration while new shaders compile.
        // With none yet (or after context restore), skip the frame.
        const readyParams = this.#readyParams;
        if (!readyParams) {
            return;
        }
        const params = this.params;
        // Follow the current reveal and pad, so it does not jump back or miss outputRect().
        const reveal = (p: SaberParams) => p.start > 0 || p.end < 1;
        this.params = {
            ...readyParams,
            pad: params.pad,
            ...(reveal(params) === reveal(readyParams)
                ? { start: params.start, end: params.end }
                : {}),
        };
        try {
            this.#render(ctx);
        } finally {
            this.params = params;
        }
    }

    #fuseWarps(dims: EffectDims): boolean {
        // Fractional raster grids need the old intermediate's interpolation.
        // Keep that path rather than evaluate a warp four times per final pixel.
        return (
            Number.isInteger(dims.pixelRatio) &&
            this.outputRect(dims).every(Number.isInteger) &&
            dims.srcRect.every(Number.isInteger)
        );
    }

    #render(ctx: EffectContext): void {
        let field = this.#field;
        const core = this.#core;
        if (!field || !core) {
            return;
        }
        const { edge, edgeThreshold, dynamic, start, end } = this.params;
        // Reveals propagate arc position/length alongside the seed vector.
        // Preserve that four-channel path and its memory reuse while revealing.
        const compact = this.#compactSupported && start <= 0 && end >= 1;
        const formatChanged = compact !== this.#compactField;
        if (formatChanged) {
            // The window block below makes the new field.
            this.#compactField = compact;
        }
        if (!dynamic && this.#floodScratch) {
            this.#floodScratch.dispose();
            this.#floodScratch = null;
        }
        const regionChanged = this.#updateRegion(ctx, core);
        const region =
            compact && this.#regionKey.length ? this.#regionKey : null;
        const window = region
            ? [
                  region[0],
                  region[1],
                  region[2] - region[0],
                  region[3] - region[1],
              ]
            : [0, 0, core.width, core.height];
        const windowChanged = !sameKey(window, this.#fieldWindow);
        if (windowChanged || formatChanged) {
            field.dispose();
            this.#floodScratch?.dispose();
            this.#floodScratch = null;
            this.#fieldWindow = window;
            field = ctx.createRenderTarget({
                ...(compact ? { format: "rg32f" as const } : { float: true }),
                ...(region ? { size: [window[2], window[3]] as const } : {}),
            });
            this.#field = field;
        }
        // Equal-sized buffers can still have different mappings (notably a
        // moving element with fullscreen padding, or a DPR/layout change).
        const geometry = [
            ...ctx.dims.element,
            ctx.dims.pixelRatio,
            ...ctx.dims.srcRect,
        ];
        const layout = [
            this.params.pad,
            ...(this.params.pad === "fullscreen" ? ctx.dims.canvasRect : []),
        ];
        const geometryChanged =
            this.#dirty ||
            edge !== this.#builtEdge ||
            edgeThreshold !== this.#builtThreshold ||
            geometry.some((value, i) => value !== this.#builtGeometry[i]);
        const sourceChanged =
            formatChanged ||
            windowChanged ||
            geometryChanged ||
            regionChanged ||
            field.width !== this.#builtW ||
            field.height !== this.#builtH ||
            layout.length !== this.#builtLayout.length ||
            layout.some((value, i) => value !== this.#builtLayout[i]);
        if (geometryChanged) {
            // The traced contours no longer match the element.
            this.#sourceVersion++;
            this.#payloadReady = false;
            this.#landed = null;
            this.#traceStale = true;
        } else if (dynamic) {
            this.#traceStale = true;
        }

        const reveal = start > 0 || end < 1;
        let usePayload = false;
        if (reveal) {
            this.#updatePayload(ctx);
            usePayload = this.#payloadReady;
        } else if (this.#payload) {
            // Free the reveal targets; the next reveal makes them again.
            this.#payload.dispose();
            this.#arc?.dispose();
            this.#payload = null;
            this.#arc = null;
        }
        if (
            sourceChanged ||
            dynamic ||
            (usePayload && !this.#fieldHasPayload)
        ) {
            this.#buildField(ctx, usePayload);
            field = this.#field as EffectRenderTarget;
            this.#builtLayout = layout;
            this.#builtGeometry = geometry;
        }
        const { pixelRatio } = ctx.dims;
        const { thickness } = this.params;
        const coreKey: CacheKey = [
            this.#fieldVersion,
            thickness,
            reveal,
            usePayload,
            start,
            end,
            this.params.segments,
            this.params.fade,
        ];
        if (!sameKey(coreKey, this.#coreKey)) {
            ctx.draw({
                frag: FRAG_CORE,
                uniforms: {
                    field,
                    compactField: this.#compactField ? 1 : 0,
                    fieldOrigin: this.#fieldWindow.slice(0, 2),
                    fieldBufferSize: [core.width, core.height],
                    thickness: thickness * pixelRatio,
                    pixelRatio,
                    arcTex: usePayload && this.#arc ? this.#arc : field,
                    reveal: reveal ? 1 : 0,
                    // Until the traced contours land, show nothing rather than the whole outline.
                    revealStart: usePayload ? start : 1,
                    revealEnd: usePayload ? end : 0,
                    segments: Math.max(1, Math.round(this.params.segments)),
                    fade: Math.max(this.params.fade, 0) * pixelRatio,
                },
                target: core,
                geometry: this.#region,
            });
            this.#coreKey = coreKey;
            this.#coreVersion++;
        }
        // Native Softness filters the original core before deformation. Cache
        // that source; the animated warp must not redistribute its blur energy.
        const softness = Math.max(0, this.params.coreSoftness);
        const soften = softness > 0;
        let originalCore = core;
        if (soften) {
            const softnessSigma = coreBlurSigma(softness);
            const key = [this.#coreVersion, softness];
            if (!this.#softCore || !sameKey(key, this.#softCoreKey)) {
                this.#softCore = this.#coreSoftener.layers(
                    ctx,
                    core,
                    [
                        { size: softnessSigma, intensity: 1 / softnessSigma },
                        { size: 0, intensity: 0 },
                        { size: 0, intensity: 0 },
                        { size: 0, intensity: 0 },
                    ],
                    1,
                    softness,
                );
                this.#softCoreKey = key;
            }
            originalCore = this.#softCore;
        }
        const fuseWarps = this.#fuseWarps(ctx.dims);
        const visibleCoreKey = [
            fuseWarps,
            this.#coreVersion,
            soften ? softness : 0,
            ...distortionKey(this.params.coreDistortion, ctx.time),
        ];
        if (
            !this.#visibleCore ||
            !sameKey(visibleCoreKey, this.#visibleCoreKey)
        ) {
            this.#visibleCore = this.#glowPasses.distort(
                ctx,
                originalCore,
                this.params.coreDistortion,
                "core",
                false,
                {
                    field,
                    compact: this.#compactField,
                    origin: this.#fieldWindow.slice(0, 2),
                    bufferSize: [core.width, core.height],
                    lineWidth: !reveal && !soften ? thickness : 0,
                    reach: thickness + (soften ? softness + 2 : 0),
                },
                [1, 1, 1],
                [originalCore.width, originalCore.height],
                false,
                undefined,
                fuseWarps,
            );
            this.#visibleCoreKey = visibleCoreKey;
        }
        const displayedCore = this.#visibleCore;
        const { color, glow, source } = this.params;
        const haloIntensity =
            outputParam(this.params.haloIntensity, 0, 1000, 100) / 100;
        const haloSize = outputParam(this.params.haloSize, 0, 1000, 100) / 100;
        const effectiveLayers = this.params.glowLayers.map((layer, i) => ({
            size: layer.size * (i === 3 ? haloSize : 1),
            intensity: layer.intensity * (i === 3 ? haloIntensity : 1),
        }));
        const glowEnabled =
            glow > 0 &&
            this.params.glowSizeMultiplier > 0 &&
            effectiveLayers.some(
                (layer) => layer.size > 0 && layer.intensity > 0,
            );
        let glowTex = core;
        let glowLayers: SaberGlowLayers | undefined;
        let haloTex: EffectRenderTarget | undefined;
        if (glowEnabled) {
            // Halo is blurred/amplified from the original core, then follows
            // Core Distortion. Blurring a deformed contour creates false pools.
            const warpHalo =
                this.params.coreDistortion.amount > 0 &&
                effectiveLayers[3].intensity > 0 &&
                effectiveLayers[3].size > 0;
            const preparedGlowKey: CacheKey = [
                this.#coreVersion,
                this.params.glowSizeMultiplier,
                this.params.pad,
                this.params.glowDistortion.amount > 0,
                ...effectiveLayers.flatMap((layer) => [
                    layer.size,
                    layer.intensity > 0,
                ]),
            ];
            const glowBaseKey = [
                ...preparedGlowKey,
                warpHalo,
                this.params.glowDistortion.amount > 0
                    ? outputParam(this.params.brightness, 0, 5)
                    : -1,
                this.params.glowPreGamma,
                this.params.glowBias,
                glow,
                ...effectiveLayers.map((layer) => layer.intensity),
            ];
            if (!this.#glowBase || !sameKey(glowBaseKey, this.#glowBaseKey)) {
                if (
                    !this.#preparedGlowLayers ||
                    !sameKey(preparedGlowKey, this.#preparedGlowKey)
                ) {
                    this.#preparedGlowLayers = this.#glowPasses.prepareLayers(
                        ctx,
                        core,
                        effectiveLayers.map((layer) => ({
                            ...layer,
                            intensity: layer.intensity > 0 ? 1 : 0,
                        })),
                        this.params.glowSizeMultiplier,
                        true,
                    );
                    this.#preparedGlowKey = preparedGlowKey;
                }
                const bias = outputParam(this.params.glowBias, 0, 5);
                const layers = {
                    ...this.#preparedGlowLayers,
                    preGamma: outputParam(this.params.glowPreGamma, 0.1, 5),
                    // AE line probes saturate Glow source mass at Core Size ~3.4
                    // (6.8 px full width). Preserve that measured mass limit;
                    // the wide contour footprint remains an approximation.
                    inputGain:
                        outputParam(glow, 0, 1000) *
                        Math.min(1, 6.8 / Math.max(thickness, 1e-6)),
                    response: 1,
                    weights: effectiveLayers.map((layer) =>
                        layer.size > 0 ? Math.max(0, layer.intensity) : 0,
                    ),
                    // Small-signal slopes measured with isolated AE layers.
                    // This approximates balance, not AE's nonlinear HDR transfer.
                    layerBias: [
                        bias,
                        (1 + 2 * bias) / 3,
                        (3 + 2 * bias) / 5,
                        (4 + bias) / 5,
                    ],
                };
                const distortGlow = this.params.glowDistortion.amount > 0;
                if (distortGlow || warpHalo) {
                    glowTex = this.#glowPasses.combineLayers(
                        ctx,
                        layers,
                        distortGlow
                            ? outputParam(this.params.brightness, 0, 5)
                            : -1,
                        1 / Math.max(1, ctx.dims.pixelRatio),
                    );
                } else {
                    // Reconstruct the layers directly in the final composite when
                    // no distortion needs an intermediate, full-size glow image.
                    glowLayers = layers;
                }
                this.#glowBase = glowTex;
                this.#glowLayers = glowLayers;
                this.#glowBaseKey = glowBaseKey;
                this.#glowBaseVersion++;
            }
            glowLayers = this.#glowLayers;
            const glowResultKey = [
                this.#glowBaseVersion,
                fuseWarps,
                this.params.glowDistortion.windDirection,
                this.params.glowDistortion.windSpeed < 0,
                ...distortionKey(this.params.glowDistortion, ctx.time),
            ];
            if (
                !this.#glowResult ||
                !sameKey(glowResultKey, this.#glowResultKey)
            ) {
                this.#glowResult = this.#glowPasses.distort(
                    ctx,
                    this.#glowBase,
                    this.params.glowDistortion,
                    "glow",
                    true,
                    undefined,
                    [1, 0, 0], // Packed active/bypass groups, Halo stays in A.
                    [core.width, core.height],
                    true,
                    undefined,
                    fuseWarps,
                );
                this.#glowResultKey = glowResultKey;
            }
            if (warpHalo) {
                const haloKey = [
                    this.#glowBaseVersion,
                    fuseWarps,
                    ...distortionKey(this.params.coreDistortion, ctx.time),
                ];
                if (
                    !this.#haloResult ||
                    !sameKey(haloKey, this.#haloResultKey)
                ) {
                    this.#haloResult = this.#haloPasses.distort(
                        ctx,
                        this.#glowBase,
                        this.params.coreDistortion,
                        "halo",
                        false,
                        undefined,
                        [1, 1, 1],
                        [core.width, core.height],
                        false,
                        this.#glowPasses,
                        fuseWarps,
                    );
                    this.#haloResultKey = haloKey;
                }
                haloTex = this.#haloResult;
            }
            glowTex = this.#glowResult;
        }
        if (color !== this.#rampColor) {
            this.#colorRamp = saberColorRamp(parseHexColor(color));
            this.#rampColor = color;
        }
        const flickerGain = saberFlickerGain(
            ctx.time,
            this.params.flickerIntensity,
            this.params.flickerSpeed,
            this.params.flickerSeed,
        );
        const deferredGlow =
            glowEnabled && !glowLayers ? this.#glowPasses.deferred : null;
        const deferredHalo = haloTex ? this.#haloPasses.deferred : null;
        const scalarGlowBase =
            glowEnabled &&
            !glowLayers &&
            (deferredGlow || glowTex !== this.#glowBase)
                ? this.#glowBase
                : null;
        const fused = this.#warpComposer.compose(
            ctx,
            COMPOSITE_SHADERS[
                (glowLayers ? 1 : 0) |
                    (this.params.coreBlendOnTop &&
                    glowEnabled &&
                    this.params.coreDistortion.amount > 0
                        ? 2
                        : 0) |
                    (haloTex ? 4 : 0) |
                    (scalarGlowBase ? 8 : 0)
            ],
            deferredGlow,
            deferredHalo,
            this.#glowPasses.deferredCore,
        );
        ctx.draw({
            frag: fused.fragment,
            uniforms: {
                ...fused.uniforms,
                ...glowLayers,
                src: ctx.src,
                core: displayedCore,
                originalCore,
                glowTex,
                ...(scalarGlowBase ? { glowBase: scalarGlowBase } : {}),
                ...(haloTex ? { haloTex } : {}),
                colorRamp: this.#colorRamp,
                coreGain: CORE_GAIN * flickerGain,
                glowGain: glowEnabled ? GLOW_GAIN * flickerGain : 0,
                source: source ? 1 : 0,
                outputGamma: outputParam(this.params.gamma, 0.1, 10),
                outputBrightness: outputParam(this.params.brightness, 0, 5),
                glowOutputBrightness:
                    this.params.glowDistortion.amount > 0
                        ? 1
                        : outputParam(this.params.brightness, 0, 5),
                outputSaturation: outputParam(this.params.saturation, 0, 2),
                edgeFade: this.params.pad === "fullscreen" ? 0 : 2 * pixelRatio,
            },
            target: ctx.target,
        });
    }

    outputRect(dims: EffectDims): readonly [number, number, number, number] {
        return padOutputRect(this.params.pad, dims);
    }

    dispose(): void {
        this.#programs.clear();
        this.#warpComposer.dispose();
        this.#glowPasses.dispose();
        this.#haloPasses.dispose();
        this.#haloResult = null;
        this.#haloResultKey = [];
        this.#coreSoftener.dispose();
        this.#softCore = null;
        this.#softCoreKey = [];
        this.#disposed = true;
        this.#traceMask?.dispose();
        this.#traceMask = null;
        this.#payload?.dispose();
        this.#payload = null;
        this.#arc?.dispose();
        this.#arc = null;
        this.#splat = null;
        this.#landed = null;
        this.#traceInFlight = false;
        this.#traceSerial++;
        this.#traceStale = true;
        this.#payloadReady = false;
        this.#fieldHasPayload = false;
        this.#floodScratch?.dispose();
        this.#floodScratch = null;
        this.#field?.dispose();
        this.#field = null;
        this.#fieldWindow = [0, 0, 0, 0];
        this.#core?.dispose();
        this.#core = null;
        this.#region = undefined;
        this.#regionKey = [];
        this.#dirty = true;
        this.#builtW = 0;
        this.#builtH = 0;
        this.#builtEdge = null;
        this.#builtThreshold = Number.NaN;
        this.#builtLayout = [];
        this.#builtGeometry = [];
        this.#fieldVersion = 0;
        this.#coreVersion = 0;
        this.#coreKey = [];
        this.#visibleCore = null;
        this.#visibleCoreKey = [];
        this.#glowBase = null;
        this.#glowLayers = undefined;
        this.#preparedGlowLayers = undefined;
        this.#preparedGlowKey = [];
        this.#glowBaseVersion = 0;
        this.#glowBaseKey = [];
        this.#glowResult = null;
        this.#glowResultKey = [];
    }

    // Keep expensive field/core draws near the source when padding dominates.
    // Full-size targets remain zero outside this region, so blur/distortion can
    // still sample the whole image. Leave modest padding on the shared quad.
    #updateRegion(ctx: EffectContext, field: EffectRenderTarget): boolean {
        const { pixelRatio, srcRect } = ctx.dims;
        const dst = this.outputRect(ctx.dims);
        const width = field.width;
        const height = field.height;
        const reach = Math.min(
            Math.max(width, height),
            FIELD_REACH * pixelRatio * 2,
        );
        const largestJump = 2 ** Math.ceil(Math.log2(Math.max(reach, 1))) / 2;
        // Preserve flood paths, line widths, and luminance
        // prefilter samples. This bound does not depend on animated noise.
        const maskReach =
            this.params.edge === "luminance"
                ? 3 *
                  Math.max(
                      srcRect[2] / Math.max(ctx.src.width, 1),
                      srcRect[3] / Math.max(ctx.src.height, 1),
                  )
                : 0;
        const margin =
            Math.max(
                largestJump,
                (FIELD_REACH + Math.max(this.params.thickness, 0)) * pixelRatio,
            ) +
            maskReach +
            8;
        const sx = width / dst[2];
        const sy = height / dst[3];
        const x0 = Math.max(
            0,
            Math.floor(((srcRect[0] - dst[0] - margin) * sx) / 2) * 2,
        );
        const y0 = Math.max(
            0,
            Math.floor(((srcRect[1] - dst[1] - margin) * sy) / 2) * 2,
        );
        const x1 = Math.min(
            width,
            Math.ceil(((srcRect[0] + srcRect[2] - dst[0] + margin) * sx) / 2) *
                2,
        );
        const y1 = Math.min(
            height,
            Math.ceil(((srcRect[1] + srcRect[3] - dst[1] + margin) * sy) / 2) *
                2,
        );
        const useRegion =
            x1 > x0 && y1 > y0 && (x1 - x0) * (y1 - y0) < width * height * 0.75;
        const key = useRegion ? [x0, y0, x1, y1, width, height] : [];
        if (sameKey(key, this.#regionKey)) {
            return false;
        }
        if (this.#region) {
            ctx.releaseGeometry(this.#region);
        }
        this.#region = undefined;
        this.#regionKey = key;
        if (useRegion) {
            const l = (x0 / width) * 2 - 1;
            const r = (x1 / width) * 2 - 1;
            const b = (y0 / height) * 2 - 1;
            const t = (y1 / height) * 2 - 1;
            this.#region = {
                attributes: {
                    position: {
                        itemSize: 2,
                        data: new Float32Array([
                            l,
                            b,
                            r,
                            b,
                            l,
                            t,
                            l,
                            t,
                            r,
                            b,
                            r,
                            t,
                        ]),
                    },
                },
            };
        }
        return true;
    }

    // Start a trace when the contours are stale, and turn landed contours into splat points.
    // One readback at a time; a trace that lands after the element changed is dropped.
    #updatePayload(ctx: EffectContext): void {
        if (!this.#payload) {
            const nearest = { float: true, filter: "nearest" } as const;
            this.#payload = ctx.createRenderTarget(nearest);
            this.#arc = ctx.createRenderTarget(nearest);
        }
        const landed = this.#landed;
        if (landed) {
            this.#landed = null;
            if (this.#splat) {
                ctx.releaseGeometry(this.#splat);
                this.#splat = null;
            }
            this.#splat = splatGeometry(landed);
            this.#payloadReady = true;
            this.#fieldHasPayload = false;
        }
        if (!this.#traceStale || this.#traceInFlight) {
            return;
        }
        // Padding can dwarf a small text source. Trace only the source and keep
        // its points in element coordinates, so moving/resizing the output
        // does not require another readback or briefly hide the reveal.
        const srcRect = [...ctx.dims.srcRect] as [
            number,
            number,
            number,
            number,
        ];
        const width = Math.max(1, Math.ceil(srcRect[2]));
        const height = Math.max(1, Math.ceil(srcRect[3]));
        if (
            this.#traceMask?.width !== width ||
            this.#traceMask.height !== height
        ) {
            this.#traceMask?.dispose();
            this.#traceMask = ctx.createRenderTarget({
                filter: "nearest",
                size: [width, height],
            });
        }
        const mask = this.#traceMask;
        const { edge, edgeThreshold } = this.params;
        ctx.draw({
            frag: FRAG_TRACE_MASK,
            uniforms: {
                src: ctx.src,
                maskSize: [width, height],
                maskFilterStep: maskFilterStep(ctx, 1 / width, 1 / height),
                edgeMode: edge === "luminance" ? 1 : 0,
                edgeThreshold,
            },
            target: mask,
        });
        const version = this.#sourceVersion;
        const serial = ++this.#traceSerial;
        this.#traceStale = false;
        this.#traceInFlight = true;
        ctx.readPixels(mask).then(
            (pixels) => {
                if (this.#disposed || serial !== this.#traceSerial) {
                    return;
                }
                this.#traceInFlight = false;
                if (version !== this.#sourceVersion) {
                    return;
                }
                const contours = traceContours(
                    pixels as Uint8Array,
                    width,
                    height,
                );
                this.#landed = { contours, srcRect, width, height };
            },
            () => {
                if (this.#disposed || serial !== this.#traceSerial) {
                    return;
                }
                this.#traceInFlight = false;
                this.#traceStale = true;
            },
        );
    }

    #buildField(ctx: EffectContext, usePayload: boolean): void {
        const field = this.#field;
        const core = this.#core;
        if (!field || !core) {
            return;
        }
        const { edge, edgeThreshold } = this.params;
        const dst = this.outputRect(ctx.dims);
        const cropped =
            this.#fieldWindow[0] !== 0 ||
            this.#fieldWindow[1] !== 0 ||
            field.width !== core.width ||
            field.height !== core.height;
        const fullSize = [core.width, core.height];
        const maskUniforms = {
            fieldWindow: [...this.#fieldWindow],
            fieldBufferSize: fullSize,
            compactField: this.#compactField ? 1 : 0,
            src: ctx.src,
            edgeMode: edge === "luminance" ? 1 : 0,
            edgeThreshold,
            maskFilterStep: maskFilterStep(
                ctx,
                dst[2] / (fullSize[0] * Math.max(ctx.dims.srcRect[2], 1)),
                dst[3] / (fullSize[1] * Math.max(ctx.dims.srcRect[3], 1)),
            ),
        };
        // The old distance field is invalid now; use it as flood scratch.
        // Resolve into the unused ping-pong side and retain only that side.
        const seedA = field;
        const seedB =
            this.#floodScratch ??
            ctx.createRenderTarget({
                ...(this.#compactField
                    ? { format: "rg32f" as const }
                    : { float: true }),
                ...(cropped
                    ? { size: [field.width, field.height] as const }
                    : {}),
            });
        this.#floodScratch = null;
        if (this.#region) {
            ctx.clear(seedA);
            ctx.clear(seedB);
            if (this.#core) {
                ctx.clear(this.#core);
            }
        }

        const payload = this.#payload;
        const splat = this.#splat;
        const withPayload = usePayload && payload !== null && splat !== null;
        if (withPayload) {
            ctx.clear(payload);
            ctx.draw({
                frag: FRAG_SPLAT,
                vert: VERT_SPLAT,
                geometry: splat,
                uniforms: { outputRect: [...this.outputRect(ctx.dims)] },
                target: payload,
            });
        }
        ctx.draw({
            frag: FRAG_SEED,
            ...(cropped ? { vert: VERT_FIELD_WINDOW } : {}),
            uniforms: {
                ...maskUniforms,
                payload: withPayload ? payload : seedB,
                payloadOn: withPayload ? 1 : 0,
            },
            target: seedA,
            geometry: this.#region,
        });

        let read = seedA;
        let write = seedB;
        const flood = (stepSize: number) => {
            ctx.draw({
                frag: FRAG_JFA,
                uniforms: {
                    seed: read,
                    stepSize,
                    compactField: this.#compactField ? 1 : 0,
                    floodRect:
                        !cropped && this.#regionKey.length
                            ? this.#regionKey.slice(0, 4)
                            : [0, 0, field.width, field.height],
                },
                target: write,
                geometry: cropped ? undefined : this.#region,
            });
            [read, write] = [write, read];
        };
        // Keep the established field support for distorted contour sampling.
        // Texels further out stay invalid and draw nothing.
        const maxSide = Math.max(...fullSize);
        const reach = Math.min(maxSide, FIELD_REACH * ctx.dims.pixelRatio * 2);
        for (
            let stepSize = 2 ** Math.ceil(Math.log2(reach)) / 2;
            stepSize >= 1;
            stepSize /= 2
        ) {
            flood(stepSize);
        }
        // One more step-1 pass fixes most leftover errors.
        flood(1);

        ctx.draw({
            frag: FRAG_RESOLVE,
            ...(cropped ? { vert: VERT_FIELD_WINDOW } : {}),
            uniforms: { ...maskUniforms, seed: read },
            target: write,
            geometry: this.#region,
        });
        this.#field = write;
        if (withPayload && this.#arc) {
            if (this.#region) {
                ctx.clear(this.#arc);
            }
            ctx.draw({
                frag: FRAG_ARC,
                uniforms: { seed: read },
                target: this.#arc,
                geometry: this.#region,
            });
        }
        if (this.params.dynamic) {
            // A changing video/canvas reuses both sides instead of allocating
            // a full-resolution texture every frame.
            this.#floodScratch = read;
        } else {
            read.dispose();
        }
        // With no traced contours there is nothing to splat; do not rebuild every frame.
        this.#fieldHasPayload = usePayload;
        this.#fieldVersion++;

        this.#dirty = false;
        this.#builtW = field.width;
        this.#builtH = field.height;
        this.#builtEdge = edge;
        this.#builtThreshold = edgeThreshold;
    }
}

type TracedSource = {
    contours: Contour[];
    srcRect: readonly [number, number, number, number];
    width: number;
    height: number;
};

type CacheKey = readonly (number | string | boolean)[];

function maskFilterStep(ctx: EffectContext, x: number, y: number): number[] {
    return [x, y].map((step, i) => {
        const ratio = step * (i === 0 ? ctx.src.width : ctx.src.height);
        if (ratio <= 1.001) {
            return 0;
        }
        // Fade in continuously while shrinking from native size to half size.
        const t = Math.min(1, ratio - 1);
        return step * t * t * (3 - 2 * t);
    });
}

function sameKey(a: CacheKey, b: CacheKey): boolean {
    return a.length === b.length && a.every((value, i) => value === b[i]);
}

function distortionKey(
    p: SaberParams["coreDistortion"] | SaberDistortionParams,
    time: number,
): CacheKey {
    if (p.amount <= 0) {
        return [0];
    }
    return [
        p.amount,
        p.type,
        "composite" in p ? p.composite : "distort",
        p.invert,
        p.windSpeed,
        p.windDirection,
        p.noiseSpeed,
        p.noiseScale,
        p.noiseBias,
        p.noiseComplexity,
        p.noiseAspectRatio,
        p.motionBlur,
        p.seed,
        p.windSpeed !== 0 || p.noiseSpeed !== 0 ? time : 0,
    ];
}

// One point per traced vertex: element-relative position, arc position and loop length.
// Tracer coordinates put texel centres on integers, so add half a texel.
function splatGeometry({
    contours,
    srcRect,
    width,
    height,
}: TracedSource): EffectGeometry | null {
    let count = 0;
    for (const c of contours) {
        count += c.t.length;
    }
    if (count === 0) {
        return null;
    }
    const position = new Float32Array(count * 4);
    const sx = srcRect[2] / width;
    const sy = srcRect[3] / height;
    let o = 0;
    for (const c of contours) {
        const arc = new Float64Array(c.t.length);
        let length = 0;
        for (let i = 0; i < arc.length; i++) {
            arc[i] = length;
            const j = (i + 1) % arc.length;
            length += Math.hypot(
                (c.points[j * 2] - c.points[i * 2]) * sx,
                (c.points[j * 2 + 1] - c.points[i * 2 + 1]) * sy,
            );
        }
        for (let i = 0; i < c.t.length; i++) {
            position[o++] = srcRect[0] + (c.points[i * 2] + 0.5) * sx;
            position[o++] = srcRect[1] + (c.points[i * 2 + 1] + 0.5) * sy;
            position[o++] = arc[i] / Math.max(length, 1e-6);
            position[o++] = length;
        }
    }
    return {
        mode: "points",
        attributes: { position: { data: position, itemSize: 4 } },
    };
}

function outputParam(
    value: number,
    min: number,
    max: number,
    neutral = 1,
): number {
    return Number.isFinite(value)
        ? Math.min(max, Math.max(min, value))
        : neutral;
}

// Keep modes; reduce numbers to their sign.
function shaderShape(value: unknown): unknown {
    if (typeof value === "number") {
        return Number.isNaN(value) ? 0 : Math.sign(value);
    }
    if (Array.isArray(value)) {
        return value.map(shaderShape);
    }
    if (value && typeof value === "object") {
        return Object.fromEntries(
            Object.entries(value).map(([k, v]) => [k, shaderShape(v)]),
        );
    }
    return value;
}

function validateOptions(options: SaberOptions): void {
    const unknown = Reflect.ownKeys(options).filter(
        (key) => key !== "preset" && !Object.hasOwn(DEFAULT_PARAMS, key),
    );
    if (unknown.length > 0) {
        const migration = unknown.includes("toneMapping")
            ? "toneMapping has been removed; use gamma, brightness and saturation."
            : "Use the current SaberParams controls; removed options have no compatibility aliases.";
        throw new TypeError(
            `Unknown Saber option${unknown.length === 1 ? "" : "s"}: ${unknown.map(String).join(", ")}. ${migration}`,
        );
    }
    if (
        options.glowLayers &&
        options.glowLayers.length > DEFAULT_PARAMS.glowLayers.length
    ) {
        throw new RangeError(
            `Saber has ${DEFAULT_PARAMS.glowLayers.length} glow layers; got ${options.glowLayers.length}.`,
        );
    }
    for (const group of ["coreDistortion", "glowDistortion"] as const) {
        const values = options[group];
        if (!values) {
            continue;
        }
        const unknown = Reflect.ownKeys(values).filter(
            (key) => !Object.hasOwn(DEFAULT_PARAMS[group], key),
        );
        if (unknown.length > 0) {
            throw new TypeError(
                `Unknown Saber options: ${unknown.map((key) => `${group}.${String(key)}`).join(", ")}. Core always distorts; composite is available only for Glow.`,
            );
        }
    }
}
