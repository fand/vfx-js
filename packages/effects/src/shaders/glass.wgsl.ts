// The scene pass of GlassEffect (see ../glass.ts), one shader per kind of
// backdrop.
import {
    IMAGE_MODE,
    SCENE_UNIFORMS,
    sceneBindings,
    WGSL_HEAT,
    wgslScene,
} from "./_scene3d.wgsl.js";
import { SD2_UNIFORMS, sd2Bindings, WGSL_SD2 } from "./_silhouette.wgsl.js";
import { WGSL_SIMPLEX3, WGSL_SIMPLEX3_GRAD } from "./_simplex3.wgsl.js";

export const GLASS_MAX_PATHS = 4;
export const GLASS_MAX_SAMPLES = 16;
export const GLASS_MAX_BOUNCES = 5;
// Noise gradient to surface slope, before it saturates.
const BUMP_SLOPE = "0.6";

/** The key of the shader for a backdrop kind. */
export function glassKey(kind: number): string {
    return `b${kind}`;
}

// It compiles only the kind of backdrop in use.
function glass(kind: number): string {
    return /* wgsl */ `
struct Uniforms {
${SD2_UNIFORMS}
    bevelShape: i32,
    bulge: f32,
    bulgeWidth: f32,
    // 1 / the Lipschitz constant of the bulged field, 1 without a bulge:
    // the march steps are scaled by it so they cannot step through the caps.
    stepScale: f32,
    // Relief of the front cap: \`relief\` times the height map in reliefTex
    // (r = height 0..1, gb = its gradient in world units), on the SDF's grid.
    relief: f32,
    // The relief's share of the Lipschitz bound, <= 1: steps that may meet
    // the relief are scaled by it on top of stepScale.
    reliefScale: f32,
    sdfSize: vec2f,
    shapeHalf: vec2f,
    // The camera (see _orbit-camera.ts): the eye in view space is
    // (eye, camDist), and its axis meets the output at principalPx, in
    // output px from the bottom-left.
    viewRot: mat3x3f,
    camDist: f32,
    focalPx: f32,
    eye: vec2f,
    principalPx: vec2f,
    bufferPx: vec2f,
    // Size of a pixel of the target, in output px, and its height in px.
    pixelSize: f32,
    sceneHeight: f32,
    ior: f32,
    dispersion: f32,
    paths: i32,
    samples: i32,
    exits: i32,
    jitter: f32,
    tint: vec3f,
    absorption: f32,
    reflection: f32,
    bump: f32,
    bumpScale: f32,
    frost: f32,
    debugView: i32,
${SCENE_UNIFORMS}
};
@group(0) @binding(0) var<uniform> u: Uniforms;
${sd2Bindings(1)}
@group(0) @binding(3) var reliefTex: texture_2d<f32>;
@group(0) @binding(4) var reliefTexSampler: sampler;
${sceneBindings(5)}

${WGSL_SD2}

// The extrusion of a 2D sample s (from sd2) at depth z, with a bevel and
// caps that rise by up to \`bulge\` away from the edge. hr is the relief
// sample (height, gradient) under it, only read when relief != 0.
// x = distance, yzw = unit gradient.
fn extrude(s: vec3f, hr: vec3f, z: f32) -> vec4f {
    let sz = select(-1.0, 1.0, z >= 0.0);
    // The cap: b = |z| - height, and its gradient (k * grad2, sz).
    var h = u.halfDepth;
    var k = 0.0;
    if (u.bulge > 0.0) {
        // f(x) = 1 - (1 - x)^2: steepest at the edge, flat in the middle.
        let x = clamp(-s.x / u.bulgeWidth, 0.0, 1.0);
        h += u.bulge * (1.0 - (1.0 - x) * (1.0 - x));
        k = select(0.0, 2.0 * u.bulge * (1.0 - x) / u.bulgeWidth, x > 0.0 && x < 1.0);
    }
    var b = abs(z) - h;
    var gb = vec3f(s.yz * k, sz);
    var tilted = k > 0.0;
    if (u.relief != 0.0) {
        // Only the front cap carries the relief; the nearer cap wins.
        let bf = z - h - u.relief * hr.x;
        let bb = -z - h;
        b = max(bf, bb);
        gb = select(vec3f(s.yz * k, -1.0), vec3f(s.yz * k - u.relief * hr.yz, 1.0), bf >= bb);
        tilted = true;
    }
    if (u.bevelShape == 1) {
        // Chamfer: a 45° plane across the corner. Hard edges on purpose.
        let c = (s.x + b + u.rounding) * 0.7071;
        if (c > s.x && c > b) {
            return vec4f(c, normalize(vec3f(s.yz, 0.0) + gb));
        }
        if (s.x > b) {
            return vec4f(s.x, s.yz, 0.0);
        }
        return vec4f(b, select(gb, normalize(gb), tilted));
    }
    let w = vec2f(s.x + u.rounding, b + u.rounding);
    if (w.x > 0.0 && w.y > 0.0) {
        let l = length(w);
        let g = vec3f(s.yz * w.x, 0.0) + gb * w.y;
        return vec4f(l - u.rounding, select(g / l, normalize(g), tilted));
    }
    if (w.x > w.y) {
        return vec4f(w.x - u.rounding, s.yz, 0.0);
    }
    return vec4f(w.y - u.rounding, select(gb, normalize(gb), tilted));
}

fn reliefAt(p: vec2f) -> vec3f {
    return textureSampleLevel(reliefTex, reliefTexSampler, (p - u.sdfRect.xy) / u.sdfRect.zw, 0.0).rgb;
}

fn sdf3(p: vec3f) -> vec4f {
    let s = sd2(p.xy);
    if (u.relief == 0.0) {
        return extrude(s, vec3f(0.0), p.z);
    }
    var e = extrude(s, reliefAt(p.xy), p.z);
    // Steep relief needs short steps, but only near it. Two lower bounds
    // on the distance: the field scaled by the relief's Lipschitz share,
    // and the distance to the shape with the cap at its outermost plane
    // (outside) or innermost plane (inside), which has no relief slope.
    // The larger one is safe; far from the relief it is the plane's.
    let out_ = e.x > 0.0;
    let hEnv = select(0.0, 1.0, out_ == (u.relief > 0.0));
    let env = extrude(s, vec3f(hEnv, 0.0, 0.0), p.z).x;
    e.x = select(min(env, e.x * u.reliefScale), max(env, e.x * u.reliefScale), out_);
    return e;
}

const MAX_PATHS = ${GLASS_MAX_PATHS};
const MAX_SAMPLES = ${GLASS_MAX_SAMPLES};
// Tries to leave the glass: one more than the reflections.
const MAX_EXITS = ${GLASS_MAX_BOUNCES + 1};
const OUTER_STEPS = 72;
const INNER_STEPS = 40;
const HIT = 0.0012;

fn hash12(p: vec2f) -> f32 {
    var p3 = fract(vec3f(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

${WGSL_SIMPLEX3}
${WGSL_SIMPLEX3_GRAD}
${wgslScene(kind)}

// Unpolarised Fresnel reflectance, from a medium of index n1 into n2.
fn fresnel(cosI: f32, n1: f32, n2: f32) -> f32 {
    let e = n1 / n2;
    let sinT2 = e * e * (1.0 - cosI * cosI);
    if (sinT2 >= 1.0) {
        return 1.0;
    }
    let cosT = sqrt(1.0 - sinT2);
    let rs = (n1 * cosI - n2 * cosT) / (n1 * cosI + n2 * cosT);
    let rp = (n1 * cosT - n2 * cosI) / (n1 * cosT + n2 * cosI);
    return 0.5 * (rs * rs + rp * rp);
}

// RGB response at position t of the spectrum (0 red, 1 violet): three
// triangles, so that 3 samples are exactly red, green and blue.
fn spectral(t: f32) -> vec3f {
    return max(1.0 - abs(t - vec3f(1.0, 3.0, 5.0) / 6.0) * 3.0, vec3f(0.0));
}

// A bicubic (B-spline) filtered lookup of a texture on the SDF's grid,
// in 4 bilinear taps. Stored gradients are only piecewise linear between
// texels, which shows as streaks once they bend light; these are smooth.
fn bicubic(tex: texture_2d<f32>, smp: sampler, uv: vec2f) -> vec4f {
    let st = uv * u.sdfSize - 0.5;
    let i = floor(st);
    let f = st - i;
    let w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
    let w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
    let w2 = (1.0 + 3.0 * f + 3.0 * f * f - 3.0 * f * f * f) / 6.0;
    let w3 = f * f * f / 6.0;
    let g0 = w0 + w1;
    let g1 = w2 + w3;
    let h0 = (i - 0.5 + w1 / g0) / u.sdfSize;
    let h1 = (i + 1.5 + w3 / g1) / u.sdfSize;
    return (textureSampleLevel(tex, smp, vec2f(h0.x, h0.y), 0.0) * g0.x
            + textureSampleLevel(tex, smp, vec2f(h1.x, h0.y), 0.0) * g1.x) * g0.y
        + (textureSampleLevel(tex, smp, vec2f(h0.x, h1.y), 0.0) * g0.x
            + textureSampleLevel(tex, smp, vec2f(h1.x, h1.y), 0.0) * g1.x) * g1.y;
}

// sd2, bicubic filtered.
fn sd2Smooth(p: vec2f) -> vec3f {
    let uv = (p - u.sdfRect.xy) / u.sdfRect.zw;
    if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) {
        return sd2(p);
    }
    let s = bicubic(sdfTex, sdfTexSampler, uv);
    let gLen = length(s.gb);
    return vec3f(s.r, select(vec2f(0.0, 1.0), s.gb / gLen, gLen > 1e-5));
}

// The surface normal at p, for a ray along d that meets it there.
fn normalAt(p: vec3f, d: vec3f) -> vec3f {
    var hr = vec3f(0.0);
    if (u.relief != 0.0) {
        hr = bicubic(reliefTex, reliefTexSampler, (p.xy - u.sdfRect.xy) / u.sdfRect.zw).rgb;
    }
    let n = extrude(sd2Smooth(p.xy), hr, p.z).yzw;
    if (u.bump <= 0.0) {
        return n;
    }
    // Ripples: tilt the normal against the tangential part of a noise
    // gradient. The noise is in object space, so it sticks to the shape.
    var g = snoiseD(p / u.bumpScale).xyz * ${BUMP_SLOPE};
    g -= n * dot(g, n);
    // Saturate the slope, so the tilt stays under 45°. Refraction
    // through two rippled faces magnifies the tilt a lot, so the strength
    // goes as bump^2 to leave room for subtle ripples.
    var m = normalize(n - g * (u.bump * u.bump / sqrt(1.0 + dot(g, g))));
    // At grazing angles the tilt can turn the normal past the ray, which
    // would refract it to the wrong side: keep the side of n.
    let s = select(1.0, -1.0, dot(d, n) < 0.0);
    let lim = min(abs(dot(d, n)), 0.1);
    let c = dot(d, m) * s;
    if (c < lim) {
        m = normalize(m + d * (s * (lim - c)));
    }
    return m;
}

${WGSL_HEAT}
// Slab test against the shape's bounding box. x = near, y = far.
fn boundsHit(ro: vec3f, rd: vec3f) -> vec2f {
    let b = vec3f(u.shapeHalf + 0.01, u.halfDepth + u.bulge + max(u.relief, 0.0) + 0.01);
    let inv = 1.0 / rd;
    let t0 = (-b - ro) * inv;
    let t1 = (b - ro) * inv;
    let lo = min(t0, t1);
    let hi = max(t0, t1);
    return vec2f(max(max(lo.x, lo.y), lo.z), min(min(hi.x, hi.y), hi.z));
}

// The rays a surface point sends out: the reflection on the outside, and
// one exit ray per path out of the inside, each with its own IOR. View
// space.
struct Layer {
    p0: vec3f,
    n0: vec3f,
    f0: f32,
    exPos: array<vec3f, MAX_PATHS>,
    exDir: array<vec3f, MAX_PATHS>,
    exLen: array<f32, MAX_PATHS>,
    exW: array<f32, MAX_PATHS>,
    exN: array<i32, MAX_PATHS>,
};

// Trace the glass seen along rd at surface point p0.
fn trace(p0: vec3f, rd: vec3f, innerCount: ptr<function, f32>) -> Layer {
    var L: Layer;
    let n0 = normalAt(p0, rd);
    let cos0 = clamp(-dot(rd, n0), 0.0, 1.0);
    L.p0 = p0;
    L.n0 = n0;
    L.f0 = fresnel(cos0, 1.0, u.ior);
    let nPaths = clamp(u.paths, 1, MAX_PATHS);
    let nExits = clamp(u.exits, 1, MAX_EXITS);
    for (var m = 0; m < MAX_PATHS; m++) {
        if (m >= nPaths) {
            break;
        }
        let n = max(u.ior + u.dispersion * ((f32(m) + 0.5) / f32(nPaths) - 0.5), 1.0001);
        var d = refract(rd, n0, 1.0 / n);
        var p = p0 - n0 * (HIT * 3.0);
        var w = 1.0 - fresnel(cos0, 1.0, n);
        var len = 0.0;
        var nb = 0;
        for (var b = 0; b < MAX_EXITS; b++) {
            var ti = 0.0;
            var si = vec4f(0.0);
            for (var i = 0; i < INNER_STEPS; i++) {
                si = sdf3(p + d * ti);
                *innerCount += 1.0;
                let di = -si.x;
                // At the wall, and heading out of it.
                if (di < HIT && dot(d, si.yzw) > 0.0) {
                    break;
                }
                ti += max(di * u.stepScale, HIT);
            }
            // The same Newton step onto the wall.
            ti += clamp(-si.x / max(dot(d, si.yzw), 0.1), 0.0, HIT * 4.0);
            p += d * ti;
            len += ti;
            let ni = normalAt(p, d);
            let cosI = clamp(dot(d, ni), 0.0, 1.0);
            let o = refract(d, -ni, n);
            if (dot(o, o) > 0.0) {
                w *= 1.0 - fresnel(cosI, n, 1.0);
                d = o;
                break;
            }
            if (b >= nExits - 1) {
                // Out of bounces inside: let it out along the surface
                // normal's side, dimmed.
                d = normalize(d + ni * 0.5);
                w *= 0.5;
                break;
            }
            d = reflect(d, ni);
            p -= ni * (HIT * 3.0);
            nb++;
        }
        L.exPos[m] = u.viewRot * p;
        L.exDir[m] = u.viewRot * d;
        L.exLen[m] = len;
        L.exW[m] = w;
        L.exN[m] = nb;
    }
    return L;
}

// The light a traced layer sends to the eye. fwR and fwP are the
// footprints on the backdrop of the reflection and of each path's exit ray.
fn shade(L: Layer, rd: vec3f, fwR: f32, fwP: array<f32, MAX_PATHS>, jit: f32) -> vec3f {
    let pR = u.viewRot * L.p0;
    let dR = u.viewRot * reflect(rd, L.n0);
    let col = radiance(pR, dR, u.frost, fwR) * L.f0 * u.reflection;
    // Spectrum: each wavelength's exit ray is interpolated between the
    // two nearest paths.
    let nPaths = clamp(u.paths, 1, MAX_PATHS);
    let nSamples = clamp(u.samples, 1, MAX_SAMPLES);
    var acc = vec3f(0.0);
    var wsum = vec3f(0.0);
    let absorb = u.absorption * (1.0 - u.tint);
    for (var i = 0; i < MAX_SAMPLES; i++) {
        if (i >= nSamples) {
            break;
        }
        let ts = clamp((f32(i) + 0.5 + jit) / f32(nSamples), 0.0, 1.0);
        let x = ts * f32(nPaths) - 0.5;
        let a = clamp(i32(floor(x)), 0, max(nPaths - 2, 0));
        let b = min(a + 1, nPaths - 1);
        var f = x - f32(a);
        // Paths that left through different faces can't be blended:
        // snap to the nearest one.
        if (a == b || L.exN[a] != L.exN[b] || dot(L.exDir[a], L.exDir[b]) < 0.9) {
            f = step(0.5, f);
        }
        let p = mix(L.exPos[a], L.exPos[b], f);
        let d = normalize(mix(L.exDir[a], L.exDir[b], f));
        let fw = max(mix(fwP[a], fwP[b], f), 0.0);
        let sw = select(spectral(ts), vec3f(1.0), nSamples == 1);
        let len = mix(L.exLen[a], L.exLen[b], clamp(f, 0.0, 1.0));
        let w = mix(L.exW[a], L.exW[b], clamp(f, 0.0, 1.0));
        acc += sw * radiance(p, d, u.frost, fw) * w * exp(-absorb * len);
        wsum += sw;
    }
    return col + acc / max(wsum, vec3f(1e-4));
}

@fragment
fn main(@location(0) uv: vec2f, @builtin(position) pos: vec4f) -> @location(0) vec4f {
    // The camera works in output px from the bottom-left.
    let px = vec2f(uv.x, 1.0 - uv.y) * u.bufferPx;
    let rdV = normalize(vec3f((px - u.principalPx) / u.focalPx, -1.0));
    let roV = vec3f(u.eye, u.camDist);
    // viewRot maps object to view; its transpose maps back.
    let ro = roV * u.viewRot;
    let rd = rdV * u.viewRot;

    let missFw = length(fwidth(backdropHit(roV, rdV).xy));
    var miss = vec3f(0.0);
    var missA = 0.0;
    if (u.backdropVisible > 0.5) {
        miss = radiance(roV, rdV, 0.0, missFw) * step(0.5, f32(u.backdropMode));
        missA = select(1.0, 0.0, u.backdropMode == 0);
    }

    let tb = boundsHit(ro, rd);
    let inBox = !(tb.x > tb.y || tb.y < 0.0);
    var outerCount = 0.0;
    var innerCount = 0.0;
    var t = max(tb.x, 0.0);
    // Radius of the pixel's cone per unit of distance.
    let cone = u.pixelSize / u.focalPx;
    // Front to back: what is left to cover, and the colour so far. A ray
    // that grazes an edge covers part of the pixel with it and goes on
    // to what is behind, so edges are antialiased by their coverage.
    var remain = 1.0;
    // Up to two layers: their surface points and weights.
    var layerP: array<vec3f, 2>;
    var layerW: array<f32, 2>;
    var layers = 0;
    var leaving = false;
    for (var i = 0; i < OUTER_STEPS && inBox; i++) {
        var s = sdf3(ro + rd * t);
        outerCount += 1.0;
        let r = t * cone;
        let zone = max(HIT, r);
        if (leaving) {
            // Step away from the edge that was just grazed.
            if (s.x > zone) {
                leaving = false;
            }
            t += max(s.x * u.stepScale, 3.0 * r);
        } else if (s.x < zone) {
            // Near the surface. Step to where the ray would cross its
            // tangent plane: a ray that hits gets there, one that
            // grazes a convex edge ends up moving away from it.
            var k = s.x / r;
            var solid = false;
            for (var j = 0; j < 6; j++) {
                if (s.x < 0.15 * r) {
                    solid = true;
                    break;
                }
                let c = dot(rd, s.yzw);
                if (c > -0.02) {
                    break;
                }
                t += min(s.x / -c * u.stepScale, 0.05);
                s = sdf3(ro + rd * t);
                outerCount += 1.0;
                k = min(k, s.x / (t * cone));
            }
            let cov = select(clamp(1.0 - k, 0.0, 1.0), 1.0, solid);
            if (cov > 0.0) {
                // Onto the surface: the march stops anywhere near it,
                // which would show as contour lines once refracted.
                var p0 = ro + rd * t;
                if (solid) {
                    p0 += rd * clamp(s.x / max(-dot(rd, s.yzw), 0.1), -HIT * 4.0, HIT * 4.0);
                } else {
                    p0 -= s.yzw * s.x;
                }
                layerP[min(layers, 1)] = p0;
                layerW[min(layers, 1)] = remain * cov;
                remain *= 1.0 - cov;
                layers++;
            }
            if (solid || layers >= 2 || remain < 0.02) {
                break;
            }
            leaving = true;
            t += max(s.x * u.stepScale, 3.0 * r);
        } else {
            t += s.x * u.stepScale;
        }
        if (t > tb.y) {
            break;
        }
    }

    // The jitter of the spectrum hashes the pixel, counted from the
    // bottom as before.
    let jit = (hash12(vec2f(pos.x, u.sceneHeight - pos.y)) - 0.5) * u.jitter;
    let layerA = select(1.0, 0.0, u.backdropMode == 0);
    var acc = remain * vec4f(miss, missA);
    // Each layer is traced and shaded where it is. The footprints of its
    // rays on the backdrop take fwidth, so they run on every pixel.
    let nPaths = clamp(u.paths, 1, MAX_PATHS);
    for (var k = 0; k < 2; k++) {
        let here = layers > k;
        var L: Layer;
        if (here) {
            L = trace(layerP[k], rd, &innerCount);
        }
        let fwR = length(fwidth(backdropHit(u.viewRot * L.p0, u.viewRot * reflect(rd, L.n0)).xy));
        var fwP: array<f32, MAX_PATHS>;
        for (var m = 0; m < MAX_PATHS; m++) {
            if (m >= nPaths) {
                break;
            }
            fwP[m] = length(fwidth(backdropHit(L.exPos[m], L.exDir[m]).xy));
        }
        if (here) {
            acc += layerW[k] * vec4f(shade(L, rd, fwR, fwP, jit), layerA);
        }
    }
    if (u.debugView != 0) {
        if (!inBox) {
            return heat(0.0);
        }
        return heat(
            select(0.0, outerCount, u.debugView != 2)
                + select(0.0, innerCount, u.debugView != 1)
        );
    }
    if (!inBox) {
        return vec4f(miss, missA);
    }
    return acc;
}
`;
}

const KINDS = [0, 1, 2, 3, 4, IMAGE_MODE];

export const glslChunks = true;

/** Every shader GlassEffect can draw with, by {@link glassKey}. Each is built when first read. */
export const wgsl: Record<string, string> = {};
for (const kind of KINDS) {
    let code: string | undefined;
    Object.defineProperty(wgsl, glassKey(kind), {
        enumerable: true,
        get: () => {
            code ??= glass(kind);
            return code;
        },
    });
}
