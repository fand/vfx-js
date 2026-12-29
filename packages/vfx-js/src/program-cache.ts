import type { Backend, BackendProgram } from "./backend.js";
import type { GlslVersion } from "./glsl-version.js";
import type { EffectGlsl, EffectWgslModule } from "./types.js";

/** GLSL of a WGSL module, loading or loaded. */
type GlslLoad = { glsl?: EffectGlsl; error?: unknown };

/**
 * VFX-instance-scoped cache of compiled programs: GLSL keyed by
 * `${frag}\0${vert}\0${glslVersion}`, WGSL by its code. Lifted out of {@link EffectHost}
 * so multiple hosts (one per attached Effect instance) sharing the
 * same backend compile each unique shader triple exactly once.
 *
 * Lifetime: programs live until {@link dispose} is called by the
 * owning `VFXPlayer`.
 *
 * @internal
 */
export class ProgramCache {
    #backend: Backend;
    #programs = new Map<string, BackendProgram>();
    #glslLoads = new Map<string, GlslLoad>();

    constructor(backend: Backend) {
        this.#backend = backend;
    }

    get(vert: string, frag: string, glslVersion?: GlslVersion): BackendProgram {
        const key = `${frag}\0${vert}\0${glslVersion ?? ""}`;
        let p = this.#programs.get(key);
        if (!p) {
            p = this.#backend.createProgram({
                language: "glsl",
                vert,
                frag,
                glslVersion,
            });
            this.#programs.set(key, p);
        }
        return p;
    }

    /** A WGSL module; without a `@vertex` it runs with the library's vertex stage. */
    getWgsl(code: string): BackendProgram {
        const key = `wgsl\0${code}`;
        let p = this.#programs.get(key);
        if (!p) {
            p = this.#backend.createProgram({ language: "wgsl", frag: code });
            this.#programs.set(key, p);
        }
        return p;
    }

    /**
     * A WGSL module with build-time GLSL. WebGPU runs the WGSL. WebGL loads
     * the GLSL first and returns null until it has it. Throws when the load failed.
     */
    getModule(module: EffectWgslModule): BackendProgram | null {
        if (this.#backend.shaderLanguage === "wgsl") {
            return this.getWgsl(module.code);
        }
        const key = `glsl-from-wgsl\0${module.code}`;
        const cached = this.#programs.get(key);
        if (cached) {
            return cached;
        }
        let load = this.#glslLoads.get(module.code);
        if (!load) {
            const entry: GlslLoad = {};
            load = entry;
            this.#glslLoads.set(module.code, entry);
            module.glsl().then(
                (glsl) => {
                    entry.glsl = glsl;
                },
                (error) => {
                    entry.error = error;
                },
            );
        }
        if (load.error !== undefined) {
            throw load.error;
        }
        if (load.glsl === undefined) {
            return null;
        }
        // Compile here, inside a frame, as for GLSL given as a string.
        const glsl = load.glsl;
        const program = this.#backend.createProgram(
            typeof glsl === "string"
                ? { language: "glsl-from-wgsl", frag: glsl, wgsl: module.code }
                : {
                      language: "glsl-from-wgsl",
                      frag: glsl.frag,
                      vert: glsl.vert,
                      wgsl: module.code,
                  },
        );
        this.#programs.set(key, program);
        this.#glslLoads.delete(module.code);
        return program;
    }

    /** Test-only count of cached programs. @internal */
    get size(): number {
        return this.#programs.size;
    }

    dispose(): void {
        for (const p of this.#programs.values()) {
            p.dispose();
        }
        this.#programs.clear();
    }
}
