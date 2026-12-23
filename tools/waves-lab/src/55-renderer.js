// =====================================================================
// Renderer -- paints the bench for whichever scene is loaded, and leaves
// behind what the pointer needs: `hits` (things to pick) and `handles`
// (things to drag), both in canvas pixels.
// Labels go last, through put() (Forces Bench's placer): each label has a few
// places it would like, is never written over another label or the corner
// boxes, and failing its own places looks further out with a thin leader.
// `boxes` keeps every label's box (the first three are reserved corners).
// =====================================================================
class Renderer {
  memory = new Map();
  static C = { bg: '#0f1722', grid: 'rgba(255,255,255,0.045)', text: '#cdd8e3', dim: '#8496a8', gold: '#f0c860', halo: 'rgba(9,14,21,0.92)', steel: '#9fb3c6', string: '#7fd6ff', marker: '#ff7a9a',
    spring: '#b9c7d6', mass: '#5f86b0', bob: '#c0574f', force: '#ff9f43', gravity: '#ff7a7a', tension: '#6cb8ff', drag: '#ffc24d', K: '#6cb8ff', Us: '#7fd68f', Ug: '#c9a0ff', E: '#f0e4c0',
    good: '#7fe0a4', bad: '#ff8a98', mid: '#e6c878', s1: '#5bd0e0', s2: '#9aa8ff', node: '#ffd66b' };
  static MONO = "'JetBrains Mono', monospace"; static SERIF = "'Source Serif 4', serif"; static SANS = "'Source Sans 3', sans-serif";
  static LABEL = '600 13px ' + Renderer.MONO;
  // a symbol set as in print: letter (italic), subscript, optional arrow over it; with a value after it
  static sym(letter, sub, o) { o = o || {}; const px = o.px || 14, out = [{ t: letter, f: 'italic 600 ' + px + 'px ' + Renderer.SERIF, vec: !!o.vec, px }];
    if (sub) out.push({ t: sub, f: (o.roman ? '' : 'italic ') + '600 ' + Math.max(10.5, Math.round(px * 0.72)) + 'px ' + Renderer.SERIF, dy: px * 0.3 }); return out; }
  static val(text) { return { t: text, f: '700 12px ' + Renderer.MONO }; }
  static named(letter, sub, value, o) { o = o || {}; const s = Renderer.sym(letter, sub, o); return value == null ? s : [...s, Renderer.val(' = ' + value)]; }

  draw(g, lab) { const v = lab.view; this.g = g; this.lab = lab; this.v = v; this.w = v.w; this.h = v.h;
    this.boxes = [{ x0: 0, y0: 0, x1: 0, y1: 0 }, { x0: 0, y0: 0, x1: 0, y1: 0 }, lab.scene === 'ripple' ? { x0: this.w - 84, y0: 0, x1: this.w, y1: 34 } : { x0: 0, y0: 0, x1: 0, y1: 0 }];
    this.bodies = []; this.lines = []; this.labels = []; this.hits = []; this.handles = []; this.seen = new Set();
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; const bg = g.createRadialGradient(this.w / 2, this.h * 0.45, 0, this.w / 2, this.h * 0.45, Math.max(this.w, this.h) * 0.75); bg.addColorStop(0, '#141f2c'); bg.addColorStop(1, '#0a1119'); g.fillStyle = bg; g.fillRect(0, 0, this.w, this.h);
    const k = lab.kind; if (k === 'osc') this.osc(); else if (k === 'string') this.string(); else if (k === 'ripple') this.ripple(); else if (k === 'tube') this.tube(); else if (k === 'beats') this.beatsScene(); else this.doppler();
    this.rulerTool();
    let cap = this.captionText(); if (cap) { let room = this.w - 12; for (const b of this.boxes.slice(2)) if (b.y0 < 32 && b.y1 > 6 && b.x0 > 40) room = Math.min(room, b.x0 - 10); g.font = '500 12px ' + Renderer.SANS; cap = this.fitText(cap, room - 30); if (room < 80) cap = ''; else this.boxes[1] = { x0: 6, y0: 6, x1: Math.min(room, g.measureText(cap).width + 26), y1: 32 }; }
    for (const l of this.labels) this.put(l.str, l.at, l.o);
    if (cap) this.caption(cap);
    for (const key of this.memory.keys()) if (!this.seen.has(key)) this.memory.delete(key);
    g.restore(); }

  // ---- shared drawing ----
  P(p) { return this.v.toCanvas(p); }
  get values() { return this.lab.values; }
  line(a, b, col, w, dash, alpha) { const g = this.g; g.save(); g.strokeStyle = col; g.lineWidth = w || 1.5; g.setLineDash(dash || []); if (alpha != null) g.globalAlpha = alpha; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.restore(); this.lines.push([a.x, a.y, b.x, b.y]); }
  circle(c, r, fill, stroke, lw) { const g = this.g; g.beginPath(); g.arc(c.x, c.y, Math.max(0.5, r), 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); } }
  ball(c, r, col) { const g = this.g, gr = g.createRadialGradient(c.x - r * 0.35, c.y - r * 0.4, r * 0.1, c.x, c.y, r); gr.addColorStop(0, Renderer.shade(col, 1.6)); gr.addColorStop(0.6, col); gr.addColorStop(1, Renderer.shade(col, 0.55));
    g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 6; g.shadowOffsetY = 2; this.circle(c, r, gr); g.restore(); this.circle(c, r, null, 'rgba(5,9,14,0.7)', 1.2); if (r > 4) { g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.ellipse(c.x - r * 0.34, c.y - r * 0.42, r * 0.26, r * 0.15, -0.6, 0, TAU); g.fill(); } }
  arrow(a, b, col, o) { o = o || {}; const g = this.g, d = V.sub(b, a), l = V.len(d); if (l < 3) return; const u = V.mul(d, 1 / l), n = V.left(u), wd = o.width || 3, head = Math.min(o.head || 11, l * 0.6), hw = o.hw || 5;
    const base = V.at(b, u, -head), pts = [V.at(a, n, wd / 2), V.at(base, n, wd / 2), V.at(base, n, hw), b, V.at(base, n, -hw), V.at(base, n, -wd / 2), V.at(a, n, -wd / 2)];
    g.save(); g.globalAlpha = o.alpha == null ? 1 : o.alpha; g.setLineDash([]); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = 'rgba(5,9,14,0.7)'; g.lineWidth = 1; g.stroke(); g.restore(); this.lines.push([a.x, a.y, b.x, b.y]); }
  handle(p, id, role, r) { const g = this.g; g.save(); g.setLineDash([]); this.circle(p, (r || 5) + 2.5, 'rgba(240,200,96,0.25)'); this.circle(p, r || 5, Renderer.C.gold, 'rgba(5,9,14,0.8)', 1.2); g.restore(); this.handles.push({ id, role, x: p.x, y: p.y }); }
  hit(id, shape) { this.hits.push({ id, ...shape }); }
  body(b) { this.bodies.push(b); }
  label(str, at, o) { this.labels.push({ str, at, o: o || {} }); }
  captionText() { const l = this.lab; return l.notice && Date.now() - l.notice.at < 4000 ? l.notice.text : this.hint || ''; }
  fitText(txt, room) { const g = this.g; let t = txt; while (t.length > 8 && g.measureText(t).width > room) t = t.slice(0, -2); if (t !== txt) t = t.replace(/\s*\S*$/, '') + '…'; return t; }
  caption(t) { const g = this.g; g.font = '500 12px ' + Renderer.SANS;
    const tw = g.measureText(t).width; g.save(); g.fillStyle = 'rgba(10,17,25,0.86)'; g.beginPath(); g.rect(8, 8, tw + 16, 22); g.fill(); g.restore(); this.text(t, 16, 19, { font: '500 12px ' + Renderer.SANS, align: 'left', color: '#c9d4de' }); }
  text(str, x, y, o) { const g = this.g; o = o || {}; g.font = o.font || Renderer.LABEL; g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.lineWidth = o.halo || 4; g.strokeStyle = Renderer.C.halo; g.setLineDash([]); g.strokeText(str, x, y); g.fillStyle = o.color || Renderer.C.text; g.fillText(str, x, y); }
  zig(a, b, n, amp, col, lw) { const g = this.g, d = V.sub(b, a), l = V.len(d); if (l < 1) return; const u = V.mul(d, 1 / l), nn = V.left(u), lead = Math.min(8, l * 0.12); g.save(); g.strokeStyle = col; g.lineWidth = lw || 1.8; g.beginPath(); g.moveTo(a.x, a.y);
    let p = V.at(a, u, lead); g.lineTo(p.x, p.y); const body = l - 2 * lead; for (let i = 0; i < n; i++) { const q = V.at(V.at(a, u, lead + body * (i + 0.5) / n), nn, (i % 2 ? -1 : 1) * amp); g.lineTo(q.x, q.y); } p = V.at(a, u, l - lead); g.lineTo(p.x, p.y); g.lineTo(b.x, b.y); g.stroke(); g.restore(); this.lines.push([a.x, a.y, b.x, b.y]); }
  hatch(a, b, side) { const g = this.g; g.save(); g.strokeStyle = 'rgba(200,214,228,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.lineWidth = 1; const d = V.sub(b, a), l = V.len(d), u = V.mul(d, 1 / (l || 1)), n = V.mul(V.left(u), side || 1);
    for (let s = 4; s < l; s += 7) { const p = V.at(a, u, s); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + n.x * 6 - u.x * 5, p.y + n.y * 6 - u.y * 5); g.stroke(); } g.restore(); this.lines.push([a.x, a.y, b.x, b.y]); }

  // ---- labels: the placer (Forces Bench's) ----
  put(str, cands, o) { const g = this.g, rich = Array.isArray(str); if (o.anchor && (o.anchor.x < -8 || o.anchor.x > this.w + 8 || o.anchor.y < -8 || o.anchor.y > this.h + 8)) return;
    g.font = o.font || Renderer.LABEL; const tw = rich ? this.runsWidth(str) : g.measureText(str).width, th = rich ? 20 : 16, anchor = o.anchor, prev = o.key ? this.memory.get(o.key) : undefined, all = cands.slice();
    if (anchor) for (const r of [24, 38, 54, 74, 98]) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, cx = Math.cos(a), cy = Math.sin(a); all.push({ x: anchor.x + cx * (r + tw / 2 * Math.abs(cx)), y: anchor.y + cy * (r + th / 2 * Math.abs(cy)), far: 30 + r, lead: true }); }
    let best = null, least = Infinity;
    for (let i = 0; i < all.length; i++) { const c = all[i]; let x0 = c.align === 'left' ? c.x : c.align === 'right' ? c.x - tw : c.x - tw / 2;
      const slid = Math.max(4, Math.min(this.w - tw - 4, x0)), slip = Math.abs(slid - x0); x0 = slid; const box = { x0: x0 - 3, y0: c.y - th / 2, x1: x0 + tw + 3, y1: c.y + th / 2, tx: x0 };
      let cost = (c.far || i * 2) + 2 * slip + 200 * (Math.max(0, 2 - box.y0) + Math.max(0, box.y1 - this.h + 2)) - (i === prev ? 6 : 0); if (cost >= least) continue;
      for (const b of this.boxes) { const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) cost += 5000 + 40 * ox * oy; } if (cost >= least) continue;
      for (const b of this.bodies) { const ox = Math.min(box.x1, b.x1) - Math.max(box.x0, b.x0), oy = Math.min(box.y1, b.y1) - Math.max(box.y0, b.y0); if (ox > 0 && oy > 0) cost += 60 + 4 * ox * oy; } if (cost >= least) continue;
      for (const l of this.lines) { cost += 6 * Renderer.within(l, box.x0, box.y0 + 2, box.x1, box.y1 - 2); if (cost >= least) break; }
      if (cost < least) { least = cost; best = { c, box, i }; } }
    if (!best || (o.optional && least >= 5000)) return; if (o.key) { this.memory.set(o.key, best.i); this.seen.add(o.key); } const box = best.box; box.t = rich ? str.map((r) => r.t).join('') : str; this.boxes.push(box);
    if (best.c.lead) { const nx = clamp(anchor.x, box.x0, box.x1), ny = clamp(anchor.y, box.y0, box.y1); g.save(); g.strokeStyle = o.color || Renderer.C.text; g.globalAlpha = 0.55; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(anchor.x, anchor.y); g.lineTo(nx, ny); g.stroke(); g.restore(); }
    if (o.plate) { g.save(); g.fillStyle = 'rgba(10,17,25,0.82)'; g.fillRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0); g.restore(); }
    if (rich) this.runs(str, box.tx, best.c.y, o); else this.text(str, box.tx, best.c.y, { ...o, align: 'left' }); }
  runsWidth(runs) { const g = this.g; let w = 0; for (const r of runs) { g.font = r.f; w += g.measureText(r.t).width; } return w; }
  runs(runs, x, y, o) { const g = this.g; g.save(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.setLineDash([]); g.lineJoin = 'round';
    for (const pass of [0, 1]) { let at = x; for (const r of runs) { g.font = r.f; const w = g.measureText(r.t).width, yy = y + (r.dy || 0);
        if (pass === 0) { g.lineWidth = o.halo || 3.5; g.strokeStyle = Renderer.C.halo; g.strokeText(r.t, at, yy); } else { g.fillStyle = o.color || Renderer.C.text; g.fillText(r.t, at, yy); }
        if (r.vec) { const ay = y - r.px * 0.72, a0 = at + r.px * 0.12, a1 = at + w + r.px * 0.08; g.beginPath(); g.moveTo(a0, ay); g.lineTo(a1, ay); g.moveTo(a1 - 3.2, ay - 2.4); g.lineTo(a1, ay); g.lineTo(a1 - 3.2, ay + 2.4);
          if (pass === 0) { g.lineWidth = 3.6; g.strokeStyle = Renderer.C.halo; } else { g.lineWidth = 1.3; g.strokeStyle = o.color || Renderer.C.text; } g.stroke(); }
        at += w; } } g.restore(); }
  static within(l, x0, y0, x1, y1) { const dx = l[2] - l[0], dy = l[3] - l[1]; let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, l[0] - x0], [dx, x1 - l[0]], [-dy, l[1] - y0], [dy, y1 - l[1]]]) { if (p === 0) { if (q < 0) return 0; continue; } const r = q / p; if (p < 0) { if (r > t1) return 0; if (r > t0) t0 = r; } else { if (r < t0) return 0; if (r < t1) t1 = r; } }
    return Math.max(0, t1 - t0) * Math.hypot(dx, dy); }
  static around(p, d) { d = d || 16; return [{ x: p.x, y: p.y - d }, { x: p.x + d, y: p.y, align: 'left' }, { x: p.x - d, y: p.y, align: 'right' }, { x: p.x, y: p.y + d }, { x: p.x + d * 0.8, y: p.y - d * 0.8, align: 'left' }, { x: p.x - d * 0.8, y: p.y - d * 0.8, align: 'right' }]; }
  static shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = (x) => Math.round(k >= 1 ? Math.min(255, x + (255 - x) * (k - 1)) : x * k); return 'rgb(' + f((n >> 16) & 255) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }

  // ================= the oscillators =================
  osc() { const lab = this.lab, w = lab.world, lay = lab.lay, t = w.t, C = Renderer.C, g = this.g, vals = this.values, ph = lab.show.phasor && lab.vis('phasor'), fo = lab.show.forces && lab.vis('forces');
    // one force scale for all of them, so arrows compare
    let Fmax = 0.5; for (const o of w.list) { const p = o.p; Fmax = Math.max(Fmax, o.kind === 'pendulum' ? p.m * w.g * 1.6 : p.k * (Math.abs(p.x0) + 2 * (o.Ap || 0)), o.kind === 'hang' ? p.m * w.g + p.k * Math.abs(p.x0) : 0); } const kF = 58 / Fmax, names = [];
    w.list.forEach((o, idx) => { const L = lay.at[o.id], q = o.at(t), sel = lab.sel === o.id, name = (o.kind === 'pendulum' ? 'Pendulum ' : o.kind === 'hang' ? 'Hanging spring ' : 'Spring ') + (idx + 1);
      if (o.kind === 'spring') { const y = L.y, wallA = this.P({ x: L.wall, y: y - 0.05 }), wallB = this.P({ x: L.wall, y: y + 0.05 }), floorA = this.P({ x: L.wall, y: y - 0.04 }), floorB = this.P({ x: L.x + L.ext + 0.06, y: y - 0.04 });
        this.hatch(wallB, wallA, -1); this.line(floorA, floorB, 'rgba(200,214,228,0.35)', 1.5); const eq = this.P({ x: L.x, y }); this.line({ x: eq.x, y: eq.y + 11 }, { x: eq.x, y: eq.y + 17 }, C.dim, 1.5);
        const m = this.P({ x: L.x + q.x, y }), half = Math.max(9, 0.035 * this.v.s * Math.cbrt(o.p.m / 0.5)), a0 = this.P({ x: L.wall, y });
        this.zig({ x: a0.x, y: m.y }, { x: m.x - half, y: m.y }, 12, Math.min(7, half * 0.6), C.spring);
        this.block(m, half, sel); this.hit(o.id, { x: m.x, y: m.y, r: half + 4 }); this.handles.push({ id: o.id, role: 'mass', x: m.x, y: m.y, r: half + 4 }); this.body({ x0: m.x - half, y0: m.y - half, x1: m.x + half, y1: m.y + half });
        if (ph) this.refCircle(o, { x: L.x, y: y + 0.06 + L.r + 0.02 }, L.r, m, 'x', t, sel);
        if (fo) { this.forceArrow(m, { x: q.F.sp * kF, y: 0 }, C.force, 'F', 'sp', Math.abs(q.F.sp), half, o.id + 'sp'); if (o.p.b > 0) this.forceArrow({ x: m.x, y: m.y + half * 0.45 }, { x: q.F.d * kF, y: 0 }, C.drag, 'F', 'd', Math.abs(q.F.d), 0, o.id + 'd');
          if (o.driven) this.forceArrow({ x: m.x, y: m.y - half * 0.45 }, { x: q.F.drive * kF, y: 0 }, '#c9a0ff', 'F', 'drive', Math.abs(q.F.drive), 0, o.id + 'dr'); }
        names.push({ str: name, at: [{ x: this.P({ x: L.wall, y }).x + 4, y: this.P({ x: L.wall, y: y + 0.05 }).y - 10, align: 'left' }, { x: this.P({ x: L.wall, y }).x + 4, y: this.P({ x: L.wall, y: y - 0.05 }).y + 12, align: 'left' }, { x: this.P({ x: L.wall, y }).x - 6, y: this.P({ x: L.wall, y }).y, align: 'right' }], o: { font: '600 12px ' + Renderer.SANS, color: sel ? C.gold : C.dim, key: 'n' + o.id } }); }
      else if (o.kind === 'hang') { const top = this.P({ x: L.x, y: 0 }), m = this.P({ x: L.x, y: L.y + q.x }), half = Math.max(9, 0.035 * this.v.s * Math.cbrt(o.p.m / 0.5));
        this.hatch({ x: top.x - 26, y: top.y }, { x: top.x + 26, y: top.y }, 1); this.zig(top, { x: m.x, y: m.y - half }, 12, Math.min(7, half * 0.6), C.spring);
        const eq = this.P({ x: L.x, y: L.y }), nat = this.P({ x: L.x, y: -0.22 }); this.line({ x: eq.x + half + 4, y: eq.y }, { x: eq.x + half + 12, y: eq.y }, C.dim, 1.5); this.line({ x: nat.x - half - 12, y: nat.y }, { x: nat.x - half - 4, y: nat.y }, 'rgba(132,150,168,0.6)', 1.2, [2, 2]);
        this.block(m, half, sel); this.hit(o.id, { x: m.x, y: m.y, r: half + 4 }); this.handles.push({ id: o.id, role: 'mass', x: m.x, y: m.y, r: half + 4 }); this.body({ x0: m.x - half, y0: m.y - half, x1: m.x + half, y1: m.y + half });
        if (ph) this.refCircle(o, { x: L.cx, y: L.y }, L.r, m, 'y', t, sel);
        if (fo) { this.forceArrow(m, { x: 0, y: -q.F.sp * kF }, C.force, 'F', 'sp', Math.abs(q.F.sp), half, o.id + 'sp'); this.forceArrow({ x: m.x + half * 0.4, y: m.y }, { x: 0, y: -q.F.G * kF }, C.gravity, 'F', 'G', Math.abs(q.F.G), half, o.id + 'G'); }
        names.push({ str: name, at: [{ x: top.x, y: top.y - 10 }, { x: top.x + 30, y: top.y + 10, align: 'left' }, { x: top.x - 30, y: top.y + 10, align: 'right' }], o: { font: '600 12px ' + Renderer.SANS, color: sel ? C.gold : C.dim, key: 'n' + o.id } }); }
      else { const piv = this.P({ x: L.x, y: L.y }), th = q.th, bobW = { x: L.x + o.L * Math.sin(th), y: L.y - o.L * Math.cos(th) }, bob = this.P(bobW), r = Math.max(8, 0.035 * this.v.s * Math.cbrt(o.p.m / 0.5));
        this.hatch({ x: piv.x - 22, y: piv.y }, { x: piv.x + 22, y: piv.y }, 1); this.line(piv, this.P({ x: L.x, y: L.y - o.L }), 'rgba(132,150,168,0.5)', 1, [3, 4]);
        // the swing's limits
        const g2 = this.g, R = o.L * this.v.s, a0 = Math.PI / 2 - Math.abs(o.th0), a1 = Math.PI / 2 + Math.abs(o.th0); g2.save(); g2.strokeStyle = 'rgba(132,150,168,0.45)'; g2.setLineDash([2, 4]); g2.lineWidth = 1; g2.beginPath(); g2.arc(piv.x, piv.y, R, a0, a1); g2.stroke(); g2.restore();
        this.line(piv, bob, '#d6dee6', 1.8); this.circle(piv, 3.2, '#d6dee6'); this.ball(bob, r, C.bob); if (sel) this.circle(bob, r + 3, null, C.gold, 1.4);
        this.hit(o.id, { x: bob.x, y: bob.y, r: r + 5 }); this.handles.push({ id: o.id, role: 'mass', x: bob.x, y: bob.y, r: r + 5 }); this.body({ x0: bob.x - r, y0: bob.y - r, x1: bob.x + r, y1: bob.y + r });
        if (ph && o.regime !== 'over' && o.regime !== 'critical') this.refCircle(o, { x: L.x, y: L.cy }, L.r, bob, 'x', t, sel);
        if (fo) { const u = V.unit(V.sub(piv, bob)); this.forceArrow(bob, V.mul(u, q.F.T * kF), C.tension, 'F', 'T', q.F.T, r, o.id + 'T'); this.forceArrow(bob, { x: 0, y: -q.F.G * kF }, C.gravity, 'F', 'G', Math.abs(q.F.G), r, o.id + 'G'); }
        names.push({ str: name, at: [{ x: piv.x, y: piv.y - 11 }, { x: piv.x + 26, y: piv.y + 9, align: 'left' }, { x: piv.x - 26, y: piv.y + 9, align: 'right' }], o: { font: '600 12px ' + Renderer.SANS, color: sel ? C.gold : C.dim, key: 'n' + o.id } });
        if (vals) this.label(Renderer.named('θ', null, Fmt.deg(th * 180 / Math.PI, 1), { vec: false }), Renderer.around(bob, r + 14), { anchor: bob, key: 'th' + o.id }); } });
    this.labels.unshift(...names);
    if (lab.show.energy && lab.vis('energy')) this.energyBars();
    this.hint = 'Drag a mass and let go · click one for its numbers'; }
  block(c, half, sel) { const g = this.g, gr = g.createLinearGradient(c.x - half, c.y - half, c.x + half, c.y + half); gr.addColorStop(0, '#7fa6cf'); gr.addColorStop(1, '#34506e');
    g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 6; g.shadowOffsetY = 2; g.fillStyle = gr; g.fillRect(c.x - half, c.y - half, 2 * half, 2 * half); g.restore(); g.strokeStyle = sel ? Renderer.C.gold : 'rgba(5,9,14,0.7)'; g.lineWidth = sel ? 2 : 1.2; g.strokeRect(c.x - half, c.y - half, 2 * half, 2 * half); }
  forceArrow(at, d, col, letter, sub, mag, off, key) { const l = V.len(d); if (l < 4) return; const u = V.mul(d, 1 / l), a = V.at(at, u, off || 0), b = V.at(a, u, l); this.arrow(a, b, col); this.label(Renderer.named(letter, sub, this.values ? Fmt.q(mag, 'N') : null, { vec: true, px: 14 }), Renderer.around(b, 14), { anchor: b, color: col, key }); }
  // the reference circle: a point going round at ω whose shadow is the motion
  refCircle(o, cw, r0, mass, axis, t, sel) { const C = Renderer.C, c = this.P(cw), ph = o.phase(t); if (ph == null) return; const env = o.kind === 'pendulum' ? o.envelope(t) * (o.L * Math.sin(Math.abs(o.th0)) / Math.max(1e-9, o.L * Math.abs(o.th0))) : o.driven && o.regime !== 'undamped' ? o.Ap : o.envelope(t);
    const R = Math.max(2, env * this.v.s), g = this.g, alpha = sel ? 1 : 0.6; g.save(); g.globalAlpha = alpha;
    g.strokeStyle = 'rgba(159,208,255,0.55)'; g.lineWidth = 1.3; g.beginPath(); g.arc(c.x, c.y, R, 0, TAU); g.stroke(); this.circle(c, 2, 'rgba(159,208,255,0.7)');
    const pt = axis === 'x' ? { x: c.x + R * Math.cos(ph), y: c.y - R * Math.sin(ph) } : { x: c.x - R * Math.sin(ph), y: c.y - R * Math.cos(ph) };
    g.strokeStyle = '#9fd0ff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(pt.x, pt.y); g.stroke();
    // the angle ωt + φ₀, from the axis the shadow is measured along
    const a0 = axis === 'x' ? 0 : -Math.PI / 2, a1 = axis === 'x' ? -ph : -Math.PI / 2 - ph; g.strokeStyle = 'rgba(240,200,96,0.8)'; g.lineWidth = 1.2; g.beginPath(); const rr = Math.min(16, R * 0.45), A1 = a0 + (((a1 - a0) % TAU) - TAU) % TAU; g.arc(c.x, c.y, rr, A1, a0); g.stroke();
    g.setLineDash([3, 3]); g.strokeStyle = 'rgba(159,208,255,0.7)'; g.beginPath(); g.moveTo(pt.x, pt.y); if (axis === 'x') g.lineTo(pt.x, mass.y); else g.lineTo(mass.x, pt.y); g.stroke(); g.setLineDash([]);
    this.circle(pt, 4.5, '#9fd0ff', 'rgba(5,9,14,0.8)', 1); g.restore(); this.lines.push([c.x, c.y, pt.x, pt.y]); this.body({ x0: pt.x - 5, y0: pt.y - 5, x1: pt.x + 5, y1: pt.y + 5 });
    if (sel) this.label([...Renderer.sym('ω', null), { t: 't + ', f: 'italic 600 13px ' + Renderer.SERIF }, ...Renderer.sym('φ', '0')], [{ x: c.x + R + 8, y: c.y - R * 0.6, align: 'left' }, { x: c.x - R - 8, y: c.y - R * 0.6, align: 'right' }, { x: c.x, y: c.y - R - 12 }], { color: '#d9c48a', key: 'ph' + o.id, optional: true }); }
  // K, U and E of the picked oscillator, as bars down the right-hand side
  energyBars() { const lab = this.lab, w = lab.world, o = w.get(lab.sel) || w.list[0], q = o.at(w.t), E0 = Math.max(o.E0, q.E, 1e-9), C = Renderer.C, g = this.g, BW = this.w < 480 ? 78 : 112, x0 = this.w - BW, y0 = 68, H = Math.max(50, this.h - y0 - 62), vals = this.values;
    const bars = [['K', '', q.K, C.K], o.kind === 'spring' ? ['U', 's', q.Us, C.Us] : o.kind === 'hang' ? ['U', '', q.U, C.Us] : ['U', 'g', q.Ug, C.Ug], ['E', '', q.E, C.E]], bw = Math.min(20, (BW - 20) / bars.length - 6);
    g.save(); g.fillStyle = 'rgba(10,17,25,0.72)'; g.fillRect(x0 - 6, y0 - 26, BW, H + 66); g.restore(); this.boxes.push({ x0: x0 - 6, y0: y0 - 26, x1: x0 + BW - 6, y1: y0 + H + 40 });
    this.text('Energy', x0 + BW / 2 - 6, y0 - 14, { font: '600 12px ' + Renderer.SANS, color: C.dim });
    bars.forEach(([L, s, v, col], i) => { const x = x0 + 4 + i * (bw + 6), hgt = H * clamp(v / E0, 0, 1.05); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x, y0, bw, H); g.fillStyle = col; g.globalAlpha = L === 'E' ? 0.55 : 0.9; g.fillRect(x, y0 + H - hgt, bw, hgt); g.globalAlpha = 1;
      g.font = 'italic 600 14px ' + Renderer.SERIF; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'top'; const lw = g.measureText(L).width; g.fillText(L, x + bw / 2 - (s ? 3 : 0), y0 + H + 5); if (s) { g.font = 'italic 600 10.5px ' + Renderer.SERIF; g.fillText(s, x + bw / 2 + lw / 2, y0 + H + 11); } });
    if (vals) { g.font = '600 11px ' + Renderer.MONO; g.fillStyle = C.text; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText((BW > 100 ? 'E = ' : '') + Fmt.J(q.E), x0 + BW / 2 - 6, y0 + H + 26); } }

  // ================= the string =================
  string() { const lab = this.lab, w = lab.world, S = lab.setup.string, C = Renderer.C, g = this.g, v = this.v, vals = this.values, L = S.L;
    // the length scale along the bottom (a ruler is a tool; this is the bench's own scale)
    const base = this.P({ x: 0, y: -0.135 }), end = this.P({ x: L, y: -0.135 }); g.strokeStyle = 'rgba(200,214,228,0.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(base.x, base.y); g.lineTo(end.x, end.y); g.stroke();
    const step = Graphs.step(L, 8); g.font = '11px ' + Renderer.MONO; g.fillStyle = 'rgba(200,214,228,0.65)'; g.textAlign = 'center'; g.textBaseline = 'top';
    for (let x = 0; x <= L + 1e-9; x += step / 2) { const p = this.P({ x, y: -0.135 }), major = Math.abs(x / step - Math.round(x / step)) < 1e-6; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y + (major ? 6 : 3)); g.stroke(); if (major) g.fillText(Fmt.tick(x, step), p.x, p.y + 7); }
    const room = end.x + 44 < this.w; g.textAlign = room ? 'left' : 'right'; g.fillText('x (m)', room ? end.x + 6 : end.x, room ? end.y - 4 : end.y + 20); this.boxes.push({ x0: Math.max(0, base.x - 12), y0: base.y, x1: Math.min(this.w, end.x + (room ? 44 : 12)), y1: base.y + (room ? 22 : 34) });
    // the rest line
    this.line(this.P({ x: 0, y: 0 }), this.P({ x: L, y: 0 }), 'rgba(200,214,228,0.18)', 1, [4, 5]);
    // the second, heavier (or lighter) string
    if (w.junction != null) { const j = this.P({ x: w.junction, y: 0 }); g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(j.x, v.toCanvas({ x: 0, y: 0.15 }).y, end.x - j.x, v.toCanvas({ x: 0, y: -0.12 }).y - v.toCanvas({ x: 0, y: 0.15 }).y); this.line({ x: j.x, y: j.y - 60 }, { x: j.x, y: j.y + 60 }, 'rgba(255,214,107,0.35)', 1, [2, 4]);
      this.label(vals ? Renderer.named('μ', '2', Fmt.q(S.mu2, 'kg/m')) : Renderer.sym('μ', '2'), [{ x: j.x + 8, y: j.y - 64, align: 'left' }], { color: '#e6c878', key: 'mu2' }); this.label(vals ? Renderer.named('μ', '1', Fmt.q(S.mu, 'kg/m')) : Renderer.sym('μ', '1'), [{ x: j.x - 8, y: j.y - 64, align: 'right' }], { color: '#e6c878', key: 'mu1' }); }
    // each source's part, faintly
    const step2 = Math.max(1, Math.floor(w.N / 400)), path = (fy) => { g.beginPath(); for (let i = 0; i <= w.N; i += step2) { const p = this.P({ x: w.x[i], y: fy(i) }); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); } };
    if (lab.show.parts && lab.vis('parts') && w.ch.length > 1) w.ch.forEach((c, k) => { g.save(); g.strokeStyle = ['#ffb35c', '#c9a0ff', '#9fe6b8'][k % 3]; g.globalAlpha = 0.55; g.lineWidth = 1.5; g.setLineDash([5, 4]); path((i) => c.y[i]); g.stroke(); g.restore(); });
    // the string (the hero curve)
    g.save(); g.strokeStyle = C.string; g.shadowColor = C.string; g.shadowBlur = 8; g.lineWidth = 2.6; path((i) => w.y(i)); g.stroke(); g.restore();
    if (w.junction != null) { g.save(); g.strokeStyle = '#3f7fa8'; g.lineWidth = 4.2; g.globalAlpha = 0.6; g.beginPath(); for (let i = Math.round(w.junction / w.dx); i <= w.N; i += step2) { const p = this.P({ x: w.x[i], y: w.y(i) }); if (i === Math.round(w.junction / w.dx)) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); } g.stroke(); g.restore(); }
    for (let i = 0; i < w.N; i += Math.max(1, Math.floor(w.N / 40))) { const a = this.P({ x: w.x[i], y: w.y(i) }), b = this.P({ x: w.x[Math.min(w.N, i + Math.max(1, Math.floor(w.N / 40)))], y: w.y(Math.min(w.N, i + Math.max(1, Math.floor(w.N / 40)))) }); this.lines.push([a.x, a.y, b.x, b.y]); }
    this.hit('string', { seg: [this.P({ x: 0, y: 0 }), this.P({ x: L, y: 0 })], r: 14 });
    // the left end: a hand, an oscillator, a pulse maker or a clamp
    const l0 = this.P({ x: 0, y: w.y(0) }), lk = S.left.kind;
    if (lk === 'fixed') this.clamp(this.P({ x: 0, y: 0 }), -1); else { const box = { x: l0.x - 30, y: l0.y - 14 }; g.save(); g.fillStyle = lk === 'hand' ? '#d9b38c' : '#4f6b88'; g.strokeStyle = 'rgba(5,9,14,0.8)'; g.lineWidth = 1.2;
      if (lk === 'hand') { g.beginPath(); g.ellipse(l0.x - 12, l0.y, 13, 10, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#c99f78'; g.fillRect(l0.x - 34, l0.y - 6, 12, 12); }
      else { g.fillRect(box.x, box.y, 24, 28); g.strokeRect(box.x, box.y, 24, 28); const rod = this.P({ x: 0, y: 0 }); g.strokeStyle = '#9fb3c6'; g.lineWidth = 3; g.beginPath(); g.moveTo(l0.x - 6, rod.y + 40); g.lineTo(l0.x - 6, l0.y); g.lineTo(l0.x, l0.y); g.stroke();
        g.fillStyle = '#e0c98a'; g.font = '600 11px ' + Renderer.SANS; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lk === 'sine' ? '∿' : '⎍', box.x + 12, box.y + 14); }
      g.restore(); this.body({ x0: l0.x - 36, y0: l0.y - 16, x1: l0.x + 2, y1: l0.y + 16 }); }
    this.hit('left', { x: l0.x - 12, y: l0.y, r: 20 }); if (lk === 'hand') this.handles.push({ id: 'left', role: 'hand', x: l0.x - 12, y: l0.y, r: 18 });
    const rk = S.right.kind, rN = this.P({ x: L, y: w.y(w.N) });
    if (rk === 'fixed') this.clamp(this.P({ x: L, y: 0 }), 1);
    else if (rk === 'free') { const pole = this.P({ x: L, y: 0 }); this.line({ x: pole.x + 5, y: pole.y - 70 }, { x: pole.x + 5, y: pole.y + 70 }, '#9fb3c6', 3); this.circle({ x: rN.x + 1, y: rN.y }, 5, null, '#e0c98a', 2); }
    else if (rk === 'absorb') { const a = this.P({ x: L, y: 0 }), gr = g.createLinearGradient(a.x - 30, 0, a.x + 16, 0); gr.addColorStop(0, 'rgba(127,214,255,0)'); gr.addColorStop(1, 'rgba(10,17,25,0.95)'); g.fillStyle = gr; g.fillRect(a.x - 30, a.y - 70, 46, 140); this.text('→ on for ever', a.x - 4, a.y + 60, { font: '500 11px ' + Renderer.SANS, color: C.dim, align: 'right' }); }
    else { const box = { x: rN.x + 4, y: rN.y - 14 }; g.save(); g.fillStyle = '#4f6b88'; g.strokeStyle = 'rgba(5,9,14,0.8)'; g.fillRect(box.x, box.y, 24, 28); g.strokeRect(box.x, box.y, 24, 28); g.fillStyle = '#e0c98a'; g.font = '600 11px ' + Renderer.SANS; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('⎍', box.x + 12, box.y + 14); g.restore(); }
    this.hit('right', { x: rN.x + 8, y: rN.y, r: 22 });
    // nodes and antinodes of a standing wave, read from the string itself
    const pat = lab.show.nodes && lab.vis('nodes') ? w.pattern() : null;
    if (pat && pat.standing) { const top = this.P({ x: 0, y: 0.125 }).y; for (const x of pat.nodes) { const p = this.P({ x, y: 0 }); this.circle(p, 4, Renderer.C.node, 'rgba(5,9,14,0.8)', 1); this.text('N', p.x, top, { font: '700 12px ' + Renderer.MONO, color: Renderer.C.node }); this.boxes.push({ x0: p.x - 6, y0: top - 8, x1: p.x + 6, y1: top + 8 }); }
      for (const x of pat.antinodes) { const p = this.P({ x, y: 0 }); this.text('A', p.x, top, { font: '700 12px ' + Renderer.MONO, color: '#9fe6b8' }); this.boxes.push({ x0: p.x - 6, y0: top - 8, x1: p.x + 6, y1: top + 8 }); }
      if (!lab.hides('harmonic')) this.label('n = ' + pat.n + ' (' + Fmt.ord(pat.n) + ' harmonic)', [{ x: this.w - 14, y: 46, align: 'right' }], { font: '700 13px ' + Renderer.MONO, color: Renderer.C.node, key: 'harm' }); }
    // the dot that is tracked
    const mk = this.P({ x: S.marker, y: w.yAt(S.marker) }); this.circle(mk, 6, C.marker, 'rgba(5,9,14,0.85)', 1.4); this.hit('marker', { x: mk.x, y: mk.y, r: 10 }); this.handles.push({ id: 'marker', role: 'marker', x: mk.x, y: mk.y, r: 10 }); this.body({ x0: mk.x - 6, y0: mk.y - 6, x1: mk.x + 6, y1: mk.y + 6 });
    // the stretch of heights (honest about the picture)
    this.text('heights drawn ' + Fmt.sig(v.ex, 2) + '× larger', this.w - 12, this.h - 14, { font: '500 11px ' + Renderer.SANS, color: C.dim, align: 'right' }); this.boxes.push({ x0: this.w - 170, y0: this.h - 24, x1: this.w, y1: this.h });
    if (vals && !lab.hides('speed')) this.label(Renderer.named('v', null, Fmt.q(w.v1, 'm/s')), [{ x: this.P({ x: 0.04 * L, y: 0 }).x + 30, y: 46, align: 'left' }], { key: 'v' });
    this.hint = lk === 'hand' ? 'Drag the hand up and down to make waves · drag the pink dot along the string' : 'Press ▶ Run · drag the pink dot along the string · click an end to change it'; }
  clamp(p, side) { const g = this.g; g.save(); g.fillStyle = '#4f6b88'; g.strokeStyle = 'rgba(5,9,14,0.8)'; g.fillRect(side < 0 ? p.x - 14 : p.x, p.y - 26, 14, 52); g.strokeRect(side < 0 ? p.x - 14 : p.x, p.y - 26, 14, 52); g.restore(); this.body({ x0: side < 0 ? p.x - 14 : p.x, y0: p.y - 26, x1: side < 0 ? p.x : p.x + 14, y1: p.y + 26 }); }

  // ================= the ripple tank (from above) =================
  ripple() { const lab = this.lab; if (lab.is3d) { (this.r3 = this.r3 || new Ripple3D()).draw(this, lab); return; } this.rippleField(); this.rippleMarks(); }
  // the water, coloured by height: the old two-source sim's teal scale, worked out on a coarse grid of phasors (redone only when the set-up or the canvas changes)
  rippleField() { const lab = this.lab, w = lab.world, g = this.g, v = this.v, wa = v.toWorld(0, 0), wb = v.toWorld(this.w, this.h), a = { x: 0, y: 0 }, b = { x: this.w, y: this.h };
    const cell = lab.dragging ? 4 : 2.5, nx = Math.max(8, Math.round((b.x - a.x) / cell)), ny = Math.max(6, Math.round((b.y - a.y) / cell)), key = nx + 'x' + ny + '|' + wa.x.toFixed(5) + '|' + wb.y.toFixed(5);
    if (!w._grid || w._grid.key !== key) { const P = new Float32Array(nx * ny), Q = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = wa.x + (wb.x - wa.x) * (i + 0.5) / nx, y = wa.y + (wb.y - wa.y) * (j + 0.5) / ny; let [p, q] = w.phasor(x, y); if (w.bar && x > w.bar.x) { p *= w.gain; q *= w.gain; } P[j * nx + i] = p; Q[j * nx + i] = q; } w._grid = { key, P, Q }; }
    const G = w._grid, n = w.s.plane ? 1 : Math.max(1, w.src.length), norm = 1 / n, c = Math.cos(w.w * w.t), s = Math.sin(w.w * w.t);
    if (typeof document !== 'undefined') { if (!this.fc || this.fc.width !== nx || this.fc.height !== ny) { this.fc = document.createElement('canvas'); this.fc.width = nx; this.fc.height = ny; this.fctx = this.fc.getContext('2d'); }
      const img = this.fctx.createImageData(nx, ny), d = img.data; for (let k = 0; k < nx * ny; k++) { const psi = clamp((G.P[k] * c + G.Q[k] * s) * norm, -1, 1), lum = 0.5 + psi * 0.5, o = k << 2; d[o] = 18 + lum * 110; d[o + 1] = 26 + lum * 185; d[o + 2] = 36 + lum * 195; d[o + 3] = 255; }
      this.fctx.putImageData(img, 0, 0); g.save(); g.imageSmoothingEnabled = true; g.drawImage(this.fc, a.x, a.y, b.x - a.x, b.y - a.y); g.restore(); }
    this.tank = { a: this.P({ x: 0, y: Setup.H / 2 }), b: this.P({ x: Setup.W, y: -Setup.H / 2 }) }; this.hit('tank', { rect: [a, b] }); }
  rippleMarks() { const lab = this.lab, w = lab.world, R = lab.setup.ripple, C = Renderer.C, g = this.g, vals = this.values, sc = this.v.s;
    // nodal and bright lines (the old sim showed neither: here they are drawn from Δr exactly)
    for (const [kind, col, on] of [['nodal', 'rgba(255,138,152,0.85)', lab.show.nodal && lab.vis('nodal')], ['antinodal', 'rgba(127,224,164,0.75)', lab.show.antinodal && lab.vis('antinodal')]]) { if (!on) continue;
      for (const Ln of w.lines(kind)) { g.save(); g.strokeStyle = col; g.lineWidth = 1.6; g.setLineDash(kind === 'nodal' ? [6, 5] : [2, 4]); g.beginPath(); let on2 = false, last = null; for (const p of Ln.pts) { if (!p) { on2 = false; continue; } const q = this.P(p); if (on2) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); on2 = true; if (q.x > 30 && q.x < this.w - 12 && q.y > 14 && q.y < this.h - 14) last = q; } g.stroke(); g.restore();
        if (kind === 'nodal' && last && !lab.hides('nodal-number')) { const lbl = Ln.order ? Fmt.ord(Ln.order) : 'middle'; this.label(lbl, [{ x: last.x - 6, y: last.y + (last.y > this.h / 2 ? -10 : 10), align: 'right' }], { font: '600 11px ' + Renderer.MONO, color: '#ff9aa8', key: 'nl' + Ln.q, plate: true, optional: true }); } } }
    // one slit: its dark directions a sin θ = mλ, as lines from the slit's centre (the far pattern: they start rStart out)
    if (w.single && lab.show.nodal && lab.vis('nodal')) for (const Ln of w.minimaLines()) { g.save(); g.strokeStyle = 'rgba(255,138,152,0.85)'; g.lineWidth = 1.6; g.setLineDash([6, 5]); g.beginPath(); let last = null;
      Ln.pts.forEach((p, i) => { const q = this.P(p); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); if (q.x > 30 && q.x < this.w - 12 && q.y > 14 && q.y < this.h - 14) last = q; }); g.stroke(); g.restore();
      const a0 = this.P(Ln.pts[0]), a1 = this.P(Ln.pts[Ln.pts.length - 1]); this.lines.push([a0.x, a0.y, a1.x, a1.y]);
      if (last && !lab.hides('nodal-number')) this.label(Fmt.ord(Ln.order), [{ x: last.x - 6, y: last.y + (last.y > this.h / 2 ? -10 : 10), align: 'right' }], { font: '600 11px ' + Renderer.MONO, color: '#ff9aa8', key: 'mn' + Ln.m, plate: true, optional: true }); }
    // the barrier
    if (w.bar) { const b = w.bar, top = Setup.H / 2, segs = []; let y = top; const sl = w.slits.slice().sort((p, q) => q.y - p.y); for (const s of sl) { segs.push([y, s.y + s.w / 2]); y = s.y - s.w / 2; } segs.push([y, -top]);
      for (const [y0, y1] of segs) if (y0 - y1 > 1e-4) { const p0 = this.P({ x: b.x, y: y0 }), p1 = this.P({ x: b.x, y: y1 }); g.fillStyle = '#5a6b7c'; g.fillRect(p0.x - 3, p0.y, 6, p1.y - p0.y); g.strokeStyle = 'rgba(5,9,14,0.8)'; g.lineWidth = 1; g.strokeRect(p0.x - 3, p0.y, 6, p1.y - p0.y); this.lines.push([p0.x, p0.y, p1.x, p1.y]); }
      const mid = this.P({ x: b.x, y: top - 0.01 }); this.hit('barrier', { seg: [this.P({ x: b.x, y: top }), this.P({ x: b.x, y: -top })], r: 8 }); this.handles.push({ id: 'barrier', role: 'barrier', x: mid.x, y: mid.y + 6, r: 8 }); this.handle({ x: mid.x, y: mid.y + 6 }, 'barrier', 'barrier', 4.5); this.handles.pop();
      // the slit width a, as a bracket on the near side of the barrier (on the upper slit when there are two)
      { const sl = w.slits.slice().sort((p, q) => q.y - p.y)[0], A = this.P({ x: b.x, y: sl.y + sl.w / 2 }), B = this.P({ x: b.x, y: sl.y - sl.w / 2 }), xb = A.x - 12, col = 'rgba(159,216,255,0.85)';
        if (B.y - A.y > 6) { this.line({ x: xb, y: A.y }, { x: xb, y: B.y }, col, 1.5); this.line({ x: xb - 4, y: A.y }, { x: xb + 4, y: A.y }, col, 1.5); this.line({ x: xb - 4, y: B.y }, { x: xb + 4, y: B.y }, col, 1.5);
          const m = { x: xb, y: (A.y + B.y) / 2 }; this.label(vals && !lab.hides('spacing') ? Renderer.named('a', null, Fmt.cm(w.a)) : Renderer.sym('a', null), [{ x: xb - 8, y: m.y, align: 'right' }, { x: xb - 8, y: A.y - 12, align: 'right' }, { x: xb - 8, y: B.y + 12, align: 'right' }], { color: '#bfe3ff', key: 'aw', anchor: m }); } }
      // the angle θ from straight through to P, for one slit
      if (w.single && R.P.x > b.x + 0.01) { const c = this.P({ x: b.x, y: 0 }), Pc = this.P(R.P), th = Math.atan2(R.P.y, R.P.x - b.x), rr = Math.min(42, 0.6 * V.dist(c, Pc)), far = this.P({ x: Math.min(Setup.W + 0.1, b.x + 0.45), y: 0 });
        this.line(c, far, 'rgba(232,238,244,0.45)', 1.2, [3, 4]); this.line(c, Pc, 'rgba(240,200,96,0.7)', 1.2);
        g.save(); g.strokeStyle = '#f0c860'; g.lineWidth = 1.6; g.beginPath(); g.arc(c.x, c.y, rr, Math.min(0, -th), Math.max(0, -th)); g.stroke(); g.restore();
        const mid = { x: c.x + (rr + 14) * Math.cos(-th / 2), y: c.y + (rr + 14) * Math.sin(-th / 2) };
        this.label(vals && !lab.hides('angle') ? Renderer.named('θ', null, Fmt.deg(th * 180 / Math.PI, 1)) : Renderer.sym('θ', null), [{ x: mid.x + 4, y: mid.y, align: 'left' }, { x: mid.x, y: mid.y + (th > 0 ? -12 : 12) }], { color: '#f0c860', key: 'th1', anchor: mid }); }
      if (w.gain > 1.5) this.label('behind the barrier: colors ×' + Fmt.sig(w.gain, 2), [{ x: this.tank.b.x - 6, y: this.tank.b.y - 12, align: 'right' }], { font: '500 11px ' + Renderer.SANS, color: C.dim, plate: true, key: 'gain', optional: true }); }
    else if (R.plane) { const a = this.P({ x: 0.01, y: Setup.H / 2 - 0.01 }); this.label('plane wave →', [{ x: a.x + 4, y: a.y + 10, align: 'left' }], { font: '500 12px ' + Renderer.SANS, color: C.text, plate: true, key: 'pw', optional: true }); }
    // the semicircular screen: every direction from −90° to +90°, so every bright fringe lands on it
    if (w.arc) this.arcScreen();
    // the screen line
    if (R.screen != null && !R.arc) { const p0 = this.P({ x: R.screen, y: Setup.H / 2 }), p1 = this.P({ x: R.screen, y: -Setup.H / 2 }); this.line(p0, p1, 'rgba(255,255,255,0.55)', 3); this.hit('screen', { seg: [p0, p1], r: 7 }); this.handles.push({ id: 'screen', role: 'screen', x: p0.x, y: (p0.y + p1.y) / 2, r: 7, seg: [p0, p1] });
      this.label('screen', [{ x: p0.x - 4, y: p0.y + 12, align: 'right' }], { font: '500 11px ' + Renderer.SANS, color: C.dim, key: 'scr', plate: true, optional: true }); }
    // paths from the two sources to P, drawn as waves (from the old sim), and Δr
    const P = R.P, pp = w.pair, Pc = this.P(P), q = w.paths(P.x, P.y);
    if (pp && lab.show.paths && lab.vis('paths')) { const cols = [C.s1, C.s2]; pp.forEach((s, k) => { const a = this.P(s), d = V.sub(Pc, a), Lr = V.len(d) || 1, u = V.mul(d, 1 / Lr), n = V.left(u), lam = w.lambda * sc, A = 6;
        g.save(); g.strokeStyle = cols[k]; g.lineWidth = 1.8; g.beginPath(); for (let s2 = 0; s2 <= Lr; s2 += 2) { const disp = -A * Math.cos(TAU * s2 / lam + s.ph - w.w * w.t), x = a.x + u.x * s2 + n.x * disp, y = a.y + u.y * s2 + n.y * disp; s2 ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.restore(); this.lines.push([a.x, a.y, Pc.x, Pc.y]);
        if (vals && !lab.hides('pathdiff')) { const m = V.at(a, u, Lr * 0.55), nm = k ? 'r₂' : 'r₁'; this.label([...Renderer.sym('r', String(k + 1)), Renderer.val(' = ' + Fmt.cm(k ? q.r2 : q.r1))], [{ x: m.x + n.x * 16 * (k ? -1 : 1), y: m.y + n.y * 16 * (k ? -1 : 1) }], { anchor: m, color: cols[k], key: 'r' + k }); } }); }
    // the sources: gold discs, hollow when switched off, with the old sim's halo labels and the spacing bracket d
    if (!R.plane) { R.sources.forEach((s, i) => { const c = this.P(s), on = s.on, gr = g.createRadialGradient(c.x - 1.8, c.y - 2, 0.4, c.x, c.y, 7); gr.addColorStop(0, '#fff2c4'); gr.addColorStop(0.6, '#ffd66b'); gr.addColorStop(1, '#c99a2e');
        this.circle(c, 7, on ? gr : 'rgba(40,52,66,0.92)', on ? 'rgba(0,0,0,0.45)' : 'rgba(255,214,107,0.5)', 1.5); if (lab.sel === s.id) this.circle(c, 10.5, null, C.gold, 1.4);
        this.hit(s.id, { x: c.x, y: c.y, r: 11 }); this.handles.push({ id: s.id, role: 'source', x: c.x, y: c.y, r: 11 }); this.body({ x0: c.x - 8, y0: c.y - 8, x1: c.x + 8, y1: c.y + 8 });
        this.label('S' + '₁₂₃₄'[i], [{ x: c.x, y: c.y - 17 }, { x: c.x, y: c.y + 18 }, { x: c.x + 14, y: c.y, align: 'left' }], { color: on ? '#ffffff' : 'rgba(255,255,255,0.65)', key: 'S' + s.id }); });
      if (pp && w.src.length >= 2) { const a = this.P(pp[0]), b = this.P(pp[1]), d = V.sub(b, a), l = V.len(d); if (l > 14) { const u = V.mul(d, 1 / l), n = V.left(u), off = -14, A = V.at(a, n, off), B = V.at(b, n, off);
          this.line(A, B, 'rgba(255,214,107,0.6)', 1.5); this.line(V.at(A, n, -4), V.at(A, n, 4), 'rgba(255,214,107,0.6)', 1.5); this.line(V.at(B, n, -4), V.at(B, n, 4), 'rgba(255,214,107,0.6)', 1.5);
          const m = V.mul(V.add(A, B), 0.5); this.label(vals && !lab.hides('spacing') ? Renderer.named('d', null, Fmt.cm(w.d)) : Renderer.sym('d', null), [{ x: m.x + n.x * 12, y: m.y + n.y * 12, align: n.x < 0 ? 'right' : 'left' }, { x: m.x - n.x * 30, y: m.y - n.y * 30, align: n.x < 0 ? 'left' : 'right' }], { color: '#ffd66b', key: 'd', anchor: m }); } } }
    else if (w.bar && w.bar.n === 2 && vals && !lab.hides('spacing')) { const b = this.P({ x: w.bar.x, y: 0 }); this.label(Renderer.named('d', null, Fmt.cm(w.bar.d)), [{ x: b.x - 10, y: b.y, align: 'right' }], { color: '#ffd66b', key: 'd' }); }
    // the detector P, coloured by what happens there (green: bright, pink: dark, amber: between)
    const sa = Panel.slitAt(w, R.P);
    const miss = q && q.type === 'constructive' && Panel.missingAt(w, R.P), col = miss && vals && !lab.hides('type') ? C.mid : sa && vals && !lab.hides('type') ? (sa.verdict === 'dark' ? C.bad : sa.verdict === 'central' ? C.good : C.mid) : !q || !vals || lab.hides('type') ? '#ffffff' : q.type === 'constructive' ? C.good : q.type === 'destructive' ? C.bad : C.mid;
    g.save(); this.circle(Pc, 9, 'rgba(15,23,34,0.55)', col, 2.5); g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); g.moveTo(Pc.x - 14, Pc.y); g.lineTo(Pc.x - 5, Pc.y); g.moveTo(Pc.x + 5, Pc.y); g.lineTo(Pc.x + 14, Pc.y); g.moveTo(Pc.x, Pc.y - 14); g.lineTo(Pc.x, Pc.y - 5); g.moveTo(Pc.x, Pc.y + 5); g.lineTo(Pc.x, Pc.y + 14); g.stroke(); this.circle(Pc, 2, col); g.restore();
    this.hit('P', { x: Pc.x, y: Pc.y, r: 14 }); this.handles.push({ id: 'P', role: 'detector', x: Pc.x, y: Pc.y, r: 14 }); this.body({ x0: Pc.x - 14, y0: Pc.y - 14, x1: Pc.x + 14, y1: Pc.y + 14 });
    const head = q && vals && !lab.hides('pathdiff') ? [{ t: 'P  ', f: 'bold 13px ' + Renderer.SANS }, { t: 'Δ', f: 'italic 600 14px ' + Renderer.SERIF }, ...Renderer.sym('r', null), Renderer.val(' = ' + Fmt.sig(Math.abs(q.dr) / w.lambda, 3) + ' λ')] : [{ t: 'P', f: 'bold 13px ' + Renderer.SANS }];
    this.labels.unshift({ str: head, at: [{ x: Pc.x + 16, y: Pc.y - 14, align: 'left' }, { x: Pc.x - 16, y: Pc.y - 14, align: 'right' }, { x: Pc.x + 16, y: Pc.y + 16, align: 'left' }, { x: Pc.x - 16, y: Pc.y + 16, align: 'right' }], o: { color: col, key: 'P', anchor: Pc } });
    // a scale bar (the bench's own; the ruler is the tool)
    const sb = this.v.toWorld(this.w - 84, this.h - 22), s0 = this.P(w.arc ? sb : { x: 0.02, y: -Setup.H / 2 + 0.015 }), s1 = this.P(w.arc ? { x: sb.x + 0.05, y: sb.y } : { x: 0.07, y: -Setup.H / 2 + 0.015 }); this.line(s0, s1, '#e8eef4', 2); this.line({ x: s0.x, y: s0.y - 4 }, { x: s0.x, y: s0.y + 4 }, '#e8eef4', 2); this.line({ x: s1.x, y: s1.y - 4 }, { x: s1.x, y: s1.y + 4 }, '#e8eef4', 2);
    this.label('5 cm', [{ x: (s0.x + s1.x) / 2, y: s0.y - 11 }], { font: '600 11px ' + Renderer.MONO, color: '#e8eef4', key: 'scale', plate: true, optional: true });
    if (vals && !lab.hides('wavelength')) this.label(Renderer.named('λ', null, Fmt.cm(w.lambda)), [...(w.arc ? [{ x: this.w - 10, y: 48, align: 'right' }, { x: this.w - 10, y: this.h - 50, align: 'right' }] : []), { x: this.tank.b.x - 8, y: this.tank.a.y + 12, align: 'right' }, { x: this.tank.b.x - 8, y: this.tank.b.y - 30, align: 'right' }, { x: this.tank.a.x + 8, y: this.tank.a.y + 12, align: 'left' }, { x: this.tank.b.x - 70, y: this.tank.a.y + 12, align: 'right' }], { key: 'lam', plate: true, optional: true });
    this.hint = w.arc ? 'Semicircle: every direction, −90° … +90°' : w.single ? 'Dark lines: a sin θ = mλ, the far pattern (close to the slit it is not yet formed) · drag P' : 'Drag P, the sources, the barrier or the screen line · click the water for the tank’s settings';
  }

  arcScreen() { const lab = this.lab, w = lab.world, A = w.arc, g = this.g, C = Renderer.C, vals = this.values, pts = [];
    for (let i = 0; i <= 120; i++) pts.push(this.P(w.arcPoint(-Math.PI / 2 + Math.PI * i / 120)));
    g.save(); g.strokeStyle = 'rgba(10,17,25,0.7)'; g.lineWidth = 6; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.stroke(); g.restore(); for (let i = 0; i < pts.length - 1; i += 6) this.lines.push([pts[i].x, pts[i].y, pts[Math.min(i + 6, pts.length - 1)].x, pts[Math.min(i + 6, pts.length - 1)].y]);
    for (let i = 0; i <= 120; i += 10) this.hit('screen', { x: pts[i].x, y: pts[i].y, r: 7 });
    // straight ahead, for reading θ
    const M = this.P(A.M), ahead = this.P(w.arcPoint(0)); this.line(M, ahead, 'rgba(232,238,244,0.35)', 1.1, [3, 5]);
    // where it is dark (the nodal switch), then the bright fringes, numbered m from the middle out
    if (lab.show.nodal && lab.vis('nodal')) for (const q of w.darks()) { const p = w.arcPoint(q.theta), c = this.P(p), o = V.unit(V.sub(c, M)); this.line(V.at(c, o, -6), V.at(c, o, 6), 'rgba(255,138,152,0.95)', 2); }
    const F = w.fringes(), at = F.map((f) => ({ f, c: this.P(w.arcPoint(f.theta)) })); for (const q of at) { this.circle(q.c, 4, q.f.grazing ? '#ffb35c' : '#f0c860', 'rgba(5,9,14,0.85)', 1.1); this.body({ x0: q.c.x - 4, y0: q.c.y - 4, x1: q.c.x + 4, y1: q.c.y + 4 }); }
    // labels: 0 and the outermost first, then the rest from the middle out, each kept only if it has room (crowded screens are thinned)
    const mm = F.length ? Math.max(...F.map((f) => Math.abs(f.m))) : 0, order = at.slice().sort((a, b) => { const k = (q) => (q.f.m === 0 ? 0 : Math.abs(q.f.m) === mm ? 1 : 2 + Math.abs(q.f.m)); return k(a) - k(b); }), kept = [];
    if (!lab.hides('count')) for (const q of order) { const o = V.unit(V.sub(q.c, M)), gap = q.f.grazing ? 26 : 17; if (kept.some((k) => V.dist(k, q.c) < 24)) continue; kept.push(q.c);
      const txt = (q.f.m > 0 ? '+' : q.f.m < 0 ? '−' : '') + Math.abs(q.f.m) + (q.f.grazing ? ' (90°: grazing)' : ''), x = q.c.x + o.x * gap, y = q.c.y + o.y * gap;
      this.label(txt, [{ x, y, align: o.x > 0.35 ? 'left' : o.x < -0.35 ? 'right' : undefined }, { x: x + o.x * 10, y: y + o.y * 10, align: o.x > 0.35 ? 'left' : undefined }], { font: '700 11.5px ' + Renderer.MONO, color: q.f.grazing ? '#ffb35c' : '#f6dc8a', key: 'fr' + q.f.m, plate: true, optional: true }); }
    // the handle that sets R
    const h = this.P(w.arcPoint(-80 * Math.PI / 180)); if (lab.canEdit('screen', 'R')) { this.handle(h, 'arcR', 'arcR', 4.5); this.handles.pop(); this.handles.push({ id: 'arcR', role: 'arcR', x: h.x, y: h.y, r: 9 }); }
    this.label(vals && !lab.hides('spacing') ? Renderer.named('R', null, Fmt.cm(A.R)) : Renderer.sym('R', null), [{ x: h.x + 10, y: h.y + 4, align: 'left' }, { x: h.x - 10, y: h.y + 4, align: 'right' }], { color: '#e8eef4', key: 'aR', anchor: h, optional: true });
    // the count, written the professor's way
    if (vals && !lab.hides('count') && w.pair) { const inStep = Math.abs(w.dPhi) < 1e-9, txt = w.coincide ? 'S₁ on top of S₂: no fringes, the screen evenly lit' : inStep ? 'm ≤ d/λ = ' + Fmt.fix(w.d / w.lambda, 2) + ' → ' + F.length + (F.length === 1 ? ' bright fringe' : ' bright fringes') : F.length + (F.length === 1 ? ' bright fringe' : ' bright fringes') + ' on the screen';
      this.labels.unshift({ str: txt, at: [{ x: 14, y: this.h - 16, align: 'left' }, { x: this.w - 14, y: 48, align: 'right' }, { x: this.w - 14, y: this.h - 40, align: 'right' }], o: { font: '700 12.5px ' + Renderer.MONO, color: '#f6dc8a', key: 'cnt', plate: true } }); } }

  // ================= sound =================
  tube() { const lab = this.lab, w = lab.world, C = Renderer.C, g = this.g, L = w.L, vals = this.values, sc = this.v.s, hgt = 0.13 * L, ends = w.ends;
    const a = this.P({ x: 0, y: hgt }), b = this.P({ x: L, y: -hgt }), H = b.y - a.y;
    g.fillStyle = 'rgba(159,208,255,0.06)'; g.fillRect(a.x, a.y, b.x - a.x, H); this.line(a, { x: b.x, y: a.y }, '#9fb3c6', 3); this.line({ x: a.x, y: b.y }, b, '#9fb3c6', 3);
    if (w.mode === 'travel') { g.fillStyle = '#4f6b88'; g.fillRect(a.x - 22, a.y - 6, 20, H + 12); g.strokeStyle = 'rgba(5,9,14,0.8)'; g.strokeRect(a.x - 22, a.y - 6, 20, H + 12); this.text('speaker', a.x - 12, b.y + 22, { font: '500 11px ' + Renderer.SANS, color: C.dim }); }
    else { if (ends !== 'oo') { g.fillStyle = '#9fb3c6'; g.fillRect(a.x - 6, a.y - 1.5, 6, H + 3); } if (ends === 'cc') { g.fillStyle = '#9fb3c6'; g.fillRect(b.x, a.y - 1.5, 6, H + 3); } }
    const endWord = (txt, x) => { g.font = '500 11px ' + Renderer.SANS; const tw = g.measureText(txt).width, cx = clamp(x, tw / 2 + 4, this.w - tw / 2 - 4); this.text(txt, cx, a.y - 14, { font: '500 11px ' + Renderer.SANS, color: C.dim }); this.boxes.push({ x0: cx - tw / 2 - 3, y0: a.y - 22, x1: cx + tw / 2 + 3, y1: a.y - 6 }); };
    endWord(ends === 'oo' || w.mode === 'travel' ? 'open' : 'closed', a.x); endWord(w.mode === 'travel' ? 'open (sound leaves)' : ends === 'cc' ? 'closed' : 'open', b.x);
    // the air: dots pushed along by s(x, t), shaded by the pressure (drawn far larger than real: micrometres)
    if (lab.show.particles && lab.vis('particles')) { const cols = 70, rows = 9, dx = L / cols, amp = 0.42 * dx; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x0 = (i + 0.5 + (rnd() - 0.5) * 0.5) * dx, y0 = -hgt + 2 * hgt * (j + 0.5 + (rnd() - 0.5) * 0.4) / rows, s = w.disp(x0), p = w.press(x0), q = this.P({ x: x0 + amp * s, y: y0 });
        g.fillStyle = p > 0 ? 'rgba(255,170,120,' + (0.55 + 0.4 * p) + ')' : 'rgba(127,214,255,' + (0.55 - 0.3 * p) + ')'; g.beginPath(); g.arc(q.x, q.y, 2.2, 0, TAU); g.fill(); }
      // three marked molecules: each just jiggles about its own place
      for (const f of [0.25, 0.5, 0.75]) { const x0 = f * L, q = this.P({ x: x0 + amp * w.disp(x0), y: 0 }); this.circle(q, 4, '#ffd66b', 'rgba(5,9,14,0.8)', 1); } }
    if (lab.show.nodes && lab.vis('nodes') && w.mode === 'standing') { const nd = w.nodes(); for (const x of nd.disp) { const p = this.P({ x, y: -hgt }); this.text('N', p.x, p.y + 14, { font: '700 12px ' + Renderer.MONO, color: C.node }); this.boxes.push({ x0: p.x - 6, y0: p.y + 6, x1: p.x + 6, y1: p.y + 22 }); }
      for (const x of nd.press) { const p = this.P({ x, y: -hgt }); this.text('A', p.x, p.y + 14, { font: '700 12px ' + Renderer.MONO, color: '#9fe6b8' }); this.boxes.push({ x0: p.x - 6, y0: p.y + 6, x1: p.x + 6, y1: p.y + 22 }); }
      g.font = '500 11px ' + Renderer.SANS; const lg = this.fitText('N: air still (displacement node) · A: air moves most', this.w - a.x - 8), lw = g.measureText(lg).width; this.text(lg, a.x, this.P({ x: 0, y: -hgt }).y + 34, { font: '500 11px ' + Renderer.SANS, color: C.dim, align: 'left' }); this.boxes.push({ x0: a.x, y0: b.y + 26, x1: a.x + lw, y1: b.y + 42 }); }
    // the length scale
    const y = -hgt - 0.17 * L, s0 = this.P({ x: 0, y }), s1 = this.P({ x: L, y }); this.line(s0, s1, 'rgba(200,214,228,0.35)', 1); const st = Graphs.step(L * 100, 6); g.font = '11px ' + Renderer.MONO; g.fillStyle = 'rgba(200,214,228,0.65)'; g.textAlign = 'center'; g.textBaseline = 'top';
    for (let x = 0; x <= L * 100 + 1e-6; x += st) { const p = this.P({ x: x / 100, y }); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y + 5); g.stroke(); g.fillText(Fmt.tick(x, st), p.x, p.y + 6); } const rm = s1.x + 52 < this.w; g.textAlign = rm ? 'left' : 'right'; g.fillText('x (cm)', rm ? s1.x + 8 : s1.x, rm ? s1.y - 2 : s1.y + 18); this.boxes.push({ x0: Math.max(0, s0.x - 12), y0: s0.y, x1: Math.min(this.w, s1.x + (rm ? 50 : 14)), y1: s0.y + (rm ? 20 : 32) });
    this.hit('tube', { rect: [a, b] });
    if (vals) this.label(w.mode === 'travel' ? Renderer.named('λ', null, Fmt.len(w.lambda)) : [...Renderer.sym('f', String(w.h)), Renderer.val(' = ' + (lab.hides('frequency') ? '?' : Fmt.hz(w.f)))], [{ x: this.w - 14, y: 46, align: 'right' }], { key: 'f' });
    this.hint = w.mode === 'travel' ? 'Dots: the air. Orange: squeezed (high pressure); blue: spread out (low)' : 'Pick the tube to change its ends, its length and the harmonic'; }
  beatsScene() { const lab = this.lab, w = lab.world, b = lab.setup.sound.beats, C = Renderer.C, g = this.g, t = w.t, W = this.w, H = this.h, vals = this.values;
    // two tuning forks and a loudness meter
    const fork = (x, label, col) => { g.save(); g.strokeStyle = col; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 9, 70); g.lineTo(x - 9, 130); g.quadraticCurveTo(x - 9, 146, x, 146); g.quadraticCurveTo(x + 9, 146, x + 9, 130); g.lineTo(x + 9, 70); g.moveTo(x, 146); g.lineTo(x, 176); g.stroke(); g.restore();
      label.forEach((t, i) => this.text(t, x, 194 + 17 * i, { font: (i ? '600 12px ' : 'italic 600 15px ') + (i ? Renderer.MONO : Renderer.SERIF), color: col })); this.boxes.push({ x0: x - 36, y0: 184, x1: x + 36, y1: 222 }); };
    fork(W * 0.12, ['f₁', Fmt.hz(b.f1, 4)], C.s1); fork(W * 0.38, ['f₂', Fmt.hz(b.f2, 4)], C.s2);
    const e = w.envelope(t) / 2, mx = W * 0.62, my = 60, mh = H - 150; g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(mx, my, 34, mh); const gr = g.createLinearGradient(0, my + mh, 0, my); gr.addColorStop(0, '#7fd68f'); gr.addColorStop(1, '#f0c860'); g.fillStyle = gr; g.fillRect(mx, my + mh * (1 - e * e), 34, mh * e * e);
    this.text('loudness', mx + 17, my + mh + 14, { font: '500 12px ' + Renderer.SANS, color: C.dim }); this.boxes.push({ x0: mx - 20, y0: my + mh + 4, x1: mx + 54, y1: my + mh + 24 });
    // a speaker cone that throbs with the loudness
    const sx = W * 0.82, sy = H * 0.42, r = 26 + 10 * e; g.fillStyle = '#4f6b88'; g.fillRect(sx - 30, sy - 22, 18, 44); g.beginPath(); g.moveTo(sx - 12, sy - 14); g.lineTo(sx + 8, sy - r); g.lineTo(sx + 8, sy + r); g.lineTo(sx - 12, sy + 14); g.closePath(); g.fillStyle = '#6f8aa6'; g.fill();
    for (let k = 1; k <= 3; k++) { g.strokeStyle = 'rgba(240,200,96,' + (e * 0.8 / k) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(sx + 8, sy, r + k * 14, -0.6, 0.6); g.stroke(); }
    if (vals && !lab.hides('beat')) this.label([...Renderer.sym('f', 'beat'), Renderer.val(' = |f₁ − f₂| = ' + Fmt.hz(w.fBeat, 3))], [{ x: 16, y: 46, align: 'left' }], { key: 'fb' });
    this.text(lab.audio ? '🔊 sound on' : 'sound off (button under the picture)', W - 14, H - 14, { font: '500 11px ' + Renderer.SANS, color: lab.audio ? '#f0c860' : C.dim, align: 'right' }); this.boxes.push({ x0: W - 240, y0: H - 24, x1: W, y1: H });
    this.hit('beats', { rect: [{ x: 0, y: 0 }, { x: W, y: H }] }); this.hint = 'Count the loud moments with the stopwatch · change f₂ by a few Hz'; }
  doppler() { const lab = this.lab, w = lab.world, D = SoundSim.DOP, C = Renderer.C, g = this.g, vals = this.values, t = w.t;
    // the ground line
    const gA = this.P({ x: -25, y: -12 }), gB = this.P({ x: 25, y: -12 }); this.line(gA, gB, 'rgba(200,214,228,0.3)', 1);
    if (lab.show.crests && lab.vis('crests')) for (const c of w.crests()) { const p = this.P({ x: c.x, y: 0 }), r = c.r * this.v.s; if (r < 0.5) continue; g.strokeStyle = 'rgba(159,208,255,' + clamp(0.85 - c.r / 60, 0.2, 0.85) + ')'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke(); }
    const s = this.P({ x: w.srcX(t), y: 0 }); this.ball(s, 9, '#ffd66b'); if (lab.setup.sound.doppler.vs > 0) this.arrow({ x: s.x + 12, y: s.y }, { x: s.x + 12 + Math.min(60, lab.setup.sound.doppler.vs / 8), y: s.y }, C.force, { width: 2.4, head: 9 });
    this.body({ x0: s.x - 9, y0: s.y - 9, x1: s.x + 9, y1: s.y + 9 }); this.label(vals ? Renderer.named('v', 's', Fmt.q(lab.setup.sound.doppler.vs, 'm/s')) : Renderer.sym('v', 's'), Renderer.around(s, 22), { anchor: s, color: C.force, key: 'vs' });
    for (const [xL, nm, col] of [[D.xa, 'A (ahead)', '#7fd6ff'], [D.xb, 'B (behind)', '#ff9f6b']]) { const p = this.P({ x: xL, y: 0 }); this.ball(p, 7, col); this.body({ x0: p.x - 7, y0: p.y - 7, x1: p.x + 7, y1: p.y + 7 });
      const hd = w.heard(xL), pr = w.predicted(xL), txt = vals && hd != null && !lab.hides('heard') ? nm + ': hears ' + Fmt.hz(hd) : nm; this.label(txt, [{ x: p.x, y: p.y + 30 }, { x: p.x, y: p.y - 26 }], { color: col, key: 'L' + nm, plate: true }); }
    const sc0 = this.P({ x: -24, y: -11 }), sc1 = this.P({ x: -14, y: -11 }); this.line(sc0, sc1, '#e8eef4', 2); this.label('10 m', [{ x: (sc0.x + sc1.x) / 2, y: sc0.y - 11 }], { font: '600 11px ' + Renderer.MONO, color: '#e8eef4', key: 'sc', plate: true, optional: true });
    if (vals && !lab.hides('wavelength')) this.label([...Renderer.sym('f', null), Renderer.val(' = ' + Fmt.hz(lab.setup.sound.doppler.f) + ',  '), ...Renderer.sym('v', null), Renderer.val(' = 343 m/s' + (w.mach >= 1 ? ',  Mach ' + Fmt.sig(w.mach, 3) : ''))], [{ x: this.w - 14, y: 46, align: 'right' }], { key: 'fd' });
    this.hit('doppler', { rect: [{ x: 0, y: 0 }, { x: this.w, y: this.h }] }); this.hint = w.ended ? 'The source has gone: ↺ to start again' : 'Press ▶ Run: count the crests reaching each listener'; }

  // ================= the ruler (a measuring tool: its reading stays when values are hidden) =================
  rulerTool() { const r = this.lab.ruler; if (!r || this.lab.is3d) return; const g = this.g, a = this.P(r.a), b = this.P(r.b), d = V.sub(b, a), l = V.len(d); if (l < 2) return; const u = V.mul(d, 1 / l), n = V.left(u), len = this.lab.rulerLength;
    const wpx = 16, A1 = V.at(a, n, -wpx / 2), A2 = V.at(a, n, wpx / 2), B1 = V.at(b, n, -wpx / 2), B2 = V.at(b, n, wpx / 2);
    g.save(); g.fillStyle = 'rgba(232,214,160,0.82)'; g.strokeStyle = 'rgba(60,45,10,0.9)'; g.lineWidth = 1; g.beginPath(); g.moveTo(A1.x, A1.y); g.lineTo(B1.x, B1.y); g.lineTo(B2.x, B2.y); g.lineTo(A2.x, A2.y); g.closePath(); g.fill(); g.stroke();
    // ticks every mm, cm, 10 cm or m as fits
    const per = l / Math.max(1e-9, len), steps = [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5], st = steps.find((s) => s * per >= 5) || 10; g.strokeStyle = 'rgba(40,30,8,0.9)';
    for (let k = 0, x = 0; x <= len + 1e-9 && k < 400; k++, x = k * st) { const p = V.at(a, u, x * per), big = Math.abs((x / (st * 10)) - Math.round(x / (st * 10))) < 1e-6, mid = Math.abs((x / (st * 5)) - Math.round(x / (st * 5))) < 1e-6, h = big ? 8 : mid ? 6 : 3.5, q = V.at(p, n, -wpx / 2); g.lineWidth = big ? 1.3 : 0.8; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x + n.x * h, q.y + n.y * h); g.stroke(); }
    g.restore(); this.lines.push([a.x, a.y, b.x, b.y]);
    this.handles.push({ id: 'ruler', role: 'ruler-a', x: a.x, y: a.y, r: 9 }, { id: 'ruler', role: 'ruler-b', x: b.x, y: b.y, r: 9 }); this.hit('ruler', { seg: [a, b], r: 9 }); this.handles.push({ id: 'ruler', role: 'ruler', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: 0, seg: [a, b] });
    this.circle(a, 4, Renderer.C.gold, 'rgba(5,9,14,0.8)', 1); this.circle(b, 4, Renderer.C.gold, 'rgba(5,9,14,0.8)', 1);
    const m = V.mul(V.add(a, b), 0.5), txt = '📏 ' + Fmt.len(len, 4); this.label(txt, [{ x: m.x + n.x * 20, y: m.y + n.y * 20 }, { x: m.x - n.x * 20, y: m.y - n.y * 20 }], { anchor: m, font: '700 12px ' + Renderer.MONO, color: '#f6e7b8', plate: true, key: 'ruler' }); }
}
