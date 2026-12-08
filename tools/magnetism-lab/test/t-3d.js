// The 3D view: the camera (a screen point back to its plane; from above = the 2D picture; +z toward the viewer),
// the 2D ↔ 3D round trip, links that carry the view, dragging in a part's own level and with the ↕ z handle, the
// right-hand-rule aid (its thumb is the cross product), every preset drawn in 3D with every layer, and no label over
// another in the 3D view.
const L = require('./load.js'), { Scene, Workbench, PointerTool, Renderer3D, Panel, Handles, Cam, Summary, PRESETS, RHR, V, ok, near, done } = L;
const grad = { addColorStop() {} };
const fake = () => { let font = 13; const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: String(str).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
  set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } }); return g; };
const app = (b) => ({ bench: b, state: {}, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, typeField() {}, endField() {} });

// ---- the camera ----
{ const b = new Workbench(); b.view.resize(560, 400); b.scene.opts.mode = '3d'; for (const [az, el] of [[-62, 28], [30, 60], [-90, 89.9], [150, 10]]) { Object.assign(b.scene.opts.cam, { az, el }); const cam = b.cam;
    for (const p of [{ x: 0.03, y: -0.02, z: 0 }, { x: -0.05, y: 0.04, z: 0.03 }]) { const s = cam.project(p), w = cam.onPlane(s.x, s.y, p.z); ok(w && V.dist(w, p) < 1e-9, 'camera (' + az + ', ' + el + '): back from the screen to the plane'); } }
  Object.assign(b.scene.opts.cam, Cam.PRESETS.above); const cam = b.cam, a = cam.project({ x: 0.05, y: 0, z: 0 }), c = cam.project({ x: 0, y: 0.05, z: 0 }), o = cam.project({ x: 0, y: 0, z: 0 });
  ok(a.x > o.x + 10 && Math.abs(a.y - o.y) < 1e-6 && c.y < o.y - 10, 'from above: x to the right, y up (the 2D picture)'); ok(cam.project({ x: 0, y: 0, z: 0.02 }).d > o.d, '+z (out of the page) is toward the viewer');
  Object.assign(b.scene.opts.cam, Cam.HOME); const h = b.cam; ok(h.project({ x: 0, y: 0, z: 0.05 }).y < h.project({ x: 0, y: 0, z: 0 }).y, 'at home, +z is up the screen'); }

// ---- 2D ↔ 3D keeps the scene; links carry the view; the summary says which ----
for (const p of PRESETS) { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(p.key); ok(b.is3d === (p.mode === '3d'), p.key + ' opens in ' + p.mode);
  const parts = JSON.stringify(b.scene.toJSON().parts); b.setMode(b.is3d ? '2d' : '3d'); b.setMode(b.is3d ? '2d' : '3d'); ok(JSON.stringify(b.scene.toJSON().parts) === parts && b.is3d === (p.mode === '3d'), p.key + ': 2D ↔ 3D and back keeps every part'); }
{ const b = new Workbench(); b.loadPreset('motor'); const s = Scene.decode(b.scene.encode()); ok(s.opts.mode === '3d' && s.opts.cam.az === -50 && s.opts.cam.el === 32, 'a share link carries the 3D view and camera');
  ok(Summary.state(b).view.mode === '3d', 'the state summary says 3D'); const old = Scene.from({ v: 1, parts: [{ k: 'wire', id: 'w1', x: 0.01, y: 0.02, I: 3 }] }); ok(old.opts.mode === '2d' && old.get('w1').z === 0 && old.get('w1').tilt === 90, 'a link without a view or z loads in 2D, on the page'); }

// ---- dragging in 3D: in the part's own level, and the ↕ handle ----
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('loop3d'); const t = new PointerTool(b), P = b.scene.probe; b.select(null); P.z = 0.02; b.touch(); const cam = b.cam, s = cam.project(P.pos), to = cam.project({ x: P.x + 0.02, y: P.y - 0.01, z: P.z });
  t.down({ sx: s.x, sy: s.y }); for (let i = 1; i <= 6; i++) t.move({ sx: s.x + (to.x - s.x) * i / 6, sy: s.y + (to.y - s.y) * i / 6 }); t.up({ sx: to.x, sy: to.y });
  near(b.scene.probe.x, 0.04, 1e-9, '3D drag: x follows the pointer in P’s own level'); near(b.scene.probe.y, 0.02, 1e-9, 'y too'); near(b.scene.probe.z, 0.02, 1e-12, 'and z stays');
  b.select('P'); const h = Handles.of3(b.scene.probe, b)[0], hs = b.cam.project(h.at); t.down({ sx: hs.x, sy: hs.y }); for (let i = 1; i <= 5; i++) t.move({ sx: hs.x, sy: hs.y - 8 * i }); t.up({ sx: hs.x, sy: hs.y - 40 }); ok(b.scene.probe.z > 0.03, 'the ↕ handle lifts P (z = ' + (b.scene.probe.z * 100).toFixed(1) + ' cm)');
  const z1 = b.scene.probe.z; b.undo(); near(b.scene.probe.z, 0.02, 1e-12, 'and undo puts it back'); void z1;
  const lp = b.scene.get('L1'); b.select('L1'); const lh = Handles.of3(lp, b)[0], ls = b.cam.project(lh.at); t.down({ sx: ls.x, sy: ls.y }); for (let i = 1; i <= 5; i++) t.move({ sx: ls.x, sy: ls.y + 6 * i }); t.up({ sx: ls.x, sy: ls.y + 30 }); ok(b.scene.get('L1').z < 0, 'a loop can be lowered below the page');
  const c = b.scene.opts.cam, az = c.az; t.down({ sx: 540, sy: 380 }); t.move({ sx: 500, sy: 380 }); t.up({ sx: 500, sy: 380 }); ok(c.az !== az, 'dragging empty space turns the camera'); }

// ---- the right-hand rule: the thumb is the cross product ----
for (const key of ['cyclotron', 'electron', 'wireforce', 'motor', 'helix']) { const b = new Workbench(); b.loadPreset(key); const it = RHR.of(b, b.forces()); ok(it && it.kind === 'cross', key + ': the right-hand aid is a cross product');
  const th = V.cross(it.a, it.b); ok(V.dot(V.unit(th), V.unit(it.c)) > 0.999, key + ': its thumb is a × b');
  const F = b.forces(), res = it.part.kind === 'particle' ? F.particles[0].F : it.part.kind === 'seg' ? F.segs[0].F : F.loops[0].tau; ok(V.dot(V.unit(res), V.unit(th)) * (it.part.qe < 0 ? -1 : 1) > 0.999, key + ': and the ' + (it.part.kind === 'loop' ? 'torque' : 'force') + ' points along it' + (it.part.qe < 0 ? ' reversed (q < 0)' : '')); }
{ const b = new Workbench(); b.loadPreset('wire'); const it = RHR.of(b, b.forces()); ok(it.kind === 'curl' && it.dir.z === 1 && it.sign === 1, 'wire: thumb along I (out of the page)');
  const B = b.field.B({ x: 0.03, y: 0, z: 0 }); ok(B.y > 0, 'and B to the wire’s right points up: counter-clockwise, as the curled fingers'); }

// ---- every preset drawn in 3D with every layer, each part selected ----
for (const p of PRESETS) { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(p.key); b.scene.opts.mode = '3d'; const t = new PointerTool(b), r = new Renderer3D(), panel = new Panel(app(b)); let fine = true;
  const check = (w) => { try { r.draw(fake(), b, t); panel.all(); } catch (e) { fine = false; console.log(p.key, w, e.stack.split('\n').slice(0, 3).join(' | ')); } };
  for (const all of [false, true]) { if (all) for (const k of Object.keys(Scene.LAYERS)) b.scene.opts[k] = true; b.touch(); check('layers'); for (const part of b.scene.parts) { b.select(part.id); check(part.kind); } b.select(null); }
  if (b.hasRun) { b.play(); for (let i = 0; i < 20; i++) b.tick(1 / 30); check('mid-run'); } ok(fine, p.key + ': the 3D view draws in every state'); }

// ---- no label over another in the 3D view ----
for (const [W, H] of [[560, 400], [900, 520], [360, 257]]) for (const p of PRESETS) { const b = new Workbench(); b.view.resize(W, H); b.loadPreset(p.key); b.scene.opts.mode = '3d'; const t = new PointerTool(b), r = new Renderer3D(); let worst = '';
  const look = (what) => { r.draw(fake(), b, t); const B = r.boxes, n0 = r.reserved; for (let i = 0; i < B.length; i++) for (let j = Math.max(i + 1, n0); j < B.length; j++) { const a = B[i], c = B[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what + ' (boxes ' + i + ', ' + j + ')'; } };
  for (const [az, el] of [[-62, 28], [20, 50]]) { Object.assign(b.scene.opts.cam, { az, el }); for (const ls of [{}, { field: true, tip: true, forces: true, rhr: true }]) { Object.assign(b.scene.opts, ls); b.touch(); look('cam ' + az + ',' + el + ' ' + Object.keys(ls).join('+')); for (const part of b.scene.parts) { b.select(part.id); look(part.kind); } b.select(null); } }
  ok(!worst, p.key + ' in 3D at ' + W + ' x ' + H + ': no label over another ' + worst); }

// a part flung far off in 3D (towards the horizon) was lost from the 3D view (found 2026-12-07): it now stays over the floor
{ const b = new Workbench(); b.view.resize(588, 420); b.loadPreset('loop3d'); const t = new PointerTool(b), cam = b.cam, p0 = cam.project(b.scene.get('P').pos), v = b.view.visible;
  t.down({ sx: p0.x, sy: p0.y }); t.move({ sx: p0.x + 40, sy: p0.y - 10 }); t.move({ sx: p0.x + 2000, sy: p0.y - 900 }); t.up({ sx: p0.x + 2000, sy: p0.y - 900 }); const P = b.scene.get('P');
  ok(P.x !== 0.02 && P.x >= v.x0 - 1e-9 && P.x <= v.x1 + 1e-9 && P.y >= v.y0 - 1e-9 && P.y <= v.y1 + 1e-9, '3D: P flung off the canvas stays over the drawn floor (' + P.x + ', ' + P.y + ')');
  const q = b.cam.project(P.pos); ok(q.x > -40 && q.x < 628 && q.y > -40 && q.y < 460, 'and is still (about) on the canvas');
  const p1 = b.cam.project(P.pos); t.down({ sx: p1.x, sy: p1.y, shift: true }); t.move({ sx: p1.x, sy: p1.y - 5 }); t.move({ sx: p1.x, sy: p1.y - 5000 }); t.up({ sx: p1.x, sy: p1.y - 5000 });
  ok(b.scene.get('P').z > 0 && b.scene.get('P').z <= Math.max(v.x1 - v.x0, v.y1 - v.y0) / 2 + 1e-9, 'Shift + drag far up: z is held to the size of the floor (' + b.scene.get('P').z + ')'); }
done('t-3d');
