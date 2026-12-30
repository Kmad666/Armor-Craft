// The viewing room: a plain stone gallery with the figure on a turntable plinth.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;

const scene = new T.Scene();
scene.background = new T.Color('#2b2522');
scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.16;

const camera = new T.PerspectiveCamera(30, 1, 0.05, 60);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 0.7, maxDistance: 8, maxPolarAngle: 1.62 });

// ---- room. Walls are single-sided, facing in, so the one nearest the camera never blocks the view.
const W = 10, H = 4.6;
function stone(cols, rows, base, joint, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d'); let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = joint; g.fillRect(0, 0, 1024, 1024);
  const w = 1024 / cols, h = 1024 / rows;
  for (let r = 0; r < rows; r++) for (let i = -1; i < cols; i++) {
    const x = (i + (r % 2) / 2) * w, l = base[2] + (rnd() - 0.5) * 5;
    for (const dx of i < 0 ? [0, 1024] : [0]) { g.fillStyle = `hsl(${base[0]} ${base[1]}% ${l}%)`; g.fillRect(x + dx + 2, r * h + 2, w - 4, h - 4); }
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() > 0.5 ? '#ffffff0c' : '#0000000e'; g.fillRect(rnd() * 1024, rnd() * 1024, 1 + rnd() * 4, 1 + rnd() * 4); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
  return t;
}
const wallTex = stone(4, 8, [30, 11, 50], '#5d534a', 7); wallTex.repeat.set(2.5, 1.15);
const floorTex = stone(4, 4, [26, 9, 34], '#3a322d', 11); floorTex.repeat.set(3, 3);
const wallMat = new T.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
for (let k = 0; k < 4; k++) {
  const side = new T.Group(); side.rotation.y = (k * Math.PI) / 2;
  const wall = new T.Mesh(new T.PlaneGeometry(W, H), wallMat);
  wall.position.set(0, H / 2, -W / 2); wall.receiveShadow = true;
  const skirt = new T.Mesh(new T.PlaneGeometry(W, 0.22), new T.MeshStandardMaterial({ color: '#4b4039', roughness: 0.9 }));
  skirt.position.set(0, 0.11, -W / 2 + 0.03);
  side.add(wall, skirt); scene.add(side);
}
const floor = new T.Mesh(new T.PlaneGeometry(W, W), new T.MeshStandardMaterial({ map: floorTex, roughness: 0.8 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const PLINTH = 0.14;
const stand = new T.Group(); scene.add(stand); // turns with the figure; armour will be added here too
const plinth = new T.Mesh(new T.CylinderGeometry(0.55, 0.58, PLINTH, 96), new T.MeshStandardMaterial({ color: '#5b4a3e', roughness: 0.6 }));
plinth.position.y = PLINTH / 2; plinth.receiveShadow = plinth.castShadow = true; stand.add(plinth);

// ---- gallery lights, fixed to the room: key front-left, a second from behind, soft fill
scene.add(new T.HemisphereLight('#ffeedd', '#5a4a40', 0.5));
function spot(x, y, z, color, power, shadow) {
  const l = new T.SpotLight(color, power, 0, 0.62, 0.7, 2);
  l.position.set(x, y, z); l.target.position.set(0, 1.0, 0); scene.add(l, l.target);
  if (shadow) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.camera.near = 1; l.shadow.camera.far = 12; l.shadow.bias = -0.0003; l.shadow.normalBias = 0.012; l.shadow.radius = 4; }
}
spot(-2.5, 4.3, 3.1, '#fff0dc', 88, true);
spot(2.7, 4.2, -2.9, '#ffe2bf', 72, true);
spot(3.4, 2.6, 2.6, '#cfd8e6', 9, false);
spot(-3.4, 2.6, -2.4, '#cfd8e6', 9, false);

// ---- the figure
new GLTFLoader().load('model/hero.glb', (g) => {
  g.scene.traverse((m) => {
    if (!m.isMesh) return;
    m.material = new T.MeshStandardMaterial({ color: '#b3a79b', roughness: 0.62 });
    m.castShadow = m.receiveShadow = true;
  });
  g.scene.position.y = PLINTH; stand.add(g.scene);
  $('msg').remove(); document.body.dataset.ready = 1;
}, undefined, () => { $('msg').textContent = 'The figure could not load. Reload the page to try again.'; });

// ---- wardrobe. Every garment is modelled in the figure's own space, so it snaps on at his origin.
// garments/garments.json lists them; one garment per slot can be worn at a time.
const worn = {};
function weave() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const l = 150 + 45 * Math.sin(((x + y) * Math.PI) / 4) + (Math.random() - 0.5) * 50; g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(x, y, 1, 1); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(50, 50); t.anisotropy = 8; return t; // UVs are in metres: 2 cm per tile
}
const cloth = weave();
function show(item, on) { item.on = on; item.button.setAttribute('aria-checked', on); }
async function wear(item) {
  const on = !item.on;
  show(item, on);
  if (on && worn[item.slot]) { stand.remove(worn[item.slot].node); show(worn[item.slot], false); }
  if (!on) { stand.remove(item.node); delete worn[item.slot]; return; }
  worn[item.slot] = item;
  item.node ??= await load(item);
  if (worn[item.slot] === item) stand.add(item.node); // it may have been taken off while loading
}
async function load(item) {
  const { scene: node } = await new GLTFLoader().loadAsync('garments/' + item.file);
  node.position.y = PLINTH;
  const mat = new T.MeshPhysicalMaterial({ color: item.color, roughness: 0.95, side: T.DoubleSide, bumpMap: cloth, bumpScale: 0.6, sheen: 0.35, sheenRoughness: 0.7, sheenColor: '#b9b4c4' });
  node.traverse((m) => { if (m.isMesh) { m.material = mat; m.castShadow = m.receiveShadow = true; } });
  return node;
}
fetch('garments/garments.json').then((r) => r.json()).then(async (list) => {
  for (const item of list) {
    const b = (item.button = document.createElement('button')), img = new Image(), label = document.createElement('span'), name = document.createElement('b'), sw = document.createElement('i');
    img.src = 'garments/' + item.thumb; img.alt = ''; name.textContent = item.name; sw.className = 'sw';
    b.id = 'wear-' + item.id; b.setAttribute('role', 'switch'); label.append(name, sw); b.append(img, label);
    b.onclick = () => wear(item); $('items').append(b);
  }
  await Promise.all(list.map(wear));
  document.body.dataset.dressed = 1;
});
$('fold').onclick = () => {
  const shut = $('wardrobe').classList.toggle('shut');
  $('fold').textContent = shut ? (innerWidth > 640 ? 'Show' : 'Wardrobe') : 'Hide'; $('fold').setAttribute('aria-expanded', !shut); resize();
};

// ---- views
let fly = null, turning = false;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function go(deg, y = 0.98, d = 4.9 * Math.max(1, 0.72 / camera.aspect)) {
  const a = (deg * Math.PI) / 180;
  fly = { p: new T.Vector3(Math.sin(a) * d, y + 0.15, Math.cos(a) * d), t: new T.Vector3(0, y, 0) };
}
function resize() {
  const w = innerWidth, h = innerHeight, panel = $('wardrobe').classList.contains('shut') ? 0 : $('wardrobe').offsetWidth;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.setViewOffset(w, h, panel / 2, 0, w, h); // keep him centred in the space the wardrobe leaves free
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
go(28); camera.position.copy(fly.p); controls.target.copy(fly.t); fly = null;
controls.addEventListener('start', () => (fly = null));
function turn(v) { turning = v; $('spin').setAttribute('aria-pressed', v); }
for (const [id, ...v] of [['front', 0], ['side', 90], ['back', 180], ['head', 25, 1.84, 1.3]])
  $(id).onclick = () => { turn(false); stand.rotation.y = 0; go(...v); };
$('spin').onclick = () => turn(!turning);
const clock = new T.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (turning) stand.rotation.y += dt * 0.35;
  if (fly) {
    const k = still ? 1 : 1 - Math.exp(-7 * dt);
    camera.position.lerp(fly.p, k); controls.target.lerp(fly.t, k);
    if (camera.position.distanceTo(fly.p) < 0.003) fly = null;
  }
  controls.update();
  renderer.render(scene, camera);
});
