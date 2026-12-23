// The workbench, the pointer, the panel and the 2D renderer: every user-level path runs, Run / Pause / Reset behave
// as the conventions say, the Values switch hides every number, and no canvas label is written over another (or over
// the corner controls) in any preset at five canvas sizes.
const L = require('./load.js'), { Workbench, PointerTool, Renderer, Panel, PRESETS, ADD_MENU, Handles, Scene, V, ok, near, done } = L;
const grad = { addColorStop() {} };
const fake = () => { let font = 13; const texts = []; const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: String(str).length * font * 0.6 }) : k === '__texts' ? texts : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : k === 'fillText' ? (s) => texts.push(String(s)) : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
  set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } }); return g; };
const app = (b) => ({ bench: b, state: {}, renderer: new Renderer(), run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, typeField() {}, endField() {}, copyShare() {}, submitBug() {} });
const at = (b, p) => { const c = b.view.toCanvas(p); return { sx: c.x, sy: c.y, coarse: false }; };
const drag = (b, t, from, to) => { t.down(at(b, from)); for (let i = 1; i <= 6; i++) t.move(at(b, V.add(from, V.mul(V.sub(to, from), i / 6)))); t.up(at(b, to)); };

// ---- building by hand ----
{ const b = new Workbench(); b.view.resize(560, 400); for (const m of ADD_MENU) { if (!b.canAdd(m)) { ok(b.scene.ofKind(m.make.k).length === 1, 'Add: ' + m.label + ' (the bench holds one, already there)'); continue; } const p = b.add(m); ok(!!p && b.selId === p.id, 'Add: ' + m.label); }
  ok(!b.canAdd(ADD_MENU.find((m) => m.key === 'probe')) && !b.canAdd(ADD_MENU.find((m) => m.key === 'amp')), 'only one P and one Amperian loop');
  b.clear(); ok(b.scene.isEmpty, 'New clears the bench'); b.undo(); ok(b.scene.parts.length > 10, 'and undo brings it back'); }
{ const b = new Workbench(); b.view.resize(560, 400); const t = new PointerTool(b), w = b.add(ADD_MENU[0]); b.type('I', '7.5'); near(w.I, 7.5, 1e-12, 'typing I'); b.type('x', '-3'); near(w.x, -0.03, 1e-12, 'typing x in cm'); b.type('I', '999'); near(w.I, 50, 1e-12, 'a typed value is held to the box’s range');
  b.undo(); near(b.scene.get(w.id).I, 7.5, 1e-12, 'undo takes back a run of typing in one box as one step');
  b.select(w.id); b.pick({ ang: 0, tilt: -90 }); ok(b.scene.get(w.id).axis.z === -1, 'a direction chip turns the current into the page');
  const p = b.add(ADD_MENU.find((m) => m.key === 'probe')); b.select(null); drag(b, t, p.pos, { x: 0.0412, y: -0.0213 }); near(b.scene.get(p.id).x, 0.04, 1e-12, 'a dragged P snaps to 0.5 cm (x)'); near(b.scene.get(p.id).y, -0.02, 1e-12, '(y)');
  b.snap = false; drag(b, t, b.scene.get(p.id).pos, { x: 0.0512, y: 0.0307 }); near(b.scene.get(p.id).x, 0.0512, 1e-4, 'Snap off: placed freely'); b.snap = true;
  const cx = b.view.cx; t.down({ sx: 530, sy: 390 }); t.move({ sx: 480, sy: 390 }); t.up({ sx: 480, sy: 390 }); ok(b.view.cx > cx, 'dragging empty bench pans'); t.down({ sx: 530, sy: 390 }); t.up({ sx: 530, sy: 390 }); ok(b.selId === null, 'a click on empty bench deselects');
  // handles: segment ends, loop size and turn, solenoid length, a particle's aim, the Amperian loop's size
  const s = b.add(ADD_MENU.find((m) => m.key === 'seg')); b.select(s.id); const B0 = s.B; drag(b, t, B0, { x: B0.x + 0.02, y: B0.y + 0.03 }); near(b.scene.get(s.id).bx, Math.round((B0.x + 0.02) * 200) / 200, 1e-9, 'a segment’s end B moves on its own'); near(b.scene.get(s.id).ax, s.ax, 1e-12, 'and A stays');
  const lp = b.add(ADD_MENU.find((m) => m.key === 'loop')); b.select(lp.id); const hs = Handles.of(lp, b), size = hs.find((h) => h.key === 'size'), turn = hs.find((h) => h.key === 'turn');
  ok(V.dist(size.at, lp.pos) > lp.R + 0.004, 'the size handle stands clear of the ⊙'); drag(b, t, size.at, V.add(lp.pos, { x: 0, y: 0.055 + Handles.gap(lp, b), z: 0 })); near(b.scene.get(lp.id).R, 0.055, 1e-9, 'a loop’s size handle'); drag(b, t, Handles.of(b.scene.get(lp.id), b).find((h) => h.key === 'turn').at, V.add(lp.pos, { x: 0, y: 0.06, z: 0 })); near(b.scene.get(lp.id).ang, 90, 1e-9, 'and its turn handle (snapped to 15°)'); void turn;
  const so = b.add(ADD_MENU.find((m) => m.key === 'sol')); b.select(so.id); const len = Handles.of(so, b).find((h) => h.key === 'len'); drag(b, t, len.at, V.add(so.pos, { x: 0.15, y: 0, z: 0 })); near(b.scene.get(so.id).L, 0.3, 1e-9, 'a solenoid’s length handle');
  const pr = b.add(ADD_MENU.find((m) => m.key === 'particle')); b.select(pr.id); const aim = Handles.of(pr, b)[0]; drag(b, t, aim.at, V.add(pr.pos, { x: 0, y: -0.03, z: 0 })); near(b.scene.get(pr.id).ang, -90, 1e-9, 'a particle’s gold handle aims it');
  const am = b.add(ADD_MENU.find((m) => m.key === 'amp')); b.select(am.id); drag(b, t, Handles.of(am, b)[0].at, V.add(am.pos, { x: 0.065, y: 0, z: 0 })); near(b.scene.get(am.id).R, 0.065, 1e-9, 'the Amperian loop’s size handle');
  b.select(so.id); b.remove(); ok(!b.scene.get(so.id), 'Delete'); }

// ---- Run, Pause, Reset (loads still; ▶ Run / ❚❚ Pause; Reset returns to the same still frame) ----
{ const b = new Workbench(); b.view.resize(560, 400); b.loadPreset('cyclotron'); const pan = new Panel(app(b)); ok(!b.motion && !b.running && pan.toolbar().runLabel === '▶ Run', 'loads still, with ▶ Run');
  const r = new Renderer(), g0 = fake(); r.draw(g0, b, new PointerTool(b)); b.play(); ok(b.running && pan.toolbar().runLabel === '❚❚ Pause', 'Run: running, the button reads ❚❚ Pause'); for (let i = 0; i < 30; i++) b.tick(1 / 60);
  const p = b.motion.get('p1'); ok(V.dist(p.r, b.scene.get('p1').pos) > 0.005, 'the particle moves'); ok(b.motion.t > 0, 'the clock runs');
  b.pause(); const t1 = b.motion.t; b.tick(1 / 60); ok(b.motion.t === t1 && pan.toolbar().runLabel === '▶ Run', 'Pause stops it'); b.resetRun(); ok(!b.motion && !b.running, 'Reset: back to the start, still');
  b.play(); for (let i = 0; i < 10; i++) b.tick(1 / 60); b.select('p1'); b.type('v', '300'); ok(!b.motion, 'changing the set-up ends the run (back to the start)');
  b.play(); b.tick(0.1); b.setLayer('rhr', false); ok(!!b.motion, 'switching a layer does not'); b.setMode('3d'); ok(!!b.motion, 'nor does the 2D / 3D switch'); }

// ---- every preset: the panel and the renderer in every state; Values off hides every number ----
const LAYERS = Object.keys(Scene.LAYERS);
for (const p of PRESETS) { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(p.key); b.scene.opts.mode = '2d'; const t = new PointerTool(b), r = new Renderer(), a = app(b); a.renderer = r; const panel = new Panel(a);
  let fine = true; const check = (what) => { try { r.draw(fake(), b, t); panel.all(); } catch (e) { fine = false; console.log(p.key, what, e.stack.split('\n').slice(0, 3).join(' | ')); } };
  for (const vals of [true, false]) { b.showValues(vals); for (const all of [false, true]) { if (all) for (const k of LAYERS) b.scene.opts[k] = true; b.touch(); check('layers'); for (const part of b.scene.parts) { b.select(part.id); check(part.kind); } b.select(null); } }
  if (b.hasRun) { b.play(); for (let i = 0; i < 20; i++) b.tick(1 / 30); check('mid-run'); b.resetRun(); }
  ok(fine, p.key + ': the panel and the canvas draw in every state');
  b.showValues(false); b.scene.opts.axes = false; b.touch(); const g = fake(); r.draw(g, b, t); const shown = g.__texts.filter((s) => /\d\s?(µT|mT|nT|T|N\/m|N|A·m²|N·m|T·m|A|N\/C|cm)(\b|$)/.test(s) && !/^t = /.test(s));
  ok(!shown.length, p.key + ': Values off, no value on the canvas ' + JSON.stringify(shown.slice(0, 3)));
  let leak = []; for (const part of b.scene.parts) { b.select(part.id); leak = leak.concat(panel.inspector().readRows.filter((x) => /\d/.test(x.val) && !/(cm|turns\/m)$/.test(x.val) && !/^Ampère|not closed|not a steady/.test(x.val)).map((x) => x.tex + '=' + x.val)); }
  ok(!leak.length, p.key + ': Values off, no field, force or torque value in the panel ' + JSON.stringify(leak.slice(0, 3))); b.showValues(true); }

// ---- no label over another, or over the controls, in any preset, state or canvas size ----
{ for (const [W, H, Z] of [[560, 400, 0], [900, 520, 0], [700, 450, 0.6], [700, 450, 2], [360, 257, 0]]) for (const p of PRESETS) { const b = new Workbench(); b.view.resize(W, H); b.loadPreset(p.key); b.scene.opts.mode = '2d'; if (Z) { b.view.zoom = Z; b.view.auto = false; } const t = new PointerTool(b), r = new Renderer(); let worst = '';
    const look = (what) => { r.draw(fake(), b, t); const B = r.boxes, n0 = r.reserved;
      for (let i = 0; i < B.length; i++) for (let j = Math.max(i + 1, n0); j < B.length; j++) { const a = B[i], c = B[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what + ' (boxes ' + i + ', ' + j + ')'; } };
    for (const ls of [{}, { field: true, tip: true, forces: true, rhr: true }, { grid: true, marks: true }]) { Object.assign(b.scene.opts, ls); b.touch(); look('layers ' + Object.keys(ls).join('+'));
      for (const part of b.scene.parts) { b.select(part.id); look(part.kind + ' selected'); } b.select(null); }
    ok(!worst, p.key + ' at ' + W + ' x ' + H + (Z ? ', zoom ' + Z : '') + ': no label over another ' + worst); } }

// ---- a frame while dragging stays quick (node) ----
for (const key of ['solenoid', 'magnet', 'ampsol', 'twowires']) { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(key); const t = new PointerTool(b), r = new Renderer(); const q = b.scene.parts.find((p) => p.kind === 'probe' || p.kind === 'amp') || b.scene.parts[0];
  b.select(q.id); t.down(at(b, q.pos)); r.draw(fake(), b, t); const t0 = Date.now(); for (let i = 1; i <= 5; i++) { t.move(at(b, V.add(q.pos, { x: 0.003 * i, y: 0 }))); r.draw(fake(), b, t); } const ms = (Date.now() - t0) / 5; t.up(at(b, q.pos));
  ok(ms < 150, key + ': a frame while dragging takes ' + ms.toFixed(0) + ' ms (node)'); }

// ---- typed boxes are never clamped while typing (CONVENTIONS, 2026-12-07; found 2026-12-07) ----
{ const b = new Workbench(); b.view.resize(560, 400); const s = b.add(ADD_MENU.find((m) => m.key === 'sol')), L0 = s.L;
  b.type('L', '0', true); near(b.scene.get(s.id).L, L0, 1e-12, 'live: "0" on the way to "0.5" in a 1-60 cm box leaves L as it was');
  b.type('L', '1', true); near(b.scene.get(s.id).L, 0.01, 1e-12, 'live: a number inside the range is followed');
  b.type('L', '12', true); near(b.scene.get(s.id).L, 0.12, 1e-12, 'live: "12"');
  b.type('L', '120', true); near(b.scene.get(s.id).L, 0.12, 1e-12, 'live: "120" is too long: the bench keeps 12 cm');
  b.type('L', '120'); near(b.scene.get(s.id).L, 0.6, 1e-12, 'commit (Enter / leaving the box): clamped to the 60 cm top');
  b.type('L', '', true); b.type('L', 'abc', true); b.type('L', '-', true); near(b.scene.get(s.id).L, 0.6, 1e-12, 'empty, letters, a lone minus: nothing changes');
  b.type('L', ''); b.type('L', 'abc'); near(b.scene.get(s.id).L, 0.6, 1e-12, '(and committing them changes nothing either)');
  b.type('N', '-5', true); ok(b.scene.get(s.id).N > 0, 'live: a negative number of turns is not followed'); }
done('t-bench');
