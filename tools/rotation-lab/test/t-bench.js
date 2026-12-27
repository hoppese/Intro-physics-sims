// The page: the panel, the renderer and the graphs draw in every state of every preset; no canvas label is
// written over another (or over the clock and zoom boxes) at the sizes Forces Bench is checked at; and dragging
// on the canvas does what it says (one undo step per drag, nothing locked moves).
const L = require('./load.js'), { V, Lab, Renderer, Graphs, Panel, Pointer, PRESETS, SCENE_KEYS, Setup, TaskLink, ok, near, done } = L;
const grad = { addColorStop() {} };
const fake = (measure) => new Proxy({}, { get: (t, k) => k === 'measureText' ? measure : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
const g = fake(() => ({ width: 30 }));
const fakeApp = (lab) => ({ lab, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraph() {}, copyShare() {}, submitBug() {} });
const presets = []; for (const sc of SCENE_KEYS) for (const p of PRESETS[sc]) presets.push([sc, p.key]);

// ---- every preset: the panel, the canvas and the graphs, in every state ----
for (const [sc, key] of presets) { const lab = new Lab(); lab.view.resize(560, 400); lab.load(sc, key); const r = new Renderer(), gr = new Graphs(), pan = new Panel(fakeApp(lab)); let fine = true;
  const check = (what) => { try { pan.all(); r.draw(g, lab); for (const [k] of [...Graphs.TABS[sc], ['off']]) { lab.graph = k; gr.draw(g, lab, 560, Graphs.H); } } catch (e) { fine = false; console.log(key, what, e.stack.split('\n').slice(0, 3).join(' | ')); } };
  for (const hid of [false, true]) { lab.hide(hid); check('none'); lab.select('scene'); check('scene'); for (const p of lab.setup.parts) { lab.select(p.id); check(p.kind); } lab.select(null); }
  lab.hide(false); for (const k of Object.keys(lab.show)) { lab.toggleShow(k); check('show ' + k); lab.toggleShow(k); }
  lab.play(); for (let i = 0; i < 20; i++) lab.tick(1 / 20); check('running'); for (let i = 0; i < 1200 && lab.playing; i++) lab.tick(1 / 20); check('ended'); lab.seek(0.5); check('rewound');
  ok(fine, key + ': the panel, the canvas and the graphs draw in every state');
  ok(r.hits.length > 0, key + ': something to pick on the canvas'); }

// ---- no label over another, or over the clock and zoom boxes: every preset, part picked or not, running, at four sizes ----
{ let font = 13; const gw = fake((str) => ({ width: String(str).length * font * 0.6 })); const real = gw; new Proxy(real, {});
  const gm = new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: String(str).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
    set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
  for (const [W, H, Z] of [[560, 400, 0], [900, 520, 0], [700, 450, 0.5], [700, 450, 2.5]]) for (const [sc, key] of presets) { const lab = new Lab(); lab.view.resize(W, H); lab.load(sc, key); if (Z) lab.view.zoomAt(Z, W / 2, H / 2); const r = new Renderer(); let worst = '';
    const look = (what) => { r.draw(gm, lab); const B = r.boxes; for (let i = 0; i < B.length; i++) for (let j = Math.max(i + 1, 3); j < B.length; j++) { const a = B[i], c = B[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what + ' (boxes ' + i + ', ' + j + ')'; } };
    look('set up'); lab.select('scene'); look('scene picked'); for (const p of lab.setup.parts) { lab.select(p.id); look(p.kind + ' picked'); } lab.select(null);
    lab.show.arms = true; look('lever arms'); for (const p of lab.setup.parts) { lab.select(p.id); look(p.kind + ' picked, arms'); } lab.show.arms = false; lab.select(null);
    lab.show.values = false; look('values off'); lab.show.values = true;
    lab.play(); for (let i = 0; i < 12; i++) { lab.tick(0.25); look('running'); } if (sc === 'ramp') { lab.select(lab.setup.parts[0] && lab.setup.parts[0].id); lab.reset(); lab.play(); for (let i = 0; i < 8; i++) { lab.tick(0.2); look('running, picked'); } }
    ok(!worst, key + ' at ' + W + ' x ' + H + (Z ? ', zoom ' + Z : '') + ': no label over another, ' + worst); } }

// ---- dragging ----
const at = (lab, p) => lab.view.toCanvas(p);
const drag = (lab, ptr, r, from, to) => { r.draw(g, lab); ptr.down(at(lab, from)); for (let i = 1; i <= 5; i++) ptr.move(at(lab, V.add(from, V.mul(V.sub(to, from), i / 5)))); ptr.up(); r.draw(g, lab); };
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('turntable', 'chair'); const r = new Renderer(), ptr = new Pointer(lab, r); r.draw(g, lab);
  const w1 = () => Setup.part(lab.setup, 'w1'); drag(lab, ptr, r, { x: 0.55, y: 0 }, { x: 0, y: 0.4 });
  near(w1().r, 0.4, 1e-9, 'dragging a weight sets its distance from the axle'); near(w1().ang, 90, 1e-9, 'and where it sits'); near(w1().to, 0.15, 1e-9, 'its slide is kept'); ok(lab.history.past.length === 1, 'one drag, one undo step');
  lab.undo(); near(w1().r, 0.55, 1e-9, 'and undo puts it back');
  // a click on the platform picks the platform; on empty bench, nothing
  r.draw(g, lab); ptr.down(at(lab, { x: 0.2, y: -0.3 })); ptr.up(); ok(lab.sel === 'scene', 'a click on the platform picks it'); ptr.down({ x: 3, y: 3 }); ptr.up(); ok(lab.sel === null, 'a click on empty bench picks nothing'); }
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('turntable', 'spinUp'); const r = new Renderer(), ptr = new Pointer(lab, r), f = () => Setup.part(lab.setup, 'f1');
  lab.select('f1'); r.draw(g, lab); const tip = r.handles.find((h) => h.role === 'tip'); ok(!!tip && !!r.handles.find((h) => h.role === 'tail'), 'a picked force has two gold dots');
  const A = V.polar(f().pos, f().r); ptr.down(tip); ptr.move(at(lab, V.add(A, { x: 6 * lab.k.F, y: 6 * lab.k.F }))); ptr.up();
  near(f().F, 8.5, 1e-9, 'its tip sets the size (to 0.5 N)'); near(f().dir, 135, 1e-9, 'and the angle to the radius (to 5°)');
  r.draw(g, lab); const tail = r.handles.find((h) => h.role === 'tail'); ptr.down(tail); ptr.move(at(lab, { x: 0.3, y: 0 })); ptr.up(); near(f().r, 0.3, 1e-9, 'its tail moves where it pushes'); near(f().pos, 0, 1e-9, 'round the axle'); }
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('beam', 'seesaw'); const r = new Renderer(), ptr = new Pointer(lab, r);
  drag(lab, ptr, r, { x: 0.4, y: 0.5 + 0.05 + 0.1 }, { x: 0.9, y: 0.7 }); near(Setup.part(lab.setup, 'w1').x, 0.9, 1e-9, 'a load slides along the beam'); ok(!lab.world.statics.balanced, 'and the seesaw is out of balance');
  r.draw(g, lab); const P = r.handles.find((h) => h.role === 'pivot'); ptr.down(P); ptr.move(at(lab, { x: 3.2, y: 0.5 })); ptr.up(); near(lab.setup.pivot, 3.2, 1e-9, 'P can be dragged along the beam');
  drag(lab, ptr, r, { x: 2, y: 0.25 }, { x: 2.5, y: 0.25 }); near(Setup.part(lab.setup, 's1').x, 2.5, 1e-9, 'a support can be dragged'); }
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('ramp', 'race'); const r = new Renderer(), ptr = new Pointer(lab, r); lab.select('scene'); r.draw(g, lab);
  const h = r.handles.find((x) => x.role === 'rampTop'); ok(!!h, 'the picked ramp has a gold dot'); ptr.down(h); ptr.move(at(lab, { x: 0, y: 2 * Math.sin(Math.PI / 6) })); ptr.up(); near(lab.setup.ramp.angle, 30, 1e-9, 'dragging it tilts the ramp'); }
{ const s = Setup.normalize({ scene: 'beam', parts: [{ kind: 'support', id: 's1', x: 2 }, { kind: 'weight', id: 'w1', m: 30, x: 0.4 }] }), lab = TaskLink.apply(new Lab(), TaskLink.read('?task=1&lock=w1,pivot&setup=' + Setup.encode(s)));
  lab.view.resize(560, 400); lab.fit(); const r = new Renderer(), ptr = new Pointer(lab, r); drag(lab, ptr, r, { x: 0.4, y: 0.7 }, { x: 1.5, y: 0.7 }); near(Setup.part(lab.setup, 'w1').x, 0.4, 0, 'a locked load does not move');
  r.draw(g, lab); ok(!r.handles.some((x) => x.role === 'pivot'), 'a locked P has no handle'); }

// ---- hidden values: no number on the canvas or in the read-outs ----
{ let texts = []; const rec = new Proxy({}, { get: (t, k) => k === 'fillText' ? (s) => texts.push(String(s)) : k === 'measureText' ? () => ({ width: 30 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
  for (const [sc, key] of presets) { const lab = new Lab(); lab.view.resize(700, 450); lab.load(sc, key); lab.hide(true); lab.play(); for (let i = 0; i < 30; i++) lab.tick(0.05); const r = new Renderer(), pan = new Panel(fakeApp(lab));
    texts = []; r.draw(rec, lab); const leak = texts.filter((x) => /\d/.test(x) && / (N|J|rad\/s|kg·m²\/s|m\/s|N·m)$/.test(x)); ok(!leak.length, key + ': hidden, no value with a unit on the canvas (' + leak.join(' | ') + ')');
    const ro = pan.readouts(), cells = JSON.stringify([ro.ttRows && ro.ttRows.map((x) => x.cells.slice(1).map((c) => c.v)), ro.rampRows && ro.rampRows.map((x) => [x.v, x.a]), ro.beamRows && ro.beamRows.map((x) => [x.tau])]); ok(!/\d/.test(cells), key + ': and none in the read-outs ' + cells.slice(0, 80)); } }
// ---- hide=balance: the beam's "Balanced" / "Not balanced" line gives way to "Will it balance?", for tasks that ask where a load must go (2026-12-07) ----
{ const s = Setup.normalize({ scene: 'beam', beam: { L: 4, M: 20, h: 0.5 }, pivot: 2, parts: [{ kind: 'support', id: 's1', x: 2 }, { kind: 'weight', id: 'w1', m: 30, x: 0.4 }, { kind: 'weight', id: 'w2', m: 40, x: 3.5 }] }), code = Setup.encode(s);
  const hid = TaskLink.apply(new Lab(), TaskLink.read('?task=1&hide=balance&setup=' + code)), open = TaskLink.apply(new Lab(), TaskLink.read('?task=1&setup=' + code));
  ok(/^Not balanced: it tips clockwise/.test(new Panel(fakeApp(open)).readouts().beamState), 'without hide=balance the line says which way it tips');
  for (const x of [3.5, 3.2]) { hid.setField('w2', 'x', x); ok(new Panel(fakeApp(hid)).readouts().beamState === 'Will it balance? Press ▶ Run.', 'hide=balance: the same line whether it balances or not (x = ' + x + ')'); }
  ok(hid.world.statics.balanced && hid.summary().derived.balanced === true, 'the summary still says it balances');
  hid.play(); for (let i = 0; i < 80; i++) hid.tick(0.05); ok(hid.world.ended && new Panel(fakeApp(hid)).readouts().beamState === 'It stayed level.', 'after a run: only what the run showed');
  hid.setField('w2', 'x', 3.5); hid.play(); for (let i = 0; i < 80; i++) hid.tick(0.05); ok(new Panel(fakeApp(hid)).readouts().beamState === 'It tipped: the right side went down.' && hid.world.pos(4).y < hid.world.pos(0).y, 'which side went down'); }
// ---- a task that hides the values hides the graphs too (they carry numbers and the faint rest of the run), unless it shows them (2026-12-07) ----
{ const texts = []; const gt = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 30 }) : k === 'fillText' ? (x) => texts.push(String(x)) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
  const code = Setup.encode(Setup.normalize({ scene: 'turntable', platform: { shape: 'disk', M: 4, R: 0.5 }, omega0: 2.5, parts: [{ kind: 'drop', id: 'drop', shape: 'ring', m: 1.5, R: 0.4, at: 1 }] }));
  const hid = TaskLink.apply(new Lab(), TaskLink.read('?task=1&hide=values&setup=' + code)), gr = new Graphs();
  for (const k of ['rotation', 'spin']) { hid.graph = k; texts.length = 0; gr.draw(gt, hid, 560, Graphs.H); ok(texts.length === 1 && !/\d/.test(texts[0]), 'hide=values: the ' + k + ' graph shows no number, just a note (' + texts.join(' / ') + ')'); }
  const shown = TaskLink.apply(new Lab(), TaskLink.read('?task=1&hide=values&show=graphs&setup=' + code)); shown.graph = 'spin'; texts.length = 0; gr.draw(gt, shown, 560, Graphs.H); ok(texts.length > 3, 'hide=values&show=graphs: the graphs are drawn'); }
// ---- a skidding object's card gives the skidding a, not g sin θ / (1 + c); the energy line counts the heat (2026-12-07) ----
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('ramp', 'skid'); const pan = new Panel(fakeApp(lab));
  const hoop = pan.cardNote(Setup.part(lab.setup, 'r2')), disk = pan.cardNote(Setup.part(lab.setup, 'r1'));
  ok(/μk/.test(hoop) && /4\.42/.test(hoop) && !/1 \+ c/.test(hoop), 'skidding hoop: a = g (sin θ − μk cos θ) = 4.42 m/s² (' + hoop + ')');
  ok(/1 \+ c/.test(disk) && /4\.2/.test(disk), 'rolling disk: a = g sin θ / (1 + c) (' + disk + ')');
  lab.select('r2'); lab.play(); for (let i = 0; i < 30; i++) lab.tick(1 / 30); const line = pan.all().rampLine; ok(/heat/.test(line) && !/_/.test(line), 'the energy line names the heat, in words (' + line + ')'); }
// ---- the pin's force is F_pin everywhere (it can push sideways, so it is not a normal force); a roller's and the floor's stay F_N (2026-12-07) ----
{ const texts = []; const gt = new Proxy({}, { get: (t, k) => k === 'measureText' ? (x) => ({ width: String(x).length * 7 }) : k === 'fillText' ? (x) => texts.push(String(x)) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
  const R3 = L.Renderer3D, sum = (lab) => lab.summary().derived;
  for (const key of ['seesaw', 'plank', 'walkOut', 'angledPull']) { const lab = new Lab(); lab.load('beam', key); lab.view.resize(900, 520); lab.fit(); lab.show.cross = true;
    const d = sum(lab), pins = d.supports.filter((q) => q.type === 'pin'), pushes = Math.hypot(pins[0].Fx, pins[0].Fy) > 1e-6;
    ok(pins.length === 1 && pins[0].sym === 'F_pin', key + ': the summary calls the pin\'s force F_pin (' + JSON.stringify(d.supports.map((q) => q.sym)) + ')');
    ok(d.forces.filter((f) => f.kind === 'support').every((f) => f.sym === d.supports.find((q) => q.id === f.id).sym), key + ': and its forces list agrees (kind stays "support")');
    ok(d.supports.filter((q) => q.type === 'roller').every((q) => q.sym === 'F_N' && Math.abs(q.Fx) < 1e-12), key + ': a roller pushes straight up, F_N');
    texts.length = 0; new Renderer().draw(gt, lab); const t2 = texts.join(' '); ok((!pushes || /\bpin\b/.test(t2)) && !/N,pivot|N,1/.test(t2), key + ': the 2D picture labels F_pin (' + texts.filter((x) => /pin|N,/.test(x)).join(' / ') + ')');
    lab.setDim(true); lab.cam.resize(900, 520); texts.length = 0; new R3().draw(gt, lab); ok(!/N,pivot|N,1/.test(texts.join(' ')), key + ': 3D: no torque of the pin called τ_N');
    texts.length = 0; lab.graph = 'torques'; new Graphs().draw(gt, lab, 560, Graphs.H); ok((!pushes || texts.includes('pin')) && !texts.some((x) => /N,pivot|N,1$/.test(x)), key + ': the torque bars say F_pin');
    const rows = new Panel(fakeApp(lab)).readouts().beamRows.map((r) => r.tex); ok(rows.includes('F_{\\text{pin}}') && !rows.some((x) => /N,pivot/.test(x)), key + ': the table says F_pin (' + rows.join(' ') + ')'); }
  { const lab = new Lab(); lab.load('beam', 'angledPull'); const q = sum(lab).supports[0]; ok(Math.abs(q.Fx) > 1 && q.sym === 'F_pin', 'angled pull: the pin pushes sideways (Fx = ' + q.Fx + ' N) and is F_pin'); }
  { const lab = new Lab(); lab.load('beam', 'walkOut'); lab.play(); for (let i = 0; i < 400 && lab.playing; i++) lab.tick(1 / 20); const f = sum(lab).forces.find((x) => x.kind === 'floor');
    ok(!!f && f.sym === 'F_N,floor', 'walking the plank: once tipped, the floor\'s push is a normal force, F_N,floor'); }
  { const lab = new Lab(); lab.load('beam', 'plank'); const pan = new Panel(fakeApp(lab)), pin = sum(lab).supports.find((q) => q.type === 'pin').id, rol = sum(lab).supports.find((q) => q.type === 'roller').id;
    ok(/F_pin/.test(pan.cardNote(Setup.part(lab.setup, pin))) && /F_N/.test(pan.cardNote(Setup.part(lab.setup, rol))), 'the cards say which support is a pin and which a roller'); } }
// ---- the sand pit: drawn in 2D and 3D, inside the picture at every size; the energy line puts the heat in the sand (2026-12-07) ----
{ const R3 = L.Renderer3D; for (const key of ['race', 'sizes', 'slideRoll', 'skid']) for (const [W, H] of [[560, 400], [900, 520], [358, 300]]) { const lab = new Lab(); lab.load('ramp', key); lab.view.resize(W, H); lab.fit(); const w = lab.world;
    const a = lab.view.toCanvas({ x: w.pit0, y: 0 }), b = lab.view.toCanvas({ x: w.wall, y: 0 }); ok(a.x > 0 && b.x < W && b.x - a.x > 20, key + ' at ' + W + ' x ' + H + ': the sand pit is in the picture (' + Math.round(a.x) + ' to ' + Math.round(b.x) + ' px)');
    lab.play(); for (let i = 0; i < 2000 && lab.playing; i++) lab.tick(1 / 30); ok(w.ended && w.bodies.every((q) => q.stopped && q.sand), key + ': every object ends in the sand');
    ok(w.bodies.every((q) => { const c = lab.view.toCanvas(w.centre(q)), r = q.R * lab.view.scale; return c.x - r > a.x - 1 && c.x + r < b.x + 1; }), key + ' at ' + W + ': and is drawn inside the pit, on the canvas');
    let fine = true; try { new Renderer().draw(g, lab); lab.setDim(true); lab.cam.resize(W, H); new R3().draw(g, lab); } catch (e) { fine = false; console.log(e.stack); } ok(fine, key + ': draws in the sand in 2D and 3D'); }
  const lab = new Lab(); lab.view.resize(560, 400); lab.load('ramp', 'race'); lab.select('r1'); const pan = new Panel(fakeApp(lab)); lab.play(); for (let i = 0; i < 2000 && lab.playing; i++) lab.tick(1 / 30);
  const line = pan.all().rampLine, e = lab.world.energy(lab.world.bodies[0]); ok(/heat in the sand 5\.93 J/.test(line) && !/skidding/.test(line), 'a rolling disk: all its energy ends as heat in the sand (' + line + ')');
  near(e.S, lab.world.E0[0], 1e-9, 'and that is all the height energy it started with'); }
// ---- the bar above the picture (08-task-knob.js) in this bench's own words; a rope; the page's angle phi (2026-12-27) ----
{ const lab = new Lab(); lab.load('beam', 'seesaw'); lab.locks = new Set(['w1', 'w2.m', 'pivot']); lab.task = { setup: Setup.clone(lab.setup) }; let n = 0; const k = lab.knob(() => n++);
  k.put('w2.d', 0.75); ok(Math.abs(Setup.part(lab.setup, 'w2').x - lab.setup.pivot - 0.75) < 1e-9 && k.get('w2.d').v === 0.75 && k.get('w2.x').v === lab.setup.pivot + 0.75 && k.get('w1.d') === null && n === 1, 'w2.d: a load\u2019s distance from the pivot, as the page counts it');
  k.keep('w2.d'); ok(lab.sel === 'w2', 'and the load is picked'); }
{ const lab = new Lab(); lab.load('turntable', 'pullIn') || lab.load('turntable'); const ws = Setup.ofKind(lab.setup, 'weight'); ok(ws.length === 2, 'two weights that slide'); const k = lab.knob(() => {}); k.put('w1.to+w2.to', 0.22);
  ok(Setup.ofKind(lab.setup, 'weight').every((w) => w.to === 0.22) && k.get('w1.to+w2.to').v === 0.22, 'one box for both weights'); }
{ const lab = new Lab(); lab.load('ramp', 'race'); lab.task = { setup: Setup.clone(lab.setup) }; lab.knob(() => {}).keep('ramp.angle'); lab.view.resize(560, 400); lab.fit(); const R = new Renderer(); R.draw(g, lab);
  ok(lab.sel === 'scene' && R.handles.some((h) => h.role === 'rampTop'), 'a ramp task opens with the gold dot on the ramp'); ok(!/tan/.test(new Panel(fakeApp(lab)).cardNote(null)), 'and without the condition for rolling'); }
{ const s = Setup.normalize({ scene: 'beam', beam: { L: 3.2, M: 12, h: 0.8 }, pivot: 0, parts: [{ kind: 'support', id: 's1', x: 0 }, { kind: 'force', id: 'f1', F: 60, x: 3.2, dir: 150, rope: 1 }] }), lab = new Lab(); lab.use(s, true); lab.view.resize(560, 400); lab.fit();
  ok(Setup.decode(Setup.encode(s)).parts[1].rope === 1 && lab.labels.get('f1').name === 'Rope', 'a force can be a rope'); const hook = lab.view.toCanvas({ x: 0, y: 0.8 + 3.2 * Math.tan(Math.PI / 6) }); ok(hook.y > 10 && hook.x > 0, 'its hook is in the picture');
  const said = []; new Renderer().draw(new Proxy({}, { get: (t, k) => (k === 'fillText' ? (x) => said.push(String(x)) : g[k]), set: () => true }), lab); ok(said.includes('rope') && said.includes('hook') && said.includes('30°'), 'drawn with its hook and its angle (' + said.join('|') + ')');
  lab.locks = new Set(['f1.x', 'f1.dir']); lab.task = { setup: Setup.clone(s) }; lab.beginDrag(); lab.dragTo('f1', 'tip', { x: 2.5, y: 2.5 }); lab.endDrag(); const f = Setup.part(lab.setup, 'f1'); ok(f.dir === 150 && f.F !== 60, 'dragging its tip changes only how hard it pulls');
  ok(/30° above the beam/.test(new Panel(fakeApp(lab)).cardNote(f)), 'and its card says which way it pulls'); }
{ const lab = new Lab(); lab.load('turntable', 'angled'); const p = Setup.ofKind(lab.setup, 'force')[0], F = Setup.fields('turntable', 'force'); ok(F.find((f) => f.key === 'dir').tex === '\\phi' && F.filter((f) => f.tex === '\\phi').length === 1 && /r F sin φ/.test(new Panel(fakeApp(lab)).cardNote(p)), 'φ is the angle between r and F, and only that'); }
done('bench');
