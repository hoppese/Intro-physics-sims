// The set-up format, every preset (it loads, shares, and gives the numbers its note promises), the
// task parameters, the message protocol and the state summary.
const L = require('./load.js'), { Setup, Lab, PRESETS, SCENE_KEYS, presetSetup, TaskLink, Protocol, Turntable, ok, near, done } = L;

// ---- the set-up format ----
{ const s = Setup.normalize({ scene: 'turntable', platform: { shape: 'disk', M: 4, R: 0.5 }, parts: [{ kind: 'weight', m: 2, r: 9, ang: 0 }, { kind: 'nonsense' }, { kind: 'weight', id: 'w1', m: -3, r: 0.2 }, { kind: 'weight', id: 'w1', m: 1, r: 0.1 }] });
  ok(s.parts.length === 3, 'unknown kinds are dropped'); near(s.parts[0].r, 0.5, 0, 'a weight past the edge is put at the edge'); near(s.parts[1].m, 0.05, 0, 'a mass is clamped to its field');
  ok(new Set(s.parts.map((p) => p.id)).size === 3, 'ids are unique (a repeated id is renamed)'); ok(s.parts[1].id === 'w1', 'a given id is kept');
  near(s.parts[0].to, s.parts[0].r, 0, 'a weight with no slide stays put'); ok(Setup.normalize(s) && JSON.stringify(Setup.normalize(s)) === JSON.stringify(s), 'normalizing twice changes nothing');
  ok(Setup.decode('not base64 !!') === null && Setup.decode('') === null, 'a bad code is no set-up'); ok(Setup.normalize(null).scene === 'turntable', 'nothing at all gives a turntable');
  const b = Setup.normalize({ scene: 'beam', parts: [{ kind: 'weight', m: 10, x: 1 }] }); ok(b.parts.some((p) => p.kind === 'support'), 'a beam with no support gets one');
  const many = Setup.normalize({ scene: 'ramp', parts: Array.from({ length: 9 }, () => ({ kind: 'disk' })) }); ok(many.parts.length === 4, 'four lanes at most');
  const t = Setup.normalize({ scene: 'turntable', parts: [{ kind: 'force', F: 1e9, dir: 400 }] }); near(t.parts[0].F, 200, 0, 'force clamped'); near(t.parts[0].dir, 180, 0, 'angle clamped to its field'); }

// ---- every preset ----
const r2 = (x) => Math.round(x * 100) / 100;
for (const sc of SCENE_KEYS) for (const p of PRESETS[sc]) { const s = presetSetup(sc, p.key), code = Setup.encode(s), back = Setup.decode(code);
  ok(!!s && s.scene === sc && s.preset === p.key, sc + '/' + p.key + ': loads');
  ok(back && JSON.stringify({ ...back, preset: undefined }) === JSON.stringify({ ...s, preset: undefined }), p.key + ': share code round-trips');
  ok(typeof p.note === 'string' && p.note.length > 20 && p.note.length < 170, p.key + ': has a one-line note');
  const lab = new Lab(); lab.load(sc, p.key); lab.play(); for (let i = 0; i < 1200 && lab.playing; i++) lab.tick(1 / 30); const sum = lab.summary(), txt = JSON.stringify(sum);
  ok(lab.world.ended, p.key + ': the run comes to an end'); ok(txt.length < 50000, p.key + ': state summary is small (' + txt.length + ' bytes)');
  ok(sum.changed.count === 0, p.key + ': nothing changed yet'); ok(sum.parts.every((q) => q.id && q.kind), p.key + ': every part has a kind and an id');
  // no number a student works out lands on exactly 1
  const nums = []; const walk = (o) => { for (const [k, v] of Object.entries(o || {})) { if (typeof v === 'number') { if (k !== 'x' && k !== 'pivot_x') nums.push(v); } else if (v && typeof v === 'object') walk(v); } }; walk(sum.derived); walk(sum.parts.map((q) => ({ I: q.I, torque: q.torque })));
  ok(!nums.some((v) => Math.abs(Math.abs(v) - 1) < 5e-4), p.key + ': no derived quantity is exactly 1 (' + nums.filter((v) => Math.abs(Math.abs(v) - 1) < 5e-4).join() + ')'); }

// ---- what the notes promise ----
{ const sum = (sc, k) => { const lab = new Lab(); lab.load(sc, k); return lab.summary(); };
  let d = sum('turntable', 'chair').derived; near(d.slide.before.L, 2.625, 1e-9, 'chair: L = 2.63'); near(d.slide.after.L, 2.625, 1e-9, 'kept'); near(d.slide.before.I, 1.75, 1e-9, 'I 1.75'); near(d.slide.after.I, 0.63, 1e-9, 'I 0.63'); near(r2(d.slide.after.omega), 4.17, 0, 'ω 4.17');
  d = sum('turntable', 'ringDrop').derived; near(d.drop.before.L, 1.5, 1e-9, 'ring drop: L 1.50'); near(r2(d.drop.after.omega), 1.82, 0, 'ω 1.82'); near(Math.round(d.drop.K_lost * 1000) / 1000, 0.885, 0, 'K lost 0.885 J');
  d = sum('turntable', 'spinUp').derived; near(d.alpha, 2, 1e-9, 'spin-up: α 2.0'); near(d.end.omega, 5, 1e-9, 'ω 5.0');
  d = sum('turntable', 'angled').derived; near(d.torques[0].tau, 2, 1e-9, 'angled: τ 2.0');
  d = sum('turntable', 'spinDown').derived; near(d.alpha, -0.8, 1e-9, 'spin-down: α −0.8'); { const lab = new Lab(); lab.load('turntable', 'spinDown'); const e = lab.ahead.events.find((x) => x.name === 'stopped'); near(e.t, 7.5, 1e-9, 'stops at 7.5 s'); }
  d = sum('turntable', 'combo').derived; near(d.I, 1.18, 1e-9, 'combo: I 1.18'); near(r2(d.alpha), 4.24, 0, 'α 4.24');
  d = sum('ramp', 'race').derived; ok(d.predicted_order.join() === 'r3,r1,r4,r2', 'race: sphere, disk, hollow sphere, hoop');
  d = sum('ramp', 'sizes').derived; near(d.objects[0].t_bottom, d.objects[1].t_bottom, 1e-9, 'sizes: the disks tie');
  d = sum('ramp', 'slideRoll').derived; ok(d.predicted_order[0] === 'r1', 'slide or roll: the ice block first');
  d = sum('ramp', 'skid').derived; ok(d.objects.map((o) => o.rolls).join() === 'true,false,true,false', 'skid: hoop and hollow sphere skid');
  d = sum('beam', 'seesaw').derived; ok(d.balanced && Math.abs(d.net_torque) < 1e-9, 'seesaw balances');
  d = sum('beam', 'plank').derived; near(Math.round(d.supports[1].Fy), 633, 0, 'plank: 633 N'); near(Math.round(d.supports[0].Fy), 347, 0, 'and 347 N');
  d = sum('beam', 'walkOut').derived; ok(!d.balanced && d.tips.about === 's2' && d.tips.way === 'cw', 'walk out: tips clockwise about support 2');
  d = sum('beam', 'angledPull').derived; ok(d.balanced, 'angled pull balances'); }

// ---- the task parameters ----
{ const s = Setup.normalize({ scene: 'turntable', platform: { shape: 'disk', M: 4, R: 0.5 }, omega0: 2.5, parts: [{ kind: 'drop', id: 'drop', shape: 'ring', m: 1.5, R: 0.4, at: 1 }, { kind: 'weight', id: 'w1', m: 1, r: 0.3, ang: 0 }] });
  const q = '?task=1&setup=' + Setup.encode(s) + '&allow=weight,bogus&lock=platform,drop,nonsense&hide=values,graphs&show=arms&extra=7';
  const k = TaskLink.read(q), lab = TaskLink.apply(new Lab(), k);
  ok(k.task && lab.task, 'task=1 opens a task'); ok(lab.scene === 'turntable' && lab.setup.parts.length === 2, 'with its set-up');
  ok(lab.kinds().join() === 'weight', 'allow: only weights can be added (unknown words ignored)'); ok(!lab.canAdd('force'), 'a force cannot');
  ok(!lab.canEdit('platform.M') && !lab.setField(null, 'platform.M', 9), 'lock=platform: its mass cannot be changed'); ok(!lab.setField('drop', 'm', 3), 'lock=drop: the ring cannot be changed');
  ok(lab.canEdit('omega0') && lab.setField(null, 'omega0', 3), 'what is not locked can be changed'); ok(lab.setField('w1', 'r', 0.4), 'and a weight that is not locked');
  ok(!lab.vis('values') && !lab.vis('graphs') && !lab.show.values, 'hide=values,graphs'); ok(lab.show.arms, 'show=arms'); ok(lab.locks.has('scene'), 'a task keeps the scene');
  const sum = lab.summary(); ok(sum.changed.count === 2 && sum.changed.ids.includes('omega0') && sum.changed.ids.includes('w1'), 'changed: ' + JSON.stringify(sum.changed));
  lab.restart(); ok(lab.setup.omega0 === 2.5 && lab.summary().changed.count === 0, 'Start over goes back to the task set-up, not a preset');
  const plain = TaskLink.apply(new Lab(), TaskLink.read('?preset=plank&zzz=1')); ok(!plain.task && plain.scene === 'beam' && plain.setup.preset === 'plank' && plain.locks.size === 0, 'without task=1 the bench is as before');
  const mid = TaskLink.apply(new Lab(), TaskLink.read('?preset=chair&t=2.5')); near(mid.time, 2.5, 1e-9, 't=2.5 opens paused at 2.5 s'); ok(!mid.playing, 'paused');
  const sc = TaskLink.apply(new Lab(), TaskLink.read('?scene=ramp&graph=energy')); ok(sc.scene === 'ramp' && sc.graph === 'energy', 'scene= and graph=');
  const shared = new Lab(); shared.load('beam', 'plank'); shared.setField('w1', 'm', 30); const url = TaskLink.url(shared, true), back = TaskLink.apply(new Lab(), TaskLink.read(url.slice(url.indexOf('?'))));
  ok(JSON.stringify(back.setup.parts) === JSON.stringify(shared.setup.parts) && back.hidden, 'a share link opens the same bench, values hidden'); }

// ---- the messages ----
{ const sent = [], s = Setup.normalize({ scene: 'turntable', platform: { shape: 'disk', M: 4, R: 0.5 }, omega0: 2.5, parts: [{ kind: 'drop', id: 'drop', shape: 'ring', m: 1.5, R: 0.4, at: 1 }] });
  const lab = TaskLink.apply(new Lab(), TaskLink.read('?task=1&setup=' + Setup.encode(s))), pr = new Protocol(lab, (m) => sent.push(m));
  pr.ready(); ok(sent[0].type === 'ready' && sent[1].type === 'state', 'ready, then the state'); ok(sent.every((m) => m.source === 'bench' && m.v === 1 && m.lab === 'rotation-lab'), 'every message is labelled');
  sent.length = 0; ok(!pr.receive({ source: 'other', v: 1, type: 'get' }) && !pr.receive({ source: 'task', v: 2, type: 'get' }) && !pr.receive('hello'), 'messages from elsewhere are ignored');
  pr.receive({ source: 'task', v: 1, type: 'get' }); ok(sent.length === 1 && sent[0].type === 'state', 'get → state');
  const ids = sent[0].state.parts.map((p) => p.id).join(); pr.pump(1e9); sent.length = 0; pr.pump(1e9 + 50); ok(sent.length === 0, 'no state while nothing changes');
  pr.receive({ source: 'task', v: 1, type: 'run' }); ok(lab.playing, 'run'); pr.pump(1e9 + 60); ok(sent.some((m) => m.type === 'event' && m.name === 'run-start') && sent.some((m) => m.type === 'state'), 'run-start goes out at once, with the state');
  sent.length = 0; let t = 1e9 + 60; for (let i = 0; i < 300 && lab.playing; i++) { lab.tick(1 / 30); t += 1000 / 30; pr.pump(t); }
  const states = sent.filter((m) => m.type === 'state'); ok(states.length > 3 && states.length <= Math.ceil((t - 1e9 - 60) / 200) + 3, 'while running, at most five states a second (' + states.length + ')');
  ok(sent.some((m) => m.name === 'landed' && Math.abs(m.data.after.omega - 2.5 * 0.5 / 0.74) < 1e-4), 'the ring landing is an event, with L, I, ω, K before and after');
  ok(sent.some((m) => m.name === 'run-end'), 'run-end'); ok(states[states.length - 1].state.run.ended, 'the last state says the run ended');
  ok(states.every((m) => m.state.parts.map((p) => p.id).join() === ids), 'ids stay the same from one message to the next');
  lab.setField(null, 'omega0', 5); sent.length = 0; pr.receive({ source: 'task', v: 1, type: 'reset' }); ok(lab.setup.omega0 === 2.5 && sent[sent.length - 1].type === 'state', 'reset → back to the task set-up, and the state');
  pr.receive({ source: 'task', v: 1, type: 'run' }); pr.receive({ source: 'task', v: 1, type: 'pause' }); ok(!lab.playing, 'pause'); }

// ---- every state carries the set-up; load puts a student's saved work back (2026-12-07) ----
{ const sent = [], s = Setup.normalize({ scene: 'turntable', platform: { shape: 'disk', M: 4, R: 0.5 }, omega0: 2.5, parts: [{ kind: 'drop', id: 'drop', shape: 'ring', m: 1.5, R: 0.4, at: 1 }] });
  const lab = TaskLink.apply(new Lab(), TaskLink.read('?task=1&lock=platform,drop&setup=' + Setup.encode(s))), pr = new Protocol(lab, (m) => sent.push(m));
  pr.ready(); ok(typeof sent[1].setup === 'string' && Setup.decode(sent[1].setup).omega0 === 2.5, 'the state carries the set-up as a code');
  const saved = Setup.clone(lab.setup); saved.omega0 = 3.55; sent.length = 0; ok(pr.receive({ source: 'task', v: 1, type: 'load', setup: Setup.encode(saved) }), 'load is taken');
  ok(lab.setup.omega0 === 3.55 && sent.length === 1 && sent[0].type === 'state' && sent[0].state.changed.ids.includes('omega0'), 'load puts the saved work back; changed still counts from the task');
  lab.restart(); ok(lab.setup.omega0 === 2.5, 'after a load, Start over still goes to the task set-up');
  const bad = Setup.clone(lab.setup); Setup.part(bad, 'drop').m = 3; ok(!pr.receive({ source: 'task', v: 1, type: 'load', setup: Setup.encode(bad) }) && Setup.part(lab.setup, 'drop').m === 1.5, 'a load that breaks a lock is refused');
  ok(!pr.receive({ source: 'task', v: 1, type: 'load', setup: Setup.encode(presetSetup('beam', 'plank')) }) && lab.scene === 'turntable', 'a load of another scene is refused');
  ok(!pr.receive({ source: 'task', v: 1, type: 'load', setup: '!!nonsense' }), 'a load of nonsense is refused');
  // the catch-all: whatever path makes the change, a locked thing stays put
  ok(!lab.edit((q) => { q.platform.M = 9; }) && lab.setup.platform.M === 4, 'catch-all: a locked setting cannot change by any path');
  ok(!lab.edit((q) => { q.parts = []; }) && lab.setup.parts.length === 1, 'catch-all: a locked part cannot be removed by any path');
  const al = TaskLink.apply(new Lab(), TaskLink.read('?task=1&allow=weight&setup=' + Setup.encode(s)));
  ok(!al.edit((q) => { q.parts.push({ kind: 'force', id: 'f9', F: 5, r: 0.4, dir: 90, pos: 0, at: 0, dur: 1 }); }) && !Setup.part(al.setup, 'f9'), 'catch-all: a kind not allowed cannot be added');
  ok(!!al.add('weight'), 'an allowed kind can'); }
// ---- lock=id.setting: one setting of one part (2026-12-07) ----
{ const s = presetSetup('turntable', 'spinUp'), lab = TaskLink.apply(new Lab(), TaskLink.read('?task=1&lock=f1.F&setup=' + Setup.encode(s)));
  ok(!lab.setField('f1', 'F', 9) && Setup.part(lab.setup, 'f1').F === 6, 'lock=f1.F: F cannot be typed'); ok(lab.setField('f1', 'dir', 60) && Setup.part(lab.setup, 'f1').dir === 60, 'but its angle can');
  ok(!lab.canRemove('f1') && !lab.remove('f1'), 'and the force cannot be deleted'); ok(!lab.edit((q) => { Setup.part(q, 'f1').F = 2; }), 'catch-all: F cannot change by any other path');
  ok(!lab.restore(Setup.encode({ ...lab.setup, parts: [{ ...Setup.part(lab.setup, 'f1'), F: 3 }] })), 'nor by a load'); }

// ---- tiny crumbs read 0: a force straight in along r has no torque ----
{ const lab = new Lab(); lab.load('turntable', 'spinUp'); lab.setField('f1', 'dir', 180); const st = lab.summary();
  ok(st.parts[1].torque === 0 && st.derived.tau_net === 0 && st.derived.alpha === 0, 'F along −r: τ, τ_net and α are exactly 0 (not 1e-16)'); }

// ---- the README's worked goal test: "make the turntable spin at 2.4 rad/s after the ring drops" ----
{ const goal = (st) => { const d = st.derived.drop;
    if (!d) return { pass: false, say: 'The ring has gone: start over.' };
    if (!st.changed.ids.includes('omega0')) return { pass: false, say: 'Change how fast the platform spins at the start.' };
    if (Math.abs(d.after.omega - 2.4) > 0.05) return { pass: false, say: d.after.omega < 2.4 ? 'After the drop it spins too slowly.' : 'After the drop it spins too fast.' };
    if (!d.done) return { pass: false, say: 'Press ▶ Run and watch it land.' }; return { pass: true }; };
  const s = Setup.normalize({ scene: 'turntable', platform: { shape: 'disk', M: 4, R: 0.5 }, omega0: 2.5, parts: [{ kind: 'drop', id: 'drop', shape: 'ring', m: 1.5, R: 0.4, at: 1 }] });
  const lab = TaskLink.apply(new Lab(), TaskLink.read('?task=1&lock=platform,drop&setup=' + Setup.encode(s)));
  const readme = require('fs').readFileSync(require('path').join(__dirname, '..', 'README.md'), 'utf8'), code = (readme.match(/setup=([A-Za-z0-9_-]+)/) || [])[1];
  ok(code === Setup.encode(s), 'the README’s task link carries this set-up');
  ok(/Change/.test(goal(lab.summary()).say), 'goal: untouched, it says to change ω₀'); lab.setField(null, 'omega0', 3); ok(/slowly/.test(goal(lab.summary()).say), 'ω₀ = 3: too slow');
  lab.setField(null, 'omega0', 3.55); ok(/Run/.test(goal(lab.summary()).say), 'ω₀ = 3.55: right, now run it'); lab.play(); for (let i = 0; i < 300 && lab.playing; i++) lab.tick(1 / 30); ok(goal(lab.summary()).pass, 'and after the run it passes'); }

// ---- undo, redo, and editing resets the clock ----
// a number typed key by key is followed live, and the whole entry is one undo step; Escape puts the old value back
{ const lab = new Lab(); lab.load('turntable', 'ringDrop'); const m = () => Setup.part(lab.setup, 'drop').m, n0 = lab.history.past.length;
  lab.typeStart(); lab.setField('drop', 'm', 1); lab.typeStart(); lab.setField('drop', 'm', 1.2); lab.typeStart(); lab.setField('drop', 'm', 1.25); lab.typeEnd();
  ok(m() === 1.25 && lab.history.past.length === n0 + 1, 'typing 1.25 key by key: followed live, one undo step'); lab.undo(); near(m(), 1.6, 0, 'and undo returns to the value before the typing');
  lab.history.clear(); lab.typeStart(); lab.setField('drop', 'm', 3); lab.typeEnd(true); ok(m() === 1.6 && !lab.history.canUndo && !lab.history.canRedo, 'Escape: the old value is back, nothing to undo or redo');
  lab.typeStart(); lab.typeEnd(true); lab.setField('drop', 'm', 2); ok(lab.history.past.length === 1, 'after typing ends, an edit is its own undo step again'); }
{ const lab = new Lab(); lab.load('turntable', 'ringDrop'); lab.play(); lab.tick(0.1); ok(lab.time > 0, 'the clock runs'); lab.setField('drop', 'm', 2); ok(lab.time === 0 && !lab.playing, 'an edit puts the clock back to zero');
  ok(lab.history.canUndo, 'one undo step'); lab.undo(); near(Setup.part(lab.setup, 'drop').m, 1.6, 0, 'undo'); lab.redo(); near(Setup.part(lab.setup, 'drop').m, 2, 0, 'redo');
  const id = lab.add('weight'); ok(!!id && lab.sel === id, 'add a weight: it is picked'); ok(lab.remove(id) && !Setup.part(lab.setup, id), 'and remove it');
  const b = new Lab(); b.load('beam', 'seesaw'); ok(!b.canRemove('s1'), 'the last support cannot be removed'); ok(!!b.add('support') && b.setup.parts.filter((p) => p.kind === 'support').length === 2, 'a second support'); ok(!b.add('support'), 'not a third'); }
// ---- μk is never more than μs (Seth, 2026-12-07): set-ups are corrected when read, the controls correct a committed value and say so ----
{ const bad = { scene: 'ramp', ramp: { angle: 40, length: 1.8, muS: 0.3, muK: 0.7 }, parts: [{ kind: 'hoop', id: 'r1', m: 1, R: 0.12 }] };
  ok(Setup.normalize(bad).ramp.muK === 0.3, 'a set-up with μk > μs is read with μk = μs');
  ok(Setup.decode(Setup.encode({ ...Setup.normalize({ scene: 'ramp' }), ramp: { angle: 20, length: 2, muS: 0.4, muK: 0.9 } })).ramp.muK === 0.4, 'and so is a link');
  const tk = TaskLink.apply(new Lab(), TaskLink.read('?task=1&setup=' + Buffer.from(JSON.stringify(bad)).toString('base64url'))); ok(tk.setup.ramp.muK === 0.3 && tk.summary().settings.mu_k === 0.3, 'a task set-up too, and its summary says so');
  ok(tk.restore(Buffer.from(JSON.stringify({ ...bad, ramp: { ...bad.ramp, muK: 0.29 } })).toString('base64url')) && tk.setup.ramp.muK === 0.29, 'a load with μk below μs is kept');
  const l2 = new Lab(); l2.restore(Buffer.from(JSON.stringify({ ...bad, ramp: { ...bad.ramp, muK: 1.2 } })).toString('base64url')); ok(l2.setup.ramp.muK === 0.3, 'a load with μk above μs is corrected');
  for (const p of PRESETS.ramp) { const s = presetSetup('ramp', p.key); ok(s.ramp.muK <= s.ramp.muS && s.ramp.muK === p.setup.ramp.muK, p.key + ': the preset keeps its own μk'); }
  const lab = new Lab(); lab.load('ramp', 'race'); lab.notice = null; ok(lab.setField(null, 'ramp.muK', 0.55) && lab.setup.ramp.muK === 0.55 && !lab.notice, 'μk below μs: kept, no note');
  lab.setField(null, 'ramp.muK', 0.9); ok(lab.setup.ramp.muK === 0.6 && lab.notice && /cannot be more than static friction, so μk was set to 0\.6/.test(lab.notice.text), 'μk typed above μs comes down to μs, with a note (' + (lab.notice && lab.notice.text) + ')');
  lab.notice = null; lab.setField(null, 'ramp.muK', 0.8); ok(lab.setup.ramp.muK === 0.6 && lab.notice, 'again, even when nothing changes');
  lab.setField(null, 'ramp.muK', 0.5); lab.notice = null; lab.setField(null, 'ramp.muS', 0.35); ok(lab.setup.ramp.muS === 0.35 && lab.setup.ramp.muK === 0.35 && /lowered to 0\.35/.test(lab.notice && lab.notice.text), 'lowering μs below μk brings μk down with it, with a note');
  lab.notice = null; lab.setField(null, 'ramp.muS', 0.7); ok(lab.setup.ramp.muK === 0.35 && !lab.notice, 'raising μs leaves μk alone');
  ok(lab.undo() && lab.setup.ramp.muS === 0.35 && lab.undo() && lab.setup.ramp.muS === 0.6 && lab.setup.ramp.muK === 0.5, 'undo takes back both together');
  const w = new L.RampRace({ ...Setup.normalize(bad), ramp: { angle: 40, length: 1.8, muS: 0.3, muK: 0.7 } }); ok(w.muK === 0.3, 'the physics still never uses a μk above μs (the backstop)'); }
done('scenes');
