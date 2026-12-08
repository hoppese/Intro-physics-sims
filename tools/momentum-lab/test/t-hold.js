// Holding a stepper keeps it going (src/05-step-hold.js, docs/CONVENTIONS.md): a fake page and a fake clock.
// A quick click is one step; a 1.5 s hold is one step plus about 9; nothing after release; it stops at the end
// of the range, when the pointer leaves, on focus loss; it survives the button being redrawn; Space/Enter hold
// repeats from its own timer, not the key repeat as well; the browser's own click after the press is not a step.
const fs = require('fs'), path = require('path');
const StepHold = new Function(fs.readFileSync(path.join(__dirname, '..', 'src', '05-step-hold.js'), 'utf8') + '\nreturn StepHold;')();
let n = 0, bad = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('FAIL: ' + msg); } };

// ---- a fake clock ----
let now = 0, timers = [], tid = 0;
const later = (fn, ms) => { const id = ++tid; timers.push({ id, at: now + ms, fn }); return id; };
const cancel = (id) => { timers = timers.filter((t) => t.id !== id); };
const advance = (ms) => { const end = now + ms; for (;;) { timers.sort((a, b) => a.at - b.at || a.id - b.id); const t = timers[0]; if (!t || t.at > end) break; timers.shift(); now = t.at; t.fn(); } now = end; };

// ---- a fake page: one row "label [input] − +" holding a value in [lo, hi] ----
function page(opts = {}) {
  const lo = opts.lo ?? -1, hi = opts.hi ?? 1, step = opts.step ?? 0.1;
  const P = { v: opts.v ?? 0, clicks: 0, listeners: {}, focused: null };
  const input = { get value() { return P.v.toFixed(1); }, getAttribute: (k) => (opts.noBox ? null : k === 'max' ? String(hi) : k === 'min' ? String(lo) : null) };
  const row = { textContent: '', parentElement: { parentElement: null, querySelectorAll: () => [], querySelector: () => null }, querySelector: (sel) => (sel.startsWith('input') ? input : null), querySelectorAll: (sel) => (sel.startsWith('input') ? [input] : P.btns.filter((b) => b.isConnected)) };
  const btn = (label, dir, x) => ({ textContent: label, isConnected: true, disabled: false, parentElement: row, x, kind: opts.free ? 'free' : '1',
    getAttribute(k) { return k === 'data-hold' ? this.kind : null; }, closest() { return this; }, focus() { P.focused = this; },
    click() { P.clicks++; if (opts.onClick) opts.onClick(this); P.v = Math.max(lo, Math.min(hi, Math.round((P.v + dir * step) * 10) / 10)); if (opts.redraw) P.redraw(); } });
  P.btns = [btn('−', -1, 10), btn('+', 1, 40)];
  P.minus = () => P.btns[0]; P.plus = () => P.btns[1];
  P.redraw = () => { P.btns = P.btns.map((b) => { b.isConnected = false; const c = Object.assign(Object.create(Object.getPrototypeOf(b)), b); Object.defineProperties(c, Object.getOwnPropertyDescriptors(b)); c.isConnected = true; return c; }); };
  P.doc = { hidden: false,
    querySelectorAll: (sel) => (sel === 'input' ? [input] : P.btns.filter((b) => b.isConnected)),
    elementFromPoint: (x) => P.btns.find((b) => b.isConnected && Math.abs(b.x - x) < 10) || null,
    addEventListener: (type, fn) => { (P.listeners['d' + type] = P.listeners['d' + type] || []).push(fn); } };
  P.win = { addEventListener: (type, fn) => { (P.listeners['w' + type] = P.listeners['w' + type] || []).push(fn); }, setTimeout: (fn, ms) => later(fn, ms) };
  P.S = new StepHold({ doc: P.doc, now: () => now, later, cancel });
  P.S.wire(P.doc, P.win);
  P.emit = (where, type, ev) => { const e = Object.assign({ type, button: 0, isPrimary: true, pointerId: 1, isTrusted: true, prevented: false, stopped: false,
    preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } }, ev);
    for (const fn of P.listeners[where + type] || []) fn(e); return e; };
  // a real click on a button reaches the page's handler unless StepHold swallowed it
  P.nativeClick = (b) => { const e = P.emit('w', 'click', { target: b }); if (!e.stopped) b.click(); return e; };
  P.down = (b) => P.emit('d', 'pointerdown', { target: b, clientX: b.x, clientY: 5 });
  P.up = (b) => { P.emit('d', 'pointerup', { target: b, clientX: b.x, clientY: 5 }); };
  return P;
}
const fresh = () => { now = 0; timers = []; };

// 1. a quick click (press, 80 ms, release, the browser's click) is exactly one step
{ fresh(); const P = page(); P.down(P.plus()); advance(80); P.up(P.plus()); P.nativeClick(P.plus()); advance(2000);
  ok(P.clicks === 1 && P.v === 0.1, 'quick click: one step (clicks ' + P.clicks + ', v ' + P.v + ')'); }
// 2. touch: the same, with the click arriving 300 ms later
{ fresh(); const P = page(); P.down(P.plus()); advance(60); P.up(P.plus()); advance(300); P.nativeClick(P.plus()); advance(1000);
  ok(P.clicks === 1, 'quick tap with a late click: one step (' + P.clicks + ')'); }
// 3. held 1.5 s: one step at once, then 8 to 10 more; none after release
{ fresh(); const P = page({ lo: -10, hi: 10 }); P.down(P.plus()); ok(P.clicks === 1, 'the step comes at once on the press'); advance(399); ok(P.clicks === 1, 'no repeat before 0.4 s');
  advance(1101); const held = P.clicks; P.up(P.plus()); P.nativeClick(P.plus()); advance(1500);
  ok(held >= 9 && held <= 11, 'held 1.5 s: ' + held + ' steps (one plus 8 to 10)'); ok(P.clicks === held, 'nothing after release (' + P.clicks + ' vs ' + held + ')'); ok(timers.length === 0, 'no timer left running'); }
// 4. it speeds up a little after 2 s
{ fresh(); const P = page({ lo: -100, hi: 100 }); P.down(P.plus()); advance(2000); const a = P.clicks; advance(1000); const b = P.clicks - a; P.up(P.plus());
  ok(b >= 11 && b <= 12.5, 'after 2 s it runs a little faster (' + b + ' a second)'); }
// 5. the end of the range: it stops by itself and fires nothing against the end
{ fresh(); const P = page({ v: 0.7 }); P.down(P.plus()); advance(3000); ok(P.v === 1, 'reached the end (v ' + P.v + ')');
  ok(P.clicks === 3, 'no step fired against the end (' + P.clicks + ' clicks for 3 steps)'); ok(P.S.h === null && timers.length === 0, 'and the hold has ended'); P.up(P.plus()); }
// 5b. the same without a number box to say where the end is: one quiet step against the end at most, then it stops
{ fresh(); const P = page({ v: 0.7, noBox: true }); P.down(P.plus()); advance(3000); ok(P.v === 1 && P.clicks <= 4 && P.S.h === null && timers.length === 0, 'no box: stops at the end (' + P.clicks + ' clicks for 3 steps)'); P.up(P.plus()); }
// 5c. and at the low end
{ fresh(); const P = page({ v: -0.8 }); P.down(P.minus()); advance(3000); ok(P.v === -1 && P.clicks === 2 && P.S.h === null, 'low end: stops (' + P.clicks + ' clicks)'); P.up(P.minus()); }
// 6. a sign-carrying value passes through zero
{ fresh(); const P = page({ v: -0.3 }); const seen = []; P.down(P.plus()); for (let i = 0; i < 12; i++) { advance(125); seen.push(P.v); } P.up(P.plus());
  ok(seen.includes(0) && seen.includes(0.1) && P.v > 0, 'through zero: ' + seen.join(', ')); }
// 7. dragging the pointer off the button stops it
{ fresh(); const P = page({ lo: -10, hi: 10 }); P.down(P.plus()); advance(700); const a = P.clicks; P.emit('d', 'pointermove', { clientX: 200, clientY: 5 }); advance(1000);
  ok(P.clicks === a && a > 1, 'pointer off the button: stops (' + a + ' then ' + P.clicks + ')'); P.up(P.plus()); }
// 8. moving within the button does not
{ fresh(); const P = page({ lo: -10, hi: 10 }); P.down(P.plus()); advance(600); P.emit('d', 'pointermove', { clientX: 43, clientY: 6 }); advance(600); P.up(P.plus());
  ok(P.clicks >= 8, 'small move inside the button keeps going (' + P.clicks + ')'); }
// 9. the page redraws the button on every step: the hold carries on with the new one
{ fresh(); const P = page({ lo: -10, hi: 10, redraw: true }); P.down(P.plus()); advance(1500); const held = P.clicks; P.up(P.plus()); P.nativeClick(P.plus()); advance(1000);
  ok(held >= 9 && held <= 11 && P.clicks === held, 'survives redraws: ' + held + ' steps, ' + P.clicks + ' in all'); }
// 10. keyboard: Space held (with the browser's key repeat) repeats from the timer only; keyup stops; its click is swallowed
for (const key of [' ', 'Enter']) { fresh(); const P = page({ lo: -10, hi: 10 }); const b = P.plus();
  const d = P.emit('d', 'keydown', { key, target: b }); ok(d.prevented, JSON.stringify(key) + ': the browser\'s own activation is prevented');
  for (let t = 0; t < 1500; t += 33) { advance(33); if (t > 500) P.emit('d', 'keydown', { key, target: b, repeat: true }); }
  const held = P.clicks; P.emit('d', 'keyup', { key, target: b }); P.nativeClick(b); advance(1000);
  ok(held >= 9 && held <= 11 && P.clicks === held, JSON.stringify(key) + ' held 1.5 s: ' + held + ' steps, ' + P.clicks + ' in all');
  P.emit('d', 'keydown', { key, target: b }); P.emit('d', 'keyup', { key, target: b }); advance(1000); ok(P.clicks === held + 1, JSON.stringify(key) + ' tapped: one step'); }
// 11. losing focus (a key hold) or leaving the page stops it
{ fresh(); const P = page({ lo: -10, hi: 10 }); const b = P.plus(); P.emit('d', 'keydown', { key: ' ', target: b }); advance(600); const a = P.clicks;
  P.emit('d', 'focusout', { target: b }); advance(1000); ok(P.clicks === a, 'focus lost: stops'); P.emit('d', 'keyup', { key: ' ', target: b }); }
{ fresh(); const P = page({ lo: -10, hi: 10 }); P.down(P.plus()); advance(600); const a = P.clicks; for (const fn of P.listeners.wblur) fn({}); advance(1000);
  ok(P.clicks === a, 'window blur: stops'); P.up(P.plus()); }
// 12. a later, unrelated click is never swallowed
{ fresh(); const P = page({ lo: -10, hi: 10 }); P.down(P.plus()); advance(50); P.emit('d', 'pointermove', { clientX: 300, clientY: 5 }); P.up(P.plus()); advance(3000);
  const other = { textContent: 'Run', closest: () => null }; P.emit('d', 'pointerdown', { target: other }); const e = P.emit('w', 'click', { target: other });
  ok(!e.stopped, 'a later click on another button gets through'); }
// 13. a step of its own (a synthetic click) is never swallowed, and the right mouse button does nothing
{ fresh(); const P = page(); P.emit('d', 'pointerdown', { target: P.plus(), button: 2 }); advance(1000); ok(P.clicks === 0, 'right button: no step'); }
// 14. a "free" stepper (zoom: nothing in the row changes) keeps going
{ fresh(); const P = page({ free: true, lo: 0, hi: 0 }); P.down(P.plus()); advance(1500); P.up(P.plus()); ok(P.clicks >= 9, 'free stepper keeps going (' + P.clicks + ')'); }
// 14b. a ▲▼ pair stacked in its own box, the value shown as text beside it (no number box): the row reaches out to it
{ fresh(); const P = page({ lo: -10, hi: 10 }); const outer = { textContent: '', parentElement: null, querySelectorAll: () => P.btns, querySelector: () => null };
  Object.defineProperty(outer, 'textContent', { get: () => 'q = ' + P.v.toFixed(1) + ' µC ▲▼' });
  const col = { textContent: '▲▼', parentElement: outer, querySelectorAll: (sel) => (sel.startsWith('input') ? [] : P.btns), querySelector: () => null };
  P.btns.forEach((b) => { b.parentElement = col; }); P.doc.querySelectorAll = (sel) => (sel === 'input' ? [] : P.btns.filter((b) => b.isConnected));
  P.down(P.plus()); advance(1500); P.up(P.plus()); ok(P.clicks >= 9 && P.clicks <= 11, '▲▼ in its own box keeps going (' + P.clicks + ')'); }
// 15. the page loads without a DOM (node): nothing is installed
ok(typeof StepHold.install === 'function', 'loads without a page');

if (bad) { console.log('t-hold: ' + bad + ' of ' + n + ' checks FAILED'); process.exit(1); }
console.log('t-hold: all ' + n + ' checks passed');
