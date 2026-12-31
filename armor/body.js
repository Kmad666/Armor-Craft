// The front of the dressed body as a height map: how far forward (z) it reaches at every (x, y).
// Armour rests on this, so plates sit on the clothes and never cut into them.
const X0 = -0.24, Y0 = 0.96, STEP = 0.004, NX = 121, NY = 162;
const base = new Float32Array(NX * NY).fill(-9), layers = {}; // layers: things that go on and come off, like the tunic
export function setLayer(name, object) { if (object) addSurface(object, (layers[name] = new Float32Array(NX * NY).fill(-9))); else delete layers[name]; }
export function addSurface(object, field = base) {
  object.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.position) return;
    const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count, at = (k) => (ix ? ix.getX(k) : k);
    for (let t = 0; t < n; t += 3) {
      const [a, b, c] = [at(t), at(t + 1), at(t + 2)];
      if (p.getZ(a) < 0 && p.getZ(b) < 0) continue;
      const ax = (p.getX(a) - X0) / STEP, ay = (p.getY(a) - Y0) / STEP, bx = (p.getX(b) - X0) / STEP, by = (p.getY(b) - Y0) / STEP, cx = (p.getX(c) - X0) / STEP, cy = (p.getY(c) - Y0) / STEP;
      const D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(D) < 1e-9) continue;
      for (let j = Math.max(0, Math.ceil(Math.min(ay, by, cy))); j <= Math.min(NY - 1, Math.max(ay, by, cy)); j++)
        for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); i <= Math.min(NX - 1, Math.max(ax, bx, cx)); i++) {
          const u = ((by - cy) * (i - cx) + (cx - bx) * (j - cy)) / D, v = ((cy - ay) * (i - cx) + (ax - cx) * (j - cy)) / D;
          if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
          const z = u * p.getZ(a) + v * p.getZ(b) + (1 - u - v) * p.getZ(c), k = j * NX + i;
          if (z > field[k]) field[k] = z;
        }
    }
  });
}
// Every known surface point within r of (x, y).
export function near(x, y, r) {
  const out = [], maps = [base, ...Object.values(layers)], high = (k) => Math.max(...maps.map((m) => m[k]));
  for (let j = Math.max(0, Math.ceil((y - r - Y0) / STEP)); j < NY && Y0 + j * STEP <= y + r; j++)
    for (let i = Math.max(0, Math.ceil((x - r - X0) / STEP)); i < NX && X0 + i * STEP <= x + r; i++)
    { const z = high(j * NX + i); if (z > -1) out.push([X0 + i * STEP, Y0 + j * STEP, z]); }
  return out;
}
