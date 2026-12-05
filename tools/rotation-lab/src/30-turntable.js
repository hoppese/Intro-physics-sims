// =====================================================================
// Turntable -- the platform in motion (seen from above, the axle out of the
// page). Its state is the angle θ and the angular momentum L about the axle;
// ω = L / I at every instant, with I = I_platform + Σ m r² (+ the dropped
// ring once it has landed).
//
//   * Applied forces push at a fixed spot (a hand on the rim) at a fixed angle to
//     the radius, so each gives a steady torque τ = r F sin θ while it is on.
//   * Axle friction is a steady torque τ_fr against the spin; at rest it holds
//     the platform still unless the applied torque is bigger.
//   * Weights sliding in or out move along their own radius (a track) on a smooth
//     curve; the forces that move them point at the axle, so L does not change.
//   * The dropped ring lands at an instant and turns with the platform from then
//     on: L is the same just before and just after, kinetic energy is not.
//
// L changes only by torque, ΔL = τ Δt, and that is done exactly (it is a straight
// line between events). θ is the area under ω(t), by Simpson's rule on steps of
// 1/600 s (exact while I is steady). Every event (a force starting or stopping,
// the slide, the drop, friction bringing it to rest) falls on a step boundary.
// =====================================================================
class Turntable {
  static H = 1 / 600;
  static REC = 1 / 60;
  static TMAX = 60;

  constructor(setup) { const s = setup, P = s.platform; this.s = s; this.g = s.g;
    this.Ip = SHAPES[P.shape].c * P.M * P.R * P.R;
    this.weights = Setup.ofKind(s, 'weight'); this.forces = Setup.ofKind(s, 'force'); this.drop = Setup.ofKind(s, 'drop')[0] || null;
    this.Idrop = this.drop ? SHAPES[this.drop.shape].c * this.drop.m * this.drop.R * this.drop.R : 0;
    this.sliding = this.weights.some((w) => Math.abs(w.to - w.r) > 1e-9);
    this.t = 0; this.th = 0; this.dropped = false; this.stuck = false; this.ended = false; this.events = []; this.rec = [];
    this.L = this.I(0) * s.omega0;
    if (s.fric > 0 && Math.abs(this.L) < 1e-12) { this.L = 0; this.stuck = Math.abs(this.tauApp(0)) <= s.fric + 1e-12; }
    const times = [this.drop ? this.drop.at : 0, this.sliding ? s.slide.at + s.slide.dur : 0, ...this.forces.map((f) => f.at + f.dur)];
    this.tEnd = Math.min(Turntable.TMAX, Math.max(6, Math.max(...times) + 3));
    this.record(); }

  // ---- the platform's make-up at time t ----
  slideU(t) { const sl = this.s.slide; return Math.max(0, Math.min(1, (t - sl.at) / sl.dur)); }
  rOf(w, t) { if (Math.abs(w.to - w.r) < 1e-12) return w.r; const u = this.slideU(t); return w.r + (w.to - w.r) * (1 - Math.cos(Math.PI * u)) / 2; }
  rDot(w, t) { const sl = this.s.slide, u = (t - sl.at) / sl.dur; if (u <= 0 || u >= 1 || Math.abs(w.to - w.r) < 1e-12) return 0; return (w.to - w.r) * Math.PI / (2 * sl.dur) * Math.sin(Math.PI * u); }
  I(t, dropped) { let I = this.Ip; for (const w of this.weights) { const r = this.rOf(w, t); I += w.m * r * r; } if (dropped == null ? this.dropped : dropped) I += this.Idrop; return I; }
  dI(t) { let d = 0; for (const w of this.weights) d += 2 * w.m * this.rOf(w, t) * this.rDot(w, t); return d; }
  // each applied force's torque about the axle, τ = r F sin θ (+ counter-clockwise)
  static torque(f) { return f.r * f.F * Math.sin(Angle.rad(f.dir)) * Math.cos(Angle.rad(f.tilt || 0)); }
  // the same force as 3-vectors (x, y in the platform's plane, z up the axle): r⃗ from the axle to where it pushes,
  // F⃗, and τ⃗ = r⃗ × F⃗. A fixed axle lets only τ_z turn the platform; the bearings take τ_x and τ_y.
  static rVec(f) { const u = V.polar(f.pos, f.r); return { x: u.x, y: u.y, z: 0 }; }
  static FVec(f) { const b = Angle.rad(f.tilt || 0), u = V.polar(f.pos + f.dir, f.F * Math.cos(b)); return { x: u.x, y: u.y, z: f.F * Math.sin(b) }; }
  static tauVec(f) { const r = Turntable.rVec(f), F = Turntable.FVec(f); return { x: r.y * F.z - r.z * F.y, y: r.z * F.x - r.x * F.z, z: r.x * F.y - r.y * F.x }; }
  on(f, t) { return t >= f.at - 1e-12 && t < f.at + f.dur - 1e-12; }
  tauApp(t) { let T = 0; for (const f of this.forces) if (this.on(f, t)) T += Turntable.torque(f); return T; }
  // the friction torque now (with L and the applied torque as they are)
  tauFr(t) { const fr = this.s.fric; if (!fr) return 0; const ta = this.tauApp(t);
    if (this.stuck || Math.abs(this.L) < 1e-12) return Math.abs(ta) <= fr + 1e-12 ? -ta : -fr * Math.sign(ta); return -fr * Math.sign(this.L); }

  // ---- read-outs ----
  get Inow() { return this.I(this.t); }
  get omega() { return this.L / this.Inow; }
  get K() { return this.L * this.L / (2 * this.Inow); }
  get tauNet() { return this.tauApp(this.t) + this.tauFr(this.t); }
  // α: how fast ω is changing. With I steady that is τ_net / I; while the weights slide, I changes too
  get alpha() { const I = this.Inow; return (this.tauNet - this.omega * this.dI(this.t)) / I; }
  state() { const I = this.Inow; return { t: this.t, I, omega: this.L / I, L: this.L, K: this.L * this.L / (2 * I) }; }
  record() { this.rec.push({ t: this.t, th: this.th, w: this.omega, a: this.alpha, L: this.L, I: this.Inow, K: this.K, tau: this.tauNet, dropped: this.dropped, stuck: this.stuck }); }

  // ---- the clock ----
  // the next moment something changes, after t
  nextEvent(t) { let n = Infinity; const s = this.s, cand = [];
    if (this.drop && !this.dropped) cand.push(this.drop.at);
    if (this.sliding) cand.push(s.slide.at, s.slide.at + s.slide.dur);
    for (const f of this.forces) cand.push(f.at, f.at + f.dur);
    cand.push(this.tEnd); for (const c of cand) if (c > t + 1e-12 && c < n) n = c; return n; }
  land() { if (!this.drop || this.dropped || this.t < this.drop.at - 1e-12) return; const before = this.state(); this.dropped = true; const after = this.state();
    this.events.push({ name: 'drop', t: this.t, before, after }); this.record(); }
  advance(dt) { const target = this.t + dt; let guard = 0;
    while (this.t < target - 1e-12 && !this.ended && guard++ < 1e6) { this.land();
      const nextRec = this.rec.length ? this.rec[this.rec.length - 1].t + Turntable.REC : this.t;
      const h = Math.min(Turntable.H, target - this.t, this.nextEvent(this.t) - this.t, Math.max(1e-9, nextRec - this.t)); this.step(h);
      if (this.t >= nextRec - 1e-9) this.record();
      this.land();
      if (this.t >= this.tEnd - 1e-12 && (!this.s.fric || this.stuck || Math.abs(this.L) < 1e-12 || this.t >= Turntable.TMAX - 1e-12)) { this.ended = true; this.events.push({ name: 'end', t: this.t }); if (this.rec[this.rec.length - 1].t < this.t) this.record(); } } }
  // one step of h (no event inside it)
  step(h) { const t0 = this.t, fr = this.s.fric, ta = this.tauApp(t0 + h / 2);
    if (fr > 0 && (this.stuck || Math.abs(this.L) < 1e-12)) { if (Math.abs(ta) <= fr + 1e-12) { this.stuck = true; this.L = 0; this.t = t0 + h; return; } this.stuck = false; }
    const sense = Math.abs(this.L) > 1e-12 ? Math.sign(this.L) : Math.sign(ta), tau = ta - (fr > 0 ? fr * sense : 0);
    // (the moment friction would bring it to rest, if that is inside this step: the step stops there)
    let hh = h; const hz = fr > 0 && Math.abs(this.L) > 1e-12 && tau * this.L < 0 ? -this.L / tau : Infinity; if (hz <= h + 1e-9) hh = Math.min(h, hz);
    const L0 = this.L, w = (x) => (L0 + tau * x) / this.I(t0 + x);
    this.th += hh / 6 * (w(0) + 4 * w(hh / 2) + w(hh)); this.L = L0 + tau * hh; this.t = t0 + hh;
    // (friction has brought it to rest inside the step: it stays there unless the applied torque beats friction)
    if (isFinite(hz) && hz <= h + 1e-9) { this.L = 0; this.stuck = Math.abs(ta) <= fr + 1e-12; if (this.stuck) this.events.push({ name: 'stopped', t: this.t }); } }

  // the moment of a recording, put back (for going back in time on the graphs)
  at(t) { const R = this.rec; let lo = 0, hi = R.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R[m].t <= t + 1e-9) lo = m; else hi = m - 1; } return R[lo]; }
  restore(r) { this.t = r.t; this.th = r.th; this.L = r.L; this.dropped = r.dropped; this.stuck = r.stuck; this.ended = false; }
  truncate() { this.rec = this.rec.filter((r) => r.t <= this.t + 1e-9); this.events = this.events.filter((e) => e.t <= this.t + 1e-9); }

  // where things are now, for drawing: each weight's r, and the angle turned
  weightAt(w) { return { r: this.rOf(w, this.t), ang: Angle.rad(w.ang) + this.th }; }
}
