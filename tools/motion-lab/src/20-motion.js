// =====================================================================
// The motion itself, exactly:
//   Motion   piecewise-constant acceleration from x0, v0. A piece lasts d seconds
//            at acceleration a; it may also start at a new velocity v (a jump, which
//            is what an x–t graph with a corner means). Past its end it holds still
//            at its last position (an x–t target ends; a program ends).
//   Kin      the constant-acceleration formulas
//   Car      a car: constant acceleration, but a braking car stops and stays stopped
//   meet     when and where two cars are at the same place
//   TARGETS  the graphs to match (x–t or v–t), easiest first
//   score    how closely a run (or a sketch) follows a target, 0–100 %
//   Driver   the cart a student moves: dragged (position), the throttle (velocity) or the pedal (acceleration)
// =====================================================================
const Kin = {
  at: (x0, v0, a, t) => ({ x: x0 + v0 * t + 0.5 * a * t * t, v: v0 + a * t, a }),
};

class Motion {
  constructor(x0, v0, pieces) { this.x0 = x0; this.v0 = v0; this.pieces = (pieces || []).map((p) => ({ ...p })); this.build(); }
  build() { let t = 0, x = this.x0, v = this.v0; this.knots = [];
    for (const p of this.pieces) { if (p.v != null) v = p.v; this.knots.push({ t, x, v, a: p.a, d: p.d }); x += v * p.d + 0.5 * p.a * p.d * p.d; v += p.a * p.d; t += p.d; }
    this.T = t; this.end = { x, v }; }
  // the piece in force at t (the later one at a boundary)
  piece(t) { const K = this.knots; let k = K[0]; for (const q of K) if (q.t <= t + 1e-12) k = q; return k; }
  at(t) { const K = this.knots; if (!K.length) return { x: this.x0, v: this.v0, a: 0 };
    if (t >= this.T) { const last = K[K.length - 1]; return t > this.T + 1e-12 && this.hold ? { x: this.end.x, v: 0, a: 0 } : { x: this.end.x, v: this.end.v, a: last.a }; }
    const k = this.piece(Math.max(0, t)), s = Math.max(0, t) - k.t; return Kin.at(k.x, k.v, k.a, s); }
  // the times where the velocity jumps (corners in x–t)
  get jumps() { const J = []; let v = this.v0; for (const k of this.knots) { if (Math.abs(k.v - v) > 1e-9) J.push(k.t); v = k.v + k.a * k.d; } return J; }
}

// ---- a car: it keeps its acceleration, except that a braking car (aₓ opposite to vₓ) slows to rest at t = −v0x/ax and then
// stays put: nothing pushes it backward. A car starting from rest with aₓ ≠ 0 speeds up (an engine pushes it). ----
const Car = {
  stop(c) { return c.v0 * c.a < 0 ? -c.v0 / c.a : Infinity; },                    // when it comes to rest (∞: never)
  stopX(c) { const t = Car.stop(c); return isFinite(t) ? c.x0 + c.v0 * t + 0.5 * c.a * t * t : NaN; },
  motion(c, T) { const ts = Car.stop(c); return isFinite(ts) && ts < T ? new Motion(c.x0, c.v0, [{ a: c.a, d: ts }, { a: 0, d: T - ts, v: 0 }]) : new Motion(c.x0, c.v0, [{ a: c.a, d: T }]); },
  // its position as a polynomial in t, x0 + v0 t + ½ a t², on each stretch of time: moving, then (if it stops) at rest
  phases(c) { const ts = Car.stop(c); return isFinite(ts) ? [{ t0: 0, t1: ts, x0: c.x0, v0: c.v0, a: c.a }, { t0: ts, t1: Infinity, x0: Car.stopX(c), v0: 0, a: 0, rest: true }] : [{ t0: 0, t1: Infinity, x0: c.x0, v0: c.v0, a: c.a }]; },
};

// When are two cars (each { x0, v0, a }) at the same place? On each stretch of time where neither car starts or stops,
// both positions are polynomials in t, so x_A = x_B is ½(aA − aB)t² + (vA − vB)t + (xA − xB) = 0 with that stretch's
// coefficients (a stopped car has x = x_stop, v = a = 0). Gives the meetings (up to tmax, and any later one too), whether
// they only touch (a tangent), the equation used for each (`eqs`), and, if they never meet, the closest they come.
function meet(A, B, tmax) { const eps = 1e-9, cuts = [0, Car.stop(A), Car.stop(B)].filter((t) => isFinite(t)).sort((a, b) => a - b).concat([Infinity]);
  const at = (P, t) => P.find((q) => t >= q.t0 - 1e-12 && t < q.t1) || P[P.length - 1], PA = Car.phases(A), PB = Car.phases(B);
  let ts = [], always = false, tangent = false, together = null; const eqs = [];
  for (let k = 0; k + 1 < cuts.length; k++) { const t0 = cuts[k], t1 = cuts[k + 1]; if (t1 - t0 < 1e-12) continue; const mid = isFinite(t1) ? (t0 + t1) / 2 : t0 + 1;
    const a = at(PA, mid), b = at(PB, mid), p = 0.5 * (a.a - b.a), q = a.v0 - b.v0, r = a.x0 - b.x0, eq = { t0, t1, p, q, r, restA: !!a.rest, restB: !!b.rest, roots: [] };
    let rs = [];
    if (Math.abs(p) < eps) { if (Math.abs(q) < eps) { if (Math.abs(r) < eps) { if (t0 === 0 && !isFinite(t1)) always = true; else if (together == null) { together = t0; rs = [t0]; } } } else rs = [-r / q]; }
    else { const D = q * q - 4 * p * r, sc = Math.max(1, q * q, Math.abs(4 * p * r));
      if (Math.abs(D) <= 1e-12 * sc) { rs = [-q / (2 * p)]; eq.tangent = true; }
      else if (D > 0) { const sq = Math.sqrt(D), kk = -0.5 * (q + Math.sign(q || 1) * sq); rs = [kk / p, r / kk].sort((x, y) => x - y); } }
    rs = rs.filter((t) => t >= t0 - 1e-9 && t <= t1 + 1e-9 && t >= -1e-9).map((t) => Math.max(0, t));
    for (const t of rs) if (!ts.some((u) => Math.abs(u - t) < 1e-7)) { ts.push(t); eq.roots.push(t); if (eq.tangent) tangent = true; }
    eqs.push(eq); }
  ts.sort((x, y) => x - y); const posA = (t) => { const q = at(PA, t), s = t - 0; return q.x0 + q.v0 * s + 0.5 * q.a * s * s; };
  // (the polynomials are in t from 0, so a stopped car's phase is x0 = x_stop with v0 = a = 0)
  const xs = ts.map((t) => posA(t));
  let closest = null; const gap = (t) => { const a = at(PA, t), b = at(PB, t); return Math.abs((a.x0 - b.x0) + (a.v0 - b.v0) * t + 0.5 * (a.a - b.a) * t * t); };
  if (!ts.length && !always) { const cand = [0, tmax]; for (const e of eqs) { if (e.t0 <= tmax) cand.push(e.t0); if (Math.abs(e.p) > eps) { const tv = -e.q / (2 * e.p); if (tv > e.t0 && tv < e.t1 && tv <= tmax) cand.push(tv); } }
    closest = cand.map((t) => ({ t, gap: gap(t) })).reduce((a, b) => (b.gap < a.gap - 1e-12 ? b : a)); }
  const e0 = eqs[0]; return { times: ts, xs, inside: ts.filter((t) => t <= tmax + 1e-9).length, tangent, always, together, closest, eqs, p: e0.p, q: e0.q, r: e0.r, stopA: Car.stop(A), stopB: Car.stop(B) }; }

// ---- the graphs to match. kind: which graph is the target; x0 and pieces define the whole motion ----
const TRACK = { x0: 0, x1: 5, lo: 0.15, hi: 4.85 };       // m: the track, and how far the cart can go along it
const TARGETS = [
  { key: 'stand-walk', kind: 'x', stars: 1, name: 'Wait, walk away, wait', x0: 1.5, pieces: [{ d: 3, a: 0, v: 0 }, { d: 5, a: 0, v: 0.4 }, { d: 2, a: 0, v: 0 }] },
  { key: 'steady-away', kind: 'v', stars: 1, name: 'Steadily away', x0: 0.8, pieces: [{ d: 10, a: 0, v: 0.3 }] },
  { key: 'steady-toward', kind: 'x', stars: 1, name: 'Steadily toward the sensor', x0: 4, pieces: [{ d: 10, a: 0, v: -0.3 }] },
  { key: 'toward-stop', kind: 'v', stars: 2, name: 'Toward the sensor, then stop', x0: 4.2, pieces: [{ d: 6, a: 0, v: -0.45 }, { d: 4, a: 0, v: 0 }] },
  { key: 'there-back', kind: 'x', stars: 2, name: 'Out, wait, part way back', x0: 1, pieces: [{ d: 4, a: 0, v: 0.5 }, { d: 2, a: 0, v: 0 }, { d: 4, a: 0, v: -0.375 }] },
  { key: 'start-stop', kind: 'v', stars: 2, name: 'Start, cruise, stop', x0: 0.6, pieces: [{ d: 2, a: 0, v: 0 }, { d: 2, a: 0.25 }, { d: 3, a: 0 }, { d: 2, a: -0.25 }, { d: 1, a: 0 }] },
  { key: 'speed-up', kind: 'x', stars: 3, name: 'Speeding up', x0: 0.8, pieces: [{ d: 10, a: 0.06, v: 0 }] },
  { key: 'turn-v', kind: 'v', stars: 3, name: 'Slow down and come back', x0: 1.2, pieces: [{ d: 10, a: -0.1, v: 0.5 }] },
  { key: 'turn-x', kind: 'x', stars: 3, name: 'Out and back, smoothly', x0: 1, pieces: [{ d: 10, a: -0.18, v: 0.9 }] },
];
TARGETS.forEach((T) => { T.motion = new Motion(T.x0, T.pieces[0].v || 0, T.pieces); T.T = T.motion.T; });
const target = (key) => TARGETS.find((T) => T.key === key) || null;
// ---- a target given by a set-up instead of by name (a bench task gives each student their own graph):
// { kind: 'x' | 'v', x0, pieces: [{ d, v, a }] } as in TARGETS (v optional after the first piece, a optional, 0). null
// unless it is a graph the bench can draw and a student can drive: 1–6 pieces, 2–20 s in all, every piece at least 0.5 s,
// |vₓ| ≤ 1 m/s and |aₓ| ≤ 0.6 m/s² (the match graphs' fixed ranges), and the whole motion on the track. ----
function customTarget(o) { if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const num = (x, lo, hi) => (typeof x === 'number' && isFinite(x) && x >= lo - 1e-9 && x <= hi + 1e-9 ? Math.round(x * 1e6) / 1e6 : null);
  const kind = o.kind == null ? 'x' : o.kind; if (kind !== 'x' && kind !== 'v') return null;
  const x0 = num(o.x0, TRACK.lo, TRACK.hi); if (x0 == null || !Array.isArray(o.pieces) || !o.pieces.length || o.pieces.length > 6) return null;
  const pieces = []; for (let i = 0; i < o.pieces.length; i++) { const p = o.pieces[i]; if (!p || typeof p !== 'object') return null;
    const d = num(p.d, 0.5, 20), a = p.a == null ? 0 : num(p.a, -0.6, 0.6), v = p.v == null ? (i ? null : 0) : num(p.v, -1, 1); if (d == null || a == null || (p.v != null && v == null)) return null;
    pieces.push(v == null ? { d, a } : { d, a, v }); }
  const T = { key: 'custom', kind, stars: 0, name: 'Your target', x0, pieces, spec: { kind, x0, pieces: pieces.map((p) => ({ ...p })) } };
  T.motion = new Motion(x0, pieces[0].v, pieces); T.T = T.motion.T; if (T.T < 2 - 1e-9 || T.T > 20 + 1e-9) return null;
  for (let i = 0; i <= 400; i++) { const q = T.motion.at(Math.min(T.T * i / 400, T.T - 1e-9)); if (q.x < TRACK.lo - 1e-9 || q.x > TRACK.hi + 1e-9 || Math.abs(q.v) > 1 + 1e-9) return null; }
  return T; }

// ---- how closely samples follow a target: 100 % for a perfect match, falling to 0 at an rms miss of `tol`.
// samples: [{ t, val }], only those inside the target's time count; coverage is the share of the time they span.
// `loose` widens the tolerance by SCORE_LOOSE: for a cart steered by the pedal, whose velocity can only catch up a moment
// after the student reacts (a half-second late start on "Slow down and come back" still makes a Good match). ----
const SCORE_TOL = { x: 0.5, v: 0.25 }, SCORE_LOOSE = 1.2;
function score(samples, T, kind, loose) { kind = kind || T.kind; const tol = SCORE_TOL[kind] * (loose ? SCORE_LOOSE : 1); let s2 = 0, n = 0, t0 = Infinity, t1 = -Infinity;
  for (const p of samples) { if (!isFinite(p.val) || p.t < 0 || p.t > T.T + 1e-9) continue; const want = T.motion.at(Math.min(p.t, T.T - 1e-9))[kind]; s2 += (p.val - want) ** 2; n++; t0 = Math.min(t0, p.t); t1 = Math.max(t1, p.t); }
  if (!n) return { pct: 0, rms: NaN, coverage: 0, n: 0 };
  const rms = Math.sqrt(s2 / n); return { pct: Math.round(100 * clamp(1 - rms / tol, 0, 1)), rms, coverage: n > 1 ? (t1 - t0) / T.T : 0, n }; }
const verdict = (pct) => (pct >= 90 ? 'Excellent match' : pct >= 75 ? 'Good match' : pct >= 50 ? 'Close: try again' : 'Not yet: try again');

// ---- the cart a student drives, steered one of three ways (Sim.steer; Seth, 2026-12-20: steer one quantity and match a
// graph of another, never trace the same one):
//   'x' position      dragged: it follows the pointer, as when you walk in front of a motion sensor (let go and it stops)
//   'v' velocity      the throttle, a lever centered on zero, sets the velocity (±1.5 m/s in 0.05 steps)
//   'a' acceleration  the pedal sets the acceleration (−1 to +1 m/s² in 0.05 steps); the velocity builds up or drains
//                     away while it is held, and x and vₓ come from adding up aₓ exactly (constant aₓ in each step)
// Both levers spring back to zero when let go, unless the value is held (Sim, "the lever"). The throttle's return takes
// Driver.RETURN, so x–t bends into its flat stretch without a jump; a pedal let go is at zero at once (vₓ has no jump anyway).
// At either end of the track the cart stops (vₓ = 0) and stays there until it is steered away. The read-outs of v and a
// of a dragged or throttled cart are smoothed, as a real sensor's software does; under the pedal aₓ is the pedal's own value
// (0 while the cart is held at an end of the track or at the top speed). ----
class Driver {
  static PUSH = 0.2;          // m/s²: what holding an arrow key does to the velocity (only with the lever that stays)
  static VSTEP = 0.05;        // m/s: the throttle's step
  static RETURN = 0.1;        // s: how long the throttle takes to spring back to zero
  static VMAX = 1.5;          // m/s
  static AMAX = 1;            // m/s²: the pedal's range, ±
  static ASTEP = 0.05;        // m/s²: the pedal's step (a slider step, a ± press, an arrow key)
  static TAU = 0.12;          // s: smoothing of the velocity and acceleration read from a dragged cart
  constructor(x) { this.mode = 'v'; this.pedal = 0; this.pushing = false; this.set = false; this.place(x); }
  // (pushing: a pointer has the lever; back: the throttle on its way back to zero; set: moved since the run last stopped)
  // (the pedal keeps its setting through a reset: a student may set it before pressing Run)
  place(x, v) { this.x = clamp(x, TRACK.lo, TRACK.hi); this.cmd = v || 0; this.v = v || 0; this.a = this.mode === 'a' ? this.pedal : 0; this.drag = null; this.keys = 0; this.back = null; }
  // the pedal's value: on its 0.05 m/s² steps, within ±AMAX
  static pedalOf(a) { a = Number(a); if (!isFinite(a)) return 0; return Math.round(clamp(a, -Driver.AMAX, Driver.AMAX) / Driver.ASTEP) / Math.round(1 / Driver.ASTEP) || 0; }
  step(h) { const x0 = this.x, v0 = this.v;
    if (this.drag != null) { this.x = clamp(this.drag, TRACK.lo, TRACK.hi); const raw = (this.x - x0) / h, k = 1 - Math.exp(-h / Driver.TAU); this.v += (raw - this.v) * k; this.cmd = this.v; }
    else if (this.mode === 'a') { const a = this.pedal; let v = clamp(v0 + a * h, -Driver.VMAX, Driver.VMAX), x = x0 + (v0 + v) / 2 * h;
      if (x < TRACK.lo || x > TRACK.hi) { x = clamp(x, TRACK.lo, TRACK.hi); v = 0; this.a = 0; } else this.a = Math.abs(v - v0 - a * h) < 1e-12 ? a : (v - v0) / h;
      this.x = x; this.v = v; this.cmd = v; return; }
    else { if (this.back) { const b = this.back; b.t += h; const k = Math.min(1, b.t / Driver.RETURN); this.cmd = k < 1 ? b.v * (1 - k * k * (3 - 2 * k)) : 0; if (k >= 1) this.back = null; }
      if (this.keys) this.cmd = clamp(this.cmd + this.keys * Driver.PUSH * h, -Driver.VMAX, Driver.VMAX); let x = this.x + this.cmd * h;
      if (x < TRACK.lo || x > TRACK.hi) { x = clamp(x, TRACK.lo, TRACK.hi); this.cmd = 0; this.back = null; } this.x = x; this.v = this.cmd; }
    const k = 1 - Math.exp(-h / Driver.TAU); this.a += ((this.v - v0) / h - this.a) * k; if (Math.abs(this.a) < 1e-9) this.a = 0; }
}

// ---- free fall, for the Toss activity: y up from the ground, a_y = −g, no air resistance ----
//   peak, down            the highest point, and when it comes down through a height
//   shelf, meet, planet   the three games' checks: { hit, err, pct } (100 % for a hit, 90 % just outside, 0 at ten times the tolerance)
//   target                a game's random target from a seed (the same seed, the same target); `want` fixes any part of it
const Toss = {
  HAND: 1.5,                                      // m: the hand's height above the ground
  TOL: { shelf: 0.03, meet: 0.05, planet: 0.03 }, // m, m, and a fraction of g
  GS: [['earth', 'Earth', 9.8], ['moon', 'Moon', 1.6], ['mars', 'Mars', 3.7]],
  peak: (y0, v0, g) => (v0 > 0 ? y0 + v0 * v0 / (2 * g) : y0),
  // when it comes down through height y: the later root of y0 + v0 t − ½ g t² = y (NaN if it never gets there)
  down(y0, v0, g, y) { const D = v0 * v0 + 2 * g * (y0 - y); return D < 0 ? NaN : (v0 + Math.sqrt(D)) / g; },
  dropT: (H, g) => Math.sqrt(2 * H / g),
  shelfV0: (h, g) => Math.sqrt(2 * g * h),                    // v_y = 0 exactly h above the hand
  meetT: (H, v0) => H / v0,                                   // the gap H closes at v0: both fall with the same g
  meetY: (H, v0, g) => H - 0.5 * g * (H / v0) ** 2,
  meetV0: (H, h, g) => H / Math.sqrt(2 * (H - h) / g),
  grade(err, tol) { const a = Math.abs(err), hit = a <= tol + 1e-9; return { hit, err, pct: hit ? 100 : Math.round(90 * clamp(1 - (a - tol) / (9 * tol), 0, 1)) }; },
  shelf(h, v0, g) { const peak = v0 * v0 / (2 * g); return { ...Toss.grade(peak - h, Toss.TOL.shelf), peak, at: v0 / g }; },
  meet(H, h, v0, g) { const t = H / v0, tA = Toss.dropT(H, g);
    if (t > tA) return { hit: false, err: NaN, pct: 0, never: true, t, tA, at: tA };
    const y = H - 0.5 * g * t * t; return { ...Toss.grade(y - h, Toss.TOL.meet), t, y, tA, at: t }; },
  planet(g, guess) { return { ...Toss.grade((guess - g) / g, Toss.TOL.planet), guess, g }; },
  // a small seeded generator (mulberry32)
  rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  // (a number a student is given or works out should not look made to come out even)
  round: (x, d) => Math.round(x * 10 ** d) / 10 ** d,
  even: (x, d) => Math.abs(x * 10 ** d - Math.round(x * 10 ** d)) < 1e-6,     // x has at most d decimals
  near1: (x) => Math.abs(x - Math.round(x)) < 0.02 || Math.abs(x - 1) < 0.05,
  target(game, seed, g, want) { want = want || {}; const r = Toss.rng(((seed >>> 0) * 31 + ({ shelf: 1, meet: 2, planet: 3 }[game] || 0)) >>> 0), R = Toss.round;
    for (let k = 0; k < 500; k++) {
      // (a target is fair: the answer worked to 3 significant figures hits it, as in the Launch games)
      if (game === 'shelf') { const h = want.h != null ? want.h : R(1.2 + 4.8 * r(), 2); if (want.h == null && (Toss.even(h, 1) || Toss.near1(Toss.shelfV0(h, g)) || !Toss.shelf(h, Number(Toss.shelfV0(h, g).toPrecision(3)), g).hit)) continue; return { h }; }
      if (game === 'meet') { let H = want.H, h = want.h;
        if (H == null) { const lo = Math.max(14, h != null ? h * 1.4 : 0), hi = Math.max(lo + 4, Math.min(60, h != null ? h * 3 : 40)); H = R(lo + (hi - lo) * r(), 1); if (Toss.even(H, 0)) continue; }
        if (h == null) { h = R(H * (0.25 + 0.5 * r()), 2); if (Toss.even(h, 1)) continue; }
        if (!(h > 0 && h < H)) return null; if (want.h == null && want.H == null && Toss.near1(Toss.meetV0(H, h, g))) continue;
        // (the meeting height is sensitive to v0: a v0 rounded to 3 significant figures could miss by 10 cm)
        if ((want.h == null || want.H == null) && !Toss.meet(H, h, Number(Toss.meetV0(H, h, g).toPrecision(3)), g).hit) continue; return { H, h }; }
      if (game === 'planet') { const gp = R(2 + 23 * r(), 2); if (Toss.even(gp, 1) || [1.6, 3.7, 9.8, 10].some((q) => Math.abs(gp - q) < 0.3)) continue;
        const v0 = R(gp * (1.1 + 1.4 * r()), 1); if (Toss.even(v0, 0)) continue; return { g: gp, v0 }; }
      return null; }
    return null; },
};

// ---- projectiles, for the Launch activity: x across, y up from the ground; a_x = 0 and a_y = −g, no air resistance ----
//   comps, land, top         the launch velocity's parts, when a ball lands, its highest point
//   cliff, ground, wall      the three aimed checks: { hit, err, pct } as Toss.grade, plus where it ended (x or y) and when (at)
//   race                     which of two balls (from the same height H) lands first: 'L', 'R' or 'same'
//   answer, fair, target     a game's exact answer; whether that answer worked to 3 significant figures hits; a random
//                            target from a seed (the same seed and `want`, the same target)
const Proj = {
  TOL: 0.2,                                                   // m: a hit lands within 20 cm of the bucket's centre, or reaches the wall within 20 cm of the basket
  RAD: Math.PI / 180,
  comps: (v, deg) => ({ vx: v * Math.cos(deg * Proj.RAD), vy: v * Math.sin(deg * Proj.RAD) }),
  polar: (vx, vy) => ({ v: Math.hypot(vx, vy), deg: Math.hypot(vx, vy) < 1e-12 ? 0 : Math.atan2(vy, vx) / Proj.RAD }),
  land: (y0, vy, g) => Toss.down(y0, vy, g, 0),               // the later root of y0 + v0y t − ½ g t² = 0
  top: (y0, vy, g) => Toss.peak(y0, vy, g),
  fallT: (H, g) => Math.sqrt(2 * H / g),
  cliffV: (H, D, g) => D / Math.sqrt(2 * H / g),              // the fall sets the time; v_x has to cover D in it
  rangeV: (D, deg, g) => Math.sqrt(g * D / Math.sin(2 * deg * Proj.RAD)),
  // through height h at distance D, launched from the ground at deg: D tanθ − h = g D² / (2 v² cos²θ)
  wallV(D, h, deg, g) { const c = Math.cos(deg * Proj.RAD), rise = D * Math.tan(deg * Proj.RAD) - h; return rise > 0 ? D / c * Math.sqrt(g / (2 * rise)) : NaN; },
  cliff(H, D, v, g) { const t = Proj.fallT(H, g), x = v * t; return { ...Toss.grade(x - D, Proj.TOL), x, at: t }; },
  ground(D, deg, v, g) { const { vx, vy } = Proj.comps(v, deg), t = 2 * vy / g, x = vx * t; return { ...Toss.grade(x - D, Proj.TOL), x, at: t }; },
  // (a ball that comes down before it gets to the wall lands short of it)
  wall(D, h, deg, v, g) { const { vx, vy } = Proj.comps(v, deg), tl = 2 * vy / g, t = D / vx, y = vy * t - 0.5 * g * t * t;
    if (!(y >= 0) || vx * tl < D) return { hit: false, err: NaN, pct: 0, short: true, x: vx * tl, at: tl };
    return { ...Toss.grade(y - h, Proj.TOL), y, at: t }; },
  // a race's two balls: L leaves the tower's left edge (x = 0) toward −x, R its right edge (x = W) toward +x; each { v, deg }
  ball(side, b, W) { const c = Proj.comps(b.v, b.deg); return { x0: side === 'L' ? 0 : W, vx: side === 'L' ? -c.vx : c.vx, vy: c.vy }; },
  race(T, g) { const tL = Proj.land(T.H, Proj.comps(T.L.v, T.L.deg).vy, g), tR = Proj.land(T.H, Proj.comps(T.R.v, T.R.deg).vy, g);
    return { tL, tR, answer: Math.abs(tL - tR) < 1e-6 ? 'same' : tL < tR ? 'L' : 'R' }; },
  answer(game, T, g) { return game === 'cliff' ? Proj.cliffV(T.H, T.D, g) : game === 'target' ? (T.kind === 'wall' ? Proj.wallV(T.D, T.h, T.angle, g) : Proj.rangeV(T.D, T.angle, g)) : game === 'race' ? Proj.race(T, g).answer : NaN; },
  check(game, T, v, g) { return game === 'cliff' ? Proj.cliff(T.H, T.D, v, g) : T.kind === 'wall' ? Proj.wall(T.D, T.h, T.angle, v, g) : Proj.ground(T.D, T.angle, v, g); },
  fair(game, T, g) { const v = Proj.answer(game, T, g); return isFinite(v) && Proj.check(game, T, Number(v.toPrecision(3)), g).hit; },
  // `want` fixes any part of a target (H, D, h, angle; for a race speed and angle, the right ball's launch, with the left one
  // dropped); `kind` is 'ground' or 'wall' for Hit the target. Every try draws the same eight numbers, so a target depends
  // only on (seed, want). Nothing a student is given looks made to come out even, and no answer (a speed, a time) is a
  // whole number or 1.
  target(game, seed, g, want, kind) { want = want || {}; const r = Toss.rng(((seed >>> 0) * 31 + ({ cliff: 11, target: 12, race: 13 }[game] || 0)) >>> 0), R = Toss.round, E = Toss.even, n1 = Toss.near1;
    const pick = (k, x) => (want[k] != null ? want[k] : x), all = (ks) => ks.every((k) => want[k] != null);
    for (let k = 0; k < 800; k++) { const u = [r(), r(), r(), r(), r(), r(), r(), r()];
      if (game === 'cliff') { const H = pick('H', R(4 + 32 * u[0], 1)), D = pick('D', R(6 + 22 * u[1], 2)), T = { H, D };
        if (all(['H', 'D'])) return T; if ((want.H == null && E(H, 0)) || (want.D == null && E(D, 1))) continue;
        const v = Proj.cliffV(H, D, g); if (v > 40 || v < 1.5 || n1(v) || n1(Proj.fallT(H, g)) || !Proj.fair(game, T, g)) continue; return T; }
      if (game === 'target' && kind !== 'wall') { const angle = pick('angle', 25 + Math.floor(41 * u[0])), D = pick('D', R(6 + 12 * u[1], 2)), T = { kind: 'ground', D, angle };
        if (all(['D', 'angle'])) return T; if ((want.angle == null && angle % 5 === 0) || (want.D == null && E(D, 1))) continue;
        const v = Proj.rangeV(D, angle, g); if (!(v < 40) || n1(v) || n1(2 * Proj.comps(v, angle).vy / g) || !Proj.fair(game, T, g)) continue; return T; }
      if (game === 'target') { const angle = pick('angle', 35 + Math.floor(36 * u[0])), D = pick('D', R(5 + 9 * u[1], 2)), top = D * Math.tan(angle * Proj.RAD);
        // (h under half of D tanθ: the ball is on its way down when it gets to the wall, so it drops into the basket)
        const h = pick('h', R(Math.max(1.2, top * (0.15 + 0.27 * u[2])), 2)), T = { kind: 'wall', D, angle, h };
        if (all(['D', 'angle', 'h'])) return top - h > 0.3 ? T : null;
        if ((want.angle == null && angle % 5 === 0) || (want.D == null && E(D, 1)) || (want.h == null && (E(h, 1) || h > 12 || h > 0.45 * top))) continue;
        const v = Proj.wallV(D, h, angle, g); if (!(top - h > 1 && top - h < 16) || !(v < 40) || n1(v) || !Proj.fair(game, T, g)) continue; return T; }
      if (game === 'race') { const H = pick('H', R(6 + 30 * u[0], 1)), W = R(Math.max(2, Math.min(4, 0.12 * H)), 1), set = want.speed != null || want.angle != null; if (want.H == null && E(H, 0)) continue;
        const sp = (x) => R(2.5 + 9 * x, 1); let L, Rb;
        if (set) { L = { v: 0, deg: 0 }; Rb = { v: pick('speed', sp(u[1])), deg: pick('angle', 0) }; }
        else if (u[2] < 0.4) { L = { v: 0, deg: 0 }; Rb = { v: sp(u[1]), deg: 0 }; }                                 // one dropped, one launched horizontally
        else if (u[2] < 0.75) { L = { v: sp(u[3] * 0.45), deg: 0 }; Rb = { v: sp(0.55 + u[1] * 0.45), deg: 0 }; }     // both horizontal, at different speeds
        else { const tilt = (u[5] < 0.5 ? 1 : -1) * (11 + Math.floor(14 * u[6])); L = { v: u[3] < 0.5 ? 0 : sp(u[3] * 0.45), deg: 0 }; Rb = { v: sp(u[1]), deg: tilt }; }   // one aimed a little up or down
        if (!set && u[4] < 0.5) [L, Rb] = [Rb, L];                                                                    // (either side)
        if (!set && ((L.v > 0 && E(L.v, 0)) || (Rb.v > 0 && E(Rb.v, 0)))) continue;
        const T = { H, W, L, R: Rb }, res = Proj.race(T, g); if (!set && res.answer !== 'same' && Math.abs(res.tL - res.tR) < 0.25) continue; return T; }
      return null; }
    return null; },
};
