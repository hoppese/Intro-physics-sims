// =====================================================================
// Lab -- the state of the page: which world and preset, the setup it was
// built from (the bodies' starting values, which the panel and the canvas
// edit), the running World, the clock, what is drawn, and the view. Any change
// to the setup builds the World again from t = 0. Loads paused.
// =====================================================================
class Lab {
  static SPEEDS = [1, 0.25, 0.05];          // full speed, a quarter, a twentieth (to watch a collision happen)
  static SHOW = [['p', 'Momentum', 'Each body’s momentum: its mass times its velocity'], ['P', 'Total momentum', 'The total momentum of everything, drawn from the center of mass'], ['cm', 'Center of mass', 'The center of mass of everything, and its path'],
    ['forces', 'Forces', 'The forces the bodies exert on each other: always in equal and opposite pairs'], ['v', 'Velocity', 'Each body’s velocity'], ['trails', 'Paths', 'Where each body has been'],
    ['nums', 'Numbers', 'The magnitude of each vector written beside its arrow (off: just the symbol, p, v, F, P …; the table keeps its numbers)']];
  static MAX = 6;
  // the fastest a body may be set going, in m/s: on the track and the table 100 m/s (faster than any cart, and the fastest
  // hit the contact springs can follow); in space 1000 km/s
  static VMAX(mode) { return mode === 'space' ? 1e6 : 100; }
  constructor() { this.view = new View(); this.show = { p: true, P: true, cm: true, forces: true, v: false, trails: true, nums: true }; this.hidden = false; this.playing = false; this.speed = 1;
    this.graph = 'momentum'; this.axis = 'x'; this.close = false; this.sel = null; this.rev = 0; this.dirty = true;
    this.task = null; this.trusted = false;   // task mode (66-task.js): { rules, setup, base }, or null for the open bench
    this.stage = 0; this.allControls = false; this.opened = null; this.shows = null;   // staged controls (65-stage.js): 0 is the whole bench
    this.load('track', 'equal'); }
  // ---- staged controls (65-stage.js): which controls are there ----
  get staged() { return this.stage > 0 && !this.allControls; }
  has(word) { return !word || !this.staged || (Stage.FROM[word] || Stage.LAST) <= this.stage; }
  // the picture may not be zoomed or panned: the task fixes it, or there is no Fit button yet to bring it back
  get viewFixed() { return !!(this.task && this.task.rules.viewLocked) || !this.has('zoom'); }
  setStage(n) { this.stage = n; this.allControls = false; this.shows = { ...this.show }; this.opened = { setup: JSON.parse(JSON.stringify(this.setup)), graph: this.graph, axis: this.axis }; this.toStage(); }
  // (All controls, and back: the Show switches go back to what the page opened with, so nothing stays on without its button)
  setAll(on) { if (!this.stage) return; this.allControls = !!on; if (Stage.FROM.show > this.stage) this.show = { ...this.shows }; this.toStage(); this.bump(); }
  toStage() { if (!this.staged) return; if (this.graph === 'energy' && !this.has('graph.energy')) this.graph = 'momentum';
    // (the center of mass, and the total momentum drawn from it, come with the Show buttons)
    if (!this.has('show')) for (const [w, k] of [['cm', 'cm'], ['total', 'P']]) if (!(this.task && this.task.rules.shows(w))) this.show[k] = false;
    if (!this.has('zoom')) this.view.frame(this.view.home); this.bump(); }
  // Reset at a stage with no preset menu: the setup the page opened
  reopen() { const o = this.opened; if (!o || this.task) return false; this.mode = o.setup.mode; this.setup = JSON.parse(JSON.stringify(o.setup)); this.sel = null; this.playing = false; this.close = false; this.graph = o.graph; this.axis = o.axis;
    this.build(); this.scales(); this.view.frame(this.setup.view); this.toStage(); this.bump(); return true; }
  get M() { return MODES[this.mode]; }
  get oneD() { return this.M.oneD; }
  bump() { this.rev++; this.dirty = true; }

  // ---- choosing ----
  load(mode, key) { if (!MODES[mode] || (this.task && !this.trusted)) return false; this.mode = mode; this.setup = setupOf(mode, key); this.sel = null; this.playing = false; this.close = false; if (this.oneD) this.axis = 'x';
    this.build(); this.scales(); this.view.frame(this.setup.view); this.bump(); return true; }
  get preset() { return PRESET(this.mode, this.setup.preset); }
  build() { this.world = new World(this.setup); const w = this.world;
    this.before = { bodies: w.main.map((b) => ({ id: b.id, name: b.name, m: b.m, v: { ...b.v }, p: V.mul(b.v, b.m), K: 0.5 * b.m * V.dot(b.v, b.v) })), P: w.P, K: w.K, U: w.U, cmv: V.mul(w.P, 1 / w.M) }; this.bump(); }
  // arrow scales, fixed when a preset is loaded (so that editing a value changes the arrow's length, not the scale)
  // (a latched spring counts with the momenta it will give; with everything at rest and nothing to push, 1 m/s (or 1 km/s) sets the scale)
  scales() { const w = this.world, kick = w.charges.map((c) => { const p = Math.sqrt(2 * c.E * c.a.m * c.b.m / (c.a.m + c.b.m)); return { p, v: p / Math.min(c.a.m, c.b.m) }; });
    let p = Math.max(0, ...w.main.map((b) => b.m * V.len(b.v)), V.len(w.P), ...kick.map((k) => k.p)), v = Math.max(0, ...w.main.map((b) => V.len(b.v)), ...kick.map((k) => k.v));
    if (!(p > 0)) p = Math.max(...w.main.map((b) => b.m)) * this.M.L; if (!(v > 0)) v = this.M.L;
    let F = 0; const w1 = Math.PI / (2 * w.tc);
    for (let i = 0; i < w.main.length; i++) for (let j = i + 1; j < w.main.length; j++) { const a = w.main[i], b = w.main[j], mu = a.m * b.m / (a.m + b.m); if (this.mode !== 'space') F = Math.max(F, mu * w1 * V.dist(a.v, b.v)); }
    for (const c of w.charges) { const mu = c.a.m * c.b.m / (c.a.m + c.b.m), ws = Math.PI / (2 * World.TS); F = Math.max(F, Math.sqrt(2 * c.E * mu * ws * ws)); }
    for (const q of w.pairs) F = Math.max(F, V.len(q.F)); for (const b of w.main) if (b.rk) F = Math.max(F, b.rk.rate * b.rk.u);
    this.ref = { p, v, F: Math.max(F, 1e-30) }; }

  // ---- editing the setup (each change starts again from t = 0) ----
  // (in a task, a change to something the task fixes is taken back, whatever made it)
  edit(fn) { this.playing = false; const was = this.task && !this.trusted ? JSON.stringify(this.setup) : null; delete this.setup.linked; fn(this.setup);
    if (was && !this.task.rules.lawful(JSON.parse(was), this.setup)) { this.setup = JSON.parse(was); this.build(); return this.refuse(); }
    this.setup.edited = true; this.build(); return true; }
  refuse() { this.world.say(TaskRules.NO, 2); this.bump(); return false; }

  // ---- task mode: what the student may change (TaskRules); with no task everything may ----
  can(id, key) { return !this.task || this.task.rules.canEdit(id, key); }
  canMove(id) { return !this.task || this.task.rules.canMove(id); }
  canV(id) { return !this.task || this.task.rules.canV(id); }
  canRemove(id) { return !this.task || this.task.rules.canRemove(id); }
  canAdd() { return !this.task || this.task.rules.canAdd(); }
  // what a task, or the address (&show=height), asks for on top of the usual picture (axes, height)
  shown(look) { const R = this.task && this.task.rules; return R ? R.shows(look) : !!this.extra && this.extra.includes(look); }
  looks(look) { const R = this.task && this.task.rules; return !R || !R.hides(look); }
  // open set up for a task (p: TaskParams.read()); with no usable setup= the bench as it opened is the task's set-up
  startTask(p) { const s = TaskSetup.read(p.setup) || { setup: JSON.parse(JSON.stringify(this.setup)), view: null, graph: this.graph, axis: this.axis };
    this.task = { rules: new TaskRules(p, s.setup), setup: s, base: JSON.parse(JSON.stringify(s.setup)) }; const R = this.task.rules;
    for (const [w, k] of Object.entries(TaskRules.SWITCH)) { if (R.hides(w)) this.show[k] = false; else if (R.shows(w)) this.show[k] = true; }
    if (R.hides('values')) this.hidden = true; else if (R.shows('values')) this.hidden = false;
    this.resetTask(); return true; }
  // back to the task's own set-up (the menu, or the page's reset message)
  resetTask() { const t = this.task; if (!t) return false; const s = t.setup; this.mode = s.setup.mode; this.setup = JSON.parse(JSON.stringify(s.setup)); this.sel = null; this.playing = false; this.close = false;
    if (this.oneD) this.axis = 'x'; else if (s.axis) this.axis = s.axis; if (s.graph) this.graph = s.graph; if (t.rules.hides('graphs')) this.graph = 'off';
    this.build(); this.scales(); this.view.frame(this.setup.view); this.toStage(); this.bump(); return true; }
  // a set-up sent by the page (a student's saved work): it replaces the bench if the task allows it; Reset still goes back to the task's
  loadTask(code) { const t = this.task, s = TaskSetup.read(code); if (!t || !s || s.setup.mode !== t.base.mode || !t.rules.lawful(t.base, s.setup)) return false;
    this.setup = s.setup; this.sel = null; this.playing = false; this.build(); this.bump(); return true; }
  // the bench as it is now, as a setup code (the plain form)
  setupCode() { return TaskSetup.encode(TaskSetup.of(this.setup, this)); }
  body(id) { return this.setup.bodies.find((b) => b.id === id) || null; }
  select(id) { this.sel = id && this.body(id) ? id : null; this.bump(); }
  // the editable values of a body: { key, label, sym, unit, k (display units per SI), min, max }
  fields(b) { const M = this.M, L = M.L, sp = this.mode === 'space', out = [{ key: 'm', label: 'Mass', sym: 'm', unit: 'kg', k: 1, min: sp ? 1 : 0.005, max: sp ? 1e32 : 50 }];
    if (!this.oneD) out.push({ key: 'R', label: 'Radius', sym: 'R', unit: M.lu, k: L, min: sp ? 0 : 0.012, max: sp ? 2e9 : 0.2 });
    if (b && b.rocket) out.push({ key: 'fuel', label: 'Fuel', sym: 'm', sub: 'fuel', unit: 'kg', k: 1, min: 0, max: 1e7, rk: true }, { key: 'rate', label: 'Burn rate', sym: 'R', unit: 'kg/s', k: 1, min: 0.01, max: 1e5, rk: true },
      { key: 'u', label: 'Exhaust speed', sym: 'u', unit: M.vu, k: L, min: 1, max: 2e4, rk: true }, { key: 'ang', label: 'Points at', sym: 'θ', unit: '°', k: 1, min: -360, max: 360, rk: true }, { key: 'start', label: 'Fires at', sym: 't', unit: 's', k: 1, min: 0, max: 600, rk: true });
    return out; }
  setField(id, key, val) { const b = this.body(id), f = this.fields(b).find((x) => x.key === key); val = Number(val); if (!b || !f || !isFinite(val)) return false; if (!this.can(id, key)) return this.refuse(); val = Math.max(f.min, Math.min(f.max, val)) * f.k;
    return this.edit(() => { if (key === 'fuel') { const dry = b.m - b.rocket.fuel; b.rocket.fuel = val; b.m = dry + val; } else if (f.rk) b.rocket[key] = val; else b[key] = val;
      if (key === 'm' && b.rocket) b.rocket.fuel = Math.min(b.rocket.fuel, 0.95 * b.m); if (key === 'R') this.unstick(b); }); }
  // r⃗₀ and v⃗₀, one component at a time (in display units)
  setVec(id, which, c, val) { const b = this.body(id); val = Number(val); if (!b || !isFinite(val) || (this.oneD && c === 'y')) return false; const L = this.M.L; if (!this.can(id, which === 'r' ? c : 'v' + c)) return this.refuse();
    // (a position typed onto another body is set down clear of it, as a drag is: overlapping bodies would fly apart)
    const big = which === 'r' ? (this.mode === 'space' ? 1e13 : 10) : Lab.VMAX(this.mode); val = Math.max(-big, Math.min(big, val * L)) / L;   // (the share link's ranges)
    return this.edit(() => { if (which === 'r') { const d = val * L - b[c]; this.moveWith(b, c === 'x' ? { x: d, y: 0 } : { x: 0, y: d }); Lab.keepIn(this.setup, b); this.unstick(b); Lab.keepIn(this.setup, b); } else b[c === 'x' ? 'vx' : 'vy'] = val * L; }); }
  // drag a body (and anything latched to it) to p; it is set down clear of the others
  place(id, p) { const b = this.body(id); if (!b) return false; if (!this.canMove(id)) return this.refuse(); const sn = this.snap, q = { x: sn ? Math.round(p.x / sn) * sn : p.x, y: this.oneD ? 0 : sn ? Math.round(p.y / sn) * sn : p.y };
    return this.edit(() => { this.moveWith(b, V.sub(q, b)); Lab.keepIn(this.setup, b); this.unstick(b); Lab.keepIn(this.setup, b); }); }
  setV0(id, v) { const b = this.body(id); if (!b) return false; if (!this.canV(id)) return this.refuse(); const k = this.vsnap; return this.edit(() => { if (this.can(id, 'vx')) b.vx = Math.round(v.x / k) * k; if (this.can(id, 'vy')) b.vy = this.oneD ? 0 : Math.round(v.y / k) * k; }); }
  get snap() { return this.M.snap || Lab.nice(this.view.width / 300); }
  get vsnap() { return this.mode === 'space' ? Lab.nice(this.ref.v / 200) : 0.01; }
  static nice(x) { const p = Math.pow(10, Math.floor(Math.log10(x))), m = x / p; return (m < 2 ? 1 : m < 5 ? 2 : 5) * p; }
  partners(b) { return Lab.partnersIn(this.setup, b); }
  moveWith(b, d) { Lab.moveIn(this.setup, b, d); }
  unstick(b) { Lab.unstickIn(this.setup, b); }
  static partnersIn(S, b) { const ids = new Set([b.id]); let more = true; while (more) { more = false; for (const c of S.charges) if (ids.has(c.a) !== ids.has(c.b)) { ids.add(c.a); ids.add(c.b); more = true; } } return S.bodies.filter((x) => ids.has(x.id)); }
  static moveIn(S, b, d) { for (const x of Lab.partnersIn(S, b)) { x.x += d.x; x.y += d.y; } }
  // keep a body (and anything latched to it) on the track or the table: one dragged or typed past the edge stops at it
  // (out there the clock would stop at once, and the body would be out of sight)
  static keepIn(S, b) { const B = S.bounds; if (!B) return; const mine = Lab.partnersIn(S, b), gap = 0.002 * (B.x1 - B.x0); let dx = 0, dy = 0;
    const lo = (k, r) => Math.max(...mine.map((x) => B[k + '0'] + x.R + gap - x[k])), hi = (k) => Math.min(...mine.map((x) => B[k + '1'] - x.R - gap - x[k]));
    for (const k of ['x', 'y']) { if (k === 'y' && MODES[S.mode].oneD) continue; const a = lo(k), z = hi(k); const d = a > 0 ? a : z < 0 ? z : 0; if (k === 'x') dx = d; else dy = d; }
    if (dx || dy) Lab.moveIn(S, b, { x: dx, y: dy }); }
  // set every body down clear of the others (a setup from a link or a task may have them overlapping)
  static tidy(S) { for (const b of S.bodies) Lab.unstickIn(S, b); return S; }
  // push a body (and its partners) out of any other it overlaps, along the line between them
  static unstickIn(S, b) { const mine = Lab.partnersIn(S, b), oneD = MODES[S.mode].oneD, pad = 1e-3 * (S.mode === 'space' ? 1e3 : 1);
    // (two bodies latched by a spring must not overlap either: made bigger, the second is moved out along the line between them)
    for (const c of S.charges) { const x = S.bodies.find((q) => q.id === c.a), y = S.bodies.find((q) => q.id === c.b); if (!x || !y || !mine.includes(x)) continue; const d = V.dist(x, y), need = x.R + y.R + pad; if (d >= need) continue;
      const n = d > 1e-12 ? V.mul(V.sub(y, x), 1 / d) : { x: 1, y: 0 }, m = V.mul(oneD ? { x: Math.sign(n.x) || 1, y: 0 } : n, need - d); y.x += m.x; y.y += m.y; }
    for (let k = 0; k < 8; k++) { let moved = false;
      for (const o of S.bodies) { if (mine.includes(o)) continue; for (const x of mine) { const d = V.dist(x, o), need = x.R + o.R + 1e-3 * (S.mode === 'space' ? 1e3 : 1); if (d >= need) continue;
        const n = d > 1e-12 ? V.mul(V.sub(x, o), 1 / d) : { x: 1, y: 0 }; Lab.moveIn(S, b, V.mul(oneD ? { x: Math.sign(n.x) || 1, y: 0 } : n, need - d)); moved = true; } }
      if (!moved) return; } }
  setE(e) { e = Math.max(0, Math.min(1, Number(e))); if (!isFinite(e)) return false; if (!this.can(null, 'e')) return this.refuse(); return this.edit((s) => { s.e = Math.round(e * 100) / 100; }); }
  setCharge(key, val) { val = Number(val); const c = this.setup.charges[0]; if (!c || !isFinite(val)) return false; if (!this.can(null, 'spring.' + key)) return this.refuse(); return this.edit(() => { c[key] = Math.max(key === 'E' ? 0.001 : 0, Math.min(key === 'E' ? 50 : 30, val)); }); }
  add() { const S = this.setup, n = S.bodies.length; if (n >= Lab.MAX) return null; if (!this.canAdd()) { this.refuse(); return null; } const id = NAMES.find((x) => !S.bodies.some((b) => b.id === x)), i = NAMES.indexOf(id);
    let b; if (this.mode === 'space') { const big = S.bodies.reduce((a, x) => (x.m > a.m ? x : a), S.bodies[0]) || { m: 5.972e24, x: 0, y: 0, R: 6.371e6, vx: 0, vy: 0 };
      const far = Math.max(big.R * 3, ...S.bodies.map((x) => V.dist(x, big)), this.view.width * 0.15) * 1.4,   // (never 0: a lone rocket or satellite has no size)
       m = big.m * 0.004, v = Math.sqrt(GRAV * big.m / far);
      b = body(i, m, Math.max(big.R * 0.25, 0), big.x, big.y + far, big.vx - v, big.vy, { kind: 'planet' }); }
    else { const R = this.M.size; b = body(i, this.oneD ? 0.5 : 0.2, R, 0, 0, 0, 0); const ok = (x, y) => S.bodies.every((o) => V.dist({ x, y }, o) > o.R + R + 0.02);
      const spots = []; if (this.oneD) for (let x = -1.2; x <= 1.21; x += 0.1) spots.push({ x, y: 0 }); else for (let y = 0.45; y >= -0.46; y -= 0.15) for (let x = -0.9; x <= 0.91; x += 0.15) spots.push({ x, y });
      const s = spots.find((q) => ok(q.x, q.y)); if (!s) return null; b.x = Math.round(s.x * 100) / 100; b.y = Math.round(s.y * 100) / 100; }
    this.edit(() => S.bodies.push(b)); this.sel = b.id; return b.id; }
  remove(id) { const S = this.setup; if (!this.body(id) || S.bodies.length <= 1) return false; if (!this.canRemove(id)) return this.refuse(); this.sel = null; return this.edit(() => { S.bodies = S.bodies.filter((b) => b.id !== id); S.charges = S.charges.filter((c) => c.a !== id && c.b !== id); }); }

  // ---- the task's knob (08-task-knob.js): "B.m", "B.vx", "B.vy", "B.x", "B.y" of a body, or "spring.E" ----
  knob(refresh) { const at = (w) => { const [id, key] = String(w).split('.'); return { id, key, b: this.body(id) }; }, big = () => (this.mode === 'space' ? 1e13 : 10) / this.M.L;
    return { get: (w) => { const { id, key, b } = at(w), L = this.M.L; if (id === 'spring') { const c = this.setup.charges[0]; return c && this.can(null, w) ? { v: c[key], min: key === 'E' ? 0.001 : 0, max: key === 'E' ? 50 : 30, step: 0.05 } : null; }
        if (!b || !this.can(id, key)) return null; const f = this.fields(b).find((x) => x.key === key); if (f) return { v: (f.rk ? b.rocket[key] : b[key]) / f.k, min: f.min, max: f.max, step: 0.05 };
        const lim = /^v/.test(key) ? Lab.VMAX(this.mode) / L : big(); return { v: b[key] / L, min: -lim, max: lim, step: 0.05 }; },
      put: (w, n) => { const { id, key, b } = at(w); if (id === 'spring') this.setCharge(key, n); else if (b && /^v/.test(key)) this.setVec(id, 'v', key[1], n); else if (b && /^[xy]$/.test(key)) this.setVec(id, 'r', key, n); else this.setField(id, key, n); refresh(); },
      // (with no body picked, the one the task is about is picked: its boxes are what the panel shows)
      keep: (w) => { const { id, b } = at(w); if (!this.sel && b) { this.select(id); refresh(); } } }; }

  // ---- the clock ----
  get time() { return this.world.t; }
  get warp() { return this.setup.warp || 1; }
  play() { if (this.world.done) this.build(); this.playing = true; this.bump(); }
  pause() { if (!this.playing) return; this.playing = false; this.bump(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  reset() { this.playing = false; this.build(); }
  step() { this.playing = false; if (this.world.done) return; this.world.advance(this.warp * this.speed / 30); this.bump(); }
  tick(dt) { if (!this.playing) return false; this.world.advance(Math.min(dt, 0.1) * this.speed * this.warp); if (this.world.done) this.playing = false; this.dirty = true; return true; }
  get atStart() { return this.world.t === 0; }

  // ---- what is drawn ----
  hide(on) { on = !!on; if (on === this.hidden) return; this.hidden = on; this.bump(); }
  // a look the hidden values keep out of the picture (its button is then gray, not lit: lit always means shown)
  veils(k) { return this.hidden && (k === 'P' || ((k === 'p' || k === 'forces') && !this.atStart)); }
  toggleShow(k) { if (!(k in this.show)) return; this.show[k] = !this.show[k]; this.bump(); }
  setGraph(k) { if (!['momentum', 'force', 'energy', 'off'].includes(k)) return; this.graph = k; this.bump(); }

  // ---- what the page reports to whoever embeds it ----
  snapshot() { const w = this.world, r = (x) => Number(x.toPrecision(6)), vec = (v) => ({ x: r(v.x), y: r(v.y) });
    return { mode: this.mode, preset: this.setup.preset, edited: !!this.setup.edited, e: this.setup.e, t: r(w.t), status: w.note || '', hidden: this.hidden,
      bodies: w.main.map((b) => ({ name: b.name, m: r(b.m), r: vec(b.p), v: vec(b.v), p: vec(V.mul(b.v, b.m)) })), P: vec(w.P), K: r(w.K) }; }
}
