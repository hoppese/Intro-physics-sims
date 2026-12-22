// =====================================================================
// Task mode -- Circuit Bench as the bench for a graded task (docs/BENCH-TASKS.md, protocol version 1).
// The bench never grades: it opens set up for the task, lets the student change only what the task
// allows, and tells the page around it what is on the bench. The page decides whether the goal is met.
//
//   ?task=1                 task mode (without it nothing in this file is used)
//   &setup=<code>           the starting circuit: a share-link string (what ?net= takes), or base64url of
//                           JSON { net, ids?, hide? } (see README "Task mode")
//   &allow=a,b              the only kinds of part the student may add; allow= or allow=none: nothing
//   &lock=a,b               words (values, layout, wiring, remove, switches, view, all), part ids (3), or one
//                           setting of one part (3.value, 3.ri, 3.freq, 3.layout, 3.switch)
//   &show=a,b / &hide=a,b   values, undo, clock, graphs, current, tidy
//
// TaskParams reads the address, TaskSetup reads and writes a setup code, TaskRules says what may change,
// TaskPhysics works out what a goal test needs that the bench does not show (Thevenin resistance, time
// constants, final voltages), BenchSummary writes the state summary the page's goal tests read.
// =====================================================================
const TaskParams = {
  read(search) { const none = { on: false, setup: null, allow: null, lock: [], show: [], hide: [] };
    let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return none; }
    const list = (k) => (q.has(k) ? String(q.get(k)).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) : null);
    return { on: /^(1|true|yes)$/i.test(q.get('task') || ''), setup: q.get('setup'), allow: list('allow'), lock: list('lock') || [], show: list('show') || [], hide: list('hide') || [] }; },
};

const TaskSetup = {
  B64: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',
  // text <-> base64url of its UTF-8 (plain JavaScript: the same in a page and under node)
  enc(text) { const bytes = []; for (const ch of String(text)) { const c = ch.codePointAt(0);
      if (c < 0x80) bytes.push(c); else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
    const A = TaskSetup.B64; let out = '';
    for (let i = 0; i < bytes.length; i += 3) { const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
      out += A[(n >> 18) & 63] + A[(n >> 12) & 63] + (i + 1 < bytes.length ? A[(n >> 6) & 63] : '') + (i + 2 < bytes.length ? A[n & 63] : ''); }
    return out; },
  dec(code) { const s = String(code).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), bytes = []; let acc = 0, bits = 0;
    for (const ch of s) { const v = TaskSetup.B64.indexOf(ch); if (v < 0) return null; acc = (acc << 6) | v; bits += 6; if (bits >= 8) { bits -= 8; bytes.push((acc >> bits) & 255); } }
    let out = ''; for (let i = 0; i < bytes.length;) { const b = bytes[i]; let c, n;
      if (b < 0x80) { c = b; n = 1; } else if (b >= 0xf0) { c = b & 7; n = 4; } else if (b >= 0xe0) { c = b & 15; n = 3; } else if (b >= 0xc0) { c = b & 31; n = 2; } else return null;
      if (i + n > bytes.length) return null; for (let k = 1; k < n; k++) { const x = bytes[i + k]; if ((x & 0xc0) !== 0x80) return null; c = (c << 6) | (x & 63); }
      out += String.fromCodePoint(c); i += n; }
    return out; },
  // A setup code -> { circuit, hide }, or null for nonsense (never an error). The code is either a share-link
  // string ("b12.9-12.13@6_w12.8-12.9_...", what ?net= takes), the same as base64url of JSON { net, ids, hide },
  // or that JSON itself. Parts are numbered 1, 2, 3 ... in the order `net` lists them, unless `ids` gives their ids.
  read(code) { if (typeof code !== 'string') return null; code = code.trim(); if (!code || code.length > 40000) return null;
    let o = null;
    if (code[0] === '{') { try { o = JSON.parse(code); } catch (e) { return null; } }
    else if (/^[A-Za-z0-9_-]+$/.test(code)) { const txt = TaskSetup.dec(code); if (txt == null) return null; try { o = JSON.parse(txt); } catch (e) { return null; } }
    else o = { net: code };
    if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.net !== 'string') return null;
    const circuit = TaskSetup.build(o.net, o.ids); return circuit ? { circuit, hide: o.hide === true } : null; },
  // the circuit a share-link string describes, with these part ids -- or null if any of it was nonsense, or a part
  // overlapped another (the decoder drops such a part, and every id after it would then name the wrong part)
  build(net, ids) { const toks = String(net).split(/[_\s]+/).filter(Boolean), els = toks.map((t) => Element.decode(t));
    if (els.some((e) => !e)) return null;
    const want = els.filter((e) => !e.isWire).length, c = Circuit.decode(toks.join('_'), Workbench.NC, Workbench.NR), parts = c.parts;
    if (parts.length !== want) return null;
    if (ids != null) { if (!Array.isArray(ids) || ids.length !== parts.length || ids.some((i) => !Number.isInteger(i) || i < 1 || i > 1e6) || new Set(ids).size !== ids.length) return null;
      parts.forEach((p, i) => { p.id = ids[i]; }); }
    let next = parts.reduce((m, p) => Math.max(m, p.id), 0) + 1; for (const w of c.wires) w.id = next++; c.nextId = next; return c; },
  // the circuit as a setup code that keeps its part ids (what the bench sends the page to save, and takes back)
  code(circuit) { return TaskSetup.enc(JSON.stringify({ net: circuit.encode(), ids: circuit.parts.map((p) => p.id) })); },
  // a plain setup object, packed for a URL (what a page does to make setup=)
  encode(o) { return TaskSetup.enc(JSON.stringify(o)); },
};

class TaskRules {
  // the words a task may use for a kind of part (allow=), and the bench's own names for them
  static KINDS = { battery: 'battery', ac: 'ac', acsource: 'ac', resistor: 'resistor', capacitor: 'cap', cap: 'cap', inductor: 'ind', ind: 'ind',
    switch: 'switch', switch2: 'swdt', swdt: 'swdt', voltmeter: 'volt', volt: 'volt', ammeter: 'amm', amm: 'amm', ground: 'ground' };
  static LOOKS = ['values', 'undo', 'clock', 'graphs', 'current', 'tidy'];
  static NO = 'That is fixed for this task.';
  constructor(p, circuit) { p = p || {}; this.words = new Set(); this.ids = new Set(); this.fields = new Set();
    for (const w of p.lock || []) { const m = /^(\d+)(?:\.(\w+))?$/.exec(w); if (m) { if (m[2]) this.fields.add((+m[1]) + '.' + m[2]); else this.ids.add(+m[1]); } else this.words.add(w); }
    // (allow= present but empty, or allow=none: nothing may be added; unknown words are ignored)
    this.allow = p.allow == null ? null : new Set(p.allow.map((k) => TaskRules.KINDS[k]).filter(Boolean));
    this.setupIds = new Set(circuit ? circuit.parts.map((e) => e.id) : []);
    this.hidden = new Set((p.hide || []).filter((k) => TaskRules.LOOKS.includes(k)));
    this.shown = new Set((p.show || []).filter((k) => TaskRules.LOOKS.includes(k) && !this.hidden.has(k))); }
  get all() { return this.words.has('all'); }
  get viewLocked() { return this.words.has('view'); }
  hides(look) { return this.hidden.has(look); }
  shows(look) { return this.shown.has(look); }
  // a part that was in the set-up (wires are not parts: the wiring is one thing, see canWire)
  setup(el) { return !!el && !el.isWire && this.setupIds.has(el.id); }
  whole(el) { return this.setup(el) && this.ids.has(el.id); }
  field(el, f) { return this.fields.has(el.id + '.' + f); }
  // a typed setting of a part: 'value', 'ri' (a battery's internal resistance), 'freq' (an AC source's frequency)
  canEdit(el, key) { if (!this.setup(el)) return true; return !(this.whole(el) || this.field(el, key) || this.words.has('values') || this.all); }
  // where it lies, which way round, which way it faces (drag, arrow keys, turn, flip)
  canMove(el) { if (!el) return false; if (el.isWire) return this.canWire(); if (!this.setup(el)) return true; return !(this.whole(el) || this.field(el, 'layout') || this.words.has('layout') || this.all); }
  canRemove(el) { if (!el) return false; if (el.isWire) return this.canWire(); if (!this.setup(el)) return true; return !(this.whole(el) || this.words.has('remove') || this.all); }
  // throwing a switch is free unless the task says so (`all` leaves switches free: a task is often "close it and watch")
  canSwitch(el) { if (!this.setup(el)) return true; return !(this.whole(el) || this.field(el, 'switch') || this.words.has('switches')); }
  canWire() { return !(this.words.has('wiring') || this.all); }
  canAdd(type) { return !this.allow || this.allow.has(type); }
  // What the wiring joins, for the parts of the set-up: for each of their terminals, which of the others it is wired to.
  // (Where a wire runs is not wiring: a part moved with its wires following it is wired as before.)
  static wiring(c, ids) { return c.netSignature(null).map((l) => l.filter((t) => ids.has(+t.split(':')[0]))).filter((l) => l.length).map((l) => l.join(',')).sort().join(' | '); }
  // Is the circuit `now` allowed, given the task's set-up `base`? The catch-all behind every change, whatever made it.
  lawful(base, now) {
    for (const e of base.parts) { const f = now.byId(e.id);
      if (!f || f.isWire) { if (!this.canRemove(e)) return false; continue; }
      if (f.type !== e.type) return false;
      if (f.encodeGeom() !== e.encodeGeom() && !this.canMove(e)) return false;
      if (e.info.isSwitch) { if ((f.value > 0.5) !== (e.value > 0.5) && !this.canSwitch(e)) return false; }
      else if (e.info.hasValue && Math.abs(f.value - e.value) > 1e-12 && !this.canEdit(e, 'value')) return false;
      for (const k of ['ri', 'freq']) if (k in e && Math.abs(f[k] - e[k]) > 1e-12 && !this.canEdit(e, k)) return false; }
    for (const f of now.parts) if (!this.setupIds.has(f.id) && !this.canAdd(f.type)) return false;
    if (!this.canWire() && TaskRules.wiring(base, this.setupIds) !== TaskRules.wiring(now, this.setupIds)) return false;
    return true; }
}

// ---- what a goal test needs that the bench does not show ----
const TaskPhysics = {
  // The resistance the rest of the circuit presents between the two terminals of `el`, with `el` taken out, every
  // source turned down to zero (a battery leaves its internal resistance), capacitors open and inductors as plain
  // wire, as they are once everything has settled. Switches as they are now. Infinity: no path at all; null: no
  // answer (sources that clash).
  rth(circuit, el) { const c = new Circuit(circuit.NC, circuit.NR);
    c.elements = circuit.elements.filter((e) => e !== el).map((e) => { const x = e.clone(); if (x instanceof Battery) x.value = 0; if (x instanceof AcSource) x.idle = true; return x; });
    const t = new Battery(el.a, el.b, 1); t.value = 1; t.ri = 0; t.id = -1; c.elements.push(t);
    const sol = Solver.solve(c, { mode: 'dc', dt: 1, t: 0 }, { flows: false });
    if (sol.shorted) return 0; if (sol.clash) return 0;
    const I = sol.branchI.get(-1); if (!isFinite(I)) return null; return Math.abs(I) < 1e-12 ? Infinity : 1 / I; },
  // the voltage across each capacitor and the current in each inductor once everything has settled (null: no answer)
  settled(circuit) { const sol = Solver.solve(circuit, { mode: 'dc', dt: 1, t: 0 }), out = new Map();
    for (const e of circuit.parts) { if (e instanceof Capacitor) { const v = sol.drop(e.a, e.b); out.set(e.id, isFinite(v) ? v : null); }
      else if (e instanceof Inductor) { const f = sol.flows.get(e.id); out.set(e.id, sol.solved && isFinite(f) ? f : null); } }
    return out; },
};

// ---- the state summary (plain JSON, for goal tests; see README "Task mode") ----
const BenchSummary = {
  // six significant figures, and no -0 or 1e-17 crumbs; null for no number
  n(x) { return x == null || !isFinite(x) ? null : Math.abs(x) < 1e-12 ? 0 : Number(x.toPrecision(6)); },
  KIND: { battery: 'battery', ac: 'ac', resistor: 'resistor', cap: 'capacitor', ind: 'inductor', switch: 'switch', swdt: 'switch2', volt: 'voltmeter', amm: 'ammeter', ground: 'ground' },
  // a part's setting in SI: ohms, farads (the bench is set in mF), henries, volts
  si(e) { return e instanceof Capacitor ? e.farads : e.info.hasValue ? e.value : null; },
  // the terminals through which a part carries current (a 2-position switch: its pole and the throw it is on)
  conducting(e) { if (e instanceof Voltmeter || e instanceof Ground) return []; if (e instanceof Switch) return e.closed ? [e.a, e.b] : []; if (e instanceof ThrowSwitch) return [e.a, e.live]; return e.terminals().map((t) => t.p); },
  // Electrical nodes: grid points joined by wire, by a part that is a piece of wire (an ammeter) or by a closed
  // switch. Named n1, n2, ... in the order the parts (by id) and their terminals first reach them, so the names
  // depend on how the circuit is connected, not on where anything sits.
  nodes(c) { const parent = new Map(), find = (x) => { let p = parent.get(x); if (p === undefined) { parent.set(x, x); return x; } if (p === x) return x; p = find(p); parent.set(x, p); return p; };
    for (const e of c.elements) { for (const t of e.terminals()) find(P.key(t.p)); for (const [p, q] of e.shorts('tran')) parent.set(find(P.key(p)), find(P.key(q))); }
    const name = new Map(), parts = c.parts.slice().sort((x, y) => x.id - y.id);
    for (const e of parts) for (const t of e.terminals()) { const r = find(P.key(t.p)); if (!name.has(r)) name.set(r, 'n' + (name.size + 1)); }
    return { of: (p) => name.get(find(P.key(p))), names: [...name.values()], parts }; },
  part(e, L, N) { const n = BenchSummary.n, o = { id: e.id, kind: BenchSummary.KIND[e.type] || e.type, label: (L.get(e.id) || {}).text || '', tex: (L.get(e.id) || {}).tex || '' };
    if (e.info.hasValue) o.value = n(BenchSummary.si(e));
    if (e instanceof Battery) o.ri = n(e.ri);
    if (e instanceof AcSource) o.freq = n(e.freq);
    if (e instanceof Switch) o.closed = e.closed;
    if (e instanceof ThrowSwitch) o.position = e.position;
    if (e instanceof Meter) o.graph = !!e.graph;
    o.terminals = e.terminalFields(); o.nodes = e.terminals().map((t) => N.of(t.p)); o.wired = !!N.c.wired(e);
    return o; },
  // what each part is doing at the clock's time now (see README for the signs)
  live(e, b, rth, fin) { const n = BenchSummary.n, sol = b.sol, o = { id: e.id }; if (!sol) return o;
    if (e instanceof Meter) { const r = e.reading(sol); o.reading = r.err ? null : n(r.dV != null ? r.dV : r.I); return o; }
    if (e instanceof Ground) return o;
    const m = sol.measure(e); o.dV = n(m.dV); o.i = n(e instanceof Battery || e instanceof AcSource ? m.I : sol.current(e)); o.V = n(Math.abs(m.dV)); o.I = n(Math.abs(o.i));
    if (e instanceof Resistor) o.P = n(m.I * m.I * e.value);
    if (e instanceof Battery) { o.P = n(m.dV * m.I); o.Rload = n(rth(e)); }
    if (e instanceof Capacitor) { const R = rth(e); o.Q = n(e.farads * e.vc); o.U = n(0.5 * e.farads * e.vc * e.vc); o.R = n(R); o.tau = R != null && isFinite(R) && R > 0 ? n(R * e.farads) : null; o.Vfinal = n(fin.get(e.id)); }
    if (e instanceof Inductor) { const R = rth(e); o.U = n(0.5 * e.henries * m.I * m.I); o.R = n(R); o.tau = R != null && isFinite(R) && R > 0 ? n(e.henries / R) : null; o.Ifinal = n(fin.get(e.id)); }
    return o; },
  // what has changed since the set-up: "id.setting" keys ("3.value", "3.layout", "5.switch", "4.added", "2.removed",
  // and "wiring" when anything is wired differently)
  changes(base, c) { const keys = [], ids = new Set(), add = (id, k) => { keys.push(id + '.' + k); ids.add(id); };
    for (const e of base.parts) { const f = c.byId(e.id); if (!f || f.isWire || f.type !== e.type) { add(e.id, 'removed'); continue; }
      if (f.encodeGeom() !== e.encodeGeom()) add(e.id, 'layout');
      if (e.info.isSwitch) { if ((f.value > 0.5) !== (e.value > 0.5)) add(e.id, 'switch'); } else if (e.info.hasValue && Math.abs(f.value - e.value) > 1e-12) add(e.id, 'value');
      for (const k of ['ri', 'freq']) if (k in e && Math.abs(f[k] - e[k]) > 1e-12) add(e.id, k); }
    const had = new Set(base.parts.map((e) => e.id)); for (const f of c.parts) if (!had.has(f.id)) add(f.id, 'added');
    const sig = (x) => x.netSignature(null).map((l) => l.join(',')).sort().join(' | '), wiring = sig(base) !== sig(c); if (wiring) keys.push('wiring');
    return { count: ids.size + (wiring ? 1 : 0), ids: [...ids], keys }; },
  of(b) { const c = b.circuit, n = BenchSummary.n, L = c.labels(), N = BenchSummary.nodes(c); N.c = c;
    const base = b.task ? b.task.base : c, cache = new Map(), rth = (e) => { if (!cache.has(e.id)) cache.set(e.id, TaskPhysics.rth(c, e)); return cache.get(e.id); };
    const fin = c.reactive ? TaskPhysics.settled(c) : new Map(), sol = b.sol;
    const parts = N.parts.map((e) => BenchSummary.part(e, L, N));
    // each node: the parts that carry current into or out of it (a shorted part -- both ends on one node -- and a
    // piece of wire such as an ammeter or a closed switch belong to no node's list), and its potential if grounded
    const nodes = N.names.map((id) => ({ id, parts: [], ground: false, V: null }));
    const at = (id) => nodes.find((x) => x.id === id);
    for (const e of N.parts) { if (e instanceof Ground) { const x = at(N.of(e.a)); if (x) x.ground = true; continue; }
      const ns = [...new Set(BenchSummary.conducting(e).map((p) => N.of(p)))]; if (ns.length > 1) for (const k of ns) at(k).parts.push(e.id); }
    if (sol) for (const e of N.parts) for (const t of e.terminals()) { const x = at(N.of(t.p)), v = sol.potential(t.p); if (x && x.V == null && isFinite(v)) x.V = n(v); }
    const sources = N.parts.filter((e) => e instanceof Battery || e instanceof AcSource);
    const derived = { solved: !!(sol && sol.solved), short: !!(sol && sol.shorted), clash: !!(sol && sol.clash), nodes, parts: N.parts.map((e) => BenchSummary.live(e, b, rth, fin)),
      Req: sources.length === 1 && sources[0] instanceof Battery ? n(rth(sources[0])) : null };
    const sim = b.sim, ev = b.task ? b.task.events : [];
    return { lab: 'circuit-lab', v: 1, parts, derived,
      run: { running: !!sim.running, timed: !!sim.timed, t: n(sim.shown), events: ev.slice(-20) },
      changed: BenchSummary.changes(base, c) }; },
};
