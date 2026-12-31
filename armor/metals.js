// Metals, painted in code: each is a colour, roughness and hammered-surface map that repeats every 16 cm.
import * as T from 'three';
export const TILE = 0.16;
const N = 512;
function random(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function clouds(seed, cells) { // smooth noise, 0..1, that tiles
  const r = random(seed), out = new Float32Array(N * N); let amp = 1, sum = 0;
  for (; cells <= 128; cells *= 2, amp *= 0.55) {
    const g = Float32Array.from({ length: cells * cells }, r); sum += amp;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * cells, fy = (y / N) * cells, i = fx | 0, j = fy | 0; let u = fx - i, v = fy - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
      const i1 = (i + 1) % cells, j1 = (j + 1) % cells;
      out[y * N + x] += amp * ((g[j * cells + i] * (1 - u) + g[j * cells + i1] * u) * (1 - v) + (g[j1 * cells + i] * (1 - u) + g[j1 * cells + i1] * u) * v);
    }
  }
  return out.map((a) => a / sum);
}
function hammered(seed, blows, size) { // overlapping shallow dimples
  const r = random(seed), out = new Float32Array(N * N).fill(1);
  for (let b = 0; b < blows; b++) {
    const cx = r() * N, cy = r() * N, rad = size * (0.7 + r() * 0.6), deep = 0.6 + r() * 0.4;
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
      const d = ((x - cx) ** 2 + (y - cy) ** 2) / rad ** 2; if (d > 1) continue;
      const k = ((y + N) % N) * N + ((x + N) % N); out[k] = Math.min(out[k], 1 - deep * (1 - d));
    }
  }
  return out;
}
const RECIPES = {
  iron: { name: 'Iron', color: [128, 127, 128], stain: [58, 50, 46], rust: [92, 66, 52], rusty: 0.2, rough: 0.4, seed: 11 },
  bronze: { name: 'Bronze', color: [184, 129, 74], stain: [98, 62, 30], rust: [84, 116, 98], rusty: 0.22, rough: 0.35, seed: 29 },
  'iron polished': { color: [172, 173, 178], stain: [150, 150, 156], rust: [0, 0, 0], rusty: -9, rough: 0.17, even: 0.12, seed: 41 },
  'bronze polished': { color: [212, 156, 86], stain: [186, 132, 70], rust: [0, 0, 0], rusty: -9, rough: 0.17, even: 0.12, seed: 43 },
};
export const METALS = ['iron', 'bronze'].map((id) => ({ id, name: RECIPES[id].name }));
const made = {};
export const shine = { env: null }; // the room's reflections, set once by room.js
const soft = {};
export const softMetal = (id) => (soft[id] ??= metal(id).clone()); // for fittings that move with a belt
export function metal(id) {
  if (made[id]) return made[id];
  const q = RECIPES[id], big = clouds(q.seed, 4), fine = clouds(q.seed + 5, 32), dents = hammered(q.seed + 9, 260, 34);
  const paint = (srgb, f) => {
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N);
    for (let k = 0; k < N * N; k++) { const [r, gg, b] = f(k); im.data.set([r, gg, b, 255], k * 4); }
    g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
  };
  const worn = (k) => Math.min(1, Math.max(0, (0.56 - big[k]) * 3.2 + (fine[k] - 0.5) * 1.1)); // dark staining, in soft patches
  const crust = (k) => Math.min(1, Math.max(0, (q.rusty - big[k] * fine[k] * 1.55) * 9));       // rust on iron, green on bronze
  return (made[id] = new T.MeshStandardMaterial({
    map: paint(true, (k) => q.color.map((c, i) => { const a = c + (q.stain[i] - c) * worn(k) * 0.75, l = 0.9 + fine[k] * 0.2; return (a + (q.rust[i] - a) * crust(k) * 0.8) * l; })),
    roughnessMap: paint(false, (k) => [0, 255 * Math.min(1, q.rough + (worn(k) * 0.22 + crust(k) * 0.35 + (fine[k] - 0.5) * 0.18) * (q.even ?? 1)), 255 * (1 - crust(k) * 0.75)]),
    bumpMap: paint(false, (k) => { const h = 255 * (dents[k] * 0.86 + fine[k] * 0.14); return [h, h, h]; }),
    bumpScale: 0.8, roughness: 1, metalness: 1, vertexColors: true, envMap: shine.env, envMapIntensity: 0.75,
  }));
}
// plate armor, for pieces that move with him: hammered as it left the anvil, or ground smooth and polished
export const SURFACE = ['Finish', [{ key: 'finish', name: 'Surface', type: 'pick', from: [['polished', 'Polished'], ['hammered', 'Hammered']] }]];
const plates = {};
export function finish(id, how, rigid = false) { // rigid: for pieces placed on him whole, like a helmet
  const k = id + how + rigid; if (plates[k]) return plates[k]; const m = metal(how === 'polished' ? id + ' polished' : id).clone(); m.side = T.DoubleSide;
  if (how === 'polished') { m.bumpScale = 0.22; m.envMapIntensity = 1; } return (plates[k] = m);
}
