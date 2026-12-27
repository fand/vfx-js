// The scene around the 3D silhouette effects (GlassEffect, BubbleEffect):
// the backdrop plane and its palette, and the soft box lights, in WGSL.

/** The `backdropMode` of an image backdrop; patterns are 0 to 4. */
export const IMAGE_MODE = 5;
// Noise frequency of "flow", per pattern unit.
const FLOW_FREQ = "0.3";
// Contour bands of "marble" per unit of its noise field.
const MARBLE_BANDS = "3.0";
// Size of the "marble" noise field, in pattern units.
const MARBLE_FREQ = "0.14";
// Frost at 1: width of the blur per unit of distance from the surface to
// the backdrop, and the softness of the lights' edges.
const FROST_SPREAD = "0.35";
const FROST_LIGHT_SOFTNESS = "0.6";

/** Fields of the uniform struct that `wgslScene` reads. */
export const SCENE_UNIFORMS = /* wgsl */ `
    backdropMode: i32,
    backdropAspect: f32,
    backdropVisible: f32,
    backdropScale: f32,
    backdropDistance: f32,
    backdropOffset: f32,
    // Turn of the palette that keeps the bands of two colours centred where
    // they are at an even split, whatever the ratio.
    paletteShift: f32,
    paletteSize: i32,
    backdropSoftness: f32,
    lightIntensity: f32,
    lightSoftness: f32,`;

/** The backdrop image and the palette, from binding `first` on. */
export function sceneBindings(first: number): string {
    return /* wgsl */ `
@group(0) @binding(${first}) var backdropTex: texture_2d<f32>;
@group(0) @binding(${first + 1}) var backdropTexSampler: sampler;
// The palette, baked along x with its own mip chain (the top level is
// its mean).
@group(0) @binding(${first + 2}) var paletteTex: texture_2d<f32>;
@group(0) @binding(${first + 3}) var paletteTexSampler: sampler;
`;
}

/**
 * The backdrop plane and the lights, in view space: `backdrop(p, fw)`,
 * `backdropHit(p, d)`, `lights(d, soft)` and `radiance(p, d, rough, fw)`.
 * Needs `u` with SCENE_UNIFORMS, `sceneBindings` and `snoiseD`.
 *
 * Only backdrop mode `kind` is compiled in: the shader must only run with
 * that `backdropMode`, or with 0 (none). The patterns are large, so this
 * compiles much faster.
 */
export function wgslScene(kind: number): string {
    return /* wgsl */ `
// The palette at u (0 first colour, 1 last), blurred over a width w of u.
// Its texture repeats, so the last colour runs into the first, except for
// the grid, whose u does not go round.
// A mip level averages 2^lod texels, so the level follows w; the palette
// is laid out so that its colours start on texel boundaries of every
// level that is narrower than a colour.
fn palette(u: f32, w: f32) -> vec3f {
    let lod = log2(max(w * f32(textureDimensions(paletteTex, 0).x), 1e-4));
    return textureSampleLevel(paletteTex, paletteTexSampler, vec2f(u, 0.5), lod).rgb;
}

// The backdrop plane, at view-space xy. fw is the footprint of the pixel
// on it, in the same units.
fn backdrop(p: vec2f, fwIn: f32) -> vec3f {
${
    kind === 0
        ? "    return vec3f(0.0);"
        : `    if (u.backdropMode == 0) {
        return vec3f(0.0);
    }
${kind === IMAGE_MODE ? imageBackdrop : patternBackdrop(kind)}`
}
}

// Where the ray from p along d meets the backdrop plane behind: xy, and
// the distance along d (negative: no hit).
fn backdropHit(p: vec3f, d: vec3f) -> vec3f {
    let dz = min(d.z, -1e-4);
    let t = select(-1.0, (-u.backdropDistance - p.z) / dz, d.z < -1e-4);
    return vec3f(p.xy + d.xy * t, t);
}

// A rectangular light seen in direction d: centre c, half size in
// tangent units, edges as soft as \`soft\`.
fn boxLight(d: vec3f, cIn: vec3f, halfSize: vec2f, soft: f32) -> f32 {
    let c = normalize(cIn);
    let k = dot(d, c);
    if (k <= 0.0) {
        return 0.0;
    }
    let uAxis = normalize(cross(vec3f(0.0, 1.0, 0.0), c));
    let vAxis = cross(c, uAxis);
    let q = abs(vec2f(dot(d, uAxis), dot(d, vAxis)) / k);
    let s = max(soft * halfSize, vec2f(1e-3));
    let e = smoothstep(halfSize + s, halfSize - s, q);
    return e.x * e.y;
}

fn lights(d: vec3f, soft: f32) -> vec3f {
    if (u.lightIntensity <= 0.0) {
        return vec3f(0.0);
    }
    let l = boxLight(d, vec3f(-0.7, 0.55, 0.45), vec2f(0.55, 0.3), soft)
        + boxLight(d, vec3f(0.95, 0.05, 0.3), vec2f(0.1, 0.9), soft)
        + 0.6 * boxLight(d, vec3f(0.25, -0.85, 0.45), vec2f(0.7, 0.15), soft)
        // Behind the shape: only seen without a backdrop.
        + boxLight(d, vec3f(0.25, 0.15, -1.0), vec2f(0.8, 0.45), soft);
    return vec3f(l * u.lightIntensity);
}

// Radiance along a ray in view space: one that left the surface, or one
// that misses it. \`rough\` is the frost of the surface the ray left (0
// for a miss). fw is the pixel's footprint on the backdrop where the ray
// meets it (from backdropHit).
fn radiance(p: vec3f, d: vec3f, rough: f32, fw: f32) -> vec3f {
    var col = lights(d, max(u.lightSoftness, rough * ${FROST_LIGHT_SOFTNESS}));
    if (u.backdropMode != 0 && d.z < -1e-4) {
        let t = (-u.backdropDistance - p.z) / d.z;
        if (t > 0.0) {
            // A rough surface scatters into a cone, so its blur grows
            // with the distance to the backdrop.
            col = backdrop(p.xy + d.xy * t, fw + rough * ${FROST_SPREAD} * t);
        }
    }
    return col;
}
`;
}

const imageBackdrop = /* wgsl */ `
    let half_ = u.backdropScale * vec2f(u.backdropAspect, 1.0)
        / max(u.backdropAspect, 1.0);
    let q0 = p / half_ * 0.5 + 0.5;
    // Mirrored repeat, so the image has no visible border.
    let q = 1.0 - abs(q0 - 2.0 * floor(q0 * 0.5) - 1.0);
    // The mip level from the footprint: the fold of the mirror and
    // the refraction would throw off the GPU's own derivatives.
    // fwidth's length is about sqrt(2) times the GPU's footprint.
    let size = vec2f(textureDimensions(backdropTex, 0));
    let texels = fwIn * 0.5 * max(size.x / half_.x, size.y / half_.y);
    let lod = log2(max(texels, 1e-4)) - 0.5;
    // The image's top row is at the top of the plane.
    return textureSampleLevel(backdropTex, backdropTexSampler, vec2f(q.x, 1.0 - q.y), lod).rgb;`;

function patternBackdrop(kind: number): string {
    return /* wgsl */ `
    let q = p / max(u.backdropScale, 1e-3);
    let fw = clamp(fwIn / max(u.backdropScale, 1e-3), 1e-4, 4.0);
    // The pattern gives uP, 0 at the middle of the palette's first colour
    // and 1 at the middle of its last, before any threshold, and gu, the
    // length of its gradient in pattern units. uP is area-equalised: equal
    // slices of it cover equal areas, so equal shares of the palette get
    // equal areas and the pattern's mean is the palette's. k scales the
    // softness: the bands keep it along uP; the grid, whose uP is not
    // proportional to distance, keeps it as a distance (k follows gu),
    // so all its edges are equally soft at any ratio.
${PATTERNS[kind]}
    // Softness and filtering are one blur along uP: the pixel's footprint
    // in uP, or the softness in shares of a colour. Low softness matches
    // the smoothstep edges the patterns had (3 shares per unit); it
    // saturates at one share, which is a gradient through the colours.
    let sf = clamp(u.backdropSoftness, 0.0, 1.0);
    let shares = 3.0 * sf / (1.0 + 2.0 * sf * sqrt(sf));
    let soft = k * shares / f32(max(u.paletteSize, 2));
    return palette(uP, max(fw * gu, soft));`;
}

const PATTERNS: Record<number, string> = {
    // Once round the palette per stripe period.
    1: /* wgsl */ `
    let uP = fract((q.x - q.y) * 0.7071 + u.backdropOffset + u.paletteShift);
    let gu = 1.0;
    let k = 1.0;`,
    // Distance t from the lines' centre, 0..0.5. The area within t of a
    // line is 1 - (1 - 2t)^2.
    2: /* wgsl */ `
    let g = abs(fract(q + vec2f(u.backdropOffset, 0.0)) - 0.5);
    let a = 1.0 - 2.0 * min(g.x, g.y);
    let uP = a * a;
    let gu = 4.0 * a;
    let k = gu;`,
    // "marble": contour bands of a slow noise field: closed loops round
    // its peaks, bands crowding where it is steep. A weaker second octave
    // makes the widths irregular. uP goes once round the palette per
    // contour.
    3: /* wgsl */ `
    let n = vec3f(q * ${MARBLE_FREQ}, u.backdropOffset);
    let a = snoiseD(n);
    let b = snoiseD(n * vec3f(2.3, 2.3, 1.5) + vec3f(5.2, 1.3, 7.7));
    let s = (a.w + 0.2 * b.w) * ${MARBLE_BANDS};
    let uP = fract(s + u.paletteShift);
    let g = (a.xy + 0.46 * b.xy) * ${MARBLE_FREQ};
    let gu = ${MARBLE_BANDS} * length(g);
    let k = 1.0;`,
    // "flow": a diagonal run through the palette, bent by a noise field.
    // The bend stays weaker than the run, so the colours keep going one
    // way: no closed rings, and no points where they all meet.
    4: /* wgsl */ `
    let n = vec3f(q * ${FLOW_FREQ}, u.backdropOffset);
    let a = snoiseD(n);
    let b = snoiseD(n * vec3f(2.1, 2.1, 1.3) + vec3f(17.3, 5.1, 9.7));
    let dir = vec2f(0.7071, -0.7071) * 0.22;
    let h = dot(q, dir) + (a.w + 0.25 * b.w) * 0.32 + u.backdropOffset * 0.05;
    let uP = fract(h);
    let gu = length(dir + (a.xy + 0.525 * b.xy) * 0.32 * ${FLOW_FREQ});
    let k = 1.0;`,
};

/** Heat map of a count of SDF lookups, 64 per colour step. */
export const WGSL_HEAT = /* wgsl */ `
fn heat(n: f32) -> vec4f {
    let x = clamp(n / 64.0, 0.0, 5.0);
    var c = mix(vec3f(0.0), vec3f(0.0, 0.0, 1.0), clamp(x, 0.0, 1.0));
    c = mix(c, vec3f(0.0, 1.0, 0.0), clamp(x - 1.0, 0.0, 1.0));
    c = mix(c, vec3f(1.0, 1.0, 0.0), clamp(x - 2.0, 0.0, 1.0));
    c = mix(c, vec3f(1.0, 0.0, 0.0), clamp(x - 3.0, 0.0, 1.0));
    c = mix(c, vec3f(1.0), clamp(x - 4.0, 0.0, 1.0));
    return vec4f(c, 1.0);
}
`;
