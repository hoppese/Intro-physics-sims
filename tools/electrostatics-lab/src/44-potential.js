// =====================================================================
// Potential -- the potential sampled on a grid over the view: the colour
// map, the equipotential lines (marching squares) at a chosen spacing ΔV,
// and the field-vector grid. Points closer to a point charge than its
// glyph, or on a rod, are left out (V is infinite there). Inside a metal
// the potential is the conductor's own, so a conductor is one colour and
// no equipotential crosses it.
// =====================================================================
class Potential {
  // win: the view in metres; cols × rows nodes
  constructor(field, win, cols, rows, px) { this.f = field; this.win = win; this.cols = cols; this.rows = rows; this.px = px;
    const n = cols * rows, V = (this.V = new Float64Array(n)), ok = (this.ok = new Uint8Array(n)), dx = (win.x1 - win.x0) / (cols - 1), dy = (win.y1 - win.y0) / (rows - 1); this.dx = dx; this.dy = dy;
    const cut2 = Math.pow(5 * px, 2), rods = field.scene.ofKind('rod');
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x = win.x0 + i * dx, y = win.y1 - j * dy, k = j * cols + i; let bad = false;
      for (const p of field.pts) if ((x - p.x) ** 2 + (y - p.y) ** 2 < cut2) { bad = true; break; }
      if (!bad) for (const r of rods) { const [a, b] = r.ends; if (Potential.segDist({ x, y }, a, b) < 2 * px) { bad = true; break; } }
      if (!bad) for (const g of field.scene.ofKind('ring')) for (const c of g.pierce) if ((x - c.x) ** 2 + (y - c.y) ** 2 < cut2 / 4) bad = true;
      if (!bad) { const v = field.V(x, y); if (isFinite(v)) { V[k] = v; ok[k] = 1; } } } }
  static segDist(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); }
  // the values a typical piece of the view spans (10th to 90th percentile)
  spread() { const vals = []; for (let k = 0; k < this.V.length; k++) if (this.ok[k]) vals.push(this.V[k]); if (vals.length < 4) return { lo: 0, hi: 0, mid: 0 }; vals.sort((a, b) => a - b);
    const q = (f) => vals[Math.min(vals.length - 1, Math.floor(f * vals.length))]; return { lo: q(0.1), hi: q(0.9), mid: q(0.5), absHi: Math.max(Math.abs(q(0.03)), Math.abs(q(0.97))) }; }
  // a "nice" spacing (1, 2 or 5 × 10ⁿ volts) giving about a dozen lines across the view
  static nice(x) { if (!(x > 0)) return 1; const e = Math.floor(Math.log10(x)), m = x / Math.pow(10, e); return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * Math.pow(10, e); }
  autoStep() { const s = this.spread(); return Potential.nice(Math.max(s.hi - s.lo, 0.3 * (s.absHi || 0)) / 12); }
  // the equipotential at V = level as screen-space segments, left out where the lines would be closer than minPx apart
  contours(step, toScreen, minPx) { const { cols, rows, V, ok } = this, sp = minPx || 3, by = new Map(); if (!(step > 0)) return [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, b = a + 1, c = a + cols + 1, d = a + cols; if (!(ok[a] && ok[b] && ok[c] && ok[d])) continue;
      const va = V[a], vb = V[b], vc = V[c], vd = V[d], lo = Math.min(va, vb, vc, vd), hi = Math.max(va, vb, vc, vd), k0 = Math.ceil(lo / step), k1 = Math.floor(hi / step); if (k1 < k0) continue;
      // where the lines would crowd (near a charge) only every 2nd, 4th, 8th or 16th is drawn; closer than that, none
      const gpx = Math.hypot((vb - va) / this.dx, (vd - va) / this.dy) * this.px, room = step / (gpx || 1e-30); let m = 1; while (room * m < sp && m < 32) m *= 2; if (room * m < sp || k1 - k0 > 6 * m) continue;
      const x0 = this.win.x0 + i * this.dx, y0 = this.win.y1 - j * this.dy, P = (t, e) => { switch (e) { case 0: return { x: x0 + t * this.dx, y: y0 }; case 1: return { x: x0 + this.dx, y: y0 - t * this.dy }; case 2: return { x: x0 + (1 - t) * this.dx, y: y0 - this.dy }; default: return { x: x0, y: y0 - (1 - t) * this.dy }; } };
      for (let kk = k0; kk <= k1; kk++) { if (kk % m) continue; const L = kk * step, idx = (va > L ? 1 : 0) | (vb > L ? 2 : 0) | (vc > L ? 4 : 0) | (vd > L ? 8 : 0); if (idx === 0 || idx === 15) continue;
        const cut = (e) => { const [p, q] = e === 0 ? [va, vb] : e === 1 ? [vb, vc] : e === 2 ? [vc, vd] : [vd, va]; return P((L - p) / (q - p), e); };
        const pairs = Potential.CASES[idx]; let segs = by.get(kk); if (!segs) by.set(kk, (segs = []));
        for (const [e1, e2] of pairs) { const p = toScreen(cut(e1)), q = toScreen(cut(e2)); segs.push(p.x, p.y, q.x, q.y); } } }
    return [...by.entries()].sort((x, y) => x[0] - y[0]).map(([k, segs]) => ({ V: k * step, segs })); }
  static CASES = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[0, 3]] };
}
