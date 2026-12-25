// Staged controls (?stage=N, docs/STAGED-CONTROLS.md): which controls each stage shows, All controls and back, and that
// without the option (or at the last stage) the bench is the whole bench.
const L = require('./load.js'), { Workbench, Scene, Panel, Block, Push, Surface, TaskParams, TaskSetup, Stage, PRESETS, ok, done } = L;
const app = (b) => ({ bench: b, state: {}, big: false, run: (fn) => fn, refresh() {}, setState(s) { Object.assign(this.state, typeof s === 'function' ? s(this.state) : s); }, setCanvas() {}, setGraph() {}, typeField() {}, endField() {} });
const motion = (b) => { b.setGraph(b.hasGraph('motion') ? 'motion' : null); return b; };
const open = (preset, n) => { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(preset); b.setStage(n); return b; };
const task = (setup, extra, n) => { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('incline'); b.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode(setup) + (extra || ''))); b.setStage(n); return b; };
const all = (b) => new Panel(app(b)).all(), find = (b, C) => b.scene.els.find((e) => e instanceof C), names = (list) => list.map((x) => x.label).join('|');
// everything the panel offers, as one list of names (so that stages can be compared)
const controls = (b) => { const out = new Set(), was = b.selId; const add = (v) => { for (const [k, on] of [['add', v.showAdd], ['presets', v.showPresets], ['undo', v.showUndo], ['view', v.showView], ['hide', v.showHideBtn], ['summary', v.showSummaryHead], ['turn', v.canTurn], ['copy', v.canCopy], ['delete', v.canDelete], ['axes', v.hasAxes]]) if (on) out.add(k);
    for (const k of ['toolBtns', 'zoomBtns', 'clockBtns', 'gItems']) for (const x of v[k]) out.add(k + ':' + x.label); if (v.showGraphBar) for (const x of v.graphTabs) out.add('graph:' + x.label); if (v.hasAxes) for (const x of v.axisChips) out.add('axis:' + x.label);
    if (v.showView) for (const x of v.viewItems) out.add('view:' + x.label); if (v.showPresets) for (const x of v.presetItems) out.add('preset:' + x.label);
    for (const f of v.selFields) out.add('field:' + v.selKind + ':' + (f.label || f.tex)); for (const f of v.vecFields) out.add('vec:' + f.tex); for (const m of v.muRows) out.add('mu:' + m.name); for (const c of v.selChips) out.add('chip:' + c.label); };
  for (const el of [null, ...b.scene.els]) { b.select(el); add(all(b)); } b.selId = was; return out; };

// ---- the address ----
ok([1, 2, 3].every((n) => Stage.read('?stage=' + n) === n), 'stage=1, 2, 3 are read');
ok(['', '?preset=push', '?stage=', '?stage=0', '?stage=4', '?stage=9', '?stage=x', '?stage=1.5', '?stage=-1'].every((q) => Stage.read(q) === 0), 'no stage, the last stage and nonsense are the whole bench');

// ---- the whole bench, unchanged ----
for (const p of PRESETS) { const a = new Workbench(); a.view.resize(560, 400); a.loadPreset(p.key); const b = open(p.key, 0); ok([...controls(a)].join() === [...controls(b)].join() && a.graph === b.graph, p.key + ': stage 0 changes nothing');
  ok(!all(b).showStageBtn && !b.staged, p.key + ': and has no All controls button'); }

// ---- each stage shows more than the one before, and never something the next one lacks ----
for (const p of PRESETS) { const S = [1, 2, 3, 0].map((n) => controls(motion(open(p.key, n))));   // (on one graph, since the energy graph has no x and y)
  for (let i = 0; i < 3; i++) { ok([...S[i]].every((c) => S[i + 1].has(c)), p.key + ': stage ' + (i + 2) + ' keeps all of stage ' + (i + 1) + ' (' + [...S[i]].filter((c) => !S[i + 1].has(c)) + ')'); ok(S[i].size < S[i + 1].size, p.key + ': and adds something'); } }

// ---- stage 1: push, run, read the forces ----
{ const b = open('push', 1), v = all(b); ok(v.showStageBtn && v.stagePressed === 'false', 'stage 1 has the All controls button, not lit');
  ok(!v.showAdd && !v.showPresets && !v.showView && !v.showUndo && !v.showGraphBar && b.graph === null && v.newLabel === 'Reset', 'stage 1: no Add, presets, view, undo or graphs; Reset is there');
  ok(names(v.clockBtns) === '▶ Run|↺' && !v.toolBtns.length && !v.zoomBtns.length && /display:none/.test(v.zoomBoxStyle) && !v.gItems.length && !v.gFixed, 'stage 1: Run and back to the start; no tools, zoom or gravity');
  b.select(find(b, Push)); ok(names(all(b).selFields) === 'Magnitude F|Direction' && !all(b).canTurn && !all(b).canDelete, 'stage 1: a push has a magnitude and a direction');
  b.select(find(b, Block)); const w = all(b); ok(names(w.selFields) === 'Mass' && !w.hasVecs && !w.hasChips && w.forceRows.length === 4 && w.motionRows.length === 4 && !w.canCopy, 'stage 1: a block has its mass, its forces and its motion'); }
// a push into a wall needs no friction: it works at stage 1, its two normal forces told apart by what exerts them
{ const b = open('wallPush', 1); b.select(find(b, Block)); const v = all(b); ok(v.forceRows.map((r) => r.what).join('|').match(/Normal force from (Floor|Wall)/g).length === 2 && !v.hasMu && !v.selFields.some((f) => f.isTex), 'stage 1: normal forces from the floor and from the wall, and no μ'); }
// ---- stage 2: the graphs; stage 3: friction, gravity, presets ----
{ const b = open('push', 2), v = all(b); ok(names(v.graphTabs) === 'Motion|Forces|Off' && b.graph === 'forces' && v.gFixed && !v.gItems.length, 'stage 2: Motion and Forces graphs, and g to read');
  const c = open('hanging', 2); ok(c.graph === 'motion' && c.axis === 'y', 'stage 2: a preset that opens on Energy opens on Motion, along the direction it moves');
  const d = open('incline', 3); ok(d.axis === 's' && all(d).axisChips.length === 3 && names(all(d).viewItems) === 'Components|Values|Text view', 'stage 3: along the surface; Values and Components');
  ok(all(d).gItems.length === 4 && !all(d).presetItems.some((p) => /spring|Pendulum/i.test(p.label)) && all(d).presetItems.length === 12, 'stage 3: gravity, and the presets without a spring or a pendulum');
  d.select(find(d, Surface)); ok(all(d).selFields.map((f) => f.label || f.tex).join('|') === 'Angle|\\mu_{\\text{s}}|\\mu_{\\text{k}}', 'stage 3: a ramp has its angle and friction');
  d.loadPreset('projectile'); ok(d.graph === 'motion' && d.stage === 3 && d.scene.opts.trails, 'a preset keeps the stage'); }

// ---- All controls, and back ----
for (const n of [1, 2, 3]) { const b = open('push', n), before = [...controls(b)].join(), g0 = b.graph; b.hide(true); b.setAll(true); ok(b.hidden, n + ': All controls leaves hidden forces hidden');
  ok([...controls(b)].filter((c) => !/^graph:|^axis|^axes/.test(c)).join() === [...controls(open('push', 0))].filter((c) => !/^graph:|^axis|^axes/.test(c)).join() && all(b).stagePressed === 'true', n + ': All controls is the whole bench, and is lit');
  b.setGraph('energy'); b.toggleOpt('components'); b.toggleTape(); b.toggleAngle(); b.speed = 0.25; b.scene.get(3).F = 21; b.setAll(false); b.hide(false);
  ok(b.graph !== 'energy' && !b.measure.tape && !b.measure.angleOn && (n === 3 ? b.speed === 0.25 : b.speed === 1 && !b.scene.opts.components), n + ': back again, nothing is left on without its button');
  ok(b.scene.get(3).F === 21, n + ': and the bench is as the student left it'); b.setGraph(g0); b.speed = 1; ok([...controls(b)].join() === before, n + ': the same controls as before'); }
// ---- Reset at a stage goes back to the opening set-up, not to an empty bench ----
{ const b = open('push', 1); b.edit((s) => { s.get(3).F = 33; s.get(2).x += 0.4; }); b.clear(); ok(b.scene.get(3).F === 10 && b.scene.els.length === 3 && b.graph === null, 'Reset brings the opening set-up back');
  const o = open('push', 0); o.clear(); ok(o.scene.isEmpty, 'the whole bench still clears its bench'); ok(b.viewFixed && !open('push', 3).viewFixed && !o.viewFixed, 'no zooming or panning before there is a Fit button'); }

// ---- in a task: hidden stays hidden, and what the task asks for by name is there ----
const CRATE = { els: [{ t: 'surface', id: 1, x: -4.5, y: 0, angle: 0, length: 9, muS: 0.4, muK: 0.3 }, { t: 'block', id: 2, x: -3.6, y: 0.25, mass: 4.5, w: 0.6, h: 0.5 }, { t: 'push', id: 3, on: 2, F: 24, angle: 0 }], graph: 'motion', axis: 'x' };
{ const b = task(CRATE, '&lock=mass,friction,layout&show=graphs', 1), v = all(b); ok(b.graph === 'motion' && v.showGraphBar && names(v.graphTabs) === 'Motion|Off' && !v.hasAxes, 'show=graphs: the graph the task opens on is there at stage 1');
  b.clear(); ok(b.graph === 'motion' && b.scene.get(3).F === 24, 'and after Reset'); ok(v.newLabel === 'Reset' && !v.showAdd, 'no Add unless the task allows something');
  const c = task(CRATE, '&hide=forces,values,motion,graphs&allow=', 1); c.setAll(true); const w = all(c); ok(!w.showHideBtn && !w.showGraphBar && c.graph === null && !w.showAdd && !w.showPresets && c.hidden && !w.viewItems.some((x) => x.label === 'Values'), 'All controls shows nothing the task hides'); c.setAll(false); ok(c.hidden && c.graph === null, 'nor does going back');
  const a = task({ ...CRATE, els: CRATE.els.slice(0, 2) }, '&allow=push&lock=mass,friction,layout,size,remove', 1), x = all(a); ok(x.showAdd && x.addItems.filter((i) => i.isBtn).length === 1, 'allow=push: Add is there at stage 1, with only the push');
  a.add('push'); const L0 = a.link; ok(!!L0, 'and it starts joining'); a.link = null; a.edit((s) => s.add(new Push({ on: 2, F: 10, angle: 0 }))); a.select(find(a, Push)); ok(!!find(a, Push) && all(a).canDelete, 'a push the student added can be deleted'); a.select(a.scene.get(2)); ok(!all(a).canDelete, 'the task’s own block cannot'); }
done('stage');
