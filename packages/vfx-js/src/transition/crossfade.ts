import type { EffectWgslModule } from "../types.js";
import { ShaderTransition } from "./shader.js";
import { wgsl } from "./shaders/crossfade.wgsl.js";

const module: EffectWgslModule = {
    code: wgsl.crossfade,
    glsl: () =>
        import("./shaders/crossfade.glsl.js").then((m) => m.glsl.crossfade),
};

export class Crossfade extends ShaderTransition {
    readonly name = "crossfade";
    /** @internal */
    readonly wgsl = module;
}
