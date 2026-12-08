// The bench, the pointer, the panel, the renderer and the graphs: every user-level path runs without error,
// building by hand gives the physics, and no canvas label is written over another at any size.
const L = require('./load.js'), { Bench, PointerTool, Panel, Renderer, Graphs, PRESETS, Float, Tank, Fmt, ATM, fakeCanvas, ok, near, done } = L;
const fakeApp = (b) => ({ bench: b, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraphCanvas() {}, copyShare() {}, submitBug() {} });
const px = (b, p) => ({ ...b.view.toCanvas(p), coarse: false });
const press = (b, t, from, to) => { const a = b.view.toCanvas(from), c = b.view.toCanvas(to); t.down({ sx: a.x, sy: a.y }); for (let i = 1; i <= 5; i++) t.move({ sx: a.x + (c.x - a.x) * i / 5, sy: a.y + (c.y - a.y) * i / 5 }); t.up({ sx: c.x, sy: c.y }); };
const ready = (b, W, H) => { b.view.resize(W || 560, H || 400); b.fit(); };

// ---- the pressure scene by hand: add vessels and a probe, drag the probe and a surface ----
{ const b = new Bench(); b.setScene('tank'); ready(b); const t = new PointerTool(b), n0 = b.sub.vessels.length;
  const id = b.add('funnel'); ok(b.sub.vessels.length === n0 + 1 && b.selId === id, 'a funnel is added and selected'); ready(b);
  const pid = b.add('probe'); ready(b); const q = b.find(pid).el; press(b, t, { x: q.x, y: q.y }, { x: q.x, y: 0.05 }); near(q.y, 0.05, 1e-9, 'the probe drags down');
  const a = b.model.at(q); near(a.p, ATM + 1000 * 9.8 * (b.model.level(b.sub.vessels[0]) - 0.05), 1e-9, 'and reads p0 + rho g h where it is');
  const v = b.sub.vessels[0], h = b.handles().find((x) => x.id === v.id && x.kind === 'fill'); press(b, t, h.at, { x: h.at.x, y: 0.25 }); near(v.fill, 0.25, 1e-9, 'dragging the surface fills to there');
  ok(b.edit(v.id, 'fill', 99) && v.fill === v.H, 'a fill past the top is held at the top'); ok(b.edit(v.id, 'w', 1) && v.w === 0.03, 'a width under the range is held at 3 cm');
  ok(b.setChoice(v.id, 'shape', 'bottle') && v.shape === 'bottle', 'the shape can change'); ok(!b.setChoice(v.id, 'shape', 'utube'), 'but not into a U-tube');
  ok(b.remove(pid) && !b.find(pid), 'the probe can be removed'); ok(b.changed().count > 0, 'and the changes are noted');
  b.restart(); ok(b.changed().count === 0 && b.sub.vessels.length === n0, 'Start over goes back to the setup');
  const ut = b.add('utube'); b.setChoice(ut, 'closed', true); const fs = b.fields(ut).find((f) => f.key === 'gas'); ok(fs && fs.min < 0 && fs.max > 0, 'a closed U-tube gets a gas pressure slider');
  b.edit(ut, 'gas', fs.max); const U = b.model.utube(b.find(ut).el); ok(U.yL >= b.find(ut).el.w && U.yR <= b.find(ut).el.H + 1e-9, 'pushed to the end of its range the levels stay in the arms');
  b.setLiquid('oil'); ok(!b.model.oilOK() && b.fields(ut).every((f) => f.key !== 'oil'), 'in oil there is no oil column to add');
  b.setLiquid('mercury'); ok(b.env.rho === 13600, 'mercury'); b.setRho(1234); ok(b.env.liquid === 'custom' && b.env.rho === 1234, 'a typed density makes a custom liquid'); b.setRho(1025); ok(b.env.liquid === 'salt', 'and a listed one finds its name');
  b.setPlanet('moon'); ok(b.env.p0 === 0 && b.env.g === 1.62, 'the Moon: no air'); const U2 = b.model.utube(b.find(ut).el); ok(U2.pL >= 0, 'and the gas cannot go below a vacuum'); }

// ---- the buoyancy scene by hand: drop a block in, put one on a scale ----
{ const b = new Bench(); b.loadPreset('float'); ready(b); const t = new PointerTool(b), el = b.sub.blocks[0], body = b.model.body(el.id);
  press(b, t, { x: el.x, y: body.y + el.h / 2 }, { x: el.x, y: 0.45 }); ok(b.playing && el.y > 0.35, 'a block dragged up and let go: the clock starts');
  for (let i = 0; i < 60 * 30 && b.playing; i++) b.tick(1 / 60); ok(!b.playing && b.model.ended, 'it falls in, bobs and the run ends'); near(b.model.state(b.model.body(el.id)).under, 0.5, 1e-9, 'floating half under again');
  { const hb = b.handles().find((h) => h.id === el.id); b.drag(hb, { x: el.x, y: 0.4 }, false); near(b.model.body(el.id).y, 0.4 - el.h / 2, 1e-9, 'after a run, a block picked up again follows the pointer'); ok(b.time === 0 && !b.playing, 'and the clock is back at zero'); b.drag(hb, { x: el.x, y: 0.4 }, true); ok(b.playing, 'let go, it runs again'); }
  b.restart(); const id = b.sub.blocks[2].id; b.select(id); ok(b.setChoice(id, 'hang', true) && b.find(id).el.hang, 'steel goes on a scale');
  const st = b.model.state(b.model.body(id)); ok(st.support === 'tension' && Math.abs(st.S - (st.FG - st.FB)) < 1e-9, 'the scale reads F_G - F_B');
  ok(b.edit(id, 'mass', 2) && Math.abs(Float.mass(b.find(id).el) - 2) < 1e-9 && b.find(id).el.mat === 'custom', 'typing a mass sets the density (a material of its own)');
  b.setChoice(id, 'mat', 'cork'); ok(b.find(id).el.rho === 240, 'cork'); const nid = b.add('block'); ok(!nid, 'no fourth block'); b.remove(b.sub.blocks[0].id); ok(b.add('block'), 'after a removal there is room');
  const blocks = b.sub.blocks; for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) ok(Math.abs(blocks[i].x - blocks[j].x) >= (blocks[i].w + blocks[j].w) / 2 - 1e-9, 'blocks do not overlap');
  // dragging one block onto another is refused sideways
  ready(b); const A = b.sub.blocks[0], B = b.sub.blocks[1], hb = b.handles().find((h) => h.id === A.id); const x0 = A.x; b.drag(hb, { x: B.x, y: hb.at.y }, false); ok(A.x === x0, 'a block cannot be dragged into another'); b.drag(hb, { x: x0, y: hb.at.y }, true);
  // the tank's surface handle
  b.restart(); ready(b); const hs = b.handles().find((h) => h.kind === 'surface'), h0 = b.sub.fill; b.drag(hs, { x: hs.at.x, y: hs.at.y + 0.03 }, true); near(b.sub.fill, h0 + 0.03, 1e-9, 'dragging the surface adds liquid'); }

// ---- the pipe by hand: widen, raise, add a section and a gauge ----
{ const b = new Bench(); b.loadPreset('venturi'); ready(b); const t = new PointerTool(b), s = b.sub.pipe.sections[2]; b.select(s.id);
  const hw = b.handles().find((h) => h.id === s.id && h.kind === 'widen'); b.drag(hw, { x: hw.at.x, y: s.y + 0.08 }, true); near(s.d, 0.16, 1e-9, 'dragging the top diamond widens the section');
  const hr = b.handles().find((h) => h.id === s.id && h.kind === 'raise'); b.drag(hr, { x: hr.at.x, y: 1.4 }, true); near(s.y, 1.4, 1e-9, 'the middle diamond raises it');
  const g = b.add('gauge'), sec = b.add('section'); ok(g && sec && b.sub.pipe.sections.length === 5, 'a gauge and a section added');
  const before = b.time; b.play(); for (let i = 0; i < 30; i++) b.tick(1 / 60); ok(b.time > before, 'the flow runs'); const hg = b.handles().find((h) => h.id === b.sub.pipe.gauges[0].id); b.drag(hg, { x: 1.9, y: 0 }, true); ok(b.playing && b.sub.pipe.gauges[0].x === 1.9, 'moving a gauge does not stop the flow');
  b.edit('pipe', 'Q', 50); ok(!b.playing && b.time === 0 && b.sub.pipe.Q === 0.05, 'changing Q starts again from t = 0');
  b.setFlowKind('leak'); ok(b.sub.kind === 'leak', 'the leaky tank'); const hh = b.handles().find((h) => h.kind === 'hole'); b.drag(hh, { x: hh.at.x, y: b.sub.leak.stand + 0.4 }, true); near(b.sub.leak.holes[0].y, 0.4, 1e-9, 'a hole drags up'); b.setFlowKind('roof'); ok(b.sub.kind === 'roof', 'the roof'); }

// ---- the gas: the piston and the temperature are live ----
{ const b = new Bench(); b.loadPreset('gas'); ready(b); b.play(); for (let i = 0; i < 60; i++) b.tick(1 / 60); const t0 = b.time; ok(t0 > 0, 'molecules move');
  b.edit('gas', 'T', 600); ok(b.playing && b.time === t0, 'heating does not start the run again'); near(b.model.meanKE, 1.5 * L.KB * 600, 1e-30, 'and doubles the energy');
  const hp = b.handles().find((h) => h.kind === 'piston'); b.drag(hp, { x: 12e-9, y: hp.at.y }, true); near(b.sub.Lx, 12e-9, 1e-15, 'the piston drags in'); b.edit('gas', 'N', 50); ok(b.time === 0 && b.model.mol.length === 50, 'a new number of molecules starts again'); }

// ---- every preset: the panel and the renderer and the graphs, in every selection, values on and off, running ----
{ for (const p of PRESETS) { const b = new Bench(); b.loadPreset(p.key); ready(b); const panel = new Panel(fakeApp(b)), t = new PointerTool(b), r = new Renderer(), gr = new Graphs(); let fine = true;
    const check = (what) => { try { const v = panel.all(); if (!v.readRows || !v.fields) throw new Error('no rows'); r.draw(fakeCanvas(), b, t); for (const [k] of b.graphTabs()) { b.graph = k; gr.draw(fakeCanvas(), b, 560, 150); } } catch (e) { fine = false; console.log(p.key, what, e.stack.split('\n').slice(0, 3).join(' | ')); } };
    for (const vals of [true, false]) { b.values = vals; check('nothing'); for (const part of b.parts()) { b.select(part.id); check(part.id); } }
    b.values = true; if (b.hasClock) { b.play(); for (let i = 0; i < 40; i++) b.tick(1 / 60); check('running'); }
    for (const k of b.addKinds()) { b.add(k); ready(b); check('added ' + k); }
    ok(fine, p.key + ': the panel, the canvas and the graphs draw in every state'); } }

// ---- no label written over another, at every canvas size the page uses (wide, laptop, embedded, phone) ----
{ for (const [W, H] of [[560, 400], [900, 520], [700, 450], [366, 290]]) for (const p of PRESETS) { const b = new Bench(); b.loadPreset(p.key); const t = new PointerTool(b), r = new Renderer(); let worst = '';
    const look = (what) => { ready(b, W, H); r.draw(fakeCanvas(), b, t); const B = r.boxes;
      for (let i = 1; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], c = B[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what + ' (boxes ' + i + ', ' + j + ')'; }
      for (const x of B.slice(1)) if ((x.x0 < -1 || x.x1 > W + 1 || x.y0 < -1 || x.y1 > H + 1) && !worst) worst = what + ': a label off the canvas'; };
    for (const vals of [true, false]) { b.values = vals; look('values ' + vals); for (const part of b.parts()) { b.select(part.id); look((vals ? '' : 'no values, ') + part.id + ' selected'); } b.select(null); }
    b.values = true; if (b.hasClock) { b.play(); for (let i = 0; i < 8; i++) { for (let k = 0; k < 6; k++) b.tick(1 / 60); look('running'); } }
    ok(!worst, p.key + ' at ' + W + ' × ' + H + ': no label over another ' + worst); } }

// ---- Values off: the numbers go from the canvas and the panel; the symbols stay ----
{ const num = (texts) => texts.some((x) => /\d/.test(x) && /(kPa|Pa|N|m\/s|cm|kg|L\b|atm| m\b)/.test(x));
  for (const p of PRESETS) { const b = new Bench(); b.loadPreset(p.key); ready(b); const r = new Renderer(), t = new PointerTool(b), panel = new Panel(fakeApp(b));
    let g = fakeCanvas(); r.draw(g, b, t); const had = num(g.__texts); b.values = false; g = fakeCanvas(); r.draw(g, b, t); const canvasText = g.__texts.slice(1);
    ok(!had || !num(canvasText), p.key + ': values off, no numbers on the canvas (' + canvasText.filter((x) => /\d/.test(x)).slice(0, 3).join(' | ') + ')');
    const rows = panel.all().readRows; ok(rows.every((x) => x.val === Fmt.HIDE), p.key + ': and none in the panel'); } }

// ---- the canvas head read-out reports what everything depends on ----
{ const b = new Bench(); b.loadPreset('barometer'); ready(b); const g = fakeCanvas(); new Renderer().draw(g, b, new PointerTool(b)); ok(g.__texts[0].includes('Mercury') && g.__texts[0].includes('101.3 kPa'), 'the head read-out names the liquid, g and p0'); }

// ---- a typed 999.9 kg/m³ reads 999.9 in its box after Enter, not 1000 (the block floats at 999.9, sinks at 1000.1) (2026-12-07) ----
{ const b = new Bench(); b.loadPreset('float'); ready(b); b.select('b1'); b.edit('b1', 'rho', 999.9); const f = new Panel(fakeApp(b)).card().fields.find((x) => x.label === 'Density');
  ok(f && f.text === '999.9', 'density box shows 999.9 (' + (f && f.text) + ')'); b.edit('b1', 'rho', 1200); const g = new Panel(fakeApp(b)).card().fields.find((x) => x.label === 'Density'); ok(g && g.text === '1200', 'and a whole number stays whole (' + (g && g.text) + ')'); }

// ---- every force arrow ends on the canvas: a heavy block on the bottom drew F_G off the bottom edge (2026-12-07) ----
{ let worst = ''; for (const [W, H] of [[560, 400], [900, 520], [366, 290]]) for (const setup of [{ scene: 'float', liquid: 'water', float: { W: 0.8, H: 0.5, D: 0.2, fill: 0.3, blocks: [{ id: 'b1', mat: 'steel', rho: 7850, w: 0.1, h: 0.1, d: 0.1, x: 0.4, y: null }] } },
    { scene: 'float', liquid: 'water', float: { W: 0.9, H: 0.5, D: 0.2, fill: 0.3, blocks: [{ id: 'b1', mat: 'gold', rho: 19300, w: 0.2, h: 0.2, d: 0.2, x: 0.2, y: null }, { id: 'b2', mat: 'pine', rho: 500, w: 0.1, h: 0.1, d: 0.1, x: 0.6, y: null }] } },
    ...PRESETS.filter((p) => p.setup.scene === 'float').map((p) => p.setup)]) {
    const b = new Bench(); b.load(setup); ready(b, W, H); const r = new Renderer(), tips = []; r.arrow = function (a, t) { tips.push(t); }; r.draw(fakeCanvas(), b, new PointerTool(b));
    for (const t of tips) if ((t.y > H || t.y < 0) && !worst) worst = W + 'x' + H + ' ' + JSON.stringify(setup.float.blocks.map((x) => x.mat)) + ' tip at y = ' + Math.round(t.y); }
  ok(!worst, 'every force arrow ends on the canvas ' + worst); }

// ---- a probe flung far off the canvas stays near the vessels; one typed far away is still in view (2026-12-07) ----
{ const b = new Bench(); b.loadPreset('shapes'); ready(b); const h = b.handles().find((x) => x.id === 'p1'); b.drag(h, { x: 40, y: -20 }, true); const q = b.sub.probes[0], bb = b.model.bounds(true);
  ok(q.x <= bb.x1 + 0.12 * (bb.x1 - bb.x0) + 1e-9 && q.y >= 0, 'dragged far right and down, the probe stops beside the vessels (x = ' + q.x + ')');
  b.edit('p1', 'x', 8); ready(b); const c = b.view.toCanvas({ x: 8, y: q.y }); ok(c.x > 0 && c.x < 560, 'typed x = 8 m: the view takes it in (canvas x ' + Math.round(c.x) + ')'); }

// ---- oil on water: the probe's depth is shown layer by layer, and the numbers shown add up to the probe's p (2026-12-07) ----
{ const num = (t) => parseFloat(String(t).replace('−', '-')), kPa = (t) => /kPa/.test(t) ? num(t) : num(t) / 1000, cm = (t) => /cm/.test(t) ? num(t) : num(t) * 100;
  for (const oil of [0.12, 0.05]) for (const where of ['oil', 'below', 'deep']) for (const [W, H] of [[560, 400], [900, 520], [700, 450], [366, 290]]) {
    const b = new Bench(); b.loadPreset('oilwater'); b.edit('v1', 'oil', oil * 100); ready(b, W, H); const U = b.model.utube(b.sub.vessels[0]), q = b.sub.probes[0];
    q.y = where === 'oil' ? U.yR + oil / 2 : where === 'below' ? U.yR - 0.03 : 0.08; b.select('p1'); ready(b, W, H); const tag = 'oil ' + oil + ' m, probe ' + where + ', ' + W + ' × ' + H;
    const rows = new Panel(fakeApp(b)).all().readRows, row = (tex) => rows.find((r) => r.tex === tex), g = fakeCanvas(), r = new Renderer(); r.draw(g, b, new PointerTool(b)); const T = g.__texts;
    if (where === 'oil') { ok(row('h') && row('\\rho_{\\text{oil}} g h') && !rows.some((x) => /water/.test(x.tex)), tag + ': in the oil, h and rho_oil g h only');
      ok(Math.abs(num(row('p').val) - (101.3 + kPa(row('\\rho_{\\text{oil}} g h').val))) <= 0.11, tag + ': p0 + rho_oil g h gives p'); }
    else { const ho = row('h_{\\text{oil}}'), hw = row('h_{\\text{water}}'), po = row('\\rho_{\\text{oil}} g h_{\\text{oil}}'), pw = row('\\rho_{\\text{water}} g h_{\\text{water}}');
      ok(ho && hw && po && pw && !row('h'), tag + ': h_oil, h_water and what each adds, no bare h');
      ok(Math.abs(cm(ho.val) - oil * 100) < 0.051 && Math.abs(cm(hw.val) - 100 * (U.yR - q.y)) < 0.051, tag + ': h_oil is the oil column, h_water the depth below the boundary (' + ho.val + ', ' + hw.val + ')');
      const byHand = 101.325 + 920 * 9.8 * cm(ho.val) / 1e5 + 1000 * 9.8 * cm(hw.val) / 1e5; ok(Math.abs(byHand - num(row('p').val)) <= 0.11, tag + ': p0 + rho_oil g h_oil + rho_water g h_water from the shown h gives the shown p (' + byHand.toFixed(2) + ' vs ' + row('p').val + ')');
      ok(Math.abs(101.3 + kPa(po.val) + kPa(pw.val) - num(row('p').val)) <= 0.11, tag + ': and so do the shown rho g h terms');
      ok(T.includes('water') && (T.includes('oil') || oil * b.view.s <= 14), tag + ': the canvas names h_water and h_oil (where a bracket has room)'); }
    const B = r.boxes; let bad = ''; for (let i = 1; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], c = B[j]; if (Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) > 0.5 && Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0) > 0.5) bad = 'boxes ' + i + ', ' + j; }
    for (const x of B.slice(1)) if (x.x0 < -1 || x.x1 > W + 1 || x.y0 < -1 || x.y1 > H + 1) bad = 'a label off the canvas'; ok(!bad, tag + ': no label over another ' + bad); }
  // two probes under the oil: one oil bracket, each probe its own h_water
  const b = new Bench(); b.loadPreset('oilwater'); ready(b); b.add('probe'); const U = b.model.utube(b.sub.vessels[0]); b.sub.probes[1].x = b.sub.probes[0].x; b.sub.probes[1].y = 0.2; ready(b);
  const g = fakeCanvas(); new Renderer().draw(g, b, new PointerTool(b)); ok(g.__texts.filter((x) => x === 'oil').length === 1 && g.__texts.includes('water,1') && g.__texts.includes('water,2'), 'two probes under the oil: h_oil once, h_water,1 and h_water,2 (' + g.__texts.filter((x) => /oil|water/.test(x)).join(' ') + ')'); void U;
  // with a single liquid nothing changes: h is the depth below the surface
  const d = new Bench(); d.loadPreset('depth'); ready(d); d.select(d.sub.probes[0].id); const rows = new Panel(fakeApp(d)).all().readRows; ok(rows.map((x) => x.tex).join('|') === 'p|p - p_0|p|h|\\rho g h' && rows[3].val === '45.0 cm', 'one liquid: the same rows as before, h = 45.0 cm'); }

done('bench');
