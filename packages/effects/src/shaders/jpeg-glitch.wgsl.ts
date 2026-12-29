const OUTSIDE = /* wgsl */ `
fn outside(uv: vec2f) -> bool {
    return any(uv < vec2f(0.0)) || any(uv > vec2f(1.0));
}
`;

export const wgsl = {
    // The live source, until the first glitch is ready. src is premultiplied.
    passthrough: /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var srcSampler: sampler;
${OUTSIDE}
@fragment
fn main(
    @location(1) uvContent: vec2f,
    @location(2) uvSrc: vec2f,
) -> @location(0) vec4f {
    let c = textureSample(src, srcSampler, uvSrc);
    return select(c, vec4f(0.0), outside(uvContent));
}
`,

    // The decoded glitch (element-sized, upright), premultiplied for the canvas blend.
    output: /* wgsl */ `
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var texSampler: sampler;
${OUTSIDE}
@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let c = textureSample(tex, texSampler, uvContent);
    return select(vec4f(c.rgb * c.a, c.a), vec4f(0.0), outside(uvContent));
}
`,
};
