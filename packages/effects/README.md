# @vfx-js/effects

Prebuilt effects for [`@vfx-js/core`](https://www.npmjs.com/package/@vfx-js/core).
Every effect runs on WebGL (the default) and on the experimental WebGPU backend (`new VFX({ backend: "webgpu" })`).

## Install

```bash
npm install @vfx-js/core @vfx-js/effects
```

## Usage

```ts
import { VFX } from "@vfx-js/core";
import { BloomEffect } from "@vfx-js/effects";

const vfx = new VFX();
const img = document.querySelector("img");
const effect = new BloomEffect({ threshold: 0.2, intensity: 5 });
await vfx.add(img, { effect });
```

Chain multiple effects:

```ts
import {
    BloomEffect,
    PixelateEffect,
    ScanlineEffect,
} from "@vfx-js/effects";

await vfx.add(img, {
    effect: [
        new PixelateEffect({ size: 10 }),
        new ScanlineEffect({ spacing: 5 }),
        new BloomEffect({ intensity: 10 }),
    ],
});
```

## Effects

| Effect                   | Description                                                     |
| ------------------------ | --------------------------------------------------------------- |
| `AsciiEffect`            | ASCII / glyph mosaic from a dark→light character ramp           |
| `BloomEffect`            | COD:AW-style bloom pyramid with soft-knee threshold             |
| `BubbleEffect`           | Foam of thin-film soap bubbles filling the 3D silhouette        |
| `FluidEffect`            | Stable-Fluids advection driven by pointer events                |
| `GlassEffect`            | Dispersive glass in the shape of the extruded 3D silhouette     |
| `HoloEffect`             | Holographic foils of holo.spot, tilting with the pointer        |
| `HalftoneEffect`         | RGB / CMYK halftone screen with configurable ink presets        |
| `JPEGGlitchEffect`       | Real codec-level JPEG glitch — corrupts the encoded byte stream  |
| `MatrixEffect`           | Matrix-movie digital rain — random glyphs over the source grayscale |
| `ParticleEffect`         | Mouse-emitter GPU particles, skips transparent source regions   |
| `ParticleExplodeEffect`  | One-shot curl-noise burst that shatters the source element      |
| `VoronoiEffect`          | Voronoi cells shrunken in a halo around the cursor              |
| `PixelateEffect`         | Nearest-neighbour pixelation                                    |
| `PixelSortEffect`        | Threshold pixel sort, with optional arbitrary sort angle        |
| `ScanlineEffect`         | CRT scanline overlay                                            |
| `SwirlParticleEffect`    | Particles curling over the extruded 3D silhouette               |

See the [Storybook demos](https://amagi.dev/vfx-js/storybook) for live examples.

## License

MIT
