// The cuirass: a breastplate and a backplate, held together with leather straps. Both are cut from one measure of whatever
// is worn beneath, pulled taut, so they clear it all round. The shape he cannot see is steel's own: a plate spans hollows.
import * as T from 'three';
import { Solid, TAU, add, cross, dome, frames, mix, range, smooth, step, strap, tube, unit } from './shapes.js';
import { SURFACE, TILE, finish } from './metals.js';
import { LEATHERS, leather } from './leather.js';
const MID = 0.028, LOW = 1.04, HIGH = 1.62, GAP = 0.01, ROWS = Math.round((HIGH - LOW) / GAP) + 1, N = 120; // the grid the measure is kept on
const WAIST = 1.112, CLEAR = 0.004, STEEL = 0.0018, SIDE = 1.62; // SIDE: how far round each plate reaches, a little past halfway
const pct = (v) => `${Math.round(v * 100)}%`, cm = (v) => `${(v * 100).toFixed(1)} cm`;
export const NIP = { y: WAIST, tilt: 0, h: 0.05, tight: 1 }; // what is worn beneath is drawn in at the waist, as if by a belt

function hull(q) { // the taut outline round points [x, z]
  q.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = (list) => { const o = []; for (const p of list) { while (o.length > 1) { const [a, b] = [o[o.length - 2], o[o.length - 1]]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; o.pop(); } o.push(p); } o.pop(); return o; };
  return [...half(q), ...half([...q].reverse())];
}
// under: [{ geometry, arms }]; arms: it has arms, which are left out. Gives r(angle, y), the least a plate may stand from the middle, and top(x, z), the height of the shoulder.
export function measure(under) {
  const level = Array.from({ length: ROWS }, () => []), crown = new Map(), cell = 0.012, put = (x, z, y) => { const k = Math.round(x / cell) * 1000 + Math.round(z / cell); if (!(crown.get(k) > y)) crown.set(k, y); };
  for (const { geometry: g, arms } of under) {
    const p = g.attributes.position; if (!p) continue;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < LOW - 0.02 || y > HIGH + 0.05 || Math.abs(x) > (y > 1.34 ? 0.188 : arms ? (y > 1.02 ? 0.183 : 0.225) : 9)) continue; if (y > 1.4 && y < 1.645 && Math.abs(x) < 0.17 && Math.abs(x) > 0.07) put(Math.abs(x), z, y); const k = (y - LOW) / GAP; for (let r = Math.max(0, Math.ceil(k - 1.3)); r <= Math.min(ROWS - 1, k + 1.3); r++) level[r].push([x, z - MID]); }
  }
  let R = level.map((q) => { const e = q.length > 2 ? hull(q) : [], out = new Float32Array(N).fill(0.12); if (e.length < 3) return out; for (let j = 0; j < N; j++) { const s = Math.sin((j / N) * TAU), c = Math.cos((j / N) * TAU); let r = 9; for (let i = 0; i < e.length; i++) { const a = e[i], b = e[(i + 1) % e.length], nx = b[1] - a[1], nz = a[0] - b[0], m = nx * s + nz * c; if (m > 1e-9) r = Math.min(r, (nx * a[0] + nz * a[1]) / m); } if (r < 9) out[j] = r; } return out; });
  // both halves alike, and no hollow between waist and chest
  R = R.map((r) => r.map((v, j) => Math.max(v, r[(N - j) % N]))); const from = Math.round((WAIST - LOW) / GAP), to = Math.round((1.43 - LOW) / GAP);
  for (let j = 0; j < N; j++) { const line = []; for (let k = from; k <= to; k++) { const p = [k, R[k][j]]; while (line.length > 1) { const [a, b] = [line[line.length - 2], line[line.length - 1]]; if ((b[1] - a[1]) * (p[0] - a[0]) > (p[1] - a[1]) * (b[0] - a[0])) break; line.pop(); } line.push(p); } for (let i = 1; i < line.length; i++) for (let k = line[i - 1][0]; k <= line[i][0]; k++) R[k][j] = Math.max(R[k][j], mix(line[i - 1][1], line[i][1], (k - line[i - 1][0]) / (line[i][0] - line[i - 1][0]))); }
  for (let pass = 0; pass < 3; pass++) { const S = R.map((r, k) => r.map((v, j) => { let s = 0, w = 0; for (let d = -2; d <= 2; d++) for (let e = -3; e <= 3; e++) { const q = Math.exp(-(d * d) / 2 - (e * e) / 4), u = R[Math.min(ROWS - 1, Math.max(0, k + d))][(j + e + N) % N]; s += q * u; w += q; } return s / w; })); R = pass < 2 ? S.map((r, k) => r.map((v, j) => Math.max(v, R[k][j]))) : S.map((r, k) => r.map((v, j) => Math.max(v, R[k][j] - 0.0012))); }
  return {
    r(a, y) { const k = Math.min(ROWS - 1.001, Math.max(0, (y - LOW) / GAP)), i = k | 0, f = k - i, u = ((((a / TAU) % 1) + 1) % 1) * N, j = u | 0, g = u - j, q = (j + 1) % N; return mix(mix(R[i][j], R[i][q], g), mix(R[i + 1][j], R[i + 1][q], g), f); },
    top(x, z) { let y = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) y = Math.max(y, crown.get((Math.round(Math.abs(x) / cell) + i) * 1000 + Math.round(z / cell) + j) ?? 0); return y; },
  };
}
const at = (a, y, r) => [Math.sin(a) * r, y, MID + Math.cos(a) * r];
const ramp = (v, d) => step(0, d, v);
// one plate: f(s, t) gives points with s -1..1 across and t 0..1 upwards. Outside, inside and nothing between: the rims hide the edges.
function sheet(S, f, back, fine = false, U = fine ? 168 : 108, V = 44) {
  const P = range(V, (t) => range(U, (s) => f(s * 2 - 1, t))), out = [0, 0, back ? -1 : 1], nor = P.map((r, k) => r.map((_, j) => { const n = unit(cross(add(P[k][Math.min(U, j + 1)], P[k][Math.max(0, j - 1)], -1), add(P[Math.min(V, k + 1)][j], P[Math.max(0, k - 1)][j], -1))); return n; }));
  const uv = (k, j) => { const q = P[k][j]; return [(Math.atan2(q[0], back ? MID - q[2] : q[2] - MID) * 0.17) / TILE + (back ? 0.37 : 0.11), P[k][j][1] / TILE]; }, shade = (k, j) => mix(0.72, 1, ramp(Math.min(k / V, 1 - k / V, (j / U) * 1.4, (1 - j / U) * 1.4), 0.035));
  S.grid(P, { closed: false, out, uv, shade }); S.grid(P.map((r, k) => r.map((q, j) => add(q, nor[k][j], -STEEL - 0.0008))), { closed: false, out: out.map((v) => -v), uv, shade: () => 0.4 }); return P;
}
const edges = (P) => { const V = P.length - 1, U = P[0].length - 1; return { top: P[V], bottom: P[0], left: P.map((r) => r[0]), right: P.map((r) => r[U]), all: [...P[0], ...P.slice(1).map((r) => r[U]), ...[...P[V]].reverse().slice(1), ...P.map((r) => r[0]).reverse().slice(1)] }; };
function rim(S, line, r, loop = true) { let last = null; const l = line.filter((p, i) => { if (last && i < line.length - 1 && Math.hypot(...add(p, last, -1)) < 0.0032) return false; last = p; return true; }); if (loop) l[l.length - 1] = [...l[0]]; tube(S, l, r, { sides: 7, loop, scale: TILE, x: [0, 0, 1] }); }

// the outline both plates share: how far round they reach at each height, leaving room for the arms
function reach(p, r) {
  const list = range(64, (t) => { const y = mix(1.06, 1.6, t), lim = mix(0.215, mix(0.179, 0.132, p.arm), step(p.pit, p.pit + 0.12, y)) - mix(0.03, 0.008, p.arm) * step(1.46, 1.55, y); if (y < p.pit) return SIDE; let a = 0.3; while (a < SIDE && Math.sin(a) * r(a, y) < lim) a += 0.02; if (a >= SIDE) return SIDE; let b = a - 0.02; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (Math.sin(m) * r(m, y) < lim) b = m; else a = m; } return a; });
  for (let k = 0; k < 22; k++) for (let i = 1, last = list[0]; i < 64; i++) { const v = (last + list[i] * 2 + list[i + 1]) / 4; last = list[i]; list[i] = Math.min(SIDE, v); }
  return (y) => { const k = Math.min(63.999, Math.max(0, ((y - 1.06) / 0.54) * 64)), i = k | 0; return mix(list[i], list[i + 1], k - i); };
}
const across = (s, end) => Math.sign(s) * (Math.abs(s) * SIDE - (SIDE - end) * Math.abs(s) ** Math.min(2.2, (0.85 * SIDE) / Math.max(0.01, SIDE - end))); // columns stay upright; only the outer ones follow the arm openings in
const waisted = (y, flare) => flare * (Math.max(0, 1.094 - y) / 0.03) ** 1.5 * 0.014;
const swell = (y) => { const t = Math.min(1, Math.max(0, (y - WAIST) / 0.42)); return (t ** 0.75 * (1 - t) ** 1.15) / 0.386; };
const CUT = [
  { key: 'arm', name: 'Arm openings', min: 0, max: 1, step: 0.01, show: (v) => (v < 0.34 ? 'Narrow' : v < 0.67 ? 'Medium' : 'Wide') },
  { key: 'rim', name: 'Rolled edge', min: 0.0018, max: 0.006, step: 0.0002, show: (v) => `${(v * 2000).toFixed(1)} mm` },
  { key: 'flare', name: 'Waist flare', min: 0, max: 1, step: 0.01, show: pct },
];
const FINISH = ['Finish', [...SURFACE[1], { key: 'trim', name: 'Edges', type: 'pick', from: [['same', 'Same metal'], ['other', 'Other metal']] }]];
const looks = { metal: (p) => finish(p.metal, p.finish), trim: (p) => finish(p.trim === 'other' ? (p.metal === 'iron' ? 'bronze' : 'iron') : p.metal, p.finish) };
function parts() { const g = new T.Group(); for (const n of ['metal', 'trim', 'leather']) { const m = new T.Mesh(new T.BufferGeometry(), n === 'leather' ? leather(true) : new T.MeshStandardMaterial()); m.name = n; m.castShadow = m.receiveShadow = true; g.add(m); } return g; }
function dress(p, node) { node.children[0].material = looks.metal(p); node.children[1].material = looks.trim(p); if (p.color) node.children[2].material.color.set(p.color).multiplyScalar(1.5); }
function fill(node, solids) { node.children.forEach((m, i) => { m.geometry.dispose(); m.geometry = solids[i].geometry(); m.visible = solids[i].idx.length > 0; }); }
const flat = (p, off) => JSON.stringify({ ...p, metal: 0, trim: 0, finish: 0, color: 0, off });

export const breastplate = {
  id: 'breastplate', name: 'Breastplate', slot: 'breast', section: 'chest', group: 'plate', plate: true,
  controls: [
    FINISH,
    ['Shape', [
      { key: 'bulge', name: 'Bulge', min: 0, max: 1, step: 0.01, show: pct }, { key: 'belly', name: 'Fullest at', min: 0, max: 1, step: 0.01, show: (v) => (v < 0.34 ? 'Belly' : v < 0.67 ? 'Ribs' : 'Chest') },
      { key: 'ridge', name: 'Middle ridge', min: 0, max: 1, step: 0.01, show: (v) => (v ? pct(v) : 'None') }, { key: 'flutes', name: 'Fluting', min: 0, max: 1, step: 0.01, show: (v) => (v ? pct(v) : 'None') },
      { key: 'fan', name: 'Number of flutes', min: 3, max: 9, step: 1, show: (v) => `${v} a side` },
    ]],
    ['Lower plate', [{ key: 'lower', name: 'Height', min: 0, max: 0.34, step: 0.005, show: (v) => (v < 0.06 ? 'None' : cm(v)) }, { key: 'tip', name: 'Point', min: 0, max: 1, step: 0.01, show: (v) => (v ? pct(v) : 'Straight') }]],
    ['Cut', [{ key: 'neck', name: 'Neck opening', min: 1.44, max: 1.535, step: 0.001, flip: true, show: (v) => (v > 1.51 ? 'High' : v > 1.475 ? 'Medium' : 'Low') }, ...CUT]],
    ['Straps', [{ key: 'color', name: 'Leather', type: 'dye', from: LEATHERS }]],
  ],
  start: { metal: 'iron', finish: 'polished', trim: 'same', bulge: 0.7, belly: 0.4, ridge: 0.5, flutes: 0, fan: 5, lower: 0.2, tip: 0.6, neck: 1.505, arm: 0.25, rim: 0.0032, flare: 0.6, pit: 1.3, color: '#573520' },
  backed: false, // set by room.js: a backplate is worn too
  create: parts, look: dress, shape: (p) => flat(p, breastplate.backed),
  update(p, node, under) {
    const M = new Solid(), E = new Solid(), L = new Solid(), W = under, base = (a, y) => W.r(a, y) + CLEAR + STEEL + 0.0035 * step(1.0, 1.35, Math.abs(a)), round = reach(p, base), neck = p.neck, high = 1.55;
    const full = (a, y) => { const c = Math.max(0, Math.cos(a)), u = Math.min(1, Math.max(0, (y - WAIST) / 0.43)), k = swell(WAIST + 0.42 * u ** mix(0.72, 1.7, p.belly)); return p.bulge * 0.065 * k * c ** 0.62 + p.ridge * 0.022 * (0.25 + 0.75 * k) * Math.max(0, 1 - Math.abs(a) / 0.62) ** 1.7; };
    const flute = (s, u) => { if (!p.flutes) return 0; const w = Math.sin(Math.PI * (Math.abs(s) * p.fan * mix(1.35, 1, u) + 0.5)); return p.flutes * 0.0045 * (1 - 2 * Math.sqrt(Math.abs(w))) * ramp(u, 0.12) * ramp(1 - u, 0.16) * ramp(1 - Math.abs(s), 0.14) * ramp(Math.abs(s), 0.05); };
    const lip = (s) => { const q = Math.abs(s); return mix(neck, high, step(0.16, 0.66, q)) - 0.03 * step(0.8, 1.04, q); }, bottom = 1.066;
    const skin = (s, y, u, lift = 0) => { const a = across(s, round(y)); return at(a, y, base(a, y) + full(a, y) + waisted(y, p.flare) + Math.max(-0.002, flute(s, u)) + lift); }, f = (s, t) => { const y = mix(bottom, lip(s), t); return skin(s, y, t); };
    const P = sheet(M, f, false, p.flutes > 0), e = edges(P); rim(E, e.all, p.rim); 
    if (p.lower >= 0.06) { // a second plate over the belly, rising to a point
      const top = (s) => { const q = Math.abs(s); return WAIST + p.lower * mix(0.8, mix(0.5, 1, Math.max(0, 1 - q / 0.85) ** 1.9) + 0.1 * Math.cos(q * 9.4) * (1 - q) * step(0, 0.2, q), p.tip); };
      const g = (s, t) => { const y = mix(bottom, top(s), t); return skin(s, y, (y - bottom) / (lip(s) - bottom), 0.0036); }, Q = sheet(M, g, false, p.flutes > 0), k = edges(Q); rim(E, k.top, p.rim * 0.62, false); rim(E, k.bottom, p.rim * 0.9, false);
      rivet(E, g(0, 1 - 0.018 / (top(0) - bottom)), g(0, 0.99 - 0.018 / (top(0) - bottom)), g(0.02, 1 - 0.018 / (top(0) - bottom)), 0.0062); for (const s of [-0.93, 0.93]) for (const t of [0.25, 0.8]) rivet(E, g(s, t), g(s, t - 0.02), g(s + 0.01, t), 0.004);
    }
    // straps: over the shoulders, and round the sides or right round his back
    const X = 0.122, y0 = (() => { let s = 0.6, best = 9; for (let q = 0.3; q < 1; q += 0.01) { const d = Math.abs(f(q, 0.97)[0] - X); if (d < best) { best = d; s = q; } } return s; })();
    for (const side of [-1, 1]) {
      const s = y0 * side, on = (t, up) => add(f(s, t), [0, up * 0.4, up]), x = side * X, path = [on(0.87, 0.0014), on(0.93, 0.002), on(0.985, 0.0056)], z0 = path[2][2];
      const yb = breastplate.backed ? 1.515 : 1.5, ab = (y) => { let a = Math.PI; while (Math.sin(a) * W.r(a, y) < X * (breastplate.backed ? 1 : mix(0.35, 1, step(1.16, 1.5, y))) && a > 2) a -= 0.01; return a; }, rear = (y) => { const a = ab(y), q = at(a, y, W.r(a, y) + (breastplate.backed ? CLEAR + STEEL + 0.002 : 0.0035)); return [q[0] * side, y, q[2]]; }, zb = rear(1.56)[2];
      for (let i = 1; i < 9; i++) { const z = mix(z0, zb, i / 9), y = W.top(x, z); if (y > path[path.length - 1][1] - 0.03) path.push([x, Math.max(y + 0.004, i < 3 ? path[2][1] + 0.008 * i : 0), z]); }
      if (breastplate.backed) path.push(add(rear(1.548), [0, 0.001, -0.004]), rear(1.53), rear(yb)); else for (let y = 1.55; y >= 1.164; y -= 0.035) path.push(rear(y));
      const F = frames(smooth(path, 5), [-1, 0, 0]);
      for (const f of F) { const w = step(1.585, 1.55, f.o[1]); if (!w) continue; const a = Math.atan2(f.o[0], f.o[2] - MID), q = f.o[2] > 0 ? base : (b, y) => W.r(b, y), v = add(at(a + 0.06, f.o[1], q(a + 0.06, f.o[1])), at(a - 0.06, f.o[1], q(a - 0.06, f.o[1])), -1), t = unit(f.t), d = v[0] * t[0] + v[1] * t[1] + v[2] * t[2]; let x = unit(add(v, t, -d)); if (x[0] > 0) x = x.map((c) => -c); f.x = unit(add(f.x.map((c) => c * (1 - w)), x, w)); f.z = unit(cross(f.t, f.x)); } // lying flat on the plates at both ends
      strap(L, F, 0.0115, 0.0026); buckle(E, F, 0.036, 0.0165, 0.0135); stud(E, F[1], 0.0044); if (breastplate.backed) stud(E, F[F.length - 3], 0.0044);
    }
    for (const y of breastplate.backed ? [1.155, 1.25] : [1.165]) {
      const own = (a) => { const q = Math.abs(a) < round(y) ? base(a, y) + full(a, y) + (p.lower >= 0.06 ? 0.0037 : 0) : W.r(a, y) + (breastplate.backed ? CLEAR + STEEL + 0.0006 : 0.001); return q + 0.0014; };
      for (const side of breastplate.backed ? [-1, 1] : [0]) { const [a0, a1] = side ? (side > 0 ? [1.27, 1.98] : [-1.98, -1.27]) : [1.27, TAU - 1.27], n = side ? 26 : 90, r = range(n, (t) => own(((mix(a0, a1, t) + Math.PI) % TAU + TAU) % TAU - Math.PI)), R = r.map((v, i) => { let m = 0, w = 0; for (let d = -3; d <= 3; d++) { const q = r[Math.min(n, Math.max(0, i + d))]; m += q; w++; } return Math.max(v, m / w); });
        const F = frames(R.map((v, i) => at(mix(a0, a1, i / n), y, v)), [0, 1, 0]), G = side < 0 ? F.length - 1 : 0; strap(L, F, 0.0105, 0.0024); stud(E, F[side < 0 ? F.length - 2 : 1], 0.0042); if (side) stud(E, F[side < 0 ? 1 : F.length - 2], 0.0042); buckle(E, F, side < 0 ? 0.088 : 0.036, 0.0145, 0.0125, G); }
    }
    fill(node, [M, E, L]);
  },
};
export const backplate = {
  id: 'backplate', name: 'Backplate', slot: 'back', section: 'chest', group: 'plate', plate: true, needs: 'breastplate',
  controls: [FINISH, ['Shape', [{ key: 'bulge', name: 'Shoulder blades', min: 0, max: 1, step: 0.01, show: pct }, { key: 'ridge', name: 'Middle ridge', min: 0, max: 1, step: 0.01, show: (v) => (v ? pct(v) : 'None') }, { key: 'flutes', name: 'Fluting', min: 0, max: 1, step: 0.01, show: (v) => (v ? pct(v) : 'None') }, { key: 'fan', name: 'Number of flutes', min: 3, max: 9, step: 1, show: (v) => `${v} a side` }]],
    ['Cut', [{ key: 'neck', name: 'Neck opening', min: 1.48, max: 1.57, step: 0.001, flip: true, show: (v) => (v > 1.545 ? 'High' : v > 1.51 ? 'Medium' : 'Low') }, ...CUT]]],
  start: { metal: 'iron', finish: 'polished', trim: 'same', bulge: 0.4, ridge: 0, flutes: 0, fan: 5, neck: 1.54, arm: 0.25, rim: 0.0032, flare: 0.6, pit: 1.3 },
  create: parts, look: dress, shape: (p) => flat(p),
  update(p, node, under) {
    const M = new Solid(), E = new Solid(), W = under, base = (a, y) => W.r(a, y) + CLEAR + STEEL, round = reach(p, (a, y) => W.r(Math.PI - a, y) + CLEAR);
    const lip = (s) => { const q = Math.abs(s); return mix(p.neck, 1.56, step(0.16, 0.72, q)) - 0.03 * step(0.8, 1.04, q); };
    const f = (s, t) => { const y = mix(1.066, lip(s), t), b = across(s, round(y)), a = Math.PI - b, q = Math.abs(s), blade = Math.exp(-(((q - 0.42) / 0.3) ** 2) - ((y - 1.42) / 0.09) ** 2), w = Math.sin(Math.PI * (q * p.fan * mix(1.35, 1, t) + 0.5)); return at(a, y, base(a, y) + p.bulge * 0.016 * blade + p.ridge * 0.016 * Math.max(0, 1 - q / 0.4) ** 1.7 * swell(y) + waisted(y, p.flare) + Math.max(-0.002, p.flutes * 0.0045 * (1 - 2 * Math.sqrt(Math.abs(w))) * ramp(t, 0.12) * ramp(1 - t, 0.16) * ramp(1 - q, 0.14) * ramp(q, 0.05))); };
    rim(E, edges(sheet(M, f, true, p.flutes > 0)).all, p.rim); fill(node, [M, E, new Solid()]);
  },
};
function rivet(S, o, down, over, r) { const y = unit(add(o, down, -1)); let x = unit(add(over, o, -1)); const z = unit(cross(x, y)); x = cross(y, z); dome(S, (u, v, w) => add(add(add(o, x, u), y, v), z, w - 0.0002), r, r * 0.55, { sides: 14, scale: TILE }); }
function stud(S, f, r) { const o = add(f.o, f.z, 0.0024); dome(S, (u, v, w) => add(add(add(o, f.x, u), f.t, v), f.z, w), r, r * 0.5, { sides: 12, scale: TILE }); }
function buckle(S, F, along, wide, long, turn) { // a square frame round the strap, with its pin
  let i = 0; for (let s = 0; i < F.length - 2 && s < along; i++) s += Math.hypot(...add(F[i + 1].o, F[i].o, -1)); const f = F[i], pt = (u, v, w) => add(add(add(f.o, f.x, u), f.t, v), f.z, w), h = 0.0034;
  const ring = range(40, (t) => { const a = t * TAU, c = Math.cos(a), s = Math.sin(a), q = (v) => Math.sign(v) * Math.abs(v) ** 0.35; return pt(q(c) * wide, q(s) * long, h); }); ring[40] = [...ring[0]]; tube(S, ring, 0.0019, { sides: 8, loop: true, scale: TILE, x: f.z }); tube(S, [pt(0, -long, h), pt(0, 0, h + 0.0016), pt(0, long * 1.05, h + 0.0014)], 0.0014, { sides: 7, scale: TILE, x: f.x });
}
export const PLATES = [breastplate, backplate];
