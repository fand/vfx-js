# Contributing to VFX-JS

Thanks for your interest in VFX-JS!

## Getting Started

Requires Node.js 24 and [pnpm](https://pnpm.io/) (the version is pinned in `packageManager`).

```sh
git clone https://github.com/fand/vfx-js.git
cd vfx-js
pnpm install
pnpm dev
```

## Commands

| Command      | Description                       |
| ------------ | --------------------------------- |
| `pnpm dev`   | Start the docs and demo sites, and watch the libraries they use |
| `pnpm build` | Build all packages                |
| `pnpm lint`  | Lint all packages                 |
| `pnpm test`  | Run tests                         |
| `pnpm clean` | Remove build artifacts            |

To work on a single package, use `pnpm --filter <package> run <command>`.

## Packages

| Package                      | Description                                |
| ---------------------------- | ------------------------------------------ |
| `packages/vfx-js`            | `@vfx-js/core` — core library              |
| `packages/effects`           | `@vfx-js/effects` — prebuilt effects       |
| `packages/transitions`       | `@vfx-js/transitions` — transition presets |
| `packages/react`             | `@vfx-js/react` — React bindings           |
| `packages/react-vfx`         | `react-vfx` — compat wrapper               |
| `packages/vue`               | `@vfx-js/vue` — Vue bindings               |
| `packages/svelte`            | `@vfx-js/svelte` — Svelte bindings         |
| `packages/astro`             | `@vfx-js/astro` — Astro components         |
| `packages/docs`              | Documentation website                      |
| `packages/docs-react`        | Documentation website for React bindings   |
| `packages/docs-transitions`  | Transitions website                        |
| `packages/examples`          | Example gallery                            |
| `packages/storybook`         | Component stories                          |
| `packages/framework-testbed` | Test apps for the framework bindings       |

## Code Style

Formatting and linting are handled by [Biome](https://biomejs.dev/) (4-space indent).
A pre-commit hook formats staged files, so you rarely need to run it manually.

## What Goes Into Core

`@vfx-js/core` gives effects the low-level tools they need. It is not a 3D engine.

- **Core adds low-level features that effects can't work around.**
  Examples: depth buffers, MSAA, multiple render targets.
- **Effect authors own everything they can build on top.**
  Examples: materials, lighting, model loading, FXAA, TAA.
- **Helpers may come later, but not in core.**
  They belong in `@vfx-js/effects` or a new package.

To decide, ask: can an effect author build this with the current `EffectContext` API?

- **Yes**: keep it out of core.
- **No**, because it needs GPU state or resources the API hides: it belongs in core.

A feature that doesn't belong in core can still ship.
If people want it, we can offer it in `@vfx-js/effects` or as another helper.

## Built-in Effects in WGSL

A built-in effect has one shader source in WGSL. The build makes the GLSL for the WebGL2 fallback with [naga](https://github.com/gfx-rs/wgpu/tree/trunk/naga), so both backends draw the same image.

- Write the WGSL in `packages/effects/src/shaders/<name>.wgsl.ts`, as `export const wgsl = { <key>: "..." }`.
  For variants, build the strings in that file, one key per variant.
  Files starting with `_` hold shared code and get no output.
- Write it as for `ctx.draw({ wgsl })` (see [docs/EFFECT.md](docs/EFFECT.md#webgpu)): top-left uv and `@builtin(position)`.
  Call `fwidth`, `dpdx` and `dpdy` outside branches and loops.
  Don't put a `matCx2` in the uniform struct.
  Use at most one `var<uniform>`, and only `texture_2d<f32>` textures at `@group(0)`.
  Write outputs at `@location(0)` up to `@location(n - 1)` with no gaps.
  Without a `@vertex` entry point, fragment inputs can only be `vec2f` at `@location(0)` to `@location(2)`.
  Don't use `@builtin(frag_depth)`, `sample_index` or other builtins WebGL2 lacks, and don't name anything `gl`.
  A module may have a `@vertex` entry point (draw it with `geometry`); the GLSL is then `{ vert, frag }`.
  Upload CPU data with `ctx.createDataTexture()`, not raw `ctx.gl`.
  On WebGL, a `for` loop with a constant count (`i < 4`, `i < MAX_N`) and no calls to your own functions gets unrolled; other loops don't.
  On WebGPU, Chrome adds a guard (a counter and an extra exit) to each loop whose bound is not a constant: `i < n` with a `let` or uniform `n`, `i < N && ok`, `i < N + min(u, 0)`.
  In hot loops, use a `const` bound and break on the real count: `for (var i = 0; i < MAX_N; i++) { if (i >= n) { break; } ... }`.
  Keep a dynamic bound on a large loop nest that should not be unrolled.
  `select(a, b, cond)` computes both `a` and `b`; don't put divisions or calls in both arms.
  Where a pixel centre can land exactly on an edge (a cell edge, a shape edge, a diagonal), add 1/100 px toward the side exact math gives, so rounding can't flip it.
  Measure both backends after such a change: the same edit can make one shader faster and another slower.
- Make the GLSL and commit it with the WGSL:

  ```sh
  cargo install naga-cli --version 30.0.2
  pnpm --filter @vfx-js/effects gen:glsl   # or NAGA=/path/to/naga pnpm ...
  ```

  This writes `<name>.glsl.ts` next to the source.
  The build and CI don't need naga.
  Each generated file stores a hash of its WGSL and of the generator, and a `glsl.test.ts` next to the sources fails when it is stale:
  `packages/effects/src/shaders/`, `packages/transitions/src/shaders/`, `packages/vfx-js/src/presets/` and `packages/vfx-js/src/transition/shaders/`.
  The hash covers `gen-glsl.mjs`, `glsl-hash.mjs`, `patch.ts`, `optimize.ts` and the naga version, so a change to any of them needs `gen:glsl` in every package that has generated GLSL (core, effects, transitions, storybook).
- In the effect, pair them and pass the pair as `wgsl`, with no `frag`:

  ```ts
  import { wgslModules } from "./_wgsl-module.js";
  import { wgsl } from "./shaders/foo.wgsl.js";

  const SHADERS = wgslModules(wgsl, () => import("./shaders/foo.glsl.js"));

  // init():   ctx.prepare({ wgsl: SHADERS.foo });
  // render(): ctx.draw({ wgsl: SHADERS.foo, uniforms: { ... } });
  ```

  The GLSL loads only on WebGL. Prepare every shader in `init()`, so the element shows as HTML until it has loaded.
- An effect with many variants (such as `BubbleEffect`: containment mode × backdrop kind) adds `export const glslChunks = true` to its source.
  The generator then writes each key's GLSL to `<name>.<key>.glsl.ts`, and the effect pairs them with `wgslChunkModules(wgsl, glsl)`, so an app loads only the GLSL of the variants it draws.
- Uniforms are top-left on both backends; don't flip y for WebGL.
- Core's shader presets work the same way: one source per preset in `packages/vfx-js/src/presets/<name>.wgsl.ts` (shared code in `_common.wgsl.ts`), made with `pnpm --filter @vfx-js/core gen:glsl`, and listed in `packages/vfx-js/src/preset-shaders.ts`, which loads each preset on first use.
- Transition presets too: one source per shader in `packages/transitions/src/shaders/<name>.wgsl.ts`, built with `transitionWgsl()` and made with `pnpm --filter @vfx-js/transitions gen:glsl`. `Crossfade` lives in `packages/vfx-js/src/transition/shaders/` and is made by core's `gen:glsl`.
  The presets work in y-up uv inside (`yUpWgsl` in `_common.wgsl.ts`), so the WebGL picture stays.
- Stories too: `packages/storybook/src/shaders/`, made with `pnpm --filter @vfx-js/storybook gen:glsl`.
  Storybook has no tests, so no test checks this output.
- The generator lives in `packages/vfx-js/scripts/gen-glsl.mjs`; the patch it applies to naga's output is `packages/vfx-js/src/wgsl-to-glsl/patch.ts`, and `optimize.ts` there turns simple loops back into `for` loops and drops unused functions.
  The patch fails on any texture or derivative builtin it does not know, and on the input rules above.

## Sending a Pull Request

1. Create a branch from `main`.
2. Make your change, and add tests if it affects `@vfx-js/core`.
3. Run `pnpm build && pnpm lint && pnpm test`.
4. If your change affects a published package, run `pnpm changeset` and commit the generated file.
5. Open a pull request and make sure CI passes.

## Bugs and Questions

- Bug reports and feature requests: [Issues](https://github.com/fand/vfx-js/issues)
- Questions and showcases: [Discussions](https://github.com/fand/vfx-js/discussions)
