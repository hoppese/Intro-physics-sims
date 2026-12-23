// =====================================================================
// Renderer -- paints the bench, back to front: the potential colour map,
// the cm grid, equipotentials, the field-vector grid, field lines, the
// spread-out charges and bodies, the point charges, P and the voltmeter,
// then the vector layers (forces, position / separation vectors, the
// field at P), the read-out box, and last of all the labels. No label is
// written over another or over the corner controls: each has a few places
// it would like to go and, failing those, looks further out and draws a
// thin leader back to what it names (as in Forces Bench).
// =====================================================================
class Renderer {
  memory = new Map();
  static C = { text: '#cdd8e3', dim: '#8496a8', gold: '#f0c860', halo: 'rgba(9,14,21,0.92)', pos: '#ff6b6b', neg: '#5aa0ff', posLt: '#ff9d9d', negLt: '#9dc2ff', grid: 'rgba(255,255,255,0.045)', major: 'rgba(255,255,255,0.09)', axis: 'rgba(255,255,255,0.24)',
    line: 'rgba(150,190,230,0.62)', chev: 'rgba(185,212,240,0.85)', equip: 'rgba(255,214,107,0.62)', net: '#ffd166', field: '#7fe0c4', pvec: '#aab6c3', metal: '#9fb0c2', ins: '#d9a35b', gauss: '#f0c860', probe: '#f4f7fa' };
  static MONO = "'JetBrains Mono', monospace"; static SERIF = "'Source Serif 4', serif"; static SANS = "'Source Sans 3', sans-serif";
  static LABEL = '600 13px ' + Renderer.MONO;
  static col(q) { return q >= 0 ? Renderer.C.pos : Renderer.C.neg; }
  static lt(q) { return q >= 0 ? Renderer.C.posLt : Renderer.C.negLt; }
  // ---- math on the canvas: runs { t, f, vec (arrow over), hat, dy } ----
  static sym(letter, sub, o) { o = o || {}; const px = o.px || 15, out = [{ t: letter, f: 'italic 600 ' + px + 'px ' + Renderer.SERIF, vec: !!o.vec, hat: !!o.hat, px }];
    if (sub) out.push({ t: sub, f: (/^[a-z]+$/.test(sub) && sub.length > 1 ? '' : 'italic ') + '600 ' + Math.round(px * 0.7) + 'px ' + Renderer.SERIF, dy: px * 0.3 }); return out; }
  // an equipotential's value with no more decimals than its spacing needs: 15 V, 2.5 V, −1200 V, 2.00×10⁴ V
  static level(v, step) { if (Math.abs(v) < step * 1e-6) return '0 V'; if (Math.abs(v) >= 1e4) return Fmt.sci(v) + ' V'; const d = Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)); return Fmt.fix(v, d) + ' V'; }
  static TOP_LEFT = 170;     // Snap: on + 2D + 3D, in CSS pixels
  static val(text) { return { t: text, f: '600 12px ' + Renderer.MONO }; }

  draw(g, bench, tool) { const v = bench.view, sc = bench.scene, f = bench.field, C = Renderer.C; this.g = g; this.b = bench; this.v = v; this.sc = sc; this.f = f; this.w = v.w; this.h = v.h; this.s = v.scale; this.tool = tool;
    const opts = sc.opts, sel = bench.selected; this.labels = []; this.lines = []; this.seen = new Set();
    // the corners the HTML controls sit in (Snap and the 2D / 3D pills top-left, zoom top-right) are kept free of labels
    this.boxes = [{ x0: 0, y0: 0, x1: Renderer.TOP_LEFT, y1: 34 }, { x0: this.w - 132, y0: 0, x1: this.w, y1: 36 }]; this.reserved = 2; this.objs = [];
    const bg = g.createRadialGradient(this.w / 2, this.h * 0.45, 0, this.w / 2, this.h * 0.45, Math.max(this.w, this.h) * 0.75); bg.addColorStop(0, '#141f2c'); bg.addColorStop(1, '#0a1119');
    g.save(); g.fillStyle = bg; g.fillRect(0, 0, this.w, this.h); g.lineCap = 'round'; g.lineJoin = 'round';
    const heavy = this.heavy(bench);
    if (opts.vmap && heavy.pot) this.vmap(heavy);
    if (opts.axes) this.grid();
    if (opts.equip && heavy.pot) this.equip(heavy);
    if (opts.grid) this.arrowGrid();
    if (opts.lines && heavy.lines) this.fieldLines(heavy.lines);
    for (const p of sc.parts) { if (p.kind === 'plates') this.plates(p, sel === p); else if (p.kind === 'rod') this.rod(p, sel === p); else if (p.kind === 'ring') this.ring(p, sel === p); }
    for (const p of sc.parts) if (p.kind === 'insulator') this.insulator(p, sel === p);
    for (const p of sc.parts) if (p.kind === 'conductor') this.conductor(p, sel === p);
    for (const p of sc.parts) if (p.kind === 'gauss') this.gauss(p, sel === p);
    if (opts.vectors) this.vectors(bench);
    if (opts.forces) this.forces(bench);
    for (const p of sc.parts) if (p.kind === 'volt') this.voltmeter(p, sel === p);
    for (const p of sc.charges) this.charge(p, sel === p, bench.hoverId === p.id);
    const P = sc.probe; if (P) this.probe(P, sel === P);
    if (opts.field && P) this.fieldAtP(bench, P);
    if (sel) this.handles(sel);
    if (sc.ofKind('uniform').length) this.uniformBadge(sc.ofKind('uniform')[0], sel && sel.kind === 'uniform');
    this.readout(bench); this.bars(bench); if (opts.vmap && heavy.pot) this.legend(heavy);
    this.reserved = this.boxes.length;
    this.placeLabels(); this.writeMetalNotes();
    if (opts.axes) this.ticks();
    const live = this.noticeBar(bench);
    if (sc.isEmpty) this.emptyHint();
    for (const k of this.memory.keys()) if (!this.seen.has(k)) this.memory.delete(k);
    g.restore(); return live; }

  // ---- the costly layers, worked out again only when the bench, the view or the layers change ----
  heavy(b) { const o = b.scene.opts, q = b.dragging ? 'lo' : 'hi', key = [b.rev, b.view.key, q, o.lines, o.vmap, o.equip, o.density, o.eqStep].join('|'); if (this._hk === key) return this._heavy;
    const v = b.view, win = v.visible, out = {};
    if (o.lines) { try { out.lines = new FieldLines(b.field, win, v.px, { quality: q }).run().lines; } catch (e) { out.lines = []; } }
    if (o.vmap || o.equip) { const stepPx = q === 'lo' ? 7 : 4, cols = Math.max(8, Math.round(v.w / stepPx) + 1), rows = Math.max(8, Math.round(v.h / stepPx) + 1);
      out.pot = new Potential(b.field, win, cols, rows, v.px); out.step = o.eqStep > 0 ? o.eqStep : out.pot.autoStep(); out.Vs = out.step * 6;
      if (o.equip) out.contours = out.pot.contours(out.step, (p) => v.toCanvas(p), 5); }
    this._hk = key; this._heavy = out; return out; }

  // ---- helpers ----
  P(p) { return this.v.toCanvas(p); }
  text(str, x, y, o) { const g = this.g; g.font = o.font || Renderer.LABEL; g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle'; g.lineWidth = o.halo || 4; g.strokeStyle = Renderer.C.halo; g.setLineDash([]); g.strokeText(str, x, y); g.fillStyle = o.color || Renderer.C.text; g.fillText(str, x, y); }
  line(a, b) { const g = this.g; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
  keep(c, r) { this.objs.push({ x0: c.x - r, y0: c.y - r, x1: c.x + r, y1: c.y + r, small: true }); }
  // an arrow from a to b (canvas px); remembered so labels keep off it
  arrow(a, b, col, lw, o) { o = o || {}; const g = this.g, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); if (L < 1.5) return; const ux = dx / L, uy = dy / L, hl = Math.min(6 + lw * 2.2, L * 0.55), hw = hl * 0.5, bx = b.x - ux * hl, by = b.y - uy * hl;
    g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw; g.setLineDash(o.dash || []); if (o.glow) { g.shadowColor = col; g.shadowBlur = 9; } g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(bx, by); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(bx - uy * hw, by + ux * hw); g.lineTo(bx + uy * hw, by - ux * hw); g.closePath(); g.fill(); g.restore();
    this.lines.push([a.x, a.y, b.x, b.y]); }
  // ---- labels: collected while drawing, placed last ----
  label(runs, anchor, o) { this.labels.push({ runs, anchor, o: o || {} }); }
  writeMetalNotes() { const g = this.g; for (const cand of this.metalNotes || []) { g.font = '600 12px ' + Renderer.MONO; const w = g.measureText('E = 0').width + 6;
      for (const c of cand) { const box = { x0: c.x - w / 2, y0: c.y - 9, x1: c.x + w / 2, y1: c.y + 9 }; if (this.boxes.some((q) => q.x0 < box.x1 && q.x1 > box.x0 && q.y0 < box.y1 && q.y1 > box.y0) || this.objs.some((q) => q.small && q.x0 < box.x1 && q.x1 > box.x0 && q.y0 < box.y1 && q.y1 > box.y0)) continue;
        if (this.lines.some((l) => Renderer.within(l, box.x0, box.y0, box.x1, box.y1) > 0)) continue; this.text('E = 0', c.x, c.y, { font: '600 12px ' + Renderer.MONO, color: '#1b2633', halo: 0.01 }); this.boxes.push(box); break; } } this.metalNotes = []; }
  placeLabels() { // (scene labels first; the values on equipotentials give way to them, and are left out where there is no room)
    const order = this.labels.filter((L) => L.anchor).concat(this.labels.filter((L) => !L.anchor));
    for (const L of order) { if (!L.anchor) { this.put(L.runs, L.o.prefer, { ...L.o, optional: true }); continue; } const a = L.anchor, r = L.o.r || 12, c = [{ x: a.x + r + 2, y: a.y - r, align: 'left' }, { x: a.x + r + 2, y: a.y + r, align: 'left' }, { x: a.x - r - 2, y: a.y - r, align: 'right' }, { x: a.x - r - 2, y: a.y + r, align: 'right' }, { x: a.x, y: a.y - r - 10 }, { x: a.x, y: a.y + r + 10 }];
      // (a thing off the canvas keeps its label only where there is free room near the edge: panned far away, the labels of
      // everything would otherwise pile up along the edge, one over another)
      const off = a.x < -4 || a.y < -4 || a.x > this.w + 4 || a.y > this.h + 4;
      if (L.o.prefer) c.unshift(...L.o.prefer); this.put(L.runs, c, { ...L.o, anchor: a, optional: L.o.optional || off }); } }
  put(str, cands, o) { const g = this.g, rich = Array.isArray(str); g.font = o.font || Renderer.LABEL; const tw = rich ? this.runsWidth(str) : g.measureText(str).width, th = rich ? 20 : 16, anchor = o.anchor, prev = o.key ? this.memory.get(o.key) : undefined;
    const all = cands.slice();
    if (anchor) for (const r of [26, 40, 56, 76, 100, 130]) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, cx = Math.cos(a), cy = Math.sin(a); all.push({ x: anchor.x + cx * (r + tw / 2 * Math.abs(cx)), y: anchor.y + cy * (r + th / 2 * Math.abs(cy)), far: 30 + r, lead: true }); }
    let best = null, least = Infinity;
    for (let i = 0; i < all.length; i++) { const c = all[i]; let x0 = c.align === 'left' ? c.x : c.align === 'right' ? c.x - tw : c.x - tw / 2;
      const slid = Math.max(4, Math.min(this.w - tw - 4, x0)), slip = Math.abs(slid - x0); x0 = slid; const box = { x0: x0 - 3, y0: c.y - th / 2, x1: x0 + tw + 3, y1: c.y + th / 2, tx: x0 };
      let cost = (c.far || i * 2) + 2 * slip + 200 * (Math.max(0, 2 - box.y0) + Math.max(0, box.y1 - this.h + 2)) - (i === prev ? 6 : 0); if (cost >= least) continue;
      for (const b of this.boxes) { const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) cost += 400 + 40 * ox * oy; } if (cost >= least) continue;
      for (const b of this.objs) { if (o.inside && !b.small && anchor && anchor.x > b.x0 && anchor.x < b.x1 && anchor.y > b.y0 && anchor.y < b.y1) continue; const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) cost += 80 + 4 * ox * oy; } if (cost >= least) continue;
      for (const l of this.lines) { cost += 5 * Renderer.within(l, box.x0, box.y0 + 2, box.x1, box.y1 - 2); if (cost >= least) break; }
      if (cost < least) { least = cost; best = { c, box, i }; } }
    if (!best || (o.optional && least >= 60)) return;
    if (o.key) { this.memory.set(o.key, best.i); this.seen.add(o.key); }
    const box = best.box; this.boxes.push(box);
    if (best.c.lead) { const g2 = this.g, nx = Math.max(box.x0, Math.min(box.x1, anchor.x)), ny = Math.max(box.y0, Math.min(box.y1, anchor.y)); g2.save(); g2.strokeStyle = o.color || Renderer.C.text; g2.globalAlpha = 0.55; g2.lineWidth = 1; g2.setLineDash([2, 3]); this.line(anchor, { x: nx, y: ny }); g2.restore(); }
    if (rich) this.runs(str, box.tx, best.c.y, o); else this.text(str, box.tx, best.c.y, { ...o, align: 'left' }); }
  runsWidth(runs) { const g = this.g; let w = 0; for (const r of runs) { g.font = r.f; w += g.measureText(r.t).width; } return w; }
  runs(runs, x, y, o) { const g = this.g; g.save(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.setLineDash([]); g.lineJoin = 'round';
    for (const pass of [0, 1]) { let at = x;
      for (const r of runs) { g.font = r.f; const w = g.measureText(r.t).width, yy = y + (r.dy || 0);
        if (pass === 0) { g.lineWidth = o.halo || 3.5; g.strokeStyle = Renderer.C.halo; g.strokeText(r.t, at, yy); } else { g.fillStyle = o.color || Renderer.C.text; g.fillText(r.t, at, yy); }
        if (r.vec || r.hat) { const ay = y - r.px * 0.7, a0 = at + r.px * 0.1, a1 = at + w + r.px * 0.06; g.beginPath();
          if (r.vec) { g.moveTo(a0, ay); g.lineTo(a1, ay); g.moveTo(a1 - 3.2, ay - 2.4); g.lineTo(a1, ay); g.lineTo(a1 - 3.2, ay + 2.4); } else { const m = (a0 + a1) / 2; g.moveTo(m - 3.6, ay + 1.6); g.lineTo(m, ay - 1.8); g.lineTo(m + 3.6, ay + 1.6); }
          if (pass === 0) { g.lineWidth = 3.6; g.strokeStyle = Renderer.C.halo; } else { g.lineWidth = 1.3; g.strokeStyle = o.color || Renderer.C.text; } g.stroke(); }
        at += w; } }
    g.restore(); }
  static within(l, x0, y0, x1, y1) { const dx = l[2] - l[0], dy = l[3] - l[1]; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, l[0] - x0], [dx, x1 - l[0]], [-dy, l[1] - y0], [dy, y1 - l[1]]]) { if (p === 0) { if (q < 0) return 0; continue; } const r = q / p; if (p < 0) { if (r > t1) return 0; if (r > t0) t0 = r; } else { if (r < t0) return 0; if (r < t1) t1 = r; } }
    return (t1 - t0) * Math.hypot(dx, dy); }

  // ---------------------------------------------------------------- layers
  vmap(H) { const p = H.pot, g = this.g; if (typeof document === 'undefined' || !g.drawImage) return; const key = this._hk; if (this._imgKey !== key) { this._imgKey = key; const c = this._img || (this._img = document.createElement('canvas')); c.width = p.cols; c.height = p.rows;
      const cx = c.getContext('2d'), im = cx.createImageData(p.cols, p.rows), Vs = H.Vs || 1;
      for (let k = 0; k < p.V.length; k++) { const v = p.ok[k] ? p.V[k] : 0, t = Math.tanh(Math.abs(v) / Vs), pos = v >= 0, i = 4 * k; im.data[i] = pos ? 232 : 70; im.data[i + 1] = pos ? 84 : 130; im.data[i + 2] = pos ? 84 : 240; im.data[i + 3] = Math.round(150 * t); }
      cx.putImageData(im, 0, 0); }
    g.save(); g.imageSmoothingEnabled = true; g.drawImage(this._img, 0, 0, this.w, this.h); g.restore(); }
  legend(H) { const g = this.g, w = 150, x = 10, y = this.h - 40; g.save(); g.fillStyle = 'rgba(15,23,34,0.82)'; g.strokeStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.rect(x - 4, y - 18, w + 8, 46); g.fill(); g.stroke();
    const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, 'rgba(70,130,240,0.9)'); gr.addColorStop(0.5, 'rgba(40,50,60,0.6)'); gr.addColorStop(1, 'rgba(232,84,84,0.9)'); g.fillStyle = gr; g.fillRect(x, y, w, 9);
    g.font = '11px ' + Renderer.MONO; g.fillStyle = 'rgba(220,230,240,0.85)'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; const sv = this.b.shows('V');
    g.fillText(sv ? Fmt.MINUS + Fmt.sci(H.Vs) + ' V' : 'V < 0', x, y + 22); g.textAlign = 'right'; g.fillText(sv ? '+' + Fmt.sci(H.Vs) + ' V' : 'V > 0', x + w, y + 22); g.textAlign = 'left'; g.fillText('potential, ' + (this.b.scene.ofKind('uniform').length ? '0 at gray' : '0 far away'), x, y - 6); g.restore();
    this.boxes.push({ x0: x - 4, y0: y - 18, x1: x + w + 4, y1: y + 28 }); }
  // the cm grid: lines every 1, 2 or 5 cm so that they are at least 14 px apart; axes through the origin
  gridStep() { const s = this.s / 100; for (const st of [0.5, 1, 2, 5, 10, 20]) if (st * s >= 14) return st; return 50; }
  grid() { const g = this.g, st = this.gridStep(), vis = this.v.visible, C = Renderer.C; g.save(); g.lineWidth = 1;
    for (let k = Math.ceil(vis.x0 * 100 / st); k * st <= vis.x1 * 100; k++) { const x = this.P({ x: k * st / 100, y: 0 }).x; g.strokeStyle = k === 0 ? C.axis : (k * st) % (st * 5) === 0 ? C.major : C.grid; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, this.h); g.stroke(); }
    for (let k = Math.ceil(vis.y0 * 100 / st); k * st <= vis.y1 * 100; k++) { const y = this.P({ x: 0, y: k * st / 100 }).y; g.strokeStyle = k === 0 ? C.axis : (k * st) % (st * 5) === 0 ? C.major : C.grid; g.beginPath(); g.moveTo(0, y); g.lineTo(this.w, y); g.stroke(); }
    g.restore(); }
  // tick numbers go last and give way to anything already there
  ticks() { const g = this.g, st = this.gridStep() * 5 > 25 ? this.gridStep() * 2 : this.gridStep() * 5, vis = this.v.visible, o = this.P({ x: 0, y: 0 }), font = '11px ' + Renderer.MONO; g.save(); g.font = font;
    const free = (b) => !this.boxes.some((q) => q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0) && !this.objs.some((q) => q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0);
    const put = (t, x, y, al) => { const w = g.measureText(t).width, x0 = al === 'right' ? x - w : al === 'center' ? x - w / 2 : x, b = { x0: x0 - 2, y0: y - 7, x1: x0 + w + 2, y1: y + 7 }; if (b.x0 < 2 || b.x1 > this.w - 2 || b.y0 < 2 || b.y1 > this.h - 2 || !free(b)) return; this.boxes.push(b);
      g.textAlign = al; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = Renderer.C.halo; g.strokeText(t, x, y); g.fillStyle = 'rgba(160,178,196,0.85)'; g.fillText(t, x, y); };
    const yAx = Math.max(10, Math.min(this.h - 10, o.y + 10)), xAx = Math.max(4, Math.min(this.w - 30, o.x - 5));
    for (let k = Math.ceil(vis.x0 * 100 / st); k * st <= vis.x1 * 100; k++) if (k) put(Fmt.num(k * st, 1), this.P({ x: k * st / 100, y: 0 }).x, yAx, 'center');
    for (let k = Math.ceil(vis.y0 * 100 / st); k * st <= vis.y1 * 100; k++) if (k) put(Fmt.num(k * st, 1), xAx, this.P({ x: 0, y: k * st / 100 }).y, 'right');
    put('x (cm)', this.w - 8, Math.max(10, Math.min(this.h - 24, o.y - 10)), 'right'); put('y (cm)', Math.max(8, Math.min(this.w - 60, o.x + 8)), 44, 'left'); g.restore(); }
  equip(H) { const g = this.g; if (!H.contours) return; g.save(); g.strokeStyle = Renderer.C.equip; g.lineWidth = 1.1;
    for (const c of H.contours) { g.beginPath(); for (let i = 0; i < c.segs.length; i += 4) { g.moveTo(c.segs[i], c.segs[i + 1]); g.lineTo(c.segs[i + 2], c.segs[i + 3]); } g.stroke(); }
    g.restore();
    // a few values written on the lines (every other line, at most six), where there is room
    if (!this.b.shows('V')) return; const cs = H.contours.filter((c) => c.segs.length >= 24), pick = cs.length > 6 ? cs.filter((_, i) => i % Math.ceil(cs.length / 6) === 0) : cs;
    for (const c of pick) { const n = c.segs.length / 4, cand = []; for (let k = 0; k < 6; k++) { const i = Math.floor((k + 0.5) / 6 * n) * 4; cand.push({ x: c.segs[i], y: c.segs[i + 1], far: 0 }); }
      this.labels.push({ runs: Renderer.level(c.V, H.step), anchor: null, o: { font: '600 11px ' + Renderer.MONO, color: '#ffe08a', prefer: cand, cand: true } }); } }
  arrowGrid() { const g = this.g, f = this.f, sp = 34, cols = Math.floor(this.w / sp), rows = Math.floor(this.h / sp), ox = (this.w - (cols - 1) * sp) / 2, oy = (this.h - (rows - 1) * sp) / 2, pts = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const c = { x: ox + i * sp, y: oy + j * sp }, w = this.v.toWorld(c.x, c.y);
      if (this.sc.charges.some((q) => Math.hypot(this.P(q).x - c.x, this.P(q).y - c.y) < 12)) continue; const E = f.E(w.x, w.y); if (E.inMetal) continue; const m = V.len(E); if (isFinite(m) && m > 0) pts.push({ c, E, m }); }
    if (!pts.length) return; const ms = pts.map((p) => p.m).sort((a, b) => a - b), top = this.gridTop(ms[Math.floor(ms.length * 0.9)] || ms[ms.length - 1]), lo = top / 60;
    for (const p of pts) { const t = Math.max(0, Math.min(1, Math.log(p.m / lo) / Math.log(top / lo))), L = 6 + 20 * t, u = { x: p.E.x / p.m, y: -p.E.y / p.m };
      const a = { x: p.c.x - u.x * L / 2, y: p.c.y - u.y * L / 2 }, b = { x: p.c.x + u.x * L / 2, y: p.c.y + u.y * L / 2 }; g.save(); g.globalAlpha = 0.35 + 0.6 * t; g.strokeStyle = '#bfe3ff'; g.fillStyle = '#bfe3ff'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - u.x * 5 - u.y * 2.6, b.y - u.y * 5 + u.x * 2.6); g.lineTo(b.x - u.x * 5 + u.y * 2.6, b.y - u.y * 5 - u.x * 2.6); g.closePath(); g.fill(); g.restore(); } }
  // the value of the longest arrow of the grid: held like the other scales, until the field is 4 times stronger or weaker
  gridTop(now) { const S = (this._sc = this._sc || {}), id = this.b.sceneId + '|' + this.sc.opts.unit, c = S.grid; if (!c || c.id !== id || (!this.b.dragging && (now > 4 * c.top || now < c.top / 4))) S.grid = { id, top: now }; return S.grid.top; }
  gridKey(y) { const g = this.g, c = this._sc && this._sc.grid; if (!c) return; const v = (x) => Fmt.sci(Number(x.toPrecision(1)), 1), run = [{ t: this.b.shows('E') ? 'arrows: ' + v(c.top / 60) + ' to ' + v(c.top) + ' N/C, log scale' : 'arrows: log scale', f: '600 11px ' + Renderer.SANS }], w = this.runsWidth(run) + 46;
    g.save(); g.fillStyle = 'rgba(15,23,34,0.78)'; g.fillRect(8, y - 9, w, 18); g.restore(); const n = this.lines.length; this.arrow({ x: 13, y }, { x: 19, y }, '#bfe3ff', 1.3, { alpha: 0.5 }); this.arrow({ x: 23, y }, { x: 47, y }, '#bfe3ff', 1.3); this.lines.length = n;
    this.runs(run, 50, y, { color: '#bfe3ff', halo: 0.01 }); this.boxes.push({ x0: 8, y0: y - 9, x1: 8 + w, y1: y + 9 }); this.reserved = this.boxes.length; }
  // field lines and their direction marks (one every ~95 px, skipped where lines crowd), as in the conductors-and-insulators sim
  fieldLines(lines) { const g = this.g, SP = 95, path = [], chev = []; const toC = (x, y) => this.P({ x, y });
    lines.forEach((ln, li) => { const pts = ln.pts, n = pts.length / 3; if (n < 2) return; const cp = []; for (let i = 0; i < n; i++) cp.push(toC(pts[3 * i], pts[3 * i + 1])); path.push(cp);
      const cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(cp[i].x - cp[i - 1].x, cp[i].y - cp[i - 1].y)); const tot = cum[n - 1]; if (tot < 18) return;
      const at = (s) => { let i = 1; while (i < n - 1 && cum[i] < s) i++; const seg = (cum[i] - cum[i - 1]) || 1e-9, u = (s - cum[i - 1]) / seg, dx = cp[i].x - cp[i - 1].x, dy = cp[i].y - cp[i - 1].y, dl = Math.hypot(dx, dy) || 1e-9; return { x: cp[i - 1].x + dx * u, y: cp[i - 1].y + dy * u, dx: dx / dl * ln.dir, dy: dy / dl * ln.dir }; };
      let placed = 0; for (let s = ((li * 0.618034) % 1) * SP + 14; s < tot - 14; s += SP) { chev.push(at(s)); placed++; } if (!placed) chev.push(at(tot * (0.35 + 0.3 * ((li * 0.618034) % 1)))); });
    g.save(); g.strokeStyle = Renderer.C.line; g.lineWidth = 1.15; g.beginPath(); for (const cp of path) { g.moveTo(cp[0].x, cp[0].y); for (let i = 1; i < cp.length; i++) g.lineTo(cp[i].x, cp[i].y); } g.stroke();
    g.strokeStyle = Renderer.C.chev; g.lineWidth = 1.3; g.beginPath(); for (const c of chev) { const l = 5.5; g.moveTo(c.x - c.dx * l + c.dy * l * 0.6, c.y - c.dy * l - c.dx * l * 0.6); g.lineTo(c.x, c.y); g.lineTo(c.x - c.dx * l - c.dy * l * 0.6, c.y - c.dy * l + c.dx * l * 0.6); } g.stroke(); g.restore(); }

  // ---------------------------------------------------------------- things on the bench
  qText(q, unit) { return (q > 0 ? '+' : q < 0 ? Fmt.MINUS : '') + Fmt.num(Math.abs(q) * Part.qScale(unit), 2) + ' ' + unit; }
  charge(p, sel, hov) { const g = this.g, c = this.P(p), u = this.sc.opts.unit, mag = Math.abs(p.q) * Part.qScale(u), r = Math.max(8, Math.min(13, 8 + 1.6 * Math.log2(1 + mag))), pos = p.q >= 0;
    g.save(); if (sel || hov) { g.beginPath(); g.arc(c.x, c.y, r + 5, 0, 2 * Math.PI); g.strokeStyle = sel ? 'rgba(240,200,96,0.9)' : 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.stroke(); }
    const gr = g.createRadialGradient(c.x - r * 0.35, c.y - r * 0.35, 1, c.x, c.y, r); gr.addColorStop(0, pos ? '#ffb3b3' : '#b8d4ff'); gr.addColorStop(1, pos ? '#d9484f' : '#3d74d6');
    const offPage = !this.is3 && Math.abs(p.z || 0) > 1e-9; if (offPage) g.globalAlpha = 0.55;
    g.beginPath(); g.arc(c.x, c.y, r, 0, 2 * Math.PI); g.fillStyle = p.q === 0 ? '#7a8794' : gr; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.3; if (offPage) g.setLineDash([3, 2]); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(c.x - r * 0.45, c.y); g.lineTo(c.x + r * 0.45, c.y); if (pos && p.q) { g.moveTo(c.x, c.y - r * 0.45); g.lineTo(c.x, c.y + r * 0.45); } g.stroke(); g.restore();
    this.keep(c, r + 2); const sub = p.id.replace(/^\D+/, ''), off = !this.is3 && Math.abs(p.z || 0) > 1e-9; this.label([...Renderer.sym('q', sub), ...(this.b.values ? [Renderer.val(' ' + this.qText(p.q, u))] : []), ...(off ? [{ t: ' (z = ' + Fmt.cm(p.z) + ')', f: '600 11px ' + Renderer.MONO }] : [])], c, { r: r + 2, key: 'q' + p.id, color: Renderer.lt(p.q), inside: true }); }
  probe(p, sel) { const g = this.g, c = this.P(p); g.save(); g.strokeStyle = sel ? '#f0c860' : Renderer.C.probe; g.lineWidth = 1.6; g.beginPath(); g.arc(c.x, c.y, 7, 0, 2 * Math.PI); g.stroke();
    g.beginPath(); g.moveTo(c.x - 11, c.y); g.lineTo(c.x - 3, c.y); g.moveTo(c.x + 3, c.y); g.lineTo(c.x + 11, c.y); g.moveTo(c.x, c.y - 11); g.lineTo(c.x, c.y - 3); g.moveTo(c.x, c.y + 3); g.lineTo(c.x, c.y + 11); g.stroke();
    g.fillStyle = sel ? '#f0c860' : Renderer.C.probe; g.beginPath(); g.arc(c.x, c.y, 1.8, 0, 2 * Math.PI); g.fill(); g.restore(); this.keep(c, 11); this.label(Renderer.sym('P', ''), c, { r: 12, key: 'P', color: '#f4f7fa', inside: true }); }
  voltmeter(p, sel) { const g = this.g, A = this.P(p.A), B = this.P(p.B); g.save(); g.strokeStyle = 'rgba(240,200,96,0.55)'; g.lineWidth = 1.2; g.setLineDash([4, 4]); this.line(A, B); g.setLineDash([]);
    for (const [c, col, nm] of [[A, '#e06c6c', 'A'], [B, '#cfd8e2', 'B']]) { g.beginPath(); g.arc(c.x, c.y, 6.5, 0, 2 * Math.PI); g.fillStyle = col; g.fill(); g.strokeStyle = sel ? '#f0c860' : 'rgba(10,17,25,0.9)'; g.lineWidth = sel ? 2 : 1.5; g.stroke();
      g.fillStyle = '#10161e'; g.beginPath(); g.arc(c.x, c.y, 2, 0, 2 * Math.PI); g.fill(); this.keep(c, 8); this.label([{ t: nm, f: 'italic 600 14px ' + Renderer.SERIF }], c, { r: 10, key: 'volt' + nm, color: col }); }
    g.restore(); this.lines.push([A.x, A.y, B.x, B.y]); }
  plates(p, sel) { const g = this.g; for (const q of p.plates) { const u = V.mul(q.u, p.L / 2), a = this.P(V.add(q.c, u)), b = this.P(V.sub(q.c, u)), pos = q.s >= 0, col = Renderer.col(q.s);
      g.save(); g.strokeStyle = sel ? '#f0c860' : 'rgba(10,17,25,0.9)'; g.lineWidth = 8; this.line(a, b); g.strokeStyle = col; g.lineWidth = 5; this.line(a, b);
      // + / − marks along the plate
      const n = Math.max(2, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 22)); g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, c = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; g.moveTo(c.x - 2.5, c.y); g.lineTo(c.x + 2.5, c.y); if (pos) { g.moveTo(c.x, c.y - 2.5); g.lineTo(c.x, c.y + 2.5); } } g.stroke(); g.restore();
      this.lines.push([a.x, a.y, b.x, b.y]); const end = Math.hypot(a.x - this.w / 2, a.y - this.h / 2) < Math.hypot(b.x - this.w / 2, b.y - this.h / 2) ? a : b;
      this.label([{ t: (pos ? '+' : Fmt.MINUS) + 'σ', f: 'italic 600 14px ' + Renderer.SERIF }], end, { r: 10, key: 'pl' + p.id + (pos ? '+' : '-'), color: Renderer.lt(q.s) }); } }
  rod(p, sel) { const g = this.g, [ea, eb] = p.ends, a = this.P(ea), b = this.P(eb), col = Renderer.col(p.Q); g.save(); g.strokeStyle = sel ? '#f0c860' : 'rgba(10,17,25,0.9)'; g.lineWidth = 9; this.line(a, b);
    const gr = g.createLinearGradient(a.x, a.y - 4, a.x, a.y + 4); gr.addColorStop(0, Renderer.lt(p.Q)); gr.addColorStop(1, col); g.strokeStyle = col; g.lineWidth = 6; this.line(a, b);
    const n = Math.max(2, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 18)); g.strokeStyle = '#fff'; g.lineWidth = 1.3; g.beginPath(); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, c = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; g.moveTo(c.x - 2.3, c.y); g.lineTo(c.x + 2.3, c.y); if (p.Q >= 0) { g.moveTo(c.x, c.y - 2.3); g.lineTo(c.x, c.y + 2.3); } } g.stroke(); g.restore();
    this.lines.push([a.x, a.y, b.x, b.y]); const mid = this.P(p.pos); this.objs.push({ x0: Math.min(a.x, b.x) - 4, y0: Math.min(a.y, b.y) - 4, x1: Math.max(a.x, b.x) + 4, y1: Math.max(a.y, b.y) + 4 });
    this.label([{ t: this.sc.label(p), f: '600 12px ' + Renderer.SANS }, ...(this.b.values ? [Renderer.val(' ' + this.qText(p.Q, this.sc.opts.unit))] : [])], mid, { r: 10, key: 'rod' + p.id, color: Renderer.lt(p.Q) }); }
  ring(p, sel) { const g = this.g, c = this.P(p.pos), [t1, t2] = p.pierce.map((q) => this.P(q)), ax = V.polar(p.ang), w = 0.22 * Math.hypot(t1.x - t2.x, t1.y - t2.y) / 2, col = Renderer.col(p.Q);
    g.save(); g.translate(c.x, c.y); g.rotate(-p.ang * Math.PI / 180); const R = Math.hypot(t1.x - c.x, t1.y - c.y);
    // edge-on: a thin ellipse; the near half brighter than the far half
    g.lineWidth = 4; g.strokeStyle = 'rgba(10,17,25,0.85)'; g.beginPath(); g.ellipse(0, 0, w, R, 0, 0, 2 * Math.PI); g.stroke();
    g.lineWidth = 2.6; g.strokeStyle = col; g.globalAlpha = 0.45; g.beginPath(); g.ellipse(0, 0, w, R, 0, Math.PI / 2, 3 * Math.PI / 2); g.stroke(); g.globalAlpha = 1; g.beginPath(); g.ellipse(0, 0, w, R, 0, -Math.PI / 2, Math.PI / 2); g.stroke();
    g.setLineDash([3, 4]); g.lineWidth = 1; g.strokeStyle = 'rgba(200,210,220,0.45)'; g.beginPath(); g.moveTo(-R * 1.4, 0); g.lineTo(R * 1.4, 0); g.stroke(); g.restore();
    for (const t of [t1, t2]) { g.save(); g.beginPath(); g.arc(t.x, t.y, 4, 0, 2 * Math.PI); g.fillStyle = col; g.fill(); g.strokeStyle = sel ? '#f0c860' : '#fff'; g.lineWidth = 1.2; g.stroke(); g.restore(); this.keep(t, 6); }
    this.lines.push([t1.x, t1.y, t2.x, t2.y]); void ax;
    this.label([{ t: this.sc.label(p), f: '600 12px ' + Renderer.SANS }, ...(this.b.values ? [Renderer.val(' ' + this.qText(p.Q, this.sc.opts.unit))] : [])], t1, { r: 9, key: 'ring' + p.id, color: Renderer.lt(p.Q) }); }
  outline(b, f) { const g = this.g, n = 120; g.beginPath(); for (let i = 0; i <= n; i++) { const th = i / n * 2 * Math.PI, r = Shape.r(b, th) * (f || 1), c = this.P({ x: b.x + r * Math.cos(th), y: b.y + r * Math.sin(th) }); if (i) g.lineTo(c.x, c.y); else g.moveTo(c.x, c.y); } g.closePath(); }
  bodyBox(b) { const r = Shape.rmax(b) * this.s, c = this.P(b.pos); return { x0: c.x - r, y0: c.y - r, x1: c.x + r, y1: c.y + r }; }
  conductor(b, sel) { const g = this.g, c = this.P(b.pos), R = Shape.rmax(b) * this.s; g.save();
    const gr = g.createRadialGradient(c.x - R * 0.4, c.y - R * 0.45, R * 0.1, c.x, c.y, R * 1.1); gr.addColorStop(0, 'rgba(205,216,228,0.92)'); gr.addColorStop(0.6, 'rgba(132,148,166,0.9)'); gr.addColorStop(1, 'rgba(78,92,108,0.92)');
    this.outline(b); if (b.cav) { const n = 120; for (let i = n; i >= 0; i--) { const th = i / n * 2 * Math.PI, r = Shape.r(b, th) * b.cav, q = this.P({ x: b.x + r * Math.cos(th), y: b.y + r * Math.sin(th) }); if (i === n) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); } g.closePath(); }
    g.fillStyle = gr; g.fill('evenodd'); this.outline(b); g.strokeStyle = sel ? '#f0c860' : 'rgba(225,235,245,0.9)'; g.lineWidth = sel ? 2.2 : 1.4; g.stroke(); if (b.cav) { this.outline(b, b.cav); g.strokeStyle = 'rgba(225,235,245,0.75)'; g.lineWidth = 1.2; g.stroke(); }
    // the surface charge in the page: + and − marks just inside each surface, as strong as σ there
    // (one scale for the whole conductor, so a wall with next to no charge -- an empty cavity's -- shows next to no marks)
    const fc = this.f.conds.find((k) => k.id === b.id), walls = fc ? (b.cav ? [0, 1] : [0]).map((wi) => this.f.sigmaAlong(fc, wi)) : [], smax = Math.max(1e-30, ...walls.flat().map((s) => Math.abs(s.s))), held = this.marksScale(b.id, smax), big = Math.max(0.6, Math.min(1.9, Math.sqrt(smax / held))), mean = walls.length && walls[0].length ? walls[0].reduce((t, s) => t + Math.abs(s.s), 0) / walls[0].length : 0;
    if (fc) for (const wi of b.cav ? [0, 1] : [0]) { const sg = walls[wi]; if (!sg.length) continue; const fmul = wi ? b.cav : 1, inset = wi ? -6 : 6;
      const per = Math.max(1, Math.round(sg.length / Math.max(8, Math.min(40, 2 * Math.PI * R * fmul / 16)))); g.lineWidth = 1.5;
      for (let i = 0; i < sg.length; i += per) { const s = sg[i], a = Math.abs(s.s) / smax; if (a < 0.1 && Math.abs(s.s) < 0.15 * mean) continue; const r = Shape.r(b, s.th) * fmul, pp = this.P({ x: b.x + r * Math.cos(s.th), y: b.y + r * Math.sin(s.th) }), q = { x: pp.x - Math.cos(s.th) * inset, y: pp.y + Math.sin(s.th) * inset };
        g.globalAlpha = 0.35 + 0.65 * a; g.strokeStyle = s.s > 0 ? '#ff8080' : '#80b0ff'; const m = 2.8 * big; g.beginPath(); g.moveTo(q.x - m, q.y); g.lineTo(q.x + m, q.y); if (s.s > 0) { g.moveTo(q.x, q.y - m); g.lineTo(q.x, q.y + m); } g.stroke(); } g.globalAlpha = 1; }
    g.restore(); this.objs.push(this.bodyBox(b));
    const txt = this.sc.label(b) + (b.ground ? ' (grounded)' : '');
    this.label([{ t: txt, f: '600 12px ' + Renderer.SANS }], { x: c.x, y: c.y - Shape.r(b, Math.PI / 2) * this.s }, { r: 6, key: 'c' + b.id, color: '#dfe7ef', prefer: [{ x: c.x, y: c.y - Shape.r(b, Math.PI / 2) * this.s - 12 }] });
    // "E = 0" written in the metal, where nothing else is
    if ((this.sc.opts.lines || this.sc.opts.field) && R > 30) { const cand = []; for (const f of b.cav ? [(1 + b.cav) / 2] : [0, 0.45, 0.6]) for (const a of [-90, 90, 0, 180]) { const th = a * Math.PI / 180, r = Shape.r(b, th) * f; cand.push(this.P({ x: b.x + r * Math.cos(th), y: b.y + r * Math.sin(th) })); }
      this.metalNotes = (this.metalNotes || []); this.metalNotes.push(cand); } }
  // (their size follows the charge: 1 as the bench opened, bigger when there is more charge on the surface)
  marksScale(id, smax) { const S = (this._sc = this._sc || {}), key = 'marks' + id, sid = this.b.sceneId + '|' + this.sc.opts.unit; if (!S[key] || S[key].id !== sid) S[key] = { id: sid, s: smax }; return S[key].s; }
  insulator(b, sel) { const g = this.g, c = this.P(b.pos), R = Shape.rmax(b) * this.s, pos = b.Q >= 0; g.save(); this.outline(b); const gr = g.createRadialGradient(c.x - R * 0.3, c.y - R * 0.3, R * 0.1, c.x, c.y, R); gr.addColorStop(0, 'rgba(236,196,130,0.55)'); gr.addColorStop(1, 'rgba(170,120,60,0.5)');
    g.fillStyle = gr; g.fill(); g.strokeStyle = sel ? '#f0c860' : 'rgba(236,196,130,0.9)'; g.lineWidth = sel ? 2.2 : 1.3; g.setLineDash([5, 3]); g.stroke(); g.setLineDash([]);
    // its charge, spread through it: small marks on a fixed scatter
    if (b.Q) { const n = Math.min(40, Math.max(6, Math.round(8 * Math.abs(b.Q) * Part.qScale(this.sc.opts.unit)))); g.strokeStyle = pos ? '#ffd0d0' : '#d0e2ff'; g.lineWidth = 1.2; g.beginPath();
      for (let i = 0; i < n; i++) { const fr = Math.sqrt((i + 0.5) / n), th = i * 2.39996, r = Shape.r(b, th) * 0.9 * fr, q = this.P({ x: b.x + r * Math.cos(th), y: b.y + r * Math.sin(th) }); g.moveTo(q.x - 2.2, q.y); g.lineTo(q.x + 2.2, q.y); if (pos) { g.moveTo(q.x, q.y - 2.2); g.lineTo(q.x, q.y + 2.2); } } g.stroke(); }
    g.restore(); this.objs.push(this.bodyBox(b));
    this.label([{ t: this.sc.label(b), f: '600 12px ' + Renderer.SANS }, ...(this.b.values ? [Renderer.val(' ' + this.qText(b.Q, this.sc.opts.unit))] : [])], { x: c.x, y: c.y - Shape.r(b, Math.PI / 2) * this.s }, { r: 6, key: 'i' + b.id, color: '#f3d2a0', prefer: [{ x: c.x, y: c.y - Shape.r(b, Math.PI / 2) * this.s - 12 }] }); }
  gauss(b, sel) { const g = this.g; g.save(); this.outline(b); g.fillStyle = 'rgba(240,200,96,0.05)'; g.fill(); g.strokeStyle = sel ? '#ffe08a' : 'rgba(240,200,96,0.85)'; g.lineWidth = sel ? 2.4 : 1.8; g.setLineDash([7, 5]); g.stroke(); g.restore();
    const top = this.P({ x: b.x, y: b.y + Shape.r(b, Math.PI / 2) }); const phi = this.b.shows('flux') ? this.gaussFlux(b) : null;
    this.label([{ t: 'Φ', f: 'italic 600 15px ' + Renderer.SERIF }, ...(phi ? [Renderer.val(' = ' + Fmt.q(phi.flux, 'N·m²/C', 1e-12))] : [])], top, { r: 8, key: 'g' + b.id, color: '#ffe08a', prefer: [{ x: top.x, y: top.y - 14 }] }); }
  gaussFlux(b) { const key = this.b.rev + ':' + b.id; if (this._gk !== key) { this._gk = key; this._gf = { flux: this.f.flux(b), q: this.f.enclosed(b) }; } return this._gf; }
  uniformBadge(u, sel) { const g = this.g, x = this.w - 150, y = 50, L = 34, a = V.polar(u.ang); g.save(); g.fillStyle = 'rgba(15,23,34,0.82)'; g.strokeStyle = sel ? '#f0c860' : 'rgba(255,255,255,0.14)'; g.beginPath(); g.rect(x - 8, y - 18, 148, 36); g.fill(); g.stroke(); g.restore();
    this.boxes.push({ x0: x - 8, y0: y - 18, x1: x + 140, y1: y + 18 }); const c = { x: x + 18, y }; this.arrow({ x: c.x - a.x * L / 2, y: c.y + a.y * L / 2 }, { x: c.x + a.x * L / 2, y: c.y - a.y * L / 2 }, '#bfe3ff', 2); this.lines.pop();
    this.runs([...Renderer.sym('E', '0', { vec: true }), ...(this.b.values ? [Renderer.val(' = ' + Fmt.q(u.E, 'N/C'))] : [])], x + 40, y, { color: '#bfe3ff' }); }

  // ---------------------------------------------------------------- vector layers
  // One scale (length on screen per unit) for a whole family of arrows, F or E, so that lengths are in proportion to the values.
  // It is set when a bench opens (the longest arrow `len` long, so that a quarter of it still shows past the charge) and then HELD, so a force that grows is an arrow that grows.
  // It changes only when the longest arrow would no longer fit (over `most`) or could not be seen, never while something is
  // being dragged, always for every arrow together, and the bench says so (say + the scale bar).
  scaleFor(key, maxMag, len, most) { const b = this.b, S = (this._sc = this._sc || {}), id = b.sceneId + '|' + this.sc.opts.unit; let c = S[key]; const seen = maxMag > 1e-29;
    if (!c || c.id !== id) { if (!seen) return c ? c.k : len; c = S[key] = { id, k: len / maxMag, note: '' }; return c.k; }
    const L = c.k * maxMag; if (b.dragging || b.typing || !seen || (L <= most && L >= len * 0.12)) return c.k;
    const was = c.k; c.k = (L > most ? most * 0.7 : len) / maxMag; const r = was / c.k, n = Fmt.num(r > 1 ? r : 1 / r, 1), what = key[0] === 'F' ? 'force' : 'field'; c.note = 'new scale';
    b.say('The ' + what + ' got too ' + (r > 1 ? 'strong' : 'weak') + ' for the old scale: every ' + what + ' arrow is now drawn ' + n + ' times ' + (r > 1 ? 'shorter' : 'longer') + '.'); return c.k; }
  // The field at P runs over a far wider range than the forces of one bench (one drag past a charge is a factor of 1000), so its
  // scale is set when the bench opens and never changed. Up to about half of the longest arrow that fits, the length is in
  // proportion to |E|; beyond that it goes on growing, ever more slowly, and the scale bar says so ("compressed"). Whatever
  // is done is done to every arrow of the picture at once, so the parts still add up to the net field, and the bar (redrawn
  // for the picture as it is) measures them all. `m` is |E|, `big` the strongest arrow of the picture.
  fieldScale(key, m, big, len, most) { const S = (this._sc = this._sc || {}), id = this.b.sceneId + '|' + this.sc.opts.unit; let c = S[key];
    if (!c || c.id !== id) { if (!(big > 1e-29)) return c ? c.now : len; c = S[key] = { id, k: len / big, note: '' }; }
    const bend = (x, knee, top) => (x <= knee ? 1 : (knee + (top - knee) * (1 - 1 / (1 + 0.6 * Math.log(x / knee)))) / x), x = c.k * big, low = 0.2 * len;
    let f = Math.min(bend(c.k * m, 0.55 * most, most), bend(x, 0.9 * most, 1.35 * most)); if (x > 0 && x < low) f = Math.pow(low / x, 0.75);
    c.note = f < 0.999 ? 'strong field: compressed' : f > 1.001 ? 'weak field: enlarged' : ''; c.now = c.k * f; return c.now; }
  get longest() { return 0.6 * Math.min(this.w, this.h); }
  // the scale bar, lower left: how long an arrow of a round value is (hidden values and 3D: only that the scale is a new one)
  scaleBar(b, list) { const g = this.g; let y = this.h - 16; for (const [key, unit, col, show] of list) { const c = this._sc && this._sc[key]; if (!c) continue; const ck = c.now || c.k; let v = 0, text = '', L = 0;
      if (show && !this.is3) { const raw = 90 / ck, p = Math.pow(10, Math.floor(Math.log10(raw))); v = [5, 2, 1].map((m) => m * p).find((x) => x <= raw); L = v * ck; text = Fmt.sci(v, 1) + ' ' + unit; }
      if (c.note) text += text ? ' (' + c.note + ')' : key[0] + ' arrows: ' + c.note; if (!text || (this.w < 420 && list.length > 1 && !c.note)) continue; const run = [{ t: text, f: '600 11px ' + Renderer.SANS }], w = this.runsWidth(run) + (L ? L + 8 : 0) + 14;
      g.save(); g.fillStyle = 'rgba(15,23,34,0.78)'; g.fillRect(8, y - 9, w, 18); if (L) { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(15, y); g.lineTo(15 + L, y); g.moveTo(15, y - 4); g.lineTo(15, y + 4); g.moveTo(15 + L, y - 4); g.lineTo(15 + L, y + 4); g.stroke(); } g.restore();
      this.runs(run, 15 + (L ? L + 8 : 0), y, { color: col, halo: 0.01 }); this.boxes.push({ x0: 8, y0: y - 9, x1: 8 + w, y1: y + 9 }); this.reserved = this.boxes.length; y -= 21; } return y; }
  vecTo(from, vec, k) { const c = this.P(from); return { a: c, b: { x: c.x + vec.x * k, y: c.y - vec.y * k } }; }
  srcName(id) { const p = this.sc.get(id); if (!p) return ['?', '']; if (p.kind === 'charge') return [id.replace(/^\D+/, ''), Renderer.lt(p.q)]; if (p.kind === 'uniform') return ['0', '#bfe3ff'];
    return [Renderer.source(this.sc, p), p.kind === 'conductor' ? '#c4d0dc' : Renderer.lt(p.Q != null ? p.Q : p.sigma || 1)]; }
  // the word under F or E for the part that makes it: E_metal is the field of the charge that sits on the metal
  static source(sc, p) { return { rod: 'rod', ring: 'ring', plates: p.n === 1 ? 'sheet' : 'plates', conductor: 'metal', insulator: 'insulator', uniform: '0' }[p.kind] + (sc.ofKind(p.kind).length > 1 ? (p.id.match(/\d+$/) || [''])[0] : ''); }
  forces(b) { const f = this.f, sc = this.sc, sel = b.selected, list = sc.charges.map((c) => ({ c, F: f.forceOn(c.id) })).filter((x) => x.F), max = Math.max(1e-30, ...list.map((x) => V.len(x.F.net)), ...(sel && sel.kind === 'charge' ? list.filter((x) => x.c === sel).flatMap((x) => x.F.parts.map((p) => Math.hypot(p.F.x, p.F.y))) : []));
    const k = this.scaleFor('F', max, 0.4 * this.longest, this.longest), tip = sc.opts.tip; this.hasF = list.length > 0 && max > 1e-29;
    for (const { c, F } of list) { const mine = sel === c; let at = { x: c.x, y: c.y };
      if (mine) for (const part of F.parts) { const m = V.len(part.F); if (m * k < 2) continue; const [nm, col] = this.srcName(part.id), from = tip ? at : { x: c.x, y: c.y }, seg = this.vecTo(from, part.F, k), cn = c.id.replace(/^\D+/, ''), fs = /^\d+$/.test(nm) ? nm + cn : nm + ',' + cn;
        this.arrow(seg.a, seg.b, col, 1.8, { alpha: 0.95, dash: tip ? [] : [] }); this.label(Renderer.sym('F', fs, { vec: true, px: 14 }), seg.b, { r: 8, key: 'F' + part.id + c.id, color: col });
        if (tip) at = { x: at.x + part.F.x * k / this.s, y: at.y + part.F.y * k / this.s }; }
      const seg = this.vecTo(c, F.net, k); if (Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y) < 2) continue; this.arrow(seg.a, seg.b, Renderer.C.net, mine ? 3 : 2.4, { glow: mine });
      this.label([...Renderer.sym('F', 'net', { vec: true, px: 14 }), ...(mine && b.shows('F') ? [Renderer.val(' = ' + Fmt.q(V.len(F.net), 'N'))] : [])], seg.b, { r: 8, key: 'Fn' + c.id, color: Renderer.C.net }); } }
  fieldAtP(b, P) { const fa = b.fieldAt(P.x, P.y, P.z), E = fa.E, parts = fa.parts, m = V.len(E), max = Math.max(1e-30, m, ...parts.map((p) => V.len(p.E))), k = this.fieldScale('E', m, max, 62, this.longest), tip = this.sc.opts.tip; let at = { x: P.x, y: P.y };
    if (parts.length > 1) for (const part of parts) { const pm = V.len(part.E); if (pm * k < 2) continue; const [nm, col] = this.srcName(part.id), seg = this.vecTo(tip ? at : P, part.E, k);
      this.arrow(seg.a, seg.b, col, 1.7, { alpha: 0.9 }); this.label(Renderer.sym('E', nm, { vec: true, px: 14 }), seg.b, { r: 8, key: 'E' + part.id, color: col }); if (tip) at = { x: at.x + part.E.x * k / this.s, y: at.y + part.E.y * k / this.s }; }
    const seg = this.vecTo(P, E, k); if (m * k >= 2) this.arrow(seg.a, seg.b, Renderer.C.field, 3, { glow: true });
    this.label([...Renderer.sym('E', '', { vec: true, px: 15 }), ...(b.shows('E') ? [Renderer.val(' = ' + Fmt.q(m, 'N/C', 1e-9))] : [])], m * k >= 2 ? seg.b : this.P(P), { r: 9, key: 'Enet', color: Renderer.C.field }); }
  // the separation vector the bench shows: from the source to the charge that feels the force (the selected one), or to P
  static pair(b) { let s = b.selected, t = b.target && b.scene.get(b.target); if (s && s.kind === 'probe') { t = s; s = b.sourceOfP; } if (!s || s.kind !== 'charge' || !t || t === s) return null; const n = (p) => (p.kind === 'probe' ? 'P' : p.id.replace(/^\D+/, ''));
    const [from, to] = t.kind === 'probe' ? [s, t] : [t, s]; return { from, to, sub: n(from) + n(to) }; }
  vectors(b) { const sel = b.selected; if (!sel || !['charge', 'probe'].includes(sel.kind)) return; const pr = Renderer.pair(b), t = pr && (pr.from === sel ? pr.to : pr.from), nm = (p) => (p.kind === 'probe' ? 'P' : p.id.replace(/^\D+/, '')); const O = this.P({ x: 0, y: 0 }), C = Renderer.C, sub = nm(sel);
    const g = this.g; g.save(); g.fillStyle = '#cfd8e2'; g.beginPath(); g.arc(O.x, O.y, 2.5, 0, 2 * Math.PI); g.fill(); g.restore(); this.keep(O, 4); this.label([{ t: 'O', f: 'italic 600 13px ' + Renderer.SERIF }], O, { r: 6, key: 'O', color: '#cfd8e2' });
    const pc = this.P(sel); this.arrow(O, pc, C.pvec, 1.5, { dash: [5, 4] }); this.label(Renderer.sym('r', sub, { vec: true, px: 14 }), { x: (O.x + pc.x) / 2, y: (O.y + pc.y) / 2 }, { r: 6, key: 'rv' + sel.id, color: C.pvec });
    if (!t) return; const tc = this.P(t), tn = nm(t); this.arrow(O, tc, C.pvec, 1.5, { dash: [5, 4] }); this.label(Renderer.sym('r', tn, { vec: true, px: 14 }), { x: (O.x + tc.x) / 2, y: (O.y + tc.y) / 2 }, { r: 6, key: 'rt' + t.id, color: C.pvec });
    const a0 = this.P(pr.from.pos), a1 = this.P(pr.to.pos), col = Renderer.lt(pr.from.q); this.arrow(a0, a1, col, 2); this.label(Renderer.sym('r', pr.sub, { vec: true, px: 14 }), { x: (pc.x + tc.x) / 2, y: (pc.y + tc.y) / 2 }, { r: 6, key: 'rs' + sel.id, color: col });
    const d = Math.hypot(tc.x - pc.x, tc.y - pc.y); if (d > 30) { const u = { x: (a1.x - a0.x) / d, y: (a1.y - a0.y) / d }, L = Math.min(0.01 * this.s, d * 0.4), s0 = { x: a0.x + u.x * 14, y: a0.y + u.y * 14 }, s1 = { x: s0.x + u.x * L, y: s0.y + u.y * L };
      this.arrow({ x: s0.x - u.y * 7, y: s0.y + u.x * 7 }, { x: s1.x - u.y * 7, y: s1.y + u.x * 7 }, '#ffffff', 2.2); this.label(Renderer.sym('r', pr.sub, { hat: true, px: 14 }), { x: s1.x - u.y * 7, y: s1.y + u.x * 7 }, { r: 7, key: 'rh' + sel.id, color: '#ffffff' }); } }
  // a part that may move only along x or only along y: its track; and the place of a point thing while it is dragged
  track(p) { const b = this.b; if (p.kind !== 'charge' && p.kind !== 'probe') return; const fx = b.canEdit(p, 'x'), fy = b.canEdit(p, 'y'), c = this.P(p), g = this.g;
    if (fx !== fy) { g.save(); g.strokeStyle = 'rgba(240,200,96,0.55)'; g.lineWidth = 1.2; g.setLineDash([2, 5]); if (fx) this.line({ x: 0, y: c.y }, { x: this.w, y: c.y }); else this.line({ x: c.x, y: 0 }, { x: c.x, y: this.h }); g.restore(); }
    if (b.dragging) this.label([Renderer.val('(' + Fmt.num(p.x * 100, 2) + ', ' + Fmt.num(p.y * 100, 2) + ') cm')], c, { r: 16, key: 'at', color: '#f0c860', inside: true }); }
  handles(p) { const g = this.g; if (!this.is3) this.track(p); for (const h of Handles.of(p)) { if (!this.b.canHandle(p, h.key)) continue; const c = this.P(h.at); g.save(); g.beginPath(); g.arc(c.x, c.y, 5.5, 0, 2 * Math.PI); g.fillStyle = '#f0c860'; g.fill(); g.strokeStyle = 'rgba(10,17,25,0.9)'; g.lineWidth = 1.4; g.stroke(); g.restore(); this.keep(c, 7); } }

  // ---------------------------------------------------------------- read-outs
  readout(b) { const P = b.scene.probe, vm = b.scene.volt, rows = [], f = this.f; if (!P && !vm) return;
    if (P) { const E = b.fieldAt(P.x, P.y, P.z).E; rows.push([...Renderer.sym('E', 'P', { px: 13 }), Renderer.val(' = ' + (b.shows('E') ? Fmt.q(V.len(E), 'N/C', 1e-9) : '?'))]); if (b.tells('V')) rows.push([...Renderer.sym('V', 'P', { px: 13 }), Renderer.val(' = ' + (b.shows('V') ? Fmt.q(f.V(P.x, P.y, P.z), 'V', 1e-9) : '?'))], [{ t: b.zeroOfV, f: '600 11px ' + Renderer.SANS }]); }
    if (vm) { const dV = f.V(vm.bx, vm.by, vm.bz) - f.V(vm.ax, vm.ay, vm.az); rows.push([{ t: 'ΔV', f: 'italic 600 13px ' + Renderer.SERIF }, Renderer.val(' = ' + (b.shows('dV') ? Fmt.q(dV, 'V', 1e-9) : '?'))]); }
    const g = this.g, lh = 19, wmax = Math.max(...rows.map((r) => this.runsWidth(r))), w = wmax + 18, h = rows.length * lh + 10, x = this.w - w - 10, y = this.h - h - 10;
    g.save(); g.fillStyle = 'rgba(15,23,34,0.84)'; g.strokeStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, 7); else g.rect(x, y, w, h); g.fill(); g.stroke(); g.restore();
    rows.forEach((r, i) => this.runs(r, x + 9, y + 5 + lh / 2 + i * lh, { color: '#e6edf3', halo: 0.01 })); this.boxes.push({ x0: x, y0: y, x1: x + w, y1: y + h }); this.reserved = Math.max(this.reserved, this.boxes.length); }
  bars(b) { const o = b.scene.opts, d = this.is3 ? '3' : '', list = []; if (o.forces && this.hasF) list.push(['F' + d, 'N', Renderer.C.net, b.shows('F')]); if (o.field && b.scene.probe) list.push(['E' + d, 'N/C', Renderer.C.field, b.shows('E')]); const y = this.scaleBar(b, list); if (o.grid && !this.is3) this.gridKey(y); }
  noticeBar(b) { const n = b.notice; if (!n) return false; const age = Date.now() - n.t; if (age > 4500) { b.notice = null; return false; } const g = this.g; g.save(); g.font = '600 12px ' + Renderer.SANS; const tw = Math.min(this.w - 40, g.measureText(n.text).width + 24), x = (this.w - tw) / 2, y = 42;
    g.globalAlpha = Math.min(1, (4500 - age) / 600); g.fillStyle = 'rgba(10,17,25,0.9)'; g.fillRect(x, y, tw, 28); g.fillStyle = '#f3e3b3'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n.text, this.w / 2, y + 14.5, tw - 16); g.restore(); return true; }
  emptyHint() { this.text('Use + Add to put charges on the bench, or start from a preset.', this.w / 2, this.h / 2, { font: '500 13px ' + Renderer.SANS, color: 'rgba(220,230,240,0.8)' }); }
}
