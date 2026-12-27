// =====================================================================
// Bench tasks -- Motion Bench as the bench for a graded task (docs/BENCH-TASKS.md, protocol version 1).
//
// Two different things are called "task" around this bench, and they never meet:
//   * Sim.task is part of the bench itself: in the Match activity, 'drive' (drive the cart) or 'sketch' (sketch the graph).
//   * A bench task (this file) is a graded question from the page around the bench (an after-class page). The page opens
//     the bench with ?task=1, set up for the question; the student may change only some things; the bench reports what the
//     student has done, and the page's goal checks decide. Everything here is named Bench…, never Task…, to keep the
//     two apart. The bench never grades.
//
//   ?task=1                 bench-task mode (without it nothing in this file is used)
//   &setup=<code>           the starting set-up: base64url of the plain JSON form (README, "Bench tasks"), or of the
//                           share link's query (activity=cars&preset=bus …)
//   &allow=piece            what may be added (only program pieces can be); allow= or allow=none: nothing
//   &lock=a,b               words (all, gravity, time, pieces, remove, position, velocity, acceleration, duration),
//                           part ids (A, B, start, cart, ball, or a piece's number) or one setting of a part (B.a, 3.d)
//   &show=a,b / &hide=a,b   meet, facts, totals, signs, now, score, clock, values, hints, dots, arrows
//   &drive=a                how the cart is steered in Match the graph: x (drag), v (throttle), a (pedal); also the
//                           words position, velocity, acceleration. Fixed for the task (the switch is not shown).
//
//   BenchParams   reads the address            BenchSetup    the plain form: of(sim), put(sim, o), read(code), encode(o)
//   BenchRules    what may change              BenchTask     one bench task on one Sim: reset, load, the catch-all guard
//   BenchSummary  the state summary            BenchBridge   the messages with the page around the frame
// =====================================================================
const BenchParams = {
  read(search) { const none = { on: false, setup: null, allow: null, lock: [], show: [], hide: [] };
    let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return none; }
    const list = (k) => (q.has(k) ? String(q.get(k)).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 80) : null);
    const allow = list('allow');
    return { on: /^(1|true|yes)$/i.test(q.get('task') || ''), setup: q.get('setup'), allow: allow && allow.includes('none') ? [] : allow, lock: list('lock') || [], show: list('show') || [], hide: list('hide') || [], drive: Sim.steerKey(q.get('drive')) }; },
};

// ---- the set-up: the plain form (JSON), one section for the activity ----
//   { activity: 'cars', values: true, cars: { A: { x0, v0, a }, B: { x0, v0, a }, time } }
//   { activity: 'program', program: { build: 'a' | 'v', x0, v0, pieces: [{ id, a, d }] or [{ id, v, d }] } }
//   { activity: 'diagram', diagram: { x0, v0, a } }          { activity: 'match', match: { task, target, sketch, drive } }
//   { activity: 'toss', toss: { game, g, seed, y0, v0, h, H } }
//   { activity: 'launch', launch: { game, g, seed, entry, H, speed, angle, D, h } }   (the share link's keys)
// Sections may be partial (what is missing stays as the bench has it); cars also take { preset }, diagram { case }.
const BenchSetup = {
  ACTS: ['match', 'cars', 'program', 'diagram', 'toss', 'launch'],
  b64(txt) { return btoa(unescape(encodeURIComponent(txt))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  unb64(code) { const s = String(code).replace(/-/g, '+').replace(/_/g, '/'); return decodeURIComponent(escape(atob(s + '='.repeat((4 - (s.length % 4)) % 4)))); },
  encode(o) { return BenchSetup.b64(JSON.stringify(o)); },
  // a setup code -> the plain form, or null for nonsense (never an error)
  read(code) { if (typeof code !== 'string' || !code || code.length > 20000) return null; let txt;
    try { txt = BenchSetup.unb64(code).trim(); } catch (e) { return null; }
    if (txt[0] === '{') { let o; try { o = JSON.parse(txt); } catch (e) { return null; } if (!o || typeof o !== 'object' || !BenchSetup.ACTS.includes(o.activity)) return null;
      const s = new Sim(); return BenchSetup.put(s, o) ? BenchSetup.of(s) : null; }
    // (the share link's query, with or without the address in front of it)
    const q = txt.includes('?') ? txt.slice(txt.indexOf('?')) : '?' + txt; if (!/[?&]activity=/.test(q)) return null;
    const s = new Sim(); return Link.apply(s, q) ? BenchSetup.of(s) : null; },
  // the bench as it is now, in the plain form (every number, so the set-up comes back exactly)
  of(sim) { const o = { activity: sim.mode, values: !!sim.show.nums };
    if (sim.mode === 'match') o.match = { task: sim.task, target: sim.targetKey === 'custom' ? JSON.parse(JSON.stringify(sim.custom.spec)) : sim.targetKey, sketch: sim.sketchOf, drive: sim.steer };
    else if (sim.mode === 'cars') { const c = sim.cars, car = (k) => ({ x0: c[k].x0, v0: c[k].v0, a: c[k].a }); o.cars = { A: car('A'), B: car('B'), time: c.time }; }
    else if (sim.mode === 'program') { const v = sim.byVel; o.program = { build: sim.prog.build, x0: sim.prog.x0, v0: sim.prog.v0, pieces: sim.pieces.map((p) => (v ? { id: p.id, v: p.v, d: p.d } : { id: p.id, a: p.a, d: p.d })) }; }
    else if (sim.mode === 'diagram') o.diagram = { x0: sim.diag.x0, v0: sim.diag.v0, a: sim.diag.a };
    else if (sim.mode === 'toss') { const T = sim.toss, t = T.tgt; o.toss = { game: T.game, g: T.g, seed: T.seed };
      if (T.game === 'free') Object.assign(o.toss, { y0: T.y0, v0: T.v0 }); if (T.game === 'shelf' && t) o.toss.h = t.h; if (T.game === 'meet' && t) Object.assign(o.toss, { H: t.H, h: t.h }); }
    else if (sim.mode === 'launch') { const L = sim.launch, t = L.tgt; o.launch = { game: L.game, g: L.g, seed: L.seed, entry: L.entry };
      if (L.game === 'free') Object.assign(o.launch, { H: L.H, speed: L.speed, angle: L.angle });
      if (L.game === 'cliff' && t) Object.assign(o.launch, { H: t.H, D: t.D }); if (L.game === 'target' && t) { Object.assign(o.launch, { D: t.D, angle: t.angle }); if (t.kind === 'wall') o.launch.h = t.h; }
      if (L.game === 'race' && L.want) for (const k of ['H', 'speed', 'angle']) if (L.want[k] != null) o.launch[k] = L.want[k]; }
    return o; },
  // put a plain set-up into the bench (the clock back to zero). false if it is not a set-up at all.
  put(sim, o) { if (!o || typeof o !== 'object' || !BenchSetup.ACTS.includes(o.activity)) return false;
    const has = (x) => x !== undefined && x !== null && x !== '', sec = (k) => (o[k] && typeof o[k] === 'object' ? o[k] : {}), or = (x, d) => (x == null ? d : x);
    if (o.activity === 'toss' || o.activity === 'launch') {
      // (the games' targets: through the share link's own reading, so a target is made exactly as a link makes it)
      const s = sec(o.activity), q = new URLSearchParams(); q.set('activity', o.activity);
      const keys = o.activity === 'toss' ? [['game', 'game'], ['g', 'g'], ['seed', 'seed'], ['h', 'h'], ['H', 'H'], ['y0', 'start'], ['v0', 'velocity']] : ['game', 'g', 'seed', 'H', 'speed', 'angle', 'D', 'h'].map((k) => [k, k]);
      for (const [k, n] of keys) if (has(s[k]) && (typeof s[k] === 'number' || typeof s[k] === 'string')) q.set(n, String(s[k]));
      if (!Link.apply(sim, '?' + q.toString())) return false;
      // (the mystery planet's own g is its target's; the link leaves the Earth/Moon/Mars choice alone, so it is put back here)
      const g = Number(s.g); if (o.activity === 'toss' && s.game === 'planet' && has(s.g) && g >= Sim.SPECS.g.min && g <= Sim.SPECS.g.max) sim.toss.g = Math.round(g * 1e6) / 1e6;
      if (o.activity === 'launch' && (s.entry === 'polar' || s.entry === 'parts')) sim.lnEntry(s.entry); }
    else sim.choose(o.activity);
    if (o.activity === 'match') { const m = sec('match'); if (has(m.task)) sim.setTask(m.task); if (has(m.target)) sim.setTarget(m.target); if (has(m.sketch)) sim.setSketchOf(m.sketch); if (has(m.drive)) sim.setSteer(m.drive); }
    if (o.activity === 'cars') { const c = sec('cars'); if (has(c.preset)) sim.setCars(c.preset);
      for (const k of ['A', 'B']) { const q = c[k] && typeof c[k] === 'object' ? c[k] : {}; for (const key of ['x0', 'v0', 'a']) if (has(q[key])) sim.setCar(k, key, q[key]); }
      if (has(c.time)) sim.setTime(c.time); }
    if (o.activity === 'program') { const p = sec('program'); if (has(p.build)) sim.setBuild(p.build === 'v' || p.build === 'velocity' ? 'v' : 'a');
      if (Array.isArray(p.pieces) && p.pieces.length) { const key = sim.byVel ? 'v' : 'a', [sq, sd] = sim.pieceSpecs, used = new Set();
        const list = p.pieces.slice(0, Sim.MAXPIECES).map((q) => { q = q && typeof q === 'object' ? q : {}; let id = Number(q.id); id = Number.isInteger(id) && id > 0 && id < 1000 && !used.has(id) ? id : 0; if (id) used.add(id);
          return { id, [key]: or(Sim.fix(sq, q[key]), 0), d: or(Sim.fix(sd, q.d), 1) }; });
        let next = Math.max(0, ...used) + 1; for (const q of list) if (!q.id) q.id = next++;
        if (sim.byVel) sim.prog.vpieces = list; else sim.prog.pieces = list; }
      if (has(p.x0)) sim.setProg('x0', p.x0); if (has(p.v0)) sim.setProg('v0', p.v0); }
    if (o.activity === 'diagram') { const d = sec('diagram'); if (has(d.case)) sim.setCase(d.case); for (const k of ['x0', 'v0', 'a']) if (has(d[k])) sim.setDiag(k, d[k]); }
    if (o.values === false) sim.show.nums = false; else if (o.values === true) sim.show.nums = true;
    sim.reset(); return true; },
  // what can change in a set-up: its parts (each with its settings), the settings of the whole (g, time), and what
  // defines the task itself (the activity, the target, the game …), which a bench task never lets change
  parts(o) { const P = [], s = (o && o[o.activity]) || {}, fixed = { activity: o ? o.activity : null }, top = {};
    if (o.activity === 'match') Object.assign(fixed, { task: s.task, target: s.target, sketch: s.sketch, drive: s.drive });
    if (o.activity === 'cars') { for (const k of ['A', 'B']) if (s[k]) P.push({ id: k, kind: 'car', vals: { x0: s[k].x0, v0: s[k].v0, a: s[k].a } }); top.time = s.time; }
    if (o.activity === 'program') { const v = s.build === 'v'; fixed.build = s.build; P.push({ id: 'start', kind: 'start', vals: v ? { x0: s.x0 } : { x0: s.x0, v0: s.v0 } });
      for (const q of s.pieces || []) P.push({ id: String(q.id), kind: 'piece', vals: v ? { v: q.v, d: q.d } : { a: q.a, d: q.d } }); }
    if (o.activity === 'diagram') P.push({ id: 'cart', kind: 'cart', vals: { x0: s.x0, v0: s.v0, a: s.a } });
    if (o.activity === 'toss') { top.g = s.g; Object.assign(fixed, { game: s.game, seed: s.seed, h: s.h, H: s.H }); if (s.game === 'free') P.push({ id: 'ball', kind: 'ball', vals: { y0: s.y0, v0: s.v0 } }); }
    if (o.activity === 'launch') { top.g = s.g; Object.assign(fixed, { game: s.game, seed: s.seed });
      if (s.game === 'free') P.push({ id: 'ball', kind: 'ball', vals: { H: s.H, speed: s.speed, angle: s.angle } }); else Object.assign(fixed, { H: s.H, D: s.D, h: s.h, angle: s.angle, speed: s.speed }); }
    return { parts: P, fixed, top }; },
  same(a, b) { return a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a))) || (a == null && b == null); },
};

class BenchRules {
  // what each lock word fixes: these settings of every part that has them
  static WORDS = { position: ['x0', 'y0', 'H'], velocity: ['v0', 'v', 'speed', 'angle'], acceleration: ['a'], duration: ['d'] };
  static LOOKS = ['meet', 'facts', 'totals', 'signs', 'now', 'score', 'clock', 'values', 'hints', 'dots', 'arrows'];
  static NO = 'That is fixed for this task.';
  constructor(p, plain) { p = p || {};
    this.lock = new Set((p.lock || []).map((w) => String(w).toLowerCase()));
    // (allow= present but empty, or allow=none: nothing may be added; only program pieces can be added at all)
    this.allow = p.allow == null ? null : new Set(p.allow.filter((k) => k === 'piece'));
    this.setupIds = new Set(plain ? BenchSetup.parts(plain).parts.map((q) => q.id.toLowerCase()) : []);
    this.hidden = new Set((p.hide || []).filter((k) => BenchRules.LOOKS.includes(k)));
    this.shown = new Set((p.show || []).filter((k) => BenchRules.LOOKS.includes(k) && !this.hidden.has(k))); }
  has(w) { return this.lock.has(w); }
  get all() { return this.lock.has('all'); }
  hides(k) { return this.hidden.has(k); }
  shows(k) { return this.shown.has(k); }
  // may this setting change? id: a part's id ('A', 'start', 3 …), or null for the whole set-up's own settings (g, time)
  canEdit(id, key) { key = String(key);
    if (id == null) { if (key === 'g') return !this.all && !this.has('gravity'); if (key === 'time') return !this.all && !this.has('time'); return !this.all; }
    const i = String(id).toLowerCase(); if (this.has(i) || this.has(i + '.' + key.toLowerCase()) || (this.all && this.setupIds.has(i))) return false;
    for (const [w, keys] of Object.entries(BenchRules.WORDS)) if (this.has(w) && keys.includes(key)) return false;
    return true; }
  canRemove(id) { const i = String(id).toLowerCase(); if (this.has(i) || this.has('pieces')) return false; return !(this.setupIds.has(i) && (this.has('remove') || this.all)); }
  canAdd(kind) { return !this.has('pieces') && (!this.allow || this.allow.has(kind)); }
  // Is the change from set-up a to set-up b allowed? The catch-all behind every change, whatever made it.
  lawful(a, b) { if (!a || !b) return false; const A = BenchSetup.parts(a), B = BenchSetup.parts(b), same = BenchSetup.same;
    if (a.activity !== b.activity || JSON.stringify(A.fixed) !== JSON.stringify(B.fixed)) return false;
    for (const k of Object.keys({ ...A.top, ...B.top })) if (!same(A.top[k], B.top[k]) && !this.canEdit(null, k)) return false;
    const bm = new Map(B.parts.map((q) => [q.id, q]));
    for (const p of A.parts) { const q = bm.get(p.id); if (!q) { if (!this.canRemove(p.id)) return false; continue; }
      for (const k of Object.keys({ ...p.vals, ...q.vals })) if (!same(p.vals[k], q.vals[k]) && !this.canEdit(p.id, k)) return false; }
    for (const q of B.parts) if (!A.parts.some((p) => p.id === q.id) && !this.canAdd(q.kind)) return false;
    return true; }
}

// one bench task on one Sim: its set-up, its rules, Reset, a saved set-up put back, and the catch-all
class BenchTask {
  constructor(sim, p) { this.sim = sim; this.setup = BenchSetup.read(p && p.setup) || BenchSetup.of(sim);
    // (&drive= sets how a Match task's cart is steered, over whatever the set-up says)
    if (p && p.drive && this.setup.activity === 'match') { const s = new Sim(); BenchSetup.put(s, { ...this.setup, match: { ...this.setup.match, drive: p.drive } }); this.setup = BenchSetup.of(s); } this.rules = new BenchRules(p, this.setup); this.msg = ''; this.msgAt = 0; this.refusals = 0; this.reset(); }
  // back to the task's own set-up: the clock to zero, the looks the task asks for
  reset() { BenchSetup.put(this.sim, this.setup); this.looks(); this.settle(); return true; }
  // a student's saved set-up (a code or the plain form); refused if it breaks a lock of this task
  load(code) { const o = typeof code === 'string' ? BenchSetup.read(code) : code && typeof code === 'object' ? (() => { const s = new Sim(); return BenchSetup.put(s, code) ? BenchSetup.of(s) : null; })() : null;
    if (!o || !this.rules.lawful(this.setup, o)) return false; BenchSetup.put(this.sim, o); this.looks(); this.settle(); return true; }
  settle() { this.lawful = BenchSetup.of(this.sim); this.text = JSON.stringify(this.lawful); this.rev = this.sim.rev; this.keepGame(); }
  // the game's tries as they were at the last lawful moment
  static GAME = ['scored', 'last', 'launch', 'tally', 'guess', 'pick'];
  keepGame() { const s = this.sim, G = s.mode === 'toss' ? s.toss : s.mode === 'launch' ? s.launch : null; this.game = G ? { tgt: JSON.stringify(G.tgt), ...Object.fromEntries(BenchTask.GAME.filter((k) => k in G).map((k) => [k, k === 'tally' ? { ...G[k] } : G[k]])) } : null; }
  // show= turns a picture switch on, hide= turns it off (and the panel drops its chip)
  looks() { const s = this.sim.show, R = this.rules; for (const k of ['hints', 'dots', 'arrows']) { if (R.hides(k)) s[k] = false; else if (R.shows(k)) s[k] = true; }
    if (R.hides('values')) s.nums = false; else if (R.shows('values')) s.nums = true; s.meet = !R.hides('meet'); this.sim.bump(); }
  // The catch-all: after anything has changed the Sim (a box, a slider, a chip, a key, a link, code), compare its set-up
  // with the last lawful one; a change that breaks a lock is taken back, with a note. Returns false when it took one back.
  guard() { const s = this.sim; if (s.rev === this.rev) return true; const now = BenchSetup.of(s), txt = JSON.stringify(now);
    if (txt === this.text || this.rules.lawful(this.lawful, now)) { this.lawful = now; this.text = txt; this.rev = s.rev; this.keepGame(); return true; }
    // (a game's tries survive the taking back: the target comes back the same, so the scored try stays scored)
    const kept = this.game; BenchSetup.put(s, this.lawful);
    const H = s.mode === 'toss' ? s.toss : s.mode === 'launch' ? s.launch : null; if (kept && H && JSON.stringify(H.tgt) === kept.tgt) { for (const k of BenchTask.GAME) if (k in kept) H[k] = kept[k]; s.bump(); }
    this.looks(); this.settle(); this.say(BenchRules.NO); this.refusals++; return false; }
  say(text) { this.msg = text; this.msgAt = Date.now(); }
  get notice() { return this.msg && Date.now() - this.msgAt < 4000 ? this.msg : ''; }
  can(id, key) { return this.rules.canEdit(id, key); }
}

// ---- the state summary (plain JSON, for goal tests; see README "Bench tasks") ----
const BenchSummary = {
  // six significant figures, and no -0 or 1e-17 crumbs
  n(x) { return typeof x !== 'number' || !isFinite(x) ? null : Math.abs(x) < 1e-9 ? 0 : Number(x.toPrecision(6)); },
  sign(x) { return Math.abs(x) < 1e-9 ? '0' : x > 0 ? '+' : '-'; },
  parts(sim) { const n = BenchSummary.n;
    if (sim.mode === 'cars') return ['A', 'B'].map((k) => { const c = sim.cars[k]; return { id: k, kind: 'car', x0: n(c.x0), v0: n(c.v0), a: n(c.a) }; });
    if (sim.mode === 'program') return [{ id: 'start', kind: 'start', x0: n(sim.prog.x0), v0: n(sim.byVel ? sim.pieces[0].v : sim.prog.v0) }]
      .concat(sim.pieces.map((p) => (sim.byVel ? { id: p.id, kind: 'piece', v: n(p.v), d: n(p.d) } : { id: p.id, kind: 'piece', a: n(p.a), d: n(p.d) })));
    if (sim.mode === 'diagram') return [{ id: 'cart', kind: 'cart', x0: n(sim.diag.x0), v0: n(sim.diag.v0), a: n(sim.diag.a) }];
    if (sim.mode === 'match') return [{ id: 'cart', kind: 'cart', x0: n(sim.target.x0) }];
    if (sim.mode === 'toss') return sim.tossRun().bodies.map((b) => ({ id: b.key, kind: 'ball', y0: n(b.y0), v0: n(b.v0) }));
    return sim.lnRun().bodies.map((b) => ({ id: b.key, kind: 'ball', x0: n(b.x0), y0: n(b.y0), vx: n(b.vx), vy: n(b.vy) })); },
  // the settings of the whole activity
  options(sim) { const n = BenchSummary.n;
    if (sim.mode === 'match') { const T = sim.target; return { task: sim.task, target: T.key, kind: T.kind, sketch: sim.sketching ? sim.sketchOf : null, drive: sim.driving ? sim.steer : null, T: n(T.T) }; }
    if (sim.mode === 'cars') return { time: n(sim.cars.time) };
    if (sim.mode === 'program') return { build: sim.byVel ? 'v' : 'a' };
    if (sim.mode === 'toss') { const T = sim.toss; return { game: T.game, g: n(sim.tossG), target: T.tgt ? Object.fromEntries(Object.entries(T.tgt).map(([k, v]) => [k, n(v)])) : null }; }
    if (sim.mode === 'launch') { const L = sim.launch; return { game: L.game, g: n(L.g), target: L.tgt ? JSON.parse(JSON.stringify(L.tgt)) : null, entry: L.entry }; }
    return {}; },
  // each body at the clock's time
  now(sim) { const n = BenchSummary.n, t = sim.t;
    if (sim.mode === 'launch') return sim.waiting ? [] : sim.bodies().map((b) => { const q = b.at(t); return { id: b.key, x: n(q.x), y: n(q.y), vx: n(q.vx), vy: n(q.vy), ax: n(q.ax), ay: n(q.ay) }; });
    if (sim.mode === 'toss') return sim.bodies().map((b) => { const q = b.at(t); return { id: b.key, y: n(q.x), v: n(q.v), a: n(q.a) }; });
    return sim.bodies().map((b) => { const q = b.at(t); return { id: b.key === 'car' ? 'cart' : b.key, x: n(q.x), v: n(q.v), a: n(q.a) }; }); },
  // how a graph (drive: the recorded run; sketch: the drawing) follows the target on each of its pieces: rms and mean
  // miss (yours minus the target's) in the target's own unit
  byPiece(sim) { const T = sim.target, k = sim.driving ? T.kind : sim.sketchOf, S = sim.driving ? sim.rec.map((r) => ({ t: r.t, val: r[k] })) : sim.sketchSamples, n = BenchSummary.n;
    return T.motion.knots.map((q, i) => { let s2 = 0, s1 = 0, c = 0; const t1 = q.t + q.d;
      for (const p of S) { if (p.t < q.t - 1e-9 || p.t > t1 + 1e-9 || (i < T.motion.knots.length - 1 && p.t >= t1 - 1e-9)) continue; const e = p.val - T.motion.at(Math.min(p.t, T.T - 1e-9))[k]; s2 += e * e; s1 += e; c++; }
      return { n: i + 1, t0: n(q.t), t1: n(t1), rms: c ? n(Math.sqrt(s2 / c)) : null, bias: c ? n(s1 / c) : null, samples: c }; }); },
  game(G, n) { const pick = (r) => (r ? { hit: !!r.hit, pct: n(r.pct), err: n(r.err), seen: !!r.seen, v0: n(r.v0 != null ? r.v0 : r.v), guess: n(r.guess), pick: r.pick || null } : null);
    return { scored: pick(G.scored), last: pick(G.last), tries: G.tally.n, hits: G.tally.hits,
      typed: n(parseFloat(String(G.guess == null ? '' : G.guess).replace('\u2212', '-'))) }; },   // typed: the number in the box now, launched or not (so the page can tell an old throw from a new number)
  derived(sim) { const n = BenchSummary.n, d = { now: BenchSummary.now(sim) };
    if (sim.mode === 'cars') { const m = sim.meeting, A = sim.cars.A, B = sim.cars.B, st = (c) => { const t = Car.stop(c); return isFinite(t) ? n(t) : null; };
      d.meet = { times: m.times.map(n), xs: m.xs.map(n), inside: m.inside, tangent: !!m.tangent, always: !!m.always, closest: m.closest ? { t: n(m.closest.t), gap: n(m.closest.gap) } : null };
      d.stops = { A: st(A), B: st(B) };
      d.end = ['A', 'B'].map((k) => { const q = sim.motion(k).at(sim.cars.time); return { id: k, x: n(q.x), v: n(q.v) }; }); }
    if (sim.mode === 'program' || sim.mode === 'diagram') { const m = sim.motion(), tp = sim.turn; d.turn = tp ? { t: n(tp.t), x: n(tp.x) } : null;
      if (sim.mode === 'program') { d.T = n(m.T); d.end = { x: n(m.end.x), v: n(m.end.v) }; d.dx = n(m.end.x - m.x0); d.jumps = m.jumps.length;
        d.pieces = m.knots.map((k, i) => { const e = m.at(k.t + k.d - 1e-9); return { id: sim.pieces[i].id, t0: n(k.t), t1: n(k.t + k.d), v0: n(k.v), v1: n(k.v + k.a * k.d), a: n(k.a), dv: n(k.a * k.d), dx: n(k.v * k.d + 0.5 * k.a * k.d * k.d), x1: n(e.x) }; }); }
      else { const q = m.at(sim.t); d.signs = { v: BenchSummary.sign(q.v), a: BenchSummary.sign(q.a) }; d.how = Math.abs(q.v) < 1e-9 ? (Math.abs(q.a) > 1e-9 ? 'turning' : 'at rest') : Math.abs(q.a) < 1e-9 ? 'steady' : q.v * q.a > 0 ? 'speeding up' : 'slowing down'; } }
    if (sim.mode === 'match') { const r = sim.result, live = sim.driving ? sim.liveScore : null;
      d.match = { result: r && isFinite(r.pct) ? { pct: r.pct, rms: n(r.rms), coverage: n(r.coverage) } : null, live: live ? live.pct : null, short: !!(r && r.short),
        recorded: sim.driving ? n(sim.recEnd) : null, sketched: sim.sketching ? n(sim.sketchCoverage) : null, checked: !!sim.checked, pieces: BenchSummary.byPiece(sim) }; }
    if (sim.mode === 'toss') { const T = sim.toss, run = sim.tossRun(); d.game = BenchSummary.game(T, n);
      if (T.game === 'free' && !run.still) { const b = run.bodies[0]; d.top = n(Toss.peak(b.y0, b.v0, sim.tossG)); d.tAir = n(run.T); } }
    if (sim.mode === 'launch') { const L = sim.launch, run = sim.lnRun(); d.game = BenchSummary.game(L, n); d.pick = L.pick || null;
      if (L.game === 'free' && !run.still) { const b = run.bodies[0]; d.tAir = n(run.T); d.range = n(b.at(run.T).x); d.top = n(Proj.top(L.H, L.vy, L.g)); } }
    return d; },
  run(sim) { const n = BenchSummary.n, T = sim.T; return { running: !!sim.playing, t: n(sim.t), T: n(T), ended: !sim.playing && sim.t >= T - 1e-9, reached: n(sim.reached), speed: sim.speed }; },
  // what has changed since the task's set-up: ids, and "id.setting" keys ("B.a", "3.d", "4.added", "2.removed", "time", "g")
  changes(a, b) { const A = BenchSetup.parts(a), B = BenchSetup.parts(b), same = BenchSetup.same, keys = [], ids = new Set(); let top = 0;
    for (const k of Object.keys({ ...A.fixed, ...B.fixed })) if (JSON.stringify(A.fixed[k]) !== JSON.stringify(B.fixed[k])) { keys.push(k); top++; }
    for (const k of Object.keys({ ...A.top, ...B.top })) if (!same(A.top[k], B.top[k])) { keys.push(k); top++; }
    const bm = new Map(B.parts.map((q) => [q.id, q]));
    for (const p of A.parts) { const q = bm.get(p.id); if (!q) { keys.push(p.id + '.removed'); ids.add(p.id); continue; }
      for (const k of Object.keys({ ...p.vals, ...q.vals })) if (!same(p.vals[k], q.vals[k])) { keys.push(p.id + '.' + k); ids.add(p.id); } }
    for (const q of B.parts) if (!A.parts.some((p) => p.id === q.id)) { keys.push(q.id + '.added'); ids.add(q.id); }
    return { count: ids.size + top, ids: [...ids], keys }; },
  of(sim, task) { const plain = BenchSetup.of(sim);
    return { lab: 'motion-lab', v: 1, activity: sim.mode, options: BenchSummary.options(sim), parts: BenchSummary.parts(sim), derived: BenchSummary.derived(sim), run: BenchSummary.run(sim),
      changed: BenchSummary.changes(task ? task.setup : plain, plain) }; },
  // what the bridge watches for events: the clock (on, end, off), a scored run or sketch, a game's tries
  marks(sim) { const r = sim.result, G = sim.mode === 'toss' ? sim.toss : sim.mode === 'launch' ? sim.launch : null;
    return { run: sim.playing ? 'on' : sim.t >= sim.T - 1e-9 && sim.t > 0 ? 'end' : 'off', t: sim.t, scored: r && isFinite(r.pct) ? r.pct : null, tries: G ? G.tally.n : 0 }; },
};

// ---- the messages between the bench in a frame and the page around it ----
// hooks: { post(msg), card() (the bench's card element), summary(), code(), marks(), reset(), run(), pause(), load(setup) }
class BenchBridge {
  static GAP = 200;
  constructor(hooks) { this.h = hooks; this.last = ''; this.at = -Infinity; this.wh = ''; this.was = null; }
  send(msg) { try { this.h.post({ source: 'bench', v: 1, lab: 'motion-lab', ...msg }); } catch (e) {} }
  start() { this.send({ type: 'ready' }); this.size(); this.was = this.h.marks(); this.state(true); }
  size() { const c = this.h.card && this.h.card(); if (!c) return; const r = c.getBoundingClientRect(), sx = typeof window !== 'undefined' ? window.scrollX || 0 : 0, sy = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
    const w = Math.ceil(r.right + sx), h = Math.ceil(r.bottom + sy); if (!(w > 0 && h > 0) || w + 'x' + h === this.wh) return; this.wh = w + 'x' + h; this.send({ type: 'size', width: w, height: h }); }
  // a message from the parent (the caller has checked that it came from window.parent)
  receive(d) { if (!d || typeof d !== 'object' || d.source !== 'task' || d.v !== 1) return false; const h = this.h;
    if (d.type === 'get') { this.state(true); return true; }
    if (d.type === 'reset') h.reset(); else if (d.type === 'run') h.run(); else if (d.type === 'pause') h.pause();
    else if (d.type === 'load' && (typeof d.setup === 'string' || (d.setup && typeof d.setup === 'object'))) h.load(d.setup); else return false;
    this.pump(null, true); return true; }
  // every frame: events at once; the state when it has changed, at most five a second (straight away when a run
  // starts, pauses or ends, and when the page asked)
  pump(now, force) { now = now == null ? Date.now() : now; const m = this.h.marks(), w = this.was || m; this.was = m; let turned = false;
    const ev = (name, data) => this.send({ type: 'event', name, data: data || {} }), t = BenchSummary.n(m.t);
    if (m.run !== w.run) { turned = true; if (m.run === 'on') ev('run-start', { t }); else if (m.run === 'end') ev('run-end', { t }); else if (w.run === 'on') ev('pause', { t }); }
    if (m.scored != null && m.scored !== w.scored) { turned = true; ev('scored', { pct: m.scored }); }
    if (m.tries > w.tries) { turned = true; ev('try', { tries: m.tries }); }
    if (force || turned) return this.state(true, now); if (now - this.at < BenchBridge.GAP) return; this.state(false, now); }
  state(force, now) { now = now == null ? Date.now() : now; let s; try { s = this.h.summary(); } catch (e) { return; } const txt = JSON.stringify(s); this.at = now;
    if (!force && txt === this.last) return; this.last = txt; this.send({ type: 'state', state: s, setup: this.h.code() }); }
}
