// =====================================================================
// Field -- B (and E) anywhere in 3D from everything on the bench, each
// source's part, and the forces and torques on the current-carrying parts.
//
//   long wire        exact: B = μ₀I/(2πρ), circling the wire (inside its 1.5 mm radius it falls to 0 at the middle)
//   segment          Biot–Savart for a straight piece, summed exactly: μ₀I/(4πρ)·(cos θ₁ − cos θ₂)
//   circular loop    exact everywhere (off the axis too), complete elliptic integrals K and E
//   square loop      four segments
//   solenoid         an ideal current sheet n = N/L, exact everywhere (Derby & Olbert 2010, via cel)
//   bar magnet       a uniformly magnetised cylinder: the same sheet with K = M = m / volume
//   point dipole     μ₀/(4π)·(3(m·r̂)r̂ − m)/r³ outside a 4 mm ball, uniform 2·μ₀/(4π)·m/r_c³ inside
//   moving charge    μ₀/(4π)·q v × r̂ / r² (fading to 0 inside 2 mm)
//   uniform B        B₀ everywhere, or in its box
// The page is a slice through all of this; nothing is flattened.
// =====================================================================
const Src = {
  RC: 0.002,                         // softening radius of a moving charge (m)
  wire(w) { const d = w.axis, c = w.pos, k = 2e-7 * w.I, a2 = Wire.A * Wire.A;
    return (x, y, z, o) => { const rx = x - c.x, ry = y - c.y, rz = z - c.z, s = rx * d.x + ry * d.y + rz * d.z, px = rx - s * d.x, py = ry - s * d.y, pz = rz - s * d.z, r2 = px * px + py * py + pz * pz;
      if (r2 < 1e-24) return; const f = k / Math.max(r2, a2); o[0] += f * (d.y * pz - d.z * py); o[1] += f * (d.z * px - d.x * pz); o[2] += f * (d.x * py - d.y * px); }; },
  segment(A, B, I) { const D = V.sub(B, A), L = V.len(D), d = V.mul(D, 1 / L), k = 1e-7 * I, a2 = Wire.A * Wire.A;
    return (x, y, z, o) => { const rx = x - A.x, ry = y - A.y, rz = z - A.z, s = rx * d.x + ry * d.y + rz * d.z, px = rx - s * d.x, py = ry - s * d.y, pz = rz - s * d.z, r2 = px * px + py * py + pz * pz;
      if (r2 < 1e-24) return; const q2 = Math.max(r2, a2), u = L - s, f = k * (u / Math.sqrt(u * u + q2) + s / Math.sqrt(s * s + q2)) / q2;
      o[0] += f * (d.y * pz - d.z * py); o[1] += f * (d.z * px - d.x * pz); o[2] += f * (d.x * py - d.y * px); }; },
  // a circular loop of radius R, current I (counter-clockwise seen from the tip of the unit axis u), centre c
  ring(c, u, R, I) { const C = PHYS.MU0 * I / Math.PI, a = Wire.A;
    const local = (zl, rho) => { // [Bρ, Bz] at height zl above the centre, distance rho from the axis
      if (rho < 1e-6 * R) { const s = R * R + zl * zl; return [3 * PHYS.MU0 * I * R * R * zl * rho / (4 * Math.pow(s, 2.5)), PHYS.MU0 * I * R * R / (2 * Math.pow(s, 1.5))]; }
      const r2 = R * R + rho * rho + zl * zl, al2 = r2 - 2 * R * rho, be2 = r2 + 2 * R * rho, be = Math.sqrt(be2), [K, E] = ellipKE(1 - al2 / be2);
      return [C * zl / (2 * al2 * be * rho) * (r2 * E - al2 * K), C / (2 * al2 * be) * ((R * R - rho * rho - zl * zl) * E + al2 * K)]; };
    return (x, y, z, o) => { const rx = x - c.x, ry = y - c.y, rz = z - c.z, zl = rx * u.x + ry * u.y + rz * u.z, px = rx - zl * u.x, py = ry - zl * u.y, pz = rz - zl * u.z, rho = Math.hypot(px, py, pz);
      let b, dw = Math.hypot(rho - R, zl);
      if (dw < a) { // inside the wire itself: the field at its surface, scaled down toward its middle
        const f = a / (dw || 1e-12), rr = R + (rho - R) * f, zz = zl * f; b = local(zz, rr); b = [b[0] * dw / a, b[1] * dw / a]; } else b = local(zl, rho);
      const ir = rho > 1e-15 ? b[0] / rho : 0; o[0] += ir * px + b[1] * u.x; o[1] += ir * py + b[1] * u.y; o[2] += ir * pz + b[1] * u.z; }; },
  // a cylindrical current sheet: radius a, length L, current per unit length K (A/m), centre c, axis u
  sheet(c, u, a, L, K) { const B0 = PHYS.MU0 * K / Math.PI, b = L / 2;
    const local = (zl, rho) => { let Br = 0, Bz = 0; const g = (a - rho) / (a + rho);
      for (const [zz, sg] of [[zl + b, 1], [zl - b, -1]]) { const den = Math.sqrt(zz * zz + (rho + a) * (rho + a)), al = a / den, be = zz / den;
        let k = Math.sqrt((zz * zz + (a - rho) * (a - rho)) / (zz * zz + (a + rho) * (a + rho))); if (k < 1e-9) k = 1e-9;
        Br += sg * al * cel(k, 1, 1, -1); Bz += sg * be * cel(k, g * g, 1, g); }
      return [B0 * Br, B0 * a / (a + rho) * Bz]; };
    return (x, y, z, o) => { const rx = x - c.x, ry = y - c.y, rz = z - c.z, zl = rx * u.x + ry * u.y + rz * u.z, px = rx - zl * u.x, py = ry - zl * u.y, pz = rz - zl * u.z, rho = Math.hypot(px, py, pz);
      const bb = local(zl, rho), ir = rho > 1e-15 ? bb[0] / rho : 0; o[0] += ir * px + bb[1] * u.x; o[1] += ir * py + bb[1] * u.y; o[2] += ir * pz + bb[1] * u.z; }; },
  dipole(c, m, rc) { const k = 1e-7;
    return (x, y, z, o) => { const rx = x - c.x, ry = y - c.y, rz = z - c.z, r2 = rx * rx + ry * ry + rz * rz;
      if (r2 < rc * rc) { const f = 2 * k / (rc * rc * rc); o[0] += f * m.x; o[1] += f * m.y; o[2] += f * m.z; return; }
      const r = Math.sqrt(r2), r3 = r2 * r, md = (m.x * rx + m.y * ry + m.z * rz) / r2; o[0] += k * (3 * md * rx - m.x) / r3; o[1] += k * (3 * md * ry - m.y) / r3; o[2] += k * (3 * md * rz - m.z) / r3; }; },
  moving(c, q, v) { const k = 1e-7 * q, rc = Src.RC;
    return (x, y, z, o) => { const rx = x - c.x, ry = y - c.y, rz = z - c.z, r2 = rx * rx + ry * ry + rz * rz; if (r2 < 1e-24) return; const r = Math.sqrt(r2), f = k / Math.max(r2 * r, rc * rc * rc);
      o[0] += f * (v.y * rz - v.z * ry); o[1] += f * (v.z * rx - v.x * rz); o[2] += f * (v.x * ry - v.y * rx); }; },
  uniform(u) { const B = u.vec; return (x, y, z, o) => { if (!u.inside({ x, y })) return; o[0] += B.x; o[1] += B.y; o[2] += B.z; }; },
  // the field function of any source part
  of(p) { switch (p.kind) {
      case 'wire': return Src.wire(p);
      case 'seg': return Src.segment(p.A, p.B, p.I);
      case 'loop': { if (p.shape === 'square') { const k = p.corners, fs = [0, 1, 2, 3].map((i) => Src.segment(k[i], k[(i + 1) % 4], p.N * p.I)); return (x, y, z, o) => { for (const f of fs) f(x, y, z, o); }; } return Src.ring(p.pos, p.axis, p.R, p.N * p.I); }
      case 'sol': return Src.sheet(p.pos, p.axis, p.R, p.L, p.K);
      case 'magnet': return p.shape === 'dipole' ? Src.dipole(p.pos, p.moment, Magnet.CORE) : Src.sheet(p.pos, p.axis, p.R, p.L, p.M);
      case 'charge': return Src.moving(p.pos, p.q, p.vel);
      case 'uniform': return Src.uniform(p);
      default: return null; } },
};

class Field {
  constructor(scene) { this.scene = scene; this.src = []; for (const p of scene.parts) { const f = p.isSource ? Src.of(p) : null; if (f) this.src.push({ id: p.id, part: p, f }); }
    this.efs = scene.ofKind('efield'); this.o = new Float64Array(3); }
  get empty() { return this.src.length === 0; }
  // the sum, into o (fast path for tracing)
  Bsum(x, y, z, o, skip) { o[0] = 0; o[1] = 0; o[2] = 0; for (const s of this.src) if (s.id !== skip) s.f(x, y, z, o); return o; }
  B(p, skip) { const o = this.Bsum(p.x, p.y, p.z || 0, this.o, skip); return { x: o[0], y: o[1], z: o[2] }; }
  contributions(p) { const out = []; for (const s of this.src) { const o = [0, 0, 0]; s.f(p.x, p.y, p.z || 0, o); out.push({ id: s.id, B: { x: o[0], y: o[1], z: o[2] } }); } return out; }
  E(p) { let e = V.zero(); for (const f of this.efs) if (f.inside(p)) e = V.add(e, f.vec); return e; }
  // ---- forces ----
  // on a moving charge: F = q(E + v × B)
  lorentz(q, r, v, skip) { const B = this.B(r, skip), E = this.E(r); return { F: V.mul(V.add(E, V.cross(v, B)), q), B, E, Fm: V.mul(V.cross(v, B), q), Fe: V.mul(E, q) }; }
  // on a straight piece A→B carrying I: ∫ I dl × B (from everything else), 8-point Gauss on 24 pieces
  segForce(A, B, I, skip, n) { const D = V.sub(B, A); let F = V.zero(); n = n || 24;
    for (let i = 0; i < n; i++) for (const g of GL8) { const t = (i + g.t) / n, p = V.at(A, D, t), b = this.B(p, skip); F = V.add(F, V.mul(V.cross(D, b), I * g.w / n)); } return F; }
  // on a long wire: the force per metre at the point it was put through, I d × B
  wireForce(w) { const B = this.B(w.pos, w.id); return { perL: V.mul(V.cross(w.axis, B), w.I), B }; }
  // on a loop: net force and torque about its centre, ∮ I dl × B and ∮ r × (I dl × B); square loops side by side
  loopForce(lp) { const I = lp.N * lp.I, c = lp.pos; let F = V.zero(), T = V.zero(); const sides = [];
    if (lp.shape === 'square') { const k = lp.corners; for (let s = 0; s < 4; s++) { const A = k[s], B = k[(s + 1) % 4], D = V.sub(B, A); let Fs = V.zero(), Ts = V.zero();
        for (let i = 0; i < 12; i++) for (const g of GL8) { const t = (i + g.t) / 12, p = V.at(A, D, t), dF = V.mul(V.cross(D, this.B(p, lp.id)), I * g.w / 12); Fs = V.add(Fs, dF); Ts = V.add(Ts, V.cross(V.sub(p, c), dF)); }
        sides.push({ A, B, mid: V.at(A, D, 0.5), F: Fs }); F = V.add(F, Fs); T = V.add(T, Ts); } }
    else { const [e1, e2] = lp.basis, n = 360; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 * Math.PI, r = V.add(V.mul(e1, lp.R * Math.cos(t)), V.mul(e2, lp.R * Math.sin(t))), dl = V.mul(V.add(V.mul(e1, -Math.sin(t)), V.mul(e2, Math.cos(t))), lp.R * 2 * Math.PI / n);
        const dF = V.mul(V.cross(dl, this.B(V.add(c, r), lp.id)), I); F = V.add(F, dF); T = V.add(T, V.cross(r, dF)); } }
    return { F, tau: T, m: lp.moment, sides, B: this.B(c, lp.id) }; }
  // on a magnet or a solenoid: torque m × B at its centre, force ∇(m·B) (central differences)
  dipoleForce(p) { const m = p.moment, c = p.pos, B = this.B(c, p.id), h = 0.0005, g = (d) => V.dot(m, this.B(V.add(c, d), p.id));
    const F = { x: (g({ x: h, y: 0, z: 0 }) - g({ x: -h, y: 0, z: 0 })) / (2 * h), y: (g({ x: 0, y: h, z: 0 }) - g({ x: 0, y: -h, z: 0 })) / (2 * h), z: (g({ x: 0, y: 0, z: h }) - g({ x: 0, y: 0, z: -h })) / (2 * h) };
    return { tau: V.cross(m, B), F, m, B, U: -V.dot(m, B) }; }
  // the flux of everything else's B through one turn of a loop, Φ = ∫ B·n̂ dA (8-point Gauss on 4 rings × 64 angles; a square: 24 × 24)
  flux(lp) { const n = lp.axis, [e1, e2] = lp.basis, c = lp.pos; let F = 0;
    if (lp.shape === 'square') { const s = 2 * lp.R; for (let i = 0; i < 3; i++) for (const gi of GL8) for (let j = 0; j < 3; j++) for (const gj of GL8) { const u = -lp.R + s * (i + gi.t) / 3, v = -lp.R + s * (j + gj.t) / 3; F += V.dot(this.B(V.add(c, V.add(V.mul(e1, u), V.mul(e2, v))), lp.id), n) * gi.w * gj.w * (s / 3) * (s / 3); } return F; }
    const M = 64; for (let i = 0; i < 4; i++) for (const g of GL8) { const r = lp.R * (i + g.t) / 4; for (let k = 0; k < M; k++) { const t = (k + 0.5) / M * 2 * Math.PI; F += V.dot(this.B(V.add(c, V.add(V.mul(e1, r * Math.cos(t)), V.mul(e2, r * Math.sin(t)))), lp.id), n) * r * g.w * (lp.R / 4) * (2 * Math.PI / M); } } return F; }
  // the EMF in a loop that moves with velocity v through everything else's (steady) field: ε = N ∮ (v × B)·dl, + the way a
  // positive current would run (counterclockwise seen from the tip of the axis). It equals −N dΦ/dt.
  emf(lp) { const v = lp.vel; if (!(V.len(v) > 0)) return 0; const pts = []; let sum = 0, big = 0;
    if (lp.shape === 'square') { const k = lp.corners, n = 240; for (let s = 0; s < 4; s++) { const D = V.mul(V.sub(k[(s + 1) % 4], k[s]), 1 / n); for (let i = 0; i < n; i++) pts.push([V.at(k[s], D, i + 0.5), D]); } }
    else { const [e1, e2] = lp.basis, n = 1440; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 * Math.PI; pts.push([V.add(lp.pos, V.add(V.mul(e1, lp.R * Math.cos(t)), V.mul(e2, lp.R * Math.sin(t)))), V.mul(V.add(V.mul(e1, -Math.sin(t)), V.mul(e2, Math.cos(t))), lp.R * 2 * Math.PI / n)]); } }
    for (const [p, dl] of pts) { const d = V.dot(V.cross(v, this.B(p, lp.id)), dl); sum += d; big += Math.abs(d); }
    return Math.abs(sum) < 1e-6 * big ? 0 : lp.N * sum; }
  // a field point inside a magnet or the core of a wire (for drawing)
  inside(p) { for (const s of this.src) { const q = s.part; if (q.kind === 'magnet' && q.shape === 'bar') { const r = V.sub(p, q.pos), u = q.axis, zl = V.dot(r, u), rho = V.len(V.sub(r, V.mul(u, zl))); if (Math.abs(zl) < q.L / 2 && rho < q.R) return q; } } return null; }
}
