---
"@vfx-js/core": minor
---

Add explicit `rg32f` render targets: 32-bit precision for two channels at half the storage of RGBA32F. Unsupported linear filtering or float blending throws rather than silently lowering precision.
