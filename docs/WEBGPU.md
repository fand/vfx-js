# WebGPU migration plan

Tracking issue: https://github.com/fand/vfx-js/issues/276

## Why

- Heavy effects freeze the page on their first draw.
  With `BubbleEffect` the freeze was 0.75 to 2.9 s before the shader was reworked, and is 0.18 to 0.28 s now (Chrome, M4 Max).
- WebGL cannot build a pipeline off the main thread.
  `KHR_parallel_shader_compile` only covers the GLSL to MSL step, about 150 ms.
- WebGPU has compute shaders, which particle and fluid effects want.

## What we measured

Details are in the issue comments.

- `createRenderPipelineAsync` drops no frame, even while a 2.7 s pipeline builds.
- The sync `createRenderPipeline` freezes as long as WebGL does.
  The cost only moves to the first draw.
- The build takes about as long as in WebGL.
- naga converts the Bubble shader both ways: GLSL to WGSL and WGSL to GLSL ES 3.00.
- The film list in `BubbleEffect` stays.
  In WebGPU it costs at most 0.25 ms per pass, and without it the pipeline takes twice as long to build.
- naga does not convert y in fragment code: `@builtin(position)` becomes `gl_FragCoord` and `dpdy` becomes `dFdy` as they are.
- A top-left WGSL shader draws the same image in WebGL as in WebGPU (pixel diff 0) when the generated GLSL is patched at every texture read, `gl_FragCoord` and `dFdy`, and the WebGL data stays bottom-up.
  This held for uv through variables, reads inside functions, textures passed as parameters, `textureLoad`, level, bias, grad and offset reads, derivatives, multipass, ping-pong, a custom `@vertex`, and chains that mix hand-written GLSL with generated GLSL in either order.
- The Bubble shader converts GLSL to WGSL to GLSL, takes the patch, and draws the same foam in WebGPU, in patched WebGL and in today's WebGL, for all three containment modes.
  The backdrop matches exactly. Up to 2 % of the pixels differ by more than 2/255, all on bubble rims.
  The patch adds none of that: most comes from `fwidth` called inside branches and loops, where its value is undefined and each compiler picks its own.

Not measured yet: Safari WebGPU, Windows.

## Decisions

- **Default backend**: WebGPU. Browsers without WebGPU fall back to WebGL2.
  The backend is chosen once, when the `VFX` instance is made.
- **Explicit WebGL2**: import from `@vfx-js/core/webgl`.
- **Built-in effects and shader presets**: WGSL is the source.
  The build makes the GLSL with naga.
  naga never ships in the runtime.
- **User shaders and effects**: they run only on the backend of the language they are written in.
  To support both backends, the user writes both GLSL and WGSL.
- **While a pipeline builds**: show the original element.
- **Coordinates**: top-left origin (y down) everywhere outside GLSL.
  - WGSL: `@builtin(position)` and uv have y = 0 at the top, as WebGPU defines them. No flip, no extra copy to the canvas.
  - JS side of the Effect API: `outputRect()`, the `dims` rects, `ctx.mouse` and `ctx.mouseViewport` move to top-left origin. `ctx.readPixels()` returns rows top-down and loses `flipY`.
  - GLSL keeps the GL conventions inside the shader (`gl_FragCoord`, uv and the `mouse` uniform stay bottom-left). The WebGL backend converts at the edge.
  - No option to pick the origin. This is a breaking change for effects.
- **Vertex shaders in WGSL**: the `wgsl` module may hold a `@vertex` entry point next to the `@fragment` one. Without it the library supplies the vertex stage.
- **Breaking changes are fine.** Everything ships in one major release.
- **Windows**: later.

## Pull requests

The work is a stack of pull requests, each based on the one before.
Nothing is merged or released until the whole stack works, the port of the existing effects included.
Then the stack merges and ships as one major release.

### PR 1: Backend interface and opt-in WebGPU backend (#294)

Backend interface:

- `vfx-player`, `effect-host` and `effect-chain` stop using the `gl/` types directly.
  They talk to an internal `Backend` interface.
- The WebGL backend moves behind it with no behavior change.

WebGPU backend:

- `new VFX({ backend: "webgpu" })`, marked experimental.
- Getting a device is async, so `add()` queues work until the device is ready.
- Covers element shaders and post effects, written in WGSL.
- Effects, shader presets, transitions and capture throw on WebGPU until PR 3.
- No fallback to WebGL2 yet: `backend: "webgpu"` throws when WebGPU is missing.
- Render targets take a format: `rgba8`, `r16f`, `rg16f`, `rgba16f`, `rgba32f` or `rg32f`.
  Pipelines are keyed on the target formats.
  `float: true` gets `rgba32f` when the device can filter and blend it, else `rgba16f`.
  32-bit formats throw when the device lacks `float32-filterable` or `float32-blendable`.

How user WGSL gets its inputs:

- The user writes a complete WGSL fragment module. The library supplies the vertex stage.
- Uniforms sit in one struct bound as `var<uniform>` at group 0.
  The library reads the struct from the source and fills the fields by name, built-ins (`resolution`, `time`, ...) and user uniforms alike.
- A texture `var <name>: texture_2d<f32>` pairs with `var <name>Sampler: sampler`.
- WGSL sees top-left origin:
  - `@builtin(position)` and the library varyings `uv`, `uvContent`, `uvSrc` have y = 0 at the top.
  - Textures are uploaded without a flip, and render targets store the top row first.
  - Draws go straight to the canvas texture, in the preferred canvas format. There is no copy.
  - The renderer works in top-left origin (PR 2), so WGSL gets its rects and uniforms as they are.
  - `resolution`, `time` and the other built-ins have no y and pass as they are.
- Targets that stand in for the canvas (the post-effect target and the backbuffers copied to the canvas) use the canvas format, so one pipeline draws to both.
  Post effects can't change after `new VFX()`, so no pipeline needs a rebuild when they turn on.
- A lost device, a `destroy()` we did not call included, is restored by itself: a new device, then every texture, target and pipeline again.
  Until an element's pipelines are built again, it shows as plain HTML.

### PR 2: Top-left origin on the JS side

Done:

- `outputRect()`, the `dims` rects, `ctx.mouse` and `ctx.mouseViewport` use top-left origin.
- `ctx.readPixels()` returns rows top-down. `flipY` and `EffectReadPixelsOpts` are gone.
- The player and the effect chain keep rects in top-left origin inside too, so DOM rects pass through without a flip.
- The `Backend` interface takes top-left viewports and scissors and reads rows top-down.
- The WebGL backend flips at its edge, in one place (`gl/flip.ts`): viewports, scissors, readback rows, and the uniforms GLSL reads with a y in them (`offset`, `mouse`, `viewport`, `contentRectUv`, `srcRectUv`). GLSL gets the same values as before, so a `shader:` written in GLSL needs no change. The one change: `mouse` is now measured from the canvas height, not `innerHeight`, so a horizontal scrollbar that takes space no longer moves it off the pointer. With `backbuffer: true`, `mouse` is in backbuffer px like `offset`, not canvas px.
- Top-left uniforms are measured from the target's top pixel row. A target's pixel height is floored, so this is what makes WGSL the exact mirror of GL's picture.
- Every built-in effect's JS uses the new origin. The GLSL stays as it is; where a shader needs a GL-space value, the effect flips y next to the uniform.
- No image changed: every Storybook story was compared with the commit before, by screenshot, with the pointer off-centre and after a drag.

### PR 3: Effect API on WebGPU, port of all effects and presets

Effect API, step 1 (done): fullscreen-quad effects on WebGPU.

- `EffectDrawOpts` takes `wgsl` next to `frag` and `vert`, the same shape as `VFXPass`. `frag` is optional.
  An effect that gives both runs on both backends. Each backend throws when its language is missing.
- WGSL follows the shader path: one uniform struct at group 0 filled by name, `<name>` with `<name>Sampler`.
  The library vertex stage gives `@location(0) uv`, `@location(1) uvContent`, `@location(2) uvSrc`, all top-left.
  It reads `contentRectUv` and `srcRectUv` from its own uniform at group 1, so group 1 belongs to the library.
  The shader path uses the same vertex stage with identity rects.
- `ctx.prepare(opts)` takes a draw without uniforms (`EffectPrepareOpts`) and returns whether its pipeline is built.
  - Pipeline identity is the program, blend and target format(s). The format comes from `target`: a user target gives its own; the stage output is always `"canvas"`. Chain buffers between stages use the canvas format too, so a stage needs one format wherever it sits.
  - The stage output's default blend depends on the stage (`"premultiplied"` on the canvas, `"none"` elsewhere). `prepare()` without `blend` builds the one for where the stage draws now. Once it is built, the other one builds next, so a post effect turning on finds it ready.
  - Called in `init()`, it declares the pipeline. The chain runs no effect until every declared pipeline is ready for the current routing; the element shows as HTML.
  - Called later, it only starts the build. An effect that switches shaders keeps drawing with the old one until `prepare()` of the new one returns true.
  - On WebGL it returns true and compiles nothing, so WebGL timing does not change.
- A chain frame is drawn whole or not at all. The backend has `beginBatch()` / `endBatch(commit)`, and `draw()` / `clear()` return false when their pipeline is not built.
  WebGPU records the chain's frame in its own command encoder and drops it when a draw skipped. The host undoes that frame's persistent swaps.
  The element then shows as HTML (`pendingOpacity`), and hides again on the next drawn frame. On WebGL nothing skips, and elements hide at `add()` as before.
- A post-effect chain only takes over once its declared pipelines are ready. A frame it can't draw copies the scene to the canvas instead.
- Device loss: chains show as HTML like shader elements; draws skip until the pipelines are built again.
- `ctx.backend` is `"webgl"` or `"webgpu"`. Effects need it to pass y in the space each language expects (`ctx.mouse` as uv).
- `ctx.gl` keeps its type. On WebGPU it is a non-enumerable getter that throws, so GLSL effects compile unchanged and spreading the context still works.
- `ctx.device` is not exposed yet. It changes on every device loss, and effects have no way to encode into the frame's command encoder. Decide with compute shaders.
- WebGPU snaps effect viewports to integers the way WebGL does (it truncates the bottom-left rect), so both backends cover the same pixels.
  A viewport past the target is clipped, and the vertex stage stretches the quad so the visible part maps as before.
- Clearing part of a target (`ctx.clear()` on a stage output) draws with a clear pipeline.
- Not on WebGPU yet, each throws a `[VFX-JS]` error: `vert`, custom geometry, depth, cull, several targets, mipmaps, MSAA, `readPixels`, `ctx.gl`, `wrapTexture(WebGLTexture)`, transitions, capture.
- Ported with hand-written WGSL next to the GLSL: `DuotoneEffect`, `ChromaticEffect`, `BloomEffect` (with the shared pyramid upsample), `FluidEffect`.
  WGSL uses top-left space; Fluid only needs the mouse in top-left uv because each sim step is mirror-symmetric.
  Effects whose noise or hash depends on absolute y (`RgbShiftEffect`, `VoronoiEffect`) would draw a mirrored pattern in native top-left WGSL. They wait for the naga build, which makes both backends draw the WGSL picture (done in step 2).
- Measured (M4 Max, Chrome headless on Metal): a deliberately heavy effect builds for 3.6 s with no rAF gap over one frame, and the element shows as HTML until it is ready.
  A blend state about doubles the build time of the same pipeline in Chrome (1.6 s without blending in a bare page).
  A 240 KB WGSL module costs one 150 ms gap when it is created, in a bare page too.

Effect API, next steps:

- Check Safari 26 before this API is fixed.

Effect API, step 2 (done): WGSL as the one source of built-in effects, GLSL made by naga.

- Source: `packages/effects/src/shaders/<name>.wgsl.ts` exports `wgsl`, a record of WGSL fragment modules.
  An effect with variants builds one key per variant there.
- `pnpm --filter @vfx-js/effects gen:glsl` runs `packages/vfx-js/scripts/gen-glsl.mjs`.
  For each source it runs naga 30.0.2 (`--profile es300 --keep-coordinate-space`), patches the output and writes `<name>.glsl.ts` with the same keys.
  The output is committed. The normal build and CI need no Rust: a Vitest test hashes the WGSL and the generator files and fails on stale output, naming the command.
- The patch (`packages/vfx-js/src/wgsl-to-glsl/patch.ts`, build time only, unit-tested) makes the GLSL read top-left while all WebGL data stays bottom-up:
  - `gl_FragCoord` goes through a helper that flips y with the target height (`vfxTargetHeight`).
  - `texture`, `textureLod`, `textureGrad`, `texelFetch` and the offset forms flip y at the read.
  - `dFdy` is negated.
  - Texture names come back: naga's `_group_0_binding_N_fs` becomes the WGSL name, so the WebGL backend binds them by name as for hand-written GLSL. This replaces the planned sampler-name map.
  - It adds only the helpers a shader uses.
  - It fails the build on any texture or derivative builtin it does not know (`textureGather`, `textureProj`, `dFdyFine`, ...), on cube, 3D, array, shadow and integer samplers, on inputs other than `@location(0..2) vec2f`, on more than one output, and on a `matCx2` in the uniform struct (std140 puts its columns 16 bytes apart, WGSL 8).
  - naga itself fails on a texture used with two samplers and on `textureNumLevels` in GLSL ES.
- One shader in a built-in effect is an `EffectWgslModule` (experimental export): `{ code, glsl: () => Promise<string> }`, passed as `wgsl` with no `frag`.
  `@vfx-js/effects` makes them with a small helper; `glsl` is a dynamic import of the `.glsl.ts` chunk.
  - WebGPU runs `code` and never loads the GLSL.
  - WebGL calls `glsl()` once per module, then compiles inside a frame, as for a string.
    Until it has loaded, `ctx.prepare()` returns false and a draw skips, so the element shows as HTML, as with an unready pipeline on WebGPU.
    At `add()`, WebGL now hides the element only once the chain's prepared shaders are ready.
  - Effects stay sync to construct. Hand-written GLSL effects do not change.
- The WebGL backend runs generated GLSL (`language: "glsl-from-wgsl"`):
  - Its own vertex stage: clip position as given, uv with y = 0 at the top, rect uniforms top-left.
  - Uniforms are top-left, as WGSL gets them: no `toBottomLeft`.
  - The uniform struct sits in naga's one `std140` block. It is packed with the WGSL layout code (`packUniforms`), and each compile checks offsets, array and matrix strides against `getActiveUniforms`; a mismatch throws.
  - Each draw sets `vfxTargetHeight`.
- Uploads: the library's only upload path (`Texture`: images, canvases, videos, bitmaps, the 1x1 blank) already set `UNPACK_FLIP_Y_WEBGL`, and nothing changed.
  The library has no typed-array upload path; effects that upload data through `ctx.gl` stay as they are (none is converted).
- Converted, hand-written GLSL deleted: `BloomEffect` (and the shared upsample, which `SwirlParticleEffect` now uses too), `ChromaticEffect`, `DuotoneEffect`, `FluidEffect`, `RgbShiftEffect`, `VoronoiEffect`, `HalftoneEffect`, `DitherEffect`, `GradientMapEffect`, `TilePixelateEffect`, `PixelateEffect`.
  - Where the look depends on absolute y (cell grids, noise, hash), the WGSL works in a bottom-up space (`1 - uv.y`), so the WebGL picture stays.
    `DitherEffect` uses `-position.y`: the target height it lacks cancels out.
  - Picture changes, only in noise: `BloomEffect` with `dither` > 0 and `GradientMapEffect` with `scatter` > 0 hash the top-left pixel position.
- Measured (M4 Max, Chrome headless on Metal):
  - WebGL before and after: the converted effects draw the same picture up to float rounding (max 1/255 in most stories).
    Shaders that decide on a knife edge differ in a few pixels: `TilePixelateEffect` with `gap: 0` (pixels exactly on a triangle's diagonal), `HalftoneEffect` (a dot centre exactly on a texel edge), and the chaotic `FluidEffect`.
  - WebGPU and WebGL after: the same, up to rounding, at pixel ratio 1 and 2. Chains that mix hand-written and generated GLSL, in either order, match the hand-written chain.
  - Every other story draws the same as before on WebGL.
  - Generated GLSL is 1.66 times the hand-written size over the 11 effects (66 KB vs 40 KB, 17 KB vs 15 KB gzipped).
    No first draw takes more than one frame either way; the GL compile and link calls take at most 12 ms per effect.
  - App with one effect on WebGPU only (esbuild, minified): the GLSL chunk keeps 1.9 KB (Duotone) and 10.7 KB (Bloom) out of the entry chunk. The WGSL reflection moved from the WebGPU chunk into the main one (3 KB), since the WebGL backend uses it too.

Not done in step 2: core's shader presets, Bubble and Glass.

Effect API, step 3 (done): the remaining GPU features, on both backends, from one WGSL source.

What the effects that still need porting use (effects already in WGSL left out):

| Effect | Effect API features | Raw `ctx.gl` | Becomes |
| --- | --- | --- | --- |
| `BubbleEffect` | `wrapTexture`, `textureLod`, `texelFetch` | RGBA32F nearest data textures from `Float32Array` (sphere/cell/index grids, the thin-film LUT), re-uploaded with `texSubImage2D` each drift step; via `_scene3d`: RGBA16F SDF, RGBA16F palette with its own mip levels | `createDataTexture` (with `mipmaps` for the palette), `update()` |
| `GlassEffect` | `samples`, `wrapTexture`, `readPixels` (via `_source`) | RGBA32F SDF and relief from `Float32Array`; `_scene3d` palette as above | `createDataTexture` |
| `SwirlParticleEffect` | `vert`, `geometry` (points, instancing, `drawRange`), `depth`, `depthTest`, `depthWrite`, `samples`, several targets, `texelFetch`, `textureLod` | RGBA16F SDF, RGBA32F spawn table, RGBA8 palette (`texSubImage2D` on change); `MAX_TEXTURE_SIZE`; `OES_texture_float_linear` | `createDataTexture`, `capabilities.maxTextureSize` / `float32Filterable`; sized points become instanced quads |
| `ParticleEffect` | `vert`, `geometry` (points, instancing), `texelFetch` | RGBA32F spawn texture, `texSubImage2D` per frame; `gl.POINTS` spawn pass of 1 px points | `createDataTexture` + `update()`; the 1 px points stay points |
| `JpegGlitchEffect` | `readPixels`, `wrapTexture` | RGBA8 texture uploaded from a canvas with `UNPACK_FLIP_Y` | `wrapTexture(canvas, { autoUpdate: false })` + `update()` |
| `HoloEffect` | `vert` (glare passes), `samples`, `mipmap`, `readPixels`, `texelFetch`, `textureLod`, `textureGrad` | `getExtension("WEBGL_debug_renderer_info")` / `RENDERER` for its quality tier | `capabilities.renderer`; spectral arrays and the env cube are already 2D atlases |
| `LightStreakEffect`, `ParticleExplodeEffect` | `vert`, `geometry`, instancing, `gl_InstanceID`, `texelFetch` | none | `@vertex` + `geometry` |
| `AsciiEffect`, `MatrixEffect` | `wrapTexture` (atlas canvas) | none | as they are |
| `PixelSortEffect`, `BadJpegEffect` | `texelFetch` | none | as they are |

No effect needs integer textures, 2D arrays, 3D or cube textures, `gl_FragDepth`, `gl_PointCoord` on WebGPU, stencil, or blits of regions.

Added to the Effect API:

- A `@vertex` entry point in the `wgsl` module replaces the library's vertex stage. The draw then needs `geometry`; without `@vertex`, custom geometry throws on both backends.
  - Attributes match the `@location` inputs by name (parameters or struct members), as GLSL `in` names do.
  - The stage writes WebGPU clip space: y up, z in 0..1, CCW front faces.
  - The library's values reach it by name through the group 0 struct, as in the fragment stage (`contentRectUv`, `srcRectUv`). Group 1 stays private.
  - On WebGPU the backend renames the user's entry point to a plain function and adds `vfx_vertex_main`, which calls it and maps the clip position into the viewport clipped to the target (`p.xy * quad.xy + quad.zw * p.w`, the same `quad` the library stage uses). The module's group 0 is visible to both stages.
  - The build runs naga on the `@vertex` too (`--keep-coordinate-space`) and writes `{ vert, frag }`. The vertex patch flips texture reads like the fragment patch, names textures after the WGSL, wraps `main` to map clip z to GL's -1..1 (`z' = 2z - w`, so both backends clip and store the same depth) and sets `gl_PointSize = 1.0` (WebGPU points are 1 px; GLSL leaves it undefined). Position, `front_facing` and cull then agree on the canvas and on targets, with no y flip.
  - The fragment patch takes any inputs when the module has a `@vertex`, and outputs `@location(0..n-1)`.
  - WebGL binds the generated attributes by location from the WGSL reflection; each stage's copy of the uniform block binds to the same buffer.
- `EffectGeometry` on WebGPU: vertex buffers per attribute (rows padded to 4 bytes), `uint16`/`uint32` indices, instancing, `drawRange`, and all four modes (`point-list` is 1 px). 8- and 16-bit attributes with 3 components throw: WebGPU has no such format.
  - Sized points (`SwirlParticleEffect`) become instanced quads in the effect: 6 vertices per instance, the corner from `vertex_index`.
- Depth: `depth24plus` (WebGL: `DEPTH_COMPONENT24`), attached only to draws that test or write depth. `depthWrite` without `depthTest` is compare `always`, as on WebGL.
  - `rt.depthTexture` binds as `unfilterable-float`, read with `textureLoad`. A texture declared with no `<name>Sampler` binds that way, so data textures of any float format and depth read the same.
  - With `samples: 4`, a depth resolve pass copies sample 0 into the sampled depth texture when it is read after a draw, as WebGL's depth blit does.
- Several targets: one pipeline target per member, depth from the first member that has it.
- MSAA: draws go into a 4-sample texture with the target's texture as `resolveTarget`, so each pass resolves. `rg32f` can't take 4 samples and throws.
- Mipmaps: targets get a full chain; generation is a blit chain of render passes. The mip filter follows the min filter, as on WebGL.
- `ctx.readPixels()` on WebGPU: `copyTextureToBuffer` recorded where it is called (in the open batch or frame), then `mapAsync` after the frame's submit. A dropped batch keeps its reads: the copy is recorded again outside the batch. Outside a frame the copy is submitted at once. Rows are top-down already; formats unpack to RGBA (BGRA canvas swapped, halves decoded, missing channels 0, alpha 1). Cancel and settle work as on WebGL, and a lost device rejects pending reads.
- `ctx.createDataTexture(data, { size, format, filter, wrap, mipmaps, keepData })` (`rgba8`, `rgba16f`, `rgba32f`): the texture keeps the array; `update()` uploads it again, and a restore does too. WebGL uploads with `UNPACK_FLIP_Y_WEBGL`, so row 0 is row 0 for `textureLoad` on both backends.
  - `keepData: false` uploads at once (WebGL too) and drops the arrays. `update()` then throws, and a restore leaves the texture blank. `ctx.onContextRestored(cb)` runs after a WebGPU device restore too, so the effect makes it again there.
  - WebGPU uploads with `queue.writeTexture` when the texture is bound, so an update between two draws of one frame reaches both. Update at most once per frame, before the draws that read it.
- `ctx.capabilities`: `maxTextureSize`, `maxDrawTargets`, `float32Filterable`, `float32Blendable`, `renderer`.
- Internal passes that build async (mip blits, the depth resolve) drop the frame like a draw whose pipeline is not built, so the element shows as HTML. Their pipelines start building when such a target is made.
- Pipeline identity: blend, every target format, sample count, topology and strip index format, the vertex buffer layout (location, format, stride, step mode per attribute), depth write and compare, and cull. `ctx.prepare()` derives all of it from the draw options and target handles, target arrays included.
- Device loss rebuilds data textures (from the kept arrays), depth, MSAA and mip targets, geometry buffers and the internal pipelines.
- `ctx.device` is not exposed. After the above, no built-in effect needs raw device access. Decide it with compute shaders.

Measured (M4 Max, Chrome headless on Metal):

- `textureGrad` in the patch: correct. With 16x anisotropic filtering, stripes along one diagonal and the major gradient along it or across it, the patched GLSL matches WebGPU exactly (mean diff 0 in every quadrant). The same GLSL without the component flips swaps sharp and blurred quadrants (mean diff 110/255). With isotropic filtering the sign can't show: the LOD only uses the gradient lengths.

Compute shaders would help `ParticleEffect`, `SwirlParticleEffect` and `FluidEffect` (state updates, scatter writes such as the 1 px spawn pass), `BubbleEffect`'s foam grid build, and `PixelSortEffect`.

Rules for the WebGL backend:

- One orientation for all data: textures and targets are bottom-up, as before.
  Hand-written GLSL and generated GLSL share them, with no flip pass between the two.
- Every upload sets `UNPACK_FLIP_Y_WEBGL`, so row 0 of an image or a data texture is row 0 in WGSL.
- Each draw of generated GLSL sets the target height uniform for the `gl_FragCoord` helper.
- The vertex stage for generated GLSL leaves the clip position alone and gives uv with y = 0 at the top.
- A vertex stage generated from a `@vertex` leaves x and y alone and maps z from 0..1 to -1..1.

Rule for shaders:

- Call `fwidth`, `dpdx` and `dpdy` only in uniform control flow, outside branches and loops.
  Then the WGSL needs no `diagnostic(off, derivative_uniformity)`, and the backends agree.
  None of the converted effects needed it.
  Chrome's WGSL compiler also takes them after a loop that breaks on pixel data, and inside a loop whose bounds and breaks are uniform; not inside an `if` on pixel data.
- `textureSample` needs uniform control flow too. Sample before the branch and `select`, or use `textureSampleLevel(..., 0.0)` where there are no mips.
- On WebGPU, give hot loops a constant bound and `break` on the real count, and keep divisions and calls out of `select()` arms (see `CONTRIBUTING.md`).

Effect API, step 3b: `BubbleEffect` and `GlassEffect` in WGSL (done).

- `shaders/bubble.wgsl.ts` builds one shader per containment mode (0 none, 1 cut flat, 2 squashed) and backdrop kind (none, 4 patterns, image): 18 keys, each built when first read.
  The shared code is WGSL too: `_scene3d.wgsl.ts` (backdrop, palette, lights), `_silhouette.wgsl.ts` (the field and its extrusion), `_simplex3.wgsl.ts` (`snoiseD`), and the output passes (`scene3d.wgsl.ts`: tone map, FXAA, copy) and the capture copy (`capture.wgsl.ts`).
  The structure tuned for compile time stays: films shaded in one place, the backdrop sampled in one place, only the mode's own path compiled in.
- `shaders/glass.wgsl.ts` builds one shader per backdrop kind: 6 keys.
- `glslChunks`: the generator writes each key's GLSL to its own file, and `<name>.glsl.ts` maps keys to dynamic imports, so WebGL loads only the variant it draws (one file of all 18 would be 1.2 MB, 274 KB gzipped).
- Data: the field, the relief, the LUT, the palette (with its mip levels) and the sphere and grid tables are `createDataTexture`s; the drift calls `update()`.
  The arrays did not change: row 0 was row 0 for `texelFetch` before, and is for `textureLoad` now.
  Data textures restore themselves, so for `BubbleEffect` a lost context only restarts a readback in flight.
  `GlassEffect` makes its field and relief with `keepData: false` (see below), so it lets go of the arrays, and reads the element again after a lost context or device, as before.
- The backdrop image is copied into its mipmapped target every frame, as videos were: a dropped frame (a pipeline still building, a lost device) loses a copy made in it, and an effect can't tell.
- Derivatives: the backdrop a film reflects was filtered by `fwidth` of its hit point, called inside the walk's loops.
  The WGSL computes that footprint with ray differentials instead: the film point slides along the film from pixel to pixel, and a round film turns its normal by 1 / radius with it.
  The backdrop seen past the foam keeps `fwidth`, taken at the top of `main`.
  `GlassEffect` keeps `fwidth` for its backdrop lookups: it traces each layer inside a branch, takes `fwidth` of the backdrop point of the reflection and of each path's exit ray on every pixel, outside any branch, then shades the layer inside the branch. Each wavelength blends the footprints of its two paths.
  Where neighbouring pixels agree, the footprints of the traced paths are the ones before.
  Its spectrum jitter hashes the pixel counted from the bottom (`sceneHeight - y`), as the GLSL did.
- Variants: the first shader starts building on the first frame, while the bubbles are placed.
  A change of mode or backdrop kind keeps drawing the current shader (with its own kind of backdrop) until `prepare()` of the next returns true.
  On WebGL that is when its GLSL has loaded; the compile itself still blocks.
- Until the scene shader is ready and the foam or shape is placed, the output is transparent, as before.
  On WebGPU the output passes are declared in `init()`, so the element shows as HTML while they build. On WebGL nothing is declared: the element hides at `add()` as before, and the output passes load in `output()`.

Measured (M4 Max, Chrome headless on Metal, 1000×700 px at pixel ratio 2, the logo at 80 vw; a new browser per run and a salt in the shader, 4 runs each; median):

| Bubble | WebGPU pipeline | WebGPU max rAF gap | WebGL compile+link, now / before | WebGL first-draw stall, now / before | WebGL switch stall, now / before | frame, WebGPU / WebGL now / before |
| --- | --- | --- | --- | --- | --- | --- |
| containment 0 | 311 ms | 18 ms | 171 / 153 ms | 176 / 306 ms | 178 / 139 ms | 1.31 / 2.50 / 2.18 ms |
| containment 0.5 | 445 ms | 18 ms | 189 / 166 ms | 193 / 408 ms | 163 / 152 ms | 3.29 / 4.66 / 4.31 ms |
| containment 1 | 368 ms | 18 ms | 180 / 159 ms | 184 / 353 ms | 177 / 142 ms | 2.31 / 3.51 / 3.19 ms |
| 0.5, "flow" backdrop | 522 ms | 18 ms | 198 / 174 ms | 202 / 466 ms | 167 / 139 ms | 4.36 / 5.70 / 5.36 ms |

- WebGPU: no frame drops, at start or on a switch. `createShaderModule` takes under 0.2 ms for these 41–47 KB modules.
- WebGL: the generated GLSL compiles 1.1 times as long as the hand-written one. The first-draw stall is shorter than before because the compile now runs in an earlier frame, while the foam is placed; the hand-written shader compiled on the first frame that drew it, and that frame took 150–290 ms more than the compile. A switch stalls 1.1 to 1.3 times as long as before.
- Frame time on WebGL is 6 to 15 % longer than before (naga's code and the ray differentials); WebGPU takes 24 to 48 % less than WebGL.
- Generated GLSL is 57–75 KB per variant (14–17 KB gzipped) against 50 KB (15 KB) for the hand-written template.
- Pictures (Storybook, deterministic mode, 600×600, pixel ratio 1 and 2): the backdrop and the foam's shape are the same as before on WebGL. Up to 0.4 % of the pixels differ by more than 16/255, along film edges and the container's wall, where the backdrop's footprint now comes from the ray differentials (they take the wall as flat). WebGPU matches the new WebGL up to rim speckle (at most 0.04 %). After a lost device the picture comes back the same.

| Glass | WebGPU pipeline | WebGPU max rAF gap | WebGL compile+link, now / before | WebGL first-draw stall, now / before | WebGL switch stall, now / before | frame, WebGPU / WebGL now / before |
| --- | --- | --- | --- | --- | --- | --- |
| "stripes" | 285 ms | 18 ms | 166 / 135 ms | 174 / 306 ms | 136 / 106 ms | 0.91 / 1.00 / 0.96 ms |
| "flow" | 310 ms | 18 ms | 166 / 135 ms | 174 / 350 ms | 139 / 106 ms | 1.11 / 1.25 / 1.21 ms |

- The switch is "stripes" to "marble" and back. Generated GLSL is 40–41 KB per variant (10 KB gzipped) against 28 KB (9 KB).
- Measured again after the footprint rework (same method, the same session for all columns).
  Shading both layers on every pixel cost 0.4 ms of a 1.4 ms frame on WebGL: 91 % of the target has no glass, 9 % one layer, 0.1 % two.
  Taking `fwidth` once per path on every pixel and shading inside the branch costs 3 % (WebGPU) to 6 % (WebGL) more than shading with derivatives inside the branch (`diagnostic(off, derivative_uniformity)`, not used). WebGL is 3–4 % slower than the hand-written GLSL, from naga's code; WebGPU is faster than either.
- The first WebGPU runs showed one 36 ms gap: the 16-bit upload converted the 4 M floats of the field in a JS loop (26 ms). The backend now converts with `Float16Array` (3.5 ms, the same bits).
- Pictures: the same as before on WebGL apart from refraction speckle and a few caustic edges (up to 0.33 % of the pixels over 16/255 at pixel ratio 1, 0.24 % at 2; the per-path footprints about double the speckle of the first port). WebGPU against the new WebGL: up to 0.9 % at pixel ratio 1 on the sharp patterns, fine speckle all over the glass, and 0.007 % at pixel ratio 2. The same after a lost device or context.
- Memory: with `keepData: false` for the field and relief, the page's array buffers after GC drop from 61.8 MB to 7.3 MB (the logo at 80 vw, pixel ratio 2, with a relief), as low as before the port (7.2 MB).
- App bundle (esbuild, minified): the entry chunk with `BubbleEffect` grows by 2.5 KB (0.8 KB gzipped), with `GlassEffect` by 0.6 KB (0.4 KB): the WGSL templates replace the GLSL ones. On WebGL a page loads the scene passes (4 KB), the capture copy (1 KB) and the variant it draws.

Effect API, step 4a: the remaining fullscreen effects and the shader presets in WGSL (done).

- Converted, hand-written GLSL deleted: `AsciiEffect`, `BadJpegEffect`, `ColoredEdgesEffect`, `DatamoshEffect`, `GlitchEffect`, `HueShiftEffect`, `MatrixEffect`, `PatternRefractionEffect`, `PixelStretchEffect`, `PixelSortEffect`, `RainbowEffect`, `RgbGlitchEffect`, `ScanlineEffect`, `SinewaveEffect`, `SliceShiftEffect`, `TritoneEffect`, `VignetteEffect`, `WarpEffect`.
  - Where the look depends on absolute y (noise rows, slices, scanlines, 8×8 blocks, sort direction, Bayer dither), the WGSL works bottom-up, so the WebGL picture stays.
  - Params measured from the bottom stay so: `centerY` and `angle` of `PixelStretchEffect`, `PatternRefractionEffect`, `SliceShiftEffect` and `WarpEffect`.
  - Effects that draw into targets made in `render()` (`DatamoshEffect`, `PixelSortEffect`, `BadJpegEffect`) prepare those pipelines in `init()` on 1×1 stand-in targets of the same formats, since a pipeline is keyed on the format.
- Shader presets: one WGSL source per preset in `packages/vfx-js/src/presets/`, GLSL made by the same generator (`pnpm --filter @vfx-js/core gen:glsl`).
  - The presets work in uv with y = 0 at the bottom, as the GLSL did. Every preset draws today's picture on WebGL.
  - `preset-shaders.ts` loads each preset on first use: WebGPU loads its WGSL, WebGL its WGSL (for the uniform layout) and GLSL. `add()` waits for it, so the element shows as HTML until then. A preset post effect starts once it has loaded; until then the scene draws straight to the canvas.
  - Text elements have a ceiled rect while `resolution` is not. GLSL measured uv from the rect's bottom edge, so the player passes `vfxOffsetHeight` (the rect height `offset` belongs to) and the presets measure from there.
  - The `shaders` export (preset GLSL strings) is gone.
- `DatamoshEffect` and `PixelSortEffect` prepare only the shaders their current params draw, and prepare others when the params change, keeping the old variant until they are ready. Preparing every variant in `init()` made WebGL compile them all in one frame (Datamosh: 11 programs, 0.5 s).
  After `enable()`, `DatamoshEffect` passes its input through (`ctx.blit`) until its shaders are ready.
  The host starts building the blit's pipeline when `init()` ends, so on WebGPU this pass-through drops no frame (it showed the element as HTML for one frame).
- Measured (M4 Max, Chrome headless on Metal, 600×600, pixel ratio 1 and 2):
  - WebGL before and after: every converted effect and preset draws the same picture up to float rounding (max 1–3/255), apart from knife edges: a few pixels in the `halftone` preset (14–16 px, also between WebGPU and the old GLSL), single pixel rows where a cell edge falls on a pixel centre at pixel ratio 2 (`PixelSortEffect`), and a few cells of the rotated sort.
  - WebGPU and WebGL after: the same, plus knife-edge rows (`MatrixEffect` and `ScanlineEffect` at pixel ratio 2, `PixelSortEffect` on the element's edge row) and `DatamoshEffect`'s feedback loop, where ties in the motion search flip (up to 500 px).
  - Time-dependent effects and presets match at three clock values. Every other story draws the same as before on WebGL.
  - WebGL compile and link, generated vs hand-written GLSL (salted, new browser, median of 3): 0.95–1.08 times for single-shader effects and presets.
  - App bundle (esbuild, minified): the entry chunk shrinks from 163.3 KB to 147.4 KB (50.0 to 47.0 KB gzipped). A page with `shader: "rgbShift"` loads 6.0 KB more on WebGL (2.5 KB gzipped: the preset's WGSL and GLSL and the shared preset code) and 2.8 KB on WebGPU (1.4 KB).

Effect API, step 4b: the last effects in WGSL (done). Every effect in `@vfx-js/effects` runs on WebGPU, and none uses `ctx.gl`.

- Converted, hand-written GLSL and raw GL deleted: `LightStreakEffect`, `ParticleExplodeEffect`, `ParticleEffect`, `JPEGGlitchEffect`, `SwirlParticleEffect`, `HoloEffect` (and `holo/static`). No core API was added.
  - Uploads: `ParticleEffect`'s spawn table, `SwirlParticleEffect`'s field, spawn table and palette are `createDataTexture`s with `update()`; `JPEGGlitchEffect` uploads its canvas with `wrapTexture(canvas, { autoUpdate: false })`.
  - `SwirlParticleEffect` reads `capabilities.maxTextureSize` and `float32Filterable` / `float32Blendable`. Its fireflies (sized points) are instanced quads of the same size in px; the 1 px spawn points of `ParticleEffect` stay points.
  - `HoloEffect`'s quality tier reads `capabilities.renderer`. On the M4 Max it reports `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Max, Unspecified Version)` on WebGL and `apple metal-3` on WebGPU; both give the high tier (an `apple` vendor now counts as high).
  - Holo has one shader per material and tier (`shaders/holo-<material>.wgsl.ts`, `glslChunks`), built when first used. Its WGSL keeps holospot's bottom-up card space, so the WebGL picture stays.
  - Variants: each effect prepares what its params draw and keeps drawing the current shader until the next is ready. `ParticleExplodeEffect` starts building its burst shaders after `init()` and holds a burst until they are ready, so WebGL compiles them at the first burst, as before.
  - Startup on WebGL is as before: `SwirlParticleEffect` declares its output pass only on WebGPU and stays transparent until the shape is ready; `HoloEffect` shows the element until its shaders load, then the whole effect.
- Picture changes:
  - `ParticleEffect`: the old raw `texSubImage2D` upload lost most fresh spawns, so fewer particles showed, mostly near the pointer. The same old shaders with only the upload switched to `createDataTexture` draw the new picture exactly. The new picture follows the code: particles spawn within `radius` of the pointer.
  - Sized sprites (`SwirlParticleEffect` fireflies) rasterize as quads instead of points: edge pixels differ, size and position do not.
  - MSAA edges differ between backends: WebGL stores targets bottom-up, so the GPU's 4-sample pattern lands mirrored on the content. Coverage, size and position agree.
- Stories: `driveVrt` waits for the shaders to load before its fixed steps; generated GLSL loads after `add()`, and frames before that are dropped.
- Measured (M4 Max, Chrome headless on Metal, 1000×700 at pixel ratio 2, a new browser per run, 3 runs; frame time is GPU-complete, 15 samples of 30 frames):

  | Effect | frame, WebGL before / after / WebGPU | WebGL compile+link, before / after | WebGL first-frame gap, before / after |
  | --- | --- | --- | --- |
  | `LightStreakEffect` | 1.20–1.24 / 1.20–1.22 / 1.19 ms | 130–229 / 133–134 ms | 207–303 / 211–214 ms |
  | `ParticleExplodeEffect` | 0.16–0.17 / 0.16–0.17 / 0.09 ms | 34–35 / 34–35 ms | 62–71 / 62–74 ms |
  | `ParticleEffect` | 1.63–1.65 / 1.62–1.67 / 1.59–1.62 ms | 129–134 / 131–136 ms | 197–212 / 211–219 ms |
  | `JPEGGlitchEffect` | 0.09 / 0.09 / 0.09–0.10 ms | 40–41 / 35–36 ms | 74–85 / 70–82 ms |
  | `SwirlParticleEffect` | 1.19–1.21 / 1.13 / 0.91–0.93 ms | 455–467 / 470–476 ms | 533–548 / 530–543 ms |
  | `HoloEffect`, default | 1.95 / 2.67 / 1.73 ms | 524 / 574 ms | 930 / 955 ms |
  | `HoloEffect`, sparkle high | 4.75 / 5.44 / 4.98 ms | | |
  | `HoloEffect`, prism medium | 2.00 / 2.73 / 1.75 ms | | |

  - `HoloEffect` on WebGL was 15–37 % slower than its hand-written GLSL. The cause: naga writes each `for` loop as `while(true)` with a `loop_init` flag, so ANGLE can't tell that it ends and adds a volatile store to each iteration; Metal then no longer unrolls the loop or keeps the arrays it indexes in registers. `besselJ` alone cost 0.43 ms of the 0.72 ms gap in prism medium. The patch now turns loops with a constant count and no calls to module functions back into `for (int i = a; i < N; i++)`. Turning every loop back makes sparkle high 0.2–0.4 ms slower (unrolled large bodies), so loops that call functions keep naga's form.
  - After (same method, median of 3 new browsers): WebGL default 2.17 ms (old 1.97–2.28), prism medium 2.21 (old 2.01), sparkle high 4.87 (4.76), nebula medium 4.06 (3.96), shatter high 4.60 (4.34); WebGPU is unchanged.
  - Uniform block against plain uniforms on WebGL (measured, not applied). A patch variant turned naga's block into plain uniforms named after the WGSL fields, and the backend set them by name, skipping unchanged values. Block / plain, median of 3–5 new browsers in one session: sparkle high 4.87 / 4.69 ms, nebula medium 4.06 / 4.11, shatter high 4.61 / 4.70. Every other Holo material, Bubble, Glass, Duotone, Halftone, Bloom and the `rgbShift` preset moved by 0.02 ms or less.
    Keeping arrays and matrices in the block and the rest plain made sparkle high 1.1 ms slower. No rule was never slower, so the block stays.
    Plain uniforms would also lower the guaranteed limit: WebGL2 promises 224 fragment uniform vectors, a block 16 KB (1024 vectors); sparkle declares up to 216 (this Mac allows 1024). CPU time per `render()` did not change (0.065 ms for Holo default).
  - WebGPU was slower than the old WebGL in nebula (5.03 ms against 3.96) and sparkle high (5.00 against 4.76). Timestamp queries put all of it in the card pass (4.66 of 5.17 ms in nebula medium); the passes and formats match the WebGL ones.
    Chrome's WGSL compiler adds a guard (a 64-bit counter and an extra exit) to each loop whose bound is not a constant. That hit the glitter cell loops (`j < nC`), the order loops (`m <= uMaxOrder`), the wave loop, the wear loop (`let NC = 3`) and the layer loops whose bound had `+ min(uMaxOrder, 0)` to stop unrolling.
    `floorDivPos` also ran both of its integer divisions, since `select()` computes both arms; ANGLE turns naga's ternary into a branch.
    The WGSL now uses constant bounds with a `break` on the real count, `const NC` and one division. Card pass: nebula medium 4.66 → 4.06 ms, sparkle high 4.60 → 4.28.
    Not changed, because they got slower: constant bounds on the glitter bin loops (`b < K`, `j < nCell`: +0.05–0.11 ms in nebula), on the IBL loop (+0.9 ms in sparkle high, unrolled), on the Voronoi loop in shatter, and on the guarded march loops of Bubble and Glass (Glass no change, Bubble up to +0.14 ms).
    Bounds checks are not the cost: `disable_robustness` saved 1 %.
  - Frame time (same method, 3 new browsers per cell, all columns interleaved in one session; "old" is the hand-written GLSL: 7bd1b1bf for Holo, 4020dd36 for Bubble and Glass, a6f47a5b for Duotone, Halftone and Bloom, 2f85826e for the preset; ms):

    | Case | old WebGL | WebGL before / after | WebGPU before / after |
    | --- | --- | --- | --- |
    | Holo default | 2.01 | 2.17 / 2.09 | 1.77 / 1.67 |
    | prism medium | 2.01 | 2.22 / 2.14 | 2.08 / 1.68 |
    | sparkle high | 4.77 | 4.87 / 4.79 | 4.99 / 4.69 |
    | nebula medium | 3.96 | 4.06 / 4.06 | 5.03 / 4.43 |
    | shatter high | 4.34 | 4.62 / 4.35 | 4.26 / 3.89 |
    | prism, default tier | 1.65 | 1.81 / 1.83 | 1.42 / 1.43 |
    | sparkle, default tier | 4.77 | 4.85 / 4.77 | 5.03 / 4.73 |
    | nebula, default tier | 3.96 | 4.06 / 4.07 | 5.04 / 4.43 |
    | shatter, default tier | 3.94 | 4.20 / 3.95 | 3.48 / 3.56 |
    | vortex, default tier | 1.67 | 1.86 / 1.83 | 1.42 / 1.37 |
    | emboss, default tier | 1.95 | 2.27 / 2.18 | 1.59 / 1.53 |
    | Bubble, containment 0 / 0.5 / 1 | 1.70 / 3.62 / 2.57 | 1.85 / 3.95 / 2.84 → 1.82 / 3.94 / 2.83 | 0.99 / 2.80 / 1.82 → 0.99 / 2.80 / 1.84 |
    | Glass, stripes / flow | 0.76 / 0.99 | 0.72 / 0.87 → 0.71 / 0.88 | 0.65 / 0.88 → 0.64 / 0.88 |
    | Duotone / Halftone / Bloom | 0.11 / 0.12 / 0.34 | 0.12 / 0.13 / 0.36 | 0.11 / 0.17 / 0.33 |

    Holo rows other than "default" use the card look (emboss: the image look) and a still pointer; "default tier" is what the effect picks on this GPU. Holo default and prism medium run at two speeds from one browser launch to the next (2.1 or 2.4 ms on WebGL), so a median of 3 can land on either.
  - Open: nebula on WebGPU is still 12 % slower than the old WebGL (4.43 ms against 3.96). Holo on WebGL is 0–12 % slower than the old GLSL (prism and emboss at the default tier +11–12 %), Bubble 7–10 %. Halftone on WebGPU takes 0.17 ms against 0.12 on WebGL.
  - Compile cost did not change: WebGL compile and link 546–619 ms for Holo (default, sparkle high, nebula medium), 218 ms Bubble 0.5, 200 ms Glass, 45–49 ms Duotone, first-draw stall within 10 ms of before; switch from prism medium to sparkle high 322 ms compile, 403 ms longest frame. WebGPU pipeline build 503–735 ms for Holo, 2 % shorter than before.
  - Pictures: every Holo material above, grain off and a still pointer, draws exactly the same as before on both backends (0 px differ); WebGPU against WebGL differs in at most 8 px, as before. The full story set on WebGL is the same as before apart from `capture--hide` and `effect-webgpu--fluid`, which differ between two runs of the old build too. A lost WebGL context or WebGPU device still recovers for Holo, Bubble, Glass and Duotone.
  - On WebGPU no effect drops a frame at start (max rAF gap 20–40 ms); the element shows as HTML while the pipelines build (up to 175 ms; Holo 540 ms).
  - Generated GLSL: the patch drops functions `main` doesn't reach (naga writes every function of the module into each stage). Holo is 90–136 KB per material and tier, down from 148–245 KB (vertex stage 54–79 KB to 4–6 KB); all of `@vfx-js/effects` goes from 5.5 MB to 4.0 MB (1.35 to 0.96 MB gzipped).
- Compute shaders would help the `ParticleEffect` advect and spawn scatter, the `ParticleExplodeEffect` position update, and the `SwirlParticleEffect` sim, attribute, history and shadow-blur passes.

Step 5: transitions, capture and html-in-canvas on WebGPU (done).

Inventory before this step (run on WebGPU against WebGL, headless Chrome 159 on Metal): every element source (img, video, 2D canvas, text through dom-to-canvas, `addHTML`, gif), presets, `shader: [{ wgsl }]`, effects, resize, `update`, `remove`, `stop`/`play`, `wrapper`, `overlay`, `overflow`, `intersection` and scroll, `autoCrop`, `wrap`, z order, `pixelRatio`, reduced motion, `postEffect`, `backbuffer`, two WebGPU instances, and a WebGL and a WebGPU instance on one page drew the same as WebGL. What threw: `addTransition`, `capture()`, `captureLive()`. What was wrong:

- An html-in-canvas element whose pipelines were still building showed nothing: the wrapper canvas cleared its first capture a frame after `add`, and "show as HTML" only knew about `opacity`. Measured with a 0.6 s pipeline: 585 ms blank. WebGL had the same gap while generated GLSL loaded.
- `maxTextureSize` was 8192 on WebGPU (the default limit) and 16384 on WebGL.
- `destroy()` left added elements at `opacity: 0`, on both backends.
- Each instance has its own device. Kept: a lost device then only affects one instance.

Done:

- Transitions:
  - `ShaderTransition` takes `wgsl` (a module from the new `transitionWgsl(body, { uniforms })`, or an `EffectWgslModule` with generated GLSL) next to `frag`. WebGL runs `frag` if given, else the module's GLSL; WebGPU runs `wgsl`. A missing language throws in `init()`, so the run logs it and cuts to the new content.
  - `transitionWgsl` gives the same helpers as the GLSL prelude, in top-left uv. "from" is reserved in WGSL, so the old side binds as `fromTexture`.
  - `Crossfade` and every preset in `@vfx-js/transitions` are WGSL with GLSL made by naga (`pnpm --filter @vfx-js/core gen:glsl` for `src/transition/shaders`, `pnpm --filter @vfx-js/transitions gen:glsl`), each with a hash test. They work bottom-up inside, so the WebGL picture stays. `createGLTransition` stays GLSL only.
  - Startup: the slot hides the transition's `ctx.prepare()` calls in `init()` from the chain, so the chain keeps drawing; on the frames that hold the snapshot it asks for those pipelines, and the run starts only once they are built (5 s timeout, then a cut). What shows meanwhile is the held snapshot of the old content, the same picture as before the run. The snapshot itself waits until the copy pipelines are built, since a dropped frame would drop it.
  - `StagedTransition` points its inner stages' `prepare` at the buffers they draw into.
- Capture: the WebGL guard is gone, `capture()` waits for the device, and `captureLive()` skips captures that come before it.
- html-in-canvas: until the overlay draws an element (pipelines building, a dropped frame, a lost device), its wrapper canvas keeps every new capture drawn, so it shows as plain HTML. The first drawn frame clears it.
  Chrome 159 has `GPUQueue.drawElementImageToTexture({ source }, { texture })`. It works with our own device when the wrapper has a 2D context, but it is not faster (2.0 ms to GPU done for a 1200×800 element, against 1.5–1.7 ms for drawElementImage, an OffscreenCanvas copy and `copyExternalImageToTexture`), and it would lose the nested canvas fix and the plain-HTML fallback, so the 2D path stays.
- The bindings' shared config (`useVFXConfig`, `<VFXProvider>`, Vue `useVFXConfig`, Svelte `vfxConfig`) takes `backend`. Astro already passed all `VFXOpts`.
- WebGPU asks for the adapter's `maxTextureDimension2D`. `destroy()` restores the elements' opacity.

Measured (M4 Max, headless Chrome 159 on Metal, 600×600, pixel ratio 1):

- Transition presets, frames at 0, 25, 50, 75 % and after the end, forward and reverse: WebGL after against before is the same up to float rounding (max 3/255; `Crosszoom` at 50 % has one pixel at 20/255, `ZoomBlur` two at 6/255). WebGPU against WebGL: max 3/255, apart from about 2 px in `PixelSortEffect`'s stage of the `Pixelsort` transition. Direction checked by eye (old to new, `swipeUp` moves up); at the end the new content shows and the wrapper canvas is gone. The bindings' transition stories (React Router, Vue, Svelte) run on both backends with no console error.
- Capture: the texture of each source (html-in-canvas div, with and without `hide`, `<img>`, 2D canvas, `captureLive`, and the dom-to-canvas fallback) drawn into a target and read back: same size and bytes on both backends (max diff 0), top row first, premultiplied.
- Cold start, a new browser per run: on WebGPU a preset transition's first run has one 40–50 ms frame, when the element is wrapped; WebGL has the same frame before and after this step. The pipelines then build with no gap. A transition with a deliberately heavy shader (0.55 s to build) holds the old content from the DOM change (50 ms) to its first frame (600 ms), with no frame over 45 ms. On WebGL its compile is one 127 ms frame, before and after. Preset transitions on WebGL: a 90–125 ms frame for the compile, before and after.
- An html-in-canvas element with a 0.6 s pipeline: blank for 585 ms before, plain HTML until its first frame after.

Still throws on WebGPU, by design: GLSL strings (`shader: "<glsl>"`, a `frag`-only pass, `vert` in `VFXPass`), GLSL-only effects and transitions (`createGLTransition` included), `ctx.gl`, `wrapTexture(WebGLTexture)`.

Then the rest:

- Move simulations to compute shaders.
  Each compute effect needs a WebGL2 answer: keep the old code, do nothing, or throw.

### PR 4: Switch the default

- `@vfx-js/core` picks WebGPU when it is there, else WebGL2.
- Add the `/webgl` and `/webgpu` subpaths.

### Release

- Merge the stack once every effect, preset and story draws the same on both backends.
- One major release, with a migration note: the new origin for effects, and how to stay on WebGL2.

## Open questions

- Whether the struct reader in PR 1 is enough for user WGSL. It does not take nested structs or field attributes.
- esbuild writes a chunk for the GLSL of every effect in `@vfx-js/effects`, unused ones too: it keeps dynamic imports of modules it shook out. They are never loaded, but they sit in the output folder.
- Safari WebGPU and Windows behavior.
