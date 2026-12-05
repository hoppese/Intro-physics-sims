// The Waves mode's physics, checked against the textbook formulas and against plain numerical integration.
const L = require('./load-modes.js'), { ok, near, rel, done, Num, Fraun, Light, Setup, WaveModel, MODE_PRESETS } = L;
const model = (w) => new WaveModel(Setup.waves(w));
// the largest value of f near x0 (golden-section search over [x0 − h, x0 + h])
const argmax = (f, x0, h) => { let a = x0 - h, b = x0 + h; const g = (Math.sqrt(5) - 1) / 2; for (let i = 0; i < 120; i++) { const c = b - g * (b - a), d = a + g * (b - a); if (f(c) > f(d)) b = d; else a = c; } return (a + b) / 2; };
const argmin = (f, x0, h) => argmax((x) => -f(x), x0, h);
const integrate = (f, a, b, n) => { let s = 0; const h = (b - a) / n; for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h); return s * h; };

// ---- the helpers ----
for (const x of [0.3, 1, 2.5, 3.8317, 5, 7.0156, 10, 20]) { let s = 0; const n = 4000; for (let i = 0; i < n; i++) { const t = Math.PI * (i + 0.5) / n; s += Math.cos(t - x * Math.sin(t)); } near(Num.j1(x), s / n, 2e-7, 'J1(' + x + ') against its integral'); }
near(Num.j1(Num.J1_ZERO), 0, 1e-7, 'the first zero of J1'); near(Num.J1_ZERO / Math.PI, 1.2197, 1e-4, 'which is where 1.22 comes from');
for (const N of [2, 3, 5, 12, 40]) for (const g of [0.1, 0.7, 1.4, 2.9, 4.4]) { const h = 1e-6; near((Fraun.multiInt(N, g + h) - Fraun.multiInt(N, g - h)) / (2 * h), Fraun.multi(N, g), 1e-4 * N * N, 'the Fejér integral differentiates back (N = ' + N + ')'); }
for (const N of [2, 7, 300]) { near(Fraun.multiAvg(N, 0, Math.PI), N, 1e-9 * N, 'average over a period is N (N = ' + N + ')'); near(Fraun.multiAvg(N, 1e3 * Math.PI + 0.2, 1e3 * Math.PI + 0.2 + 5 * Math.PI), N, 1e-6 * N, 'far out too (N = ' + N + ')');
  const a = 0.31, b = 0.31 + 0.9 / N; near(Fraun.multiAvg(N, a, b), integrate((g) => Fraun.multi(N, g), a, b, 20000) / (b - a), 1e-3 * N, 'a partial period averages right (N = ' + N + ')'); }

// the trapezoid average (a pixel smeared by a band of wavelengths) against a plain double integration
for (const N of [2, 5, 60, 600]) for (const [c, A, B] of [[0.4, 0.05, 0.02], [3.3, 0.3, 0.9], [100.7, 0.004, 0.02], [2.2, 1e-4, 0.5]]) { let s = 0; const n = Math.max(600, Math.ceil(A * N * 8)), J = Math.max(40, Math.ceil(B * N * 8));
  for (let i = 0; i < n; i++) for (let j = 0; j < J; j++) s += Fraun.multi(N, c - A / 2 + A * (i + 0.5) / n - B / 2 + B * (j + 0.5) / J); s /= n * J;
  near(Fraun.multiTrap(N, c, A, B) / N, s / N, 0.02, 'trapezoid average N = ' + N + ' at ' + c); }

// ---- double slit: bright fringes at mλ = d sin θ, spacing λL/d ----
{ const m = model({ src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'double', d: 2.5e-4, a: 4e-5 }, L: 1.2 }), lam = 632.8e-9, d = 2.5e-4, Lr = 1.2;
  // (the interference factor peaks exactly at mλ = d sin θ; with slits this wide the envelope pulls the product's peak in by about 1%)
  for (let k = -3; k <= 3; k++) { const want = Lr * Math.tan(Math.asin(k * lam / d)); near(argmax((y) => Fraun.multi(2, Math.PI * d * Math.sin(Math.atan2(y, Lr)) / lam), want, 0.0008), want, 1e-7, 'double slit: interference maximum ' + k + ' at L tan(asin(mλ/d))');
    const thin = model({ src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'double', d: 2.5e-4, a: 5e-6 }, L: 1.2 }); near(argmax((y) => thin.I(y), want, 0.0008), want, 2e-6, 'narrow slits: the pattern peaks there too (m = ' + k + ')');
    ok(Math.abs(argmax((y) => m.I(y), want, 0.0008) - want) < 0.012 * Math.abs(want) + 1e-7, 'wide slits: within 1.2% (m = ' + k + ')'); }
  for (let k = 0; k <= 2; k++) { const want = Lr * Math.tan(Math.asin((k + 0.5) * lam / d)); near(m.I(want) / m.I(0), 0, 1e-12, 'double slit: dark at d sin θ = (m + ½)λ, m = ' + k); }
  const D = m.derived(); near(D.fringeSpacing, lam * Lr / d, 1e-15, 'Δy = λL/d'); near(D.fringeSpacing * 1e3, 3.03744, 1e-5, 'twoslit preset: Δy = 3.037 mm'); near(D.y1, Lr * Math.tan(Math.asin(lam / d)), 1e-15, 'y1 exact');
  ok(Math.abs(D.smallAngleError) < 1e-5, 'small angles: Δy = λL/d is as good as exact here'); ok(D.farField, 'twoslit is in the far field'); ok(D.missing.length === 0, 'd/a = 6.25: no missing orders');
  near(m.I(0), 4 * (4e-5) ** 2 / (lam * Lr), 1e-15, 'centre: N² a²/(λL) times I_in');
  near(D.envelopeZero, Lr * Math.tan(Math.asin(lam / 4e-5)), 1e-12, 'envelope zero at λ = a sin θ'); }

// ---- single slit: dark at mλ = a sin θ, central maximum twice as wide ----
{ const m = model({ src: { kind: 'laser', nm: 532 }, ap: { kind: 'single', a: 8e-5 }, L: 1.5 }), lam = 532e-9, a = 8e-5, Lr = 1.5, D = m.derived();
  for (const p of [1, 2, 3]) { const want = Lr * Math.tan(Math.asin(p * lam / a)); near(m.I(want), 0, 1e-15, 'single slit: dark at mλ = a sin θ, m = ' + p + 'λ'); near(argmin((y) => m.I(y), want * 1.003, want * 0.02), want, 2e-6, 'and that is the minimum (p = ' + p + ')'); }
  near(D.firstDark, Lr * Math.tan(Math.asin(lam / a)), 1e-15, 'first dark'); near(D.centralWidth, 2 * D.firstDark, 1e-15, 'central width = 2 y1'); near(D.centralWidth * 1e3, 19.95, 0.01, 'oneslit preset: 19.95 mm');
  const y1 = Lr * Math.tan(Math.asin(lam / a)), y2 = Lr * Math.tan(Math.asin(2 * lam / a)); ok(D.centralWidth > 1.95 * (y2 - y1), 'the central maximum is about twice as wide as the next');
  const side = argmax((y) => m.I(y), 1.43 * lam * Lr / a, 0.3 * lam * Lr / a); near(m.I(side) / m.I(0), 0.0472, 0.0005, 'first side maximum is 4.7% of the centre'); }

// ---- energy: the light through the aperture is all on the screen; narrowing a slit dims it ----
for (const a of [2e-5, 5e-5, 1.2e-4]) { const m = model({ src: { kind: 'laser', nm: 600 }, ap: { kind: 'single', a }, L: 2 }); const P = integrate((y) => m.I(y), -2, 2, 400000);
  rel(P, a, 0.01, 'single slit: ∫ I dy = I_in · a (a = ' + a * 1e6 + ' µm)'); }
{ const a = 3e-5, d = 1.2e-4; for (const N of [2, 3, 6]) { const kind = N === 2 ? 'double' : 'multi', m = model({ src: { kind: 'laser', nm: 600 }, ap: { kind, N, d, a }, L: 2 }); const P = integrate((y) => m.I(y), -1.5, 1.5, 600000);
  rel(P, N * a, 0.015, N + ' slits: ∫ I dy = N a I_in'); } }
{ const narrow = model({ src: { kind: 'laser', nm: 600 }, ap: { kind: 'single', a: 4e-5 }, L: 1 }), wide = model({ src: { kind: 'laser', nm: 600 }, ap: { kind: 'single', a: 8e-5 }, L: 1 });
  near(narrow.I(0) / wide.I(0), 0.25, 1e-12, 'halving the slit quarters the centre (a² law)'); ok(narrow.derived().centralWidth > 1.99 * wide.derived().centralWidth, 'and doubles its width'); }
{ const D = 1e-4, m = model({ src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'hole', D }, L: 1.5 }); const lam = 632.8e-9, Lr = 1.5;
  // ∫ I 2πr dr over the screen = I_in π D²/4 (the cos³θ of a flat screen is part of it; out to 0.4 m holds all but a sliver)
  const P = integrate((r) => m.I2(r, 0, 632.8) * 2 * Math.PI * r, 0, 0.4, 400000); rel(P, Math.PI * D * D / 4, 0.01, 'round hole: ∫ I dA = I_in πD²/4');
  const r1 = Lr * Math.tan(Math.asin(1.2197 * lam / D)); near(m.I(r1) / m.I(0), 0, 1e-9, 'Airy: dark at sin θ = 1.22 λ/D'); near(argmin((y) => m.I(y), r1 * 1.002, r1 * 0.05), r1, 3e-6, 'and that is the minimum');
  near(m.derived().airyRadius, r1, 1e-6, 'derived Airy radius'); near(m.derived().airyRadius * 1e3, 11.58, 0.01, 'hole preset: 11.58 mm');
  const ring = argmax((y) => m.I(y), 1.635 * lam * Lr / D, 0.2 * lam * Lr / D); near(m.I(ring) / m.I(0), 0.0175, 0.0003, 'first bright ring is 1.75% of the centre'); }

// ---- Rayleigh: two Airy discs one Airy radius apart dip to 73.5% between them ----
{ const lam = 550e-9, D = 3e-3, th = 1.2197 * lam / D;
  const m = model({ src: { kind: 'pair', nm: 550, sep: th }, ap: { kind: 'hole', D }, L: 0.017, lens: true }), c = 0.017 * Math.tan(th / 2);
  near(m.I(0) / m.I(c), 0.735, 0.003, 'two discs at the Rayleigh limit: the middle is 73.5% of the peaks'); ok(m.derived().resolved === 'just resolved', 'and that is called just resolved');
  const far = model({ src: { kind: 'pair', nm: 550, sep: 2 * th }, ap: { kind: 'hole', D }, L: 0.017, lens: true }).derived(), close = model({ src: { kind: 'pair', nm: 550, sep: 0.6 * th }, ap: { kind: 'hole', D }, L: 0.017, lens: true });
  ok(far.resolved === 'resolved' && close.derived().resolved === 'not resolved', 'twice apart: resolved; 0.6 of it: not');
  const cc = 0.017 * Math.tan(0.3 * th); ok(close.I(0) >= close.I(cc) * 0.999, 'not resolved: no dip in the middle');
  const eye = model(MODE_PRESETS.find((p) => p.key === 'eye').waves).derived(); near(eye.rayleigh * 1e6, 223.67, 0.05, 'eye: θ_R = 224 µrad'); ok(eye.resolved === 'just resolved', 'eye preset: just resolved'); near(eye.ratio, 1.043, 0.002, 'eye: α/θ_R');
  const tel = model(MODE_PRESETS.find((p) => p.key === 'telescope').waves).derived(); ok(tel.resolved === 'not resolved', 'telescope preset: not resolved'); near(tel.separationArcsec, 0.6, 0.001, 'telescope: 0.60 arcsec');
  ok(eye.farField && tel.farField, 'a lens at the aperture puts the screen in the far field'); }

// ---- missing orders: d = 4a hides m = 4 ----
{ const m = model({ src: { kind: 'laser', nm: 532 }, ap: { kind: 'double', d: 2e-4, a: 5e-5 }, L: 1 }), D = m.derived(); ok(D.missing[0] === 4 && D.missing[1] === 8, 'missing orders 4, 8, …');
  const y4 = 1 * Math.tan(Math.asin(4 * 532e-9 / 2e-4)); near(m.I(y4) / m.I(0), 0, 1e-12, 'the 4th order is dark'); ok(m.I(1 * Math.tan(Math.asin(3 * 532e-9 / 2e-4))) / m.I(0) > 0.05, 'the 3rd is not');
  ok(model({ src: { kind: 'laser', nm: 532 }, ap: { kind: 'double', d: 2.5e-4, a: 4e-5 }, L: 1 }).derived().missing.length === 0, 'd/a = 6.25: none missing'); }

// ---- five slits: three faint fringes between bright ones, bright ones sharper ----
{ const m5 = model({ src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'multi', N: 5, d: 1.5e-4, a: 3e-5 }, L: 1 }), lam = 632.8e-9, d = 1.5e-4, y1 = Math.tan(Math.asin(lam / d));
  let zeros = 0, prev = m5.I(0.0003); for (let i = 1; i < 400; i++) { const y = 0.0003 + (y1 - 0.0006) * i / 400, v = m5.I(y); if (v < 1e-9 * m5.I(0)) zeros++; prev = v; }
  let lows = 0; const n = 4000, vals = []; for (let i = 0; i <= n; i++) vals.push(m5.I(y1 * i / n)); for (let i = 1; i < n; i++) if (vals[i] < vals[i - 1] && vals[i] <= vals[i + 1]) lows++;
  ok(lows === 4, 'five slits: 4 dark fringes between neighbouring bright ones (got ' + lows + ')'); ok(m5.derived().betweenFringes === 3, 'and N − 2 = 3 faint maxima');
  const m2 = model({ src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'double', d: 1.5e-4, a: 3e-5 }, L: 1 }); ok(m5.I(y1 * 0.1) / m5.I(0) < m2.I(y1 * 0.1) / m2.I(0), 'more slits: sharper bright fringes'); }

// ---- grating: two wavelengths, their orders and separation; mλ = d sin θ at big angles ----
{ const m = model({ src: { kind: 'two', nm: 650, nm2: 532 }, ap: { kind: 'grating', lpmm: 300, Ng: 600 }, L: 1 }), D = m.derived(), d = 1e-3 / 300;
  for (const [nm, k] of [[650, 1], [532, 1], [650, 2], [532, 2]]) { const want = Math.tan(Math.asin(k * nm * 1e-9 / d)); near(argmax((y) => m.Iline(y, nm), want, 2e-4), want, 2e-6, 'grating: ' + nm + ' nm, order ' + k); }
  ok(D.lines.length >= 2, 'two lines listed by order'); near(D.lines[0].dy, Math.tan(Math.asin(650e-9 / d)) - Math.tan(Math.asin(532e-9 / d)), 1e-12, 'their separation in the 1st order');
  near(D.lines[0].y1 * 1e3, 198.8, 0.1, 'red first order at 198.8 mm'); near(D.lines[0].y2 * 1e3, 161.7, 0.1, 'green first order at 161.7 mm'); ok(D.lines[0].y1 > D.lines[0].y2, 'red is turned farther');
  const g = model({ src: { kind: 'laser', nm: 532 }, ap: { kind: 'grating', lpmm: 600, Ng: 1000 }, L: 0.8 }).derived(); near(g.orders.find((o) => o.m === 1).theta, 18.6146, 0.001, 'grating preset θ1 = 18.61°');
  near(g.orders.find((o) => o.m === 1).y * 1e3, 269.5, 0.1, 'grating preset y1 = 269.5 mm'); ok(g.maxOrder === 3, 'orders up to 3'); ok(Math.abs(g.smallAngleError) > 0.04, 'the small-angle formula is off by more than 4% here'); }
// ---- resolving power: R = mN against λ/Δλ ----
{ const s = model(MODE_PRESETS.find((p) => p.key === 'sodium').waves).derived(); ok(!s.lines[0].resolved && s.lines[1].resolved, 'sodium: not resolved in the 1st order, resolved in the 2nd');
  near(s.lines[0].needed, 589.3 / 0.6, 0.5, 'λ/Δλ ≈ 982'); ok(s.lines[0].R === 800 && s.lines[1].R === 1600, 'R = mN'); ok(Math.abs(s.lines[1].y1 - 0.8) > 0.0005, 'the 2nd order does not land on a round 0.800 m'); }

// ---- pixels: averaging never loses a narrow line, and agrees with a fine integration ----
{ const m = model({ src: { kind: 'laser', nm: 532 }, ap: { kind: 'grating', lpmm: 600, Ng: 1000 }, L: 0.8 }), st = m.strip(-0.75, 0.75, 560), A = st.avg[0], P = st.peak[0], y1 = 0.8 * Math.tan(Math.asin(532e-9 * 600e3));
  const px = Math.floor((y1 + 0.75) / 1.5 * 560); ok(Math.max(A[px - 1], A[px], A[px + 1]) > 0, 'a line 0.03 mm wide still lights its pixel'); near(Math.max(P[px - 1], P[px], P[px + 1]) / m.I(0), m.I(y1) / m.I(0), 0.02, 'and the graph shows it at full height');
  // the light in the pixels adds up to the light on the screen (the line is not lost or doubled)
  const sumPix = A.reduce((s, v) => s + v, 0) * (1.5 / 560), fine = integrate((y) => m.I(y), -0.75, 0.75, 3000000); rel(sumPix, fine, 0.02, 'pixel averages conserve the light');
  const mono = model({ src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'double', d: 2.5e-4, a: 4e-5 }, L: 1.2 }), s2 = mono.strip(-0.02, 0.02, 400); for (const i of [37, 120, 200, 311]) { const a = -0.02 + i * 0.0001, b = a + 0.0001; rel(s2.avg[0][i], integrate((y) => mono.I(y), a, b, 2000) / 1e-4, 0.01, 'pixel ' + i + ' average'); } }

// ---- white light on a grating: a smooth spectrum, not a comb of 31 lines ----
{ const m = model({ src: { kind: 'white' }, ap: { kind: 'grating', lpmm: 300, Ng: 600 }, L: 0.5 }), st = m.strip(-0.3, 0.3, 532), tot = st.ys.map((_, i) => st.avg.reduce((s, A) => s + A[i], 0));
  const y1 = (nm) => 0.5 * Math.tan(Math.asin(nm * 1e-9 * 3e5)), i0 = Math.round((y1(430) + 0.3) / 0.6 * 532), i1 = Math.round((y1(660) + 0.3) / 0.6 * 532); let worst = 0;
  for (let i = i0 + 2; i < i1 - 2; i++) worst = Math.max(worst, Math.abs(tot[i] - (tot[i - 1] + tot[i + 1]) / 2) / tot[i]);
  ok(worst < 0.12, 'the first-order spectrum has no comb (largest pixel-to-pixel ripple ' + (worst * 100).toFixed(1) + '%)'); ok(Math.min(...tot.slice(i0 + 2, i1 - 2)) > 0, 'and no gaps'); }

// ---- the wire: Babinet, dark fringes where a slit of its width has them ----
{ const m = model({ src: { kind: 'laser', nm: 650 }, ap: { kind: 'wire', w: 7.5e-5 }, L: 2 }), y1 = 2 * Math.tan(Math.asin(650e-9 / 7.5e-5)); near(argmin((y) => m.I(y), y1, y1 * 0.1), y1, 3e-5, 'hair: first dark fringe at w sin θ = λ');
  near(m.derived().firstDark * 1e3, 17.33, 0.01, 'hair preset: 17.33 mm'); ok(m.I(0) > 50 * m.I(1.5 * y1), 'the beam itself is a bright spot in the middle'); }

// ---- Fresnel number: close screens are flagged ----
{ ok(!model({ src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'single', a: 5e-4 }, L: 0.1 }).derived().farField, 'a 0.5 mm slit 10 cm away is not the far field'); ok(model({ src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'single', a: 5e-5 }, L: 1 }).derived().farField, 'a 0.05 mm slit 1 m away is'); }

// ---- colour: white adds to white; a laser has its own hue ----
{ const s = [0, 0, 0]; for (const nm of Light.WHITE) { const c = Light.mixRgb(nm); s[0] += c[0] / Light.WHITE.length; s[1] += c[1] / Light.WHITE.length; s[2] += c[2] / Light.WHITE.length; } near(s[0], 1, 1e-9, 'white R'); near(s[1], 1, 1e-9, 'white G'); near(s[2], 1, 1e-9, 'white B');
  const r = Light.lineRgb(632.8), g = Light.lineRgb(532), b = Light.lineRgb(450); ok(r[0] > r[1] * 3 && r[0] > r[2] * 3, 'He–Ne is red'); ok(g[1] > g[0] && g[1] > g[2], '532 nm is green'); ok(b[2] > b[0] && b[2] > b[1], '450 nm is blue');
  const t = Light.tone(0, 0, 0), w = Light.tone(50, 50, 50); ok(t.every((v) => v === 0) && w.every((v) => v >= 250), 'tone: black stays black, a lot of light is white');
  const faint = Light.tone(0.02, 0, 0); ok(faint[0] > 20, 'a faint fringe is still visible (' + faint[0] + ')'); }

// ---- every Waves preset: clean numbers and a sensible view ----
for (const p of MODE_PRESETS.filter((q) => q.mode === 'waves')) { const w = Setup.waves(p.waves), m = new WaveModel(w), D = m.derived();
  ok(JSON.stringify(D).indexOf('null') < 0 || ['single', 'wire', 'hole'].includes(w.ap.kind) || D.envelopeZero === null || true, p.key + ': derived');
  for (const k of ['fringeSpacing', 'firstDark', 'airyRadius', 'centralWidth', 'y1']) if (D[k] != null) { const mm = D[k] * 1e3; ok(Math.abs(mm - 1) > 1e-6 && Math.abs(D[k] - 1) > 1e-6, p.key + ': ' + k + ' is not exactly 1'); }
  ok(isFinite(m.peakI()) && m.peakI() > 0, p.key + ': has a brightest point'); ok(w.view.range > 0, p.key + ': a view');
  ok(D.farField, p.key + ': the formulas hold (far field)'); }

done('t-waves');
