// =====================================================================
// Renderer3D -- the same bench in perspective, through the shared G3 kit
// (tools/g3-kit.js, inlined by tools/sim-script.py). The slice (the page,
// z = sliceZ) is a translucent floor carrying the 2D picture's field
// lines. Wires are copper tubes, loops and coils depth-cued rings (the far
// side dimmer and thinner, so a ring seen edge-on overlaps itself
// correctly), a solenoid its helix of turns, a bar magnet a shaded
// cylinder (S half blue, N half red). Things are painted far to near.
// Vectors are true 3D arrows (cone heads that foreshorten and show their
// dark base when they point away), the net B at P with dashed x, y, z
// legs. "3D lines" adds sparse true field lines in space. The right-hand
// rule is drawn for real: a curled arrow from the first vector toward the
// second, and the thumb along their cross product.
// Labels go through the 2D renderer's placement (no label over another).
// =====================================================================
class Renderer3D extends Renderer {
  static FLOOR = '#7fa6d0';
  P(p) { return this.cam.project({ x: p.x, y: p.y, z: p.z || 0 }); }
  draw(g, bench, tool) { const sc = bench.scene, opts = sc.opts; this.g = g; this.b = bench; this.v = bench.view; this.sc = sc; this.f = bench.field; this.w = bench.view.w; this.h = bench.view.h; this.tool = tool; this.is3 = true; this.z0 = opts.sliceZ || 0;
    const cam = (this.cam = bench.cam); this.s = cam.s0; this.capBox = null; this.labels = []; this.lines = []; this.seen = new Set(); this.objs = [];
    const ov = bench.overlay; this.boxes = [{ x0: 0, y0: 0, x1: Math.max(300, ov ? ov.x1 : 0), y1: Math.max(66, ov ? ov.y1 : 0) }, { x0: this.w - 132, y0: 0, x1: this.w, y1: 36 }]; this.reserved = 2;
    this.bg(); const vis = bench.view.visible, F = bench.forces(), sel = bench.selected; this.R = Math.max(vis.x1 - vis.x0, vis.y1 - vis.y0) / 2; this.centre = { x: (vis.x0 + vis.x1) / 2, y: (vis.y0 + vis.y1) / 2, z: this.z0 };
    // what is on the far side of the page is painted first, and the page over it: you see it dimly, through the page
    const eye = this.cam.e.z >= 0 ? 1 : -1; this.eye = eye; const cur = sc.parts.filter((p) => ['wire', 'seg', 'loop', 'sol'].includes(p.kind)); this.side = -eye; for (const p of cur) this.tubesOf(p, sel === p); this.side = eye;
    this.floor(vis, opts, this.heavy(bench));
    if (opts.axes) this.axes3();
    if (opts.grid) this.arrowGrid3(vis);
    if (opts.lines3d) this.lines3d(bench);
    // sources, particles, P: far to near
    const items = []; for (const p of sc.parts) { const on = sel === p; let d = this.P(p.kind === 'particle' ? bench.live(p).r : p.pos).d, fn = null;
      switch (p.kind) { case 'wire': fn = () => this.wire3(p, on); d = -1e9; break; case 'seg': fn = () => this.seg3(p, on); break; case 'loop': fn = () => this.loop3(p, on); break; case 'sol': fn = () => this.sol3(p, on); break;
        case 'magnet': fn = () => this.magnet3(p, on); break; case 'charge': fn = () => this.moving3(p, on); break; case 'particle': fn = () => this.particle3(p, on, F); break; case 'probe': fn = () => this.probe3(p, on); break; case 'amp': fn = () => this.amp3(p, on, bench.ampere()); break; case 'uniform': case 'efield': fn = () => this.region3(p, on); d = -2e9; break; default: }
      if (fn) items.push({ d, fn }); }
    items.sort((a, b) => a.d - b.d); for (const it of items) it.fn();
    // the Amperian loop again, faint, over everything: where a coil hides it, it still shows through
    const A0 = sc.amp; if (A0) { const pcs = bench.ampere().pieces; for (const q of pcs) G3.seg(this.g, this.P(q.a), this.P(q.b), 1.2, '#f0c860', { R: this.R, dash: [6, 4], alpha: 0.4 }); }
    if (opts.forces) this.forces3(F);
    const P = sc.probe; if (opts.field && P) this.field3(bench, P);
    if (opts.rhr) this.rhr3(bench, F);
    if (sel) this.handles3(sel);
    this.triad(); this.badges(); this.readout(bench); this.reserved = this.boxes.length; this.placeLabels();
    const live = this.noticeBar(bench); if (sc.isEmpty) this.emptyHint();
    for (const k of this.memory.keys()) if (!this.seen.has(k)) this.memory.delete(k);
    g.restore(); return live; }

  // ---- the slice: a translucent floor with the 2D picture's field lines on it ----
  floor(vis, opts, H) { const g = this.g, z = this.z0, corners = [[vis.x0, vis.y0], [vis.x1, vis.y0], [vis.x1, vis.y1], [vis.x0, vis.y1]].map(([x, y]) => this.P({ x, y, z }));
    G3.surface(g, corners, Renderer3D.FLOOR, { alpha: 0.07, rim: 1, rimCol: 'rgba(127,166,208,0.35)' });
    if (this.sc.parts.some((p) => p.isCurrent)) { g.save(); g.fillStyle = 'rgba(16,26,38,0.5)'; g.beginPath(); corners.forEach((c, i) => (i ? g.lineTo(c.x, c.y) : g.moveTo(c.x, c.y))); g.closePath(); g.fill(); g.restore(); }
    if (opts.axes) { const st = this.gridStep3(); g.save(); g.lineWidth = 1; for (let k = Math.ceil(vis.x0 * 100 / st); k * st <= vis.x1 * 100; k++) { const a = this.P({ x: k * st / 100, y: vis.y0, z }), b = this.P({ x: k * st / 100, y: vis.y1, z }); g.strokeStyle = k ? 'rgba(143,180,216,0.10)' : 'rgba(143,180,216,0.22)'; this.line(a, b); }
      for (let k = Math.ceil(vis.y0 * 100 / st); k * st <= vis.y1 * 100; k++) { const a = this.P({ x: vis.x0, y: k * st / 100, z }), b = this.P({ x: vis.x1, y: k * st / 100, z }); g.strokeStyle = k ? 'rgba(143,180,216,0.10)' : 'rgba(143,180,216,0.22)'; this.line(a, b); } g.restore(); }
    if (opts.lines && H.lines) { g.save(); g.globalAlpha = opts.lines3d ? 0.4 : 0.85; this.fieldLines(H.lines.map((l) => l), true); g.restore(); } }
  fieldLines(lines, onFloor) { if (!onFloor) return super.fieldLines(lines); const z = this.z0, save = this.P; this.P = (p) => save.call(this, { x: p.x, y: p.y, z }); try { super.fieldLines(lines); } finally { this.P = save; } }
  gridStep3() { const s = this.s / 100; for (const st of [0.5, 1, 2, 5, 10, 20]) if (st * s >= 16) return st; return 50; }
  axes3() { const g = this.g, R = this.R * 0.62, major = this.gridStep3() * (this.gridStep3() < 2 ? 4 : 2) / 100;
    for (const u of [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }]) { const T = this.P(V.mul(u, R * 1.12)); this.objs.push({ x0: T.x - 22, y0: T.y - 12, x1: T.x + 22, y1: T.y + 12 }); }
    const list = [{ u: { x: 0, y: 0, z: 1 }, col: '#9bc2e6', label: '' }, { u: { x: 0, y: 1, z: 0 }, col: '#9be3b0', label: '' }, { u: { x: 1, y: 0, z: 0 }, col: '#f0b59c', label: '' }];
    G3.axes(g, (p) => this.P(p), { ext: R, major, box: { w: this.w, h: this.h, m: 18 }, fmt: (t) => Fmt.num(t * 100, 1), avoid: this.boxes.map((b) => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0 })), list });
    // (the letters go through the bench's own placement: never under the buttons)
    list.forEach((ax, i) => { const T = this.P(V.mul(ax.u, (ax._eP || R) * 1.04)); this.label([{ t: ['z', 'y', 'x'][i], f: 'italic 600 14px ' + Renderer.SERIF }, { t: i ? '' : this.w < 420 ? '' : ' (cm), out of the page', f: '600 11px ' + Renderer.SANS }], T, { r: 6, key: 'ax' + i, color: ax.col, minor: true }); }); }
  // the three directions, small, in the lower left corner: which way is out of the page from here
  triad() { const g = this.g, o = this.centre, O = this.P(o), y1 = (this.capBox ? this.capBox.y0 : this.h) - 8, W = 132, H = 74, x0 = 8, y0 = y1 - H; if (this.w < 380 || this.h < 260) return; g.save(); g.lineWidth = 1; g.fillStyle = 'rgba(15,23,34,0.8)'; g.strokeStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.rect(x0, y0, W, H); g.fill(); g.stroke(); g.restore();
    const at = { x: x0 + 36, y: y0 + 44 }, d = 0.02, L = 26, k = L / (d * O.s);
    const rows = [['z', { x: 0, y: 0, z: 1 }, '#9bc2e6'], ['y', { x: 0, y: 1, z: 0 }, '#9be3b0'], ['x', { x: 1, y: 0, z: 0 }, '#f0b59c']].map(([n, u, col]) => { const q = this.P(V.at(o, u, d)); return { n, col, dx: (q.x - O.x) * k, dy: (q.y - O.y) * k, d: V.dot(u, this.cam.e) }; }).sort((a, b) => a.d - b.d);
    for (const r of rows) { const l = Math.hypot(r.dx, r.dy), b = { x: at.x + r.dx, y: at.y + r.dy }; if (l < 7) G3.pageMark(g, at.x, at.y, 6, r.col, { out: r.d > 0, back: 'rgba(15,23,34,1)' }); else { this.arrow(at, b, r.col, 2); this.lines.pop(); }
      this.text(r.n, l < 7 ? at.x - 12 : b.x + r.dx / l * 8, l < 7 ? at.y + 10 : b.y + r.dy / l * 8, { font: 'italic 600 13px ' + Renderer.SERIF, color: r.col }); }
    this.text('z: out of', x0 + W - 6, y0 + H - 23, { font: '600 11px ' + Renderer.SANS, color: '#9bc2e6', align: 'right', halo: 3 }); this.text('the page', x0 + W - 6, y0 + H - 10, { font: '600 11px ' + Renderer.SANS, color: '#9bc2e6', align: 'right', halo: 3 });
    this.boxes.push({ x0, y0, x1: x0 + W, y1 }); }
  // B on a coarse lattice of the slice, as small 3D arrows (length on a log scale)
  arrowGrid3(vis) { const f = this.f; if (f.empty) return; const n = 9, m = 7, pts = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = { x: vis.x0 + (i + 0.5) / n * (vis.x1 - vis.x0), y: vis.y0 + (j + 0.5) / m * (vis.y1 - vis.y0), z: this.z0 }, B = f.B(p), b = V.len(B); if (b > 0 && isFinite(b) && !f.inside(p)) pts.push({ p, B, b }); }
    if (!pts.length) return; const bs = pts.map((q) => q.b).sort((a, b) => a - b), top = bs[Math.floor(bs.length * 0.9)], lo = top / 60, L = this.R * 0.09;
    pts.sort((a, b) => this.P(a.p).d - this.P(b.p).d); for (const q of pts) { const t = clamp(Math.log(q.b / lo) / Math.log(top / lo), 0, 1), u = V.mul(q.B, 1 / q.b), a = V.at(q.p, u, -L * (0.3 + 0.7 * t) / 2), c = V.at(q.p, u, L * (0.3 + 0.7 * t) / 2);
      G3.arrow3(this.g, (x) => this.P(x), a, c, '#bfe3ff', { lw: 1.3, head: 6, alpha: 0.35 + 0.6 * t, outline: false }); } }
  // a dashed line straight down (or up) to the slice, and a small shadow where it lands
  drop(p) { if (Math.abs((p.z || 0) - this.z0) < 1e-9) return; const g = this.g, a = this.P(p), b = this.P({ x: p.x, y: p.y, z: this.z0 }); G3.seg(g, a, b, 1.1, '#9ab0c6', { R: this.R, dash: [3, 3], alpha: 0.8 });
    g.save(); g.fillStyle = 'rgba(160,180,200,0.35)'; g.beginPath(); g.ellipse(b.x, b.y, 5, 2.5, 0, 0, 2 * Math.PI); g.fill(); g.restore(); this.lines.push([a.x, a.y, b.x, b.y]); }
  legs(v, col, lw, from) { const o = from, A = { x: o.x + v.x, y: o.y, z: o.z || 0 }, B = { x: o.x + v.x, y: o.y + v.y, z: o.z || 0 }, C = { x: o.x + v.x, y: o.y + v.y, z: (o.z || 0) + (v.z || 0) };
    for (const [a, b] of [[o, A], [A, B], [B, C]]) if (V.dist(a, b) > 1e-6) G3.seg(this.g, this.P(a), this.P(b), lw, col, { R: this.R, dash: [4, 3], alpha: 0.85 }); }
  arrow3w(a, b, col, lw, o) { o = o || {}; const A = this.P(a), B = this.P(b); if (Math.hypot(B.x - A.x, B.y - A.y) < 2) return B; G3.arrow3(this.g, (p) => this.P(p), a, b, col, { lw, glow: o.glow ? 8 : 0, dash: o.dash, alpha: o.alpha, head: o.head, startGap: o.gap || 0 }); this.lines.push([A.x, A.y, B.x, B.y]); return B; }
  // small white cones along a current, pointing the way it flows
  curArrows(pts, n) { const g = this.g; for (let i = 0; i < n; i++) { const k = Math.floor((i + 0.5) / n * (pts.length - 1)), a = pts[k], b = pts[Math.min(pts.length - 1, k + 1)], d = V.unit(V.sub(b, a)), L = this.R * 0.045; G3.arrow3(g, (p) => this.P(p), V.at(a, d, -L / 2), V.at(a, d, L / 2), '#fff3e0', { lw: 1.4, head: 8, outline: false }); } }
  // (only the pieces on this.side of the page: + above it, − below; a tube is cut where it goes through)
  tubeW(pts, w, col, o) { const z = this.z0, s = this.side || this.eye || 1, near = s === (this.eye || 1); let run = []; const flush = () => { if (run.length > 1) G3.tubeD(this.g, run.map((p) => this.P(p)), w, col, { R: this.R, ...(o || {}) }); run = []; };
    const on = (p) => { const h = ((p.z || 0) - z) * (this.eye || 1); return near ? h >= -1e-9 : h < -1e-9; };
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[i - 1]; if (q && on(p) !== on(q)) { const c = V.at(q, V.sub(p, q), clamp((z - (q.z || 0)) / (((p.z || 0) - (q.z || 0)) || 1), 0, 1)); run.push(c); if (on(q)) { flush(); } else { run = [c]; } } if (on(p)) run.push(p); } flush();
    if (!near) return; for (let i = 0; i + 1 < pts.length; i += Math.max(1, Math.floor(pts.length / 24))) { const A = this.P(pts[i]), B = this.P(pts[Math.min(pts.length - 1, i + Math.max(1, Math.floor(pts.length / 24)))]); this.lines.push([A.x, A.y, B.x, B.y]); } }

  // ---- sources ----
  // the copper of a current, on this.side of the page (its arrows and its label come with the near side)
  tubesOf(p, sel) { if (p.kind === 'wire') this.wire3(p, sel, true); else if (p.kind === 'seg') this.seg3(p, sel, true); else if (p.kind === 'loop') this.loop3(p, sel, true); else this.sol3(p, sel, true); }
  wire3(p, sel, only) { const d = p.axis, L = this.R * 1.25, c = p.pos, t0 = V.dot(V.sub(this.centre, c), d), pts = []; for (let i = 0; i <= 40; i++) pts.push(V.at(c, d, t0 - L + i / 40 * 2 * L));
    this.tubeW(pts, 5, sel ? '#f0c860' : Renderer.C.copper); if (only) return; if (p.I) this.curArrows(p.I > 0 ? pts : pts.slice().reverse(), 3);
    const anc = this.P(V.at(c, d, t0 + L * 0.3 * (d.z * this.eye < 0 ? -1 : 1))); this.curLabel(p, p.I, anc, { dir: p.I && this.w >= 420 && Math.abs(d.z) > 0.98 ? Renderer.way(V.mul(d, p.I)) : '' }); }
  seg3(p, sel, only) { const pts = []; for (let i = 0; i <= 20; i++) pts.push(V.at(p.A, V.sub(p.B, p.A), i / 20)); this.tubeW(pts, 5, sel ? '#f0c860' : Renderer.C.copper); if (only) return; if (p.I) this.curArrows((p.I >= 0 ? pts : pts.slice().reverse()), 2);
    for (const [q, nm] of [[p.A, 'A'], [p.B, 'B']]) { const c = this.P(q); G3.sphere(this.g, c.x, c.y, 4, '#b8692c', { shadow: false }); this.keep(c, 6); this.label([{ t: nm, f: 'italic 600 13px ' + Renderer.SERIF }], c, { r: 7, key: 'sg3' + nm + p.id, color: Renderer.C.copperLt }); }
    this.curLabel(p, p.I, this.P(p.pos)); }
  loop3(p, sel, only) { const pts = p.ring(96); pts.push(pts[0]); this.tubeW(pts, 3.6, sel ? '#f0c860' : Renderer.C.copper, { closed: false });
    if (only) return; const ord = p.I >= 0 ? pts : pts.slice().reverse(); if (p.I) this.curArrows(ord, 4); this.moveLoop3(p); const top = pts.reduce((a, q) => (this.P(q).y < this.P(a).y ? q : a), pts[0]); this.curLabel(p, p.I, this.P(top), { r: 10 }); }
  // a loop that is moving: v, and which way round the current is driven (green arrows just inside it)
  moveLoop3(p) { if (!(p.v > 0)) return; const x = this.b.forces().loops.find((q) => q.id === p.id), C = Renderer.C; if (!x) return; const B = this.arrow3w(p.pos, V.at(p.pos, p.vel, this.R * 0.26 / p.v), C.v, 2.2); this.label(Renderer.sym('v', '', { vec: true, px: 14 }), B, { r: 8, key: 'vl3' + p.id, color: C.v });
    if (!this.b.shows('emf')) return; const e = x.emf, bot = p.ring(48).reduce((a, q) => (this.P(q).y > this.P(a).y ? q : a)); this.label([{ t: 'induced ', f: '600 12px ' + Renderer.SANS }, { t: 'I', f: 'italic 600 14px ' + Renderer.SERIF }, { t: e ? ': ' + this.emfWay(p, e) : ' = 0', f: '600 12px ' + Renderer.SANS }], this.P(bot), { r: 12, key: 'ind3' + p.id, color: C.good });
    if (!e) return; const [e1, e2] = p.basis, r = p.R * 0.8, s = Math.sign(e), pts = []; for (let i = 0; i <= 64; i++) { const a = s * i / 64 * 2 * Math.PI; pts.push(V.add(p.pos, V.add(V.mul(e1, r * Math.cos(a)), V.mul(e2, r * Math.sin(a))))); } G3.tubeD(this.g, pts.map((q) => this.P(q)), 1.6, C.good, { R: this.R, plain: true, dash: [6, 4] });
    for (const i of [8, 24, 40, 56]) { const d = V.unit(V.sub(pts[i + 1], pts[i])), L = this.R * 0.05; G3.arrow3(this.g, (q) => this.P(q), V.at(pts[i], d, -L / 2), V.at(pts[i], d, L / 2), C.good, { lw: 1.6, head: 9, outline: false }); } }
  sol3(p, sel, only) { const u = p.axis, [e1, e2] = V.basis(u), turns = Math.min(p.N, 48), n = turns * 24, pts = [], sg = Math.sign(p.I) || 1;
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * 2 * Math.PI; pts.push(V.add(V.at(p.pos, u, -p.L / 2 + t * p.L), V.add(V.mul(e1, p.R * Math.cos(a)), V.mul(e2, p.R * Math.sin(a))))); }
    // a faint cylinder behind the turns, then the turns (the helix goes round the way the current does: + about the axis for I > 0)
    const cyl = []; if (!only) for (const s of [-1, 1]) { const r = this.ringPts(V.at(p.pos, u, s * p.L / 2), u, p.R, 40); G3.tubeD(this.g, r.map((q) => this.P(q)), 1, '#e0a060', { R: this.R, plain: true, alpha: 0.5 }); cyl.push(r); }
    this.tubeW(pts, 1.8, sel ? '#f0c860' : Renderer.C.copper); if (only) return; if (p.I) this.curArrows(sg > 0 ? pts : pts.slice().reverse(), 3);
    const C = this.P(p.pos), Lpx = 0.5 * Math.hypot(...['x', 'y'].map((k) => this.P(V.at(p.pos, u, p.L / 2))[k] - this.P(V.at(p.pos, u, -p.L / 2))[k])); this.objs.push({ x0: C.x - Lpx, y0: C.y - p.R * this.s * 0.8, x1: C.x + Lpx, y1: C.y + p.R * this.s * 0.8 });
    const top = this.P(V.add(p.pos, V.mul(e2, p.R * 1.2))); this.label([Renderer.word(this.sc.label(p)), ...(this.b.values ? [Renderer.val('  N = ' + p.N + ', I = ' + Fmt.num(p.I, 2) + ' A')] : [])], top, { r: 10, key: 'sol3' + p.id, color: Renderer.C.copperLt }); }
  magnet3(p, sel) { const g = this.g, u = p.axis, c = p.pos;
    if (p.shape === 'dipole') { const k = this.P(c), r = Math.max(5, Magnet.CORE * k.s); G3.sphere(g, k.x, k.y, r, '#9a8fb0'); this.arrow3w(V.at(c, u, -this.R * 0.08), V.at(c, u, this.R * 0.08), Renderer.C.m, 2.4, { head: 9 }); this.keep(k, r + 2);
      this.label(this.tellsM() ? [...Renderer.sym('μ', '', { vec: true, px: 14 }), ...this.valRun('m', Fmt.q(p.m, 'A·m²'))] : [Renderer.word(this.sc.label(p))], k, { r: r + 3, key: 'mag3' + p.id, color: Renderer.C.m }); return; }
    // the cylinder: 20 facets per half, shaded by how much each faces the light, far to near
    const [e1, e2] = V.basis(u), M = 20, quads = [], Lt = V.unit({ x: -0.4, y: -0.3, z: 0.86 });
    for (const [a0, a1, col] of [[-1, 0, [74, 128, 220]], [0, 1, [224, 82, 90]]]) for (let i = 0; i < M; i++) { const t0 = i / M * 2 * Math.PI, t1 = (i + 1) / M * 2 * Math.PI, rim = (t, a) => V.add(V.at(c, u, a * p.L / 2), V.add(V.mul(e1, p.R * Math.cos(t)), V.mul(e2, p.R * Math.sin(t))));
      const w = [rim(t0, a0), rim(t1, a0), rim(t1, a1), rim(t0, a1)], nrm = V.unit(V.add(V.mul(e1, Math.cos((t0 + t1) / 2)), V.mul(e2, Math.sin((t0 + t1) / 2)))), s = w.map((q) => this.P(q)); quads.push({ s, d: s.reduce((x, q) => x + q.d, 0) / 4, k: 0.45 + 0.55 * Math.max(0, V.dot(nrm, Lt)), col }); }
    for (const [a, col] of [[-1, [74, 128, 220]], [1, [224, 82, 90]]]) { const s = this.ringPts(V.at(c, u, a * p.L / 2), u, p.R, 24).map((q) => this.P(q)); quads.push({ s, d: s.reduce((x, q) => x + q.d, 0) / s.length, k: 0.45 + 0.55 * Math.max(0, V.dot(V.mul(u, a), Lt)), col }); }
    quads.sort((a, b) => a.d - b.d); g.save(); for (const q of quads) { g.fillStyle = 'rgb(' + q.col.map((x) => Math.round(x * q.k)).join(',') + ')'; g.strokeStyle = g.fillStyle; g.lineWidth = 0.6; g.beginPath(); q.s.forEach((t, i) => (i ? g.lineTo(t.x, t.y) : g.moveTo(t.x, t.y))); g.closePath(); g.fill(); g.stroke(); } g.restore();
    if (sel) { g.save(); g.strokeStyle = '#f0c860'; g.lineWidth = 2; for (const a of [-1, 1]) { const s = this.ringPts(V.at(c, u, a * p.L / 2), u, p.R * 1.15, 32).map((q) => this.P(q)); g.beginPath(); s.forEach((t, i) => (i ? g.lineTo(t.x, t.y) : g.moveTo(t.x, t.y))); g.stroke(); } g.restore(); }
    const all = quads.flatMap((q) => q.s); this.objs.push({ x0: Math.min(...all.map((q) => q.x)), y0: Math.min(...all.map((q) => q.y)), x1: Math.max(...all.map((q) => q.x)), y1: Math.max(...all.map((q) => q.y)) });
    for (const [a, nm, col] of [[0.5, 'N', '#ffb0b0'], [-0.5, 'S', '#b0c8ff']]) this.label([{ t: nm, f: '700 13px ' + Renderer.SANS }], this.P(V.at(c, u, a * p.L * 1.15)), { r: 6, key: 'ns' + nm + p.id, color: col });
    this.label([Renderer.word(this.sc.label(p)), ...(this.tellsM() ? this.valRun('m', Fmt.q(p.m, 'A·m²')) : []).map((r) => ({ ...r, t: '  μ' + r.t }))], this.P(V.add(c, V.mul(e2, p.R * 2))), { r: 8, key: 'mag3' + p.id, color: '#f0d0d0' }); }
  moving3(p, sel) { const c = this.P(p.pos); this.drop(p.pos); G3.sphere(this.g, c.x, c.y, 7, p.q >= 0 ? '#e0525a' : '#4a80dc'); const g = this.g; g.save(); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(c.x - 3, c.y); g.lineTo(c.x + 3, c.y); if (p.q > 0) { g.moveTo(c.x, c.y - 3); g.lineTo(c.x, c.y + 3); } g.stroke(); g.restore();
    if (sel) { g.save(); g.strokeStyle = '#f0c860'; g.lineWidth = 2; g.beginPath(); g.arc(c.x, c.y, 11, 0, 2 * Math.PI); g.stroke(); g.restore(); } this.keep(c, 9);
    if (p.v > 0) { const B = this.arrow3w(p.pos, V.at(p.pos, p.axis, this.R * 0.22), Renderer.C.v, 2.2, { gap: 8 }); this.label(Renderer.sym('v', '', { vec: true, px: 14 }), B, { r: 8, key: 'vq3' + p.id, color: Renderer.C.v }); }
    this.label([...Renderer.sym('q', Scene.num(p)), ...(this.b.values ? [Renderer.val(' ' + (p.q >= 0 ? '+' : Fmt.MINUS) + Fmt.num(Math.abs(p.q) * 1e6, 2) + ' µC')] : [])], c, { r: 9, key: 'q3' + p.id, color: p.q >= 0 ? Renderer.C.posLt : Renderer.C.negLt }); }
  particle3(p, sel, F) { const st = this.b.live(p), col = p.qe > 0 ? (p.sp === 'a' ? '#ffb15a' : '#ff6b6b') : p.qe < 0 ? '#5aa0ff' : '#b8c2cc';
    const tr = st.trail && st.trail.length > 1 ? st.trail : !this.b.motion ? Renderer.ghost(this.b, p) : null; if (this.sc.opts.path && tr && tr.length > 1) G3.tubeD(this.g, tr.map((q) => this.P(q)), this.b.motion ? 1.8 : 1.2, col, { R: this.R, plain: true, dash: this.b.motion ? null : [4, 4], alpha: this.b.motion ? 0.85 : 0.7 });
    if (st.gone) return; this.drop(st.r); const c = this.P(st.r), g = this.g; G3.sphere(g, c.x, c.y, p.sp === 'e' ? 5 : 6.5, col); if (sel) { g.save(); g.strokeStyle = '#f0c860'; g.lineWidth = 2; g.beginPath(); g.arc(c.x, c.y, 11, 0, 2 * Math.PI); g.stroke(); g.restore(); } this.keep(c, 8);
    const sp = V.len(st.v); if (sp > 0) { const B = this.arrow3w(st.r, V.at(st.r, st.v, this.R * 0.22 / sp), Renderer.C.v, 2.2, { gap: 7 }); this.label(Renderer.sym('v', '', { vec: true, px: 14 }), B, { r: 8, key: 'vp3' + p.id, color: Renderer.C.v }); }
    this.label([Renderer.word(this.sc.label(p))], c, { r: 9, key: 'pn3' + p.id, color: col }); void F; }
  probe3(p, sel) { this.drop(p); const g = this.g, c = this.P(p); g.save(); g.strokeStyle = sel ? '#f0c860' : '#f4f7fa'; g.lineWidth = 1.6; g.beginPath(); g.arc(c.x, c.y, 6.5, 0, 2 * Math.PI); g.stroke(); g.beginPath(); g.moveTo(c.x - 10, c.y); g.lineTo(c.x - 3, c.y); g.moveTo(c.x + 3, c.y); g.lineTo(c.x + 10, c.y); g.moveTo(c.x, c.y - 10); g.lineTo(c.x, c.y - 3); g.moveTo(c.x, c.y + 3); g.lineTo(c.x, c.y + 10); g.stroke(); g.restore();
    this.keep(c, 10); this.label(Renderer.sym('P', ''), c, { r: 11, key: 'P', color: '#f4f7fa' }); }
  amp3(a, sel, R) { const pcs = R.pieces, big = Math.max(1e-30, ...pcs.map((q) => Math.abs(q.Bpar))), C = Renderer.C, g = this.g;
    for (const q of pcs) { const A = this.P(q.a), B = this.P(q.b), t = Math.abs(q.Bpar) / big; G3.seg(g, A, B, 1.5, sel ? '#f0c860' : C.amp, { R: this.R, dash: [6, 4], alpha: 0.7 }); if (this.sc.opts.field && t > 0.03) G3.seg(g, this.P(V.at(q.a, V.sub(q.b, q.a), 0.2)), this.P(V.at(q.a, V.sub(q.b, q.a), 0.8)), 1.5 + 3.5 * t, q.Bpar > 0 ? C.good : C.bad, { R: this.R, alpha: 0.35 + 0.6 * t }); this.lines.push([A.x, A.y, B.x, B.y]); }
    for (const i of [0, 12, 24]) { const q = pcs[i], L = this.R * 0.04; G3.arrow3(g, (x) => this.P(x), V.at(q.mid, q.t, -L / 2), V.at(q.mid, q.t, L / 2), sel ? '#f0c860' : C.amp, { lw: 1.4, head: 9, outline: false }); }
    const nn = Ampere.frame(a).n, B = this.arrow3w(a.pos, V.at(a.pos, nn, this.R * 0.14), C.amp, 1.6, { dash: [3, 3] }); this.label(Renderer.sym('n', '', { hat: true, px: 14 }), B, { r: 7, key: 'nhat', color: C.amp });
    for (const m of R.marks) { if (m.sheet) continue; const c = this.P(m.X); g.save(); g.strokeStyle = C.good; g.lineWidth = 2; g.globalAlpha = 0.85; g.beginPath(); g.arc(c.x, c.y, 11, 0, 2 * Math.PI); g.stroke(); g.restore(); }
    const top = pcs.reduce((x, q) => (this.P(q.mid).y < this.P(x.mid).y ? q : x), pcs[0]), tc = this.P(top.mid); this.label([Renderer.word('Amperian loop  '), ...(this.b.shows('circ') ? [...Renderer.circ(13), Renderer.val(' = ' + Fmt.q(R.circ, 'T·m', 1e-15))] : [])], tc, { r: 8, key: 'amp3', color: C.amp }); }
  region3(p, sel) { if (!p.region) return; const g = this.g, z = this.z0, cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => this.P({ x: p.x + i * p.w / 2, y: p.y + j * p.h / 2, z })), isB = p.kind === 'uniform';
    G3.surface(g, cs, isB ? '#6ea0e6' : '#b48cff', { alpha: 0.1, rim: sel ? 2 : 1, rimCol: sel ? '#f0c860' : isB ? 'rgba(140,185,240,0.6)' : 'rgba(200,160,255,0.55)', dash: [6, 4] }); }

  // ---- vectors ----
  field3(b, P) { const fa = b.fieldAt(P), B = fa.B, parts = fa.parts, m = V.len(B), max = Math.max(1e-30, m, ...parts.map((p) => V.len(p.B))), k = this.scaleFor('B3', max, this.R * 0.32), tip = this.sc.opts.tip; let at = P.pos;
    if (parts.length > 1) for (const part of parts) { if (V.len(part.B) * k < 1e-4) continue; const src = this.sc.get(part.id), col = this.srcCol(src), from = tip ? at : P.pos, to = V.add(from, V.mul(part.B, k)), Bp = this.arrow3w(from, to, col, 1.7, { alpha: 0.95 });
      this.label(Renderer.sym('B', this.sc.sub(src), { vec: true, px: 14 }), Bp, { r: 8, key: 'B3' + part.id, color: col }); if (tip) at = to; }
    const to = V.add(P.pos, V.mul(B, k)), Bt = m * k > 1e-4 ? this.arrow3w(P.pos, to, Renderer.C.field, 3, { glow: true }) : this.P(P); if (m * k > 1e-4) this.legs(V.mul(B, k), 'rgba(127,224,196,0.75)', 1.1, P.pos);
    this.label([...Renderer.sym('B', '', { vec: true, px: 15 }), ...(b.shows('B') ? [Renderer.val(' = ' + Fmt.B(m, fa.zero ? Infinity : 1e-12))] : []), ...(fa.zero ? [] : this.wayRun(B))], Bt, { r: 9, key: 'Bnet3', color: Renderer.C.field }); }
  forces3(F) { const C = Renderer.C, kp = this.scaleFor('Fp3', Math.max(1e-30, ...F.particles.map((x) => V.len(x.F))), this.R * 0.28);
    for (const x of F.particles) { const p = this.sc.get(x.id), st = this.b.live(p); if (st.gone || V.len(x.F) * kp < 1e-5) continue; const B = this.arrow3w(st.r, V.add(st.r, V.mul(x.F, kp)), C.force, 2.6, { gap: 7 }); this.label([...Renderer.sym('F', '', { vec: true, px: 14 }), ...this.valRun('F', Fmt.q(V.len(x.F), 'N', 1e-40)), ...this.wayRun(x.F)], B, { r: 8, key: 'Fp3' + x.id, color: C.force }); }
    const ks = this.scaleFor('Fs3', Math.max(1e-30, ...F.segs.map((x) => V.len(x.F)), ...F.loops.flatMap((l) => l.sides.map((s) => V.len(s.F)))), this.R * 0.28);
    for (const x of F.segs) { const p = this.sc.get(x.id); if (V.len(x.F) * ks < 1e-5) continue; const B = this.arrow3w(p.pos, V.add(p.pos, V.mul(x.F, ks)), C.force, 2.8, { glow: true }); this.label([...Renderer.sym('F', '', { vec: true, px: 14 }), ...this.valRun('F', Fmt.q(V.len(x.F), 'N', 1e-30)), ...this.wayRun(x.F)], B, { r: 8, key: 'Fs3' + x.id, color: C.force }); }
    const kw = this.scaleFor('Fw3', Math.max(1e-30, ...F.wires.map((x) => V.len(x.perL))), this.R * 0.22);
    for (const x of F.wires) { const p = this.sc.get(x.id); if (V.len(x.perL) * kw < 1e-5) continue; const B = this.arrow3w(p.pos, V.add(p.pos, V.mul(x.perL, kw)), C.force, 2.4); this.label([...Renderer.sym('F', '', { vec: true, px: 14 }), { t: '/L', f: 'italic 600 13px ' + Renderer.SERIF }, ...this.valRun('F', Fmt.q(V.len(x.perL), 'N/m', 1e-30))], B, { r: 8, key: 'Fw3' + x.id, color: C.force }); }
    for (const x of F.loops) { const p = this.sc.get(x.id); for (const s of x.sides) if (V.len(s.F) * ks > 1e-4) this.arrow3w(s.mid, V.add(s.mid, V.mul(s.F, ks)), C.force, 2.2);
      this.mTau(p, x); }
    for (const x of F.dipoles) this.mTau(this.sc.get(x.id), x); }
  // a coil's or magnet's moment m (orange) and the torque on it τ (pink), from its centre
  mTau(p, x) { const C = Renderer.C, mm = V.len(x.m), tm = V.len(x.tau), L = this.R * 0.26;
    if (mm > 0 && p.kind === 'loop' && this.tellsM()) { const B = this.arrow3w(p.pos, V.at(p.pos, x.m, L / mm), C.m, 2.4); this.label([...Renderer.sym('μ', '', { vec: true, px: 14 }), ...this.valRun('m', Fmt.q(mm, 'A·m²'))], B, { r: 8, key: 'm3' + p.id, color: C.m }); }
    if (tm > 1e-12) { const B = this.arrow3w(p.pos, V.at(p.pos, x.tau, L * 0.9 / tm), C.torque, 2.6, { glow: true }); this.label([...Renderer.sym('τ', '', { vec: true, px: 15 }), ...this.valRun('tau', Fmt.q(tm, 'N·m', 1e-30)), ...this.wayRun(x.tau)], B, { r: 8, key: 'tau3' + p.id, color: C.torque }); } }
  // ---- the right-hand rule, drawn in 3D ----
  rhr3(b, F) { const it = RHR.of(b, F); if (!it) return; const C = Renderer.C, g = this.g, P = (x) => this.P(x), R = this.R * 0.09;
    const curl = (c, d, col, sign) => { const u = V.unit(d), [e1, e2] = V.basis(u), pts = []; for (let i = 0; i <= 40; i++) { const a = sign * i / 40 * 1.7 * Math.PI; pts.push(V.add(c, V.add(V.mul(e1, R * Math.cos(a)), V.mul(e2, R * Math.sin(a))))); }
      G3.tubeD(g, pts.map(P), 2.2, col, { R: this.R, plain: true }); const a = pts[pts.length - 3], z = pts[pts.length - 1]; G3.arrow3(g, P, a, V.at(a, V.sub(z, a), 1.6), col, { lw: 2.2, head: 9, outline: false }); };
    if (it.kind === 'curl') { const d = V.mul(it.dir, it.sign), c = V.at(it.at, d, this.R * 0.05); curl(c, d, C.field, 1); this.arrow3w(V.at(c, d, -this.R * 0.12), V.at(c, d, this.R * 0.16), C.gold, 2.4, { dash: [5, 3] }); }
    else if (it.kind === 'thumb') { const d = V.unit(it.dir); curl(it.at, d, C.copperLt, 1); const B = this.arrow3w(it.at, V.at(it.at, d, this.R * 0.3), C.gold, 2.6, { dash: [5, 3] }); this.label([{ t: 'thumb', f: '600 12px ' + Renderer.SANS }], B, { r: 7, key: 'thumb', color: C.gold }); }
    else { const a = V.unit(it.a), bb = V.unit(it.b), n = V.cross(a, bb), s = V.len(n); if (s > 1e-6) { const e2 = V.unit(V.cross(n, a)), ang = Math.atan2(V.dot(bb, e2), V.dot(bb, a)), pts = [];
        for (let i = 0; i <= 30; i++) { const t = i / 30 * ang * 0.85; pts.push(V.add(it.at, V.add(V.mul(a, R * 1.6 * Math.cos(t)), V.mul(e2, R * 1.6 * Math.sin(t))))); } G3.tubeD(g, pts.map(P), 2, C.gold, { R: this.R, plain: true });
        const q = pts[pts.length - 3], z = pts[pts.length - 1]; G3.arrow3(g, P, q, V.at(q, V.sub(z, q), 1.6), C.gold, { lw: 2, head: 9, outline: false });
        const th = V.unit(n), B = this.arrow3w(it.at, V.at(it.at, th, this.R * 0.3), C.gold, 2.4, { dash: [5, 3] }); this.label([{ t: 'thumb: ', f: '600 12px ' + Renderer.SANS }, ...Renderer.sym(it.part.kind === 'loop' || it.part.kind === 'magnet' ? 'μ' : it.part.kind === 'seg' ? 'L' : 'v', '', { vec: true, px: 13 }), { t: ' × ', f: '600 12px ' + Renderer.SANS }, ...Renderer.sym('B', '', { vec: true, px: 13 })], B, { r: 7, key: 'thumbx', color: C.gold });
        if (it.part.kind === 'particle' || it.part.kind === 'seg') { const B2 = this.arrow3w(it.at, V.at(it.at, V.unit(it.b), this.R * 0.2), '#9cc6ff', 2, { gap: 6 }); this.label(Renderer.sym('B', '', { vec: true, px: 14 }), B2, { r: 7, key: 'rhB', color: '#9cc6ff' }); } } }
    this.rhrCaption(it); }
  handles3(p) { for (const h of Handles.of3(p, this.b)) { const c = this.P(h.at), g = this.g; if (h.stem) G3.seg(g, this.P(h.stem), c, 1.2, '#f0c860', { R: this.R, alpha: 0.7 }); g.save(); g.beginPath(); g.arc(c.x, c.y, 5.5, 0, 2 * Math.PI); g.fillStyle = '#f0c860'; g.fill(); g.strokeStyle = 'rgba(10,17,25,0.9)'; g.lineWidth = 1.4; g.stroke(); g.restore(); this.keep(c, 7);
      if (h.key === 'z') this.label([{ t: '↕ z', f: '600 11px ' + Renderer.MONO }], c, { r: 8, key: 'zh', color: '#f0c860', minor: true }); } }
  lines3d(b) { const vis = b.view.visible, key = b.rev + '|' + b.scene.opts.density + '|' + Math.round(this.R * 1000); if (this._l3k !== key) { this._l3k = key; try { this._l3 = Lines3D.run(b.field, b.scene, this.centre, this.R); } catch (e) { this._l3 = []; } }
    const g = this.g; for (const ln of this._l3) G3.tubeD(g, ln.pts.map((p) => this.P(p)), 1.3, '#a9c8ee', { R: this.R, plain: true, fade: 0.7 });
    g.save(); g.strokeStyle = 'rgba(200,222,246,0.9)'; g.lineWidth = 1.4; g.beginPath(); for (const ln of this._l3) { const pts = ln.pts; if (pts.length < 8) continue; for (const f of [0.3, 0.7]) { const i = Math.floor(pts.length * f), a = this.P(pts[i]), c = this.P(pts[i + 1]), l = Math.hypot(c.x - a.x, c.y - a.y) || 1, ux = (c.x - a.x) / l, uy = (c.y - a.y) / l;
      g.moveTo(c.x - ux * 6 + uy * 3.5, c.y - uy * 6 - ux * 3.5); g.lineTo(c.x, c.y); g.lineTo(c.x - ux * 6 - uy * 3.5, c.y - uy * 6 + ux * 3.5); } } g.stroke(); g.restore(); void vis; }
}
