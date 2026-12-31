// The viewing room: a plain stone gallery with the figure on a turntable plinth.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { addSurface } from './armor/body.js';
import { METALS, metal } from './armor/metals.js';
import { disk } from './armor/disk.js';
import { openEditor } from './armor/editor.js';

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
  g.scene.position.y = PLINTH; stand.add(g.scene); surface(g.scene);
  $('msg').remove(); document.body.dataset.ready = 1;
}, undefined, () => { $('msg').textContent = 'The figure could not load. Reload the page to try again.'; });

// ---- armour. Each piece is a set of numbers: build() turns them into metal, seat() lays it on the body.
const PIECES = [disk], KEEP = 'armor-craft.';
const surface = (node) => { addSurface(node); for (const p of PIECES) if (p.node) p.seat(p.params, p.node); };
let editing = null, panel = null, photos = true; // photos: thumbnails need retaking
for (const p of PIECES) {
  p.params = { ...p.start };
  try { Object.assign(p.params, JSON.parse(localStorage.getItem(KEEP + p.id))); } catch {}
}
function forge(p) {
  p.node ??= Object.assign(new T.Mesh(), { castShadow: true, receiveShadow: true });
  p.node.geometry.dispose(); p.node.geometry = p.build(p.params); p.node.material = metal(p.params.metal, scene.environment);
  p.seat(p.params, p.node); photos = true;
}
function changed() {
  forge(editing);
  try { localStorage.setItem(KEEP + editing.id, JSON.stringify(editing.params)); } catch {}
}
const armour = new T.Group(); armour.position.y = PLINTH; stand.add(armour);
function edit(piece) {
  if (editing === piece) return;
  if (!piece.on) wear(piece);
  editing = piece; document.body.classList.add('editing');
  panel = openEditor($('editor'), piece, { change: changed, close: stopEditing });
  photos = true; turn(false); stand.rotation.y = 0; resize(); closeUp();
}
function stopEditing() {
  if (!editing) return;
  const b = editing.adjust; editing = panel = null; document.body.classList.remove('editing'); $('editor').hidden = true; resize(); go(28); b.focus();
}
const closeUp = () => go(24, PLINTH + editing.params.y, 1.75 * Math.max(1, 0.8 / camera.aspect));
addEventListener('keydown', (e) => e.key === 'Escape' && stopEditing());

// thumbnails are photographs of the real piece, taken in a corner of the canvas just before a frame is drawn
const studio = new T.Scene(), lens = new T.PerspectiveCamera(20, 1, 0.01, 5), sitter = new T.Mesh();
{ const l = new T.DirectionalLight('#fff4e4', 4); l.position.set(-1, 1.6, 1.4); studio.add(sitter, l); studio.background = new T.Color('#8a7867'); }
function photograph(geometry, material, into) {
  geometry.computeBoundingBox(); const s = geometry.boundingBox.getSize(new T.Vector3());
  sitter.geometry = geometry; sitter.material = material; sitter.rotation.set(-0.25, -0.5, 0);
  lens.position.z = (Math.max(s.x, s.y) * 0.62) / Math.tan(0.1745) + 0.02;
  const px = into.width / renderer.getPixelRatio();
  renderer.setScissorTest(true); renderer.setViewport(0, 0, px, px); renderer.setScissor(0, 0, px, px); renderer.render(studio, lens);
  into.getContext('2d').drawImage(canvas, 0, canvas.height - into.height, into.width, into.height, 0, 0, into.width, into.height);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
}
function takePhotos() {
  photos = false;
  for (const p of PIECES) if (p.pic && p.node) photograph(p.node.geometry, p.node.material, p.pic);
  if (panel) for (const m of METALS) photograph(editing.node.geometry, metal(m.id, scene.environment), panel.swatches[m.id]);
}

// touch the piece to open its menu; while the menu is open, drag the piece to move it
const ray = new T.Raycaster(), finger = new T.Vector2(); let drag = null, press = null;
function touched(e) {
  finger.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(finger, camera);
  const hit = ray.intersectObjects(armour.children, false)[0]; // only the armour: testing the whole figure on every move is slow
  if (!hit || ray.ray.direction.dot(new T.Vector3(0, 0, 1).transformDirection(hit.object.matrixWorld)) > 0) return; // seen from behind, he is in the way
  return { piece: PIECES.find((p) => p.node === hit.object), at: stand.worldToLocal(hit.point.clone()) };
}
canvas.addEventListener('pointerdown', (e) => {
  const t = e.isPrimary && touched(e); press = t && { ...t, x: e.clientX, y: e.clientY }; if (!t || t.piece !== editing) return;
  drag = { x: t.at.x - editing.params.x, y: t.at.y - editing.params.y, plane: new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0, 0, 1).applyQuaternion(stand.quaternion), stand.localToWorld(t.at.clone())) };
  fly = null; controls.enabled = false; e.stopImmediatePropagation(); canvas.setPointerCapture(e.pointerId);
}, true);
canvas.addEventListener('pointermove', (e) => {
  if (!drag) { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = touched(e) ? 'grab' : ''; return; }
  finger.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(finger, camera);
  const at = ray.ray.intersectPlane(drag.plane, new T.Vector3()); if (!at) return; stand.worldToLocal(at);
  for (const c of editing.controls.flatMap((g) => g[1])) if (c.key === 'x' || c.key === 'y') { const v = at[c.key] - drag[c.key]; editing.params[c.key] = c.snap && Math.abs(v) < c.snap ? 0 : Math.min(c.max, Math.max(c.min, v)); }
  panel.refresh(); changed();
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => {
  if (drag) { drag = null; controls.enabled = true; } else if (press && n === 'pointerup' && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) edit(press.piece);
  press = null;
});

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
  if (on && worn[item.slot]) { worn[item.slot].node?.removeFromParent(); show(worn[item.slot], false); }
  if (!on) { if (editing === item) stopEditing(); item.node?.removeFromParent(); delete worn[item.slot]; return; }
  worn[item.slot] = item;
  if (item.build) forge(item); else item.node ??= await load(item);
  if (worn[item.slot] === item) (item.build ? armour : stand).add(item.node); // it may have been taken off while loading
}
async function load(item) {
  const { scene: node } = await new GLTFLoader().loadAsync('garments/' + item.file);
  node.position.y = PLINTH;
  const mat = new T.MeshPhysicalMaterial({ color: item.color, roughness: 0.95, side: T.DoubleSide, bumpMap: cloth, bumpScale: 0.6, sheen: 0.35, sheenRoughness: 0.7, sheenColor: '#b9b4c4' });
  node.traverse((m) => { if (m.isMesh) { m.material = mat; m.castShadow = m.receiveShadow = true; } });
  surface(node); return node;
}
function card(item) {
  const box = document.createElement('div'), b = (item.button = document.createElement('button')), label = document.createElement('span'), name = document.createElement('b'), sw = document.createElement('i');
  const pic = item.build ? (item.pic = Object.assign(document.createElement('canvas'), { width: 152, height: 152 })) : Object.assign(new Image(), { src: 'garments/' + item.thumb, alt: '' });
  pic.className = 'pic'; name.textContent = item.name; sw.className = 'sw'; box.className = 'card'; b.className = 'wear';
  b.id = 'wear-' + item.id; b.setAttribute('role', 'switch'); label.append(name, sw); b.append(pic, label); b.onclick = () => wear(item); box.append(b);
  if (item.build) box.append((item.adjust = Object.assign(document.createElement('button'), { className: 'adjust', id: 'adjust-' + item.id, textContent: 'Adjust', onclick: () => edit(item) })));
  return box;
}
function shelf(title, list) { const h = document.createElement('h3'); h.textContent = title; $('items').append(h, ...list.map(card)); return Promise.all(list.map(wear)); }
shelf('Armor', PIECES);
fetch('garments/garments.json').then((r) => r.json()).then((list) => shelf('Clothing', list)).then(() => (document.body.dataset.dressed = 1));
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
  const w = innerWidth, h = innerHeight, phone = w <= 640, ed = editing ? $('editor') : null;
  const right = $('wardrobe').classList.contains('shut') ? 0 : $('wardrobe').offsetWidth, left = ed && !phone ? ed.offsetWidth : 0, below = ed && phone ? ed.offsetHeight : 0;
  renderer.setSize(w, h, false); camera.aspect = w / h; photos = true;
  camera.setViewOffset(w, h, (right - left) / 2, below / 2, w, h); // keep him centred in the space the menus leave free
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
  if (photos) takePhotos();
  renderer.render(scene, camera);
});
