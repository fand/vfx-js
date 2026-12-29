import { yUpWgsl } from "./_common.wgsl.js";

// cellOf returns the point relative to its tile center, then the center.
// cellDist is 0.5 on the tile edge.
const HEX = /* wgsl */ `
const HEX = vec2f(1.0, 1.7320508);

fn cellOf(g: vec2f) -> vec4f {
    let ids = floor(vec4f(g, g - vec2f(0.5, 1.0)) / HEX.xyxy) + 0.5;
    let a = g - ids.xy * HEX;
    let b = g - (ids.zw + 0.5) * HEX;
    let local = select(b, a, dot(a, a) < dot(b, b));
    return vec4f(local, g - local);
}

fn cellDist(q: vec2f) -> f32 {
    let p = abs(q);
    return max(dot(p, vec2f(0.5, 0.8660254)), p.x);
}
`;

const SQUARE = /* wgsl */ `
fn cellOf(g: vec2f) -> vec4f {
    let center = floor(g) + 0.5;
    return vec4f(g - center, center);
}

fn cellDist(q: vec2f) -> f32 {
    let p = abs(q);
    return max(p.x, p.y);
}
`;

const tileWgsl = (shape: string) =>
    yUpWgsl(
        /* wgsl */ `
const SPREAD = 0.6;
// Shadow offset and blur at full lift, in tiles.
const SHADOW_OFFSET = vec2f(0.05, -0.08);
const SHADOW_BLUR = 0.12;
${shape}
fn transitionYUp(uv: vec2f, t: f32) -> vec4f {
    // A container overflow must not show tiles outside the element.
    if (!inRange(uv)) {
        return vec4f(0.0);
    }
    // Grid in tile units, centered on the element.
    let tilePx = max(u.resolution.x, u.resolution.y) / u.count;
    let extent = u.resolution * 0.5 / tilePx;
    let cell = cellOf((uv - 0.5) * u.resolution / tilePx);
    let local = cell.xy;
    let center = cell.zw;

    // Delay of this tile, in [0, 1]. The extent is half the grid size, in tiles.
    var d: f32;
    if (all(u.sweep == vec2f(0.0))) {
        d = length(center) / length(extent);
    } else {
        d = 0.5 + dot(center / (extent * 2.0), u.sweep);
    }
    d = clamp(d, 0.0, 1.0);
    let scale = 1.0 - smoothstep(0.0, 1.0, clamp((t - d * SPREAD) / (1.0 - SPREAD), 0.0, 1.0));
    // Distance outside the shrunk tile, in pixels.
    let edge = (cellDist(local) - 0.5 * scale) * tilePx;
    let inside = 1.0 - smoothstep(0.0, 1.0, edge);
    var toColor = toYUp(uv);
    if (scale <= 0.0) {
        return toColor;
    }

    // The tile lifts as it shrinks, so its shadow moves away and softens.
    let lift = 1.0 - scale;
    let blur = SHADOW_BLUR * lift * tilePx + 1.0;
    let shadowEdge = (cellDist(local - SHADOW_OFFSET * lift) - 0.5 * scale) * tilePx;
    let shade = u.shadow * smoothstep(0.0, 0.2, lift) * (1.0 - smoothstep(-blur, blur, shadowEdge));
    toColor = vec4f(toColor.rgb * (1.0 - shade), max(toColor.a, shade));
    if (inside <= 0.0) {
        return toColor;
    }

    let fromColor = fromYUp((center + local / scale) * tilePx / u.resolution + 0.5) * inside;
    return fromColor + toColor * (1.0 - fromColor.a);
}
`,
        // A zero sweep spreads out in rings; otherwise the side the sweep moves toward, y up.
        { uniforms: "count: f32, shadow: f32, sweep: vec2f," },
    );

// The shape changes the shader, so each one is its own.
export const wgsl = {
    hex: tileWgsl(HEX),
    square: tileWgsl(SQUARE),
};
