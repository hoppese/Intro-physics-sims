// prelabs/engine/grid.js: the spreadsheet on the page, over engine/sheet.js. It follows Google Sheets:
//  - Select: click; Shift+click or drag for a block; arrows (Shift extends). Type to replace a cell; Enter, F2 or a
//    double-click to edit it. Enter / Tab finish (down / right), Esc cancels. Delete clears. ⌘/Ctrl+Z undoes.
//  - Formulas: after "=", an operator, "(" or ",", the arrow keys and clicks point at cells (Shift or a drag makes a
//    range); the cells a formula uses are outlined in colour. F4 cycles $ signs. Function names autocomplete (Tab or
//    Enter takes the suggestion) and the argument hint shows which argument you are typing. Missing ")" are added.
//  - Fill: drag the small square at the corner of the selection down or right, or ⌘/Ctrl+D (down), ⌘/Ctrl+R (right).
//  - Copy, cut and paste (⌘/Ctrl+C, X, V) move relative references like Sheets.
// Locked cells (the given data and labels) can't be changed.
import { addr, colName, parseAddr, cycleAbsolute, tokenize, Err, FUNCTIONS } from './sheet.js';

const COLORS = ['#1a73e8', '#d93025', '#7627bb', '#188038', '#e37400', '#c5221f', '#12b5cb'];
const POINT_AFTER = /[=(,+\-*/^&<>:]\s*$/;
const FN_NAMES = Object.keys(FUNCTIONS).sort();
const fmt = (v) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Err) return v.code;
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') { if (!isFinite(v)) return '#NUM!'; const a = Math.abs(v); return a !== 0 && (a < 1e-4 || a >= 1e9) ? v.toExponential(3).replace('e', 'E') : String(+v.toPrecision(7)); }
  return String(v);
};
/** On finishing a formula: function names and cell addresses in capitals, and missing ")" added, as Sheets does. */
export function tidyFormula(text) {
  if (!text.startsWith('=')) return text;
  let out = text, open = 0;
  try {
    const toks = tokenize(text.slice(1));
    for (let i = toks.length - 1; i >= 0; i--) { const k = toks[i]; if (k.t === 'name' || k.t === 'ref') out = '=' + (out.slice(1, k.s + 1) + out.slice(k.s + 1, k.e + 1).toUpperCase() + out.slice(k.e + 1)); }
    for (const k of toks) if (k.t === 'op') open += k.v === '(' ? 1 : k.v === ')' ? -1 : 0;
  } catch { /* leave it to the evaluator to report */ }
  return out + ')'.repeat(Math.max(0, open));
}

const SHOW_HINT = false;   // Seth, 2026-12-02: the box of arguments that appeared after Tab covered the cell being typed in; off
export function mountGrid(host, sheet, { editable = () => true, onChange = () => {} } = {}) {
  host.classList.add('ss');
  host.innerHTML = `<div class="ss-bar"><span class="ss-name">A1</span><span class="ss-fxlabel">fx</span><input class="ss-fx" type="text" spellcheck="false" autocomplete="off" aria-label="Formula bar"><button type="button" class="ss-fill" title="Fill down (⌘/Ctrl+D)">Fill down</button></div>
    <div class="ss-wrap" tabindex="0" aria-label="Spreadsheet"><table class="ss-grid" role="grid"></table><div class="ss-over" aria-hidden="true"></div>
    <input class="ss-edit" type="text" spellcheck="false" autocomplete="off" aria-label="Cell editor" hidden><div class="ss-ac" role="listbox" hidden></div><div class="ss-hint" hidden></div></div>
    <div class="ss-tip" hidden></div>`;
  const $ = (s) => host.querySelector(s);
  const wrap = $('.ss-wrap'), table = $('.ss-grid'), over = $('.ss-over'), ed = $('.ss-edit'), fx = $('.ss-fx'), nameEl = $('.ss-name'), acEl = $('.ss-ac'), hintEl = $('.ss-hint'), tip = $('.ss-tip');

  // the table
  const head = table.insertRow(); head.insertCell().className = 'ss-corner';
  for (let c = 0; c < sheet.cols; c++) { const th = document.createElement('th'); th.textContent = colName(c); head.append(th); }
  for (let r = 0; r < sheet.rows; r++) {
    const tr = table.insertRow(); const th = document.createElement('th'); th.textContent = r + 1; tr.append(th);
    for (let c = 0; c < sheet.cols; c++) { const td = tr.insertCell(); td.dataset.r = r; td.dataset.c = c; }
  }
  const td = (r, c) => table.rows[r + 1]?.cells[c + 1];
  const box = (r0, c0, r1 = r0, c1 = c0) => { const a = td(r0, c0), b = td(r1, c1); return { x: table.offsetLeft + a.offsetLeft, y: table.offsetTop + a.offsetTop, w: b.offsetLeft + b.offsetWidth - a.offsetLeft, h: b.offsetTop + b.offsetHeight - a.offsetTop }; };
  const cellAt = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('td[data-r]'); return el && table.contains(el) ? { r: +el.dataset.r, c: +el.dataset.c } : null; };
  const clampR = (r) => Math.max(0, Math.min(sheet.rows - 1, r)), clampC = (c) => Math.max(0, Math.min(sheet.cols - 1, c));

  let sel = { r: 0, c: 0 }, anc = { r: 0, c: 0 };
  let edit = null;        // {r, c, mode: 'enter' | 'edit', input}
  let pt = null;          // pointing: {s, e, ar, ac, r, c}: the text span [s, e) and the range it names
  let ac = null;          // autocomplete: {items, i, s, e}
  const undo = [], redo = [];
  const block = () => ({ r0: Math.min(sel.r, anc.r), r1: Math.max(sel.r, anc.r), c0: Math.min(sel.c, anc.c), c1: Math.max(sel.c, anc.c) });
  const change = (fn) => { undo.push(sheet.snapshot()); if (undo.length > 100) undo.shift(); redo.length = 0; fn(); onChange(); paint(); };

  // ------------------------------------------------------------- drawing
  function paint() {
    const vals = sheet.values(), b = block();
    for (let r = 0; r < sheet.rows; r++) for (let c = 0; c < sheet.cols; c++) {
      const el = td(r, c), k = sheet.key(r, c), v = vals.get(k), text = sheet.get(r, c);
      el.textContent = fmt(v ?? (text && !text.startsWith('=') ? text : ''));
      el.className = (sheet.locked.has(k) ? 'lock ' : '') + (v instanceof Err ? 'err ' : '') + (typeof v === 'number' ? 'num ' : '') +
        (!text && v != null ? 'spill ' : '') + (r >= b.r0 && r <= b.r1 && c >= b.c0 && c <= b.c1 && (b.r0 !== b.r1 || b.c0 !== b.c1) ? 'insel' : '');
      if (v instanceof Err && v.why) el.title = v.why; else el.removeAttribute('title');
    }
    nameEl.textContent = b.r0 === b.r1 && b.c0 === b.c1 ? addr(sel.r, sel.c) : `${addr(b.r0, b.c0)}:${addr(b.r1, b.c1)}`;
    if (!edit) { fx.value = sheet.get(sel.r, sel.c); fx.readOnly = !editable(sel.r, sel.c); }
    const v = vals.get(sheet.key(sel.r, sel.c));
    tip.textContent = v instanceof Err && v.why ? `${addr(sel.r, sel.c)}: ${v.code}  ${v.why}` : ''; tip.hidden = !tip.textContent;
    overlay();
  }
  function overlay() {
    let o = '';
    const b = block(), s = box(b.r0, b.c0, b.r1, b.c1);
    o += `<div class="ss-selbox" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px"></div>`;
    if (edit) {                                                // the cells the formula uses, in colour
      const text = edit.input.value; let i = 0;
      if (text.startsWith('=')) for (const m of text.matchAll(/\$?([A-Za-z]{1,3})\$?(\d+)(?::\$?([A-Za-z]{1,3})\$?(\d+))?/g)) {
        if (/[A-Za-z(]/.test(text[m.index + m[0].length] || '') || /[A-Za-z]/.test(text[m.index - 1] || '')) continue;
        const a = parseAddr(m[1] + m[2]), z = m[3] ? parseAddr(m[3] + m[4]) : a;
        if (!a || a.r >= sheet.rows || a.c >= sheet.cols || z.r >= sheet.rows || z.c >= sheet.cols) continue;
        const q = box(Math.min(a.r, z.r), Math.min(a.c, z.c), Math.max(a.r, z.r), Math.max(a.c, z.c)), col = COLORS[i++ % COLORS.length];
        const live = pt && m.index === pt.s ? ' live' : '';
        o += `<div class="ss-refbox${live}" style="left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px;border-color:${col};background:${col}1f"></div>`;
      }
    } else {
      o += `<div class="ss-handle" title="Drag to fill" style="left:${s.x + s.w - 4}px;top:${s.y + s.h - 4}px"></div>`;
      if (fillTo) { const f = fillTo.down ? box(b.r0, b.c0, fillTo.r, b.c1) : box(b.r0, b.c0, b.r1, fillTo.c); o += `<div class="ss-fillbox" style="left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px"></div>`; }
    }
    over.innerHTML = o;
    const handle = over.querySelector('.ss-handle'); if (handle) handle.addEventListener('pointerdown', startFill);
  }
  function keepInView(r, c) {
    const q = box(r, c), hw = table.rows[0].offsetHeight, rw = table.rows[1].cells[0].offsetWidth;
    if (q.y - hw < wrap.scrollTop) wrap.scrollTop = q.y - hw; else if (q.y + q.h > wrap.scrollTop + wrap.clientHeight) wrap.scrollTop = q.y + q.h - wrap.clientHeight;
    if (q.x - rw < wrap.scrollLeft) wrap.scrollLeft = q.x - rw; else if (q.x + q.w > wrap.scrollLeft + wrap.clientWidth) wrap.scrollLeft = q.x + q.w - wrap.clientWidth;
  }
  function select(r, c, extend = false) { sel = { r: clampR(r), c: clampC(c) }; if (!extend) anc = { ...sel }; paint(); keepInView(sel.r, sel.c); }
  function flash(msg) { tip.textContent = msg; tip.hidden = false; clearTimeout(flash.t); flash.t = setTimeout(() => { if (!edit) paint(); }, 4000); }

  // ------------------------------------------------------------- editing
  function startEdit(mode, initial) {
    if (!editable(sel.r, sel.c)) { flash('This cell holds the given data or a label, so it can’t be changed.'); return; }
    anc = { ...sel };
    edit = { r: sel.r, c: sel.c, mode, input: ed };
    const q = box(sel.r, sel.c);
    Object.assign(ed.style, { left: q.x + 'px', top: q.y + 'px', minWidth: q.w + 'px', height: q.h + 'px' });
    ed.value = initial ?? sheet.get(sel.r, sel.c); fx.value = ed.value; fx.readOnly = false;
    ed.hidden = false; ed.focus({ preventScroll: true }); ed.setSelectionRange(ed.value.length, ed.value.length);
    sizeEditor(); pt = null; afterInput();
  }
  function sizeEditor() { ed.style.width = Math.max(parseFloat(ed.style.minWidth) || 0, ed.value.length * 8.6 + 16) + 'px'; }
  function finish(dr = 0, dc = 0) {
    if (!edit) return;
    const { r, c, input } = edit, text = tidyFormula(input.value.trim());
    closeEdit();
    if (text !== sheet.get(r, c)) change(() => sheet.set(r, c, text));
    select(r + dr, c + dc); wrap.focus({ preventScroll: true });
  }
  function cancel() { if (!edit) return; closeEdit(); paint(); wrap.focus({ preventScroll: true }); }
  function closeEdit() { edit = null; pt = null; ac = null; ed.hidden = true; acEl.hidden = true; hintEl.hidden = true; }
  const cur = () => edit?.input;
  const caret = () => cur().selectionStart;
  function canPoint() {
    const inp = cur(); if (!inp || !inp.value.startsWith('=') || inp.selectionStart !== inp.selectionEnd) return false;
    if (pt && caret() === pt.e) return true;
    return POINT_AFTER.test(inp.value.slice(0, caret()));
  }
  /** Put the range (ar, ac)–(r, c) into the formula at the pointing span. */
  function writePoint(ar, acol, r, c) {
    const inp = cur(), text = inp.value;
    const s = pt && caret() === pt.e ? pt.s : caret(), e = pt && caret() === pt.e ? pt.e : caret();
    const a = addr(ar, acol), b = addr(r, c), ref = a === b ? a : `${addr(Math.min(ar, r), Math.min(acol, c))}:${addr(Math.max(ar, r), Math.max(acol, c))}`;
    inp.value = text.slice(0, s) + ref + text.slice(e);
    pt = { s, e: s + ref.length, ar, ac: acol, r, c };
    inp.setSelectionRange(pt.e, pt.e); sync(inp); keepInView(r, c);
  }
  function sync(from) { if (from === ed) fx.value = ed.value; else { ed.value = fx.value; } sizeEditor(); overlay(); showHint(); }
  function afterInput() { pt = null; sync(cur()); suggest(); }

  // autocomplete and the argument hint
  function suggest() {
    const inp = cur(); ac = null; acEl.hidden = true;
    if (!inp || !inp.value.startsWith('=')) return;
    const before = inp.value.slice(0, caret()), m = /([A-Za-z][A-Za-z0-9.]*)$/.exec(before);
    if (!m || !POINT_AFTER.test(before.slice(0, m.index)) || /\d/.test(m[1]) && /^[A-Za-z]{1,3}\d+$/.test(m[1])) return;
    const items = FN_NAMES.filter((n) => n.startsWith(m[1].toUpperCase())).slice(0, 8);
    if (!items.length) return;
    ac = { items, i: 0, s: m.index, e: caret() };
    acEl.innerHTML = items.map((n, i) => `<div class="ss-acitem${i ? '' : ' on'}" role="option" data-i="${i}"><b>${n}</b><span>${FUNCTIONS[n][1]}</span></div>`).join('');
    const q = box(edit.r, edit.c); Object.assign(acEl.style, { left: q.x + 'px', top: q.y + q.h + 2 + 'px' }); acEl.hidden = false;
  }
  function moveAc(d) { ac.i = (ac.i + d + ac.items.length) % ac.items.length; acEl.querySelectorAll('.ss-acitem').forEach((el, i) => el.classList.toggle('on', i === ac.i)); }
  function takeAc(i = ac.i) {
    const inp = cur(), name = ac.items[i];
    inp.value = inp.value.slice(0, ac.s) + name + '(' + inp.value.slice(ac.e);
    const at = ac.s + name.length + 1; inp.setSelectionRange(at, at); ac = null; acEl.hidden = true; pt = null; sync(inp);
  }
  acEl.addEventListener('pointerdown', (e) => { const it = e.target.closest('.ss-acitem'); if (it && ac) { e.preventDefault(); takeAc(+it.dataset.i); } });
  function showHint() {
    const inp = cur(); hintEl.hidden = true; if (!SHOW_HINT || !inp || !inp.value.startsWith('=')) return;
    const before = inp.value.slice(0, caret()); let depth = 0, comma = 0;
    for (let i = before.length - 1; i >= 0; i--) {
      const ch = before[i];
      if (ch === ')') depth++;
      else if (ch === '(') {
        if (depth) { depth--; continue; }
        const name = /([A-Za-z][A-Za-z0-9.]*)$/.exec(before.slice(0, i))?.[1]?.toUpperCase();
        const f = FUNCTIONS[name]; if (!f) return;
        const [syn, what] = f, args = syn.slice(syn.indexOf('(') + 1, -1).split(', ');
        const shown = args.map((a, j) => j === Math.min(comma, args.length - 1) || (a.includes('…') && comma >= j) ? `<b>${a}</b>` : a).join(', ');
        hintEl.innerHTML = `<code>${name}(${shown})</code><span>${what}</span>`;
        const q = box(edit.r, edit.c); Object.assign(hintEl.style, { left: q.x + 'px', top: Math.max(0, q.y - 52) + 'px' }); hintEl.hidden = !!ac;
        return;
      } else if (ch === ',' && !depth) comma++;
    }
  }

  function editKey(e) {
    const inp = e.target;
    if (ac && !acEl.hidden) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); moveAc(e.key === 'ArrowDown' ? 1 : -1); return; }
      if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); takeAc(); return; }
      if (e.key === 'Escape') { e.preventDefault(); ac = null; acEl.hidden = true; showHint(); return; }
    }
    const arrow = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (arrow) {
      if (canPoint()) {                                       // point at cells with the keyboard
        e.preventDefault();
        if (pt && caret() === pt.e) { if (e.shiftKey) writePoint(pt.ar, pt.ac, clampR(pt.r + arrow[0]), clampC(pt.c + arrow[1])); else { const r = clampR(pt.r + arrow[0]), c = clampC(pt.c + arrow[1]); writePoint(r, c, r, c); } }
        else { const r = clampR(edit.r + arrow[0]), c = clampC(edit.c + arrow[1]); writePoint(r, c, r, c); }
        return;
      }
      if (edit.mode === 'enter') { e.preventDefault(); finish(...arrow); return; }
      pt = null; return;                                       // edit mode: the caret moves
    }
    if (e.key === 'Enter') { e.preventDefault(); finish(e.shiftKey ? -1 : 1, 0); }
    else if (e.key === 'Tab') { e.preventDefault(); finish(0, e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    else if (e.key === 'F4') { e.preventDefault(); const t = cycleAbsolute(inp.value, pt && caret() === pt.e ? pt.e : caret()); inp.value = t.text; inp.setSelectionRange(t.caret, t.caret); if (pt) pt.e = t.caret; sync(inp); }
    else if (e.key === 'F2') { e.preventDefault(); edit.mode = edit.mode === 'enter' ? 'edit' : 'enter'; }
  }
  for (const inp of [ed, fx]) {
    inp.addEventListener('keydown', (e) => { if (edit) editKey(e); });
    inp.addEventListener('input', () => { if (edit) { edit.input = inp; afterInput(); } });
    inp.addEventListener('click', () => { if (edit) { pt = null; showHint(); } });
  }
  fx.addEventListener('focus', () => { if (!edit) { if (!editable(sel.r, sel.c)) return; startEdit('edit'); edit.input = fx; fx.focus({ preventScroll: true }); } else edit.input = fx; });

  // ------------------------------------------------------------- the mouse
  let drag = null, lastDown = { t: 0, r: -1, c: -1 }, fillTo = null;
  wrap.addEventListener('pointerdown', (e) => {
    if (e.target === ed || e.target.closest('.ss-ac') || e.target.closest('.ss-handle')) return;
    const at = cellAt(e); if (!at) return;
    if (edit && edit.input.value.startsWith('=') && (canPoint() || (pt && e.shiftKey)) && !(at.r === edit.r && at.c === edit.c)) {
      e.preventDefault();                                     // a click while writing a formula puts the cell in it
      if (e.shiftKey && pt) writePoint(pt.ar, pt.ac, at.r, at.c); else writePoint(at.r, at.c, at.r, at.c);
      drag = { point: true }; wrap.setPointerCapture(e.pointerId); cur().focus({ preventScroll: true }); return;
    }
    if (edit) finish(0, 0);
    e.preventDefault(); wrap.focus({ preventScroll: true });
    const dbl = Date.now() - lastDown.t < 400 && lastDown.r === at.r && lastDown.c === at.c;
    lastDown = { t: Date.now(), ...at };
    if (e.shiftKey) select(at.r, at.c, true); else select(at.r, at.c);
    if (dbl) { startEdit('edit'); return; }
    drag = { point: false }; wrap.setPointerCapture(e.pointerId);
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!drag) return; const at = cellAt(e); if (!at) return;
    if (drag.point && pt) { if (at.r !== pt.r || at.c !== pt.c) writePoint(pt.ar, pt.ac, at.r, at.c); }
    else if (!drag.point && (at.r !== sel.r || at.c !== sel.c)) select(at.r, at.c, true);
  });
  const endDrag = () => { drag = null; };
  wrap.addEventListener('pointerup', endDrag); wrap.addEventListener('pointercancel', endDrag);

  // the fill handle
  function startFill(e) {
    e.preventDefault(); e.stopPropagation(); const b = block();
    const move = (ev) => { const at = cellAt(ev); if (!at) return; fillTo = at.r - b.r1 >= at.c - b.c1 ? (at.r > b.r1 ? { down: true, r: at.r } : null) : (at.c > b.c1 ? { down: false, c: at.c } : null); overlay(); };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      const f = fillTo; fillTo = null; if (!f) { overlay(); return; }
      if (f.down) fill(b.r0, f.r, b.c0, b.c1, true); else fill(b.r0, b.r1, b.c0, f.c, false);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
  function fill(r0, r1, c0, c1, down) {
    if (down ? r1 <= r0 : c1 <= c0) { flash('Select the cell with the formula and the cells to fill (drag, or Shift+click), or drag the small square at the corner.'); return; }
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if ((down ? r > r0 : c > c0) && !editable(r, c)) { flash('Some of those cells hold the given data, so they can’t be filled.'); return; }
    change(() => down ? sheet.fillDown(r0, r1, c0, c1) : sheet.fillRight(r0, r1, c0, c1));
    sel = { r: r1, c: c1 }; anc = { r: r0, c: c0 }; paint();
  }
  $('.ss-fill').addEventListener('click', () => { if (edit) finish(0, 0); const b = block(); fill(b.r0, b.r1, b.c0, b.c1, true); });

  // ------------------------------------------------------------- the keyboard, when not editing
  wrap.addEventListener('keydown', (e) => {
    if (edit || e.target !== wrap) return;
    const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); const m = e.shiftKey ? redo.pop() : undo.pop(); if (m) { (e.shiftKey ? undo : redo).push(sheet.snapshot()); sheet.restore(m); onChange(); paint(); } return; }
    if (mod && k === 'y') { e.preventDefault(); const m = redo.pop(); if (m) { undo.push(sheet.snapshot()); sheet.restore(m); onChange(); paint(); } return; }
    if (mod && k === 'd') { e.preventDefault(); const b = block(); fill(b.r0, b.r1, b.c0, b.c1, true); return; }
    if (mod && k === 'r') { e.preventDefault(); const b = block(); fill(b.r0, b.r1, b.c0, b.c1, false); return; }
    if (mod) return;
    const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (mv) { e.preventDefault(); if (e.shiftKey) { sel = { r: clampR(sel.r + mv[0]), c: clampC(sel.c + mv[1]) }; paint(); keepInView(sel.r, sel.c); } else select(sel.r + mv[0], sel.c + mv[1]); return; }
    if (e.key === 'Tab') { e.preventDefault(); select(sel.r, sel.c + (e.shiftKey ? -1 : 1)); return; }
    if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); startEdit('edit'); return; }
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); clear(); return; }
    if (e.key.length === 1 && !e.altKey) { e.preventDefault(); startEdit('enter', e.key); }
  });
  function clear() { const b = block(); change(() => { for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) if (editable(r, c)) sheet.set(r, c, ''); }); }

  // copy, cut and paste
  let clip = null;                                            // {texts, r, c, tsv}
  const gridFocused = () => !edit && (document.activeElement === wrap);
  document.addEventListener('copy', (e) => { if (!gridFocused()) return; copyOut(e); });
  document.addEventListener('cut', (e) => { if (!gridFocused()) return; copyOut(e); clear(); });
  function copyOut(e) {
    const b = block(), texts = []; for (let r = b.r0; r <= b.r1; r++) { const row = []; for (let c = b.c0; c <= b.c1; c++) row.push(sheet.get(r, c)); texts.push(row); }
    const vals = sheet.values(), tsv = Array.from({ length: b.r1 - b.r0 + 1 }, (_, i) => Array.from({ length: b.c1 - b.c0 + 1 }, (_, j) => fmt(vals.get(sheet.key(b.r0 + i, b.c0 + j)) ?? '')).join('\t')).join('\n');
    clip = { texts, r: b.r0, c: b.c0, tsv };
    e.clipboardData.setData('text/plain', tsv); e.preventDefault();
  }
  document.addEventListener('paste', (e) => {
    if (!gridFocused()) return; e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    if (clip && text === clip.tsv) change(() => sheet.paste(clip.texts, clip.r, clip.c, sel.r, sel.c, editable));
    else if (text) change(() => sheet.paste(text.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t')), null, null, sel.r, sel.c, editable));
  });

  paint();
  return { paint, select: (a) => { const p = parseAddr(a); if (p) select(p.r, p.c); }, get sheet() { return sheet; } };
}
