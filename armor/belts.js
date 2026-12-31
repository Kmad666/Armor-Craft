// Two belts: a leather one with a metal buckle, and a rope cord tied in a knot. Both go round whatever is worn,
// draw the tunic in, and carry bags and a ring for a scabbard or arrows.
import * as T from 'three';
import { Solid, TAU, add, dome, even, frames, mix, range, smooth, step, strap, tube } from './shapes.js';
import { at, band, hang } from './waist.js';
import { CORDS, LEATHERS, cord, leather } from './leather.js';
import { anchor, bag } from './bags.js';
import { softMetal } from './metals.js';

const cm = (v) => `${(v * 100).toFixed(1)} cm`, pct = (v) => `${Math.round(v * 100)}%`;
export const place = (v) => { const a = Math.abs(v), s = v > 0 ? 'left' : 'right'; return a < 8 ? 'Front' : a > 172 ? 'Back' : a < 60 ? `Front ${s}` : a < 115 ? `${s === 'left' ? 'Left' : 'Right'} hip` : `Back ${s}`; };
const turnTo = (key, name) => ({ key, name, min: -180, max: 180, step: 1, snap: 4, show: place });
const WORN = [
  { key: 'y', name: 'Height', min: 1.0, max: 1.16, step: 0.002, show: (v) => (v > 1.095 ? 'Waist' : v > 1.045 ? 'Low waist' : 'Hips') },
  { key: 'tilt', name: 'Tilt', min: -0.05, max: 0.05, step: 0.002, snap: 0.004, show: (v) => (v ? cm(Math.abs(v)) + (v < 0 ? ' down on his left' : ' down on his right') : 'Level') },
  { key: 'tight', name: 'Tightness', min: 0, max: 1, step: 0.01, show: pct },
];
const RING = ['Ring for a scabbard or arrows', [turnTo('ring', 'Position')]];
const bags = (first) => [first, { style: 'none', color: '#573520', size: 1, at: 125 }, { style: 'none', color: '#7d4a28', size: 1, at: 45 }];
const nothing = () => new T.BufferGeometry();
function node(list) { const g = new T.Group(); for (const [name, material] of list) { const m = new T.Mesh(nothing(), material ?? new T.MeshStandardMaterial()); m.name = name; m.castShadow = m.receiveShadow = true; g.add(m); } const h = new T.Object3D(); h.name = 'anchor'; g.add(h); return g; }
function fill(group, name, solid) { const m = group.getObjectByName(name); m.geometry.dispose(); m.geometry = solid.geometry(); m.visible = solid.idx.length > 0; }
function carry(p, group, wrap, b, thick, kit, tied) { // bags and the ring
  p.bags.forEach((q, i) => { const own = { ...kit, hide: new Solid() }; if (q.style !== 'none') bag(own, wrap, b, thick, q); fill(group, 'bag' + i, own.hide); });
  const f = anchor(kit, wrap, b, thick, p.ring, tied), h = group.getObjectByName('anchor'); h.position.set(...f.o); h.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(...['x', 'y', 'z'].map((k) => new T.Vector3(...f[k]))));
}
const shape = (p) => JSON.stringify({ ...p, metal: 0, color: 0, bags: p.bags.map((b) => (b.style === 'none' ? 0 : [b.style, b.size, b.at])) });
function look(p, group, dyes) { for (const k in dyes) group.getObjectByName(k).material.color.set(dyes[k]); p.bags.forEach((b, i) => group.getObjectByName('bag' + i).material.color.set(b.color)); group.getObjectByName('metal').material = softMetal(p.metal); }
const BAGS3 = () => [0, 1, 2].map((i) => ['bag' + i, leather()]);

export const belt = {
  id: 'belt', name: 'Belt', slot: 'belt', section: 'misc', wraps: true, bags: LEATHERS,
  controls: [
    ['Leather', [{ key: 'color', name: 'Color', type: 'dye', from: LEATHERS }, { key: 'width', name: 'Width', min: 0.02, max: 0.09, step: 0.001, show: cm }, { key: 'tail', name: 'Hanging end', min: 0, max: 0.6, step: 0.01, show: (v) => (v ? cm(v) : 'Tucked in') }, { key: 'studs', name: 'Studs', min: 0, max: 40, step: 1, show: (v) => (v ? String(v) : 'None') }]],
    ['Buckle', [{ key: 'buckle', name: 'Shape', type: 'pick', from: [['square', 'Square'], ['round', 'Round'], ['dee', 'D-shaped']] }, { key: 'size', name: 'Size', min: 0.8, max: 1.8, step: 0.02, show: pct }, turnTo('turn', 'Position')]],
    ['Fit', WORN], RING,
  ],
  start: { metal: 'bronze', color: '#573520', width: 0.042, tail: 0.24, studs: 0, buckle: 'square', size: 1, turn: 0, y: 1.112, tilt: 0, tight: 0.7, ring: 58, bags: bags({ style: 'pouch', color: '#7d4a28', size: 1, at: -62 }) },
  grip: (p) => ({ y: p.y, tilt: p.tilt, h: p.width, tight: p.tight }),
  create: () => node([['strap', leather(true)], ['loops', leather()], ['string', cord()], ['metal', null], ['holes', new T.MeshStandardMaterial({ color: '#0d0907', roughness: 1 })], ...BAGS3()]),
  shape, look: (p, group) => look(p, group, { strap: p.color, loops: p.color, string: '#8a6a44' }),
  update(p, group, wrap) {
    const TH = 0.0036, b = band(wrap, belt.grip(p)), main = new Solid(), kit = { hide: new Solid(), metal: new Solid(), string: new Solid() }, holes = new Solid(), a0 = (p.turn * Math.PI) / 180, half = p.width / 2, r = Math.hypot(...[0, 2].map((k, i) => b.place(a0, 0)[k] - (i ? 0.028 : 0)));
    const arc = (from, to, out) => range(Math.max(8, Math.round(Math.abs(to - from) * 32)), (t) => b.frame(mix(from, to, t), out)), flat = (F) => F.map((f) => ({ o: f.o, x: f.x, z: f.z }));
    strap(main, flat(arc(0, TAU, 0.0006)), half, TH, { loop: true });
    // the free end: through the buckle and along the belt, then over the top and down
    const da = (d) => d / r, on = TH + 0.0008, BW = half * 1.36 * p.size, BL = half * mix(1.5, 1.2, Math.min(1, half / 0.03)) * p.size, far = -da(BL + 0.012 + half * 1.15), end = p.tail ? far - da(half * 0.9) : far - da(0.055);
    const point = (t, w) => w * Math.min(1, Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 1 + 0.02) / 0.02) ** 2)));
    strap(main, flat(arc(a0 + da(BL * 0.7), a0 + end, on)).reverse(), half * 0.97, TH * 0.92);
    const keeper = (a, w) => { const f = b.frame(a, 0), pt = (y, z) => add(add(f.o, f.x, y), f.z, z), hgt = half + 0.0032, top = 2 * TH + 0.0035, F = []; for (const [k, cy, cz] of [[0, hgt - 0.003, top - 0.003], [1, 0.003 - hgt, top - 0.003], [2, 0.003 - hgt, 0], [3, hgt - 0.003, 0]]) for (let i = 0; i <= 4; i++) { const t = ((k + i / 4) * Math.PI) / 2, c = 0.003; F.push({ o: pt(cy + c * Math.cos(t), cz + c * Math.sin(t)), x: f.t, z: add(f.x.map((v) => v * Math.cos(t)), f.z, Math.sin(t)) }); } F.push(F[0]); strap(kit.hide, F, w, 0.002, { loop: true }); };
    keeper(a0 - da(BL + 0.012), 0.0065);
    if (p.tail) {
      const a1 = a0 + far, f = b.frame(a1, on), w = half * 0.96, side = [Math.cos(a1), 0, -Math.sin(a1)], n = [Math.sin(a1), 0, Math.cos(a1)], pt = (y, z) => add(add(f.o, f.x, y), f.z, z);
      const over = [pt(half * 0.2, -0.004), pt(half + 0.001, -0.0015), pt(half + 0.0045, TH), pt(half + 0.001, 2 * TH + 0.001), pt(half * 0.4, 2 * TH + 0.0015), pt(-half * 0.5, 2 * TH + 0.0015)], last = over[5], rad = Math.hypot(last[0], last[2] - 0.028), down = hang(wrap, a1, last[1] - 0.012, rad, p.tail, 0.004);
      const line = even(smooth([...over, ...down.filter((_, i) => i % 3 === 0 || i === down.length - 1)]), 0.006), F = frames(line, side).map((q) => ({ o: q.o, x: side, z: q.z[0] * n[0] + q.z[2] * n[2] + q.z[1] * 0.001 < 0 && q.t[1] < 0 ? q.z.map((v) => -v) : q.z }));
      const out = F.map((q) => { const t = q; return t; }); // outwards is away from the body on the way down, up at the top, and in behind
      line.forEach((o, i) => { const a = line[Math.max(0, i - 1)], c = line[Math.min(line.length - 1, i + 1)], t = add(c, a, -1), l = Math.hypot(...t) || 1, ty = t[1] / l, tn = (t[0] * n[0] + t[2] * n[2]) / l; out[i].z = add(n.map((v) => v * -ty), [0, 1, 0], tn); });
      const N = out.length - 1, tip = 0.03 / (N * 0.006); strap(main, out, (t) => w * (t > 1 - tip ? mix(1, 0.45, ((t - 1 + tip) / tip) ** 2) : 1), TH * 0.9);
      const cap = out.slice(Math.floor(N * (1 - Math.min(0.5, 0.034 / (N * 0.006))))), cn = cap.length - 1; strap(kit.metal, cap.map((q) => ({ ...q, o: add(q.o, q.z, -0.0006) })), (t) => (w + 0.0008) * (t > 0.12 ? mix(1, 0.47, ((t - 0.12) / 0.88) ** 2) : 1), TH * 0.9 + 0.0014, { metric: 0.16 }); // metal strap end
      const e = cap[cn]; dome(kit.metal, (x, y, q) => add(add(e.o, e.z, TH / 2), [x * side[0] + q * 0, y - 0.004, x * side[2]]), 0.0055, 0.004);
      for (let i = 0; i < 5; i++) { const q = out[Math.min(N - 8, Math.round((0.075 + i * 0.022) / 0.006))]; if (q && (0.075 + i * 0.022) < p.tail - 0.03) dome(holes, (x, y, z) => add(add(add(q.o, q.z, TH * 0.9 + 0.0001 + z), side, x), [0, 1, 0], y), 0.0021, 0.0002, { sides: 12 }); }
    }
    // buckle
    const f = b.frame(a0, on + TH * 0.92), B = (x, y, z) => add(add(add(f.o, f.t, x), f.x, y), f.z, z), R = Math.max(0.0028, half * 0.15) * Math.sqrt(p.size);
    const se = (t, e) => { const c = Math.cos(t), s = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** e, Math.sign(s) * Math.abs(s) ** e]; }, RR = p.buckle === 'round' ? BW + R * 0.3 : 0;
    const outline = range(64, (t) => { const a = t * TAU; if (p.buckle === 'round') return B(Math.cos(a) * RR, Math.sin(a) * RR, R * 0.55); const [c, s] = se(a, 0.3), [dc, ds] = [Math.cos(a), Math.sin(a)]; if (p.buckle === 'dee') return dc < 0 ? B(BL * 1.25 * -(Math.abs(dc) ** 0.9), BW * Math.sign(ds) * Math.abs(ds) ** 0.75, R * 0.55) : B(BL * 0.75 * c, BW * s, R * 0.55); return B(BL * c, BW * s, R * 0.55); });
    tube(kit.metal, outline, R, { sides: 12, loop: true, x: f.z });
    const x1 = p.buckle === 'round' ? 0 : BL * (p.buckle === 'dee' ? 0.72 : 0.96), x0 = p.buckle === 'round' ? -RR : p.buckle === 'dee' ? -BL * 1.25 : -BL; // the bar, and the pin lying across the frame
    if (p.buckle === 'round') tube(kit.metal, range(12, (t) => B(0, mix(-RR, RR, t), R * 0.3)), R * 0.7, { sides: 10, x: f.t });
    tube(kit.metal, even(smooth([B(x1 + R * 0.6, 0, R * 0.5), B(x1 - R * 0.6, 0, R * 1.75), B(mix(x1, x0, 0.5), 0, R * 1.1), B(x0 + R * 0.4, 0, R * 1.7), B(x0 - R * 0.75, 0, R * 1.35)]), 0.002), (t) => R * mix(0.72, 0.5, t), { sides: 10, x: f.x });
    for (let i = 1; i <= 4; i++) { const h = b.frame(a0 + da(BL + 0.014 + i * 0.022), 0.0006 + TH); dome(holes, (x, y, z) => add(add(add(h.o, h.t, x), h.x, y), h.z, z + 0.0001), 0.0022, 0.0002, { sides: 12 }); }
    for (let i = 0; i < p.studs; i++) { const d = da(BL + 0.12), a = a0 + d + ((i + 0.5) / p.studs) * (TAU - 2 * d + 0), h = b.frame(a, 0.0006 + TH); dome(kit.metal, (x, y, z) => add(add(add(h.o, h.t, x), h.x, y), h.z, z), Math.min(0.007, half * 0.36), 0.0035, { sides: 14 }); }
    carry(p, group, wrap, b, TH + 0.0006, kit, false);
    fill(group, 'strap', main); fill(group, 'loops', kit.hide); fill(group, 'string', kit.string); fill(group, 'metal', kit.metal); fill(group, 'holes', holes);
  },
};

export const rope = {
  id: 'rope', name: 'Rope', slot: 'belt', section: 'misc', wraps: true, spare: true, bags: LEATHERS, // spare: starts off, as only one belt is worn at a time
  controls: [
    ['Rope', [{ key: 'color', name: 'Color', type: 'dye', from: CORDS }, { key: 'thick', name: 'Thickness', min: 0.007, max: 0.024, step: 0.0005, show: (v) => `${(v * 1000).toFixed(1)} mm` }, { key: 'turns', name: 'Times around', min: 1, max: 4, step: 1, show: String }]],
    ['Knot', [turnTo('turn', 'Rotate'), { key: 'tail', name: 'Loose ends', min: 0.08, max: 0.62, step: 0.01, show: cm }]],
    ['Fit', WORN], RING,
  ],
  start: { metal: 'iron', color: '#b0935f', thick: 0.013, turns: 2, turn: 0, tail: 0.34, y: 1.112, tilt: 0, tight: 0.75, ring: 58, bags: bags({ style: 'purse', color: '#573520', size: 1, at: -62 }) },
  grip: (p) => ({ y: p.y, tilt: p.tilt, h: p.thick * p.turns * 0.96, tight: p.tight }),
  create: () => node([['rope', cord()], ['loops', leather()], ['string', cord()], ['metal', null], ...BAGS3()]),
  shape, look: (p, group) => look(p, group, { rope: p.color, loops: '#573520', string: p.color }),
  update(p, group, wrap) {
    const d = p.thick, g = rope.grip(p), b = band(wrap, g), a0 = (p.turn * Math.PI) / 180, lay = new Solid(), kit = { hide: new Solid(), metal: new Solid(), string: new Solid() }, low = -1 + 1 / p.turns, row = (i) => low + (2 * i) / p.turns; // where each turn lies across the band
    const r0 = Math.hypot(b.place(a0, low)[0], b.place(a0, low)[2] - 0.028), f = b.frame(a0, d / 2), O = b.place(a0, low, d / 2), K = (x, y, z) => add(add(add(O, f.t, x * d), f.x, y * d), f.z, z * d), gap = (3.4 * d) / r0;
    const loop = (from, to, v) => range(150, (t) => b.place(mix(from, to, t), typeof v === 'function' ? v(t) : v, d / 2));
    for (let i = 1; i < p.turns; i++) twist(lay, loop(a0 + 1, a0 + 1 + TAU, (t) => row(i) + 0.05 * Math.sin(t * TAU + i * 2) * Math.sin(t * TAU * 1.5) ** 2 / p.turns), d, true);
    // a square knot: the two ends wind once round each other, come back, cross, and hang
    const Z = 0.42, first = (m, phase) => [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((u) => { const q = phase + Math.PI * (u + 1); return [m * 1.55 * u, 0.53 * Math.cos(q), Z + 0.53 + 0.53 * Math.sin(q)]; });
    const A = [[-2.6, -0.1, 0.12], ...first(1, Math.PI), [1.85, -0.8, Z + 0.85], [1.35, -1.15, Z + 1.1], [0.6, -1.3, Z + 1.2], [-0.1, -1.65, Z + 1.1], [-0.55, -2.25, Z + 0.7]], B = [[2.6, 0.1, 0.12], ...first(-1, TAU), [-1.9, 0.05, Z + 1.15], [-1.65, -0.65, Z + 1.35], [-1.0, -1.15, Z + 0.7], [-0.1, -1.5, Z + 0.1], [0.55, -2.25, Z + 0.35]];
    const drop = (m, long) => { const s = K(m * 0.9, -3.3, 0.55), a = Math.atan2(s[0], s[2] - 0.028), q = hang(wrap, a, s[1], Math.hypot(s[0], s[2] - 0.028), long, d * 0.55); return q.filter((_, i) => i % 4 === 0 || i === q.length - 1).map((o, i) => { const w = 0.006 * Math.sin(i * 1.1 + (m > 0 ? 0 : 2)) * Math.min(1, i / 3); return add(o, f.t, m * 0.0022 * i + w); }); };
    const ends = [[...A.map((q) => K(...q)), ...drop(-1, p.tail)], [...B.map((q) => K(...q)), ...drop(1, p.tail * 0.86)]], round = loop(a0 + gap, a0 + TAU - gap, low).filter((_, i) => i % 5 === 0);
    const path = even(smooth([...ends[1].slice().reverse(), ...round, ...ends[0]], 10), d * 0.24); twist(lay, path, d, false);
    for (const e of ends) tassel(lay, e[e.length - 1], add(e[e.length - 1], e[e.length - 2], -1), d);
    carry(p, group, wrap, b, d, kit, true);
    fill(group, 'rope', lay); fill(group, 'loops', kit.hide); fill(group, 'string', kit.string); fill(group, 'metal', kit.metal);
  },
};
function twist(solid, path, d, loop) { // three strands laid round each other
  if (loop) path[path.length - 1] = path[0]; const pts = loop ? [...even(path, d * 0.24)] : path; if (loop) pts[pts.length - 1] = pts[0];
  const F = frames(pts, [0, 1, 0], loop), gap = d * 0.24, turns = loop ? Math.round(((pts.length - 1) * gap) / (d * 3)) : ((pts.length - 1) * gap) / (d * 3), S = 8, rs = d * 0.2462, off = d * 0.2462;
  const cs = range(S, (t) => [Math.cos(t * TAU) * rs, Math.sin(t * TAU) * rs]), dark = cs.map(([c]) => 0.45 + 0.55 * step(-0.55, 0.35, c / rs));
  for (let k = 0; k < 3; k++) solid.grid(F.map(({ o, x, z }, i) => { const q = (i / (F.length - 1)) * turns * TAU + (k * TAU) / 3, c = Math.cos(q), s = Math.sin(q); return cs.map(([m, n]) => { const p = c * (off + m) - s * n, r = s * (off + m) + c * n; return [o[0] + x[0] * p + z[0] * r, o[1] + x[1] * p + z[1] * r, o[2] + x[2] * p + z[2] * r]; }); }),
    { loop, uv: (i, j) => [j / S, (i * gap) / (d * 1.6)], shade: (i, j) => dark[j] });
}
function tassel(solid, o, way, d) { // whipped with thread, then frayed out
  const l = Math.hypot(...way) || 1, t = way.map((v) => v / l), [f] = frames([o, add(o, t, 0.01)], [1, 0, 0]), J = 54, L = d * 3.4;
  const at = (s, r, q) => add(add(add(o, t, s), f.x, Math.cos(q) * r), f.z, Math.sin(q) * r);
  solid.grid([range(24, () => at(-d * 0.3, 0, 0)), ...range(28, (s) => range(24, (q) => at(mix(-d * 0.3, d * 0.75, s), d * (0.56 + 0.07 * Math.abs(Math.sin(s * Math.PI * 5))) * Math.min(1, Math.sin(Math.min(1, s * 6) * Math.PI / 2) + 0.5), q * TAU)))], { uv: (k, j) => [j / 24, k * 0.5], shade: () => 0.8 });
  solid.grid(range(14, (s) => range(J, (q) => at(d * 0.7 + s * L * (1 + 0.07 * Math.sin(q * TAU * 9 + 1)), d * mix(0.5, 1.0, Math.sin(s * 1.5)) * (1 + 0.16 * Math.cos(q * TAU * 18) * Math.min(1, s * 3)), q * TAU))), { uv: (k, j) => [(j / J) * 3, k * 0.12], shade: (k, j) => (0.62 + 0.38 * Math.cos((j / J) * TAU * 18)) * (1 - k * 0.012) });
  solid.grid([range(J, (q) => at(d * 0.7 + L * 0.98, d, q * TAU)), range(J, () => at(d * 0.7 + L * 0.8, 0, 0))], { out: t, shade: () => 0.25 });
}
