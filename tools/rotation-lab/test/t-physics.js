// The three engines against the textbook: torque and τ = I α, moments of inertia, rotational kinematics,
// angular momentum kept (pulling weights in, dropping a ring), rolling races, statics and tipping.
const L = require('./load.js'), { Setup, Turntable, RampRace, Beam, presetSetup, SHAPES, ok, near, done } = L;
const tt = (o) => new Turntable(Setup.normalize({ scene: 'turntable', ...o }));
const run = (w, t) => { w.advance(t); return w; };

// ---- moments of inertia ----
{ near(SHAPES.disk.c, 0.5, 0, 'disk ½'); near(SHAPES.hoop.c, 1, 0, 'hoop 1'); near(SHAPES.sphere.c, 0.4, 1e-15, 'sphere 2/5'); near(SHAPES.shell.c, 2 / 3, 1e-15, 'shell 2/3');
  near(tt({ platform: { shape: 'disk', M: 4, R: 0.5 } }).Ip, 0.5, 1e-12, 'I disk = ½ M R²'); near(tt({ platform: { shape: 'ring', M: 4, R: 0.5 } }).Ip, 1.0 * 4 * 0.25, 1e-12, 'I ring = M R²');
  near(tt({ platform: { shape: 'rod', M: 3, R: 0.6 } }).Ip, 3 * 1.2 * 1.2 / 12, 1e-12, 'I rod = M L² / 12 about its middle (L = 2R)');
  const w = new Turntable(presetSetup('turntable', 'combo')); near(w.Inow, 1.18, 1e-12, 'combo: ½MR² + Σ m r² = 1.18 kg·m²'); }

// ---- a steady torque: α = τ / I, then it coasts ----
{ const w = new Turntable(presetSetup('turntable', 'spinUp')); near(w.alpha, 2, 1e-12, 'spin-up: α = τ / I = 3.0 / 1.5 = 2.0 rad/s² at the start');
  run(w, 1); near(w.omega, 2, 1e-12, 'ω = α t at 1 s'); near(w.th, 1, 1e-10, 'θ = ½ α t² at 1 s');
  run(w, 1.5); near(w.omega, 5, 1e-12, 'ω = 5.0 rad/s when the push stops at 2.5 s'); near(w.th, 6.25, 1e-10, 'θ = 6.25 rad at 2.5 s');
  run(w, 1.5); near(w.omega, 5, 1e-12, 'then it coasts at 5.0 rad/s'); near(w.th, 6.25 + 7.5, 1e-9, 'θ grows by ω t'); near(w.alpha, 0, 1e-12, 'with α = 0');
  near(w.K, 0.5 * 1.5 * 25, 1e-9, 'K = ½ I ω² = 18.75 J'); near(w.K, 3 * 6.25, 1e-9, 'which is the work done, τ Δθ'); }
{ const w = new Turntable(presetSetup('turntable', 'angled')); near(Turntable.torque(w.forces[0]), 2, 1e-12, 'τ = r F sin θ = 0.5 × 8 × sin 30° = 2.0 N·m');
  run(w, 3); near(w.omega, 4, 1e-9, 'α = 2.0 / 1.5 for 3 s gives ω = 4.0 rad/s'); }
{ const w = tt({ platform: { shape: 'disk', M: 12, R: 0.5 }, parts: [{ kind: 'force', F: 8, r: 0.5, dir: 90, pos: 0, at: 0, dur: 5 }, { kind: 'force', F: 8, r: 0.25, dir: -90, pos: 90, at: 0, dur: 5 }] });
  near(w.tauNet, 2, 1e-12, 'two forces: τ_net = 4.0 − 2.0 = 2.0 N·m (the clockwise one counts negative)'); }

// ---- friction at the axle ----
{ const w = new Turntable(presetSetup('turntable', 'spinDown')); near(w.alpha, -0.8, 1e-12, 'spin-down: α = −τ_fr / I = −0.8 rad/s²');
  run(w, 5); near(w.omega, 2, 1e-12, 'ω = 6 − 0.8 × 5 = 2.0 rad/s at 5 s'); run(w, 5);
  near(w.omega, 0, 1e-12, 'then it stops'); near(w.th, 22.5, 1e-9, 'having turned ω₀² / 2|α| = 22.5 rad'); ok(w.events.some((e) => e.name === 'stopped' && Math.abs(e.t - 7.5) < 1e-9), 'it stops at exactly 7.5 s');
  ok(w.ended, 'and the run ends'); }
{ const w = tt({ platform: { shape: 'disk', M: 12, R: 0.5 }, fric: 2, parts: [{ kind: 'force', F: 3, r: 0.5, dir: 90, pos: 0, at: 0, dur: 4 }] }); run(w, 3);
  near(w.omega, 0, 0, 'a 1.5 N·m push against 2 N·m of friction: nothing turns'); near(w.th, 0, 0, 'not at all');
  const v = tt({ platform: { shape: 'disk', M: 12, R: 0.5 }, fric: 1, parts: [{ kind: 'force', F: 6, r: 0.5, dir: 90, pos: 0, at: 0, dur: 2 }] }); run(v, 2);
  near(v.omega, (3 - 1) / 1.5 * 2, 1e-12, 'a 3 N·m push against 1 N·m of friction: α = (τ − τ_fr) / I');
  run(v, 4); near(v.omega, 0, 0, 'after the push, friction stops it'); near(v.th, 0.5 * (4 / 3) * 4 + (8 / 3) * (8 / 3) / (2 / 1.5), 1e-9, 'θ through both stages'); }

// ---- angular momentum kept: the spinning chair ----
{ const w = new Turntable(presetSetup('turntable', 'chair')), L0 = w.L; near(w.Inow, 1.75, 1e-12, 'chair: I = 0.54 + 2 × 2 × 0.55² = 1.75 kg·m²'); near(L0, 2.625, 1e-12, 'L = I ω = 2.625');
  let maxErr = 0; for (let i = 0; i < 300; i++) { w.advance(1 / 60); maxErr = Math.max(maxErr, Math.abs(w.L - L0)); }
  ok(maxErr < 1e-12, 'L is the same at every moment of the slide (' + maxErr + ')'); near(w.Inow, 0.63, 1e-12, 'I = 0.63 kg·m² with the weights in'); near(w.omega, 2.625 / 0.63, 1e-12, 'ω = 4.17 rad/s');
  near(w.K, 2.625 * 2.625 / 1.26, 1e-9, 'K = L² / 2I rises (the pull does work)');
  // θ through the slide, against a brute-force sum
  const v = new Turntable(presetSetup('turntable', 'chair')); v.advance(2.5); let th = 0; const h = 1e-5; for (let t = 0; t < 2.5 - 1e-12; t += h) th += h * (2.625 / v.I(t + h / 2, false));
  near(v.th, th, 1e-6, 'θ while I changes (Simpson against a fine sum)'); }
{ const w = tt({ platform: { shape: 'rod', M: 2, R: 0.8 }, omega0: -2, slide: { at: 0.5, dur: 1 }, parts: [{ kind: 'weight', m: 1, r: 0.2, ang: 0, to: 0.8 }] }), L0 = w.L;
  run(w, 3); near(w.L, L0, 1e-12, 'weights sliding out, spinning clockwise: L kept'); near(w.omega, L0 / (2 * 1.6 * 1.6 / 12 + 0.64), 1e-12, 'and ω slows to L / I'); ok(w.omega < 0, 'still clockwise'); }

// ---- angular momentum kept: a ring dropped on a spinning disk ----
{ const w = new Turntable(presetSetup('turntable', 'ringDrop')); run(w, 4); const e = w.events.find((x) => x.name === 'drop');
  ok(!!e && Math.abs(e.t - 1.5) < 1e-12, 'the ring lands at 1.5 s'); near(e.before.L, e.after.L, 1e-12, 'L just before = L just after');
  near(e.before.omega, 3, 1e-12, 'ω before 3.0 rad/s'); near(e.after.omega, 1.5 / 0.824, 1e-12, 'ω after = I ω / (I + I_ring) = 1.82 rad/s');
  near(e.before.K - e.after.K, 2.25 - 0.5 * 1.5 * 1.5 / 0.824, 1e-12, 'kinetic energy lost: 0.885 J'); ok(e.before.K > e.after.K, 'some is always lost');
  const disk = tt({ platform: { shape: 'disk', M: 4, R: 0.5 }, omega0: 2, parts: [{ kind: 'drop', shape: 'disk', m: 2, R: 0.5, at: 0.5 }] }); run(disk, 1); near(disk.omega, 2 * 0.5 / 0.75, 1e-12, 'a dropped disk adds ½ m R²'); }
{ // the goal-test example in the README: 2.4 rad/s after the ring drops
  const s = Setup.normalize({ scene: 'turntable', platform: { shape: 'disk', M: 4, R: 0.5 }, omega0: 3.552, parts: [{ kind: 'drop', id: 'drop', shape: 'ring', m: 1.5, R: 0.4, at: 1 }] });
  const w = run(new Turntable(s), 2); near(w.omega, 2.4, 1e-9, 'ω₀ = 3.552 rad/s gives 2.4 rad/s after the 1.5 kg ring lands'); }

// ---- the recording, and going back to a moment in it ----
{ const w = new Turntable(presetSetup('turntable', 'chair')); w.advance(3); ok(w.rec.length >= 180 && w.rec.length <= 183, 'recorded 60 times a second (' + w.rec.length + ')');
  const r = w.at(1.0); w.restore(r); near(w.t, r.t, 1e-12, 'restore: the clock'); near(w.th, r.th, 0, 'and the angle'); w.truncate(); w.advance(1.5); const v = run(new Turntable(presetSetup('turntable', 'chair')), 2.5);
  near(w.th, v.th, 1e-9, 'running on from a rewind gives the same motion'); }

// ---- rolling down the ramp ----
{ const s = presetSetup('ramp', 'race'), w = new RampRace(s), g = 9.8, sin = Math.sin(15 * Math.PI / 180);
  const a = (id) => { const b = w.bodies.find((x) => x.id === id); return w.predict(b).a; };
  near(a('r1'), 2 / 3 * g * sin, 1e-12, 'disk: a = (2/3) g sin θ'); near(a('r2'), 0.5 * g * sin, 1e-12, 'hoop: a = ½ g sin θ'); near(a('r3'), 5 / 7 * g * sin, 1e-12, 'sphere: a = (5/7) g sin θ'); near(a('r4'), 3 / 5 * g * sin, 1e-12, 'hollow sphere: a = (3/5) g sin θ');
  w.advance(1); for (const b of w.bodies) { near(b.u, 0.5 * w.predict(b).a, 1e-12, b.kind + ': s = ½ a t² at 1 s'); near(b.v, b.w * b.R, 1e-12, b.kind + ': rolling, v = R ω'); near(0.5 * b.I * b.w * b.w / (0.5 * b.m * b.v * b.v), b.c, 1e-9, b.kind + ': K_rot / K_trans = c'); }
  let worst = 0; for (let i = 0; i < 40; i++) { w.advance(1 / 60); for (let k = 0; k < w.bodies.length; k++) { const b = w.bodies[k], e = w.energy(b); if (b.u < w.D) worst = Math.max(worst, Math.abs(e.U + e.K + e.Kr - w.E0[k])); } }
  ok(worst < 1e-9, 'rolling: U + K_trans + K_rot is kept (' + worst + ')');
  w.advance(20); ok(w.ended, 'the race ends'); ok(w.order.join() === 'r3,r1,r4,r2', 'order: sphere, disk, hollow sphere, hoop (' + w.order.join() + ')');
  for (const b of w.bodies) near(b.tFinish, w.predict(b).tBottom, 1e-9, b.kind + ': finishes at t = √(2D / a)');
  const fs = w.predict(w.bodies[0]); near(fs.friction, 0.5 * 1.2 * fs.a, 1e-12, 'static friction on the disk f_s = c m a'); }
{ const w = run(new RampRace(presetSetup('ramp', 'sizes')), 20); near(w.bodies[0].tFinish, w.bodies[1].tFinish, 1e-9, 'two disks of different mass and size tie'); ok(w.bodies[2].tFinish > w.bodies[0].tFinish + 0.1, 'and the hoop is slower'); }
{ const s = presetSetup('ramp', 'slideRoll'), w = new RampRace(s); near(w.predict(w.bodies[0]).a, 9.8 * Math.sin(20 * Math.PI / 180), 1e-12, 'the ice block slides with a = g sin θ'); run(w, 20); ok(w.order[0] === 'r1', 'and wins'); }
{ const s = presetSetup('ramp', 'skid'), w = new RampRace(s), th = 40 * Math.PI / 180;
  ok(w.bodies[0].rolls && !w.bodies[1].rolls && w.bodies[2].rolls && !w.bodies[3].rolls, 'at 40° with μs = 0.3: disk and sphere roll, hoop and hollow sphere skid');
  near(w.predict(w.bodies[1]).a, 9.8 * (Math.sin(th) - 0.25 * Math.cos(th)), 1e-12, 'skidding: a = g (sin θ − μk cos θ)');
  near(RampRace.need(1, th), Math.tan(th) / 2, 1e-12, 'a hoop needs μs ≥ ½ tan θ to roll');
  w.advance(0.5); const h = w.bodies[1]; ok(h.v > h.w * h.R + 0.1, 'the skidding hoop moves faster than it spins (v > R ω)');
  run(w, 30); for (const b of w.bodies) if (b.stopped || b.u > w.D + 0.5) near(b.v, b.w * b.R, 1e-9, b.kind + ': on the floor friction brings it to rolling');
  const e = w.energy(h), lost = w.E0[1] - e.U - e.K - e.Kr; ok(h.stopped || lost > 0.05, 'and skidding turned some energy into heat'); }
{ const w = new RampRace(Setup.normalize({ scene: 'ramp', parts: [] })); w.advance(1); ok(w.ended, 'an empty ramp just ends'); }

// ---- the sand pit at the end of the floor (2026-12-07): it catches each object over a short distance, not in one frame;
//      the heat it takes is the kinetic energy it came in with, the bookkeeping adds up, and the race is decided before it ----
{ let n = 0, worst = '', seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, kinds = ['disk', 'hoop', 'sphere', 'shell', 'block'];
  const cases = ['race', 'sizes', 'slideRoll', 'skid'].map((k) => presetSetup('ramp', k));
  for (let i = 0; i < 160; i++) cases.push(Setup.normalize({ scene: 'ramp', g: [9.8, 1.62, 3.71][i % 3], ramp: { angle: 5 + 40 * rnd(), length: 0.5 + 4.5 * rnd(), muS: 1.5 * rnd() * rnd(), muK: 1.5 * rnd() * rnd() },
    parts: Array.from({ length: 1 + (i % 4) }, () => ({ kind: kinds[Math.floor(rnd() * 5)], m: 0.05 + 19.95 * rnd(), R: 0.02 + 0.23 * rnd() })) }));
  for (const s of cases) { const w = new RampRace(s), seen = w.bodies.map(() => ({ frames: 0, skid: null, entered: null })), fail = (m) => { if (!worst) worst = m + ' ' + JSON.stringify(s.ramp) + ' ' + JSON.stringify(s.parts); };
    while (!w.ended) { w.advance(1 / 60); w.bodies.forEach((b, i) => { const e = w.energy(b), E0 = w.E0[i], skid = E0 - e.U - e.K - e.Kr - e.S;
      if (skid < -1e-9 || e.S < -1e-9) fail('negative heat');
      if (b.sand) { if (seen[i].skid == null) { seen[i].skid = skid; seen[i].entered = w.t; if (b.tFinish == null || b.tFinish > b.sand.t) fail('in the sand before the finish line'); }
        if (Math.abs(skid - seen[i].skid) > 1e-9 * Math.max(1, E0)) fail('the sand phase made skidding heat'); if (b.v > 0 && !b.stopped) seen[i].frames++;
        const x = w.centre(b).x; if (x < w.pit0 - 1e-9 || x + b.R > w.wall + 1e-9) fail('outside the pit: ' + x); } }); }
    w.bodies.forEach((b, i) => { if (!b.sand) return; n++; const e = w.energy(b), sd = b.sand;
      if (!b.stopped) fail('never stops in the sand'); else { if (Math.abs(e.S - sd.K0) > 1e-9 * Math.max(1, sd.K0)) fail('the sand does not take all its kinetic energy');
        const ev = w.events.find((x) => x.name === 'stopped' && x.id === b.id); if (!ev || Math.abs(ev.t - (sd.t + sd.T)) > 1e-9) fail('stopped event not at its stopping time');
        if (Math.abs(w.centre(b).x - (sd.x0 + sd.d)) > 1e-9) fail('stops ' + (w.centre(b).x - sd.x0) + ' in, not ' + sd.d); }
      if (sd.d < 0.1 - 1e-12 || sd.T < 0.05) fail('stopped too abruptly: d = ' + sd.d + ', T = ' + sd.T); if (seen[i].frames < 3) fail('slows over only ' + seen[i].frames + ' frames'); }); }
  ok(!worst, 'the sand catches every object inside the pit, over a short distance (' + n + ' objects): ' + worst);
  // the race itself is unchanged: finish times are the textbook's, decided at the foot of the ramp
  const w = run(new RampRace(presetSetup('ramp', 'race')), 20); for (const b of w.bodies) near(b.tFinish, w.predict(b).tBottom, 1e-9, b.kind + ': finish time from the textbook, before the sand');
  ok(w.bodies.every((b) => b.stopped && b.sand), 'and every racer ends in the sand');
  const d = w.bodies[0], vIn = w.predict(d).vBottom; near(d.sand.d, vIn * vIn / (2 * RampRace.A_SAND), 1e-9, 'a disk coming in at ' + vIn.toFixed(2) + ' m/s ploughs v² / 2a = ' + d.sand.d.toFixed(3) + ' m into the sand'); }


// ---- statics on the beam ----
{ const w = new Beam(presetSetup('beam', 'seesaw')); ok(w.statics.balanced, 'seesaw: 30 × 1.6 = 40 × 1.2 balances');
  near(w.forces().find((f) => f.kind === 'support').F.y, 90 * 9.8, 1e-9, 'the pivot holds up everything: 882 N');
  for (const xp of [0, 1.3, 2, 4]) { const T = w.torques(xp).reduce((a, f) => a + f.tau, 0); near(T, 0, 1e-9, 'Στ = 0 about x = ' + xp + ' m'); }
  run(w, 3); near(w.phi, 0, 0, 'and it stays level'); ok(w.ended, 'the run ends'); }
{ const w = new Beam(presetSetup('beam', 'plank')), N = (id) => w.forces().find((f) => f.id === id).F.y;
  near(N('s2'), 168 * 9.8 / 2.6, 1e-9, 'plank: N₂ = 633 N (torques about support 1)'); near(N('s1'), 100 * 9.8 - 168 * 9.8 / 2.6, 1e-9, 'N₁ = 347 N (ΣF = 0)');
  for (const xp of [0, 0.4, 1.7, 3, 3.6]) near(w.torques(xp).reduce((a, f) => a + f.tau, 0), 0, 1e-9, 'Στ = 0 about x = ' + xp);
  const S = w.forces().reduce((a, f) => ({ x: a.x + f.F.x, y: a.y + f.F.y }), { x: 0, y: 0 }); near(S.x, 0, 1e-12, 'ΣF_x = 0'); near(S.y, 0, 1e-9, 'ΣF_y = 0'); }
{ const w = new Beam(presetSetup('beam', 'angledPull')), pin = w.forces().find((f) => f.kind === 'support').F; ok(w.statics.balanced, 'a 117.6 N pull at 30° holds the 12 kg beam level');
  near(pin.x, -117.6 * Math.cos(Math.PI / 6), 1e-9, 'the pin pushes back sideways'); near(pin.y, 12 * 9.8 - 58.8, 1e-9, 'and up with 58.8 N'); }
{ // a rod let go from level, pivoted at one end: α = 3g / 2L and the pivot pushes with M g / 4
  const w = new Beam(Setup.normalize({ scene: 'beam', beam: { L: 2, M: 10, h: 1.5 }, parts: [{ kind: 'support', x: 0 }] }));
  ok(!w.statics.balanced && w.statics.tips.way === -1, 'a rod on a pivot at its end tips clockwise'); near(w.alpha, -3 * 9.8 / 4, 1e-12, 'α = 3g / 2L at the start');
  near(w.forces().find((f) => f.kind === 'support').F.y, 10 * 9.8 / 4, 1e-9, 'and the pivot pushes up with M g / 4 at the instant it is let go'); }
{ const w = new Beam(presetSetup('beam', 'walkOut')); ok(w.statics.tips && w.statics.tips.about === 's2' && w.statics.tips.way === -1, 'walking the plank: it tips clockwise about the right support');
  const E0 = w.energy(); let worst = 0; for (let i = 0; i < 600 && !w.stopped; i++) { w.advance(1 / 120); if (!w.stopped) { const e = w.energy(); worst = Math.max(worst, Math.abs(e.K + e.U - E0.K - E0.U)); } }
  ok(worst < 1e-6, 'tipping: kinetic + potential energy kept (' + worst + ')'); ok(w.stopped, 'it stops');
  near(w.phi, -Math.asin(0.5 / 1.6), 1e-12, 'with its right end on the floor'); near(w.pos(4).y, 0, 1e-12, 'exactly at floor level');
  const fl = w.forces(), S = fl.reduce((a, f) => ({ x: a.x + f.F.x, y: a.y + f.F.y }), { x: 0, y: 0 }); near(S.y, 0, 1e-9, 'at rest on the floor the forces balance again'); ok(fl.some((f) => f.kind === 'floor' && f.F.y > 0), 'the floor pushes up on the end');
  const sv = new Beam(Setup.normalize({ ...presetSetup('beam', 'seesaw'), parts: [{ kind: 'support', x: 2 }, { kind: 'weight', m: 30, x: 0.5 }, { kind: 'weight', m: 40, x: 3.2 }] }));
  near(sv.alpha, (30 * 1.5 - 40 * 1.2) * 9.8 / (20 * 16 / 12 + 30 * 2.25 + 40 * 1.44), 1e-12, 'a child moved in: α = τ / I about the pivot'); }

// ---- torque as a vector: τ⃗ = r⃗ × F⃗ against hand calculations ----
{ const T = (o) => Turntable.tauVec({ r: 0.5, F: 8, pos: -90, dir: 90, tilt: 0, ...o }), { V3 } = L;
  let t = T({}); near(t.x, 0, 1e-12, 'r = ⟨0, −0.5, 0⟩, F = ⟨8, 0, 0⟩: τx = 0'); near(t.y, 0, 1e-12, 'τy = 0'); near(t.z, 4, 1e-12, 'τ = ⟨0, 0, 4⟩ N·m: up the axle, counter-clockwise');
  t = T({ dir: -90 }); near(t.z, -4, 1e-12, 'the force reversed: τ flips to ⟨0, 0, −4⟩');
  t = T({ dir: 0 }); near(V3.len(t), 0, 1e-12, 'F along r (pushing straight out): no torque at all'); t = T({ dir: 180 }); near(V3.len(t), 0, 1e-12, 'nor pulling straight in');
  t = T({ dir: 30 }); near(t.z, 0.5 * 8 * 0.5, 1e-12, 'at 30°: τ = r F sin θ = 2.0 N·m');
  t = T({ F: 10, tilt: 50 }); near(t.x, -0.5 * 10 * Math.sin(50 * Math.PI / 180), 1e-12, 'tilted 50° up: τx = r_y F_z = −3.83 N·m (the bearings take it)'); near(t.y, 0, 1e-12, 'τy = 0'); near(t.z, 0.5 * 10 * Math.cos(50 * Math.PI / 180), 1e-12, 'τz = r F cos 50° = 3.21 N·m');
  near(Turntable.torque({ r: 0.5, F: 10, dir: 90, tilt: 50 }), t.z, 1e-12, 'and only τz drives the platform');
  for (let i = 0; i < 200; i++) { const f = { r: Math.random(), F: 50 * Math.random(), pos: 360 * Math.random() - 180, dir: 360 * Math.random() - 180, tilt: 160 * Math.random() - 80 }, r = Turntable.rVec(f), F = Turntable.FVec(f), tv = Turntable.tauVec(f), c = V3.cross(r, F);
    if (V3.len(V3.sub(tv, c)) > 1e-9 || Math.abs(V3.dot(tv, r)) > 1e-9 || Math.abs(V3.dot(tv, F)) > 1e-9 || Math.abs(V3.len(tv) - V3.len(r) * V3.len(F) * Math.sin(Math.acos(Math.max(-1, Math.min(1, V3.dot(r, F) / (V3.len(r) * V3.len(F) || 1)))))) > 1e-9) { ok(false, 'random force ' + i + ': τ = r × F, ⊥ r, ⊥ F, |τ| = r F sin θ'); break; } }
  ok(true, '200 random forces: τ = r × F is perpendicular to both, with size r F sin θ');
  const w = new Turntable(Setup.normalize({ scene: 'turntable', platform: { shape: 'disk', M: 12, R: 0.5 }, parts: [{ kind: 'force', F: 10, r: 0.5, dir: 90, pos: -90, at: 0, dur: 3, tilt: 50 }] })); run(w, 1);
  near(w.omega, 0.5 * 10 * Math.cos(50 * Math.PI / 180) / 1.5, 1e-12, 'a tilted push spins it up with α = τz / I'); }

// ---- α⃗ along ω⃗ while it speeds up, against it while it slows ----
{ const w = new Turntable(presetSetup('turntable', 'speedSlow')); let bad = 0, n = 0, last = Math.abs(w.omega);
  for (let i = 0; i < 400; i++) { w.advance(1 / 60); const sp = Math.abs(w.omega), a = w.alpha; if (Math.abs(a) > 1e-9 && Math.abs(w.omega) > 1e-6) { n++; if (Math.sign(sp - last) !== Math.sign(a * w.omega)) bad++; } last = sp; }
  ok(n > 200 && bad <= 2, 'speeding up: α along ω; slowing down: α against it (' + bad + ' of ' + n + ' samples off, at the switch-overs)');
  const v = new Turntable(presetSetup('turntable', 'speedSlow')); run(v, 1); ok(v.alpha > 0 && v.omega > 0, 'at 1 s both point up (+z)'); run(v, 3); ok(v.alpha < 0 && v.omega > 0, 'at 4 s α points down while ω still points up: slowing');
  run(v, 1.2); ok(v.alpha < 0 && v.omega < 0, 'at 5.2 s ω has turned over: both down, speeding up the other way');
  const s = new Turntable(presetSetup('turntable', 'spinDown')); run(s, 2); ok(s.alpha < 0 && s.omega > 0, 'friction: α against ω'); }

// ---- L⃗ = I ω⃗ the same vector through the slide and the drop ----
{ const { Lab } = L; for (const key of ['lStays', 'ringDrop']) { const lab = new Lab(); lab.load('turntable', key); const v0 = lab.summary().derived.vectors.L; lab.play(); for (let i = 0; i < 300 && lab.playing; i++) lab.tick(1 / 30);
    const d = lab.summary().derived; ok(JSON.stringify(d.vectors.L) === JSON.stringify(v0) && v0[0] === 0 && v0[1] === 0, key + ': L = ' + JSON.stringify(v0) + ' before and after');
    ok(Math.abs(d.vectors.omega[2] - v0[2] / d.I) < 1e-4 && d.vectors.omega[2] !== lab.summary().derived.start.omega, key + ': while ω changed to L / I'); } }
done('physics');
