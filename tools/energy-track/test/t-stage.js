// Staged controls (?stage=N, docs/STAGED-CONTROLS.md): which controls each stage shows, All controls and back, and that
// without the option (or at the last stage) the bench is the whole bench.
const L = require('./load.js'), { Sim, Panel, Link, Stage, TaskParams, TaskSetup, ok, done } = L;
const app = (sim) => ({ sim, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraphCanvas() {} });
const all = (s) => new Panel(app(s)).all(), names = (l) => l.map((x) => x.label).join('|');
const open = (q, n) => { const s = new Sim(); Link.apply(s, q); s.setStage(n); return s; };
const task = (setup, words, n) => { const s = new Sim(); s.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode(setup) + words)); s.setStage(n); return s; };
const controls = (s) => { const v = all(s), out = new Set(); for (const k of ['trackItems', 'riderChips', 'loopChips', 'showChips', 'graphTabs']) for (const x of v[k]) if (k !== 'trackItems' || v.trackPick) out.add(k + ':' + x.label);
  for (const x of v.clockBtns) out.add('clock:' + (/Run|Pause/.test(x.label) ? 'run' : /×/.test(x.label) ? 'slow' : x.label)); for (const f of v.fields) if (f.isInput) out.add('box:' + f.label);
  if (v.hasFriction) out.add('friction'); if (v.hasLanding) out.add('landing'); if (v.showHideBtn) out.add('hide'); if (v.showEvents) out.add('events'); for (const c of v.nowCells) if (c.tex) out.add('now:' + c.tex); for (const r of v.resultRows) out.add('row:' + r.tex); for (const f of v.infoFormulas) out.add('info:' + f.expr); return out; };
const LINKS = ['track=valley&hide=1', 'track=hill', 'track=twoHills&graph=x&hide=1', 'track=loop', 'track=valley&rider=ice&friction=0.12', 'track=halfPipe&rider=ice', 'track=ramp', 'track=valley&rider=ball', 'track=loop&loop=spline&rider=hollow&landing=keep'];

ok([1, 2].every((n) => Stage.read('?stage=' + n) === n) && ['', '?stage=', '?stage=0', '?stage=3', '?stage=x', '?stage=-1'].every((q) => Stage.read(q) === 0), 'stage=1 and 2 are read; the last stage and nonsense are the whole bench');
for (const k of LINKS) { const q = '?' + k, a = new Sim(); Link.apply(a, q); const S = [1, 2, 0].map((n) => controls(open(q, n)));
  ok([...controls(a)].join() === [...S[2]].join() && !all(open(q, 0)).showStageBtn, k + ': without a stage nothing changes');
  for (const i of [0, 1]) ok([...S[i]].every((c) => S[i + 1].has(c)) && S[i].size < S[i + 1].size, k + ': the next stage keeps all of stage ' + (i + 1) + ' and adds to it');
  for (const n of [1, 2]) { const s = open(q, n), f0 = JSON.stringify(Link.fields(s, false, true)), show0 = JSON.stringify(s.show); s.setAll(true); ok([...controls(s)].join() === [...S[2]].join() && all(s).stagePressed === 'true' && s.show.forces, k + ' ' + n + ': All controls is the whole bench, and is lit');
    s.setRider(s.rider === 'car' ? 'hollow' : 'car'); s.setSoftLanding(!s.softLanding); s.speed = 0.25; if (n === 1) { s.set('m', 77); s.setFriction(!s.friction); } if (s.loopMode) s.setLoopMode(s.loopMode === 'circle' ? 'spline' : 'circle'); s.setAll(false);
    ok([...controls(s)].join() === [...S[n - 1]].join() && (k.includes('spline') || JSON.stringify(Link.fields(s, false, true)) === f0) && (n > 1 || (JSON.stringify(s.show) === show0 && s.speed === 1)), k + ' ' + n + ': and back: nothing is left changed without its button');
    if (n === 1) { s.setAll(true); s.choose('ski'); s.setAll(false); ok(JSON.stringify(Link.fields(s, false, true)) === f0, k + ': and back to the track the page opened'); } } }

// ---- stage 1: K and U_g, no friction and no forces ----
{ const s = open('?track=valley', 1), v = all(s); ok(names(v.clockBtns) === '▶ Run|↺' && names(v.showChips) === 'Velocity|Energy line|Height|Values' && names(v.graphTabs) === 'Energy vs time|Off' && names(v.riderChips) === 'Ice cube' && !v.trackPick && !v.hasFriction && !v.hasLanding && v.showEvents, 'stage 1: run and back, four switches, the energies in time, the events; no friction, no landings, one rider');
  ok(v.fields.filter((f) => f.isInput).map((f) => f.label).join() === 'Start height,Start speed,Zero of' && v.fields[0].isFixed && v.nowCells.map((c) => c.tex).join() === 'K,h,U_g,v,E,', 'stage 1: the start, the speed and the zero; the mass is only shown; no forces listed');
  ok(!s.show.forces && /white points/.test(v.editHint) && s.movePoint(1, { x: 5, y: 6 }) !== false, 'stage 1: no force arrows; the track can be reshaped (Bridge 22 asks for it)');
  const h = open('?track=hill', 1); h.play(); for (let i = 0; i < 900; i++) h.tick(1 / 60); ok(h.events.length > 3 && h.events.every((e, i) => !/F_N|friction/.test(h.describe(i).why)), 'stage 1: the events are told without the normal force or friction');
  ok(names(all(open('?track=twoHills&graph=x', 1)).graphTabs) === 'Energy vs time|Energy vs position|Off', 'stage 1: a link’s own graph is kept'); }
// ---- stage 2 ----
{ const s = open('?track=loop', 2), v = all(s); ok(v.trackPick && v.hasFriction && !v.hasLanding && !v.hasLoopChips && names(v.riderChips) === 'Ice cube' && names(v.graphTabs) === 'Energy vs time|Energy vs position|Normal force|Off' && v.fields.every((f) => f.isInput) && v.nowCells.some((c) => /G/.test(c.tex)), 'stage 2: the tracks, friction, mass, loop radius, forces and every graph; still one rider');
  s.choose('halfPipe'); ok(s.rider === 'ice', 'stage 2: nothing rolls on the half-pipe before rolling is taught'); ok(open('?track=halfPipe', 2).rider === 'ball', 'but a link may open with a ball'); }
// ---- in a task ----
{ const RAMP = { track: 'ramp', angle: 29, rider: 'crate', mass: 40, along: 5.5, speed: 0, zero: 1.2, friction: 0.05, graph: 'off', values: false }, s = task(RAMP, '&allow=&lock=track,rider,mass,start,speed,zero,landing&hide=energies,values,speed,eline,results,events,graphs', 1), v = all(s);
  ok(v.hasFriction && v.fields.find((f) => f.key === 'mu' || f.label === 'Friction').isInput && !v.hasLanding && !v.trackPick, 'a setting the task leaves free is there at any stage'); s.setAll(true); const w = all(s); ok(!w.showHideBtn && !w.showEvents && !w.trackPick && s.hidden && !w.showChips.some((c) => c.label === 'Values'), 'All controls does not show what a task hides');
  s.set('mu', 0.2); s.setAll(false); ok(s.vals.mu === 0.2, 'and the student’s own answer stays'); s.resetTask(); ok(s.vals.mu === 0.05 && !s.show.forces, 'Reset the task keeps the stage');
  const t = task(RAMP, '&show=forces', 1); ok(t.show.forces && all(t).showChips.some((c) => c.label === 'Forces'), 'show=forces: there at any stage'); const u = task(RAMP, '&hide=forces', 2); u.setAll(true); ok(!u.show.forces && !all(u).showChips.some((c) => c.label === 'Forces'), 'hide=forces: gone at any stage'); }
done('stage');
