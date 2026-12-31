// The viewing room: a plain stone gallery with the figure on a turntable plinth.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { addSurface, setLayer } from './armor/body.js';
import { METALS, metal, shine } from './armor/metals.js';
import { disk } from './armor/disk.js';
import { tunic } from './armor/tunic.js';
import { belt, rope } from './armor/belts.js';
import { around } from './armor/waist.js';
import { openEditor } from './armor/editor.js';
import { looksDialog } from './looks.js';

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
  g.scene.position.y = PLINTH; stand.add(g.scene); figure = g.scene; surface(g.scene);
  $('msg').remove(); document.body.dataset.ready = 1;
}, undefined, () => { $('msg').textContent = 'The figure could not load. Reload the page to try again.'; });

// ---- armour. Each piece is a set of numbers: build() turns them into metal, seat() lays it on the body.
// Pieces with a seat() are plates that rest on whatever is worn beneath; the rest are clothes that can be adjusted.
const PIECES = [tunic, disk, belt, rope], PLATES = PIECES.filter((p) => p.seat), KEEP = 'armor-craft.';
shine.env = scene.environment;
const reseat = () => { for (const p of PLATES) if (p.node) p.seat(p.params, p.node); };
const surface = (node) => { addSurface(node); refit(); };
let editing = null, panel = null, photos = true, stale = null; // photos: thumbnails need retaking. stale: a piece whose settings have just changed
for (const p of PIECES) {
  p.params = structuredClone(p.start);
  try { Object.assign(p.params, JSON.parse(localStorage.getItem(KEEP + p.id))); } catch {}
}
function forge(p) {
  p.node ??= p.create(); if (p.wraps) { if (p.on) refit(); else p.update(p.params, p.node, waist()); } else { p.update(p.params, p.node); layer(p); } photos = true;
}
function layer(p) { if (!p.seat) { setLayer(p.id, p.on ? p.node : null); refit(); } }
// What is worn changes how the rest sits: a belt draws the tunic in, then goes round everything, then plates rest on top.
let figure = null, gripped = 'null';
function waist() {
  const list = []; const take = (node, close, skip) => node?.traverse((m) => m.isMesh && m.name !== skip && list.push({ geometry: m.geometry, close }));
  take(figure, true); for (const i of items) if (i.on && !i.update) take(i.node, true); if (tunic.on) take(tunic.node, false, 'sleeves'); return around(list);
}
function refit() {
  const b = PIECES.find((p) => p.wraps && p.on && p.node), grip = b ? b.grip(b.params) : null, key = JSON.stringify(grip);
  if (key !== gripped) { gripped = key; tunic.grip = grip; if (tunic.node) { tunic.update(tunic.params, tunic.node); setLayer(tunic.id, tunic.on ? tunic.node : null); photos = true; } }
  if (b && figure) { b.update(b.params, b.node, waist()); photos = true; }
  for (const p of PIECES) if (p.wraps) setLayer(p.id, p === b ? p.node : null);
  reseat();
}
const remember = (key, v) => { try { localStorage.setItem(KEEP + key, JSON.stringify(v)); } catch {} };
function changed() { stale = editing; remember(editing.id, editing.params); }
const armour = new T.Group(), clothes = new T.Group(); armour.position.y = clothes.position.y = PLINTH; stand.add(armour, clothes);
function edit(piece) {
  if (editing === piece) return;
  if (!piece.on) wear(piece);
  pick(piece.section); editing = piece; document.body.classList.add('editing');
  panel = openEditor($('editor'), piece, { change: changed, close: stopEditing });
  photos = true; turn(false); stand.rotation.y = 0; resize(); closeUp();
}
function stopEditing() {
  if (!editing) return;
  const b = editing.adjust; editing = panel = null; document.body.classList.remove('editing'); $('editor').hidden = true; resize(); go(28); b.focus();
}
const closeUp = () => (editing.seat ? go(24, PLINTH + editing.params.y, 1.75 * Math.max(1, 0.8 / camera.aspect)) : editing.wraps ? go(18, PLINTH + editing.params.y - 0.06, 2.3 * Math.max(1, 0.8 / camera.aspect)) : go(24));
addEventListener('keydown', (e) => e.key === 'Escape' && !$('looks').open && stopEditing());

// thumbnails are photographs of the real piece, taken in a corner of the canvas just before a frame is drawn
const studio = new T.Scene(), lens = new T.PerspectiveCamera(20, 1, 0.01, 20), chair = new T.Group(), sitter = new T.Mesh();
{ const l = new T.DirectionalLight('#fff4e4', 4); l.position.set(-1, 1.6, 1.4); studio.add(chair, l); studio.background = new T.Color('#8a7867'); }
function photograph(object, into) {
  chair.clear(); chair.add(object); chair.rotation.set(0, 0, 0); object.position.set(0, 0, 0); chair.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(object), s = box.getSize(new T.Vector3()); box.getCenter(object.position).negate(); chair.rotation.set(object.isMesh ? -0.25 : s.y < s.x ? 0.42 : 0.06, -0.5, 0);
  lens.position.z = (Math.max(s.x, s.y) * (object.isMesh ? 0.62 : s.y < s.x ? 0.58 : 0.54)) / Math.tan(0.1745) + s.z / 2;
  const px = into.width / renderer.getPixelRatio();
  renderer.setScissorTest(true); renderer.setViewport(0, 0, px, px); renderer.setScissor(0, 0, px, px); renderer.render(studio, lens);
  into.getContext('2d').drawImage(canvas, 0, canvas.height - into.height, into.width, into.height, 0, 0, into.width, into.height);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
}
function pose(piece, material) { // a stand-in that shares the piece's shape, so the real one stays where it is
  if (material && !piece.node.isMesh) piece = disk; // a swatch of the metal
  if (piece.node.isMesh) { sitter.geometry = piece.node.geometry; sitter.material = material ?? piece.node.material; return sitter; }
  return piece.node.clone();
}
function takePhotos() {
  photos = false;
  for (const p of PIECES) if (p.pic && p.node) photograph(pose(p), p.pic);
  if (panel) for (const m of METALS) if (panel.swatches[m.id]) photograph(pose(editing, metal(m.id)), panel.swatches[m.id]);
}

// touch the piece to open its menu; while the menu is open, drag the piece to move it
const ray = new T.Raycaster(), finger = new T.Vector2(); let drag = null, press = null;
function touched(e, all) {
  finger.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(finger, camera);
  const hit = ray.intersectObjects(armour.children, false)[0]; // only the armour: testing the whole figure on every move is slow
  if (!hit) { // clothes: only looked at on a click
    let m = all && ray.intersectObjects(clothes.children, true)[0]?.object; while (m && m.parent !== clothes) m = m.parent; return m ? { piece: PIECES.find((p) => p.node === m) } : undefined;
  }
  if (ray.ray.direction.dot(new T.Vector3(0, 0, 1).transformDirection(hit.object.matrixWorld)) > 0) return; // seen from behind, he is in the way
  return { piece: PIECES.find((p) => p.node === hit.object), at: stand.worldToLocal(hit.point.clone()) };
}
canvas.addEventListener('pointerdown', (e) => {
  const t = e.isPrimary && touched(e, true); press = t && { ...t, x: e.clientX, y: e.clientY }; if (!t || t.piece !== editing || !t.at) return;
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
function show(item, on) { item.on = on; item.button.setAttribute('aria-checked', on); tally(); }
async function wear(item) {
  const on = !item.on;
  show(item, on);
  if (on && worn[item.slot]) { worn[item.slot].node?.removeFromParent(); show(worn[item.slot], false); }
  if (!on) { if (editing === item) stopEditing(); item.node?.removeFromParent(); delete worn[item.slot]; if (item.wraps || !item.update) refit(); else if (item.node) layer(item); return; }
  worn[item.slot] = item;
  if (item.ready) await item.ready();
  if (item.update) forge(item); else item.node ??= await load(item);
  if (worn[item.slot] === item) (!item.update ? stand : item.seat ? armour : clothes).add(item.node); // it may have been taken off while loading
  if (!item.update || item.wraps) refit();
}
async function load(item) {
  const { scene: node } = await new GLTFLoader().loadAsync('garments/' + item.file);
  node.position.y = PLINTH;
  const mat = new T.MeshPhysicalMaterial({ color: item.color, roughness: 0.95, side: T.DoubleSide, bumpMap: cloth, bumpScale: 0.6, sheen: 0.35, sheenRoughness: 0.7, sheenColor: '#b9b4c4' });
  node.traverse((m) => { if (m.isMesh) { m.material = mat; m.castShadow = m.receiveShadow = true; } });
  surface(node); return node;
}
// the menu: body parts down the left, each with its pieces as large thumbnails, four to a row
const SECTIONS = [
  ['chest', 'Chest', 'M11 5 5 8l-3 7 5 2v10h18V17l5-2-3-7-6-3c-1 4-9 4-10 0z'],
  ['leggings', 'Leggings', 'M9 4h14l2 24h-6l-3-14-3 14H7zM8.700 9h14.600'],
  ['boots', 'Boots', 'M10 4h10v12c0 3 8 3 8 9v3H10zM10 9h10M10 24h18'],
  ['misc', 'Misc', 'M27 16a11 11 0 1 1-22 0 11 11 0 0 1 22 0zM19.500 16a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0z'],
], ACROSS = 4;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const items = [], tabs = {};
function icon(d) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 32 32'); s.setAttribute('aria-hidden', true); p.setAttribute('d', d); s.append(p); return s; }
function row(item) {
  const pic = item.update ? (item.pic = el('canvas', { width: 256, height: 256 })) : el('img', { src: 'garments/' + item.thumb, alt: '' }); pic.className = 'pic';
  item.button = el('button', { className: 'wear', id: 'wear-' + item.id, onclick: () => wear(item) }, pic, el('b', { textContent: item.name }), el('i', { className: 'sw' }));
  item.button.setAttribute('role', 'switch'); item.button.setAttribute('aria-checked', false);
  const li = el('li', { className: 'slot' }, item.button);
  if (item.update) li.append((item.adjust = el('button', { className: 'adjust', id: 'adjust-' + item.id, textContent: 'Adjust', ariaLabel: 'Adjust ' + item.name, onclick: () => edit(item) })));
  return li;
}
function shelves() {
  for (const [id, title, d] of SECTIONS) {
    const mine = items.filter((i) => i.section === id), rows = el('ul', { className: 'rows', id: 'rows-' + id }, ...mine.map(row));
    for (let n = mine.length; n < ACROSS || n % ACROSS; n++) rows.append(el('li', { className: 'slot empty' }, el('span', {}, icon(d)), 'Empty'));
    const b = (tabs[id] = el('button', { id: 'section-' + id, onclick: () => pick(id) }, icon(d), title)), box = el('div', { id: 'panel-' + id }, rows);
    b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', box.id); box.setAttribute('role', 'tabpanel'); box.setAttribute('aria-labelledby', b.id);
    $('tabs').append(b); $('items').append(box);
  }
  let last; try { last = JSON.parse(localStorage.getItem(KEEP + 'section')); } catch {}
  pick(tabs[last] ? last : 'chest');
}
function pick(id) {
  for (const k in tabs) { const on = k === id; tabs[k].setAttribute('aria-selected', on); tabs[k].tabIndex = on ? 0 : -1; $('panel-' + k).hidden = !on; }
  remember('section', id);
}
$('tabs').onkeydown = (e) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!step) return;
  const ids = Object.keys(tabs), at = ids.findIndex((k) => tabs[k] === document.activeElement), next = ids[(at + step + ids.length) % ids.length];
  e.preventDefault(); pick(next); tabs[next].focus();
};
function tally() { // a dot marks each body part that has something on
  for (const id in tabs) { const n = items.filter((i) => i.section === id && i.on).length; tabs[id].classList.toggle('on', n > 0); tabs[id].title = n ? n + ' worn' : ''; }
  if (document.body.dataset.dressed) remember('worn', wearing());
}
const wearing = () => items.filter((i) => i.on).map((i) => i.id);
const dress = (ids) => Promise.all(items.filter((i) => !!i.on !== ids.includes(i.id)).sort((a, b) => !!b.on - !!a.on).map(wear)); // take things off first, then put things on

// ---- saved looks
const portrait = new T.PerspectiveCamera(24, 0.75, 0.05, 60); portrait.position.set(1.75, 1.35, 4.8); portrait.lookAt(0, 1.05, 0);
function photo() {
  const out = el('canvas', { width: 240, height: 320 }), k = 1 / renderer.getPixelRatio(), turned = stand.rotation.y;
  stand.rotation.y = 0; renderer.setScissorTest(true); renderer.setViewport(0, 0, 240 * k, 320 * k); renderer.setScissor(0, 0, 240 * k, 320 * k); renderer.render(scene, portrait);
  out.getContext('2d').drawImage(canvas, 0, canvas.height - 320, 240, 320, 0, 0, 240, 320);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); stand.rotation.y = turned; renderer.render(scene, camera);
  return out.toDataURL('image/jpeg', 0.85);
}
const openLooks = looksDialog($('looks'), {
  capture: () => ({ worn: wearing(), pieces: structuredClone(Object.fromEntries(PIECES.map((p) => [p.id, p.params]))), photo: photo() }),
  apply: async (look) => {
    stopEditing();
    for (const p of PIECES) { Object.assign(p.params, structuredClone({ ...p.start, ...look.pieces[p.id] })); remember(p.id, p.params); if (p.node) forge(p); }
    await dress(look.worn);
  },
});
$('save').onclick = () => openLooks(false); $('load').onclick = () => openLooks(true);

fetch('garments/garments.json').then((r) => r.json()).then(async (list) => {
  items.push(...list, ...PIECES); shelves(); resize(); if (room < 1) go(28);
  let last = null, seen = null; try { last = JSON.parse(localStorage.getItem(KEEP + 'worn')); seen = JSON.parse(localStorage.getItem(KEEP + 'seen')); } catch {}
  seen ??= ['socks', 'shirt', 'trousers', 'disk']; const all = items.map((i) => i.id);
  await dress(Array.isArray(last) ? [...last, ...items.filter((i) => !seen.includes(i.id) && !i.spare).map((i) => i.id)] : items.filter((i) => !i.spare).map((i) => i.id)); // a piece he has never seen goes on, so new work shows
  for (const p of PIECES) if (!p.node) { await p.ready?.(); p.node ??= p.create(); p.wraps ? p.update(p.params, p.node, waist()) : p.update(p.params, p.node); } photos = true; // so that everything has its picture
  remember('seen', all); document.body.dataset.dressed = 1; remember('worn', wearing());
});
$('fold').onclick = () => {
  const shut = $('wardrobe').classList.toggle('shut');
  $('fold').textContent = shut ? 'Show' : 'Hide'; $('fold').setAttribute('aria-expanded', !shut); resize(); if (room < 1) go(28);
};

// ---- views
let fly = null, turning = false, room = 1; // room: the share of the screen's height left above the menu
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function go(deg, y = 0.98, d = 4.9 * Math.max(1 / (room - (room < 1 ? 0.07 : 0)), 0.72 / camera.aspect)) {
  const a = (deg * Math.PI) / 180;
  fly = { p: new T.Vector3(Math.sin(a) * d, y + 0.15, Math.cos(a) * d), t: new T.Vector3(0, y, 0) };
}
function resize() {
  const w = innerWidth, h = innerHeight, phone = matchMedia('(max-width: 860px)').matches, menu = $('wardrobe'), dock = $('dock');
  const right = phone || (menu.classList.contains('shut') && !editing) ? 0 : dock.offsetWidth + 16, below = phone ? dock.offsetHeight : 0;
  document.body.style.setProperty('--right', right + 'px');
  document.body.style.setProperty('--below', below + 'px');
  room = 1 - below / h;
  renderer.setSize(w, h, false); camera.aspect = w / h; photos = true;
  camera.setViewOffset(w, h, right / 2, below / 2, w, h); // keep him centred in the space the menus leave free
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
  if (stale) { if (stale.node) forge(stale); stale = null; }
  if (photos) takePhotos();
  renderer.render(scene, camera);
});
