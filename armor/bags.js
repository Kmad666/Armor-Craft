// Bags that hang from a belt, and the ring where a scabbard or a bundle of arrows will hang.
import { TAU, add, dome, even, mix, range, smooth, step, strap, tube } from './shapes.js';
import { lean } from './waist.js';

export const BAGS = [['none', 'None'], ['pouch', 'Pouch'], ['purse', 'Drawstring']];
// Local space for a hanging thing: x along the belt, y up, z away from the body, from the middle of the belt's outer face.
export function spot(wrap, band, a, out, depth) {
  const f = band.frame(a, out), y0 = band.yc(a), r0 = Math.hypot(f.o[0], f.o[2] - 0.028), t = lean(wrap, a, y0 - band.half, r0, depth), c = Math.cos(t), s = Math.sin(t);
  const side = [Math.cos(a), 0, -Math.sin(a)], n = [Math.sin(a), 0, Math.cos(a)], up = [-n[0] * s, c, -n[2] * s], z = [n[0] * c, s, n[2] * c], low = -band.half; // it hinges at the belt's lower edge
  return (x, y, q) => { if (y > low) return add(add(add(f.o, f.t, x), f.x, y), f.z, q); const o = add(f.o, f.x, low); return add(add(add(o, side, x), up, y - low), z, q); };
}
// a loop of leather over the belt: half wide, going from depth back to front
export function sling(solid, at, x, half, high, back, front, thick = 0.0024) {
  const c = 0.004, F = [], dir = (x, y, z) => add(at(x, y, z), at(0, 0, 0), -1);
  for (const [k, cy, cz] of [[0, high - c, front - c], [1, c - high, front - c], [2, c - high, back + c], [3, high - c, back + c]]) for (let i = 0; i <= 4; i++) { const t = ((k + i / 4) * Math.PI) / 2, y = cy + c * Math.cos(t), z = cz + c * Math.sin(t); F.push({ o: at(x, y, z), x: dir(1, 0, 0), z: dir(0, Math.cos(t), Math.sin(t)) }); }
  F.push(F[0]); strap(solid, F, half, thick, { loop: true });
}
const sgn = (v, p) => Math.sign(v) * Math.abs(v) ** p;
function pouch(kit, at, s, top) {
  const W = 0.066 * s, H = 0.135 * s, D = 0.05 * s, y0 = top - 0.004, hw = (t) => W * mix(0.86, 1, step(0, 0.7, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 2.6)) , dp = (t) => D * mix(0.42, 1, step(0, 0.62, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2.4));
  const uv = (x, y) => [x / 0.2, y / 0.05], body = (t, q) => { const c = Math.cos(q * TAU), n = Math.sin(q * TAU); return [sgn(c, 0.55) * hw(t), y0 - t * H, 0.001 + dp(t) * (0.5 + 0.5 * sgn(n, 0.6))]; };
  const rows = [range(40, () => at(0, y0 + 0.001, D * 0.2)), ...range(26, (t) => range(40, (q) => at(...body(Math.min(t, 0.999), q))))]; rows.push(range(40, () => at(0, y0 - H, D * 0.35)));
  kit.hide.grid(rows, { uv: (k, j) => uv((j / 40) * W * 4, (k / 28) * H), shade: (k) => (k > 24 ? 0.7 : 1) });
  // the flap: up the back, over the top, down the front to a rounded point
  const L = H * 0.66, front = (x, t) => { const m = hw(t), e = Math.min(1, Math.abs(x) / m); return 0.001 + dp(t) * (0.5 + 0.5 * Math.max(0, 1 - e ** (2 / 0.55)) ** 0.3); };
  const flap = (u, v, lift) => { const down = (v - 0.18) / 0.82, tip = 1 - 0.34 * Math.abs(u) ** 2.4, x = u * W * 1.03; if (v < 0.18) { const a = (v / 0.18) * Math.PI * 0.5; return at(x * 0.86, y0 + (0.006 + lift) * Math.sin(a), mix(0, front(x * 0.8, 0.02) + 0.003 + lift, v / 0.18)); } const t = (down * tip * L) / H; return at(x * mix(0.86, 1, step(0, 0.7, t)), y0 + (0.006 + lift) * (1 - step(0, 0.12, down)) - t * H, front(x * 0.97, Math.min(0.75, t)) + 0.003 + lift); };
  const sheet = (lift) => range(22, (v) => range(24, (u) => flap(u * 2 - 1, v, lift))), a = sheet(0.0026), b = sheet(0), z = add(at(0, 0, 1), at(0, 0, 0), -1);
  kit.hide.grid(a, { closed: false, out: z, uv: (k, j) => uv((j / 24) * W * 2, (k / 22) * L), shade: (k, j) => (k > 20 || j < 1 || j > 23 ? 0.62 : 1) });
  const rim = (r) => [...r.map((q) => q[0]), ...r[22].slice(1), ...r.map((q) => q[24]).reverse().slice(1)]; kit.hide.grid([rim(a), rim(b)], { closed: false, out: add(at(0, 0, 0), at(0, 1, 0), -1), uv: (k, j) => [j * 0.02, k * 0.02], shade: () => 0.5 });
  const tip = (L * 0.86) / H, fz = front(0, tip) + 0.0055; dome(kit.metal, (x, y, q) => at(x, y0 - tip * H + y, fz + q), 0.0085 * s, 0.006 * s);
}
function purse(kit, at, s, top) {
  const R = 0.056 * s, H = 0.15 * s, y0 = top - 0.012, K = 34, J = 66, neck = 0.2;
  const rad = (t) => (t < neck ? mix(0.62, 0.26, step(0, neck, t)) : mix(0.26, 1, step(neck, 0.62, t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.66) / 0.34) ** 2.3)));
  const pt = (t, q, inn = 0) => { const a = q * TAU, f = (t < neck ? 0.17 : 0.17 * Math.exp(-(t - neck) / 0.22) + 0.02) * Math.cos(11 * a + 1.5 * Math.sin(2 * a)), r = R * rad(t) * (1 + f) - inn; return at(Math.cos(a) * r, y0 - t * H + (t < 0.03 ? 0.004 * Math.cos(5 * a) : 0), R * 0.86 * mix(0.55, 1, step(neck, 0.6, t)) + Math.sin(a) * r * 0.86); };
  const uv = (k, j) => [((j / J) * TAU * R) / 0.2, (k * H) / K / 0.05];
  kit.hide.grid(range(K, (t) => range(J, (q) => pt(Math.min(0.9995, t), q))), { uv, shade: (k) => 0.72 + 0.28 * step(0, 0.12, Math.abs(k / K - neck)) });
  kit.hide.grid(range(6, (t) => range(J, (q) => pt((t * neck) * 0.95, q, 0.002 + t * 0.002))).reverse(), { uv, shade: (k) => 0.35 + k * 0.05 });
  const zc = R * 0.86 * 0.55, yn = y0 - neck * H, rn = R * 0.3, ring = (y, r) => range(36, (q) => at(Math.cos(q * TAU) * r, y, zc + Math.sin(q * TAU) * r * 0.86)); for (const y of [yn + 0.0025, yn - 0.0025]) tube(kit.string, ring(y, rn), 0.0022, { sides: 7, loop: true, scale: 0.02 });
  for (const m of [-1, 1]) { // two cords up over the belt, and two loose ends
    tube(kit.string, even(smooth([[m * rn * 0.8, yn, zc], [m * 0.02 * s, y0 + 0.004, zc * 0.9], [m * 0.017 * s, top + 0.012, 0.006], [m * 0.016 * s, top + 0.03, 0.0055]].map((q) => at(...q))), 0.004), 0.0021, { sides: 7, scale: 0.02 });
    const end = [[m * 0.003, yn, zc + rn * 0.86], [m * 0.012 * s, yn - 0.012, zc + rn * 1.25 + 0.006], [m * 0.02 * s, yn - 0.042 * s, R * 1.56 + 0.003], [m * 0.024 * s, yn - 0.072 * s, R * 1.74 + 0.003]]; tube(kit.string, even(smooth(end.map((q) => at(...q))), 0.004), 0.0019, { sides: 7, scale: 0.02 });
    const e = end[3]; dome(kit.metal, (x, y, q) => at(e[0] + x, e[1] + y, e[2] - 0.001 + q), 0.0042 * s, 0.0045 * s); dome(kit.metal, (x, y, q) => at(e[0] + x, e[1] + y, e[2] - 0.001 - q), 0.0042 * s, 0.0045 * s);
  }
}
export function bag(kit, wrap, band, thick, b) {
  const a = (b.at * Math.PI) / 180, s = b.size, at = spot(wrap, band, a, thick, 0.19 * s), low = -band.half - 0.006;
  if (b.style === 'pouch') { for (const x of [-0.034 * s, 0.034 * s]) { sling(kit.hide, at, x, 0.0095 * s, band.half + 0.006, -thick - 0.003, 0.0035); strap(kit.hide, [0.004, -0.006, -0.02 * s, -0.04 * s].map((y) => ({ o: at(x, low + y + 0.006, 0.0035), x: add(at(x + 1, low, 0), at(x, low, 0), -1), z: add(at(x, low - 0.01, 1), at(x, low - 0.01, 0), -1) })), 0.0095 * s, 0.0024); } pouch(kit, at, s, low); }
  else { sling(kit.hide, at, 0, 0.022 * s, band.half + 0.005, -thick - 0.003, 0.0035); purse(kit, at, s, low); }
}
// the ring for a scabbard or arrows. Returns where to hang them: the point, and which way is along, up and out.
export function anchor(kit, wrap, band, thick, deg, tied) {
  const a = (deg * Math.PI) / 180, at = spot(wrap, band, a, thick, 0.06), low = -band.half, r = 0.0155;
  if (tied) for (const x of [-0.006, 0, 0.006]) tube(kit.string, range(20, (t) => at(x + 0.0015 * Math.sin(t * TAU), Math.sin(t * TAU) * (band.half + 0.004), -thick / 2 + Math.cos(t * TAU) * (thick / 2 + 0.004))), 0.0032, { sides: 8, loop: true, scale: 0.02, x: [1, 0, 0] });
  else { sling(kit.hide, at, 0, 0.0125, band.half + 0.0045, -thick - 0.003, 0.0032); dome(kit.metal, (x, y, q) => at(x, low + 0.012 + y, 0.0055 + q), 0.0045, 0.003); }
  const y = low - 0.004 - r, z = 0.003; tube(kit.metal, range(40, (t) => at(Math.sin(t * TAU) * r, y + Math.cos(t * TAU) * r, z)), 0.0029, { sides: 10, loop: true, x: [0, 0, 1] });
  const o = at(0, y - r, z); return { o, x: add(at(1, y - r, z), o, -1), y: add(at(0, y - r + 1, z), o, -1), z: add(at(0, y - r, z + 1), o, -1) };
}
