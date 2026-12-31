// What a belt goes round: the outside of everything worn at the waist, pulled taut, at every height from the ribs to the knees.
import { TAU, mix } from './shapes.js';
export const MID = 0.028, N = 144, LOW = 0.45, HIGH = 1.24, GAP = 0.01, ROWS = Math.round((HIGH - LOW) / GAP) + 1;
const kept = new WeakMap();
function near(geometry, close) { // the points of one mesh that matter here; close: leave out the arms
  if (kept.has(geometry)) return kept.get(geometry);
  const p = geometry.attributes.position, out = []; if (p) for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); if (y > LOW - 0.02 && y < HIGH + 0.02 && (!close || Math.abs(x) < (y > 1.02 ? 0.215 : 0.225))) out.push([x, y, p.getZ(i)]); }
  kept.set(geometry, out); return out;
}
export function around(meshes) { // [{geometry, close}]
  const level = Array.from({ length: ROWS }, () => []), R = new Float32Array(ROWS * N);
  for (const m of meshes) for (const [x, y, z] of near(m.geometry, m.close)) { const k = (y - LOW) / GAP; for (let i = Math.max(0, Math.ceil(k - 0.95)); i <= Math.min(ROWS - 1, k + 0.95); i++) level[i].push([x, z - MID]); }
  level.forEach((q, k) => {
    q.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    const hull = q.length > 2 ? [...half(q), ...half([...q].reverse())] : [];
    for (let j = 0; j < N; j++) { const c = Math.cos((j / N) * TAU), s = Math.sin((j / N) * TAU); let r = 9; // x = r sin, z = r cos
      hull.forEach((a, i) => { const b = hull[(i + 1) % hull.length], nx = b[1] - a[1], nz = a[0] - b[0], d = nx * a[0] + nz * a[1], m = nx * s + nz * c; if (m > 1e-9) r = Math.min(r, d / m); }); R[k * N + j] = r < 9 ? r : 0.12; }
  });
  return { r(a, y) {
    const k = Math.min(ROWS - 1.001, Math.max(0, (y - LOW) / GAP)), i = k | 0, f = k - i, u = (((a / TAU) % 1) + 1) % 1 * N, j = u | 0, g = u - j, q = (j + 1) % N; return mix(mix(R[i * N + j], R[i * N + q], g), mix(R[(i + 1) * N + j], R[(i + 1) * N + q], g), f);
  } };
}
export const at = (a, y, r) => [Math.sin(a) * r, y, MID + Math.cos(a) * r];

// a taut band of height h round the waist. grip: { y, tilt, h }. out: distance from the clothes
export function band(wrap, grip) {
  const A = 180, half = grip.h / 2, yc = (a) => grip.y + grip.tilt * Math.sin(a), lo = [], hi = [];
  for (let i = 0; i < A; i++) { const a = (i / A) * TAU, y = yc(a), rs = [-1, -0.5, 0, 0.5, 1].map((v) => wrap.r(a, y + v * half)); const b = rs[0], t = rs[4], lift = Math.max(0, ...rs.map((r, k) => r - mix(b, t, k / 4))); lo.push(b + lift); hi.push(t + lift); }
  const soften = (r) => r.map((v, i) => Math.max(v, [-3, -2, -1, 0, 1, 2, 3].reduce((s, d) => s + r[(i + d + A) % A] / 7, 0))), L = soften(lo), H = soften(hi);
  const rad = (list, a) => { const u = ((((a / TAU) % 1) + 1) % 1) * A, j = u | 0; return mix(list[j], list[(j + 1) % A], u - j); };
  const place = (a, v, out = 0) => at(a, yc(a) + v * half, mix(rad(L, a), rad(H, a), (v + 1) / 2) + out);
  const frame = (a, out = 0) => { const s = (p, q) => { const d = add3(p, q), l = Math.hypot(...d) || 1; return d.map((v) => v / l); }, o = place(a, 0, out), t = s(place(a + 0.02, 0), place(a - 0.02, 0)), u0 = s(place(a, 1), place(a, -1)), z = norm(cr(t, u0)), x = cr(z, t); return { o, t, x, z }; }; // t: along, x: up, z: out
  return { place, frame, yc, half, length: (r = 0) => { let s = 0; for (let i = 0; i < 90; i++) s += Math.hypot(...add3(place(((i + 1) / 90) * TAU, 0, r), place((i / 90) * TAU, 0, r))); return s; } };
}
const add3 = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
// something hanging from (a, y) at radius r: straight down, unless the clothes push it out
export function hang(wrap, a, y, r, length, clear) { const out = []; let q = r; for (let s = 0; s <= length + 1e-6; s += 0.01) { q = Math.max(q, wrap.r(a, y - s) + clear); out.push(at(a, y - s, q)); } return out; }
export function lean(wrap, a, y, r, depth) { let t = 0; for (let d = 0.02; d <= depth; d += 0.01) t = Math.max(t, Math.atan2(wrap.r(a, y - d) + 0.003 - r, d)); return t; }
