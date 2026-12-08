// The Waves and Polarization canvases: every label clear of every other label and of the reserved corner, and on the
// canvas, for every preset at the usual sizes, with the layers on and off, values hidden, 2D and 3D, an element picked.
// Also: the 2D/3D switch round trip, and Values off leaving no computed number on the canvas.
const L = require('./load-modes.js'), { ok, done, Lab, TaskLink, Setup, MODE_PRESETS, WaveRenderer, PolRenderer, ModePanel, fakeCtx } = L;
const SIZES = [[560, 400], [900, 520], [700, 450], [366, 290]];
const clash = (r) => { const out = []; const all = r.placed; for (let i = 0; i < all.length; i++) { const a = all[i];
    if (a.x0 < 0 || a.y0 < 0 || a.x1 > r.w || a.y1 > r.h) out.push('off the canvas: "' + a.str + '"');
    for (const b of r.reserved) if (a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0) out.push('"' + a.str + '" on a reserved box');
    for (let j = i + 1; j < all.length; j++) { const b = all[j]; if (a.x0 < b.x1 - 0.5 && a.x1 > b.x0 + 0.5 && a.y0 < b.y1 - 0.5 && a.y1 > b.y0 + 0.5) out.push('"' + a.str + '" on "' + b.str + '"'); } } return out; };
const draw = (lab, w, h) => { const R = lab.mode === 'waves' ? new WaveRenderer() : new PolRenderer(), g = fakeCtx(); R.draw(g, lab, w, h); return { R, g }; };
let cases = 0;
for (const p of MODE_PRESETS) for (const [w, h] of SIZES) { const variants = p.mode === 'waves'
    ? [{}, { layers: ['orders', 'minima', 'envelope'] }, { layers: ['angles'] }, { values: false }, { layers: ['waves'] }]
    : [{}, { values: false }, { view: '3d' }, { view: '2d' }, { sel: true }, { components: false }];
  for (const v of variants) { const lab = new Lab().open(TaskLink.read('?preset=' + p.key)); if (v.values === false) lab.hide(true);
    for (const k of v.layers || []) lab.choose('layer', k); if (v.view) lab.setView(v.view); if (v.sel && lab.setup.pol.els[0]) lab.select(lab.setup.pol.els[0].id); if (v.components === false) lab.choose('layer', 'components');
    let res; try { res = draw(lab, w, h); } catch (e) { ok(false, p.key + ' ' + w + '×' + h + ' ' + JSON.stringify(v) + ': draw threw ' + e.stack); continue; }
    const bad = clash(res.R); cases++; ok(bad.length === 0, p.key + ' ' + w + '×' + h + ' ' + JSON.stringify(v) + ': ' + bad.slice(0, 3).join('; '));
    // text sizes: nothing under 10.5 px (CONVENTIONS)
    const small = res.g._t.filter((t) => { const m = /(\d+(?:\.\d+)?)px/.exec(t.font); return m && +m[1] < 10.5; }); ok(small.length === 0, p.key + ': no text under 10.5 px (' + (small[0] && small[0].t) + ')');
    if (v.values === false) { const leaked = res.g._t.filter((t) => /^(Δy|θ₂|θ) = |Brewster \d/.test(t.t)); ok(leaked.length === 0, p.key + ' values off: no computed number on the canvas (' + (leaked[0] && leaked[0].t) + ')'); } } }
ok(cases >= 200, 'checked ' + cases + ' pictures');

// the waves picture names what it should
{ const lab = new Lab().open(TaskLink.read('?preset=missing')), t = draw(lab, 560, 400).g._t.map((x) => x.t); ok(t.some((s) => /m = 4 missing/.test(s)), 'missing orders are named on the canvas'); ok(t.some((s) => /^Δy = 2\.66 mm$/.test(s)), 'and Δy = λL/d is marked');
  lab.hide(true); const t2 = draw(lab, 560, 400).g._t.map((x) => x.t); ok(t2.includes('Δy') && !t2.some((s) => /Δy =/.test(s)), 'values off: Δy without its value'); ok(t2.some((s) => /^A .* B .* B − A = /.test(s)), 'the cursors still read (a measurement)'); }
{ const lab = new Lab().open(TaskLink.read('?preset=eye')), t = draw(lab, 560, 400).g._t.map((x) => x.t); ok(t.includes('Just resolved'), 'the Rayleigh verdict is shown'); lab.hide(true); ok(!draw(lab, 560, 400).g._t.some((x) => /resolved/i.test(x.t)), 'and hidden with the values'); }
{ const lab = new Lab().open(TaskLink.read('?preset=twoslit')); lab.edit((s) => { s.waves.L = 0.02; s.waves.ap.a = 4e-4; s.waves.ap.d = 1e-3; }); ok(draw(lab, 560, 400).g._t.some((x) => /too close/.test(x.t)), 'a close screen is flagged on the canvas'); }
{ const lab = new Lab().open(TaskLink.read('?preset=three')), t = draw(lab, 560, 400).g._t.map((x) => x.t); ok(t.filter((s) => /^θ = 45°$/.test(s)).length === 2, 'the component pictures give θ for P2 and P3'); ok(['50%', '25%', '12.5%'].every((s) => t.includes(s)), 'the meters read 50%, 25%, 12.5%');
  lab.hide(true); const t2 = draw(lab, 560, 400).g._t.map((x) => x.t); ok(t2.filter((s) => s === 'θ').length === 2 && t2.includes('12.5%'), 'values off: θ unnamed, meters still read'); }
{ const lab = new Lab().open(TaskLink.read('?preset=three&hide=meters')), t = draw(lab, 560, 400).g._t.map((x) => x.t); ok(!t.some((s) => /%$/.test(s)), 'hide=meters takes the meters away'); }

// the 3D view: every element's disc and its axis, in depth order; turning the camera changes the picture, not the setup
{ const lab = new Lab().open(TaskLink.read('?preset=circular')); ok(lab.is3d, 'circular opens in 3D'); const before = JSON.stringify(lab.setup);
  const a = draw(lab, 560, 400).R; ok(a.hits.some((h) => h.id === 'p1'), 'the polarizer can be picked in 3D'); lab.cam.yaw += 40; draw(lab, 560, 400); ok(JSON.stringify(lab.setup) === before, 'turning the view changes nothing on the bench');
  // depth: a point nearer the camera has the larger d, and is drawn bigger
  const R = new PolRenderer(); R.begin(fakeCtx(), 560, 400); R.lab = lab; const P = R.cam(), near = P({ x: 0, y: 0, z: 3 }), far = P({ x: 0, y: 0, z: -3 }); ok(near.d > far.d && near.s > far.s, 'nearer is larger and later');
  // the picture is right-handed: x along the beam, y up, z = the 90° direction; looking toward the source (from +x), 90° is on the left
  const o = P({ x: 0, y: 0, z: 0 }), up = P({ x: 0, y: 1, z: 0 }); ok(up.y < o.y, 'up is up'); }
{ const lab = new Lab().open(TaskLink.read('?preset=three')), s0 = JSON.stringify(lab.setup.pol); lab.setView('3d'); ok(lab.is3d && lab.setup.pol.view === '3d', '2D → 3D'); const url = TaskLink.url(lab, false);
  const back = new Lab().open(TaskLink.read(url.slice(url.indexOf('?')))); ok(back.mode === 'pol' && back.is3d, 'the share link keeps 3D'); lab.setView('2d'); ok(JSON.stringify(lab.setup.pol) === s0, '3D → 2D: exactly as before');
  lab.undo(); ok(lab.setup.pol.view === '3d', 'the switch is an undo step'); lab.redo(); ok(lab.setup.pol.view === '2d', 'and redo'); }
{ const lab = new Lab().open(TaskLink.read('?task=1&lock=view&setup=' + Setup.encode(Setup.normalize({ mode: 'pol', pol: { view: '2d' } })))); ok(!lab.setView('3d') && !lab.is3d, 'lock=view keeps it 2D'); }

// the panel never throws and every row reads cleanly, in every preset, values on and off
for (const p of MODE_PRESETS) for (const hid of [false, true]) { const lab = new Lab().open(TaskLink.read('?preset=' + p.key)); if (hid) lab.hide(true); let v;
  try { v = new ModePanel({ lab, state: {}, run: (f) => () => f(), setState() {}, refresh() {} }).all({}); } catch (e) { ok(false, p.key + ': panel threw ' + e.message); continue; }
  ok(!/undefined|NaN/.test(JSON.stringify(v.readRows) + JSON.stringify(v.mfields.map((f) => [f.label, f.text, f.unit])) + v.presetNote), p.key + ': panel reads cleanly'); ok(v.readRows.length > 0 && v.readRows.length <= 8, p.key + ': a few read-outs (' + v.readRows.length + ')');
  if (hid) ok(v.readRows.every((r) => r.val === '•••'), p.key + ': values off hides every read-out'); ok(p.note.length > 20 && p.note.length < 170, p.key + ': one line on what to notice'); }
ok(MODE_PRESETS.filter((p) => p.mode === 'waves').length >= 10 && MODE_PRESETS.filter((p) => p.mode === 'pol').length >= 10, 'about ten presets per mode');
// ---- gestures (ModePointer), on a drawn canvas ----
{ const lab = new Lab().open(TaskLink.read('?preset=twoslit')), { R } = draw(lab, 560, 400), mp = new L.ModePointer(lab, { waves: R, pol: new PolRenderer() }), A0 = lab.cursors.A, X = R.X(A0), py = (R.lay.photo.y0 + R.lay.photo.y1) / 2;
  mp.down({ x: X, y: py }); mp.move({ x: X + 50, y: py }); mp.up(); ok(Math.abs(lab.cursors.A - R.Y(X + 50)) < 1e-12 && lab.cursors.A > A0, 'dragging cursor A moves it to the pointer (no snapping)');
  const c0 = lab.setup.waves.view.center; draw(lab, 560, 400); mp.down({ x: 300, y: py + 30 }); mp.move({ x: 250, y: py + 30 }); mp.up(); ok(lab.setup.waves.view.center > c0, 'dragging the screen slides along it');
  lab.undo(); ok(Math.abs(lab.setup.waves.view.center - c0) < 1e-12, 'and that is undone in one step');
  const r0 = lab.setup.waves.view.range; lab.zoomScreen(2, 0.005); ok(Math.abs(lab.setup.waves.view.range - r0 / 2) < 1e-12, 'zoom halves the range'); }
{ const lab = new Lab().open(TaskLink.read('?preset=three')), R = draw(lab, 560, 400).R, mp = new L.ModePointer(lab, { pol: R }), dial = R.hits.find((h) => h.id === 'p2:dial');
  mp.down({ x: dial.x, y: dial.y - 30 }); mp.move({ x: dial.x - 30, y: dial.y - 30 }); mp.up(); ok(Math.abs(lab.setup.pol.els[1].angle - 45) < 1e-9 && lab.sel === 'p2', 'dragging P2’s circle up-left sets 45°');
  mp.down({ x: dial.x, y: dial.y - 30 }); mp.move({ x: dial.x - 30, y: dial.y }); mp.up(); ok(Math.abs(lab.setup.pol.els[1].angle - 90) < 1e-9, 'and to the left, 90°'); ok(Math.abs(lab.pol.out) < 1e-12, 'P2 at 90° between 0° and 90°: dark'); }
{ const lab = new Lab().open(TaskLink.read('?preset=circular')), R = draw(lab, 560, 400).R, mp = new L.ModePointer(lab, { pol: R }), y0 = lab.cam.yaw;
  mp.down({ x: 40, y: 380 }); mp.move({ x: 140, y: 380 }); mp.up(); ok(lab.cam.yaw !== y0 && lab.setup.pol.els[0].angle === 70, 'dragging empty 3D space turns the view, not the polarizer'); }
{ const lab = new Lab().open(TaskLink.read('?preset=brewster')), R = draw(lab, 560, 400).R, mp = new L.ModePointer(lab, { pol: R }), ox = Math.round(560 * 0.3), oy = 200;
  mp.down({ x: ox - 100, y: oy - 100 }); mp.up(); ok(Math.abs(lab.setup.pol.reflect.theta - 45) < 1e-9, 'pointing the light 45° from the normal sets θ₁ = 45°'); }

// ---- A3 (2026-12-07): on the ray bench no label sits on another label, on an angle's arc label, or on the tool bar, at three sizes ----
{ const M = L, { PRESETS, Workbench, PointerTool, Renderer } = M;
  for (const [w, h] of [[360, 257], [560, 400], [700, 500]]) for (const p of PRESETS) for (const angles of [false, true]) { const b = new Workbench(); b.view.resize(w, h); b.loadPreset(p.key); if (angles && !b.scene.opts.angles) b.toggle('angles');
    const r = new Renderer(); r.tools = { x0: w - 266, y0: h - 46, x1: w, y1: h }; r.draw(M.fakeCtx(), b, new PointerTool(b)); const L = r.labels, t = r.tools, tag = p.key + ' ' + w + 'x' + h + (angles ? ' angles' : '');
    let clash = ''; for (let i = 0; i < L.length; i++) { for (let j = i + 1; j < L.length; j++) { const a = L[i], c = L[j]; if (a.x0 < c.x1 && a.x1 > c.x0 && a.y0 < c.y1 && a.y1 > c.y0) clash = a.str + ' on ' + c.str; }
      const a = L[i]; if (a.x0 < t.x1 && a.x1 > t.x0 && a.y0 < t.y1 && a.y1 > t.y0) clash = a.str + ' under the tool bar'; if (a.x0 < 0 || a.x1 > w || a.y0 < 0 || a.y1 > h) clash = a.str + ' off the canvas'; }
    ok(!clash, 'Rays labels are clear, ' + tag + (clash ? ': ' + clash : '')); } }

done('t-render');
