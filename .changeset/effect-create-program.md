---
"@vfx-js/core": minor
---

Add `ctx.createProgram({ frag, vert? })` to compile a shader in the background, so a large shader does not freeze the page.

- It returns an `EffectProgram`. `program.ready` resolves when the shader can draw without a wait and rejects on a compile error, and `program.isReady` tells it now.
- Draw it with the same sources: `ctx.draw({ frag, vert })`. Drawing before it is ready waits for the compile, so no draw is skipped.
- Valid in `init()`, `update()` and `render()`.
- Uses `KHR_parallel_shader_compile`. Without it, the program compiles at once, as before.
