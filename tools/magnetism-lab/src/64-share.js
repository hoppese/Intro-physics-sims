// =====================================================================
// ShareLink, Task, Summary and Bridge -- the bench as a URL, the bench
// task protocol (version 1, docs/BENCH-TASKS.md, with its additions:
// `size`, `setup` beside every `state`, and `load`), the state summary a
// task page tests goals against, and the messages to and from that page.
//
//   ?setup=<base64url JSON>   a bench (Scene.toJSON(); the same format as presets and undo)
//   ?preset=<key>             one of PRESETS
//   &values=0                 open with the numbers hidden (the Values switch off)
//   &view=2d|3d               open in that view
//   &t=<seconds>              run the particles to that moment (real time, e.g. 6.5e-7) and stop there
//   &sel=<id>                 open with that part selected (its card open)
//   &info=1 | example         open with the Info panel (or its worked example) showing
//   &note=0                   a preset opens without its note (the note may tell what the page asks)
//   &box=x0,y0,x1,y1          show that piece of the page (cm); or &zoom=1.5 (100% is 30 cm across), about the middle of the set-up
//   &stage=1 … 5              only the controls of that stage (65-stage.js)
//   &task=1 &allow= &lock= &show= &hide=     see Task
// =====================================================================
const ShareLink = {
  url(scene, values) { const p = new URLSearchParams(); p.set('setup', scene.encode()); if (values === false) p.set('values', '0');
    const loc = typeof location !== 'undefined' ? location : { origin: '', pathname: '' }; return (loc.origin || '') + loc.pathname + '?' + p.toString(); },
  box(s) { const a = String(s || '').split(',').map(Number); return s && a.length === 4 && a.every((x) => isFinite(x) && Math.abs(x) <= 100) && a[2] - a[0] >= 1 && a[3] - a[1] >= 1 ? { x0: a[0] / 100, y0: a[1] / 100, x1: a[2] / 100, y1: a[3] / 100 } : null; },
  read(search) { const none = { setup: null, preset: null, values: true, view: null }; try { const q = new URLSearchParams(search == null ? location.search : search), v = q.get('values'), w = q.get('view');
      const t = Number(q.get('t')); return { setup: q.get('setup') || q.get('lab'), preset: q.get('preset'), values: !(v === '0' || v === 'false'), view: w === '3d' || w === '2d' ? w : null, t: q.get('t') != null && t > 0 && t < 1 ? t : null, sel: q.get('sel'), info: q.get('info'), note: q.get('note') !== '0', box: ShareLink.box(q.get('box')), zoom: +q.get('zoom') > 0 ? clamp(+q.get('zoom'), View.ZMIN, View.ZMAX) : null }; } catch (e) { return none; } },
};

// A task: what the page around the bench allows. Unknown words are ignored, never an error.
//   allow=  kinds the palette offers: wire seg loop sol magnet uniform efield charge particle probe amp ('' or none: nothing)
//   lock=   part ids (w1), one setting of a part (w1.I), or words:
//             all (every part as set up)  add (nothing new)  remove (nothing set up may go)  view (no 2D/3D switch, zoom, pan or turning)
//             layers  values  run (no Run button)
//             current (every I and N)  field (the uniform B and E)  particle (species, charge, mass, speed, direction)
//             layout (every position, direction and size)  size (R, L, w, h)  direction (every angle and tilt)
//   show= / hide=   layers: field tip grid lines marks forces rhr path axes lines3d; (show=emf: a loop can be given a speed)
//                   hide= also takes values (every number) or one kind: B F tau m circ r T emf; and presets share
class Task {
  static NO = 'That is fixed for this task.';
  static POS = ['x', 'y', 'z', 'ax', 'ay', 'az', 'bx', 'by', 'bz']; static SIZE = ['R', 'L', 'w', 'h']; static DIR = ['ang', 'tilt'];
  static WORDS = { current: { wire: ['I'], seg: ['I'], loop: ['I', 'N'], sol: ['I', 'N'], charge: ['q'] }, field: { uniform: ['B', 'ang', 'tilt', 'region', 'w', 'h', 'x', 'y'], efield: ['E', 'ang', 'tilt', 'region', 'w', 'h', 'x', 'y'] },
    particle: { particle: ['sp', 'qe', 'mu', 'v', 'ang', 'tilt'] }, layout: { '*': [...Task.POS, ...Task.SIZE, ...Task.DIR] }, size: { '*': Task.SIZE }, direction: { '*': Task.DIR } };
  static none() { return Object.assign(new Task(), { on: false, allow: null, lock: new Set(), fields: new Set(), show: new Set(), hide: new Set(), setup: null, view: null }); }
  static read(search) { const t = Task.none(); let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return t; }
    const list = (k) => (q.get(k) || '').split(',').map((s) => s.trim()).filter(Boolean);
    t.on = /^(1|true|yes)$/i.test(q.get('task') || ''); const kinds = new Set(ADD_MENU.map((m) => m.key)); if (q.get('allow') != null) t.allow = new Set(list('allow').filter((k) => kinds.has(k)));
    for (const w of list('lock')) { if (/^[A-Za-z][\w-]*\.\w+$/.test(w)) t.fields.add(w); else t.lock.add(w); } for (const w of list('show')) t.show.add(w); for (const w of list('hide')) t.hide.add(w);
    t.setup = q.get('setup'); const v = q.get('view'); if (v === '2d' || v === '3d') t.view = v; if (t.on) { t.hide.add('presets'); t.hide.add('share'); } return t; }
  // may setting `key` of part p change? (base: the ids in the task's set-up)
  locked(p, key, base) { if (!p) return false; if (this.lock.has(p.id) || (this.lock.has('all') && base && base.has(p.id))) return true; if (key && this.fields.has(p.id + '.' + key)) return true;
    for (const w of this.lock) { const m = Task.WORDS[w]; if (m && key && [...(m[p.kind] || []), ...(m['*'] || [])].includes(key)) return true; } return false; }
  canRemove(p, base) { return !this.lock.has(p.id) && !((this.lock.has('all') || this.lock.has('remove')) && base && base.has(p.id)); }
  // the catch-all: is the change from set-up `a` (plain JSON) to `scene` allowed?
  lawful(a, scene, base) { const ids = new Set((base || a).parts.map((p) => p.id)), now = scene.toJSON(), B = new Map(now.parts.map((p) => [p.id, p]));
    for (const pa of a.parts) { const pb = B.get(pa.id), part = Part.from(pa); if (!part) continue; part.id = pa.id; if (!pb) { if (!this.canRemove(part, ids)) return false; continue; }
      for (const k of new Set([...Object.keys(pa), ...Object.keys(pb)])) if (k !== 'k' && k !== 'id' && JSON.stringify(pa[k]) !== JSON.stringify(pb[k]) && this.locked(part, k, ids)) return false; }
    const old = new Set(a.parts.map((p) => p.id)); for (const pb of now.parts) if (!old.has(pb.id) && (this.lock.has('add') || (this.allow && !this.allow.has(pb.k)))) return false;
    return true; }
}

// The state summary: small, plain JSON, SI units, rounded to 6 significant figures; ids never change between messages.
const Summary = {
  r: (x) => (typeof x === 'number' ? (isFinite(x) ? (Math.abs(x) < 1e-300 ? 0 : Number(x.toPrecision(6))) : null) : x),
  pt(p) { return { x: Summary.r(p.x), y: Summary.r(p.y), z: Summary.r(p.z || 0) }; },
  vec(v) { const z = v.z || 0, m = Math.hypot(v.x, v.y, z); return { x: Summary.r(v.x), y: Summary.r(v.y), z: Summary.r(z), mag: Summary.r(m) }; },
  part(p, sc) { const r = Summary.r, pt = Summary.pt, vec = Summary.vec, o = { kind: p.kind, id: p.id, label: sc.label(p) };
    switch (p.kind) {
      case 'wire': return Object.assign(o, { point: pt(p.pos), dir: vec(p.axis), I: r(p.I) });
      case 'seg': return Object.assign(o, { A: pt(p.A), B: pt(p.B), L: r(p.L), I: r(p.I) });
      case 'loop': return Object.assign(o, { centre: pt(p.pos), axis: vec(p.axis), shape: p.shape, R: r(p.R), N: p.N, I: r(p.I), area: r(p.area), m: vec(p.moment), ...(p.v != null ? { v: vec(p.vel) } : {}) });
      case 'sol': return Object.assign(o, { centre: pt(p.pos), axis: vec(p.axis), R: r(p.R), L: r(p.L), N: p.N, I: r(p.I), n: r(p.n) });
      case 'magnet': return Object.assign(o, { centre: pt(p.pos), axis: vec(p.axis), shape: p.shape, m: vec(p.moment), L: p.shape === 'bar' ? r(p.L) : null, R: p.shape === 'bar' ? r(p.R) : null });
      case 'charge': return Object.assign(o, { r: pt(p.pos), q: r(p.q), v: vec(p.vel) });
      case 'particle': return Object.assign(o, { species: p.sp, q: r(p.q), m: r(p.m), r0: pt(p.pos), v0: vec(p.vel) });
      case 'uniform': return Object.assign(o, { B: vec(p.vec), region: p.region ? { x: r(p.x), y: r(p.y), w: r(p.w), h: r(p.h) } : null });
      case 'efield': return Object.assign(o, { E: vec(p.vec), region: p.region ? { x: r(p.x), y: r(p.y), w: r(p.w), h: r(p.h) } : null });
      case 'probe': return Object.assign(o, { r: pt(p.pos) });
      case 'amp': return Object.assign(o, { centre: pt(p.pos), normal: vec(p.normal), shape: p.shape, R: p.shape === 'circle' ? r(p.R) : null, w: p.shape === 'rect' ? r(p.w) : null, h: p.shape === 'rect' ? r(p.h) : null });
      default: return o; } },
  // what has changed since the set-up: ids, and "id.setting" keys ("w1.I", "w2.added", "s1.removed")
  changes(base, scene) { const A = new Map((base.parts || []).map((e) => [e.id, e])), now = scene.toJSON(), B = new Map(now.parts.map((e) => [e.id, e])), keys = [], ids = new Set();
    for (const [id, a] of A) { const b = B.get(id); if (!b) { keys.push(id + '.removed'); ids.add(id); continue; } for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) { keys.push(id + '.' + k); ids.add(id); } }
    for (const id of B.keys()) if (!A.has(id)) { keys.push(id + '.added'); ids.add(id); } return { count: ids.size, ids: [...ids], keys }; },
  state(b) { const sc = b.scene, r = Summary.r, vec = Summary.vec, F = b.forces(), derived = { particles: {}, forces: { segs: {}, wires: {}, loops: {}, magnets: {} }, sources: {} };
    const P = sc.probe; if (P) { const fa = b.fieldAt(P); derived.P = { B: vec(fa.B), parts: fa.parts.map((c) => ({ id: c.id, B: vec(c.B) })) }; }
    for (const x of F.particles) { const st = b.live(sc.get(x.id)), o = x.orbit; derived.particles[x.id] = { r: Summary.pt(st.r), v: vec(st.v), speed: r(V.len(st.v)), F: vec(x.F), Fmagnetic: vec(x.Fm), Felectric: vec(x.Fe), B: vec(x.B), radius: o ? r(o.r) : null, period: o ? r(o.T) : null, pitch: o ? r(o.pitch) : null, gone: !!st.gone }; }
    for (const p of sc.particles) if (!derived.particles[p.id]) derived.particles[p.id] = { gone: true };
    for (const x of F.segs) derived.forces.segs[x.id] = { F: vec(x.F) };
    for (const x of F.wires) derived.forces.wires[x.id] = { perL: vec(x.perL), B: vec(x.B) };
    for (const x of F.loops) derived.forces.loops[x.id] = { F: vec(x.F), tau: vec(x.tau), m: vec(x.m), B: vec(x.B), flux: r(x.flux), ...(sc.get(x.id).v != null ? { emf: r(x.emf) } : {}) };
    for (const x of F.dipoles) derived.forces.magnets[x.id] = { F: vec(x.F), tau: vec(x.tau), m: vec(x.m), B: vec(x.B), U: r(x.U) };
    for (const p of sc.ofKind('sol')) derived.sources[p.id] = { n: r(p.n), mu0nI: r(PHYS.MU0 * p.n * p.I) };
    for (const p of sc.ofKind('loop')) derived.sources[p.id] = { centreB: r(p.shape === 'circle' ? PHYS.MU0 * p.N * p.I / (2 * p.R) : null), m: vec(p.moment) };
    const A = b.ampere(); if (A) derived.ampere = { circulation: r(A.circ), mu0Ienc: r(A.mu0I), Ienc: r(A.Ienc), notes: A.notes };
    const m = b.motion, base = b.base ? JSON.parse(b.base) : sc.toJSON();
    return { lab: 'magnetism-lab', v: 1, parts: sc.parts.map((p) => Summary.part(p, sc)), derived, run: { running: !!b.running, t: r(m ? m.t : 0), ended: !!(m && m.ended), why: m && m.ended ? m.why : null },
      changed: Summary.changes(base, sc), view: { mode: sc.opts.mode, sliceZ: r(sc.opts.sliceZ || 0) }, values: b.values }; },
};

// postMessage between the bench and the page around it (only with task=1, inside a frame)
class Bridge {
  static GAP = 200;
  constructor(app, lab) { this.app = app; this.lab = lab; this.framed = (() => { try { return window.parent && window.parent !== window; } catch (e) { return false; } })(); this.last = ''; this.at = 0; this.timer = null; this.wh = ''; }
  send(msg) { if (!this.framed) return; try { window.parent.postMessage({ source: 'bench', v: 1, lab: this.lab, ...msg }, '*'); } catch (e) {} }
  start() { if (typeof window === 'undefined' || !this.framed) return; this.on = true;
    this.onMsg = (e) => { const d = e.data; if (e.source !== window.parent || !d || typeof d !== 'object' || d.source !== 'task' || d.v !== 1) return; const b = this.app.bench;
      if (d.type === 'get') { this.state(true, true); return; } const n0 = this.sent; if (d.type === 'reset') b.resetTask(); else if (d.type === 'run') b.play(); else if (d.type === 'pause') b.pause(); else if (d.type === 'load' && typeof d.setup === 'string') { if (b.loadSaved(d.setup)) b.select(null); } else return;
      // (events first -- run-start, pause -- then the state; after reset or load always one state, even when nothing changed)
      this.app.refresh(); this.pump(); this.state(true, (d.type === 'reset' || d.type === 'load') && this.sent === n0); };
    window.addEventListener('message', this.onMsg); this.send({ type: 'ready' }); this.size(); this.state(true, true);
    const watch = () => { const card = document.querySelector('[data-bench-card]'); if (!card) { setTimeout(watch, 200); return; } try { this.obs = new ResizeObserver(() => this.size()); this.obs.observe(card); this.obs.observe(document.body); } catch (e) {} this.size(); };
    watch(); this.onResize = () => this.size(); window.addEventListener('resize', this.onResize); }
  stop() { if (this.onMsg) window.removeEventListener('message', this.onMsg); if (this.onResize) window.removeEventListener('resize', this.onResize); if (this.obs) this.obs.disconnect(); clearTimeout(this.timer); }
  size() { if (!this.on) return; const card = document.querySelector('[data-bench-card]'); if (!card) return; const c = card.getBoundingClientRect(), w = Math.ceil(c.right + window.scrollX), h = Math.ceil(c.bottom + window.scrollY); if (w + 'x' + h === this.wh) return; this.wh = w + 'x' + h; this.send({ type: 'size', width: w, height: h }); }
  // events at once; the state at most five times a second, only when it changed (now: straight away)
  pump() { if (!this.on) { this.app.bench.outbox.length = 0; return; } const out = this.app.bench.outbox.splice(0); let force = false; for (const m of out) { this.send(m); if (['run-start', 'run-end', 'pause'].includes(m.name)) force = true; } if (force) this.state(true); else this.state(false); }
  // now: do not wait for the five-a-second limit; always: send even when nothing has changed (an answer to get, reset, load)
  state(now, always) { if (!this.on) return; const ms = Date.now() - this.at; if (!now && ms < Bridge.GAP) { if (!this.timer) this.timer = setTimeout(() => { this.timer = null; this.state(false); }, Bridge.GAP - ms); return; }
    let s; try { s = Summary.state(this.app.bench); } catch (e) { return; } const txt = JSON.stringify(s); if (!always && txt === this.last) return; this.last = txt; this.at = Date.now(); this.sent = (this.sent || 0) + 1; this.send({ type: 'state', state: s, setup: this.app.bench.scene.encode() }); }
}
