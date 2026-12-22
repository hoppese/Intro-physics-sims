// The picture and the panel: every world and preset draws without error at two sizes, before, during and after a run,
// with every toggle and the values hidden; no label covers another; the graphs draw in every tab; the editing calls
// (drag, v⃗₀ handle, typed values, add, delete) do what they say; the share link round-trips; it loads paused.
const L = require('./load.js'), { V, Fmt, Lab, Renderer, Graphs, Panel, Link, PRESETS, MODES, ok, near, done } = L;
let font = 12; const grad = { addColorStop() {} };
const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
  set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
const app = (lab) => ({ lab, state: {}, big: false, detail: false, toggleDetail() {}, graphs: new Graphs(), run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraph() {}, zoom() {}, copyShare() {}, submitBug() {} });
const r = new Renderer(), gr = new Graphs();
for (const mode of Object.keys(PRESETS)) for (const p of PRESETS[mode]) { const lab = new Lab(); lab.load(mode, p.key); const panel = new Panel(app(lab)), tag = mode + '/' + p.key; let fine = true, worst = '';
  const look = (what) => { for (const [W, H] of [[600, 400], [360, 300]]) { lab.view.resize(W, H); try { r.draw(g, lab); panel.all(); for (const k of ['momentum', 'force', 'energy']) { lab.graph = k; gr.draw(g, lab, W, 200); } lab.graph = 'momentum'; } catch (e) { fine = false; console.log(tag, what, e.stack.split('\n').slice(0, 3).join(' | ')); return; }
      const B = r.placed; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5 && !worst) worst = what + ' ' + W + 'x' + H; } } };
  look('start'); lab.select(lab.setup.bodies[0].id); look('selected'); for (const k of Object.keys(lab.show)) { lab.toggleShow(k); look('toggle ' + k); lab.toggleShow(k); }
  lab.hide(true); lab.play(); for (let i = 0; i < 30; i++) lab.tick(1 / 60); look('hidden'); lab.hide(false);
  for (let i = 0; i < 1200 && lab.playing; i++) { lab.tick(1 / 60); if (i % 25 === 0) look('running ' + i); } look('end'); lab.close = true; look('close-up'); lab.close = false;
  ok(fine, tag + ': draws (canvas, panel, graphs) in every state'); ok(!worst, tag + ': no label covers another' + (worst ? ' (' + worst + ')' : ''));
  ok(r.hits.length === lab.world.main.length, tag + ': every body can be clicked'); }

// loads paused; Run, then Reset, starts again
{ const s = new Lab(); ok(!s.playing && s.time === 0 && s.mode === 'track', 'loads paused at t = 0, on the track'); const x0 = s.world.main[0].p.x; s.play(); for (let i = 0; i < 30; i++) s.tick(1 / 60); ok(s.world.main[0].p.x > x0 + 0.1, 'Run moves it');
  s.reset(); ok(!s.playing && s.time === 0 && s.world.main[0].p.x === x0, 'Reset puts it back, paused'); }
// editing: drag a body (snapped, kept clear of the others), drag its arrow tip, type values, add and delete
{ const s = new Lab(); s.load('track', 'equal'); s.place('A', { x: 0.123, y: 0.5 }); const A = s.body('A'); ok(Math.abs(A.x - s.body('B').x) >= 0.18 - 1e-9 && Math.abs(A.x * 100 - Math.round(A.x * 100)) < 0.2, 'track: a cart dropped on another is set down clear of it (x = ' + A.x + ')'); ok(A.y === 0, 'track: carts stay on the track');
  s.place('A', { x: -0.6, y: 0 }); near(s.body('A').x, -0.6, 1e-9, 'track: drag to a clear spot');
  s.setV0('A', { x: 0.734, y: 2 }); near(s.body('A').vx, 0.73, 1e-9, 'track: the arrow tip sets v₀ (to 0.01 m/s)'); ok(s.body('A').vy === 0, 'track: no v_y');
  s.setField('A', 'm', '0.65'); near(s.body('A').m, 0.65, 1e-12, 'typed mass'); s.setVec('B', 'v', 'x', '-0.2'); near(s.body('B').vx, -0.2, 1e-12, 'typed v₀x'); ok(s.world.t === 0 && s.setup.edited, 'an edit starts again, marked as changed');
  const id = s.add(); ok(id === 'C' && s.setup.bodies.length === 3 && s.world.main.length === 3, 'add a third cart'); const C = s.body('C'); ok(s.setup.bodies.every((o) => o === C || Math.abs(o.x - C.x) >= o.R + C.R), 'the new cart is clear of the others');
  s.remove('C'); ok(s.setup.bodies.length === 2, 'delete it'); }
{ const s = new Lab(); s.load('table', 'pool'); s.place('A', { x: 0.01, y: 0.06 }); const A = s.body('A'), B = s.body('B'); ok(V.dist(A, B) >= A.R + B.R - 1e-9, 'table: a puck dropped on another is pushed clear');
  s.setVec('A', 'r', 'y', '0.3'); near(s.body('A').y, 0.3, 1e-12, 'table: typed r₀y'); }
{ const s = new Lab(); s.load('space', 'moon'); s.setVec('B', 'v', 'y', '0.9'); near(s.body('B').vy, 900, 1e-9, 'space: v₀ typed in km/s, kept in m/s'); s.setField('B', 'm', '1e23'); near(s.body('B').m, 1e23, 1, 'space: mass in e-notation'); }
{ const s = new Lab(); s.load('space', 'rocket'); s.setField('A', 'fuel', '600'); near(s.body('A').m, 1050, 1e-9, 'rocket: less fuel, less mass'); s.setField('A', 'u', '3'); near(s.body('A').rocket.u, 3000, 1e-9, 'rocket: exhaust speed in km/s'); }
{ const s = new Lab(); s.load('track', 'explosion'); s.place('A', { x: -0.5, y: 0 }); near(s.body('B').x - s.body('A').x, 0.2, 1e-9, 'a latched pair moves together'); s.setCharge('E', '0.3'); near(s.setup.charges[0].E, 0.3, 1e-12, 'spring energy typed'); }
// Numbers off: every arrow keeps its symbol but loses its number; on again, the numbers are back; the link carries it
{ const vals = (lab) => { lab.view.resize(600, 400); r.draw(g, lab); return r.labels.filter((l) => l.runs.some((x) => x.val || / = /.test(x.t))).length; };
  for (const [mode, key] of [['track', 'equal'], ['table', 'glancing'], ['space', 'moon'], ['space', 'rocket']]) { const lab = new Lab(); lab.load(mode, key); lab.show.v = true; lab.play(); for (let i = 0; i < 90; i++) lab.tick(1 / 60);
    const on = vals(lab), syms = r.labels.length; lab.toggleShow('nums'); const off = vals(lab); ok(on > 0 && off === 0 && r.labels.length === syms, mode + '/' + key + ': Numbers off keeps every arrow label, without its number');
    lab.toggleShow('nums'); ok(vals(lab) === on, mode + '/' + key + ': and on again brings them back'); }
  const a = new Lab(); a.load('table', 'pool'); a.toggleShow('nums'); const u = Link.url(a), b = new Lab(); Link.apply(b, u.slice(u.indexOf('?'))); ok(u.includes('values=0') && b.show.nums === false, 'share link: Numbers off comes back off');
  const c = new Lab(); c.load('table', 'pool'); ok(!Link.url(c).includes('values') && c.show.nums, 'Numbers are on by default, and not in the link'); }
// the share link: everything comes back; values are clamped; a cache-buster ?v=3 changes nothing
{ const a = new Lab(); a.load('table', 'glancing'); a.setE(0.55); a.setVec('A', 'v', 'y', '0.25'); a.hide(true); const url = Link.url(a, true), b = new Lab(); Link.apply(b, url.slice(url.indexOf('?')));
  ok(b.mode === 'table' && b.setup.preset === 'glancing' && b.setup.e === 0.55 && Math.abs(b.body('A').vy - 0.25) < 1e-9 && b.hidden, 'share link: the setup comes back as it was');
  ok(JSON.stringify(b.setup.bodies.map((x) => [x.m, x.x, x.y, x.vx, x.vy, x.R])) === JSON.stringify(a.setup.bodies.map((x) => [x.m, x.x, x.y, x.vx, x.vy, x.R])), 'share link: every body exactly');
  const c = new Lab(); Link.apply(c, '?mode=track&preset=sticky'); ok(c.mode === 'track' && c.setup.preset === 'sticky' && !c.setup.edited, 'share link: a preset by name');
  const d = new Lab(); Link.apply(d, '?v=3&mode=space&preset=pluto'); ok(d.setup.preset === 'pluto' && !d.setup.edited, 'share link: ?v=3 is not a setting');
  const e = new Lab(); Link.apply(e, '?mode=nonsense'); ok(e.mode === 'track' && e.setup.preset === 'equal', 'share link: nonsense leaves the default');
  const f = new Lab(); Link.apply(f, '?mode=track&preset=equal&restitution=7&bodies=A,0.5,-0.9,3,0.8,9,0.09;B,0.5,0.1,0,0,0,0.09'); ok(f.setup.e === 1 && f.body('A').y === 0 && f.body('A').vy === 0, 'share link: values clamped, carts kept on the track'); }
// the panel's table: ✓ momentum kept after a run; values hidden after the start when asked
{ const s = new Lab(); s.load('table', 'crossing'); s.play(); for (let i = 0; i < 600 && s.playing; i++) s.tick(1 / 60); const t = new Panel(app(s)).table(); ok(t.briefRows.some((r) => r.name === 'Total' && /\s✓$/.test(r.p)), 'table: total momentum before → now, ✓ kept');
  s.hide(true); const h = new Panel(app(s)).table(); ok(h.tableRows.filter((x) => x.isPair && x.label === 'now').every((x) => x.val === Fmt.HIDE) && h.tableRows.some((x) => x.isPair), 'hidden: every “now” value is hidden'); }
// an arrow-tip handle maps back to the velocity it shows (arrows start at the body's edge on the table)
{ const s = new Lab(); s.load('table', 'glancing'); s.view.resize(600, 400); r.draw(g, s); const h = r.handles.find((q) => q.id === 'A'), dx = h.x - h.ax, dy = h.y - h.ay, l = Math.hypot(dx, dy), m = (l - h.gap) / h.k;
  near(dx / l * m, 1.8, 1e-9, 'handle: its tip reads back as v₀x'); near(-dy / l * m, 0, 1e-9, 'handle: and v₀y'); ok(h.gap > 0, 'handle: the arrow starts at the puck’s edge'); }
// the panel stays short: a bounded number of rows whatever the world (so it fits beside the canvas)
for (const mode of Object.keys(PRESETS)) for (const p of PRESETS[mode]) { const lab = new Lab(); lab.load(mode, p.key); lab.select(lab.setup.bodies[0].id); const v = new Panel(app(lab)).all();
  const n = v.briefRows.length + v.tableChecks.length + v.selFields.length + v.vecFields.length + v.barGroups.reduce((a, g) => a + g.rows.length, 0) / (v.barGroups.length || 1);
  ok(n <= 22, mode + '/' + p.key + ': the panel has at most 22 rows (' + n + ')'); ok(v.presetItems.length === PRESETS[mode].length && !v.presetsOpen, mode + '/' + p.key + ': presets in a closed menu'); }
// Values hidden (a Bridge's ?hide=1): before Run and after, nothing that gives the outcome away: no total momentum, no v_cm
// (the stuck pair's velocity), no total bar, no P_total arrow; after Run no 'now' values. The givens (each body's v and p) stay.
{ const text = (lab) => { lab.view.resize(600, 400); r.draw(g, lab); const v = new Panel(app(lab)).all();
    return JSON.stringify(v, (k, x) => (typeof x === 'function' ? undefined : x)) + ' ' + r.labels.map((l) => l.runs.map((x) => x.t).join('')).join(' | '); };
  for (const q of ['mode=track&preset=sticky&hide=1', 'mode=track&preset=equal&hide=1', 'mode=track&preset=explosion&hide=1', 'mode=table&preset=crossing&hide=1']) { const lab = new Lab(); Link.apply(lab, '?' + q);
    const B = lab.before, M = lab.world.M, L = lab.M.L, cm = Fmt.sig(V.len(B.P) / M / L), P = Fmt.sig(V.len(B.P)), given = B.bodies.flatMap((b) => [Fmt.sig(V.len(b.v) / L), Fmt.sig(V.len(b.p))]);
    ok(lab.hidden, q + ': values hidden');
    let t;
    const labels = () => r.labels.map((l) => l.runs.map((x) => x.t).join('')); text(lab);
    ok(!labels().some((x) => x.startsWith('Ptotal')), q + ': no P_total arrow before Run');
    t = text(lab); ok(given.includes(cm) || !t.includes(cm), q + ': v_cm (' + cm + ') not shown before Run');
    ok(given.includes(P) || !t.includes(P), q + ': total momentum (' + P + ') not shown before Run');
    ok(given.every((x) => t.includes(x)), q + ': the givens (each v₀ and p₀) are shown');
    const bars = new Panel(app(lab)).all().barGroups; ok(bars.every((gp) => !gp.rows.some((x) => x.name === 'total')), q + ': no total momentum bar');
    lab.play(); for (let i = 0; i < 1200 && lab.playing; i++) lab.tick(1 / 60); lab.playing = false;
    const after = lab.world.main.flatMap((b) => [Fmt.sig(V.len(b.v) / L), Fmt.sig(b.m * V.len(b.v))]).filter((x) => !given.includes(x) && x !== '0');
    t = text(lab); ok(after.every((x) => !t.includes(x)), q + ': after Run, no after values (' + after.join(', ') + ')');
    ok((given.includes(cm) || !t.includes(cm)) && !labels().some((x) => x.startsWith('Ptotal')), q + ': after Run, still no v_cm or P_total');
    lab.hide(false); t = text(lab); ok(t.includes(cm) && t.includes(P) && after.every((x) => t.includes(x)) && labels().some((x) => x.startsWith('Ptotal')), q + ': Show values brings them all back'); } }
// ?hide=forces on the open bench (Bridge 36): opens with the Forces button off and no force arrow, and the button turns them on
{ const forces = (lab) => { lab.view.resize(600, 400); r.draw(g, lab); return r.labels.map((l) => l.runs.map((x) => x.t).join('')).filter((x) => x.startsWith('F')); };
  const chip = (lab) => new Panel(app(lab)).all().showChips.find((c) => c.label === 'Forces'), open = (q) => { const lab = new Lab(); Link.apply(lab, q); return lab; };
  const plain = open('?mode=space&preset=moon'), lab = open('?mode=space&preset=moon&hide=forces'); ok(plain.show.forces && forces(plain).length === 2, 'moon: with no option, both forces are drawn');
  ok(!lab.show.forces && !lab.hidden && forces(lab).length === 0, 'hide=forces: no force arrow, values not hidden'); ok(chip(lab).style !== chip(plain).style, 'hide=forces: the Forces button is there and not lit');
  chip(lab).onClick(); ok(forces(lab).length === 2 && chip(lab).style === chip(plain).style, 'hide=forces: pressing Forces draws both arrows and lights the button');
  const two = open('?hide=forces,numbers'); ok(!two.show.forces && !two.show.nums && two.show.p, 'hide=forces,numbers works without a preset'); const one = open('?mode=space&preset=moon&hide=1'); ok(one.hidden && one.show.forces, 'hide=1 is unchanged'); }
// a lit button means on: what hidden values keep out of the picture is not shown lit
{ const lab = new Lab(); lab.load('track', 'chase'); ok(!lab.veils('p') && !lab.veils('P'), 'nothing veiled on the open bench'); lab.hide(true); ok(lab.veils('P') && !lab.veils('p') && !lab.veils('cm'), 'hidden: no total before Run, but p is there');
  lab.step(); ok(lab.veils('p') && lab.veils('forces') && lab.veils('P'), 'hidden, after Run: p, forces and total are veiled'); }
// the clock's row at the bottom of the picture is kept clear: the satellite can be clicked, on a phone's picture too
for (const [W, H, inset] of [[600, 400, 46], [326, 255, 86], [428, 471, 46]]) { const v = new L.View(); v.resize(W, H); v.setInset(inset); v.frame({ x: 0, y: 0, w: 2.0e7, fit: true }); const q = v.P({ x: 0, y: -7e6 }), w = v.toWorld(q.x, q.y);
  ok(q.y < H - inset - 4 && Math.abs(w.y + 7e6) < 1, W + ' x ' + H + ': the satellite is above the clock (' + Math.round(q.y) + ' of ' + (H - inset) + ')'); }
// Earth and Moon: a close-up of Earth shows the center of mass inside it, without zooming, clear of the bodies, the scale bar and the clock
for (const [W, H, inset] of [[600, 400, 46], [326, 255, 86], [428, 471, 46], [560, 440, 46]]) { const lab = new Lab(); Link.apply(lab, '?mode=space&preset=moon&hide=forces'); lab.view.resize(W, H); lab.view.setInset(inset); const R2 = new Renderer(); R2.draw(g, lab); const q = R2.inset, tag = 'moon ' + W + ' x ' + H + ': '; ok(!!q, tag + 'there is a close-up');
  if (!q) continue; const e = lab.world.main[0], d = V.dist(lab.world.cm, e.p) / e.R; near(Math.hypot(q.M.x - q.O.x, q.M.y - q.O.y) / q.r, d, 1e-9, tag + 'the marker is ' + d.toFixed(2) + ' of the way out'); ok(d > 0.6 && d < 0.85, tag + 'inside Earth');
  let jumps = 0, last = null, hit = 0, max = 0; lab.play(); for (let i = 0; i < 1300; i++) { lab.tick(1 / 60); R2.draw(g, lab); const p = R2.inset; if (!p) { hit++; continue; } if (last && (last.x0 !== p.x0 || last.y0 !== p.y0)) jumps++; last = p;
    if (R2.hits.some((h) => h.x + h.r > p.x0 && h.x - h.r < p.x1 && h.y + h.r > p.y0 && h.y - h.r < p.y1)) hit++; max = Math.max(max, p.y1); }
  ok(hit === 0 && max <= H - inset, tag + 'always there, never over a body or the clock (' + hit + ')'); ok(jumps === 0, tag + 'and it stays put (' + jumps + ' jumps)'); }
{ const lab = new Lab(); lab.load('space', 'moon'); lab.view.resize(600, 400); const R2 = new Renderer(), has = () => { R2.draw(g, lab); return !!R2.inset; }; lab.show.cm = false; ok(!has(), 'no close-up without the center of mass'); lab.show.cm = true; ok(has(), 'it comes back');
  const q = lab.view.P(lab.world.main[0].p); lab.view.zoomAt(16, q.x, q.y); ok(!has(), 'zoomed in on Earth, no close-up is needed');
  for (const k of ['satellite', 'pluto', 'binary', 'binary2', 'rocket']) { lab.load('space', k); ok(!has(), k + ': no close-up'); } lab.load('track', 'equal'); ok(!has(), 'nor on the track'); }
done('scene');
