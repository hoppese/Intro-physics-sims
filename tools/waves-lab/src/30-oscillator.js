// =====================================================================
// Oscillators -- up to three side by side: a mass on a horizontal spring,
// a mass hanging from a spring, a pendulum.
//
// Springs are exact: m a = −k x − b v + F₀ cos(2π f_d t) is solved in closed
// form (the steady driven response plus the free motion that fits x(0) = x₀,
// v(0) = 0; under-, critically or over-damped), so any instant can be shown
// and the graphs can go back in time. A hanging mass does the same about its
// new equilibrium, mg/k below the spring's natural length; x is measured from
// that equilibrium, up positive.
// The pendulum is not a small-angle approximation: θ'' = −(g/L) sin θ − (b/m) θ'
// is integrated by RK4 at 1/2400 s once, up to Oscillators.TMAX, and looked up
// (cubic Hermite between steps). Its exact period is T₀ / agm(1, cos(θ₀/2)).
// =====================================================================
class Spring {
  constructor(p, g) { this.p = p; this.id = p.id; this.kind = p.kind; this.g = g; const m = p.m, k = p.k, b = p.b;
    this.w0 = Math.sqrt(k / m); this.gam = b / m; this.bc = 2 * Math.sqrt(k * m); this.zeta = b / this.bc;
    this.d0 = p.kind === 'hang' ? m * g / k : 0;
    // the steady driven part
    const F0 = p.F0, wd = TAU * p.fd; this.wd = wd; this.driven = F0 > 0;
    if (this.driven) { const re = this.w0 * this.w0 - wd * wd, im = this.gam * wd; this.Ap = (F0 / m) / Math.hypot(re, im); this.delta = Math.atan2(im, re); } else { this.Ap = 0; this.delta = 0; }
    const xh0 = p.x0 - this.Ap * Math.cos(-this.delta), vh0 = 0 - (-this.Ap * wd * Math.sin(-this.delta)), h = this.gam / 2, w0 = this.w0;
    if (this.zeta < 1 - 1e-9) { this.regime = b > 0 ? 'under' : 'undamped'; this.wdamp = Math.sqrt(w0 * w0 - h * h); this.C1 = xh0; this.C2 = (vh0 + h * xh0) / this.wdamp; }
    else if (this.zeta <= 1 + 1e-9) { this.regime = 'critical'; this.C1 = xh0; this.C2 = vh0 + w0 * xh0; }
    else { this.regime = 'over'; const q = Math.sqrt(h * h - w0 * w0); this.r1 = -h + q; this.r2 = -h - q; this.C1 = (vh0 - this.r2 * xh0) / (this.r1 - this.r2); this.C2 = xh0 - this.C1; } }
  // free (homogeneous) part: [x, v]
  free(t) { const h = this.gam / 2;
    if (this.regime === 'under' || this.regime === 'undamped') { const w = this.wdamp, e = Math.exp(-h * t), c = Math.cos(w * t), s = Math.sin(w * t), x = e * (this.C1 * c + this.C2 * s);
      return [x, -h * x + e * (-this.C1 * w * s + this.C2 * w * c)]; }
    if (this.regime === 'critical') { const e = Math.exp(-this.w0 * t), x = (this.C1 + this.C2 * t) * e; return [x, this.C2 * e - this.w0 * x]; }
    const e1 = Math.exp(this.r1 * t), e2 = Math.exp(this.r2 * t); return [this.C1 * e1 + this.C2 * e2, this.r1 * this.C1 * e1 + this.r2 * this.C2 * e2]; }
  at(t) { const p = this.p, [xh, vh] = this.free(t), ph = this.wd * t - this.delta, x = xh + this.Ap * Math.cos(ph), v = vh - this.Ap * this.wd * Math.sin(ph);
    const Fd = this.driven ? p.F0 * Math.cos(this.wd * t) : 0, Fsp = -p.k * x, a = (Fsp - p.b * v + Fd) / p.m, K = 0.5 * p.m * v * v;
    // (hanging: U_s = ½k·stretch² and U_g = mgx from the equilibrium; together they are ½kx² plus a constant, so U is counted from the equilibrium: U = ½kx²)
    if (this.kind === 'hang') { const stretch = this.d0 - x, Us = 0.5 * p.k * stretch * stretch, Ug = p.m * this.g * x, U = 0.5 * p.k * x * x, F = { sp: p.k * stretch, G: -p.m * this.g, d: -p.b * v, drive: Fd };
      return { t, x, v, a, K, Us, Ug, U, E: K + U, F }; }
    const Us = 0.5 * p.k * x * x; return { t, x, v, a, K, Us, Ug: 0, U: Us, E: K + Us, F: { sp: Fsp, d: -p.b * v, drive: Fd } }; }
  // what a student would compute
  get T0() { return TAU / this.w0; }
  get T() { return this.regime === 'under' ? TAU / this.wdamp : this.regime === 'undamped' ? this.T0 : Infinity; }
  // the amplitude of the free part at t (the envelope of a damped oscillation)
  envelope(t) { if (this.regime === 'undamped') return Math.hypot(this.C1, this.C2); if (this.regime === 'under') return Math.hypot(this.C1, this.C2) * Math.exp(-this.gam / 2 * t); return Math.abs(this.free(t)[0]); }
  // the steady amplitude a driving frequency f gives (the resonance curve)
  steady(f) { const p = this.p, w = TAU * f, re = this.w0 * this.w0 - w * w, im = this.gam * w; return (p.F0 / p.m) / Math.hypot(re, im); }
  get fPeak() { const s = this.w0 * this.w0 - this.gam * this.gam / 2; return s > 0 ? Math.sqrt(s) / TAU : 0; }
  // the energy curve U(x) against displacement, for the energy graph
  U(x) { return 0.5 * this.p.k * x * x; }
  get E0() { return this.at(0).E; }
  // phase angle of the reference circle at t (undamped/under-damped free part, or the driven steady part)
  phase(t) { if (this.driven && this.regime !== 'undamped') return this.wd * t - this.delta; if (this.regime === 'under' || this.regime === 'undamped') return this.wdamp * t - Math.atan2(this.C2, this.C1); return null; }
}

class Pendulum {
  static DT = 1 / 2400;
  constructor(p, g, tmax) { this.p = p; this.id = p.id; this.kind = 'pendulum'; this.g = g; this.L = p.L; this.th0 = p.th0 * Math.PI / 180;
    this.w0 = Math.sqrt(g / p.L); this.gam = p.b / p.m; this.regime = p.b > 0 ? (this.gam / 2 < this.w0 ? 'under' : this.gam / 2 > this.w0 * 1.0000001 ? 'over' : 'critical') : 'undamped';
    this.tmax = tmax; this.n = 0; this.th = new Float64Array(0); this.om = new Float64Array(0); this.extend(Math.min(tmax, 20)); }
  acc(th, om) { return -this.w0 * this.w0 * Math.sin(th) - this.gam * om; }
  // integrate further, so that the table reaches t
  extend(t) { const dt = Pendulum.DT, N = Math.ceil(Math.min(t, this.tmax) / dt) + 2; if (N <= this.n) return;
    const th = new Float64Array(N), om = new Float64Array(N); th.set(this.th); om.set(this.om); let i = this.n;
    if (i === 0) { th[0] = this.th0; om[0] = 0; i = 1; }
    for (; i < N; i++) { const a = th[i - 1], b = om[i - 1];
      const k1t = b, k1o = this.acc(a, b), k2t = b + 0.5 * dt * k1o, k2o = this.acc(a + 0.5 * dt * k1t, k2t), k3t = b + 0.5 * dt * k2o, k3o = this.acc(a + 0.5 * dt * k2t, k3t), k4t = b + dt * k3o, k4o = this.acc(a + dt * k3t, k4t);
      th[i] = a + dt / 6 * (k1t + 2 * k2t + 2 * k3t + k4t); om[i] = b + dt / 6 * (k1o + 2 * k2o + 2 * k3o + k4o); }
    this.th = th; this.om = om; this.n = N; }
  state(t) { t = clamp(t, 0, this.tmax); if ((t + 1) / Pendulum.DT + 2 > this.n) this.extend(t + 30); const dt = Pendulum.DT, i = Math.min(this.n - 2, Math.floor(t / dt)), s = t / dt - i;
    const t0 = this.th[i], t1 = this.th[i + 1], m0 = this.om[i] * dt, m1 = this.om[i + 1] * dt, s2 = s * s, s3 = s2 * s;
    const th = (2 * s3 - 3 * s2 + 1) * t0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * t1 + (s3 - s2) * m1;
    const om = ((6 * s2 - 6 * s) * t0 + (3 * s2 - 4 * s + 1) * m0 + (-6 * s2 + 6 * s) * t1 + (3 * s2 - 2 * s) * m1) / dt; return [th, om]; }
  at(t) { const p = this.p, L = this.L, [th, om] = this.state(t), a = this.acc(th, om), K = 0.5 * p.m * L * L * om * om, Ug = p.m * this.g * L * (1 - Math.cos(th));
    return { t, th, om, x: L * th, v: L * om, a: L * a, K, Us: 0, Ug, U: Ug, E: K + Ug, F: { G: -p.m * this.g, T: p.m * (this.g * Math.cos(th) + L * om * om) } }; }
  get T0() { return TAU * Math.sqrt(this.L / this.g); }
  // exact period of the undamped pendulum let go at θ₀
  get T() { return this.T0 / agm(1, Math.cos(Math.abs(this.th0) / 2)); }
  envelope(t) { return this.L * Math.abs(this.th0) * Math.exp(-this.gam / 2 * t); }
  U(s) { const th = s / this.L; return this.p.m * this.g * this.L * (1 - Math.cos(th)); }
  get E0() { return this.at(0).E; }
  phase(t) { if (this.regime === 'over' || this.regime === 'critical') return null; const w = TAU / this.T; return w * t; }
  steady() { return 0; }
  get driven() { return false; }
}

class Oscillators {
  static TMAX = 600;
  constructor(setup) { const o = setup.osc; this.g = o.g; this.t = 0; this.list = o.parts.map((p) => (p.kind === 'pendulum' ? new Pendulum(p, o.g, Oscillators.TMAX) : new Spring(p, o.g))); this.reached = 0; this.events = []; }
  get(id) { return this.list.find((x) => x.id === id) || null; }
  advance(dt) { this.t = Math.min(Oscillators.TMAX, this.t + dt); this.reached = Math.max(this.reached, this.t); }
  seek(t) { this.t = clamp(t, 0, this.reached); }
  get ended() { return this.t >= Oscillators.TMAX; }
}
