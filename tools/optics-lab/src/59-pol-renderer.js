// =====================================================================
// PolRenderer -- the Polarization bench.
//   2D   the beam from the side, left to right: the source, each polarizer
//        or wave plate as a disc turned toward you, a light meter after
//        each. Above each element, the field looking along the beam toward
//        the source (up is up, angles counter-clockwise): for a polarizer the
//        component picture (the field that arrives, the axis, the part E cos θ
//        that gets through, the part E sin θ that is absorbed, θ between).
//   3D   the same beam in perspective: the electric field drawn as arrows
//        along the beam at one instant (or moving, with ▶), the tips joined,
//        polarizers as glass discs with their axes; nearer things brighter
//        and thicker, a floor grid, painted far to near (the G3 kit).
//   reflection   a ray meeting water, glass or diamond: the reflected and the
//        refracted ray, dots for the s part (E out of the page, parallel to
//        the surface) and arrows for the p part (E in the page), each sized
//        by its amplitude; R_s and R_p against the angle, Brewster's angle.
// =====================================================================
class PolRenderer extends ModeRenderer {
  draw(g, lab, w, h) { const p = lab.setup.pol, m = lab.pol; this.lab = lab; this.p = p; this.m = m; this.begin(g, w, h, p.scene === 'reflect' ? [] : this.tools ? [this.tools] : w < 440 ? [] : [{ x0: w - (p.view === '3d' ? 204 : 82), y0: 0, x1: w, y1: 42 }]); this.background();
    this.wt = lab.clock.t * 2 * Math.PI / 2.4;               // the field turns once every 2.4 s on the screen (light really does it 10¹⁵ times a second)
    if (p.scene === 'reflect') this.reflect(); else if (p.view === '3d') this.chain3d(); else this.chain2d();
    return this.notice(lab) || lab.clock.playing; }
  colour(a) { const c = Spectrum.rgb(this.p.nm).map((v) => Math.round(v * 255)); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')'; }
  // a direction at φ (from the vertical, counter-clockwise as you look toward the source) on the canvas
  static dir(deg) { const r = deg * Math.PI / 180; return { x: -Math.sin(r), y: -Math.cos(r) }; }
  name(e, i) { const n = this.p.els.filter((x, j) => j <= i && x.kind === e.kind).length; return (e.kind === 'polarizer' ? 'P' : e.kind === 'quarter' ? 'Q' : 'H') + n; }
  hiddenNum(word) { return this.lab.hidden(word) && !this.lab.peeks.has(word); }

  // ---- 2D ----
  chain2d() { const g = this.g, C = ModeRenderer.C, w = this.w, h = this.h, els = this.p.els, n = els.length, m = this.m;
    const yb = Math.round(h * 0.74), xs = 34, xe = w - 40, step = (xe - xs) / (n + 1), xsAt = (i) => xs + step * (i + 1), R = Math.max(18, Math.min(58, step * 0.44, h * 0.15)), yc = Math.round(Math.max(46 + R, h * 0.33));
    this.geom = { yb, xs, xe, step, R, yc, xsAt };
    // the beam, stretch by stretch: brightness and width follow the intensity
    for (let i = 0; i <= n; i++) { const a = i === 0 ? xs + 14 : xsAt(i - 1), b = i === n ? xe : xsAt(i), I = m.I(i); if (I < 1e-9) continue;
      g.save(); g.strokeStyle = this.colour(0.25 + 0.75 * Math.sqrt(I)); g.lineWidth = 2 + 6 * Math.sqrt(I); g.lineCap = 'butt'; g.beginPath(); g.moveTo(a, yb); g.lineTo(b, yb); g.stroke(); g.restore();
      this.sideWave(a + 4, b - 4, yb, i); }
    // the source and the detector
    g.fillStyle = C.body; g.strokeStyle = C.bodyEdge; g.lineWidth = 1.2; g.fillRect(xs - 22, yb - 9, 36, 18); g.strokeRect(xs - 22, yb - 9, 36, 18); this.hit('source', { rect: [xs - 24, yb - 12, xs + 16, yb + 12] });
    g.fillStyle = '#26303c'; g.fillRect(xe - 2, yb - 16, 14, 32); g.strokeRect(xe - 2, yb - 16, 14, 32);
    // the elements
    els.forEach((e, i) => this.disc(xsAt(i), yb, e, i));
    // the pictures above: the source's light, and each element's
    this.endOn(xs + 6, yc, Math.min(R, 34), 0, null);
    els.forEach((e, i) => this.endOn(xsAt(i), yc, R, i + 1, e));
    if (this.p.show.components && els.some((e, i) => { const c = m.parts(i); return c && c.kind === 'linear'; })) this.label('white: E arriving   color: E cos θ, through   red: E sin θ, absorbed', [{ x: w / 2, y: yc + R + 30 }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    // meters under each stretch
    for (let i = 0; i <= n; i++) { const a = i === 0 ? xs + 14 : xsAt(i - 1), b = i === n ? xe : xsAt(i); if (i > 0 || n === 0) this.meter((a + b) / 2, yb - 30, m.I(i), i); }
    this.label('source: ' + this.srcName(), [{ x: xs - 22, y: yb + 24, align: 'left' }, { x: xs - 22, y: yb + 40, align: 'left' }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    this.label('the field, looking along the beam toward the source', [{ x: 12, y: 18, align: 'left' }, { x: w / 2, y: yc - R - 14 }], { font: ModeRenderer.CAP, color: C.dim, optional: true }); }
  srcName() { const s = this.p.src; return s.kind === 'unpol' ? 'unpolarized' : s.kind === 'linear' ? 'linear, ' + Fmt.num(s.angle, 1) + '°' : s.kind === 'circular' ? 'circular, ' + (s.turn === 'cw' ? 'clockwise' : 'counterclockwise') : 'elliptical, ' + Fmt.num(s.angle, 1) + '°'; }
  // the vertical component of the field along a stretch of the beam (what a side view can show), faint
  sideWave(a, b, yb, i) { const st = this.m.steps[i].st, g = this.g, k = 2 * Math.PI / 38, amp = 12; if (Pol.intensity(st) < 1e-9 || this.m.states[i].kind === 'unpolarized') return;
    g.save(); g.strokeStyle = this.colour(0.75); g.lineWidth = 1.3; g.beginPath(); for (let x = a; x <= b; x += 2) { const f = Pol.field(st, this.wt - k * (x - a)); const y = yb - amp * f.v; if (x === a) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); g.restore(); }
  // an element on the beam: a disc turned three quarters toward you, its axis across it
  disc(x, y, e, i) { const g = this.g, C = ModeRenderer.C, ry = 34, rx = 11, sel = this.lab.sel === e.id, plate = e.kind !== 'polarizer';
    g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = plate ? 'rgba(160,230,200,0.18)' : 'rgba(156,182,246,0.2)'; g.fill(); g.strokeStyle = sel ? C.gold : plate ? 'rgba(160,230,200,0.85)' : 'rgba(170,190,240,0.85)'; g.lineWidth = sel ? 2.2 : 1.4; g.stroke();
    const d = PolRenderer.dir(e.angle); this.line(x - d.x * rx * 0.95, y - d.y * ry * 0.95, x + d.x * rx * 0.95, y + d.y * ry * 0.95, plate ? '#a6f0c8' : C.gold, 2.2, plate ? [4, 3] : []); g.restore();
    this.hit(e.id, { x, y, r: ry + 4 });
    this.label(this.name(e, i) + '  ' + Fmt.num(e.angle, 1) + '°', [{ x, y: y + ry + 14 }, { x, y: y - ry - 12 }], { font: ModeRenderer.LABEL, color: sel ? '#ffe08a' : C.text }); }
  // the field seen end-on: a circle with the light's state in it; for a polarizer the component picture
  endOn(x, y, R, i, e) { const g = this.g, C = ModeRenderer.C, m = this.m, before = m.states[i - (e ? 1 : 0)], after = m.states[i], Iin = m.I(e ? i - 1 : i), stIn = m.steps[e ? i - 1 : i].st;
    g.save(); g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = '#0b121b'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1; g.stroke(); g.restore();
    const amp = (I) => R * 0.9 * Math.sqrt(Math.max(0, I)), show = this.p.show.components;
    if (e) this.hit(e.id + ':dial', { x, y, r: R + 4 });
    if (!e) { this.state(x, y, amp(Iin), stIn, before, this.colour(0.95)); return; }
    if (e.kind !== 'polarizer') { // a plate: its fast axis, the light before (faint) and after
      const d = PolRenderer.dir(e.angle); this.line(x - d.x * R, y - d.y * R, x + d.x * R, y + d.y * R, 'rgba(166,240,200,0.8)', 1.4, [4, 3]); this.state(x, y, amp(Iin), stIn, before, 'rgba(200,210,220,0.35)'); this.state(x, y, amp(m.I(i)), m.steps[i].st, after, this.colour(0.95));
      this.label((e.kind === 'quarter' ? 'λ/4' : 'λ/2') + ' plate', [{ x, y: y + R + 11 }], { font: ModeRenderer.CAP, color: C.dim, optional: true }); return; }
    const d = PolRenderer.dir(e.angle); this.line(x - d.x * R, y - d.y * R, x + d.x * R, y + d.y * R, 'rgba(240,200,96,0.75)', 1.6);
    const c = m.parts(i - 1);
    if (!show || !c || c.kind !== 'linear') { this.state(x, y, amp(Iin), stIn, before, 'rgba(200,210,220,0.4)'); if (m.I(i) > 1e-9) this.state(x, y, amp(m.I(i)), m.steps[i].st, after, this.colour(0.95)); return; }
    // the component picture: E_in (white), along the axis E cos θ (the light's colour, gets through), across it E sin θ (red, absorbed)
    const a = R * 0.86, din = PolRenderer.dir(c.angleIn), sgn = (din.x * d.x + din.y * d.y) >= 0 ? 1 : -1, along = a * Math.cos(c.theta * Math.PI / 180), ex = { x: x + din.x * a, y: y + din.y * a }, fx = { x: x + d.x * along * sgn, y: y + d.y * along * sgn };
    this.arrow(x, y, ex.x, ex.y, 'rgba(235,240,245,0.95)', 2.4);
    if (Math.hypot(ex.x - fx.x, ex.y - fx.y) > 3) { this.line(fx.x, fx.y, ex.x, ex.y, C.red, 2.2, [4, 3]); this.arrow(x, y, x + (ex.x - fx.x), y + (ex.y - fx.y), 'rgba(255,122,110,0.85)', 2, false); }
    if (along > 2) this.arrow(x, y, fx.x, fx.y, this.colour(1), 3.4);
    if (c.theta > 2 && a > 8) { const a0 = Math.atan2(din.y, din.x), a1 = Math.atan2(d.y * sgn, d.x * sgn); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; const rr = Math.min(R * 0.42, a * 0.55);
      g.save(); g.strokeStyle = 'rgba(255,224,138,0.9)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, rr, a0, a0 + da, da < 0); g.stroke(); g.restore();
      const str = 'θ' + (this.hiddenNum('angle') ? '' : ' = ' + Fmt.num(c.theta, 1) + '°'); this.label(str, [{ x, y: y + R + 12 }, { x, y: y - R - 10 }], { font: 'italic 600 14px ' + ModeRenderer.SERIF, color: '#ffe08a' }); } }
  // a state drawn in a circle: a double arrow (linear), the ellipse or circle with the way it turns, or a star (unpolarized)
  state(x, y, a, st, d, col) { const g = this.g; if (!d || d.kind === 'dark' || a < 0.5) return;
    if (d.kind === 'unpolarized' || d.kind === 'partial') { for (let k = 0; k < 6; k++) { const u = PolRenderer.dir(k * 30 + (this.lab.clock.playing ? (this.wt * 37) % 30 : 0)); this.arrow(x - u.x * a * 0.9, y - u.y * a * 0.9, x + u.x * a * 0.9, y + u.y * a * 0.9, col, 1.4, true); } return; }
    if (d.kind === 'linear') { const u = PolRenderer.dir(d.angle); this.arrow(x - u.x * a, y - u.y * a, x + u.x * a, y + u.y * a, col, 2.4, true); }
    else { // the path of the tip over a period, and the vector now
      const pts = []; const I = Pol.intensity(st), k = a / Math.sqrt(I || 1); for (let j = 0; j <= 48; j++) { const f = Pol.field(st, j / 48 * 2 * Math.PI); pts.push({ x: x - f.h * k * Math.SQRT2 * 0.71, y: y - f.v * k * Math.SQRT2 * 0.71 }); }
      g.save(); g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); pts.forEach((p, j) => (j ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); g.restore();
      const f = Pol.field(st, this.wt), tip = { x: x - f.h * k * Math.SQRT2 * 0.71, y: y - f.v * k * Math.SQRT2 * 0.71 }; this.arrow(x, y, tip.x, tip.y, col, 2.2);
      // which way it turns: an arrowhead on the path a little ahead of the tip
      const f2 = Pol.field(st, this.wt + 0.5), t2 = { x: x - f2.h * k * Math.SQRT2 * 0.71, y: y - f2.v * k * Math.SQRT2 * 0.71 }, f3 = Pol.field(st, this.wt + 0.62), t3 = { x: x - f3.h * k * Math.SQRT2 * 0.71, y: y - f3.v * k * Math.SQRT2 * 0.71 };
      this.arrow(t2.x - (t3.x - t2.x) * 3, t2.y - (t3.y - t2.y) * 3, t3.x, t3.y, col, 1.2); } }
  meter(x, y, I, i) { if (this.lab.cover.has('meters')) { this.label('? %', [{ x, y: y - 6 }, { x, y: y + 14 }], { font: ModeRenderer.LABEL, color: ModeRenderer.C.dim }); return; }       // (covered: no bar either)
    const g = this.g, C = ModeRenderer.C, w = 40, hgt = 7; g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x - w / 2, y - hgt / 2, w, hgt); g.fillStyle = this.colour(0.9); g.fillRect(x - w / 2, y - hgt / 2, w * Math.min(1, I), hgt);
    if (!this.lab.shows('meters')) return; const str = Fmt.num(I * 100, I < 0.1 ? 2 : 1) + '%'; this.label(str, [{ x, y: y - 13 }, { x, y: y + 14 }], { font: ModeRenderer.LABEL, color: C.text }); }

  // ---- 3D ----
  // the 3D camera: turn about the vertical (yaw) then tilt (pitch), about the point lab.pan3 (the scene's middle, moved by a
  // Shift+drag); right / up / toward the viewer as world directions, and the screen scale
  basis() { const c = this.lab.cam, yaw = c.yaw * Math.PI / 180, pit = Num.clamp(c.pitch, -80, 80) * Math.PI / 180, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), W = this.w, H = this.h;
    const span = 26, s0 = Math.min(W / span, H / (span * 0.62)) * c.zoom, F = 34, t = this.lab.pan3 || { x: 0, y: 0, z: 0 };
    return { R: { x: cy, y: 0, z: sy }, U: { x: sy * sp, y: cp, z: -cy * sp }, E: { x: -sy * cp, y: sp, z: cy * cp }, s0, F, W, H, t }; }
  cam() { const { R, U, E, s0, F, W, H, t } = this.basis();
    return (p) => { // +z toward the viewer at yaw 0
      const q = { x: p.x - t.x, y: p.y - t.y, z: p.z - t.z }, x1 = q.x * R.x + q.z * R.z, y2 = q.x * U.x + q.y * U.y + q.z * U.z, z2 = q.x * E.x + q.y * E.y + q.z * E.z, k = F / (F - z2);
      return { x: W / 2 + x1 * s0 * k, y: H * 0.54 - y2 * s0 * k, d: z2, s: s0 * k }; }; }
  // Shift+drag: the pointer moved from (x0, y0) to (x1, y1). How far to move the middle (lab.pan3) across the screen so that
  // the level of the beam (y = 0) under the pointer stays under it (or, where that level is not under the pointer, the
  // middle's own depth). A sideways move keeps every depth, so the scale there: exact.
  slideBy(x0, y0, x1, y1) { const { R, U, E, s0, F, H, t } = this.basis(), a = -(y0 - H * 0.54) / s0, den = E.y - U.y * a / F;
    let z2 = Math.abs(den) > 1e-3 ? -(t.y + U.y * a) / den : 0; if (!(z2 > -3 * F && z2 < 0.75 * F)) z2 = 0; const k = s0 * F / (F - z2), dx = (x1 - x0) / k, dy = (y1 - y0) / k;
    return { x: -R.x * dx + U.x * dy, y: -R.y * dx + U.y * dy, z: -R.z * dx + U.z * dy }; }
  chain3d() { const g = this.g, C = ModeRenderer.C, P = this.cam(), els = this.p.els, n = els.length, m = this.m, R = 3.7, xL = -13, xR = 13, step = (xR - xL) / (n + 1), xAt = (i) => xL + step * (i + 1), lamW = 4.4, kx = 2 * Math.PI / lamW;
    this.P = P; G3.grid(g, P, { ext: 14, step: 2, up: 'y', at: -R - 1.2, alpha: 0.2 });
    // the beam axis and its direction of travel
    G3.arrow3(g, P, { x: xL - 1.5, y: 0, z: 0 }, { x: xR + 2.2, y: 0, z: 0 }, 'rgba(214,224,236,0.5)', { lw: 1.2, head: 8, outline: false });
    const items = [];
    // the field along each stretch: arrows from the axis every eighth of a wavelength, tips joined
    for (let i = 0; i <= n; i++) { const a = i === 0 ? xL : xAt(i - 1) + 0.25, b = i === n ? xR : xAt(i) - 0.25, st = m.steps[i].st, desc = m.states[i], I = m.I(i); if (I < 1e-9) continue; const amp = R * 0.92 * Math.sqrt(I) / Math.sqrt(m.I(0) || 1);
      const unp = desc.kind === 'unpolarized', pts = [];
      for (let x = a; x <= b + 1e-9; x += lamW / 8) { let ev, eh;
        if (unp) { const r = Math.sin((x * 12.9898 + Math.floor(this.wt * 2) * 78.233) * 43758.5453) * 0.5 + 0.5, ang = r * Math.PI, ph = Math.cos(this.wt - kx * (x - xL)); ev = Math.cos(ang) * ph * Math.SQRT1_2 * 2 * 0.71; eh = Math.sin(ang) * ph * Math.SQRT1_2 * 2 * 0.71; }
        else { const f = Pol.field(st, this.wt - kx * (x - xL)), k = 1 / Math.sqrt(Pol.intensity(st) || 1) * Math.SQRT2 * 0.71; ev = f.v * k; eh = f.h * k; }
        const tip = { x, y: ev * amp, z: eh * amp }; pts.push({ ...P(tip), brk: false }); items.push({ d: P({ x, y: 0, z: 0 }).d + 0.01, fn: () => { if (Math.hypot(tip.y, tip.z) > 0.12) G3.arrow3(g, P, { x, y: 0, z: 0 }, tip, this.colour(unp ? 0.6 : 0.95), { lw: 2, head: 8, outline: false }); } }); }
      if (!unp) items.push({ d: -100, fn: () => G3.tubeD(g, pts, 1.6, this.colour(0.95), { R: 12, fade: 0.5, thin: 0.3, bands: 4, plain: true }) }); }
    // the discs
    els.forEach((e, i) => { const x = xAt(i), rim = []; for (let k = 0; k < 40; k++) { const t = k / 40 * 2 * Math.PI; rim.push(P({ x, y: R * Math.cos(t), z: R * Math.sin(t) })); }
      const dc = P({ x, y: 0, z: 0 }).d; items.push({ d: dc, fn: () => { const plate = e.kind !== 'polarizer', sel = this.lab.sel === e.id; G3.surface(g, rim, plate ? '#8fe3bd' : '#8fa6e6', { alpha: 0.18, rim: sel ? 2.4 : 1.4, rimCol: sel ? '#f0c860' : undefined });
        const r = e.angle * Math.PI / 180, ax = { x, y: R * Math.cos(r), z: R * Math.sin(r) }, bx = { x, y: -R * Math.cos(r), z: -R * Math.sin(r) };
        if (plate) G3.seg(g, P(bx), P(ax), 2, '#a6f0c8', { dash: [5, 4], R: 12 }); else { G3.arrow3(g, P, { x, y: 0, z: 0 }, ax, '#ffd66b', { lw: 2.2, head: 8 }); G3.arrow3(g, P, { x, y: 0, z: 0 }, bx, '#ffd66b', { lw: 2.2, head: 8 }); }
        const c = P({ x, y: 0, z: 0 }); this.hit(e.id, { x: c.x, y: c.y, r: R * c.s * 0.8 }); } }); });
    items.sort((a, b) => a.d - b.d).forEach((it) => it.fn());
    // the axes: up and across, so the angles can be read
    const o = P({ x: xL - 1, y: 0, z: 0 }), up = P({ x: xL - 1, y: 2.6, z: 0 }), ac = P({ x: xL - 1, y: 0, z: 2.6 });
    G3.arrow3(g, P, { x: xL - 1, y: 0, z: 0 }, { x: xL - 1, y: 2.6, z: 0 }, '#9be3b0', { lw: 1.4, head: 7, outline: false }); G3.arrow3(g, P, { x: xL - 1, y: 0, z: 0 }, { x: xL - 1, y: 0, z: 2.6 }, '#9bc2e6', { lw: 1.4, head: 7, outline: false });
    this.label('up (0°)', [{ x: up.x, y: up.y - 10 }, { x: up.x + 22, y: up.y }], { font: ModeRenderer.CAP, color: '#9be3b0', optional: true });
    this.label('90°', [{ x: ac.x + (ac.x - o.x) * 0.25, y: ac.y + (ac.y - o.y) * 0.25 + 10 }, { x: ac.x - 18, y: ac.y }], { font: ModeRenderer.CAP, color: '#9bc2e6', optional: true });
    const end = P({ x: xR + 2.6, y: 0, z: 0 }); this.label('beam', [{ x: end.x + 8, y: end.y - 10, align: 'left' }, { x: end.x - 8, y: end.y - 14, align: 'right' }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    // names and meters, through the placer
    els.forEach((e, i) => { const t = P({ x: xAt(i), y: -R - 0.9, z: 0 }); this.label(this.name(e, i) + '  ' + Fmt.num(e.angle, 1) + '°', [{ x: t.x, y: t.y + 8 }, { x: t.x, y: t.y + 24 }], { font: ModeRenderer.LABEL, color: this.lab.sel === e.id ? '#ffe08a' : C.text }); });
    if (this.lab.shows('meters')) for (let i = 1; i <= n; i++) { const xm = i === n ? (xAt(n - 1) + xR) / 2 : (xAt(i - 1) + xAt(i)) / 2, t = P({ x: xm, y: R + 1.2, z: 0 }), I = m.I(i);
      this.label('I = ' + Fmt.num(I * 100, I < 0.1 ? 2 : 1) + '%', [{ x: t.x, y: t.y - 6 }, { x: t.x, y: t.y - 22 }], { font: ModeRenderer.LABEL, color: C.text }); }
    this.label('source: ' + this.srcName(), [{ x: 12, y: this.h - 14, align: 'left' }], { font: ModeRenderer.CAP, color: C.dim, optional: true });
    this.label(this.w >= 500 ? 'drag to turn the view · Shift+drag to slide it' : 'drag to turn the view', [{ x: this.w - 12, y: this.h - 14, align: 'right' }], { font: ModeRenderer.CAP, color: C.dim, optional: true }); }

  // ---- reflection ----
  reflect() { const g = this.g, C = ModeRenderer.C, w = this.w, h = this.h, r = this.p.reflect, m = this.m, ox = Math.round(w * 0.3), oy = Math.round(h * 0.5), Lr = Math.min(ox - 16, oy - 30, 170), th = r.theta * Math.PI / 180; this.O = { x: ox, y: oy };
    // the medium below
    this.curve(); const mat = MATERIALS2.find((x) => Math.abs(x[2] - r.n2) < 5e-4); g.fillStyle = C.glass; g.fillRect(0, oy, w, h - oy); this.line(0, oy, w, oy, C.glassEdge, 1.4);
    this.label((mat ? mat[1] : 'Index') + ', n₂ = ' + Fmt.num(r.n2, 3), [{ x: 10, y: h - 14, align: 'left' }], { font: ModeRenderer.CAP, color: '#cfe6ff' }); this.label('air, n₁ = 1.000', [{ x: 10, y: oy - 12, align: 'left' }], { font: ModeRenderer.CAP, color: C.dim });
    this.line(ox, oy - Lr * 0.9, ox, oy + Lr * 0.7, 'rgba(255,255,255,0.35)', 1, [5, 4]);
    const inc = { x: ox - Lr * Math.sin(th), y: oy - Lr * Math.cos(th) }, ref = { x: ox + Lr * Math.sin(th), y: oy - Lr * Math.cos(th) }, tt = m.thetaT == null ? null : m.thetaT * Math.PI / 180, tr = tt == null ? null : { x: ox + Lr * 0.8 * Math.sin(tt), y: oy + Lr * 0.8 * Math.cos(tt) };
    const inS = r.src === 'p' ? 0 : r.src === 's' ? 1 : 0.5, inP = r.src === 's' ? 0 : r.src === 'p' ? 1 : 0.5;
    this.beam(inc, { x: ox, y: oy }, inS, inP, 1); this.beam({ x: ox, y: oy }, ref, m.refl.s, m.refl.p, m.refl.I); if (tr) this.beam({ x: ox, y: oy }, tr, m.tran.s, m.tran.p, m.tran.I);
    this.hit('incident', { x: inc.x, y: inc.y, r: 14 }); g.fillStyle = C.body; g.beginPath(); g.arc(inc.x, inc.y, 7, 0, 7); g.fill(); g.strokeStyle = C.gold; g.lineWidth = 1.5; g.stroke();
    // the angles
    const arc = (a0, a1, rr, col) => { g.save(); g.strokeStyle = col; g.lineWidth = 1.2; g.beginPath(); g.arc(ox, oy, rr, a0, a1, a1 < a0); g.stroke(); g.restore(); };
    arc(-Math.PI / 2, -Math.PI / 2 - th, 34, '#ffe08a'); arc(-Math.PI / 2, -Math.PI / 2 + th, 40, '#ffe08a'); if (tt != null) arc(Math.PI / 2, Math.PI / 2 - tt, 34, C.cyan);
    { const b1 = Math.max(th / 2, 0.35); this.label('θ₁ = ' + Fmt.num(r.theta, 1) + '°', [{ x: ox - 78 * Math.sin(b1), y: oy - 78 * Math.cos(b1) }, { x: ox - 40, y: oy - 96 }], { font: 'italic 600 13px ' + ModeRenderer.SERIF, color: '#ffe08a', plate: true });
      if (tt != null) { const b2 = Math.max(tt / 2, 0.35); this.label('θ₂' + (this.hiddenNum('angle') ? '' : ' = ' + Fmt.num(m.thetaT, 1) + '°'), [{ x: ox - 62 * Math.sin(b2) - 10, y: oy + 62 * Math.cos(b2) }, { x: ox - 60, y: oy + 40 }], { font: 'italic 600 13px ' + ModeRenderer.SERIF, color: C.cyan, plate: true }); } }
    // the beams' names and strengths (fractions of the incoming light are measurements: the meters)
    const pct = (x) => Fmt.num(x * 100, x < 0.1 ? 2 : 1) + '%', meters = this.lab.shows('meters');
    this.label('reflected' + (meters ? ' ' + pct(m.refl.I) : ''), [{ x: ref.x - 6, y: ref.y - 14, align: 'right' }, { x: ref.x + 6, y: ref.y + 14, align: 'left' }], { font: ModeRenderer.LABEL, color: C.text });
    if (tr) this.label('refracted' + (meters ? ' ' + pct(m.tran.I) : ''), [{ x: tr.x + 10, y: tr.y, align: 'left' }, { x: tr.x - 12, y: tr.y + 4, align: 'right' }, { x: tr.x, y: tr.y + 16 }], { font: ModeRenderer.LABEL, color: C.text });
    this.label(r.src === 'unpol' ? 'unpolarized' : r.src + '-polarized', [{ x: inc.x + 4, y: inc.y - 16, align: 'left' }, { x: inc.x, y: inc.y + 18 }], { font: ModeRenderer.CAP, color: C.dim });
    if (m.glasses) this.glasses(ref, { x: ox, y: oy });
    this.key(); }
  // a ray with its polarization marks: dots for s (E out of the page), short arrows across the ray for p (E in the page)
  beam(a, b, s, p, I) { const g = this.g, C = ModeRenderer.C, L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    g.save(); g.strokeStyle = this.colour(0.25 + 0.75 * Math.sqrt(Math.min(1, I))); g.lineWidth = 1.5 + 4 * Math.sqrt(Math.min(1, I)); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.restore();
    this.arrow(a.x + ux * L * 0.52, a.y + uy * L * 0.52, a.x + ux * L * 0.6, a.y + uy * L * 0.6, this.colour(0.95), 2);
    const k = 3, as = Math.sqrt(2 * s), ap = Math.sqrt(2 * p); for (let j = 1; j <= k; j++) { const t = (j - 0.5) / (k + 0.6), x = a.x + ux * L * t, y = a.y + uy * L * t;
      if (ap > 0.04) { const hl = 13 * ap; this.arrow(x - uy * hl, y + ux * hl, x + uy * hl, y - ux * hl, '#ffe08a', 1.6, true); }
      if (as > 0.04) G3.pageMark(g, x + ux * 9, y + uy * 9, Math.max(3.2, 5.6 * as), '#7fe0ff', { out: true, back: 'rgba(11,18,27,0.85)' }); } }
  glasses(ref, o) { const g = this.g, C = ModeRenderer.C, x = o.x + (ref.x - o.x) * 0.78, y = o.y + (ref.y - o.y) * 0.78;
    g.save(); g.fillStyle = 'rgba(60,70,80,0.55)'; g.strokeStyle = '#c9d4de'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, 7, 20, 0, 0, 7); g.fill(); g.stroke(); this.line(x, y - 17, x, y + 17, C.gold, 1.6); g.restore();
    const I = this.m.glasses.I; this.label('sunglasses, axis vertical' + (this.lab.shows('meters') ? ': ' + Fmt.num(I * 100, 2) + '% through' : ''), [{ x: x + 14, y: y + 30, align: 'left' }, { x: x - 14, y: y + 30, align: 'right' }], { font: ModeRenderer.CAP, color: '#e6edf3', plate: true }); }
  key() { const C = ModeRenderer.C, x = this.w - 12, y = 52; G3.pageMark(this.g, x - 196, y, 5, '#7fe0ff', { out: true });
    this.label('s: E out of the page', [{ x: x - 186, y, align: 'left' }], { font: ModeRenderer.CAP, color: '#bfefff' }); this.arrow(x - 196, y + 26, x - 196, y + 10, '#ffe08a', 1.6, true); this.label('p: E in the page', [{ x: x - 186, y: y + 18, align: 'left' }], { font: ModeRenderer.CAP, color: '#ffe8a8' }); }
  // R_s and R_p from 0 to 90°, with Brewster's angle and the angle now
  curve() { const g = this.g, C = ModeRenderer.C, r = this.p.reflect, x0 = Math.round(this.w * 0.64), x1 = this.w - 16, y1 = this.h - 28, y0 = Math.round(this.h * 0.58), X = (t) => x0 + (x1 - x0) * t / 90, Y = (v) => y1 - (y1 - y0) * v;
    g.fillStyle = 'rgba(10,17,25,0.82)'; g.fillRect(x0 - 8, y0 - 22, x1 - x0 + 16, y1 - y0 + 44); this.reserved.push({ x0: x0 - 8, y0: y0 - 22, x1: x1 + 8, y1: y1 + 22 });
    this.line(x0, y1, x1, y1, 'rgba(255,255,255,0.4)', 1); this.line(x0, y0, x0, y1, 'rgba(255,255,255,0.4)', 1);
    const cv = PolModel.curve(r.n2, 90), pl = (k, col) => { g.save(); g.strokeStyle = col; g.lineWidth = 1.8; g.beginPath(); cv.forEach((q, i) => (i ? g.lineTo(X(q.th), Y(q[k])) : g.moveTo(X(q.th), Y(q[k])))); g.stroke(); g.restore(); };
    pl('s', '#7fe0ff'); pl('p', '#ffe08a'); const tb = this.m.thetaB, R = Fresnel.R(1, r.n2, r.theta * Math.PI / 180);
    this.line(X(tb), y0, X(tb), y1, 'rgba(255,143,168,0.6)', 1, [3, 3]); this.line(X(r.theta), y0, X(r.theta), y1, 'rgba(255,255,255,0.7)', 1);
    g.fillStyle = '#7fe0ff'; g.beginPath(); g.arc(X(r.theta), Y(R.s), 3.5, 0, 7); g.fill(); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(X(r.theta), Y(R.p), 3.5, 0, 7); g.fill();
    const t = (s, x, y, col, al) => { this.text(s, x, y, { font: ModeRenderer.TICK, color: col, align: al || 'center', halo: 0 }); };
    t('0°', x0, y1 + 10); t('90°', x1, y1 + 10); t('θ₁', (x0 + x1) / 2, y1 + 10, C.dim); t('R', x0 - 2, y0 - 12, C.dim, 'left');
    t('Rₛ', x1 - 30, Y(Math.min(0.9, cv[78].s)) - 8, '#7fe0ff'); t('Rₚ', X(25), Y(cv[25].p) - 10, '#ffe08a');
    t('Brewster' + (this.hiddenNum('brewster') ? '' : ' ' + Fmt.num(tb, 1) + '°'), X(tb), y0 - 12, C.pink); }
}
