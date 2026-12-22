// Staged controls (?stage=N, docs/STAGED-CONTROLS.md): which controls each stage shows, All controls and back, and that
// without the option (or at the last stage) the bench is the whole bench.
const L = require('./load.js'), { Lab, Panel, Link, TaskParams, TaskSetup, Stage, PRESETS, ok, done } = L;
const app = (s) => ({ lab: s, state: {}, big: false, detail: true, graphs: { canClose: () => false }, run: (fn) => fn, refresh() {}, setState() {}, zoom() {} });
const open = (mode, key, n) => { const s = new Lab(); s.load(mode, key); s.setStage(n); return s; };
const task = (setup, extra, n) => { const s = new Lab(); s.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode(setup) + (extra || ''))); s.setStage(n); return s; };
const all = (s) => new Panel(app(s)).all(), names = (list) => list.map((x) => x.label).join('|');
const controls = (s) => { const out = new Set(), was = s.sel; const add = (v) => { for (const [k, on] of [['worlds', v.showWorlds && v.showTabs], ['add', v.canAdd], ['delete', v.canDelete], ['e', v.hasE], ['e number', v.hasE && v.eNum], ['detail', v.showDetail], ['bars', v.showBars], ['table', v.showTable], ['axes', v.hasAxes]]) if (on) out.add(k);
    if (v.showWorlds) for (const x of v.presetItems) out.add('preset:' + x.label); if (v.showWorlds && v.showTabs) for (const x of v.modeTabs) out.add('world:' + x.label);
    if (v.showChipRow) for (const x of v.showChips) out.add('show:' + x.label); if (v.showGraphRow) for (const x of v.graphTabs) out.add('graph:' + x.label); for (const x of v.clockBtns) out.add('clock:' + x.label); if (!/display:none/.test(v.viewBoxStyle)) out.add('zoom');
    for (const f of v.selFields) out.add('field:' + f.tex); for (const f of v.vecFields) out.add('vec:' + f.tex); for (const f of v.chargeFields) out.add('spring:' + f.tex); for (const r of v.briefRows) out.add('row:' + r.name); };
  for (const id of [null, ...s.setup.bodies.map((b) => b.id)]) { s.select(id); add(all(s)); } s.sel = was; return out; };

// ---- the address ----
ok([1, 2, 3].every((n) => Stage.read('?stage=' + n) === n), 'stage=1, 2, 3 are read');
ok(['', '?mode=track', '?stage=', '?stage=0', '?stage=4', '?stage=9', '?stage=x', '?stage=1.5'].every((q) => Stage.read(q) === 0), 'no stage, the last stage and nonsense are the whole bench');

for (const mode of Object.keys(PRESETS)) for (const p of PRESETS[mode]) { const nm = mode + '/' + p.key, a = new Lab(); a.load(mode, p.key); const b = open(mode, p.key, 0);
  ok([...controls(a)].join() === [...controls(b)].join() && JSON.stringify(a.show) === JSON.stringify(b.show) && !all(b).showStageBtn, nm + ': stage 0 is the whole bench, with no All controls button');
  const S = [1, 2, 3, 0].map((n) => controls(open(mode, p.key, n))); for (let i = 0; i < 3; i++) { ok([...S[i]].every((c) => S[i + 1].has(c)), nm + ': stage ' + (i + 2) + ' keeps all of stage ' + (i + 1) + ' (' + [...S[i]].filter((c) => !S[i + 1].has(c)) + ')'); ok(S[i].size < S[i + 1].size, nm + ': and adds something'); } }

// ---- stage 1: bumpers, masses and velocities, before and now, momentum and force ----
{ const s = open('track', 'chase', 1), v = all(s); ok(v.showStageBtn && v.stagePressed === 'false' && !v.showWorlds && !v.showChipRow && !v.showBars && !v.canAdd && !v.showDetailBtn, 'stage 1: no worlds, presets, Show row, bars, Add or component list');
  ok(v.taskWhat === 'Track: Catching up' && v.showReopen && names(v.graphTabs) === 'Momentum|Force|Off' && names(v.clockBtns) === '▶ Run|↺|1×', 'stage 1: the name of the set-up, a Reset, two graphs, and slow motion');
  ok(names(v.eChips) === 'Spring bumpers|Soft bumpers|Velcro' && !v.eNum && v.briefRows.map((r) => r.name).join() === 'A,B,Total', 'stage 1: bumpers by name; momentum in the table, not K'); ok(v.briefRows[2].v === '' && all(open('track', 'chase', 3)).briefRows[2].v === '0.540', 'the velocity of the center of mass waits for stage 3'); ok(!s.show.cm && !s.show.P && s.show.p && s.show.forces, 'stage 1: no center-of-mass marker');
  s.select('B'); ok(all(s).selFields.length === 1 && all(s).vecFields.length === 1 && !all(s).canDelete, 'stage 1: a cart has a mass and a starting velocity');
  s.setField('B', 'm', '1.6'); s.setE(0); ok(all(s).taskWhat === 'Track: Catching up (changed)', 'a change shows in the name'); s.reopen(); ok(s.body('B').m === 0.6 && s.setup.e === 1 && !s.show.cm, 'and Reset takes it back'); }
{ const s = open('track', 'equal', 2), v = all(s); ok(v.showWorlds && !v.showTabs && v.presetItems.length === 7 && v.hasE && v.eNum && v.graphTabs.some((g) => g.label === 'Energy') && v.briefRows.some((r) => r.name === 'K'), 'stage 2: the track presets, e, energy'); s.load('track', 'heavyLight'); ok(s.stage === 2 && !s.show.cm, 'a preset keeps the stage');
  const t = open('table', 'crossing', 3), w = all(t); ok(names(w.modeTabs) === '▭ Track|◎ Table' && w.showChipRow && t.show.cm && w.showDetailBtn && !w.canAdd, 'stage 3: track and table, the Show buttons, every component'); t.select('A'); ok(all(t).vecFields.length === 2 && all(t).selFields.length === 1, 'stage 3: positions, not sizes');
  ok(names(all(open('space', 'moon', 3)).modeTabs).includes('Space'), 'a bench opened in space keeps its own tab'); }

// ---- All controls, and back ----
for (const n of [1, 2, 3]) { const s = open('track', 'chase', n), before = [...controls(s)].join(); s.hide(true); s.setAll(true); ok(s.hidden && all(s).stagePressed === 'true', n + ': All controls is lit, and hidden values stay hidden'); s.hide(false);
  ok([...controls(s)].join() === [...controls(open('track', 'chase', 0))].join() && s.show.cm && s.show.P, n + ': All controls is the whole bench');
  s.setGraph('energy'); s.toggleShow('v'); s.setField('A', 'm', '0.45'); s.setAll(false); ok((n > 1 || s.graph === 'momentum') && (n === 3 ? s.show.v && s.show.cm : !s.show.v && !s.show.cm) && s.body('A').m === 0.45, n + ': back again, nothing is left on without its button, and the carts stay as they are');
  ok([...controls(s)].join() === before, n + ': the same controls as before'); }
{ const s = new Lab(); Link.apply(s, '?mode=track&preset=chase&hide=forces'); s.setStage(1); s.setAll(true); ok(!s.show.forces && s.show.cm, 'hide=forces: still off in All controls'); ok(open('track', 'equal', 1).viewFixed && !open('track', 'equal', 3).viewFixed && !open('track', 'equal', 0).viewFixed, 'no zooming or panning before there is a Fit button'); }

// ---- in a task ----
{ const STOP = { mode: 'track', e: 0, bodies: [{ id: 'A', m: 0.6, x: -0.8, vx: 0.8 }, { id: 'B', m: 0.4, x: 0.5, vx: -0.2 }], graph: 'momentum' };
  const s = task(STOP, '&allow=&lock=mass,size,restitution,remove,position,a&hide=values,graphs,bars', 1), v = all(s); ok(s.hidden && !v.showGraphRow && !v.hasE && !v.showReopen && v.isTask && !v.showWorlds, 'a task at stage 1: bumpers it fixes are not listed; no presets');
  s.select('B'); ok(all(s).vecFields[0].comps[0].isInput, 'what the task leaves free can be typed'); s.setVec('B', 'v', 'x', '-1.2'); s.setAll(true); const w = all(s); ok(s.hidden && !w.showGraphRow && !w.showBars && !w.showHideBtn && !w.showWorlds && !w.canAdd && s.graph === 'off', 'All controls shows nothing the task hides'); s.setAll(false); ok(s.body('B').vx === -1.2 && s.hidden, 'and changes nothing');
  s.resetTask(); ok(s.body('B').vx === -0.2 && !s.show.cm && s.graph === 'off', 'the task’s Reset keeps the stage');
  const c = task({ ...STOP, mode: 'table' }, '&show=cm', 1); ok(c.show.cm, 'show=cm: the task gets its marker at any stage'); const f = task(STOP, '&lock=mass,velocity', 1); ok(all(f).hasE && all(f).eChips.length === 3, 'bumpers the task leaves free are there'); }
done('stage');
