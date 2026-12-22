// The task protocol (docs/BENCH-TASKS.md, version 1) for the whole Optics Bench: parameters, locks on every path,
// the catch-all, allow=, the messages, the state summary of each mode, and the three worked goal tests of the README.
const L = require('./load-modes.js'), { ok, near, done, Lab, TaskLink, Bridge, Setup, Scene, PRESET, MODE_PRESET, ModePanel, PointerTool, RayRules } = L;
const q = (o) => '?' + Object.entries(o).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
const open = (o) => new Lab().open(TaskLink.read(q(o)));
const code = (s) => Setup.encode(Setup.normalize(s));
const fakeApp = (lab) => ({ lab, state: {}, run: (f) => () => f(), setState() {}, refresh() {} });
const goal = (checks, s) => { for (const c of checks) if (!c.test(s)) return c.say; return 'done'; };

// ---- parameters ----
{ const k = TaskLink.read('?task=1&allow=&lock=1,2.f,move&show=meters&hide=values,orders&setup=x'); ok(k.task && Array.isArray(k.allow) && k.allow.length === 0, 'allow= (empty) allows nothing');
  ok(TaskLink.read('?allow=none').allow.length === 0 && TaskLink.read('?allow=lens%2B,screen').allow.join() === 'lens+,screen' && TaskLink.read('?allow=lens+,diverging').allow.join() === 'lens+,lens-' && TaskLink.read('').allow === null, 'allow=none, a list, or absent');
  ok(k.lock.join() === '1,2.f,move' && k.hide.join() === 'values,orders' && k.show.join() === 'meters', 'lists read'); ok(k.setup === null, 'a broken setup is no setup');
  ok(TaskLink.read('?task=0').task === false && TaskLink.read('?task=false').task === false && TaskLink.read('?task=1').task === true, 'task flag');
  ok(TaskLink.read('?mode=waves').mode === 'waves' && TaskLink.read('?mode=nope').mode === null, 'mode='); ok(TaskLink.read('?zzz=1&lab=&weird').task === false, 'unknown parameters are ignored'); }
// setup= in its three forms: a setup code, the ray bench's own share code, plain JSON
{ const sc = Scene.from({ els: PRESET('lens').els }), a = Setup.decode(sc.encode()); ok(a && a.mode === 'rays' && Scene.from(a.rays).snapshot() === sc.snapshot(), 'setup= takes a ray share code');
  const w = Setup.decode(code({ mode: 'waves', waves: { ap: { kind: 'single', a: 6e-5 } } })); ok(w.mode === 'waves' && w.waves.ap.kind === 'single', 'setup= takes a setup code');
  const j = Setup.decode('{"mode":"pol","pol":{"els":[{"kind":"polarizer","angle":30}]}}'); ok(j.mode === 'pol' && j.pol.els[0].angle === 30, 'setup= takes plain JSON');
  for (const junk of ['', '!!!', 'eyJ4Ijox', '{bad', 'x'.repeat(30000)]) ok(Setup.decode(junk) === null || typeof Setup.decode(junk) === 'object', 'junk is nothing or something clean: ' + junk.slice(0, 8));
  const n = Setup.normalize({ mode: 'waves', waves: { L: 1e9, src: { nm: -4, kind: 'xray' }, ap: { kind: 'double', d: 1e-6, a: 1 }, view: { range: 'big' } } }); ok(n.waves.L === 5 && n.waves.src.nm === 380 && n.waves.src.kind === 'laser', 'bad numbers are clamped');
  ok(n.waves.ap.d >= n.waves.ap.a, 'slits never overlap'); const p = Setup.normalize({ mode: 'pol', pol: { els: [{ id: 'p1', angle: 500 }, { id: 'p1', angle: 10 }, null, 7] } }); ok(p.pol.els.length === 2 && p.pol.els[1].id !== 'p1' && p.pol.els[0].angle === 180, 'pol elements cleaned, ids unique'); }
// a setup opens its mode; ?preset= of any mode; ?mode=
{ ok(open({ preset: 'twoslit' }).mode === 'waves' && open({ preset: 'three' }).mode === 'pol' && open({ preset: 'tir' }).mode === 'rays', 'a preset opens its mode');
  const lab = open({ mode: 'pol' }); ok(lab.mode === 'pol' && lab.presetKey.pol === 'three', '?mode=pol opens Polarization'); ok(open({ mode: 'waves', values: 0 }).values === false, 'values=0');
  ok(open({ preset: 'twoslit', hide: 1 }).values === false && open({ preset: 'lens', hide: 1 }).bench.hidden === true, 'hide=1: values off (new modes), rays hidden (Rays)');
  ok(open({ preset: 'circular', view: '2d' }).setup.pol.view === '2d' && open({ preset: 'three', view: '3d' }).setup.pol.view === '3d', 'view=3d / 2d'); }

// ---- no task: nothing is limited, and the open bench's panel has everything ----
{ const lab = open({ preset: 'twoslit' }); ok(!lab.task && lab.locks.size === 0, 'no task, no locks'); ok(lab.setMode('pol') && lab.setMode('rays') && lab.setMode('waves'), 'the tabs work');
  const app = fakeApp(lab), v = new ModePanel(app).all({}); ok(v.showTabs && v.showPresets2 && v.menuItems.some((m) => m.label === 'Share link') && v.menuItems.some((m) => m.label === 'All sims'), 'open bench: tabs, presets, share, all sims');
  const r = open({ preset: 'lens' }), rv = new ModePanel(fakeApp(r)).all({ menuItems: [{ label: 'All sims' }, { label: 'Info' }], addItems: [], selFields: [] }); ok(rv.showAdd && rv.showPresets && rv.showView && rv.newLabel === 'New' && rv.canDelete, 'ray bench untouched without a task'); }

// ---- task mode has no way out ----
{ const lab = open({ task: 1, setup: code({ mode: 'waves', waves: {} }) }); ok(!!lab.task && lab.locks.has('mode'), 'task: the mode is locked'); ok(!lab.setMode('rays') && lab.mode === 'waves', 'the tabs do nothing');
  const v = new ModePanel(fakeApp(lab)).all({}); ok(!v.showTabs && !v.showPresets2 && !v.menuItems.some((m) => ['Share link', 'All sims'].includes(m.label)) && v.menuItems.some((m) => m.label === 'Start over'), 'no tabs, presets, share or all sims; Start over stays');
  ok(!lab.load('three') && !lab.load('lens') && lab.mode === 'waves', 'presets of other modes cannot be loaded');
  const r = open({ task: 1, setup: Scene.from({ els: PRESET('lens').els }).encode() }), rv = new ModePanel(fakeApp(r)).all({ menuItems: [{ label: 'All sims', icon: '←' }, { label: 'Info' }, { label: 'Clear bench' }, { label: 'Share link' }, { label: 'Submit bug' }], addItems: [], selFields: [], presetItems: [{}] });
  ok(!rv.showPresets && rv.presetItems.length === 0 && rv.newLabel === 'Start over' && !rv.menuItems.some((m) => ['All sims', 'Share link', 'Clear bench'].includes(m.label)), 'Rays task: no presets, share, clear or all sims; New is Start over'); }

// ---- Rays: every lock path, and the catch-all ----
{ const setup = { mode: 'rays', rays: { els: [{ t: 'object', id: 1, x: -45, y: 0, angle: 0, nm: 0, height: 8 }, { t: 'lens', id: 2, x: 0, y: 0, f: 20, height: 40 }] } };
  const lab = open({ task: 1, lock: '1,2.f,2.y,turn,real', allow: '', setup: code(setup) }), b = lab.bench, s0 = () => b.scene.snapshot(), start = s0(), lens = () => b.scene.get(2), obj = () => b.scene.get(1);
  ok(lab.mode === 'rays' && b.scene.els.length === 2, 'the task opens its bench');
  b.select(obj()); b.nudge(5, 0); ok(obj().x === -45, 'a locked element cannot be nudged'); b.rotate(15); ok(obj().angle === 0, 'nor turned'); ok(b.remove() === true && b.scene.get(1), 'nor removed (the change is taken back)');
  b.type('height', 12); b.endTyping(); ok(obj().height === 8, 'nor typed into'); ok(b.notice && /fixed|cannot/.test(b.notice.text), 'and the student is told why');
  b.select(lens()); b.type('f', 30); b.endTyping(); ok(lens().f === 20, 'a locked setting (2.f) cannot be typed'); b.nudge(0, 3); ok(lens().y === 0, 'nor 2.y moved');
  b.rotate(15); ok(lens().angle === 0, 'turn: nothing turns'); b.nudge(-15, 0); ok(lens().x === -15, 'an unlocked setting moves'); ok(b.history.canUndo, 'and is an undo step');
  b.toggle('real'); ok(b.scene.opts.real === false, 'the Real switch is locked'); b.toggle('extend'); ok(b.scene.opts.extend === true, 'the View switches are not');
  ok(b.add('lens+') === null || b.scene.els.length === 2, 'allow= (empty): nothing can be added'); ok(b.duplicate() === null || b.scene.els.length === 2, 'nor copied');
  // the pointer: dragging the locked object or the lens's F does nothing; dragging the lens along works
  const tool = new PointerTool(b), at = (p) => { const c = b.view.toCanvas(p); return { sx: c.x, sy: c.y, ...b.view.toWorld(c.x, c.y), coarse: false, shift: false }; };
  tool.down(at({ x: -45, y: 4 })); tool.move(at({ x: -30, y: 10 })); tool.up(at({ x: -30, y: 10 })); ok(obj().x === -45 && obj().y === 0, 'a drag cannot move a locked element');
  const F = { x: lens().x + 20, y: 0 }; b.select(lens()); tool.down(at(F)); tool.move(at({ x: F.x + 10, y: 0 })); tool.up(at({ x: F.x + 10, y: 0 })); ok(lens().f === 20, 'dragging F cannot change a locked f');
  b.undo(); b.undo(); b.redo(); ok(RayRules.check(Scene.restore(start), b.scene, b.locks, b.allow) === '', 'undo and redo only ever reach lawful benches');
  lab.restart(); ok(s0() === start, 'Start over returns to the task’s setup'); }
{ const lab = open({ task: 1, allow: 'screen', setup: code({ mode: 'rays', rays: { els: [{ t: 'laser', id: 1, x: -40, y: 0, nm: 532 }] } }) }), b = lab.bench;
  ok(b.add('lens+') === null || !b.scene.els.some((e) => e.type === 'lens'), 'allow=screen: a lens cannot be added'); ok(b.add('screen') && b.scene.els.some((e) => e.type === 'screen'), 'a screen can');
  const v = new ModePanel(fakeApp(lab)).all({ menuItems: [{ label: 'Info' }], addItems: [{ header: true, label: 'Lenses' }, { label: 'Converging lens' }, { header: true, label: 'Detectors' }, { label: 'Screen' }], selFields: [] });
  ok(v.addItems.length === 2 && v.addItems[1].label === 'Screen', 'the Add menu offers only what is allowed'); }
{ const lab = open({ task: 1, lock: 'all', setup: code({ mode: 'rays', rays: { els: [{ t: 'laser', id: 1, x: -40, y: 0 }] } }) }), b = lab.bench, s = b.scene.snapshot(); b.select(b.scene.get(1)); b.nudge(1, 1); b.type('nm', 500); b.endTyping(); b.toggle('grid'); ok(b.scene.snapshot() === s, 'lock=all: nothing changes'); }

// ---- Waves: locks ----
{ const lab = open({ task: 1, lock: 'wavelength,distance,aperture.kind,view,tools', setup: code({ mode: 'waves', waves: { ap: { kind: 'double', d: 2e-4, a: 4e-5 } } }) }), w = () => lab.setup.waves;
  ok(!lab.setField('src', 'nm', 500) && w().src.nm === 632.8, 'wavelength locked'); ok(!lab.setField('screen', 'L', 2) && w().L === 1.2, 'distance locked'); ok(!lab.choose('ap', 'single') && w().ap.kind === 'double', 'aperture kind locked');
  ok(lab.setField('ap', 'd', 0.3) && Math.abs(w().ap.d - 3e-4) < 1e-12, 'the spacing is free'); ok(!lab.zoomScreen(2) && !lab.moveCursor('A', 0.001), 'view and tools locked');
  ok(lab.choose('named', 'green') === false && w().src.nm === 632.8, 'a named laser is a wavelength too'); const app = fakeApp(lab), v = new ModePanel(app).all({});
  ok(v.mfields.find((f) => f.label === 'Wavelength').locked && !v.mfields.find((f) => f.label === 'Slit spacing').locked, 'locked numbers show as text'); }
{ const lab = open({ task: 1, lock: 'aperture', hide: 'values', setup: code({ mode: 'waves', waves: {} }) }); ok(!lab.setField('ap', 'a', 0.02), 'lock=aperture fixes every aperture setting'); ok(lab.setField('src', 'nm', 532), 'but not the light');
  ok(lab.hidden('spacing'), 'hide=values hides the numbers'); lab.peek('spacing'); ok(!lab.peeks.has('spacing'), 'and in a task they cannot be peeked'); const rows = new ModePanel(fakeApp(lab)).waves().readRows; ok(rows.every((r) => r.val === '•••'), 'every read-out reads •••'); }
{ const lab = open({ preset: 'twoslit' }); lab.hide(true); lab.peek('spacing'); ok(lab.peeks.has('spacing'), 'in the open bench one hidden number can be peeked'); }

// ---- Polarization: locks and allow ----
{ const lab = open({ task: 1, lock: 'p1,p3.angle,add,source', setup: code({ mode: 'pol', pol: MODE_PRESET('three').pol }) }), els = () => lab.setup.pol.els;
  ok(!lab.setField('p1', 'angle', 10) && els()[0].angle === 0, 'p1 locked'); ok(!lab.setField('p3', 'angle', 80) && els()[2].angle === 90, 'p3.angle locked'); ok(lab.setField('p2', 'angle', 40) && els()[1].angle === 40, 'p2 free');
  ok(lab.addPol('polarizer') === null && els().length === 3, 'add locked'); ok(!lab.removePol('p2') && els().length === 3, 'nothing taken away'); ok(!lab.choose('psrc', 'linear'), 'source locked');
  const rows = new ModePanel(fakeApp(lab)).polBlocks(els()); ok(rows.elRows[0].locked && rows.elRows[2].locked && !rows.elRows[1].locked && !rows.hasAdd && !rows.elRows[1].canRemove, 'the panel shows it'); }
{ const lab = open({ task: 1, allow: 'quarter', setup: code({ mode: 'pol', pol: { els: [] } }) }); ok(lab.addPol('polarizer') === null, 'allow=quarter: no polarizer'); ok(lab.addPol('quarter') === 'w1', 'a quarter-wave plate is fine'); }
{ const lab = open({ task: 1, lock: 'incidence', setup: code({ mode: 'pol', pol: { scene: 'reflect' } }) }); ok(!lab.setField('reflect', 'theta', 30), 'incidence locked'); ok(lab.choose('material', 'water') && lab.setup.pol.reflect.n2 === 1.333, 'material free'); }
// the catch-all: a change made around the panel (straight to the setup) is checked by the same rule
{ const lab = open({ task: 1, lock: 'p1', setup: code({ mode: 'pol', pol: MODE_PRESET('three').pol }) }); const ok1 = lab.edit((s) => { s.pol.els[0].angle = 33; s.pol.els[1].angle = 12; }); ok(!ok1 && lab.setup.pol.els[0].angle === 0 && lab.setup.pol.els[1].angle === 45, 'a change that breaks a lock is refused whole'); }

// ---- the messages ----
{ const lab = open({ task: 1, setup: code({ mode: 'pol', pol: MODE_PRESET('three').pol }) }), sent = [], card = () => ({ getBoundingClientRect: () => ({ right: 918, bottom: 523 }) }), br = new Bridge(lab, (m) => sent.push(m), card);
  br.start(); ok(sent[0].type === 'ready' && sent.every((m) => m.source === 'bench' && m.v === 1 && m.lab === 'optics-lab'), 'ready first, every message stamped');
  ok(sent[1].type === 'size' && sent[1].width === 918 && sent[1].height === 523, 'size'); ok(sent[2].type === 'state' && typeof sent[2].setup === 'string', 'state with a setup');
  br.size(); ok(sent.length === 3, 'size only when it changes');
  const back = new Lab(); back.loadSaved(sent[2].setup); ok(JSON.stringify(back.setup.pol) === JSON.stringify(lab.setup.pol) && back.mode === 'pol', 'the setup restores the bench');
  let t = Date.now() + 1000; br.pump(t); const n0 = sent.length; br.pump(t += 250); ok(sent.length === n0, 'nothing sent when nothing changed');
  lab.setField('p2', 'angle', 40); br.pump(t += 50); ok(sent.length === n0, 'at most five a second'); br.pump(t += 250); ok(sent.length === n0 + 1 && sent[sent.length - 1].state.parts.find((p) => p.id === 'p2').angle === 40, 'then the new state');
  for (let i = 0; i < 20; i++) { lab.setField('p2', 'angle', 40 + i); br.pump(t += 40); } const sentStates = sent.filter((m) => m.type === 'state').length; ok(sentStates <= 3 + 6, 'twenty quick changes, a handful of messages (' + sentStates + ')');
  const before = sent.length; ok(br.receive({ source: 'task', v: 1, type: 'get' }) && sent.length === before + 1, 'get answers at once');
  br.receive({ source: 'task', v: 1, type: 'run' }); ok(lab.clock.playing, 'run'); br.pump(t += 10); ok(sent.some((m) => m.type === 'event' && m.name === 'run-start'), 'run-start event');
  br.receive({ source: 'task', v: 1, type: 'pause' }); ok(!lab.clock.playing, 'pause');
  br.receive({ source: 'task', v: 1, type: 'reset' }); ok(lab.setup.pol.els[1].angle === 45, 'reset goes back to the task’s setup');
  const saved = code({ mode: 'pol', pol: { ...MODE_PRESET('three').pol, els: [{ id: 'p1', kind: 'polarizer', angle: 0 }, { id: 'p2', kind: 'polarizer', angle: 60 }, { id: 'p3', kind: 'polarizer', angle: 90 }] } });
  br.receive({ source: 'task', v: 1, type: 'load', setup: saved }); ok(lab.setup.pol.els[1].angle === 60, 'load puts a saved setup back'); ok(lab.summary().changed.ids.includes('p2'), 'and changed still counts from the task’s setup');
  br.receive({ source: 'task', v: 1, type: 'reset' }); ok(lab.setup.pol.els[1].angle === 45, 'reset still returns to the task’s own setup');
  const n1 = sent.length; for (const bad of [null, 7, {}, { source: 'task', v: 2, type: 'get' }, { source: 'bench', v: 1, type: 'get' }, { source: 'task', v: 1, type: 'explode' }]) ok(!br.receive(bad), 'ignored: ' + JSON.stringify(bad)); ok(sent.length === n1, 'and nothing sent');
  ok(!new Lab().open(TaskLink.read(q({ task: 1, setup: code({ mode: 'waves', waves: {} }) }))).loadSaved(code({ mode: 'pol', pol: {} })), 'a saved setup of another mode is refused'); }

// ---- load: a saved setup that breaks a lock, or adds what allow= forbids, is refused and the bench stays as it is ----
{ const setup = { mode: 'rays', rays: { els: [{ t: 'object', id: 1, x: -45, y: 0, angle: 0, nm: 0, height: 8 }, { t: 'lens', id: 2, x: 0, y: 0, f: 20, height: 40 }] } };
  const lab = open({ task: 1, lock: '1,2.f', allow: 'screen', setup: code(setup) }), b = lab.bench, br = new Bridge(lab, () => {}, null), start = b.scene.snapshot();
  const els = (lensX, f, extra) => code({ mode: 'rays', rays: { els: [setup.rays.els[0], { ...setup.rays.els[1], x: lensX, f }, ...(extra || [])] } });
  br.receive({ source: 'task', v: 1, type: 'load', setup: els(0, 30) }); ok(b.scene.snapshot() === start, 'rays load: a saved bench with a locked f changed is refused');
  br.receive({ source: 'task', v: 1, type: 'load', setup: code({ mode: 'rays', rays: { els: [{ ...setup.rays.els[0], x: -40 }, setup.rays.els[1]] } }) }); ok(b.scene.get(1).x === -45, 'rays load: a locked element moved is refused');
  br.receive({ source: 'task', v: 1, type: 'load', setup: els(0, 20, [{ t: 'lens', id: 3, x: 40, y: 0, f: -15 }]) }); ok(b.scene.els.length === 2, 'rays load: a part allow= forbids is refused');
  br.receive({ source: 'task', v: 1, type: 'load', setup: els(-15, 20, [{ t: 'screen', id: 3, x: 60, y: 0 }]) }); ok(b.scene.get(2).x === -15 && b.scene.els.length === 3, 'rays load: a lawful saved bench (lens moved, a screen added) loads');
  b.select(b.scene.get(2)); b.type('f', 25); b.endTyping(); ok(b.scene.get(2).f === 20, 'and the locks still hold after it');
  lab.restart(); ok(b.scene.snapshot() === start, 'Reset still returns to the task’s setup'); }
{ const lab = open({ task: 1, lock: 'p1', allow: 'quarter', setup: code({ mode: 'pol', pol: MODE_PRESET('three').pol }) }), br = new Bridge(lab, () => {}, null), els = () => lab.setup.pol.els, base = MODE_PRESET('three').pol.els;
  br.receive({ source: 'task', v: 1, type: 'load', setup: code({ mode: 'pol', pol: { ...MODE_PRESET('three').pol, els: [{ ...base[0], angle: 30 }, base[1], base[2]] } }) }); ok(els()[0].angle === 0, 'pol load: a locked polarizer turned is refused');
  br.receive({ source: 'task', v: 1, type: 'load', setup: code({ mode: 'pol', pol: { ...MODE_PRESET('three').pol, els: [...base, { id: 'p4', kind: 'polarizer', angle: 10 }] } }) }); ok(els().length === 3, 'pol load: a polarizer allow=quarter forbids is refused');
  br.receive({ source: 'task', v: 1, type: 'load', setup: code({ mode: 'pol', pol: { ...MODE_PRESET('three').pol, els: [base[0], { ...base[1], angle: 70 }, base[2], { id: 'w1', kind: 'quarter', angle: 10 }] } }) }); ok(els().length === 4 && els()[1].angle === 70, 'pol load: a lawful one loads'); }
{ const lab = open({ task: 1, lock: 'wavelength', setup: code({ mode: 'waves', waves: { ap: { kind: 'double', d: 2e-4, a: 4e-5 } } }) }), br = new Bridge(lab, () => {}, null);
  br.receive({ source: 'task', v: 1, type: 'load', setup: code({ mode: 'waves', waves: { src: { kind: 'laser', nm: 532 }, ap: { kind: 'double', d: 2e-4, a: 4e-5 } } }) }); ok(lab.setup.waves.src.nm === 632.8, 'waves load: a locked wavelength changed is refused');
  const saved = lab.setupNow(); saved.waves = { ...saved.waves, ap: { ...saved.waves.ap, d: 3e-4 } }; ok(lab.loadSaved(Setup.encode(saved)) && Math.abs(lab.setup.waves.ap.d - 3e-4) < 1e-12, 'waves load: a lawful one loads'); }
// ---- the pointer's handles in a task: the turning dot, the stretch squares, F dragged through the lens ----
{ const setup = { mode: 'rays', rays: { els: [{ t: 'object', id: 1, x: -45, y: 0, angle: 0, nm: 0, height: 8 }, { t: 'lens', id: 2, x: 0, y: 0, f: 20, height: 40 }, { t: 'mirror', id: 3, x: 60, y: 0, angle: 180, f: 15, height: 30 }] } };
  const lab = open({ task: 1, lock: 'turn,2.height,2.f,3', setup: code(setup) }), b = lab.bench, tool = new PointerTool(b), at = (p) => { const c = b.view.toCanvas(p); return { sx: c.x, sy: c.y, ...b.view.toWorld(c.x, c.y), coarse: false, shift: false }; };
  const drag = (from, to) => { tool.down(at(from)); for (let i = 1; i <= 6; i++) tool.move(at({ x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y - from.y) * i / 6 })); tool.up(at(to)); };
  const lens = () => b.scene.get(2), obj = () => b.scene.get(1), mir = () => b.scene.get(3);
  b.select(lens()); drag(tool.handle(lens()), { x: 30, y: 30 }); ok(lens().angle === 0, 'lock=turn: the turning dot cannot turn the lens');
  b.select(lens()); drag(lens().ends[0], { x: 0, y: 40 }); ok(lens().height === 40, 'lock=2.height: the lens’s stretch square cannot stretch it');
  b.select(obj()); drag(obj().tip, { x: -45, y: 20 }); ok(obj().height === 20, 'an unlocked object’s tip still stretches it');
  b.select(lens()); drag({ x: 20, y: 0 }, { x: -12, y: 0 }); ok(lens().f === 20, 'lock=2.f: F dragged through the lens leaves it converging');
  b.select(mir()); drag(tool.handle(mir()), { x: 60, y: 60 }); drag(mir().ends[0], { x: 60, y: 50 }); drag({ x: 60 - 15, y: 0 }, { x: 80, y: 0 }); drag({ x: 60, y: 0 }, { x: 70, y: 10 });
  ok(mir().angle === 180 && mir().height === 30 && mir().f === 15 && mir().x === 60, 'a locked mirror: no turn, stretch, F or move');
  ok(RayRules.check(Scene.from(Setup.normalize(lab.task.setup).rays), b.scene, b.locks, b.allow) === '', 'the bench is lawful after every drag'); }
{ const lab = open({ task: 1, lock: 'move', setup: code({ mode: 'rays', rays: { els: [{ t: 'lens', id: 2, x: 0, y: 0, f: 20, height: 40 }] } }) }), b = lab.bench, tool = new PointerTool(b), at = (p) => { const c = b.view.toCanvas(p); return { sx: c.x, sy: c.y, ...b.view.toWorld(c.x, c.y), coarse: false, shift: false }; };
  b.select(b.scene.get(2)); tool.down(at({ x: 20, y: 0 })); for (const x of [10, 0, -5, -12]) tool.move(at({ x, y: 0 })); tool.up(at({ x: -12, y: 0 })); ok(b.scene.get(2).f === -12, 'lock=move: F can still be dragged through the lens (f = 20 becomes −12)');
  tool.down(at(b.scene.get(2).ends[1])); tool.move(at({ x: 0, y: -10 })); tool.move(at({ x: 0, y: -30 })); tool.up(at({ x: 0, y: -30 })); ok(b.scene.get(2).height === 60 && b.scene.get(2).x === 0, 'and the lens stretches about its middle without moving'); }

// ---- the summaries ----
for (const key of ['lens', 'object', 'prism', 'twoslit', 'grating', 'eye', 'hair', 'three', 'circular', 'brewster']) { const lab = open({ preset: key }), s = lab.summary(), txt = JSON.stringify(s);
  ok(s.v === 1 && s.lab === 'optics-lab' && s.mode === lab.mode && Array.isArray(s.parts) && s.derived && s.run && s.changed, key + ': summary has its parts');
  ok(txt.length < 50000, key + ': small (' + txt.length + ' bytes)'); ok(!/NaN|Infinity/.test(txt), key + ': finite');
  const nums = []; JSON.parse(txt, (k, v) => { if (typeof v === 'number') nums.push(v); return v; }); ok(nums.every((v) => v === 0 || String(Math.abs(v)).replace(/^0\.0*|\.|e.*$/g, '').length <= 7), key + ': six significant figures');
  ok(JSON.stringify(lab.summary().parts.map((p) => p.id)) === JSON.stringify(s.parts.map((p) => p.id)), key + ': ids stay the same'); }
{ const s = open({ preset: 'object' }).summary(); ok(s.parts.find((p) => p.id === '2').f === 0.2 && s.parts.find((p) => p.id === '1').x === -0.45, 'rays: SI (cm to m)'); ok(s.derived.images[0].m === -0.8 && s.derived.images[0].sPrime === 0.36, 'rays: images in SI');
  const w = open({ preset: 'twoslit' }).summary(); ok(w.parts.find((p) => p.id === 'source').lambda === 6.328e-7 && w.derived.fringeSpacing > 0 && w.tools.cursors, 'waves: SI and the cursors');
  const p = open({ preset: 'brewster' }).summary(); ok(p.derived.scene === 'reflect' && p.derived.reflected.polarization === 's', 'pol: the reflection'); }

// ---- the three worked goal tests (the README's, exactly) ----
// Rays: "place the lens so the image is real and twice the size"
{ const setup = { mode: 'rays', rays: { els: [{ t: 'object', id: 1, x: -45, y: 0, angle: 0, nm: 0, height: 8 }, { t: 'lens', id: 2, x: 0, y: 0, f: 20, height: 40 }] } };
  const lab = open({ task: 1, lock: '1,2.f,2.y,2.height,turn,real,chroma', allow: '', setup: code(setup) }), b = lab.bench;
  const checks = [{ test: (s) => s.changed.ids.includes('2'), say: 'Move the lens.' },
    { test: (s) => s.derived.images.length > 0, say: 'There is no image now: is the object more than one focal length from the lens?' },
    { test: (s) => s.derived.images[0].kind === 'real', say: 'That image is virtual: where must the object be for a real image?' },
    { test: (s) => Math.abs(s.derived.images[0].m + 2) <= 0.05, say: 'Real, but not twice the size: m = −dᵢ/dₒ, so how far from the lens must the object be?' }];
  ok(goal(checks, lab.summary()) === 'Move the lens.', 'rays goal: nothing changed yet'); b.select(b.scene.get(2)); b.nudge(-30, 0); ok(/virtual/.test(goal(checks, lab.summary())), 'rays goal: at dₒ = 15 cm (inside f) the image is virtual');
  b.nudge(10, 0); b.nudge(5, 0); const s = lab.summary(); ok(goal(checks, s) === 'done', 'rays goal: lens at −15 cm (dₒ = 30 cm) passes (m = ' + s.derived.images[0].m + ')'); }
// Waves: "choose a slit spacing so the fringes are 3.2 mm apart on the screen"
{ const setup = { mode: 'waves', waves: { src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'double', d: 2e-4, a: 4e-5 }, L: 1.2 } };
  const lab = open({ task: 1, lock: 'wavelength,distance,width,aperture.kind,source', hide: 'spacing,position,angle', setup: code(setup) });
  const checks = [{ test: (s) => s.parts.find((p) => p.id === 'aperture').kind === 'double', say: 'Use the double slit.' },
    { test: (s) => s.changed.ids.includes('aperture'), say: 'Change the slit spacing d.' },
    { test: (s) => Math.abs(s.derived.fringeSpacing - 3.2e-3) <= 0.05e-3, say: 'Not 3.2 mm yet. Measure Δy with the cursors: does a larger d push the fringes together or apart?' }];
  ok(goal(checks, lab.summary()) === 'Change the slit spacing d.', 'waves goal: unchanged'); lab.setField('ap', 'd', 0.3); ok(/Not 3.2 mm/.test(goal(checks, lab.summary())), 'waves goal: d = 0.300 mm is not it');
  lab.setField('ap', 'd', 0.237); ok(goal(checks, lab.summary()) === 'done', 'waves goal: d = 0.237 mm passes (Δy = ' + (lab.summary().derived.fringeSpacing * 1e3).toFixed(3) + ' mm)'); }
// Polarization: "turn the middle polarizer so 12.5% of the unpolarized light gets through"
{ const pol = { scene: 'chain', src: { kind: 'unpol' }, els: [{ id: 'p1', kind: 'polarizer', angle: 0 }, { id: 'p2', kind: 'polarizer', angle: 20 }, { id: 'p3', kind: 'polarizer', angle: 90 }] };
  const lab = open({ task: 1, lock: 'p1,p3,add,source', hide: 'angle,out', setup: code({ mode: 'pol', pol }) });
  const checks = [{ test: (s) => s.changed.ids.includes('p2'), say: 'Turn the middle polarizer, P2.' },
    { test: (s) => Math.abs(s.derived.out - 0.125) <= 0.003, say: 'Not 12.5% yet. Read the meter after each polarizer: at what angle between P1 and P2 does each of them pass half?' }];
  ok(goal(checks, lab.summary()) === 'Turn the middle polarizer, P2.', 'pol goal: unchanged'); lab.setField('p2', 'angle', 30); ok(/Not 12.5%/.test(goal(checks, lab.summary())), 'pol goal: 30° is not it');
  lab.setField('p2', 'angle', 45); ok(goal(checks, lab.summary()) === 'done', 'pol goal: 45° passes'); lab.setField('p2', 'angle', 135); ok(goal(checks, lab.summary()) === 'done', 'pol goal: so does 135°'); }


// ---- A5 (Seth, 2026-12-07): holding a stepper keeps it going; one click is one step (a fake clock, no waiting) ----
{ const { Hold, FakeClock } = L; const clk = new FakeClock(), h = new Hold(clk); let n = 0; const step = () => { n++; return n < 40; };
  h.start('x', step); ok(n === 1 && h.on, 'a press steps once at once'); clk.advance(399); ok(n === 1, 'nothing more before 0.4 s');
  clk.advance(1); ok(n === 2, 'then it repeats'); clk.advance(1000); ok(n === 10, 'about 8 a second (' + n + ' after 1.4 s)');
  clk.advance(1000); ok(n >= 19 && n <= 21, 'a little faster after a while (' + n + ' after 2.4 s)'); h.stop(); const k = n; clk.advance(3000); ok(n === k && !h.on, 'and stops on release');
  n = 0; h.start('x', step); clk.advance(10000); ok(n === 40 && !h.on, 'it stops by itself at the end of the range');
  n = 0; h.start('x', step); h.stop(); clk.advance(2000); ok(n === 1, 'a click (press and release at once) is exactly one step');
  // the real steppers: turn, zoom, brightness; each step changes the bench once, and a lock stops the repeat
  const app = { state: {}, run: (f) => () => f(), refresh() {}, setState() {} }, lab = new Lab().open(TaskLink.read('?preset=object')); app.lab = lab; app.bench = lab.bench;
  const mp = new ModePanel(app), acts = {}; app.holdBtn = (key, fn) => { acts[key] = fn; return { hold: key, onClick: () => fn() }; };
  lab.bench.select(lab.bench.scene.els[1]); const base = new L.Panel(app).all(); mp.all(base); const a0 = lab.bench.selected.angle;
  ok(acts.rotL() === true && lab.bench.selected.angle === Angle0(a0 + 15), 'held ↺ turns the lens 15° a step'); ok(acts['rzoom+']() === true, 'held + zooms in');
  for (let i = 0; i < 60; i++) acts['rzoom+'](); ok(acts['rzoom+']() === false, 'and stops when the zoom can go no further');
  const lab2 = new Lab().open(TaskLink.read('?task=1&lock=turn&preset=object')); app.lab = lab2; app.bench = lab2.bench; lab2.bench.select(lab2.bench.scene.els[1]); new ModePanel(app).all(new L.Panel(app).all());
  ok(acts.rotL() === false, 'a locked turn stops the repeat at once');
  const lab3 = new Lab().open(TaskLink.read('?preset=twoslit')); app.lab = lab3; app.bench = lab3.bench; new ModePanel(app).all(new L.Panel(app).all()); let c = 0; while (acts['sun+']() && c < 50) c++;
  ok(lab3.setup.waves.view.exposure === 8 && c === 8, 'held ☀+ brightens a stop a step and stops at +8'); }
function Angle0(a) { return L.Angle.wrap(a); }

done('t-protocol');
