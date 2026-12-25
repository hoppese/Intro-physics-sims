// =====================================================================
// TextKit -- the bench-independent half of a bench's text view (a bench for a student who uses a screen reader).
// A bench describes its text view as plain data, a list of nodes; TextKit puts them on the page as ordinary HTML
// (headings, lists, tables with headers, labeled fields, buttons) and, when the list changes, changes only what is
// different, so the keyboard focus stays on the control just used. Nothing here knows about forces: another bench can
// take this file as it is.
//
// A node: { k: its key (unique among its neighbors), t: one of
//   'h'       { level, text }                     a heading
//   'p'       { text }                            a paragraph (a string, or a list of strings: one paragraph each)
//   'list'    { label, items: [text] }            a bulleted list
//   'table'   { caption, head: [text], rows: [[text]] }   the first cell of each row is its header
//   'field'   { label, value, hint, on(text) }    a typed value: on() is called on Enter or on leaving the box, once,
//                                                 and only if the text changed; nothing is rewritten while it is typed
//   'select'  { label, value, options: [{ v, l }], hint, on(v) }
//   'check'   { label, value: bool, on(bool) }
//   'button'  { label, on() }
//   'group'   { label, nodes: [...] }             controls that belong together
// In any text, F_N, v_x and the like are set with a real subscript.
// =====================================================================
class TextKit {
  static CSS = '.tk{font-size:14.5px;line-height:1.5;color:#23262b;max-width:100%}.tk h2{font-size:18px;margin:20px 0 6px;color:#15212e}.tk h2:first-child{margin-top:0}.tk h3{font-size:15px;margin:14px 0 4px;color:#15212e}'
    + '.tk p{margin:4px 0 8px}.tk ul{margin:4px 0 8px;padding-left:22px}.tk li{margin:2px 0}.tk .tk-scroll{overflow-x:auto;margin:6px 0 12px}'
    + '.tk table{border-collapse:collapse;font-size:13.5px}.tk caption{text-align:left;font-weight:700;padding:2px 0 4px}.tk th,.tk td{border:1px solid #c3cad1;padding:4px 8px;text-align:left;vertical-align:top}.tk thead th{background:#eef1f4}'
    + '.tk .tk-row{display:inline-block;vertical-align:top;width:250px;max-width:100%;margin:6px 12px 8px 0}.tk label{font-weight:600}.tk .tk-row label{display:block}.tk .tk-hint{font-size:13px;color:#4c555e}'
    + '.tk input[type=text],.tk select{font:inherit;color:#23262b;background:#fff;border:1px solid #6b737c;border-radius:6px;padding:5px 8px;max-width:100%;box-sizing:border-box}.tk input[type=text]{width:9em}'
    + '.tk button{font:inherit;font-weight:600;color:#23262b;background:#eef1f4;border:1px solid #6b737c;border-radius:7px;padding:6px 12px;margin:2px 8px 6px 0;cursor:pointer}'
    + '.tk fieldset{border:1px solid #c3cad1;border-radius:8px;padding:6px 12px 8px;margin:8px 0;min-width:0}.tk legend{font-weight:700;padding:0 4px}';
  static ids = 0;

  constructor(root) { this.root = root; }
  get doc() { return this.root.ownerDocument; }

  // `fallback`: the keys, likeliest first, of the control that takes the focus if the one that had it is gone (a Remove button, say)
  render(nodes, fallback) { const doc = this.doc, had = this.root.contains(doc.activeElement) ? doc.activeElement : null; this.root.classList.add('tk');
    this.sync(this.root, nodes);
    if (had && !had.isConnected) [].concat(fallback || []).some((k) => this.focus(k)); }
  focus(key) { const el = key && this.root.querySelector('[data-tk="' + key + '"]'); if (el) el.focus(); return !!el; }

  // make `box` hold exactly `nodes`, keeping the elements that are already there (and never moving one that can stay)
  sync(box, nodes) { const old = box.__tk || new Map(), now = new Map();
    for (const n of nodes) { let h = old.get(n.k); if (h && h.t !== n.t) h = null; if (!h) { h = this.make(n); h.t = n.t; } now.set(n.k, h); }
    for (const [k, h] of old) if (now.get(k) !== h) h.el.remove();
    box.__tk = now; let at = box.__tkFirst || null; at = at ? at.nextSibling : box.firstChild;
    for (const n of nodes) { const h = now.get(n.k); h.node = n; if (h.el === at) at = at.nextSibling; else box.insertBefore(h.el, at); h.update(n); } }

  el(tag, cls, parent) { const e = this.doc.createElement(tag); if (cls) e.className = cls; if (parent) parent.append(e); return e; }
  // text with its subscripts; touched only when it changes (so a screen reader is not sent back to its start)
  put(e, text) { text = String(text == null ? '' : text); if (e.__text === text) return; e.__text = text; e.textContent = '';
    for (const part of TextKit.split(text)) { if (part.sub) this.el('sub', '', e).textContent = part.s; else e.append(this.doc.createTextNode(part.s)); } }
  static split(text) { const out = [], re = /(^|[^A-Za-z])([A-Za-zμ])_([A-Za-z]{1,3})(?![A-Za-z])/g; let at = 0, m;
    while ((m = re.exec(text))) { const end = m.index + m[1].length + 1; out.push({ s: text.slice(at, end) }, { s: m[3], sub: true }); at = re.lastIndex; }
    if (at < text.length) out.push({ s: text.slice(at) }); return out; }

  make(n) { const make = this['make_' + n.t]; if (!make) throw new Error('TextKit: no such node: ' + n.t); return make.call(this, n); }
  make_h(n) { const e = this.el('h' + (n.level || 2)); e.tabIndex = -1; e.dataset.tk = n.k; e.style.outline = 'none'; return { el: e, update: (x) => this.put(e, x.text) }; }
  make_p() { const e = this.el('div'); return { el: e, update: (x) => { const list = [].concat(x.text).filter(Boolean); while (e.children.length > list.length) e.lastChild.remove(); while (e.children.length < list.length) this.el('p', '', e); list.forEach((s, i) => this.put(e.children[i], s)); } }; }
  make_list() { const e = this.el('ul'); return { el: e, update: (x) => { if (x.label) e.setAttribute('aria-label', x.label);
    while (e.children.length > x.items.length) e.lastChild.remove(); while (e.children.length < x.items.length) this.el('li', '', e); x.items.forEach((s, i) => this.put(e.children[i], s)); } }; }
  make_table() { const wrap = this.el('div', 'tk-scroll'), e = this.el('table', '', wrap), cap = this.el('caption', '', e), head = this.el('thead', '', e), body = this.el('tbody', '', e); let shape = '';
    return { el: wrap, update: (x) => { this.put(cap, x.caption); const s = x.head.length + 'x' + x.rows.length;
      if (s !== shape) { shape = s; head.textContent = ''; body.textContent = ''; const r = this.el('tr', '', head); for (let i = 0; i < x.head.length; i++) this.el('th', '', r).scope = 'col';
        for (let j = 0; j < x.rows.length; j++) { const q = this.el('tr', '', body); for (let i = 0; i < x.head.length; i++) { const c = this.el(i ? 'td' : 'th', '', q); if (!i) c.scope = 'row'; } } }
      x.head.forEach((t, i) => this.put(head.firstChild.children[i], t)); x.rows.forEach((r, j) => r.forEach((t, i) => this.put(body.children[j].children[i], t)));
      // (a table too wide for the page scrolls sideways, and then the arrow keys must be able to do it)
      if (wrap.scrollWidth > wrap.clientWidth + 1) { wrap.tabIndex = 0; wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', x.caption); } else if (wrap.hasAttribute('tabindex')) { wrap.removeAttribute('tabindex'); wrap.removeAttribute('role'); wrap.removeAttribute('aria-label'); } } }; }
  make_button(n) { const h = {}, e = h.el = this.el('button'); e.type = 'button'; e.dataset.tk = n.k; e.addEventListener('click', () => h.node.on()); h.update = (x) => this.put(e, x.label); return h; }
  // a control in a row of its own, with its label and hint
  row(n, tag) { const wrap = this.el('div', 'tk-row'), id = 'tk' + (++TextKit.ids), label = this.el('label', '', wrap), e = this.el(tag, '', wrap), hint = this.el('div', 'tk-hint', wrap);
    label.htmlFor = e.id = id; hint.id = id + 'h'; e.dataset.tk = n.k;
    return { wrap, e, dress: (x) => { this.put(label, x.label); this.put(hint, x.hint || ''); hint.hidden = !x.hint; if (x.hint) e.setAttribute('aria-describedby', hint.id); else e.removeAttribute('aria-describedby'); } }; }
  make_field(n) { const { wrap, e, dress } = this.row(n, 'input'), h = { el: wrap }; e.type = 'text'; e.inputMode = 'decimal'; e.autocomplete = 'off'; e.spellcheck = false; let shown = null;
    const commit = () => { if (e.value === shown) return; const text = e.value; shown = text; h.node.on(text); shown = String(h.node.value); e.value = shown; };
    e.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); commit(); } else if (ev.key === 'Escape' && e.value !== shown) { ev.stopPropagation(); e.value = shown; } });
    e.addEventListener('blur', commit);
    h.update = (x) => { dress(x); const v = String(x.value); if (e.value !== shown && shown !== null) return; if (v !== shown) { shown = v; e.value = v; } }; return h; }
  make_select(n) { const { wrap, e, dress } = this.row(n, 'select'), h = { el: wrap }; let opts = ''; e.addEventListener('change', () => h.node.on(e.value));
    h.update = (x) => { dress(x); const key = JSON.stringify(x.options); if (key !== opts) { opts = key; while (e.options.length > x.options.length) e.lastChild.remove(); while (e.options.length < x.options.length) this.el('option', '', e); x.options.forEach((o, i) => { e.options[i].value = o.v; e.options[i].textContent = o.l; }); }
      if (e.value !== String(x.value)) e.value = String(x.value); }; return h; }
  make_check(n) { const wrap = this.el('div', 'tk-row'), label = this.el('label', '', wrap), e = this.el('input', '', label), s = this.el('span', '', label), h = { el: wrap }; label.style.display = 'inline'; e.type = 'checkbox'; e.style.marginRight = '7px'; e.dataset.tk = n.k;
    e.addEventListener('change', () => h.node.on(e.checked)); h.update = (x) => { this.put(s, x.label); e.checked = !!x.value; }; return h; }
  make_group() { const e = this.el('fieldset'), lg = this.el('legend', '', e); e.__tkFirst = lg; return { el: e, update: (x) => { this.put(lg, x.label); this.sync(e, x.nodes); } }; }
}

// ---- what every bench's page needs, text view or not: the language, a focus ring that can be seen on light and dark, a
// live region that speaks politely, and the focus given back when the thing that had it goes away ----
class Access {
  static CSS = ':focus-visible{outline:3px solid #0b57d0 !important;outline-offset:1px !important;box-shadow:0 0 0 5px #fff !important}'
    + '.acc-sr{position:absolute !important;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}'
    + '.acc-skip:not(:focus){position:absolute !important;width:1px !important;height:1px !important;padding:0 !important;margin:-1px;overflow:hidden;clip-path:inset(50%);border:0 !important}.acc-skip:focus{position:absolute !important;top:10px;left:12px;z-index:70}';
  // `lost(el)`: the control that should have the focus when `el`, which had it, is gone (an element or null)
  constructor(doc, css, lost) { this.doc = doc; this.lost = lost; this.keys = false; this.had = null; this.live = null; this.said = '';
    doc.documentElement.lang = 'en'; const s = doc.createElement('style'); s.textContent = Access.CSS + (css || ''); doc.head.append(s);
    this.on = [['pointerdown', () => { this.keys = false; }], ['keydown', () => { this.keys = true; }], ['click', (e) => { if (e.detail === 0) this.keys = true; }], ['focusin', (e) => { this.had = e.target; }],
      ['focusout', (e) => { const t = e.target; setTimeout(() => { if (this.had === t && t.isConnected) this.had = null; }, 0); }]];
    for (const [k, f] of this.on) doc.addEventListener(k, f, true); }
  stop() { for (const [k, f] of this.on) this.doc.removeEventListener(k, f, true); }
  // after the page has been drawn again: for the keyboard only (a mouse user's Space still means Run)
  keep() { const el = this.had, a = this.doc.activeElement; if (!el || el.isConnected || (a && a !== this.doc.body)) return; this.had = null; if (!this.keys) return; const to = this.lost(el); if (to) to.focus(); }
  // say something once (the same words again are still a change, so they are read again)
  // (F_N, μ_s are said without the line between the letters)
  say(text) { if (!this.live || !text) return; text = TextKit.split(text).map((p) => p.s).join(''); this.said = this.said === text ? text + ' ' : text; this.live.textContent = this.said; }
}
