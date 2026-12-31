// Thick spun wool: a twill of fat hand-spun yarns, plus dyes and two-colour patterns.
import * as T from 'three';
export const WEAVE = 0.052; // metres covered by one tile of the weave
export const DYES = [['Undyed', '#cbbd9d'], ['Walnut', '#5e4634'], ['Charcoal', '#3a3735'], ['Madder', '#8e3f2f'], ['Crimson', '#74202c'], ['Weld', '#b98f38'], ['Green', '#4d5b36'], ['Woad', '#46627f'], ['Indigo', '#28385a'], ['Plum', '#58394f']];
export const PATTERNS = [['plain', 'Plain'], ['stripes', 'Stripes'], ['bands', 'Bands'], ['checks', 'Checks'], ['diamonds', 'Diamonds'], ['halves', 'Halves']];

let weave;
function wool() {
  if (weave) return weave;
  const N = 512, Y = 16, W = N / Y, h = new Float32Array(N * N), tone = new Float32Array(N * N);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const yarn = () => Array.from({ length: Y }, () => ({ fat: 0.86 + rnd() * 0.2, tone: 0.86 + rnd() * 0.2, at: rnd() * 6.28, wob: rnd() * 6.28 })), warp = yarn(), weft = yarn(), TAU = 2 * Math.PI;
  const strand = (y, across, along) => { // height of one yarn: round, two plies twisted together, uneven as hand spinning is
    const fat = y.fat * (1 + 0.1 * Math.sin((along / N) * TAU * 2 + y.at)), c = (across - 0.5 + 0.05 * Math.sin((along / N) * TAU * 3 + y.wob)) / (0.56 * fat), r = 1 - c * c;
    return r <= 0 ? 0 : Math.sqrt(r) * 0.82 + 0.18 * r * Math.abs(Math.sin((along / W) * Math.PI * 1.5 + c * 1.9 + y.at));
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = Math.floor(i / W), b = Math.floor(j / W), fx = i / W - a, fy = j / W - b, k = (a + b) % 4, up = k < 2; // over two, under two
    const run = up ? ((k === 0 ? 0 : 1) + fy) / 2 : ((k === 2 ? 0 : 1) + fx) / 2, bow = 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, run)));
    const p = strand(warp[a], fx, j), q = strand(weft[b], fy, i), top = up ? p * bow : q * bow, low = (up ? q : p) * 0.3;
    h[j * N + i] = Math.max(top, low); tone[j * N + i] = top >= low ? (up ? warp[a] : weft[b]).tone : 0.8;
  }
  for (let f = 0; f < 5200; f++) { // loose fibres
    let x = rnd() * N, y = rnd() * N, t = rnd() * TAU; const l = 8 + rnd() * 26, up = 0.05 + rnd() * 0.12;
    for (let s = 0; s < l; s++) { x += Math.cos(t); y += Math.sin(t); t += (rnd() - 0.5) * 0.35; const k = ((y | 0) & (N - 1)) * N + ((x | 0) & (N - 1)); h[k] = Math.min(1.15, h[k] + up); }
  }
  const px = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const nx = (at(i - 1, j) - at(i + 1, j)) * 3.4, ny = (at(i, j - 1) - at(i, j + 1)) * 3.4, l = Math.hypot(nx, ny, 1), k = j * N + i;
    px.set([127.5 + (nx / l) * 127, 127.5 + (ny / l) * 127, 127.5 + 127 / l, 255 * Math.min(1, (0.16 + 0.8 * h[k]) * tone[k])], k * 4); // alpha: how much light reaches down between the yarns
  }
  weave = new T.DataTexture(px, N, N); weave.wrapS = weave.wrapT = T.RepeatWrapping; weave.magFilter = T.LinearFilter; weave.minFilter = T.LinearMipmapLinearFilter; weave.generateMipmaps = true; weave.anisotropy = 8; weave.needsUpdate = true;
  return weave;
}

export function paint(canvas, { pattern, color, second }) { // one repeat of a pattern
  const g = canvas.getContext('2d'), S = canvas.width, box = (...r) => g.fillRect(...r.map((v) => v * S));
  g.fillStyle = color; g.fillRect(0, 0, S, S); g.fillStyle = second;
  if (pattern === 'stripes') box(0.3, 0, 0.4, 1);
  if (pattern === 'bands') box(0, 0.32, 1, 0.36);
  if (pattern === 'halves') box(0.5, 0, 0.5, 1);
  if (pattern === 'checks') { g.globalAlpha = 0.55; box(0.25, 0, 0.5, 1); box(0, 0.25, 1, 0.5); g.globalAlpha = 1; box(0.25, 0.25, 0.5, 0.5); }
  if (pattern === 'diamonds') { g.beginPath(); for (const [x, y] of [[0.5, 0.06], [0.94, 0.5], [0.5, 0.94], [0.06, 0.5]]) g.lineTo(x * S, y * S); g.fill(); }
}

export function woolen() { // a material whose dye and pattern can be changed with .dye(settings)
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const map = new T.CanvasTexture(c); map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.channel = 1; map.anisotropy = 8;
  const m = new T.MeshPhysicalMaterial({ map, normalMap: wool(), normalScale: new T.Vector2(1, 1), roughness: 1, side: T.DoubleSide, sheen: 0.5, sheenRoughness: 0.55 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(0.18, 1.08, texture2D(normalMap, vNormalMapUv).a);'); };
  let last = '';
  m.dye = (set) => { const k = JSON.stringify(set); if (k === last) return; last = k; paint(c, set); map.needsUpdate = true; m.sheenColor.set(set.color).lerp(new T.Color('#fff'), 0.25).multiplyScalar(0.6); };
  return m;
}

// quilted linen: padding between two cloths, held by rows of stitches. The padding is worked out for every pixel, so it stays crisp at any size.
let canvas_;
export function quilted() {
  const m = woolen(), before = m.onBeforeCompile, q = { quilt: { value: new T.Vector4(1, 0.034, 0.005, 1) } }; canvas_ ??= Object.assign(wool().clone(), { needsUpdate: true }); canvas_.repeat.set(3, 3);
  m.normalMap = canvas_; m.normalScale.set(0.55, 0.55); m.sheen = 0.25;
  m.quilt = (p, seam) => q.quilt.value.set({ plain: 0, channels: 1, diamonds: 2 }[p.quilt], p.scale, p.deep * 0.19 * p.scale, seam ? 1 : 0);
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, q);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform vec4 quilt; // kind, spacing, height, whether there is an opening down the front
float puff(vec2 u) { if (quilt.x < 0.5) return 1.0; const float P = 3.14159265; return quilt.x < 1.5 ? pow(abs(cos(P * u.x)), 0.5) : pow(abs(cos(P * (u.x + u.y)) * cos(P * (u.x - u.y))), 0.42); }
float rise(vec2 u) { float h = puff(u), seam = quilt.w * smoothstep(0.0022, 0.0004, abs(u.x - 0.5) * quilt.y); float along = (quilt.x < 1.5 ? u.y : u.y * 1.4) * quilt.y; return quilt.z * (h + 0.16 * (1.0 - h) * step(0.5, quilt.x) * sin(along * 900.0 + 2.0 * sin(along * 131.0))) - 0.002 * seam; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  float near_ = 1.0 - smoothstep(0.12, 0.45, max(fwidth(vMapUv.x), fwidth(vMapUv.y)));
  float puffed = mix(0.8, puff(vMapUv), near_); diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.0, 0.5, puffed));
  diffuseColor.rgb *= 1.0 - 0.65 * quilt.w * smoothstep(0.0014, 0.0004, abs(vMapUv.x - 0.5) * quilt.y);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv); float h0 = rise(vMapUv); vec2 dh = vec2(rise(vMapUv + ux) - h0, rise(vMapUv + uy) - h0) * near_;
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); }`);
  };
  return m;
}
