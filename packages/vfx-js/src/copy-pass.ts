import type {
    Backend,
    BackendTexture,
    ShaderSource,
    Uniforms,
} from "./backend.js";
import type { CanvasRect } from "./canvas-rect.js";
import { COPY_FRAGMENT_SHADER, DEFAULT_VERTEX_SHADER } from "./constants.js";
import { createPass, type Pass } from "./render-target.js";
import { Vec2, Vec4 } from "./vec.js";
import { WGSL_COPY_FRAGMENT } from "./webgpu/shaders.js";

/**
 * Copies a source texture to the current framebuffer with premultiplied
 * alpha blending. Used after rendering an element's backbuffer into
 * the canvas/post-effect RT.
 * @internal
 */
export class CopyPass {
    pass: Pass;
    uniforms: Uniforms;

    constructor(backend: Backend) {
        this.uniforms = {
            src: { value: null },
            offset: { value: new Vec2() },
            resolution: { value: new Vec2() },
            viewport: { value: new Vec4() },
        };
        const source: ShaderSource =
            backend.shaderLanguage === "wgsl"
                ? { language: "wgsl", frag: WGSL_COPY_FRAGMENT }
                : {
                      language: "glsl",
                      vert: DEFAULT_VERTEX_SHADER,
                      frag: COPY_FRAGMENT_SHADER,
                  };
        this.pass = createPass(backend, source, this.uniforms, "premultiplied");
    }

    /** `xywh` is in a target `targetHeight` CSS px tall. */
    setUniforms(
        tex: BackendTexture,
        pixelRatio: number,
        xywh: CanvasRect,
        targetHeight: number,
    ): void {
        this.uniforms.src.value = tex;
        (this.uniforms.resolution.value as Vec2).set(
            xywh.w * pixelRatio,
            xywh.h * pixelRatio,
        );
        (this.uniforms.offset.value as Vec2).set(
            xywh.x * pixelRatio,
            xywh.y * pixelRatio,
        );
        this.uniforms.offset.glFlip = {
            height: targetHeight * pixelRatio,
            size: xywh.h * pixelRatio,
        };
    }

    dispose(): void {
        this.pass.dispose();
    }
}
