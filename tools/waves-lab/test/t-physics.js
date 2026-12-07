// The physics against hand calculations: periods, energy, damping, resonance, the string's wave speed and
// reflections, superposition, standing waves, the ripple tank's bright and dark lines, beats, Doppler, pipes.
const L = require('./load.js'), { V, Setup, Spring, Pendulum, Oscillators, StringSim, Ripple, SoundSim, presetSetup, PRESET, TAU, agm, ok, near, done } = L;
const osc = (parts, g) => new Oscillators(Setup.normalize({ scene: 'osc', osc: { g: g || 9.8, parts } }));
// times the moving quantity crosses zero going one way (linear interpolation)
const crossings = (f, t0, t1, dt, up) => { const out = []; let a = f(t0); for (let t = t0 + dt; t <= t1; t += dt) { const b = f(t); if (up ? a < 0 && b >= 0 : a > 0 && b <= 0) out.push(t - dt + dt * a / (a - b)); a = b; } return out; };

// ---- springs ----
{ const w = osc([{ kind: 'spring', m: 0.6, k: 15, x0: 0.12 }]), s = w.list[0];
  near(s.T0, TAU * Math.sqrt(0.6 / 15), 1e-12, 'T = 2π√(m/k)'); near(s.T0, 1.2566370614, 1e-9, 'T = 1.2566 s for m = 0.6 kg, k = 15 N/m');
  near(s.at(0).x, 0.12, 1e-12, 'starts at x₀'); near(s.at(0).v, 0, 1e-12, 'from rest'); near(s.at(s.T0 / 2).x, -0.12, 1e-12, 'half a period later it is at −x₀'); near(s.at(s.T0 / 4).v, -0.12 * 5, 1e-12, 'v_max = Aω through the middle');
  let worst = 0; for (let t = 0; t < 10; t += 0.0137) { const q = s.at(t); worst = Math.max(worst, Math.abs(q.E - s.E0)); near(q.a, -(15 / 0.6) * q.x, 1e-9, 'a = −(k/m) x at t = ' + t.toFixed(3)); } ok(worst < 1e-12, 'energy K + U_s is conserved exactly (' + worst + ')');
  near(s.E0, 0.5 * 15 * 0.0144, 1e-12, 'E = ½kx₀²');
  const cr = crossings((t) => s.at(t).x, 0, 8, 1e-3, true); near(cr[3] - cr[2], s.T0, 1e-6, 'measured upward crossings are one period apart'); }
{ const w = osc([{ kind: 'hang', m: 0.25, k: 12, x0: 0.08 }]), s = w.list[0];
  near(s.T0, TAU * Math.sqrt(0.25 / 12), 1e-12, 'hanging: same period'); near(s.d0, 0.25 * 9.8 / 12, 1e-12, 'equilibrium stretch mg/k');
  let worst = 0; for (let t = 0; t < 5; t += 0.011) worst = Math.max(worst, Math.abs(s.at(t).E - s.E0)); ok(worst < 1e-12, 'hanging: K + U_s + U_g is conserved'); near(s.at(0).F.sp + s.at(0).F.G, -12 * 0.08, 1e-12, 'net force F_sp + F_G = −k x');
  for (const t of [0, 0.3, 1.1]) { const q = s.at(t); near(q.Us + q.Ug - 0.5 * 12 * s.d0 * s.d0, q.U, 1e-12, 'hanging: U_s + U_g = ½kx² + constant, at ' + t); } }
// damping: envelope e^{−bt/2m}, regimes, critical return
{ const m = 0.5, k = 18, b = 0.9, s = osc([{ kind: 'spring', m, k, x0: 0.15, b }]).list[0];
  ok(s.regime === 'under', 'b = 0.9: under-damped'); near(s.T, TAU / Math.sqrt(k / m - (b / (2 * m)) ** 2), 1e-12, 'damped period 2π/√(ω₀² − (b/2m)²)');
  const peaks = []; for (let i = 1; i < 6; i++) peaks.push(Math.abs(s.at(i * s.T / 2 + s.T / 2 * 0).x));
  for (let t = 0; t < 8; t += 0.05) ok(Math.abs(s.at(t).x) <= s.envelope(t) + 1e-12, 'never outside the envelope at t = ' + t.toFixed(2));
  near(s.envelope(2) / s.envelope(0), Math.exp(-b / (2 * m) * 2), 1e-12, 'envelope falls as e^{−bt/2m}');
  const E1 = s.at(1).E, E2 = s.at(3).E; ok(E2 < E1, 'damping takes energy away'); }
{ const crit = osc([{ kind: 'spring', m: 0.5, k: 18, x0: 0.15, b: 6 }]).list[0], heavy = osc([{ kind: 'spring', m: 0.5, k: 18, x0: 0.15, b: 15 }]).list[0];
  ok(crit.regime === 'critical', 'b = 2√(km) = 6: critical'); ok(heavy.regime === 'over', 'b = 15: over-damped');
  let cross = false; for (let t = 0; t < 10; t += 0.01) if (crit.at(t).x < -1e-12 || heavy.at(t).x < -1e-12) cross = true; ok(!cross, 'critical and heavy damping never pass the middle');
  near(crit.at(0).x, 0.15, 1e-12, 'critical starts at x₀'); near(crit.at(0).v, 0, 1e-12, 'from rest'); near(heavy.at(0).v, 0, 1e-12, 'over-damped from rest');
  const back = (s) => { for (let t = 0; t < 20; t += 1e-3) if (Math.abs(s.at(t).x) < 0.0015) return t; return Infinity; }; ok(back(crit) < back(heavy), 'critical gets within 1% of the middle sooner than heavy damping');
  // numerical check of the over-damped solution: m a + b v + k x = 0
  for (const t of [0.1, 0.7, 2]) { const q = heavy.at(t), h = 1e-5, a = (heavy.at(t + h).v - heavy.at(t - h).v) / (2 * h); near(a, q.a, 1e-6, 'over-damped: a = dv/dt at ' + t); } }
// driven: the steady amplitude and the resonance peak
{ const m = 0.5, k = 18, b = 0.6, F0 = 0.5; const s = osc([{ kind: 'spring', m, k, x0: 0, b, F0, fd: 0.8 }]).list[0], w0 = Math.sqrt(k / m), wd = TAU * 0.8;
  near(s.Ap, (F0 / m) / Math.sqrt((w0 * w0 - wd * wd) ** 2 + (b / m * wd) ** 2), 1e-12, 'steady amplitude (F₀/m)/√((ω₀² − ω²)² + (bω/m)²)');
  let big = 0; for (let t = 60; t < 70; t += 0.002) big = Math.max(big, Math.abs(s.at(t).x)); near(big, s.Ap, 2e-4 * s.Ap + 1e-6, 'after the transient dies away, the swing is the steady amplitude');
  near(s.fPeak, Math.sqrt(w0 * w0 - (b / m) ** 2 / 2) / TAU, 1e-12, 'resonance peak at √(ω₀² − b²/2m²)/2π');
  let best = 0, fb = 0; for (let f = 0.5; f < 1.5; f += 1e-5) { const a = s.steady(f); if (a > best) { best = a; fb = f; } } near(fb, s.fPeak, 2e-5, 'the steady amplitude is largest at the resonance peak (scan)');
  for (const t of [0.3, 5, 21.4]) { const q = s.at(t), h = 1e-5, a = (s.at(t + h).v - s.at(t - h).v) / (2 * h); near(a, q.a, 1e-6, 'driven: m a = −kx − bv + F₀cos ωt holds at ' + t); } }
// ---- pendulum ----
{ const L0 = 1.2, g = 9.8, small = osc([{ kind: 'pendulum', L: L0, m: 0.5, th0: 2 }]).list[0];
  near(small.T0, TAU * Math.sqrt(L0 / g), 1e-12, 'T₀ = 2π√(L/g)');
  const cr = crossings((t) => small.at(t).th, 0, 12, 2e-4, true); near(cr[2] - cr[1], small.T, 2e-5, 'RK4 pendulum at 2°: measured period = the exact one');
  near(small.T / small.T0, 1 + (2 * Math.PI / 180) ** 2 / 16, 2e-7, 'at 2° the period is T₀(1 + θ₀²/16) to second order');
  for (const deg of [10, 30, 70, 120]) { const p = osc([{ kind: 'pendulum', L: L0, m: 0.5, th0: deg }]).list[0], c = crossings((t) => p.at(t).th, 0, 16, 2e-4, true);
    near(c[2] - c[1], p.T, 5e-5, 'at ' + deg + '°: measured period = T₀/agm(1, cos(θ₀/2))');
    let worst = 0; for (let t = 0; t < 10; t += 0.0131) worst = Math.max(worst, Math.abs(p.at(t).E - p.E0)); ok(worst < 1e-9 * p.E0 + 1e-12, 'at ' + deg + '°: energy kept by RK4 (' + worst + ' J)'); }
  const p70 = osc([{ kind: 'pendulum', L: L0, m: 0.5, th0: 70 }]).list[0]; near(p70.T, 2.4233, 5e-4, '70°: T = 2.42 s (preset note)'); near(p70.T0, 2.19868, 5e-5, 'T₀ = 2.20 s');
  ok((p70.T - p70.T0) / p70.T0 > 0.09 && (p70.T - p70.T0) / p70.T0 < 0.11, 'the small-angle formula is about 10% short at 70°');
  const p10 = osc([{ kind: 'pendulum', L: L0, m: 0.5, th0: 10 }]).list[0]; ok((p10.T - p10.T0) / p10.T0 < 0.002, 'and under 0.2% at 10°');
  const d = osc([{ kind: 'pendulum', L: 1, m: 0.5, th0: 20, b: 0.2 }]).list[0]; ok(d.at(8).E < 0.8 * d.E0, 'a damped pendulum loses energy');
  near(agm(1, Math.SQRT1_2), 0.8472130847939790, 1e-14, 'agm(1, 1/√2) (Gauss)'); }

// ---- string ----
const stringOf = (o) => new StringSim(Setup.normalize({ scene: 'string', string: { L: 4, FT: 20, mu: 0.2, mu2: 0, damp: 0, left: { kind: 'pulse', A: 0.06, w: 0.12, f: 2 }, right: { kind: 'absorb' }, start: { n: 0, A: 0.05 }, marker: 2, ...o } }));
// where the biggest bump is
const peakAt = (S, lo, hi, sign) => { let bx = null, bv = 0; for (let i = 0; i <= S.N; i++) { const x = S.x[i]; if (x < lo || x > hi) continue; const y = S.y(i) * (sign || 1); if (y > bv) { bv = y; bx = x; } } return { x: bx, y: bv }; };
{ const S = stringOf({}); near(S.v1, 10, 1e-12, 'v = √(F_T/μ) = 10 m/s');
  // time the pulse's peak between two marks
  const tAt = (x) => { let prev = -1; while (S.t < 2) { S.advance(S.dt); const p = peakAt(S, 0, 4); if (p.x != null && p.x >= x) return S.t; } return null; };
  const t1 = tAt(1), t2 = tAt(3); near(2 / (t2 - t1), 10, 0.15, 'pulse peak timed from 1 m to 3 m: v = 10 m/s (measured ' + (2 / (t2 - t1)).toFixed(3) + ')');
  const p = peakAt(S, 0, 4); near(p.y, 0.06, 0.003, 'the pulse keeps its height (no dispersion at Courant number 1)'); }
for (const [kind, sign, word] of [['fixed', -1, 'upside down'], ['free', 1, 'the right way up']]) { const S = stringOf({ right: { kind } }); S.advance(0.06 + 0.12 / 2 + 0.6);   // out to 4 m and back to about 2 m
  const up = peakAt(S, 0.5, 3.8, 1), down = peakAt(S, 0.5, 3.8, -1), got = up.y > down.y ? 1 : -1; ok(got === sign, kind + ' end: the pulse comes back ' + word);
  near(Math.max(up.y, down.y), 0.06, 0.004, kind + ' end: the whole pulse comes back'); }
{ const S = stringOf({ right: { kind: 'absorb' } }); S.advance(1.2); let big = 0; for (let i = 0; i <= S.N; i++) big = Math.max(big, Math.abs(S.y(i))); ok(big < 0.002, 'absorbing end: nothing comes back (' + big.toExponential(2) + ' m)'); }
// superposition: two pulses together = each alone, added
{ const both = stringOf({ right: { kind: 'pulse', A: -0.04, w: 0.12, delay: 0 } }); const a = stringOf({ right: { kind: 'fixed' } }), b = stringOf({ left: { kind: 'fixed' }, right: { kind: 'pulse', A: -0.04, w: 0.12, delay: 0 } });
  for (const t of [0.15, 0.2, 0.25, 0.32]) { both.advance(t - both.t); a.advance(t - a.t); b.advance(t - b.t); let worst = 0; for (let i = 0; i <= both.N; i++) worst = Math.max(worst, Math.abs(both.y(i) - a.y(i) - b.y(i))); ok(worst < 1e-12, 'superposition at t = ' + t + ': the string is exactly the sum of the two pulses alone');
    let w2 = 0; for (let i = 0; i <= both.N; i++) w2 = Math.max(w2, Math.abs(both.y(i) - both.ch[0].y[i] - both.ch[1].y[i])); ok(w2 < 1e-15, 'and of its two drawn parts'); }
  both.advance(0.26 - both.t); const mid = both.yAt(2); ok(Math.abs(mid) < 0.06, 'where they overlap the sum is smaller than the bigger pulse (one up, one down)'); }
// standing waves: a string let go in mode n oscillates at f_n
const zeroRate = (S, x, T) => { const ts = []; let a = S.yAt(x); const t0 = S.t; while (S.t < t0 + T) { S.advance(S.dt); const b = S.yAt(x); if (a > 0 && b <= 0) ts.push(S.t); a = b; } return ts; };
for (const [right, n, fn] of [['fixed', 2, (v, L) => 2 * v / (2 * L)], ['fixed', 3, (v, L) => 3 * v / (2 * L)], ['free', 2, (v, L) => 3 * v / (4 * L)], ['free', 1, (v, L) => v / (4 * L)]]) {
  const S = new StringSim(Setup.normalize({ scene: 'string', string: { L: 2.5, FT: 12, mu: 0.3, damp: 0, left: { kind: 'fixed' }, right: { kind: right }, start: { n, A: 0.05 }, marker: 0.3 } })), v = S.v1;
  const ts = zeroRate(S, right === 'free' ? 2.5 : 0.3 * 2.5 / n, 4), f = (ts.length - 1) / (ts[ts.length - 1] - ts[0]); near(f, fn(v, 2.5), 0.002 * fn(v, 2.5), right + ' end, mode ' + n + ': oscillates at ' + fn(v, 2.5).toFixed(4) + ' Hz (measured ' + f.toFixed(4) + ')');
  const h = S.harmonics(4); near(h[0].f, right === 'free' ? v / 10 : v / 5, 1e-12, right + ': lowest harmonic v/' + (right === 'free' ? '4L' : '2L'));
  S.advance(1); const pat = S.pattern(); ok(pat.standing, right + ' mode ' + n + ': read as a standing wave'); ok(pat.n === (right === 'free' ? 2 * n - 1 : n), right + ' mode ' + n + ': harmonic number ' + pat.n);
  const nodes = pat.nodes.filter((x) => x > 0.05 && x < 2.45), want = []; const k = S.modeK(n); for (let j = 1; j * Math.PI / k < 2.45; j++) want.push(j * Math.PI / k); ok(nodes.length === want.length && nodes.every((x, i) => Math.abs(x - want[i]) < 0.03), right + ' mode ' + n + ': nodes at ' + want.map((x) => x.toFixed(3)).join(', ')); }
// driven at f₃: a 3-loop standing wave builds up; off resonance it stays small
{ const run = (f) => { const S = new StringSim(presetSetup(PRESET('standing'))); S.s.left.f = f; S.advance(14); let big = 0; for (let i = 0; i <= S.N; i++) big = Math.max(big, S.env[i]); return [S, big]; };
  const [S, on] = run(3 * Math.sqrt(12 / 0.3) / 5), [, off] = run(3 * Math.sqrt(12 / 0.3) / 5 * 1.12); ok(on > 5 * off, 'driven at f₃ the wave is many times bigger than 12% off it (' + (on * 100).toFixed(1) + ' cm vs ' + (off * 100).toFixed(2) + ' cm)');
  const pat = S.pattern(); ok(pat.standing && pat.n === 3, 'driven at f₃: the 3rd harmonic, read from the string (' + pat.n + ')'); }
// the junction: reflection r = (√μ₁ − √μ₂)/(√μ₁ + √μ₂), inverted going into heavier string
{ const S = new StringSim(presetSetup(PRESET('junction'))), RT = S.junctionRT; near(RT.R, (Math.sqrt(0.1) - Math.sqrt(0.8)) / (Math.sqrt(0.1) + Math.sqrt(0.8)), 1e-12, 'r by hand'); near(RT.R, -0.478, 5e-4, 'r = −0.478 (preset note)');
  near(S.v2, Math.sqrt(10 / 0.8), 1e-12, 'heavy string v₂ = √(F_T/μ₂) = 3.54 m/s');
  S.advance(0.05 + 0.2 + 0.1); const back = peakAt(S, 0, 1.95, -1), on = peakAt(S, 2.05, 4, 1); near(back.y / 0.06, -RT.R, 0.05, 'reflected pulse height |r| A (' + (back.y / 0.06).toFixed(3) + ')'); near(on.y / 0.06, RT.T, 0.06, 'transmitted pulse height t A (' + (on.y / 0.06).toFixed(3) + ')');
  ok(back.y > 0 && peakAt(S, 0, 1.95, 1).y < 0.01, 'the reflection is upside down'); }
{ const S = new StringSim(Setup.normalize({ scene: 'string', string: { L: 4, FT: 10, mu: 0.8, mu2: 0.1, xj: 0.5, left: { kind: 'pulse', A: 0.06, w: 0.3 }, right: { kind: 'absorb' } } })); S.advance(0.15 + 2 / S.v1 + 0.3); const up = peakAt(S, 0, 1.95, 1); ok(up.y > 0.01, 'heavy into light: the reflection is the right way up'); }
// stability: a long hand-shaken run stays bounded; going back in time and forward again gives the same string
{ const S = stringOf({ left: { kind: 'hand' }, right: { kind: 'fixed' } }); for (let i = 0; i < 300; i++) { S.moveHand(0.05 * Math.sin(i / 7)); S.advance(1 / 60); } let big = 0; for (let i = 0; i <= S.N; i++) big = Math.max(big, Math.abs(S.y(i))); ok(big < 0.5, 'hand-shaken for 5 s: bounded (' + big.toFixed(3) + ' m)');
  const t = S.t, y = Array.from(S.ch[0].y); S.seek(2.0); ok(Math.abs(S.t - 2) < S.dt, 'seek goes back to 2 s'); S.advance(t - S.t); let worst = 0; for (let i = 0; i <= S.N; i++) worst = Math.max(worst, Math.abs(S.ch[0].y[i] - y[i])); ok(worst < 1e-12, 'and running on replays the hand exactly'); }
{ const S = stringOf({ L: 0.5, FT: 200, mu: 0.005, left: { kind: 'sine', f: 40, A: 0.01 }, right: { kind: 'fixed' } }); ok(S.N >= 60 && S.dt * S.v1 / S.dx <= 1 + 1e-12, 'fast string: Courant number ≤ 1 with ' + S.N + ' cells'); S.advance(2); let big = 0; for (let i = 0; i <= S.N; i++) big = Math.max(big, Math.abs(S.y(i))); ok(isFinite(big) && big < 1, 'fast string stays bounded'); }

// ---- ripple tank ----
{ const R = new Ripple(presetSetup(PRESET('twosrc'))); near(R.lambda, 0.05, 1e-12, 'λ = v/f = 5 cm'); near(R.d, 0.12, 1e-12, 'd = 12 cm');
  // on the perpendicular bisector: Δr = 0, bright (amplitude 2A)
  near(R.amplitude(0.4, 0), 2, 1e-9, 'midline: constructive, amplitude 2A');
  // along a nodal line r₂ − r₁ = (m + ½)λ the water is still; on an antinodal line it moves 2A
  for (const L of R.lines('nodal')) for (const p of L.pts.filter(Boolean).filter((_, i) => i % 9 === 0)) { const q = R.paths(p.x, p.y); near(Math.abs(q.dr) / R.lambda % 1, 0.5, 1e-9, 'nodal line: Δr = (m + ½)λ'); near(R.amplitude(p.x, p.y), 0, 1e-9, 'nodal line: no motion'); }
  for (const L of R.lines('antinodal')) for (const p of L.pts.filter(Boolean).filter((_, i) => i % 11 === 0)) near(R.amplitude(p.x, p.y), 2, 1e-9, 'antinodal line: amplitude 2A');
  ok(R.lines('nodal').length === 4, '4 nodal lines for d = 2.4 λ (|Δr| = ½λ, 3/2 λ)');
  ok(R.lines('nodal').filter((l) => l.order === 2).length === 2, 'two "second" nodal lines, one each side');
  // a snapped detector lands on the line
  const s = R.snap(0.42, 0.09, 0.02); ok(s && Math.abs(R.amplitude(s.x, s.y) - (s.q % 1 ? 0 : 2)) < 1e-6, 'snap puts P exactly on a bright or dark line');
  // height: the sum of the two waves
  const h = R.height(0.3, 0.07, 0.123), r1 = Math.hypot(0.3 - 0.06, 0.07 - 0.06), r2 = Math.hypot(0.3 - 0.06, 0.07 + 0.06), w = TAU * 6, k = TAU / 0.05; near(h, Math.cos(k * r1 - w * 0.123) + Math.cos(k * r2 - w * 0.123), 1e-12, 'height is the sum cos(kr₁ − ωt) + cos(kr₂ − ωt)'); }
{ const R = new Ripple(presetSetup(PRESET('antiphase'))); near(R.amplitude(0.4, 0), 0, 1e-9, 'out of phase: the midline is dark'); const q = R.paths(0.4, 0); ok(q.type === 'destructive', 'and P there reads destructive'); }
// the two-slit pattern: maxima on the screen where Δr = mλ, the far-field d sin θ = mλ nearly
{ const R = new Ripple(presetSetup(PRESET('twoslit'))), sc = R.screen(0.55, 800); near(R.lambda, 0.03, 1e-12, 'λ = 3.00 cm');
  const ps = sc.peaks.filter((y) => Math.abs(y) < 0.21); ok(ps.length >= 3, 'three bright fringes on the screen (' + ps.length + ')');
  for (const y of ps) { const q = R.paths(0.55, y); near(Math.abs(q.dr) / R.lambda, Math.round(Math.abs(q.dr) / R.lambda), 0.08, 'bright fringe at y = ' + (y * 100).toFixed(1) + ' cm: Δr = mλ'); }
  const mid = ps.reduce((a, y) => (Math.abs(y) < Math.abs(a) ? y : a), 1); near(mid, 0, 0.003, 'central maximum on the axis'); }
{ const wide = new Ripple(Setup.normalize({ scene: 'ripple', ripple: { v: 0.3, f: 12, plane: true, barrier: { x: 0.2, w: 0.12, n: 1 } } }));
  near(wide.amplitude(0.24, 0), 1, 0.12, 'a wide slit passes the plane wave on (Huygens sum ≈ 1 just behind it)');
  const spread = (w) => { const R = new Ripple(Setup.normalize({ scene: 'ripple', ripple: { v: 0.3, f: 12, plane: true, barrier: { x: 0.2, w, n: 1 } } })), s = R.screen(0.55, 600); let lo = 0; for (let i = 0; i < s.I.length; i++) if (s.I[i] > 0.5) { lo = Math.abs(s.ys[i]); break; } return lo; };
  ok(spread(0.02) > spread(0.06), 'a narrower slit spreads the wave out more'); }
{ const R = new Ripple(presetSetup(PRESET('onesrc'))); near(R.amplitude(0.12 + 0.02, 0), 1, 1e-9, 'spreading: amplitude A at r₀'); near(R.amplitude(0.12 + 0.08, 0), 0.5, 1e-9, 'and A/2 at 4 r₀ (1/√r)'); }

// ---- one slit: dark directions a sin θ = mλ, from the condition and from the Huygens sum far off ----
const slit = (a, f, n, d) => new Ripple(Setup.normalize({ scene: 'ripple', ripple: { v: 0.3, f, plane: true, barrier: { x: 0.2, w: a, d: d || 0.12, n: n || 1 } } }));
const darkNear = (R, th0, r, span) => { let best = Infinity, bt = th0; for (let t = th0 - span; t <= th0 + span; t += 2e-4) { const A = R.amplitude(R.bar.x + r * Math.cos(t), r * Math.sin(t)); if (A < best) { best = A; bt = t; } } return { t: bt, A: best }; };
for (const [a, f] of [[0.064, 15], [0.05, 13], [0.035, 16]]) { const R = slit(a, f), lam = 0.3 / f;
  for (const q of R.minima()) { near(a * Math.sin(q.theta), q.m * lam, 1e-12, 'a = ' + a * 100 + ' cm: minimum m = ' + q.m + ' satisfies a sin θ = mλ'); }
  ok(R.minima().length === 2 * Math.floor(a / lam * (1 - 1e-9)), 'a = ' + a * 100 + ' cm: as many minima each side as a/λ allows (' + R.minima().length / 2 + ')');
  for (const q of R.minima().filter((x) => Math.abs(x.m) <= 2)) { const far = darkNear(R, q.theta, 3, 0.12), mid = R.amplitude(R.bar.x + 3, 0); near(far.t * 180 / Math.PI, q.theta * 180 / Math.PI, 0.05, 'a = ' + a * 100 + ' cm, 3 m out: the Huygens sum is darkest at the m = ' + q.m + ' line (' + (far.t * 180 / Math.PI).toFixed(2) + '°)'); ok(far.A < 0.03 * mid, '… and nearly still there'); }
  // the central band: from the −1st to the +1st minimum, 2 asin(λ/a), measured from the field
  const p1 = darkNear(R, Math.asin(lam / a), 3, 0.12).t, m1 = darkNear(R, -Math.asin(lam / a), 3, 0.12).t; near((p1 - m1) * 180 / Math.PI, 2 * Math.asin(lam / a) * 180 / Math.PI, 0.1, 'a = ' + a * 100 + ' cm: central band 2 asin(λ/a) wide (measured)'); }
{ const wide = slit(0.064, 15), narrow = slit(0.04, 15); ok(narrow.minima().find((q) => q.m === 1).theta > wide.minima().find((q) => q.m === 1).theta, 'a narrower slit, a wider central band');
  const R = slit(0.064, 15), L1 = R.minimaLines(); ok(L1.every((L) => V.dist(L.pts[0], { x: R.bar.x, y: 0 }) >= R.rStart - 1e-9 && R.rStart >= R.a * R.a / (2 * R.lambda)), 'the drawn minima start a²/2λ or more from the slit (the far pattern)');
  // in the tank (0.35 m out) the field's minima are already within half a degree of the far lines
  for (const q of R.minima().filter((x) => Math.abs(x.m) <= 2)) near(darkNear(R, q.theta, 0.35, 0.1).t * 180 / Math.PI, q.theta * 180 / Math.PI, 0.5, 'in the tank, 35 cm out: m = ' + q.m + ' within half a degree'); }
// the verdict for P
{ const R = slit(0.064, 15), th1 = Math.asin(0.02 / 0.064), at = (t) => R.slitAngle(R.bar.x + 0.3 * Math.cos(t), 0.3 * Math.sin(t));
  ok(at(0).verdict === 'central' && at(th1 * 0.5).verdict === 'central', 'straight through and inside the first minima: central bright band'); ok(at(th1).verdict === 'dark' && at(th1).m === 1 && at(-th1).m === -1, 'on the 1st minimum: dark, m = ±1');
  ok(at(Math.asin(1.05 * 0.02 / 0.064)).verdict === 'dark', 'within the tolerance (ratio 1.05): dark'); ok(at(Math.asin(1.5 * 0.02 / 0.064)).verdict === 'side', 'half way to the 2nd minimum: a side band'); ok(at(Math.asin(0.95 * 0.02 / 0.064)).verdict === 'dark' && at(Math.asin(0.9 * 0.02 / 0.064)).verdict === 'central', 'ratio 0.95 dark, 0.90 still the central band');
  near(at(0.4).ratio, 0.064 * Math.sin(0.4) / 0.02, 1e-12, '(a sin θ)/λ by hand'); }
// two wide slits: a bright order on a single-slit minimum is missing when d/a is whole
{ const R = slit(0.035, 20, 2, 0.105), lam = 0.015, th = (m) => Math.asin(m * lam / 0.105), I = (t, r) => R.amplitude(R.bar.x + r * Math.cos(t), r * Math.sin(t)) ** 2;
  ok(R.missingOrders().join() === '3,6', 'd = 3a: orders 3 and 6 are missing (on paper)'); ok(I(th(3), 3) < 0.03 * I(th(1), 3) && I(th(3), 3) < 0.05 * I(th(2), 3), 'd = 3a, 3 m out: the 3rd bright line is (almost) gone (' + (I(th(3), 3) / I(th(1), 3)).toFixed(4) + ' of the 1st)');
  ok(I(th(3), 0.39) < 0.03 * I(0, 0.39), 'and on the tank’s screen line too');
  near(R.envelope(th(3)), 0, 1e-12, 'the envelope is zero there'); near(R.envelope(0), 1, 1e-12, 'and 1 straight through');
  const I2 = (R2, t) => R2.amplitude(R2.bar.x + 3 * Math.cos(t), 3 * Math.sin(t)) ** 2, twice = slit(0.0525, 20, 2, 0.105), notWhole = slit(0.0404, 20, 2, 0.105);
  ok(twice.missingOrders()[0] === 2 && I2(twice, th(2)) < 0.01 * I2(twice, 0), 'd = 2a: the 2nd bright line is missing');
  ok(notWhole.missingOrders().length === 0 && I2(notWhole, th(2)) > 0.6 * notWhole.envelope(th(2)) * I2(notWhole, 0), 'd/a = 2.6: none missing, the 2nd bright line is there at the envelope’s height'); }

// ---- the semicircular screen: the count, the true maxima, Δr = mλ, the angles approaching asin(mλ/d) ----
const arcTank = (dl, R, lam, extra) => { lam = lam || 0.025; const d = dl * lam; return new Ripple(Setup.normalize({ scene: 'ripple', ripple: { v: 0.3, f: 0.3 / lam, sources: [{ id: 's1', x: 0.05, y: d / 2 }, { id: 's2', x: 0.05, y: -d / 2 }], arc: { R: R || 0.45, th: 10 }, ...(extra || {}) } })); };
for (const dl of [0.6, 0.95, 1.05, 2, 2.4, 2.97, 3, 3.03, 3.6, 4.99, 5.01, 7.5, 8.5, 11.9, 12.3]) { const R = arcTank(dl), F = R.fringes();
  ok(F.length === 2 * Math.floor(dl + 1e-9) + 1, 'd/λ = ' + dl + ': ' + F.length + ' bright fringes = 2·floor(d/λ) + 1'); ok(R.mMax === Math.floor(dl + 1e-9), 'd/λ = ' + dl + ': m_max = ' + R.mMax);
  ok(F.every((f, i) => i === 0 || f.theta > F[i - 1].theta) && F.every((f) => f.m === Math.round(f.m)), 'd/λ = ' + dl + ': in order, m whole');
  const whole = Math.abs(dl - Math.round(dl)) < 1e-9; ok(F.filter((f) => f.grazing).length === (whole ? 2 : 0), 'd/λ = ' + dl + (whole ? ': the last pair grazes, at ±90°' : ': none grazing'));
  if (whole) ok(F.filter((f) => f.grazing).every((f) => Math.abs(Math.abs(f.theta) - Math.PI / 2) < 1e-12 && Math.abs(f.m) === dl), 'd/λ = ' + dl + ': grazing fringes are m = ±' + dl + ' exactly at 90°'); }
{ const R = arcTank(3.6, 0.4, 0.05), F = R.fringes(), lam = 0.05;
  for (const f of F) { const p = R.arcPoint(f.theta), q = R.paths(p.x, p.y), A = (t) => { const z = R.arcPoint(t); return R.amplitude(z.x, z.y); };
    near(q.dr, f.m * lam, 1e-9, 'm = ' + f.m + ': on the arc Δr = r₂ − r₁ = mλ'); near(A(f.theta), 2, 1e-9, 'm = ' + f.m + ': the water moves 2A there'); ok(A(f.theta) >= A(f.theta + 0.003) && A(f.theta) >= A(f.theta - 0.003), 'm = ' + f.m + ': a true maximum of the field along the arc'); }
  for (const q of R.darks()) { const p = R.arcPoint(q.theta); near(R.amplitude(p.x, p.y), 0, 1e-9, 'dark at Δr = (m + ½)λ on the arc (' + q.target + ')'); }
  // the unrolled strip / graph: brightest exactly where the fringes are
  const s = R.arcScreen(721); for (const f of F) { const i = Math.round((f.theta + Math.PI / 2) / Math.PI * 720); ok(s.I[i] > 0.97 && s.I[i] >= s.I[Math.max(0, i - 3)] - 1e-9 && s.I[i] >= s.I[Math.min(720, i + 3)] - 1e-9, 'the graph along the arc peaks at the m = ' + f.m + ' fringe'); }
  // near field: the angles are a little off the formula and approach it as R grows; the count does not change
  let prev = Infinity; for (const Rr of [0.15, 0.3, 0.6, 1.5, 5]) { const T = arcTank(3.6, 0.4, 0.05); T.arc.R = Rr; const G = T.fringes(), f2 = G.find((f) => f.m === 2), err = Math.abs(f2.theta - f2.formula) * 180 / Math.PI; ok(G.length === 7, 'R = ' + Rr + ' m: still seven fringes'); ok(err < prev, 'R = ' + Rr + ' m: m = 2 is ' + err.toFixed(3) + '° from asin(2λ/d), closer than at a smaller R'); prev = err; }
  ok(prev < 0.02, 'five metres out the angles agree with asin(mλ/d) to 0.02°'); near(F.find((f) => f.m === 3).formula * 180 / Math.PI, Math.asin(3 / 3.6) * 180 / Math.PI, 1e-9, 'the formula angle asin(3λ/d)'); }
{ const R = arcTank(3.6, 0.4, 0.05, { sources: [{ id: 's1', x: 0.05, y: 0.09 }, { id: 's2', x: 0.05, y: -0.09, phase: 180 }] }); ok(R.fringes().length === 8 && R.fringes().every((f) => Math.abs(R.paths(R.arcPoint(f.theta).x, R.arcPoint(f.theta).y).q - f.m) < 1e-9), 'out of phase: 8 bright fringes, each where Δr/λ + Δφ is whole'); }
{ const R = new Ripple(Setup.normalize({ scene: 'ripple', ripple: { v: 0.3, f: 20, plane: true, barrier: { x: 0.16, w: 0.012, d: 0.105, n: 2 }, arc: { R: 0.4, th: 0 } } })); near(R.arc.M.x, 0.16, 1e-12, 'two slits: the semicircle is centred on the middle of the slits'); ok(R.fringes().length === 2 * Math.floor(0.105 / 0.015 + 1e-9) + 1, 'and counts 2·floor(d/λ) + 1 fringes'); }

// ---- sound ----
{ const S = new SoundSim(presetSetup(PRESET('openpipe'))); near(S.f, 2 * 343 / 1.6, 1e-9, 'open pipe f₂ = 2v/2L'); near(S.lambda, 0.8, 1e-12, 'λ₂ = L');
  const nd = S.nodes(); ok(nd.disp.length === 2 && Math.abs(nd.disp[0] - 0.2) < 1e-9 && Math.abs(nd.disp[1] - 0.6) < 1e-9, 'open pipe, 2nd harmonic: air still at L/4 and 3L/4');
  ok(nd.press.some((x) => x === 0) && nd.press.some((x) => Math.abs(x - 0.8) < 1e-9), 'open ends are pressure nodes');
  near(S.disp(0, 0), 1, 1e-12, 'open end: displacement antinode'); }
{ const S = new SoundSim(presetSetup(PRESET('closedpipe'))); near(S.f, 3 * 343 / 2, 1e-9, 'closed pipe n = 2 is the 3rd harmonic, 3v/4L'); ok(S.harmonics(3).map((h) => h.n).join() === '1,3,5', 'closed pipe: odd harmonics only');
  near(S.disp(0, 0.0003), 0, 1e-12, 'closed end: the air cannot move'); near(Math.abs(S.disp(0.5, 0)), 1, 1e-12, 'open end: it moves most'); near(S.press(0.5, 0), 0, 1e-12, 'open end: no pressure change');
  const cc = new SoundSim(Setup.normalize({ scene: 'sound', sound: { kind: 'tube', tube: { L: 0.5, ends: 'cc', n: 1 } } })); near(cc.f, 343, 1e-9, 'closed both ends: f₁ = v/2L'); near(cc.press(0, 0), -1, 1e-12, 'closed end: pressure antinode'); }
{ const S = new SoundSim(presetSetup(PRESET('speaker'))); near(S.lambda, 343 / 400, 1e-12, 'λ = v/f'); near(S.disp(0.3, 0.01), Math.cos(TAU / S.lambda * 0.3 - TAU * 400 * 0.01), 1e-12, 'travelling wave s = cos(kx − ωt)'); near(S.disp(1.2, 0.001), 0, 0, 'not yet arrived'); }
{ const S = new SoundSim(presetSetup(PRESET('beats'))); near(S.fBeat, 3, 1e-9, 'beat frequency |f₁ − f₂| = 3 Hz');
  // loud moments of the sum, measured
  const loud = []; let prev = 0; for (let t = 0; t < 2; t += 1e-4) { const e = S.envelope(t); if (e > 1.999 && t - prev > 0.1) { loud.push(t); prev = t; } } near((loud.length - 1) / (loud[loud.length - 1] - loud[0]), 3, 0.01, 'the sum is loud 3 times a second');
  let worst = 0; for (let t = 0; t < 0.5; t += 1.3e-4) { const [a, b] = S.beat(t); worst = Math.max(worst, Math.abs(a + b) - S.envelope(t)); } ok(worst < 1e-9, 'the sum never pokes out of the envelope 2|cos(πΔf t)|'); }
{ const S = new SoundSim(presetSetup(PRESET('doppler'))); S.advance(0.12); const ahead = S.heard(15), behind = S.heard(-22);
  near(S.predicted(15), 40 * 343 / (343 - 120), 1e-9, 'ahead: f v/(v − v_s)'); near(S.predicted(-22), 40 * 343 / (343 + 120), 1e-9, 'behind: f v/(v + v_s)');
  near(ahead, S.predicted(15), 1e-6, 'counted crests ahead = f v/(v − v_s) (' + ahead.toFixed(3) + ' Hz)'); near(behind, S.predicted(-22), 1e-6, 'counted crests behind = f v/(v + v_s) (' + behind.toFixed(3) + ' Hz)');
  near(S.predicted(15), 61.52, 0.01, '61.5 Hz (preset note)'); near(S.predicted(-22), 29.63, 0.01, '29.6 Hz (preset note)'); }
{ const S = new SoundSim(presetSetup(PRESET('boom'))); near(S.mach, 450 / 343, 1e-12, 'Mach number v_s/v'); ok(S.predicted(15) === null, 'no simple f′ above the speed of sound'); }
done('physics');
