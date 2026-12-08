// The workbench, the pointer, the panel and the renderer: every user-level path runs, the Values switch hides every
// number, and no canvas label is written over another (or over the corner controls).
const L = require('./load.js'), { Workbench, PointerTool, Renderer, Panel, PRESETS, ADD_MENU, Scene, Handles, Shape, V, ok, near, done } = L;
const grad = { addColorStop() {} };
// a canvas that draws nothing but notices every call (and remembers what text was written, and in what font)
const fake = () => { let font = 13; const texts = []; const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (str) => ({ width: String(str).length * font * 0.6 }) : k === '__texts' ? texts : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : k === 'fillText' ? (s) => texts.push(String(s)) : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
  set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } }); return g; };
const app = (b) => ({ bench: b, state: {}, renderer: new Renderer(), run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, typeField() {}, endField() {}, copyShare() {}, submitBug() {} });
const at = (b, p) => { const c = b.view.toCanvas(p); return { sx: c.x, sy: c.y, coarse: false }; };
const drag = (b, t, from, to) => { t.down(at(b, from)); for (let i = 1; i <= 6; i++) t.move(at(b, V.add(from, V.mul(V.sub(to, from), i / 6)))); t.up(at(b, to)); };

// ---- building by hand ----
{ const b = new Workbench(); b.view.resize(560, 400); const t = new PointerTool(b);
  for (const m of ADD_MENU) { const p = b.add(m); ok(!!p && b.selId === p.id, 'Add: ' + m.label); }
  ok(b.scene.parts.length === ADD_MENU.length - 0 - (ADD_MENU.filter((m) => m.key === 'plates').length > 1 ? 0 : 0), 'everything in the menu went on the bench (' + b.scene.parts.length + ')');
  ok(!b.canAdd(ADD_MENU.find((m) => m.key === 'probe')), 'only one P'); ok(!b.canAdd(ADD_MENU.find((m) => m.key === 'gauss')), 'only one Gaussian surface');
  b.clear(); ok(b.scene.isEmpty, 'New clears the bench'); b.undo(); ok(b.scene.parts.length > 5, 'and undo brings it back'); }
{ const b = new Workbench(); b.view.resize(560, 400); const t = new PointerTool(b); const pos = ADD_MENU[0], neg = ADD_MENU[1];
  const q1 = b.add(pos); b.type('x', '-4'); b.type('y', '0'); const q2 = b.add(neg); b.type('x', '4'); b.type('y', '0'); b.type('q', '-5');
  near(q2.q, -5e-9, 1e-18, 'typing q in nC'); near(q2.x, 0.04, 1e-12, 'typing x in cm'); b.type('q', '999'); near(q2.q, 50e-9, 1e-18, 'a typed value is held to the box’s range');
  b.undo(); near(b.scene.get(q2.id).q, -3e-9, 1e-18, 'undo takes back a run of typing in one box as one step');
  // drag a charge: it snaps to 0.5 cm and the field follows
  b.select(null); drag(b, t, b.scene.get(q1.id).pos, { x: -0.0312, y: 0.0207 }); const m1 = b.scene.get(q1.id); near(m1.x, -0.03, 1e-12, 'a dragged charge snaps to 0.5 cm (x)'); near(m1.y, 0.02, 1e-12, '(y)'); ok(b.selId === q1.id, 'and is selected');
  b.snap = false; drag(b, t, m1.pos, { x: -0.0512, y: 0.0307 }); near(b.scene.get(q1.id).x, -0.0512, 1e-4, 'Snap off: placed freely'); b.snap = true;
  // charges cannot be dropped on each other
  drag(b, t, b.scene.get(q1.id).pos, b.scene.get(q2.id).pos); ok(V.dist(b.scene.get(q1.id).pos, b.scene.get(q2.id).pos) > 0.005, 'two charges cannot sit on top of each other');
  // empty bench pans and deselects
  const cx = b.view.cx; t.down({ sx: 500, sy: 380 }); t.move({ sx: 450, sy: 380 }); t.up({ sx: 450, sy: 380 }); ok(b.view.cx > cx, 'dragging empty bench pans'); t.down({ sx: 500, sy: 380 }); t.up({ sx: 500, sy: 380 }); ok(b.selId === null, 'a click on empty bench deselects');
  // a charge dropped into metal joins it
  const c = b.add(ADD_MENU.find((m) => m.key === 'conductor')); b.type('y', '-6'); b.type('x', '0'); const before = b.scene.charges.length; b.select(q1.id); drag(b, t, b.scene.get(q1.id).pos, { x: 0.005, y: -0.06 });
  ok(b.scene.charges.length === before - 1 && Math.abs(b.scene.get(c.id).Q - 3e-9) < 1e-18 && /went into the metal/.test(b.notice.text), 'a charge let go inside a conductor joins it: its charge spreads over the metal');
  b.undo(); ok(b.scene.charges.length === before, 'and undo takes it out again');
  // handles: stretch a rod, size a body, turn the plates
  const rod = b.add(ADD_MENU.find((m) => m.key === 'rod')); b.select(rod.id); const end = Handles.of(rod)[1].at; drag(b, t, end, V.add(Handles.of(rod)[0].at, { x: 0, y: 0.1 })); near(b.scene.get(rod.id).ang, 90, 1e-9, 'a rod’s end handle turns it'); near(b.scene.get(rod.id).L, 0.1, 1e-9, 'and stretches it');
  const cc = b.scene.get(c.id); b.select(cc.id); drag(b, t, Handles.of(cc)[0].at, { x: cc.x + 0.055, y: cc.y }); near(b.scene.get(c.id).R, 0.055, 1e-9, 'a body’s handle sizes it');
  const pl = b.add(ADD_MENU.find((m) => m.key === 'plates')); b.select(pl.id); const turn = Handles.of(pl).find((h) => h.key === 'turn').at; drag(b, t, turn, V.add(pl.pos, { x: 0, y: 0.05 })); near(b.scene.get(pl.id).ang, 90, 1e-9, 'the plates’ turn handle');
  b.select(c.id); b.pick({ shape: 'potato' }); ok(b.scene.get(c.id).shape === 'potato', 'a shape chip'); b.pick({ cav: 0.5 }); ok(b.scene.get(c.id).cav === 0.5, 'a cavity'); b.pick({ ground: 1 }); ok(b.field.conds.find((k) => k.id === c.id).V === 0, 'grounded: V = 0');
  b.remove(); ok(!b.scene.get(c.id), 'Delete'); b.setUnit('µC'); ok(b.scene.opts.unit === 'µC', 'the unit switch'); }

// ---- every preset: the panel and the renderer in every state: each part selected, every layer, values on and off ----
const LAYERS = ['forces', 'tip', 'vectors', 'field', 'grid', 'lines', 'vmap', 'equip', 'axes'];
for (const p of PRESETS) { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(p.key); const t = new PointerTool(b), r = new Renderer(), a = app(b); a.renderer = r; const panel = new Panel(a);
  let fine = true; const check = (what) => { try { r.draw(fake(), b, t); panel.all(); } catch (e) { fine = false; console.log(p.key, what, e.stack.split('\n').slice(0, 3).join(' | ')); } };
  for (const vals of [true, false]) { b.showValues(vals); for (const all of [false, true]) { if (all) for (const k of LAYERS) b.scene.opts[k] = true; b.touch(); check('layers'); for (const part of b.scene.parts) { b.select(part.id); check(part.kind); } b.select(null); } }
  ok(fine, p.key + ': the panel and the canvas draw in every state');
  // Values off: no number with a unit anywhere on the canvas, or in the panel's read-outs
  b.showValues(false); b.scene.opts.axes = false; b.touch(); const g = fake(); r.draw(g, b, t); const shown = g.__texts.filter((s) => /\d\s?(N\/C|N·m²\/C|N|V|J|nC|µC)(\b|$)/.test(s));
  ok(!shown.length, p.key + ': Values off, no value on the canvas ' + JSON.stringify(shown.slice(0, 3)));
  let leak = []; for (const part of b.scene.parts) { b.select(part.id); const ins = panel.inspector(); leak = leak.concat(ins.readRows.filter((x) => /\d/.test(x.val) && !/cm$|^0 \(in the metal\)$|^⟨.*⟩ $/.test(x.val)).map((x) => x.tex + '=' + x.val)); }
  ok(!leak.length, p.key + ': Values off, no value in the panel ' + JSON.stringify(leak.slice(0, 3)));
  ok(!/\d/.test(panel.summary().summaryText.replace(/\d+ point charges/, '')), p.key + ': nor in the energy line'); b.showValues(true); }

// ---- no label over another, or over the controls, in any preset, state or canvas size ----
{ for (const [W, H, Z] of [[560, 400, 0], [900, 520, 0], [700, 450, 0.6], [700, 450, 2], [360, 257, 0]]) for (const p of PRESETS) { const b = new Workbench(); b.view.resize(W, H); b.loadPreset(p.key); if (Z) { b.view.zoom = Z; b.view.auto = false; } const t = new PointerTool(b), r = new Renderer(); let worst = '';
    const look = (what) => { r.draw(fake(), b, t); const B = r.boxes, n0 = r.reserved;
      for (let i = 0; i < B.length; i++) for (let j = Math.max(i + 1, n0); j < B.length; j++) { const a = B[i], c = B[j], ox = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0), oy = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0); if (ox > 0.5 && oy > 0.5 && !worst) worst = what + ' (boxes ' + i + ', ' + j + ')'; } };
    for (const ls of [{}, { forces: true, field: true, vectors: true, equip: true }, { forces: true, tip: true, field: true }]) { Object.assign(b.scene.opts, ls); b.touch(); look('layers ' + Object.keys(ls).join('+'));
      for (const part of b.scene.parts) { b.select(part.id); look(part.kind + ' selected'); } b.select(null); }
    ok(!worst, p.key + ' at ' + W + ' x ' + H + (Z ? ', zoom ' + Z : '') + ': no label over another ' + worst); } }

// ---- panned far from everything: the labels of things off the canvas do not pile up along its edge (bug 2026-12-07) ----
{ for (const key of ['energy', 'gauss', 'sphere', 'offpage']) for (const [dx, dy] of [[-900, 0], [900, 300], [0, -700], [600, 600]]) { const b = new Workbench(); b.view.resize(588, 420); b.loadPreset(key); Object.assign(b.scene.opts, { forces: true, field: true, vectors: true, tip: true }); b.scene.opts.mode = '2d';
    for (const p of b.scene.parts) b.select(p.id); b.view.panBy(dx, dy); b.touch(); const r = new Renderer(); r.draw(fake(), b, new PointerTool(b)); const B = r.boxes; let worst = '';
    for (let i = 0; i < B.length; i++) for (let j = Math.max(i + 1, r.reserved); j < B.length; j++) { const a = B[i], c = B[j]; if (Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) > 0.5 && Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0) > 0.5 && !worst) worst = i + ', ' + j; }
    ok(!worst, key + ' panned by ' + dx + ', ' + dy + ': no label over another ' + worst); } }

// ---- no label on the Snap / 2D / 3D pills (bug 2026-12-07: an equipotential's value sat on the 2D pill) ----
{ for (const key of ['dipole', 'like', 'plates', 'sphere']) for (const step of [0, 2, 5]) { const b = new Workbench(); b.view.resize(588, 420); b.loadPreset(key); b.scene.opts.equip = true; b.scene.opts.eqStep = step; b.touch(); const r = new Renderer(); r.draw(fake(), b, new PointerTool(b));
    const pills = { x0: 0, y0: 0, x1: 165, y1: 32 }, hit = r.boxes.slice(r.reserved).find((c) => Math.min(c.x1, pills.x1) - Math.max(c.x0, pills.x0) > 0.5 && Math.min(c.y1, pills.y1) - Math.max(c.y0, pills.y0) > 0.5);
    ok(!hit, key + ', ΔV ' + (step || 'auto') + ': no label on the Snap / 2D / 3D pills ' + (hit ? JSON.stringify(hit) : '')); } }

// ---- the heavy layers keep up while dragging (coarse) ----
{ for (const key of ['cage', 'condins', 'sphere']) { const b = new Workbench(); b.view.resize(560, 400); b.loadPreset(key); const t = new PointerTool(b), r = new Renderer(); b.scene.opts.lines = b.scene.opts.equip = true; b.touch();
    const q = b.scene.charges[0] || b.scene.ofKind('conductor')[0]; b.select(q.id); t.down(at(b, q.pos)); r.draw(fake(), b, t); const t0 = Date.now(); for (let i = 1; i <= 5; i++) { t.move(at(b, V.add(q.pos, { x: 0.002 * i, y: 0 }))); r.draw(fake(), b, t); } const ms = (Date.now() - t0) / 5; t.up(at(b, q.pos));
    ok(ms < 120, key + ': a frame while dragging takes ' + ms.toFixed(0) + ' ms (node)'); } }
done('t-bench');
