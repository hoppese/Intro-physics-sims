// =====================================================================
// Gas -- "temperature is jiggling": N molecules of a gas in a box a few
// nanometres across, moving in three dimensions and bouncing elastically off
// the walls (an ideal gas: they never hit each other). The box is drawn face
// on; the depth is there in the physics.
//
//   mean kinetic energy per molecule  ⟨½ m v²⟩ = (3/2) k_B T
//   pressure                           p = N k_B T / V
//
// The speeds are drawn from the Maxwell–Boltzmann spread for T and then
// scaled so that this sample's mean kinetic energy is exactly (3/2) k_B T.
// The pressure on the walls is measured, as the walls feel it: every hit
// gives a wall 2 m |v⊥|, and the push of all the hits in the last 200 ps,
// over that time and the walls' area, is the measured pressure. It wanders
// about N k_B T / V and gets closer the longer and the more molecules.
// Changing T rescales every speed (a quick heat or cool); moving the right
// wall (the piston) keeps the speeds (the walls hold the temperature).
// Time runs 10¹¹ times slower on the screen: 1 s on screen is 10 ps.
//
// Setup: { gas: he | n2 | ar, N, T (K), Lx (m: the width, the piston's place), seed }
// =====================================================================
class Gas {
  static L = 20e-9;              // m: the box's height and depth
  static SLOW = 1e-11;           // physical seconds per second on screen
  static WINDOW = 200e-12;       // s: the measured pressure is averaged over this long
  static LIMITS = { N: [10, 200], T: [20, 1200], Lx: [8e-9, 40e-9] };

  constructor(set, env) { this.set = set; this.env = env; this.t = 0; this.rec = []; this.events = []; this.ended = false; this.hits = []; this.steps = 0; this.spawn(); this.record(); }
  get m() { return Data.gas(this.set.gas)[2] * 1e-3 / 6.02214e23; }
  get V() { return this.set.Lx * Gas.L * Gas.L; }
  get wallArea() { const L = Gas.L, X = this.set.Lx; return 2 * (X * L + X * L + L * L); }
  get theory() { return this.set.N * KB * this.set.T / this.V; }
  spawn() { const S = this.set, rnd = Rand(S.seed || 7), m = this.m, sd = Math.sqrt(KB * S.T / m), L = Gas.L; this.mol = [];
    for (let i = 0; i < S.N; i++) this.mol.push({ x: rnd() * S.Lx, y: rnd() * L, z: rnd() * L, vx: sd * Rand.normal(rnd), vy: sd * Rand.normal(rnd), vz: sd * Rand.normal(rnd) });
    const c = ['vx', 'vy', 'vz'].map((k) => this.mol.reduce((s, q) => s + q[k], 0) / S.N); for (const q of this.mol) { q.vx -= c[0]; q.vy -= c[1]; q.vz -= c[2]; }
    this.scaleTo(S.T); }
  // the sample's own mean kinetic energy, and its temperature
  get meanKE() { return this.mol.reduce((s, q) => s + 0.5 * this.m * (q.vx * q.vx + q.vy * q.vy + q.vz * q.vz), 0) / this.mol.length; }
  scaleTo(T) { const k = Math.sqrt(1.5 * KB * T / this.meanKE); for (const q of this.mol) { q.vx *= k; q.vy *= k; q.vz *= k; } }
  get vrms() { return Math.sqrt(3 * KB * this.set.T / this.m); }
  // live changes: they do not start the run again
  setT(T) { this.set.T = T; this.scaleTo(T); this.hits = []; this.since = this.t; }
  setLx(X) { this.set.Lx = X; for (const q of this.mol) if (q.x > X) { q.x = X - (q.x - X) % X; if (q.vx > 0) q.vx = -q.vx; } this.hits = []; this.since = this.t; }

  // ---- the motion (dt in physical seconds) ----
  step(dt) { const S = this.set, m = this.m, L = Gas.L, X = S.Lx; let J = 0;
    for (const q of this.mol) { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.x < 0) { q.x = -q.x; q.vx = -q.vx; J += 2 * m * q.vx; } else if (q.x > X) { q.x = 2 * X - q.x; q.vx = -q.vx; J -= 2 * m * q.vx; }
      if (q.y < 0) { q.y = -q.y; q.vy = -q.vy; J += 2 * m * q.vy; } else if (q.y > L) { q.y = 2 * L - q.y; q.vy = -q.vy; J -= 2 * m * q.vy; }
      if (q.z < 0) { q.z = -q.z; q.vz = -q.vz; J += 2 * m * q.vz; } else if (q.z > L) { q.z = 2 * L - q.z; q.vz = -q.vz; J -= 2 * m * q.vz; } }
    this.t += dt; this.hits.push([this.t, J]); while (this.hits.length && this.hits[0][0] < this.t - Gas.WINDOW) this.hits.shift(); }
  // the pressure the walls have felt over the window (or since the last change, if that is shorter)
  get measured() { const span = Math.min(Gas.WINDOW, this.t - (this.since || 0)); if (span < 5e-12) return null; return this.hits.reduce((s, h) => s + h[1], 0) / (this.wallArea * span); }
  // (T split into equal steps of at most 0.05 ps, so the clock runs at exactly 1 s on screen = 10 ps; rounding to whole 0.05 ps steps ran it 10% slow)
  advance(T) { const n = Math.max(1, Math.ceil(T / 0.05e-12 - 1e-9)), dt = T / n; for (let i = 0; i < n; i++) { this.step(dt); if (++this.steps % 20 === 0) this.record(); } }
  record() { this.rec.push({ t: this.t, p: this.measured, th: this.theory }); if (this.rec.length > 6000) this.rec.shift(); }

  // the speeds, for the histogram, and the Maxwell–Boltzmann spread they come from
  speeds() { return this.mol.map((q) => Math.hypot(q.vx, q.vy, q.vz)); }
  mb(v) { const m = this.m, kT = KB * this.set.T, a = m / (2 * Math.PI * kT); return 4 * Math.PI * Math.pow(a, 1.5) * v * v * Math.exp(-m * v * v / (2 * kT)); }

  parts() { const S = this.set; return [{ kind: 'gas', id: 'gas', gas: S.gas, N: S.N, T: r6(S.T), width: r6(S.Lx), height: r6(Gas.L), depth: r6(Gas.L), volume: r6(this.V), moleculeMass: r6(this.m) }]; }
  derived() { const p = this.measured; return { meanKE: r6(this.meanKE), meanKETheory: r6(1.5 * KB * this.set.T), vrms: r6(this.vrms), pressureTheory: r6(this.theory), pressureMeasured: p == null ? null : r6(p), pressureTheoryAtm: r6(this.theory / ATM) }; }
  bounds() { return { x0: 0, x1: Gas.LIMITS.Lx[1], y0: 0, y1: Gas.L }; }
}
