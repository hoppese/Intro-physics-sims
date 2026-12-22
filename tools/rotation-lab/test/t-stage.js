// Staged controls (?stage=N, docs/STAGED-CONTROLS.md): which controls each stage shows, All controls and back, and that
// without the option (or at the last stage) the bench is the whole bench. Also: a choice a task has fixed shows only what it is.
const L = require('./load.js'), { Lab, Panel, PRESETS, SCENE_KEYS, Setup, Stage, TaskLink, Graphs, Renderer, ok, done } = L;
const app = (lab) => ({ lab, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraph() {}, copyShare() {}, submitBug() {} });
const all = (l) => new Panel(app(l)).all(), names = (x) => x.map((c) => c.label).join('|'), chips = (v) => names(v.cardChips.filter((c) => c.isChip));
const open = (q, n) => { const l = new Lab(); l.view.resize(560, 400); TaskLink.apply(l, TaskLink.read('?' + q)); l.setStage(n); return l; };
const controls = (l) => { const out = new Set(), was = l.sel; for (const id of [null, ...l.setup.parts.map((p) => p.id)]) { l.sel = id; const v = all(l); for (const b of v.cardBoxes) out.add((id || 'scene') + ' box:' + b.tex); for (const c of v.cardChips) if (c.isChip) out.add((id || 'scene') + ' chip:' + c.label); if (v.canDelete) out.add('delete:' + id); } l.sel = was; const v = all(l);
  for (const k of ['sceneTabs', 'dimBtns', 'camBtns', 'showChips', 'graphTabs']) for (const x of v[k]) out.add(k + ':' + x.label); if (v.notTask) out.add('presets'); if (v.hasUndo) out.add('undo'); if (v.canAddAny) out.add('add'); if (v.canHide) out.add('hide');
  if (!/display:none/.test(v.viewBoxStyle)) out.add('zoom'); for (const x of v.clockBtns) out.add('clock:' + (/Run|Pause/.test(x.label) ? 'run' : /×/.test(x.label) ? 'slow' : x.label)); for (const r of [...(v.ttRows || []), ...(v.ttVecs || []), ...(v.ttLine || [])]) out.add('read:' + r.tex); for (const f of v.infoFormulas) out.add('info:' + f.expr); return out; };
// what is written on the canvas
const words = (l) => { const t = [], g = new Proxy({}, { get: (o, k) => k === 'measureText' ? (x) => ({ width: String(x).length * 6 }) : k === 'fillText' ? (x) => t.push(String(x)) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } }); new Renderer().draw(g, l); return t.join(' '); };

ok([1, 2, 3].every((n) => Stage.read('?stage=' + n) === n) && ['', '?stage=', '?stage=0', '?stage=4', '?stage=x', '?stage=-1'].every((q) => Stage.read(q) === 0), 'stage=1 to 3 are read; the last stage and nonsense are the whole bench');
for (const sc of SCENE_KEYS) for (const { key } of PRESETS[sc]) { const q = 'preset=' + key, a = new Lab(); a.view.resize(560, 400); TaskLink.apply(a, TaskLink.read('?' + q)); const S = [1, 2, 3, 0].map((n) => controls(open(q, n)));
  ok([...controls(a)].join() === [...S[3]].join() && !all(open(q, 0)).showStageBtn && words(a) === words(open(q, 0)), key + ': without a stage nothing changes');
  for (const i of [0, 1, 2]) ok([...S[i]].every((c) => S[i + 1].has(c)) && S[i].size < S[i + 1].size, key + ': the next stage keeps all of stage ' + (i + 1) + ' and adds to it');
  for (const n of [1, 2, 3]) { const l = open(q, n), set0 = JSON.stringify(l.setup), show0 = JSON.stringify(l.show), dim0 = l.is3d; l.setAll(true); ok([...controls(l)].join() === [...S[3]].join() && all(l).stagePressed === 'true', key + ' ' + n + ': All controls is the whole bench, and is lit');
    l.toggleShow('cross'); l.toggleShow('arms'); l.toggleShow('forces'); if (n === 1) l.speed = 0.25; l.setDim(!l.is3d); l.load(sc === 'beam' ? 'ramp' : 'beam'); l.setAll(false);
    ok([...controls(l)].join() === [...S[n - 1]].join() && JSON.stringify(l.setup) === set0 && l.is3d === dim0 && (n > 1 || (JSON.stringify(l.show) === show0 && l.speed === 1)), key + ' ' + n + ': and back to what the page opened, nothing left on without its button'); } }

// ---- stage 1: spinning only ----
{ const l = open('preset=spinDown', 1), v = all(l); ok(names(v.clockBtns) === '▶ Run|↺' && names(v.showChips) === 'Motion|Values' && names(v.graphTabs) === 'θ, ω, α|Off' && chips(v) === 'Disk' && !v.notTask && v.isTask && v.headLabel === 'Set-up' && !v.hasUndo && !v.canAddAny, 'stage 1: run and back, Motion and Values, one graph, the platform as it is');
  ok(v.ttRows.map((r) => r.tex).join() === '\\omega' && v.ttLine.map((r) => r.tex).join() === '\\alpha,\\theta' && v.infoFormulas.length === 1, 'stage 1: reads ω, α and θ; one formula'); l.play(); for (let i = 0; i < 60; i++) l.tick(1 / 60);
  ok(!/τ|L =|kg·m²\/s/.test(words(l)) && /ω/.test(words(l)), 'stage 1: neither torque nor L is written on the picture'); ok(/ L|kg·m²\/s/.test(words((l.setAll(true), l))), '(All controls: L is)'); }
// ---- stages 2 and 3 ----
{ const v = all(open('preset=combo', 2)); ok(names(v.showChips) === 'r × F|Forces|Motion|Lever arms|Values' && v.ttRows.map((r) => r.tex).join() === 'I,\\omega,K' && !v.cardBoxes.some((b) => /slide|Delta/.test(b.tex)) && !v.canAddAny, 'stage 2: torque, I and K, no L, no sliding weights, no Add');
  const w = all(open('preset=chair', 2)); ok(w.cardBoxes.some((b) => /slide/.test(b.tex)), 'stage 2: weights that do slide keep their time box'); const u = all(open('preset=chair', 3)); ok(u.canAddAny && u.ttRows.some((r) => r.tex === 'L') && names(u.graphTabs) === 'θ, ω, α|I, L, K|Off' && !u.dimBtns.length, 'stage 3: L, its graph, Add; no 3D switch yet');
  ok(all(open('preset=whichWay', 2)).camBtns.length > 0, 'a link that opens in 3D keeps the camera buttons'); }
// ---- in a task ----
{ const S = (key) => { const l = new Lab(); l.load(...(() => { for (const sc of SCENE_KEYS) if (PRESETS[sc].some((p) => p.key === key)) return [sc, key]; })()); return Setup.encode(l.setup); };
  const SPIN = 'task=1&setup=' + S('spinDown') + '&allow=&lock=platform,friction,slide,gravity,dimension&hide=values,table,graphs,I,omega,L,K,tau,alpha,theta';
  ok(chips(all(open(SPIN, 0))) === 'Disk' && chips(all(open('task=1&setup=' + S('seesaw') + '&lock=gravity', 0))) === 'Earth', 'a task, no stage: a fixed choice shows only what it is (Disk; Earth)');
  ok(chips(all(open('task=1&setup=' + S('spinDown'), 0))) === 'Disk|Ring|Rod' && chips(all(open('task=1&setup=' + S('seesaw'), 1))) === 'Earth|Moon|Mars', 'a choice the task leaves free keeps its buttons, at any stage');
  const l = open(SPIN, 1), v = all(l); ok(v.cardBoxes.filter((b) => b.isInput).map((b) => b.tex).join() === '\\omega_0' && names(v.showChips) === 'Motion', 'stage 1: the task’s one box'); l.setField(null, 'omega0', 5.2); l.setAll(true); const w = all(l); ok(!w.graphTabs.length && !w.canHide && !w.notTask && !w.hasTable && !w.ttLine.length, 'All controls does not show what a task hides'); l.setAll(false); ok(l.setup.omega0 === 5.2, 'and the student’s own answer stays');
  l.restart(); ok(l.setup.omega0 === 6 && !l.show.forces, 'Reset keeps the stage'); ok(all(open('task=1&setup=' + S('seesaw') + '&allow=force', 2)).canAddAny && !all(open('task=1&setup=' + S('seesaw'), 2)).canAddAny, 'allow=force: Add is there at any stage');
  ok(names(all(open(SPIN + '&show=cross', 1)).showChips) === 'r × F|Motion' && !/Forces/.test(names(all(open('task=1&setup=' + S('seesaw') + '&hide=forces', 2)).showChips)), 'show=cross: there at any stage; hide=forces: gone'); }
done('stage');
