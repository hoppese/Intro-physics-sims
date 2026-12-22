// The picture and the panel: every activity, task, target, preset and toggle draws without error at two sizes, while
// running and after; the labels never cover each other; the share link round-trips; it loads paused.
const L = require('./load.js'), { Sim, Renderer, Panel, Link, TARGETS, Toss, Fmt, ok, near, done } = L;
let font = 12; const grad = { addColorStop() {} };
const g = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * font * 0.6 }) : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => grad : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]),
  set: (t, k, v) => { if (k === 'font') { const m = String(v).match(/(\d+(\.\d+)?)px/); if (m) font = parseFloat(m[1]); } t[k] = v; return true; } });
const app = (sim, state) => ({ sim, state: state || { showWork: true }, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, copyShare() {}, submitBug() {} });
const r = new Renderer();
const overlaps = (B) => { for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5) return [a, b]; } return null; };
function look(sim, tag) { let fine = true, worst = ''; for (const [W, H] of [[600, 600], [360, 540], [800, 660], [560, 430], [700, 470]]) { try { r.draw(g, sim, W, H); new Panel(app(sim)).all(); } catch (e) { fine = false; console.log(tag, e.stack.split('\n').slice(0, 4).join(' | ')); break; }
    const o = overlaps(r.boxes); if (o && !worst) worst = W + 'x' + H + ' ' + JSON.stringify(o.map((b) => [Math.round(b.x0), Math.round(b.y0), Math.round(b.x1), Math.round(b.y1), b.what])); }
  ok(fine, tag + ': draws'); ok(!worst, tag + ': no label covers another ' + worst); }
function runThrough(sim, tag) { look(sim, tag + ' at rest'); sim.play(); for (let i = 0; i < 1200 && sim.playing; i++) { sim.tick(1 / 60); if (i % 90 === 0) look(sim, tag + ' t=' + sim.t.toFixed(1)); } look(sim, tag + ' end');
  for (const k of ['hints', 'dots', 'arrows', 'nums']) { sim.toggleShow(k); look(sim, tag + ' ' + k); sim.toggleShow(k); } sim.seek(sim.T * 0.4); look(sim, tag + ' scrubbed back'); }

// match: drive every target (with the throttle, then dragging), and sketch each graph of each
for (const T of TARGETS) { const s = new Sim(); s.setTarget(T.key); s.throttle(0.25); runThrough(s, 'drive ' + T.key);
  { const a = new Sim(); a.setTarget(T.key); a.setSteer('a'); a.setPedal(-0.15); runThrough(a, 'pedal ' + T.key); ok(a.result && isFinite(a.result.pct), 'pedal ' + T.key + ': scored'); } ok(s.result && isFinite(s.result.pct), 'drive ' + T.key + ': scored');
  const d = new Sim(); d.setTarget(T.key); d.setSteer('x'); d.play(); for (let i = 0; i < 300; i++) { d.dragTo(1 + 0.004 * i); d.tick(1 / 60); } d.release(); look(d, 'drag ' + T.key);
  for (const k of ['x', 'v']) { const s2 = new Sim(); s2.setTask('sketch'); s2.setTarget(T.key); s2.setSketchOf(k); runThrough(s2, 'sketch ' + k + ' ' + T.key); for (let i = 0; i <= 50; i++) s2.pen(i / 5, k === 'x' ? 2 : 0.1, i === 0); s2.penUp(); ok(s2.check(), 'sketch ' + T.key + ': checks'); look(s2, 'sketch checked ' + T.key);
    const p = new Panel(app(s2)).all(); ok(p.matchScore.endsWith('%'), 'sketch ' + T.key + ': the panel shows a score'); } }
// Values off: the arrows and the track keep their symbols but lose their numbers (the graphs keep their read-outs); on again, the numbers are back
{ const said = []; const was = r.say; r.say = function (runs, ...a) { said.push(runs.map((x) => x.t).join('')); return was.call(this, runs, ...a); };      // (the track's labels; the graphs' read-outs stay as they are)
  const nums = () => said.some((t) => /^([AB] +)?[xva]x? = -?[0-9]/.test(t));      // (a label on the track: not the status line's sentence)
  for (const mode of ['match', 'cars', 'program', 'diagram']) { const s = new Sim(); s.choose(mode); s.play(); for (let i = 0; i < 90; i++) s.tick(1 / 60); s.pause && s.pause();
    said.length = 0; r.draw(g, s, 700, 470); const on = nums(), arrowsOn = said.some((t) => /^vx/.test(t));
    s.toggleShow('nums'); said.length = 0; r.draw(g, s, 700, 470); ok(on && !nums(), mode + ': Values off takes the numbers off the track'); ok(!arrowsOn || said.some((t) => t === 'vx'), mode + ': the arrows keep their symbols');
    if (mode === 'cars') ok(said.includes('A') && said.includes('B'), 'cars: each car keeps its letter');
    look(s, mode + ' values off'); s.toggleShow('nums'); said.length = 0; r.draw(g, s, 700, 470); ok(nums(), mode + ': and on again they are back'); }
  r.say = was; }
{ const rt = (a) => { const url = Link.url(a), b = new Sim(); Link.apply(b, url.slice(url.indexOf('?'))); return b; }; const s = new Sim(); s.choose('cars'); s.toggleShow('nums'); const b = rt(s); ok(b.show.nums === false && Link.url(s).includes('values=0'), 'share: Values off comes back off'); ok(rt(new Sim()).show.nums === true && !Link.url(new Sim()).includes('values'), 'share: on by default, and not in the link'); }
// while sketching, nothing gives the answer away: no read-outs, no arrows, no other curves
{ const s = new Sim(); s.setTask('sketch'); s.play(); for (let i = 0; i < 120; i++) s.tick(1 / 60); const p = new Panel(app(s)).all(); ok(p.nowRows.length === 0 && p.nowHidden, 'sketching: the read-outs are hidden'); ok(s.snapshot().bodies.length === 0, 'sketching: the page reports no values'); }
// cars, program, diagram: every preset and case
for (const P of Sim.CARS) { const s = new Sim(); s.choose('cars'); s.setCars(P.key); runThrough(s, 'cars ' + P.key); }
{ const s = new Sim(); s.choose('cars'); s.setCar('B', 'v0', -40); s.setCar('A', 'a', -5); runThrough(s, 'cars reversing'); }
{ const s = new Sim(); s.choose('program'); runThrough(s, 'program'); s.addPiece(); s.setPiece(3, 'a', -1.5); s.setPiece(3, 'd', 6); runThrough(s, 'program reversing'); ok(s.prog.pieces.length === 4, 'a piece is added');
  for (let i = 0; i < 9; i++) s.addPiece(); ok(s.prog.pieces.length === Sim.MAXPIECES, 'no more than ' + Sim.MAXPIECES + ' pieces'); s.removePiece(0); ok(s.prog.pieces.length === Sim.MAXPIECES - 1, 'a piece is removed'); }
for (const C of Sim.CASES) { const s = new Sim(); s.choose('diagram'); s.setCase(C.key); runThrough(s, 'diagram ' + C.key); }
// the signs in the diagram panel
{ const s = new Sim(); s.choose('diagram'); s.setCase('down-left'); const p = new Panel(app(s)).all(); ok(p.signRows[0].val === '−' && p.signRows[1].val === '+' && /slowing/.test(p.signHow), 'slowing toward −x: v −, a +, slowing down');
  s.setCase('up-left'); ok(/speeding/.test(new Panel(app(s)).all().signHow), 'speeding up toward −x');
  s.setCase('turn'); s.seek(2); const q = new Panel(app(s)).all(); ok(/turning/.test(q.signHow) && q.signRows[0].val === '0', 'at the turning point: v = 0, turning round'); }
// the worked meeting in the panel
{ const s = new Sim(); s.choose('cars'); s.setCars('bus'); const p = new Panel(app(s)).all(); ok(p.meetLines.some((l) => /t = 4/.test(l.tex)) && p.meetLines.some((l) => /t = 20/.test(l.tex)), 'bus: both meetings are written out');
  ok(p.meetLines[2].tex.includes('-0.25t^2 + 6t - 20 = 0'), 'bus: the equation is written as on paper (' + p.meetLines[2].tex + ')');
  s.setCars('miss'); ok(new Panel(app(s)).all().meetLines.some((l) => /closest/.test(l.note)), 'miss: the closest approach is given'); }
ok(Panel.poly(1, -1, 0) === 't^2 - t' && Panel.poly(0, 0, 0) === '0' && Panel.poly(-1.25, 20, 30) === '-1.25t^2 + 20t + 30', 'polynomials are written as on paper');

// the share link: each activity comes back as it was; nonsense and out-of-range values are handled; ?v= is not a setting
const round = (a) => { const url = Link.url(a), b = new Sim(); Link.apply(b, url.slice(url.indexOf('?'))); return b; };
{ const a = new Sim(); a.setTask('sketch'); a.setTarget('turn-x'); a.setSketchOf('x'); const b = round(a); ok(b.mode === 'match' && b.task === 'sketch' && b.targetKey === 'turn-x' && b.sketchOf === 'x', 'share: a sketch task comes back'); }
{ const a = new Sim(); a.choose('cars'); a.setCars('toward'); ok(round(a).carsKey === 'toward', 'share: a car preset comes back'); a.setCar('A', 'v0', 17.5); a.setTime(33); const b = round(a); ok(b.cars.A.v0 === 17.5 && b.cars.time === 33 && b.cars.B.x0 === 300, 'share: changed cars come back'); }
{ const a = new Sim(); a.choose('program'); a.setPiece(1, 'a', 0.7); a.addPiece(); a.setProg('v0', -3); const b = round(a); ok(b.mode === 'program' && b.prog.pieces.length === 4 && b.prog.pieces[1].a === 0.7 && b.prog.v0 === -3, 'share: a program comes back'); }
{ const a = new Sim(); a.choose('diagram'); a.setDiag('a', -2.2); const b = round(a); ok(b.mode === 'diagram' && b.diag.a === -2.2 && b.diag.v0 === 3.2, 'share: a changed diagram comes back'); }
{ const b = new Sim(); Link.apply(b, '?activity=cars&velocityA=999&accelB=-80'); ok(b.cars.A.v0 === 40 && b.cars.B.a === -5, 'share: values are clamped');
  const c = new Sim(); Link.apply(c, '?v=7&activity=diagram'); ok(c.mode === 'diagram' && c.diag.v0 === 3.2, 'share: a cache-buster ?v=7 is not a velocity');
  const d = new Sim(); ok(!Link.apply(d, '?activity=nonsense') && d.mode === 'match', 'share: nonsense leaves the default'); }

// loads paused; Run moves; Reset puts it back
{ const s = new Sim(); ok(!s.playing && s.t === 0 && s.mode === 'match', 'loads paused at t = 0, matching a graph'); s.choose('program'); s.play(); for (let i = 0; i < 60; i++) s.tick(1 / 60); ok(s.t > 0.9 && s.motion().at(s.t).x > 0.5, 'Run moves it'); s.reset(); ok(!s.playing && s.t === 0, 'Reset: back to 0, paused');
  s.play(); for (let i = 0; i < 2000; i++) s.tick(1 / 60); ok(!s.playing && Math.abs(s.t - s.T) < 1e-9, 'the clock stops at the end'); s.play(); ok(s.playing && s.t === 0, 'Run at the end starts again'); }
// velocity programs: draw and run, with the spikes; switching keeps each list; the panel says what the jumps are
{ const s = new Sim(); s.choose('program'); s.setBuild('v'); runThrough(s, 'velocity program'); const p = new Panel(app(s)).all();
  ok(p.pieceRows.length === 3 && p.pieceRows[0].q.tex === 'v_x' && p.pieceRows[0].facts.length === 1 && /Δx/.test(p.pieceRows[0].facts[0].t), 'velocity pieces: vₓ and Δt, with Δx');
  ok(!p.progFields.some((f) => f.tex === 'v_{0x}'), 'velocity pieces: no starting-velocity box (the first piece sets it)'); ok(/jumps/.test(p.jumpNote), 'the jumps are explained');
  s.show.hints = true; s.seek(8); look(s, 'velocity program, slope & area'); s.setBuild('a'); const q = new Panel(app(s)).all(); ok(q.pieceRows[0].facts.length === 3 && !q.jumpNote, 'acceleration pieces: Δvₓ, Δx, vₓ after'); }
{ const a = new Sim(); a.choose('program'); a.setBuild('v'); a.setPiece(1, 'v', 0.5); a.setProg('x0', -4); const b = round(a); ok(b.byVel && b.pieces.length === 3 && b.pieces[1].v === 0.5 && b.prog.x0 === -4, 'share: a velocity program comes back');
  const c = round((() => { const z = new Sim(); z.choose('program'); return z; })()); ok(!c.byVel && c.pieces[2].a === -2.5, 'share: an acceleration program comes back'); }
// a braking car: drawn at rest after it stops, the worked solution uses x_stop
{ const s = new Sim(); s.choose('cars'); s.setCar('A', 'x0', 0); s.setCar('A', 'v0', 4); s.setCar('A', 'a', 0); s.setCar('B', 'x0', 10); s.setCar('B', 'v0', 12); s.setCar('B', 'a', -3); runThrough(s, 'cars braking');
  const L = new Panel(app(s)).all().meetLines; ok(L.some((l) => /B stops at/.test(l.tex) && /4\.00/.test(l.tex)), 'the stop is worked out: t = −v0x/ax = 4.00 s'); ok(L.some((l) => /x_\{B,\\text\{stop\}\}/.test(l.tex)), 'the meeting equation uses x_B,stop');
  ok(L.some((l) => /t = 8\.50/.test(l.tex)), 'and gives t = 8.50 s'); }
// folded, the working shows just the answers; menus list every choice and pick it
{ const s = new Sim(); s.choose('cars'); s.setCars('bus'); const p = new Panel(app(s, {})).all(); ok(p.meetLines.length === 2 && p.meetLines.every((l) => /^t = /.test(l.tex)), 'folded working: just the two answers');
  ok(/Show/.test(p.workLabel), 'and a Show the working button'); ok(p.carsMenu.items.length === Sim.CARS.length && p.carsMenu.label === 'Catch the bus (twice)', 'the setups menu');
  p.carsMenu.items[0].onClick(); ok(s.carsKey === 'chase', 'picking from the menu sets it up');
  const q = new Panel(app(s, {})).all(); ok(q.actMenu.items.length === Sim.ACTIVITIES.length && q.actMenu.label === 'Two cars, one road', 'the activity menu'); q.actMenu.items[2].onClick(); ok(s.mode === 'program', '... picks an activity');
  s.choose('match'); const r = new Panel(app(s, {})).all(); ok(r.targetMenu.items.length === TARGETS.length && r.targetMenu.tag.includes('★'), 'the targets menu, with stars');
  s.choose('diagram'); const d = new Panel(app(s, {})).all(); ok(d.caseMenu.items.length === Sim.CASES.length && d.caseMenu.label === 'Turning around', 'the cases menu'); }
// number boxes get an ASCII minus (a number input shows nothing for '−')
{ const s = new Sim(); s.choose('diagram'); const f = new Panel(app(s)).all().diagFields.find((x) => x.tex === 'a_x'); ok(f.text === '-1.6', 'a negative setting shows in its number box (' + f.text + ')'); }

// ---- toss: every game draws, waiting, running and after, on each world, values on and off; nothing gives the answer away ----
{ const tossed = (game, want, guess, g) => { const s = new Sim(); s.choose('toss'); s.toss.seed = 321; if (g) s.toss.g = g; s.setGame(game, want); if (guess != null) { s.setGuess(String(guess)); s.tossIt(); s.pause(); s.seek(0); } return s; };
  for (const g of [9.8, 1.6, 3.7]) { runThrough(tossed('free', null, null, g), 'toss free g ' + g); const sh = tossed('shelf', null, null, g); look(sh, 'shelf waiting g ' + g);
    runThrough(tossed('shelf', null, Toss.shelfV0(sh.toss.tgt.h, g), g), 'shelf hit g ' + g); runThrough(tossed('shelf', null, 3.3, g), 'shelf miss g ' + g);
    const me = tossed('meet', null, null, g); look(me, 'meet waiting g ' + g); runThrough(tossed('meet', null, Toss.meetV0(me.toss.tgt.H, me.toss.tgt.h, g), g), 'meet hit g ' + g); runThrough(tossed('meet', null, 4.1, g), 'meet never g ' + g); runThrough(tossed('meet', null, 40, g), 'meet fast g ' + g); }
  for (const seed of [1, 2, 3, 77]) { const s = new Sim(); s.choose('toss'); s.toss.seed = seed; s.setGame('planet'); runThrough(s, 'planet ' + seed); s.setGuess('5'); s.tossIt(); runThrough(s, 'planet answered ' + seed); }
  { const s = new Sim(); s.choose('toss'); s.setFree('y0', 50); s.setFree('v0', -30); runThrough(s, 'free from 50 m, thrown down'); s.setFree('y0', 0); s.setFree('v0', 30); s.setG(1.6); runThrough(s, 'free, 30 m/s on the Moon'); s.setFree('v0', -3); look(s, 'free, never leaves the ground'); }
  // waiting: no curves on the graphs, and no number in the panel or the status that is the answer
  { const s = tossed('shelf', { h: 2.37 }); const p = new Panel(app(s)).all(), v = Fmt.short(Toss.shelfV0(2.37, 9.8)); const C = r.graphs.curves(s); ok(!C.x.length && !C.v.length && !C.a.length, 'shelf waiting: nothing on the graphs');
    ok(!JSON.stringify(p).includes(v) && !Renderer.statusText(s).t.includes(v), 'shelf waiting: the answer ' + v + ' m/s is nowhere in the panel or status'); ok(p.tossVerdict.includes('first') && p.tossScore === '–', 'shelf waiting: "your first toss is scored"');
    ok(/2\.37 m above your hand/.test(p.tossTask), 'the task names the shelf height'); ok(/v_y = 0/.test(p.tossHint), 'the hint: at the top v_y = 0'); }
  { const s = tossed('meet', { H: 23.6, h: 9.42 }); const p = new Panel(app(s)).all(), v = Fmt.short(Toss.meetV0(23.6, 9.42, 9.8)), t = Fmt.short(Math.sqrt(2 * (23.6 - 9.42) / 9.8));
    ok(!JSON.stringify(p).includes(v) && !JSON.stringify(p).includes(' ' + t + ' '), 'meet waiting: neither v0 (' + v + ') nor the meeting time is shown'); ok(/23\.6 m roof/.test(p.tossTask) && /9\.42 m above the ground/.test(p.tossTask), 'meet: the task names H and h'); }
  // after a scored toss: the panel shows the result; a miss says how far off
  { const s = tossed('shelf', { h: 2.37 }, Toss.shelfV0(2.37 + 0.12, 9.8)); s.seek(s.T); const p = new Panel(app(s)).all(); ok(p.tossScore !== '100 %' && /Miss/.test(p.tossVerdict) && /12 cm too high/.test(p.tossDetail), 'shelf miss: ' + p.tossVerdict + ' / ' + p.tossDetail); }
  { const s = tossed('meet', { H: 23.6, h: 9.42 }, 6); s.seek(s.T); const p = new Panel(app(s)).all(); ok(/never reaches A/.test(p.tossDetail) && /never reaches A/.test(Renderer.statusText(s).t), 'meet: too slow says B never reaches A'); }
  // planet: a_y hidden everywhere until the answer
  { const s = tossed('planet'); s.seek(1); const p = new Panel(app(s)).all(), gs = Fmt.short(s.toss.tgt.g); ok(p.nowRows.find((q) => q.tex === 'a_y').val === '?', 'planet: the panel’s a_y is ?'); ok(!r.graphs.curves(s).a.length, 'planet: no a–t curve');
    const said = []; const was = r.say; r.say = function (runs, ...a) { said.push(runs.map((x) => x.t).join('')); return was.call(this, runs, ...a); }; r.draw(g, s, 700, 520); r.say = was;
    ok(!said.some((t) => /^a/.test(t) || t.includes(gs)), 'planet: no a_y arrow or g on the canvas'); ok(!JSON.stringify(p).includes(gs + ' m/s²'), 'planet: g is not in the panel');
    s.setGuess(String(s.toss.tgt.g * 1.1)); s.tossIt(); const q = new Panel(app(s)).all(); ok(/Miss/.test(q.tossVerdict) && /10 % high/.test(q.tossDetail) && q.nowRows.find((x) => x.tex === 'a_y').val !== '?', 'planet: a 10 % miss, then a_y shows'); }
  // the link: game, h, H, g and seed come back; nonsense is random instead
  { const rt = (a) => { const url = Link.url(a), b = new Sim(); Link.apply(b, url.slice(url.indexOf('?'))); return b; };
    const a = tossed('meet', { H: 31.4, h: 12.07 }); a.setG(3.7); const b = rt(a); ok(b.mode === 'toss' && b.toss.game === 'meet' && b.toss.tgt.H === 31.4 && b.toss.tgt.h === 12.07 && b.toss.g === 3.7, 'share: a meet target comes back');
    const c = new Sim(); Link.apply(c, '?activity=toss&game=shelf&h=2.83&seed=5'); ok(c.toss.game === 'shelf' && c.toss.tgt.h === 2.83 && c.toss.seed === 5 && c.toss.g === 9.8, 'link: ?game=shelf&h=2.83&seed=5');
    const d1 = new Sim(), d2 = new Sim(); Link.apply(d1, '?activity=toss&game=shelf&seed=812'); Link.apply(d2, '?activity=toss&game=shelf&seed=812'); ok(d1.toss.tgt.h === d2.toss.tgt.h, 'link: the same seed, the same random shelf');
    const p1 = new Sim(), p2 = new Sim(); Link.apply(p1, '?activity=toss&game=planet&seed=31'); Link.apply(p2, '?activity=toss&game=planet&seed=31&g=9.8'); ok(p1.toss.tgt.g === p2.toss.tgt.g && p1.tossG === p1.toss.tgt.g, 'link: planet by seed; g= is ignored there');
    const e = new Sim(); Link.apply(e, '?activity=toss&game=shelf&h=banana&g=-4&seed=x'); ok(e.toss.game === 'shelf' && e.toss.tgt.h >= 1.2 && e.toss.g === 9.8, 'link: nonsense h and g fall back');
    const f = new Sim(); Link.apply(f, '?activity=toss&game=meet&H=20&h=25'); ok(f.toss.tgt.H === 20 && f.toss.tgt.h < 20, 'link: a meeting above the roof is random instead (' + f.toss.tgt.h + ')');
    const k = new Sim(); Link.apply(k, '?activity=toss&game=nonsense'); ok(k.mode === 'toss' && k.toss.game === 'free', 'link: an unknown game is the free toss');
    const fr = new Sim(); Link.apply(fr, '?activity=toss&game=free&start=12.5&velocity=-4&g=1.6'); ok(fr.toss.y0 === 12.5 && fr.toss.v0 === -4 && fr.toss.g === 1.6, 'link: a free toss'); ok(rt(fr).toss.v0 === -4, 'share: a free toss comes back'); }
  { const s = tossed('shelf'); const p = new Panel(app(s, {})).all(); ok(p.tossGameChips.length === 4 && p.tossGChips.length === 3, 'toss: four games, three worlds'); p.tossGameChips[3].onClick(); ok(s.toss.game === 'planet', 'a game chip picks it');
    s.setGame('free'); const q = new Panel(app(s)).all(); ok(q.tossFields.length === 2 && q.tossFacts.length === 2 && q.tossFields[1].text === '8.4', 'free: y0 and v0, with the top and the time in the air'); } }

// ---- launch: every game draws, waiting, running and after, on each world, with each graph pair; nothing gives the answer away ----
{ const { Proj } = L, Lg = (game, want, kind, g, seed) => { const s = new Sim(); s.choose('launch'); s.launch.seed = seed || 321; if (g) s.launch.g = g; s.lnGame(game, want, kind); return s; };
  const shoot = (s, v) => { if (s.launch.game === 'race') s.lnPick(v); else s.lnGuess(String(v)); s.lnGo(); s.pause(); s.seek(0); return s; };
  const ans = (s) => Proj.answer(s.launch.game, s.launch.tgt, s.launch.g);
  for (const g of [9.8, 1.6, 3.7]) { const f = Lg('free', null, null, g); runThrough(f, 'launch free g ' + g); f.lnGraphs('x'); runThrough(f, 'launch free, position graphs, g ' + g);
    for (const [game, kind] of [['cliff'], ['target', 'ground'], ['target', 'wall']]) { const w = Lg(game, null, kind, g); look(w, game + ' ' + (kind || '') + ' waiting g ' + g); const v = ans(w);
      runThrough(shoot(Lg(game, null, kind, g), v), game + ' hit g ' + g); runThrough(shoot(Lg(game, null, kind, g), v * 0.8), game + ' short g ' + g); runThrough(shoot(Lg(game, null, kind, g), v * 1.3), game + ' long g ' + g); }
    for (const seed of [1, 2, 3, 4, 5, 6]) { const r = Lg('race', null, null, g, seed); look(r, 'race waiting ' + seed); r.lnPick('R'); look(r, 'race picked ' + seed); r.lnGo(); r.pause(); r.seek(0); runThrough(r, 'race ' + seed + ' g ' + g); } }
  { const s = Lg('free'); s.lnFree('H', 50); s.lnFree('speed', 40); s.lnFree('angle', -90); runThrough(s, 'free: straight down from 50 m'); s.lnFree('H', 0); s.lnFree('angle', 89); runThrough(s, 'free: nearly straight up');
    s.lnFree('angle', 3); s.lnFree('speed', 40); runThrough(s, 'free: low and fast'); s.lnFree('speed', 0.3); s.lnFree('angle', 60); runThrough(s, 'free: a tiny hop'); s.lnFree('speed', 0); look(s, 'free: nothing launched'); }
  { const s = shoot(Lg('cliff', { H: 58, D: 3.1 }), 0.9); runThrough(s, 'cliff: tall and close'); const t = shoot(Lg('cliff', { H: 1.2, D: 70 }), 140); runThrough(t, 'cliff: low and far'); }
  // waiting: no curves, and the answer is nowhere in the panel, the status, the canvas or what the page reports
  for (const [game, kind] of [['cliff'], ['target', 'ground'], ['target', 'wall']]) { const s = Lg(game, null, kind), v = ans(s), p = new Panel(app(s)).all(), C = r.graphs.curves(s), J = JSON.stringify(p), tag = game + ' ' + (kind || '') + ' waiting';
    const said = []; const was = r.say; r.say = function (runs, ...a) { said.push(runs.map((x) => x.t).join('')); return was.call(this, runs, ...a); }; r.draw(g, s, 700, 520); r.say = was;
    ok(Object.values(C).every((c) => !c.length), tag + ': nothing on the graphs'); ok(p.nowRows.length === 0, tag + ': no read-outs');
    for (const d of [1, 2, 3]) { const vs = Fmt.num(v, d); ok(!J.includes(vs) && !Renderer.statusText(s).t.includes(vs) && !said.some((t) => t.includes(vs)) && !JSON.stringify(s.snapshot()).includes(vs), tag + ': the answer ' + vs + ' m/s is not shown'); }
    ok(s.snapshot().bodies.length === 0, tag + ': the page reports no motion'); ok(p.lnVerdict.includes('first') && p.lnScore === '–', tag + ': "your first launch is scored"');
    ok(p.lnGiven.length >= 3 && p.lnGiven.some((x) => x.tex === 'D'), tag + ': the givens are listed'); ok(!/÷/.test(J), tag + ': no ÷ anywhere'); ok(p.lnHint && !/\\d?frac|=/.test(p.lnHint), tag + ': the hint is a sentence, not a formula'); }
  { const s = Lg('race', { H: 16.4, speed: 6.3 }), p = new Panel(app(s)).all(), J = JSON.stringify(p), t = Fmt.time(Math.sqrt(2 * 16.4 / 9.8));
    ok(!J.includes(t) && !J.includes('together,') && !/together|sooner/.test(Renderer.statusText(s).t), 'race waiting: neither the time nor the answer is shown'); ok(p.lnPickChips.length === 3 && /dropped/.test(p.lnTask) && /6\.3 m\/s, horizontally/.test(p.lnTask), 'race: three choices, and the task says how each ball leaves');
    s.lnPick('same'); s.lnGo(); s.seek(s.T); const q = new Panel(app(s)).all(); ok(/Right!/.test(q.lnVerdict) && /together/.test(q.lnDetail), 'race: "together" is right'); }
  { const s = Lg('cliff', { H: 12.4, D: 17.36 }); s.lnGuess('3'); s.lnGo(); s.tick(0.05); const p = new Panel(app(s)).all(); ok(!p.lnTally && p.lnScore === '–' && !/Miss|Hit/.test(p.lnVerdict + Renderer.statusText(s).t), 'in flight: neither the score nor the tally gives the result away');
    s.seek(s.T); ok(/0 of 1/.test(new Panel(app(s)).all().lnTally), '... once it lands, the tally counts it'); }
  // after: the result, how far off, and what changes
  { const s = Lg('cliff', { H: 12.4, D: 17.36 }), t = Math.sqrt(2 * 12.4 / 9.8); shoot(s, (17.36 - 0.42) / t); s.seek(s.T); const p = new Panel(app(s)).all();
    ok(/Miss/.test(p.lnVerdict) && /42 cm short of/.test(p.lnDetail) && /42 cm short of/.test(Renderer.statusText(s).t), 'cliff miss: ' + p.lnVerdict + ' / ' + p.lnDetail); ok(p.nowRows.length === 6 && p.nowRows[2].val === '0 m/s²' && /−9\.80/.test(p.nowRows[5].val), 'read-outs: a_x = 0, a_y = −9.80 m/s²'); }
  { const s = Lg('target', { D: 9.31, angle: 58, h: 4.37 }, 'wall'); shoot(s, Proj.wallV(9.31, 4.37 + 0.3, 58, 9.8)); s.seek(s.T); ok(/30 cm above/.test(new Panel(app(s)).all().lnDetail), 'wall miss: 30 cm above the basket'); }
  { const s = Lg('free'); const p0 = new Panel(app(s)).all(); ok(p0.lnFields.length === 3 && p0.lnFields[1].tex === 'v_0' && p0.lnFacts.every((f) => f.val === Fmt.none), 'free: height, speed, angle; the read-outs wait for the flight');
    s.lnEntry('parts'); const p1 = new Panel(app(s)).all(); ok(p1.lnFields[1].tex === 'v_{0x}' && p1.lnFields[2].tex === 'v_{0y}', 'free: or the x and y parts'); s.lnFree('vy', -3.5); s.lnFree('H', 8); ok(new Panel(app(s)).all().lnFields[2].text === '-3.5', 'a negative v0y shows with an ASCII minus');
    s.play(); for (let i = 0; i < 900 && s.playing; i++) s.tick(1 / 60); const p2 = new Panel(app(s)).all(); ok(p2.lnFacts.every((f) => f.val !== Fmt.none), 'free: after the flight, the time, the range and the top');
    ok(p2.showChips.length === 4 && p2.showChips[0].label === 'x, y graphs' && !p2.showChips.some((c) => /Slope/.test(c.label)), 'launch toolbar: graph pair, dots, arrows, values (no slope & area)'); p2.showChips[0].onClick(); ok(s.launch.graphs === 'x', '... the graph chip switches to x–t and y–t'); }
  // the link: ?activity=launch&game=free|cliff|target|race&H=&D=&h=&angle=&speed=&g=&seed=
  { const rt = (a) => { const url = Link.url(a), b = new Sim(); Link.apply(b, url.slice(url.indexOf('?'))); return b; }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    for (const [game, kind] of [['cliff'], ['target', 'ground'], ['target', 'wall'], ['race']]) for (const seed of [3, 4000]) { const a = Lg(game, null, kind, 3.7, seed), b = rt(a); ok(b.mode === 'launch' && b.launch.game === game && same(a.launch.tgt, b.launch.tgt) && b.launch.g === 3.7 && b.launch.seed === seed, 'share: ' + game + ' ' + (kind || '') + ' seed ' + seed + ' comes back'); }
    const f = Lg('free'); f.lnFree('H', 6.5); f.lnFree('speed', 11.2); f.lnFree('angle', 63); f.lnG(1.6); const fb = rt(f); ok(fb.launch.H === 6.5 && fb.launch.speed === 11.2 && fb.launch.angle === 63 && fb.launch.g === 1.6, 'share: a free launch comes back');
    const c = new Sim(); Link.apply(c, '?activity=launch&game=cliff&H=14.6&D=19.83&g=1.6&seed=12'); ok(c.mode === 'launch' && c.launch.tgt.H === 14.6 && c.launch.tgt.D === 19.83 && c.launch.g === 1.6 && c.launch.seed === 12 && c.waiting, 'link: ?game=cliff&H=14.6&D=19.83&g=1.6&seed=12');
    const t = new Sim(); Link.apply(t, '?activity=launch&game=target&D=11.37&angle=41'); ok(t.launch.tgt.kind === 'ground' && t.launch.tgt.D === 11.37 && t.launch.tgt.angle === 41, 'link: a bucket at D, fired at the angle');
    const w = new Sim(); Link.apply(w, '?activity=launch&game=target&D=9.31&angle=58&h=4.37'); ok(w.launch.tgt.kind === 'wall' && w.launch.tgt.h === 4.37 && w.launch.tgt.D === 9.31, 'link: with h, a basket on a wall');
    const w2 = new Sim(); Link.apply(w2, '?activity=launch&game=target&D=8&angle=30&h=20'); ok(w2.launch.tgt.kind === 'wall' && w2.launch.tgt.D === 8 && w2.launch.tgt.h < 8 * Math.tan(30 * Math.PI / 180), 'link: a basket out of reach is put at a random height instead (' + w2.launch.tgt.h + ')');
    const rc = new Sim(); Link.apply(rc, '?activity=launch&game=race&H=22.7&speed=7.4&angle=15'); ok(rc.launch.tgt.H === 22.7 && rc.launch.tgt.R.v === 7.4 && rc.launch.tgt.R.deg === 15 && rc.launch.tgt.L.v === 0, 'link: a race: the right ball at speed and angle, the left dropped');
    ok(same(rt(rc).launch.tgt, rc.launch.tgt), 'share: that race comes back');
    const d1 = new Sim(), d2 = new Sim(); Link.apply(d1, '?activity=launch&game=race&seed=812'); Link.apply(d2, '?activity=launch&game=race&seed=812'); ok(same(d1.launch.tgt, d2.launch.tgt), 'link: the same seed, the same race');
    const e = new Sim(); Link.apply(e, '?activity=launch&game=cliff&H=banana&D=-4&g=99&seed=x'); ok(e.launch.game === 'cliff' && e.launch.tgt.H >= 4 && e.launch.tgt.D >= 6 && e.launch.g === 9.8, 'link: nonsense H, D and g fall back to random (and Earth)');
    const k = new Sim(); Link.apply(k, '?activity=launch&game=nonsense'); ok(k.mode === 'launch' && k.launch.game === 'free', 'link: an unknown game is the free launch');
    const ff = new Sim(); Link.apply(ff, '?activity=launch&game=free&H=3.2&speed=9.5&angle=-25&g=3.7'); ok(ff.launch.H === 3.2 && ff.launch.speed === 9.5 && ff.launch.angle === -25 && ff.launch.g === 3.7, 'link: a free launch, aimed down'); }
  { const s = Lg('cliff'); const p = new Panel(app(s, {})).all(); ok(p.lnGameChips.length === 4 && p.lnGChips.length === 3 && !p.lnKindChips.length, 'launch: four games, three worlds'); p.lnGameChips[2].onClick(); ok(s.launch.game === 'target', 'a game chip picks it');
    const q = new Panel(app(s, {})).all(); ok(q.lnKindChips.length === 2, 'target: bucket or basket'); q.lnKindChips[1].onClick(); ok(s.launch.tgt.kind === 'wall', '... picks the basket'); ok(q.actMenu.items.some((it) => /projectiles/.test(it.label)), 'the activity menu lists Launch'); } }
// (a bug found in the browser) in Meet in the air, ball A's arrows were drawn over its name and its v_y label: no label
// of a ball (its name, its v_y and a_y) sits on an arrow, at any moment of a toss. (The scene's own labels, the roof and the
// meeting height, stay put and a moving ball's arrow may pass over them.)
{ let worst = '', frames = 0; for (const game of ['meet', 'shelf', 'free']) for (const seed of [3, 11, 40]) { const s = new Sim(); s.choose('toss'); s.setGame(game);
    if (game !== 'free') { s.toss.seed = seed; s.newTarget(true); s.setGuess(game === 'meet' ? '20' : '7.5'); s.tossIt(); } else s.play();
    for (let i = 0; i < 400 && s.playing; i++) { s.tick(1 / 60); if (i % 6) continue; for (const [W, H] of [[600, 600], [560, 430], [360, 540]]) { r.draw(g, s, W, H); frames++;
        for (const a of r.keep) for (const b of r.boxes.slice(r.ballFrom)) if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5 && !worst) worst = game + ' ' + W + 'x' + H + ' t=' + s.t.toFixed(2); } } }
  ok(frames > 100 && !worst, 'toss: no label on an arrow (' + (worst || frames + ' frames') + ')'); }
// a tiny or empty canvas (a frame squeezed to a sliver, a hidden tab) never throws: a context that fails like a real
// canvas does (a negative radius, a non-finite number) draws every activity at sizes down to nothing
{ const bad = (a) => a.some((x) => typeof x === 'number' && !isFinite(x));
  const strict = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: String(s).length * 7 })
    : k === 'createRadialGradient' ? (...a) => { if (bad(a) || a[2] < 0 || a[5] < 0) throw new Error('IndexSizeError: radius < 0 ' + a); return grad; }
    : k === 'arc' ? (...a) => { if (bad(a.slice(0, 5)) || a[2] < 0) throw new Error('IndexSizeError: arc radius < 0 ' + a); }
    : k === 'ellipse' ? (...a) => { if (a[2] < 0 || a[3] < 0) throw new Error('IndexSizeError: ellipse radius < 0'); }
    : k === 'createLinearGradient' ? (...a) => { if (bad(a)) throw new Error('non-finite gradient ' + a); return grad; }
    : (typeof k === 'string' && /^[a-z]/.test(k) && !(k in t) ? () => {} : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
  const sims = []; for (const m of ['match', 'cars', 'program', 'diagram', 'toss', 'launch']) { const s = new Sim(); s.choose(m); s.play(); for (let i = 0; i < 40; i++) s.tick(1 / 60); sims.push([m, s]); }
  { const s = new Sim(); s.setTask('sketch'); sims.push(['sketch', s]); }
  let fine = true, why = '';
  for (const [m, s] of sims) for (const [W, H] of [[0, 0], [1, 1], [2, 1344], [0, 600], [600, 0], [10, 10], [40, 300], [120, 80], [300, 40]]) {
    try { r.draw(strict, s, W, H); } catch (e) { if (fine) why = m + ' ' + W + 'x' + H + ': ' + e.message.slice(0, 120); fine = false; } }
  ok(fine, 'a tiny or empty canvas draws without throwing ' + why); }
// the graph a student sketches has numbers up its side to draw against (once only "0" was written), and is the tallest
{ const Gr = L.Graphs, seen = (lo, hi, px) => { const vs = Gr.ticks(lo, hi, px), out = []; for (let v = Math.ceil(lo / vs - 1e-9) * vs; v <= hi + 1e-9; v += vs) { const y = (hi - v) / (hi - lo) * px; if (y > 5 && y < px - 5) out.push(Math.round(v * 100) / 100); } return out; };
  for (const px of [80, 100, 140]) ok(seen(-1, 1.6, px).length >= 3, 'v axis at ' + px + ' px: ' + seen(-1, 1.6, px)); ok(seen(-1, 1, 56).length >= 3, 'drive v axis: ' + seen(-1, 1, 56));
  const s = new Sim(); s.setTask('sketch'); s.setSketchOf('v'); const G2 = new Gr(); G2.layout(s, { x0: 0, x1: 564, y0: 200, y1: 420 }); const [x, v, a] = G2.rows; ok(v.y1 - v.y0 > 1.6 * (x.y1 - x.y0) && Math.abs(a.y1 - 400) < 0.01, 'the sketched graph is the tallest, and the three fill the strip');
  ok(Math.abs(G2.valAt(v, G2.ty(v, 0.5)) - 0.5) < 1e-9, 'a height on it reads back as the value drawn'); }
done('scene');
