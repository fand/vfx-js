export const wgsl = {
    patternRefraction: /* wgsl */ `
const TAU = 6.28318530718;

struct Uniforms {
    srcRectUv: vec4f,
    center: vec2f,
    pattern: i32,
    edgeWrap: i32,
    strength: f32,
    smoothness: f32,
    frost: f32,
    dispersion: f32,
    stripWidth: f32,
    angle: f32,
    aspect: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn rot2d(a: f32) -> mat2x2f {
    let c = cos(a);
    let s = sin(a);
    return mat2x2f(c, -s, s, c);
}

fn hash12(p: vec2f) -> f32 {
    var p3 = fract(vec3f(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// Smooth value noise: bilinear-interpolated lattice hash.
fn valueNoise(p: vec2f) -> f32 {
    let i = floor(p);
    let f = fract(p);
    let w = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash12(i), hash12(i + vec2f(1.0, 0.0)), w.x),
        mix(hash12(i + vec2f(0.0, 1.0)), hash12(i + vec2f(1.0, 1.0)), w.x),
        w.y
    );
}

// Edge sampling for out-of-range coordinates. uvIn is y-up.
fn readTexWrap(uvIn: vec2f) -> vec4f {
    var uv = uvIn;
    var inside = true;
    if (u.edgeWrap == 0) {
        inside = all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0));
    } else if (u.edgeWrap == 1) {
        uv = clamp(uv, vec2f(0.0), vec2f(1.0));
    } else if (u.edgeWrap == 2) {
        uv = fract(uv);
    } else {
        let m = uv - 2.0 * floor(uv / 2.0);
        uv = mix(m, 2.0 - m, step(vec2f(1.0), m));
    }
    let st = u.srcRectUv.xy + vec2f(uv.x, 1.0 - uv.y) * u.srcRectUv.zw;
    let color = textureSampleLevel(src, srcSampler, st, 0.0);
    return select(vec4f(0.0), color, inside);
}

// Sample coordinate after the pattern displacement. stGrid fixes the pattern
// geometry (same for every channel); stDisp scales the displacement and is
// varied per channel to get dispersion, so RGB shifts within a strip while the
// strip boundaries stay aligned.
fn patternSample(uv: vec2f, stGrid: f32, stDisp: f32) -> vec2f {
    var q = rot2d(-radians(u.angle)) * (uv - u.center);
    let count = 1.0 / u.stripWidth;

    if (u.pattern == 2) {
        // Circular: shrink the content inside each grid circle toward the
        // circle's own center. aspect keeps the cells square so circles stay
        // round on any element shape.
        let qa = vec2f(q.x * u.aspect, q.y);
        let g = qa * count;
        let cl = fract(g) - 0.5;
        let r = length(cl);
        let edge = r * 2.0;
        var taper = step(edge, 1.0);
        if (u.smoothness > 0.0) {
            taper = 1.0 - smoothstep(1.0 - u.smoothness, 1.0, edge);
        }
        let mask = select(0.0, taper, r < 0.5);
        // Push the sample out from the circle center so a wider area maps in.
        let offset = vec2f(cl.x / u.aspect, cl.y) / count;
        q += offset * stDisp * mask;
        return rot2d(radians(u.angle)) * q + u.center;
    }

    // Lenticular: displace each strip's sample by its position within the
    // strip. n runs -1..1 across the strip. smoothness=0 keeps the interior
    // flat and spikes at the boundary (a jump, drawn as a tail); smoothness=1
    // is a sine: zero at the boundary, smooth wave that folds at the edges.
    var gx = q.x;
    let bendPhase = (q.y + 0.5) * TAU / (5.0 * u.stripWidth);
    if (u.pattern == 1) {
        // Waves: bend the lens grid along y. Frequency scales with 1/stripWidth.
        gx += sin(bendPhase) * stGrid * 0.5 * u.stripWidth;
    }
    let n = fract(gx * count) * 2.0 - 1.0;
    let sharp = sign(n) * pow(abs(n), 8.0);
    var soft = sin(n * TAU * 0.5);
    // Waves: keep the bend near the strip boundary so the interior stays flat
    // and adjacent strips join up; raising smoothness widens the connection.
    if (u.pattern == 1) {
        soft *= n * n;
    }
    let shape = mix(sharp, soft, u.smoothness);
    let disp = 0.3 * u.stripWidth * stDisp * shape;
    q.x += disp;
    if (u.pattern == 1) {
        // Refraction follows the bent grid: y shift = x shift times the grid's
        // slope along y, so where the bend rises the sample tilts up-right.
        q.y += disp * cos(bendPhase) * stGrid * 0.5 * TAU / 5.0;
    }
    return rot2d(radians(u.angle)) * q + u.center;
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    // Work y-up so center, angle, the wave bend and the frost noise keep
    // their meaning.
    let uv = vec2f(uvContent.x, 1.0 - uvContent.y);
    var uvR = patternSample(uv, u.strength, u.strength * (1.0 + u.dispersion));
    var uvG = patternSample(uv, u.strength, u.strength);
    var uvB = patternSample(uv, u.strength, u.strength * (1.0 - u.dispersion));

    if (u.frost > 0.0) {
        // Frost: jitter the sample with value noise for a frosted-glass blur.
        let j = (vec2f(
            valueNoise(uv * 1024.0),
            valueNoise(uv * 1024.0 + 19.0)
        ) - 0.5) * u.frost * 0.05;
        uvR += j;
        uvG += j;
        uvB += j;
    }

    let cg = readTexWrap(uvG);
    return vec4f(readTexWrap(uvR).r, cg.g, readTexWrap(uvB).b, cg.a);
}
`,
};
