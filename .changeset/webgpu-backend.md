---
"@vfx-js/core": minor
---

Add an experimental WebGPU backend: `new VFX({ backend: "webgpu" })`. The default stays WebGL.

- Element shaders and post effects take WGSL as `VFXPass.wgsl`. Shader presets work on both backends.
- Transitions, `capture()`, `captureLive()` and html-in-canvas elements work on WebGPU.
- On WebGPU, pipelines build in the background without dropping a frame. An element shows as plain HTML until its shaders can draw a whole frame, and again after a lost device. A transition run holds the old content until its pipelines are built.
- WebGPU asks for the adapter's largest texture size instead of the default 8192.

The Effect API runs on WebGPU too (experimental):

- `ctx.draw()` takes `wgsl` next to `frag`: a WGSL string, or an `EffectWgslModule` (WGSL plus GLSL made from it). Give `frag` and a WGSL string, or one module, to run on both backends.
- A WGSL module may have a `@vertex` entry point. The draw then takes custom `geometry` (attributes, indices, instancing, draw ranges, points and lines), matched to the `@location` inputs by name.
- Depth, `cull`, several targets in one draw, `mipmap` and `samples: 4` render targets, `rt.depthTexture` and `ctx.readPixels()` work on WebGPU.
- WGSL textures declared with no `<name>Sampler` bind for `textureLoad` only, so any float format and depth textures can be read.
- `ctx.prepare(opts)` starts building a draw's pipeline and tells whether it is ready. Pipelines prepared in `init()` are all ready before the effect shows. On WebGL it always returns `true`.
- `ctx.backend` is `"webgl"` or `"webgpu"`. Reading `ctx.gl` throws on WebGPU.
- `ShaderTransition` takes `wgsl` next to `frag`. Build it with the new `transitionWgsl(body, { uniforms })`. A transition without the current backend's language cuts to the new content and logs an error.

Each preset's shader loads on first use, as its own chunk, so apps no longer bundle presets they don't use. An element with a preset shows as HTML until the preset has loaded.
