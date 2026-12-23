// =====================================================================
// ShareLink, Task and Summary -- the bench as a URL, the bench task
// protocol (version 1, docs/BENCH-TASKS.md), and the state summary a
// task page tests goals against.
//
//   ?setup=<base64url JSON>   a bench (Scene.toJSON(); the same format as presets and undo)
//   ?preset=<key>             one of PRESETS
//   &values=0                 open with the numbers hidden (the Values switch off)
//   &cover=flux               a kind of number (E V F U dV W flux Q) shown as "?" until the student presses "Show the flux"
//   &snap=0.1                 the step of the Snap grid in cm (0.5 without it, 0.1 in a task); snap=0 opens with Snap off
//   &task=1 &allow= &lock= &show= &hide=     see Task
// =====================================================================
const ShareLink = {
  COVER: { E: 'the field', V: 'the potential', F: 'the forces', U: 'the energy', dV: 'the voltage', W: 'the work', flux: 'the flux', Q: 'the charge on the metal' },
  url(scene, values) { const p = new URLSearchParams(); p.set('setup', scene.encode()); if (values === false) p.set('values', '0');
    const loc = typeof location !== 'undefined' ? location : { origin: '', pathname: '' }; return (loc.origin || '') + loc.pathname + '?' + p.toString(); },
  read(search) { const none = { setup: null, preset: null, values: true, cover: [], snap: null }; try { const q = new URLSearchParams(search == null ? location.search : search), v = q.get('values');
      return { setup: q.get('setup') || q.get('lab'), preset: q.get('preset'), values: !(v === '0' || v === 'false'), cover: (q.get('cover') || '').split(',').map((s) => s.trim()).filter((s) => ShareLink.COVER[s]), snap: /^\d*\.?\d+$/.test(q.get('snap') || '') ? Math.min(5, +q.get('snap')) : null }; } catch (e) { return none; } },
};

// A task: what the page around the bench allows. Unknown words are ignored, never an error.
//   allow=  part kinds the palette offers: charge probe volt rod ring plates uniform conductor insulator gauss
//           (allow= with nothing, or allow=none: nothing may be added)
//   lock=   part ids (q1, P), one setting of one part (q1.q, P.x, rod1.ang), or the words
//             all (every part as set up), add (nothing new), remove (no part of the set-up may be deleted),
//             layout (where the set-up's parts are, and their angles and sizes), charge (the set-up's charges,
//             charge densities, test charge, E₀ and grounding), view (no zoom, pan, orbit or 2D/3D), layers,
//             values, unit
//   show= / hide=   layers: forces tip vectors field grid lines vmap equip axes;
//                   read-outs: values (every number), E V F U dV W flux Q (one kind of number), presets share
// Locks bind only the parts the task starts with: a part the student adds is theirs to change and remove.
class Task {
  static WORDS = { layout: ['x', 'y', 'z', 'ax', 'ay', 'az', 'bx', 'by', 'bz', 'ang', 'L', 'R', 'd'], charge: ['q', 'q0', 'Q', 'sigma', 'E', 'ground'] };
  static NO = 'That is fixed for this task.';
  static none() { return Object.assign(new Task(), { on: false, allow: null, lock: new Set(), fields: new Set(), show: new Set(), hide: new Set(), setup: null, setupIds: new Set() }); }
  static read(search) { const t = Task.none(); let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return t; }
    const list = (k) => (q.get(k) || '').split(',').map((s) => s.trim()).filter(Boolean);
    t.on = /^(1|true|yes)$/i.test(q.get('task') || ''); const kinds = new Set(ADD_MENU.map((m) => m.key)); if (q.get('allow') != null) t.allow = new Set(list('allow').map((k) => k.toLowerCase()).filter((k) => kinds.has(k)));
    for (const w of list('lock')) { const m = /^([A-Za-z][\w-]{0,15})\.(\w+)$/.exec(w); if (m) t.fields.add(m[1] + '.' + m[2]); else t.lock.add(/^[a-z]+$/i.test(w) && Task.KNOWN.includes(w.toLowerCase()) ? w.toLowerCase() : w); }
    for (const w of list('show')) t.show.add(w); for (const w of list('hide')) t.hide.add(w);
    t.setup = q.get('setup'); if (t.on) { t.hide.add('presets'); t.hide.add('share'); } return t; }
  static KNOWN = ['all', 'add', 'remove', 'layout', 'charge', 'view', 'layers', 'values', 'unit'];
  // does anything in this task limit what the student may do to the parts? (no: the catch-all has nothing to check)
  get limits() { return this.lock.size > 0 || this.fields.size > 0 || this.allow != null; }
  own(p) { return !!p && this.setupIds.has(p.id); }
  // a part of the set-up that may not change at all
  whole(p) { return this.own(p) && (this.lock.has(p.id) || this.lock.has('all')); }
  canEdit(p, key) { if (!p || !this.own(p)) return true; if (this.whole(p) || this.fields.has(p.id + '.' + key)) return false;
    for (const w of ['layout', 'charge']) if (this.lock.has(w) && Task.WORDS[w].includes(key)) return false; return true; }
  canRemove(p) { return !this.whole(p) && !(this.lock.has('remove') && this.own(p)); }
  // (an Add-menu key is the kind of part it makes)
  canAddKind(kind) { return !this.lock.has('add') && (!this.allow || this.allow.has(kind)); }
  // Is the bench `b` (Scene JSON) allowed, starting from the task's set-up `a` (Scene JSON)? The catch-all behind every
  // change, whatever made it, and the test a saved set-up sent by the page must pass.
  lawful(a, b) { const A = new Map(a.parts.map((p) => [p.id, p])), B = new Map(b.parts.map((p) => [p.id, p])), as = (o) => ({ id: o.id, kind: o.k });
    if (this.lock.has('unit') && a.unit !== b.unit) return false;
    if (this.lock.has('view') && ((a.view && a.view.mode) || '2d') !== ((b.view && b.view.mode) || '2d')) return false;
    for (const [id, p] of A) { const q = B.get(id); if (!q) { if (!this.canRemove(as(p))) return false; continue; } if (q.k !== p.k) return false;
      for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) if (k !== 'k' && k !== 'id' && JSON.stringify(p[k]) !== JSON.stringify(q[k]) && !this.canEdit(as(p), k)) return false; }
    for (const [id, q] of B) if (!A.has(id) && !this.canAddKind(q.k)) return false;
    return true; }
}

// The state summary: small, plain JSON, SI units, rounded to 6 significant figures; ids never change between messages.
const Summary = {
  r: (x) => (typeof x === 'number' ? (isFinite(x) ? Number(x.toPrecision(6)) : null) : x),
  // (angle: in the page, from +x; elevation: above the page, for a vector with a z part)
  vec(v) { const z = v.z || 0, o = { x: Summary.r(v.x), y: Summary.r(v.y), z: Summary.r(z), mag: Summary.r(Math.hypot(v.x, v.y, z)), angle: Summary.r(Math.atan2(v.y, v.x) * 180 / Math.PI) }; if (z) o.elevation = Summary.r(Math.atan2(z, Math.hypot(v.x, v.y)) * 180 / Math.PI); return o; },
  state(b) { const sc = b.scene, f = b.field, r = Summary.r, parts = [], derived = { forces: {}, conductors: {} };
    for (const p of sc.parts) { const o = { kind: p.kind, id: p.id, label: sc.label(p) };
      if (p.kind === 'charge') Object.assign(o, { x: r(p.x), y: r(p.y), z: r(p.z || 0), q: r(p.q) });
      else if (p.kind === 'probe') Object.assign(o, { x: r(p.x), y: r(p.y), z: r(p.z || 0), q0: r(p.q0) });
      else if (p.kind === 'volt') Object.assign(o, { A: { x: r(p.ax), y: r(p.ay), z: r(p.az) }, B: { x: r(p.bx), y: r(p.by), z: r(p.bz) } });
      else if (p.kind === 'rod') Object.assign(o, { x: r(p.x), y: r(p.y), L: r(p.L), angle: r(p.ang), Q: r(p.Q) });
      else if (p.kind === 'ring') Object.assign(o, { x: r(p.x), y: r(p.y), R: r(p.R), axisAngle: r(p.ang), Q: r(p.Q) });
      else if (p.kind === 'plates') Object.assign(o, { x: r(p.x), y: r(p.y), L: r(p.L), d: p.n === 2 ? r(p.d) : null, sigma: r(p.sigma), plates: p.n, fieldAngle: r(p.ang) });
      else if (p.kind === 'uniform') Object.assign(o, { E: r(p.E), angle: r(p.ang) });
      else if (p.isBody) Object.assign(o, { x: r(p.x), y: r(p.y), size: r(p.R), shape: p.shape }, p.kind === 'conductor' ? { Q: r(p.Q), cavity: !!p.cav, grounded: !!p.ground } : p.kind === 'insulator' ? { Q: r(p.Q) } : {});
      parts.push(o); }
    const P = sc.probe; if (P) { const fa = b.fieldAt(P.x, P.y, P.z), E = fa.E, V0 = f.V(P.x, P.y, P.z); derived.P = { E: Summary.vec(E), V: r(V0), F: Summary.vec(V.mul(E, P.q0)), inMetal: fa.inMetal,
      parts: fa.parts.map((c) => ({ id: c.id, E: Summary.vec(c.E) })) }; }
    for (const c of sc.charges) { const F = f.forceOn(c.id); if (F) derived.forces[c.id] = { net: Summary.vec(F.net), parts: F.parts.map((x) => ({ from: x.id, F: Summary.vec(x.F) })) }; }
    const U = f.energy(); derived.energy = { pairs: r(U.pairs), withSpreadCharge: U.ext == null ? null : r(U.pairs + U.ext), note: U.cond ? 'not counting the energy of induced charge on conductors' : '' };
    const vm = sc.volt; if (vm) { const VA = f.V(vm.ax, vm.ay, vm.az), VB = f.V(vm.bx, vm.by, vm.bz), q0 = P ? P.q0 : null; derived.voltmeter = { VA: r(VA), VB: r(VB), dV: r(VB - VA), W: q0 == null ? null : r(q0 * (VB - VA)) }; }
    for (const c of f.conds) derived.conductors[c.id] = { V: r(c.V), Q: r(c.Qnet), Qouter: r(c.wallQ[0]), Qcavity: c.wallQ.length > 1 ? r(c.wallQ[1]) : null };
    const g = sc.ofKind('gauss')[0]; if (g) { const phi = f.flux(g), q = f.enclosed(g); derived.gauss = { id: g.id, flux: r(phi), Qenc: r(q), QencOverEps0: r(q / PHYS.EPS0) }; }
    return { lab: 'electrostatics-lab', v: 1, parts, derived, view: { mode: sc.opts.mode || '2d' }, run: { running: false, t: 0, ended: false }, changed: Summary.changes(b.base ? JSON.parse(b.base) : sc.toJSON(), sc.toJSON()), unit: sc.opts.unit, values: b.values }; },
  // what has changed since the set-up (Scene JSON both): part ids, and "id.setting" keys ("q1.x", "q3.added", "q2.removed", "unit");
  // a part moved away and back again has not changed
  changes(base, now) { const A = new Map(base.parts.map((p) => [p.id, p])), B = new Map(now.parts.map((p) => [p.id, p])), keys = [], ids = new Set();
    for (const [id, a] of A) { const q = B.get(id); if (!q) { keys.push(id + '.removed'); ids.add(id); continue; }
      for (const k of new Set([...Object.keys(a), ...Object.keys(q)])) if (JSON.stringify(a[k]) !== JSON.stringify(q[k])) { keys.push(id + '.' + k); ids.add(id); } }
    for (const id of B.keys()) if (!A.has(id)) { keys.push(id + '.added'); ids.add(id); }
    const unit = base.unit !== now.unit; if (unit) keys.push('unit');
    return { ids: [...ids], keys, count: ids.size + (unit ? 1 : 0) }; },
};

// postMessage between the bench and the page around it (only in task mode, and only inside a frame).
// To the parent: ready, size, state { state, setup }, event. From the parent, and only from it: get, reset, load
// (run and pause are ignored: nothing runs on this bench).
class Bridge {
  constructor(app, lab) { this.app = app; this.lab = lab; this.framed = (() => { try { return typeof window !== 'undefined' && !!window.parent && window.parent !== window; } catch (e) { return false; } })(); this.last = ''; this.timer = null; this.at = 0; }
  get live() { return this.framed && !!this.app.bench.task.on; }
  send(msg) { if (!this.live) return; try { window.parent.postMessage({ source: 'bench', v: 1, lab: this.lab, ...msg }, '*'); } catch (e) {} }
  start() { if (typeof window === 'undefined' || !this.live) return;
    this.onMsg = (e) => { const d = e.data; if (e.source !== window.parent || !d || typeof d !== 'object' || d.source !== 'task' || d.v !== 1) return; const b = this.app.bench;
      if (d.type === 'get') { this.state(true); return; }
      if (d.type === 'reset') b.resetTask(); else if (d.type === 'load') { if (!b.loadTask(d.setup)) { this.state(true); return; } } else return;
      this.app.refresh(); this.state(true); };
    window.addEventListener('message', this.onMsg); this.send({ type: 'ready' }); this.size(); this.state(true);
    // (the page sizes its frame to the bench's card, so nothing is cut off and there is no grey margin)
    if (typeof document === 'undefined') return;
    const watch = () => { if (!this.onMsg) return; const card = document.querySelector('[data-bench-card]'); if (!card) { this.sizeTimer = setTimeout(watch, 200); return; }
      try { this.obs = new ResizeObserver(() => this.size()); this.obs.observe(card); this.obs.observe(document.body); } catch (e) {} this.size(); };
    watch(); this.onResize = () => this.size(); window.addEventListener('resize', this.onResize); }
  stop() { if (this.onMsg) window.removeEventListener('message', this.onMsg); this.onMsg = null; if (this.onResize) window.removeEventListener('resize', this.onResize); if (this.obs) this.obs.disconnect(); clearTimeout(this.timer); clearTimeout(this.sizeTimer); }
  size() { if (!this.live || typeof document === 'undefined') return; const card = document.querySelector('[data-bench-card]'); if (!card) return;
    const c = card.getBoundingClientRect(), w = Math.ceil(c.right + (window.scrollX || 0)), h = Math.ceil(c.bottom + (window.scrollY || 0));
    if (w + 'x' + h === this.wh) return; this.wh = w + 'x' + h; this.send({ type: 'size', width: w, height: h }); }
  // at most about five a second, and only when something changed (now: straight away, even if nothing has)
  state(now) { if (!this.live) return; const go = () => { this.timer = null; let s, setup; try { s = Summary.state(this.app.bench); setup = this.app.bench.scene.encode(); } catch (e) { return; }
      const txt = JSON.stringify(s) + setup; if (!now && txt === this.last) return; this.last = txt; this.at = Date.now(); this.send({ type: 'state', state: s, setup }); };
    if (now) { clearTimeout(this.timer); this.timer = null; go(); } else if (!this.timer) this.timer = setTimeout(go, Math.max(0, 200 - (Date.now() - this.at))); }
  event(name, data) { this.send({ type: 'event', name, data: data || {} }); }
}
