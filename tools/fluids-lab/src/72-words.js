// =====================================================================
// Words -- the Fluids Bench in words, for the text view (09-text-pane.js) and for the picture's description: the
// set-up, a list of the parts, and a control for what is otherwise done on the picture (choosing a part, placing a block
// and letting go, filling, moving a vessel or a probe).
// Nothing here has rules of its own about what a task hides or locks. Each part is read by asking the Panel for its card
// and its numbers as they would be with that part selected: a locked setting is not on the card, so it is not said; a
// hidden number reads •••, so it is said as "hidden". Where the picture itself shows something without a number (that a
// block floats, that one section of the pipe is narrower) it is said without one.
// =====================================================================
class Words {
  constructor(app) { this.app = app; }
  get b() { return this.app.bench; }

  // the Panel's view of the bench as it would be with part `id` selected (nothing is changed)
  as(id) { const b = this.b, v = Object.create(b, { selId: { value: id, writable: true } }); return new Panel({ bench: v, state: { ...this.app.state, draft: null }, run: (fn) => () => fn(), refresh() {}, setState: (...a) => this.app.setState(...a) }); }

  // ---- the parts ----
  ids() { const b = this.b, s = b.sub, id = (l) => (l || []).map((x) => x.id);
    if (b.scene === 'tank') return [...id(s.vessels), ...id(s.probes)]; if (b.scene === 'float') return [...id(s.blocks), 'tank'];
    if (b.scene === 'flow') return s.kind === 'pipe' ? [...id(s.pipe.sections), ...id(s.pipe.gauges), 'pipe'] : s.kind === 'leak' ? [...id(s.leak.holes), 'tank'] : ['roof']; return ['gas']; }
  // "Block 1, Pine" · its settings that are not locked · what the picture shows of it
  part(id) { const b = this.b, c = this.as(id).card(), f = b.find(id), own = f.kind === 'section' || f.kind === 'gauge' || f.kind === 'hole' ? c.fields.slice(0, b.fields(id).filter((x) => !b.task.partLocked(id) && !b.task.lockedField(f.kind, x.key, id)).length) : c.fields;
    return { id, kind: f.kind, title: c.cardTitle.replace(' · ', ', '), set: A11y.list(own), seen: this.seen(id, f), chosen: b.selId === id, canRemove: c.canRemove }; }
  parts() { return this.ids().map((id) => this.part(id)); }
  line(p) { return A11y.words([p.title, [p.set, p.seen].filter(Boolean).join('; ')].filter(Boolean).join(': ')); }

  // what the picture shows of a part, in words
  seen(id, f) { const b = this.b, m = b.model, el = f.el;
    if (f.kind === 'block') { const s = m.state(m.body(id)), near = s.what; return [el.hang ? 'on a spring scale' : '', { 'on the bottom': 'resting on the bottom', 'floating (under)': 'floating, just under the surface', hanging: 'hanging' + (s.under > 0.999 ? ', all of it under the surface' : s.under > 0 ? ', partly under the surface' : ', above the liquid') }[near] || (near === 'not in balance' ? 'let go here, it would ' + (s.net > 0 ? 'rise' : 'fall') : near)].filter(Boolean).join(', '); }
    if (f.kind === 'vessel') { const v = el, out = ['centered at ' + Fmt.m(v.x) + ' across']; if (v.shape === 'utube') { const a = Tank.arms(v), U = m.utube(v), d = U.yL - U.yR; out.push('its left arm at ' + Fmt.m(a.L) + ' and its right arm at ' + Fmt.m(a.R)); if (U.oil > 0) out.push('oil on top of the right arm’s liquid'); out.push(Math.abs(d) < 1e-4 ? 'both levels the same' : (d > 0 ? 'the left' : 'the right') + ' level is higher'); if (U.closed) out.push('the left arm joined to a bulb of gas'); }
      else if (m.joined) out.push('joined to the others along the floor'); return out.join(', '); }
    if (f.kind === 'probe') { const a = m.at(el), n = m.vessels.findIndex((v) => v.id === a.vessel) + 1; return ({ liquid: 'in the ' + b.env.liquidName.toLowerCase(), oil: 'in the oil', gas: 'in the gas', air: 'in the air', vacuum: 'in a vacuum' })[a.where] + (n ? ' of vessel ' + n : a.vessel === 'pipe' ? ' of the joining pipe' : ''); }
    if (f.kind === 'section') { const S = b.sub.pipe.sections, i = S.indexOf(el); if (!i) return 'the first, where the water comes in'; const q = S[i - 1], w = el.d - q.d, u = el.y - q.y; return [Math.abs(w) < 1e-6 ? 'as wide as section ' + i : (w > 0 ? 'wider' : 'narrower') + ' than section ' + i, Math.abs(u) < 1e-6 ? 'at the same height' : u > 0 ? 'higher' : 'lower'].join(', '); }
    if (f.kind === 'gauge') return 'on section ' + (Math.min(b.sub.pipe.sections.length - 1, Math.floor(el.x / b.sub.pipe.L + 1e-9)) + 1);
    if (f.kind === 'leak') return el.keep ? 'kept full' : 'left to drain';
    if (f.kind === 'hole') { const q = m.hole(el); return q.depth > 0 ? 'below the surface, squirting' : 'above the surface'; }
    return ''; }

  // ---- the whole set-up ----
  lines() { const b = this.b, S = b.sub, P = new Panel({ bench: b, state: this.app.state, run: (fn) => () => fn(), refresh() {}, setState() {} }), env = P.env(), out = [], n = (a, w) => (a.length ? a.length + ' ' + w + (a.length > 1 ? 's' : '') : '');
    const name = P.nav().presetName; if (b.scene === 'tank') out.push('Side view of ' + ([n(S.vessels, 'vessel'), n(S.probes, 'pressure probe')].filter(Boolean).join(' and ')) + ' standing on a floor');
    if (b.scene === 'float') out.push('Side view of an open tank of liquid with ' + (n(S.blocks, 'block') || 'no blocks') + ' in it');
    if (b.scene === 'flow') out.push({ pipe: 'Water flows from left to right through a pipe made of ' + n(S.pipe ? S.pipe.sections : [], 'section') + ' in a row' + (S.pipe && S.pipe.gauges.length ? ', with ' + n(S.pipe.gauges, 'pressure gauge') : ''), leak: 'A tank of liquid on a stand, with ' + (S.leak ? n(S.leak.holes, 'hole') || 'no holes' : '') + ' in its side; the water that squirts out falls to the ground', roof: 'Wind blows over the roof of a house; the air inside is still' }[S.kind]);
    if (b.scene === 'gas') out.push('Molecules of ' + Data.gas(S.gas)[1].toLowerCase() + ' fly about in a box; the wall on the right is a piston');
    if (env.showEnv && S.kind !== 'roof') out.push('The liquid is ' + b.env.liquidName.toLowerCase() + ', ' + Fmt.rho(b.env.rho)); if (b.scene !== 'gas') out.push((b.env.planet === 'earth' ? 'On Earth' : b.env.planetName === 'Moon' ? 'On the Moon' : 'On ' + b.env.planetName) + ', g = ' + Fmt.unit(b.env.g, 'm/s²'));
    return { name, about: out.map((t) => A11y.words(t) + '.'), parts: this.parts().map((p) => this.line(p) + '.') }; }
  // for the picture's aria-label
  describe() { const L = this.lines(), c = this.as(this.b.selId).card(); return [L.name + '.', ...L.about, ...L.parts, c.hasCard ? 'Selected: ' + A11y.words(c.cardTitle.replace(' · ', ', ')) + '.' : ''].filter(Boolean).join(' '); }

  // ---- placing things that are dragged on the picture ----
  handle(kind, id) { return this.b.handles().find((h) => h.kind === kind && h.id === id) || null; }
  letGo(id, x, bottom) { const b = this.b, h = this.handle('block', id), f = b.find(id); if (!h) return 'This block cannot be moved here.'; if (![x, bottom].every(isFinite)) return 'Give both places as numbers of centimeters.';
    const name = this.part(id).title, wx = clamp(x / 100, f.el.w / 2, b.sub.W - f.el.w / 2); b.drag(h, { x: wx, y: bottom / 100 + f.el.h / 2 }, true); const el = b.find(id).el;
    return name + (Math.abs(el.x - wx) > 0.002 ? ': another block is in the way there, so it stays ' + Fmt.cm(el.x) + ' from the left wall.' : '.') + ' Its bottom is ' + Fmt.cm(el.y) + ' above the tank’s bottom.' + (el.hang ? ' The scale holds it there.' : b.playing ? ' Let go: the clock is running until it settles.' : ''); }
  // a probe put into a vessel (a U-tube: into one of its arms), at the height it has
  spots() { const out = []; this.b.sub.vessels.forEach((v, i) => { if (v.shape === 'utube') { const a = Tank.arms(v); out.push({ v: v.id + ':L', l: 'vessel ' + (i + 1) + ', left arm', x: () => a.L }, { v: v.id + ':R', l: 'vessel ' + (i + 1) + ', right arm', x: () => a.R }); } else out.push({ v: v.id, l: 'vessel ' + (i + 1), x: (y) => { const e = Tank.edges(v, y); return (e[0] + e[1]) / 2; } }); }); return out; }
  spotOf(q) { const s = this.spots().find((k) => Math.abs(k.x(q.y) - q.x) < 2e-3); return s ? s.v : ''; }

  // ---- the text view ----
  lost() { return ['part-' + this.b.selId, 'top']; }
  nodes(pane) { const b = this.b, P = this.app.panel, L = this.lines(), sel = b.selected ? this.part(b.selId) : null, out = [], h = (k, text, level) => out.push({ k, t: 'h', level: level || 3, text }), p = (k, text) => out.push({ k, t: 'p', text });
    h('top', 'The bench in words', 2); p('intro', 'Everything the mouse does on the picture can be done from here. A change is spoken when it is made, and the new numbers follow.' + (b.task.on ? ' What your task fixes is not offered, and what it hides is said as “hidden”.' : ''));
    h('h-setup', 'The set-up: ' + A11y.words(L.name)); p('about', L.about.join(' ')); out.push({ k: 'what', t: 'list', label: 'What is on the bench', items: L.parts });
    h('h-parts', 'Parts: choose one to change it or hear its numbers');
    for (const q of this.parts()) out.push(pane.button('part-' + q.id, this.line(q), () => { b.select(q.id); return q.title + ' is selected.'; }, q.chosen));
    const adds = P.adds().addChips; if (adds.length) out.push({ k: 'adds', t: 'group', label: 'Add a part', nodes: adds.map((c, i) => pane.button('add-' + i, c.label.replace('+ ', 'Add: '), () => { c.onClick(); const f = b.selected; return f ? this.line(this.part(b.selId)) + '. Added and selected.' : ''; })) });
    if (sel) { const c = P.card(), rows = P.readouts(); h('h-sel', 'Selected: ' + A11y.words(sel.title)); if (sel.seen && !(rows.showReadouts && rows.readNote)) p('seen', A11y.words(sel.seen.charAt(0).toUpperCase() + sel.seen.slice(1)) + '.');
      const g = c.fields.map((f, i) => this.cardField(pane, f, i)); if (g.length || c.cardChips.length) out.push({ k: 'set-' + b.selId, t: 'group', label: 'Settings', nodes: [...g, ...pane.chips('chip-', c.cardChips)] }); else p('fixed', 'Its settings are fixed' + (b.task.on ? ' for this task.' : '.'));
      out.push(...this.place(pane, sel)); if (sel.canRemove) out.push(pane.button('remove', 'Remove ' + sel.title, () => { b.remove(sel.id); return sel.title + ' removed.'; }));
      if (rows.showReadouts) { out.push(TextPane.table('nums', 'Numbers: ' + rows.readHead, rows.readRows)); if (rows.readNote) p('note', A11y.words(rows.readNote.charAt(0).toUpperCase() + rows.readNote.slice(1)) + '.'); } }
    const env = P.env(); if (env.showEnv && env.liquidChips.length) { const e = b.env; out.push({ k: 'liquid', t: 'group', label: 'The liquid', nodes: [...pane.chips('liq-', env.liquidChips), pane.field('rho', { label: 'Density of the liquid', unit: 'kg/m³', value: String(e.rho), min: 500, max: 14000 }, (v) => { b.setRho(v); })] }); }
    if (env.showEnv && env.planetChips.length) out.push({ k: 'planet', t: 'group', label: 'Where', nodes: pane.chips('planet-', env.planetChips) });
    if (b.hasClock && !b.task.locked('run')) { h('h-clock', 'The clock'); p('time', b.playing ? 'Running.' : 'Stopped at ' + A11y.words(P.canvas().timeStr.replace('t = ', '')) + '.');
      out.push(pane.button('run', b.playing ? 'Pause' : 'Run', () => { b.toggle(); return b.playing ? 'Running.' : 'Paused.'; }), pane.button('zero', 'Back to time zero', () => { b.reset(); return 'Back to time zero.'; })); }
    out.push(pane.button('over', 'Start over', () => { b.restart(); return 'Back to how this ' + (b.task.on ? 'task' : 'set-up') + ' started.'; }), pane.button('close', 'Close the text view', () => { pane.toggle(false); }));
    if (P.nav().showNav) p('rest', 'The kinds of set-up (pressure, buoyancy, flow, gas), the ready-made ones and the graphs are among the controls after this part.');
    return out; }
  // a box of the panel's card, typed here once (the panel's own setter clamps it and says so)
  cardField(pane, f, i) { return pane.field('f' + i, { label: f.label, unit: f.unit, value: f.text, min: f.min, max: f.max }, (v) => { f.onSlide({ target: { value: String(v) } }); }); }
  place(pane, sel) { const b = this.b, id = sel.id, el = b.selected.el, out = [], cm = (x) => String(Math.round(x * 1000) / 10);
    if (sel.kind === 'block' && this.handle('block', id)) { const y = b.model.body(id).y, S = b.sub, open = ['values', 'fraction', 'volume', 'level'].every((w) => b.shows(w));   // (how high it floats gives those away)
       out.push({ k: 'put-' + id, t: 'group', label: el.hang ? 'Raise or lower the scale' : 'Put the block somewhere and let go', nodes: [
        pane.draft('px-' + id, { label: 'Its center, from the left wall', unit: 'cm', value: cm(el.x), hint: A11y.words(cm(el.w / 2) + ' to ' + cm(S.W - el.w / 2)) }), pane.draft('py-' + id, { label: 'Its bottom, above the tank’s bottom', unit: 'cm', value: open ? cm(y) : '', hint: A11y.words('0 to ' + cm(S.H + 0.4) + (b.shows('values') && b.shows('level') ? '; the surface is at ' + cm(b.model.h) : '')) }),
        pane.button('letgo', el.hang ? 'Hang it there' : 'Let go', () => { const get = (k, d) => (pane.form[k] == null ? d : TextPane.num(pane.form[k])), t = this.letGo(id, get('px-' + id, el.x * 100), get('py-' + id, open ? y * 100 : NaN)); pane.form = {}; return t; })] }); }
    if (sel.kind === 'vessel' && this.handle('move', id)) out.push(pane.field('vx-' + id, { label: 'Center of the vessel, across', unit: 'm', value: String(el.x), min: -3, max: 6 }, (v) => { b.drag(this.handle('move', id), { x: v, y: 0 }, true); }));
    if (sel.kind === 'probe' && !b.task.partLocked(id)) { const s = this.spots(); if (s.length) out.push({ k: 'spot-' + id, t: 'select', label: 'Put the probe in', value: this.spotOf(el), options: [...(this.spotOf(el) ? [] : [{ v: '', l: 'where it is now' }]), ...s.map((x) => ({ v: x.v, l: x.l }))], hint: 'At the height it has; change that above',
        on: pane.act((v) => { const k = s.find((x) => x.v === v); if (!k) return ''; b.edit(id, 'x', k.x(el.y)); return this.line(this.part(id)) + '.'; }) }); }
    return out; }
}
