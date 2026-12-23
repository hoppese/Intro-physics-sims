// Staged controls (65-stage.js, docs/STAGED-CONTROLS.md): what is there at each stage, that nothing is left on without its
// button, that Reset brings the page's circuit back, and that a bench opened without stage= is unchanged.
const L = require('./load.js');
const { Stage, Workbench, Panel, Circuit, WorkedExample, TaskParams, TaskSetup, Meter, Resistor, Battery, Capacitor, ELEMENTS } = L;
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const mkApp = (b, st) => { const app = { bench: b, state: { hide: false, peek: {}, ...(st || {}) }, big: false, stacked: false, example: new WorkedExample('series'), graphs: { span: 8, shorter() {} },
  get dock() { return { on: b.sim.graphing, big: false, h: b.sim.graphing ? 150 : 0, full: 400 }; }, run: (f) => () => f(), refresh() {}, setCanvas() {}, setGraphCanvas() {}, copyShare() {}, submitBug() {},
  setState(q) { Object.assign(app.state, typeof q === 'function' ? q(app.state) : q); }, typeField(f, t) { b.type(f, parseFloat(t)); }, endField(c) { b.endTyping(!!c); } }; return app; };
const LOOP = 'b10.11-10.15@6 g10.16-10.18 r14.10-18.10@1800 w10.10-10.11 w10.10-14.10 w18.10-22.10 w22.10-22.16 w10.15-10.16 w10.16-22.16';
const RC = 'b10.11-10.15@9 g10.16-10.18 s10.10-14.10@0 r15.10-19.10@4700 c22.11-22.15@0.47 v26.11-26.15 w10.10-10.11 w14.10-15.10 w19.10-26.10 w22.10-22.11 w26.10-26.11 w22.15-22.16 w26.15-26.16 w10.15-10.16 w10.16-26.16';
const u = (s) => s.replace(/ /g, '_');
const open = (net, stage) => { const b = new Workbench(); b.view.resize(560, 400); b.replace(Circuit.decode(u(net), Workbench.NC, Workbench.NR)); b.setStage(stage); return b; };
const task = (net, extra, stage) => { const b = new Workbench(); b.view.resize(560, 400); b.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode({ net: u(net) }) + extra)); b.setStage(stage); return b; };
const all = (b, st) => new Panel(mkApp(b, st)).all();
const adds = (b) => Object.keys(ELEMENTS).filter((t) => ELEMENTS[t].info.menu && b.offers(t)).sort().join();
const menu = (b) => all(b).menuItems.map((m) => m.label).join('|');
const WHOLE = adds(open(LOOP, 0));

// ---- the address ----
ok([['?stage=1', 1], ['?stage=2', 2], ['?stage=3', 3], ['?stage=4', 0], ['?stage=9', 0], ['', 0], ['?stage=x', 0], ['?stage=0', 0], ['?stage=2.5', 0]].every(([s, k]) => Stage.read(s) === k), 'stage= is 1 to 3, anything else the whole bench');
ok(Stage.INFO.length === 9 && Stage.NOTE.length === Stage.LAST, 'a stage for each formula and a line for each stage');

// ---- what each stage has ----
{ const b = open(LOOP, 1), v = all(b); ok(adds(b) === '' && /display:none/.test(v.addBtnStyle) && /display:none/.test(v.presetBtnStyle) && v.newLabel === 'Reset' && v.showKeyBtn, 'stage 1: nothing to add, no presets, Reset and the key');
  b.select(b.circuit.ofType(Resistor)[0]); const r = all(b); ok(r.selValEdit && r.selHasPower && !r.selCanDelete && !r.selCanRotate, 'stage 1: a resistor has its value and readings, no Delete, no Rotate');
  b.select(b.circuit.ofType(Battery)[0]); ok(!all(b).selHasRi, 'stage 1: an ideal battery has no internal resistance'); ok(menu(b) === 'All sims|Info|What the symbols mean|Reset the bench|Submit bug', 'stage 1 menu: ' + menu(b)); }
{ const b = open(LOOP, 2); ok(adds(b) === 'amm,battery,resistor,switch,volt', 'stage 2 adds: ' + adds(b)); b.select(b.circuit.ofType(Resistor)[0]); ok(all(b).selCanDelete && all(b).selCanRotate, 'stage 2: Delete and Rotate'); }
{ const b = open(RC, 3); ok(adds(b) === 'amm,battery,cap,resistor,swdt,switch,volt', 'stage 3 adds: ' + adds(b)); const m = b.circuit.ofType(Meter)[0]; ok(b.graphs(m) && !m.graph && !/display:none/.test(all(b).meterList[0].graphBtnStyle), 'stage 3: a meter has its graph button, and is off'); }
{ const b = open(RC, 2); ok(/display:none/.test(all(b).meterList[0].graphBtnStyle), 'stage 2: no graph button'); }
{ const c = [1, 2, 3, 0].map((k) => all(open(LOOP, k), { showInfo: true }).infoFormulas); ok(c.map((f) => f.length).join() === '2,4,5,9', 'formulas of the Info card grow: ' + c.map((f) => f.length)); }

// ---- no stage= ----
{ const b = open(LOOP, 0), v = all(b); ok(!v.showStageBtn && v.newLabel === 'New' && !/display:none/.test(v.presetBtnStyle) && !v.showKeyBtn && v.selHasRi !== true, 'the whole bench has no stage button');
  b.select(b.circuit.ofType(Battery)[0]); ok(all(b).selHasRi, 'and internal resistance is there'); b.setAll(true); ok(!b.allControls, 'All controls means nothing without a stage'); }

// ---- All controls, and back ----
for (const k of [1, 2, 3]) { const b = open(RC, k), was = adds(b) + menu(b); b.setAll(true); ok(adds(b) === WHOLE && menu(b) === menu(open(RC, 0)) && all(b).stagePressed === 'true', k + ': All controls is the whole bench');
  b.circuit.ofType(Meter)[0].graph = true; b.circuit.ofType(Resistor)[0].value = 3300; b.setAll(false); ok(b.circuit.ofType(Meter)[0].graph === (k === 3), k + ': no graph is left on without its button'); ok(b.circuit.ofType(Resistor)[0].value === 3300 && adds(b) + menu(b) === was, k + ': the circuit is as the student left it'); }

// ---- Reset ----
{ const b = open(RC, 3), code = b.circuit.encode(); b.circuit.ofType(Resistor)[0].value = 9100; b.select(b.circuit.ofType(Capacitor)[0]); b.remove(); b.startOver(); ok(b.circuit.encode() === code, 'Reset brings the page’s circuit back'); b.undo(); ok(b.circuit.ofType(Resistor)[0].value === 9100, 'and can be undone'); b.startOver(); b.startOver(); ok(b.circuit.encode() === code, 'twice is the same');
  const w = open(RC, 0), e = open(RC, 0); w.startOver(); e.loadPreset("blank"); ok(w.circuit.encode() === e.circuit.encode() && !w.circuit.ofType(Resistor).length, 'the whole bench: New is still an empty canvas'); }
{ const app = mkApp(open(RC, 3), { cover: true, hide: false }), p = new Panel(app); p.all().onNewCircuit(); ok(app.state.hide === true, 'Reset covers the readings again when the page covered them'); }

// ---- in a task ----
{ const b = task(LOOP, '&allow=&hide=values,graphs', 1), v = all(b, { hide: true }); ok(!v.showStageBtn && !v.showHideBtn && !v.showMeterBlock && adds(b) === '', 'a task that adds nothing has no All controls, and no list of ?');
  const c = task(LOOP, '&allow=capacitor,voltmeter', 1); ok(adds(c) === 'cap,volt' && all(c).showStageBtn, 'what a task allows by name is there at stage 1'); c.setAll(true); ok(adds(c) === 'cap,volt', 'and All controls adds nothing to it');
  const g = task(RC, '&allow=&show=graphs', 1), m = g.circuit.ofType(Meter)[0]; m.graph = true; g.toStage(); ok(m.graph, 'show=graphs: a graph stays on at stage 1'); }

console.log(bad ? bad + ' of ' + n + ' FAILED' : 'stage: all ' + n + ' checks passed'); process.exit(bad ? 1 : 0);
