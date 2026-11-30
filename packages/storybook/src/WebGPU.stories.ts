import type { Meta, StoryObj } from "@storybook/html-vite";
import type { VFXPass } from "@vfx-js/core";
import Jellyfish from "./assets/jellyfish.webp";
import Logo from "./assets/logo-640w-20p.svg";
import { initVFX } from "./utils";
import "./preset.css";

// Each story has GLSL and WGSL, so `backend` switches between the two.
// WGSL has y = 0 at the top and GLSL at the bottom, so the WGSL flips y
// where the picture depends on it. Both backends must draw the same image.
type Args = {
    backend: "webgpu" | "webgl";
    /** Omit for `devicePixelRatio`. */
    pixelRatio?: number;
};

export default {
    title: "WebGPU",
    parameters: { layout: "fullscreen" },
    args: { backend: "webgpu" },
    argTypes: {
        backend: { control: "inline-radio", options: ["webgpu", "webgl"] },
    },
} satisfies Meta<Args>;

type Story = StoryObj<Args>;

const GLSL_HEADER = `
precision highp float;
uniform vec2 resolution;
uniform vec2 offset;
uniform vec2 mouse;
uniform float time;
uniform sampler2D src;
out vec4 outColor;
`;

const WGSL_HEADER = `
struct Uniforms {
    resolution: vec2f,
    offset: vec2f,
    mouse: vec2f,
    time: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
`;

/** A pass from GLSL and WGSL bodies that share the headers above. */
function pass(glsl: string, wgsl: string, opts: Partial<VFXPass> = {}) {
    return {
        ...opts,
        frag: `${GLSL_HEADER}\n${glsl}`,
        wgsl: `${WGSL_HEADER}\n${wgsl}`,
    } satisfies VFXPass;
}

// Green grows upward, and a red mark sits in the top-left corner.
const gradient = pass(
    `void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    vec4 img = texture(src, uv);
    vec4 c = vec4(uv, sin(time) * .5 + .5, 1);
    if (uv.x < .15 && uv.y > .85) c = vec4(1, 0, 0, 1);
    outColor = mix(img, c, .5) * img.a;
}`,
    `@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let uv = (pos.xy - u.offset) / u.resolution;
    let img = textureSample(src, srcSampler, uv);
    var c = vec4f(uv.x, 1.0 - uv.y, sin(u.time) * 0.5 + 0.5, 1.0);
    if (uv.x < 0.15 && uv.y < 0.15) { c = vec4f(1.0, 0.0, 0.0, 1.0); }
    return mix(img, c, 0.5) * img.a;
}`,
);

const rgbShift = pass(
    `void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    vec2 d = vec2(0.01 * sin(time * 2.), 0);
    vec4 r = texture(src, uv + d);
    vec4 g = texture(src, uv);
    vec4 b = texture(src, uv - d);
    outColor = vec4(r.r, g.g, b.b, (r.a + g.a + b.a) / 3.);
}`,
    `@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let uv = (pos.xy - u.offset) / u.resolution;
    let d = vec2f(0.01 * sin(u.time * 2.0), 0.0);
    let r = textureSample(src, srcSampler, uv + d);
    let g = textureSample(src, srcSampler, uv);
    let b = textureSample(src, srcSampler, uv - d);
    return vec4f(r.r, g.g, b.b, (r.a + g.a + b.a) / 3.0);
}`,
);

function addImage(src = Jellyfish): HTMLImageElement {
    const img = document.createElement("img");
    img.src = src;
    return img;
}

export const ImageShader: Story = {
    render: ({ backend, pixelRatio }) => {
        const img = addImage();
        initVFX({ backend, pixelRatio }).add(img, { shader: [gradient] });
        return img;
    },
};

export const LogoShader: Story = {
    render: ({ backend, pixelRatio }) => {
        const img = addImage(Logo);
        initVFX({ backend, pixelRatio }).add(img, { shader: [gradient] });
        return img;
    },
};

export const TextShader: Story = {
    render: ({ backend, pixelRatio }) => {
        const text = document.createElement("h1");
        text.textContent = "WebGPU text";
        text.style.cssText =
            "color: #fff; font: bold 96px sans-serif; margin: 0;";
        const vfx = initVFX({ backend, pixelRatio });
        // Capture the text after Storybook puts it on the page.
        setTimeout(() => vfx.add(text, { shader: [rgbShift] }));
        return text;
    },
};

// Stripes counted from the element's bottom edge, in device px.
export const FragCoord: Story = {
    render: ({ backend, pixelRatio }) => {
        const img = addImage();
        const stripes = pass(
            `void main() {
    float y = gl_FragCoord.y - offset.y;
    vec4 img = texture(src, (gl_FragCoord.xy - offset) / resolution);
    float band = step(.5, fract(y / 60.)) * step(y, resolution.y * .6);
    outColor = mix(img, vec4(1, 1, 0, 1), band * .6);
}`,
            `@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let y = u.resolution.y - (pos.y - u.offset.y);
    let img = textureSample(src, srcSampler, (pos.xy - u.offset) / u.resolution);
    let band = step(0.5, fract(y / 60.0)) * step(y, u.resolution.y * 0.6);
    return mix(img, vec4f(1.0, 1.0, 0.0, 1.0), band * 0.6);
}`,
        );
        initVFX({ backend, pixelRatio }).add(img, { shader: [stripes] });
        return img;
    },
};

// A ring under the pointer.
export const Mouse: Story = {
    render: ({ backend, pixelRatio }) => {
        const img = addImage();
        const ring = pass(
            `void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    float d = length(gl_FragCoord.xy - mouse);
    outColor = texture(src, uv) + vec4(0, 1, 1, 1) * step(abs(d - 80.), 12.);
}`,
            `@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let uv = (pos.xy - u.offset) / u.resolution;
    let d = length(pos.xy - u.mouse);
    return textureSample(src, srcSampler, uv) + vec4f(0.0, 1.0, 1.0, 1.0) * step(abs(d - 80.0), 12.0);
}`,
        );
        initVFX({ backend, pixelRatio }).add(img, { shader: [ring] });
        return img;
    },
};

// The overflow area is blue above the element and red below it.
export const Overflow: Story = {
    render: ({ backend, pixelRatio }) => {
        const img = addImage();
        const glow = pass(
            `void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    vec4 c = texture(src, uv);
    if (uv.y > 1.) c = vec4(0, 0, .8, .8);
    if (uv.y < 0.) c = vec4(.8, 0, 0, .8);
    outColor = c;
}`,
            `@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let uv = (pos.xy - u.offset) / u.resolution;
    var c = textureSample(src, srcSampler, uv);
    if (uv.y < 0.0) { c = vec4f(0.0, 0.0, 0.8, 0.8); }
    if (uv.y > 1.0) { c = vec4f(0.8, 0.0, 0.0, 0.8); }
    return c;
}`,
        );
        initVFX({ backend, pixelRatio }).add(img, {
            shader: [glow],
            overflow: 60,
        });
        return img;
    },
};

// The image sits below the fold; scroll so it is half off the top.
export const Scrolled: Story = {
    render: ({ backend, pixelRatio }) => {
        const page = document.createElement("div");
        page.style.cssText =
            "position: absolute; top: 0; left: 0; width: 100%; height: 300vh; padding-top: 100vh; box-sizing: border-box;";
        const img = addImage();
        img.style.cssText = "display: block; width: 60vw; margin: 0 auto;";
        page.append(img);
        const vfx = initVFX({ backend, pixelRatio });
        setTimeout(() => vfx.add(img, { shader: [gradient] }));
        return page;
    },
};

export const Multipass: Story = {
    render: ({ backend, pixelRatio }) => {
        const img = addImage();
        // The wave phase follows the height from the element's bottom edge.
        const wave = pass(
            `void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    uv.x += sin(uv.y * 20. + time * 3.) * 0.02;
    outColor = texture(src, uv);
}`,
            `@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    var uv = (pos.xy - u.offset) / u.resolution;
    uv.x += sin((1.0 - uv.y) * 20.0 + u.time * 3.0) * 0.02;
    return textureSample(src, srcSampler, uv);
}`,
            { target: "wave" },
        );
        // Smear downward: `src` is the wave pass.
        const smear = pass(
            `void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    vec4 c = vec4(0);
    for (int i = 0; i < 8; i++) {
        c += texture(src, uv + vec2(0, float(i) * 0.01));
    }
    outColor = c / 8.;
}`,
            `@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let uv = (pos.xy - u.offset) / u.resolution;
    var c = vec4f(0.0);
    for (var i = 0; i < 8; i++) {
        c += textureSampleLevel(src, srcSampler, uv - vec2f(0.0, f32(i) * 0.01), 0.0);
    }
    return c / 8.0;
}`,
            { target: "smear" },
        );
        // Left half reads the named `wave` buffer, right half the smear.
        const combine: VFXPass = {
            frag: `${GLSL_HEADER}
uniform sampler2D wave;
void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    outColor = uv.x < .5 ? texture(wave, uv) : texture(src, uv) * vec4(1, .6, 1, 1);
}`,
            wgsl: `${WGSL_HEADER}
@group(0) @binding(3) var wave: texture_2d<f32>;
@group(0) @binding(4) var waveSampler: sampler;
@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let uv = (pos.xy - u.offset) / u.resolution;
    let w = textureSample(wave, waveSampler, uv);
    let s = textureSample(src, srcSampler, uv) * vec4f(1.0, 0.6, 1.0, 1.0);
    return select(s, w, uv.x < 0.5);
}`,
        };
        initVFX({ backend, pixelRatio }).add(img, {
            shader: [wave, smear, combine],
        });
        return img;
    },
};

const trailPass: VFXPass = {
    frag: `
precision highp float;
uniform vec2 resolution;
uniform vec2 offset;
uniform float time;
uniform sampler2D backbuffer;
out vec4 outColor;
void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    vec2 p = uv * 2. - 1.;
    p.x *= resolution.x / resolution.y;
    p -= vec2(sin(time), cos(time * 1.3) * .5);
    outColor = vec4(step(length(p), .2));
    outColor += texture(backbuffer, uv - vec2(0, .01)) * vec4(.9, .95, 1, .97);
}`,
    wgsl: `
struct Uniforms {
    resolution: vec2f,
    offset: vec2f,
    time: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var backbuffer: texture_2d<f32>;
@group(0) @binding(2) var backbufferSampler: sampler;

@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let uv = (pos.xy - u.offset) / u.resolution;
    let prev = textureSample(backbuffer, backbufferSampler, uv + vec2f(0.0, 0.01));
    var p = vec2f(uv.x, 1.0 - uv.y) * 2.0 - 1.0;
    p.x *= u.resolution.x / u.resolution.y;
    p -= vec2f(sin(u.time), cos(u.time * 1.3) * 0.5);
    return vec4f(step(length(p), 0.2)) + prev * vec4f(0.9, 0.95, 1.0, 0.97);
}`,
};

// The trail drifts upward, so a flipped history would show.
export const Backbuffer: Story = {
    render: ({ backend, pixelRatio }) => {
        const img = addImage(Logo);
        initVFX({ backend, pixelRatio }).add(img, {
            shader: [trailPass],
            backbuffer: true,
        });
        return img;
    },
};

// Chromatic split, darker toward the bottom of the screen.
const chromatic = pass(
    `void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    vec2 d = (uv - .5) * .02;
    vec4 c = texture(src, uv);
    c.r = texture(src, uv + d).r;
    c.b = texture(src, uv - d).b;
    c.rgb *= mix(.3, 1., uv.y);
    outColor = c;
}`,
    `@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let uv = (pos.xy - u.offset) / u.resolution;
    let d = (uv - 0.5) * 0.02;
    var c = textureSample(src, srcSampler, uv);
    c.r = textureSample(src, srcSampler, uv + d).r;
    c.b = textureSample(src, srcSampler, uv - d).b;
    return vec4f(c.rgb * mix(0.3, 1.0, 1.0 - uv.y), c.a);
}`,
);

export const PostEffect: Story = {
    render: ({ backend, pixelRatio }) => {
        const img = addImage();
        initVFX({ backend, pixelRatio, postEffect: [chromatic] }).add(img, {
            shader: [gradient],
        });
        return img;
    },
};

// Story-only debug handle: remember each device VFX-JS gets, so the
// "Lose device" button can destroy it like a GPU reset would.
function trackDevices(): GPUDevice[] {
    const w = window as unknown as { vfxDevices?: GPUDevice[] };
    if (!w.vfxDevices) {
        const devices: GPUDevice[] = [];
        const request = GPUAdapter.prototype.requestDevice;
        GPUAdapter.prototype.requestDevice = async function (desc) {
            const device = await request.call(this, desc);
            devices.push(device);
            return device;
        };
        w.vfxDevices = devices;
    }
    return w.vfxDevices;
}

// An image, a backbuffer trail and a post effect. "Lose device" destroys
// the device; the page shows plain HTML and then recovers by itself.
export const DeviceLost: Story = {
    render: ({ backend, pixelRatio }) => {
        const devices = backend === "webgpu" ? trackDevices() : [];
        const root = document.createElement("div");
        root.style.cssText =
            "display: flex; gap: 40px; align-items: center; justify-content: center; width: 100%;";
        const img = addImage();
        img.style.cssText = "width: 40vw;";
        const logo = addImage(Logo);
        logo.style.cssText = "width: 30vw;";
        const button = document.createElement("button");
        button.textContent = "Lose device";
        button.style.cssText =
            "position: fixed; top: 10px; left: 10px; z-index: 10000;";
        button.onclick = () => devices.at(-1)?.destroy();
        root.append(img, logo, button);

        const vfx = initVFX({ backend, pixelRatio, postEffect: [chromatic] });
        setTimeout(() => {
            vfx.add(img, { shader: [gradient] });
            vfx.add(logo, { shader: [trailPass], backbuffer: true });
        });
        return root;
    },
};

/** A long shader that takes a while to compile. */
function heavyPass(iterations: number): VFXPass {
    // A new constant per load, so the browser's shader cache can't skip the build.
    const salt = Math.random().toFixed(6);
    // A factor that survives constant folding, so the compiled code differs too.
    const glsl: string[] = [`c += vec3(${salt}e-6);`];
    const wgsl: string[] = [`c += vec3f(${salt}e-6);`];
    for (let i = 0; i < iterations; i++) {
        const a = (i * 0.731 + 1).toFixed(3);
        const b = (i * 0.417 + 2).toFixed(3);
        const w = (1 / iterations).toFixed(6);
        glsl.push(
            `c += vec3(sin(p.x * ${a} + time), cos(p.y * ${b} - time), sin((p.x + p.y) * ${a})) * ${w};`,
        );
        wgsl.push(
            `c += vec3f(sin(p.x * ${a} + u.time), cos(p.y * ${b} - u.time), sin((p.x + p.y) * ${a})) * ${w};`,
        );
    }
    return pass(
        `void main() {
    vec2 uv = (gl_FragCoord.xy - offset) / resolution;
    vec2 p = uv * 4.;
    vec3 c = vec3(0);
    ${glsl.join("\n    ")}
    vec4 img = texture(src, uv);
    outColor = vec4(c * .5 + .5, 1) * img.a;
}`,
        `@fragment
fn main(@builtin(position) pos: vec4f) -> @location(0) vec4f {
    let uv = (pos.xy - u.offset) / u.resolution;
    let p = vec2f(uv.x, 1.0 - uv.y) * 4.0;
    var c = vec3f(0.0);
    ${wgsl.join("\n    ")}
    let img = textureSample(src, srcSampler, uv);
    return vec4f(c * 0.5 + 0.5, 1.0) * img.a;
}`,
    );
}

export const HeavyShader: StoryObj<Args & { iterations: number }> = {
    args: { iterations: 1000 },
    render: ({ backend, pixelRatio, iterations }) => {
        const img = addImage(Logo);
        // A spinner on the main thread shows any frame drop.
        const spinner = document.createElement("div");
        spinner.style.cssText =
            "position: fixed; top: 20px; left: 20px; width: 40px; height: 40px; background: #0f0; z-index: 10000;";
        document.body.append(spinner);
        const gaps: number[] = [];
        let last = performance.now();
        const tick = (now: number) => {
            gaps.push(now - last);
            last = now;
            spinner.style.transform = `rotate(${now / 5}deg)`;
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        // Read by the Playwright check.
        (window as unknown as { rafGaps: number[] }).rafGaps = gaps;

        initVFX({ backend, pixelRatio }).add(img, {
            shader: [heavyPass(iterations)],
        });
        return img;
    },
};
