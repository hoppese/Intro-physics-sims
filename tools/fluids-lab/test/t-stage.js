// Staged controls (?stage=N, docs/STAGED-CONTROLS.md): which controls and which rows each stage shows, All controls and
// back, and that without the option (or at the last stage) the bench is the whole bench.
const L = require('./load.js'), { Bench, Panel, PRESETS, Link, Stage, B64, Renderer, ok, done } = L;
const app = (b) => ({ bench: b, state: {}, big: false, run: (fn) => fn, refresh() {}, setState(s) { Object.assign(this.state, typeof s === 'function' ? s(this.state) : s); }, setCanvas() {}, setGraphCanvas() {} });
const open = (q, n) => { const b = new Bench(); b.view.resize(560, 400); Link.apply(b, Link.read(q)); b.setStage(n); return b; };
const all = (b) => new Panel(app(b)).all(), tex = (b) => all(b).readRows.map((r) => r.tex), names = (l) => l.map((x) => x.label).join('|');
const parts = (b) => [null, ...b.model.parts().map((p) => p.id), 'tank', 'pipe'].filter((x) => x === null || b.find(x));
const controls = (b) => { const out = new Set(), was = b.selId; for (const id of parts(b)) { b.selId = id; const v = all(b);
    if (v.showNav) { for (const x of v.sceneTabs) out.add('scene:' + x.label); out.add('presets'); } if (v.showEnv) { out.add('rho'); for (const x of v.liquidChips) out.add('liquid:' + x.label); for (const x of v.planetChips) out.add('planet:' + x.label); }
    for (const x of v.kindChips) out.add('kind:' + x.label); for (const x of v.addChips) out.add('add:' + x.label); for (const x of v.clockBtns) out.add('clock:' + x.label.slice(-1)); if (v.hasGraphs) for (const x of v.graphTabs) out.add('graph:' + x.label);
    for (const f of v.fields) out.add(id + ':' + f.label); for (const c of v.cardChips) out.add(id + ':' + c.label); v.readRows.forEach((r) => out.add(v.readHead + ':' + r.tex + r.what)); for (const f of v.infoFormulas) out.add('info:' + f.expr); } b.selId = was; return out; };
const FIRST = { tank: 1, float: 2, pipe: 3, leak: 4, roof: 4, gas: 5 }, kind = (p) => p.setup.scene === 'flow' ? p.setup.flow.kind : p.setup.scene;

ok([1, 2, 3, 4, 5].every((n) => Stage.read('?stage=' + n) === n), 'stage=1 to 5 are read');
ok(['', '?stage=', '?stage=0', '?stage=6', '?stage=9', '?stage=x', '?stage=1.5', '?stage=-1'].every((q) => Stage.read(q) === 0), 'no stage, the last stage and nonsense are the whole bench');
ok(Stage.INFO.length === Panel.FORMULAS.length, 'every formula of the Info card has a stage');

for (const p of PRESETS) { const q = '?preset=' + p.key, plain = new Bench(); plain.view.resize(560, 400); Link.apply(plain, Link.read(q)); const z = open(q, 0);
  ok([...controls(plain)].join() === [...controls(z)].join() && plain.graph === z.graph && !all(z).showStageBtn, p.key + ': without a stage nothing changes, and there is no All controls button');
  const S = [1, 2, 3, 4, 5, 0].map((n) => controls(open(q, n)));
  for (let i = 0; i < 5; i++) ok([...S[i]].every((c) => S[i + 1].has(c)), p.key + ': stage ' + (i + 2) + ' keeps all of stage ' + (i + 1) + ' (' + [...S[i]].filter((c) => !S[i + 1].has(c)) + ')');
  ok(S[4].size < S[5].size, p.key + ': the whole bench has more');
  const n = FIRST[kind(p)], b = open(q, n), v = all(b); ok(!v.showNav && v.inTask && !v.hasAdd && !v.hasGraphs && b.graph === 'off' && !v.kindChips.length && !v.planetChips.length, p.key + ': at its stage, no scenes, presets, planets, Add or graphs');
  ok(parts(b).filter((x) => x && x !== 'tank' && x !== 'pipe').some((id) => { b.selId = id; return all(b).readRows.length > 0; }), p.key + ': at its stage, there are numbers to read');
  b.setAll(true); const c = controls(b); ok([...c].join() === [...S[5]].join() && all(b).stagePressed === 'true', p.key + ': All controls is the whole bench, and is lit');
  b.graph = b.graphTabs()[0][0]; b.speed = 0.25; b.setAll(false); ok(b.graph === 'off' && b.speed === 1 && [...controls(b)].join() === [...S[n - 1]].join(), p.key + ': and back: nothing is left on without its button'); }

{ const b = open('?preset=wood', 2); b.setAll(true); b.setScene('gas'); b.setAll(false); ok(b.scene !== 'gas', 'back from All controls: the scene the page opened'); }

// ---- the rows, stage by stage ----
const T = (setup, words) => '?task=1&setup=' + B64.enc(setup) + words;
const DIVER = { scene: 'tank', liquid: 'water', tank: { connected: false, vessels: [{ id: 'v1', shape: 'straight', x: 2, w: 0.6, H: 18, fill: 15 }], probes: [{ id: 'p1', x: 2, y: 14 }] } };
const PIPE = { scene: 'flow', liquid: 'water', flow: { kind: 'pipe', pipe: { Q: 0.014, p1: 180000, L: 0.8, sections: [1, 2, 3, 4].map((i) => ({ id: 's' + i, d: i < 4 ? 0.12 : 0.095, y: 0.4 })), gauges: [] } } };
const GAS = { scene: 'gas', gas: { gas: 'argon', N: 120, T: 300, Lx: 2.4e-8, seed: 5 } };
{ const b = open(T(DIVER, '&allow=&lock=v1,connected,liquid,gravity,scene&hide=pressure,graph'), 1); b.selId = 'p1'; ok(tex(b).join('|') === 'p|p - p_0|h|\\rho g h', 'stage 1: a probe lists the pressure once, the gauge pressure, h and ρgh'); ok(all(b).readRows[0].val === all(open(T(DIVER, '&hide=pressure'), 0)).readRows[0].val, 'and hidden is still hidden');
  b.setAll(true); ok(tex(b).length === 5 && all(b).readRows[0].val === '•••' && !all(b).hasGraphs && !all(b).hasAdd, 'All controls: the pressure in atm too, but a task’s hidden numbers, graphs and Add stay away'); }
{ const q = T(PIPE, '&allow=&lock=s1,s2,s3,s4.y,flow,pressure&hide=speed,pressure,graph'), b = open(q, 3); ok(b.selId === 's4', 'the nozzle is selected'); ok(tex(b).join('|') === 'Q|A|v = Q/A', 'stage 3: a pipe lists only Q, A and v = Q/A'); ok(!/Bernoulli|pressure/i.test(JSON.stringify([all(b).sceneNote, all(b).readNote, all(b).readNoteFull, all(b).hint, all(b).infoFormulas.slice(4)])), 'stage 3: Bernoulli is not named anywhere on the panel');
  ok(tex(open(q, 4)).join('|') === 'Q|A|v = Q/A|p|\\tfrac12\\rho v^2|\\rho g y|p + \\tfrac12\\rho v^2 + \\rho g y', 'stage 4: and then p, ½ρv², ρgy and their sum');
  const free = open('?setup=' + B64.enc(PIPE), 3); ok(!all(free).fields.some((f) => /p_1/.test(f.tex)) && all(open('?setup=' + B64.enc(PIPE), 4)).fields.some((f) => /p_1/.test(f.tex)), 'the inlet pressure is a setting from stage 4'); }
{ const b = open(T({ scene: 'float', liquid: 'oil', float: { W: 0.8, H: 0.5, D: 0.2, fill: 0.3, blocks: [] } }, '&allow=block&lock=size,hang,fill,liquid,gravity,scene&hide=fraction,volume,level,pressure,graph'), 2), v = all(b); ok(!v.showReadouts && names(v.addChips) === '+ Block', 'stage 2: an empty tank lists no numbers, and a task that allows a block still has + Block');
  b.add('block'); ok(tex(b).includes('F_B') && !tex(b).some((t) => /p_/.test(t)), 'stage 2: a block lists its forces and no pressure'); }
{ const b = open(T(GAS, '&allow=&lock=size,volume,gas,liquid,gravity,scene&hide=speed,values,theory,graph'), 5); ok(tex(b).join() === 'v_{\\text{rms}}' && all(b).fields.length === 1, 'stage 5: the gas lists v_rms, and the temperature is the one setting');
  const said = (n) => { const c = open('?setup=' + B64.enc(GAS), n), g = L.fakeCanvas(), R = new Renderer(); R.draw(g, c); return g.__texts.join(' '); }; ok(!/walls/.test(said(5)) && /walls/.test(said(0)), 'stage 5: the picture does not speak of the pressure on the walls'); }
{ const b = open(T(DIVER, '&show=graph'), 1); ok(all(b).hasGraphs, 'show=graph: a task that asks for its graph has it at any stage'); }
done('stage');
