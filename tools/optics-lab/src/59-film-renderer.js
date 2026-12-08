// =====================================================================
// FilmRenderer -- the Thin films bench on one canvas, in three parts:
//   the scene      (top left) one of three looks:
//                    one thickness   a cross-section: above / film / below, the incoming ray, ray 1 off the top,
//                                    ray 2 off the bottom, and at each surface whether the reflection flips and why
//                    wedge           the film seen from above (bands of colour, or bright and dark fringes) over a
//                                    cross-section of the wedge; the probe line is the thickness t
//                    iridescence     a soap bubble (a free film) or an oil slick (a film on something) seen from a
//                                    fixed eye, every point at its own angle and thickness, coloured point by point
//   the waves      (top right) ray 1 and ray 2 after they leave the film, from the same line, and their sum;
//                  ray 2's extra trip drawn first, to scale with λ, in the film's shorter wavelength
//   the graph      (bottom) reflected intensity against wavelength (with the white-light colour), or against thickness
// On a narrow canvas the three are stacked. Labels go through ModeRenderer.label (never on one another).
// =====================================================================
class FilmRenderer extends ModeRenderer {
  static PINK = '#ff9db1'; static GREEN = '#8fe0b0'; static FILM = 'rgba(240,200,96,';
  layout(w, h) { const narrow = w < 470;
    if (narrow) { const a = Math.round(h * 0.44), b = Math.round(h * 0.69); return { narrow, S: { x0: 0, y0: 0, x1: w, y1: a }, W: { x0: 0, y0: a, x1: w, y1: b }, G: { x0: 0, y0: b, x1: w, y1: h } }; }
    const a = Math.round(h * 0.58), x = Math.round(w * 0.55); return { narrow, S: { x0: 0, y0: 0, x1: x, y1: a }, W: { x0: x, y0: 0, x1: w, y1: a }, G: { x0: 0, y0: a, x1: w, y1: h } }; }
  draw(g, lab, w, h) { const f = lab.setup.film, m = lab.film; this.lab = lab; this.f = f; this.m = m; this.lay = this.layout(w, h);
    this.begin(g, w, h, []); this.background(); const L = this.lay, C = ModeRenderer.C;
    g.fillStyle = 'rgba(255,255,255,0.018)'; g.fillRect(L.W.x0, L.W.y0, L.W.x1 - L.W.x0, L.W.y1 - L.W.y0);
    this.line(L.G.x0, L.G.y0 + 0.5, L.G.x1, L.G.y0 + 0.5, 'rgba(255,255,255,0.12)', 1); if (!L.narrow) this.line(L.W.x0 + 0.5, L.W.y0, L.W.x0 + 0.5, L.W.y1, 'rgba(255,255,255,0.12)', 1); else this.line(L.W.x0, L.W.y0 + 0.5, L.W.x1, L.W.y0 + 0.5, 'rgba(255,255,255,0.12)', 1);
    const keepOut = [{ x0: L.W.x0, y0: L.W.y0, x1: L.W.x1, y1: L.W.y1 }, { x0: L.G.x0, y0: L.G.y0, x1: L.G.x1, y1: L.G.y1 }]; this.reserved.push(...keepOut);
    g.save(); g.beginPath(); g.rect(L.S.x0, L.S.y0, L.S.x1 - L.S.x0, L.S.y1 - L.S.y0); g.clip();
    if (f.look === 'wedge') this.wedge(); else if (f.look === 'patch') this.patch(); else this.section();
    g.restore();
    this.reserved = this.reserved.filter((b) => !keepOut.includes(b));
    this.waves(); this.graph();
    return this.notice(lab); }
  hid(word) { return this.lab.hidden(word) && !this.lab.peeks.has(word); }
  // a medium's fill: the denser, the bluer; the film itself amber
  fill(n, film) { const a = Math.min(0.5, 0.05 + (n - 1) * 0.42); return film ? FilmRenderer.FILM + Math.min(0.55, 0.12 + (n - 1) * 0.5) + ')' : 'rgba(120,175,235,' + a + ')'; }
  static nstr(n) { return Fmt.fix(n, 2); }
  // a medium's name as the canvas writes it ('' if it has none: only its index is given); `sp` adds a space after it
  name(i, sp) { const f = this.f, m = Film.material(f['m' + i]); const s = m ? (m[0] === 'mgf2' ? 'MgF₂' : m[1].toLowerCase()) : ''; return s && sp ? s + ' ' : s; }
  // "flipped" / "not flipped" at a surface, and why
  flipText(at, from, to) { if (at === 'none') return { head: 'same n: no reflection', tail: '', col: ModeRenderer.C.dim };
    const up = at === 'flip'; return { head: FilmRenderer.nstr(from) + ' → ' + FilmRenderer.nstr(to) + (this.hid('flips') ? '' : ', n ' + (up ? 'up:' : 'down:')), tail: up ? 'flipped (½λ)' : 'not flipped', col: up ? FilmRenderer.PINK : FilmRenderer.GREEN }; }
  // a two-line badge for one surface; cands are its places (left-aligned x, top line y)
  badge(which, ft, cands) { const lab = this.lab, hid = this.hid('flips'), str1 = which + ': ' + ft.head, str2 = hid ? '•••' : ft.tail;
    const font = '600 12px ' + ModeRenderer.SANS, g = this.g; g.font = font; const w1 = g.measureText(str1).width; g.font = '700 12.5px ' + ModeRenderer.SANS; const w2 = g.measureText(str2).width, W = Math.max(w1, w2) + 12, H = ft.tail ? 34 : 19;
    let best = null; for (const c of cands) { const x = Math.max(4, Math.min(this.w - W - 4, c.x - (c.align === 'right' ? W : 0))), b = { x0: x, y0: c.y, x1: x + W, y1: c.y + H }; if (b.y0 < 1 || b.y1 > this.h - 1) continue; if (!this.overlaps(b)) { best = b; break; } if (!best) best = b; }
    if (!best) return null; g.fillStyle = 'rgba(10,17,25,0.86)'; g.beginPath(); if (g.roundRect) g.roundRect(best.x0, best.y0, W, H, 6); else g.rect(best.x0, best.y0, W, H); g.fill();
    g.strokeStyle = ft.col; g.globalAlpha = 0.7; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1; this.placed.push({ ...best, str: str1 });
    this.text(str1, best.x0 + 6, best.y0 + 10, { font, color: ModeRenderer.C.text, align: 'left', halo: 0 }); if (ft.tail) this.text(str2, best.x0 + 6, best.y0 + 25, { font: '700 12.5px ' + ModeRenderer.SANS, color: hid ? ModeRenderer.C.dim : ft.col, align: 'left', halo: 0 });
    if (hid) this.hit('peek:flips', { rect: [best.x0, best.y0, best.x1, best.y1] }); return best; }

  // ---- one thickness: the cross-section ----
  // The words go in a column on the left (the media, and at each surface whether it flips and why); the rays on the right.
  section() { const g = this.g, C = ModeRenderer.C, S = this.lay.S, f = this.f, o = this.m.o, fl = this.m.flips, sw = S.x1 - S.x0, sh = S.y1 - S.y0;
    const top = S.y0 + 44, Hf = Math.round(Math.max(36, Math.min(58, sh * 0.2))), yA = Math.round(top + Math.max(70, (sh - 44) * 0.36)), yB = yA + Hf, col = Math.min(156, sw * 0.5);
    g.fillStyle = this.fill(o.n1); g.fillRect(S.x0, S.y0, sw, yA - S.y0); g.fillStyle = this.fill(o.n2, true); g.fillRect(S.x0, yA, sw, Hf); g.fillStyle = this.fill(o.n3); g.fillRect(S.x0, yB, sw, S.y1 - yB);
    this.line(S.x0, yA, S.x1, yA, 'rgba(255,255,255,0.55)', 1.2); this.line(S.x0, yB, S.x1, yB, 'rgba(255,255,255,0.55)', 1.2);
    // the rays: drawn at least 25° off the normal, so that ray 1 and ray 2 come out apart (the true angle is written)
    const thd = Math.min(55, Math.max(25, f.theta)), s1 = Math.sin(thd * Film.RAD), c1 = Math.cos(thd * Film.RAD), sn2 = o.n1 * s1 / o.n2, tir = sn2 >= 1, s2 = Math.min(0.97, sn2), c2 = Math.sqrt(1 - s2 * s2);
    const up = (yA - top) * s1 / c1, shift = tir ? 0 : 2 * Hf * s2 / c2, ax = Math.round(Math.max(S.x0 + 30 + up, Math.min(S.x0 + col + 8 + up, S.x1 - 14 - up - shift))), A = { x: ax, y: yA }, colr = 'rgba(255,240,200,0.95)';
    const P0 = { x: ax - up, y: top }, R1 = { x: ax + up, y: top }, ray = (p, q, c, lw) => this.line(p.x, p.y, q.x, q.y, c || colr, lw || 1.8);
    this.line(ax, yA - 52, ax, yA + 4, 'rgba(255,255,255,0.4)', 1, [3, 3]);
    ray(P0, A); this.arrowAt(P0, A); ray(A, R1); this.arrowAt(A, R1);
    let B = null, Cp = null, R2 = null;
    if (!tir) { B = { x: ax + shift / 2, y: yB }; Cp = { x: ax + shift, y: yA }; R2 = { x: Cp.x + up, y: top }; ray(A, B); ray(B, Cp); ray(Cp, R2); this.arrowAt(Cp, R2); this.arrowAt(A, B, 0.6); this.arrowAt(B, Cp, 0.6);
      for (const q of [A, B]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(q.x, q.y, 3, 0, 7); g.fill(); } }
    const arcR = 24; g.save(); g.strokeStyle = C.gold; g.lineWidth = 1.3; g.beginPath(); g.arc(ax, yA, arcR, -Math.PI / 2 - thd * Film.RAD, -Math.PI / 2, false); g.stroke(); g.restore();
    this.keepPath([P0, A, R1]); if (R2) this.keepPath([A, B, Cp, R2]);
    // the top row: the true angle (the drawing is tilted when it is nearly zero), the names of the two reflected rays
    this.label('θ₁ = ' + Fmt.num(f.theta, 0) + '°' + (f.theta < 5 ? ', near-normal' : ''), [{ x: S.x1 - 8, y: S.y0 + 13, align: 'right' }], { font: '600 12px ' + ModeRenderer.MONO, color: '#ffe08a', plate: true });
    if (f.theta < 25 || f.theta > 55) this.label('drawn at ' + Fmt.num(thd, 0) + '° so the rays show', [{ x: S.x1 - 8, y: S.y0 + 29, align: 'right' }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    this.label('1', [{ x: R1.x, y: top - 9 }, { x: R1.x + 9, y: top + 4 }], { font: '700 13px ' + ModeRenderer.MONO, color: '#fff3cf', plate: true });
    if (R2) this.label('2', [{ x: R2.x, y: top - 9 }, { x: R2.x + 9, y: top + 4 }], { font: '700 13px ' + ModeRenderer.MONO, color: '#fff3cf', plate: true });
    // the left column: each medium, and each surface's flip
    const nm = (i) => (this.name(i) ? this.name(i) + '  ' : '') + 'n' + '₁₂₃'[i - 1] + ' = ' + FilmRenderer.nstr(o['n' + i]), x = S.x0 + 8;
    this.label(nm(1), [{ x, y: S.y0 + 13, align: 'left' }], { font: '600 12.5px ' + ModeRenderer.MONO, color: C.text });
    this.label(nm(2), [{ x, y: yA + Hf / 2 - (Hf >= 40 ? 8 : 0), align: 'left' }], { font: '700 12.5px ' + ModeRenderer.MONO, color: '#ffe7a8' });
    this.label('t = ' + Fmt.num(o.t, 0) + ' nm', [{ x, y: yA + Hf / 2 + 9, align: 'left' }, { x: S.x1 - 8, y: yB + 12, align: 'right' }], { font: '600 12px ' + ModeRenderer.MONO, color: '#ffe08a' });
    this.label(nm(3), [{ x, y: S.y1 - 11, align: 'left' }], { font: '600 12.5px ' + ModeRenderer.MONO, color: C.text });
    const bx = S.x1 - 7; this.line(bx, yA + 2, bx, yB - 2, C.gold, 1.2); this.line(bx - 3, yA + 2, bx + 3, yA + 2, C.gold, 1.2); this.line(bx - 3, yB - 2, bx + 3, yB - 2, C.gold, 1.2);
    this.badge('top', this.flipText(fl.top, o.n1, o.n2), [{ x: S.x0 + 5, y: yA - 39 }, { x: S.x0 + 5, y: yA - 56 }]);
    this.badge('bottom', this.flipText(fl.bottom, o.n2, o.n3), [{ x: S.x0 + 5, y: yB + 5 }, { x: S.x0 + 5, y: yB + 20 }]);
    if (tir) this.label('past the critical angle: none gets in', [{ x: S.x1 - 8, y: yB + 14, align: 'right' }], { font: '600 12px ' + ModeRenderer.SANS, color: '#ffd28a', plate: true });
    this.label('film drawn far thicker than it is', [{ x: S.x1 - 8, y: S.y1 - 11, align: 'right' }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    this.hit('ray', { rect: [S.x0, S.y0, ax + 4, yA], ax, ay: yA }); }
  arrowAt(a, b, k) { const t = k == null ? 0.55 : k, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 20) return; const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, g = this.g;
    g.fillStyle = 'rgba(255,240,200,0.95)'; g.beginPath(); g.moveTo(x + ux * 5, y + uy * 5); g.lineTo(x - ux * 4 - uy * 4, y - uy * 4 + ux * 4); g.lineTo(x - ux * 4 + uy * 4, y - uy * 4 - ux * 4); g.closePath(); g.fill(); }
  // labels keep off the rays: reserve little boxes along them
  keepPath(pts) { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 10)); for (let k = 0; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n; this.reserved.push({ x0: x - 3, y0: y - 3, x1: x + 3, y1: y + 3 }); } } }

  // ---- the wedge ----
  wedge() { const g = this.g, C = ModeRenderer.C, S = this.lay.S, f = this.f, o = this.m.o, sw = S.x1 - S.x0, sh = S.y1 - S.y0, span = this.m.span, x0 = S.x0 + 14, x1 = S.x1 - 14, X = (t) => x0 + (x1 - x0) * t / span;
    const sy0 = S.y0 + 24, sy1 = Math.round(S.y0 + 24 + (sh - 24) * 0.36), wy0 = sy1 + 28, wy1 = Math.round(Math.min(S.y1 - 46, wy0 + Math.max(34, (sh - 24) * 0.26)));
    this.label('seen from above', [{ x: x0, y: S.y0 + 11, align: 'left' }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    // the strip: each column its thickness
    const img = this.stripImage(x1 - x0, sy1 - sy0); if (img) g.drawImage(img, x0, sy0, x1 - x0, sy1 - sy0); else { g.fillStyle = '#222'; g.fillRect(x0, sy0, x1 - x0, sy1 - sy0); }
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.strokeRect(x0 - 0.5, sy0 - 0.5, x1 - x0 + 1, sy1 - sy0 + 1);
    // the wedge in cross-section: the top surface level, the bottom sloping away (thickness drawn far larger than it is)
    g.fillStyle = this.fill(o.n1); g.fillRect(x0, wy0 - 10, x1 - x0, 10); g.beginPath(); g.moveTo(x0, wy0); g.lineTo(x1, wy0); g.lineTo(x1, wy1); g.closePath(); g.fillStyle = this.fill(o.n2, true); g.fill();
    g.beginPath(); g.moveTo(x0, wy0); g.lineTo(x1, wy1); g.lineTo(x1, wy1 + 10); g.lineTo(x0, wy1 + 10); g.closePath(); g.fillStyle = this.fill(o.n3); g.fill();
    this.line(x0, wy0, x1, wy0, 'rgba(255,255,255,0.55)', 1.2); this.line(x0, wy0, x1, wy1, 'rgba(255,255,255,0.55)', 1.2);
    this.label('side view (much thicker than it is)', [{ x: x0, y: wy1 + 2, align: 'left' }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    this.label('film ' + this.name(2, true) + 'n₂ = ' + FilmRenderer.nstr(o.n2), [{ x: x1 - 6, y: wy0 + (wy1 - wy0) * 0.62, align: 'right' }, { x: x1 - 6, y: wy0 + 10, align: 'right' }], { font: '700 12px ' + ModeRenderer.MONO, color: '#ffe7a8', optional: true });
    // the dark (laser) bands' thicknesses, or thickness ticks (white light)
    const th = Film.thicknesses(o, this.m.nm, span), q = this.hid('path');
    if (f.light === 'laser') { for (const d of th.dark) { const x = X(d.t); this.line(x, sy1, x, sy1 + 6, 'rgba(127,224,255,0.9)', 1.2); }
      th.dark.forEach((d, i) => { if (q && i > 0) return; this.label(Fmt.num(d.t, 0), [{ x: X(d.t), y: sy1 + 13 }], { font: ModeRenderer.TICK, color: C.cyan, optional: true, halo: 0 }); });
      this.label('dark where t (nm) =', [{ x: x1, y: S.y0 + 11, align: 'right' }], { font: ModeRenderer.CAP, color: C.cyan, optional: true }); }
    else { const st = this.tickStep(span); for (let t = 0; t <= span + 1e-6; t += st) { const x = X(t); this.line(x, sy1, x, sy1 + 5, 'rgba(255,255,255,0.5)', 1); this.label(Fmt.num(t, 0) + (t + st > span + 1e-6 ? ' nm' : ''), [{ x, y: sy1 + 13, align: t + st > span + 1e-6 ? 'right' : 'center' }], { font: ModeRenderer.TICK, color: C.tick, optional: true, halo: 0 }); } }
    // the probe line: the thickness the waves and read-outs are for
    const tp = Math.min(o.t, span), xp = X(tp); this.line(xp, sy0 - 4, xp, wy1, C.gold, 1.6); g.fillStyle = C.gold; g.beginPath(); g.moveTo(xp - 6, sy0 - 8); g.lineTo(xp + 6, sy0 - 8); g.lineTo(xp, sy0); g.closePath(); g.fill();
    this.label('t = ' + Fmt.num(o.t, 0) + ' nm' + (o.t > span ? ' (past the end)' : ''), [{ x: xp + 7, y: wy0 + 10, align: 'left' }, { x: xp - 7, y: wy0 + 10, align: 'right' }], { font: '600 12px ' + ModeRenderer.MONO, color: '#ffe08a', plate: true });
    this.hit('wedge', { rect: [x0 - 8, sy0 - 12, x1 + 8, wy1 + 4], x0, x1 });
    // the flips, one line for each surface, under the wedge
    const fl = this.m.flips, hf = this.hid('flips'), y = Math.round(S.y1 - 30);
    [[fl.top, o.n1, o.n2, 'top'], [fl.bottom, o.n2, o.n3, 'bottom']].forEach(([at, a2, b2, w], i) => { const ft = this.flipText(at, a2, b2), str = w + ': ' + ft.head + ' ' + (hf ? '•••' : ft.tail);
      this.label(str, [{ x: S.x0 + 8, y: y + i * 16, align: 'left' }], { font: '600 12px ' + ModeRenderer.SANS, color: hf ? C.dim : ft.col, plate: true }); });
    if (hf) this.hit('peek:flips', { rect: [S.x0, y - 8, S.x1, y + 24] }); }
  // the wedge seen from above: one colour per column (white light: the film's colour; a laser: its colour, as bright as R)
  stripImage(W, H) { if (typeof document === 'undefined') return null; W = Math.max(2, Math.round(W)); H = Math.max(2, Math.round(H)); const f = this.f, key = JSON.stringify([f, W, H]); if (this._sk === key && this._strip) return this._strip; this._sk = key;
    const cv = this._strip || (this._strip = document.createElement('canvas')); cv.width = W; cv.height = H; const c = cv.getContext('2d'), im = c.createImageData(W, 1), span = this.m.span, lc = Light.lineRgb(f.nm), Rmax = this.peakR();
    for (let i = 0; i < W; i++) { const t = span * (i + 0.5) / W, o = this.m.at(t); let px;
      if (f.light === 'white') px = Film.css(Film.rgb(o)); else { const v = Film.R(o, f.nm).R / Rmax * 1.4; px = Light.tone(lc[0] * v, lc[1] * v, lc[2] * v); }
      im.data[i * 4] = px[0]; im.data[i * 4 + 1] = px[1]; im.data[i * 4 + 2] = px[2]; im.data[i * 4 + 3] = 255; }
    for (let r = 0; r < H; r++) c.putImageData(im, 0, r); return cv; }
  // the most this film reflects at the probe wavelength, over every thickness (the brightness of a laser's fringes)
  peakR() { const o = this.m.o, per = Film.thicknesses(o, this.f.nm, 4000).per || 100; let big = 1e-9; for (let i = 0; i <= 40; i++) big = Math.max(big, Film.R(this.m.at(per * i / 40), this.f.nm).R); return big; }

  // ---- iridescence: a soap bubble, or an oil slick, from a fixed eye ----
  patch() { const g = this.g, C = ModeRenderer.C, S = this.lay.S, f = this.f, o = this.m.o, sw = S.x1 - S.x0, sh = S.y1 - S.y0, bubble = Math.abs(o.n1 - o.n3) < 5e-4;
    const geo = this.patchGeo(); const img = this.patchImage(geo); if (img) g.drawImage(img, geo.x0, geo.y0, geo.W, geo.H);
    if (bubble) { g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.arc(geo.cx, geo.cy, geo.R, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(geo.cx - geo.R * 0.42, geo.cy - geo.R * 0.5, geo.R * 0.1, geo.R * 0.05, -0.6, 0, 7); g.fill(); }
    else { g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(geo.x0 + geo.W * 0.22, geo.y0); g.lineTo(geo.x0 + geo.W * 0.78, geo.y0); g.lineTo(geo.x0 + geo.W, geo.y0 + geo.H); g.lineTo(geo.x0, geo.y0 + geo.H); g.closePath(); g.stroke(); }
    // the probe: the point whose thickness and angle are the ones set, ringed
    const pp = this.findProbe(geo); if (pp) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(pp.x, pp.y, 7, 0, 7); g.stroke(); g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 1; g.beginPath(); g.arc(pp.x, pp.y, 9, 0, 7); g.stroke(); this.reserved.push({ x0: pp.x - 10, y0: pp.y - 10, x1: pp.x + 10, y1: pp.y + 10 }); }
    this.label(bubble ? 'a soap bubble, seen from a fixed eye' : 'oil on a wet road, seen from where you stand', [{ x: S.x0 + 8, y: S.y0 + 12, align: 'left' }], { font: '600 12px ' + ModeRenderer.SANS, color: C.text, plate: true });
    this.label(bubble ? 'centre: seen straight on; rim: at a grazing angle; thinner at the top' : 'far part: seen at a grazing angle; near part: more steeply', [{ x: S.x0 + 8, y: S.y1 - 10, align: 'left' }, { x: S.x0 + 8, y: S.y0 + 30, align: 'left' }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    this.label('here: t = ' + Fmt.num(o.t, 0) + ' nm, θ₁ = ' + Fmt.num(f.theta, 0) + '°', [{ x: pp ? pp.x + 13 : S.x1 - 8, y: pp ? pp.y : S.y0 + 30, align: 'left' }, { x: pp ? pp.x - 13 : S.x1 - 8, y: pp ? pp.y : S.y0 + 30, align: 'right' }, { x: S.x1 - 8, y: S.y0 + 30, align: 'right' }], { font: '600 12px ' + ModeRenderer.MONO, color: '#ffe08a', plate: true });
    this.hit('patch', { rect: [geo.x0, geo.y0, geo.x0 + geo.W, geo.y0 + geo.H] }); }
  patchGeo() { const S = this.lay.S, sw = S.x1 - S.x0, sh = S.y1 - S.y0, o = this.m.o, bubble = Math.abs(o.n1 - o.n3) < 5e-4;
    if (bubble) { const R = Math.round(Math.min(sw * 0.36, (sh - 64) / 2)), cx = Math.round(S.x0 + sw / 2), cy = Math.round(S.y0 + 24 + R + Math.max(0, (sh - 46 - 2 * R) / 2)); return { bubble, R, cx, cy, x0: cx - R, y0: cy - R, W: 2 * R, H: 2 * R }; }
    const W = Math.round(sw * 0.86), H = Math.round(sh - 60), x0 = Math.round(S.x0 + (sw - W) / 2), y0 = S.y0 + 26; return { bubble, x0, y0, W, H }; }
  // a point of the picture: its thickness (nm) and the angle it is seen at, or null outside the film
  pointAt(geo, x, y) { const t0 = this.m.o.t;
    if (geo.bubble) { const dx = (x - geo.cx) / geo.R, dy = (y - geo.cy) / geo.R, rho = Math.hypot(dx, dy); if (rho > 1) return null;
      return { theta: Math.min(85, Math.asin(Math.min(1, rho)) / Film.RAD), t: t0 * (0.18 + 0.82 * (dy + 1)) }; }
    const u = (x - geo.x0) / geo.W, v = (y - geo.y0) / geo.H; if (v < 0 || v > 1) return null; const half = 0.28 + 0.22 * v; if (Math.abs(u - 0.5) > half) return null;
    // the puddle: an uneven blob, thicker in two places; outside it, a wet road (water)
    const U = (u - 0.5) / half, blob = (a, b, s) => Math.exp(-((U - a) ** 2 + (v - b) ** 2) / s), shape = 0.55 * blob(-0.3, 0.45, 0.09) + 0.45 * blob(0.35, 0.7, 0.06) + 0.25 * blob(0.1, 0.2, 0.05), edge = 1 - U * U * 0.9 - (2 * v - 1) ** 2 * 0.6;
    if (edge + shape * 0.6 < 0.18) return { road: true, theta: 72 - 47 * v };
    return { theta: 72 - 47 * v, t: t0 * Math.max(0.12, 0.25 + 1.5 * shape) }; }
  patchImage(geo) { if (typeof document === 'undefined') return null; const f = this.f, key = JSON.stringify([f, geo]); if (this._pk === key && this._patch) return this._patch; this._pk = key;
    const cv = this._patch || (this._patch = document.createElement('canvas')), N = 2, W = Math.max(2, Math.ceil(geo.W / N)), H = Math.max(2, Math.ceil(geo.H / N)); cv.width = W; cv.height = H; const c = cv.getContext('2d'), im = c.createImageData(W, H), cache = new Map();
    const colour = (t, th) => { const k = Math.round(t / 4) + '|' + Math.round(th); let v = cache.get(k); if (!v) { v = Film.css(Film.rgb(this.m.at(Math.round(t / 4) * 4, Math.round(th)))); cache.set(k, v); } return v; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = this.pointAt(geo, geo.x0 + (i + 0.5) * N, geo.y0 + (j + 0.5) * N), o4 = (j * W + i) * 4; let px;
      if (!p) { im.data[o4 + 3] = 0; continue; } if (p.road) px = [34, 38, 44]; else if (f.light === 'white') px = colour(p.t, p.theta); else { const lc = Light.lineRgb(f.nm), v = Film.R(this.m.at(p.t, p.theta), f.nm).R * 8; px = Light.tone(lc[0] * v, lc[1] * v, lc[2] * v); }
      im.data[o4] = px[0]; im.data[o4 + 1] = px[1]; im.data[o4 + 2] = px[2]; im.data[o4 + 3] = 255; }
    c.putImageData(im, 0, 0); return cv; }
  // where on the picture the film has the thickness and angle that are set (the nearest such point)
  findProbe(geo) { const o = this.m.o, th = this.f.theta; let best = null, bd = Infinity; for (let j = 0; j <= 40; j++) for (let i = 0; i <= 40; i++) { const x = geo.x0 + geo.W * i / 40, y = geo.y0 + geo.H * j / 40, p = this.pointAt(geo, x, y); if (!p || p.road) continue;
      const d = Math.abs(p.t - o.t) / Math.max(30, o.t) + Math.abs(p.theta - th) / 20; if (d < bd) { bd = d; best = { x, y }; } } return bd < 0.25 ? best : null; }

  // ---- the two reflected waves and their sum ----
  waves() { const g = this.g, C = ModeRenderer.C, W = this.lay.W, m = this.m, o = m.o, ph = m.ph, fl = m.flips, lab = this.lab, ww = W.x1 - W.x0, wh = W.y1 - W.y0;
    this.label('The two reflected waves' + (this.f.light === 'white' ? ', λ = ' + Fmt.num(m.nm, 0) + ' nm' : ''), [{ x: W.x0 + 10, y: W.y0 + 12, align: 'left' }], { font: '700 12.5px ' + ModeRenderer.SANS, color: C.text });
    const rowTop = W.y0 + 28, rowH = (wh - 32) / 3, yc = [0, 1, 2].map((i) => rowTop + rowH * (i + 0.5)), compact = rowH < 60, labW = compact ? 150 : 98, xa = W.x0 + 8 + labW, xe = W.x1 - 10;
    // the scale: λ in air drawn about 40 px, smaller if ray 2's extra trip would not fit
    // (the trip is 2t cos θ₂ long; drawn at lamPx per wavelength in air, it holds tripWaves of the film's shorter waves)
    const tripWaves = ph.theta2 == null ? 0 : ph.waves, trip = tripWaves / o.n2, avail = (xe - xa) * 0.5; let lamPx = Math.min(44, Math.max(12, (xe - xa) / 4.5)); if (trip * lamPx > avail) lamPx = Math.max(4, avail / trip);
    const B = trip * lamPx, xL = xa + B, amp = m.amplitudes(), unit = (rowH * 0.42) / Math.max(1e-6, amp.a1 + amp.a2), A1 = amp.a1 * unit, A2 = amp.a2 * unit;
    const f1 = fl.top === 'flip' ? Math.PI : 0, f2 = fl.bottom === 'flip' ? Math.PI : 0, k = 2 * Math.PI / lamPx, kin = k * o.n2, end = 2 * Math.PI * tripWaves;
    // the line both waves are compared at
    this.line(xL, rowTop, xL, W.y1 - 4, 'rgba(255,255,255,0.35)', 1, [3, 3]);
    const curve = (x0, x1, y, fn, col, lw) => { if (x1 - x0 < 1) return; g.save(); g.strokeStyle = col; g.lineWidth = lw || 1.8; g.beginPath(); for (let x = x0; x <= x1 + 0.01; x += 1) { const Y = y - fn(x); if (x === x0) g.moveTo(x, Y); else g.lineTo(x, Y); } g.stroke(); g.restore(); };
    for (const y of yc) this.line(xa - 4, y, xe, y, 'rgba(255,255,255,0.1)', 1);
    const hidW = this.hid('verdict') || (this.lab.hideKeys.has('waves') && !this.lab.peeks.has('waves')), none = !fl.both || ph.theta2 == null;
    // row 1: off the top; it starts at the line, upside down if it flipped
    // each row's name in the column on the left: which ray, whether it flipped, and (ray 2) how far its extra trip is
    // (a short canvas: one line each)
    const nameRow = (str, sub, i, col, extra) => { if (compact) { const t2 = str.replace(' off the ', ': ') + (sub ? ' ' + sub : '') + (extra ? ', ' + extra.replace('trip: ', '') : ''); this.text(t2, W.x0 + 10, yc[i], { font: '600 12px ' + ModeRenderer.SANS, color: sub ? col : '#fff3cf', align: 'left' }); this.placed.push({ x0: W.x0 + 8, y0: yc[i] - 8, x1: xa - 4, y1: yc[i] + 8, str: t2 }); return; }
      const dy = extra ? -8 : 0; this.text(str, W.x0 + 10, yc[i] - 8 + dy, { font: '700 12.5px ' + ModeRenderer.SANS, color: '#fff3cf', align: 'left' }); this.placed.push({ x0: W.x0 + 8, y0: yc[i] - 17 + dy, x1: xa - 6, y1: yc[i] + 17 - dy, str });
      if (sub) this.text(sub, W.x0 + 10, yc[i] + 7 + dy, { font: '600 12px ' + ModeRenderer.SANS, color: col, align: 'left' }); if (extra) this.text(extra, W.x0 + 10, yc[i] + 22 + dy, { font: '600 12px ' + ModeRenderer.SANS, color: '#ffe7a8', align: 'left' }); };
    const st = (at) => (at === 'flip' ? 'flipped' : at === 'none' ? 'none' : 'not flipped'), sc = (at) => (at === 'flip' ? FilmRenderer.PINK : at === 'none' ? C.dim : FilmRenderer.GREEN), hf = this.hid('flips');
    const tripTxt = ph.theta2 == null ? '' : 'trip: ' + (this.hid('path') ? '•••' : Fmt.num(ph.waves, 2)) + ' λ';
    nameRow('1 off the top', hf ? '•••' : st(fl.top), 0, hf ? C.dim : sc(fl.top)); nameRow('2 off the bottom', hf ? '•••' : st(fl.bottom), 1, hf ? C.dim : sc(fl.bottom), tripTxt); nameRow('1 + 2', 'together', 2, C.dim);
    // (values hidden: the waves would give the answer away, so only the names are drawn; a click shows them)
    if (hidW) { this.label('hidden: predict first', [{ x: (xa + xe) / 2, y: yc[1] }], { font: ModeRenderer.CAP, color: C.dim, plate: true }); this.hit('peek:verdict', { rect: [xa, rowTop, xe, W.y1] }); return; }
    if (fl.top !== 'none') curve(xL, xe, yc[0], (x) => A1 * Math.cos(f1 + k * (x - xL)), '#ffd66b', 1.9);
    if (fl.top === 'flip' && !hf) this.flipMark(xL, yc[0], A1);
    // row 2: first its extra trip through the film, to scale with λ: the film's shorter wavelength λ/n; it turns over at the bottom if it flips there
    if (B > 0.5 && ph.theta2 != null) { g.fillStyle = FilmRenderer.FILM + '0.16)'; g.fillRect(xa, yc[1] - rowH * 0.46, B, rowH * 0.92); g.strokeStyle = FilmRenderer.FILM + '0.6)'; g.lineWidth = 1; g.strokeRect(xa + 0.5, yc[1] - rowH * 0.46, B, rowH * 0.92);
      const xm = xa + B / 2; curve(xa, xm, yc[1], (x) => A2 * Math.cos(kin * (x - xa)), '#8fd3ff', 1.6);
      curve(xm, xL, yc[1], (x) => A2 * Math.cos(kin * (x - xa) + f2), '#8fd3ff', 1.6);
      if (fl.bottom === 'flip' && !hf) this.flipMark(xm, yc[1], A2); }
    if (fl.bottom !== 'none' && ph.theta2 != null) curve(xL, xe, yc[1], (x) => A2 * Math.cos(end + f2 + k * (x - xL)), '#8fd3ff', 1.9);
    // row 3: the sum, and the verdict
    if (!none) curve(xL, xe, yc[2], (x) => A1 * Math.cos(f1 + k * (x - xL)) + A2 * Math.cos(end + f2 + k * (x - xL)), '#ffffff', 2.2);
    const v = ph.verdict, vt = v === 'bright' ? 'in step: bright' : v === 'dark' ? (m.Rnow.R > 0.002 ? 'out of step: dark (not quite zero)' : 'out of step: dark') : v === 'in between' ? 'partly in step: in between' : v === 'total reflection' ? 'all reflected' : 'only one reflection: no interference', vc = v === 'bright' ? '#ffe08a' : v === 'dark' ? '#9fb7ff' : C.text;
    this.label(vt, [{ x: xe, y: yc[2] + rowH * 0.5 - 8, align: 'right' }, { x: xe, y: yc[2] - rowH * 0.5 + 8, align: 'right' }], { font: '700 12.5px ' + ModeRenderer.SANS, color: vc, plate: true }); }
  // a little "turned over" mark where a wave flips: a short pink bar across the wave
  flipMark(x, y, A) { this.line(x, y - A - 5, x, y + A + 5, FilmRenderer.PINK, 2); this.text('½λ', x + 3, y - A - 9, { font: '700 11px ' + ModeRenderer.SANS, color: FilmRenderer.PINK, align: 'left' }); }

  // ---- the graph: R against wavelength (with the white-light colour), or against thickness ----
  graph() { const g = this.g, C = ModeRenderer.C, G = this.lay.G, f = this.f, m = this.m, byT = f.graph === 'thickness', narrow = this.lay.narrow;
    const swW = f.light === 'white' && !byT ? (narrow ? 64 : 84) : 0, x0 = G.x0 + 44, x1 = G.x1 - 12 - swW, y0 = G.y0 + 26, y1 = G.y1 - (byT ? 26 : 34), hw = x1 - x0, hh = y1 - y0;
    if (this.hid('graph') || this.hid('reflectance')) { this.label('graph hidden: predict first', [{ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }], { font: ModeRenderer.CAP, color: C.dim, plate: true }); this.hit('peek:graph', { rect: [x0, y0, x1, y1] }); if (swW) this.swatch(x1 + 12, y0, swW - 4, y1); return; }
    const upTo = f.look === 'wedge' ? m.span : Math.max(1000, Math.ceil(m.o.t * 1.5 / 100) * 100), pts = byT ? m.byThickness(upTo, Math.round(hw)) : m.spectrum(Math.round(hw)), xs = byT ? pts.map((p) => x0 + hw * p.t / upTo) : pts.map((p) => x0 + hw * (p.nm - 380) / 370);
    let top = Math.max(0.01, ...pts.map((p) => p.R)) * 1.12; const pstep = this.tickStep(top * 100) / 100; top = Math.ceil(top / pstep) * pstep; const Y = (R) => y1 - hh * R / top;
    g.fillStyle = 'rgba(255,255,255,0.025)'; g.fillRect(x0, y0, hw, hh);
    this.text('R', x0 - 30, y0 - 14, { font: 'italic 600 14px ' + ModeRenderer.SERIF, color: C.dim, align: 'left' }); this.placed.push({ x0: x0 - 32, y0: y0 - 22, x1: x0 - 18, y1: y0 - 6, str: 'R' });
    for (let r = 0; r <= top + 1e-12; r += pstep) { const yy = Y(r); this.line(x0, yy, x1, yy, r === 0 ? 'rgba(255,255,255,0.3)' : C.grid, 1); this.label(Fmt.num(r * 100, pstep * 100 < 1 ? 1 : 0) + '%', [{ x: x0 - 5, y: yy, align: 'right' }], { font: ModeRenderer.TICK, color: C.tick, optional: true, halo: 0 }); }
    if (!byT) { // the spectrum under the axis, so each wavelength has its colour
      for (let i = 0; i < hw; i++) { const nm = 380 + 370 * (i + 0.5) / hw; g.fillStyle = Spectrum.css(Num.clamp(nm, 380, 780), 0.9); g.fillRect(x0 + i, y1 + 2, 1.2, 7); }
      for (const nm of [400, 500, 600, 700]) { const x = x0 + hw * (nm - 380) / 370; this.label(nm + (nm === 700 ? ' nm' : ''), [{ x, y: y1 + 18 }], { font: ModeRenderer.TICK, color: C.tick, optional: true, halo: 0 }); } }
    else { const st = this.tickStep(upTo); for (let t = 0; t <= upTo + 1e-6; t += st) { const x = x0 + hw * t / upTo; this.line(x, y1, x, y1 + 4, 'rgba(255,255,255,0.4)', 1); this.label(Fmt.num(t, 0) + (t + st > upTo + 1e-6 ? ' nm' : ''), [{ x, y: y1 + 12, align: t + st > upTo + 1e-6 ? 'right' : 'center' }], { font: ModeRenderer.TICK, color: C.tick, optional: true, halo: 0 }); } }
    g.save(); g.beginPath(); pts.forEach((p, i) => { if (i) g.lineTo(xs[i], Y(p.R)); else g.moveTo(xs[i], Y(p.R)); }); g.lineTo(x1, y1); g.lineTo(x0, y1); g.closePath(); g.fillStyle = 'rgba(240,244,248,0.08)'; g.fill();
    g.beginPath(); pts.forEach((p, i) => { if (i) g.lineTo(xs[i], Y(p.R)); else g.moveTo(xs[i], Y(p.R)); }); g.strokeStyle = 'rgba(240,244,248,0.95)'; g.lineWidth = 1.7; g.stroke(); g.restore();
    this.label(byT ? 'reflected, against thickness, for λ = ' + Fmt.num(m.nm, 0) + ' nm' : 'reflected, against wavelength, for t = ' + Fmt.num(m.o.t, 0) + ' nm', [{ x: x0 + 4, y: G.y0 + 12, align: 'left' }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    if (swW) { this.swatch(x1 + 12, y0, swW - 4, y1); this.reserved.push({ x0: x1 + 6, y0: y0, x1: G.x1, y1: y1 }); }
    // the probe: where the waves above are, and its R
    const xp = byT ? x0 + hw * Math.min(m.o.t, upTo) / upTo : x0 + hw * (m.nm - 380) / 370, Rp = m.Rnow.R; this.line(xp, y0, xp, y1, C.gold, 1.4, [4, 3]); g.fillStyle = C.gold; g.beginPath(); g.arc(xp, Y(Rp), 3.6, 0, 7); g.fill();
    if (byT) { const th = Film.thicknesses(m.o, m.nm, upTo); for (const d of th.dark.slice(0, 12)) { const x = x0 + hw * d.t / upTo; this.line(x, y1 - 5, x, y1, C.cyan, 1.4); } }
    this.label('R = ' + Fmt.num(Rp * 100, Rp < 0.1 ? 2 : 1) + '%', [{ x: xp + 7, y: Math.max(y0 + 8, Y(Rp) - 12), align: 'left' }, { x: xp - 7, y: Math.max(y0 + 8, Y(Rp) - 12), align: 'right' }, { x: xp + 7, y: y0 + 8, align: 'left' }, { x: xp - 7, y: y0 + 8, align: 'right' }], { font: '600 12px ' + ModeRenderer.MONO, color: '#ffe08a', plate: true });
    this.hit(byT ? 'graphT' : 'graphL', { rect: [x0, y0 - 6, x1, y1 + 8], x0, x1, upTo }); }
  // what the film looks like in white light (at the probe's thickness and angle)
  swatch(x, y0, w, y1) { const g = this.g, C = ModeRenderer.C, hid = this.hid('colour'), h = Math.min(w, y1 - y0 - 20), c = this.m.swatch;
    g.fillStyle = hid ? '#2a3442' : 'rgb(' + c.join(',') + ')'; g.fillRect(x, y0 + 16, w, h); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y0 + 16.5, w - 1, h - 1);
    this.text('in white light', x + w / 2, y0 + 6, { font: '600 11px ' + ModeRenderer.SANS, color: C.dim }); this.placed.push({ x0: x, y0: y0, x1: x + w, y1: y0 + 13, str: 'in white light' });
    if (hid) { this.text('•••', x + w / 2, y0 + 16 + h / 2, { font: '700 13px ' + ModeRenderer.MONO, color: C.dim }); this.hit('peek:colour', { rect: [x, y0 + 16, x + w, y0 + 16 + h] }); } }
  tickStep(span) { const raw = span / 5, p = Math.pow(10, Math.floor(Math.log10(raw))), q = raw / p; return (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * p; }
}
