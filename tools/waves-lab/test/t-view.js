// Shift+drag pans the ripple tank's 3D view (Seth, 2026-12-07; as in Circular Motion): the water under the pointer stays
// under it; a plain drag still turns; switching to 3D again or a new preset takes the pan away; a task's lock=view stops it;
// and it never touches the set-up, the summary, the share link or what has changed.
const L = require('./load.js'), { Lab, TaskLink, Pointer, Renderer, Ripple3D, PRESETS, ok, done } = L;
const open = (q) => { const lab = TaskLink.apply(new Lab(), TaskLink.read(q)); lab.view.resize(560, 400); return lab; };
const R3 = new Ripple3D(), len = (p) => Math.hypot(p.x, p.y, p.z);
const RIPPLE = PRESETS.filter((p) => p.scene === 'ripple').map((p) => p.key);

// ---- the maths: points on the water move exactly with the pointer, from several angles ----
for (const key of RIPPLE) for (const [yaw, pitch, zoom] of [[-32, 34, 1], [40, 70, 1.5], [-120, 12, 0.7], [180, 88, 1]]) { const lab = open('?preset=' + key + '&view=3d'); lab.cam = { yaw, pitch, zoom }; let worst = 0;
  for (const [w, dx, dy] of [[{ x: 0.1, y: 0.05, z: 0 }, 60, -35], [{ x: 0.3, y: -0.1, z: 0 }, -40, 50], [{ x: 0.2, y: 0, z: 0 }, 90, 10]]) { const a = R3.cam(lab)(w);
    ok(lab.slide(R3.slideBy(lab, a.x, a.y, a.x + dx, a.y + dy)), key + ': a slide goes through'); const b = R3.cam(lab)(w); worst = Math.max(worst, Math.hypot(b.x - a.x - dx, b.y - a.y - dy)); }
  ok(worst < 1e-6, key + ' (' + yaw + ', ' + pitch + ', ×' + zoom + '): the water under the pointer moves with it (' + worst.toExponential(1) + ' px)'); }

// ---- the pointer: a plain drag turns, a Shift+drag pans; back to 3D and a new preset take the pan away; a limit ----
{ const lab = open('?preset=twosrc&view=3d'), pt = new Pointer(lab, new Renderer()), yaw = lab.cam.yaw;
  pt.down({ x: 300, y: 200 }, false); pt.move({ x: 340, y: 180 }, true); pt.move({ x: 380, y: 160 }, true); pt.up(); ok(lab.cam.yaw === yaw && len(lab.pan3) > 0, 'Shift+drag pans and does not turn');
  const pan = { ...lab.pan3 }; pt.down({ x: 300, y: 200 }, false); pt.move({ x: 340, y: 210 }, false); pt.up(); ok(lab.cam.yaw !== yaw && JSON.stringify(lab.pan3) === JSON.stringify(pan), 'a plain drag turns and does not pan');
  lab.setDim(false); lab.setDim(true); ok(len(lab.pan3) === 0, 'going back to 3D brings the view home');
  for (let i = 0; i < 300; i++) lab.slide({ x: 0.05, y: 0.05, z: 0.01 }); ok(len(lab.pan3) <= 2.5 * Math.hypot(L.Setup.W, L.Setup.H) / 2 + 1e-12, 'a pan cannot lose the tank for good');
  lab.load('antiphase'); ok(len(lab.pan3) === 0, 'a new preset starts unpanned'); lab.setDim(false); ok(!lab.slide({ x: 0.1, y: 0, z: 0 }), 'no pan in 2D'); }

// ---- lock=view stops it; the pan is not in the set-up, the summary, the share link or `changed` ----
{ const lab = open('?task=1&preset=twosrc&view=3d&lock=view'); ok(lab.is3d, 'a lock=view task can be in 3D'); const pt = new Pointer(lab, new Renderer());
  pt.down({ x: 300, y: 200 }, false); pt.move({ x: 380, y: 160 }, true); pt.up(); ok(len(lab.pan3) === 0 && !lab.slide({ x: 0.1, y: 0, z: 0 }), 'lock=view: Shift+drag does nothing'); }
for (const q of ['?task=1&preset=twosrc&view=3d', '?preset=twoslit&view=3d', '?task=1&preset=antiphase&view=3d&lock=s1']) { const lab = open(q);
  const sum = () => JSON.stringify(lab.summary()), a = sum(), url = TaskLink.url(lab, false), set = JSON.stringify(lab.setup);
  lab.slide(R3.slideBy(lab, 200, 200, 280, 150)); lab.slide(R3.slideBy(lab, 100, 300, 60, 260)); ok(len(lab.pan3) > 0, q + ': panned');
  ok(sum() === a && TaskLink.url(lab, false) === url && JSON.stringify(lab.setup) === set, q + ': the summary (and its changed), the share link and the set-up are as they were');
  lab.play(); for (let i = 0; i < 10; i++) lab.tick(0.05); const mid = sum(); lab.slide(R3.slideBy(lab, 300, 300, 200, 300)); ok(sum() === mid, q + ': panning mid-run leaves the summary alone'); }

done('view');
