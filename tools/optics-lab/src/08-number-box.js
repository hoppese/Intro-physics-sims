// =====================================================================
// NumberBox -- every typed number on a bench, handled once for the whole page (docs/CONVENTIONS.md, "Typed number fields").
//   - Going into a box selects the whole old number, so typing replaces it (one click used to put the cursor inside it,
//     and 0.45 typed into 0.44 became 0.0.4544).
//   - Nothing is changed while it is typed. When the box is left (or Enter is pressed) and what was typed cannot be used,
//     a note under the box says so: not a number, or past the range ("The largest allowed here is 16.").
//   - In a page's task the page hears it too (message `number`), and no Check uses a try until a number that can be used is typed (then the message is
//     sent again with an empty text). There an emptied box is told as well.
// The bench's own handlers still do the reading and the limiting: this only selects, watches and speaks.
// Master copy: tools/number-box.js. The benches carry it as src/08-number-box.js; keep every copy identical to this one.
// =====================================================================
class NumberBox {
  static SHOW = 9000;   // ms a note stays, unless something is typed first
  static is(i) { return !!i && i.tagName === 'INPUT' && !i.readOnly && !i.disabled && (i.type === 'number' || (i.type === 'text' && /decimal|numeric/.test(i.getAttribute('inputmode') || ''))); }
  static num(t) { const s = String(t).trim().replace(/\u2212/g, '-').replace(',', '.'); return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? Number(s) : NaN; }
  static show(v) { return String(Number(Number(v).toPrecision(6))).replace('-', '\u2212'); }
  // What to say about a box that was left. typed: its text; bad: the browser could not read it at all; now: what the box
  // holds once the bench has dealt with it; min, max: its range (NaN: not known). null: nothing to say.
  static verdict({ typed, bad, now, min, max }) {
    const t = String(typed == null ? '' : typed).trim(), v = NumberBox.num(t), back = isFinite(now) ? ' The box still says ' + NumberBox.show(now) + '.' : '';
    if (bad || (t !== '' && !isFinite(v))) return { kind: 'bad', text: (t && !bad ? '\u201c' + t + '\u201d is not a number.' : 'That is not a number.') + back };
    if (t === '') return null;
    if (isFinite(max) && v > max) return { kind: 'range', text: 'The largest allowed here is ' + NumberBox.show(max) + '.' };
    if (isFinite(min) && v < min) return { kind: 'range', text: 'The smallest allowed here is ' + NumberBox.show(min) + '.' };
    // (no range on the box itself: the bench limited it, which shows as another number; not its rounding, which is close)
    if (isFinite(now) && Math.abs(now - v) > Math.max(0.006, 0.01 * Math.abs(v))) return { kind: 'range', text: 'The ' + (now < v ? 'largest' : 'smallest') + ' allowed here is ' + NumberBox.show(now) + '.' };
    return null; }

  constructor(doc, win) { this.doc = doc; this.win = win; this.cur = null; this.timer = null;
    const on = (t, f) => doc.addEventListener(t, f, true);
    on('focusin', (e) => this.enter(e.target)); on('mouseup', (e) => { if (this.fresh && e.target === this.fresh) { this.fresh = null; e.preventDefault(); } });
    on('input', (e) => { if (!NumberBox.is(e.target)) return; if (e.isTrusted === false && this.cur && this.cur.el !== e.target) return;   // (the yellow bar drives the panel's own box: that is not typing, and what was typed in the bar still counts)
      this.hide(); if (!this.cur || this.cur.el !== e.target) this.cur = { el: e.target }; this.cur.typed = e.target.value; this.cur.bad = !!(e.target.validity && e.target.validity.badInput); this.cur.dirty = true; });
    on('keydown', (e) => { if (e.key === 'Enter' && NumberBox.is(e.target)) this.leave(e.target); }); on('focusout', (e) => this.leave(e.target));
    // (a page's Check can come while a box is still being typed in, on a touch screen above all: leave the box first, so what is judged is what it says)
    if (win.addEventListener) win.addEventListener('message', (e) => { const m = e.data, c = this.cur; if (m && m.source === 'task' && m.type === 'get' && c && c.dirty && doc.activeElement === c.el && c.el.blur) c.el.blur(); }, true); }
  enter(i) { if (!NumberBox.is(i)) return; this.cur = { el: i, dirty: false }; this.fresh = i; try { i.select(); } catch (e) {} }
  // (an emptied box: only in a page's task, where the old number would be judged)
  empty(c, now) { return this.task() && !c.bad && String(c.typed == null ? '' : c.typed).trim() === '' ? { kind: 'empty', text: 'The box was left empty.' + (isFinite(now) ? ' The bench still uses ' + NumberBox.show(now) + '.' : '') } : null; }
  leave(i) { const c = this.cur; if (!c || c.el !== i || !c.dirty) return; c.dirty = false; const at = i.getBoundingClientRect(), lim = (k) => (i.getAttribute(k) ? Number(i.getAttribute(k)) : NaN), min = lim('min'), max = lim('max');
    // (a number that cannot be used is known at once: the page may be asking for a Check in the same instant)
    const first = NumberBox.verdict({ typed: c.typed, bad: c.bad, now: NaN, min, max }) || this.empty(c, NaN); this.tell(first ? first.text : '');
    this.win.setTimeout(() => { const now = i.isConnected ? NumberBox.num(i.value) : NaN, v = NumberBox.verdict({ typed: c.typed, bad: c.bad, now, min, max }) || this.empty(c, now); if (!v) return; if (!first) this.tell(v.text); this.note(v.text, i.isConnected ? i.getBoundingClientRect() : at); }, 80); }
  task() { let q; try { q = new URLSearchParams(this.win.location.search); } catch (e) { return false; } return /^(1|true|yes)$/i.test(q.get('task') || '') && this.win.parent !== this.win; }
  tell(text) { if (!this.task()) return; try { this.win.parent.postMessage({ source: 'bench', v: 1, type: 'number', text, stays: true }, '*'); } catch (e) {} }
  note(text, r) { const d = this.doc; let n = this.el; if (!n) { n = this.el = d.createElement('div'); n.setAttribute('role', 'alert'); d.body.appendChild(n); }
    n.style.cssText = "position:fixed;z-index:99999;max-width:min(260px,88vw);box-sizing:border-box;padding:7px 11px;border-radius:8px;background:#7a2e0b;color:#fff;font:600 13.5px/1.35 'Source Sans 3',sans-serif;box-shadow:0 3px 12px rgba(0,0,0,.35);pointer-events:none";
    n.textContent = text; const w = n.offsetWidth, h = n.offsetHeight, W = d.documentElement.clientWidth, H = this.win.innerHeight; n.style.left = Math.max(6, Math.min(W - w - 6, r.left + r.width / 2 - w / 2)) + 'px'; n.style.top = (r.bottom + 6 + h > H ? Math.max(4, r.top - h - 6) : r.bottom + 6) + 'px';
    this.win.clearTimeout(this.timer); this.timer = this.win.setTimeout(() => this.hide(), NumberBox.SHOW); }
  hide() { if (this.el) { this.el.remove(); this.el = null; } }
}
if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.addEventListener && window.setTimeout && !window.__numberBox) window.__numberBox = new NumberBox(document, window);
