// =====================================================================
// Lab -- the state of the page: the set-up (which the panel and the canvas
// edit), the world built from it (which the clock runs), what is drawn, the
// measuring tools (ruler, stopwatch), undo, and a task's rules (what may be
// added, what is locked, which read-outs are hidden). It never draws.
// Loads paused. Changing an oscillator or the string starts its clock again
// from t = 0; the ripple tank and sound keep running (they are steady).
// =====================================================================
class Lab {
  static SPEEDS = { osc: [1, 0.5, 0.25], string: [1, 0.5, 0.25, 0.1], ripple: [1, 0.5, 0.25, 0.1], tube: [1 / 500, 1 / 1000, 1 / 2000, 1 / 200], beats: [1, 0.5], doppler: [1 / 20, 1 / 50, 1 / 10] };
  // the canvas layers each scene offers: [key, label, title]
  static LAYERS = {
    osc: [['phasor', 'Reference circle', 'A point going round a circle at ω: its shadow moves exactly like the mass'], ['forces', 'Forces', 'The forces on each mass'], ['energy', 'Energy bars', 'K, U and the total E of the picked oscillator']],
    string: [['parts', 'Each part', 'Each source’s wave drawn faintly: the string is their sum'], ['nodes', 'Nodes', 'Mark nodes (N) and antinodes (A) when the string makes a standing wave']],
    ripple: [['nodal', 'Nodal lines', 'Where the two waves always cancel: Δr = (m + ½)λ'], ['antinodal', 'Bright lines', 'Where they always add: Δr = mλ'], ['paths', 'Paths to P', 'The two paths from the sources to P, drawn as waves']],
    tube: [['particles', 'Air', 'The air in the tube as dots'], ['nodes', 'Nodes', 'Displacement nodes (N) and antinodes (A)']], beats: [], doppler: [['crests', 'Crests', 'The crests the source has given out']],
  };
  constructor() { this.view = new View(); this.show = { values: true, phasor: true, forces: true, energy: true, parts: false, nodes: true, nodal: false, antinodal: false, paths: true, particles: true, crests: true, far: false };
    this.is3d = false; this.cam = { yaw: -32, pitch: 34, zoom: 1 }; this.pan3 = { x: 0, y: 0, z: 0 }; this.playing = false; this.speed = 1; this.graph = 'motion'; this.sel = null; this.rev = 0; this.dirty = true; this.history = new History();
    this.task = null; this.locks = new Set(); this.allow = null; this.hideKeys = new Set(); this.hidden = false; this.peek = new Set(); this.outbox = []; this.notice = null;
    this.ruler = null; this.watch = { run: false, t0: 0, acc: 0 }; this.audio = false; this.load('spring'); }
  get scene() { return this.setup.scene; }
  get sub() { return this.setup[this.scene]; }
  // the scene's "kind" (sound has three set-ups), which picks the speeds, graphs and layers
  get kind() { return this.scene === 'sound' ? this.setup.sound.kind : this.scene; }
  get time() { return this.world.t; }
  bump() { this.rev++; this.dirty = true; }
  say(text) { this.notice = { text, at: Date.now() }; this.dirty = true; }
  get values() { return this.show.values && !this.hidden && !this.hideKeys.has('values'); }
  // a read-out word the task or the Values switch hides ('period', 'wavelength', ...)
  hides(word) { if (this.peek.has(word)) return false; return !this.values || this.hideKeys.has(word); }
  vis(word) { return !this.hideKeys.has(word); }

  // ---- what is on the bench ----
  load(key) { const p = PRESET(key); if (!p) return false; this.use(presetSetup(p), true); this.presetKey = p.key; this.graph = p.graph || Graphs.tabs(this)[0][0]; this.speed = p.speed || Lab.SPEEDS[this.kind][0];
    this.defaults(); if (p.show) for (const k of Object.keys(p.show)) if (!this.hideKeys.has(k)) this.show[k] = p.show[k]; if (p.scene !== 'ripple') this.is3d = false; this.bump(); return true; }
  defaults() { Object.assign(this.show, { phasor: true, forces: true, energy: true, parts: false, nodes: true, nodal: false, antinodal: false, paths: true, particles: true, crests: true, far: false }); for (const k of this.hideKeys) if (k in this.show && k !== 'values') this.show[k] = false; }
  use(setup, fresh) { this.setup = Setup.normalize(setup); if (fresh) { this.origin = Setup.clone(this.setup); this.history.clear(); this.presetKey = this.setup.preset || null; this.pan3 = { x: 0, y: 0, z: 0 }; }
    this.sel = this.defaultSel(); this.playing = false; this.build(false); this.fit(); this.ruler = null; this.watch = { run: false, t0: 0, acc: 0 }; }
  defaultSel() { const s = this.setup; return s.scene === 'osc' ? s.osc.parts[0].id : s.scene === 'string' ? 'left' : s.scene === 'ripple' ? 'P' : s.sound.kind; }
  get preset() { return this.presetKey ? PRESET(this.presetKey) : null; }
  build(keepTime) { const s = this.setup, t = this.world ? this.world.t : 0, reached = this.reached || 0;
    this.world = s.scene === 'osc' ? new Oscillators(s) : s.scene === 'string' ? new StringSim(s) : s.scene === 'ripple' ? new Ripple(s) : new SoundSim(s);
    if (keepTime && (s.scene === 'ripple' || (s.scene === 'sound' && s.sound.kind !== 'doppler'))) { this.world.seek(t); this.reached = Math.max(t, reached); } else this.reached = 0;
    if (!this.dragging) this._lay = null; this.bump(); }
  setScene(k) { if (!SCENES[k] || k === this.scene || this.locked('scene')) return false; const s = Setup.clone(this.setup); s.scene = k; delete s.preset; this.setup = Setup.normalize(s); this.presetKey = null;
    const first = PRESETS.find((p) => p.scene === k); this.load(first.key); return true; }
  setSoundKind(k) { if (this.locked('scene') || !this.edit((s) => { s.sound.kind = k; })) return false; this.graph = Graphs.tabs(this)[0][0]; this.speed = Lab.SPEEDS[this.kind][0]; this.sel = k; this.playing = false; this.build(false); this.fit(); return true; }

  // ---- the rules of a task ----
  locked(word) { return this.locks.has(word) || (this.locks.has('all') && word !== 'view'); }
  // a part the student added in a task (not in the task's own set-up) is theirs: locks bind only the task's parts (docs/BENCH-TASKS.md)
  own(id) { if (!this.task || !/^[os]\d$/.test(id)) return false; return !Setup.parts(this.task.setup).some((p) => p.id === id); }
  canEdit(id, key) { if (this.own(id)) return true; if (this.locks.has('all') || this.locks.has(id) || this.locks.has(id + '.' + key)) return false; const g = this.group(id); const f = g && Setup.field(g.group, key); return !(f && this.locks.has(f.lock)); }
  taskParts() { return this.task ? Setup.parts(this.task.setup) : []; }
  allows(kind) { return !this.allow || this.allow.includes(kind); }
  canAdd(kind) { if (this.locked('add') || !this.allows(kind)) return false; const s = this.setup;
    if (kind === 'source') return s.scene === 'ripple' && !s.ripple.plane && s.ripple.sources.length < 4; if (['spring', 'hang', 'pendulum'].includes(kind)) return s.scene === 'osc' && s.osc.parts.length < 3; return false; }
  canRemove(id) { const s = this.setup; if (!this.own(id) && (this.locked('add') || this.locks.has(id))) return false; if (s.scene === 'osc') return s.osc.parts.length > 1 && !!s.osc.parts.find((p) => p.id === id); if (s.scene === 'ripple') return /^s\d$/.test(id) && s.ripple.sources.length > 1; return false; }
  // the catch-all: may the set-up change from a to b? (every edit, whatever made it, goes through this)
  lawful(a, b) { if (!this.task && !this.locks.size) return true; if (a.scene !== b.scene && this.locked('scene')) return false; if (a.scene !== b.scene) return true;
    if (a.scene === 'osc' && a.osc.g !== b.osc.g && this.locked('gravity')) return false;
    if (a.scene === 'sound' && a.sound.kind !== b.sound.kind) return !this.locked('scene');
    const A = new Map(Setup.parts(a).map((p) => [p.id, p])), B = new Map(Setup.parts(b).map((p) => [p.id, p]));
    // oscillators and sources are added and removed (lock word add, allow=); the screen, the barrier, P are shown or
    // not by a setting (their own lock words); sources hidden by the plane wave are still there, not removed
    const added = (id) => /^[os]\d$/.test(id), kept = (s, id) => s.scene === 'ripple' && s.ripple.sources.some((x) => x.id === id);
    const free = (id) => !this.locks.has('all') && !this.locks.has(id) && !this.locks.has(Lab.PART_WORD[id]);
    for (const [id, p] of A) { const q = B.get(id); if (!q) { if (kept(b, id)) continue; if (added(id) ? !this.canRemove(id) : !free(id)) return false; continue; }
      for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) if (JSON.stringify(p[k]) !== JSON.stringify(q[k])) { if (!this.canEdit(id, k) || (!this.own(id) && this.locks.has(Lab.WORD[k]))) return false; } }
    for (const [id, q] of B) if (!A.has(id) && !kept(a, id) && (added(id) ? this.locked('add') || !this.allows(q.kind === 'source' ? 'source' : q.kind) : !free(id))) return false; return true; }
  // the lock word behind a setting that has no field (a choice made by a chip)
  static WORD = { kind: 'ends', on: 'sources', plane: 'barrier', barrier: 'barrier', n: 'barrier', start: 'amplitude', decay: 'speed', ends: 'ends', mode: 'ends', xj: 'density' };
  // the lock word behind a part that a setting shows or hides
  static PART_WORD = { screen: 'screen', barrier: 'barrier', P: 'detector' };

  // ---- editing ----
  // where a part's settings live: { obj, group }
  group(id, s) { s = s || this.setup; const sc = s.scene;
    if (sc === 'osc') { const p = s.osc.parts.find((q) => q.id === id); return p ? { obj: p, group: p.kind === 'pendulum' ? 'pendulum' : 'spring' } : null; }
    if (sc === 'string') return id === 'string' ? { obj: s.string, group: 'string' } : id === 'left' ? { obj: s.string.left, group: 'left' } : id === 'right' ? { obj: s.string.right, group: 'right' } : id === 'marker' ? { obj: s.string, group: 'marker' } : null;
    if (sc === 'ripple') { if (id === 'tank') return { obj: s.ripple, group: 'ripple' }; if (id === 'P') return s.ripple.arc ? { obj: s.ripple.arc, group: 'arcP' } : { obj: s.ripple.P, group: 'detector' }; if (id === 'screen') return s.ripple.arc ? { obj: s.ripple.arc, group: 'arc' } : s.ripple.screen != null ? { obj: s.ripple, group: 'screen' } : null; if (id === 'barrier') return s.ripple.barrier ? { obj: s.ripple.barrier, group: 'barrier' } : null;
      const q = s.ripple.sources.find((x) => x.id === id); return q ? { obj: q, group: 'source' } : null; }
    if (['tube', 'beats', 'doppler'].includes(id)) return { obj: s.sound[id], group: id }; return null; }
  edit(fn, o) { o = o || {}; const before = JSON.stringify(this.setup), s = Setup.clone(this.setup); fn(s); const next = Setup.normalize(s);
    if (JSON.stringify(next) === before) return false; if (!this.lawful(this.setup, next)) { this.say('That is fixed for this task.'); return false; }
    if (this.dragging) this.dragChanged = true; else this.history.record(before);
    if (this.presetKey) { const P = PRESET(this.presetKey); if (P && P.scene !== next.scene) this.presetKey = null; }
    if (Lab.onlyDot(this.setup, next)) { this.moveDot(next); this.outbox.push({ type: 'changed' }); return true; }
    this.setup = next; const steady = this.scene === 'ripple' || (this.scene === 'sound' && this.setup.sound.kind !== 'doppler');
    if (!steady) this.playing = false; this.build(steady); if (o.refit !== false && !this.dragging) this.fit(); this.outbox.push({ type: 'changed' }); return true; }
  // the pink dot is only where we look: moving it leaves the string, the clock and both graphs as they are (its own graph is redrawn for the new place)
  static onlyDot(a, b) { if (a.scene !== 'string' || b.scene !== 'string') return false; const t = Setup.clone(b); t.string.marker = a.string.marker; return JSON.stringify(t) === JSON.stringify(a); }
  moveDot(next) { this.setup = next; this.world.setMarker(next.string.marker, this.reached); this.bump(); }
  // set one number (SI) of one part
  setField(id, key, v) { const g = this.group(id); if (!g || !this.canEdit(id, key)) return false; const f = Setup.field(g.group, key); if (!f || !isFinite(v)) return false;
    return this.edit((s) => { const h = this.group(id, s); h.obj[key] = v; if (g.group === 'tube' && key === 'n') h.obj.n = Math.round(v); }); }
  set(id, key, v) { if (!this.canEdit(id, key) || (!this.own(id) && this.locks.has(Lab.WORD[key]))) return false; return this.edit((s) => { const h = this.group(id, s); if (h) h.obj[key] = v; }); }
  // the spacing d of the two sources (point sources) or the two slits, keeping their middle and their direction
  get spacing() { const r = this.setup.ripple; if (r.plane) return r.barrier && r.barrier.n === 2 ? r.barrier.d : null; const on = r.sources.filter((q) => q.on); return on.length >= 2 ? V.dist(on[0], on[1]) : null; }
  setSpacing(d) { const r = this.setup.ripple; if (this.locked('spacing') || this.locked('sources') || !isFinite(d)) return false; d = clamp(d, 0.01, 0.4);
    if (r.plane) { if (!r.barrier || r.barrier.n !== 2) return false; return this.edit((t) => { t.ripple.barrier.d = d; }, { refit: false }); }
    const on = r.sources.filter((q) => q.on); if (on.length < 2) return false; const M = { x: (on[0].x + on[1].x) / 2, y: (on[0].y + on[1].y) / 2 }, e = V.unit(V.sub(on[1], on[0]));
    return this.edit((t) => { const a = t.ripple.sources.find((q) => q.id === on[0].id), b = t.ripple.sources.find((q) => q.id === on[1].id); a.x = M.x - e.x * d / 2; a.y = M.y - e.y * d / 2; b.x = M.x + e.x * d / 2; b.y = M.y + e.y * d / 2; }, { refit: false }); }
  // the screen: none, flat or a semicircle
  setScreen(shape) { if (this.locked('screen')) return false; return this.edit((t) => { const r = t.ripple; if (shape === 'arc') { r.arc = r.arc || { R: Math.min(0.5, Math.max(0.2, 2.2 * (this.spacing || 0.12))), th: 20 }; } else { r.arc = null; r.screen = shape === 'flat' ? (r.screen != null ? r.screen : 0.52) : null; if (shape === 'flat' && t.ripple.P.x > Setup.W) t.ripple.P = { x: 0.45, y: 0.1 }; } }); }
  setGravity(g) { if (this.locked('gravity')) return false; return this.edit((s) => { s.osc.g = g; }); }
  add(kind) { if (!this.canAdd(kind)) { this.say('That cannot be added here.'); return null; } let id = null;
    this.edit((s) => { if (kind === 'source') { id = Setup.newId([...s.ripple.sources, ...this.taskParts()], 's'); const n = s.ripple.sources.length; s.ripple.sources.push({ id, x: 0.06, y: [0.12, -0.12, 0, 0.18][n % 4], phase: 0, on: true }); }
      else { id = Setup.newId([...s.osc.parts, ...this.taskParts()], 'o'); s.osc.parts.push(kind === 'pendulum' ? { id, kind, L: 0.8, m: 0.5, th0: 15, b: 0 } : { id, kind, m: 0.5, k: 20, x0: 0.1, b: 0, F0: 0, fd: 1 }); } });
    if (id) this.sel = id; return id; }
  remove(id) { if (!this.canRemove(id)) return false; const ok = this.edit((s) => { if (s.scene === 'osc') s.osc.parts = s.osc.parts.filter((p) => p.id !== id); else s.ripple.sources = s.ripple.sources.filter((p) => p.id !== id); }); if (ok) this.sel = this.defaultSel(); return ok; }
  select(id) { this.sel = id || null; this.bump(); }
  undo() { const s = this.history.undo(JSON.stringify(this.setup)); if (!s) return false; const n = JSON.parse(s); if (Lab.onlyDot(this.setup, n)) { this.moveDot(n); return true; } this.setup = n; this.playing = false; if (!this.group(this.sel)) this.sel = this.defaultSel(); this.build(false); this.fit(); return true; }
  redo() { const s = this.history.redo(JSON.stringify(this.setup)); if (!s) return false; const n = JSON.parse(s); if (Lab.onlyDot(this.setup, n)) { this.moveDot(n); return true; } this.setup = n; this.playing = false; this.build(false); this.fit(); return true; }
  // back to where this bench started: the task's set-up, or the preset
  restart() { const p = this.preset; if (this.task || !p) this.use(Setup.clone(this.origin), false); else { const g = this.graph, sp = this.speed; this.load(p.key); this.graph = g; this.speed = sp; } this.history.clear(); this.bump(); }
  // a saved set-up from the page (task protocol `load`): Reset still goes back to the task's own set-up
  // A set-up that breaks the task's locks (judged from the task's own set-up, as the student could not have reached it), adds a
  // part allow= forbids or is for another scene is refused and the bench stays as it is. The clock starts at zero.
  loadSaved(code) { const o = typeof code === 'string' ? Setup.decode(code) : code; if (!o || typeof o !== 'object') return false; const s = Setup.clone(this.setup); for (const k of SCENE_KEYS) if (o[k] && typeof o[k] === 'object') s[k] = o[k];
    if (o.scene && o.scene !== this.setup.scene) { if (this.locked('scene')) return false; s.scene = o.scene; }
    const next = Setup.normalize(s); if (this.task && !this.lawful(this.task.setup, next)) return false;
    this.use(next, false); this.history.clear(); this.bump(); return true; }

  // ---- dragging on the canvas: one undo step per drag ----
  beginDrag() { this.dragBefore = JSON.stringify(this.setup); this.dragging = true; this.dragChanged = false; }
  endDrag() { if (this.dragging && this.dragChanged) this.history.record(this.dragBefore); this.dragging = false; this._lay = null; this.fit(); }

  // ---- the measuring tools ----
  toggleRuler() { if (this.locked('tools') || !this.vis('ruler')) return; if (this.ruler) this.ruler = null; else { const b = this.view.box || { x0: 0, x1: 1, y0: 0, y1: 1 }, w = b.x1 - b.x0, h = b.y1 - b.y0, y = this.scene === 'string' ? -0.08 : b.y0 + 0.18 * h;
    this.ruler = { a: { x: b.x0 + 0.2 * w, y }, b: { x: b.x0 + 0.55 * w, y } }; } this.bump(); }
  get rulerLength() { return this.ruler ? V.dist(this.ruler.a, this.ruler.b) : null; }
  // the stopwatch reads the bench's own clock (true time, also in slow motion)
  get watchTime() { const w = this.watch; return w.acc + (w.run ? Math.max(0, this.time - w.t0) : 0); }
  watchToggle() { const w = this.watch; if (w.run) { w.acc += Math.max(0, this.time - w.t0); w.run = false; } else { w.t0 = this.time; w.run = true; } this.bump(); }
  watchClear() { this.watch = { run: false, t0: 0, acc: 0 }; this.bump(); }

  // ---- the clock ----
  play() { if (this.world.ended) { this.build(false); } if (this.world.t < this.reached - 1e-9 && this.world.truncate) this.world.truncate(); if (this.world.t < this.reached - 1e-9) this.reached = this.world.t;
    this.playing = true; this.outbox.push({ type: 'event', name: 'run-start', data: { t: r6(this.time) } }); this.bump(); }
  pause() { if (!this.playing) return; this.playing = false; this.outbox.push({ type: 'event', name: 'pause', data: { t: r6(this.time) } }); this.bump(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  reset() { this.playing = false; const steady = false; this.build(steady); this.watch = { run: false, t0: 0, acc: 0 }; this.bump(); }
  step() { this.playing = false; this.advance(this.speed / 30); this.bump(); }
  advance(dt) { const w = this.world; if (w.ended) return; w.advance(dt); this.reached = Math.max(this.reached, w.t);
    if (w.ended) { this.playing = false; this.outbox.push({ type: 'event', name: 'run-end', data: { t: r6(w.t) } }); } }
  tick(dt) { if (!this.playing) return false; this.advance(Math.min(dt, 0.1) * this.speed); this.dirty = true; return true; }
  // run straight on to time t and stop there (a link that opens mid-run)
  runTo(t) { t = Math.max(0, Number(t) || 0); this.build(false); this.advance(t); this.playing = false; this.bump(); }
  seek(t) { this.playing = false; this.world.seek(clamp(t, 0, Math.max(this.reached, 0))); if (this.watch.run && this.time < this.watch.t0) this.watchClear(); this.bump(); return true; }
  get speeds() { return Lab.SPEEDS[this.kind]; }
  nextSpeed() { const L = this.speeds, i = L.indexOf(this.speed); this.speed = L[(i + 1) % L.length]; this.bump(); }

  // ---- what is drawn ----
  hide(on) { on = !!on; if (on === this.hidden) return; this.hidden = on; this.peek.clear(); this.bump(); }
  toggleShow(k) { if (!(k in this.show) || this.hideKeys.has(k)) return; this.show[k] = !this.show[k]; this.bump(); }
  setGraph(k) { if (k !== 'off' && !Graphs.tabs(this).some(([x]) => x === k)) return false; this.graph = k; this.bump(); return true; }
  setDim(on) { on = !!on && this.scene === 'ripple'; if (on === this.is3d || this.locked('view')) return false; this.is3d = on; if (on) this.pan3 = { x: 0, y: 0, z: 0 }; this.bump(); return true; }
  // Shift+drag in the 3D tank: slide it with the pointer (d from Ripple3D.slideBy). Only pan3 moves: not the set-up, the
  // summary, the share link or what has changed; going back to 3D or a new preset puts it back. A task's lock=view stops it.
  slide(d) { if (!this.is3d || this.locked('view')) return false; const q = this.pan3; let p = { x: q.x + d.x, y: q.y + d.y, z: q.z + d.z };
    const L = Math.hypot(p.x, p.y, p.z), most = 2.5 * Math.hypot(Setup.W, Setup.H) / 2; if (L > most) p = { x: p.x * most / L, y: p.y * most / L, z: p.z * most / L }; this.pan3 = p; this.bump(); return true; }

  // ---- the oscillators' layout: cells side by side, horizontal springs stacked in one cell ----
  get lay() { if (this._lay) return this._lay; const s = this.setup, w = this.world, cells = [], at = {}; let x = 0;
    const R = (p) => { const o = w.get(p.id); return Math.max(0.02, o.kind === 'pendulum' ? o.L * Math.sin(Math.min(Math.PI / 2, Math.abs(o.th0))) : Math.max(Math.abs(p.x0), o.Ap || 0)); };
    const ph0 = this.show.phasor && this.vis('phasor'), circ = (p) => { const o = w.get(p.id); return ph0 && (o.regime === 'under' || o.regime === 'undamped' || o.driven); };
    for (let i = 0; i < s.osc.parts.length; i++) { const p = s.osc.parts[i];
      if (p.kind === 'spring') { const rows = [p]; while (i + 1 < s.osc.parts.length && s.osc.parts[i + 1].kind === 'spring') rows.push(s.osc.parts[++i]);
        const ext = Math.max(...rows.map((q) => Math.min(0.6, Math.abs(q.x0) + 2 * (w.get(q.id).Ap || 0) + 0.05))), wall = 0.42; let y = 0;
        for (const q of rows) { const r = R(q), hgt = 0.2 + (circ(q) ? 2 * r + 0.04 : 0); at[q.id] = { x: x + wall, y: y - hgt + 0.06, kind: 'spring', wall: x, r, ext }; y -= hgt; }
        cells.push({ x0: x - 0.02, x1: x + wall + ext + 0.08, y0: y, y1: 0.02 }); x += wall + ext + 0.16; }
      else if (p.kind === 'hang') { const o = w.get(p.id), r = R(p), ext = Math.min(0.6, Math.abs(p.x0) + 2 * (o.Ap || 0) + 0.04), Ls = 0.22, eq = -(Ls + o.d0);
        at[p.id] = { x: x + 0.12, y: eq, kind: 'hang', top: 0, r, ext, cx: x + 0.24 + r }; cells.push({ x0: x, x1: x + 0.26 + (circ(p) ? 2 * r + 0.04 : 0), y0: eq - ext - 0.1, y1: 0.04 }); x += 0.34 + (circ(p) ? 2 * r + 0.04 : 0); }
      else { const o = w.get(p.id), r = R(p), th = Math.abs(o.th0), half = th >= Math.PI / 2 ? o.L : o.L * Math.sin(th) + 0.06, up = th > Math.PI / 2 ? -o.L * Math.cos(th) : 0;
        const gap = 0.14 * o.L + 0.05; at[p.id] = { x: x + half + 0.04, y: up, kind: 'pendulum', r, cy: up - o.L - gap - r }; cells.push({ x0: x, x1: x + 2 * half + 0.08, y0: up - o.L - 0.08 - (circ(p) ? gap + 2 * r : 0), y1: up + 0.04 }); x += 2 * half + 0.16; } }
    const box = { x0: Math.min(...cells.map((c) => c.x0)), x1: Math.max(...cells.map((c) => c.x1)), y0: Math.min(...cells.map((c) => c.y0)), y1: Math.max(...cells.map((c) => c.y1)) };
    return (this._lay = { cells, at, box }); }
  box() { const s = this.setup;
    if (s.scene === 'osc') { const b = this.lay.box, pad = 0.04 * Math.max(b.x1 - b.x0, b.y1 - b.y0); return { x0: b.x0 - pad, x1: b.x1 + pad, y0: b.y0 - pad, y1: b.y1 + pad }; }
    if (s.scene === 'string') { const L = s.string.L; return { x0: -0.06 * L - 0.1, x1: 1.04 * L + 0.05, y0: -0.16, y1: 0.16 }; }
    if (s.scene === 'ripple') { const r = s.ripple; if (r.arc) { const F = Ripple.frame(r), pts = [F.M, ...r.sources.filter((q) => q.on && !r.plane)]; if (r.plane && r.barrier) pts.push({ x: r.barrier.x - 0.04, y: 0 }); for (let i = 0; i <= 36; i++) pts.push(Ripple.onArc(F, r.arc.R, -Math.PI / 2 + Math.PI * i / 36));
        const m = 0.035 + 0.04 * r.arc.R, xs = pts.map((p) => p.x), ys = pts.map((p) => p.y); return { x0: Math.min(...xs) - m, x1: Math.max(...xs) + m, y0: Math.min(...ys) - m, y1: Math.max(...ys) + m }; }
      return { x0: 0, x1: Setup.W, y0: -Setup.H / 2, y1: Setup.H / 2 }; }
    const k = s.sound.kind; if (k === 'tube') { const L = s.sound.tube.L; return { x0: -0.16 * L, x1: 1.08 * L, y0: -0.36 * L, y1: 0.24 * L }; }
    if (k === 'doppler') return { x0: -25, x1: 25, y0: -13, y1: 13 }; return { x0: 0, x1: 1, y0: 0, y1: 0.7 }; }
  get stretch() { return this.scene === 'string' ? clamp(1.33 * this.setup.string.L, 1, 8) : 1; }
  fit() { this.view.fit(this.box(), this.stretch, this.scene === 'osc' && this.show.energy && this.vis('energy') ? (this.view.w < 480 ? 84 : 118) : 0, this.scene === 'ripple' ? { t: 3, b: 3, s: 3 } : null); this.dirty = true; }

  // ---- where things are dragged to (world metres) ----
  dragTo(id, role, p) { const s = this.setup;
    if (role === 'ruler-a' || role === 'ruler-b' || role === 'ruler') { const r = this.ruler; if (!r) return false; if (role === 'ruler') { const d = V.sub(p, this.dragGrab || p); r.a = V.add(r.a, d); r.b = V.add(r.b, d); this.dragGrab = p; } else r[role.slice(-1)] = { x: p.x, y: p.y }; this.bump(); return true; }
    if (s.scene === 'osc') { const L = this.lay.at[id], part = s.osc.parts.find((q) => q.id === id); if (!L || !part) return false;
      if (part.kind === 'pendulum') { const a = Math.atan2(p.x - L.x, -(p.y - L.y)) * 180 / Math.PI; return this.set(id, 'th0', clamp(Math.round(a), -160, 160)); }
      const x = part.kind === 'hang' ? p.y - L.y : p.x - L.x; return this.set(id, 'x0', clamp(Math.round(x * 1000) / 1000, -0.25, 0.25)); }
    if (s.scene === 'string') { if (id === 'marker') return this.set('string', 'marker', clamp(Math.round(p.x * 100) / 100, 0, s.string.L));
      if (id === 'left' && role === 'hand') { if (this.locked('hand')) return false; if (!this.playing) this.play(); this.world.moveHand(p.y); this.bump(); return true; } return false; }
    if (s.scene === 'ripple') { const x = clamp(p.x, 0, Setup.W), y = clamp(p.y, -Setup.H / 2, Setup.H / 2), p0 = p;
      if (id === 'P' && s.ripple.arc) { const th = Math.round(this.world.arcAngle(p0) * 180 / Math.PI * 10) / 10; if (!this.canEdit('P', 'th')) return false; return this.edit((t) => { t.ripple.arc.th = clamp(th, -90, 90); }, { refit: false }) || true; }
      if (id === 'arcR') { if (!this.canEdit('screen', 'R')) return false; const Rr = Math.round(V.dist(p0, this.world.arc.M) * 200) / 200; return this.edit((t) => { t.ripple.arc.R = clamp(Rr, 0.05, 0.6); }, { refit: false }); }
      if (id === 'P') { let q = { x, y }; if (s.ripple.snap) { const sn = this.world.snap(x, y, 0.012); if (sn) q = sn; } return this.edit((t) => { t.ripple.P.x = q.x; t.ripple.P.y = q.y; }, { refit: false }) || true; }
      if (id === 'screen') return this.set('tank', 'screen', clamp(x, 0.05, Setup.W));
      if (id === 'barrier') { if (!this.canEdit('barrier', 'x')) return false; return this.edit((t) => { t.ripple.barrier.x = clamp(x, 0.05, 0.4); }); }
      if (/^s\d$/.test(id)) { if (!this.canEdit(id, 'x')) return false; return this.edit((t) => { const q = t.ripple.sources.find((z) => z.id === id); q.x = x; q.y = y; }); } }
    return false; }
  // the hand lets go of the string's end: it goes back to the middle
  releaseHand() { if (this.scene === 'string' && this.setup.string.left.kind === 'hand') { this.world.moveHand(this.world.handY); this.world.hand.push([this.world.t + 0.12, 0]); this.world.handY = 0; } }

  // ---- the state summary, for the page that set the task (README "The state summary") ----
  summary() { const s = this.setup, w = this.world, sc = s.scene, out = { v: 1, lab: 'waves-lab', scene: sc, preset: this.presetKey || null, parts: Setup.parts(s).map((p) => Lab.round(p)), derived: {}, run: { running: this.playing, t: r6(w.t), ended: !!w.ended },
      changed: Setup.diff(this.origin, s), tools: { ruler: this.ruler ? { a: Lab.round(this.ruler.a), b: Lab.round(this.ruler.b), length: r6(this.rulerLength) } : null, stopwatch: r6(this.watchTime) }, view: this.is3d ? '3d' : '2d', values: this.values };
    if (sc === 'osc') out.derived = { g: s.osc.g, oscillators: w.list.map((o) => { const q = o.at(w.t), base = { id: o.id, kind: o.kind, omega0: r6(o.w0), f0: r6(o.w0 / TAU), T0: r6(o.T0), T: r6(isFinite(o.T) ? o.T : null), regime: o.regime, x: r6(q.x), v: r6(q.v), a: r6(q.a), K: r6(q.K), U: r6(q.U), Us: r6(q.Us), Ug: r6(q.Ug), E: r6(q.E) };
      if (o.kind === 'pendulum') Object.assign(base, { theta_deg: r6(q.th * 180 / Math.PI), smallAngleError: r6((o.T - o.T0) / o.T) }); else Object.assign(base, { b_critical: r6(o.bc), zeta: r6(o.zeta), equilibriumStretch: r6(o.d0), drive: o.driven ? { f: o.p.fd, F0: o.p.F0, steadyAmplitude: r6(o.Ap), fPeak: r6(o.fPeak) } : null });
      return base; }) };
    else if (sc === 'string') { const pat = w.pattern(), L = s.string; out.derived = { v: r6(w.v1), v2: w.junction != null ? r6(w.v2) : null, junction: w.junction != null ? { x: r6(w.junction), r: r6(w.junctionRT.R), t: r6(w.junctionRT.T) } : null,
      f: L.left.kind === 'sine' ? L.left.f : null, T: L.left.kind === 'sine' ? r6(1 / L.left.f) : null, lambda: L.left.kind === 'sine' ? r6(w.v1 / L.left.f) : null, harmonics: w.harmonics(5).map((h) => ({ n: h.n, f: r6(h.f), lambda: r6(h.lambda) })),
      standing: pat.standing, harmonic: pat.standing ? pat.n : null, nodes: pat.nodes.map(r6), antinodes: pat.antinodes.map(r6), marker: { x: r6(L.marker), y: r6(w.yAt(L.marker)) }, maxDisplacement: r6(Math.max(...Array.from(w.env))) }; }
    else if (sc === 'ripple') { const P = s.ripple.P, q = w.paths(P.x, P.y); out.derived = { lambda: r6(w.lambda), k: r6(w.k), d: w.pair ? r6(w.d) : null, P: { x: r6(P.x), y: r6(P.y), amplitude: r6(w.amplitude(P.x, P.y)), height: r6(w.height(P.x, P.y)) },
      paths: q ? { r1: r6(q.r1), r2: r6(q.r2), dr: r6(q.dr), drAbs: r6(Math.abs(q.dr)), drOverLambda: r6(q.dr / w.lambda), phaseDifference: r6(q.dphi * 360), q: r6(q.q), type: q.type, nodalLine: q.nodal, brightLine: q.type === 'constructive' ? Math.abs(q.m) : null } : null,
      nodalLines: w.lines('nodal').length, screenShape: s.ripple.arc ? 'semicircle' : s.ripple.screen != null ? 'flat' : null,
      arc: w.arc ? (() => { const F = w.fringes(), th = s.ripple.arc.th * Math.PI / 180, near = F.length ? F.reduce((a, f) => (Math.abs(f.theta - th) < Math.abs(a.theta - th) ? f : a)) : null, deg = (x) => (x == null ? null : r6(x * 180 / Math.PI));
        return { R: r6(w.arc.R), center: { x: r6(w.arc.M.x), y: r6(w.arc.M.y) }, d: w.pair ? r6(w.d) : null, dOverLambda: w.pair ? r6(w.d / w.lambda) : null, mMax: w.coincide ? null : w.mMax, count: F.length, coincident: w.coincide, darkCount: w.darks().length,
          fringes: F.map((f) => ({ m: f.m, thetaDeg: deg(f.theta), formulaDeg: deg(f.formula), grazing: f.grazing })), P: { thetaDeg: r6(s.ripple.arc.th), nearestM: near ? near.m : null, fringeThetaDeg: near ? deg(near.theta) : null, formulaDeg: near ? deg(near.formula) : null } }; })() : null,
      slit: w.bar ? (() => { const sa = Panel.slitAt(w, P); return { slits: w.bar.n, a: r6(w.a), aOverLambda: r6(w.a / w.lambda), d: w.bar.n === 2 ? r6(w.bar.d) : null, minima: w.minima().map((q) => ({ m: q.m, thetaDeg: r6(q.theta * 180 / Math.PI) })),
        centralBandWidthDeg: w.minima().length ? r6(2 * w.minima().find((q) => q.m === 1).theta * 180 / Math.PI) : null, missingOrders: w.missingOrders(),
        P: sa ? { thetaDeg: r6(sa.theta * 180 / Math.PI), aSinTheta: r6(sa.aSinTheta), ratio: r6(sa.ratio), verdict: sa.verdict, minimum: sa.m } : null }; })() : null, screen: s.ripple.screen != null ? { x: r6(s.ripple.screen), peaks: w.screen(s.ripple.screen).peaks.map((y) => r6(Math.round(y * 1e7) / 1e7)) } : null, gainBehindBarrier: r6(w.gain) }; }
    else { const k = s.sound.kind; if (k === 'tube') { const n = w.nodes(); out.derived = { v: V_SOUND, f: r6(w.f), lambda: r6(w.lambda), harmonic: w.mode === 'standing' ? w.h : null, harmonics: w.mode === 'standing' ? w.harmonics(5).map((h) => ({ n: h.n, f: r6(h.f) })) : [], displacementNodes: n.disp.map(r6), pressureNodes: n.press.map(r6), pressureAmplitude: r6(w.pAmp) }; }
      else if (k === 'beats') out.derived = { fBeat: r6(w.fBeat), fAverage: r6(w.f), beatPeriod: w.fBeat > 0 ? r6(1 / w.fBeat) : null };
      else { const D = SoundSim.DOP; out.derived = { v: V_SOUND, mach: r6(w.mach), ahead: { x: D.xa, heard: r6(w.heard(D.xa)), predicted: r6(w.predicted(D.xa)) }, behind: { x: D.xb, heard: r6(w.heard(D.xb)), predicted: r6(w.predicted(D.xb)) }, source: { x: r6(w.srcX(w.t)) } }; } }
    return out; }
  static round(o) { if (o == null || typeof o !== 'object') return r6(o); if (Array.isArray(o)) return o.map(Lab.round); const out = {}; for (const k of Object.keys(o)) out[k] = Lab.round(o[k]); return out; }
}
