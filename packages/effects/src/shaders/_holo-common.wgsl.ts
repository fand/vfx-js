// WGSL shared by HoloEffect's card shaders and its other passes.

/** Octahedral direction to uv (Cigolle et al. 2014), shared by the environment pass and the lookups. */
export const WGSL_OCT = /* wgsl */ `
fn octEncode(d_in: vec3f) -> vec2f {
  let d = d_in / (abs(d_in.x) + abs(d_in.y) + abs(d_in.z));
  let s = vec2f(select(-1.0, 1.0, d.x >= 0.0), select(-1.0, 1.0, d.y >= 0.0));
  let e = select((1.0 - abs(d.yx)) * s, d.xy, d.z >= 0.0);
  return e * 0.5 + 0.5;
}
fn octDecode(uv: vec2f) -> vec3f {
  let f = uv * 2.0 - 1.0;
  var n = vec3f(f, 1.0 - abs(f.x) - abs(f.y));
  let t = max(-n.z, 0.0);
  n.x += select(t, -t, n.x >= 0.0);
  n.y += select(t, -t, n.y >= 0.0);
  return normalize(n);
}
`;

/** GL's bottom-up coordinates read top-left: flip v, and the v of a gradient. */
export const WGSL_UP = /* wgsl */ `
fn upUv(uv: vec2f) -> vec2f { return vec2f(uv.x, 1.0 - uv.y); }
fn upGrad(g: vec2f) -> vec2f { return vec2f(g.x, -g.y); }
`;
