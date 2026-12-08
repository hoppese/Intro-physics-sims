// =====================================================================
// Motion -- particles moving under F = q(E + v × B) when Run is pressed.
// Boris's method (half an E kick, an exact turn about B, half an E kick, between two half drifts):
// in a pure magnetic field it keeps the speed exactly and closes circles.
// Each step is at most 1/200 of the local cyclotron period and 1.5 mm.
// The run is slowed down so the fastest particle crosses about 10 cm of
// bench per second of real time (the clock shows the real time, in ns or µs).
// A particle's own field is left out, and so is radiation.
// =====================================================================
class Motion {
  constructor(scene, field) { this.f = field; this.t = 0; this.ended = false; this.why = null; this.events = [];
    this.ps = scene.particles.map((p) => ({ id: p.id, q: p.q, m: p.m, r: p.pos, v: p.vel, trail: [p.pos], gone: false }));
    const vmax = Math.max(0, ...this.ps.map((p) => V.len(p.v)));
    let rate = vmax > 0 ? 0.10 / vmax : 0; if (!rate) { const B = Math.max(1e-9, ...this.ps.map((p) => V.len(field.B(p.r)))), w = Math.max(...this.ps.map((p) => Math.abs(p.q) * B / p.m)); rate = 0.5 / Math.max(w, 1e-3); }
    this.rate = rate * (scene.opts.rate || 1); }
  get(id) { return this.ps.find((p) => p.id === id) || null; }
  // advance by dt of real time (s); returns true while something still moves
  // (a step never needs more than MAXSUB pieces for any particle: when the field is so strong that it would -- an electron
  // circling a few µm across in 1 T -- the step is shortened, so the clock always shows the time the particles have really moved)
  static MAXSUB = 2000;
  h(p) { const b = V.len(this.f.B(p.r)), sp = V.len(p.v), wc = Math.abs(p.q) * b / p.m, ea = V.len(this.f.E(p.r)) * Math.abs(p.q) / p.m; let h = Infinity;
    if (wc > 0) h = Math.min(h, 2 * Math.PI / wc / 200); if (sp > 0) h = Math.min(h, 0.0015 / sp); if (ea > 0) h = Math.min(h, Math.sqrt(0.003 / ea)); return h; }
  step(dt) { let T = this.rate * dt; if (!(T > 0) || this.ended) return false; let alive = false;
    for (const p of this.ps) if (!p.gone) T = Math.min(T, Motion.MAXSUB * this.h(p));
    for (const p of this.ps) { if (p.gone) continue; alive = true; let left = T, guard = 0;
      while (left > 0 && guard++ < 6000) { const B = this.f.B(p.r), E = this.f.E(p.r), b = V.len(B), sp = V.len(p.v), wc = Math.abs(p.q) * b / p.m;
        let h = left; if (wc > 0) h = Math.min(h, 2 * Math.PI / wc / 200); if (sp > 0) h = Math.min(h, 0.0015 / sp); const ea = V.len(E) * Math.abs(p.q) / p.m; if (ea > 0) h = Math.min(h, Math.sqrt(0.003 / ea));
        Motion.boris(p, B, E, h, this.f); left -= h; const last = p.trail[p.trail.length - 1];
        if (V.dist(last, p.r) > 0.0008) { p.trail.push(p.r); if (p.trail.length > 6000) p.trail.splice(0, 1000); }
        if (Math.abs(p.r.x) > 0.8 || Math.abs(p.r.y) > 0.8 || Math.abs(p.r.z) > 0.8) { p.gone = true; this.events.push({ name: 'left-the-bench', id: p.id, t: this.t + (T - left) }); break; } } }
    this.t += T; if (!this.ps.some((p) => !p.gone)) { this.ended = true; this.why = 'every particle left the bench'; } return alive && !this.ended; }
  // one step, symmetric in time: half a drift, Boris's kick (half E, the exact turn about B, half E) with the fields at the
  // middle, half a drift. Position and velocity stay at the same instant, so a circle's centre does not slip by half a step.
  static boris(p, B, E, h, f) { const half = V.add(p.r, V.mul(p.v, h / 2)); if (f) { B = f.B(half); E = f.E(half); }
    const k = p.q / p.m, vm = V.add(p.v, V.mul(E, k * h / 2)), t = V.mul(B, k * h / 2), t2 = V.dot(t, t), s = V.mul(t, 2 / (1 + t2)), vp = V.add(vm, V.cross(vm, t)), vplus = V.add(vm, V.cross(vp, s));
    p.v = V.add(vplus, V.mul(E, k * h / 2)); p.r = V.add(half, V.mul(p.v, h / 2)); }
  // the textbook numbers for a particle in the field where it is: radius, period, pitch (from v⊥ and v∥ to B)
  static orbit(q, m, v, B) { const b = V.len(B); if (!(b > 0) || !q) return null; const bh = V.mul(B, 1 / b), vpar = V.dot(v, bh), vperp = V.len(V.sub(v, V.mul(bh, vpar))), T = 2 * Math.PI * m / (Math.abs(q) * b);
    return { r: m * vperp / (Math.abs(q) * b), T, f: 1 / T, pitch: Math.abs(vpar) * T, vpar, vperp, sense: Math.sign(q) }; }
}
