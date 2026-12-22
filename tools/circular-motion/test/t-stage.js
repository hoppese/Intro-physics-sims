// Staged controls (?stage=N, docs/STAGED-CONTROLS.md): which controls each stage shows, All controls and back, that
// without the option the bench is the whole bench, and that Hide forces leaves the acceleration alone.
const L = require('./load.js'), { Sim, Panel, SITUATIONS, Link, Stage, Renderer, TaskParams, TaskSetup, Task, ok, done } = L;
const app = (s) => ({ sim: s, state: {}, big: false, _cw: 600, run: (fn) => fn, refresh() {}, setState(x) { Object.assign(this.state, typeof x === 'function' ? x(this.state) : x); }, setCanvas() {} });
const open = (q, n) => { const s = new Sim(); Link.apply(s, q); s.setStage(n); return s; }, all = (s) => new Panel(app(s)).all();
const task = (setup, words, n) => { const s = new Sim(); Task.start(s, TaskParams.read('?task=1&setup=' + TaskSetup.encode(setup) + words)); s.setStage(n); return s; };
const names = (l) => l.map((x) => x.label).join('|'), chip = (s, label) => all(s).showChips.find((c) => c.label === label), lit = (s, label) => /#f6f0db/.test((chip(s, label) || {}).style || '');
const controls = (s) => { const v = all(s), out = new Set(); if (v.sitFree) out.add('situations'); if (v.showHideBtn) out.add('hide'); if (v.showWhy) out.add('why'); if (v.hasSnip) out.add('snip'); if (v.hasZoom) out.add('zoom');
  for (const x of v.fields) if (x.isInput) out.add('field:' + x.label); if (v.hasVariants) for (const x of v.variantChips) out.add('variant:' + x.label); if (v.hasRoads) for (const x of v.roadChips) out.add('road:' + x.label);
  for (const [i, x] of v.clockBtns.entries()) out.add('clock:' + (/Run|Pause/.test(x.label) ? 'run' : /×/.test(x.label) ? 'slow' : x.label)); for (const x of v.viewBtns) out.add('view:' + x.label); for (const x of v.showChips) out.add('show:' + x.label);
  for (const x of v.keys) out.add('key:' + x.tex.replace('a_r = v^2/r', 'a').replace('a = G M/r^2', 'a')); for (const x of v.infoFormulas) out.add('info:' + x.expr); return out; };
// everything written on the canvas (labels are drawn run by run)
const canvas = () => { const t = []; const g = new Proxy({ __t: t }, { get: (o, k) => k === 'measureText' ? (x) => ({ width: String(x).length * 7 }) : k === 'fillText' ? (x) => t.push(String(x)) : /create.*Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } }); return g; };
const drawn = (s) => { const g = canvas(), arrows = [], R = new Renderer(), was = L.G3.arrow3; L.G3.arrow3 = function (g2, P, a, b, col) { arrows.push(col); return was.apply(this, arguments); }; try { s.cam.resize(600, 440); R.draw(g, s, 600, 440); } finally { L.G3.arrow3 = was; } return { text: g.__t.join(' '), arrows }; };
const FORCE = Object.values(Renderer.FORCE).map((f) => f.col), hasForces = (s) => drawn(s).arrows.some((c) => FORCE.includes(c)), hasA = (s) => drawn(s).arrows.includes(Renderer.C.a);

ok(Stage.read('?stage=1') === 1 && Stage.read('?stage=2') === 2 && ['', '?stage=', '?stage=0', '?stage=3', '?stage=9', '?stage=x', '?stage=-1'].every((q) => Stage.read(q) === 0), 'stage=1 and 2 are read; the last stage and nonsense are the whole bench');
for (const k of Object.keys(SITUATIONS)) { const q = '?s=' + k, a = new Sim(); Link.apply(a, q); const S = [1, 2, 0].map((n) => controls(open(q, n)));
  ok([...controls(a)].join() === [...S[2]].join() && !all(open(q, 0)).showStageBtn, k + ': without a stage nothing changes');
  for (const i of [0, 1]) { ok([...S[i]].every((c) => S[i + 1].has(c)), k + ': the next stage keeps all of stage ' + (i + 1) + ': ' + [...S[i]].filter((c) => !S[i + 1].has(c))); ok(S[i].size < S[i + 1].size, k + ': and adds something'); }
  for (const n of [1, 2]) { const s = open(q, n); s.setAll(true); ok([...controls(s)].join() === [...S[2]].join() && all(s).stagePressed === 'true', k + ' ' + n + ': All controls is the whole bench, and is lit');
    s.toggleShow('comps'); s.toggleShow('axes'); s.toggleShow('nums'); s.speed = 0.25; s.view('side'); s.setAll(false); ok(!s.show.comps && !s.show.axes && s.speed === 1 && [...controls(s)].join() === [...S[n - 1]].join() && (n === 2 || s.show.nums), k + ' ' + n + ': and back, nothing is left on without its button'); } }

{ const s = open('?s=puck', 1); s.setAll(true); s.choose('ferris'); s.setAll(false); ok(s.key === 'puck' && !all(s).showWhy, 'back from All controls: the situation the page opened'); }

// ---- stage 1: velocity and acceleration, and no word about forces ----
for (const q of ['?s=puck', '?s=puck&hide=1']) { const s = open(q, 1), v = all(s); ok(names(v.showChips) === 'Velocity|Acceleration' && names(v.viewBtns) === '3D|Top' && names(v.clockBtns) === '▶ Run|↺ Reset' && names(v.fields) === 'Radius|Speed' && v.hasSnip && !v.sitFree, q + ' stage 1: Run, back, radius, speed, two arrows, two views, the string');
  const said = () => { const w = all(s); return [w.subNote, w.sitNote, w.hiddenNote, w.colWhat, s.note, ...w.checks.map((c) => c.text + c.tex), ...w.keys.map((k) => k.tex), ...w.infoFormulas.map((f) => f.desc), ...w.showChips.map((c) => c.title), drawn(s).text].join(' '); };
  ok(!/force|tension|centripetal|friction\b/i.test(said()) && !v.showWhy && !hasForces(s), q + ' stage 1: no force is named or drawn: ' + said()); if (!s.show.a) s.toggleShow('a'); ok(hasA(s) && !hasForces(s) && all(s).keys.some((k) => k.tex === 'a' && /9\.00|7\.20/.test(k.val)), q + ' stage 1: Acceleration shows the arrow and its value, and no forces');
  s.snip(); s.step(); ok(/straight on/.test(s.note) && !/force/.test(s.note), q + ' stage 1: the cut string is told without forces'); }
{ const s = open('?s=puck&hide=1', 1); ok(!lit(s, 'Acceleration') && !hasA(s), 'hide=1 at stage 1: the acceleration waits for its button (predict first)'); ok(open('?s=puck&values=0', 1).show.nums === false, 'values=0 stays'); }

// ---- Hide forces hides the forces, not the acceleration ----
for (const k of Object.keys(SITUATIONS)) { const s = open('?s=' + k, 0); s.hide(true); ok(hasA(s) && !hasForces(s) && lit(s, 'Acceleration') && !lit(s, 'Forces'), k + ': Hide forces leaves the acceleration arrow and its button on'); s.toggleShow('a'); ok(!hasA(s) && !hasForces(s), k + ': and Acceleration still turns it off');
  s.hide(false); ok(hasForces(s) && !hasA(s), k + ': Show forces brings the forces only'); const h = open('?s=' + k + '&hide=1', 0); ok(!hasA(h) && !hasForces(h) && !lit(h, 'Acceleration'), k + ': a hide=1 link opens with neither'); chip(h, 'Acceleration').onClick(); ok(hasA(h) && !hasForces(h) && h.hidden, k + ': Acceleration brings it alone');
  const g = open('?s=' + k + '&hide=1', 2); all(g).onToggleHide(); ok(hasA(g) && hasForces(g), k + ': Show forces brings both, as before'); }

// ---- in a task: hidden stays hidden ----
{ const P = { s: 'puck', mass: 0.5, radius: 0.8, speed: 2.4 }; for (const [n, w] of [[1, 'stage 1'], [2, 'stage 2'], [0, 'whole bench']]) { const s = task(P, '&allow=&lock=mass,radius&hide=forces,keys', n); const chk = (x) => { ok(!hasA(s) && !hasForces(s) && !chip(s, 'Acceleration') && !all(s).keys.some((k) => /^a/.test(k.tex)) && !all(s).showHideBtn, w + x + ': a task that hides the forces hides the acceleration too, for it is what is asked'); }; chk(''); s.setAll(true); chk(', All controls'); ok(all(s).fields.some((f) => f.label === 'Speed' && f.isInput) && s.set('v', 3), w + ': the speed can be set'); }
  const s = task(P, '&hide=forces,keys&show=acceleration', 1); ok(chip(s, 'Acceleration') && hasA(s), 'show=acceleration gives it back'); const c = task({ s: 'banked', mass: 1200, radius: 60, bank: 20, speed: 10 }, '&show=components', 2); ok(!!chip(c, 'Components') && c.show.comps, 'show=components: there at any stage'); }
{ const s = open('?s=flat&road=dry&hide=1', 2), v = all(s); ok(v.hasRoads && v.showHideBtn && v.showWhy && names(v.fields) === 'Mass|Radius|Speed' && names(v.viewBtns) === '3D|Top|Side' && v.hasZoom && !v.sitFree && names(v.showChips) === 'Velocity|Acceleration|Forces|Values', 'stage 2: forces, the road, the mass, Values, Side and zoom; not the situation menu, components or Follow'); }
done('stage');
