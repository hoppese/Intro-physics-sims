// =====================================================================
// Sim -- the state of the page: which situation, its settings, the clock,
// what is drawn, and the camera. Every situation keeps its own settings, so
// switching away and back finds them as they were. A change of setting puts
// the clock back to zero. Loads paused.
// =====================================================================
class Sim {
  static SPEEDS = [0.25, 0.5, 1];
  static SHOW = [['v', 'Velocity', 'The velocity: along the path, at a tangent to the circle'], ['a', 'Acceleration', 'The acceleration: toward the center (plus a part along the path where the speed changes)'],
    ['forces', 'Forces', 'Every force on the object'], ['comps', 'Components', 'Each force split into its part toward the center (r) and its part along z'], ['axes', 'r, t, z axes', 'The axes that go around with the object: r toward the center, t along the path, z across the circle'],
    ['nums', 'Values', 'The magnitude of each vector written beside its arrow (off: just the symbol, F_G, F_N, v, a …)']];
  constructor() { this.all = {}; for (const k of Object.keys(SITUATIONS)) this.all[k] = new SITUATIONS[k]();
    this.key = 'puck'; this.playing = false; this.speed = 1; this.hidden = false; this.show = { v: true, a: true, forces: true, comps: false, axes: false, nums: true };
    this.stage = 0; this.allControls = false; this.aLater = false;
    this.cam = new Camera(); this.rev = 0; this.dirty = true; this.trail = []; this.task = null; this.notice = null; this.frame(); }
  get sit() { return this.all[this.key]; }
  // the note on the picture: what happened, or what is about to. With the forces hidden (a prediction to make first)
  // it waits for the run, and then says what happens without the numbers.
  get note() { const s = this.sit; if (s.done) return s.done; if (!this.hasShow('forces')) return s.cut ? Stage.CUT : ''; if (!s.event || !this.hidden || this.task) return s.event || ''; return this.time > 0 ? s.brief || '' : ''; }
  // ---- staged controls (65-stage.js): which controls are there ----
  get staged() { return this.stage > 0 && !this.allControls; }
  has(word) { return !word || !this.staged || (Stage.FROM[word] || Stage.LAST) <= this.stage; }
  hasShow(k) { return this.has(Stage.SHOW[k]) || !!(this.task && Object.entries(TaskRules.LOOKS).some(([w, c]) => c === k && this.task.rules.shows(w))); }
  setStage(n) { this.stage = n; this.allControls = false; this.nums0 = this.show.nums; this.key0 = this.key; this.toStage(); this.bump(); }
  setAll(on) { if (!this.stage) return; this.allControls = !!on; if (!on && this.key !== this.key0 && !this.has('situations')) this.choose(this.key0); this.toStage(); this.bump(); }
  // put away whatever the stage has no control for, so that nothing is left on that cannot be turned off
  toStage() { if (!this.staged) return; for (const k of ['comps', 'axes']) if (!this.hasShow(k)) this.show[k] = false;
    if (!this.hasShow('nums')) this.show.nums = this.nums0; if (!this.has('slow')) this.speed = 1; if (this.cam.view === 'follow' && !this.has('view.follow')) this.view('3d'); }
  // are the forces off the page? (hidden, or not taught yet) And the acceleration? Hide forces leaves it alone, since a
  // class meets it before forces; only a graded task that hides the forces hides it too, for there it is what is asked.
  get noForces() { return this.hidden || !this.hasShow('forces'); }
  get noAcc() { const r = this.task && this.task.rules; return !!r && r.hides('forces') && !r.shows('acceleration'); }

  bump() { this.rev++; this.dirty = true; if (this.sit.t === 0) this.trail = []; }

  // ---- which situation, and its settings ----
  // (in a task, `this.task` says what may change: see 66-task.js. Without a task every `can` is true.)
  can(what) { return !this.task || this.task.rules.can(what); }
  outOf(p) { this.notice = { text: p.label + ' goes from ' + p.min + ' to ' + p.max + ' ' + p.unit + ' here.', at: Date.now() }; this.bump(); }
  refuse() { this.notice = { text: TaskRules.NO, at: Date.now() }; this.bump(); return false; }
  choose(k) { if (!SITUATIONS[k]) return false; if (this.task) return this.refuse(); this.key = k; this.cam.scene = k; this.playing = false; this.sit.reset(); this.cam.setView(k === 'vertical' || k === 'ferris' ? 'side' : k === 'orbit' ? 'top' : '3d'); this.frame(); this.bump(); return true; }
  set(key, v) { if (!this.can(key)) return this.refuse();
    // (a circular orbit keeps its circular speed when the height changes, unless the speed is fixed for a task)
    const ok = this.key === 'orbit' && !this.can('v') ? Situation.prototype.set.call(this.sit, key, v) : this.sit.set(key, v); if (ok) { this.playing = false; this.frame(); this.bump(); } return ok; }
  setVariant(k) { if (k !== this.sit.variant && !this.can('variant')) return this.refuse(); if (this.sit.setVariant(k)) { this.playing = false; this.frame(); this.bump(); } }
  setRoad(k) { if (k !== this.sit.road && !this.can('road')) return this.refuse(); if (this.sit.setRoad(k)) { this.playing = false; this.bump(); } }
  // what the camera looks at, and how big the scene is (metres)
  frame() { const s = this.sit, k = this.key;
    if (k === 'puck') this.cam.frame({ x: 0, y: 0, z: 0 }, Puck.TABLE * 0.95);
    else if (k === 'flat' || k === 'banked') this.cam.frame({ x: 0, y: 0, z: 0 }, s.vals.r + 6);
    else if (k === 'conical') this.cam.frame({ x: 0, y: 0, z: s.pivot.z * 0.55 }, Math.max(1.2, s.vals.L * 0.85 + 0.3));
    else if (k === 'ferris') this.cam.frame({ ...s.c, z: s.c.z - 0.2 * s.vals.r }, s.vals.r * 1.2 + 2.5);      // (a little low, so the rider's F_G at the bottom clears the buttons)
    else if (k === 'orbit') this.cam.frame({ x: 0, y: 0, z: 0 }, s.extent);
    else this.cam.frame({ ...s.c }, s.vals.r * 1.25 + (s.variant === 'loop' ? 1.5 : 0.3)); }
  get size() { return this.cam.size; }

  // ---- the clock ----
  get time() { return this.sit.t; }
  play() { if (this.sit.done) this.sit.reset(); this.playing = true; this.bump(); }
  pause() { if (!this.playing) return; this.playing = false; this.bump(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  reset() { this.playing = false; this.sit.reset(); this.bump(); }
  step() { this.playing = false; this.sit.advance(1 / 30); this.bump(); }
  tick(dt) { if (!this.playing) return false; this.sit.advance(Math.min(dt, 0.1) * this.speed); this.mark(); if (this.sit.done) { this.playing = false; this.rev++; }   // (rev: the panel must show Run again, and the last values)
    this.dirty = true; return true; }
  // where it has been lately (the last TRAIL seconds, or the whole path for an orbit): a skid or a cut string shows
  // as the straight line it is. A point is kept only once the object has moved a little, so a long path stays short.
  static TRAIL = 2.5;
  mark() { const t = this.sit.t, T = this.trail, p = this.sit.now().p, keep = this.sit.constructor.TRAIL || Sim.TRAIL; if (T.length && T[T.length - 1].t > t) T.length = 0;
    if (keep === Infinity && T.length > 1 && V3.len(V3.sub(p, T[T.length - 1].p)) < this.size / 250) return;
    T.push({ t, p }); while (T.length && T[0].t < t - keep) T.shift(); if (T.length > 4000) T.splice(0, T.length - 4000); }
  circular() { if (this.key !== 'orbit') return; if (!this.can('v')) return this.refuse(); this.sit.setCircular(); this.playing = false; this.frame(); this.bump(); }
  snip() { if (this.key !== 'puck') return; this.sit.snip(); this.bump(); }

  // ---- what is drawn ----
  hide(on) { on = !!on; if (on === this.hidden) return; if (this.task && this.task.rules.hides('forces')) return; this.hidden = on; if (!on && this.aLater) { this.show.a = true; this.aLater = false; } this.bump(); }
  // a link with hide=1 (predict first) also opens without the acceleration; its button, or Show forces, brings it
  predict() { this.hide(true); if (this.hidden && this.show.a) { this.show.a = false; this.aLater = true; } }
  toggleShow(k) { if (!(k in this.show)) return; if (this.task && this.task.rules.hidesShow(k)) return; this.show[k] = !this.show[k]; if (k === 'a') this.aLater = false; this.bump(); }
  // a set view (the 3D / Top / Side buttons, and Follow on a curve): it also takes away a pan and puts the inset home
  view(k) { if (this.viewLocked) return; if (k === 'follow' && !this.curve) return; if (this.cam.setView(k)) { this.aim(); this.bump(); } }
  // the view by hand: turn it (drag), slide it (Shift+drag, two fingers), zoom; a task's lock=view stops all three.
  // None of it is part of the set-up, the summary or what has changed (only the set view's name can come in a set-up).
  get viewLocked() { return !!(this.task && this.task.rules.viewLocked); }
  turn(dx, dy) { if (this.viewLocked) return false; this.cam.orbit(dx, dy); this.bump(); return true; }
  slide(x0, y0, x1, y1) { if (this.viewLocked) return false; this.cam.panBy(x0, y0, x1, y1); this.bump(); return true; }
  zoom(k) { if (this.viewLocked || !this.has('zoom')) return false; this.cam.zoomBy(k); this.bump(); return true; }
  // the cross-section dragged so its top-left corner is at (x, y), kept wholly on the W × H canvas (any time, even in a task)
  moveInset(x, y, W, H) { const b = Renderer.INSETBOX(W, H, { x, y }); this.cam.inset = { x: b.x0, y: b.y0 }; this.dirty = true; }
  get curve() { return this.key === 'flat' || this.key === 'banked'; }
  // Follow keeps the camera behind the car (called before every picture)
  aim() { if (this.cam.view !== 'follow') return; if (!this.curve) { this.cam.setView('3d'); return; } this.cam.behind(this.sit.now().p); }

  // ---- the situation and its settings as plain data (a task's set-up, the catch-all behind the locks) ----
  config() { const s = this.sit; return { key: this.key, variant: s.variant, road: s.road, vals: { ...s.vals } }; }
  // put a config back exactly as it was (no clamping, no circular-orbit coupling), at t = 0
  restore(c) { if (!c || !SITUATIONS[c.key]) return false; this.key = c.key; this.cam.scene = c.key; const s = this.sit; if (c.variant != null && s.constructor.VARIANTS) s.variant = c.variant; s.road = c.road || s.road;
    s.vals = { ...c.vals }; s.reset(); this.playing = false; this.frame(); this.bump(); return true; }

  // ---- what the page reports to whoever embeds it ----
  snapshot() { const s = this.sit, n = s.now(), r = (x) => Math.round(x * 1000) / 1000;
    return { situation: this.key, variant: s.variant, road: s.road, settings: { ...s.vals }, t: r(s.t), status: s.done || s.event || '',
      speed: r(V3.len(n.v)), forces: this.hidden ? [] : n.forces.map((f) => ({ kind: f.kind, by: f.by || '', magnitude: r(V3.len(f.F)) })) }; }
}
