---
"@vfx-js/core": minor
---

Add a `format` option to `ctx.createRenderTarget()`: `rgba8`, `r16f`, `rg16f`, `rgba16f`, `rgba32f` or `rg32f`. It overrides `float`. 32-bit formats throw when the GPU can't blend or filter them as asked.
