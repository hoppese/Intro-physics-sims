// =====================================================================
// Graphs -- the strip under the bench. One graph per tab:
//   depth     p against depth: the straight line p = p₀ + ρ g h, the probes on it
//   motion    each block's height (its bottom) against time
//   forces    the forces on the selected block against time
//   along     along the pipe, stacked: p − p₀, ½ ρ v² and ρ g y; their sum stays level
//   level     the leaky tank's level, and each jet's speed, against time
//   lift      the roof's lift ½ ρ v² A against wind speed, with its F_G
//   pressure  the pressure the gas's walls feel against time, with N k_B T / V
//   speeds    the molecules' speeds, with the Maxwell–Boltzmann curve they come from
// =====================================================================
class Graphs {
  static C = { bg: '#0f1722', grid: 'rgba(255,255,255,0.06)', axis: 'rgba(255,255,255,0.28)', text: '#8fa1b3', ink: '#dfe7ef', p: '#6cb8ff', ke: '#ffb36b', pe: '#7fd68f', total: '#e8eef4' };
  static M = { l: 60, r: 16, t: 22, b: 26 };
  static step(span, n) { const raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  static nice(lo, hi, zero) { if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); } if (hi - lo < 1e-12) { hi = lo + 1; } const pad = (hi - lo) * 0.08; return [zero && lo >= 0 ? lo : lo - pad, hi + pad]; }

  draw(g, bench, W, H) { this.g = g; this.W = W; this.H = H; g.fillStyle = Graphs.C.bg; g.fillRect(0, 0, W, H); const k = bench.graph, m = bench.model, hid = !bench.shows('values');
    if (!k || k === 'off') return; if (hid && k !== 'speeds') { this.note('Values are hidden: the graph comes back with them.'); return; }
    try { this[k](bench, m); } catch (e) { this.note('–'); } }
  note(str) { const g = this.g; g.font = '600 12px ' + Renderer.SANS; g.fillStyle = Graphs.C.text; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, this.W / 2, this.H / 2); }
  // axes over [x0, x1] × [y0, y1]: returns the mapping
  axes(xr, yr, xl, yl, o) { const g = this.g, M = Graphs.M, W = this.W, H = this.H, A = { x0: M.l, x1: W - M.r, y0: M.t, y1: H - M.b };
    g.font = '600 11px ' + Renderer.SANS; this.xlw = g.measureText(xl).width; const X = (x) => A.x0 + (x - xr[0]) / (xr[1] - xr[0]) * (A.x1 - A.x0), Y = (y) => A.y1 - (y - yr[0]) / (yr[1] - yr[0]) * (A.y1 - A.y0);
    g.font = '11px ' + Renderer.MONO; g.fillStyle = Graphs.C.text; g.strokeStyle = Graphs.C.grid; g.lineWidth = 1;
    const sx = Graphs.step(xr[1] - xr[0], Math.max(3, Math.floor((A.x1 - A.x0) / 80))), sy = Graphs.step(yr[1] - yr[0], Math.max(2, Math.floor((A.y1 - A.y0) / 34))), dec = (s) => Math.max(0, -Math.floor(Math.log10(s) + 1e-9));
    g.textAlign = 'center'; g.textBaseline = 'top'; for (let x = Math.ceil(xr[0] / sx) * sx; x <= xr[1] + 1e-9; x += sx) { const px = X(x); g.beginPath(); g.moveTo(px, A.y0); g.lineTo(px, A.y1); g.stroke(); if (px < A.x1 - this.xlw - 14) g.fillText(Fmt.fix(x, dec(sx)), px, A.y1 + 4); }
    g.textAlign = 'right'; g.textBaseline = 'middle'; for (let y = Math.ceil(yr[0] / sy) * sy; y <= yr[1] + 1e-9; y += sy) { const py = Y(y); g.beginPath(); g.moveTo(A.x0, py); g.lineTo(A.x1, py); g.stroke(); g.fillText(Fmt.fix(y, dec(sy)), A.x0 - 5, py); }
    g.strokeStyle = Graphs.C.axis; g.beginPath(); g.moveTo(A.x0, A.y0); g.lineTo(A.x0, A.y1); g.lineTo(A.x1, A.y1); g.stroke();
    if (o && o.broken) { g.strokeStyle = Graphs.C.bg; g.lineWidth = 4; g.beginPath(); g.moveTo(A.x0, A.y1 - 9); g.lineTo(A.x0, A.y1 - 4); g.stroke(); g.strokeStyle = Graphs.C.axis; g.lineWidth = 1; g.beginPath(); g.moveTo(A.x0 - 4, A.y1 - 7); g.lineTo(A.x0 + 4, A.y1 - 10); g.moveTo(A.x0 - 4, A.y1 - 3); g.lineTo(A.x0 + 4, A.y1 - 6); g.stroke(); }
    g.font = '600 11px ' + Renderer.SANS; g.fillStyle = Graphs.C.ink; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(xl, A.x1, A.y1 + 4);
    g.save(); g.translate(13, (A.y0 + A.y1) / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(yl, 0, 0); g.restore(); return { X, Y, A }; }
  line(pts, X, Y, col, o) { const g = this.g; g.save(); g.strokeStyle = col; g.lineWidth = (o && o.w) || 2; if (o && o.dash) g.setLineDash(o.dash); g.beginPath(); let on = false; for (const p of pts) { if (p[1] == null || !isFinite(p[1])) { on = false; continue; } const x = X(p[0]), y = Y(p[1]); if (on) g.lineTo(x, y); else { g.moveTo(x, y); on = true; } } g.stroke(); g.restore(); }
  key(items) { const g = this.g; let x = Graphs.M.l + 8; g.font = '600 11px ' + Renderer.SANS; g.textBaseline = 'middle'; g.textAlign = 'left'; for (const [label, col] of items) { g.fillStyle = col; g.fillRect(x, 8, 12, 3); g.fillStyle = Graphs.C.ink; g.fillText(label, x + 16, 10); x += 26 + g.measureText(label).width; } }
  times(R) { const tEnd = R.length ? R[R.length - 1].t : 0; return [0, Math.max(2, tEnd)]; }

  depth(b, m) { const e = b.env, depths = [0.01]; for (const v of m.vessels) { const I = m.info(v); depths.push(I.utube ? Math.max(I.yL, I.yR + I.oil) : I.level); } const hmax = Math.max(...depths) * 1.05, g = this.g;
    const probes = m.probes.map((q, i) => ({ i, a: m.at(q) })).filter((x) => x.a.where === 'liquid' || x.a.where === 'oil');
    // a line for each surface the probes hang from: p = p_surface + ρ g h (p_surface is p₀, or a U-tube's gas); a probe under a U-tube's oil
    // sits on a bent line, oil first (p₀ + ρ_oil g h_oil), then the liquid, against its depth below the top of the oil
    const lines = []; for (const x of probes) { const two = x.a.layers && x.a.layers.length === 2, ps = two ? e.p0 : x.a.ps, oil = two ? x.a.layers[0].h : 0;
      if (!lines.some((l) => Math.abs(l.ps - ps) < 1 && l.rho === x.a.rho && Math.abs(l.oil - oil) < 1e-12)) lines.push({ ps, rho: x.a.rho, oil }); } if (!lines.length) lines.push({ ps: e.p0, rho: e.rho, oil: 0 });
    const at = (l, h) => h <= l.oil ? l.ps + Tank.OIL * e.g * h : l.ps + Tank.OIL * e.g * l.oil + l.rho * e.g * (h - l.oil), oilBoth = lines.some((l) => l.oil > 0);
    const ps = lines.flatMap((l) => [l.ps, at(l, hmax)]).map((p) => p / 1000), yr = Graphs.nice(Math.min(...ps), Math.max(...ps), false), A = this.axes([0, hmax], yr, oilBoth ? 'depth below the top (m)' : 'depth h (m)', 'p (kPa)', { broken: yr[0] > 0 });
    const cols = [Graphs.C.p, '#f2d27a', '#c99af0']; lines.forEach((l, k) => this.line(l.oil > 0 ? [[0, l.ps / 1000], [l.oil, at(l, l.oil) / 1000], [hmax, at(l, hmax) / 1000]] : [[0, l.ps / 1000], [hmax, at(l, hmax) / 1000]], A.X, A.Y, cols[k % 3]));
    const wn = Tank.layerName(e.liquid);
    this.key(lines.map((l, k) => [l.oil > 0 ? 'p = p₀ + ρ_oil g h_oil + ρ_' + wn + ' g h_' + wn : (Math.abs(l.ps - e.p0) < 1 ? 'p = p₀ + ρ g h' : l.ps < 1 ? 'p = 0 + ρ g h (vacuum above)' : 'p = p_surface + ρ g h') + (l.rho !== e.rho ? ' (oil)' : ''), cols[k % 3]]));
    for (const x of probes) { const px = A.X(x.a.layers && x.a.layers.length === 2 ? x.a.layers[0].h + x.a.layers[1].h : x.a.h), py = A.Y(x.a.p / 1000); g.fillStyle = '#ffd66b'; g.beginPath(); g.arc(px, py, 4.5, 0, 7); g.fill(); g.font = '600 11px ' + Renderer.MONO; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText(m.probes.length > 1 ? 'p' + (x.i + 1) : 'probe', px + 6, py - 3); } }
  depthF(b, m) { const i = Math.max(0, m.bodies.findIndex((x) => x.id === b.selId)), bd = m.bodies[i]; if (!bd) { this.note('Add a block.'); return; } const el = bd.el, ys = m.bodies.map((x) => x.y), g = b.env.g, FG = Float.mass(el) * g, pts = [], F = Renderer.FORCE;
    // the block's bottom lowered from just above the surface to the floor, everything else held where it is
    const top = Math.max(m.level(ys) + 0.03, bd.y + 0.01), n = 160; for (let k = 0; k <= n; k++) { const y = top - top * k / n, q = ys.slice(); q[i] = y; const h = m.level(q), FB = m.rho * g * Float.a(el) * clamp(h - y, 0, el.h); pts.push([h - y, FB]); }
    const dmax = Math.max(...pts.map((p) => p[0])), yr = Graphs.nice(0, Math.max(FG, ...pts.map((p) => p[1])), true), A = this.axes([Math.min(0, pts[0][0], m.h - bd.y), dmax], yr, 'depth of the bottom below the surface (m)', 'force (N)');
    this.line([[pts[0][0], FG], [dmax, FG]], A.X, A.Y, F.gravity.col, { dash: [5, 4] }); this.line(pts, A.X, A.Y, F.buoyant.col); this.line(pts.map((p) => [p[0], Math.max(0, FG - p[1])]), A.X, A.Y, F.tension.col);
    const now = m.h - bd.y, s = m.state(bd), G = this.g; G.fillStyle = '#ffd66b'; for (const v of [s.FB, Math.max(0, FG - s.FB)]) { G.beginPath(); G.arc(A.X(now), A.Y(v), 4, 0, 7); G.fill(); }
    this.key([['F_G', F.gravity.col], ['F_B', F.buoyant.col], [el.hang ? 'F_T = F_G − F_B (the scale)' : 'F_G − F_B', F.tension.col]]); }
  motion(b, m) { const R = m.rec, xr = this.times(R), ys = R.flatMap((r) => r.b.map((x) => x.y + 0)), yr = Graphs.nice(0, Math.max(0.05, ...ys, m.set.H * 0.6), true), A = this.axes(xr, yr, 't (s)', 'y (m)');
    m.bodies.forEach((bd, i) => { const M2 = Data.material(bd.el.mat), col = M2 ? M2[3] : '#b8a8f0'; this.line(R.map((r) => [r.t, r.b[i] ? r.b[i].y : null]), A.X, A.Y, col); });
    this.line([[xr[0], m.h], [xr[1], m.h]], A.X, A.Y, 'rgba(120,180,240,0.6)', { dash: [4, 4], w: 1.2 }); this.key(m.bodies.map((bd) => { const M2 = Data.material(bd.el.mat); return [M2 ? M2[1] : 'Block', M2 ? M2[3] : '#b8a8f0']; }).concat([['surface', 'rgba(120,180,240,0.8)']])); }
  forces(b, m) { const R = m.rec, i = Math.max(0, m.bodies.findIndex((x) => x.id === b.selId)), xr = this.times(R), vals = R.flatMap((r) => r.b[i] ? [r.b[i].FB, r.b[i].FG, r.b[i].S, r.b[i].FD] : []), yr = Graphs.nice(Math.min(0, ...vals), Math.max(1, ...vals), true), A = this.axes(xr, yr, 't (s)', 'force (N)'), F = Renderer.FORCE;
    const el = m.bodies[i] && m.bodies[i].el, sup = el && el.hang ? F.tension : F.normal;
    this.line(R.map((r) => [r.t, r.b[i] && r.b[i].FG]), A.X, A.Y, F.gravity.col); this.line(R.map((r) => [r.t, r.b[i] && r.b[i].FB]), A.X, A.Y, F.buoyant.col); this.line(R.map((r) => [r.t, r.b[i] && r.b[i].S]), A.X, A.Y, sup.col); this.line(R.map((r) => [r.t, r.b[i] && r.b[i].FD]), A.X, A.Y, F.drag.col, { w: 1.4 });
    this.key([['F_G', F.gravity.col], ['F_B', F.buoyant.col], [el && el.hang ? 'F_T' : 'F_N', sup.col], ['F_D (drag)', F.drag.col]]); }
  along(b, m) { const n = 200, L = m.length, e = b.env, P = []; for (let k = 0; k <= n; k++) { const q = m.point(L * k / n); P.push([q.x, q.gauge / 1000, q.ke / 1000, q.pe / 1000]); }
    const tot = P.map((p) => p[1] + p[2] + p[3]), lo = Math.min(0, ...P.map((p) => p[1])), yr = Graphs.nice(lo, Math.max(...tot), true), A = this.axes([0, L], yr, 'x along the pipe (m)', 'kPa'), g = this.g;
    const band = (f0, f1, col) => { g.beginPath(); P.forEach((p, i) => { const x = A.X(p[0]), y = A.Y(f1(p)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); for (let i = P.length - 1; i >= 0; i--) g.lineTo(A.X(P[i][0]), A.Y(f0(P[i]))); g.closePath(); g.fillStyle = col; g.fill(); };
    band(() => 0, (p) => p[3], 'rgba(127,214,143,0.45)'); band((p) => p[3], (p) => p[3] + p[2], 'rgba(255,179,107,0.55)'); band((p) => p[3] + p[2], (p) => p[3] + p[2] + p[1], 'rgba(108,184,255,0.45)');
    this.line(P.map((p, i) => [p[0], tot[i]]), A.X, A.Y, Graphs.C.total, { w: 1.6, dash: [5, 3] });
    for (const q of m.pipe.gauges) { const x = A.X(q.x); g.strokeStyle = 'rgba(240,200,96,0.6)'; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(x, A.A.y0); g.lineTo(x, A.A.y1); g.stroke(); g.setLineDash([]); }
    this.key([['ρ g y', Graphs.C.pe], ['½ ρ v²', Graphs.C.ke], ['p − p₀', Graphs.C.p], ['sum', Graphs.C.total]]); void e; }
  level(b, m) { const R = m.rec, xr = this.times(R), K = m.set.leak, vmax = Math.max(0.5, ...R.flatMap((r) => r.v)), yr = Graphs.nice(0, Math.max(K.H, vmax), true), A = this.axes(xr, yr, 't (s)', 'h (m), v (m/s)');
    this.line(R.map((r) => [r.t, r.h]), A.X, A.Y, '#6cb8ff', { w: 2.4 }); const cols = ['#ffd66b', '#ffb36b', '#ff8fa3', '#c99af0']; K.holes.forEach((hl, i) => this.line(R.map((r) => [r.t, r.v[i]]), A.X, A.Y, cols[i % 4], { w: 1.6 }));
    this.key([['level h', '#6cb8ff'], ...K.holes.map((hl, i) => ['v' + (i + 1), cols[i % 4]])]); }
  lift(b, m) { const R = m.roof(), S = m.set.roof, vs = [], vm = 60; for (let k = 0; k <= 120; k++) { const v = vm * k / 120; vs.push([v, 0.5 * AIR * v * v * S.A / 1000]); } const yr = Graphs.nice(0, Math.max(R.FG / 1000 * 1.3, R.F / 1000), true), A = this.axes([0, vm], yr, 'wind speed v (m/s)', 'force (kN)');
    this.line(vs, A.X, A.Y, Renderer.FORCE.lift.col); this.line([[0, R.FG / 1000], [vm, R.FG / 1000]], A.X, A.Y, Renderer.FORCE.gravity.col, { dash: [5, 4] }); const g = this.g, x = A.X(S.v), y = A.Y(R.F / 1000); g.fillStyle = '#ffd66b'; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill();
    this.key([['F_lift = ½ ρ v² A', Renderer.FORCE.lift.col], ['F_G of the roof', Renderer.FORCE.gravity.col]]); }
  pressure(b, m) { const R = m.rec, ps = 1e12, tEnd = R.length ? R[R.length - 1].t : 0, xr = [0, Math.max(200, tEnd * ps)], vals = R.flatMap((r) => [r.p, r.th]).filter((x) => x != null), yr = Graphs.nice(0, Math.max(...vals, m.theory) / 1000 * 1.15, true), A = this.axes(xr, yr, 't (ps)', 'p (kPa)');
    this.line(R.map((r) => [r.t * ps, r.th / 1000]), A.X, A.Y, Graphs.C.total, { dash: [5, 4], w: 1.4 }); this.line(R.map((r) => [r.t * ps, r.p == null ? null : r.p / 1000]), A.X, A.Y, '#ffd66b'); this.key([['walls feel', '#ffd66b'], ['N k_B T / V', Graphs.C.total]]); }
  speeds(b, m) { const sp = m.speeds(), vr = m.vrms, vmax = vr * 2.6, nb = 26, w = vmax / nb, bins = new Array(nb).fill(0); for (const v of sp) { const i = Math.floor(v / w); if (i < nb) bins[i]++; }
    const curve = []; for (let k = 0; k <= 100; k++) { const v = vmax * k / 100; curve.push([v, m.mb(v) * sp.length * w]); } const yr = Graphs.nice(0, Math.max(...bins, ...curve.map((c) => c[1])), true), A = this.axes([0, vmax], yr, 'speed v (m/s)', 'molecules'), g = this.g;
    bins.forEach((n, i) => { const x0 = A.X(i * w) + 1, x1 = A.X((i + 1) * w) - 1, y = A.Y(n); g.fillStyle = 'rgba(108,184,255,0.55)'; g.fillRect(x0, y, x1 - x0, A.Y(0) - y); }); this.line(curve, A.X, A.Y, '#ffd66b'); this.key([['this sample', 'rgba(108,184,255,0.9)'], ['Maxwell–Boltzmann at T', '#ffd66b']]); }
}
