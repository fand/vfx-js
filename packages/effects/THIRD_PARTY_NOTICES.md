# Third-party notices

`HoloEffect` (exported from `@vfx-js/effects` and `@vfx-js/effects/holo/static`) is ported from holospot, and includes code and data from three.js. In this package, that is `lib/esm/` and `lib/cjs/`: `holo.js`, `holo-static.js`, `_holo/`, and the `shaders/holo*` and `shaders/_holo*` files.

The worker runner `_kernel-worker.js`, which `HoloEffect`, `BubbleEffect`, `GlassEffect` and `SwirlParticleEffect` use, is ported from holospot too.

## holospot

https://github.com/dmitrykurash/holospot, ported from commit `7ca9873f7834c4952df628fb26b85c78d9639c1d` (2026-11-17). The generated files under `_holo/data/` and the WGSL port of its shaders (`shaders/_holo-card.wgsl.ts`) name the commit in their headers.

```
MIT License

Copyright (c) 2026 Dmitry Kurash

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## three.js

https://github.com/mrdoob/three.js. The linearly transformed cosine tables (`RectAreaLightTexturesLib`; fitted data from Heitz, Dupuy, Hill and Neubelt, https://github.com/selfshadow/ltc_code) and the Neutral and AgX tone mapping code.

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```
