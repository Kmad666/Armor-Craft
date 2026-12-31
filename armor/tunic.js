// A medieval tunic in three parts: torso, sleeves and skirt. garments/tunic.json holds the fitted base, measured
// from the figure; everything the player can change is worked out here. Metres, Y up, in the figure's own space.
import * as T from 'three';
import { WEAVE, woolen } from './wool.js';

const cm = (v) => `${Math.round(v * 100)} cm`, pct = (v) => `${Math.round(v * 100)}%`;
const named = (steps) => (v) => steps.find(([top]) => v <= top)[1];
const WAIST = 1.115, PARTS = ['torso', 'sleeves', 'skirt'];
let D = null;

export const tunic = {
  id: 'tunic', name: 'Tunic', slot: 'tunic', section: 'chest', parts: [['torso', 'Torso'], ['sleeves', 'Sleeves'], ['skirt', 'Skirt']],
  controls: [
    ['Skirt', [
      { key: 'skirt', name: 'Length', min: 0.13, max: 1.085, step: 0.005, show: named([[0.24, 'Hips'], [0.42, 'Thigh'], [0.52, 'Above the knee'], [0.62, 'Knee'], [0.86, 'Calf'], [1.02, 'Ankle'], [9, 'Below the ankle']]) },
      { key: 'full', name: 'Fullness', min: 0, max: 1, step: 0.01, show: pct },
    ]],
    ['Sleeves', [
      { key: 'sleeve', name: 'Length', min: 0, max: 0.88, step: 0.005, show: named([[0.035, 'Sleeveless'], [0.14, 'Shoulder'], [0.29, 'Short'], [0.35, 'Elbow'], [0.52, 'Forearm'], [0.6, 'Wrist'], [0.775, 'Over the hands'], [9, 'Past the hands']]) },
      { key: 'puff', name: 'Puff', min: 0, max: 1, step: 0.01, show: (v) => (v ? pct(v) : 'Thin') },
      { key: 'open', name: 'Cuff', min: 0, max: 1, step: 0.01, show: (v) => (v < 0.04 ? 'Gathered' : v > 0.7 ? 'Wide open' : 'Open ' + pct(v)) },
    ]],
    ['Fit', [
      { key: 'fit', name: 'Looseness', min: 0, max: 1, step: 0.01, show: pct },
      { key: 'scale', name: 'Pattern size', min: 0.03, max: 0.2, step: 0.005, show: cm },
    ]],
  ],
  start: {
    skirt: 0.55, full: 0.45, sleeve: 0.56, puff: 0.45, open: 0, fit: 0.3, scale: 0.08,
    torso: { color: '#46627f', pattern: 'plain', second: '#cbbd9d' }, sleeves: { color: '#b98f38', pattern: 'plain', second: '#5e4634' }, skirt_: { color: '#46627f', pattern: 'plain', second: '#b98f38' },
  },
  grip: null, // set by room.js while a belt is worn: { y, tilt, h, tight }
  dyeKey: (part) => (part === 'skirt' ? 'skirt_' : part), // 'skirt' is its length
  ready: async () => { D ??= unpack(await (await fetch('garments/tunic.json')).json()); },
  create() { const g = new T.Group(); for (const part of PARTS) { const m = new T.Mesh(new T.BufferGeometry(), woolen()); m.name = part; m.castShadow = m.receiveShadow = true; g.add(m); } return g; },
  loaded: () => !!D,
  shape: (p) => JSON.stringify([p.skirt, p.full, p.sleeve, p.puff, p.open, p.fit, p.scale, tunic.grip, ...PARTS.map((k) => p[tunic.dyeKey(k)].pattern === 'halves')]),
  look(p, node) { PARTS.forEach((k, i) => node.children[i].material.dye(p[tunic.dyeKey(k)])); },
  update(p, node) {
    const joins = {}, make = { torso: () => torso(p, joins), skirt: () => skirt(p, joins), sleeves: () => sleeves(p, joins) }; // joins: where the torso ends, for the others to be sewn on
    for (const part of ['torso', 'skirt', 'sleeves']) {
      const m = node.children[PARTS.indexOf(part)], g = make[part](); m.geometry.dispose(); m.visible = !!g; m.geometry = g ?? new T.BufferGeometry();
    }
  },
};

const mm = (a) => Float32Array.from(a, (v) => v / 1e4);
function unpack(j) {
  const t = j.torso; t.pos = mm(t.pos); t.u = mm(t.u); t.v = mm(t.v); for (const k of ['c', 'r']) j.sleeve[k] = mm(j.sleeve[k]); j.skirt.r = mm(j.skirt.r); j.trunk.r = mm(j.trunk.r); j.hands.r = mm(j.hands.r);
  const n = t.pos.length / 3; t.n = n; t.idx = t.tri.map((i) => t.src[i]); t.normal = normals(t.pos, t.idx);
  const rim = (kind) => t.rims.filter((r) => r[0] === kind).flatMap((r) => r[1]), holes = rim('hole'); t.ease = new Float32Array(n); // how far each point may move when the tunic is let out
  for (let i = 0; i < n; i++) {
    let d = 1; const [x, y, z] = [t.pos[i * 3], t.pos[i * 3 + 1], t.pos[i * 3 + 2]]; for (const h of holes) d = Math.min(d, Math.hypot(x - t.pos[h * 3], y - t.pos[h * 3 + 1], z - t.pos[h * 3 + 2]));
    t.ease[i] = step(0, 0.09, d) * (1 - step(1.3, 1.5, y));
  }
  return j;
}
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
function normals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { n[i] += x; n[i + 1] += y; n[i + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
function geometry(pos, uv, uv1, idx, normal) {
  const g = new T.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('uv1', new T.Float32BufferAttribute(uv1, 2));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal ?? normals(pos, idx), 3)); return g;
}
// radius of a baked outline round the body at height y, in direction t (0 is the front)
function outline(o, y, t) {
  const up = o.y[0] > o.y[1], k = Math.min(o.y.length - 1.001, Math.max(0, (up ? o.y[0] - y : y - o.y[0]) / Math.abs(o.y[1] - o.y[0]))), i = k | 0, f = k - i, a = (((t / TAU) % 1) + 1) % 1 * o.n, j = a | 0, g = a - j, q = (j + 1) % o.n, r = o.r, n = o.n;
  return mix(mix(r[i * n + j], r[i * n + q], g), mix(r[(i + 1) * n + j], r[(i + 1) * n + q], g), f);
}
// a belt draws the cloth in towards the body, and lets it go again just above and below
function drawn(y, a, r) {
  const g = tunic.grip; if (!g) return r;
  const off = Math.abs(y - g.y - g.tilt * Math.sin(a)) - g.h / 2, w = 1 - step(0.002, 0.06, off), lim = outline(D.skirt, y, a) + 0.0045;
  return r > lim ? mix(r, lim + (r - lim) * (1 - 0.85 * g.tight), w) : r;
}
const LIP = [[0.0012, 0.0022], [-0.0018, 0.0036], [-0.0052, 0.0022], [-0.0062, -0.02]]; // a thick turned edge: [out, along]

function torso(p, joins) {
  const t = D.torso, n = t.n, base = new Float32Array(n * 3), let_out = p.fit * 0.042;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [t.pos[i * 3], t.pos[i * 3 + 1], t.pos[i * 3 + 2]], a = Math.atan2(x, z - 0.028), low = 1 - step(WAIST, 1.27, y), e = t.ease[i];
    const gather = Math.cos(a * 34 + 2.2 * Math.sin(a * 5 + 1)) * 0.0032 * low + Math.cos(a * 11 + y * 14 + Math.sin(a * 3)) * 0.004 * step(WAIST, 1.2, y);
    const out = e * (let_out * mix(1, 0.42, low * low) + gather * (0.35 + p.fit * 1.5)), drop = e * let_out * 0.35 * step(WAIST, 1.17, y) * low; // it blouses a little over the waist
    for (let k = 0; k < 3; k++) base[i * 3 + k] = t.pos[i * 3 + k] + t.normal[i * 3 + k] * Math.max(out, -0.001);
    base[i * 3 + 1] -= drop;
    if (y < 1.18) { const rho = Math.hypot(base[i * 3], base[i * 3 + 2] - 0.028), m = Math.max(1, mix(1, (outline(D.skirt, y, a) + 0.0045) / rho, 1 - step(1.125, 1.18, y))); base[i * 3] *= m; base[i * 3 + 2] = 0.028 + (base[i * 3 + 2] - 0.028) * m; } // clear of the waistband beneath
    if (tunic.grip && y < 1.32) { const px = base[i * 3], pz = base[i * 3 + 2] - 0.028, rho = Math.hypot(px, pz), m = drawn(base[i * 3 + 1], a, rho) / rho; base[i * 3] = px * m; base[i * 3 + 2] = 0.028 + pz * m; }
  }
  const N = normals(base, t.idx), pos = [], nor = [], uv = [], uv1 = [], idx = [...t.tri], s = p.scale, halves = p.torso.pattern === 'halves';
  const put = (x, y, z, nx, ny, nz, u, v) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(u / WEAVE, v / WEAVE); if (halves) uv1.push(0.5 + x, 0); else uv1.push(u / s + 0.5, v / s); return pos.length / 3 - 1; };
  const first = {}; t.src.forEach((i, k) => { first[i] ??= k; put(base[i * 3], base[i * 3 + 1], base[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], t.u[k], t.v[k]); });
  for (const [kind, ring] of t.rims) {
    const sx = Math.sign(t.pos[ring[0] * 3]), d = kind === 'waist' ? [0, -1, 0] : kind === 'neck' ? [0, 1, 0] : [t.hole[0] * sx, t.hole[1], t.hole[2]]; let prev = null;
    let side = 0; const edge = ring.map((i, k) => { // the way out of the cloth: up the neck it follows the slope of the shoulder
      if (kind !== 'neck') return d;
      const R = ring.length, a = ring[(k + R - 3) % R] * 3, b = ring[(k + 3) % R] * 3, t = [0, 1, 2].map((q) => base[b + q] - base[a + q]), n = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], c = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]], l = Math.hypot(...c) || 1; side += c[0] * -base[i * 3] + c[2] * (0.02 - base[i * 3 + 2]);
      return c.map((v) => v / l);
    }).map((e) => (kind === 'neck' && side < 0 ? e.map((v) => -v) : e));
    const rows = [[0, 0], ...LIP].map(([out, along], r) => ring.map((i, k) => {
      const d = edge[k];
      if (kind === 'hole') along = Math.min(along, 0.0008); // flat where the sleeve is sewn in
      if (kind === 'neck') along = Math.max(along, -0.007); // a shallow fold: the shoulder curves away beneath it
      const m = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], dot = m[0] * d[0] + m[1] * d[1] + m[2] * d[2], q = m.map((v, k) => v - d[k] * dot), l = Math.hypot(...q) || 1; q.forEach((v, k) => (q[k] = v / l));
      const w = [1, 0.7, -0.2, -0.9, -1][r], c = [0, 0.7, 1, 0.45, 0][r], e = q.map((v, k) => v * w + d[k] * c), el = Math.hypot(...e);
      return put(...[0, 1, 2].map((k) => base[i * 3 + k] + q[k] * out + d[k] * along), ...(r ? e.map((v) => v / el) : m), t.u[first[i]], t.v[first[i]] + (kind === 'waist' ? -r : r) * 0.003);
    }));
    for (const row of rows) { if (prev) for (let a = 0; a < row.length; a++) { const b = (a + 1) % row.length; idx.push(prev[b], prev[a], row[a], prev[b], row[a], row[b]); } prev = row; }
    const S = D.sleeve, off = (i, f) => [0, 1, 2].reduce((v, k) => v + (base[i * 3 + k] - S.c[k]) * f[k], 0);
    if (kind === 'waist' || (kind === 'hole' && sx > 0)) {
      const at = ring.map((i) => (kind === 'waist' ? [base[i * 3], base[i * 3 + 2] - 0.028] : [off(i, S.b), off(i, S.a)])).map(([u, v]) => [Math.atan2(u, v), Math.hypot(u, v)]).sort((a, b) => a[0] - b[0]);
      joins[kind] = (a) => { a = Math.atan2(Math.sin(a), Math.cos(a)); let k = at.findIndex((q) => q[0] >= a); if (k < 0) k = 0; const q1 = at[k], q0 = at[(k + at.length - 1) % at.length], gap = (((q1[0] - q0[0]) % TAU) + TAU) % TAU || 1, f = ((((a - q0[0]) % TAU) + TAU) % TAU) / gap; return mix(q0[1], q1[1], Math.min(1, f)); }; }
  }
  return geometry(pos, uv, uv1, idx, nor);
}

// how far the skirt stands from the middle, without its folds
function spread(p, y, a) { const d = Math.max(0, WAIST - y); return outline(D.skirt, y, a) + p.full * (0.012 * step(0, 0.12, d) + d * 0.24) + d * 0.02; }
const FOLDS = 17, foldy = (a) => FOLDS * a + 1.5 * Math.sin(2 * a + 0.6) + 0.9 * Math.sin(5 * a + 2);
function skirt(p, joins) {
  const A = 324, hem = WAIST - p.skirt, K = Math.max(10, Math.round(p.skirt / 0.016)), top = WAIST + 0.006, pos = [], uv = [], uv1 = [], idx = [], s = p.scale, halves = p.skirt_.pattern === 'halves';
  const reps = Math.max(1, Math.round((TAU * (0.2 + p.full * 0.09)) / s)), tiles = Math.round((TAU * 0.27) / WEAVE), W = A + 1;
  const at = Array.from({ length: W }, (_, i) => { const a = (i / A) * TAU, f = foldy(a), k = Math.round(f / TAU) % FOLDS; return { a, c: Math.cos(f), late: 0.12 + 0.3 * Math.abs(Math.sin(k * 2.4)), big: 0.7 + 0.45 * Math.abs(Math.sin(k * 1.7 + 1)), seam: joins.waist(a) - 0.0045, sin: Math.sin(a), cos: Math.cos(a) }; });
  const point = (i, y, out) => {
    const { a, c, late, big, seam, sin, cos } = at[i], d = Math.max(0, WAIST - y), deep = p.full * (0.005 + 0.056 * step(late * 0.4, late + 0.75, d)) + 0.0035 * step(0, 0.3, d);
    const fold = (0.5 + 0.5 * c) ** 1.35 * deep * big * 1.6 * step(0, 0.05, d), pinch = Math.cos(a * 46 + 2 * Math.sin(a * 7)) * 0.0024 * p.full * step(0, 0.02, d) * (1 - step(0.04, 0.2, d));
    const free = Math.max(mix(seam, spread(p, y, a) + fold + pinch + 0.001, step(0, 0.05, d)), outline(D.skirt, y, a)), hand = y > 0.72 && y < 1.12 ? outline(D.hands, y, a) - (p.sleeve > 0.56 ? 0.022 : 0.012) : 9; // it gives way where a hand rests against it
    const r = drawn(y, a, free > hand ? Math.max(hand, outline(D.skirt, y, a) + 0.004) : free) + out; return [sin * r, y, 0.028 + cos * r];
  };
  const row = (y, out, v) => { for (let i = 0; i < W; i++) { const q = point(i, y, out); pos.push(q[0], q[1], q[2]); uv.push((i / A) * tiles, v / WEAVE); if (halves) uv1.push(0.5 + q[0], 0); else uv1.push((i / A) * reps + 0.5, v / s); } };
  for (let k = 0; k <= K; k++) { const y = mix(top, hem, k / K); row(y, 0, y); }
  for (const [out, along] of LIP) row(hem - along, out, hem - along);
  const rows = K + 1 + LIP.length; for (let k = 0; k < rows - 1; k++) for (let i = 0; i < A; i++) { const q = k * W + i, w = q + W; idx.push(q, w, q + 1, q + 1, w, w + 1); }
  return sewn(geometry(pos, uv, uv1, idx), rows, W);
}
function sewn(g, rows, W, first = 0) { // the two sides of the seam are one cloth: share their shading
  const n = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3();
  for (let k = 0; k < rows; k++) { const a = first + k * W, b = a + W - 1; v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g;
}

function sleeves(p, joins) {
  const L = p.sleeve; if (L < 0.03) return null;
  const b = D.sleeve, J = b.n, K = Math.max(8, Math.round(L / 0.0085)), W = J + 1, s = p.scale, cuff = L > 0.16 ? 0.034 : 0.012, pos = [], uv = [], uv1 = [], idx = [];
  const reps = Math.max(1, Math.round((0.4 + p.puff * 0.25) / s)), tiles = Math.round((0.42 + p.puff * 0.1) / WEAVE), halves = p.sleeves.pattern === 'halves', loose = p.fit * 0.042;
  const seam = Array.from({ length: J + 1 }, (_, j) => joins.hole((j / J) * TAU) - 0.004), COS = seam.map((_, j) => Math.cos((j / J) * TAU)), SIN = seam.map((_, j) => Math.sin((j / J) * TAU));
  const at = (arr, n, i, f, k) => mix(arr[i * n + k], arr[(i + 1) * n + k], f);
  const ring = (dist, inset, along, v) => {
    let i = 0; while (i < b.s.length - 2 && b.s[i + 1] < dist) i++; const f = (dist - b.s[i]) / (b.s[i + 1] - b.s[i]), c = [0, 1, 2].map((k) => at(b.c, 3, i, f, k)), a = [0, 1, 2].map((k) => at(b.a, 3, i, f, k)), e = [0, 1, 2].map((k) => at(b.b, 3, i, f, k));
    const tan = [a[1] * e[2] - a[2] * e[1], a[2] * e[0] - a[0] * e[2], a[0] * e[1] - a[1] * e[0]], sg = tan[1] < 0 ? 1 : -1, t = dist / L, left = L - dist;
    const start = step(0.004, 0.085, dist), shut = step(cuff, cuff + 0.1, left), end = mix(shut, 1, step(0, 0.35, p.open)), upper = mix(mix(1, 0.6, step(0.27, 0.42, dist)), 1, p.open);
    const puff = p.puff * 0.088 * start * end * upper, bell = p.open * 0.085 * step(0.25, 1, t) * Math.min(1, L / 0.3), band = shut < 1 && p.open < 0.35 ? (1 - step(cuff - 0.002, cuff + 0.006, left)) * p.puff * 0.0035 : 0;
    const pinch = p.puff * 0.0055 * (step(0.004, 0.03, dist) * Math.exp(-dist / 0.07) + (p.open < 0.35 ? step(cuff, cuff + 0.02, left) * Math.exp(-(left - cuff) / 0.06) : 0)); // gathered into the seams
    const slack = 0.0034 * start * (0.35 + Math.exp(-(((dist - 0.31) / 0.07) ** 2)) + step(0.42, 0.56, dist) * 0.8) * step(0, 0.05, left);                         // creases at the elbow and wrist
    for (let j = 0; j < W; j++) {
      const th = (j / J) * TAU, ct = COS[j], st = SIN[j], q = j % J, r0 = at(b.r, J, i, f, q), dy = a[1] * ct + e[1] * st, pit = mix(step(-1, 0.4, ct), 1, step(0.06, 0.2, dist));
      const sewnTo = mix(seam[j], r0, step(0.2, -0.6, ct) * step(-0.001, 0.012, dist));
      const soft = 1 + 0.16 * Math.sin(3 * th + dist * 13) + 0.1 * Math.sin(5 * th - dist * 21 + 2);
      let r = mix(sewnTo, r0, step(0, 0.045, dist)) + (puff * soft * (1 - 0.22 * dy) + bell * (1 - 0.55 * dy) * (1 + 0.12 * Math.cos(6 * th + 1))) * pit + band + inset;
      r += pinch * Math.cos(22 * th + 1.6 * Math.sin(3 * th)) * pit + slack * Math.sin(dist * 112 + 2.4 * Math.sin(th + 0.5) + 1.3 * Math.sin(2 * th + dist * 20)) * (0.6 + 0.4 * Math.sin(th * 2 + dist * 31));
      let x = c[0] + (a[0] * ct + e[0] * st) * r + tan[0] * sg * along, y = c[1] + dy * r + tan[1] * sg * along, z = c[2] + (a[2] * ct + e[2] * st) * r + tan[2] * sg * along;
      if (y < 1.4) { // keep out of the torso and skirt
        const an = Math.atan2(x, z - 0.028), rho = Math.hypot(x, z - 0.028); let lim = y > WAIST - 0.03 ? outline(D.trunk, y, an) + loose * mix(0.42, 1, step(WAIST, 1.25, y)) * (1 - step(1.3, 1.4, y)) + 0.004 : 0;
        if (y < WAIST + 0.03 && y > WAIST - p.skirt - 0.02) lim = Math.max(lim, Math.min(spread(p, y, an) + p.full * 0.045 * step(0.1, 0.8, WAIST - y), outline(D.hands, y, an) - 0.022) + 0.006);
        if (rho < lim && r0 > 0) { const m = lim / (rho || 1); x *= m; z = 0.028 + (z - 0.028) * m; }
      }
      pos.push(x, y, z); uv.push((j / J) * tiles, v / WEAVE); uv1.push(halves ? 0.25 : (j / J) * reps, halves ? 0 : v / s);
    }
  };
  ring(0, -0.002, -0.014, 0.014);
  for (let k = 0; k <= K; k++) ring((k / K) * L, 0, 0, -(k / K) * L);
  for (const [out, along] of LIP) ring(along < 0 ? L + along : L, out, Math.max(0, along), -L - along);
  const rows = K + 2 + LIP.length, n = rows * W; for (let k = 0; k < rows - 1; k++) for (let j = 0; j < J; j++) { const q = k * W + j, w = q + W; idx.push(q, q + 1, w, q + 1, w + 1, w); }
  // which way the cloth faces depends on the baked frames; turn it outwards, then mirror it for the other arm
  const A = b.a, B = b.b, nx = A[1] * B[2] - A[2] * B[1], ny = A[2] * B[0] - A[0] * B[2], hand = nx * 1 + ny * -0.3 > 0 ? 1 : -1; if (hand < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const m = idx.length; for (let i = 0; i < m; i += 3) idx.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n);
  for (let i = 0; i < n; i++) { pos.push(-pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); uv.push(uv[i * 2], uv[i * 2 + 1]); uv1.push(halves ? 0.75 : uv1[i * 2], uv1[i * 2 + 1]); }
  return sewn(sewn(geometry(pos, uv, uv1, idx), rows, W), rows, W, n);
}
