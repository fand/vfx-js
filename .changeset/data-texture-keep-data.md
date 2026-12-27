---
"@vfx-js/core": minor
"@vfx-js/effects": patch
---

`ctx.createDataTexture()` takes `keepData: false` for large data that never changes: the texture lets go of the array once it is on the GPU. `texture.update()` then throws, and after a lost context or device the texture is blank; make it again from `ctx.onContextRestored(cb)`, which now runs after a WebGPU device restore too.

- `GlassEffect` uses it for its field and relief, and reads the element again after a lost context, as before.
- `GlassEffect` draws faster: it shades the glass only where it is.
- `GlassEffect` and `BubbleEffect` are transparent until the shape is ready, as before, instead of showing the element.
