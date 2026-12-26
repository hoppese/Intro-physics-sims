// The lever (Seth, 2026-12-26): the Throttle and the Pedal are one lever centered on zero. Let go, it springs back to zero
// (the new default); a click on its scale, Shift or Hold as it is let go, and the arrow keys hold a value; "Stays" (lever=stay)
// is the behavior before that day. Also the page's own part: the pointer and the keys (80-component.js, with a fake page).
const fs = require('fs'), path = require('path');
const { Sim, Driver, Panel, Link, BenchParams, BenchSetup, BenchTask, BenchSummary, TARGETS, target, ok, near, done, A11y } = require('./load.js');
const run = (s, sec) => { for (let i = 0; i < Math.round(sec * 60); i++) s.tick(1 / 60); };
const app = (sim, bench) => ({ sim, bench: bench || null, state: {}, big: false, run: (fn) => () => fn(), leverRun: (fn) => fn(), refresh() {}, setState() {} });
const all = (s, t) => new Panel(app(s, t)).all();
const cont = (s) => { let worst = 0; for (let i = 1; i < s.rec.length; i++) worst = Math.max(worst, Math.abs(s.rec[i].x - s.rec[i - 1].x) - Driver.VMAX * (s.rec[i].t - s.rec[i - 1].t)); return worst; };

// ---- springs back: the new default ----
{ const s = new Sim(); s.setTarget('there-back'); ok(s.lever === 'spring' && s.springy && s.hasLever && !s.held, 'a new bench springs back, and starts at zero');
  s.play(); ok(s.leverPush(0.813) && s.driver.cmd === 0.8, 'pushed to 0.813: 0.8 m/s (0.05 steps)'); run(s, 1); near(s.driver.v, 0.8, 1e-12, 'pushed: a steady velocity'); ok(!s.held, 'a pushed lever is not a held one');
  const x0 = s.driver.x, t0 = s.t; s.leverLetGo(false); ok(!s.held && s.driver.back, 'let go: on its way back'); run(s, 0.3);
  ok(s.driver.cmd === 0 && s.driver.v === 0 && !s.driver.back, 'at zero, and exactly zero'); near(s.driver.x - x0, 0.8 * Driver.RETURN / 2, 0.008, 'it rolls on half of v × 0.1 s while it stops');
  const R = s.rec.filter((r) => r.t > t0 + 1e-9 && r.t < t0 + Driver.RETURN); ok(R.length >= 5 && R.every((r, i) => !i || r.v < R[i - 1].v), 'vₓ falls smoothly to zero over ' + R.length + ' samples (no jump)');
  ok(cont(s) < 1e-9, 'x–t is continuous'); const flat = s.driver.x; run(s, 1); ok(s.driver.x === flat, 'then x–t is flat'); }
// the turnaround is one motion through zero
{ const s = new Sim(); s.setTarget('there-back'); s.play(); for (let v = 0.6; v >= -0.6; v -= 0.05) { s.leverPush(v); s.tick(1 / 60); } ok(s.driver.cmd === -0.6 && s.rec.some((r) => r.v === 0), 'from +0.6 to −0.6 through zero, without letting go'); }
// range and rubbish
{ const s = new Sim(); s.setTarget('there-back'); s.leverPush(99); ok(s.driver.cmd === 1.5, 'never past +1.5 m/s'); s.leverPush(-99); ok(s.driver.cmd === -1.5, 'nor −1.5'); s.leverPush(NaN); ok(s.driver.cmd === 0, 'nonsense is zero'); s.leverPush(-0.375); ok(s.driver.cmd === -0.4 && s.snapLever(0.375) === 0.4, 'halfway between two steps: the same on both sides'); s.leverPush(-0.01); ok(Object.is(s.driver.cmd, 0), 'an exact zero, not −0'); }
// before the run: a held value waits for ▶ Run; a push let go does not
{ const s = new Sim(); s.setTarget('there-back'); s.leverPush(0.5); s.leverLetGo(false); ok(s.driver.cmd === 0 && !s.driver.back, 'let go while the clock stands: zero at once');
  s.leverHold(0.35); ok(s.held, 'held'); s.play(); run(s, 2); near(s.driver.x, target('there-back').motion.at(0).x + 0.7, 1e-9, 'held 0.35 m/s before ▶ Run: the cart leaves at t = 0'); }

// ---- holding ----
{ const s = new Sim(); s.setTarget('there-back'); s.play(); s.leverPush(0.4); s.leverLetGo(true); ok(s.held && s.driver.cmd === 0.4, 'let go with Shift: held'); run(s, 1); near(s.driver.v, 0.4, 1e-12, 'and steady');
  s.leverPush(0.7); ok(!s.held, 'a new push ends the hold'); s.leverLetGo(false); run(s, 0.3); ok(s.driver.cmd === 0 && !s.held, 'and it springs back'); s.leverHold(-0.25); ok(s.held && s.driver.cmd === -0.25, 'a click on the scale holds −0.25 m/s');
  s.leverHold(0); run(s, 0.3); ok(!s.held && s.driver.cmd === 0, 'a click on zero lets it go');
  s.toggleHold(); s.leverPush(0.3); s.leverLetGo(s.holdOn); ok(s.held && s.holdOn, 'the Hold button: held as it is let go'); s.toggleHold(); run(s, 0.3); ok(!s.holdOn && s.driver.cmd === 0, 'Hold off: the held value is let go too');
  s.leverHold(0.5); s.toggleHold(); run(s, 0.3); ok(!s.holdOn && s.driver.cmd === 0, 'Hold is lit for a value held from the scale, and pressing it lets that go'); }
// stepping
{ const s = new Sim(); s.setTarget('there-back'); s.play(); s.leverNudge(1); s.leverNudge(1); s.leverNudge(1); ok(s.driver.cmd === 0.15 && s.held, 'three steps from zero: +0.15, held'); for (let i = 0; i < 6; i++) s.leverNudge(-1); ok(s.driver.cmd === -0.15, 'six back: −0.15, through zero');
  for (let i = 0; i < 50; i++) s.leverNudge(-1); ok(s.driver.cmd === -1.5, 'stepping stops at the end'); s.leverPush(-1); s.leverLetGo(false); s.tick(1 / 60); s.leverNudge(1); ok(s.driver.cmd === 0.05 && s.held, 'a step while it springs back counts from zero'); }
// the track's end lets a held value go; the run's end too, and what is set after it is kept for the next run
{ const s = new Sim(); s.setTarget('there-back'); s.leverHold(1.5); s.play(); run(s, 5); ok(s.driver.cmd === 0 && !s.held, 'stopped by the end of the track: no longer held'); s.leverHold(-0.2); run(s, 6);
  ok(s.result && s.driver.cmd === 0 && !s.held, 'the run is over: the lever is at zero'); s.leverHold(0.6); s.play(); ok(s.t === 0 && s.driver.cmd === 0.6 && s.rec.length === 0, 'set after the run: kept for the next ▶ Run');
  run(s, 1); s.reset(); ok(s.driver.cmd === 0, '↺: back to zero'); }
// driving on from a moment scrubbed back to: the velocity the cart had there, held; or the lever as it has been set since
{ const mk = () => { const s = new Sim(); s.setTarget('there-back'); s.leverHold(0.5); s.play(); run(s, 2); s.leverHold(-0.3); run(s, 2); s.pause(); s.seek(1); return s; };
  const a = mk(); a.play(); ok(a.driver.cmd === 0.5 && a.held, 'driving on from t = 1 s: the 0.5 m/s of that moment, held'); const b = mk(); b.leverHold(-0.1); b.play(); ok(b.driver.cmd === -0.1, 'set since: that'); const c = mk(); c.leverZero(); c.play(); ok(c.driver.cmd === 0, 'or zero'); }

// ---- the pedal is the same lever ----
{ const s = new Sim(); s.setTarget('turn-v'); s.play(); s.leverPush(-0.2); run(s, 1); const v = s.driver.v; s.leverLetGo(false); ok(s.driver.pedal === 0, 'let go: aₓ = 0'); run(s, 1); near(s.driver.v, v, 1e-12, 'and the cart keeps its velocity');
  s.leverHold(-0.1); ok(s.held && s.driver.pedal === -0.1, 'held at −0.10 m/s²'); s.reset(); ok(s.held, 'a held pedal keeps its setting through ↺, as before'); s.leverPush(7); ok(s.driver.pedal === 1, 'never past 1 m/s²'); s.leverLetGo(false); s.setSteer('v'); ok(!s.held && s.driver.cmd === 0, 'the other lever starts at zero');
  s.setSteer('x'); ok(!s.hasLever && !s.leverPush(1) && !s.leverHold(1), 'no lever when the cart is dragged'); }

// ---- stays: as it was ----
{ const s = new Sim(); s.setTarget('there-back'); ok(s.setLever('stay') && !s.springy, 'Stays'); s.play(); s.leverPush(0.5); s.leverLetGo(false); run(s, 1); ok(s.driver.cmd === 0.5 && !s.held, 'it stays where it is put, and nothing is called held'); s.leverZero(); ok(s.driver.cmd === 0, 'Stop'); ok(!s.setLever('x'), 'nonsense refused'); }

// ---- the address, the share link, a task, a sprint ----
{ const s = new Sim(); Link.apply(s, '?activity=match&task=drive&target=there-back&drive=v&lever=stay'); ok(s.lever === 'stay', 'lever=stay'); const u = new Sim(); Link.apply(u, Link.url(s).replace(/^[^?]*/, '')); ok(u.lever === 'stay', 'the share link keeps it');
  s.setLever('spring'); ok(!/lever/.test(Link.url(s)), 'and leaves the default out'); const w = new Sim(); Link.apply(w, '?activity=match&lever=wobbly'); ok(w.lever === 'spring', 'nonsense: springs back');
  const t0 = new Sim(); Link.apply(t0, '?task=1&lever=stay'); const t = new BenchTask(t0, BenchParams.read('?task=1&setup=' + BenchSetup.encode({ activity: 'match', match: { task: 'drive', target: 'there-back', drive: 'v' } }))); ok(t0.lever === 'stay', 'also in a task');
  t0.setLever('spring'); t0.leverHold(0.3); t.guard(); const q = BenchSummary.of(t0, t); ok(t0.lever === 'spring' && t0.driver.cmd === 0.3 && q.changed.count === 0 && t.refusals === 0, 'the student may switch it: no change to the task'); const p = all(t0, t); ok(p.hasLeverChips && p.hasLever && p.lvHasRun, 'a task shows the lever, ▶ Run and the setting'); }

// ---- what the panel says ----
{ const s = new Sim(); s.setTarget('there-back'); let p = all(s); ok(p.lvRead === '0.00 m/s' && p.lvValue === '0' && p.lvMin === '-1.5' && p.lvMax === '1.5' && p.lvStep === '0.05', 'at zero'); s.leverHold(0.5); p = all(s); ok(p.lvRead === 'holding +0.50 m/s' && p.lvSay === '+0.50 m/s, holding' && /--lit:1/.test(p.lvHoldStyle), 'holding +0.50 m/s: ' + p.lvRead);
  s.leverPush(-0.5); p = all(s); ok(p.lvRead === '−0.50 m/s', 'pushed: ' + p.lvRead); ok(p.lvNumbers.map((n) => n.t).join() === '−1.5,−1,−0.5,0,+0.5,+1,+1.5', 'the scale'); s.setLever('stay'); p = all(s); ok(!p.lvHasHold && !/spring/.test(p.note), 'stays: no Hold button, the old note');
  s.setLever('spring'); s.setTarget('turn-v'); s.leverHold(-0.1); p = all(s); ok(p.lvRead === 'holding −0.10 m/s²' && p.lvZeroLabel === 'Release', 'the pedal: ' + p.lvRead); s.setTask('sketch'); ok(!all(s).hasLever, 'sketching: no lever'); }

// ---- passing "Drive the graph" (75 %): a driver who holds each piece 0.25 s late, and one who pushes and never holds ----
{ const T = { kind: 'x', x0: 0.6, pieces: [{ d: 4, v: 0.5 }, { d: 2, v: 0 }, { d: 4, v: -0.35 }] };
  const drive = (late, pushed, lever) => { const s = new Sim(); s.setLever(lever); s.setTarget(T); s.play(); let on = null; for (let i = 0; i < 700 && s.playing; i++) { const u = s.t - late, v = u < 0 ? 0 : u < 4 ? 0.5 : u < 6 ? 0 : -0.35;
      if (v !== on) { on = v; if (v === 0) { if (pushed) s.leverLetGo(false); else s.leverZero(); } else if (pushed) s.leverPush(v); else s.leverHold(v); } s.tick(1 / 60); } return s.result.pct; };
  const A = drive(0.25, false, 'spring'), B = drive(0.25, true, 'spring'), C = drive(0.25, false, 'stay'); ok(A >= 75 && B >= 75 && A === C && Math.abs(B - C) <= 2, 'late by 0.25 s: held ' + A + ' %, pushed ' + B + ' %, the old lever ' + C + ' %'); }

// ---- the page's part: pointer and keys ----
{ const src = fs.readFileSync(path.join(__dirname, '..', 'src', '80-component.js'), 'utf8'); let clock = 0;
  const doc = { documentElement: { hasAttribute: () => true } }, Comp = new Function('DCLogic', 'Sim', 'Renderer', 'Panel', 'performance', 'document', src + '\nreturn Component;')(class { setState() {} forceUpdate() {} }, Sim, class {}, class { constructor() {} }, { now: () => clock }, doc);
  // a lever 328 px wide: 150 px each way, so 1 m/s is 100 px from the middle (x = 164)
  const mk = (steer) => { const c = new Comp(); c.sim.setTarget(steer === 'a' ? 'turn-v' : 'there-back'); c.leverEl = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 328 }), setPointerCapture() {}, querySelector: () => null }; c.sim.play(); return c; };
  const ev = (x, y, o) => ({ button: 0, pointerId: 1, clientX: x, clientY: y, shiftKey: false, preventDefault() { this.stopped = true; }, ...o }), key = (c, k, o) => { const e = { key: k, target: { tagName: 'BODY' }, preventDefault() { this.stopped = true; }, ...o }; c.onKeyDown(e); return e; };
  const c = mk(), s = c.sim, d = s.driver; c.onLeverDown(ev(164, 13)); ok(d.cmd === 0, 'the knob is taken without a jump'); c.onLeverMove(ev(214, 13)); ok(d.cmd === 0.5 && d.pushing, '50 px to the right: +0.5 m/s'); c.onLeverMove(ev(104, 13)); ok(d.cmd === -0.6, 'left past the middle: −0.6 m/s'); clock += 900; c.onLeverUp(ev(104, 13)); run(s, 0.3); ok(d.cmd === 0 && !s.held, 'let go: zero');
  c.onLeverDown(ev(164, 13)); c.onLeverMove(ev(204, 13)); clock += 900; c.onLeverUp(ev(204, 13, { shiftKey: true })); ok(s.held && d.cmd === 0.4, 'let go with Shift: held'); c.onLeverDown(ev(204, 13)); clock += 50; c.onLeverUp(ev(204, 13)); ok(s.held && d.cmd === 0.4, 'a click on the held knob changes nothing');
  c.onLeverDown(ev(264, 35)); clock += 2000; c.onLeverUp(ev(264, 35)); ok(s.held && d.cmd === 1, 'a click on the scale, however slow: +1 m/s, held'); c.onLeverDown(ev(158, 35)); c.onLeverUp(ev(158, 35)); run(s, 0.3); ok(d.cmd === 0 && !s.held, 'a click near zero on the scale: zero');
  c.onLeverDown(ev(134, 13)); clock += 100; c.onLeverUp(ev(134, 13)); ok(s.held && d.cmd === -0.3, 'a quick click on the track holds too'); c.onLeverDown(ev(234, 13)); ok(d.cmd === 0.7 && !s.held, 'pressing the track pushes there'); clock += 900; c.onLeverUp(ev(234, 13)); run(s, 0.3); ok(d.cmd === 0, 'and a long press springs back');
  c.onLeverDown(ev(164, 13)); c.onLeverMove(ev(214, 13)); c.leverDrop(); run(s, 0.3); ok(d.cmd === 0 && !d.pushing, 'the pointer lost: let go'); c.onLeverDown(ev(164, 13)); c.onLeverMove(ev(214, 13)); c.onBlur(); run(s, 0.3); ok(d.cmd === 0, 'the page left: let go');
  clock += 1000; ok(key(c, 'ArrowRight').stopped && d.cmd === 0.05 && s.held, '→: one step, held'); for (let i = 0; i < 30; i++) { clock += 33; key(c, 'ArrowRight', { repeat: true }); } ok(d.cmd > 0.35 && d.cmd < 0.55, '→ held down for 1 s: about 8 steps (' + d.cmd + ')'); key(c, '0'); run(s, 0.3); ok(d.cmd === 0, '0: zero');
  clock += 1000; key(c, 'ArrowLeft'); ok(d.cmd === -0.05, '←: a step back'); key(c, 'ArrowDown'); run(s, 0.3); ok(d.cmd === 0, '↓: zero'); key(c, ' '); ok(!s.playing, 'Space: pause'); key(c, ' '); ok(s.playing, 'Space: run');
  clock += 1000; for (const k of ['ArrowRight', '0', ' ', 'ArrowDown']) ok(!key(c, k, { target: { tagName: 'INPUT', type: 'number' } }).stopped, 'typing in a number box: ' + JSON.stringify(k) + ' is left alone'); ok(d.cmd === 0 && s.playing, 'and nothing moved'); ok(key(c, 'ArrowRight', { target: { tagName: 'INPUT', type: 'range' } }).stopped && d.cmd === 0.05, 'with the lever focused, the same one step'); ok(!key(c, 'ArrowLeft', { ctrlKey: true }).stopped, 'not with Ctrl');
  s.setLever('stay'); s.leverZero(); key(c, 'ArrowRight'); ok(d.keys === 1, 'stays: → speeds up steadily, as before'); run(s, 1); near(d.cmd, 0.2, 1e-9, 'at 0.2 m/s²'); c.onKeyUp({ key: 'ArrowRight' }); key(c, 'ArrowDown'); ok(d.cmd === 0, '↓ stops');
  const p = mk('a'), q = p.sim; clock += 1000; key(p, 'ArrowLeft'); clock += 200; key(p, 'ArrowLeft'); ok(q.driver.pedal === -0.1 && q.held, 'the pedal: two steps, −0.10 m/s²'); p.onLeverDown(ev(164 - 15, 13)); p.onLeverMove(ev(164 - 60, 13)); clock += 900; p.onLeverUp(ev(164 - 60, 13)); ok(q.driver.pedal === 0, 'pushed and let go: aₓ = 0'); }

done('t-lever');
