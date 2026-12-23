// =====================================================================
// Workbench -- the bench as the page sees it: the scene, the selection,
// the view, undo, the Values switch, a task's limits, and the Field
// (rebuilt when anything changes; a coarser conductor mesh while
// something is being dragged). Every change goes through here.
// =====================================================================
class Workbench {
  constructor() { this.scene = new Scene(); this.history = new History(); this.view = new View(); this.pan3 = { x: 0, y: 0, z: 0 }; this.selId = null; this.hoverId = null; this.values = true; this.snap = true;
    this.rev = 1; this.dirty = true; this.dragging = false; this.notice = null; this.target = null; this.task = Task.none(); this.base = null; this.good = null; this.changedIds = new Set(); this.presetKey = null; this.presetText = null; this.sceneId = 0; this.stage = 0; this.allControls = false; this.asked = new Set(); this.aside = []; this.step = 0.005; this.cover = new Set(); this.from = null; this.dragAt = null; }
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
  // ---- staged controls (65-stage.js, docs/STAGED-CONTROLS.md) ----
  get staged() { return this.stage > 0 && !this.allControls; }
  has(name) { if (!this.staged) return true; const f = Stage.FROM[name]; if (f && f <= this.stage) return true; const w = name.replace(/^kind\./, ''), t = this.task; return this.asked.has(name) || (t.on && (t.show.has(w) || !!(t.allow && t.allow.has(w)))); }
  // (last, once the page or the task has opened its bench) a set-up's own layers and parts count as asked for by name
  setStage(n) { this.stage = n > 0 && n < Stage.LAST ? n : 0; this.allControls = false; this.asked = new Set(); if (!this.stage) return;
    if (!this.presetKey || this.task.on) { for (const k of Object.keys(Scene.LAYERS)) if (this.scene.opts[k]) this.asked.add(k); for (const p of this.scene.parts) this.asked.add('kind.' + p.kind); if (this.is3d) this.asked.add('mode'); }
    this.openText = this.scene.text(); this.trim(); }
  setAll(on) { if (!this.stage || on === this.allControls) return; this.allControls = !!on; if (on) { if (this.was3d) { this.scene.opts.mode = '3d'; this.was3d = false; } if (this.aside.length) { this.scene = Scene.from({ ...this.scene.toJSON(), parts: this.scene.toJSON().parts.concat(this.aside) }); this.aside = []; if (!this.scene.get(this.target)) this.target = this.scene.probe ? 'P' : null; this.history.clear(); this.touch(); } } else this.trim(); this.dirty = true; }
  // what this stage has no button for is switched off, and a part it does not know yet is put aside until All controls brings it back
  trim() { if (!this.staged) return; const o = this.scene.opts; for (const k of Object.keys(Scene.LAYERS)) if (!this.has(k)) o[k] = false; if (!this.has('mode') && o.mode === '3d') { o.mode = '2d'; this.was3d = true; }
    const out = this.task.on ? [] : this.scene.parts.filter((p) => !this.has('kind.' + p.kind)); if (out.length) { const j = this.scene.toJSON(), ids = new Set(out.map((p) => p.id)); this.aside = j.parts.filter((p) => ids.has(p.id)); this.scene = Scene.from({ ...j, parts: j.parts.filter((p) => !ids.has(p.id)) }); if (ids.has(this.selId)) this.selId = null; if (ids.has(this.target)) this.target = null; }
    this.history.clear(); this.touch(); this.fit(); }
  // has anything on the bench changed since the preset was opened? (its note may no longer be true)
  get presetChanged() { if (!this.presetText || this.presetAt === this.rev) return !!this.presetText && this.presetDiff; this.presetAt = this.rev; const away = new Set(this.aside.map((p) => p.id + '.removed'));
    this.presetDiff = Summary.changes(JSON.parse(this.presetText), this.scene.toJSON()).keys.some((k) => !away.has(k)); return this.presetDiff; }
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
  // ---- the source whose separation vector to P is shown while P is selected ----
  get sourceOfP() { const f = this.from && this.scene.get(this.from); return f && f.kind === 'charge' ? f : this.scene.charges[0] || null; }
  // ---- where the potential is zero: a choice, so the bench says which one it makes wherever it shows a V ----
  get zeroOfV() { const u = this.scene.ofKind('uniform').length, rest = this.scene.parts.some((p) => ['charge', 'rod', 'ring', 'plates', 'insulator', 'conductor'].includes(p.kind)); return !u ? 'V = 0 far away' : rest ? 'V = 0: E₀ at the origin, charges far away' : 'V = 0 at the origin'; }
  // a quantity is spoken of at all (its name with a value or a "?"): not before its stage, nor when a task hides it
  tells(what) { return (what !== 'V' || this.has('row.V')) && !(this.task.on && this.task.hide.has(what)); }
  // ---- what can be added (a task's allow= list narrows it) ----
  canAdd(item) { if (!this.task.canAddKind(item.key) || !this.offers(item)) return false; return this.scene.canAdd(item.make.k); }
  offers(item) { return this.has('kind.' + item.make.k) && (this.has('shape') || !(item.make.cav || item.make.shape)); }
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
  type(key, text) { const p = this.selected; if (!p || !this.canEdit(p, key)) return; this.typing = true; const spec = p.fieldSpecs(this.scene.opts.unit, true).find((s) => s.key === key); const v = parseFloat(text); if (!spec || !isFinite(v)) return;
    const val = Math.max(spec.min, Math.min(spec.max, v)) / (spec.scale || 1); this.edit(() => { p[key] = val; p.tidy(); }, 'type:' + p.id + key); }
  endTyping() { this.typing = false; const p = this.selected; if (p) { this.absorb(p); this.keepInView(this.selected); } }
  // (a place typed off the picture, or at its very edge, is brought into view)
  keepInView(p) { if (!p || p.kind === 'uniform' || this.is3d) return; const v = this.view.visible, m = 12 * this.view.px; const at = p.kind === 'volt' ? [p.A, p.B] : [p.pos]; if (at.some((c) => c.x < v.x0 + m || c.x > v.x1 - m || c.y < v.y0 + m || c.y > v.y1 - m)) this.fit(); }
  pick(set) { const p = this.selected; if (!p || Object.keys(set).some((k) => !this.canEdit(p, k))) return; this.edit(() => { Object.assign(p, set); p.tidy(); }); this.absorb(p); }
  // the arrow keys (a run of presses is one undo step)
  nudge(dx, dy) { const p = this.selected; if (!p || !this.canMove(p)) return; const f = this.free(p); this.edit(() => p.move(f.x ? dx : 0, f.y ? dy : 0), 'nudge:' + p.id); this.absorb(p); }
  // which way a part (or the voltmeter's lead `key`) may move: a task that fixes only its x still lets it slide along y
  free(p, key) { if (this.locked(p)) return { x: false, y: false }; const can = (...k) => k.every((q) => this.canEdit(p, q)); if (p.kind !== 'volt') return { x: can('x'), y: can('y') };
    const l = key === 'A' ? 'a' : key === 'B' ? 'b' : ''; return l ? { x: can(l + 'x'), y: can(l + 'y') } : { x: can('ax', 'bx'), y: can('ay', 'by') }; }
  // may this handle of a part be used? A handle whose size or angle is fixed is neither drawn nor in the way of a drag
  canHandle(p, h) { return !this.locked(p) && ({ a: ['L', 'ang', 'x', 'y'], b: ['L', 'ang', 'x', 'y'], size: ['R'], axis: ['ang'], end: ['L'], gap: ['d'], turn: ['ang'] }[h] || []).every((k) => this.canEdit(p, k)); }
  canMove(p, key) { const f = this.free(p, key); return f.x || f.y; }
  // ---- layers, unit, Values ----
  layerLocked(k) { return this.task.lock.has('layers') || this.task.hide.has(k); }
  setLayer(k, on) { if (this.layerLocked(k)) return; this.scene.opts[k] = !!on; this.touch(); }
  // nC or µC: every charge keeps its number in the new unit (so the picture stays the same and the fields scale by 1000)
  setUnit(u) { u = u === 'µC' ? 'µC' : 'nC'; if (this.task.lock.has('unit') || u === this.scene.opts.unit) return; const k = u === 'µC' ? 1000 : 1e-3;
    this.sceneId++; this.edit(() => { this.scene.opts.unit = u; for (const p of this.scene.parts) { for (const key of ['q', 'q0', 'Q', 'sigma']) if (typeof p[key] === 'number') p[key] *= k; if (p.kind === 'uniform') p.E *= k; p.tidy(); } if (this.scene.opts.eqStep) this.scene.opts.eqStep *= k; }, null, this.scene.parts.map((p) => p.id)); }
  setEqStep(v) { this.scene.opts.eqStep = v > 0 ? v : 0; this.touch(); }
  setDensity(d) { this.scene.opts.density = d; this.touch(); }
  showValues(on) { if (this.task.lock.has('values') || this.task.hide.has('values')) return; this.values = !!on; this.dirty = true; }
  // a quantity's number may be shown (the Values switch, or a task hiding just that read-out)
  shows(what) { return this.values && !this.task.hide.has(what) && !this.cover.has(what); }
  // a read-out the link covers (cover=flux) until the student asks for it
  uncover(what) { this.cover.delete(what); this.dirty = true; }
  // ---- dragging (the PointerTool calls these) ----
  beginDrag() { this.dragBefore = this.scene.text(); this.dragging = true; const p = this.selected; this.dragAt = p ? { ...p, id: p.id } : null; }
  endDrag(id) { this.dragging = false; this.dragAt = null; const before = this.dragBefore; this.dragBefore = null; if (before && before !== this.scene.text()) { this.history.record(before); this.touch(id ? [id] : []); const p = this.scene.get(id); if (p) this.absorb(p); } else this.touch(); }
  // 0.5 cm steps with Snap on; in a task 0.1 cm, so that every place a task may ask for can be reached by dragging; the
  // link may set its own (snap=0.1, in cm; 0 turns Snap off). `was` is where the drag began: a coordinate that has hardly
  // moved stays exactly what it was, so dragging along x does not round a y that was typed.
  snapM(x, was) { const n = Math.round(1 / this.step); if (!this.snap) return Math.round(x * 2e4) / 2e4; return was != null && Math.abs(x - was) < 0.6 * this.step ? was : Math.round(x * n) / n; }
  // move part p so that point `key` of it sits at w (world); keeps charges a little apart
  dragTo(p, w, key) { const fr = this.free(p, key); if (!fr.x && !fr.y) return; const now = p.kind === 'volt' && (key === 'A' || key === 'B') ? p[key] : p.pos, l = p.kind === 'volt' && key ? key.toLowerCase() : '', D = this.dragAt && this.dragAt.id === p.id && (p.kind !== 'volt' || l) ? this.dragAt : {};
    const x = fr.x ? this.snapM(w.x, D[l + 'x']) : now.x, y = fr.y ? this.snapM(w.y, D[l + 'y']) : now.y;
    if (p.kind === 'volt') { if (key === 'A') { p.ax = x; p.ay = y; } else if (key === 'B') { p.bx = x; p.by = y; } else { const c = p.pos; p.move(x - c.x, y - c.y); } }
    else if (p.kind === 'charge' || p.kind === 'probe') { if (p.kind === 'charge' && this.scene.charges.some((q) => q !== p && Math.hypot(q.x - x, q.y - y, (q.z || 0) - (p.z || 0)) < 0.006)) return; p.x = x; p.y = y; }
    else { p.x = x; p.y = y; }
    p.tidy(); this.rev++; this.dirty = true; this.changedIds.add(p.id); }
  // drag one of a selected part's handles: rod ends, ring size and axis, plates' width and gap, a body's size
  dragHandle(p, h, w) { if (this.locked(p)) return; const was = p.toJSON(), c = p.pos, d = V.sub(w, c), r = V.len(d), deg = Math.round(Math.atan2(d.y, d.x) * 180 / Math.PI / 15) * 15, snapL = (x) => (this.snap ? this.snapM(x) : x);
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
  replace(scene, fit) { const before = this.scene.text(); this.scene = scene; this.pan3 = { x: 0, y: 0, z: 0 }; this.selId = null; this.sceneId++; this.aside = []; this.target = scene.probe ? 'P' : null; if (before !== scene.text()) this.history.record(before); this.touch(); if (fit !== false) this.fit(); }
  clear() { if (this.task.on) return this.resetTask(); if (this.staged && this.openText) { this.replace(Scene.from(JSON.parse(this.openText))); this.trim(); return; } const s = new Scene(); s.opts = { ...this.scene.opts }; this.presetKey = null; this.presetText = null; this.replace(s); this.view.fit(null); }
  loadPreset(key) { const p = PRESET(key); if (!p) return false; this.replace(presetScene(p)); this.presetKey = key; this.presetText = this.scene.text(); this.presetAt = 0; if (p.sel) this.select(p.sel); this.changedIds.clear(); this.base = this.scene.text(); return true; }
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
  applyTask(task) { this.task = task; if (task.on) this.step = 0.001; if (task.setup) { const s = Scene.decode(task.setup); if (s) { this.replace(s); this.history.clear(); } }
    this.presetText = task.setup ? null : this.presetText; if (task.setup) this.presetKey = null; task.setupIds = new Set(this.scene.parts.map((p) => p.id)); this.base = null; this.applyTaskLayers(); this.base = this.good = this.scene.text(); this.changedIds.clear(); }
  applyTaskLayers() { const t = this.task; for (const k of Object.keys(Scene.LAYERS)) { if (t.show.has(k)) this.scene.opts[k] = true; if (t.hide.has(k)) this.scene.opts[k] = false; } if (t.hide.has('values')) this.values = false; this.touch(); }
}
