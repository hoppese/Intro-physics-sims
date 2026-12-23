// Task mode (docs/BENCH-TASKS.md, protocol version 1): reading the address, the setup code, what a task lets the
// student change (on every path: typing, keys, drags, the panel, undo, the catch-all), the state summary the page's
// goal tests read, and that without task=1 nothing changes.
const L = require('./load.js');
const { P, View, Workbench, PointerTool, Panel, Renderer, PAINTERS, PRESETS, Circuit, Resistor, Capacitor, Battery, Switch, ThrowSwitch, Ammeter, Voltmeter, Meter, Wire, WorkedExample,
  TaskParams, TaskSetup, TaskRules, TaskPhysics, BenchSummary } = L;
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const near = (x, y, tol, m) => ok(Math.abs(x - y) <= tol + 2e-6 * Math.abs(y), m + ': ' + x + ' vs ' + y);   // (the summary keeps six figures)
const at = (b, p, dx, dy) => { const w = View.xy(p), x = w.x + (dx || 0), y = w.y + (dy || 0), s = b.view.toCanvas(x, y); return { x, y, sx: s.x, sy: s.y }; };
const drag = (b, tool, from, to) => { tool.down(at(b, from)); for (let i = 1; i <= 6; i++) tool.move(at(b, { c: from.c + (to.c - from.c) * i / 6, r: from.r + (to.r - from.r) * i / 6 })); tool.up(at(b, to)); };
const click = (b, tool, p, dx, dy) => { tool.down(at(b, p, dx, dy)); tool.up(at(b, p, dx, dy)); };
const run = (b, sec) => { for (let i = 0; i < Math.round(sec / 0.05); i++) b.sim.advance(0.05); };
const mkApp = (b, st) => { const app = { bench: b, state: { hide: false, peek: {}, ...(st || {}) }, big: false, example: new WorkedExample('series'), graphs: { span: 8, shorter() {} },
  get dock() { return { on: b.sim.graphing, big: false, h: b.sim.graphing ? 150 : 0, full: 400 }; }, run: (f) => () => f(), refresh() {}, setCanvas() {}, setGraphCanvas() {}, copyShare() {}, submitBug() {},
  setState(q) { Object.assign(app.state, typeof q === 'function' ? q(app.state) : q); }, typeField(f, t) { b.type(f, parseFloat(t)); }, endField(c) { b.endTyping(!!c); } }; return app; };
const hadLoc = 'location' in globalThis; if (!hadLoc) globalThis.location = { href: 'http://localhost/circuit-lab/', origin: 'http://localhost', pathname: '/circuit-lab/', search: '', hash: '' };

// ---- the three set-ups the after-class tasks use (afterclass/tasks/circuits.js in intro-physics-i) ----
// (a) build an RC circuit: battery 1, switch 2, ground 3, two wires running off to the right for the student to finish
const RC = 'b10.11-10.15@6 s10.10-14.10@0 g10.16-10.18 w10.10-10.11 w14.10-24.10 w10.15-10.16 w10.16-24.16';
// (b) fix a current: 9 V battery 1, ground 2, R1 3 (1 kΩ) in series with R2 4 (2 kΩ, ammeter 6 in its branch) || R3 5 (3 kΩ)
const FIX = 'b12.8-12.12@9 g12.16-12.18 r14.4-18.4@1000 r22.10-22.14@2000 r28.10-28.14@3000 a22.5-22.9 w12.4-12.8 w12.12-12.16 w12.4-14.4 w18.4-28.4 w22.4-22.5 w22.9-22.10 w22.14-22.16 w28.4-28.10 w28.14-28.16 w12.16-28.16';
// (c) predict: battery 1 (6 V), ground 2, switch 3 (open), R1 4 (2.2 kΩ), R2 5 (3.3 kΩ), voltmeter 6 across R2
const DIV = 'b10.11-10.15@6 g10.16-10.18 s10.10-14.10@0 r15.10-19.10@2200 r24.11-24.15@3300 v27.11-27.15 w10.10-10.11 w14.10-15.10 w19.10-27.10 w24.10-24.11 w24.15-24.16 w27.10-27.11 w27.15-27.16 w10.15-10.16 w10.16-27.16';
const net = (s) => s.replace(/ /g, '_');
const LOCK = { RC: 'values,layout,remove', FIX: 'layout,wiring,remove,switches,1,2,4,5,6', DIV: 'layout,wiring,remove,1.ri,2,4,5,6' };
const open = (setup, extra) => { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('bridge'); b.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode({ net: net(setup) }) + (extra || ''))); return b; };
const sum = (b) => JSON.parse(JSON.stringify(BenchSummary.of(b)));
const dp = (s, id) => s.derived.parts.find((x) => x.id === id), part = (s, id) => s.parts.find((x) => x.id === id);

// ---- reading the address ----
{ const p = TaskParams.read('?task=1&setup=abc&allow=Resistor,capacitor&lock=values,3,4.value&show=graphs&hide=values,undo,nonsense');
  ok(p.on && p.setup === 'abc', 'task=1 and setup= are read'); ok(p.allow.join() === 'resistor,capacitor', 'allow= is a list, lower case');
  ok(p.lock.join() === 'values,3,4.value' && p.show.join() === 'graphs' && p.hide.join() === 'values,undo,nonsense', 'lock, show, hide lists');
  ok(!TaskParams.read('?net=x').on && TaskParams.read('?net=x').allow === null, 'no task= is no task, and no allow= allows everything');
  ok(TaskParams.read('?task=1&allow=').allow.length === 0 && TaskParams.read('?task=0').on === false && TaskParams.read('?task=yes').on, 'allow= empty is a list of nothing; task=0 is off');
  const r = new TaskRules(TaskParams.read('?task=1&allow=resistor,capacitor,inductor,voltmeter,ammeter,switch2,ac,bogus&hide=values,bogus&show=values,graphs'), null);
  ok(['resistor', 'cap', 'ind', 'volt', 'amm', 'swdt', 'ac'].every((k) => r.canAdd(k)) && !r.canAdd('battery') && !r.canAdd('switch') && !r.canAdd('ground'), 'allow= takes the names a teacher would use; unknown words are ignored');
  ok(r.hides('values') && !r.shows('values') && r.shows('graphs') && !r.hides('bogus'), 'hide wins over show; unknown looks ignored');
  ok(new TaskRules(TaskParams.read('?task=1&allow=none'), null).allow.size === 0 && new TaskRules(TaskParams.read('?task=1'), null).allow === null, 'allow=none: nothing may be added; absent: anything'); }

// ---- the setup code: a share-link string, base64url JSON, plain JSON; ids; nonsense is null ----
{ const a = TaskSetup.read(net(FIX)), b = TaskSetup.read(TaskSetup.encode({ net: net(FIX) })), c = TaskSetup.read(JSON.stringify({ net: FIX }));
  ok(a && b && c && [a, b, c].every((s) => s.circuit.parts.length === 6 && s.circuit.encode() === a.circuit.encode()), 'the three forms give the same circuit');
  ok(a.circuit.parts.map((p) => p.id).join() === '1,2,3,4,5,6' && a.circuit.byId(3) instanceof Resistor && a.circuit.byId(3).value === 1000 && a.circuit.byId(6) instanceof Ammeter, 'parts are numbered in the order the code lists them');
  ok(a.circuit.wires.every((w) => w.id > 6) && a.circuit.nextId > Math.max(...a.circuit.elements.map((e) => e.id)), 'wires take ids after the parts');
  const ids = TaskSetup.read(TaskSetup.encode({ net: FIX, ids: [11, 12, 13, 14, 15, 16], hide: true }));
  ok(ids && ids.circuit.byId(13) instanceof Resistor && ids.circuit.byId(16) instanceof Ammeter && ids.hide === true, 'ids= gives the parts their ids; hide= is read');
  const overlap = 'r10.10-14.10@100_r12.10-16.10@200_r20.10-24.10@300';
  ok([null, '', 'nonsense!!', 'x'.repeat(50000), TaskSetup.encode([1, 2]), TaskSetup.encode({ net: 5 }), TaskSetup.encode({ net: 'q1.2-3.4' }), overlap, TaskSetup.encode({ net: FIX, ids: [1, 1, 2, 3, 4, 5] }), TaskSetup.encode({ net: FIX, ids: [1, 2] }), '{"net":'].every((x) => TaskSetup.read(x) === null),
    'nonsense, a part on top of another (every id after it would be wrong) and bad ids give null, never an error');
  ok(TaskSetup.read(TaskSetup.encode({ net: '' })).circuit.isEmpty, 'an empty set-up is allowed (a task that starts from nothing)');
  const round = TaskSetup.read(TaskSetup.code(ids.circuit)); ok(round && round.circuit.encode() === ids.circuit.encode() && round.circuit.parts.map((p) => p.id).join() === '11,12,13,14,15,16', 'code() keeps the ids');
  ok(/^[\w-]+$/.test(TaskSetup.encode({ net: FIX, note: 'café ✓' })) && TaskSetup.dec(TaskSetup.enc('café ✓ Ω')) === 'café ✓ Ω', 'url-safe, and unicode survives'); }

// ---- without task=1 the bench is the open bench it always was ----
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('rc'); ok(b.task === null, 'no task');
  const R = b.circuit.ofType(Resistor)[0], sw = b.circuit.ofType(ThrowSwitch)[0];
  ok(b.can(R, 'value') && b.canMove(R) && b.canRemove(R) && b.canAdd('battery') && b.canSwitch(sw) && b.canWire() && b.lawful(), 'no task: everything may change');
  const panel = new Panel(mkApp(b)), all = panel.all();
  ok(!/display:none/.test(all.presetBtnStyle) && !/display:none/.test(all.addBtnStyle) && all.presetItems.length === PRESETS.list.length && all.newLabel === 'New' && all.showHideBtn && all.hideLabel === 'Hide solution', 'no task: presets, add, New, Hide solution as always');
  ok(all.menuItems.map((m) => m.label).join('|') === 'All sims|Info|What the symbols mean|Worked example|Clear circuit|Clean up wires|Clean up circuit|Share link|Submit bug', 'and the menu is the same: ' + all.menuItems.map((m) => m.label).join('|'));
  ok(all.addItems.filter((x) => x.isBtn).length === 10 && all.zoomBtns.length === 3 && !/display:none/.test(all.undoStyle) && all.variantNote === '', 'every part in the Add menu, zoom buttons, undo');
  b.select(R); const ins = panel.inspector(); ok(ins.selValEdit && !ins.selValFixed && ins.selCanDelete && ins.selCanRotate && ins.selRiEdit && ins.selFreqEdit, 'every setting is a box, Delete and Rotate are there');
  ok(b.loadPreset('series') === true && b.circuit.ofType(Resistor).length === 2, 'presets load'); const ex = new WorkedExample('rc'); ok(ex.build(b) !== false && b.circuit.ofType(Capacitor).length === 1, 'a worked example builds');
  b.loadPreset('rl'); const s = b.circuit.ofType(Switch)[0]; b.toggle(s); ok(s.closed, 'switches switch'); b.select(b.circuit.ofType(Resistor)[0]); b.type('value', 33); b.endTyping(); ok(b.circuit.ofType(Resistor)[0].value === 33, 'values type');
  ok(JSON.stringify(BenchSummary.of(b)).length < 50000 && BenchSummary.of(b).changed.count === 0, 'a summary can be made without a task (nothing counts as changed)'); }

// ---- task (b): fix the current. Only R1's value may change ----
{ const b = open(FIX, '&allow=&lock=' + LOCK.FIX), c = b.circuit, R1 = () => c.byId(3), tool = new PointerTool(b);
  ok(b.task && c.parts.length === 6 && R1().value === 1000 && !b.history.canUndo, 'the task opens on its own set-up, not the bench as it was, with nothing to undo');
  let s = sum(b); near(dp(s, 4).I, 9 / 2200 * 0.6, 1e-9, 'R2 carries 0.6 of 9 V / 2.2 kΩ'); near(dp(s, 6).reading, dp(s, 4).i, 1e-9, 'the ammeter reads it');
  ok(s.changed.count === 0 && s.lab === 'circuit-lab' && s.v === 1, 'nothing changed yet');
  // locks: values (typing), layout (keys, turn, flip, drag), remove, wiring (drawing, dragging a wire), add, switches
  b.select(c.byId(4)); ok(b.type('value', 500) === false && c.byId(4).value === 2000 && b.notice && /fixed/.test(b.notice.text), 'typing R2 is refused, with a note'); b.endTyping();
  b.select(c.byId(1)); ok(b.type('value', 12) === false && b.type('ri', 3) === false && c.byId(1).value === 9 && c.byId(1).ri === 0, 'the battery: EMF and internal resistance fixed');
  b.select(R1()); const g0 = R1().encodeGeom(); b.nudge(0, -1); b.rotate(1); b.flip(); ok(R1().encodeGeom() === g0, 'arrow keys, turns and flips leave R1 where it is');
  drag(b, tool, R1().center(), P.add(R1().center(), 0, 3)); ok(R1().encodeGeom() === g0 && b.selId === 3, 'a drag on R1 selects it and does not move it');
  b.select(R1()); b.remove(); ok(c.byId(3), 'R1 cannot be deleted'); const w = c.wires[0]; b.select(w); b.remove(); ok(c.wires.length === b.task.base.wires.length, 'nor can a wire');
  const nw = c.wires.length, sig = c.encode(); drag(b, tool, { c: 4, r: 20 }, { c: 8, r: 20 }); ok(c.wires.length === nw && c.encode() === sig, 'no wire can be drawn');
  ok(b.drawWire([{ c: 4, r: 20 }, { c: 8, r: 20 }]).ok === false && c.encode() === sig, '(not even by code)');
  ok(b.add('resistor') === null && c.parts.length === 6, 'Add does nothing (allow= empty)');
  // the catch-all: whatever path a change takes, a fixed setting comes back
  const r = b.edit((cc) => { cc.byId(4).value = 4700; return { ok: true }; }); ok(r.ok === false && r.locked && c.byId(4).value === 2000, 'any edit to a fixed setting is taken back');
  // the panel: no presets, no Add, Reset instead of New, fixed settings are plain values
  const panel = new Panel(mkApp(b)); let all = panel.all();
  ok(/display:none/.test(all.presetBtnStyle) && all.presetItems.length === 0 && /display:none/.test(all.addBtnStyle) && all.addItems.length === 0 && all.newLabel === 'Reset', 'task: no presets, no Add, Reset not New');
  ok(all.menuItems.map((m) => m.label).join('|') === 'Info|What the symbols mean|Reset the task|Submit bug|Open the full bench (ungraded)' && all.variantNote, 'the menu keeps the student in the task: ' + all.menuItems.map((m) => m.label).join('|'));
  b.select(c.byId(4)); all = panel.all(); ok(all.selValFixed && !all.selValEdit && !all.selCanDelete && !all.selCanRotate && !all.selFlipInRow, 'R2: value fixed, no Delete, Rotate or Flip');
  b.select(R1()); all = panel.all(); ok(all.selValEdit && !all.selValFixed && !all.selCanDelete, 'R1: its value is a box');
  b.select(c.byId(1)); all = panel.all(); ok(all.selValFixed && all.selRiFixed && !all.selFlipInRow, 'the battery: EMF and internal R fixed, no flip');
  // the student's change, the summary, Reset, undo, a saved set-up
  b.select(R1()); b.type('value', 2400); b.endTyping(); s = sum(b);
  near(dp(s, 4).I, 0.0015, 1e-12, 'R1 = 2.4 kΩ: 1.50 mA through R2'); near(dp(s, 5).I, 0.001, 1e-12, 'and 1.00 mA through R3'); near(dp(s, 3).V, 6, 1e-9, '6 V across R1 (2.5 mA × 2.4 kΩ)');
  near(s.derived.Req, 3600, 1e-6, 'the battery sees 2.4 kΩ + 1.2 kΩ'); near(dp(s, 1).Rload, 3600, 1e-6, '(its Rload)'); near(dp(s, 1).I, 0.0025, 1e-12, 'the battery supplies 2.5 mA');
  ok(s.changed.count === 1 && s.changed.keys.join() === '3.value', 'changed: R1’s value and nothing else');
  ok(part(s, 3).value === 2400 && part(s, 3).kind === 'resistor' && part(s, 3).label === 'R₁' && part(s, 6).kind === 'ammeter', 'parts carry kind, label and SI value');
  // topology: R2 and R3 each join the top rail (after R1) to the bottom rail; the ammeter is a piece of wire in R2's branch
  const nd = (id) => part(s, id).nodes; ok(nd(4).join() === nd(5).join() && nd(3)[1] === nd(4)[0] && nd(1)[1] === nd(4)[1] && nd(6)[0] === nd(6)[1], 'nodes: R2 ∥ R3, in series with R1; the ammeter is not a node of its own');
  const top = s.derived.nodes.find((x) => x.id === nd(4)[0]); ok(top.parts.slice().sort().join() === '3,4,5', 'the node after R1 joins R1, R2 and R3 (the ammeter carries no node of its own)');
  ok(s.derived.nodes.find((x) => x.id === nd(1)[1]).ground && s.derived.nodes.find((x) => x.id === nd(1)[0]).V === 9, 'ground and potentials');
  b.resetTask(); ok(R1().value === 1000 && sum(b).changed.count === 0, 'Reset goes back to the task’s set-up'); b.undo(); ok(R1().value === 2400, 'and Reset can be undone');
  const code = TaskSetup.code(c); b.resetTask(); ok(b.loadTask(code) && R1().value === 2400 && sum(b).changed.keys.join() === '3.value', 'a saved set-up comes back, and still counts as changed');
  const cheat = TaskSetup.read(code).circuit; cheat.byId(4).value = 900; ok(b.loadTask(TaskSetup.code(cheat)) === false && c.byId(4).value === 2000, 'a saved set-up the locks would not allow is refused');
  ok(b.loadTask('nonsense') === false && R1().value === 2400, 'a nonsense one is ignored'); ok(b.loadPreset('rc') === false && c.byId(3), 'presets cannot be loaded in a task'); }

// ---- task (c): predict. Only the EMF and the switch may change; the readings are hidden ----
{ const b = open(DIV, '&allow=&lock=' + LOCK.DIV + '&hide=values,graphs'), c = b.circuit, sw = c.byId(3), tool = new PointerTool(b);
  let s = sum(b); ok(!part(s, 3).closed && dp(s, 5).V === 0 && dp(s, 6).reading === 0, 'switch open: nothing across R2');
  ok(!c.ofType(Meter).some((m) => m.graph), 'hide=graphs: no meter is graphing');
  // the readings are hidden on the canvas, the card, the meter list, and there is nothing to peek with
  const app = mkApp(b, { hide: true }), panel = new Panel(app); let all = panel.all();
  { const o = open(DIV, '&allow=&lock=' + LOCK.DIV), t = new Panel(mkApp(o)).all(), h = new Panel(mkApp(o, { hide: true })).all(); ok(t.showHideBtn && t.hideLabel === 'Hide values' && h.hideLabel === 'Show values', 'a task that shows its readings: the button says Hide values / Show values, never "solution"'); }
  ok(!all.showHideBtn && all.meterList.every((m) => m.reading === '?' && !m.hidden && m.shown && /display:none/.test(m.graphBtnStyle)), 'hide=values: meters read ?, no Show-solution button, no check, no graph');
  all.meterList[0].onPeek({ stopPropagation() {} }); ok(Object.keys(app.state.peek).length === 0, 'peeking does nothing'); all.onToggleHide(); ok(app.state.hide === true, 'and the hide switch cannot be turned off');
  b.select(c.byId(5)); all = panel.all(); ok(all.selVdrop === '?' && all.selCurrent === '?', 'R2’s card hides its ΔV and I');
  b.select(c.byId(1)); all = panel.all(); ok(all.selValEdit && all.selRiFixed, 'the EMF is a box; its internal resistance is fixed');
  b.type('value', 12.5); b.endTyping(); click(b, tool, P.add(sw.a, 2, 0), 0, -4); click(b, tool, P.add(sw.a, 2, 0), 0, -4);
  if (!sw.closed) b.toggle(sw); ok(sw.closed, 'the switch closes');
  s = sum(b); near(dp(s, 5).V, 12.5 * 0.6, 1e-9, '7.5 V across R2 (3.3 / 5.5 of 12.5 V)'); near(dp(s, 6).reading, 7.5, 1e-9, 'the voltmeter (in the summary) reads it');
  ok(s.changed.keys.slice().sort().join() === '1.value,3.switch', 'changed: the EMF and the switch: ' + s.changed.keys.join());
  ok(s.run.events.some((e) => e.name === 'switch-closed' && e.id === 3), 'the switch closing is an event');
  // R1 and the meter are fixed; the switch is free (`all`-style locks leave switches free unless they are named)
  b.select(c.byId(4)); ok(b.type('value', 100) === false, 'R1 fixed'); b.select(c.byId(6)); b.remove(); ok(c.byId(6), 'the voltmeter stays');
  b.toggle(sw); ok(!sw.closed && sum(b).run.events.some((e) => e.name === 'switch-opened'), 'and opens again'); }

// ---- task (a): build an RC circuit with a given time constant ----
{ const b = open(RC, '&allow=resistor,capacitor&lock=' + LOCK.RC), c = b.circuit, tool = new PointerTool(b);
  let s = sum(b); ok(s.parts.length === 3 && s.derived.parts.every((x) => x.tau === undefined), 'the set-up: battery, switch, ground; no capacitor yet');
  const panel = new Panel(mkApp(b)); let all = panel.all(); ok(all.addItems.filter((x) => x.isBtn).map((x) => x.label).join() === 'Resistor,Capacitor' && !/display:none/.test(all.addBtnStyle), 'the Add menu offers just a resistor and a capacitor');
  ok(b.add('battery') === null && b.add('ind') === null, 'other parts cannot be added');
  ok(b.can(c.byId(2), 'value') === false && b.canMove(c.byId(1)) === false && b.canSwitch(c.byId(2)), 'the set-up is fixed in place, its switch free');
  // the student lays it out: R spliced into the top wire, a wire down the right side, C spliced into that
  const R = b.add('resistor'); ok(R && R.id > 3, 'a resistor is added, with an id of its own: ' + (R && R.id));
  let r = b.edit((cc) => cc.reshape(cc.byId(R.id), { a: { c: 17, r: 10 }, b: { c: 21, r: 10 } })); ok(r.ok, 'R goes into the top wire: ' + r.why);
  r = b.drawWire([{ c: 24, r: 10 }, { c: 24, r: 16 }]); ok(r.ok, 'a wire down the right: ' + r.why);
  const C = b.add('cap'); r = b.edit((cc) => cc.reshape(cc.byId(C.id), { a: { c: 24, r: 11 }, b: { c: 24, r: 15 } })); ok(r.ok, 'C goes into it: ' + r.why);
  b.select(R); b.type('value', 2200); b.endTyping(); b.select(C); b.type('value', 1.5); b.endTyping();
  s = sum(b); let cap = dp(s, C.id); ok(cap.tau === null && cap.R === null && !cap.Vfinal, 'switch open: no time constant, nothing to charge to: ' + JSON.stringify(cap));
  b.toggle(c.byId(2)); s = sum(b); cap = dp(s, C.id);
  near(cap.tau, 3.3, 1e-9, 'switch closed: τ = 2.2 kΩ × 1.5 mF'); near(cap.R, 2200, 1e-6, 'the resistance the capacitor sees'); near(cap.Vfinal, 6, 1e-9, 'it will charge to the battery’s 6 V'); ok(cap.Q === 0 && cap.U === 0, 'and is empty now');
  ok(part(s, C.id).kind === 'capacitor' && part(s, C.id).value === 0.0015, 'its capacitance in farads');
  const nC = part(s, C.id).nodes, nR = part(s, R.id).nodes; ok(nC.includes(nR[0]) || nC.includes(nR[1]), 'R and C share a node');
  const mid = s.derived.nodes.find((x) => nR.includes(x.id) && nC.includes(x.id)); ok(mid && mid.parts.slice().sort((x, y) => x - y).join() === [R.id, C.id].sort((x, y) => x - y).join(), 'and nothing else meets there: in series');
  ok(s.changed.keys.includes(R.id + '.added') && s.changed.keys.includes(C.id + '.added') && s.changed.keys.includes('2.switch') && s.changed.keys.includes('wiring'), 'changed: the added parts, the switch, the wiring');
  run(b, 3.3); s = sum(b); cap = dp(s, C.id); near(cap.dV, 6 * (1 - Math.exp(-1)), 0.02, 'after one τ the capacitor is at 63 % of 6 V'); near(cap.Q, 0.0015 * cap.dV, 1e-9, 'Q = C ΔV'); ok(s.run.running && s.run.t > 3, 'the run is in the summary');
  // a second resistor in parallel with the first halves the resistance the capacitor sees
  const R2 = b.add('resistor'); ok(R2, 'another resistor'); ok(b.drawWire([{ c: 17, r: 10 }, { c: 17, r: 6 }]).ok && b.drawWire([{ c: 17, r: 6 }, { c: 21, r: 6 }]).ok && b.drawWire([{ c: 21, r: 6 }, { c: 21, r: 10 }]).ok, 'a bypass over R');
  s = sum(b); ok(dp(s, C.id).tau === null && dp(s, C.id).R === 0, 'tau is null when the capacitor sees no resistance');
  // turning the battery round counts as layout (fixed); a drag of a free part onto the fixed battery is refused
  b.select(c.byId(1)); b.flip(); ok(c.byId(1).encodeGeom() === b.task.base.byId(1).encodeGeom(), 'the battery cannot be flipped'); }

// ---- the wiring lock: a free part dropped into a fixed wire is taken back ----
{ const b = open(FIX, '&allow=resistor&lock=layout,wiring'), c = b.circuit, tool = new PointerTool(b), R = b.add('resistor'), was = c.encode();
  drag(b, tool, R.center(), { c: 25, r: 4 }); ok(c.encode() === was, 'a resistor dragged into the fixed wiring (between R1 and R3) goes back: ' + c.encode());
  ok(b.notice && /fixed/.test(b.notice.text), 'with a note');
  // (a wire that leads nowhere may take it: the set-up's parts are wired as before)
  const b2 = open(RC, '&allow=resistor&lock=layout,wiring'), R2 = b2.add('resistor'); drag(b2, new PointerTool(b2), R2.center(), { c: 19, r: 10 }); ok(b2.circuit.byId(R2.id).a.r === 10, 'into a loose wire is fine'); }

// ---- show / hide, undo and the view ----
{ const b = open(FIX, '&lock=view&hide=undo,clock,current,tidy'), panel = new Panel(mkApp(b)), all = panel.all(), v0 = { ox: b.view.ox, oy: b.view.oy, s: b.view.scale };
  ok(/display:none/.test(all.undoStyle) && /display:none/.test(all.redoStyle) && all.zoomBtns.length === 0 && /display:none/.test(all.zoomBoxStyle), 'hide=undo, lock=view: no undo, no zoom');
  ok(!all.menuItems.some((m) => /Clean up/.test(m.label)), 'hide=tidy: no clean-up');
  b.select(b.circuit.byId(3)); b.type('value', 2000); b.endTyping(); b.undo(); ok(b.circuit.byId(3).value === 2000, 'undo does nothing');
  Object.assign(v0, { ox: b.view.ox, oy: b.view.oy }); const tool = new PointerTool(b); drag(b, tool, { c: 40.5, r: 25.5 }, { c: 30.5, r: 20.5 }); ok(tool.gesture === null && b.view.ox === v0.ox && b.view.oy === v0.oy, 'the view cannot be panned');
  b.loadPreset('rc'); const b2 = open(DIV, '&show=graphs'); ok(b2.circuit.ofType(Meter).every((m) => m.graph) && b2.sim.graphing, 'show=graphs: every meter graphing');
  const b3 = open(RC.replace('s10.10-14.10@0', 'x15.10-12.9-12.11@0').replace('w10.10-10.11 w14.10-24.10', 'w10.9-10.11 w10.9-12.9 w15.10-24.10'), '&lock=2.switch'); ok(b3.circuit.byId(2) instanceof ThrowSwitch, '(a 2-position switch)');
  b3.toggle(b3.circuit.byId(2)); ok(b3.circuit.byId(2).position === 1, 'lock=2.switch: it cannot be thrown');
  const p3 = new Panel(mkApp(b3)); b3.select(b3.circuit.byId(2)); ok(/fixed for this task/.test(p3.inspector().switchBtnLabel), 'and its button says so'); }

// ---- the Thevenin resistance against hand answers ----
{ const c = TaskSetup.read(net(FIX)).circuit; near(TaskPhysics.rth(c, c.byId(1)), 2200, 1e-6, 'R1 + R2 ∥ R3'); near(TaskPhysics.rth(c, c.byId(3)), 1200, 1e-6, 'across R1: R2 ∥ R3 (battery shorted)');
  near(TaskPhysics.rth(c, c.byId(4)), 1 / (1 / 3000 + 1 / 1000), 1e-6, 'across R2: R3 ∥ R1');
  const rc = PRESETS.build('rc', 64, 44), cap = rc.ofType(Capacitor)[0]; near(TaskPhysics.rth(rc, cap) * cap.farads, 2.209, 1e-9, 'the RC preset: τ = 4.7 kΩ × 0.47 mF');
  const rl = PRESETS.build('rl', 64, 44); rl.ofType(Switch)[0].toggle(); const l = rl.ofType(L.Inductor)[0]; near(l.henries / TaskPhysics.rth(rl, l), 1.5, 1e-9, 'the RL preset (switch closed): τ = L / R');
  rl.ofType(Switch)[0].toggle(); ok(TaskPhysics.rth(rl, l) === Infinity, 'switch open: no path'); }

// ---- events and the run, the summary size, every preset as a task ----
{ for (const [name] of PRESETS.list) { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(name); b.startTask(TaskParams.read('?task=1'));
    ok(b.task && b.circuit.parts.length === PRESETS.build(name, 64, 44).parts.length, name + ': with no setup= the circuit the bench opened with is the task');
    run(b, 0.5); const s = sum(b), txt = JSON.stringify(s); ok(txt.length < 50000 && !/NaN|Infinity|undefined/.test(txt), name + ': a small clean summary (' + txt.length + ' chars)');
    ok(s.parts.every((p) => p.nodes.every((x) => /^n\d+$/.test(x))) && s.derived.parts.length === s.parts.length, name + ': every part has its nodes and its live values'); } }

// ---- the canvas and the panel in the three task set-ups: drawn without error, no label over another or over a part ----
{ let font = 13; const grad = { addColorStop() {} };
  const gw = new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: String(str).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
    set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
  for (const [name, setup, extra] of [['RC', RC, ''], ['FIX', FIX, ''], ['DIV', DIV, '&hide=values']]) for (const [W, H] of [[560, 400], [900, 520], [360, 257]]) for (const hide of [false, true]) {
    const b = new Workbench(); b.view.resize(W, H); b.startTask(TaskParams.read('?task=1&setup=' + TaskSetup.encode({ net: net(setup) }) + extra)); b.fit();
    if (name === 'DIV') b.toggle(b.circuit.byId(3));
    const sc = { circuit: b.circuit, view: b.view, sol: b.sol, dpr: 1, names: b.circuit.labels(), selId: null, hide, revealed: () => false, flowing: true, probe: null, probeV: NaN, turn: null, message: null, flash: null };
    let fine = true; try { new Renderer().draw(gw, sc); new Panel(mkApp(b, { hide })).all(); } catch (e) { fine = false; console.log(name, e.stack.split('\n').slice(0, 3).join(' | ')); }
    const labels = [...Renderer.layout(gw, sc).entries()], parts = b.circuit.parts.map((e) => ({ id: e.id, ...PAINTERS[e.type].box(e) })); let worst = '';
    const over = (a, o) => Math.min(a.x1, o.x1) - Math.max(a.x0, o.x0) > 0.5 && Math.min(a.y1, o.y1) - Math.max(a.y0, o.y0) > 0.5;
    for (let i = 0; i < labels.length; i++) { for (let j = i + 1; j < labels.length; j++) if (over(labels[i][1], labels[j][1])) worst = worst || 'labels of ' + labels[i][0] + ' and ' + labels[j][0];
      for (const p of parts) if (p.id !== labels[i][0] && over(labels[i][1], p)) worst = worst || 'label of ' + labels[i][0] + ' on part ' + p.id; }
    ok(fine && !worst, name + ' at ' + W + ' x ' + H + (hide ? ', values hidden' : '') + ': drawn, no label on another or on a part ' + worst);
    const v = b.view, a = v.toWorld(0, 0), z = v.toWorld(v.w, v.h), box = Renderer.fitBox(b.circuit, v.labelScale); ok(box.x0 >= a.x - 1 && box.y0 >= a.y - 1 && box.x1 <= z.x + 1 && box.y1 <= z.y + 1, name + ' at ' + W + ' x ' + H + ': all of it in view'); } }

if (!hadLoc) delete globalThis.location;
console.log(bad ? bad + ' of ' + n + ' FAILED' : 'task: all ' + n + ' checks passed');
process.exit(bad ? 1 : 0);
