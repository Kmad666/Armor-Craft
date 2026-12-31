// The head piece: a plain bowl that other parts bolt on to, and face covers that hinge at its temples and swing up.
import * as T from 'three';
import { Solid, TAU, add, cross, dome, even, mix, range, step, tube, unit } from './shapes.js';
import { SURFACE, finish } from './metals.js';

const MID = 0.059, BROW = 1.822, PIVOT = 1.836, EYE = 1.793, TILE = 0.16, GAP = 0.0065, STEEL = 0.0017; // his head: its middle front to back, and heights of brow, hinge and eyes
const cm = (v) => `${(v * 100).toFixed(1)} cm`, mm = (v) => `${(v * 1000).toFixed(1)} mm`, pct = (v) => `${Math.round(v * 100)}%`;
let skull = null; // the outside of his head as [x, y, z]
export function meetHead(figure) {
  const best = new Map(); figure.traverse((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 1.66) continue; const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z - MID), k = Math.round(y / 0.006) * 100 + Math.round((Math.atan2(x, z - MID) / TAU + 0.5) * 40); if (!best.has(k) || best.get(k)[3] < r) best.set(k, [x, y, z, r]); } });
  skull = [...best.values()];
}

// ---- the bowl, as numbers: where its surface is at any height
function profile(k, q) { // q from 0 at the brow to a right angle at the top: [how wide, how high]
  const c = Math.max(0, Math.cos(q)), s = Math.sin(q); if (k < 0) { const e = 1 + 0.72 * k; return [c ** e, s ** e]; } return [c, mix(s, q / (Math.PI / 2), k)];
}
export function bowl(p) {
  let high = p.tall * (1 + 0.45 * Math.max(0, p.crown)), grow = 1; const table = range(64, (t) => profile(p.crown, (t * Math.PI) / 2));
  const wide = (h) => { if (h <= 0) return 1; if (h >= 1) return 0; let i = 1; while (table[i][1] < h) i++; const [r0, h0] = table[i - 1], [r1, h1] = table[i]; return mix(r0, r1, (h - h0) / (h1 - h0 || 1)); };
  const at = (h) => MID + p.lean * Math.max(0, h) ** 1.5, side = () => 0.095 * grow, front = () => 0.113 * grow, back = () => 0.113 * grow;
  const depth = (a) => { const d = (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180) / Math.PI; return mix(p.sides * step(38, 78, d), p.nape, step(100, 145, d)); }; // how far below the brow the edge hangs
  const flare = (y) => (y < BROW ? 1 + p.flare * ((BROW - y) / 0.1) ** 1.6 : wide((y - BROW) / high));
  const place = (a, y, out = 0) => { const h = (y - BROW) / high, r = flare(y), s = Math.sin(a), c = Math.cos(a); return [s * (side() * r + out), y, at(h) + c * ((c > 0 ? front() : back()) * r + out)]; };
  const inside = ([x, y, z]) => { if (y > BROW + high) return -1; const h = (y - BROW) / high, dz = z - at(h), a = Math.atan2(x / side(), dz / (dz > 0 ? front() : back())); if (y < BROW - depth(a) - 0.002) return -1; return (flare(y) - Math.hypot(x / side(), dz / (dz > 0 ? front() : back()))) * 0.1; }; // how deep a point is in the bowl
  if (skull) for (let i = 0; i < 40 && skull.some((q) => q[1] > BROW + 0.004 && (q[1] > BROW + high - 0.006 || inside(q) < 0.0035)); i++) { grow *= 1.006; high *= 1.03; } // never smaller than his head
  return { high, table, depth, flare, place, inside, at, side, front, back, top: BROW + high };
}

const SOCKETS = ['crest', 'nape', 'left', 'right'];
const STEELY = { shape: (p) => JSON.stringify({ ...p, metal: 0, finish: 0, raise: 0 }) };
export const helmet = {
  id: 'helmet', name: 'Bowl', slot: 'helmet', section: 'head', group: 'helmet', head: true, ...STEELY,
  controls: [
    SURFACE,
    ['Crown', [
      { key: 'crown', name: 'Top', min: -1, max: 1, step: 0.02, snap: 0.06, show: (v) => (v ? (v < 0 ? 'Flat ' : 'Pointed ') + pct(Math.abs(v)) : 'Round') },
      { key: 'tall', name: 'Height', min: 0.09, max: 0.22, step: 0.002, show: cm },
      { key: 'lean', name: 'Lean', min: -0.06, max: 0.06, step: 0.002, snap: 0.005, show: (v) => (v ? cm(Math.abs(v)) + (v < 0 ? ' back' : ' forward') : 'Upright') },
      { key: 'comb', name: 'Ridge', min: 0, max: 0.04, step: 0.001, show: (v) => (v ? mm(v) : 'None') },
    ]],
    ['Edge', [
      { key: 'sides', name: 'Sides', min: 0, max: 0.12, step: 0.002, show: cm },
      { key: 'nape', name: 'Back of the neck', min: 0, max: 0.13, step: 0.002, show: cm },
      { key: 'flare', name: 'Flare', min: -0.05, max: 0.5, step: 0.01, snap: 0.02, show: (v) => (v ? pct(v) : 'Straight') },
      { key: 'rim', name: 'Rolled rim', min: 0, max: 0.005, step: 0.0002, show: (v) => (v ? mm(v) : 'Plain') },
      { key: 'rivets', name: 'Rivets', min: 0, max: 32, step: 2, show: (v) => (v ? String(v) : 'None') },
    ]],
  ],
  start: { metal: 'iron', finish: 'polished', crown: 0.22, tall: 0.106, lean: 0, comb: 0, sides: 0.04, nape: 0.06, flare: 0, rim: 0.0026, rivets: 16 },
  create() { const g = new T.Group(), m = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial()); m.name = 'metal'; m.castShadow = m.receiveShadow = true; g.add(m); for (const s of SOCKETS) { const o = new T.Object3D(); o.name = s; g.add(o); } return g; },
  look(p, node) { node.children[0].material = finish(p.metal, p.finish, true); },
  update(p, node) {
    const b = bowl(p), S = new Solid(), W = 96, up = 34, down = 12;
    const sheet = (lift) => { const rows = []; for (let k = 0; k <= up; k++) { const [r, h] = profile(p.crown, ((1 - k / up) * Math.PI) / 2), hh = BROW + h * b.high; rows.push(range(W, (t) => { const a = t * TAU, s = Math.sin(a), c = Math.cos(a); return [s * Math.max(0, b.side() * r - lift * Math.min(1, r * 3)), hh - lift * (1 - r), b.at(h) + c * Math.max(0, (c > 0 ? b.front() : b.back()) * r - lift * Math.min(1, r * 3))]; })); }
      for (let k = 1; k <= down; k++) rows.push(range(W, (t) => b.place(t * TAU, BROW - (b.depth(t * TAU) + 0.0005) * (k / down), -lift))); return rows; };
    const outer = sheet(0), inner = sheet(STEEL), arc = outer[0].map(() => [0]); for (let k = 1; k <= up + down; k++) arc.forEach((l, j) => l.push(l[k - 1] + Math.hypot(...add(outer[k][j], outer[k - 1][j], -1)))); // the hammer marks spread from the top, like unrolling a dish
    const uv = (k, j) => [(Math.sin((j / W) * TAU) * arc[j][k] * 0.85) / TILE + 0.2, (Math.cos((j / W) * TAU) * arc[j][k] * 0.85) / TILE + 0.65];
    S.grid(outer, { uv, shade: (k) => 1 - 0.35 * step(up + down - 2, up + down, k) }); S.grid(inner, { uv, inward: true, shade: () => 0.4 });
    const edge = outer[up + down], low = inner[up + down]; S.grid([edge, low], { out: [0, -1, 0], uv: (k, j) => uv(up + down, j) }); if (p.rim) tube(S, edge.map((q, i) => q.map((v, k) => (v + low[i][k]) / 2)), p.rim, { sides: 10, loop: true, x: [0, 1, 0] });
    const pin = (a, y, r, h) => { const o = b.place(a, y), u = unit(add(b.place(a + 0.02, y), b.place(a - 0.02, y), -1)), v = unit(add(b.place(a, y + 0.002), b.place(a, y - 0.002), -1)), n = cross(u, v); dome(S, (x, q, z) => add(add(add(o, u, x), v, q), n, z), r, h, { sides: 12 }); };
    for (let i = 0; i < p.rivets; i++) { const a = ((i + 0.5) / p.rivets) * TAU; pin(a, BROW - b.depth(a) + 0.009 + p.rim, 0.0042, 0.0032); }
    for (const a of [Math.PI / 2, -Math.PI / 2]) pin(a, PIVOT, 0.0055, 0.003); // where a face cover hinges
    if (p.comb) { // a ridge from brow to nape
      const line = [...range(40, (t) => { const [r, h] = profile(p.crown, (t * Math.PI) / 2); return [r, h, 1]; }), ...range(40, (t) => { const [r, h] = profile(p.crown, ((1 - t) * Math.PI) / 2); return [r, h, -1]; }).slice(1)].map(([r, h, s]) => [0, BROW + h * b.high, b.at(h) + s * (s > 0 ? b.front() : b.back()) * r]);
      const n = line.length - 1; S.grid(line.map((o, i) => { const t = add(line[Math.min(n, i + 1)], line[Math.max(0, i - 1)], -1), out = unit([0, t[2] < 0 ? -t[2] : t[2], t[2] < 0 ? t[1] : -t[1]]), h = p.comb * step(0, 0.16, i / n) * step(1, 0.84, i / n) + 0.0005; const sec = [[-1.3, -0.002], [-0.75, h * 0.35], [-0.28, h * 0.88], [0, h], [0.28, h * 0.88], [0.75, h * 0.35], [1.3, -0.002], [0, -0.003], [-1.3, -0.002]]; return sec.map(([x, y]) => add([o[0] + x * 0.007, o[1], o[2]], out, y)); }), { uv: (k, j, q) => [q[2] / TILE, (q[1] + q[0]) / TILE] });
    }
    const m = node.children[0]; m.geometry.dispose(); m.geometry = S.geometry();
    const put = (name, q) => node.getObjectByName(name).position.set(...q); put('crest', [0, b.top, b.at(1)]); put('nape', b.place(Math.PI, BROW - b.depth(Math.PI))); put('left', b.place(Math.PI / 2, PIVOT)); put('right', b.place(-Math.PI / 2, PIVOT)); // where later parts will be fixed
  },
};

// ---- face covers. All four are cut from one curved face, front to temple, between a top and a bottom edge.
function face(p, b) {
  const chin = p.chin, k = p.pinch ?? 0; let room = 0;
  const bump = (y) => { const t = (y - chin) / (BROW + 0.016 - chin), s = Math.min(1, Math.max(0, t)); return mix(step(-0.35, 0.42, s) * (1 - step(0.5, 1, s)), s < 0.42 ? mix(0.42, 1, s / 0.42) : (1 - s) / 0.58, k); };
  const reach = (y, c) => { const o = b.flare(Math.max(y, BROW - 0.02)); return b.front() * o + GAP + STEEL + (room * step(BROW + 0.014, BROW - 0.02, y) + p.snout * bump(y)) * 1; };
  const surface = (a, y) => { const th = (a * Math.PI) / 2, s = Math.sin(th), c = Math.max(0, Math.cos(th)), o = b.flare(Math.max(y, BROW - 0.02)), rs = b.side() * o + GAP + STEEL, rf = b.front() * o + GAP + STEEL, push = reach(y, c) - rf; return [s * rs, y, b.at(0) + c * rf + push * c ** (1.4 + 2.4 * k)]; };
  const top = (a) => mix(BROW + 0.016, PIVOT + 0.012, step(0.5, 1, Math.abs(a))), bottom = (a) => mix(chin, PIVOT - 0.013, step(p.wrap ?? 0.35, 1, Math.abs(a)));
  if (skull) for (let i = 0; i < 24; i++) { // clear of his nose and chin
    const tight = skull.some(([x, y, z]) => { if (z < MID + 0.05 || y < chin || y > BROW) return false; const a = (Math.asin(Math.min(1, Math.abs(x) / (b.side() + GAP))) * 2) / Math.PI; return y > bottom(a) && surface(a, y)[2] < z + 0.007; }); if (!tight) break; room += 0.003; }
  return { at: (a, v) => surface(a, mix(bottom(a), top(a), v)), surface, top, bottom, hinge: [0, PIVOT, b.at(0)], out: b.side() * b.flare(PIVOT) + GAP + STEEL };
}
// a curved plate with real holes and real thickness. keep(s, y) is above zero where there is metal; s runs along the face from the middle.
function plate(S, f, keep, U = 116, V = 72) {
  const P = [], N = [], K = [], M = [], W = U + 1, id = (i, j) => j * W + i;
  for (let j = 0; j <= V; j++) { const row = range(U, (t) => f.at(t * 2 - 1, j / V)), s = [0]; for (let i = 1; i <= U; i++) s.push(s[i - 1] + Math.hypot(...add(row[i], row[i - 1], -1))); const mid = s[U / 2]; row.forEach((q, i) => { P.push(q); M.push(((i / U) * 2 - 1) * 0.165); K.push(keep(s[i] - mid, q[1])); }); }
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) N.push(unit(cross(add(P[id(Math.min(U, i + 1), j)], P[id(Math.max(0, i - 1), j)], -1), add(P[id(i, Math.min(V, j + 1))], P[id(i, Math.max(0, j - 1))], -1))));
  const tri = [], walls = [], cuts = new Map();
  const cut = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!cuts.has(k)) { const t = K[a] / (K[a] - K[b]); P.push(add(P[a], add(P[b], P[a], -1), t)); N.push(unit(add(N[a], add(N[b], N[a], -1), t))); M.push(mix(M[a], M[b], t)); K.push(0); cuts.set(k, P.length - 1); } return cuts.get(k); };
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
    const q = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)], poly = []; if (q.every((v) => K[v] <= 0)) continue; let leave = -1, enter = -1;
    q.forEach((a, e) => { const c = q[(e + 1) % 4]; if (K[a] > 0) poly.push(a); if (K[a] > 0 !== K[c] > 0) { const x = cut(a, c); poly.push(x); if (K[a] > 0) leave = x; else enter = x; } });
    for (let e = 1; e < poly.length - 1; e++) tri.push(poly[0], poly[e], poly[e + 1]); if (leave >= 0 && enter >= 0) walls.push([leave, enter]);
    if (j === 0 && K[q[0]] > 0 && K[q[1]] > 0) walls.push([q[0], q[1]]); if (j === V - 1 && K[q[2]] > 0 && K[q[3]] > 0) walls.push([q[2], q[3]]); if (i === 0 && K[q[0]] > 0 && K[q[3]] > 0) walls.push([q[3], q[0]]); if (i === U - 1 && K[q[1]] > 0 && K[q[2]] > 0) walls.push([q[1], q[2]]);
  }
  const first = S.pos.length / 3, n = P.length, back = P.map((q, i) => add(q, N[i], -STEEL));
  const put = (q, m, s, y, c) => { S.pos.push(...q); S.nor.push(...m); S.uv.push(s / TILE + 0.4, y / TILE); S.col.push(c, c, c); return S.pos.length / 3 - 1; };
  const near = (i) => mix(0.55, 1, step(0, 0.0035, K[i])); for (let i = 0; i < n; i++) put(P[i], N[i], M[i], P[i][1], near(i)); for (let i = 0; i < n; i++) put(back[i], N[i].map((v) => -v), M[i], P[i][1], 0.4);
  for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [tri[t], tri[t + 1], tri[t + 2]]; S.idx.push(first + a, first + b, first + c, first + n + a, first + n + c, first + n + b); }
  for (const [a, b] of walls) { const m = unit(cross(N[a], add(P[b], P[a], -1))).map((v) => -v), w = [put(P[a], m, M[a], P[a][1], 0.7), put(P[b], m, M[b], P[b][1], 0.7), put(back[b], m, M[b], P[b][1], 0.5), put(back[a], m, M[a], P[a][1], 0.5)]; S.idx.push(w[1], w[0], w[3], w[1], w[3], w[2]); }
}
const pill = (s, y, s0, y0, half, r) => Math.hypot(Math.max(0, Math.abs(s - s0) - half), y - y0) - r; // distance outside a rounded slot
const RAISE = ['Hinge', [{ key: 'raise', name: 'Swing up', min: 0, max: 105, step: 1, show: (v) => (v < 1 ? 'Down' : v > 99 ? 'Up' : `${Math.round(v)}°`) }, { key: 'raise', name: 'Move to', type: 'moves', from: [['down', 'Down', 0], ['half', 'Half', 45], ['up', 'Up', 100]] }]];
const CHIN = { key: 'chin', name: 'Length', min: 1.655, max: 1.75, step: 0.001, flip: true, show: (v) => (v < 1.675 ? 'Below the chin' : v < 1.705 ? 'Chin' : v < 1.735 ? 'Mouth' : 'Nose') };
const SNOUT = (max) => ({ key: 'snout', name: 'Bulge', min: 0, max, step: 0.002, show: cm }), PINCH = { key: 'pinch', name: 'Point', min: 0, max: 1, step: 0.02, show: (v) => (v ? pct(v) : 'Rounded') };
const cover = (id, name, controls, start, build) => ({
  id, name, slot: 'face', section: 'head', group: 'face', head: true, needs: 'helmet', hinged: true, spare: id !== 'visor', ...STEELY, controls: [RAISE, SURFACE, ...controls], start: { metal: 'iron', finish: 'polished', raise: 0, ...start },
  create() { const g = new T.Group(), h = new T.Group(), m = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial()); h.name = 'hinge'; m.name = 'metal'; m.castShadow = m.receiveShadow = true; h.add(m); g.add(h); return g; },
  look(p, node) { node.getObjectByName('metal').material = finish(p.metal, p.finish, true); },
  update(p, node) {
    const b = bowl(helmet.params), f = face(p, b), S = new Solid(); build(S, f, p);
    for (const m of [1, -1]) { const at = (x, y, z) => [m * (f.out + z), f.hinge[1] + y, f.hinge[2] + x]; dome(S, at, 0.0125, 0.0035, { sides: 28 }); dome(S, (x, y, z) => at(x, y, z + 0.003), 0.0055, 0.0032, { sides: 18 }); } // the hinge
    const g = S.geometry(), m = node.getObjectByName('metal'); m.geometry.dispose(); g.translate(...f.hinge.map((v) => -v)); m.geometry = g; node.children[0].position.set(...f.hinge); node.userData.hinge = f.hinge; node.userData.bowl = b;
    const v = g.attributes.position, near = []; for (let i = 0; i < v.count; i += 23) if (Math.abs(v.getX(i)) < 0.085) near.push([v.getX(i), v.getY(i), v.getZ(i)]); node.userData.feel = near;
  },
  // swing about the hinge. The arms ride out along a short slot to pass the bowl; past that, the cover has gone as far as it can.
  swing(p, node) {
    const { hinge: [, hy, hz], bowl: b, feel } = node.userData, hits = (c, s, t) => feel.some(([x, y, z]) => b.inside([x, hy + y * c + z * s + s * t, hz - y * s + z * c + c * t]) > -0.001);
    let turn = 0, slide = 0; for (let d = 0; ; d = Math.min(p.raise, d + 3)) { const c = Math.cos((d * Math.PI) / 180), s = Math.sin((d * Math.PI) / 180); let t = 0; while (t <= 0.036 && hits(c, s, t)) t += 0.003; if (t > 0.036) break; turn = d; slide = t; if (d >= p.raise) break; }
    const a = (turn * Math.PI) / 180, h = node.children[0]; h.rotation.x = -a; h.position.set(0, hy + Math.sin(a) * slide, hz + Math.cos(a) * slide); node.userData.open = turn;
  },
});
const edges = (S, f, r = 0.0021) => { for (const v of [0, 1]) tube(S, range(90, (t) => f.at(t * 2 - 1, v)), r, { sides: 8 }); };
const breaths = (n, y0) => { const out = []; for (let i = 0; i < n; i++) { const row = i % 3, col = Math.floor(i / 3); for (const m of [-1, 1]) out.push([m * (0.02 + col * 0.0115 + (row % 2) * 0.0057), y0 - row * 0.0115]); } return out; };
const plated = (S, f, p) => {
  const h = breaths(p.holes, 1.748), half = p.slit / 2;
  plate(S, f, (s, y) => { let d = Math.min(...[-1, 1].map((m) => pill(s, y, m * (0.007 + p.sight / 2 + half), EYE, p.sight / 2, half))); if (y < 1.756) for (const [x, q] of h) d = Math.min(d, Math.hypot(s - x, y - q) - 0.0034); return d; }); edges(S, f);
};
const SIGHT = ['Sight and air', [{ key: 'slit', name: 'Eye slit', min: 0.004, max: 0.018, step: 0.0005, show: mm }, { key: 'sight', name: 'Slit width', min: 0.02, max: 0.05, step: 0.001, show: cm }, { key: 'holes', name: 'Breathing holes', min: 0, max: 15, step: 1, show: (v) => (v ? `${v} a side` : 'None') }]];
export const covers = [
  cover('visor', 'Visor', [['Shape', [CHIN, SNOUT(0.06), PINCH]], SIGHT], { chin: 1.668, snout: 0.02, pinch: 0.15, slit: 0.008, sight: 0.04, holes: 9 }, plated),
  cover('hounskull', 'Pig face', [['Shape', [CHIN, SNOUT(0.14), PINCH]], SIGHT], { chin: 1.664, snout: 0.085, pinch: 0.85, slit: 0.007, sight: 0.036, holes: 12 }, plated),
  cover('grille', 'Grille', [['Shape', [CHIN, SNOUT(0.06), { key: 'bars', name: 'Upright bars', min: 1, max: 13, step: 1, show: String }, { key: 'rungs', name: 'Cross bars', min: 0, max: 5, step: 1, show: String }, { key: 'gauge', name: 'Bar thickness', min: 0.0016, max: 0.005, step: 0.0002, show: (v) => mm(v * 2) }]]], { chin: 1.668, snout: 0.022, bars: 7, rungs: 2, gauge: 0.0024 }, (S, f, p) => {
    edges(S, f, p.gauge * 1.35); for (let i = 0; i < p.bars; i++) { const a = p.bars === 1 ? 0 : mix(-0.66, 0.66, i / (p.bars - 1)); tube(S, range(36, (t) => f.at(a, t)), p.gauge, { sides: 10, x: [1, 0, 0] }); }
    for (let i = 0; i < p.rungs; i++) { const v = (i + 1) / (p.rungs + 1); tube(S, range(80, (t) => f.at(mix(-0.94, 0.94, t), v)), p.gauge, { sides: 10 }); }
  }),
  cover('goggle', 'Eye guard', [['Shape', [{ key: 'eyes', name: 'Eye openings', min: 0.011, max: 0.019, step: 0.0005, show: (v) => cm(v * 2) }, { key: 'nose', name: 'Nose guard', min: 0, max: 0.075, step: 0.001, show: (v) => (v < 0.012 ? 'Short' : cm(v)) }, SNOUT(0.03)]]], { eyes: 0.0145, nose: 0.035, snout: 0.006, chin: 1.69, wrap: 0.3 }, (S, f, p) => {
    const eye = (s, y) => Math.min(...[-1, 1].map((m) => Math.hypot((s - m * 0.034) / 1.32, y - EYE) - p.eyes)), rim = (s, y) => Math.max(p.eyes + 0.0105 - Math.min(...[-1, 1].map((m) => Math.hypot((s - m * 0.034) / 1.32, y - EYE))), y - (EYE + 0.008), 0.0105 - Math.hypot(s, Math.max(0, EYE - p.nose - y, 0)) - 0.002 * (y < EYE - p.nose ? 1 : 0));
    plate(S, f, (s, y) => Math.min(eye(s, y), rim(s, y))); tube(S, range(90, (t) => f.at(t * 2 - 1, 1)), 0.0021, { sides: 8 });
  }),
];
for (const c of covers) if (c.id === 'goggle') c.start.chin = 1.69;
