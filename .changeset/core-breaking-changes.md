---
"@vfx-js/core": major
---

Other breaking changes in `@vfx-js/core`:

- Removed the `shaders` export (the preset GLSL strings). Pass the preset name as `shader:` or in `postEffect` instead. The `ShaderPreset` type lists the names.
- `VFXPass.frag` and `EffectDrawOpts.frag` are optional, and `ShaderTransition` no longer declares `frag`, since a shader may be WGSL only. Code that reads `frag` from these types must handle a missing value.
- `Crossfade` has `wgsl` instead of `frag`.
- Elements with the same z-index draw in the order of their `add()` calls. Before, they drew in the order their setup finished, so overlapping elements could stack either way from one page load to the next. Set `zIndex` if you need another order.
- `destroy()` shows the added elements again.
- `new VFX()` checks `postEffect` and throws when the backend can't run it, also when a preset is in the list: a pass without `frag` on WebGL, a one-word `shader` that is not a preset, or GLSL on WebGPU. Before, with a preset in the list, the error was only logged and the rest of the post effect ran. A post effect that fails to compile later is now logged and dropped whole.
