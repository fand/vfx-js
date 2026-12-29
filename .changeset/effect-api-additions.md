---
"@vfx-js/core": minor
---

New Effect API features, on both backends:

- `ctx.createDataTexture(data, opts)`: a texture from a `Uint8Array` or `Float32Array` (`rgba8`, `rgba16f`, `rgba32f`), row 0 first, with optional mip levels. Change the array and call `texture.update()` to upload it again. Pass `keepData: false` for large data that never changes: the texture drops the array once it is on the GPU, `update()` throws, and after a lost context the texture is blank, so make it again in `ctx.onContextRestored(cb)`.
- `ctx.capabilities`: max texture size, max targets per draw, 32-bit float filtering and blending, and the GPU name.
- `ctx.createRenderTarget()` takes `format`: `rgba8`, `r16f`, `rg16f`, `rgba16f`, `rgba32f` or `rg32f`. It overrides `float`. 32-bit formats throw when the GPU can't blend or filter them as asked.
- `ctx.onContextRestored(cb)` also runs after a WebGPU device restore.
