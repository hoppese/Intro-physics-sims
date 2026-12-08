// Shift+drag pans the 3D view (Seth, 2026-12-07; as in Circular Motion): the scene point under the pointer stays under it,
// a set view or ⟲ takes the pan away, a task's lock=view stops it, and it never touches the set-up, the summary, the share
// link or what has changed.
const L = require('./load.js'), { V3, Lab, Pointer, Renderer, Renderer3D, Panel, PRESETS, SCENE_KEYS, TaskLink, Camera, ok, done } = L;
const fakeApp = (lab) => ({ lab, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraph() {}, copyShare() {}, submitBug() {} });
const presets = []; for (const sc of SCENE_KEYS) for (const p of PRESETS[sc]) presets.push([sc, p.key]);
const DRAGS = [[280, 260, 340, 290], [400, 330, 360, 250], [150, 220, 200, 160], [280, 180, 230, 220]];

// ---- the pan maths: the point under the pointer moves exactly with it, in every preset and set view ----
for (const [sc, key] of presets) { const lab = new Lab(); lab.load(sc, key); lab.setDim(true); const cam = lab.cam; cam.resize(560, 400); let worst = 0, n = 0;
  for (const v of ['tilt', 'flat', 'edge']) { lab.camView(v);
    for (const [x0, y0, x1, y1] of DRAGS) { const w = V3.add(cam.eye, V3.mul(cam.ray(x0, y0), cam.depthAt(x0, y0))), a = cam.P(w); worst = Math.max(worst, Math.hypot(a.x - x0, a.y - y0));
      if (lab.slide(x0, y0, x1, y1)) n++; const b = cam.P(w); worst = Math.max(worst, Math.hypot(b.x - x1, b.y - y1)); }
    ok(cam.view === v, key + ' ' + v + ': panning keeps the set view\'s name (the angles are as they were)'); }
  ok(n === 12 && worst < 1e-6, key + ': the scene under the pointer moves with it (' + worst.toExponential(1) + ' px)'); }

// ---- a set view, ⟲ and a new preset take the pan away; framing keeps it; the pan has a limit; turning turns about it ----
{ const lab = new Lab(); lab.load('turntable', 'chair'); lab.setDim(true); const cam = lab.cam; cam.resize(560, 400); const home = cam.target;
  lab.slide(280, 200, 380, 240); ok(V3.len(cam.pan) > 0 && V3.len(V3.sub(cam.target, home)) > 0, 'Shift+drag moves the target');
  const t = cam.target; cam.orbit(40, 10); lab.bump(); ok(V3.len(V3.sub(cam.target, t)) < 1e-12, 'turning after a pan turns about the panned spot');
  lab.camView('flat'); ok(V3.len(cam.pan) === 0, 'a set view takes the pan away');
  lab.slide(280, 200, 330, 200); const pan = cam.pan; lab.fit3d(); ok(cam.view === 'flat' && V3.len(V3.sub(cam.pan, pan)) < 1e-12, 'framing the scene again keeps the pan');
  const reset = new Panel(fakeApp(lab)).canvas().viewBtns.find((b) => b.label === '⟲'); reset.onClick(); ok(V3.len(cam.pan) === 0 && cam.view === 'tilt', '⟲ brings the view home');
  for (let i = 0; i < 300; i++) lab.slide(280, 200, 560, 400); ok(V3.len(cam.pan) <= 2.5 * cam.size + 1e-9, 'a pan cannot lose the scene for good');
  lab.load('turntable', 'ringDrop'); ok(V3.len(cam.pan) === 0, 'a new preset starts unpanned');
  const flat = new Lab(); flat.load('turntable', 'chair'); flat.setDim(false); ok(!flat.slide(100, 100, 200, 200) && V3.len(flat.cam.pan) === 0, 'no 3D pan in the 2D view'); }

// ---- the pointer: a plain drag turns, a Shift+drag pans (and neither moves a part) ----
{ const lab = new Lab(); lab.load('beam', 'plank'); lab.setDim(true); lab.cam.resize(560, 400); const r3 = new Renderer3D(), g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * 7 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => ({ addColorStop() {} }) : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]) });
  r3.draw(g, lab); const pt = new Pointer(lab, new Renderer(), r3), setup = JSON.stringify(lab.setup), yaw = lab.cam.yaw;
  pt.down({ x: 300, y: 200 }, false); pt.move({ x: 340, y: 210 }, true); pt.move({ x: 380, y: 220 }, true); pt.up();
  ok(lab.cam.yaw === yaw && V3.len(lab.cam.pan) > 0, 'Shift+drag pans and does not turn'); const pan = lab.cam.pan;
  pt.down({ x: 300, y: 200 }, false); pt.move({ x: 340, y: 210 }, false); pt.move({ x: 380, y: 220 }, false); pt.up();
  ok(lab.cam.yaw !== yaw && V3.len(V3.sub(lab.cam.pan, pan)) < 1e-12, 'a plain drag turns and does not pan'); ok(JSON.stringify(lab.setup) === setup, 'neither moves a part'); }

// ---- lock=view stops the pan; the pan is not in the summary, the share link, the set-up or `changed` ----
{ const lab = TaskLink.apply(new Lab(), TaskLink.read('?task=1&view=3d&lock=view&preset=chair')); lab.cam.resize(560, 400); const before = JSON.stringify([lab.cam.target, lab.cam.yaw, lab.cam.pitch, lab.cam.zoom]);
  ok(!lab.slide(280, 200, 380, 260) && JSON.stringify([lab.cam.target, lab.cam.yaw, lab.cam.pitch, lab.cam.zoom]) === before, 'lock=view: Shift+drag does nothing');
  const pt = new Pointer(lab, new Renderer(), new Renderer3D()); pt.down({ x: 280, y: 200 }, false); pt.move({ x: 380, y: 260 }, true); pt.up(); ok(V3.len(lab.cam.pan) === 0, 'lock=view: not through the pointer either'); }
for (const q of ['?task=1&view=3d&lock=dimension&preset=chair', '?task=1&view=3d&preset=race', '?task=1&view=3d&preset=walkOut', '?view=3d&preset=whichWay']) {
  const lab = TaskLink.apply(new Lab(), TaskLink.read(q)); lab.cam.resize(560, 400); const sum = () => JSON.stringify(lab.summary()), a = sum(), url = TaskLink.url(lab, false), set = JSON.stringify(lab.setup);
  lab.slide(280, 200, 360, 240); lab.slide(100, 300, 50, 250); ok(V3.len(lab.cam.pan) > 0, q + ': panned');
  ok(sum() === a && TaskLink.url(lab, false) === url && JSON.stringify(lab.setup) === set, q + ': the summary, the share link and the set-up are as they were');
  ok(!lab.summary().changed || JSON.stringify(lab.summary().changed) === JSON.stringify(JSON.parse(a).changed), q + ': and so is what has changed');
  lab.play(); for (let i = 0; i < 20; i++) lab.tick(0.05); const mid = sum(); lab.slide(300, 300, 200, 300); ok(sum() === mid, q + ': panning mid-run leaves the summary alone'); }

done('view');
