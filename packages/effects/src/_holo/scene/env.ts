// Studio environment (holospot engine/scene/studioEnv.ts + env.frag, MIT © 2026 Dmitry Kurash), re-shaped for vfx-js.
//
// holospot renders env.frag into a cube and prefilters it with three's PMREM, read as textureLod(samplerCube, dir,
// uEnvMaxLod·r(2 − r)). vfx-js binds only 2D textures, so this port evaluates the same procedural studio (env.frag's
// functions, `envPrefilter` in ../../shaders/holo.wgsl.ts) straight into an octahedral atlas of ENV_LEVELS tiles,
// one per mip of that mapping: tile m holds the environment prefiltered with a GGX lobe of roughness r_m, r_m(2 − r_m) = m/uEnvMaxLod (split-sum, N = V = R,
// importance-sampled). Lookups blend the two nearest tiles (`envOctLod` in ../../shaders/_holo-card.wgsl.ts).
import type { EnvLevels } from "../physics/geometry.js";
import type { Mat3 } from "../types.js";
import { mulberry32 } from "./relief.js";

/** Tiles of the environment atlas (= uEnvMaxLod + 1) and their size [texels]. */
export const ENV_LEVELS = 7;
export const ENV_SIZE = 128;

/** Fixed seed of the camera-side texture blobs (5 soft blobs, angular σ 12–25°, §5.3). */
const CAMERA_SIDE_SEED = 0x51ed;

/** Seeded blobs over the camera-side hemisphere and the hemisphere mean m of 0.5 + 4.5·B (holospot cameraSideBlobs). */
export function cameraSideBlobs(seed = CAMERA_SIDE_SEED): {
    blobs: Float32Array;
    norm: number;
} {
    const rnd = mulberry32(seed);
    const blobs: number[][] = [];
    for (let k = 0; k < 5; k++) {
        const z = rnd();
        const phi = 2 * Math.PI * rnd();
        const s = Math.sqrt(Math.max(0, 1 - z * z));
        const sigma = ((12 + 13 * rnd()) * Math.PI) / 180;
        blobs.push([s * Math.cos(phi), s * Math.sin(phi), z, sigma]);
    }
    const NZ = 96;
    const NP = 192;
    let sum = 0;
    for (let i = 0; i < NZ; i++) {
        const z = (i + 0.5) / NZ;
        const s = Math.sqrt(1 - z * z);
        for (let j = 0; j < NP; j++) {
            const phi = (2 * Math.PI * (j + 0.5)) / NP;
            const x = s * Math.cos(phi);
            const y = s * Math.sin(phi);
            let B = 0;
            for (const b of blobs) {
                const a =
                    Math.acos(
                        Math.min(
                            1,
                            Math.max(-1, x * b[0] + y * b[1] + z * b[2]),
                        ),
                    ) / b[3];
                B = Math.max(B, Math.exp(-0.5 * a * a));
            }
            sum += 0.5 + 4.5 * B;
        }
    }
    return { blobs: new Float32Array(blobs.flat()), norm: sum / (NZ * NP) };
}

/**
 * `uEnvRot` = R_z(−rotation)·mat3(conj(Q_L)) (holospot envRotation), column-major: world direction → environment lookup.
 * `rig` is mat3(conj(Q_L)), row-major: the inverse of the light rig's rotation (identity when the rig is not turned).
 */
export function envRotation(rotationDeg: number, rig?: Mat3): Float32Array {
    const a = (-rotationDeg * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const z: Mat3 = [c, -s, 0, s, c, 0, 0, 0, 1];
    const m = rig
        ? (Array.from({ length: 9 }, (_, i) => {
              const r = Math.floor(i / 3);
              const k = i % 3;
              return (
                  z[3 * r] * rig[k] +
                  z[3 * r + 1] * rig[3 + k] +
                  z[3 * r + 2] * rig[6 + k]
              );
          }) as unknown as Mat3)
        : z;
    return new Float32Array([
        m[0],
        m[3],
        m[6],
        m[1],
        m[4],
        m[7],
        m[2],
        m[5],
        m[8],
    ]);
}

export function sameLevels(a: EnvLevels | null, b: EnvLevels): boolean {
    return (
        !!a &&
        a.rims === b.rims &&
        a.fill === b.fill &&
        a.scrim === b.scrim &&
        a.cameraSide === b.cameraSide &&
        a.cameraTexture === b.cameraTexture &&
        a.behind === b.behind
    );
}
