// The 3D view: the toggle keeps the scene, share links and tasks carry the view, every preset draws in every camera
// view, no label is written over another in 3D, the vectors point the way the physics says on screen, and the pointer orbits.
const L = require('./load.js'), { V3, Lab, Renderer3D, Panel, Pointer, Renderer, PRESETS, SCENE_KEYS, Setup, TaskLink, Camera, ok, near, done } = L;
const grad = { addColorStop() {} };
const fake = () => new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * 7 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
const fakeApp = (lab) => ({ lab, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraph() {}, copyShare() {}, submitBug() {} });
const presets = []; for (const sc of SCENE_KEYS) for (const p of PRESETS[sc]) presets.push([sc, p.key]);
const VECTOR_PRESETS = ['whichWay', 'speedSlow', 'lStays', 'alongR', 'tilted'];

// ---- the toggle keeps the scene; links and tasks carry the view; old links open in 2D ----
{ const lab = new Lab(); lab.load('turntable', 'ringDrop'); lab.setField(null, 'omega0', 2.5); lab.play(); lab.tick(0.5); const before = JSON.stringify(lab.setup), t = lab.time;
  ok(lab.setDim(true) && lab.is3d, '2D → 3D'); ok(JSON.stringify(lab.setup) === before && lab.time === t, 'the set-up and the clock are untouched'); ok(lab.summary().view === '3d' && !!lab.summary().camera, 'the summary says 3D, with the camera');
  lab.setDim(false); ok(!lab.is3d && JSON.stringify(lab.setup) === before && lab.time === t, '3D → 2D: the same bench'); ok(lab.summary().view === '2d' && !('camera' in lab.summary()), 'and the summary says 2D');
  lab.setDim(true); lab.camView('edge'); const url = TaskLink.url(lab, false), back = TaskLink.apply(new Lab(), TaskLink.read(url.slice(url.indexOf('?'))));
  ok(/view=3d/.test(url) && back.is3d && back.cam.view === 'edge' && JSON.stringify(back.setup.parts) === JSON.stringify(lab.setup.parts), 'a share link opens the same bench in 3D, from the same side');
  lab.cam.orbit(40, -10); const u2 = TaskLink.url(lab, false), b2 = TaskLink.apply(new Lab(), TaskLink.read(u2.slice(u2.indexOf('?')))); near(b2.cam.yaw, Math.round(lab.cam.yaw), 0, 'an orbited camera travels as yaw,pitch'); near(b2.cam.pitch, Math.round(lab.cam.pitch), 0, 'pitch');
  const old = TaskLink.apply(new Lab(), TaskLink.read('?lab=' + Setup.encode(lab.setup))); ok(!old.is3d, 'a link without view= opens in 2D, as before');
  const p3 = new Lab(); p3.load('turntable', 'whichWay'); ok(p3.is3d && p3.show.cross, 'a vector preset opens in 3D with r × F on'); p3.load('turntable', 'chair'); ok(p3.is3d, 'and the next preset stays in 3D');
  const tk = TaskLink.apply(new Lab(), TaskLink.read('?task=1&view=3d&lock=dimension&preset=chair')); ok(tk.is3d && !tk.setDim(false) && tk.is3d, 'a task can open in 3D and lock the toggle');
  const pan = new Panel(fakeApp(tk)); ok(pan.canvas().dimBtns.length === 0 && pan.canvas().camBtns.length === 3, 'locked: no 2D/3D buttons, the camera views stay');
  const vw = TaskLink.apply(new Lab(), TaskLink.read('?view=3d&lock=view&preset=chair')); ok(!vw.camView('flat') && vw.cam.view === 'tilt', 'lock=view keeps the camera where it is'); }

// ---- every preset draws in 3D from every set view, before, during and after a run, with every part picked ----
for (const [sc, key] of presets) { const lab = new Lab(); lab.load(sc, key); lab.setDim(true); lab.cam.resize(560, 400); const r = new Renderer3D(), g = fake(), pan = new Panel(fakeApp(lab)); let fine = true;
  const look = (what) => { try { r.draw(g, lab); pan.all(); } catch (e) { fine = false; console.log(key, what, e.stack.split('\n').slice(0, 3).join(' | ')); } };
  for (const v of ['tilt', 'flat', 'edge']) { lab.camView(v); look(v); for (const p of lab.setup.parts) { lab.select(p.id); look(v + ' ' + p.kind); } lab.select('scene'); look('scene'); lab.select(null); }
  lab.show.cross = true; look('cross'); lab.hide(true); look('hidden'); lab.hide(false); lab.play(); for (let i = 0; i < 30; i++) lab.tick(1 / 10); look('running'); for (let i = 0; i < 600 && lab.playing; i++) lab.tick(1 / 10); look('ended');
  ok(fine, key + ': draws in 3D in every state'); ok(r.hits.length > 0, key + ': something to pick in 3D'); }

// ---- no label over another (or over the corner controls), in 3D, at the usual canvas sizes and camera views ----
{ let font = 13; const gm = new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: String(str).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
    set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
  const list = [...VECTOR_PRESETS.map((k) => ['turntable', k]), ['turntable', 'chair'], ['turntable', 'ringDrop'], ['ramp', 'race'], ['beam', 'plank'], ['beam', 'walkOut']];
  for (const [W, H, Z] of [[560, 400, 1], [900, 520, 1], [700, 450, 0.6], [700, 450, 1.6]]) for (const [sc, key] of list) { const lab = new Lab(); lab.load(sc, key); lab.setDim(true); lab.cam.resize(W, H); lab.cam.zoom = Z; lab.cam.update(); const r = new Renderer3D(); let worst = '';
    const look = (what) => { r.draw(gm, lab); const B = r.boxes; for (let i = 0; i < B.length; i++) for (let j = Math.max(i + 1, 5); j < B.length; j++) { const a = B[i], c = B[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what + ' (boxes ' + i + ', ' + j + ')'; } };
    for (const v of ['tilt', 'flat', 'edge']) { lab.cam.setView(v); lab.cam.zoom = Z; lab.cam.update(); look(v); lab.show.cross = !lab.show.cross; look(v + ' cross'); lab.show.cross = !lab.show.cross; for (const p of lab.setup.parts) { lab.select(p.id); look(v + ' ' + p.id); } lab.select(null); }
    lab.cam.setView('tilt'); lab.cam.zoom = Z; lab.cam.update(); lab.play(); for (let i = 0; i < 10; i++) { lab.tick(0.3); look('running'); }
    ok(!worst, key + ' in 3D at ' + W + ' x ' + H + ', zoom ' + Z + ': no label over another, ' + worst); } }

// ---- labels sit in clear space, not across lines: arrows, axes and outlines (2026-12-07). Every preset, 2D and every set view
//      and two hand-turned ones, at two canvas sizes: almost no label is left on a line, none badly, and one that is gets a plate ----
{ let font = 13; const gm = new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: String(str).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
    set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
  const T = { chair: 2.4, ringDrop: 1.5, spinUp: 1, angled: 1, spinDown: 2, combo: 1, whichWay: 1, speedSlow: 1.5, lStays: 2.5, alongR: 1, tilted: 1, race: 1.3, sizes: 1.3, slideRoll: 1.3, skid: 0.8, walkOut: 2 };
  let total = 0, on = 0, worst = 0, where = '', unplated = '';
  for (const [sc, key] of presets) for (const [W, H] of [[560, 400], [900, 520]]) for (const v of ['2d', 'tilt', 'flat', 'edge', '-20,40', '-130,15']) {
    const lab = new Lab(); lab.load(sc, key); if (v === '2d') { lab.setDim(false); lab.view.resize(W, H); lab.fit(); } else { lab.setDim(true); lab.cam.resize(W, H); if (/,/.test(v)) { const [y, p] = v.split(',').map(Number); lab.cam.yaw = y; lab.cam.pitch = p; lab.cam.view = null; lab.cam.update(); } else lab.cam.setView(v); }
    if (T[key]) { lab.play(); for (let t = 0; t < T[key] - 1e-9; t += 0.1) lab.tick(0.1); lab.playing = false; } if (sc === 'ramp') lab.select('r1');
    const r = v === '2d' ? new Renderer() : new Renderer3D(); r.draw(gm, lab);
    for (let i = v === '2d' ? 4 : 5; i < r.boxes.length; i++) { total++; const c = r.crossing(r.boxes[i]); if (c > 0.5) { on++; if (!r.boxes[i].plate && !unplated) unplated = key + ' ' + v; } if (c > worst) { worst = c; where = key + ' ' + v + ' ' + W + 'x' + H; } } }
  ok(on / total < 0.03, 'labels on a line or an object: ' + on + ' of ' + total + ' (under 3%)'); ok(worst < 45, 'the worst crosses ' + Math.round(worst) + ' px of lines (' + where + ')'); ok(!unplated, 'every label left on a line has a plate under it ' + unplated); }

// ---- on screen, the vectors point the way the physics says ----
{ const lab = new Lab(); lab.load('turntable', 'speedSlow'); lab.cam.resize(560, 400); lab.cam.setView('tilt'); const up = (h) => lab.cam.P(h).y; // screen y of a point: smaller is higher
  ok(up({ x: 0, y: 0, z: 1 }) < up({ x: 0, y: 0, z: 0 }), 'in the tilted view +z (the axle, counter-clockwise) points up the screen');
  lab.cam.setView('flat'); const a = lab.cam.P({ x: 0, y: 0, z: 0 }), b = lab.cam.P({ x: 1, y: 0, z: 0 }), c = lab.cam.P({ x: 0, y: 1, z: 0 }), z0 = lab.cam.P({ x: 0, y: 0, z: 1 });
  ok(b.x > a.x && Math.abs(b.y - a.y) < 2 && c.y < a.y && Math.abs(c.x - a.x) < 2, 'from above, x points right and y up: the 2D picture'); ok(z0.d > a.d, 'and +z points at the viewer (⊙)');
  const s = new Lab(); s.load('beam', 'plank'); s.setDim(true); s.cam.resize(560, 400); s.cam.setView('flat'); const o = s.cam.P(s.toCam({ x: 0, y: 0, z: 0 })), ox = s.cam.P(s.toCam({ x: 1, y: 0, z: 0 })), oy = s.cam.P(s.toCam({ x: 0, y: 1, z: 0 })), oz = s.cam.P(s.toCam({ x: 0, y: 0, z: 1 }));
  ok(ox.x > o.x && oy.y < o.y && oz.d > o.d, 'beam and ramp, front view: x right, y up, z at the viewer, as in 2D');
  // the axis vectors as drawn: τ_net and α together, ω and L together, each pair pointing the way its sign says
  lab.camView('tilt'); lab.setDim(true); const r = new Renderer3D(); lab.play(); for (let i = 0; i < 40; i++) lab.tick(0.1); r.draw(fake(), lab); const ax = r.axisVectors(1);
  const by = (k) => ax.find((x) => x.key === k); ok(by('om').b.z > by('om').a.z && by('al').b.z < by('al').a.z && by('tau').b.z < by('tau').a.z, 'at 4 s: ω drawn up, α and τ_net drawn down (slowing)');
  ok(Math.abs((by('tau').b.z - by('tau').a.z) / lab.k3.t - lab.world.tauNet) < 1e-9 && Math.abs((by('al').b.z - by('al').a.z) / lab.k3.a - lab.world.alpha) < 1e-9, 'to scale'); }

// ---- the pointer in 3D: a press picks, a drag orbits, nothing is dragged out of place ----
{ const lab = new Lab(); lab.load('turntable', 'chair'); lab.setDim(true); lab.cam.resize(560, 400); const r2 = new Renderer(), r3 = new Renderer3D(), ptr = new Pointer(lab, r2, r3), g = fake(); r3.draw(g, lab);
  const w1 = r3.hits.find((h) => h.id === 'w1'); ptr.down({ x: w1.x, y: w1.y }); ptr.up(); ok(lab.sel === 'w1', 'a press on a weight picks it');
  const before = JSON.stringify(lab.setup), yaw = lab.cam.yaw; ptr.down({ x: w1.x, y: w1.y }); ptr.move({ x: w1.x + 60, y: w1.y + 20 }); ptr.up();
  ok(lab.cam.yaw !== yaw && JSON.stringify(lab.setup) === before, 'a drag turns the camera and moves nothing'); ok(lab.cam.view === null, 'and leaves the set views'); }

// ---- hidden values in 3D: no number on the canvas ----
{ let texts = []; const rec = new Proxy({}, { get: (t, k) => k === 'fillText' ? (s) => texts.push(String(s)) : k === 'measureText' ? () => ({ width: 30 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
  for (const [sc, key] of presets) { const lab = new Lab(); lab.load(sc, key); lab.setDim(true); lab.cam.resize(700, 450); lab.show.cross = true; lab.hide(true); lab.play(); for (let i = 0; i < 20; i++) lab.tick(0.05); texts = []; new Renderer3D().draw(rec, lab);
    const leak = texts.filter((x) => /\d/.test(x) && / (N|J|rad\/s|kg·m²\/s|m\/s|N·m|m)$/.test(x)); ok(!leak.length, key + ': hidden, no value on the 3D canvas (' + leak.join(' | ') + ')'); } }

// ---- a label that names a vector carries its arrow: every ⟨x, y, z⟩ on the canvas, in every preset, both views ----
{ let bad = ''; for (const [sc, key] of presets) for (const d3 of [true, false]) { const lab = new Lab(); lab.load(sc, key); lab.setDim(d3); lab.cam.resize(700, 450); lab.view.resize(700, 450); lab.show.cross = true; lab.show.arms = true;
    const r = d3 ? new Renderer3D() : new Renderer(); for (const sel of [null, ...lab.setup.parts.map((p) => p.id)]) { lab.select(sel); r.draw(fake(), lab);
      for (const l of r.labels) { if (!Array.isArray(l.str)) continue; const txt = l.str.map((x) => x.t || '').join(''); if (/⟨/.test(txt) && !l.str.some((x) => x.vec) && !bad) bad = key + (d3 ? ' 3D: ' : ' 2D: ') + txt; } }
    lab.play(); for (let i = 0; i < 15; i++) lab.tick(0.1); r.draw(fake(), lab); for (const l of r.labels) { if (!Array.isArray(l.str)) continue; const txt = l.str.map((x) => x.t || '').join(''); if (/⟨/.test(txt) && !l.str.some((x) => x.vec) && !bad) bad = key + ' running: ' + txt; } }
  ok(!bad, 'every label written as ⟨x, y, z⟩ carries the vector arrow ' + bad); }

// ---- a phone-sized canvas shows the essential labels only; a tap on a part shows its labels in full (Seth, 2026-12-07) ----
//      every preset, 2D and the three set views, at 360 x 257 (a 390 px phone) and 440 x 320: at most 9 labels (the four-weight disk), at most 3 with a value,
//      none over another, almost none on a line; picking a force, a weight or the platform brings its values back; 560 px is as before
{ let font = 13; const gm = new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: String(str).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
    set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
  const text = (l) => (Array.isArray(l.str) ? l.str.map((x) => x.t || '').join('') : String(l.str)), valued = (l) => / = |\d+(\.\d+)? (kg|N|m|s)\b/.test(text(l));
  const make = (sc, key, v, W, H, sel) => { const lab = new Lab(); lab.load(sc, key); if (v === '2d') { lab.setDim(false); lab.view.resize(W, H); lab.fit(); } else { lab.setDim(true); lab.cam.resize(W, H); lab.cam.setView(v); }
    lab.play(); for (let t = 0; t < 1.2 - 1e-9; t += 0.1) lab.tick(0.1); lab.playing = false; if (sel) lab.select(sel); const r = v === '2d' ? new Renderer() : new Renderer3D(); r.draw(gm, lab); return { lab, r }; };
  let most = 0, mostAt = '', vmost = 0, vAt = '', total = 0, on = 0, worst = 0, where = '', overlap = '', unplated = '';
  for (const [sc, key] of presets) for (const [W, H] of [[360, 257], [440, 320]]) for (const v of ['2d', 'tilt', 'flat', 'edge']) {
    const { r } = make(sc, key, v, W, H); ok(r.compact, 'a ' + W + ' px canvas is compact');
    const n = r.labels.length, nv = r.labels.filter(valued).length; if (n > most) { most = n; mostAt = key + ' ' + v + ' ' + W; } if (nv > vmost) { vmost = nv; vAt = key + ' ' + v + ' ' + W + ': ' + r.labels.filter(valued).map(text).join(' | '); }
    const fixed = v === '2d' ? 4 : 5; for (let i = fixed; i < r.boxes.length; i++) { total++; const c = r.crossing(r.boxes[i]); if (c > 0.5) { on++; if (!r.boxes[i].plate && !unplated) unplated = key + ' ' + v + ' ' + W; } if (c > worst) { worst = c; where = key + ' ' + v + ' ' + W; }
      for (let j = fixed; j < i; j++) { const a = r.boxes[i], b = r.boxes[j]; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1 && !overlap) overlap = key + ' ' + v + ' ' + W; } } }
  ok(most <= 9, 'phone: at most 9 labels in any view (most: ' + most + ', ' + mostAt + ')'); ok(vmost <= 3, 'phone: at most 3 labels with a value (' + vAt + ')');
  ok(!overlap, 'phone: no label over another ' + overlap); ok(on / total < 0.04, 'phone: labels on a line: ' + on + ' of ' + total); ok(!unplated, 'phone: every label left on a line has a plate under it ' + unplated); ok(worst < 100, 'phone: the worst crosses ' + Math.round(worst) + ' px (' + where + ')');
  // a tap opens a part's labels
  for (const v of ['2d', 'tilt']) { const has = (r, re) => r.labels.some((l) => re.test(text(l)));
    let { r } = make('turntable', 'whichWay', v, 360, 257); ok(!has(r, /F = 8/), v + ': the force\'s size is not shown until it is picked'); ok(has(r, /τnet = /) && has(r, /ω = /), v + ': τ_net and ω always are');
    ({ r } = make('turntable', 'whichWay', v, 360, 257, 'f1')); ok(has(r, /F = 8/), v + ': picked, the force shows its size');
    ({ r } = make('turntable', 'combo', v, 360, 257, 'w1')); ok(has(r, /m1 = 2/) && !has(r, /m2 = 2/), v + ': a picked weight shows its mass, the others do not');
    ({ r } = make('turntable', 'whichWay', v, 360, 257, 'scene')); ok(has(r, /L = /) && (v === '2d' || has(r, /α = /)), v + ': the picked platform shows L (and α in 3D)');
    ({ r } = make('turntable', 'whichWay', v, 560, 400)); ok(!r.compact && has(r, /F = /) && has(r, /L = /), v + ': at 560 px everything shows, as before'); }
  { let { r } = make('beam', 'plank', '2d', 360, 257); ok(!r.labels.some((l) => / = /.test(text(l))), 'beam on a phone: the forces by their symbols only');
    ({ r } = make('beam', 'plank', '2d', 360, 257, 's2')); ok(r.labels.some((l) => /FN,2 = 633/.test(text(l))), 'a picked roller shows its force'); ({ r } = make('beam', 'plank', '2d', 360, 257, 'scene')); ok(r.labels.filter((l) => / N$/.test(text(l))).length >= 5, 'the picked beam shows every force'); }
  // a second tap on the picked thing puts its labels away (phone only); a tap on empty bench too; at 560 px a second click keeps it picked, as before
  for (const v of ['2d', 'tilt']) for (const [W, H, keeps] of [[360, 257, false], [560, 400, true]]) { const { lab, r } = make('turntable', 'whichWay', v, W, H), ptr = new Pointer(lab, v === '2d' ? r : new Renderer(), v === '2d' ? undefined : r);
    const h = r.hits.find((q) => q.id === 'f1'), at = h.seg ? { x: (h.seg[0].x + h.seg[1].x) / 2, y: (h.seg[0].y + h.seg[1].y) / 2 } : h;
    ptr.down(at, true); ptr.up(); ok(lab.sel === 'f1', v + ' ' + W + ': a tap picks the force'); r.draw(gm, lab);
    ptr.down(at, true); ptr.up(); ok((lab.sel === 'f1') === keeps, v + ' ' + W + ': a second tap ' + (keeps ? 'keeps it picked' : 'puts it away'));
    if (!keeps) { ptr.down(at, true); ptr.up(); r.draw(gm, lab); ptr.down({ x: 8, y: H / 2 }, true); ptr.up(); ok(lab.sel === null, v + ': a tap on empty bench puts it away'); } }
  // the task summary and the hide words are a matter of the bench, not the drawing: the same at any size
  { const a = make('turntable', 'combo', 'tilt', 360, 257).lab, b = make('turntable', 'combo', 'tilt', 900, 520).lab; ok(JSON.stringify({ ...a.summary(), camera: 0 }) === JSON.stringify({ ...b.summary(), camera: 0 }), 'the summary does not depend on the canvas size'); }
  { const lab = TaskLink.apply(new Lab(), TaskLink.read('?task=1&hide=values&preset=whichWay')); lab.select('f1'); lab.view.resize(360, 257); lab.fit(); const r = new Renderer(); r.draw(gm, lab); ok(!r.labels.some((l) => /\d/.test(text(l).replace(/[₀-₉]/g, ''))), 'hide=values: a picked force on a phone still shows no number'); } }
done('3d');
