// =====================================================================
// Workbench -- the bench as the page sees it: the scene, the selection,
// the view, undo, the Values switch, a task's limits, and the Field
// (rebuilt when anything changes; a coarser conductor mesh while
// something is being dragged). Every change goes through here.
// =====================================================================
class Workbench {
  constructor() { this.scene = new Scene(); this.history = new History(); this.view = new View(); this.pan3 = { x: 0, y: 0, z: 0 }; this.selId = null; this.hoverId = null; this.values = true; this.snap = true;
    this.rev = 1; this.dirty = true; this.dragging = false; this.notice = null; this.target = null; this.task = Task.none(); this.base = null; this.good = null; this.changedIds = new Set(); this.presetKey = null; }
  // ---- the field, cached by revision and quality ----
  get field() { const q = this.dragging ? 'lo' : 'hi', key = this.rev + q; if (this._fk !== key) { this._f = new Field(this.scene, q); this._fk = key; } return this._f; }
  get selected() { return this.selId ? this.scene.get(this.selId) : null; }
  get is3d() { return this.scene.opts.mode === '3d'; }
  // (the camera turns about the middle of what is on the bench, the heights of the things off the page included)
  get cam() { const zs = [0]; for (const p of this.scene.parts) { if (p.kind === 'charge' || p.kind === 'probe') zs.push(p.z || 0); if (p.kind === 'volt') zs.push(p.az, p.bz); } return new Cam({ ...this.scene.opts.cam, pan: this.pan3, cz: (Math.min(...zs) + Math.max(...zs)) / 2 }, this.view); }
  // a point thing lifted out of the page (or lowered into it) in the 3D view
  dragZ(p, z, key) { if (this.locked(p) || !this.canEdit(p, p.kind === 'volt' ? (key === 'B' ? 'bz' : 'az') : 'z')) return; z = Math.max(-1, Math.min(1, z)); if (p.kind === 'volt') { if (key === 'B') p.bz = z; else p.az = z; } else if (p.kind === 'charge' || p.kind === 'probe') { if (p.kind === 'charge' && this.scene.charges.some((q) => q !== p && V.dist(q.pos, { x: p.x, y: p.y, z }) < 0.006)) return; p.z = z; }
    this.rev++; this.dirty = true; this.changedIds.add(p.id); }
  // the 2D / 3D view: the same scene either way; 3D keeps its own camera
  setMode(m) { if (this.task.lock.has('view')) return; this.scene.opts.mode = m === '3d' ? '3d' : '2d'; this.touch(); if (this.onChange) this.onChange(); }
  camPreset(key) { const c = Cam.PRESETS[key]; if (!c) return; Object.assign(this.scene.opts.cam, c); this.pan3 = { x: 0, y: 0, z: 0 }; this.dirty = true; }
  // Shift+drag on empty space in 3D (two fingers on a touch screen): slide the scene with the pointer. Only `pan3` moves:
  // not the scene, its set-up code or share link, the summary or what has changed; a set view (camPreset) puts it back.
  // A task's lock=view stops it. Never more than 2.5 half-widths of the bench from home, so the scene cannot be lost.
  slide(x0, y0, x1, y1) { if (this.task.lock.has('view') || !this.is3d) return false; const d = this.cam.slideBy(x0, y0, x1, y1), q = this.pan3;
    let p = { x: q.x + d.x, y: q.y + d.y, z: q.z + d.z }; const L = Math.hypot(p.x, p.y, p.z), most = 2.5 * View.SPAN / 2 / Math.min(1, this.scene.opts.cam.zoom || 1);
    if (L > most) p = { x: p.x * most / L, y: p.y * most / L, z: p.z * most / L }; this.pan3 = p; this.dirty = true; return true; }
  // the field at a point with each source's part; a total smaller than 0.3% of its largest part is numerical noise from the
  // conductor solve (a closed cavity, a null point) and reads as exactly zero
  fieldAt(x, y, z) { z = z || 0; const f = this.field, E = f.E(x, y, undefined, z); if (E.inMetal) return { E: { x: 0, y: 0, z: 0 }, parts: [], zero: true, inMetal: true };
    const parts = f.contributions(x, y, undefined, z), big = Math.max(0, ...parts.map((c) => V.len(c.E))), m = V.len(E), zero = parts.length > 1 && m < 3e-3 * big;
    return { E: zero ? { x: 0, y: 0, z: 0 } : { x: E.x, y: E.y, z: E.z || 0 }, parts, zero, inMetal: false }; }
  label(p) { return this.scene.label(p); }
  // ---- recording a change ----
  touch(ids) { this.rev++; this.dirty = true; for (const id of ids || []) this.changedIds.add(id); this.guard(); if (this.onChange) this.onChange(); }
  // The catch-all behind every change in a task, whatever made it (typing, chips, keys, drags, handles, add, delete, undo, unit):
  // a bench that breaks the task's locks is taken back to the last one that did not.
  guard() { const t = this.task; if (!t.limits || !this.base) return true; const now = this.scene.text(); if (now === this.good) return true;
    if (t.lawful(JSON.parse(this.base), JSON.parse(now))) { this.good = now; return true; }
    if (this.good) { if (this.history.past[this.history.past.length - 1] === this.good) this.history.past.pop(); this.scene = Scene.from(JSON.parse(this.good)); if (this.selId && !this.scene.get(this.selId)) this.selId = null; this.rev++; }
    this.say(Task.NO); return false; }
  edit(fn, tag, ids) { const before = this.scene.text(); const r = fn(); if (this.scene.text() !== before) { this.history.record(before, tag); this.touch(ids || (this.selId ? [this.selId] : [])); } return r; }
  // a part the task fixes completely (only parts of the task's set-up: what the student adds is theirs)
  locked(p) { return !!p && this.task.whole(p); }
  canEdit(p, key) { return this.task.canEdit(p, key); }
  canRemove(p) { return !!p && this.task.canRemove(p); }
  // ---- what can be added (a task's allow= list narrows it) ----
  canAdd(item) { if (!this.task.canAddKind(item.key)) return false; return this.scene.canAdd(item.make.k); }
  add(item) { if (!this.canAdd(item)) { this.say('There is no room for another ' + item.label.toLowerCase() + ' on this bench.'); return null; }
    const p = this.edit(() => { const p = Part.from({ ...item.make, ...this.freeSpot(item.make.k, item.make) }); this.scene.avoid = this.task.setupIds; this.scene.add(p); this.selId = p.id; if (p.kind === 'charge' && !this.target) this.target = this.scene.probe ? 'P' : null; return p; }, null, []);
    if (p) { this.changedIds.add(p.id); if (this.onChange) this.onChange(); const vis = this.view.visible, c = p.pos; if (p.kind !== 'uniform' && (c.x < vis.x0 || c.x > vis.x1 || c.y < vis.y0 || c.y > vis.y1)) this.fit(); } return p; }
  // a free place near the middle of the view for something new
  freeSpot(kind, make) { const v = this.view, c = { x: v.cx, y: v.cy }, step = 0.02, mine = make && ['conductor', 'insulator', 'gauss'].includes(kind) ? Shape.rmax(Part.from(make)) : kind === 'rod' || kind === 'plates' ? 0.06 : kind === 'ring' ? 0.04 : 0;
    const taken = (p) => this.scene.parts.some((q) => q.kind !== 'uniform' && q.kind !== 'gauss' && kind !== 'gauss' && V.dist(q.pos, p) < (q.isBody ? Shape.rmax(q) + 0.015 : 0.02) + mine);
    if (kind === 'uniform') return {}; if (kind === 'volt') return { ax: c.x - 0.03, ay: c.y - 0.05, bx: c.x + 0.03, by: c.y - 0.05 };
    for (let r = 0; r < 12; r++) for (let k = 0; k < Math.max(1, r * 6); k++) { const a = k / Math.max(1, r * 6) * 2 * Math.PI, p = { x: Math.round((c.x + r * step * Math.cos(a)) * 200) / 200, y: Math.round((c.y + r * step * Math.sin(a)) * 200) / 200 }; if (!taken(p)) return p; }
    return { x: c.x, y: c.y }; }
  remove(id) { id = id || this.selId; const p = this.scene.get(id); if (!p || !this.canRemove(p)) return; this.edit(() => { this.scene.remove(id); if (this.selId === id) this.selId = null; if (this.target === id) this.target = null; }, null, [id]); }
  select(id) { if (this.selId !== id) { this.selId = id; this.dirty = true; const p = this.selected; if (p && p.kind === 'charge' && (!this.target || this.target === id || !this.scene.get(this.target))) this.target = this.scene.probe ? 'P' : (this.scene.charges.find((c) => c.id !== id) || {}).id || null; } }
  // ---- typed values (shown in cm and nC / µC; stored in SI) ----
  // (the part follows the box as it is typed in; a charge typed into the metal of a conductor joins it only when the typing
  // ends -- endTyping -- so passing through the metal on the way to a number does not swallow it)
  type(key, text) { const p = this.selected; if (!p || !this.canEdit(p, key)) return; const spec = p.fieldSpecs(this.scene.opts.unit, true).find((s) => s.key === key); const v = parseFloat(text); if (!spec || !isFinite(v)) return;
    const val = Math.max(spec.min, Math.min(spec.max, v)) / (spec.scale || 1); this.edit(() => { p[key] = val; p.tidy(); }, 'type:' + p.id + key); }
  endTyping() { const p = this.selected; if (p) this.absorb(p); }
  pick(set) { const p = this.selected; if (!p || Object.keys(set).some((k) => !this.canEdit(p, k))) return; this.edit(() => { Object.assign(p, set); p.tidy(); }); this.absorb(p); }
  // the arrow keys (a run of presses is one undo step)
  nudge(dx, dy) { const p = this.selected; if (!p || !this.canMove(p)) return; this.edit(() => p.move(dx, dy), 'nudge:' + p.id); this.absorb(p); }
  canMove(p) { const keys = p.kind === 'volt' ? ['ax', 'ay', 'bx', 'by'] : ['x', 'y']; return keys.every((k) => this.canEdit(p, k)); }
  // ---- layers, unit, Values ----
  layerLocked(k) { return this.task.lock.has('layers') || this.task.hide.has(k); }
  setLayer(k, on) { if (this.layerLocked(k)) return; this.scene.opts[k] = !!on; this.touch(); }
  // nC or µC: every charge keeps its number in the new unit (so the picture stays the same and the fields scale by 1000)
  setUnit(u) { u = u === 'µC' ? 'µC' : 'nC'; if (this.task.lock.has('unit') || u === this.scene.opts.unit) return; const k = u === 'µC' ? 1000 : 1e-3;
    this.edit(() => { this.scene.opts.unit = u; for (const p of this.scene.parts) { for (const key of ['q', 'q0', 'Q', 'sigma']) if (typeof p[key] === 'number') p[key] *= k; if (p.kind === 'uniform') p.E *= k; p.tidy(); } if (this.scene.opts.eqStep) this.scene.opts.eqStep *= k; }, null, this.scene.parts.map((p) => p.id)); }
  setEqStep(v) { this.scene.opts.eqStep = v > 0 ? v : 0; this.touch(); }
  setDensity(d) { this.scene.opts.density = d; this.touch(); }
  showValues(on) { if (this.task.lock.has('values') || this.task.hide.has('values')) return; this.values = !!on; this.dirty = true; }
  // a quantity's number may be shown (the Values switch, or a task hiding just that read-out)
  shows(what) { return this.values && !this.task.hide.has(what); }
  // ---- dragging (the PointerTool calls these) ----
  beginDrag() { this.dragBefore = this.scene.text(); this.dragging = true; }
  endDrag(id) { this.dragging = false; const before = this.dragBefore; this.dragBefore = null; if (before && before !== this.scene.text()) { this.history.record(before); this.touch(id ? [id] : []); const p = this.scene.get(id); if (p) this.absorb(p); } else this.touch(); }
  snapM(x) { return this.snap ? Math.round(x * 200) / 200 : Math.round(x * 2e4) / 2e4; }     // 0.5 cm steps with Snap on
  // move part p so that point `key` of it sits at w (world); keeps charges a little apart
  dragTo(p, w, key) { if (this.locked(p) || !(p.kind === 'volt' && key ? ['A', 'B'].includes(key) && this.canEdit(p, key.toLowerCase() + 'x') && this.canEdit(p, key.toLowerCase() + 'y') : this.canMove(p))) return; const x = this.snapM(w.x), y = this.snapM(w.y);
    if (p.kind === 'volt') { if (key === 'A') { p.ax = x; p.ay = y; } else if (key === 'B') { p.bx = x; p.by = y; } else { const c = p.pos; p.move(x - c.x, y - c.y); } }
    else if (p.kind === 'charge' || p.kind === 'probe') { if (p.kind === 'charge' && this.scene.charges.some((q) => q !== p && Math.hypot(q.x - x, q.y - y, (q.z || 0) - (p.z || 0)) < 0.006)) return; p.x = x; p.y = y; }
    else { p.x = x; p.y = y; }
    p.tidy(); this.rev++; this.dirty = true; this.changedIds.add(p.id); }
  // drag one of a selected part's handles: rod ends, ring size and axis, plates' width and gap, a body's size
  dragHandle(p, h, w) { if (this.locked(p)) return; const was = p.toJSON(), c = p.pos, d = V.sub(w, c), r = V.len(d), deg = Math.round(Math.atan2(d.y, d.x) * 180 / Math.PI / 15) * 15, snapL = (x) => (this.snap ? Math.round(x * 200) / 200 : x);
    if (p.kind === 'rod') { const other = h === 'a' ? p.ends[1] : p.ends[0], e = V.sub(w, other), L = Math.max(0.01, snapL(V.len(e))), a = Math.atan2(e.y, e.x) * 180 / Math.PI, aa = this.snap ? Math.round(a / 15) * 15 : a;
      const u = V.polar(aa, L); const end = V.add(other, u); p.L = L; p.ang = h === 'a' ? aa + 180 : aa; p.x = (other.x + end.x) / 2; p.y = (other.y + end.y) / 2; if (p.ang > 180) p.ang -= 360; }
    else if (p.kind === 'ring') { if (h === 'axis') p.ang = this.snap ? deg : Math.atan2(d.y, d.x) * 180 / Math.PI; else p.R = Math.max(0.01, snapL(r)); }
    else if (p.kind === 'plates') { if (h === 'end') { p.L = Math.max(0.02, snapL(2 * Math.abs(V.dot(d, V.polar(p.ang + 90))))); } else if (h === 'gap') p.d = Math.max(0.01, snapL(2 * Math.abs(V.dot(d, V.polar(p.ang))))); else if (h === 'turn') { p.ang = this.snap ? deg : Math.atan2(d.y, d.x) * 180 / Math.PI; } }
    else if (p.isBody) { const th = Math.atan2(d.y, d.x), unit = Shape.r({ ...p, R: 1 }, th); p.R = Math.max(0.01, snapL(r / unit)); }
    p.tidy(); const now = p.toJSON(); if (Object.keys(was).some((k) => JSON.stringify(was[k]) !== JSON.stringify(now[k]) && !this.canEdit(p, k))) { Object.assign(p, Part.from(was)); return; }
    this.rev++; this.dirty = true; this.changedIds.add(p.id); }
  // a point charge let go inside the metal of a conductor joins it: its charge spreads over the surface
  absorb(p) { if (p && p.kind === 'conductor') { for (const q of this.scene.charges.slice()) if (Shape.region(p, q.x, q.y) === 'material') this.absorb(q); return; }
    if (!p || p.kind !== 'charge') return; for (const c of this.scene.ofKind('conductor')) if (Shape.region(c, p.x, p.y) === 'material') {
      if (!this.canRemove(p) || (!c.ground && !this.canEdit(c, 'Q'))) { this.undoLast(); this.say(Task.NO); return; }
      const L = this.label(p); this.scene.remove(p.id); if (!c.ground) c.Q = Math.max(-5e-5, Math.min(5e-5, c.Q + p.q)); if (this.selId === p.id) this.selId = c.id; this.touch([p.id, c.id]); if (this.onEvent) this.onEvent('absorbed', { id: p.id, into: c.id, grounded: !!c.ground });
      this.say(L + ' went into the metal of ' + this.label(c) + (c.ground ? ': its charge ran away to the ground.' : ': its charge spread over the surface.')); return; } }
  say(text) { this.notice = { text, t: Date.now() }; this.dirty = true; }
  // take back the last recorded change for good (a move a task does not allow to end where it ended)
  undoLast() { const s = this.history.past.pop(); if (s) { this.history.open = null; this.load(s); } }
  // ---- whole benches ----
  undo() { const s = this.history.undo(this.scene.text()); if (s) this.load(s); }
  redo() { const s = this.history.redo(this.scene.text()); if (s) this.load(s); }
  load(text) { const keep = this.scene.opts; this.scene = Scene.from(JSON.parse(text)); if (this.selId && !this.scene.get(this.selId)) this.selId = null; this.touch(); void keep; }
  replace(scene, fit) { const before = this.scene.text(); this.scene = scene; this.pan3 = { x: 0, y: 0, z: 0 }; this.selId = null; this.target = scene.probe ? 'P' : null; if (before !== scene.text()) this.history.record(before); this.touch(); if (fit !== false) this.fit(); }
  clear() { if (this.task.on) return this.resetTask(); const s = new Scene(); s.opts = { ...this.scene.opts }; this.presetKey = null; this.replace(s); this.view.fit(null); }
  loadPreset(key) { const p = PRESET(key); if (!p) return false; this.replace(presetScene(p)); this.presetKey = key; if (p.sel) this.select(p.sel); this.changedIds.clear(); this.base = this.scene.text(); return true; }
  resetTask() { if (this.base) { this.good = this.base; this.replace(Scene.from(JSON.parse(this.base))); this.changedIds.clear(); this.applyTaskLayers(); } }
  // a set-up sent by the page (a student's saved work, as its setup code): it replaces the bench, Reset still goes back to the
  // task's own set-up, and `changed` is still counted from it. One that breaks the task's locks, or adds a part allow= forbids
  // (an old save from before the task was changed, or one made by hand), is refused and the bench stays as it is.
  loadTask(code) { if (typeof code !== 'string' || !code || code.length > 60000 || !this.base) return false; const s = Scene.decode(code); if (!s) return false;
    if (!this.task.lawful(JSON.parse(this.base), s.toJSON())) return false; this.good = s.text(); this.replace(s); this.history.clear(); this.changedIds.clear(); this.applyTaskLayers(); return true; }
  // fit the view round everything on the bench
  fit() { const box = this.bounds(); this.view.fit(box); this.dirty = true; }
  bounds() { let b = null; const grow = (x, y, r) => { r = r || 0; if (!b) b = { x0: x - r, y0: y - r, x1: x + r, y1: y + r }; else { b.x0 = Math.min(b.x0, x - r); b.y0 = Math.min(b.y0, y - r); b.x1 = Math.max(b.x1, x + r); b.y1 = Math.max(b.y1, y + r); } };
    for (const p of this.scene.parts) { if (p.kind === 'uniform') continue; if (p.kind === 'volt') { grow(p.ax, p.ay); grow(p.bx, p.by); } else if (p.kind === 'rod') { for (const e of p.ends) grow(e.x, e.y); } else if (p.kind === 'ring') grow(p.x, p.y, p.R);
      else if (p.kind === 'plates') { for (const q of p.plates) { const u = V.mul(q.u, Math.min(p.L, 0.3) / 2); grow(q.c.x + u.x, q.c.y + u.y); grow(q.c.x - u.x, q.c.y - u.y); } } else if (p.isBody) grow(p.x, p.y, Shape.rmax(p)); else grow(p.x, p.y, 0.01); }
    return b; }
  // ---- a task (see Task in 64-share.js) ----
  applyTask(task) { this.task = task; if (task.setup) { const s = Scene.decode(task.setup); if (s) { this.replace(s); this.history.clear(); } }
    task.setupIds = new Set(this.scene.parts.map((p) => p.id)); this.base = null; this.applyTaskLayers(); this.base = this.good = this.scene.text(); this.changedIds.clear(); }
  applyTaskLayers() { const t = this.task; for (const k of Object.keys(Scene.LAYERS)) { if (t.show.has(k)) this.scene.opts[k] = true; if (t.hide.has(k)) this.scene.opts[k] = false; } if (t.hide.has('values')) this.values = false; this.touch(); }
}
