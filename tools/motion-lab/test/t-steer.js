// Steering the driven cart (Seth, 2026-12-20: steer one quantity, match a graph of another). The pedal (acceleration):
// exact integration, the track ends, the zero detent and the steps, "Slow down and come back" with one steady push and with
// a human's late start, the default pairings, the switch, the address (drive=) and a bench task (drive= fixed, no switch).
const L = require('./load.js'), { Sim, Driver, Panel, Link, TARGETS, target, TRACK, BenchParams, BenchSetup, BenchTask, BenchSummary, ok, near, done } = L;
const app = (sim, bench) => ({ sim, bench: bench || null, state: { showWork: true }, big: false, run: (fn) => () => { fn(); if (bench) bench.guard(); }, refresh() { if (bench) bench.guard(); }, setState() {}, setCanvas() {}, copyShare() {}, submitBug() {}, benchReset() {} });
const runOut = (s, each) => { s.play(); for (let i = 0; i < 9000 && s.playing; i++) { if (each) each(s); s.tick(1 / 60); } };

// ---- the pedal's value: 0.05 m/s² steps within ±1, an exact zero ----
ok(Driver.pedalOf(0.12) === 0.1 && Driver.pedalOf(-0.13) === -0.15 && Driver.pedalOf(7) === 1 && Driver.pedalOf(-3) === -1, 'the pedal snaps to 0.05 m/s² steps within ±1 m/s²');
ok(Object.is(Driver.pedalOf(-0.02), 0) && Driver.pedalOf('x') === 0 && Driver.pedalOf(0.15) === 0.15, 'near zero is exactly 0 (not −0); a step value is exact (0.15, not 0.15000000000000002)');

// ---- integration: a steady pedal gives x = x0 + v0 t + ½ a t² and v = v0 + a t exactly, the a read-out is the pedal ----
{ const s = new Sim(); s.setTarget('turn-v'); ok(s.steer === 'a', 'a v–t target is steered by acceleration'); s.setPedal(-0.1);
  near(s.driver.x, 1.2, 1e-12, 'starts on the target’s first point'); near(s.driver.v, 0.5, 1e-12, 'already rolling at the target’s first velocity (0.5 m/s)');
  s.play(); for (let i = 0; i < 180; i++) s.tick(1 / 60); const q = s.recAt(s.t), t = s.t;
  near(q.x, 1.2 + 0.5 * t - 0.05 * t * t, 1e-9, 'x(3 s) = x0 + v0 t + ½ a t²'); near(q.v, 0.5 - 0.1 * t, 1e-12, 'v(3 s) = v0 + a t'); near(q.a, -0.1, 1e-12, 'the a read-out is the pedal’s −0.1 m/s²');
  runOut(s); const end = s.recAt(10); near(end.v, -0.5, 1e-9, 'ends at −0.5 m/s'); near(end.x, 1.2, 1e-9, 'and back where it started');
  const mid = s.recAt(5); near(mid.v, 0, 1e-9, 'v = 0 at t = 5 s'); near(mid.a, -0.1, 1e-12, 'and a is still −0.1 m/s² there (not zero)');
  ok(s.result.pct === 100, 'one steady push of −0.1 m/s², set before Run, matches "Slow down and come back" 100 % (' + s.result.pct + ')'); }

// ---- the track ends: the cart stops there (v = 0, a read 0) and stays while the pedal pushes into the end; it leaves when pushed away ----
{ const s = new Sim(); s.setTarget('steady-away'); s.setPedal(1); s.play(); let hit = -1;
  for (let i = 0; i < 600 && s.playing && (hit < 0 || s.t < hit + 1); i++) { s.tick(1 / 60); if (hit < 0 && s.driver.x >= TRACK.hi) hit = s.t; }
  ok(hit > 0, 'full pedal reaches the far end (at ' + hit.toFixed(2) + ' s)'); near(s.driver.x, TRACK.hi, 0, 'held exactly at the end of the track'); ok(s.driver.v === 0 && s.driver.a === 0, 'stopped there: v = 0 and a reads 0');
  ok(s.rec.every((r) => r.x <= TRACK.hi && r.x >= TRACK.lo), 'never beyond either end');
  s.setPedal(-0.5); const x0 = s.driver.x; for (let i = 0; i < 60; i++) s.tick(1 / 60); ok(s.driver.x < x0 && s.driver.v < 0, 'pushed the other way, it leaves the end'); }
{ const s = new Sim(); s.setTarget('toward-stop'); s.setPedal(-1); runOut(s); ok(s.rec.every((r) => r.x >= TRACK.lo) && s.recAt(10).x === TRACK.lo && s.recAt(10).v === 0, 'the near end too'); }
// the top speed: never above Driver.VMAX
{ const s = new Sim(); s.setTarget('turn-v'); s.setSteer('a'); s.driver.place(TRACK.lo, -1.4); s.rec = []; s.setPedal(-1); s.driver.x = 0.15; for (let i = 0; i < 30; i++) s.tick(1 / 60); ok(Math.abs(s.driver.v) <= Driver.VMAX + 1e-12, 'never faster than ' + Driver.VMAX + ' m/s'); }

// ---- the zero detent: steps and Release ----
{ const s = new Sim(); s.setTarget('turn-v'); for (let i = 0; i < 3; i++) s.pedalStep(-1); near(s.driver.pedal, -0.15, 1e-12, 'three steps down: −0.15'); s.pedalStep(1); s.pedalStep(1); s.pedalStep(1); ok(s.driver.pedal === 0, 'three back up: exactly 0');
  s.setPedal(0.6); s.releasePedal(); ok(s.driver.pedal === 0, 'Release sets a = 0'); s.setPedal(0.4); s.stopCart(); ok(s.driver.pedal === 0, '↓ (stop) releases the pedal, not the velocity');
  for (let i = 0; i < 40; i++) s.pedalStep(1); ok(s.driver.pedal === 1, 'stepping stops at +1 m/s²');
  // released mid-run: v stays as it is
  s.reset(); s.setPedal(-0.2); s.play(); for (let i = 0; i < 60; i++) s.tick(1 / 60); s.releasePedal(); const v = s.driver.v; for (let i = 0; i < 60; i++) s.tick(1 / 60); near(s.driver.v, v, 1e-12, 'released: the velocity stays as it was'); }
// the pedal keeps its setting through ↺ (set it, then Run)
{ const s = new Sim(); s.setTarget('turn-v'); s.setPedal(-0.1); s.reset(); ok(s.driver.pedal === -0.1 && s.driver.a === -0.1, 'the pedal keeps its setting through a reset'); }
// the pedal does nothing unless steering by acceleration
{ const s = new Sim(); s.setTarget('there-back'); ok(s.steer === 'v' && !s.setPedal(0.5) && s.driver.pedal === 0, 'no pedal when steering by velocity'); }

// ---- a human's input on "Slow down and come back" ----
const human = (late, plan) => { const s = new Sim(); s.setTarget('turn-v'); runOut(s, (q) => { const a = plan(q.t, late); if (a != null && a !== q.driver.pedal) q.setPedal(a); }); return s.result.pct; };
{ // reacts half a second after Run, then holds −0.1 m/s² to the end
  const p1 = human(0.5, (t, L) => (t >= L ? -0.1 : 0)); ok(p1 >= 80, 'a half-second late start, then a steady −0.1 m/s²: Match ' + p1 + ' % (≥ 80)');
  // reacts a full second late, sees it is behind, catches up at −0.15 for 2 s, then −0.1
  const p2 = human(1, (t, L) => (t < L ? 0 : t < L + 2 ? -0.15 : -0.1)); ok(p2 >= 80, 'a second late, a catch-up at −0.15 for 2 s, then −0.1: Match ' + p2 + ' % (≥ 80)');
  // wrong idea: releases the pedal at v = 0 ("it has stopped"), then pushes again a second later
  const p3 = human(0, (t) => (t < 5 ? -0.1 : t < 6 ? 0 : -0.1)); ok(p3 < 100 && p3 > 50, 'letting go at v = 0 for a second costs points: ' + p3 + ' %');
  // the velocity way of thinking (pedal held at zero: the cart coasts at 0.5 m/s) does not match
  const p4 = human(0, () => 0); ok(p4 < 30, 'no push at all does not match: ' + p4 + ' %');
  // a pedal held too hard (−0.2) does not match well either
  const p5 = human(0, () => -0.2); ok(p5 < 60, '−0.2 m/s² held: ' + p5 + ' % (the slope matters)'); }

// ---- every target is reachable by its default steering (a careful driver scores 80 % or more) ----
for (const T of TARGETS) { const s = new Sim(); s.setTarget(T.key); const m = T.motion;
  ok(s.steer !== T.kind, T.key + ': the default steering is a different quantity from the graph (' + s.steer + ' for ' + T.kind + '–t)');
  if (s.steer === 'a') runOut(s, (q) => { const want = m.at(Math.min(q.t + 1 / 60, T.T - 1e-9)).v, err = want - q.driver.v, slope = m.at(Math.min(q.t, T.T - 1e-9)).a; q.setPedal(Math.abs(err) > 0.02 ? Math.sign(err) * 1 : slope); });
  else runOut(s, (q) => q.throttle(Math.round(m.at(Math.min(q.t + 1 / 60, T.T - 1e-9)).v / 0.05) * 0.05));
  ok(s.result.pct >= 80, T.key + ': a careful driver with the ' + (s.steer === 'a' ? 'pedal' : 'throttle') + ' scores ' + s.result.pct + ' % (≥ 80)'); }

// ---- the switch: open bench only; a same-quantity pairing is allowed there, but says it is tracing ----
{ const s = new Sim(); s.setTarget('turn-v'); let p = new Panel(app(s)).all();
  ok(p.hasSteerChips && p.steerChips.map((c) => c.label).join() === 'Position (drag),Velocity,Acceleration', 'the open bench shows Steer with: Position (drag), Velocity, Acceleration');
  ok(p.isSteerA && !p.isSteerV && !p.isSteerX && p.pedText === '0.00 m/s²' && p.steerNote === '', 'the pedal row shows; no tracing note');
  p.steerChips[1].onClick(); ok(s.steer === 'v', 'Velocity chosen'); p = new Panel(app(s)).all(); ok(p.isSteerV && /just tracing/.test(p.steerNote), 'velocity with a v–t graph: allowed, and the note says it is just tracing');
  p.steerChips[0].onClick(); ok(s.steer === 'x' && s.canDrag, 'Position: the cart can be dragged'); s.setSteer('a'); ok(!s.canDrag, 'steering by acceleration, it cannot');
  s.setSteer('v'); s.play(); s.dragTo(3); s.tick(1 / 60); ok(s.driver.drag == null, 'a drag does nothing when steering by velocity');
  ok(!s.setSteer('z') && s.steer === 'v', 'an unknown steering is refused');
  const items = new Panel(app(s)).all().targetMenu.items; ok(items.length === TARGETS.length && items.every((it, i) => it.sub === (TARGETS[i].kind === 'x' ? 'steer by velocity' : 'steer by acceleration')), 'the target menu marks each target’s steering'); }
// sketching: no switch
{ const s = new Sim(); s.setTask('sketch'); const p = new Panel(app(s)).all(); ok(!p.hasSteerChips && !p.isSteerA && !p.isSteerV, 'sketching: no switch and no drive control'); }

// ---- the address: drive=a (or the word); without it, the target's own pairing; the share link keeps it ----
{ const s = new Sim(); ok(Link.apply(s, '?activity=match&task=drive&target=turn-v&drive=a') && s.steer === 'a' && s.targetKey === 'turn-v', 'drive=a: steer by acceleration');
  const u = new Sim(); Link.apply(u, '?activity=match&task=drive&target=there-back&drive=acceleration'); ok(u.steer === 'a', 'drive=acceleration, also with an x–t target');
  const w = new Sim(); Link.apply(w, '?activity=match&task=drive&target=turn-v'); ok(w.steer === 'a', 'no drive=: a v–t target is steered by acceleration');
  const x = new Sim(); Link.apply(x, '?activity=match&task=drive&target=there-back&drive=nonsense'); ok(x.steer === 'v', 'nonsense is ignored: the x–t target keeps velocity');
  s.setSteer('x'); const back = new Sim(); Link.apply(back, Link.url(s).replace(/^[^?]*/, '')); ok(back.steer === 'x' && back.targetKey === 'turn-v', 'the share link keeps the steering'); }

// ---- a bench task: drive= fixes the steering, the switch is gone, the summary says it, and a change is taken back ----
{ const setup = { activity: 'match', match: { task: 'drive', target: 'turn-v' } };
  const t = new BenchTask(new Sim(), BenchParams.read('?task=1&drive=a&setup=' + BenchSetup.encode(setup))), s = t.sim;
  ok(s.steer === 'a' && t.setup.match.drive === 'a', 'drive=a in a task: steer by acceleration'); const p = new Panel(app(s, t)).all();
  ok(!p.hasSteerChips && p.isSteerA, 'no switch in a task; the pedal row is there');
  s.setSteer('v'); t.guard(); ok(s.steer === 'a', 'another steering is taken back'); s.setPedal(-0.1); t.guard(); ok(s.driver.pedal === -0.1, 'the pedal is the student’s work, not a change to the set-up');
  runOut(s); t.guard(); const st = BenchSummary.of(s, t); ok(st.options.drive === 'a' && st.derived.match.result.pct === 100 && st.changed.count === 0, 'the summary: drive a, a 100 % run, nothing changed');
  const t2 = new BenchTask(new Sim(), BenchParams.read('?task=1&setup=' + BenchSetup.encode({ activity: 'match', match: { task: 'drive', target: 'turn-v', drive: 'x' } })));
  ok(t2.sim.steer === 'x', 'the set-up’s own match.drive works too');
  const t3 = new BenchTask(new Sim(), BenchParams.read('?task=1&setup=' + BenchSetup.encode({ activity: 'match', match: { task: 'drive', target: 'there-back' } })));
  ok(t3.sim.steer === 'v' && BenchSummary.of(t3.sim, t3).options.drive === 'v', 'no drive: an x–t target task is steered by velocity'); }

// ---- the weekly sprint (Seth, 2026-12-21): the same pairing, never the same quantity, no drag, no switch ----
{ const s = new Sim(), sp = { live: true }, a = { ...app(s), sprint: sp }; const pn = () => { const P = new Panel(a); Object.defineProperty(P, 'sp', { value: sp }); return P.all(); };
  ok(s.setTarget({ kind: 'v', x0: 1.2, pieces: [{ d: 10, v: 0.4, a: -0.1 }] }), 'a sprint-like v–t target'); let p = pn();
  ok(s.steer === 'a' && !s.canDrag && p.isSteerA && !p.isSteerV && !p.hasSteerChips && /Pedal/.test(p.note) && !/Run/.test(p.note), 'a sprint v–t graph: the Pedal, no drag, no switch; the note names the Pedal (no ▶ Run to press): ' + p.note);
  s.setTarget({ kind: 'x', x0: 1, pieces: [{ d: 10, v: 0.3, a: 0 }] }); p = pn(); s.play(); s.dragTo(4); s.tick(1 / 60);
  ok(s.steer === 'v' && !s.canDrag && s.driver.drag == null && p.isSteerV && !p.isSteerX && !p.hasSteerChips && /Throttle/.test(p.note), 'a sprint x–t graph: the Throttle; a drag does nothing: ' + p.note); }

done('t-steer');
