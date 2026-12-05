// =====================================================================
// WaveModel -- the Waves bench worked out: the pattern on the screen and the
// conditions the textbook names, for one setup (setup.waves). Built fresh
// whenever the setup changes; cheap.
//
//   I(y)            intensity at height y on the screen (relative to I_in), all lines summed
//   strip(y0,y1,n)  n pixels across the screen: for each line its pixel average (the photograph)
//                   and its largest value (the graph), so lines narrower than a pixel are never lost
//   derived()       the numbers for the panel and the task summary (SI, angles in degrees)
// A pair of point sources (the Rayleigh scene) is two incoherent patterns, one turned by +α/2 and
// one by −α/2. With "lens" on, a lens at the aperture brings the far field to its focal plane at L.
// =====================================================================
class WaveModel {
  static DEG = 180 / Math.PI;
  constructor(w) { this.w = w; this.ap = Setup.aperture(w); this.lines = Light.lines(w.src); this.L = w.L; this.lam = w.src.nm * 1e-9;
    this.pair = w.src.kind === 'pair'; this.half = this.pair ? w.src.sep / 2 : 0; }
  // the angles the sources come in at (radians)
  get offs() { return this.pair ? [-this.half, this.half] : [0]; }
  I(y) { let s = 0; for (const ln of this.lines) for (const o of this.offs) s += ln.w * Fraun.at(this.ap, ln.nm * 1e-9, this.L, y, o); return s; }
  Iline(y, nm) { let s = 0; for (const o of this.offs) s += Fraun.at(this.ap, nm * 1e-9, this.L, y, o); return s; }
  // the photograph and the graph across [y0, y1] in n pixels: { avg: [line][px], peak: [line][px], ys }
  // (white light: each of its 31 wavelengths stands for a 10 nm band, averaged over; its graph is that average too)
  strip(y0, y1, n) { const out = { avg: [], peak: [], ys: [] }, dy = (y1 - y0) / n, white = this.w.src.kind === 'white', dl = white ? 10e-9 : 0; for (let i = 0; i < n; i++) out.ys.push(y0 + (i + 0.5) * dy);
    for (const ln of this.lines) { const lam = ln.nm * 1e-9, A = new Float64Array(n), P = new Float64Array(n);
      for (let i = 0; i < n; i++) { const a = y0 + i * dy, b = a + dy; let av = 0, pk = 0; for (const o of this.offs) { av += Fraun.avgBand(this.ap, lam, dl, this.L, a, b, o); if (!white) pk += Fraun.peak(this.ap, lam, this.L, a, b, o); } A[i] = av * ln.w; P[i] = white ? A[i] : pk * ln.w; }
      out.avg.push(A); out.peak.push(P); }
    return out; }
  // what a camera across [y0, y1] with n pixels would call its brightest pixel (the auto brightness)
  pixelPeak(y0, y1, n) { const sd = this.strip(y0, y1, n || 400); let big = 0; const spot = this.spot; for (let i = 0; i < sd.ys.length; i++) { if (spot && Math.abs(sd.ys[i]) < spot) continue; let s = 0; for (const A of sd.avg) s += A[i]; big = Math.max(big, s); } return big || this.peakI(); }
  // a round hole's (or a pair's) picture is two-dimensional: intensity at (x, y) on the screen for one line
  I2(x, y, nm) { const lam = nm * 1e-9; let s = 0; for (const o of this.offs) { const yc = this.L * Math.tan(o), r = Math.hypot(x, y - yc), th = Math.atan2(r, this.L), sn = Math.sin(th); s += Fraun.core(this.ap, lam, this.L, sn) * Fraun.flat(this.ap, sn); } return s; }
  // the brightest the pattern gets (for the auto brightness): the centre, or for a wire the brightest fringe beside its beam spot
  peakI() { const L = this.L, lam = this.lam; if (this.ap.kind === 'wire') { const y0 = 2.5 * lam * L / (Math.PI * Fraun.W0), y1 = 1.6 * lam * L / this.ap.w; let big = 0; for (let i = 0; i <= 200; i++) big = Math.max(big, this.I(y0 + (y1 - y0) * i / 200)); return big || 1e-12; }
    let big = this.I(0); for (const o of this.offs) big = Math.max(big, this.I(L * Math.tan(o))); return big || 1e-12; }
  // the beam spot of the wire (where the graph is allowed to go off its scale)
  // the middle that may go off the graph's scale: a wire's beam spot, or white light's central (white) order on a grating
  get spot() { if (this.ap.kind === 'wire') return 2.5 * this.lam * this.L / (Math.PI * Fraun.W0);
    if (this.w.src.kind === 'white' && this.ap.kind === 'multi' && this.ap.N > 2) return this.L * Math.tan(Math.asin(Math.min(0.9, 0.5 * 400e-9 / this.ap.d))); return 0; }
  // the graph's scale: the brightest point, leaving out that middle
  graphNorm(sd) { const spot = this.spot; if (!spot) return this.peakI(); let big = 0; for (let i = 0; i < sd.ys.length; i++) { if (Math.abs(sd.ys[i]) < spot) continue; let s = 0; for (const P of sd.peak) s += P[i]; big = Math.max(big, s); } return big || this.peakI(); }

  // ---- the conditions ----
  derived() { const ap = this.ap, L = this.L, lam = this.lam, D = WaveModel.DEG, out = { lambda: lam, L, aperture: this.w.ap.kind, farField: true };
    const F = this.w.lens ? 0 : Fraun.fresnel(ap, lam, L); out.fresnelNumber = F; out.farField = F < 0.3;
    if (ap.kind === 'single' || ap.kind === 'wire') { const a = ap.kind === 'wire' ? ap.w : ap.a, mins = Fraun.minima(a, lam, 6);
      out.minima = mins.map((m) => ({ m: m.p, theta: m.th * D, y: Fraun.y(L, m.th) }));
      const t1 = Math.asin(Math.min(1, lam / a)); out.theta1 = t1 * D; out.firstDark = lam < a ? Fraun.y(L, t1) : null; out.centralWidth = lam < a ? 2 * Fraun.y(L, t1) : null; out.centralWidthSmall = 2 * lam * L / a; }
    else if (ap.kind === 'hole') { const t = Fraun.airyAngle(ap.D, lam); out.airyAngle = t * D; out.airyRadius = Fraun.y(L, t); out.rayleigh = 1.22 * lam / ap.D;
      if (this.pair) { const alpha = this.w.src.sep, ratio = alpha / out.rayleigh; out.separation = alpha; out.separationArcsec = alpha * D * 3600; out.ratio = ratio; out.resolved = ratio >= 1.05 ? 'resolved' : ratio >= 0.95 ? 'just resolved' : 'not resolved'; out.centres = [-1, 1].map((k) => L * Math.tan(k * this.half)); } }
    else { const d = ap.d, N = ap.N, max = ap.grating ? 99 : 8, ords = Fraun.orders(d, lam, max);
      out.d = d; out.a = ap.a; out.N = N; out.orders = ords.map((o) => ({ m: o.m, theta: o.th * D, y: Fraun.y(L, o.th) })); out.maxOrder = Math.floor(d / lam - 1e-12);
      const t1 = Math.asin(Math.min(1, lam / d)); out.theta1 = t1 * D; out.y1 = lam < d ? Fraun.y(L, t1) : null; out.fringeSpacing = lam * L / d;
      out.smallAngleError = out.y1 ? (out.fringeSpacing - out.y1) / out.y1 : null;
      const te = Math.asin(Math.min(1, lam / ap.a)); out.envelopeZero = lam < ap.a ? Fraun.y(L, te) : null; out.missing = Fraun.missing(d, ap.a, out.maxOrder);
      if (!ap.grating) out.betweenFringes = N - 2;
      if (ap.grating) { out.linesPerMm = ap.lpmm; out.resolvingPower = out.orders.filter((o) => o.m > 0).map((o) => ({ m: o.m, R: o.m * N }));
        if (this.lines.length === 2) { const l1 = this.lines[0].nm * 1e-9, l2 = this.lines[1].nm * 1e-9, dl = Math.abs(l2 - l1), lm = (l1 + l2) / 2, M = Math.floor(d / Math.max(l1, l2) - 1e-12), per = [];
          for (let m = 1; m <= Math.min(M, 6); m++) { const a1 = Math.asin(m * l1 / d), a2 = Math.asin(m * l2 / d), need = lm / dl;
            per.push({ m, y1: Fraun.y(L, a1), y2: Fraun.y(L, a2), dy: Math.abs(Fraun.y(L, a2) - Fraun.y(L, a1)), R: m * N, needed: need, resolved: m * N >= need }); }
          out.lines = per; out.lambda2 = this.lines[1].nm * 1e-9; } } }
    return out; }
  // the path difference between neighbouring slits (or across one slit) at height y, in wavelengths
  pathAt(y) { const ap = this.ap, th = Math.atan2(y, this.L), s = Math.sin(th); const w = ap.kind === 'hole' ? ap.D : ap.kind === 'wire' ? ap.w : ap.kind === 'single' ? ap.a : ap.d;
    return { theta: th * WaveModel.DEG, width: w, dr: w * s, inLambda: w * s / this.lam }; }
}
