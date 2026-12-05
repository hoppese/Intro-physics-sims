// =====================================================================
// Field -- the physics. Built from a Scene, it knows the electric field
// and the potential at any point of 3D space (the page is the plane z = 0)
// from every part, and from them the forces, energies and fluxes.
//
// Point charges, rods, rings and plates use exact formulas (the ring by
// complete elliptic integrals, the plates as finite rectangles that run
// Plates.DEPTH into the page). A uniform field is E₀ everywhere with
// V = −E₀·r. An insulator's charge is spread evenly through its 3D body
// (as a few hundred small charges). A conductor is solved the way the
// conductors-and-insulators sim does it -- a boundary-element solve with
// one potential per conductor and its net charge fixed (or V = 0 when
// grounded) -- but on the conductor's real 3D surface, with the 1/r
// kernel, so it is consistent with the point charges. Each surface panel
// is a small blob of charge (softened by half its size, which makes its
// own potential that of a flat disc). The page's mirror symmetry (every
// part lies in z = 0) halves the unknowns: panels come in ±z pairs.
//
// All in SI. 1/(4πε₀) is PHYS.K.
// =====================================================================
class Field {
  static MESH = { hi: { M: 40, Kb: 6, Mc: 28, Kc: 4 }, lo: { M: 22, Kb: 3, Mc: 16, Kc: 2 } };
  constructor(scene, quality) { this.scene = scene; this.q = quality === 'lo' ? 'lo' : 'hi'; this.build(); }

  build() { const sc = this.scene; this.pts = []; this.rods = []; this.rings = []; this.plates = []; this.uni = { x: 0, y: 0 }; this.bodies = []; this.conds = [];
    for (const p of sc.parts) {
      if (p.kind === 'charge') this.pts.push({ x: p.x, y: p.y, z: p.z || 0, q: p.q, id: p.id });
      else if (p.kind === 'rod') { const [a, b] = p.ends, u = V.polar(p.ang); this.rods.push({ a, b, u, L: p.L, lam: p.Q / p.L, Q: p.Q, id: p.id }); }
      else if (p.kind === 'ring') { this.rings.push({ c: { x: p.x, y: p.y }, a: p.axis, R: p.R, Q: p.Q, id: p.id }); }
      else if (p.kind === 'plates') for (const pl of p.plates) this.plates.push({ c: pl.c, u: pl.u, nrm: pl.nrm, a: p.L / 2, h: Plates.DEPTH / 2, s: pl.s, L: p.L, id: p.id });
      else if (p.kind === 'uniform') { const e = p.vec; this.uni.x += e.x; this.uni.y += e.y; this.uniId = p.id; }
      else if (p.kind === 'insulator') this.bodies.push(this.volumeCharge(p));
      else if (p.kind === 'conductor') this.conds.push({ part: p, id: p.id }); }
    this.solveConductors(); }

  // ---- insulator: its charge spread evenly through the inflated body (pairs at ±z) ----
  volumeCharge(p) { const Mt = 24, Ms = 4, Mf = 3, els = []; let wsum = 0;
    for (let i = 0; i < Mt; i++) { const th = (i + 0.5) / Mt * 2 * Math.PI, r = Shape.r(p, th);
      for (let j = 0; j < Ms; j++) { const s = (j + 0.5) / Ms; for (let k = 0; k < Mf; k++) { const f = (k + 0.5) / Mf * Math.PI / 2, w = r * r * r * s * s * Math.cos(f);
        els.push({ x: p.x + s * r * Math.cos(f) * Math.cos(th), y: p.y + s * r * Math.cos(f) * Math.sin(th), z: s * r * Math.sin(f), w, a2: Math.pow(0.6 * r / Ms, 2) }); wsum += w; } } }
    const arr = new Float64Array(els.length * 5); els.forEach((e, n) => { arr.set([e.x, e.y, e.z, p.Q / 2 * e.w / wsum, e.a2], n * 5); });
    return { id: p.id, part: p, arr, Q: p.Q, rmax: Shape.rmax(p) }; }

  // ---- conductor surface mesh: the outline inflated to a closed 3D body; upper half only (the lower is its mirror) ----
  static mesh(b, f, M, Kb, wall) { const out = [], c = { x: b.x, y: b.y }, rr = (th) => Shape.r(b, th) * f, dth = 2 * Math.PI / M;
    for (let i = 0; i < M; i++) { const th = (i + 0.5) * dth, r = rr(th), ct = Math.cos(th), st = Math.sin(th);
      for (let j = 0; j < Kb; j++) { const s0 = j / Kb, s1 = (j + 1) / Kb, sf = (j + 0.5) / Kb, cf = Math.sqrt(1 - sf * sf), n = Field.normal(rr, th, sf);
        const sub = Field.subPoints(c, rr, i * dth, (i + 1) * dth, s0, s1), A = sub.reduce((t, p) => t + p.w, 0); for (const p of sub) p.w /= A;
        // (its flat stand-in for close range: a rectangle in the tangent plane with the panel's area)
        const r1 = rr(th + 1e-4), r0 = rr(th - 1e-4), tt = { x: (r1 * Math.cos(th + 1e-4) - r0 * Math.cos(th - 1e-4)) * cf / 2e-4, y: (r1 * Math.sin(th + 1e-4) - r0 * Math.sin(th - 1e-4)) * cf / 2e-4, z: (r1 - r0) * sf / 2e-4 }, tl = Math.hypot(tt.x, tt.y, tt.z) || 1e-12;
        const e1 = { x: tt.x / tl, y: tt.y / tl, z: tt.z / tl }, e2 = { x: n.y * e1.z - n.z * e1.y, y: n.z * e1.x - n.x * e1.z, z: n.x * e1.y - n.y * e1.x }, ha = tl * dth / 2, hb = A / (4 * ha);
        out.push({ x: c.x + r * cf * ct, y: c.y + r * cf * st, z: r * sf, A, rho: Math.sqrt(A / Math.PI), nx: n.x * wall, ny: n.y * wall, nz: n.z * wall, th, band: j, wall, sub, e1, e2, n0: n, ha, hb }); } }
    return out; }
  // the outward unit normal at (θ, sin φ), and the area element |∂p/∂θ × ∂p/∂(sin φ)|
  static normal(rr, th, sf) { const r = rr(th), dr = (rr(th + 1e-4) - rr(th - 1e-4)) / 2e-4, cf = Math.sqrt(Math.max(1e-12, 1 - sf * sf)), ct = Math.cos(th), st = Math.sin(th);
    const tth = { x: dr * cf * ct - r * cf * st, y: dr * cf * st + r * cf * ct, z: dr * sf }, tf = { x: -r * sf * ct / cf, y: -r * sf * st / cf, z: r };      // d/d(sin φ) = (1/cos φ) d/dφ
    const n = { x: tth.y * tf.z - tth.z * tf.y, y: tth.z * tf.x - tth.x * tf.z, z: tth.x * tf.y - tth.y * tf.x }, l = Math.hypot(n.x, n.y, n.z) || 1e-12; return { x: n.x / l, y: n.y / l, z: n.z / l, dA: l }; }
  // ∫ dA / |r − r'| over panel p's flat rectangle (exact for the rectangle: the same corner formula as the plates)
  static rectV(p, x, y, z) { const dx = x - p.x, dy = y - p.y, dz = z - p.z, s = dx * p.e1.x + dy * p.e1.y + dz * p.e1.z, t = dx * p.e2.x + dy * p.e2.y + dz * p.e2.z; let n = dx * p.n0.x + dy * p.n0.y + dz * p.n0.z; if (Math.abs(n) < 1e-13) n = 1e-13;
    let v = 0; for (const [X, sx] of [[s + p.ha, 1], [s - p.ha, -1]]) for (const [Y, sy] of [[t + p.hb, 1], [t - p.hb, -1]]) { const R = Math.sqrt(X * X + Y * Y + n * n);
      v += sx * sy * (X * Field.lnp(Y, R, X * X + n * n) + Y * Field.lnp(X, R, Y * Y + n * n) - n * Math.atan(X * Y / (n * R))); } return v; }
  // a panel as 4 × 4 smaller blobs, each weighted by its area: used where two panels are close, so near neighbours see its real shape
  static subPoints(c, rr, t0, t1, s0, s1) { const n = 4, pts = [], dt = (t1 - t0) / n, ds = (s1 - s0) / n;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const th = t0 + (a + 0.5) * dt, sf = s0 + (b + 0.5) * ds, cf = Math.sqrt(1 - sf * sf), r = rr(th);
      pts.push({ x: c.x + r * cf * Math.cos(th), y: c.y + r * cf * Math.sin(th), z: r * sf, w: Field.normal(rr, th, sf).dA * dt * ds }); }
    return pts; }

  // V/K at (x, y, z) from every source except the conductors
  vFixed(x, y, z) { return this.Vsum(x, y, z, false) / PHYS.K; }

  solveConductors() { if (!this.conds.length) return; const m = Field.MESH[this.q], P = [], rows = [];
    this.conds.forEach((c, ci) => { const b = c.part; c.walls = [{ f: 1, side: 'out' }]; let pan = Field.mesh(b, 1, m.M, m.Kb, 1).map((p) => ({ ...p, ci, wi: 0 }));
      if (b.cav) { c.walls.push({ f: b.cav, side: 'cav' }); pan = pan.concat(Field.mesh(b, b.cav, m.Mc, m.Kc, -1).map((p) => ({ ...p, ci, wi: 1 }))); }
      c.i0 = P.length; for (const p of pan) P.push(p); c.i1 = P.length; c.rmax = Shape.rmax(b); });
    const n = P.length, C = this.conds.length, N = n + C, A = new Float64Array(N * N), rhs = new Float64Array(N);
    for (let i = 0; i < n; i++) { const pi = P[i];
      for (let j = 0; j < n; j++) { const pj = P[j], a2 = 0.25 * pj.rho * pj.rho, dx = pi.x - pj.x, dy = pi.y - pj.y, dz1 = pi.z - pj.z, dz2 = pi.z + pj.z, d2 = dx * dx + dy * dy;
        // (close panels: the 16 sub-blobs, each softened by half its own size, which makes a panel's own potential that of a flat disc)
        if (d2 + dz1 * dz1 < 9 * pj.rho * pj.rho) A[i * N + j] = (Field.rectV(pj, pi.x, pi.y, pi.z) + Field.rectV(pj, pi.x, pi.y, -pi.z)) / pj.A;
        else A[i * N + j] = 1 / Math.sqrt(d2 + dz1 * dz1) + 1 / Math.sqrt(d2 + dz2 * dz2); }
      A[i * N + n + pi.ci] = -1; rhs[i] = -this.vFixed(pi.x, pi.y, pi.z); }
    this.conds.forEach((c, ci) => { const r = n + ci; if (c.part.ground) { A[r * N + n + ci] = 1; rhs[r] = 0; } else { for (let j = c.i0; j < c.i1; j++) A[r * N + j] = 2; rhs[r] = c.part.Q; } });
    const x = Field.solve(A, rhs, N); this.cpan = new Float64Array(n * 5); this.cpanInfo = P;
    for (let j = 0; j < n; j++) { const p = P[j]; p.q = x[j]; this.cpan.set([p.x, p.y, p.z, x[j], 0.25 * p.rho * p.rho], j * 5); }
    this.conds.forEach((c, ci) => { c.V = x[n + ci] * PHYS.K; c.Qnet = 0; c.wallQ = c.walls.map(() => 0); for (let j = c.i0; j < c.i1; j++) { c.Qnet += 2 * P[j].q; c.wallQ[P[j].wi] += 2 * P[j].q; } }); }
  // dense Gaussian elimination with partial pivoting
  static solve(A, b, N) { for (let k = 0; k < N; k++) { let piv = k, best = Math.abs(A[k * N + k]); for (let i = k + 1; i < N; i++) { const v = Math.abs(A[i * N + k]); if (v > best) { best = v; piv = i; } }
      if (piv !== k) { for (let j = 0; j < N; j++) { const t = A[k * N + j]; A[k * N + j] = A[piv * N + j]; A[piv * N + j] = t; } const t = b[k]; b[k] = b[piv]; b[piv] = t; }
      const d = A[k * N + k] || 1e-300; for (let i = k + 1; i < N; i++) { const f = A[i * N + k] / d; if (!f) continue; for (let j = k; j < N; j++) A[i * N + j] -= f * A[k * N + j]; b[i] -= f * b[k]; } }
    const x = new Float64Array(N); for (let i = N - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < N; j++) s -= A[i * N + j] * x[j]; x[i] = s / (A[i * N + i] || 1e-300); } return x; }

  // ---------------------------------------------------------------------------------------------
  // the field and potential of each kind of source at a 3D point (K included)
  static ePoint(q, sx, sy, sz, x, y, z, o, a2) { const dx = x - sx, dy = y - sy, dz = z - sz, r2 = dx * dx + dy * dy + dz * dz + (a2 || 0), c = PHYS.K * q / (r2 * Math.sqrt(r2)); o[0] += c * dx; o[1] += c * dy; o[2] += c * dz; }
  static eRod(r, x, y, z, o) { const dx = x - r.a.x, dy = y - r.a.y, s = dx * r.u.x + dy * r.u.y, wx = dx - s * r.u.x, wy = dy - s * r.u.y, rho2 = wx * wx + wy * wy + z * z;
    const rA = Math.sqrt(s * s + rho2), rB = Math.sqrt((s - r.L) * (s - r.L) + rho2), k = PHYS.K * r.lam; if (rA < 1e-12 || rB < 1e-12) return;
    const Eu = k * (1 / rB - 1 / rA); let br = s / rA - (s - r.L) / rB; const Ew = rho2 > 1e-24 ? k * br / rho2 : 0;
    o[0] += Eu * r.u.x + Ew * wx; o[1] += Eu * r.u.y + Ew * wy; o[2] += Ew * z; }
  static vRod(r, x, y, z) { const dx = x - r.a.x, dy = y - r.a.y, s = dx * r.u.x + dy * r.u.y, wx = dx - s * r.u.x, wy = dy - s * r.u.y, rho2 = wx * wx + wy * wy + z * z, L = r.L;
    const rA = Math.sqrt(s * s + rho2), rB = Math.sqrt((s - L) * (s - L) + rho2); let ratio;
    if (s > L) ratio = (rA + s) / (rB + s - L); else if (s < 0) ratio = (L - s + rB) / (rA - s); else { if (rho2 < 1e-24) return Infinity * Math.sign(r.lam); ratio = (L - s + rB) * (rA + s) / rho2; }
    return PHYS.K * r.lam * Math.log(ratio); }
  static ringGeo(g, x, y, z) { const dx = x - g.c.x, dy = y - g.c.y, zeta = dx * g.a.x + dy * g.a.y, wx = dx - zeta * g.a.x, wy = dy - zeta * g.a.y, rho = Math.sqrt(wx * wx + wy * wy + z * z); return { zeta, wx, wy, wz: z, rho }; }
  static eRing(g, x, y, z, o) { const { zeta, wx, wy, wz, rho } = Field.ringGeo(g, x, y, z), R = g.R, kq = PHYS.K * g.Q;
    if (rho < 1e-9 * R) { const e = kq * zeta / Math.pow(R * R + zeta * zeta, 1.5); o[0] += e * g.a.x; o[1] += e * g.a.y; return; }
    const D = (R + rho) * (R + rho) + zeta * zeta, m = 4 * R * rho / D; if (m >= 1 - 1e-14) return; const [Kk, Ek] = ellipKE(m), sD = Math.sqrt(D), c0 = 2 * kq / Math.PI;
    const dK = m < 1e-4 ? Math.PI / 8 + 9 * Math.PI * m / 64 : (Ek - (1 - m) * Kk) / (2 * m * (1 - m));
    const dVz = c0 * (dK * (-2 * m * zeta / D) / sD - Kk * zeta / (D * sD)), dVr = c0 * (dK * ((4 * R - 2 * m * (R + rho)) / D) / sD - Kk * (R + rho) / (D * sD));
    const Ez = -dVz, Er = -dVr; o[0] += Ez * g.a.x + Er * wx / rho; o[1] += Ez * g.a.y + Er * wy / rho; o[2] += Er * wz / rho; }
  static vRing(g, x, y, z) { const { zeta, rho } = Field.ringGeo(g, x, y, z), R = g.R, D = (R + rho) * (R + rho) + zeta * zeta, m = 4 * R * rho / D; if (m >= 1 - 1e-14) return Infinity * Math.sign(g.Q);
    return 2 * PHYS.K * g.Q / Math.PI * ellipKE(m)[0] / Math.sqrt(D); }
  // a uniformly charged rectangle: half-length a along u (in the page), half-depth h along z, centre c, normal nrm
  static plateLocal(p, x, y, z) { const dx = x - p.c.x, dy = y - p.c.y; let n = dx * p.nrm.x + dy * p.nrm.y; if (Math.abs(n) < 1e-12) n = 1e-12; return { s: dx * p.u.x + dy * p.u.y, n, z }; }
  static lnp(Y, R, X2n2) { return Y >= 0 ? Math.log(Y + R) : Math.log(X2n2 / (R - Y)); }       // ln(Y + R) without cancellation
  static ePlate(p, x, y, z, o) { const { s, n, z: zz } = Field.plateLocal(p, x, y, z), k = PHYS.K * p.s; let En = 0, Es = 0, Ez = 0;
    for (const [X, sx] of [[s + p.a, 1], [s - p.a, -1]]) for (const [Y, sy] of [[zz + p.h, 1], [zz - p.h, -1]]) { const R = Math.sqrt(X * X + Y * Y + n * n), sg = sx * sy;
      En += sg * Math.atan(X * Y / (n * R)); Es -= sg * Field.lnp(Y, R, X * X + n * n); Ez -= sg * Field.lnp(X, R, Y * Y + n * n); }
    En *= k; Es *= k; Ez *= k; o[0] += En * p.nrm.x + Es * p.u.x; o[1] += En * p.nrm.y + Es * p.u.y; o[2] += Ez; }
  static vPlate(p, x, y, z) { const { s, n, z: zz } = Field.plateLocal(p, x, y, z); let v = 0;
    for (const [X, sx] of [[s + p.a, 1], [s - p.a, -1]]) for (const [Y, sy] of [[zz + p.h, 1], [zz - p.h, -1]]) { const R = Math.sqrt(X * X + Y * Y + n * n);
      v += sx * sy * (X * Field.lnp(Y, R, X * X + n * n) + Y * Field.lnp(X, R, Y * Y + n * n) - n * Math.atan(X * Y / (n * R))); }
    return PHYS.K * p.s * v; }
  static ePairs(arr, x, y, z, o) { const K = PHYS.K; for (let i = 0; i < arr.length; i += 5) { const dx = x - arr[i], dy = y - arr[i + 1], a2 = arr[i + 4], q = arr[i + 3];
      const z1 = z - arr[i + 2], z2 = z + arr[i + 2], d2 = dx * dx + dy * dy, r1 = d2 + z1 * z1 + a2, r2 = d2 + z2 * z2 + a2, c1 = K * q / (r1 * Math.sqrt(r1)), c2 = K * q / (r2 * Math.sqrt(r2));
      o[0] += (c1 + c2) * dx; o[1] += (c1 + c2) * dy; o[2] += c1 * z1 + c2 * z2; } }
  // conductor panels: point pairs far away; within two panel sizes, the panel's flat rectangle (smooth right up to the surface)
  static ePan(arr, info, i0, x, y, z, o) { const K = PHYS.K; for (let i = 0; i < arr.length; i += 5) { const dx = x - arr[i], dy = y - arr[i + 1], q = arr[i + 3], d2 = dx * dx + dy * dy, near = 16 * arr[i + 4];
      const z1 = z - arr[i + 2], z2 = z + arr[i + 2], r1 = d2 + z1 * z1, r2 = d2 + z2 * z2;
      if (r1 < near || r2 < near) { const p = info[i0 + i / 5], t = Field._t3 || (Field._t3 = new Float64Array(3));
        Field.rectE(p, x, y, z, q / p.A, t); o[0] += t[0]; o[1] += t[1]; o[2] += t[2]; Field.rectE(p, x, y, -z, q / p.A, t); o[0] += t[0]; o[1] += t[1]; o[2] -= t[2]; continue; }
      const c1 = K * q / (r1 * Math.sqrt(r1)), c2 = K * q / (r2 * Math.sqrt(r2)); o[0] += (c1 + c2) * dx; o[1] += (c1 + c2) * dy; o[2] += c1 * z1 + c2 * z2; } }
  static vPan(arr, info, i0, x, y, z) { let v = 0; for (let i = 0; i < arr.length; i += 5) { const dx = x - arr[i], dy = y - arr[i + 1], q = arr[i + 3], d2 = dx * dx + dy * dy, near = 16 * arr[i + 4];
      for (const sg of [1, -1]) { const zz = z - sg * arr[i + 2], r2 = d2 + zz * zz; if (r2 < near) { const p = info[i0 + i / 5]; v += q / p.A * Field.rectV(p, x, y, sg * z); } else v += q / Math.sqrt(r2); } }
    return PHYS.K * v; }
  // the field of panel p's flat rectangle with surface density sig, into t (a 3-array; it is overwritten)
  static rectE(p, x, y, z, sig, t) { const dx = x - p.x, dy = y - p.y, dz = z - p.z, s = dx * p.e1.x + dy * p.e1.y + dz * p.e1.z, u = dx * p.e2.x + dy * p.e2.y + dz * p.e2.z; let n = dx * p.n0.x + dy * p.n0.y + dz * p.n0.z; if (Math.abs(n) < 1e-13) n = 1e-13;
    let En = 0, Es = 0, Eu = 0; for (const [X, sx] of [[s + p.ha, 1], [s - p.ha, -1]]) for (const [Y, sy] of [[u + p.hb, 1], [u - p.hb, -1]]) { const R = Math.sqrt(X * X + Y * Y + n * n), sg = sx * sy;
      En += sg * Math.atan(X * Y / (n * R)); Es -= sg * Field.lnp(Y, R, X * X + n * n); Eu -= sg * Field.lnp(X, R, Y * Y + n * n); }
    const k = PHYS.K * sig; t[0] = k * (En * p.n0.x + Es * p.e1.x + Eu * p.e2.x); t[1] = k * (En * p.n0.y + Es * p.e1.y + Eu * p.e2.y); t[2] = k * (En * p.n0.z + Es * p.e1.z + Eu * p.e2.z); }
  static vPairs(arr, x, y, z) { let v = 0; for (let i = 0; i < arr.length; i += 5) { const dx = x - arr[i], dy = y - arr[i + 1], a2 = arr[i + 4], d2 = dx * dx + dy * dy + a2, z1 = z - arr[i + 2], z2 = z + arr[i + 2];
      v += arr[i + 3] * (1 / Math.sqrt(d2 + z1 * z1) + 1 / Math.sqrt(d2 + z2 * z2)); } return PHYS.K * v; }

  // ---------------------------------------------------------------------------------------------
  // the total field at (x, y, z) into o (a 3-array); `skip` leaves out one part (by id); withCond=false leaves out the conductors
  Esum(x, y, z, o, skip, withCond) { o[0] = 0; o[1] = 0; o[2] = 0;
    for (const p of this.pts) if (p.id !== skip) Field.ePoint(p.q, p.x, p.y, p.z, x, y, z, o);
    for (const r of this.rods) if (r.id !== skip) Field.eRod(r, x, y, z, o);
    for (const g of this.rings) if (g.id !== skip) Field.eRing(g, x, y, z, o);
    for (const p of this.plates) if (p.id !== skip) Field.ePlate(p, x, y, z, o);
    if (this.uniId !== skip) { o[0] += this.uni.x; o[1] += this.uni.y; }
    for (const b of this.bodies) if (b.id !== skip) Field.ePairs(b.arr, x, y, z, o);
    if (withCond !== false && this.cpan && skip !== '#cond') { if (!skip) Field.ePan(this.cpan, this.cpanInfo, 0, x, y, z, o); else this.condParts(x, y, z, o, skip); }
    return o; }
  condE(c, x, y, z, o) { Field.ePan(this.cpan.subarray(c.i0 * 5, c.i1 * 5), this.cpanInfo, c.i0, x, y, z, o); }
  condParts(x, y, z, o, skip) { for (const c of this.conds) if (c.id !== skip) this.condE(c, x, y, z, o); }
  Vsum(x, y, z, withCond, skip) { let v = 0;
    for (const p of this.pts) if (p.id !== skip) { const r = Math.sqrt((x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2); v += r > 0 ? PHYS.K * p.q / r : Infinity * Math.sign(p.q); }
    for (const r of this.rods) if (r.id !== skip) v += Field.vRod(r, x, y, z);
    for (const g of this.rings) if (g.id !== skip) v += Field.vRing(g, x, y, z);
    for (const p of this.plates) if (p.id !== skip) v += Field.vPlate(p, x, y, z);
    if (this.uniId !== skip) v -= this.uni.x * x + this.uni.y * y;
    for (const b of this.bodies) if (b.id !== skip) v += Field.vPairs(b.arr, x, y, z);
    if (withCond !== false && this.cpan) for (const c of this.conds) if (c.id !== skip) v += Field.vPan(this.cpan.subarray(c.i0 * 5, c.i1 * 5), this.cpanInfo, c.i0, x, y, z);
    return v; }

  // ---- in the page ----
  // the conductor (and which of its regions) at a point of the page, or null
  metalAt(x, y, z) { for (const c of this.conds) { const r = z ? Field.region3(c.part, x, y, z) : Shape.region(c.part, x, y); if (r === 'material') return c; } return null; }
  // the region of a body at a point in space (the inflated body, its cavity the same shape scaled)
  static region3(b, x, y, z) { const dx = x - b.x, dy = y - b.y, r = Shape.r(b, Math.atan2(dy, dx)), d2 = dx * dx + dy * dy + z * z; if (d2 > r * r) return 'outside'; if (b.cav && d2 < b.cav * b.cav * r * r) return 'cavity'; return 'material'; }
  // the field (with its z part) and potential anywhere; z defaults to the page
  E(x, y, skip, z) { z = z || 0; const c = this.metalAt(x, y, z); if (c && c.id !== skip) return { x: 0, y: 0, z: 0, inMetal: true }; const o = this._o || (this._o = new Float64Array(3)); this.Esum(x, y, z, o, skip); return { x: o[0], y: o[1], z: Math.abs(o[2]) < 1e-12 * (Math.abs(o[0]) + Math.abs(o[1])) ? 0 : o[2] }; }
  V(x, y, z) { z = z || 0; const c = this.metalAt(x, y, z); if (c) return c.V; return this.Vsum(x, y, z); }
  // a fast in-page field for drawing: o gets [Ex, Ey]; returns the squared distance to the nearest point charge (for step control)
  Ef(x, y, o) { const t = this._t || (this._t = new Float64Array(3)); this.Esum(x, y, 0, t); o[0] = t[0]; o[1] = t[1]; let d = Infinity; for (const p of this.pts) d = Math.min(d, (x - p.x) ** 2 + (y - p.y) ** 2); return d; }

  // each source's part of the field at (x, y): [{ id, E }] (a conductor's part is its induced charge's field)
  contributions(x, y, skip, z) { z = z || 0; const out = [], o = new Float64Array(3);
    for (const part of this.scene.parts) { if (part.id === skip || !['charge', 'rod', 'ring', 'plates', 'uniform', 'insulator', 'conductor'].includes(part.kind)) continue; o[0] = o[1] = o[2] = 0;
      if (part.kind === 'charge') Field.ePoint(part.q, part.x, part.y, part.z || 0, x, y, z, o);
      else if (part.kind === 'rod') { for (const r of this.rods) if (r.id === part.id) Field.eRod(r, x, y, z, o); }
      else if (part.kind === 'ring') { for (const g of this.rings) if (g.id === part.id) Field.eRing(g, x, y, z, o); }
      else if (part.kind === 'plates') { for (const p of this.plates) if (p.id === part.id) Field.ePlate(p, x, y, z, o); }
      else if (part.kind === 'uniform') { o[0] = this.uni.x; o[1] = this.uni.y; }
      else if (part.kind === 'insulator') { for (const b of this.bodies) if (b.id === part.id) Field.ePairs(b.arr, x, y, z, o); }
      else if (part.kind === 'conductor') { const c = this.conds.find((k) => k.id === part.id); if (c) this.condE(c, x, y, z, o); }
      out.push({ id: part.id, E: { x: o[0], y: o[1], z: Math.abs(o[2]) < 1e-12 * (Math.abs(o[0]) + Math.abs(o[1])) ? 0 : o[2] } }); }
    return out; }

  // the force on each point charge: its parts (from every other source) and their sum
  forceOn(id) { const p = this.scene.get(id); if (!p || p.kind !== 'charge') return null; const parts = this.contributions(p.x, p.y, id, p.z || 0).map((c) => ({ id: c.id, F: V.mul(c.E, p.q) }));
    const net = parts.reduce((s, c) => V.add(s, c.F), { x: 0, y: 0, z: 0 }); return { parts, net }; }
  // energy of the point charges: the sum over pairs; plus each charge's energy in the field of the spread-out charge and uniform field
  energy() { const P = this.pts; let pairs = 0; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const r = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y, P[i].z - P[j].z); pairs += r > 0 ? PHYS.K * P[i].q * P[j].q / r : Infinity; }
    let ext = 0; const others = this.rods.length || this.rings.length || this.plates.length || this.bodies.length || this.uniId;
    if (others) for (const p of P) { let v = 0; for (const r of this.rods) v += Field.vRod(r, p.x, p.y, p.z); for (const g of this.rings) v += Field.vRing(g, p.x, p.y, p.z); for (const pl of this.plates) v += Field.vPlate(pl, p.x, p.y, p.z);
      for (const b of this.bodies) v += Field.vPairs(b.arr, p.x, p.y, p.z); v -= this.uni.x * p.x + this.uni.y * p.y; ext += p.q * v; }
    return { pairs, ext: others ? ext : null, cond: this.conds.length > 0 }; }

  // ---- Gauss: flux through the inflated closed surface of body g, and the charge it encloses ----
  static inside3(b, x, y, z) { const dx = x - b.x, dy = y - b.y, r = Shape.r(b, Math.atan2(dy, dx)); return dx * dx + dy * dy + z * z < r * r; }
  flux(g) { const pans = Field.mesh(g, 1, 96, 16, 1), o = new Float64Array(3); let phi = 0;
    for (const p of pans) { this.Esum(p.x, p.y, p.z, o); phi += 2 * (o[0] * p.nx + o[1] * p.ny + o[2] * p.nz) * p.A; }
    return phi; }
  enclosed(g) { let q = 0; const ins = (x, y, z) => Field.inside3(g, x, y, z);
    for (const p of this.pts) if (ins(p.x, p.y, p.z)) q += p.q;
    for (const r of this.rods) { const n = 400; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (ins(r.a.x + (r.b.x - r.a.x) * t, r.a.y + (r.b.y - r.a.y) * t, 0)) q += r.Q / n; } }
    for (const g2 of this.rings) { const n = 720, b = V.polar(Math.atan2(g2.a.y, g2.a.x) * 180 / Math.PI + 90); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n * 2 * Math.PI; if (ins(g2.c.x + g2.R * Math.cos(f) * b.x, g2.c.y + g2.R * Math.cos(f) * b.y, g2.R * Math.sin(f))) q += g2.Q / n; } }
    const zmax = Shape.rmax(g) * 1.01;
    for (const p of this.plates) { const ns = 200, nz = 200; for (let i = 0; i < ns; i++) { const s = -p.a + (i + 0.5) / ns * 2 * p.a, x = p.c.x + s * p.u.x, y = p.c.y + s * p.u.y;
        for (let j = 0; j < nz; j++) { const z = -zmax + (j + 0.5) / nz * 2 * zmax; if (ins(x, y, z)) q += p.s * (2 * p.a / ns) * (2 * zmax / nz); } } }
    for (const b of this.bodies) for (let i = 0; i < b.arr.length; i += 5) { if (ins(b.arr[i], b.arr[i + 1], b.arr[i + 2])) q += b.arr[i + 3]; if (ins(b.arr[i], b.arr[i + 1], -b.arr[i + 2])) q += b.arr[i + 3]; }
    if (this.cpan) for (let i = 0; i < this.cpan.length; i += 5) { if (ins(this.cpan[i], this.cpan[i + 1], this.cpan[i + 2])) q += this.cpan[i + 3]; if (ins(this.cpan[i], this.cpan[i + 1], -this.cpan[i + 2])) q += this.cpan[i + 3]; }
    return q; }

  // surface charge density along a conductor wall's outline in the page (from the panels on the equator), for drawing
  sigmaAlong(c, wi) { if (!this.cpanInfo) return []; return this.cpanInfo.filter((p) => p.ci === this.conds.indexOf(c) && p.wi === wi && p.band === 0).map((p) => ({ th: p.th, s: p.q / p.A })); }
}
