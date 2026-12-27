---
"@vfx-js/core": major
"@vfx-js/effects": minor
---

Shader presets and the remaining fullscreen effects have one shader source in WGSL, and run on both backends.

- `shader: "<preset>"` and preset names in `postEffect` work on the WebGPU backend.
- Each preset's shader loads on first use, as its own chunk. The element shows as HTML until it has loaded; a preset post effect starts once it has loaded. Apps no longer bundle the code of presets they don't use.
- Removed the `shaders` export (the preset GLSL strings). Pass the preset name instead, and use the `ShaderPreset` type for the names.
- `AsciiEffect`, `BadJpegEffect`, `ColoredEdgesEffect`, `DatamoshEffect`, `GlitchEffect`, `HueShiftEffect`, `MatrixEffect`, `PatternRefractionEffect`, `PixelStretchEffect`, `PixelSortEffect`, `RainbowEffect`, `RgbGlitchEffect`, `ScanlineEffect`, `SinewaveEffect`, `SliceShiftEffect`, `TritoneEffect`, `VignetteEffect` and `WarpEffect` run on WebGPU too.
