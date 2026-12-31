// Save and load: named looks, kept in this browser. A look is what he is wearing plus every piece's settings.
const KEY = 'armor-craft.looks';
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : []; } catch { return []; } };
const write = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l)); return true; } catch { return false; } };

export function looksDialog(dialog, { capture, apply, standard }) {
  const name = make('input', { id: 'look-name', maxLength: 40, autocomplete: 'off', required: true }), save = make('button', { type: 'submit', id: 'look-save' });
  const list = make('div', { id: 'look-list' }), say = make('p', { className: 'say' }); say.setAttribute('role', 'status');
  const same = (l) => l.find((x) => x.name.toLowerCase() === name.value.trim().toLowerCase());
  const label = () => (save.textContent = same(read()) ? 'Replace' : 'Save');
  const suggest = () => { const l = read(); let n = l.length + 1; while (l.some((x) => x.name === `Look ${n}`)) n++; name.value = `Look ${n}`; label(); };
  name.oninput = label;
  const form = make('form', { onsubmit: (e) => {
    e.preventDefault(); const title = name.value.trim(); if (!title) return;
    const l = read(), old = same(l), look = { ...capture(), id: old?.id ?? Date.now().toString(36), name: title, when: Date.now() };
    if (!write([look, ...l.filter((x) => x !== old)])) { say.textContent = 'Couldn’t save. This browser is blocking storage, or it is full.'; return; }
    draw(); suggest(); say.textContent = `Saved “${title}”.`;
  } }, make('label', { htmlFor: 'look-name', textContent: 'Name' }), name, save);
  function draw() {
    const l = read();
    list.replaceChildren(...l.map((look) => make('article', {},
      make('img', { src: look.photo, alt: '' }),
      make('div', {}, make('b', { textContent: look.name }), make('small', { textContent: new Date(look.when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) })),
      make('button', { className: 'load', textContent: 'Load', ariaLabel: `Load ${look.name}`, onclick: () => { apply(look); dialog.close(); } }),
      make('button', { className: 'plain', textContent: 'Delete', ariaLabel: `Delete ${look.name}`, onclick: () => {
        if (!write(read().filter((x) => x.id !== look.id))) return; draw(); label();
        const undo = make('button', { className: 'plain', textContent: 'Undo', onclick: () => { write([...read(), look].sort((a, b) => b.when - a.when)); draw(); label(); say.textContent = `“${look.name}” is back.`; name.focus(); } });
        say.replaceChildren(`Deleted “${look.name}”. `, undo); undo.focus();
      } }))));
    if (!l.length) list.append(make('p', { textContent: 'Nothing saved yet. Name this look and press Save.' }));
    list.append(make('article', { className: 'built' }, make('div', {}, make('b', { textContent: 'Full set' }), make('small', { textContent: 'Every layer on, all settings back to standard' })), make('button', { className: 'load', id: 'load-standard', textContent: 'Load', ariaLabel: 'Load the full set with standard settings', onclick: () => { apply(standard()); dialog.close(); } })));
  }
  dialog.append(make('header', {}, make('h2', { textContent: 'Saved looks', id: 'looks-title' }), make('button', { textContent: 'Close', id: 'looks-close', onclick: () => dialog.close() })), form, say, list);
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
  return (toLoad) => { draw(); suggest(); say.textContent = ''; dialog.showModal(); (toLoad && list.querySelector('.load') || name).focus(); if (!toLoad) name.select(); };
}
