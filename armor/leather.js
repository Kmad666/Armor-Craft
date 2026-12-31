// Leather and rope: painted once in code, then dyed.
import * as T from 'three';
export const LEATHERS = [['Tan', '#a8713f'], ['Saddle', '#7d4a28'], ['Brown', '#573520'], ['Dark brown', '#362219'], ['Black', '#1f1c1b'], ['Oxblood', '#5a2020'], ['Moss', '#4a4a2a'], ['Undyed', '#c7a980']];
export const CORDS = [['Hemp', '#b0935f'], ['Flax', '#cdbb92'], ['White', '#ded6c4'], ['Tarred', '#4a3a2a'], ['Red', '#8a2f2a'], ['Blue', '#3c5478'], ['Gold', '#c0923a'], ['Black', '#2a2726']];
function rnd(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function sheet(w, h, f, srgb) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x, y) * 255, k = (y * w + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; }
const maps = {};
function hide(strap) { // strap: edges burnished dark, with a row of stitches along each
  if (maps[strap]) return maps[strap];
  const W = 1024, H = 256, r = rnd(17), B = 16, gw = W / B, gh = H / B, grid = Array.from({ length: gw * gh }, () => []);
  for (let i = 0; i < 1700; i++) { const x = r() * W, y = r() * H; grid[((y / B) | 0) * gw + ((x / B) | 0)].push(x, y); }
  const crease = new Float32Array(W * H), tones = new Float32Array(W * H), blot = Array.from({ length: 40 }, () => [r() * W, r() * H, 30 + r() * 90, r() - 0.5]);
  for (let by = 0; by < gh; by++) for (let bx = 0; bx < gw; bx++) { // the grain: how far each point is from the border between its two nearest pores
    const near = []; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const gx = bx + i, gy = by + j, wx = (gx + gw) % gw, wy = (gy + gh) % gh, c = grid[wy * gw + wx]; for (let k = 0; k < c.length; k += 2) near.push(c[k] + (gx - wx) * B, c[k + 1] + (gy - wy) * B); }
    for (let y = by * B; y < (by + 1) * B; y++) for (let x = bx * B; x < (bx + 1) * B; x++) { let a = 1e9, b = 1e9; for (let k = 0; k < near.length; k += 2) { const dx = near[k] - x, dy = near[k + 1] - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } crease[y * W + x] = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / 5); }
  }
  for (const [bx, by, s, k] of blot) for (let j = -Math.ceil(Math.min(H / 2 - 1, 2 * s)); j <= Math.min(H / 2, 2 * s); j++) for (let i = -Math.ceil(2 * s); i <= 2 * s; i++) { const x = ((bx | 0) + i + W) % W, y = ((by | 0) + j + H) % H, d = (i * i + j * j) / (s * s); if (d < 4) tones[y * W + x] += k * Math.exp(-d) * 0.35; } // darker and lighter patches
  const edge = (y) => Math.min(y, H - y) / H, stitch = (x, y) => { const e = Math.abs(edge(y) - 0.13) * H; if (e > 7) return 0; const p = (x % 32) / 32; return p < 0.72 ? Math.max(0, 1 - (e / 5.5) ** 2) * Math.sin((p / 0.72) * Math.PI) ** 0.5 : 0; };
  const bump = sheet(W, H, (x, y) => { const c = 0.35 + 0.22 * crease[y * W + x]; if (!strap) return c; const e = Math.abs(edge(y) - 0.13) * H, groove = e < 9 ? 0.16 * (1 - e / 9) : 0; return c - groove + 0.5 * stitch(x, y); });
  const map = sheet(W, H, (x, y) => { let c = 0.8 + 0.12 * crease[y * W + x] + tones[y * W + x]; if (strap) { c *= 0.55 + 0.45 * Math.min(1, edge(y) / 0.09); const s = stitch(x, y); c = c * (1 - s) + s * 1; } return Math.min(1, Math.max(0, c)); }, true);
  return (maps[strap] = { bump, map });
}
export function leather(strap = false) { const { bump, map } = hide(strap); return new T.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: strap ? 1.6 : 1.1, roughness: 0.58, clearcoat: 0.22, clearcoatRoughness: 0.45, vertexColors: true, side: T.DoubleSide }); }
let fibre;
export function cord() { // one strand of spun fibre: fine threads running slantwise
  fibre ??= (() => { const r = rnd(5), k = Array.from({ length: 64 }, () => 0.55 + r() * 0.45); const f = (x, y) => { const u = ((x + y * 1) / 128) * 16, i = Math.floor(u), q = u - i; return Math.sin(q * Math.PI) ** 0.7 * k[((i % 16) + 16) % 16]; }; return { bump: sheet(128, 128, f), map: sheet(128, 128, (x, y) => 0.42 + 0.58 * f(x, y), true) }; })();
  return new T.MeshPhysicalMaterial({ map: fibre.map, bumpMap: fibre.bump, bumpScale: 1.8, roughness: 0.95, sheen: 0.4, sheenRoughness: 0.6, sheenColor: '#cbbb98', vertexColors: true });
}
