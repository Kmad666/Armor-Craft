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
  grid(rows, { closed = true, loop = false, uv = () => [0, 0], shade = () => 1, out } = {}) {
    const H = rows.length, W = rows[0].length, first = this.pos.length / 3, N = []; let sign = 0;
    const j0 = (j, d) => (closed ? (j + d + W - 1) % (W - 1) : Math.min(W - 1, Math.max(0, j + d))), k0 = (k, d) => (loop ? (k + d + H - 1) % (H - 1) : Math.min(H - 1, Math.max(0, k + d)));
    for (let k = 0; k < H; k++) {
      const mid = out ? null : rows[k].reduce((s, p) => add(s, p, 1 / W), [0, 0, 0]);
      for (let j = 0; j < W; j++) {
        let k1 = k, n = [0, 0, 0]; const across = () => add(rows[k1][j0(j, 1)], rows[k1][j0(j, -1)], -1); let t = across();
        if (Math.hypot(...t) < 1e-7) { k1 = k < H / 2 ? k0(k, 1) : k0(k, -1); t = across(); } // the tip of a cap
        n = unit(cross(t, add(rows[k0(k, 1)][j], rows[k0(k, -1)][j], -1))); N.push(n); sign += out ? dot(n, out) : dot(n, unit(add(rows[k][j], mid, -1)));
      }
    }
    const s = sign < 0 ? -1 : 1;
    rows.forEach((row, k) => row.forEach((p, j) => { const n = N[k * W + j]; this.pos.push(...p); this.nor.push(n[0] * s, n[1] * s, n[2] * s); this.uv.push(...uv(k, j, p)); const c = shade(k, j); this.col.push(c, c, c); }));
    for (let k = 0; k < H - 1; k++) for (let j = 0; j < W - 1; j++) { const a = first + k * W + j, b = a + W; if (s > 0) this.idx.push(a, a + 1, b, a + 1, b + 1, b); else this.idx.push(a, b, a + 1, a + 1, b, b + 1); }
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
  solid.grid(range(6, (t) => { const a = (t * Math.PI) / 2; return range(sides, (q) => at(Math.cos(q * TAU) * r * Math.cos(a), Math.sin(q * TAU) * r * Math.cos(a), high * Math.sin(a))); }), { uv: (k, j) => [(j / sides) * 0.2, k * 0.01 + r / scale], shade: (k) => (k ? 1 : 0.5) });
}
