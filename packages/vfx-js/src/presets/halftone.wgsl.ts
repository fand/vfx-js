import { presetModule } from "./_common.wgsl.js";

export const wgsl = {
    halftone: presetModule(
        "",
        /* wgsl */ `
// Halftone Effect by zoidberg
// https://www.interactiveshaderformat.com/sketches/234

const gridSize = 10.0;
const dotSize = 0.7;
const smoothing = 0.15;
const gridRot = array<f32, 3>(15.0, 45.0, 75.0);
// One left, up, right and down: the dots next to the nearest one may overlap it.
const originOffsets = array<vec2f, 4>(
    vec2f(-1.0, 0.0),
    vec2f(0.0, 1.0),
    vec2f(1.0, 0.0),
    vec2f(0.0, -1.0),
);

// Coverage of a dot at \`dotLoc\` (px from the element's bottom-left corner).
fn dotCoverage(fragCoord: vec2f, dotLoc: vec2f, channel: i32, radiusScale: f32) -> f32 {
    // Dots centred on the element's edge (45° grid) count as inside: 1/100 px beats rounding.
    let inside = all(dotLoc >= vec2f(-0.01)) && all(dotLoc <= u.resolution + 0.01);
    if (u.autoCrop != 0u && !inside) {
        return 0.0;
    }
    let amount = sampleSrc(dotLoc / u.resolution)[channel];
    let radius = amount * radiusScale;
    let dist = distance(fragCoord, dotLoc);
    if (dist < radius) {
        return smoothstep(radius, radius - radius * smoothing, dist);
    }
    return 0.0;
}

@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let fragCoord = fragCoordAt(position);

    // Each channel is a grid of dots, rotated by its own angle.
    var rgbAmounts = vec3f(0.0);
    for (var i = 0; i < 3; i++) {
        let rotRad = radians(gridRot[i]);
        let ccTrans = mat2x2f(vec2f(cos(rotRad), sin(rotRad)), vec2f(-1.0 * sin(rotRad), cos(rotRad)));
        let cTrans = mat2x2f(vec2f(cos(rotRad), -1.0 * sin(rotRad)), vec2f(sin(rotRad), cos(rotRad)));

        // The nearest dot, in grid coordinates.
        let gridFragLoc = cTrans * fragCoord;
        let gridOriginLoc = vec2f(floor(gridFragLoc.x / gridSize), floor(gridFragLoc.y / gridSize));

        let gridDotLoc = vec2f(gridOriginLoc.x * gridSize, gridOriginLoc.y * gridSize) + vec2f(gridSize / 2.0);
        rgbAmounts[i] += dotCoverage(fragCoord, ccTrans * gridDotLoc, i, gridSize * dotSize);

        for (var j = 0; j < 4; j++) {
            let offset = originOffsets[j];
            let nextDotLoc = vec2f((gridOriginLoc.x + offset.x) * gridSize, (gridOriginLoc.y + offset.y) * gridSize) + vec2f(gridSize / 2.0);
            rgbAmounts[i] += dotCoverage(fragCoord, ccTrans * nextDotLoc, i, gridSize * 1.50 / 2.0);
        }
    }

    let original = readTex(uvAt(position));
    let alpha = step(0.1, rgbAmounts[0] + rgbAmounts[1] + rgbAmounts[2] + original.a);
    return vec4f(rgbAmounts[0], rgbAmounts[1], rgbAmounts[2], alpha);
}
`,
    ),
};
