// HoloEffect's passes other than the card shader (../shaders/holo.wgsl.ts); WebGL loads their GLSL on first use.
import { wgslModules } from "../_wgsl-module.js";
import { wgsl } from "../shaders/holo.wgsl.js";

export const PASSES = wgslModules(
    wgsl,
    () => import("../shaders/holo.glsl.js"),
);
