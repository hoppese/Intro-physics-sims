// Shift+drag on empty space pans the 3D view (Seth, 2026-12-07; as in Circular Motion): the page under the pointer stays
// under it; Shift+drag on a part keeps its own meaning; a set view or ⤡ takes the pan away, and so does a new bench; a
// task's lock=view stops it (two fingers too); and it never touches the scene, its set-up code, the share link, the
// summary or what has changed.
const L = require('./load.js'), { Scene, Workbench, PointerTool, Panel, Cam, Summary, ShareLink, Task, PRESETS, V, View, ok, done } = L;
const fakeApp = (b) => ({ bench: b, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, copyShare() {}, submitBug() {} });
const open3 = (key) => { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(key); return b; };
const DRAGS = [[280, 300, 340, 330], [400, 330, 360, 250], [150, 260, 200, 200], [300, 250, 250, 290]];
const KEYS = ['wire3d', 'segment', 'loop3d', 'charge', 'helix', 'motor'];

// ---- the maths: the page point under the pointer moves exactly with it, from every set view ----
for (const key of KEYS) for (const view of ['home', 'above', 'alongX', 'alongY', null]) { const b = open3(key); ok(b.is3d, key + ' opens in 3D'); if (view) b.camPreset(view); let worst = 0, n = 0, seen = 0;
  for (const [x0, y0, x1, y1] of DRAGS) { const cam = b.cam, w = cam.onPlane(x0, y0, 0); const on = w && Math.abs(cam.project(w).x - x0) < 1e-6 && cam.D / (cam.D - V.dot(V.sub(w, cam.c), cam.e)) > 0.25 && cam.D / (cam.D - V.dot(V.sub(w, cam.c), cam.e)) < 4;
    if (b.slide(x0, y0, x1, y1)) n++; if (!on) continue; seen++; const q = b.cam.project(w); worst = Math.max(worst, Math.hypot(q.x - x1, q.y - y1)); }
  ok(n === DRAGS.length && worst < 1e-6, key + ' ' + (view || 'preset view') + ': the page under the pointer moves with it (' + worst.toExponential(1) + ' px over ' + seen + ' drags)'); }
// edge-on, where the page is not under the pointer, the point the camera turns about moves with the pointer instead
{ const b = open3(KEYS[0]); b.camPreset('alongY'); const c0 = b.cam.project(b.cam.c); b.slide(c0.x, c0.y, c0.x + 50, c0.y - 30); const c1 = b.cam.project(V.sub(b.cam.c, b.pan3));
  ok(Math.hypot(c1.x - c0.x - 50, c1.y - c0.y + 30) < 1e-6, 'edge on: the middle of the scene moves with the pointer'); }

// ---- set views, ⤡, a new preset and the limit ----
{ const b = open3(KEYS[0]); const az = b.scene.opts.cam.az, el = b.scene.opts.cam.el; b.slide(280, 300, 380, 260); ok(V.len(b.pan3) > 0 && b.scene.opts.cam.az === az && b.scene.opts.cam.el === el, 'a pan moves the view and does not turn it');
  b.camPreset('above'); ok(V.len(b.pan3) === 0, 'a set view takes the pan away');
  b.slide(280, 300, 380, 260); const home = new Panel(fakeApp(b)).all ? null : null; void home; b.camPreset('home'); b.scene.opts.cam.zoom = 1; ok(V.len(b.pan3) === 0, '⤡ (the usual 3D view) takes it away');
  for (let i = 0; i < 300; i++) b.slide(280, 200, 560, 400); ok(V.len(b.pan3) <= 2.5 * View.SPAN / 2 + 1e-12, 'a pan cannot lose the scene for good');
  b.loadPreset(KEYS[1] || KEYS[0]); ok(V.len(b.pan3) === 0, 'a new preset starts unpanned');
  b.setMode('2d'); ok(!b.slide(100, 100, 200, 200), 'no 3D pan in the 2D view'); }

// ---- the pointer: a plain drag on empty space turns, a Shift+drag pans; Shift+drag on a part keeps its meaning ----
{ const b = open3(KEYS[0]), t = new PointerTool(b); const far = { sx: 6, sy: 6, coarse: false }; ok(!t.hit(6, 6, false), 'nothing at the corner');
  const az = b.scene.opts.cam.az, drag = (shift, from) => { t.down({ ...from, shift }); for (let i = 1; i <= 5; i++) t.move({ sx: from.sx + 12 * i, sy: from.sy + 7 * i, coarse: false, shift }); t.up({ sx: from.sx + 60, sy: from.sy + 35, coarse: false, shift }); };
  drag(true, far); ok(b.scene.opts.cam.az === az && V.len(b.pan3) > 0, 'Shift+drag on empty space pans, does not turn'); const pan = { ...b.pan3 };
  drag(false, far); ok(b.scene.opts.cam.az !== az && V.dist(b.pan3, pan) < 1e-15, 'a plain drag turns, does not pan');
  const id = 'P' || (b.scene.parts.find((p) => ['charge', 'probe', 'particle', 'wire', 'loop'].includes(p.kind)) || {}).id; const part = b.scene.get(id);
  if (part) { const s = b.cam.project(part.pos || part), z0 = part.z || 0, before = { ...b.pan3 }; drag(true, { sx: s.x, sy: s.y, coarse: false });
    ok(V.dist(b.pan3, before) < 1e-15 && (b.scene.get(id).z || 0) !== z0, 'Shift+drag on ' + id + ' still lifts it off the page (z ' + z0 + ' → ' + b.scene.get(id).z + '), no pan'); } else ok(false, 'a part to lift'); }

// ---- lock=view: no pan by Shift+drag or two fingers ----
{ const b = open3(KEYS[0]); const code = b.scene.encode(); const t2 = new Workbench(); t2.view.resize(560, 400); t2.applyTask(Task.read('?task=1&lock=view&setup=' + code)); ok(t2.is3d, 'a task with lock=view can be in 3D');
  ok(!t2.slide(280, 300, 380, 260) && V.len(t2.pan3) === 0, 'lock=view: slide is refused'); const t = new PointerTool(t2);
  t.down({ sx: 6, sy: 6, coarse: false, shift: true }); t.move({ sx: 80, sy: 60, coarse: false, shift: true }); t.up({ sx: 80, sy: 60, coarse: false, shift: true }); ok(V.len(t2.pan3) === 0, 'lock=view: Shift+drag does nothing');
  t.touchDown(1, { sx: 200, sy: 200, coarse: true }); t.touchDown(2, { sx: 300, sy: 200, coarse: true }); t.touchMove(1, { sx: 240, sy: 230, coarse: true }); t.touchMove(2, { sx: 340, sy: 230, coarse: true }); t.touchUp(1, {}); t.touchUp(2, {});
  ok(V.len(t2.pan3) === 0, 'lock=view: two fingers do nothing'); }
// ---- two fingers pan in 3D ----
{ const b = open3(KEYS[0]), t = new PointerTool(b); t.touchDown(1, { sx: 200, sy: 200, coarse: true }); t.touchDown(2, { sx: 300, sy: 200, coarse: true }); t.touchMove(1, { sx: 240, sy: 230, coarse: true }); t.touchMove(2, { sx: 340, sy: 230, coarse: true }); t.touchUp(1, {}); t.touchUp(2, {});
  ok(V.len(b.pan3) > 0, 'two fingers moved together pan the 3D view'); }

// ---- not in the scene, the set-up code, the share link, the summary or what has changed ----
for (const key of KEYS) { const b = open3(key); const code = b.scene.encode(), t = new Workbench(); t.view.resize(560, 400); t.applyTask(Task.read('?task=1&setup=' + code)); t.fit();
  const sum = () => JSON.stringify(Summary.state(t)), a = sum(), url = ShareLink.url(t.scene, true), enc = t.scene.encode();
  t.slide(280, 300, 360, 260); t.slide(100, 300, 50, 250); ok(V.len(t.pan3) > 0, key + ': panned');
  ok(sum() === a && ShareLink.url(t.scene, true) === url && t.scene.encode() === enc && Summary.state(t).changed.count === 0, key + ': the summary, the share link, the set-up and changed are as they were'); }

done('t-view');
