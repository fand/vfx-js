// Two-tone gradient map driven by source luminance, with an animated
// cycle. Ported from the `duotone` shader preset.
// Zero-runtime-dep effect — imports ONLY types from @vfx-js/core.
import type { Effect, EffectContext } from "@vfx-js/core";

/** RGBA colour, each channel in [0, 1]. */
export type Rgba = [number, number, number, number];

const FRAG_DUOTONE = `#version 300 es
precision highp float;
in vec2 uvContent;
out vec4 outColor;
uniform sampler2D src;
uniform vec4 srcRectUv;
uniform float time;
uniform vec4 color1;
uniform vec4 color2;
uniform float speed;

vec4 readTex(vec2 c) {
    if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0) return vec4(0.0);
    return texture(src, srcRectUv.xy + c * srcRectUv.zw);
}

void main (void) {
    vec4 color = readTex(uvContent);

    vec3 rgb = color.a > 0.0 ? color.rgb / color.a : vec3(0.0);
    float gray = dot(rgb, vec3(0.2, 0.7, 0.08));
    float t = mod(gray * 2.0 + time * speed, 2.0);

    if (t < 1.) {
        outColor = mix(color1, color2, fract(t));
    } else {
        outColor = mix(color2, color1, fract(t));
    }

    outColor *= color.a;
}
`;

const WGSL_DUOTONE = /* wgsl */ `
struct Uniforms {
    srcRectUv: vec4f,
    color1: vec4f,
    color2: vec4f,
    time: f32,
    speed: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

fn readTex(c: vec2f) -> vec4f {
    let color = textureSample(src, srcSampler, u.srcRectUv.xy + c * u.srcRectUv.zw);
    let inside = all(c >= vec2f(0.0)) && all(c <= vec2f(1.0));
    return select(vec4f(0.0), color, inside);
}

@fragment
fn main(@location(1) uvContent: vec2f) -> @location(0) vec4f {
    let color = readTex(uvContent);

    let rgb = select(vec3f(0.0), color.rgb / color.a, color.a > 0.0);
    let gray = dot(rgb, vec3f(0.2, 0.7, 0.08));
    let x = gray * 2.0 + u.time * u.speed;
    let t = x - 2.0 * floor(x / 2.0);

    var out: vec4f;
    if (t < 1.0) {
        out = mix(u.color1, u.color2, fract(t));
    } else {
        out = mix(u.color2, u.color1, fract(t));
    }
    return out * color.a;
}
`;

export type DuotoneParams = {
    /** First tone (shadows). */
    color1: Rgba;
    /** Second tone (highlights). */
    color2: Rgba;
    /** Gradient cycling speed. `0` keeps the mapping static. */
    speed: number;
};

const DEFAULT_PARAMS: DuotoneParams = {
    color1: [1, 0, 0, 1],
    color2: [0, 0, 1, 1],
    speed: 0.2,
};

export class DuotoneEffect implements Effect {
    params: DuotoneParams;

    constructor(initial: Partial<DuotoneParams> = {}) {
        this.params = { ...DEFAULT_PARAMS, ...initial };
    }

    setParams(updates: Partial<DuotoneParams>): void {
        Object.assign(this.params, updates);
    }

    init(ctx: EffectContext): void {
        ctx.prepare({ frag: FRAG_DUOTONE, wgsl: WGSL_DUOTONE });
    }

    render(ctx: EffectContext): void {
        ctx.draw({
            frag: FRAG_DUOTONE,
            wgsl: WGSL_DUOTONE,
            uniforms: {
                src: ctx.src,
                time: ctx.time,
                color1: this.params.color1,
                color2: this.params.color2,
                speed: this.params.speed,
            },
            target: ctx.target,
        });
    }
}
