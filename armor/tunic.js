// Coats in three parts: torso, sleeves and skirt. The wool tunic, and the quilted arming doublet that goes under armor. garments/tunic.json holds the fitted base, measured
// from the figure; everything the player can change is worked out here. Metres, Y up, in the figure's own space.
import * as T from 'three';
import { WEAVE, quilted, woolen } from './wool.js';
import { Solid, TAU, dome, smooth, tube } from './shapes.js';
import { cord } from './leather.js';
import { PATCH, mailed } from './rings.js';
import { softMetal } from './metals.js';

const cm = (v) => `${Math.round(v * 100)} cm`, pct = (v) => `${Math.round(v * 100)}%`;
const named = (steps) => (v) => steps.find(([top]) => v <= top)[1];
const WAIST = 1.115, PARTS = ['torso', 'sleeves', 'skirt'], SPLIT = [['torso', 'Torso'], ['sleeves', 'Sleeves'], ['skirt', 'Skirt']];
let coming = null, slim = 0; // slim: 1 under plates, which press everything closer to him
let D = null, grip = null; // grip: the belt round the coat being cut
let under = 0, beneath = 0; // for mail: how far it must stand off the closest fit to clear the coat below, and how full that coat's skirt is
const SNUG = () => 0.0045 - slim * 0.0025;
const press = (p) => ({ ...p, fit: p.quilt ? p.fit : Math.min(p.fit, 0.25), puff: 0, open: 0, full: Math.min(p.full, 0.2), ties: 0, pressed: true }); // a coat worn under mail is held flat
const thick = (p) => (p.ring ? p.fit * 0.03 : p.quilt ? p.fit * 0.011 : p.fit * 0.042); // how far the cloth is let out from the closest fit

export const tunic = {
  id: 'tunic', name: 'Tunic', slot: 'tunic', section: 'chest', group: 'padding', parts: SPLIT, coat: true, spare: true,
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
  belted: null, // set by room.js while a belt is worn: { y, tilt, h, tight }
  dyeKey: (part) => (part === 'skirt' ? 'skirt_' : part), // 'skirt' is its length
  ready: () => (coming ??= fetch('garments/tunic.json').then((r) => r.json()).then((j) => { D = unpack(j); }).catch((e) => { coming = null; throw e; })), // asked for once, however many coats need it
  create() { const g = new T.Group(); for (const part of PARTS) { const m = new T.Mesh(new T.BufferGeometry(), woolen()); m.name = part; m.castShadow = m.receiveShadow = true; g.add(m); } return g; },
  loaded: () => !!D,
  shape: (p) => JSON.stringify([tunic.pressed, tunic.pit, tunic.plated, p.skirt, p.full, p.sleeve, p.puff, p.open, p.fit, p.scale, tunic.belted, ...PARTS.map((k) => p[tunic.dyeKey(k)].pattern === 'halves')]),
  look(p, node) { PARTS.forEach((k, i) => node.children[i].material.dye(p[tunic.dyeKey(k)])); },
  update(p, node) { grip = tunic.belted; slim = +!!tunic.plated; pit = tunic.pit; under = beneath = 0; cutCloth(tunic.pressed ? press(p) : p, node); },
};
let pit = false; // the armpit is covered by mail sleeves: leave it out of the coat, or slivers of it catch the light
function holed(g) { const p = g.attributes.position.array, inside = (i) => (Math.abs(p[i * 3]) - 0.196) ** 2 + (p[i * 3 + 1] - 1.4) ** 2 + (p[i * 3 + 2] * 0.62) ** 2 < 0.0031, ix = g.index.array, keep = []; for (let t = 0; t < ix.length; t += 3) if (!(inside(ix[t]) && inside(ix[t + 1]) && inside(ix[t + 2]))) keep.push(ix[t], ix[t + 1], ix[t + 2]); g.setIndex(keep); }
function cutCloth(p, node) {
    const joins = {}, make = { torso: () => torso(p, joins), skirt: () => skirt(p, joins), sleeves: () => sleeves(p, joins) }; // joins: where the torso ends, for the others to be sewn on
    for (const part of ['torso', 'skirt', 'sleeves']) {
      const m = node.children[PARTS.indexOf(part)], g = make[part](); if (pit && g && part !== 'skirt') holed(g); m.geometry.dispose(); m.visible = !!g; m.geometry = g ?? new T.BufferGeometry();
    }
}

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
const mix = (a, b, t) => a + (b - a) * t;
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
  const g = grip; if (!g) return r;
  const off = Math.abs(y - g.y - g.tilt * Math.sin(a)) - g.h / 2, w = 1 - step(0.002, 0.06, off), lim = outline(D.skirt, y, a) + SNUG() + under;
  return r > lim ? mix(r, lim + (r - lim) * (1 - 0.85 * g.tight), w) : r;
}
const lips = (p) => (p.ring ? [] : LIP), tile = (p) => (p.ring ? p.ring * PATCH : WEAVE);
const LIP = [[0.0012, 0.0022], [-0.0018, 0.0036], [-0.0052, 0.0022], [-0.0062, -0.02]]; // a thick turned edge: [out, along]

function torso(p, joins) {
  const t = D.torso, n = t.n, base = new Float32Array(n * 3), let_out = thick(p), soft = p.quilt || p.pressed || p.ring ? 0 : 1;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [t.pos[i * 3], t.pos[i * 3 + 1], t.pos[i * 3 + 2]], a = Math.atan2(x, z - 0.028), low = 1 - step(WAIST, 1.27, y), e = t.ease[i];
    const gather = Math.cos(a * 34 + 2.2 * Math.sin(a * 5 + 1)) * 0.0032 * low + Math.cos(a * 11 + y * 14 + Math.sin(a * 3)) * 0.004 * step(WAIST, 1.2, y);
    const out = (p.ring ? 0.0065 + e * (under - 0.0065) : 0) + e * (let_out * mix(1, 0.42, low * low) + gather * soft * (0.35 + p.fit * 1.5)), drop = soft * e * let_out * 0.35 * step(WAIST, 1.17, y) * low; // it blouses a little over the waist
    for (let k = 0; k < 3; k++) base[i * 3 + k] = t.pos[i * 3 + k] + t.normal[i * 3 + k] * (Math.max(out, -0.001) - slim * 0.0045 * step(1.4, 1.26, y));
    base[i * 3 + 1] -= drop;
    if (y < 1.18) { const rho = Math.hypot(base[i * 3], base[i * 3 + 2] - 0.028), m = Math.max(1, mix(1, (outline(D.skirt, y, a) + SNUG() + under) / rho, 1 - step(1.125, 1.18, y))); base[i * 3] *= m; base[i * 3 + 2] = 0.028 + (base[i * 3 + 2] - 0.028) * m; } // clear of the waistband beneath
    if (grip && y < 1.32) { const px = base[i * 3], pz = base[i * 3 + 2] - 0.028, rho = Math.hypot(px, pz), m = drawn(base[i * 3 + 1], a, rho) / rho; base[i * 3] = px * m; base[i * 3 + 2] = 0.028 + pz * m; }
  }
  const N = normals(base, t.idx), pos = [], nor = [], uv = [], uv1 = [], idx = [...t.tri], s = p.scale, halves = p.torso.pattern === 'halves';
  const put = (x, y, z, nx, ny, nz, u, v) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(u / tile(p), v / tile(p)); if (p.ring) uv1.push(0, 9); else if (halves) uv1.push(0.5 + x, 0); else uv1.push(u / s + 0.5, v / s); return pos.length / 3 - 1; };
  const first = {}; t.src.forEach((i, k) => { first[i] ??= k; put(base[i * 3], base[i * 3 + 1], base[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], t.u[k], t.v[k]); });
  for (const [kind, ring] of t.rims) {
    const sx = Math.sign(t.pos[ring[0] * 3]), d = kind === 'waist' ? [0, -1, 0] : kind === 'neck' ? [0, 1, 0] : [t.hole[0] * sx, t.hole[1], t.hole[2]]; let prev = null;
    let side = 0; const edge = ring.map((i, k) => { // the way out of the cloth: up the neck it follows the slope of the shoulder
      if (kind !== 'neck') return d;
      const R = ring.length, a = ring[(k + R - 3) % R] * 3, b = ring[(k + 3) % R] * 3, t = [0, 1, 2].map((q) => base[b + q] - base[a + q]), n = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], c = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]], l = Math.hypot(...c) || 1; side += c[0] * -base[i * 3] + c[2] * (0.02 - base[i * 3 + 2]);
      return c.map((v) => v / l);
    }).map((e) => (kind === 'neck' && side < 0 ? e.map((v) => -v) : e));
    if (kind === 'neck' && p.collar > 0.004) { collar(p, ring.map((i) => [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]]), { pos, nor, uv, uv1, idx }); continue; }
    const rows = [[0, 0], ...(kind === 'neck' ? LIP : p.ring && kind === 'hole' && p.sleeve >= 0.03 ? [[-0.008, 0.013]] : lips(p))].map(([out, along], r) => ring.map((i, k) => {
      const d = edge[k];
      if (kind === 'hole' && !p.ring) along = Math.min(along, 0.0008); // flat where the sleeve is sewn in
      if (kind === 'neck') along = Math.max(along, -0.007); // a shallow fold: the shoulder curves away beneath it
      const m = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; if (p.ring && kind === 'hole' && r) for (let e = -7; e <= 7; e++) { const b = ring[(k + e + ring.length) % ring.length] * 3; for (let c = 0; c < 3; c++) m[c] += N[b + c]; } // round the corner behind the armpit the way in is taken from its neighbors too
      const dot = m[0] * d[0] + m[1] * d[1] + m[2] * d[2], q = m.map((v, k) => v - d[k] * dot), l = Math.hypot(...q) || 1; q.forEach((v, k) => (q[k] = v / l));
      const w = [1, 0.7, -0.2, -0.9, -1][r], c = [0, 0.7, 1, 0.45, 0][r], e = q.map((v, k) => v * w + d[k] * c), el = Math.hypot(...e);
      const made = put(...[0, 1, 2].map((k) => base[i * 3 + k] + q[k] * out + d[k] * along), ...(r ? (p.ring && kind === 'hole' ? m : e.map((v) => v / el)) : m), t.u[first[i]] + (p.ring && kind === 'hole' ? sx * r * 0.013 : 0), t.v[first[i]] + (p.ring && kind === 'hole' ? 0 : kind === 'waist' ? -r : r) * 0.003); if (p.ring && kind === 'hole' && r) uv1[uv1.length - 2] = -mix(1.6, 0.4, step(1.44, 1.51, base[i * 3 + 1])); return made; // in shadow, inside the sleeve
    }));
    for (const row of rows) { if (prev) for (let a = 0; a < row.length; a++) { const b = (a + 1) % row.length; idx.push(prev[b], prev[a], row[a], prev[b], row[a], row[b]); } prev = row; }
    const S = D.sleeve, off = (i, f) => [0, 1, 2].reduce((v, k) => v + (base[i * 3 + k] - S.c[k]) * f[k], 0);
    if (kind === 'waist' || (kind === 'hole' && sx > 0)) {
      const at = ring.map((i) => (kind === 'waist' ? [base[i * 3], base[i * 3 + 2] - 0.028] : [off(i, S.b), off(i, S.a)])).map(([u, v]) => [Math.atan2(u, v), Math.hypot(u, v)]).sort((a, b) => a[0] - b[0]);
      joins[kind] = (a) => { a = Math.atan2(Math.sin(a), Math.cos(a)); let k = at.findIndex((q) => q[0] >= a); if (k < 0) k = 0; const q1 = at[k], q0 = at[(k + at.length - 1) % at.length], gap = (((q1[0] - q0[0]) % TAU) + TAU) % TAU || 1, f = ((((a - q0[0]) % TAU) + TAU) % TAU) / gap; return mix(q0[1], q1[1], Math.min(1, f)); }; }
  }
  return geometry(pos, uv, uv1, idx, nor);
}

// a standing collar: from the neck opening up along the neck, then turned over inside
function collar(p, rim, G) {
  const Z0 = 0.032, R = rim.length, up = 7, pts = [], pad = 0.006 + (p.ring ? 0.0085 : thick(p) * 0.3); rim = rim.map((q) => ({ q, a: Math.atan2(q[0], q[2] - Z0) })).sort((a, b) => a.a - b.a);
  const W = R + 1, reps = Math.max(6, Math.round(0.46 / (p.scale || 1))); // his neck, high up, is an oval 15 by 14 cm
  const level = rim.reduce((v, k) => v + k.q[1], 0) / R, tall = rim.map(({ q }) => Math.max(p.collar * 0.4, p.collar + (level - q[1]) * 0.45 * Math.min(1, p.collar / 0.03))); // its top edge runs nearly level
  const place = (i, t, out) => { const { q, a } = rim[i % R], h = tall[i % R] * t, w = Math.min(1, h / 0.045), s = Math.sin(a), c = Math.cos(a), r = 1 / Math.hypot(s / (0.076 + pad), c / (0.069 + pad)); return [mix(q[0], s * r, w) + s * out, q[1] + h, mix(q[2], Z0 + c * r, w) + c * out]; };
  const rows = []; for (let k = 0; k <= up; k++) rows.push([k / up, 0]); rows.push([1 + 0.0024 / p.collar, -0.0014], [1 + 0.0026 / p.collar, -0.0036], [1 - 0.0006 / p.collar, -0.0056], [Math.max(0.05, 1 - 0.02 / p.collar), -0.0056]);
  const first = G.pos.length / 3; for (const [t, out] of rows) for (let i = 0; i < W; i++) pts.push(...place(i, t, out));
  const idx = []; for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < R; i++) { const a = k * W + i, b = a + W; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const n = normals(pts, idx); for (let k = 0; k < rows.length; k++) for (let c = 0; c < 3; c++) { const a = (k * W) * 3 + c, b = a + R * 3; n[a] = n[b] = n[a] + n[b]; }
  for (let k = 0; k < rows.length; k++) for (let i = 0; i < W; i++) { const u = i / R; if (p.ring) { G.uv.push(u * Math.round(0.46 / tile(p)), pts[(k * W + i) * 3 + 1] / tile(p)); G.uv1.push(0, 9); continue; } G.uv.push((u * 0.46) / WEAVE, pts[(k * W + i) * 3 + 1] / WEAVE); G.uv1.push(u * reps + (reps % 2 ? 0 : 0.5), (rows[k][0] * p.collar) / p.scale); }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; G.nor.push(n[i] / l, n[i + 1] / l, n[i + 2] / l); } G.pos.push(...pts); for (const i of idx) G.idx.push(first + i);
}

// how far the skirt stands from the middle, without its folds
function spread(p, y, a) { const d = Math.max(0, WAIST - y); return outline(D.skirt, y, a) + (p.quilt || p.pressed || p.ring ? thick(p) * step(0, 0.05, d) + under : 0) + Math.max(p.full, beneath) * (0.012 * step(0, 0.12, d) + d * 0.24) + d * 0.02; }
const FOLDS = 17, foldy = (a) => FOLDS * a + 1.5 * Math.sin(2 * a + 0.6) + 0.9 * Math.sin(5 * a + 2);
function stiff(p, y, a, seam, sin, cos, d, out) { const hand = y > 0.72 && y < 1.12 ? outline(D.hands, y, a) - 0.02 : 9, free = Math.max(mix(seam, spread(p, y, a), step(0, 0.05, d)), outline(D.skirt, y, a)), r = drawn(y, a, Math.min(free, Math.max(hand, outline(D.skirt, y, a) + 0.004))) + out; return [sin * r, y, 0.028 + cos * r]; }
function skirt(p, joins) {
  const A = 324, hem = WAIST - p.skirt, K = Math.max(10, Math.round(p.skirt / 0.016)), top = WAIST + 0.006, pos = [], uv = [], uv1 = [], idx = [], s = p.scale, halves = p.skirt_.pattern === 'halves';
  const reps = Math.max(1, Math.round((TAU * (0.2 + p.full * 0.09)) / s)), tiles = p.ring ? Math.round((TAU * (0.185 + under + thick(p) + p.full * p.skirt * 0.12)) / tile(p)) : Math.round((TAU * 0.27) / WEAVE), W = A + 1;
  const at = Array.from({ length: W }, (_, i) => { const a = (i / A) * TAU, f = foldy(a), k = Math.round(f / TAU) % FOLDS; return { a, c: Math.cos(f), late: 0.12 + 0.3 * Math.abs(Math.sin(k * 2.4)), big: 0.7 + 0.45 * Math.abs(Math.sin(k * 1.7 + 1)), seam: joins.waist(a) - (p.ring ? 0.0012 : 0.0045), sin: Math.sin(a), cos: Math.cos(a) }; });
  const point = (i, y, out) => {
    const { a, c, late, big, seam, sin, cos } = at[i], d = Math.max(0, WAIST - y), deep = p.full * (0.005 + 0.056 * step(late * 0.4, late + 0.75, d)) + 0.0035 * step(0, 0.3, d);
    if (p.quilt || p.pressed) return stiff(p, y, a, seam, sin, cos, d, out); // padding stands by itself, without folds
    const fold = (0.5 + 0.5 * c) ** 1.35 * deep * big * (p.ring ? 0.9 : 1.6) * step(0, 0.05, d), pinch = Math.cos(a * 46 + 2 * Math.sin(a * 7)) * (p.ring ? 0 : 0.0024) * p.full * step(0, 0.02, d) * (1 - step(0.04, 0.2, d));
    const free = Math.max(mix(seam, spread(p, y, a) + fold + pinch + 0.001, step(0, 0.05, d)), outline(D.skirt, y, a) + under), hand = y > 0.72 && y < 1.12 ? outline(D.hands, y, a) - (p.ring ? 0.008 : p.sleeve > 0.56 ? 0.022 : 0.012) : 9; // it gives way where a hand rests against it
    const r = drawn(y, a, free > hand ? Math.max(hand, outline(D.skirt, y, a) + 0.004 + under) : free) + out; return [sin * r, y, 0.028 + cos * r];
  };
  const row = (y, out, v) => { for (let i = 0; i < W; i++) { const q = point(i, y, out); pos.push(q[0], q[1], q[2]); uv.push((i / A) * tiles, v / tile(p)); if (p.ring) uv1.push((i / A) * 26, y - hem); else if (halves) uv1.push(0.5 + q[0], 0); else uv1.push((i / A) * reps + 0.5, v / s); } };
  for (let k = 0; k <= K; k++) { const y = mix(top, hem, k / K); row(y, 0, y); }
  for (const [out, along] of lips(p)) row(hem - along, out, hem - along);
  const rows = K + 1 + lips(p).length; for (let k = 0; k < rows - 1; k++) for (let i = 0; i < A; i++) { const q = k * W + i, w = q + W; idx.push(q, w, q + 1, q + 1, w, w + 1); }
  return sewn(geometry(pos, uv, uv1, idx), rows, W);
}
function sewn(g, rows, W, first = 0) { // the two sides of the seam are one cloth: share their shading
  const n = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3();
  for (let k = 0; k < rows; k++) { const a = first + k * W, b = a + W - 1; v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g;
}

function sleeves(p, joins) {
  const L = p.sleeve; if (L < 0.03) return null;
  const b = D.sleeve, J = b.n, K = Math.max(8, Math.round(L / 0.0085)), W = J + 1, s = p.scale, cuff = L > 0.16 ? 0.034 : 0.012, pos = [], uv = [], uv1 = [], idx = [];
  const reps = Math.max(1, Math.round((0.4 + p.puff * 0.25) / s)), tiles = p.ring ? Math.round((TAU * (0.076 + under + p.open * 0.03)) / tile(p)) : Math.round((0.42 + p.puff * 0.1) / WEAVE), halves = p.sleeves.pattern === 'halves', loose = thick(p), stuffed = p.quilt || p.ring ? 1 : 0, off = p.ring ? under : 0;
  const seam = Array.from({ length: J + 1 }, (_, j) => joins.hole((j / J) * TAU) - (p.ring ? 0.0015 : 0.004)), COS = seam.map((_, j) => Math.cos((j / J) * TAU)), SIN = seam.map((_, j) => Math.sin((j / J) * TAU));
  const at = (arr, n, i, f, k) => mix(arr[i * n + k], arr[(i + 1) * n + k], f);
  const ring = (dist, inset, along, v) => {
    let i = 0; while (i < b.s.length - 2 && b.s[i + 1] < dist) i++; const f = (dist - b.s[i]) / (b.s[i + 1] - b.s[i]), c = [0, 1, 2].map((k) => at(b.c, 3, i, f, k)), a = [0, 1, 2].map((k) => at(b.a, 3, i, f, k)), e = [0, 1, 2].map((k) => at(b.b, 3, i, f, k));
    const tan = [a[1] * e[2] - a[2] * e[1], a[2] * e[0] - a[0] * e[2], a[0] * e[1] - a[1] * e[0]], sg = tan[1] < 0 ? 1 : -1, t = dist / L, left = L - dist;
    const start = step(0.004, 0.085, dist), shut = step(cuff, cuff + 0.1, left), end = mix(shut, 1, step(0, 0.35, p.open)), upper = mix(mix(1, 0.6, step(0.27, 0.42, dist)), 1, p.open);
    const puff = p.puff * 0.088 * start * end * upper, bell = p.open * 0.085 * step(0.25, 1, t) * Math.min(1, L / 0.3), band = shut < 1 && p.open < 0.35 ? (1 - step(cuff - 0.002, cuff + 0.006, left)) * p.puff * 0.0035 : 0;
    const pinch = p.puff * 0.0055 * (step(0.004, 0.03, dist) * Math.exp(-dist / 0.07) + (p.open < 0.35 ? step(cuff, cuff + 0.02, left) * Math.exp(-(left - cuff) / 0.06) : 0)); // gathered into the seams
    const slack = (p.ring ? 0 : stuffed || p.pressed ? 0.25 : 1) * 0.0034 * start * (0.35 + Math.exp(-(((dist - 0.31) / 0.07) ** 2)) + step(0.42, 0.56, dist) * 0.8) * step(0, 0.05, left);                         // creases at the elbow and wrist
    for (let j = 0; j < W; j++) {
      const th = (j / J) * TAU, ct = COS[j], st = SIN[j], q = j % J, r0 = at(b.r, J, i, f, q), dy = a[1] * ct + e[1] * st, pit = mix(step(-1, 0.4, ct), 1, step(0.06, 0.2, dist));
      const sewnTo = mix(seam[j], r0, step(0.2, -0.6, ct) * step(-0.001, 0.012, dist));
      const soft = 1 + 0.16 * Math.sin(3 * th + dist * 13) + 0.1 * Math.sin(5 * th - dist * 21 + 2);
      let r = mix(sewnTo, r0, step(0, 0.045, dist)) + (puff * soft * (1 - 0.22 * dy) + bell * (1 - 0.55 * dy) * (1 + 0.12 * Math.cos(6 * th + 1))) * pit + band + inset + stuffed * loose * (p.ring ? 0.5 : 1) * start + off * step(0, 0.03, dist);
      r += pinch * Math.cos(22 * th + 1.6 * Math.sin(3 * th)) * pit + slack * Math.sin(dist * 112 + 2.4 * Math.sin(th + 0.5) + 1.3 * Math.sin(2 * th + dist * 20)) * (0.6 + 0.4 * Math.sin(th * 2 + dist * 31));
      let x = c[0] + (a[0] * ct + e[0] * st) * r + tan[0] * sg * along, y = c[1] + dy * r + tan[1] * sg * along, z = c[2] + (a[2] * ct + e[2] * st) * r + tan[2] * sg * along;
      if (y < 1.4) { // keep out of the torso and skirt
        const an = Math.atan2(x, z - 0.028), rho = Math.hypot(x, z - 0.028); let lim = y > WAIST - 0.03 ? outline(D.trunk, y, an) + loose * mix(0.42, 1, step(WAIST, 1.25, y)) * (1 - step(1.3, 1.4, y)) + 0.004 + off : 0;
        if (y < WAIST + 0.03 && y > WAIST - p.skirt - 0.02) lim = Math.max(lim, Math.min(spread(p, y, an) + p.full * 0.045 * step(0.1, 0.8, WAIST - y), outline(D.hands, y, an) - 0.022) + 0.006);
        if (rho < lim && r0 > 0) { const m = lim / (rho || 1); x *= m; z = 0.028 + (z - 0.028) * m; }
      }
      pos.push(x, y, z); uv.push((j / J) * tiles, v / tile(p)); if (p.ring) uv1.push((j / J) * 10, Math.max(0, left)); else uv1.push(halves ? 0.25 : (j / J) * reps, halves ? 0 : v / s);
    }
  };
  ring(0, -0.002, p.ring ? -0.002 : -0.014, 0.014);
  for (let k = 0; k <= K; k++) ring((k / K) * L, 0, 0, -(k / K) * L);
  for (const [out, along] of lips(p)) ring(along < 0 ? L + along : L, out, Math.max(0, along), -L - along);
  const rows = K + 2 + lips(p).length, n = rows * W; for (let k = 0; k < rows - 1; k++) for (let j = 0; j < J; j++) { const q = k * W + j, w = q + W; idx.push(q, q + 1, w, q + 1, w + 1, w); }
  // which way the cloth faces depends on the baked frames; turn it outwards, then mirror it for the other arm
  const A = b.a, B = b.b, nx = A[1] * B[2] - A[2] * B[1], ny = A[2] * B[0] - A[0] * B[2], hand = nx * 1 + ny * -0.3 > 0 ? 1 : -1; if (hand < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const m = idx.length; for (let i = 0; i < m; i += 3) idx.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n);
  for (let i = 0; i < n; i++) { pos.push(-pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); uv.push(uv[i * 2], uv[i * 2 + 1]); uv1.push(halves ? 0.75 : uv1[i * 2], uv1[i * 2 + 1]); }
  return sewn(sewn(geometry(pos, uv, uv1, idx), rows, W), rows, W, n);
}

// ---- the arming doublet: quilted linen, closed down the front, with points (ties) that hold the armor above it
const names = (steps) => named(steps);
export const doublet = {
  id: 'doublet', name: 'Arming doublet', slot: 'tunic', section: 'chest', group: 'padding', parts: SPLIT, coat: true, patterned: false,
  controls: [
    ['Quilting', [
      { key: 'quilt', name: 'Stitching', type: 'pick', from: [['channels', 'Channels'], ['diamonds', 'Diamonds'], ['plain', 'Plain']] },
      { key: 'scale', name: 'Spacing', min: 0.02, max: 0.06, step: 0.001, show: (v) => `${(v * 100).toFixed(1)} cm` },
      { key: 'deep', name: 'Puffiness', min: 0.2, max: 1, step: 0.01, show: pct },
      { key: 'fit', name: 'Padding', min: 0, max: 1, step: 0.01, show: (v) => `${Math.round(6 + v * 11)} mm` },
    ]],
    ['Closing', [
      { key: 'close', name: 'Front', type: 'pick', from: [['laces', 'Laces'], ['buttons', 'Buttons'], ['hidden', 'Hidden']] },
      { key: 'collar', name: 'Collar', min: 0, max: 0.06, step: 0.001, show: (v) => (v > 0.004 ? `${(v * 100).toFixed(1)} cm` : 'None') },
      { key: 'ties', name: 'Armor ties', min: 0, max: 0.12, step: 0.002, show: (v) => (v < 0.02 ? 'None' : cm(v)) },
    ]],
    ['Cut', [
      { key: 'sleeve', name: 'Sleeves', min: 0, max: 0.56, step: 0.005, show: names([[0.035, 'Sleeveless'], [0.14, 'Shoulder'], [0.29, 'Short'], [0.35, 'Elbow'], [0.52, 'Forearm'], [9, 'Wrist']]) },
      { key: 'puff', name: 'Sleeve fullness', min: 0, max: 0.4, step: 0.01, show: (v) => (v ? pct(v / 0.4) : 'Fitted') },
      { key: 'skirt', name: 'Skirt', min: 0.12, max: 0.42, step: 0.005, show: cm },
      { key: 'full', name: 'Skirt flare', min: 0, max: 0.6, step: 0.01, show: (v) => (v ? pct(v / 0.6) : 'Straight') },
    ]],
  ],
  start: { metal: 'bronze', quilt: 'channels', scale: 0.034, deep: 0.7, fit: 0.35, close: 'laces', collar: 0.042, ties: 0.075, sleeve: 0.545, puff: 0.06, open: 0, skirt: 0.2, full: 0.12,
    torso: { color: '#cbbd9d', pattern: 'plain', second: '#5e4634' }, sleeves: { color: '#cbbd9d', pattern: 'plain', second: '#5e4634' }, skirt_: { color: '#cbbd9d', pattern: 'plain', second: '#5e4634' } },
  belted: null, dyeKey: tunic.dyeKey, ready: tunic.ready, loaded: tunic.loaded,
  create() { const g = new T.Group(); for (const [name, m] of [...PARTS.map((k) => [k, quilted()]), ['cord', cord()], ['metal', softMetal('bronze')]]) { const o = new T.Mesh(new T.BufferGeometry(), m); o.name = name; o.castShadow = o.receiveShadow = true; g.add(o); } g.children[3].material.color.set('#e2d8c2'); return g; },
  shape: (p) => JSON.stringify([doublet.pressed, doublet.pit, doublet.plated, p.quilt === 'plain', p.scale, p.fit, p.close, p.collar, p.ties, p.sleeve, p.puff, p.skirt, p.full, doublet.belted]),
  look(p, node) { PARTS.forEach((k, i) => { const m = node.children[i].material; m.dye({ ...p[doublet.dyeKey(k)], pattern: 'plain' }); m.quilt(p, k === 'torso' || k === 'skirt'); }); node.children[4].material = softMetal(p.metal); },
  update(p, node) { grip = doublet.belted; slim = +!!doublet.plated; pit = doublet.pit; under = beneath = 0; if (doublet.pressed) p = { ...press(p), pressed: doublet.pressed }; cutCloth(p, node); fastenings(p, node); },
};
function fastenings(p, node) {
  const [body, arms, hem, strings, metal] = node.children, C = new Solid(), M = new Solid(), P = body.geometry.attributes.position.array, ix = body.geometry.index.array, near = [];
  for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3]; if (P[a + 2] > 0.03 && Math.min(Math.abs(P[a]), Math.abs(P[b]), Math.abs(P[c])) < 0.03) near.push([a, b, c]); }
  const front = (x, y) => { let z = -1; for (const [a, b, c] of near) { const d = (P[b + 1] - P[c + 1]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 1] - P[c + 1]); if (Math.abs(d) < 1e-12) continue; const u = ((P[b + 1] - P[c + 1]) * (x - P[c]) + (P[c] - P[b]) * (y - P[c + 1])) / d, v = ((P[c + 1] - P[a + 1]) * (x - P[c]) + (P[a] - P[c]) * (y - P[c + 1])) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue; z = Math.max(z, u * P[a + 2] + v * P[b + 2] + (1 - u - v) * P[c + 2]); } return z; };
  let topY = 0; for (const [a] of near) topY = Math.max(topY, P[a + 1]); const low = p.pressed ? 1.594 : Math.max(1.135, grip ? grip.y + grip.h / 2 + 0.016 : 0), shows = p.pressed !== 2 && topY > low + 0.02, high = topY - 0.008, gap = p.close === 'laces' ? 0.03 : 0.034, n = Math.max(1, Math.round((high - low) / gap));
  const aglet = (line) => { const e = line.length - 1, a = line[e], b = line[e - 1], l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1, end = a.map((v, c) => v + ((v - b[c]) / l) * 0.004); tube(M, [...line.slice(Math.max(0, e - 2)), end], (t) => mix(0.0022, 0.0014, t), { sides: 8 }); };
  if (shows && p.close === 'laces') {
    const X = 0.011, hole = (s, i) => { const y = mix(low, high, i / n), z = front(s * X, y); return z > 0 && [s * X, y, z + 0.0016]; }, H = [-1, 1].map((s) => Array.from({ length: n + 1 }, (_, i) => hole(s, i)));
    for (const h of H.flat()) if (h) tube(C, Array.from({ length: 13 }, (_, i) => [h[0] + Math.cos((i / 12) * TAU) * 0.0034, h[1] + Math.sin((i / 12) * TAU) * 0.0034, h[2] - 0.0012]), 0.001, { sides: 6, loop: true, x: [0, 0, 1] });
    for (let i = 0; i < n; i++) for (const s of [0, 1]) { const a = H[s][i], b = H[1 - s][i + 1]; if (!a || !b) continue; const m = [0, (a[1] + b[1]) / 2, Math.max((a[2] + b[2]) / 2, front(0, (a[1] + b[1]) / 2)) + (s ? 0.0032 : 0.0012)]; tube(C, smooth([[a[0], a[1], a[2] - 0.002], a, m, b, [b[0], b[1], b[2] - 0.002]], 4), 0.0016, { sides: 7 }); }
    const e = [H[0][n], H[1][n]]; if (!p.pressed) for (const s of [0, 1]) if (e[s]) { const g = s ? 1 : -1, line = [e[s]]; for (let k = 1; k <= 6; k++) { const y = e[s][1] - k * 0.011, x = g * (0.011 + 0.011 * Math.sin((k / 6) * 1.5)); line.push([x, y, front(x, y) + 0.0036]); } if (line.every((q) => q[2] > 0)) { const l = smooth(line, 3); tube(C, l, 0.0016, { sides: 7 }); aglet(l); } }
  }
  if (shows && p.close === 'buttons') for (let i = 0; i <= n; i++) { const y = mix(low, high, i / n), z = front(0, y), dz = (front(0, y + 0.006) - front(0, y - 0.006)) / 0.012; if (z < 0) continue; const l = Math.hypot(1, dz); dome(M, (x, v, w) => [x, y + (v - w * dz) / l, z + (w + v * dz) / l], 0.0068, 0.0058, { sides: 16 }); }
  // pairs of ties, lying on the cloth: over the shoulders for the arm pieces, round the hips for the legs
  const tie = (g, W, first, down, across, turn) => { // follows the cloth's own rows and columns
    const q = g.attributes.position.array, m = g.attributes.normal.array, at = (k, j, lift) => { const f = k - Math.floor(k), a = (first + Math.floor(k) * W + ((Math.round(j) % (W - 1)) + W - 1) % (W - 1)) * 3, b = a + W * 3; return [0, 1, 2].map((c) => mix(q[a + c], q[b + c], f) + mix(m[a + c], m[b + c], f) * lift); };
    for (const s of [-1, 1]) { const line = []; for (let i = 0; i <= 7; i++) line.push(at(down(i / 7), across + s * turn * (0.35 + 0.65 * Math.sin((i / 7) * 1.7)), 0.0028 + 0.0012 * Math.sin(i * 2 + s))); const l = smooth(line, 3); tube(C, l, 0.0017, { sides: 7 }); aglet(l); }
    const o = at(down(0), across, 0.0034); dome(C, (x, y, z) => { const a = at(down(0), across, 0.0025 + z), b = at(down(0) + 0.5, across, 0.0025 + z), v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...v) || 1, nn = at(down(0), across, 1).map((w, c) => w - at(down(0), across, 0)[c]), t = [v[1] * nn[2] - v[2] * nn[1], v[2] * nn[0] - v[0] * nn[2], v[0] * nn[1] - v[1] * nn[0]]; return a.map((w, c) => w + (t[c] / l) * x * 1.5 + (v[c] / l) * y); }, 0.0042, 0.0042, { sides: 12 });
  };
  if (p.ties >= 0.02) {
    if (arms.visible && p.sleeve > p.ties + 0.03) { const g = arms.geometry, K = Math.max(8, Math.round(p.sleeve / 0.0085)), W = D.sleeve.n + 1, half = g.attributes.position.count / 2; for (const first of [0, half]) for (const j of [-10, 0, 10]) tie(g, W, first, (t) => 1 + ((0.016 + t * p.ties) / p.sleeve) * K, j, 2); }
    const K = Math.max(10, Math.round(p.skirt / 0.016)), start = 0.052, reach = Math.min(p.ties, p.skirt - start - 0.012), y = WAIST - start;
    if (reach > 0.015 && !(grip && Math.abs(y - grip.y) < grip.h / 2 + 0.02 + Math.abs(grip.tilt))) for (let i = 0; i < 12; i++) tie(hem.geometry, 325, 0, (t) => ((0.006 + start + t * reach) / (p.skirt + 0.006)) * K, ((i + 0.5) / 12) * 324, 3);
  }
  for (const [m, S] of [[strings, C], [metal, M]]) { m.geometry.dispose(); m.geometry = S.geometry(); m.visible = S.idx.length > 0; }
}
export const COATS = [doublet, tunic];

// ---- the mail shirt. It hangs over whatever padding is worn, and stands clear of it by the thickness of a ring.
export const mail = {
  id: 'mail', name: 'Mail shirt', slot: 'mail', section: 'chest', group: 'mail',
  controls: [
    ['Rings', [
      { key: 'ring', name: 'Ring size', min: 0.007, max: 0.018, step: 0.0005, show: (v) => `${(v * 1000).toFixed(1)} mm` },
      { key: 'trim', name: 'Edge in the other metal', min: 0, max: 0.08, step: 0.002, show: (v) => (v ? `${(v * 100).toFixed(1)} cm` : 'None') },
      { key: 'points', name: 'Pointed edge', min: 0, max: 0.06, step: 0.002, show: (v) => (v ? `${(v * 100).toFixed(1)} cm` : 'Straight') },
    ]],
    ['Cut', [
      { key: 'sleeve', name: 'Sleeves', min: 0, max: 0.56, step: 0.005, show: names([[0.035, 'Sleeveless'], [0.14, 'Shoulder'], [0.29, 'Short'], [0.35, 'Elbow'], [0.52, 'Forearm'], [9, 'Wrist']]) },
      { key: 'open', name: 'Sleeve width', min: 0, max: 0.6, step: 0.01, show: (v) => (v ? pct(v / 0.6) : 'Close') },
      { key: 'skirt', name: 'Length', min: 0.13, max: 0.8, step: 0.005, show: names([[0.24, 'Hips'], [0.42, 'Thigh'], [0.52, 'Above the knee'], [0.62, 'Knee'], [9, 'Calf']]) },
      { key: 'full', name: 'Flare', min: 0, max: 0.7, step: 0.01, show: (v) => (v ? pct(v / 0.7) : 'Straight') },
      { key: 'fit', name: 'Looseness', min: 0, max: 1, step: 0.01, show: pct },
      { key: 'collar', name: 'Collar', min: 0, max: 0.06, step: 0.001, show: (v) => (v > 0.004 ? `${(v * 100).toFixed(1)} cm` : 'None') },
    ]],
  ],
  start: { metal: 'iron', ring: 0.01, trim: 0.024, points: 0, sleeve: 0.27, open: 0.15, puff: 0, skirt: 0.36, full: 0.2, fit: 0.25, collar: 0, torso: { pattern: 'plain' }, sleeves: { pattern: 'plain' }, skirt_: { pattern: 'plain' } },
  belted: null, over: null, plated: false, ready: tunic.ready, loaded: tunic.loaded, // over: the coat beneath, set by room.js
  create() { const g = new T.Group(); for (const k of PARTS) { const m = new T.Mesh(new T.BufferGeometry(), mailed()); m.name = k; m.castShadow = m.receiveShadow = true; g.add(m); } return g; },
  held: (p) => (mail.plated ? { ...p, fit: Math.min(p.fit, 0.1) } : p), // plates press it flat
  clear: () => (mail.over ? thick(press(mail.over.params)) : 0) + 0.0065,
  shape: (p) => JSON.stringify([{ ...mail.held(p), metal: 0, trim: 0, points: 0 }, mail.plated, mail.belted, mail.clear(), mail.over && press(mail.over.params).full]),
  look(p, node) { for (const m of node.children) m.material.set(p); },
  update(p, node) { grip = mail.belted; slim = +!!mail.plated; pit = false; under = mail.clear(); beneath = mail.over ? press(mail.over.params).full : 0; cutCloth(mail.held(p), node); under = beneath = 0; },
};
