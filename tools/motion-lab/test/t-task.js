// Bench tasks (docs/BENCH-TASKS.md, protocol version 1; src/66-task.js). Not Sim.task (drive or sketch): a bench task is a
// graded question from the page around the bench. Reading the address, the set-up code, every lock path and the catch-all,
// the state summary for the after-class tasks, the messages, the labels in the tasks' set-ups, and that without task=1
// nothing changes.
const L = require('./load.js'), { Sim, Panel, Renderer, Link, BenchParams, BenchSetup, BenchRules, BenchTask, BenchSummary, BenchBridge, ok, near, done } = L;
const app = (sim, bench, state) => ({ sim, bench: bench || null, state: state || { showWork: true }, big: false, run: (fn) => () => { fn(); if (bench) bench.guard(); }, refresh() { if (bench) bench.guard(); }, setState() {}, setCanvas() {}, copyShare() {}, submitBug() {}, benchReset() { if (bench) bench.reset(); } });
const panel = (t) => new Panel(app(t.sim, t)).all();
const open = (setup, extra) => new BenchTask(new Sim(), BenchParams.read('?task=1&setup=' + BenchSetup.encode(setup) + (extra || '')));
const sum = (t) => BenchSummary.of(t.sim, t);
const runOut = (s) => { s.play(); for (let i = 0; i < 9000 && s.playing; i++) s.tick(1 / 60); };

// the after-class tasks (intro-physics-i afterclass/tasks/motion.js), with one student's numbers
const BUS = { activity: 'cars', cars: { A: { x0: 0, v0: 6.5, a: 0 }, B: { x0: 30, v0: 0, a: 0.45 }, time: 5 } }, BUS_Q = '&allow=&lock=A,B&hide=meet';
const BRAKE = { activity: 'program', program: { build: 'a', x0: 0, v0: 0, pieces: [{ id: 1, a: 1.2, d: 4.5 }, { id: 2, a: 0, d: 4 }, { id: 3, a: -3.5, d: 0.8 }] } }, BRAKE_Q = '&allow=&lock=start,1,2,3.a,pieces&hide=facts,totals';
const DRIVE = { activity: 'match', match: { task: 'drive', target: 'there-back' } }, DRIVE_Q = '&allow=&lock=';

// ---- reading the address ----
{ const p = BenchParams.read('?task=1&setup=abc&allow=Piece&lock=A,b.V0,3.d,Gravity&show=hints&hide=meet,values,nonsense&wobble=7');
  ok(p.on && p.setup === 'abc' && p.allow.join() === 'piece', 'task=1, setup= and allow= are read (lower case)');
  ok(p.lock.join() === 'a,b.v0,3.d,gravity' && p.show.join() === 'hints' && p.hide.join() === 'meet,values,nonsense', 'lock, show, hide lists; an unknown parameter is ignored');
  ok(!BenchParams.read('?activity=cars').on && BenchParams.read('').allow === null, 'no task= is no task; no allow= allows everything');
  ok(BenchParams.read('?task=1&allow=').allow.length === 0 && BenchParams.read('?task=1&allow=none').allow.length === 0 && !BenchParams.read('?task=0').on, 'allow= and allow=none: nothing; task=0 is off');
  const r = new BenchRules(BenchParams.read('?task=1&allow=piece,block&hide=meet,bogus&show=meet,hints'), BUS);
  ok(r.canAdd('piece') && !r.canAdd('block'), 'unknown allow words are ignored'); ok(r.hides('meet') && !r.shows('meet') && r.shows('hints') && !r.hides('bogus'), 'hide wins over show; unknown looks ignored'); }

// ---- the set-up: the plain form round-trips for every activity and game; the share link's query is a set-up too ----
{ const cases = [['match', (s) => { s.setTask('sketch'); s.setTarget('turn-x'); s.setSketchOf('x'); }], ['cars', (s) => { s.setCars('bus'); s.setCar('A', 'v0', 7.25); s.setTime(33.5); }],
    ['program', (s) => { s.addPiece(); s.setPiece(3, 'a', -1.3); s.removePiece(1); s.setProg('x0', -4); }], ['program', (s) => { s.setBuild('v'); s.setPiece(0, 'v', 2.5); }], ['diagram', (s) => s.setDiag('a', -2.2)],
    ['toss', (s) => { s.setFree('y0', 3.3); s.setFree('v0', -2); }], ['toss', (s) => s.setGame('shelf')], ['toss', (s) => s.setGame('meet')], ['toss', (s) => { s.setG(3.7); s.setGame('planet'); }],
    ['launch', (s) => { s.lnFree('H', 4); s.lnFree('vx', 5); s.lnFree('vy', 6); s.lnEntry('parts'); }], ['launch', (s) => s.lnGame('cliff')], ['launch', (s) => s.lnGame('target', null, 'wall')], ['launch', (s) => s.lnGame('race')], ['launch', (s) => s.lnGame('race', { speed: 6.2, angle: 15 })]];
  for (const [act, fn] of cases) { const a = new Sim(); a.choose(act); fn(a); const o = BenchSetup.of(a), back = BenchSetup.read(BenchSetup.encode(o)), b = new Sim(); BenchSetup.put(b, back);
    ok(JSON.stringify(back) === JSON.stringify(o), act + ': the plain form comes back exactly (' + JSON.stringify(o) + ')');
    ok(JSON.stringify(a.mode === 'toss' ? a.toss.tgt : a.mode === 'launch' ? a.launch.tgt : null) === JSON.stringify(b.mode === 'toss' ? b.toss.tgt : b.mode === 'launch' ? b.launch.tgt : null), act + ': a game’s target comes back'); }
  const s = new Sim(); s.choose('program'); s.addPiece(); s.removePiece(0); ok(s.pieces.map((p) => p.id).join() === '2,3,4', 'piece ids: a removal does not renumber the others');
  const share = BenchSetup.read(BenchSetup.b64('activity=cars&preset=bus')), viaUrl = BenchSetup.read(BenchSetup.b64('https://x.org/motion-lab/?activity=diagram&case=turn'));
  ok(share && share.cars.B.a === 0.5 && share.cars.A.v0 === 6 && viaUrl && viaUrl.diagram.a === -1.6, 'a share link’s query (with or without its address) is a set-up code');
  ok([null, '', 'nonsense!!', BenchSetup.encode({ activity: 'dance' }), BenchSetup.encode([1, 2]), BenchSetup.b64('preset=bus'), 'x'.repeat(30000)].every((c) => BenchSetup.read(c) === null), 'nonsense set-ups give null, never an error');
  const part = BenchSetup.read(BenchSetup.encode({ activity: 'cars', cars: { B: { a: 0.75 } } })); ok(part && part.cars.B.a === 0.75 && part.cars.A.x0 === 0, 'a partial set-up keeps the rest as the bench has it');
  const clamp = BenchSetup.read(BenchSetup.encode({ activity: 'program', program: { pieces: [{ id: 'x', a: 99, d: -3 }, { id: 4, a: 'nope' }] } }));
  ok(clamp && clamp.program.pieces[0].a === 5 && clamp.program.pieces[0].d === 0.5 && clamp.program.pieces[1].a === 0 && clamp.program.pieces.map((p) => p.id).join() === '5,4', 'out-of-range numbers are clamped; bad ids get new ones');
  ok(/^[\w-]+$/.test(BenchSetup.encode({ activity: 'cars', note: 'café ✓ −x' })) && BenchSetup.unb64(BenchSetup.b64('café ✓')) === 'café ✓', 'url-safe, and unicode survives'); }

// ---- without task=1 the bench is the open bench it always was ----
{ for (const act of Sim.ACTIVITIES.map((a) => a[0])) { const s = new Sim(); s.choose(act); const p = new Panel(app(s)).all();
    ok(p.openLab && !p.benchMode && p.menuItems.map((m) => m.label).join() === 'All sims,Info,Share link,Submit bug', act + ': the open menu');
    ok(p.actMenu.items.length === 6 && p.note === (act === 'match' ? Panel.SHORT.match.driveVSpring : Panel.SHORT[act]) && p.noteFull === (act === 'match' ? Panel.NOTES.match.driveVSpring : Panel.NOTES[act]) && p.clockBtns.length === (act === 'match' ? 3 : 4) && p.lvHasRun === (act === 'match') && p.showChips.length === 4, act + ': activities, note, clock and switches as before');
    const fields = [...p.carRows.flatMap((r) => [r.A, r.B]), ...(act === 'cars' ? [p.timeField] : []), ...p.progFields, ...p.pieceRows.flatMap((r) => [r.q, r.d]), ...p.diagFields, ...p.tossFields, ...p.lnFields];
    ok(fields.every((f) => f.isInput && !f.isFixed), act + ': every setting is a box'); }
  const s = new Sim(); s.choose('program'); let p = new Panel(app(s)).all(); ok(p.canAdd && p.pieceRows.every((r) => r.canRemove && r.facts.length === 3) && p.progTotals.length === 3 && p.buildChips.length === 2, 'program: add, remove, facts, totals, build chips');
  s.choose('cars'); p = new Panel(app(s)).all(); ok(p.showMeet && p.meetLines.length > 0 && p.carNote && p.carsMenu.items.length === 4, 'cars: the meeting and the setups menu');
  s.choose('match'); p = new Panel(app(s)).all(); ok(p.taskChips.length === 2 && p.targetMenu.items.length === 9, 'match: drive/sketch and the targets');
  s.choose('toss'); p = new Panel(app(s)).all(); ok(p.tossGameChips.length === 4 && p.tossGChips.length === 3, 'toss: games and g'); s.choose('launch'); p = new Panel(app(s)).all(); ok(p.lnGameChips.length === 4 && p.lnGChips.length === 3, 'launch: games and g');
  ok(Link.url(s).indexOf('task=') < 0, 'the share link never carries task='); }
// (a typed value with more decimals than the box's step keeps them: "7.1 s" in a box that steps by 1 s)
{ const s = new Sim(); s.choose('cars'); s.setTime(7.1); ok(new Panel(app(s)).all().timeField.text === '7.1', 'a typed 7.1 s shows as 7.1, not 7'); s.setTime(20); ok(new Panel(app(s)).all().timeField.text === '20', 'a whole number stays whole');
  ok(Panel.places(2.5, 1) === 1 && Panel.places(1.25, 1) === 2 && Panel.places(1 / 3, 0) === 3, 'decimals to show'); }

// ---- task: catch the bus. Only the time may change; the worked meeting is hidden ----
{ const t = open(BUS, BUS_Q), s = t.sim, p = panel(t);
  ok(s.mode === 'cars' && s.cars.B.a === 0.45 && s.cars.time === 5 && !s.playing && s.t === 0, 'opens on its own set-up, paused');
  ok(p.benchMode && !p.openLab && p.menuItems.map((m) => m.label).join() === 'Info,Reset the task,Open the full bench (ungraded),Submit bug', 'task menu: no all sims, no share link');
  ok(p.carRows.every((r) => r.A.isFixed && r.B.isFixed && r.A.fixedText !== '') && p.timeField.isInput, 'the cars are plain values; the time is a box');
  ok(!p.showMeet && p.meetLines.length === 0 && p.carNote === '', 'the meeting’s answers and the preset note are gone');
  s.setTime(9); t.guard(); ok(Renderer.statusText(s) === null && s.show.meet === false, 'and the picture’s status line does not say when they meet'); s.setTime(5); t.guard();
  { const o = new Sim(); o.choose('cars'); o.setCars('bus'); ok(/meet twice/.test(Renderer.statusText(o).t), 'the open bench still says it'); }
  // every path that could change a car: the panel's box and slider, a preset, the activity, a link, code
  p.carRows[0].A.onType({ target: { value: '9' } }); ok(s.cars.A.x0 === 0, 'typing into a fixed box (were there one) is taken back');
  s.setCar('B', 'a', 2); t.guard(); ok(s.cars.B.a === 0.45 && t.notice === BenchRules.NO, 'any change to a locked car is taken back, with a note');
  s.setCars('chase'); t.guard(); ok(s.cars.A.v0 === 6.5 && s.cars.B.x0 === 30, 'a preset is refused');
  s.choose('program'); t.guard(); ok(s.mode === 'cars', 'another activity is refused');
  Link.apply(s, '?activity=cars&preset=miss'); t.guard(); ok(s.cars.B.a === 0.45, 'a share link applied by code is refused');
  p.timeField.onType({ target: { value: '7.1' } }); t.guard(); ok(s.cars.time === 7.1 && t.guard(), 'the time can be typed');
  const st = sum(t); ok(st.changed.count === 1 && st.changed.keys.join() === 'time' && st.options.time === 7.1, 'changed: the time');
  const disc = Math.sqrt(6.5 * 6.5 - 2 * 0.45 * 30), t1 = (6.5 - disc) / 0.45, t2 = (6.5 + disc) / 0.45;
  near(st.derived.meet.times[0], t1, 1e-4, 'the first meeting, by hand'); near(st.derived.meet.times[1], t2, 1e-3, 'the second'); near(st.derived.meet.xs[0], 6.5 * t1, 1e-3, 'where: x = v t');
  ok(st.parts.length === 2 && st.parts[1].id === 'B' && st.parts[1].a === 0.45, 'the parts: both cars'); runOut(s); const e = sum(t); ok(e.run.ended && e.run.t === 7.1 && !e.run.running, 'the run ends at the time set');
  near(e.derived.now[0].x, 6.5 * 7.1, 1e-3, 'the runner at the end'); t.reset(); ok(s.cars.time === 5 && s.t === 0 && sum(t).changed.count === 0, 'Reset: back to the task’s set-up');
  ok(t.load(BenchSetup.encode({ ...BUS, cars: { ...BUS.cars, time: 6.4 } })) && s.cars.time === 6.4, 'a saved set-up with a new time is put back');
  ok(!t.load(BenchSetup.encode({ ...BUS, cars: { ...BUS.cars, A: { x0: 0, v0: 20, a: 0 } } })) && s.cars.time === 6.4 && s.cars.A.v0 === 6.5, 'a saved set-up that breaks a lock is refused');
  ok(!t.load('rubbish') && !t.load(null), 'nonsense to load is refused'); t.reset(); ok(s.cars.time === 5, 'Reset still goes to the task’s own set-up'); }

// ---- task: brake to a stop. Only piece 3's time may change; no pieces added or removed; the read-outs hidden ----
{ const t = open(BRAKE, BRAKE_Q), s = t.sim; let p = panel(t);
  ok(s.mode === 'program' && s.pieces.map((q) => q.id).join() === '1,2,3' && s.pieces[2].d === 0.8, 'opens on its own program');
  ok(p.pieceRows[2].d.isInput && p.pieceRows[2].q.isFixed && p.pieceRows[0].q.isFixed && p.pieceRows[0].d.isFixed && p.pieceRows[1].d.isFixed && p.progFields.every((f) => f.isFixed), 'only piece 3’s time is a box');
  ok(!p.canAdd && p.pieceRows.every((r) => !r.canRemove) && p.buildChips.length === 0, 'no adding, no removing, no switching to velocity pieces');
  ok(p.pieceRows.every((r) => r.facts.length === 0) && p.progTotals.length === 0, 'the per-piece facts and the totals are hidden');
  s.setPiece(0, 'a', 2); t.guard(); ok(s.pieces[0].a === 1.2, 'piece 1 is fixed'); s.setPiece(2, 'a', -1); t.guard(); ok(s.pieces[2].a === -3.5, 'piece 3’s acceleration is fixed');
  s.addPiece(); t.guard(); ok(s.pieces.length === 3, 'adding a piece is refused'); s.removePiece(1); t.guard(); ok(s.pieces.length === 3 && s.pieces[1].id === 2, 'removing one is refused');
  s.setBuild('v'); t.guard(); ok(!s.byVel, 'switching to velocity pieces is refused'); s.setProg('v0', 3); t.guard(); ok(s.prog.v0 === 0, 'the start is fixed');
  runOut(s); near(sum(t).derived.end.v, 1.2 * 4.5 - 3.5 * 0.8, 1e-9, 'as set: still moving at the end (v = a1 Δt1 − a3 Δt3)');
  p.pieceRows[2].d.onType({ target: { value: '1.54' } }); t.guard(); ok(s.pieces[2].d === 1.54, 'piece 3’s time can be typed');
  const st = sum(t); near(st.derived.end.v, 1.2 * 4.5 - 3.5 * 1.54, 1e-6, 'the end velocity, by hand'); ok(st.changed.keys.join() === '3.d', 'changed: 3.d');
  near(st.derived.end.x, 0.5 * 1.2 * 4.5 ** 2 + 5.4 * 4 + 5.4 * 1.54 - 0.5 * 3.5 * 1.54 ** 2, 1e-3, 'where it ends, by hand'); ok(st.derived.pieces.map((q) => q.id).join() === '1,2,3', 'piece ids in the summary');
  near(st.derived.pieces[0].dv, 5.4, 1e-9, 'Δv of piece 1 = a Δt'); }
{ // allow=piece: a student may add; the set-up's pieces stay (remove), but a piece the student added can go
  const t = open(BRAKE, '&allow=piece&lock=remove'), s = t.sim; s.addPiece(); t.guard(); ok(s.pieces.length === 4 && s.pieces[3].id === 4, 'allow=piece: a piece can be added');
  let p = panel(t); ok(p.canAdd && !p.pieceRows[0].canRemove && p.pieceRows[3].canRemove, 'remove: the set-up’s pieces stay; an added one can go');
  s.removePiece(0); t.guard(); ok(s.pieces.length === 4, 'removing a set-up piece is refused'); s.removePiece(3); t.guard(); ok(s.pieces.length === 3, 'the added one is removed');
  ok(sum(t).changed.count === 0, 'nothing changed in the end');
  const u = open(BRAKE, '&allow='), w = u.sim; w.addPiece(); u.guard(); ok(w.pieces.length === 3 && !panel(u).canAdd, 'allow= : nothing may be added');
  const v = open(BRAKE, '&lock=duration'), x = v.sim; x.setPiece(0, 'd', 6); v.guard(); x.setPiece(0, 'a', 2); v.guard(); ok(x.pieces[0].d === 4.5 && x.pieces[0].a === 2, 'lock=duration: every Δt fixed, the accelerations free'); }

// ---- task: drive the graph. Driving is the student's work; the target and drive/sketch are fixed ----
{ const t = open(DRIVE, DRIVE_Q), s = t.sim, p = panel(t);
  ok(s.driving && s.targetKey === 'there-back' && p.taskChips.length === 0 && !p.openLab, 'opens driving the task’s target, with no switch to sketching and no target menu');
  s.setTask('sketch'); t.guard(); ok(s.driving, 'switching to sketch is refused'); s.setTarget('speed-up'); t.guard(); ok(s.targetKey === 'there-back', 'another target is refused');
  ok(sum(t).derived.match.result === null, 'no run yet: no result');
  s.play(); for (let i = 0; i < 9000 && s.playing; i++) { s.throttle(s.t < 4 ? 0.5 : s.t < 6 ? 0 : -0.375); s.tick(1 / 60); t.guard(); }
  const st = sum(t), m = st.derived.match; ok(m.result && m.result.pct >= 90 && m.result.coverage === 1 && st.run.ended, 'a good throttle run scores (' + (m.result && m.result.pct) + ' %)');
  ok(m.pieces.length === 3 && m.pieces.every((q) => q.rms < 0.05 && q.samples > 50), 'each piece of the target: rms and samples'); ok(st.changed.count === 0, 'driving is not a change to the set-up');
  ok(JSON.stringify(st).length < 50000, 'the summary is small (' + JSON.stringify(st).length + ' characters)');
  t.reset(); s.play(); for (let i = 0; i < 9000 && s.playing; i++) { s.throttle(0.5); s.tick(1 / 60); }
  const b = sum(t).derived.match; ok(b.result.pct < 75 && b.pieces[2].rms > b.pieces[0].rms && b.pieces[2].bias > 0, 'out the whole time: furthest off on the way back, and ahead of the target'); }

// ---- task: drive a target given by the set-up (each student their own graph) ----
{ const OWN = { kind: 'x', x0: 3.4, pieces: [{ d: 3, v: -0.45 }, { d: 2, v: 0 }, { d: 2, v: 0.6 }, { d: 3, v: -0.25 }] }, SET = { activity: 'match', match: { task: 'drive', target: OWN } };
  const t = open(SET, DRIVE_Q), s = t.sim, p = panel(t), at = (tt) => (tt < 3 ? -0.45 : tt < 5 ? 0 : tt < 7 ? 0.6 : -0.25);
  ok(s.driving && s.targetKey === 'custom' && s.target.T === 10 && s.target.kind === 'x' && p.taskChips.length === 0, 'opens driving the set-up’s own target');
  near(s.target.motion.at(5).x, 2.05, 1e-9, 'its x–t graph: 3.4 m, back 1.35 m, wait'); near(s.target.motion.end.x, 2.5, 1e-9, '… out 1.2 m, back 0.75 m');
  ok(s.driver.x === 3.4, 'the cart starts on the target’s first point');
  ok(JSON.stringify(BenchSetup.of(s).match.target) === JSON.stringify({ kind: 'x', x0: 3.4, pieces: [{ d: 3, a: 0, v: -0.45 }, { d: 2, a: 0, v: 0 }, { d: 2, a: 0, v: 0.6 }, { d: 3, a: 0, v: -0.25 }] }), 'the plain form carries the target');
  const back = BenchSetup.read(BenchSetup.encode(BenchSetup.of(s))); ok(back && JSON.stringify(back) === JSON.stringify(BenchSetup.of(s)), 'the set-up code round-trips');
  s.setTarget('there-back'); t.guard(); ok(s.targetKey === 'custom' && s.target.x0 === 3.4, 'a named target is refused');
  s.setTarget({ ...OWN, x0: 2 }); t.guard(); ok(s.targetKey === 'custom' && s.target.x0 === 3.4, 'another own target is refused');
  const sm = sum(t); ok(sm.options.target === 'custom' && sm.options.T === 10 && sm.parts[0].x0 === 3.4 && sm.derived.match.pieces.length === 4, 'the summary: custom target, its four pieces');
  s.play(); for (let i = 0; i < 9000 && s.playing; i++) { s.throttle(at(s.t)); s.tick(1 / 60); t.guard(); }
  let m = sum(t).derived.match; ok(m.result && m.result.pct >= 90 && m.pieces.every((q) => q.rms < 0.05 && q.samples > 50), 'a good throttle run scores (' + (m.result && m.result.pct) + ' %)');
  t.reset(); s.play(); for (let i = 0; i < 9000 && s.playing; i++) { s.throttle(s.t < 5 ? at(s.t) : s.t < 7 ? 0 : -0.25); s.tick(1 / 60); }
  m = sum(t).derived.match; ok(m.result.pct < 75 && m.pieces[2].rms > 0.3 && m.pieces[0].rms < 0.05 && m.pieces[1].rms < 0.05, 'no third piece: off from there on, right before it (' + m.result.pct + ' %)');
  ok(sum(t).changed.count === 0, 'driving is not a change');
  // nonsense is refused: the bench keeps its own target
  for (const bad of [{ x0: 1, pieces: [] }, { x0: 1, pieces: [{ d: 10, v: 0.6 }] }, { x0: 9, pieces: [{ d: 4, v: 0 }] }, { x0: 1, pieces: [{ d: 4, v: 1.4 }] }, { x0: 1, pieces: [{ d: 0.1, v: 0 }] },
    { x0: 1, pieces: [{ d: 30, v: 0 }] }, { kind: 'a', x0: 1, pieces: [{ d: 4, v: 0 }] }, { x0: 1, pieces: [{ d: 4, v: 'x' }] }, { x0: 1, pieces: Array(7).fill({ d: 1, v: 0 }) }, [1, 2], 'custom'])
    { const u = new Sim(); u.choose('match'); ok(!u.setTarget(bad) && u.targetKey === 'stand-walk', 'refused: ' + JSON.stringify(bad)); }
  // the open bench on such a set-up (no task=1): the target is there, the menu says so, the share link leaves it out
  const o = new Sim(); ok(BenchSetup.put(o, SET) && o.targetKey === 'custom', 'open bench: ?setup= alone opens on the own target');
  const op = new Panel(app(o)).all(); ok(op.targetMenu.label === 'Your target' && op.targetMenu.icon === 'x–t' && op.targetMenu.items.length === 9, 'open bench: the menu shows the own target as “Your target”, the nine named ones still there');
  ok(p.targetMenu.label === 'Your target' && p.targetMenu.icon === 'x–t', 'task: the fixed label says “Your target”');
  ok(!/target=/.test(Link.url(o)), 'open bench: the share link has no target (it falls back to the first)');
  op.targetMenu.items[4].onClick(); ok(o.targetKey === 'there-back', 'open bench: a named target can still be picked'); }

// ---- other words: gravity, position and velocity on a toss and a launch; all ----
{ const t = open({ activity: 'toss', toss: { game: 'free', g: 9.8, y0: 1.5, v0: 8 } }, '&lock=gravity,position'), s = t.sim, p = panel(t);
  ok(p.tossGChips.length === 0 && p.tossGameChips.length === 0 && p.tossFields[0].isFixed && p.tossFields[1].isInput, 'toss: g and the start fixed, the launch velocity free');
  s.setG(1.6); t.guard(); ok(s.toss.g === 9.8, 'g is refused'); s.setFree('v0', 11); t.guard(); ok(s.toss.v0 === 11, 'v0 is free'); s.setGame('shelf'); t.guard(); ok(s.toss.game === 'free', 'another game is refused');
  const st = sum(t); near(st.derived.top, 1.5 + 121 / 19.6, 1e-4, 'the highest point, y0 + v0²/2g'); ok(st.options.g === 9.8 && st.parts[0].v0 === 11, 'the summary: g and the ball');
  const u = open({ activity: 'launch', launch: { game: 'free', g: 9.8, H: 0, speed: 14, angle: 55 } }, '&lock=velocity'), q = panel(u);
  ok(q.lnFields.every((f, i) => (i === 0 ? f.isInput : f.isFixed)), 'launch: speed and angle fixed, the height free'); u.sim.lnEntry('parts'); u.guard(); ok(panel(u).lnFields.slice(1).every((f) => f.isFixed), 'its x and y parts are fixed too');
  u.sim.lnFree('vx', 3); u.guard(); ok(Math.abs(u.sim.launch.speed - 14) < 1e-9, 'typing vₓ (which changes the speed) is refused');
  near(sum(u).derived.range, 14 * 14 * Math.sin(110 * Math.PI / 180) / 9.8, 1e-3, 'the range, v² sin 2θ / g');
  const w = open(BUS, '&lock=all'), wp = panel(w); ok(wp.timeField.isFixed && wp.carRows.every((r) => r.A.isFixed), 'all: nothing in the set-up may change'); w.sim.setTime(9); w.guard(); ok(w.sim.cars.time === 5, 'all: the time too');
  const d = open({ activity: 'diagram', diagram: { x0: 1, v0: 3.2, a: -1.6 } }, '&lock=cart.a&hide=signs'), dp = panel(d);
  ok(dp.diagFields[2].isFixed && dp.diagFields[1].isInput && dp.signRows.length === 0 && !dp.signHow && !dp.turnNote, 'diagram: one setting fixed; the signs hidden');
  const sh = open(DRIVE, '&hide=now,clock,hints,values&show=dots'), sp = panel(sh);
  ok(sp.nowRows.length === 0 && /Hidden/.test(sp.nowHidden) && sp.clockBtns.length === 0 && !sp.showChips.some((c) => c.k === 'hints' || c.k === 'nums') && sh.sim.show.dots && !sh.sim.show.nums, 'hide/show: the read-outs, the clock, switches; show turns one on'); }

// ---- the messages: ready, size, state (throttled), events; get, reset, run, pause, load ----
{ const t = open(BUS, BUS_Q), s = t.sim, sent = []; let clock = Date.now();
  const card = { getBoundingClientRect: () => ({ right: 918.2, bottom: 702.6 }) };
  const br = new BenchBridge({ post: (m) => sent.push(m), card: () => card, summary: () => sum(t), code: () => BenchSetup.encode(BenchSetup.of(s)), marks: () => BenchSummary.marks(s),
    reset: () => t.reset(), run: () => s.play(), pause: () => s.pause(), load: (c) => t.load(c) });
  br.start(); ok(sent.map((m) => m.type).join() === 'ready,size,state' && sent.every((m) => m.source === 'bench' && m.v === 1 && m.lab === 'motion-lab'), 'start: ready, size, state, each marked as the bench’s');
  ok(sent[1].width === 919 && sent[1].height === 703, 'size: the card, rounded up'); br.size(); ok(sent.length === 3, 'the same size is not sent twice');
  ok(BenchSetup.read(sent[2].setup).cars.time === 5 && sent[2].state.lab === 'motion-lab', 'state carries the set-up as a code');
  sent.length = 0; br.pump(clock += 50); ok(sent.length === 0, 'nothing changed: nothing sent'); s.setTime(6); t.guard(); br.pump(clock += 50); ok(sent.length === 0, 'a change within 200 ms waits');
  br.pump(clock += 200); ok(sent.length === 1 && sent[0].type === 'state' && sent[0].state.options.time === 6, 'then the state goes');
  sent.length = 0; ok(br.receive({ source: 'task', v: 1, type: 'run' }) && s.playing, 'run'); ok(sent.some((m) => m.type === 'event' && m.name === 'run-start') && sent.some((m) => m.type === 'state' && m.state.run.running), 'run-start, and the state at once');
  sent.length = 0; br.receive({ source: 'task', v: 1, type: 'pause' }); ok(!s.playing && sent.some((m) => m.name === 'pause'), 'pause');
  sent.length = 0; s.play(); for (let i = 0; i < 2000 && s.playing; i++) { s.tick(1 / 60); br.pump(clock += 16); } ok(sent.some((m) => m.name === 'run-end') && sent.filter((m) => m.type === 'state').length < 40, 'run-end; states throttled while it runs');
  sent.length = 0; br.receive({ source: 'task', v: 1, type: 'get' }); ok(sent.length === 1 && sent[0].type === 'state', 'get: the state now');
  br.receive({ source: 'task', v: 1, type: 'load', setup: BenchSetup.encode({ ...BUS, cars: { ...BUS.cars, time: 8.25 } }) }); ok(s.cars.time === 8.25, 'load');
  br.receive({ source: 'task', v: 1, type: 'reset' }); ok(s.cars.time === 5, 'reset');
  sent.length = 0; ok(![null, 'run', { type: 'run' }, { source: 'task', v: 2, type: 'run' }, { source: 'bench', v: 1, type: 'run' }, { source: 'task', v: 1, type: 'explode' }].some((d) => br.receive(d)) && !s.playing && sent.length === 0, 'anything else is ignored');
  const d = open(DRIVE, DRIVE_Q), ds = [], db = new BenchBridge({ post: (m) => ds.push(m), card: () => null, summary: () => sum(d), code: () => '', marks: () => BenchSummary.marks(d.sim), reset() {}, run() {}, pause() {}, load() {} });
  db.start(); d.sim.throttle(0.3); d.sim.play(); for (let i = 0; i < 2000 && d.sim.playing; i++) { d.sim.tick(1 / 60); db.pump(clock += 16); } ok(ds.some((m) => m.name === 'scored' && m.data.pct >= 0), 'a finished drive: scored'); }

// ---- the tasks' set-ups draw without labels on top of each other, at rest, running and at the end ----
{ let font = 12; const grad = { addColorStop() {} };
  const g = new Proxy({}, { get: (o, k) => k === 'measureText' ? (s) => ({ width: String(s).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in o) ? () => {} : o[k]),
    set: (o, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } o[k] = v; return true; } });
  const r = new Renderer(), clash = (B) => { for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5) return [a.what, b.what]; } return null; };
  const look = (t, tag) => { for (const [W, H] of [[600, 600], [560, 430], [360, 540], [700, 470]]) { let bad = null; try { r.draw(g, t.sim, W, H); panel(t); bad = clash(r.boxes); } catch (e) { bad = e.message; } ok(!bad, tag + ' ' + W + 'x' + H + ': draws, no label covers another ' + (bad || '')); } };
  for (const [name, setup, q] of [['bus', BUS, BUS_Q], ['brake', BRAKE, BRAKE_Q], ['drive', DRIVE, DRIVE_Q]]) { const t = open(setup, q), s = t.sim; look(t, name + ' at rest');
    if (name === 'bus') { s.setTime(5.77); t.guard(); } s.play(); for (let i = 0; i < 9000 && s.playing; i++) { if (s.driving) s.throttle(0.4); s.tick(1 / 60); if (i % 120 === 0) look(t, name + ' t=' + s.t.toFixed(1)); } look(t, name + ' end'); } }

// ---- (a bug found in the browser) the panel is drawn again when a run stops, even within the same tenth of a second:
// a launch landing at t = 2.3404 s left "At t = 2.30 s" and the t_air, range and top read-outs at "– – –" ----
{ const s = new Sim(); s.choose('launch'); s.play(); let last = s.shownStamp, seen = last; for (let i = 0; i < 2000 && s.playing; i++) { s.tick(1 / 60); if (s.shownStamp !== seen) { last = seen; seen = s.shownStamp; } }
  ok(!s.playing && Math.floor(s.t * 10) === 23 && s.shownStamp !== s.shownStamp.replace(/\|0\|/, '|1|'), 'the stamp knows the clock has stopped');
  const s2 = new Sim(); s2.choose('launch'); s2.play(); for (let i = 0; i < 2000 && s2.t < 2.3; i++) s2.tick(1 / 60); const before = s2.shownStamp; for (let i = 0; i < 2000 && s2.playing; i++) s2.tick(1 / 60);
  ok(Math.floor(s2.t * 10) === 23 && s2.shownStamp !== before, 'a run that ends in the tenth already shown still changes the stamp'); }

// ---- a refused change does not cost a game its scored try (the target comes back the same) ----
{ const t = open({ activity: 'toss', toss: { game: 'shelf', g: 9.8, seed: 77, h: 2.37 } }, '&lock=gravity'), s = t.sim; s.setGuess('6.8'); s.tossIt(); t.guard();
  const sc = s.toss.scored; ok(sc && s.toss.tally.n === 1, 'a scored toss'); s.setG(1.6); t.guard(); ok(s.toss.g === 9.8 && s.toss.scored === sc && s.toss.tally.n === 1 && s.toss.tgt.h === 2.37, 'g refused: the scored try and the target stay'); }

// ---- a graded toss or launch: the page counts the tries, so the bench shows the latest one, with no score or tally of its own ----
for (const [act, setup, bad, good, name] of [['toss', { game: 'shelf', g: 9.8, seed: 1, h: 2.37 }, '5.1', String(Math.sqrt(2 * 9.8 * 2.37)), 'toss'], ['toss', { game: 'meet', g: 9.8, seed: 1, H: 23.6, h: 9.4 }, '30', String(23.6 / Math.sqrt(2 * (23.6 - 9.4) / 9.8)), 'toss'],
  ['launch', { game: 'cliff', g: 9.8, seed: 1, H: 12.4, D: 17.36 }, '4', String(17.36 / Math.sqrt(2 * 12.4 / 9.8)), 'launch'], ['launch', { game: 'target', g: 9.8, seed: 1, D: 12.37, angle: 38 }, '4', String(Math.sqrt(9.8 * 12.37 / Math.sin(76 * Math.PI / 180))), 'launch']]) {
  const t = open({ activity: act, [act]: setup }, '&allow=&lock=gravity'), s = t.sim; s.rules = t.rules; const k = act === 'toss' ? 'toss' : 'ln';
  const go = (v) => { if (act === 'toss') { s.setGuess(v); s.tossIt(); } else { s.lnGuess(v); s.lnGo(); } t.guard(); };
  const all = () => { const p = panel(t); return [p[k + 'ScoreName'], p[k + 'Score'], p[k + 'Verdict'], p[k + 'Detail'], p[k + 'Practice'], p[k + 'Tally'], Renderer.statusText(s).t].join(' | '); };
  const at = act + ' ' + setup.game; let a = all(); ok(/^Last (toss|launch) \|  \| none yet/.test(a) && !/scored|Score|%|Practice/.test(a), at + ': before a try: ' + a);
  go(bad); s.seek(s.T); { const g = sum(t).derived.game; if (act === 'toss') s.setGuess(good); else s.lnGuess(good); const h = sum(t).derived.game; ok(g.typed === Number(bad) && g.typed === g.scored.v0 && h.typed === Number(Number(good).toPrecision(6)) && h.scored.v0 === g.typed && h.tries === g.tries, at + ': a new number not launched yet is told apart from the throw'); }
  a = all(); ok(/Miss/.test(a) && !/scored|Score|%|Practice|of 1/.test(a), at + ': a miss: ' + a);
  go(good); a = all(); ok(/Watch/.test(a) && !/Hit|Miss/.test(a), at + ': in the air: ' + a); s.seek(s.T); a = all(); ok(/Hit!/.test(a) && !/Miss|scored|Score|%|Practice|of 1/.test(a), at + ': then a hit is the result shown: ' + a);
  ok(sum(t).derived.game.last.hit === true, at + ': and what the page checks'); }
// the open bench keeps its scored first try; launching again before it lands no longer leaves "Watch..." for good
{ const s = new Sim(); Link.apply(s, '?activity=launch&game=cliff&H=12.4&D=17.36'); s.lnGuess('4'); s.lnGo(); s.lnGo(); s.seek(s.T); const p = new Panel(app(s)).all(); ok(p.lnScoreName === 'Score' && /Miss/.test(p.lnVerdict) && /scored try/.test(p.lnVerdict), 'open bench: the scored try shows after a second launch: ' + p.lnVerdict); }

// ---- ?predict=1 (the car activity on Bridge 3): where they meet stays hidden until the run, or the button ----
{ const s = new Sim(); Link.apply(s, '?activity=cars&predict=1'); const seen = () => { const p = new Panel(app(s, null, {})).all(); return p.meetLines.length > 0 && !p.meetWait && /meet at|touch at/.test(Renderer.statusText(s).t); }, hid = () => { const p = new Panel(app(s, null, {})).all(); return p.meetWait && !p.meetLines.length && /Predict/.test(Renderer.statusText(s).t); };
  ok(hid(), 'predict: hidden before the run'); s.play(); s.tick(0.5); ok(hid(), 'predict: hidden while they are still apart'); s.seek(s.T); ok(seen(), 'predict: shown after the run'); s.reset(); ok(seen(), 'predict: still shown after a reset');
  s.setCar('A', 'v0', s.cars.A.v0 + 3); ok(hid(), 'predict: hidden again for new cars'); new Panel(app(s, null, {})).all().onShowMeet(); ok(!new Panel(app(s, null, {})).all().meetWait, 'predict: the button shows it');
  const o = new Sim(); Link.apply(o, '?activity=cars'); ok(!o.meetHidden && new Panel(app(o, null, {})).all().meetLines.length > 0, 'without predict nothing is hidden'); }

done('task');
