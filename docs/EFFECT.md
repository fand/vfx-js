# Effect API

VFX-JS's Effect API lets you create your own effects on top of VFX-JS.
Use it when the legacy `shader: string` path is not enough — multiple
passes, persistent feedback buffers, custom geometry, or output that
grows beyond the element rect. Once you write an effect, you can reuse
it across your app, or even distribute it as a library.

## Examples

### Single pass

```ts
import type { Effect, EffectContext } from "@vfx-js/core";
import { VFX } from "@vfx-js/core";

const FRAG = `#version 300 es
precision highp float;
in vec2 uvSrc;
out vec4 outColor;
uniform sampler2D src;
uniform float strength;

void main() {
    vec4 c = texture(src, uvSrc);
    float gray = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    outColor = vec4(mix(c.rgb, vec3(gray), strength), c.a);
}
`;

class DesaturateEffect implements Effect {
    constructor(public strength = 1.0) {}

    render(ctx: EffectContext) {
        ctx.draw({
            frag: FRAG,
            uniforms: { src: ctx.src, strength: this.strength },
            target: ctx.target,
        });
    }
}

const vfx = new VFX();
vfx.add(document.querySelector("#img")!, {
    effect: new DesaturateEffect(0.8),
});
```

### Multi-pass (separable blur)

Allocate an intermediate render target in `init`, then draw twice:
horizontal into the intermediate, vertical into the final target.

```ts
const FRAG_BLUR = `#version 300 es
precision highp float;
in vec2 uvSrc;
out vec4 outColor;
uniform sampler2D src;
uniform vec2 dir;

void main() {
    vec4 c = vec4(0.0);
    for (int i = -4; i <= 4; i++) {
        c += texture(src, uvSrc + dir * float(i));
    }
    outColor = c / 9.0;
}
`;

class BlurEffect implements Effect {
    #tmp: EffectRenderTarget | null = null;

    init(ctx: EffectContext) {
        this.#tmp = ctx.createRenderTarget();
    }

    render(ctx: EffectContext) {
        if (!this.#tmp) return;
        const [w, h] = ctx.dims.elementPixel;
        ctx.draw({
            frag: FRAG_BLUR,
            uniforms: { src: ctx.src, dir: [1 / w, 0] },
            target: this.#tmp,
        });
        ctx.draw({
            frag: FRAG_BLUR,
            uniforms: { src: this.#tmp, dir: [0, 1 / h] },
            target: ctx.target,
        });
    }
}
```

### Persistent RT (feedback trail)

A `persistent: true` render target is ping-pong buffered. When you
bind it as a `sampler2D` uniform you read last frame; when you draw
to it, you write the new frame. After the draw the buffers swap.

```ts
const FRAG_TRAIL = `#version 300 es
precision highp float;
in vec2 uv;
in vec2 uvSrc;
out vec4 outColor;
uniform sampler2D src;
uniform sampler2D prev;
uniform float decay;

void main() {
    vec4 cur = texture(src, uvSrc);
    vec4 old = texture(prev, uv) * decay;
    outColor = max(cur, old);
}
`;

class TrailEffect implements Effect {
    #buf: EffectRenderTarget | null = null;

    init(ctx: EffectContext) {
        this.#buf = ctx.createRenderTarget({ persistent: true });
    }

    render(ctx: EffectContext) {
        if (!this.#buf) return;
        ctx.draw({
            frag: FRAG_TRAIL,
            uniforms: { src: ctx.src, prev: this.#buf, decay: 0.92 },
            target: this.#buf,
        });
        ctx.draw({
            frag: `#version 300 es
                precision highp float;
                in vec2 uv;
                out vec4 outColor;
                uniform sampler2D src;
                void main() { outColor = texture(src, uv); }`,
            uniforms: { src: this.#buf },
            target: ctx.target,
        });
    }
}
```

For richer examples (custom geometry, instancing, HDR pipelines) see
`packages/effects/src/` — `pixelate.ts`, `scanline.ts`, and `bloom.ts`
are good starting points.

## API

### Lifecycle

```ts
interface Effect {
    enabled?: boolean;
    init?(ctx: EffectContext): void | Promise<void>;
    update?(ctx: EffectContext): void;
    render?(ctx: EffectContext): void;
    dispose?(): void;
    outputRect?(dims: EffectDims): ElementRect | undefined;
}
```

- `enabled` — set `false` to skip this effect's `render` (the chain passes
  its input through). Re-checked every frame, so it's a cheap runtime toggle;
  `init` / `update` still run while disabled. Default `true`.
- `init` — allocate render targets, wrap textures. Called once when the effect is attached.
- `update` — advance state. `ctx.draw()` calls are ignored here.
- `render` — issue `ctx.draw()` calls. Omit to make the stage a passthrough.
- `dispose` — drop refs; managed RTs are freed for you.
- `outputRect` — declare the rect this stage writes into, in
  element-local physical px, top-left origin (y down). Omit when output
  is the same size as input.

### Context

| Field            | Notes                                                                    |
| ---------------- | ------------------------------------------------------------------------ |
| `time` / `deltaTime` | Wall-clock seconds since VFX start / since last render.              |
| `resolution`     | Canvas size in physical px.                                              |
| `mouse` / `mouseViewport` | Element-local / viewport, top-left origin (y down).             |
| `intersection`   | 0..1 viewport overlap.                                                   |
| `src` / `target` | Input texture / output RT for this stage. `target: null` = canvas.       |
| `uniforms`       | User uniforms from `VFXProps.uniforms`. Re-evaluated each frame.         |
| `dims`           | Per-stage layout snapshot (same shape as `outputRect`'s arg).            |
| `quad`           | Handle for the default fullscreen quad.                                  |
| `backend`        | `"webgl"` or `"webgpu"`.                                                 |
| `capabilities`   | `maxTextureSize`, `maxDrawTargets`, `float32Filterable`, `float32Blendable`, `renderer`. Same on both backends. |
| `gl`             | Raw `WebGL2RenderingContext` for low-level work. Throws on WebGPU.       |

### `ctx.draw(opts)`

```ts
ctx.draw({
    frag,              // GLSL source, for WebGL
    wgsl,              // WGSL source, for WebGPU (give both to run on both)
    vert,              // GLSL only; default supplies uv / uvContent / uvSrc varyings
    geometry,          // ctx.quad (default) | EffectGeometry
    uniforms,          // { name: number | tuple | typed array | texture handle }
    target,            // EffectRenderTarget | null (canvas) | ctx.target | EffectRenderTarget[]
    blend,             // "premultiplied" (canvas default) | "none" (RT default) | "additive" | "normal"
    swap,              // persistent RT: pass false to keep writing to the same buffer
    depthTest,         // test against the target's depth (needs depth: true); default false
    depthFunc,         // "lequal" (default) | "less" | "greater" | "always" | ...
    depthWrite,        // write depth; defaults to depthTest
    cull,              // "none" (default) | "back" | "front"
});
```

Default varyings (all in [0, 1], nested largest→smallest):

- `uv` — over the full destination buffer (content + pad)
- `uvContent` — over the captured content; outside [0, 1] = pad
- `uvSrc` — over the source buffer

#### Multiple render targets

Pass an array as `target` to write several targets in one draw. Target
`i` gets the output declared with `layout(location = i) out` in GLSL, or
`@location(i)` of the fragment's output struct in WGSL. Use it when
state needs more than one vec4 per texel and the outputs share work, so
it runs once:

```ts
// frag: layout(location = 0) out vec4 outPos; // xyz + age
//       layout(location = 1) out vec4 outVel; // xyz
// Compute the force once, then write both.
ctx.draw({
    frag: SIMULATE,
    uniforms: { pos: this.#pos, vel: this.#vel },
    target: [this.#pos, this.#vel],
});
```

- Each target keeps its own options (`float`, `wrap`, `filter`, `mipmap`).
- Persistent targets all swap after the draw. `swap: false` skips all of them.
- Declare one output per target. A target with no output holds undefined
  pixels.
- To write fewer targets, draw with a shorter array.
- One `blend` applies to every target. The default is `"none"`.
- If several targets have `depth: true`, the first one's depth is used.
  A draw that uses depth warns about it.

If one of these rules breaks, the draw warns once and is skipped:

- All targets have the same size and the same `samples`.
- No `null`, no `ctx.target`, and no target twice.
- At most `ctx.capabilities.maxDrawTargets` targets (4 or more on every GPU).
- The shader is GLSL 300 es (or WGSL).

### `ctx.prepare(opts)`

```ts
ctx.prepare({ frag, wgsl, target, blend }); // a draw without uniforms → boolean
```

Starts building the pipeline the draw needs and returns `true` once it
is ready. The target's format comes from `target`; omit it for the
stage's output. On WebGL it always returns `true`. See
[WebGPU](#webgpu).

### `ctx.blit(source, target?, opts?)`

```ts
ctx.blit(ctx.src, myRT);          // copy capture into an RT
ctx.blit(ctx.src);                // → ctx.target (stage output / canvas)
ctx.blit(prevRT, myRT, { blend, swap });
```

Copies a texture / render target into `target` (the stage output or
canvas when omitted), sampling through `uvSrc`. Use it instead of a
hand-written `texture(src, uvSrc)` copy pass — capture, downsample, or a
source passthrough. `opts` shares `blend` / `swap` semantics with
`ctx.draw`.

### `ctx.createDataTexture(data, opts)`

```ts
const data = new Float32Array(64 * 4);  // RGBA per texel
const tex = ctx.createDataTexture(data, {
    size: [64, 1],
    format,      // "rgba8" (Uint8Array) | "rgba16f" | "rgba32f" (Float32Array)
    filter,      // "nearest" (default) | "linear"
    wrap,        // "clamp" (default) | "repeat" | "mirror" | [s, t]
    mipmaps,     // optional levels below 0, each half the size, same array type
    keepData,    // default true; false frees the array after upload
});
data[0] = 1;
tex.update();    // upload the same array again before the next draw
```

Use it for lookup tables, particle state, spawn lists: anything you
build on the CPU. Row 0 of `data` is row 0 for `textureLoad` in WGSL, on
both backends. GLSL sees it like an image: row 0 at the top
(`texelFetch(tex, ivec2(x, height - 1 - row), 0)`). The texture keeps
the array and uploads it again after a lost context. Update it at most
once per frame, before the draws that read it. Linear `rgba32f` throws
when `ctx.capabilities.float32Filterable` is false.

For large data that never changes, pass `keepData: false`: the texture
lets go of the array once it is on the GPU, so it can be garbage
collected. `tex.update()` then throws. After a lost context or device
the texture is blank; make it again from `ctx.onContextRestored(cb)`,
which runs on both backends.

### `ctx.createRenderTarget(opts?)`

```ts
ctx.createRenderTarget({
    size,        // [w, h] physical px; omit → auto-resizes to element
    float,       // 16F/32F for HDR / accumulation
    persistent,  // ping-pong; read prev frame, write next
    wrap,        // "clamp" (default) | "repeat" | "mirror" | [s, t]
    filter,      // "linear" (default) | "nearest"
    mipmap,      // true (auto) | "manual"
    depth,       // add a depth buffer; read it with rt.depthTexture
    samples,     // 1 (default) | 4 for MSAA; float + 4 always uses 16F
});
```

`rt.depthTexture` holds raw non-linear depth in [0, 1] (nearest
sampling). In WGSL, declare it as `texture_2d<f32>` with no sampler and
read it with `textureLoad`. Depth options on a target without depth (canvas, stage
output) are ignored with a warning. `ctx.clear(rt, { color, depth })`
clears both by default. With `persistent: true`, depth does not carry
over between frames, so call `ctx.clear(rt, { color: false })` every
frame before drawing.

Allocate in `init`, reuse across frames. `rt.dispose()` is eager and
idempotent; otherwise the host frees it on effect disposal.

### `EffectDims` (`ctx.dims` / `outputRect` arg)

![EffectDims nested rects](./effect-dims.svg)

| Field          | Units            | Meaning                                  |
| -------------- | ---------------- | ---------------------------------------- |
| `element` / `elementPixel` | CSS / phys px | Element size                       |
| `canvas` / `canvasPixel`   | CSS / phys px | Canvas size                        |
| `pixelRatio`   | scalar           | Device pixel ratio                       |
| `contentRect`  | phys px          | The element rect                         |
| `srcRect`      | phys px          | Previous stage's output rect             |
| `canvasRect`   | phys px          | Canvas rect in element-local coords      |

Rects are top-left origin (y down), like DOM rects. GLSL keeps GL
conventions: `gl_FragCoord` and the `uv` / `uvContent` / `uvSrc`
varyings run bottom-up, so flip y next to the uniform when a shader
needs a JS value (`elementPixel[1] - y`).

Common `outputRect` returns: `dims.contentRect` (same as element),
element + N px on every side (glow / blur / shadow), `dims.canvasRect`
(fill the canvas).

## WebGPU

Experimental: `new VFX({ backend: "webgpu" })`. An effect runs there
when its draws have `wgsl`. Give `frag` and `wgsl` to run on both
backends; each backend throws when its language is missing.

```ts
const WGSL = /* wgsl */ `
struct Uniforms { strength: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;

@fragment
fn main(@location(2) uvSrc: vec2f) -> @location(0) vec4f {
    let c = textureSample(src, srcSampler, uvSrc);
    let gray = dot(c.rgb, vec3f(0.299, 0.587, 0.114));
    return vec4f(mix(c.rgb, vec3f(gray), u.strength), c.a);
}
`;

class DesaturateEffect implements Effect {
    constructor(public strength = 1.0) {}

    init(ctx: EffectContext) {
        ctx.prepare({ frag: FRAG, wgsl: WGSL });
    }

    render(ctx: EffectContext) {
        ctx.draw({
            frag: FRAG,
            wgsl: WGSL,
            uniforms: { src: ctx.src, strength: this.strength },
        });
    }
}
```

WGSL shaders:

- One module with one `@fragment` entry point. Without a `@vertex`
  entry point, VFX-JS supplies the vertex stage.
- Inputs, 0..1 with y = 0 at the top: `@location(0) uv`,
  `@location(1) uvContent`, `@location(2) uvSrc`. `@builtin(position)`
  is in target pixels from the top-left.
- Uniforms sit in one struct bound as `var<uniform>` at group 0 and are
  filled by field name, `contentRectUv` and `srcRectUv` included. A
  texture `<name>` is read with the sampler `<name>Sampler`. A texture
  with no sampler is read with `textureLoad`: data textures and
  `rt.depthTexture`. Group 1 belongs to VFX-JS.
- Group 0 takes only one `var<uniform>` struct, `texture_2d<f32>` and
  `sampler`. Struct fields are `f32` / `i32` / `u32`, their vectors,
  `f32` matrices, or arrays with a 16-byte stride (use `vec4f` elements);
  no field attributes. Other bindings throw.
- Rects and `ctx.mouse` are top-left like WGSL, so they pass as they
  are. GLSL needs y flipped: branch on `ctx.backend`.
- Call `fwidth`, `dpdx` and `dpdy` only outside branches and loops.

Custom vertex stage: put a `@vertex` entry point in the same module and
draw with `geometry`. Attribute names match its `@location` inputs.

```ts
const SHAPE = /* wgsl */ `
struct Uniforms { aspect: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;

@vertex
fn vs(@location(0) corner: vec2f, @location(1) offset: vec2f) -> @builtin(position) vec4f {
    return vec4f((corner * 0.1 + offset) / vec2f(u.aspect, 1.0), 0.5, 1.0);
}

@fragment
fn fs(@builtin(front_facing) front: bool) -> @location(0) vec4f {
    return select(vec4f(1.0, 0.0, 0.0, 1.0), vec4f(0.0, 1.0, 0.0, 1.0), front);
}
`;

ctx.draw({
    wgsl: SHAPE,
    geometry: {
        attributes: {
            corner: { data: corners, itemSize: 2 },
            offset: { data: offsets, itemSize: 2, perInstance: true },
        },
        instanceCount: offsets.length / 2,
    },
    uniforms: { aspect },
    cull: "back",
});
```

- Return clip space as WebGPU defines it: y up, z from 0 (near) to 1
  (far), front faces counter-clockwise. VFX-JS maps it to the draw's
  viewport. GLSL made by the `@vfx-js/effects` build maps z to GL's
  range, so both backends store the same depth.
- The stage reads the same uniforms and textures as the fragment stage.
  Add `contentRectUv` / `srcRectUv` to the struct to get the rects.
- Without indices, the vertex count comes from the `position` attribute
  or `drawRange.count`.
- Points are 1 px wide on WebGPU. For bigger points, draw instanced
  quads. 8- and 16-bit attributes need `itemSize` 1, 2 or 4.
- MSAA edges can differ by a sample between the backends: WebGL stores
  targets bottom-up, which mirrors the sample pattern.

Pipelines build in the background, so the page never freezes:

- Until an effect can draw a whole frame, the element shows as plain
  HTML. A frame where any draw's pipeline is not ready is dropped whole,
  and the element shows as HTML for that frame.
- Pipelines prepared in `init()` with `ctx.prepare()` must all be
  ready before the effect shows. Prepare every draw there to avoid a
  blink later.
- To switch shaders at runtime, keep drawing with the old one until
  `ctx.prepare()` of the new one returns `true`.
- After a lost device, everything is rebuilt; the element shows as HTML
  meanwhile.

Built-in effects pass an `EffectWgslModule` (experimental) as `wgsl`
instead of a string: WGSL plus GLSL that the `@vfx-js/effects` build
makes from it with naga (`EffectGlsl`: the fragment shader, or
`{ vert, frag }` when the module has a `@vertex`). On WebGL its GLSL loads on first use, and the
element shows as HTML until then. Its GLSL follows conventions of that
build, so don't write one by hand.

Not on WebGPU; these throw a `[VFX-JS]` error: `vert` (GLSL; use
`@vertex` in `wgsl`), `ctx.gl`, and `wrapTexture(WebGLTexture)`.
Use `ctx.createDataTexture()` and `ctx.capabilities` instead of raw
`ctx.gl` uploads and queries.
Every effect in `@vfx-js/effects` runs on WebGPU; none uses `ctx.gl`.

## Gotchas

- `shader` and `effect` are mutually exclusive — if both are set,
  `effect` takes precedence and a dev warning is emitted.
- `overflow` is ignored on effect-path elements; use `outputRect`.
- Don't share a single Effect instance across elements — use a
  factory function instead.
- Resources you allocate through raw `ctx.gl` are yours to manage —
  free them in `dispose`, and rebuild them from
  `ctx.onContextRestored(cb)`.

## See also

- [MULTIPASS.md](./MULTIPASS.md) — declarative multi-pass `shader` API.
- [POSTEFFECT_EXAMPLE.md](./POSTEFFECT_EXAMPLE.md) — full-canvas effects.
