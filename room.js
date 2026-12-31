// The viewing room: a plain stone gallery with the figure on a turntable plinth.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { setLayer } from './armor/body.js';
import { METALS, finish, metal, shine } from './armor/metals.js';
import { disk } from './armor/disk.js';
import { COATS, mail, tunic } from './armor/tunic.js';
import { NIP, PLATES, backplate, breastplate, measure } from './armor/cuirass.js';
import { TORSO, groups } from './armor/layers.js';
import { belt, rope } from './armor/belts.js';
import { around } from './armor/waist.js';
import { covers, helmet, meetHead } from './armor/head.js';
import { BUILDS, bend, bent, build, fetchBuilds, headShift, plain as standard, pliable, ready as built, reshape, rise, smoothing, unbend, uniforms } from './armor/build.js';
import { openEditor } from './armor/editor.js';
import { looksDialog } from './looks.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // shadows only change when he does, not when the camera moves
renderer.toneMapping = T.ACESFilmicToneMapping;

let stirred = true; // nothing is drawn until something has changed
function stir(shadows = true) { stirred = true; if (shadows) renderer.shadowMap.needsUpdate = true; }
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

// ---- models. They are stored packed small; unpack them into plain points in the figure's own space.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function model(file, material) {
  const unpacks = MeshoptDecoder.supported && (await MeshoptDecoder.ready.then(() => true, () => false)); // some hosts forbid the unpacker: use the full-size originals there
  const { scene: node } = await loader.loadAsync(unpacks ? file : file.replace('packed/hero', 'model/hero').replace('packed/', 'garments/')); node.updateMatrixWorld(true);
  const out = new T.Group(); out.position.y = PLINTH;
  node.traverse((m) => {
    if (!m.isMesh) return; const g = m.geometry, plain = (a, n) => { const v = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) v[i * n + k] = a.getComponent(i, k); return new T.BufferAttribute(v, n); };
    for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) if (g.attributes[k]) g.setAttribute(k, plain(g.attributes[k], n));
    g.applyMatrix4(m.matrixWorld); if (g.attributes.color) smoothing(g); const mesh = new T.Mesh(g, g.attributes.deep ? material.clone() : material); mesh.castShadow = mesh.receiveShadow = true; out.add(mesh);
  });
  return out;
}
const fail = (text) => { const m = $('msg'); m.textContent = text; m.hidden = false; };
const arrives = model('packed/hero.glb', new T.MeshStandardMaterial({ color: '#b3a79b', roughness: 0.62 })).then((node) => { figure = pliable(node); meetHead(node); tuck(node, true); stand.add(node); setLayer('figure', node); });

// ---- armour. Each piece is a set of numbers: build() turns them into metal, seat() lays it on the body.
// Pieces with a seat() are plates that rest on whatever is worn beneath; the rest are clothes that can be adjusted.
const PIECES = [helmet, ...covers, ...COATS, mail, ...PLATES, disk, belt, rope], KEEP = 'armor-craft.';
shine.env = scene.environment;
let swatches = false; // the metal swatches need taking
let editing = null, panel = null, stale = null; // stale: a piece whose settings have just changed
function adopt(p, saved) { // take on saved settings, keeping only what this version understands
  const q = structuredClone({ ...p.start, ...saved });
  for (const [k, v] of Object.entries(p.start)) if (typeof q[k] !== typeof v || (typeof v === 'number' && !Number.isFinite(q[k])) || (Array.isArray(v) && q[k]?.length !== v.length)) q[k] = structuredClone(v);
    else if (v && typeof v === 'object') for (const i in v) if (v[i] && typeof v[i] === 'object') q[k][i] = { ...v[i], ...q[k][i] }; else q[k][i] ??= v[i];
  for (const c of p.controls.flatMap((g) => g[1])) if (!c.type) q[c.key] = Math.min(c.max, Math.max(c.min, q[c.key]));
  Object.assign(p.params, q);
}
const SETTINGS = [...PIECES, build]; // everything with settings to keep
for (const p of SETTINGS) {
  p.params = structuredClone(p.start);
  try { adopt(p, JSON.parse(localStorage.getItem(KEEP + p.id))); } catch {}
}
// What is worn changes how the rest sits: a belt draws the tunic in, then goes round everything, then plates rest on top.
// refit() brings all of it up to date, and each piece is only remade if something about its shape has changed.
let figure = null, held = 0;
const garments = () => items.filter((i) => i.on && !i.update && i.node), belted = () => PIECES.find((p) => p.wraps && p.on && p.node);
const coat = () => COATS.find((c) => c.on && c.loaded());
function waist() { // everything a belt goes round
  const list = []; const take = (node, close, skip) => node?.traverse((m) => m.isMesh && m.name !== skip && list.push({ geometry: m.geometry, close }));
  take(figure, true); for (const i of garments()) take(i.node, true); for (const c of [coat(), mail.on && mail]) if (c?.node) for (const m of c.node.children) if (m.name === 'torso' || m.name === 'skirt') take(m, false);
  for (const q of PLATES) if (q.on && q.node) take(q.node, false); return around(list);
}
function beneath() { // everything a plate has to clear: the outermost clothes on his torso, or his skin
  const list = [], c = [coat(), mail.on && mail].filter((q) => q?.node?.userData.key); for (const q of c) for (const m of q.node.children) if (m.name !== 'sleeves' && m.geometry.attributes.position) list.push({ geometry: m.geometry, arms: false });
  for (const n of [figure, ...garments().map((i) => i.node)]) n?.traverse((m) => m.isMesh && list.push({ geometry: m.geometry, arms: true })); return list;
}
let taut = { key: '' }; const cast = () => { const key = dressedIn(); if (taut.key !== key) taut = { key, m: measure(beneath()) }; return taut.m; }; // measured once for both plates
const dressedIn = () => garments().map((i) => i.id).join() + (coat() ? coat().id + coat().node?.userData.key : '') + (mail.on && mail.loaded() ? mail.node?.userData.key : '');
function make(p, around = '') { // around: what it has to fit
  p.node ??= p.create(); const key = p.shape(p.params) + around, changed = p.node.userData.key !== key;
  if (changed) { p.update(p.params, p.node, p.wraps ? waist() : p.plate && cast()); p.node.userData.key = key; }
  p.look(p.params, p.node); if (!p.seat && !p.head) pliable(p.node); return changed;
}
function refit() {
  if (held) return; reshape(build.params); const shift = headShift();
  const has = (id) => (items.find((i) => i.id === id)?.on ? 1 : 0); uniforms.bodyWorn.value.set(has('shirt') || has('tunic') || has('doublet') || has('mail'), has('shirt'), has('trousers') || has('socks'));
  const b = PIECES.find((p) => p.wraps && p.on), t = coat();
  const rings = mail.on && mail.loaded(), steel = breastplate.on, grip = steel ? NIP : b ? b.grip(b.params) : null;
  for (const c of COATS) { c.belted = c === t ? grip : null; c.plated = c === t && !!steel; c.pit = c === t && !!rings && mail.params.sleeve > 0.13; c.pressed = c === t && (rings || steel) ? (rings && mail.params.collar > 0.004 ? 2 : 1) : 0; } if (t) make(t);
  mail.belted = rings ? grip : null; mail.plated = !!steel; breastplate.backed = !!backplate.on; mail.over = (rings && t) || null; if (rings) make(mail);
  for (const m of tucked) m.geometry.setDrawRange(0, (t && t.params.sleeve > 0.13) || (rings && mail.params.sleeve > 0.13) || (m.userData.skin && has('shirt') && items.find((i) => i.id === 'shirt').node) ? m.userData.seen : Infinity);
  const all = dressedIn(); if (figure) for (const p of PLATES) if (p.on) make(p, all);
  { const shirt = items.find((i) => i.id === 'shirt')?.node, d = t?.params; if (shirt) shirt.visible = !(d?.quilt && d.collar > 0.02 && d.sleeve > 0.5 && d.skirt > 0.15); } // wholly covered: not worth drawing
  if (figure && b) make(b, all + PLATES.map((p) => (p.on ? p.node.userData.key : '')).join());
  for (const p of PIECES) if (p.head && p.on && figure) { make(p, p.needs && helmet.shape(helmet.params)); if (p.swing) p.swing(p.params, p.node); p.node.position.set(...shift); }
  for (const p of PIECES) if (!p.seat && !p.head) setLayer(p.id, p.on && p.node?.userData.key ? p.node : null, p.node?.userData.key);
  for (const i of items) if (!i.update && i.node) setLayer(i.id, i.on ? i.node : null);
  for (const p of PIECES) if (p.seat && p.on) { make(p); p.seat(p.params, p.node); }
  stir();
}
async function together(work) { held++; try { await work(); } finally { held--; refit(); } } // several changes, one refit

// Skin and shirt under a sleeve's seam at the armpit can't be seen, but can catch the light between the cloths: leave them out while covered.
const tucked = [];
function tuck(node, skin) {
  node.traverse((m) => {
    if (!m.isMesh || !m.geometry.index || m.geometry.index.count < 9000) return;
    const p = m.geometry.attributes.position, ix = m.geometry.index.array, under = (i) => (Math.abs(p.getX(i)) - 0.196) ** 2 + (p.getY(i) - 1.415) ** 2 + (p.getZ(i) * 0.65) ** 2 < 0.003, seen = [], hid = [];
    for (let t = 0; t < ix.length; t += 3) (under(ix[t]) && under(ix[t + 1]) && under(ix[t + 2]) ? hid : seen).push(ix[t], ix[t + 1], ix[t + 2]);
    ix.set(seen); ix.set(hid, seen.length); m.userData.seen = seen.length; m.userData.skin = skin; tucked.push(m);
  });
}
const remember = (key, v) => { try { localStorage.setItem(KEEP + key, JSON.stringify(v)); } catch {} };
let saving = 0; // sliders move many times a second: write settings down once they rest
function changed() { const p = (stale = editing); if (p === build) { morph = null; chosen(); } clearTimeout(saving); saving = setTimeout(() => remember(p.id, p.params), 200); }
addEventListener('pagehide', () => { for (const p of SETTINGS) remember(p.id, p.params); });
const armour = new T.Group(), clothes = new T.Group(); armour.position.y = clothes.position.y = PLINTH; stand.add(armour, clothes);
function edit(piece) {
  if (editing === piece) return;
  if (piece.on && !piece.node) return; // still loading
  if (!piece.on) wear(piece);
  pick(piece.section, piece.group); editing = piece; document.body.classList.add('editing');
  panel = openEditor($('editor'), piece, { change: changed, close: stopEditing, glide });
  swatches = true; pictured.delete(piece); turn(false); if (stand.rotation.y) { stand.rotation.y = 0; stir(); } resize(); closeUp();
}
let gliding = null; // a setting on its way to a new value by itself
function glide(key, to) { gliding = { piece: editing, key, to }; }
function stopEditing() {
  if (!editing) return;
  const b = editing.adjust; editing = panel = null; document.body.classList.remove('editing'); $('editor').hidden = true; resize(); go(28); b.focus();
}
const closeUp = () => (editing.head ? go(32, PLINTH + rise(1.8), 1.3 * Math.max(1, 0.8 / camera.aspect)) : editing.seat ? go(24, PLINTH + rise(editing.params.y), 1.75 * Math.max(1, 0.8 / camera.aspect)) : editing.plate ? go(editing === backplate ? 165 : 28, PLINTH + rise(1.33), 1.9 * Math.max(1, 0.8 / camera.aspect)) : editing.wraps ? go(18, PLINTH + rise(editing.params.y) - 0.06, 2.3 * Math.max(1, 0.8 / camera.aspect)) : go(24));
addEventListener('keydown', (e) => e.key === 'Escape' && !$('looks').open && stopEditing());

// thumbnails are photographs of the real piece, taken in a corner of the canvas just before a frame is drawn
const studio = new T.Scene(), lens = new T.PerspectiveCamera(20, 1, 0.01, 20), chair = new T.Group(), sitter = new T.Mesh();
{ const l = new T.DirectionalLight('#fff4e4', 4); l.position.set(-1, 1.6, 1.4); studio.add(chair, l); studio.background = new T.Color('#8a7867'); }
function photograph(object, into, shaped = false) {
  chair.clear(); chair.add(object); chair.rotation.set(0, 0, 0); object.position.set(0, 0, 0); chair.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(object), s = box.getSize(new T.Vector3()); box.getCenter(object.position).negate(); chair.rotation.set(object.isMesh ? -0.25 : s.y < s.x ? 0.42 : 0.06, -0.5, 0);
  lens.position.z = (Math.max(s.x, s.y) * (object.isMesh ? 0.62 : s.y < s.x ? 0.58 : 0.54)) / Math.tan(0.1745) + s.z / 2;
  if (shaped) { object.position.set(0, -1.03, 0); chair.rotation.set(0.03, -0.45, 0); lens.position.z = 6.3; } // whole bodies, all to one scale
  const px = into.width / renderer.getPixelRatio();
  const on = uniforms.bodyOn.value, worn = uniforms.bodyWorn.value.clone(); if (shaped) uniforms.bodyWorn.value.set(0, 0, 0); else uniforms.bodyOn.value = 0; // pictured as cut, whoever wears it
  renderer.setScissorTest(true); renderer.setViewport(0, 0, px, px); renderer.setScissor(0, 0, px, px); renderer.render(studio, lens); uniforms.bodyOn.value = on; uniforms.bodyWorn.value.copy(worn);
  into.getContext('2d').drawImage(canvas, 0, canvas.height - into.height, into.width, into.height, 0, 0, into.width, into.height);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
}
function pose(piece, material) { // a stand-in that shares the piece's shape, so the real one stays where it is
  if (material && !piece.node.isMesh) piece = disk; // a swatch of the metal
  if (piece.node.isMesh) { sitter.geometry = piece.node.geometry; sitter.material = material ?? piece.node.material; return sitter; }
  const twin = piece.node.clone(), hinge = piece.hinged && twin.children[0]; if (hinge) { hinge.rotation.set(0, 0, 0); hinge.position.set(...piece.node.userData.hinge); } return twin; // face covers are pictured closed
}
const pictured = new Map(); // the settings each thumbnail was taken with
function takePhotos() { // one at a time, and only of what has changed
  for (const p of PIECES) {
    if (!p.pic || (p.ready && !p.loaded()) || ((p.wraps || p.head || p.plate) && !figure)) continue;
    const key = JSON.stringify(p.params) + (p.on && p.node ? p.node.userData.key : ''); if (pictured.get(p) === key) continue;
    if (!p.on) make(p, p.plate ? dressedIn() : p.needs && helmet.shape(helmet.params)); photograph(pose(p), p.pic); pictured.set(p, key); if (p === editing && p.seat) swatches = true; return true;
  }
  if (built() && figure) for (const b of BUILDS) if (b.pic && !b.taken) { b.taken = true; reshape(b.set); photograph(figure.clone(), b.pic, true); reshape(build.params); return true; }
  if (swatches && panel && disk.node) { swatches = false; for (const m of METALS) if (panel.swatches[m.id]) photograph(pose(editing, finish(m.id, editing.params.finish ?? 'hammered', true)), panel.swatches[m.id]); return true; }
}

// touch the piece to open its menu; while the menu is open, drag the piece to move it
const ray = new T.Raycaster(), finger = new T.Vector2(); let drag = null, press = null;
function touched(e, all) {
  finger.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(finger, camera);
  const hit = ray.intersectObjects(armour.children, false)[0]; // only the armour: testing the whole figure on every move is slow
  if (!hit) { // clothes: only looked at on a click
    const soft = []; if (all === true) for (const p of PIECES) if (p.on && p.node?.parent === clothes && !p.head) p.node.traverse((m) => { if (m.isMesh && m.geometry.attributes.position) { soft.push([m, m.geometry]); m.geometry = bent(m.geometry); } }); // look for him where he now is
    let m = all && ray.intersectObjects(all === true ? clothes.children : all, true)[0]?.object; for (const [q, g] of soft) q.geometry = g; while (m && m.parent !== clothes) m = m.parent; return m ? { piece: PIECES.find((p) => p.node === m) } : undefined;
  }
  if (ray.ray.direction.dot(new T.Vector3(0, 0, 1).transformDirection(hit.object.matrixWorld)) > 0) return; // seen from behind, he is in the way
  return { piece: PIECES.find((p) => p.node === hit.object), at: stand.worldToLocal(hit.point.clone()) };
}
canvas.addEventListener('pointerdown', (e) => {
  const t = e.isPrimary && touched(e, true); press = t && { ...t, x: e.clientX, y: e.clientY }; if (!t || t.piece !== editing) return;
  if (editing.hinged) { gliding = null; drag = { swing: editing.params.raise, y: e.clientY }; fly = null; controls.enabled = false; e.stopImmediatePropagation(); canvas.setPointerCapture(e.pointerId); return; }
  if (!t.at) return;
  const now = bend([editing.params.x, editing.params.y, t.at.z]); drag = { x: t.at.x - now[0], y: t.at.y - now[1], plane: new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0, 0, 1).applyQuaternion(stand.quaternion), stand.localToWorld(t.at.clone())) };
  fly = null; controls.enabled = false; e.stopImmediatePropagation(); canvas.setPointerCapture(e.pointerId);
}, true);
canvas.addEventListener('pointermove', (e) => {
  if (!drag) { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = touched(e, editing?.hinged && [editing.node])?.piece ? 'grab' : ''; return; }
  if ('swing' in drag) { editing.params.raise = Math.min(105, Math.max(0, drag.swing + (drag.y - e.clientY) * 0.45)); panel.refresh(); changed(); return; }
  finger.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(finger, camera);
  const at = ray.ray.intersectPlane(drag.plane, new T.Vector3()); if (!at) return; stand.worldToLocal(at);
  const [x, y] = unbend([at.x - drag.x, at.y - drag.y, at.z]), to = { x, y };
  for (const c of editing.controls.flatMap((g) => g[1])) if (c.key === 'x' || c.key === 'y') { const v = to[c.key]; editing.params[c.key] = c.snap && Math.abs(v) < c.snap ? 0 : Math.min(c.max, Math.max(c.min, v)); }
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
async function wear(item, on = !item.on) {
  if (!!item.on === on) return; const old = worn[item.slot], base = item.needs && items.find((i) => i.id === item.needs);
  if (on && old) { if (editing === old) stopEditing(); old.node?.removeFromParent(); show(old, false); }
  if (on && base) await wear(base, true); // a face cover needs a helmet to hang from
  show(item, on);
  if (!on) { if (editing === item) stopEditing(); item.node?.removeFromParent(); delete worn[item.slot]; for (const i of items) if (i.needs === item.id) wear(i, false); refit(); return; }
  worn[item.slot] = item;
  try { await item.ready?.(); if (!item.update) item.node ??= await (item.coming ??= load(item)); } catch (e) { // could not be fetched: leave it off, so it can be tried again
    console.error(e); item.coming = null; if (worn[item.slot] === item) { delete worn[item.slot]; show(item, false); } fail(`The ${item.name.toLowerCase()} could not load. Check your connection and try again.`); setTimeout(() => ($('msg').hidden = true), 5000); return;
  }
  if (worn[item.slot] !== item) return; // taken off again while loading
  item.node ??= item.create(); (!item.update ? stand : item.seat ? armour : clothes).add(item.node); refit();
}
async function load(item) {
  const node = await model('packed/' + item.id + '.glb', new T.MeshPhysicalMaterial({ color: item.color, roughness: 0.95, side: T.DoubleSide, bumpMap: cloth, bumpScale: 0.6, sheen: 0.35, sheenRoughness: 0.7, sheenColor: '#b9b4c4' }));
  if (item.id === 'shirt') tuck(node); return pliable(node);
}
// the menu: body parts down the left, each with its pieces as large thumbnails, four to a row
const SECTIONS = [ // a section may be split into groups, shown one at a time
  ['body', 'Body', 'M20 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM7 15l5-2h8l5 2 2 9M7 15l-2 9M11 15v14M21 15v14M11 21h10'],
  ['head', 'Head', 'M5 19a11 13 0 0 1 22 0v3H5zM5 22v5h6v-5M27 22v5h-6v-5M16 6v16', [['helmet', 'Helmets'], ['face', 'Face covers']]],
  ['chest', 'Chest', 'M11 5 5 8l-3 7 5 2v10h18V17l5-2-3-7-6-3c-1 4-9 4-10 0z', groups(TORSO), 'padding'],
  ['leggings', 'Leggings', 'M9 4h14l2 24h-6l-3-14-3 14H7zM8.700 9h14.600'],
  ['boots', 'Boots', 'M10 4h10v12c0 3 8 3 8 9v3H10zM10 9h10M10 24h18'],
  ['misc', 'Misc', 'M27 16a11 11 0 1 1-22 0 11 11 0 0 1 22 0zM19.500 16a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0z'],
], ACROSS = 4;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const items = [], tabs = {}, subs = {};
function icon(d) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 32 32'); s.setAttribute('aria-hidden', true); p.setAttribute('d', d); s.append(p); return s; }
function row(item) {
  const pic = item.update ? (item.pic = el('canvas', { width: 256, height: 256 })) : el('img', { src: 'packed/' + item.id + '.webp', alt: '' }); pic.className = 'pic';
  item.button = el('button', { className: 'wear', id: 'wear-' + item.id, onclick: () => wear(item) }, pic, el('b', { textContent: item.name }), el('i', { className: 'sw' }));
  item.button.setAttribute('role', 'switch'); item.button.setAttribute('aria-checked', false);
  const li = el('li', { className: 'slot' }, item.button);
  if (item.update) li.append((item.adjust = el('button', { className: 'adjust', id: 'adjust-' + item.id, textContent: 'Adjust', ariaLabel: 'Adjust ' + item.name, onclick: () => edit(item) })));
  return li;
}
function shelves() {
  for (const [id, title, d, groups, first] of SECTIONS) {
    const shelf = (mine, key) => { const rows = el('ul', { className: 'rows', id: 'rows-' + key }, ...mine.map(row)); for (let n = mine.length; n < ACROSS || n % ACROSS; n++) rows.append(el('li', { className: 'slot empty' }, el('span', {}, icon(d)), 'Empty')); return rows; };
    const all = items.filter((i) => i.section === id), rows = [];
    if (id === 'body') rows.push(bodies()); else if (groups) { const bar = el('div', { className: 'parts sub' + (groups.length > 3 ? ' layers' : ''), role: 'group', ariaLabel: title }), lists = (subs[id] = {}); for (const [g, name] of groups) { const list = shelf(all.filter((i) => i.group === g), g), b = el('button', { id: 'group-' + g, onclick: () => choose(id, g) }, name); lists[g] = [b, list]; bar.append(b); rows.push(list); } rows.unshift(bar); choose(id, first ?? groups[0][0]); } else rows.push(shelf(all, id));
    const b = (tabs[id] = el('button', { id: 'section-' + id, onclick: () => pick(id) }, icon(d), title)), box = el('div', { id: 'panel-' + id }, ...rows);
    b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', box.id); box.setAttribute('role', 'tabpanel'); box.setAttribute('aria-labelledby', b.id);
    $('tabs').append(b); $('items').append(box);
  }
  let last; try { last = JSON.parse(localStorage.getItem(KEEP + 'section')); } catch {}
  pick(tabs[last] ? last : 'head');
}
// his body: a row of ready-made builds, and sliders for making his own
const noBuilds = (e) => { console.error(e); fail('The body shapes could not load. Check your connection and try again.'); setTimeout(() => ($('msg').hidden = true), 5000); };
let morph = null; // a change of build on its way
function bodies() {
  const list = el('ul', { className: 'rows', id: 'rows-body' }, ...BUILDS.map((b) => {
    b.pic = el('canvas', { width: 256, height: 256, className: 'pic' }); b.button = el('button', { className: 'wear', id: 'build-' + b.id, onclick: () => take(b) }, b.pic, el('b', { textContent: b.name })); return el('li', { className: 'slot' }, b.button);
  }));
  build.adjust = el('button', { className: 'adjust', id: 'adjust-body', textContent: 'Adjust his build', onclick: async () => { try { await fetchBuilds(); edit(build); } catch (e) { noBuilds(e); } } });
  chosen(); return el('div', { className: 'bodies' }, list, build.adjust);
}
function chosen() { for (const b of BUILDS) b.button?.setAttribute('aria-pressed', Object.keys(b.set).every((k) => Math.abs(b.set[k] - build.params[k]) < 1e-6)); }
async function take(b) { try { await fetchBuilds(); } catch (e) { return noBuilds(e); } morph = { from: { ...build.params }, to: b.set, t: 0 }; }
function choose(id, group) { for (const g in subs[id]) { const [b, list] = subs[id][g]; b.setAttribute('aria-pressed', g === group); list.hidden = g !== group; } }
function pick(id, group) {
  if (group) choose(id, group);
  for (const k in tabs) { const on = k === id; tabs[k].setAttribute('aria-selected', on); tabs[k].tabIndex = on ? 0 : -1; $('panel-' + k).hidden = !on; }
  remember('section', id); if (id === 'body') fetchBuilds().then(() => { rest = 0; }, noBuilds);
}
$('tabs').onkeydown = (e) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!step) return;
  const ids = Object.keys(tabs), at = ids.findIndex((k) => tabs[k] === document.activeElement), next = ids[(at + step + ids.length) % ids.length];
  e.preventDefault(); pick(next); tabs[next].focus();
};
function tally() { // a dot marks each body part that has something on
  for (const id in tabs) { const n = items.filter((i) => i.section === id && i.on).length; tabs[id].classList.toggle('on', n > 0); tabs[id].title = n ? n + ' worn' : ''; }
  for (const id in subs) for (const g in subs[id]) subs[id][g][0].classList.toggle('on', items.some((i) => i.section === id && i.group === g && i.on));
  if (document.body.dataset.dressed && !held) remember('worn', wearing());
}
const wearing = () => items.filter((i) => i.on).map((i) => i.id);
const dress = (ids) => together(() => Promise.all(items.filter((i) => !!i.on !== ids.includes(i.id)).sort((a, b) => !!b.on - !!a.on).map((i) => wear(i, ids.includes(i.id))))); // take things off first, then put things on

// ---- saved looks
const portrait = new T.PerspectiveCamera(24, 0.75, 0.05, 60);
function photo() {
  const big = tall(); portrait.position.set(1.75 * big, 1.35, 4.8 * big); portrait.lookAt(0, 1.05 * big, 0);
  const out = el('canvas', { width: 240, height: 320 }), k = 1 / renderer.getPixelRatio(), turned = stand.rotation.y;
  stand.rotation.y = 0; renderer.shadowMap.needsUpdate = true; renderer.setScissorTest(true); renderer.setViewport(0, 0, 240 * k, 320 * k); renderer.setScissor(0, 0, 240 * k, 320 * k); renderer.render(scene, portrait);
  out.getContext('2d').drawImage(canvas, 0, canvas.height - 320, 240, 320, 0, 0, 240, 320);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); stand.rotation.y = turned; renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera);
  return out.toDataURL('image/jpeg', 0.85);
}
const openLooks = looksDialog($('looks'), {
  standard: () => ({ worn: items.filter((i) => !i.spare).map((i) => i.id), pieces: {} }),
  capture: () => ({ worn: wearing(), pieces: structuredClone(Object.fromEntries(SETTINGS.map((p) => [p.id, p.params]))), photo: photo() }),
  apply: async (look) => {
    stopEditing(); morph = null; const body = { ...build.start, ...look.pieces?.body }; if (!standard(body)) await fetchBuilds().catch(noBuilds);
    for (const p of SETTINGS) { adopt(p, look.pieces?.[p.id]); remember(p.id, p.params); }
    await dress(look.worn); chosen(); go(28); remember('worn', wearing());
  },
});
$('save').onclick = () => openLooks(false); $('load').onclick = () => openLooks(true);

stand.visible = false; // he appears dressed, not piece by piece
fetch('garments/garments.json').then((r) => r.json()).then(async (list) => {
  items.push(...list, ...PIECES); shelves(); resize(); if (room < 1) go(28);
  const recall = (key) => { try { const v = JSON.parse(localStorage.getItem(KEEP + key)); return Array.isArray(v) ? v : null; } catch { return null; } }, last = recall('worn'), seen = recall('seen') ?? ['socks', 'shirt', 'trousers', 'disk'];
  const fresh = items.filter((i) => !i.spare && (!last || !seen.includes(i.id))).map((i) => i.id); // a piece he has never seen goes on, so new work shows
  await together(async () => { await Promise.all([arrives, standard(build.params) || fetchBuilds().catch(noBuilds), dress([...(last ?? []), ...fresh])]); });
  stand.visible = true; $('msg').hidden = true; document.body.dataset.ready = document.body.dataset.dressed = 1; stir(); remember('seen', items.map((i) => i.id)); remember('worn', wearing());
  await tunic.ready(); stir(false); // so that everything has its picture
}).catch((e) => { console.error(e); fail('The figure could not load. Reload the page to try again.'); });
$('fold').onclick = () => {
  const shut = $('wardrobe').classList.toggle('shut');
  $('fold').textContent = shut ? 'Show' : 'Hide'; $('fold').setAttribute('aria-expanded', !shut); resize(); if (room < 1) go(28);
};

// ---- views
let fly = null, turning = false, room = 1; // room: the share of the screen's height left above the menu
const still = matchMedia('(prefers-reduced-motion: reduce)');
const tall = () => Math.max(1, rise(1.9) / 1.9);
function go(deg, y = 0.05 + 0.93 * rise(1.9) / 1.9, d = 4.9 * tall() * Math.max(1 / (room - (room < 1 ? 0.07 : 0)), 0.72 / camera.aspect)) {
  if (typeof y === 'function') y = y();
  const a = (deg * Math.PI) / 180, s = new T.Spherical().setFromVector3(new T.Vector3(Math.sin(a), 0.15 / d, Math.cos(a))); s.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, Math.hypot(d, 0.15)));
  fly = { t: new T.Vector3(0, y, 0), s, p: new T.Vector3().setFromSpherical(s).add(new T.Vector3(0, y, 0)) };
}
const around1 = new T.Spherical(), arm = new T.Vector3();
function flyOn(k) { // walk round him, never through him
  around1.setFromVector3(arm.copy(camera.position).sub(controls.target)); const turnBy = Math.atan2(Math.sin(fly.s.theta - around1.theta), Math.cos(fly.s.theta - around1.theta));
  around1.theta += turnBy * k; around1.phi += (fly.s.phi - around1.phi) * k; around1.radius += (fly.s.radius - around1.radius) * k; controls.target.lerp(fly.t, k);
  camera.position.setFromSpherical(around1).add(controls.target); stir(false);
  if (camera.position.distanceTo(fly.p) < 0.003) fly = null;
}
function resize() {
  const w = innerWidth, h = innerHeight, phone = matchMedia('(max-width: 860px)').matches, menu = $('wardrobe'), dock = $('dock');
  const right = phone || (menu.classList.contains('shut') && !editing) ? 0 : dock.offsetWidth + 16, below = phone ? dock.offsetHeight : 0;
  document.body.style.setProperty('--right', right + 'px');
  document.body.style.setProperty('--below', below + 'px');
  room = Math.max(0.3, 1 - below / h);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.setViewOffset(w, h, right / 2, below / 2, w, h); // keep him centred in the space the menus leave free
  camera.updateProjectionMatrix(); stir(false);
}
addEventListener('resize', resize); resize();
go(28); flyOn(1); fly = null;
controls.addEventListener('start', () => (fly = null)); controls.addEventListener('change', () => stir(false));
canvas.addEventListener('webglcontextrestored', () => { pictured.clear(); stir(); });
function turn(v) { turning = v; $('spin').setAttribute('aria-pressed', v); }
for (const [id, ...v] of [['front', 0], ['side', 90], ['back', 180], ['head', 25, () => rise(1.7) + 0.14, 1.3]])
  $(id).onclick = () => { turn(false); if (stand.rotation.y) { stand.rotation.y = 0; stir(); } go(...v); };
$('spin').onclick = () => turn(!turning);
canvas.addEventListener('keydown', (e) => { // arrow keys walk round him, + and - step closer or back
  const by = { ArrowLeft: [-0.2, 0, 1], ArrowRight: [0.2, 0, 1], ArrowUp: [0, -0.12, 1], ArrowDown: [0, 0.12, 1], '+': [0, 0, 0.88], '=': [0, 0, 0.88], '-': [0, 0, 1.14] }[e.key]; if (!by) return; e.preventDefault();
  const s = fly?.s.clone() ?? new T.Spherical().setFromVector3(arm.copy(camera.position).sub(controls.target)), t = (fly?.t ?? controls.target).clone();
  s.theta += by[0]; s.phi = Math.min(controls.maxPolarAngle, Math.max(0.3, s.phi + by[1])); s.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, s.radius * by[2])); fly = { t, s, p: new T.Vector3().setFromSpherical(s).add(t) };
});
const clock = new T.Clock(); let rest = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (turning) { stand.rotation.y += dt * 0.35; stir(); }
  if (fly) flyOn(still.matches ? 1 : 1 - Math.exp(-7 * dt));
  controls.update();
  if (gliding) { const { piece, key, to } = gliding, v = piece.params[key], next = still.matches ? to : v + Math.sign(to - v) * Math.min(Math.abs(to - v), dt * 190); if (piece !== editing) gliding = null; else { piece.params[key] = next; panel.refresh(); changed(); if (next === to) gliding = null; } }
  if (morph) { // grow into the new build
    morph.t = still.matches ? 1 : Math.min(1, morph.t + dt / 0.5); const e = morph.t * morph.t * (3 - 2 * morph.t); for (const k in morph.to) build.params[k] = morph.t === 1 ? morph.to[k] : morph.from[k] + (morph.to[k] - morph.from[k]) * e;
    if (morph.t === 1) { morph = null; remember('body', build.params); chosen(); if (editing === build) panel.refresh(); go(fly ? 28 : (new T.Spherical().setFromVector3(arm.copy(camera.position).sub(controls.target)).theta * 180) / Math.PI); } rest = 0; refit();
  }
  if (stale) { stale = null; rest = 0; refit(); }
  rest += dt; if (rest > 0.12 && document.body.dataset.dressed && takePhotos()) stirred = true; // thumbnails wait until a slider rests, and borrow a corner of the canvas
  if (!stirred) return;
  stirred = false; renderer.render(scene, camera);
});
