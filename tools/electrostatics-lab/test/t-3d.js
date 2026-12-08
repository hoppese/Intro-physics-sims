// The 3D view: the physics off the page (z ≠ 0) by hand, the camera, dragging in 3D, the 2D ↔ 3D round trip,
// links and the state summary with z, true 3D field lines, and no label over another in the 3D view.
const L = require('./load.js'), { Scene, Part, Field, Workbench, PointerTool, Renderer3D, Panel, Lines3D, Cam, Summary, PRESETS, PHYS, V, ok, near, rel, done } = L;
const K = PHYS.K, cm = (x) => x / 100, nC = (q) => q * 1e-9;
const mk = (parts) => { const s = new Scene(); for (const p of parts) s.add(Part.from(p)); return s; };

// ---- the physics with z, by hand ----
{ const f = new Field(mk([{ k: 'charge', x: 0, y: 0, z: cm(3), q: nC(5) }])), E = f.E(cm(4), 0, undefined, 0), c = K * 5e-9 / 0.05 ** 3;
  rel(E.x, c * 0.04, 1e-12, 'a charge 3 cm above the page: Ex at (4, 0, 0) cm'); rel(E.z, -c * 0.03, 1e-12, 'Ez points down, away from it'); near(E.y, 0, 1e-9, 'Ey = 0');
  rel(f.V(cm(4), 0), K * 5e-9 / 0.05, 1e-12, 'V = q/(4πε₀ r) with r = 5 cm'); rel(f.V(0, 0, cm(-3)), K * 5e-9 / 0.06, 1e-12, 'and below the page'); }
{ const f = new Field(mk([{ k: 'charge', x: 0, y: 0, z: 0, q: nC(3) }, { k: 'charge', x: cm(3), y: cm(4), z: cm(12), q: nC(-2) }])), F = f.forceOn('q1').net, k = K * 6e-18 / 0.13 ** 3;
  rel(F.x, k * 0.03, 1e-12, 'force with z: x part'); rel(F.y, k * 0.04, 1e-12, 'y part'); rel(F.z, k * 0.12, 1e-12, 'z part (q1 is pulled up toward q2)'); rel(V.len(F), K * 6e-18 / 0.13 ** 2, 1e-12, 'size 1/(4πε₀)|q₁q₂|/r² with r = 13 cm');
  rel(f.energy().pairs, -K * 6e-18 / 0.13, 1e-12, 'U with z'); const F2 = f.forceOn('q2').net; near(F.x + F2.x + F.z + F2.z, 0, 1e-20, 'Newton 3 in 3D'); }
{ const parts = [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([x, y]) => ({ k: 'charge', x: cm(x), y: cm(y), z: 0, q: nC(3) })), f = new Field(mk(parts)), z = cm(5), E = f.E(0, 0, undefined, z), r2 = 2 * 0.04 ** 2 + z * z;
  rel(E.z, 4 * K * 3e-9 * z / r2 ** 1.5, 1e-12, 'above the centre of a square: Ez = 4 · q z /(4πε₀ r³)'); ok(Math.abs(E.x) < 1e-9 && Math.abs(E.y) < 1e-9, 'and the sideways parts cancel');
  const parts2 = f.contributions(0, 0, undefined, z); ok(parts2.length === 4 && parts2.every((c) => c.E.z > 0), 'each charge’s part has the same up part'); }
{ const f = new Field(mk([{ k: 'ring', x: 0, y: 0, ang: 0, R: cm(4), Q: nC(8) }])), E = f.E(cm(3), 0, undefined, 0); rel(E.x, K * 8e-9 * 0.03 / (0.0025) ** 1.5, 1e-9, 'the ring is still exact'); }
{ const f = new Field(mk([{ k: 'conductor', x: 0, y: 0, R: cm(4) }, { k: 'charge', x: cm(6), y: 0, z: cm(3), q: nC(5) }])); ok(f.E(0, 0, undefined, cm(2)).inMetal, 'a point inside the sphere above the page is in the metal');
  ok(!f.E(0, 0, undefined, cm(4.5)).inMetal, 'just above the sphere is not'); const F = f.forceOn('q1').net; ok(F.x < 0 && F.z < 0, 'a charge above and beside a neutral sphere is pulled toward it, in 3D'); }

// ---- the camera: a screen point back to the plane it came from ----
{ const b = new Workbench(); b.view.resize(560, 400); b.scene.opts.mode = '3d'; for (const [az, el] of [[-62, 28], [30, 60], [-90, 89.9], [150, 10]]) { Object.assign(b.scene.opts.cam, { az, el }); const cam = b.cam;
    for (const p of [{ x: 0.03, y: -0.02, z: 0 }, { x: -0.05, y: 0.04, z: 0.03 }]) { const s = cam.project(p), w = cam.onPlane(s.x, s.y, p.z); ok(w && V.dist(w, p) < 1e-9, 'camera (' + az + ', ' + el + '): back from the screen to the plane'); } }
  Object.assign(b.scene.opts.cam, Cam.PRESETS.above); const cam = b.cam, a = cam.project({ x: 0.05, y: 0, z: 0 }), c = cam.project({ x: 0, y: 0.05, z: 0 }), o = cam.project({ x: 0, y: 0, z: 0 });
  ok(a.x > o.x + 10 && Math.abs(a.y - o.y) < 1e-6 && c.y < o.y - 10, 'from above: x to the right, y up (the 2D picture)'); const t = cam.project({ x: 0, y: 0, z: 0.02 }); ok(t.d > o.d, 'and +z (out of the page) is toward the viewer'); }

// ---- 2D ↔ 3D keeps the scene; links carry z and the view; old links load ----
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('offpage'); ok(b.is3d, 'a 3D preset opens in 3D'); const parts = JSON.stringify(b.scene.toJSON().parts);
  b.setMode('2d'); ok(!b.is3d && JSON.stringify(b.scene.toJSON().parts) === parts, '3D → 2D keeps every part, z included'); b.setMode('3d'); ok(JSON.stringify(b.scene.toJSON().parts) === parts, 'and back');
  const s = Scene.decode(b.scene.encode()); ok(s.opts.mode === '3d' && s.get('q3').z === cm(3) && s.opts.cam.az === b.scene.opts.cam.az, 'a share link carries z and the view');
  const old = Scene.from({ v: 1, parts: [{ k: 'charge', id: 'q1', x: 0.01, y: 0.02, q: 1e-9 }, { k: 'volt', ax: 0, ay: 0, bx: 0.01, by: 0 }] }); ok(old.get('q1').z === 0 && old.volt.az === 0 && old.opts.mode === '2d', 'an old link (no z) loads, on the page, in 2D');
  const st = Summary.state(b); ok(st.view.mode === '3d' && st.parts.find((p) => p.id === 'q3').z === 0.03 && typeof st.derived.P.E.z === 'number' && typeof st.derived.P.E.elevation === 'number', 'the state summary has z, the view, and E’s z part');
  const b2 = new Workbench(); b2.loadPreset('dipole'); ok(!b2.is3d && Summary.state(b2).view.mode === '2d', 'the 2D presets stay 2D'); }
{ const b = new Workbench(); b.loadPreset('square3d'); const e = Summary.state(b).derived.P.E; ok(e.z > 0 && Math.abs(e.x) < 1e-6 * e.z && Math.abs(e.elevation - 90) < 1e-6, 'square3d: E at P straight up'); }

// ---- dragging in 3D: in the charge's own plane, and the z handle ----
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('offpage'); const t = new PointerTool(b), q = b.scene.get('q3'), z0 = q.z, cam = b.cam, s = cam.project(q.pos), to = cam.project({ x: q.x + 0.02, y: q.y - 0.01, z: q.z });
  t.down({ sx: s.x, sy: s.y }); for (let i = 1; i <= 6; i++) t.move({ sx: s.x + (to.x - s.x) * i / 6, sy: s.y + (to.y - s.y) * i / 6 }); t.up({ sx: to.x, sy: to.y });
  near(b.scene.get('q3').x, 0.02, 1e-9, '3D drag: x follows the pointer (in the charge’s own plane)'); near(b.scene.get('q3').y, 0.02, 1e-9, 'y too'); near(b.scene.get('q3').z, z0, 1e-12, 'and z stays');
  b.select('q3'); const h = L.Handles.of3(b.scene.get('q3'))[0], hs = b.cam.project(h.at); t.down({ sx: hs.x, sy: hs.y }); for (let i = 1; i <= 5; i++) t.move({ sx: hs.x, sy: hs.y - 8 * i }); t.up({ sx: hs.x, sy: hs.y - 40 });
  ok(b.scene.get('q3').z > z0 + 0.005, 'the gold handle lifts it (z ' + (z0 * 100) + ' → ' + (b.scene.get('q3').z * 100).toFixed(1) + ' cm)'); b.undo(); near(b.scene.get('q3').z, z0, 1e-12, 'undo puts it back');
  const az = b.scene.opts.cam.az; t.down({ sx: 540, sy: 380 }); t.move({ sx: 500, sy: 380 }); t.up({ sx: 500, sy: 380 }); ok(b.scene.opts.cam.az !== az, 'dragging empty space turns the view');
  const a = { bench: b, state: {}, renderer: new Renderer3D(), run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, typeField() {}, endField() {} }, panel = new Panel(a); b.select('q1');
  ok(panel.inspector().selFields.some((f) => f.label === 'z'), 'in 3D a charge’s card has a z box'); b.type('z', '-2'); near(b.scene.get('q1').z, -0.02, 1e-12, 'typing z'); }

// ---- true 3D field lines ----
{ const s = mk([{ k: 'charge', x: 0, y: 0, z: 0, q: nC(4) }]), r = Lines3D.run(new Field(s), s); ok(r.length === Lines3D.PER3 * 4, 'a lone 4 nC charge: ' + Lines3D.PER3 + ' lines per nC in space');
  const dirs = r.map((l) => V.unit(l[3])); const sum = dirs.reduce((a, d) => V.add(a, d), { x: 0, y: 0, z: 0 }); ok(V.len(sum) < 0.35, 'spread evenly over the sphere (their directions add to about zero)');
  const s2 = mk([{ k: 'charge', x: cm(-3), y: 0, z: 0, q: nC(4) }, { k: 'charge', x: cm(3), y: 0, z: 0, q: nC(-4) }]), r2 = Lines3D.run(new Field(s2), s2), q2 = s2.charges[1];
  ok(r2.filter((l) => V.dist(l[l.length - 1], q2.pos) < 1e-9 || V.dist(l[0], q2.pos) < 1e-9).length >= 8, 'a dipole: the − charge gets its lines'); }

// ---- the 3D view draws every preset, in every state; no label over another ----
const grad = { addColorStop() {} };
const fake = () => { let font = 13; return new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: String(str).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } }); };
for (const p of PRESETS) { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(p.key); b.setMode('3d'); const r = new Renderer3D(), t = new PointerTool(b); let fine = true;
  try { r.draw(fake(), b, t); for (const k of ['forces', 'tip', 'vectors', 'field', 'grid', 'lines', 'vmap', 'equip', 'axes', 'lines3d']) b.scene.opts[k] = true; b.touch(); r.draw(fake(), b, t); for (const part of b.scene.parts) { b.select(part.id); r.draw(fake(), b, t); } }
  catch (e) { fine = false; console.log(p.key, e.stack.split('\n').slice(0, 3).join(' | ')); } ok(fine, p.key + ': draws in 3D'); }
for (const [W, H] of [[560, 400], [900, 520], [360, 257]]) for (const key of ['offpage', 'dipole3d', 'square3d', 'sphere', 'plates']) for (const cp of ['home', 'alongY', 'above']) { const b = new Workbench(); b.view.resize(W, H); b.loadPreset(key); b.setMode('3d'); b.camPreset(cp); const r = new Renderer3D(), t = new PointerTool(b); let worst = '';
    const look = (what) => { r.draw(fake(), b, t); const B = r.boxes; for (let i = 0; i < B.length; i++) for (let j = Math.max(i + 1, r.reserved); j < B.length; j++) { const a = B[i], c = B[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what; } };
    look('as loaded'); for (const part of b.scene.parts) { b.select(part.id); look(part.kind + ' selected'); }
    ok(!worst, key + ' in 3D (' + cp + ') at ' + W + ' x ' + H + ': no label over another ' + worst); }
// ---- a drag above the horizon does not throw the charge behind the eye (bug 2026-12-07: at a low camera, zoomed out, the top of the
// canvas mapped to a point behind the camera, which then showed up below the canvas) ----
{ const L2 = require('./load.js'), v = new L2.View(); v.resize(560, 400); const c = new L2.Cam({ az: -62, el: 10, zoom: 0.3 }, v);
  let worst = 0; for (let sy = 400; sy >= -3000; sy -= 25) { const w = c.onPlane(280, sy, 0); if (w) worst = Math.max(worst, Math.abs(c.project(w).y - sy)); }
  ok(worst < 1, 'every point onPlane gives lies under the pointer (worst ' + worst.toFixed(1) + ' px)'); ok(c.onPlane(280, 0, 0) === null, 'above the horizon: no point'); }
done('t-3d');
