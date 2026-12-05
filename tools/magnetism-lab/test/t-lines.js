// Field lines: closed lines close; no line starts or ends in empty space (it closes, leaves the view, or turns out of
// the page where the in-page field really vanishes); round a lone wire they are circles; symmetric set-ups give
// symmetric pictures; sparse true 3D lines close round wires and through loops, solenoids and magnets; and it is quick.
const L = require('./load.js'), { Workbench, FieldLines, Lines3D, PRESETS, V, ok, near, done } = L;
const W = 588, H = 420;
const run = (key, mod) => { const b = new Workbench(); b.view.resize(W, H); b.loadPreset(key); if (mod) mod(b); const v = b.view, t0 = Date.now(), fl = new FieldLines(b.field, b.scene, v.visible, v.px, {}).run(); return { b, fl, ms: Date.now() - t0 }; };
const inPlane = (b, x, y) => { const B = b.field.B({ x, y, z: b.scene.opts.sliceZ || 0 }); return [Math.hypot(B.x, B.y), V.len(B)]; };
// every line: where it stops, and why
const ends = (b, fl, key) => { let bad = '', n = 0; const box = fl.box, edge = (x, y) => x <= box.x0 + 1e-9 || x >= box.x1 - 1e-9 || y <= box.y0 + 1e-9 || y >= box.y1 - 1e-9 || x < box.x0 + (box.x1 - box.x0) * 0.02 || x > box.x1 - (box.x1 - box.x0) * 0.02 || y < box.y0 + (box.y1 - box.y0) * 0.02 || y > box.y1 - (box.y1 - box.y0) * 0.02;
  for (const ln of fl.lines) { const p = ln.pts, k = p.length;
    if (ln.closed) { n++; if (Math.hypot(p[0] - p[k - 2], p[1] - p[k - 1]) > 1e-12) bad = bad || 'a closed line whose ends differ'; continue; }
    for (const [x, y, e] of [[p[0], p[1], ln.start], [p[k - 2], p[k - 1], ln.end]]) {
      if (e.type === 'out') { if (!edge(x, y)) bad = bad || 'a line marked out ends inside the view at (' + x.toFixed(3) + ', ' + y.toFixed(3) + ')'; }
      else if (e.type === 'page') { const [ip, all] = inPlane(b, x, y); if (!(ip < 0.05 * all)) bad = bad || 'a line ends where B still lies in the page (' + (ip / all).toFixed(3) + ')'; }
      else bad = bad || 'a line ends in empty space (' + e.type + ') at (' + x.toFixed(3) + ', ' + y.toFixed(3) + ')'; } }
  ok(!bad, key + ': every line closes, leaves the view or turns out of the page ' + bad); return n; };

for (const p of PRESETS) { const { b, fl, ms } = run(p.key); if (!b.scene.opts.lines && b.scene.opts.mode === '3d') b.scene.opts.lines = true; ends(b, fl, p.key); ok(ms < 900, p.key + ': lines in ' + ms + ' ms (node)'); }
// a lone wire: circles, closed, the same radius all the way round
{ const { b, fl } = run('wire'), c = { x: 0, y: 0 }; let worst = 0, closed = 0; for (const ln of fl.lines) { if (!ln.closed) continue; closed++; const p = ln.pts, r0 = Math.hypot(p[0] - c.x, p[1] - c.y); for (let i = 0; i < p.length; i += 2) worst = Math.max(worst, Math.abs(Math.hypot(p[i] - c.x, p[i + 1] - c.y) / r0 - 1)); }
  ok(closed >= 5, 'a lone wire: at least five closed circles (' + closed + ')'); ok(worst < 2e-3, 'each one a true circle (radius steady to ' + (worst * 100).toFixed(3) + '%)');
  const radii = fl.lines.filter((l) => l.closed).map((l) => Math.hypot(l.pts[0], l.pts[1])).sort((a, b) => a - b); let grow = true; for (let i = 2; i < radii.length; i++) if (radii[i] - radii[i - 1] < (radii[i - 1] - radii[i - 2]) * 0.8) grow = false; ok(grow, 'and they spread out further from the wire (where B is weaker)'); void b; }
// symmetric set-ups give symmetric pictures
for (const key of ['solenoid', 'magnet', 'loop']) { const { b, fl } = run(key, (b) => { b.scene.parts = b.scene.parts.filter((p) => p.kind !== 'probe'); b.fit(); b.touch(); }); let up = 0, down = 0, through = 0; const R = b.scene.parts[0].R;
  for (const ln of fl.lines) { let mx = -Infinity, mn = Infinity, thr = false; const p = ln.pts; for (let i = 1; i < p.length; i += 2) { mx = Math.max(mx, p[i]); mn = Math.min(mn, p[i]); if (i > 1 && (p[i - 1] > 0) !== (p[i - 3] > 0) && Math.abs(p[i]) < R * 0.97) thr = true; }
    if (thr) through++; if (mn > 1e-4) up++; else if (mx < -1e-4) down++; }
  ok(Math.abs(up - down) <= 1, key + ': as many lines above the axis as below (' + up + ', ' + down + ')'); ok(through >= 2, key + ': lines run through the inside (' + through + ')'); }
// a line through a loop, solenoid or magnet runs the right way: along m inside
{ const { b, fl } = run('solenoid'); const c = fl.lines.find((l) => l.pts.some((v, i) => i % 2 === 1 && Math.abs(v) < 0.004 && Math.abs(l.pts[i - 1]) < 0.05)); ok(!!c, 'solenoid: a line runs along the inside');
  if (c) { const i = c.pts.findIndex((v, k) => k % 2 === 0 && Math.abs(v) < 0.05 && Math.abs(c.pts[k + 1]) < 0.004), dx = c.pts[i + 2] - c.pts[i]; ok(dx > 0, 'and it is listed in the direction of B (+x inside, as m)'); } void b; }
// out-of-page: a wire in the page gives no lines in its own slice (B there is all ⊙ / ⊗)
{ const { fl } = run('wire3d', (b) => { b.scene.parts = b.scene.parts.filter((p) => p.kind === 'wire'); b.touch(); }); ok(fl.lines.length === 0, 'a wire lying in the page: no lines in the page itself (B is all ⊙ / ⊗ there)'); }
// moving the slice off the page still gives clean lines
{ const { b, fl } = run('loop', (b) => { b.scene.opts.sliceZ = 0.015; b.touch(); }); ends(b, fl, 'loop, sliced 1.5 cm above its middle'); ok(fl.lines.length > 4, 'and there are lines (' + fl.lines.length + ')'); }
// density: more / fewer
{ const n = (d) => run('twowires', (b) => { b.scene.opts.density = d; b.touch(); }).fl.lines.length; const a = n(0.5), c = n(1), e = n(2); ok(a < c && c < e, 'Lines: fewer < normal < more (' + [a, c, e].join(' < ') + ')'); }

// ---- true 3D lines ----
for (const key of ['wire3d', 'loop3d', 'segment', 'charge', 'solenoid', 'magnet']) { const b = new Workbench(); b.view.resize(W, H); b.loadPreset(key); const vis = b.view.visible, R = Math.max(vis.x1 - vis.x0, vis.y1 - vis.y0) / 2, centre = { x: (vis.x0 + vis.x1) / 2, y: (vis.y0 + vis.y1) / 2, z: 0 }, t0 = Date.now();
  const ls = Lines3D.run(b.field, b.scene, centre, R), ms = Date.now() - t0, closed = ls.filter((l) => l.closed).length; let gap = 0; for (const l of ls) if (l.closed) gap = Math.max(gap, V.dist(l.pts[0], l.pts[l.pts.length - 1]));
  ok(ls.length >= 4 && ls.length <= 40, key + ': a sparse set of 3D lines (' + ls.length + ')'); ok(closed >= ls.length * 0.6, key + ': most of them close on themselves (' + closed + ' of ' + ls.length + ')'); ok(gap === 0, key + ': a closed 3D line ends where it began');
  const open = ls.filter((l) => !l.closed); let inside = 0; for (const l of open) for (const p of [l.pts[0], l.pts[l.pts.length - 1]]) if (Math.max(Math.abs(p.x - centre.x), Math.abs(p.y - centre.y), Math.abs(p.z)) < R * 1.5) inside++;
  ok(inside === 0, key + ': the others run out of the box at both ends (' + inside + ' end inside)'); ok(ms < 1500, key + ': 3D lines in ' + ms + ' ms (node)'); }
done('t-lines');
