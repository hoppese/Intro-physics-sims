// =====================================================================
// ModeRenderer -- what the Waves and Polarization renderers share: the dark
// canvas, text sizes from CONVENTIONS ("Canvas text and symbol sizes"), and a
// label placer: every label tries its candidate places in order and takes
// the first that sits on no other label, no reserved corner and stays on the
// canvas (an optional label is dropped rather than forced). The placed boxes
// are kept in `this.placed`, which the tests read.
// =====================================================================
class ModeRenderer {
  static C = { bg: '#0f1722', panel: '#121d2a', grid: 'rgba(255,255,255,0.05)', line: 'rgba(255,255,255,0.16)', text: '#dce6f0', dim: '#93a5b7', tick: '#8193a6', gold: '#f0c860', halo: 'rgba(9,14,21,0.92)',
    pink: '#ff8fa8', cyan: '#7fe0ff', red: '#ff7a6e', green: '#7fd1a4', body: '#2b3644', bodyEdge: '#93a4b6', glass: 'rgba(120,190,255,0.16)', glassEdge: 'rgba(170,215,255,0.8)' };
  static MONO = "'JetBrains Mono', monospace"; static SERIF = "'Source Serif 4', serif"; static SANS = "'Source Sans 3', sans-serif";
  static LABEL = '600 13px ' + "'JetBrains Mono', monospace"; static CAP = '500 12px ' + "'Source Sans 3', sans-serif"; static TICK = '500 11px ' + "'JetBrains Mono', monospace";
  begin(g, w, h, reserve) { this.g = g; this.w = w; this.h = h; this.placed = []; this.reserved = (reserve || []).slice(); this.hits = []; }
  overlaps(b) { const all = this.placed.concat(this.reserved); return all.some((o) => o.x0 < b.x1 && o.x1 > b.x0 && o.y0 < b.y1 && o.y1 > b.y0); }
  box(str, x, y, o) { const g = this.g; g.font = o.font || ModeRenderer.LABEL; const tw = g.measureText(str).width, px = /(\d+(?:\.\d+)?)px/.exec(g.font), th = (px ? +px[1] : 13) + 3, al = o.align || 'center';
    const x0 = al === 'left' ? x : al === 'right' ? x - tw : x - tw / 2; return { x0: x0 - 2, y0: y - th / 2, x1: x0 + tw + 2, y1: y + th / 2, tw }; }
  // put a label at the first free candidate {x, y, align}; returns where it went (or null when optional and nowhere is free)
  label(str, cands, o) { o = o || {}; let best = null; for (const c of cands) { const b = this.box(str, c.x, c.y, { ...o, align: c.align || o.align }); if (b.x0 < 1 || b.x1 > this.w - 1 || b.y0 < 1 || b.y1 > this.h - 1) continue; if (!this.overlaps(b)) { best = { c, b }; break; } }
    if (!best) { if (o.optional) return null; const c = cands[0], b = this.box(str, c.x, c.y, { ...o, align: c.align || o.align }); const dx = b.x0 < 1 ? 1 - b.x0 : b.x1 > this.w - 1 ? this.w - 1 - b.x1 : 0, dy = b.y0 < 1 ? 1 - b.y0 : b.y1 > this.h - 1 ? this.h - 1 - b.y1 : 0;
      // nowhere free: slide down the canvas until it is (a mandatory label is never dropped)
      let cc = { ...c, x: c.x + dx, y: c.y + dy }, bb = this.box(str, cc.x, cc.y, { ...o, align: c.align || o.align }); for (let k = 0; k < 40 && this.overlaps(bb); k++) { cc = { ...cc, y: cc.y + (cc.y > this.h / 2 ? -9 : 9) }; bb = this.box(str, cc.x, cc.y, { ...o, align: c.align || o.align }); }
      best = { c: cc, b: bb }; }
    this.placed.push({ ...best.b, str }); this.text(str, best.c.x, best.c.y, { ...o, align: best.c.align || o.align }); return best; }
  text(str, x, y, o) { const g = this.g; o = o || {}; g.font = o.font || ModeRenderer.LABEL; g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
    if (o.plate) { const b = this.box(str, x, y, o); g.fillStyle = 'rgba(10,17,25,0.86)'; g.beginPath(); if (g.roundRect) g.roundRect(b.x0 - 3, b.y0 - 1, b.x1 - b.x0 + 6, b.y1 - b.y0 + 2, 5); else g.rect(b.x0 - 3, b.y0 - 1, b.x1 - b.x0 + 6, b.y1 - b.y0 + 2); g.fill(); }
    else if (o.halo !== 0) { g.lineJoin = 'round'; g.lineWidth = o.halo || 3.5; g.strokeStyle = ModeRenderer.C.halo; g.strokeText(str, x, y); }
    g.fillStyle = o.color || ModeRenderer.C.text; g.fillText(str, x, y); }
  line(x0, y0, x1, y1, col, lw, dash) { const g = this.g; g.save(); g.strokeStyle = col; g.lineWidth = lw || 1; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); }
  // a flat arrow on the canvas from (x0, y0) to (x1, y1)
  arrow(x0, y0, x1, y1, col, lw, two) { const g = this.g, L = Math.hypot(x1 - x0, y1 - y0); if (L < 1) return; const ux = (x1 - x0) / L, uy = (y1 - y0) / L, hl = Math.min(L * 0.45, 5 + 2.2 * (lw || 2)), hw = hl * 0.48;
    const head = (x, y, sx, sy) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x - sx * hl - sy * hw, y - sy * hl + sx * hw); g.lineTo(x - sx * hl + sy * hw, y - sy * hl - sx * hw); g.closePath(); g.fill(); };
    g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw || 2; g.lineCap = 'butt'; g.setLineDash([]); g.beginPath(); g.moveTo(x0 + (two ? ux * hl * 0.8 : 0), y0 + (two ? uy * hl * 0.8 : 0)); g.lineTo(x1 - ux * hl * 0.8, y1 - uy * hl * 0.8); g.stroke();
    head(x1, y1, ux, uy); if (two) head(x0, y0, -ux, -uy); g.restore(); }
  background() { const g = this.g, C = ModeRenderer.C; g.fillStyle = C.bg; g.fillRect(0, 0, this.w, this.h); }
  // the notice (a refused change in a task, a limit reached), fading after four seconds
  notice(lab) { const n = lab.notice; if (!n) return false; const age = Date.now() - n.at; if (age > 4200) { lab.notice = null; return false; } const g = this.g; g.save(); g.globalAlpha = Math.min(1, (4200 - age) / 600);
    this.text(n.text, this.w / 2, 16, { font: '600 12.5px ' + ModeRenderer.SANS, color: '#ffe3a3', plate: true }); g.restore(); return true; }
  hit(id, shape) { this.hits.push({ id, ...shape }); }
  // the part under a canvas point, from what was drawn last
  at(p) { for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if (h.rect ? p.x >= h.rect[0] && p.x <= h.rect[2] && p.y >= h.rect[1] && p.y <= h.rect[3] : Math.hypot(p.x - h.x, p.y - h.y) <= h.r) return h; } return null; }
  // numbers for the canvas: a true minus, no "-0"
  static num(x, d) { return Fmt.num(x, d); }
  // a length in the unit that suits it
  static len(m, sig) { const a = Math.abs(m); sig = sig || 3; const f = (v, u) => { const dd = Math.max(0, sig - 1 - Math.floor(Math.log10(Math.max(Math.abs(v), 1e-12)))); return Fmt.num(v, Math.min(dd, 4)) + ' ' + u; };
    if (a === 0) return '0 mm'; if (a < 1e-6) return f(m * 1e9, 'nm'); if (a < 1e-3) return f(m * 1e6, 'µm'); if (a < 1) return f(m * 1e3, 'mm'); return f(m, 'm'); }
}

// =====================================================================
// WaveRenderer -- the Waves bench on one canvas, top to bottom:
//   the bench     source → aperture (with a close-up of the slits, d and a
//                 marked) → screen, the distance L; or, with "Waves" on, the
//                 waves seen from above as they leave the aperture
//   the screen    what you would see on it: true colour, brightness from the
//                 Brightness setting, smooth (each pixel is the average of the
//                 light across it, so lines narrower than a pixel still show)
//   the graph     intensity across the screen (relative to the brightest
//                 point), the cursors A and B, and what the layers add:
//                 orders (mλ = d sin θ), dark fringes (mλ = a sin θ), the
//                 single-slit envelope, the first dark ring, Δy = λL/d
// =====================================================================
class WaveRenderer extends ModeRenderer {
  layout(w, h) { const top = Math.round(h * (w < 440 ? 0.4 : 0.33)), ph = Math.round(h * 0.23), gx0 = 14, gx1 = w - 14;
    return { bench: { y0: 0, y1: top }, photo: { y0: top + 4, y1: top + 4 + ph }, graph: { y0: top + 4 + ph + 22, y1: h - 26 }, gx0, gx1 }; }
  // screen height y (m) <-> canvas x
  X(y) { const v = this.lab ? this.lab.setup.waves.view : this.view; return this.lay.gx0 + (y - (v.center - v.range)) / (2 * v.range) * (this.lay.gx1 - this.lay.gx0); }
  Y(x) { const v = this.lab ? this.lab.setup.waves.view : this.view; return v.center - v.range + (x - this.lay.gx0) / (this.lay.gx1 - this.lay.gx0) * 2 * v.range; }
  draw(g, lab, w, h) { const C = ModeRenderer.C, ws = lab.setup.waves, m = lab.waves; this.lab = lab; this.ws = ws; this.m = m; this.view = ws.view; this.lay = this.layout(w, h);
    this.begin(g, w, h, this.tools ? [this.tools] : w < 440 ? [] : [{ x0: w - 384, y0: 0, x1: w, y1: 42 }]); this.seal = lab.secret('wavelength'); this.background(); const D = m.derived(); this.D = D;
    if (ws.show.waves) this.topView(); else this.bench();
    this.photo(); this.graph(); this.marks(); this.cursors(); this.captions();
    const live = this.notice(lab); return live; }

  // ---- the bench, seen from above (not to scale) ----
  bench() { const g = this.g, C = ModeRenderer.C, w = this.w, b = this.lay.bench, top = w < 440 ? 38 : 47, H = Math.max(14, Math.min(40, (b.y1 - top - 26) / 2)), cy = top + H + 2, ws = this.ws, col = this.beamCss(0.95);
    const xs = 30, xa = Math.round(w * 0.3), xsc = w - 30; this.benchX = { xs, xa, xsc, cy, H };
    // the rail
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(8, cy + H + 4, w - 16, 2);
    // the source: a laser body, a lamp (white), or two distant stars
    if (ws.src.kind === 'pair') { for (const s of [-1, 1]) { const y = cy + s * 9; g.fillStyle = col; g.beginPath(); g.arc(xs, y, 3.2, 0, 7); g.fill(); this.line(xs, y, xa, cy - s * 2, this.beamCss(0.55), 1.4); } }
    else { g.fillStyle = C.body; g.strokeStyle = C.bodyEdge; g.lineWidth = 1.2; g.fillRect(xs - 16, cy - 7, 30, 14); g.strokeRect(xs - 16, cy - 7, 30, 14); this.line(xs + 14, cy, xa, cy, col, 3); }
    // the aperture plate
    g.fillStyle = '#5b6a7b'; g.fillRect(xa - 2.5, cy - H, 5, H * 2); g.fillStyle = col; const ap = m_ap(this.m.ap); for (const s of ap) g.fillRect(xa - 2.5, cy + s - 1, 5, 2);
    if (ws.lens) { g.strokeStyle = C.glassEdge; g.fillStyle = C.glass; g.beginPath(); g.ellipse(xa + 12, cy, 5, H * 0.92, 0, 0, 7); g.fill(); g.stroke(); }
    // the light spreading to the screen
    const grd = g.createLinearGradient(xa, 0, xsc, 0); grd.addColorStop(0, this.beamCss(0.38)); grd.addColorStop(1, this.beamCss(0.1)); g.fillStyle = grd; g.beginPath(); g.moveTo(xa + 3, cy - 3); g.lineTo(xsc, cy - H); g.lineTo(xsc, cy + H); g.lineTo(xa + 3, cy + 3); g.closePath(); g.fill();
    // the screen
    g.fillStyle = '#d9dee4'; g.fillRect(xsc - 2, cy - H - 4, 4, 2 * H + 8);
    // L
    const yb = Math.min(cy + H + 14, b.y1 - 9); this.line(xa, yb, xsc, yb, C.dim, 1); this.line(xa, yb - 4, xa, yb + 4, C.dim, 1); this.line(xsc, yb - 4, xsc, yb + 4, C.dim, 1);
    this.label('L = ' + Fmt.num(ws.L, ws.L < 0.1 ? 3 : 2) + ' m', [{ x: (xa + xsc) / 2, y: yb }], { font: ModeRenderer.LABEL, color: C.text, plate: true });
    this.hit('screen', { rect: [xsc - 12, cy - H - 6, xsc + 12, cy + H + 6] }); this.hit('source', { rect: [xs - 18, cy - 14, xs + 18, cy + 14] });
    // names
    const srcName = this.seal && ws.src.kind !== 'white' && ws.src.kind !== 'pair' ? (ws.src.kind === 'two' ? 'λ₁, λ₂ = ?' : 'λ = ?') : ws.src.kind === 'white' ? 'white light' : ws.src.kind === 'pair' ? 'two sources' : ws.src.kind === 'two' ? Fmt.num(ws.src.nm, 1) + ' + ' + Fmt.num(ws.src.nm2, 1) + ' nm' : Fmt.num(ws.src.nm, 1) + ' nm';
    this.label(srcName, [{ x: 12, y: w < 440 ? 12 : 18, align: 'left' }, { x: xs - 16, y: cy + H - 4, align: 'left' }], { font: ModeRenderer.LABEL, color: this.beamCss(1) });
    this.label('screen', [{ x: xsc - 8, y: cy + H - 6, align: 'right' }, { x: xsc - 8, y: cy - H + 6, align: 'right' }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    this.hit('aperture', { rect: [xa - 14, cy - H - 6, xa + 14, cy + H + 6] });
    this.closeUp(xa, cy, H); }
  // the close-up of the aperture, to scale with itself: the slits, d and a
  closeUp(xa, cy, H) { const g = this.g, C = ModeRenderer.C, ap = this.m.ap, ws = this.ws, R = Math.min(H * 1.1, 42), cx = xa + Math.round(this.w * 0.15), y = cy;
    g.save(); g.beginPath(); g.arc(cx, y, R, 0, 7); g.fillStyle = '#0b121b'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1.2; g.stroke(); g.clip();
    const lineCol = 'rgba(255,255,255,0.22)'; this.line(xa + 5, cy - 2, cx - R * 0.7, y - R * 0.7, lineCol, 1);
    // scale: the whole aperture spans about 1.5 R
    g.fillStyle = '#5b6a7b'; g.fillRect(cx - 4, y - R, 8, 2 * R); const col = this.beamCss(0.9);
    let brackets = [];
    if (ap.kind === 'hole') { const r = R * 0.45; g.fillStyle = '#05080c'; g.beginPath(); g.ellipse(cx, y, 3, r, 0, 0, 7); g.fill(); g.fillStyle = col; g.fillRect(cx - 1, y - r, 2, 2 * r); brackets.push(['D', y - r, y + r]); }
    else if (ap.kind === 'wire') { g.fillStyle = col; g.fillRect(cx - 4, y - R, 8, 2 * R); const r = R * 0.16; g.fillStyle = '#5b6a7b'; g.fillRect(cx - 4, y - r, 8, 2 * r); brackets.push(['w', y - r, y + r]); }
    else { const N = Math.min(ap.N, ap.grating ? 9 : 20), span = (N - 1) * ap.d + ap.a, k = (R * 1.5) / span, sa = Math.max(1.2, ap.a * k);
      for (let i = 0; i < N; i++) { const s = (i - (N - 1) / 2) * ap.d * k; g.fillStyle = '#05080c'; g.fillRect(cx - 4, y + s - sa / 2, 8, sa); g.fillStyle = col; g.fillRect(cx - 1, y + s - sa / 2, 2, sa); }
      if (N >= 2) { const s0 = -((N - 1) / 2) * ap.d * k, s1 = s0 + ap.d * k; brackets.push(['d', y + s0, y + s1]); } brackets.push(['a', y + ((N - 1) / 2) * ap.d * k - sa / 2, y + ((N - 1) / 2) * ap.d * k + sa / 2]); }
    g.restore(); g.save(); g.beginPath(); g.arc(cx, y, R, 0, 7); g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1.2; g.stroke(); g.restore();
    // the brackets and their letters (values are settings, shown beside the letter)
    const vals = { d: ModeRenderer.len(ap.d), a: ModeRenderer.len(ap.a), D: ModeRenderer.len(ap.D), w: ModeRenderer.len(ap.w) };
    brackets.forEach(([L, y0, y1], i) => { const x = cx + 10 + i * 9; this.line(x, y0, x, y1, C.gold, 1.2); this.line(x - 3, y0, x + 3, y0, C.gold, 1.2); this.line(x - 3, y1, x + 3, y1, C.gold, 1.2);
      const str = L + ' = ' + vals[L]; if (this.w < 440) this.label(str, [{ x: this.w - 12, y: 12 + i * 17, align: 'right' }, { x: 12, y: 29 + i * 17, align: 'left' }, { x: cx + R + 8, y: y - 10 + i * 18, align: 'left' }], { font: '600 12px ' + ModeRenderer.MONO, color: '#ffe08a', plate: true });
      else this.label(str, [{ x: cx + R + 8, y: y - 10 + i * 18, align: 'left' }, { x: cx - R - 8, y: y - 10 + i * 18, align: 'right' }], { font: ModeRenderer.LABEL, color: '#ffe08a' }); });
    // a grating is given by its lines per millimetre, 1/d; d itself (the spacing) is the bracket above
    if (ap.grating) { const str = '1/d = ' + Fmt.num(ap.lpmm, 0) + ' /mm', i = brackets.length; if (this.w < 440) this.label(str, [{ x: this.w - 12, y: 12 + i * 17, align: 'right' }, { x: 12, y: 29, align: 'left' }], { font: '600 12px ' + ModeRenderer.MONO, color: '#ffe08a', plate: true, optional: true });
      else this.label(str, [{ x: cx + R + 8, y: y - 10 + i * 18, align: 'left' }, { x: cx - R - 8, y: y - 10 + i * 18, align: 'right' }], { font: ModeRenderer.LABEL, color: '#ffe08a', optional: true }); }
    if (this.ws.show.angles && this.lab.cursors.on) this.pathPicture(cx, y, R);
    const kind = (AP_KINDS.find((k) => k[0] === this.ws.ap.kind) || [0, ''])[1] + (ap.grating ? ', ' + Fmt.num(ap.N, 0) + ' lines lit' : ap.kind === 'multi' ? ', N = ' + ap.N : '');
    this.label(kind, [{ x: 12, y: this.w < 440 ? 28 : 36, align: 'left' }, { x: cx + R + 8, y: y + R - 6, align: 'left' }], { font: ModeRenderer.CAP, color: C.dim, optional: true }); }
  // the path difference toward cursor A, in the close-up: two rays leaving neighbouring slits at θ, the extra path marked
  // Two rays leave neighbouring slits (or the two edges of one slit) toward cursor A. The angle is drawn larger than it
  // is (it is a fraction of a degree), so the extra path Δr, the side of the little right triangle, can be seen.
  pathPicture(cx, y, R) { const g = this.g, C = ModeRenderer.C, ap = this.m.ap, lab = this.lab, yA = lab.cursors.A, pa = this.m.pathAt(yA), th = pa.theta * Math.PI / 180;
    const sep = ap.kind === 'hole' || ap.kind === 'wire' ? R * 0.9 : Math.min(R * 1.2, Math.max(16, R * 0.9)), y1 = y - sep / 2, y2 = y + sep / 2, sg = th >= 0 ? -1 : 1, drawn = sg * Math.min(0.75, Math.max(0.3, Math.abs(th) * 40)), L = R * 1.5, ux = Math.cos(drawn), uy = Math.sin(drawn);
    g.save(); g.beginPath(); g.arc(cx, y, R, 0, 7); g.clip();
    for (const yy of [y1, y2]) this.line(cx + 2, yy, cx + 2 + ux * L, yy + uy * L, C.cyan, 1.6);
    // the foot of the perpendicular from the upper start onto the lower ray: the extra path is from the lower slit to there
    const t = (y1 - y2) * uy, fx = cx + 2 + ux * t, fy = y2 + uy * t; this.line(cx + 2, y1, fx, fy, 'rgba(255,255,255,0.5)', 1, [2, 2]); this.line(cx + 2, y2, fx, fy, C.gold, 3);
    g.restore(); const hid = lab.hidden('angle') && !lab.peeks.has('angle'), w = ap.kind === 'single' ? 'a' : ap.kind === 'wire' ? 'w' : ap.kind === 'hole' ? 'D' : 'd';
    const s1 = 'toward A: θ' + (hid ? '' : ' = ' + Fmt.num(pa.theta, Math.abs(pa.theta) < 1 ? 3 : 2) + '°'), s2 = 'Δr = ' + w + ' sin θ' + (hid || this.seal ? '' : ' = ' + Fmt.num(pa.inLambda, 2) + ' λ');
    this.label(s1, [{ x: 12, y: 36, align: 'left' }, { x: 12, y: 52, align: 'left' }], { font: '600 12px ' + ModeRenderer.MONO, color: '#ffe08a', plate: true });
    this.label(s2, [{ x: 12, y: 54, align: 'left' }, { x: 12, y: 70, align: 'left' }, { x: 12, y: this.lay.bench.y1 - 9, align: 'left' }], { font: '600 12px ' + ModeRenderer.MONO, color: '#ffe08a', plate: true });
    this.label('angle drawn larger', [{ x: cx, y: y + R + 9 }, { x: cx + R + 8, y: y + R - 4, align: 'left' }], { font: ModeRenderer.CAP, color: C.dim, optional: true }); }

  // ---- the screen photograph ----
  beamRgb() { const s = this.ws.src; if (s.kind === 'white') return [1, 1, 1]; if (s.kind === 'two') { const a = Light.lineRgb(s.nm), b = Light.lineRgb(s.nm2); return [0, 1, 2].map((i) => Math.min(1, (a[i] + b[i]) * 0.75)); } return Light.lineRgb(s.nm); }
  beamCss(alpha) { const c = this.beamRgb().map((v) => Math.round(255 * Math.pow(v, 1 / 2.2))); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')'; }
  lineColours() { const s = this.ws.src; return this.m.lines.map((ln) => (s.kind === 'white' ? Light.mixRgb(ln.nm) : Light.lineRgb(ln.nm))); }
  // the strip's numbers, worked out again only when something that changes them changes
  stripData(n) { const ws = this.ws, key = JSON.stringify([ws.src, ws.ap, ws.L, ws.lens, ws.view.range, ws.view.center, n]); if (this._sk === key) return this._sd; this._sk = key; this._sd = this.m.strip(ws.view.center - ws.view.range, ws.view.center + ws.view.range, n); return this._sd; }
  photo() { const g = this.g, p = this.lay.photo, x0 = this.lay.gx0, x1 = this.lay.gx1, n = Math.max(2, Math.round(x1 - x0)), H = p.y1 - p.y0, lab = this.lab;
    g.fillStyle = '#05080c'; g.fillRect(x0, p.y0, x1 - x0, H);
    const img = this.image(n, H); if (img) g.drawImage(img, x0, p.y0, x1 - x0, H);
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1; g.strokeRect(x0 - 0.5, p.y0 - 0.5, x1 - x0 + 1, H + 1);
    this.hit('photo', { rect: [x0, p.y0, x1, p.y1] }); }
  // the photograph as an offscreen canvas (null under node, where there is no document)
  image(n, H) { if (typeof document === 'undefined') return null; const ws = this.ws, scale = this.lab.exposureScale, key = JSON.stringify([ws.src, ws.ap, ws.L, ws.lens, ws.view, n, H]); if (this._ik === key && this._img) return this._img; this._ik = key;
    const cv = this._img || (this._img = document.createElement('canvas')); cv.width = n; cv.height = H; const c = cv.getContext('2d'), im = c.createImageData(n, H), data = im.data, cols = this.lineColours(), round = this.m.ap.kind === 'hole';
    if (round) { const v = ws.view, px = 2 * v.range / n, lines = this.m.lines, rmax = Math.hypot(v.range + Math.abs(v.center), px * H) + Math.abs(this.m.L * Math.tan(this.m.half)) * 2 + px * 4, dr = px / 4, K = Math.ceil(rmax / dr) + 8;
      // a table of the pattern of one source against distance from its centre, for each line, smoothed over a pixel
      const tabs = lines.map((ln) => { const t = new Float64Array(K), s = new Float64Array(K); for (let k = 0; k < K; k++) { const r = k * dr, th = Math.atan2(r, this.m.L), sn = Math.sin(th); t[k] = Fraun.core(this.m.ap, ln.nm * 1e-9, this.m.L, sn) * Fraun.flat(this.m.ap, sn) * ln.w; }
        for (let k = 0; k < K; k++) { let a = 0, c2 = 0; for (let j = -2; j <= 2; j++) { const q = k + j; if (q >= 0 && q < K) { a += t[q]; c2++; } } s[k] = a / c2; } s[0] = t[0]; return s; });
      const cents = this.m.offs.map((o) => this.m.L * Math.tan(o));
      for (let r = 0; r < H; r++) { const yv = (r - (H - 1) / 2) * px; for (let i = 0; i < n; i++) { const yh = v.center - v.range + (i + 0.5) * px; let R = 0, G = 0, B = 0;
          for (let l = 0; l < lines.length; l++) { let I = 0; for (const c0 of cents) { const rr = Math.hypot(yh - c0, yv) / dr, k = Math.floor(rr), f = rr - k; I += k + 1 < K ? tabs[l][k] * (1 - f) + tabs[l][k + 1] * f : 0; } R += I * cols[l][0]; G += I * cols[l][1]; B += I * cols[l][2]; }
          const lo = Math.min(R, G, B); if (lo < 0) { R -= lo; G -= lo; B -= lo; } const o = (r * n + i) * 4, t = Light.tone(R * scale, G * scale, B * scale); data[o] = t[0]; data[o + 1] = t[1]; data[o + 2] = t[2]; data[o + 3] = 255; } } }
    else { const sd = this.stripData(n), col = new Float64Array(n * 3);
      for (let l = 0; l < sd.avg.length; l++) for (let i = 0; i < n; i++) { const A = sd.avg[l], v = 0.5 * A[i] + 0.25 * (A[Math.max(0, i - 1)] + A[Math.min(n - 1, i + 1)]); col[i * 3] += v * cols[l][0]; col[i * 3 + 1] += v * cols[l][1]; col[i * 3 + 2] += v * cols[l][2]; }
      // the slits are long: the bands run the height of the screen, brightest where the laser beam is
      for (let r = 0; r < H; r++) { const u = (r - (H - 1) / 2) / (H / 2), prof = Math.exp(-1.9 * u * u) * scale;
        for (let i = 0; i < n; i++) { const o = (r * n + i) * 4; let R = col[i * 3], G = col[i * 3 + 1], B = col[i * 3 + 2]; const lo = Math.min(R, G, B); if (lo < 0) { R -= lo; G -= lo; B -= lo; }
          const t = Light.tone(R * prof, G * prof, B * prof); data[o] = t[0]; data[o + 1] = t[1]; data[o + 2] = t[2]; data[o + 3] = 255; } } }
    c.putImageData(im, 0, 0); return cv; }

  // ---- the graph ----
  graph() { const g = this.g, C = ModeRenderer.C, q = this.lay.graph, x0 = this.lay.gx0, x1 = this.lay.gx1, n = Math.max(2, Math.round(x1 - x0)), sd = this.stripData(n), norm = this.m.graphNorm(sd), Hh = q.y1 - q.y0, Yp = (v) => q.y1 - Math.min(1.08, v / norm) * Hh;
    this.gY = Yp; g.fillStyle = 'rgba(255,255,255,0.025)'; g.fillRect(x0, q.y0, x1 - x0, Hh);
    for (const f of [0.25, 0.5, 0.75, 1]) this.line(x0, q.y1 - f * Hh, x1, q.y1 - f * Hh, f === 1 ? 'rgba(255,255,255,0.14)' : C.grid, 1, f === 1 ? [4, 4] : []);
    this.line(x0, q.y1, x1, q.y1, 'rgba(255,255,255,0.3)', 1);
    const cols = this.lineColours(), white = this.ws.src.kind === 'white', css = (c, a) => 'rgba(' + c.map((v) => Math.round(255 * Math.pow(Math.min(1, v), 1 / 2.2))).join(',') + ',' + a + ')';
    const curves = white ? [{ vals: sd.peak.reduce((acc, arr) => acc.map((v, i) => v + arr[i]), new Array(n).fill(0)), col: 'rgba(240,244,248,0.95)', fill: 'rgba(240,244,248,0.12)' }]
      : sd.peak.length === 2 ? [{ vals: sd.peak[0], col: css(cols[0], 0.95), fill: css(cols[0], 0.13) }, { vals: sd.peak[1], col: css(cols[1], 0.95), fill: css(cols[1], 0.13) },
          { vals: sd.peak[0].map((v, i) => v + sd.peak[1][i]), col: 'rgba(240,244,248,0.9)', fill: null, thin: true, only: sd.peak[0].map((v, i) => Math.min(v, sd.peak[1][i]) > 0.02 * norm) }]
        : sd.peak.map((arr, l) => ({ vals: arr, col: css(cols[l], 0.98), fill: css(cols[l], 0.16) }));
    // the single-slit envelope (slits and gratings), dashed
    if (this.ws.show.envelope && ['double', 'multi'].includes(this.m.ap.kind)) { const ap = this.m.ap, lam = this.m.lam, N = ap.N; g.save(); g.strokeStyle = 'rgba(255,214,107,0.85)'; g.lineWidth = 1.4; g.setLineDash([5, 4]); g.beginPath(); let started = false;
      for (let i = 0; i <= n; i += 2) { const y = this.Y(x0 + i), th = Math.atan2(y, this.m.L), s = Math.sin(th), sb = Num.sinc(Math.PI * ap.a * s / lam), I = N * N * ap.a * ap.a / (lam * this.m.L) * sb * sb * Math.cos(th) ** 2 * (this.m.lines[0].w) * (this.m.pair ? 2 : 1), Y = Math.max(q.y0 - 4, Yp(I));
        if (!started) { g.moveTo(x0 + i, Y); started = true; } else g.lineTo(x0 + i, Y); } g.stroke(); g.restore(); }
    for (const cv of curves) { g.save(); if (cv.fill) { g.beginPath(); g.moveTo(x0, q.y1); for (let i = 0; i < n; i++) g.lineTo(x0 + i + 0.5, Yp(cv.vals[i])); g.lineTo(x1, q.y1); g.closePath(); g.fillStyle = cv.fill; g.fill(); }
      g.beginPath(); let pen = false; for (let i = 0; i < n; i++) { const X = x0 + i + 0.5, Y = Yp(cv.vals[i]); if (cv.only && !cv.only[i]) { pen = false; continue; } if (pen) g.lineTo(X, Y); else g.moveTo(X, Y); pen = true; } g.strokeStyle = cv.col; g.lineWidth = cv.thin ? 1.1 : 1.7; g.setLineDash(cv.dash || []); g.stroke(); g.restore(); }
    if (this.m.spot) { const a = this.X(-this.m.spot), b = this.X(this.m.spot); if (b > x0 && a < x1) this.label((this.m.ap.kind === 'wire' ? 'beam' : 'm = 0') + ' (off the scale)', [{ x: (a + b) / 2, y: q.y0 + 8 }], { font: ModeRenderer.CAP, color: C.dim, optional: true }); }
    // ticks: the height on the screen
    this.ticks(q.y1); this.text('I', x0 + 4, q.y0 - 9, { font: 'italic 600 14px ' + ModeRenderer.SERIF, color: C.dim, align: 'left' }); this.placed.push({ x0: x0, y0: q.y0 - 17, x1: x0 + 14, y1: q.y0 - 1, str: 'I' });
    this.hit('graph', { rect: [x0, q.y0 - 10, x1, q.y1] }); }
  tickStep(span) { const raw = span / 6, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }
  ticks(y) { const v = this.view, span = 2 * v.range, unit = v.range < 2e-4 ? ['µm', 1e6] : v.range < 1.5 ? ['mm', 1e3] : ['m', 1], st = this.tickStep(span * unit[1]) / unit[1];
    const first = Math.ceil((v.center - v.range) / st), last = Math.floor((v.center + v.range) / st);
    for (let k = last; k >= first; k--) { const yy = k * st, X = this.X(yy); this.line(X, y, X, y + 4, 'rgba(255,255,255,0.35)', 1); const dd = Math.max(0, -Math.floor(Math.log10(st * unit[1]) + 1e-9));
      this.label(Fmt.num(yy * unit[1], dd) + (k === last ? ' ' + unit[0] : ''), [{ x: X, y: y + 12, align: k === last && X > this.lay.gx1 - 30 ? 'right' : 'center' }], { font: ModeRenderer.TICK, color: ModeRenderer.C.tick, optional: true, halo: 0 }); } }

  // ---- what the layers add ----
  marks() { const C = ModeRenderer.C, D = this.D, ws = this.ws, q = this.lay.graph, p = this.lay.photo, lab = this.lab, show = ws.show, v = this.view, inView = (y) => y >= v.center - v.range && y <= v.center + v.range;
    const lineCols = this.m.lines.length === 2 ? this.lineColours() : null;
    if (show.orders && D.orders) { const miss = new Set((D.missing || []).flatMap((m) => [m, -m]));
      const lines = D.lines && lineCols ? [this.m.lines[0].nm, this.m.lines[1].nm] : [this.m.lines[0].nm];
      // the lines first, then the names: a missing order first, then m = 0, ±1, ±2, … (the farther ones are dropped when there is no room)
      const names = []; lines.forEach((nm, li) => { for (const o of Fraun.orders(D.d, nm * 1e-9, 99)) { const y = Fraun.y(this.m.L, o.th); if (!inView(y)) continue; const X = this.X(y), gone = miss.has(o.m);
          this.line(X, q.y0 - 2, X, q.y1, gone ? 'rgba(255,143,168,0.6)' : 'rgba(255,224,138,0.35)', 1, [3, 3]); const first = gone && Math.abs(o.m) === (D.missing[0] || 0);
          if (first || (!gone && (this.m.ap.grating || Math.abs(o.m) <= 5))) names.push({ X, m: o.m, gone, li }); } });
      names.sort((a, b) => (b.gone - a.gone) || (Math.abs(a.m) - Math.abs(b.m)) || (a.li - b.li));
      for (const o of names) { const col = o.gone ? C.pink : o.li === 1 ? '#c9f2a8' : '#ffe08a', str = o.gone ? 'm = ' + o.m + ' missing' : 'm = ' + o.m;
        this.label(str, [{ x: o.X, y: q.y0 + 9 + o.li * 15 }, { x: o.X, y: q.y0 + 24 + o.li * 15 }, { x: o.X, y: q.y0 + 39 }], { font: o.gone ? '700 12.5px ' + ModeRenderer.MONO : '600 12px ' + ModeRenderer.MONO, color: col, optional: !o.gone, plate: o.gone }); }
      // Δy = λL/d between m = 0 and m = 1 (small angles)
      const y0 = 0, y1 = D.y1; if (y1 != null && !this.m.ap.grating && inView(y0) && inView(y1) && !this.ws.show.angles) { const a = this.X(y0), b = this.X(y1), yb = p.y1 + 9; if (b - a > 26) { this.line(a, yb, b, yb, C.gold, 1.2); this.line(a, yb - 4, a, yb + 4, C.gold, 1.2); this.line(b, yb - 4, b, yb + 4, C.gold, 1.2);
        this.label('Δy' + (this.seal || lab.hidden('spacing') && !lab.peeks.has('spacing') ? '' : ' = ' + ModeRenderer.len(y1 - y0)), [{ x: (a + b) / 2, y: yb }], { font: ModeRenderer.LABEL, color: '#ffe08a', plate: true, optional: true }); } } }
    if (show.minima) { const list = ['single', 'wire'].includes(this.m.ap.kind) ? (D.minima || []) : this.m.ap.kind === 'hole' ? [] : Fraun.minima(this.m.ap.a, this.m.lam, 4).map((o) => ({ m: o.p, y: Fraun.y(this.m.L, o.th) }));
      for (const o of list) { if (!inView(o.y)) continue; const X = this.X(o.y); this.line(X, q.y0 - 2, X, q.y1, 'rgba(127,224,255,0.45)', 1, [2, 3]);
        // (counted in words, "dark 2": the m of the dark places is not the m of two slits' bright ones)
        const n = Math.abs(o.m), rule = (n === 1 ? '' : n) + 'λ = ' + (this.m.ap.kind === 'wire' ? 'w' : 'a') + ' sin θ', at = [8, 24, 40].map((dy) => ({ x: X, y: q.y0 + dy })), f = { font: '600 12px ' + ModeRenderer.MONO, color: C.cyan, optional: true };
        if (!this.label('dark ' + n + ': ' + rule, at, f)) this.label('dark ' + n, at, f); }
      // one slit squeezed so far that its first dark places have left the picture
      if (['single', 'wire'].includes(this.m.ap.kind)) this.lost(); }
    else if (['single', 'wire'].includes(this.m.ap.kind)) this.lost();
    if (this.m.ap.kind === 'hole' && (show.minima || show.orders)) { const r = D.airyRadius; for (const c0 of (D.centres || [0])) for (const s of [-1, 1]) { const y = c0 + s * r; if (!inView(y)) continue; const X = this.X(y); this.line(X, q.y0 - 2, X, q.y1, 'rgba(127,224,255,0.45)', 1, [2, 3]); }
      if (inView(r)) this.label('sin θ = 1.22 λ/D', [{ x: this.X(r), y: q.y0 + 8, align: 'left' }, { x: this.X(r), y: q.y0 + 24, align: 'left' }], { font: '600 12px ' + ModeRenderer.MONO, color: C.cyan, optional: true }); } }
  lost() { const y = this.D.firstDark, v = this.view, p = this.lay.photo; if (y == null || (y < v.center + v.range && -y > v.center - v.range) || (Math.abs(v.center) > 0.3 * v.range)) return; this.label('The first dark places are outside this view: press − or ⤡', [{ x: this.w / 2, y: p.y1 + 10 }, { x: this.w / 2, y: p.y0 + 11 }], { font: '600 12px ' + ModeRenderer.SANS, color: '#ffd28a', plate: true, optional: true }); }
  // the two cursors: hairlines across the screen and the graph, their readings (raw: no snapping)
  cursors() { const lab = this.lab, c = lab.cursors; if (!c.on || !lab.shows('tools')) return; const C = ModeRenderer.C, p = this.lay.photo, q = this.lay.graph;
    for (const [k, col] of [['A', C.cyan], ['B', C.pink]]) { const X = this.X(c[k]); if (X < this.lay.gx0 - 1 || X > this.lay.gx1 + 1) continue; this.line(X, p.y0 - 2, X, q.y1, col, 1.3);
      this.g.fillStyle = col; this.g.beginPath(); this.g.moveTo(X - 6, p.y0); this.g.lineTo(X + 6, p.y0); this.g.lineTo(X, p.y0 + 7); this.g.closePath(); this.g.fill();
      const s = k === 'A' ? -1 : 1; this.label(k, [{ x: X + 9 * s, y: p.y0 + 12 }, { x: X - 9 * s, y: p.y0 + 12 }, { x: X + 9 * s, y: p.y0 + 30 }, { x: X - 9 * s, y: p.y0 + 30 }, { x: X + 9 * s, y: p.y1 - 12 }], { font: '700 12px ' + ModeRenderer.MONO, color: col, plate: true }); this.hit('cursor' + k, { x: X, y: (p.y0 + q.y1) / 2, r: 0, rect: [X - 7, p.y0 - 18, X + 7, q.y1] }); }
    const v = this.lab.setup.waves.view, um = v.range < 2e-4, k = um ? 1e6 : v.range < 1.5 ? 1e3 : 1, unit = um ? ' µm' : k === 1e3 ? ' mm' : ' m', dec = Math.max(0, Math.min(4, 2 - Math.floor(Math.log10(v.range * k) - 0.5))), u = (y) => Fmt.fix(y * k, dec) + unit, n1 = (y) => Fmt.fix(y * k, dec), str = this.w < 440 ? 'A ' + n1(c.A) + '  B ' + n1(c.B) + '  B − A = ' + u(c.B - c.A) : 'A ' + u(c.A) + '   B ' + u(c.B) + '   B − A = ' + u(c.B - c.A);
    this.label(str, [{ x: this.lay.gx1 - 4, y: p.y1 - 11, align: 'right' }, { x: this.lay.gx0 + 4, y: p.y1 - 11, align: 'left' }, { x: this.lay.gx1 - 4, y: p.y0 + 26, align: 'right' }, { x: this.lay.gx0 + 2, y: p.y1 + 9, align: 'left' }], { font: '600 12px ' + ModeRenderer.MONO, color: C.text, plate: true }); }
  captions() { const C = ModeRenderer.C, D = this.D, lab = this.lab, p = this.lay.photo;
    if (!D.farField) this.label('Screen too close for the far-field formulas ' + (this.seal ? '' : '(Fresnel number ' + Fmt.num(D.fresnelNumber, 2) + ')'), [{ x: this.w / 2, y: p.y0 + 11 }], { font: '600 12px ' + ModeRenderer.SANS, color: '#ffd28a', plate: true });
    if (D.resolved && !this.seal && !(lab.hidden('resolved') && !lab.peeks.has('resolved'))) this.label(D.resolved[0].toUpperCase() + D.resolved.slice(1), [{ x: this.lay.gx1 - 4, y: p.y0 + 11, align: 'right' }, { x: this.lay.gx0 + 4, y: p.y0 + 11, align: 'left' }, { x: this.w / 2, y: p.y0 + 28 }, { x: this.lay.gx1 - 4, y: this.lay.graph.y0 + 10, align: 'right' }], { font: '700 12.5px ' + ModeRenderer.SANS, color: D.resolved === 'not resolved' ? '#ffb3c2' : '#9ff0c0', plate: true }); }

  // ---- the waves seen from above (the ripple tank's picture, for light; λ drawn far larger than real) ----
  topView() { const g = this.g, b = this.lay.bench, w = this.w, ap = this.m.ap, H = b.y1 - b.y0 - 8, y0 = b.y0 + 4, xa = Math.round(w * 0.22), lamPx = 9;
    if (typeof document === 'undefined') return; const key = JSON.stringify([this.ws.ap, this.ws.src.nm, w, H]);
    if (this._tk !== key) { this._tk = key; const cv = this._top || (this._top = document.createElement('canvas')), W = w - 16; cv.width = W; cv.height = H; const c = cv.getContext('2d'), im = c.createImageData(W, H), data = im.data, k = 2 * Math.PI / lamPx;
      // the aperture drawn with its true proportions to λ, unless that would not fit: then d (or the hole) is drawn smaller and the picture says so
      const width = ap.kind === 'hole' ? ap.D : ap.kind === 'wire' ? ap.w : ap.kind === 'single' ? ap.a : (Math.min(ap.N, 9) - 1) * ap.d + ap.a, natural = width / this.m.lam * lamPx, fit = Math.min(1, (H * 0.7) / natural); this._fit = fit;
      const slits = []; if (ap.kind === 'hole') slits.push([0, ap.D]); else if (ap.kind === 'wire') { slits.push([-(H), H - ap.w / 2 / this.m.lam * lamPx * fit]); } else { const N = Math.min(ap.N, 9); for (let i = 0; i < N; i++) slits.push([(i - (N - 1) / 2) * ap.d, ap.a]); }
      const px = (m) => m / this.m.lam * lamPx * fit, wav = []; if (ap.kind !== 'wire') for (const [c0, a] of slits) { const M = Math.max(1, Math.ceil(px(a) / 2)), lo = px(c0) - px(a) / 2; for (let j = 0; j < M; j++) wav.push({ y: lo + (j + 0.5) * px(a) / M, d: px(a) / M }); }
      for (let r = 0; r < H; r++) { const yy = r - H / 2; for (let i = 0; i < W; i++) { const x = i + 8 - xa; let v;
          if (x < 0) v = Math.cos(k * x); else { let P = 0, Q = 0; for (const h of wav) { const R = Math.max(1, Math.hypot(x, yy - h.y)), amp = h.d * (x / R) / Math.sqrt(lamPx * R); P += amp * Math.cos(k * R - Math.PI / 4); Q += amp * Math.sin(k * R - Math.PI / 4); } v = Math.min(1.4, Math.hypot(P, Q) * 1.6) * Math.cos(Math.atan2(Q, P)); }
          const t = 0.5 + 0.5 * Math.max(-1, Math.min(1, v)), o = (r * W + i) * 4; data[o] = 14 + t * 60; data[o + 1] = 22 + t * 150; data[o + 2] = 34 + t * 170; data[o + 3] = 255; } }
      c.putImageData(im, 0, 0); }
    g.drawImage(this._top, 8, y0); g.fillStyle = '#5b6a7b'; g.fillRect(xa - 2, y0, 4, H);
    this.label('waves from above: λ drawn about ' + Fmt.num(lamPx / (this.m.lam * 1e6) * 0.0 + 1, 0) + ' : 1 with ' + (this._fit < 1 ? 'the aperture shrunk ' + Fmt.num(1 / this._fit, 0) + '×' : 'the aperture to scale'), [{ x: w - 12, y: b.y1 - 10, align: 'right' }], { font: ModeRenderer.CAP, color: ModeRenderer.C.dim, plate: true, optional: true }); }
}
// the slit centres (canvas px from the middle) for the bench's little aperture plate (not to scale)
function m_ap(ap) { if (ap.kind === 'hole') return [0]; if (ap.kind === 'wire') return [-3, 3]; const N = Math.min(ap.N || 1, 7), gap = ap.kind === 'single' ? 0 : 5; return Array.from({ length: N }, (_, i) => (i - (N - 1) / 2) * gap); }
