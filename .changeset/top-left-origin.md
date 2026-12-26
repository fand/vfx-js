---
"@vfx-js/core": major
"@vfx-js/effects": major
---

The Effect API uses top-left origin (y down), like DOM rects.

For effect authors:

- `outputRect()` returns `[x, y, w, h]` from the element's top-left corner. `dims.srcRect` and `dims.canvasRect` use the same origin. `dims.contentRect` is unchanged.
- `ctx.mouse` and `ctx.mouseViewport` have y = 0 at the top.
- `ctx.readPixels()` returns rows top-down, like `ImageData`. The `flipY` option and the `EffectReadPixelsOpts` type are removed: drop `{ flipY: true }`, and flip the rows yourself if you relied on bottom-up.
- GLSL is unchanged: `gl_FragCoord` and the `uv`, `uvContent` and `uvSrc` varyings still run bottom-up. When you pass a JS value to a shader, flip y next to the uniform, e.g. `elementPixel[1] - ctx.mouse[1]`.

Shaders passed as `shader:` in GLSL are unaffected: their `offset`, `mouse` and `viewport` uniforms keep the same values, with two fixes to `mouse`, in GLSL and WGSL:

- When a horizontal scrollbar takes space, `mouse` was off by the scrollbar's height. It now sits on the pointer.
- With `backbuffer: true` (and `overflow` not `true`), `mouse` was in canvas px while the shader draws into the backbuffer. It is now in backbuffer px, the same space as `gl_FragCoord` and `offset`. If your shader subtracted the element's canvas position from `mouse` to make up for this, remove that.

The built-in effects in `@vfx-js/effects` are updated and draw the same as before.
