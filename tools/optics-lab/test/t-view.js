// Shift+drag pans the Polarization 3D view (Seth, 2026-12-07; as in Circular Motion): the level of the beam under the
// pointer stays under it; a plain drag still turns; ⤡ and a new preset take the pan away; a task's lock=view stops it; and
// it never touches the set-up, the summary, the share link or what has changed.
const L = require('./load-modes.js'), { ok, done, Lab, TaskLink, Setup, MODE_PRESETS, PolRenderer, ModePanel, ModePointer, fakeCtx } = L;
const rend = (lab, w = 560, h = 400) => { const R = new PolRenderer(); R.draw(fakeCtx(), lab, w, h); return R; };
const fakeApp = (lab) => ({ lab, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, copyShare() {}, submitBug() {} });
const POL3 = MODE_PRESETS.filter((p) => p.mode === 'pol' && (!p.pol || p.pol.scene !== 'reflect')).map((p) => p.key);
const D = [[60, -35], [-40, 50], [90, 10], [-25, -60]];

// ---- the maths: points on the beam's level move exactly with the pointer, from several angles ----
for (const key of POL3) for (const [yaw, pitch, zoom] of [[-50, 26, 1], [10, 60, 1.6], [-120, -20, 0.7], [-90, 5, 1]]) { const lab = new Lab().open(TaskLink.read('?preset=' + key + '&view=3d'));
  if (!lab.is3d) { ok(false, key + ' would not open in 3D'); continue; } lab.cam = { yaw, pitch, zoom }; let worst = 0;
  for (const [w, [dx, dy]] of [[{ x: -6, y: 0, z: 2 }, D[0]], [{ x: 8, y: 0, z: -3 }, D[1]], [{ x: 0, y: 0, z: 0 }, D[2]], [{ x: 3, y: 0, z: 5 }, D[3]]]) { const R = rend(lab), P = R.cam(), a = P(w);
    ok(lab.slide(R.slideBy(a.x, a.y, a.x + dx, a.y + dy)), key + ': a slide goes through'); const b = rend(lab).cam()(w); worst = Math.max(worst, Math.hypot(b.x - a.x - dx, b.y - a.y - dy)); }
  ok(worst < 1e-6, key + ' (' + yaw + ', ' + pitch + ', ×' + zoom + '): the beam level under the pointer moves with it (' + worst.toExponential(1) + ' px)'); }

// ---- the pointer: a plain drag turns, a Shift+drag pans; ⤡ and a new preset take the pan away; a pan has a limit ----
{ const lab = new Lab().open(TaskLink.read('?preset=circular')); const R = rend(lab), mp = new ModePointer(lab, { pol: R }); const yaw = lab.cam.yaw, far = { x: 20, y: 380 };
  ok(!(R.at && R.at(far)), 'nothing at the corner'); mp.down(far); mp.move({ x: 60, y: 350, shift: true }); mp.move({ x: 100, y: 330, shift: true }); mp.up();
  ok(lab.cam.yaw === yaw && Math.hypot(lab.pan3.x, lab.pan3.y, lab.pan3.z) > 0, 'Shift+drag pans and does not turn'); const pan = { ...lab.pan3 };
  mp.down(far); mp.move({ x: 60, y: 350 }); mp.up(); ok(lab.cam.yaw !== yaw && JSON.stringify(lab.pan3) === JSON.stringify(pan), 'a plain drag turns and does not pan');
  mp.down(far); mp.move({ x: 60, y: 350, shift: true }); const y1 = lab.cam.yaw; mp.move({ x: 90, y: 350 }); ok(Math.abs(lab.cam.yaw - y1 - 30 * 0.45) < 1e-9, 'letting go of Shift mid-drag turns on from there, without a jump'); mp.up();
  const u = new ModePanel(fakeApp(lab)).pol().zoomBtns.find((z) => z.label === '⤡'); ok(!!u, 'there is a ⤡ button'); u.onClick(); ok(lab.pan3.x === 0 && lab.pan3.y === 0 && lab.pan3.z === 0 && lab.cam.yaw === -50, '⤡ brings the view home');
  for (let i = 0; i < 300; i++) lab.slide({ x: 1, y: 1, z: 1 }); ok(Math.hypot(lab.pan3.x, lab.pan3.y, lab.pan3.z) <= 35 + 1e-9, 'a pan cannot lose the scene for good');
  lab.open(TaskLink.read('?preset=three&view=3d')); ok(lab.pan3.x === 0 && lab.pan3.y === 0 && lab.pan3.z === 0, 'a new preset starts unpanned');
  lab.setView('2d'); ok(!lab.slide({ x: 1, y: 0, z: 0 }), 'no pan in 2D'); }

// ---- lock=view stops it; the pan is not in the set-up, the summary, the share link or `changed` ----
{ const code = Setup.encode(Setup.normalize({ mode: 'pol', pol: { view: '3d' } }));
  const lab = new Lab().open(TaskLink.read('?task=1&lock=view&setup=' + code)); ok(lab.is3d, 'a lock=view task can open in 3D'); const R = rend(lab), mp = new ModePointer(lab, { pol: R });
  mp.down({ x: 20, y: 380 }); mp.move({ x: 90, y: 330, shift: true }); mp.up(); ok(lab.pan3.x === 0 && lab.pan3.y === 0 && lab.pan3.z === 0, 'lock=view: Shift+drag does nothing'); }
for (const q of ['?task=1&setup=' + Setup.encode(Setup.normalize({ mode: 'pol', pol: { view: '3d' } })), '?preset=circular', '?task=1&lock=p1&preset=three&view=3d']) {
  const lab = new Lab().open(TaskLink.read(q)); const sum = () => JSON.stringify(lab.summary()), a = sum(), url = TaskLink.url(lab), set = JSON.stringify(lab.setup);
  const R = rend(lab); lab.slide(R.slideBy(200, 200, 280, 150)); lab.slide(R.slideBy(100, 300, 60, 260)); ok(Math.hypot(lab.pan3.x, lab.pan3.y, lab.pan3.z) > 0, q + ': panned');
  ok(sum() === a && TaskLink.url(lab) === url && JSON.stringify(lab.setup) === set, q + ': the summary (and its changed), the share link and the set-up are as they were'); }

done('t-view');
