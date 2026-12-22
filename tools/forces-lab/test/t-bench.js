// The workbench, the pointer, the panel and the renderer: every user-level path runs without error,
// and building by hand gives the same physics as the presets.
const L = require('./load.js'), { V, Workbench, PointerTool, Scene, World, PRESETS, Panel, Renderer, Block, Surface, Rope, Spring, Push, ok, near, done } = L;
const at = (b, p, extra) => { const c = b.view.toCanvas(p); return { sx: c.x, sy: c.y, ...b.view.toWorld(c.x, c.y), coarse: false, shift: false, ...extra }; };
const click = (b, t, p) => { const q = at(b, p); t.down(q); t.up(q); };
const drag = (b, t, from, to, extra) => { t.down(at(b, from)); for (let i = 1; i <= 6; i++) t.move(at(b, V.add(from, V.mul(V.sub(to, from), i / 6)), extra)); t.up(at(b, to, extra)); };
// a canvas that draws nothing but notices every call
const grad = { addColorStop() {} }, g = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 30 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
const fakeApp = (b) => ({ bench: b, state: { peek: {} }, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, typeField() {}, endField() {}, copyShare() {}, submitBug() {} });

// ---- building the table-and-hanging-block problem by hand ----
{ const b = new Workbench(); b.view.resize(560, 400); const t = new PointerTool(b);
  const tbl = b.add('floor'); b.type('x', -3); b.type('y', 1.2); b.type('length', 3); b.endTyping(); ok(tbl instanceof Surface && tbl.y === 1.2, 'a table');
  // a block dropped just above it settles onto it
  const blk = b.add('block'); b.type('x', -1.5); b.type('y', 1.5); b.endTyping(); b.select(blk); drag(b, t, blk.pos, { x: -1.5, y: 1.4 });
  near(blk.y, 1.35, 1e-9, 'a block dropped near the table settles on it'); near(blk.angle, 0, 1e-9, 'level');
  const p = b.add('pulley'); b.type('x', 0.1); b.type('y', 1.35 - 0.08); b.endTyping();
  const hang = b.add('block'); b.type('x', 0.18); b.type('y', 0.5); b.endTyping();
  ok(Math.abs(hang.y - 0.5) < 1e-9, 'a block placed in mid-air stays there');
  // the rope: click the block, the pulley, the hanging block
  b.add('rope'); ok(!!b.link && /Rope/.test(b.linkHint), 'Rope starts joining');
  click(b, t, blk.pos); click(b, t, p.pos); click(b, t, hang.pos);
  const rope = b.scene.ofType(Rope)[0]; ok(!!rope && rope.from === blk.id && rope.to === hang.id && rope.via.length === 1 && rope.via[0] === p.id, 'the rope runs block - pulley - block');
  ok(!b.link && b.selId === rope.id, 'joining ends, with the rope selected');
  const a = (2 - 0.3 * 2) * 9.8 / 4; b.select(tbl); b.pick(tbl.choices()[0].items[1]); // rough: 0.4 / 0.3
  ok(b.world.accel(blk.id).x > 0, 'the hanging block drags the table block'); near(b.world.accel(blk.id).x, a, 1e-6, 'at (m2 - mu_k m1) g / (m1 + m2)');
  // run, then edit: the clock goes back to zero
  b.play(); b.tick(0.05); b.tick(0.05); ok(b.time > 0.09, 'the clock runs'); ok(b.world.body(blk.id).p.x > -1.5, 'and the block moves');
  b.select(hang); b.type('mass', 3); b.endTyping(); ok(b.time === 0 && !b.playing, 'an edit stops the clock and puts it back to zero');
  b.undo(); near(b.scene.get(hang.id).mass, 2, 1e-9, 'undo');
  // a spring and an applied force
  b.add('spring'); click(b, t, b.scene.get(blk.id).pos); click(b, t, p.pos); ok(b.scene.ofType(Spring).length === 0 && !!b.link, 'a spring cannot end on a pulley');
  b.cancelLink(); ok(!b.link, 'Esc stops joining');
  b.add('push'); click(b, t, b.scene.get(hang.id).pos); ok(b.scene.ofType(Push).length === 1, 'an applied force on a block');
  // deleting a block takes its rope and force with it
  b.select(b.scene.get(hang.id)); b.remove(); ok(!b.scene.ofType(Rope).length && !b.scene.ofType(Push).length, 'deleting a block takes away what was tied to it');
  b.undo(); ok(b.scene.ofType(Rope).length === 1 && b.scene.ofType(Push).length === 1, 'and undo brings it all back'); }

// ---- the surface handle: tilt and stretch ----
{ const b = new Workbench(); b.view.resize(560, 400); const t = new PointerTool(b), s = b.add('floor'); b.select(s);
  const h = t.handle(s); drag(b, t, h, V.add(s.a, V.polar(30, 2.4 + 22 / b.view.scale))); near(s.angle, 30, 1e-9, 'the handle tilts a surface'); near(s.length, 2.4, 1e-9, 'and stretches it'); ok(s.kind === 'Ramp', 'into a ramp');
  // swung on over the top, it slopes the other way and still faces up (a block can sit on it)
  const foot = { ...s.a }; drag(b, t, t.handle(s), V.add(foot, V.polar(150, 2.4 + 22 / b.view.scale)));
  near(s.angle, 330, 1e-9, 'swung over, the ramp slopes down to the right'); ok(s.normal.y > 0.5, 'and still faces up'); near(s.length, 2.4, 1e-9, 'the same length');
  ok(V.dist(s.b, foot) < 1e-6, 'its foot stays where it was'); ok(t.handle(s).y > s.a.y && t.handle(s).x < s.a.x, 'and the handle is at its top again');
  drag(b, t, t.handle(s), V.add(foot, V.polar(135, 2 + 22 / b.view.scale))); near(s.angle, 315, 1e-9, 'held there, it turns about its foot again'); ok(V.dist(s.b, foot) < 1e-6, 'which stays put');
  const blk = b.add('block'); b.type('x', s.a.x + 1.2 * s.dir.x); b.type('y', s.a.y + 1.2 * s.dir.y + 0.3); b.endTyping(); b.select(blk); drag(b, t, blk.pos, V.add(blk.pos, { x: 0, y: -0.1 }));
  near(blk.angle, -45, 1e-6, 'a block dropped on it settles onto it, tilted with it');
  // a ceiling keeps facing down
  const c = b.add('floor'); b.type('angle', 180); b.endTyping(); b.select(c); const cf = { ...c.a }; drag(b, t, t.handle(c), V.add(cf, V.polar(-20, 2 + 22 / b.view.scale)));
  ok(c.normal.y < -0.5, 'a ceiling swung under still faces down'); }

// ---- every preset: the panel, the renderer, every selection, forces hidden or not ----
for (const p of PRESETS) { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(p.key); const panel = new Panel(fakeApp(b)), t = new PointerTool(b), r = new Renderer();
  let fine = true; const check = (what) => { try { panel.all(); r.draw(g, b, t); } catch (e) { fine = false; console.log(p.key, what, e.stack.split('\n').slice(0, 3).join(' | ')); } };
  for (const hid of [false, true]) { b.hide(hid); check('none'); for (const el of b.scene.els) { b.select(el); check(el.type); } b.select(null); }
  b.scene.opts.components = true; b.select(b.scene.blocks[0]); check('components');
  b.play(); for (let i = 0; i < 20; i++) b.tick(0.05); check('running'); b.toggleTape(); b.toggleAngle(); check('measuring');
  ok(fine, p.key + ': the panel and the canvas draw in every state');
  b.hide(false); b.select(b.scene.blocks[0]); const block = panel.inspector(); ok(block.hasForces && block.forceRows.length >= 1 && block.forceRows.every((r) => r.mag !== '?'), p.key + ': a block shows its forces');
  b.hide(true); ok(panel.inspector().forceRows.length === 0 && /hidden/.test(panel.inspector().netText) && b.snapshot().blocks.length === 0, p.key + ': hidden, no forces named or valued anywhere'); b.hide(false);
  const snap = b.snapshot(); ok(snap.blocks.length === b.scene.blocks.length && snap.blocks.every((x) => x.forces.length >= 1), p.key + ': the page reports every block'); }

// ---- no label is written over another (or over the corner controls), nor over any force's arrow but its own (the
// free-body arrows and the fat applied-force arrows, as wide as they are drawn), in any preset, state or canvas size ----
const onArrow = (r) => { for (const box of r.boxes) { if (!box.label) continue; for (const a of r.bands) if (a.key !== box.label && Renderer.within(a.l, box.x0 - a.hw + 0.5, box.y0 - a.hw + 0.5, box.x1 + a.hw - 0.5, box.y1 + a.hw - 0.5) > 0) return 'label ' + box.label + ' on the arrow of ' + a.key; } return ''; };
{ let font = 13; const gw = new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: str.length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
    set: (t, k, v) => { if (k === 'font') font = parseFloat(String(v).match(/(\d+(\.\d+)?)px/)[1]); t[k] = v; return true; } });
  for (const [W, H, Z] of [[560, 400, 0], [900, 520, 0], [700, 450, 0.5], [700, 450, 2.5]]) for (const p of PRESETS) { const b = new Workbench(); b.view.resize(W, H); b.loadPreset(p.key); if (Z) { b.view.zoom = Z; b.view.auto = false; } const t = new PointerTool(b), r = new Renderer(); let worst = '';
    const look = (what) => { r.draw(gw, b, t); const L = r.boxes;
      for (let i = 0; i < L.length; i++) for (let j = Math.max(i + 1, 3); j < L.length; j++) { const a = L[i], c = L[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what + ' (boxes ' + i + ', ' + j + ')'; }
      const on = onArrow(r); if (on && !worst) worst = what + ': ' + on; };
    for (const fbd of [true, false]) { b.scene.opts.fbd = fbd; look(fbd ? 'diagrams' : 'no diagrams'); for (const el of b.scene.blocks) { b.select(el); look('block selected'); b.scene.opts.components = true; look('components'); b.scene.opts.components = false; } b.select(null); }
    b.scene.opts.fbd = true; b.play(); for (let i = 0; i < 6; i++) { b.tick(0.05); look('running'); }
    ok(!worst, p.key + ' at ' + W + ' x ' + H + (Z ? ', zoom ' + Z : '') + ': no label over another or over another force’s arrow, ' + worst); } }

// ---- every preset, left running, comes to a quiet end: nothing drops off the bottom, and once things are still
// the numbers on the page stay still (no flicker between touching and not, taut and slack) ----
{ const Fmt = L.Fmt; for (const p of PRESETS) { const b = new Workbench(); b.view.resize(700, 450); b.loadPreset(p.key); b.play(); let still = null, flick = 0;
    const shown = () => { const w = b.world; return w.bodies.map((x) => Fmt.vec(w.accel(x.id)) + w.forcesOn(x.id).map((f) => Fmt.comp(V.len(f.F))).join(',')).join('|') + w.ropes.map((r) => Fmt.comp(w.tension(r.id) || 0)).join(','); };
    for (let i = 0; i < 1800 && !b.world.stopped; i++) { b.tick(1 / 60); const w = b.world, quiet = w.bodies.every((x) => x.gone || V.len(x.v) < 1e-3);
      if (i >= 1500 && quiet) { const s = shown(); if (still !== null && s !== still) flick++; still = s; } }
    const w = b.world; ok(!w.events.some((e) => /fell/.test(e.text)), p.key + ': left running, nothing falls off the bottom');
    ok(flick === 0, p.key + ': once still, the read-outs hold steady'); } }

// ---- an applied-force arrow is picked by clicking anywhere along it, as drawn, before and after a run ----
for (const key of ['pair', 'push', 'stack']) { const b = new Workbench(); b.view.resize(700, 450); b.loadPreset(key); const t = new PointerTool(b), push = b.scene.ofType(Push)[0];
  const mid = (w) => { const body = w.body(push.on), [a, c] = push.arrowAt(body.p, body.ang, body.w, body.h); return { tail: V.add(a, V.mul(V.sub(c, a), 0.15)), middle: V.mul(V.add(a, c), 0.5) }; };
  for (const where of ['tail', 'middle']) { b.select(null); click(b, t, mid(b.world)[where]); ok(b.selId === push.id, key + ': a click near the ' + where + ' of the force arrow selects it'); }
  b.play(); for (let i = 0; i < 12; i++) b.tick(0.05); b.toggle(); b.select(null); click(b, t, mid(b.world).middle); ok(b.selId === push.id, key + ': and so does one on the arrow where it is now, after a run'); }

// ---- the recording, and going back to a moment in it ----
{ const b = new Workbench(); b.loadPreset('incline'); b.play(); for (let i = 0; i < 60; i++) b.tick(1 / 60); const w = b.world, R = w.rec;
  ok(R.length >= 60 && R.length <= 62 && R[0].t === 0, 'a run is recorded 60 times a second, from t = 0');
  const mid = R[30], blk = b.scene.blocks[0].id; b.seek(mid.t); ok(!b.playing && Math.abs(b.time - mid.t) < 1e-9, 'seeking stops the clock at that moment');
  near(w.body(blk).p.x, mid.b[0].p.x, 1e-12, 'with the block where it was'); near(w.body(blk).v.y, mid.b[0].v.y, 1e-12, 'moving as it was');
  ok(R.length >= 60, 'and the rest of the recording kept'); b.play(); b.tick(1 / 60); ok(w.rec[w.rec.length - 1].t < mid.t + 0.05, 'running on from there records afresh'); }

// ---- a push that grows: static friction keeps up with it to the limit, then kinetic friction takes over ----
{ const b = new Workbench(); b.loadPreset('harder'); b.play(); const w = b.world, fr = (r) => r.f[0].find((f) => f.kind === 'static' || f.kind === 'kinetic');
  for (let i = 0; i < 300; i++) b.tick(1 / 60); const R = w.rec, g = 9.8, lim = 0.4 * 4 * g;
  const at = (t) => R[Math.round(t * 60)]; near(V.len(fr(at(2)).F), 8, 1e-6, 'growing push: at 2 s static friction matches the 8 N push'); ok(fr(at(2)).kind === 'static' && V.len(at(2).b[0].v) < 1e-9, 'and nothing moves');
  ok(fr(at(4.5)).kind === 'kinetic' && at(4.5).b[0].v.x > 0, 'past μs n (' + lim.toFixed(1) + ' N, at ' + (lim / 4).toFixed(2) + ' s) it slides'); near(V.len(fr(at(4.5)).F), 0.3 * 4 * g, 1e-6, 'against kinetic friction, 11.8 N'); }

// ---- the energy books: kept where nothing is lost, thermal where friction acts ----
{ for (const [key, t, lossy] of [['spring', 10, false], ['hanging', 10, false], ['pendulum', 10, false], ['incline', 5, true]]) { const b = new Workbench(); b.loadPreset(key); b.play(); for (let i = 0; i < t * 60; i++) b.tick(1 / 60);
    const R = b.world.rec, E = (r) => r.e.K + r.e.Ug + r.e.Us, last = R[R.length - 1];
    if (lossy) ok(last.e.th > 1 && Math.abs(E(last) + last.e.th - E(R[0])) < 1e-6, key + ': what friction takes shows as thermal energy, and the total holds');
    else ok(Math.abs(E(last) - E(R[0])) < 0.01 * Math.max(1, E(R[0])) && last.e.th < 0.05, key + ': energy is conserved over ' + t + ' s (' + E(R[0]).toFixed(2) + ' → ' + E(last).toFixed(2) + ' J)'); } }

// ---- the graphs and the motion diagram draw in every mode, for every preset, before, during and after a rewind ----
{ const gr = new L.Graphs(), r = new Renderer(); for (const p of PRESETS) { const b = new Workbench(); b.view.resize(700, 450); b.loadPreset(p.key); const t = new PointerTool(b); let fine = true;
    const look = (what) => { for (const k of ['motion', 'forces', 'energy']) for (const ax of ['x', 'y', 's']) { b.graph = k; b.axis = ax; try { gr.draw(g, b, 700, 214); r.draw(g, b, t); } catch (e) { fine = false; console.log(p.key, what, k, ax, e.stack.split('\n').slice(0, 3).join(' | ')); } } };
    b.scene.opts.trails = true; look('set up'); b.play(); for (let i = 0; i < 90; i++) b.tick(1 / 60); look('running'); b.seek(0.5); look('rewound'); b.hide(true); look('hidden');
    ok(fine, p.key + ': graphs and motion diagram draw in every mode'); ok(gr.timeAt(gr.area ? gr.area.x0 : 0) === 0 || !gr.area, p.key + ': the left edge of the graphs is t = 0'); } }

// ---- a selected force's handle is not left behind when the block moves off ----
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('push'); const t = new PointerTool(b), push = b.scene.ofType(Push)[0];
  b.select(push); b.type('F', 20); b.endTyping(); ok(!!t.handle(push), 'a selected force has its handle at the set-up');
  b.play(); for (let i = 0; i < 10; i++) b.tick(0.05); ok(b.world.body(push.on).p.x > b.scene.get(push.on).x + 0.05, 'pushed with 20 N the crate moves');
  ok(t.handle(push) === null, 'and the handle goes away instead of staying where the crate was');
  b.reset(); ok(b.time === 0 && !!t.handle(push), 'back at the start, the handle is back'); }

// ---- Values: the arrows keep their symbols, the numbers come and go ----
{ const { ShareLink } = L; let texts = []; const rec = new Proxy({}, { get: (t, k) => k === 'fillText' ? (str) => texts.push(String(str)) : k === 'measureText' ? () => ({ width: 30 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
  const r = new Renderer(), num = () => texts.some((x) => /=\s*-?[0-9]/.test(x) && /N\b/.test(x));
  for (const p of PRESETS) { const b = new Workbench(); b.view.resize(900, 520); b.loadPreset(p.key); const t = new PointerTool(b), panel = new Panel(fakeApp(b));
    texts = []; r.draw(rec, b, t); const had = num(); b.showValues(false); texts = []; r.draw(rec, b, t); const gone = !num();
    const syms = texts.some((x) => /^[wnTfF]$/.test(x)); ok(!had || (gone && syms), p.key + ': Values off drops the numbers, keeps the symbols');
    b.scene.opts.fbd = false; texts = []; r.draw(rec, b, t); ok(!num(), p.key + ': and a rope’s T has no number either'); b.scene.opts.fbd = true;
    b.showValues(true); texts = []; r.draw(rec, b, t); ok(num() === had, p.key + ': back on, the numbers return');
  }
  const b = new Workbench(); b.loadPreset('incline'); b.history.clear(); const panel = new Panel(fakeApp(b)), item = () => panel.all().viewItems.find((x) => x.label === 'Values');
  ok(item() && item().mark === '✓', 'the View menu has Values, ticked'); item().onClick(); ok(!b.values && item().mark === '', 'clicking it turns the numbers off'); ok(!b.history.canUndo, 'which is not an undo step');
  b.loadPreset('table'); ok(!b.values, 'and stays off on another preset');
  const u = ShareLink.url(b.scene, false, b.values); ok(/values=0/.test(u), 'the share link carries values=0'); const back = ShareLink.read(u.slice(u.indexOf('?'))); ok(back.values === false, 'and reads back off');
  ok(ShareLink.read('?preset=incline').values === true && !/values/.test(ShareLink.url(b.scene, false, true)), 'on is the default, left out of the link'); }

// ---- what rests on a surface or a block goes with it (regression, 2026-12-07) ----
// Turning a ramp (r key, turn buttons, typed angle, its handle) used to leave the block where it was: in mid-air when the
// ramp was lowered, inside the ramp when it was raised (and on Run it fell through the ramp).
{ const touching = (b, id) => b.world.contacts().some((c) => (c.i.id === id || (c.j && c.j.id === id)) && Math.abs(c.gap) < 1e-6);
  const along = (s, k) => V.dot(V.sub(k.pos, s.a), s.dir);
  const b = new Workbench(); b.view.resize(560, 400); const t = new PointerTool(b); b.loadPreset('incline'); const r = b.scene.get(1), k = b.scene.get(3), d0 = along(r, k);
  b.select(r); b.rotate(15); near(r.angle, 45, 1e-9, 'r turns the ramp'); near(k.angle, 45, 1e-9, 'and the block on it turns with it'); near(along(r, k), d0, 1e-6, 'at the same distance up the slope'); ok(touching(b, 3), 'still resting on it');
  b.type('angle', 20); b.endTyping(); near(k.angle, 20, 1e-9, 'a typed angle carries it too'); ok(touching(b, 3), 'resting on the 20° ramp'); b.undo(); near(b.scene.get(3).angle, 45, 1e-9, 'undo puts both back');
  { const r = b.scene.get(1), k = b.scene.get(3); b.select(r);
  const top = V.add(r.a, V.polar(10, r.length + 22 / b.view.scale)); drag(b, t, t.handle(r), top); near(r.angle, 10, 1e-9, 'the handle turns it'); ok(touching(b, 3) && Math.abs(k.angle - 10) < 1e-9, 'and the block rides along');
  b.select(r); b.nudge(0.05, 0); ok(touching(b, 3), 'nudged, the ramp keeps its block');
  b.play(); for (let i = 0; i < 60; i++) b.tick(1 / 60); ok(!b.world.stopped && b.world.body(3).p.y > 0, 'and on Run it slides on the ramp, not through it'); }
  // a stack: drag the bottom block, the top one comes; make the bottom one taller, the top one is lifted
  b.loadPreset('stack'); const lo = b.scene.get(2), hi = b.scene.get(3), off = V.sub(hi.pos, lo.pos); drag(b, t, lo.pos, V.add(lo.pos, { x: -1, y: 0 }));
  ok(V.dist(V.sub(hi.pos, lo.pos), off) < 1e-6 && touching(b, 2) && touching(b, 3), 'dragging the bottom block of a stack carries the top one');
  b.select(lo); b.type('h', 0.5); b.endTyping(); ok(touching(b, 2) && touching(b, 3), 'a taller bottom block stays on the floor and keeps the top one on it');
  // a ramp turned under a block the task fixes: the block is not carried; turned up into it, the turn is refused (it would
  // bury the fixed block in the ramp), turned down away from it, the block stays where it was
  const b2 = new Workbench(); b2.view.resize(560, 400); b2.loadPreset('incline'); b2.startTask(L.TaskParams.read('?task=1&lock=3')); b2.select(b2.scene.get(1)); b2.rotate(15);
  ok(b2.scene.get(1).angle === 30 && b2.scene.get(3).angle === 30 && b2.notice && b2.notice.text === L.TaskRules.NO, 'turning a ramp up into a block the task fixes is refused');
  const k0 = JSON.stringify(b2.scene.get(3).toJSON()); b2.select(b2.scene.get(1)); b2.rotate(-10);
  ok(b2.scene.get(1).angle === 20 && JSON.stringify(b2.scene.get(3).toJSON()) === k0, 'a block the task fixes is not carried'); }

// ---- nothing is put inside a solid (Seth, 2026-12-07: "you shouldn't be able to drag it inside the triangle"). Every
// path: dragging (with and without Shift, slowly and in one jump), typed x and y, arrow keys, a surface turned or moved
// into a block, a share link, a preset, and (t-task.js) a task's set-up and a saved set-up loaded by the page. ----
{ const { TaskRules } = L, inside = (sc) => sc.blocks.some((k) => sc.ofType(Surface).some((s) => Workbench.escape(k, s.solid())) || sc.blocks.some((o) => o !== k && Workbench.escape(k, o.corners())));
  const books = (b, what) => { const w = b.world, e0 = w.energy().E; ok(Math.abs(w.E0 - e0) < 1e-9, what + ': the energy at t = 0 is the energy as set up (nothing popped out)'); };
  const fresh = () => { const b = new Workbench(); b.view.resize(700, 450); return { b, t: new PointerTool(b) }; };
  for (const shift of [false, true]) for (const [to, what] of [[{ x: 0.5, y: 0.3 }, 'deep in the wedge'], [{ x: -1, y: 0.2 }, 'near its low end'], [{ x: 0, y: 0.6 }, 'just under the slope']]) {
    const { b, t } = fresh(); b.loadPreset('incline'); const k = b.scene.get(3); drag(b, t, k.pos, to, { shift }); const r = b.scene.get(1), kk = b.scene.get(3);
    const up = V.dot(V.sub(kk.pos, r.a), r.normal); ok(!inside(b.scene), 'dragged ' + what + (shift ? ' with Shift' : '') + ': not inside the ramp');
    near(up, kk.h / 2, 1e-3, 'it slid along the slope and rests on it (' + what + (shift ? ', Shift' : '') + ')'); near(kk.angle, 30, 1e-6, 'tilted with the slope');
    books(b, what); b.play(); for (let i = 0; i < 30; i++) b.tick(1 / 60); const w = b.world; ok(Math.abs(w.E0 + w.W - w.energy().E - (b.world.rec.at(-1).e.th)) < 1e-6 && w.body(3).p.y > 0, 'and on Run it slides on the ramp: no energy jump'); }
  // one jump (a fast flick: a single move event) deep into the wedge from above: out through the slope, not the bottom
  { const { b, t } = fresh(); b.loadPreset('incline'); const k = b.scene.get(3), q = at(b, k.pos); t.down(q); t.move(at(b, { x: 0.3, y: 0.25 })); t.up(at(b, { x: 0.3, y: 0.25 }));
    ok(!inside(b.scene) && b.scene.get(3).y > 0.15, 'flicked into the wedge in one move: it is put on the slope, not below the ramp'); }
  // from the side: a block on the high floor pushed left into the wedge's back face stops against it
  { const { b, t } = fresh(); b.loadPreset('incline'); b.select(b.scene.get(3)); b.edit((sc) => { const kk = sc.get(3); kk.set('angle', 0); kk.set('x', 2); kk.set('y', 0.15); });
    const kk = b.scene.get(3); drag(b, t, kk.pos, { x: 0.2, y: 0.15 }); ok(!inside(b.scene), 'dragged into the back of the wedge: not inside');
    near(b.scene.get(3).x, 0.944 + 0.2, 2e-3, 'it stops against the back face'); near(b.scene.get(3).y, 0.15, 1e-6, 'still on the floor'); }
  // into the floor, and into another block
  { const { b, t } = fresh(); b.loadPreset('push'); const k = b.scene.get(2); drag(b, t, k.pos, V.add(k.pos, { x: 0.3, y: -0.4 }), { shift: true }); ok(!inside(b.scene) && Math.abs(b.scene.get(2).y - 0.25) < 1e-3, 'dragged down into the floor with Shift: it stays on it');
    b.loadPreset('pair'); const a2 = b.scene.get(2), a3 = b.scene.get(3); drag(b, t, a2.pos, V.add(a3.pos, { x: 0.1, y: 0 })); ok(!inside(b.scene), 'dragged onto another block: not inside it');
    ok(Math.abs(b.scene.get(3).x + 0.5) < 1e-9, 'and the other block did not move'); }
  // typed values and arrow keys
  { const { b } = fresh(); b.loadPreset('incline'); const k = b.scene.get(3); b.select(k); b.type('y', 0.4); b.endTyping(); ok(!inside(b.scene), 'a typed y inside the wedge: the block is put on the slope');
    b.type('x', 0.6); b.endTyping(); ok(!inside(b.scene), 'a typed x inside the wedge too'); books(b, 'typed');
    b.loadPreset('push'); b.select(b.scene.get(2)); const before = b.scene.snapshot(); b.nudge(0, -0.05); ok(b.scene.snapshot() === before, 'the arrow key cannot push a block into the floor'); }
  // a surface turned or dragged into a free block pushes it out
  { const { b, t } = fresh(); b.loadPreset('push'); b.edit((sc) => { sc.add({ t: 'surface', id: 9, x: -1, y: 0, angle: 20, length: 2, muS: 0, muK: 0 }); }); ok(!inside(b.scene), 'a ramp added under a block: the block is pushed out of it');
    const r = b.scene.get(9); b.select(r); b.rotate(25); ok(!inside(b.scene), 'turned up into a block: the block is pushed out');
    b.select(r); drag(b, t, V.add(r.a, V.mul(r.dir, 0.3)), { x: 1.5, y: 0.1 }); ok(!inside(b.scene), 'dragged into a block: the block is pushed out'); }
  // a share link with a block inside the wedge is corrected before t = 0
  { const { b } = fresh(); const P = PRESETS.find((p) => p.key === 'incline'), els = JSON.parse(JSON.stringify(P.els)), k = els.find((e) => e.id === 3); k.x = 0.4; k.y = 0.35; k.angle = 0;
    const code = Scene.from({ els }).encode(); b.replace(Scene.decode(code)); ok(!inside(b.scene), 'a share link with a block inside the ramp: corrected onto a surface'); books(b, 'share link');
    b.play(); const E = b.world.E0; for (let i = 0; i < 30; i++) b.tick(1 / 60); const w = b.world; ok(w.E0 === E && w.W === 0 && w.E0 - w.energy().E >= -1e-9, 'and running it gains no energy'); }
  // the presets are untouched by this (none puts a block inside anything)
  for (const p of PRESETS) { const sc = Scene.from({ els: p.els, opts: p.opts }), s0 = sc.snapshot(); ok(!Workbench.tidy(sc) && sc.snapshot() === s0, p.key + ': no block inside a solid in the preset'); } }

// ---- the rope-jerk note (2026-12-07): said when a set-up's starting speeds jerk the rope, gone when they no longer do ----
{ const b = new Workbench(); b.view.resize(700, 450); b.loadPreset('table'); b.select(b.scene.get(2)); b.type('vx', -5); b.world;
  ok(b.notice && /rope jerked taut at the start: Block 1 and Block 2/.test(b.notice.text) && !/\d\s*(m\/s|J)/.test(b.notice.text), 'typed away from the pulley: the bench says the rope jerked, without numbers');
  b.type('vx', 3); b.world; ok(!b.notice, 'typed toward it (the rope goes slack): the note goes'); b.endTyping();
  b.loadPreset('atwood'); b.select(b.scene.get(3)); b.type('vy', 2.5); b.endTyping(); ok(!b.notice, 'Atwood, one block thrown up: the rope goes slack, nothing to say yet');
  b.play(); for (let i = 0; i < 120 && !(b.notice && /jerked taut:/.test(b.notice.text)); i++) b.tick(1 / 60); ok(b.notice && /^The rope jerked taut: Block 1 and Block 2/.test(b.notice.text), 'when the slack rope is pulled tight during the run, that is said'); }

// ---- a wall: Add puts it on the floor past the crate, and a block brought near it is set flush against it ----
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('push'); const t = new PointerTool(b), k = b.scene.get(2), w = b.add('wall'); ok(w.kind === 'Wall' && w.y === 0 && w.x > k.x + k.w / 2 && w.normal.x === -1, 'a new wall stands on the floor, facing the crate');
  b.select(k); drag(b, t, k.pos, { x: w.x - k.w / 2 - 0.12, y: k.y }); near(k.x, w.x - k.w / 2, 1e-6, 'dragged close, the crate is flush with the wall'); near(k.y, k.h / 2, 1e-6, 'and still on the floor'); b.scene.get(3).F = 21; b.touch();
  const N = b.world.forcesOn(2).filter((f) => f.kind === 'normal'); ok(N.length === 2 && Math.abs(V.len(b.world.accel(2))) < 1e-9, 'pushed, it is held by the floor and the wall');
  drag(b, t, k.pos, { x: w.x - k.w / 2 - 0.1, y: 1.1 }); near(k.x, w.x - k.w / 2, 1e-6, 'high up too'); ok(k.y > 0.9, 'where it was put'); drag(b, t, k.pos, { x: w.x - 1, y: 1.1 }); ok(k.x < w.x - 0.9, 'and it comes away again');
  drag(b, t, k.pos, { x: w.x - k.w / 2 - 0.1, y: 1.1 }, { shift: true }); near(k.x, w.x - k.w / 2 - 0.1, 0.011, 'with Shift it goes where it is put'); }
// ---- one friction coefficient per contact: a block's card lists only those of what it touches, all in one look ----
{ const app = { bench: null, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraph() {}, typeField() {}, endField() {} };
  const card = (b, id) => { app.bench = b; b.select(b.scene.get(id)); return new Panel(app).inspector(); }, open = (k) => { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(k); return b; }, row = (r) => r.name + ':' + r.cells.map((c) => (c.isInput ? '[' + c.value + ']' : c.value)).join(',');
  const rows = (b, id) => card(b, id).muRows.map(row).join(' ');
  ok(rows(open('push'), 2) === 'Floor 1:0.4,0.3', 'a crate on a floor: the floor’s, to read'); ok(rows(open('wall'), 3) === 'Wall 1:0.6,0.4', 'a block on a wall: the wall’s'); ok(rows(open('incline'), 3) === 'Ramp 1:0.4,0.3', 'on a ramp: the ramp’s');
  const s = open('stack'); ok(rows(s, 2) === 'Floor 1:0,0 Block 2 on top:[0.5],[0.3]', 'the lower of two: the floor’s to read, its own to set, since something rests on it (' + rows(s, 2) + ')'); ok(rows(s, 3) === 'Block 1:0.5,0.3', 'the upper: those of the block underneath, the same numbers (' + rows(s, 3) + ')');
  card(s, 3).muRows[0].onPick(); ok(s.selId === 2, 'clicking the name goes to where they are set'); ok(rows(open('pair'), 3) === 'Floor 1:0,0', 'side by side with no friction between them: not listed'); ok(rows(open('atwood'), 2) === '', 'hanging: none');
  for (const p of PRESETS) { const b = open(p.key); for (const el of b.scene.els) { const c = card(b, el.id), txt = JSON.stringify([c.selFields, c.muRows, c.selChips]); ok(!/its top|\(static\)|\(kinetic\)|μs|μk/.test(txt) && !(el.type === 'block' && (c.hasChips || c.selFields.some((f) => f.isTex))), p.key + ' ' + el.type + ': one look for μ, none of its own unless it counts'); } ok(!/μs|μk/.test(p.note), p.key + ': its note too'); }
  const w = open('wall'); w.scene.get(4).F = 20; w.touch(); w.world.advance(0.3); ok(rows(w, 3) === 'Wall 1:0.6,0.4', 'while it slides'); w.world.advance(1.5); ok(rows(w, 3) === 'Wall 1:0.6,0.4 Floor 1:0,0' || rows(w, 3) === 'Floor 1:0,0 Wall 1:0.6,0.4', 'landed: the floor’s too (' + rows(w, 3) + ')'); }
done('bench');
