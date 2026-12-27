---
"@vfx-js/core": minor
"@vfx-js/effects": minor
---

Built-in effects have one shader source in WGSL. Their WebGL2 GLSL is made from it at build time.

- `ctx.draw()` and `ctx.prepare()` take an `EffectWgslModule` as `wgsl` (experimental): WGSL plus GLSL made from it. On WebGL the GLSL loads on first use, and the element shows as HTML until then.
- `RgbShiftEffect`, `VoronoiEffect`, `HalftoneEffect`, `DitherEffect`, `GradientMapEffect`, `TilePixelateEffect` and `PixelateEffect` run on WebGPU too.
- The GLSL of the built-in effects that run on WebGPU sits in its own chunk, loaded only on WebGL.
