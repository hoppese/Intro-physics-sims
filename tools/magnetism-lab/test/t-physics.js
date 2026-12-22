// The physics against hand calculations: every source's field (exact formulas, brute-force Biot–Savart sums),
// superposition and a zero-field point, q v × B, circles, periods and helices from the integrator, the velocity
// selector, forces on wires and segments, torque on a coil, Ampère's law, and the special functions under it all.
const L = require('./load.js'), { Scene, Part, Field, Src, Ampere, Motion, Wire, PHYS, V, cel, ellipKE, ok, near, rel, done } = L;
const MU0 = PHYS.MU0, cm = (x) => x / 100;
const scene = (parts) => { const s = new Scene(); for (const p of parts) s.add(Part.from(p)); return s; };
const field = (parts) => new Field(scene(parts));
// brute-force Biot–Savart over a closed or open polyline of world points carrying I
const bs = (pts, I, p) => { let B = V.zero(); for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dl = V.sub(b, a), m = V.mul(V.add(a, b), 0.5), r = V.sub(p, m), d = V.len(r); B = V.add(B, V.mul(V.cross(dl, r), 1e-7 * I / (d * d * d))); } return B; };
const line = (A, B, n) => { const out = []; for (let i = 0; i <= n; i++) out.push(V.at(A, V.sub(B, A), i / n)); return out; };
const circle = (c, u, R, n) => { const [e1, e2] = V.basis(u), out = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI; out.push(V.add(c, V.add(V.mul(e1, R * Math.cos(t)), V.mul(e2, R * Math.sin(t))))); } return out; };
const vrel = (a, b, tol, msg) => { const e = V.len(V.sub(a, b)) / Math.max(1e-300, V.len(b)); ok(e <= tol, msg + '  (rel err ' + e.toExponential(2) + ')'); };

// ---- the special functions ----
{ const quad = (kc, p, c, s) => { let n = 40000, t = 0; for (let i = 0; i < n; i++) { const f = (i + 0.5) / n * Math.PI / 2, co = Math.cos(f) ** 2, si = Math.sin(f) ** 2; t += (c * co + s * si) / ((co + p * si) * Math.sqrt(co + kc * kc * si)); } return t * Math.PI / 2 / n; };
  for (const a of [[0.3, 1, 1, -1], [0.3, 0.25, 1, 0.5], [0.7, 0, 1, 0], [0.05, 0.9, 1, 0.95], [0.5, 0.01, 1, 0.1], [0.95, 0.6, 1, 0.77]]) rel(cel(...a), quad(...a), 1e-9, 'cel(' + a.join(', ') + ') against direct quadrature');
  const [K, E] = ellipKE(0.5); rel(K, 1.854074677301372, 1e-13, 'K(m = 0.5)'); rel(E, 1.350643881047675, 1e-13, 'E(m = 0.5)'); }

// ---- a long straight wire: B = μ₀I/(2πr), circling it ----
{ const f = field([{ k: 'wire', x: 0, y: 0, tilt: 90, I: 6 }]);
  for (const r of [0.01, 0.03, 0.2]) { const B = f.B({ x: r, y: 0, z: 0.4 }); rel(B.y, MU0 * 6 / (2 * Math.PI * r), 1e-12, 'long wire: μ₀I/(2πr) at r = ' + r * 100 + ' cm'); ok(Math.abs(B.x) < 1e-20 && Math.abs(B.z) < 1e-20, 'and only round the wire (out-of-page current, point to its right: B along +y)'); }
  rel(f.B({ x: 0, y: 0.03, z: 0 }).x, -MU0 * 6 / (2 * Math.PI * 0.03), 1e-12, 'above it, B points −x (counter-clockwise seen from the tip of I)');
  const inside = f.B({ x: Wire.A / 2, y: 0, z: 0 }).y; rel(inside, MU0 * 6 / (2 * Math.PI * Wire.A) / 2, 1e-12, 'inside the wire B grows in proportion to r (uniform current)');
  const g = field([{ k: 'wire', x: 0.01, y: 0.02, z: 0, ang: 30, tilt: 40, I: -3 }]), d = V.dir(30, 40), P = { x: 0.05, y: -0.01, z: 0.03 }, r = V.sub(P, { x: 0.01, y: 0.02, z: 0 }), rp = V.sub(r, V.mul(d, V.dot(r, d)));
  vrel(g.B(P), V.mul(V.cross(d, rp), MU0 * -3 / (2 * Math.PI * V.dot(rp, rp))), 1e-12, 'a tilted wire with a negative current, anywhere in space'); }

// ---- a segment: exact sum against brute-force Biot–Savart, and the long-wire limit ----
{ const A = { x: -0.04, y: 0, z: 0 }, B = { x: 0.04, y: 0.01, z: 0.02 }, f = field([{ k: 'seg', ax: A.x, ay: A.y, az: A.z, bx: B.x, by: B.y, bz: B.z, I: 5 }]), pts = line(A, B, 40000);
  for (const P of [{ x: 0, y: 0.03, z: 0 }, { x: 0.07, y: -0.02, z: 0.01 }, { x: -0.06, y: 0, z: -0.03 }, { x: 0.01, y: 0.004, z: 0.012 }]) vrel(f.B(P), bs(pts, 5, P), 1e-6, 'segment at (' + [P.x, P.y, P.z].map((x) => x * 100).join(', ') + ') cm: exact sum = 40 000-piece Biot–Savart');
  const g = field([{ k: 'seg', ax: -0.04, ay: 0, az: 0, bx: 0.04, by: 0, bz: 0, I: 5 }]); rel(g.B({ x: 0, y: 0.03, z: 0 }).z, 1e-7 * 5 / 0.03 * 2 * 0.8, 1e-12, 'segment preset: μ₀I/(4πd)·(2 cos θ) = 26.7 µT');
  const h = field([{ k: 'seg', ax: -0.9, ay: 0, az: 0, bx: 0.9, by: 0, bz: 0, I: 5 }]); rel(h.B({ x: 0, y: 0.01, z: 0 }).z, 2e-7 * 5 / 0.01, 2e-4, 'a long segment gives the long-wire field'); }

// ---- a circular loop: centre, axis, and off the axis against brute force ----
{ const R = 0.04, I = 3, N = 2, f = field([{ k: 'loop', x: 0, y: 0, z: 0, ang: 0, tilt: 0, R, N, I }]);
  rel(f.B({ x: 0, y: 0, z: 0 }).x, MU0 * N * I / (2 * R), 1e-12, 'loop centre: μ₀NI/(2R)');
  for (const z of [0.02, 0.05, -0.03]) rel(f.B({ x: z, y: 0, z: 0 }).x, MU0 * N * I * R * R / (2 * Math.pow(R * R + z * z, 1.5)), 1e-12, 'loop axis at ' + z * 100 + ' cm: μ₀NIR²/(2(R² + z²)^{3/2})');
  const pts = circle({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, R, 20000);
  for (const P of [{ x: 0.02, y: 0.03, z: 0 }, { x: -0.01, y: 0.01, z: 0.035 }, { x: 0.005, y: 0.06, z: 0.02 }, { x: 0.001, y: 0.037, z: 0 }]) vrel(f.B(P), bs(pts, N * I, P), 2e-6, 'loop off its axis at (' + [P.x, P.y, P.z].map((x) => x * 100).join(', ') + ') cm: exact = 20 000-piece sum');
  // the same loop, turned: exact rotation of the field
  const g = field([{ k: 'loop', x: 0.01, y: -0.02, z: 0.01, ang: 50, tilt: 30, R, N: 1, I }]), u = V.dir(50, 30), pts2 = circle({ x: 0.01, y: -0.02, z: 0.01 }, u, R, 20000), P = { x: 0.05, y: 0.01, z: -0.02 }; vrel(g.B(P), bs(pts2, I, P), 2e-6, 'a turned loop, off its axis');
  const sq = field([{ k: 'loop', shape: 'square', x: 0, y: 0, ang: 0, tilt: 90, R: 0.03, N: 1, I: 2 }]); rel(sq.B({ x: 0, y: 0, z: 0 }).z, Math.SQRT2 * MU0 * 2 / (Math.PI * 0.03), 1e-12, 'square loop centre: √2·μ₀I/(πa) (a = half the side)');
  const far = 2, m = I * Math.PI * R * R; rel(field([{ k: 'loop', x: 0, y: 0, R, I }]).B({ x: far, y: 0, z: 0 }).x, 2e-7 * m / far ** 3, 1e-3, 'far along its axis a loop is a dipole: μ₀/(4π)·2m/r³'); }

// ---- a solenoid: μ₀nI inside, on and off the axis; the finite-length axis formula; against a stack of rings ----
{ const R = 0.02, Ls = 0.25, N = 300, I = 1.2, n = N / Ls, f = field([{ k: 'sol', x: 0, y: 0, z: 0, ang: 0, tilt: 0, R, L: Ls, N, I }]);
  rel(f.B({ x: 0, y: 0, z: 0 }).x, MU0 * n * I * (Ls / 2) / Math.hypot(Ls / 2, R), 1e-10, 'solenoid centre: μ₀nI·(L/2)/√((L/2)² + R²)');
  for (const x of [-0.08, 0.03, 0.11]) { const zp = x + Ls / 2, zm = x - Ls / 2; rel(f.B({ x, y: 0, z: 0 }).x, MU0 * n * I / 2 * (zp / Math.hypot(zp, R) - zm / Math.hypot(zm, R)), 1e-10, 'solenoid axis at x = ' + x * 100 + ' cm'); }
  const c = f.B({ x: 0, y: 0, z: 0 }).x; for (const [x, y, z] of [[0.05, 0.012, 0], [0.05, 0, 0.012], [-0.06, -0.008, 0.009]]) { const B = f.B({ x, y, z }); ok(Math.abs(B.x / c - 1) < 0.012 && Math.hypot(B.y, B.z) < 0.01 * c, 'off the axis inside, B is the same to about 1% (' + [x, y, z].map((v) => v * 100).join(', ') + ' cm): the old solenoid sim could not show this'); }
  ok(Math.abs(f.B({ x: 0, y: 2.5 * R, z: 0 }).x) < 0.03 * c, 'just outside the middle, B is a few % of the inside');
  rel(f.B({ x: Ls / 2, y: 0, z: 0 }).x, c / 2, 0.02, 'at an end, about half');
  const long = field([{ k: 'sol', x: 0, y: 0, R: 0.01, L: 0.6, N: 3000, I: 0.5 }]); rel(long.B({ x: 0.1, y: 0.005, z: 0 }).x, MU0 * 5000 * 0.5, 1e-3, 'a long solenoid: μ₀nI well inside, off the axis');
  const sheet = Src.sheet({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, R, Ls, n * I), M = 3000, rings = []; for (let i = 0; i < M; i++) rings.push(Src.ring({ x: -Ls / 2 + (i + 0.5) / M * Ls, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, R, I * N / M));
  for (const P of [[0.05, 0.012, 0], [0.12, 0.03, 0.01], [0, 0.03, 0], [0.3, 0.1, 0.05]]) { const a = [0, 0, 0], b = [0, 0, 0]; sheet(...P, a); for (const r of rings) r(...P, b); vrel({ x: a[0], y: a[1], z: a[2] }, { x: b[0], y: b[1], z: b[2] }, 1e-5, 'the current sheet = 3000 exact rings at (' + P.map((v) => v * 100).join(', ') + ') cm'); }
  const tilt = field([{ k: 'sol', x: 0.01, y: 0, z: 0, ang: 40, tilt: -25, R, L: Ls, N, I }]), u = V.dir(40, -25); rel(V.dot(tilt.B({ x: 0.01, y: 0, z: 0 }), u), c, 1e-10, 'a turned solenoid: the same field along its own axis'); }

// ---- magnets: a bar is a magnetised cylinder (its far field a dipole m), a point dipole ----
{ const m = 2.4, f = field([{ k: 'magnet', x: 0, y: 0, ang: 0, tilt: 0, R: 0.008, L: 0.06, m }]), d = field([{ k: 'magnet', shape: 'dipole', x: 0, y: 0, ang: 0, tilt: 0, m }]);
  for (const P of [{ x: 2, y: 0, z: 0 }, { x: 0, y: 2, z: 0 }, { x: 1.2, y: 1.2, z: 0.8 }]) vrel(f.B(P), d.B(P), 1e-3, 'a bar magnet far away is the dipole of the same m');
  rel(d.B({ x: 0.1, y: 0, z: 0 }).x, 2e-7 * m / 1e-3, 1e-12, 'dipole on its axis: μ₀/(4π)·2m/r³'); rel(d.B({ x: 0, y: 0.1, z: 0 }).x, -1e-7 * m / 1e-3, 1e-12, 'and side-on: −μ₀/(4π)·m/r³');
  ok(f.B({ x: 0, y: 0, z: 0 }).x > 0 && f.B({ x: 0, y: 0.05, z: 0 }).x < 0, 'inside the magnet B runs from S to N; beside it, back from N to S'); }

// ---- a moving charge ----
{ const f = field([{ k: 'charge', x: 0, y: 0, q: 2e-6, v: 3e5, ang: 0, tilt: 0 }]); rel(f.B({ x: 0, y: 0.02, z: 0 }).z, 1e-7 * 2e-6 * 3e5 / 4e-4, 1e-12, 'moving charge: μ₀/(4π)·qv/r² = 150 µT, out of the page (v × r̂ = x̂ × ŷ)');
  ok(V.len(f.B({ x: 0.03, y: 0, z: 0 })) === 0, 'and zero straight ahead'); const P = { x: 0.01, y: 0.02, z: -0.01 }, r = V.len(P); vrel(f.B(P), V.mul(V.cross({ x: 3e5, y: 0, z: 0 }, P), 1e-7 * 2e-6 / r ** 3), 1e-12, 'anywhere: μ₀/(4π)·q v × r̂ / r²'); }

// ---- superposition and a zero-field point ----
{ const f = field([{ k: 'wire', x: cm(-2.5), y: 0, tilt: 90, I: 4 }, { k: 'wire', x: cm(2.5), y: 0, tilt: 90, I: 6 }]);
  near(V.len(f.B({ x: cm(-0.5), y: 0, z: 0 })), 0, 1e-18, 'two wires the same way: B = 0 at I₁d/(I₁ + I₂) = 2.0 cm from the 4 A wire');
  rel(f.B({ x: 0, y: 0, z: 0 }).y, -1.6e-5, 1e-12, 'half-way: B = 3.20×10⁻⁵ − 4.80×10⁻⁵ = −1.60×10⁻⁵ T (the worked example)');
  const parts = f.contributions({ x: 0, y: 0, z: 0 }), sum = parts.reduce((a, c) => V.add(a, c.B), V.zero()); vrel(sum, f.B({ x: 0, y: 0, z: 0 }), 1e-14, 'the parts add up to the total'); }

// ---- forces on a moving charge, circles, periods and helices ----
{ const B = 0.05, v = 4e5, s = scene([{ k: 'uniform', B, ang: 0, tilt: -90 }, { k: 'particle', id: 'p1', sp: 'p', x: 0, y: cm(-8), v, ang: 0, tilt: 0 }]), f = new Field(s), p = s.get('p1');
  const L0 = f.lorentz(p.q, p.pos, p.vel); rel(L0.F.y, PHYS.E * v * B, 1e-12, 'proton moving +x in B into the page: F = qvB, along +y'); ok(Math.abs(L0.F.x) < 1e-30 && Math.abs(L0.F.z) < 1e-30, 'and nothing else');
  const e = Part.from({ k: 'particle', sp: 'e', v, ang: 0 }); ok(f.lorentz(e.q, e.pos, e.vel).F.y < 0, 'an electron the other way');
  const o = Motion.orbit(p.q, p.m, p.vel, L0.B); rel(o.r, PHYS.MP * v / (PHYS.E * B), 1e-12, 'r = mv/(|q|B) = 8.35 cm'); rel(o.T, 2 * Math.PI * PHYS.MP / (PHYS.E * B), 1e-12, 'T = 2πm/(|q|B) = 1.31 µs');
  const m = new Motion(s, f), q = m.ps[0]; let minD = Infinity, maxD = 0; while (m.t < o.T * 0.999) { m.step(Math.min(0.01, (o.T - m.t) / m.rate)); const d = V.dist(q.r, { x: 0, y: o.r - 0.08, z: 0 }); minD = Math.min(minD, d); maxD = Math.max(maxD, d); }
  m.step((o.T - m.t) / m.rate); rel(minD, o.r, 1e-4, 'the integrated path is a circle of radius r (closest)'); rel(maxD, o.r, 1e-4, '(farthest)'); ok(V.dist(q.r, p.pos) < 1e-4 * o.r, 'and after one period T it is back where it started'); rel(V.len(q.v), v, 1e-12, 'the speed never changes in a pure B field');
  // a helix: v at 60° to B
  const H = scene([{ k: 'uniform', B: 0.1, ang: 0, tilt: 0 }, { k: 'particle', id: 'p1', sp: 'p', x: cm(-12), y: 0, v: 4e5, ang: 0, tilt: 60 }]), hf = new Field(H), hp = H.get('p1'), ho = Motion.orbit(hp.q, hp.m, hp.vel, hf.B(hp.pos)), hm = new Motion(H, hf);
  rel(ho.r, PHYS.MP * 4e5 * Math.sin(Math.PI / 3) / (PHYS.E * 0.1), 1e-12, 'helix radius from v⊥ = v sin 60°'); while (hm.t < ho.T * 0.999) hm.step(Math.min(0.01, (ho.T - hm.t) / hm.rate)); hm.step((ho.T - hm.t) / hm.rate);
  rel(hm.ps[0].r.x - hp.x, ho.pitch, 1e-6, 'after one T it has moved one pitch v∥T along B'); near(hm.ps[0].r.y, 0, 1e-5 * ho.r, 'and is back on the same line along B'); }
// ---- the velocity selector ----
{ const mk = (v) => scene([{ k: 'uniform', B: 0.05, tilt: -90, region: 1, x: 0, y: 0, w: cm(28), h: cm(12) }, { k: 'efield', E: 2e4, ang: -90, region: 1, x: 0, y: 0, w: cm(28), h: cm(12) }, { k: 'particle', id: 'p1', sp: 'p', x: cm(-15), y: 0, v, ang: 0 }]);
  const s = mk(4e5), m = new Motion(s, new Field(s)); while (!m.ended && m.ps[0].r.x < 0.16 && m.t < 1e-5) m.step(0.05); near(m.ps[0].r.y, 0, 1e-9, 'v = E/B = 4.00×10⁵ m/s: straight through'); rel(V.len(m.ps[0].v), 4e5, 1e-9, 'at the same speed');
  const s2 = mk(6e5), m2 = new Motion(s2, new Field(s2)); while (!m2.ended && m2.ps[0].r.x < 0.16 && m2.t < 1e-5) m2.step(0.05); ok(m2.ps[0].r.y > 0.005, 'a faster proton is bent up (qv × B wins)');
  const s3 = mk(2.5e5), m3 = new Motion(s3, new Field(s3)); while (!m3.ended && m3.ps[0].r.x < 0.16 && m3.t < 1e-5) m3.step(0.05); ok(m3.ps[0].r.y < -0.005 || m3.ps[0].gone, 'a slower one is bent down (qE wins)'); }

// ---- forces on currents ----
{ const f = field([{ k: 'wire', id: 'w1', x: cm(-2.5), y: 0, tilt: 90, I: 4 }, { k: 'wire', id: 'w2', x: cm(2.5), y: 0, tilt: 90, I: 6 }]), w2 = f.scene.get('w2'), F = f.wireForce(w2).perL;
  rel(F.x, -MU0 * 4 * 6 / (2 * Math.PI * 0.05), 1e-12, 'parallel wires: F/L = μ₀I₁I₂/(2πd) = 9.60×10⁻⁵ N/m, toward the other (attract)');
  const g = field([{ k: 'wire', id: 'w1', x: cm(-3), y: 0, tilt: 90, I: 5 }, { k: 'wire', id: 'w2', x: cm(3), y: 0, tilt: 90, I: -5 }]); rel(g.wireForce(g.scene.get('w2')).perL.x, MU0 * 25 / (2 * Math.PI * 0.06), 1e-12, 'opposite currents repel: 8.33×10⁻⁵ N/m');
  const u = field([{ k: 'uniform', B: 0.04, tilt: -90 }, { k: 'seg', id: 's1', ax: cm(-6), ay: 0, bx: cm(6), by: 0, I: 2.5 }]), s1 = u.scene.get('s1'); vrel(u.segForce(s1.A, s1.B, s1.I, 's1'), V.mul(V.cross(V.sub(s1.B, s1.A), { x: 0, y: 0, z: -0.04 }), 2.5), 1e-12, 'a segment in a uniform field: F = IL × B = 0.0120 N up the page');
  // a segment beside a long wire: the piece-by-piece sum against a fine brute-force sum
  const w = field([{ k: 'wire', id: 'w1', x: 0, y: 0, tilt: 90, I: 10 }, { k: 'seg', id: 's1', ax: 0.01, ay: -0.02, az: 0, bx: 0.03, by: 0.03, bz: 0.01, I: 3 }]), s = w.scene.get('s1'); let Fb = V.zero(); const n = 20000;
  for (let i = 0; i < n; i++) { const a = V.at(s.A, V.sub(s.B, s.A), (i + 0.5) / n); Fb = V.add(Fb, V.mul(V.cross(V.mul(V.sub(s.B, s.A), 1 / n), w.B(a, 's1')), 3)); } vrel(w.segForce(s.A, s.B, s.I, 's1'), Fb, 1e-7, 'a segment in a wire’s field: the force summed piece by piece');
  // torque on a coil: τ = m × B, no net force, in a uniform field
  const t = field([{ k: 'uniform', B: 0.12, ang: 0, tilt: 0 }, { k: 'loop', id: 'L1', ang: 60, tilt: 0, shape: 'square', R: cm(2.5), N: 20, I: 1.5 }]), lp = t.scene.get('L1'), r = t.loopForce(lp);
  vrel(r.tau, V.cross(lp.moment, { x: 0.12, y: 0, z: 0 }), 1e-10, 'square coil: τ = m × B = 7.79×10⁻³ N·m (summed round the coil)'); rel(V.len(lp.moment), 20 * 1.5 * 0.0025, 1e-12, 'm = NIA = 0.0750 A·m²'); ok(V.len(r.F) < 1e-12 * V.len(r.tau) / 0.025, 'and no net force in a uniform field');
  ok(r.sides.length === 4 && V.len(V.add(r.sides[0].F, r.sides[2].F)) < 1e-12 && V.len(r.sides[1].F) > 0.01, 'opposite sides feel equal and opposite forces (a couple)');
  const c = field([{ k: 'uniform', B: 0.3, ang: 90, tilt: 0 }, { k: 'loop', id: 'L1', ang: 0, tilt: 20, R: cm(3), N: 5, I: 2 }]), cl = c.scene.get('L1'); vrel(c.loopForce(cl).tau, V.cross(cl.moment, { x: 0, y: 0.3, z: 0 }), 1e-8, 'a circular coil, tilted: τ = m × B');
  const d = field([{ k: 'uniform', B: 0.2, ang: 0, tilt: 0 }, { k: 'magnet', id: 'mag1', shape: 'dipole', ang: 90, tilt: 0, m: 0.6 }]); vrel(d.dipoleForce(d.scene.get('mag1')).tau, { x: 0, y: 0, z: -0.12 }, 1e-12, 'a magnet: τ = m × B'); }

// ---- Ampère's law ----
{ const amp = (parts) => { const s = scene(parts); return Ampere.of(new Field(s), s, s.amp); };
  let a = amp([{ k: 'wire', x: 0.01, y: 0.005, tilt: 90, I: 7.5 }, { k: 'wire', x: 0.075, y: 0.045, tilt: 90, I: 4 }, { k: 'amp', tilt: 90, shape: 'rect', w: 0.08, h: 0.06 }]);
  rel(a.circ, MU0 * 7.5, 1e-10, 'rectangle round one wire (another outside): Σ B∥Δl = μ₀I_enc = 9.42×10⁻⁶ T·m'); rel(a.Ienc, 7.5, 1e-12, 'I_enc counts only the wire inside');
  a = amp([{ k: 'wire', x: 0.003, y: -0.004, tilt: 90, I: 5 }, { k: 'amp', tilt: 90, shape: 'circle', R: 0.03 }]); rel(a.circ, MU0 * 5, 1e-12, 'circle round a wire, off-centre');
  a = amp([{ k: 'wire', x: 0.003, y: -0.004, tilt: 90, I: 5 }, { k: 'amp', tilt: -90, shape: 'circle', R: 0.03 }]); rel(a.circ, -MU0 * 5, 1e-12, 'the other way round (normal into the page): minus');
  a = amp([{ k: 'wire', x: 0.06, y: 0, tilt: 90, I: 5 }, { k: 'amp', tilt: 90, shape: 'circle', R: 0.03 }]); near(a.circ, 0, 1e-18, 'a loop that encloses nothing: 0'); ok(a.Ienc === 0, 'and I_enc = 0');
  a = amp([{ k: 'wire', x: 0, y: 0, z: 0, ang: 20, tilt: 70, I: 3 }, { k: 'amp', x: 0.005, y: 0.002, z: 0.01, ang: 0, tilt: 50, shape: 'rect', w: 0.05, h: 0.04 }]); rel(a.circ, MU0 * 3, 1e-9, 'a tilted loop round a tilted wire'); rel(a.Ienc, 3, 1e-12, '(the wire crosses its surface once)');
  a = amp([{ k: 'sol', R: 0.02, L: 0.25, N: 300, I: 1.2 }, { k: 'amp', x: 0, y: 0.02, tilt: 90, shape: 'rect', w: 0.06, h: 0.03 }]); rel(a.circ, a.mu0I, 1e-9, 'solenoid: a rectangle through its wall, Σ B∥Δl = μ₀I_enc'); rel(a.Ienc, 1200 * 1.2 * 0.06, 1e-9, 'I_enc = nIw = 86.4 A');
  a = amp([{ k: 'sol', x: 0.01, R: 0.02, L: 0.2, N: 200, I: 1.5, ang: 30, tilt: 20 }, { k: 'amp', x: 0.03, y: 0.04, z: 0.01, shape: 'circle', R: 0.05, ang: 100, tilt: 10 }]); rel(a.circ, a.mu0I, 1e-6, 'a turned solenoid and a turned circle (the circle cuts through the current sheet)'); ok(Math.abs(a.Ienc) > 1, '(that one does catch some windings: ' + a.Ienc.toFixed(2) + ' A)');
  a = amp([{ k: 'loop', R: 0.03, N: 3, I: 2 }, { k: 'amp', x: 0, y: 0.03, tilt: 90, shape: 'circle', R: 0.01 }]); rel(a.circ, MU0 * 6, 1e-10, 'round one side of a 3-turn loop: μ₀NI');
  a = amp([{ k: 'magnet', R: 0.008, L: 0.06, m: 2.4 }, { k: 'amp', x: 0, y: 0.008, tilt: 90, shape: 'rect', w: 0.03, h: 0.01 }]); rel(a.circ, a.mu0I, 1e-7, 'a bar magnet: its surface current K = M obeys it too');
  a = amp([{ k: 'seg', ax: -0.02, ay: 0, az: -0.02, bx: 0.01, by: 0.01, bz: 0.03, I: 4 }, { k: 'amp', tilt: 90, shape: 'circle', R: 0.03 }]); ok(a.notes.includes('seg') && Math.abs(a.circ - a.mu0I) > 1e-3 * Math.abs(a.mu0I), 'a lone segment breaks Ampère’s law, and the bench says so'); }
// ---- flux through a loop (the start of induction) ----
{ const f = field([{ k: 'uniform', B: 0.06, ang: 0, tilt: 0 }, { k: 'loop', id: 'L1', ang: 35, tilt: 0, R: 0.05, I: 0 }, { k: 'loop', id: 'L2', shape: 'square', ang: -20, tilt: 30, R: 0.04, I: 0 }]), a = f.scene.get('L1'), c = f.scene.get('L2');
  rel(f.flux(a), 0.06 * Math.PI * 0.0025 * Math.cos(35 * Math.PI / 180), 1e-12, 'Φ = BA cos θ through a tilted circle in a uniform field'); rel(f.flux(c), 0.06 * 0.0064 * Math.cos(20 * Math.PI / 180) * Math.cos(30 * Math.PI / 180), 1e-12, 'and through a tilted square');
  const g = field([{ k: 'loop', id: 'A', x: 0, R: 0.04, I: 3 }, { k: 'loop', id: 'C', x: 0.06, R: 0.01, I: 0 }]), Bx = g.B({ x: 0.06, y: 0, z: 0 }, 'C').x; const R1 = 0.04, R2 = 0.01, d = 0.06, k2 = 4 * R1 * R2 / ((R1 + R2) ** 2 + d * d), k = Math.sqrt(k2), [K, E] = ellipKE(k2), M = MU0 * Math.sqrt(R1 * R2) * ((2 / k - k) * K - 2 / k * E);
  rel(g.flux(g.scene.get('C')), M * 3, 1e-8, 'a coil on another loop’s axis: Φ = M I, with Maxwell’s exact mutual inductance of two coaxial rings'); void Bx; }

// ---- found 2026-12-07: in a very strong field (an electron a few µm across in 1 T) a frame needed more than the 6000
// pieces allowed, so the particle fell behind the clock; the step is now shortened instead ----
{ const sc = Scene.from({ v: 1, parts: [{ k: 'uniform', B: 1, tilt: -90 }, { k: 'particle', id: 'p1', sp: 'e', v: 1e6, ang: 0 }] }), f = new Field(sc), m = new Motion(sc, f);
  for (let i = 0; i < 3; i++) m.step(0.05); const p = m.get('p1'), q = sc.get('p1').q, M = sc.get('p1').m, r = M * 1e6 / (Math.abs(q) * 1), om = Math.abs(q) * 1 / M, th = om * m.t;
  // electron (q < 0), B into the page, starting at the origin moving +x: F = q v × B points -y, so it circles clockwise below
  const ex = { x: r * Math.sin(th), y: -r * (1 - Math.cos(th)), z: 0 };
  ok(m.t > 0 && V.dist(p.r, ex) < 0.02 * r, 'electron in 1 T: where it is matches the exact circle at the clock’s time (off by ' + (V.dist(p.r, ex) / r).toExponential(1) + ' of r)');
  near(V.len(p.v), 1e6, 1e-6, 'and its speed is kept'); }
done('t-physics');
