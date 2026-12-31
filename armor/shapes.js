// Small modelling kit: every solid here is a grid of points (rows of rings). Metres, in the figure's own space.
import * as T from 'three';
export const TAU = Math.PI * 2;
export const mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const range = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i));

export class Solid { // everything made of one material
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  // rows of points; closed: each row is a ring whose last point repeats its first; loop: the last row repeats the first
  grid(rows, { closed = true, loop = false, uv = () => [0, 0], shade = () => 1, out, inward } = {}) {
    const H = rows.length, W = rows[0].length, first = this.pos.length / 3, N = new Float32Array(H * W * 3); let sign = 0;
    for (let k = 0; k < H; k++) {
      const row = rows[k], a = rows[loop ? (k + 1) % (H - 1) : Math.min(H - 1, k + 1)], b = rows[loop ? (k + H - 2) % (H - 1) : Math.max(0, k - 1)], tip = rows[k < H / 2 ? Math.min(H - 1, k + 1) : Math.max(0, k - 1)]; let mx = 0, my = 0, mz = 0;
      if (!out) { for (const p of row) { mx += p[0]; my += p[1]; mz += p[2]; } mx /= W; my /= W; mz /= W; }
      for (let j = 0; j < W; j++) {
        const j1 = closed ? (j + 1) % (W - 1) : Math.min(W - 1, j + 1), j2 = closed ? (j + W - 2) % (W - 1) : Math.max(0, j - 1), p = row[j];
        let tx = row[j1][0] - row[j2][0], ty = row[j1][1] - row[j2][1], tz = row[j1][2] - row[j2][2];
        if (tx * tx + ty * ty + tz * tz < 1e-14) { tx = tip[j1][0] - tip[j2][0]; ty = tip[j1][1] - tip[j2][1]; tz = tip[j1][2] - tip[j2][2]; } // the tip of a cap
        const sx = a[j][0] - b[j][0], sy = a[j][1] - b[j][1], sz = a[j][2] - b[j][2]; let nx = ty * sz - tz * sy, ny = tz * sx - tx * sz, nz = tx * sy - ty * sx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
        const q = (k * W + j) * 3; N[q] = nx; N[q + 1] = ny; N[q + 2] = nz;
        if (out) sign += nx * out[0] + ny * out[1] + nz * out[2]; else { const dx = p[0] - mx, dy = p[1] - my, dz = p[2] - mz; sign += (nx * dx + ny * dy + nz * dz) / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1); }
      }
    }
    const s = sign < 0 !== !!inward ? -1 : 1, { pos, nor, col, idx } = this;
    for (let k = 0, q = 0; k < H; k++) for (let j = 0; j < W; j++, q += 3) { const p = rows[k][j], t = uv(k, j, p), c = shade(k, j); pos.push(p[0], p[1], p[2]); nor.push(N[q] * s, N[q + 1] * s, N[q + 2] * s); this.uv.push(t[0], t[1]); col.push(c, c, c); }
    for (let k = 0; k < H - 1; k++) for (let j = 0; j < W - 1; j++) { const a = first + k * W + j, b = a + W; if (s > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
    return this;
  }
  geometry() {
    const g = new T.BufferGeometry(); g.setIndex(this.idx); for (const [k, a, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); return g;
  }
}
export function smooth(points, per = 8) { // a curve through the points
  return new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), false, 'centripetal').getPoints((points.length - 1) * per).map((v) => [v.x, v.y, v.z]);
}
export function even(points, gap) { // the same curve with its points gap apart
  const d = [0]; for (let i = 1; i < points.length; i++) d.push(d[i - 1] + Math.hypot(...add(points[i], points[i - 1], -1)));
  const n = Math.max(2, Math.round(d[d.length - 1] / gap)); let i = 0;
  return range(n, (t) => { const s = t * d[d.length - 1]; while (i < d.length - 2 && d[i + 1] < s) i++; const f = (s - d[i]) / (d[i + 1] - d[i] || 1); return points[i].map((v, k) => mix(v, points[i + 1][k], f)); });
}
export function frames(path, x0, loop = false) { // directions across the path that never twist suddenly; a loop meets itself
  let x = x0; const n = path.length, F = path.map((o, i) => {
    const a = path[loop ? (i + n - 2) % (n - 1) : Math.max(0, i - 1)], b = path[loop ? (i + 1) % (n - 1) : Math.min(n - 1, i + 1)], t = unit(add(b, a, -1)); x = unit(add(x, t, -dot(x, t))); return { o, t, x, z: cross(t, x) };
  });
  if (loop) { const a = F[0], b = F[n - 1], w = Math.atan2(dot(a.x, b.z), dot(a.x, b.x)); F.forEach((f, i) => { const k = (w * i) / (n - 1), c = Math.cos(k), s = Math.sin(k); [f.x, f.z] = [f.x.map((v, q) => v * c + f.z[q] * s), f.z.map((v, q) => v * c - f.x[q] * s)]; }); }
  return F;
}
export function tube(solid, path, r, { sides = 10, loop = false, scale = 0.16, x = [0, 1, 0], caps = !loop } = {}) {
  const F = frames(path, x, loop), rad = typeof r === 'function' ? r : () => r, n = F.length - 1; let s = 0; const S = F.map((f, i) => (s += i ? Math.hypot(...add(f.o, F[i - 1].o, -1)) : 0));
  const ring = (f, q) => range(sides, (t) => add(add(f.o, f.x, Math.cos(t * TAU) * q), f.z, Math.sin(t * TAU) * q)), rows = F.map((f, i) => ring(f, rad(i / n)));
  if (caps) { rows.unshift(ring({ ...F[0], o: add(F[0].o, F[0].t, -rad(0) * 0.35) }, 0), ring({ ...F[0], o: add(F[0].o, F[0].t, -rad(0) * 0.25) }, rad(0) * 0.7)); rows.push(ring({ ...F[n], o: add(F[n].o, F[n].t, rad(1) * 0.25) }, rad(1) * 0.7), ring({ ...F[n], o: add(F[n].o, F[n].t, rad(1) * 0.35) }, 0)); S.unshift(0, 0); S.push(s, s); }
  return solid.grid(rows, { loop, uv: (k, j) => [((j / sides) * TAU * rad(0.5)) / scale, S[k] / scale] });
}
// a flat band along frames {o, x: across, z: outwards}, half wide and thick, with softened edges. uv: metres along / 0.2, 0..1 across
export function strap(solid, F, half, thick, { loop = false, shade, metric } = {}) { // metric: metres / metric both ways, for metals
  const b = Math.min(thick * 0.45, (typeof half === 'function' ? half(0) : half) * 0.3); // each: across, out, and a small bevel
  const ring = [[-1, 1, b, 0], [-0.5, 1, 0, 0], [0, 1, 0, 0], [0.5, 1, 0, 0], [1, 1, -b, 0], [1, 1, 0, -b], [1, 0, 0, b], [1, 0, -b, 0], [0, 0, 0, 0], [-1, 0, b, 0], [-1, 0, 0, b], [-1, 1, 0, -b], [-1, 1, b, 0]];
  const H = typeof half === 'function' ? half : () => half; let s = 0; const n = F.length - 1, S = F.map((f, i) => (s += i ? Math.hypot(...add(f.o, F[i - 1].o, -1)) : 0));
  const rows = F.map((f, i) => ring.map(([u, w, dx, dz]) => add(add(f.o, f.x, u * H(i / n) + dx), f.z, w * thick + dz)));
  solid.grid(rows, { loop, shade, uv: (k, j) => (metric ? [S[k] / metric, (ring[j][0] * H(k / n)) / metric] : [S[k] / 0.2, 0.5 + (ring[j][0] * H(k / n) + ring[j][2]) / (2 * H(k / n))]) });
  if (!loop) for (const k of [0, n]) { const f = F[k], t = unit(add(F[k ? n : 1].o, F[k ? n - 1 : 0].o, -1)); solid.grid([rows[k], rows[k].map(() => add(f.o, f.z, thick / 2))], { out: t.map((v) => (k ? v : -v)), uv: () => [S[k] / 0.2, 0.5] }); }
}
export function dome(solid, at, r, high, { sides = 16, scale = 0.16 } = {}) { // a stud: at(x, y, z) turns local points into place
  solid.grid(range(6, (t) => { const a = (t * Math.PI) / 2; return range(sides, (q) => at(Math.cos(q * TAU) * r * Math.cos(a), Math.sin(q * TAU) * r * Math.cos(a), high * Math.sin(a))); }), { uv: (k, j) => [(j / sides) * 0.2, k * 0.01 + r / scale], shade: (k) => (k ? 1 : 0.65) });
}
