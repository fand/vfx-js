---
"@vfx-js/core": minor
---

The Effect API's GPU features run on WebGPU, from one WGSL source on both backends.

- A `wgsl` module may have a `@vertex` entry point. The draw then takes custom `geometry` (attributes, indices, instancing, draw ranges, points and lines), matched to the `@location` inputs by name.
- Depth test and write, `depthFunc`, `cull`, several targets in one draw, `depth`, `mipmap` and `samples: 4` render targets, `rt.depthTexture` and `ctx.readPixels()` work on WebGPU.
- New `ctx.createDataTexture(data, opts)`: a texture from a `Uint8Array` or `Float32Array` (`rgba8`, `rgba16f`, `rgba32f`), row 0 first, with optional mip levels. Change the array and call `texture.update()` to upload it again.
- New `ctx.capabilities`: max texture size, max targets per draw, 32-bit float filtering and blending, and the GPU name, the same on both backends.
- `EffectWgslModule.glsl()` resolves to `EffectGlsl`: the fragment shader, or `{ vert, frag }` for a module with a `@vertex`.
- WGSL textures declared with no `<name>Sampler` bind for `textureLoad` only, so any float format and depth textures can be read.
