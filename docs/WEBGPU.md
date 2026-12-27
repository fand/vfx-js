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
- `ctx.createDataTexture(data, { size, format, filter, wrap, mipmaps })` (`rgba8`, `rgba16f`, `rgba32f`): the texture keeps the array; `update()` uploads it again, and a restore does too. WebGL uploads with `UNPACK_FLIP_Y_WEBGL`, so row 0 is row 0 for `textureLoad` on both backends.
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
- `textureSample` needs uniform control flow too. Sample before the branch and `select`, or use `textureSampleLevel(..., 0.0)` where there are no mips.

Bubble and Glass first:

- These two are why we migrate, so they prove the Effect API.
- Write the WGSL by hand, built from template strings per mode and backdrop kind, as the GLSL is today.
- The build lists every variant and runs naga on each.

To measure with them:

- First-draw freeze of the generated GLSL in WebGL.
  The current GLSL is tuned by hand to compile fast, and naga's output may lose that.
- Image and frame time of the generated GLSL.

Then the rest:

- Shader presets and the other effects.
- Effects that call `ctx.gl` directly need a rewrite: particle, swirl-particle, jpeg-glitch, `_scene3d`, `_holo`. The API they need is in place (step 3).
- Move simulations to compute shaders.
  Each compute effect needs a WebGL2 answer: keep the old code, do nothing, or throw.
- Transitions and capture on WebGPU.

### PR 4: Switch the default

- `@vfx-js/core` picks WebGPU when it is there, else WebGL2.
- Add the `/webgl` and `/webgpu` subpaths.

### Release

- Merge the stack once every effect, preset and story draws the same on both backends.
- One major release, with a migration note: the new origin for effects, and how to stay on WebGL2.

## Open questions

- Whether the struct reader in PR 1 is enough for user WGSL. It does not take nested structs or field attributes.
- esbuild writes a chunk for the GLSL of every effect in `@vfx-js/effects`, unused ones too: it keeps dynamic imports of modules it shook out. They are never loaded, but they sit in the output folder.
- Whether the WebGL2 fallback of Bubble and Glass keeps the hand-written GLSL, if the generated one freezes too long.
- Safari WebGPU and Windows behavior.
