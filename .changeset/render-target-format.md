---
"@vfx-js/core": minor
---

Add a `format` option to `ctx.createRenderTarget()`: `rgba8`, `r16f`, `rg16f`, `rgba16f` or `rg32f`.

- `format` overrides `float`. Leave it out to get RGBA as before.
- `r16f`/`rg16f` store 1- or 2-channel HDR data with less memory.
- `rg32f` keeps 32-bit precision. It needs `EXT_float_blend`, and `OES_texture_float_linear` for linear filtering or mipmaps. Unsupported use throws rather than lowering precision.
