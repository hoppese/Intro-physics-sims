// The task protocol, version 1 (docs/BENCH-TASKS.md): the URL parameters, the messages both ways,
// the state summary, and the worked goal test from the README.
const L = require('./load.js'), { Bench, Link, Task, Protocol, B64, Panel, PRESETS, ok, near, done } = L;
const open = (search) => { const b = new Bench(); Link.apply(b, Link.read(search)); return b; };
const fakeApp = (b) => ({ bench: b, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraphCanvas() {}, copyShare() {}, submitBug() {} });

// ---- the goal test the README works through: "make a block that floats with 40% of its volume above the water" ----
// (a pure function over the state summary, as the page would run it; feedback most important first)
const goal40 = (s) => { const water = s.liquid.key === 'water', blocks = s.derived.blocks || [];
  if (s.scene !== 'float') return { pass: false, say: 'Open the Buoyancy scene.' };
  if (!blocks.length) return { pass: false, say: 'Put a block in the water.' };
  if (!water) return { pass: false, say: 'Use water for this one.' };
  const b = blocks.find((x) => x.state === 'floating') || blocks[0];
  if (b.state !== 'floating') return { pass: false, say: b.floatsInThisLiquid ? 'Let your block come to rest floating.' : 'Your block sinks: it is denser than water. What density would float?' };
  if (Math.abs(b.aboveFraction - 0.40) > 0.02) return { pass: false, say: b.aboveFraction < 0.40 ? 'It floats too low: less dense.' : 'It floats too high: denser.' };
  return { pass: true, say: 'Yes: ρ_block/ρ_water = 0.60, so 60% under and 40% above.' }; };
{ const task = '?task=1&lock=liquid,gravity&allow=block&hide=fraction&setup=' + B64.enc({ scene: 'float', liquid: 'water', float: { W: 0.8, H: 0.5, D: 0.2, fill: 0.3, blocks: [{ id: 'b1', mat: 'steel', rho: 7850, w: 0.1, h: 0.1, d: 0.1, x: 0.4, y: null }] } });
  const b = open(task); ok(b.task.on && b.scene === 'float', 'the task opens its own setup');
  let r = goal40(b.summary()); ok(!r.pass && /sinks/.test(r.say), 'steel: "it sinks" (' + r.say + ')');
  b.edit('b1', 'rho', 500); r = goal40(b.summary()); ok(!r.pass && /too high/.test(r.say), 'pine-light: "too high"');
  b.edit('b1', 'rho', 800); r = goal40(b.summary()); ok(!r.pass && /too low/.test(r.say), '800: "too low"');
  b.edit('b1', 'rho', 600); r = goal40(b.summary()); ok(r.pass, '600 kg/m³: passes'); near(b.summary().derived.blocks[0].aboveFraction, 0.4, 1e-9, 'exactly 40% above');
  ok(!b.setLiquid('mercury') && b.env.liquid === 'water', 'the task locks the liquid'); ok(!b.setPlanet('moon'), 'and gravity');
  ok(b.addKinds().every((k) => k === 'block'), 'allow=block: only blocks may be added'); ok(b.summary().changed.ids.includes('b1'), 'the change is reported');
  b.restart(); ok(b.sub.blocks[0].rho === 7850 && b.summary().changed.count === 0, 'reset goes back to the task’s setup, not the bench default');
  const P = new Panel(fakeApp(b)).all(); ok(!P.showNav && P.inTask, 'task mode: no scene tabs, no presets'); ok(!P.menuItems.some((m) => /Share|All sims/.test(m.label)), 'no share link, no way out to the catalog');
  ok(P.readRows.filter((x) => /sub/.test(x.tex) && /V/.test(x.tex) && x.tex.includes('/V')).every((x) => x.val === '•••'), 'hide=fraction: the fraction under reads •••');
  ok(P.readRows.some((x) => x.val !== '•••'), 'other numbers still show'); }

// ---- URL parameters: unknown ones and unknown words are ignored ----
{ const b = open('?task=1&lock=liquid,frobnicate&allow=probe,zzz&wibble=3&preset=shapes'); ok(b.task.on && b.scene === 'tank', 'a task from a preset name'); ok(b.addKinds().join() === 'probe', 'allow=probe (zzz ignored)');
  const c = open('?preset=shapes&wibble=1'); ok(!c.task.on && c.addKinds().length > 1, 'without task=1 the bench is the full bench');
  const d = open('?task=1&lock=move&preset=float'); ok(d.handles().length === 0, 'lock=move: nothing can be dragged'); const e = open('?task=1&lock=b1&preset=float'); ok(!e.handles().some((h) => h.id === 'b1') && !e.edit('b1', 'rho', 300), 'lock=<id>: that part can be neither dragged nor edited');
  const f = open('?task=1&lock=density&preset=float'); ok(!f.edit('b1', 'rho', 300) && f.edit('b1', 'w', 10), 'lock=density: the density is fixed, the size is not');
  const gq = open('?task=1&hide=graph,forces&preset=float'); ok(gq.graphTabs().length === 1 && gq.graphTabs()[0][0] === 'off', 'hide=graph: no graphs'); ok(!gq.shows('forces'), 'hide=forces: no arrows');
  const h = open('?task=1&hide=values&preset=float'); ok(!h.values && !h.shows('values'), 'hide=values: no numbers'); const P = new Panel(fakeApp(h)).all(); P.onToggleValues(); ok(!h.shows('values'), 'and the student cannot turn them back on');
  const ad = open('?task=1&lock=add&preset=float'); ok(ad.add('block') === null && !ad.remove('b1'), 'lock=add: nothing added or taken away');
  const r = open('?task=1&lock=run&preset=bob'); r.play(); ok(!r.playing, 'lock=run: no Run'); const s = open('?task=1&lock=scene&preset=venturi'); ok(!s.setScene('gas') && !s.setFlowKind('roof') && s.scene === 'flow', 'lock=scene: the scene stays'); }

// ---- messages ----
{ const sent = []; let now = 0; const b = open('?preset=bob'), P = new Protocol(b, (m) => sent.push(m), () => now);
  P.ready(); ok(sent[0].type === 'ready' && sent[1].type === 'state', 'ready, then a state message'); ok(sent.every((m) => m.source === 'bench' && m.v === 1 && m.lab === 'fluids-lab'), 'every message carries source, v and lab');
  const st = sent[1].state; ok(st.parts && st.derived && st.run && st.changed, 'the state has parts, derived, run, changed'); ok(JSON.stringify(st).length < 50000, 'and is small');
  // debounced: at most five a second
  sent.length = 0; for (let i = 0; i < 60; i++) { b.edit('b1', 'rho', 500 + i); now += 1000 / 60; P.pulse(); } const n = sent.filter((m) => m.type === 'state').length; ok(n >= 4 && n <= 6, 'a second of edits sends about five state messages (' + n + ')');
  now += 500; P.pulse(); const last = sent.filter((m) => m.type === 'state').pop(); near(last.state.parts[0].density, 559, 1e-9, 'and the last one has the final state');
  // run: events and state at the start and the end
  sent.length = 0; ok(P.receive({ source: 'task', v: 1, type: 'run' }) && b.playing, 'run starts the clock'); now += 500; P.pulse(); ok(sent.some((m) => m.type === 'event' && m.name === 'run-start'), 'a run-start event');
  ok(sent.some((m) => m.type === 'state' && m.state.run.running), 'and a state saying it runs');
  sent.length = 0; for (let i = 0; i < 60 * 60 && b.playing; i++) { b.tick(1 / 60); now += 1000 / 60; P.pulse(); } now += 500; P.pulse();
  ok(sent.some((m) => m.type === 'event' && m.name === 'run-end') && sent.some((m) => m.type === 'event' && m.name === 'settled'), 'run-end and settled events'); const fin = sent.filter((m) => m.type === 'state').pop(); ok(fin.state.run.ended && !fin.state.run.running, 'the final state says the run ended');
  sent.length = 0; ok(P.receive({ source: 'task', v: 1, type: 'get' }) && sent.length === 1 && sent[0].type === 'state', 'get answers with a state message now');
  b.edit('b1', 'w', 20); P.receive({ source: 'task', v: 1, type: 'reset' }); ok(b.sub.blocks[0].w === 0.14 && b.summary().changed.count === 0, 'reset goes back to the setup');
  P.receive({ source: 'task', v: 1, type: 'run' }); P.receive({ source: 'task', v: 1, type: 'pause' }); ok(!b.playing, 'pause stops the clock');
  ok(!P.receive({ source: 'other', v: 1, type: 'run' }) && !P.receive({ source: 'task', v: 2, type: 'get' }) && !P.receive(null) && !P.receive({ source: 'task', v: 1, type: 'dance' }), 'other messages are ignored'); }

// ---- every state carries the set-up; load puts a student's saved work back; lock=id.setting (2026-12-07) ----
{ const sent = []; const b = open('?task=1&lock=liquid,b1.w&allow=block&preset=float'), P = new Protocol(b, (m) => sent.push(m), () => 0);
  P.ready(); ok(typeof sent[1].setup === 'string' && B64.dec(sent[1].setup).scene === 'float', 'the state carries the set-up as a code');
  const saved = JSON.parse(JSON.stringify(b.setup)); saved.float.blocks[0].rho = 700; saved.float.blocks[0].mat = 'custom'; sent.length = 0;
  ok(P.receive({ source: 'task', v: 1, type: 'load', setup: B64.enc(saved) }) && b.sub.blocks[0].rho === 700, 'load puts the saved work back');
  ok(sent.length === 1 && sent[0].type === 'state' && sent[0].state.changed.ids.includes('b1'), 'and answers with a state; changed still counts from the task');
  b.restart(); ok(b.sub.blocks[0].rho === 500, 'Start over still goes back to the task set-up');
  const bad = JSON.parse(JSON.stringify(b.setup)); bad.liquid = 'mercury'; ok(!P.receive({ source: 'task', v: 1, type: 'load', setup: B64.enc(bad) }) && b.setup.liquid === 'water', 'a load that changes a locked liquid is refused');
  const bad2 = JSON.parse(JSON.stringify(b.setup)); bad2.float.blocks[0].w = 0.2; ok(!P.receive({ source: 'task', v: 1, type: 'load', setup: B64.enc(bad2) }), 'a load that changes a locked setting (b1.w) is refused');
  const other = JSON.parse(JSON.stringify(PRESETS.find((q) => q.key === 'venturi').setup)); ok(!P.receive({ source: 'task', v: 1, type: 'load', setup: B64.enc(other) }) && b.scene === 'float', 'a load of another scene is refused');
  ok(!P.receive({ source: 'task', v: 1, type: 'load', setup: '!!nonsense' }), 'nonsense is refused');
  ok(!b.edit('b1', 'w', 20) && b.edit('b1', 'h', 20), 'lock=b1.w: the width is fixed, the height is not'); ok(!b.canRemove('b1'), 'and b1 cannot be removed');
  const pan = new Panel(fakeApp(b)); b.select('b1'); ok(!pan.card().fields.some((x) => x.label === 'Width') && pan.card().fields.some((x) => x.label === 'Height'), 'the panel leaves out the locked width'); }

// ---- the summary: ids stay the same from one message to the next, numbers rounded, SI throughout ----
{ for (const p of PRESETS) { const b = new Bench(); b.loadPreset(p.key); const a = b.summary(); if (b.hasClock) { b.play(); for (let i = 0; i < 30; i++) b.tick(1 / 60); } const c = b.summary();
    ok(JSON.stringify(a.parts.map((x) => x.id)) === JSON.stringify(c.parts.map((x) => x.id)), p.key + ': ids stay the same');
    const long = (JSON.stringify(c).match(/-?\d+\.\d+(e-?\d+)?/g) || []).find((x) => x.split('e')[0].replace(/[-.]/g, '').replace(/^0+/, '').length > 6); ok(!long, p.key + ': numbers to about six figures ' + (long || ''));
    ok(c.lab === 'fluids-lab' && typeof c.g === 'number' && typeof c.p0 === 'number' && c.liquid.rho > 0, p.key + ': lab, g, p0, the liquid'); } }

// ---- the summary gives a probe's depth layer by layer: under the oil, p = p0 + sum of rho g depth (2026-12-07) ----
{ const b = new Bench(); b.loadPreset('oilwater'); const q = b.summary().derived.probes[0], [o, w] = q.layers;
  ok(q.layers.length === 2 && o.liquid === 'oil' && o.rho === 920 && w.liquid === 'water' && w.rho === 1000, 'oilwater: the probe has an oil layer, then water');
  near(o.depth, 0.12, 1e-6, 'the oil layer is the 12 cm column'); near(w.depth, q.depth, 1e-12, 'depth keeps its meaning: below the top of the water the probe is in');
  near(q.depthBelowSurface, o.depth + w.depth, 1e-6, 'depthBelowSurface = the two layers'); near(q.p, b.summary().p0 + 9.8 * (o.rho * o.depth + w.rho * w.depth), 0.5, 'and p = p0 + rho_oil g h_oil + rho_water g h_water');
  const d = new Bench(); d.loadPreset('depth'); const s = d.summary().derived.probes[0]; ok(s.layers.length === 1 && s.layers[0].liquid === 'water' && s.layers[0].depth === s.depth && s.depthBelowSurface === s.depth, 'one liquid: one layer, the same depth');
  d.sub.probes[0].y = 5; const air = d.summary().derived.probes[0]; ok(air.where === 'air' && air.layers.length === 0 && air.depthBelowSurface === null, 'in the air: no layers'); }

// ---- task mode opens on the part the task frees; no handle for a locked setting; hidden pressure stays hidden (2026-12-07) ----
{ const pipe = { scene: 'flow', flow: { kind: 'pipe', pipe: { Q: 0.02, p1: 150000, L: 0.8, sections: [{ id: 's1', d: 0.16, y: 0.5 }, { id: 's2', d: 0.16, y: 0.5 }, { id: 's3', d: 0.16, y: 0.5 }], gauges: [{ id: 'g1', x: 0.4 }, { id: 'g2', x: 1.2 }] } } };
  const t = open('?task=1&lock=s1,s3,s2.y,g1,g2,flow,pressure,liquid,gravity,add,scene&hide=speed,pressure,graph&setup=' + B64.enc(pipe));
  ok(t.selId === 's2', 'a task opens with the one part it frees selected (' + t.selId + ')');
  ok(t.handles().map((h) => h.id + ' ' + h.kind).join() === 's2 widen', 'lock=s2.y: s2 keeps its width handle, loses its height one (' + t.handles().map((h) => h.id + ' ' + h.kind).join() + ')');
  t.edit('s2', 'd', 8); t.restart(); ok(t.selId === 's2' && t.sub.pipe.sections[1].d === 0.16, 'Start over: the task’s set-up, the same part selected');
  const P = new Panel(fakeApp(t)).all(); ok(!/\d/.test(P.readNote) && !P.readNoteFull.includes(L.Fmt.p(t.model.lowest().p)), 'hide=pressure: the note does not give the lowest pressure (' + P.readNote + ')');
  const o = open('?setup=' + B64.enc(pipe)); ok(!o.task.on && o.selId === 'g1' && o.handles().length === 8, 'the open bench: the first gauge selected, every handle');
  ok(/^lowest p \d/.test(new Panel(fakeApp(o)).all().readNote), 'and the note still gives the lowest pressure');
  const f = open('?task=1&lock=fill&preset=float'); ok(!f.handles().some((h) => h.kind === 'surface'), 'lock=fill: no surface handle'); ok(open('?preset=float').handles().some((h) => h.kind === 'surface'), 'without it, there is one');
  const e = open('?task=1&lock=b1,liquid&allow=&setup=' + B64.enc({ scene: 'float', float: { blocks: [{ id: 'b1', mat: 'pine', rho: 500 }, { id: 'b2', mat: 'oak', rho: 750 }] } })); ok(e.selId === 'b2', 'a locked first block: the second is selected'); }

// ---- with hide=pressure the gauges have no needle; a density worked out from a typed mass fits its box (2026-12-07) ----
{ const needles = (b) => { const g0 = L.fakeCanvas(); let n = 0; const g = new Proxy(g0, { set(t, k, v) { if (k === 'strokeStyle' && v === '#c23b3b') n++; t[k] = v; return true; } });
    b.view.resize(560, 400); b.fit(); new L.Renderer().draw(g, b, new L.PointerTool(b)); return n; };
  ok(needles(open('?preset=venturi')) === 2, 'the open bench: a needle on each of the two gauges'); ok(needles(open('?task=1&hide=pressure&preset=venturi')) === 0, 'hide=pressure: no needles');
  const b = open('?task=1&lock=size&setup=' + B64.enc({ scene: 'float', float: { blocks: [{ id: 'b1', mat: 'steel', rho: 7850, w: 0.09, h: 0.09, d: 0.09 }] } })); b.edit('b1', 'mass', 1.68);
  const f = new Panel(fakeApp(b)).all().fields.find((x) => x.label === 'Density'); ok(f.text === '2304.53', 'the density box reads 2304.53, not 2304.5267 (' + f.text + ')'); near(b.sub.blocks[0].rho, 1.68 / 0.000729, 1e-9, 'while the density itself is exact'); }

// ---- hide=lift; lock=gas is the kind of gas only; a task on a leaky tank with no holes yet (2026-12-07) ----
{ const roof = B64.enc({ scene: 'flow', flow: { kind: 'roof', roof: { v: 40, A: 120, m: 3500 } } }), rowsOf = (b) => new Panel(fakeApp(b)).all(), texts = (b, W, H) => { b.view.resize(W || 560, H || 400); b.fit(); const g = L.fakeCanvas(), r = new L.Renderer(); r.draw(g, b, new L.PointerTool(b)); return { t: g.__texts.join(' | '), r }; };
  const o = open('?setup=' + roof), Po = rowsOf(o); ok(/torn off/.test(Po.readNote) && /torn off/.test(texts(o).t), 'the open bench: torn off, in the panel and on the canvas'); ok(Po.readRows.every((x) => x.val !== '•••'), 'every roof number shows');
  const t = open('?task=1&hide=lift,forces&lock=run&setup=' + roof), P = rowsOf(t), lift = L.Fmt.N(t.model.roof().F), vMin = L.Fmt.vel(t.model.roof().vMin);
  ok(P.readRows.filter((x) => /lift/.test(x.tex)).length === 2 && P.readRows.filter((x) => /lift/.test(x.tex)).every((x) => x.val === '•••'), 'hide=lift: F_lift and v_lift read •••');
  ok(P.readRows.some((x) => x.tex === 'F_G' && x.val !== '•••'), 'F_G still shows'); ok(P.readNote === '' && P.readNoteFull === '', 'no torn off / held down note');
  const c = texts(t).t; ok(!/torn off/.test(c) && !c.includes(lift) && !c.includes(vMin), 'nor on the canvas (' + c + ')');
  t.play(); ok(!t.playing, 'lock=run'); const sp = open('?task=1&hide=speed&setup=' + roof); ok(rowsOf(sp).readRows.find((x) => /v_\{\\text\{lift\}\}/.test(x.tex)).val === '•••', 'hide=speed still hides v_lift, as before');
  const gq = open('?task=1&lock=gas&preset=gas'); ok(!gq.setChoice('gas', 'gas', 'he') && gq.edit('gas', 'T', 450) && gq.edit('gas', 'Lx', 15), 'lock=gas: not the kind of gas, but the temperature and the piston are free (they were frozen with it)');
  ok(gq.handles().some((h) => h.kind === 'piston') && gq.selId === 'gas', 'and the piston can be dragged'); const gv = open('?task=1&lock=gas,temperature,volume,size&preset=gas'); ok(!gv.edit('gas', 'T', 450) && !gv.edit('gas', 'Lx', 15) && !gv.edit('gas', 'N', 20) && gv.handles().length === 0, 'locking every field word freezes the gas');
  const empty = B64.enc({ scene: 'flow', flow: { kind: 'leak', leak: { W: 0.5, D: 0.4, H: 1.2, stand: 0.6, h: 1, keep: true, holes: [] } } }), e = open('?task=1&allow=hole&lock=fill,size&hide=speed,range,flow,graph&setup=' + empty);
  const Pe = rowsOf(e); ok(Pe.readHead === 'The tank' && Pe.readNote === 'no holes yet' && e.selId === 'tank', 'no holes yet: the panel says so (it crashed)');
  for (const [W, H] of [[560, 400], [900, 520], [366, 290]]) { const { t: tx, r } = texts(e, W, H); ok(!/NaN|Infinity|undefined/.test(tx), 'no holes at ' + W + ': nothing undefined drawn'); const B = r.boxes;
    let bad = ''; for (let i = 1; i < B.length; i++) for (let j = i + 1; j < B.length; j++) if (Math.min(B[i].x1, B[j].x1) - Math.max(B[i].x0, B[j].x0) > 0.5 && Math.min(B[i].y1, B[j].y1) - Math.max(B[i].y0, B[j].y0) > 0.5) bad = i + ',' + j; ok(!bad, 'no label over another ' + bad); }
  e.play(); e.tick(0.5); ok(e.model.level === 1, 'Run with no holes: the level stays'); e.pause(); ok(e.add('hole') === 'h1' && e.selId === 'h1' && e.handles().map((h) => h.id).join() === 'h1', '“+ Hole” adds one and selects it; only it can be dragged');
  ok(!e.edit('tank', 'h', 0.5) && !e.edit('h1', 'd', 20) && e.edit('h1', 'y', 40), 'the level and the hole’s size locked, its height free');
  // the hint under the canvas names only what a task leaves free; the open bench's hints are as before
  const hint = (b) => new Panel(fakeApp(b)).canvas().hint;
  ok(hint(open('?task=1&allow=hole&lock=fill,size&setup=' + empty)) === 'Add a hole with “+ Hole”, then drag it ◆ up or down', 'empty tank: add a hole (' + hint(open('?task=1&allow=hole&lock=fill,size&setup=' + empty)) + ')');
  ok(hint(open('?task=1&lock=h1,fill,add&preset=drain')) === 'Set the stand’s height in the panel', 'hole locked: the stand');
  const tr = open('?task=1&lock=size,density,run&setup=' + roof); ok(hint(tr) === 'Set the wind speed', 'roof, only the wind free (' + hint(tr) + ')'); ok(hint(open('?task=1&lock=size,volume,gas&preset=gas')) === 'Set T in the panel · ▶ Run to see the molecules move', 'gas, only T free');
  ok(hint(open('?preset=roof')) === 'Set the wind speed, the roof’s area and mass · ▶ Run for the wind' && hint(open('?preset=torricelli')) === 'Drag a hole ◆ up or down · choose Draining and press ▶ Run to empty it', 'the open bench: hints as before');
  // a gas task that hides the pressure shows no walls / theory ratio either
  const gr = open('?task=1&hide=pressure,theory&preset=gas'); gr.play(); for (let i = 0; i < 30; i++) gr.tick(1 / 30); ok(rowsOf(gr).readNote === '', 'hide=pressure: no walls / theory note');
  const go = open('?preset=gas'); go.play(); for (let i = 0; i < 30; i++) go.tick(1 / 30); ok(/walls \/ theory/.test(rowsOf(go).readNote), 'the open bench keeps it'); }

done('protocol');
