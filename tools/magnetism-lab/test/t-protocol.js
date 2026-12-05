// The bench task protocol, version 1 (docs/BENCH-TASKS.md, with size, setup-with-every-state and load): URL
// parameters, every lock path and the catch-all, the state summary (SI, 6 figures, stable ids, small), the messages
// (only from window.parent), the open bench unchanged without task=1, and the two worked goal tests of the README.
const L = require('./load.js'), { Scene, Part, Workbench, PointerTool, Panel, Task, Summary, Bridge, ShareLink, ADD_MENU, PRESETS, Handles, V, ok, near, rel, done } = L;
const enc = (o) => Scene.b64(JSON.stringify(o));
const bench = (q) => { const b = new Workbench(); b.view.resize(560, 400); const t = Task.read(q); if (!t.setup) b.loadPreset('wire'); b.applyTask(t); return b; };
const app = (b) => ({ bench: b, state: {}, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, typeField() {}, endField() {} });

// ---- parameters ----
{ const t = Task.read('?task=1&allow=wire,loop,banana&lock=w1,P,w2.I,current,zzz&show=rhr&hide=values,B&foo=bar'); ok(t.on && [...t.allow].join() === 'wire,loop', 'task=1, allow= (unknown kinds dropped)');
  ok(t.lock.has('w1') && t.lock.has('P') && t.lock.has('current') && t.fields.has('w2.I'), 'lock= takes ids, id.setting and words'); ok(t.show.has('rhr') && t.hide.has('values') && t.hide.has('B'), 'show= / hide='); ok(t.hide.has('presets') && t.hide.has('share'), 'task mode hides presets and share');
  ok(Task.read('?task=1&allow=').allow.size === 0 && Task.read('?allow=none').allow.size === 0, 'allow= empty or none: nothing may be added'); ok(!Task.read('').on && Task.read('').allow === null, 'no task: everything allowed');
  ok(Task.read('?task=1&view=3d').view === '3d', 'view=3d'); const l = ShareLink.read('?preset=helix&values=0&view=3d&t=5e-7'); ok(l.preset === 'helix' && !l.values && l.view === '3d' && l.t === 5e-7, 'share-link parameters'); }

// ---- the open bench is unchanged without task=1 ----
{ const b = new Workbench(); b.loadPreset('wire'); const p = new Panel(app(b)), all = p.all(); ok(all.showPresets && all.presetItems.length === PRESETS.length && all.canAdd, 'open bench: presets and Add');
  ok(all.menuItems.some((m) => m.label === 'Share link') && all.newLabel === 'New', 'and Share link, New'); }
{ const b = bench('?task=1&allow=wire'), all = new Panel(app(b)).all(); ok(!all.showPresets && !all.menuItems.some((m) => m.label === 'Share link') && all.newLabel === 'Reset', 'task: no presets, no share, New becomes Reset');
  ok(all.addItems.filter((x) => x.isBtn).every((x) => /wire/i.test(x.label)), 'the palette offers only what allow= names'); }

// ---- every lock path ----
{ const setup = enc({ v: 1, parts: [{ k: 'wire', id: 'w1', x: -0.02, y: 0, tilt: 90, I: 6 }, { k: 'wire', id: 'w2', x: 0.03, y: 0, tilt: 90, I: 2 }, { k: 'probe', x: 0.01, y: 0 }, { k: 'uniform', B: 0.01, tilt: -90 }] });
  const b = bench('?task=1&allow=wire&lock=w1,P,w2.I,field&setup=' + setup), t = new PointerTool(b), w1 = () => b.scene.get('w1'), w2 = () => b.scene.get('w2');
  b.select('w1'); b.type('I', '9'); ok(w1().I === 6 && /fixed/.test(b.notice.text), 'typing into a locked part is refused, and says so'); b.pick({ ang: 0, tilt: -90 }); ok(w1().tilt === 90, 'so is a direction chip');
  const at = (p) => { const c = b.view.toCanvas(p); return { sx: c.x, sy: c.y }; }; t.down(at(w1().pos)); t.move(at({ x: 0.0, y: 0.03 })); t.up(at({ x: 0.0, y: 0.03 })); ok(w1().x === -0.02 && w1().y === 0, 'dragging a locked part does nothing');
  b.remove('w1'); ok(!!w1(), 'a locked part cannot be removed'); b.select('w2'); b.type('I', '5'); ok(w2().I === 2, 'one locked setting (w2.I)'); b.type('x', '4'); near(w2().x, 0.04, 1e-12, 'while its other settings may change');
  b.select('B0'); b.type('B', '50'); ok(b.scene.get('B0').B === 0.01, 'a lock word (field) fixes the uniform field');
  ok(!b.canAdd(ADD_MENU.find((m) => m.key === 'loop')) && b.canAdd(ADD_MENU.find((m) => m.key === 'wire')), 'Add: only what allow= names');
  b.edit(() => { w1().I = 8; }); ok(w1().I === 6, 'the catch-all takes back any change that breaks a lock, however it was made');
  b.edit(() => { b.scene.add(Part.from({ k: 'loop' })); }); ok(!b.scene.ofKind('loop').length, 'and any part added that allow= does not name');
  const n = b.scene.parts.length; b.add(ADD_MENU.find((m) => m.key === 'wire' && m.make.tilt === 90)); ok(b.scene.parts.length === n + 1, 'an allowed part goes on'); b.clear(); ok(b.scene.parts.length === n && w2().x === 0.03, 'Reset: back to the task’s set-up'); }
{ const b = bench('?task=1&lock=all,view,values&setup=' + enc({ v: 1, parts: [{ k: 'loop', id: 'L1', R: 0.04, I: 3 }] })); b.setMode('3d'); ok(!b.is3d, 'lock=view: no 2D/3D switch'); b.showValues(false); ok(b.values, 'lock=values: the switch stays'); b.select('L1'); b.type('R', '6'); ok(b.scene.get('L1').R === 0.04, 'lock=all: every part as set up'); }

// ---- the state summary ----
for (const p of PRESETS) { const b = new Workbench(); b.loadPreset(p.key); if (b.hasRun) { b.play(); for (let i = 0; i < 10; i++) b.tick(1 / 30); } const s = Summary.state(b), txt = JSON.stringify(s);
  ok(txt.length < 50000 && s.lab === 'magnetism-lab' && s.parts.length === b.scene.parts.length && s.run && s.changed && s.derived, p.key + ': a small summary (' + txt.length + ' characters) with parts, derived, run, changed');
  const long = []; const walk = (o) => { if (typeof o === 'number') { if (Number(o.toPrecision(6)) !== o) long.push(o); } else if (o && typeof o === 'object') for (const k of Object.keys(o)) walk(o[k]); }; walk(s); ok(!long.length, p.key + ': numbers to six figures ' + long.slice(0, 3)); ok(JSON.stringify(Summary.state(b).parts.map((x) => x.id)) === JSON.stringify(s.parts.map((x) => x.id)), p.key + ': ids stay the same'); }
{ const b = new Workbench(); b.loadPreset('twowires'); b.base = b.scene.text(); b.select('w2'); b.type('I', '8'); const c = Summary.state(b).changed; ok(c.count === 1 && c.ids[0] === 'w2' && c.keys.includes('w2.I'), 'changed: what the student has changed since the set-up'); }

// ---- the messages ----
{ const sent = [], handlers = {}, parent = { postMessage: (m, o) => { ok(o === '*', 'posted with target *'); sent.push(m); } };
  global.window = { parent, addEventListener: (k, f) => { handlers[k] = f; }, removeEventListener() {}, scrollX: 0, scrollY: 0 }; global.document = { querySelector: () => ({ getBoundingClientRect: () => ({ right: 918, bottom: 642.4 }) }), body: {} };
  const b = bench('?task=1&setup=' + enc({ v: 1, parts: [{ k: 'uniform', B: 0.05, tilt: -90 }, { k: 'particle', id: 'p1', sp: 'p', y: -0.08, v: 4e5 }] })), br = new Bridge({ bench: b, refresh() {} }, 'magnetism-lab'); br.start();
  ok(sent[0].type === 'ready' && sent.every((m) => m.source === 'bench' && m.v === 1 && m.lab === 'magnetism-lab'), 'ready first; every message says who it is from');
  const size = sent.find((m) => m.type === 'size'); ok(size && size.width === 918 && size.height === 643, 'size: the card in CSS pixels, rounded up'); const st = sent.find((m) => m.type === 'state'); ok(st && st.state.parts.length === 2 && typeof st.setup === 'string' && Scene.decode(st.setup).parts.length === 2, 'state, with the set-up as a share code');
  const msg = (type, extra, src) => handlers.message({ source: src || parent, data: { source: 'task', v: 1, type, ...extra } }); let n = sent.length;
  msg('get', {}, {}); ok(sent.length === n, 'a message from anything but window.parent is ignored'); msg('get'); ok(sent.length === n + 1 && sent[n].type === 'state', 'get: a state now');
  msg('run'); ok(b.running, 'run'); for (let i = 0; i < 5; i++) b.tick(1 / 60); n = sent.length; br.pump(); ok(sent.slice(n).some((m) => m.type === 'event' && m.name === 'run-start') && sent.slice(n).some((m) => m.type === 'state' && m.state.run.running), 'pump: the run-start event, and a state at once');
  msg('pause'); ok(!b.running, 'pause'); const saved = sent.filter((m) => m.type === 'state').pop().setup; msg('reset'); ok(!b.motion, 'reset: back to the task’s start');
  const other = enc({ v: 1, parts: [{ k: 'uniform', B: 0.05, tilt: -90 }, { k: 'particle', id: 'p1', sp: 'p', y: -0.08, v: 6e5 }] }); msg('load', { setup: other }); ok(b.scene.get('p1').v === 6e5 && Summary.state(b).changed.keys.includes('p1.v'), 'load: a saved bench goes back on, and changed counts from the task’s set-up');
  msg('reset'); ok(b.scene.get('p1').v === 4e5, 'and Reset still returns to the task’s own set-up'); void saved; br.stop(); delete global.window; delete global.document; }

// ---- worked goal test 1: "add a second wire so that the field at P is zero" ----
{ const setup = enc({ v: 1, parts: [{ k: 'wire', id: 'w1', x: -0.02, y: 0, tilt: 90, I: 6 }, { k: 'probe', x: 0.01, y: 0 }] }), q = '?task=1&allow=wire&lock=w1,P&setup=' + setup;
  const goal = [{ test: (s) => s.parts.filter((p) => p.kind === 'wire').length === 2, say: 'Add one more long wire.' }, { test: (s) => s.derived.P.B.mag < 0.5e-6, say: 'B at P is not zero yet: which way does wire 1’s field point at P, and where must the second current be (and which way) to cancel it?' }];
  const first = (s) => (goal.find((g) => !g.test(s)) || { say: 'met' }).say;
  const b = bench(q); ok(first(Summary.state(b)) === 'Add one more long wire.', 'goal 1: at the start, the first check fails');
  const w = b.add(ADD_MENU.find((m) => m.key === 'wire' && m.make.tilt === 90)); b.select(w.id); b.type('x', '-5'); b.type('y', '0'); b.type('I', '6'); ok(/not zero/.test(first(Summary.state(b))), 'goal 1: a second wire on the wrong side: the second check fails');
  b.type('x', '4'); ok(first(Summary.state(b)) === 'met', 'goal 1: 6.0 A out of the page at (4, 0) cm cancels it'); rel(Summary.state(b).derived.P.parts[0].B.mag, 40e-6, 1e-9, '(each makes 40.0 µT at P)');
  b.type('x', '2.5'); b.type('I', '3'); ok(first(Summary.state(b)) === 'met', 'goal 1: so does 3.0 A at (2.5, 0) cm'); }

// ---- worked goal test 2: "aim the proton so that it circles with radius 2.5 cm" (set its speed) ----
{ const setup = enc({ v: 1, parts: [{ k: 'uniform', B: 0.2, tilt: -90 }, { k: 'particle', id: 'p1', sp: 'p', x: 0, y: -0.025, v: 3e5, ang: 0 }] }), q = '?task=1&allow=&lock=B0,p1.sp,p1.x,p1.y,p1.z&setup=' + setup;
  const goal = [{ test: (s) => Math.abs(s.derived.particles.p1.radius - 0.025) <= 0.0005, say: 'Its circle is not 2.5 cm across yet: r = mv/(|q|B). Should it go faster or slower?' }, { test: (s) => s.derived.particles.p1.pitch < 1e-3, say: 'Keep v at right angles to B, or it will spiral (a helix).' }];
  const first = (s) => (goal.find((g) => !g.test(s)) || { say: 'met' }).say; const b = bench(q);
  ok(/faster or slower/.test(first(Summary.state(b))), 'goal 2: at the start (3.00×10⁵ m/s, r = 1.57 cm) it fails'); b.select('p1'); b.type('y', '0'); near(b.scene.get('p1').y, -0.025, 1e-12, 'its position is locked');
  b.type('v', '479'); ok(first(Summary.state(b)) === 'met', 'goal 2: 4.79×10⁵ m/s gives r = 2.50 cm'); rel(Summary.state(b).derived.particles.p1.radius, 0.025, 1e-3, '(r from the summary)');
  b.type('tilt', '30'); ok(/helix/.test(first(Summary.state(b))) || /faster/.test(first(Summary.state(b))), 'goal 2: tilted out of the page, it fails again'); }
done('t-protocol');
