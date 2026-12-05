// =====================================================================
// SoundSim -- sound in air (v = 343 m/s), three set-ups, all analytic:
//  tube     air in a tube: a travelling wave from a speaker (the far end lets
//           it out), or the n-th standing wave of a pipe open at both ends
//           (f = n v/2L), closed at one (f = n v/4L, n odd) or at both
//           (f = n v/2L). s(x, t) is how far the air at x is pushed along the
//           tube; the pressure change is Δp = −B ∂s/∂x (B = ρv²), so the
//           pressure has a node where the air moves most and the other way
//           round. Real displacements are micrometres: the picture blows them up.
//  beats    two tuning forks f₁, f₂: y = cos 2πf₁t + cos 2πf₂t, loud and soft
//           |f₁ − f₂| times a second.
//  doppler  a source moving at v_s along a line, giving out a crest every 1/f;
//           each crest is a circle centred where the source was when it gave
//           it out. Two listeners (ahead and behind) count the crests that
//           reach them: f' = f v/(v ∓ v_s).
// =====================================================================
class SoundSim {
  static B = 1.2 * V_SOUND * V_SOUND;      // bulk modulus of air, ρ v² (Pa)
  static S0 = 1e-5;                        // displacement amplitude, m (10 µm)
  static DOP = { x0: -15, xa: 15, xb: -22, half: 25, tmax: 2 };
  constructor(setup) { const u = setup.sound; this.s = u; this.kind = u.kind; this.t = 0; this.v = V_SOUND; this.events = [];
    const tb = u.tube; this.L = tb.L; this.ends = tb.ends; this.mode = tb.mode;
    this.h = tb.ends === 'co' ? 2 * tb.n - 1 : tb.n;                          // harmonic number
    this.f = this.kind === 'tube' ? (this.mode === 'travel' ? tb.f : this.harmonicF(this.h)) : this.kind === 'beats' ? (u.beats.f1 + u.beats.f2) / 2 : u.doppler.f;
    this.lambda = this.v / this.f; this.k = TAU / this.lambda; this.w = TAU * this.f; }
  harmonicF(h) { return this.ends === 'co' ? h * this.v / (4 * this.L) : h * this.v / (2 * this.L); }
  // the first few harmonics this pipe allows: [{ n, f, lambda }]
  harmonics(k) { const out = []; for (let i = 1; out.length < (k || 5); i++) { const h = this.ends === 'co' ? 2 * i - 1 : i; out.push({ n: h, f: this.harmonicF(h), lambda: this.v / this.harmonicF(h) }); } return out; }
  get ended() { return this.kind === 'doppler' && this.t >= this.dopEnd; }
  get dopEnd() { const d = this.s.doppler, D = SoundSim.DOP; return d.vs > 0 ? Math.min(D.tmax, (D.half - D.x0) / d.vs) : D.tmax; }
  advance(dt) { this.t += dt; if (this.kind === 'doppler') this.t = Math.min(this.t, this.dopEnd); }
  seek(t) { this.t = Math.max(0, t); }
  // tube: displacement (relative, −1..1, × S0 for metres) and pressure change (relative) at x, t
  shape(x) { const L = this.L, h = this.h; if (this.ends === 'oo') return Math.cos(h * Math.PI * x / L); if (this.ends === 'cc') return Math.sin(h * Math.PI * x / L); return Math.sin(h * Math.PI * x / (2 * L)); }
  pshape(x) { const L = this.L, h = this.h; if (this.ends === 'oo') return Math.sin(h * Math.PI * x / L); if (this.ends === 'cc') return -Math.cos(h * Math.PI * x / L); return -Math.cos(h * Math.PI * x / (2 * L)); }
  disp(x, t) { t = t == null ? this.t : t; if (this.mode === 'travel') return x <= this.L + 1e-12 && this.v * t >= x ? Math.cos(this.k * x - this.w * t) : 0; return this.shape(x) * Math.cos(this.w * t); }
  press(x, t) { t = t == null ? this.t : t; if (this.mode === 'travel') return x <= this.L + 1e-12 && this.v * t >= x ? Math.sin(this.k * x - this.w * t) : 0; return this.pshape(x) * Math.cos(this.w * t); }
  // where the air does not move (displacement nodes) and where the pressure does not change (pressure nodes)
  nodes() { if (this.mode === 'travel') return { disp: [], press: [] }; const L = this.L, h = this.h, q = this.lambda / 4;
    // (the nodes of both sit on quarter wavelengths from the x = 0 end)
    const exact = (f) => { const out = []; for (let i = 0; i <= 4 * h + 2; i++) { const x = i * q / 1; if (x > L + 1e-9) break; if (Math.abs(f(x)) < 1e-6) out.push(x); } return out; };
    return { disp: exact((x) => this.shape(x)), press: exact((x) => this.pshape(x)) }; }
  get pAmp() { return SoundSim.B * this.k * SoundSim.S0; }
  // beats
  beat(t) { const b = this.s.beats; return [Math.cos(TAU * b.f1 * t), Math.cos(TAU * b.f2 * t)]; }
  get fBeat() { const b = this.s.beats; return Math.abs(b.f1 - b.f2); }
  envelope(t) { const b = this.s.beats; return 2 * Math.abs(Math.cos(Math.PI * (b.f1 - b.f2) * t)); }
  // Doppler: where the source is, the crests out so far, and when crests reach a listener
  srcX(t) { return SoundSim.DOP.x0 + this.s.doppler.vs * t; }
  crests(t) { t = t == null ? this.t : t; const f = this.s.doppler.f, out = []; for (let k = 0; k / f <= t + 1e-12; k++) { const te = k / f; out.push({ k, x: this.srcX(te), r: this.v * (t - te) }); } return out; }
  arrivals(xL, t) { t = t == null ? this.t : t; const f = this.s.doppler.f, out = []; for (let k = 0; k / f <= t + 1e-12; k++) { const te = k / f, ta = te + Math.abs(xL - this.srcX(te)) / this.v; if (ta <= t + 1e-12) out.push(ta); } return out.sort((a, b) => a - b); }
  // the frequency a listener hears now, counted from the last few crests (null until three have arrived)
  heard(xL, t) { const a = this.arrivals(xL, t); if (a.length < 3) return null; const n = Math.min(6, a.length - 1), dt = a[a.length - 1] - a[a.length - 1 - n]; return dt > 0 ? n / dt : null; }
  // the textbook prediction for a listener at xL (ahead while the source still comes towards it)
  predicted(xL, t) { const d = this.s.doppler, xs = this.srcX(t == null ? this.t : t); if (d.vs >= this.v) return null; const towards = (xL - xs) * d.vs > 0; return d.f * this.v / (this.v + (towards ? -d.vs : d.vs)); }
  get mach() { return this.s.doppler.vs / this.v; }
}
