// =====================================================================
// Renderer -- paints the bench, back to front: the background and floor,
// the scene (vessels and liquid, blocks and tank, pipe, leaky tank, roof or
// gas box), the force arrows, the handles, and last of all the labels. No
// label is written over another: each has a few places it would like to go
// and, failing those, looks further out and draws a thin leader back to what
// it names (put(), as in Forces Bench). Every label's box ends up in
// this.boxes, which the tests check for overlaps.
// =====================================================================
class Renderer {
  memory = new Map();
  static C = { text: '#cdd8e3', dim: '#8496a8', gold: '#f0c860', halo: 'rgba(9,14,21,0.92)', glass: 'rgba(196,222,240,0.55)', glassHi: 'rgba(235,246,255,0.75)', floor: '#3a4757', metal: '#9fb3c6', warn: '#ff8a7a' };
  static FORCE = { gravity: { l: 'F', s: 'G', col: '#ff7a7a' }, buoyant: { l: 'F', s: 'B', col: '#5fd8c8' }, normal: { l: 'F', s: 'N', col: '#6cb8ff' }, tension: { l: 'F', s: 'T', col: '#9be07a' }, drag: { l: 'F', s: 'D', col: '#c9a0e8' }, lift: { l: 'F', s: 'lift', col: '#5fd8c8' } };
  static MONO = "'JetBrains Mono', monospace"; static SERIF = "'Source Serif 4', serif"; static SANS = "'Source Sans 3', sans-serif";
  static LABEL = '600 13px ' + Renderer.MONO;
  static sym(letter, sub, o) { o = o || {}; const px = o.px || 14, out = [{ t: letter, f: 'italic 600 ' + px + 'px ' + Renderer.SERIF, vec: !!o.vec, px }];
    if (sub) out.push({ t: sub, f: 'italic 600 ' + Math.round(px * 0.7) + 'px ' + Renderer.SERIF, dy: px * 0.3 }); return out; }
  static val(t) { return { t, f: '600 12px ' + Renderer.MONO }; }
  // "p = 105.7 kPa" or, with values hidden, just "p"
  eq(l, sub, text, word) { const runs = Renderer.sym(l, sub); if (text != null && this.b.shows('values') && this.b.shows(word || 'values')) runs.push(Renderer.val(' = ' + text)); return runs; }

  draw(g, bench, tool) { const v = bench.view; this.g = g; this.b = bench; this.v = v; this.w = v.w; this.h = v.h; this.s = v.s; this.m = bench.model; this.tool = tool;
    this.boxes = [{ x0: 0, y0: 0, x1: 0, y1: 0 }]; this.lines = []; this.seen = new Set(); this.labels = []; this.solids = [];
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; this.background();
    const sc = bench.scene; if (sc === 'tank') this.tank(); else if (sc === 'float') this.float(); else if (sc === 'flow') this[bench.sub.kind](); else this.gas();
    this.handles(); this.head();
    for (const L of this.labels) this.put(L.str, L.at, L.o);
    for (const k of this.memory.keys()) if (!this.seen.has(k)) this.memory.delete(k); g.restore(); }

  // ---- drawing helpers ----
  P(p) { return this.v.toCanvas(p); }
  L(str, at, o) { this.labels.push({ str, at, o: o || {} }); }
  background() { const g = this.g, W = this.w, H = this.h, bg = g.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75); bg.addColorStop(0, '#141f2c'); bg.addColorStop(1, '#0a1119'); g.fillStyle = bg; g.fillRect(0, 0, W, H); }
  floor(y) { const g = this.g, c = this.P({ x: 0, y: y || 0 }), gr = g.createLinearGradient(0, c.y, 0, this.h); gr.addColorStop(0, '#3b4a5b'); gr.addColorStop(0.08, '#26313d'); gr.addColorStop(1, '#141b23'); g.fillStyle = gr; g.fillRect(0, c.y, this.w, this.h - c.y);
    g.strokeStyle = 'rgba(210,225,240,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, c.y + 0.5); g.lineTo(this.w, c.y + 0.5); g.stroke(); this.lines.push([0, c.y, this.w, c.y]); }
  poly(pts, close) { const g = this.g; g.beginPath(); pts.forEach((p, i) => { const c = this.P(p); if (i) g.lineTo(c.x, c.y); else g.moveTo(c.x, c.y); }); if (close) g.closePath(); }
  // a liquid region: lighter at its surface, darker with depth (as the pressure grows)
  liquid(pts, col, alpha) { const g = this.g, ys = pts.map((p) => this.P(p).y), top = Math.min(...ys), bot = Math.max(...ys), c = Renderer.rgb(col), gr = g.createLinearGradient(0, top, 0, Math.max(bot, top + 1));
    gr.addColorStop(0, Renderer.tone(c, 1.15, alpha || 0.62)); gr.addColorStop(1, Renderer.tone(c, 0.55, (alpha || 0.62) + 0.18)); this.poly(pts, true); g.fillStyle = gr; g.fill(); }
  surface(x0, x1, y, col) { const g = this.g, a = this.P({ x: x0, y }), b = this.P({ x: x1, y }); g.strokeStyle = Renderer.tone(Renderer.rgb(col), 1.5, 0.95); g.lineWidth = 1.6; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); this.lines.push([a.x, a.y, b.x, b.y]);
    // the free-surface mark ▽
    if (b.x - a.x > 26) { const m = (a.x + b.x) / 2 + Math.min(30, (b.x - a.x) * 0.28); g.fillStyle = 'rgba(230,240,250,0.85)'; g.beginPath(); g.moveTo(m - 5, a.y - 9); g.lineTo(m + 5, a.y - 9); g.lineTo(m, a.y - 2); g.closePath(); g.fill(); g.fillRect(m - 4, a.y + 3, 8, 1.2); g.fillRect(m - 2.5, a.y + 6, 5, 1.2); } }
  glass(pts, closedTop) { const g = this.g, n = pts.length, path = closedTop ? [...pts, pts[0]] : pts; g.save(); g.lineJoin = 'round';
    for (const [lw, col] of [[6, 'rgba(160,190,215,0.28)'], [2.4, Renderer.C.glass], [1, Renderer.C.glassHi]]) { this.poly(path, false); g.lineWidth = lw; g.strokeStyle = col; g.stroke(); }
    g.restore(); for (let i = 1; i < path.length; i++) { const a = this.P(path[i - 1]), c = this.P(path[i]); this.lines.push([a.x, a.y, c.x, c.y]); } void n; }
  arrow(from, to, col, w) { const g = this.g, dx = to.x - from.x, dy = to.y - from.y, L = Math.hypot(dx, dy); if (L < 3) return; const ux = dx / L, uy = dy / L, hw = w || 3, hl = Math.min(13, L * 0.45), bx = to.x - ux * hl, by = to.y - uy * hl;
    g.save(); g.setLineDash([]); g.lineCap = 'butt'; g.strokeStyle = 'rgba(5,9,14,0.85)'; g.lineWidth = hw + 2.2; g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(bx, by); g.stroke();
    g.strokeStyle = col; g.lineWidth = hw; g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(bx, by); g.stroke();
    g.beginPath(); g.moveTo(to.x, to.y); g.lineTo(bx - uy * hl * 0.5, by + ux * hl * 0.5); g.lineTo(bx + uy * hl * 0.5, by - ux * hl * 0.5); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(5,9,14,0.85)'; g.lineWidth = 1; g.stroke(); g.restore();
    this.lines.push([from.x, from.y, to.x, to.y]); }
  // a dimension bracket between two canvas points, with ticks at the ends; its label is placed with the others
  bracket(a, c, str, key, col, side) { const g = this.g, dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; g.save(); g.strokeStyle = col || 'rgba(240,200,96,0.9)'; g.lineWidth = 1.2; g.setLineDash([]);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c.x, c.y); for (const p of [a, c]) { g.moveTo(p.x - nx * 5, p.y - ny * 5); g.lineTo(p.x + nx * 5, p.y + ny * 5); } g.stroke(); g.restore(); this.lines.push([a.x, a.y, c.x, c.y]);
    const m = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }, sd = side || 1; if (str) this.L(str, [{ x: m.x + nx * 12 * sd, y: m.y + ny * 12 * sd, align: nx * sd > 0.3 ? 'left' : nx * sd < -0.3 ? 'right' : undefined }, { x: m.x - nx * 12 * sd, y: m.y - ny * 12 * sd, align: nx * sd > 0.3 ? 'right' : nx * sd < -0.3 ? 'left' : undefined }], { color: col || '#f6d98a', anchor: m, key }); }
  dashed(a, c, col) { const g = this.g; g.save(); g.setLineDash([5, 4]); g.strokeStyle = col; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c.x, c.y); g.stroke(); g.restore(); this.lines.push([a.x, a.y, c.x, c.y]); }
  dot(c, r, fill, stroke) { const g = this.g; g.beginPath(); g.arc(c.x, c.y, r, 0, 2 * Math.PI); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.2; g.stroke(); } }
  static rgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  static tone(c, k, a) { const f = (x) => Math.round(k >= 1 ? Math.min(255, x + (255 - x) * (k - 1)) : x * k); return 'rgba(' + f(c[0]) + ',' + f(c[1]) + ',' + f(c[2]) + ',' + (a == null ? 1 : a) + ')'; }
  // a box with a little depth (extruded up and to the right), lit from the upper left
  box(x0, y0, x1, y1, col, o) { const g = this.g, c = Renderer.rgb(col), a = this.P({ x: x0, y: y1 }), b = this.P({ x: x1, y: y0 }), dp = Math.max(4, Math.min(12, (b.x - a.x) * 0.22)), dv = { x: dp * 0.62, y: -dp * 0.5 }, al = (o && o.alpha) || 1;
    g.save(); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x + dv.x, a.y + dv.y); g.lineTo(b.x + dv.x, a.y + dv.y); g.lineTo(b.x, a.y); g.closePath(); g.fillStyle = Renderer.tone(c, 1.25, al); g.fill(); g.strokeStyle = 'rgba(5,9,14,0.55)'; g.lineWidth = 1; g.stroke();
    g.beginPath(); g.moveTo(b.x, a.y); g.lineTo(b.x + dv.x, a.y + dv.y); g.lineTo(b.x + dv.x, b.y + dv.y); g.lineTo(b.x, b.y); g.closePath(); g.fillStyle = Renderer.tone(c, 0.62, al); g.fill(); g.stroke();
    const gr = g.createLinearGradient(0, a.y, 0, b.y); gr.addColorStop(0, Renderer.tone(c, 1.1, al)); gr.addColorStop(1, Renderer.tone(c, 0.78, al)); g.fillStyle = gr; g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    g.strokeStyle = 'rgba(5,9,14,0.6)'; g.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y); g.strokeStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.moveTo(a.x + 1.5, b.y - 1.5); g.lineTo(a.x + 1.5, a.y + 1.5); g.lineTo(b.x - 1.5, a.y + 1.5); g.stroke(); g.restore();
    this.solids.push({ x0: a.x, y0: a.y + dv.y, x1: b.x + dv.x, y1: b.y }); return { a, b }; }

  // ==================================================================
  // Pressure: vessels, the U-tube, probes
  // ==================================================================
  tank() { const M = this.m, env = this.b.env, col = env.colour; this.floor(0);
    for (const q of M.pipes()) { this.liquid([{ x: q.x0, y: 0 }, { x: q.x0, y: q.y1 }, { x: q.x1, y: q.y1 }, { x: q.x1, y: 0 }], col); const g = this.g, a = this.P({ x: q.x0, y: q.y1 }), c = this.P({ x: q.x1, y: q.y1 }); g.strokeStyle = Renderer.C.glass; g.lineWidth = 2.4; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c.x, c.y); g.stroke(); }
    for (const v of M.vessels) { if (v.shape === 'utube') { this.utube(v); continue; } const L = M.level(v), R = Tank.rows(v), pts = [];
      for (const r of R) if (r[0] < L) pts.push({ x: r[1], y: r[0] }); const e = Tank.edges(v, L); pts.push({ x: e[0], y: L }, { x: e[1], y: L }); for (const r of R.slice().reverse()) if (r[0] < L) pts.push({ x: r[2], y: r[0] });
      this.liquid(pts, col); this.surface(e[0], e[1], L, col); this.glass(Tank.outline(v), false);
      // the depth of the liquid, as a bracket beside the vessel
      const ex = Math.max(...Tank.outline(v).map((p) => p.x)), a = this.P({ x: Tank.edges(v, 0)[1], y: 0 }), top = this.P({ x: e[1], y: L }), bx = Math.max(a.x, top.x) + 12;
      if (top.y < a.y - 14) this.bracket({ x: bx, y: a.y }, { x: bx, y: top.y }, this.b.selId === v.id || M.vessels.length === 1 ? this.eq('h', '', Fmt.len(L), 'depth') : null, 'h' + v.id, 'rgba(240,200,96,0.55)', 1); void ex; }
    for (const q of M.probes) this.probe(q); }
  utube(v) { const M = this.m, U = M.utube(v), A = Tank.arms(v), env = this.b.env, col = env.colour, w = v.w;
    this.liquid([{ x: A.L - A.h, y: 0 }, { x: A.L - A.h, y: U.yL }, { x: A.L + A.h, y: U.yL }, { x: A.L + A.h, y: w }, { x: A.R - A.h, y: w }, { x: A.R - A.h, y: U.yR }, { x: A.R + A.h, y: U.yR }, { x: A.R + A.h, y: 0 }], col);
    if (U.oil > 0) { this.liquid([{ x: A.R - A.h, y: U.yR }, { x: A.R - A.h, y: U.yR + U.oil }, { x: A.R + A.h, y: U.yR + U.oil }, { x: A.R + A.h, y: U.yR }], '#d6b24a', 0.7); this.surface(A.R - A.h, A.R + A.h, U.yR + U.oil, '#d6b24a'); }
    else this.surface(A.R - A.h, A.R + A.h, U.yR, col);
    const g = this.g;
    if (U.closed) { // the gas above the left arm, and its bulb
      const t = this.P({ x: A.L - A.h, y: v.H }), r = this.P({ x: A.L + A.h, y: U.yL }), vac = U.pL < 1;
      g.fillStyle = vac ? 'rgba(10,14,20,0.55)' : 'rgba(255,190,120,0.16)'; g.fillRect(t.x, t.y, r.x - t.x, r.y - t.y);
      const bc = this.P({ x: A.L - A.h - 0.06 - Math.max(0.05, 0.6 * w), y: v.H + 0.02 }), rb = Math.max(9, Math.min(24, 0.06 * this.s));
      if (!vac) { g.strokeStyle = Renderer.C.glass; g.lineWidth = 4; g.beginPath(); g.moveTo(t.x + 2, t.y); g.lineTo(t.x + 2, t.y - 10); g.lineTo(bc.x + rb * 0.8, t.y - 10); g.stroke();
        const gr = g.createRadialGradient(bc.x - rb * 0.3, bc.y - rb * 0.3, 1, bc.x, bc.y, rb); gr.addColorStop(0, 'rgba(255,214,160,0.55)'); gr.addColorStop(1, 'rgba(200,130,60,0.35)'); this.dot(bc, rb, gr, Renderer.C.glass);
        this.L(this.eq('p', 'gas', Fmt.p(U.pL), 'pressure'), [{ x: bc.x, y: bc.y - rb - 11 }, { x: bc.x - rb - 6, y: bc.y, align: 'right' }], { color: '#ffd0a0', anchor: bc, key: 'gas' + v.id });
        this.solids.push({ x0: bc.x - rb, y0: bc.y - rb, x1: bc.x + rb, y1: bc.y + rb }); }
      else this.L([{ t: 'vacuum', f: '600 12px ' + Renderer.SANS }], [{ x: (t.x + r.x) / 2, y: t.y - 12 }], { color: '#b9c6d3', anchor: { x: (t.x + r.x) / 2, y: t.y }, key: 'vac' + v.id }); }
    else this.surface(A.L - A.h, A.L + A.h, U.yL, col);
    this.glass(Tank.outline(v), false); if (U.closed) { const a = this.P({ x: A.L - A.h, y: v.H }), b = this.P({ x: A.L + A.h, y: v.H }); g.strokeStyle = Renderer.C.glass; g.lineWidth = 2.4; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    // the level difference
    const top = Math.max(U.yL, U.yR + U.oil), bot = U.yL > U.yR + U.oil ? U.yR + U.oil : U.yL, bx = this.P({ x: A.R + A.h, y: 0 }).x + 14;
    if (Math.abs(U.yL - (U.yR + U.oil)) * this.s > 10) { const a = this.P({ x: 0, y: top }), c = this.P({ x: 0, y: bot }); this.dashed(this.P({ x: A.L - A.h, y: top }), { x: bx, y: a.y }, 'rgba(240,200,96,0.45)'); this.dashed(this.P({ x: A.L - A.h, y: bot }), { x: bx, y: c.y }, 'rgba(240,200,96,0.45)');
      this.bracket({ x: bx, y: c.y }, { x: bx, y: a.y }, this.eq('Δh', '', Fmt.len(top - bot), 'depth'), 'dh' + v.id, '#f6d98a', 1); }
    // the oil column's own label, unless a probe is showing the oil's depth (h_oil from under it, or its own h inside it), so no two h's compete
    const inOil = M.probes.some((q) => { const a = M.at(q); return a.vessel === v.id && a.where === 'oil' && a.h * this.s > 14; });
    if (U.oil > 0 && !(this.oilBy(v.id) && U.oil * this.s > 14) && !inOil) { const a = this.P({ x: A.R + A.h, y: U.yR }), c = this.P({ x: A.R + A.h, y: U.yR + U.oil }); this.L(this.eq('h', 'oil', Fmt.len(U.oil), 'depth'), [{ x: a.x + 8, y: (a.y + c.y) / 2, align: 'left' }], { color: '#f2d27a', anchor: { x: a.x, y: (a.y + c.y) / 2 }, key: 'oil' + v.id }); } }
  // the probe that marks a U-tube's oil layer (the first one down in the liquid under it), if any
  oilBy(vid) { return this.m.probes.find((q) => { const a = this.m.at(q); return a.vessel === vid && a.layers && a.layers.length === 2; }) || null; }
  probe(q) { const M = this.m, a = M.at(q), c = this.P(q), g = this.g, sel = this.b.selId === q.id, maxG = Math.max(1, ...M.probes.map((x) => M.at(x).gauge), ...M.vessels.map((v) => (M.info(v).gBottom || 0)));
    // pressure pushes on the probe from every side, equally
    if (a.gauge > 0 && a.where !== 'gas') { const L = 8 + 20 * Math.min(1, a.gauge / maxG); for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) this.arrow({ x: c.x + dx * (L + 9), y: c.y + dy * (L + 9) }, { x: c.x + dx * 9, y: c.y + dy * 9 }, 'rgba(255,214,107,0.9)', 2); }
    if (sel) this.dot(c, 13, 'rgba(240,200,96,0.18)'); const gr = g.createRadialGradient(c.x - 2, c.y - 2, 1, c.x, c.y, 7); gr.addColorStop(0, '#fff4cf'); gr.addColorStop(1, '#c99a2e'); this.dot(c, 6.5, gr, 'rgba(5,9,14,0.8)');
    this.solids.push({ x0: c.x - 8, y0: c.y - 8, x1: c.x + 8, y1: c.y + 8 });
    const idx = M.probes.indexOf(q), name = M.probes.length > 1 ? String(idx + 1) : '';
    this.L(this.eq('p', name, Fmt.p(a.p), 'pressure'), [{ x: c.x + 16, y: c.y - 14, align: 'left' }, { x: c.x - 16, y: c.y - 14, align: 'right' }, { x: c.x + 16, y: c.y + 14, align: 'left' }, { x: c.x - 16, y: c.y + 14, align: 'right' }], { color: '#ffe3a0', anchor: c, key: 'pr' + q.id });
    // its depth: under a U-tube's oil, a bracket for each layer (h_water from the boundary down to the probe, h_oil above it), else
    // one bracket from the surface of the liquid it is in
    if (a.layers && a.layers.length === 2) { const bnd = this.P({ x: q.x, y: a.surface }), top = this.P({ x: q.x, y: a.top }), bx = c.x - 22, sub = Tank.layerName(a.layers[1].key) + (name ? ',' + name : '');
      if (c.y - bnd.y > 3) { const my = (c.y + bnd.y) / 2; this.bracket({ x: bx, y: c.y }, { x: bx, y: bnd.y }, null, null, 'rgba(255,214,107,0.75)'); this.L(this.eq('h', sub, Fmt.len(a.h), 'depth'), [{ x: bx - 8, y: my, align: 'right' }, { x: bx + 8, y: my, align: 'left' }], { color: '#ffd66b', anchor: { x: bx, y: my }, key: 'ph' + q.id }); }
      if (this.oilBy(a.vessel) === q && bnd.y - top.y > 14) { const my = (bnd.y + top.y) / 2; this.bracket({ x: bx, y: bnd.y }, { x: bx, y: top.y }, null, null, 'rgba(242,210,122,0.8)'); this.L(this.eq('h', 'oil', Fmt.len(a.layers[0].h), 'depth'), [{ x: bx - 8, y: my, align: 'right' }, { x: bx + 8, y: my, align: 'left' }], { color: '#f2d27a', anchor: { x: bx, y: my }, key: 'po' + q.id }); } }
    else if (a.surface != null && a.h * this.s > 14) { const s = this.P({ x: q.x, y: a.surface }); this.bracket({ x: c.x - 22, y: c.y }, { x: c.x - 22, y: s.y }, null, null, 'rgba(255,214,107,0.75)'); this.L(this.eq('h', name, Fmt.len(a.h), 'depth'), [{ x: c.x - 30, y: (c.y + s.y) / 2, align: 'right' }, { x: c.x - 14, y: (c.y + s.y) / 2, align: 'left' }], { color: '#ffd66b', anchor: { x: c.x - 22, y: (c.y + s.y) / 2 }, key: 'ph' + q.id }); } }

  // ==================================================================
  // Buoyancy: the tank, the blocks, their forces, the scale
  // ==================================================================
  float() { const M = this.m, S = M.set, env = this.b.env, col = env.colour, g = this.g; this.floor(0);
    const h = M.h, tl = this.P({ x: 0, y: S.H }), br = this.P({ x: S.W, y: 0 });
    // the liquid (behind the blocks), the level with no blocks in it
    this.liquid([{ x: 0, y: 0 }, { x: 0, y: h }, { x: S.W, y: h }, { x: S.W, y: 0 }], col, 0.5);
    // (one scale for every arrow, small enough that each block's F_G, drawn down from its centre, ends on the canvas)
    const fs = Math.max(1, ...M.bodies.map((b) => Float.mass(b.el) * env.g)), room = (b) => this.h - 22 - this.P({ x: 0, y: (b.el.rho >= env.rho && !b.el.hang ? 0 : Math.max(0, b.y)) + b.el.h / 2 }).y;
    const k = Math.min(Math.min(95, 0.32 * (br.y - tl.y)) / fs, ...M.bodies.map((b) => Math.max(12, room(b)) / Math.max(1e-9, Float.mass(b.el) * env.g)));
    for (const b of M.bodies) this.block(b, k);
    // the front of the liquid, over the parts of the blocks that are under
    const top = this.P({ x: 0, y: h }); g.fillStyle = Renderer.tone(Renderer.rgb(col), 0.9, 0.2); g.fillRect(tl.x, top.y, br.x - tl.x, br.y - top.y);
    this.surface(0, S.W, h, col);
    if (Math.abs(h - S.fill) * this.s > 2.5) { const a = this.P({ x: 0, y: S.fill }), c = this.P({ x: S.W, y: S.fill }); this.dashed(a, c, 'rgba(220,235,250,0.5)');
      this.L(this.eq('h', '0', null), [{ x: a.x + 6, y: a.y + (h > S.fill ? 10 : -10), align: 'left' }], { color: '#c6d6e6', anchor: { x: a.x + 4, y: a.y }, key: 'h0' }); }
    this.glass([{ x: 0, y: S.H }, { x: 0, y: 0 }, { x: S.W, y: 0 }, { x: S.W, y: S.H }], false);
    for (const b of M.bodies) this.forces(b, k); }
  block(b, k) { const el = b.el, M = this.m, x0 = el.x - el.w / 2, x1 = el.x + el.w / 2, M2 = Data.material(el.mat), col = M2 ? M2[3] : '#9c8fd0', g = this.g, sel = this.b.selId === el.id;
    if (el.hang) this.scale(b);
    if (sel) { const a = this.P({ x: x0, y: b.y + el.h }), c = this.P({ x: x1, y: b.y }); g.save(); g.shadowColor = 'rgba(240,200,96,0.8)'; g.shadowBlur = 14; g.strokeStyle = 'rgba(240,200,96,0.9)'; g.lineWidth = 2; g.strokeRect(a.x - 3, a.y - 3, c.x - a.x + 6, c.y - a.y + 6); g.restore(); }
    const { a, b: c } = this.box(x0, b.y, x1, b.y + el.h, col, { alpha: el.mat === 'ice' ? 0.85 : 1 });
    // the part under the surface: hatched, its volume named
    const st = M.state(b), sub = st.sub; if (sub > 1e-6) { const s = this.P({ x: x0, y: b.y + sub }); g.save(); g.beginPath(); g.rect(a.x, s.y, c.x - a.x, c.y - s.y); g.clip(); g.strokeStyle = 'rgba(20,60,110,0.55)'; g.lineWidth = 1.2;
      for (let x = a.x - (c.y - s.y); x < c.x; x += 7) { g.beginPath(); g.moveTo(x, c.y); g.lineTo(x + (c.y - s.y), s.y); g.stroke(); } g.restore(); }
    const name = this.m.bodies.length > 1 ? (M2 ? M2[1] : 'Block') : (M2 ? M2[1] : 'Block');
    this.L([{ t: name, f: '600 12px ' + Renderer.SANS }, ...(this.b.shows('values') ? [Renderer.val(' ' + Fmt.kg(st.m))] : [])], [{ x: (a.x + c.x) / 2, y: a.y - 14 }, { x: c.x + 14, y: (a.y + c.y) / 2, align: 'left' }, { x: a.x - 10, y: (a.y + c.y) / 2, align: 'right' }], { color: '#e6edf3', anchor: { x: (a.x + c.x) / 2, y: a.y }, key: 'n' + el.id });
    if (sub > 1e-6 && this.b.shows('values') && this.b.shows('volume')) this.L(this.eq('V', 'sub', Fmt.L(st.Vsub)), [{ x: c.x + 14, y: c.y - 10, align: 'left' }, { x: a.x - 10, y: c.y - 10, align: 'right' }], { color: '#9fd8ff', anchor: { x: c.x, y: c.y - 6 }, key: 'v' + el.id }); }
  scale(b) { const el = b.el, g = this.g, top = this.P({ x: el.x, y: b.y + el.h }), st = this.m.state(b), F = st.support === 'tension' ? st.S : 0, hookY = this.P({ x: el.x, y: el.y + el.h }).y;
    // the scale hangs where the string holds the block (slack: the block has floated up off it)
    const bodyH = 46, bodyW = 22, by = Math.min(hookY - 26 - bodyH, this.P({ x: 0, y: this.m.set.H }).y - bodyH - 14);
    g.save(); g.fillStyle = '#5d6a77'; g.fillRect(top.x - 26, 28, 52, 5); g.strokeStyle = 'rgba(200,210,220,0.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(top.x, 33); g.lineTo(top.x, by); g.stroke(); this.solids.push({ x0: top.x - 26, y0: 28, x1: top.x + 26, y1: 33 });
    const gr = g.createLinearGradient(top.x - bodyW / 2, 0, top.x + bodyW / 2, 0); gr.addColorStop(0, '#6f7d8b'); gr.addColorStop(0.45, '#d3dde6'); gr.addColorStop(1, '#5d6a77'); g.fillStyle = gr; g.fillRect(top.x - bodyW / 2, by, bodyW, bodyH); g.strokeStyle = 'rgba(5,9,14,0.7)'; g.lineWidth = 1; g.strokeRect(top.x - bodyW / 2, by, bodyW, bodyH);
    // its pointer, lower for a bigger reading
    const fs = Math.max(1, Float.mass(el) * this.b.env.g), py = by + 6 + (bodyH - 12) * Math.min(1, F / fs); g.fillStyle = '#c23b3b'; g.fillRect(top.x - bodyW / 2 + 3, py - 1, bodyW - 6, 2.4);
    g.strokeStyle = 'rgba(220,226,232,0.9)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(top.x, by + bodyH); g.lineTo(top.x, hookY - 4); g.stroke(); g.beginPath(); g.arc(top.x, hookY - 4, 4, 0, Math.PI); g.stroke();
    // the string: taut down to the block, or slack (the block floats above where the string would hold it)
    g.strokeStyle = F > 0 ? 'rgba(232,220,192,0.95)' : 'rgba(232,220,192,0.5)'; g.setLineDash(F > 0 ? [] : [3, 3]); g.beginPath(); g.moveTo(top.x, hookY); g.lineTo(top.x, Math.max(top.y, hookY)); if (top.y < hookY) { g.moveTo(top.x, hookY); g.quadraticCurveTo(top.x + 10, (hookY + top.y) / 2, top.x, top.y); } g.stroke(); g.restore();
    this.solids.push({ x0: top.x - bodyW / 2, y0: by, x1: top.x + bodyW / 2, y1: by + bodyH });
    this.L([{ t: 'scale ', f: '600 12px ' + Renderer.SANS }, ...(this.b.shows('values') && this.b.shows('scale') ? [Renderer.val(Fmt.N(F))] : [Renderer.val('•••')])], [{ x: top.x + bodyW / 2 + 8, y: by + bodyH / 2, align: 'left' }, { x: top.x - bodyW / 2 - 8, y: by + bodyH / 2, align: 'right' }], { color: '#e6edf3', anchor: { x: top.x, y: by + bodyH / 2 }, key: 'sc' + el.id }); }
  forces(b, k) { if (!this.b.shows('forces')) return; const el = b.el, st = this.m.state(b), c = this.P({ x: el.x, y: b.y + el.h / 2 }), list = [['gravity', -st.FG], ['buoyant', st.FB]];
    if (st.S > 0) list.push([st.support, st.S]); if (Math.abs(st.FD) > 0.02 * st.FG) list.push(['drag', st.FD]);
    // F_G and F_D from the centre, F_B from the centre of the part under, F_N up from the bottom, F_T from the top
    const off = { gravity: -5, buoyant: 5, normal: -14, tension: 14, drag: 14 };
    for (const [kind, F] of list) { if (Math.abs(F) < 1e-6) continue; const L = Math.max(10, Math.abs(F) * k), f = Renderer.FORCE[kind], x = c.x + off[kind];
      let y0 = c.y; if (kind === 'buoyant') y0 = this.P({ x: 0, y: b.y + st.sub / 2 }).y; if (kind === 'normal') y0 = this.P({ x: 0, y: b.y }).y; if (kind === 'tension') y0 = this.P({ x: 0, y: b.y + el.h }).y;
      const tip = { x, y: y0 - Math.sign(F) * L }; this.arrow({ x, y: y0 }, tip, f.col, 3.2);
      const word = kind === 'buoyant' ? 'buoyant' : kind === 'tension' ? 'scale' : 'values', up = F > 0;
      this.L(this.eq(f.l, f.s, Fmt.N(Math.abs(F)), word), [{ x: x + 9, y: tip.y + (up ? 8 : -8), align: 'left' }, { x: x - 9, y: tip.y + (up ? 8 : -8), align: 'right' }, { x, y: tip.y + (up ? -12 : 12) }], { color: Renderer.tone(Renderer.rgb(f.col), 1.2), anchor: tip, key: kind + el.id, halo: 3.5 }); } }

  // ==================================================================
  // Flow: the pipe, the leaky tank, the roof
  // ==================================================================
  pipe() { const M = this.m, P = M.pipe, env = this.b.env, g = this.g, n = 160, Lt = M.length, top = [], bot = []; this.floor(0);
    for (let i = 0; i <= n; i++) { const x = Lt * i / n, s = M.shape(x); top.push({ x, y: s.y + s.d / 2 }); bot.push({ x, y: s.y - s.d / 2 }); }
    // supports from the floor
    g.strokeStyle = 'rgba(150,170,190,0.35)'; g.lineWidth = 3; for (let i = 0; i < P.sections.length; i++) { const x = (i + 0.5) * P.L, s = M.shape(x), a = this.P({ x, y: s.y - s.d / 2 }), f = this.P({ x, y: 0 }); if (f.y - a.y > 4) { g.beginPath(); g.moveTo(a.x, a.y + 2); g.lineTo(f.x, f.y); g.stroke(); } }
    this.liquid([...bot, ...top.slice().reverse()], env.colour, 0.55);
    // tracer dots, each with a streak behind it as long as it goes in 0.06 s: the faster, the longer
    const Lp = this.P({ x: 1, y: 0 }).x - this.P({ x: 0, y: 0 }).x; void Lp;
    // (the streak follows the pipe, through its bends, and is at most half a section long: a fast jet drew one straight line back over a hill)
    if (this.b.shows('speed') || true) { g.save(); const at = (x, f) => { const sh = M.shape(x); return this.P({ x, y: sh.y + f * sh.d }); };
      for (const q of M.dots) { const s = M.shape(q.x), v = P.Q / s.A, c = at(q.x, q.f), x0 = Math.max(0, q.x - Math.min(v * 0.06, 0.5 * P.L));
        g.strokeStyle = 'rgba(225,242,255,0.45)'; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i <= 6; i++) { const p = at(x0 + (q.x - x0) * i / 6, q.f); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); } g.stroke(); this.dot(c, 1.7, 'rgba(240,250,255,0.95)'); } g.restore(); }
    // the walls: metal
    for (const edge of [top, bot]) { this.poly(edge, false); g.strokeStyle = '#5b6b7c'; g.lineWidth = 5; g.stroke(); this.poly(edge, false); g.strokeStyle = '#b8c7d6'; g.lineWidth = 2; g.stroke(); }
    for (const edge of [top, bot]) for (let i = 4; i < edge.length; i += 4) { const a = this.P(edge[i - 4]), c = this.P(edge[i]); this.lines.push([a.x, a.y, c.x, c.y]); }
    for (const x of [0, Lt]) { const s = M.shape(x), a = this.P({ x, y: s.y - s.d / 2 }), c = this.P({ x, y: s.y + s.d / 2 }); g.strokeStyle = 'rgba(184,199,214,0.5)'; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c.x, c.y); g.stroke(); g.setLineDash([]); }
    // the flow's direction
    const s0 = M.shape(0.08), a0 = this.P({ x: -0.02, y: s0.y }); if (P.Q > 0) this.arrow({ x: a0.x - 26, y: a0.y }, { x: a0.x - 4, y: a0.y }, 'rgba(225,242,255,0.8)', 2.2);
    // each section's diameter, under it
    P.sections.forEach((c, i) => { const x = (i + 0.5) * P.L, b = this.P({ x, y: c.y - c.d / 2 }); this.L(this.eq('d', P.sections.length > 1 ? String(i + 1) : '', Fmt.cm(c.d), 'size'), [{ x: b.x, y: b.y + 14 }, { x: b.x, y: b.y + 30 }], { color: '#b8c7d6', anchor: { x: b.x, y: b.y + 3 }, key: 'd' + c.id }); });
    for (const q of P.gauges) this.gauge(q);
    const lo = M.lowest(); if (lo.p < Flow.VAPOR) { const c = this.P({ x: lo.x, y: lo.y }); this.dot(c, 9, null, Renderer.C.warn); this.L([{ t: lo.p < 0 ? 'p < 0 here: impossible' : 'p below 2.3 kPa: the water boils', f: '700 12px ' + Renderer.SANS }], [{ x: c.x, y: c.y + 26 }, { x: c.x, y: c.y - 26 }], { color: Renderer.C.warn, anchor: c, key: 'warn' }); } }
  gauge(q) { const M = this.m, pt = M.point(q.x), g = this.g, c0 = this.P({ x: q.x, y: pt.y + pt.d / 2 }), r = 13, c = { x: c0.x, y: c0.y - 30 - r }, sel = this.b.selId === q.id;
    g.strokeStyle = '#8c9bab'; g.lineWidth = 3; g.beginPath(); g.moveTo(c0.x, c0.y - 2); g.lineTo(c.x, c.y + r); g.stroke();
    if (sel) this.dot(c, r + 5, 'rgba(240,200,96,0.2)'); const gr = g.createRadialGradient(c.x - 4, c.y - 4, 2, c.x, c.y, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#c9d3dc'); this.dot(c, r, gr, '#46525e');
    // needle: 0 to 400 kPa (absolute) over 270° (none when a task hides the pressure: two needles would show the difference)
    if (this.b.shows('pressure')) { const f = clamp(pt.p / 400000, 0, 1), ang = Math.PI * 0.75 + f * Math.PI * 1.5; g.strokeStyle = '#c23b3b'; g.lineWidth = 2; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x + Math.cos(ang) * (r - 3), c.y + Math.sin(ang) * (r - 3)); g.stroke(); } this.dot(c, 2, '#333');
    this.solids.push({ x0: c.x - r, y0: c.y - r, x1: c.x + r, y1: c.y + r }); const name = M.pipe.gauges.length > 1 ? String(M.pipe.gauges.indexOf(q) + 1) : '';
    this.L(this.eq('p', name, Fmt.p(pt.p), 'pressure'), [{ x: c.x, y: c.y - r - 22 }, { x: c.x + r + 8, y: c.y - 8, align: 'left' }, { x: c.x - r - 8, y: c.y - 8, align: 'right' }], { color: '#ffe3a0', anchor: { x: c.x, y: c.y - r }, key: 'gp' + q.id });
    this.L(this.eq('v', name, Fmt.vel(pt.v), 'speed'), [{ x: c.x, y: c.y - r - 7 }, { x: c.x + r + 8, y: c.y + 8, align: 'left' }, { x: c.x - r - 8, y: c.y + 8, align: 'right' }], { color: '#bfe6ff', anchor: { x: c.x, y: c.y - r }, key: 'gv' + q.id }); }
  leak() { const M = this.m, K = M.set.leak, env = this.b.env, col = env.colour, g = this.g, h = M.level; this.floor(0);
    // the stand
    const s0 = this.P({ x: 0.03, y: K.stand }), s1 = this.P({ x: K.W - 0.03, y: 0 }); g.fillStyle = '#4a5866'; for (const x of [s0.x, s1.x - 6]) g.fillRect(x, s0.y, 6, s1.y - s0.y); g.fillRect(s0.x, s0.y, s1.x - s0.x, 5); this.solids.push({ x0: s0.x, y0: s0.y, x1: s1.x, y1: s0.y + 5 });
    // the water, the jets, the walls
    this.liquid([{ x: 0, y: K.stand }, { x: 0, y: K.stand + h }, { x: K.W, y: K.stand + h }, { x: K.W, y: K.stand }], col); this.surface(0, K.W, K.stand + h, col);
    if (K.keep) { const t = this.P({ x: 0.12, y: K.stand + K.H + 0.06 }), b2 = this.P({ x: 0.12, y: K.stand + h }); g.strokeStyle = Renderer.tone(Renderer.rgb(col), 1.2, 0.7); g.lineWidth = 3; g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(b2.x, b2.y); g.stroke(); g.fillStyle = '#7d8b99'; g.fillRect(t.x - 9, t.y - 5, 18, 6); this.lines.push([t.x, t.y, b2.x, b2.y]); }   // (labels keep off the filling pipe)
    K.holes.forEach((hl, i) => { const q = M.hole(hl), o = { x: K.W, y: K.stand + hl.y }, c = this.P(o);
      if (q.v > 0) { const T = q.t, pts = []; for (let k = 0; k <= 40; k++) { const t = T * k / 40; pts.push({ x: o.x + q.v * t, y: o.y - 0.5 * env.g * t * t }); }
        this.poly(pts, false); g.strokeStyle = Renderer.tone(Renderer.rgb(col), 1.25, 0.85); g.lineWidth = Math.max(2, hl.d * this.s * 0.9); g.stroke();
        for (let k = 0; k < 4; k++) { const t = ((M.t * 1.6 + k / 4 + i * 0.13) % 1) * T, p = this.P({ x: o.x + q.v * t, y: o.y - 0.5 * env.g * t * t }); this.dot(p, 1.8, 'rgba(235,248,255,0.9)'); }
        for (let k = 4; k <= 40; k += 4) { const a = this.P(pts[k - 4]), b = this.P(pts[k]); this.lines.push([a.x, a.y, b.x, b.y]); }
        const land = this.P({ x: o.x + q.R, y: 0 }); this.dot(land, 3, '#ffd66b');
        this.L(this.eq('v', String(i + 1), Fmt.vel(q.v), 'speed'), [{ x: c.x + 12, y: c.y - 12, align: 'left' }, { x: c.x + 12, y: c.y + 12, align: 'left' }], { color: '#bfe6ff', anchor: c, key: 'hv' + hl.id }); }
      this.dot(c, Math.max(3, hl.d * this.s / 2), '#0a1119', '#9fb3c6'); });
    // where each lands, measured from the wall, stacked under the floor (shortest nearest)
    const rs = K.holes.map((hl, i) => ({ i, R: M.hole(hl).R, v: M.hole(hl).v })).filter((r) => r.v > 0).sort((a, b) => a.R - b.R);
    rs.forEach((r, k) => { const a = this.P({ x: K.W, y: 0 }), b = this.P({ x: K.W + r.R, y: 0 }), y = a.y + 14 + k * 21; if (b.x - a.x > 12) this.bracket({ x: a.x, y }, { x: b.x, y }, null, null, 'rgba(255,214,107,0.8)');
      this.L(this.eq('R', String(r.i + 1), Fmt.m(r.R), 'range'), [{ x: b.x + 8, y, align: 'left' }], { color: '#ffd66b', anchor: { x: b.x, y }, key: 'R' + r.i }); });
    this.glass([{ x: 0, y: K.stand + K.H }, { x: 0, y: K.stand }, { x: K.W, y: K.stand }, { x: K.W, y: K.stand + K.H }], false);
    // the depth of the lowest hole that still squirts
    const deep = K.holes.filter((hl) => M.hole(hl).v > 0).sort((a, b) => a.y - b.y)[0]; if (deep) { const a = this.P({ x: K.W * 0.25, y: K.stand + deep.y }), b = this.P({ x: K.W * 0.25, y: K.stand + h }); this.dashed({ x: a.x - 6, y: a.y }, this.P({ x: K.W, y: K.stand + deep.y }), 'rgba(240,200,96,0.4)');
      if (a.y - b.y > 14) this.bracket(a, b, this.eq('h', String(K.holes.indexOf(deep) + 1), Fmt.len(h - deep.y), 'depth'), 'hd', '#f6d98a', -1); } }
  roof() { const M = this.m, R = M.roof(), S = M.set.roof, g = this.g; this.floor(0);
    const told = this.b.shows('lift'), lift = R.lifts && told && this.b.playing ? Math.min(0.8, M.t * 0.6) : 0, house = { x0: 1, x1: 10, y1: 3.2 };
    // the walls and the inside
    const a = this.P({ x: house.x0, y: house.y1 }), b = this.P({ x: house.x1, y: 0 }); g.fillStyle = 'rgba(120,140,160,0.12)'; g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); g.fillStyle = '#7d6a58'; g.fillRect(a.x, a.y, 7, b.y - a.y); g.fillRect(b.x - 7, a.y, 7, b.y - a.y);
    // the roof: a slab
    const r0 = this.P({ x: house.x0 - 0.4, y: house.y1 + 0.35 + lift }), r1 = this.P({ x: house.x1 + 0.4, y: house.y1 + lift }); const ro = this.box(house.x0 - 0.4, house.y1 + lift, house.x1 + 0.4, house.y1 + 0.35 + lift, R.lifts && told ? '#b65a3c' : '#8a5a44'); void r0; void r1;
    // the wind: streaks moving left to right over the roof, still air inside
    g.save(); for (const q of M.dots) { const x = -0.8 + q.x * 13.6, y = house.y1 + 0.75 + q.f * 3.2, c = this.P({ x, y }), L = Math.min(60, S.v * 0.8); g.strokeStyle = 'rgba(220,235,250,' + (0.25 + 0.4 * q.f) + ')'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(c.x - L, c.y); g.lineTo(c.x, c.y); g.stroke(); } g.restore();
    this.L([{ t: 'wind ', f: '600 12px ' + Renderer.SANS }, ...this.eq('v', '', Fmt.vel(S.v), 'speed')], [{ x: this.P({ x: 0, y: 6.6 }).x, y: this.P({ x: 0, y: 6.6 }).y, align: 'left' }], { color: '#dbe8f4', key: 'wind' });
    this.L([{ t: 'inside: ', f: '600 12px ' + Renderer.SANS }, ...this.eq('p', '0', Fmt.p(R.pIn), 'pressure')], [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 22 }, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 44 }, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }], { color: '#c6d6e6', key: 'in' });
    this.L([...this.eq('p', 'above', Fmt.p(R.pOut), 'pressure')], [{ x: (a.x + b.x) / 2 + 90, y: ro.a.y - 22 }, { x: (a.x + b.x) / 2 + 90, y: ro.a.y - 44 }, { x: a.x + 60, y: ro.a.y - 22 }], { color: '#ffe3a0', key: 'out' });
    if (this.b.shows('forces')) { const c = { x: (ro.a.x + ro.b.x) / 2, y: (ro.a.y + ro.b.y) / 2 }, k = Math.min(120, 0.3 * this.h) / Math.max(R.F, R.FG, 1);
      this.arrow({ x: c.x - 40, y: c.y }, { x: c.x - 40, y: c.y - Math.max(8, R.F * k) }, Renderer.FORCE.lift.col, 3.4); this.arrow({ x: c.x + 40, y: c.y }, { x: c.x + 40, y: c.y + Math.max(8, R.FG * k) }, Renderer.FORCE.gravity.col, 3.4);
      this.L(this.eq('F', 'lift', Fmt.N(R.F), 'lift'), [{ x: c.x - 50, y: c.y - Math.max(8, R.F * k) + 4, align: 'right' }, { x: c.x - 30, y: c.y - Math.max(8, R.F * k) + 4, align: 'left' }, { x: c.x - 40, y: c.y - Math.max(8, R.F * k) - 12 }], { color: '#8ff0e0', anchor: { x: c.x - 40, y: c.y - R.F * k }, key: 'Fl' });
      this.L(this.eq('F', 'G', Fmt.N(R.FG)), [{ x: c.x + 50, y: c.y + Math.max(8, R.FG * k) - 4, align: 'left' }, { x: c.x + 30, y: c.y + Math.max(8, R.FG * k) - 4, align: 'right' }, { x: c.x + 40, y: c.y + Math.max(8, R.FG * k) + 12 }], { color: '#ff9c9c', anchor: { x: c.x + 40, y: c.y + R.FG * k }, key: 'Fg' }); }
    if (R.lifts && told) this.L([{ t: 'lift > F_G: the roof is torn off', f: '700 12px ' + Renderer.SANS }], [{ x: (a.x + b.x) / 2, y: b.y + 18 }], { color: Renderer.C.warn, key: 'lifts' }); }

  // ==================================================================
  // Gas: molecules in a box, coloured by speed
  // ==================================================================
  gas() { const M = this.m, S = M.set, g = this.g, a = this.P({ x: 0, y: Gas.L }), b = this.P({ x: S.Lx, y: 0 }), vr = M.vrms;
    g.fillStyle = 'rgba(120,150,180,0.06)'; g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    const col = Data.gas(S.gas)[3], r = Math.max(2.5, Math.min(5, 0.12e-9 * this.s * 1.2));
    for (const q of M.mol) { const c = this.P(q), sp = Math.hypot(q.vx, q.vy, q.vz) / vr, hot = clamp((sp - 0.4) / 1.4, 0, 1), C = [Math.round(90 + 165 * hot), Math.round(170 + 40 * (1 - Math.abs(hot - 0.5) * 2)), Math.round(255 - 175 * hot)];
      this.dot(c, r * (0.85 + 0.3 * q.z / Gas.L), 'rgb(' + C.join(',') + ')'); }
    void col;
    // the walls, and the piston on the right
    g.strokeStyle = '#b8c7d6'; g.lineWidth = 3; g.beginPath(); g.moveTo(b.x, a.y); g.lineTo(a.x, a.y); g.lineTo(a.x, b.y); g.lineTo(b.x, b.y); g.stroke(); this.lines.push([a.x, a.y, b.x, a.y], [a.x, b.y, b.x, b.y], [a.x, a.y, a.x, b.y]);
    const pr = this.P({ x: Gas.LIMITS.Lx[1], y: 0 }), gr = g.createLinearGradient(b.x, 0, b.x + 12, 0); gr.addColorStop(0, '#c9d3dd'); gr.addColorStop(1, '#6d7a87'); g.fillStyle = gr; g.fillRect(b.x, a.y - 4, 12, b.y - a.y + 8); g.fillStyle = '#8a97a4'; g.fillRect(b.x + 12, (a.y + b.y) / 2 - 4, Math.max(8, pr.x - b.x + 6), 8);
    this.solids.push({ x0: b.x, y0: a.y - 4, x1: b.x + 12, y1: b.y + 4 });
    // the box's size
    this.bracket({ x: a.x, y: b.y + 16 }, { x: b.x, y: b.y + 16 }, this.eq('L', 'x', Fmt.fix(S.Lx * 1e9, 1) + ' nm', 'volume'), 'Lx', '#f6d98a', 1);
    this.L([{ t: 'slow', f: '600 12px ' + Renderer.SANS }, { t: ' ← speed → ', f: '600 12px ' + Renderer.MONO }, { t: 'fast', f: '600 12px ' + Renderer.SANS }], [{ x: a.x, y: a.y - 14, align: 'left' }, { x: a.x, y: b.y + 38, align: 'left' }, { x: b.x + 14, y: b.y + 38, align: 'left' }], { color: '#b9c6d3', key: 'key' });
    const p = M.measured; if (this.b.has('row.gaslaw')) this.L([{ t: 'walls feel ', f: '600 12px ' + Renderer.SANS }, ...this.eq('p', '', p == null ? '…' : Fmt.p(p), 'pressure')], [{ x: b.x - 4, y: a.y - 14, align: 'right' }, { x: b.x + 16, y: a.y - 14, align: 'left' }, { x: b.x + 20, y: a.y + 14, align: 'left' }], { color: '#ffe3a0', key: 'pm' }); }

  // ---- the head read-out (top left): the conditions every number here depends on ----
  head() { const e = this.b.env, sc = this.b.scene, k = sc === 'flow' ? this.b.sub.kind : sc, show = this.b.shows('values');
    const parts = k === 'gas' ? ['T = ' + Fmt.K(this.m.set.T), Data.gas(this.m.set.gas)[1]] : k === 'roof' ? ['ρ_air = ' + Fmt.rho(AIR), 'p₀ = ' + Fmt.p(e.p0)] : [e.liquidName + (show ? ' ' + Fmt.rho(e.rho) : ''), 'g = ' + Fmt.unit(e.g, 'm/s²'), this.b.staged && (k === 'float' || !this.b.has('row.bernoulli') && k === 'pipe') ? '' : 'p₀ = ' + Fmt.p(e.p0)];
    if (k !== 'gas' && e.planet !== 'earth') parts.unshift(e.planetName); const g = this.g; g.font = '600 12px ' + Renderer.MONO;
    let list = parts.filter(Boolean), str = list.join(' · '); while (list.length > 1 && g.measureText(str).width > this.w - 20) { list = list.length > 2 ? list.filter((x, i) => i !== list.length - 2) : list.slice(0, 1); str = list.join(' · '); } const tw = g.measureText(str).width; this.text(str, 10, 14, { align: 'left', font: '600 12px ' + Renderer.MONO, color: '#9fb0c2' }); this.boxes.push({ x0: 7, y0: 6, x1: 13 + tw, y1: 22 }); }
  text(str, x, y, o) { const g = this.g; g.font = o.font || Renderer.LABEL; g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.lineWidth = o.halo || 4; g.strokeStyle = Renderer.C.halo; g.setLineDash([]); g.strokeText(str, x, y); g.fillStyle = o.color || Renderer.C.text; g.fillText(str, x, y); }

  // ---- the handles that can be dragged ----
  handles() { const g = this.g, hot = this.tool && this.tool.hover, drag = this.tool && this.tool.drag; for (const h of this.b.handles()) { if (h.kind === 'block' || h.kind === 'probe') continue; const c = this.P(h.at), on = (hot && hot.id === h.id && hot.kind === h.kind) || (drag && drag.id === h.id && drag.kind === h.kind), sel = this.b.selId === h.id;
      if (h.kind === 'move' && !sel && !on) continue; if ((h.kind === 'raise' || h.kind === 'widen') && !sel && !on) continue;
      g.save(); if (on) { g.shadowColor = 'rgba(240,200,96,0.9)'; g.shadowBlur = 10; } const r = on ? 6.5 : 5.2;
      if (h.axis === 'y') { g.fillStyle = on ? '#ffe08a' : '#f0c860'; g.beginPath(); g.moveTo(c.x - r, c.y); g.lineTo(c.x, c.y - r - 2); g.lineTo(c.x + r, c.y); g.lineTo(c.x, c.y + r + 2); g.closePath(); g.fill(); g.strokeStyle = 'rgba(5,9,14,0.8)'; g.lineWidth = 1; g.stroke(); }
      else { g.fillStyle = on ? '#ffe08a' : '#f0c860'; g.beginPath(); g.moveTo(c.x - r - 2, c.y); g.lineTo(c.x, c.y - r); g.lineTo(c.x + r + 2, c.y); g.lineTo(c.x, c.y + r); g.closePath(); g.fill(); g.strokeStyle = 'rgba(5,9,14,0.8)'; g.lineWidth = 1; g.stroke(); }
      g.restore(); } }

  // ---- labels: the best free place among a few, else further out with a leader ----
  put(str, cands, o) { const g = this.g, rich = Array.isArray(str); g.font = o.font || Renderer.LABEL; const tw = rich ? this.runsWidth(str) : g.measureText(str).width, th = rich ? 20 : 16, anchor = o.anchor, prev = o.key ? this.memory.get(o.key) : undefined;
    if (rich && !str.length) return; const all = cands.slice();
    if (anchor) for (const r of [26, 40, 56, 76, 100, 128]) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, cx = Math.cos(a), cy = Math.sin(a); all.push({ x: anchor.x + cx * (r + tw / 2 * Math.abs(cx)), y: anchor.y + cy * (r + th / 2 * Math.abs(cy)), far: 30 + r, lead: true }); }
    let best = null, least = Infinity;
    for (let i = 0; i < all.length; i++) { const c = all[i]; let x0 = c.align === 'left' ? c.x : c.align === 'right' ? c.x - tw : c.x - tw / 2;
      const slid = Math.max(5, Math.min(this.w - tw - 5, x0)), slip = Math.abs(slid - x0); x0 = slid; const box = { x0: x0 - 3, y0: c.y - th / 2, x1: x0 + tw + 3, y1: c.y + th / 2, tx: x0 };
      let cost = (c.far || i * 2) + 2 * slip + 200 * (Math.max(0, 2 - box.y0) + Math.max(0, box.y1 - this.h + 2)) - (i === prev ? 6 : 0); if (cost >= least) continue;
      for (const b of this.boxes) { const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) cost += 400 + 40 * ox * oy; } if (cost >= least) continue;
      for (const b of this.solids) { const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) cost += 60 + 4 * ox * oy; } if (cost >= least) continue;
      for (const l of this.lines) { cost += 6 * Renderer.within(l, box.x0, box.y0 + 2, box.x1, box.y1 - 2); if (cost >= least) break; }
      if (cost < least) { least = cost; best = { c, box, i }; } }
    if (o.key) { this.memory.set(o.key, best.i); this.seen.add(o.key); } const box = best.box; this.boxes.push(box);
    if (best.c.lead) { const nx = Math.max(box.x0, Math.min(box.x1, anchor.x)), ny = Math.max(box.y0, Math.min(box.y1, anchor.y)); g.save(); g.strokeStyle = o.color || Renderer.C.text; g.globalAlpha = 0.55; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(anchor.x, anchor.y); g.lineTo(nx, ny); g.stroke(); g.restore(); }
    if (rich) this.runs(str, box.tx, best.c.y, o); else this.text(str, box.tx, best.c.y, { ...o, align: 'left' }); }
  runsWidth(runs) { const g = this.g; let w = 0; for (const r of runs) { g.font = r.f; w += g.measureText(r.t).width; } return w; }
  runs(runs, x, y, o) { const g = this.g; g.save(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.setLineDash([]); g.lineJoin = 'round';
    for (const pass of [0, 1]) { let at = x; for (const r of runs) { g.font = r.f; const w = g.measureText(r.t).width, yy = y + (r.dy || 0);
        if (pass === 0) { g.lineWidth = o.halo || 3.5; g.strokeStyle = Renderer.C.halo; g.strokeText(r.t, at, yy); } else { g.fillStyle = o.color || Renderer.C.text; g.fillText(r.t, at, yy); }
        if (r.vec) { const ay = y - r.px * 0.72, a0 = at + r.px * 0.12, a1 = at + w + r.px * 0.08; g.beginPath(); g.moveTo(a0, ay); g.lineTo(a1, ay); g.moveTo(a1 - 3.2, ay - 2.4); g.lineTo(a1, ay); g.lineTo(a1 - 3.2, ay + 2.4); if (pass === 0) { g.lineWidth = 3.6; g.strokeStyle = Renderer.C.halo; } else { g.lineWidth = 1.3; g.strokeStyle = o.color || Renderer.C.text; } g.stroke(); }
        at += w; } } g.restore(); }
  static within(l, x0, y0, x1, y1) { const dx = l[2] - l[0], dy = l[3] - l[1]; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, l[0] - x0], [dx, x1 - l[0]], [-dy, l[1] - y0], [dy, y1 - l[1]]]) { if (p === 0) { if (q < 0) return 0; continue; } const r = q / p; if (p < 0) { if (r > t1) return 0; if (r > t0) t0 = r; } else { if (r < t0) return 0; if (r < t1) t1 = r; } }
    return (t1 - t0) * Math.hypot(dx, dy); }
}
