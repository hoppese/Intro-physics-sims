// Every preset: loads as written, is small, survives a share link, has a one-line note, runs; every number a note
// quotes, as the note writes it; no quantity a student computes from a preset is exactly 1; clamping of links.
const L = require('./load.js'), { Lab, Setup, PRESETS, PRESET, presetSetup, Spring, Pendulum, StringSim, Ripple, SoundSim, TAU, ok, near, done } = L;

ok(PRESETS.length >= 15, 'about fifteen presets or more (' + PRESETS.length + ')');
for (const sc of ['osc', 'string', 'ripple', 'sound']) ok(PRESETS.filter((p) => p.scene === sc).length >= 4, sc + ': at least four presets');
ok(new Set(PRESETS.map((p) => p.key)).size === PRESETS.length, 'preset keys are unique');
for (const p of PRESETS) { const s = presetSetup(p), lab = new Lab(); ok(lab.load(p.key), p.key + ': loads');
  ok(lab.scene === p.scene && lab.presetKey === p.key, p.key + ': opens its own scene');
  ok(typeof p.note === 'string' && p.note.length > 20 && p.note.length < 150 && !/\n/.test(p.note), p.key + ': one line on what to notice');
  // (the preset is written in range: normalising it changes nothing it sets)
  const back = Setup.normalize(s); ok(JSON.stringify(back[p.scene]) === JSON.stringify(s[p.scene]), p.key + ': already clean');
  const code = Setup.encode(s); ok(code.length < 2000, p.key + ': short link (' + code.length + ')'); const again = Setup.normalize(Setup.decode(code)); ok(JSON.stringify(again[p.scene]) === JSON.stringify(s[p.scene]) && again.scene === p.scene, p.key + ': survives a share link');
  lab.play(); for (let i = 0; i < 20; i++) lab.tick(0.05); ok(isFinite(lab.time) && lab.time > 0, p.key + ': runs');
  const sum = JSON.stringify(lab.summary()); ok(sum.length < 50000, p.key + ': state summary under 50 kB (' + sum.length + ')'); ok(!/NaN|Infinity/.test(sum), p.key + ': no NaN in the summary');
  ok(Graphs_ok(lab), p.key + ': its graph tab exists'); }
function Graphs_ok(lab) { return L.Graphs.tabs(lab).some(([k]) => k === (PRESET(lab.presetKey).graph || L.Graphs.tabs(lab)[0][0])); }

// ---- nothing a student computes is exactly 1 (avoid-exactly-one) ----
const notOne = (x, what) => ok(Math.abs(x - 1) > 1e-6, what + ' is not exactly 1 (' + x + ')');
for (const p of PRESETS) { const s = presetSetup(p);
  if (p.scene === 'osc') for (const q of s.osc.parts) { const o = q.kind === 'pendulum' ? new Pendulum(q, s.osc.g, 60) : new Spring(q, s.osc.g); notOne(o.T0, p.key + ' ' + q.id + ' T'); notOne(1 / o.T0, p.key + ' ' + q.id + ' f'); notOne(o.w0, p.key + ' ' + q.id + ' ω'); if (q.kind !== 'pendulum') notOne(o.bc, p.key + ' b_c'); }
  if (p.scene === 'string') { const w = new StringSim(s), S = s.string; notOne(w.v1, p.key + ' v'); if (S.left.kind === 'sine') { notOne(w.v1 / S.left.f, p.key + ' λ'); notOne(1 / S.left.f, p.key + ' T'); } for (const h of w.harmonics(3)) notOne(h.f, p.key + ' f' + h.n); }
  if (p.scene === 'ripple') { const w = new Ripple(s); notOne(w.lambda * 100, p.key + ' λ (cm)'); if (w.pair) notOne(w.d / w.lambda, p.key + ' d/λ'); }
  if (p.scene === 'sound') { const w = new SoundSim(s); if (s.sound.kind === 'tube') { notOne(w.lambda, p.key + ' λ'); notOne(w.f / 100, p.key + ' f/100'); } if (s.sound.kind === 'beats') { notOne(w.fBeat, p.key + ' f_beat'); notOne(1 / w.fBeat, p.key + ' T_beat'); } } }

// ---- the numbers each note quotes ----
const os = (k, i) => { const s = presetSetup(PRESET(k)), q = s.osc.parts[i || 0]; return q.kind === 'pendulum' ? new Pendulum(q, s.osc.g, 60) : new Spring(q, s.osc.g); };
const has = (k, txt) => ok(PRESET(k).note.includes(txt), k + ': the note says “' + txt + '”');
has('spring', '1.26 s'); near(os('spring').T0, 1.26, 0.005, 'spring: T = 1.26 s');
has('compare', '1.26 s'); near(os('compare', 0).T0, 1.2566, 1e-4, 'compare: spring T'); near(os('compare', 1).T0, 1.2566, 1e-4, 'compare: pendulum T₀');
has('hanging', '20.4 cm'); has('hanging', '0.907 s'); near(os('hanging').d0, 0.204, 0.0005, 'hanging: mg/k = 20.4 cm'); near(os('hanging').T0, 0.907, 0.0005, 'hanging: T = 0.907 s');
has('bigswing', '2.20 s'); has('bigswing', '2.42 s'); near(os('bigswing', 0).T, 2.20, 0.005, 'bigswing: 10° period 2.20 s'); near(os('bigswing', 1).T, 2.42, 0.005, 'bigswing: 70° period 2.42 s');
has('damping', '6 kg/s'); near(os('damping', 1).bc, 6, 1e-12, 'damping: b_c = 6 kg/s'); ok(os('damping', 1).regime === 'critical', 'damping: the middle one is critical');
has('resonance', '0.955 Hz'); near(os('resonance').w0 / TAU, 0.955, 0.0005, 'resonance: f₀ = 0.955 Hz');
has('energy', '0.25 J'); near(os('energy').E0, 0.25, 1e-12, 'energy: E = 0.25 J');
const st = (k) => new StringSim(presetSetup(PRESET(k)));
has('pulse', '10 m/s'); near(st('pulse').v1, 10, 1e-12, 'pulse: 10 m/s');
has('travel', '6.32 m/s'); near(st('travel').v1, 6.32, 0.005, 'travel: 6.32 m/s');
has('standing', '3.79 Hz'); near(st('standing').harmonics(3)[2].f, 3.79, 0.005, 'standing: f₃ = 3.79 Hz'); near(presetSetup(PRESET('standing')).string.left.f, st('standing').harmonics(3)[2].f, 0.002, 'standing: driven at f₃');
has('pluck', '2.53 Hz'); near(st('pluck').harmonics(3)[1].f, 2.53, 0.005, 'pluck: f₂ = 2.53 Hz');
has('junction', '3.54 m/s'); has('junction', '−0.478'); near(st('junction').v2, 3.54, 0.005, 'junction: v₂'); near(st('junction').junctionRT.R, -0.478, 0.0005, 'junction: r');
const rp = (k) => new Ripple(presetSetup(PRESET(k)));
has('twosrc', '5.00 cm'); near(rp('twosrc').lambda, 0.05, 1e-12, 'twosrc: λ'); has('twoslit', '12.0 cm'); near(rp('twoslit').d, 0.12, 1e-12, 'twoslit: d');
has('oneslit', '2.00 cm'); has('oneslit', '6.4 cm'); has('oneslit', '18.2°'); has('oneslit', '38.7°'); near(rp('oneslit').lambda, 0.02, 1e-12, 'oneslit: λ'); { const m = rp('oneslit').minima().filter((q) => q.m > 0); near(m[0].theta * 180 / Math.PI, 18.2, 0.05, 'oneslit: 1st minimum 18.2°'); near(m[1].theta * 180 / Math.PI, 38.7, 0.05, 'oneslit: 2nd minimum 38.7°'); ok(rp('oneslit').minimaLines().filter((l) => l.order <= 2).length === 4, 'oneslit: the first two minima on each side are on the water'); }
has('missing', 'd = 3a'); ok(rp('missing').missingOrders()[0] === 3, 'missing: the 3rd order is the missing one'); has('onesrc', '25.0 cm/s'); near(rp('onesrc').lambda * 8, 0.25, 1e-12, 'onesrc: λf = 25 cm/s');
const sd = (k) => new SoundSim(presetSetup(PRESET(k)));
has('openpipe', '429 Hz'); near(sd('openpipe').f, 428.75, 1e-9, 'openpipe: 429 Hz'); has('closedpipe', '515 Hz'); near(sd('closedpipe').f, 514.5, 1e-9, 'closedpipe: 515 Hz'); ok(sd('closedpipe').h === 3, 'closedpipe: the 3rd harmonic');
has('speaker', '85.8 cm'); near(sd('speaker').lambda, 0.8575, 1e-9, 'speaker: λ'); has('beats', '3 times'); near(sd('beats').fBeat, 3, 1e-9, 'beats: 3 Hz');
has('doppler', '61.5 Hz'); has('doppler', '29.6 Hz'); has('boom', '1.31'); near(sd('boom').mach, 1.31, 0.005, 'boom: Mach 1.31');

// ---- links are clamped to the controls' ranges; unknown things are dropped ----
{ const s = Setup.normalize({ scene: 'osc', osc: { g: 99, parts: [{ kind: 'spring', m: -5, k: 1e9, x0: 3, b: -1 }, { kind: 'rocket' }, { kind: 'pendulum', L: 50, th0: 400 }, { kind: 'spring' }] } });
  ok(s.osc.parts.length === 3, 'at most three oscillators'); near(s.osc.g, 30, 0, 'g clamped'); const p = s.osc.parts[0]; ok(p.m === 0.1 && p.k === 200 && p.x0 === 0.25 && p.b === 0, 'spring values clamped'); ok(s.osc.parts[1].kind === 'spring', 'an unknown kind becomes a spring');
  ok(s.osc.parts[2].L === 3 && s.osc.parts[2].th0 === 160, 'pendulum values clamped'); ok(new Set(s.osc.parts.map((q) => q.id)).size === 3, 'ids made unique'); }
{ const s = Setup.normalize({ scene: 'string', string: { L: 100, FT: -3, mu: 0, left: { kind: 'laser', f: 1000 }, right: { kind: 'free' }, marker: 99 } }); ok(s.string.L === 8 && s.string.FT === 1 && s.string.mu === 0.005, 'string clamped'); ok(s.string.left.kind === 'sine' && s.string.left.f === 40, 'unknown end kind dropped, f clamped'); ok(s.string.marker === 8, 'the dot stays on the string'); }
{ const s = Setup.normalize({ scene: 'ripple', ripple: { f: 0, v: 9, sources: [{}, {}, {}, {}, {}, {}], P: { x: -1, y: 9 }, barrier: { x: 0.2, w: 0.05, d: 0.01 } } }); ok(s.ripple.sources.length === 4, 'at most four sources'); ok(s.ripple.f === 1 && s.ripple.v === 0.5, 'ripple clamped'); ok(s.ripple.P.x === 0 && s.ripple.P.y === 0.22, 'P stays in the tank'); ok(s.ripple.barrier.d >= s.ripple.barrier.w, 'two slits never overlap'); }
ok(Setup.decode('not base64!!') === null && Setup.decode('') === null, 'a broken link reads as nothing (no error)');
done('presets');
