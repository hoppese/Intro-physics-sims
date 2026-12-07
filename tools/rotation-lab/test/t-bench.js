// The page: the panel, the renderer and the graphs draw in every state of every preset; no canvas label is
// written over another (or over the clock and zoom boxes) at the sizes Forces Lab is checked at; and dragging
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
done('bench');
