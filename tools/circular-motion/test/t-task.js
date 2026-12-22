// Task mode (docs/BENCH-TASKS.md, protocol version 1): reading the address and set-up codes, what a task lets the
// student change (on every path: slider, typed box, chips, buttons, code, the catch-all), the state summary the
// page's goal tests read, Reset and a saved set-up put back, labels clear of each other, and that without task=1
// nothing changes.
const L = require('./load.js'), { V3, G, Sim, Renderer, Panel, Link, SITUATIONS, TaskParams, TaskSetup, TaskRules, Task, BenchSummary, ok, near, done } = L;
const app = (sim, state) => ({ sim, state: state || {}, big: false, run: (fn) => () => { fn(); if (sim.task) Task.guard(sim); }, refresh() { if (sim.task) Task.guard(sim); }, setState(x) { Object.assign(this.state, typeof x === 'function' ? x(this.state) : x); }, setCanvas() {}, copyShare() {}, submitBug() {} });

// the three tasks the after-class pages use (afterclass/tasks/circular.js in intro-physics-i), with one student's numbers
const FLAT = { s: 'flat', road: 'wet', mass: 1350, radius: 40, speed: 22 }, FLAT_LOCK = 'mass,radius,road';
const BANK = { s: 'banked', road: 'icy', mass: 1200, radius: 60, bank: 5, speed: 18 }, BANK_LOCK = 'mass,radius,speed,road';
const WHEEL = { s: 'ferris', mass: 62, radius: 14, speed: 5 }, WHEEL_LOCK = 'mass,radius';
const open = (setup, extra) => { const s = new Sim(); s.choose('orbit'); Task.start(s, TaskParams.read('?task=1&setup=' + TaskSetup.encode(setup) + (extra || ''))); return s; };
const field = (panel, label) => panel.settings().fields.find((f) => f.label === label);

// ---- reading the address ----
{ const p = TaskParams.read('?task=1&setup=abc&allow=&lock=Mass,radius,3.x&show=components&hide=keys,values,nonsense');
  ok(p.on && p.setup === 'abc' && p.allow.length === 0, 'task=1, setup=, allow= are read'); ok(p.lock.join() === 'mass,radius,3.x' && p.show.join() === 'components' && p.hide.join() === 'keys,values,nonsense', 'lock, show, hide lists, lower case');
  ok(!TaskParams.read('?s=flat').on && !TaskParams.read('?task=0').on && TaskParams.read('?s=flat').allow === null, 'no task= (or task=0) is no task');
  const r = new TaskRules(TaskParams.read('?task=1&lock=speed,bogus,3.x&hide=values,bogus&show=values,axes'));
  ok(!r.can('v') && r.can('m') && r.can('road') && r.can('bogus'), 'lock words by share-link name; unknown words ignored');
  ok(r.hides('values') && !r.shows('values') && r.shows('axes') && !r.hides('bogus') && r.hidesShow('nums') && !r.hidesShow('axes'), 'hide wins over show; unknown looks ignored');
  const all = new TaskRules({ lock: ['all'] }); ok(!all.can('m') && !all.can('road') && !all.can('variant'), 'lock=all: nothing');
  const st = new TaskRules({ lock: ['settings'] }); ok(!st.can('m') && !st.can('vb') && st.can('road'), 'lock=settings: every setting, not the road');
  ok(new TaskRules({ lock: ['bottomspeed', 'height', 'length'] }).keys.size === 3 && !new TaskRules({ lock: ['vb'] }).can('vb'), 'the bench\'s own keys work as well'); }

// ---- set-up codes: the JSON form and the share link's query form both open; nonsense gives null ----
{ const a = TaskSetup.read(TaskSetup.encode(BANK)); ok(a && a.config.key === 'banked' && a.config.road === 'icy' && a.config.vals.bank === 5 && a.config.vals.v === 18 && a.config.vals.r === 60, 'a JSON set-up opens with its settings');
  const b = TaskSetup.read(TaskSetup.encode('s=banked&road=icy&mass=1200&radius=60&bank=5&speed=18')); ok(b && JSON.stringify(b.config) === JSON.stringify(a.config), 'the share link\'s query text is the same set-up');
  const sim = new Sim(); sim.choose('banked'); sim.setRoad('icy'); sim.set('r', 60); sim.set('bank', 5); sim.set('v', 18); const url = Link.url(sim);
  const c = TaskSetup.read(TaskSetup.encode(url)); ok(c && JSON.stringify(c.config) === JSON.stringify(a.config), 'a whole share link works too');
  ok(TaskSetup.read(TaskSetup.of(sim)).config.vals.bank === 5, 'TaskSetup.of round-trips');
  const d = TaskSetup.read(TaskSetup.encode({ s: 'vertical', variant: 'loop', radius: 99, bottomspeed: -3, view: 'top', hide: 1 })); ok(d.config.variant === 'loop' && d.config.vals.r === 15 && d.config.vals.vb === 0 && d.view === 'top' && d.hidden, 'values are clamped to the sliders\' ranges; view and hide come too');
  ok([null, '', 'nonsense!!', '%%%', TaskSetup.encode({ s: 'nowhere' }), TaskSetup.encode([1, 2]), TaskSetup.encode('{bad json'), 'x'.repeat(5000)].every((x) => TaskSetup.read(x) === null), 'nonsense set-ups give null, never an error');
  const u = TaskSetup.encode({ s: 'puck', note: 'café ✓' }); ok(/^[\w-]+$/.test(u) && TaskSetup.read(u).config.key === 'puck', 'url-safe, and unicode survives');
  const q = '?task=1&setup=garbage&s=conical&angle=40', bad = new Sim(); Task.start(bad, TaskParams.read(q), q); ok(bad.key === 'conical' && bad.sit.vals.angle === 40 && bad.task, 'no readable setup=: the bench as the address opened it is the set-up'); }

// ---- without task=1 the bench is the open bench it always was ----
{ for (const key of Object.keys(SITUATIONS)) { const sim = new Sim(); sim.choose(key); const panel = new Panel(app(sim)), all = panel.all();
    ok(sim.task === null && all.sitFree && !all.sitFixed && all.sitItems.length === 7 && all.showHideBtn && all.showClock && all.showView && all.showChips.length === 6 && !all.hasNotice, key + ': no task, the panel shows everything it always did');
    ok(all.menuItems.map((m) => m.label).join() === 'All sims,Info,Share link,Submit bug' && all.fields.every((f) => f.isInput && !f.isFixed), key + ': the menu and every setting as before');
    ok(all.hasRoads === (key === 'flat' || key === 'banked') && all.hasVariants === (key === 'vertical') && all.hasSnip === (key === 'puck' || key === 'orbit'), key + ': chips and buttons as before'); }
  const sim = new Sim(); ok(sim.choose('flat') && sim.set('v', 20) && sim.setRoad('icy') !== false && sim.sit.road === 'icy', 'no task: situations, settings, roads change'); sim.view('top'); ok(sim.cam.view === 'top', 'and the view');
  const o = new Sim(), su = TaskSetup.read(TaskSetup.encode({ s: 'conical', angle: 44, view: 'top', values: 0 })); Task.open(o, su); ok(!o.task && o.key === 'conical' && o.sit.vals.angle === 44 && o.cam.view === 'top' && !o.show.nums && o.set('m', 2), '?setup= opens the open bench too, with nothing locked');
  const f = new Sim(); f.choose('ferris'); f.set('v', 15); ok(/= \d/.test(f.sit.event), 'no task: the Ferris note still names √(g r)\'s value'); }

// ---- task (a): the top speed on a flat curve. Only the speed may change ----
{ const sim = open(FLAT, '&allow=&lock=' + FLAT_LOCK + '&hide=keys'), panel = new Panel(app(sim));
  ok(sim.key === 'flat' && sim.sit.road === 'wet' && sim.sit.vals.m === 1350 && sim.sit.vals.r === 40 && sim.sit.vals.v === 22 && !sim.playing, 'the task opens on its own set-up (not the bench default, not the orbit it was on)');
  ok(sim.set('m', 900) === false && sim.sit.vals.m === 1350 && /fixed/.test(sim.notice.text), 'the mass cannot be set, with a note'); ok(sim.set('r', 80) === false && sim.setRoad('dry') === false && sim.sit.road === 'wet', 'nor the radius, nor the road');
  ok(sim.choose('puck') === false && sim.key === 'flat', 'the situation cannot change');
  field(panel, 'Mass').onSlide({ target: { value: '700' } }); ok(sim.sit.vals.m === 1350, 'the mass slider is refused');
  const box = field(panel, 'Radius'); box.onType({ target: { value: '70' } }); box.onCommit({ target: { value: '70' } }); ok(sim.sit.vals.r === 40, 'typing a radius is refused');
  const all = panel.all(); ok(!all.hasRoads && /Wet road/.test(all.fixedNote) && all.sitFixed && !all.sitFree, 'the road shows as text; the situation as a title, no menu');
  ok(field(panel, 'Mass').isFixed && field(panel, 'Mass').fixedText === '1350' && !field(panel, 'Mass').isInput && field(panel, 'Speed').isInput, 'locked settings are plain text, the speed a box');
  ok(all.menuItems.map((m) => m.label).join() === 'Info,Reset the task,Open the full bench (ungraded),Submit bug', 'task menu: no All sims, no Share link; Reset the task and the open bench');
  ok(!all.keys.some((k) => /max|design|top|bottom|circ|esc/.test(k.tex)) && all.keys.some((k) => k.tex === 'v'), 'hide=keys: no v_max read-out, v stays');
  ok(all.hasNotice && /fixed/.test(all.notice), 'the panel shows the note');
  // the catch-all: a change made some other way is taken back
  sim.sit.vals.m = 2000; sim.sit.reset(); ok(Task.guard(sim) === false && sim.sit.vals.m === 1350, 'any change to a locked setting is taken back, whatever made it');
  sim.sit.road = 'dry'; ok(Task.guard(sim) === false && sim.sit.road === 'wet', 'and the road');
  // the student's change, and the summary
  const sp = field(panel, 'Speed'); sp.onType({ target: { value: '1' } }); ok(sim.sit.vals.v === 1, 'speed: "1" on the way to "13.5" is in range, followed live'); sp.onType({ target: { value: '13.5' } }); sp.onCommit({ target: { value: '13.5' } });
  ok(sim.sit.vals.v === 13.5 && Task.guard(sim), 'the speed can be typed');
  let s = BenchSummary.of(sim), d = s.derived; const vmax = Math.sqrt(0.5 * G * 40);
  ok(s.lab === 'circular-motion' && s.v === 1 && s.g === G && s.parts.length === 1 && JSON.stringify(s).length < 50000, 'the summary: lab, version, g, one part, small');
  ok(s.parts[0].kind === 'car' && s.parts[0].situation === 'flat' && s.parts[0].road === 'wet' && s.parts[0].muS === 0.5 && s.parts[0].mass === 1350 && s.parts[0].radius === 40 && s.parts[0].speed === 13.5, 'the part carries its settings by their share-link names');
  near(d.vmax, vmax, 1e-4, 'v_max = √(μs g r)'); near(d.fNeeded, 1350 * 13.5 * 13.5 / 40, 1e-2, 'friction needed m v²/r'); near(d.fMax, 0.5 * 1350 * G, 1e-6, 'most friction μs m g'); ok(!d.skids && d.onCircle, '13.5 m/s: it makes the curve');
  const fs = d.forces.find((f) => f.kind === 'static'); ok(fs && fs.sym === 'f_s' && fs.by === 'the road', 'static friction from the road'); near(fs.r, d.mv2r, 1e-2, 'all of it toward the centre'); near(d.sumFr, d.mv2r, 1e-2, 'ΣF_r = m v²/r'); near(d.sumFz, 0, 1e-6, 'ΣF_z = 0');
  ok(s.changed.count === 1 && s.changed.keys.join() === 'speed' && s.run.t === 0 && !s.run.running && s.run.why === null, 'changed: the speed and nothing else; clock at zero');
  sim.set('v', 14.5); s = BenchSummary.of(sim); ok(s.derived.skids && s.run.why === 'skid', '14.5 m/s (over 14.0): it skids');
  sim.play(); for (let i = 0; i < 90; i++) sim.tick(1 / 60); s = BenchSummary.of(sim); ok(s.run.running && s.run.t > 1.4 && !s.derived.onCircle && s.derived.forces.some((f) => f.kind === 'kinetic'), 'running: it skids on, with kinetic friction');
  for (let i = 0; i < 900 && sim.playing; i++) sim.tick(1 / 60); s = BenchSummary.of(sim); ok(s.run.ended && /^skid-/.test(s.run.why) && !s.run.running, 'the skid ends the run: ' + s.run.why);
  Task.reset(sim); s = BenchSummary.of(sim); ok(s.changed.count === 0 && sim.sit.vals.v === 22 && sim.time === 0 && !sim.notice, 'Reset goes back to the task\'s set-up');
  // the saved work, put back
  sim.set('v', 13.5); const code = TaskSetup.of(sim); Task.reset(sim); ok(Task.load(sim, code) && sim.sit.vals.v === 13.5 && BenchSummary.of(sim).changed.keys.join() === 'speed', 'a saved set-up comes back, and still counts as changed');
  ok(Task.load(sim, 'nonsense') === false && Task.load(sim, TaskSetup.encode({ ...FLAT, mass: 900 })) === false && Task.load(sim, TaskSetup.encode({ s: 'puck' })) === false && sim.sit.vals.m === 1350 && sim.key === 'flat', 'a nonsense saved set-up, or one that breaks a lock, is ignored'); }

// ---- task (b): the bank angle that needs no friction. Only the angle may change ----
{ const sim = open(BANK, '&allow=&lock=' + BANK_LOCK + '&hide=keys'), panel = new Panel(app(sim)), th = Math.atan(18 * 18 / (G * 60)) * 180 / Math.PI;
  ok(sim.set('v', 10) === false && sim.set('r', 90) === false && sim.set('m', 800) === false && sim.setRoad('dry') === false, 'speed, radius, mass and road are fixed');
  let s = BenchSummary.of(sim); ok(s.derived.slides === 'up' && s.run.why === 'slides-up' && s.derived.fNeeded > s.derived.fMax, 'at 5° it slides up the bank (too fast for it)'); ok(!/Design speed/.test(s.run.status), 'hide=keys: the note does not give the design speed');
  near(s.derived.thetaDesign, th, 1e-3, 'the summary has the angle that needs no friction');
  const all = panel.all(); ok(!all.keys.some((k) => /design/.test(k.tex)), 'no v_design read-out');
  ok(sim.set('bank', 29) && Task.guard(sim), 'the bank can be set'); s = BenchSummary.of(sim);
  ok(!s.derived.slides && Math.abs(s.derived.fNeeded) < 0.01 * 1200 * G && s.run.why === null, '29°: it goes round, and needs almost no friction'); near(s.derived.N * Math.sin(29 * Math.PI / 180), 1200 * 18 * 18 / 60 - s.derived.fNeeded * Math.cos(29 * Math.PI / 180), 1e-1, 'F_N sinθ + f cosθ = m v²/r');
  near(s.derived.sumFr, s.derived.mv2r, 1e-2, 'ΣF_r = m v²/r'); near(s.derived.sumFz, 0, 1e-3, 'ΣF_z = 0'); ok(s.changed.keys.join() === 'bank', 'changed: the bank');
  sim.set('bank', 40); s = BenchSummary.of(sim); ok(s.derived.slides === 'down' && s.derived.fNeeded < 0, '40°: it slides down the bank (too slow for it)'); }

// ---- task (c): weightless at the top of the Ferris wheel. Only the speed may change ----
{ const sim = open(WHEEL, '&allow=&lock=' + WHEEL_LOCK + '&hide=keys'), vt = Math.sqrt(G * 14);
  ok(sim.key === 'ferris' && sim.cam.view === 'side' && sim.set('r', 20) === false, 'the wheel opens side on; the radius is fixed');
  let s = BenchSummary.of(sim); near(s.derived.NTop, 62 * (G - 25 / 14), 1e-3, 'F_N at the top = m(g − v²/r)'); near(s.derived.vTopMax, vt, 1e-4, 'and √(g r)'); ok(s.parts[0].kind === 'rider', 'a rider');
  sim.set('v', 13); s = BenchSummary.of(sim); ok(s.derived.NTop < 0 && s.run.why === 'lap-bar' && !/= \d|√/.test(s.run.status), 'too fast: the lap bar, and the note gives no speed (nor the formula)');
  sim.set('v', 11.7); s = BenchSummary.of(sim); ok(Math.abs(s.derived.NTop) < 0.01 * 62 * G && s.run.why === null, '11.7 m/s: almost weightless at the top');
  // the forces at the top, from the clock: half a turn
  sim.play(); const T = Math.PI * 14 / 11.7; for (let t = 0; t < T - 1e-9; t += 1 / 120) sim.tick(Math.min(1 / 120, T - t)); sim.pause(); s = BenchSummary.of(sim);
  near(s.derived.r.z, 2.5 + 28, 0.05, 'half a turn later the rider is at the top'); const n = s.derived.forces.find((f) => f.kind === 'normal'); near(n.F.z, s.derived.NTop, 2, 'and the seat pushes F_N,top'); }

// ---- show / hide, the view, and every path for the rest of the switches ----
{ const sim = open(WHEEL, '&lock=view,variant&hide=forces,values,clock,table,note,velocity&show=axes,components'), panel = new Panel(app(sim)), all = panel.all();
  ok(sim.hidden && !sim.show.nums && !sim.show.v && sim.show.axes && sim.show.comps, 'hide / show set what is drawn');
  ok(!all.showHideBtn && !all.showClock && !all.showView && !all.hasTable && all.sitNote === '' && all.showChips.length === 1, 'and their switches go');
  sim.hide(false); sim.toggleShow('nums'); sim.toggleShow('v'); ok(sim.hidden && !sim.show.nums && !sim.show.v, 'hidden things cannot be switched back on, even by code');
  sim.toggleShow('a'); ok(!sim.show.a, 'switches that are not hidden still work'); const yaw = sim.cam.yaw; sim.view('top'); ok(sim.cam.view === 'side' && sim.cam.yaw === yaw, 'lock=view: the set views are refused');
  const loop = open({ s: 'vertical', variant: 'loop', radius: 8 }, '&lock=variant'); loop.setVariant('string'); ok(loop.sit.variant === 'loop' && loop.notice, 'lock=variant');
  const pl = new Panel(app(loop)).all(); ok(!pl.hasVariants && /Car in a loop/.test(pl.fixedNote), 'a fixed variant shows as text');
  loop.sit.variant = 'string'; loop.sit.defaults(); ok(Task.guard(loop) === false && loop.sit.variant === 'loop' && loop.sit.vals.r === 8, 'the catch-all takes back a variant change');
  const orb = open({ s: 'orbit', height: 400, speed: 7.2 }, '&lock=speed'); const v0 = orb.sit.vals.v; orb.set('alt', 800); ok(orb.sit.vals.v === v0 && orb.sit.vals.alt === 800, 'orbit: a fixed speed stays when the height changes');
  orb.circular(); ok(orb.sit.vals.v === v0, 'and Circular speed is refused'); ok(!new Panel(app(orb)).all().hasSnip, 'and its button is gone');
  const orb2 = open({ s: 'orbit', height: 400, speed: 7.2 }, '&hide=keys'); ok(!/km\/s/.test(orb2.sit.event) && !new Panel(app(orb2)).all().hasSnip, 'hide=keys: the orbit note gives no speed, and Circular speed goes');
  const p = open({ s: 'puck', speed: 3 }, '&lock=all'); p.snip(); ok(p.sit.cut && Task.guard(p), 'cutting the string is not a change of set-up (it is what the puck does)');
  ok(BenchSummary.of(p).derived.cut && BenchSummary.of(p).run.why === 'cut' && BenchSummary.of(p).changed.count === 0, 'and the summary says so'); }

// ---- every situation: a summary, small, with no NaN, in SI ----
{ for (const key of Object.keys(SITUATIONS)) for (const variant of (SITUATIONS[key].VARIANTS || [[null]]).map((x) => x[0])) { const sim = new Sim(); sim.choose(key); if (variant) sim.setVariant(variant);
    const look = (what) => { const s = BenchSummary.of(sim), txt = JSON.stringify(s); ok(txt.length < 50000 && !/NaN|Infinity/.test(txt) && s.parts[0].situation === key, key + (variant || '') + ' ' + what + ': a small summary, no NaN'); return s; };
    look('start'); sim.play(); for (let i = 0; i < 120; i++) sim.tick(1 / 60); const s = look('running'); ok(s.run.t > 0 && s.run.running !== undefined, key + ': the clock in the summary'); }
  const o = new Sim(); o.choose('orbit'); const s = BenchSummary.of(o); near(s.parts[0].height, 400e3, 1e-6, 'orbit: height in metres'); near(s.parts[0].speed, o.sit.vals.v * 1000, 0.01, 'and speed in m/s (six significant figures)'); near(s.derived.vCirc, Math.sqrt(3.986e14 / (6.371e6 + 4e5)), 0.01, 'v_circ'); ok(s.derived.bound && s.derived.e < 1e-3, 'a circle');
  const v = new Sim(); v.choose('vertical'); v.set('vb', 6); let t = BenchSummary.of(v).derived; ok(!t.makesIt && t.vTop !== null && t.pullTop < 0, 'vertical, 6 m/s: does not make it'); v.set('vb', 7); t = BenchSummary.of(v).derived; ok(t.makesIt && t.pullTop > 0, '7 m/s (over √(5 g r) = 6.26): makes it'); }

// ---- the canvas and the panel in the tasks: drawn without error, and no label over another ----
{ let font = 12; const grad = { addColorStop() {} };
  const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
    set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
  const r = new Renderer();
  for (const [name, setup, lock, key, vals] of [['flat', FLAT, FLAT_LOCK, 'v', [22, 13.5, 14]], ['bank', BANK, BANK_LOCK, 'bank', [5, 29, 40]], ['wheel', WHEEL, WHEEL_LOCK, 'v', [5, 11.7, 13]]]) for (const val of vals) for (const [W, H] of [[600, 440], [360, 300]]) {
    const sim = open(setup, '&lock=' + lock + '&hide=keys'); sim.set(key, val); const panel = new Panel(app(sim)); let fine = true, worst = '';
    const look = (what) => { sim.cam.resize(W, H); try { r.draw(g, sim, W, H); panel.all(); } catch (e) { fine = false; console.log(name, what, e.stack.split('\n').slice(0, 3).join(' | ')); return; }
      const B = r.boxes.slice(-r.labels.length); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5 && !worst) worst = what; } };
    look('set up'); sim.play(); for (let i = 0; i < 240; i++) { sim.tick(1 / 60); if (i % 30 === 0) look('running'); }
    ok(fine && !worst, name + ' task at ' + W + ' x ' + H + ', ' + key + ' = ' + val + ': drawn, no label over another ' + worst); } }

done('task');
