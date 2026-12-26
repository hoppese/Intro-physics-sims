// drills/engine/steps.js: the "do the steps" answer (plain HTML, no picture): an equation is rearranged one move at a
// time. Used by rearrange/ (Rearranging equations).
//   spec: { start: HTML of the equation, target: HTML of the symbol, targetSay: its name in words,
//           play(moves) -> { lines: [{ html, say, spare, bad }], tiles: [{ id, html, say, x }], status: going|solved|miss, note } }
// The student picks what to do to both sides (Add, Subtract, Multiply by, Divide by, or at once: Square root, Swap sides)
// and what to do it with (a tile); either order works. After each move the equation is shown again (every line kept). When
// play says solved or miss, the answer is checked at once (opts.onSubmit). value(): { moves: [{ op, x }] }.
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const OPS = [
  { op: 'add', label: 'Add', say: 'Add to both sides' },
  { op: 'sub', label: 'Subtract', say: 'Subtract from both sides' },
  { op: 'mul', label: 'Multiply by', say: 'Multiply both sides by' },
  { op: 'div', label: 'Divide by', say: 'Divide both sides by' },
  { op: 'sqrt', label: 'Square root', say: 'Take the square root of both sides', now: true },
  { op: 'swap', label: 'Swap sides', say: 'Swap the two sides', now: true },
];

export function mountSteps(host, spec, opts = {}) {
  const moves = [];
  let locked = false, op = null, tile = null, state = spec.play(moves);
  const say = (t) => { if (opts.live) opts.live.textContent = t; };
  const box = el('div', 'steps');
  const lines = el('ol', 'eqlines');
  const note = el('p', 'stepnote');
  const opsRow = el('div', 'stepops');
  const tilesLbl = el('p', 'hint small tileslbl', 'Do it with:');
  const tilesRow = el('div', 'steptiles');
  box.append(lines, note, el('p', 'hint small', 'To both sides:'), opsRow, tilesLbl, tilesRow);
  host.append(box);

  const opBtns = OPS.map((o) => {
    const b = el('button', 'btn stepop' + (o.now ? ' now' : ''), o.label); b.type = 'button';
    if (!o.now) b.setAttribute('aria-label', `${o.label}, on both sides`);   // (starts with the words on the button)
    if (!o.now) b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', (ev) => {
      if (locked) return;
      if (ev?.detail) b.blur();   // (a press of the mouse or a finger; the keyboard, detail 0, keeps its place) no focus ring left on the button last used: it could read as a hint for the next move
      if (o.now) { op = null; tile = null; move({ op: o.op }); return; }
      op = op === o.op ? null : o.op;
      if (op && tile) { const t = tile; tile = null; const o2 = op; op = null; move({ op: o2, x: t.x }); return; }
      paint(); say(op ? `${o.say}: now pick a tile.` : '');
    });
    opsRow.append(b);
    return [o, b];
  });

  function move(mv) {
    const before = state.lines.length;
    moves.push(mv);
    state = spec.play(moves);
    paint();
    const last = state.lines[state.lines.length - 1], said = state.lines.length > before;   // (a move that was not written down: only the note)
    say((said ? `${last.say.replace(/<[^>]+>/g, '')}.` : '') + (state.note ? ' ' + state.note.replace(/<[^>]+>/g, '') : ''));
    if (state.status !== 'going') opts.onSubmit?.();
  }

  function paint() {
    lines.replaceChildren(...state.lines.map((l, k) => {
      const li = el('li', 'eqline' + (l.bad ? ' bad' : '') + (l.spare ? ' spare' : '') + (k === state.lines.length - 1 ? ' cur' : ''));
      if (k > 0) li.append(el('span', 'mv', l.say + (l.bad ? '' : ':')));
      if (l.html) li.append(el('span', 'eqs', l.html));
      return li;
    }));
    note.innerHTML = state.note || '';
    for (const [o, b] of opBtns) { if (!o.now) { b.setAttribute('aria-pressed', String(op === o.op)); b.classList.toggle('on', op === o.op); } b.disabled = locked; }
    const had = [...tilesRow.children].indexOf(document.activeElement), hadId = tilesRow.children[had]?.dataset?.tile;   // (a tile used with the keyboard keeps it)
    tilesRow.replaceChildren(...state.tiles.map((t) => {
      const b = el('button', 'chip steptile' + (tile && tile.id === t.id ? ' picked' : ''), t.html); b.type = 'button';
      b.dataset.tile = t.id; b.setAttribute('aria-label', t.say); b.setAttribute('aria-pressed', String(!!(tile && tile.id === t.id)));
      b.disabled = locked;
      b.addEventListener('click', () => {
        if (locked) return;
        if (op) { const o2 = op; op = null; tile = null; move({ op: o2, x: t.x }); return; }
        tile = tile && tile.id === t.id ? null : t; paint();
        say(tile ? `${t.say} picked: now pick what to do with it.` : '');
      });
      return b;
    }));
    if (had >= 0 && !locked) ([...tilesRow.children].find((b) => b.dataset.tile === hadId) || tilesRow.children[had] || opBtns[0][1]).focus({ preventScroll: true });
    tilesLbl.hidden = !state.tiles.length;
    box.classList.toggle('picking', !!op);
  }
  paint();

  return {
    value: () => ({ moves: moves.slice() }),
    lock() { locked = true; op = null; tile = null; paint(); box.classList.add('locked'); },
    focus() { lines.tabIndex = -1; lines.focus({ preventScroll: true }); },   // not the first button: a ring on "Add" would look like a hint
  };
}
