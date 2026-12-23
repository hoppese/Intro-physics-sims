// =====================================================================
// Renderer -- the 2D view: the slice (the page, z = sliceZ), back to front.
// Field regions, the cm grid, the ⊙/⊗ marks of the field's out-of-page
// part, the arrow grid, field lines, then the currents and magnets as the
// slice cuts them (a wire across the page is a disc with ⊙ or ⊗; a loop or
// solenoid with its axis in the page shows where its turns pierce the page),
// the Amperian loop, particles and their paths, forces, P and B at P, the
// right-hand-rule aid, the read-out box, and last of all the labels. No
// label is written over another or over the corner controls (the placement
// is the Electrostatics Bench's).
// =====================================================================
class Renderer {
  memory = new Map();
  static C = { text: '#cdd8e3', dim: '#8496a8', gold: '#f0c860', halo: 'rgba(9,14,21,0.92)', grid: 'rgba(255,255,255,0.045)', major: 'rgba(255,255,255,0.09)', axis: 'rgba(255,255,255,0.24)',
    line: 'rgba(150,200,235,0.62)', chev: 'rgba(190,220,245,0.85)', field: '#7fe0c4', copper: '#e0a060', copperLt: '#ffd3a0', cur: '#ffcf8a', mark: '#9cc6ff', force: '#ffd166', torque: '#ff9fd0',
    v: '#f4f7fa', pos: '#ff6b6b', neg: '#5aa0ff', posLt: '#ff9d9d', negLt: '#9dc2ff', north: '#e0525a', south: '#4a80dc', E: '#c9a0ff', amp: '#f0c860', good: '#7fe08a', bad: '#ff8a7a', m: '#ffa95e', probe: '#f4f7fa' };
  static MONO = "'JetBrains Mono', monospace"; static SERIF = "'Source Serif 4', serif"; static SANS = "'Source Sans 3', sans-serif";
  static LABEL = '600 13px ' + Renderer.MONO;
  static sym(letter, sub, o) { o = o || {}; const px = o.px || 15, out = [{ t: letter, f: 'italic 600 ' + px + 'px ' + Renderer.SERIF, vec: !!o.vec, hat: !!o.hat, px }];
    if (sub) out.push({ t: sub, f: (/^[a-z]+$/.test(sub) && sub.length > 1 ? '' : 'italic ') + '600 ' + Math.max(10.5, Math.round(px * 0.7)) + 'px ' + Renderer.SERIF, dy: px * 0.3 }); return out; }
  static val(text) { return { t: text, f: '600 12px ' + Renderer.MONO }; }
  // Σ B∥ Δl, with the ∥ as a small upright subscript (the serif italic has no such glyph)
  static circ(px) { px = px || 13; const it = 'italic 600 ' + px + 'px ' + Renderer.SERIF, up = '600 ' + px + 'px ' + Renderer.SERIF; return [{ t: 'Σ ', f: up }, { t: 'B', f: it }, { par: true, px }, { t: ' Δ', f: up }, { t: 'l', f: it }]; }
  static word(text) { return { t: text, f: '600 12px ' + Renderer.SANS }; }

  draw(g, bench, tool) { const v = bench.view, sc = bench.scene, opts = sc.opts; this.g = g; this.b = bench; this.v = v; this.sc = sc; this.f = bench.field; this.w = v.w; this.h = v.h; this.s = v.scale; this.tool = tool; this.z0 = opts.sliceZ || 0; this.is3 = false;
    this.capBox = null; this.labels = []; this.lines = []; this.seen = new Set(); this.objs = []; this.boxes = [{ x0: 0, y0: 0, x1: Math.max(210, bench.overlay ? bench.overlay.x1 : 0), y1: Math.max(34, bench.overlay ? bench.overlay.y1 : 0) }, { x0: this.w - 132, y0: 0, x1: this.w, y1: 36 }]; this.reserved = 2;
    this.bg(); const sel = bench.selected, F = bench.forces();
    for (const p of sc.parts) if (p.kind === 'uniform' || p.kind === 'efield') this.region(p, sel === p);
    if (opts.axes) this.grid();
    if (opts.marks) this.marks();
    if (opts.grid) this.arrowGrid();
    const heavy = this.heavy(bench); if (opts.lines && heavy.lines) this.fieldLines(heavy.lines);
    for (const p of sc.parts) { const on = sel === p; switch (p.kind) { case 'sol': this.solenoid(p, on); break; case 'magnet': this.magnet(p, on); break; case 'loop': this.loop(p, on); break; case 'seg': this.segment(p, on); break; case 'wire': this.wire(p, on); break; case 'charge': this.moving(p, on); break; default: } }
    const A = sc.amp; if (A) this.amperian(A, sel === A, bench.ampere());
    if (opts.forces) this.forces(F);
    for (const p of sc.particles) this.particle(p, sel === p, F);
    const P = sc.probe; if (P) this.probe(P, sel === P); if (opts.field && P) this.fieldAtP(bench, P);
    if (opts.rhr) this.rhr(bench, F);
    if (sel) this.handles(sel);
    this.badges(); this.readout(bench); this.reserved = this.boxes.length;
    this.placeLabels(); if (opts.axes) this.ticks();
    const live = this.noticeBar(bench); if (sc.isEmpty) this.emptyHint();
    for (const k of this.memory.keys()) if (!this.seen.has(k)) this.memory.delete(k);
    this.g.restore(); return live; }
  bg() { const g = this.g, bg = g.createRadialGradient(this.w / 2, this.h * 0.45, 0, this.w / 2, this.h * 0.45, Math.max(this.w, this.h) * 0.75); bg.addColorStop(0, '#141f2c'); bg.addColorStop(1, '#0a1119');
    g.save(); g.fillStyle = bg; g.fillRect(0, 0, this.w, this.h); g.lineCap = 'round'; g.lineJoin = 'round'; }
  heavy(b) { const o = b.scene.opts, q = b.dragging ? 'lo' : 'hi', key = [b.rev, b.view.key, q, o.lines, o.density, o.sliceZ].join('|'); if (this._hk === key) return this._heavy;
    const out = {}; if (o.lines) { try { out.lines = new FieldLines(b.field, b.scene, b.view.visible, b.view.px, { quality: q }).run().lines; } catch (e) { out.lines = []; } } this._hk = key; this._heavy = out; return out; }

  // ---- helpers ----
  P(p) { return this.v.toCanvas(p); }
  onSlice(z) { return Math.abs((z || 0) - this.z0) < 1e-6; }
  text(str, x, y, o) { const g = this.g; g.font = o.font || Renderer.LABEL; g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle'; g.lineWidth = o.halo || 4; g.strokeStyle = Renderer.C.halo; g.setLineDash([]); g.strokeText(str, x, y); g.fillStyle = o.color || Renderer.C.text; g.fillText(str, x, y); }
  line(a, b) { const g = this.g; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
  keep(c, r) { this.objs.push({ x0: c.x - r, y0: c.y - r, x1: c.x + r, y1: c.y + r, small: true }); }
  arrow(a, b, col, lw, o) { o = o || {}; const g = this.g, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); if (L < 1.5) return; const ux = dx / L, uy = dy / L, hl = Math.min(6 + lw * 2.2, L * 0.55), hw = hl * 0.5, bx = b.x - ux * hl, by = b.y - uy * hl;
    g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw; g.setLineDash(o.dash || []); if (o.glow) { g.shadowColor = col; g.shadowBlur = 9; } g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(bx, by); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(bx - uy * hw, by + ux * hw); g.lineTo(bx + uy * hw, by - ux * hw); g.closePath(); g.fill(); g.restore();
    this.lines.push([a.x, a.y, b.x, b.y]); }
  label(runs, anchor, o) { this.labels.push({ runs, anchor, o: o || {} }); }
  placeLabels() { const order = [...this.labels.filter((L) => L.anchor && !L.o.minor), ...this.labels.filter((L) => L.anchor && L.o.minor), ...this.labels.filter((L) => !L.anchor)];
    for (const L of order) { if (!L.anchor) { this.put(L.runs, L.o.prefer, { ...L.o, optional: true }); continue; } const a = L.anchor, r = L.o.r || 12, c = [{ x: a.x + r + 2, y: a.y - r, align: 'left' }, { x: a.x + r + 2, y: a.y + r, align: 'left' }, { x: a.x - r - 2, y: a.y - r, align: 'right' }, { x: a.x - r - 2, y: a.y + r, align: 'right' }, { x: a.x, y: a.y - r - 10 }, { x: a.x, y: a.y + r + 10 }];
      if (L.o.prefer) c.unshift(...L.o.prefer); this.put(L.runs, c, { ...L.o, anchor: a }); } }
  put(str, cands, o) { const g = this.g, rich = Array.isArray(str); g.font = o.font || Renderer.LABEL; const tw = rich ? this.runsWidth(str) : g.measureText(str).width, th = rich ? 20 : 16, anchor = o.anchor, prev = o.key ? this.memory.get(o.key) : undefined;
    const all = cands.slice();
    if (anchor) for (const r of [26, 40, 56, 76, 100]) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, cx = Math.cos(a), cy = Math.sin(a); all.push({ x: anchor.x + cx * (r + tw / 2 * Math.abs(cx)), y: anchor.y + cy * (r + th / 2 * Math.abs(cy)), far: 30 + r, lead: true }); }
    let best = null, least = Infinity;
    for (let i = 0; i < all.length; i++) { const c = all[i]; let x0 = c.align === 'left' ? c.x : c.align === 'right' ? c.x - tw : c.x - tw / 2;
      const slid = Math.max(4, Math.min(this.w - tw - 4, x0)), slip = Math.abs(slid - x0); x0 = slid; const box = { x0: x0 - 3, y0: c.y - th / 2, x1: x0 + tw + 3, y1: c.y + th / 2, tx: x0 };
      let cost = (c.far || i * 2) + 2 * slip + 200 * (Math.max(0, 2 - box.y0) + Math.max(0, box.y1 - this.h + 2)) - (i === prev ? 6 : 0); if (cost >= least) continue;
      for (const b of this.boxes) { const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) cost += 400 + 40 * ox * oy; } if (cost >= least) continue;
      for (const b of this.objs) { const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) cost += 80 + 4 * ox * oy; } if (cost >= least) continue;
      for (const l of this.lines) { cost += 5 * Renderer.within(l, box.x0, box.y0 + 2, box.x1, box.y1 - 2); if (cost >= least) break; }
      if (cost < least) { least = cost; best = { c, box, i }; } }
    if (!best || (o.optional && least >= 60) || (o.minor && least >= 80)) return;
    if (o.key) { this.memory.set(o.key, best.i); this.seen.add(o.key); }
    const box = best.box; this.boxes.push(box);
    if (best.c.lead) { const g2 = this.g, nx = Math.max(box.x0, Math.min(box.x1, anchor.x)), ny = Math.max(box.y0, Math.min(box.y1, anchor.y)); g2.save(); g2.strokeStyle = o.color || Renderer.C.text; g2.globalAlpha = 0.55; g2.lineWidth = 1; g2.setLineDash([2, 3]); this.line(anchor, { x: nx, y: ny }); g2.restore(); }
    if (rich) this.runs(str, box.tx, best.c.y, o); else this.text(str, box.tx, best.c.y, { ...o, align: 'left' }); }
  runsWidth(runs) { const g = this.g; let w = 0; for (const r of runs) { if (r.mark) { w += 15; continue; } if (r.par) { w += r.px * 0.42; continue; } g.font = r.f; w += g.measureText(r.t).width; } return w; }
  runs(runs, x, y, o) { const g = this.g; g.save(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.setLineDash([]); g.lineJoin = 'round';
    for (const pass of [0, 1]) { let at = x;
      for (const r of runs) { if (r.mark) { if (pass === 1) G3.pageMark(g, at + 7.5, y, 6, o.color || Renderer.C.text, { out: r.mark > 0, back: 'rgba(9,14,21,0.9)' }); at += 15; continue; }
        if (r.par) { const h = r.px * 0.42, y0 = y + r.px * 0.12, x0 = at + r.px * 0.08; g.beginPath(); for (const dx of [0, r.px * 0.17]) { g.moveTo(x0 + dx, y0); g.lineTo(x0 + dx, y0 + h); } if (pass === 0) { g.lineWidth = 3.2; g.strokeStyle = Renderer.C.halo; } else { g.lineWidth = 1.1; g.strokeStyle = o.color || Renderer.C.text; } g.stroke(); at += r.px * 0.42; continue; }
        g.font = r.f; const w = g.measureText(r.t).width, yy = y + (r.dy || 0);
        if (pass === 0) { g.lineWidth = o.halo || 3.5; g.strokeStyle = Renderer.C.halo; g.strokeText(r.t, at, yy); } else { g.fillStyle = o.color || Renderer.C.text; g.fillText(r.t, at, yy); }
        if (r.vec || r.hat) { const ay = y - r.px * 0.7, a0 = at + r.px * 0.1, a1 = at + w + r.px * 0.06; g.beginPath();
          if (r.vec) { g.moveTo(a0, ay); g.lineTo(a1, ay); g.moveTo(a1 - 3.2, ay - 2.4); g.lineTo(a1, ay); g.lineTo(a1 - 3.2, ay + 2.4); } else { const m = (a0 + a1) / 2; g.moveTo(m - 3.6, ay + 1.6); g.lineTo(m, ay - 1.8); g.lineTo(m + 3.6, ay + 1.6); }
          if (pass === 0) { g.lineWidth = 3.6; g.strokeStyle = Renderer.C.halo; } else { g.lineWidth = 1.3; g.strokeStyle = o.color || Renderer.C.text; } g.stroke(); }
        at += w; } }
    g.restore(); }
  static within(l, x0, y0, x1, y1) { const dx = l[2] - l[0], dy = l[3] - l[1]; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, l[0] - x0], [dx, x1 - l[0]], [-dy, l[1] - y0], [dy, y1 - l[1]]]) { if (p === 0) { if (q < 0) return 0; continue; } const r = q / p; if (p < 0) { if (r > t1) return 0; if (r > t0) t0 = r; } else { if (r < t0) return 0; if (r < t1) t1 = r; } }
    return (t1 - t0) * Math.hypot(dx, dy); }
  // a quantity's value in a label, or nothing when values are hidden
  valRun(what, text) { return this.b.shows(what) ? [Renderer.val(' = ' + text)] : []; }
  scaleFor(key, maxMag, len) { this._sc = this._sc || {}; const want = len / (maxMag || 1), cur = this._sc[key]; if (!cur || cur > want * 1.6 || cur < want / 1.6) this._sc[key] = want; return this._sc[key]; }
  // a vector drawn in the page from world point p: the in-page part as an arrow; when it points mostly out of (into) the page, a ⊙ (⊗)
  vec2(p, vec, k, col, lw, o) { o = o || {}; const a = this.P(p), m = V.len(vec), inp = Math.hypot(vec.x, vec.y), b = { x: a.x + vec.x * k, y: a.y - vec.y * k };
    if (m > 0 && inp < 0.2 * m) { const r = o.markR || 8; G3.pageMark(this.g, a.x + (o.markOff || 0), a.y, r, col, { out: (vec.z || 0) > 0, back: 'rgba(9,14,21,0.85)', lw: r / 4 }); this.keep({ x: a.x + (o.markOff || 0), y: a.y }, r + 2); return { tip: { x: a.x + (o.markOff || 0), y: a.y }, mark: true, r }; }
    if (Math.hypot(b.x - a.x, b.y - a.y) < 2) return { tip: a, none: true }; this.arrow(a, b, col, lw, o); return { tip: b }; }

  // ---------------------------------------------------------------- the grid
  gridStep() { const s = this.s / 100; for (const st of [0.5, 1, 2, 5, 10, 20]) if (st * s >= 14) return st; return 50; }
  grid() { const g = this.g, st = this.gridStep(), vis = this.v.visible, C = Renderer.C; g.save(); g.lineWidth = 1;
    for (let k = Math.ceil(vis.x0 * 100 / st); k * st <= vis.x1 * 100; k++) { const x = this.P({ x: k * st / 100, y: 0 }).x; g.strokeStyle = k === 0 ? C.axis : (k * st) % (st * 5) === 0 ? C.major : C.grid; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, this.h); g.stroke(); }
    for (let k = Math.ceil(vis.y0 * 100 / st); k * st <= vis.y1 * 100; k++) { const y = this.P({ x: 0, y: k * st / 100 }).y; g.strokeStyle = k === 0 ? C.axis : (k * st) % (st * 5) === 0 ? C.major : C.grid; g.beginPath(); g.moveTo(0, y); g.lineTo(this.w, y); g.stroke(); }
    g.restore(); }
  ticks() { const g = this.g, st = this.gridStep() * 5 > 25 ? this.gridStep() * 2 : this.gridStep() * 5, vis = this.v.visible, o = this.P({ x: 0, y: 0 }), font = '11px ' + Renderer.MONO; g.save(); g.font = font;
    const free = (b) => !this.boxes.some((q) => q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0) && !this.objs.some((q) => q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0);
    const put = (t, x, y, al) => { const w = g.measureText(t).width, x0 = al === 'right' ? x - w : al === 'center' ? x - w / 2 : x, b = { x0: x0 - 2, y0: y - 7, x1: x0 + w + 2, y1: y + 7 }; if (b.x0 < 2 || b.x1 > this.w - 2 || b.y0 < 2 || b.y1 > this.h - 2 || !free(b)) return; this.boxes.push(b);
      g.textAlign = al; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = Renderer.C.halo; g.strokeText(t, x, y); g.fillStyle = 'rgba(160,178,196,0.85)'; g.fillText(t, x, y); };
    const yAx = Math.max(10, Math.min(this.h - 10, o.y + 10)), xAx = Math.max(4, Math.min(this.w - 30, o.x - 5));
    for (let k = Math.ceil(vis.x0 * 100 / st); k * st <= vis.x1 * 100; k++) if (k) put(Fmt.num(k * st, 1), this.P({ x: k * st / 100, y: 0 }).x, yAx, 'center');
    for (let k = Math.ceil(vis.y0 * 100 / st); k * st <= vis.y1 * 100; k++) if (k) put(Fmt.num(k * st, 1), xAx, this.P({ x: 0, y: k * st / 100 }).y, 'right');
    put('x (cm)', this.w - 8, Math.max(10, Math.min(this.h - 24, o.y - 10)), 'right'); put('y (cm)', Math.max(8, Math.min(this.w - 60, o.x + 8)), 44, 'left'); g.restore(); }

  // ---------------------------------------------------------------- field layers
  // ⊙ / ⊗ where the field points mostly out of / into the page, on a lattice fixed to the bench; brighter where stronger
  marks() { const f = this.f; if (f.empty) return; const sp = 30, vis = this.v.visible, step = sp / this.s, pts = [];
    for (let x = Math.ceil(vis.x0 / step) * step; x <= vis.x1; x += step) for (let y = Math.ceil(vis.y0 / step) * step; y <= vis.y1; y += step) { const B = f.B({ x, y, z: this.z0 }), m = V.len(B), inp = Math.hypot(B.x, B.y); if (!(m > 0) || Math.abs(B.z) < 1.2 * inp) continue; pts.push({ x, y, bz: B.z, m }); }
    if (!pts.length) return; const ms = pts.map((p) => p.m).sort((a, b) => a - b), top = ms[Math.floor(ms.length * 0.85)] || ms[ms.length - 1], lo = top / 40;
    for (const p of pts) { if (p.m < lo) continue; const c = this.P(p); if (this.near(c, 11)) continue; const t = clamp(Math.log(p.m / lo) / Math.log(top / lo), 0, 1); G3.pageMark(this.g, c.x, c.y, 5.5, Renderer.C.mark, { out: p.bz > 0, alpha: 0.4 + 0.4 * t }); } }
  // (is a canvas point on top of a source? marks and arrows keep off them)
  near(c, r) { for (const p of this.sc.parts) { if (p.kind === 'loop' && !this.is3 && Math.abs(p.axis.z) <= 0.98 && c.x > -1) { const k = this.v.scale, u = p.axis, h = Math.hypot(u.x, u.y) || 1, q = this.P(p.pos), e = { x: -u.y / h * p.R * k, y: -u.x / h * p.R * k }; for (const sg of [1, -1]) if (Math.hypot(q.x + sg * e.x - c.x, q.y + sg * e.y - c.y) < r + 9) return true; }
      if (p.kind === 'wire' || p.kind === 'charge') { const q = this.cross(p); if (q && Math.hypot(q.x - c.x, q.y - c.y) < r + 6) return true; } if (p.kind === 'particle' || p.kind === 'probe') { const q = this.P(this.b.livePos(p)); if (Math.hypot(q.x - c.x, q.y - c.y) < r + 6) return true; } } return false; }
  // where a wire (or a moving charge's line) crosses the slice, when it runs across the page
  cross(p) { const d = p.axis; if (Math.abs(d.z) < 0.98) return null; const t = (this.z0 - (p.z || 0)) / d.z; return this.P({ x: p.x + d.x * t, y: p.y + d.y * t }); }
  arrowGrid() { const g = this.g, f = this.f, sp = 34, cols = Math.floor(this.w / sp), rows = Math.floor(this.h / sp), ox = (this.w - (cols - 1) * sp) / 2, oy = (this.h - (rows - 1) * sp) / 2, pts = []; if (f.empty) return;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const c = { x: ox + i * sp, y: oy + j * sp }; if (this.near(c, 8)) continue; const w = this.v.toWorld(c.x, c.y), B = f.B({ x: w.x, y: w.y, z: this.z0 }), m = V.len(B); if (isFinite(m) && m > 0) pts.push({ c, B, m }); }
    if (!pts.length) return; const ms = pts.map((p) => p.m).sort((a, b) => a - b), top = ms[Math.floor(ms.length * 0.9)] || ms[ms.length - 1], lo = top / 60;
    for (const p of pts) { const t = clamp(Math.log(p.m / lo) / Math.log(top / lo), 0, 1), inp = Math.hypot(p.B.x, p.B.y);
      if (inp < 0.35 * p.m) { G3.pageMark(g, p.c.x, p.c.y, 5.5, '#bfe3ff', { out: p.B.z > 0, alpha: 0.4 + 0.55 * t }); continue; }
      const L = (6 + 20 * t) * inp / p.m, u = { x: p.B.x / inp, y: -p.B.y / inp }, a = { x: p.c.x - u.x * L / 2, y: p.c.y - u.y * L / 2 }, b = { x: p.c.x + u.x * L / 2, y: p.c.y + u.y * L / 2 };
      g.save(); g.globalAlpha = 0.35 + 0.6 * t; g.strokeStyle = '#bfe3ff'; g.fillStyle = '#bfe3ff'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - u.x * 5 - u.y * 2.6, b.y - u.y * 5 + u.x * 2.6); g.lineTo(b.x - u.x * 5 + u.y * 2.6, b.y - u.y * 5 - u.x * 2.6); g.closePath(); g.fill(); g.restore(); } }
  fieldLines(lines) { const g = this.g, SP = 110, path = [], chev = [], ends = [];
    lines.forEach((ln, li) => { const pts = ln.pts, n = pts.length / 2; if (n < 2) return; const cp = []; for (let i = 0; i < n; i++) cp.push(this.P({ x: pts[2 * i], y: pts[2 * i + 1] })); path.push(cp);
      const cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(cp[i].x - cp[i - 1].x, cp[i].y - cp[i - 1].y)); const tot = cum[n - 1];
      if (ln.start.type === 'page') ends.push({ c: cp[0], out: ln.start.bz < 0 }); if (ln.end.type === 'page') ends.push({ c: cp[n - 1], out: ln.end.bz > 0 }); if (tot < 18) return;
      const at = (s) => { let i = 1; while (i < n - 1 && cum[i] < s) i++; const seg = (cum[i] - cum[i - 1]) || 1e-9, u = (s - cum[i - 1]) / seg, dx = cp[i].x - cp[i - 1].x, dy = cp[i].y - cp[i - 1].y, dl = Math.hypot(dx, dy) || 1e-9; return { x: cp[i - 1].x + dx * u, y: cp[i - 1].y + dy * u, dx: dx / dl, dy: dy / dl }; };
      let placed = 0; for (let s = ((li * 0.618034) % 1) * SP + 16; s < tot - 16; s += SP) { chev.push(at(s)); placed++; } if (!placed) chev.push(at(tot * 0.5)); });
    g.save(); g.strokeStyle = Renderer.C.line; g.lineWidth = 1.15; g.beginPath(); for (const cp of path) { g.moveTo(cp[0].x, cp[0].y); for (let i = 1; i < cp.length; i++) g.lineTo(cp[i].x, cp[i].y); } g.stroke();
    g.strokeStyle = Renderer.C.chev; g.lineWidth = 1.3; g.beginPath(); for (const c of chev) { const l = 5.5; g.moveTo(c.x - c.dx * l + c.dy * l * 0.6, c.y - c.dy * l - c.dx * l * 0.6); g.lineTo(c.x, c.y); g.lineTo(c.x - c.dx * l - c.dy * l * 0.6, c.y - c.dy * l + c.dx * l * 0.6); } g.stroke(); g.restore();
    // a line that turns out of the page ends with the mark of where it goes
    for (const e of ends) G3.pageMark(g, e.c.x, e.c.y, 5.5, Renderer.C.chev, { out: e.out, back: 'rgba(12,20,30,0.9)' }); }

  // ---------------------------------------------------------------- things on the bench
  region(p, sel) { if (!p.region) return; const g = this.g, a = this.P({ x: p.x - p.w / 2, y: p.y + p.h / 2 }), b = this.P({ x: p.x + p.w / 2, y: p.y - p.h / 2 }), isB = p.kind === 'uniform';
    g.save(); g.fillStyle = isB ? 'rgba(110,160,230,0.07)' : 'rgba(190,140,255,0.06)'; g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); g.strokeStyle = sel ? '#f0c860' : isB ? 'rgba(140,185,240,0.55)' : 'rgba(200,160,255,0.5)'; g.lineWidth = sel ? 2 : 1.2; g.setLineDash([6, 4]); g.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y); g.restore();
    // E between plates: + on the side E points away from, − on the side it points toward
    if (!isB && Math.abs(p.axis.z) < 0.5) { const u = p.axis, hw = Math.abs(u.x) > Math.abs(u.y), plates = hw ? [[p.x - Math.sign(u.x) * p.w / 2, 1], [p.x + Math.sign(u.x) * p.w / 2, -1]] : [[p.y - Math.sign(u.y) * p.h / 2, 1], [p.y + Math.sign(u.y) * p.h / 2, -1]];
      for (const [c, s] of plates) { const A = hw ? this.P({ x: c, y: p.y - p.h / 2 }) : this.P({ x: p.x - p.w / 2, y: c }), B = hw ? this.P({ x: c, y: p.y + p.h / 2 }) : this.P({ x: p.x + p.w / 2, y: c }), col = s > 0 ? Renderer.C.pos : Renderer.C.neg;
        g.save(); g.strokeStyle = col; g.lineWidth = 4; this.line(A, B); g.strokeStyle = '#fff'; g.lineWidth = 1.3; const n = Math.max(2, Math.floor(Math.hypot(B.x - A.x, B.y - A.y) / 26)); g.beginPath();
        for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, q = { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t }; g.moveTo(q.x - 2.5, q.y); g.lineTo(q.x + 2.5, q.y); if (s > 0) { g.moveTo(q.x, q.y - 2.5); g.lineTo(q.x, q.y + 2.5); } } g.stroke(); g.restore(); this.lines.push([A.x, A.y, B.x, B.y]); } } }
  // a wire drawn in cross-section: the copper disc with the current's ⊙ or ⊗ inside
  // (I = 0: the plain wire, with no mark)
  disc(c, out, sel, r, on) { const g = this.g; r = r || 11; g.save(); if (sel) { g.beginPath(); g.arc(c.x, c.y, r + 4.5, 0, 2 * Math.PI); g.strokeStyle = 'rgba(240,200,96,0.9)'; g.lineWidth = 2; g.stroke(); }
    const gr = g.createRadialGradient(c.x - r * 0.35, c.y - r * 0.4, 1, c.x, c.y, r); gr.addColorStop(0, '#ffd9a8'); gr.addColorStop(1, '#b8692c'); g.fillStyle = gr; g.beginPath(); g.arc(c.x, c.y, r, 0, 2 * Math.PI); g.fill(); g.strokeStyle = 'rgba(30,16,6,0.9)'; g.lineWidth = 1.2; g.stroke(); g.restore();
    if (on !== false) G3.pageMark(g, c.x, c.y, r * 0.88, '#2a1405', { out, lw: r * 0.2 }); this.keep(c, r + 2); }
  // a wire seen along its length in the page: copper line with current arrows every ~80 px
  wireLine(A, B, I, sel, o) { o = o || {}; const g = this.g, L = Math.hypot(B.x - A.x, B.y - A.y); if (L < 1) return; g.save(); if (o.off) g.globalAlpha = 0.5; g.lineCap = 'round';
    g.strokeStyle = sel ? '#f0c860' : 'rgba(30,16,6,0.9)'; g.lineWidth = 7; if (o.off) g.setLineDash([7, 5]); this.line(A, B); g.strokeStyle = Renderer.C.copper; g.lineWidth = 4.5; this.line(A, B); g.setLineDash([]);
    const ux = (B.x - A.x) / L * Math.sign(I || 1), uy = (B.y - A.y) / L * Math.sign(I || 1), n = Math.max(1, Math.floor(L / 80)); g.fillStyle = '#fff3e0';
    if (I) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, c = { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t }; g.beginPath(); g.moveTo(c.x + ux * 6, c.y + uy * 6); g.lineTo(c.x - ux * 4 - uy * 4.5, c.y - uy * 4 + ux * 4.5); g.lineTo(c.x - ux * 4 + uy * 4.5, c.y - uy * 4 - ux * 4.5); g.closePath(); g.fill(); }
    g.restore(); this.lines.push([A.x, A.y, B.x, B.y]); }
  // the visible piece of an infinite line through p along d (clipped to the view, with room)
  clipLine(p, d) { const vis = this.v.visible, R = Math.hypot(vis.x1 - vis.x0, vis.y1 - vis.y0), c = { x: (vis.x0 + vis.x1) / 2, y: (vis.y0 + vis.y1) / 2 }, t0 = (c.x - p.x) * d.x + (c.y - p.y) * d.y;
    const n = Math.hypot(d.x, d.y) || 1, k = R / n; return [V.at(p, d, t0 / (n * n) - k), V.at(p, d, t0 / (n * n) + k)]; }
  curLabel(p, I, anchor, o) { const nm = p.kind === 'wire' ? Renderer.sym('I', Scene.num(p), { px: 14 }) : [Renderer.word(this.sc.label(p))];
    this.label([...nm, ...(this.b.values ? [Renderer.val((p.kind === 'wire' ? ' = ' : '  ') + (p.N > 1 ? p.N + ' × ' : '') + Fmt.num(I, 2) + ' A')] : []), ...(o && o.dir ? [{ t: o.dir, f: '600 11px ' + Renderer.SANS }] : [])], anchor, { r: (o && o.r) || 12, key: 'cur' + p.id, color: Renderer.C.copperLt }); }
  wire(p, sel) { const d = p.axis, c = this.cross(p);
    if (c) { this.disc(c, p.I * d.z > 0, sel, 11, p.I !== 0); this.curLabel(p, p.I, c, { r: 13 }); return; }
    const [a, b] = this.clipLine(p.pos, d), A = this.P(a), B = this.P(b), off = !this.onSlice(p.z) || Math.abs(d.z) > 1e-6; this.wireLine(A, B, p.I, sel, { off });
    const anc = this.P(p.pos); this.objs.push({ x0: anc.x - 5, y0: anc.y - 5, x1: anc.x + 5, y1: anc.y + 5 }); this.curLabel(p, p.I, anc); }
  segment(p, sel) { const A = this.P(p.A), B = this.P(p.B), off = !this.onSlice(p.az) || !this.onSlice(p.bz); this.wireLine(A, B, p.I, sel, { off });
    for (const [c, nm] of [[A, 'A'], [B, 'B']]) { const g = this.g; g.save(); g.fillStyle = '#b8692c'; g.strokeStyle = 'rgba(30,16,6,0.9)'; g.beginPath(); g.arc(c.x, c.y, 4.5, 0, 2 * Math.PI); g.fill(); g.stroke(); g.restore(); this.keep(c, 6); this.label([{ t: nm, f: 'italic 600 13px ' + Renderer.SERIF }], c, { r: 7, key: 'sg' + nm + p.id, color: Renderer.C.copperLt }); }
    this.curLabel(p, p.I, { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }); }
  // a ring (loop, or one end of a coil) as the page sees it: its outline, with ⊙ / ⊗ where it pierces the slice
  ringPts(c, u, R, n) { const [e1, e2] = V.basis(u), out = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI; out.push(V.add(c, V.add(V.mul(e1, R * Math.cos(t)), V.mul(e2, R * Math.sin(t))))); } return out; }
  loop(p, sel) { const g = this.g, u = p.axis, I = p.I, pts = p.shape === 'square' ? [...p.corners, p.corners[0]] : this.ringPts(p.pos, u, p.R, 96), C = this.P(p.pos);
    // the outline: the part above the slice solid, below it faint
    g.save(); g.lineCap = 'round'; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], up = (a.z + b.z) / 2 >= this.z0 - 1e-9, A = this.P(a), B = this.P(b); g.strokeStyle = sel ? '#f0c860' : Renderer.C.copper; g.globalAlpha = Math.abs(u.z) > 0.98 ? 1 : up ? 0.75 : 0.3; g.lineWidth = Math.abs(u.z) > 0.98 ? 4 : 2.2; this.line(A, B); } g.restore();
    if (Math.abs(u.z) > 0.98) { // lying in the page: arrows show which way the current goes round
      const n = I ? 6 : 0, sense = Math.sign(I * u.z); for (let i = 0; i < n; i++) { const t = (i + 0.25) / n * 2 * Math.PI, q = this.P(p.shape === 'square' ? V.at(pts[Math.floor(i * 4 / n)], V.sub(pts[Math.floor(i * 4 / n) + 1], pts[Math.floor(i * 4 / n)]), 0.5) : V.add(p.pos, { x: p.R * Math.cos(t), y: p.R * Math.sin(t), z: 0 })), tg = p.shape === 'square' ? (() => { const k = Math.floor(i * 4 / n), d = V.unit(V.sub(pts[k + 1], pts[k])); return { x: d.x * Math.sign(I), y: d.y * Math.sign(I) }; })() : { x: -Math.sin(t) * sense, y: Math.cos(t) * sense };
        g.save(); g.fillStyle = '#fff3e0'; g.beginPath(); g.moveTo(q.x + tg.x * 6, q.y - tg.y * 6); g.lineTo(q.x - tg.x * 4 + tg.y * 4.5, q.y + tg.y * 4 + tg.x * 4.5); g.lineTo(q.x - tg.x * 4 - tg.y * 4.5, q.y + tg.y * 4 - tg.x * 4.5); g.closePath(); g.fill(); g.restore(); }
      this.objs.push({ x0: C.x - p.R * this.s, y0: C.y - p.R * this.s, x1: C.x + p.R * this.s, y1: C.y + p.R * this.s, ring: true }); }
    else for (const x of this.pierce(pts, I || 1)) this.disc(this.P(x.X), x.out, sel, 10, I !== 0);
    for (let i = 0; i + 1 < pts.length; i += 4) { const A = this.P(pts[i]), B = this.P(pts[Math.min(pts.length - 1, i + 4)]); this.lines.push([A.x, A.y, B.x, B.y]); }
    const top = pts.reduce((a, q) => (this.P(q).y < this.P(a).y ? q : a), pts[0]); this.curLabel(p, I, this.P(top), { r: Math.abs(u.z) > 0.98 ? 10 : 13 }); if (p.v > 0) this.moveLoop(p); }
  // a loop that is moving: its velocity, and the way the induced current runs (green, dashed: it is not the loop's own current I)
  moveLoop(p) { const x = this.b.forces().loops.find((q) => q.id === p.id), C = Renderer.C; if (!x) return; const r = this.vec2(p.pos, p.vel, 46 / p.v, C.v, 2); if (!r.none) this.label(Renderer.sym('v', '', { vec: true, px: 14 }), r.tip, { r: 8, key: 'vl' + p.id, color: C.v });
    if (!this.b.shows('emf')) return; const e = x.emf, way = this.emfWay(p, e); this.label([{ t: 'induced ', f: '600 12px ' + Renderer.SANS }, { t: 'I', f: 'italic 600 14px ' + Renderer.SERIF }, { t: e ? ': ' + way : ' = 0', f: '600 12px ' + Renderer.SANS }], this.P(V.at(p.pos, { x: 0, y: -1, z: 0 }, p.R)), { r: 16, key: 'ind' + p.id, color: C.good });
    if (!e) return; const g = this.g, u = p.axis; if (Math.abs(u.z) <= 0.98) return; const ccw = e * u.z > 0, c = this.P(p.pos), R = p.R * this.s * (p.shape === 'square' ? 0.8 : 1) - 13; if (R < 10) return;
    g.save(); g.strokeStyle = C.good; g.fillStyle = C.good; g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); g.arc(c.x, c.y, R, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, q = { x: c.x + R * Math.cos(a), y: c.y - R * Math.sin(a) }, k = ccw ? 1 : -1, t = { x: -Math.sin(a) * k, y: -Math.cos(a) * k }; g.beginPath(); g.moveTo(q.x + t.x * 7, q.y + t.y * 7); g.lineTo(q.x - t.x * 5 - t.y * 5, q.y - t.y * 5 + t.x * 5); g.lineTo(q.x - t.x * 5 + t.y * 5, q.y - t.y * 5 - t.x * 5); g.closePath(); g.fill(); } g.restore(); }
  // which way round an EMF drives the current, in words: seen as the page shows it, or from the tip of the axis when the loop stands on the page
  emfWay(p, e) { return Renderer.emfWay(p, e); }
  static emfWay(p, e) { const z = p.axis.z; return Math.abs(z) > 0.3 ? (e * z > 0 ? 'counterclockwise' : 'clockwise') : (e > 0 ? 'counterclockwise' : 'clockwise') + ' seen from the axis tip'; }
  // where a closed polyline (current along it for I > 0) crosses the slice; out: the current there comes out of the page
  pierce(pts, I) { const out = []; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], da = a.z - this.z0, db = b.z - this.z0; if ((da > 0) === (db > 0) || da === db) continue; const t = da / (da - db); out.push({ X: V.at(a, V.sub(b, a), t), out: (b.z - a.z) * I > 0 }); } return out; }
  solenoid(p, sel) { const g = this.g, u = p.axis, [e1, e2] = V.basis(u), C = this.P(p.pos), hL = p.L / 2;
    if (Math.abs(u.z) > 0.98) { this.loop({ ...p, kind: 'loop', shape: 'circle', N: p.N, axis: u, pos: p.pos, R: p.R, I: p.I, corners: null, id: p.id }, sel); return; }
    // the silhouette: two long sides and the two end rings
    const side = V.unit({ x: -u.y, y: u.x, z: 0 }), ends = [V.at(p.pos, u, -hL), V.at(p.pos, u, hL)];
    g.save(); g.strokeStyle = sel ? '#f0c860' : 'rgba(224,160,96,0.55)'; g.lineWidth = 1.2; g.setLineDash([5, 4]);
    for (const s of [1, -1]) { const A = this.P(V.at(ends[0], side, s * p.R)), B = this.P(V.at(ends[1], side, s * p.R)); this.line(A, B); this.lines.push([A.x, A.y, B.x, B.y]); }
    for (const e of ends) { const pts = this.ringPts(e, u, p.R, 48); g.beginPath(); pts.forEach((q, i) => { const c = this.P(q); if (i) g.lineTo(c.x, c.y); else g.moveTo(c.x, c.y); }); g.stroke(); } g.restore();
    // the turns where the slice cuts them: a row of ⊙ along one wall and ⊗ along the other (spaced ≥ 14 px; each stands for a few turns)
    if (Math.abs(u.z) < 0.05 && Math.abs((p.z || 0) - this.z0) < p.R) { const h = Math.abs((p.z || 0) - this.z0), wy = Math.sqrt(Math.max(0, p.R * p.R - h * h)), Lpx = p.L * this.s, n = Math.max(2, Math.min(p.N, Math.floor(Lpx / 14)));
      for (const sg of [1, -1]) for (let i = 0; i < n; i++) { const t = -hL + (i + 0.5) / n * p.L, X = V.add(V.at(p.pos, u, t), V.mul(side, sg * wy)), c = this.P(X), tang = V.cross(u, V.mul(side, sg)), out = tang.z * p.I > 0;
        if (p.I) G3.pageMark(g, c.x, c.y, 5.5, sel ? '#f0c860' : Renderer.C.copperLt, { out, back: 'rgba(40,22,8,0.95)' }); else { g.save(); g.fillStyle = sel ? '#f0c860' : Renderer.C.copper; g.beginPath(); g.arc(c.x, c.y, 4, 0, 2 * Math.PI); g.fill(); g.restore(); } }
      this.objs.push(...[1, -1].map((sg) => { const A = this.P(V.add(ends[0], V.mul(side, sg * wy))), B = this.P(V.add(ends[1], V.mul(side, sg * wy))); return { x0: Math.min(A.x, B.x) - 7, y0: Math.min(A.y, B.y) - 7, x1: Math.max(A.x, B.x) + 7, y1: Math.max(A.y, B.y) + 7 }; })); }
    const top = this.P(V.at(p.pos, side, p.R)); this.label([Renderer.word(this.sc.label(p)), ...(this.b.values ? [Renderer.val('  N = ' + p.N + ', I = ' + Fmt.num(p.I, 2) + ' A')] : [])], top, { r: 10, key: 'sol' + p.id, color: Renderer.C.copperLt });
    void e1; void e2; void C; }
  magnet(p, sel) { const g = this.g, u = p.axis, C = this.P(p.pos);
    if (p.shape === 'dipole') { const r = Math.max(6, Magnet.CORE * this.s); g.save(); G3.sphere(g, C.x, C.y, r, '#9a8fb0'); g.restore(); if (sel) { g.save(); g.strokeStyle = '#f0c860'; g.lineWidth = 2; g.beginPath(); g.arc(C.x, C.y, r + 4, 0, 2 * Math.PI); g.stroke(); g.restore(); }
      const k = 16 / Math.max(1e-9, Math.hypot(u.x, u.y) > 0.2 ? 1 : 1); if (Math.hypot(u.x, u.y) > 0.2) this.arrow({ x: C.x - u.x * k, y: C.y + u.y * k }, { x: C.x + u.x * k, y: C.y - u.y * k }, Renderer.C.m, 2.4); else G3.pageMark(g, C.x, C.y, 5.5, Renderer.C.m, { out: u.z > 0 });
      this.keep(C, r + 3); this.label(this.tellsM() ? [...Renderer.sym('μ', '', { vec: true, px: 14 }), ...this.valRun('m', Fmt.q(p.m, 'A·m²'))] : [Renderer.word(this.sc.label(p))], C, { r: r + 3, key: 'mag' + p.id, color: Renderer.C.m }); return; }
    if (Math.abs(u.z) > 0.98) { const r = p.R * this.s, out = u.z > 0; g.save(); const gr = g.createRadialGradient(C.x - r * 0.3, C.y - r * 0.3, 1, C.x, C.y, r); gr.addColorStop(0, out ? '#ff9a9a' : '#9ab8ff'); gr.addColorStop(1, out ? '#a83038' : '#2f5aa8'); g.fillStyle = gr; g.beginPath(); g.arc(C.x, C.y, r, 0, 2 * Math.PI); g.fill(); g.strokeStyle = sel ? '#f0c860' : 'rgba(255,255,255,0.7)'; g.lineWidth = sel ? 2 : 1; g.stroke();
      g.fillStyle = '#fff'; g.font = '700 ' + Math.round(clamp(r, 9, 15)) + 'px ' + Renderer.SANS; g.textAlign = 'center'; g.textBaseline = 'middle'; if (r > 8) g.fillText(out ? 'N' : 'S', C.x, C.y + 0.5); g.restore(); this.keep(C, r + 2); }
    else { // the bar as the slice sees it (tilted: shortened), S half blue and N half red
      const hl = p.L / 2, side = V.unit({ x: -u.y, y: u.x, z: 0 }), q = (a, b) => this.P(V.add(V.at(p.pos, u, a * hl), V.mul(side, b * p.R)));
      for (const [a0, a1, col, lt] of [[-1, 0, Renderer.C.south, '#8fb2f0'], [0, 1, Renderer.C.north, '#ff9a9a']]) { const P4 = [q(a0, -1), q(a1, -1), q(a1, 1), q(a0, 1)]; const gr = g.createLinearGradient(P4[0].x, P4[0].y, P4[3].x, P4[3].y); gr.addColorStop(0, col); gr.addColorStop(0.45, lt); gr.addColorStop(1, col);
        g.save(); g.fillStyle = gr; g.beginPath(); P4.forEach((c, i) => (i ? g.lineTo(c.x, c.y) : g.moveTo(c.x, c.y))); g.closePath(); g.fill(); g.restore(); }
      const box = [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)]; g.save(); g.strokeStyle = sel ? '#f0c860' : 'rgba(255,255,255,0.75)'; g.lineWidth = sel ? 2 : 1; g.beginPath(); box.forEach((c, i) => (i ? g.lineTo(c.x, c.y) : g.moveTo(c.x, c.y))); g.closePath(); g.stroke();
      const wpx = 2 * p.R * this.s; if (wpx > 11) { g.fillStyle = '#fff'; g.font = '700 ' + Math.round(clamp(wpx * 0.7, 10, 15)) + 'px ' + Renderer.SANS; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = q(0.55, 0), s = q(-0.55, 0); g.fillText('N', n.x, n.y + 0.5); g.fillText('S', s.x, s.y + 0.5); } g.restore();
      this.objs.push({ x0: Math.min(...box.map((c) => c.x)) - 2, y0: Math.min(...box.map((c) => c.y)) - 2, x1: Math.max(...box.map((c) => c.x)) + 2, y1: Math.max(...box.map((c) => c.y)) + 2 });
      for (let i = 0; i < 4; i++) this.lines.push([box[i].x, box[i].y, box[(i + 1) % 4].x, box[(i + 1) % 4].y]); }
    const top = this.P(V.add(p.pos, { x: 0, y: Math.max(p.R, Math.abs(u.y) * p.L / 2), z: 0 })); this.label([Renderer.word(this.sc.label(p)), ...(this.tellsM() ? this.valRun('m', Fmt.q(p.m, 'A·m²')) : []).map((r) => ({ ...r, t: '  μ' + r.t }))], top, { r: 9, key: 'mag' + p.id, color: '#f0d0d0', prefer: [{ x: top.x, y: top.y - 14 }] }); }
  moving(p, sel) { const g = this.g, c = this.P(p.pos), r = 8, pos = p.q >= 0, off = !this.onSlice(p.z); g.save(); if (off) g.globalAlpha = 0.55; if (sel) { g.beginPath(); g.arc(c.x, c.y, r + 5, 0, 2 * Math.PI); g.strokeStyle = 'rgba(240,200,96,0.9)'; g.lineWidth = 2; g.stroke(); }
    const gr = g.createRadialGradient(c.x - r * 0.35, c.y - r * 0.35, 1, c.x, c.y, r); gr.addColorStop(0, pos ? '#ffb3b3' : '#b8d4ff'); gr.addColorStop(1, pos ? '#d9484f' : '#3d74d6'); g.fillStyle = gr; g.beginPath(); g.arc(c.x, c.y, r, 0, 2 * Math.PI); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.2; g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(c.x - 3.5, c.y); g.lineTo(c.x + 3.5, c.y); if (pos) { g.moveTo(c.x, c.y - 3.5); g.lineTo(c.x, c.y + 3.5); } g.stroke(); g.restore(); this.keep(c, r + 2);
    const vv = this.vec2(p.pos, p.vel, 34 / Math.max(1, p.v), Renderer.C.v, 2, { markR: 7, markOff: 18 }); if (!vv.none) this.label(Renderer.sym('v', '', { vec: true, px: 14 }), vv.tip, { r: 8, key: 'vq' + p.id, color: Renderer.C.v });
    this.label([...Renderer.sym('q', Scene.num(p)), ...(this.b.values ? [Renderer.val(' ' + (p.q >= 0 ? '+' : Fmt.MINUS) + Fmt.num(Math.abs(p.q) * 1e6, 2) + ' µC')] : [])], c, { r: r + 2, key: 'q' + p.id, color: pos ? Renderer.C.posLt : Renderer.C.negLt }); }
  particle(p, sel, F) { const g = this.g, st = this.b.live(p), c = this.P(st.r), col = p.qe > 0 ? (p.sp === 'a' ? '#ffb15a' : '#ff6b6b') : p.qe < 0 ? '#5aa0ff' : '#b8c2cc', r = p.sp === 'e' ? 5 : 6.5;
    if (this.sc.opts.path && st.trail && st.trail.length > 1) { g.save(); g.strokeStyle = col; g.globalAlpha = 0.75; g.lineWidth = 1.8; g.shadowColor = col; g.shadowBlur = 6; g.beginPath(); st.trail.forEach((q, i) => { const k = this.P(q); if (i) g.lineTo(k.x, k.y); else g.moveTo(k.x, k.y); }); g.stroke(); g.restore(); }
    else if (this.sc.opts.path && !this.b.motion) this.ghostPath(p, col);
    if (st.gone) return;
    if (sel) { g.save(); g.beginPath(); g.arc(c.x, c.y, r + 5, 0, 2 * Math.PI); g.strokeStyle = 'rgba(240,200,96,0.9)'; g.lineWidth = 2; g.stroke(); g.restore(); }
    G3.sphere(g, c.x, c.y, r, col, { shadow: false }); g.save(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(c.x - r * 0.45, c.y); g.lineTo(c.x + r * 0.45, c.y); if (p.qe > 0) { g.moveTo(c.x, c.y - r * 0.45); g.lineTo(c.x, c.y + r * 0.45); } g.stroke(); g.restore(); this.keep(c, r + 2);
    const sp = V.len(st.v); if (sp > 0) { const vv = this.vec2(st.r, st.v, 40 / sp, Renderer.C.v, 2, { markR: 7, markOff: 16 }); if (!vv.none) this.label(Renderer.sym('v', '', { vec: true, px: 14 }), vv.tip, { r: 8, key: 'vp' + p.id, color: Renderer.C.v }); }
    this.label([Renderer.word(this.sc.label(p))], c, { r: r + 2, key: 'pn' + p.id, color: col }); }
  // before Run: a faint dashed preview of where the particle will go (the first stretch of its path)
  ghostPath(p, col) { const tr = Renderer.ghost(this.b, p); if (!tr) return; if (!tr || tr.length < 2) return; const g = this.g; g.save(); g.strokeStyle = col; g.globalAlpha = 0.35; g.lineWidth = 1.2; g.setLineDash([3, 5]); g.beginPath(); tr.forEach((q, i) => { const k = this.P(q); if (i) g.lineTo(k.x, k.y); else g.moveTo(k.x, k.y); }); g.stroke(); g.restore(); }
  // the first stretch of a particle's path (about 40 cm or one turn and a bit), worked out once per bench revision
  static ghost(b, p) { const c = b._ghost && b._ghost.rev === b.rev ? b._ghost : (b._ghost = { rev: b.rev }); if (c[p.id]) return c[p.id];
    const m = new Motion({ particles: [p], opts: { rate: 1 } }, b.field), q = m.ps[0]; if (!q) return null; for (let i = 0; i < 300; i++) { m.step(0.04); if (q.gone || q.trail.length > 520) break; } return (c[p.id] = q.trail); }
  amperian(a, sel, R) { const g = this.g, pcs = R.pieces, big = Math.max(1e-30, ...pcs.map((q) => Math.abs(q.Bpar))), C = Renderer.C;
    g.save(); g.lineCap = 'round'; for (const q of pcs) { const A = this.P(q.a), B = this.P(q.b), t = Math.abs(q.Bpar) / big; g.strokeStyle = sel ? '#f0c860' : C.amp; g.globalAlpha = 0.55; g.lineWidth = 1.4; g.setLineDash([6, 4]); this.line(A, B); g.setLineDash([]);
      if (this.sc.opts.field && t > 0.03) { g.globalAlpha = 0.35 + 0.6 * t; g.strokeStyle = q.Bpar > 0 ? C.good : C.bad; g.lineWidth = 1.5 + 3.5 * t; const m = { x: (A.x * 0.8 + B.x * 0.2), y: (A.y * 0.8 + B.y * 0.2) }, n = { x: (A.x * 0.2 + B.x * 0.8), y: (A.y * 0.2 + B.y * 0.8) }; this.line(m, n); } this.lines.push([A.x, A.y, B.x, B.y]); this.objs.push({ x0: Math.min(A.x, B.x) - 3, y0: Math.min(A.y, B.y) - 3, x1: Math.max(A.x, B.x) + 3, y1: Math.max(A.y, B.y) + 3 }); }
    // which way round: three arrowheads
    g.globalAlpha = 1; g.fillStyle = sel ? '#f0c860' : C.amp; for (const i of [0, 12, 24]) { const q = pcs[i], c = this.P(q.mid), d = { x: q.t.x, y: -q.t.y }, l = Math.hypot(d.x, d.y); if (l < 0.3) continue; const ux = d.x / l, uy = d.y / l; g.beginPath(); g.moveTo(c.x + ux * 7, c.y + uy * 7); g.lineTo(c.x - ux * 4 - uy * 5, c.y - uy * 4 + ux * 5); g.lineTo(c.x - ux * 4 + uy * 5, c.y - uy * 4 - ux * 5); g.closePath(); g.fill(); } g.restore();
    // the currents it encloses: a green ring round each
    for (const m of R.marks) { if (m.sheet) continue; const c = this.P(m.X); g.save(); g.strokeStyle = C.good; g.globalAlpha = 0.85; g.lineWidth = 2; g.beginPath(); g.arc(c.x, c.y, 14, 0, 2 * Math.PI); g.stroke(); g.restore(); }
    const top = pcs.reduce((x, q) => (this.P(q.mid).y < this.P(x.mid).y ? q : x), pcs[0]); const tc = this.P(top.mid);
    this.label([Renderer.word('Amperian loop  '), ...(this.b.shows('circ') ? [...Renderer.circ(13), Renderer.val(' = ' + Fmt.q(R.circ, 'T·m', 1e-15))] : [])], tc, { r: 8, key: 'amp', color: C.amp, prefer: [{ x: tc.x, y: tc.y - 14 }] }); }
  probe(p, sel) { const g = this.g, c = this.P(p), off = !this.onSlice(p.z); g.save(); if (off) g.globalAlpha = 0.6; g.strokeStyle = sel ? '#f0c860' : Renderer.C.probe; g.lineWidth = 1.6; g.beginPath(); g.arc(c.x, c.y, 7, 0, 2 * Math.PI); g.stroke();
    g.beginPath(); g.moveTo(c.x - 11, c.y); g.lineTo(c.x - 3, c.y); g.moveTo(c.x + 3, c.y); g.lineTo(c.x + 11, c.y); g.moveTo(c.x, c.y - 11); g.lineTo(c.x, c.y - 3); g.moveTo(c.x, c.y + 3); g.lineTo(c.x, c.y + 11); g.stroke();
    g.fillStyle = sel ? '#f0c860' : Renderer.C.probe; g.beginPath(); g.arc(c.x, c.y, 1.8, 0, 2 * Math.PI); g.fill(); g.restore(); this.keep(c, 11);
    this.label([...Renderer.sym('P', ''), ...(off ? [{ t: ' (z = ' + Fmt.cm(p.z) + ')', f: '600 11px ' + Renderer.MONO }] : [])], c, { r: 12, key: 'P', color: '#f4f7fa' }); }
  srcCol(p) { switch (p.kind) { case 'wire': case 'seg': case 'loop': case 'sol': return Renderer.C.copperLt; case 'magnet': return '#ffb0b0'; case 'charge': return p.q >= 0 ? Renderer.C.posLt : Renderer.C.negLt; case 'uniform': return '#9cc6ff'; default: return '#cfd8e2'; } }
  fieldAtP(b, P) { const fa = b.fieldAt(P), B = fa.B, parts = fa.parts, m = V.len(B), max = Math.max(1e-30, m, ...parts.map((p) => V.len(p.B))), k = this.scaleFor('B', max, 78), tip = this.sc.opts.tip; let at = P.pos;
    if (parts.length > 1) for (const part of parts) { const pm = V.len(part.B); if (pm * k < 2) continue; const src = this.sc.get(part.id), col = this.srcCol(src), r = this.vec2(tip ? at : P.pos, part.B, k, col, 1.7, { alpha: 0.9, markR: 6.5, markOff: 0 });
      if (!r.none && !r.mark) this.label(Renderer.sym('B', this.sc.sub(src), { vec: true, px: 14 }), r.tip, { r: 8, key: 'B' + part.id, color: col }); if (tip && !r.mark) at = { x: at.x + part.B.x * k / this.s, y: at.y + part.B.y * k / this.s, z: at.z }; }
    const r = m * k >= 2 ? this.vec2(P.pos, B, k, Renderer.C.field, 3, { glow: true, markR: 8, markOff: 0 }) : { tip: this.P(P), none: true }, dirw = m > 0 && Math.hypot(B.x, B.y) < 0.2 * m ? (B.z > 0 ? ' (out of page)' : ' (into page)') : '';
    this.label([...Renderer.sym('B', '', { vec: true, px: 15 }), ...(b.shows('B') ? [Renderer.val(' = ' + Fmt.B(m, fa.zero ? Infinity : 1e-12))] : []), ...(dirw ? [{ t: dirw, f: '600 11px ' + Renderer.SANS }] : [])], r.tip, { r: r.mark ? 10 : 9, key: 'Bnet', color: Renderer.C.field }); }
  // forces: on particles (q v × B + qE), segments (I L × B), long wires (per metre), coils (each side and the torque), magnets (torque)
  forces(F) { const all = [...F.particles.map((x) => V.len(x.F))], k = this.scaleFor('Fp', Math.max(1e-30, ...all), 60);
    for (const x of F.particles) { const p = this.sc.get(x.id), st = this.b.live(p); if (st.gone) continue; const r = this.vec2(st.r, x.F, k, Renderer.C.force, 2.6, { markR: 7, markOff: -16 }); if (!r.none) this.label([...Renderer.sym('F', '', { vec: true, px: 14 }), ...this.valRun('F', Fmt.q(V.len(x.F), 'N', 1e-40))], r.tip, { r: 8, key: 'Fp' + x.id, color: Renderer.C.force }); }
    const segs = [...F.segs.map((x) => V.len(x.F)), ...F.loops.flatMap((l) => l.sides.map((s) => V.len(s.F)))], ks = this.scaleFor('Fs', Math.max(1e-30, ...segs), 60);
    for (const x of F.segs) { const p = this.sc.get(x.id), r = this.vec2(p.pos, x.F, ks, Renderer.C.force, 2.8, { glow: true, markR: 8, markOff: 18 }); if (!r.none) this.label([...Renderer.sym('F', '', { vec: true, px: 14 }), ...this.valRun('F', Fmt.q(V.len(x.F), 'N', 1e-30))], r.tip, { r: 8, key: 'Fs' + x.id, color: Renderer.C.force }); }
    const kw = this.scaleFor('Fw', Math.max(1e-30, ...F.wires.map((x) => V.len(x.perL))), 50);
    for (const x of F.wires) { const p = this.sc.get(x.id), at = this.cross(p) ? this.v.toWorld(this.cross(p).x, this.cross(p).y) : p.pos; if (V.len(x.perL) < 1e-30) continue; const r = this.vec2({ ...at, z: this.z0 }, x.perL, kw, Renderer.C.force, 2.4, { markR: 7, markOff: 18 }); if (!r.none) this.label([...Renderer.sym('F', '', { vec: true, px: 14 }), { t: '/L', f: 'italic 600 13px ' + Renderer.SERIF }, ...this.valRun('F', Fmt.q(V.len(x.perL), 'N/m', 1e-30))], r.tip, { r: 8, key: 'Fw' + x.id, color: Renderer.C.force }); }
    for (const x of F.loops) { for (const s of x.sides) { if (V.len(s.F) * ks < 3) continue; this.vec2(s.mid, s.F, ks, Renderer.C.force, 2.2, { markR: 6, markOff: 0 }); }
      const p = this.sc.get(x.id); this.moment2(p, x); if (V.len(x.tau) > 1e-12) this.torque2(p.pos, x.tau, 'loop' + x.id); }
    for (const x of F.dipoles) { const p = this.sc.get(x.id); if (V.len(x.tau) > 1e-12) this.torque2(p.pos, x.tau, 'mag' + x.id); } }
  // a coil's magnetic moment in the 2D view, once there is a field to turn it (not when a task hides it, or before its stage)
  tellsM() { const t = this.b.task; return this.b.has('row.m') && !(t.on && t.hide.has('m')); }
  moment2(p, x) { const m = V.len(x.m); if (!(m > 0) || !this.b.scene.sources.some((q) => q !== p) || !this.tellsM()) return; const r = this.vec2(p.pos, x.m, 62 / m, Renderer.C.m, 2.4, { markOff: 0 }); if (!r.none) this.label([...Renderer.sym('μ', '', { vec: true, px: 14 }), ...this.valRun('m', Fmt.q(m, 'A·m²'))], r.tip, { r: 9, key: 'mu' + p.id, color: Renderer.C.m }); }
  // the way a vector points, said in words (after its value): out of, into or in the page
  static way(v) { const m = V.len(v), z = (v.z || 0) / (m || 1); return !(m > 0) ? '' : z > 0.98 ? ' (out of the page)' : z < -0.98 ? ' (into the page)' : Math.abs(z) < 0.02 ? ' (in the page)' : z > 0 ? ' (partly out of the page)' : ' (partly into the page)'; }
  wayRun(v) { return this.w < 420 ? [] : [{ t: Renderer.way(v), f: '600 11px ' + Renderer.SANS }]; }
  // a torque in the 2D view: a curled arrow round the centre (counter-clockwise for τ out of the page), and the label
  torque2(c3, tau, key) { const g = this.g, c = this.P(c3), m = V.len(tau), R = 26; if (Math.abs(tau.z) > 0.3 * m) { const ccw = tau.z > 0, a0 = ccw ? -0.6 : 0.6 + Math.PI, a1 = ccw ? 0.6 + Math.PI : -0.6; g.save(); g.strokeStyle = Renderer.C.torque; g.lineWidth = 2.2; g.beginPath(); g.arc(c.x, c.y, R, -a0, -a1, ccw); g.stroke();
      const ea = -a1, ex = c.x + R * Math.cos(ea), ey = c.y + R * Math.sin(ea), tx = (ccw ? 1 : -1) * Math.sin(ea), ty = -(ccw ? 1 : -1) * Math.cos(ea); g.fillStyle = Renderer.C.torque; g.beginPath(); g.moveTo(ex + tx * 7, ey + ty * 7); g.lineTo(ex - ty * 4.5, ey + tx * 4.5); g.lineTo(ex + ty * 4.5, ey - tx * 4.5); g.closePath(); g.fill(); g.restore();
      }
    else this.vec2(c3, tau, 50 / m, Renderer.C.torque, 2.4);
    this.label([...Renderer.sym('τ', '', { vec: true, px: 15 }), ...this.valRun('tau', Fmt.q(m, 'N·m', 1e-30)), ...(Math.abs(tau.z) > 0.98 * m ? [{ t: ' ', f: '600 11px ' + Renderer.SANS }, { mark: tau.z > 0 ? 1 : -1 }, { t: tau.z > 0 ? ' out of the page' : ' into the page', f: '600 11px ' + Renderer.SANS }] : [])], { x: c.x, y: c.y - R }, { r: 8, key: 'tau' + key, color: Renderer.C.torque }); }
  // the right-hand rule for the selected part (or the first that has one): see RHR.of
  rhr(b, F) { const it = RHR.of(b, F); if (!it) return; const g = this.g, C = Renderer.C;
    if (it.kind === 'curl') { // thumb along I: the field curls round the wire
      const c = it.at, d = it.dir; if (Math.abs(d.z) > 0.9) { const k = this.P(c), R = 26, ccw = d.z * it.sign > 0; g.save(); g.strokeStyle = C.field; g.lineWidth = 2.2; g.setLineDash([]); g.beginPath(); g.arc(k.x, k.y, R, 0.3, 2 * Math.PI - 0.6, false); g.stroke();
          const ea = ccw ? 0.3 : 2 * Math.PI - 0.6, ex = k.x + R * Math.cos(ea), ey = k.y + R * Math.sin(ea), s = ccw ? -1 : 1, tx = s * Math.sin(ea) * -1, ty = s * Math.cos(ea); g.fillStyle = C.field; g.beginPath(); g.moveTo(ex + tx * 8, ey + ty * 8); g.lineTo(ex - ty * 5, ey + tx * 5); g.lineTo(ex + ty * 5, ey - tx * 5); g.closePath(); g.fill(); g.restore(); }
      else { const k = this.P(c), side = { x: -d.y, y: d.x }, l = Math.hypot(side.x, side.y) || 1, n = { x: side.x / l, y: -side.y / l }, R = 24; // seen side-on: ⊙ on one side, ⊗ on the other
        const out = V.cross(d, { x: side.x / l, y: side.y / l, z: 0 }).z * it.sign > 0; G3.pageMark(g, k.x + n.x * R, k.y + n.y * R, 7, C.field, { out, back: 'rgba(9,14,21,0.9)' }); G3.pageMark(g, k.x - n.x * R, k.y - n.y * R, 7, C.field, { out: !out, back: 'rgba(9,14,21,0.9)' }); this.keep({ x: k.x + n.x * R, y: k.y + n.y * R }, 9); this.keep({ x: k.x - n.x * R, y: k.y - n.y * R }, 9); } }
    else if (it.kind === 'cross') { const o = it.at, a = it.a, bb = it.b; if (Math.abs(a.z || 0) < 0.3 * V.len(a) && Math.abs(bb.z || 0) < 0.3 * V.len(bb)) { const k = this.P(o), ta = Math.atan2(-a.y, a.x), tb = Math.atan2(-bb.y, bb.x); let d = tb - ta; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const R = 22;
        g.save(); g.strokeStyle = C.gold; g.lineWidth = 2; g.beginPath(); g.arc(k.x, k.y, R, ta, ta + d * 0.85, d < 0); g.stroke(); const ea = ta + d * 0.85, ex = k.x + R * Math.cos(ea), ey = k.y + R * Math.sin(ea), sg = Math.sign(d), tx = -Math.sin(ea) * sg, ty = Math.cos(ea) * sg; g.fillStyle = C.gold; g.beginPath(); g.moveTo(ex + tx * 7, ey + ty * 7); g.lineTo(ex - ty * 4.5, ey + tx * 4.5); g.lineTo(ex + ty * 4.5, ey - tx * 4.5); g.closePath(); g.fill(); g.restore(); } }
    this.rhrCaption(it); }
  // (on a small canvas the words would cover the picture: they are left to the Info panel there)
  rhrCaption(it) { if (this.w < 420 || this.h < 300) return; const g = this.g, lines = it.words, w = Math.min(this.w - 20, Math.max(...lines.map((l) => this.runsWidth(l))) + 18), h = lines.length * 18 + 10, x = 10, y = this.h - h - 10;
    g.save(); g.fillStyle = 'rgba(15,23,34,0.86)'; g.strokeStyle = 'rgba(240,200,96,0.35)'; g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, 7); else g.rect(x, y, w, h); g.fill(); g.stroke(); g.restore();
    lines.forEach((l, i) => this.runs(l, x + 9, y + 5 + 9 + i * 18, { color: '#f3e3b3', halo: 0.01 })); this.boxes.push((this.capBox = { x0: x, y0: y, x1: x + w, y1: y + h })); }
  handles(p) { const g = this.g; for (const h of Handles.of(p, this.b)) { const c = this.P(h.at);
      if (h.key === 'turn' && p.kind !== 'wire' || (h.key === 'size' && Handles.gap(p, this.b))) { const from = h.key === 'turn' ? this.P(p.pos) : this.P(V.at(h.at, V.unit(V.sub(h.at, V.at(p.pos, p.axis, V.dot(V.sub(h.at, p.pos), p.axis)))), 14 / this.s - Handles.gap(p, this.b))); g.save(); g.strokeStyle = 'rgba(240,200,96,0.7)'; g.lineWidth = 1.2; g.setLineDash([3, 3]); this.line(from, c); g.restore();
        if (p.kind === 'loop') this.label([{ t: h.key === 'turn' ? 'axis' : 'size', f: '600 11px ' + Renderer.SANS }], c, { r: 7, key: 'hd' + h.key, color: '#f0c860', minor: true }); }
      g.save(); g.beginPath(); g.arc(c.x, c.y, 5.5, 0, 2 * Math.PI); g.fillStyle = '#f0c860'; g.fill(); g.strokeStyle = 'rgba(10,17,25,0.9)'; g.lineWidth = 1.4; g.stroke(); g.restore(); this.keep(c, 7); } }
  // the uniform fields, as a badge in the top-right corner (under the zoom box)
  badges() { let y = 60; this.b.badgeBoxes = []; for (const p of this.sc.parts) { if (p.kind !== 'uniform' && p.kind !== 'efield') continue; const g = this.g, isB = p.kind === 'uniform', col = isB ? '#9cc6ff' : '#d4b5ff', u = p.axis, x = this.w - 172, sel = this.b.selected === p;
      const runs = [...Renderer.sym(isB ? 'B' : 'E', isB ? '0' : '', { vec: true, px: 14 }), ...(this.b.shows(isB ? 'B' : 'E') ? [Renderer.val(' = ' + (isB ? Fmt.B0(p.B) : Fmt.q(p.E, 'N/C')))] : [])], tw = this.runsWidth(runs), w = Math.max(150, tw + 54);
      g.save(); g.fillStyle = 'rgba(15,23,34,0.84)'; g.lineWidth = 1; g.strokeStyle = sel ? '#f0c860' : 'rgba(255,255,255,0.14)'; g.beginPath(); g.rect(this.w - w - 10, y - 16, w, 32); g.fill(); g.stroke(); g.restore(); const cx = this.w - w + 8; this.b.badgeBoxes.push({ id: p.id, x0: this.w - w - 10, y0: y - 16, x1: this.w - 10, y1: y + 16 });
      if (!(isB ? p.B : p.E)) { /* (no field, no direction) */ } else if (Math.hypot(u.x, u.y) < 0.3) G3.pageMark(g, cx, y, 7, col, { out: u.z > 0 }); else { const L = 22, n = Math.hypot(u.x, u.y); this.arrow({ x: cx - u.x / n * L / 2, y: y + u.y / n * L / 2 }, { x: cx + u.x / n * L / 2, y: y - u.y / n * L / 2 }, col, 2); this.lines.pop(); }
      this.runs(runs, cx + 18, y, { color: col }); this.boxes.push({ x0: this.w - w - 10, y0: y - 16, x1: this.w - 10, y1: y + 16 }); y += 38; void x; } }
  // ---------------------------------------------------------------- read-outs
  readout(b) { const rows = [], P = b.scene.probe, A = b.scene.amp, H = '?';
    if (P) { const B = b.fieldAt(P).B; rows.push([...Renderer.sym('B', 'P', { px: 13 }), Renderer.val(' = ' + (b.shows('B') ? Fmt.B(V.len(B)) : H))]); }
    if (A) { const R = b.ampere(); rows.push([...Renderer.circ(13), Renderer.val(' = ' + (b.shows('circ') ? Fmt.q(R.circ, 'T·m', 1e-15) : H))], [{ t: 'μ₀I', f: 'italic 600 13px ' + Renderer.SERIF }, { t: 'enc', f: '600 10.5px ' + Renderer.SERIF, dy: 4 }, Renderer.val(' = ' + (b.shows('circ') ? Fmt.q(R.mu0I, 'T·m', 1e-15) : H))]); }
    if (b.motion) rows.push([{ t: 't', f: 'italic 600 13px ' + Renderer.SERIF }, Renderer.val(' = ' + Fmt.time(b.motion.t))]);
    if (!rows.length) return; const g = this.g, lh = 19, wmax = Math.max(...rows.map((r) => this.runsWidth(r))), w = wmax + 18, h = rows.length * lh + 10, x = this.w - w - 10, cb = this.capBox, y = cb && cb.x1 > x - 6 ? cb.y0 - h - 6 : this.h - h - 10;
    g.save(); g.lineWidth = 1; g.fillStyle = 'rgba(15,23,34,0.84)'; g.strokeStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, 7); else g.rect(x, y, w, h); g.fill(); g.stroke(); g.restore();
    rows.forEach((r, i) => this.runs(r, x + 9, y + 5 + lh / 2 + i * lh, { color: '#e6edf3', halo: 0.01 })); this.boxes.push({ x0: x, y0: y, x1: x + w, y1: y + h }); }
  noticeBar(b) { const n = b.notice; if (!n) return false; const age = Date.now() - n.t; if (age > 4500) { b.notice = null; return false; } const g = this.g; g.save(); g.font = '600 12px ' + Renderer.SANS; const tw = Math.min(this.w - 40, g.measureText(n.text).width + 24), x = (this.w - tw) / 2, y = 42;
    g.globalAlpha = Math.min(1, (4500 - age) / 600); g.fillStyle = 'rgba(10,17,25,0.9)'; g.fillRect(x, y, tw, 28); g.fillStyle = '#f3e3b3'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n.text, this.w / 2, y + 14.5, tw - 16); g.restore(); return true; }
  emptyHint() { this.text('Use + Add to put wires, magnets or particles on the bench, or start from a preset.', this.w / 2, this.h / 2, { font: '500 13px ' + Renderer.SANS, color: 'rgba(220,230,240,0.8)' }); }
}

// ---- the right-hand rule, for the selected part (or the first part it fits) ----
//   a wire / segment:  thumb along I, fingers curl the way B goes round
//   a particle:        fingers along v, curl toward B, thumb along v × B (F for q > 0; opposite for q < 0)
//   a segment in a field: fingers along L, curl toward B, thumb along F = I L × B
//   a loop or magnet in a field: fingers along m, curl toward B, thumb along τ = m × B
//   a loop as a source: fingers with the current, thumb along B through the middle (and m)
const RHR = {
  ORDER: ['particle', 'seg', 'loop', 'magnet', 'wire', 'sol', 'charge'],
  of(b, F) { const sc = b.scene, sel = b.selected, list = sel ? [sel, ...sc.parts.filter((p) => p !== sel)] : RHR.ORDER.flatMap((k) => sc.ofKind(k));
    for (const p of list) { const it = RHR.one(b, F, p); if (it) return it; } return null; },
  W: (t) => ({ t, f: '600 12px ' + Renderer.SANS }), S: (l, o) => Renderer.sym(l, '', { vec: true, px: 13, ...(o || {}) }),
  one(b, F, p) { const W = RHR.W, S = RHR.S; if (p.isCurrent && !p.I) return null;   // (no current, no rule to show)
    if (p.kind === 'particle') { const x = F.particles.find((q) => q.id === p.id), st = b.live(p); if (!x || st.gone || V.len(st.v) === 0 || V.len(x.B) === 0) return null;
      const neg = p.qe < 0; return { kind: 'cross', at: st.r, a: st.v, b: x.B, c: V.cross(st.v, x.B), part: p,
        words: [[W('Right hand: fingers along '), ...S('v'), W(', curl them toward '), ...S('B'), W(':')], [W('thumb along '), ...S('v'), W(' × '), ...S('B'), W(neg ? '. q < 0, so ' : '. q > 0, so '), ...S('F'), W(neg ? ' points the opposite way.' : ' points along it.')]] }; }
    if (p.kind === 'seg') { const x = F.segs.find((q) => q.id === p.id), B = b.field.B(p.pos, p.id); if (x && V.len(B) > 0 && V.len(V.cross(p.axis, B)) > 1e-9 * V.len(B)) return { kind: 'cross', at: p.pos, a: V.mul(p.axis, Math.sign(p.I) || 1), b: B, c: x.F, part: p,
        words: [[W('Right hand: fingers along '), ...S('L'), W(' (the current), curl toward '), ...S('B'), W(':')], [W('thumb along '), ...S('F'), W(' = I'), ...S('L'), W(' × '), ...S('B'), W('.')]] };
      return { kind: 'curl', at: p.pos, dir: p.axis, sign: Math.sign(p.I) || 1, part: p, words: [[W('Right hand: thumb along the current I;')], [W('your fingers curl the way '), ...S('B'), W(' circles the wire.')]] }; }
    if (p.kind === 'loop' || p.kind === 'magnet') { const x = (F.loops.find((q) => q.id === p.id) || F.dipoles.find((q) => q.id === p.id)), B = x ? x.B : null;
      if (x && B && V.len(V.cross(p.moment, B)) > 1e-9 * V.len(B) * Math.max(1e-30, V.len(p.moment))) return { kind: 'cross', at: p.pos, a: p.moment, b: B, c: x.tau, part: p, words: [[W('Right hand: fingers along '), ...S('μ'), W(', curl them toward '), ...S('B'), W(':')], [W('thumb along '), ...S('τ'), W(' = '), ...S('μ'), W(' × '), ...S('B'), W(' (it turns '), ...S('μ'), W(' toward '), ...S('B'), W(').')]] };
      if (p.kind === 'loop') return { kind: 'thumb', at: p.pos, dir: p.moment, part: p, words: [[W('Right hand: fingers curl with the current;')], [W('your thumb points along '), ...S('B'), W(' through the loop (and along '), ...S('μ'), W(').')]] }; return null; }
    if (p.kind === 'wire') return { kind: 'curl', at: p.pos, dir: p.axis, sign: Math.sign(p.I) || 1, part: p, words: [[W('Right hand: thumb along the current I;')], [W('your fingers curl the way '), ...S('B'), W(' circles the wire.')]] };
    if (p.kind === 'sol') return { kind: 'thumb', at: p.pos, dir: V.mul(p.axis, Math.sign(p.I) || 1), part: p, words: [[W('Right hand: fingers curl with the current in the turns;')], [W('your thumb points along '), ...S('B'), W(' inside the solenoid.')]] };
    if (p.kind === 'charge' && p.v > 0) return { kind: 'curl', at: p.pos, dir: p.axis, sign: Math.sign(p.q) || 1, part: p, words: [[W('Right hand: thumb along '), ...S('v'), W(' (for q > 0);')], [W('your fingers curl the way '), ...S('B'), W(' circles its path.')]] };
    return null; },
};
