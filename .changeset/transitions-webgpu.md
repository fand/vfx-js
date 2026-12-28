---
"@vfx-js/transitions": major
---

Every preset runs on the experimental WebGPU backend too. The shaders are WGSL now, with GLSL made from them for WebGL; the pictures on WebGL stay the same. `createGLTransition` stays WebGL only.

Breaking:

- Needs `@vfx-js/core` 2.
- The presets no longer have `frag`. If you read `frag` from a preset, or override it in a subclass, write your own `ShaderTransition` instead.
- `Swipe`'s `move` uniform is now `direction`. The `direction` param is unchanged.
