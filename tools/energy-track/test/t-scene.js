// The picture, the graphs and the panel: every track, rider, toggle and graph draws without error, at rest, running,
// in the air and stopped; the labels never cover each other; the share link round-trips; it loads paused.
const L = require('./load.js'), { Sim, Renderer, Graphs, Panel, Link, PRESETS, Fmt, ok, near, done } = L;
let font = 12; const grad = { addColorStop() {} };
const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
  set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
const app = (sim) => ({ sim, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraphCanvas() {}, copyShare() {}, submitBug() {} });
const r = new Renderer(), gr = new Graphs();
for (const key of Object.keys(PRESETS)) for (const rider of ['ice', 'ball', 'hollow', 'car']) for (const fr of [false, true]) {
  const sim = new Sim(); sim.choose(key); sim.setRider(rider); sim.setFriction(fr); const panel = new Panel(app(sim)), tag = key + '/' + rider + (fr ? ' friction' : ''); let fine = true, worst = '';
  const look = (what) => { for (const [W, H] of [[600, 440], [360, 264]]) { try { r.draw(g, sim, W, H); for (const k of ['time', 'x', 'normal']) { sim.graph = k; gr.draw(g, sim, W, 200); } sim.graph = 'time'; panel.all(); } catch (e) { fine = false; console.log(tag, what, e.stack.split('\n').slice(0, 3).join(' | ')); return; }
      const B = r.boxes.slice(-r.labels.length); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5 && !worst) worst = what + ' ' + W + 'x' + H; } } };
  look('at rest'); for (const k of ['height', 'trail', 'nums']) { sim.toggleShow(k); look(k); } sim.hide(true); look('hidden'); sim.hide(false);
  sim.play(); for (let i = 0; i < 60 * 14 && sim.playing; i++) { sim.tick(1 / 60); if (i % 50 === 0) look('running ' + sim.ride.st.mode); } look('end');
  if (sim.ride.rec.length > 4) { sim.seek(sim.ride.rec[Math.floor(sim.ride.rec.length / 2)].t); look('rewound'); }
  ok(fine, tag + ': draws in every state, toggle and graph'); ok(!worst, tag + ': no label covers another' + (worst ? ' (' + worst + ')' : '')); }

// the panel: the energy rows add up, and hiding takes every energy away
{ const sim = new Sim(); sim.choose('valley'); const p = new Panel(app(sim)); sim.play(); for (let i = 0; i < 40; i++) sim.tick(1 / 60);
  const e = p.energy(), val = (t) => (e.nowCells.find((c) => c.tex === t) || {}).val; ok(e.nowCells.length === 8 && /J$/.test(val('K')) && /J$/.test(val('U_g')) && /J$/.test(val('E')) && /m\/s$/.test(val('v')) && /conserved/.test(e.energyNote), 'panel: K, U_g, E beside h, v, F_N, m g, and the total is the same as at the start');
  ok(p.results().resultRows.some((x) => x.mark === '✓'), 'panel: the speed from the drop matches');
  sim.hide(true); const h = p.energy(); ok(h.nowCells.filter((c) => /J/.test(c.val)).length === 0 && !p.results().resultRows.some((x) => /sqrt/.test(x.tex)), 'panel: hidden, no energy or energy-based prediction is shown');
  ok(sim.snapshot().energy === null, 'snapshot: hidden energies are not reported'); }
{ const sim = new Sim(); sim.choose('loop'); const lines = new Panel(app(sim)).results().aheadLines.map((x) => x.t).join(' '); ok(/Lowest start/.test(lines) && /2\.5 r/.test(lines), 'panel: the loop shows its lowest start and the 2.5 r rule'); }

// Values off: the arrows, the height and the energy bars keep their symbols but lose their numbers; on again, back
{ const said = []; const rec = new Proxy(g, { get: (t, k) => k === 'fillText' ? (str) => said.push(String(str)) : t[k], set: (t, k, v) => { t[k] = v; return true; } });
  const sim = new Sim(); sim.choose('valley'); sim.toggleShow('height'); sim.play(); for (let i = 0; i < 40; i++) sim.tick(1 / 60);
  const draw = () => { said.length = 0; r.draw(rec, sim, 600, 440); const labels = r.labels.map((L) => L.runs.map((x) => x.t).join('')); for (const k of ['time', 'bars']) { sim.graph = k; gr.draw(rec, sim, 600, 200); } sim.graph = 'time'; return { labels, said: said.slice() }; };
  const num = /= ?-?[0-9]/, on = draw(); ok(on.labels.some((t) => num.test(t)) && on.labels.some((t) => /^h/.test(t) && num.test(t)), 'Values on: arrow and height labels carry numbers');
  const plain = (L) => L.filter((t) => /^-?[0-9.]+$/.test(t.trim())).length, joules = (L) => L.some((t) => /[0-9] J$/.test(t));
  ok(joules(on.said), 'Values on: the graph read-outs carry energies in J');
  sim.toggleShow('nums'); const off = draw(); ok(off.labels.length >= 3 && off.labels.every((t) => !/[0-9]/.test(t)), 'Values off: the arrows and the height keep their symbols, no numbers (' + off.labels.join(' | ') + ')');
  ok(!joules(off.said) && plain(on.said) - plain(off.said) >= 3, 'Values off: the energy bars and graph read-outs lose their numbers (the axis ticks stay)');
  ok(off.labels.some((t) => /^FG/.test(t)) && off.labels.some((t) => /^FN/.test(t)) && off.labels.some((t) => /^v/.test(t)), 'Values off: F_G, F_N and v are still labelled');
  sim.toggleShow('nums'); const back = draw(); ok(back.labels.some((t) => num.test(t)), 'Values on again: the numbers come back');
  const a = new Sim(); a.choose('loop'); a.toggleShow('nums'); const u = Link.url(a), b = new Sim(); Link.apply(b, u.slice(u.indexOf('?'))); ok(u.includes('values=0') && b.show.nums === false, 'share link: Values off comes back off');
  const c = new Sim(); Link.apply(c, '?track=loop'); ok(c.show.nums === true, 'Values is on by default'); }

// rolling: the panel splits K into K_tr and K_rot, the loop line says 2.7 r, the graphs and bars carry K_rot; Values off still strips the ball's numbers; the rider comes back in a link
{ const sim = new Sim(); sim.choose('valley'); sim.setRider('ball'); sim.play(); for (let i = 0; i < 40; i++) sim.tick(1 / 60); const p = new Panel(app(sim)), e = p.energy(), tex = e.nowCells.map((c) => c.tex);
  ok(tex.includes('K_{\\text{tr}}') && tex.includes('K_{\\text{rot}}') && /J$/.test(e.nowCells.find((c) => c.tex === 'K_{\\text{rot}}').val) && /conserved/.test(e.energyNote), 'panel: a rolling ball shows K_tr and K_rot, and E is conserved');
  ok(p.results().resultRows.some((x) => /1 \+ 2\/5/.test(x.tex) && x.mark === '✓'), 'panel: the rolling speed from the drop, with β = 2/5, matches');
  ok(/Rolls without slipping/.test(p.settings().frictionLabel), 'panel: a rolling ball has no friction switch, just the note');
  const said = []; const rec = new Proxy(g, { get: (t, k) => k === 'fillText' ? (str) => said.push(String(str)) : t[k], set: (t, k, v) => { t[k] = v; return true; } }); gr.draw(rec, sim, 600, 200); ok(said.includes('rot'), 'graph: K_rot is drawn and labelled');
  r.draw(g, sim, 600, 440); ok(r.labels.some((L) => L.runs.some((x) => x.t === 's')), 'picture: static friction f_s is drawn on the rolling ball');
  sim.toggleShow('nums'); r.draw(g, sim, 600, 440); ok(r.labels.every((L) => !/[0-9]/.test(L.runs.map((x) => x.t).join(''))), 'Values off: the rolling ball\'s arrows have no numbers');
  const l = new Sim(); l.choose('loop'); l.setRider('ball'); ok(/2\.7 r/.test(new Panel(app(l)).results().aheadLines.map((x) => x.t).join(' ')), 'panel: for a ball the loop needs 2.7 r');
  for (const k of ['ice', 'ball', 'hollow', 'car']) { const a = new Sim(); a.choose('hill'); a.setRider(k); const u = Link.url(a), b = new Sim(); Link.apply(b, u.slice(u.indexOf('?'))); ok(u.includes('rider=' + k) && b.rider === k, 'share link: rider ' + k + ' comes back'); } }

// the share link: the track (with edits), rider, settings, start and zero come back
{ const a = new Sim(); a.choose('twoHills'); a.movePoint(4, { x: 14, y: 7.9 }); a.setRider('ball'); a.set('m', 55); a.set('v0', 2.3); a.set('y0', 1.7); a.setFriction(true); a.set('mu', 0.07); a.setRelease(3.4); a.setGraph('x');
  const url = Link.url(a, true), b = new Sim(); Link.apply(b, url.slice(url.indexOf('?')));
  ok(b.key === 'twoHills' && b.custom && b.rider === 'ball' && b.vals.m === 55 && b.vals.v0 === 2.3 && b.vals.y0 === 1.7 && b.friction && b.vals.mu === 0.07 && b.hidden && b.graph === 'x', 'share link: the setup comes back');
  near(b.track.pts[4].y, 7.9, 1e-9, 'share link: the edited point comes back'); near(b.s0, 3.4, 0.02, 'share link: the start comes back');
  const c = new Sim(); Link.apply(c, '?track=loop&mass=999&speed=-4'); ok(c.key === 'loop' && c.vals.m === 200 && c.vals.v0 === 0, 'share link: values are clamped');
  const e = new Sim(); Link.apply(e, '?v=7&track=valley'); ok(e.vals.v0 === 0 && e.key === 'valley', 'share link: a cache-buster ?v=7 is not a speed');
  const d = new Sim(); Link.apply(d, '?track=nonsense&points=1:2,abc'); ok(d.key === 'hill' && !d.custom, 'share link: nonsense leaves the default'); }

// loads paused; Run moves it; Reset puts it back, paused
{ const s = new Sim(); ok(!s.playing && s.time === 0, 'loads paused at t = 0'); const p0 = s.ride.now().p; s.play(); for (let i = 0; i < 30; i++) s.tick(1 / 60); ok(Math.hypot(s.ride.now().p.x - p0.x, s.ride.now().p.y - p0.y) > 0.05, 'Run moves it');
  s.reset(); ok(!s.playing && Math.hypot(s.ride.now().p.x - p0.x, s.ride.now().p.y - p0.y) < 1e-12, 'Reset puts it back, paused'); }
// no coincidences in the defaults: no start height, mass or energy of exactly 1 (or a round match between K and U)
for (const k of Object.keys(PRESETS)) { const s = new Sim(); s.choose(k); ok(Math.abs(s.h0 - 1) > 0.05 && Math.abs(s.h0 - 9.8) > 0.05, k + ': the start height is not 1 or g'); }

// the start-height box: its range is the track's lowest and highest points rounded outward to 0.1 m; typing either end
// (or anything beyond) starts at the track's lowest or highest point, never nothing (bug: 4.5 on One hill did not take)
for (const k of Object.keys(PRESETS)) { const s = new Sim(); s.choose(k); const P = new Panel(app(s)), f = P.settings().fields.find((x) => x.label === 'Start height'), b = s.track.bounds;
  ok(s.setHeight(f.min) && Math.abs(s.h0 - b.y0) < 0.02, k + ': typing the box minimum ' + f.min + ' starts at the lowest point (' + s.h0.toFixed(3) + ')');
  ok(s.setHeight(f.max) && Math.abs(s.h0 - b.y1) < 0.02, k + ': typing the box maximum ' + f.max + ' starts at the highest point');
  ok(s.setHeight(-5) && Math.abs(s.h0 - b.y0) < 0.02 && s.setHeight(1e6) && Math.abs(s.h0 - b.y1) < 0.02, k + ': beyond the range, the ends of the range'); }

// a negative value in a number box is written with an ASCII minus (an <input type=number> shows "−1.0" as an empty box)
{ const s = new Sim(); s.set('y0', -1); const f = new Panel(app(s)).settings().fields.find((x) => x.label === 'Zero of'); ok(f.text === '-1.0' && Number(f.text) === -1, 'the zero of U_g at −1 m reads "-1.0" in its box (' + f.text + ')');
  const r = new Renderer(); r.draw(g, s, 600, 440); ok(r.zeroTag.y1 <= 440 && r.zeroTag.y0 >= 0, 'and its tag stays whole on the canvas'); }

// the Ramp: its marker, θ and the start flag, at every angle and start, Values on or off, never covering each other or the picture's edge
{ let worst = '', n = 0; for (const th of [15, 24, 33, 40]) for (const at of [0, 6, 12.5]) for (const nums of [true, false]) { const sim = new Sim(); sim.choose('ramp'); sim.set('th', th); sim.setRelease(at); if (!nums) sim.toggleShow('nums');
    for (const [W, H] of [[600, 440], [360, 264], [900, 520]]) { r.draw(g, sim, W, H); n++; const L = r.labels.length, B = r.boxes.slice(-L);
      for (let i = 0; i < B.length; i++) { const a = B[i]; if (a.x0 < 0 || a.y0 < 0 || a.x1 > W || a.y1 > H) worst = th + '° ' + W + 'x' + H + ' label off the picture';
        for (let j = i + 1; j < B.length; j++) { const b = B[j]; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5) worst = th + '° at ' + at + ' ' + W + 'x' + H; } }
      const txt = r.labels.map((x) => x.runs.map((q) => q.t).join('')); if (!txt.includes('end of ramp') || !txt.some((t) => /^θ/.test(t))) worst = 'missing marker or θ label'; if (!nums && txt.some((t) => /\d/.test(t))) worst = 'Values off still shows ' + txt.join('|'); } }
  ok(!worst, 'Ramp: the marker, θ and start labels are clear in ' + n + ' pictures' + (worst ? ' (' + worst + ')' : '')); }
{ const sim = new Sim(); sim.choose('ramp'); const p = new Panel(app(sim)); let e = p.energy(), val = (t) => (e.nowCells.find((c) => c.tex === t) || {}).val;
  ok(/J$/.test(val('K')) && /J$/.test(val('U_g')) && /J$/.test(val('E_{\\text{th}}')) && /J$/.test(val('E')), 'Ramp panel: K, U_g, E_th and E');
  ok(p.settings().fields.map((f) => f.label).join() === 'Mass,Ramp angle,Start height,Start speed,Zero of,Friction', 'Ramp panel: the angle box after the mass, μk last');
  sim.play(); for (let i = 0; i < 60 * 20 && sim.playing; i++) sim.tick(1 / 60); e = p.energy(); ok(/conserved/.test(e.energyNote), 'Ramp: K + U_g + E_th stays the same (' + e.energyNote + ')');
  const rows = p.results().resultRows; ok(rows.length === 2 && rows.every((x) => x.mark === '✓ = the ride'), 'Ramp panel: v at the end of the ramp and E_th = μk m g Δx, both ✓ against the ride');
  const u = Link.url(sim), b = new Sim(); Link.apply(b, u.slice(u.indexOf('?'))); ok(/angle=30/.test(u) && b.key === 'ramp' && b.vals.th === 30 && b.friction && b.vals.mu === 0.3 && Math.abs(b.s0 - sim.s0) < 0.01, 'share link: the Ramp, its angle and μk come back (' + u.slice(u.indexOf('?')) + ')');
  const c = new Sim(); Link.apply(c, '?track=ramp&angle=37&friction=0'); ok(c.vals.th === 37 && !c.friction, 'share link: friction=0 turns the Ramp’s friction off');
  const hid = new Sim(); hid.choose('ramp'); hid.hide(true); ok(new Panel(app(hid)).results().resultRows.length === 0, 'hidden energies: no Ramp prediction');
  const ice = new Sim(); ice.choose('hill'); ok(!new Panel(app(ice)).all().riderChips.some((c) => c.label === 'Crate'), 'the crate is offered only on the Ramp'); }

// ---- names and symbols: the force of gravity is F_G (never "mg" as a name); every symbol a student reads is typeset ----
{ const raw = (t) => /_|μ[ks](?![A-Za-z])|v⊥/.test(t);
  const runs = Renderer.rich('so friction f_k = μk m g cos θ took f_k × 9.5 m into E_th; F_N = 0; F_G = m g; U_g; ½ m v⊥² and μs', 500, 11.5, Renderer.SANS);
  ok(runs.every((q) => !raw(q.t)), 'canvas text: no underscore, no "μk", no "v⊥" left as plain text (' + runs.map((q) => q.t).join('|') + ')');
  const sub = (t) => runs.find((q) => q.t === t && q.dy > 0), it = (t) => runs.find((q) => q.t === t && /italic/.test(q.f));
  ok(sub('k') && !/italic/.test(sub('k').f) && sub('th') && !/italic/.test(sub('th').f) && sub('N') && !/italic/.test(sub('N').f) && sub('G') && !/italic/.test(sub('G').f), 'label subscripts upright: f_k, μk, E_th, F_N, F_G');
  ok(it('f') && it('μ') && it('E') && runs.some((q) => q.t === 'g' && q.dy > 0 && /italic/.test(q.f)) && sub('⊥'), 'the letters italic; the g of U_g italic; v⊥ a subscript');
  // every event card and status line of every track and rider, run to the end
  let bad = '';
  for (const key of Object.keys(PRESETS)) for (const rider of ['ice', 'ball', 'car', 'crate']) for (const fr of [false, true]) {
    const sim = new Sim(); sim.choose(key); if (rider !== 'crate' || sim.ramp) sim.setRider(rider); sim.setFriction(fr); if (key === 'ski' || key === 'halfPipe') sim.set('v0', 6); sim.set('y0', 3.3);
    sim.play(); for (let i = 0; i < 60 * 20 && sim.playing; i++) sim.tick(1 / 60);
    for (let i = 0; i < sim.events.length; i++) { const D = sim.describe(i); for (const t of [D.title, D.why, D.tally]) if (Renderer.rich(t, 500, 11.5, Renderer.SANS).some((q) => raw(q.t))) bad = key + '/' + rider + ' event ' + D.short + ': ' + t; }
    for (const t of [sim.ride.done, sim.ride.event]) if (t && Renderer.rich(t, 600, 12, Renderer.SANS).some((q) => raw(q.t))) bad = key + ' status: ' + t;
    const P = new Panel(app(sim)).all(), segs = [P.trackNoteSegs, P.editHintSegs, P.landNoteSegs, ...P.aheadLines.map((l) => l.segs)].flat();
    for (const q of segs) if (q.isText && raw(q.t)) bad = key + ' panel note: ' + q.t;
    for (const t of [P.trackNoteFull, P.editHintTitle, P.evTitle, ...P.aheadLines.map((l) => l.full), ...P.resultRows.map((x) => x.what + ' ' + x.mark), ...P.nowCells.map((c) => c.what), P.frictionTitle, P.frictionNote, P.landTitle, ...P.showChips.map((c) => c.title)]) if (/_|μ[ks](?![A-Za-z])/.test(t || '')) bad = key + ' title: ' + t;
    if (P.nowCells.some((c) => c.tex === 'm g')) bad = 'the NOW table still names the weight m g'; }
  ok(!bad, 'every card, status line, panel note and title is typeset or in words' + (bad ? ' (' + bad + ')' : ''));
  const sim = new Sim(); sim.choose('ramp'); sim.play(); for (let i = 0; i < 60 * 8 && sim.playing; i++) sim.tick(1 / 60);
  const P = new Panel(app(sim)).all(), Fg = P.nowCells.find((c) => c.tex === 'F_{\\text{G}}');
  ok(Fg && Fg.val === Fmt.N(sim.vals.m * 9.8) && /force of gravity/.test(Fg.what), 'the NOW table: F_G = m g, named the force of gravity');
  ok(P.landNoteSegs.some((q) => q.tex === 'v_{\\perp}^2') && P.landNoteSegs.some((q) => q.tex === 'E_{\\text{th}}'), 'the landing chip: ½ m v⊥² goes to E_th, typeset');
  const ev = sim.events.findIndex((e) => e.kind === 'marker'), D = sim.describe(ev); ok(/f_k = μk m g cos θ/.test(D.why) && /friction f_k/.test(D.why), 'the End-of-the-ramp card keeps its formula (typeset when drawn)');
  const segs = Panel.segs('F_N, F_G, f_k, E_th, U_g, K_rot, v_x, μk and μs'); ok(segs.filter((q) => q.isTex).map((q) => q.tex).join(' ') === 'F_{\\text{N}} F_{\\text{G}} f_{\\text{k}} E_{\\text{th}} U_{g} K_{\\text{rot}} v_{x} \\mu_{\\text{k}} \\mu_{\\text{s}}', 'Panel.segs: each symbol to TeX, labels upright');
  ok(segs.filter((q) => q.isText).map((q) => q.t).join('') === ', , , , , , ,  and ', 'Panel.segs: the words between are kept');
  ok(Panel.plain('f_k = μk F_N; E_th') === 'fₖ = μₖ the normal force; Eₜₕ', 'Panel.plain: a hover title with no underscores');
  // the normal-force graph names the force of gravity F_G
  const gs = new Sim(); gs.choose('valley'); gs.graph = 'normal'; gs.play(); for (let i = 0; i < 60; i++) gs.tick(1 / 60); const texts = []; const rec = new Proxy(g, { get: (t, k) => (k === 'fillText' ? (x) => texts.push(String(x)) : t[k]) });
  gr.draw(rec, gs, 600, 200); ok(texts.includes('G') && !texts.includes('mg'), 'the normal-force graph: F_G, not "mg"'); }

// ---- negative energies: the zero above everything, the bars hang below the axis, and nothing is drawn outside its box ----
{ const sim = new Sim(); sim.choose('valley'); sim.set('y0', 15); sim.play(); for (let i = 0; i < 90; i++) sim.tick(1 / 60); const e = sim.energy();
  ok(e.U < 0 && e.E < 0 && e.K > 0, 'with the zero above the track, U_g and E are negative, K is not');
  const at = []; const rec = new Proxy(g, { get: (t, k) => (k === 'fillText' ? (txt, x, y) => at.push({ txt: String(txt), x, y }) : k === 'roundRect' ? (x, y, w, h, rr) => at.push({ rr, y, h }) : t[k]) });
  let fine = true; try { gr.draw(rec, sim, 600, 200); sim.graph = 'x'; gr.draw(rec, sim, 600, 200); } catch (err) { fine = false; }
  ok(fine, 'the graphs draw with negative energies'); ok(at.some((q) => q.rr && q.rr[2] === 3 && q.rr[0] === 0), 'a negative bar has its rounded end at the bottom');
  const vals = at.filter((q) => q.txt && q.x > 442 && /^−?\d+$/.test(q.txt.replace(/,/g, ''))); ok(vals.length >= 3 && vals.every((q) => q.y <= 200 - Graphs.M.b), 'bar values stay inside the plot (above the symbol row)'); }

// ---- holding a stepper keeps it going (72-hold.js), on a fake clock: one step at once, the first repeat after 0.4 s, then
// about 8 a second, a little faster after a while; stops on release or at the end of the range; a quick press is one step ----
{ const { Hold } = L; let now = 0, q = []; const clock = { now: () => now, set: (f, ms) => { const t = { at: now + ms, f }; q.push(t); return t; }, clear: (t) => { q = q.filter((x) => x !== t); } };
  const advance = (ms) => { const end = now + ms; for (;;) { q.sort((a, b) => a.at - b.at); const t = q[0]; if (!t || t.at > end) break; q.shift(); now = t.at; t.f(); } now = end; };
  let n = 0; const h = new Hold(clock); h.start('step', () => { n++; }); ok(n === 1 && h.on, 'hold: one step at once'); advance(399); ok(n === 1, 'hold: nothing more before 0.4 s');
  advance(1101); ok(n >= 9 && n <= 11, 'hold 1.5 s: about 8 to 10 more steps (' + (n - 1) + ')'); const at = n; h.stop(); advance(3000); ok(n === at && !h.on, 'hold: stops on release');
  n = 0; h.start('step', () => { n++; }); h.stop(); advance(2000); ok(n === 1, 'a quick press is exactly one step');
  n = 0; h.start('next', () => { n++; return n < 4; }); advance(5000); ok(n === 4 && !h.on, 'hold: stops at the end of the range');
  n = 0; h.start('step', () => { n++; }); advance(400 + 1500); const slow = n; advance(1000); ok(n - slow >= 10, 'hold: a little faster after a second or two (' + (n - slow) + ' in the next second)'); h.stop();
  n = 0; ok(h.start('prev', () => false) === false && !h.on && q.length === 0, 'hold: a stepper already at its end does not start');
  // the bench's own steppers: ⏭ steps the clock 1/30 s and stops at the end of the run; ◀ ▶ walk the events
  const sim = new Sim(); sim.choose('valley'); sim.setFriction(true); sim.set('mu', 0.5); const P = new Panel(app(sim)).all(), step = P.clockBtns.find((b) => b.hold === 'step');
  ok(step && P.clockBtns.filter((b) => b.hold).length === 1, 'the clock: only ⏭ is a held stepper'); step.onClick({ detail: 0 }); near(sim.time, 1 / 30, 1e-9, 'a keyboard click on ⏭ is one step');
  const appH = { ...app(sim), hold: new Hold(clock) }; new Panel(appH).all().clockBtns.find((b) => b.hold === 'step').onClick({ detail: 1 }); near(sim.time, 1 / 30, 1e-9, 'a pointer click after the press does not step again'); }

done('scene');
