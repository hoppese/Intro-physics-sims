// Task mode (docs/BENCH-TASKS.md, protocol version 1): reading the address, the set-up code, what a task lets the
// student change (on every path), the state summary the page's goal tests read, and that without task=1 nothing changes.
const L = require('./load.js'), { V, Lab, Panel, Renderer, Graphs, Link, World, PRESETS, TaskParams, TaskSetup, TaskRules, BenchSummary, ok, near, done } = L;
let font = 12; const grad = { addColorStop() {} };
const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
  set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
const app = (lab) => ({ lab, state: {}, big: false, detail: false, toggleDetail() {}, graphs: new Graphs(), run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraph() {}, zoom() {}, copyShare() {}, submitBug() {} });
const r = new Renderer();

// the three tasks the after-class pages use (afterclass/tasks/momentum.js in intro-physics-i), with one student's numbers
const STOP = { mode: 'track', e: 0, bodies: [{ id: 'A', m: 0.75, x: -0.8, vx: 0.6 }, { id: 'B', m: 0.45, x: 0.5, vx: -0.4 }], graph: 'momentum' };
const TARGET = { mode: 'track', e: 0, bodies: [{ id: 'A', m: 0.35, x: -0.9, vx: 0.5 }, { id: 'B', m: 0.85, x: 0.2, vx: 0 }], graph: 'momentum' };
const ZERO = { mode: 'table', e: 1, bodies: [{ id: 'A', m: 0.3, R: 0.05, x: -0.7, y: -0.35, vx: 0.6, vy: 0.3 }, { id: 'B', m: 0.2, R: 0.05, x: 0.55, y: -0.45, vx: 0, vy: 0 }], graph: 'momentum' };
const LOCK_STOP = 'mass,position,size,restitution,remove,a', LOCK_ZERO = 'mass,size,restitution,remove,a';
const open = (setup, extra) => { const s = new Lab(); s.load('table', 'pool'); s.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode(setup) + (extra || ''))); return s; };
const run = (s, secs) => { s.play(); for (let i = 0; i < (secs || 8) * 60 && s.playing; i++) s.tick(1 / 60); };
const body = (st, id) => st.derived.bodies.find((b) => b.id === id);

// ---- reading the address ----
{ const p = TaskParams.read('?task=1&setup=abc&allow=Body,cart&lock=mass,B,a.VX&show=graphs&hide=numbers,table,nonsense');
  ok(p.on && p.setup === 'abc', 'task=1 and setup= are read'); ok(p.allow.join() === 'body,cart', 'allow= is a list, lower case');
  ok(p.lock.join() === 'mass,b,a.vx' && p.show.join() === 'graphs' && p.hide.join() === 'numbers,table,nonsense', 'lock, show, hide lists');
  ok(!TaskParams.read('?mode=track').on && TaskParams.read('?mode=track').allow === null, 'no task= is no task, and no allow= allows everything');
  ok(TaskParams.read('?task=1&allow=').allow.length === 0 && TaskParams.read('?task=0').on === false, 'allow= empty is a list of nothing; task=0 is off');
  const R = new TaskRules(p, TaskSetup.read(TaskSetup.encode(STOP)).setup);
  ok(R.canAdd() && R.ids.has('B') && R.fields.has('A.vx') && R.words.has('mass'), 'body ids and id.setting are read whatever their case');
  ok(R.hides('numbers') && R.hides('table') && !R.hides('nonsense') && R.shows('graphs'), 'unknown looks are ignored');
  ok(!new TaskRules(TaskParams.read('?task=1&allow=none'), null).canAdd() && !new TaskRules(TaskParams.read('?task=1&allow=cart'), null).canAdd(), 'allow=none, or only unknown words: nothing may be added');
  ok(new TaskRules(TaskParams.read('?task=1&hide=values&show=values'), null).hides('values') && !new TaskRules(TaskParams.read('?task=1&hide=values&show=values'), null).shows('values'), 'hide wins over show'); }

// ---- the set-up code: the plain form and the share-link form both open; nonsense never throws ----
{ const s = TaskSetup.read(TaskSetup.encode({ ...STOP, view: { x: 0, y: 0.3, w: 3 } }));
  ok(s && s.setup.mode === 'track' && s.setup.bodies.length === 2 && s.setup.e === 0 && s.setup.bodies[1].vx === -0.4 && s.view.w === 3 && s.graph === 'momentum', 'a plain setup code opens, with its view and graph');
  ok(s.setup.bodies.every((b) => b.y === 0 && b.vy === 0 && b.R === 0.09), 'carts on the track: y = 0 and the cart size');
  const a = new Lab(); a.load('table', 'glancing'); a.setVec('B', 'v', 'y', '0.3'); const url = Link.url(a), code = TaskSetup.b64(url.slice(url.indexOf('?') + 1)), t = TaskSetup.read(code);
  ok(t && t.setup.mode === 'table' && Math.abs(t.setup.bodies[1].vy - 0.3) < 1e-12 && t.setup.e === 0.7, 'a share link (its query string, base64url) is a setup code too');
  const t2 = TaskSetup.read(TaskSetup.b64(url)); ok(t2 && t2.setup.preset === 'glancing', 'and the whole share address works as well');
  ok([null, '', 'nonsense!!', TaskSetup.encode({ mode: 'moon' }), TaskSetup.encode([1, 2]), TaskSetup.encode({ mode: 'track', bodies: [] }), TaskSetup.b64('v=3'), 'x'.repeat(30000)].every((c) => TaskSetup.read(c) === null), 'nonsense setups give null, never an error');
  const u = TaskSetup.encode({ mode: 'track', bodies: [{ id: 'a', m: 0.5, name: 'Wagen ü' }, { id: 'a', m: 'x', vx: 'y' }, { id: 'Q', m: -4, x: 1e9 }] }), w = TaskSetup.read(u);
  ok(/^[\w-]+$/.test(u) && w.setup.bodies.map((b) => b.id).join() === 'A,B,C' && w.setup.bodies[0].name === 'Wagen ü', 'url-safe, unicode survives, ids fixed up (lower case, repeated, unknown)');
  ok(w.setup.bodies[1].m === 0.5 && w.setup.bodies[1].vx === 0 && w.setup.bodies[2].m === 0.005 && w.setup.bodies[2].x <= 10, 'bad numbers get defaults or are kept in range');
  const ov = TaskSetup.read(TaskSetup.encode({ mode: 'table', bodies: [{ id: 'A', m: 0.2, x: 0, y: 0 }, { id: 'B', m: 0.2, x: 0.01, y: 0 }] })).setup;
  ok(V.dist(ov.bodies[0], ov.bodies[1]) >= ov.bodies[0].R + ov.bodies[1].R, 'bodies set up on top of each other are set down clear');
  const sp = TaskSetup.read(TaskSetup.encode({ mode: 'space', preset: 'rocket', bodies: [{ id: 'A', m: 2000, rocket: { fuel: 5000, rate: 20, u: 3000 } }] })).setup;
  ok(sp.bodies[0].rocket.fuel === 1900 && sp.bodies[0].kind === 'rocket' && sp.warp === 1, 'a rocket: fuel at most 95% of the mass; the preset’s clock kept');
  const back = TaskSetup.read(TaskSetup.encode(TaskSetup.of(s.setup))); ok(JSON.stringify(back.setup.bodies) === JSON.stringify(s.setup.bodies) && back.setup.e === s.setup.e, 'TaskSetup.of round-trips'); }

// ---- without task=1 the bench is the open bench it always was ----
{ const s = new Lab(); s.load('track', 'explosion'); ok(s.task === null && s.can('A', 'm') && s.canAdd() && s.canRemove('A') && s.canV('A') && s.canMove('A'), 'no task: everything may change');
  const P = new Panel(app(s)); s.select('A'); const all = P.all();
  ok(all.modeTabs.length === 3 && all.presetItems.length === 7 && all.showWorlds && !all.isTask && all.canAdd && all.canDelete && all.showHideBtn, 'no task: worlds, presets, add, delete and Hide values are there');
  ok(all.menuItems.map((m) => m.label).join() === 'All sims,Info,Share link,Submit bug', 'no task: the menu is as it was');
  ok(all.selFields.every((f) => f.isInput && !f.isFixed) && all.vecFields[1].comps[0].isInput && all.chargeFields.every((f) => f.isInput) && all.eFree, 'no task: every value is a box');
  ok(all.showChips.length === 6 && all.graphTabs.length === 4 && all.showTable && all.showBars && all.showChipRow && all.showGraphRow && !/display:none/.test(all.clockBoxStyle + all.viewBoxStyle), 'no task: every switch, graph, the clock and zoom');
  ok(s.load('table', 'crossing') && s.mode === 'table', 'no task: presets load');
  s.view.resize(600, 400); r.draw(g, s); ok(r.handles.length === 2, 'no task: both arrow tips can be dragged'); }

// ---- task (a): stop them both. Only B's starting velocity is free ----
{ const s = open(STOP, '&allow=&lock=' + LOCK_STOP), P = new Panel(app(s));
  ok(s.task && s.mode === 'track' && s.setup.bodies[0].m === 0.75 && s.setup.e === 0 && s.graph === 'momentum', 'the task opens on its own set-up, not the bench as it was');
  ok(!s.can('A', 'vx') && !s.can('B', 'm') && !s.can('B', 'x') && !s.can(null, 'e') && s.can('B', 'vx') && !s.canAdd() && !s.canRemove('B'), 'only B’s velocity is free');
  // every path: typing, the arrow tip, dragging, the e slider and chips, add, delete, presets and worlds
  ok(s.setField('B', 'm', '0.9') === false && s.body('B').m === 0.45, 'typing a mass is refused'); ok(/fixed for this task/.test(s.world.note), 'and says why');
  ok(s.setVec('A', 'v', 'x', '0.9') === false && s.body('A').vx === 0.6, 'typing A’s velocity is refused (A is locked whole)');
  ok(s.setVec('B', 'r', 'x', '0.1') === false && s.body('B').x === 0.5, 'typing a position is refused');
  ok(s.place('B', { x: 0, y: 0 }) === false && s.body('B').x === 0.5, 'dragging a cart is refused');
  ok(s.setV0('A', { x: 2, y: 0 }) === false && s.body('A').vx === 0.6, 'dragging A’s arrow tip is refused');
  ok(s.setE(1) === false && s.setup.e === 0, 'the e slider and chips are refused');
  ok(s.add() === null && s.setup.bodies.length === 2, '+ Add is refused'); ok(s.remove('B') === false && s.setup.bodies.length === 2, 'Delete is refused');
  ok(s.load('track', 'equal') === false && s.setup.bodies[0].m === 0.75, 'presets and worlds are refused, even by code');
  ok(s.edit((S) => { S.bodies[0].m = 3; }) === false && s.body('A').m === 0.75, 'the catch-all takes back any change that breaks a lock, whatever made it');
  ok(s.edit((S) => { S.bodies.push({ ...S.bodies[1], id: 'C', x: 1.2 }); }) === false && s.setup.bodies.length === 2, 'the catch-all: nothing added when allow= is empty');
  ok(s.setVec('B', 'v', 'x', '-1.2') === true && s.body('B').vx === -1.2 && !/fixed/.test(s.world.note), 'B’s velocity can be typed');
  ok(s.setV0('B', { x: -0.734, y: 0.5 }) && s.body('B').vx === -0.73, 'and set with its arrow tip');
  s.view.resize(600, 400); r.draw(g, s); ok(r.handles.length === 1 && r.handles[0].id === 'B', 'only B’s arrow tip is offered');
  // the panel: fixed values as plain text, no add, no delete, no presets; the menu: Reset the task, the full bench
  s.select('A'); let all = P.all(); ok(all.selFields.every((f) => f.isFixed && !f.isInput) && all.vecFields.every((v) => v.comps.every((c) => c.isFixed)), 'A: every value plain text');
  s.select('B'); all = P.all(); ok(all.selFields[0].isFixed && all.vecFields[0].comps[0].isFixed && all.vecFields[1].comps[0].isInput && all.vecFields[1].comps[1].isFixed, 'B: only v₀x is a box');
  ok(!all.canAdd && !all.canDelete && !all.showWorlds && all.isTask && all.modeTabs.length === 0 && all.presetItems.length === 0 && !all.eFree && all.eFixed && all.eChips.length === 0, 'no add, delete, worlds, presets; e is plain text');
  ok(all.menuItems.map((m) => m.label).join() === 'Info,Start the task again,Open the full bench (ungraded),Submit bug', 'the menu: Info, Start the task again, the full bench, Submit bug');
  ok(!all.menuItems.some((m) => /Share|All sims/.test(m.label)), 'no share link, no way to other sims');
  // the summary before and after: P = m_A v_A + m_B v_B, sticking: both at P/M
  s.setVec('B', 'v', 'x', '-1'); let st = BenchSummary.of(s); near(st.derived.before.P.x, 0.75 * 0.6 - 0.45, 1e-9, 'summary: total momentum before'); ok(st.changed.count === 1 && st.changed.keys.join() === 'B.vx', 'summary: changed names B.vx');
  ok(st.derived.after === null && st.run.t === 0 && !st.run.running, 'summary: no after until a collision');
  run(s); st = BenchSummary.of(s); const vf = (0.75 * 0.6 - 0.45) / 1.2;
  ok(st.derived.after && st.derived.hits === 1 && st.derived.collisions[0].kind === 'stick' && st.derived.collisions[0].sticky, 'summary: one sticky collision');
  near(st.derived.after.bodies[0].v.x, vf, 1e-9, 'summary: after, A moves at P/M'); near(body(st, 'B').v.x, vf, 1e-9, 'and B with it'); ok(body(st, 'A').stuckTo.join() === 'B', 'they are stuck together');
  near(st.derived.collisions[0].before.v.B.x, -1, 1e-12, 'summary: the collision’s before'); near(st.derived.after.K, 0.5 * 1.2 * vf * vf, 1e-9, 'summary: K after');
  near(st.derived.before.K - st.derived.after.K, st.derived.heat, 1e-6, 'the kinetic energy lost is the heat');
  ok(st.run.events.some((x) => x.name === 'collision' && x.a === 'A' && x.b === 'B' && x.kind === 'stick'), 'summary: the collision is an event');
  s.setVec('B', 'v', 'x', String(-0.75 * 0.6 / 0.45)); run(s); st = BenchSummary.of(s); ok(st.derived.before.P.x === 0 && body(st, 'A').speed === 0 && body(st, 'B').speed === 0, 'P = 0 before: both stop dead (exactly 0 in the summary)');
  ok(JSON.stringify(st).length < 50000 && JSON.stringify(st).length > 500, 'small (' + JSON.stringify(st).length + ' characters)');
  // Reset goes back to the task's set-up; a saved set-up comes back; one that breaks a lock does not
  const saved = s.setupCode(); ok(s.resetTask() && s.body('B').vx === -0.4 && BenchSummary.of(s).changed.count === 0, 'Reset: back to the task’s set-up, nothing changed');
  ok(s.loadTask(saved) && Math.abs(s.body('B').vx + 1) < 1e-9 && BenchSummary.of(s).changed.keys.join() === 'B.vx', 'load: the student’s saved set-up comes back, changed still counted from the task');
  const forged = TaskSetup.encode({ ...STOP, bodies: [{ ...STOP.bodies[0], m: 5 }, STOP.bodies[1]] }); ok(!s.loadTask(forged) && s.body('A').m === 0.75, 'load: a set-up that breaks a lock is refused');
  ok(!s.loadTask(TaskSetup.encode({ ...ZERO })) && s.mode === 'track', 'load: another world is refused'); ok(!s.loadTask('garbage'), 'load: nonsense is refused');
  // ids never change from one message to the next
  ok(BenchSummary.of(s).parts.map((p) => p.id).join() === 'A,B' && BenchSummary.of(s).derived.bodies.map((b) => b.id).join() === 'A,B', 'stable ids'); }

// ---- one setting of one body; whole bodies; all; remove; allow=body ----
{ const s = open(ZERO, '&lock=b.vy,a&allow=body');
  ok(s.can('B', 'vx') && !s.can('B', 'vy') && s.canV('B') && s.canMove('B') && !s.canMove('A'), 'lock=b.vy: only that setting of B (its arrow and its place can still be dragged)');
  { const y = s.body('B').vy; ok(s.setV0('B', { x: 0.7, y: 0.9 }) === true && Math.abs(s.body('B').vx - 0.7) < 0.06 && s.body('B').vy === y, 'and dragging the arrow moves only v₀x'); }
  ok(s.setVec('B', 'v', 'y', '1') === false && s.setVec('B', 'v', 'x', '1') === true && s.place('B', { x: 0.3, y: 0.1 }) === true, 'typing v₀y refused, v₀x and dragging allowed');
  const id = s.add(); ok(id === 'C' && s.setup.bodies.length === 3 && s.remove('C') && s.remove('A') === false, 'allow=body: + Add works; the added body can go, a locked one cannot');
  const t = open(STOP, '&lock=all'); ok(['m', 'x', 'vx', 'R'].every((k) => !t.can('A', k) && !t.can('B', k)) && !t.can(null, 'e') && !t.canRemove('A'), 'lock=all: nothing in the set-up');
  ok(t.canAdd() && t.add() === 'C' && t.can('C', 'vx'), 'lock=all: but an added body is free (allow absent: anything)');
  const u = open(STOP, '&lock=remove'); ok(!u.canRemove('A') && u.can('A', 'm'), 'lock=remove: nothing in the set-up can be deleted, everything else can change');
  const x = open({ ...STOP, bodies: [...STOP.bodies, { id: 'C', m: 0.3, x: 1.1 }] }, '&lock=velocity'); ok(x.setV0('C', { x: 1, y: 0 }) === false && x.setField('C', 'm', '0.4'), 'lock=velocity: no velocity, masses still free'); }

// ---- the spring, the rocket and the view ----
{ const s = open({ mode: 'track', preset: 'explosion', bodies: [{ id: 'A', m: 0.8, x: -0.1 }, { id: 'B', m: 0.3, x: 0.1 }], charges: [{ a: 'A', b: 'B', E: 0.12, at: 0.4 }] }, '&lock=spring');
  ok(s.setup.charges.length === 1 && s.setCharge('E', '0.3') === false && s.setup.charges[0].E === 0.12, 'lock=spring: the spring’s energy cannot be typed');
  ok(new Panel(app(s)).all().chargeFields.every((f) => f.isFixed), 'and shows as plain text');
  run(s, 3); const st = BenchSummary.of(s); const ex = st.derived.collisions.find((c) => c.kind === 'explosion');
  ok(ex && st.run.events.some((e) => e.name === 'explosion'), 'the spring letting go is logged as an explosion'); near(st.derived.after.P.x, 0, 1e-12, 'after the explosion the total momentum is still zero');
  near(st.derived.after.K, 0.12, 1e-3, 'and the kinetic energy is the spring’s'); near(-st.derived.after.bodies[0].v.x / st.derived.after.bodies[1].v.x, 0.3 / 0.8, 1e-6, 'the lighter cart is faster in proportion');
  const k = open({ mode: 'space', preset: 'rocket', bodies: [{ id: 'A', m: 1250, rocket: { fuel: 800, rate: 40, u: 2600, ang: 0, start: 1 } }] }, '&lock=rocket&hide=zoom');
  ok(k.setField('A', 'fuel', '100') === false && k.setField('A', 'm', '2000') === true, 'lock=rocket: fuel and the rest refused; mass free');
  ok(k.task.rules.viewLocked && /display:none/.test(new Panel(app(k)).canvas().viewBoxStyle), 'hide=zoom: the view is fixed and its buttons gone'); }

// ---- show= / hide= ----
{ const s = open(TARGET, '&hide=table,numbers,graphs,values,bars,clock,velocity'), all = new Panel(app(s)).all();
  ok(!s.show.nums && s.graph === 'off' && s.hidden, 'hide: numbers off, graphs off, values hidden');
  ok(!all.showTable && !all.showBars && all.barGroups.length === 0 && all.graphTabs.length === 0 && !all.showGraphRow && /display:none/.test(all.clockBoxStyle), 'hide: no table, no bars, no graph tabs, no clock');
  ok(!all.showChips.some((c) => /Numbers|Velocity/.test(c.label)) && all.showChips.length === 4 && !all.showHideBtn, 'hide: those switches are gone, and so is Hide values');
  s.resetTask(); ok(s.graph === 'off', 'Reset keeps the graphs hidden');
  const t = open(TARGET, '&show=velocity,values'); ok(t.show.v && t.hidden === false && !new Panel(app(t)).all().showHideBtn, 'show: velocity arrows on; values shown and the switch gone'); }

// ---- the summary: every world, every preset (as a task with no setup=), and conservation in it ----
for (const mode of Object.keys(PRESETS)) for (const p of PRESETS[mode]) { const s = new Lab(); s.load(mode, p.key); s.startTask(TaskParams.read('?task=1'));
  ok(s.mode === mode && s.setup.preset === p.key, mode + '/' + p.key + ': with no setup=, the bench as it opened is the task'); run(s, mode === 'space' ? 2 : 6); const st = BenchSummary.of(s), txt = JSON.stringify(st);
  ok(!/null|NaN|Infinity/.test(JSON.stringify(st.derived)) || st.derived.after === null, mode + '/' + p.key + ': no NaN or Infinity'); ok(txt.length < 50000, mode + '/' + p.key + ': under 50 kB');
  const P0 = st.derived.before.P, P1 = st.derived.P, Pe = st.derived.Pexhaust, big = Math.max(1e-30, ...st.derived.before.bodies.map((b) => Math.hypot(b.p.x, b.p.y)), ...st.derived.bodies.map((b) => Math.hypot(b.p.x, b.p.y)));
  ok(Math.hypot(P1.x - P0.x, P1.y - P0.y) <= 1e-5 * big, mode + '/' + p.key + ': total momentum (with any exhaust) the same as before'); void Pe; }

// ---- labels clear of each other in the tasks' set-ups, before and after a run ----
for (const [name, setup, extra] of [['stop', STOP, '&lock=' + LOCK_STOP], ['target', TARGET, '&hide=table,numbers'], ['zero', ZERO, '&lock=' + LOCK_ZERO]]) {
  const s = open(setup, extra); let worst = '';
  const look = (what) => { for (const [W, H] of [[560, 373], [358, 239]]) { s.view.resize(W, H); r.draw(g, s); const B = r.placed;
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5 && !worst) worst = what + ' ' + W; } } };
  look('start'); s.play(); for (let i = 0; i < 360 && s.playing; i++) { s.tick(1 / 60); if (i % 30 === 0) look('t' + i); } look('end');
  ok(!worst, name + ': no label covers another (' + worst + ')'); }

// ---- the task's one setting, for the yellow bar above the picture (08-task-knob.js) ----
{ const s = new Lab(); s.load('track', 'pool'); s.startTask(TaskParams.read('?task=1&lock=mass,a&setup=' + TaskSetup.encode({ mode: 'track', bodies: [{ id: 'A', m: 0.5, x: -0.5, vx: 0.4 }, { id: 'B', m: 0.7, x: 0.3, vx: -0.2 }] })));
  const k = s.knob(() => {}); near(k.get('B.vx').v, -0.2, 1e-9, 'B’s velocity'); ok(k.get('B.m') === null && k.get('A.vx') === null && k.get('Z.m') === null, 'nothing that is locked or not there');
  k.put('B.vx', -0.35); if (k.end) k.end('B.vx'); near(s.body('B').vx, -0.35, 1e-9, 'set through the bench'); }

// ---- axes on the table, an orbit's speed and height, nothing about bouncing for a spring (2026-12-27) ----
{ const texts = (lab, W = 560) => { const out = [], gg = new Proxy({}, { get: (t, k) => (k === 'fillText' ? (x) => out.push(String(x)) : g[k]), set: () => true }); lab.view.resize(W, 373); r.draw(gg, lab); return out; };
  const three = { mode: 'table', e: 1, bodies: [{ id: 'A', m: 0.3, x: -0.9, y: 0.3 }, { id: 'B', m: 0.4, x: 0.6, y: 0.4 }, { id: 'C', m: 0.5, x: 0.7, y: -0.55 }], graph: 'off' };
  const s = new Lab(); s.startTask(TaskParams.read('?task=1&lock=mass,velocity,restitution,a,b&hide=elastic,clock&show=axes&setup=' + TaskSetup.encode(three))); const t = texts(s);
  ok(['x (m)', 'y (m)', '0.5', '(' + '\u2212' + '0.9, 0.3)', '(0.7, \u22120.55)'].every((x) => t.includes(x)), 'axes: named, with ticks, and each puck\u2019s position (' + t.join('|') + ')'); ok(!new Panel(app(s)).all().hasE, 'hide=elastic: nothing about bouncing');
  s.place('C', { x: 0.1, y: -0.2 }); ok(texts(s).includes('(0.1, \u22120.2)'), 'and it follows a drag');
  const o = new Lab(); o.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode(three))); ok(!texts(o).includes('x (m)'), 'no axes unless the task asks');
  const sp = { mode: 'track', e: 1, bodies: [{ id: 'A', m: 0.6, x: -0.1 }, { id: 'B', m: 0.4, x: 0.1 }], charges: [{ a: 'A', b: 'B', E: 0.1, at: 0.4 }] };
  const x = new Lab(); x.startTask(TaskParams.read('?task=1&lock=restitution&setup=' + TaskSetup.encode(sp))); ok(!new Panel(app(x)).all().hasE, 'a spring that lets go: nothing about bouncing');
  x.play(); for (let i = 0; i < 120; i++) x.tick(1 / 60); ok(texts(x).some((q) => /= \u2212/.test(q)), 'on the track, a momentum to the left has its minus sign'); }
{ const R = 6.37e6, orb = (v) => ({ mode: 'space', gravity: true, bodies: [{ id: 'A', name: 'Earth', kind: 'planet', m: 5.97e24, R, x: 0, y: 0 }, { id: 'B', name: 'Satellite', kind: 'craft', m: 500, R: 0, x: 0, y: R + 6.5e5, vx: v }] });
  const s = new Lab(); s.startTask(TaskParams.read('?task=1&show=height&setup=' + TaskSetup.encode(orb(7530)))); const o = Renderer.orbit(s.world); ok(o && Math.abs(o.h - 6.5e5) < 1 && Math.abs(o.speed - 7530) < 1, 'an orbit: speed and height above the ground');
  ok(World.crash(s.world.main[1], s.world.main[0]) === 'It hits the ground. The satellite has come down on Earth.', 'a satellite that comes down is not called a collision of two bodies'); }

done('task');
