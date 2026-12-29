// The simulation runs in top-left space (y down). Every step is
// mirror-symmetric, so it draws the same picture as the earlier GLSL,
// which ran bottom-up.
const WGSL_SAMPLE = /* wgsl */ `
fn at(t: texture_2d<f32>, s: sampler, uv: vec2f) -> vec4f {
    return textureSample(t, s, uv);
}
`;

export const wgsl = {
    curl: /* wgsl */ `
struct Uniforms { simTexel: vec2f };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var velocity: texture_2d<f32>;
@group(0) @binding(2) var velocitySampler: sampler;
${WGSL_SAMPLE}
@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let dx = vec2f(u.simTexel.x, 0.0);
    let dy = vec2f(0.0, u.simTexel.y);
    let L = at(velocity, velocitySampler, uv - dx).y;
    let R = at(velocity, velocitySampler, uv + dx).y;
    let T = at(velocity, velocitySampler, uv + dy).x;
    let B = at(velocity, velocitySampler, uv - dy).x;
    return vec4f(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
}
`,
    vorticity: /* wgsl */ `
struct Uniforms {
    simTexel: vec2f,
    mouseUv: vec2f,
    mouseDeltaUv: vec2f,
    aspect: f32,
    curlStrength: f32,
    splatForce: f32,
    splatRadius: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var velocity: texture_2d<f32>;
@group(0) @binding(2) var velocitySampler: sampler;
@group(0) @binding(3) var curl: texture_2d<f32>;
@group(0) @binding(4) var curlSampler: sampler;
${WGSL_SAMPLE}
@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let dx = vec2f(u.simTexel.x, 0.0);
    let dy = vec2f(0.0, u.simTexel.y);
    let L = abs(at(curl, curlSampler, uv - dx).x);
    let R = abs(at(curl, curlSampler, uv + dx).x);
    let T = abs(at(curl, curlSampler, uv + dy).x);
    let B = abs(at(curl, curlSampler, uv - dy).x);
    let C = at(curl, curlSampler, uv).x;
    var vel = at(velocity, velocitySampler, uv).xy;

    var force = vec2f(T - B, R - L);
    let len = length(force);
    force = select(vec2f(0.0), force / len, len > 0.0001);
    force *= u.curlStrength * C;
    force.y *= -1.0;

    vel += force * 0.016;
    vel = clamp(vel, vec2f(-1000.0), vec2f(1000.0));

    var diff = uv - u.mouseUv;
    diff.x *= u.aspect;
    let mSplat = exp(-dot(diff, diff) / u.splatRadius);
    vel += u.mouseDeltaUv * mSplat * u.splatForce;

    return vec4f(vel, 0.0, 1.0);
}
`,
    divergence: /* wgsl */ `
struct Uniforms { simTexel: vec2f };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var vortVel: texture_2d<f32>;
@group(0) @binding(2) var vortVelSampler: sampler;
${WGSL_SAMPLE}
@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let dx = vec2f(u.simTexel.x, 0.0);
    let dy = vec2f(0.0, u.simTexel.y);
    var L = at(vortVel, vortVelSampler, uv - dx).x;
    var R = at(vortVel, vortVelSampler, uv + dx).x;
    var T = at(vortVel, vortVelSampler, uv + dy).y;
    var B = at(vortVel, vortVelSampler, uv - dy).y;
    let C = at(vortVel, vortVelSampler, uv).xy;
    // No-flow-through walls: reflect velocity at boundaries.
    if (uv.x - u.simTexel.x < 0.0) { L = -C.x; }
    if (uv.x + u.simTexel.x > 1.0) { R = -C.x; }
    if (uv.y + u.simTexel.y > 1.0) { T = -C.y; }
    if (uv.y - u.simTexel.y < 0.0) { B = -C.y; }
    return vec4f(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}
`,
    pressure: /* wgsl */ `
struct Uniforms { simTexel: vec2f };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var pressure: texture_2d<f32>;
@group(0) @binding(2) var pressureSampler: sampler;
@group(0) @binding(3) var divergence: texture_2d<f32>;
@group(0) @binding(4) var divergenceSampler: sampler;
${WGSL_SAMPLE}
@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let dx = vec2f(u.simTexel.x, 0.0);
    let dy = vec2f(0.0, u.simTexel.y);
    let L = at(pressure, pressureSampler, uv - dx).x;
    let R = at(pressure, pressureSampler, uv + dx).x;
    let T = at(pressure, pressureSampler, uv + dy).x;
    let B = at(pressure, pressureSampler, uv - dy).x;
    let div = at(divergence, divergenceSampler, uv).x;
    return vec4f((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
}
`,
    gradient: /* wgsl */ `
struct Uniforms { simTexel: vec2f };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var vortVel: texture_2d<f32>;
@group(0) @binding(2) var vortVelSampler: sampler;
@group(0) @binding(3) var pressure: texture_2d<f32>;
@group(0) @binding(4) var pressureSampler: sampler;
${WGSL_SAMPLE}
@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let dx = vec2f(u.simTexel.x, 0.0);
    let dy = vec2f(0.0, u.simTexel.y);
    let L = at(pressure, pressureSampler, uv - dx).x;
    let R = at(pressure, pressureSampler, uv + dx).x;
    let T = at(pressure, pressureSampler, uv + dy).x;
    let B = at(pressure, pressureSampler, uv - dy).x;
    let vel = at(vortVel, vortVelSampler, uv).xy - vec2f(R - L, T - B);
    return vec4f(vel, 0.0, 1.0);
}
`,
    advectVel: /* wgsl */ `
struct Uniforms { simTexel: vec2f, velocityDissipation: f32 };
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var projVel: texture_2d<f32>;
@group(0) @binding(2) var projVelSampler: sampler;
${WGSL_SAMPLE}
@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    let vel = at(projVel, projVelSampler, uv).xy;
    let coord = uv - vel * u.simTexel * 0.016;
    let advected = at(projVel, projVelSampler, coord).xy
        / (1.0 + u.velocityDissipation * 0.016);
    return vec4f(advected, 0.0, 1.0);
}
`,
    advectDye: /* wgsl */ `
struct Uniforms {
    mouseUv: vec2f,
    mouseDeltaUv: vec2f,
    simSize: vec2f,
    time: f32,
    aspect: f32,
    densityDissipation: f32,
    dyeSplatRadius: f32,
    dyeSplatIntensity: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var velocity: texture_2d<f32>;
@group(0) @binding(2) var velocitySampler: sampler;
@group(0) @binding(3) var dye: texture_2d<f32>;
@group(0) @binding(4) var dyeSampler: sampler;
${WGSL_SAMPLE}
fn hsv2rgb(c: vec3f) -> vec3f {
    let K = vec4f(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    let p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, vec3f(0.0), vec3f(1.0)), c.y);
}

@fragment
fn main(@location(0) uv: vec2f) -> @location(0) vec4f {
    // Velocity is in sim-texel units; convert to uv displacement.
    let vel = at(velocity, velocitySampler, uv).xy;
    let coord = uv - vel / u.simSize * 0.016;
    var d = at(dye, dyeSampler, coord).rgb;

    d /= 1.0 + u.densityDissipation * 0.016;

    var diff = uv - u.mouseUv;
    diff.x *= u.aspect;
    let mSplat = exp(-dot(diff, diff) / u.dyeSplatRadius);
    let mSpeed = length(u.mouseDeltaUv) * max(u.simSize.x, u.simSize.y);
    let mColor = hsv2rgb(vec3f(fract(u.time * 0.06), 0.85, 1.0));
    d += mColor * mSplat * clamp(mSpeed * u.dyeSplatIntensity, 0.0, 3.0);

    return vec4f(max(d, vec3f(0.0)), 1.0);
}
`,
    display: /* wgsl */ `
struct Uniforms {
    simSize: vec2f,
    showDye: f32,
    time: f32,
};
@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@group(0) @binding(3) var dye: texture_2d<f32>;
@group(0) @binding(4) var dyeSampler: sampler;
@group(0) @binding(5) var velocity: texture_2d<f32>;
@group(0) @binding(6) var velocitySampler: sampler;
${WGSL_SAMPLE}
fn spectrum(x: f32) -> vec3f {
    return cos((x - vec3f(0.0, 0.5, 1.0)) * vec3f(0.6, 1.0, 0.5) * 3.14);
}

@fragment
fn main(
    @location(0) uv: vec2f,
    @location(2) uvSrc: vec2f,
) -> @location(0) vec4f {
    let c = at(dye, dyeSampler, uv).rgb;
    let disp = at(velocity, velocitySampler, uv).xy / u.simSize;
    let cr = at(src, srcSampler, uvSrc - disp * 0.080).ra;
    let cg = at(src, srcSampler, uvSrc - disp * 0.060).ga;
    let cb = at(src, srcSampler, uvSrc - disp * 0.040).ba;

    if (u.showDye > 0.5) {
        return vec4f(c, max(c.r, max(c.g, c.b)));
    }
    var color = vec4f(cr.x, cg.x, cb.x, (cr.y + cg.y + cb.y) / 3.0);
    let v = length(disp);
    color += vec4f(spectrum(sin(v * 3.0 + u.time) * 0.4 + 0.5), 1.0)
        * smoothstep(0.2, 0.8, v) * 0.2;
    return color;
}
`,
};
