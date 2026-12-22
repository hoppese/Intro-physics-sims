// The view (Seth, 2026-12-07): Shift+drag slides the scene with the pointer; the cross-section can be dragged anywhere
// on the canvas and the labels and the note keep out of its way; the car scenes' 3D view shows the car the way the
// cross-section does (the centre on its left, heading into the screen); Follow keeps it so; no arrow runs off the canvas
// at t = 0; and none of this touches the physics, the task summary or what has changed.
const L = require('./load.js'), { V3, G, Sim, Camera, Renderer, Panel, SITUATIONS, TaskParams, TaskSetup, Task, BenchSummary, ok, near, done } = L;
let font = 12; const grad = { addColorStop() {} };
const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
  set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
const app = (sim) => ({ sim, state: {}, big: false, _cw: sim.cam.w, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, copyShare() {}, submitBug() {} });
const over = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5;
const r = new Renderer(), draw = (sim, W, H) => { sim.cam.resize(W, H); r.draw(g, sim, W, H); return r.boxes.slice(-r.labels.length); };
// (the canvas sizes: 1440x800 and 1512x828 windows, a 1000 px homework frame, a phone)
const SIZES = [[560, 411], [610, 447], [560, 411], [736, 540], [358, 263]];

// ---- panning: the scene point under the pointer stays under it ----
for (const key of Object.keys(SITUATIONS)) { const sim = new Sim(); sim.choose(key); const cam = sim.cam; cam.resize(600, 440); let worst = 0;
  for (const [x0, y0, x1, y1] of [[300, 300, 360, 330], [420, 380, 380, 300], [150, 260, 200, 200], [300, 220, 250, 260]]) {
    const zc = cam.depthAt(x0, y0), f = cam.focal, ray = V3.add(cam.fwd, V3.add(V3.mul(cam.right, (x0 - cam.w / 2) / f), V3.mul(cam.up, -(y0 - cam.h / 2) / f))), w = V3.add(cam.eye, V3.mul(ray, zc));
    const a = cam.P(w); worst = Math.max(worst, Math.hypot(a.x - x0, a.y - y0)); ok(sim.slide(x0, y0, x1, y1), key + ': a slide goes through');
    const b = cam.P(w); worst = Math.max(worst, Math.hypot(b.x - x1, b.y - y1)); }
  ok(worst < 1e-6, key + ': the scene under the pointer moves with it (' + worst.toExponential(1) + ' px)');
  ok(V3.len(cam.pan) > 0, key + ': the view has moved'); const s0 = JSON.stringify(sim.config());
  sim.view(cam.view || '3d'); ok(cam.atHome && JSON.stringify(sim.config()) === s0, key + ': a set view takes the pan away, the set-up as it was'); }
{ const sim = new Sim(); sim.choose('flat'); const cam = sim.cam; cam.resize(600, 440); for (let i = 0; i < 200; i++) sim.slide(300, 220, 600, 440);
  ok(V3.len(cam.pan) <= 2.5 * cam.size + 1e-9, 'a pan cannot lose the scene for good');
  const pan = cam.pan; sim.set('v', 20); ok(V3.len(V3.sub(cam.pan, pan)) < 1e-12, 'a change of setting keeps the pan'); sim.choose('banked'); ok(cam.atHome && cam.zoom === 1.3 && cam.pan.y === -0.3 * cam.size, 'a new situation starts at its own view (a curve: closer in, aimed toward the car)'); sim.choose('puck'); ok(V3.len(cam.pan) === 0 && cam.zoom === 1, 'and the other situations start unpanned, not zoomed'); }
// the pan turns with the view: orbiting after a pan keeps the picture's centre where it was moved to
{ const sim = new Sim(); sim.choose('puck'); const cam = sim.cam; cam.resize(600, 440); sim.slide(300, 220, 400, 220); const t = cam.target; sim.turn(40, 10); ok(V3.len(V3.sub(cam.target, t)) < 1e-12 && cam.view === null, 'turning after a pan turns about the panned spot'); }

// ---- lock=view stops turning, sliding and zooming; the inset still moves ----
{ const sim = new Sim(); sim.choose('orbit'); Task.start(sim, TaskParams.read('?task=1&setup=' + TaskSetup.encode({ s: 'flat', road: 'wet', mass: 1350, radius: 40, speed: 22 }) + '&lock=view,mass'));
  const cam = sim.cam; cam.resize(600, 440); const before = JSON.stringify([cam.yaw, cam.pitch, cam.zoom, cam.pan]);
  ok(!sim.slide(300, 300, 400, 300) && !sim.turn(50, 0) && !sim.zoom(1.5), 'lock=view: slide, turn and zoom are refused');
  sim.view('top'); sim.view('follow'); ok(JSON.stringify([cam.yaw, cam.pitch, cam.zoom, cam.pan]) === before && cam.view === '3d', 'lock=view: the view is as it was');
  sim.moveInset(300, 100, 600, 440); ok(cam.inset && cam.inset.x === 300, 'lock=view: the cross-section can still be moved out of the way'); }

// ---- the view is not part of the physics, the summary or `changed` ----
for (const [setup, lock] of [[{ s: 'flat', road: 'wet', mass: 1350, radius: 40, speed: 22 }, 'mass,radius,road'], [{ s: 'banked', road: 'icy', mass: 1200, radius: 60, bank: 5, speed: 18 }, 'mass,radius,speed,road']]) {
  const sim = new Sim(); sim.choose('orbit'); Task.start(sim, TaskParams.read('?task=1&setup=' + TaskSetup.encode(setup) + '&lock=' + lock)); sim.cam.resize(600, 440);
  const sum = () => JSON.stringify(BenchSummary.of(sim)), a = sum(), code = TaskSetup.of(sim);
  sim.slide(300, 300, 380, 260); sim.turn(30, -5); sim.zoom(1.3); sim.moveInset(200, 200, 600, 440); sim.view('follow'); sim.slide(100, 100, 50, 50); r.draw(g, sim, 600, 440);
  ok(sum() === a && TaskSetup.of(sim) === code && BenchSummary.of(sim).changed.count === 0, setup.s + ': panning, turning, zooming, Follow and moving the inset leave the summary, the set-up and `changed` alone');
  sim.play(); for (let i = 0; i < 90; i++) sim.tick(1 / 60); const mid = sum(); sim.slide(300, 300, 200, 300); r.draw(g, sim, 600, 440); ok(sum() === mid, setup.s + ': and so does panning mid-run'); }

// ---- the cross-section: at home top left; dragged, it stays wholly on the canvas and everything keeps out of it ----
for (const key of ['flat', 'banked']) for (const [W, H] of SIZES) { const sim = new Sim(); sim.choose(key); draw(sim, W, H); const home = r.inset;
  ok(home && home.x0 === 10 && home.y0 === 10, key + ' ' + W + 'x' + H + ': the cross-section starts top left');
  for (const [x, y] of [[-500, -500], [W * 2, H * 2], [W / 2, H / 3], [12, H - 100], [W - 200, 40]]) { sim.moveInset(x, y, W, H); const B = draw(sim, W, H), I = r.inset;
    ok(I.x0 >= 0 && I.y0 >= 0 && I.x1 <= W + 1e-9 && I.y1 <= H - (W < Renderer.NARROW ? 0 : 46) + 1e-9 && (!Renderer.TOOLS(W, H) || !over(I, Renderer.TOOLS(W, H))), key + ' ' + W + 'x' + H + ' at ' + [x, y] + ': the inset stays wholly on the canvas, above the buttons');
    if (W >= Renderer.NARROW) ok(B.every((b) => !over(b, I)), key + ' ' + W + 'x' + H + ' at ' + [Math.round(x), Math.round(y)] + ': no label under the inset'); }
  sim.moveInset(W / 2, 20, W, H); const at = { ...sim.cam.inset }; sim.set('v', sim.sit.vals.v + 1); sim.play(); for (let i = 0; i < 30; i++) sim.tick(1 / 60); draw(sim, W, H);
  ok(r.inset.x0 === at.x && r.inset.y0 === at.y, key + ' ' + W + 'x' + H + ': the inset keeps its place through a change and a run');
  draw(sim, Math.round(W * 0.6), Math.round(H * 0.6)); ok(r.inset.x1 <= Math.round(W * 0.6) && r.inset.y1 <= Math.round(H * 0.6), key + ' ' + W + 'x' + H + ': on a smaller canvas it is kept inside');
  sim.view('follow'); draw(sim, W, H); ok(r.inset.x0 !== 10, key + ' ' + W + 'x' + H + ': Follow leaves it where it is');
  sim.view('3d'); draw(sim, W, H); ok(r.inset.x0 === 10 && r.inset.y0 === 10, key + ' ' + W + 'x' + H + ': a set view puts it home'); }
{ const sim = new Sim(); sim.choose('flat'); sim.moveInset(300, 50, 600, 440); sim.setRoad('icy'); ok(sim.cam.inset && sim.cam.inset.x === 300, 'a new road keeps the inset where it is');
  sim.choose('banked'); ok(sim.cam.inset === null, 'a new situation puts it home'); }
// the note (a skid, a slide) keeps out of the inset wherever it is
for (const [key, setup] of [['flat', (s) => s.set('v', 30)], ['banked', (s) => { s.setRoad('icy'); s.set('bank', 5); }]]) for (const [W, H] of SIZES.filter(([w]) => w >= Renderer.NARROW))
  for (const at of [null, [W - 260, 10], [W / 2 - 100, 10], [10, H - 250]]) { const sim = new Sim(); sim.choose(key); setup(sim); if (at) sim.moveInset(at[0], at[1], W, H); draw(sim, W, H); const note = r.status(sim.sit, true);
    ok(note && !over(note, r.inset) && note.x1 <= W && note.y1 < H - 46, key + ' ' + W + 'x' + H + ' inset at ' + (at ? at.map(Math.round) : 'home') + ': the note keeps out of the cross-section'); }

// ---- the car scenes' 3D view agrees with the cross-section: the centre on the car's left, the car heading in ----
for (const key of ['flat', 'banked']) for (const [W, H] of SIZES) { const sim = new Sim(); sim.choose(key); const cam = sim.cam; cam.resize(W, H); const n = sim.sit.now(), P = cam.P, c = P(n.p);
  const scr = (u) => { const q = P(V3.add(n.p, V3.mul(u, 5))); return { x: q.x - c.x, y: q.y - c.y }; }, toC = scr(n.rhat), up = scr(V3.Z), fs = n.forces.find((f) => f.kind === 'static');
  ok(P(n.c).x < c.x && toC.x < 0 && Math.abs(toC.x) > 2 * Math.abs(toC.y), key + ' ' + W + 'x' + H + ': the centre is to the car\'s left on screen');
  ok(V3.dot(V3.unit(n.v), cam.fwd) > 0.75, key + ' ' + W + 'x' + H + ': the car is heading away, into the screen');
  ok(up.y < 0 && Math.abs(up.x) < 0.25 * Math.abs(up.y), key + ' ' + W + 'x' + H + ': up is up (F_N up, F_G down)');
  if (key === 'flat') ok(scr(fs.F).x < 0, 'flat ' + W + 'x' + H + ': f_s points left, as in the cross-section');
  // Follow keeps it so as the car goes round
  sim.view('follow'); sim.play(); let fine = true; for (let i = 0; i < 300; i++) { sim.tick(1 / 30); if (i % 30) continue; sim.aim(); const m = sim.sit.now(), q = cam.P(m.p), cc = cam.P(V3.add(m.p, V3.mul(m.rhat, 5)));
    if (!(cc.x < q.x && V3.dot(V3.unit(m.v), cam.fwd) > 0.75 && Math.abs(q.x - c.x) < 1 && Math.abs(q.y - c.y) < 1)) fine = false; }
  ok(fine && cam.view === 'follow', key + ' ' + W + 'x' + H + ': Follow keeps the car where it started on screen, the centre on its left'); }
{ const sim = new Sim(); sim.choose('flat'); sim.view('follow'); sim.turn(10, 0); ok(sim.cam.view === null, 'turning by hand leaves Follow'); sim.view('follow'); sim.choose('puck'); sim.view('follow'); ok(sim.cam.view === '3d', 'Follow is only for the car scenes');
  const btns = (w) => { const s = new Sim(); s.choose('banked'); return new Panel({ ...app(s), _cw: w }).canvas().viewBtns.map((b) => b.label).join(); };
  ok(btns(600) === '3D,Top,Side,Follow' && btns(360) === '3D,Top,Side', 'Follow is a button on a curve (not on a phone, where the bar has no room)');
  const p = new Sim(); p.choose('puck'); ok(new Panel(app(p)).canvas().viewBtns.length === 3, 'and not elsewhere'); }

// ---- at t = 0 every arrow's tip is on the canvas, clear of the clock and view bars, in each situation's own view ----
for (const key of Object.keys(SITUATIONS)) for (const variant of (SITUATIONS[key].VARIANTS || [[null]]).map((x) => x[0])) for (const [W, H] of SIZES.slice(0, 4)) {
  const sim = new Sim(); sim.choose(key); if (variant) sim.setVariant(variant); draw(sim, W, H); const bad = r.labels.filter((l) => l.line && !(l.line[2] >= 4 && l.line[2] <= W - 4 && l.line[3] >= 4 && l.line[3] <= H - 46));
  ok(!bad.length, key + (variant ? '/' + variant : '') + ' ' + W + 'x' + H + ': every arrow ends on the canvas above the bars' + (bad.length ? ' (' + bad.map((l) => l.runs[0].t + (l.runs[1] ? l.runs[1].t : '') + ' at ' + l.line.slice(2).map(Math.round)).join('; ') + ')' : '')); }

done('view');
