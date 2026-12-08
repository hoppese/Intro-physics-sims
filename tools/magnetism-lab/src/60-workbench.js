// =====================================================================
// Workbench -- the bench as the page sees it: the scene, the selection,
// the view, undo, the Values switch, the run (particles moving), a task's
// limits, and the cached Field, forces and Ampère result (worked out again
// when anything changes). Every change goes through here.
// =====================================================================
class Workbench {
  constructor() { this.scene = new Scene(); this.history = new History(); this.view = new View(); this.pan3 = { x: 0, y: 0, z: 0 }; this.selId = null; this.hoverId = null; this.values = true; this.snap = true;
    this.rev = 1; this.dirty = true; this.dragging = false; this.notice = null; this.task = Task.none(); this.base = null; this.changedIds = new Set(); this.presetKey = null; this.motion = null; this.running = false; this.outbox = []; }
  get field() { if (this._fk !== this.rev) { this._f = new Field(this.scene); this._fk = this.rev; } return this._f; }
  get selected() { return this.selId ? this.scene.get(this.selId) : null; }
  get is3d() { return this.scene.opts.mode === '3d'; }
  get cam() { const zs = [this.scene.opts.sliceZ || 0]; for (const p of this.scene.parts) if (typeof p.z === 'number' && p.kind !== 'uniform' && p.kind !== 'efield') zs.push(p.z); return new Cam({ ...this.scene.opts.cam, pan: this.pan3, cz: (Math.min(...zs) + Math.max(...zs)) / 2 }, this.view); }
  // ---- what is where right now (a particle may be part-way through a run) ----
  live(p) { const m = this.motion && this.motion.get(p.id); return m ? { r: m.r, v: m.v, trail: m.trail, gone: m.gone } : { r: p.pos, v: p.vel || V.zero(), trail: null, gone: false }; }
  livePos(p) { return p.kind === 'particle' ? this.live(p).r : p.pos; }
  // the field at a point with each source's part (a total under a millionth of its largest part is rounding, and reads 0)
  fieldAt(p) { const f = this.field, pos = p.pos || p, B = f.B(pos), parts = f.contributions(pos), big = Math.max(0, ...parts.map((c) => V.len(c.B))), zero = parts.length > 1 && V.len(B) < 1e-6 * big;
    return { B: zero ? V.zero() : B, parts, zero }; }
  // every force the bench shows, worked out once per change (and per step of a run)
  forces() { const key = this.rev + ':' + (this.motion ? this.motion.t : -1); if (this._Fk === key) return this._F; const f = this.field, sc = this.scene, out = { particles: [], segs: [], wires: [], loops: [], dipoles: [] };
    for (const p of sc.particles) { const st = this.live(p); if (st.gone) continue; const L = f.lorentz(p.q, st.r, st.v); out.particles.push({ id: p.id, F: L.F, Fm: L.Fm, Fe: L.Fe, B: L.B, E: L.E, orbit: Motion.orbit(p.q, p.m, st.v, L.B) }); }
    for (const p of sc.ofKind('seg')) out.segs.push({ id: p.id, F: f.segForce(p.A, p.B, p.I, p.id) });
    for (const p of sc.ofKind('wire')) { const r = f.wireForce(p); out.wires.push({ id: p.id, perL: r.perL, B: r.B }); }
    // (a torque or force smaller than a billionth of its natural size, m·B or N·I·perimeter·B, is rounding and reads 0)
    const crumb = (v, k) => (V.len(v) < 1e-9 * k ? V.zero() : v);
    for (const p of sc.ofKind('loop')) { const r = f.loopForce(p), Bc = Math.max(V.len(r.B), ...r.sides.map((s) => V.len(f.B(s.mid, p.id))), 1e-30), k = V.len(r.m) * Bc, kF = Math.abs(p.N * p.I) * 2 * Math.PI * p.R * Bc;
      out.loops.push({ id: p.id, F: crumb(r.F, kF), tau: crumb(r.tau, k), m: r.m, sides: r.sides, B: r.B, flux: f.flux(p) }); }
    for (const p of [...sc.ofKind('magnet'), ...sc.ofKind('sol')]) { const r = f.dipoleForce(p), k = V.len(r.m) * Math.max(V.len(r.B), 1e-30); out.dipoles.push({ id: p.id, F: r.F, tau: crumb(r.tau, k), m: r.m, B: r.B, U: r.U }); }
    this._Fk = key; this._F = out; return out; }
  ampere() { const a = this.scene.amp; if (!a) return null; if (this._Ak !== this.rev) { this._A = Ampere.of(this.field, this.scene, a); this._Ak = this.rev; } return this._A; }
  label(p) { return this.scene.label(p); }

  // ---- the run ----
  get hasRun() { return this.scene.particles.length > 0; }
  play() { if (!this.hasRun || this.task.lock.has('run')) return; if (!this.motion || this.motion.ended) { this.motion = new Motion(this.scene, this.field); this.outbox.push({ type: 'event', name: 'run-start', data: {} }); } this.running = true; this.dirty = true; }
  pause() { if (!this.running) return; this.running = false; this.dirty = true; this.outbox.push({ type: 'event', name: 'pause', data: { t: R6(this.motion ? this.motion.t : 0) } }); }
  resetRun() { const had = !!this.motion; this.motion = null; this.running = false; this.dirty = true; return had; }
  tick(dt) { if (!this.running || !this.motion) return false; const m = this.motion, n0 = m.events.length, alive = m.step(Math.min(dt, 0.05)); for (const e of m.events.slice(n0)) this.outbox.push({ type: 'event', name: e.name, data: { id: e.id, t: R6(e.t) } });
    if (!alive) { this.running = false; this.outbox.push({ type: 'event', name: 'run-end', data: { t: R6(m.t), why: m.why } }); } this.dirty = true; return true; }
  // run straight to time t (s) and stop there (a link's t=, for "look at this moment")
  runTo(t) { if (!this.hasRun) return; this.motion = new Motion(this.scene, this.field); for (let i = 0; i < 20000 && this.motion.t < t && !this.motion.ended; i++) this.motion.step(Math.min(0.02, (t - this.motion.t) / this.motion.rate)); this.running = false; this.dirty = true; }
  setRate(r) { if (![0.25, 0.5, 1, 2, 4].includes(r)) return; const old = this.scene.opts.rate || 1; this.scene.opts.rate = r; if (this.motion) this.motion.rate *= r / old; this.dirty = true; }

  // ---- recording a change ----
  touch(ids) { this.rev++; this.dirty = true; for (const id of ids || []) this.changedIds.add(id); if (this.motion && !this.keepRun) { this.motion = null; this.running = false; } if (this.onChange) this.onChange(); }
  // every edit: undo step, and a task's locks checked on the result (what breaks a lock is taken back)
  edit(fn, tag, ids) { const before = this.scene.text(); const r = fn(); const after = this.scene.text(); if (after === before) return r;
    if (!this.lawful(before)) { this.scene = Scene.from(JSON.parse(before)); this.say(Task.NO); this.rev++; return null; }
    this.history.record(before, tag); this.touch(ids || (this.selId ? [this.selId] : [])); return r; }
  lawful(beforeText) { return this.task.lawful(JSON.parse(beforeText), this.scene, this.base ? JSON.parse(this.base) : null); }
  locked(p, key) { return this.task.locked(p, key, this.baseIds()); }
  baseIds() { if (this._bk !== this.base) { this._bk = this.base; this._bi = new Set(this.base ? (JSON.parse(this.base).parts || []).map((p) => p.id) : []); } return this._bi; }
  canAdd(item) { if (this.task.lock.has('add') || this.task.lock.has('all') && !this.task.allow) return false; if (this.task.allow && !this.task.allow.has(item.key)) return false; return this.scene.canAdd(item.make.k); }
  add(item) { if (!this.canAdd(item)) { this.say('There is no room for another ' + item.label.toLowerCase() + ' on this bench.'); return null; }
    const p = this.edit(() => { const p = Part.from({ ...item.make, ...this.freeSpot(item.make.k) }); this.scene.add(p); this.selId = p.id; return p; }, null, []);
    if (p) { this.changedIds.add(p.id); if (this.onChange) this.onChange(); } return p; }
  freeSpot(kind) { const v = this.view, c = { x: v.cx, y: v.cy }; if (kind === 'uniform' || kind === 'efield') return {}; if (kind === 'seg') return { ax: c.x - 0.05, ay: c.y - 0.03, bx: c.x + 0.05, by: c.y - 0.03 };
    const taken = (p) => this.scene.parts.some((q) => q.kind !== 'uniform' && q.kind !== 'efield' && q.kind !== 'amp' && V.dist(this.livePos(q), { ...p, z: 0 }) < 0.025);
    for (let r = 0; r < 12; r++) for (let k = 0; k < Math.max(1, r * 6); k++) { const a = k / Math.max(1, r * 6) * 2 * Math.PI, p = { x: Math.round((c.x + r * 0.02 * Math.cos(a)) * 200) / 200, y: Math.round((c.y + r * 0.02 * Math.sin(a)) * 200) / 200 }; if (!taken(p)) return p; }
    return { x: c.x, y: c.y }; }
  remove(id) { id = id || this.selId; const p = this.scene.get(id); if (!p || !this.task.canRemove(p, this.baseIds())) { if (p) this.say(Task.NO); return; } this.edit(() => { this.scene.remove(id); if (this.selId === id) this.selId = null; }, null, [id]); }
  select(id) { if (this.selId !== id) { this.selId = id; this.dirty = true; } }
  // ---- typed values (in the card's units; stored in SI) ----
  // (while the box has focus -- live -- only a number inside the box's range is followed, so "1" on the way to "10" in a
  // box that starts at 4 leaves the bench as it was; the commit, on Enter or leaving the box, clamps to the range)
  type(key, text, live) { const p = this.selected; if (!p) return; if (this.locked(p, key)) { this.say(Task.NO); return; } const spec = p.fieldSpecs(true).find((s) => s.key === key); const v = Number(String(text).trim()); if (!spec || String(text).trim() === '' || !isFinite(v)) return;
    if (live && (v < spec.min || v > spec.max)) return; const val = clamp(v, spec.min, spec.max) / (spec.scale || 1); this.edit(() => { p[key] = val; p.tidy(); }, 'type:' + p.id + key); }
  pick(set) { const p = this.selected; if (!p) return; if (Object.keys(set).some((k) => this.locked(p, k))) { this.say(Task.NO); return; } this.edit(() => { Object.assign(p, set); p.tidy(); }); }
  // ---- layers, view, Values ----
  layerLocked(k) { return this.task.lock.has('layers') || this.task.hide.has(k); }
  setLayer(k, on) { if (this.layerLocked(k)) return; this.scene.opts[k] = !!on; this.keepRun = true; this.touch(); this.keepRun = false; }
  setMode(m) { if (this.task.lock.has('view')) return; this.scene.opts.mode = m === '3d' ? '3d' : '2d'; this.keepRun = true; this.touch(); this.keepRun = false; }
  camPreset(key) { const c = Cam.PRESETS[key]; if (!c) return; Object.assign(this.scene.opts.cam, c); this.pan3 = { x: 0, y: 0, z: 0 }; this.dirty = true; }
  // Shift+drag on empty space in 3D (two fingers on a touch screen): slide the scene with the pointer. Only `pan3` moves:
  // not the scene, its set-up code or share link, the summary or what has changed; a set view (camPreset) puts it back.
  // A task's lock=view stops it. Never more than 2.5 half-widths of the bench from home, so the scene cannot be lost.
  slide(x0, y0, x1, y1) { if (this.task.lock.has('view') || !this.is3d) return false; const d = this.cam.slideBy(x0, y0, x1, y1), q = this.pan3;
    let p = { x: q.x + d.x, y: q.y + d.y, z: q.z + d.z }; const L = Math.hypot(p.x, p.y, p.z), most = 2.5 * View.SPAN / 2 / Math.min(1, this.scene.opts.cam.zoom || 1);
    if (L > most) p = { x: p.x * most / L, y: p.y * most / L, z: p.z * most / L }; this.pan3 = p; this.dirty = true; return true; }
  setSlice(z) { if (this.task.lock.has('view')) return; this.scene.opts.sliceZ = clamp(Math.round(z * 2000) / 2000, -0.5, 0.5); this.keepRun = true; this.touch(); this.keepRun = false; }
  setDensity(d) { this.scene.opts.density = d; this.keepRun = true; this.touch(); this.keepRun = false; }
  showValues(on) { if (this.task.lock.has('values') || this.task.hide.has('values')) return; this.values = !!on; this.dirty = true; }
  shows(what) { return this.values && !this.task.hide.has(what); }
  // ---- dragging (the PointerTool calls these) ----
  beginDrag() { this.dragBefore = this.scene.text(); this.dragging = true; }
  endDrag(id) { this.dragging = false; const before = this.dragBefore; this.dragBefore = null; if (before && before !== this.scene.text()) { if (!this.lawful(before)) { this.scene = Scene.from(JSON.parse(before)); this.say(Task.NO); this.touch(); return; } this.history.record(before); this.touch(id ? [id] : []); } else { this.rev++; this.dirty = true; } }
  snapM(x) { return this.snap ? Math.round(x * 200) / 200 : Math.round(x * 2e4) / 2e4; }
  moved(p) { this.rev++; this.dirty = true; this.changedIds.add(p.id); if (this.motion) { this.motion = null; this.running = false; } }
  // move part p so that its anchor (or end A / B of a segment) sits at w; z stays
  dragTo(p, w, key) { if (this.locked(p, 'x') || this.locked(p, 'ax')) { if (!this.notice || Date.now() - this.notice.t > 1500) this.say(Task.NO); return; } const x = this.snapM(w.x), y = this.snapM(w.y);
    if (p.kind === 'seg') { if (key === 'A') { p.ax = x; p.ay = y; } else if (key === 'B') { p.bx = x; p.by = y; } else { const c = p.pos; p.move(x - c.x, y - c.y); } }
    else { p.x = x; p.y = y; } p.tidy(); this.moved(p); }
  dragZ(p, z) { if (this.locked(p, 'z') || this.locked(p, 'az')) { if (!this.notice || Date.now() - this.notice.t > 1500) this.say(Task.NO); return; } z = clamp(this.snapM(z), -1, 1); if (p.kind === 'seg') { const d = z - p.pos.z; p.az += d; p.bz += d; } else if ('z' in p) p.z = z; p.tidy(); this.moved(p); }
  // a selected part's gold handles: size, length, direction
  dragHandle(p, h, w) { const c = p.pos, d = V.sub({ ...w, z: c.z }, c), r = Math.hypot(d.x, d.y), a = Math.atan2(d.y, d.x) * 180 / Math.PI, snapA = (x) => (this.snap ? Math.round(x / 15) * 15 : Math.round(x)), snapL = (x) => (this.snap ? Math.round(x * 200) / 200 : x);
    const set = (k, v) => { if (this.locked(p, k)) return; p[k] = v; };
    if (h === 'dir') { set('ang', snapA(a)); if (Math.abs(p.tilt) < 89.9) set('tilt', 0); else set('tilt', 0); }
    else if (h === 'turn') { set('ang', snapA(a)); }
    else if (h === 'size') { if (p.kind === 'amp' && p.shape === 'rect') { set('w', Math.max(0.005, snapL(2 * Math.abs(V.dot(d, Ampere.frame(p).e1))))); set('h', Math.max(0.005, snapL(2 * Math.abs(V.dot(d, Ampere.frame(p).e2))))); }
      else if (p.kind === 'uniform' || p.kind === 'efield') { set('w', Math.max(0.01, snapL(2 * Math.abs(w.x - p.x)))); set('h', Math.max(0.01, snapL(2 * Math.abs(w.y - p.y)))); }
      else if (p.kind === 'loop' && p.shape === 'square') set('R', Math.max(0.005, snapL(Math.max(Math.abs(V.dot(d, p.basis[0])), Math.abs(V.dot(d, p.basis[1]))))));
      else set('R', Math.max(0.005, snapL(r))); }
    else if (h === 'len') set('L', Math.max(0.01, snapL(2 * Math.abs(V.dot(d, p.axis)) / Math.max(0.05, Math.hypot(p.axis.x, p.axis.y)))));
    p.tidy(); this.moved(p); }
  say(text) { this.notice = { text, t: Date.now() }; this.dirty = true; }
  // ---- whole benches ----
  undo() { const s = this.history.undo(this.scene.text()); if (s) this.load(s); }
  redo() { const s = this.history.redo(this.scene.text()); if (s) this.load(s); }
  load(text) { this.scene = Scene.from(JSON.parse(text)); if (this.selId && !this.scene.get(this.selId)) this.selId = null; this.touch(); }
  replace(scene, fit, box) { const before = this.scene.text(); this.scene = scene; this.pan3 = { x: 0, y: 0, z: 0 }; this.selId = null; if (before !== scene.text()) this.history.record(before); this.motion = null; this.running = false; this.touch(); if (fit !== false) this.fit(box); }
  clear() { if (this.task.on) return this.resetTask(); const s = new Scene(); s.opts = { ...this.scene.opts, cam: { ...this.scene.opts.cam } }; this.presetKey = null; this.replace(s); this.view.fit(null); }
  loadPreset(key) { const p = PRESET(key); if (!p) return false; this.replace(presetScene(p), true, p.box); if (p.box && !(p.cam && p.cam.zoom)) this.scene.opts.cam.zoom = this.view.zoom; this.presetKey = key; this.changedIds.clear(); this.base = this.scene.text(); return true; }
  resetTask() { if (this.base) { this.replace(Scene.from(JSON.parse(this.base))); this.changedIds.clear(); this.applyTaskLayers(); } }
  // a student's saved bench, put back (Reset still returns to the task's own set-up)
  // (in a task, a saved bench that breaks the task's locks, or holds a part allow= forbids, is refused: the bench stays as it is)
  loadSaved(code) { const s = Scene.decode(code); if (!s) return false; const keep = this.base, base = keep ? JSON.parse(keep) : null;
    if (this.task.on && base && !this.task.lawful(base, s, base)) return false;
    this.replace(s); this.base = keep; this.history.clear(); this.changedIds = new Set(Summary.changes(base || { parts: [] }, this.scene).ids); return true; }
  fit(box) { this.view.fit(box || this.bounds()); this.dirty = true; }
  bounds() { let b = null; const grow = (x, y, r) => { r = r || 0; if (!b) b = { x0: x - r, y0: y - r, x1: x + r, y1: y + r }; else { b.x0 = Math.min(b.x0, x - r); b.y0 = Math.min(b.y0, y - r); b.x1 = Math.max(b.x1, x + r); b.y1 = Math.max(b.y1, y + r); } };
    for (const p of this.scene.parts) { if (p.kind === 'uniform' || p.kind === 'efield') { if (p.region) { grow(p.x - p.w / 2, p.y - p.h / 2); grow(p.x + p.w / 2, p.y + p.h / 2); } continue; }
      if (p.kind === 'seg') { grow(p.ax, p.ay); grow(p.bx, p.by); } else if (p.kind === 'sol' || p.kind === 'magnet') { const u = p.axis, h = (p.L || 0) / 2; grow(p.x + u.x * h, p.y + u.y * h, p.R + 0.02); grow(p.x - u.x * h, p.y - u.y * h, p.R + 0.02); }
      else if (p.kind === 'loop') grow(p.x, p.y, p.R * 1.5 + 0.01); else if (p.kind === 'amp') grow(p.x, p.y, p.shape === 'rect' ? Math.max(p.w, p.h) / 2 + 0.01 : p.R + 0.01); else grow(p.x, p.y, 0.03); }
    return b; }
  // ---- a task (see Task in 64-share.js) ----
  applyTask(task) { this.task = task; if (task.setup) { const s = Scene.decode(task.setup); if (s) { this.replace(s); this.history.clear(); } } this.base = this.scene.text(); this.applyTaskLayers(); this.changedIds.clear(); }
  applyTaskLayers() { const t = this.task; for (const k of Object.keys(Scene.LAYERS)) { if (t.show.has(k)) this.scene.opts[k] = true; if (t.hide.has(k)) this.scene.opts[k] = false; } if (t.hide.has('values')) this.values = false; if (t.view) this.scene.opts.mode = t.view; this.base = this.scene.text(); this.touch(); }
}
