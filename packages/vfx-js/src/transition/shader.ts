import type { ElementRect } from "../rect.js";
import type {
    EffectContext,
    EffectDims,
    EffectPrepareOpts,
    EffectWgslModule,
} from "../types.js";
import { buildFrag, describeGlslError } from "./glsl.js";
import type {
    Transition,
    TransitionEase,
    TransitionEffectContext,
    TransitionRun,
    TransitionUniforms,
} from "./types.js";

// Full shaders by body; instances with the same body share one string.
const built = new Map<string, string>();

function fullFrag(body: string): string {
    let frag = built.get(body);
    if (frag === undefined) {
        frag = buildFrag(body);
        built.set(body, frag);
    }
    return frag;
}

// Shaders that failed per GL context; later runs with them cut at once.
const broken = new WeakMap<object, Set<string>>();
// WebGPU reports pipeline errors without throwing; one set serves all devices.
const webgpuKey = {};

function brokenIn(ctx: EffectContext): Set<string> {
    const key = ctx.backend === "webgl" ? ctx.gl : webgpuKey;
    let set = broken.get(key);
    if (!set) {
        set = new Set();
        broken.set(key, set);
    }
    return set;
}

// Not class members, so a subclass may define them as fields or getters.
type Sources = {
    readonly frag?: string;
    readonly wgsl?: string | EffectWgslModule;
};

function isModule(
    wgsl: string | EffectWgslModule | undefined,
): wgsl is EffectWgslModule {
    return typeof wgsl === "object" && wgsl !== null;
}

function shaderKey(opts: EffectPrepareOpts): string {
    if (opts.frag !== undefined) {
        return opts.frag;
    }
    return isModule(opts.wgsl) ? opts.wgsl.code : (opts.wgsl ?? "");
}

function covers(outer: ElementRect, inner: ElementRect): boolean {
    const [x, y, w, h] = outer;
    const [innerX, innerY, innerW, innerH] = inner;
    return (
        x <= innerX &&
        y <= innerY &&
        x + w >= innerX + innerW &&
        y + h >= innerY + innerH
    );
}

function reportBroken(name: string, err: unknown): void {
    const lines = describeGlslError(err);
    if (lines) {
        console.error(
            `[VFX-JS] transition "${name}" failed to compile; cutting to the new content.\n  ${lines.join("\n  ")}`,
        );
        console.debug(err);
    } else {
        console.error(
            `[VFX-JS] transition "${name}" failed; cutting to the new content.`,
            err,
        );
    }
}

/**
 * A transition made of one shader.
 *
 * - `frag`: GLSL body for the WebGL backend. It defines
 *   `vec4 transition(vec2 uv, float t)` and reads the two sides with
 *   `readFrom` / `readTo`. uv has y = 0 at the bottom.
 * - `wgsl`: WGSL module for the WebGPU backend, made with
 *   {@link transitionWgsl}. uv has y = 0 at the top.
 *
 * Define them in the subclass, as fields or getters. Give both to run on
 * both backends. `wgsl` may also be an `EffectWgslModule`: WebGL then runs
 * its GLSL when there is no `frag`, as the built-in transitions do.
 * Each backend throws when its language is missing, and the run cuts to
 * the new content.
 */
export abstract class ShaderTransition<P extends object = object>
    implements Transition
{
    abstract readonly name: string;
    ease?: TransitionEase;
    overflow?: true | number;
    params: P;
    #run: TransitionRun | null = null;

    constructor(params: P = {} as P) {
        this.params = params;
    }

    /** Uniforms for this frame. Read `this.params` here. */
    uniforms(_ctx: TransitionEffectContext): TransitionUniforms {
        return {};
    }

    // Start building the pipeline before the run, so the old content holds until it is ready.
    init(ctx: EffectContext): void {
        ctx.prepare(this.#shader(ctx));
    }

    start(run: TransitionRun): void {
        this.#run = run;
    }

    #shader(ctx: EffectContext): EffectPrepareOpts {
        const { frag, wgsl } = this as Sources;
        if (ctx.backend === "webgpu") {
            if (wgsl === undefined) {
                throw new Error(
                    `[VFX-JS] transition "${this.name}" has only GLSL (\`frag\`). The WebGPU backend needs \`wgsl\`: build it with transitionWgsl().`,
                );
            }
            return { wgsl };
        }
        if (frag !== undefined) {
            return { frag: fullFrag(frag) };
        }
        if (isModule(wgsl)) {
            return { wgsl };
        }
        throw new Error(
            `[VFX-JS] transition "${this.name}" has no GLSL. The WebGL backend needs \`frag\`.`,
        );
    }

    end(): void {
        this.#run = null;
    }

    // A target that fills the canvas never draws outside itself.
    outputRect(dims: EffectDims): ElementRect | undefined {
        const overflow = this.#run?.overflow ?? this.overflow;
        if (
            overflow === undefined ||
            covers(dims.contentRect, dims.canvasRect)
        ) {
            return undefined;
        }
        if (overflow === true) {
            return dims.canvasRect;
        }
        const pad = overflow * dims.pixelRatio;
        const [x, y, w, h] = dims.contentRect;
        return [x - pad, y - pad, w + pad * 2, h + pad * 2];
    }

    render(ctx: TransitionEffectContext): void {
        // While holding, the input is the snapshot; show it as is.
        if (ctx.holding) {
            ctx.blit(ctx.src);
            return;
        }
        const failed = brokenIn(ctx);
        let shader: EffectPrepareOpts | undefined;
        try {
            shader = this.#shader(ctx);
            if (failed.has(shaderKey(shader))) {
                ctx.cut();
                ctx.blit(ctx.src);
                return;
            }
            ctx.draw({
                ...shader,
                uniforms: {
                    ...this.uniforms(ctx),
                    // "from" is a reserved word in WGSL.
                    [shader.frag !== undefined ? "from" : "fromTexture"]:
                        ctx.from,
                    src: ctx.src,
                    t: ctx.progress.t,
                    reverse: ctx.reverse ? 1 : 0,
                    resolution: [
                        ctx.dims.elementPixel[0],
                        ctx.dims.elementPixel[1],
                    ],
                    time: ctx.time,
                },
                target: ctx.target,
            });
        } catch (err) {
            if (shader) {
                failed.add(shaderKey(shader));
            }
            reportBroken(this.name, err);
            ctx.cut();
            ctx.blit(ctx.src);
        }
    }
}
