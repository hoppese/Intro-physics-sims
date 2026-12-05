// =====================================================================
// FieldLines -- the field lines in the page, after the conductors-and-
// insulators sim's model: equal flux per line, each line seeded where its
// flux is created, so lines are crowded where the field is strong.
//
// The page is a slice through a 3D world, and in a slice a point charge's
// lines spread out as 1/r while its field falls as 1/r²; so, as in every
// textbook drawing, a line starts on positive charge and ends on negative
// charge (or leaves the picture), and the NUMBER of lines is fixed by the
// charge: N lines per unit of charge (8 per nC, or per µC when the page
// counts in µC). Round a point charge the lines are spaced by equal flux,
// so they bunch on the side where the field of everything else adds.
//
//   1. Forward from every source of lines: + point charges and ring
//      crossings, + rods, the + plate of a capacitor (its count from its
//      σ, so the line density between plates matches a point charge's at
//      Flines.R0), and a uniform field (seeded where it enters the view).
//   2. Each conductor surface sends out as many lines as arrived on it
//      plus N times its own charge, spread in proportion to its surface
//      charge density where that is positive: so a neutral conductor
//      passes on every line it takes in, from the other side.
//   3. Every sink (− charge, − rod or plate, the − parts of a conductor)
//      that still has fewer lines than its count gets the missing ones,
//      traced backwards from the gaps between the lines that did arrive.
//
// Lines stop at a conductor (the field inside is zero), at a sink, where
// the field vanishes (a null point), or where they leave the view.
// =====================================================================
class FieldLines {
  static R0 = 0.06;             // m: the distance at which a plate's or a uniform field's line density matches a point charge's
  static PER = 8;               // lines per unit of charge (nC or µC): about the conductors-and-insulators sim's density
  static CAP = 420;             // most lines drawn at once (N is scaled down to fit)
  static FEW = 28;              // fewest worth drawing (N is doubled until there are this many)

  // field: Field; win: { x0, y0, x1, y1 } the view in metres; px: metres per screen pixel
  constructor(field, win, px, o) { o = o || {}; this.f = field; this.sc = field.scene; this.px = px; this.hi = o.quality !== 'lo';
    const mx = (win.x1 - win.x0) * 0.2, my = (win.y1 - win.y0) * 0.2; this.W = { x0: win.x0 - mx, y0: win.y0 - my, x1: win.x1 + mx, y1: win.y1 + my };
    const unitC = this.sc.opts.unit === 'µC' ? 1e-6 : 1e-9; this.N = FieldLines.PER * (this.sc.opts.density || 1) / unitC;
    this.rs = 7 * px;            // capture radius round a point charge (the charge glyph)
    this.o = new Float64Array(2); this.lines = []; }

  // ---------------------------------------------------------------- the sources and sinks of lines
  // Each "port" is a closed loop (or a pair of faces) round something lines start or end on: point(t) for t in [0, 1),
  // its outward normal, and how many lines it owns. Ports are built once per run.
  ports() { const f = this.f, sc = this.sc, out = [], N = this.N, rs = this.rs, inW = (p) => p.x > this.W.x0 && p.x < this.W.x1 && p.y > this.W.y0 && p.y < this.W.y1;
    const circle = (c, r) => (t) => { const a = this.a0(c) + t * 2 * Math.PI; return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) }; };
    for (const p of sc.charges) if (p.q && !p.z && inW(p)) out.push({ kind: 'pt', id: p.id, c: { x: p.x, y: p.y }, sign: Math.sign(p.q), n: Math.round(N * Math.abs(p.q)), at: circle(p, rs) });
    for (const g of sc.ofKind('ring')) if (g.Q) for (const c of g.pierce) if (inW(c)) out.push({ kind: 'pt', id: g.id, c, sign: Math.sign(g.Q), n: Math.round(N * Math.abs(g.Q) / 2), at: circle(c, rs * 0.6) });
    const faces = (a, b, off) => { const u = V.unit(V.sub(b, a)), nl = { x: -u.y, y: u.x }, L = V.dist(a, b);
      return (t) => { const side = t < 0.5 ? 1 : -1, s = (t < 0.5 ? t : t - 0.5) * 2 * L, base = { x: a.x + u.x * s, y: a.y + u.y * s }; return { x: base.x + nl.x * off * side, y: base.y + nl.y * off * side, nx: nl.x * side, ny: nl.y * side }; }; };
    for (const r of sc.ofKind('rod')) if (r.Q) { const [a, b] = r.ends; out.push({ kind: 'seg', id: r.id, a, b, sign: Math.sign(r.Q), n: Math.round(N * Math.abs(r.Q)), at: faces(a, b, 2.5 * this.px), c: r.pos }); }
    for (const pl of sc.ofKind('plates')) for (const q of pl.plates) if (q.s) { const a = { x: q.c.x - q.u.x * pl.L / 2, y: q.c.y - q.u.y * pl.L / 2 }, b = { x: q.c.x + q.u.x * pl.L / 2, y: q.c.y + q.u.y * pl.L / 2 };
      out.push({ kind: 'seg', id: pl.id, plate: q, a, b, sign: Math.sign(q.s), n: Math.round(2 * N * FieldLines.R0 * Math.abs(q.s) * pl.L), at: faces(a, b, 2.5 * this.px), c: q.c }); }
    for (const b of sc.ofKind('insulator')) if (b.Q) out.push({ kind: 'ins', id: b.id, body: b, sign: Math.sign(b.Q), n: Math.round(N * Math.abs(b.Q)), at: this.loop(b, 1, 1.5 * this.px, 1), c: b.pos });
    return out; }
  // a body's outline at f times its size, pushed `off` along its outward normal (side = +1 out of it, −1 into it)
  loop(b, f, off, side) { return (t) => { const th = t * 2 * Math.PI, r = Shape.r(b, th) * f, e = 1e-4, r1 = Shape.r(b, th + e) * f, r0 = Shape.r(b, th - e) * f, dr = (r1 - r0) / (2 * e);
      const tx = dr * Math.cos(th) - r * Math.sin(th), ty = dr * Math.sin(th) + r * Math.cos(th), tl = Math.hypot(tx, ty) || 1, nx = ty / tl * side, ny = -tx / tl * side;
      return { x: b.x + r * Math.cos(th) + nx * off, y: b.y + r * Math.sin(th) + ny * off, nx, ny }; }; }
  // where a point source's ring of seeds starts: the direction of the field of everything else there (so every symmetry of the bench is kept)
  a0(c) { if (!this._a0) this._a0 = new Map(); const k = c.x + ',' + c.y; if (this._a0.has(k)) return this._a0.get(k);
    const o = new Float64Array(3), sk = this.sc.parts.find((p) => p.kind === 'charge' && p.x === c.x && p.y === c.y); this.f.Esum(c.x, c.y, 0, o, sk ? sk.id : undefined);
    let a = Math.hypot(o[0], o[1]) > 1e-9 ? Math.atan2(o[1], o[0]) : 0; if (Math.abs(a) < 1e-9) a = 0; this._a0.set(k, a); return a; }

  // the flux table round a port: outward (sign +1) or inward (−1) flux through each of K pieces, and its total
  table(port, dirSign, K) { const tab = new Float64Array(K), o = this.o; let tot = 0; const dt = 1 / K;
    for (let k = 0; k < K; k++) { const p = port.at((k + 0.5) * dt), p2 = port.at(Math.min(0.999999, (k + 1) * dt)), p1 = port.at(k * dt), dl = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      this.f.Ef(p.x, p.y, o); const en = (o[0] * p.nx + o[1] * p.ny) * dirSign; tab[k] = Math.max(0, en) * dl + 1e-30; tot += tab[k]; }
    return { tab, tot, K }; }
  // the t of the i-th of n equal-flux slots, and the slot (0..1 of the total flux) a given t falls in
  static slotT(T, frac) { const tgt = frac * T.tot; let acc = 0, k = 0; while (k < T.K - 1 && acc + T.tab[k] < tgt) { acc += T.tab[k]; k++; } return (k + (tgt - acc) / T.tab[k]) / T.K; }
  static fracOf(T, t) { const kf = t * T.K, k = Math.min(T.K - 1, Math.floor(kf)); let acc = 0; for (let i = 0; i < k; i++) acc += T.tab[i]; return (acc + (kf - k) * T.tab[k]) / T.tot; }

  // ---------------------------------------------------------------- one line
  // trace from (x, y) along dir·E; returns { pts: [x, y, |E|, …], end }; end = { port, t } when it arrives on a sink port
  trace(x, y, dir, start) { const f = this.f, o = this.o, W = this.W, pts = [], px = this.px, hmax = (this.hi ? 3 : 6) * px, hmin = 0.35 * px, maxN = this.hi ? 2500 : 900;
    const sinks = dir > 0 ? this.sinkList : this.sourceList, rs2 = this.rs * this.rs; let regionPrev = this.regionAt(x, y), lastX = x, lastY = y, stuck = 0;
    if (start) pts.push(start.x, start.y, 0); this._pd = null;
    const dirAt = (px_, py_) => { const d2 = f.Ef(px_, py_, o), m = Math.hypot(o[0], o[1]) || 1e-30; let ux = o[0] / m, uy = o[1] / m;
      // within a few pixels of a metal surface the field is turned onto the surface normal: there it IS normal, and what is left of a
      // tangential part is the panel model's error (its surface charge is uniform on each panel), not physics
      for (const c of f.conds) { const b = c.part, dx = px_ - b.x, dy = py_ - b.y, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx), rb = Shape.r(b, th), dOut = Math.abs(d - rb), dCav = b.cav ? Math.abs(d - rb * b.cav) : Infinity, ds = Math.min(dOut, dCav), lay = 3 * this.px;
        if (ds < lay) { const nn = this.loop(b, dCav < dOut ? b.cav : 1, 0, 1)(th / (2 * Math.PI) + (th < 0 ? 1 : 0)), sg = ux * nn.nx + uy * nn.ny >= 0 ? 1 : -1, w = 1 - ds / lay; ux = (1 - w) * ux + w * sg * nn.nx; uy = (1 - w) * uy + w * sg * nn.ny; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l; } }
      return [dir * ux, dir * uy, m, d2]; };
    for (let it = 0; it < maxN; it++) { const k1 = dirAt(x, y); pts.push(x, y, k1[2]);
      if (x < W.x0 || x > W.x1 || y < W.y0 || y > W.y1) return { pts, end: null };
      if (k1[2] < 1e-6) return { pts, end: null };
      // (a null point: the field turns round from one step to the next -- the line ends there, it does not jitter about it)
      if (this._pd && it > 0 && k1[0] * this._pd[0] + k1[1] * this._pd[1] < -0.3) return { pts, end: null }; this._pd = k1;
      // arriving at a sink (a point charge or ring crossing of the right sign)
      for (const s of sinks) { if (s.kind !== 'pt') continue; const dx = x - s.c.x, dy = y - s.c.y; if (dx * dx + dy * dy < (s.r2 || rs2)) { pts.push(s.c.x, s.c.y, k1[2]); return { pts, end: { port: s, t: this.tOnCircle(s, x, y) } }; } }
      let h = Math.max(hmin, Math.min(hmax, 0.2 * Math.sqrt(k1[3]))), nx, ny;
      // (smaller steps close to a metal surface, so a line bends into it at right angles as the field does)
      for (const c of f.conds) { const b = c.part, dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy), rb = Shape.r(b, Math.atan2(dy, dx)), ds = Math.min(Math.abs(d - rb), b.cav ? Math.abs(d - rb * b.cav) : Infinity); if (ds < 4 * hmax) h = Math.max(hmin, Math.min(h, 0.4 * ds)); }
      if (this.hi) { const k2 = dirAt(x + 0.5 * h * k1[0], y + 0.5 * h * k1[1]), k3 = dirAt(x + 0.5 * h * k2[0], y + 0.5 * h * k2[1]), k4 = dirAt(x + h * k3[0], y + h * k3[1]);
        nx = x + h * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) / 6; ny = y + h * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) / 6; }
      else { const k2 = dirAt(x + 0.5 * h * k1[0], y + 0.5 * h * k1[1]); nx = x + h * k2[0]; ny = y + h * k2[1]; }
      if ((nx - x) * k1[0] + (ny - y) * k1[1] < 0.3 * h) { nx = x + h * k1[0]; ny = y + h * k1[1]; }     // a saddle or the edge of a body: a plain step
      // a segment sink: a rod (close to it) or a plate (crossing it)
      for (const s of sinks) { if (s.kind !== 'seg') continue; const hit = this.segHit(s, x, y, nx, ny); if (hit != null) { const p = { x: s.a.x + (s.b.x - s.a.x) * hit.u, y: s.a.y + (s.b.y - s.a.y) * hit.u };
          pts.push(p.x, p.y, k1[2]); return { pts, end: { port: s, t: hit.side > 0 ? hit.u / 2 : 0.5 + hit.u / 2 } }; } }
      // into a conductor: the line ends on its surface
      const reg = this.regionAt(nx, ny);
      if (reg && reg.r === 'material' && it > 0) { const e = this.toSurface(reg.c, x, y, nx, ny); pts.push(e.x, e.y, k1[2]);
        const wall = regionPrev && regionPrev.c === reg.c && regionPrev.r === 'cavity' ? 1 : 0, port = this.wallPort(reg.c, wall); return { pts, end: port ? { port, t: this.tOnBody(reg.c.part, e.x, e.y) } : null }; }
      // into a − insulator (going forward) or a + one (going back): the line ends somewhere inside, as its charge is spread through it
      const ib = this.insEnd(sinks, x, y, nx, ny); if (ib) { const tail = this.insTail(ib.s, nx, ny, dir); for (let i = 0; i < tail.length; i += 3) pts.push(tail[i], tail[i + 1], tail[i + 2]); return { pts, end: { port: ib.s, t: this.tOnBody(ib.s.body, nx, ny) } }; }
      regionPrev = reg; x = nx; y = ny;
      if (it % 40 === 39) { if (Math.hypot(x - lastX, y - lastY) < 3 * px) { stuck++; if (stuck > 1) return { pts, end: null }; } lastX = x; lastY = y; } }
    return { pts, end: null }; }
  regionAt(x, y) { for (const c of this.f.conds) { const r = Shape.region(c.part, x, y); if (r !== 'outside') return { c, r }; } return null; }
  toSurface(c, x0, y0, x1, y1) { let a = 0, b = 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (Shape.region(c.part, x0 + (x1 - x0) * m, y0 + (y1 - y0) * m) === 'material') b = m; else a = m; } return { x: x0 + (x1 - x0) * a, y: y0 + (y1 - y0) * a }; }
  tOnCircle(s, x, y) { let a = Math.atan2(y - s.c.y, x - s.c.x) - this.a0(s.c); a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return a / (2 * Math.PI); }
  tOnBody(b, x, y) { let a = Math.atan2(y - b.y, x - b.x); if (a < 0) a += 2 * Math.PI; return a / (2 * Math.PI); }
  segHit(s, x0, y0, x1, y1) { const ux = s.b.x - s.a.x, uy = s.b.y - s.a.y, L2 = ux * ux + uy * uy, nlx = -uy, nly = ux;
    const d0 = (x0 - s.a.x) * nlx + (y0 - s.a.y) * nly, d1 = (x1 - s.a.x) * nlx + (y1 - s.a.y) * nly, L = Math.sqrt(L2);
    if (d0 / L > 2.6 * this.px && d1 / L > 2.6 * this.px || d0 / L < -2.6 * this.px && d1 / L < -2.6 * this.px) return null;
    const t = Math.abs(d0 - d1) < 1e-30 ? 0 : d0 / (d0 - d1), cx = (d0 > 0) === (d1 > 0) ? x1 : x0 + (x1 - x0) * Math.max(0, Math.min(1, t)), cy = (d0 > 0) === (d1 > 0) ? y1 : y0 + (y1 - y0) * Math.max(0, Math.min(1, t));
    const u = ((cx - s.a.x) * ux + (cy - s.a.y) * uy) / L2; if (u < 0 || u > 1) return null; return { u, side: d0 > 0 ? 1 : -1 }; }
  insEnd(list, x0, y0, x1, y1) { for (const s of list) if (s.kind === 'ins' && Shape.region(s.body, x1, y1) !== 'outside' && Shape.region(s.body, x0, y0) === 'outside') return { s }; return null; }
  // inside a charged insulator a line runs on until a depth chosen so that, over many lines, they end evenly through the volume
  insTail(s, x, y, dir) { s.k = (s.k || 0) + 1; const u = FieldLines.vdc(s.k), depth = Math.cbrt(u), b = s.body, out = [], o = this.o, h = 2 * this.px;
    for (let i = 0; i < 400; i++) { const r = Math.hypot(x - b.x, y - b.y), rb = Shape.r(b, Math.atan2(y - b.y, x - b.x)); if (r < depth * rb || r < 2 * this.px) break;
      this.f.Ef(x, y, o); const m = Math.hypot(o[0], o[1]); if (m < 1e-6) break; x += dir * h * o[0] / m; y += dir * h * o[1] / m; out.push(x, y, m); }
    return out; }
  static vdc(k) { let v = 0, d = 0.5; while (k) { if (k & 1) v += d; k >>= 1; d /= 2; } return v; }       // van der Corput: evenly spread fractions

  // the line-port of a conductor wall, made on first use
  wallPort(c, wi) { const key = c.id + ':' + wi; if (!this.walls.has(key)) { const b = c.part, f = wi ? b.cav : 1;
      this.walls.set(key, { kind: 'wall', id: c.id, c, wi, body: b, at: this.loop(b, f, (wi ? -1 : 1) * 1.2 * this.px, wi ? -1 : 1), arrivals: [], Q: c.wallQ[wi] || 0 }); }
    return this.walls.get(key); }

  // ---------------------------------------------------------------- the whole picture
  run() { const all = this.ports(); this.walls = new Map(); let N = this.N;
    // (too many lines: the same picture with fewer lines per unit of charge)
    // (a picture with very few lines -- weak plates, a uniform field on its own -- gets more per unit of charge, in steps of 2, so nothing
    //  jumps while a value is changed; one with too many gets fewer)
    const total = () => all.reduce((s, p) => s + p.n, 0) + this.uniformCount(); let t0 = total(), k = 1;
    while (t0 > 0 && t0 * k < FieldLines.FEW && k < 64) k *= 2; if (t0 * k > FieldLines.CAP) k = FieldLines.CAP / t0;
    if (k !== 1) { N *= k; this.N = N; for (const p of all) p.n = Math.round(p.n * k); }
    this.boost = k;
    this.N = N; this.sinkList = []; const sources = this.sourceList = [];
    for (const p of all) { p.arrivals = []; if (p.sign > 0) sources.push(p); else this.sinkList.push(p); }
    // (+ sources also catch lines traced backwards, but are never short of lines)
    for (const p of sources) if (p.kind === 'pt') p.r2 = 0;
    for (const s of this.sinkList) if (s.kind === 'pt') s.r2 = s.id && this.sc.get(s.id) && this.sc.get(s.id).kind === 'ring' ? Math.pow(this.rs * 0.6, 2) : this.rs * this.rs;
    for (const c of this.f.conds) { this.wallPort(c, 0); if (c.part.cav) this.wallPort(c, 1); }
    const emit = (port, n, dirSign) => { if (n <= 0) return; const T = this.table(port, dirSign, port.kind === 'pt' ? 96 : 160); if (T.tot < 1e-25) return;
      for (let i = 0; i < n; i++) { const t = FieldLines.slotT(T, (i + 0.5) / n), p = port.at(t); this.line(p.x, p.y, dirSign, port.kind === 'pt' ? port.c : null, port); } };
    // 1. every source of lines
    for (const p of sources) emit(p, p.n, 1);
    this.uniformSeeds();
    // 2. conductor surfaces: what came in, plus N × their own charge
    for (const w of this.walls.values()) { w.out = Math.max(0, Math.round(w.arrivals.length + N * w.Q)); emit(w, w.out, 1); }
    // 3. sinks short of lines: the missing ones, backwards from the gaps
    for (const s of [...this.sinkList, ...this.walls.values()]) { const want = s.kind === 'wall' ? Math.max(0, Math.round(s.out - N * s.Q)) : s.n, have = s.arrivals.length; if (want <= have) continue;
      const T = this.table(s, -1, s.kind === 'pt' ? 96 : 160); if (T.tot < 1e-25) continue;
      const taken = new Array(want).fill(false); for (const t of s.arrivals) { const fr = FieldLines.fracOf(T, t); let best = -1, bd = 2; for (let i = 0; i < want; i++) { if (taken[i]) continue; let d = Math.abs((i + 0.5) / want - fr); d = Math.min(d, 1 - d); if (d < bd) { bd = d; best = i; } } if (best >= 0) taken[best] = true; }
      for (let i = 0; i < want; i++) if (!taken[i]) { const p = s.at(FieldLines.slotT(T, (i + 0.5) / want)); this.line(p.x, p.y, -1, s.kind === 'pt' ? s.c : null, s.kind === 'ins' ? s : null); } }
    return { lines: this.lines, N }; }
  line(x, y, dir, from, port) { const r = this.trace(x, y, dir, from); if (r.end && r.end.port && dir > 0) r.end.port.arrivals.push(r.end.t);
    // (a line leaving a charged insulator began somewhere inside it)
    if (port && port.kind === 'ins') { const tail = this.insTail(port, x, y, -dir), head = []; for (let i = tail.length - 3; i >= 0; i -= 3) head.push(tail[i], tail[i + 1], tail[i + 2]); r.pts = head.concat(r.pts); }
    if (r.pts.length >= 6) this.lines.push({ pts: r.pts, dir }); }

  // a uniform field's lines come in across the edge of the view, one every 2π·(1/(4πε₀))/(N·R0·E₀) metres across the field
  uniformCount() { const u = this.f.uni, E = Math.hypot(u.x, u.y); if (E < 1e-9) return 0; const sp = 2 * Math.PI * PHYS.K / (this.N * FieldLines.R0 * E), W = this.W; return Math.ceil(Math.hypot(W.x1 - W.x0, W.y1 - W.y0) / sp); }
  uniformSeeds() { const u = this.f.uni, E = Math.hypot(u.x, u.y); if (E < 1e-9) return; const W = this.W, sp = 2 * Math.PI * PHYS.K / (this.N * FieldLines.R0 * E), ex = u.x / E, ey = u.y / E, wx = -ey, wy = ex;
    // across the field, w; along it, s. The lines start on the upstream side of the window, phase fixed to the bench (so they do not slide as the view moves)
    const cs = [[W.x0, W.y0], [W.x1, W.y0], [W.x1, W.y1], [W.x0, W.y1]], ws = cs.map(([x, y]) => x * wx + y * wy), ss = cs.map(([x, y]) => x * ex + y * ey), w0 = Math.min(...ws), w1 = Math.max(...ws), s0 = Math.min(...ss);
    for (let k = Math.ceil(w0 / sp - 0.5); (k + 0.5) * sp < w1; k++) { const w = (k + 0.5) * sp; let s = s0 + 1e-9; // walk in from upstream until inside the window
      for (let i = 0; i < 2000; i++) { const x = w * wx + s * ex, y = w * wy + s * ey; if (x >= W.x0 && x <= W.x1 && y >= W.y0 && y <= W.y1) { const reg = this.regionAt(x, y); if (!reg) this.line(x, y, 1, null, null); break; } s += (W.x1 - W.x0) / 400; } } }
}
