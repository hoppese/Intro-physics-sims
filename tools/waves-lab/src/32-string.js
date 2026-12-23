// =====================================================================
// StringSim -- a stretched string, solved on a grid.
//
// The wave equation μ ∂²y/∂t² = F_T ∂²y/∂x² (+ an optional light damping
// −β ∂y/∂t) by the leapfrog (central difference) scheme on N cells, with the
// time step dt = dx / v_max. On the faster string that is the "magic" step
// (Courant number 1) where the scheme is exact for waves travelling either
// way, so the wave speed is √(F_T/μ) to rounding; a slower second string
// (a junction) has Courant number √(μ₁/μ₂) < 1, stable with a little
// dispersion. Leapfrog is stable for Courant number ≤ 1 (tested).
//
// Ends: fixed (y = 0), free (a ring sliding on a smooth pole: ∂y/∂x = 0, by a
// ghost point), absorbing (Mur's condition: whatever arrives leaves, as if the
// string went on for ever), or driven (a hand, an oscillator, a pulse maker:
// y(0, t) = s(t); a driven end holds the string, so what comes back to it
// reflects as from a fixed end).
//
// The equation is linear, so each source is solved on its own "channel" (the
// left end's wave, the right end's wave, the starting shape) and the string is
// their sum: superposition is built in and the parts can be drawn faintly.
// The hand drives the end 0.05 s behind the pointer (so its path between two
// frames is known and a replay is exact). Snapshots every 0.25 s let the clock go back (seek) and come forward again
// exactly; a hand's path is recorded, so it replays too.
// =====================================================================
class StringSim {
  static LAG = 0.05; static SNAP = 0.25; static REC = 1 / 240; static HISTORY = 120; static BUDGET = 40000;
  constructor(setup) { const s = setup.string; this.s = s; this.L = s.L; this.FT = s.FT;
    this.v1 = Math.sqrt(s.FT / s.mu); this.v2 = s.mu2 > 0 ? Math.sqrt(s.FT / s.mu2) : this.v1; this.junction = s.mu2 > 0 ? s.xj * s.L : null;
    const vmax = Math.max(this.v1, this.v2); this.N = clamp(Math.floor(StringSim.BUDGET * s.L / vmax), 60, 400); const N = this.N;
    this.dx = s.L / N; this.dt = this.dx / vmax; this.x = new Float64Array(N + 1); this.C2 = new Float64Array(N + 1);
    for (let i = 0; i <= N; i++) { const x = i * this.dx; this.x[i] = x; let mu = s.mu; if (this.junction != null) { const d = x - this.junction; mu = Math.abs(d) < this.dx / 2 ? (s.mu + s.mu2) / 2 : d > 0 ? s.mu2 : s.mu; } this.C2[i] = s.FT * this.dt * this.dt / (mu * this.dx * this.dx); }
    // the channels: one per source of waves
    this.ch = []; const add = (name) => { const c = { name, y: new Float64Array(N + 1), yo: new Float64Array(N + 1) }; this.ch.push(c); return c; };
    if (s.left.kind !== 'fixed') add('left'); if (s.right.kind === 'pulse') add('right');
    if (s.start.n > 0) { const c = add('start'), k = this.modeK(s.start.n); for (let i = 0; i <= N; i++) c.y[i] = s.start.A * Math.sin(k * this.x[i]);
      if (s.right.kind === 'absorb') c.y[N] = c.y[N]; // (an absorbing end lets the shape run out)
      for (let i = 1; i < N; i++) c.yo[i] = c.y[i] + 0.5 * this.C2[i] * (c.y[i + 1] - 2 * c.y[i] + c.y[i - 1]); c.yo[0] = c.y[0]; c.yo[N] = c.y[N]; c.half = true; }
    this.n = 0; this.hand = [[0, 0]]; this.handY = 0; this.snaps = []; this.rec = { t: [], y: [], parts: [] }; this.env = new Float64Array(N + 1); this.recAt = 0; this.snap(); this.record(); this.events = []; }
  get t() { return this.n * this.dt; }
  get ended() { return false; }
  // the wave number of the starting shape's mode n (fixed at x = 0; fixed or free at x = L)
  modeK(n) { return this.s.right.kind === 'free' ? (2 * n - 1) * Math.PI / (2 * this.L) : n * Math.PI / this.L; }
  // what each driven end does at time t
  srcLeft(t) { const e = this.s.left; if (e.kind === 'sine') return t > 0 ? e.A * Math.sin(TAU * e.f * t) : 0; if (e.kind === 'pulse') return t > 0 && t < e.w ? e.A * Math.pow(Math.sin(Math.PI * t / e.w), 2) : 0;
    if (e.kind === 'hand') { const h = this.hand; t -= StringSim.LAG; let i = h.length - 1; if (t >= h[i][0]) return h[i][1]; while (i > 0 && h[i - 1][0] > t) i--; const a = h[Math.max(0, i - 1)], b = h[i]; if (b[0] <= a[0]) return b[1]; const u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * u; } return 0; }
  srcRight(t) { const e = this.s.right, u = t - e.delay; return e.kind === 'pulse' && u > 0 && u < e.w ? e.A * Math.pow(Math.sin(Math.PI * u / e.w), 2) : 0; }
  // one time step for every channel
  step() { const N = this.N, C2 = this.C2, damp = this.s.damp * this.dt / 2, a = 1 / (1 + damp), b = 1 - damp, tn = (this.n + 1) * this.dt, rk = this.s.right.kind, lk = this.s.left.kind;
    for (const c of this.ch) { const y = c.y, yo = c.yo;
      // (the starting shape's first step is half a step: it starts at rest)
      if (c.half) { c.half = false; const t = yo; c.yo = y; c.y = t; this.ends(c, tn); continue; }
      const yn = yo; // reuse the old array for the new values
      for (let i = 1; i < N; i++) yn[i] = (2 * y[i] - b * yo[i] + C2[i] * (y[i + 1] - 2 * y[i] + y[i - 1])) * a;
      if (rk === 'free') yn[N] = (2 * y[N] - b * yo[N] + 2 * C2[N] * (y[N - 1] - y[N])) * a;
      else if (rk === 'absorb') { const q = Math.sqrt(C2[N]); yn[N] = y[N - 1] + (q - 1) / (q + 1) * (yn[N - 1] - y[N]); }
      c.yo = y; c.y = yn; this.ends(c, tn); }
    this.n++; }
  ends(c, t) { const N = this.N, rk = this.s.right.kind; c.y[0] = c.name === 'left' ? this.srcLeft(t) : 0; if (rk === 'fixed' || rk === 'pulse') c.y[N] = c.name === 'right' ? this.srcRight(t) : 0; }
  advance(dt) { this.tt = (this.tt == null ? this.t : this.tt) + dt; const to = Math.round(this.tt / this.dt); while (this.n < to) { this.step(); if (this.n % Math.round(StringSim.SNAP / this.dt) === 0) this.snap(); if (this.t >= this.recAt + StringSim.REC - 1e-12) this.record(); } }
  snap() { this.snaps.push({ n: this.n, ch: this.ch.map((c) => ({ y: Float64Array.from(c.y), yo: Float64Array.from(c.yo), half: !!c.half })) }); const keep = Math.round(StringSim.HISTORY / StringSim.SNAP); if (this.snaps.length > keep) this.snaps.shift(); }
  record() { const t = this.t, R = this.rec, m = this.markerIndex(); R.t.push(t); R.y.push(this.y(m)); R.parts.push(this.ch.map((c) => c.y[m])); this.recAt = t;
    const tau = this.tau, k = Math.exp(-StringSim.REC / tau), N = this.N; for (let i = 0; i <= N; i++) this.env[i] = Math.max(Math.abs(this.y(i)), this.env[i] * k);
    if (R.t.length > StringSim.HISTORY / StringSim.REC) { R.t.shift(); R.y.shift(); R.parts.shift(); } }
  markerIndex() { return clamp(Math.round(this.s.marker / this.dx), 0, this.N); }
  // back (or on) to time t: restore the last snapshot before it and run on
  seek(t) { this.tt = Math.max(0, t); const n = Math.round(Math.max(0, t) / this.dt), back = Math.round(this.tau / this.dt); let s = null; for (const q of this.snaps) if (q.n <= Math.max(0, n - back) || (!s && q.n <= n)) s = q; if (!s) return false;
    this.n = s.n; this.ch.forEach((c, i) => { c.y = Float64Array.from(s.ch[i].y); c.yo = Float64Array.from(s.ch[i].yo); c.half = s.ch[i].half; });
    // (run on to t, rebuilding the envelope on the way so the nodes are still marked)
    this.env.fill(0); const every = Math.max(1, Math.round(StringSim.REC / this.dt)), k = Math.exp(-every * this.dt / this.tau), N = this.N;
    while (this.n < n) { this.step(); if (this.n % every === 0 || this.n === n) for (let i = 0; i <= N; i++) this.env[i] = Math.max(Math.abs(this.y(i)), this.env[i] * k); } return true; }
  // the pink dot moved along the string to x: the same run, its graph drawn again for the new place (a replay of the last
  // half minute up to the furthest time reached; the clock stays where it is)
  setMarker(x, reached) { const tt = this.tt == null ? this.t : this.tt, end = Math.round(Math.max(reached || 0, tt) / this.dt), from = end - Math.round(30 / this.dt); this.s = { ...this.s, marker: x };
    let s = this.snaps[0]; for (const q of this.snaps) if (q.n <= from) s = q; if (!s) return; this.n = s.n; this.ch.forEach((c, i) => { c.y = Float64Array.from(s.ch[i].y); c.yo = Float64Array.from(s.ch[i].yo); c.half = s.ch[i].half; });
    this.rec = { t: [], y: [], parts: [] }; this.record(); while (this.n < end) { this.step(); if (this.t >= this.recAt + StringSim.REC - 1e-12) this.record(); } this.seek(tt); }
  get tau() { return Math.max(0.6, this.s.left.kind === 'sine' ? 2.5 / this.s.left.f : 0.6); }
  // after a seek, running on forgets what came after
  truncate() { const t = this.t; this.snaps = this.snaps.filter((q) => q.n <= this.n); const R = this.rec; while (R.t.length && R.t[R.t.length - 1] > t + 1e-12) { R.t.pop(); R.y.pop(); R.parts.pop(); } this.recAt = R.t.length ? R.t[R.t.length - 1] : 0; this.hand = this.hand.filter((h) => h[0] <= t + 1e-12); if (!this.hand.length) this.hand = [[0, 0]]; }
  // the hand at the left end: where it is now (sim time)
  moveHand(y) { this.handY = clamp(y, -0.25, 0.25); const t = this.t, h = this.hand; if (h.length && Math.abs(h[h.length - 1][0] - t) < 1e-9) h[h.length - 1][1] = this.handY; else h.push([t, this.handY]); }
  y(i) { let s = 0; for (const c of this.ch) s += c.y[i]; return s; }
  yAt(x) { const u = clamp(x / this.dx, 0, this.N), i = Math.min(this.N - 1, Math.floor(u)), f = u - i; return this.y(i) * (1 - f) + this.y(i + 1) * f; }
  // a standing wave, read off the envelope (the largest |y| at each point over the last few periods)
  pattern() { const E = this.env, N = this.N; let big = 0; for (let i = 0; i <= N; i++) big = Math.max(big, E[i]); const none = { standing: false, n: 0, nodes: [], antinodes: [] }; if (big < 2e-3) return none;
    const ant = [], nod = []; for (let i = 1; i < N; i++) { if (E[i] >= E[i - 1] && E[i] > E[i + 1] && E[i] > 0.6 * big) ant.push(this.x[i]); if (E[i] <= E[i - 1] && E[i] < E[i + 1] && E[i] < 0.2 * big) nod.push(this.x[i]); }
    const rk = this.s.right.kind, endFree = rk === 'free'; if (E[N] > 0.6 * big && endFree) ant.push(this.L); if (E[0] < 0.25 * big) nod.unshift(0); if (!endFree && rk !== 'absorb') nod.push(this.L);
    // (a standing wave: no dip that is not a node, and every hump nearly as big as the biggest)
    let dips = 0; for (let i = 1; i < N; i++) if (E[i] < E[i - 1] && E[i] <= E[i + 1] && E[i] >= 0.2 * big) dips++;
    // (and the driven or fixed left end is a node: off resonance the string's swing is no bigger than the driver's)
    if (!ant.length || dips || rk === 'absorb' || this.junction != null || E[0] >= 0.25 * big) return { ...none, nodes: nod, antinodes: ant };
    return { standing: true, n: endFree ? 2 * ant.length - 1 : ant.length, nodes: nod, antinodes: ant }; }
  // the harmonics a student would compute for this string (none for an absorbing end or a junction)
  harmonics(k) { const rk = this.s.right.kind, v = this.v1, L = this.L, out = []; if (this.junction != null || rk === 'absorb') return out;
    for (let n = 1; n <= (k || 6); n++) out.push(rk === 'free' ? { n: 2 * n - 1, f: (2 * n - 1) * v / (4 * L), lambda: 4 * L / (2 * n - 1) } : { n, f: n * v / (2 * L), lambda: 2 * L / n }); return out; }
  // reflection and transmission at the junction (displacement amplitudes)
  get junctionRT() { if (this.junction == null) return null; const a = Math.sqrt(this.s.mu), b = Math.sqrt(this.s.mu2); return { R: (a - b) / (a + b), T: 2 * a / (a + b) }; }
}
