// =====================================================================
// RampRace -- objects let go together at the top of a ramp, one per lane.
// Each is a shape with I = c m R² (c = ½ disk, 1 hoop, 2⁄5 sphere, 2⁄3
// hollow sphere; the ice block slides with no friction and does not turn).
//
//   * Rolling without slipping needs a static friction force f_s = c m a up the
//     slope. That is possible while μs ≥ c tan θ / (1 + c); then
//         a = g sin θ / (1 + c),  α = a / R,  v = R ω.
//   * On a steeper or slicker ramp it skids: kinetic friction μk F_N acts at the
//     contact, a = g (sin θ − μk cos θ), α = μk g cos θ / (c R), and v > R ω.
//   * On the level floor at the bottom a skidding object is dragged into rolling by
//     kinetic friction (it then rolls on at a steady speed). The floor ends in a sand
//     pit that catches it: from where its centre reaches the sand it slows at a steady
//     rate to rest over a short distance (further the faster it comes in, always inside
//     the pit), v and ω reaching zero together. Its kinetic energy there goes into the
//     sand as heat; the race is long decided by then, at the finish line (the foot of the ramp).
//
// Every object's centre starts the same distance D up the slope from where it meets
// the floor, so a race between two objects of one shape is a tie whatever their size.
// Each phase has steady accelerations, so the motion is worked out exactly, with the
// moment each phase ends solved from its quadratic.
// =====================================================================
class RampRace {
  static REC = 1 / 60;
  static RMAX = 0.25;          // the biggest radius a field allows: sets where the start line is
  static TMAX = 60;
  static A_SAND = 12;          // how hard the sand slows a thing that comes in slowly (m/s²); a fast one is stopped in the room the pit has

  constructor(setup) { const s = setup, rp = s.ramp; this.s = s; this.g = s.g; this.th = Angle.rad(rp.angle); this.L = rp.length;
    // (kinetic friction is never stronger than static: a μk typed bigger than μs acts as μs. Without this an object that
    //  cannot grip enough to roll would be pushed back up the ramp by kinetic friction, out of nothing)
    this.muK = Math.min(rp.muK, rp.muS);
    const th = this.th; this.d = { x: Math.cos(th), y: -Math.sin(th) }; this.n = { x: Math.sin(th), y: Math.cos(th) };
    this.H = this.L * Math.sin(th); this.top = { x: 0, y: this.H }; this.bottom = { x: this.L * Math.cos(th), y: 0 };
    this.D = this.L - RampRace.RMAX * Math.tan(th / 2) - 0.02; this.Lf = Math.max(0.7, 0.55 * this.L);
    // the sand pit: from pit0 to the far end (wall), long enough that everything stops inside it
    this.pit0 = this.bottom.x + this.Lf; this.pitLen = Math.max(0.6, 0.3 * this.L); this.wall = this.pit0 + this.pitLen;
    this.bodies = s.parts.map((p, i) => this.body(p, i)); this.t = 0; this.ended = false; this.events = []; this.rec = [];
    this.E0 = this.bodies.map((b) => this.energy(b).U); this.record(); }

  body(p, lane) { const c = SHAPES[p.kind].c, R = p.R, s0 = (RampRace.RMAX - R) * Math.tan(this.th / 2) + 0.02, C0 = V.add(V.at(this.top, this.d, s0), V.mul(this.n, R));
    const b = { id: p.id, kind: p.kind, lane, c, m: p.m, R, I: c * p.m * R * R, C0, u: 0, v: 0, w: 0, phi: 0, phase: 'ramp', tFinish: null, stopped: false, sand: null };
    b.rolls = c === 0 ? false : this.s.ramp.muS >= RampRace.need(c, this.th) - 1e-12; return b; }
  // the least μs that lets a shape roll without slipping on a slope θ
  static need(c, th) { return c * Math.tan(th) / (1 + c); }
  // what the textbook predicts for one object, from the set-up alone
  predict(b) { const g = this.g, th = this.th, rp = this.s.ramp, c = b.c, sin = Math.sin(th), cos = Math.cos(th);
    let a, al, fric, kind; if (c === 0) { a = g * sin; al = 0; fric = 0; kind = 'none'; }
    else if (b.rolls) { a = g * sin / (1 + c); al = a / b.R; fric = c * b.m * a; kind = 'static'; }
    else { a = g * (sin - this.muK * cos); al = this.muK * g * cos / (c * b.R); fric = this.muK * b.m * g * cos; kind = 'kinetic'; }
    const tB = Math.sqrt(2 * this.D / a), vB = a * tB; return { a, alpha: al, friction: fric, frictionKind: kind, tBottom: tB, vBottom: vB, wBottom: al * tB, needMu: c ? RampRace.need(c, th) : 0, FN: b.m * g * cos }; }

  // where an object is: its centre, and the phase
  centre(b) { if (b.u <= this.D) return V.at(b.C0, this.d, b.u); const end = V.at(b.C0, this.d, this.D); return { x: end.x + (b.u - this.D), y: b.R }; }
  // its accelerations in the phase it is in: [a (along its path), α]
  acc(b) { const g = this.g, rp = this.s.ramp, sin = Math.sin(this.th), cos = Math.cos(this.th); if (b.stopped) return [0, 0]; if (b.sand) return [b.sand.a, b.sand.al];
    if (b.u < this.D - 1e-12) { if (b.c === 0) return [g * sin, 0]; if (b.rolls) { const a = g * sin / (1 + b.c); return [a, a / b.R]; } return [g * (sin - this.muK * cos), this.muK * g * cos / (b.c * b.R)]; }
    if (b.c === 0 || b.v - b.w * b.R < 1e-12 || this.muK === 0) return [0, 0];
    return [-this.muK * g, this.muK * g / (b.c * b.R)]; }
  // the forces on it now, for drawing (in N, as vectors): gravity, normal, friction
  forces(b) { const g = this.g, m = b.m, onRamp = b.u < this.D - 1e-12, nrm = onRamp ? this.n : { x: 0, y: 1 }, out = [{ kind: 'gravity', F: { x: 0, y: -m * g } }];
    const FN = onRamp ? m * g * Math.cos(this.th) : m * g; out.push({ kind: 'normal', F: V.mul(nrm, FN) }); if (b.stopped) return out;
    const [a] = this.acc(b), along = onRamp ? this.d : { x: 1, y: 0 }, fAlong = m * a - (onRamp ? m * g * Math.sin(this.th) : 0);
    if (b.sand) { out.push({ kind: 'sand', F: { x: m * a, y: 0 } }); return out; }
    if (b.c > 0 && Math.abs(fAlong) > 1e-9) out.push({ kind: b.rolls || !onRamp && b.v - b.w * b.R < 1e-12 ? 'static' : 'kinetic', F: V.mul(along, fAlong) }); return out; }
  // its energy: U (height above the floor), K moving, K spinning, and S, the heat it has put into the sand
  // (the rest of what it started with, E0 − U − K − Kr − S, is heat from skidding)
  energy(b) { const U = b.u < this.D ? b.m * this.g * (this.D - b.u) * Math.sin(this.th) : 0, K = 0.5 * b.m * b.v * b.v, Kr = 0.5 * b.I * b.w * b.w; return { U, K, Kr, S: b.sand ? b.sand.K0 - K - Kr : 0 }; }
  // into the sand at speed v, spin ω: a steady slowing that stops it in d (v and ω reach zero together)
  sandIn(b, t) { const v = b.v, room = this.pitLen - b.R - 0.05, d = Math.max(Math.min(0.1, room), Math.min(room, v * v / (2 * RampRace.A_SAND))), T = 2 * d / v;
    return { t, x0: this.centre(b).x, d, a: -v / T, al: -b.w / T, T, K0: 0.5 * b.m * v * v + 0.5 * b.I * b.w * b.w }; }
  // how far into the sand it is now, 0 to 1 of its stopping distance (for drawing it sinking in)
  sunk(b) { return b.sand ? Math.max(0, Math.min(1, (this.centre(b).x - b.sand.x0) / b.sand.d)) : 0; }

  // ---- the clock ----
  advance(dt) { const target = Math.min(this.t + dt, RampRace.TMAX); let guard = 0;
    while (this.t < target - 1e-12 && !this.ended && guard++ < 1e6) { const nextRec = this.rec[this.rec.length - 1].t + RampRace.REC, h = Math.min(target - this.t, Math.max(1e-9, nextRec - this.t));
      for (const b of this.bodies) this.move(b, h); this.t += h;
      if (this.t >= nextRec - 1e-9) this.record();
      const last = Math.max(...this.bodies.map((b) => b.tFinish == null ? Infinity : b.tFinish));
      // (it ends when every object has come to rest in the sand: each one gets there, since nothing stops it on the floor)
      if (!this.bodies.length || (isFinite(last) && this.bodies.every((b) => b.stopped)) || this.t >= RampRace.TMAX - 1e-9) {
        this.ended = true; this.events.push({ name: 'end', t: this.t }); if (this.rec[this.rec.length - 1].t < this.t) this.record(); } } }
  // one object on by h, phase by phase, exactly
  move(b, h) { let left = h, guard = 0;
    while (left > 1e-15 && !b.stopped && guard++ < 10) { const [a, al] = this.acc(b); let tau = left, why = null;
      if (b.u < this.D - 1e-12) { const t1 = RampRace.when(this.D - b.u, b.v, a); if (t1 < tau) { tau = t1; why = 'floor'; } }
      else if (b.sand) { const t1 = b.v / -a; if (t1 < tau) { tau = t1; why = 'stop'; } }
      else { const room = this.pit0 - this.centre(b).x; const t1 = RampRace.when(room, b.v, a); if (t1 < tau) { tau = t1; why = 'sand'; }
        if (a < 0) { const slip = b.v - b.w * b.R, rate = -a + al * b.R, t2 = slip / rate; if (t2 < tau) { tau = t2; why = 'roll'; } } }
      b.u += b.v * tau + 0.5 * a * tau * tau; b.phi += b.w * tau + 0.5 * al * tau * tau; b.v += a * tau; b.w += al * tau; left -= tau;
      if (why === 'floor') { b.u = this.D; if (b.tFinish == null) { b.tFinish = this.t + (h - left); this.events.push({ name: 'finish', id: b.id, t: b.tFinish }); } }
      else if (why === 'roll') { b.w = b.v / b.R; }
      else if (why === 'sand') { b.sand = this.sandIn(b, this.t + (h - left)); if (b.v < 1e-12) { b.stopped = true; b.v = 0; b.w = 0; } }
      else if (why === 'stop') { b.stopped = true; b.v = 0; b.w = 0; this.events.push({ name: 'stopped', id: b.id, t: this.t + (h - left) }); } } }
  // the time to go a distance x from speed v with acceleration a (Infinity if it never does)
  static when(x, v, a) { if (x <= 0) return 0; if (Math.abs(a) < 1e-15) return v > 1e-15 ? x / v : Infinity; const disc = v * v + 2 * a * x; if (disc < 0) return Infinity; return (-v + Math.sqrt(disc)) / a > 0 ? 2 * x / (v + Math.sqrt(disc)) : Infinity; }

  record() { this.rec.push({ t: this.t, b: this.bodies.map((b) => { const e = this.energy(b); return { u: b.u, v: b.v, w: b.w, phi: b.phi, U: e.U, K: e.K, Kr: e.Kr, S: e.S, sand: b.sand, done: b.tFinish != null && b.tFinish <= this.t + 1e-9, stopped: b.stopped }; }) }); }
  at(t) { const R = this.rec; let lo = 0, hi = R.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R[m].t <= t + 1e-9) lo = m; else hi = m - 1; } return R[lo]; }
  restore(r) { this.t = r.t; this.ended = false; this.bodies.forEach((b, i) => { const x = r.b[i]; b.u = x.u; b.v = x.v; b.w = x.w; b.phi = x.phi; b.stopped = x.stopped; b.sand = x.sand; if (!x.done) b.tFinish = null; }); }
  truncate() { this.rec = this.rec.filter((r) => r.t <= this.t + 1e-9); this.events = this.events.filter((e) => e.t <= this.t + 1e-9); }
  // the finishing order so far: ids, first first
  get order() { return this.bodies.filter((b) => b.tFinish != null).sort((a, b) => a.tFinish - b.tFinish || a.lane - b.lane).map((b) => b.id); }
}
