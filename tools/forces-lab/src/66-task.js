// =====================================================================
// Task mode -- Forces Bench as the bench for a graded task (docs/BENCH-TASKS.md, protocol version 1).
// The bench never grades: it opens set up for the task, lets the student change only what the task
// allows, and tells the page around it what is on the bench. The page decides whether the goal is met.
//
//   ?task=1                 task mode (without it nothing in this file is used)
//   &setup=<code>           the starting set-up: base64url of JSON, either the share-link form (Scene.encode)
//                           or the plain form { els: [...], opts, view, graph, axis } (see README)
//   &allow=a,b              the only things the student may add (Add-menu keys); allow= or allow=none: nothing
//   &lock=a,b               words (gravity, mass, friction, velocity, size, layout, remove, view, all),
//                           part ids (3) or one setting of a part (3.angle)
//   &show=a,b / &hide=a,b   forces, values, graphs, fbd, grid, components, trails, tools, undo, clock, motion
//
// TaskParams reads the address, TaskSetup reads a setup code, TaskRules says what may change,
// BenchSummary writes the state summary the page's goal tests read.
// =====================================================================
const TaskParams = {
  read(search) { const none = { on: false, setup: null, allow: null, lock: [], show: [], hide: [] };
    let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return none; }
    const list = (k) => (q.has(k) ? String(q.get(k)).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) : null);
    return { on: /^(1|true|yes)$/i.test(q.get('task') || ''), setup: q.get('setup'), allow: list('allow'), lock: list('lock') || [], show: list('show') || [], hide: list('hide') || [] }; },
};

const TaskSetup = {
  GRAPHS: ['motion', 'forces', 'energy'],
  // a setup code -> { scene, view, graph, axis }, or null for nonsense (never an error)
  read(code) { if (typeof code !== 'string' || !code || code.length > 20000) return null; let o;
    try { o = JSON.parse(decodeURIComponent(escape(Scene.unb64(code.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; }
    if (!o || typeof o !== 'object') return null;
    const els = Array.isArray(o.e) ? o.e.map((e) => Scene.unpack(e)).filter(Boolean) : Array.isArray(o.els) ? o.els : null; if (!els) return null;
    const scene = Scene.from({ els, opts: o.o || o.opts }); if (scene.isEmpty) return null;
    const v = o.view, box = v && ['x0', 'y0', 'x1', 'y1'].every((k) => isFinite(Number(v[k]))) && v.x1 > v.x0 && v.y1 > v.y0 ? { x0: +v.x0, y0: +v.y0, x1: +v.x1, y1: +v.y1 } : null;
    const graph = o.graph === null || o.graph === 'off' ? null : TaskSetup.GRAPHS.includes(o.graph) ? o.graph : undefined;
    // (lift: the block `person` rides in an elevator, drawn around it; the clock stops at `stop` s; |v| under `rest` counts as at rest)
    const l = o.lift, id = (k) => (l && scene.els.some((e) => e.id === Number(l[k]) && e instanceof Block) ? Number(l[k]) : 0), lift = id('person') ? { person: id('person'), floor: id('floor'), stop: Number(l.stop) > 0 ? Number(l.stop) : 0, rest: Number(l.rest) > 0 ? Number(l.rest) : 0.02 } : null;
    return { scene, view: box, lift, graph, axis: ['x', 'y', 's'].includes(o.axis) ? o.axis : undefined }; },
  // the plain form, packed for a URL (what a page does to make setup=)
  encode(o) { const txt = JSON.stringify(o); return Scene.b64(unescape(encodeURIComponent(txt))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
};

class TaskRules {
  // what each lock word fixes, by element type ('*': every type)
  static WORDS = { mass: { block: ['mass'] }, friction: { '*': ['muS', 'muK'] }, velocity: { block: ['vx', 'vy'] },
    size: { block: ['w', 'h'], surface: ['length'], pulley: ['r'] }, layout: { '*': ['x', 'y'], surface: ['angle', 'length'], block: ['angle'], pulley: ['r'] } };
  static LOOKS = ['forces', 'values', 'graphs', 'fbd', 'grid', 'components', 'trails', 'tools', 'undo', 'clock', 'motion'];
  static NO = 'That is fixed for this task.';
  constructor(p, setup) { p = p || {}; this.words = new Set(); this.ids = new Set(); this.fields = new Set();
    // (setting names are matched without regard to case: the address is read in lower case, and the keys are muS, muK, vx ...)
    for (const w of p.lock || []) { const m = /^(\d+)(?:\.(\w+))?$/.exec(w); if (m) { if (m[2]) this.fields.add((+m[1]) + '.' + m[2].toLowerCase()); else this.ids.add(+m[1]); } else this.words.add(w.toLowerCase()); }
    // (allow= present but empty, or allow=none: nothing may be added)
    this.allow = p.allow == null ? null : new Set(p.allow.filter((k) => ADD_MENU.some((m) => m.key === k)));
    this.setupIds = new Set(setup ? setup.els.map((e) => e.id) : []);
    this.hidden = new Set((p.hide || []).filter((k) => TaskRules.LOOKS.includes(k)));
    this.shown = new Set((p.show || []).filter((k) => TaskRules.LOOKS.includes(k) && !this.hidden.has(k))); }
  get all() { return this.words.has('all'); }
  get viewLocked() { return this.words.has('view'); }
  get gLocked() { return this.words.has('gravity') || this.all; }
  hides(look) { return this.hidden.has(look); }
  shows(look) { return this.shown.has(look); }
  // Locks bind only the parts the task starts with: a part the student adds (allow=) is theirs to change and remove.
  // (Bench-wide words, gravity and view, still hold for everything.)
  own(el) { return !!el && this.setupIds.has(el.id); }
  // the first id a part the student adds may take (never one of the set-up's, even after that part is deleted)
  get nextFree() { return Math.max(0, ...this.setupIds) + 1; }
  // a part of the set-up that may not change at all
  whole(el) { return this.own(el) && (this.ids.has(el.id) || this.all); }
  canEdit(el, key) { if (key === 'g') return !this.gLocked; if (!el || !this.own(el)) return true; if (this.whole(el) || this.fields.has(el.id + '.' + String(key).toLowerCase())) return false;
    for (const w of this.words) { const map = TaskRules.WORDS[w]; if (map && [...(map[el.type] || []), ...(map['*'] || [])].includes(key)) return false; }
    return true; }
  canMove(el) { return this.canEdit(el, 'x') && this.canEdit(el, 'y'); }
  canRemove(el) { return !this.whole(el) && !(this.words.has('remove') && this.own(el)); }
  canAdd(key) { return !this.allow || this.allow.has(key); }
  // may this element be added? (a surface is one thing however it is turned)
  canAddEl(el) { if (!this.allow) return true; if (el instanceof Surface) return ['floor', 'ramp', 'wall', 'ceiling'].some((k) => this.allow.has(k)); return this.allow.has(el.type); }
  // Is the change from scene `a` to scene `b` allowed? The catch-all behind every edit, whatever made it.
  lawful(a, b) {
    if (Math.abs(a.opts.g - b.opts.g) > 1e-12 && !this.canEdit(null, 'g')) return false;
    for (const e of a.els) { const f = b.get(e.id); if (!f) { if (!this.canRemove(e)) return false; continue; }
      if (f.type !== e.type) return false;
      for (const s of e.specs()) if (JSON.stringify(e[s.key]) !== JSON.stringify(f[s.key]) && !this.canEdit(e, s.key)) return false; }
    for (const f of b.els) if (!a.get(f.id) && !this.canAddEl(f)) return false;
    return true; }
}

// ---- the state summary (plain JSON, for goal tests; see README "Task mode") ----
const BenchSummary = {
  // six significant figures, and no -0 or 1e-17 crumbs
  n(x) { return !isFinite(x) ? null : Math.abs(x) < 1e-9 ? 0 : Number(x.toPrecision(6)); },
  v(p) { return { x: BenchSummary.n(p.x), y: BenchSummary.n(p.y) }; },
  KIND: { weight: 'gravity', normal: 'normal', static: 'static', kinetic: 'kinetic', tension: 'tension', spring: 'spring', applied: 'applied' },
  SYM: { weight: 'F_G', normal: 'F_N', static: 'f_s', kinetic: 'f_k', tension: 'F_T', spring: 'F_sp', applied: 'F' },
  part(e, L) { const n = BenchSummary.n, v = BenchSummary.v, o = { id: e.id, kind: e.type, label: L.get(e.id) || e.name };
    if (e instanceof Block) Object.assign(o, { mass: n(e.mass), r0: v(e.pos), v0: v({ x: e.vx, y: e.vy }), w: n(e.w), h: n(e.h), tilt: n(e.angle), muS: n(e.muS), muK: n(e.muK) });
    else if (e instanceof Surface) Object.assign(o, { sort: e.kind.toLowerCase(), a: v(e.a), b: v(e.b), angle: n(e.angle), slope: n(e.slope), length: n(e.length), muS: n(e.muS), muK: n(e.muK) });
    else if (e instanceof Pulley) Object.assign(o, { r0: v(e.pos), radius: n(e.r) });
    else if (e instanceof Anchor) Object.assign(o, { r0: v(e.pos) });
    else if (e instanceof Rope) Object.assign(o, { from: e.from, to: e.to, via: e.via.slice(), slack: n(e.slack) });
    else if (e instanceof Spring) Object.assign(o, { from: e.from, to: e.to, k: n(e.k), rest: n(e.rest) });
    else if (e instanceof Push) Object.assign(o, { on: e.on, F: n(e.F), angle: n(e.angle), rate: n(e.rate), vec: v(e.force) });
    return o; },
  body(w, x, L) { const n = BenchSummary.n, v = BenchSummary.v, a = w.accel(x.id), list = [];
    // (one entry per kind of force and agent, as the panel lists them)
    for (const f of w.forcesOn(x.id)) { const by = f.by ? f.by.id : null, e = list.find((y) => y.k === f.kind && y.by === by); if (e) e.F = V.add(e.F, f.F); else list.push({ k: f.kind, by, F: { ...f.F } }); }
    const contacts = []; for (const c of w.sol.contacts) { const other = c.i === x ? (c.j ? c.j.id : c.by.id) : c.j === x ? c.i.id : null; if (other == null) continue;
      const slip = V.dot(w.rel(c, (b) => b.v), c.t); contacts.push({ with: other, sliding: c.mode === 'slide', slip: n(Math.abs(slip)) }); }
    return { id: x.id, label: L.get(x.id), mass: n(x.m), gone: !!x.gone, r: v(x.p), v: v(x.v), speed: n(V.len(x.v)), a: v(a), net: v(V.mul(a, x.m)),
      forces: list.map((f) => ({ kind: BenchSummary.KIND[f.k] || f.k, sym: BenchSummary.SYM[f.k] || '?', by: f.by, F: v(f.F), mag: n(V.len(f.F)), angle: n(V.len(f.F) > 1e-9 ? Angle.wrap(Angle.of(f.F)) : 0) })), contacts }; },
  // what has changed since the set-up: ids, and "id.setting" keys ("3.F", "4.added", "2.removed", "g")
  changes(base, scene) { const A = new Map(base.els.map((e) => [e.id, e])), now = scene.toJSON(), B = new Map(now.els.map((e) => [e.id, e])), keys = [], ids = new Set();
    for (const [id, a] of A) { const b = B.get(id); if (!b) { keys.push(id + '.removed'); ids.add(id); continue; }
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) { keys.push(id + '.' + k); ids.add(id); } }
    for (const id of B.keys()) if (!A.has(id)) { keys.push(id + '.added'); ids.add(id); }
    const g = Math.abs(((base.opts && base.opts.g) || Scene.OPTS.g) - scene.opts.g) > 1e-12; if (g) keys.push('g');
    return { count: ids.size + (g ? 1 : 0), ids: [...ids], keys }; },
  of(b) { const sc = b.scene, w = b.world, L = sc.labels(), n = BenchSummary.n, e = w.energy();
    const base = b.task ? b.task.base : sc.toJSON();
    return { lab: 'forces-lab', v: 1, g: n(sc.opts.g),
      parts: sc.els.map((el) => BenchSummary.part(el, L)),
      derived: { bodies: w.bodies.map((x) => BenchSummary.body(w, x, L)), ropes: w.sol.ropes.map((r) => ({ id: r.rope.id, T: n(r.T), taut: !!r.taut })),
        springs: w.springs.map((s) => { const pa = w.posOf(s.from), pb = w.posOf(s.to), x = pa && pb ? V.dist(pa, pb) - s.rest : 0; return { id: s.id, stretch: n(x), F: n(s.k * x) }; }),
        energy: { K: n(e.K), Ug: n(e.Ug), Us: n(e.Us), Eth: n(Math.max(0, w.E0 + w.W - e.E)), W: n(w.W) } },
      run: { running: !!b.playing, t: n(w.t), ended: !!w.stopped, why: w.stopped ? w.stopped.why : null, events: w.events.slice(-20).map((x) => ({ t: n(x.t), id: x.id, what: x.text })) },
      changed: BenchSummary.changes(base, sc) }; },
};
