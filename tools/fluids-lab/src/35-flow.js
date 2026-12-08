// =====================================================================
// Flow -- ideal (steady, frictionless, incompressible) flow, in one of three
// set-ups, the course's "Bernoulli in three places":
//
// pipe   a round pipe of a few sections, each with its own diameter and
//        height, joined by short smooth tapers. The flow rate Q and the
//        inlet pressure p₁ are set; everywhere along it
//          v = Q / A                          (continuity: A v is the same everywhere)
//          p + ½ ρ v² + ρ g y = the same      (Bernoulli, y the centre line's height)
//        Gauges read p and v where they are put; tracer dots ride the flow.
// leak   a tank on a stand with holes in its side (Torricelli): a hole a
//        depth h below the surface squirts at v = √(2 g h), level, and lands
//        R = v √(2 Y / g) out, Y the hole's height above the ground. Left to
//        drain, the level falls as dh/dt = −Σ a v / A_tank (RK4 at 1/240 s;
//        one hole has the exact √h(t) = √h₀ − (a/A)√(g/2) t to test against).
// roof   wind over a roof: still air inside at p₀, air moving at v above at
//        p₀ − ½ ρ_air v², so a net lift ½ ρ_air v² A, against the roof's F_G.
//
// Setup: { kind, pipe: { Q, p1, L, sections: [{ id, d, y }], gauges: [{ id, x }] },
//          leak: { W, D, H, stand, h, keep, holes: [{ id, y, d }] }, roof: { v, A, m } }
// (all SI: m³/s, Pa absolute, m, kg; L is each section's length)
// =====================================================================
class Flow {
  static TAPER = 0.14;           // m, half the length of the smooth join between two sections
  static VAPOR = 2300;           // Pa: below this (absolute) water boils at room temperature
  static LIMITS = { Q: [0, 0.12], p1: [20000, 400000], d: [0.04, 0.4], y: [0, 2.5], gx: [0, 1], h: [0.05, 2], hy: [0.01, 2], hd: [0.004, 0.04], stand: [0, 2], H: [0.3, 2], v: [0, 60], A: [10, 300], m: [200, 20000] };

  constructor(set, env) { this.set = set; this.env = env; this.t = 0; this.rec = []; this.ended = false; this.events = [];
    this.level = set.kind === 'leak' ? set.leak.h : 0; this.seed(); this.record(); }
  get kind() { return this.set.kind; }
  get pipe() { return this.set.pipe; }
  get rho() { return this.kind === 'roof' ? AIR : this.env.rho; }

  // ---- the pipe's shape: diameter and centre-line height along it ----
  get length() { return this.pipe.sections.length * this.pipe.L; }
  shape(x) { const S = this.pipe.sections, L = this.pipe.L, T = Flow.TAPER, i = clamp(Math.floor(x / L), 0, S.length - 1);
    let d = S[i].d, y = S[i].y; const blend = (k) => { const xb = k * L, u = clamp((x - xb + T) / (2 * T), 0, 1), s = u * u * (3 - 2 * u), a = S[k - 1], b = S[k]; d = a.d + (b.d - a.d) * s; y = a.y + (b.y - a.y) * s; };
    if (i > 0 && x < i * L + T) blend(i); else if (i < S.length - 1 && x > (i + 1) * L - T) blend(i + 1); return { d, y, A: Math.PI * d * d / 4 }; }
  // speed, pressure and the three Bernoulli terms at x along the pipe
  point(x) { const P = this.pipe, g = this.env.g, rho = this.rho, s = this.shape(x), s1 = this.shape(0), v = P.Q / s.A, v1 = P.Q / s1.A;
    const p = P.p1 + 0.5 * rho * (v1 * v1 - v * v) + rho * g * (s1.y - s.y); return { x, ...s, v, p, gauge: p - this.env.p0, ke: 0.5 * rho * v * v, pe: rho * g * s.y, total: p + 0.5 * rho * v * v + rho * g * s.y }; }
  // the lowest pressure anywhere in the pipe (cavitation below the vapour pressure; nothing can go below zero)
  lowest() { let lo = null; const n = 240; for (let k = 0; k <= n; k++) { const q = this.point(this.length * k / n); if (!lo || q.p < lo.p) lo = q; } return lo; }

  // ---- tracer dots, spread evenly through the liquid's volume (so equally many per length as A) ----
  seed() { const rnd = Rand(17), n = 150; this.dots = [];
    if (this.kind === 'pipe') { const N = 300, cum = [0]; for (let k = 1; k <= N; k++) cum.push(cum[k - 1] + this.shape(this.length * (k - 0.5) / N).A);
      for (let i = 0; i < n; i++) { const u = (i + rnd()) / n * cum[N]; let k = 1; while (k < N && cum[k] < u) k++; this.dots.push({ x: this.length * (k - 1 + (u - cum[k - 1]) / (cum[k] - cum[k - 1] || 1)) / N, f: (rnd() - 0.5) * 0.86 }); } }
    else if (this.kind === 'roof') for (let i = 0; i < 70; i++) this.dots.push({ x: rnd(), f: rnd() });
    else for (let i = 0; i < 60; i++) this.dots.push({ x: rnd(), f: rnd() }); }

  // ---- the leaky tank ----
  get tankA() { return this.set.leak.W * this.set.leak.D; }
  hole(hl, h) { const L = this.set.leak, g = this.env.g, depth = Math.max(0, (h == null ? this.level : h) - hl.y), v = Math.sqrt(2 * g * depth), Y = L.stand + hl.y, a = Math.PI * hl.d * hl.d / 4;
    return { depth, v, Y, a, Q: a * v, R: v * Math.sqrt(2 * Y / g), t: Math.sqrt(2 * Y / g) }; }
  dhdt(h) { if (this.set.leak.keep) return 0; let q = 0; for (const hl of this.set.leak.holes) q += this.hole(hl, h).Q; return -q / this.tankA; }

  // ---- the roof ----
  roof() { const R = this.set.roof, g = this.env.g, dp = 0.5 * AIR * R.v * R.v, F = dp * R.A, FG = R.m * g; return { dp, F, FG, lifts: F > FG, pIn: this.env.p0, pOut: this.env.p0 - dp, vMin: Math.sqrt(2 * FG / (AIR * R.A)) }; }

  // ---- the clock ----
  advance(T) { const dt = 1 / 240, n = Math.max(1, Math.round(T / dt)); for (let i = 0; i < n && !this.ended; i++) this.step(dt); }   // (a drained tank stops: no second 'drained')
  step(dt) { this.t += dt;
    if (this.kind === 'pipe') { const Lt = this.length; for (const q of this.dots) { const v1 = this.pipe.Q / this.shape(q.x).A, xm = q.x + v1 * dt / 2; q.x += this.pipe.Q / this.shape(Math.min(Lt, xm)).A * dt; if (q.x > Lt) q.x -= Lt; } }
    else if (this.kind === 'roof') { const v = this.set.roof.v; for (const q of this.dots) { q.x += v * dt / 24; if (q.x > 1) q.x -= 1; } }
    else if (this.kind === 'leak') { const h = this.level, k1 = this.dhdt(h), k2 = this.dhdt(h + k1 * dt / 2), k3 = this.dhdt(h + k2 * dt / 2), k4 = this.dhdt(h + k3 * dt);
      const wet = (hl) => this.hole(hl).depth > 1e-9, was = this.set.leak.holes.filter(wet).length; this.level = h + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4);
      if (this.set.leak.holes.length) { const lowest = Math.min(...this.set.leak.holes.map((hl) => hl.y)); if (this.level < lowest) this.level = lowest; }   // (a tank with no holes yet keeps its level)
      const now = this.set.leak.holes.filter(wet).length; if (now < was) this.events.push({ name: now ? 'hole-dry' : 'drained', t: this.t });
      for (const q of this.dots) { q.x += dt * 1.3; if (q.x > 1) q.x -= 1; }
      if (!this.set.leak.keep && (!now || this.t > 900)) this.ended = true; }
    if (Math.round(this.t * 240) % 4 === 0) this.record(); }
  record() { if (this.kind !== 'leak') return; const hs = this.set.leak.holes.map((hl) => this.hole(hl)); this.rec.push({ t: this.t, h: this.level, v: hs.map((x) => x.v), R: hs.map((x) => x.R) }); if (this.rec.length > 40000) this.rec.shift(); }

  // ---- the summary ----
  parts() { const S = this.set;
    if (this.kind === 'pipe') return [{ kind: 'pipe', id: 'pipe', flowRate: r6(S.pipe.Q), inletPressure: r6(S.pipe.p1), sectionLength: r6(S.pipe.L) }, ...S.pipe.sections.map((s) => ({ kind: 'section', id: s.id, diameter: r6(s.d), area: r6(Math.PI * s.d * s.d / 4), height: r6(s.y) })),
      ...S.pipe.gauges.map((q) => ({ kind: 'gauge', id: q.id, x: r6(q.x) }))];
    if (this.kind === 'leak') { const L = S.leak; return [{ kind: 'tank', id: 'tank', width: r6(L.W), depth: r6(L.D), height: r6(L.H), stand: r6(L.stand), startLevel: r6(L.h), keptFull: !!L.keep }, ...L.holes.map((hl) => ({ kind: 'hole', id: hl.id, y: r6(hl.y), diameter: r6(hl.d) }))]; }
    return [{ kind: 'roof', id: 'roof', windSpeed: r6(S.roof.v), area: r6(S.roof.A), mass: r6(S.roof.m) }]; }
  derived() { const S = this.set;
    if (this.kind === 'pipe') { const P = S.pipe, sec = P.sections.map((s, i) => { const q = this.point((i + 0.5) * P.L); return { id: s.id, v: r6(q.v), p: r6(q.p), gauge: r6(q.gauge), Av: r6(q.A * q.v) }; }), lo = this.lowest();
      return { sections: sec, gauges: P.gauges.map((gq) => { const q = this.point(gq.x); return { id: gq.id, x: r6(gq.x), v: r6(q.v), p: r6(q.p), gauge: r6(q.gauge), height: r6(q.y), diameter: r6(q.d), bernoulli: r6(q.total) }; }),
        bernoulli: r6(this.point(0).total), lowestPressure: r6(lo.p), lowestAt: r6(lo.x), boils: lo.p < Flow.VAPOR, impossible: lo.p < 0 }; }
    if (this.kind === 'leak') return { level: r6(this.level), holes: S.leak.holes.map((hl) => { const q = this.hole(hl); return { id: hl.id, depth: r6(q.depth), v: r6(q.v), heightAboveGround: r6(q.Y), range: r6(q.R), flow: r6(q.Q) }; }) };
    const R = this.roof(); return { pressureDifference: r6(R.dp), lift: r6(R.F), FG: r6(R.FG), lifts: R.lifts, speedToLift: r6(R.vMin) }; }
  bounds() { const S = this.set;
    if (this.kind === 'pipe') { let y0 = Infinity, y1 = -Infinity; for (let k = 0; k <= 60; k++) { const s = this.shape(this.length * k / 60); y0 = Math.min(y0, s.y - s.d / 2); y1 = Math.max(y1, s.y + s.d / 2); } return { x0: 0, x1: this.length, y0: Math.min(0, y0), y1: y1 + 0.55 }; }
    if (this.kind === 'leak') { const L = S.leak, R = Math.max(0.3, ...L.holes.map((hl) => this.hole(hl, L.h).R)); return { x0: -0.1, x1: L.W + R + 0.25, y0: 0, y1: L.stand + L.H + 0.08 }; }
    return { x0: -1, x1: 13, y0: 0, y1: 7.5 }; }
}
