# WebGPU migration

Tracking issue: https://github.com/fand/vfx-js/issues/276

This file is the plan and the state of the work. It describes HEAD of the PR 3 branch (`feat/webgpu-effects`).

## Why

- Heavy effects freeze the page on their first draw.
  With `BubbleEffect` the freeze was 0.75 to 2.9 s before the shader was reworked, and 0.18 to 0.28 s after (Chrome, M4 Max).
- WebGL can't build a pipeline off the main thread.
  `KHR_parallel_shader_compile` only covers the GLSL to MSL step, about 150 ms.
- WebGPU has compute shaders, which particle and fluid effects want.

## What we measured before starting

Details are in the comments of issue #276.

- `createRenderPipelineAsync` drops no frame, even while a 2.7 s pipeline builds.
- The sync `createRenderPipeline` freezes as long as WebGL does. The cost only moves to the first draw.
- A build takes about as long as in WebGL.
- naga converts the Bubble shader both ways: GLSL to WGSL and WGSL to GLSL ES 3.00.
- The film list in `BubbleEffect` stays. On WebGPU it costs at most 0.25 ms per pass; without it the pipeline takes twice as long to build.
- naga does not convert y in fragment code: `@builtin(position)` becomes `gl_FragCoord` and `dpdy` becomes `dFdy` as they are.
- A top-left WGSL shader draws the same image on both backends (pixel diff 0) when the generated GLSL is patched at every texture read, `gl_FragCoord` and `dFdy`, and the WebGL data stays bottom-up.
  This held for uv through variables, reads inside functions, textures passed as parameters, `textureLoad`, level, bias, grad and offset reads, derivatives, multipass, ping-pong, a custom `@vertex`, and chains that mix hand-written and generated GLSL in either order.
- The patched `textureGrad` is correct: with 16x anisotropic filtering and diagonal stripes, the patched GLSL matches WebGPU exactly. Without the component flips it swaps sharp and blurred quadrants (mean diff 110/255).
- `fwidth` called inside branches and loops is undefined, and each compiler picks its own value. This caused most rim differences in the first Bubble port, so the shader rules below ban it.
- Measured later, in PR 3: a deliberately heavy effect builds for 3.6 s with no rAF gap over one frame. A blend state about doubles a pipeline's build time in Chrome (1.6 s without blending, bare page). A 240 KB WGSL module costs one 150 ms gap when it is created.

## Decisions

- **Default backend**: WebGPU, with WebGL2 as the fallback (PR 4). The backend is picked once, when the `VFX` instance is made.
- **Explicit backend**: import from `@vfx-js/core/webgl` or `@vfx-js/core/webgpu` (PR 4).
- **Built-in effects, shader presets and transition presets**: WGSL is the one source. The build makes the GLSL with naga. naga never ships in the runtime.
- **User shaders and effects**: they run only on the backend of their language. To run on both, the user writes GLSL and WGSL.
- **While a pipeline builds**: show the original element as plain HTML.
- **Coordinates**: top-left origin (y down) everywhere outside GLSL. No option to pick the origin. This breaks effects.
- **Vertex shaders in WGSL**: the module may hold a `@vertex` entry point next to the `@fragment` one. Without it the library supplies the vertex stage.
- **One device per `VFX` instance**: a lost device then only affects one instance.
- **Breaking changes are fine**: everything ships in one major release.
- **Windows**: later.

## Conventions

### Coordinates

- WGSL: `@builtin(position)` and uv have y = 0 at the top, as WebGPU defines them. No flip, and draws go straight to the canvas texture with no copy.
- JS side of the Effect API: `outputRect()`, the `dims` rects, `ctx.mouse` and `ctx.mouseViewport` are top-left. `ctx.readPixels()` returns rows top-down; `flipY` and `EffectReadPixelsOpts` are gone.
- The player and the effect chain keep rects top-left inside, so DOM rects pass through with no flip.
- GLSL keeps the GL conventions inside the shader: `gl_FragCoord`, uv and the `mouse` uniform stay bottom-left.
  The WebGL backend flips at its edge, in one place (`packages/vfx-js/src/gl/flip.ts`): viewports, scissors, readback rows, and the uniforms with a y in them (`offset`, `mouse`, `viewport`, `contentRectUv`, `srcRectUv`).
  A `shader:` written in GLSL needs no change.
- Top-left uniforms are measured from the target's top pixel row. A target's pixel height is floored, so WGSL is the exact mirror of GL's picture.
- Effects that pass a y to GLSL flip it themselves: branch on `ctx.backend`.

### Alpha

Same on both backends and in both languages, and the same as on `main` (checked by screenshot: a half-transparent image and text over a colored page, pass-through shaders, diff 0 against the WebGL of `main`).

- Element shaders (`shader`, presets included): `src` is straight; the final pass blends with `"normal"` (`src-alpha`), so the output is straight. Buffer passes write with no blend, so each pass reads what the one before wrote. `backbuffer` holds the previous output after that blend: premultiplied.
- Post effects: `src` is the canvas, premultiplied; the last pass blends with `"premultiplied"`, so the output is premultiplied.
- Effect API: `ctx.src` is premultiplied in every stage; stage outputs too.

### How WGSL gets its inputs

- A module has one `@fragment` entry point and an optional `@vertex` one.
- Uniforms sit in one struct bound as `var<uniform>` at group 0. The library reads the struct from the source and fills fields by name: built-ins (`resolution`, `time`, `contentRectUv`, `srcRectUv`, ...) and user uniforms alike.
  The struct reader takes no nested structs and no field attributes.
- A texture `<name>` pairs with the sampler `<name>Sampler`. A texture with no sampler binds as `unfilterable-float` and is read with `textureLoad`: data textures of any float format and `rt.depthTexture`.
- The library vertex stage gives `@location(0) uv`, `@location(1) uvContent`, `@location(2) uvSrc`, all top-left. It reads its rects from its own uniform at group 1, so group 1 belongs to the library.
- A user `@vertex` stage:
  - Attributes match its `@location` inputs by name, as GLSL `in` names do.
  - It writes WebGPU clip space: y up, z in 0..1, CCW front faces.
  - It reads group 0 like the fragment stage.
  - On WebGPU the backend renames the entry point to a plain function and adds `vfx_vertex_main`, which maps the clip position into the viewport clipped to the target.
  - It needs `geometry`; custom `geometry` without `@vertex` throws on both backends.
- Targets that stand in for the canvas (the post-effect target, backbuffers, chain buffers, a stage output) use the canvas format, so one pipeline draws to all of them.

### Writing WGSL for built-ins

`CONTRIBUTING.md` ("Built-in Effects in WGSL") is the reference. The rules:

- Call `fwidth`, `dpdx` and `dpdy` only in uniform control flow: outside branches and loops.
  Then no `diagnostic(off, derivative_uniformity)` is needed (no shader uses it), and the backends agree.
  Chrome also takes them after a loop that breaks on pixel data, and inside a loop with uniform bounds and breaks, but not inside an `if` on pixel data.
  Where a footprint is needed inside a loop, compute it another way (Bubble uses ray differentials) or take `fwidth` on every pixel before the branch (Glass).
- `textureSample` needs uniform control flow too. Sample before the branch and `select`, or use `textureSampleLevel(..., 0.0)` where there are no mips.
- Loops:
  - On WebGL, a `for` loop with a constant count and no calls to the module's own functions is written back as a GLSL `for`, which drivers unroll. Other loops keep naga's `while(true)` form.
  - On WebGPU, Chrome adds a guard (a 64-bit counter and an extra exit) to each loop whose bound is not a constant (`i < n` with a `let` or uniform `n`, `i < N && ok`, `i < N + min(u, 0)`).
  - In hot loops, use a `const` bound and `break` on the real count. Keep a dynamic bound on a large loop nest that should not be unrolled.
  - Measure both backends after such a change: the same edit makes one shader faster and another slower.
- `select(a, b, cond)` computes both arms. Don't put divisions or calls in both.
- No `matCx2` in the uniform struct: std140 puts its columns 16 bytes apart, WGSL 8.
- Don't name two things `gl`: naga renames the second to `gl_1`, which GLSL reserves.
- Upload CPU data with `ctx.createDataTexture()`, not raw `ctx.gl`.
- Uniforms are top-left on both backends; don't flip y for WebGL.
- Where the look depends on absolute y (cell grids, noise, hash, scanlines, sort direction, Bayer dither), work in a bottom-up space (`1 - uv.y`) so the WebGL picture stays. The presets use `yUpWgsl` from `_common.wgsl.ts`.
- Where a pixel centre can sit exactly on an edge (a cell edge, a shape edge, a diagonal), add 1/100 px toward the side exact math gives. Without it, rounding picks the side, and the backends round differently. `TilePixelateEffect`, `MatrixEffect` and the `halftone` preset do this.

### WebGL backend rules

- All data has one orientation: textures and targets are bottom-up, as before. Hand-written and generated GLSL share them with no flip pass.
- Every upload sets `UNPACK_FLIP_Y_WEBGL`, so row 0 of an image or a data texture is row 0 in WGSL.
- Generated GLSL runs as `language: "glsl-from-wgsl"`:
  - Its vertex stage leaves the clip position alone and gives uv with y = 0 at the top. Rect uniforms are top-left.
  - Each draw sets `vfxTargetHeight` for the `gl_FragCoord` helper.
  - The uniform struct sits in naga's one `std140` block, packed with the WGSL layout code (`packUniforms`). Each compile checks offsets and strides against `getActiveUniforms`; a mismatch throws.
  - A vertex stage generated from `@vertex` leaves x and y alone and maps z from 0..1 to -1..1.
  - Attributes bind by location from the WGSL reflection.

## How the build works

- Sources: `<dir>/<name>.wgsl.ts` exports `wgsl`, a record of WGSL modules, one key per variant. Files starting with `_` hold shared code and get no output.
- `packages/vfx-js/scripts/gen-glsl.mjs <dir>...` runs naga 30.0.2 (`--profile es300 --keep-coordinate-space`, once per entry point), patches the output and writes `<name>.glsl.ts` with the same keys: a fragment string, or `{ vert, frag }` for a module with `@vertex`.
  It needs `naga-cli` on `PATH` or in `$NAGA`, and checks the version.
- With `export const glslChunks = true`, each key goes in `<name>.<key>.glsl.ts`, and `<name>.glsl.ts` maps keys to dynamic imports. Bubble (18 variants), Glass (6) and Holo (one per material and tier) use it. One file of all 18 Bubble variants would be 1.2 MB (274 KB gzipped).
- `gen:glsl` scripts:
  - `@vfx-js/core`: `src/presets` and `src/transition/shaders` (`Crossfade`).
  - `@vfx-js/effects`: `src/shaders`.
  - `@vfx-js/transitions`: `src/shaders`.
  - `storybook`: `src/shaders` (`gpu-features`).
- The output is committed. Build and CI need no Rust.
  Each generated file stores a hash of the WGSL and the generator (`scripts/glsl-hash.mjs`: naga version, `gen-glsl.mjs`, `glsl-hash.mjs`, `patch.ts`, `optimize.ts`).
  A `glsl.test.ts` next to each source dir fails on stale output and names the command: `packages/vfx-js/src/presets`, `packages/vfx-js/src/transition/shaders`, `packages/effects/src/shaders`, `packages/transitions/src/shaders`. Storybook has no such test.
- The patch (`packages/vfx-js/src/wgsl-to-glsl/patch.ts`, build time only, unit-tested) makes the GLSL read top-left while WebGL data stays bottom-up:
  - `gl_FragCoord` goes through a helper that flips y with `vfxTargetHeight`.
  - `texture`, `textureLod`, `textureGrad`, `texelFetch` and the offset forms flip y at the read. `textureGrad` flips the gradient's y components too.
  - `dFdy` is negated.
  - naga's `_group_0_binding_N_fs` names go back to the WGSL names, so the WebGL backend binds textures by name.
  - It adds only the helpers a shader uses.
  - The vertex patch wraps `main` to map clip z to GL's range (`z' = 2z - w`) and sets `gl_PointSize = 1.0` (WebGPU points are 1 px).
  - It fails the build on texture or derivative builtins it doesn't know (`textureGather`, `textureProj`, `dFdyFine`, ...), on cube, 3D, array, shadow, multisample and integer samplers, on `gl_PointCoord`, `gl_FragDepth` and sample builtins, on fragment inputs other than `@location(0..2) vec2f` (unless the module has `@vertex`), on outputs that are not `@location(0..n-1)`, on more than one uniform block, on a `matCx2` in the block, and on `gl_N` names.
  - naga itself fails on a texture used with two samplers and on `textureNumLevels`.
- `packages/vfx-js/src/wgsl-to-glsl/optimize.ts`, run by the patch:
  - `forLoops`: turns naga's `while(true)` loops with a constant count and no calls to module functions back into `for`.
  - `pruneFunctions`: drops functions `main` doesn't reach (naga writes every function into each stage).
- Runtime: a built-in shader is an `EffectWgslModule` (experimental export), `{ code, glsl: () => Promise<EffectGlsl> }`, passed as `wgsl` with no `frag`.
  `@vfx-js/effects` makes them with `wgslModules` / `wgslChunkModules` (`src/_wgsl-module.ts`).
  - WebGPU runs `code` and never loads the GLSL.
  - WebGL calls `glsl()` once per module, then compiles inside a frame. Until it has loaded, `ctx.prepare()` returns false and draws skip, so the element shows as HTML.
- Presets: `packages/vfx-js/src/preset-shaders.ts` loads each preset on first use (WebGPU its WGSL; WebGL its WGSL for the uniform layout, plus the GLSL). `add()` waits for it.
  Text elements have a ceiled rect while `resolution` is not, so the player passes `vfxOffsetHeight` and the presets measure uv from there.
- Transitions: `transitionWgsl(body, { uniforms })` builds a module with the same helpers as the GLSL prelude, in top-left uv. "from" is reserved in WGSL, so the old side binds as `fromTexture`.

## Pull requests

The work is a stack, each PR based on the one before. Nothing merges or ships until the whole stack works. Then it ships as one major release.

### PR 1: Backend interface and opt-in WebGPU backend (#294, open)

- `vfx-player`, `effect-host` and `effect-chain` talk to an internal `Backend` interface instead of the `gl/` types. The WebGL backend moved behind it with no behavior change.
- `new VFX({ backend: "webgpu" })`, experimental. It throws when WebGPU is missing; there is no fallback yet.
- Getting a device is async, so `add()` queues work until the device is ready.
- Element shaders and post effects in WGSL.
- Render target formats: `rgba8`, `r16f`, `rg16f`, `rgba16f`, `rgba32f`, `rg32f`. Pipelines are keyed on target formats.
  `float: true` gets `rgba32f` when the device can filter and blend it, else `rgba16f`. 32-bit targets throw without `float32-filterable` and `float32-blendable`.
- A lost device (a `destroy()` we didn't call included) restores itself: a new device, then every texture, target and pipeline. Elements show as HTML until their pipelines are built again.

### PR 2: Top-left origin on the JS side (#297, open)

- Everything in "Coordinates" above.
- Two fixes to `mouse`: it is measured from the canvas height, not `innerHeight`, so a horizontal scrollbar no longer moves it off the pointer. With `backbuffer: true` it is in backbuffer px, like `offset`.
- No image changed: every Storybook story was compared with the commit before, by screenshot, with the pointer off-centre and after a drag.

### PR 3: Effect API on WebGPU, port of all built-ins (`feat/webgpu-effects`, no PR yet)

Effect API:

- `EffectDrawOpts`, `VFXPass` and `ShaderTransition` take `wgsl` next to `frag`; `frag` is optional. Each backend throws when its language is missing.
- `ctx.prepare(opts)` (`EffectPrepareOpts`) starts a pipeline build and returns whether it is ready.
  - Called in `init()`, it declares the pipeline: the chain draws nothing until every declared pipeline is ready for the current routing, and the element shows as HTML.
  - Called later, it only starts the build. An effect that switches shaders keeps drawing the old one until `prepare()` of the new one returns true.
  - Without `blend`, it builds the stage output's default blend for where the stage draws now (`"premultiplied"` on the canvas, `"none"` elsewhere), then the other one, so a post effect turning on finds it ready.
  - Pipeline identity: program, blend, every target format, sample count, topology and strip index format, vertex buffer layout, depth write and compare, cull. `prepare()` derives all of it from the draw options.
  - On WebGL it returns true for GLSL strings and compiles nothing; for a module it returns false until the GLSL has loaded.
- A chain frame draws whole or not at all. The backend has `beginBatch()` / `endBatch(commit)`, and `draw()` / `clear()` return false when their pipeline is not built.
  WebGPU records the chain's frame in its own command encoder and drops it when a draw skipped; the host undoes that frame's persistent swaps, and the element shows as HTML for that frame (`pendingOpacity`).
- A post-effect chain takes over only once its declared pipelines are ready. Until then the scene goes straight to the canvas.
- Internal passes that build async (mip blits, the depth resolve, the sample write-back below) drop a frame like an unready draw. Their pipelines start building when such a target is made. The `ctx.blit` pipeline starts building when `init()` ends.
- Clearing part of a target (`ctx.clear()` on a stage output) draws with a clear pipeline.
- Render passes on WebGPU:
  - A whole-target clear is not a pass of its own. It waits, and the next pass into that target starts with `loadOp: "clear"` (color and depth). It goes out as a clear-only pass when something reads the target first (a draw that samples it, `readPixels`, mipmaps, the depth resolve) and at the end of the frame, so a clear with no draw after it still happens.
  - Draws into the same attachments back to back share one pass, partial clears included. Anything else in between (another target, a copy, a mip blit) ends the pass.
  - A batch that is dropped gives back the clears it took, so the next frame still clears.
  - A 4-sample target keeps its samples (`storeOp: "store"`) until no pass has loaded them for 3 frames. Then each pass stores only the resolved texture (`storeOp: "discard"`). If a pass later loads the samples, an internal pass writes the resolved texture into every sample first, and the target keeps its samples again. Edge pixels of that one frame can then differ slightly.
  - WebGL is unchanged.
- `ctx.backend` is `"webgl"` or `"webgpu"`.
- `ctx.gl` keeps its type. On WebGPU it is a non-enumerable getter that throws, so GLSL effects compile unchanged and spreading the context works.
- `ctx.device` is not exposed: it changes on every device loss, and effects can't encode into the frame's command encoder. No built-in effect needs it. Decide with compute shaders.
- `ctx.capabilities`: `maxTextureSize`, `maxDrawTargets`, `float32Filterable`, `float32Blendable`, `renderer`. WebGPU asks for the adapter's `maxTextureDimension2D` (the default limit was 8192 against WebGL's 16384).
- `ctx.createDataTexture(data, { size, format, filter, wrap, mipmaps, keepData })` with `rgba8`, `rgba16f`, `rgba32f`.
  - The texture keeps the array; `update()` uploads it again, and a restore does too.
  - `keepData: false` uploads at once and drops the array. `update()` then throws and a restore leaves the texture blank; rebuild it in `ctx.onContextRestored(cb)`, which runs after a WebGPU device restore too.
  - WebGPU uploads with `queue.writeTexture` when the texture is bound. Update at most once per frame, before the draws that read it.
  - Linear `rgba32f` throws without `float32-filterable`. The 16-bit upload converts with `Float16Array`.
- `@vertex` + `EffectGeometry` on WebGPU: a vertex buffer per attribute (rows padded to 4 bytes), `uint16`/`uint32` indices, instancing, `drawRange`, all four modes (`point-list` is 1 px). 8- and 16-bit attributes with 3 components throw: WebGPU has no such format.
- Depth: `depth24plus` (WebGL `DEPTH_COMPONENT24`), attached only to draws that test or write depth. `depthWrite` without `depthTest` compares `always`, as on WebGL. With `samples: 4`, a resolve pass copies sample 0 into the sampled depth texture before it is read, as WebGL's depth blit does.
- Several targets: one pipeline target per member, depth from the first member that has it.
- MSAA: draws go into a 4-sample texture with the target as `resolveTarget`. 32-bit float targets fall back to 1 sample with a warning.
- Mipmaps: a full chain, made by a blit chain of render passes. The mip filter follows the min filter.
- `ctx.readPixels()` on WebGPU: `copyTextureToBuffer` recorded where it is called, `mapAsync` after the frame's submit. A dropped batch records its reads again outside the batch. Formats unpack to RGBA. A lost device rejects pending reads.
- Viewports snap to integers as on WebGL, so both backends cover the same pixels. A viewport past the target is clipped and the quad stretched to match.
- Draw order: elements with the same z-index draw in `add()` order, not in the order their setup finished. Both backends.

Built-ins:

- Every effect in `@vfx-js/effects` is WGSL with generated GLSL, and none uses `ctx.gl`. Effects stay sync to construct.
  - Raw GL uploads became `createDataTexture` + `update()` (Bubble, Glass, Particle, SwirlParticle) or `wrapTexture(canvas, { autoUpdate: false })` + `update()` (JPEGGlitch).
  - `SwirlParticleEffect` reads `capabilities`; its sized points became instanced quads (6 vertices per instance). `ParticleEffect`'s 1 px spawn points stay points.
  - `HoloEffect`'s quality tier reads `capabilities.renderer` (`_holo/tier.ts`). An `apple` vendor counts as high, so the M4 Max gets the high tier on both backends.
  - Effects with variants prepare only what their params draw, and prepare others when params change, keeping the old variant until the new one is ready. Preparing every variant in `init()` made WebGL compile them all in one frame (Datamosh: 11 programs, 0.5 s).
  - Effects that draw into targets made in `render()` (Datamosh, PixelSort, BadJpeg) prepare in `init()` on 1×1 stand-in targets of the same formats.
  - Params measured from the bottom stay so: `centerY` and `angle` of `PixelStretchEffect`, `PatternRefractionEffect`, `SliceShiftEffect` and `WarpEffect`.
- Every core shader preset is WGSL with generated GLSL. A preset name runs that.
  The `shaders` export stays, with the hand-written GLSL of `main`, for code that passes those strings as `shader`. It runs on WebGL only. It sits in its own module and builds its strings in a pure call, so bundlers drop it when it is unused (esbuild app with `shader: "rgbShift"`: 148.8 KB entry with or without the export; 167.7 KB when the app imports `shaders`).
- `Crossfade` and every preset in `@vfx-js/transitions` are WGSL with generated GLSL. `createGLTransition` stays GLSL only. The Swipe uniform `move` is now `direction`.
- Transitions, `capture()` and `captureLive()` run on WebGPU:
  - A transition waits for its pipelines while it holds the snapshot of the old content (5 s timeout, then a cut). The snapshot waits for the copy pipelines.
  - `StagedTransition` points its inner stages' `prepare` at the buffers they draw into.
  - `capture()` waits for the device; `captureLive()` skips captures that come before it.
- html-in-canvas: until the overlay draws an element, its wrapper canvas keeps every new capture, so it shows as plain HTML. Before, an element with a 0.6 s pipeline was blank for 585 ms.
- `destroy()` restores the elements' opacity (it left them at 0 on both backends).
- React, Vue and Svelte shared config takes `backend`. Astro already passed all `VFXOpts`.

Throws on WebGPU by design, each with a `[VFX-JS]` error that says what to use instead:

- GLSL: `shader: "<glsl>"`, a `frag`-only pass or draw, `vert` (use `@vertex` in `wgsl`).
- Post effects are checked in the `VFXPlayer` constructor, before the device exists, so a GLSL post effect throws from `new VFX()` with or without a preset in the list. This matches WebGL, which already threw from the constructor for an invalid post effect. The same check throws on WebGL for a pass without `frag`, and on both for a one-word `shader` that is not a preset. A post effect that fails to build later is logged and dropped whole; `add()` still works.
- GLSL-only effects and transitions, `createGLTransition` included. A transition throws in `init()`, so the run logs it and cuts to the new content.
- `ctx.gl` and `wrapTexture(WebGLTexture)`: no WebGL objects exist.
- A depth texture with a `<name>Sampler`, a `@vertex` module without `geometry`, geometry without `@vertex`.

### PR 4: Switch the default (not started)

See "What PR 4 has to do" below.

### Release

- Merge the stack once every effect, preset and story draws the same on both backends.
- One major release with a migration note: the new origin for effects, `readPixels` rows, the Swipe uniform, and how to stay on WebGL2.
- Versions: core, effects, react and react-vfx go to 2.0.0. vue, svelte and astro also go to 2.0.0: `changeset version` gives them 1.0.0 from 0.x, so set 2.0.0 by hand before publishing. transitions stays 0.x (a minor bump).

## Known differences between backends

Pictures were compared in Storybook (M4 Max, headless Chrome on Metal, 600×600, pixel ratio 1 and 2), WebGL before against after, and WebGPU against WebGL.

- Rounding: most converted effects match within 1–3/255.
- Knife edges (a value exactly on an edge, so rounding picks a side):
  - Fixed with the 1/100 px rule above: `TilePixelateEffect` (was 743–1,232 px; now 0 at pixel ratio 1 and 2), `MatrixEffect` (was 27 px at pixel ratio 2; now max 1), the `halftone` preset (was 14–16 px; now 0 px over 16, max 10/255 on dot rims).
    The pictures changed on both backends: `TilePixelateEffect` at `gap: 0` lost the stray dark pixels on the diagonals, and shape edges that pixel centres hit exactly now take the side exact math gives. The `halftone` preset keeps the 45° dots centred on the element's left and bottom edge (before, rounding dropped some of them).
  - Left: `PixelSortEffect` (rows where a cell edge falls on a pixel centre at pixel ratio 2, the element's edge row, a few cells of the rotated sort; multi-pass, not a local fix), one row in the CRT story at pixel ratio 2 (it comes from the Pixelate → Scanline → Bloom chain, not from `ScanlineEffect`'s band test), sampler ties in the mipmap-nearest story, and about 2 px in the `Pixelsort` transition.
  - `HalftoneEffect` matches within 1/255 in every story and in RGB and CMYK at several angles and dot sizes, so it got no bias.
- Chaotic feedback: `FluidEffect` and `DatamoshEffect` (ties in the motion search flip, up to 500 px).
- Bubble: up to 0.4 % of pixels differ by more than 16/255 from the old WebGL, along film edges and the container wall, where the backdrop's footprint now comes from ray differentials. WebGPU matches the new WebGL up to rim speckle (at most 0.04 %).
- Glass: refraction speckle and a few caustic edges, up to 0.33 % of pixels over 16/255 against the old WebGL. WebGPU against the new WebGL: up to 0.9 % at pixel ratio 1 on sharp patterns, 0.007 % at pixel ratio 2.
- Holo: WebGPU against WebGL differs in at most 8 px.
- MSAA edges: WebGL stores targets bottom-up, so the 4-sample pattern lands mirrored on the content. Coverage, size and position agree.
- Sized sprites (`SwirlParticleEffect` fireflies) are quads instead of points: edge pixels differ, size and position don't.
- Picture changes on both backends:
  - `BloomEffect` with `dither` > 0 and `GradientMapEffect` with `scatter` > 0 hash the top-left pixel position, so the noise pattern changed.
  - `ParticleEffect` on WebGL: the old raw upload of the spawn table reset only `UNPACK_FLIP_Y_WEBGL` and left `UNPACK_PREMULTIPLY_ALPHA_WEBGL` on from the element upload. From the second frame the browser multiplied each entry's first three values by the fourth, so screen spawns were all lost and pointer spawns landed in the wrong place (checked by reading the spawn texture back). Every scheduled particle now spawns where the code says, so the effect looks denser.
- Startup:
  - WebGPU: no frame drops at start (max rAF gap 20–40 ms). The element shows as HTML while pipelines build (up to 175 ms; Holo 540 ms).
  - WebGL with generated GLSL: the element shows as HTML until the GLSL chunk loads, then the compile blocks one frame as before. Before PR 3 the element hid at `add()`.
  - `BubbleEffect`, `GlassEffect`, `SwirlParticleEffect`: the output is transparent until the scene is ready, as before. On WebGPU they declare their output passes in `init()`, so the element shows as HTML while those build; on WebGL they declare nothing and hide at `add()`.
  - `HoloEffect` on WebGL shows the element until its shaders load, then the whole effect.
  - `DatamoshEffect` passes its input through (`ctx.blit`) after `enable()` until its shaders are ready.
  - `ParticleExplodeEffect` builds its burst shaders after `init()` and holds a burst until they are ready, so WebGL compiles them at the first burst, as before.
  - Preset shaders: `add()` waits for the preset to load. A preset post effect starts once loaded; the scene draws straight to the canvas until then.
  - Transitions: the first preset run on WebGPU has one 40–50 ms frame when the element is wrapped (WebGL has the same frame). A heavy transition (0.55 s build) holds the old content from the DOM change to its first frame with no frame over 45 ms; on WebGL its compile is one 127 ms frame.
- Capture: same size and bytes on both backends for every source (max diff 0), top row first, premultiplied.
- Device or context loss recovers for Holo, Bubble, Glass and Duotone with the same picture. `BubbleEffect` only restarts a readback in flight; `GlassEffect` reads the element again.

## Performance

M4 Max, Chrome 159 headless on Metal, a 1000×700 page at pixel ratio 2. The element is the VFX-JS logo, 600 CSS px wide (1200×497 px). Times are ms per frame.

How each number is taken:

- Each frame is `vfx.render()`. On WebGL, `gl.flush()` follows it, so each frame is its own unit of GPU work. On WebGPU, each `render()` already submits its own command buffer.
- After N frames, one sync: a 1-px `readPixels` on WebGL, `queue.onSubmittedWorkDone()` on WebGPU. A sample is the elapsed time over N. N is set so a sample takes about 150 ms (10 to 500 frames).
- Each page: 0.6 s of warm-up, then 11 samples; the page's number is their median.
- A fresh browser per run, 5 runs. In each run, the four columns of a row load one after the other in the same browser, and their order rotates from run to run. The table shows the median of the 5 runs.
- Run-to-run spread (slowest run over fastest) is under 5 % for most cells. Holo cells reach 10–20 %: one run in five lands on a slower speed, as before. Tile, `rgbShift` and Duotone cells reach 7–18 % because the numbers are tiny.

Check against real presentation, on WebGL: with `--disable-gpu-vsync --disable-frame-rate-limit`, the page's own rAF loop ran for 3 s, and the frame cost is the time to the end of the GPU work over the frame count.

- Halftone at pixel ratio 4 (element 4800×1988 px): rAF 1.76 ms, this method 1.54 ms, the old method (no flush) 0.058 ms. The 0.2 ms left is the browser compositing the 6400×4000 canvas each frame.
- Holo sparkle/high: rAF 5.08 ms, this method 5.01 ms. Datamosh 3.22 against 3.23, Bubble 0.5 3.96 against 3.83.
- On WebGPU the same check does not work: without vsync, rAF does not wait for the GPU, so frames pile up and the number grows with the backlog. WebGPU numbers are checked only by the fact that each frame is its own submit.

Rules for timing:

- On Apple GPUs, flush or present after each WebGL frame. Without it ANGLE puts many frames into one Metal render pass. Each frame starts with a clear of the whole canvas, which hides the frame before it, so the GPU never shades that frame's last canvas pass. Single-pass effects that draw straight to the canvas then look about 10× cheaper than they are: Halftone 0.013 ms instead of 0.117, TilePixelate 0.010 instead of 0.044. Effects whose last pass is cheap barely change (Holo default 2.10 against 2.19, Bubble 0.5 3.79 against 3.79). The WebGL numbers in "Tried and rejected" and "Why some old numbers changed" were taken without the flush. They compare passes that do not draw to the canvas, so they still hold.
- Don't trust GPU timestamp queries for short passes on Apple GPUs.

"Old" is the hand-written GLSL on WebGL, from the commit before each port: 7bd1b1bf (Holo, SwirlParticle, Particle, LightStreak), 4020dd36 (Bubble, Glass), a6f47a5b (Bloom, Fluid, Halftone, TilePixelate, Duotone, the post-effect row), 2f85826e (Datamosh, PixelSort, presets), 4fa47d3f (the transition). "WebGPU before" is the backend before clears were folded into passes; "WebGPU now" is after.

| Case | old WebGL | WebGL now | WebGPU before | WebGPU now | WebGL now vs old | WebGPU now vs old |
| --- | --- | --- | --- | --- | --- | --- |
| Holo default | 1.99 | 2.19 | 1.64 | 1.61 | +10 % | −19 % |
| Holo prism medium | 2.02 | 2.13 | 1.66 | 1.69 | +6 % | −16 % |
| Holo sparkle high | 4.84 | 4.88 | 4.76 | 4.68 | +1 % | −3 % |
| Holo nebula medium | 4.01 | 4.12 | 4.53 | 4.47 | +3 % | +12 % |
| Holo shatter high | 4.39 | 4.39 | 3.52 | 3.50 | 0 % | −20 % |
| Holo prism, default tier | 1.63 | 1.77 | 1.41 | 1.38 | +9 % | −15 % |
| Holo sparkle, default tier | 4.82 | 4.85 | 4.79 | 4.73 | +1 % | −2 % |
| Holo nebula, default tier | 3.99 | 4.10 | 4.54 | 4.47 | +3 % | +12 % |
| Holo shatter, default tier | 3.98 | 3.96 | 3.20 | 3.17 | −1 % | −21 % |
| Holo vortex, default tier | 1.66 | 1.77 | 1.36 | 1.33 | +7 % | −20 % |
| Holo emboss, default tier | 1.94 | 2.17 | 1.50 | 1.49 | +12 % | −23 % |
| Bubble, containment 0 | 1.62 | 1.77 | 0.961 | 0.935 | +9 % | −42 % |
| Bubble, containment 0.5 | 3.57 | 3.79 | 2.80 | 2.85 | +6 % | −20 % |
| Bubble, containment 1 | 2.59 | 2.77 | 1.82 | 1.82 | +7 % | −30 % |
| Glass, stripes | 0.724 | 0.678 | 0.593 | 0.583 | −6 % | −19 % |
| Glass, flow | 0.975 | 0.848 | 0.815 | 0.804 | −13 % | −17 % |
| Bloom | 0.329 | 0.340 | 0.304 | 0.303 | +3 % | −8 % |
| Fluid | 0.123 | 0.127 | 0.130 | 0.116 | +3 % | −5 % |
| SwirlParticle | 1.20 | 1.23 | 0.920 | 0.892 | +2 % | −26 % |
| Particle | 1.58 | 1.61 | 1.60 | 1.58 | +2 % | 0 % |
| LightStreak | 1.18 | 1.18 | 1.15 | 1.14 | 0 % | −4 % |
| Datamosh, mosh on | 3.21 | 3.24 | 2.25 | 2.24 | +1 % | −30 % |
| PixelSort | 0.893 | 1.09 | 1.08 | 1.18 | +21 % | +32 % |
| Halftone | 0.184 | 0.117 | 0.109 | 0.114 | −37 % | −38 % |
| TilePixelate | 0.032 | 0.044 | 0.050 | 0.039 | +35 % | +22 % |
| Duotone | 0.021 | 0.022 | 0.048 | 0.036 | +4 % | +70 % |
| Duotone + `rgbShift` post effect | 0.136 | 0.128 | 0.155 | 0.118 | −6 % | −14 % |
| `halftone` preset | 0.086 | 0.081 | 0.071 | 0.070 | −6 % | −19 % |
| `rgbShift` preset | 0.035 | 0.035 | 0.051 | 0.041 | −2 % | +17 % |
| `ZoomBlur` transition, mid-run (600×400 px element) | 0.750 | 0.740 | 0.760 | 0.754 | −1 % | 0 % |

Holo rows other than "default" use the card look (emboss: the image look) and a still pointer. The old Halftone is the GLSL before the 2x2 dot-centre change, so its gap is mostly that change.

Larger element (1200 CSS px wide, 2400×994 px, in a 1600×1000 page):

| Case | old WebGL | WebGL now | WebGPU before | WebGPU now | WebGL now vs old | WebGPU now vs old |
| --- | --- | --- | --- | --- | --- | --- |
| Holo default | 7.21 | 7.62 | 5.57 | 5.44 | +6 % | −24 % |
| Holo sparkle high | 17.39 | 17.43 | 17.85 | 17.37 | 0 % | 0 % |
| Holo nebula medium | 14.78 | 15.22 | 17.68 | 17.63 | +3 % | +19 % |
| Bubble, containment 0.5 | 7.59 | 8.05 | 5.09 | 5.00 | +6 % | −34 % |
| Glass, flow | 1.78 | 1.97 | 1.61 | 1.57 | +11 % | −12 % |
| Bloom | 0.832 | 0.840 | 0.679 | 0.659 | +1 % | −21 % |
| Fluid | 0.391 | 0.394 | 0.191 | 0.172 | +1 % | −56 % |
| Halftone | 0.597 | 0.379 | 0.368 | 0.358 | −37 % | −40 % |
| Datamosh, mosh on | 3.96 | 3.95 | 2.46 | 2.42 | 0 % | −39 % |

Fixed cost per frame on WebGPU: the CPU time of `render()` is about 0.01–0.02 ms higher than on WebGL for a one-pass effect (Duotone 0.017 against 0.007 ms; Holo 0.11 against 0.07). It comes from the command encoder, two bind groups and two `writeBuffer` per draw, and the submit. It shows only in very cheap effects: Duotone, TilePixelate and the `rgbShift` preset are 0.005–0.015 ms slower than WebGL. Folding the canvas clear into the draw (below) cut it from about 0.03 to 0.015 ms.

Folding clears into passes (WebGPU before against now, same method, 3 runs, with builds that turn each part off):

- One pass instead of a clear pass plus a draw pass saves 0.01–0.04 ms on cheap frames: Duotone 0.050 → 0.036, the post-effect row 0.155 → 0.118, TilePixelate 0.050 → 0.039, `rgbShift` 0.051 → 0.041.
- Holo: 1.64 → 1.61. Folding the 4-sample scene clear saves 0.03 ms; dropping the samples (`storeOp: "discard"`) adds nothing measurable here.
- Folding the canvas clear into a heavy single pass that draws to the canvas is slower: PixelSort 1.08 → 1.18 (+10 %), Halftone 0.109 → 0.114 (+4 %). With the canvas clear left as its own pass, both are back to the old number and the other gains stay, except Duotone (0.049). Why is not known; it was seen only with this method (no presentation).
- Merging back-to-back draws changed nothing measurable in these cases: no built-in effect draws twice in a row into one target.

What changed from the earlier conclusions:

- WebGL with generated GLSL against the old GLSL: still holds. Holo 0 to +12 % (default +10 %, emboss +12 %, prism default tier +9 %), Bubble +6 to +9 %, Glass −6 to −13 %. These effects end with a cheap canvas pass, so the missing flush hid little.
- Newly found on WebGL: PixelSort +21 % and TilePixelate +35 % (0.012 ms). Both draw their last, heavy pass straight to the canvas, which the old method did not count.
- WebGPU against the old WebGL:
  - Halftone +38 % was an artifact. It is −38 % (the old number left out the shading of its only pass).
  - Holo nebula +12 % is real, and grows with size (+19 % at 2400 px). As before, it is in the card pass: the other passes are the same as in prism, which is faster than WebGL.
  - PixelSort +32 % is real. +21 % comes from the generated shader (WebGL has it too); the rest is the canvas-clear folding above.
  - Duotone, TilePixelate and `rgbShift` (+17 to +70 %) are the fixed cost per frame, 0.006–0.015 ms.
  - Everything else is as fast or faster on WebGPU.

Known gaps (over ~10 %):

- Holo nebula on WebGPU: +12 % (+19 % at 2400 px), in the card pass.
- PixelSort: +21 % on WebGL (generated shader), +32 % on WebGPU (plus the canvas clear in its gather pass).
- Holo on WebGL: default +10 %, emboss +12 % (naga's code shape).
- Very cheap effects on WebGPU: the fixed 0.01–0.02 ms per frame.

Compile and startup:

- WebGPU pipeline builds: Bubble 311–522 ms, Glass 285–310 ms, Holo 503–735 ms, all with no dropped frame. `createShaderModule` takes under 0.2 ms for the 41–47 KB Bubble modules.
- WebGL compile and link, generated against hand-written: 0.95–1.08 times for single-shader effects and presets; Bubble 1.1 times (171–198 ms); Glass 166 ms (135 before); Holo 546–619 ms (about 10 % more). A shader switch stalls 1.1 to 1.3 times as long as before.
- The Bubble and Glass first-draw stall on WebGL is shorter than before (174–202 ms against 306–466 ms): the compile now runs in an earlier frame, while the foam is placed.

Size:

- Generated GLSL is larger than hand-written: 1.66 times over the first 11 effects (66 KB against 40 KB; 17 KB against 15 KB gzipped), Bubble 57–75 KB per variant against 50 KB, Glass 40–41 KB against 28 KB, Holo 90–136 KB per material and tier.
- All of `@vfx-js/effects` is 4.0 MB (0.96 MB gzipped) after `pruneFunctions` (5.5 MB before it).
- App bundle (esbuild, minified): the core entry chunk shrank from 163.3 KB to 147.4 KB (50.0 to 47.0 KB gzipped) when the preset GLSL moved out. A page with `shader: "rgbShift"` loads 6.0 KB more on WebGL and 2.8 KB on WebGPU. With one effect on WebGPU, its GLSL chunk stays out of the entry chunk.

Memory: `GlassEffect` makes its field and relief with `keepData: false`, so the page's array buffers after GC are 7.3 MB (61.8 MB with the arrays kept; 7.2 MB before the port).

## Not tested

- Safari WebGPU (check Safari 26 before the Effect API is fixed).
- Windows, and any GPU other than the M4 Max.
- A real GPU-process crash. Context and device loss were only simulated (`WEBGL_lose_context` on WebGL).
- Every number above is from headless Chrome on Metal.

## Open questions

- Is the WGSL struct reader enough for user shaders? It takes no nested structs or field attributes.
- esbuild writes a chunk for the GLSL of every effect in `@vfx-js/effects`, unused ones too: it keeps dynamic imports of modules it shook out. They are never loaded but sit in the output folder.
- When to expose `ctx.device`. Decide together with compute shaders.
- Each compute-shader effect needs a WebGL2 answer: keep the old code, do nothing, or throw.
- Are the remaining gaps acceptable for the release (Holo nebula and PixelSort on WebGPU, PixelSort and Holo default on WebGL)?
- Should the canvas clear stay its own pass on WebGPU? Folding it made PixelSort 10 % slower and Duotone 0.013 ms faster.
- Should storybook's `gen:glsl` output get a hash test like the other packages?

## What PR 4 has to do

- `@vfx-js/core` picks WebGPU when `navigator.gpu` gives an adapter, else WebGL2. Today `backend: "webgpu"` throws when WebGPU is missing.
- Add the `@vfx-js/core/webgl` and `@vfx-js/core/webgpu` subpaths, and update `skills/vfx-js/` with them.
- Decide what a user's GLSL-only shader or effect does under the WebGPU default: fall back to WebGL2, or throw.
- Write the migration note (see "Release").
- Check Safari and, if possible, Windows.

Later, after the release: move simulations to compute shaders. Candidates: the `ParticleEffect` advect and spawn scatter, the `ParticleExplodeEffect` position update, the `SwirlParticleEffect` sim, attribute, history and shadow-blur passes, the `FluidEffect` steps, `BubbleEffect`'s foam grid build, and `PixelSortEffect`.

## Tried and rejected

- Plain uniforms instead of naga's uniform block on WebGL. Block / plain: sparkle high 4.87 / 4.69 ms, nebula medium 4.06 / 4.11, shatter high 4.61 / 4.70; everything else within 0.02 ms. Arrays and matrices in the block with the rest plain made sparkle high 1.1 ms slower. No rule was never slower, and plain uniforms lower the guaranteed limit (224 fragment vectors against a 16 KB block; sparkle declares up to 216). The block stays.
- Turning every naga loop back into `for`: sparkle high got 0.2–0.4 ms slower (unrolled large bodies). Only loops without calls to module functions are turned back.
- Constant bounds everywhere on WebGPU: slower on the glitter bin loops (+0.05–0.11 ms in nebula), the IBL loop (+0.9 ms in sparkle high, unrolled), the Voronoi loop in shatter, and the Bubble march loops (up to +0.14 ms). Those keep dynamic bounds.
- `disable_robustness`: saved 1 %. Bounds checks are not the cost.
- `diagnostic(off, derivative_uniformity)` with derivatives inside the branch in Glass: 3 % (WebGPU) to 6 % (WebGL) faster than `fwidth` on every pixel, but the backends then disagree. Not used.
- `GPUQueue.drawElementImageToTexture` (Chrome 159) for html-in-canvas: works with our device, but is not faster (2.0 ms against 1.5–1.7 ms for the 2D path) and loses the nested canvas fix and the plain-HTML fallback.

## Why some old numbers changed

- Holo on WebGL was first 15–37 % slower than the old GLSL. naga writes each `for` loop as `while(true)` with a `loop_init` flag; ANGLE can't tell that it ends and adds a volatile store to each iteration, so Metal stops unrolling and keeping indexed arrays in registers (`besselJ` alone cost 0.43 ms of a 0.72 ms gap). `forLoops` fixed most of it.
- Holo on WebGPU was first slower in nebula (5.03 ms) and sparkle high (5.00). Chrome's loop guards and both arms of a `select()` in `floorDivPos` caused it. Constant bounds with `break`, `const NC` and one division cut the card pass from 4.66 to 4.06 ms (nebula medium) and 4.60 to 4.28 ms (sparkle high).
- Glass first shaded both layers on every pixel, which cost 0.4 ms of a 1.4 ms WebGL frame (91 % of the target has no glass). It now shades inside the branch.
- The first Glass runs on WebGPU showed one 36 ms gap: the 16-bit upload converted 4 M floats in a JS loop (26 ms). `Float16Array` takes 3.5 ms for the same bits.
