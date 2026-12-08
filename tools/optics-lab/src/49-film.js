// =====================================================================
// FilmModel -- the Thin films bench worked out, for one setup (setup.film):
// the film at the probe (thickness t, viewing angle theta1, wavelength lambda),
// the flips, the path and phase difference, the verdict, the reflectance, the
// white-light colour; R against wavelength and against thickness for the
// graph; the wedge's bands; the numbers for the panel and the task summary.
// =====================================================================
class FilmModel {
  constructor(f) { this.f = f; this.o = { n1: f.n1, n2: f.n2, n3: f.n3, t: f.t * 1e9, theta: f.theta }; this.nm = f.nm; this.white = f.light === 'white';
    this.flips = Film.flips(this.o); this.ph = Film.phase(this.o, this.nm); this.Rnow = Film.R(this.o, this.nm); }
  // the same film at another thickness (nm) or angle
  at(tnm, theta) { return { ...this.o, t: tnm == null ? this.o.t : tnm, theta: theta == null ? this.o.theta : theta }; }
  get rgb() { if (!this._rgb) this._rgb = Film.rgb(this.o); return this._rgb; }
  get swatch() { return Film.css(this.rgb); }
  // R against wavelength (380-750 nm) for the graph
  spectrum(n) { const out = []; for (let i = 0; i <= n; i++) { const nm = 380 + 370 * i / n; out.push({ nm, R: Film.R(this.o, nm).R }); } return out; }
  // R against thickness (0..upTo nm) at the probe wavelength
  byThickness(upTo, n) { const out = []; for (let i = 0; i <= n; i++) { const t = upTo * i / n; out.push({ t, R: Film.R(this.at(t), this.nm).R }); } return out; }
  // what the wedge's thickest point is (nm) and the bright / dark thicknesses along it
  get span() { return this.f.span * 1e9; }
  // the two reflected waves' amplitudes, for the picture (the first two reflections: r12, and t12 r23 t21)
  amplitudes() { const o = this.o, r12 = (o.n1 - o.n2) / (o.n1 + o.n2), r23 = (o.n2 - o.n3) / (o.n2 + o.n3); return { a1: Math.abs(r12), a2: Math.abs(r23) * (1 - r12 * r12) }; }

  // the summary's derived part (SI; angles in degrees)
  derived() { const o = this.o, ph = this.ph, f = this.flips, r6 = Num.r6, nmax = Math.max(1000, 1.5 * o.t), th = Film.thicknesses(o, this.nm, this.f.look === 'wedge' ? this.span : nmax);
    const out = { n1: o.n1, n2: o.n2, n3: o.n3, t: r6(o.t * 1e-9), lambda: r6(this.nm * 1e-9), lambdaFilm: r6(this.nm / o.n2 * 1e-9), theta1: o.theta, theta2: ph.theta2 == null ? null : r6(ph.theta2),
      pathDifference: r6(ph.opd * 1e-9), pathInWavelengths: r6(ph.waves), filmWavelengths: r6(ph.waves),
      flips: { top: f.top === 'flip', bottom: f.bottom === 'flip', count: f.count, topReflects: f.top !== 'none', bottomReflects: f.bottom !== 'none' },
      phaseCycles: r6(((ph.cycles % 1) + 1) % 1), verdict: ph.verdict, condition: Film.condition(o), reflectance: r6(this.Rnow.R), Rs: r6(this.Rnow.Rs), Rp: r6(this.Rnow.Rp),
      thinnestBright: th.bright.length ? r6(th.bright.find((x) => x.t > 0) ? th.bright.find((x) => x.t > 0).t * 1e-9 : 0) : null, darkThicknesses: th.dark.slice(0, 8).map((x) => r6(x.t * 1e-9)) };
    if (this.white) { const c = this.swatch; out.colour = { r: c[0], g: c[1], b: c[2], hex: '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('') }; out.brightestLambda = r6(Film.brightest(o) * 1e-9); }
    if (this.f.look === 'wedge') out.wedge = { span: r6(this.f.span), fringeSpacing: th.per ? r6(th.per * 1e-9) : null };
    return out; }
}
