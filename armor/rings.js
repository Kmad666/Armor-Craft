// Mail: rows of riveted rings, each passing through four others. One small patch is modelled ring by ring, then repeated.
import * as T from 'three';
const N = 512, ACROSS = 4; // rings along one side of the patch
export const PATCH = ACROSS; // the patch covers this many ring widths each way
let maps = null;
function weave() {
  if (maps) return maps;
  const P = N / ACROSS, Q = P / 2, R = P * 0.43, W = P * 0.108, lean = 0.62, high = new Float32Array(N * N).fill(-1e9), nx = new Float32Array(N * N), ny = new Float32Array(N * N), wire = new Uint8Array(N * N), tone = new Float32Array(N * N);
  let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < ACROSS * 2; row++) for (let i = 0; i < ACROSS; i++) {
    const cx = (i + (row % 2) / 2) * P + (rnd() - 0.5) * P * 0.03, cy = (row + 0.5) * Q + (rnd() - 0.5) * P * 0.03, th = (row % 2 ? -1 : 1) * (lean + (rnd() - 0.5) * 0.1), own = 0.86 + rnd() * 0.28, rivet = -Math.PI / 2 + (rnd() - 0.5) * 0.5;
    for (let k = 0; k < 260; k++) {
      const a = (k / 260) * Math.PI * 2, d = Math.abs(Math.atan2(Math.sin(a - rivet), Math.cos(a - rivet))), w = W * (1 + 0.3 * Math.max(0, 1 - d / 0.2)), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * Math.cos(th), z = Math.sin(a) * R * Math.sin(th);
      for (let v = Math.floor(y - w); v <= y + w; v++) for (let u = Math.floor(x - w); u <= x + w; u++) {
        const dx = (u - x) / w, dy = (v - y) / w, q = 1 - dx * dx - dy * dy; if (q <= 0) continue; const s = Math.sqrt(q), h = z + s * w, o = ((v % N + N) % N) * N + ((u % N + N) % N);
        if (h > high[o]) { high[o] = h; nx[o] = dx; ny[o] = dy; wire[o] = 1; tone[o] = own; }
      }
    }
  }
  const color = new Uint8Array(N * N * 4), normal = new Uint8Array(N * N * 4), low = -R * Math.sin(lean) * 1.0, top = R * Math.sin(lean) + W;
  for (let o = 0; o < N * N; o++) {
    const deep = wire[o] ? Math.min(1, Math.max(0, (high[o] - low) / (top - low))) : 0, l = wire[o] ? (0.14 + 0.86 * deep ** 1.3) * tone[o] : 0.03, c = 255 * Math.min(1, l);
    color.set([c, c, c, wire[o] ? 255 : 0], o * 4); const s = wire[o] ? 1 : 0; normal.set([127.5 + nx[o] * 118 * s, 127.5 + ny[o] * 118 * s, 127.5 + 127 * Math.sqrt(Math.max(0.05, 1 - s * (nx[o] ** 2 + ny[o] ** 2) * 0.86)), 255], o * 4);
  }
  const make = (px) => { const t = new T.DataTexture(px, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true; return t; };
  return (maps = { map: make(color), normal: make(normal) });
}
const METAL = { iron: [0.6, 0.6, 0.62], bronze: [0.86, 0.55, 0.26] };
export function mailed() { // .set(p): metal, edge of the other metal, pointed edge
  const { map, normal } = weave(), m = new T.MeshStandardMaterial({ map, normalMap: normal, normalScale: new T.Vector2(1, 1), metalness: 0.85, roughness: 0.48, side: T.DoubleSide, envMapIntensity: 1 });
  const q = { mailTone: { value: new T.Vector3() }, mailTrim: { value: new T.Vector3() }, mailEdge: { value: new T.Vector2() } };
  m.set = (p) => { q.mailTone.value.set(...METAL[p.metal]); q.mailTrim.value.set(...METAL[p.metal === 'iron' ? 'bronze' : 'iron']); q.mailEdge.value.set(p.trim, p.points); };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, q);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv1; varying vec2 vEdge;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vEdge = uv1;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vEdge; uniform vec3 mailTone, mailTrim; uniform vec2 mailEdge;')
      .replace('#include <map_fragment>', `float fromEdge = vEdge.y - mailEdge.y * abs(fract(vEdge.x) * 2.0 - 1.0); if (fromEdge < 0.0) discard;
  #include <map_fragment>
  { vec2 k = vMapUv * 1.7; float worn = 0.5 + 0.25 * (sin(k.x * 0.9 + 2.0 * sin(k.y * 0.37)) + sin(k.y * 0.71 + 1.7 * sin(k.x * 0.53 + 1.0)));
    diffuseColor.rgb *= mix(mailTone, mailTrim, step(fromEdge, mailEdge.x)) * mix(0.78, 1.12, worn); diffuseColor.rgb *= clamp(1.0 + vEdge.x, 0.03, 1.0); diffuseColor.a = 1.0; }`);
  };
  return m;
}
