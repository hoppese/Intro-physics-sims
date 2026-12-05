// The physics against hand calculations and exact results.
const L = require('./load.js'), { Scene, Part, Field, PHYS, V, ellipKE, ok, near, rel, done } = L;
const K = PHYS.K, cm = (x) => x / 100, nC = (q) => q * 1e-9;
const mk = (parts) => { const s = new Scene(); for (const p of parts) s.add(Part.from(p)); return s; };
const field = (parts) => new Field(mk(parts));

// ---- Coulomb's law: two charges (third law), by hand ----
{ const f = field([{ k: 'charge', x: cm(-4), y: 0, q: nC(3) }, { k: 'charge', x: cm(4), y: 0, q: nC(-5) }]);
  const want = 8.9875517923e9 * 3e-9 * 5e-9 / 0.08 ** 2;                      // 2.1067e-5 N, attractive
  const F1 = f.forceOn('q1').net, F2 = f.forceOn('q2').net;
  rel(F1.x, want, 1e-12, 'Coulomb: the force on q1 is 1/(4 pi eps0) |q1 q2| / r^2, toward q2'); near(F1.y, 0, 1e-20, 'along the line joining them');
  rel(F2.x, -want, 1e-12, 'Newton 3: the force on q2 is equal and opposite'); }

// ---- three charges: superposition of forces, by hand ----
{ const f = field([{ k: 'charge', x: 0, y: 0, q: nC(2) }, { k: 'charge', x: cm(3), y: 0, q: nC(-4) }, { k: 'charge', x: 0, y: cm(4), q: nC(6) }]);
  const F = f.forceOn('q1'); // from q2 (attractive, +x): K 8e-18/9e-4; from q3 (repulsive, −y): K 12e-18/16e-4
  rel(F.net.x, K * 8e-18 / 9e-4, 1e-12, 'three charges: x part from q2'); rel(F.net.y, -K * 12e-18 / 16e-4, 1e-12, 'three charges: y part from q3');
  ok(F.parts.length === 2 && F.parts.some((p) => p.id === 'q2') && F.parts.some((p) => p.id === 'q3'), 'the force is listed part by part');
  const s = F.parts.reduce((a, p) => V.add(a, p.F), { x: 0, y: 0 }); near(s.x, F.net.x, 1e-20, 'the parts add to the net force'); }

// ---- the field and potential of two charges at P: the Info panel's worked example ----
{ const f = field([{ k: 'charge', x: 0, y: 0, q: nC(3) }, { k: 'charge', x: cm(8), y: 0, q: nC(-5) }]);
  const E = f.E(0, cm(6)), E1 = K * 3e-9 / 0.06 ** 2, E2 = K * 5e-9 / 0.1 ** 2;
  rel(E.x, 0.8 * E2, 1e-12, 'worked example: Ex = 0.80 E2'); rel(E.y, E1 - 0.6 * E2, 1e-12, 'worked example: Ey = E1 − 0.60 E2');
  near(Math.hypot(E.x, E.y), 5992, 1, 'worked example: |E| = 5.99×10³ N/C (8.99×10⁹ gives 5994)'); near(Math.atan2(E.y, E.x) * 180 / Math.PI, 53.1, 0.1, 'at 53° above +x');
  near(f.V(0, cm(6)), 0, 1e-6, 'worked example: V at P is zero though E is not'); }
// ---- the potential of one charge ----
{ const f = field([{ k: 'charge', x: cm(1), y: cm(2), q: nC(-7) }]); rel(f.V(cm(4), cm(6)), K * -7e-9 / 0.05, 1e-12, 'V = 1/(4 pi eps0) q / r'); }

// ---- the zero-field point of two like charges ----
{ const f = field([{ k: 'charge', x: cm(-6), y: 0, q: nC(2) }, { k: 'charge', x: cm(6), y: 0, q: nC(8) }]);
  ok(Math.hypot(f.E(cm(-2), 0).x, f.E(cm(-2), 0).y) < 1e-9 * K * 2e-9 / 0.04 ** 2, 'E = 0 at 4 cm from the 2 nC charge (r1/r2 = sqrt(q1/q2))');
  ok(f.E(cm(-2.5), 0).x > 0 && f.E(cm(-1.5), 0).x < 0, 'and the field turns round there'); ok(f.V(cm(-2), 0) > 100, 'while V there is not zero'); }

// ---- a dipole's far field falls off as 1/r³ ----
{ const d = cm(2), q = nC(4), f = field([{ k: 'charge', x: -d / 2, y: 0, q }, { k: 'charge', x: d / 2, y: 0, q: -q }]), p = q * d;
  const ax = (r) => Math.hypot(f.E(r, 0).x, f.E(r, 0).y), bi = (r) => Math.hypot(f.E(0, r).x, f.E(0, r).y);
  rel(ax(1) / ax(2), 8, 2e-3, 'dipole on its axis: doubling r divides E by 8'); rel(bi(1) / bi(2), 8, 2e-3, 'dipole on its bisector: doubling r divides E by 8');
  rel(ax(1.5), 2 * K * p / 1.5 ** 3, 1e-3, 'dipole axis field 2 p /(4 pi eps0 r^3)'); rel(bi(1.5), K * p / 1.5 ** 3, 1e-3, 'dipole bisector field p /(4 pi eps0 r^3)');
  near(f.V(0, 0.5), 0, 1e-9, 'V = 0 everywhere on the bisector'); }

// ---- plates: sigma/eps0 between large plates, nearly zero outside; one sheet sigma/(2 eps0) ----
{ const sig = 3e-8, f = field([{ k: 'plates', x: 0, y: 0, ang: 0, L: 10, d: cm(2), sigma: sig, n: 2 }]);
  // (the plates are 10 m by Plates.DEPTH, 2 cm apart: "large")
  rel(f.E(0, 0).x, sig / PHYS.EPS0, 0.005, 'between large plates E = sigma/eps0'); near(f.E(0, 0).y, 0, 1e-6, 'straight across');
  ok(Math.abs(f.E(cm(5), 0).x) < 0.03 * sig / PHYS.EPS0, 'outside the plates E is nearly zero');
  rel(f.V(-cm(0.5), 0) - f.V(cm(0.5), 0), sig / PHYS.EPS0 * cm(1), 0.005, 'Delta V = E d between them');
  const g = field([{ k: 'plates', x: 0, y: 0, ang: 0, L: 10, sigma: sig, n: 1 }]); rel(g.E(cm(1), 0).x, sig / (2 * PHYS.EPS0), 0.005, 'one large sheet: sigma/(2 eps0)'); rel(g.E(-cm(1), 0).x, -sig / (2 * PHYS.EPS0), 0.005, 'pointing away on both sides');
  // the rectangle formulas against a brute-force sum, off the page too
  const h = field([{ k: 'plates', x: cm(1), y: cm(-1), ang: 30, L: cm(8), sigma: sig, n: 1 }]), pl = h.plates[0], o = new Float64Array(3), pt = [0.03, 0.02, 0.15];
  h.Esum(pt[0], pt[1], pt[2], o); let ex = 0, ey = 0, ez = 0, v = 0; const ns = 300, nz = 3000;
  for (let i = 0; i < ns; i++) for (let j = 0; j < nz; j++) { const s = -pl.a + (i + 0.5) / ns * 2 * pl.a, z = -pl.h + (j + 0.5) / nz * 2 * pl.h, x = pl.c.x + s * pl.u.x, y = pl.c.y + s * pl.u.y, dq = sig * (2 * pl.a / ns) * (2 * pl.h / nz);
    const dx = pt[0] - x, dy = pt[1] - y, dz = pt[2] - z, r = Math.hypot(dx, dy, dz); ex += K * dq * dx / r ** 3; ey += K * dq * dy / r ** 3; ez += K * dq * dz / r ** 3; v += K * dq / r; }
  rel(o[0], ex, 2e-3, 'plate field x vs brute force'); rel(o[1], ey, 2e-3, 'plate field y vs brute force'); rel(o[2], ez, 2e-3, 'plate field z vs brute force'); rel(h.Vsum(pt[0], pt[1], pt[2]), v, 2e-3, 'plate potential vs brute force'); }

// ---- rod and ring: exact formulas against sums of many small charges ----
{ const Q = nC(8), rod = { k: 'rod', x: cm(1), y: cm(2), ang: 25, L: cm(12), Q }, f = field([rod]), r = f.rods[0], o = new Float64Array(3);
  for (const pt of [[0.03, 0.06, 0], [0.12, -0.02, 0.01], [-0.09, 0.0, 0.0], [0.01, 0.025, 0]]) { let ex = 0, ey = 0, ez = 0, v = 0; const n = 20000;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = r.a.x + (r.b.x - r.a.x) * t, y = r.a.y + (r.b.y - r.a.y) * t, dx = pt[0] - x, dy = pt[1] - y, dz = pt[2], d = Math.hypot(dx, dy, dz); ex += K * Q / n * dx / d ** 3; ey += K * Q / n * dy / d ** 3; ez += K * Q / n * dz / d ** 3; v += K * Q / n / d; }
    f.Esum(pt[0], pt[1], pt[2], o); rel(Math.hypot(o[0] - ex, o[1] - ey, o[2] - ez) + Math.hypot(ex, ey, ez), Math.hypot(ex, ey, ez), 1e-4, 'rod field at ' + pt + ' vs the sum'); rel(f.Vsum(pt[0], pt[1], pt[2]), v, 1e-4, 'rod potential at ' + pt); } }
{ const Q = nC(8), R = cm(4), f = field([{ k: 'ring', x: 0, y: 0, ang: 30, R, Q }]), g = f.rings[0], o = new Float64Array(3);
  // on the axis: E = (1/(4 pi eps0)) Q x / (x² + R²)^(3/2), strongest at x = R/√2
  const onAxis = (x) => { const e = f.E(x * g.a.x, x * g.a.y); return e.x * g.a.x + e.y * g.a.y; };
  rel(onAxis(cm(3)), K * Q * 0.03 / (0.03 ** 2 + R * R) ** 1.5, 1e-9, 'ring on its axis'); near(onAxis(0), 0, 1e-6, 'zero at the centre of the ring');
  ok(onAxis(R / Math.SQRT2) > onAxis(R / Math.SQRT2 * 0.95) && onAxis(R / Math.SQRT2) > onAxis(R / Math.SQRT2 * 1.05), 'strongest at x = R/sqrt 2');
  const b = V.polar(30 + 90);
  for (const pt of [[0.05, 0.03, 0], [0.01, -0.02, 0.015], [-0.07, 0.01, 0]]) { let ex = 0, ey = 0, ez = 0, v = 0; const n = 20000;
    for (let i = 0; i < n; i++) { const ph = (i + 0.5) / n * 2 * Math.PI, x = R * Math.cos(ph) * b.x, y = R * Math.cos(ph) * b.y, z = R * Math.sin(ph), dx = pt[0] - x, dy = pt[1] - y, dz = pt[2] - z, d = Math.hypot(dx, dy, dz);
      ex += K * Q / n * dx / d ** 3; ey += K * Q / n * dy / d ** 3; ez += K * Q / n * dz / d ** 3; v += K * Q / n / d; }
    f.Esum(pt[0], pt[1], pt[2], o); rel(Math.hypot(o[0] - ex, o[1] - ey, o[2] - ez) + Math.hypot(ex, ey, ez), Math.hypot(ex, ey, ez), 1e-5, 'ring field at ' + pt + ' vs the sum'); rel(f.Vsum(pt[0], pt[1], pt[2]), v, 1e-6, 'ring potential at ' + pt); } }
{ const [Kk, Ek] = ellipKE(0.5); near(Kk, 1.8540746773013719, 1e-13, 'K(0.5)'); near(Ek, 1.3506438810476755, 1e-13, 'E(0.5)'); }

// ---- energy of an assembly: the sum over pairs, by hand ----
{ const f = field([{ k: 'charge', x: cm(-4), y: cm(-2), q: nC(2) }, { k: 'charge', x: cm(4), y: cm(-2), q: nC(3) }, { k: 'charge', x: 0, y: cm(4), q: nC(-4) }]);
  const r12 = 0.08, r13 = Math.hypot(0.04, 0.06), r23 = r13, want = K * (6e-18 / r12 - 8e-18 / r13 - 12e-18 / r23);
  rel(f.energy().pairs, want, 1e-12, 'U = sum over pairs of qi qj /(4 pi eps0 rij)'); ok(f.energy().ext === null, 'no other sources: nothing else to add');
  // and U is the work to bring the third charge in: q3 V(r3) from the other two
  const g = field([{ k: 'charge', x: cm(-4), y: cm(-2), q: nC(2) }, { k: 'charge', x: cm(4), y: cm(-2), q: nC(3) }]); rel(want - g.energy().pairs, -4e-9 * g.V(0, cm(4)), 1e-12, 'adding q3 adds q3 V'); }

// ---- E is minus the slope of V ----
{ const f = field([{ k: 'charge', x: cm(-3), y: cm(1), q: nC(5) }, { k: 'rod', x: cm(4), y: cm(-3), ang: 60, L: cm(6), Q: nC(-3) }, { k: 'ring', x: cm(-2), y: cm(-5), R: cm(2), Q: nC(2) }, { k: 'uniform', E: 1500, ang: 20 }]);
  const h = 1e-6; for (const [x, y] of [[0.02, 0.03], [-0.05, -0.01], [0.07, 0.04]]) { const E = f.E(x, y), gx = -(f.V(x + h, y) - f.V(x - h, y)) / (2 * h), gy = -(f.V(x, y + h) - f.V(x, y - h)) / (2 * h);
    rel(Math.hypot(E.x - gx, E.y - gy) + Math.hypot(E.x, E.y), Math.hypot(E.x, E.y), 1e-5, 'E = −grad V at (' + x + ', ' + y + ')'); } }

// ---- conductors (the boundary solve) against image charges and Gauss ----
{ const R = cm(4), Q = nC(5), f = field([{ k: 'conductor', x: 0, y: 0, R, Q }]); const c = f.conds[0];
  rel(c.V, K * Q / R, 0.005, 'a charged conducting sphere is at V = Q/(4 pi eps0 R)'); rel(c.Qnet, Q, 1e-9, 'with its net charge'); rel(f.E(cm(9), cm(2)).x / (K * Q / 0.0085 * 0.09 / Math.sqrt(0.0085)), 1, 0.005, 'outside it looks like a point charge');
  const o = new Float64Array(3); f.Esum(cm(1), cm(1), 0, o); ok(Math.hypot(o[0], o[1]) < 2e-3 * K * Q / R ** 2, 'inside the metal the field is (all but) zero'); }
for (const d of [cm(6), cm(9)]) { const R = cm(4), q = nC(5), f = field([{ k: 'conductor', x: 0, y: 0, R }, { k: 'charge', x: d, y: 0, q }]);
  const want = K * q * q * (R / d ** 3 - R * d / (d * d - R * R) ** 2); rel(f.forceOn('q1').net.x, want, 0.015, 'charge ' + d * 100 + ' cm from a neutral conducting sphere: the image-charge force');
  near(f.conds[0].Qnet, 0, 1e-15, 'which stays neutral'); const o = new Float64Array(3); f.Esum(-cm(1), cm(1), 0, o); ok(Math.hypot(o[0], o[1]) < 0.01 * K * q / d ** 2, 'and has no field deep inside');
  // just outside, the field meets the surface at right angles
  // (half a millimetre out, wherever the field is not small: lines leave the surface 1 px out)
  const es = []; for (let th = 1; th < 360; th += 4) { const n = V.polar(th), p = V.mul(n, R + 0.0005); es.push({ th, n, e: f.E(p.x, p.y) }); } const mx = Math.max(...es.map((x) => Math.hypot(x.e.x, x.e.y)));
  let worst = 0, at = 0; for (const { th, n, e } of es) { const m = Math.hypot(e.x, e.y); if (m < 0.2 * mx) continue; const ang = Math.acos(Math.abs(V.dot(e, n)) / m) * 180 / Math.PI; if (ang > worst) { worst = ang; at = th; } }
  ok(worst < 10, 'the field meets the surface at right angles (worst ' + worst.toFixed(1) + '° off, at ' + at + '°)'); }
{ const R = cm(4), q = nC(5), d = cm(8), f = field([{ k: 'conductor', x: 0, y: 0, R, ground: 1 }, { k: 'charge', x: d, y: 0, q }]);
  rel(f.conds[0].Qnet, -q * R / d, 0.015, 'grounded sphere: induced charge −qR/d'); near(f.conds[0].V, 0, 1e-9, 'at V = 0'); rel(f.forceOn('q1').net.x, -K * q * q * R * d / (d * d - R * R) ** 2, 0.015, 'grounded sphere: image force'); }
{ const f = field([{ k: 'conductor', x: 0, y: 0, R: cm(6), cav: 0.5 }, { k: 'charge', x: cm(1), y: 0, q: nC(4) }]), c = f.conds[0];
  rel(c.wallQ[1], -nC(4), 0.02, 'a charge in a cavity: the cavity wall takes −q'); rel(c.wallQ[0], nC(4), 0.02, 'and the outside +q');
  const r = Math.hypot(0.1, 0.03), e = f.E(0.1, 0.03); rel(Math.hypot(e.x, e.y), K * 4e-9 / r / r, 0.01, 'outside, the field of a point charge at the centre, wherever the charge sits inside'); }
{ const f = field([{ k: 'conductor', x: 0, y: 0, R: cm(6), cav: 0.5 }, { k: 'charge', x: cm(11), y: cm(2), q: nC(6) }]), e = f.E(-cm(0.5), cm(1)), e1 = K * 6e-9 / ((0.115) ** 2 + 0.01 ** 2);
  ok(Math.hypot(e.x, e.y) < 0.003 * e1, 'shielding: an empty cavity has (all but) no field from the charge outside'); }
{ const f = field([{ k: 'conductor', x: 0, y: 0, R: cm(4.5), shape: 'potato', seed: 3 }, { k: 'uniform', E: 3000, ang: 0 }]); const o = new Float64Array(3); f.Esum(cm(0.5), cm(0.5), 0, o);
  ok(Math.hypot(o[0], o[1]) < 0.01 * 3000, 'a potato-shaped conductor in a uniform field: no field inside'); near(f.conds[0].Qnet, 0, 1e-15, 'and it stays neutral'); }

// ---- insulator: its charge stays spread through it ----
{ const R = cm(4), Q = nC(6), f = field([{ k: 'insulator', x: 0, y: 0, R, Q }]);
  rel(f.E(cm(9), 0).x, K * Q / 0.0081, 0.01, 'a charged insulating sphere: outside, like a point charge'); rel(f.E(cm(2), 0).x, K * Q * 0.02 / R ** 3, 0.06, 'inside, E grows with r (Q r /(4 pi eps0 R³))'); ok(Math.hypot(f.E(0, 0).x, f.E(0, 0).y) < 0.02 * K * Q / R ** 2, 'zero at its centre'); }

// ---- Gauss: the flux through a closed surface is Q_enc/eps0 ----
{ const g = { k: 'gauss', x: 0, y: 0, R: cm(5) }, f = field([g, { k: 'charge', x: cm(-1.5), y: cm(1), q: nC(3) }, { k: 'charge', x: cm(1.5), y: cm(-1.5), q: nC(-2) }, { k: 'charge', x: cm(9), y: cm(2), q: nC(4) }]), G = f.scene.ofKind('gauss')[0];
  rel(f.enclosed(G), nC(1), 1e-9, 'Q_enc counts the charges inside only'); rel(f.flux(G), nC(1) / PHYS.EPS0, 0.01, 'flux = Q_enc / eps0');
  const h = field([g, { k: 'charge', x: cm(9), y: cm(2), q: nC(4) }]); ok(Math.abs(h.flux(h.scene.ofKind('gauss')[0])) < 0.01 * nC(4) / PHYS.EPS0, 'a charge outside gives no net flux');
  const k = field([{ k: 'gauss', x: cm(1), y: 0, R: cm(5), shape: 'potato', seed: 2 }, { k: 'rod', x: cm(4), y: 0, ang: 0, L: cm(10), Q: nC(5) }]), G2 = k.scene.ofKind('gauss')[0];
  rel(k.flux(G2), k.enclosed(G2) / PHYS.EPS0, 0.01, 'a potato surface cutting a rod: flux = (the part of the rod inside)/eps0'); ok(k.enclosed(G2) > nC(1) && k.enclosed(G2) < nC(4.5), 'and only part of the rod is inside');
  const m = field([{ k: 'gauss', x: 0, y: 0, R: cm(7) }, { k: 'conductor', x: 0, y: 0, R: cm(3), Q: nC(2) }, { k: 'charge', x: cm(12), y: 0, q: nC(5) }]), G3 = m.scene.ofKind('gauss')[0];
  rel(m.flux(G3), nC(2) / PHYS.EPS0, 0.02, 'round a charged conductor near another charge: flux = Q_cond / eps0'); }
done('t-physics');
