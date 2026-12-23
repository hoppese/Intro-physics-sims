// Task mode (docs/BENCH-TASKS.md, protocol version 1), the "second bench joining" checklist: reading the address, every
// path a lock must hold on (typing, chips, keys, drags, handles, lifting out of the page, add, delete, undo, unit) and the
// catch-all behind them, the summary for three real tasks, the messages (ready, size, state with setup, event; get, reset,
// load) and that without task=1 nothing changes.
const L = require('./load.js'), { Workbench, Task, Summary, Bridge, Scene, Panel, Renderer, PointerTool, ADD_MENU, PRESETS, V, ok, near, rel, done } = L;
const cm = (x) => x / 100, nC = (q) => q * 1e-9, K = 1 / (4 * Math.PI * 8.8541878128e-12);
const setupOf = (parts, layers, unit) => Scene.from({ v: 1, unit: unit || 'nC', layers: layers || {}, parts }).encode();
const grad = { addColorStop() {} };
const fake = () => new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * 7 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
const app = (b) => ({ bench: b, state: {}, renderer: new Renderer(), run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, typeField() {}, endField() {}, copyShare() {}, submitBug() {} });
const at = (b, p) => { const c = b.view.toCanvas(p); return { sx: c.x, sy: c.y, coarse: false }; };
const drag = (b, t, from, to) => { t.down(at(b, from)); for (let i = 1; i <= 6; i++) t.move(at(b, V.add(from, V.mul(V.sub(to, from), i / 6)))); t.up(at(b, to)); };
const open = (q) => { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('coulomb'); b.applyTask(Task.read(q)); b.fit(); return b; };

// Three tasks of the kinds in the doc (watch-and-predict, fix-it, build-it), with realistic numbers.
// (a) build it: the README's worked goal test -- add a charge so that E = 0 at P.
const ZERO = setupOf([{ k: 'charge', id: 'q1', x: cm(-4), y: 0, q: nC(4) }, { k: 'charge', id: 'q2', x: cm(4), y: 0, q: nC(4) }, { k: 'probe', id: 'P', x: 0, y: cm(3), q0: nC(1) }], { lines: 1, field: 1 });
const TASK_A = '?task=1&allow=charge&lock=q1,q2,P&setup=' + ZERO;
// (b) fix it: three charges; only q3's value may change, nothing may move, nothing may be added or removed.
const FIX = setupOf([{ k: 'charge', id: 'q1', x: 0, y: 0, q: nC(5) }, { k: 'charge', id: 'q2', x: cm(6), y: 0, q: nC(-3) }, { k: 'charge', id: 'q3', x: cm(3), y: cm(4), q: nC(2) }], { forces: 1, lines: 1 });
const TASK_B = '?task=1&allow=none&lock=layout,remove,q1.q,q2.q,view&setup=' + FIX;
// (c) watch and predict: a charge beside a conductor, everything fixed, the field's numbers hidden.
const PRED = setupOf([{ k: 'conductor', id: 'cond1', x: 0, y: 0, R: cm(3), shape: 'circle', Q: 0 }, { k: 'charge', id: 'q1', x: cm(-7), y: 0, q: nC(6) }, { k: 'probe', id: 'P', x: cm(5), y: 0, q0: nC(1) }], { lines: 1, field: 1, equip: 1 });
const TASK_C = '?task=1&lock=all,add,unit&hide=E,vmap&setup=' + PRED;

// ---- reading the address ----
{ const t = Task.read('?task=yes&allow=Charge,none,rod&lock=q1,q2.q,P.x,LAYOUT,nonsense&show=lines&hide=E');
  ok(t.on && Task.read('?task=true').on && !Task.read('?task=0').on && !Task.read('').on, 'task=1 (or true, yes) is task mode; task=0 is not');
  ok(t.allow.size === 2 && t.allow.has('charge') && t.allow.has('rod'), 'allow= is lower-cased; unknown kinds (and "none") are dropped');
  ok(Task.read('?task=1&allow=none').allow.size === 0 && Task.read('?task=1&allow=').allow.size === 0 && Task.read('?task=1').allow === null, 'allow=none and allow= mean nothing may be added; no allow= allows everything');
  ok(t.lock.has('q1') && t.fields.has('q2.q') && t.fields.has('P.x') && t.lock.has('layout') && t.lock.has('nonsense'), 'lock= takes ids, id.setting and words (words in any case)');
  ok(Task.read('?task=1&lock=q1.q').lock.size === 0, 'a setting lock is not a whole-part lock'); }

// ---- task (a): build it ----
{ const b = open(TASK_A), s0 = Summary.state(b), t = new PointerTool(b);
  ok(b.scene.charges.length === 2 && b.scene.probe && s0.changed.count === 0 && s0.lab === 'electrostatics-lab', 'a: the set-up opens, nothing changed');
  ok(ADD_MENU.filter((m) => b.canAdd(m)).every((m) => m.key === 'charge') && ADD_MENU.some((m) => b.canAdd(m)), 'a: only charges may be added');
  const q3 = b.add(ADD_MENU[0]); ok(q3 && q3.id === 'q3', 'a: the new charge is q3');
  // the student's own charge is theirs to move, type into and delete
  b.select('q3'); b.type('x', '0'); b.type('y', '6'); b.endTyping(); ok(b.scene.get('q3').y === cm(6), 'a: the added charge may be typed into');
  const E0 = 2 * K * nC(4) * cm(3) / cm(5) ** 3; b.type('q', String(E0 * cm(3) ** 2 / K * 1e9)); const s = Summary.state(b);
  ok(s.derived.P.E.mag < 50, 'a: +1.73 nC at 3 cm above P cancels the field there (|E| = ' + s.derived.P.E.mag + ' N/C)');
  ok(s.changed.ids.join() === 'q3' && s.changed.keys.includes('q3.added'), 'a: the change is reported as q3 added');
  drag(b, t, b.scene.get('q1').pos, { x: cm(-8), y: cm(-5) }); ok(b.scene.get('q1').x === cm(-4), 'a: a locked charge does not drag');
  b.remove('q3'); ok(!b.scene.get('q3'), 'a: the added charge may be deleted');
  const q4 = b.add(ADD_MENU[0]); ok(q4.id === 'q4' || q4.id === 'q3', 'a: the next one is new'); b.remove(q4.id);
  b.remove('q1'); ok(!!b.scene.get('q1'), 'a: a locked charge cannot be deleted'); }

// ---- task (b): fix it; the force on q3, by hand ----
{ const b = open(TASK_B), s = Summary.state(b), F = s.derived.forces.q3;
  // F on q3 from q1 = 5 nC at r = (3, 4) cm (5 cm), from q2 = −3 nC at r = (−3, 4) cm (5 cm)
  const f1 = K * nC(5) * nC(2) / 0.05 ** 2, f2 = K * nC(-3) * nC(2) / 0.05 ** 2, Fx = f1 * 0.6 + f2 * (-0.6), Fy = f1 * 0.8 + f2 * 0.8;
  rel(F.net.x, Fx, 1e-5, 'b: F_net,x on q3 by hand (' + Fx.toExponential(4) + ' N)'); rel(F.net.y, Fy, 1e-5, 'b: F_net,y on q3 by hand');
  near(F.net.angle, Math.atan2(Fy, Fx) * 180 / Math.PI, 1e-3, 'b: and its direction'); ok(F.parts.length === 2 && F.parts[0].from === 'q1', 'b: with its two parts');
  ok(!ADD_MENU.some((m) => b.canAdd(m)), 'b: allow=none: nothing may be added'); ok(!new Panel(app(b)).all().canAdd, 'b: and the + Add button is gone');
  const t = new PointerTool(b), q3 = b.scene.get('q3'); b.select('q3');
  b.type('x', '5'); ok(q3.x === cm(3), 'b: lock=layout: typing x does nothing');
  b.type('q', '-2'); ok(b.scene.get('q3').q === nC(-2), 'b: but q3’s value may change');
  b.select('q1'); b.type('q', '9'); ok(b.scene.get('q1').q === nC(5), 'b: lock=q1.q: q1’s value is fixed');
  b.nudge(0.005, 0); ok(b.scene.get('q1').x === 0, 'b: the arrow keys do not move it');
  drag(b, t, b.scene.get('q2').pos, { x: cm(9), y: cm(2) }); ok(b.scene.get('q2').x === cm(6), 'b: nor does a drag');
  b.remove('q2'); ok(!!b.scene.get('q2'), 'b: lock=remove: nothing of the set-up may be deleted'); ok(!new Panel(app(b)).all().canDelete, 'b: and its card has no Delete');
  b.setMode('3d'); ok(!b.is3d, 'b: lock=view: no 3D'); b.select('q3'); b.dragZ(b.scene.get('q3'), 0.02); ok(b.scene.get('q3').z === 0, 'b: and nothing lifts out of the page');
  // the panel: locked boxes are plain text, the one free box is a box
  const card = new Panel(app(b)).all(); const qf = card.selFields.find((f) => f.label === 'q'), xf = card.selFields.find((f) => f.label === 'x');
  ok(qf.editable && !qf.fixed && xf.fixed && !xf.editable && xf.fixedText === '3', 'b: on the card, x shows as plain text and q as a box');
  const s2 = Summary.state(b); ok(s2.changed.ids.join() === 'q3' && s2.changed.keys.join() === 'q3.q', 'b: changed: q3.q, and nothing else');
  // the catch-all: whatever path changes a locked thing, it is taken back
  b.scene.get('q1').x = cm(1); b.touch(); ok(b.scene.get('q1').x === 0 && b.notice && /fixed/.test(b.notice.text), 'b: the catch-all takes back a change made any other way');
  b.setUnit('µC'); ok(b.scene.opts.unit === 'nC' && b.scene.get('q1').q === nC(5), 'b: switching to µC (which would make q1 1000 times bigger) is taken back');
  b.undo(); b.undo(); b.undo(); ok(b.scene.get('q1').q === nC(5) && b.scene.get('q2').x === cm(6), 'b: undo never reaches a state the locks forbid'); }

// ---- task (c): watch and predict; everything fixed ----
{ const b = open(TASK_C), t = new PointerTool(b), c = b.scene.get('cond1');
  b.select('cond1'); const card = new Panel(app(b)).all(); ok(card.selFields.every((f) => f.fixed) && !card.canDelete, 'c: lock=all: every box is plain text, no Delete');
  ok(card.selChips.filter((x) => x.isChip).every((x) => x.title === Task.NO), 'c: and the shape chips are fixed');
  b.pick({ cav: 0.5 }); ok(!b.scene.get('cond1').cav, 'c: a chip changes nothing');
  const h = { x: c.x + c.R, y: 0 }; drag(b, t, h, { x: c.x + 2 * c.R, y: 0 }); ok(b.scene.get('cond1').R === cm(3), 'c: the size handle does nothing');
  ok(!b.shows('E') && b.shows('V') && !b.scene.opts.vmap, 'c: hide=E hides the field’s numbers (V still shows), hide=vmap the colour map');
  const s = Summary.state(b); ok(s.derived.conductors.cond1 && typeof s.derived.conductors.cond1.V === 'number' && s.derived.P.E.mag > 0, 'c: the summary still has the numbers (the page needs them)'); }

// ---- locks bind only the set-up's parts; added parts never take a set-up id ----
{ const b = open('?task=1&allow=charge&lock=all&setup=' + FIX), t = new PointerTool(b);
  b.remove('q3'); ok(!!b.scene.get('q3'), 'lock=all: a set-up part cannot be deleted');
  const p = b.add(ADD_MENU[1]); ok(p && !['q1', 'q2', 'q3'].includes(p.id), 'the added charge gets a new id (' + (p && p.id) + ')');
  const x0 = p.x; drag(b, t, p.pos, V.add(p.pos, { x: 0.03, y: 0.02 })); near(b.scene.get(p.id).x, x0 + 0.03, 1e-9, 'and the student may drag it');
  b.select(p.id); b.type('q', '-7'); rel(b.scene.get(p.id).q, nC(-7), 1e-12, 'and type its value'); b.remove(p.id); ok(!b.scene.get(p.id), 'and delete it'); }
{ const b = open('?task=1&allow=charge&lock=remove&setup=' + ZERO); b.select('q2'); b.remove('q2'); ok(!!b.scene.get('q2'), 'lock=remove holds'); }
{ const b = open('?task=1&allow=charge&setup=' + ZERO); b.remove('q2'); const p = b.add(ADD_MENU[0]); ok(p.id !== 'q2', 'a charge added after a set-up charge was deleted does not take its id (' + p.id + ')');
  const s = Summary.state(b); ok(s.changed.keys.includes('q2.removed') && s.changed.keys.includes(p.id + '.added'), 'and the summary says q2 removed, ' + p.id + ' added'); }

// ---- a charge let go in a locked conductor is not swallowed (that would change the conductor) ----
{ const b = open('?task=1&allow=charge&lock=cond1&setup=' + PRED), t = new PointerTool(b), p = b.add(ADD_MENU[0]), from = { ...p.pos };
  drag(b, t, from, { x: cm(1), y: cm(1) }); ok(!!b.scene.get(p.id) && b.scene.get('cond1').Q === 0 && b.scene.get(p.id).x === from.x, 'a charge dropped into a locked conductor goes back where it was'); }
{ const b = open('?task=1&allow=charge&setup=' + PRED), t = new PointerTool(b), p = b.add(ADD_MENU[0]);
  drag(b, t, p.pos, { x: cm(1), y: cm(1) }); ok(!b.scene.get(p.id) && Math.abs(b.scene.get('cond1').Q - nC(3)) < 1e-18, 'an unlocked conductor still takes it in'); }

// ---- typing a position: passing through metal on the way to a number does not swallow the charge (bug, 2026-12-07) ----
{ const b = new Workbench(); b.view.resize(560, 400); b.replace(Scene.from({ v: 1, parts: [{ k: 'conductor', id: 'cond1', x: 0, y: 0, R: cm(4) }, { k: 'charge', id: 'q1', x: cm(20), y: 0, q: nC(3) }] }));
  b.select('q1'); b.type('x', '1'); ok(!!b.scene.get('q1'), 'typing "1" (on the way to 15) does not put q1 into the metal for good'); b.type('x', '15'); b.endTyping(); ok(b.scene.get('q1') && b.scene.get('q1').x === cm(15), 'q1 ends at 15 cm');
  b.type('x', '2'); b.endTyping(); ok(!b.scene.get('q1') && Math.abs(b.scene.get('cond1').Q - nC(3)) < 1e-18, 'a charge typed into the metal joins it when the typing ends'); }

// ---- the summary: SI, six significant figures, stable ids, small ----
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('coulomb'); b.applyTask(Task.read('?task=1'));
  for (let i = 0; i < 8; i++) b.add(ADD_MENU[i % 2]); for (const k of ['probe', 'volt', 'rod', 'ring', 'plates', 'uniform', 'conductor', 'insulator', 'gauss']) b.add(ADD_MENU.find((m) => m.key === k));
  const s = Summary.state(b), txt = JSON.stringify(s); ok(txt.length < 50000, 'a full bench’s summary is small (' + txt.length + ' bytes)');
  const nums = []; JSON.stringify(s, (k, v) => { if (typeof v === 'number') nums.push(v); return v; }); ok(nums.every((x) => isFinite(x) && Number(x.toPrecision(6)) === x), 'every number finite, to six significant figures');
  const ids = s.parts.map((p) => p.id).join(); b.select(s.parts[0].id); b.type('x', '-3'); ok(Summary.state(b).parts.map((p) => p.id).join() === ids, 'ids are the same from one summary to the next');
  const b2 = open(TASK_B); b2.select('q3'); b2.type('q', '4'); b2.type('q', '2'); ok(Summary.state(b2).changed.count === 0, 'a value changed and put back is not a change'); }

// ---- only one of x and y is free: a drag slides along it, and the fixed one stays exactly where it was ----
const ONE = (locks, more) => '?task=1&lock=' + locks + '&setup=' + Scene.from({ v: 1, unit: 'nC', layers: { forces: 1, field: 1 }, parts: [{ k: 'charge', id: 'q1', x: 0, y: 0, q: 5e-9 }, { k: 'charge', id: 'q2', x: 0.0537, y: 0.0213, q: 3e-9 }, { k: 'probe', id: 'P', x: 0.0333, y: 0.0123, q0: 1e-9 }, ...(more || [])] }).encode();
// a handle whose size is fixed is not in the way: near the rim the ball itself moves
for (const lock of ['cond1.R', 'cond1.Q']) { const s = new Scene(); s.add(L.Part.from({ k: 'conductor', id: 'cond1', x: 0, y: 0, R: 0.03, shape: 'circle', cav: 0.5, Q: 0 })); const b = open('?task=1&lock=' + lock + '&setup=' + s.encode()), t = new PointerTool(b); b.select('cond1'); drag(b, t, { x: cm(2.75), y: 0 }, { x: cm(4.75), y: cm(1) }); const c = b.scene.get('cond1');
  ok(lock === 'cond1.R' ? Math.abs(c.x - cm(2)) < 1e-9 && Math.abs(c.y - cm(1)) < 1e-9 && c.R === 0.03 : c.x === 0 && c.R > 0.04, lock + ' fixed: dragging near the rim handle ' + (lock === 'cond1.R' ? 'moves the ball' : 'resizes it') + ' (' + c.x + ', ' + c.R + ')'); }
for (const id of ['q2', 'P']) for (const mode of ['2d', '3d']) { const b = open(ONE('q2.y,P.y')), t = new PointerTool(b); if (mode === '3d') b.setMode('3d'); const p = b.scene.get(id), y0 = p.y; if (mode === '2d') drag(b, t, p.pos, { x: cm(-7.02), y: cm(-4) }); else { b.beginDrag(); b.dragTo(p, { x: cm(-7.02), y: cm(-4) }); b.endDrag(id); } ok(b.scene.get(id).y === y0 && Math.abs(b.scene.get(id).x - cm(-7)) < 1e-9, mode + ': ' + id + ' with y fixed slides along x (' + (b.scene.get(id).x * 100).toFixed(2) + ' cm), y untouched'); }
{ const b = open(ONE('q2.x')), t = new PointerTool(b), p = b.scene.get('q2'); drag(b, t, p.pos, { x: cm(1), y: cm(6.31) }); ok(b.scene.get('q2').x === 0.0537 && Math.abs(b.scene.get('q2').y - cm(6.3)) < 1e-9, 'x fixed: along y, in steps of 0.1 cm in a task'); b.select('q2'); b.nudge(0.005, 0.005); ok(b.scene.get('q2').x === 0.0537 && Math.abs(b.scene.get('q2').y - cm(6.8)) < 1e-9, 'the arrow keys too'); drag(b, t, b.scene.get('q1').pos, { x: cm(-2), y: cm(3) }); ok(b.scene.get('q1').x === cm(-2) && b.scene.get('q1').y === cm(3), 'a free charge still goes both ways'); }
{ const b = open(ONE('V.ay,V.bx', [{ k: 'volt', id: 'V', ax: -0.03, ay: -0.05, bx: 0.03, by: -0.05 }])), v = b.scene.volt; b.beginDrag(); b.dragTo(v, { x: cm(-6), y: cm(4) }, 'A'); ok(v.ax === cm(-6) && v.ay === cm(-5), 'a voltmeter lead with one free coordinate slides too'); b.dragTo(v, { x: cm(6), y: cm(4) }, 'B'); ok(v.bx === cm(3) && v.by === cm(4), 'and the other one along its own'); }
// ---- a typed value is never rounded by a drag along the other axis, nor by the snap step ----
{ const b = new Workbench(); b.view.resize(560, 400); b.replace(Scene.decode(new URLSearchParams(ONE('')).get('setup'))); const t = new PointerTool(b); b.select('q2'); b.type('x', '3.27'); b.type('y', '4.13'); b.endTyping(); const y0 = b.scene.get('q2').y, s = b.view.toCanvas(b.scene.get('q2').pos); t.down({ sx: s.x, sy: s.y }); t.move({ sx: s.x + 60, sy: s.y + 1 }); t.up(); ok(b.scene.get('q2').y === y0 && Math.abs(b.scene.get('q2').x * 200 - Math.round(b.scene.get('q2').x * 200)) < 1e-9, 'dragged sideways: x on the 0.5 cm grid, the typed y as typed'); ok(Math.abs(y0 - 0.0413) < 1e-12, 'and typing itself is not rounded'); }
{ const q = L.ShareLink.read('?snap=0.1&cover=flux,E,nonsense'); ok(q.snap === 0.1 && q.cover.join() === 'flux,E', 'snap= and cover= are read'); ok(L.ShareLink.read('?snap=0').snap === 0 && L.ShareLink.read('').snap === null && L.ShareLink.read('?snap=x').snap === null, 'snap=0 is off, nonsense is ignored'); }
// ---- cover=flux: a "?" until the student asks ----
{ const b = new Workbench(); b.view.resize(560, 400); b.replace(Scene.from({ v: 1, unit: 'nC', parts: [{ k: 'charge', id: 'q1', x: 0, y: 0, q: 4e-9 }, { k: 'gauss', id: 'g1', x: 0, y: 0, R: 0.02 }] })); b.cover = new Set(['flux']); b.select('g1'); const v = new Panel(app(b)).all(), chip = v.layerChips.find((x) => x.label === 'Show the flux'); ok(!b.shows('flux') && chip && v.readRows.every((r) => !/\d/.test(r.val)), 'covered: no number of the flux in the card'); ok(v.selFields.find((f) => f.label === 'radius'), 'a round surface has a radius'); b.uncover('flux'); const w = new Panel(app(b)).all(); ok(b.shows('flux') && !w.layerChips.some((x) => /^Show/.test(x.label)) && w.readRows.some((r) => /\d/.test(r.val)), 'asked for: it is there'); }
// ---- a place typed off the picture is brought into view ----
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('coulomb'); b.select('q2'); b.type('x', '25'); b.endTyping(); const v = b.view.visible; ok(b.scene.get('q2').x < v.x1 && b.scene.get('q1').x > v.x0, 'typed off the picture: the view grows to show it'); }
// ---- the messages ----
const frame = (q, opts) => { opts = opts || {}; const sent = [], listeners = {}, parent = { postMessage: (m) => sent.push(JSON.parse(JSON.stringify(m))) };
  global.window = { parent: opts.top ? undefined : parent, addEventListener: (t, f) => { listeners[t] = f; }, removeEventListener: (t) => { delete listeners[t]; }, scrollX: 0, scrollY: 0 };
  if (opts.top) global.window.parent = global.window;
  global.document = { querySelector: (sel) => (sel === '[data-bench-card]' ? { getBoundingClientRect: () => ({ right: 918, bottom: 640 }) } : null), body: {} };
  const b = open(q), a = { bench: b, refresh() {} }, br = new Bridge(a, 'electrostatics-lab'); b.onChange = () => br.state(false); b.onEvent = (n, d) => br.event(n, d); br.start();
  const post = (data, source) => listeners.message && listeners.message({ source: source === undefined ? parent : source, data });
  return { b, br, sent, post, end() { br.stop(); delete global.window; delete global.document; } }; };
{ const f = frame(TASK_A), { b, sent, post } = f;
  ok(sent[0].type === 'ready' && sent[0].source === 'bench' && sent[0].v === 1 && sent[0].lab === 'electrostatics-lab', 'ready first, with source, v and lab');
  ok(sent[1].type === 'size' && sent[1].width === 918 && sent[1].height === 640, 'then size: the bench card in CSS pixels');
  const st = sent.find((m) => m.type === 'state'); ok(st && st.state.parts.length === 3 && typeof st.setup === 'string', 'then state, with the set-up as a code');
  ok(Scene.decode(st.setup).text() === b.scene.text(), 'the setup code is the bench as it is');
  const n0 = sent.length; post({ source: 'task', v: 1, type: 'get' }); ok(sent.length === n0 + 1 && sent[n0].type === 'state', 'get: a state now');
  post({ source: 'task', v: 1, type: 'get' }, {}); post({ source: 'other', v: 1, type: 'get' }); post({ source: 'task', v: 2, type: 'get' }); post('get'); post(null);
  ok(sent.length === n0 + 1, 'messages not from the parent, or not task v1, are ignored');
  // load: a student's saved work
  const work = b.scene.clone(); work.add(L.Part.from({ k: 'charge', id: 'q3', x: 0, y: cm(6), q: nC(1.73) })); const code = work.encode();
  post({ source: 'task', v: 1, type: 'load', setup: code }); ok(b.scene.get('q3') && b.scene.get('q3').y === cm(6), 'load: the saved set-up is put back');
  let last = sent[sent.length - 1]; ok(last.type === 'state' && last.state.changed.ids.join() === 'q3', 'load: then a state, with changed counted from the task’s own set-up');
  ok(b.history.past.length === 0, 'load: a fresh start (no undo back past it)');
  const moved = Scene.decode(code); moved.get('q1').x = cm(-2); post({ source: 'task', v: 1, type: 'load', setup: moved.encode() }); ok(b.scene.get('q1').x === cm(-4) && b.scene.get('q3'), 'load: a set-up that moves a locked charge is refused, the bench stays');
  const rod = Scene.decode(code); rod.add(L.Part.from({ k: 'rod', x: 0, y: -0.05 })); post({ source: 'task', v: 1, type: 'load', setup: rod.encode() }); ok(!b.scene.ofKind('rod').length, 'load: a set-up with a part allow= forbids is refused');
  post({ source: 'task', v: 1, type: 'load', setup: 'garbage!!' }); post({ source: 'task', v: 1, type: 'load', setup: 42 }); ok(b.scene.get('q3'), 'load: nonsense is refused, never an error');
  post({ source: 'task', v: 1, type: 'reset' }); ok(!b.scene.get('q3') && b.scene.charges.length === 2, 'reset: back to the task’s set-up (not the loaded one)');
  last = sent[sent.length - 1]; ok(last.type === 'state' && last.state.changed.count === 0 && last.state.run.t === 0, 'reset: a state, nothing changed, the clock at zero');
  const nR = sent.length; post({ source: 'task', v: 1, type: 'reset' }); ok(sent.length === nR + 1, 'reset with nothing changed still answers');
  post({ source: 'task', v: 1, type: 'run' }); post({ source: 'task', v: 1, type: 'pause' }); ok(sent.length === nR + 1, 'run / pause: nothing runs on this bench (ignored)');
  f.end(); }
{ // events, and the throttle
  const f = frame('?task=1&allow=charge&setup=' + PRED), { b, sent } = f, p = b.add(ADD_MENU[0]); b.select(p.id); b.type('x', '1'); b.type('y', '0'); b.endTyping();
  const ev = sent.find((m) => m.type === 'event'); ok(ev && ev.name === 'absorbed' && ev.data.into === 'cond1', 'event: a charge going into the metal');
  const n = sent.length; for (let i = 0; i < 30; i++) { b.scene.get('q1').x = cm(-7 + i * 0.01); b.touch(); } ok(sent.length - n <= 1, 'state is throttled (' + (sent.length - n) + ' sent at once for 30 changes)');
  setTimeout(() => { ok(sent.filter((m) => m.type === 'state').length > 0 && sent[sent.length - 1].type === 'state' && sent[sent.length - 1].state.parts.find((x) => x.id === 'q1').x === Number(cm(-7 + 29 * 0.01).toPrecision(6)), 'and the last change does arrive');
    f.end(); later(); }, 350); }
function later() {
  { const f = frame('?setup=' + ZERO); ok(f.sent.length === 0, 'framed without task=1: nothing is sent'); f.end(); }
  { const f = frame(TASK_A, { top: true }); ok(f.sent.length === 0, 'task=1 but not in a frame: nothing is sent'); f.end(); }

  // ---- without task=1 nothing changes ----
  { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('dipole'); const all = new Panel(app(b)).all();
    ok(!b.task.on && !b.task.limits, 'no task: no limits'); ok(all.showPresets && all.canAdd && all.newLabel === 'New' && all.menuItems.some((m) => m.label === 'Share link'), 'no task: presets, + Add, New and Share link as always');
    ok(ADD_MENU.every((m) => b.task.canAddKind(m.key)), 'every kind may be added'); b.select('q1'); const card = new Panel(app(b)).all(); ok(card.selFields.every((x) => x.editable && !x.fixed) && card.canDelete, 'and every box is a box, with Delete');
    b.setUnit('µC'); ok(b.scene.opts.unit === 'µC', 'the unit switch works'); }
  { const b = new Workbench(); b.view.resize(560, 400); const s = Scene.decode(ZERO); b.replace(s); b.select('q1'); b.type('x', '1'); b.endTyping(); ok(b.scene.get('q1').x === cm(1), 'a share-link bench is free'); }

  // ---- the canvas and panel in the tasks' set-ups: drawn without error, no label over another ----
  for (const [name, q] of [['a', TASK_A], ['b', TASK_B], ['c', TASK_C]]) for (const [W, H] of [[560, 400], [360, 257]]) { const b = new Workbench(); b.view.resize(W, H); b.loadPreset('coulomb'); b.applyTask(Task.read(q)); b.fit(); const r = new Renderer(), t = new PointerTool(b); let worst = '', err = '';
    const look = (what) => { try { r.draw(fake(), b, t); } catch (e) { err = String(e); } const B = r.boxes, n0 = r.reserved; for (let i = 0; i < B.length; i++) for (let j = Math.max(i + 1, n0); j < B.length; j++) { const a = B[i], c = B[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what; } };
    look('as set up'); for (const p of b.scene.parts) { b.select(p.id); look(p.id + ' selected'); try { new Panel(app(b)).all(); } catch (e) { err = String(e); } }
    ok(!err, 'task ' + name + ' at ' + W + ' x ' + H + ': drawn without error ' + err); ok(!worst, 'task ' + name + ' at ' + W + ' x ' + H + ': no label over another ' + worst); }
  done('t-task'); }
