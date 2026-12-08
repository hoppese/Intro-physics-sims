// =====================================================================
// Thin films -- the physics of the Thin films mode.
//   Film.R(o, nm)        the share of light a film reflects: three media n1 (above), n2 (the film, t thick), n3
//                        (below), unpolarized light arriving at theta1 in medium 1. Every reflection is counted (the
//                        Airy sum): r = (r12 + r23 e^{i delta}) / (1 + r12 r23 e^{i delta}), delta = 4 pi n2 t cos(theta2) / lambda,
//                        with Fresnel's amplitudes for s and p and R the average of |r_s|^2 and |r_p|^2. The cosines are
//                        complex beyond a critical angle, so light that cannot get into the film tunnels through a
//                        very thin one, as it really does.
//   Film.flips(o)        the textbook bookkeeping: is the reflection at each surface flipped (off a higher n)?
//   Film.phase(o, nm)    the path difference and the phase difference between ray 1 (off the top) and ray 2 (off the
//                        bottom), in wavelengths; the verdict: bright, dark or in between
//   Film.colour(o)       what white light reflected by the film looks like (CIE 1931, sRGB)
// Thicknesses and wavelengths in nanometres, angles in degrees. o = { n1, n2, n3, t, theta }.
// =====================================================================
const Film = {
  RAD: Math.PI / 180,
  // complex numbers as [re, im]
  cx: { add: (a, b) => [a[0] + b[0], a[1] + b[1]], mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
    sqrt(a) { const m = Math.hypot(a[0], a[1]), re = Math.sqrt(Math.max(0, (m + a[0]) / 2)), im = Math.sqrt(Math.max(0, (m - a[0]) / 2)); return [re, a[1] < 0 ? -im : im]; }, abs2: (a) => a[0] * a[0] + a[1] * a[1], exp: (th) => [Math.cos(th), Math.sin(th)] },
  // cos(theta_j) in medium j for light at theta1 in medium 1 (Snell: n_j sin theta_j = n1 sin theta1); imaginary past a critical angle
  cosIn(o, n) { const s = o.n1 * Math.sin(o.theta * Film.RAD) / n; return Film.cx.sqrt([1 - s * s, 0]); },
  // Fresnel amplitude coefficients from medium a into medium b (cosines complex): s and p (Hecht's signs)
  fresnel(na, ca, nb, cb) { const C = Film.cx, A = [na * ca[0], na * ca[1]], B = [nb * cb[0], nb * cb[1]], P = [nb * ca[0], nb * ca[1]], Q = [na * cb[0], na * cb[1]];
    return { s: C.div([A[0] - B[0], A[1] - B[1]], [A[0] + B[0], A[1] + B[1]]), p: C.div([P[0] - Q[0], P[1] - Q[1]], [P[0] + Q[0], P[1] + Q[1]]) }; },
  // the reflectance for one wavelength: { R, Rs, Rp }
  R(o, nm) { const C = Film.cx, c1 = Film.cosIn(o, o.n1), c2 = Film.cosIn(o, o.n2), c3 = Film.cosIn(o, o.n3), r12 = Film.fresnel(o.n1, c1, o.n2, c2), r23 = Film.fresnel(o.n2, c2, o.n3, c3);
    // e^{i delta} with delta = 4 pi n2 t cos(theta2) / lambda (complex cos: a decaying exponential)
    const k = 4 * Math.PI * o.n2 * o.t / nm, ph = [-k * c2[1], k * c2[0]], E = [Math.exp(ph[0]) * Math.cos(ph[1]), Math.exp(ph[0]) * Math.sin(ph[1])];
    const one = (a, b) => { const top = C.add(a, C.mul(b, E)), bot = C.add([1, 0], C.mul(C.mul(a, b), E)); return C.abs2(C.div(top, bot)); };
    const Rs = one(r12.s, r23.s), Rp = one(r12.p, r23.p); return { R: (Rs + Rp) / 2, Rs, Rp }; },
  // the angle in the film (degrees), or null if the light cannot get into it (past the critical angle)
  theta2(o) { const s = o.n1 * Math.sin(o.theta * Film.RAD) / o.n2; return s > 1 ? null : Math.asin(s) / Film.RAD; },
  // at each surface: does the reflection flip (off a higher index), or is there no reflection at all (the same index)?
  flips(o) { const at = (a, b) => (Math.abs(a - b) < 5e-4 ? 'none' : b > a ? 'flip' : 'no'); const top = at(o.n1, o.n2), bottom = at(o.n2, o.n3);
    return { top, bottom, count: (top === 'flip' ? 1 : 0) + (bottom === 'flip' ? 1 : 0), both: top !== 'none' && bottom !== 'none' }; },
  // the path difference (nm) and phases: ray 2's extra trip 2 n2 t cos(theta2), in air wavelengths (= film wavelengths in 2t cos theta2);
  // the phase of ray 2 relative to ray 1 in cycles, flips included; and the verdict
  phase(o, nm) { const f = Film.flips(o), th2 = Film.theta2(o), cos2 = th2 == null ? 0 : Math.cos(th2 * Film.RAD), opd = 2 * o.n2 * o.t * cos2, waves = opd / nm;
    const cycles = waves + ((f.bottom === 'flip' ? 0.5 : 0) - (f.top === 'flip' ? 0.5 : 0)), d = Math.abs(cycles - Math.round(cycles));
    const verdict = th2 == null ? 'total reflection' : !f.both ? 'no interference' : d <= 0.1 ? 'bright' : d >= 0.4 ? 'dark' : 'in between';
    return { opd, waves, lambdaFilm: nm / o.n2, cycles, off: d, verdict, theta2: th2, oneFlip: f.count === 1 }; },
  // the condition that applies: { bright: 'm' | 'm+1/2', dark: ... }
  condition(o) { const one = Film.flips(o).count === 1; return { bright: one ? 'm+1/2' : 'm', dark: one ? 'm' : 'm+1/2' }; },
  // the thicknesses (nm) at which the film is brightest and darkest for this wavelength and angle, from thin to thick
  thicknesses(o, nm, upTo) { const th2 = Film.theta2(o); if (th2 == null) return { bright: [], dark: [] }; const per = nm / (2 * o.n2 * Math.cos(th2 * Film.RAD)), one = Film.flips(o).count === 1, out = { bright: [], dark: [], per };
    for (let m = 0; m < 400; m++) { const a = m * per, b = (m + 0.5) * per; if (a > upTo && b > upTo) break; (one ? out.dark : out.bright).push({ m, t: a }); (one ? out.bright : out.dark).push({ m, t: b }); }
    out.bright = out.bright.filter((x) => x.t <= upTo); out.dark = out.dark.filter((x) => x.t <= upTo); return out; },
  // ---- white light ----
  STEP: 5,
  _norm: null,
  // linear sRGB of white light reflected by the film, where a perfect mirror (R = 1 at every wavelength) gives (1, 1, 1)
  rgb(o) { const C = Film._cmfTable(); let X = 0, Y = 0, Z = 0; for (const c of C.rows) { const R = Film.R(o, c.nm).R; X += R * c.x; Y += R * c.y; Z += R * c.z; }
    const v = Light.xyz2rgb([X, Y, Z]); return [v[0] / C.white[0], v[1] / C.white[1], v[2] / C.white[2]]; },
  _cmfTable() { if (Film._norm) return Film._norm; const rows = []; for (let nm = 380; nm <= 750; nm += Film.STEP) { const c = Light.cmf(nm); rows.push({ nm, x: c[0], y: c[1], z: c[2] }); }
    const w = Light.xyz2rgb([rows.reduce((s, r) => s + r.x, 0), rows.reduce((s, r) => s + r.y, 0), rows.reduce((s, r) => s + r.z, 0)]); return (Film._norm = { rows, white: w }); },
  // the film's reflected colour as it would look against a dark background: brightened GAIN times (a film reflects a few
  // percent), tone-mapped like the Waves screen. 8-bit [r, g, b].
  GAIN: 12,
  css(rgb, gain) { const k = gain == null ? Film.GAIN : gain, lo = Math.min(rgb[0], rgb[1], rgb[2]), c = lo < 0 ? rgb.map((v) => v - lo) : rgb; return Light.tone(c[0] * k, c[1] * k, c[2] * k); },
  // the wavelength (nm, 5 nm steps, 380-750) the film reflects most
  brightest(o) { let best = 380, bR = -1; for (let nm = 380; nm <= 750; nm += Film.STEP) { const R = Film.R(o, nm).R; if (R > bR) { bR = R; best = nm; } } return best; },
  MATERIALS: [['air', 'Air', 1.0], ['water', 'Water', 1.33], ['soap', 'Soap', 1.33], ['oil', 'Oil', 1.45], ['mgf2', 'MgF₂', 1.38], ['glass', 'Glass', 1.52]],
  material(key) { return Film.MATERIALS.find((m) => m[0] === key) || null; },
};
