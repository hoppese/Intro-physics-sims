// =====================================================================
// Lab -- the state of the page: the set-up (which the panel and the canvas
// edit), the world built from it (which the clock runs), what is drawn, the
// view, undo, and the task's rules (what may be added, what is locked, which
// read-outs are hidden). Any change to the set-up builds the world again from
// t = 0. Loads paused.
// =====================================================================
class Lab {
  static SPEEDS = [1, 0.5, 0.25];
  static SHOW = [['cross', 'r × F', 'The cross product for the picked force (or the first): r, F, the parallelogram they span and τ = r × F with the right-hand rule'], ['forces', 'Arrows', 'Forces and torques as arrows'], ['motion', 'Motion', 'Spin, angular momentum and velocity'], ['arms', 'Lever arms', 'The radius r and the lever arm r⊥ of each force (on the beam: its distance from P)'],
    ['values', 'Values', 'Numbers beside the arrows (off: just the symbols)']];
  constructor() { this.stage = 0; this.allControls = false; this.opened = null; this.view = new View(); this.show = { cross: false, forces: true, motion: true, arms: false, values: true }; this.is3d = false; this.cam = new Camera(); this.k3 = { w: 0.1, L: 0.1, a: 0.1, t: 0.1, F: 0.01 }; this.hidden = false; this.playing = false; this.speed = 1;
    this.graph = 'spin'; this.sel = null; this.rev = 0; this.dirty = true; this.history = new History(); this.task = null; this.locks = new Set(); this.allow = null; this.hideKeys = new Set(); this.showKeys = new Set();
    this.outbox = []; this.notice = null; this.hint = ''; this.k = { F: 0.01, v: 0.2 }; this.load('turntable', 'chair'); }
  get scene() { return this.setup.scene; }
  get time() { return this.world.t; }
  get atStart() { return this.world.t === 0; }
  bump() { this.rev++; this.dirty = true; }
  say(text) { this.notice = { text, at: Date.now() }; this.dirty = true; }

  // ---- choosing what is on the bench ----
  load(scene, key) { if (!SCENES[scene]) return false; const p = PRESET(scene, key) || PRESETS[scene][0]; this.use(presetSetup(scene, p.key), true); this.presetKey = p.key; this.graph = p.graph || Graphs.TABS[scene][0][0];
    if (p.view === '3d' && !this.locks.has('dimension')) { this.is3d = true; this.fit3d(); } if (p.cam && this.is3d) this.cam.setView(p.cam); if (p.cross) this.show.cross = true; this.putAway(); this.bump(); return true; }
  // a whole set-up (a preset, a share link, a task); `fresh` makes it the one "changed" is measured from
  use(setup, fresh) { const was = this.setup && this.setup.scene; this.setup = Setup.normalize(setup); if (this.setup.preset && !PRESET(this.setup.scene, this.setup.preset)) delete this.setup.preset;
    if (fresh) { this.origin = Setup.clone(this.setup); this.history.clear(); this.presetKey = this.setup.preset || null; this.cam.pan = { x: 0, y: 0, z: 0 }; }   // (a new bench starts unpanned)
    if (was !== this.setup.scene) this.graph = Graphs.TABS[this.setup.scene][0][0];
    this.sel = null; this.playing = false; this.build(); this.scales(); this.fit(); this.fit3d(); }
  get preset() { return this.setup.preset ? PRESET(this.scene, this.setup.preset) : null; }
  build() { const s = this.setup; this.world = s.scene === 'turntable' ? new Turntable(s) : s.scene === 'ramp' ? new RampRace(s) : new Beam(s); this.labels = Setup.labels(s); this.seen = 0; this._ahead = null;
    this.hint = s.scene === 'ramp' && !s.parts.length ? 'Use + Add to put something at the top of the ramp' : ''; this.bump(); }
  // the whole run worked out ahead (the turntable's events: what the panel predicts and the task summary reports)
  get ahead() { if (!this._ahead) { const w = this.scene === 'turntable' ? new Turntable(this.setup) : this.scene === 'ramp' ? new RampRace(this.setup) : new Beam(this.setup); w.advance(Turntable.TMAX); this._ahead = w; } return this._ahead; }
  // arrow scales, fixed when a set-up is loaded (so that editing a value changes an arrow's length, not the scale)
  scales() { const s = this.setup; this.scales3(); if (s.scene === 'turntable') this.k.F = 0.55 * s.platform.R / Math.max(4, ...Setup.ofKind(s, 'force').map((f) => f.F));
    else if (s.scene === 'ramp') { const w = this.world, vmax = Math.max(1, ...w.bodies.map((b) => w.predict(b).vBottom)); this.k.v = Math.min(0.25, 0.9 / vmax); }
    else { const fs = this.world.forces().map((f) => V.len(f.F)); this.k.F = 0.8 / Math.max(10, ...fs); } }
  // the 3D view's arrow scales (metres per unit), fixed when a set-up is loaded so that lengths compare over a run
  scales3() { const s = this.setup, k = this.k3, big = (xs) => Math.max(1e-9, ...xs.map(Math.abs));
    if (s.scene === 'turntable') { const R = s.platform.R, rec = this.ahead.rec, fs = Setup.ofKind(s, 'force');
      k.w = 0.8 * R / big(rec.map((r) => r.w)); k.L = 0.8 * R / big(rec.map((r) => r.L)); k.a = 0.6 * R / big(rec.map((r) => r.a)); k.t = 0.6 * R / big([...rec.map((r) => r.tau), ...fs.map((f) => V3.len(Turntable.tauVec(f)))]);
      k.F = 0.55 * R / Math.max(4, ...fs.map((f) => f.F)); }
    else if (s.scene === 'ramp') { const w = this.world; k.w = 0.45 / big(w.bodies.map((b) => w.predict(b).wBottom)); }
    else { const w = this.world; k.t = 0.75 / big(w.torques(s.pivot).map((f) => f.tau)); } }
  box() { const s = this.setup;
    if (s.scene === 'turntable') { const R = Math.max(s.platform.R, ...Setup.ofKind(s, 'drop').map((d) => d.R)); return { x0: -1.5 * R, x1: 1.5 * R, y0: -1.18 * R, y1: 1.18 * R }; }
    if (s.scene === 'ramp') { const w = this.world, x0 = -0.3, x1 = w.wall + 0.05, span = x1 - x0; return { x0, x1: x1 + 0.03 * span, y0: -0.15, y1: w.H + 0.25 + 0.07 * span, px: { r: 22 * SCENES.ramp.lanes } }; }
    // (the beam: room under it for the support forces, drawn up to it, and above it for the loads and any force pointing up)
    const w = this.world, up = Math.max(0.55, ...w.loads.map((p) => 0.2 * Math.cbrt(p.m / 10) + 0.35), ...w.pushes.map((f) => Beam.push(f).y * this.k.F + 0.3)),
      down = Math.max(0, ...w.forces().filter((f) => f.kind === 'support').map((f) => Math.max(0, f.F.y) * this.k.F - s.beam.h + 0.15));
    const tips = w.pushes.map((f) => f.x + Beam.push(f).x * this.k.F), hook = Math.max(0, ...s.parts.filter((p) => p.rope).map((p) => s.beam.h + p.x * Math.tan(Angle.rad(180 - p.dir)) + 0.3));
    // (a beam that tips: room for where it ends up, its high end and the load on it)
    const a = w.pivot ? this.ahead : null, ends = a ? [a.pos(0), a.pos(s.beam.L)] : [], top = Math.max(s.beam.h + up, ...ends.map((e) => e.y + up));
    return { x0: Math.min(-0.45, ...tips.map((x) => x - 0.35), ...ends.map((e) => e.x - 0.45)), x1: Math.max(s.beam.L + 0.45, ...tips.map((x) => x + 0.35), ...ends.map((e) => e.x + 0.45)), y0: -0.12 - down, y1: Math.max(top, hook) }; }
  fit() { this.view.fit(this.box()); this.dirty = true; }

  // ---- the 3D view ----
  // students' coordinates (x, y in the 2D picture, z out of its page) -> the camera's frame (Z up)
  toCam(p) { return this.scene === 'turntable' ? p : { x: p.x, y: -p.z, z: p.y }; }
  fromCam(p) { return this.scene === 'turntable' ? p : { x: p.x, y: p.z, z: -p.y }; }
  setDim(on) { on = !!on; if (on === this.is3d || this.locks.has('dimension')) return false; this.is3d = on; if (on) this.fit3d(); this.bump(); return true; }
  // frame the camera on the scene; keep the view the student picked
  fit3d() { const s = this.setup, c = this.cam, kind = s.scene === 'turntable' ? 'turntable' : 'side', newKind = c.kind !== kind; c.kind = kind; let tgt, size;
    if (s.scene === 'turntable') { const R = Math.max(s.platform.R, ...Setup.ofKind(s, 'drop').map((d) => d.R)); tgt = { x: 0, y: 0, z: 0.95 * s.platform.R }; size = 1.12 * R; }
    else { const b = this.box(), depth = s.scene === 'ramp' ? Lab.LANE * SCENES.ramp.lanes : 0.3; tgt = this.toCam({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: -depth / 2 }); size = 0.5 * Math.hypot(b.x1 - b.x0, b.y1 - b.y0, depth) * (s.scene === 'ramp' ? 0.6 : 0.62); }
    if (newKind || !c.view) c.setView(c.view && !newKind ? c.view : 'tilt'); c.frame(tgt, size); this.dirty = true; }
  camView(k) { if (this.locks.has('view')) return false; const ok = this.cam.setView(k); this.bump(); return ok; }
  // Shift+drag in 3D: slide the scene with the pointer. Only the camera's target moves: not the set-up, the summary
  // (which gives the camera's angles and zoom), the share link or what has changed. A task's lock=view stops it.
  slide(x0, y0, x1, y1) { if (this.locks.has('view') || !this.is3d) return false; this.cam.panBy(x0, y0, x1, y1); this.bump(); return true; }
  static LANE = 0.32;

  // ---- the rules of a task ----
  // lock words cover settings; a part is locked by its id
  lockedKey(key) { if (this.locks.has('all')) return true; for (const w of this.locks) { const ks = LOCK_KEYS[w]; if (ks && ks.includes(key)) return true; } if (key === 'g' && this.locks.has('gravity')) return true;
    return false; }
  canEdit(key) { return !this.lockedKey(key); }
  get canDim() { return !this.locks.has('dimension'); }
  canEditPart(id) { if (this.locks.has('all') || this.locks.has(id)) return false; const p = Setup.part(this.setup, id); return !(p && p.kind === 'support' && this.locks.has('supports')); }
  // one setting of one part (lock=w1.m)
  canEditField(id, key) { return this.canEditPart(id) && !this.locks.has(id + '.' + key); }
  fieldLocked(id) { for (const w of this.locks) if (w.startsWith(id + '.')) return true; return false; }
  canDrag(id) { return id === 'pivot' ? this.canEdit('pivot') : this.canEditPart(id); }
  kinds() { return Object.keys(SCENES[this.scene].parts).filter((k) => !this.allow || this.allow.includes(k)); }
  canAdd(kind) { const S = SCENES[this.scene], K = S.parts[kind]; if (!K || (this.allow && !this.allow.includes(kind)) || this.locks.has('all')) return false; if (this.scene === 'beam' && kind === 'support' && this.locks.has('supports')) return false;
    return K.lane ? this.setup.parts.length < S.lanes : Setup.ofKind(this.setup, kind).length < K.max; }
  canRemove(id) { const p = Setup.part(this.setup, id); if (!p || !this.canEditPart(id) || this.fieldLocked(id)) return false; const K = SCENES[this.scene].parts[p.kind]; return !(K.min && Setup.ofKind(this.setup, p.kind).length <= K.min); }
  vis(key) { return !this.hideKeys.has(key) && (!Lab.LATER.has(key) || this.has(key) || this.showKeys.has(key)); }

  // ---- staged controls (65-stage.js): which controls and read-outs are there ----
  static LATER = new Set(['cross', 'forces', 'arms', 'tau', 'I', 'K', 'L']);
  get staged() { return this.stage > 0 && !this.allControls; }
  has(word) { return !word || !this.staged || (Stage.FROM[word] || Stage.LAST) <= this.stage; }
  hasGraph(k) { return k === 'off' || k === 'rotation' || this.has('graph.' + k) || this.opened.graph === k; }
  // a setting the stage has no box for, unless it is in use: weights that slide, a force out of the plane
  hasField(part, key) { if (/^slide\./.test(key)) return this.has('slide') || Setup.ofKind(this.setup, 'weight').some((w) => Math.abs(w.to - w.r) > 1e-9);
    if (part && part.kind === 'weight' && key === 'to') return this.has('slide') || Math.abs(part.to - part.r) > 1e-9; return !(part && part.kind === 'force' && key === 'tilt') || this.has('tilt') || !!part.tilt; }
  setStage(n) { this.stage = n; this.allControls = false; this.opened = { setup: Setup.clone(this.setup), key: this.presetKey, graph: this.graph, is3d: this.is3d, show: { ...this.show } }; this.putAway(); this.bump(); }
  setAll(on) { if (!this.stage) return; this.allControls = !!on; const o = this.opened;
    if (on) { for (const k of ['forces', 'cross', 'arms']) if (!this.hideKeys.has(k) && (Stage.FROM[k] > this.stage)) this.show[k] = o.show[k]; } else this.goBack(); this.putAway(); this.bump(); }
  // the switches a stage has no button for, as they stand when the bench opens
  putAway() { if (!this.staged) return; for (const k of ['forces', 'cross', 'arms']) if (!this.vis(k)) this.show[k] = false; if (!this.has('slow')) this.speed = 1;
    if (!this.hasGraph(this.graph)) this.graph = Graphs.TABS[this.scene].some(([k]) => k === this.opened.graph) ? this.opened.graph : 'off'; }
  // back from All controls: another scene or preset, parts put on or taken off, the shape, g or the view, when the stage has
  // no button for them, go back to what the page opened (in a task its own locks look after the set-up)
  goBack() { const o = this.opened, s = this.setup, ids = (x) => x.parts.map((p) => p.id).join(), kind = (x) => JSON.stringify([x.scene, x.platform && x.platform.shape, x.g]);
    if (!this.task && (kind(s) !== kind(o.setup) || this.presetKey !== o.key || (!this.has('add') && ids(s) !== ids(o.setup)))) { this.use(Setup.clone(o.setup), true); this.presetKey = o.key; this.graph = o.graph; }
    if (this.is3d !== o.is3d) this.setDim(o.is3d); }
  // Is the change from set-up a to set-up b allowed by the task's rules? The catch-all behind every edit, whatever made it.
  lawful(a, b) { if (!a || !b || a.scene !== b.scene) return false;
    for (const f of SCENES[b.scene].settings) if (JSON.stringify(Setup.get(a, f.key)) !== JSON.stringify(Setup.get(b, f.key)) && this.lockedKey(f.key)) return false;
    if (a.g !== b.g && !this.canEdit('g')) return false;
    const A = new Map(a.parts.map((p) => [p.id, p])), B = new Map(b.parts.map((p) => [p.id, p])), lockedPart = (p) => this.locks.has('all') || this.locks.has(p.id) || (p.kind === 'support' && this.locks.has('supports'));
    for (const [id, p] of A) { const q = B.get(id); if ((!q || JSON.stringify(p) !== JSON.stringify(q)) && lockedPart(p)) return false; if (!q && this.fieldLocked(id)) return false;
      if (q) for (const k of Object.keys(p)) if (JSON.stringify(p[k]) !== JSON.stringify(q[k]) && this.locks.has(id + '.' + k)) return false; }
    for (const [id, q] of B) if (!A.has(id) && (lockedPart(q) || (this.allow && !this.allow.includes(q.kind)))) return false;
    return true; }

  // ---- editing (each change starts the clock again from t = 0) ----
  edit(fn) { const before = JSON.stringify(this.setup), s = Setup.clone(this.setup); fn(s); const next = Setup.normalize(s); if (this.setup.preset && JSON.stringify({ ...next, preset: 0 }) !== JSON.stringify({ ...this.setup, preset: 0 })) delete next.preset;
    if (JSON.stringify(next) === before) return false; if ((this.task || this.locks.size) && !this.lawful(this.setup, next)) { this.say('That is fixed for this task.'); return false; } if (this.dragging) this.dragChanged = true; else if (this.typing) { if (!this.typing.rec) { this.history.record(before); this.typing.rec = true; } } else this.history.record(before); this.setup = next; this.playing = false; this.build(); return true; }
  setField(id, key, v) { if (id) { const p = Setup.part(this.setup, id); if (!p || !this.canEditField(id, key)) return false; const f = Setup.fields(this.scene, p.kind).find((x) => x.key === key); if (!f) return false;
      const c = Setup.clean(f, v, this.setup); if (c === undefined) return false; return this.edit((s) => { const q = Setup.part(s, id); const same = q.kind === 'weight' && this.scene === 'turntable' && key === 'r' && Math.abs(q.to - q.r) < 1e-9; q[key] = c; if (same) q.to = c; }); }
    if (key === 'g') { if (!this.canEdit('g')) return false; return this.edit((s) => { s.g = Number(v); }); }
    const f = Setup.fields(this.scene).find((x) => x.key === key); if (!f || !this.canEdit(key)) return false; const c = Setup.clean(f, v, this.setup); if (c === undefined) return false;
    const kBefore = this.scene === 'ramp' ? this.setup.ramp.muK : 0, done = this.edit((s) => Setup.put(s, key, c));
    // μk may not be more than μs: a bigger μk comes down to μs, and lowering μs below μk brings μk down with it (normalize does it; say so)
    if (this.scene === 'ramp' && (key === 'ramp.muK' || key === 'ramp.muS')) { const r = this.setup.ramp;
      if (key === 'ramp.muK' && c > r.muK + 1e-12) this.say('Kinetic friction cannot be more than static friction, so μk was set to ' + Fmt.plain(r.muK) + ', the same as μs.');
      else if (key === 'ramp.muS' && done && kBefore > r.muK + 1e-12) this.say('Kinetic friction cannot be more than static friction, so μk was lowered to ' + Fmt.plain(r.muK) + ' with μs.'); }
    return done; }
  // ---- the task's knob (08-task-knob.js): "w2.x" is setting x of part w2, "force.F" of the force the student added last,
  // and a setting of the scene itself goes by its own name ("omega0", "ramp.angle") ----
  // (what: 'w2.x', 'ramp.angle'; 'w1.to+w2.to' sets both; 'w2.d' is a load's distance to the right of the pivot, as the page counts it)
  knob(refresh) { const one = this.knobs(refresh), first = (w) => String(w).split('+')[0], arm = (w) => (/^(\w+)\.d$/.test(w) ? w.replace(/d$/, 'x') : null);
    return { get: (w) => { const a = arm(w), g = one.get(a || first(w)); return a && g ? { v: Math.round((g.v - this.setup.pivot) * 1e6) / 1e6, min: g.min - this.setup.pivot, max: g.max - this.setup.pivot, step: g.step } : g; },
      put: (w, n) => { const a = arm(w); if (a) one.put(a, n + this.setup.pivot); else for (const k of String(w).split('+')) one.put(k, n); },
      keep: (w) => one.keep(arm(w) || first(w)) }; }
  knobs(refresh) { const S = () => this.setup, at = (w) => { const i = String(w).indexOf('.'), id = w.slice(0, i), key = w.slice(i + 1); if (Setup.fields(this.scene).some((f) => f.key === w)) return { p: null, key: w, f: Setup.fields(this.scene).find((x) => x.key === w) };
        const p = Setup.part(S(), id) || Setup.ofKind(S(), id).pop() || null; return p ? { p, key, f: Setup.fields(this.scene, p.kind).find((x) => x.key === key) } : null; };
    return { get: (w) => { const a = at(w); if (!a || !a.f || !(a.p ? this.canEditField(a.p.id, a.key) : this.canEdit(a.key))) return null; return { v: Setup.get(a.p || S(), a.key), min: Setup.limit(a.f.min, S()), max: Setup.limit(a.f.max, S()), step: a.f.step }; },
      put: (w, n) => { const a = at(w); if (a) { this.setField(a.p ? a.p.id : null, a.key, n); refresh(); } },
      // (with nothing picked, the part the task is about is picked: its box is what the panel shows)
      keep: (w) => { const a = at(w); if (!this.sel && a && (a.p || this.scene === 'ramp')) { this.select(a.p ? a.p.id : 'scene'); refresh(); } } }; }
  add(kind) { if (!this.canAdd(kind)) { this.say('That cannot be added here.'); return null; } let id = null;
    this.edit((s) => { const K = SCENES[s.scene].parts[kind], p = { kind, ...K.make(s) }; id = Setup.newId(s, kind); p.id = id; if (s.scene === 'beam' && kind === 'support') p.x = Setup.ofKind(s, 'support')[0].x <= s.beam.L / 2 ? s.beam.L * 0.9 : s.beam.L * 0.1;
      if (s.scene === 'turntable' && kind === 'weight') p.ang = [0, 180, 90, -90, 45, -135][Setup.ofKind(s, 'weight').length % 6]; s.parts.push(p); });
    this.sel = id; return id; }
  remove(id) { if (!this.canRemove(id)) return false; if (this.sel === id) this.sel = null; return this.edit((s) => { s.parts = s.parts.filter((p) => p.id !== id); }); }
  select(id) { this.sel = id || null; this.bump(); }
  undo() { const s = this.history.undo(JSON.stringify(this.setup)); if (!s) return false; this.setup = JSON.parse(s); this.playing = false; if (this.sel && this.sel !== 'scene' && !Setup.part(this.setup, this.sel)) this.sel = null; this.build(); return true; }
  redo() { const s = this.history.redo(JSON.stringify(this.setup)); if (!s) return false; this.setup = JSON.parse(s); this.playing = false; this.build(); return true; }
  // a student's saved work (a set-up code) put back on the bench; "changed" and Start over still go from the task's set-up.
  // Refused (false) if it is not a set-up, or in a task if it is another scene or breaks a lock.
  restore(code) { const o = typeof code === 'string' ? Setup.decode(code) : code && typeof code === 'object' ? code : null; if (!o) return false; const next = Setup.normalize(o);
    if (this.task && (next.scene !== this.scene || !this.lawful(this.origin, next))) return false;
    const was = this.scene; this.setup = next; this.playing = false; if (was !== next.scene) this.graph = Graphs.TABS[next.scene][0][0]; this.sel = null; this.history.clear(); this.build(); this.scales(); this.fit(); this.fit3d(); return true; }
  // back to where this bench started: the task's set-up, or the preset
  restart() { const p = this.preset; if (this.task || !p) this.use(Setup.clone(this.origin), false); else this.load(this.scene, p.key); this.putAway(); this.history.clear(); }

  // ---- typing into a number box: the bench follows the number as it is typed, and the whole entry is one undo step;
  //      Escape (cancel) puts back what was there before the typing began ----
  typeStart() { if (!this.typing) this.typing = { rec: false }; }
  typeEnd(cancel) { const t = this.typing; this.typing = null; if (cancel && t && t.rec && this.undo()) this.history.future.pop(); }
  // ---- dragging on the canvas: one undo step per drag ----
  beginDrag() { this.dragBefore = JSON.stringify(this.setup); this.dragging = true; this.dragChanged = false; }
  endDrag() { if (this.dragging && this.dragChanged) this.history.record(this.dragBefore); this.dragging = false; }
  static snap(x, step) { return Math.round(x / step) * step; }
  // where a part goes when dragged to p (bench metres)
  dragTo(id, role, p) { const s = this.setup, part = Setup.part(s, id);
    if (role === 'pivot') { if (!this.canEdit('pivot')) return false; const x = Math.max(0, Math.min(s.beam.L, Lab.snap(p.x, 0.05))); return this.edit((q) => { q.pivot = x; }); }
    if (role === 'rampTop') { if (!this.canEdit('ramp.angle')) return false; const L = s.ramp.length, a = Math.round(Angle.deg(Math.asin(Math.max(0.05, Math.min(0.99, p.y / L))))); return this.edit((q) => { q.ramp.angle = a; }); }
    if (!part || !this.canEditPart(id)) return false;
    if (s.scene === 'turntable') { const R = s.platform.R, r = Math.min(R, Lab.snap(V.len(p), 0.01)), ang = Angle.wrap(Lab.snap(Angle.of(p), 5));
      if (part.kind === 'weight') return this.edit((q) => { const w = Setup.part(q, id), still = Math.abs(w.to - w.r) < 1e-9; w.r = r; w.ang = ang; if (still) w.to = r; });
      if (part.kind === 'force' && role === 'tail') return this.edit((q) => { const f = Setup.part(q, id); if (this.canEditField(id, 'r')) f.r = r; if (this.canEditField(id, 'pos')) f.pos = ang; });
      if (part.kind === 'force' && role === 'tip') { const A = V.polar(part.pos, part.r), d = V.sub(p, A), F = Math.min(200, Lab.snap(V.len(d) / this.k.F / Math.cos(Angle.rad(part.tilt || 0)), 0.5)), dir = Angle.wrap(Lab.snap(Angle.of(d) - part.pos, 5));
        return this.edit((q) => { const f = Setup.part(q, id); if (this.canEditField(id, 'F')) f.F = F; if (this.canEditField(id, 'dir')) f.dir = dir; }); }
      return false; }
    if (s.scene === 'beam') { const x = Math.max(0, Math.min(s.beam.L, Lab.snap(p.x, 0.05)));
      if (part.kind === 'force' && role === 'tip') { const A = { x: part.x, y: s.beam.h }, d = V.sub(p, A), F = Math.min(2000, Lab.snap(V.len(d) / this.k.F, 1)), dir = Angle.wrap(Lab.snap(Angle.of(d), 5)); return this.edit((q) => { const f = Setup.part(q, id); if (this.canEditField(id, 'F')) f.F = F; if (this.canEditField(id, 'dir')) f.dir = dir; }); }
      return this.edit((q) => { Setup.part(q, id).x = x; }); }
    return false; }

  // ---- the clock ----
  play() { if (this.world.ended) this.build(); if (this.scene === 'beam' && this.world.pivot && this.view.auto && !this.is3d) this.fit(); if (this.world.t < (this.world.rec[this.world.rec.length - 1] || { t: 0 }).t - 1e-9) this.world.truncate(); this.playing = true; this.outbox.push({ type: 'event', name: 'run-start', data: { t: Fmt.r6(this.time) } }); this.bump(); }
  pause() { if (!this.playing) return; this.playing = false; this.outbox.push({ type: 'event', name: 'paused', data: { t: Fmt.r6(this.time) } }); this.bump(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  reset() { this.playing = false; this.build(); }
  step() { this.playing = false; if (this.world.ended) return; this.world.advance(this.speed / 30); this.drain(); this.bump(); }
  tick(dt) { if (!this.playing) return false; this.world.advance(Math.min(dt, 0.1) * this.speed); this.drain(); if (this.world.ended) { this.playing = false; this.bump(); } this.dirty = true; return true; }
  // run straight on to time t and stop there (for a link that opens mid-run)
  runTo(t) { t = Math.max(0, Math.min(60, Number(t) || 0)); this.build(); this.world.advance(t); this.drain(); this.playing = false; this.bump(); }
  seek(t) { const w = this.world; if (!w.rec.length) return false; this.playing = false; w.restore(w.at(Math.max(0, t))); this.bump(); return true; }
  // the world's new events: a word on the canvas, and a message for the page around
  drain() { const ev = this.world.events; for (; this.seen < ev.length; this.seen++) { const e = ev[this.seen], L = this.labels, nm = e.id ? (L.get(e.id) || { name: e.id }).name : '';
      const name = e.name === 'end' ? 'run-end' : e.name === 'drop' ? 'landed' : e.name; const data = { t: Fmt.r6(e.t) }; if (e.id) data.id = e.id; if (e.before) { data.before = Lab.r6(e.before); data.after = Lab.r6(e.after); }
      this.outbox.push({ type: 'event', name, data });
      if (e.name === 'drop') this.say('The ' + (this.world.drop.shape === 'disk' ? 'disk' : 'ring') + ' has landed: L is the same as just before.');
      else if (e.name === 'finish') this.say(nm + ' crosses the finish line, ' + this.place(e.id) + '.');
      else if (e.name === 'tipped') this.say('The beam has tipped until an end reached the floor.');
      else if (e.name === 'stopped' && this.scene === 'turntable') this.say('Friction has stopped it.'); } }
  static r6(o) { const out = {}; for (const k of Object.keys(o)) out[k] = typeof o[k] === 'number' ? Fmt.r6(o[k]) : o[k]; return out; }
  // "1st", "2nd" ... in the race
  place(id) { const i = this.world.order.indexOf(id); return i < 0 ? '' : ['1st', '2nd', '3rd', '4th'][i]; }

  // ---- what is drawn ----
  hide(on) { on = !!on; if (on === this.hidden) return; this.hidden = on; this.bump(); }
  toggleShow(k) { if (!(k in this.show) || this.hideKeys.has(k)) return; this.show[k] = !this.show[k]; this.bump(); }
  setGraph(k) { const ok = k === 'off' || Graphs.TABS[this.scene].some(([x]) => x === k); if (!ok) return false; this.graph = k; this.bump(); return true; }

  // ---- the state summary, for the page that set the task (see README) ----
  summary() { const s = this.setup, w = this.world, r = Fmt.r6, L = this.labels, sum = { v: 1, lab: 'rotation-lab', scene: s.scene, preset: s.preset || null, view: this.is3d ? '3d' : '2d', g: s.g, parts: [], settings: {}, derived: {}, run: { running: this.playing, t: r(w.t), ended: !!w.ended }, changed: Setup.diff(this.origin, s) };
    const name = (id) => (L.get(id) || { name: id }).name;
    if (s.scene === 'turntable') { const P = s.platform; sum.settings = { omega0: s.omega0, friction_torque: s.fric, slide_at: s.slide.at, slide_duration: s.slide.dur };
      sum.parts.push({ kind: 'platform', id: 'platform', shape: P.shape, M: P.M, R: P.R, I: r(w.Ip) });
      for (const p of s.parts) { if (p.kind === 'weight') sum.parts.push({ kind: 'weight', id: p.id, name: name(p.id), m: p.m, r: p.r, r_to: p.to, angle_deg: p.ang, I: r(p.m * p.r * p.r) });
        else if (p.kind === 'drop') sum.parts.push({ kind: 'drop', id: p.id, name: name(p.id), shape: p.shape, m: p.m, R: p.R, at: p.at, I: r(SHAPES[p.shape].c * p.m * p.R * p.R) });
        else sum.parts.push({ kind: 'force', id: p.id, name: name(p.id), F: p.F, r: p.r, angle_deg: p.dir, position_deg: p.pos, tilt_deg: p.tilt || 0, at: p.at, duration: p.dur, torque: r(Turntable.torque(p)),
          r_vec: V3.arr(Turntable.rVec(p)), F_vec: V3.arr(Turntable.FVec(p)), tau_vec: V3.arr(Turntable.tauVec(p)) }); }
      const a = this.ahead, ev = (n) => a.events.find((e) => e.name === n), drop = ev('drop'), st = (o) => (o ? Lab.r6({ I: o.I, omega: o.omega, L: o.L, K: o.K }) : null);
      const t0 = new Turntable(s), start = { I: t0.Inow, omega: t0.omega, L: t0.L, K: t0.K };
      sum.derived = { I: r(w.Inow), omega: r(w.omega), L: r(w.L), K: r(w.K), alpha: r(w.alpha), tau_net: r(w.tauNet), theta: r(w.th), turns: r(w.th / (2 * Math.PI)),
        torques: [...w.forces.map((f) => ({ id: f.id, kind: 'applied', tau: r(Turntable.torque(f)), on: w.on(f, w.t) })), ...(s.fric ? [{ id: 'friction', kind: 'friction', tau: r(w.tauFr(w.t)) }] : [])],
        vectors: { omega: [0, 0, r(w.omega)], L: [0, 0, r(w.L)], alpha: [0, 0, r(w.alpha)], tau_net: [0, 0, r(w.tauNet)] },
        start: Lab.r6(start), drop: drop ? { at: r(drop.t), done: w.dropped, before: st(drop.before), after: st(drop.after), K_lost: r(drop.before.K - drop.after.K) } : null, slide: null, end: st(a.state()) };
      if (a.sliding) { const t1 = s.slide.at, t2 = s.slide.at + s.slide.dur, b = new Turntable(s); b.advance(t1); const bs = b.state(); b.advance(t2 - t1); sum.derived.slide = { at: t1, until: r(t2), done: w.t >= t2 - 1e-9, before: st(bs), after: st(b.state()) }; } }
    else if (s.scene === 'ramp') { sum.settings = { angle_deg: s.ramp.angle, length: s.ramp.length, mu_s: s.ramp.muS, mu_k: s.ramp.muK, start_distance: r(w.D) };
      for (const b of w.bodies) { const p = w.predict(b), e = w.energy(b); sum.parts.push({ kind: b.kind, id: b.id, name: name(b.id), lane: b.lane + 1, m: b.m, R: b.R, c: r(b.c), I: r(b.I) });
        (sum.derived.objects = sum.derived.objects || []).push({ id: b.id, rolls: b.rolls, a: r(p.a), alpha: r(p.alpha), friction: r(p.friction), friction_kind: p.frictionKind, mu_needed: r(p.needMu), t_bottom: r(p.tBottom), v_bottom: r(p.vBottom),
          now: { s: r(b.u), v: r(b.v), omega: r(b.w), omega_vec: [0, 0, r(-b.w)], K_trans: r(e.K), K_rot: r(e.Kr), U_g: r(e.U), heat_skid: r(Math.max(0, w.E0[w.bodies.indexOf(b)] - e.K - e.Kr - e.U - e.S)), heat_sand: r(e.S), in_sand: !!b.sand, finished: b.tFinish != null, t_finish: b.tFinish == null ? null : r(b.tFinish) } }); }
      sum.derived.objects = sum.derived.objects || []; sum.derived.predicted_order = w.bodies.slice().sort((a, b) => w.predict(a).tBottom - w.predict(b).tBottom || a.lane - b.lane).map((b) => b.id);
      sum.run.order = w.order; }
    else { sum.settings = { L: s.beam.L, M: s.beam.M, h: s.beam.h, pivot_x: s.pivot };
      sum.parts.push({ kind: 'beam', id: 'beam', L: s.beam.L, M: s.beam.M });
      for (const p of s.parts) sum.parts.push(p.kind === 'force' ? { kind: 'force', id: p.id, name: name(p.id), F: p.F, x: p.x, angle_deg: p.dir } : p.kind === 'weight' ? { kind: 'weight', id: p.id, name: name(p.id), m: p.m, x: p.x } : { kind: 'support', id: p.id, name: name(p.id), x: p.x });
      const T = w.torques(s.pivot), net = T.reduce((a, f) => V.add(a, f.F), { x: 0, y: 0 }), st = w.statics;
      sum.derived = { balanced: st.balanced, tips: st.tips ? { about: st.tips.about, way: st.tips.way > 0 ? 'ccw' : 'cw' } : null, lifts: !!st.lifts,
        supports: T.filter((f) => f.kind === 'support').map((f) => ({ id: f.id, type: w.isPin(f.id) ? 'pin' : 'roller', sym: 'F_' + w.sub(f, this.labels), x: f.x, Fx: r(f.F.x), Fy: r(f.F.y) })),
        forces: T.map((f) => ({ id: f.id, kind: f.kind, sym: 'F' + (w.sub(f, this.labels) ? '_' + w.sub(f, this.labels) : ''), x: r(f.x), Fx: r(f.F.x), Fy: r(f.F.y), torque: r(f.tau), tau_vec: [0, 0, r(f.tau)] })), pivot_x: s.pivot, net_torque: r(T.reduce((a, f) => a + f.tau, 0)), net_force: { x: r(net.x), y: r(net.y) },
        angle_deg: r(Angle.deg(w.phi)), omega: r(w.w), alpha: r(w.alpha) }; }
    if (this.is3d) sum.camera = this.cam.state; return sum; }
}
