// A small round plate for the chest: the first piece of armour. Everything about it is a number the player can change.
import * as T from 'three';
import { near } from './body.js';
import { bend } from './build.js';
import { TILE, SURFACE, finish } from './metals.js';

const cm = (v) => `${(v * 100).toFixed(1)} cm`, mm = (v) => `${(v * 1000).toFixed(1)} mm`, pct = (v) => `${Math.round(v * 100)}%`;
export const disk = {
  id: 'disk', name: 'Disk', slot: 'chest', section: 'misc',
  controls: [
    SURFACE,
    ['Shape', [
      { key: 'size', name: 'Size', min: 0.08, max: 0.28, step: 0.002, show: cm },
      { key: 'width', name: 'Width', min: 0.6, max: 1.5, step: 0.01, show: pct },
      { key: 'outline', name: 'Outline', min: -1, max: 1, step: 0.02, snap: 0.07, show: (v) => (v ? (v < 0 ? 'Diamond ' : 'Square ') + pct(Math.abs(v)) : 'Round') },
      { key: 'dome', name: 'Dome', min: 0, max: 0.05, step: 0.001, show: mm },
      { key: 'boss', name: 'Center stud', min: 0, max: 0.03, step: 0.001, show: mm },
      { key: 'rim', name: 'Rim', min: 0, max: 0.008, step: 0.0005, show: mm },
      { key: 'thick', name: 'Thickness', min: 0.001, max: 0.006, step: 0.0005, show: mm },
    ]],
    ['Position', [
      { key: 'y', name: 'Height', min: 1.1, max: 1.46, step: 0.002, show: cm },
      { key: 'x', name: 'Across', min: -0.1, max: 0.1, step: 0.002, snap: 0.006, show: (v) => (Math.abs(v) < 0.001 ? 'Centered' : cm(Math.abs(v)) + (v > 0 ? ' left' : ' right')) },
      { key: 'turn', name: 'Turn', min: -90, max: 90, step: 1, snap: 3, show: (v) => `${v}°` },
    ]],
  ],
  start: { metal: 'iron', finish: 'polished', size: 0.16, width: 1, outline: 0, dome: 0.016, boss: 0.01, rim: 0.003, thick: 0.002, x: 0, y: 1.39, turn: 0 },
  create: () => Object.assign(new T.Mesh(), { castShadow: true, receiveShadow: true }),
  shape: (p) => JSON.stringify({ ...p, metal: 0, finish: 0, x: 0, y: 0, turn: 0 }),
  update(p, node) { node.geometry.dispose(); node.geometry = build(p); },
  look(p, node) { node.material = finish(p.metal, p.finish, true); },
  seat,
};

const power = (p) => (p.outline < 0 ? 2 + p.outline * 0.85 : 2 + p.outline ** 2 * 9); // 2 is a circle, lower a diamond, higher a square
const halves = (p) => [(p.size / 2) * Math.sqrt(p.width), p.size / 2 / Math.sqrt(p.width)];  // wider means shorter: same amount of metal
const domeAt = (p, r) => p.dome * (1 - r * r);

function build(p) {
  const [a, b] = halves(p), e = power(p), SEG = 144, pos = [], uv = [], col = [], idx = [], centres = [];
  const ring = Array.from({ length: SEG }, (_, i) => {
    const t = (i / SEG) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), k = (Math.abs(c) ** e + Math.abs(s) ** e) ** (-1 / e);
    return [c * k * a, s * k * b];
  });
  const rimW = p.rim ? Math.min(0.35, (p.rim * 2.6) / Math.min(a, b)) : 0, stud = p.boss ? 0.24 : 0;
  // strips of rings from the centre outwards; a new strip starts wherever the metal has a crease
  const strip = (rows, back) => {
    const first = pos.length / 3;
    rows.forEach(([r, z, shade = 1]) => {
      if (r === 0) centres.push([pos.length / 3, back ? -1 : 1]);
      for (const [x, y] of ring) { pos.push(x * r, y * r, z); uv.push((x * r) / TILE + 0.3, (y * r) / TILE + 0.15); col.push(shade, shade, shade); }
    });
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < SEG; i++) {
      const q = first + j * SEG + i, w = first + j * SEG + ((i + 1) % SEG); idx.push(q, q + SEG, w + SEG, q, w + SEG, w);
    }
  };
  const span = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const dark = (r) => 1 - 0.55 * Math.max(stud ? Math.exp(-Math.abs(r - stud) / 0.035) : 0, rimW ? Math.exp(-Math.abs(1 - rimW - r) / 0.03) : 0); // grime gathers in the creases
  if (stud) strip(span(12, (t) => { const r = Math.sin((t * Math.PI) / 2); return [r * stud, domeAt(p, r * stud) + p.boss * Math.cos((t * Math.PI) / 2), r > 0.9 ? 1 - (r - 0.9) * 5 : 1]; }));
  strip(span(26, (t) => { const r = stud + (1 - rimW - stud) * t; return [r, domeAt(p, r), dark(r)]; }));
  if (rimW) strip(span(12, (t) => { const c = -Math.cos(t * Math.PI), r = 1 - rimW / 2 + (c * rimW) / 2; return [r, domeAt(p, r) + p.rim * Math.sin(t * Math.PI), t < 0.12 ? 0.55 + t * 3.7 : 1]; }));
  strip([[1, 0], [1, -p.thick]]);
  strip(span(12, (t) => [1 - t, domeAt(p, 1 - t) - p.thick, 0.7]), true);
  const geo = new T.BufferGeometry(); geo.setIndex(idx);
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  for (const [k, z] of centres) for (let i = 0; i < SEG; i++) geo.attributes.normal.setXYZ(k + i, 0, 0, z);
  geo.computeBoundingSphere();
  return geo;
}

// Lay the plate against the body: tilt it to the slope beneath, then bring it forward until it only just touches.
function seat(p, mesh) {
  const [a, b] = halves(p), e = power(p), R = Math.max(a, b) * 1.45, found = near(p.x, p.y, R * 1.3), th = (p.turn * Math.PI) / 180;
  if (!found.length) return;
  const mid = found.reduce((a, q) => (Math.hypot(q[0] - p.x, q[1] - p.y) < Math.hypot(a[0] - p.x, a[1] - p.y) ? q : a)), [cx, cy] = bend([p.x, p.y, mid[2]]), pts = found.map(bend).filter((q) => Math.hypot(q[0] - cx, q[1] - cy) <= R); // his chest as it is now
  const rho = (u, v) => (Math.abs(u / a) ** e + Math.abs(v / b) ** e) ** (1 / e);
  let n = 0, zx = 0, zy = 0, z0 = 0, xx = 0, yy = 0; // slopes from a straight-line fit in each direction
  const under = pts.filter(([x, y]) => { const dx = x - cx, dy = y - cy; return rho(dx * Math.cos(th) + dy * Math.sin(th), dy * Math.cos(th) - dx * Math.sin(th)) <= 1; });
  const mx = under.reduce((s, q) => s + q[0] - cx, 0) / under.length, my = under.reduce((s, q) => s + q[1] - cy, 0) / under.length;
  for (const [x, y, z] of under) { const dx = x - cx - mx, dy = y - cy - my; n++; z0 += z; zx += z * dx; zy += z * dy; xx += dx * dx; yy += dy * dy; }
  const sx = zx / xx, sy = zy / yy, z = z0 / n - sx * mx - sy * my;
  const N = new T.Vector3(-sx, -sy, 1).normalize(), U = new T.Vector3(1, 0, sx).normalize(), V = new T.Vector3().crossVectors(N, U);
  const u = U.clone().multiplyScalar(Math.cos(th)).addScaledVector(V, Math.sin(th)), v = new T.Vector3().crossVectors(N, u);
  let out = -1; const d = new T.Vector3();
  for (const q of pts) { d.set(q[0] - cx, q[1] - cy, q[2] - z); const r = rho(d.dot(u), d.dot(v)); if (r <= 1.03) out = Math.max(out, d.dot(N) - domeAt(p, Math.min(r, 1)) + p.thick); }
  mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(u, v, N));
  mesh.position.set(cx, cy, z).addScaledVector(N, out + 0.0006);
}
