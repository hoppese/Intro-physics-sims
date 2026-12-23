// =====================================================================
// Renderer3D -- the same bench in perspective, through the shared G3 kit
// (tools/g3-kit.js, inlined by tools/sim-script.py). The page (z = 0) is a
// translucent floor carrying the 2D picture: field lines, equipotentials and
// the potential colours of the slice. Above and below it: point charges, P
// and the voltmeter's leads wherever their z puts them, each with a dashed
// drop line to its shadow on the page; the spread-out parts as 3D bodies;
// and the vector layers as true 3D arrows (cone heads that foreshorten and
// show their dark base when pointing away), with the x, y, z parts of the
// selected vectors drawn as dashed legs. Optional: a sparse set of true 3D
// field lines from the point charges, seeded evenly over a sphere.
// Labels go through the 2D renderer's placement (no label over another).
// =====================================================================
class Renderer3D extends Renderer {
  static FLOOR = '#7fa6d0';
  P(p) { return this.cam.project({ x: p.x, y: p.y, z: p.z || 0 }); }
  draw(g, bench, tool) { const sc = bench.scene, opts = sc.opts; this.g = g; this.b = bench; this.v = bench.view; this.sc = sc; this.f = bench.field; this.w = bench.view.w; this.h = bench.view.h; this.tool = tool; this.is3 = true;
    const cam = (this.cam = bench.cam); this.s = cam.s0; this.labels = []; this.lines = []; this.seen = new Set(); this.objs = []; this.metalNotes = [];
    // (the Snap and 2D/3D pills, the camera buttons, the zoom box)
    this.boxes = [{ x0: 0, y0: 0, x1: 300, y1: 66 }, { x0: this.w - 132, y0: 0, x1: this.w, y1: 36 }]; this.reserved = 2;
    const bg = g.createRadialGradient(this.w / 2, this.h * 0.45, 0, this.w / 2, this.h * 0.45, Math.max(this.w, this.h) * 0.75); bg.addColorStop(0, '#141f2c'); bg.addColorStop(1, '#0a1119');
    g.save(); g.fillStyle = bg; g.fillRect(0, 0, this.w, this.h); g.lineCap = 'round'; g.lineJoin = 'round';
    const heavy = this.heavy(bench), vis = bench.view.visible; this.R = Math.max(vis.x1 - vis.x0, vis.y1 - vis.y0) / 2;
    this.floor(vis, opts, heavy);
    if (opts.axes) this.axes3();
    if (opts.lines3d) this.lines3d(bench);
    for (const p of sc.parts) { if (p.kind === 'plates') this.plates3(p, bench.selId === p.id); else if (p.kind === 'rod') this.rod3(p, bench.selId === p.id); else if (p.kind === 'ring') this.ring3(p, bench.selId === p.id); }
    for (const p of sc.parts) if (p.kind === 'conductor' || p.kind === 'insulator') this.body3(p, bench.selId === p.id);
    for (const p of sc.parts) if (p.kind === 'gauss') this.gauss3(p, bench.selId === p.id);
    const sel = bench.selected; if (sel && (sel.kind === 'charge' || sel.kind === 'probe')) this.legs(sel.pos, '#9ab0c6', 1.3);
    if (opts.vectors) this.vectors3(bench);
    if (opts.forces) this.forces3(bench);
    const P = sc.probe; if (opts.field && P) this.field3(bench, P);
    // the point things, far to near, each with its drop line to the page
    const pts = []; for (const p of sc.charges) pts.push({ p, d: this.P(p).d, k: 'c' }); if (P) pts.push({ p: P, d: this.P(P).d, k: 'P' }); const vm = sc.volt; if (vm) { pts.push({ p: vm.A, d: this.P(vm.A).d, k: 'A', vm }); pts.push({ p: vm.B, d: this.P(vm.B).d, k: 'B', vm }); }
    for (const o of pts) this.drop(o.p);
    if (vm) G3.seg(g, this.P(vm.A), this.P(vm.B), 1.2, '#f0c860', { R: this.R, dash: [4, 4], alpha: 0.7 });
    pts.sort((a, b) => a.d - b.d); for (const o of pts) { if (o.k === 'c') this.charge3(o.p, sel === o.p, bench.hoverId === o.p.id); else if (o.k === 'P') this.probe3(o.p, sel === o.p); else this.lead3(o.vm, o.k, sel === o.vm); }
    if (sel) this.handles3(sel);
    if (sc.ofKind('uniform').length) this.uniformBadge(sc.ofKind('uniform')[0], sel && sel.kind === 'uniform');
    this.readout(bench); this.bars(bench); if (opts.vmap && heavy.pot) this.legend(heavy);
    this.reserved = this.boxes.length; this.placeLabels(); this.writeMetalNotes();
    const live = this.noticeBar(bench); if (sc.isEmpty) this.emptyHint();
    for (const k of this.memory.keys()) if (!this.seen.has(k)) this.memory.delete(k);
    g.restore(); return live; }

  // ---- the page: a translucent floor with the slice's picture on it ----
  floor(vis, opts, H) { const g = this.g, corners = [[vis.x0, vis.y0], [vis.x1, vis.y0], [vis.x1, vis.y1], [vis.x0, vis.y1]].map(([x, y]) => this.P({ x, y, z: 0 }));
    G3.surface(g, corners, Renderer3D.FLOOR, { alpha: 0.07, rim: 1, rimCol: 'rgba(127,166,208,0.35)' });
    if (opts.axes) { const st = this.gridStep3(), g2 = g; g2.save(); g2.lineWidth = 1; for (let k = Math.ceil(vis.x0 * 100 / st); k * st <= vis.x1 * 100; k++) { const a = this.P({ x: k * st / 100, y: vis.y0 }), b = this.P({ x: k * st / 100, y: vis.y1 }); g2.strokeStyle = k ? 'rgba(143,180,216,0.10)' : 'rgba(143,180,216,0.22)'; this.line(a, b); }
      for (let k = Math.ceil(vis.y0 * 100 / st); k * st <= vis.y1 * 100; k++) { const a = this.P({ x: vis.x0, y: k * st / 100 }), b = this.P({ x: vis.x1, y: k * st / 100 }); g2.strokeStyle = k ? 'rgba(143,180,216,0.10)' : 'rgba(143,180,216,0.22)'; this.line(a, b); } g2.restore(); }
    if (opts.vmap && H.pot) this.vmap3(H);
    if (opts.equip && H.pot) { const key = this._hk + '|' + JSON.stringify(this.b.scene.opts.cam) + JSON.stringify(this.b.pan3) + this.b.view.cx + ',' + this.b.view.cy + '|' + this.w + 'x' + this.h; if (this._ck !== key) { this._ck = key; this._cont = H.pot.contours(H.step, (p) => this.P(p), 4); }
      g.save(); g.strokeStyle = Renderer.C.equip; g.lineWidth = 1; g.globalAlpha = 0.85; for (const c of this._cont) { g.beginPath(); for (let i = 0; i < c.segs.length; i += 4) { g.moveTo(c.segs[i], c.segs[i + 1]); g.lineTo(c.segs[i + 2], c.segs[i + 3]); } g.stroke(); } g.restore(); }
    if (opts.lines && H.lines) { g.save(); g.globalAlpha = opts.lines3d ? 0.45 : 0.9; this.fieldLines(H.lines); g.restore(); }
    // the slice outlines of the bodies, where the page cuts them
    for (const p of this.sc.parts) if (p.isBody) { g.save(); this.outline(p); g.strokeStyle = p.kind === 'gauss' ? 'rgba(240,200,96,0.6)' : p.kind === 'insulator' ? 'rgba(236,196,130,0.6)' : 'rgba(225,235,245,0.55)'; g.lineWidth = 1.2; g.setLineDash([4, 3]); g.stroke(); if (p.cav) { this.outline(p, p.cav); g.stroke(); } g.restore(); } }
  gridStep3() { const s = this.s / 100; for (const st of [0.5, 1, 2, 5, 10, 20]) if (st * s >= 16) return st; return 50; }
  vmap3(H) { const p = H.pot, g = this.g, n = 4, Vs = H.Vs || 1; g.save();
    for (let j = 0; j + n < p.rows; j += n) for (let i = 0; i + n < p.cols; i += n) { const k = (j + n / 2) * p.cols + i + n / 2; if (!p.ok[k]) continue; const v = p.V[k], t = Math.tanh(Math.abs(v) / Vs); if (t < 0.03) continue;
      const x0 = p.win.x0 + i * p.dx, x1 = x0 + n * p.dx, y0 = p.win.y1 - j * p.dy, y1 = y0 - n * p.dy, q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => this.P({ x, y, z: 0 }));
      g.fillStyle = v >= 0 ? 'rgba(232,84,84,' + (0.55 * t).toFixed(3) + ')' : 'rgba(70,130,240,' + (0.55 * t).toFixed(3) + ')'; g.beginPath(); q.forEach((c, m) => (m ? g.lineTo(c.x, c.y) : g.moveTo(c.x, c.y))); g.closePath(); g.fill(); }
    g.restore(); }
  // (drawn early, under everything; the letters at the axis ends are kept as boxes the labels keep off; tick numbers only where nothing is)
  axes3() { const g = this.g, R = this.R * 0.62, major = this.gridStep3() * (this.gridStep3() < 2 ? 4 : 2) / 100;
    for (const u of [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }]) { const T = this.P(V.mul(u, R * 1.12)); this.objs.push({ x0: T.x - 22, y0: T.y - 12, x1: T.x + 22, y1: T.y + 12 }); }
    G3.axes(g, (p) => this.P(p), { ext: R, major, box: { w: this.w, h: this.h, m: 18 }, fmt: (t) => Fmt.num(t * 100, 1), avoid: this.boxes.concat(this.sc.charges.map((c) => { const p = this.P(c); return { x0: p.x - 14, y0: p.y - 14, x1: p.x + 14, y1: p.y + 14 }; })).map((b) => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0 })),
      list: [{ u: { x: 0, y: 0, z: 1 }, col: '#9bc2e6', label: 'z (cm)' }, { u: { x: 0, y: 1, z: 0 }, col: '#9be3b0', label: 'y' }, { u: { x: 1, y: 0, z: 0 }, col: '#f0b59c', label: 'x' }] }); }
  // a dashed line straight down (or up) to the page, and a small shadow where it lands
  drop(p) { if (Math.abs(p.z || 0) < 1e-9) return; const g = this.g, a = this.P(p), b = this.P({ x: p.x, y: p.y, z: 0 }); G3.seg(g, a, b, 1.1, '#9ab0c6', { R: this.R, dash: [3, 3], alpha: 0.8 });
    g.save(); g.fillStyle = 'rgba(160,180,200,0.35)'; g.beginPath(); g.ellipse(b.x, b.y, 5, 2.5, 0, 0, 2 * Math.PI); g.fill(); g.restore(); this.lines.push([a.x, a.y, b.x, b.y]); }
  // dashed x, y, z legs from the origin to point p (or from `from` along a vector)
  legs(p, col, lw, from) { const o = from || { x: 0, y: 0, z: 0 }, d = from ? p : V.sub(p, o), A = { x: o.x + d.x, y: o.y, z: o.z || 0 }, B = { x: o.x + d.x, y: o.y + d.y, z: o.z || 0 }, C = { x: o.x + d.x, y: o.y + d.y, z: (o.z || 0) + (d.z || 0) };
    for (const [a, b] of [[o, A], [A, B], [B, C]]) if (V.dist(a, b) > 1e-6) G3.seg(this.g, this.P(a), this.P(b), lw, col, { R: this.R, dash: [4, 3], alpha: 0.85 }); }

  // ---- point things ----
  charge3(p, sel, hov) { const g = this.g, c = this.P(p), u = this.sc.opts.unit, mag = Math.abs(p.q) * Part.qScale(u), r = Math.max(6, Math.min(16, (7 + 1.4 * Math.log2(1 + mag)) * c.s / this.s));
    if (sel || hov) { g.save(); g.beginPath(); g.arc(c.x, c.y, r + 5, 0, 2 * Math.PI); g.strokeStyle = sel ? 'rgba(240,200,96,0.9)' : 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.stroke(); g.restore(); }
    G3.sphere(g, c.x, c.y, r, p.q >= 0 ? '#e0525a' : '#4a80dc'); g.save(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(c.x - r * 0.42, c.y); g.lineTo(c.x + r * 0.42, c.y); if (p.q > 0) { g.moveTo(c.x, c.y - r * 0.42); g.lineTo(c.x, c.y + r * 0.42); } g.stroke(); g.restore();
    this.keep(c, r + 2); const sub = p.id.replace(/^\D+/, ''); this.label([...Renderer.sym('q', sub), ...(this.b.values ? [Renderer.val(' ' + this.qText(p.q, u))] : [])], c, { r: r + 2, key: 'q' + p.id, color: Renderer.lt(p.q), inside: true }); }
  probe3(p, sel) { const g = this.g, c = this.P(p); g.save(); g.strokeStyle = sel ? '#f0c860' : '#f4f7fa'; g.lineWidth = 1.6; g.beginPath(); g.arc(c.x, c.y, 6.5, 0, 2 * Math.PI); g.stroke(); g.beginPath(); g.moveTo(c.x - 10, c.y); g.lineTo(c.x - 3, c.y); g.moveTo(c.x + 3, c.y); g.lineTo(c.x + 10, c.y); g.moveTo(c.x, c.y - 10); g.lineTo(c.x, c.y - 3); g.moveTo(c.x, c.y + 3); g.lineTo(c.x, c.y + 10); g.stroke(); g.restore();
    this.keep(c, 10); this.label(Renderer.sym('P', ''), c, { r: 11, key: 'P', color: '#f4f7fa', inside: true }); }
  lead3(vm, k, sel) { const g = this.g, c = this.P(vm[k]), col = k === 'A' ? '#e06c6c' : '#cfd8e2'; G3.sphere(g, c.x, c.y, 6, col, { shadow: false }); if (sel) { g.save(); g.strokeStyle = '#f0c860'; g.lineWidth = 2; g.beginPath(); g.arc(c.x, c.y, 8.5, 0, 2 * Math.PI); g.stroke(); g.restore(); }
    this.keep(c, 8); this.label([{ t: k, f: 'italic 600 14px ' + Renderer.SERIF }], c, { r: 9, key: 'volt' + k, color: col }); }
  handles3(p) { for (const h of Handles.of3(p)) { const c = this.P(h.at), g = this.g; if (h.stem) G3.seg(g, this.P(h.stem), c, 1.2, '#f0c860', { R: this.R, alpha: 0.7 }); g.save(); g.beginPath(); g.arc(c.x, c.y, 5.5, 0, 2 * Math.PI); g.fillStyle = '#f0c860'; g.fill(); g.strokeStyle = 'rgba(10,17,25,0.9)'; g.lineWidth = 1.4; g.stroke(); g.restore(); this.keep(c, 7);
      this.label([{ t: '↕ z', f: '600 11px ' + Renderer.MONO }], c, { r: 8, key: 'zh', color: '#f0c860' }); } }

  // ---- spread-out charge as 3D bodies ----
  rod3(p, sel) { const [a, b] = p.ends, A = this.P(a), B = this.P(b); G3.tube(this.g, [A, B], 6, sel ? '#f0c860' : Renderer.col(p.Q)); this.lines.push([A.x, A.y, B.x, B.y]); this.objs.push({ x0: Math.min(A.x, B.x) - 4, y0: Math.min(A.y, B.y) - 4, x1: Math.max(A.x, B.x) + 4, y1: Math.max(A.y, B.y) + 4 });
    this.label([{ t: this.sc.label(p), f: '600 12px ' + Renderer.SANS }], this.P(p.pos), { r: 10, key: 'rod' + p.id, color: Renderer.lt(p.Q) }); }
  ring3(p, sel) { const a = p.axis, b = V.polar(p.ang + 90), pts = []; for (let i = 0; i <= 72; i++) { const f = i / 72 * 2 * Math.PI; pts.push(this.P({ x: p.x + p.R * Math.cos(f) * b.x, y: p.y + p.R * Math.cos(f) * b.y, z: p.R * Math.sin(f) })); }
    G3.tubeD(this.g, pts, 4, sel ? '#f0c860' : Renderer.col(p.Q), { R: p.R * 1.2, closed: true }); const ax0 = this.P(V.add(p.pos, V.mul(a, -p.R * 1.5))), ax1 = this.P(V.add(p.pos, V.mul(a, p.R * 1.5)));
    G3.seg(this.g, ax0, ax1, 1, '#c8d2dc', { R: this.R, dash: [3, 4], alpha: 0.6 }); this.label([{ t: this.sc.label(p), f: '600 12px ' + Renderer.SANS }], pts[18], { r: 9, key: 'ring' + p.id, color: Renderer.lt(p.Q) }); }
  plates3(p, sel) { const H = Math.min(0.06, this.R * 0.4);          // (the strips run 4 m into and out of the page; a piece of them is drawn)
    for (const q of p.plates) { const u = V.mul(q.u, p.L / 2), cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => this.P({ x: q.c.x + u.x * i, y: q.c.y + u.y * i, z: H * j }));
      G3.surface(this.g, cs, q.s >= 0 ? '#e05c5c' : '#4a86e0', { alpha: 0.26, rim: sel ? 2 : 1.2, rimCol: sel ? '#f0c860' : undefined }); this.label([{ t: (q.s >= 0 ? '+' : Fmt.MINUS) + 'σ', f: 'italic 600 14px ' + Renderer.SERIF }], cs[2], { r: 8, key: 'pl3' + p.id + q.s, color: Renderer.lt(q.s) }); } }
  // a body: its inflated surface as shaded quads, far to near (the near half translucent so what is inside shows)
  body3(b, sel) { const g = this.g, M = 36, K = 7, quads = [], L = V.unit({ x: -0.4, y: -0.3, z: 0.86 }), metal = b.kind === 'conductor', col = metal ? [150, 166, 184] : [222, 170, 105];
    const pt = (th, sf, f) => { const r = Shape.r(b, th) * f, cf = Math.sqrt(Math.max(0, 1 - sf * sf)); return { x: b.x + r * cf * Math.cos(th), y: b.y + r * cf * Math.sin(th), z: r * sf }; };
    for (let i = 0; i < M; i++) for (let j = -K; j < K; j++) { const t0 = i / M * 2 * Math.PI, t1 = (i + 1) / M * 2 * Math.PI, s0 = j / K, s1 = (j + 1) / K, w = [pt(t0, s0, 1), pt(t1, s0, 1), pt(t1, s1, 1), pt(t0, s1, 1)];
      const n = V.unit(V.cross(V.sub(w[1], w[0]), V.sub(w[3], w[0]))), c = { x: (w[0].x + w[2].x) / 2, y: (w[0].y + w[2].y) / 2, z: (w[0].z + w[2].z) / 2 }, nn = V.dot(n, V.sub(c, b.pos)) < 0 ? V.mul(n, -1) : n;
      const s = w.map((q) => this.P(q)); quads.push({ s, d: s.reduce((a, q) => a + q.d, 0) / 4, lit: 0.45 + 0.55 * Math.max(0, V.dot(nn, L)), front: V.dot(nn, this.cam.e) > 0 }); }
    quads.sort((a, b2) => a.d - b2.d); g.save();
    for (const q of quads) { const k = q.lit, a = q.front ? (metal ? 0.78 : 0.45) : 0.5; g.fillStyle = 'rgba(' + Math.round(col[0] * k) + ',' + Math.round(col[1] * k) + ',' + Math.round(col[2] * k) + ',' + a + ')'; g.beginPath(); q.s.forEach((c, m) => (m ? g.lineTo(c.x, c.y) : g.moveTo(c.x, c.y))); g.closePath(); g.fill(); }
    // its outline in the page, and the silhouette
    g.restore(); g.save(); this.outline(b); g.strokeStyle = sel ? '#f0c860' : metal ? 'rgba(225,235,245,0.8)' : 'rgba(236,196,130,0.85)'; g.lineWidth = sel ? 2 : 1.2; g.stroke(); g.restore();
    const top = this.P({ x: b.x, y: b.y, z: Shape.rmax(b) }); this.objs.push(this.box3(b)); this.label([{ t: this.sc.label(b) + (b.cav ? ' (hollow)' : ''), f: '600 12px ' + Renderer.SANS }], top, { r: 8, key: 'b3' + b.id, color: metal ? '#dfe7ef' : '#f3d2a0', prefer: [{ x: top.x, y: top.y - 14 }] }); }
  box3(b) { const R = Shape.rmax(b), cs = []; for (const dx of [-R, R]) for (const dy of [-R, R]) for (const dz of [-R, R]) cs.push(this.P({ x: b.x + dx * 0.8, y: b.y + dy * 0.8, z: dz * 0.8 })); return { x0: Math.min(...cs.map((c) => c.x)), y0: Math.min(...cs.map((c) => c.y)), x1: Math.max(...cs.map((c) => c.x)), y1: Math.max(...cs.map((c) => c.y)) }; }
  gauss3(b, sel) { const g = this.g, col = sel ? '#ffe08a' : '#f0c860';
    for (let j = -2; j <= 2; j++) { const sf = j / 3, pts = []; for (let i = 0; i <= 72; i++) { const th = i / 72 * 2 * Math.PI, r = Shape.r(b, th), cf = Math.sqrt(1 - sf * sf); pts.push(this.P({ x: b.x + r * cf * Math.cos(th), y: b.y + r * cf * Math.sin(th), z: r * sf })); } G3.tubeD(g, pts, j ? 1 : 1.8, col, { R: Shape.rmax(b), plain: true, dash: j ? [5, 4] : [] }); }
    for (let i = 0; i < 8; i++) { const th = i / 8 * 2 * Math.PI, r = Shape.r(b, th), pts = []; for (let k = 0; k <= 36; k++) { const f = -Math.PI / 2 + k / 36 * Math.PI; pts.push(this.P({ x: b.x + r * Math.cos(f) * Math.cos(th), y: b.y + r * Math.cos(f) * Math.sin(th), z: r * Math.sin(f) })); } G3.tubeD(g, pts, 1, col, { R: Shape.rmax(b), plain: true, dash: [5, 4], alpha: 0.7 }); }
    const top = this.P({ x: b.x, y: b.y, z: Shape.rmax(b) }), phi = this.b.shows('flux') ? this.gaussFlux(b) : null; this.objs.push(this.box3(b));
    this.label([{ t: 'Φ', f: 'italic 600 15px ' + Renderer.SERIF }, ...(phi ? [Renderer.val(' = ' + Fmt.q(phi.flux, 'N·m²/C', 1e-12))] : [])], top, { r: 8, key: 'g3' + b.id, color: '#ffe08a', prefer: [{ x: top.x, y: top.y - 14 }] }); }

  // ---- vectors: true 3D arrows; world length = value × k, k chosen so the longest is about `len` metres ----
  arrow3w(a, b, col, lw, o) { o = o || {}; const A = this.P(a), B = this.P(b); if (Math.hypot(B.x - A.x, B.y - A.y) < 2) return B; G3.arrow3(this.g, (p) => this.P(p), a, b, col, { lw, glow: o.glow ? 8 : 0, dash: o.dash, alpha: o.alpha, startGap: o.gap || 0 }); this.lines.push([A.x, A.y, B.x, B.y]); return B; }
  forces3(b) { const f = this.f, sel = b.selected, list = this.sc.charges.map((c) => ({ c, F: f.forceOn(c.id) })).filter((x) => x.F), max = Math.max(1e-30, ...list.map((x) => V.len(x.F.net)), ...(sel && sel.kind === 'charge' ? list.filter((x) => x.c === sel).flatMap((x) => x.F.parts.map((p) => V.len(p.F))) : []));
    const k = this.scaleFor('F3', max, this.R * 0.3, this.R * 1.1), tip = this.sc.opts.tip; this.hasF = list.length > 0 && max > 1e-29;
    for (const { c, F } of list) { const mine = sel === c, cn = c.id.replace(/^\D+/, ''); let at = c.pos;
      if (mine) for (const part of F.parts) { if (V.len(part.F) * k < 1e-4) continue; const [nm, col] = this.srcName(part.id), from = tip ? at : c.pos, to = V.add(from, V.mul(part.F, k)), B = this.arrow3w(from, to, col, 1.8);
        this.label(Renderer.sym('F', /^\d+$/.test(nm) ? nm + cn : nm + ',' + cn, { vec: true, px: 14 }), B, { r: 8, key: 'F3' + part.id + c.id, color: col }); if (tip) at = to; }
      const to = V.add(c.pos, V.mul(F.net, k)), B = this.arrow3w(c.pos, to, Renderer.C.net, mine ? 3 : 2.4, { glow: mine }); if (mine) this.legs(V.mul(F.net, k), 'rgba(255,209,102,0.7)', 1, c.pos);
      this.label([...Renderer.sym('F', 'net', { vec: true, px: 14 }), ...(mine && b.shows('F') ? [Renderer.val(' = ' + Fmt.q(V.len(F.net), 'N'))] : [])], B, { r: 8, key: 'Fn3' + c.id, color: Renderer.C.net }); } }
  field3(b, P) { const fa = b.fieldAt(P.x, P.y, P.z), E = fa.E, parts = fa.parts, m = V.len(E), max = Math.max(1e-30, m, ...parts.map((p) => V.len(p.E))), k = this.fieldScale('E3', m, max, this.R * 0.32, this.R * 1.1), tip = this.sc.opts.tip; let at = P.pos;
    if (parts.length > 1) for (const part of parts) { if (V.len(part.E) * k < 1e-4) continue; const [nm, col] = this.srcName(part.id), from = tip ? at : P.pos, to = V.add(from, V.mul(part.E, k)), B = this.arrow3w(from, to, col, 1.7, { alpha: 0.95 });
      this.label(Renderer.sym('E', nm, { vec: true, px: 14 }), B, { r: 8, key: 'E3' + part.id, color: col }); if (tip) at = to; }
    const to = V.add(P.pos, V.mul(E, k)), B = m * k > 1e-4 ? this.arrow3w(P.pos, to, Renderer.C.field, 3, { glow: true }) : this.P(P); if (m * k > 1e-4) this.legs(V.mul(E, k), 'rgba(127,224,196,0.75)', 1.1, P.pos);
    this.label([...Renderer.sym('E', '', { vec: true, px: 15 }), ...(b.shows('E') ? [Renderer.val(' = ' + Fmt.q(m, 'N/C', 1e-9))] : [])], B, { r: 9, key: 'Enet3', color: Renderer.C.field }); }
  vectors3(b) { const sel = b.selected; if (!sel || !['charge', 'probe'].includes(sel.kind)) return; const pr = Renderer.pair(b), t = pr && (pr.from === sel ? pr.to : pr.from), nm = (p) => (p.kind === 'probe' ? 'P' : p.id.replace(/^\D+/, '')), O = { x: 0, y: 0, z: 0 }, C = Renderer.C, sub = nm(sel), g = this.g, Op = this.P(O);
    g.save(); g.fillStyle = '#cfd8e2'; g.beginPath(); g.arc(Op.x, Op.y, 2.5, 0, 2 * Math.PI); g.fill(); g.restore(); this.keep(Op, 4); this.label([{ t: 'O', f: 'italic 600 13px ' + Renderer.SERIF }], Op, { r: 6, key: 'O3', color: '#cfd8e2' });
    const mid = (a, c) => this.P({ x: (a.x + c.x) / 2, y: (a.y + c.y) / 2, z: ((a.z || 0) + (c.z || 0)) / 2 });
    this.arrow3w(O, sel.pos, C.pvec, 1.5, { dash: [5, 4] }); this.label(Renderer.sym('r', sub, { vec: true, px: 14 }), mid(O, sel.pos), { r: 6, key: 'rv3' + sel.id, color: C.pvec });
    if (!t) return; const tn = nm(t); this.arrow3w(O, t.pos, C.pvec, 1.5, { dash: [5, 4] }); this.label(Renderer.sym('r', tn, { vec: true, px: 14 }), mid(O, t.pos), { r: 6, key: 'rt3' + t.id, color: C.pvec });
    const s = pr.from.pos, e = pr.to.pos, col = Renderer.lt(pr.from.q); this.arrow3w(s, e, col, 2, { gap: 10 }); this.label(Renderer.sym('r', pr.sub, { vec: true, px: 14 }), mid(sel.pos, t.pos), { r: 6, key: 'rs3' + sel.id, color: col });
    const d = V.sub(e, s), L = V.len(d); if (L > 0.015) { const u = V.mul(d, 1 / L), side = V.unit(V.cross(u, Math.abs(u.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 })), s0 = V.add(V.add(s, V.mul(u, 0.006)), V.mul(side, 0.006)), s1 = V.add(s0, V.mul(u, 0.01));
      const B = this.arrow3w(s0, s1, '#ffffff', 2.2); this.label(Renderer.sym('r', pr.sub, { hat: true, px: 14 }), B, { r: 7, key: 'rh3' + sel.id, color: '#ffffff' }); } }

  // ---- true 3D field lines from the point charges (sparse), traced once per bench and projected each frame ----
  lines3d(b) { const key = b.rev + '|' + b.scene.opts.density; if (this._l3k !== key) { this._l3k = key; this._l3 = Lines3D.run(b.field, b.scene); }
    const g = this.g; for (const ln of this._l3) { const pts = ln.map((p) => this.P(p)); G3.tubeD(g, pts, 1.3, '#a9c8ee', { R: this.R, plain: true, fade: 0.7 }); }
    // direction marks: one chevron part-way along each line
    g.save(); g.strokeStyle = 'rgba(200,222,246,0.85)'; g.lineWidth = 1.3; g.beginPath(); for (const ln of this._l3) { if (ln.length < 8) continue; const i = Math.floor(ln.length * 0.4), a = this.P(ln[i]), c = this.P(ln[i + 1]), l = Math.hypot(c.x - a.x, c.y - a.y) || 1, ux = (c.x - a.x) / l, uy = (c.y - a.y) / l;
      g.moveTo(c.x - ux * 6 + uy * 3.5, c.y - uy * 6 - ux * 3.5); g.lineTo(c.x, c.y); g.lineTo(c.x - ux * 6 - uy * 3.5, c.y - uy * 6 + ux * 3.5); } g.stroke(); g.restore(); }
}

// True field lines in space: each point charge sends out PER3 lines per unit of charge, from points spread evenly over a small sphere
// round it (a Fibonacci sphere: equal solid angle, so equal flux, per line). Here line density really does follow |E|.
const Lines3D = {
  PER3: 2,
  run(f, sc) { const unit = sc.opts.unit === 'µC' ? 1e-6 : 1e-9, N = Lines3D.PER3 * (sc.opts.density || 1) / unit, out = [], o = new Float64Array(3), rs = 0.004, box = 0.3;
    const srcs = sc.charges.filter((c) => c.q > 0), sinks = sc.charges.filter((c) => c.q < 0), arrive = new Map(sinks.map((c) => [c.id, []]));
    const fib = (n, k) => { const y = 1 - 2 * (k + 0.5) / n, r = Math.sqrt(1 - y * y), a = k * 2.399963; return { x: r * Math.cos(a), y: r * Math.sin(a), z: y }; };
    const trace = (p0, dir) => { const pts = [p0]; let p = p0; for (let i = 0; i < 700; i++) { f.Esum(p.x, p.y, p.z, o); const m = Math.hypot(o[0], o[1], o[2]); if (!(m > 1e-9)) break;
        let dmin = Infinity; for (const c of sc.charges) dmin = Math.min(dmin, V.dist(c.pos, p)); const h = Math.max(0.0008, Math.min(0.004, 0.25 * dmin));
        const u = { x: dir * o[0] / m, y: dir * o[1] / m, z: dir * o[2] / m }, mid = V.add(p, V.mul(u, h / 2)); f.Esum(mid.x, mid.y, mid.z, o); const m2 = Math.hypot(o[0], o[1], o[2]) || 1; p = V.add(p, { x: dir * h * o[0] / m2, y: dir * h * o[1] / m2, z: dir * h * o[2] / m2 }); pts.push(p);
        const end = (dir > 0 ? sinks : srcs).find((c) => V.dist(c.pos, p) < rs); if (end) { pts.push(end.pos); return { pts, end }; }
        if (f.metalAt(p.x, p.y, p.z)) return { pts, end: null }; if (Math.abs(p.x - sc.charges[0].x) > box || Math.abs(p.y - sc.charges[0].y) > box || Math.abs(p.z) > box) break; }
      return { pts, end: null }; };
    for (const c of srcs) { const n = Math.max(1, Math.round(N * c.q)); for (let k = 0; k < n; k++) { const u = fib(n, k), r = trace(V.add(c.pos, V.mul(u, rs)), 1); r.pts.unshift(c.pos); out.push(r.pts); if (r.end) arrive.get(r.end.id).push(V.unit(V.sub(r.pts[r.pts.length - 2], r.end.pos))); } }
    // a − charge short of lines gets the missing ones, from the directions on its sphere furthest from the lines that arrived
    for (const c of sinks) { const n = Math.max(1, Math.round(N * -c.q)), got = arrive.get(c.id); if (got.length >= n) continue; const cand = []; for (let k = 0; k < n; k++) cand.push(fib(n, k));
      const free = cand.map((u) => ({ u, d: Math.min(9, ...got.map((g) => 1 - V.dot(u, g))) })).sort((a, b) => b.d - a.d).slice(0, n - got.length);
      for (const { u } of free) { const r = trace(V.add(c.pos, V.mul(u, rs)), -1); r.pts.unshift(c.pos); out.push(r.pts); } }
    return out; },
};
