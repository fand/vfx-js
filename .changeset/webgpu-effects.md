---
"@vfx-js/core": minor
"@vfx-js/effects": minor
---

The Effect API runs on the experimental WebGPU backend, for effects that draw fullscreen quads.

- `ctx.draw()` takes `wgsl` next to `frag`. `frag` is now optional. Give both to run on WebGL and WebGPU.
- `ctx.prepare(opts)` starts building a draw's pipeline and tells whether it is ready. Pipelines prepared in `init()` are all ready before the effect shows. On WebGL it always returns `true`.
- `ctx.backend` is `"webgl"` or `"webgpu"`.
- On WebGPU, pipelines build in the background: the element shows as plain HTML until its effects can draw a whole frame. Reading `ctx.gl` throws there.
- `BloomEffect`, `ChromaticEffect`, `DuotoneEffect` and `FluidEffect` run on WebGPU.
