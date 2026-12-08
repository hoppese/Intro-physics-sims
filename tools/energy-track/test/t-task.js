// Task mode (docs/BENCH-TASKS.md, protocol version 1): reading the address, the set-up code, what a task lets the
// student change (at every path the Sim has, and the catch-all behind them), the state summary the page's goal tests
// read, labels in the tasks' set-ups, and that without task=1 nothing changes.
const L = require('./load.js'), { Sim, Renderer, Panel, Link, PRESETS, TaskParams, TaskSetup, TaskRules, BenchSummary, ok, near, done } = L;
let font = 12; const grad = { addColorStop() {} };
const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
  set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
const app = (sim) => ({ sim, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraphCanvas() {}, copyShare() {}, submitBug() {} });
const G = 9.8;

// the three tasks the after-class pages use (afterclass/tasks/energy.js in intro-physics-i), with one student's numbers
const FIXED = 'track,rider,mass,friction,landing,zero';
const LOOP = { track: 'loop', loop: 'circle', radius: 4, rider: 'ice', mass: 2.5, height: 9, speed: 0, friction: 0, graph: 'normal' };
const VALLEY = { track: 'valley', rider: 'ice', mass: 2.5, height: 10.2, speed: 0, friction: 0, values: false, graph: 'normal' };
const HILL = { track: 'twoHills', rider: 'car', mass: 180, height: 8.6, speed: 3.2, friction: 0, graph: 'normal' };
const TASKS = { loop: [LOOP, '&allow=&lock=' + FIXED + ',speed&hide=results,info'], valley: [VALLEY, '&allow=&lock=' + FIXED + ',speed&hide=energies,values,speed,results,events'],
  hill: [HILL, '&allow=&lock=' + FIXED + ',start&hide=energies,eline,results'] };
const open = (setup, extra) => { const s = new Sim(); s.choose('hill'); s.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode(setup) + (extra || ''))); return s; };
const runFor = (s, sec) => { s.play(); for (let i = 0; i < sec * 60 && s.playing; i++) s.tick(1 / 60); };
const sum = (s) => JSON.parse(JSON.stringify(BenchSummary.of(s, s.task && s.task.base)));
const part = (S, id) => S.parts.find((p) => p.id === id), byLabel = (P, l) => P.fields.find((f) => f.label === l);

// ---- reading the address ----
{ const p = TaskParams.read('?task=1&setup=abc&allow=&lock=Start,2.mass,1&show=graphs&hide=energies,Values,nonsense');
  ok(p.on && p.setup === 'abc' && p.allow.length === 0, 'task=1, setup= and allow= are read'); ok(p.lock.join() === 'start,2.mass,1' && p.show.join() === 'graphs' && p.hide.join() === 'energies,values,nonsense', 'lock, show, hide lists, lower case');
  ok(!TaskParams.read('?track=loop').on && TaskParams.read('?task=0').on === false && TaskParams.read('?task=yes').on, 'no task= or task=0 is no task');
  const r = new TaskRules(TaskParams.read('?task=1&lock=start,2.mass,bogus,9,1.wobble&hide=v,nums,bogus&show=values,trail'));
  ok(!r.can('start') && !r.can('mass') && r.can('speed') && r.can('rider') && r.can('track'), 'words and id.setting lock what they name; unknown words, parts and settings are ignored');
  ok(r.hides('velocity') && r.hides('values') && !r.shows('values') && r.shows('trail') && !r.hides('bogus'), 'v and nums are velocity and values; hide wins over show; unknown looks ignored');
  const p1 = new TaskRules(TaskParams.read('?task=1&lock=1')), p2 = new TaskRules(TaskParams.read('?task=1&lock=2'));
  ok(['track', 'shape', 'loop', 'radius', 'friction', 'landing'].every((k) => !p1.can(k)) && p1.can('start') && p1.can('mass'), 'lock=1: the track and its friction');
  ok(['rider', 'mass', 'start', 'speed'].every((k) => !p2.can(k)) && p2.can('track') && p2.can('zero'), 'lock=2: the rider, its mass, start and speed');
  const t = new TaskRules(TaskParams.read('?task=1&lock=track')), a = new TaskRules(TaskParams.read('?task=1&lock=all'));
  ok(!t.can('shape') && !t.can('radius') && !t.can('loop') && t.can('friction'), 'lock=track: which track, its shape, the loop and its radius'); ok(TaskRules.KEYS.every((k) => !a.can(k)), 'lock=all: everything'); }

// ---- the set-up code: the plain form and the share link's own form ----
{ const o = TaskSetup.read(TaskSetup.encode(LOOP)); ok(o && o.track === 'loop' && o.radius === 4 && o.height === 9, 'a plain setup code reads back');
  const s = new Sim(); s.choose('valley'); s.set('m', 55); s.setHeight(7.3); const url = Link.url(s), q = TaskSetup.read(TaskSetup.b64(url.slice(url.indexOf('?'))));
  ok(q && q.track === 'valley' && q.mass === '55', 'the share link’s ?track=… text, base64url, is a setup code too');
  const b = new Sim(); b.load(q); near(b.h0, 7.3, 0.02, 'and opens the same start'); ok(b.vals.m === 55, 'with the same mass');
  ok([null, '', 'nonsense!!', TaskSetup.encode({ track: 'nope' }), TaskSetup.encode([1, 2]), TaskSetup.b64('?mass=3'), 'x'.repeat(30000), TaskSetup.encode({ track: 'constructor' })].every((c) => TaskSetup.read(c) === null), 'nonsense setups give null, never an error');
  const u = TaskSetup.encode({ track: 'hill', note: 'café ✓ μ' }); ok(/^[\w-]+$/.test(u) && TaskSetup.read(u).note === 'café ✓ μ', 'url-safe, and unicode survives');
  // load() starts from the defaults: nothing of the bench before it leaks in
  const c = new Sim(); c.choose('loop'); c.set('m', 150); c.setFriction(true); c.set('v0', 4); c.load({ track: 'valley' }); ok(c.vals.m === 40 && !c.friction && c.vals.v0 === 0 && c.key === 'valley', 'a set-up starts from the defaults'); }

// ---- without task=1 the bench is the open bench it always was ----
{ const s = new Sim(); ok(s.task === null && TaskRules.KEYS.every((k) => s.can(k)), 'no task: everything may change');
  const P = new Panel(app(s)), all = P.all();
  ok(all.menuItems.map((m) => m.label).join() === 'All sims,Info,Share link,Submit bug' && all.showHideBtn && all.trackItems.length === Object.keys(PRESETS).length && all.trackPick, 'no task: the menu, the hide button and every track');
  ok(all.riderChips.length === 4 && all.fields.length === 4 && all.fields.every((f) => f.isInput && !f.isFixed) && all.clockBtns.length === 4 && all.showChips.length === 6 && all.showEvents && all.showGraphBar && all.showClock, 'no task: riders, settings boxes, clock, switches, events, graph tabs');
  ok(all.trackNote === Panel.first(PRESETS.hill.note) && /Drag the white points/.test(all.editHint) && !all.landFixed, 'no task: the track’s note and the editing hint');
  s.choose('loop'); ok(new Panel(app(s)).all().loopChips.length === 2 && new Panel(app(s)).all().fields.length === 5, 'no task: the loop’s chips and radius');
  s.choose('twoHills'); s.movePoint(4, { x: 14, y: 7.9 }); s.setRider('ball'); s.set('m', 55); s.set('v0', 2.3); s.set('y0', 1.7); s.setFriction(true); s.set('mu', 0.07); s.setRelease(3.4); s.setGraph('x');
  const url = Link.url(s, true); ok(url.endsWith('?track=twoHills&rider=ball&mass=55&along=3.4&speed=2.3&zero=1.7&friction=0.07&points=1%3A12.4%2C4%3A9.2%2C7.5%3A4.6%2C10.5%3A4.6%2C14%3A7.9%2C15.5%3A4.8%2C18.5%3A4.2%2C22%3A7.2%2C25%3A10.6%2C28%3A7.4%2C31%3A4&graph=x&hide=1'), 'the share link is written exactly as before (' + url + ')');
  for (const k of Object.keys(PRESETS)) { const a = new Sim(); ok(a.choose(k) && a.key === k, 'preset ' + k + ' loads'); } }

// ---- task (a): the loop. Only the start may change ----
{ const s = open(...TASKS.loop), P = new Panel(app(s));
  ok(s.task && s.key === 'loop' && s.loopMode === 'circle' && s.vals.r === 4 && s.vals.m === 2.5 && s.rider === 'ice' && s.graph === 'normal', 'the task opens on its own set-up, not the bench default'); near(s.h0, 9, 1e-6, 'at its own start height');
  // every path: the Sim's own setters (the panel's boxes, sliders and chips, the drags and the keys all call these)
  const before = JSON.stringify(Link.fields(s, false, true)), same = () => JSON.stringify(Link.fields(s, false, true)) === before;
  const tries = [['choose', () => s.choose('valley')], ['setLoopMode', () => s.setLoopMode('spline')], ['set r', () => s.set('r', 5)], ['set m', () => s.set('m', 99)], ['set v0', () => s.set('v0', 3)],
    ['set y0', () => s.set('y0', 2)], ['set mu', () => s.set('mu', 0.3)], ['setRider', () => s.setRider('ball')], ['setFriction', () => s.setFriction(true)], ['setSoftLanding', () => s.setSoftLanding(true)],
    ['movePoint', () => s.movePoint(0, { x: 2, y: 3 })], ['insertAt', () => s.insertAt(3)], ['removePoint', () => s.removePoint(1)], ['setPoints', () => s.setPoints(PRESETS.valley.pts)]];
  for (const [what, f] of tries) { s.notice = null; const out = f(); ok(out === false && same(), what + ' is refused and changes nothing'); }
  ok(s.notice && /fixed for this task/.test(s.notice.text), 'with a note on the canvas');
  ok(s.setHeight(10.7) && Math.abs(s.h0 - 10.7) < 1e-6 && s.setRelease(s.s0 + 0.5) !== false, 'the start height may be typed or dragged');
  // the panel: no track menu, no loop chips, no hide-the-answer lines; fixed settings are plain values
  const all = P.all(), byLabel = (l) => all.fields.find((f) => f.label === l);
  ok(all.trackItems.length === 0 && !all.trackPick && !all.tracksOpen && all.loopChips.length === 0 && !all.isCustom && all.riderChips.length === 1, 'task: no tracks to pick, no loop chips, no Ready-made, one rider shown');
  ok(byLabel('Start height').isInput && ['Mass', 'Loop radius', 'Start speed', 'Zero of'].every((l) => byLabel(l).isFixed && !byLabel(l).isInput), 'task: the start height is a box, everything else a plain value');
  ok(all.menuItems.map((m) => m.label).join() === 'Reset the task,Open the full bench (ungraded),Submit bug', 'task: the menu keeps Reset, the full bench and Submit bug (hide=info took Info); no share link, no other sims');
  ok(all.resultRows.length === 0 && all.aheadLines.length === 0 && !/2\.5/.test(all.trackNote + all.trackNoteFull), 'task: no line gives the lowest start away, and the preset’s note (2.5 r) is not shown');
  ok(all.frictionTitle === 'Fixed for this task' && all.landFixed && !/Drag the white points|Ug = 0/.test(all.editHint) && /[Dd]rag the ice cube/.test(all.editHint), 'task: friction and landings fixed; the hint names only what may change');
  // the catch-all: whatever path a change takes, a change that breaks a lock comes back
  const t = open({ ...HILL, speed: 3 }, '&lock=speed'); t.notice = null; ok(t.choose('valley') === false && t.key === 'twoHills' && t.vals.v0 === 3 && /fixed/.test(t.notice.text), 'choosing a track (which would set v0 = 0) is taken back when the speed is locked');
  ok(t.setRider('ball') !== false && t.rider === 'ball', 'what is not locked still changes');
  const u = open(HILL, '&lock=start'); const h = u.h0; u.movePoint(1, { x: 4, y: 10.5 }); ok(u.track.pts[1].y === 10.5, 'a locked start does not stop the track being reshaped (the start moves with it)');
  ok(new TaskRules({ lock: ['start'] }).lawful({ track: 'a', along: 3 }, { track: 'a', along: 4 }) === false && new TaskRules({ lock: ['start'] }).lawful({ track: 'a', points: [1], along: 3 }, { track: 'a', points: [2], along: 4 }), 'lawful: the start alone may not move; with the track it may');
  void h; }

// ---- reset, load, and what has changed ----
{ const s = open(...TASKS.loop); let S = sum(s); ok(S.changed.count === 0 && S.changed.keys.length === 0, 'nothing changed at the set-up');
  s.setHeight(11); runFor(s, 1); S = sum(s); ok(S.changed.count === 1 && S.changed.keys.join() === '2.start' && S.changed.ids.join() === '2', 'changing the start is "2.start"');
  ok(s.resetTask() && Math.abs(s.h0 - 9) < 1e-6 && !s.playing && s.time === 0 && sum(s).changed.count === 0, 'Reset the task goes back to the set-up, paused');
  const saved = TaskSetup.encode(Link.fields((() => { const a = open(...TASKS.loop); a.setHeight(10.68); return a; })(), false, true));
  ok(s.loadTask(saved) && Math.abs(s.h0 - 10.68) < 1e-4 && sum(s).changed.keys.join() === '2.start', 'a saved set-up loads (to a micrometre), and still counts as changed');
  ok(s.resetTask() && Math.abs(s.h0 - 9) < 1e-6, 'and Reset still goes back to the task’s own set-up'); ok(s.loadTask('garbage') === false && Math.abs(s.h0 - 9) < 1e-6, 'a nonsense load changes nothing');
  const v = open(...TASKS.valley); ok(v.hidden && !v.show.nums && v.graph === 'normal', 'hide=energies and values: hidden, and the switches refuse to show them'); v.hide(false); v.toggleShow('nums'); ok(v.hidden && !v.show.nums, 'Show energies and Values are refused');
  v.setGraph('time'); ok(v.graph === 'time', 'graph tabs still work when graphs are not hidden'); const w = open(VALLEY, '&hide=graphs'); ok(w.graph === 'off' && (w.setGraph('time'), w.graph === 'off'), 'hide=graphs: no graph, and none can be chosen');
  const Pv = new Panel(app(v)).all(); ok(!Pv.showHideBtn && !Pv.showEvents && Pv.showChips.every((c) => c.label !== 'Values') && Pv.nowCells.find((c) => c.tex === 'v').val === '•••', 'the valley task: no hide button, no events, no Values switch, the speed hidden');
  ok(Pv.nowCells.every((c) => !/m\/s|J$/.test(c.val)), 'no speed or energy anywhere in the panel'); }

// ---- the summary for the three tasks ----
{ const s = open(...TASKS.loop); let S = sum(s);
  ok(S.lab === 'energy-track' && S.v === 1 && S.g === 9.8 && S.parts.length === 2 && part(S, 1).kind === 'track' && part(S, 2).kind === 'rider', 'the summary: lab, version, g, the track (1) and the rider (2)');
  const T = part(S, 1), R = part(S, 2);
  ok(T.shape === 'circle-loop' && T.loop.r === 4 && T.loop.bottom === 0.6 && T.loop.top === 8.6 && T.loop.exact && T.points === null && !T.friction, 'the loop: r, bottom, top, exact');
  ok(R.rider === 'ice' && !R.rolls && R.mass === 2.5 && R.start.y === 9 && R.v0 === 0, 'the rider and its start');
  ok(S.run.running === false && S.run.t === 0 && !S.run.ended && S.run.left === null && S.derived.mode === 'track' && S.derived.speed === 0, 'at the start: not running, on the track, at rest');
  near(S.derived.energy.E, 2.5 * G * 9, 1e-3, 'E = m g h at the start'); ok(S.derived.forces.some((f) => f.kind === 'gravity' && f.sym === 'F_G') && S.derived.forces.some((f) => f.kind === 'normal' && f.sym === 'F_N'), 'forces F_G and F_N');
  runFor(s, 6); S = sum(s); ok(S.run.left && S.run.left.y > 4.6 && S.run.left.y < 8.6 && S.run.loop.top === null && S.run.loop.bottom && S.run.loop.bottom.n > 0, 'too low: it leaves the track on the upper half of the loop, and never passes the top on it');
  ok(S.run.events.some((e) => e.kind === 'left-the-track'), 'its events name leaving the track');
  s.resetTask(); s.setHeight(10.62); runFor(s, 6); S = sum(s); ok(S.run.left === null && S.run.loop.top && S.run.loop.top.n > 0 && S.run.loop.top.n < 2, 'from just above 2.5 r: round the loop, F_N small at the top');
  near(S.run.loop.top.v, Math.sqrt(2 * G * (10.62 - 8.6)), 2e-3, 'the speed at the top from energy');
  ok(JSON.stringify(S).length < 50000, 'the summary is small (' + JSON.stringify(S).length + ' characters)');
  const six = (x) => typeof x !== 'number' || x === 0 || Number(x.toPrecision(6)) === x, walk = (o) => (o && typeof o === 'object' ? Object.values(o).every(walk) : six(o)); ok(walk(S), 'every number to six significant figures');
  const S2 = sum(s); ok(S2.parts.map((p) => p.id).join() === '1,2', 'ids stay the same'); }
{ const s = open(...TASKS.valley); let S = sum(s), T = part(S, 1); near(T.lowest.y, 0.997, 0.002, 'the valley’s lowest point'); ok(T.hills.length === 0, 'the valley has no hills (its tiny bump at the bottom is not one)');
  s.setHeight(1 + 10.5 * 10.5 / (2 * G)); runFor(s, 4); S = sum(s); near(S.run.vmax, Math.sqrt(2 * G * (part(S, 2).start.y - T.lowest.y)), 0.02, 'the fastest it went is √(2 g Δh), Δh to the lowest point');
  ok(S.derived.energy.Eth === 0 && Math.abs(S.derived.energy.E - S.derived.energy.E0) < 1e-3 * S.derived.energy.E0, 'no friction: E stays E0 (the summary has the energies even while the panel hides them)'); }
{ const s = open(...TASKS.hill); let S = sum(s), T = part(S, 1); const top = Math.max(...T.hills.map((h) => h.y)); near(top, 10.6, 0.001, 'the second hill’s top'); ok(T.hills.length === 2, 'two hills');
  ok(/has a box in the panel/.test(new Panel(app(s)).all().editHint), 'the hill task’s hint points to the free box, not "fixed"'); ok(part(S, 2).clamped && part(S, 2).v0 === 3.2, 'the car (clamped to the rail) and its start speed'); near(S.derived.eline, 8.6 + 3.2 * 3.2 / (2 * G), 1e-4, 'the energy line at the start');
  s.set('v0', 7); ok(s.vals.v0 === 7 && sum(s).changed.keys.join() === '2.speed', 'the start speed may change: "2.speed"'); ok(s.setHeight(9) === false, 'the start may not');
  runFor(s, 12); S = sum(s); ok(S.run.ymax > 10.5 && S.run.offEnd, 'with 7 m/s it gets over and runs off the end'); }

// ---- labels in the tasks' set-ups never cover each other ----
for (const [name, [setup, extra]] of Object.entries(TASKS)) { const s = open(setup, extra), r = new Renderer(); let worst = '', fine = true;
  const look = () => { for (const [W, H] of [[600, 440], [360, 264]]) { try { r.draw(g, s, W, H); new Panel(app(s)).all(); } catch (e) { fine = false; worst = e.message; }
    const B = r.boxes.slice(-r.labels.length); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5) worst = 'labels ' + i + ' and ' + j; } } };
  look(); s.play(); for (let i = 0; i < 60 * 8 && s.playing; i++) { s.tick(1 / 60); if (i % 40 === 0) look(); } look();
  ok(fine, name + ': draws in every state'); ok(!worst, name + ': no label covers another' + (worst ? ' (' + worst + ')' : '')); }

// ---- the Ramp in task mode: the summary a friction goal test needs, the angle as a setting and a lock ----
{ const RAMP = { track: 'ramp', angle: 27, rider: 'crate', mass: 35, along: 4.5, speed: 0, zero: 0, friction: 0.05, graph: 'normal', values: false };
  const s = open(RAMP, '&allow=&lock=track,rider,mass,start,speed,zero,landing&hide=energies,values,speed,eline,results,events'), r = 27 * Math.PI / 180, d = 14 - 4.5;
  let S = sum(s), T = part(S, 1), R = part(S, 2);
  ok(s.key === 'ramp' && s.vals.th === 27 && s.rider === 'crate' && s.vals.m === 35 && s.friction && s.vals.mu === 0.05, 'the Ramp task opens on its set-up: angle, crate, mass, μk');
  ok(T.shape === 'ramp' && T.points === null && T.ramp && T.ramp.angle === 27 && T.ramp.length === 14 && T.ramp.marker.x === 15 && T.ramp.marker.y === 1.2 && T.loop === null, 'the summary: shape "ramp", its angle, length and the marker');
  near(T.ramp.slide, d, 1e-6, 'from the start to the marker: the distance along the slope'); near(T.ramp.drop, d * Math.sin(r), 1e-5, 'the drop h'); near(T.ramp.run, d * Math.cos(r), 1e-5, 'the run Δx');
  ok(T.friction && T.muK === 0.05 && T.ramp.holds === false && R.rider === 'crate' && !R.rolls && R.name === 'Crate', 'μk, not held, the crate slides');
  ok(S.run.marker === null && S.run.loop === null, 'before a run: no marker reading');
  ok(s.set('mu', 0.31) && sum(s).changed.keys.join() === '1.friction', 'μk may change: "1.friction"');
  s.play(); for (let i = 0; i < 60 * 20 && s.playing; i++) s.tick(1 / 60); S = sum(s); const h = d * Math.sin(r), dx = d * Math.cos(r), v = Math.sqrt(2 * G * (h - 0.31 * dx));
  ok(S.run.marker && Math.abs(S.run.marker.v - v) < 1e-5 * v && Math.abs(S.run.marker.Eth - 0.31 * 35 * G * dx) < 1e-5 * S.run.marker.Eth && S.run.marker.t > 0, 'after a run: v and E_th at the marker = the hand formula (' + (S.run.marker && S.run.marker.v) + ' m/s)');
  ok(S.run.events.some((e) => e.kind === 'end-of-ramp') && S.run.ended && /rest/.test(S.run.why), 'its events name the end of the ramp; it ends at rest');
  // every lock holds, the angle among them (lock=track covers it)
  const before = JSON.stringify(Link.fields(s, false, true)); s.notice = null;
  for (const [what, f] of [['set th', () => s.set('th', 33)], ['set m', () => s.set('m', 99)], ['setHeight', () => s.setHeight(3)], ['setRelease', () => s.setRelease(1)], ['set v0', () => s.set('v0', 2)], ['set y0', () => s.set('y0', 1)], ['setRider', () => s.setRider('ice')], ['choose', () => s.choose('loop')], ['setSoftLanding', () => s.setSoftLanding(true)]])
    ok(f() === false && JSON.stringify(Link.fields(s, false, true)) === before, 'Ramp task: ' + what + ' is refused');
  const P = new Panel(app(s)).all(), byLabel = (l) => P.fields.find((f) => f.label === l);
  ok(byLabel('Friction').isInput && ['Mass', 'Ramp angle', 'Start height', 'Start speed', 'Zero of'].every((l) => byLabel(l).isFixed), 'the panel: only μk is a box');
  ok(P.resultRows.length === 0 && P.aheadLines.length === 0 && !P.showEvents && P.nowCells.every((c) => !/m\/s|\d J/.test(c.val)), 'no speed, energy or prediction in the panel');
  ok(P.riderChips.length === 1 && P.riderChips[0].label === 'Crate' && /has a box in the panel/.test(P.editHint), 'one rider shown; the hint points to the free box');
  // a free angle: "1.angle", and the start keeps its distance from the marker
  const a = open(RAMP, '&lock=start'); ok(a.set('th', 33) !== false && a.vals.th === 33 && sum(a).changed.keys.join() === '1.angle', 'a free angle may change: "1.angle"'); near(part(sum(a), 1).ramp.slide, d, 1e-6, 'the locked start stays the same distance up the slope');
  const b = open(RAMP, '&lock=angle'); ok(b.set('th', 33) === false && b.vals.th === 27 && b.set('mu', 0.2) !== false, 'lock=angle fixes the angle alone');
  ok(new TaskRules(TaskParams.read('?task=1&lock=1')).can('angle') === false && new TaskRules(TaskParams.read('?task=1&lock=2')).can('angle'), 'the angle is part 1, the track');
  // held by friction: the summary says so
  const c = open({ ...RAMP, angle: 20, friction: 0.4 }); ok(part(sum(c), 1).ramp.holds === true && /holds it where it starts/.test(sum(c).run.why || ''), 'tan θ ≤ μk: holds = true, and run.why says so');
  // saved work round-trips, the angle with it
  const saved = TaskSetup.encode(Link.fields(a, false, true)), e = open(RAMP); ok(e.loadTask(saved) && e.vals.th === 33 && Math.abs(e.s0 - 4.5) < 1e-6, 'a saved set-up brings back the angle and the start');
  // the other tracks' summaries have no ramp, and their share links no angle
  ok(part(sum(open(...TASKS.loop)), 1).ramp === null && !/angle/.test(Link.url(open(...TASKS.loop))), 'other tracks: ramp null, no angle in the link');
  // labels: the marker, θ and the start never cover each other, in the task's look and the open look
  for (const look of [s, open(RAMP)]) { const rr = new Renderer(); let worst = ''; const chk = () => { for (const [W, H] of [[600, 440], [360, 264]]) { rr.draw(g, look, W, H); const B = rr.boxes.slice(-rr.labels.length); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const p = B[i], q = B[j]; if (Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 0.5 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 0.5) worst = 'labels ' + i + ' and ' + j; } } };
    look.resetTask(); chk(); look.play(); for (let i = 0; i < 60 * 12 && look.playing; i++) { look.tick(1 / 60); if (i % 30 === 0) chk(); } chk(); ok(!worst, 'Ramp task: no label covers another' + (worst ? ' (' + worst + ')' : '')); } }

// ---- tasks about the zero of U_g: the energies at the start in the summary, and hide=height takes the height above the zero ----
{ const VAL = { track: 'valley', rider: 'ice', mass: 3, height: 5, speed: 6, zero: 0, friction: 0, graph: 'off' };
  const s = open(VAL, '&allow=&lock=track,rider,mass,start,speed,friction,landing&hide=energies,eline,height,results,events,graphs'); let S = sum(s), R = part(S, 2);
  near(R.start.K, 0.5 * 3 * 36, 1e-6, 'start.K = ½ m v0²'); near(R.start.Ug, 3 * G * R.start.y, 1e-3, 'start.Ug = m g h from the zero'); near(R.start.E, R.start.K + R.start.Ug, 1e-3, 'start.E = K + U_g');
  ok(s.set('y0', 5 + 36 / (2 * G)) !== false && sum(s).changed.keys.join() === 'zero', 'the zero may move: "zero"'); S = sum(s); R = part(S, 2);
  ok(Math.abs(R.start.E) < 0.01 && R.start.Ug < 0 && R.start.h < 0, 'E = 0 with the zero v0²/2g above the start; U_g and h negative');
  runFor(s, 6); S = sum(s); ok(Math.abs(S.run.turned.y - s.vals.y0) < 0.01 && Math.abs(part(S, 2).start.E) < 0.01, 'it turns back on the zero line; the start energies do not follow the clock');
  const P = new Panel(app(s)).all(); ok(P.nowCells.find((c) => c.tex === 'h').val === '•••' && !s.show.height && P.showChips.every((c) => c.label !== 'Height'), 'hide=height: the height above the zero, its switch and its line are gone');
  ok(byLabel(P, 'Zero of').isInput && ['Mass', 'Start height', 'Start speed'].every((l) => byLabel(P, l).isFixed), 'only the zero is a box');
  s.toggleShow('height'); ok(!s.show.height, 'and the Height switch is refused');
  const o = open(VAL); ok(/m$/.test(new Panel(app(o)).all().nowCells.find((c) => c.tex === 'h').val), 'without hide=height the height above the zero is shown');
  // the zero's lock and its paths: the box (set y0) and the drag (the same setter)
  const z = open(VAL, '&lock=zero'); ok(z.set('y0', 4) === false && z.vals.y0 === 0, 'lock=zero: the zero stays'); }

done('task');
