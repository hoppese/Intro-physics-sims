// =====================================================================
// Sim -- the state of the page: which activity, its settings, the clock, and
// what is drawn. Four activities:
//   match    match a graph: drive the cart so its x–t or v–t graph follows a target
//            (task 'drive'), or watch a motion and sketch its graph (task 'sketch'). The cart is steered
//            one way at a time (steer): 'x' drag it, 'v' the throttle, 'a' the pedal. Choosing a target picks
//            the steering that pairs it with a different quantity (x–t: velocity; v–t: acceleration).
//   cars     two cars on one road, each with its own x0, v0x and ax: when and where they meet
//   program  build the a–t graph piece by piece; v–t and x–t follow
//   diagram  a motion diagram and the signs of v_x and a_x (speeding up, slowing down, turning round)
//   toss     free fall beside a wall, y up from the ground: a free toss, and three games (reach the shelf,
//            meet in the air, the mystery planet's g). Each game is "predict first": the first toss (or
//            answer) for a target is the scored one; after that, practice freely or take a new target.
//   launch   projectiles in a side view, x across and y up: a free launch, and three games in the same "predict
//            first" style (off the cliff, hit the target, which lands first?)
// bodies() gives what moves, each with at(t) -> { x, v, a }. The clock runs from 0 to T and stops; a
// change of setting puts it back to zero. Loads paused.
// =====================================================================
class Sim {
  static ACTIVITIES = [['match', 'Match the graph', '≈'], ['cars', 'Two cars, one road', '⇄'], ['program', 'Program the motion', '▤'], ['diagram', 'Motion diagram', '⋯'], ['toss', 'Toss a ball (free fall)', '↥'], ['launch', 'Launch a ball (projectiles)', '⤴']];
  // a small picture for each activity in the menu (the old one-character symbols were too small to read: Seth, 2026-12-15).
  // 28 by 20, drawn in the menu's brown; the two cars keep their own red and blue.
  static ART = (() => { const c = '#8a6310', w = (b) => "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 20' fill='none' stroke='" + c + "' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>" + b + '</svg>';
    return {
      match: w("<path d='M4 2v15h21' stroke-width='1.4'/><path d='M5 15l6-8h6l7-4'/>"),
      cars: w("<path d='M2 17h24' stroke-width='1.2'/><rect x='3' y='9' width='9' height='5' rx='1.5' fill='#e2685f' stroke='none'/><rect x='16' y='9' width='9' height='5' rx='1.5' fill='#5aa8f0' stroke='none'/><circle cx='5.5' cy='15' r='1.5' fill='" + c + "' stroke='none'/><circle cx='9.5' cy='15' r='1.5' fill='" + c + "' stroke='none'/><circle cx='18.5' cy='15' r='1.5' fill='" + c + "' stroke='none'/><circle cx='22.5' cy='15' r='1.5' fill='" + c + "' stroke='none'/><path d='M4 5h6m-2-2l2 2-2 2M24 5h-6m2-2l-2 2 2 2' stroke-width='1.3'/>"),
      program: w("<path d='M4 2v15h21' stroke-width='1.4'/><path d='M5 13h6V6h7v5h6'/>"),
      diagram: w("<path d='M2 14h24' stroke-width='1.2'/><circle cx='4' cy='9' r='1.9' fill='" + c + "' stroke='none'/><circle cx='8.5' cy='9' r='1.9' fill='" + c + "' stroke='none'/><circle cx='15' cy='9' r='1.9' fill='" + c + "' stroke='none'/><circle cx='24' cy='9' r='1.9' fill='" + c + "' stroke='none'/>"),
      toss: w("<path d='M3 18h22' stroke-width='1.2'/><circle cx='10' cy='14' r='2.6' fill='" + c + "' stroke='none'/><path d='M10 9V2m-2.5 2.5L10 2l2.5 2.5'/><path d='M19 3v8m-2.5-2.5L19 11l2.5-2.5' stroke-width='1.3' stroke-dasharray='2 2'/>"),
      launch: w("<path d='M2 18h24' stroke-width='1.2'/><path d='M3 17C8 2 17 2 23 14' stroke-dasharray='2.4 2.4' stroke-width='1.4'/><circle cx='23.5' cy='14.5' r='2.6' fill='" + c + "' stroke='none'/>") }; })();
  static art(key, wpx) { const a = Sim.ART[key]; return a ? 'flex:none;width:' + wpx + 'px;height:' + Math.round(wpx * 20 / 28) + 'px;background:url("data:image/svg+xml,' + encodeURIComponent(a) + '") center/contain no-repeat;' : 'display:none;'; }
  static SPEEDS = [0.25, 0.5, 1];
  static COL = { A: '#e2685f', B: '#5aa8f0', one: '#9fe6b8', target: '#f0c860', sketch: '#c9a3ff', ball: '#f2a65a' };
  static GAMES = [['free', 'Free toss'], ['shelf', 'Reach the shelf'], ['meet', 'Meet in the air'], ['planet', 'Mystery planet']];
  static LGAMES = [['free', 'Free launch'], ['cliff', 'Off the cliff'], ['target', 'Hit the target'], ['race', 'Which lands first?']];
  static CARS = [
    { key: 'chase', who: ['Police car', 'Speeder'], name: 'Police chase', note: 'A police car (A) starts from rest just as a speeder (B) passes 30 m ahead of it.', A: { x0: 0, v0: 0, a: 2.5 }, B: { x0: 30, v0: 20, a: 0 }, time: 20 },
    { key: 'toward', name: 'Toward each other', note: 'Two cars 300 m apart drive toward each other at steady speeds. B’s velocity is negative: it moves toward −x.', A: { x0: 0, v0: 15, a: 0 }, B: { x0: 300, v0: -10, a: 0 }, time: 16 },
    { key: 'bus', who: ['Runner', 'Bus'], name: 'Catch the bus (twice)', note: 'A runner (A) at 6 m/s is 20 m behind a bus (B) that pulls away from rest. The runner passes the bus, then the bus passes the runner.', A: { x0: 0, v0: 6, a: 0 }, B: { x0: 20, v0: 0, a: 0.5 }, time: 25 },
    { key: 'miss', who: ['Runner', 'Bus'], name: 'Just miss the bus', note: 'Slower runner, quicker bus: the runner closes the gap for a while, but never reaches the bus.', A: { x0: 0, v0: 5, a: 0 }, B: { x0: 20, v0: 0, a: 1 }, time: 15 },
  ];
  static CASES = [
    { key: 'steady', name: 'Steady', x0: 1, v0: 1.6, a: 0 },
    { key: 'up-right', name: 'Speeding up toward +x', x0: 0.5, v0: 0.4, a: 0.9 },
    { key: 'down-right', name: 'Slowing down toward +x', x0: 0.5, v0: 3.6, a: -0.7 },
    { key: 'up-left', name: 'Speeding up toward −x', x0: 13, v0: -0.4, a: -0.9 },
    { key: 'down-left', name: 'Slowing down toward −x', x0: 12, v0: -3.6, a: 0.7 },
    { key: 'turn', name: 'Turning around', x0: 1, v0: 3.2, a: -1.6 },
  ];
  static PROGRAM = [{ a: 2, d: 4 }, { a: 0, d: 5 }, { a: -2.5, d: 3.2 }];
  static VPROGRAM = [{ v: 3, d: 4 }, { v: 0, d: 2.5 }, { v: -1.5, d: 4 }];      // built from velocity pieces instead
  static MAXPIECES = 6;
  static N = 201;             // samples across a sketch
  // the settings each activity shows, as { key, label, tex, unit, min, max, step }
  static SPECS = {
    car: [{ key: 'x0', label: 'Start', tex: 'x_0', unit: 'm', min: -100, max: 400, step: 1 }, { key: 'v0', label: 'Velocity', tex: 'v_{0x}', unit: 'm/s', min: -40, max: 40, step: 0.5 }, { key: 'a', label: 'Acceleration', tex: 'a_x', unit: 'm/s²', min: -5, max: 5, step: 0.1 }],
    time: { key: 'time', label: 'Time shown', tex: 't_{\\text{end}}', unit: 's', min: 5, max: 60, step: 1 },
    prog: [{ key: 'x0', label: 'Start', tex: 'x_0', unit: 'm', min: -50, max: 50, step: 1 }, { key: 'v0', label: 'Velocity', tex: 'v_{0x}', unit: 'm/s', min: -20, max: 20, step: 0.5 }],
    piece: [{ key: 'a', label: 'Acceleration', tex: 'a_x', unit: 'm/s²', min: -5, max: 5, step: 0.1 }, { key: 'd', label: 'Lasting', tex: '\\Delta t', unit: 's', min: 0.5, max: 20, step: 0.1 }],
    vpiece: [{ key: 'v', label: 'Velocity', tex: 'v_x', unit: 'm/s', min: -20, max: 20, step: 0.5 }, { key: 'd', label: 'Lasting', tex: '\\Delta t', unit: 's', min: 0.5, max: 20, step: 0.1 }],
    diag: [{ key: 'x0', label: 'Start', tex: 'x_0', unit: 'm', min: -20, max: 20, step: 0.5 }, { key: 'v0', label: 'Velocity', tex: 'v_{0x}', unit: 'm/s', min: -10, max: 10, step: 0.1 }, { key: 'a', label: 'Acceleration', tex: 'a_x', unit: 'm/s²', min: -5, max: 5, step: 0.1 }],
    toss: [{ key: 'y0', label: 'Launch height', tex: 'y_0', unit: 'm', min: 0, max: 50, step: 0.1 }, { key: 'v0', label: 'Launch velocity', tex: 'v_{0y}', unit: 'm/s', min: -30, max: 30, step: 0.1 }],
    launch: [{ key: 'H', label: 'Launch height', tex: 'y_0', unit: 'm', min: 0, max: 50, step: 0.1 }, { key: 'speed', label: 'Speed', tex: 'v_0', unit: 'm/s', min: 0, max: 40, step: 0.1 },
      { key: 'angle', label: 'Angle', tex: '\\theta', unit: '°', min: -90, max: 90, step: 1 }, { key: 'vx', label: 'Across', tex: 'v_{0x}', unit: 'm/s', min: 0, max: 40, step: 0.1 }, { key: 'vy', label: 'Up', tex: 'v_{0y}', unit: 'm/s', min: -40, max: 40, step: 0.1 }],
    g: { min: 0.5, max: 30 },
  };

  static STEERS = [['x', 'Position (drag)'], ['v', 'Velocity'], ['a', 'Acceleration']];
  // the steering a target is matched with by default: a different quantity from the graph's (Seth, 2026-12-20)
  static steerFor(T) { return T && T.kind === 'v' ? 'a' : 'v'; }
  static steerKey(k) { k = String(k == null ? '' : k).toLowerCase(); return { x: 'x', position: 'x', drag: 'x', v: 'v', velocity: 'v', throttle: 'v', a: 'a', acceleration: 'a', pedal: 'a' }[k] || null; }
  // the throttle and the pedal are one lever centered on zero: 'spring' goes back to zero when let go, 'stay' stays where it is put
  static LEVERS = [['spring', 'Springs back'], ['stay', 'Stays']];
  static leverKey(k) { k = String(k == null ? '' : k).toLowerCase(); return { spring: 'spring', springs: 'spring', stay: 'stay', stays: 'stay' }[k] || null; }
  constructor() { this.lever = 'spring'; this.holdOn = false; this.stage = 0; this.allControls = false; this.opened = null; this.mode = 'match'; this.task = 'drive'; this.targetKey = TARGETS[0].key; this.steer = Sim.steerFor(TARGETS[0]); this.sketchOf = 'v'; this.carsKey = 'chase'; this.caseKey = 'turn';
    this.cars = null; this.useCars(Sim.CARS[0]); this.prog = { build: 'a', x0: 0, v0: 0, pieces: Sim.PROGRAM.map((p, i) => ({ id: i + 1, ...p })), vpieces: Sim.VPROGRAM.map((p, i) => ({ id: i + 1, ...p })) }; this.diag = null; this.useCase(Sim.CASES.find((c) => c.key === 'turn'));
    this.toss = { game: 'free', g: 9.8, y0: 1.5, v0: 8.4, seed: 1 + Math.floor(Math.random() * 999999), tgt: null, guess: '', launch: null, scored: null, last: null, msg: '', tally: { n: 0, hits: 0 } };
    this.launch = { game: 'free', g: 9.8, H: 0, speed: 14, angle: 55, entry: 'polar', graphs: 'v', seed: 1 + Math.floor(Math.random() * 999999), tgt: null, want: null, kind: 'ground', guess: '', pick: null, launch: null, scored: null, last: null, msg: '', tally: { n: 0, hits: 0 } }; this.lnSync('polar');
    // (show.meet is off only in a bench task that hides the meetings: the status line then does not give them away)
    this.playing = false; this.speed = 1; this.show = { hints: false, dots: false, arrows: true, nums: true, meet: true }; this.driver = new Driver(1); this.driver.mode = this.steer; this.rev = 0; this.dirty = true; this.reset(); }
  bump() { this.rev++; this.dirty = true; }
  // what the panel shows depends on: when it changes, the panel is drawn again (the clock's numbers ten times a second,
  // and the moment a run stops, which is rarely on a tenth: without it the end's read-outs stayed a moment behind)
  get shownStamp() { return this.rev + '|' + Math.floor(this.t * 10) + '|' + (this.playing ? 1 : 0) + '|' + (this.result ? this.result.pct : '') + '|' + (this.driving ? Math.round(this.driver.cmd * 100) + ',' + this.driver.pedal + ',' + this.steer + ',' + (this.liveScore ? this.liveScore.pct : '') + ',' + this.lever + (this.holdOn ? 1 : 0) + (this.driver.pushing ? 1 : 0) + (this.driver.back ? 1 : 0) : ''); }
  static fix(spec, v) { if (v === '' || v == null) return null; v = Number(v); if (!isFinite(v)) return null; return Math.round(clamp(v, spec.min, spec.max) * 1e6) / 1e6 || 0; }

  // ---- staged controls (67-stage.js): which controls are there ----
  get staged() { return this.stage > 0 && !this.allControls; }
  has(word) { return !word || !this.staged || (Stage.FROM[word] || Stage.LAST) <= this.stage; }
  setStage(n) { this.stage = n; this.allControls = false; this.opened = { mode: this.mode, steer: this.steer, target: this.targetKey, nums: this.show.nums, tg: this.toss.g, lg: this.launch.g }; this.putAway(); this.bump(); }
  setAll(on) { if (!this.stage) return; this.allControls = !!on; if (!on) this.goBack(); this.putAway(); this.bump(); }
  // the switches a stage has no button for, as they stand when the bench opens
  putAway() { if (!this.staged) return; if (!this.has('slow')) this.speed = 1; if (this.has('looks')) return; const s = this.show, R = this.rules; if (!R || !R.shows('hints')) s.hints = false;
    if (!R || !(R.shows('dots') || R.hides('dots'))) s.dots = this.mode === 'diagram' || this.mode === 'launch'; if (!R || !R.hides('arrows')) s.arrows = true; s.nums = this.opened.nums; }
  // back from All controls: an activity, a steering, a target or a planet the stage has no button for goes back to the one the page opened
  goBack() { const o = this.opened, L = this.launch, T = this.toss; if (this.mode !== o.mode && !this.has('activities')) this.choose(o.mode);
    if (this.mode === 'match' && !this.has('steer')) { if (this.target.kind === 'v' && this.targetKey !== o.target && this.driving) this.setTarget(o.target); if (this.driving && this.steer !== o.steer && this.steer !== 'v') this.setSteer(o.steer); }
    if (!this.has('planets')) { if (T.g !== o.tg) { if (this.mode === 'toss' && T.game !== 'planet') this.setG(o.tg); else T.g = o.tg; } if (this.mode === 'launch' && L.g !== o.lg) this.lnG(o.lg); } }

  // ---- what is chosen ----
  get target() { return this.targetKey === 'custom' ? this.custom : target(this.targetKey); }
  choose(k) { if (!Sim.ACTIVITIES.some((a) => a[0] === k)) return false; this.mode = k; this.show.dots = k === 'diagram' || k === 'launch'; if (k === 'toss' && this.toss.game !== 'free' && !this.toss.tgt) this.newTarget(true);
    if (k === 'launch') { this.show.hints = false; if (this.launch.game !== 'free' && !this.launch.tgt) this.lnNew(true); } this.reset(); return true; }
  setTask(k) { if (k !== 'drive' && k !== 'sketch') return false; this.task = k; this.reset(); return true; }
  // k: a target's key, or a set-up's own target (an object: see customTarget)
  setTarget(k) { const C = k && typeof k === 'object' ? customTarget(k) : null; if (C) this.custom = C; else if (!target(k)) return false; this.targetKey = C ? 'custom' : k; if (this.task === 'drive') this.sketchOf = this.target.kind === 'x' ? 'v' : 'x';
    this.useSteer(Sim.steerFor(this.target)); this.reset(); return true; }
  // how the cart is steered: 'x' (drag it), 'v' (the throttle) or 'a' (the pedal); also the words position, velocity, acceleration
  setSteer(k) { k = Sim.steerKey(k); if (!k) return false; this.useSteer(k); this.reset(); return true; }
  useSteer(k) { this.steer = k; this.driver.mode = k; this.driver.keys = 0; this.driver.pushing = false; }
  setSketchOf(k) { if (k !== 'x' && k !== 'v') return false; this.sketchOf = k; this.reset(); return true; }
  useCars(P) { this.carsKey = P.key || null; this.cars = { A: { ...P.A }, B: { ...P.B }, time: P.time }; }
  setCars(k) { const P = Sim.CARS.find((c) => c.key === k); if (!P) return false; this.useCars(P); this.reset(); return true; }
  setCar(which, key, v) { const s = Sim.SPECS.car.find((q) => q.key === key), c = this.cars[which]; if (!s || !c) return false; v = Sim.fix(s, v); if (v == null) return false; c[key] = v; this.carsKey = null; this.reset(); return true; }
  setTime(v) { v = Sim.fix(Sim.SPECS.time, v); if (v == null) return false; this.cars.time = v; this.reset(); return true; }
  setProg(key, v) { const s = Sim.SPECS.prog.find((q) => q.key === key); if (!s) return false; v = Sim.fix(s, v); if (v == null) return false; this.prog[key] = v; this.reset(); return true; }
  // a program is built from acceleration pieces (aₓ for Δt) or velocity pieces (vₓ for Δt); each kind keeps its own list
  get byVel() { return this.prog.build === 'v'; }
  get pieces() { return this.byVel ? this.prog.vpieces : this.prog.pieces; }
  get pieceSpecs() { return this.byVel ? Sim.SPECS.vpiece : Sim.SPECS.piece; }
  setBuild(k) { if (k !== 'a' && k !== 'v') return false; this.prog.build = k; this.reset(); return true; }
  setPiece(i, key, v) { const s = this.pieceSpecs.find((q) => q.key === key), p = this.pieces[i]; if (!s || !p) return false; v = Sim.fix(s, v); if (v == null) return false; p[key] = v; this.reset(); return true; }
  // (each piece keeps an id, 1, 2, 3 …, that a removal does not renumber: a bench task names pieces by it)
  addPiece() { if (this.pieces.length >= Sim.MAXPIECES) return false; const id = this.pieces.reduce((m, p) => Math.max(m, p.id || 0), 0) + 1; this.pieces.push(this.byVel ? { id, v: 0, d: 2 } : { id, a: 0, d: 2 }); this.reset(); return true; }
  removePiece(i) { if (this.pieces.length <= 1 || !this.pieces[i]) return false; this.pieces.splice(i, 1); this.reset(); return true; }
  useCase(C) { this.caseKey = C.key || null; this.diag = { x0: C.x0, v0: C.v0, a: C.a }; }
  setCase(k) { const C = Sim.CASES.find((c) => c.key === k); if (!C) return false; this.useCase(C); this.reset(); return true; }
  setDiag(key, v) { const s = Sim.SPECS.diag.find((q) => q.key === key); if (!s) return false; v = Sim.fix(s, v); if (v == null) return false; this.diag[key] = v; this.caseKey = null; this.reset(); return true; }

  // ---- what moves ----
  get driving() { return this.mode === 'match' && this.task === 'drive'; }
  // the cart can be dragged only when steering by position (in the weekly sprint too: it never steers by position)
  get canDrag() { return this.driving && this.steer === 'x'; }
  get sketching() { return this.mode === 'match' && this.task === 'sketch'; }
  get T() { return this.mode === 'match' ? this.target.T : this.mode === 'cars' ? this.cars.time : this.mode === 'program' ? this.motion().T : this.mode === 'toss' ? this.tossRun().T : this.mode === 'launch' ? this.lnRun().T : 5; }
  // one Motion per body (not for a driven cart, which has no formula)
  motion(which) { if (this.mode === 'toss') { const B = this.tossRun().bodies; return (B.find((b) => b.key === which) || B[B.length - 1]).motion; }
    if (this.mode === 'cars') return Car.motion(this.cars[which || 'A'], this.cars.time);
    if (this.mode === 'program') return this.byVel ? new Motion(this.prog.x0, this.prog.vpieces[0].v, this.prog.vpieces.map((p) => ({ a: 0, d: p.d, v: p.v }))) : new Motion(this.prog.x0, this.prog.v0, this.prog.pieces);
    if (this.mode === 'diagram') return new Motion(this.diag.x0, this.diag.v0, [{ a: this.diag.a, d: 5 }]);
    return this.target.motion; }
  bodies() { const C = Sim.COL;
    if (this.mode === 'toss') return this.tossRun().bodies;
    if (this.mode === 'launch') return this.lnRun().bodies;
    if (this.mode === 'cars') return ['A', 'B'].map((k) => { const m = this.motion(k); return { key: k, name: k, col: C[k], at: (t) => m.at(t), motion: m }; });
    if (this.driving) return [{ key: 'cart', name: 'cart', col: C.one, at: (t) => this.recAt(t) }];
    const m = this.motion(); return [{ key: this.mode === 'match' ? 'cart' : 'car', name: '', col: C.one, at: (t) => m.at(t), motion: m }]; }

  // ---- the clock ----
  reset() { this.playing = false; this.t = 0; this.reached = 0; this.rec = []; this.result = null; this.sketch = new Float64Array(Sim.N).fill(NaN); this.checked = false; this.ghost = null; this.lastPen = null;
    // (steering by the pedal, the cart is already rolling at the target's first velocity: a pedal cannot jump to it)
    if (this.driving) { const q = this.target.motion.at(0); this.driver.place(q.x, this.steer === 'a' ? q.v : 0); this.driver.set = false; } this.bump(); }
  play() { const d0 = this.driver, own = this.driving && this.springy && this.steer === 'v' && d0.set;      // (own: the throttle was moved while the clock stood still)
    // (a throttle set after a run has ended is for the next run: the restart keeps it)
    if (this.t >= this.T - 1e-9) { if (this.driving) { const v = own ? d0.cmd : 0; this.reset(); if (v) this.throttle(v); } else this.t = 0; }
    // (driving on from a moment scrubbed back to: the rest of that run is dropped, and the cart carries on from there)
    if (this.driving && this.rec.length && this.t < this.recEnd - 1e-9) { const s = this.recAt(this.t), d = this.driver; this.rec = this.rec.filter((r) => r.t <= this.t + 1e-9); d.x = s.x; d.v = s.v; d.a = s.a; if (!own) d.cmd = this.springy ? this.snapLever(s.v) : s.v; d.back = null; d.drag = null; this.result = null; }
    this.playing = true; this.bump(); }
  pause() { if (!this.playing) return; this.playing = false; this.bump(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  step() { this.playing = false; if (this.driving) { this.advanceDrive(1 / 30); } else { this.t = Math.min(this.T, this.t + 1 / 30); this.reached = Math.max(this.reached, this.t); } this.tossSee(); this.bump(); }
  tick(dt) { if (!this.playing) return false; dt = Math.min(dt, 0.1) * this.speed;
    if (this.driving) this.advanceDrive(dt); else { this.t = Math.min(this.T, this.t + dt); this.reached = Math.max(this.reached, this.t); this.tossSee(); }
    if (this.t >= this.T - 1e-9) { this.t = this.T; this.playing = false; this.finish(); }
    this.dirty = true; return true; }
  advanceDrive(dt) { const n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n, d = this.driver;
    if (!this.rec.length) this.rec.push({ t: 0, x: d.x, v: d.v, a: d.a });
    for (let i = 0; i < n && this.t < this.T - 1e-9; i++) { d.step(h); this.t = Math.min(this.T, this.t + h); if (this.t - this.rec[this.rec.length - 1].t >= 1 / 60 - 1e-9 || this.t >= this.T - 1e-9) this.rec.push({ t: this.t, x: d.x, v: d.v, a: d.a }); }
    this.reached = this.t; if (this.t >= this.T - 1e-9) this.finish(); }
  finish() { if (this.driving && !this.result) this.result = this.driveScore();
    // (the run is over: a held throttle goes back to zero, so the next run does not start with the last piece's velocity)
    if (this.driving) { const d = this.driver; if (this.springy && this.steer === 'v' && !d.pushing) { d.cmd = 0; d.back = null; } d.set = false; } }
  get recEnd() { return this.rec.length ? this.rec[this.rec.length - 1].t : 0; }
  // the driven cart at time t: from the recording (or where it stands, before a run)
  recAt(t) { const R = this.rec, d = this.driver; if (!R.length) return { x: d.x, v: d.v, a: d.a }; if (t >= R[R.length - 1].t) { const r = R[R.length - 1]; return { x: r.x, v: r.v, a: r.a }; }
    let lo = 0, hi = R.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R[m].t <= t) lo = m; else hi = m; } const a = R[lo], b = R[hi], k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
    return { x: a.x + (b.x - a.x) * k, v: a.v + (b.v - a.v) * k, a: a.a + (b.a - a.a) * k }; }
  // move the clock to t (dragging along the graphs): anywhere already played
  seek(t) { this.playing = false; this.driver.set = false; this.t = clamp(t, 0, this.driving ? this.recEnd : this.T); this.reached = Math.max(this.reached, this.t); this.tossSee(); this.bump(); }
  get canSeek() { return this.driving ? this.rec.length > 1 && !this.playing : true; }

  // ---- the driven cart ----
  driveScore() { const k = this.target.kind; return score(this.rec.map((r) => ({ t: r.t, val: r[k] })), this.target, k, this.steer === 'a'); }
  get liveScore() { return this.rec.length > 10 ? this.driveScore() : null; }
  // (while the clock runs, the next step takes up the new velocity, so that the a–t graph shows the change)
  throttle(v) { if (!this.driving) return; const d = this.driver; d.drag = null; d.back = null; d.set = true; d.cmd = clamp(Number(v) || 0, -Driver.VMAX, Driver.VMAX); if (!this.playing) d.v = d.cmd; this.bump(); }
  stopCart() { if (!this.driving) return; if (this.steer === 'a') { this.setPedal(0); return; } this.driver.cmd = 0; this.driver.keys = 0; this.driver.back = null; this.driver.set = true; this.bump(); }

  // ---- the lever: the throttle (vₓ) or the pedal (aₓ), centered on zero. Push it and let go: it springs back to zero.
  // Held instead: a click on its scale, Shift (or the Hold button) as it is let go, or the arrow keys, which step a held
  // value. With lever 'stay' nothing springs back. (No forward or reverse gear: turning around goes through zero.) ----
  get springy() { return this.lever === 'spring'; }
  get hasLever() { return this.driving && this.steer !== 'x'; }
  get leverSpec() { return this.steer === 'a' ? { max: Driver.AMAX, step: Driver.ASTEP, val: this.driver.pedal } : { max: Driver.VMAX, step: Driver.VSTEP, val: this.driver.cmd }; }
  // held: away from zero, though nobody is pushing it and it is not on its way back
  get held() { const d = this.driver; return this.hasLever && this.springy && !d.pushing && !d.back && this.leverSpec.val !== 0; }
  setLever(k) { k = Sim.leverKey(k); if (!k) return false; this.lever = k; this.driver.keys = 0; this.driver.back = null; if (k === 'stay') this.holdOn = false; this.bump(); return true; }
  // on its 0.05 steps, within its range (an exact zero, never −0; halfway goes outward, the same on both sides)
  snapLever(v) { const L = this.leverSpec, n = Math.round(1 / L.step); v = Number(v); return isFinite(v) ? Math.sign(v) * Math.round(clamp(Math.abs(v), 0, L.max) * n) / n || 0 : 0; }
  leverSet(v) { v = this.snapLever(v); if (this.steer === 'a') this.setPedal(v); else this.throttle(v); }
  leverPush(v) { if (!this.hasLever) return false; this.driver.pushing = true; this.leverSet(v); return true; }
  leverLetGo(hold) { const d = this.driver; if (!d.pushing) return false; d.pushing = false; if (this.springy && !hold) this.leverBack(); this.bump(); return true; }
  leverHold(v) { if (!this.hasLever) return false; this.driver.pushing = false; this.leverSet(v); return true; }
  leverNudge(n) { const L = this.leverSpec; return this.leverHold((this.driver.back ? 0 : L.val) + n * L.step); }
  // (asked for zero, by ■ Stop, ↓, 0 or a click on it: at once, as ■ Stop always did; only a lever let go swings back)
  leverZero() { if (!this.hasLever) return false; this.driver.pushing = false; this.stopCart(); return true; }
  leverBack() { const d = this.driver; if (this.steer === 'a') { this.setPedal(0); return; } d.set = true; d.keys = 0;
    if (!this.playing) { d.cmd = 0; d.back = null; } else if (!d.back && d.cmd !== 0) d.back = { v: d.cmd, t: 0 }; this.bump(); }
  // the Hold button: on, the lever stays where it is next let go; off, a held value is let go too
  toggleHold() { if (this.holdOn || this.held) { this.holdOn = false; if (this.held) this.leverZero(); } else this.holdOn = true; this.bump(); }
  // the pedal: aₓ on its 0.05 m/s² steps (−1 to +1); n steps up or down; Release sets it to zero
  setPedal(a) { if (!this.driving || this.steer !== 'a') return false; const d = this.driver; d.pedal = Driver.pedalOf(a); if (!this.playing && !this.rec.length) d.a = d.pedal; this.bump(); return true; }
  pedalStep(n) { return this.setPedal(this.driver.pedal + n * Driver.ASTEP); }
  releasePedal() { return this.setPedal(0); }
  // a drag before the run sets where the cart starts; during the run it is the motion (steering by position only)
  dragTo(x) { if (!this.canDrag) return; const d = this.driver; if (!this.playing) { if (this.rec.length) return; d.place(x); this.bump(); return; } d.drag = x; }
  release() { const d = this.driver; if (d.drag == null) return; d.drag = null; d.cmd = 0; d.v = 0; }

  // ---- the sketch: a value at each of N moments across the run, drawn with the pointer ----
  sketchIndex(t) { return Math.round(clamp(t / this.T, 0, 1) * (Sim.N - 1)); }
  pen(t, val, down) { if (!this.sketching || this.checked) return; const i = this.sketchIndex(t), last = down ? null : this.lastPen;
    if (last) { const [i0, v0] = last, n = Math.abs(i - i0); for (let k = 0; k <= n; k++) { const j = i0 + Math.sign(i - i0) * k; this.sketch[j] = n ? v0 + (val - v0) * k / n : val; } } else this.sketch[i] = val;
    this.lastPen = [i, val]; this.dirty = true; }
  penUp() { this.lastPen = null; }
  clearSketch() { this.sketch.fill(NaN); this.checked = false; this.ghost = null; this.result = null; this.bump(); }
  get sketchSamples() { const out = []; for (let i = 0; i < Sim.N; i++) if (isFinite(this.sketch[i])) out.push({ t: i / (Sim.N - 1) * this.T, val: this.sketch[i] }); return out; }
  get sketchCoverage() { let n = 0; for (const v of this.sketch) if (isFinite(v)) n++; return n / Sim.N; }
  check() { if (!this.sketching) return false; if (this.sketchCoverage < 0.8) { this.result = { short: true }; this.bump(); return false; }
    this.checked = true; this.result = score(this.sketchSamples, this.target, this.sketchOf); this.t = this.T; this.reached = this.T; this.playing = false; this.bump(); return true; }
  // the ghost: once a sketch is checked (its score already recorded), a pale cart moves as the sketch says. x–t: the sketch's
  // x itself; v–t: its vₓ added up (trapezoids) from where the real cart starts. Where nothing was drawn the ghost stands
  // still: an x–t sketch keeps its last drawn x (before the first drawn point, that first x); a v–t sketch counts vₓ = 0.
  // Only the picture uses it: the score, the summary and a bench task's checks never see it.
  ghostPath() { const N = Sim.N, S = this.sketch, X = new Float64Array(N), dt = this.T / (N - 1);
    if (this.sketchOf === 'x') { let last = NaN; for (const v of S) if (isFinite(v)) { last = v; break; } for (let i = 0; i < N; i++) { if (isFinite(S[i])) last = S[i]; X[i] = last; } }
    else { X[0] = this.target.motion.at(0).x; for (let i = 1; i < N; i++) X[i] = X[i - 1] + (isFinite(S[i - 1]) && isFinite(S[i]) ? (S[i - 1] + S[i]) / 2 * dt : 0); }
    return X; }
  // where the ghost is at time t (null: no ghost)
  ghostAt(t) { if (!this.sketching || !this.checked) return null; const X = this.ghost || (this.ghost = this.ghostPath()), f = clamp(t / this.T, 0, 1) * (Sim.N - 1), i = Math.min(Sim.N - 2, Math.floor(f)), k = f - i;
    return X[i] + (X[i + 1] - X[i]) * k; }

  // ---- two cars ----
  get meeting() { return this.mode === 'cars' ? meet(this.cars.A, this.cars.B, this.cars.time) : null; }
  // a moment where the velocity is zero but the acceleration is not (inside the run)
  get turn() { if (this.mode === 'cars' || this.mode === 'launch' || this.driving) return null; const m = this.motion(); for (const k of m.knots) { if (Math.abs(k.a) < 1e-9) continue; const s = -k.v / k.a; if (s > 1e-6 && s < k.d - 1e-6) { const t = k.t + s; if (t < this.T) return { t, x: m.at(t).x, a: k.a }; } } return null; }

  // ---- what is drawn ----
  toggleShow(k) { if (!(k in this.show)) return; this.show[k] = !this.show[k]; this.bump(); }
  // graphs whose curves are hidden: while sketching, every real curve until the sketch is checked
  get veiled() { return this.sketching && !this.checked; }

  snapshot() { const r = (x) => Math.round(x * 1000) / 1000, B = this.bodies();
    // (launch: what the student is given, never the answer; positions and velocities only once something has been launched)
    if (this.mode === 'launch') { const L = this.launch, sc = L.scored && L.scored.seen ? L.scored : null;
      return { activity: 'launch', game: L.game, t: r(this.t), g: L.g, target: L.tgt ? { ...L.tgt } : null,
        bodies: this.waiting ? [] : B.map((b) => { const s = b.at(this.t); return { name: b.key, x: r(s.x), y: r(s.y), vx: r(s.vx), vy: r(s.vy) }; }), score: sc ? sc.pct : null, hit: sc ? sc.hit : null }; }
    if (this.mode === 'toss') { const T = this.toss, sc = T.scored && T.scored.seen ? T.scored : null;
      return { activity: 'toss', game: T.game, t: r(this.t), g: this.hideA ? null : this.tossG, target: T.tgt && T.game !== 'planet' ? { ...T.tgt } : null,
        bodies: B.map((b) => { const s = b.at(this.t), o = { name: b.key, y: r(s.x), vy: r(s.v) }; if (!this.hideA) o.ay = r(s.a); return o; }), score: sc ? sc.pct : null, hit: sc ? sc.hit : null }; }
    return { activity: this.mode, task: this.mode === 'match' ? this.task : '', target: this.mode === 'match' ? this.targetKey : '', drive: this.driving ? this.steer : '', t: r(this.t),
      bodies: this.veiled ? [] : B.map((b) => { const s = b.at(this.t); return { name: b.key, x: r(s.x), vx: r(s.v), ax: r(s.a) }; }), score: this.result && isFinite(this.result.pct) ? this.result.pct : null }; }

  // ---- toss a ball: free fall beside a wall ----
  get tossG() { const T = this.toss; return T.game === 'planet' && T.tgt ? T.tgt.g : T.g; }
  // waiting for the first toss of a shelf or meet target (the ball sits in the hand; nothing to graph yet)
  get waiting() { return (this.mode === 'toss' && (this.toss.game === 'shelf' || this.toss.game === 'meet') && !this.toss.launch) || (this.mode === 'launch' && this.launch.game !== 'free' && !this.launch.launch); }
  // the mystery planet's a–t graph (and every other a_y) stays hidden until the student has answered
  get hideA() { return this.mode === 'toss' && this.toss.game === 'planet' && !this.toss.scored; }
  setGame(k, want) { if (!Sim.GAMES.some((x) => x[0] === k)) return false; this.toss.game = k; this.newTarget(true, want); return true; }
  setG(v) { v = Number(v); const L = Sim.SPECS.g; if (!isFinite(v) || v < L.min || v > L.max) return false; const T = this.toss; T.g = Math.round(v * 1e6) / 1e6;
    if (T.game === 'shelf' || T.game === 'meet') { T.launch = null; T.scored = null; T.last = null; T.msg = ''; }      // (a new g is a new problem, with the same target)
    this.reset(); return true; }
  setFree(key, v) { const s = Sim.SPECS.toss.find((q) => q.key === key); if (!s) return false; v = Sim.fix(s, v); if (v == null) return false; this.toss[key] = v; this.reset(); return true; }
  setGuess(text) { this.toss.guess = String(text == null ? '' : text); this.toss.msg = ''; this.dirty = true; }
  // a new target: random from the seed (the next seed, unless `keep`), or as `want` sets it; the scored try starts again
  newTarget(keep, want) { const T = this.toss; if (!keep) T.seed = (T.seed + 1) % 2147483647;
    T.tgt = T.game === 'free' ? null : Toss.target(T.game, T.seed, T.g, want) || Toss.target(T.game, T.seed, T.g);
    T.guess = ''; T.scored = null; T.last = null; T.msg = ''; T.launch = T.game === 'planet' ? { v0: T.tgt.v0 } : null; this.reset(); return true; }
  // what moves: { T, bodies }. Free: from y0 until it lands. Shelf: from the hand, caught back there. Meet: A dropped from the
  // roof, B tossed from the ground, until A lands (B, if it lands first, then lies still). Planet: from the hand until it lands.
  tossRun() { if (this._run && this._runRev === this.rev) return this._run; const T = this.toss, g = this.tossG, C = Sim.COL, H0 = Toss.HAND;
    const ball = (key, name, col, y0, v0, pieces) => { const m = new Motion(y0, v0, pieces); return { key, name, col, motion: m, at: (t) => m.at(t), y0, v0 }; };
    let out;
    if (T.game === 'free') { const tl = Toss.down(T.y0, T.v0, g, 0);
      out = tl > 1e-6 ? { T: tl, bodies: [ball('ball', '', C.ball, T.y0, T.v0, [{ a: -g, d: tl }])] } : { T: 1, still: true, bodies: [ball('ball', '', C.ball, T.y0, 0, [{ a: 0, d: 1 }])] }; }
    else if (T.game === 'shelf') { const v = T.launch ? T.launch.v0 : 0, tc = 2 * v / g;
      out = v > 0 ? { T: tc, bodies: [ball('ball', '', C.ball, H0, v, [{ a: -g, d: tc }])] } : { T: 3, bodies: [ball('ball', '', C.ball, H0, 0, [{ a: 0, d: 3 }])] }; }
    else if (T.game === 'meet') { const H = T.tgt.H, tA = Toss.dropT(H, g), v = T.launch ? T.launch.v0 : 0;
      if (!(v > 0)) out = { T: 3, bodies: [ball('A', 'A', C.A, H, 0, [{ a: 0, d: 3 }]), ball('B', 'B', C.B, 0, 0, [{ a: 0, d: 3 }])] };
      else { const tB = 2 * v / g; out = { T: tA, bodies: [ball('A', 'A', C.A, H, 0, [{ a: -g, d: tA }]), ball('B', 'B', C.B, 0, v, tB < tA - 1e-9 ? [{ a: -g, d: tB }, { a: 0, d: tA - tB, v: 0 }] : [{ a: -g, d: tA }])] }; } }
    else { const v = T.tgt.v0, tl = Toss.down(H0, v, g, 0); out = { T: tl, bodies: [ball('ball', '', C.ball, H0, v, [{ a: -g, d: tl }])] }; }
    this._run = out; this._runRev = this.rev; return out; }
  // Toss (or, on the mystery planet, check the answer). The first try at a target is scored; later ones are practice.
  tossIt() { const T = this.toss; if (this.mode !== 'toss') return false; T.msg = '';
    if (T.game === 'free') { this.reset(); this.play(); return true; }
    const v = parseFloat(String(T.guess).replace('−', '-'));
    if (!isFinite(v)) { T.msg = T.game === 'planet' ? 'Type your value of g first.' : 'Type the launch velocity first.'; this.bump(); return false; }
    if (v <= 0) { T.msg = T.game === 'planet' ? 'g is the magnitude of the acceleration: a positive number.' : 'Toss it upward: the launch velocity must be positive.'; this.bump(); return false; }
    if (v > 200) { T.msg = 'That is far too big: try again.'; this.bump(); return false; }
    let res;
    if (T.game === 'planet') { res = Toss.planet(T.tgt.g, v); res.seen = true; }
    else { res = T.game === 'shelf' ? Toss.shelf(T.tgt.h, v, this.tossG) : Toss.meet(T.tgt.H, T.tgt.h, v, this.tossG); res.v0 = v; T.launch = { v0: v, res }; }
    if (T.scored && !T.scored.seen) T.scored.seen = true;      // (tossed again before the scored one had landed: its result shows now, not never)
    if (!T.scored) { res.scored = true; T.scored = res; T.tally.n++; if (res.hit) T.tally.hits++; } else T.last = res;
    if (T.game === 'planet') { this.bump(); return true; }
    this.reset(); this.play(); return true; }
  // where the cars meet, kept back for a prediction (?predict=1): shown once the run has got to the last meeting it reaches
  // (or its end), or with the panel's button; new cars are a new question
  get meetSig() { const c = this.cars; return JSON.stringify([c.A, c.B]); }
  get meetHidden() { if (!this.predict || this.mode !== 'cars' || this.meetSeen === this.meetSig) return false;
    const m = this.meeting, ts = m.times.filter((t) => t <= this.T + 1e-9); if (this.reached < (ts.length ? Math.max(...ts) : this.T) - 1e-6 || !(this.reached > 0)) return true;
    this.meetSeen = this.meetSig; return false; }
  showMeeting() { this.meetSeen = this.meetSig; this.bump(); }
  // a toss's result shows once the ball has got there (the top, or the meeting)
  tossSee() { const L = (this.mode === 'toss' && this.toss.launch) || (this.mode === 'launch' && this.launch.launch); if (L && L.res && !L.res.seen && this.reached >= L.res.at - 1e-6) { L.res.seen = true; this.bump(); } }

  // ---- launch a ball: projectiles in a side view ----
  // free: the launch is set as speed and angle, or as its x and y parts; whichever was typed, the other pair follows
  lnSync(from) { const L = this.launch; if (from === 'polar') { const c = Proj.comps(L.speed, L.angle); L.vx = Math.round(c.vx * 1e6) / 1e6 || 0; L.vy = Math.round(c.vy * 1e6) / 1e6 || 0; }
    else { const p = Proj.polar(L.vx, L.vy); L.speed = Math.round(p.v * 1e6) / 1e6; L.angle = Math.round(p.deg * 1e6) / 1e6 || 0; } }
  lnGame(k, want, kind) { if (!Sim.LGAMES.some((x) => x[0] === k)) return false; const L = this.launch; L.game = k; if (kind === 'ground' || kind === 'wall') L.kind = kind; this.lnNew(true, want); return true; }
  lnKind(k) { if (k !== 'ground' && k !== 'wall') return false; this.launch.kind = k; if (this.launch.game === 'target') this.lnNew(true); return true; }
  lnG(v) { v = Number(v); const S = Sim.SPECS.g; if (!isFinite(v) || v < S.min || v > S.max) return false; const L = this.launch; L.g = Math.round(v * 1e6) / 1e6;
    if (L.game !== 'free') { L.launch = null; L.scored = null; L.last = null; L.msg = ''; }      // (a new g is a new problem, with the same target)
    this.reset(); return true; }
  lnFree(key, v) { const s = Sim.SPECS.launch.find((q) => q.key === key); if (!s) return false; v = Sim.fix(s, v); if (v == null) return false; const L = this.launch; L[key] = v;
    if (key === 'speed' || key === 'angle') this.lnSync('polar'); if (key === 'vx' || key === 'vy') this.lnSync('parts'); this.reset(); return true; }
  lnEntry(k) { if (k !== 'polar' && k !== 'parts') return false; this.launch.entry = k; this.bump(); return true; }
  lnGraphs(k) { if (k !== 'x' && k !== 'v') return false; this.launch.graphs = k; this.bump(); return true; }
  lnGuess(text) { this.launch.guess = String(text == null ? '' : text); this.launch.msg = ''; this.dirty = true; }
  lnPick(k) { if (k !== 'L' && k !== 'R' && k !== 'same') return false; this.launch.pick = k; this.launch.msg = ''; this.bump(); return true; }
  // a new target: random from the seed (the next seed, unless `keep`), or as `want` sets it (a target that cannot be made
  // as asked is random instead); the scored try starts again
  lnNew(keep, want) { const L = this.launch; if (!keep) L.seed = (L.seed + 1) % 2147483647;
    const t = L.game === 'free' ? null : Proj.target(L.game, L.seed, L.g, want, L.kind); L.want = t && want ? want : null;
    L.tgt = L.game === 'free' ? null : t || Proj.target(L.game, L.seed, L.g, null, L.kind);
    L.guess = ''; L.pick = null; L.scored = null; L.last = null; L.msg = ''; L.launch = null; this.reset(); return true; }
  // what moves: { T, bodies, still }. Each body { key, name, col, x0, y0, vx, vy, T (when it lands, or reaches the wall), at(t) }:
  // at(t) gives x, y, vx, vy, ax, ay, held at the end once it has landed. Before a game's first launch the ball waits in the launcher.
  lnRun() { if (this._lrun && this._lrunRev === this.rev) return this._lrun; const L = this.launch, g = L.g, C = Sim.COL, tg = L.tgt, go = L.launch;
    const ball = (key, name, col, x0, y0, vx, vy, T, rest) => ({ key, name, col, x0, y0, vx, vy, T, rest: !!rest,
      at(t) { if (rest) return { x: x0, y: y0, vx: 0, vy: 0, ax: 0, ay: 0 }; const s = clamp(t, 0, T); return { x: x0 + vx * s, y: y0 + vy * s - 0.5 * g * s * s, vx, vy: vy - g * s, ax: 0, ay: -g }; } });
    let out;
    if (L.game === 'free') { const tl = Proj.land(L.H, L.vy, g);
      out = tl > 1e-6 ? { T: tl, bodies: [ball('ball', '', C.ball, 0, L.H, L.vx, L.vy, tl)] } : { T: 1, still: true, bodies: [ball('ball', '', C.ball, 0, L.H, 0, 0, 1, true)] }; }
    else if (L.game === 'race') { const a = Proj.ball('L', tg.L, tg.W), b = Proj.ball('R', tg.R, tg.W);
      if (!go) out = { T: 2, bodies: [ball('L', 'left', C.A, 0, tg.H, 0, 0, 2, true), ball('R', 'right', C.B, tg.W, tg.H, 0, 0, 2, true)] };
      else { const tL = Proj.land(tg.H, a.vy, g), tR = Proj.land(tg.H, b.vy, g);
        out = { T: Math.max(tL, tR), bodies: [ball('L', 'left', C.A, 0, tg.H, a.vx, a.vy, tL), ball('R', 'right', C.B, tg.W, tg.H, b.vx, b.vy, tR)] }; } }
    else { const y0 = L.game === 'cliff' ? tg.H : 0;
      if (!go) out = { T: 2, bodies: [ball('ball', '', C.ball, 0, y0, 0, 0, 2, true)] };
      else { const c = L.game === 'cliff' ? { vx: go.v, vy: 0 } : Proj.comps(go.v, tg.angle); out = { T: go.res.at, bodies: [ball('ball', '', C.ball, 0, y0, c.vx, c.vy, go.res.at)] }; } }
    this._lrun = out; this._lrunRev = this.rev; return out; }
  // Launch (in the race, Go). The first try at a target is scored; later ones are practice.
  lnGo() { const L = this.launch; if (this.mode !== 'launch') return false; L.msg = '';
    if (L.game === 'free') { this.reset(); this.play(); return true; }
    let res, v = null;
    if (L.game === 'race') { if (!L.pick) { L.msg = 'Choose an answer first: the left one, the right one, or together.'; this.bump(); return false; }
      const r = Proj.race(L.tgt, L.g), hit = L.pick === r.answer; res = { ...r, pick: L.pick, hit, pct: hit ? 100 : 0, at: Math.min(r.tL, r.tR) }; }
    else { v = parseFloat(String(L.guess).replace('−', '-'));
      if (!isFinite(v)) { L.msg = 'Type the launch speed first.'; this.bump(); return false; }
      if (v <= 0) { L.msg = 'A speed is the magnitude of the velocity: a positive number.'; this.bump(); return false; }
      if (v > 200) { L.msg = 'That is far too fast: try again.'; this.bump(); return false; }
      res = Proj.check(L.game, L.tgt, v, L.g); res.v = v; }
    L.launch = { v, res };
    if (L.scored && !L.scored.seen) L.scored.seen = true;
    if (!L.scored) { res.scored = true; L.scored = res; L.tally.n++; if (res.hit) L.tally.hits++; } else L.last = res;
    this.reset(); this.play(); return true; }
}
