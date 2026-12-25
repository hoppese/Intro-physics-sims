// =====================================================================
// TextPane -- "Text view": the bench in words, with a list of its parts and a control for everything that is otherwise
// done with the mouse on the picture. It opens above the picture, which stays, and is closed until it is asked for (a
// button in the header that is seen only when the keyboard is on it, or the menu), so nothing changes for anyone else.
// What it says and offers is the bench's own business: `words.nodes(pane)` gives the nodes that TextKit draws, and
// `words.lost(pane)` the control to go to when the one just used is gone. Numbers come through the panel or by the same
// rules, so what a task hides or locks is hidden or locked here too.
// Whether it is open is remembered in this browser, for every bench with a text view; ?text=1 or 0 in the address decides.
// The same file in the Fluids, Optics and Circuit Benches (src/09-text-pane.js): keep the copies identical.
// =====================================================================
class TextPane {
  static KEY = 'benches.textView';
  static CSS = '.tp-skip:not(:focus){position:absolute !important;width:1px !important;height:1px !important;padding:0 !important;margin:-1px;overflow:hidden;clip-path:inset(50%);border:0 !important}.tp-skip:focus{position:absolute !important;top:10px;left:12px;z-index:70}';
  static wanted(search, store) { let q = null; try { q = new URLSearchParams(search).get('text'); } catch (e) {} if (q != null) return /^(1|true|yes)$/i.test(q); try { return store().getItem(TextPane.KEY) === '1'; } catch (e) { return false; } }
  static remember(on, store) { try { store().setItem(TextPane.KEY, on ? '1' : '0'); } catch (e) {} }
  static atStart() { return typeof window !== 'undefined' && typeof location !== 'undefined' && TextPane.wanted(location.search, () => window.localStorage); }
  // a typed number: 12, -3.5, −3.5, 1,200, "12 cm" (NaN: not a number)
  static num(text) { const m = /^\s*([-+−]?)\s*(\d[\d,]*\.?\d*|\.\d+)\s*(?:[^\d.,\s].*)?$/.exec(String(text)); return m ? (m[1] === '-' || m[1] === '−' ? -1 : 1) * Number(m[2].replace(/,/g, '')) : NaN; }

  // app: the Component (state.text: is it open; refresh(); a11y); words: see above; busy(): is a run or a drag going on
  constructor(app, words, busy) { this.app = app; this.words = words; this.busy = busy || (() => false); this.form = {}; this.kit = null; this.wasBusy = false; }
  get on() { return !!this.app.state.text; }

  // ---- for the page ----
  vals() { const on = this.on; return { textOn: on, setText: this.set, onToggleText: () => this.toggle(!on), textBtnLabel: on ? 'Close the text view' : 'Text view', textBtnTitle: on ? 'Close the words above the picture' : 'The bench in words, with every part and control in a list, for a screen reader or the keyboard', textBtnClass: on ? '' : 'tp-skip' }; }
  menuItem(mk) { const on = this.on; return mk('☷', on ? 'Close the text view' : 'Text view (words and lists)', () => { this.app.setState({ menuOpen: false }); this.toggle(!on); }, on); }
  set = (el) => { if (el === this.el) return; this.el = el; this.kit = el ? new TextKit(el) : null; if (!el) return; TextPane.install();
    // (the bench's own keys, Space or Delete or an arrow, are for the picture)
    el.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); }); this.draw(true); };
  static install() { if (typeof document === 'undefined' || TextPane.styled) return; TextPane.styled = true; const s = document.createElement('style'); s.textContent = TextKit.CSS + TextPane.CSS; document.head.appendChild(s); }
  toggle(on) { TextPane.remember(on, () => window.localStorage); this.form = {}; this.app.setState({ text: on }, () => { this.app.refresh(); setTimeout(() => { if (on) { if (this.kit) this.kit.focus('top'); } else { const b = document.querySelector('[data-text-btn]'); if (b) b.focus(); } }, 0); }); }

  // drawn after every change of the bench; not again and again while a run is going
  draw(now) { const busy = this.busy(); if (!this.kit || (busy && this.wasBusy && !now)) return; this.wasBusy = busy; this.kit.render(this.words.nodes(this), this.words.lost(this)); }

  // ---- for the words ----
  say(text) { if (text && this.app.a11y) this.app.a11y.say(A11y.words(text)); }
  // a button's work: do it, draw it, say what came of it (fn hands back the sentence, if any)
  act(fn) { return (...a) => { const out = fn(...a); this.app.refresh(); this.draw(true); if (typeof out === 'string') this.say(out); }; }
  // a number box: p { label, unit, value (text), min, max, hint }, set(v) -> what to say, if anything
  field(k, p, set) { return { k, t: 'field', label: A11y.name(p.label, p.unit), value: p.value, hint: p.hint || (p.min != null ? A11y.words(p.min + ' to ' + p.max) : ''),
    on: this.act((text) => { let v = TextPane.num(text); if (!isFinite(v)) return '“' + text + '” is not a number; nothing changed.'; const w = v; if (p.min != null) v = Math.max(p.min, Math.min(p.max, v)); const out = set(v);
      return typeof out === 'string' ? out : p.label + ' is now ' + v + (p.unit ? ' ' + p.unit : '') + (v !== w ? ', the ' + (w > v ? 'most' : 'least') + ' it can be here.' : '.'); }) }; }
  // a box whose number is only kept until a button uses it
  draft(k, p) { return { k, t: 'field', label: A11y.name(p.label, p.unit), value: this.form[k] == null ? p.value : this.form[k], hint: p.hint || '', on: (text) => { this.form[k] = text; } }; }
  button(k, label, fn, pressed) { return { k, t: 'button', label: A11y.words(label), on: this.act(fn), ...(pressed == null ? {} : { pressed: !!pressed }) }; }
  // the panel's chips { label, title, style, onClick } as buttons (lit: pressed)
  chips(k, list) { return (list || []).filter((c) => !c.isHead && !c.header).map((c, i) => { const lit = /--lit:(\d)/.exec(c.style || ''); return this.button(k + i, String(c.aria || c.label).replace(/^✓\s*/, ''), () => { c.onClick(); }, lit ? lit[1] === '1' : null); }); }
  // read-out rows { tex, val, what } as a table
  static table(k, caption, rows) { return { k, t: 'table', caption, head: ['Quantity', 'Value', 'What it is'], rows: rows.map((r) => [A11y.tex(r.tex), A11y.words(r.val), A11y.words(r.what).replace(/_/g, " ")]) }; }
  static join(list) { return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]; }
}
