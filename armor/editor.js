// The Adjust panel. It is built from a piece's own list of controls, so new pieces get their menu for free.
import { METALS } from './metals.js';
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export function openEditor(panel, piece, { change, close }) {
  const p = piece.params, rows = [], swatches = {};
  const metals = make('div', { className: 'metals' });
  metals.setAttribute('role', 'radiogroup'); metals.setAttribute('aria-label', 'Metal');
  for (const m of METALS) {
    const pic = make('canvas', { className: 'pic', width: 152, height: 152 }), input = make('input', { type: 'radio', name: 'metal', value: m.id, id: 'metal-' + m.id });
    input.onchange = () => { p.metal = m.id; change(); };
    metals.append(make('label', {}, input, pic, m.name)); swatches[m.id] = pic; rows.push(() => (input.checked = p.metal === m.id));
  }
  const body = make('div', { className: 'body' }, make('h3', { textContent: 'Metal' }), metals);
  for (const [title, list] of piece.controls) {
    const group = make('div', { className: 'group' }); body.append(make('h3', { textContent: title }), group);
    for (const c of list) {
      const out = make('output'), input = make('input', { type: 'range', min: c.min, max: c.max, step: c.step, id: 'set-' + c.key });
      const put = () => { input.value = p[c.key]; out.textContent = c.show(p[c.key]); input.setAttribute('aria-valuetext', out.textContent); };
      input.oninput = () => { let v = +input.value; if (c.snap && Math.abs(v) < c.snap) v = 0; p[c.key] = v; out.textContent = c.show(v); input.setAttribute('aria-valuetext', out.textContent); change(); };
      input.onchange = put; rows.push(put);
      group.append(make('label', { className: 'row' }, make('span', { textContent: c.name }), out, input));
    }
  }
  const refresh = () => rows.forEach((f) => f());
  const reset = make('button', { textContent: 'Reset', id: 'reset', onclick: () => { Object.assign(p, piece.start); refresh(); change(); } });
  const done = make('button', { textContent: 'Done', id: 'done', onclick: close });
  panel.replaceChildren(make('header', {}, make('h2', { textContent: piece.name }), reset, done), body);
  panel.hidden = false; refresh();
  return { refresh, swatches };
}
