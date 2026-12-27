// =====================================================================
// Workbench -- the set-up (scene), the bench in motion (world), and every
// change made to them: adding, moving, typing a value, joining things with
// a rope, undo, and the clock. Any change to the set-up puts the clock back
// to zero, so what runs is always what is on the bench.
// =====================================================================
const ADD_MENU = [
  { group: 'Objects', key: 'block', label: 'Block', hint: 'A box with a mass. Drop it on a surface or another block, or let it hang from a rope', make: { t: 'block' } },
  { group: 'Surfaces', key: 'floor', label: 'Floor or table', hint: 'A level surface', make: { t: 'surface', angle: 0, length: 3 } },
  { group: 'Surfaces', key: 'ramp', label: 'Ramp', hint: 'An incline; drag its gold handle to change the angle', make: { t: 'surface', angle: 30, length: 2.5 } },
  { group: 'Surfaces', key: 'wall', label: 'Wall', hint: 'A vertical surface to push a block against: it pushes back with a normal force, and with friction it can hold the block up. It faces left (turn it to face right)', make: { t: 'surface', angle: 90, length: 2 } },
  { group: 'Surfaces', key: 'ceiling', label: 'Ceiling', hint: 'Something to hang things from', make: { t: 'surface', angle: 180, length: 3 } },
  { group: 'Fixings', key: 'pulley', label: 'Pulley', hint: 'An ideal, fixed pulley: a rope over it keeps the same tension on both sides', make: { t: 'pulley' } },
  { group: 'Fixings', key: 'anchor', label: 'Anchor', hint: 'A fixed point to tie a rope or a spring to', make: { t: 'anchor' } },
  { group: 'Connections', key: 'rope', label: 'Rope', hint: 'Click a block or anchor, then any pulleys it runs over, then the block or anchor at its other end', link: 'rope' },
  { group: 'Connections', key: 'spring', label: 'Spring', hint: 'Click a block, then another block or an anchor', link: 'spring' },
  { group: 'Connections', key: 'push', label: 'Applied force', hint: 'Click a block to push or pull it with a steady force', link: 'push' },
];

class Workbench {
  static SPEEDS = [0.25, 0.5, 1];
  constructor() { this.scene = new Scene(); this.history = new History(); this.view = new View(); this.selId = 0; this.hoverId = 0;
    this.notice = null; this.hidden = false; this.values = true; this.typing = null; this.stroke = null; this.rev = 0; this.jumps = new Set();
    this._world = null; this.playing = false; this.speed = 1; this.link = null; this.dirty = true; this.measure = new Measure(this);
    this.graph = 'motion'; this.axis = 'x';
    this.stage = 0; this.allControls = false; this.opened = null;   // staged controls (65-stage.js): 0 is the whole bench; how it opened, for Reset
    this.wanted = [];   // the settings the task's yellow bar shows (08-task-knob.js), as '3.F'
    this.task = null; this.trusted = false; }   // task mode (66-task.js): { rules, setup, base }, or null for the open bench   // which graphs show under the bench (null: none), and the axis the motion graphs use

  // ---- the bench in motion ----
  // (a new world: a note about the last one's rope jerking no longer applies, so it goes)
  get world() { if (!this._world) { if (this.notice && this.notice.jerk) this.notice = null; this._world = new World(this.scene); this.told = 0; this.tell(); } return this._world; }
  // what the world has noted (a rope that jerked taut), said once each
  tell() { const w = this._world; if (!w) return; if ((this.told || 0) > w.notes.length) this.told = w.notes.length;
    for (const n of w.notes.slice(this.told || 0)) { this.say(this.noteText(n)); this.notice.jerk = true; } this.told = w.notes.length; }
  noteText(n) { const L = this.scene.labels(), names = n.ends.map((id) => L.get(id)).filter(Boolean), at = n.t > 0 ? '' : ' at the start';
    return names.length > 1 ? 'The rope jerked taut' + at + ': ' + names.join(' and ') + ' now move at the same speed along it. The kinetic energy lost in the jerk became thermal energy.'
      : 'The rope jerked taut' + at + ': ' + (names[0] || 'the block') + ' can no longer move away along it. The kinetic energy lost in the jerk became thermal energy.'; }
  get time() { return this._world ? this._world.t : 0; }
  get started() { return this.time > 0; }
  // the set-up changed: the clock goes back to zero and stops
  touch() { this._world = null; this.playing = false; this.dirty = true; this.rev++; }
  play() { if (this.scene.blocks.length === 0) { this.say('Add a block first: there is nothing to move.'); return; } if (this.world.stopped || this.liftDone) this.reset(); this.playing = true; this.rev++; this.dirty = true; }
  pause() { if (!this.playing) return; this.playing = false; this.rev++; this.dirty = true; }
  // an elevator ride drawn around a block (66-task.js, setup's `lift`): the clock can stop at a moment the task names
  get lift() { return (this.task && this.task.setup.lift) || null; }
  get liftDone() { const l = this.lift; return !!(l && l.stop && this.time >= l.stop - 1e-6); }
  // what the rider is doing: { v (up positive), word }
  get ride() { const l = this.lift, b = l && this.world.body(l.person); if (!b || b.gone) return null; const v = b.v.y; return { v, word: Math.abs(v) < 0.02 ? 'at rest' : this.time > 0 && Math.abs(v) <= l.rest ? 'at rest, within rounding' : v > 0 ? 'moving up' : 'moving down' }; }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  reset() { this._world = null; this.playing = false; this.rev++; this.dirty = true; }
  // run the clock on by `dt` seconds of wall time; true if anything moved
  tick(dt) { if (!this.playing) return false; const w = this.world, before = w.events.length; { const l = this.lift, d = Math.min(dt, 0.1) * this.speed; w.advance(l && l.stop ? Math.max(0, Math.min(d, l.stop - w.t)) : d); } this.tell();
    if (this.liftDone && !w.stopped) { const r = this.ride; this.playing = false; if (r) this.say('The clock stopped at t = ' + Fmt.num(this.lift.stop, 2) + ' s. The person is ' + r.word + '.'); this.rev++; }
    for (const e of w.events.slice(before)) this.say(this.scene.label(this.scene.get(e.id)) + ' ' + e.text + '.');
    if (w.stopped) { this.playing = false; this.say(w.stopped.id ? this.scene.label(this.scene.get(w.stopped.id)) + ' ' + w.stopped.text + '. Press ↺ to start again.' : 'The clock stopped: ' + w.stopped.text + '.'); this.rev++; }
    this.dirty = true; return true; }
  // back (or on) to a moment already run: the clock stops there, and runs on from there when played
  seek(t) { const w = this._world; if (!w || !w.rec.length) return false; this.playing = false; w.restore(w.at(Math.max(0, t))); this.told = w.notes.length; this.rev++; this.dirty = true; return true; }
  // ---- staged controls (65-stage.js): which controls are there ----
  get staged() { return this.stage > 0 && !this.allControls; }
  has(word) { return !word || !this.staged || (Stage.FROM[word] || Stage.LAST) <= this.stage; }
  // (a task that asks for its graphs gets the one it opens on, whatever the stage)
  hasGraph(k) { return this.has('graph.' + k) || !!(this.task && this.task.rules.shows('graphs') && (this.task.setup.graph || 'motion') === k); }
  // the picture may not be zoomed or panned: the task fixes it, or there is no Fit button yet to bring it back
  get viewFixed() { return !!(this.task && this.task.rules.viewLocked) || !this.has('zoom'); }
  setStage(n) { this.stage = n; this.allControls = false; this.keepOpening(); this.toStage(); }
  setAll(on) { if (!this.stage) return; this.endTyping(); this.allControls = !!on; this.toStage(); this.rev++; this.dirty = true; }
  // put away whatever the stage has no control for, so that nothing is left on that cannot be turned off
  toStage() { if (!this.staged) return;
    if (this.graph && !this.hasGraph(this.graph)) { this.graph = this.hasGraph('motion') ? 'motion' : null; this.axis = this.bestAxis(); }
    if (this.axis === 's' && !this.has('axis.s')) this.axis = this.bestAxis();
    if (!this.has('tools')) { if (this.measure.tape) this.toggleTape(); if (this.measure.angleOn) this.toggleAngle(); }
    if (!this.has('slow')) this.speed = 1; for (const k of Workbench.LOOKS) if (!this.has('view.' + k)) this.scene.opts[k] = this.opened.looks[k];
    this.rev++; this.dirty = true; }
  keepOpening() { this.opened = { scene: this.scene.clone(), frame: this.frame || null, graph: this.graph, axis: this.axis, looks: { ...this.scene.opts } }; }
  // Reset at a stage with no New and no presets: the set-up the page opened (or the preset last picked)
  reopen() { const o = this.opened; if (!o) return false; this.replace(o.scene.clone()); if (o.frame) { this.frame = o.frame; } this.fit(); this.graph = o.graph; this.axis = o.axis; this.toStage(); return true; }
  setGraph(kind) { this.graph = kind || null; this.rev++; this.dirty = true; }
  // the axis the motion graphs open on for a set-up that does not say: up, when everything starts out moving straight up or down
  bestAxis() { const w = this.world, side = (p) => Math.abs(p.x) > 1e-6, go = (p) => Math.abs(p.y) > 1e-6; return w.bodies.length && w.bodies.every((x) => !side(x.v) && !side(w.accel(x.id))) && w.bodies.some((x) => go(x.v) || go(w.accel(x.id))) ? 'y' : 'x'; }
  setAxis(axis) { this.axis = axis; this.rev++; this.dirty = true; }
  stepOnce() { if (this.scene.blocks.length === 0) return; this.playing = false; this.world.advance(1 / 30); this.tell(); this.rev++; this.dirty = true; }
  // the numbers on the arrows (W = 19.6 N ...): off leaves each arrow with just its symbol. A way of looking, like hide:
  // not part of the set-up, so it is not undone and survives a new preset.
  showValues(on) { on = !!on; if (on === this.values) return; this.values = on; this.dirty = true; this.rev++; }
  // (a task with hide=forces has no Show-forces button: nothing may tell the student to press it)
  // (a task that hides the force values hides them everywhere they are written, not only on the arrows)
  get noValues() { return !!(this.task && this.task.rules.hides('values')); }
  get canShow() { return !(this.task && this.task.rules.hides('forces')); }
  hide(on) { on = !!on; if (on === this.hidden) return; this.endTyping(); this.hidden = on; this.dirty = true; this.rev++; }

  get selected() { return this.scene.get(this.selId); }
  select(el) { this.endTyping(); const id = el ? el.id : 0; if (id !== this.selId) { this.selId = id; this.dirty = true; this.rev++; } }
  say(text) { this.notice = { text, at: Date.now() }; this.dirty = true; }

  // Run a change to the set-up; it becomes one undo step if anything really changed.
  edit(fn, tag) { this.endTyping(); const before = this.scene.snapshot(), sel = this.selected, from = sel instanceof Block ? sel.corners() : null, r = fn(this.scene); this.tidy(this.selected instanceof Block ? this.selected : null, this.selected === sel ? from : null); if (this.scene.snapshot() === before) return r;
    // (in a task, a change to something the task fixes is taken back, whatever made it)
    if (!this.lawful(before)) { this.refuse(before); return null; }
    this.history.record(before, tag); this.touch(); return r; }
  // ---- task mode: what the student may change (TaskRules); with no task everything may ----
  can(el, key) { return !this.task || this.task.rules.canEdit(el, key); }
  canMove(el) { return !this.task || this.task.rules.canMove(el); }
  canRemove(el) { return !this.task || this.task.rules.canRemove(el); }
  // (before the bench can be built on, only a part the student added for a task can be deleted)
  mayDelete(el) { return this.canRemove(el) && (this.has('build') || !!(this.task && !this.task.rules.own(el))); }
  canAdd(key) { return !this.task || this.task.rules.canAdd(key); }
  // (in a task, what the student adds never takes the id of a part of the task's set-up, even one they deleted)
  fresh(s) { if (this.task) s.nextId = Math.max(s.nextId, this.task.rules.nextFree); return s; }
  lawful(before) { return !this.task || this.trusted || this.task.rules.lawful(Scene.restore(before), this.scene); }
  refuse(before) { this.scene = Scene.restore(before); if (!this.selected) this.selId = 0; this.say(TaskRules.NO); this.touch(); }

  // ---- adding and removing ----
  spot(el) { const v = this.view.visible, w = v.x1 - v.x0, cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2;
    let x = Math.round((cx + (el instanceof Surface ? -0.25 * w : 0)) * 10) / 10, y = Math.round((cy + (el instanceof Block ? 0.15 * (v.y1 - v.y0) : el instanceof Pulley || el instanceof Anchor || (el instanceof Surface && el.angle === 180) ? 0.3 * (v.y1 - v.y0) : -0.2 * (v.y1 - v.y0))) * 10) / 10;
    for (let i = 0; i < 30 && this.scene.els.some((e) => !e.isLink && Math.abs(e.x - x) < 0.15 && Math.abs(e.y - y) < 0.15); i++) { x += 0.3; y -= 0.2; }
    return { x, y }; }
  // a wall stands on the floor (or table) there is, facing the blocks: just past the last of them, or at the floor's end
  wallSpot() { const f = this.scene.ofType(Surface).find((s) => s.kind === 'Floor'); if (!f) return null; const on = this.riders(f).map((r) => r.k), far = on.length ? Math.max(...on.map((k) => k.x + k.w / 2)) + 0.6 : f.b.x;
    const x = Math.round(Math.min(f.b.x, far) * 10) / 10; return this.scene.ofType(Surface).some((s) => s.kind === 'Wall' && Math.abs(s.x - x) < 0.15) ? null : { x, y: f.y }; }
  add(key) { const m = ADD_MENU.find((a) => a.key === key); if (!m || !this.canAdd(key)) return null;
    if (m.link) { this.startLink(m.link); return null; }
    if (this.scene.full) { this.say('The bench holds ' + Scene.MAX + ' things. Remove one to add another.'); return null; }
    return this.edit((s) => { this.fresh(s); const el = Element.from(m.make), at = (key === 'wall' && this.wallSpot()) || this.spot(el); el.set('x', at.x); el.set('y', at.y); s.add(el); if (el instanceof Block) this.snap(el); this.selId = el.id; return el; }); }
  remove() { const el = this.selected; if (!el) return false; if (!this.canRemove(el)) { this.say(TaskRules.NO); return false; } this.edit((s) => s.remove(el.id)); this.selId = 0; return true; }
  duplicate() { const el = this.selected; if (!el || el.isLink) return null;
    if (this.scene.full) { this.say('The bench holds ' + Scene.MAX + ' things. Remove one to add another.'); return null; }
    return this.edit((s) => { this.fresh(s); const c = el.clone(); c.id = 0; c.set('x', el.x + 0.3); c.set('y', el.y + (el instanceof Block ? 0.4 : -0.3)); s.add(c); if (c instanceof Block) this.snap(c); this.selId = c.id; return c; }); }

  // ---- joining things: a rope, a spring, an applied force ----
  // While joining, clicks pick what to join (see pickLink); Escape or a click on nothing gives up.
  startLink(kind) { this.reset(); this.link = { kind, picks: [] }; this.select(null); this.rev++; this.dirty = true; }
  cancelLink() { if (!this.link) return false; this.link = null; this.rev++; this.dirty = true; return true; }
  get linkHint() { const l = this.link; if (!l) return ''; const n = l.picks.length;
    if (l.kind === 'push') return 'Click the block to push or pull';
    if (l.kind === 'spring') return n === 0 ? 'Spring: click a block or an anchor' : 'Spring: now click the other end (a block or an anchor)';
    return n === 0 ? 'Rope: click a block or an anchor to start' : 'Rope: click any pulleys it goes over, then the block or anchor at its far end'; }
  // the element clicked while joining: true if it was taken
  pickLink(el) { const l = this.link; if (!l || !el) return false; const ok = (e) => e instanceof Block || e instanceof Anchor;
    if (l.kind === 'push') { if (!(el instanceof Block)) { this.say('An applied force acts on a block.'); return false; } this.link = null; this.edit((s) => { const p = this.fresh(s).add({ t: 'push', on: el.id }); if (p) this.selId = p.id; }); return true; }
    if (l.kind === 'spring') { if (!ok(el)) { this.say('A spring joins blocks and anchors.'); return false; }
      if (!l.picks.length) { l.picks.push(el.id); this.rev++; this.dirty = true; return true; }
      const a = this.scene.get(l.picks[0]); if (el.id === a.id || (!(a instanceof Block) && !(el instanceof Block))) { this.say(el.id === a.id ? 'Click the other end.' : 'One end of a spring must be a block.'); return false; }
      this.link = null; this.edit((s) => { const sp = this.fresh(s).add({ t: 'spring', from: a.id, to: el.id, rest: Math.max(0.05, Math.round(V.dist(a.pos, el.pos) * 20) / 20) }); if (sp) this.selId = sp.id; }); return true; }
    // a rope: an end, any pulleys, an end
    if (!l.picks.length) { if (!ok(el)) { this.say('A rope starts at a block or an anchor.'); return false; } l.picks.push(el.id); this.rev++; this.dirty = true; return true; }
    if (el instanceof Pulley) { if (l.picks.includes(el.id)) { this.say('The rope already goes over that pulley.'); return false; } l.picks.push(el.id); this.rev++; this.dirty = true; return true; }
    if (!ok(el) || el.id === l.picks[0]) { this.say(el.id === l.picks[0] ? 'A rope needs two different ends.' : 'Click a pulley, or the block or anchor at the far end.'); return false; }
    const [from, ...via] = l.picks; this.link = null;
    this.edit((s) => { const r = this.fresh(s).add({ t: 'rope', from, to: el.id, via }); if (r) this.selId = r.id; else this.say('That rope cannot be laid: does it go round a pulley too tightly?'); }); return true; }

  // ---- a block put down near a surface or another block settles onto it ----
  // Returns true if it was snapped. Only what is below it (along the support's normal) and close counts.
  snap(el, reach) { reach = reach == null ? 0.25 : reach; let best = null;
    for (const s of this.scene.ofType(Surface)) { const n = s.normal; if (n.y < 0.2) continue; const rel = V.sub(el.pos, s.a), along = V.dot(rel, s.dir), up = V.dot(rel, n), gap = up - el.h / 2;
      if (along < 0 || along > s.length || gap < -el.h || gap > reach) continue; if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { gap, at: V.add(V.at(s.a, s.dir, along), V.mul(n, el.h / 2)), ang: World.tilt(s.dir) }; }
    for (const o of this.scene.blocks) { if (o === el) continue; const ov = V.polar(o.angle + 90), ou = V.polar(o.angle), rel = V.sub(el.pos, o.pos), along = V.dot(rel, ou), up = V.dot(rel, ov), gap = up - o.h / 2 - el.h / 2;
      if (Math.abs(along) > o.w / 2 || gap < -el.h || gap > reach) continue; if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { gap, at: V.add(V.add(o.pos, V.mul(ou, along)), V.mul(ov, o.h / 2 + el.h / 2)), ang: o.angle }; }
    if (!best) return this.lean(el, reach); el.set('angle', best.ang); el.x = Math.round(best.at.x * 1e6) / 1e6; el.y = Math.round(best.at.y * 1e6) / 1e6; this.lean(el, reach); return true; }
  // a level block brought near a wall is set flush against its face (at the height it has), so that a push into the wall meets it
  lean(el, reach) { if (Math.abs(el.angle) > 1e-6) return false; let best = null;
    for (const s of this.scene.ofType(Surface)) { if (s.kind !== 'Wall') continue; const n = s.normal, rel = V.sub(el.pos, s.a), along = V.dot(rel, s.dir), gap = V.dot(rel, n) - el.w / 2;
      if (along + el.h / 2 <= 0.01 || along - el.h / 2 >= s.length - 0.01 || gap < -el.w || gap > reach) continue; if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { gap, x: s.x + n.x * el.w / 2 }; }
    if (!best) return false; el.x = Math.round(best.x * 1e6) / 1e6; return true; }

  // ---- nothing is put inside a solid: a block that a drag, a typed value, a change to a surface or a loaded set-up
  // would leave inside a ramp's wedge, a floor or another block is pushed out the shortest way (onto the face, taking its
  // tilt, if that is a face that holds things up). So the clock always starts from a bench that obeys its own rules:
  // nothing pops out, and no energy appears, when it runs. `first` (the block being moved) gives way to the others. ----
  static EPS = 1e-4;   // m: an overlap this small is touching
  // How far, and which way, block `el` must move to leave the convex polygon `pts`: { o, n }, or null if it is not
  // inside. The shortest way out, except that a block being dragged or typed (`from`: its corners where it last was,
  // clear of everything) leaves by the side it came in from, so it slides along a face instead of jumping through.
  static escape(el, pts, from) { const R = el.corners(), axes = [];
    for (const P of [R, pts]) for (let i = 0; i < P.length; i++) { const d = V.sub(P[(i + 1) % P.length], P[i]), l = V.len(d); if (l > 1e-12) axes.push({ x: -d.y / l, y: d.x / l }); }
    const pr = (P, n) => { let lo = Infinity, hi = -Infinity; for (const p of P) { const x = V.dot(p, n); lo = Math.min(lo, x); hi = Math.max(hi, x); } return { lo, hi }; };
    const cR = V.mul(R.reduce((s, p) => V.add(s, p), { x: 0, y: 0 }), 1 / R.length), cP = V.mul(pts.reduce((s, p) => V.add(s, p), { x: 0, y: 0 }), 1 / pts.length);
    let best = null, kept = null;
    for (const n of axes) { const a = pr(R, n), b = pr(pts, n), up = b.hi - a.lo, down = a.hi - b.lo, o = Math.min(up, down); if (o <= Workbench.EPS) return null;
      if (!best || o < best.o - 1e-12) best = { o, n: up < down || (up === down && V.dot(V.sub(cR, cP), n) >= 0) ? n : V.mul(n, -1) };
      if (from) { const f = pr(from, n);
        if (f.lo >= b.hi - Workbench.EPS && (!kept || up < kept.o)) kept = { o: up, n };
        if (f.hi <= b.lo + Workbench.EPS && (!kept || down < kept.o)) kept = { o: down, n: V.mul(n, -1) }; } }
    return kept || best; }
  // The scene with every block out of every solid; returns true if anything moved. `first` is the block being moved
  // (the others hold still for it), `from` its corners where it last was.
  static tidy(scene, first, from) { const blocks = scene.blocks; if (!blocks.length) return false; let moved = false;
    const order = first && blocks.includes(first) ? [first, ...blocks.filter((b) => b !== first)] : blocks, surfaces = scene.ofType(Surface);
    const put = (k, c) => { k.x = Math.round(c.x * 1e6) / 1e6; k.y = Math.round(c.y * 1e6) / 1e6; };
    for (let pass = 0; pass < 12; pass++) { let any = false;
      for (const k of order) for (let tries = 0; tries < 6; tries++) { let worst = null; const was = k === first && from ? from : null;
        for (const s of surfaces) { const e = Workbench.escape(k, s.solid(), was); if (e && (!worst || e.o > worst.o)) worst = { ...e, s }; }
        // (the block being moved gives way to the others; the others give way to it only if it could not)
        for (const o of blocks) { if (o === k || (k !== first && o !== first && order.indexOf(o) > order.indexOf(k))) continue; const e = Workbench.escape(k, o.corners(), was); if (e && (!worst || e.o > worst.o)) worst = { ...e, s: null }; }
        if (!worst) break; any = moved = true;
        const s = worst.s;
        // pushed out through a face that holds things up: it rests on that face, tilted with it
        if (s && s.normal.y > 0.2 && V.dot(worst.n, s.normal) > 0.999) { const along = Math.max(0, Math.min(s.length, V.dot(V.sub(k.pos, s.a), s.dir)));
          k.angle = World.tilt(s.dir); put(k, V.add(V.at(s.a, s.dir, along), V.mul(s.normal, k.h / 2))); }
        else put(k, V.add(k.pos, V.mul(worst.n, worst.o))); }
      if (!any) break; }
    return moved; }
  tidy(first, from) { return Workbench.tidy(this.scene, first || null, from || null); }

  // ---- what rests on what: a block resting on a surface or on another block goes with it when that is moved,
  // turned, stretched or resized, so that turning a ramp never leaves its block in mid-air or inside the ramp.
  // (A block made taller or shorter keeps its bottom where it was.) A block the task fixes in place stays. ----
  // the blocks resting directly on `el` (a surface that can hold things up, or a block), each with where it sits:
  // d, its distance along the surface from its start, or across the block from its centre
  riders(el) { const out = [], T = World.TOL;
    for (const k of this.scene.blocks) { if (k === el) continue;
      if (el instanceof Surface) { const n = el.normal; if (n.y < 0.2 || Math.abs(Angle.diff(k.angle, World.tilt(el.dir))) > 0.5) continue;
        const rel = V.sub(k.pos, el.a), d = V.dot(rel, el.dir), up = V.dot(rel, n); if (d >= -1e-6 && d <= el.length + 1e-6 && Math.abs(up - k.h / 2) <= T) out.push({ k, d }); }
      else if (el instanceof Block) { if (Math.abs(Angle.diff(k.angle, el.angle)) > 0.5) continue;
        const rel = V.sub(k.pos, el.pos), d = V.dot(rel, el.u), up = V.dot(rel, el.v); if (Math.abs(d) <= el.w / 2 + 1e-6 && Math.abs(up - (el.h + k.h) / 2) <= T) out.push({ k, d }); } }
    return out; }
  // run fn (a change to el), carrying what rests on el with it
  carry(el, fn) { if (!(el instanceof Surface || el instanceof Block)) return fn();
    const pile = [], seen = new Set([el]), walk = (base) => { for (const r of this.riders(base)) { if (seen.has(r.k)) continue; seen.add(r.k); pile.push({ base, ...r }); walk(r.k); } };
    walk(el);
    const sits = el instanceof Block && this.scene.els.some((o) => (o instanceof Surface || (o instanceof Block && o !== el)) && this.riders(o).some((r) => r.k === el));
    const was = { a: el.a, b: el.b, len: el.length, h: el.h };
    const out = fn();
    if (sits && el.h !== was.h) { const at = V.add(el.pos, V.mul(el.v, (el.h - was.h) / 2)); el.set('x', at.x); el.set('y', at.y); }
    const put = (k, c, ang) => { k.set('angle', ang); k.set('x', Math.round(c.x * 1e6) / 1e6); k.set('y', Math.round(c.y * 1e6) / 1e6); };
    for (const p of pile) { const k = p.k, base = p.base; if (!this.canMove(k) || !this.can(k, 'angle')) continue;
      if (base instanceof Surface) { if (base.normal.y < 0.2) continue;       // (turned over: nothing rests on it now)
        // the distance along it is kept from whichever end stayed put (it turns about one end; dragged by its handle
        // past the vertical its ends trade places); moved bodily, from its start
        const same = (p1, p2) => V.dist(p1, p2) < 1e-6, L = base.length; let s = p.d;
        if (base === el) { if (same(was.a, el.a)) s = p.d; else if (same(was.b, el.b)) s = L - (was.len - p.d); else if (same(was.a, el.b)) s = L - p.d; else if (same(was.b, el.a)) s = was.len - p.d; }
        s = Math.max(0, Math.min(L, s)); put(k, V.add(V.at(base.a, base.dir, s), V.mul(base.normal, k.h / 2)), World.tilt(base.dir)); }
      else put(k, V.add(V.at(base.pos, base.u, p.d), V.mul(base.v, (base.h + k.h) / 2)), base.angle); }
    return out; }

  // ---- changing the selected element ----
  rotate(deg) { const el = this.selected; if (!el || !(el instanceof Surface || el instanceof Push)) return; if (!this.can(el, 'angle')) { this.say(TaskRules.NO); return; } this.edit(() => this.carry(el, () => el.set('angle', el.angle + deg)), 'turn' + el.id); }
  nudge(dx, dy) { const el = this.selected; if (!el || el.isLink) return; if (!this.canMove(el)) { this.say(TaskRules.NO); return; } this.edit(() => this.carry(el, () => { el.set('x', el.x + dx); el.set('y', el.y + dy); }), 'nudge' + el.id); }
  pick(item) { this.edit(() => item.pick()); }
  type(key, v, el = this.selected) { if (!el || !isFinite(v) || !el.spec(key)) return false; if (!this.can(el, key)) { this.say(TaskRules.NO); return false; }
    if (this.typing && this.typing.id !== el.id) this.endTyping(); if (!this.typing) this.typing = { id: el.id, before: this.scene.snapshot() };
    const from = el instanceof Block ? el.corners() : null; this.carry(el, () => el.set(key, v)); this.tidy(el instanceof Block ? el : null, from); this.touch(); return true; }
  // ---- the task's knob (08-task-knob.js): "3.F" is setting F of part 3; "push.F" the last push the student added ----
  part(what) { const [id, key] = String(what).split('.'), own = (e) => !this.task || !this.task.rules.own(e); return { key, el: /^\d+$/.test(id) ? this.scene.get(+id) : this.scene.els.filter((e) => e.type === id && own(e)).pop() || null }; }
  knob(refresh) { return { get: (w) => { const { el, key } = this.part(w), s = el && el.spec(key); return s && this.can(el, key) ? { v: el[key], min: s.min, max: s.max, step: s.step } : null; },
    put: (w, n) => { const { el, key } = this.part(w); if (el && this.type(key, n, el)) refresh(); }, end: () => { this.endTyping(); refresh(); },
    // (with nothing picked, the part the task is about is picked: its box, and nothing locked, is what the panel shows)
    keep: (w) => { if (this.selected || this.link) return; const { el } = this.part(w); if (el) { this.selId = el.id; this.dirty = true; this.rev++; refresh(); } } }; }
  endTyping(cancel) { const t = this.typing; if (!t) return; this.typing = null;
    if (cancel) { this.scene = Scene.restore(t.before); this.touch(); return; }
    if (this.scene.snapshot() !== t.before) this.history.record(t.before); this.dirty = true; }
  setG(g) { if (!this.can(null, 'g')) { this.say(TaskRules.NO); return; } this.edit((s) => { s.opts.g = g; }); }
  toggleOpt(opt) { if (!(opt in Scene.OPTS) || typeof Scene.OPTS[opt] !== 'boolean') return;
    // (what is drawn is not the set-up: showing or hiding it leaves the clock where it is)
    if (Workbench.LOOKS.includes(opt)) { this.scene.opts[opt] = !this.scene.opts[opt]; this.rev++; this.dirty = true; return; }
    this.edit((s) => { s.opts[opt] = !s.opts[opt]; }); }
  static LOOKS = ['fbd', 'grid', 'components', 'trails'];

  // ---- a drag is one undo step: begin(), change freely, then commit() ----
  begin() { this.endTyping(); this.reset(); this.stroke = this.scene.snapshot(); }
  commit() { const s = this.stroke; this.stroke = null; if (s && !this.lawful(s)) { this.refuse(s); return; } if (s && this.scene.snapshot() !== s) this.history.record(s); this.touch(); }
  abandon() { const s = this.stroke; this.stroke = null; if (s) { this.scene = Scene.restore(s); this.touch(); } }
  moveTo(el, x, y) { el.set('x', x); el.set('y', y); this.touch(); }

  // ---- whole-bench changes ----
  // (a new bench always starts with the clock at zero, even when it is the same set-up again: a preset picked twice, Reset)
  replace(scene) { this.frame = null; this.reset(); Workbench.tidy(scene); const before = this.scene.snapshot(), was = this.trusted; this.trusted = true; try { this.edit(() => { this.scene = scene; }); } finally { this.trusted = was; } const after = this.scene.snapshot();
    if (after !== before) { if (this.jumps.size > 300) this.jumps.clear(); this.jumps.add(before + '\n' + after); }
    this.selId = 0; this.hoverId = 0; this.link = null; this.fit(); }
  loadPreset(key) { const p = PRESET(key); if (!p || this.task) return false; this.replace(Scene.from({ els: p.els, opts: p.opts })); if (p.view) { this.frame = p.view; this.fit(); } this.graph = p.graph === undefined ? 'motion' : p.graph; this.axis = p.axis || 'x'; if (this.stage) { this.keepOpening(); this.toStage(); } return true; }
  clear() { if (this.task) return this.resetTask(); if (this.staged) return this.reopen(); this.replace(new Scene()); return true; }

  // ---- task mode (docs/BENCH-TASKS.md): open set up for a task; Reset goes back to that set-up ----
  // p: TaskParams.read(). With no usable setup= the bench as it opened (a preset, a share link) is the task's set-up.
  startTask(p) { const s = TaskSetup.read(p.setup) || { scene: this.scene.clone(), view: this.frame || null, graph: this.graph, axis: this.axis }; Workbench.tidy(s.scene);
    this.task = { rules: new TaskRules(p, s.scene), setup: s, base: s.scene.toJSON() }; this.resetTask(); this.history.clear();
    const R = this.task.rules; if (R.hides('forces')) this.hidden = true; else if (R.shows('forces')) this.hidden = false;
    if (R.hides('values')) this.values = false; else if (R.shows('values')) this.values = true; return true; }
  resetTask() { const t = this.task; if (!t) return false; this.replace(t.setup.scene.clone()); this.looks();
    if (t.setup.view) { this.frame = t.setup.view; this.fit(); } if (t.setup.graph !== undefined) this.graph = t.setup.graph; if (t.setup.axis) this.axis = t.setup.axis;
    if (t.rules.hides('graphs')) this.graph = null; else if (t.rules.shows('graphs') && !this.graph) this.graph = 'motion'; this.toStage(); return true; }
  // the task's show= / hide= words for the switches that live in the set-up's options
  looks() { const R = this.task && this.task.rules; if (!R) return; for (const k of ['fbd', 'grid', 'components', 'trails']) { if (R.hides(k)) this.scene.opts[k] = false; else if (R.shows(k)) this.scene.opts[k] = true; } }
  // a set-up sent by the page (a student's saved work): it replaces the bench, and Reset still goes back to the task's
  // (one the task's rules would not have allowed -- an old save from before the task was changed, or one made by hand -- is
  // refused: the bench stays as it is)
  loadTask(code) { const s = TaskSetup.read(code); if (s) Workbench.tidy(s.scene); if (!s || !this.task || !this.task.rules.lawful(this.task.setup.scene, s.scene)) return false; this.replace(s.scene); this.looks(); if (this.task.setup.view) { this.frame = this.task.setup.view; this.fit(); } this.toStage(); this.history.clear(); return true; }
  step(snap) { if (snap == null) return false; const now = this.scene.snapshot(); this.scene = Scene.restore(snap); if (!this.selected) this.selId = 0; this.hoverId = 0; this.touch();
    if (this.jumps.has(snap + '\n' + now) || this.jumps.has(now + '\n' + snap)) this.fit(); return true; }
  undo() { this.endTyping(); this.link = null; return this.step(this.history.undo(this.scene.snapshot())); }
  redo() { this.endTyping(); this.link = null; return this.step(this.history.redo(this.scene.snapshot())); }

  // ---- the measuring tools (not part of the set-up, so not undo steps) ----
  toggleTape() { const on = this.measure.toggleTape(); this.dirty = true; this.rev++; return on; }
  toggleAngle() { const on = this.measure.toggleAngle(); this.dirty = true; this.rev++; return on; }

  // ---- the view ----
  // (a preset may name the part of the bench to show: a floor that runs on off the side need not shrink the view)
  box() { return this.frame || this.scene.bounds(); }
  fit() { this.view.fit(this.box()); this.dirty = true; }

  // ---- what the page reports to whoever embeds it ----
  snapshot() { const L = this.scene.labels(), w = this.world, num = (x) => (isFinite(x) ? Math.round(x * 1000) / 1000 : null);
    return { hidden: this.hidden, values: this.values, time: num(w.t), playing: this.playing, selected: this.selId ? L.get(this.selId) || null : null, opts: { ...this.scene.opts },
      elements: this.scene.els.map((e) => ({ label: L.get(e.id), kind: e.kind, ...e.toJSON() })),
      blocks: this.hidden ? [] : w.bodies.map((b) => ({ label: L.get(b.id), x: num(b.p.x), y: num(b.p.y), vx: num(b.v.x), vy: num(b.v.y), ax: num(w.sol.a[b.i].x), ay: num(w.sol.a[b.i].y),
        forces: w.forcesOn(b.id).map((f) => ({ kind: f.kind, by: f.by ? L.get(f.by.id) || null : null, Fx: num(f.F.x), Fy: num(f.F.y) })) })),
      ropes: this.hidden ? [] : w.sol.ropes.map((r) => ({ label: L.get(r.rope.id), T: num(r.T) })) }; }
}
