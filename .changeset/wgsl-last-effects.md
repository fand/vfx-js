---
"@vfx-js/effects": minor
---

Every effect in `@vfx-js/effects` runs on WebGPU too: `LightStreakEffect`, `ParticleExplodeEffect`, `ParticleEffect`, `JPEGGlitchEffect`, `SwirlParticleEffect` and `HoloEffect` now have one WGSL source, and no effect uses `ctx.gl`.

- `ParticleEffect` spawns every particle it schedules. Before, many fresh particles were lost on WebGL, so fewer particles showed, mostly near the pointer.
