// =====================================================================
// Float -- the buoyancy scene: a tank of liquid and up to three blocks.
// A block is a box (w × h × d) of a material (its density); it is either
// free (it floats, sinks to the bottom, or bobs if let go away from where it
// would float) or hangs from a spring scale, which reads the tension F_T,
// the "apparent weight" F_G − F_B.
//
//   F_B = ρ_liquid g V_sub        (Archimedes: the weight of the liquid pushed aside)
//   floating: V_sub / V = ρ_block / ρ_liquid
//
// The liquid's volume is fixed: whatever goes under pushes the level up
// (level() solves A_tank h − Σ V_sub(h) = V_liquid exactly, by bisection).
// The motion: m a = F_B − F_G + F_D, with F_D = −b v (a damping force that
// stands in for the water's drag, scaled by how much of the block is under),
// integrated with RK4 at 1/600 s. The water's own motion and the "added
// mass" of the water a block drags along are left out. The bottom of the
// tank stops a block dead; so does the string of a block on a scale (it can
// rise off it, the string going slack, but not sink below it).
//
// Setup: { W, H, D, fill, blocks: [{ id, mat, rho, w, h, d, x, y, hang }] }
// W, H, D: the tank's inside width, height and depth (m); fill: the depth of
// the liquid with no blocks in it; x: a block's centre, y: its bottom (m;
// null for "where it would rest"); hang: on a spring scale, whose string
// holds the block's bottom no lower than y.
// =====================================================================
class Float {
  static ZETA = 0.15;            // damping, as a fraction of critical, for a block bobbing at the surface
  static DT = 1 / 600;
  static LIMITS = { w: [0.02, 0.3], h: [0.02, 0.3], d: [0.02, 0.19], rho: [100, 22000], fill: [0.05, 0.6], x: [0, 1], y: [0, 1] };

  constructor(set, env) { this.set = set; this.env = env; this.t = 0; this.rec = []; this.ended = false; this.quiet = 0; this.events = [];
    this.bodies = set.blocks.map((el) => ({ id: el.id, el, y: 0, v: 0, held: false })); this.place(); this.record(); }
  get At() { return this.set.W * this.set.D; }
  get Vliq() { return this.At * this.set.fill; }
  get rho() { return this.env.rho; }
  static V(el) { return el.w * el.h * el.d; }
  static mass(el) { return el.rho * Float.V(el); }
  static a(el) { return el.w * el.d; }
  // the lowest the block can go: the floor, or (on a scale) the string
  sup(el) { return el.hang ? Math.max(0, el.y || 0) : 0; }
  body(id) { return this.bodies.find((b) => b.id === id); }

  // the level for the blocks at heights ys (an array lined up with this.bodies)
  level(ys) { const bs = this.bodies, f = (h) => { let V = this.At * h; for (let i = 0; i < bs.length; i++) { const el = bs[i].el; V -= Float.a(el) * clamp(h - ys[i], 0, el.h); } return V - this.Vliq; };
    let lo = 0, hi = this.set.fill + bs.reduce((s, b) => s + Float.V(b.el), 0) / (this.At * 0.05) + 1; for (let k = 0; k < 200 && hi - lo > 1e-15 * Math.max(1, hi); k++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; } return (lo + hi) / 2; }
  // the depth a free block floats at, if it can (null: it is too dense to float in this liquid)
  floatDepth(el) { const s = Float.mass(el) / (this.rho * Float.a(el)); return s < el.h - 1e-12 ? s : s <= el.h + 1e-12 ? el.h : null; }
  // where everything rests (free blocks with no start position, and every block on a scale), the others held where they are
  // (all: settle every block from where it is now, as at the end of a run, when they have all but stopped)
  place(all) { const bs = this.bodies, settle = bs.map((b) => all || b.el.hang || b.el.y == null);
    bs.forEach((b, i) => { b.v = 0; if (!all) b.y = settle[i] ? this.sup(b.el) : clamp(b.el.y, 0, this.set.H + 0.4); });
    for (let it = 0; it < 200; it++) { const ys = bs.map((b) => b.y), h = this.level(ys); let move = 0;
      bs.forEach((b, i) => { if (!settle[i]) return; const s = this.floatDepth(b.el), y = s == null ? this.sup(b.el) : Math.max(this.sup(b.el), h - s); move = Math.max(move, Math.abs(y - b.y)); b.y = y; });
      if (move < 1e-14) break; }
    this.h = this.level(bs.map((b) => b.y)); }

  // ---- the forces on one block, with the bodies where they are now ----
  // (b: its stiffness at the surface, ρ g a / (1 − a/A_tank), sets the damping)
  damping(el) { const k = this.rho * this.env.g * Float.a(el) / (1 - Float.a(el) / this.At); return 2 * Float.ZETA * Math.sqrt(k * Float.mass(el)); }
  forces(b, h) { const el = b.el, g = this.env.g, m = Float.mass(el), sub = clamp(h - b.y, 0, el.h), Vs = Float.a(el) * sub, FB = this.rho * g * Vs, FG = m * g, FD = -this.damping(el) * (sub / el.h) * b.v;
    const free = FB - FG + FD, onSup = b.y <= this.sup(el) + 1e-9 && b.v <= 1e-9 && free < 0 && !b.held, S = onSup ? -free : 0;
    return { FG, FB, FD, S, support: S > 0 ? (el.hang && this.sup(el) > 0 ? 'tension' : 'normal') : null, net: free + S, sub, Vsub: Vs, m }; }
  state(b) { const el = b.el, f = this.forces(b, this.h), s = this.floatDepth(el), top = b.y + el.h;
    const what = b.held ? 'held' : el.hang && f.support === 'tension' ? 'hanging' : f.support === 'normal' ? 'on the bottom' : Math.abs(b.v) > 1e-3 ? 'moving' : Math.abs(f.net) > 1e-6 * Math.max(1, f.FG) ? 'not in balance'
      : f.sub >= el.h - 1e-9 && top < this.h - 1e-9 ? 'floating (under)' : 'floating';
    return { ...f, what, floats: s != null, under: f.sub / el.h, above: 1 - f.sub / el.h }; }

  // ---- the motion ----
  accel(ys, vs) { const bs = this.bodies, h = this.level(ys), out = [];
    bs.forEach((b, i) => { if (b.held) { out.push(0); return; } const f = this.forces({ ...b, y: ys[i], v: vs[i] }, h); out.push(f.net / f.m); }); return out; }
  step(dt) { const bs = this.bodies, n = bs.length, y = bs.map((b) => b.y), v = bs.map((b) => b.v), add = (a, k, s) => a.map((x, i) => x + k[i] * s);
    const a1 = this.accel(y, v), y2 = add(y, v, dt / 2), v2 = add(v, a1, dt / 2), a2 = this.accel(y2, v2), y3 = add(y, v2, dt / 2), v3 = add(v, a2, dt / 2), a3 = this.accel(y3, v3), y4 = add(y, v3, dt), v4 = add(v, a3, dt), a4 = this.accel(y4, v4);
    for (let i = 0; i < n; i++) { const b = bs[i]; if (b.held) continue; b.y = y[i] + dt / 6 * (v[i] + 2 * v2[i] + 2 * v3[i] + v4[i]); b.v = v[i] + dt / 6 * (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i]);
      const lo = this.sup(b.el); if (b.y < lo) { if (b.v < -0.05) this.note('land', b.id); b.y = lo; if (b.v < 0) b.v = 0; } }
    this.t += dt; this.h = this.level(bs.map((b) => b.y)); }
  note(name, id) { if (!this.events.some((e) => e.name === name && e.id === id && this.t - e.t < 0.5)) this.events.push({ name, id, t: this.t }); }
  advance(T) { const n = Math.round(T / Float.DT); for (let i = 0; i < n && !this.ended; i++) { this.step(Float.DT); if (Math.round(this.t * 600) % 10 === 0) this.record(); this.checkEnd(); } }
  record() { this.rec.push({ t: this.t, h: this.h, b: this.bodies.map((b) => { const f = this.forces(b, this.h); return { y: b.y, v: b.v, FB: f.FB, FG: f.FG, S: f.S, FD: f.FD }; }) }); if (this.rec.length > 7200) this.rec.shift(); }
  // still for a whole second: the run is over
  checkEnd() { const still = this.bodies.every((b) => b.held || (Math.abs(b.v) < 2e-4 && Math.abs(this.forces(b, this.h).net) < 2e-3 * Math.max(1, this.forces(b, this.h).FG)));
    this.quiet = still ? this.quiet + Float.DT : 0; if (this.quiet >= 1 || this.t >= 90) { this.ended = true; if (this.quiet >= 1) this.place(true); this.note('settled', null); this.record(); } }

  // ---- the summary ----
  parts() { return this.bodies.map((b) => { const el = b.el; return { kind: 'block', id: el.id, material: el.mat, density: r6(el.rho), width: r6(el.w), height: r6(el.h), depth: r6(el.d), volume: r6(Float.V(el)), mass: r6(Float.mass(el)), x: r6(el.x), y: el.y == null ? null : r6(el.y), hanging: !!el.hang }; }); }
  derived() { const blocks = this.bodies.map((b) => { const s = this.state(b), forces = [{ kind: 'gravity', F: [0, r6(-s.FG)] }, { kind: 'buoyant', F: [0, r6(s.FB)] }];
      if (s.S > 0) forces.push({ kind: s.support, F: [0, r6(s.S)] }); if (Math.abs(s.FD) > 1e-6) forces.push({ kind: 'drag', F: [0, r6(s.FD)] });
      return { id: b.id, state: s.what, y: r6(b.y), vy: r6(b.v), submergedVolume: r6(s.Vsub), submergedFraction: r6(s.under), aboveFraction: r6(s.above), FG: r6(s.FG), FB: r6(s.FB), FT: r6(s.support === 'tension' ? s.S : 0), FN: r6(s.support === 'normal' ? s.S : 0), scaleReading: b.el.hang ? r6(s.support === 'tension' ? s.S : 0) : null, Fnet: r6(Math.abs(s.net) < 1e-9 * Math.max(1, s.FG) ? 0 : s.net), floatsInThisLiquid: s.floats, forces }; });
    return { blocks, level: r6(this.h), levelNoBlocks: r6(this.set.fill), levelRise: r6(this.h - this.set.fill), tankArea: r6(this.At) }; }
  bounds() { const hi = Math.max(this.set.H, ...this.bodies.map((b) => b.y + b.el.h)); return { x0: 0, x1: this.set.W, y0: 0, y1: hi + (this.bodies.some((b) => b.el.hang) ? 0.32 : 0.12) }; }
}
