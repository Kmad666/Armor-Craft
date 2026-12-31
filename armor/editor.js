// The Adjust panel. It is built from a piece's own list of controls, so new pieces get their menu for free.
import { METALS } from './metals.js';
import { DYES, PATTERNS, paint } from './wool.js';
import { BAGS } from './bags.js';
import { place } from './belts.js';
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export function openEditor(panel, piece, { change, close, glide }) {
  const p = piece.params, rows = [], swatches = {};
  const body = make('div', { className: 'body' });
  if (p.metal) {
    const metals = make('div', { className: 'metals' }); metals.setAttribute('role', 'radiogroup'); metals.setAttribute('aria-label', 'Metal');
    for (const m of METALS) {
      const pic = make('canvas', { className: 'pic', width: 152, height: 152 }), input = make('input', { type: 'radio', name: 'metal', value: m.id, id: 'metal-' + m.id });
      input.onchange = () => { p.metal = m.id; change(); };
      metals.append(make('label', {}, input, pic, m.name)); swatches[m.id] = pic; rows.push(() => (input.checked = p.metal === m.id));
    }
    body.append(make('h3', { textContent: 'Metal' }), metals);
  }
  if (piece.parts) body.append(...dyes(piece, rows, change));
  for (const [title, list] of piece.controls) {
    const group = make('div', { className: 'group' }); body.append(make('h3', { textContent: title }), group);
    for (const c of list) {
      if (c.type === 'moves') { group.append(make('div', { className: 'wide' }, make('div', { className: 'parts', role: 'group', ariaLabel: c.name }, ...c.from.map(([id, name, to]) => make('button', { id: `${c.key}-${id}`, onclick: () => glide(c.key, to) }, name))))); continue; }
      if (c.type) { group.append(make('div', { className: 'wide' }, make('h4', { textContent: c.name }), (c.type === 'dye' ? swatchRow : picker)(c.key, title + ' ' + c.name.toLowerCase(), c.from, () => p, rows, change))); continue; }
      const out = make('output'), input = make('input', { type: 'range', min: c.min, max: c.max, step: c.step, id: 'set-' + c.key });
      const put = () => { input.value = p[c.key]; out.textContent = c.show(p[c.key]); input.setAttribute('aria-valuetext', out.textContent); };
      input.oninput = () => { let v = +input.value; if (c.snap && Math.abs(v) < c.snap) v = 0; p[c.key] = v; out.textContent = c.show(v); input.setAttribute('aria-valuetext', out.textContent); change(); };
      input.onchange = put; rows.push(put); if (c.flip) input.style.direction = 'rtl'; // longer to the right
      group.append(make('label', { className: 'row' }, make('span', { textContent: c.name }), out, input));
    }
  }
  if (piece.bags) body.append(...bagMenu(piece, rows, change));
  const refresh = () => rows.forEach((f) => f());
  const reset = make('button', { textContent: 'Reset', id: 'reset', onclick: () => { Object.assign(p, structuredClone(piece.start)); refresh(); change(); } });
  const done = make('button', { textContent: 'Done', id: 'done', onclick: close });
  panel.replaceChildren(make('header', {}, make('h2', { textContent: piece.name }), reset, done), body);
  panel.hidden = false; refresh();
  return { refresh, swatches };
}
function swatchRow(key, label, from, now, redo, change) { // now(): the settings this row belongs to
  const set = (v) => { now()[key] = v; redo.forEach((f) => f()); change(); }, own = make('input', { type: 'color', id: 'own-' + key, ariaLabel: label + ': your own', title: 'Your own color', oninput: () => set(own.value) });
  redo.push(() => { own.value = now()[key]; own.classList.toggle('on', !from.some((d) => d[1] === now()[key])); });
  return make('div', { className: 'dyes' }, ...from.map(([name, hex]) => { const b = make('button', { title: name, ariaLabel: `${label}: ${name}`, onclick: () => set(hex) }); b.dataset.dye = key + name; b.style.background = hex; redo.push(() => b.setAttribute('aria-pressed', now()[key] === hex)); return b; }), own);
}
function picker(key, label, from, now, redo, change) {
  const box = make('div', { className: 'parts', role: 'group', ariaLabel: label }, ...from.map(([id, name]) => { const b = make('button', { id: `${key}-${id}`, onclick: () => { now()[key] = id; redo.forEach((f) => f()); change(); } }, name); redo.push(() => b.setAttribute('aria-pressed', now()[key] === id)); return b; })); return box;
}
function bagMenu(piece, rows, change) { // up to three bags, one shown at a time
  let i = 0; const now = () => piece.params.bags[i], redo = [], refresh = () => redo.forEach((f) => f()); rows.push(refresh);
  const which = make('div', { className: 'parts' }, ...[0, 1, 2].map((k) => { const b = make('button', { id: 'bag-' + k, onclick: () => { i = k; refresh(); } }, 'Bag ' + (k + 1)); redo.push(() => b.setAttribute('aria-pressed', i === k)); return b; }));
  const slide = (key, name, min, max, step, show) => { const out = make('output'), input = make('input', { type: 'range', min, max, step, id: 'bag-' + key }), put = () => { input.value = now()[key]; out.textContent = show(now()[key]); input.setAttribute('aria-valuetext', out.textContent); }; input.oninput = () => { now()[key] = +input.value; put(); change(); }; redo.push(put); return make('label', { className: 'row' }, make('span', { textContent: name }), out, input); };
  const more = make('div', {}, make('h4', { textContent: 'Color' }), swatchRow('color', 'Bag color', piece.bags, now, redo, change), make('div', { className: 'group' }, slide('at', 'Position', -180, 180, 1, place), slide('size', 'Size', 0.6, 1.5, 0.02, (v) => `${Math.round(v * 100)}%`)));
  redo.push(() => (more.hidden = now().style === 'none'));
  return [make('h3', { textContent: 'Bags' }), which, make('div', { className: 'dyeing' }, make('h4', { textContent: 'Style' }), picker('style', 'Bag style', BAGS, now, redo, change), more)];
}
// colour and pattern, one part of the garment at a time
function dyes(piece, rows, change) {
  const p = piece.params; let part = piece.parts[0][0]; const now = () => p[piece.dyeKey(part)], pressed = (b, on) => b.setAttribute('aria-pressed', on);
  const redo = []; const refresh = () => redo.forEach((f) => f()), set = (k, v) => { now()[k] = v; refresh(); change(); }; rows.push(refresh);
  const which = make('div', { className: 'parts' }, ...piece.parts.map(([id, name]) => { const b = make('button', { id: 'part-' + id, onclick: () => { part = id; refresh(); } }, name); redo.push(() => pressed(b, part === id)); return b; }));
  const colors = (key, label) => swatchRow(key, label, DYES, now, redo, () => { refresh(); change(); });
  const patterns = make('div', { className: 'patterns' }, ...PATTERNS.map(([id, name]) => {
    const tile = make('canvas', { width: 48, height: 48 }), pic = make('canvas', { width: 96, height: 96 }), b = make('button', { id: 'pattern-' + id, onclick: () => set('pattern', id) }, pic, name);
    redo.push(() => { pressed(b, now().pattern === id); paint(tile, { ...now(), pattern: id }); const g = pic.getContext('2d'), n = id === 'halves' ? 1 : 2; for (let i = 0; i < n * n; i++) g.drawImage(tile, (i % n) * (96 / n), (i / n | 0) * (96 / n), 96 / n, 96 / n); });
    return b;
  }));
  const second = make('div', {}, make('h4', { textContent: 'Second color' }), colors('second', 'Second color')); redo.push(() => (second.hidden = now().pattern === 'plain'));
  const all = make('button', { className: 'all', id: 'use-all', textContent: 'Use on every part', onclick: () => { for (const [id] of piece.parts) p[piece.dyeKey(id)] = { ...now() }; change(); } });
  return [make('h3', { textContent: piece.patterned === false ? 'Color' : 'Color and pattern' }), which, make('div', { className: 'dyeing' }, make('h4', { textContent: 'Color' }), colors('color', 'Color'), ...(piece.patterned === false ? [] : [make('h4', { textContent: 'Pattern' }), patterns, second]), all)];
}
