---
"@vfx-js/core": minor
---

Transitions, `capture()`, `captureLive()` and html-in-canvas elements work on the WebGPU backend.

- `ShaderTransition` takes `wgsl` next to `frag`. Build it with the new `transitionWgsl(body, { uniforms })`. A transition with only `frag` logs an error on WebGPU and cuts to the new content.
- `Crossfade` runs on both backends from one WGSL source.
- A run holds the old content until the transition's pipelines are built, then starts. On WebGPU they build without dropping a frame.
- While an html-in-canvas element's pipelines build, or after a lost device, it shows as plain HTML instead of a blank box.
- `destroy()` shows the added elements again.
- WebGPU asks for the adapter's largest texture size instead of the default 8192.
