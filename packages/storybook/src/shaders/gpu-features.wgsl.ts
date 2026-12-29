// WGSL sources of the "Effect GPU Features" stories.
// The GLSL next to it is made by `pnpm --filter @vfx-js/storybook gen:glsl`.

export const NEAR = 1;
export const FAR = 7;

const f = (v: number) => v.toFixed(1);

// Bars that cross each other, lit, in a perspective camera at z = 4.
const bars = /* wgsl */ `
struct Uniforms { time: f32, aspect: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;

struct VertexOut {
    @builtin(position) position: vec4f,
    @location(0) normal: vec3f,
    @location(1) hue: f32,
};

fn rotateX(a: f32) -> mat3x3f {
    let c = cos(a);
    let s = sin(a);
    return mat3x3f(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c);
}

fn rotateY(a: f32) -> mat3x3f {
    let c = cos(a);
    let s = sin(a);
    return mat3x3f(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
}

@vertex
fn vs(@location(0) position: vec3f, @location(1) normal: vec3f, @location(2) bar: vec4f) -> VertexOut {
    let local = rotateY(bar.x) * rotateX(0.6 * sin(u.time + bar.x));
    let world = rotateX(1.0) * rotateY(u.time * 0.4);
    let p = world * (local * (position * vec3f(0.12, 0.12, 1.5)) + vec3f(0.0, bar.y, 0.0));
    var out: VertexOut;
    out.normal = world * local * normal;
    out.hue = bar.z;
    // Clip z runs 0 at the near plane to 1 at the far plane.
    let z = p.z - 4.0;
    let near = ${f(NEAR)};
    let far = ${f(FAR)};
    out.position = vec4f(p.x * 2.0 / u.aspect, p.y * 2.0, z * far / (near - far) + far * near / (near - far), -z);
    return out;
}

@fragment
fn fs(in: VertexOut) -> @location(0) vec4f {
    let base = 0.5 + 0.5 * cos(6.2832 * (in.hue + vec3f(0.0, 0.33, 0.67)));
    let light = 0.3 + 0.7 * max(dot(normalize(in.normal), normalize(vec3f(0.4, 0.8, 0.6))), 0.0);
    return vec4f(base * light, 1.0);
}
`;

// Depth as linear distance from the camera, near is white.
const depthView = /* wgsl */ `
@group(0) @binding(0) var depthTexture: texture_2d<f32>;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let size = vec2f(textureDimensions(depthTexture));
    let d = textureLoad(depthTexture, vec2i(min(uv * size, size - 1.0)), 0).r;
    let near = ${f(NEAR)};
    let far = ${f(FAR)};
    let linear = near * far / (far - d * (far - near));
    return vec4f(vec3f(1.0 - (linear - near) / (far - near)), 1.0);
}
`;

const fade = /* wgsl */ `
@group(0) @binding(0) var previous: texture_2d<f32>;
@group(0) @binding(1) var previousSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    return textureSample(previous, previousSampler, uv) * 0.92;
}
`;

// An asymmetric shape: front faces show the image tinted green, back faces red.
const shape = /* wgsl */ `
struct Uniforms { angle: f32, aspect: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

struct VertexOut {
    @builtin(position) position: vec4f,
    @location(0) texCoord: vec2f,
};

@vertex
fn vs(@location(0) corner: vec2f) -> VertexOut {
    let c = cos(u.angle);
    let s = sin(u.angle);
    let p = vec2f(c * corner.x - s * corner.y, s * corner.x + c * corner.y);
    var out: VertexOut;
    out.position = vec4f(p.x / u.aspect, p.y, 0.5, 1.0);
    out.texCoord = vec2f(corner.x * 0.5 + 0.5, 0.5 - corner.y * 0.5);
    return out;
}

@fragment
fn fs(in: VertexOut, @builtin(front_facing) front: bool) -> @location(0) vec4f {
    let c = textureSample(src, srcSampler, in.texCoord);
    let tint = select(vec3f(1.0, 0.15, 0.15), vec3f(0.2, 1.0, 0.4), front);
    return vec4f(mix(c.rgb, tint, 0.5), 1.0);
}
`;

// Flat color at clip-space positions: points, lines and MSAA edges.
const solid = /* wgsl */ `
struct Uniforms { color: vec4f };
@group(0) @binding(0) var<uniform> u: Uniforms;

@vertex
fn vs(@location(0) position: vec2f) -> @builtin(position) vec4f {
    return vec4f(position, 0.0, 1.0);
}

@fragment
fn fs() -> @location(0) vec4f {
    return u.color;
}
`;

// One pass, two targets: the image and its negative.
const split = /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;

struct Out {
    @location(0) color: vec4f,
    @location(1) negative: vec4f,
};

@fragment
fn main(@location(2) uvSrc: vec2f) -> Out {
    let c = textureSample(src, srcSampler, uvSrc);
    return Out(c, vec4f((1.0 - c.rgb) * c.a, c.a));
}
`;

const sideBySide = /* wgsl */ `
@group(0) @binding(0) var first: texture_2d<f32>;
@group(0) @binding(1) var firstSampler: sampler;
@group(0) @binding(2) var second: texture_2d<f32>;
@group(0) @binding(3) var secondSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let a = textureSample(first, firstSampler, uv);
    let b = textureSample(second, secondSampler, uv);
    return select(b, a, uv.x < 0.5);
}
`;

// Left: level 0. Right: level \`lod\`. Bottom: explicit gradients.
const mipSplit = /* wgsl */ `
struct Uniforms { lod: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var mip: texture_2d<f32>;
@group(0) @binding(2) var mipSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let level = select(u.lod, 0.0, uv.x < 0.5);
    let byLevel = textureSampleLevel(mip, mipSampler, uv, level);
    let g = exp2(level) / vec2f(textureDimensions(mip));
    let byGrad = textureSampleGrad(mip, mipSampler, uv, vec2f(g.x, 0.0), vec2f(0.0, g.y));
    var c = select(byLevel, byGrad, uv.y > 0.7);
    if (abs(uv.x - 0.5) < 0.002 || abs(uv.y - 0.7) < 0.002) {
        c = vec4f(1.0, 0.0, 0.0, 1.0);
    }
    return c;
}
`;

// Top: a 4 x 3 rgba8 grid read with textureLoad. Middle: a 2 x 2 float ramp, filtered.
// Bottom: a palette with its own mip levels, level 0 on the left and level 2 on the right.
const dataGrid = /* wgsl */ `
@group(0) @binding(0) var cells: texture_2d<f32>;
@group(0) @binding(1) var ramp: texture_2d<f32>;
@group(0) @binding(2) var rampSampler: sampler;
@group(0) @binding(3) var palette: texture_2d<f32>;
@group(0) @binding(4) var paletteSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let size = vec2f(textureDimensions(cells));
    let top = uv.y / 0.6;
    let cell = textureLoad(cells, vec2i(min(vec2f(uv.x, top) * size, size - 1.0)), 0);
    let r = textureSample(ramp, rampSampler, vec2f(uv.x, (uv.y - 0.6) / 0.2));
    let p = textureSampleLevel(palette, paletteSampler, vec2f(uv.x, 0.5), select(2.0, 0.0, uv.x < 0.5));
    return select(select(p, r, uv.y < 0.8), cell, uv.y < 0.6);
}
`;

export const wgsl = {
    bars,
    depthView,
    fade,
    shape,
    solid,
    split,
    sideBySide,
    mipSplit,
    dataGrid,
};
