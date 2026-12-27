---
"@vfx-js/core": major
---

Other breaking changes in `@vfx-js/core`:

- Removed the `shaders` export (the preset GLSL strings). Pass the preset name as `shader:` or in `postEffect` instead. The `ShaderPreset` type lists the names.
- `VFXPass.frag` and `EffectDrawOpts.frag` are optional, and `ShaderTransition` no longer declares `frag`, since a shader may be WGSL only. Code that reads `frag` from these types must handle a missing value.
- `Crossfade` has `wgsl` instead of `frag`.
- Elements with the same z-index draw in the order of their `add()` calls. Before, they drew in the order their setup finished, so overlapping elements could stack either way from one page load to the next. Set `zIndex` if you need another order.
- `destroy()` shows the added elements again.
