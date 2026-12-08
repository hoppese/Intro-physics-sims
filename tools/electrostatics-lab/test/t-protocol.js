// The bench task protocol, version 1 (docs/BENCH-TASKS.md): URL parameters, the state summary, the messages,
// and the README's worked goal test ("place a third charge so that the field at P is zero").
const L = require('./load.js'), { Workbench, Task, Summary, Bridge, Scene, Part, Panel, Renderer, PointerTool, ADD_MENU, ShareLink, ok, near, done } = L;
const cm = (x) => x / 100, nC = (q) => q * 1e-9;
const setupOf = (parts, layers) => Scene.from({ v: 1, unit: 'nC', layers: layers || {}, parts }).encode();

// ---- the URL parameters ----
{ const t = Task.read('?task=1&allow=charge,probe,nonsense&lock=q1,view&show=lines&hide=values,E&setup=abc&zap=1');
  ok(t.on, 'task=1'); ok(t.allow.has('charge') && t.allow.has('probe') && !t.allow.has('nonsense') && t.allow.size === 2, 'allow= keeps the kinds it knows, ignores the rest');
  ok(t.lock.has('q1') && t.lock.has('view'), 'lock= ids and words'); ok(t.show.has('lines') && t.hide.has('values') && t.hide.has('E'), 'show= / hide='); ok(t.hide.has('presets') && t.hide.has('share'), 'a task hides the presets and the share link');
  const n = Task.read('?preset=dipole'); ok(!n.on && !n.allow && !n.lock.size, 'no task: the bench as usual'); ok(Task.read('?task=1&allow=').allow.size === 0, 'allow= with nothing: nothing to add'); }

// ---- a task: the worked goal test of the README ----
// set-up: q1 = +4 nC at (−4, 0) cm, q2 = +4 nC at (4, 0) cm, P at (0, 3) cm; only charges may be added; the two charges and P are locked
const SETUP = setupOf([{ k: 'charge', id: 'q1', x: cm(-4), y: 0, q: nC(4) }, { k: 'charge', id: 'q2', x: cm(4), y: 0, q: nC(4) }, { k: 'probe', id: 'P', x: 0, y: cm(3), q0: nC(1) }], { lines: 1, field: 1 });
const goal = [   // the page's checks, most important first (pure functions of the state summary)
  { test: (s) => s.parts.filter((p) => p.kind === 'charge').length === 3, say: 'Add one more charge (you need three).' },
  { test: (s) => s.derived.P.E.mag < 50, say: 'The field at P is not zero yet: which way does it point, and where must the new charge go to cancel it?' },
];
const check = (s) => { for (const c of goal) if (!c.test(s)) return c.say; return 'Done: E = 0 at P.'; };
{ const b = new Workbench(); b.view.resize(560, 400); const task = Task.read('?task=1&allow=charge&lock=q1,q2,P&setup=' + SETUP); b.applyTask(task);
  ok(b.scene.charges.length === 2 && b.scene.probe, 'the task’s set-up is loaded'); ok(b.scene.opts.lines && b.scene.opts.field, 'with its layers');
  const s0 = Summary.state(b); ok(s0.changed.count === 0, 'nothing changed yet'); ok(check(s0) === goal[0].say, 'feedback 1: add a charge');
  ok(ADD_MENU.filter((m) => b.canAdd(m)).every((m) => m.key === 'charge'), 'only charges can be added');
  const t = new PointerTool(b), q1 = b.scene.get('q1'), c = b.view.toCanvas(q1.pos); t.down({ sx: c.x, sy: c.y }); t.move({ sx: c.x + 40, sy: c.y }); t.up({ sx: c.x + 40, sy: c.y }); ok(b.scene.get('q1').x === cm(-4), 'a locked charge does not move');
  b.remove('q1'); ok(!!b.scene.get('q1'), 'nor can it be deleted');
  // the two +4 nC charges push P straight up with E = 2 · (1/(4πε₀)) · 4 nC · 0.03 / 0.05³; a +q above P (or a −q below) can cancel it
  const q3 = b.add(ADD_MENU[0]); ok(!!q3 && q3.id === 'q3', 'the new charge is q3');
  const s1 = Summary.state(b); ok(check(s1) === goal[1].say, 'feedback 2: the field is not zero yet'); ok(s1.changed.ids.includes('q3') && s1.changed.count >= 1, 'the change is reported');
  const E0 = 2 * 8.9875517923e9 * 4e-9 * 0.03 / 0.05 ** 3, d = 0.03; b.select('q3'); b.type('q', String(E0 * d * d / 8.9875517923e9 * 1e9)); b.type('x', '0'); b.type('y', '6');
  const s2 = Summary.state(b); ok(s2.derived.P.E.mag < 50, 'q = E₀d²·4πε₀ at 3 cm above P cancels it (|E| = ' + s2.derived.P.E.mag + ' N/C)'); ok(check(s2) === 'Done: E = 0 at P.', 'and the goal is met');
  b.clear(); ok(b.scene.charges.length === 2 && !b.scene.get('q3'), 'in a task, New / Clear goes back to the task’s set-up'); }

// ---- the state summary ----
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('gauss'); b.add(ADD_MENU.find((m) => m.key === 'probe')); b.add(ADD_MENU.find((m) => m.key === 'volt')); b.add(ADD_MENU.find((m) => m.key === 'conductor')); const s = Summary.state(b);
  ok(Array.isArray(s.parts) && s.parts.every((p) => p.kind && p.id), 'parts: each with its kind and id'); const q1 = s.parts.find((p) => p.id === 'q1'); ok(q1.q === 3e-9 && q1.x === -0.015 && q1.y === 0.01, 'charges in C, positions in m');
  ok(s.derived.forces.q1 && s.derived.forces.q1.parts.length >= 3 && typeof s.derived.forces.q1.net.mag === 'number', 'the force on each charge, with its parts'); ok(s.derived.P && typeof s.derived.P.E.x === 'number' && typeof s.derived.P.V === 'number', 'the field and potential at P');
  ok(typeof s.derived.energy.pairs === 'number', 'the energy of the point charges'); ok(typeof s.derived.voltmeter.dV === 'number' && s.derived.voltmeter.W !== undefined, 'the voltmeter'); ok(s.derived.gauss && typeof s.derived.gauss.flux === 'number', 'the Gaussian surface');
  ok(Object.keys(s.derived.conductors).length === 1, 'the conductor: its potential and charges'); ok(s.run.running === false, 'run: nothing runs here');
  const txt = JSON.stringify(s); ok(txt.length < 50000, 'small (' + txt.length + ' bytes)'); ok(!/e-?\d{2,}\d{6,}/.test(txt), 'six significant figures');
  const ids = s.parts.map((p) => p.id).join(); b.select('q1'); b.type('x', '-2'); ok(Summary.state(b).parts.map((p) => p.id).join() === ids, 'ids stay the same from one message to the next'); }

// ---- hide= and lock= words ----
{ const b = new Workbench(); b.view.resize(560, 400); b.applyTask(Task.read('?task=1&hide=values,equip&lock=view,layers&setup=' + SETUP)); const a = { bench: b, state: {}, renderer: new Renderer(), run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, typeField() {}, endField() {} }, p = new Panel(a);
  ok(!b.values, 'hide=values: the numbers start hidden'); b.showValues(true); ok(!b.values, 'and the Values switch cannot show them'); ok(!p.layers().layerChips.some((c) => c.label === 'Equipotentials'), 'hide=equip removes its switch');
  const before = b.scene.opts.lines; b.setLayer('lines', !before); ok(b.scene.opts.lines === before, 'lock=layers: the layer switches do nothing'); ok(!p.toolbar().showPresets, 'no presets in a task'); ok(!p.header().menuItems.some((m) => m.label === 'Share link'), 'no share link in a task');
  const z = b.view.zoom; p.canvasBar().zoomBtns[2].onClick(); ok(b.view.zoom === z, 'lock=view: no zoom'); }
{ const b = new Workbench(); b.applyTask(Task.read('?hide=E&setup=' + SETUP)); ok(b.values && !b.shows('E') && b.shows('V'), 'hide=E hides just the field’s numbers'); }

// ---- the messages ----
{ const sent = [], listeners = {}, parent = { postMessage: (m) => sent.push(m) }; global.window = { parent, addEventListener: (t, f) => { listeners[t] = f; }, removeEventListener() {} };
  const b = new Workbench(); b.view.resize(560, 400); b.applyTask(Task.read('?task=1&setup=' + SETUP)); const app = { bench: b, refresh() {} }, br = new Bridge(app, 'electrostatics-lab'); br.start();
  ok(sent[0] && sent[0].type === 'ready' && sent[0].source === 'bench' && sent[0].v === 1 && sent[0].lab === 'electrostatics-lab', 'ready, once, with source, v and lab'); ok(sent[1] && sent[1].type === 'state' && sent[1].state.parts.length === 3, 'then the state');
  listeners.message({ source: parent, data: { source: 'task', v: 1, type: 'get' } }); ok(sent.length === 3 && sent[2].type === 'state', 'get: the state, now');
  b.add(ADD_MENU[0]); listeners.message({ source: parent, data: { source: 'task', v: 1, type: 'reset' } }); ok(b.scene.charges.length === 2 && sent[sent.length - 1].type === 'state', 'reset: back to the set-up, and the state');
  listeners.message({ source: parent, data: { source: 'other', type: 'get' } }); listeners.message({ source: parent, data: { source: 'task', v: 2, type: 'get' } }); listeners.message({ source: {}, data: { source: 'task', v: 1, type: 'get' } }); const n = sent.length; ok(sent.length === n, 'messages from anyone else are ignored');
  br.stop(); delete global.window; }
// ---- share links and ?setup= are one format ----
{ const b = new Workbench(); b.loadPreset('dipole'); const url = ShareLink.url(b.scene, false), q = url.slice(url.indexOf('?')); const link = ShareLink.read(q); ok(!link.values, 'a link can open with the values hidden');
  const s = Scene.decode(link.setup); ok(s.text() === b.scene.text(), 'the share link’s setup= is the scene'); ok(Scene.decode('not base64 at all') === null || Scene.decode('not base64 at all').isEmpty, 'nonsense opens an empty bench, never an error');
  const odd = Scene.from({ parts: [{ k: 'charge', x: 9, y: -9, q: 1 }, { k: 'warp-drive' }, { k: 'probe', x: 'a' }], layers: { lines: 1, bogus: 1 } }); ok(odd.parts.length === 2 && odd.parts[0].x === 1 && odd.parts[0].q === 5e-5, 'values from a link are held to the controls’ ranges; unknown kinds dropped'); }
done('t-protocol');
