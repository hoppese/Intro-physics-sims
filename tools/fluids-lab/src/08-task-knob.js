// =====================================================================
// TaskKnob -- the one thing a task lets the student change, in a bar right above the picture.
// A graded task names it in the address (docs/BENCH-TASKS.md):
//   &knob=<what>|<label>|<unit>|<step>      several knobs are joined with ;
// and the bench opens with "Change only this:  Push F  [−] [ 48 ] [+] N" under its title. Without task=1 and knob=
// nothing here is used. The bar only drives the bench: every change goes through the bench's own setter, so the
// task's locks, its ranges and what the page grades are exactly as before, and the panel's own box still works.
//   <what>   the bench's own name for the setting ("3.F": see each bench's README); in a bench that sets no
//            TaskKnob.source, words from the accessible name of a box in its panel ("start height")
//   <label>  plain text; _x writes x as a subscript (μ_s)      <step>  what − and + change it by (else the box's own)
// The number is never rewritten while it is typed (docs/CONVENTIONS.md, "Typed number fields"): a number in range is
// followed at once. Anything else (past the range, not a number, an emptied box) STAYS in the box as it was typed, never replaced by the limit or the
// old number: 08-number-box.js says what is wrong with it, and the page takes no try until it is changed. Holding − or + keeps it going.
// Master copy: tools/task-knob.js. The benches carry it as src/08-task-knob.js; keep every copy identical to this one.
// =====================================================================
class TaskKnob {
  static DELAY = 400; static EVERY = 125; static FAST = 60; static FAST_AFTER = 1500;   // ms: as every other stepper, faster on a long hold
  static SYNC = 120;
  // { get(what) -> { v, min, max, step } | null, put(what, number), end?(what), keep?(what) }; null: the boxes in the panel
  static source = null;

  static read(search) { let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return []; }
    if (!/^(1|true|yes)$/i.test(q.get('task') || '')) return [];
    return (q.get('knob') || '').split(';').map((s) => s.split('|').map((x) => x.trim())).filter((a) => a[0]).slice(0, 3)
      .map(([what, label, unit, step]) => ({ what, label: label || what, unit: unit || '', step: Number(step) > 0 ? Number(step) : 0 })); }

  // the number as the box shows it: no more decimals than it needs, never 1e-17 crumbs
  static show(v) { return v == null || !isFinite(v) ? '' : String(Number(Number(v).toFixed(Math.abs(v) >= 100 ? 2 : 3))); }
  static num(t) { const s = String(t).trim().replace(/\u2212/g, '-').replace(',', '.'); return s === '' ? NaN : Number(s); }
  // one press: to the next whole multiple of the step (48.37 goes to 49, then 50), held inside the range
  static next(v, dir, step, min, max) { const k = v / step, r = Math.round(k), on = Math.abs(k - r) < 1e-6, n = on ? r + dir : dir > 0 ? Math.ceil(k) : Math.floor(k);
    let x = Number((n * step).toPrecision(12)); if (isFinite(min)) x = Math.max(min, x); if (isFinite(max)) x = Math.min(max, x); return x; }

  // the panel's own boxes, for a bench with no source of its own: found by accessible name, driven as a hand would
  static boxes(doc, win) {
    const find = (what) => { const w = what.toLowerCase(); return Array.from(doc.querySelectorAll('[data-bench-card] input')).find((i) => !i.closest('[data-task-knob]') && /^(number|text)$/.test(i.type) && !i.disabled && !i.readOnly && (i.getAttribute('aria-label') || '').toLowerCase().includes(w)) || null; };
    const lim = (i, k) => (i.getAttribute(k) === null || i.getAttribute(k) === '' ? NaN : Number(i.getAttribute(k)));
    const fire = (i, type, C) => i.dispatchEvent(new (win[C] || win.Event)(type, { bubbles: true }));
    return { get: (what) => { const i = find(what); if (!i) return null; return { v: TaskKnob.num(i.value), min: lim(i, 'min'), max: lim(i, 'max'), step: lim(i, 'step') }; },
      put: (what, n) => { const i = find(what); if (!i) return; const set = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set; set.call(i, String(n)); fire(i, 'input', 'Event'); },
      end: (what) => { const i = find(what); if (i) fire(i, 'focusout', 'FocusEvent'); } }; }

  constructor(host, specs, src, win) { this.host = host; this.src = src; this.win = win; this.doc = host.ownerDocument; this.rows = []; this.build(specs); this.sync(); }
  static CSS = '.kb{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;background:#fff6dc;border-bottom:1px solid #ecd9a4;padding:7px 16px;color:#3a2c05;font-size:14px;line-height:1.3}'
    + '.kb-h{font-weight:700}.kb-r{display:inline-flex;align-items:center;gap:7px;white-space:nowrap}.kb-l{font-weight:700;margin-right:2px}.kb-l sub{font-size:.72em;line-height:0}'
    + ".kb input{width:84px;height:34px;box-sizing:border-box;border:2px solid #a8760f;border-radius:8px;background:#fff;color:#23262b;text-align:center;font:700 16px 'JetBrains Mono',monospace;appearance:textfield;-moz-appearance:textfield}"
    + '.kb input::-webkit-inner-spin-button,.kb input::-webkit-outer-spin-button{appearance:none;margin:0}'
    + '.kb button{width:38px;height:34px;padding:0;border:1px solid #c9a552;border-radius:8px;background:#fff;color:#5b430a;font-size:20px;font-weight:700;line-height:1;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none}'
    + '.kb .kb-go{width:auto;padding:0 16px;background:#1f7a44;border-color:#1f7a44;color:#fff;font-size:15px}.kb .kb-go[hidden]{display:none}.kb .kb-go:active{background:#17603a}.kb button:active{background:#f3e2ae}.kb button:focus-visible,.kb input:focus-visible{outline:3px solid #2a6bab;outline-offset:1px}.kb[hidden]{display:none}'
    + '@media (max-width:400px){.kb .kb-l{flex-basis:100%}}@media (max-width:640px){.kb{padding:8px 12px}.kb-r{flex-wrap:wrap}.kb-long .kb-l{flex-basis:100%}.kb input{height:44px;width:92px;font-size:18px}.kb button{width:48px;height:44px;font-size:24px}.kb .kb-go{font-size:17px}}';
  build(specs) { const d = this.doc, el = (t, c, x) => { const e = d.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    if (!d.getElementById('kb-css')) { const s = el('style', '', TaskKnob.CSS); s.id = 'kb-css'; d.head.appendChild(s); }
    const bar = this.bar = el('div', 'kb'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'What this task lets you change');
    bar.appendChild(el('span', 'kb-h', specs.length > 1 ? 'Change only these:' : 'Change only this:'));
    for (const s of specs) { const r = { ...s, typing: false }, plain = s.label.replace(/_/g, ' '), row = el('span', 'kb-r' + (s.label.length > 16 ? ' kb-long' : '')), lab = el('span', 'kb-l'), inp = el('input');
      s.label.split(/_(\w+)/).forEach((t, i) => { if (t) lab.appendChild(i % 2 ? el('sub', '', t) : d.createTextNode(t)); });
      inp.type = 'number'; inp.step = 'any'; { const g0 = this.src.get(s.what); if (g0) { if (isFinite(g0.min)) inp.min = g0.min; if (isFinite(g0.max)) inp.max = g0.max; } } inp.setAttribute('aria-label', plain + (s.unit ? ', ' + s.unit : ''));
      const btn = (dir) => { const b = el('button', '', dir > 0 ? '+' : '\u2212'); b.type = 'button'; b.setAttribute('aria-label', (dir > 0 ? 'More: ' : 'Less: ') + plain); this.hold(b, () => this.step(r, dir)); return b; };
      inp.addEventListener('focus', () => { r.typing = true; r.dirty = false; try { inp.select(); } catch (e) {} });
      inp.addEventListener('input', () => { r.dirty = true; const n = TaskKnob.num(inp.value), g = this.src.get(r.what); if (!g || !isFinite(n) || (isFinite(g.min) && n < g.min) || (isFinite(g.max) && n > g.max)) return; this.src.put(r.what, n); });
      const done = () => { if (!r.typing) return; r.typing = false; const n = TaskKnob.num(inp.value), g = this.src.get(r.what);
        if (r.dirty && g) { if (TaskKnob.fits(n, g)) { r.held = false; this.src.put(r.what, n); if (this.src.end) this.src.end(r.what); } else { r.held = true; r.was = g.v; } } r.dirty = false; this.sync(); };
      inp.addEventListener('blur', done); inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
      r.row = row; r.inp = inp; row.append(lab, btn(-1), inp, btn(1)); if (s.unit) row.append(el('span', '', s.unit)); bar.appendChild(row); this.rows.push(r); }
    // (a bench whose task is a toss or a launch marks that button data-knob-go: the bar gets one that presses it, so on a phone it is not a screen away)
    const go = this.go = el('button', 'kb-go'); go.type = 'button'; go.hidden = true; go.addEventListener('click', () => { const a = d.activeElement; if (a && a !== go && a.blur && bar.contains(a)) a.blur(); const t = this.target(); if (t) t.click(); }); bar.appendChild(go);
    this.host.textContent = ''; this.host.appendChild(bar); }
  target() { return this.doc.querySelector('[data-knob-go]'); }
  static fits(n, g) { return isFinite(n) && !(isFinite(g.min) && n < g.min) && !(isFinite(g.max) && n > g.max); }
  step(r, dir) { const g = this.src.get(r.what); if (!g) return false; if (r.held) { r.held = false; if (this.win.__numberBox) this.win.__numberBox.tell(''); }   // (− and + go on from the bench's own number)
    const from = isFinite(g.v) ? g.v : isFinite(g.min) && g.min > 0 ? g.min : 0;   // (an empty box counts from zero)
    const x = TaskKnob.next(from, dir, r.step || g.step || 1, g.min, g.max); if (Math.abs(x - g.v) < 1e-12) return false;
    this.src.put(r.what, x); if (this.src.end) this.src.end(r.what); this.sync(); return true; }
  // a press steps at once; held, it keeps stepping until it is let go or the range ends. (A key press is one step, and the key's own repeat goes on.)
  hold(b, fn) { const w = this.win; let t = null, t0 = 0, eat = false; const stop = () => { if (t != null) w.clearTimeout(t); t = null; };
    const tick = () => { t = null; if (fn() === false) return; t = w.setTimeout(tick, Date.now() - t0 > TaskKnob.FAST_AFTER ? TaskKnob.FAST : TaskKnob.EVERY); };
    b.addEventListener('pointerdown', (e) => { if (e.button) return; const a = this.doc.activeElement; if (a && a.blur && a !== b && this.bar.contains(a)) a.blur(); stop(); eat = true; t0 = Date.now(); if (fn() !== false) t = w.setTimeout(tick, TaskKnob.DELAY); });
    for (const x of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) b.addEventListener(x, stop); w.addEventListener('blur', stop); b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', () => { if (eat) { eat = false; return; } fn(); }); }
  // follow the bench: a drag, the panel's box, Reset and saved work all show here (and the part stays picked)
  sync() { let any = false; for (const r of this.rows) { if (this.src.keep) this.src.keep(r.what); const g = this.src.get(r.what); r.row.style.display = g ? '' : 'none'; if (!g) continue; any = true;
      if (r.held && Math.abs(g.v - r.was) > 1e-9) { r.held = false; if (this.win.__numberBox) this.win.__numberBox.tell(''); }   // (Reset, a drag, saved work: the bench has a new number)
      if (!r.typing && !r.held) { const t = TaskKnob.show(g.v); if (r.inp.value !== t) r.inp.value = t; } }
    const t = this.target(), txt = t ? t.textContent.trim() : ''; if (this.go.textContent !== txt) this.go.textContent = txt; this.go.hidden = !txt;
    if (this.bar.hidden === any) this.bar.hidden = !any; }

  static install(doc, win) { const specs = TaskKnob.read(win.location.search); if (!specs.length) return; let knob = null;
    win.setInterval(() => { const host = doc.querySelector('[data-task-knob]'); if (!host) return;
      if (!knob || knob.host !== host || !host.firstChild) knob = win.__taskKnob = new TaskKnob(host, specs, TaskKnob.source || TaskKnob.boxes(doc, win), win); else knob.sync(); }, TaskKnob.SYNC); }
}
if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.querySelector && window.setInterval && window.location) TaskKnob.install(document, window);
