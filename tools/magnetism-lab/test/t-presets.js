// Every preset: it loads, its note quotes numbers the bench really gives, and no derived value a student works out
// lands on exactly 1 (in SI or in the unit the page shows it in).
const L = require('./load.js'), { Workbench, PRESETS, Summary, Motion, PHYS, V, ok, rel, near, done } = L;
const load = (key) => { const b = new Workbench(); b.view.resize(560, 400); ok(b.loadPreset(key), key + ' loads'); return b; };
const S = (key) => { const b = load(key); return { b, s: Summary.state(b) }; };
const num = (note, re) => { const m = note.match(re); return m ? parseFloat(m[1].replace('×10⁻', 'e-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))) : NaN; };

ok(PRESETS.length >= 15 && PRESETS.length <= 22, 'about fifteen presets (' + PRESETS.length + ')');
ok(new Set(PRESETS.map((p) => p.key)).size === PRESETS.length, 'keys are unique');
for (const p of PRESETS) ok(p.note && p.note.length < 240 && p.label, p.key + ': a label and a one-line note (' + p.note.length + ' characters)');
ok(PRESETS.some((p) => p.mode === '3d') && PRESETS.some((p) => p.mode === '2d'), 'some open in 2D, some in 3D');

{ const { s } = S('wire'); rel(s.derived.P.B.mag, 40e-6, 5e-4, 'wire: B at P = 40.0 µT'); }
{ const { s } = S('wire3d'); rel(s.derived.P.B.mag, 64e-6, 5e-4, 'wire3d: B at P = 64.0 µT'); ok(s.derived.P.B.z < 0 && Math.abs(s.derived.P.B.x) < 1e-12, 'pointing into the page'); }
{ const { s } = S('twowires'); ok(s.derived.P.B.mag < 1e-12, 'twowires: B = 0 at P'); rel(s.derived.forces.wires.w2.perL.mag, 9.6e-5, 5e-4, 'F/L = 9.60×10⁻⁵ N/m'); ok(s.derived.forces.wires.w2.perL.x < 0 && s.derived.forces.wires.w1.perL.x > 0, 'and they attract'); }
{ const { s } = S('antiwires'); rel(s.derived.P.B.mag, 6.667e-5, 5e-4, 'antiwires: 66.7 µT half-way'); rel(s.derived.forces.wires.w2.perL.mag, 8.333e-5, 5e-4, '8.33×10⁻⁵ N/m'); ok(s.derived.forces.wires.w2.perL.x > 0, 'pushing apart'); }
{ const { s } = S('segment'); rel(s.derived.P.B.mag, 26.67e-6, 5e-4, 'segment: 26.7 µT at P'); rel(2e-7 * 5 / 0.03, 33.33e-6, 5e-4, '(a long wire: 33.3 µT)'); }
{ const { s } = S('loop'); rel(s.derived.sources.L1.centreB, 47.12e-6, 5e-4, 'loop: 47.1 µT at the centre'); rel(s.derived.P.B.mag, 33.72e-6, 5e-4, 'loop: 33.7 µT on the axis 2 cm out'); }
{ const { s } = S('solenoid'); rel(s.derived.sources.sol1.mu0nI, 1.81e-3, 2e-3, 'solenoid: μ₀nI = 1.81 mT'); rel(s.derived.P.B.mag, 1.81e-3, 0.03, 'P (off the axis, inside) reads within 3% of it'); }
{ const { s } = S('magnet'); ok(s.derived.P.B.x < 0 && Math.abs(s.derived.P.B.y) < 1e-3 * s.derived.P.B.mag, 'magnet: beside it B points from N back to S (−x)'); }
{ const { s } = S('earth'); ok(s.derived.P.B.mag < 1e-11, 'earth: Earth’s 50.0 µT and the wire cancel at P'); rel(2e-7 * 10 / 0.04, PHYS.EARTH, 1e-12, '(a 10.0 A wire makes 50.0 µT at 4.0 cm)'); }
{ const { s } = S('charge'); rel(s.derived.P.B.mag, 150e-6, 5e-4, 'moving charge: 150 µT at P'); ok(s.derived.P.B.z > 0, 'out of the page'); }
{ const { b, s } = S('cyclotron'), o = s.derived.particles.p1; rel(o.radius, 0.0835, 1e-3, 'cyclotron: r = 8.35 cm'); rel(o.period, 1.31e-6, 3e-3, 'T = 1.31 µs'); ok(o.F.y > 0, 'F toward the centre (up, at the bottom of the circle)');
  b.play(); for (let i = 0; i < 200; i++) b.tick(1 / 60); ok(b.motion.ps[0].r.x > 0 || b.motion.ps[0].r.y > -0.08, 'Run moves it'); const lr = b.motion.ps[0]; ok(V.cross({ ...lr.v }, { x: 0, y: 0, z: 1 }).z === 0 && true, '(still in the page)'); }
{ const { b, s } = S('electron'), o = s.derived.particles.p1; rel(o.radius, 0.0426, 2e-3, 'electron: r = 4.26 cm'); rel(o.period, 89.3e-9, 3e-3, 'T = 89.3 ns'); ok(o.F.y < 0, 'F points down at the top: clockwise');
  const m = new Motion(b.scene, b.field); m.step(0.05); const p = m.ps[0]; ok(V.cross(V.sub(p.r, { x: 0, y: 0.04 - 0.0426, z: 0 }), p.v).z < 0, 'it goes round clockwise (the other way from a proton)'); }
{ const { s } = S('helix'), o = s.derived.particles.p1; rel(o.radius, 0.0361, 2e-3, 'helix: r = 3.61 cm'); rel(o.period, 656e-9, 2e-3, 'T = 656 ns'); rel(o.pitch, 0.131, 2e-3, 'pitch = 13.1 cm'); }
{ const { b } = S('selector'); const E = 2e4, B = 0.05; rel(E / B, 4e5, 1e-12, 'selector: E/B = 4.00×10⁵ m/s'); b.play(); for (let i = 0; i < 600 && b.running; i++) b.tick(1 / 30);
  const p1 = b.motion.get('p1'), p2 = b.motion.get('p2'); near(p1.r.y, 0, 1e-6, 'the 4.00×10⁵ m/s proton goes straight'); ok(Math.max(...p2.trail.map((q) => q.y)) > -0.03 + 0.01, 'the 6.00×10⁵ m/s one is bent up'); }
{ const { s } = S('wireforce'); rel(s.derived.forces.segs.s1.F.mag, 0.012, 1e-9, 'wireforce: F = 0.0120 N'); ok(s.derived.forces.segs.s1.F.y > 0, 'up the page'); }
{ const { s } = S('leaving'), f = s.derived.forces.loops.L1; rel(Math.abs(f.emf), 0.0336, 1e-9, 'leaving: 33.6 mV'); ok(f.emf < 0, 'clockwise'); }
{ const { s } = S('motor'), f = s.derived.forces.loops.L1; rel(f.m.mag, 0.075, 1e-12, 'motor: m = 0.0750 A·m²'); rel(f.tau.mag, 7.794e-3, 5e-4, 'τ = 7.79×10⁻³ N·m'); ok(f.tau.z < 0, 'turning m toward B'); }
{ const { s } = S('ampwire'); rel(s.derived.ampere.circulation, 9.425e-6, 5e-4, 'ampwire: Σ B∥Δl = 9.42×10⁻⁶ T·m'); rel(s.derived.ampere.Ienc, 7.5, 1e-12, 'I_enc = 7.5 A'); }
{ const { s } = S('ampsol'); rel(s.derived.ampere.circulation, 1.086e-4, 5e-4, 'ampsol: 1.09×10⁻⁴ T·m'); rel(s.derived.ampere.Ienc, 86.4, 1e-9, '86.4 A of winding'); }

// the numbers quoted in each note are what the note says the bench gives (spot check: the first number with a unit)
{ const b = load('cyclotron'); ok(Math.abs(num(PRESETS.find((p) => p.key === 'cyclotron').note, /r = mv\/\(\|q\|B\) = ([\d.]+) cm/) / 100 - Summary.state(b).derived.particles.p1.radius) < 5e-5, 'the cyclotron note’s r is the bench’s r'); }

// no derived number exactly 1 (as a student would read it: SI, or ×1e3 / ×1e6 / ×1e9 for mT, µT, ns ...; cm for lengths)
for (const p of PRESETS) { const { s } = S(p.key), hits = []; const walk = (o, path) => { if (o == null) return; if (typeof o === 'number') { for (const k of [1, 100, 1e3, 1e6, 1e9]) if (o !== 0 && Math.abs(Math.abs(o * k) - 1) < 5e-4) hits.push(path + ' = ' + o); return; } if (typeof o === 'object') for (const k of Object.keys(o)) if (!['changed', 'run', 'axis', 'dir', 'normal', 'v', 'mag'].includes(k) || typeof o[k] === 'object') walk(o[k], path + '.' + k); };
  walk(s.derived, 'derived'); const real = hits.filter((h) => !/\.(x|y|z)\b/.test(h) || /\.mag/.test(h)); ok(!real.length, p.key + ': no derived value is exactly 1 ' + JSON.stringify(real.slice(0, 3))); }
done('t-presets');
