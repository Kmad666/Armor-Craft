// His build: height, muscle, weight and so on. Each is a grid of offsets through the space he stands in (model/bodies.bin, made
// by figure/bodies.py). They are added up into one grid, and everything soft is bent through it on the graphics card: skin,
// clothes and belts all move together, so what fits one body fits them all. Fitting always happens on the standard figure.
import * as T from 'three';

const pct = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`, less = (min) => ({ min, max: 1, step: 0.01, snap: 0.04, show: (v) => (v ? pct(v) : 'Standard') });
const feet = (m) => { const i = Math.round(m / 0.0254); return `${Math.floor(i / 12)}′${i % 12}″`; }, TALL = 1.9;
export const build = {
  id: 'body', name: 'Body', section: 'body', on: true, node: true,
  controls: [
    ['Build', [
      { key: 'height', name: 'Height', min: 1.6, max: 2.05, step: 0.01, show: (v) => `${Math.round(v * 100)} cm, ${feet(v)}` },
      { key: 'muscle', name: 'Muscle', ...less(-1) }, { key: 'weight', name: 'Weight', ...less(-1) },
      { key: 'definition', name: 'Definition', min: 0, max: 1.3, step: 0.01, show: (v) => `${Math.round(v * 100)}%` },
    ]],
    ['Parts', [
      { key: 'shoulders', name: 'Shoulders', ...less(-0.8) }, { key: 'chest', name: 'Chest', ...less(-0.6) }, { key: 'waist', name: 'Waist', ...less(-1) },
      { key: 'arms', name: 'Arms', ...less(-0.6) }, { key: 'legs', name: 'Legs', ...less(-0.6) },
    ]],
  ],
  start: { height: TALL, muscle: 0, weight: 0, definition: 1, shoulders: 0, chest: 0, waist: 0, arms: 0, legs: 0 },
};
export const BUILDS = [ // ready-made bodies
  ['hero', 'Hero', {}],
  ['lean', 'Lean', { height: 1.84, muscle: -0.7, weight: -0.5 }],
  ['stocky', 'Stocky', { height: 1.7, muscle: 0.35, weight: 0.35, shoulders: 0.4, waist: 0.4 }],
  ['brute', 'Brute', { height: 1.98, muscle: 1, shoulders: 0.6, chest: 0.5, arms: 0.6, legs: 0.3, definition: 1.15 }],
  ['short', 'Short', { height: 1.62 }],
  ['bear', 'Bear', { height: 1.94, muscle: 0.5, weight: 1, waist: 0.6 }],
  ['dwarf', 'Dwarf', { height: 1.6, muscle: 0.9, weight: 0.55, shoulders: 1, arms: 0.7, legs: 0.6, chest: 0.4 }],
  ['giant', 'Giant', { height: 2.05, muscle: 0.55, shoulders: 0.4, legs: 0.3 }],
].map(([id, name, set]) => ({ id, name, set: { ...build.start, ...set } }));

let parts = null, info = null, coming = null; // the grids, once they have been fetched
export const plain = (p) => Object.keys(build.start).every((k) => k === 'definition' || p[k] === build.start[k]);
export const ready = () => !!parts;
export function fetchBuilds() {
  return (coming ??= (async () => {
    const [a, b] = await Promise.all([fetch('model/bodies.json'), fetch('model/bodies.bin')]); if (!a.ok || !b.ok) throw new Error('bodies');
    info = await a.json(); const raw = new Uint8Array(await new Response((await b.blob()).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const [X, Y, Z] = info.size, N = X * Y * Z, made = {}; let at = 0; // z runs fastest, then y, then x. Each grid is all its low bytes, then all its high bytes.
    for (const name of info.names) {
      const f = (made[name] = new Float32Array(N * 3));
      for (let c = 0; c < 3; c++) for (let x = 0; x < X; x++) for (let z = 0; z < Z; z++) { let s = 0; for (let y = 0; y < Y; y++) { const k = (x * Y + y) * Z + z, b = at + c * N + k; s = ((s + (raw[b] | (raw[b + N * 3] << 8))) << 16) >> 16; f[k * 3 + c] = s * info.unit; } }
      at += N * 6;
    }
    for (const s of ['+', '-']) { const top = made['height' + s], k = Math.round((1.9 - info.low[1]) / info.step) * Z + Math.round(-info.low[2] / info.step); top.reach = Math.abs(top[k * 3 + 1]); }
    parts = made;
  })().catch((e) => { coming = null; throw e; }));
}

// ---- the sum of the grids for one set of numbers
let field = null, key = ''; export let version = 0;
const none = new T.Data3DTexture(new Uint16Array(4), 1, 1, 1); Object.assign(none, { type: T.HalfFloatType, format: T.RGBAFormat, needsUpdate: true });
export const uniforms = { bodyMap: { value: none }, bodyLow: { value: new T.Vector3() }, bodySize: { value: new T.Vector3(1, 1, 1) }, bodyStep: { value: 1 }, bodyOn: { value: 0 }, bodySoft: { value: 0 }, bodyWorn: { value: new T.Vector3() } };
let map = null, half = null;
export function reshape(p) { // true if his shape has changed
  const k = JSON.stringify(p); if (k === key) return false; if (!plain(p) && !parts) return false; key = k; version++;
  uniforms.bodySoft.value = 1 - p.definition * Math.max(0, 1 + 0.12 * Math.max(0, p.muscle) - 0.4 * Math.max(0, -p.muscle) - 1 * Math.max(0, p.weight) + 0.12 * Math.max(0, -p.weight));
  if (plain(p)) { field = null; uniforms.bodyOn.value = 0; return true; }
  const [X, Y, Z] = info.size, N = X * Y * Z, step = info.step, mix = []; field ??= new Float32Array(N * 3); field.fill(0);
  const use = (name, w) => w && mix.push([parts[name], w]), both = (n) => use(n + (p[n] < 0 ? '-' : '+'), Math.abs(p[n]));
  { const up = p.height - TALL, n = 'height' + (up < 0 ? '-' : '+'); use(n, Math.abs(up) / parts[n].reach); } both('muscle'); both('weight'); for (const n of ['shoulders', 'chest', 'waist', 'arms', 'legs']) use(n, p[n]);
  for (const [g, w] of mix) for (let i = 0; i < N * 3; i++) field[i] += g[i] * w;
  for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) { let last = 0; field[(y * Z + z) * 3] = 0; for (let x = 1; x < X; x++) { const i = ((x * Y + y) * Z + z) * 3; last = Math.max(x * step + field[i], last + step * 0.4); field[i] = last - x * step; } } // limbs may press together but never pass through each other
  if (!map) { half = new Uint16Array(N * 4); map = new T.Data3DTexture(half, Z, Y, X); Object.assign(map, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, unpackAlignment: 1 }); }
  const to = T.DataUtils.toHalfFloat; for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) half[i * 4 + c] = to(field[i * 3 + c]); map.needsUpdate = true;
  uniforms.bodyMap.value = map; uniforms.bodyLow.value.set(...info.low); uniforms.bodySize.value.set(X, Y, Z); uniforms.bodyStep.value = step; uniforms.bodyOn.value = 1; return true;
}
// where a point of the standard figure is now, and the other way round
export function bend(q) {
  if (!field) return [...q]; const [X, Y, Z] = info.size, m = q[0] < 0 ? -1 : 1, u = [Math.abs(q[0]), q[1], q[2]].map((v, k) => Math.min(info.size[k] - 1.0001, Math.max(0, (v - info.low[k]) / info.step))), [i, j, k] = u.map(Math.floor), [f, g, h] = [u[0] - i, u[1] - j, u[2] - k], d = [0, 0, 0];
  for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) { const w = (a ? f : 1 - f) * (b ? g : 1 - g) * (c ? h : 1 - h), n = (((i + a) * Y + j + b) * Z + k + c) * 3; for (let e = 0; e < 3; e++) d[e] += w * field[n + e]; }
  return [q[0] + m * d[0], q[1] + d[1], q[2] + d[2]];
}
export function unbend(q) { let p = [...q]; if (field) for (let n = 0; n < 24; n++) { const b = bend(p); p = p.map((v, k) => v + (q[k] - b[k]) * 0.8); } return p; }
const HEAD = [0, 1.8, 0.059]; export const headShift = () => { const b = bend(HEAD); return b.map((v, k) => v - HEAD[k]); };
export const rise = (y) => bend([0, y, 0.05])[1]; // the height something at y has moved to
const bentCopies = new WeakMap();
export function bent(g) { // a bent copy of a shape, for finding out what was touched
  if (!field) return g; let c = bentCopies.get(g); if (c?.version === version) return c.g;
  const p = g.attributes.position, out = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const b = bend([p.getX(i), p.getY(i), p.getZ(i)]); out.set(b, i * 3); }
  c = { version, g: new T.BufferGeometry() }; c.g.setAttribute('position', new T.BufferAttribute(out, 3)); c.g.setIndex(g.index); c.g.drawRange = g.drawRange; bentCopies.set(g, c); return c.g;
}

// ---- the same bend for the graphics card
const HEADER = `
uniform highp sampler3D bodyMap; uniform vec3 bodyLow, bodySize, bodyWorn; uniform float bodyStep, bodyOn, bodySoft;
#ifdef BODY_DEEP
attribute float deep; attribute vec3 plain;
#endif
vec3 bodyShift(vec3 p) { vec3 u = ((vec3(abs(p.x), p.yz) - bodyLow) / bodyStep + 0.5) / bodySize, d = texture(bodyMap, u.zyx).xyz; return p.x < 0.0 ? vec3(-d.x, d.yz) : d; }
`, SKIN = `
#ifdef BODY_DEEP
  float bodyOut = -deep * bodySoft; if ((position.y < 1.07 && abs(position.x) < 0.26 ? bodyWorn.z : abs(position.x) > 0.205 ? bodyWorn.y : bodyWorn.x) > 0.5) bodyOut = min(bodyOut, 0.0) - 0.0025 * smoothstep(0.24, 0.32, position.y) * (1.0 - smoothstep(1.46, 1.54, position.y)) * (abs(position.x) > 0.205 ? smoothstep(1.08, 1.14, position.y) : 1.0); // under tight clothes, skin sinks a little and never rises
  bodyAt += normal * bodyOut;
#endif
`, NORMAL = `
vec3 bodyAt = position;${SKIN}
#ifdef BODY_DEEP
  objectNormal = normalize(mix(objectNormal, plain, bodySoft));
#endif
if (bodyOn > 0.5) {
  vec2 e = vec2(bodyStep, 0.0); float k = 0.5 / bodyStep;
  vec3 a = vec3(1.0, 0.0, 0.0) + (bodyShift(bodyAt + e.xyy) - bodyShift(bodyAt - e.xyy)) * k, b = vec3(0.0, 1.0, 0.0) + (bodyShift(bodyAt + e.yxy) - bodyShift(bodyAt - e.yxy)) * k, c = vec3(0.0, 0.0, 1.0) + (bodyShift(bodyAt + e.yyx) - bodyShift(bodyAt - e.yyx)) * k;
  objectNormal = normalize(mat3(cross(b, c), cross(c, a), cross(a, b)) * objectNormal);
}
`, PLACE = 'if (bodyOn > 0.5) transformed += bodyShift(transformed);\n';
export function supple(material, deep = false) { // make a material bend with him
  if (material.userData.supple) return material; material.userData.supple = true;
  const before = material.onBeforeCompile, depth = material.isMeshDepthMaterial;
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = (deep ? '#define BODY_DEEP\n' : '') + s.vertexShader.replace('#include <common>', '#include <common>' + HEADER);
    s.vertexShader = depth ? s.vertexShader.replace('#include <begin_vertex>', `vec3 bodyAt = position;${SKIN}vec3 transformed = bodyAt;\n${PLACE}`)
      : s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + NORMAL).replace('#include <begin_vertex>', `vec3 transformed = bodyAt;\n${PLACE}`);
  };
  material.customProgramCacheKey = () => `supple ${deep} ${before}`; return material;
}
const shade = (deep) => supple(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), deep), shades = {};
export function pliable(node) { // everything in here is soft: it bends with him, and so does its shadow
  node.traverse((m) => { if (!m.isMesh) return; const deep = !!m.geometry.attributes.deep; supple(m.material, deep); m.customDepthMaterial = shades[deep] ??= shade(deep); m.frustumCulled = false; }); return node;
}
// how deep each muscle line is cut comes with the figure; from that, his skin without them
export function smoothing(g) {
  const c = g.attributes.color; g.deleteAttribute('color'); if (!c) return; const n = c.count, P = g.attributes.position.array, N = g.attributes.normal.array, ix = g.index.array, deep = new Float32Array(n), flat = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const d = (c.getX(i) - 0.5) * 0.032; deep[i] = Math.abs(d) < 0.0001 ? 0 : d; for (let k = 0; k < 3; k++) flat[i * 3 + k] = P[i * 3 + k] - N[i * 3 + k] * deep[i]; }
  const facing = (p) => { const o = new Float32Array(n * 3); for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, b = ix[t + 1] * 3, q = ix[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[q] - p[a], vy = p[q + 1] - p[a + 1], vz = p[q + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, q]) { o[i] += x; o[i + 1] += y; o[i + 2] += z; } } for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(o[i], o[i + 1], o[i + 2]) || 1; o[i] /= l; o[i + 1] /= l; o[i + 2] /= l; } return o; };
  const was = facing(P), now = facing(flat); for (let i = 0; i < n * 3; i++) now[i] += N[i] - was[i]; g.setAttribute('deep', new T.BufferAttribute(deep, 1)); g.setAttribute('plain', new T.BufferAttribute(now, 3));
}
