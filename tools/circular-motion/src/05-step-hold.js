// =====================================================================
// StepHold -- holding a stepper keeps it going (docs/CONVENTIONS.md, "Holding a stepper keeps it going").
// A button marked data-hold="1" (a ± or ▲▼ stepper) or data-hold="free" (one with no range end, such as a
// zoom button) is handled here, once for the whole page rather than button by button. Press it (mouse,
// touch, or Space/Enter on the focused button): it steps at once, then after 0.4 s keeps stepping, 8 steps
// a second, a little faster once it has been held 2 s. It stops on release, when the pointer leaves the
// button, when the button loses focus or the page is left, and at the end of the range (its number box's
// min or max, or a step that changed nothing). Each step is the button's own click handler, so what one step
// does is unchanged; a quick click is exactly one step (the browser's own click after the press is
// swallowed). The page may redraw the button while it is held: the repeat carries on with the button that
// replaced it in the same place.
// Master copy: tools/step-hold.js. The benches carry it as src/05-step-hold.js and the older sims inline it
// in their script; keep every copy identical to this one.
// =====================================================================
class StepHold {
  static DELAY = 400;          // ms from the press to the first repeat
  static EVERY = 125;          // ms between repeats (8 a second)
  static FAST = 85;            // ms between repeats once held FAST_AFTER ms
  static FAST_AFTER = 2000;
  static PATIENCE = 3;         // repeats in a row with nothing changed before it gives up (the end of the range)
  static SEL = '[data-hold="1"],[data-hold="free"]';

  // env: { doc, now(), later(fn, ms) -> id, cancel(id) }
  constructor(env) { this.env = env; this.h = null; this.eatUntil = 0; this.key = null; this.pid = null; }
  static stepper(t) { const b = t && t.closest ? t.closest(StepHold.SEL) : null; return b && !b.disabled ? b : null; }
  list() { return Array.from(this.env.doc.querySelectorAll(StepHold.SEL)); }
  static label(b) { return String(b.textContent || '').trim(); }

  // What a step can change: every input's value on the page, and the text of the stepper's own row
  // (null for a "free" stepper, which is never treated as having reached an end).
  // the stepper's row: the nearest box around it holding its partner (− with +) and what they change (a number box
  // or a number shown as text); a ▲▼ pair stacked in its own little box reaches out to the row around it
  static row(b) {
    let row = b.parentElement;
    const done = (r) => r.querySelectorAll(StepHold.SEL).length >= 2 && (r.querySelector('input') || /\d/.test(r.textContent));
    for (let d = 0; d < 4 && row && row.parentElement && !done(row); d++) row = row.parentElement;
    return row;
  }
  state(b) {
    if (b.getAttribute('data-hold') === 'free') return null;
    const row = StepHold.row(b);
    return Array.from(this.env.doc.querySelectorAll('input')).map((i) => i.value).join('\u0001') + '\u0002' + (row ? row.textContent : '');
  }
  // already at the end its row's own number box (or slider) allows, in the direction this button steps
  atEnd(b) {
    if (b.getAttribute('data-hold') === 'free') return false;
    const row = StepHold.row(b), box = row ? Array.from(row.querySelectorAll('input[type=number],input[type=range]')) : [];
    if (box.length !== 1) return false;
    const dir = /^[+＋▲▶›]$/.test(StepHold.label(b)) ? 1 : /^[−\-–▼◀‹]$/.test(StepHold.label(b)) ? -1 : 0;
    const v = parseFloat(String(box[0].value).replace('−', '-')), end = parseFloat(box[0].getAttribute(dir > 0 ? 'max' : 'min'));
    return !!dir && isFinite(v) && isFinite(end) && dir * (v - end) >= -1e-9 * Math.max(1, Math.abs(end));
  }

  // how: 'pointer' (x, y: where it was pressed) or 'key'
  press(b, how, x, y) {
    this.stop();
    const h = this.h = { b, how, x, y, at: this.list().indexOf(b), label: StepHold.label(b), t0: this.env.now(), before: null, idle: 0, timer: null };
    this.eatUntil = Infinity;
    this.fire(b);
    if (this.h === h) h.timer = this.env.later(() => this.tick(), StepHold.DELAY);
  }
  // the button now: the one pressed, or (after a redraw) the one that replaced it in the same place
  current() {
    const h = this.h; if (!h) return null;
    if (h.b.isConnected) return h.b.disabled ? null : h.b;
    const c = this.list()[h.at];
    if (!c || c.disabled || StepHold.label(c) !== h.label) return null;
    if (h.how === 'pointer' && StepHold.stepper(this.env.doc.elementFromPoint(h.x, h.y)) !== c) return null;
    h.b = c; if (h.how === 'key' && c.focus) c.focus();
    return c;
  }
  fire(b) { this.h.before = this.state(b); b.click(); }
  tick() {
    const h = this.h; if (!h) return;
    h.timer = null;
    const b = this.current(); if (!b) return this.stop();
    if (h.before != null && this.state(b) === h.before) {       // the last step changed nothing (yet): the end of the range, or a slow redraw
      if (++h.idle >= StepHold.PATIENCE) return this.stop();
    } else if (this.atEnd(b)) return this.stop();
    else { h.idle = 0; this.fire(b); if (this.h !== h) return; }
    h.timer = this.env.later(() => this.tick(), this.env.now() - h.t0 >= StepHold.FAST_AFTER ? StepHold.FAST : StepHold.EVERY);
  }
  stop() { const h = this.h; this.h = null; if (h && h.timer != null) this.env.cancel(h.timer); }
  // the press is over: the browser's own click, which follows within `ms`, is not another step
  release(ms) { this.stop(); if (this.eatUntil === Infinity) this.eatUntil = this.env.now() + ms; }

  wire(doc, win) {
    const on = (t, type, fn) => t.addEventListener(type, fn, true);
    on(doc, 'pointerdown', (e) => {
      this.eatUntil = 0;
      const b = e.button === 0 && e.isPrimary !== false ? StepHold.stepper(e.target) : null;
      if (!b) return;
      this.pid = e.pointerId; this.press(b, 'pointer', e.clientX, e.clientY);
    });
    on(doc, 'pointermove', (e) => {
      const h = this.h; if (!h || h.how !== 'pointer' || e.pointerId !== this.pid) return;
      h.x = e.clientX; h.y = e.clientY;
      const under = StepHold.stepper(doc.elementFromPoint(h.x, h.y)), cur = h.b.isConnected ? h.b : this.current();
      if (!cur || under !== cur) this.stop();
    });
    const up = (e) => { if (e.pointerId !== this.pid || (this.h && this.h.how === 'key')) return; this.pid = null; this.release(1000); };
    on(doc, 'pointerup', up); on(doc, 'pointercancel', up);
    on(win, 'click', (e) => { if (e.isTrusted && this.env.now() <= this.eatUntil) { this.eatUntil = 0; e.preventDefault(); e.stopImmediatePropagation(); } });
    on(doc, 'keydown', (e) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      const b = StepHold.stepper(e.target);
      if (!b) { this.eatUntil = 0; return; }
      e.preventDefault();                                          // (the browser's own Enter/Space click, and its key repeat, are not steps)
      if (e.repeat || (this.h && this.h.how === 'key')) return;
      this.key = e.key; this.press(b, 'key');
    });
    on(doc, 'keyup', (e) => { if (e.key !== this.key) return; this.key = null; e.preventDefault(); if (!this.h || this.h.how === 'key') this.release(300); });
    on(doc, 'focusout', (e) => { const h = this.h; if (!h || h.how !== 'key' || e.target !== h.b) return;
      win.setTimeout(() => { if (this.h === h && h.b === e.target && e.target.isConnected) this.stop(); }, 0); });
    on(doc, 'contextmenu', (e) => { if (this.h) e.preventDefault(); });   // (a long touch is a hold, not a menu)
    win.addEventListener('blur', () => this.stop());
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) this.stop(); });
  }
  static install(doc, win) {
    if (win.__stepHold) return win.__stepHold;
    const S = new StepHold({ doc, now: () => (win.performance ? win.performance.now() : Date.now()), later: (fn, ms) => win.setTimeout(fn, ms), cancel: (id) => win.clearTimeout(id) });
    win.__stepHold = S; S.wire(doc, win);
    return S;
  }
}
if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.addEventListener) StepHold.install(document, window);
