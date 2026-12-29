/**
 * Vertex stage for user fragment shaders: a fullscreen quad.
 * Varyings have y = 0 at the top, like `@builtin(position)`:
 *   - `uv` runs 0..1 over the viewport (the whole destination buffer).
 *   - `uvContent` runs 0..1 over the element; outside it is the pad.
 *   - `uvSrc` runs 0..1 over the source buffer.
 * Group 1 belongs to the library. The shader path passes identity rects.
 * @internal
 */
export const WGSL_VERTEX = /* wgsl */ `
struct VertexOut {
    @builtin(position) position: vec4f,
    @location(0) uv: vec2f,
    @location(1) uvContent: vec2f,
    @location(2) uvSrc: vec2f,
};

struct VertexInput {
    contentRectUv: vec4f,
    srcRectUv: vec4f,
    // Scale (xy) and offset (zw) in clip space, for a viewport clipped to the target.
    quad: vec4f,
};

@group(1) @binding(0) var<uniform> vertexInput: VertexInput;

@vertex
fn main(@builtin(vertex_index) i: u32) -> VertexOut {
    var corners = array<vec2f, 6>(
        vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(-1.0, 1.0),
        vec2f(-1.0, 1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0),
    );
    let p = corners[i];
    let content = vertexInput.contentRectUv;
    let src = vertexInput.srcRectUv;
    var out: VertexOut;
    out.position = vec4f(p * vertexInput.quad.xy + vertexInput.quad.zw, 0.0, 1.0);
    out.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
    out.uvContent = (out.uv - content.xy) / content.zw;
    out.uvSrc = src.xy + out.uvContent * src.zw;
    return out;
}
`;

/** Bytes of the vertex stage's group 1 uniform. @internal */
export const WGSL_VERTEX_INPUT_SIZE = 48;

/**
 * WGSL twin of `COPY_FRAGMENT_SHADER`.
 * @internal
 */
export const WGSL_COPY_FRAGMENT = /* wgsl */ `
struct Uniforms {
    offset: vec2f,
    resolution: vec2f,
};

@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

@fragment
fn main(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let uv = (position.xy - u.offset) / u.resolution;
    let color = textureSample(src, srcSampler, uv);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        discard;
    }
    return color;
}
`;

/**
 * Copy for `ctx.blit()`: samples `uvSrc`, transparent outside the source.
 * @internal
 */
export const WGSL_BLIT_FRAGMENT = /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;

@fragment
fn main(@location(2) uvSrc: vec2f) -> @location(0) vec4f {
    let color = textureSample(src, srcSampler, uvSrc);
    let inside = all(uvSrc >= vec2f(0.0)) && all(uvSrc <= vec2f(1.0));
    return select(vec4f(0.0), color, inside);
}
`;

/**
 * Copy over the whole destination, for an effect chain with no stage.
 * @internal
 */
export const WGSL_PASSTHROUGH_FRAGMENT = /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    return textureSample(src, srcSampler, uv);
}
`;

/**
 * Writes transparent black, for clearing part of a target.
 * @internal
 */
export const WGSL_CLEAR_FRAGMENT = /* wgsl */ `
@fragment
fn main() -> @location(0) vec4f {
    return vec4f(0.0);
}
`;

const FULLSCREEN_TRIANGLE = /* wgsl */ `
struct FullscreenOut {
    @builtin(position) position: vec4f,
    @location(0) uv: vec2f,
};

@vertex
fn vs(@builtin(vertex_index) i: u32) -> FullscreenOut {
    let uv = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
    return FullscreenOut(vec4f(uv * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), 0.0, 1.0), uv);
}
`;

/**
 * Downsamples one mip level into the next.
 * @internal
 */
export const WGSL_MIP_BLIT = /* wgsl */ `${FULLSCREEN_TRIANGLE}
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;

@fragment
fn fs(in: FullscreenOut) -> @location(0) vec4f {
    return textureSampleLevel(src, srcSampler, in.uv, 0.0);
}
`;

/**
 * Copies sample 0 of a multisampled depth texture, as a WebGL depth blit does.
 * @internal
 */
export const WGSL_DEPTH_RESOLVE = /* wgsl */ `${FULLSCREEN_TRIANGLE}
@group(0) @binding(0) var depthSamples: texture_depth_multisampled_2d;

@fragment
fn fs(in: FullscreenOut) -> @builtin(frag_depth) f32 {
    return textureLoad(depthSamples, vec2i(in.position.xy), 0);
}
`;

/**
 * Writes the resolved color into every sample of a multisampled target.
 * @internal
 */
export const WGSL_MSAA_RESTORE = /* wgsl */ `${FULLSCREEN_TRIANGLE}
@group(0) @binding(0) var resolved: texture_2d<f32>;

@fragment
fn fs(in: FullscreenOut) -> @location(0) vec4f {
    return textureLoad(resolved, vec2i(in.position.xy), 0);
}
`;
