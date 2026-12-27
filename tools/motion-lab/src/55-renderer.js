// =====================================================================
// Renderer -- one canvas: the track (or road) along the top, the three graphs
// under it. On the track: the cart or car(s), with a read-out of x and, if shown,
// their velocity (white) and acceleration (magenta) arrows; the motion diagram
// (a dot every so often, and in the Motion-diagram activity each dot's velocity
// arrow); where two cars meet; a status line. Every label is placed in its own row,
// so none covers another (the scene test checks). Toss is drawn standing up: a wall
// with a height scale down the left, the ball (or balls A and B) beside it, and the
// graphs to the right, under the status line. Launch is a side view across the top (x across, y up), the graphs under it.
// =====================================================================
class Renderer {
  static MONO = "'JetBrains Mono', monospace"; static SERIF = "'Source Serif 4', serif"; static SANS = "'Source Sans 3', sans-serif";
  static TRK = 204;            // css px: the height of the track's strip
  static C = { bg0: '#16273a', bg1: '#0b121b', v: '#e8eef4', a: '#e48cf2', ink: '#dfe7ef', dim: '#9fb0c0', road: '#3a4652', rail: '#8d9aa8', gold: '#f0c860' };
  // rows of the strip (px from its top): one lane, or two (cars)
  static ROW1 = { label: 16, v: 36, a: 56, lane: 92, ground: 106, ticks: 111, dots: 148, status: 186 };
  static ROW2 = { A: { label: 11, v: 29, a: 47, lane: 70 }, B: { label: 179, v: 162, a: 144, lane: 96 }, roadTop: 56, roadMid: 83, roadBot: 110, ticks: 117, status: 196 };
  constructor() { this.graphs = new Graphs(); this.boxes = []; }

  draw(g, sim, W, H) { this.g = g; this.sim = sim; this.W = W; this.H = H; this.boxes = []; this.keep = [];
    if (!(W >= 1 && H >= 1)) return;      // (a canvas with no area, a frame squeezed to nothing: nothing to draw)
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, Renderer.C.bg0); bg.addColorStop(1, Renderer.C.bg1); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (sim.mode === 'toss') { const sw = this.sw = this.sceneW(W); this.tossScene(sim); g.strokeStyle = 'rgba(255,255,255,0.1)'; g.lineWidth = 1; g.beginPath(); g.moveTo(sw + 0.5, 0); g.lineTo(sw + 0.5, H); g.stroke();
      this.status(sim); this.graphs.draw(g, sim, { x0: sw, x1: W, y0: 40, y1: H }, this); return; }
    if (sim.mode === 'launch') { const sh = this.sh = this.launchH(H); this.launchScene(sim); g.strokeStyle = 'rgba(255,255,255,0.1)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, sh + 0.5); g.lineTo(W, sh + 0.5); g.stroke();
      this.graphs.draw(g, sim, { x0: 0, x1: W, y0: sh + 14, y1: H }, this); return; }
    this.track(sim);
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, Renderer.TRK + 0.5); g.lineTo(W, Renderer.TRK + 0.5); g.stroke();
    this.graphs.draw(g, sim, { x0: 0, x1: W, y0: Renderer.TRK + 10, y1: H }, this); }

  // ---- text ----
  width(runs) { const g = this.g; let w = 0; for (const r of runs) { g.font = r.f; w += g.measureText(r.t).width; } return w; }
  runs(runs, x, y) { const g = this.g; g.textAlign = 'left'; g.textBaseline = 'middle'; for (const r of runs) { g.font = r.f; g.fillStyle = r.col; g.fillText(r.t, x, y + (r.dy || 0)); x += g.measureText(r.t).width; } return x; }
  // a label centred on x (or starting at x, or ending at x), kept inside the canvas; its box is remembered
  say(runs, x, y, align) { const w = this.width(runs), g = this.g; let x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2; x0 = clamp(x0, 6, this.W - 6 - w);
    g.save(); g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(10,16,24,0.9)'; let xx = x0; g.textAlign = 'left'; g.textBaseline = 'middle'; for (const r of runs) { g.font = r.f; g.strokeText(r.t, xx, y + (r.dy || 0)); xx += g.measureText(r.t).width; } g.restore();
    this.runs(runs, x0, y); this.boxes.push({ x0: x0 - 2, y0: y - 8, x1: x0 + w + 2, y1: y + 8, what: 'track' }); return { x0, x1: x0 + w }; }
  static sym(l, s, col, rest) { const out = [{ t: l, f: 'italic 600 14px ' + Renderer.SERIF, col }]; if (s) out.push({ t: s, f: 'italic 600 10px ' + Renderer.SERIF, col, dy: 4 }); if (rest) out.push({ t: rest, f: '600 11.5px ' + Renderer.MONO, col }); return out; }
  dot(p, r, fill, stroke) { if (!(r > 0)) return; const g = this.g; g.beginPath(); g.arc(p.x, p.y, r, 0, 2 * Math.PI); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.lineWidth = 1.2; g.strokeStyle = stroke; g.stroke(); } }
  // a thin arrow along the strip, with a dark edge so it reads on anything (motion-diagram arrows)
  arrow(x0, y, x1, col, lw, alpha) { const g = this.g, d = x1 - x0, s = Math.sign(d), head = Math.min(8, Math.abs(d) * 0.55); if (Math.abs(d) < 2) return; g.save(); g.globalAlpha = alpha == null ? 1 : alpha; g.lineCap = 'round';
    for (const [c, w] of [['rgba(6,10,16,0.7)', lw + 2.2], [col, lw]]) { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1 - s * head * 0.8, y); g.stroke(); g.beginPath(); g.moveTo(x1 + s * (w - lw) * 0.5, y); g.lineTo(x1 - s * head, y - head * 0.55 - (w - lw) * 0.4); g.lineTo(x1 - s * head, y + head * 0.55 + (w - lw) * 0.4); g.closePath(); g.fill(); }
    g.restore(); }
  // a fat shaded arrow (as Forces Bench draws its applied force): v and a on the vehicle
  fat(x0, y, x1, col) { const g = this.g, l = x1 - x0, s = Math.sign(l), L = Math.abs(l); if (L < 3) return; const hw = 2.7, hh = 7.2, hl = Math.min(13, L * 0.6), bx = x1 - s * hl, c = Renderer.rgb(col);
    const pts = [[x0, y - hw], [bx, y - hw], [bx, y - hh], [x1, y], [bx, y + hh], [bx, y + hw], [x0, y + hw]];
    g.save(); g.beginPath(); pts.forEach(([x, yy], i) => (i ? g.lineTo(x, yy) : g.moveTo(x, yy))); g.closePath();
    const gr = g.createLinearGradient(0, y - hh, 0, y + hh); gr.addColorStop(0, Renderer.tone(c, 1.3)); gr.addColorStop(0.5, Renderer.tone(c, 1)); gr.addColorStop(1, Renderer.tone(c, 0.62));
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 5; g.shadowOffsetX = 1; g.shadowOffsetY = 2; g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(6,10,16,0.7)'; g.lineWidth = 1; g.lineJoin = 'round'; g.stroke(); g.restore(); }

  // ---- the strip's scale: world x -> px ----
  scale(sim) { const W = this.W; let lo, hi, L = 30;
    if (sim.mode === 'match') { lo = TRACK.x0 - 0.05; hi = TRACK.x1 + 0.05; L = 66; }
    else { let a = Infinity, b = -Infinity; for (const B of sim.bodies()) for (let i = 0; i <= 200; i++) { const x = B.at(i / 200 * sim.T).x; a = Math.min(a, x); b = Math.max(b, x); }
      const span = Math.max(b - a, sim.mode === 'diagram' ? 6 : 10), mid = (a + b) / 2; lo = mid - span * 0.56; hi = mid + span * 0.56; }
    this.map = { lo, hi, L, R: W - 26 }; return this.map; }
  px(x) { const m = this.map; return m.L + (x - m.lo) / (m.hi - m.lo) * (m.R - m.L); }
  worldX(px) { const m = this.map; return m.lo + (px - m.L) / (m.R - m.L) * (m.hi - m.lo); }

  // ---- the strip ----
  track(sim) { const g = this.g, two = sim.mode === 'cars'; this.scale(sim);
    if (sim.mode === 'match') this.bench(); else this.road(two);
    this.ticks(two ? Renderer.ROW2.ticks : Renderer.ROW1.ticks + (sim.mode === 'match' ? 4 : 2), sim.mode === 'match');
    if (sim.show.dots && !sim.veiled) this.diagram(sim);
    if (two) this.meetings(sim);
    const B = sim.bodies(), hideVec = sim.veiled || !sim.show.arrows;
    // (a checked sketch: its ghost goes first, behind the real cart; its label last, above it, clear of the real cart's)
    const gx = sim.mode === 'match' ? sim.ghostAt(sim.t) : null, ghost = gx == null ? null : this.ghostCart(gx, Renderer.ROW1.lane);
    B.forEach((b) => { const s = b.at(sim.t), rows = two ? Renderer.ROW2[b.key] : Renderer.ROW1, x = this.px(s.x);
      if (sim.mode === 'match') this.cart(x, rows.lane, b.col); else if (sim.mode === 'diagram') this.cart(x, rows.lane, '#6fb8a0'); else this.car(x, rows.lane, b.col, this.facing(b));   // the car keeps the way it faced at the start: when v changes sign it backs up, it does not turn around (Seth, 2026-12-15)
      const tag = [...(two ? [{ t: b.key + (sim.show.nums ? '  ' : ''), f: '700 12px ' + Renderer.SANS, col: b.col }] : []), ...(sim.show.nums ? Renderer.sym('x', '', '#cfd9e3', ' = ' + Fmt.short(s.x) + ' m') : [])];
      if (tag.length) this.say(tag, x, rows.label);      // (Values off: no x read-out; two cars keep their letters)
      if (!hideVec) this.vectors(sim, s, x, rows); });
    if (ghost) this.say([{ t: 'your sketch', f: 'italic 600 11px ' + Renderer.SANS, col: Sim.COL.sketch }], ghost.x, Renderer.ROW1.lane - 20);
    this.status(sim); }
  facing(b) { const m = b.motion; if (!m) return 1; const v = m.v0, a = m.knots.length ? m.knots[0].a : 0; return v > 1e-9 ? 1 : v < -1e-9 ? -1 : a < 0 ? -1 : 1; }
  // ---- shading (as in Forces Bench): a flat shape given depth along DV, lit from the upper left ----
  static DV = { x: 6, y: -5 };
  static rgb(c) { return G.hex(c); }
  static tone(c, k, a) { const f = (x) => Math.round(k >= 1 ? x + (255 - x) * (k - 1) : x * k); return 'rgba(' + f(c[0]) + ',' + f(c[1]) + ',' + f(c[2]) + ',' + (a == null ? 1 : a) + ')'; }
  // its visible sides (edges facing back along dv) as faces shaded by how much they face the light, then its front, lighter at
  // the top, with an optional soft shadow, a crisp edge and a fine highlight (a bevel) inside the edges that face the light
  solid(pts, c, o) { o = o || {}; const g = this.g, dv = o.dv || Renderer.DV, n = pts.length; let area = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; area += p.x * q.y - q.x * p.y; }
    const sgn = area > 0 ? 1 : -1, L = { x: -0.45, y: -0.89 }, dl = Math.hypot(dv.x, dv.y) || 1;
    g.save(); g.setLineDash([]); g.lineJoin = 'round';
    if (o.shadow) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x + dv.x, p.y + dv.y) : g.moveTo(p.x + dv.x, p.y + dv.y))); g.closePath(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 8; g.shadowOffsetX = 2; g.shadowOffsetY = 3; g.fillStyle = Renderer.tone(c, 0.5, o.alpha); g.fill(); g.shadowColor = 'transparent'; }
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], ex = q.x - p.x, ey = q.y - p.y, el = Math.hypot(ex, ey) || 1, N = { x: sgn * ey / el, y: -sgn * ex / el };
      if ((N.x * dv.x + N.y * dv.y) / dl < 0.05) continue; const lit = 0.5 + 0.62 * Math.max(0, N.x * L.x + N.y * L.y);
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.lineTo(q.x + dv.x, q.y + dv.y); g.lineTo(p.x + dv.x, p.y + dv.y); g.closePath(); g.fillStyle = Renderer.tone(c, lit, o.alpha); g.fill(); g.strokeStyle = 'rgba(5,9,14,0.5)'; g.lineWidth = 1; g.stroke(); }
    const ys = pts.map((q) => q.y), top = Math.min(...ys), bot = Math.max(...ys), gr = g.createLinearGradient(0, top, 0, bot); gr.addColorStop(0, Renderer.tone(c, 1.14, o.alpha)); gr.addColorStop(1, Renderer.tone(c, 0.78, o.alpha));
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(5,9,14,0.6)'; g.lineWidth = 1.1; g.stroke();
    if (o.bevel !== false) { g.beginPath(); for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], ex = q.x - p.x, ey = q.y - p.y, el = Math.hypot(ex, ey) || 1, N = { x: sgn * ey / el, y: -sgn * ex / el };
        if (N.x * L.x + N.y * L.y < 0.3) continue; const ix = -N.x * 1.5, iy = -N.y * 1.5; g.moveTo(p.x + ix + ex / el * 1.5, p.y + iy + ey / el * 1.5); g.lineTo(q.x + ix - ex / el * 1.5, q.y + iy - ey / el * 1.5); }
      g.strokeStyle = 'rgba(255,255,255,0.34)'; g.lineWidth = 1; g.stroke(); }
    g.restore(); }
  // a slab seen from the front and a little above: its top face (a strip going back along DV) and its front face
  slab(x0, x1, y, h, top, front, k) { const g = this.g, dv = Renderer.DV, d = { x: dv.x * (k || 1), y: dv.y * (k || 1) };
    g.save(); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.lineTo(x1 + d.x, y + d.y); g.lineTo(x0 + d.x, y + d.y); g.closePath(); const gt = g.createLinearGradient(0, y + d.y, 0, y); gt.addColorStop(0, top[0]); gt.addColorStop(1, top[1]); g.fillStyle = gt; g.fill();
    const gf = g.createLinearGradient(0, y, 0, y + h); gf.addColorStop(0, front[0]); gf.addColorStop(1, front[1]); g.fillStyle = gf; g.fillRect(x0, y, x1 - x0, h);
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y + 0.5); g.lineTo(x1, y + 0.5); g.stroke();
    g.strokeStyle = 'rgba(5,9,14,0.6)'; g.beginPath(); g.moveTo(x0, y + h - 0.5); g.lineTo(x1, y + h - 0.5); g.stroke(); g.restore(); }
  // a soft shadow on the ground under something
  shade(x, y, w, h) { const g = this.g; h = h || w * 0.2; if (!(w > 0 && h > 0)) return;      // (a canvas too small for the track: no shadow)
    g.save(); g.translate(x, y); g.scale(1, h / w); const gr = g.createRadialGradient(0, 0, 0, 0, 0, w); gr.addColorStop(0, 'rgba(0,0,0,0.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, w, 0, 2 * Math.PI); g.fill(); g.restore(); }
  wheel(x, y, r) { if (!(r > 0)) return; const g = this.g, gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); gr.addColorStop(0, '#4a525c'); gr.addColorStop(1, '#14181d'); this.dot({ x, y }, r, gr, 'rgba(0,0,0,0.7)'); this.dot({ x, y }, r * 0.42, '#9aa6b2', 'rgba(0,0,0,0.5)'); }

  // the lab track (an air track: a slab with a top face, end stops and feet), and the motion sensor at x = 0 looking along it
  bench() { const g = this.g, R = Renderer.ROW1, x0 = this.px(TRACK.x0), x1 = this.px(TRACK.x1), y = R.ground, dv = Renderer.DV;
    this.shade((x0 + x1) / 2, y + 20, (x1 - x0) * 0.55, 7);
    for (const fx of [x0 + 18, x1 - 18]) this.solid([{ x: fx - 5, y: y + 9 }, { x: fx + 5, y: y + 9 }, { x: fx + 7, y: y + 19 }, { x: fx - 7, y: y + 19 }], [74, 86, 98], { bevel: false });
    this.slab(x0, x1, y, 9, ['#8e9cab', '#c9d3dd'], ['#aab6c2', '#5f6c79']);
    g.save(); g.fillStyle = 'rgba(40,52,64,0.55)'; for (let x = x0 + 8; x < x1 - 6; x += 9) { g.beginPath(); g.arc(x + dv.x * 0.5, y + dv.y * 0.5, 0.9, 0, 2 * Math.PI); g.fill(); } g.restore();
    for (const ex of [x0 - 2, x1 - 4]) this.solid([{ x: ex, y: y - 13 }, { x: ex + 6, y: y - 13 }, { x: ex + 6, y }, { x: ex, y }], [92, 104, 118]);
    // the sensor: a small lit box on a stand, its gold-ringed transducer facing along the track
    const sx = x0 - 34, sy = R.lane - 18; this.solid([{ x: sx + 9, y: sy + 30 }, { x: sx + 13, y: sy + 30 }, { x: sx + 13, y: y + 9 }, { x: sx + 9, y: y + 9 }], [70, 82, 94], { bevel: false });
    this.solid([{ x: sx, y: sy }, { x: sx + 24, y: sy }, { x: sx + 24, y: sy + 30 }, { x: sx, y: sy + 30 }], [52, 66, 82], { shadow: true });
    const c = { x: sx + 17, y: sy + 14 }, lg = g.createRadialGradient(c.x - 2, c.y - 2, 0.5, c.x, c.y, 7); lg.addColorStop(0, '#f2f6fa'); lg.addColorStop(0.5, '#9fb0c0'); lg.addColorStop(1, '#3d4c5b');
    this.dot(c, 7, lg, '#d9b968'); this.dot(c, 2, '#2b3846'); this.dot({ x: sx + 5, y: sy + 25 }, 1.6, this.sim.playing ? '#7fe0a0' : '#4f6b5a');
    g.save(); g.strokeStyle = 'rgba(159,176,192,0.4)'; g.lineWidth = 1; for (const r of [11, 16, 21]) { g.beginPath(); g.arc(c.x, c.y, r, -0.45, 0.45); g.stroke(); } g.restore();
    g.font = '600 9px ' + Renderer.SANS; g.fillStyle = '#8fa1b3'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('sensor', sx + 12, y + 12); }
  // a road: asphalt seen from a little above (a top face going back), a kerb along its front
  road(two) { const g = this.g, W = this.W;
    if (two) { const R = Renderer.ROW2, h = R.roadBot - R.roadTop, gt = g.createLinearGradient(0, R.roadTop, 0, R.roadBot); gt.addColorStop(0, '#2e3842'); gt.addColorStop(1, '#46525e'); g.fillStyle = gt; g.fillRect(0, R.roadTop, W, h);
      g.fillStyle = 'rgba(255,255,255,0.03)'; for (let i = 0; i < W; i += 7) g.fillRect((i * 37) % W, R.roadTop + ((i * 13) % h), 1.5, 1.5);
      g.strokeStyle = 'rgba(240,200,96,0.75)'; g.setLineDash([16, 12]); g.lineWidth = 2; g.beginPath(); g.moveTo(0, R.roadMid); g.lineTo(W, R.roadMid); g.stroke(); g.setLineDash([]);
      g.strokeStyle = 'rgba(225,232,240,0.6)'; g.lineWidth = 1.4; for (const y of [R.roadTop + 3, R.roadBot - 3]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      this.slab(0, W, R.roadBot, 5, ['#46525e', '#46525e'], ['#8794a1', '#4a5562'], 0); return; }
    const R = Renderer.ROW1, y = R.ground, gt = g.createLinearGradient(0, y - 16, 0, y); gt.addColorStop(0, '#2b343e'); gt.addColorStop(1, '#46525e'); g.fillStyle = gt; g.fillRect(0, y - 16, W, 16);
    g.strokeStyle = 'rgba(225,232,240,0.35)'; g.setLineDash([12, 10]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, y - 8); g.lineTo(W, y - 8); g.stroke(); g.setLineDash([]);
    this.slab(0, W, y, 7, ['#46525e', '#46525e'], ['#8794a1', '#4a5562'], 0); }
  // distance marks under the track, every round number of metres, like a ruler
  ticks(y, onTrack) { const g = this.g, m = this.map, step = Graphs.step(m.hi - m.lo, Math.max(3, Math.round((m.R - m.L) / 70))); g.font = '500 10px ' + Renderer.MONO; g.textAlign = 'center'; g.textBaseline = 'top';
    const a = onTrack ? TRACK.x0 : Math.ceil(m.lo / step) * step, b = onTrack ? TRACK.x1 : m.hi, sub = onTrack ? 0.1 : step / 5;
    g.save(); g.strokeStyle = 'rgba(200,212,224,0.32)'; g.lineWidth = 1; g.beginPath(); for (let x = Math.ceil((onTrack ? a : m.lo) / sub) * sub; x <= b + 1e-9; x += sub) { const p = Math.round(this.px(x)) + 0.5; g.moveTo(p, y); g.lineTo(p, y + 2.5); } g.stroke(); g.restore();
    for (let x = a; x <= b + 1e-9; x += onTrack ? 0.5 : step) { const p = Math.round(this.px(x)) + 0.5, major = !onTrack || Math.abs(x - Math.round(x)) < 1e-9;
      g.strokeStyle = major ? 'rgba(220,230,240,0.75)' : 'rgba(200,212,224,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(p, y); g.lineTo(p, y + (major ? 6 : 4)); g.stroke(); if (major && p < this.W - 46) { g.fillStyle = '#a9b8c6'; g.fillText(Fmt.num(Math.abs(x) < 1e-9 ? 0 : x, step < 1 ? 1 : 0), p, y + 8); } }
    g.textAlign = 'right'; g.fillStyle = '#8fa1b3'; g.font = 'italic 500 10px ' + Renderer.SANS; g.fillText('x (m)', this.W - 6, y + 8); }
  // a cart (the same both ways round), its middle at px x: a lit block on two wheels, with a shadow on the track
  static cartBody(x, y) { return [{ x: x - 22, y: y - 5 }, { x: x - 19, y: y - 8 }, { x: x + 19, y: y - 8 }, { x: x + 22, y: y - 5 }, { x: x + 22, y: y + 6 }, { x: x - 22, y: y + 6 }]; }
  cart(x, y, col, ghost) { const c = Renderer.rgb(col); if (!ghost) this.shade(x + 3, y + 12, 26, 4);
    this.solid(Renderer.cartBody(x, y), c, { dv: { x: 4, y: -3.4 }, alpha: ghost });
    const g = this.g; g.save(); if (ghost) g.globalAlpha = ghost; g.fillStyle = 'rgba(5,9,14,0.35)'; g.fillRect(x - 1, y - 7, 2, 12); g.restore();
    if (!ghost) for (const dx of [-13, 13]) this.wheel(x + dx, y + 8.5, 4.6); }
  // the ghost of a checked sketch at world x: the same cart in the sketch's violet, at 40 %, with a dashed outline and no shadow.
  // Off the track it waits at the end, with a small arrow pointing the way it went (the view is not rescaled).
  ghostCart(xw, y) { const g = this.g, col = Sim.COL.sketch, out = xw < TRACK.lo - 1e-6 ? -1 : xw > TRACK.hi + 1e-6 ? 1 : 0, x = this.px(clamp(xw, TRACK.lo, TRACK.hi)), pts = Renderer.cartBody(x, y);
    g.save(); g.globalAlpha = 0.4; this.solid(pts, Renderer.rgb(col), { dv: { x: 4, y: -3.4 }, bevel: false }); for (const dx of [-13, 13]) this.wheel(x + dx, y + 8.5, 4.6); g.restore();
    g.save(); g.strokeStyle = G.alpha(col, 0.95); g.lineWidth = 1.3; g.setLineDash([4, 3]); g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke();
    if (out) { const tx = x + out * 27, ty = y; g.setLineDash([]); g.fillStyle = col; g.strokeStyle = 'rgba(6,10,16,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(tx + out * 7, ty); g.lineTo(tx, ty - 5.5); g.lineTo(tx, ty + 5.5); g.closePath(); g.fill(); g.stroke(); }
    g.restore(); return { x, out }; }
  // a car facing dir (+1 toward +x), drawn larger than life on a long road: a lit body with some depth, windows, wheels, a shadow
  car(x, y, col, dir) { const g = this.g, c = Renderer.rgb(col), P = (px, py) => ({ x: x + px * dir, y: y + py }); this.shade(x + 3, y + 12, 30, 4.5);
    let body = [P(-24, 5), P(24, 5), P(24, -2), P(12, -4), P(6, -12), P(-14, -12), P(-22, -4), P(-24, -3)]; if (dir < 0) body = body.reverse();
    this.solid(body, c, { dv: { x: 4.5, y: -3.6 }, shadow: false });
    g.save(); const win = [P(4, -10.5), P(9, -4.5), P(-1, -4.5), P(-1, -10.5)], win2 = [P(-3, -10.5), P(-3, -4.5), P(-19, -4.5), P(-13, -10.5)], wg = g.createLinearGradient(0, y - 11, 0, y - 4); wg.addColorStop(0, 'rgba(220,236,250,0.85)'); wg.addColorStop(1, 'rgba(120,150,180,0.75)');
    for (const w of [win, win2]) { g.beginPath(); w.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fillStyle = wg; g.fill(); g.strokeStyle = 'rgba(5,9,14,0.45)'; g.lineWidth = 0.8; g.stroke(); }
    g.fillStyle = '#ffe9a8'; const hl = P(22.5, 0); g.fillRect(hl.x - 1.5, hl.y - 1.5, 3, 3); g.fillStyle = '#ff6b5b'; const tl = P(-23.5, 0); g.fillRect(tl.x - 1, tl.y - 1.5, 2, 3); g.restore();
    for (const dx of [-14, 14]) this.wheel(x + dx, y + 8, 5.4); }
  // velocity and acceleration arrows, each in its own row above (or below) the vehicle, with its value
  vectors(sim, s, x, rows) { const k = this.vecScale(sim);
    for (const [q, col, row] of [['v', Renderer.C.v, rows.v], ['a', Renderer.C.a, rows.a]]) { if (q === 'a' && !sim.has('acc')) continue; const val = s[q], len = val * k[q], tip = x + len, runs = Renderer.sym(q, 'x', col, sim.show.nums ? ' = ' + Fmt.short(val) + ' ' + (q === 'v' ? 'm/s' : 'm/s²') : '');
      if (Math.abs(len) >= 3) { this.fat(x, row, tip, col); const w = this.width(runs);
        // (past the tip if it fits, otherwise back on the tail's side)
        if (len > 0) { if (tip + 8 + w < this.W - 6) this.say(runs, tip + 8, row, 'left'); else this.say(runs, x - 8, row, 'right'); }
        else { if (tip - 8 - w > 6) this.say(runs, tip - 8, row, 'right'); else this.say(runs, x + 8, row, 'left'); } }
      else { this.dot({ x, y: row }, 2.5, col); if (x + 7 + this.width(runs) < this.W - 6) this.say(runs, x + 7, row, 'left'); else this.say(runs, x - 7, row, 'right'); } } }
  vecScale(sim) { if (this.kvec && this.kvec.rev === sim.rev && this.kvec.W === this.W) return this.kvec; let vm = 0, am = 0;
    if (sim.mode === 'match') { vm = 1; am = 0.6; } else for (const B of sim.bodies()) for (let i = 0; i <= 120; i++) { const s = B.at(i / 120 * sim.T); vm = Math.max(vm, Math.abs(s.v)); am = Math.max(am, Math.abs(s.a)); }
    const span = this.W * 0.2; return (this.kvec = { v: span / Math.max(vm, 1e-6), a: span * 0.8 / Math.max(am, 1e-6), rev: sim.rev, W: this.W }); }

  // ---- the motion diagram: where it was every dt seconds (a dot), and in the Motion-diagram activity each dot's
  // velocity arrow, drawn as far as it goes in the next dt (so the arrows join up, as in the textbook) ----
  dotStep(sim) { return sim.mode === 'diagram' || sim.mode === 'match' ? 0.5 : Graphs.step(sim.T, 14); }
  diagram(sim) { const dt = this.dotStep(sim), two = sim.mode === 'cars', tp = two ? null : sim.turn, g = this.g;
    for (const b of sim.bodies()) { const y0 = two ? Renderer.ROW2[b.key].lane : Renderer.ROW1.dots, pts = []; for (let t = 0; t <= sim.t + 1e-9; t += dt) pts.push({ t, s: b.at(t) });
      // (after a turning point the way back runs one row lower, as textbooks draw it, so the dots and arrows don't sit on each other)
      const row = (t) => (tp && t > tp.t + 1e-9 ? y0 + 13 : y0);
      if (tp && sim.t > tp.t) { const x = this.px(tp.x); g.save(); g.strokeStyle = 'rgba(240,200,96,0.55)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x + 4, y0 + 6.5, 6.5, -Math.PI / 2, Math.PI / 2); g.stroke(); g.restore(); }
      if (sim.mode === 'diagram') for (const p of pts) { const x = this.px(p.s.x), x1 = this.px(p.s.x + p.s.v * dt) * 0.9 + x * 0.1; this.arrow(x, row(p.t) - 7, x1, Renderer.C.v, 1.3, 0.75); }
      for (const p of pts) { const q = { x: this.px(p.s.x), y: two ? y0 + 1 : row(p.t) };
        const gr = g.createRadialGradient(q.x - 1, q.y - 1, 0.3, q.x, q.y, 3.6); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, b.col); gr.addColorStop(1, G.dark(b.col, 0.5)); this.dot(q, 3.6, gr, 'rgba(6,10,16,0.85)'); }
      if (tp && sim.t >= tp.t - 1e-9) { const q = { x: this.px(tp.x), y: y0 }; g.save(); g.shadowColor = 'rgba(240,200,96,0.8)'; g.shadowBlur = 8; this.dot(q, 4.6, Renderer.C.gold, '#0f1722'); g.restore(); } } }
  // where the two cars meet: a gold line across the road, once they have got there
  meetings(sim) { const m = sim.meeting, g = this.g, R = Renderer.ROW2; if (!m) return; m.times.forEach((t, i) => { if (t > sim.T + 1e-9 || t > Math.max(sim.t, 1e-9) + 1e-9) return; const x = this.px(m.xs[i]);
    g.save(); g.strokeStyle = 'rgba(240,200,96,0.85)'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x, R.roadTop - 2); g.lineTo(x, R.roadBot + 2); g.stroke(); g.restore(); this.dot({ x, y: R.roadMid }, 4, Renderer.C.gold, '#0f1722'); }); }

  // ---- toss: a vertical scene down the left (a wall with a height scale, the ground, the ball or balls), the graphs beside it ----
  static SKY = { earth: '#2a3f57', moon: '#1d2128', mars: '#4a2c24', planet: '#33264d' };
  static GROUND = { earth: ['#4d6b3c', '#2e4224'], moon: ['#7d8288', '#4b4f55'], mars: ['#a0573a', '#5e2f1f'], planet: ['#6a4f8a', '#3b2b52'] };
  sceneW(W) { return Math.round(clamp(W * 0.33, 150, 250)); }
  tossWorld(sim) { const T = sim.toss, g = sim.tossG; return T.game === 'planet' ? 'planet' : Math.abs(g - 1.6) < 1e-9 ? 'moon' : Math.abs(g - 3.7) < 1e-9 ? 'mars' : 'earth'; }
  // the heights the picture must hold (m): the motion, the wall, and the marks the game draws
  tossTop(sim) { const T = sim.toss, run = sim.tossRun(); let top = 2;
    for (const b of run.bodies) for (let i = 0; i <= 200; i++) top = Math.max(top, b.at(i / 200 * run.T).x);
    if (T.game === 'free') top = Math.max(top, T.y0); if (T.game === 'shelf') top = Math.max(top, Toss.HAND + T.tgt.h + 0.6); if (T.game === 'meet') top = Math.max(top, T.tgt.H);
    return top * 1.08; }
  tossScene(sim) { const g = this.g, H = this.H, sw = this.sw, T = sim.toss, world = this.tossWorld(sim), G0 = H - 26, top = 40, ymax = this.tossTop(sim), k = (G0 - top) / ymax;
    const py = (y) => G0 - y * k; this.py = py;
    // sky, ground
    const sky = g.createLinearGradient(0, 0, 0, G0); sky.addColorStop(0, Renderer.SKY[world]); sky.addColorStop(1, '#101a26'); g.fillStyle = sky; g.fillRect(0, 0, sw, G0);
    const gr = Renderer.GROUND[world], gg = g.createLinearGradient(0, G0, 0, H); gg.addColorStop(0, gr[0]); gg.addColorStop(1, gr[1]); g.fillStyle = gg; g.fillRect(0, G0, sw, H - G0);
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, G0 + 0.5); g.lineTo(sw, G0 + 0.5); g.stroke();
    // the wall (a building, its roof at the height the game needs), the ball's column beside it
    const wx0 = 34, wx1 = Math.round(wx0 + (sw - wx0) * 0.38), bx = Math.round(wx1 + (sw - wx1) * 0.36); this.bx = bx;
    const hw = T.game === 'meet' ? T.tgt.H : T.game === 'free' ? Math.max(T.y0, ymax * 0.3) : ymax * 0.86, wy = py(hw);
    g.save(); const wg = g.createLinearGradient(wx0, 0, wx1, 0); wg.addColorStop(0, '#5b6876'); wg.addColorStop(1, '#3e4955'); g.fillStyle = wg; g.fillRect(wx0, wy, wx1 - wx0, G0 - wy);
    g.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = wy + 8; y < G0 - 8; y += 16) for (let x = wx0 + 7; x < wx1 - 9; x += 14) g.fillRect(x, y, 6, 8);
    g.strokeStyle = 'rgba(5,9,14,0.6)'; g.strokeRect(wx0 + 0.5, wy + 0.5, wx1 - wx0 - 1, G0 - wy - 1); g.fillStyle = '#8794a1'; g.fillRect(wx0 - 2, wy - 3, wx1 - wx0 + 4, 4); g.restore();
    // the height scale up the left edge
    const step = Graphs.step(ymax, Math.max(3, Math.round((G0 - top) / 46))); g.font = '500 10px ' + Renderer.MONO; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let y = 0; y <= ymax + 1e-9; y += step / 2) { const p = Math.round(py(y)) + 0.5, major = Math.abs(y / step - Math.round(y / step)) < 1e-6;
      g.strokeStyle = major ? 'rgba(220,230,240,0.7)' : 'rgba(200,212,224,0.35)'; g.beginPath(); g.moveTo(30 - (major ? 6 : 3), p); g.lineTo(30, p); g.stroke();
      if (major && p > top - 4) { g.fillStyle = '#a9b8c6'; g.fillText(Fmt.num(y, step < 1 ? 1 : 0), 22, p); } }
    g.strokeStyle = 'rgba(200,212,224,0.45)'; g.beginPath(); g.moveTo(30.5, G0); g.lineTo(30.5, top - 8); g.stroke();
    g.textAlign = 'left'; g.fillStyle = '#8fa1b3'; g.font = 'italic 500 10px ' + Renderer.SANS; g.fillText('y (m)', 4, top - 22);
    const lo = 4, hi = sw - 4, plate = (t, col) => [{ t, f: '600 10.5px ' + Renderer.SANS, col: col || '#cfd9e3' }], mono = (t, col) => ({ t, f: '600 10.5px ' + Renderer.MONO, col: col || '#dfe7ef' });
    const ledge = (y, x1, col) => { const p = py(y); this.solid([{ x: wx1, y: p - 4 }, { x: x1, y: p - 4 }, { x: x1, y: p + 1 }, { x: wx1, y: p + 1 }], Renderer.rgb(col || '#9aa6b2'), { dv: { x: 3, y: -2.5 }, bevel: false }); };
    const goal = (y, x0, x1) => { const p = Math.round(py(y)) + 0.5; g.save(); g.strokeStyle = 'rgba(240,200,96,0.9)'; g.lineWidth = 1.4; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x0, p); g.lineTo(x1, p); g.stroke(); g.restore(); };
    const hand = (y, x) => { const p = py(y); g.save(); g.fillStyle = '#d9a77c'; g.strokeStyle = 'rgba(5,9,14,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 9, p - 1); g.quadraticCurveTo(x, p + 7, x + 9, p - 1); g.lineTo(x + 7, p + 4); g.quadraticCurveTo(x, p + 10, x - 7, p + 4); g.closePath(); g.fill(); g.stroke(); g.restore(); };
    const run = sim.tossRun(), B = run.bodies, shown = Math.max(sim.reached, sim.t);
    // the game's marks: the shelf, the meeting height, the launch ledge, the hand
    if (T.game === 'shelf') { const ys = Toss.HAND + T.tgt.h; ledge(ys, bx - 10, '#b48a5a'); goal(ys, bx - 10, Math.min(sw - 6, bx + 26)); hand(Toss.HAND, bx);
      const at = [[wx0 + 2, py(ys) - 13, 'left'], [wx0 + 2, py(ys) + 13, 'left']], hv = sim.show.nums ? ' ' + Fmt.short(T.tgt.h) + ' m' : '';
      if (!(hv && this.place([...plate('shelf', '#f0c860'), mono(hv + ' above hand', '#f0c860')], at, lo, hi)) && !(hv && this.place([...plate('shelf', '#f0c860'), mono(hv, '#f0c860')], at, lo, hi))) this.place(plate('shelf', '#f0c860'), at, lo, hi); }
    if (T.game === 'meet') { const ym = T.tgt.h, p = py(ym); goal(ym, wx1, Math.min(sw - 6, bx + 30)); g.save(); g.fillStyle = '#f0c860'; g.beginPath(); g.moveTo(wx1 - 1, p - 6); g.lineTo(wx1 + 9, p); g.lineTo(wx1 - 1, p + 6); g.closePath(); g.fill(); g.restore();
      this.place([...plate('meet here', '#f0c860'), ...(sim.show.nums ? [mono(' ' + Fmt.short(ym) + ' m', '#f0c860')] : [])], [[wx0 + 2, p - 13, 'left'], [wx0 + 2, p + 13, 'left']], lo, hi);
      this.place([...plate('roof'), ...(sim.show.nums ? [mono(' ' + Fmt.short(T.tgt.H) + ' m')] : [])], [[wx0, wy - 14, 'left'], [wx0, wy + 12, 'left']], lo, hi); }
    if (T.game === 'free' && T.y0 > 0.05) { ledge(T.y0, bx - 10); }
    if (T.game === 'free' || T.game === 'planet') hand(T.game === 'free' ? T.y0 : Toss.HAND, bx);
    // each ball's highest point, once it has been there; a toss's meeting, once it has happened
    const xs = (b) => (B.length > 1 ? (b.key === 'A' ? bx - 9 : bx + 9) : bx);
    for (const b of B) { if (!(b.v0 > 0) || sim.waiting) continue; const tp = b.v0 / sim.tossG; if (tp > run.T + 1e-9 || shown < tp - 1e-9) continue; const yp = b.at(tp).x, p = py(yp);
      g.save(); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(xs(b) - 14, Math.round(p) + 0.5); g.lineTo(xs(b) + 14, Math.round(p) + 0.5); g.stroke(); g.restore();
      const spots = [[xs(b) + 16, p, 'left'], [xs(b) - 16, p, 'right'], [xs(b) + 16, p - 15, 'left'], [xs(b) - 16, p - 15, 'right'], [xs(b) - 16, p + 15, 'right']];
      if (!(sim.show.nums && this.place([...plate('top'), mono(' ' + Fmt.short(yp) + ' m')], spots, lo, hi))) this.place(plate('top'), spots, lo, hi); }
    if (T.game === 'meet' && T.launch && T.launch.res && T.launch.res.seen) { const r = T.launch.res;
      if (!r.never) { const p = py(r.y); g.save(); g.shadowColor = 'rgba(240,200,96,0.8)'; g.shadowBlur = 8; this.dot({ x: bx, y: p }, 5, Renderer.C.gold, '#0f1722'); g.restore();
        this.place([...plate('met'), ...(sim.show.nums ? [mono(' ' + Fmt.short(r.y) + ' m')] : [])], [[bx + 18, p, 'left'], [bx - 18, p, 'right'], [bx + 18, p + 15, 'left']], lo, hi); }
      else this.place(plate('A landed first', '#f0c860'), [[bx, G0 - 14, 'center'], [wx0, G0 - 14, 'left']], lo, hi); }
    // the motion diagram: where each ball was every so often (the way down a little to the right)
    if (sim.show.dots && !sim.waiting) { const dt = Graphs.step(run.T, 12); for (const b of B) for (let t = 0; t <= sim.t + 1e-9; t += dt) { const s = b.at(t), x = xs(b) + (s.v < -1e-9 && b.v0 > 0 ? 5 : 0); this.dot({ x, y: py(s.x) }, 3, G.alpha(b.col, 0.75), 'rgba(6,10,16,0.7)'); } }
    // the balls and their arrows first (labels then keep off the arrows), then each ball's name and its arrows' labels
    const later = [];
    for (const b of B) { const s = b.at(sim.t), x = xs(b), p = py(s.x) - 7;
      const bg = g.createRadialGradient(x - 2.5, p - 2.5, 0.5, x, p, 7); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, b.col); bg.addColorStop(1, G.dark(b.col, 0.45)); this.shade(x, G0 + 2, 9, 2.5); this.dot({ x, y: p }, 7, bg, 'rgba(6,10,16,0.85)');
      const labels = sim.show.arrows && !sim.waiting ? this.tossArrows(sim, b, s, x, p, run, lo, hi) : [];
      later.push(() => { if (b.name) this.place([{ t: b.name, f: '700 12px ' + Renderer.SANS, col: b.col }], b.key === 'A' ? [[x - 11, p, 'right'], [x - 11, p - 14, 'right'], [x, p - 17, 'center'], [x, p + 17, 'center']] : [[x + 11, p, 'left'], [x + 11, p + 14, 'left'], [x, p - 17, 'center'], [x, p + 17, 'center']], lo, hi);
        for (const f of labels) f(); }); }
    this.ballFrom = this.boxes.length; for (const f of later) f(); }
  // v_y (white) and a_y (magenta) as upright arrows beside a ball; on the mystery planet a_y waits for the answer
  // (draws the arrows now, marks where they are so no label goes on them, and returns their labels to place afterwards)
  tossArrows(sim, b, s, x, p, run, lo, hi) { const span = (this.H - 80) * 0.16; let vm = 1e-6; for (const q of run.bodies) vm = Math.max(vm, Math.abs(q.v0), Math.abs(q.at(run.T).v));
    const side = b.key === 'A' ? -1 : 1, out = [], al = side > 0 ? 'left' : 'right', back = side > 0 ? 'right' : 'left';
    for (const [q, col, dx, len] of [['v', Renderer.C.v, 14, s.v / vm * span], ['a', Renderer.C.a, 25, s.a / sim.tossG * span * 0.6]]) { if (q === 'a' && sim.hideA) continue;
      const ax = x + side * dx; if (Math.abs(len) >= 3) { const g = this.g; g.save(); g.translate(ax, p); g.rotate(-Math.PI / 2); this.fat(0, 0, len, col); g.restore(); } else this.dot({ x: ax, y: p }, 2.5, col);
      const tip = p - len; this.keep.push({ x0: ax - 7, y0: Math.min(p, tip) - 1, x1: ax + 7, y1: Math.max(p, tip) + 1, what: 'arrow' });
      // (beside its own arrow first, then out beyond both arrows, then on the other side)
      const outer = x + side * 34, spots = [[ax + side * 6, tip, al], [outer, tip, al], [ax + side * 6, tip + (len > 0 ? 14 : -14), al], [outer, tip + (len > 0 ? 14 : -14), al], [ax - side * 6, tip, back], [x - side * 11, tip, back]];
      out.push(() => { if (!this.place(Renderer.sym(q, 'y', col, sim.show.nums ? ' = ' + Fmt.short(s[q]) + ' ' + (q === 'v' ? 'm/s' : 'm/s²') : ''), spots, lo, hi)) this.place(Renderer.sym(q, 'y', col), spots, lo, hi); }); }
    return out; }
  // a label at the first spot (x, y, align) that stays inside lo..hi across and covers no label already placed; none free: left out
  // (top and bottom, if given, keep it inside a band: the launch scene's labels stay out of the graphs under it)
  place(runs, spots, lo, hi, top, bottom) { const w = this.width(runs);
    for (const [x, y, al] of spots) { const x0 = al === 'left' ? x : al === 'right' ? x - w : x - w / 2; if (x0 < lo || x0 + w > hi || (top != null && y - 8 < top) || (bottom != null && y + 8 > bottom)) continue;
      const b = { x0: x0 - 2, y0: y - 8, x1: x0 + w + 2, y1: y + 8 }; if (this.boxes.concat(this.keep || []).some((o) => Math.min(o.x1, b.x1) - Math.max(o.x0, b.x0) > 0.5 && Math.min(o.y1, b.y1) - Math.max(o.y0, b.y0) > 0.5)) continue;
      return this.say(runs, x0, y, 'left'); }
    return null; }


  // ---- launch: a side view across the top (x across, y up, one scale both ways, so a path has its true shape), the
  // graphs under it. The launcher, any cliff, tower or wall, the bucket or basket, the path as it is flown, strobe dots
  // at equal times (with their shadows on the ground and on the height scale: evenly spaced across, not up and down),
  // and the velocity's two parts as arrows on the ball. ----
  static VX = '#8fd3ff'; static VY = '#b4f0a0';
  launchH(H) { return Math.round(clamp(H * 0.46, 180, 300)); }
  // the stretch of the world the picture must hold (m): the flights, the cliff or tower, the target, room around them.
  // Before a game's first launch it depends only on what the student is given.
  lnBox(sim) { const L = sim.launch, run = sim.lnRun(), tg = L.tgt; let xa = 0, xb = 4, top = 2;
    for (const b of run.bodies) for (let i = 0; i <= 120; i++) { const s = b.at(i / 120 * b.T); xa = Math.min(xa, s.x); xb = Math.max(xb, s.x); top = Math.max(top, s.y); }
    if (L.game === 'free') top = Math.max(top, L.H);
    if (L.game === 'cliff') { xb = Math.max(xb, tg.D + 1); top = Math.max(top, tg.H); }
    if (L.game === 'target') { xb = Math.max(xb, tg.kind === 'wall' ? tg.D + 0.6 : tg.D * 1.08 + 0.5); top = Math.max(top, tg.D * 0.3, tg.kind === 'wall' ? tg.h + 1.6 : 0); }
    if (L.game === 'race') { xa = Math.min(xa, -1); xb = Math.max(xb, tg.W + 1); top = Math.max(top, tg.H); }
    const span = xb - xa, pad = Math.max(0.5, span * 0.04);
    return { x0: xa - (this.lnCliff(sim) ? Math.max(2, span * 0.16) : pad), x1: xb + pad, y1: top * 1.1 }; }
  lnCliff(sim) { const L = sim.launch; return (L.game === 'free' && L.H > 0.05) || L.game === 'cliff'; }
  lnMap(sim) { const W = this.W, box = this.lnBox(sim), pl = 46, pr = 12, pt = 40, G0 = this.sh - 30, fit = () => Math.min((W - pl - pr) / (box.x1 - box.x0), (G0 - pt) / box.y1);
    // (room left of the launch point for the launcher's barrel: 36 px at least)
    let k = fit(); for (let i = 0; i < 4 && -box.x0 * k < 36; i++) { box.x0 = -36 / k; k = fit(); }
    const ox = pl + ((W - pl - pr) - (box.x1 - box.x0) * k) / 2;
    return (this.lm = { k, G0, box, pl, pt, px: (x) => ox + (x - box.x0) * k, py: (y) => G0 - y * k }); }
  launchScene(sim) { const g = this.g, W = this.W, sh = this.sh, L = sim.launch, tg = L.tgt, M = this.lnMap(sim), { px, py, G0, k, box } = M, game = L.game;
    const world = Math.abs(L.g - 1.6) < 1e-9 ? 'moon' : Math.abs(L.g - 3.7) < 1e-9 ? 'mars' : 'earth', run = sim.lnRun(), B = run.bodies, t = sim.t;
    const wall = game === 'target' && tg.kind === 'wall', bucket = game === 'cliff' || (game === 'target' && !wall), res = L.launch && L.launch.res, seen = res && res.seen;
    // sky and ground
    const sky = g.createLinearGradient(0, 0, 0, G0); sky.addColorStop(0, Renderer.SKY[world]); sky.addColorStop(1, '#101a26'); g.fillStyle = sky; g.fillRect(0, 0, W, G0);
    const gc = Renderer.GROUND[world], gg = g.createLinearGradient(0, G0, 0, sh); gg.addColorStop(0, gc[0]); gg.addColorStop(1, gc[1]); g.fillStyle = gg; g.fillRect(0, G0, W, sh - G0);
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, G0 + 0.5); g.lineTo(W, G0 + 0.5); g.stroke();
    // the cliff, or the race's tower: rock (or brick) from the ground up to the launch height
    const y0 = game === 'free' ? L.H : game === 'cliff' ? tg.H : game === 'race' ? tg.H : 0;
    if (this.lnCliff(sim)) this.rock(0, px(0), py(y0), G0, '#6d6152', '#3d342b');
    if (game === 'race') this.rock(px(0), px(tg.W), py(tg.H), G0, '#7a6a5e', '#4a3f37', true);
    // the target: a bucket set into the ground (its rim level with the ground), or a basket on a wall
    if (bucket) this.bucket(px(tg.D), G0, 2 * Proj.TOL * k, seen && res.hit);
    if (wall) this.wallBasket(px(tg.D), py(tg.h), Math.max(8, 0.5 * k), py(Math.max(tg.h + 1.3, box.y1 * 0.72)), G0, Math.max(16, 0.45 * k), seen && res.hit);
    // the launcher (none in the race: the balls are let go, or flicked, from the tower's edges)
    if (game !== 'race') { const deg = game === 'free' ? L.angle : game === 'cliff' ? 0 : tg.angle; this.cannon(px(0), py(y0), deg, G0); }
    this.lnScales(sim);
    this.status(sim);
    // what the student is given, on the picture (the symbols only, with Values off)
    const lo = 4, hi = W - 4, nums = sim.show.nums, giv = (sym, val, col) => [{ t: sym, f: 'italic 600 13px ' + Renderer.SERIF, col: col || '#f0c860' }, ...(nums ? [{ t: ' = ' + val, f: '600 11px ' + Renderer.MONO, col: col || '#f0c860' }] : [])];
    const n2 = (x) => Fmt.num(x, 2);
    if (game === 'cliff' || game === 'race') { const yh = py(tg.H / 2); this.placeIn(giv('H', n2(tg.H) + ' m'), [[px(0) - 8, yh, 'right'], [M.pl + 4, py(tg.H) - 12, 'left'], [px(game === 'race' ? tg.W : 0) + 8, py(tg.H) - 14, 'left']], lo, hi); }
    if (bucket || wall) { const xd = px(tg.D); this.placeIn(giv('D', n2(tg.D) + ' m'), wall ? [[xd - 8, G0 - 12, 'right'], [xd - 8, G0 - 28, 'right']] : [[xd, G0 - 13, 'center'], [xd, G0 - 29, 'center'], [xd - 14, G0 - 13, 'right']], lo, hi); }
    if (wall) { const bw = Math.max(16, 0.45 * k); this.placeIn(giv('h', n2(tg.h) + ' m'), [[px(tg.D) - bw - 8, py(tg.h), 'right'], [px(tg.D) - bw - 8, py(tg.h) - 17, 'right'], [px(tg.D) - bw - 8, py(tg.h) + 17, 'right']], lo, hi); }
    if (game === 'target') this.placeIn(giv('θ', Fmt.num(tg.angle, 1) + '°'), [[px(0) + 34, py(0) - 12, 'left'], [px(0) + 34, py(0) - 28, 'left']], lo, hi);
    // the path flown so far, the strobe dots and their shadows, and (in the race) a line joining the two balls at each strobe time
    const shown = (b) => Math.min(t, b.T), dt = Graphs.step(run.T, 10);
    if (!sim.waiting) for (const b of B) { if (b.rest) continue; g.save(); g.strokeStyle = G.alpha(b.col, 0.55); g.lineWidth = 1.6; g.setLineDash([]); g.beginPath();
      for (let i = 0; i <= 90; i++) { const s = b.at(i / 90 * shown(b)); if (i) g.lineTo(px(s.x), py(s.y)); else g.moveTo(px(s.x), py(s.y)); } g.stroke(); g.restore(); }
    if (sim.show.dots && !sim.waiting) { const ax = M.pl - 4;
      if (B.length > 1 && !B[0].rest) for (let s = 0; s <= t + 1e-9; s += dt) { const p = B[0].at(Math.min(s, B[0].T)), q = B[1].at(Math.min(s, B[1].T)); g.save(); g.strokeStyle = 'rgba(240,200,96,0.45)'; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(px(p.x), py(p.y)); g.lineTo(px(q.x), py(q.y)); g.stroke(); g.restore(); }
      for (const b of B) { if (b.rest) continue; for (let s = 0; s <= shown(b) + 1e-9; s += dt) { const p = b.at(s), x = px(p.x), y = py(p.y);
        this.dot({ x, y: G0 - 2 }, 2.3, G.alpha(b.col, 0.9), 'rgba(6,10,16,0.6)'); this.dot({ x: ax, y }, 2.3, G.alpha(b.col, 0.9), 'rgba(6,10,16,0.6)');
        const gr = g.createRadialGradient(x - 1, y - 1, 0.3, x, y, 3.6); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, b.col); gr.addColorStop(1, G.dark(b.col, 0.5)); this.dot({ x, y }, 3.6, gr, 'rgba(6,10,16,0.85)'); } } }
    // where a miss ended: a small cross
    if (seen && !res.hit && game !== 'race') { const p = wall && !res.short ? { x: px(tg.D), y: py(res.y) } : { x: px(res.x), y: G0 }; g.save(); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x - 5, p.y - 5); g.lineTo(p.x + 5, p.y + 5); g.moveTo(p.x + 5, p.y - 5); g.lineTo(p.x - 5, p.y + 5); g.stroke(); g.restore(); }
    // the balls and the two parts of each one's velocity
    let vm = 1e-6; for (const b of B) if (!b.rest) vm = Math.max(vm, Math.hypot(b.vx, b.vy), Math.hypot(b.vx, b.at(b.T).vy)); const kv = Math.min(62, (G0 - M.pt) * 0.32) / vm;
    for (const b of B) { const s = b.at(t), x = px(s.x), y = py(s.y), bg = g.createRadialGradient(x - 2, y - 2, 0.5, x, y, 6.5); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, b.col); bg.addColorStop(1, G.dark(b.col, 0.45)); this.dot({ x, y }, 6.5, bg, 'rgba(6,10,16,0.85)'); }
    if (sim.show.arrows && !sim.waiting) for (const b of B) { if (b.rest || t >= b.T - 1e-9) continue; const s = b.at(t), x = px(s.x), y = py(s.y);
      const lx = s.vx * kv, ly = s.vy * kv, sx = lx >= 0 ? 1 : -1, sy = ly >= 0 ? 1 : -1;
      g.save(); g.beginPath(); g.rect(0, 0, W, sh); g.clip();      // (an arrow stays in the picture, out of the graphs)
      if (Math.abs(lx) >= 3) this.fat(x, y, x + lx, Renderer.VX); if (Math.abs(ly) >= 3) { g.save(); g.translate(x, y); g.rotate(-Math.PI / 2); this.fat(0, 0, ly, Renderer.VY); g.restore(); } g.restore();
      const val = (v) => (nums ? ' = ' + Fmt.short(v) + ' m/s' : '');
      const lab = (q, col, v, spots) => { if (!this.placeIn(Renderer.sym('v', q, col, val(v)), spots, lo, hi)) this.placeIn(Renderer.sym('v', q, col), spots, lo, hi); };
      lab('x', Renderer.VX, s.vx, [[x + lx + sx * 6, y, sx > 0 ? 'left' : 'right'], [x + lx, y + 15, 'center'], [x + lx, y - 15, 'center'], [x - sx * 10, y, sx > 0 ? 'right' : 'left']]);
      lab('y', Renderer.VY, s.vy, [[x + 8, y - ly - sy * 8, 'left'], [x - 8, y - ly - sy * 8, 'right'], [x + 8, y - ly, 'left'], [x - 8, y - ly, 'right'], [x + 10, y + sy * 14, 'left']]); } }
  placeIn(runs, spots, lo, hi) { return this.place(runs, spots, lo, hi, 2, this.sh - 2); }
  // the scales: metres across along the ground, metres up the left edge
  lnScales(sim) { const g = this.g, M = this.lm, { px, py, G0, box } = M, W = this.W, sx = Graphs.step(box.x1 - box.x0, Math.max(3, Math.round((W - 60) / 70)));
    g.font = '500 10.5px ' + Renderer.MONO; g.textAlign = 'center'; g.textBaseline = 'top';
    for (let x = Math.ceil(box.x0 / sx - 1e-9) * sx; x <= box.x1 + 1e-9; x += sx) { const p = Math.round(px(x)) + 0.5; if (p < M.pl || p > W - 4) continue; g.strokeStyle = 'rgba(220,230,240,0.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(p, G0); g.lineTo(p, G0 + 5); g.stroke();
      if (p < W - 46) { g.fillStyle = '#c4d0dc'; g.fillText(Fmt.num(Math.abs(x) < 1e-9 ? 0 : x, sx < 1 ? 1 : 0), p, G0 + 8); } }
    g.textAlign = 'right'; g.fillStyle = '#a9b8c6'; g.font = 'italic 500 10.5px ' + Renderer.SANS; g.fillText('x (m)', W - 6, G0 + 8);
    const sy = Graphs.step(box.y1, Math.max(2, Math.round((G0 - M.pt) / 40))), ax = M.pl - 4; g.font = '500 10.5px ' + Renderer.MONO; g.textBaseline = 'middle';
    g.strokeStyle = 'rgba(200,212,224,0.5)'; g.beginPath(); g.moveTo(ax + 0.5, G0); g.lineTo(ax + 0.5, M.pt - 6); g.stroke();
    for (let y = 0; y <= box.y1 + 1e-9; y += sy / 2) { const p = Math.round(py(y)) + 0.5, major = Math.abs(y / sy - Math.round(y / sy)) < 1e-6; if (p < M.pt - 6) break;
      g.strokeStyle = major ? 'rgba(220,230,240,0.7)' : 'rgba(200,212,224,0.35)'; g.beginPath(); g.moveTo(ax - (major ? 6 : 3), p); g.lineTo(ax, p); g.stroke();
      if (major) { g.fillStyle = '#c4d0dc'; g.textAlign = 'right'; g.fillText(Fmt.num(y, sy < 1 ? 1 : 0), ax - 8, p); } }
    g.textAlign = 'left'; g.fillStyle = '#a9b8c6'; g.font = 'italic 500 10.5px ' + Renderer.SANS; g.fillText('y (m)', 6, M.pt - 11); }
  // rock (a cliff) or brick (a tower) from px x0 to x1, its top at py top
  rock(x0, x1, top, G0, c0, c1, brick) { const g = this.g; g.save(); const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, c1); gr.addColorStop(1, c0); g.fillStyle = gr; g.fillRect(x0, top, x1 - x0, G0 - top);
    g.fillStyle = 'rgba(255,255,255,0.05)'; if (brick) { for (let y = top + 4; y < G0 - 4; y += 10) for (let x = x0 + ((y - top) % 20 < 10 ? 2 : 8); x < x1 - 6; x += 12) g.fillRect(x, y, 9, 6); }
    else for (let y = top + 9; y < G0 - 6; y += 13) for (let x = x0 + 4 + ((y * 7) % 11); x < x1 - 6; x += 17) g.fillRect(x, y, 7, 3);
    g.strokeStyle = 'rgba(5,9,14,0.6)'; g.lineWidth = 1; g.strokeRect(x0 + 0.5, top + 0.5, x1 - x0 - 1, G0 - top); g.fillStyle = 'rgba(220,210,190,0.55)'; g.fillRect(x0, top - 1, x1 - x0, 2); g.restore(); }
  // a bucket set into the ground at px x: the rim is the ground's level; hit zone ± the tolerance (drawn at least 18 px across)
  bucket(x, G0, wpx, glow) { const g = this.g, w = Math.max(18, wpx), h = 13; g.save();
    g.beginPath(); g.moveTo(x - w / 2, G0); g.lineTo(x + w / 2, G0); g.lineTo(x + w / 2 - 3, G0 + h); g.lineTo(x - w / 2 + 3, G0 + h); g.closePath();
    const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, '#5a6672'); gr.addColorStop(0.5, '#aeb9c4'); gr.addColorStop(1, '#4b5662'); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(5,9,14,0.7)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#20262d'; g.fillRect(x - w / 2 + 2, G0 - 1, w - 4, 3); g.strokeStyle = glow ? '#8fe0aa' : '#f0c860'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - w / 2 - 1, G0); g.lineTo(x + w / 2 + 1, G0); g.stroke();
    if (glow) { g.shadowColor = 'rgba(143,224,170,0.9)'; g.shadowBlur = 10; g.stroke(); } g.restore(); }
  // a wall whose face is at px x, and a basket on it with its rim at py y
  wallBasket(x, y, ww, top, G0, bw, glow) { const g = this.g; this.rock(x, x + ww, top, G0, '#7d8792', '#4b5560', true); g.save();
    g.strokeStyle = 'rgba(5,9,14,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 9); g.lineTo(x - bw * 0.5, y + 1); g.stroke();
    g.beginPath(); g.moveTo(x - bw, y); g.lineTo(x - bw * 0.8, y + 12); g.lineTo(x - bw * 0.2, y + 12); g.lineTo(x, y); g.closePath(); g.fillStyle = 'rgba(230,236,242,0.18)'; g.fill(); g.strokeStyle = 'rgba(230,236,242,0.6)'; g.lineWidth = 1; g.stroke();
    g.strokeStyle = glow ? '#8fe0aa' : '#f0c860'; g.lineWidth = 2.4; if (glow) { g.shadowColor = 'rgba(143,224,170,0.9)'; g.shadowBlur = 10; } g.beginPath(); g.ellipse ? g.ellipse(x - bw / 2, y, bw / 2, 2.6, 0, 0, 2 * Math.PI) : g.rect(x - bw, y - 2, bw, 4); g.stroke(); g.restore(); }
  // a launcher at px (x, y) pointing deg above the horizontal: a barrel whose muzzle is the launch point, on a wheel; with
  // the angle marked from the horizontal. On the ground it is set into a pit (the ground hides the part below it).
  cannon(x, y, deg, G0) { const g = this.g, a = -deg * Math.PI / 180, len = 28, w = 9, ground = y >= G0 - 0.5; g.save(); if (ground) { g.beginPath(); g.rect(0, 0, this.W, G0); g.clip(); }
    g.translate(x, y); g.rotate(a); const gr = g.createLinearGradient(0, -w / 2, 0, w / 2); gr.addColorStop(0, '#b4bec8'); gr.addColorStop(1, '#3e4955');
    g.beginPath(); if (g.roundRect) g.roundRect(-len, -w / 2, len, w, 3); else g.rect(-len, -w / 2, len, w); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(5,9,14,0.75)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#2b333c'; g.fillRect(-3, -w / 2 - 1.5, 3, w + 3); g.restore();
    if (!ground) { const bx = x - len * 0.75 * Math.cos(a), by = y - len * 0.75 * Math.sin(a); this.wheel(bx, Math.min(by + 3, G0 - 6), 6); }
    if (Math.abs(deg) > 0.5) { g.save(); g.strokeStyle = 'rgba(240,200,96,0.75)'; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30, y); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.arc(x, y, 22, Math.min(0, a), Math.max(0, a)); g.stroke(); g.restore(); } }

  // ---- the status line along the bottom of the strip ----
  status(sim) { const text = Renderer.statusText(sim); if (!text) return; const toss = sim.mode === 'toss', y = toss ? 15 : sim.mode === 'launch' ? 13 : (sim.mode === 'cars' ? Renderer.ROW2 : Renderer.ROW1).status, g = this.g, x = toss ? this.sw + 10 : 10;
    g.font = '600 11.5px ' + Renderer.SANS; const room = this.W - x - 14, t0 = [text.t, text.s, text.xs].filter(Boolean).find((q, i, l) => i === l.length - 1 || g.measureText(q).width <= room);      // (a narrow canvas: the shorter wording, if there is one)
    let s = t0; while (g.measureText(s).width > room && s.length > 8) s = s.slice(0, -2); if (s !== t0) s = s.slice(0, -1) + '…';
    this.say([{ t: s, f: '600 11.5px ' + Renderer.SANS, col: text.col || '#cfd9e3' }], x, y, 'left'); }
  // each line is { t, col }, with s, xs: shorter and shortest wordings for a narrow canvas (a phone), used only when the one before does not fit
  static statusText(sim) { const T = sim.T;
    if (sim.mode === 'toss') return Renderer.tossText(sim);
    if (sim.mode === 'launch') return Renderer.lnText(sim);
    if (sim.driving) { const k = sim.target.kind === 'x' ? 'x–t' : 'v–t';
      if (sim.sprintNote) return sim.sprintNote;      // (a weekly sprint says what is happening: 68-sprint.js)
      if (sim.result) return { t: 'Score ' + sim.result.pct + ' %: ' + verdict(sim.result.pct) + '. ▶ Run tries again.', s: 'Score ' + sim.result.pct + ' %: ' + verdict(sim.result.pct) + '.', col: sim.result.pct >= 75 ? '#8fe0aa' : '#f0c860' };
      if (sim.playing) { const s = sim.liveScore; return { t: 'Make your green ' + k + ' line follow the gold dashed target' + (s ? ': ' + s.pct + ' % so far' : ''), s: 'Follow the gold ' + k + ' target' + (s ? ': ' + s.pct + ' % so far' : ''), col: '#f0c860' }; }
      if (sim.t > 0) return { t: 'Paused. ▶ Run drives on from here.' };
      // (steering by the pedal the cart starts rolling: say so, and that the pedal can be set first)
      if (sim.steer === 'a') { const v0 = sim.target.motion.at(0).v; return { t: (Math.abs(v0) > 1e-9 ? 'The cart starts rolling at ' + Fmt.vel(v0) + '. ' : '') + 'Set the pedal, press ▶ Run, and make your ' + k + ' graph follow the gold dashed target.', s: 'Set the pedal, ▶ Run, follow the gold ' + k + ' target.' }; }
      return { t: 'Press ▶ Run, then drive the cart so its ' + k + ' graph follows the gold dashed target.', s: 'Press ▶ Run, then follow the gold ' + k + ' target.' }; }
    if (sim.sketching) { if (sim.result && sim.result.short) return { t: 'Sketch across the whole 10 s first, then Check.', col: '#f0c860' };
      if (sim.checked) return { t: 'Your sketch: ' + sim.result.pct + ' %: ' + verdict(sim.result.pct).replace(': try again', '') + '. Gold dashed: the real graph. The pale cart moves as your sketch says (▶ Run).', s: 'Your sketch: ' + sim.result.pct + ' %. The pale cart moves as your sketch says.', col: sim.result.pct >= 75 ? '#8fe0aa' : '#f0c860' };
      return { t: 'Watch the cart (▶ Run), then sketch its ' + (sim.sketchOf === 'x' ? 'x–t' : 'v–t') + ' graph below and press Check.', s: '▶ Run, then sketch its ' + (sim.sketchOf === 'x' ? 'x–t' : 'v–t') + ' graph and Check.' }; }
    if (sim.mode === 'cars') { if (!sim.show.meet) return null; if (sim.meetHidden) return { t: 'Predict when and where they meet. Then ▶ Run to see.', s: 'Predict, then ▶ Run to see.' }; const m = sim.meeting; if (m.always) return { t: 'The two cars move together the whole time.' };
      const inT = m.times.filter((t) => t <= T + 1e-9), at = (t, i) => Fmt.time(t) + ' (x = ' + Fmt.m(m.xs[i]) + ')';
      if (!m.times.length) return { t: 'They never meet: closest ' + Fmt.m(m.closest.gap) + ' apart, at t = ' + Fmt.time(m.closest.t) + '.' };
      if (!inT.length) return { t: 'They meet later than shown: at t = ' + at(m.times[0], 0) + '.' };
      const head = m.tangent ? 'They just touch at t = ' : inT.length > 1 ? 'They meet twice: at t = ' : 'They meet at t = ', later = inT.length < m.times.length ? ', and again later' : '';
      return { t: head + inT.map(at).join(' and ') + later + '.', s: head + inT.map((t) => Fmt.time(t)).join(' and ') + later + '.', col: '#f0c860' }; }
    const tp = sim.turn; if (tp && Math.abs(sim.t - tp.t) < 0.12) return !sim.has('acc') ? { t: 'Turning around: vₓ = 0 here.', col: '#f0c860' } : { t: 'Turning around: vₓ = 0 here, but aₓ = ' + Fmt.acc(tp.a) + ', so it does not stay put.', s: 'Turning around: vₓ = 0, but aₓ = ' + Fmt.acc(tp.a) + '.', col: '#f0c860' };
    if (sim.mode === 'program') { const m = sim.motion(), k = m.piece(Math.min(sim.t, m.T - 1e-9)), i = m.knots.indexOf(k), head = 'Piece ' + (i + 1) + ' of ' + m.knots.length + ': ';
      if (sim.byVel) return { t: head + 'vₓ = ' + Fmt.vel(k.v) + ' for ' + Fmt.time(k.d) + (m.jumps.length && sim.has('acc') ? '. Between pieces vₓ jumps at once: the a–t graph marks each jump with a spike.' : '.'), s: head + 'vₓ = ' + Fmt.vel(k.v) + ' for ' + Fmt.time(k.d) + '.' };
      return { t: head + 'aₓ = ' + Fmt.acc(k.a) + ' for ' + Fmt.time(k.d) + (Math.abs(k.a) < 1e-9 ? ' (steady velocity)' : '') + '.' }; }
    return null; }
  static PICK = { L: 'the left one first', R: 'the right one first', same: 'together' };
  static raceSays(r) { return r.answer === 'same' ? 'They land together, after ' + Fmt.time(r.tL) + '.' : (r.answer === 'L' ? 'The left one' : 'The right one') + ' lands first, ' + Fmt.time(Math.abs(r.tL - r.tR)) + ' sooner.'; }
  static lnText(sim) { const L = sim.launch, tg = L.tgt, r = L.launch && L.launch.res, good = '#8fe0aa', warn = '#f0c860';
    if (L.game === 'free') { const run = sim.lnRun(); if (run.still) return { t: 'It is already on the ground: give it a launch height or an upward velocity.', s: 'On the ground: give it height or an upward velocity.' };
      return sim.t >= run.T - 1e-9 ? { t: 'Landed ' + Fmt.m(run.bodies[0].at(run.T).x) + ' away after ' + Fmt.time(run.T) + ' in the air.' } : sim.t > 0 ? null : { t: 'Set the launch, then ▶ Launch (or ▶ Run).' }; }
    if (sim.waiting) return { t: L.game === 'race' ? (L.pick ? 'Your answer: ' + Renderer.PICK[L.pick] + '. Press ▶ Go.' : 'Which one lands first? Choose, then ▶ Go.') : 'Type the launch speed, then ▶ Launch.' };
    if (!r || !r.seen) return { t: L.game === 'race' ? 'Watch them fall…' : tg.kind === 'wall' ? 'Watch where it reaches the wall…' : 'Watch where it lands…' };
    const tag = r.scored || sim.rules ? '' : 'Practice: ', cm = Math.abs(r.err) < 0.995 ? Fmt.num(Math.abs(r.err) * 100, 1) + ' cm' : Fmt.m(Math.abs(r.err)), col = r.hit ? good : warn;
    if (L.game === 'race') return { t: tag + (r.hit ? 'Right! ' : 'Not this time: ') + Renderer.raceSays(r), s: tag + (r.hit ? 'Right! ' : 'No: ') + Renderer.raceSays(r), col };
    if (r.short) return { t: tag + 'Miss: it came down ' + Fmt.m(tg.D - r.x) + ' short of the wall.', col };
    if (Math.abs(r.err) < 0.005) return { t: tag + 'Hit! ' + (tg.kind === 'wall' ? 'Right into the basket.' : 'Dead center in the bucket.'), col };
    if (tg.kind === 'wall') return { t: tag + (r.hit ? 'Hit! I' : 'Miss: i') + 't reached the wall ' + cm + (r.err > 0 ? ' above' : ' below') + ' the basket.', s: tag + (r.hit ? 'Hit! ' : 'Miss: ') + cm + (r.err > 0 ? ' above' : ' below') + ' the basket.', col };
    return { t: tag + (r.hit ? 'Hit! I' : 'Miss: i') + 't landed ' + cm + (r.err > 0 ? ' past' : ' short of') + ' the bucket’s center.', s: tag + (r.hit ? 'Hit! ' : 'Miss: ') + cm + (r.err > 0 ? ' past' : ' short of') + ' the center.', col }; }
  static tossText(sim) { const T = sim.toss, r = T.launch && T.launch.res, good = '#8fe0aa', warn = '#f0c860';
    if (T.game === 'free') { const run = sim.tossRun(); if (run.still) return { t: 'It is already on the ground: give it a launch height or an upward velocity.', s: 'On the ground: toss it up.' };
      return sim.t >= run.T - 1e-9 ? { t: 'Landed after ' + Fmt.time(run.T) + ' in the air.', s: 'Landed after ' + Fmt.time(run.T) + '.' } : sim.t > 0 ? null : { t: 'Set the launch, then ▲ Toss (or ▶ Run).', s: 'Set the launch, then ▲ Toss.' }; }
    if (T.game === 'planet') { const sc = T.scored; if (!sc) return sim.t > 0 ? { t: 'Drag along the graphs to read values, then type g.', s: 'Read the graphs, then type g.' } : { t: '▶ Run to watch the toss; then read the graphs and type g.', s: '▶ Run, read the graphs, type g.' };
      return { t: 'g here is ' + Fmt.acc(T.tgt.g) + (sc.hit ? ': your answer is within 3 %.' : ': your scored answer was ' + Fmt.num(Math.abs(sc.err) * 100, 1) + ' % off.'), s: 'g here is ' + Fmt.acc(T.tgt.g) + (sc.hit ? ': within 3 %.' : ': ' + Fmt.num(Math.abs(sc.err) * 100, 1) + ' % off.'), col: sc.hit ? good : warn }; }
    if (sim.waiting) return T.game === 'shelf' ? { t: 'Type the launch velocity that just reaches the shelf, then ▲ Toss.', s: 'Type the velocity, then ▲ Toss.' } : { t: 'Type B’s launch velocity, then ▲ Toss: A drops at the same moment.', s: 'Type B’s velocity, then ▲ Toss.' };
    if (!r || !r.seen) return { t: T.game === 'shelf' ? 'Watch the top of its flight…' : 'Watch where they meet…' };
    const tag = r.scored || sim.rules ? '' : 'Practice: ';      // (in a graded task no toss is practice: the page checks the latest)
    if (r.never) return { t: tag + 'B never reaches A: A lands first. Toss B faster.', s: tag + 'B never reaches A: toss faster.', col: warn };
    const cm = Math.abs(r.err) < 0.995 ? Fmt.num(Math.abs(r.err) * 100, 1) + ' cm' : Fmt.m(Math.abs(r.err));
    if (T.game === 'shelf') return { t: tag + (r.hit ? 'Hit! ' : 'Miss: ') + 'its top is ' + cm + (r.err > 0 ? ' above' : ' below') + ' the shelf.', s: tag + (r.hit ? 'Hit! ' : 'Miss: ') + cm + (r.err > 0 ? ' above' : ' below') + ' the shelf.', xs: (r.hit ? 'Hit! ' : 'Miss: ') + cm + (r.err > 0 ? ' high' : ' low'), col: r.hit ? good : warn };
    return { t: tag + (r.hit ? 'Hit! ' : 'Miss: ') + 'they meet ' + cm + (r.err > 0 ? ' above' : ' below') + ' the mark.', s: tag + (r.hit ? 'Hit! ' : 'Miss: ') + cm + (r.err > 0 ? ' above' : ' below') + ' the mark.', xs: (r.hit ? 'Hit! ' : 'Miss: ') + cm + (r.err > 0 ? ' high' : ' low'), col: r.hit ? good : warn }; }
}

// ---- colour helpers ----
const G = {
  hex(c) { const m = /^#?([0-9a-f]{6})$/i.exec(c); const n = m ? parseInt(m[1], 16) : 0x888888; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; },
  mix(c, w, k, a) { const [r, g, b] = G.hex(c), t = w ? 255 : 0; return 'rgba(' + Math.round(r + (t - r) * k) + ',' + Math.round(g + (t - g) * k) + ',' + Math.round(b + (t - b) * k) + ',' + (a == null ? 1 : a) + ')'; },
  lite: (c, k, a) => G.mix(c, true, k == null ? 0.3 : k, a),
  dark: (c, k, a) => G.mix(c, false, k == null ? 0.35 : k, a),
  alpha: (c, a) => G.mix(c, true, 0, a),
};
