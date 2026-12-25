// =====================================================================
// Words -- the circuit in words, for the text view (09-text-pane.js) and for the picture's description: the parts with
// their values, what is joined to what (points A, B, C … are what a book calls nodes), the way round from the battery,
// and a control for everything that is otherwise done on the picture: choosing a part, joining two ends with wire, taking
// wire off, throwing a switch, reading the potential at a point.
// Readings come from the panel's own values (Panel.all()), so what a task or "Hide solution" hides is hidden here too, and
// what a task fixes is not offered. Every change goes through the Workbench, like the mouse's, with the same undo.
// =====================================================================
class Words {
  constructor(app) { this.app = app; }
  get b() { return this.app.bench; }
  get c() { return this.b.circuit; }
  get rules() { const t = this.b.task; return t ? t.rules : null; }

  // ---- names ----
  // "Resistor R 1", "Battery", "Battery 2", "Two-way switch S 1"
  name(e) { const l = this.c.labels().get(e.id), t = l ? l.text : ''; if (e.isWire) return 'Wire';
    if (e instanceof Battery) return ('Battery ' + A11y.words(t.replace('ε', ''))).trim(); if (e instanceof AcSource) return 'AC source ' + A11y.words(t.replace('AC', '')); if (e instanceof Ground) { const G = this.c.ofType(Ground); return G.length > 1 ? 'Ground ' + (G.indexOf(e) + 1) : 'Ground'; }
    return (e.info.isThrow ? 'Two-way switch' : e.info.name) + ' ' + A11y.words(t); }
  end(e, f) { if (e instanceof Ground) return this.name(e); let w; if (e.info.isThrow) w = f === 'a' ? 'single end' : f === 'b1' ? 'contact 1' : 'contact 2';
    else if (e instanceof Battery || e instanceof AcSource || e instanceof Meter) w = f === 'a' ? 'plus end' : 'minus end';
    else { const p = e[f], q = e[f === 'a' ? 'b' : 'a']; w = p.r === q.r ? (p.c < q.c ? 'left end' : 'right end') : p.r < q.r ? 'top end' : 'bottom end'; } return 'the ' + w + ' of ' + this.name(e); }
  state(e) { return e.info.isThrow ? 'at contact ' + e.position : e.info.isSwitch ? (e.closed ? 'closed' : 'open') : ''; }
  line(e) { const m = this.nets(), at = e.terminals().map((t) => m.at(t.p)), polar = e instanceof Battery || e instanceof AcSource || e instanceof Meter;
    const where = e instanceof Ground ? 'at point ' + at[0] : e.info.isThrow ? 'single end at point ' + at[0] + ', contact 1 at ' + at[1] + ', contact 2 at ' + at[2] : polar ? 'plus end at point ' + at[0] + ', minus end at ' + at[1] : 'from point ' + at[0] + ' to ' + at[1];
    return A11y.words([this.name(e) + (e.tag ? ' (' + e.tag + ')' : ''), e.info.hasValue ? e.valueText() : '', e.ri > 0 ? 'internal resistance ' + Fmt.num(e.ri, 3) + ' Ω' : '', e instanceof AcSource ? Fmt.num(e.freq, 3) + ' Hz' : '', this.state(e), where].filter(Boolean).join(', ')); }

  // ---- what is joined to what: the points, lettered in the order the parts were put down ----
  nets() { const c = this.c, { comp } = Circuit.components(c.wireEdges()), of = (p) => { const k = P.key(p); return comp.has(k) ? 'n' + comp.get(k) : 'p' + k; }, map = new Map();
    for (const e of c.parts) for (const t of e.terminals()) { const n = of(t.p); if (!map.has(n)) map.set(n, { L: String.fromCharCode(65 + map.size % 26) + (map.size > 25 ? Math.floor(map.size / 26) : ''), p: t.p, ends: [] }); map.get(n).ends.push({ e, f: t.name }); }
    return { list: [...map.values()], at: (p) => (map.get(of(p)) || {}).L || '?', of: (p) => map.get(of(p)) }; }
  joined() { const N = this.nets().list, out = N.filter((n) => n.ends.length > 1).map((n) => 'Point ' + n.L + ' joins ' + TextPane.join(n.ends.map((x) => this.end(x.e, x.f))) + '.'), free = N.filter((n) => n.ends.length < 2);
    if (free.length) out.push('Joined to nothing: ' + TextPane.join(free.map((n) => this.end(n.ends[0].e, n.ends[0].f))) + '.'); return out; }

  // The way round: runs of parts one after another, between the points where the circuit splits. Voltmeters and grounds
  // are left out (no current goes that way) and named after it.
  ways() { const c = this.c, m = this.nets(), out = [], dots = this.dots, sol = this.b.sol, link = c.parts.filter((e) => !(e instanceof Ground || e instanceof Voltmeter)).map((e) => ({ e, a: m.of(e.a), b: m.of(e.info.isThrow ? e.live : e.b) })), used = new Set();
    const at = (n) => link.filter((l) => l.a === n || l.b === n), deg = (n) => at(n).reduce((s, l) => s + (l.a === n) + (l.b === n), 0);
    const run = (l, from) => { const parts = [], n0 = from; let n = from; for (;;) { used.add(l); parts.push({ e: l.e, on: l.a === n ? 1 : -1 }); n = l.a === n ? l.b : l.a; if (n === n0 || deg(n) !== 2) break; const nx = at(n).find((x) => !used.has(x)); if (!nx) break; l = nx; } return { parts, from: n0, to: n }; };
    const flow = (r) => { if (!dots || !sol || !sol.solved) return ''; const x = r.parts[0], I = sol.flow(x.e) * x.on; return !(Math.abs(I) >= Fmt.ZERO_A) ? '; no current flows in it' : I > 0 ? '; current flows this way' : '; current flows the other way'; };
    const say = (x) => this.name(x.e) + (x.e.info.isSwitch ? ' (' + this.state(x.e) + ')' : '');
    const first = [...link].sort((x, y) => (y.e instanceof Battery || y.e instanceof AcSource) - (x.e instanceof Battery || x.e instanceof AcSource)); let runs = [];
    for (const l of first) for (const n of [l.a, l.b]) if (!used.has(l) && deg(n) !== 2) runs.push(run(l, n));
    for (const l of first) if (!used.has(l)) { const r = run(l, l.b); r.loop = r.to === r.from; runs.push(r); }      // (what is left are plain loops)
    for (const r of runs) { if (r.parts.length < 2 && deg(r.from) < 2 && deg(r.to) < 2) continue; if (r.loop) { const b = r.parts[0], src = b.e instanceof Battery || b.e instanceof AcSource; if (r.parts.length < 2) { out.push('Both ends of ' + this.name(b.e) + ' are joined to each other.'); continue; }
        out.push('One loop: from the ' + (src ? 'plus' : 'one') + ' end of ' + this.name(b.e) + ' through ' + TextPane.join(r.parts.slice(1).map(say)) + ', back to its ' + (src ? 'minus' : 'other') + ' end' + flow(r) + '.'); continue; }
      const gap = (n) => (deg(n) < 2 ? ' (an open end)' : ''); out.push('From point ' + r.from.L + gap(r.from) + ' through ' + TextPane.join(r.parts.map(say)) + ' to point ' + r.to.L + gap(r.to) + flow(r) + '.'); }
    for (const v of c.ofType(Voltmeter)) { const a = m.of(v.a), z = m.of(v.b), over = a === z ? [] : link.filter((l) => (l.a === a && l.b === z) || (l.a === z && l.b === a)); if (over.length) out.push(this.name(v) + ' is across ' + TextPane.join(over.map((l) => this.name(l.e))) + '.'); }
    return out.map(A11y.words); }
  // the picture shows the current as moving dots, whether or not the readings are hidden (unless a task takes them away)
  get dots() { return !(this.rules && this.rules.hides('current')); }

  describe() { const c = this.c; if (c.isEmpty) return 'The grid is empty.'; const sel = this.b.selected; return ['A circuit. Letters name points joined by wire.', c.parts.map((e) => this.line(e)).join('; ') + '.', ...this.ways(), sel && !sel.isWire ? 'Selected: ' + this.name(sel) + '.' : ''].filter(Boolean).join(' '); }

  // ---- laying wire between two ends, by the same rules as a drag: it never crosses or touches a wire or an end it was not aimed at ----
  static path(c, from, to) { const occ = c.occupancy(null), E = c.wireEdges(), { adj, comp } = Circuit.components(E), fk = P.key(from), tk = P.key(to), net = (k) => (comp.has(k) ? new Set([...comp].filter(([, n]) => n === comp.get(k)).map(([x]) => x)) : new Set([k])), S = net(fk), T = net(tk); if (S.has(tk)) return null;
    const busy = new Set([...adj.keys(), ...c.terminalMap(null).keys()]), free = (k) => !occ.interior.has(k) && !busy.has(k), all = (pts) => pts.slice(1).flatMap((p, i) => P.line(pts[i], p).slice(1));
    if (!P.aligned(from, to)) { for (const pts of [[from, { c: to.c, r: from.r }, to], [from, { c: from.c, r: to.r }, to]]) if (c.checkPath(pts).ok && all(pts).slice(0, -1).every((p) => free(P.key(p)))) return pts; }
    else if (c.checkPath([from, to]).ok && all([from, to]).slice(0, -1).every((p) => free(P.key(p)))) return [from, to];
    const near = c.detour(from, to); if (near) return near;
    const edges = c.route(S, T, free, occ.edges); if (!edges || !edges.length) return null; const list = edges.slice().reverse(), [p, q] = P.edgeEnds(list[0]); let at = S.has(P.key(p)) ? p : q; const pts = [at]; for (const e of list) { const [a, b] = P.edgeEnds(e); at = P.eq(a, at) ? b : a; pts.push(at); } return pts; }
  join(x, y) { const b = this.b, m = this.nets(), A = this.end(x.e, x.f), B = this.end(y.e, y.f); if (x.e === y.e && x.f === y.f) return 'Choose two different ends.'; if (m.of(x.e[x.f]) === m.of(y.e[y.f])) return 'Those two are joined already, at point ' + m.at(x.e[x.f]) + '.';
    const pts = Words.path(this.c, x.e[x.f], y.e[y.f]); if (!pts) return 'There is no free way for a wire between them: wires cannot cross here. Choose one of the parts and move it, or take a wire off first.';
    const r = b.drawWire(pts); return r.ok ? 'Joined ' + A + ' to ' + B + '. ' + this.heard() : ''; }
  // take the wires off one end; whatever was joined only by way of that end is joined again without it
  static free(c, k) { const E = c.wireEdges(), adj = Circuit.adjacency(E), terms = c.terminalMap(null); if (!(adj.get(k) || []).length) return { ok: false, why: 'there is no wire on it' }; const ends = [];
    for (const n of adj.get(k)) { const e0 = P.edge(P.parse(k), P.parse(n)); if (!E.has(e0)) continue; const ch = c.chainFrom(E, adj, terms, k, e0); for (const e of ch.edges) E.delete(e); if (ch.end !== k) ends.push(ch.end); }
    c.setWireEdges(E); const held = ends.filter((x) => terms.has(x) || (Circuit.adjacency(c.wireEdges()).get(x) || []).length); let split = false;
    for (const x of held.slice(1)) { const { comp } = Circuit.components(c.wireEdges()); if (x === held[0] || (comp.has(x) && comp.get(x) === comp.get(held[0]))) continue; const pts = Words.path(c, P.parse(held[0]), P.parse(x)); if (!pts || !c.addWire(pts).ok) split = true; }
    return { ok: true, split }; }
  cut(x) { const b = this.b, k = P.key(x.e[x.f]), who = this.end(x.e, x.f), touch = (this.c.terminalMap(null).get(k) || []).filter((t) => t.el !== x.e); if (!b.canWire()) return TaskRules.NO; let split = false; const r = b.edit((c) => { const o = Words.free(c, k); split = o.split; return o; });
    if (!r.ok) { b.say(r.locked ? TaskRules.NO : 'Can’t take the wire off — ' + r.why, true); return ''; } return 'The wire is off ' + who + '.' + (touch.length ? ' It still touches ' + TextPane.join(touch.map((t) => this.end(t.el, t.name))) + ' directly.' : '') + (split ? ' Something that was joined by way of it is no longer joined: see the list of points.' : '') + ' ' + this.heard(); }

  // what has come of a change, in one sentence: does current flow?
  heard() { const s = this.b.sol, c = this.c; if (!this.dots || !s || c.ofType(Battery).length + c.ofType(AcSource).length === 0) return ''; if (s.shorted) return 'That is a short circuit.'; if (!s.solved) return 'The circuit cannot be solved as wired.'; return c.parts.some((e) => Math.abs(s.flow(e)) >= Fmt.ZERO_A) ? 'Current flows.' : 'No current flows.'; }
  probe(n) { const b = this.b, v = this.app.state, R = this.rules; if (v.hide || (R && R.hides('values'))) return 'The potential at point ' + n.L + ' is hidden.'; const x = b.sol ? b.sol.potential(n.p) : NaN; return isFinite(x) ? 'The potential at point ' + n.L + ' is ' + Fmt.V(x) + '.' : this.c.ofType(Ground).length ? 'Point ' + n.L + ' is not connected to ground, so it has no potential to read.' : 'Add a ground to read a potential: it says which point is 0 V.'; }
  throwIt(s) { const b = this.b; b.toggle(s); return this.name(s) + ' is now ' + this.state(s) + '. ' + this.heard(); }

  // ---- the text view ----
  lost() { return ['part-' + this.b.selId, 'top']; }
  nodes(pane) { const app = this.app, b = this.b, c = this.c, R = this.rules, v = app.panel.all(), out = [], h = (k, text, level) => out.push({ k, t: 'h', level: level || 3, text }), p = (k, text) => out.push({ k, t: 'p', text }), g = (k, label, nodes) => { if (nodes.length) out.push({ k, t: 'group', label, nodes }); }, el = b.selected && !b.selected.isWire ? b.selected : null, m = this.nets();
    const ends = m.list.flatMap((n) => n.ends.map((x) => ({ v: x.e.id + '.' + x.f, l: this.end(x.e, x.f).replace(/^the /, '') + (n.ends.length > 1 ? ', point ' + n.L : ', free'), x, n }))).sort((x, y) => x.x.e.id - y.x.e.id), pick = (k, label, list, d) => { const now = list.some((x) => x.v === pane.form[k]) ? pane.form[k] : (d || list[0]).v; return { k, t: 'select', label, value: now, options: list.map((x) => ({ v: x.v, l: x.l })), on: (x) => { pane.form[k] = x; } }; };
    h('top', 'The circuit in words', 2); p('intro', 'Everything the mouse does on the picture can be done from here. A change is spoken when it is made, and the new readings follow.' + (R ? ' What your task fixes cannot be changed here either, and what it hides is said as “hidden”.' : ''));
    h('h-setup', 'The set-up'); if (c.isEmpty) p('about', 'The grid is empty. Add a part below.'); else { p('about', 'A point is everything joined by one piece of wire. The points have letters.'); out.push({ k: 'joined', t: 'list', label: 'What is joined to what', items: this.joined().map(A11y.words) }); const W = this.ways(); if (W.length) out.push({ k: 'ways', t: 'list', label: 'The way round', items: W }); }
    h('h-now', 'What it does'); p('state', A11y.words(v.summaryText)); if (v.hasMeters) out.push({ k: 'meters', t: 'list', label: 'Meters', items: v.meterList.map((q) => A11y.words(q.ariaSelect.replace('Select v', 'V').replace('Select a', 'A') + ' reads ' + (q.hidden || q.reading === '?' ? 'hidden' : q.reading))) });
    g('peeks', 'Hidden readings', v.hasMeters ? v.meterList.filter((q) => q.hidden).map((q) => pane.button('peek-' + q.id, 'Show the reading of ' + q.label, () => { q.onPeek({ stopPropagation() {} }); })) : []);
    if (v.showTime) { const sim = b.sim, now = () => 'The clock reads ' + Fmt.clock(sim.shown).replace('t = ', '') + '. ' + this.readings(); g('clock', 'The clock: ' + Fmt.clock(sim.shown).replace('t = ', '') + (sim.playing ? ', running' : ', paused'), [pane.button('play', sim.playing ? 'Pause the clock' : 'Run the clock', () => { v.onPlay(); return sim.playing ? 'The clock runs.' : 'Paused. ' + now(); }), pane.button('zero', 'Back to time zero', () => { v.onResetTime(); return now(); }),
        ...(sim.playing ? [pane.button('read', 'Read the values now', now)] : []), pane.draft('dt', { label: 'Time to go forward', unit: 's', value: '0.5', hint: '0.01 to 20' }), pane.button('step', 'Go forward by that time, then pause', () => { const t = TextPane.num(pane.form.dt == null ? '0.5' : pane.form.dt); if (!(t > 0)) return 'Give a time in seconds first.'; this.forward(Math.max(0.01, Math.min(20, t))); return now(); })]); }
    if (c.parts.length) { h('h-parts', 'Parts: choose one to change it'); for (const e of c.parts) out.push(pane.button('part-' + e.id, this.line(e), () => { b.select(e); b.probe = null; return this.name(e) + ' is selected.'; }, e.id === b.selId)); }
    const sw = c.parts.filter((e) => e.info.isSwitch); g('switches', 'Switches', sw.filter((s) => b.canSwitch(s)).map((s) => pane.button('sw-' + s.id, s.info.isThrow ? 'Throw ' + this.name(s) + ' to contact ' + (3 - s.position) : (s.closed ? 'Open ' : 'Close ') + this.name(s), () => this.throwIt(s))));
    if (v.addItems.some((i) => i.isBtn)) g('adds', 'Add a part', v.addItems.filter((i) => i.isBtn).map((it, i) => pane.button('add-' + i, it.label, () => { const n = c.parts.length; it.onClick(); const now = b.selected; return b.circuit.parts.length > n && now ? A11y.words(this.name(now) + (now.info.hasValue ? ', ' + now.valueText() : '')) + ', added and selected. It is not joined to anything yet.' : ''; })));
    if (ends.length > 1 && b.canWire()) { const loose = ends.filter((x) => x.n.ends.length < 2), a = loose[0] || ends[0], z = loose.find((x) => x.x.e !== a.x.e) || ends.find((x) => x.x.e !== a.x.e && x.n !== a.n) || ends.find((x) => x !== a), A = pick('wa', 'Join', ends, a), Z = pick('wb', 'to', ends, z), get = (n) => ends.find((x) => x.v === (pane.form[n.k] || n.value)).x;
      g('wire', 'Join two ends with wire', [A, Z, pane.button('join', 'Join them', () => { const s = this.join(get(A), get(Z)); if (/^Joined/.test(s)) { delete pane.form.wa; delete pane.form.wb; } return s; })]);
      const wired = ends.filter((x) => this.hasWire(x.x)); if (wired.length) { const X = pick('wx', 'Take the wire off', wired, wired.find((x) => el && x.x.e === el)); g('unwire', 'Take wire off an end', [X, pane.button('cut', 'Take it off', () => { const s = this.cut(wired.find((x) => x.v === (pane.form.wx || X.value)).x); delete pane.form.wx; return s; })]); } }
    if (el) this.selNodes(pane, v, el, h, p, g, out);
    if (m.list.length) { const N = m.list.map((n) => ({ v: n.L, l: 'point ' + n.L + ', ' + this.end(n.ends[0].e, n.ends[0].f), n })), S = pick('pt', 'Point', N), now = b.probe && c.anchor(b.probe) ? m.of(b.probe) : null; g('probe', 'Read the potential at a point', [S, pane.button('probe-go', 'Read it', () => { const n = N.find((x) => x.v === (pane.form.pt || S.value)).n; b.select(null); b.probeAt(n.p); return this.probe(n); }), ...(now ? [{ k: 'probe-out', t: 'p', text: A11y.words(this.probe(now)) }, pane.button('probe-off', 'Put the probe away', () => { b.probe = null; return 'The probe is put away.'; })] : [])]); }
    const no = R && R.hides('undo'); g('steps', 'Undo and start over', [...(!no && b.history.canUndo ? [pane.button('undo', 'Undo', () => { b.undo(); return 'Undone.'; })] : []), ...(!no && b.history.canRedo ? [pane.button('redo', 'Redo', () => { b.redo(); return 'Done again.'; })] : []),
      pane.button('over', R || b.staged ? 'Start over' : 'Clear the bench', () => { v.onNewCircuit(); return R || b.staged ? 'Back to how it started.' : 'The bench is empty.'; }), pane.button('close', 'Close the text view', () => { pane.toggle(false); })]);
    if (!R) p('rest', 'The ready-made circuits and the view choices are among the controls after this part.'); return out; }
  hasWire(x) { const k = P.key(x.e[x.f]); return this.c.wires.some((w) => P.key(w.a) === k || P.key(w.b) === k || w.bodyPoints().some((p) => P.key(p) === k)); }
  // the readings of all meters, in one sentence (for the clock's buttons)
  readings() { const v = this.app.panel.meters(); return v.hasMeters ? v.meterList.map((q) => q.label + ' reads ' + (q.hidden || q.reading === '?' ? 'hidden' : q.reading)).join(', ') + '.' : ''; }
  forward(t) { const sim = this.b.sim, was = sim.playing; sim.playing = true; for (let left = t; left > 1e-9; left -= 0.05) sim.advance(Math.min(0.05, left)); sim.playing = false; if (was) this.app.refresh(); }

  selNodes(pane, v, el, h, p, g, out) { const b = this.b, app = this.app, name = this.name(el), F = [], fixed = []; h('h-sel', 'Selected: ' + name);
    const box = (key, label, unit, value, L, k) => (b.can(el, key) ? F.push(pane.field('f-' + key, { label, unit, value: String(value), min: L ? +(L.min / k).toPrecision(6) : null, max: L ? +(L.max / k).toPrecision(6) : null }, (x) => { b.select(el); b.type(key, +(x * k).toPrecision(12)); b.endTyping(); app.setState({ draft: null }); return A11y.words(label + ' is now ' + (key === 'value' ? el.valueText() : Fmt.num(el[key], 3) + ' ' + unit)) + '.'; })) : fixed.push(label + ' ' + (key === 'value' ? el.valueText() : Fmt.num(el[key], 3) + ' ' + unit)));
    const U = app.panel.capUnit(el); if (el.info.hasValue) { box('value', el.info.valueLabel, U ? U.name : el.info.unit, U ? +(el.value / U.k).toPrecision(6) : el.value, el.limits('value'), U ? U.k : 1); if (U && b.can(el, 'value')) F.push(...v.selUnits.map((u) => pane.button('unit-' + u.label, 'Give it in ' + u.label, () => { u.onClick(); return 'The box is in ' + u.label + ' now.'; }, u.label === U.name))); }
    if (v.selHasRi) box('ri', 'Internal resistance', 'Ω', el.ri, el.limits('ri'), 1); if (v.selHasFreq) box('freq', 'Frequency', 'Hz', el.freq, el.limits('freq'), 1);
    g('set-' + el.id, 'Settings', F); if (fixed.length) p('fixed', A11y.words('Fixed for this task: ' + fixed.join(', ')) + '.');
    const read = v.selShowMeas ? ['Potential difference: ' + v.selVdrop, 'Current: ' + v.selCurrent, v.selHasPower ? 'Power: ' + v.selPower : '', v.selIsCap ? 'Charge: ' + v.selCharge : '', v.selHasEnergy ? 'Energy stored: ' + v.selEnergy : '', v.selHasSourceNote ? v.selSourceNote : ''].filter(Boolean).map(A11y.words) : []; if (read.length) out.push({ k: 'reads', t: 'list', label: 'Readings', items: read }); else if (v.selMeterNote) p('mnote', A11y.words(v.selMeterNote));
    if (el instanceof Meter && b.graphs(el)) out.push(pane.button('graph', el.graph ? 'Take it off the graph' : 'Draw it on the graph', () => { b.toggleGraph(el); return el.graph ? 'It is on the graph.' : 'It is off the graph.'; }));
    const mv = (dc, dr, w) => pane.button('mv' + dc + dr, 'Move ' + w, () => { const r = b.nudge(dc, dr); return r && r.ok ? 'Moved one square ' + w + '.' : ''; }), acts = []; if (v.selFlipInRow || v.selFlipBelow) acts.push(pane.button('flip', el.info.isThrow ? 'Flip it to face the other way' : 'Swap its plus and minus ends', () => { const r = b.flip(); return r && r.ok ? 'Swapped. ' + this.line(el) + '.' : ''; })); if (v.selCanRotate) acts.push(pane.button('turn', 'Turn it a quarter turn', () => { const r = b.rotate(1); return r && r.ok ? 'Turned. ' + this.line(b.selected || el) + '.' : ''; }));
    if (b.canMove(el)) acts.push(mv(-1, 0, 'left'), mv(1, 0, 'right'), mv(0, -1, 'up'), mv(0, 1, 'down')); if (v.selCanDelete) acts.push(pane.button('remove', 'Remove ' + name, () => { b.remove(); return name + ' removed.'; })); g('acts', 'Change it', acts); }
}
