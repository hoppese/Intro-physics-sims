// Staged controls (?stage=N, docs/STAGED-CONTROLS.md): which controls each stage shows, All controls and back, and that
// without the option (or at the last stage) the bench is the whole bench.
const L = require('./load.js'), { Sim, Panel, Graphs, Renderer, Link, Stage, BenchParams, BenchSetup, BenchTask, ok, done } = L;
const app = (s, t) => ({ sim: s, bench: t || null, state: { showWork: true }, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {} });
const all = (s, t) => new Panel(app(s, t)).all(), names = (l) => l.map((x) => x.label).join('|');
const open = (q, n) => { const s = new Sim(); Link.apply(s, q); s.setStage(n); return s; };
const task = (setup, words, n) => { const t = new BenchTask(new Sim(), BenchParams.read('?task=1&setup=' + BenchSetup.encode(setup) + words)); t.sim.rules = t.rules; t.sim.setStage(n); return t; };
const controls = (s, t) => { const v = all(s, t), out = new Set(); if (v.actFree) out.add('activities'); for (const k of ['taskChips', 'steerChips', 'sketchChips', 'buildChips', 'tossGameChips', 'tossGChips', 'lnGameChips', 'lnGChips', 'lnKindChips', 'lnEntryChips', 'showChips']) for (const x of v[k] || []) out.add(k + ':' + x.label);
  for (const m of ['targetMenu', 'caseMenu', 'carsMenu']) for (const x of v[m].items) out.add(m + ':' + x.label); if (v.lvHasRun) out.add('clock:run'); for (const x of v.clockBtns) out.add('clock:' + (/Run|Pause/.test(x.label) ? 'run' : /×/.test(x.label) ? 'slow' : x.label));
  for (const k of ['diagFields', 'progFields', 'tossFields', 'lnFields']) for (const x of v[k] || []) if (x.isInput) out.add(k + ':' + x.tex); for (const x of v.nowRows) out.add('now:' + x.tex); for (const x of v.signRows || []) out.add('sign:' + x.tex);
  for (const r of Graphs.rowsFor(s)) out.add('graph:' + r.k); for (const f of v.infoFormulas) out.add('info:' + f.expr); return out; };
// what is written on the canvas
const canvas = () => { const t = []; return new Proxy({ __t: t }, { get: (o, k) => k === 'measureText' ? (x) => ({ width: String(x).length * 6 }) : k === 'fillText' ? (x) => t.push(String(x)) : /create.*Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } }); };
const drawn = (s) => { const g = canvas(); new Renderer().draw(g, s, 560, 560); return g.__t.join(' '); };
const LINKS = ['activity=match&task=drive&target=stand-walk&drive=v', 'activity=match&task=drive&target=turn-v&drive=a', 'activity=match&task=sketch&target=there-back&sketch=v', 'activity=cars', 'activity=program&build=velocity', 'activity=program&build=acceleration', 'activity=diagram', 'activity=toss&game=free&seed=5', 'activity=toss&game=shelf&seed=5', 'activity=toss&game=meet&seed=5', 'activity=toss&game=planet&seed=5', 'activity=launch&game=free', 'activity=launch&game=cliff&seed=5', 'activity=launch&game=target&seed=5', 'activity=launch&game=race&H=42&speed=4&angle=0'];

ok([1, 2, 3].every((n) => Stage.read('?stage=' + n) === n) && ['', '?stage=', '?stage=0', '?stage=4', '?stage=x', '?stage=-1'].every((q) => Stage.read(q) === 0), 'stage=1 to 3 are read; the last stage and nonsense are the whole bench');
for (const k of LINKS) { const q = '?' + k, a = new Sim(); Link.apply(a, q); const S = [1, 2, 3, 0].map((n) => controls(open(q, n)));
  ok([...controls(a)].join() === [...S[3]].join() && !all(open(q, 0)).showStageBtn && drawn(a) === drawn(open(q, 0)), k + ': without a stage nothing changes');
  for (const i of [0, 1, 2]) ok([...S[i]].every((c) => S[i + 1].has(c)), k + ': the next stage keeps all of stage ' + (i + 1) + ': ' + [...S[i]].filter((c) => !S[i + 1].has(c)));
  ok(S[0].size < S[1].size && S[2].size < S[3].size, k + ': stage 2 adds to stage 1, and the whole bench to stage 3');
  for (const n of [1, 2, 3]) { const s = open(q, n); s.setAll(true); ok([...controls(s)].join() === [...S[3]].join() && all(s).stagePressed === 'true', k + ' ' + n + ': All controls is the whole bench, and is lit');
    const g0 = [s.toss.g, s.launch.g], mode = s.mode; s.toggleShow('hints'); s.toggleShow('dots'); s.toggleShow('arrows'); s.toggleShow('nums'); s.speed = 0.25; if (s.mode === 'toss') s.setG(1.6); if (s.mode === 'launch') s.lnG(1.6); if (s.driving) s.setSteer('x'); s.setAll(false);
    ok([...controls(s)].join() === [...S[n - 1]].join() && (n > 1 || (!s.show.hints && s.show.arrows && s.show.nums && s.speed === 1)) && (n > 2 || (s.toss.g === g0[0] && s.launch.g === g0[1])) && (n > 1 || s.steer !== 'x'), k + ' ' + n + ': and back, nothing is left on without its button');
    s.setAll(true); s.choose(mode === 'cars' ? 'toss' : 'cars'); s.setAll(false); ok(s.mode === mode, k + ' ' + n + ': and back to the activity the page opened'); } }

// ---- stage 1: position and velocity, and no word about acceleration ----
for (const k of [LINKS[0], LINKS[2], LINKS[4], LINKS[6]]) { const s = open('?' + k, 1), v = all(s); ok(!v.showChips.length && (v.hasLever ? v.lvRunLabel + '|' : '') + names(v.clockBtns) === '▶ Run|↺' && Graphs.rowsFor(s).map((r) => r.k).join() === 'x,v' && v.actFixed && !v.actFree && !v.steerChips.length, k + ' stage 1: Run and back, x–t and v–t, no switches, no menu of activities');
  s.play(); for (let i = 0; i < 200; i++) s.tick(1 / 60); const w = all(s), said = [w.subtitle, w.note, w.noteFull, w.jumpNote, w.jumpShort, w.signHow, w.turnNote, ...w.nowRows.map((r) => r.tex), ...(w.diagFields || []).map((f) => f.label + f.tex), ...w.infoFormulas.map((f) => f.desc), ...w.targetMenu.items.map((i) => i.sub + i.title), drawn(s)].join(' ');
  ok(!/accel|aₓ|a_x|a–t/i.test(said), k + ' stage 1: acceleration is not named: ' + (said.match(/.{30}(accel|aₓ|a_x|a–t).{20}/i) || [''])[0]); }
{ const s = open('?' + LINKS[2], 1); for (let i = 0; i <= 200; i++) s.pen(i / 20, 0.3, i === 0); ok(all(s).isSketching && names(all(s).sketchChips) === 'Sketch x–t|Sketch v–t' && s.check() && isFinite(s.result.pct), 'stage 1: a sketch can be drawn and checked');
  ok(all(open('?' + LINKS[0], 1)).targetMenu.items.every((i) => i.sub === 'steer by velocity') && all(open('?' + LINKS[0], 2)).targetMenu.items.length === 9, 'stage 1: the graphs to match are x–t graphs; stage 2 has all nine'); }
// ---- stage 2 and 3 ----
{ const v = all(open('?' + LINKS[1], 2)); ok(names(v.steerChips) === 'Position (drag)|Velocity|Acceleration' && names(v.showChips) === 'Slope & area|Motion diagram|v and a arrows|Values' && v.lvRunLabel === '▶ Run' && names(v.clockBtns) === '↺|1×' && v.isSteerA, 'stage 2: the pedal, the switches, slow motion');
  ok(all(open('?' + LINKS[8], 2)).tossGChips.length === 0 && names(all(open('?' + LINKS[9], 3)).tossGChips) === 'Earth 9.8|Moon 1.6|Mars 3.7' && names(all(open('?' + LINKS[12], 3)).showChips) === 'x, y graphs|Strobe dots|Arrows|Values', 'stage 3: the planets, and a launch’s switches'); }
// ---- in a task ----
{ const HOME = { activity: 'program', program: { build: 'v', x0: 3, pieces: [{ id: 1, v: 2.4, d: 6 }, { id: 2, v: 0, d: 1 }, { id: 3, v: -2.5, d: 3.5 }] } }, t = task(HOME, '&allow=&lock=start,1,2,3.d,pieces&hide=facts,totals', 1), v = all(t.sim, t);
  ok(v.pieceRows.length === 3 && v.pieceRows[2].q.isInput && !v.pieceRows[2].d.isInput && !v.hasTotals, 'stage 1: the task’s one box is there'); t.sim.setAll(true); ok(!all(t.sim, t).hasTotals && !all(t.sim, t).pieceRows[0].facts.length && !all(t.sim, t).actFree, 'All controls does not show what a task hides, nor a way out of it');
  t.sim.setPiece(2, 'v', -4); t.reset(); t.sim.setAll(false); ok(t.sim.pieces[2].v === -2.5 && t.sim.show.arrows, 'and Reset works as before');
  const u = task(HOME, '&show=hints&hide=arrows', 1), w = all(u.sim, u); ok(names(w.showChips) === 'Slope & area' && u.sim.show.hints && !u.sim.show.arrows, 'show=hints: there at any stage; hide=arrows: gone at any stage'); }
done('stage');
