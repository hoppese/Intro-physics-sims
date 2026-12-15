// The kinematics: the formulas, the piecewise motions, the meeting of two cars, the score, the driven cart.
const { Kin, Motion, Car, meet, TARGETS, target, score, Driver, Toss, Proj, Sim, TRACK, ok, near, done } = require('./load.js');

// constant acceleration: the formulas agree with a fine step-by-step integration
for (const [x0, v0, a] of [[0, 0, 2.5], [30, 20, 0], [12, -3.6, 0.7], [1, 3.2, -1.6]]) { let x = x0, v = v0; const h = 1e-4;
  for (let t = 0; t < 5 - 1e-12; t += h) { x += v * h + 0.5 * a * h * h; v += a * h; } const k = Kin.at(x0, v0, a, 5);
  near(k.x, x, 1e-6, 'x(5) by formula = integrated, a = ' + a); near(k.v, v, 1e-9, 'v(5) by formula = integrated, a = ' + a);
  near(k.v * k.v, v0 * v0 + 2 * a * (k.x - x0), 1e-9, 'v² = v0² + 2aΔx, a = ' + a); }

// piecewise: the default program is continuous in x and v at every boundary, and matches hand values
{ const m = new Motion(0, 0, Sim.PROGRAM); near(m.T, 12.2, 1e-12, 'program lasts 4 + 5 + 3.2 s');
  for (const k of m.knots) { const before = m.at(k.t - 1e-7), after = m.at(k.t + 1e-7); near(before.x, after.x, 1e-5, 'x continuous at t = ' + k.t); near(before.v, after.v, 1e-5, 'v continuous at t = ' + k.t); }
  near(m.at(4).v, 8, 1e-12, 'v = 8 m/s after speeding up'); near(m.at(4).x, 16, 1e-12, 'x = 16 m after speeding up'); near(m.at(9).x, 56, 1e-12, 'x = 56 m after coasting');
  near(m.end.v, 0, 1e-12, 'stops at the end'); near(m.end.x, 68.8, 1e-9, 'x = 68.8 m at the end'); near(m.at(20).x, 68.8, 1e-9, 'past the end it holds its place');
  ok(m.jumps.length === 0, 'a program never jumps in velocity'); }
// a piece with a new starting velocity is a jump (an x–t corner): x stays continuous
{ const T = target('there-back'); ok(T.motion.jumps.length === 2, 'out-wait-back has two velocity jumps'); for (const t of T.motion.jumps) near(T.motion.at(t - 1e-7).x, T.motion.at(t + 1e-7).x, 1e-6, 'x continuous across a jump');
  near(T.motion.at(10).x, 1.5, 1e-12, 'out-wait-back ends at 1.5 m'); }

// every target stays on the track, lasts 10 s, and has a sensible kind
for (const T of TARGETS) { let lo = Infinity, hi = -Infinity, vmax = 0; for (let i = 0; i <= 400; i++) { const s = T.motion.at(i / 400 * T.T); lo = Math.min(lo, s.x); hi = Math.max(hi, s.x); vmax = Math.max(vmax, Math.abs(s.v)); }
  ok(lo >= TRACK.lo && hi <= TRACK.hi, T.key + ': stays on the track (' + lo.toFixed(2) + '–' + hi.toFixed(2) + ' m)'); near(T.T, 10, 1e-9, T.key + ': lasts 10 s'); ok(vmax <= 1, T.key + ': walkable (|v| ≤ 1 m/s)'); ok(T.kind === 'x' || T.kind === 'v', T.key + ': x or v target'); }
ok(TARGETS.some((T) => T.motion.pieces.some((p) => p.v === 0)), 'some target stands still'); ok(TARGETS.some((T) => T.kind === 'v' && T.motion.at(1).v < 0), 'some v target is negative');
ok(TARGETS.filter((T) => { let pos = false; for (let i = 0; i <= 100; i++) { const v = T.motion.at(i / 10).v; if (v > 1e-9) pos = true; else if (pos && v < -1e-9) return true; } return false; }).length >= 3, 'three targets turn round');

// two cars: the police chase (one meeting), toward each other, two meetings, never, tangent, together at 0, parallel
{ const m = meet({ x0: 0, v0: 0, a: 2.5 }, { x0: 30, v0: 20, a: 0 }, 20); ok(m.times.length === 1, 'chase: one meeting'); near(m.times[0], (20 + Math.sqrt(550)) / 2.5, 1e-9, 'chase: t = (20 + √550)/2.5'); near(m.xs[0], 30 + 20 * m.times[0], 1e-9, 'chase: both at the same x'); }
{ const m = meet({ x0: 0, v0: 15, a: 0 }, { x0: 300, v0: -10, a: 0 }, 16); ok(m.times.length === 1, 'toward: one meeting'); near(m.times[0], 12, 1e-12, 'toward: t = 12 s'); near(m.xs[0], 180, 1e-9, 'toward: x = 180 m'); }
{ const m = meet({ x0: 0, v0: 6, a: 0 }, { x0: 20, v0: 0, a: 0.5 }, 25); ok(m.times.length === 2 && m.inside === 2, 'bus: two meetings'); near(m.times[0], 4, 1e-9, 'bus: first at 4 s'); near(m.times[1], 20, 1e-9, 'bus: second at 20 s'); near(m.xs[0], 24, 1e-9, 'bus: first at 24 m'); near(m.xs[1], 120, 1e-9, 'bus: second at 120 m'); }
{ const m = meet({ x0: 0, v0: 5, a: 0 }, { x0: 20, v0: 0, a: 1 }, 15); ok(m.times.length === 0 && m.closest, 'miss: no meeting, a closest approach'); near(m.closest.t, 5, 1e-9, 'miss: closest at 5 s'); near(m.closest.gap, 7.5, 1e-9, 'miss: 7.5 m apart then'); }
{ const m = meet({ x0: 0, v0: 4, a: 0 }, { x0: 8, v0: 0, a: 1 }, 10); ok(m.times.length === 1 && m.tangent, 'tangent: they just touch once'); near(m.times[0], 4, 1e-6, 'tangent: at 4 s'); }
{ const m = meet({ x0: 5, v0: 2, a: 0 }, { x0: 5, v0: 0, a: 1 }, 10); ok(m.times.length === 2 && m.times[0] === 0, 'together at t = 0 counts, then again'); near(m.times[1], 4, 1e-9, '... at 4 s'); }
{ const m = meet({ x0: 0, v0: 3, a: 0 }, { x0: 10, v0: 3, a: 0 }, 10); ok(!m.times.length && !m.always && m.closest && Math.abs(m.closest.gap - 10) < 1e-9, 'same velocity: never, always 10 m apart'); }
{ const m = meet({ x0: 0, v0: 3, a: 0.5 }, { x0: 0, v0: 3, a: 0.5 }, 10); ok(m.always, 'identical cars are always together'); }
{ const m = meet({ x0: 0, v0: 10, a: 0 }, { x0: 0 + 300, v0: 0, a: 0 }, 20); ok(m.times.length === 1 && m.inside === 0, 'a meeting after the time shown is found, but flagged as later'); }
// the presets meet as their notes say
{ const s = new Sim(); s.choose('cars'); const want = { chase: 1, toward: 1, bus: 2, miss: 0 }; for (const P of Sim.CARS) { s.setCars(P.key); ok(s.meeting.inside === want[P.key], P.key + ': ' + want[P.key] + ' meeting(s) inside the time shown'); }
  for (const P of Sim.CARS) for (const t of meet(P.A, P.B, P.time).times) ok(Math.abs(t - 1) > 0.05, P.key + ': no meeting at exactly 1 s'); }

// the score: 100 % for a perfect match, lower for a miss, 0 for a big miss; the sketch scores the same way
for (const T of TARGETS) { const k = T.kind, perfect = []; for (let i = 0; i <= 600; i++) { const t = i / 600 * T.T; perfect.push({ t, val: T.motion.at(Math.min(t, T.T - 1e-9))[k] }); }
  ok(score(perfect, T).pct === 100, T.key + ': a perfect run scores 100 %');
  const off = perfect.map((p) => ({ t: p.t, val: p.val + 0.5 * (k === 'x' ? 0.5 : 0.25) })); const s = score(off, T); ok(s.pct === 50, T.key + ': off by half the tolerance scores 50 % (got ' + s.pct + ')');
  ok(score(perfect.map((p) => ({ t: p.t, val: p.val + 9 })), T).pct === 0, T.key + ': far off scores 0'); }
{ const s = new Sim(); s.setTask('sketch'); s.setTarget('turn-v'); s.setSketchOf('v'); const T = s.target;
  for (let i = 0; i < Sim.N; i++) { const t = i / (Sim.N - 1) * T.T; s.pen(t, T.motion.at(Math.min(t, T.T - 1e-9)).v, i === 0); } s.penUp(); ok(s.check() && s.result.pct === 100, 'a perfect sketch scores 100 %');
  const u = new Sim(); u.setTask('sketch'); u.pen(0, 0, true); u.pen(3, 0.2); ok(!u.check() && u.result.short, 'a sketch across less than 80 % of the time is not checked'); }
// the ghost of a checked sketch: none before Check or after Clear; a right v–t sketch carries it to where the real cart ends,
// a wrong one (0.2 m/s the whole time) to x0 + 0.2 T; an x–t sketch is followed as drawn; an un-drawn stretch holds it still
{ const s = new Sim(); s.setTask('sketch'); s.setTarget('there-back'); s.setSketchOf('v'); const T = s.target, x0 = T.motion.at(0).x;
  for (let i = 0; i < Sim.N; i++) { const t = i / (Sim.N - 1) * T.T; s.pen(t, T.motion.at(Math.min(t, T.T - 1e-9)).v, i === 0); } s.penUp();
  ok(s.ghostAt(5) === null, 'no ghost before Check'); s.check(); near(s.ghostAt(T.T), T.motion.at(T.T - 1e-9).x, 0.05, 'a right v–t sketch: the ghost ends with the real cart');
  near(s.ghostAt(0), x0, 1e-9, 'the ghost starts where the real cart does'); s.clearSketch(); ok(s.ghostAt(5) === null, 'Clear takes the ghost away');
  s.pen(0, 0.2, true); s.pen(T.T, 0.2); s.penUp(); s.check(); near(s.ghostAt(T.T), x0 + 0.2 * T.T, 1e-6, 'a steady 0.2 m/s sketch: the ghost ends 0.2 T further on');
  s.reset(); ok(s.ghostAt(5) === null, 'Reset takes the ghost away');
  s.pen(0, 0.2, true); s.pen(T.T / 2, 0.2); s.penUp(); s.pen(T.T * 0.6, 0.2, true); s.pen(T.T, 0.2); s.penUp(); s.check();
  near(s.ghostAt(T.T * 0.55), s.ghostAt(T.T / 2 + T.T / (Sim.N - 1)), 1e-9, 'an un-drawn stretch of a v–t sketch: the ghost stands still');
  const u = new Sim(); u.setTask('sketch'); u.setSketchOf('x'); u.pen(0, 1, true); u.pen(u.T, 4); u.penUp(); u.check(); near(u.ghostAt(u.T / 2), 2.5, 1e-6, 'an x–t sketch: the ghost is where it says'); }
// a sketch drawn in two strokes, backwards: filled in between the pointer's positions
{ const s = new Sim(); s.setTask('sketch'); s.pen(10, 0.4, true); s.pen(0, 0, false); s.penUp(); ok(s.sketchCoverage === 1, 'one stroke right to left covers the run'); near(s.sketch[100], 0.2, 1e-9, 'and is filled in straight between'); }

// the driven cart: the throttle moves it at the set velocity; the walls stop it; a drag reads a smoothed velocity
{ const d = new Driver(1); d.cmd = 0.4; for (let i = 0; i < 240; i++) d.step(1 / 240); near(d.x, 1.4, 1e-9, 'throttle 0.4 m/s for 1 s: 0.4 m'); near(d.v, 0.4, 1e-12, 'v reads 0.4 m/s');
  d.keys = 1; for (let i = 0; i < 480; i++) d.step(1 / 240); near(d.cmd, 0.8, 1e-9, 'holding → for 2 s adds 0.4 m/s'); d.keys = 0; d.cmd = -1.5; for (let i = 0; i < 1200; i++) d.step(1 / 240); ok(d.x === TRACK.lo && d.v === 0, 'the end of the track stops it');
  const e = new Driver(2); e.drag = 2; for (let i = 0; i < 480; i++) { e.drag += 0.3 / 240; e.step(1 / 240); } near(e.v, 0.3, 0.005, 'dragging at 0.3 m/s reads 0.3 m/s'); near(e.a, 0, 0.02, 'and a ≈ 0'); }
// a driven run that follows the target exactly scores 100 %
{ const s = new Sim(); s.setTarget('steady-away'); ok(Math.abs(s.driver.x - 0.8) < 1e-12, 'the cart starts where the target does'); s.throttle(0.3); s.play(); for (let i = 0; i < 700; i++) s.tick(1 / 60);
  ok(!s.playing && s.t === 10, 'the run stops at 10 s'); ok(s.result && s.result.pct >= 99, 'driving at exactly 0.3 m/s scores ' + (s.result && s.result.pct) + ' %'); }
// rewind and drive on: the recording after that moment is dropped
{ const s = new Sim(); s.setTarget('steady-away'); s.throttle(0.3); s.play(); for (let i = 0; i < 300; i++) s.tick(1 / 60); s.pause(); const n0 = s.rec.length; s.seek(2); s.play(); ok(s.rec.length < n0 && s.recEnd <= 2 + 1e-9, 'driving on from 2 s drops the rest');
  near(s.driver.x, 0.8 + 0.6, 0.01, 'and the cart is back where it was at 2 s'); }
// turning round: found where v = 0 inside the run
{ const s = new Sim(); s.choose('diagram'); s.setCase('turn'); near(s.turn.t, 2, 1e-12, 'turning round at 2 s'); near(s.turn.x, 4.2, 1e-12, 'at x = 4.2 m'); s.setCase('steady'); ok(!s.turn, 'steady: never turns'); }

// ---- braking cars stop and stay stopped; a car from rest with aₓ ≠ 0 speeds up ----
{ const c = { x0: 10, v0: 12, a: -3 }; near(Car.stop(c), 4, 1e-12, 'stop time t = −v0/a = 4 s'); near(Car.stopX(c), 34, 1e-12, 'stops at x = 10 + 12·4 − ½·3·16 = 34 m');
  const m = Car.motion(c, 10); near(m.at(4).v, 0, 1e-9, 'v = 0 at the stop'); near(m.at(7).v, 0, 1e-12, 'and stays 0'); near(m.at(7).x, 34, 1e-9, 'and stays at 34 m'); near(m.at(7).a, 0, 1e-12, 'a drops to 0 once stopped'); near(m.at(2).a, -3, 1e-12, 'a = −3 m/s² while braking');
  ok(m.jumps.length === 0, 'stopping is not a velocity jump'); const r = Car.motion({ x0: 0, v0: -8, a: 2 }, 10); near(r.at(9).x, -16, 1e-9, 'braking toward −x stops at −16 m too'); near(r.at(9).v, 0, 1e-12, '... and stays');
  ok(!isFinite(Car.stop({ x0: 0, v0: 0, a: 2.5 })), 'from rest with a > 0: never stops (an engine pushes it)'); near(Car.motion({ x0: 0, v0: 0, a: -1.5 }, 10).at(4).v, -6, 1e-12, 'from rest with a < 0: speeds up toward −x');
  ok(!isFinite(Car.stop({ x0: 0, v0: 5, a: 0.5 })), 'speeding up: never stops'); const late = Car.motion({ x0: 0, v0: 30, a: -1 }, 20); near(late.at(20).v, 10, 1e-12, 'a stop after the time shown is not reached'); }
// the presets where nobody brakes meet exactly as before
{ const chase = meet({ x0: 0, v0: 0, a: 2.5 }, { x0: 30, v0: 20, a: 0 }, 20); near(chase.times[0], (20 + Math.sqrt(550)) / 2.5, 1e-9, 'chase unchanged');
  const bus = meet({ x0: 0, v0: 6, a: 0 }, { x0: 20, v0: 0, a: 0.5 }, 25); ok(bus.times.length === 2 && Math.abs(bus.times[0] - 4) < 1e-9 && Math.abs(bus.times[1] - 20) < 1e-9, 'bus unchanged'); ok(bus.eqs.length === 1, 'no braking: one equation for all time'); }
// a braking car is caught after it has stopped: solve the other car's equation against x_stop
{ const A = { x0: 0, v0: 4, a: 0 }, B = { x0: 10, v0: 12, a: -3 }, m = meet(A, B, 20); // B stops at 4 s at 34 m; A reaches 34 m at 8.5 s
  ok(m.times.length === 1, 'caught once, after the stop'); near(m.times[0], 8.5, 1e-9, 'at t = 34/4 = 8.5 s'); near(m.xs[0], 34, 1e-9, 'at x_stop = 34 m');
  const e = m.eqs.find((q) => q.roots.length); ok(e.restB && !e.restA && Math.abs(e.t0 - 4) < 1e-12, 'the equation used is the one after B stops');
  // with constant acceleration B would have reversed and met A earlier: check that is NOT what happens
  const naive = (t) => 10 + 12 * t - 1.5 * t * t - 4 * t; ok(Math.abs(naive(m.times[0])) > 1, 'not the reversing-car answer'); }
// meeting before the stop: the quadratic, as before
{ const A = { x0: 0, v0: 20, a: -2 }, B = { x0: 30, v0: 5, a: 0 }, m = meet(A, B, 20); // A stops at 10 s at 100 m; −t² + 15t − 30 = 0 → t = 2.457 s
  near(m.times[0], (15 - Math.sqrt(105)) / 2, 1e-9, 'meets before A stops: from the quadratic'); ok(m.times.length === 2, 'and B passes the stopped A later'); near(m.times[1], 14, 1e-9, 'B reaches x_stop = 100 m at 14 s'); near(m.xs[1], 100, 1e-9, '... at 100 m'); }
// both stop: they meet only if they stop at the same place
{ const m1 = meet({ x0: 0, v0: 10, a: -2 }, { x0: 40, v0: 4, a: -1 }, 20); ok(!m1.times.length && m1.closest && Math.abs(m1.closest.gap - 23) < 1e-9, 'both stopped apart (25 m vs 48 m): never meet, 23 m apart');
  const m2 = meet({ x0: 0, v0: 10, a: -2 }, { x0: 21, v0: 4, a: -2 }, 20); ok(m2.times.length === 1 && Math.abs(m2.times[0] - 5) < 1e-6 && Math.abs(m2.xs[0] - 25) < 1e-6, 'B stops at 25 m at 2 s; A stops right there at 5 s: they meet once, at rest together (' + JSON.stringify(m2.times) + ')');
  const m3 = meet({ x0: 0, v0: 10, a: -2 }, { x0: 21, v0: 4, a: -4 }, 20); near(m3.times[0], 5 - Math.SQRT2, 1e-9, 'B already stopped at 23 m: A gets there at 5 − √2 s, still braking'); ok(m3.times.length === 1, '... and passes it once'); }
{ const s = new Sim(); s.choose('cars'); s.setCar('B', 'v0', 12); s.setCar('B', 'a', -3); s.setCar('B', 'x0', 10); s.setCar('A', 'v0', 4); s.setCar('A', 'a', 0); s.setCar('A', 'x0', 0);
  const B = s.bodies()[1]; near(B.at(15).x, 34, 1e-9, 'the sim draws the braking car at rest after it stops'); near(B.at(15).a, 0, 1e-12, 'with a = 0'); }

// ---- programs from velocity pieces: straight x–t segments, a = 0 inside pieces, the jumps honest ----
{ const s = new Sim(); s.choose('program'); s.setBuild('v'); const m = s.motion(); near(m.T, 10.5, 1e-12, 'velocity program lasts 4 + 2.5 + 4 s');
  near(m.at(4).x, 12, 1e-9, 'Δx = 3 × 4 = 12 m'); near(m.at(6.5).x, 12, 1e-9, 'standing still: no Δx'); near(m.end.x, 6, 1e-9, 'then −1.5 × 4: ends at 6 m');
  for (const t of [1, 5, 8]) near(m.at(t).a, 0, 1e-12, 'a = 0 inside a piece (t = ' + t + ')'); ok(m.jumps.length === 2, 'two velocity jumps between pieces');
  for (const tj of m.jumps) near(m.at(tj - 1e-7).x, m.at(tj + 1e-7).x, 1e-5, 'x continuous at a jump');
  ok(s.addPiece() && s.pieces[3].v === 0 && s.prog.pieces.length === 3, 'adding a piece adds a velocity piece, leaving the acceleration list alone');
  s.setPiece(0, 'v', 2.5); near(s.motion().at(4).x, 10, 1e-9, 'editing a velocity piece');
  s.setBuild('a'); near(s.motion().end.x, 68.8, 1e-9, 'switching back finds the acceleration program as it was'); }

// ---- toss: free fall, y up, a_y = −g ----
{ const g = 9.8, m = new Motion(1.5, 8.4, [{ a: -g, d: Toss.down(1.5, 8.4, g, 0) }]); near(Toss.peak(1.5, 8.4, g), 1.5 + 8.4 * 8.4 / 19.6, 1e-12, 'peak = y0 + v0²/2g');
  near(m.at(8.4 / g).v, 0, 1e-12, 'v_y = 0 at t = v0/g'); near(m.at(8.4 / g).x, Toss.peak(1.5, 8.4, g), 1e-12, 'and that is the peak'); near(m.end.x, 0, 1e-9, 'down(…, 0) is when it lands');
  near(Toss.down(20, -5, g, 0), (-5 + Math.sqrt(25 + 2 * g * 20)) / g, 1e-12, 'thrown down from 20 m'); ok(isNaN(Toss.down(0, 3, g, 5)), 'never reaches 5 m at 3 m/s');
  for (const t of [0.3, 1.1, 2]) near(m.at(t).a, -g, 1e-12, 'a_y = −g at t = ' + t + ' (up, top, down alike)'); }
// shelf: v0 = √(2gh) reaches the shelf exactly; the ±3 cm tolerance, and the score falling off outside it
for (const [h, g] of [[2.37, 9.8], [4.61, 1.6], [3.18, 3.7], [0.73, 9.8]]) { const v = Toss.shelfV0(h, g), r = Toss.shelf(h, v, g); ok(r.hit && r.pct === 100 && Math.abs(r.err) < 1e-12, 'shelf ' + h + ' m, g ' + g + ': v0 = √(2gh) hits dead on');
  near(r.at, v / g, 1e-12, '... its top is at t = v0/g'); const m = new Motion(Toss.HAND, v, [{ a: -g, d: 2 * v / g }]); near(m.at(v / g).x - Toss.HAND, h, 1e-12, '... the motion agrees'); }
{ const h = 2.37, g = 9.8, at = (dy) => Math.sqrt(2 * g * (h + dy)); ok(Toss.shelf(h, at(0.029), g).hit, '2.9 cm high: a hit'); ok(Toss.shelf(h, at(-0.029), g).hit, '2.9 cm low: a hit');
  const miss = Toss.shelf(h, at(0.031), g); ok(!miss.hit && miss.pct === 90, '3.1 cm high: a miss, 90 % (' + miss.pct + ')'); ok(Toss.shelf(h, at(-0.5), g).pct === 0, '50 cm low: 0 %');
  const mid = Toss.shelf(h, at(0.165), g); ok(!mid.hit && mid.pct === 45, 'half way out to 30 cm: 45 % (' + mid.pct + ')'); }
// meet: they meet at t = H/v0 whatever g is; the height H − ½g t²; ±5 cm; B too slow never reaches A before A lands
for (const g of [9.8, 1.6, 3.7]) { const H = 23.6, v = 13.7, t = Toss.meetT(H, v), A = new Motion(H, 0, [{ a: -g, d: 9 }]), B = new Motion(0, v, [{ a: -g, d: 9 }]);
  near(A.at(t).x, B.at(t).x, 1e-9, 'g ' + g + ': A and B at the same height at t = H/v0'); near(A.at(t).x, Toss.meetY(H, v, g), 1e-9, '... at H − ½g(H/v0)²'); }
{ const H = 23.6, h = 9.42, g = 9.8, v = Toss.meetV0(H, h, g), r = Toss.meet(H, h, v, g); ok(r.hit && Math.abs(r.y - h) < 1e-9, 'meetV0 makes them meet at the mark');
  ok(Toss.meet(H, h, H / (Math.sqrt(2 * (H - h - 0.048) / g)), g).hit, '4.8 cm high: a hit'); ok(!Toss.meet(H, h, H / (Math.sqrt(2 * (H - h + 0.052) / g)), g).hit, '5.2 cm low: a miss');
  const slow = Toss.meet(H, h, 0.95 * Math.sqrt(g * H / 2), g); ok(slow.never && !slow.hit && slow.pct === 0, 'B slower than √(gH/2): never meets A in the air');
  ok(!Toss.meet(H, h, 1.05 * Math.sqrt(g * H / 2), g).never, 'just faster: they meet (low down)'); near(Toss.meetT(H, v), H / v, 0, 't = H/v0'); }
// planet: within 3 %
{ ok(Toss.planet(7.37, 7.37 * 1.029).hit, '2.9 % high: correct'); ok(Toss.planet(7.37, 7.37 * 0.971).hit, '2.9 % low: correct'); ok(!Toss.planet(7.37, 7.37 * 1.035).hit, '3.5 % high: not'); ok(!Toss.planet(7.37, 9.8).hit, 'Earth’s g: not'); }
// random targets: reproducible from the seed, different seeds differ, never suspiciously round
{ for (const game of ['shelf', 'meet', 'planet']) { const a = Toss.target(game, 4242, 9.8), b = Toss.target(game, 4242, 9.8); ok(JSON.stringify(a) === JSON.stringify(b), game + ': the same seed, the same target');
    const seen = new Set(); for (let s = 1; s <= 300; s++) seen.add(JSON.stringify(Toss.target(game, s, 9.8))); ok(seen.size > 150, game + ': 300 seeds give ' + seen.size + ' different targets'); }
  let bad = []; for (let s = 1; s <= 400; s++) for (const g of [9.8, 1.6, 3.7]) {
    const sh = Toss.target('shelf', s, g); if (Toss.even(sh.h, 1) || sh.h < 1.2 || sh.h > 6 || Toss.near1(Toss.shelfV0(sh.h, g))) bad.push(['shelf', s, g, sh]);
    const me = Toss.target('meet', s, g); if (Toss.even(me.H, 0) || Toss.even(me.h, 1) || !(me.h > 0.2 * me.H && me.h < 0.8 * me.H) || Toss.near1(Toss.meetV0(me.H, me.h, g))) bad.push(['meet', s, g, me]); }
  for (let s = 1; s <= 400; s++) { const p = Toss.target('planet', s, 9.8); if (!(p.g > 2 && p.g < 25) || Toss.even(p.g, 1) || Math.abs(p.g - 10) < 0.3 || Math.abs(p.g - 1) < 0.3 || Toss.even(p.v0, 0) || p.v0 <= 0) bad.push(['planet', s, p]); }
  ok(!bad.length, 'targets: none round, all in range ' + JSON.stringify(bad.slice(0, 3)));
  const w = Toss.target('meet', 7, 9.8, { h: 11.37 }); ok(w.h === 11.37 && w.H > 11.37, 'meet: a fixed h gets a roof above it (' + w.H + ')'); ok(Toss.target('shelf', 7, 9.8, { h: 3 }).h === 3, 'shelf: a fixed h is used as given'); }
// the game in the Sim: nothing moves before the first toss; the first toss is scored, the rest practice; a new target starts again
{ const s = new Sim(); s.choose('toss'); s.toss.seed = 99; s.setGame('shelf'); const h = s.toss.tgt.h; ok(s.waiting && !s.toss.launch, 'shelf: waiting for a toss');
  s.setGuess('abc'); ok(!s.tossIt() && /Type/.test(s.toss.msg), 'not a number: asks for one'); s.setGuess('-3'); ok(!s.tossIt() && /upward/.test(s.toss.msg), 'negative: asks for upward');
  const v = Toss.shelfV0(h, 9.8); s.setGuess(String(v)); ok(s.tossIt() && s.playing, 'a toss runs'); ok(s.toss.scored && !s.toss.scored.seen, 'the scored result waits until the ball gets to the top');
  for (let i = 0; i < 600 && s.playing; i++) s.tick(1 / 60); ok(s.toss.scored.seen && s.toss.scored.hit && s.toss.tally.n === 1 && s.toss.tally.hits === 1, 'the analytic v0 is a scored hit');
  near(s.T, 2 * v / 9.8, 1e-9, 'caught back in the hand at 2v0/g'); near(s.bodies()[0].at(s.T).x, Toss.HAND, 1e-9, '... at hand height');
  s.setGuess(String(v + 1)); s.tossIt(); for (let i = 0; i < 600 && s.playing; i++) s.tick(1 / 60); ok(s.toss.scored.hit && s.toss.last && !s.toss.last.hit && s.toss.tally.n === 1, 'a second toss is practice: the score stands');
  s.newTarget(); ok(s.toss.seed === 100 && !s.toss.scored && !s.toss.launch && s.waiting && s.toss.tgt.h !== h, 'New target: the next seed, a fresh scored try');
  s.setGuess('3'); s.tossIt(); s.setG(1.6); ok(!s.toss.scored && s.waiting && s.toss.tally.n === 2, 'changing g: a new problem (the earlier try still counted)'); }
{ const s = new Sim(); s.choose('toss'); s.setGame('meet', { H: 23.6, h: 9.42 }); const v = Toss.meetV0(23.6, 9.42, 9.8); s.setGuess(String(v)); s.tossIt();
  const [A, B] = s.bodies(); near(A.at(23.6 / v).x, 9.42, 1e-9, 'meet in the Sim: A at the mark at H/v0'); near(B.at(23.6 / v).x, 9.42, 1e-9, '... and B'); near(s.T, Toss.dropT(23.6, 9.8), 1e-12, 'the run ends when A lands');
  s.seek(23.6 / v + 0.01); ok(s.toss.scored.seen && s.toss.scored.hit, 'scrubbing past the meeting shows the scored hit');
  const t = new Sim(); t.choose('toss'); t.setGame('meet', { H: 23.6, h: 9.42 }); t.setGuess('8'); t.tossIt(); const Bt = t.bodies()[1]; ok(t.toss.scored.never, 'B at 8 m/s never meets A');
  near(Bt.at(t.T).x, 0, 1e-9, 'B lands first and lies on the ground'); near(Bt.at(t.T).v, 0, 1e-12, '... at rest'); }
{ const s = new Sim(); s.choose('toss'); s.setGame('planet'); const P = s.toss.tgt; ok(s.hideA && !s.waiting && s.toss.launch, 'planet: a toss to watch, a_y hidden'); ok(s.snapshot().g == null && s.snapshot().bodies.every((b) => !('ay' in b)), 'planet: the page reports no g or a_y');
  near(s.bodies()[0].at(0.3).a, -P.g, 1e-12, 'the planet’s a_y is its −g'); near(s.T, Toss.down(Toss.HAND, P.v0, P.g, 0), 1e-12, 'from the hand to the ground');
  s.setGuess(String(P.g * 1.02)); ok(s.tossIt() && s.toss.scored.hit && !s.hideA, 'an answer 2 % off is correct, and a_y shows'); ok(s.snapshot().g === P.g, 'then g is reported'); }
{ const s = new Sim(); s.choose('toss'); s.setFree('y0', 0); s.setFree('v0', -2); ok(s.tossRun().still, 'free: on the ground, thrown down: it stays put'); s.setFree('v0', 9.3); near(s.T, 2 * 9.3 / 9.8, 1e-12, 'free from the ground: in the air 2v0/g');
  s.setFree('v0', 99); ok(s.toss.v0 === 30, 'free: the launch velocity is clamped'); }

// ---- launch: projectiles, x across and y up; v_x never changes, a_y = −g ----
{ const g = 9.8, c = Proj.comps(15, 37); near(c.vx, 15 * Math.cos(37 * Math.PI / 180), 1e-12, 'v0x = v0 cos θ'); near(c.vy, 15 * Math.sin(37 * Math.PI / 180), 1e-12, 'v0y = v0 sin θ');
  const p = Proj.polar(c.vx, c.vy); near(p.v, 15, 1e-9, 'back from the parts: the speed'); near(p.deg, 37, 1e-9, '... and the angle');
  const s = new Sim(); s.choose('launch'); ok(s.mode === 'launch' && s.launch.game === 'free' && !s.waiting && s.show.dots, 'launch: loads the free launch, strobe dots on');
  s.lnFree('H', 12.5); s.lnFree('speed', 14); s.lnFree('angle', 30); const b = s.bodies()[0], q = Proj.comps(14, 30);
  near(b.vx, q.vx, 1e-5, 'free: v0x from speed and angle'); near(s.T, Proj.land(12.5, q.vy, g), 1e-5, 'free: in the air until y = 0'); near(b.at(s.T).y, 0, 1e-6, '... where it is on the ground');
  let x = 0, y = 12.5, vy = b.vy; const h = 1e-4; for (let t = 0; t < 1.5 - 1e-12; t += h) { x += b.vx * h; y += vy * h - 0.5 * g * h * h; vy -= g * h; }
  near(b.at(1.5).x, x, 1e-6, 'x(1.5 s) by formula = integrated'); near(b.at(1.5).y, y, 1e-6, 'y(1.5 s) by formula = integrated'); near(b.at(1.5).vy, vy, 1e-9, 'v_y(1.5 s) too');
  for (const t of [0.1, 0.9, 1.7, s.T]) { ok(b.at(t).vx === b.vx, 'v_x never changes (t = ' + t.toFixed(2) + ')'); ok(b.at(t).ax === 0 && b.at(t).ay === -g, 'a_x = 0 and a_y = −g (t = ' + t.toFixed(2) + ')'); }
  near(b.at(0.6).x - b.at(0.3).x, b.at(1.9).x - b.at(1.6).x, 1e-12, 'equal times: equal steps across'); ok(Math.abs((b.at(0.6).y - b.at(0.3).y) - (b.at(1.9).y - b.at(1.6).y)) > 1, '... but not up and down');
  near(Proj.top(12.5, q.vy, g), 12.5 + q.vy * q.vy / (2 * g), 1e-9, 'the top: y0 + v0y²/2g');
  s.lnFree('vx', 9.3); near(s.launch.speed, Math.hypot(9.3, s.launch.vy), 1e-5, 'typing v0x: the speed follows'); near(s.launch.angle, Math.atan2(s.launch.vy, 9.3) * 180 / Math.PI, 1e-5, '... and the angle');
  s.lnFree('angle', 45); near(s.launch.vx, s.launch.vy, 1e-5, 'typing 45°: v0x = v0y'); s.lnFree('speed', 99); ok(s.launch.speed === 40, 'the speed is clamped');
  s.lnFree('H', 0); s.lnFree('angle', -20); ok(s.lnRun().still, 'on the ground, aimed down: it stays put'); }
// off the cliff: v = D / √(2H/g) lands dead centre; the time comes from the fall alone; ±20 cm
for (const [H, D, g] of [[12.4, 17.36, 9.8], [23.7, 9.41, 1.6], [7.3, 21.08, 3.7]]) { const v = Proj.cliffV(H, D, g), r = Proj.cliff(H, D, v, g), t = Math.sqrt(2 * H / g);
  ok(r.hit && r.pct === 100 && Math.abs(r.err) < 1e-9, 'cliff ' + H + ' m, ' + D + ' m, g ' + g + ': v = D/√(2H/g) lands dead centre'); near(r.at, t, 1e-12, '... after √(2H/g)');
  near(Proj.cliff(H, D, 1.7 * v, g).at, t, 1e-12, 'a faster launch: the same time in the air'); near(t * v, D, 1e-9, 'D = v_x t');
  ok(Proj.cliff(H, D, (D + 0.19) / t, g).hit, '19 cm past: a hit'); ok(Proj.cliff(H, D, (D - 0.19) / t, g).hit, '19 cm short: a hit');
  const m = Proj.cliff(H, D, (D + 0.21) / t, g); ok(!m.hit && m.pct >= 85 && m.pct < 100, '21 cm past: a miss (' + m.pct + ' %)'); ok(Proj.cliff(H, D, (D - 2.5) / t, g).pct === 0, '2.5 m short: 0 %'); }
// hit the target on the ground: the range; up and down take the same time; the complementary angle lands there too
{ const D = 12.47, deg = 37, g = 9.8, v = Proj.rangeV(D, deg, g), r = Proj.ground(D, deg, v, g), c = Proj.comps(v, deg); ok(r.hit && Math.abs(r.x - D) < 1e-9, 'ground: v = √(gD / sin 2θ) lands dead centre');
  near(r.at, 2 * c.vy / g, 1e-12, '... after 2v0y/g'); near(c.vx * r.at, D, 1e-9, 'D = v0x × time in the air'); near(Proj.ground(D, 90 - deg, v, g).x, D, 1e-9, '53° at the same speed lands there too');
  const at = (d) => Proj.ground(D, deg, Proj.rangeV(D + d, deg, g), g); ok(at(0.19).hit && at(-0.19).hit, '±19 cm: hits'); ok(!at(0.21).hit && !at(-0.21).hit, '±21 cm: misses'); }
// a basket on a wall: through (D, h) on the way down; the edges; too slow comes down short
{ const D = 9.31, h = 4.37, deg = 58, g = 9.8, v = Proj.wallV(D, h, deg, g), r = Proj.wall(D, h, deg, v, g), c = Proj.comps(v, deg), t = D / c.vx;
  ok(r.hit && Math.abs(r.y - h) < 1e-9, 'wall: wallV reaches the wall at the basket'); near(c.vy * t - 0.5 * g * t * t, h, 1e-9, '... y = h at t = D/v0x'); ok(c.vy - g * t < 0, '... on its way down');
  const at = (d) => Proj.wall(D, h, deg, Proj.wallV(D, h + d, deg, g), g); ok(at(0.19).hit && at(-0.19).hit, '±19 cm: hits'); ok(!at(0.21).hit && !at(-0.21).hit, '±21 cm: misses');
  const sh = Proj.wall(D, h, deg, 0.6 * v, g); ok(sh.short && !sh.hit && sh.pct === 0 && sh.x < D, 'too slow: comes down short of the wall'); ok(isNaN(Proj.wallV(3, 9, 40, g)), 'a basket out of reach has no answer'); }
// which lands first: only the vertical motion decides
{ const T = { H: 16.4, W: 2, L: { v: 0, deg: 0 }, R: { v: 6.3, deg: 0 } }, r = Proj.race(T, 9.8); ok(r.answer === 'same', 'dropped and launched horizontally: together'); near(r.tL, Math.sqrt(2 * 16.4 / 9.8), 1e-12, '... after √(2H/g)');
  ok(Proj.race({ ...T, L: { v: 2.1, deg: 0 }, R: { v: 8.6, deg: 0 } }, 9.8).answer === 'same', 'two horizontal speeds: together');
  ok(Proj.race({ ...T, R: { v: 6.3, deg: 18 } }, 1.6).answer === 'L', 'aimed a little up: the other one lands first'); ok(Proj.race({ ...T, L: { v: 4.4, deg: -14 } }, 3.7).answer === 'L', 'aimed a little down: it lands first');
  const a = Proj.ball('L', { v: 3, deg: 0 }, 2), bb = Proj.ball('R', { v: 3, deg: 0 }, 2); ok(a.vx === -3 && a.x0 === 0 && bb.vx === 3 && bb.x0 === 2, 'the left ball goes left, the right one right'); }
// random targets: the same seed, the same target; never round; the answer worked to 3 significant figures hits; no answer is 1 or whole
{ const games = [['cliff'], ['target', 'ground'], ['target', 'wall'], ['race']];
  for (const [game, kind] of games) { const a = Proj.target(game, 4242, 9.8, null, kind), b = Proj.target(game, 4242, 9.8, null, kind); ok(a && JSON.stringify(a) === JSON.stringify(b), game + ' ' + (kind || '') + ': the same seed, the same target');
    const seen = new Set(); for (let s = 1; s <= 300; s++) seen.add(JSON.stringify(Proj.target(game, s, 9.8, null, kind))); ok(seen.size > 150, game + ': 300 seeds give ' + seen.size + ' different targets'); }
  const bad = [], E = Toss.even, n1 = Toss.near1, answers = { same: 0, L: 0, R: 0 };
  for (let s = 1; s <= 400; s++) for (const g of [9.8, 1.6, 3.7]) {
    const c = Proj.target('cliff', s, g); if (!c || E(c.H, 0) || E(c.D, 1) || !Proj.fair('cliff', c, g) || n1(Proj.cliffV(c.H, c.D, g)) || n1(Proj.fallT(c.H, g))) bad.push(['cliff', s, g, c]);
    const t = Proj.target('target', s, g, null, 'ground'); if (!t || t.angle % 5 === 0 || E(t.D, 1) || !Proj.fair('target', t, g) || n1(Proj.rangeV(t.D, t.angle, g))) bad.push(['ground', s, g, t]);
    const w = Proj.target('target', s, g, null, 'wall'); if (!w) bad.push(['wall', s, g]); else { const v = Proj.wallV(w.D, w.h, w.angle, g), cc = Proj.comps(v, w.angle), tt = w.D / cc.vx;
      if (w.angle % 5 === 0 || E(w.D, 1) || E(w.h, 1) || !Proj.fair('target', w, g) || n1(v) || !(cc.vy - g * tt < 0) || !(v < 40)) bad.push(['wall', s, g, w]); }
    const r = Proj.target('race', s, g); if (!r) { bad.push(['race', s, g]); continue; } const rr = Proj.race(r, g); answers[rr.answer]++;
    if (E(r.H, 0) || (rr.answer !== 'same' && Math.abs(rr.tL - rr.tR) < 0.25) || [r.L, r.R].some((q) => q.v > 0 && E(q.v, 0))) bad.push(['race', s, g, r]); }
  ok(!bad.length, 'targets: none round, all fair, none come out at 1 ' + JSON.stringify(bad.slice(0, 3)));
  ok(answers.same > answers.L + answers.R && answers.L > 50 && answers.R > 50, 'races: mostly together, but each side lands first sometimes ' + JSON.stringify(answers));
  const f = Proj.target('cliff', 9, 9.8, { H: 14.37 }); ok(f.H === 14.37 && Proj.fair('cliff', f, 9.8), 'cliff: a fixed H gets a fair random D');
  const w = Proj.target('target', 9, 9.8, { angle: 53, D: 8.4 }, 'wall'); ok(w.angle === 53 && w.D === 8.4 && w.h > 1 && w.h < 8.4 * Math.tan(53 * Math.PI / 180), 'wall: a fixed angle and D get a basket in reach (' + w.h + ')');
  ok(Proj.target('target', 9, 9.8, { angle: 30, D: 8, h: 20 }, 'wall') === null, 'wall: a basket out of reach is refused');
  const rc = Proj.target('race', 9, 9.8, { speed: 5.5 }); ok(rc.L.v === 0 && rc.R.v === 5.5 && rc.R.deg === 0, 'race: a fixed speed: the left one dropped, the right one at that speed'); }
// the game in the Sim: the ball waits until the first launch; that one is scored, the rest practice; New target starts again
{ const s = new Sim(); s.choose('launch'); s.launch.seed = 99; s.lnGame('cliff'); const T = s.launch.tgt; ok(s.waiting && s.lnRun().bodies[0].rest && !s.launch.launch, 'cliff: the ball waits in the launcher');
  s.lnGuess('abc'); ok(!s.lnGo() && /Type/.test(s.launch.msg), 'not a number: asks for one'); s.lnGuess('−3'); ok(!s.lnGo() && /positive/.test(s.launch.msg), 'negative (typed with a real minus): asks for a positive speed');
  const v = Proj.cliffV(T.H, T.D, 9.8); s.lnGuess(String(v)); ok(s.lnGo() && s.playing && !s.waiting, 'a launch runs'); ok(s.launch.scored && !s.launch.scored.seen, 'the scored result waits until the ball lands');
  for (let i = 0; i < 900 && s.playing; i++) s.tick(1 / 60); ok(s.launch.scored.seen && s.launch.scored.hit && s.launch.tally.n === 1 && s.launch.tally.hits === 1, 'the analytic speed is a scored hit');
  near(s.T, Proj.fallT(T.H, 9.8), 1e-12, 'in the air √(2H/g)'); const b = s.bodies()[0]; near(b.at(s.T).x, T.D, 1e-9, '... and lands at D'); near(b.at(s.T).y, 0, 1e-9, '... on the ground');
  s.lnGuess(String(v + 2)); s.lnGo(); for (let i = 0; i < 900 && s.playing; i++) s.tick(1 / 60); ok(s.launch.scored.hit && s.launch.last && !s.launch.last.hit && s.launch.tally.n === 1, 'a second launch is practice: the score stands');
  s.lnNew(); ok(s.launch.seed === 100 && !s.launch.scored && s.waiting && JSON.stringify(s.launch.tgt) !== JSON.stringify(T), 'New target: the next seed, a fresh scored try');
  s.lnGuess('9'); s.lnGo(); s.lnG(1.6); ok(!s.launch.scored && s.waiting && s.launch.tally.n === 2, 'changing g: a new problem (the earlier try still counted)'); }
{ const s = new Sim(); s.choose('launch'); s.lnGame('target', { D: 12.47, angle: 37 }); ok(s.launch.tgt.kind === 'ground', 'target: a bucket on the ground by default'); const v = Proj.rangeV(12.47, 37, 9.8); s.lnGuess(String(v)); s.lnGo();
  const b = s.bodies()[0]; near(b.at(s.T).x, 12.47, 1e-9, 'target: lands at D'); near(b.x0, 0, 0, '... from the launcher at x = 0'); near(b.y0, 0, 0, '... on the ground'); s.seek(s.T); ok(s.launch.scored.seen && s.launch.scored.hit, 'scrubbing to the landing shows the scored hit');
  s.lnKind('wall'); ok(s.launch.tgt.kind === 'wall' && s.waiting && !s.launch.scored, 'Basket on a wall: a new target, waiting'); const W = s.launch.tgt, vw = Proj.wallV(W.D, W.h, W.angle, 9.8); s.lnGuess(String(vw)); s.lnGo();
  near(s.T, W.D / Proj.comps(vw, W.angle).vx, 1e-9, 'wall: the flight ends at the wall'); near(s.bodies()[0].at(s.T).y, W.h, 1e-9, '... at the basket'); s.seek(s.T); ok(s.launch.scored.hit, '... a hit');
  s.lnNew(); s.lnGuess(String(0.5 * Proj.wallV(s.launch.tgt.D, s.launch.tgt.h, s.launch.tgt.angle, 9.8))); s.lnGo(); s.seek(s.T); ok(s.launch.scored.short && !s.launch.scored.hit && Math.abs(s.bodies()[0].at(s.T).y) < 1e-9, 'too slow: it lands short of the wall'); }
{ const s = new Sim(); s.choose('launch'); s.lnGame('race', { H: 16.4, speed: 6.3 }); ok(s.waiting && s.bodies().length === 2 && s.bodies().every((b) => b.rest), 'race: two balls wait on the tower');
  ok(!s.lnGo() && /Choose/.test(s.launch.msg), 'Go without an answer: asks for one'); s.lnPick('L'); ok(s.lnGo() && s.playing, 'Go'); for (let i = 0; i < 900 && s.playing; i++) s.tick(1 / 60);
  ok(s.launch.scored.seen && !s.launch.scored.hit && s.launch.scored.answer === 'same' && s.launch.tally.n === 1 && s.launch.tally.hits === 0, '"left first" is scored wrong: they land together');
  const [A, B] = s.bodies(); for (const t of [0.4, 1, 1.5]) near(A.at(t).y, B.at(t).y, 1e-12, 'the same height at t = ' + t); ok(A.at(1).x === 0 && B.at(1).x > 2, 'one falls straight down, the other moves across');
  s.lnPick('same'); s.lnGo(); for (let i = 0; i < 900 && s.playing; i++) s.tick(1 / 60); ok(s.launch.last.hit && !s.launch.scored.hit, 'then "together" is practice: right, but the score stands'); }
// (a bug found by playing: Meet in the air gave targets where the right answer, worked to 3 significant figures, missed:
// H = 20.8 m, h = 5.22 m needs v0 = 11.665 m/s, and 11.7 m/s meets 9.4 cm high) every random target is fair
{ let bad = 0, n = 0; for (const g of [9.8, 1.6, 3.7, 24.5]) for (let seed = 1; seed <= 300; seed++) { for (const game of ['shelf', 'meet']) { const T = Toss.target(game, seed, g); if (!T) continue; n++;
      const v = Number((game === 'shelf' ? Toss.shelfV0(T.h, g) : Toss.meetV0(T.H, T.h, g)).toPrecision(3)); if (!(game === 'shelf' ? Toss.shelf(T.h, v, g) : Toss.meet(T.H, T.h, v, g)).hit) bad++; } }
  ok(n > 2000 && bad === 0, 'toss targets: the answer to 3 significant figures always hits (' + bad + ' of ' + n + ' missed)');
  const T = Toss.target('meet', 5, 9.8, { H: 20.8 }); ok(T && T.H === 20.8 && Toss.meet(T.H, T.h, Number(Toss.meetV0(T.H, T.h, 9.8).toPrecision(3)), 9.8).hit, 'a roof height from the link still gets a fair meeting height'); }
done('kin');
