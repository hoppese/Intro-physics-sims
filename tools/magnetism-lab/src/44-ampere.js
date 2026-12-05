// =====================================================================
// Ampere -- the circulation Σ B∥ Δl round an Amperian loop, and the
// current through it.
//
// The loop is traversed counter-clockwise seen from the tip of its normal
// n̂ (right hand: thumb along n̂, fingers along the way round), so a current
// through it along n̂ counts as positive.
//
//   circulation   8-point Gauss–Legendre on 96 arcs (a rectangle: 24 pieces per side), each piece split again and
//                 again until its two halves agree to 1e-11 of the whole (so a loop through a current sheet is exact too)
//   I_enc         where each current really crosses the flat surface the loop bounds, worked out exactly:
//                 a long wire or a segment (a line meeting a plane), a loop (a circle meeting a plane, N times),
//                 a solenoid or bar magnet (its current sheet: K times the length of sheet that crosses, found by
//                 following where each ring of the sheet crosses and locating every change to 1e-12 of its length)
// A moving point charge is not a steady current and a wire segment's circuit is not closed: either one makes
// Ampère's law fail, and the result says so.
// =====================================================================
const Ampere = {
  PIECES: 36,                                       // pieces drawn round the loop (each coloured by B∥)
  // points round the loop and the inside test, in the loop's own plane
  frame(a) { const [e1, e2] = a.basis, n = a.normal, c = a.pos;
    const inside = (X) => { const r = V.sub(X, c), u = V.dot(r, e1), v = V.dot(r, e2); return a.shape === 'rect' ? Math.abs(u) < a.w / 2 && Math.abs(v) < a.h / 2 : u * u + v * v < a.R * a.R; };
    const corners = a.shape === 'rect' ? [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j]) => V.add(c, V.add(V.mul(e1, i * a.w / 2), V.mul(e2, j * a.h / 2)))) : null;
    // the point a fraction s (0..1) of the way round, and the unit tangent there
    const at = (s) => { if (!corners) { const t = s * 2 * Math.PI; return { p: V.add(c, V.add(V.mul(e1, a.R * Math.cos(t)), V.mul(e2, a.R * Math.sin(t)))), t: V.add(V.mul(e1, -Math.sin(t)), V.mul(e2, Math.cos(t))) }; }
      const per = 2 * (a.w + a.h), lens = [a.h, a.w, a.h, a.w]; let d = ((s % 1) + 1) % 1 * per; for (let k = 0; k < 4; k++) { if (d <= lens[k] || k === 3) { const A = corners[k], B = corners[(k + 1) % 4], f = Math.min(1, d / lens[k]); return { p: V.at(A, V.sub(B, A), f), t: V.unit(V.sub(B, A)) }; } d -= lens[k]; } };
    return { e1, e2, n, c, inside, corners, at, perimeter: corners ? 2 * (a.w + a.h) : 2 * Math.PI * a.R }; },
  // adaptive: 8-point Gauss on each of 96 arcs (or 24 pieces per side), each piece split in two until the halves agree
  // to 1e-11 of the whole (B jumps where the loop passes through a solenoid's current sheet; this finds those places)
  circulation(f, a) { const F = Ampere.frame(a), gl = (fn, t0, t1) => { let s = 0; for (const g of GL8) s += g.w * fn(t0 + (t1 - t0) * g.t); return s * (t1 - t0); };
    const adapt = (fn, t0, t1, whole, tol, depth) => { const tm = (t0 + t1) / 2, l = gl(fn, t0, tm), r = gl(fn, tm, t1); if (depth > 16 || Math.abs(l + r - whole) <= tol) return l + r; return adapt(fn, t0, tm, l, tol / 2, depth + 1) + adapt(fn, tm, t1, r, tol / 2, depth + 1); };
    const run = (fn, n) => { const parts = []; let scale = 0; for (let i = 0; i < n; i++) { const v = gl(fn, i / n, (i + 1) / n); parts.push(v); scale += Math.abs(v); } let C = 0; for (let i = 0; i < n; i++) C += adapt(fn, i / n, (i + 1) / n, parts[i], 1e-11 * Math.max(scale, 1e-300) / n, 0); return C; };
    if (!F.corners) { const L = 2 * Math.PI * a.R; return run((t) => { const q = F.at(t); return V.dot(f.B(q.p), q.t) * L; }, 96); }
    let C = 0; for (let k = 0; k < 4; k++) { const A = F.corners[k], D = V.sub(F.corners[(k + 1) % 4], A); C += run((t) => V.dot(f.B(V.at(A, D, t)), D), 24); } return C; },
  pieces(f, a) { const F = Ampere.frame(a), n = Ampere.PIECES, out = []; for (let i = 0; i < n; i++) { const s0 = i / n, s1 = (i + 1) / n, m = F.at((i + 0.5) / n), B = f.B(m.p); out.push({ a: F.at(s0).p, b: F.at(s1).p, mid: m.p, t: m.t, B, Bpar: V.dot(B, m.t) }); } return out; },
  // signed crossings of one ring (centre c, axis u, radius R, basis f1 × f2 = u) through the loop's flat surface
  ringCross(F, c, u, R, f1, f2) { const C0 = V.dot(V.sub(c, F.c), F.n), A = R * V.dot(f1, F.n), B = R * V.dot(f2, F.n), r = Math.hypot(A, B), out = []; if (r < 1e-15 || r < Math.abs(C0)) return out;
    const ph = Math.atan2(B, A), dt = Math.acos(clamp(-C0 / r, -1, 1)); for (const t of dt < 1e-12 ? [ph] : [ph + dt, ph - dt]) { const X = V.add(c, V.add(V.mul(f1, R * Math.cos(t)), V.mul(f2, R * Math.sin(t)))); if (!F.inside(X)) continue;
      const s = Math.sign(V.dot(V.add(V.mul(f1, -Math.sin(t)), V.mul(f2, Math.cos(t))), F.n)); if (s) out.push({ X, s }); } return out; },
  lineCross(F, P, d, t0, t1) { const dn = V.dot(d, F.n); if (Math.abs(dn) < 1e-12) return null; const t = V.dot(V.sub(F.c, P), F.n) / dn; if (t < t0 || t > t1) return null; const X = V.at(P, d, t); return F.inside(X) ? { X, s: Math.sign(dn) } : null; },
  enclosed(sc, a) { const F = Ampere.frame(a), marks = [], notes = []; let I = 0;
    for (const p of sc.parts) {
      if (p.kind === 'wire') { const x = Ampere.lineCross(F, p.pos, p.axis, -1e9, 1e9); if (x) { I += x.s * p.I; marks.push({ id: p.id, X: x.X, I: x.s * p.I }); } }
      else if (p.kind === 'seg') { const x = Ampere.lineCross(F, p.A, V.sub(p.B, p.A), 0, 1); if (x) { I += x.s * p.I; marks.push({ id: p.id, X: x.X, I: x.s * p.I }); notes.push('seg'); } }
      else if (p.kind === 'charge') { const x = Ampere.lineCross(F, p.pos, p.axis, -1e9, 1e9); if (x) notes.push('charge'); }
      else if (p.kind === 'loop') { if (p.shape === 'square') { const k = p.corners; for (let s = 0; s < 4; s++) { const x = Ampere.lineCross(F, k[s], V.sub(k[(s + 1) % 4], k[s]), 0, 1); if (x) { I += x.s * p.N * p.I; marks.push({ id: p.id, X: x.X, I: x.s * p.N * p.I }); } } }
        else { const [f1, f2] = p.basis; for (const x of Ampere.ringCross(F, p.pos, p.axis, p.R, f1, f2)) { I += x.s * p.N * p.I; marks.push({ id: p.id, X: x.X, I: x.s * p.N * p.I }); } } }
      else if (p.kind === 'sol' || (p.kind === 'magnet' && p.shape === 'bar')) { const K = p.kind === 'sol' ? p.K : p.M, u = p.axis, [f1, f2] = V.basis(u), L = p.L, cnt = (s) => Ampere.ringCross(F, V.at(p.pos, u, s), u, p.R, f1, f2).reduce((t, x) => t + x.s, 0);
        const n = 600, xs = []; for (let i = 0; i <= n; i++) xs.push(-L / 2 + i / n * L); let tot = 0, prevS = xs[0], prevC = cnt(xs[0] + 1e-12 * L);
        for (let i = 1; i <= n; i++) { const sx = i === n ? xs[i] - 1e-12 * L : xs[i], cc = cnt(sx); if (cc !== prevC) { let lo = xs[i - 1], hi = sx; for (let k = 0; k < 60 && hi - lo > 1e-13 * L; k++) { const mid = (lo + hi) / 2; if (cnt(mid) === prevC) lo = mid; else hi = mid; } const j = (lo + hi) / 2; tot += prevC * (j - prevS); prevS = j; prevC = cc; } }
        tot += prevC * (L / 2 - prevS); const Ip = K * tot; if (Math.abs(Ip) > 0) { I += Ip; const mid = V.at(p.pos, u, 0); marks.push({ id: p.id, X: mid, I: Ip, sheet: true }); } } }
    return { I, marks, notes: [...new Set(notes)] }; },
  of(f, sc, a) { const C = Ampere.circulation(f, a), enc = Ampere.enclosed(sc, a); return { circ: C, Ienc: enc.I, mu0I: PHYS.MU0 * enc.I, marks: enc.marks, notes: enc.notes, pieces: Ampere.pieces(f, a), perimeter: Ampere.frame(a).perimeter }; },
};
