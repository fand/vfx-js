export const wgsl = {
    halftone: /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    // SRC-OVER backdrop, RGBA in [0, 1], non-premultiplied.
    background: vec4f,
    // Inks: .rgb = solid colour, .a = density.
    cInk: vec4f,
    mInk: vec4f,
    yInk: vec4f,
    kInk: vec4f,
    rInk: vec4f,
    gInk: vec4f,
    bInk: vec4f,
    // src texture size in texels.
    srcSizePx: vec2f,
    elementPx: vec2f,
    gridSize: f32,
    dotSize: f32,
    smoothing: f32,
    // Global grid rotation in degrees, added to per-channel angles.
    angle: f32,
    // GCR amount: 1 = max GCR (k = 1 - max(rgb)), 0 = pure CMY (no K).
    blackAmount: f32,
    // 0 = RGB (additive), 1 = CMYK (subtractive).
    ymck: i32,
    // 1 = skip dots whose extent crosses the image edge.
    trimEdge: i32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;

const RGB_ANGLES = vec3f(15.0, 45.0, 75.0);
const CMYK_ANGLES = vec4f(15.0, 75.0, 0.0, 45.0);

// The 2x2 dot centres around the fragment: enough while a dot's radius is under one cell.
const BLOCK_OFFSETS = array<vec2f, 4>(vec2f(0.0), vec2f(1.0, 0.0), vec2f(0.0, 1.0), vec2f(1.0));
const CELL_OFFSETS = array<vec2f, 9>(
    vec2f(0.0),
    vec2f(-1.0, 0.0), vec2f(1.0, 0.0), vec2f(0.0, -1.0), vec2f(0.0, 1.0),
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0), vec2f(1.0),
);

// textureLoad bypasses the framework's linear filter. Bilinear at a
// transparent/opaque boundary yields gray, which cmykChannel turns
// into a phantom K dot. px runs bottom-up, like the dot grid.
fn sampleSrcNearest(px: vec2f) -> vec4f {
    let uvUp = clamp(px / u.elementPx, vec2f(0.0), vec2f(1.0));
    let uv = vec2f(uvUp.x, 1.0 - uvUp.y);
    let texUv = u.srcRectUv.xy + uv * u.srcRectUv.zw;
    return textureLoad(src, vec2i(texUv * u.srcSizePx), 0);
}

// Lower blackAmount shifts ink from K to CMY (paint model still holds
// for any k <= 1 - max(rgb)), preserving hue where max-GCR collapses to K.
fn cmykChannel(rgb: vec3f, i: i32) -> f32 {
    let k = u.blackAmount * (1.0 - max(rgb.r, max(rgb.g, rgb.b)));
    if (i == 3) {
        return k;
    }
    return (1.0 - rgb[i] - k) / max(1.0 - k, 1e-6);
}

fn inkMix(cmyk: vec4f) -> vec3f {
    return mix(vec3f(1.0), u.cInk.rgb, cmyk.x)
         * mix(vec3f(1.0), u.mInk.rgb, cmyk.y)
         * mix(vec3f(1.0), u.yInk.rgb, cmyk.z)
         * mix(vec3f(1.0), u.kInk.rgb, cmyk.w);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    // The dot grid runs bottom-up, so it matches the earlier GLSL version.
    let fragCoord = vec2f(uvContent.x, 1.0 - uvContent.y) * u.elementPx;
    // Anchor the grid at the element centre so resizing gridSize scales
    // cells around the centre instead of a corner.
    let gridCenter = u.elementPx * 0.5;
    let isRgb = u.ymck == 0;
    let channelCount = select(4, 3, isRgb);
    let maxDotRadius = u.gridSize * u.dotSize * 0.7071068;

    // Own cell while dots stay inside it, the 2x2 block while they reach under one cell, else 9 cells.
    let useBlock = u.dotSize >= 0.7071068 && maxDotRadius < u.gridSize;
    var cellCount = 9;
    if (u.dotSize < 0.7071068) {
        cellCount = 1;
    } else if (useBlock) {
        cellCount = 4;
    }

    var amounts = vec4f(0.0);

    for (var i = 0; i < 4; i++) {
        if (i >= channelCount) {
            break;
        }
        let channelAngle = select(CMYK_ANGLES[i], RGB_ANGLES[min(i, 2)], isRgb);
        let rotRad = radians(channelAngle + u.angle);
        let c = cos(rotRad);
        let s = sin(rotRad);

        // cTrans rotates screen -> grid space; ccTrans is its inverse.
        let ccTrans = mat2x2f(c, s, -s, c);
        let cTrans = mat2x2f(c, -s, s, c);

        let gridFragLoc = cTrans * (fragCoord - gridCenter);
        let gridOriginLoc = floor(gridFragLoc / u.gridSize - select(0.0, 0.5, useBlock));

        for (var j = 0; j < 9; j++) {
            if (j >= cellCount) {
                break;
            }
            let cell = gridOriginLoc + select(CELL_OFFSETS[j], BLOCK_OFFSETS[min(j, 3)], useBlock);
            let gridDotLoc = cell * u.gridSize + vec2f(u.gridSize / 2.0);
            let renderDotLoc = ccTrans * gridDotLoc + gridCenter;

            // Skip texture fetch if fragment can't be covered.
            let toDot = fragCoord - renderDotLoc;
            let distanceSq = dot(toDot, toDot);
            if (distanceSq > maxDotRadius * maxDotRadius) {
                continue;
            }
            let fragDistanceToDotCenter = sqrt(distanceSq);

            if (u.trimEdge == 1 && (
                any(renderDotLoc < vec2f(maxDotRadius)) ||
                any(renderDotLoc > u.elementPx - vec2f(maxDotRadius))
            )) {
                continue;
            }

            var dotColor = sampleSrcNearest(renderDotLoc);
            // Ink amounts use straight color.
            dotColor = vec4f(
                select(vec3f(0.0), dotColor.rgb / dotColor.a, dotColor.a > 0.0),
                dotColor.a,
            );
            var channelAmount: f32;
            if (isRgb) {
                channelAmount = dotColor[i];
            } else {
                channelAmount = cmykChannel(dotColor.rgb, i);
            }
            // Scale by source alpha at the dot centre so dots shrink
            // (instead of getting hard-clipped) at the source silhouette.
            // Also kills the CMYK k=1 black artefact for transparent
            // pixels (rgb=0 -> k=1 without this).
            let dotRadius = channelAmount * dotColor.a * maxDotRadius;
            if (fragDistanceToDotCenter < dotRadius) {
                amounts[i] += smoothstep(
                    dotRadius,
                    dotRadius - dotRadius * u.smoothing,
                    fragDistanceToDotCenter
                );
            }
        }
    }

    // fg.rgb = full-strength ink, fg.a = geometric coverage. Splitting
    // these keeps AA edges from double-tinting the background.
    // Per-ink density applies post-clamp + re-clamp for a true density
    // dial (pre-clamp scaling lets neighbour-dot overlap >1 absorb
    // reductions).
    var fg: vec4f;
    if (isRgb) {
        let rgbDensity = vec3f(u.rInk.a, u.gInk.a, u.bInk.a);
        let rgbInks = clamp(
            clamp(amounts.rgb, vec3f(0.0), vec3f(1.0)) * rgbDensity,
            vec3f(0.0), vec3f(1.0)
        );
        let weighted = u.rInk.rgb * rgbInks.r + u.gInk.rgb * rgbInks.g + u.bInk.rgb * rgbInks.b;
        // Normalise to max so the colour at AA edges stays full strength.
        let maxComp = max(max(weighted.r, weighted.g), weighted.b);
        let inkColor = select(vec3f(0.0), weighted / maxComp, maxComp > 0.0);
        // Multiplicative complement: probability that AT LEAST ONE
        // channel covers this fragment (channels overlap stochastically).
        let dotMask = 1.0
            - (1.0 - rgbInks.r) * (1.0 - rgbInks.g) * (1.0 - rgbInks.b);
        fg = vec4f(inkColor, dotMask);
    } else {
        let cmykDensity = vec4f(u.cInk.a, u.mInk.a, u.yInk.a, u.kInk.a);
        let inks = clamp(
            clamp(amounts, vec4f(0.0), vec4f(1.0)) * cmykDensity,
            vec4f(0.0), vec4f(1.0)
        );
        let maxInk = max(max(inks.x, inks.y), max(inks.z, inks.w));
        let normInks = select(vec4f(0.0), inks / maxInk, maxInk > 0.0);
        let inkColor = inkMix(normInks);
        let inkCoverage = 1.0
            - (1.0 - inks.x) * (1.0 - inks.y) * (1.0 - inks.z) * (1.0 - inks.w);
        fg = vec4f(inkColor, inkCoverage);
    }

    // SRC-OVER, premultiplied (framework expects rgb*alpha).
    // background.a=0 disables the backdrop.
    let outA = fg.a + u.background.a * (1.0 - fg.a);
    let outRgbPremul =
        fg.rgb * fg.a + u.background.rgb * u.background.a * (1.0 - fg.a);

    return vec4f(outRgbPremul, outA);
}
`,
};
