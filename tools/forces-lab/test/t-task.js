// Task mode (docs/BENCH-TASKS.md, protocol version 1): reading the address, the set-up code, what a task lets the
// student change, the state summary the page's goal tests read, and that without task=1 nothing changes.
const L = require('./load.js'), { V, Workbench, PointerTool, Scene, Panel, Renderer, Push, Block, TaskParams, TaskSetup, TaskRules, BenchSummary, ShareLink, PRESETS, ok, near, done } = L;
const fakeApp = (b) => ({ bench: b, state: { peek: {} }, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraph() {}, typeField() {}, endField() {}, copyShare() {}, submitBug() {} });
const grad = { addColorStop() {} }, g = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 30 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });

// the two tasks the after-class pages use (afterclass/tasks/forces.js in intro-physics-i), with one student's numbers
const CRATE = { els: [{ t: 'surface', id: 1, x: -4.5, y: 0, angle: 0, length: 9, muS: 0.4, muK: 0.3 }, { t: 'block', id: 2, x: -3.6, y: 0.25, mass: 4.5, w: 0.6, h: 0.5, vx: 1.4 },
  { t: 'push', id: 3, on: 2, F: 24, angle: 0 }], graph: 'motion', axis: 'x' };
const CART = { els: [{ t: 'surface', id: 1, x: -4.5, y: 0, angle: 0, length: 9, muS: 0, muK: 0 }, { t: 'block', id: 2, x: -2.8, y: 0.2, mass: 8, w: 1.6, h: 0.4, muS: 0.45, muK: 0.3 },
  { t: 'block', id: 3, x: -2.8, y: 0.55, mass: 2.5, w: 0.5, h: 0.3 }, { t: 'push', id: 4, on: 2, F: 60, angle: 0 }], graph: 'motion', axis: 'x' };
const LOCK_A = 'mass,friction,gravity,velocity,layout,size,remove,3.angle,3.rate', LOCK_B = 'mass,friction,gravity,velocity,layout,size,remove,4.angle,4.rate';
const open = (setup, extra) => { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('incline'); b.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode(setup) + (extra || ''))); return b; };
const body = (s, id) => s.derived.bodies.find((x) => x.id === id);

// ---- reading the address ----
{ const p = TaskParams.read('?task=1&setup=abc&allow=block,Rope&lock=mass,3,4.angle&show=graphs&hide=values,forces,nonsense');
  ok(p.on && p.setup === 'abc', 'task=1 and setup= are read'); ok(p.allow.join() === 'block,rope', 'allow= is a list, lower case');
  ok(p.lock.join() === 'mass,3,4.angle' && p.show.join() === 'graphs' && p.hide.join() === 'values,forces,nonsense', 'lock, show, hide lists');
  ok(!TaskParams.read('?preset=push').on && TaskParams.read('?preset=push').allow === null, 'no task= is no task, and no allow= allows everything');
  ok(TaskParams.read('?task=1&allow=').allow.length === 0 && TaskParams.read('?task=0').on === false, 'allow= empty is a list of nothing; task=0 is off');
  const r = new TaskRules(TaskParams.read('?task=1&allow=none,block&hide=values,bogus&show=values,graphs'), Scene.from(CRATE));
  ok(r.canAdd('block') && !r.canAdd('rope') && !r.canAdd('none'), 'unknown allow words are ignored'); ok(r.hides('values') && !r.shows('values') && r.shows('graphs') && !r.hides('bogus'), 'hide wins over show; unknown looks ignored');
  ok(new TaskRules(TaskParams.read('?task=1&allow=none'), Scene.from(CRATE)).allow.size === 0, 'allow=none: nothing may be added'); }

// ---- the set-up code: the plain form and the share-link form both open ----
{ const s = TaskSetup.read(TaskSetup.encode({ ...CRATE, view: { x0: -4.5, y0: 0, x1: 4.5, y1: 1 } }));
  ok(s && s.scene.els.length === 3 && s.scene.get(3) instanceof Push && s.graph === 'motion' && s.axis === 'x' && s.view.x1 === 4.5, 'a plain setup code opens, with its view and graph');
  const share = Scene.from(CRATE).encode(), t = TaskSetup.read(share); ok(t && t.scene.snapshot() === Scene.from(CRATE).snapshot() && t.graph === undefined, 'a share-link code is a setup code too');
  ok([null, '', 'nonsense!!', TaskSetup.encode({ els: [] }), TaskSetup.encode([1, 2]), 'x'.repeat(30000)].every((c) => TaskSetup.read(c) === null), 'nonsense setups give null, never an error');
  const u = TaskSetup.encode({ els: [{ t: 'block', id: 5, x: 0, y: 1, mass: 2.5 }], note: 'café ✓' }); ok(/^[\w-]+$/.test(u) && TaskSetup.read(u).scene.get(5).mass === 2.5, 'url-safe, and unicode survives'); }

// ---- without task=1 the bench is the open bench it always was ----
{ const b = new Workbench(); b.loadPreset('push'); ok(b.task === null && b.can(b.scene.get(2), 'mass') && b.canAdd('rope') && b.canRemove(b.scene.get(2)), 'no task: everything may change');
  const panel = new Panel(fakeApp(b)), all = panel.all(); ok(all.showPresets && all.showAdd && all.showUndo && all.newLabel === 'New' && all.showHideBtn && all.showGraphBar && all.menuItems.some((m) => m.label === 'Share link'), 'no task: the panel shows everything it always did');
  ok(all.selFields.length === 0 && all.gItems.length === 4 && !all.gFixed, 'and gravity has its four choices');
  b.select(b.scene.get(2)); ok(panel.inspector().selFields.every((f) => f.isInput && !f.isFixed), 'every setting is a box'); ok(b.loadPreset('atwood'), 'presets load'); }

// ---- task (a): the crate. Only the push's size may change ----
{ const b = open(CRATE, '&allow=&lock=' + LOCK_A), crate = () => b.scene.get(2), push = () => b.scene.get(3);
  ok(b.task && b.scene.els.length === 3 && crate().mass === 4.5 && b.graph === 'motion', 'the task opens on its own set-up, not the bench default');
  ok(!b.can(crate(), 'mass') && !b.can(crate(), 'muK') && !b.can(b.scene.get(1), 'muK') && !b.can(null, 'g') && !b.can(crate(), 'vx') && !b.canMove(crate()), 'mass, friction, gravity, velocity, position are fixed');
  ok(b.can(push(), 'F') && !b.can(push(), 'angle') && !b.can(push(), 'rate') && !b.canRemove(push()) && !b.canAdd('block'), 'the push size is free; its direction and growth, removing and adding are not');
  b.select(crate()); ok(b.type('mass', 9) === false && crate().mass === 4.5, 'typing a mass is refused'); b.endTyping();
  b.setG(1.62); ok(b.scene.opts.g === 9.8, 'gravity stays'); b.select(push()); b.remove(); ok(b.scene.get(3), 'the push cannot be removed');
  b.select(crate()); b.nudge(0.5, 0); ok(crate().x === -3.6, 'arrow keys do not move it'); b.duplicate(); ok(b.scene.els.length === 3, 'it cannot be copied (nothing may be added)');
  ok(b.add('block') === null && b.scene.els.length === 3, 'Add does nothing'); b.select(b.scene.get(1)); b.pick(b.scene.get(1).choices()[0].items[0]); ok(b.scene.get(1).muK === 0.3, 'the friction chips are refused');
  // a drag on the crate pans instead of moving it; the force's aiming handle is not there
  const t = new PointerTool(b), at = (p) => { const c = b.view.toCanvas(p); return { sx: c.x, sy: c.y, ...b.view.toWorld(c.x, c.y), coarse: false, shift: false }; };
  t.down(at(crate().pos)); t.move(at({ x: -2, y: 1 })); t.up(at({ x: -2, y: 1 })); ok(crate().x === -3.6 && crate().y === 0.25 && b.selId === 2, 'dragging the crate selects it but does not move it');
  b.select(push()); ok(t.handle(push()) === null, 'the push has no aiming handle');
  // the catch-all: whatever path a change takes, a locked setting comes back
  b.edit(() => { crate().set('mass', 7); }); ok(crate().mass === 4.5 && /fixed/.test(b.notice.text), 'any edit to a locked setting is taken back, with a note');
  // the panel: no presets, no add, Reset instead of New, fixed settings are plain values
  const panel = new Panel(fakeApp(b)); let all = panel.all();
  ok(!all.showPresets && !all.showAdd && all.newLabel === 'Reset' && !all.menuItems.some((m) => /Share|All sims|Clear/.test(m.label)), 'task: no presets, no add, no share, Reset not New');
  ok(all.gFixed && all.gItems.length === 0, 'gravity shown as a value'); b.select(crate()); all = panel.all(); ok(all.selFields.every((f) => f.isFixed) && !all.hasChips && !all.canDelete && !all.canCopy, 'the crate: every setting fixed, no friction chips, no Delete or Copy');
  b.select(push()); all = panel.all(); ok(all.selFields.find((f) => f.label === 'Magnitude F').isInput && all.selFields.filter((f) => f.isFixed).length === 2 && !all.canTurn, 'the push: F is a box, direction and growth are fixed, no turning');
  // the student's change, the summary, Reset
  b.type('F', 13.23); b.endTyping(); ok(push().F === 13.23, 'the push size can be typed');
  let s = BenchSummary.of(b); const c = body(s, 2), fk = 0.3 * 4.5 * 9.8;
  ok(s.lab === 'forces-lab' && s.v === 1 && s.g === 9.8 && s.parts.length === 3 && JSON.stringify(s).length < 50000, 'the summary: lab, version, g, every part, small');
  ok(s.parts.find((p) => p.id === 3).F === 13.23 && s.parts.find((p) => p.id === 2).mass === 4.5 && s.parts.find((p) => p.id === 1).sort === 'floor', 'parts carry their SI settings');
  const kinds = c.forces.map((f) => f.kind).sort().join(); ok(kinds === 'applied,gravity,kinetic,normal', 'the crate: gravity, normal, kinetic friction (it slides), applied: ' + kinds);
  near(c.forces.find((f) => f.kind === 'kinetic').F.x, -fk, 1e-3, 'kinetic friction μk m g, backwards'); ok(c.forces.find((f) => f.kind === 'kinetic').by === 1 && c.forces.find((f) => f.kind === 'gravity').by === null, 'each force names its agent (gravity: none)');
  ok(c.forces.find((f) => f.kind === 'kinetic').sym === 'f_k' && c.forces.find((f) => f.kind === 'normal').sym === 'F_N', 'and its symbol');
  near(c.net.x, 13.23 - fk, 1e-3, 'net force = push − f_k'); near(c.a.x, (13.23 - fk) / 4.5, 1e-4, 'a = F_net / m'); near(c.v.x, 1.4, 1e-9, 'v at the start'); ok(c.contacts.length === 1 && c.contacts[0].with === 1 && c.contacts[0].sliding, 'it slides on the floor');
  ok(s.changed.count === 1 && s.changed.keys.join() === '3.F' && s.run.t === 0 && !s.run.running, 'changed: the push size, and nothing else; clock at zero');
  b.play(); for (let i = 0; i < 60; i++) b.tick(1 / 60); s = BenchSummary.of(b);
  ok(s.run.running && s.run.t > 0.9, 'the run shows in the summary'); near(body(s, 2).v.x, 1.4, 1e-3, 'with F = f_k the crate keeps its velocity');
  b.resetTask(); s = BenchSummary.of(b); ok(s.changed.count === 0 && b.scene.get(3).F === 24 && b.time === 0, 'Reset goes back to the task’s set-up');
  b.undo(); ok(b.scene.get(3).F === 13.23, 'and Reset can be undone');
  ok(b.loadPreset('atwood') === false && b.scene.get(3), 'presets cannot be loaded in a task');
  // the saved work, put back
  const code = b.scene.encode(); b.resetTask(); ok(b.loadTask(code) && b.scene.get(3).F === 13.23 && BenchSummary.of(b).changed.keys.join() === '3.F', 'a saved set-up comes back, and still counts as changed');
  ok(b.loadTask('nonsense') === false && b.scene.get(3).F === 13.23, 'a nonsense saved set-up is ignored');
  // (regressions, 2026-12-07) Reset with the set-up unchanged still puts the clock back to zero; a saved set-up the
  // locks would not allow is refused
  b.resetTask(); b.play(); for (let i = 0; i < 30; i++) b.tick(1 / 60); ok(b.time > 0.4, 'a run of the unchanged set-up');
  b.resetTask(); ok(b.time === 0 && !b.playing, 'Reset of an unchanged set-up: the clock back at zero, stopped');
  b.play(); for (let i = 0; i < 30; i++) b.tick(1 / 60); ok(b.loadTask(code) && b.time === 0 && !b.playing, 'a saved set-up loads with the clock at zero');
  const heavy = Scene.from(CRATE); heavy.get(2).set('mass', 50); const extra = Scene.from(CRATE); extra.add({ t: 'block', id: 9, x: 2, y: 0.25, mass: 3 });
  ok(b.loadTask(heavy.encode()) === false && b.loadTask(extra.encode()) === false && b.scene.get(2).mass === 4.5 && !b.scene.get(9), 'a saved set-up that breaks the locks (a fixed mass changed, a block added with allow= empty) is refused'); }
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('atwood'); b.play(); for (let i = 0; i < 30; i++) b.tick(1 / 60);
  ok(b.time > 0.4, 'open bench: Atwood running'); b.loadPreset('atwood'); ok(b.time === 0 && !b.playing, 'the same preset picked again starts again at t = 0'); }

// ---- task (b): the box on the cart; static friction forward ----
{ const b = open(CART, '&allow=&lock=' + LOCK_B);
  let s = BenchSummary.of(b), box = body(s, 3), cart = body(s, 2);
  ok(box.contacts.find((x) => x.with === 2).sliding, '60 N: the box slips on the cart'); ok(box.forces.some((f) => f.kind === 'kinetic' && f.by === 2), 'kinetic friction from the cart');
  near(box.a.x, 0.3 * 9.8, 1e-6, 'slipping, the box gets μk g'); ok(cart.a.x > box.a.x + 1, 'and falls behind the cart');
  b.select(b.scene.get(4)); b.type('F', 37.8); b.endTyping(); s = BenchSummary.of(b); box = body(s, 3); cart = body(s, 2);
  const fs = box.forces.find((f) => f.kind === 'static');
  ok(!box.contacts.find((x) => x.with === 2).sliding && fs && fs.by === 2, '37.8 N: the box rides along, held by static friction from the cart');
  near(box.a.x, 37.8 / 10.5, 1e-6, 'both at F / (M + m)'); near(cart.a.x, box.a.x, 1e-9, 'together'); ok(V.dot(fs.F, box.a) > 0 && Math.abs(fs.angle) < 1e-6, 'and the static friction on the box points forward, along its acceleration');
  near(fs.mag, 2.5 * 37.8 / 10.5, 1e-6, 'f_s = m a');
  const panel = new Panel(fakeApp(b)); b.select(b.scene.get(3)); const all = panel.all(); ok(all.forceRows.some((r) => /f/.test(r.tex) && /s/.test(r.tex)), 'the panel lists f_s on the box'); }

// ---- show / hide, and locks by id ----
{ const b = open(CRATE, '&hide=forces,values,graphs,tools,undo,motion,grid&lock=all,view'), panel = new Panel(fakeApp(b)), all = panel.all();
  ok(b.hidden && !b.values && b.graph === null && !b.scene.opts.grid, 'hide: forces, values, graphs, grid off'); ok(!all.showHideBtn && !all.showGraphBar && !all.showUndo && all.toolBtns.length === 0 && all.zoomBtns.length === 0, 'and their switches are gone');
  ok(!all.viewItems.some((v) => /Values|Grid/.test(v.label)), 'the View menu drops them'); b.select(b.scene.get(2)); ok(panel.inspector().motionRows.length === 0, 'hide=motion: no velocity or acceleration read-outs');
  // (regression, 2026-12-07: the canvas, the graphs and the card told the student to press a Show-forces button that hide=forces removes)
  { const said = []; const g2 = new Proxy({}, { get: (t, k) => k === 'fillText' ? (s) => said.push(String(s)) : k === 'measureText' ? () => ({ width: 30 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => ({ addColorStop() {} }) : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
    new Renderer().draw(g2, b, new PointerTool(b)); b.setGraph('forces'); new L.Graphs().draw(g2, b, 560, 200); b.setGraph(null);
    ok(!b.canShow && !said.some((s) => /Show forces/.test(s)) && !/Show forces/.test(panel.inspector().netText), 'hide=forces: nothing says "press Show forces"');
    const b4 = open(CRATE, '&hide=values'); b4.hide(true); b4.select(b4.scene.get(2)); ok(b4.canShow && /Show forces/.test(new Panel(fakeApp(b4)).inspector().netText), 'without hide=forces the hint stays'); }
  ok(!b.can(b.scene.get(3), 'F') && !b.canRemove(b.scene.get(1)), 'lock=all: nothing in the set-up may change');
  const b2 = open(CRATE, '&lock=2'); ok(!b2.can(b2.scene.get(2), 'mass') && b2.can(b2.scene.get(3), 'angle') && b2.canAdd('rope') && b2.can(null, 'g'), 'lock by id: just that part');
  const b3 = open(CRATE, '&allow=block,rope'); ok(b3.canAdd('block') && !b3.canAdd('pulley') && b3.add('block') && b3.scene.els.length === 4, 'allow=block: blocks may be added');
  ok(BenchSummary.of(b3).changed.keys.includes('4.added'), 'and an added part counts as a change'); }

// ---- the canvas and the panel in task mode: drawn without error, and no label over another ----
{ let font = 13; const gw = new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: str.length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
    set: (t, k, v) => { if (k === 'font') font = parseFloat(String(v).match(/(\d+(\.\d+)?)px/)[1]); t[k] = v; return true; } });
  for (const [name, setup, lock, F] of [['crate', CRATE, LOCK_A, [24, 13.23]], ['cart', CART, LOCK_B, [60, 37.8]]]) for (const [W, H] of [[560, 400], [900, 520]]) for (const f of F) {
    const b = new Workbench(); b.view.resize(W, H); b.startTask(TaskParams.read('?task=1&allow=&lock=' + lock + '&setup=' + TaskSetup.encode(setup))); b.scene.get(setup.els[setup.els.length - 1].id).set('F', f); b.touch();
    const t = new PointerTool(b), r = new Renderer(), panel = new Panel(fakeApp(b)); let worst = '', fine = true;
    const look = (what) => { try { panel.all(); r.draw(gw, b, t); } catch (e) { fine = false; console.log(name, what, e.stack.split('\n').slice(0, 3).join(' | ')); return; } const Bx = r.boxes;
      for (let i = 0; i < Bx.length; i++) for (let j = Math.max(i + 1, 3); j < Bx.length; j++) { const a = Bx[i], c = Bx[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what + ' (boxes ' + i + ', ' + j + ')'; } };
    look('set up'); for (const el of b.scene.els) { b.select(el); look('selected ' + el.type); } b.select(null); b.play(); for (let i = 0; i < 8; i++) { b.tick(0.05); look('running'); }
    ok(fine && !worst, name + ' task at ' + W + ' x ' + H + ', F = ' + f + ' N: drawn, no label over another ' + worst); } }

// ---- the bench's own presets are untouched by all this (a share link still opens the open bench) ----
{ const link = ShareLink.read('?preset=push'); ok(!TaskParams.read('?preset=push').on && link.preset === 'push', 'a share link has no task in it');
  ok(PRESETS.every((p) => { const b = new Workbench(); b.loadPreset(p.key); return !b.task && JSON.stringify(BenchSummary.of(b)).length < 50000; }), 'every preset has a summary under 50 kB (even without a task)'); }

done('task');
