// =====================================================================
// Field lines.
//
// FieldLines (the 2D view): lines of the part of B that lies in the slice
// (the page, z = sliceZ). They are traced from seeds placed where the
// picture needs them (round each wire that crosses the page, across the
// inside of every loop, solenoid and magnet whose axis lies in the page,
// across a uniform field), then from a coarse grid, and a seed is used
// only if no line already passes close to it. The spacing a seed needs
// grows where B is weak (∝ 1/√|B|), so lines crowd where the field is
// strong. A line is followed until it closes on itself, leaves the view,
// or turns out of the page (there it ends with a ⊙ or ⊗: the line goes
// on, out of the slice). Lines never stop just because they come near
// another line, so none ends in empty space.
//
// Lines3D (the 3D view): a sparse set of true lines in space, seeded round
// wires and across the middle of loops, solenoids and magnets, followed
// until they close or leave the box.
// =====================================================================
class FieldLines {
  static MAX = 70; static CROWD = 40;
  constructor(field, scene, win, px, o) { o = o || {}; this.f = field; this.sc = scene; this.win = win; this.px = px; this.z0 = scene.opts.sliceZ || 0; this.lo = o.quality === 'lo';
    this.d0 = (this.lo ? 44 : 34) * px / (scene.opts.density || 1); this.lines = []; this.o = new Float64Array(3);
    const mx = (win.x1 - win.x0) * 0.12, my = (win.y1 - win.y0) * 0.12; this.box = { x0: win.x0 - mx, y0: win.y0 - my, x1: win.x1 + mx, y1: win.y1 + my };
    this.cell = this.d0 * 0.5; this.grid = new Map(); this.sing = this.singular(); }
  // B at (x, y) on the slice: [bx, by, bz, |B|]
  at(x, y) { const o = this.f.Bsum(x, y, this.z0, this.o); return [o[0], o[1], o[2], Math.hypot(o[0], o[1], o[2])]; }
  // where the in-page field winds round a point (wires and moving charges crossing the slice): steps shrink near them
  // (and where a loop's wire, or the rim at each end of a solenoid or bar magnet, crosses the slice)
  singular() { const out = [], z0 = this.z0; for (const p of this.sc.parts) {
      if (p.kind === 'wire' || p.kind === 'charge') { const d = p.axis; if (Math.abs(d.z) < 0.2) continue; const t = (z0 - (p.z || 0)) / d.z; out.push({ x: p.x + d.x * t, y: p.y + d.y * t }); }
      else if (p.kind === 'loop' || p.kind === 'sol' || (p.kind === 'magnet' && p.shape === 'bar')) { const u = p.axis, [e1, e2] = V.basis(u), ends = p.kind === 'loop' ? [0] : [-p.L / 2, p.L / 2];
        for (const s of ends) { const c = V.at(p.pos, u, s); if (p.kind === 'loop' && p.shape === 'square') { const k = p.corners; for (let i = 0; i < 4; i++) { const A = k[i], B = k[(i + 1) % 4], da = A.z - z0, db = B.z - z0; if ((da > 0) !== (db > 0) && da !== db) { const q = V.at(A, V.sub(B, A), da / (da - db)); out.push({ x: q.x, y: q.y }); } } continue; }
          const C0 = c.z - z0, A = p.R * e1.z, B = p.R * e2.z, r = Math.hypot(A, B); if (r < 1e-12 || r < Math.abs(C0)) continue; const ph = Math.atan2(B, A), dt = Math.acos(clamp(-C0 / r, -1, 1));
          for (const t of [ph + dt, ph - dt]) { const q = V.add(c, V.add(V.mul(e1, p.R * Math.cos(t)), V.mul(e2, p.R * Math.sin(t)))); out.push({ x: q.x, y: q.y }); } } } }
    return out; }
  sep(b) { return this.d0 * clamp(Math.sqrt(this.Bref / Math.max(b, 1e-30)), 0.32, 2.4); }
  key(x, y) { return Math.floor(x / this.cell) + ',' + Math.floor(y / this.cell); }
  mark(x, y, id) { const k = this.key(x, y); let c = this.grid.get(k); if (!c) this.grid.set(k, (c = [])); c.push(x, y, id); }
  near(x, y, r) { const n = Math.ceil(r / this.cell), cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell); let best = Infinity;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const c = this.grid.get((cx + i) + ',' + (cy + j)); if (!c) continue; for (let k = 0; k < c.length; k += 3) { const d = Math.hypot(c[k] - x, c[k + 1] - y); if (d < best) best = d; } } return best; }
  inBox(x, y) { const b = this.box; return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1; }
  run() { if (this.f.empty) return this;
    // a reference field: the median in-page |B| over the view
    const w = this.win, s = []; for (let i = 0; i < 14; i++) for (let j = 0; j < 10; j++) { const b = this.at(w.x0 + (i + 0.5) / 14 * (w.x1 - w.x0), w.y0 + (j + 0.5) / 10 * (w.y1 - w.y0)); const m = Math.hypot(b[0], b[1]); if (m > 0 && isFinite(m)) s.push(m); }
    s.sort((a, b) => a - b); this.Bref = s.length ? s[Math.floor(s.length * 0.55)] : 1; if (!(this.Bref > 0)) return this;
    for (const p of this.seeds()) { if (this.lines.length >= FieldLines.MAX) break; this.tryLine(p.x, p.y); }
    return this; }
  seeds() { const out = [], d = this.d0 * 0.3, z0 = this.z0, w = this.win, span = Math.hypot(w.x1 - w.x0, w.y1 - w.y0);
    for (const c of this.sing) for (const ang of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) for (let r = 2.5 * this.px; r < span; r += d * (1 + r / (span * 0.15))) out.push({ x: c.x + r * Math.cos(ang), y: c.y + r * Math.sin(ang) });
    for (const p of this.sc.parts) { if (!['loop', 'sol', 'magnet'].includes(p.kind)) continue; const u = p.axis; if (Math.abs(u.z) > 0.35 || Math.abs((p.z || 0) - z0) > (p.R || 0.01)) continue;
      const perp = V.unit({ x: -u.y, y: u.x, z: 0 }), R = p.kind === 'magnet' && p.shape === 'dipole' ? 0.02 : p.R * 0.97, n = Math.max(3, Math.ceil(2 * R / d));
      // from the middle outward, one side then the other, so the picture comes out symmetric
      const ts = []; for (let i = 0; i < n; i++) ts.push(-R + (i + 0.5) / n * 2 * R); ts.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a); for (const t of ts) out.push({ x: p.x + perp.x * t, y: p.y + perp.y * t });
      // and outside, along the axis line, beyond each end
      const ext = (p.L || 2 * p.R || 0.02) / 2; for (let r = ext + d; r < span * 0.6; r += d * 2) for (const sg of [1, -1]) out.push({ x: p.x + u.x * r * sg, y: p.y + u.y * r * sg }); }
    // the middle line of each loop first gives the picture its backbone: sort seeds of each source from the centre outward
    const u = this.sc.ofKind('uniform')[0]; if (u) { const B = u.vec, m = Math.hypot(B.x, B.y); if (m > 1e-3 * u.B) { const nx = -B.y / m, ny = B.x / m, cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2; for (let t = -span; t < span; t += d) out.push({ x: cx + nx * t, y: cy + ny * t }); } }
    const g = 2.2 * this.d0, cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, grid = []; for (let i = -Math.floor((w.x1 - w.x0) / g / 2); i * g <= (w.x1 - w.x0) / 2; i++) for (let j = -Math.floor((w.y1 - w.y0) / g / 2); j * g <= (w.y1 - w.y0) / 2; j++) grid.push({ x: cx + (i + 0.5) * g, y: cy + (j + 0.5) * g });
    grid.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)); return out.concat(grid); }
  tryLine(x, y) { if (!this.inBox(x, y)) return; const b = this.at(x, y), m = Math.hypot(b[0], b[1]); if (!(m > 0) || !isFinite(m) || m < 0.04 * b[3]) return;
    for (const c of this.sing) if (Math.hypot(c.x - x, c.y - y) < 2 * this.px) return;
    if (this.near(x, y, this.sep(m)) < 0.92 * this.sep(m)) return;
    const fw = this.trace(x, y, 1); if (fw.end === 'crowded' || fw.end === 'long' || (fw.end === 'closed' && fw.crowd > 0.4 * fw.n && fw.n > 20)) return; let pts, closed = fw.end === 'closed', start = { type: 'none' }, end = { type: fw.end, bz: fw.bz };
    if (closed) pts = fw.pts; else { const bw = this.trace(x, y, -1, fw.crowd); if (bw.end === 'crowded' || bw.end === 'long' || (bw.crowd > 0.4 * (fw.n + bw.n) && fw.n + bw.n > 20)) return; pts = []; for (let i = bw.pts.length - 2; i >= 0; i -= 2) pts.push(bw.pts[i], bw.pts[i + 1]); for (let i = 2; i < fw.pts.length; i++) pts.push(fw.pts[i]); start = { type: bw.end, bz: bw.bz }; }
    if (pts.length < 8) return; const id = this.lines.length; for (let i = 0; i < pts.length; i += 2) this.mark(pts[i], pts[i + 1], id);
    this.lines.push({ pts, closed, start, end }); }
  // follow the in-page field (dir = +1 along B, −1 against it) with RK4 on its direction
  // (a line that would run squeezed against lines already drawn for long is given up: whole lines are dropped, never cut short)
  trace(x0, y0, dir, crowd0) { const pts = [x0, y0], px = this.px, maxN = this.lo ? 900 : 2200; let x = x0, y = y0, len = 0, end = 'long', bz = 0, sep0 = null, crowd = crowd0 || 0, n = 0;
    const u = (x, y) => { const b = this.at(x, y), m = Math.hypot(b[0], b[1]); if (!(m > 0) || !isFinite(m)) return null; return [dir * b[0] / m, dir * b[1] / m, m, b[2], b[3]]; };
    for (let i = 0; i < maxN; i++) { const a = u(x, y); if (!a) { end = 'zero'; break; } if (a[2] < 0.02 * a[4]) { end = 'page'; bz = Math.sign(a[3]) * dir; break; }
      let h = clamp(0.22 * this.sep(a[2]), 0.8 * px, (this.lo ? 7 : 4.5) * px); for (const c of this.sing) h = Math.min(h, Math.max(0.35 * px, 0.12 * Math.hypot(c.x - x, c.y - y)));
      const b = u(x + a[0] * h / 2, y + a[1] * h / 2); if (!b) { end = 'zero'; break; } const c = u(x + b[0] * h / 2, y + b[1] * h / 2); if (!c) { end = 'zero'; break; } const d = u(x + c[0] * h, y + c[1] * h); if (!d) { end = 'zero'; break; }
      const nx = x + h * (a[0] + 2 * b[0] + 2 * c[0] + d[0]) / 6, ny = y + h * (a[1] + 2 * b[1] + 2 * c[1] + d[1]) / 6; len += Math.hypot(nx - x, ny - y); x = nx; y = ny; pts.push(x, y);
      if (dir > 0 && len > 8 * h) { const L = pts.length, ds = V.toSeg2({ x: x0, y: y0 }, { x: pts[L - 4], y: pts[L - 3] }, { x, y }); if (sep0 == null || ds < sep0) sep0 = ds; if (ds < Math.max(0.6 * h, 1.2 * px)) { pts.push(x0, y0); end = 'closed'; break; } }
      if (!this.inBox(x, y)) { end = 'out'; break; }
      if (i % 3 === 2 && this.lines.length) { n++; const sp = this.sep(a[2]); if (this.near(x, y, sp * 0.36) < sp * 0.36 && ++crowd > FieldLines.CROWD) { end = 'crowded'; break; } } }
    return { pts, end, bz, crowd, n }; }
}

const Lines3D = {
  // the distance from p to the nearest current (for the step size), and the seeds of each source
  run(f, sc, centre, half) { const out = [], o = new Float64Array(3), dens = sc.opts.density || 1, box = half * 1.6;
    const srcs = sc.parts.filter((p) => p.isSource && p.kind !== 'uniform'), near = (p) => { let d = 0.05; for (const s of srcs) d = Math.min(d, Lines3D.gap(s, p)); return d; };
    const trace = (p0, closeOK) => { const pts = [p0]; let p = p0, len = 0; const unit = (q) => { f.Bsum(q.x, q.y, q.z, o); const m = Math.hypot(o[0], o[1], o[2]); return m > 0 && isFinite(m) ? { x: o[0] / m, y: o[1] / m, z: o[2] / m } : null; };
      for (let i = 0; i < 2600; i++) { const h = clamp(0.2 * near(p), 0.0004, 0.003), a = unit(p); if (!a) break; const b = unit(V.at(p, a, h / 2)); if (!b) break; const c = unit(V.at(p, b, h / 2)); if (!c) break; const d = unit(V.at(p, c, h)); if (!d) break;
        p = { x: p.x + h * (a.x + 2 * b.x + 2 * c.x + d.x) / 6, y: p.y + h * (a.y + 2 * b.y + 2 * c.y + d.y) / 6, z: p.z + h * (a.z + 2 * b.z + 2 * c.z + d.z) / 6 }; len += h; pts.push(p);
        if (closeOK && len > 10 * h && V.dist(p, p0) < 1.4 * h) { pts.push(p0); return { pts, closed: true }; }
        if (Math.abs(p.x - centre.x) > box || Math.abs(p.y - centre.y) > box || Math.abs(p.z - centre.z) > box) break; }
      return { pts, closed: false }; };
    const both = (p0) => { const a = trace(p0, true); if (a.closed) { out.push(a); return; } const save = f.Bsum; f.Bsum = (x, y, z, oo) => { save.call(f, x, y, z, oo); oo[0] = -oo[0]; oo[1] = -oo[1]; oo[2] = -oo[2]; return oo; }; let b; try { b = trace(p0, false); } finally { f.Bsum = save; } out.push({ pts: b.pts.slice().reverse().concat(a.pts.slice(1)), closed: false }); };
    for (const s of srcs) { const u = s.axis, [e1, e2] = V.basis(u), c = s.pos;
      if (s.kind === 'wire' || s.kind === 'seg' || s.kind === 'charge') { const along = s.kind === 'seg' ? [0.3, 0.7] : [-0.6, 0.6].map((t) => t * half); const radii = [0.012, 0.028, 0.05].slice(0, dens > 1 ? 3 : dens < 1 ? 1 : 2);
        for (const t of along) for (const r of radii) { const base = s.kind === 'seg' ? V.at(s.A, V.sub(s.B, s.A), t) : V.at(c, u, t); both(V.at(base, e2, r)); } }
      else { const R = s.kind === 'magnet' && s.shape === 'dipole' ? Magnet.CORE * 0.9 : s.R, fr = dens > 1 ? [0.25, 0.5, 0.72, 0.9] : dens < 1 ? [0.5, 0.85] : [0.35, 0.65, 0.9], na = dens > 1 ? 6 : 4;
        for (const k of fr) for (let j = 0; j < na; j++) { const a = (j + (k * 7 % 1)) / na * 2 * Math.PI; both(V.add(c, V.add(V.mul(e1, R * k * Math.cos(a)), V.mul(e2, R * k * Math.sin(a))))); } } }
    const u = sc.ofKind('uniform')[0]; if (u && u.B > 0) { const d = u.axis, [e1, e2] = V.basis(d), n = 3;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = V.add(centre, V.add(V.mul(e1, (i - 1) * half * 0.55), V.mul(e2, (j - 1) * half * 0.55))); if (!u.inside(q)) continue; both(q); } }
    return out; },
  gap(s, p) { if (s.kind === 'wire' || s.kind === 'charge') { const r = V.sub(p, s.pos), d = s.axis; return Math.max(1e-4, V.len(V.sub(r, V.mul(d, V.dot(r, d))))); }
    if (s.kind === 'seg') return Math.max(1e-4, V.len(V.sub(p, V.at(s.A, V.sub(s.B, s.A), clamp(V.dot(V.sub(p, s.A), V.sub(s.B, s.A)) / (s.L * s.L), 0, 1)))));
    const r = V.sub(p, s.pos), u = s.axis, zl = V.dot(r, u), rho = V.len(V.sub(r, V.mul(u, zl)));
    if (s.kind === 'loop') return Math.max(1e-4, Math.hypot(rho - s.R, zl));
    if (s.kind === 'magnet' && s.shape === 'dipole') return Math.max(1e-3, V.len(r) - Magnet.CORE * 0.5);
    const hL = s.L / 2; return Math.max(1e-4, Math.abs(zl) < hL ? Math.abs(rho - s.R) : Math.hypot(Math.max(0, Math.abs(zl) - hL), rho > s.R ? rho - s.R : 0) + (rho <= s.R && Math.abs(zl) >= hL ? 0.004 : 0)); },
};
