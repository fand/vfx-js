import { ShaderTransition, type TransitionUniforms } from "@vfx-js/core";

/** One entry of the `gl-transitions` package. */
export type GLTransitionDef = {
    name: string;
    glsl: string;
    defaultParams?: Record<string, unknown>;
    paramsTypes?: Record<string, string>;
    /** Extra textures the shader reads. Not supported. */
    textures?: string[];
};

const SIGNATURE = /vec4\s+transition\s*\(\s*vec2\s+(\w+)\s*\)/;

// Names the core prelude and the wrapper declare. Params with these names are renamed.
const RESERVED = new Set([
    "from",
    "src",
    "srcRectUv",
    "t",
    "reverse",
    "resolution",
    "time",
    "uvContent",
    "outColor",
    "progress",
    "ratio",
]);

const paramName = (name: string) =>
    RESERVED.has(name) ? `glParam_${name}` : name;

/** A class made by `createGLTransition`. Its params override the shader's defaults. */
export type GLTransitionClass = new (
    params?: TransitionUniforms,
) => ShaderTransition<TransitionUniforms> & { readonly frag: string };

/**
 * Use a shader from gl-transitions as a transition class.
 * gl-transitions are GLSL, so the class runs on the WebGL backend only.
 * On WebGPU the run cuts to the new content and logs an error.
 */
export function createGLTransition(def: GLTransitionDef): GLTransitionClass {
    const types = def.paramsTypes ?? {};
    const textures = [
        ...(def.textures ?? []),
        ...Object.keys(types).filter((key) => types[key] === "sampler2D"),
    ];
    if (textures.length > 0) {
        throw new Error(
            `[VFX-JS] gl-transition "${def.name}" needs textures (${textures.join(", ")}), which are not supported.`,
        );
    }
    if (!SIGNATURE.test(def.glsl)) {
        throw new Error(
            `[VFX-JS] gl-transition "${def.name}" has no \`vec4 transition(vec2 uv)\`.`,
        );
    }

    let glsl = def.glsl.replace(SIGNATURE, "vec4 glTransition_(vec2 $1)");
    for (const key of Object.keys(types)) {
        const name = paramName(key);
        if (name !== key) {
            glsl = glsl.replace(
                new RegExp(`(^|[^.\\w])${key}\\b`, "g"),
                `$1${name}`,
            );
        }
    }
    const frag = `
float progress;
float ratio;
vec4 getFromColor(vec2 p) { return readFrom(clamp(p, 0.0, 1.0)); }
vec4 getToColor(vec2 p) { return readTo(clamp(p, 0.0, 1.0)); }

${glsl}

vec4 transition(vec2 uv, float t) {
  // getFromColor clamps, so a container overflow would stretch the edges.
  if (!inRange(uv)) return vec4(0.0);
  progress = t;
  ratio = resolution.x / resolution.y;
  return glTransition_(uv);
}
`;

    return class extends ShaderTransition<TransitionUniforms> {
        readonly name = `gl:${def.name}`;
        readonly frag = frag;
        ease = "linear" as const;

        constructor(params: TransitionUniforms = {}) {
            super(params);
            for (const key of Object.keys(params)) {
                if (!(key in types)) {
                    console.warn(
                        `[VFX-JS] gl-transition "${def.name}" has no param "${key}".`,
                    );
                }
            }
        }

        uniforms(): TransitionUniforms {
            const uniforms: TransitionUniforms = {};
            const values = { ...def.defaultParams, ...this.params };
            for (const key of Object.keys(values)) {
                uniforms[paramName(key)] = values[
                    key
                ] as TransitionUniforms[string];
            }
            return uniforms;
        }
    };
}
