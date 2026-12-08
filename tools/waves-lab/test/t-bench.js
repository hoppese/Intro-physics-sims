// The page: the panel, the renderer and the graphs draw in every state of every preset; no canvas label is written
// over another (or off the canvas, or over the corner boxes) at the usual sizes; Values off leaves no computed number
// on the canvas or in the read-outs; the canvas gestures do what they say (one undo step per drag; locked things stay).
const L = require('./load.js'), { V, Lab, Renderer, Graphs, Panel, Pointer, PRESETS, Setup, TaskLink, fakeCanvas, ok, near, done } = L;
const fakeApp = (lab) => ({ lab, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraphCanvas() {}, setInfoBox() {}, copyShare() {}, submitBug() {}, toggleAudio() {} });
const ids = (lab) => { const s = lab.setup; return s.scene === 'osc' ? s.osc.parts.map((p) => p.id) : s.scene === 'string' ? ['string', 'left', 'right', 'marker'] : s.scene === 'ripple' ? ['tank', 'P', ...(s.ripple.barrier && s.ripple.plane ? ['barrier'] : []), ...(s.ripple.plane ? [] : s.ripple.sources.map((q) => q.id))] : [s.sound.kind]; };

// ---- every preset: the panel, the canvas and the graphs, in every state ----
for (const p of PRESETS) { const lab = new Lab(); lab.view.resize(560, 400); lab.load(p.key); const r = new Renderer(), gr = new Graphs(), pan = new Panel(fakeApp(lab)); let fine = true;
  const check = (what) => { try { pan.all(); r.draw(fakeCanvas(), lab); for (const [k] of [...Graphs.tabs(lab), ['off']]) { lab.graph = k; gr.draw(fakeCanvas(), lab, 560, 150); gr.hover(fakeCanvas(), 300, 60); } } catch (e) { fine = false; console.log(p.key, what, e.stack.split('\n').slice(0, 3).join(' | ')); } };
  for (const hid of [false, true]) { lab.hide(hid); check('none'); for (const id of ids(lab)) { lab.select(id); check(id); } }
  lab.hide(false); for (const [k] of (Lab.LAYERS[lab.kind] || [])) { lab.toggleShow(k); check('layer ' + k); lab.toggleShow(k); } lab.toggleRuler(); check('ruler');
  if (lab.scene === 'ripple') { lab.setDim(true); check('3d'); lab.setDim(false); }
  lab.play(); for (let i = 0; i < 30; i++) lab.tick(1 / 20); check('running'); lab.seek(lab.time / 2); check('rewound'); lab.play(); lab.tick(0.05); check('on again');
  ok(fine, p.key + ': panel, canvas and graphs draw in every state'); ok(r.hits.length > 0, p.key + ': something to pick on the canvas'); }

// ---- no label over another, or over the reserved corners, or off the canvas: every preset, part picked or not, values on and off, running ----
for (const [W, H] of [[560, 400], [900, 520], [700, 450], [366, 290]]) for (const p of PRESETS) { const lab = new Lab(); lab.view.resize(W, H); lab.load(p.key); lab.fit(); const r = new Renderer(); let worst = '';
  const look = (what) => { r.draw(fakeCanvas(), lab); const B = r.boxes; for (let i = 0; i < B.length; i++) { const a = B[i]; if (i >= 3 && (a.x0 < -1 || a.x1 > W + 1 || a.y0 < -1 || a.y1 > H + 1) && !worst) worst = what + ' (box ' + i + ' ' + (a.t || '') + ' off the canvas)';
      for (let j = Math.max(i + 1, 3); j < B.length; j++) { const c = B[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what + ' (boxes ' + i + ' ' + (a.t || '') + ', ' + j + ' ' + (c.t || '') + ')'; } } };
  look('set up'); for (const id of ids(lab)) { lab.select(id); look(id + ' picked'); } lab.select(null);
  lab.show.values = false; look('values off'); lab.show.values = true; for (const [k] of (Lab.LAYERS[lab.kind] || [])) { lab.toggleShow(k); look('layer ' + k); lab.toggleShow(k); }
  lab.toggleRuler(); look('ruler'); lab.toggleRuler();
  lab.play(); for (let i = 0; i < 10; i++) { lab.tick(0.1); look('running'); }
  ok(!worst, p.key + ' at ' + W + ' × ' + H + ': no label over another, ' + worst); }

// ---- the semicircle with many fringes (d/λ up to 12): the fringe labels are thinned, never on top of each other ----
for (const [W, H] of [[560, 400], [900, 520], [700, 450], [366, 290]]) for (const dl of [5.5, 8.5, 11.8]) { const lab = new Lab(); lab.view.resize(W, H); lab.load('semicircle'); lab.edit((t) => { t.ripple.f = 12; }); lab.setSpacing(dl * 0.025); lab.toggleShow('nodal'); lab.fit(); const r = new Renderer(); let worst = '';
  const look = (what) => { r.draw(fakeCanvas(), lab); const B = r.boxes; for (let i = 0; i < B.length; i++) for (let j = Math.max(i + 1, 3); j < B.length; j++) { const a = B[i], c = B[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what + ' (' + (a.t || i) + ' / ' + (c.t || j) + ')'; } };
  look('set up'); lab.select('screen'); look('screen picked'); lab.show.values = false; look('values off');
  ok(!worst, 'semicircle, d/λ = ' + dl + ', ' + W + ' × ' + H + ': no label over another ' + worst); ok(lab.world.fringes().length === 2 * Math.floor(dl) + 1, 'semicircle, d/λ = ' + dl + ': the spacing field sets d (' + lab.world.fringes().length + ' fringes)'); }

// ---- Values off: no computed number on the canvas, none in the read-outs ----
for (const p of PRESETS) { const lab = new Lab(); lab.view.resize(700, 450); lab.load(p.key); lab.show.values = false; lab.play(); for (let i = 0; i < 20; i++) lab.tick(0.05); const r = new Renderer(), g = fakeCanvas(), pan = new Panel(fakeApp(lab));
  for (const id of ids(lab)) { lab.select(id); r.draw(g, lab); } const leak = g.__texts.filter((s) => /=\s*[−\-]?\d/.test(s)); ok(!leak.length, p.key + ': values off, no “= number” on the canvas (' + leak.slice(0, 3).join(' | ') + ')');
  const ro = pan.readouts(); ok(ro.readRows.every((x) => x.val === '•••'), p.key + ': and every read-out reads •••'); ok(ro.readNote === '', p.key + ': and no verdict in the note');
  // a click on a hidden number shows that one only
  if (ro.readRows.length) { ro.readRows[0].onPeek(); const again = pan.readouts(); ok(again.readRows[0].val !== '•••', p.key + ': a hidden number shows when clicked'); } }

// ---- the canvas gestures ----
const draw = (lab, r) => r.draw(fakeCanvas(), lab);
const drag = (lab, ptr, r, from, to) => { draw(lab, r); ptr.down(from); for (let i = 1; i <= 5; i++) ptr.move({ x: from.x + (to.x - from.x) * i / 5, y: from.y + (to.y - from.y) * i / 5 }); ptr.up(); draw(lab, r); };
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('spring'); lab.fit(); const r = new Renderer(), ptr = new Pointer(lab, r); draw(lab, r);
  const m = r.handles.find((h) => h.role === 'mass'), to = lab.view.toCanvas({ x: lab.lay.at.o1.x + 0.2, y: lab.lay.at.o1.y }); drag(lab, ptr, r, m, to);
  near(lab.setup.osc.parts[0].x0, 0.2, 0.002, 'dragging the mass sets where it is let go'); ok(lab.playing && lab.time === 0, 'letting go starts the clock from 0'); ok(lab.history.past.length === 1, 'one drag, one undo step');
  lab.undo(); near(lab.setup.osc.parts[0].x0, 0.12, 1e-12, 'undo puts it back'); }
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('bigswing'); lab.fit(); const r = new Renderer(), ptr = new Pointer(lab, r); draw(lab, r);
  const bob = r.handles.filter((h) => h.role === 'mass')[0], L0 = lab.lay.at.o1, to = lab.view.toCanvas({ x: L0.x + 1.2 * Math.sin(0.5), y: L0.y - 1.2 * Math.cos(0.5) }); drag(lab, ptr, r, bob, to); near(lab.setup.osc.parts[0].th0, 29, 1, 'dragging a bob sets the angle it is let go at (29°)'); }
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('travel'); lab.set('left', 'kind', 'hand'); lab.fit(); const r = new Renderer(), ptr = new Pointer(lab, r); draw(lab, r);
  const h = r.handles.find((q) => q.role === 'hand'); ok(!!h, 'the hand can be grabbed'); ptr.down(h); ok(lab.playing, 'grabbing the hand starts the clock');
  for (let i = 0; i < 20; i++) { ptr.move({ x: h.x, y: h.y - 40 * Math.sin(i / 3) }); lab.tick(1 / 30); } ptr.up(); for (let i = 0; i < 10; i++) lab.tick(1 / 30);
  let big = 0; for (let i = 0; i <= lab.world.N; i++) big = Math.max(big, Math.abs(lab.world.y(i))); ok(big > 0.01, 'shaking the hand sends waves down the string (' + (big * 100).toFixed(1) + ' cm)'); }
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('travel'); lab.fit(); const r = new Renderer(), ptr = new Pointer(lab, r); draw(lab, r);
  const mk = r.handles.find((q) => q.role === 'marker'); drag(lab, ptr, r, mk, lab.view.toCanvas({ x: 3, y: 0 })); near(lab.setup.string.marker, 3, 0.01, 'the pink dot slides along the string'); }
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('twosrc'); lab.fit(); const r = new Renderer(), ptr = new Pointer(lab, r); draw(lab, r);
  const P = r.handles.find((q) => q.role === 'detector'), to = lab.view.toCanvas({ x: 0.45, y: 0.083 }); drag(lab, ptr, r, P, to); const q = lab.world.paths(lab.setup.ripple.P.x, lab.setup.ripple.P.y);
  ok(Math.abs(q.q * 2 - Math.round(q.q * 2)) < 1e-6, 'with Snap on, P lands exactly on a bright or dark line (Δr/λ = ' + q.q.toFixed(4) + ')');
  lab.set('tank', 'snap', false); draw(lab, r); const P2 = r.handles.find((x) => x.role === 'detector'); drag(lab, ptr, r, P2, lab.view.toCanvas({ x: 0.401, y: 0.0731 })); near(lab.setup.ripple.P.x, 0.401, 0.002, 'Snap off: P goes exactly where it is dragged');
  const s1 = r.handles.find((x) => x.id === 's1'); drag(lab, ptr, r, s1, lab.view.toCanvas({ x: 0.08, y: 0.1 })); near(lab.setup.ripple.sources[0].y, 0.1, 0.003, 'a source can be dragged'); }
{ const lab = new Lab(); lab.view.resize(560, 400); lab.load('twosrc'); lab.fit(); lab.toggleRuler(); const r = new Renderer(), ptr = new Pointer(lab, r); draw(lab, r);
  const b = r.handles.find((h) => h.role === 'ruler-b'), a = lab.ruler.a; drag(lab, ptr, r, b, lab.view.toCanvas({ x: a.x + 0.1, y: a.y })); near(lab.rulerLength, 0.1, 0.002, 'the ruler measures true metres (10 cm)');
  ok(lab.history.past.length === 0, 'moving the ruler is not an undo step (it is not the set-up)'); }
{ const s = Setup.normalize({ scene: 'ripple', ripple: Setup.DEFAULT.ripple }), lab = TaskLink.apply(new Lab(), TaskLink.read('?task=1&lock=detector,sources&setup=' + Setup.encode(s))); lab.view.resize(560, 400); lab.fit();
  const r = new Renderer(), ptr = new Pointer(lab, r); draw(lab, r); const P = r.handles.find((q) => q.role === 'detector'), was = { ...lab.setup.ripple.P }; drag(lab, ptr, r, P, { x: P.x + 60, y: P.y + 30 });
  ok(lab.setup.ripple.P.x === was.x && lab.setup.ripple.P.y === was.y, 'a locked P does not move'); const s1 = r.handles.find((q) => q.id === 's1'); drag(lab, ptr, r, s1, { x: s1.x + 30, y: s1.y }); near(lab.setup.ripple.sources[0].x, 0.06, 0, 'locked sources do not move'); }
// the stopwatch reads the bench clock
{ const lab = new Lab(); lab.load('beats'); lab.watchToggle(); lab.play(); for (let i = 0; i < 30; i++) lab.tick(0.05); lab.watchToggle(); near(lab.watchTime, 1.5, 1e-9, 'the stopwatch reads the bench clock (1.5 s)'); lab.watchClear(); ok(lab.watchTime === 0, 'and clears');
  const t = new Lab(); t.load('openpipe'); t.watchToggle(); t.play(); for (let i = 0; i < 60; i++) t.tick(1 / 60); near(t.watchTime, 1 / 500, 1e-9, 'in slow motion it reads true time (1 s of screen at 1/500 = 2 ms)'); }
// going back in time
{ const lab = new Lab(); lab.load('travel'); lab.play(); for (let i = 0; i < 60; i++) lab.tick(1 / 20); const y = lab.world.yAt(1), tEnd = lab.time; near(tEnd, 3, lab.world.dt, 'the clock keeps true time over many frames'); lab.seek(1.2); near(lab.time, 1.2, lab.world.dt, 'drag back to 1.2 s'); lab.seek(tEnd); near(lab.world.yAt(1), y, 1e-12, 'and forward again: the same string'); }
// the open bench, without task=1: everything is there
{ const lab = TaskLink.apply(new Lab(), TaskLink.read('?preset=twosrc')), pan = new Panel(fakeApp(lab)), v = pan.all(); ok(v.showNav && !v.inTask && v.showRandom && v.menuItems.some((m) => m.label === 'Share link') && v.menuItems.some((m) => m.label === 'All sims'), 'the open bench has scenes, presets, Random problem, share and All sims');
  ok(v.menuItems.map((m) => m.label).join(',') === 'All sims,Info,Worked example,Share link,Submit bug', 'menu in the house order'); }
// Random problem: values hidden, a fresh set-up, Show solution brings them back
{ let n = 0; const rnd = () => ((n = (n * 9301 + 49297) % 233280) / 233280); for (const k of ['spring', 'travel', 'twosrc', 'openpipe', 'beats', 'doppler']) { const lab = new Lab(); lab.load(k); Panel.random(lab, rnd); ok(!lab.values && lab.hidden, k + ': random problem hides the values'); lab.hide(false); ok(lab.values, k + ': show solution brings them back'); } }
// the λ label never sits on the detector P on the semicircular screen (found 2026-12-07: it covered P in the semicircle preset)
for (const [W, H] of [[560, 400], [900, 520], [700, 450], [366, 290]]) for (const k of ['semicircle', 'newfringe']) for (const th of [-60, -25, 0, 25, 49, 80]) { const lab = new Lab(); lab.view.resize(W, H); lab.load(k); lab.edit((t) => { t.ripple.arc.th = th; }); lab.fit();
  const r = new Renderer(); r.draw(fakeCanvas(), lab); const P = r.handles.find((h) => h.id === 'P'), lam = r.boxes.find((b) => /^λ/.test(b.t || ''));
  ok(!lam || !(lam.x0 < P.x + 14 && lam.x1 > P.x - 14 && lam.y0 < P.y + 14 && lam.y1 > P.y - 14), `${k} ${W}×${H} P at ${th}°: the λ label is clear of P`); }
// the number box shows the preset's own value (found 2026-12-07: the standing-wave preset's 3.795 Hz read 3.8 in the box, 3.79 in the read-outs)
for (const p of PRESETS) { const lab = new Lab(); lab.load(p.key); for (const id of ids(lab)) { lab.select(id); const c = new Panel(fakeApp(lab)).card(); for (const f of c.fields) { const F = Object.values(L.FIELDS).flat().find((q) => q.label === f.label && q.tex === f.tex); if (!F) continue;
  near(Number(f.text), Number(f.value), 1e-9 * Math.max(1, Math.abs(Number(f.value))), p.key + ' ' + id + ' ' + (f.label || f.tex) + ': the box shows ' + f.text + ' for ' + f.value); } } }
{ ok(Panel.boxText(3.795, 2) === '3.795' && Panel.boxText(42.34567, 1) === '42.3' && Panel.boxText(12.000000000000002, 0) === '12' && Panel.boxText(3.795, 0) === '3.795', 'boxText: exact presets in full, dragged values to the step'); }
done('bench');
