// =====================================================================
// Renderer -- paints the bench for whichever scene is loaded, and leaves
// behind what the pointer needs: `hits` (things to pick, last on top) and
// `handles` (gold dots to drag), both in canvas pixels.
//
// Labels go last, through put(): each has a few places it would like, and
// a label is never written over another label, over the clock and zoom
// boxes, or (at a cost) over a body; failing its own places it looks
// further out and draws a thin leader back to what it names (as in Forces
// Lab). `boxes` keeps every label's box; the first three are the corners.
// Spin, angular momentum and torque point along the axle, so on the canvas
// they are marks: ⊙ out of the page (counter-clockwise), ⊗ into it.
// =====================================================================
class Renderer {
  memory = new Map();
  static C = { bg: '#0f1722', grid: 'rgba(255,255,255,0.045)', text: '#cdd8e3', dim: '#8496a8', gold: '#f0c860', halo: 'rgba(9,14,21,0.92)', steel: '#9fb3c6',
    spin: '#7fd6ff', mom: '#c9a0ff', torque: '#ffb35c', force: '#ff9f43', gravity: '#ff7a7a', normal: '#6cb8ff', friction: '#ffc24d', vel: '#9fe6b8', arm: '#e8dcc0', sand: '#a68a58' };
  // sand grains: dots spread evenly (the same every frame) over a patch given as f(u, v), u and v from 0 to 1
  static speckle(g, f, n) { g.save(); for (let i = 0; i < n; i++) { const u = (i * 0.618034) % 1, v = (i * 0.754878 + 0.31) % 1, p = f(u, v); g.fillStyle = i % 3 ? 'rgba(60,44,20,0.45)' : 'rgba(240,220,170,0.5)'; g.fillRect(p.x, p.y, 1.6, 1.6); } g.restore(); }
  static COLS = ['#4f86c6', '#c0574f', '#4f9d6b', '#b7863a', '#8a63b8', '#3f9fa8'];
  static MONO = "'JetBrains Mono', monospace"; static SERIF = "'Source Serif 4', serif"; static SANS = "'Source Sans 3', sans-serif";
  static LABEL = '600 13px ' + Renderer.MONO;
  static LINE_COST = 12;       // the placer's price of each px of a line (arrow, axis, outline) running through a label
  // ---- symbols set as in print: runs of { t, f, vec, dy, mark } ----
  static sym(letter, sub, o) { o = o || {}; const px = o.px || 14, out = [{ t: letter, f: 'italic 600 ' + px + 'px ' + Renderer.SERIF, vec: !!o.vec, px }];
    if (sub) out.push({ t: sub, f: (o.roman ? '' : 'italic ') + '600 ' + Math.max(10.5, Math.round(px * 0.72)) + 'px ' + Renderer.SERIF, dy: px * 0.3 }); return out; }
  static val(text) { return { t: text, f: '700 12px ' + Renderer.MONO }; }
  // "F_G = 294 N" with the value, or "F⃗_G" (the vector's symbol) without
  static named(letter, sub, value, o) { o = o || {}; return value == null ? Renderer.sym(letter, sub, { vec: o.vec !== false, roman: o.roman }) : [...Renderer.sym(letter, sub, { roman: o.roman }), Renderer.val(' = ' + value)]; }

  draw(g, lab) { const v = lab.view; this.g = g; this.lab = lab; this.v = v; this.w = v.w; this.h = v.h; this.s = v.scale;
    this.boxes = [{ x0: 0, y0: this.h - 50, x1: 262, y1: this.h }, { x0: this.w - 140, y0: this.h - 50, x1: this.w, y1: this.h }, { x0: 0, y0: 0, x1: 0, y1: 0 }, { x0: this.w - 96, y0: 0, x1: this.w, y1: 40 }];
    this.bodies = []; this.lines = []; this.labels = []; this.hits = []; this.handles = []; this.seen = new Set();
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = Renderer.C.bg; g.fillRect(0, 0, this.w, this.h); this.grid();
    const sc = lab.setup.scene; if (sc === 'turntable') this.turntable(); else if (sc === 'ramp') this.ramp(); else this.beam();
    // (the caption's place is kept first, so that no label goes under it)
    const cap = this.captionText(); if (cap) this.capBox(cap);
    this.thin(); for (const l of this.labels) this.put(l.str, l.at, l.o);
    if (cap) this.caption(cap);
    for (const k of this.memory.keys()) if (!this.seen.has(k)) this.memory.delete(k);
    g.restore(); }

  // ---- what every scene shares ----
  P(p) { return this.v.toCanvas(p); }
  get values() { const l = this.lab; return l.show.values && !l.hidden && l.vis('values'); }
  grid() { const g = this.g, v = this.v, s = this.s, step = s > 160 ? 0.1 : s > 60 ? 0.25 : 0.5, a = v.toWorld(0, this.h), b = v.toWorld(this.w, 0);
    g.strokeStyle = Renderer.C.grid; g.lineWidth = 1; g.beginPath();
    for (let x = Math.ceil(a.x / step) * step; x <= b.x; x += step) { const X = Math.round(this.P({ x, y: 0 }).x) + 0.5; g.moveTo(X, 0); g.lineTo(X, this.h); }
    for (let y = Math.ceil(a.y / step) * step; y <= b.y; y += step) { const Y = Math.round(this.P({ x: 0, y }).y) + 0.5; g.moveTo(0, Y); g.lineTo(this.w, Y); } g.stroke(); }
  line(a, b, col, w, dash) { const g = this.g; g.save(); g.strokeStyle = col; g.lineWidth = w || 1.5; g.setLineDash(dash || []); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.restore(); this.lines.push([a.x, a.y, b.x, b.y]); }
  circle(c, r, fill, stroke, lw) { const g = this.g; g.beginPath(); g.arc(c.x, c.y, Math.max(0.5, r), 0, 2 * Math.PI); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); if (r >= 9) this.arcLines(c, r, 0, 2 * Math.PI); } }
  // an arc's outline as short lines, for the label placer (labels keep off outlines as well as arrows)
  arcLines(c, r, a0, a1) { const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * Math.min(48, r / 3) / (2 * Math.PI))); let p = { x: c.x + r * Math.cos(a0), y: c.y + r * Math.sin(a0) };
    for (let i = 1; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, q = { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }; this.lines.push([p.x, p.y, q.x, q.y]); p = q; } }
  // an arrow in canvas px, from a to b, flat with a dark edge (as Forces Bench's free-body arrows)
  arrow(a, b, col, o) { o = o || {}; const g = this.g, d = V.sub(b, a), l = V.len(d); if (l < 2) return; const u = V.mul(d, 1 / l), n = V.left(u), wd = o.width || 3.2, head = Math.min(o.head || 12, l * 0.6), hw = (o.hw || 5.5);
    const base = V.at(b, u, -head), pts = [V.at(a, n, wd / 2), V.at(base, n, wd / 2), V.at(base, n, hw), b, V.at(base, n, -hw), V.at(base, n, -wd / 2), V.at(a, n, -wd / 2)];
    g.save(); g.globalAlpha = o.alpha == null ? 1 : o.alpha; g.setLineDash([]); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
    g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(5,9,14,0.7)'; g.lineWidth = 1; g.stroke(); g.restore(); this.lines.push([a.x, a.y, b.x, b.y]); }
  // ⊙ (out of the page) or ⊗ (into it), drawn, never typed (CONVENTIONS: r ≥ 5.5 px, stroke r / 4)
  pageMark(x, y, r, col, out, alpha) { const g = this.g, lw = Math.max(1.2, r / 4.2); g.save(); if (alpha != null) g.globalAlpha *= alpha; g.lineCap = 'butt'; g.setLineDash([]);
    g.fillStyle = Renderer.C.halo; g.beginPath(); g.arc(x, y, r + lw / 2 + 1.5, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.stroke();
    if (out) { g.beginPath(); g.arc(x, y, Math.max(1.3, r * 0.3), 0, 2 * Math.PI); g.fill(); } else { const k = r * 0.48; g.beginPath(); g.moveTo(x - k, y - k); g.lineTo(x + k, y + k); g.moveTo(x + k, y - k); g.lineTo(x - k, y + k); g.stroke(); }
    g.restore(); }
  // a curved arrow round c (canvas px), counter-clockwise on the page if ccw
  turnArrow(c, r, ccw, col, sweep, start) { const g = this.g, a0 = start == null ? -0.3 : start, sw = (sweep || 4.2) * (ccw ? -1 : 1), a1 = a0 + sw;
    g.save(); g.strokeStyle = col; g.lineWidth = 2.4; g.setLineDash([]); g.beginPath(); g.arc(c.x, c.y, r, a0, a1, !!ccw); g.stroke(); this.arcLines(c, r, a0, a1);
    const tip = { x: c.x + r * Math.cos(a1), y: c.y + r * Math.sin(a1) }, tan = V.mul({ x: -Math.sin(a1), y: Math.cos(a1) }, ccw ? -1 : 1), n = V.left(tan);
    g.fillStyle = col; g.beginPath(); g.moveTo(tip.x + tan.x * 8, tip.y + tan.y * 8); g.lineTo(tip.x + n.x * 5, tip.y + n.y * 5); g.lineTo(tip.x - n.x * 5, tip.y - n.y * 5); g.closePath(); g.fill(); g.restore(); }
  handle(p, id, role) { const g = this.g; g.save(); g.setLineDash([]); this.circle(p, 7.5, 'rgba(240,200,96,0.25)'); this.circle(p, 5, Renderer.C.gold, 'rgba(5,9,14,0.8)', 1.2); g.restore(); this.handles.push({ id, role, x: p.x, y: p.y }); }
  hit(id, shape) { this.hits.push({ id, ...shape }); }
  body(box) { this.bodies.push(box); }
  label(str, at, o) { this.labels.push({ str, at, o: o || {} }); }
  // ---- a narrow canvas (a phone) shows the essential labels only (Seth, 2026-12-07) ----
  // A label may say what it belongs to (`of`: a part id, 'scene' for the platform, ramp or beam, or a list) and how it reads
  // when that is not picked (`lite`: a shorter label, or null for none). Picking the thing (a tap) shows its labels in full;
  // a tap on empty bench or on something else hides them again. Labels without `lite` (the net torque, ω, names) always show.
  static COMPACT = 480;
  get compact() { return this.w < Renderer.COMPACT; }
  opened(of) { const s = this.lab.sel; return s != null && of != null && (Array.isArray(of) ? of.includes(s) : of === s); }
  thin() { if (!this.compact) return; this.labels = this.labels.flatMap((l) => (l.o.lite === undefined || this.opened(l.o.of) ? [l] : l.o.lite === null ? [] : [{ str: l.o.lite, at: l.at, o: l.o }])); }
  // the caption (a notice) goes under the buttons at the top when it would run into them, and wraps to the canvas's width
  capLines(txt) { const g = this.g; g.font = '500 12px ' + Renderer.SANS; const room = this.w - 32, words = txt.split(' '), out = []; let cur = '';
    for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (cur && g.measureText(t).width > room) { out.push(cur); cur = wd; } else cur = t; } if (cur) out.push(cur); return out; }
  capBox(cap) { const g = this.g; g.font = '500 12px ' + Renderer.SANS; const one = g.measureText(cap).width + 26, top = this.boxes[3];
    this.capY = one > top.x0 - 4 && top.x1 > top.x0 ? top.y1 + 4 : 6; this.capL = one > this.w - 10 ? this.capLines(cap) : [cap];
    const wd = Math.max(...this.capL.map((t) => g.measureText(t).width)) + 26; this.boxes[2] = { x0: 6, y0: this.capY, x1: wd, y1: this.capY + 6 + 16 * this.capL.length }; }
  captionText() { const l = this.lab; return l.notice && Date.now() - l.notice.at < 4000 ? l.notice.text : l.hint; }
  caption(txt) { const g = this.g; g.font = '500 12px ' + Renderer.SANS; const lines = this.capL || [txt], y0 = (this.capY == null ? 6 : this.capY) + 2;
    const tw = Math.max(...lines.map((t) => g.measureText(t).width)); g.save(); g.fillStyle = 'rgba(10,17,25,0.86)'; g.beginPath(); g.rect(8, y0, tw + 16, 6 + 16 * lines.length); g.fill(); g.restore();
    lines.forEach((t, i) => this.text(t, 16, y0 + 11 + 16 * i, { font: '500 12px ' + Renderer.SANS, align: 'left', color: '#c9d4de' })); }
  text(str, x, y, o) { const g = this.g; g.font = o.font || Renderer.LABEL; g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.lineWidth = o.halo || 4; g.strokeStyle = Renderer.C.halo; g.setLineDash([]); g.strokeText(str, x, y); g.fillStyle = o.color || Renderer.C.text; g.fillText(str, x, y); }

  // ---- labels: the placer (Forces Bench's) ----
  put(str, cands, o) { const g = this.g, rich = Array.isArray(str);
    // (what is off the canvas, zoomed or panned away, is not labelled)
    if (o.anchor && (o.anchor.x < -8 || o.anchor.x > this.w + 8 || o.anchor.y < -8 || o.anchor.y > this.h + 8)) return; g.font = o.font || Renderer.LABEL; const tw = rich ? this.runsWidth(str) : g.measureText(str).width, th = rich ? 20 : 16, anchor = o.anchor, prev = o.key ? this.memory.get(o.key) : undefined;
    const all = cands.slice();
    if (anchor) for (const r of [26, 40, 56, 76, 100, 128, 160, 200]) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, cx = Math.cos(a), cy = Math.sin(a); all.push({ x: anchor.x + cx * (r + tw / 2 * Math.abs(cx)), y: anchor.y + cy * (r + th / 2 * Math.abs(cy)), far: 30 + r, lead: true }); }
    let best = null, least = Infinity;
    for (let i = 0; i < all.length; i++) { const c = all[i]; let x0 = c.align === 'left' ? c.x : c.align === 'right' ? c.x - tw : c.x - tw / 2;
      const slid = Math.max(5, Math.min(this.w - tw - 5, x0)), slip = Math.abs(slid - x0); x0 = slid; const box = { x0: x0 - 3, y0: c.y - th / 2, x1: x0 + tw + 3, y1: c.y + th / 2, tx: x0 };
      let cost = (c.far || i * 2) + 2 * slip + 200 * (Math.max(0, 2 - box.y0) + Math.max(0, box.y1 - this.h + 2)) - (i === prev ? 6 : 0); if (cost >= least) continue;
      for (const b of this.boxes) { const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) cost += 5000 + 40 * ox * oy; } if (cost >= least) continue;
      for (const b of this.bodies) { const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) cost += 60 + 4 * ox * oy; } if (cost >= least) continue;
      for (const l of this.lines) { cost += Renderer.LINE_COST * Renderer.within(l, box.x0 - 1, box.y0 + 1, box.x1 + 1, box.y1 - 1); if (cost >= least) break; }
      if (cost < least) { least = cost; best = { c, box, i }; } }
    if (o.key) { this.memory.set(o.key, best.i); this.seen.add(o.key); }
    const box = best.box; this.boxes.push(box);
    // (where no clear place was left, a dark plate under it keeps it readable over the lines it sits on)
    if (this.crossing(box) > 0.5) { g.save(); g.fillStyle = 'rgba(12,19,28,0.84)'; g.beginPath(); if (g.roundRect) g.roundRect(box.x0 - 1, box.y0 + 1, box.x1 - box.x0 + 2, box.y1 - box.y0 - 2, 4); else g.rect(box.x0 - 1, box.y0 + 1, box.x1 - box.x0 + 2, box.y1 - box.y0 - 2); g.fill(); g.restore(); box.plate = true; }
    if (best.c.lead) { const nx = Math.max(box.x0, Math.min(box.x1, anchor.x)), ny = Math.max(box.y0, Math.min(box.y1, anchor.y)); g.save(); g.strokeStyle = o.color || Renderer.C.text; g.globalAlpha = 0.55; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(anchor.x, anchor.y); g.lineTo(nx, ny); g.stroke(); g.restore(); }
    if (rich) this.runs(str, box.tx, best.c.y, o); else this.text(str, box.tx, best.c.y, { ...o, align: 'left' }); }
  // how much of the drawing a label's box sits on: px of lines through it, and (weighted) area of bodies under it
  crossing(box) { let c = 0; for (const l of this.lines) c += Renderer.within(l, box.x0 - 1, box.y0 + 1, box.x1 + 1, box.y1 - 1);
    for (const b of this.bodies) { const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) c += Math.sqrt(ox * oy); } return c; }
  runsWidth(runs) { const g = this.g; let w = 0; for (const r of runs) { if (r.mark) { w += 17; continue; } g.font = r.f; w += g.measureText(r.t).width; } return w; }
  runs(runs, x, y, o) { const g = this.g; g.save(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.setLineDash([]); g.lineJoin = 'round';
    for (const pass of [0, 1]) { let at = x;
      for (const r of runs) { if (r.mark) { if (pass === 1) this.pageMark(at + 7, y, 6, r.col || o.color, r.mark === 'out'); at += 17; continue; }
        g.font = r.f; const w = g.measureText(r.t).width, yy = y + (r.dy || 0);
        if (pass === 0) { g.lineWidth = o.halo || 3.5; g.strokeStyle = Renderer.C.halo; g.strokeText(r.t, at, yy); } else { g.fillStyle = o.color || Renderer.C.text; g.fillText(r.t, at, yy); }
        if (r.vec) { const ay = y - r.px * 0.72, a0 = at + r.px * 0.12, a1 = at + w + r.px * 0.08; g.beginPath(); g.moveTo(a0, ay); g.lineTo(a1, ay); g.moveTo(a1 - 3.2, ay - 2.4); g.lineTo(a1, ay); g.lineTo(a1 - 3.2, ay + 2.4);
          if (pass === 0) { g.lineWidth = 3.6; g.strokeStyle = Renderer.C.halo; } else { g.lineWidth = 1.3; g.strokeStyle = o.color || Renderer.C.text; } g.stroke(); }
        at += w; } }
    g.restore(); }
  static within(l, x0, y0, x1, y1) { const dx = l[2] - l[0], dy = l[3] - l[1]; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, l[0] - x0], [dx, x1 - l[0]], [-dy, l[1] - y0], [dy, y1 - l[1]]]) { if (p === 0) { if (q < 0) return 0; continue; } const r = q / p; if (p < 0) { if (r > t1) return 0; if (r > t0) t0 = r; } else { if (r < t0) return 0; if (r < t1) t1 = r; } }
    return Math.max(0, t1 - t0) * Math.hypot(dx, dy); }
  // the places a label next to a point would like, nearest first
  static around(p, d) { d = d || 16; return [{ x: p.x, y: p.y - d }, { x: p.x + d, y: p.y, align: 'left' }, { x: p.x - d, y: p.y, align: 'right' }, { x: p.x, y: p.y + d }, { x: p.x + d * 0.8, y: p.y - d * 0.8, align: 'left' }, { x: p.x - d * 0.8, y: p.y - d * 0.8, align: 'right' }]; }
  static shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = (x) => Math.round(k >= 1 ? x + (255 - x) * (k - 1) : x * k); return 'rgb(' + f((n >> 16) & 255) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
  static colour(i) { return Renderer.COLS[((i % 6) + 6) % 6]; }

  // ================= the turntable, from above =================
  turntable() { const lab = this.lab, s = lab.setup, w = lab.world, g = this.g, C = Renderer.C, P = s.platform, O = this.P({ x: 0, y: 0 }), sc = this.s, th = w.th, L = lab.labels, sel = lab.sel, vals = this.values;
    const Rpx = P.R * sc, rot = (q) => this.P(V.rot(q, th));
    // the platform
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 14; g.shadowOffsetX = 4; g.shadowOffsetY = 6;
    if (P.shape === 'disk') { const gr = g.createRadialGradient(O.x - Rpx * 0.35, O.y - Rpx * 0.4, Rpx * 0.1, O.x, O.y, Rpx); gr.addColorStop(0, '#5f7f9f'); gr.addColorStop(1, '#2f4459'); this.circle(O, Rpx, gr); }
    else if (P.shape === 'ring') { g.lineWidth = Math.max(6, 0.07 * Rpx); g.strokeStyle = '#4d6b88'; g.beginPath(); g.arc(O.x, O.y, Rpx - g.lineWidth / 2, 0, 2 * Math.PI); g.stroke(); this.arcLines(O, Rpx, 0, 2 * Math.PI); }
    else { const a = rot({ x: -P.R, y: 0 }), b = rot({ x: P.R, y: 0 }); g.lineWidth = Math.max(10, 0.12 * Rpx); g.strokeStyle = '#4d6b88'; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); this.lines.push([a.x, a.y, b.x, b.y]); }
    g.restore();
    if (P.shape === 'disk') { this.circle(O, Rpx, null, 'rgba(200,220,240,0.55)', 1.5); for (let k = 0; k < 12; k++) { const q = rot(V.polar(k * 30, P.R * 0.9)); this.circle(q, 2.2, 'rgba(220,232,244,0.6)'); } }
    if (P.shape === 'ring') for (let k = 0; k < 4; k++) this.line(O, rot(V.polar(k * 90 + 45, P.R * 0.96)), 'rgba(200,220,240,0.35)', 1.2);
    // (a gold stripe to see it turn by, where no weight sits)
    const free = [90, 45, 135, 0, 60, 120, 30, 150].map((a) => ({ a, gap: Math.min(...w.weights.map((p) => Math.abs(Angle.wrap(p.ang - a))).concat([180]), ...w.weights.map((p) => Math.abs(Angle.wrap(p.ang - a - 180)))) })).sort((x, y) => y.gap - x.gap)[0].a;
    if (P.shape !== 'rod') { const a = rot({ x: 0, y: 0 }), b = rot(V.polar(free, P.R * (P.shape === 'ring' ? 0.93 : 0.97))); g.save(); g.strokeStyle = '#e8c766'; g.lineWidth = 3; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.restore(); this.lines.push([a.x, a.y, b.x, b.y]); }
    else { const b = rot({ x: P.R, y: 0 }); this.circle(b, 4, '#e8c766'); }
    this.hit('scene', { x: O.x, y: O.y, r: Rpx + 4, platform: true });
    // tracks for the weights that slide
    for (const p of w.weights) if (Math.abs(p.to - p.r) > 1e-9) { const a = rot(V.polar(p.ang, Math.min(p.r, p.to))), b = rot(V.polar(p.ang, Math.max(p.r, p.to))), n = V.mul(V.left(V.unit(V.sub(b, a))), 5);
      for (const k of [1, -1]) this.line(V.add(a, V.mul(n, k)), V.add(b, V.mul(n, k)), 'rgba(232,220,192,0.55)', 1.4); }
    // the dropped ring: hovering (dashed, lifted) until it lands
    const d = w.drop; if (d) { const Rd = d.R * sc, up = w.dropped ? 0 : 9, c = { x: O.x - up * 0.6, y: O.y - up }, col = '#c9965a';
      g.save(); if (!w.dropped) { g.globalAlpha = 0.85; g.setLineDash([7, 5]); }
      if (d.shape === 'ring') { g.lineWidth = Math.max(5, 0.05 * sc); g.strokeStyle = col; g.beginPath(); g.arc(c.x, c.y, Rd, 0, 2 * Math.PI); g.stroke(); this.arcLines(c, Rd, 0, 2 * Math.PI); }
      else { g.fillStyle = w.dropped ? 'rgba(201,150,90,0.55)' : 'rgba(201,150,90,0.18)'; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(c.x, c.y, Rd, 0, 2 * Math.PI); g.fill(); g.stroke(); this.arcLines(c, Rd, 0, 2 * Math.PI); }
      g.restore(); if (w.dropped) { const q = rot(V.polar(90, d.R)); this.circle(q, 3, '#ffe0b0'); }
      this.hit(d.id, { x: c.x, y: c.y, r: Rd + 5, ring: Rd });
      const nm = L.get(d.id).name, when = w.dropped ? '' : ', lands at ' + Fmt.time(d.at); this.label(nm + (vals ? ' ' + Fmt.q(d.m, 'kg') : '') + when, [{ x: c.x, y: c.y - Rd - 14 }, { x: c.x, y: c.y + Rd + 14 }, { x: c.x + Rd * 0.75 + 8, y: c.y - Rd * 0.75, align: 'left' }], { key: 'drop', color: '#f0c79a', anchor: { x: c.x, y: c.y - Rd }, of: d.id, lite: nm }); }
    // weights
    w.weights.forEach((p, i) => { const at = w.weightAt(p), q = this.P(V.polar(Angle.deg(at.ang), at.r)), rp = Math.max(6, (0.03 + 0.022 * Math.cbrt(p.m)) * sc), col = Renderer.colour(i);
      g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 6; g.shadowOffsetX = 2; g.shadowOffsetY = 3; const gr = g.createRadialGradient(q.x - rp * 0.35, q.y - rp * 0.35, rp * 0.15, q.x, q.y, rp);
      gr.addColorStop(0, Renderer.shade(col, 1.35)); gr.addColorStop(1, Renderer.shade(col, 0.75)); this.circle(q, rp, gr); g.restore(); this.circle(q, rp, null, sel === p.id ? C.gold : 'rgba(5,9,14,0.7)', sel === p.id ? 2.2 : 1);
      this.body({ x0: q.x - rp, y0: q.y - rp, x1: q.x + rp, y1: q.y + rp }); this.hit(p.id, { x: q.x, y: q.y, r: rp + 4 });
      const lb = L.get(p.id); this.label([...Renderer.sym('m', lb.sub, { roman: true }), ...(vals ? [Renderer.val(' = ' + Fmt.q(p.m, 'kg'))] : [])], Renderer.around(q, rp + 12), { key: 'w' + p.id, color: Renderer.shade(col, 1.45), anchor: q, of: p.id, lite: Renderer.sym('m', lb.sub, { roman: true }) }); });
    // the axle (labels keep off it and off the spin arrows round it)
    this.circle(O, 6, '#c9d3dd', 'rgba(5,9,14,0.8)', 1.2); this.body({ x0: O.x - 40, y0: O.y - 40, x1: O.x + 40, y1: O.y + 40 });
    // forces: each pushes at a fixed spot, at a fixed angle to its radius
    for (const f of w.forces) this.ttForce(f, O);
    // the spin: a curved arrow round the axle, and ω⃗, L⃗ (and τ⃗_net) as marks in their labels
    const om = w.omega, still = Math.abs(om) < 1e-9, ccw = om > 0; if (lab.show.motion && lab.vis('omega') && !lab.hidden || (lab.show.motion && lab.hidden && lab.time === 0)) { if (!still) this.turnArrow(O, 22, ccw, C.spin, 4.0, ccw ? 0.6 : 2.5); }
    const hubLabel = (key, runs, col, more) => this.label(runs, [{ x: O.x + 30, y: O.y - 26, align: 'left' }, { x: O.x - 30, y: O.y - 26, align: 'right' }, { x: O.x + 30, y: O.y + 28, align: 'left' }, { x: O.x - 30, y: O.y + 28, align: 'right' }], { key, color: col, anchor: O, ...(more || {}) });
    const showNow = !lab.hidden || lab.time === 0;
    if (lab.show.motion && showNow) { if (lab.vis('omega')) hubLabel('om', [...(still ? [] : [{ mark: ccw ? 'out' : 'in', col: C.spin }]), ...Renderer.named('ω', '', vals ? Fmt.q(Math.abs(om), 'rad/s') : null)], C.spin);
      if (lab.vis('L') && !still) hubLabel('L', [{ mark: w.L > 0 ? 'out' : 'in', col: C.mom }, ...Renderer.named('L', '', vals ? Fmt.q(Math.abs(w.L), 'kg·m²/s') : null)], C.mom, { of: 'scene', lite: [{ mark: w.L > 0 ? 'out' : 'in', col: C.mom }, ...Renderer.sym('L', '', { vec: true })] }); }
    const tn = w.tauNet; if (lab.show.forces && Math.abs(tn) > 1e-9 && lab.vis('tau') && showNow) { this.turnArrow(O, 34, tn > 0, C.torque, 1.6, tn > 0 ? -2.2 : -0.9);
      hubLabel('tau', [{ mark: tn > 0 ? 'out' : 'in', col: C.torque }, ...Renderer.named('τ', 'net', vals ? Fmt.q(Math.abs(tn), 'N·m') : null, { roman: true })], C.torque); }
    this.platformName(O, Rpx); }
  platformName(O, Rpx) { const s = this.lab.setup, P = s.platform, nm = { disk: 'Disk', ring: 'Ring', rod: 'Rod' }[P.shape], vals = this.values;
    this.label(nm + (vals ? ' ' + Fmt.q(P.M, 'kg') + ', ' + (P.shape === 'rod' ? 'L = ' + Fmt.q(2 * P.R, 'm') : 'R = ' + Fmt.q(P.R, 'm')) : ''), [{ x: O.x - Rpx * 0.72 - 6, y: O.y + Rpx * 0.72 + 12, align: 'right' }, { x: O.x + Rpx * 0.72 + 6, y: O.y + Rpx * 0.72 + 12, align: 'left' }, { x: O.x, y: O.y + Rpx + 14 }, { x: O.x - Rpx * 0.72 - 6, y: O.y - Rpx * 0.72 - 12, align: 'right' }, { x: O.x + Rpx * 0.72 + 6, y: O.y - Rpx * 0.72 - 12, align: 'left' }, { x: O.x, y: O.y - Rpx - 14 }],
      { key: 'plat', color: '#b9cde0', font: '600 12px ' + Renderer.MONO, anchor: { x: O.x, y: O.y + Rpx }, of: 'scene', lite: null }); }
  ttForce(f, O) { const lab = this.lab, w = lab.world, C = Renderer.C, sc = this.s, on = w.on(f, w.t), done = w.t >= f.at + f.dur - 1e-12, sel = lab.sel === f.id;
    const A = this.P(V.polar(f.pos, f.r)), u = V.polar(f.pos + f.dir), len = Math.max(14, f.F * Math.cos(Angle.rad(f.tilt || 0)) * lab.k.F * sc), tip = { x: A.x + u.x * len, y: A.y - u.y * len }, alpha = on ? 1 : done ? 0.3 : 0.45, lb = lab.labels.get(f.id), vals = this.values;
    if (!lab.vis('vectors') || !lab.show.forces) { this.hit(f.id, { seg: [A, tip], r: 8 }); return; }
    // r⃗ from the axle, and with Lever arms on (or the force picked), the lever arm r⊥ and the angle θ
    if (sel || lab.show.arms || (lab.show.cross && (!Setup.part(lab.setup, lab.sel) && w.forces[0] === f))) { this.arrow(O, A, 'rgba(232,220,192,0.8)', { width: 1.6, head: 8, hw: 4 }); this.label(Renderer.sym('r', lb.sub, { vec: true, roman: true }), [{ x: (O.x + A.x) / 2 + 10, y: (O.y + A.y) / 2, align: 'left' }, { x: (O.x + A.x) / 2 - 10, y: (O.y + A.y) / 2, align: 'right' }], { key: 'r' + f.id, color: C.arm, anchor: V.mul(V.add(O, A), 0.5) });
      const foot = V.add(O, V.mul({ x: u.x, y: -u.y }, V.dot(V.sub(O, A), { x: u.x, y: -u.y }))), F = V.add(A, V.sub(foot, A)), arm = V.dist(O, F);
      if (arm > 3 && lab.show.arms) { this.line(A, F, 'rgba(255,179,92,0.55)', 1.2, [4, 4]); this.line(O, F, C.torque, 1.8, [6, 4]); this.label([...Renderer.sym('r', '⊥', { roman: true }), ...(vals ? [Renderer.val(' = ' + Fmt.q(f.r * Math.abs(Math.sin(Angle.rad(f.dir))), 'm'))] : [])], Renderer.around(V.mul(V.add(O, F), 0.5), 14), { key: 'arm' + f.id, color: C.torque, anchor: V.mul(V.add(O, F), 0.5), of: f.id, lite: Renderer.sym('r', '⊥', { roman: true }) }); }
      if (sel) { const g = this.g, a0 = Math.atan2(A.y - O.y, A.x - O.x), a1 = Math.atan2(tip.y - A.y, tip.x - A.x); g.save(); g.strokeStyle = C.gold; g.lineWidth = 1.4; g.setLineDash([]); g.beginPath(); g.arc(A.x, A.y, 20, a0, a1, Angle.wrap(f.dir) > 0); g.stroke();
        g.setLineDash([3, 3]); g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(A.x + Math.cos(a0) * 30, A.y + Math.sin(a0) * 30); g.stroke(); g.restore(); } }
    this.arrow(A, tip, C.force, { width: 4, alpha }); this.circle(A, 3.5, C.force, 'rgba(5,9,14,0.8)', 1);
    this.hit(f.id, { seg: [A, tip], r: 8 });
    const when = on ? '' : done ? ' (stopped)' : ' (from ' + Fmt.time(f.at) + ')';
    this.label([...Renderer.named('F', lb.sub, vals ? Fmt.q(f.F, 'N') : null, { roman: true }), ...(when ? [{ t: when, f: '500 11px ' + Renderer.SANS }] : [])], Renderer.around(tip, 14), { key: 'F' + f.id, color: '#ffc58a', anchor: tip, of: f.id, lite: Renderer.sym('F', lb.sub, { vec: true, roman: true }) });
    if (sel && lab.canDrag(f.id)) { this.handle(tip, f.id, 'tip'); this.handle(A, f.id, 'tail'); } }

  // ================= the ramp, from the side, lanes going back =================
  ramp() { const lab = this.lab, s = lab.setup, w = lab.world, g = this.g, C = Renderer.C, n = Math.max(1, s.parts.length), dl = { x: 22, y: -16 }, back = V.mul(dl, SCENES.ramp.lanes), vals = this.values;
    const T = this.P(w.top), B = this.P(w.bottom), F0 = this.P({ x: w.wall, y: 0 }), land = this.P({ x: -0.5, y: w.H }), base0 = this.P({ x: -0.5, y: 0 }), slabB = this.P({ x: w.wall, y: -0.12 }), slabA = this.P({ x: -0.5, y: -0.12 });
    const poly = (pts, fill, stroke) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; this.lines.push([p.x, p.y, q.x, q.y]); }); } };
    const off = (p, k) => V.add(p, V.mul(dl, k));
    // the floor slab and its top, the ramp's top face (the lanes) and its front
    poly([base0, F0, off(F0, 4), off(base0, 4)], '#27384a', 'rgba(5,9,14,0.6)'); poly([slabA, slabB, F0, base0], '#1c2a38', 'rgba(5,9,14,0.6)');
    poly([land, T, off(T, 4), off(land, 4)], '#3a4f66', 'rgba(5,9,14,0.6)'); poly([T, B, off(B, 4), off(T, 4)], '#40576f', 'rgba(5,9,14,0.6)');
    for (let k = 1; k < 4; k++) this.line(off(T, k), off(B, k), 'rgba(255,255,255,0.07)', 1);
    poly([base0, land, T, B], '#2c3e52', 'rgba(5,9,14,0.7)'); this.line(T, B, '#c9d3dd', 2);
    this.lines.push([base0.x, base0.y, F0.x, F0.y]);
    // the sand pit at the end of the floor (it catches them), the finish line at the foot of the ramp
    { const Q0 = this.P({ x: w.pit0, y: 0 }), Q1 = F0, dz = this.P({ x: w.pit0, y: -0.08 }).y - Q0.y, rim = this.P({ x: w.wall, y: 0.05 });
      poly([Q0, Q1, off(Q1, 4), off(Q0, 4)], C.sand, 'rgba(5,9,14,0.5)'); poly([Q0, Q1, { x: Q1.x, y: Q1.y + dz }, { x: Q0.x, y: Q0.y + dz }], Renderer.shade(C.sand, 0.72), 'rgba(5,9,14,0.5)');
      Renderer.speckle(this.g, (u, v) => V.add(V.add(Q0, V.mul(V.sub(Q1, Q0), u)), V.mul(dl, 4 * v)), 90);
      poly([F0, rim, off(rim, 4), off(F0, 4)], '#6b5a3c', 'rgba(5,9,14,0.6)');
      this.label('sand', [{ x: (Q0.x + Q1.x) / 2, y: Q0.y + dz / 2 + 10 }, { x: (Q0.x + Q1.x) / 2, y: Q0.y + dz + 12 }], { key: 'sand', color: '#d9c08a', font: '500 12px ' + Renderer.SANS, anchor: { x: (Q0.x + Q1.x) / 2, y: Q0.y + 4 } }); }
    for (let k = 0; k < 8; k++) { const a = off(B, k / 2), b = off(B, (k + 1) / 2); this.line(a, b, k % 2 ? '#f4f4f4' : '#22272d', 4); }
    this.hit('scene', { seg: [T, B], r: 10, ramp: true });
    // the objects, back lane first
    const order = w.bodies.slice().sort((a, b) => b.lane - a.lane);
    for (const b of order) this.roller(b, off(this.P(w.centre(b)), b.lane + 0.5));
    // its angle, and the handle that sets it
    const ang = s.ramp.angle; { const r = 46, g2 = this.g; g2.save(); g2.strokeStyle = 'rgba(232,220,192,0.75)'; g2.lineWidth = 1.3; g2.beginPath(); g2.arc(B.x, B.y, r, Math.PI, Math.PI + Angle.rad(ang)); g2.stroke(); g2.restore();
      this.label([...Renderer.sym('θ', ''), ...(vals || lab.vis('angle') ? [Renderer.val(' = ' + Fmt.deg(ang))] : [])], [{ x: B.x - r - 10, y: B.y - 12, align: 'right' }, { x: B.x - r - 8, y: B.y + 14, align: 'right' }], { key: 'theta', color: C.arm, anchor: { x: B.x - r, y: B.y - 8 } }); }
    if (lab.sel === 'scene' && lab.canEdit('ramp.angle')) this.handle(V.at(T, V.unit(V.sub(T, B)), 16), 'scene', 'rampTop');
    this.label('finish', [{ x: B.x + 8, y: B.y + 16, align: 'left' }, { x: B.x - 8, y: B.y + 16, align: 'right' }], { key: 'finish', color: '#aab6c2', font: '500 12px ' + Renderer.SANS, anchor: B, of: 'scene', lite: null }); }
  roller(b, c) { const lab = this.lab, w = lab.world, g = this.g, C = Renderer.C, sc = this.s, R = Math.max(4, b.R * sc), col = Renderer.colour(b.lane), sel = lab.sel === b.id, lb = lab.labels.get(b.id), vals = this.values, onRamp = b.u < w.D - 1e-12;
    // in the sand it sinks in a little as it ploughs to a stop (drawing only: the physics keeps it on the level)
    const sink = w.sunk(b) * 0.22 * R, ground = c.y + R; c = { x: c.x, y: c.y + sink };
    g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 6; g.shadowOffsetX = 2; g.shadowOffsetY = 3; g.translate(c.x, c.y); g.rotate(b.kind === 'block' ? (onRamp ? w.th : 0) : b.phi);
    if (b.kind === 'block') { g.fillStyle = 'rgba(190,225,245,0.85)'; g.beginPath(); g.rect(-R, -R, 2 * R, 2 * R); g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#e8f6ff'; g.lineWidth = 1.2; g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.moveTo(-R * 0.6, -R * 0.2); g.lineTo(-R * 0.1, -R * 0.65); g.stroke(); }
    else if (b.kind === 'hoop') { g.strokeStyle = col; g.lineWidth = Math.max(3, R * 0.22); g.beginPath(); g.arc(0, 0, R - g.lineWidth / 2, 0, 2 * Math.PI); g.stroke(); g.shadowColor = 'transparent'; this.circle({ x: 0, y: -(R - g.lineWidth / 2) }, Math.max(2, R * 0.12), '#fff3cf'); }
    else if (b.kind === 'disk') { const gr = g.createLinearGradient(0, -R, 0, R); gr.addColorStop(0, Renderer.shade(col, 1.25)); gr.addColorStop(1, Renderer.shade(col, 0.8)); this.circle({ x: 0, y: 0 }, R, gr); g.shadowColor = 'transparent'; this.circle({ x: 0, y: 0 }, R, null, 'rgba(5,9,14,0.7)', 1);
      g.strokeStyle = 'rgba(255,243,207,0.85)'; g.lineWidth = Math.max(1.5, R * 0.12); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R * 0.85); g.stroke(); this.circle({ x: 0, y: 0 }, Math.max(1.5, R * 0.14), '#1b2430'); }
    else { const gr = g.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R); gr.addColorStop(0, Renderer.shade(col, b.kind === 'shell' ? 1.55 : 1.4)); gr.addColorStop(1, Renderer.shade(col, b.kind === 'shell' ? 0.85 : 0.6)); this.circle({ x: 0, y: 0 }, R, gr); g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(255,243,207,0.8)'; g.lineWidth = Math.max(1.2, R * 0.08); g.beginPath(); g.ellipse(0, 0, R * 0.35, R * 0.97, 0, 0, 2 * Math.PI); g.stroke();
      if (b.kind === 'shell') { g.setLineDash([3, 3]); g.strokeStyle = 'rgba(15,23,34,0.6)'; g.beginPath(); g.arc(0, 0, R * 0.78, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]); } }
    g.restore();
    if (b.sand) { const k = w.sunk(b), hx = R * (0.6 + 0.35 * k), x0 = c.x + 0.3 * R; g.save(); g.fillStyle = C.sand; g.strokeStyle = 'rgba(5,9,14,0.35)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x0, ground, hx, sink + 1.5 + 2 * k, 0, Math.PI, 2 * Math.PI); g.lineTo(x0 + hx, ground + sink + 1); g.lineTo(x0 - hx, ground + sink + 1); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    if (sel) this.circle(c, R + 4, null, C.gold, 2);
    this.body({ x0: c.x - R, y0: c.y - R, x1: c.x + R, y1: c.y + R }); this.hit(b.id, { x: c.x, y: c.y, r: R + 6 });
    // its velocity, and (picked) the forces on it and its spin
    const dir = onRamp ? w.d : { x: 1, y: 0 }, showNow = !lab.hidden || lab.time === 0;
    if (lab.show.motion && lab.vis('vectors') && showNow && b.v > 1e-6) { const L = b.v * lab.k.v * sc, tip = { x: c.x + dir.x * L, y: c.y - dir.y * L }; this.arrow(c, tip, C.vel, { width: 2.6, head: 9, hw: 4.5 });
      if (sel) this.label(Renderer.named('v', '', vals ? Fmt.q(b.v, 'm/s') : null), Renderer.around(tip, 12), { key: 'v' + b.id, color: C.vel, anchor: tip }); }
    if (sel && lab.show.forces && lab.vis('vectors') && showNow) { const k = 0.45 / (b.m * w.g) * sc;
      for (const f of w.forces(b)) { const contact = V.add(c, V.mul({ x: onRamp ? -w.n.x : 0, y: onRamp ? w.n.y : 1 }, R)), from = f.kind === 'gravity' ? c : contact, tip = { x: from.x + f.F.x * k, y: from.y - f.F.y * k };
        const col = f.kind === 'gravity' ? C.gravity : f.kind === 'normal' ? C.normal : f.kind === 'sand' ? '#e0c07a' : C.friction, sym = f.kind === 'gravity' ? ['F', 'G'] : f.kind === 'normal' ? ['F', 'N'] : f.kind === 'sand' ? ['F', 'sand'] : ['f', f.kind === 'static' ? 's' : 'k'];
        this.arrow(from, tip, col, { width: 3, head: 10, hw: 5 }); this.label(Renderer.named(sym[0], sym[1], vals ? Fmt.q(V.len(f.F), 'N') : null, { roman: true }), Renderer.around(tip, 14), { key: f.kind + b.id, color: col, anchor: tip }); }
      if (b.w > 1e-6) this.label([{ mark: 'in', col: C.spin }, ...Renderer.named('ω', '', vals ? Fmt.q(b.w, 'rad/s') : null)], Renderer.around({ x: c.x, y: c.y - R - 18 }, 6), { key: 'om' + b.id, color: C.spin, anchor: c }); }
    const fin = b.tFinish != null && b.tFinish <= w.t + 1e-9 ? lab.place(b.id) : '';
    this.label(lb.name + (fin ? ' · ' + fin + (vals ? ', ' + Fmt.time(b.tFinish) : '') : ''), [{ x: c.x, y: c.y - R - 14 }, { x: c.x, y: c.y + R + 14 }, { x: c.x + R + 8, y: c.y - R, align: 'left' }, { x: c.x - R - 8, y: c.y - R, align: 'right' }],
      { key: 'n' + b.id, color: Renderer.shade(col, 1.5), font: '600 12px ' + Renderer.MONO, anchor: c, of: b.id, lite: lb.name + (fin ? ' · ' + fin : '') }); }

  // ================= the beam, from the side =================
  beam() { const lab = this.lab, s = lab.setup, w = lab.world, g = this.g, C = Renderer.C, sc = this.s, L = lab.labels, vals = this.values, T = 0.1, showNow = !lab.hidden || lab.time === 0;
    // the floor
    const fy = this.P({ x: 0, y: 0 }).y, f0 = { x: 0, y: fy }, f1 = { x: this.w, y: fy }; g.fillStyle = '#1c2a38'; g.fillRect(0, f0.y, this.w, this.h - f0.y); this.line(f0, f1, '#c9d3dd', 2);
    g.save(); g.strokeStyle = 'rgba(201,211,221,0.25)'; g.lineWidth = 1; g.beginPath(); for (let x = Math.floor(f0.x / 14) * 14; x < this.w; x += 14) { g.moveTo(x, f0.y + 2); g.lineTo(x - 8, f0.y + 10); } g.stroke(); g.restore();
    // supports: a pin (a triangle) and a roller (a triangle on wheels)
    w.supports.forEach((q, i) => { const top = this.P({ x: q.x, y: w.h - T / 2 }), bot = this.P({ x: q.x, y: 0 }), hw = Math.max(10, 0.16 * sc), roller = i === 1 && w.supports.length > 1 && Math.abs(w.supports[1].x - w.supports[0].x) > 1e-9;
      const yb = roller ? bot.y - 9 : bot.y; g.save(); const gr = g.createLinearGradient(bot.x - hw, 0, bot.x + hw, 0); gr.addColorStop(0, '#8fa3b6'); gr.addColorStop(1, '#55687b'); g.fillStyle = gr; g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(bot.x + hw, yb); g.lineTo(bot.x - hw, yb); g.closePath(); g.fill(); g.strokeStyle = 'rgba(5,9,14,0.75)'; g.lineWidth = 1; g.stroke();
      if (roller) for (const k of [-0.5, 0.5]) this.circle({ x: bot.x + k * hw, y: bot.y - 4.5 }, 4.5, '#9fb3c6', 'rgba(5,9,14,0.7)'); g.restore();
      this.body({ x0: bot.x - hw, y0: top.y, x1: bot.x + hw, y1: bot.y }); this.hit(q.id, { seg: [top, bot], r: hw }); if (lab.sel === q.id) this.circle(top, 7, null, C.gold, 2);
      this.label(L.get(q.id).name, [{ x: bot.x, y: bot.y + 14 }, { x: bot.x + hw + 6, y: (top.y + bot.y) / 2, align: 'left' }, { x: bot.x - hw - 6, y: (top.y + bot.y) / 2, align: 'right' }], { key: 'sn' + q.id, color: '#b9cde0', font: '500 12px ' + Renderer.SANS, anchor: bot, of: q.id, lite: null }); });
    // a rope that a force stands for: from the end of the beam to a hook on the wall above the pin, with its angle to the beam
    for (const f of s.parts.filter((p) => p.kind === 'force' && p.rope)) { const A = this.P(w.pos(f.x)), up = Angle.rad(180 - f.dir), H = this.P({ x: 0, y: w.h + f.x * Math.tan(up) }), wall = { x: H.x - 9, y: H.y - 16 };
      g.save(); g.fillStyle = '#33475a'; g.fillRect(wall.x - 8, wall.y, 8, fy - wall.y); g.restore(); this.line(A, H, '#e0c48e', 2.2, [7, 5]);
      this.line({ x: wall.x, y: H.y }, H, '#c9d3dd', 3); this.circle(H, 4.5, '#0f1722', '#c9d3dd', 2.4); this.label('hook', [{ x: H.x + 10, y: H.y - 4, align: 'left' }], { key: 'hook', color: '#c9d3dd', font: '500 12px ' + Renderer.SANS, anchor: H, lite: null });
      this.label('rope', [{ x: H.x + (A.x - H.x) * 0.3 + 12, y: H.y + (A.y - H.y) * 0.3 - 10, align: 'left' }], { key: 'rope', color: '#e0c48e', font: '500 12px ' + Renderer.SANS, anchor: H, lite: null });
      if (Math.abs(w.phi) < 0.02) { const r = 46; g.save(); g.strokeStyle = C.gold; g.lineWidth = 1.5; g.beginPath(); g.arc(A.x, A.y, r, Math.PI, Math.PI + up); g.stroke(); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(A.x - r - 14, A.y); g.stroke(); g.restore();
        this.label(Fmt.deg(180 - f.dir), [{ x: A.x - r - 8, y: A.y - r * 0.27, align: 'right' }], { key: 'ropeAng', color: C.gold, font: '700 13px ' + Renderer.MONO, anchor: { x: A.x - r, y: A.y - 10 }, lite: Fmt.deg(180 - f.dir) }); } }
    // the beam
    const A = w.pos(0), Bp = w.pos(w.L), u = V.unit(V.sub(Bp, A)), nU = V.left(u), corner = (p, k) => this.P(V.add(p, V.mul(nU, k * T / 2)));
    const beamPts = [corner(A, -1), corner(Bp, -1), corner(Bp, 1), corner(A, 1)]; g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
    const gb = g.createLinearGradient(0, beamPts[3].y, 0, beamPts[0].y); gb.addColorStop(0, '#c9a46a'); gb.addColorStop(1, '#8a6a3c'); g.fillStyle = gb; g.beginPath(); beamPts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); g.restore();
    g.strokeStyle = lab.sel === 'scene' ? C.gold : 'rgba(5,9,14,0.7)'; g.lineWidth = lab.sel === 'scene' ? 2 : 1; g.beginPath(); beamPts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke();
    // tick marks every half metre along it, so positions can be read off
    for (let x = 0; x <= w.L + 1e-9; x += 0.5) { const a = this.P(V.add(w.pos(x), V.mul(nU, -T / 2))), b = this.P(V.add(w.pos(x), V.mul(nU, -T / 2 + (Math.abs(x % 1) < 1e-9 ? 0.05 : 0.03)))); this.line(a, b, 'rgba(30,20,8,0.7)', 1); this.lines.pop(); }
    // (level, the beam is a body labels keep off; tilted, its box would cover half the canvas, so its edges count as lines instead)
    if (Math.abs(w.phi) < 0.02) this.body({ x0: Math.min(...beamPts.map((p) => p.x)), y0: Math.min(...beamPts.map((p) => p.y)), x1: Math.max(...beamPts.map((p) => p.x)), y1: Math.max(...beamPts.map((p) => p.y)) });
    else for (let i = 0; i < 4; i++) { const a = beamPts[i], b = beamPts[(i + 1) % 4]; this.lines.push([a.x, a.y, b.x, b.y]); }
    this.hit('scene', { seg: [this.P(A), this.P(Bp)], r: Math.max(8, T * sc / 2 + 3), beam: true });
    this.label('Beam' + (vals ? ' ' + Fmt.q(w.M, 'kg') + ', ' + Fmt.q(w.L, 'm') : ''), [{ x: this.P(A).x - 8, y: this.P(A).y, align: 'right' }, { x: this.P(Bp).x + 8, y: this.P(Bp).y, align: 'left' }, { x: this.P(A).x, y: this.P(A).y + 20, align: 'left' }], { key: 'beamName', color: '#e0c48e', font: '600 12px ' + Renderer.MONO, anchor: this.P(Bp), of: 'scene', lite: null });
    // the loads, sitting on it
    w.loads.forEach((p, i) => { const side = Math.max(0.16, 0.2 * Math.cbrt(p.m / 10)), base = V.add(w.pos(p.x), V.mul(nU, T / 2)), ctr = V.add(base, V.mul(nU, side / 2)), col = Renderer.colour(i + 1);
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => this.P(V.add(ctr, V.add(V.mul(u, a * side / 2), V.mul(nU, b * side / 2)))));
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 6; g.shadowOffsetY = 2; const gr = g.createLinearGradient(0, pts[2].y, 0, pts[0].y); gr.addColorStop(0, Renderer.shade(col, 1.15)); gr.addColorStop(1, Renderer.shade(col, 0.8));
      g.fillStyle = gr; g.beginPath(); pts.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.fill(); g.restore(); g.strokeStyle = lab.sel === p.id ? C.gold : 'rgba(5,9,14,0.7)'; g.lineWidth = lab.sel === p.id ? 2 : 1; g.stroke();
      const c = this.P(ctr), hs = side * sc / 2; this.body({ x0: c.x - hs, y0: c.y - hs, x1: c.x + hs, y1: c.y + hs }); this.hit(p.id, { x: c.x, y: c.y, r: hs + 4 });
      this.label(L.get(p.id).sub + (vals || lab.vis('mass') ? ' ' + Fmt.q(p.m, 'kg') : ''), [{ x: c.x, y: c.y - hs - 11 }, { x: c.x + hs + 6, y: c.y, align: 'left' }, { x: c.x - hs - 6, y: c.y, align: 'right' }], { key: 'm' + p.id, color: Renderer.shade(col, 1.5), font: '600 12px ' + Renderer.MONO, anchor: c }); });
    // the forces on beam + loads
    const all = w.forces(), xp = s.pivot; let kF = lab.k.F * sc;
    const showF = lab.show.forces && lab.vis('vectors');
    for (const f of all) { const mag = V.len(f.F); if (mag < 1e-6 && f.kind !== 'applied') continue; if (!showF) { if (f.kind === 'applied') this.hit(f.id, { x: this.P(w.pos(f.x)).x, y: this.P(w.pos(f.x)).y, r: 10 }); continue; }
      if ((f.kind === 'support' || f.kind === 'floor') && (!showNow || !lab.vis('supports'))) continue;
      const on = this.P(w.pos(f.x)), len = Math.max(12, mag * kF), d = V.mul(V.unit(f.F), 1), dc = { x: d.x, y: -d.y };
      let a, b; if (f.kind === 'support' || f.kind === 'floor') { const touch = f.kind === 'floor' ? on : V.sub(on, V.mul(this.D(nU), T / 2 * sc)); b = touch; a = V.at(touch, dc, -len); }
      else if (f.kind === 'gravity') { const src = f.id === 'beam' ? on : this.P(V.add(V.add(w.pos(f.x), V.mul(nU, T / 2)), V.mul(nU, Math.max(0.16, 0.2 * Math.cbrt(w.loads.find((p) => p.id === f.id).m / 10)) / 2))); a = src; b = V.at(src, dc, len); }
      else { a = on; b = V.at(on, dc, len); }
      const col = f.kind === 'gravity' ? C.gravity : f.kind === 'applied' ? C.force : C.normal, sym = ['F', w.sub(f, L)];
      this.arrow(a, b, col, { width: 3.2, alpha: f.kind === 'applied' || f.kind === 'gravity' ? 1 : 0.95 });
      const tipEnd = f.kind === 'support' || f.kind === 'floor' ? a : b; this.label(Renderer.named(sym[0], sym[1], vals ? Fmt.q(mag, 'N') : null, { roman: true }), Renderer.around(tipEnd, 14), { key: 'f' + f.id, color: col, anchor: tipEnd, of: [f.id === 'beam' || f.kind === 'floor' ? 'scene' : f.id, 'scene'], lite: Renderer.sym(sym[0], sym[1], { vec: true, roman: true }) });
      if (f.kind === 'applied') { this.hit(f.id, { seg: [a, b], r: 8 }); if (lab.sel === f.id && lab.canDrag(f.id) && lab.time === 0) { this.handle(b, f.id, 'tip'); this.handle(a, f.id, 'tail'); } } }
    // the point torques are taken about, and lever arms from it
    const Pp = this.P(w.pos(xp)); if (lab.vis('pivot')) { this.circle(Pp, 6.5, null, Renderer.C.halo, 4); this.circle(Pp, 6.5, null, C.gold, 2); const g2 = this.g; g2.save(); g2.strokeStyle = C.gold; g2.lineWidth = 1.6; g2.beginPath(); g2.moveTo(Pp.x - 4, Pp.y); g2.lineTo(Pp.x + 4, Pp.y); g2.moveTo(Pp.x, Pp.y - 4); g2.lineTo(Pp.x, Pp.y + 4); g2.stroke(); g2.restore();
      this.hit('pivot', { x: Pp.x, y: Pp.y, r: 11 }); this.label([{ t: 'P', f: 'italic 700 14px ' + Renderer.SERIF }, ...(vals ? [Renderer.val(' x = ' + Fmt.q(xp, 'm'))] : [])], [{ x: Pp.x, y: Pp.y + 22 }, { x: Pp.x + 14, y: Pp.y + 18, align: 'left' }, { x: Pp.x - 14, y: Pp.y + 18, align: 'right' }], { key: 'P', color: C.gold, anchor: Pp, of: 'scene', lite: [{ t: 'P', f: 'italic 700 14px ' + Renderer.SERIF }] });
      if (lab.canEdit('pivot')) this.handles.push({ id: 'pivot', role: 'pivot', x: Pp.x, y: Pp.y }); }
    if (lab.show.arms && showF) { const list = w.torques(xp).filter((f) => Math.abs(f.d) > 1e-6 && V.len(f.F) > 1e-6 && (f.kind !== 'support' || showNow)); list.sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
      list.forEach((f, k) => { const y = w.h - T / 2 - 0.09 * (k + 1); if (y < 0.06) return; const a = this.P({ x: xp, y }), b = this.P({ x: f.x, y }), col = 'rgba(232,220,192,0.8)'; this.line(a, b, col, 1.2); this.line({ x: a.x, y: a.y - 4 }, { x: a.x, y: a.y + 4 }, col, 1.2); this.line({ x: b.x, y: b.y - 4 }, { x: b.x, y: b.y + 4 }, col, 1.2);
        if (vals) this.label(Fmt.q(Math.abs(f.d), 'm'), [{ x: (a.x + b.x) / 2, y: a.y - 8 }, { x: (a.x + b.x) / 2, y: a.y + 9 }], { key: 'arm' + f.id, color: C.arm, font: '500 11px ' + Renderer.MONO, anchor: { x: (a.x + b.x) / 2, y: a.y }, of: [f.id === 'beam' ? 'scene' : f.id, 'scene'], lite: null }); }); }
    // beam tilt and spin while it tips
    if (w.pivot && Math.abs(w.phi) > 1e-4 && showNow) { const pc = this.P(w.pos(w.xP)); this.label([...Renderer.sym('θ', ''), ...(vals ? [Renderer.val(' = ' + Fmt.deg(Angle.deg(Math.abs(w.phi)), 1))] : [])], Renderer.around({ x: pc.x, y: pc.y - 30 }, 8), { key: 'tilt', color: C.arm, anchor: { x: pc.x, y: pc.y - 30 } }); } }
  D(d) { return { x: d.x, y: -d.y }; }
}
