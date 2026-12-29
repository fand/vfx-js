---
"@vfx-js/effects": minor
---

Every effect runs on the experimental WebGPU backend too. Each has one shader source in WGSL; the GLSL for WebGL is made from it at build time and loads on first use, in its own chunk. No effect uses `ctx.gl`.

- `ParticleEffect` on WebGL now spawns every particle it schedules. Before, the spawn data was corrupted after the first frame, so only a few pointer spawns showed and `screenBirthRate` spawned nothing. It now looks denser; lower `birthRate` / `screenBirthRate` if you tuned them to the old look.
- `GlassEffect` draws faster: it shades only where the glass is.
- `GlassEffect` and `BubbleEffect` are transparent until their shape is ready, as before, instead of showing the element.
