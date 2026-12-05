// =====================================================================
// Wave optics -- the numbers behind the Waves mode (interference and
// diffraction of light). Nothing here touches the canvas or the DOM.
//
//   Num        small helpers (clamp, six significant figures, sinc, J1)
//   Fraun      Fraunhofer (far-field) intensities on a flat screen, exact
//              formulas, and their averages over a pixel
//   Light      the sources: one line, two lines, white; what colour a
//              mixture looks (CIE 1931 colour matching, sRGB)
//
// Units: metres and radians inside; nm, µm, mm only on the way in and out.
// The intensity is given relative to the irradiance falling on the aperture
// (I_in), so energy is accounted for: the light through a slit of width a,
// spread over the screen, adds up to I_in·a (per metre of slit length), and
// a hole of diameter D passes I_in·πD²/4. Narrowing a slit therefore really
// dims the pattern, as it does on a real screen.
//
//   one slit     I = I_in (a²/λL) · sinc²β · cos²θ          β = πa sinθ/λ
//   N slits      I = I_in (a²/λL) · sinc²β · sin²(Nγ)/sin²γ · cos²θ,   γ = πd sinθ/λ
//   round hole   I = I_in (A/λL)² · [2J₁(x)/x]² · cos³θ,   A = πD²/4, x = πD sinθ/λ
//   wire         Babinet: (beam − slit of the wire's width), the beam a Gaussian of half-width w₀
// cos²θ (cos³θ for the hole) is the flat screen: it is farther away, and tilted, at big angles.
// =====================================================================
const Num = {
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  // six significant figures, for the state summary
  r6(x) { if (typeof x !== 'number' || !isFinite(x) || x === 0) return x; const p = Math.pow(10, 5 - Math.floor(Math.log10(Math.abs(x)))); return Math.round(x * p) / p; },
  sinc: (x) => (Math.abs(x) < 1e-8 ? 1 - x * x / 6 : Math.sin(x) / x),
  // Bessel J1 (Abramowitz & Stegun 9.4.4 and 9.4.6; error below 1e-7)
  j1(x) { const ax = Math.abs(x); let r;
    if (ax < 3) { const y = (x / 3) * (x / 3); r = x * (0.5 + y * (-0.56249985 + y * (0.21093573 + y * (-0.03954289 + y * (0.00443319 + y * (-0.00031761 + y * 0.00001109)))))); return r; }
    const y = 3 / ax, f = 0.79788456 + y * (0.00000156 + y * (0.01659667 + y * (0.00017105 + y * (-0.00249511 + y * (0.00113653 - y * 0.00020033))))),
      t = ax - 2.35619449 + y * (0.12499612 + y * (0.00005650 + y * (-0.00637879 + y * (0.00074348 + y * (0.00079824 - y * 0.00029166)))));
    r = f * Math.cos(t) / Math.sqrt(ax); return x < 0 ? -r : r; },
  airy(x) { if (Math.abs(x) < 1e-6) return 1; const v = 2 * Num.j1(x) / x; return v * v; },
  J1_ZERO: 3.8317059702,              // the first zero of J₁: the first dark ring is at sinθ = 3.8317/π · λ/D = 1.22 λ/D
};

const Fraun = {
  W0: 1.0e-3,                         // m: the laser beam's half-width (1/e² of the irradiance is at √2·w₀... used only for the wire)
  // N-slit factor sin²(Nγ)/sin²γ (N² on a principal maximum)
  multi(N, g) { if (N <= 1) return 1; const s = Math.sin(g); if (Math.abs(s) < 1e-9) return N * N; const v = Math.sin(N * g) / s; return v * v; },
  // its integral from 0 to g: N g + Σₖ (N − k) sin(2kg)/k   (the Fejér form), by a recurrence (no sin per term)
  multiInt(N, g) { if (N <= 1) return g; let sum = N * g; const c2 = 2 * Math.cos(2 * g); let s0 = 0, s1 = Math.sin(2 * g);
    for (let k = 1; k < N; k++) { sum += (N - k) * s1 / k; const s2 = c2 * s1 - s0; s0 = s1; s1 = s2; }
    return sum; },
  // its second integral: N g²/2 − Σₖ (N − k) cos(2kg)/(2k²)
  multiInt2(N, g) { if (N <= 1) return g * g / 2; let sum = N * g * g / 2; const c2 = 2 * Math.cos(2 * g); let c0 = 1, c1 = Math.cos(2 * g);
    for (let k = 1; k < N; k++) { sum -= (N - k) * c1 / (2 * k * k); const cn = c2 * c1 - c0; c0 = c1; c1 = cn; }
    return sum; },
  // The average of the N-slit factor over the sum of two uniform spreads, one A wide and one B wide, centred on c
  // (a pixel A wide, smeared by a band of wavelengths B wide): a trapezoid, done exactly with the second integral.
  // (F has period π, so all four points move together by whole periods to keep the numbers small.)
  multiTrap(N, c, A, B) { A = Math.abs(A); B = Math.abs(B); if (A < 1e-9 || B < 1e-9) return Fraun.multiAvg(N, c - (A + B) / 2, c + (A + B) / 2);
    const k0 = Math.floor(c / Math.PI) * Math.PI, x = c - k0, h1 = (A + B) / 2, h2 = (A - B) / 2, G = (g) => Fraun.multiInt2(N, g);
    return Math.max(0, (G(x + h1) - G(x + h2) - G(x - h2) + G(x - h1)) / (A * B)); },
  // the average of the N-slit factor over [g0, g1]
  multiAvg(N, g0, g1) { if (N <= 1) return 1; const dg = g1 - g0; if (Math.abs(dg) < 1e-12) return Fraun.multi(N, (g0 + g1) / 2);
    // (whole periods of π add N·π each; only the part that is left needs the sum, which keeps the numbers small)
    const k0 = Math.floor(g0 / Math.PI), a = g0 - k0 * Math.PI, b = g1 - k0 * Math.PI, kb = Math.floor(b / Math.PI), rb = b - kb * Math.PI;
    const total = (kb * N * Math.PI + Fraun.multiInt(N, rb)) - Fraun.multiInt(N, a); return Math.max(0, total / dg); },
  // the aperture's geometry: { kind, a, d, N, D, w } in metres (see Setup)
  // intensity at sinθ = s for wavelength lam (relative to I_in), without the screen's cosθ factors
  core(ap, lam, L, s) { const k = Math.PI / lam;
    switch (ap.kind) {
      case 'hole': { const A = Math.PI * ap.D * ap.D / 4; return (A * A / (lam * lam * L * L)) * Num.airy(k * ap.D * s); }
      case 'wire': { const w0 = Fraun.W0, beam = w0 * Math.sqrt(Math.PI) * Math.exp(-Math.pow(k * w0 * s, 2)), slit = ap.w * Num.sinc(k * ap.w * s), e = beam - slit; return e * e / (lam * L); }
      default: { const sb = Num.sinc(k * ap.a * s), N = Fraun.count(ap); return (ap.a * ap.a / (lam * L)) * sb * sb * Fraun.multi(N, k * ap.d * s); } } },
  count(ap) { return ap.kind === 'single' ? 1 : ap.kind === 'double' ? 2 : Math.max(2, Math.round(ap.N)); },
  // the geometric factor of a flat screen at sinθ = s
  flat(ap, s) { const c2 = Math.max(0, 1 - s * s); return ap.kind === 'hole' ? Math.pow(c2, 1.5) : c2; },
  // intensity at height y on the screen (m), sources at angle `off` (radians) away from the axis
  at(ap, lam, L, y, off) { const th = Math.atan2(y, L) - (off || 0), s = Math.sin(th); return Fraun.core(ap, lam, L, s) * Fraun.flat(ap, s); },
  // The average intensity over a pixel [y0, y1] of the screen (exact for the slit factor, sampled for the envelope).
  // A grating's lines can be far narrower than a pixel: a point sample would miss them; this never does.
  avg(ap, lam, L, y0, y1, off) {
    const t0 = Math.atan2(y0, L) - (off || 0), t1 = Math.atan2(y1, L) - (off || 0), s0 = Math.sin(t0), s1 = Math.sin(t1), k = Math.PI / lam;
    if (ap.kind === 'hole' || ap.kind === 'wire' || ap.kind === 'single') { const width = ap.kind === 'hole' ? ap.D : ap.kind === 'wire' ? Math.max(ap.w, Fraun.W0) : ap.a;
      const n = Num.clamp(Math.ceil(Math.abs(s1 - s0) * width / lam * 8), 1, 64); let sum = 0;
      for (let i = 0; i < n; i++) { const s = s0 + (s1 - s0) * (i + 0.5) / n; sum += Fraun.core(ap, lam, L, s) * Fraun.flat(ap, s); } return sum / n; }
    const N = Fraun.count(ap), g0 = k * ap.d * s0, g1 = k * ap.d * s1, sm = (s0 + s1) / 2;
    // the envelope: one value if it hardly changes across the pixel, else a few samples
    const ne = Num.clamp(Math.ceil(Math.abs(s1 - s0) * ap.a / lam * 6), 1, 24); let env = 0;
    for (let i = 0; i < ne; i++) { const s = s0 + (s1 - s0) * (i + 0.5) / ne, sb = Num.sinc(k * ap.a * s); env += sb * sb * Fraun.flat(ap, s); } env /= ne;
    const fine = Math.abs(g1 - g0) < Math.PI / (4 * N);
    const F = fine ? Fraun.multi(N, k * ap.d * sm) : Fraun.multiAvg(N, Math.min(g0, g1), Math.max(g0, g1));
    return (ap.a * ap.a / (lam * L)) * env * F; },
  // The average over a pixel AND over a band of wavelengths [lam − dl/2, lam + dl/2] (white light is a continuous
  // spectrum: drawn as 31 bands, not 31 sharp lines, or a grating would show a comb instead of a rainbow)
  avgBand(ap, lam, dl, L, y0, y1, off) { if (!dl) return Fraun.avg(ap, lam, L, y0, y1, off);
    if (ap.kind === 'hole' || ap.kind === 'wire' || ap.kind === 'single') { let s = 0; for (const f of [-1 / 3, 0, 1 / 3]) s += Fraun.avg(ap, lam + f * dl, L, y0, y1, off); return s / 3; }
    const t0 = Math.atan2(y0, L) - (off || 0), t1 = Math.atan2(y1, L) - (off || 0), s0 = Math.sin(t0), s1 = Math.sin(t1), la = lam - dl / 2, lb = lam + dl / 2, N = Fraun.count(ap);
    const sm = (s0 + s1) / 2, c = Math.PI * ap.d * sm / lam, A = Math.PI * ap.d * (s1 - s0) / lam, B = Math.PI * ap.d * sm * (1 / la - 1 / lb);
    let env = 0; const ne = 6; for (let i = 0; i < ne; i++) { const s = s0 + (s1 - s0) * (i + 0.5) / ne, sb = Num.sinc(Math.PI * ap.a * s / lam); env += sb * sb * Fraun.flat(ap, s); } env /= ne;
    return (ap.a * ap.a / (lam * L)) * env * Fraun.multiTrap(N, c, A, B); },
  // the largest value in a pixel (for drawing a graph whose peaks are narrower than a pixel at full height)
  peak(ap, lam, L, y0, y1, off) { const mid = Fraun.at(ap, lam, L, (y0 + y1) / 2, off); if (ap.kind === 'hole' || ap.kind === 'wire' || ap.kind === 'single') return Math.max(mid, Fraun.at(ap, lam, L, y0, off), Fraun.at(ap, lam, L, y1, off));
    const t0 = Math.atan2(y0, L) - (off || 0), t1 = Math.atan2(y1, L) - (off || 0), g0 = Math.PI * ap.d * Math.sin(t0) / lam, g1 = Math.PI * ap.d * Math.sin(t1) / lam, lo = Math.min(g0, g1), hi = Math.max(g0, g1);
    const m = Math.ceil(lo / Math.PI - 1e-12); let best = Math.max(mid, Fraun.at(ap, lam, L, y0, off), Fraun.at(ap, lam, L, y1, off));
    if (m * Math.PI <= hi) { // a principal maximum falls inside the pixel: take it
      const s = m * lam / ap.d; if (Math.abs(s) < 1) { const th = Math.asin(s) + (off || 0), y = L * Math.tan(th); if (isFinite(y)) best = Math.max(best, Fraun.at(ap, lam, L, y, off)); } }
    return best; },

  // ---- the conditions the textbook names ----
  // bright fringes of slits and gratings: d sinθ = mλ (every order that exists, |sinθ| < 1)
  orders(d, lam, max) { const out = [], M = Math.floor(d / lam - 1e-12); for (let m = -Math.min(M, max || 99); m <= Math.min(M, max || 99); m++) out.push({ m, s: m * lam / d, th: Math.asin(m * lam / d) }); return out; },
  // dark fringes of one slit: a sinθ = pλ, p = ±1, ±2, …
  minima(a, lam, max) { const out = [], P = Math.floor(a / lam - 1e-12); for (let p = 1; p <= Math.min(P, max || 40); p++) for (const sg of [-1, 1]) out.push({ p: sg * p, s: sg * p * lam / a, th: Math.asin(sg * p * lam / a) }); return out.sort((x, y) => x.p - y.p); },
  // the orders that fall on a dark fringe of the single-slit envelope: m = (d/a)·p when d/a is a whole number
  missing(d, a, maxM) { const r = d / a, n = Math.round(r); if (Math.abs(r - n) > 1e-3 * r || n < 2) return []; const out = []; for (let m = n; m <= maxM; m += n) out.push(m); return out; },
  // where on the screen an angle lands
  y(L, th) { return L * Math.tan(th); },
  // the first dark ring of a round hole and the Rayleigh limit: sinθ = 1.22 λ/D
  airyAngle(D, lam) { return Math.asin(Math.min(1, Num.J1_ZERO / Math.PI * lam / D)); },
  // how far from the far field this is: the Fresnel number of the widest piece of the aperture that matters
  fresnel(ap, lam, L) { const w = ap.kind === 'hole' ? ap.D : ap.kind === 'wire' ? ap.w : ap.a; return (w / 2) * (w / 2) / (lam * L); },
};

const Light = {
  MIN: 380, MAX: 750,
  WHITE: (() => { const out = []; for (let nm = 400; nm <= 700; nm += 10) out.push(nm); return out; })(),
  // the lasers and lamps a student can pick by name
  NAMED: [{ key: 'hene', label: 'He–Ne 632.8 nm', nm: 632.8 }, { key: 'red', label: 'Red diode 650 nm', nm: 650 }, { key: 'green', label: 'Green 532 nm', nm: 532 },
    { key: 'blue', label: 'Blue 450 nm', nm: 450 }, { key: 'violet', label: 'Violet 405 nm', nm: 405 }, { key: 'na', label: 'Sodium 589.0 + 589.6 nm', nm: 589.0, nm2: 589.6 }],
  // the wavelengths (nm) and their weights for a source
  lines(src) { if (src.kind === 'white') return Light.WHITE.map((nm) => ({ nm, w: 1 / Light.WHITE.length })); if (src.kind === 'two') return [{ nm: src.nm, w: 0.5 }, { nm: src.nm2, w: 0.5 }]; return [{ nm: src.nm, w: 1 }]; },
  // CIE 1931 colour matching functions (Wyman, Sloan & Shirley's multi-lobe fit)
  cmf(nm) { const g = (x, m, s1, s2) => { const t = (x - m) / (x < m ? s1 : s2); return Math.exp(-0.5 * t * t); };
    return [1.056 * g(nm, 599.8, 37.9, 31.0) + 0.362 * g(nm, 442.0, 16.0, 26.7) - 0.065 * g(nm, 501.1, 20.4, 26.2),
      0.821 * g(nm, 568.8, 46.9, 40.5) + 0.286 * g(nm, 530.9, 16.3, 31.1),
      1.217 * g(nm, 437.0, 11.8, 36.0) + 0.681 * g(nm, 459.0, 26.0, 13.8)]; },
  xyz2rgb: (c) => [3.2406 * c[0] - 1.5372 * c[1] - 0.4986 * c[2], -0.9689 * c[0] + 1.8758 * c[1] + 0.0415 * c[2], 0.0557 * c[0] - 0.2040 * c[1] + 1.0570 * c[2]],
  _white: null,
  // linear RGB of one unit of light at nm, as part of white light: scaled so the whole white mixture is (1, 1, 1)
  mixRgb(nm) { if (!Light._white) { const s = [0, 0, 0]; for (const w of Light.WHITE) { const c = Light.xyz2rgb(Light.cmf(w)); s[0] += c[0] / Light.WHITE.length; s[1] += c[1] / Light.WHITE.length; s[2] += c[2] / Light.WHITE.length; } Light._white = s; }
    const c = Light.xyz2rgb(Light.cmf(nm)); return [c[0] / Light._white[0], c[1] / Light._white[1], c[2] / Light._white[2]]; },
  // linear RGB of a laser line, at full brightness (the ray bench's colour for that wavelength, made linear)
  lineRgb(nm) { const c = Spectrum.rgb(Num.clamp(nm, 380, 780)); return c.map((v) => Math.pow(v, 2.2)); },
  // a screen pixel: linear light (r, g, b) times the exposure -> an 8-bit sRGB colour, tone-mapped like film
  // (1 − e^−v never clips, so faint fringes and bright ones both show); very bright light bleeds toward white
  tone(r, g, b) { const m = Math.max(r, g, b), bloom = m > 1.6 ? Math.min(0.35, (m - 1.6) * 0.06) : 0, f = (v) => { const t = 1 - Math.exp(-Math.max(0, v)); const u = t + (1 - t) * bloom; return Math.round(255 * (u <= 0.0031308 ? 12.92 * u : 1.055 * Math.pow(u, 1 / 2.4) - 0.055)); };
    return [f(r), f(g), f(b)]; },
  // the name of a colour for the panel
  name(nm) { return Spectrum.name(nm); },
};
