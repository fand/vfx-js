// 4D simplex noise (Ashima Arts / Ian McEwan, MIT) and a 3D curl built on
// it. The 4th axis carries time so the field morphs in place.
// Shared by particle.ts and particle-explode.ts.
export const WGSL_CURL_NOISE = /* wgsl */ `
fn mod289v4(x: vec4f) -> vec4f { return x - floor(x * (1.0 / 289.0)) * 289.0; }
fn mod289f(x: f32) -> f32 { return x - floor(x * (1.0 / 289.0)) * 289.0; }
fn permutev4(x: vec4f) -> vec4f { return mod289v4(((x * 34.0) + 1.0) * x); }
fn permutef(x: f32) -> f32 { return mod289f(((x * 34.0) + 1.0) * x); }
fn taylorInvSqrtv4(r: vec4f) -> vec4f { return 1.79284291400159 - 0.85373472095314 * r; }
fn taylorInvSqrtf(r: f32) -> f32 { return 1.79284291400159 - 0.85373472095314 * r; }

fn grad4(j: f32, ip: vec4f) -> vec4f {
    let ones = vec4f(1.0, 1.0, 1.0, -1.0);
    var p: vec4f;
    p = vec4f(floor(fract(vec3f(j) * ip.xyz) * 7.0) * ip.z - 1.0, 0.0);
    p.w = 1.5 - dot(abs(p.xyz), ones.xyz);
    let s = select(vec4f(0.0), vec4f(1.0), p < vec4f(0.0));
    p = vec4f(p.xyz + (s.xyz * 2.0 - 1.0) * s.www, p.w);
    return p;
}

fn snoise4(v: vec4f) -> f32 {
    let C = vec2f(0.138196601125010504, 0.309016994374947451);
    var i = floor(v + dot(v, C.yyyy));
    let x0 = v - i + dot(i, C.xxxx);
    var i0: vec4f;
    let isX = step(x0.yzw, x0.xxx);
    let isYZ = step(x0.zww, x0.yyz);
    i0.x = isX.x + isX.y + isX.z;
    i0 = vec4f(i0.x, 1.0 - isX);
    i0.y += isYZ.x + isYZ.y;
    i0 = vec4f(i0.xy, i0.zw + 1.0 - isYZ.xy);
    i0.z += isYZ.z;
    i0.w += 1.0 - isYZ.z;
    let i3 = clamp(i0, vec4f(0.0), vec4f(1.0));
    let i2 = clamp(i0 - 1.0, vec4f(0.0), vec4f(1.0));
    let i1 = clamp(i0 - 2.0, vec4f(0.0), vec4f(1.0));
    let x1 = x0 - i1 + 1.0 * C.xxxx;
    let x2 = x0 - i2 + 2.0 * C.xxxx;
    let x3 = x0 - i3 + 3.0 * C.xxxx;
    let x4 = x0 - 1.0 + 4.0 * C.xxxx;
    i = mod289v4(i);
    let j0 = permutef(permutef(permutef(permutef(i.w) + i.z) + i.y) + i.x);
    let j1 = permutev4(
        permutev4(
            permutev4(
                permutev4(i.w + vec4f(i1.w, i2.w, i3.w, 1.0))
                + i.z + vec4f(i1.z, i2.z, i3.z, 1.0)
            )
            + i.y + vec4f(i1.y, i2.y, i3.y, 1.0)
        )
        + i.x + vec4f(i1.x, i2.x, i3.x, 1.0)
    );
    let ip = vec4f(1.0 / 294.0, 1.0 / 49.0, 1.0 / 7.0, 0.0);
    var p0 = grad4(j0, ip);
    var p1 = grad4(j1.x, ip);
    var p2 = grad4(j1.y, ip);
    var p3 = grad4(j1.z, ip);
    var p4 = grad4(j1.w, ip);
    let norm = taylorInvSqrtv4(vec4f(
        dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)
    ));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    p4 *= taylorInvSqrtf(dot(p4, p4));
    var m0 = max(0.6 - vec3f(dot(x0, x0), dot(x1, x1), dot(x2, x2)), vec3f(0.0));
    var m1 = max(0.6 - vec2f(dot(x3, x3), dot(x4, x4)), vec2f(0.0));
    m0 = m0 * m0;
    m1 = m1 * m1;
    return 49.0 * (
        dot(m0 * m0, vec3f(dot(p0, x0), dot(p1, x1), dot(p2, x2)))
        + dot(m1 * m1, vec2f(dot(p3, x3), dot(p4, x4)))
    );
}

fn curl3D(p: vec3f, t: f32) -> vec3f {
    let eps = 0.01;
    let dx = vec4f(eps, 0.0, 0.0, 0.0);
    let dy = vec4f(0.0, eps, 0.0, 0.0);
    let dz = vec4f(0.0, 0.0, eps, 0.0);
    let pa = vec4f(p, t);
    let pb = vec4f(p + vec3f(31.341, 47.853, 19.287), t);
    let pc = vec4f(p + vec3f(83.519, 71.523, 53.819), t);
    let dPzdy = snoise4(pc + dy) - snoise4(pc - dy);
    let dPydz = snoise4(pb + dz) - snoise4(pb - dz);
    let dPxdz = snoise4(pa + dz) - snoise4(pa - dz);
    let dPzdx = snoise4(pc + dx) - snoise4(pc - dx);
    let dPydx = snoise4(pb + dx) - snoise4(pb - dx);
    let dPxdy = snoise4(pa + dy) - snoise4(pa - dy);
    return vec3f(dPzdy - dPydz, dPxdz - dPzdx, dPydx - dPxdy) / (2.0 * eps);
}

// Curl in element px scaled to the short axis, so swirls stay round on any aspect.
fn sampleCurl(pos: vec3f, elementPixel: vec2f, scale: f32, animTime: f32) -> vec3f {
    let shortAxis = min(elementPixel.x, elementPixel.y);
    let stretch = vec3f(elementPixel / shortAxis, 1.0);
    let noiseInput = pos * stretch / max(scale, 1e-4);
    return curl3D(noiseInput, animTime) / stretch;
}
`;
