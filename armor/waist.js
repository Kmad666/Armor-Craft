// What a belt goes round: the outside of everything worn at the waist, pulled taut, at every height from the ribs to the knees.
import { TAU, mix } from './shapes.js';
export const MID = 0.028, N = 144, LOW = 0.45, HIGH = 1.24, GAP = 0.01, ROWS = Math.round((HIGH - LOW) / GAP) + 1;
const COS = Array.from({ length: N }, (_, j) => Math.cos((j / N) * TAU)), SIN = COS.map((_, j) => Math.sin((j / N) * TAU));
const kept = new WeakMap();
function hull(q) { // corners of the taut outline round points x0, z0, x1, z1, ...
  if (q.length < 6) return q;
  const n = q.length / 2, o = Array.from({ length: n }, (_, i) => i).sort((a, b) => q[a * 2] - q[b * 2] || q[a * 2 + 1] - q[b * 2 + 1]), out = [];
  for (const back of [0, 1]) { const from = out.length; for (let i = 0; i < n; i++) { const p = o[back ? n - 1 - i : i] * 2, x = q[p], z = q[p + 1]; while (out.length - from > 3) { const e = out.length, ax = out[e - 4], az = out[e - 3], bx = out[e - 2], bz = out[e - 1]; if ((bx - ax) * (z - az) - (bz - az) * (x - ax) > 0) break; out.length = e - 2; } out.push(x, z); } out.length -= 2; }
  return out;
}
function outlines(geometry, close, keep) { // one mesh's outline at every height; close: leave out the arms
  if (kept.has(geometry)) return kept.get(geometry);
  const p = geometry.attributes.position, level = Array.from({ length: ROWS }, () => []);
  if (p) { const v = p.array; for (let i = 0; i < p.count * 3; i += 3) { const x = v[i], y = v[i + 1]; if (y < LOW - 0.02 || y > HIGH + 0.02 || (close && Math.abs(x) > (y > 1.02 ? 0.215 : 0.225))) continue; const k = (y - LOW) / GAP, hi = Math.min(ROWS - 1, k + 0.95); for (let r = Math.max(0, Math.ceil(k - 0.95)); r <= hi; r++) level[r].push(x, v[i + 2] - MID); } }
  const out = level.map(hull); if (keep) kept.set(geometry, out); return out;
}
export function around(meshes) { // [{geometry, close}]: those with close never change shape
  const R = new Float32Array(ROWS * N), all = meshes.map((m) => outlines(m.geometry, m.close, m.close));
  for (let k = 0; k < ROWS; k++) {
    const e = hull(all.flatMap((l) => l[k])), n = e.length; if (n < 6) { R.fill(0.12, k * N, (k + 1) * N); continue; }
    for (let j = 0; j < N; j++) { const c = COS[j], s = SIN[j]; let r = 9; // x = r sin, z = r cos
      for (let i = 0; i < n; i += 2) { const b = (i + 2) % n, nx = e[b + 1] - e[i + 1], nz = e[i] - e[b], m = nx * s + nz * c; if (m > 1e-9) r = Math.min(r, (nx * e[i] + nz * e[i + 1]) / m); } R[k * N + j] = r < 9 ? r : 0.12; }
  }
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
// how far something flat must tip outwards (from the edge at o, facing n) for its back to clear the clothes down to depth
export function lean(wrap, a, o, n, depth) {
  let t = 0; for (let d = 0.02; d <= depth; d += 0.01) for (let q = -0.45; q <= 0.451; q += 0.09) { const p = at(a + q, o[1] - d, wrap.r(a + q, o[1] - d)); t = Math.max(t, Math.atan2((p[0] - o[0]) * n[0] + (p[2] - o[2]) * n[2] + 0.002, d)); }
  return t;
}
