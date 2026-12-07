// The task protocol (docs/BENCH-TASKS.md, version 1): parameters, locks at every path plus the catch-all, the
// summary, the messages (ready, size, state with setup, event; get, reset, run, pause, load), throttling, and the
// four worked goal tests in the README, one per scene, run here exactly as written there.
const L = require('./load.js'), { V, Lab, Setup, TaskLink, Bridge, Panel, Pointer, Renderer, PRESET, presetSetup, fakeCanvas, ok, near, done } = L;
const open = (q) => TaskLink.apply(new Lab(), TaskLink.read(q));
const fakeApp = (lab) => ({ lab, state: {}, big: false, run: (fn) => fn, refresh() {}, setState() {}, setCanvas() {}, setGraphCanvas() {}, setInfoBox() {}, copyShare() {}, submitBug() {}, toggleAudio() {} });

// ---- parameters ----
{ const k = TaskLink.read('?task=1&allow=source&lock=detector,s1.phase&show=nodal&hide=values,pathdiff&wobble=3&setup=%%%'); ok(k.task && k.allow.join() === 'source' && k.lock.join() === 'detector,s1.phase' && k.hide.join() === 'values,pathdiff', 'task parameters read');
  ok(k.setup === null, 'a broken setup is ignored, not an error'); ok(TaskLink.read('?allow=').allow.length === 0 && TaskLink.read('?allow=none').allow.length === 0, 'allow= and allow=none: nothing may be added'); ok(TaskLink.read('').allow === null, 'no allow: everything'); }
{ const plain = Setup.b64(JSON.stringify({ scene: 'string', string: { L: 2, FT: 30 } })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), lab = open('?setup=' + plain); ok(lab.scene === 'string' && lab.setup.string.L === 2 && lab.setup.string.FT === 30, 'setup= takes the plain JSON form (the rest from the defaults)'); }
{ const lab = open('?preset=bigswing&sel=o2&graph=energy'); ok(lab.sel === 'o2' && lab.graph === 'energy', 'sel= and graph='); const t = open('?preset=travel&t=1.5'); near(t.time, 1.5, t.world.dt, 't= runs to that time and stops'); ok(!t.playing, 'and stays paused'); }
{ const lab = open('?preset=twosrc&view=3d'); ok(lab.is3d, 'view=3d'); const v = open('?preset=twosrc&values=0'); ok(!v.values, 'values=0'); }

// ---- task mode: no way out ----
{ const lab = open('?task=1&preset=spring'), v = new Panel(fakeApp(lab)).all(); ok(!v.showNav && v.inTask && !v.showRandom, 'task mode: no scene tabs, presets or Random problem');
  ok(!v.menuItems.some((m) => m.label === 'Share link' || m.label === 'All sims'), 'task mode: no share link or All sims'); ok(!lab.setScene('string') && lab.scene === 'osc', 'task mode: the scene is locked'); }
// ---- every lock path ----
{ const s = presetSetup(PRESET('resonance')), lab = open('?task=1&lock=mass,drive&setup=' + Setup.encode(s));
  ok(!lab.setField('o1', 'm', 1.2) && lab.setup.osc.parts[0].m === 0.5, 'a locked word refuses the field'); ok(!lab.setField('o1', 'fd', 0.9), 'drive locks f_d'); ok(lab.setField('o1', 'k', 20), 'an unlocked field changes');
  ok(!new Panel(fakeApp(lab)).card().fields.some((f) => /Mass|Driving/.test(f.label)), 'locked fields are not offered in the card');
  // the catch-all: a raw edit that breaks a lock is taken back
  ok(!lab.edit((t) => { t.osc.parts[0].m = 2; }) && lab.setup.osc.parts[0].m === 0.5, 'the catch-all refuses any edit that changes a locked value'); }
{ const lab = open('?task=1&lock=o1&preset=spring'); ok(!lab.setField('o1', 'k', 30) && !lab.remove('o1'), 'a locked part: no edits, no removing'); lab.view.resize(560, 400); lab.fit(); const r = new Renderer(), ptr = new Pointer(lab, r); r.draw(fakeCanvas(), lab);
  const m = r.handles.find((h) => h.role === 'mass'); ptr.down(m); ptr.move({ x: m.x + 50, y: m.y }); ptr.up(); near(lab.setup.osc.parts[0].x0, 0.12, 0, 'and it cannot be dragged'); }
{ const lab = open('?task=1&lock=o1.x0&preset=spring'); ok(!lab.set('o1', 'x0', 0.05), 'one setting of one part (o1.x0) is locked'); ok(lab.setField('o1', 'm', 0.7), 'the rest of o1 is not'); }
{ const lab = open('?task=1&allow=pendulum&preset=spring'); ok(lab.canAdd('pendulum') && !lab.canAdd('spring') && !lab.canAdd('hang'), 'allow= limits what may be added'); ok(lab.add('pendulum') && lab.setup.osc.parts.length === 2, 'and that may be'); ok(!lab.edit((t) => { t.osc.parts.push({ id: 'o9', kind: 'spring', m: 1, k: 10 }); }), 'the catch-all refuses an added part of a kind not allowed'); }
{ const lab = open('?task=1&allow=&preset=twosrc'); ok(!lab.canAdd('source') && !new Panel(fakeApp(lab)).adds().hasAdd, 'allow= empty: nothing to add'); }
{ const lab = open('?task=1&lock=ends,tension&preset=travel'); ok(!lab.set('right', 'kind', 'fixed') && lab.setup.string.right.kind === 'absorb', 'lock=ends: the ends stay'); ok(!lab.setField('string', 'FT', 20), 'lock=tension'); ok(lab.setField('left', 'f', 3), 'frequency still free'); }
{ const lab = open('?task=1&lock=view,tools&preset=twosrc'); ok(!lab.setDim(true), 'lock=view: no 3D'); lab.toggleRuler(); ok(!lab.ruler, 'lock=tools: no ruler'); }
{ const lab = open('?task=1&lock=gravity&preset=compare'); ok(!lab.setGravity(1.62) && lab.setup.osc.g === 9.8, 'lock=gravity'); }
{ const lab = open('?task=1&hide=values,graph,stopwatch,ruler&preset=travel'), v = new Panel(fakeApp(lab)).all(); ok(!lab.values && v.valuesLabel === 'Values hidden', 'hide=values: hidden, and the switch cannot bring them back'); v.onToggleValues(); ok(!lab.values, 'still hidden');
  ok(v.graphTabs.length === 0 && !v.showWatch && !v.showChips.some((c) => /Ruler/.test(c.label)), 'hide=graph, stopwatch, ruler');
  ok(v.readRows.every((r) => r.val === '•••'), 'every number reads •••'); v.readRows[0].onPeek(); ok(new Panel(fakeApp(lab)).readouts().readRows[0].val === '•••', 'and a task’s hidden numbers cannot be peeked'); }
{ const lab = open('?task=1&hide=pathdiff,type&preset=twosrc'), ro = new Panel(fakeApp(lab)).readouts(), rows = ro.readRows; const g = fakeCanvas(); lab.view.resize(560, 400); lab.fit(); new Renderer().draw(g, lab);
  ok(!g.__texts.some((t) => /36\.5|40\.2|0\.751/.test(t)), 'hide=pathdiff: no r₁, r₂ or Δr on the canvas (' + g.__texts.filter((t) => /=/.test(t)).join(' | ') + ')'); ok(ro.readNote === '' && !ro.hasBadge, 'hide=type: no verdict in the note or the badge'); ok(rows.find((r) => r.tex === 'r_1').val === '•••' && rows.find((r) => /lambda = v/.test(r.tex)).val !== '•••', 'hide=<word> hides just those numbers'); }
// ---- without task=1 nothing changes ----
{ const lab = open('?preset=spring'); ok(!lab.task && lab.locks.size === 0 && lab.allow === null, 'no task: no locks, no limits'); ok(lab.setField('o1', 'm', 0.9), 'everything editable'); }

// ---- the messages ----
const bridge = (q, now) => { const lab = open(q), sent = [], card = { getBoundingClientRect: () => ({ right: 918.4, bottom: 690.2 }) }; const b = new Bridge(lab, (m) => sent.push(m), () => card); return { lab, b, sent }; };
{ const { lab, b, sent } = bridge('?task=1&preset=travel'); b.start(); ok(sent[0].type === 'ready' && sent.every((m) => m.source === 'bench' && m.v === 1 && m.lab === 'waves-lab'), 'ready first; every message says who it is from');
  const sz = sent.find((m) => m.type === 'size'); ok(sz && sz.width === 919 && sz.height === 691, 'size: the card in whole CSS pixels'); const st = sent.find((m) => m.type === 'state'); ok(st && st.state && typeof st.setup === 'string', 'a state right after ready, with the setup');
  ok(Setup.normalize(Setup.decode(st.setup)).string.FT === 12, 'the setup in a state message restores the bench'); b.size(); ok(sent.filter((m) => m.type === 'size').length === 1, 'size only when it changes');
  // at most five a second, only when changed
  let t0 = Date.now() + 1000; sent.length = 0; for (let i = 0; i < 60; i++) { lab.setField('left', 'f', 3 + i * 0.01); b.pump(t0 + i * 16); } const n = sent.filter((m) => m.type === 'state').length; ok(n >= 4 && n <= 6, 'one second of edits: about five states (' + n + ')');
  b.pump(t0 + 5000); sent.length = 0; b.pump(t0 + 6000); b.pump(t0 + 7000); ok(sent.filter((m) => m.type === 'state').length === 0, 'nothing new: no state');
  // events, and a state at once when a run starts
  sent.length = 0; ok(b.receive({ source: 'task', v: 1, type: 'run' }), 'run accepted'); ok(lab.playing, 'run: it runs'); b.pump(t0 + 6001); ok(sent.some((m) => m.type === 'event' && m.name === 'run-start'), 'event run-start'); ok(sent.some((m) => m.type === 'state' && m.state.run.running), 'and a state at once');
  b.receive({ source: 'task', v: 1, type: 'pause' }); ok(!lab.playing, 'pause'); sent.length = 0; b.receive({ source: 'task', v: 1, type: 'get' }); ok(sent.length === 1 && sent[0].type === 'state', 'get: a state now');
  lab.setField('string', 'FT', 20); b.receive({ source: 'task', v: 1, type: 'reset' }); ok(lab.setup.string.FT === 12 && lab.time === 0, 'reset: back to the task’s setup');
  const saved = Setup.encode(Setup.normalize({ scene: 'string', string: { ...lab.setup.string, FT: 33 } })); b.receive({ source: 'task', v: 1, type: 'load', setup: saved }); ok(lab.setup.string.FT === 33, 'load: a saved setup');
  ok(lab.summary().changed.ids.includes('string'), 'changed is counted from the task’s setup after load'); b.receive({ source: 'task', v: 1, type: 'reset' }); ok(lab.setup.string.FT === 12, 'reset after load: the task’s own setup');
  ok(!b.receive({ source: 'task', v: 2, type: 'reset' }) && !b.receive({ source: 'other', v: 1, type: 'run' }) && !b.receive({ source: 'task', v: 1, type: 'dance' }), 'wrong version, wrong source, unknown type: ignored'); }
{ const lab = open('?task=1&preset=doppler'), sent = [], b = new Bridge(lab, (m) => sent.push(m), () => null); b.start(); lab.play(); for (let i = 0; i < 400 && lab.playing; i++) lab.tick(0.1); b.pump(99999); ok(sent.some((m) => m.name === 'run-end'), 'event run-end when the source has gone'); }
// ---- the summary: SI, six figures, stable ids, small ----
{ for (const k of ['compare', 'standing', 'twoslit', 'openpipe', 'beats', 'doppler']) { const lab = open('?preset=' + k), a = lab.summary(); lab.play(); lab.tick(0.05); const b2 = lab.summary(); ok(JSON.stringify(a.parts.map((p) => p.id)) === JSON.stringify(b2.parts.map((p) => p.id)), k + ': ids stay the same');
    const nums = []; JSON.stringify(a, (key, v) => { if (typeof v === 'number') nums.push(v); return v; }); ok(nums.every((x) => Number(x.toPrecision(6)) === x), k + ': six significant figures'); ok(JSON.stringify(a).length < 50000, k + ': under 50 kB');
    ok(['parts', 'derived', 'run', 'changed'].every((x) => x in a) && a.changed.count === 0, k + ': parts, derived, run, changed (nothing changed yet)'); } }

// ---- the worked goal tests in the README, one per scene ----
const check = (goal, s) => { for (const c of goal) if (!c.test(s)) return { pass: false, say: c.say }; return { pass: true }; };
// 1. Oscillator: "change the mass so the period is 1.4 s"
const goalPeriod = [
  { test: (s) => s.scene === 'osc' && s.derived.oscillators.length === 1, say: 'Use the one spring on the bench.' },
  { test: (s) => s.changed.ids.includes('o1'), say: 'You have not changed anything yet: which setting changes the period?' },
  { test: (s) => Math.abs(s.derived.oscillators[0].T0 - 1.4) <= 0.02, say: 'Not 1.4 s yet. T = 2π√(m/k): does a bigger mass make the period longer or shorter?' }];
{ const s0 = Setup.normalize({ scene: 'osc', osc: { g: 9.8, parts: [{ id: 'o1', kind: 'spring', m: 0.5, k: 25, x0: 0.1 }] } }), lab = open('?task=1&lock=k,damping,drive,add&hide=period,frequency&setup=' + Setup.encode(s0));
  ok(check(goalPeriod, lab.summary()).say.startsWith('You have not'), 'goal 1: nothing changed yet'); lab.setField('o1', 'm', 0.9); ok(/Not 1.4 s/.test(check(goalPeriod, lab.summary()).say), 'goal 1: a wrong mass gets the hint');
  ok(!lab.setField('o1', 'k', 10), 'goal 1: k is locked'); lab.setField('o1', 'm', 25 * (1.4 / (2 * Math.PI)) ** 2); ok(check(goalPeriod, lab.summary()).pass, 'goal 1: m = k(T/2π)² = 1.24 kg passes'); near(lab.setup.osc.parts[0].m, 1.2412, 1e-4, 'goal 1: the answer is 1.24 kg'); }
// 2. String: "make the third harmonic on this string"
const goalThird = [
  { test: (s) => s.parts.find((p) => p.id === 'left').kind === 'sine', say: 'Drive the left end with the oscillator.' },
  { test: (s) => s.run.t > 4, say: 'Run it and give the wave time to build up.' },
  { test: (s) => s.derived.standing, say: 'No standing wave yet: the frequency has to fit the string exactly. Which frequencies make standing waves?' },
  { test: (s) => s.derived.harmonic === 3, say: 'That is a standing wave, but not the third harmonic: count the loops.' }];
{ const s0 = presetSetup(PRESET('standing')); s0.string.left.f = 2; const lab = open('?task=1&lock=length,tension,density,ends,amplitude,damping&hide=harmonic&setup=' + Setup.encode(s0));
  ok(/Run it/.test(check(goalThird, lab.summary()).say), 'goal 2: not run yet'); lab.play(); for (let i = 0; i < 140; i++) lab.tick(0.1); ok(/No standing wave/.test(check(goalThird, lab.summary()).say), 'goal 2: 2 Hz makes no standing wave');
  const f1 = Math.sqrt(12 / 0.3) / 5; lab.setField('left', 'f', 2 * f1); lab.play(); for (let i = 0; i < 140; i++) lab.tick(0.1); ok(/not the third/.test(check(goalThird, lab.summary()).say), 'goal 2: f₂ is a standing wave, but n = 2 (' + lab.summary().derived.harmonic + ')');
  lab.setField('left', 'f', 3 * f1); lab.play(); for (let i = 0; i < 140; i++) lab.tick(0.1); ok(check(goalThird, lab.summary()).pass, 'goal 2: f₃ = 3v/2L passes'); }
// 3. Ripple tank: "place the detector on the second nodal line"
const goalNodal = [
  { test: (s) => s.changed.ids.includes('P'), say: 'Drag the detector P.' },
  { test: (s) => s.derived.paths && s.derived.paths.type === 'destructive', say: 'The water at P still moves: a nodal line is where it stays still.' },
  { test: (s) => s.derived.paths.nodalLine === 2, say: 'That is a nodal line, but not the second one out from the middle: Δr there is a different number of wavelengths.' }];
{ const lab = open('?task=1&lock=sources,spacing,frequency,speed,phase,add&hide=pathdiff,type&setup=' + Setup.encode(presetSetup(PRESET('twosrc'))));
  ok(/Drag/.test(check(goalNodal, lab.summary()).say), 'goal 3: P not moved yet'); lab.edit((t) => { t.ripple.P = { x: 0.45, y: 0.02 }; }); const q1 = lab.summary().derived.paths; ok(!check(goalNodal, lab.summary()).pass, 'goal 3: an arbitrary spot fails (' + q1.type + ')');
  const first = lab.world.lines('nodal').find((l) => l.order === 1).pts.filter(Boolean)[40]; lab.edit((t) => { t.ripple.P = { x: first.x, y: first.y }; }); ok(/not the second/.test(check(goalNodal, lab.summary()).say), 'goal 3: the first nodal line gets the counting hint (Δr/λ = ' + lab.summary().derived.paths.drOverLambda + ')');
  const Ln = lab.world.lines('nodal').find((l) => l.order === 2), p = Ln.pts.filter(Boolean)[40]; lab.edit((t) => { t.ripple.P = { x: p.x, y: p.y }; }); ok(check(goalNodal, lab.summary()).pass, 'goal 3: a point on the second nodal line (|Δr| = 1.5 λ) passes'); }
// 5. Ripple tank, one slit: "narrow the slit until the first minimum is at 30°"
const goalSlit = [
  { test: (s) => s.derived.slit && s.derived.slit.slits === 1, say: 'Use the barrier with one slit.' },
  { test: (s) => s.changed.ids.includes('barrier'), say: 'Change the width of the slit.' },
  { test: (s) => { const m = s.derived.slit.minima.find((q) => q.m === 1); return !!m && Math.abs(m.thetaDeg - 30) <= 1; }, say: 'Not 30° yet. A narrower slit spreads the wave more: its first dark direction, a sin θ = λ, moves further out.' }];
{ const s0 = Setup.normalize({ scene: 'ripple', ripple: { v: 0.28, f: 16, plane: true, barrier: { x: 0.18, w: 0.06, n: 1 }, P: { x: 0.45, y: 0.1 }, screen: 0.55, snap: false } }), lab = open('?task=1&lock=frequency,speed,barrier.x,barrier.n,add&hide=angle&setup=' + Setup.encode(s0));
  near(lab.world.lambda, 0.0175, 1e-12, 'goal 5: λ = 1.75 cm'); ok(/Change the width/.test(check(goalSlit, lab.summary()).say), 'goal 5: nothing changed yet');
  ok(!lab.setField('barrier', 'x', 0.3) && !lab.set('barrier', 'n', 2), 'goal 5: the barrier stays put, one slit');
  lab.setField('barrier', 'w', 0.05); ok(/Not 30°/.test(check(goalSlit, lab.summary()).say), 'goal 5: 5 cm is too wide (first minimum ' + lab.summary().derived.slit.minima.find((q) => q.m === 1).thetaDeg + '°)');
  lab.setField('barrier', 'w', 0.035); ok(check(goalSlit, lab.summary()).pass, 'goal 5: a = 2λ = 3.5 cm puts it at 30°');
  const sl = lab.summary().derived.slit; ok(sl.a === 0.035 && sl.aOverLambda === 2 && sl.P && typeof sl.P.thetaDeg === 'number' && typeof sl.P.aSinTheta === 'number' && typeof sl.P.ratio === 'number' && ['dark', 'central', 'side'].includes(sl.P.verdict), 'the summary carries a, a/λ, θ, a sin θ, the ratio and the verdict for P');
  near(sl.centralBandWidthDeg, 60, 1e-6, 'and the central band’s width (60°)');
  const rows = new Panel(fakeApp(lab)).readouts().readRows; ok(rows.find((r) => r.tex === '\\theta').val === '•••', 'hide=angle hides θ'); }
{ const lab = open('?preset=missing'), sl = lab.summary().derived.slit; ok(sl.slits === 2 && sl.missingOrders[0] === 3 && sl.P === null, 'two wide slits: the summary lists the missing order');
  const ro = new Panel(fakeApp(lab)).readouts(); ok(ro.badgeText === 'Bright line, but missing' && ro.readNote === 'a missing bright line', 'P on the missing bright line: the badge says so, not “bright”');
  const one = open('?preset=oneslit'); one.edit((t) => { t.ripple.P = { x: 0.18 + 0.3 * Math.cos(Math.asin(0.02 / 0.064)), y: 0.3 * 0.02 / 0.064 }; }); ok(new Panel(fakeApp(one)).readouts().badgeText === 'Dark (1st minimum)', 'one slit, P on the 1st minimum: Dark (1st minimum)');
  one.edit((t) => { t.ripple.P = { x: 0.45, y: 0 }; }); ok(new Panel(fakeApp(one)).readouts().badgeText === 'Central bright band', 'straight through: Central bright band'); }
// 6. Semicircular screen: "set the source spacing so that exactly nine bright fringes land on the semicircular screen"
const goalNine = [
  { test: (s) => s.derived.screenShape === 'semicircle', say: 'Use the semicircular screen.' },
  { test: (s) => s.changed.ids.some((id) => id === 's1' || id === 's2'), say: 'Change the spacing of the sources.' },
  { test: (s) => s.derived.arc.count === 9, say: 'Not nine yet. mλ = d sin θ and sin θ ≤ 1: how large must d/λ be for m to reach 4, and not 5?' }];
{ const s0 = presetSetup(PRESET('semicircle')); s0.ripple.sources[0].y = 0.06; s0.ripple.sources[1].y = -0.06; const lab = open('?task=1&lock=frequency,speed,phase,screen,detector,add&hide=count&setup=' + Setup.encode(Setup.normalize(s0)));
  ok(lab.summary().derived.arc.count === 5 && /Change the spacing/.test(check(goalNine, lab.summary()).say), 'goal 6: d/λ = 2.4 gives 5 fringes, nothing changed yet');
  ok(!lab.set('tank', 'arc', null) && !lab.setScreen('flat') && lab.setup.ripple.arc, 'goal 6: the screen is locked');
  lab.setSpacing(0.27); ok(/Not nine/.test(check(goalNine, lab.summary()).say) && lab.summary().derived.arc.count === 11, 'goal 6: d/λ = 5.4 gives 11 and the hint');
  lab.setSpacing(0.215); const sm = lab.summary().derived.arc; ok(check(goalNine, lab.summary()).pass && sm.mMax === 4 && Math.abs(sm.dOverLambda - 4.3) < 1e-9, 'goal 6: d/λ = 4.3 passes (m_max = 4, nine fringes)');
  ok(sm.R === 0.4 && sm.fringes.length === 9 && sm.fringes.every((f) => typeof f.thetaDeg === 'number' && typeof f.formulaDeg === 'number') && sm.P && 'nearestM' in sm.P, 'the summary carries R, d/λ, m_max, the count and the fringe angles (measured and formula)');
  ok(new Panel(fakeApp(lab)).readouts().readRows.filter((r) => r.word === 'count').every((r) => r.val === '•••'), 'hide=count hides the count'); }
{ const lab = open('?preset=twosrc'), s = lab.summary(); ok(s.derived.screenShape === 'flat' && s.derived.arc === null && !lab.setup.ripple.arc, 'an old (flat-screen) link loads unchanged');
  const code = Setup.encode(Setup.normalize({ scene: 'ripple', ripple: { ...Setup.DEFAULT.ripple } })); ok(Setup.decode(code).ripple.arc === undefined || Setup.decode(code).ripple.arc === null, 'and the flat setup still has no semicircle in it'); }
{ const lab = open('?preset=semicircle'); lab.view.resize(560, 400); lab.fit(); const r = new Renderer(), ptr = new Pointer(lab, r), g = fakeCanvas(); r.draw(g, lab); const P = r.handles.find((h) => h.role === 'detector'), to = lab.view.toCanvas(lab.world.arcPoint(-30 * Math.PI / 180));
  ptr.down(P); ptr.move({ x: to.x + 5, y: to.y - 5 }); ptr.move(to); ptr.up(); near(lab.setup.ripple.arc.th, -30, 0.6, 'P is dragged along the arc (snapped to it)'); near(V.dist(lab.setup.ripple.P, lab.world.arc.M), 0.4, 1e-9, 'and stays on it');
  r.draw(g, lab); const h = r.handles.find((q) => q.role === 'arcR'); ptr.down(h); ptr.move({ x: h.x + 20, y: h.y + 20 }); ptr.up(); ok(lab.setup.ripple.arc.R > 0.4, 'the handle on the arc sets R (' + lab.setup.ripple.arc.R + ')'); }
// 4. Sound: "make a beat frequency of 3 Hz"
const goalBeat = [{ test: (s) => s.changed.ids.includes('beats'), say: 'Change the second fork’s frequency.' }, { test: (s) => Math.abs(s.derived.fBeat - 3) < 0.05, say: 'Count the loud moments in a second: you need three.' }];
{ const s0 = presetSetup(PRESET('beats')); s0.sound.beats.f2 = 440.5; const lab = open('?task=1&lock=beats.f1&hide=beat&setup=' + Setup.encode(s0));
  ok(!lab.setField('beats', 'f1', 437) && lab.setup.sound.beats.f1 === 440, 'goal 4: fork 1 is locked (beats.f1)'); lab.setField('beats', 'f2', 445); ok(/three/.test(check(goalBeat, lab.summary()).say), 'goal 4: 5 Hz beats fail'); lab.setField('beats', 'f2', 437); ok(check(goalBeat, lab.summary()).pass, 'goal 4: 437 Hz (3 Hz below) passes'); }
done('protocol');
