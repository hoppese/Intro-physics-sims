// =====================================================================
// Beam -- a uniform beam (length L, mass M) resting level on one pivot or
// on two supports at height h, with loads on it and forces pulling or
// pushing it. Positions x are measured along the beam from its left end.
//
//   * The loads are treated as points on the beam's line, and everything (beam
//     and loads) is one rigid body. Gravity on it acts at each load and at the
//     beam's middle.
//   * One support is a pin (it can pull and push in any direction). With two,
//     the left one is a pin and the right one a roller (it only pushes up).
//     Supports only push: a support that would have to pull lets go.
//   * In balance (ΣF = 0, Στ = 0) the support forces come from the two
//     equations. Out of balance the beam turns about the support it still rests
//     on: I_P α = τ about that point (θ and ω by Runge-Kutta, steps of 1/1200 s),
//     and the support force is whatever keeps that point still, M_tot a_cm − ΣF.
//     It stops when an end reaches the floor (or it rocks back onto its supports).
// =====================================================================
class Beam {
  static H = 1 / 1200;
  static REC = 1 / 60;
  static TMAX = 20;

  constructor(setup) { const s = setup; this.s = s; this.g = s.g; this.L = s.beam.L; this.M = s.beam.M; this.h = s.beam.h;
    this.supports = Setup.ofKind(s, 'support').slice().sort((a, b) => a.x - b.x); this.loads = Setup.ofKind(s, 'weight'); this.pushes = Setup.ofKind(s, 'force');
    // every mass point: the beam's middle and each load
    this.points = [{ id: 'beam', x: this.L / 2, m: this.M, Ic: this.M * this.L * this.L / 12 }, ...this.loads.map((p) => ({ id: p.id, x: p.x, m: p.m, Ic: 0 }))];
    this.mTot = this.points.reduce((a, p) => a + p.m, 0);
    this.t = 0; this.phi = 0; this.w = 0; this.ended = false; this.stopped = false; this.events = []; this.rec = [];
    this.statics = this.solve(); this.pivot = this.statics.tips ? this.statics.tips.about : null;
    if (this.pivot) { const P = this.supports.find((q) => q.id === this.pivot); this.xP = P.x; this.way = this.statics.tips.way; this.IP = this.points.reduce((a, p) => a + p.Ic + p.m * (p.x - this.xP) * (p.x - this.xP), 0); }
    this.record(); }
  static push(f) { return V.polar(f.dir, f.F); }

  // the forces other than the supports: [{ id, kind, x, F }]
  loadsList() { const g = this.g, out = this.points.filter((p) => p.m > 0).map((p) => ({ id: p.id === 'beam' ? 'beam' : p.id, kind: 'gravity', x: p.x, F: { x: 0, y: -p.m * g } }));
    for (const f of this.pushes) out.push({ id: f.id, kind: 'applied', x: f.x, F: Beam.push(f) }); return out; }

  // ---- level and held: can the supports hold it? ----
  // { balanced, tips: null | { about: support id, way: +1 counter-clockwise / -1 clockwise }, N: Map(id -> {x, y}), lifts }
  solve() { const ext = this.loadsList(), S = this.supports, Fx = ext.reduce((a, f) => a + f.F.x, 0), Fy = ext.reduce((a, f) => a + f.F.y, 0);
    const scale = ext.reduce((a, f) => a + Math.abs(f.F.y) * this.L + Math.abs(f.F.x), 0) + 1e-9, tol = 1e-9 * scale, N = new Map();
    const tauAbout = (x) => ext.reduce((a, f) => a + (f.x - x) * f.F.y, 0);
    if (S.length === 1 || Math.abs(S[1].x - S[0].x) < 1e-9) { const x = S[0].x, tau = tauAbout(x);
      const share = S.length === 1 ? [1] : [0.5, 0.5]; S.forEach((q, i) => N.set(q.id, { x: -Fx * share[i], y: -Fy * share[i] }));
      if (-Fy < -tol) return { balanced: false, tips: null, N, lifts: true, tau };
      return Math.abs(tau) <= tol ? { balanced: true, tips: null, N, tau: 0 } : { balanced: false, tips: { about: S[0].id, way: Math.sign(tau) }, N, tau }; }
    const [A, B] = S, NB = -tauAbout(A.x) / (B.x - A.x), NA = -Fy - NB;
    N.set(A.id, { x: -Fx, y: NA }); N.set(B.id, { x: 0, y: NB });
    if (NA + NB < -tol) return { balanced: false, tips: null, N, lifts: true };
    if (NB < -tol) return { balanced: false, tips: { about: A.id, way: Math.sign(tauAbout(A.x)) || 1 }, N };
    if (NA < -tol) return { balanced: false, tips: { about: B.id, way: Math.sign(tauAbout(B.x)) || -1 }, N };
    if (Math.abs(NA) <= tol) N.set(A.id, { x: -Fx, y: 0 }); if (Math.abs(NB) <= tol) N.set(B.id, { x: 0, y: 0 });
    return { balanced: true, tips: null, N }; }

  // ---- turning about the pivot it tips on ----
  // the torque about the pivot at tilt φ (+ counter-clockwise)
  tau(phi) { const c = Math.cos(phi), s = Math.sin(phi); let T = 0; for (const f of this.loadsList()) { const d = f.x - this.xP; T += d * c * f.F.y - d * s * f.F.x; } return T; }
  // where a point x along the beam is now
  pos(x) { if (!this.pivot) return { x, y: this.h }; const d = x - this.xP; return { x: this.xP + d * Math.cos(this.phi), y: this.h + d * Math.sin(this.phi) }; }
  get alpha() { return this.pivot && !this.stopped ? this.tau(this.phi) / this.IP : 0; }
  // the forces on the beam now, supports included: [{ id, kind, x, F }]
  forces() { const ext = this.loadsList(), out = ext.slice(); if (this.statics.lifts) { for (const q of this.supports) out.push({ id: q.id, kind: 'support', x: q.x, F: { x: 0, y: 0 } }); return out; }
    if (!this.pivot) { for (const q of this.supports) out.push({ id: q.id, kind: 'support', x: q.x, F: this.statics.N.get(q.id) }); return out; }
    if (this.stopped && this.phi === 0) { const N = this.restN(); for (const q of this.supports) out.push({ id: q.id, kind: 'support', x: q.x, F: N.get(q.id) }); return out; }
    // at rest with an end on the floor: the floor pushes straight up there, the pivot takes the rest
    if (this.stopped) { const xe = this.pos(0).y < this.pos(this.L).y ? 0 : this.L, de = xe - this.xP, arm = de * Math.cos(this.phi), NE = { x: 0, y: Math.abs(arm) > 1e-6 ? -this.tau(this.phi) / arm : 0 };
      const R = V.mul(V.add(ext.reduce((a, f) => V.add(a, f.F), { x: 0, y: 0 }), NE), -1);
      for (const q of this.supports) out.push({ id: q.id, kind: 'support', x: q.x, F: q.id === this.pivot ? R : { x: 0, y: 0 } }); out.push({ id: 'floor', kind: 'floor', x: xe, F: NE }); return out; }
    // turning: the pivot keeps its point still; the other support has let go
    const R = this.reaction(); for (const q of this.supports) out.push({ id: q.id, kind: 'support', x: q.x, F: q.id === this.pivot ? R : { x: 0, y: 0 } }); return out; }
  // settled back level on both supports after rocking: the level balance holds again only if it was balanced; otherwise the pivot side carries it
  restN() { const N = new Map(); for (const q of this.supports) N.set(q.id, { x: 0, y: 0 }); const R = V.mul(this.loadsList().reduce((a, f) => V.add(a, f.F), { x: 0, y: 0 }), -1); N.set(this.pivot, R); return N; }
  // what the pivot must push with to keep that point still: Σ m a − ΣF (other forces)
  reaction() { const al = this.alpha, w = this.stopped ? 0 : this.w, c = Math.cos(this.phi), s = Math.sin(this.phi); let ma = { x: 0, y: 0 };
    for (const p of this.points) { const d = p.x - this.xP, r = { x: d * c, y: d * s }; ma = V.add(ma, V.mul(V.add(V.mul(V.left(r), al), V.mul(r, -w * w)), p.m)); }
    const ext = this.loadsList().reduce((a, f) => V.add(a, f.F), { x: 0, y: 0 }); return V.sub(ma, ext); }
  energy() { const s = Math.sin(this.phi); let U = 0; for (const p of this.points) U += p.m * this.g * (this.h + (p.x - (this.xP || 0)) * (this.pivot ? s : 0)); return { K: this.pivot ? 0.5 * this.IP * this.w * this.w : 0, U }; }

  // ---- the clock ----
  advance(dt) { const target = Math.min(this.t + dt, Beam.TMAX); let guard = 0;
    while (this.t < target - 1e-12 && !this.ended && guard++ < 1e6) { const nextRec = this.rec[this.rec.length - 1].t + Beam.REC, h = Math.min(Beam.H, target - this.t, Math.max(1e-9, nextRec - this.t));
      if (this.pivot && !this.stopped) this.step(h); this.t += h;
      if (this.t >= nextRec - 1e-9) this.record();
      const quiet = !this.pivot || this.stopped, since = this.stoppedAt == null ? 0 : this.stoppedAt;
      if ((quiet && this.t >= Math.max(2, since + 0.8)) || this.t >= Beam.TMAX - 1e-9) { this.ended = true; this.events.push({ name: 'end', t: this.t }); if (this.rec[this.rec.length - 1].t < this.t) this.record(); } } }
  step(h) { const f = (y) => [y[1], this.tau(y[0]) / this.IP], y0 = [this.phi, this.w];
    const k1 = f(y0), k2 = f([y0[0] + h / 2 * k1[0], y0[1] + h / 2 * k1[1]]), k3 = f([y0[0] + h / 2 * k2[0], y0[1] + h / 2 * k2[1]]), k4 = f([y0[0] + h * k3[0], y0[1] + h * k3[1]]);
    const phi = y0[0] + h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), w = y0[1] + h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    const stop = this.stopAngle(phi); this.phi = phi; this.w = w;
    if (stop !== null) { this.phi = stop.phi; this.w = 0; this.stopped = true; this.stoppedAt = this.t + h; this.events.push({ name: stop.why, t: this.t + h, angle: Angle.deg(stop.phi) }); } }
  // if the beam has gone past where it is stopped (an end on the floor, or back down onto its supports): that angle
  stopAngle(phi) { const S = this.supports, two = S.length > 1 && Math.abs(S[1].x - S[0].x) > 1e-9;
    if (two && phi * this.way < 0) return { phi: 0, why: 'settled' };
    for (const d of [-this.xP, this.L - this.xP]) { if (Math.abs(d) < 1e-9) continue; const lim = Math.asin(Math.max(-1, Math.min(1, -this.h / d)));
      if (this.h + d * Math.sin(phi) <= 0 && Math.sign(phi) === Math.sign(lim)) return { phi: lim, why: 'tipped' }; }
    if (Math.abs(phi) >= Math.PI / 2) return { phi: Math.sign(phi) * Math.PI / 2, why: 'tipped' };
    return null; }

  record() { this.rec.push({ t: this.t, phi: this.phi, w: this.w, a: this.alpha, stopped: this.stopped }); }
  at(t) { const R = this.rec; let lo = 0, hi = R.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R[m].t <= t + 1e-9) lo = m; else hi = m - 1; } return R[lo]; }
  restore(r) { this.t = r.t; this.phi = r.phi; this.w = r.w; this.stopped = r.stopped; this.ended = false; if (!r.stopped) this.stoppedAt = null; }
  truncate() { this.rec = this.rec.filter((r) => r.t <= this.t + 1e-9); this.events = this.events.filter((e) => e.t <= this.t + 1e-9); }

  // which support is a pin: the left one (both, if they stand together); a right one apart from it is a roller
  isPin(id) { const S = this.supports; return S.length < 2 || Math.abs(S[1].x - S[0].x) < 1e-9 || S[0].id === id; }
  // the subscript of a force's symbol (F with it), the one place every view takes it from: the pin's force is F_pin
  // (a pin can push sideways as well as up, so it is not a normal force); a roller's and the floor's are normal forces, F_N
  sub(f, labels) { const lb = (id) => (labels && labels.get(id) || { sub: '' }).sub;
    if (f.id === 'beam') return 'G,beam'; if (f.kind === 'floor') return 'N,floor'; if (f.kind === 'gravity') return 'G,' + lb(f.id);
    if (f.kind === 'support') { if (!this.isPin(f.id)) return 'N,' + lb(f.id); return this.supports.filter((q) => this.isPin(q.id)).length > 1 ? 'pin,' + lb(f.id) : 'pin'; }
    return lb(f.id); }
  // torque of each force about a point x_p on the beam (now), and their sum: [{ id, kind, x, F, r, tau }]
  torques(xp) { const c = Math.cos(this.phi), s = Math.sin(this.phi);
    return this.forces().map((f) => { const d = f.x - xp, r = { x: d * c, y: d * s }; return { ...f, d, tau: V.cross(r, f.F) }; }); }
}
