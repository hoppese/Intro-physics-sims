// =====================================================================
// Presets -- ready-made set-ups, each with one line on what to notice.
// Realistic sizes, and no number a student works out comes to exactly 1.
// Each is a set-up in the bench's own format (see 20-setup.js), plus the
// graphs it opens with.
// =====================================================================
const PRESETS = {
  turntable: [
    { key: 'chair', label: 'Spinning chair: pull the weights in', graph: 'spin',
      note: 'L stays 2.63 kg·m²/s while the weights come in: I falls from 1.75 to 0.63 kg·m², so ω rises from 1.5 to 4.17 rad/s',
      setup: { platform: { shape: 'disk', M: 3, R: 0.6 }, omega0: 1.5, slide: { at: 1.5, dur: 0.6 },
        parts: [{ kind: 'weight', id: 'w1', m: 2, r: 0.55, ang: 0, to: 0.15 }, { kind: 'weight', id: 'w2', m: 2, r: 0.55, ang: 180, to: 0.15 }] } },
    { key: 'ringDrop', label: 'Drop a ring on a spinning disk', graph: 'spin',
      note: 'L stays 1.50 kg·m²/s as the ring lands: ω falls from 3.0 to 1.82 rad/s, and 0.885 J of kinetic energy is lost, as in a sticky collision',
      setup: { platform: { shape: 'disk', M: 4, R: 0.5 }, omega0: 3, parts: [{ kind: 'drop', id: 'drop', shape: 'ring', m: 1.6, R: 0.45, at: 1.5 }] } },
    { key: 'spinUp', label: 'A torque spins it up', graph: 'rotation',
      note: 'τ = r F = 3.0 N·m on I = 1.5 kg·m², so α = τ / I = 2.0 rad/s² for 2.5 s: ω climbs in a straight line to 5.0 rad/s, then it coasts',
      setup: { platform: { shape: 'disk', M: 12, R: 0.5 }, omega0: 0, parts: [{ kind: 'force', id: 'f1', F: 6, r: 0.5, dir: 90, pos: -90, at: 0, dur: 2.5 }] } },
    { key: 'angled', label: 'Pushing at an angle', graph: 'rotation',
      note: 'Only the part of the force across the radius turns it: τ = r F sin φ = 0.5 m × 8 N × sin 30° = 2.0 N·m',
      setup: { platform: { shape: 'disk', M: 12, R: 0.5 }, omega0: 0, parts: [{ kind: 'force', id: 'f1', F: 8, r: 0.5, dir: 30, pos: -90, at: 0, dur: 3 }] } },
    { key: 'spinDown', label: 'Friction spins it down', graph: 'rotation',
      note: 'A steady 1.2 N·m of friction at the axle: α = −0.8 rad/s², so ω falls in a straight line and it stops at 7.5 s',
      setup: { platform: { shape: 'disk', M: 12, R: 0.5 }, omega0: 6, fric: 1.2, parts: [] } },
    { key: 'combo', label: 'Weights on a disk: I adds up', graph: 'rotation',
      note: 'I = ½MR² + Σ m r² = 0.50 + 0.64 + 0.04 = 1.18 kg·m²: the same 5.0 N·m gives α = 4.24 rad/s², less than the bare disk’s 10 rad/s²',
      setup: { platform: { shape: 'disk', M: 4, R: 0.5 }, omega0: 0, parts: [{ kind: 'weight', id: 'w1', m: 2, r: 0.4, ang: 0 }, { kind: 'weight', id: 'w2', m: 2, r: 0.4, ang: 180 },
        { kind: 'weight', id: 'w3', m: 0.5, r: 0.2, ang: 90 }, { kind: 'weight', id: 'w4', m: 0.5, r: 0.2, ang: -90 }, { kind: 'force', id: 'f1', F: 10, r: 0.5, dir: 90, pos: -90, at: 0, dur: 2 }] } },
    // ---- the vectors (open in 3D) ----
    { key: 'whichWay', label: '3D: which way does the torque point?', graph: 'rotation', view: '3d', cam: 'tilt', cross: true,
      note: 'Curl your right hand’s fingers from r toward F: the thumb points up the axle. τ = r × F = ⟨0, 0, 4.0⟩ N·m, and α points the same way',
      setup: { platform: { shape: 'disk', M: 12, R: 0.5 }, omega0: 0, parts: [{ kind: 'force', id: 'f1', F: 8, r: 0.5, dir: 90, pos: -90, at: 0, dur: 3 }] } },
    { key: 'speedSlow', label: '3D: speeding up and slowing down', graph: 'rotation', view: '3d', cam: 'tilt',
      note: 'While α points the same way as ω it speeds up; the second push turns α the other way: it slows, stops and spins the other way, α and ω together again',
      setup: { platform: { shape: 'disk', M: 12, R: 0.5 }, omega0: 1.2, parts: [{ kind: 'force', id: 'f1', F: 6, r: 0.5, dir: 90, pos: -90, at: 0, dur: 2 }, { kind: 'force', id: 'f2', F: 6, r: 0.5, dir: -90, pos: 90, at: 2.5, dur: 2.8 }] } },
    { key: 'lStays', label: '3D: L stays put while ω grows', graph: 'spin', view: '3d', cam: 'tilt',
      note: 'As the weights slide in, L (violet) keeps its length and direction; ω (blue) grows, because L = I ω and I got smaller. No torque, no change in L',
      setup: { platform: { shape: 'disk', M: 3, R: 0.6 }, omega0: 1.5, slide: { at: 1.5, dur: 0.6 }, parts: [{ kind: 'weight', id: 'w1', m: 2, r: 0.55, ang: 0, to: 0.15 }, { kind: 'weight', id: 'w2', m: 2, r: 0.55, ang: 180, to: 0.15 }] } },
    { key: 'alongR', label: '3D: a push that does nothing', graph: 'rotation', view: '3d', cam: 'tilt', cross: true,
      note: 'F points straight along r, so r × F = 0: no torque, however hard you push. The turntable keeps its spin',
      setup: { platform: { shape: 'disk', M: 12, R: 0.5 }, omega0: 2, parts: [{ kind: 'force', id: 'f1', F: 10, r: 0.5, dir: 0, pos: -90, at: 0, dur: 4 }] } },
    { key: 'tilted', label: '3D: a tilted push', graph: 'rotation', view: '3d', cam: 'tilt', cross: true,
      note: 'Pushed 50° up out of the plane: τ = r × F tilts too, but the axle only lets its z part act. τ_z = r F cos 50° = 3.21 N·m',
      setup: { platform: { shape: 'disk', M: 12, R: 0.5 }, omega0: 0, parts: [{ kind: 'force', id: 'f1', F: 10, r: 0.5, dir: 90, pos: -90, at: 0, dur: 3, tilt: 50 }] } },
  ],
  ramp: [
    { key: 'race', label: 'The great race', graph: 'race',
      note: 'Solid sphere first, then the disk, the hollow sphere, the hoop: a = g sin θ / (1 + c), whatever the mass or the radius',
      setup: { ramp: { angle: 15, length: 2, muS: 0.6, muK: 0.5 }, parts: [{ kind: 'disk', id: 'r1', m: 1.2, R: 0.12 }, { kind: 'hoop', id: 'r2', m: 0.8, R: 0.15 }, { kind: 'sphere', id: 'r3', m: 2, R: 0.1 }, { kind: 'shell', id: 'r4', m: 0.5, R: 0.11 }] } },
    { key: 'sizes', label: 'Big disk, small disk', graph: 'race',
      note: 'The 6 kg disk and the 0.4 kg disk tie: for one shape the race does not depend on mass or size. The hoop still loses',
      setup: { ramp: { angle: 12, length: 2, muS: 0.6, muK: 0.5 }, parts: [{ kind: 'disk', id: 'r1', m: 6, R: 0.22 }, { kind: 'disk', id: 'r2', m: 0.4, R: 0.06 }, { kind: 'hoop', id: 'r3', m: 1.5, R: 0.15 }] } },
    { key: 'slideRoll', label: 'Slide or roll?', graph: 'energy',
      note: 'The ice block wins: none of its energy goes into spinning. The sphere puts 2⁄7 of it into spin, the hoop half',
      setup: { ramp: { angle: 20, length: 1.8, muS: 0.6, muK: 0.5 }, parts: [{ kind: 'block', id: 'r1', m: 1, R: 0.08 }, { kind: 'sphere', id: 'r2', m: 1, R: 0.11 }, { kind: 'hoop', id: 'r3', m: 1, R: 0.13 }] } },
    { key: 'skid', label: 'Too steep to roll', graph: 'race',
      note: 'At 40° with μs = 0.3 the hoop and the hollow sphere need more grip than there is, so they skid; the disk and the solid sphere still roll',
      setup: { ramp: { angle: 40, length: 1.8, muS: 0.3, muK: 0.25 }, parts: [{ kind: 'disk', id: 'r1', m: 1, R: 0.12 }, { kind: 'hoop', id: 'r2', m: 1, R: 0.12 }, { kind: 'sphere', id: 'r3', m: 1, R: 0.12 }, { kind: 'shell', id: 'r4', m: 1, R: 0.12 }] } },
  ],
  beam: [
    { key: 'seesaw', label: 'Balanced seesaw', graph: 'torques',
      note: '30 kg × 1.6 m = 40 kg × 1.2 m: the torques about the pivot cancel. Move a child and it tips',
      setup: { beam: { L: 4, M: 20, h: 0.5 }, pivot: 2, parts: [{ kind: 'support', id: 's1', x: 2 }, { kind: 'weight', id: 'w1', m: 30, x: 0.4 }, { kind: 'weight', id: 'w2', m: 40, x: 3.2 }] } },
    { key: 'plank', label: 'A plank on two supports', graph: 'torques',
      note: 'The painter stands near the right support, so it carries more: 633 N against 347 N. Take torques about either support',
      setup: { beam: { L: 3.6, M: 15, h: 0.6 }, pivot: 0.4, parts: [{ kind: 'support', id: 's1', x: 0.4 }, { kind: 'support', id: 's2', x: 3 }, { kind: 'weight', id: 'w1', m: 25, x: 1 }, { kind: 'weight', id: 'w2', m: 60, x: 2.6 }] } },
    { key: 'walkOut', label: 'Walking the plank', graph: 'tilt',
      note: 'Out past the right support, the person’s torque about it beats the plank’s own: the left support lets go and the plank tips',
      setup: { beam: { L: 4, M: 18, h: 0.5 }, pivot: 2.4, parts: [{ kind: 'support', id: 's1', x: 0.2 }, { kind: 'support', id: 's2', x: 2.4 }, { kind: 'weight', id: 'w1', m: 50, x: 3 }] } },
    { key: 'angledPull', label: 'Holding a beam up at an angle', graph: 'torques',
      note: 'Only the part of the force across the beam turns it: 117.6 N at 30° does what 58.8 N straight up would, and the pin pushes back sideways',
      setup: { beam: { L: 3, M: 12, h: 0.5 }, pivot: 0, parts: [{ kind: 'support', id: 's1', x: 0 }, { kind: 'force', id: 'f1', F: 117.6, x: 3, dir: 30 }] } },
  ],
};
const PRESET = (scene, key) => (PRESETS[scene] || []).find((p) => p.key === key) || null;
const PRESET_ANY = (key) => { for (const sc of SCENE_KEYS) { const p = PRESET(sc, key); if (p) return { scene: sc, p }; } return null; };
// a preset as a full set-up
const presetSetup = (scene, key) => { const p = PRESET(scene, key); return p ? Setup.normalize({ ...p.setup, scene, preset: key }) : null; };
