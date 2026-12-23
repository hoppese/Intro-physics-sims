// =====================================================================
// Ripple -- a ripple tank seen from above. Exact for its model and
// analytic, so any instant can be shown: the sources have been running for
// a long time (a steady pattern), the edges of the tank are beaches that
// reflect nothing, and the height of the water is
//     y(x, y, t) = Σ a g(r) cos(k r − ω t + φ),   k = 2π/λ, ω = 2π f, λ = v/f,
// summed over the sources (a in mm, r the distance to the source).
// g(r) = 1 in the ideal tank, or √(r₀/r) with "Spreading" on (the energy of
// a circular wave spreads over a circle that grows with r; r₀ = 2 cm).
// A plane wave is cos(k x − ω t). A barrier at x_b passes it only through its
// slits; behind it each slit is a row of Huygens wavelets,
//     Δ · cos(k(x_b + r) − ω t − π/4) · (x − x_b)/r / √(λ r)
// (the 2D Kirchhoff sum; a wide slit passes the plane wave on unchanged), so
// single-slit spreading and two-slit fringes both come out of one sum.
// The barrier's reflection is left out (it absorbs what hits it).
// Each point's motion is P cos ωt + Q sin ωt, with the phasor (P, Q) worked
// out once per set-up; the time-averaged intensity there is ∝ P² + Q².
// =====================================================================
class Ripple {
  static R0 = 0.02; static A = 1;     // reference distance for spreading (m); each source's amplitude (mm)
  constructor(setup) { const r = setup.ripple; this.s = r; this.t = 0; this.events = [];
    this.lambda = r.v / r.f; this.k = TAU / this.lambda; this.w = TAU * r.f; this.W = Setup.W; this.H = Setup.H;
    this.src = r.plane ? [] : r.sources.filter((q) => q.on).map((q) => ({ id: q.id, x: q.x, y: q.y, ph: q.phase * Math.PI / 180 }));
    this.bar = r.plane && r.barrier ? r.barrier : null;
    this.slits = this.bar ? this.slitList() : [];
    this.wav = []; for (const sl of this.slits) { const M = clamp(Math.ceil(sl.w / (this.lambda / 8)), 1, 60), d = sl.w / M; for (let j = 0; j < M; j++) this.wav.push({ x: this.bar.x, y: sl.y - sl.w / 2 + (j + 0.5) * d, d }); }
    this.gain = this.findGain();
    this.arc = r.arc ? { ...Ripple.frame(r), R: r.arc.R } : null; }
  // ---- the semicircular screen ----
  // Its centre M is the middle of the two sources (or of the slit pair, or the one slit, or the one source); u is
  // straight ahead (away from the barrier side), v is u turned 90° towards +y; a point at angle θ is M + R(u cos θ + v sin θ).
  static frame(r) { let pts; if (r.plane && r.barrier) pts = r.barrier.n === 2 ? [{ x: r.barrier.x, y: r.barrier.d / 2 }, { x: r.barrier.x, y: -r.barrier.d / 2 }] : [{ x: r.barrier.x, y: 0 }];
    else { const on = (r.sources || []).filter((q) => q.on); pts = on.length >= 2 ? on.slice(0, 2) : on.length ? [on[0]] : [{ x: 0.06, y: 0 }]; }
    const M = pts.length === 2 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : { x: pts[0].x, y: pts[0].y };
    let u = { x: 1, y: 0 }; if (pts.length === 2 && V.dist(pts[0], pts[1]) >= 1e-3) { const e = V.unit(V.sub(pts[1], pts[0])); u = V.left(e); if (u.x < 0 || (Math.abs(u.x) < 1e-12 && u.y < 0)) u = V.mul(u, -1); }
    return { M, u, v: V.left(u) }; }
  static onArc(F, R, th) { return { x: F.M.x + R * (F.u.x * Math.cos(th) + F.v.x * Math.sin(th)), y: F.M.y + R * (F.u.y * Math.cos(th) + F.v.y * Math.sin(th)) }; }
  arcPoint(th) { return Ripple.onArc(this.arc, this.arc.R, th); }
  // the angle of a point as seen from M (the semicircle's own θ)
  arcAngle(p) { const d = V.sub(p, this.arc.M); return Math.atan2(V.dot(d, this.arc.v), V.dot(d, this.arc.u)); }
  // q(θ) = Δr/λ + Δφ along the arc (it runs one way only, from one end to the other)
  arcQ(th) { const p = this.arcPoint(th), q = this.paths(p.x, p.y); return q ? q.q : 0; }
  get dPhi() { const p = this.pair; return p ? (p[1].ph - p[0].ph) / TAU : 0; }
  // where the arc meets the lines Δr = (target − Δφ)λ, for every whole (bright) or half (dark) target the arc reaches
  arcCross(half) { if (!this.arc || !this.pair || this.coincide) return []; const lo = -Math.PI / 2, hi = Math.PI / 2, qa = this.arcQ(lo), qb = this.arcQ(hi), s = qb >= qa ? 1 : -1, qmin = Math.min(qa, qb), qmax = Math.max(qa, qb), out = [], eps = 1e-9;
    for (let n = Math.ceil(qmin - (half ? 0.5 : 0) - eps); n + (half ? 0.5 : 0) <= qmax + eps; n++) { const t = n + (half ? 0.5 : 0); let a = lo, b = hi;
      for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if ((this.arcQ(m) - t) * s < 0) a = m; else b = m; } let th = (a + b) / 2;
      const graze = Math.abs(qa - t) < 1e-6 ? lo : Math.abs(qb - t) < 1e-6 ? hi : null; if (graze != null) th = graze;
      out.push({ m: n, target: t, theta: th, grazing: graze != null }); } return out; }
  // the bright fringes on the arc: the crossings, moved to where the computed field is really brightest along the arc,
  // with the far-away formula angle asin((m − Δφ)λ/d) beside them
  fringes() { const X = this.arcCross(false), d = this.d; return X.map((c, i) => { let th = c.theta;
      if (!c.grazing) { const nb = [X[i - 1], X[i + 1]].filter(Boolean).map((q) => Math.abs(q.theta - c.theta)), w = 0.3 * (nb.length ? Math.min(...nb) : 0.3), I = (t) => -this.amplitude(this.arcPoint(t).x, this.arcPoint(t).y); let a = Math.max(-Math.PI / 2, th - w), b = Math.min(Math.PI / 2, th + w);
        for (let k = 0; k < 50; k++) { const m1 = a + (b - a) * 0.382, m2 = a + (b - a) * 0.618; if (I(m1) < I(m2)) b = m2; else a = m1; } th = (a + b) / 2; if (Math.abs(th - c.theta) < 1e-7) th = c.theta; }
      const sf = d > 0 ? (c.m - this.dPhi) * this.lambda / d : NaN; return { m: c.m, theta: th, crossing: c.theta, formula: Math.abs(sf) <= 1 + 1e-12 ? Math.asin(clamp(sf, -1, 1)) : null, grazing: c.grazing }; }); }
  darks() { return this.arcCross(true); }
  // the largest order, written the professor's way: mλ = d sin θ and sin θ ≤ 1, so m ≤ d/λ (sources in step)
  get mMax() { return this.pair ? Math.floor(this.d / this.lambda + 1e-9) : 0; }
  // intensity along the arc against θ (relative to its largest), n points
  arcScreen(n) { n = n || 300; const th = [], I = []; let big = 0; for (let i = 0; i < n; i++) { const t = -Math.PI / 2 + Math.PI * i / (n - 1), p = this.arcPoint(t), a = this.amplitude(p.x, p.y), v = a * a; th.push(t); I.push(v); if (v > big) big = v; } return { th, I: I.map((v) => (big > 0 ? v / big : 0)), big }; }
  slitList() { const b = this.bar; return b.n === 1 ? [{ y: 0, w: b.w }] : [{ y: b.d / 2, w: b.w }, { y: -b.d / 2, w: b.w }]; }
  get ended() { return false; }
  advance(dt) { this.t += dt; }
  seek(t) { this.t = Math.max(0, t); }
  // the phasor at a point: [P, Q] with y = P cos ωt + Q sin ωt (mm)
  phasor(x, y) { let P = 0, Q = 0; const k = this.k;
    for (const s of this.src) { const r = Math.hypot(x - s.x, y - s.y), g = this.s.decay ? Math.sqrt(Ripple.R0 / Math.max(r, Ripple.R0 / 4)) : 1, a = k * r + s.ph; P += Ripple.A * g * Math.cos(a); Q += Ripple.A * g * Math.sin(a); }
    if (this.s.plane) { if (!this.bar || x <= this.bar.x) { P += Ripple.A * Math.cos(k * x); Q += Ripple.A * Math.sin(k * x); }
      else for (const h of this.wav) { const dx = x - h.x, r = Math.max(Math.hypot(dx, y - h.y), this.lambda / 8), amp = Ripple.A * h.d * (dx / r) / Math.sqrt(this.lambda * r), a = k * (h.x + r) - Math.PI / 4; P += amp * Math.cos(a); Q += amp * Math.sin(a); } }
    return [P, Q]; }
  height(x, y, t) { const [P, Q] = this.phasor(x, y), wt = this.w * (t == null ? this.t : t); return P * Math.cos(wt) + Q * Math.sin(wt); }
  amplitude(x, y) { const [P, Q] = this.phasor(x, y); return Math.hypot(P, Q); }
  // (the water: a little more than the tank's working area, so lines run to the edge of the picture)
  inside(x, y) { if (this.arc && this.arc.R) { const M = this.arc.M, e = this.arc.R + 0.06; if (Math.abs(x - M.x) <= e && Math.abs(y - M.y) <= e && x >= -0.15) return true; } return x >= -0.15 && x <= this.W + 0.15 && Math.abs(y) <= this.H / 2 + 0.06; }
  blocked(x, y) { const b = this.bar; if (!b || Math.abs(x - b.x) > 0.003) return false; return !this.slits.some((s) => Math.abs(y - s.y) <= s.w / 2); }
  // how much the colours are turned up behind a barrier (a narrow slit passes little)
  findGain() { if (!this.bar) return 1; let big = 0; for (let i = 0; i < 24; i++) for (let j = 0; j < 18; j++) { const x = this.bar.x + this.lambda + (this.W - this.bar.x - this.lambda) * (i + 0.5) / 24, y = -this.H / 2 + this.H * (j + 0.5) / 18; if (x < this.W) big = Math.max(big, this.amplitude(x, y)); }
    return big > 1e-9 ? clamp(1 / big, 1, 50) : 1; }
  // the two paths the path difference is about: two sources, or the two slits
  get pair() { if (this.src.length >= 2) return [this.src[0], this.src[1]]; if (this.bar && this.bar.n === 2) { const b = this.bar; return [{ id: 'slit1', x: b.x, y: b.d / 2, ph: 0 }, { id: 'slit2', x: b.x, y: -b.d / 2, ph: 0 }]; } return null; }
  get d() { const p = this.pair; return p ? V.dist(p[0], p[1]) : 0; }
  // two sources on top of each other (closer than 1 mm): Δr is 0 everywhere, no fringes, the screen evenly lit
  get coincide() { return !!this.pair && this.d < 1e-3; }
  // which dark line it is, counted out from the middle on either side: 1st, 2nd, ... (0: the middle line itself, dark when the sources are half a cycle apart)
  static darkOrder(q, dphi) { return Math.ceil(Math.abs(q - dphi) - 1e-6) || 0; }
  // the path difference at a point and what it means
  paths(x, y) { const p = this.pair; if (!p) return null; const r1 = Math.hypot(x - p[0].x, y - p[0].y), r2 = Math.hypot(x - p[1].x, y - p[1].y), dphi = (p[1].ph - p[0].ph) / TAU, q = (r2 - r1) / this.lambda + dphi;
    const fr = Math.abs(q - Math.round(q)), type = fr < 0.08 ? 'constructive' : Math.abs(fr - 0.5) < 0.08 ? 'destructive' : 'between';
    return { r1, r2, dr: r2 - r1, q, dphi, type, m: Math.round(q), nodal: type === 'destructive' ? Ripple.darkOrder(Math.round(q - 0.5) + 0.5, dphi) : null }; }
  // nodal (destructive) or antinodal (constructive) lines of the two-path pattern: hyperbolae r₂ − r₁ = c, as polylines in metres
  lines(kind) { const p = this.pair; if (!p || (this.src.length < 2 && !this.bar)) return []; const d = this.d, lam = this.lambda, dphi = (p[1].ph - p[0].ph) / TAU, out = [];
    if (d < 1e-6) return out; const M = { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }, e1 = V.unit(V.sub(p[1], p[0])), e2 = V.left(e1);
    for (let m = -40; m <= 40; m++) { const q = kind === 'nodal' ? m + 0.5 : m, c = (q - dphi) * lam; if (Math.abs(c) >= d - 1e-9) continue; const a = Math.abs(c) / 2, b = Math.sqrt(d * d / 4 - a * a), pts = [];
      for (let u = -3.2; u <= 3.2001; u += 0.04) { const P = V.add(V.add(M, V.mul(e1, -Math.sign(c || 1) * a * Math.cosh(u) * (c === 0 ? 0 : 1))), V.mul(e2, c === 0 ? u * 0.25 : b * Math.sinh(u)));
        if (this.bar && P.x < this.bar.x) { pts.push(null); continue; } pts.push(this.inside(P.x, P.y) ? P : null); }
      out.push({ q, c, order: kind === 'nodal' ? Ripple.darkOrder(q, dphi) : Math.abs(m), pts }); }
    return out; }
  // the time-averaged intensity along the screen line x = xs (relative to its largest), n points from bottom to top
  screen(xs, n) { n = n || 200; const ys = [], I = []; let big = 0; for (let i = 0; i < n; i++) { const y = -this.H / 2 + this.H * i / (n - 1), a = this.amplitude(xs, y), v = a * a; ys.push(y); I.push(v); if (v > big) big = v; }
    const rel = I.map((v) => (big > 0 ? v / big : 0)), peaks = []; for (let i = 1; i < n - 1; i++) if (rel[i] >= rel[i - 1] && rel[i] > rel[i + 1] && rel[i] > 0.3) peaks.push(this.peakNear(xs, ys[i - 1], ys[i + 1])); return { ys, I: rel, peaks, big }; }
  // the brightest point between two samples of the screen (golden section): the grid alone is 2 mm coarse
  peakNear(xs, a, b) { const r = (Math.sqrt(5) - 1) / 2; let c = b - r * (b - a), d = a + r * (b - a), fc = this.amplitude(xs, c), fd = this.amplitude(xs, d);
    for (let k = 0; k < 28; k++) { if (fc > fd) { b = d; d = c; fd = fc; c = b - r * (b - a); fc = this.amplitude(xs, c); } else { a = c; c = d; fc = fd; d = a + r * (b - a); fd = this.amplitude(xs, d); } } return (a + b) / 2; }
  // ---- one slit (and the envelope of two wide slits) ----
  // Far from a slit of width a the dark directions are a sin θ = mλ (m = ±1, ±2, …): pair each strip of the slit's upper
  // half with the strip a/2 below it; at those angles their paths differ by λ/2 and every pair cancels. Near the slit
  // (closer than about a²/λ) the pattern is not yet this far pattern, so the drawn lines start rStart out.
  get single() { return !!(this.bar && this.bar.n === 1); }
  get a() { return this.bar ? this.bar.w : 0; }
  // the dark directions: [{ m, theta (rad, + towards +y) }]
  minima() { if (!this.bar) return []; const a = this.a, out = []; for (let m = 1; m * this.lambda < a * (1 - 1e-9); m++) { const th = Math.asin(m * this.lambda / a); out.push({ m, theta: th }, { m: -m, theta: -th }); } return out.sort((p, q) => p.m - q.m); }
  get rStart() { const a = this.a; return Math.max(2 * a, a * a / (2 * this.lambda)); }
  // the minima as lines from the slit's centre (polylines in metres, starting rStart out, to the edge of the water)
  minimaLines() { if (!this.single) return []; const c = { x: this.bar.x, y: 0 }; return this.minima().map((q) => { const u = { x: Math.cos(q.theta), y: Math.sin(q.theta) }, pts = [];
      for (let r = this.rStart; r < 1.2; r += 0.01) { const P = V.at(c, u, r); if (!this.inside(P.x, P.y)) break; pts.push(P); } return { m: q.m, order: Math.abs(q.m), theta: q.theta, pts }; }).filter((L) => L.pts.length > 1); }
  // a point seen from the middle of the slit(s): θ from straight through, a sin θ and what it means
  slitAngle(x, y) { if (!this.bar) return null; const th = Math.atan2(y, x - this.bar.x), a = this.a, ratio = a * Math.sin(th) / this.lambda, n = Math.round(ratio), fr = Math.abs(ratio - n);
    const verdict = n !== 0 && fr < 0.08 ? 'dark' : Math.abs(ratio) < 1 - 0.08 ? 'central' : 'side'; return { theta: th, aSinTheta: a * Math.sin(th), ratio, verdict, m: verdict === 'dark' ? n : null }; }
  // the single-slit envelope (sin β / β)², β = π a sin θ / λ, for a direction θ
  envelope(th) { const b = Math.PI * this.a * Math.sin(th) / this.lambda; return Math.abs(b) < 1e-9 ? 1 : Math.pow(Math.sin(b) / b, 2); }
  // two wide slits: bright orders d sin θ = mλ that fall on a single-slit minimum (only when d/a is near a whole number)
  missingOrders() { if (!this.bar || this.bar.n !== 2) return []; const d = this.bar.d, a = this.a, out = []; for (let m = 1; m * this.lambda < d * (1 - 1e-9); m++) { const k = m * a / d; if (Math.abs(k - Math.round(k)) < 0.02 && Math.round(k) >= 1) out.push(m); } return out; }
  // the nearest bright or dark line, if P is within `tol` metres of one (Newton's method on r₂ − r₁)
  snap(x, y, tol) { const p = this.pair; if (!p) return null; const lam = this.lambda, dphi = (p[1].ph - p[0].ph) / TAU, g0 = Math.hypot(x - p[1].x, y - p[1].y) - Math.hypot(x - p[0].x, y - p[0].y), q0 = g0 / lam + dphi, q = Math.round(2 * q0) / 2, c = (q - dphi) * lam;
    if (Math.abs(c) >= this.d - 1e-4) return null; let X = x, Y = y;
    for (let k = 0; k < 8; k++) { const a = Math.hypot(X - p[0].x, Y - p[0].y), b = Math.hypot(X - p[1].x, Y - p[1].y); if (a < 1e-4 || b < 1e-4) return null; const g = b - a, gx = (X - p[1].x) / b - (X - p[0].x) / a, gy = (Y - p[1].y) / b - (Y - p[0].y) / a, n2 = gx * gx + gy * gy; if (n2 < 1e-6) return null; const s = (g - c) / n2; X -= s * gx; Y -= s * gy; }
    return Math.hypot(X - x, Y - y) <= tol ? { x: X, y: Y, q } : null; }
}
