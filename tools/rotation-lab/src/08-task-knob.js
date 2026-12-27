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
// followed at once, anything else waits for Enter or for leaving the box. Holding − or + keeps it going.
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
  static CSS = '.tk{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;background:#fff6dc;border-bottom:1px solid #ecd9a4;padding:7px 16px;color:#3a2c05;font-size:14px;line-height:1.3}'
    + '.tk-h{font-weight:700}.tk-n:empty{display:none}.tk-r{display:inline-flex;align-items:center;gap:7px;white-space:nowrap}.tk-l{font-weight:700;margin-right:2px}.tk-l sub{font-size:.72em;line-height:0}'
    + ".tk input{width:84px;height:34px;box-sizing:border-box;border:2px solid #a8760f;border-radius:8px;background:#fff;color:#23262b;text-align:center;font:700 16px 'JetBrains Mono',monospace;appearance:textfield;-moz-appearance:textfield}"
    + '.tk input::-webkit-inner-spin-button,.tk input::-webkit-outer-spin-button{appearance:none;margin:0}'
    + '.tk button{width:38px;height:34px;padding:0;border:1px solid #c9a552;border-radius:8px;background:#fff;color:#5b430a;font-size:20px;font-weight:700;line-height:1;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none}'
    + '.tk button:active{background:#f3e2ae}.tk button:focus-visible,.tk input:focus-visible{outline:3px solid #2a6bab;outline-offset:1px}.tk[hidden]{display:none}'
    + '@media (max-width:640px){.tk{padding:8px 12px}.tk input{height:44px;width:92px;font-size:18px}.tk button{width:48px;height:44px;font-size:24px}}';
  build(specs) { const d = this.doc, el = (t, c, x) => { const e = d.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    if (!d.getElementById('tk-css')) { const s = el('style', '', TaskKnob.CSS); s.id = 'tk-css'; d.head.appendChild(s); }
    const bar = this.bar = el('div', 'tk'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'What this task lets you change');
    bar.appendChild(el('span', 'tk-h', specs.length > 1 ? 'Change only these:' : 'Change only this:'));
    for (const s of specs) { const r = { ...s, typing: false }, plain = s.label.replace(/_/g, ' '), row = el('span', 'tk-r'), lab = el('span', 'tk-l'), inp = el('input');
      s.label.split(/_(\w+)/).forEach((t, i) => { if (t) lab.appendChild(i % 2 ? el('sub', '', t) : d.createTextNode(t)); });
      inp.type = 'number'; inp.step = 'any'; inp.setAttribute('aria-label', plain + (s.unit ? ', ' + s.unit : ''));
      const btn = (dir) => { const b = el('button', '', dir > 0 ? '+' : '\u2212'); b.type = 'button'; b.setAttribute('aria-label', (dir > 0 ? 'More: ' : 'Less: ') + plain); this.hold(b, () => this.step(r, dir)); return b; };
      inp.addEventListener('focus', () => { r.typing = true; r.dirty = false; try { inp.select(); } catch (e) {} });
      inp.addEventListener('input', () => { r.dirty = true; const n = TaskKnob.num(inp.value), g = this.src.get(r.what); if (!g || !isFinite(n) || (isFinite(g.min) && n < g.min) || (isFinite(g.max) && n > g.max)) return; this.src.put(r.what, n); });
      const done = () => { if (!r.typing) return; r.typing = false; const n = TaskKnob.num(inp.value), g = this.src.get(r.what);
        // (a number outside the range is not changed in silence)
        const out = g && (n < g.min || n > g.max); this.say(r.dirty && out ? 'It goes from ' + TaskKnob.show(g.min) + ' to ' + TaskKnob.show(g.max) + (r.unit ? ' ' + r.unit : '') + ' here.' : '');
        if (r.dirty && g && isFinite(n)) { this.src.put(r.what, Math.min(isFinite(g.max) ? g.max : n, Math.max(isFinite(g.min) ? g.min : n, n))); if (this.src.end) this.src.end(r.what); } r.dirty = false; this.sync(); };
      inp.addEventListener('blur', done); inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
      r.row = row; r.inp = inp; row.append(lab, btn(-1), inp, btn(1)); if (s.unit) row.append(el('span', '', s.unit)); bar.appendChild(row); this.rows.push(r); }
    this.note = el('span', 'tk-n'); this.note.setAttribute('role', 'status'); bar.appendChild(this.note);
    this.host.textContent = ''; this.host.appendChild(bar); }
  say(text) { if (this.note.textContent !== text) this.note.textContent = text; }
  step(r, dir) { this.say(''); const g = this.src.get(r.what); if (!g || !isFinite(g.v)) return false; const x = TaskKnob.next(g.v, dir, r.step || g.step || 1, g.min, g.max); if (Math.abs(x - g.v) < 1e-12) return false;
    this.src.put(r.what, x); if (this.src.end) this.src.end(r.what); this.sync(); return true; }
  // a press steps at once; held, it keeps stepping until it is let go or the range ends. (A key press is one step, and the key's own repeat goes on.)
  hold(b, fn) { const w = this.win; let t = null, t0 = 0, eat = false; const stop = () => { if (t != null) w.clearTimeout(t); t = null; };
    const tick = () => { t = null; if (fn() === false) return; t = w.setTimeout(tick, Date.now() - t0 > TaskKnob.FAST_AFTER ? TaskKnob.FAST : TaskKnob.EVERY); };
    b.addEventListener('pointerdown', (e) => { if (e.button) return; const a = this.doc.activeElement; if (a && a.blur && a !== b && this.bar.contains(a)) a.blur(); stop(); eat = true; t0 = Date.now(); if (fn() !== false) t = w.setTimeout(tick, TaskKnob.DELAY); });
    for (const x of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) b.addEventListener(x, stop); w.addEventListener('blur', stop); b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', () => { if (eat) { eat = false; return; } fn(); }); }
  // follow the bench: a drag, the panel's box, Reset and saved work all show here (and the part stays picked)
  sync() { let any = false; for (const r of this.rows) { if (this.src.keep) this.src.keep(r.what); const g = this.src.get(r.what); r.row.style.display = g ? '' : 'none'; if (!g) continue; any = true;
      if (!r.typing) { const t = TaskKnob.show(g.v); if (r.inp.value !== t) r.inp.value = t; } }
    if (this.bar.hidden === any) this.bar.hidden = !any; }

  static install(doc, win) { const specs = TaskKnob.read(win.location.search); if (!specs.length) return; let knob = null;
    win.setInterval(() => { const host = doc.querySelector('[data-task-knob]'); if (!host) return;
      if (!knob || knob.host !== host || !host.firstChild) knob = win.__taskKnob = new TaskKnob(host, specs, TaskKnob.source || TaskKnob.boxes(doc, win), win); else knob.sync(); }, TaskKnob.SYNC); }
}
if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.querySelector && window.setInterval && window.location) TaskKnob.install(document, window);
