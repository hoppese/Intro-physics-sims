// =====================================================================
// Renderer3D -- the same scenes in perspective, through the shared G3 kit,
// with the vectors of turning drawn as vectors. It reuses the 2D renderer's
// label placer (put), so no label is written over another here either.
//
//   turntable  the platform on a post, seen from wherever the camera is; ω⃗, L⃗, α⃗
//              and τ⃗_net along the axle, side by side (up for counter-clockwise
//              seen from above, down for clockwise), to scale; with "r × F" on, the
//              picked force's r⃗, F⃗, the parallelogram they span, the curl from r⃗
//              to F⃗ and τ⃗ = r⃗ × F⃗ (and, for a tilted force, the part along the axle)
//   ramp       the lanes going back into the page; each object's ω⃗ along its axle
//   beam       a beam on its supports; each torque about P as a vector along the
//              pivot's axis, with the right-hand rule for the picked force
// Depth cues: a floor grid, soft shadows, drop lines, far things dimmer and
// thinner (G3), arrows whose cone shows whether they point at you or away,
// and an x y z triad.
// =====================================================================
class Renderer3D extends Renderer {
  static C3 = { omega: '#7fd6ff', L: '#c9a0ff', alpha: '#9fe6b8', tau: '#ffb35c', r: '#e8dcc0', F: '#ff9f43', plane: '#f0c860' };
  draw(g, lab) { const cam = lab.cam; this.g = g; this.lab = lab; this.cam = cam; this.w = cam.w; this.h = cam.h;
    this.boxes = [{ x0: 0, y0: this.h - 50, x1: 262, y1: this.h }, { x0: this.w - 110, y0: this.h - 50, x1: this.w, y1: this.h }, { x0: 0, y0: 0, x1: 0, y1: 0 }, { x0: this.w - 268, y0: 0, x1: this.w, y1: 40 }, { x0: 6, y0: this.h - 128, x1: 86, y1: this.h - 54 }];
    this.bodies = []; this.lines = []; this.labels = []; this.hits = []; this.handles = []; this.seen = new Set();
    this.R3 = cam.size; this.P3 = (p) => cam.P(lab.toCam(p));
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = Renderer.C.bg; g.fillRect(0, 0, this.w, this.h);
    const sc = lab.setup.scene; if (sc === 'turntable') this.turntable3(); else if (sc === 'ramp') this.ramp3(); else this.beam3();
    const cap = this.captionText(); if (cap) this.capBox(cap);
    this.thin(); for (const l of this.labels) this.put(l.str, l.at, l.o);
    if (cap) this.caption(cap); this.triad();
    for (const k of this.memory.keys()) if (!this.seen.has(k)) this.memory.delete(k);
    g.restore(); }

  // ---- helpers ----
  get vis3() { const l = this.lab; return !l.hidden || l.time === 0; }
  // an arrow between two of the students' points; returns its screen ends
  vec(a, b, col, o) { o = o || {}; const A = this.P3(a), B = this.P3(b); if (Math.hypot(B.x - A.x, B.y - A.y) < 1.5 && !o.always) return null;
    const res = G3.arrow3(this.g, (p) => this.cam.P(p), this.lab.toCam(a), this.lab.toCam(b), col, { lw: o.lw || 3, head: o.head || 11, dash: o.dash, alpha: o.alpha, glow: o.glow });
    this.lines.push([A.x, A.y, B.x, B.y]); return { A, B, res }; }
  seg(a, b, col, w, dash) { const A = this.P3(a), B = this.P3(b); G3.seg(this.g, A, B, w || 1.4, col, { R: this.R3, dash }); this.lines.push([A.x, A.y, B.x, B.y]); }
  poly(pts, fill, stroke, alpha) { const g = this.g, S = pts.map((p) => this.P3(p)); g.save(); if (alpha != null) g.globalAlpha = alpha; g.beginPath(); S.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); this.trace(S, true); } g.restore(); return S; }
  // the kit's tubes and surfaces, drawn, and their lines kept for the label placer (no label is set across them)
  tube(S, w, col, o) { G3.tube(this.g, S, w, col, o); this.trace(S, false); }
  tubeD(S, w, col, o) { G3.tubeD(this.g, S, w, col, o); this.trace(S, !!(o && o.closed)); }
  surface(S, col, o) { G3.surface(this.g, S, col, o); this.trace(S, true); }
  trace(S, closed) { for (let i = 0; i + 1 < S.length; i++) this.lines.push([S[i].x, S[i].y, S[i + 1].x, S[i + 1].y]); if (closed && S.length > 2) this.lines.push([S[S.length - 1].x, S[S.length - 1].y, S[0].x, S[0].y]); }
  // a face drawn only if it faces the camera (convex solids)
  face(pts, n, fill, stroke) { const e = this.lab.fromCam(this.cam.eye); if (V3.dot(n, V3.sub(e, pts[0])) <= 0) return false; this.poly(pts, fill, stroke); return true; }
  circle3(c, r, plane, n) { const out = []; n = n || 48; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; out.push(plane === 'xy' ? { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a), z: c.z } : { x: c.x + r * Math.cos(a), y: c.y, z: c.z + r * Math.sin(a) }); } return out; }
  // a vector's label at its tip, with its value
  vlabel(key, tip, runs, col, more) { this.label(runs, Renderer.around(tip, 14), { key, color: col, anchor: tip, ...(more || {}) }); }
  // on a narrow canvas a label gives the size only (the arrow shows the direction; the panel has the full vector)
  // a label naming the vector itself (its symbol alone, or ⟨x, y, z⟩) carries the arrow; one giving only a size does not
  vflag(vals) { return !vals || this.w >= 460; }
  vt(v, u) { return this.w < 460 ? Fmt.q(V3.len(v), u) : Renderer3D.comp(v, u); }
  static comp(v, u) { return '⟨ ' + [v.x, v.y, v.z].map((x) => Fmt.sig(Math.abs(x) < 1e-9 ? 0 : x, 3)).join(', ') + ' ⟩' + (u ? ' ' + u : ''); }
  // an x y z triad in the corner, turning with the camera
  triad() { const g = this.g, o = { x: 46, y: this.h - 90 }, lab = this.lab, base = lab.fromCam(this.cam.target), L = 24;
    for (const [u, nm, col] of [[V3.X, 'x', '#f0b59c'], [V3.Y, 'y', '#9be3b0'], [V3.Z, 'z', '#9bc2e6']]) { const a = this.P3(base), b = this.P3(V3.at(base, u, this.R3 * 0.05)), d = { x: b.x - a.x, y: b.y - a.y }, l = Math.hypot(d.x, d.y) || 1, k = Math.min(1, l / (this.R3 * 0.05 * a.s));
      const tip = { x: o.x + d.x / l * L * k, y: o.y + d.y / l * L * k }; G3.arrow(g, o, tip, col, { lw: 1.6, head: 7, fore: k, toward: b.d >= a.d ? 1 : -1, outline: false });
      G3.label(g, nm, tip.x + d.x / l * 9, tip.y + d.y / l * 9, { font: 'italic 13px "Source Serif 4", serif', col }); } }

  // ================= the turntable =================
  turntable3() { const lab = this.lab, s = lab.setup, w = lab.world, g = this.g, P = s.platform, R = P.R, th = w.th, C = Renderer3D.C3, vals = this.values, L = lab.labels, k = lab.k3;
    const zb = 0.95 * R, T = Math.max(0.03, 0.08 * R), zt = zb + T, rot = (q) => ({ x: q.x * Math.cos(th) - q.y * Math.sin(th), y: q.x * Math.sin(th) + q.y * Math.cos(th), z: q.z });
    this.zt = zt; const step = R > 0.6 ? 0.5 : 0.25;
    G3.grid(g, (p) => this.cam.P(p), { ext: Math.ceil(1.6 * R / step) * step, step, up: 'z', at: 0, alpha: 0.18 });
    // shadow, the post, the vectors that point down (they are under the platform: drawn first, so it covers them)
    this.poly(this.circle3({ x: 0.04 * R, y: -0.04 * R, z: 0 }, R * 0.85, 'xy', 40), 'rgba(0,0,0,0.2)');
    this.tube([this.P3({ x: 0, y: 0, z: 0 }), this.P3({ x: 0, y: 0, z: zb })], Math.max(4, 0.06 * R * this.P3({ x: 0, y: 0, z: zb / 2 }).s), '#8496a8');
    this.poly(this.circle3({ x: 0, y: 0, z: 0 }, 0.18 * R, 'xy', 24), '#3a4b5d', 'rgba(5,9,14,0.6)');
    const axis = this.axisVectors(zt + 0.16 * R);
    // the platform
    const top = this.circle3({ x: 0, y: 0, z: zt }, R, 'xy', 64), bot = this.circle3({ x: 0, y: 0, z: zb }, R, 'xy', 64);
    if (P.shape === 'disk') { this.trace(this.poly(bot, '#1f2e3d'), true); const e = lab.fromCam(this.cam.eye);
      for (let i = 0; i < 64; i++) { const j = (i + 1) % 64, mid = { x: (top[i].x + top[j].x) / 2, y: (top[i].y + top[j].y) / 2, z: zt }; if (V3.dot({ x: mid.x, y: mid.y, z: 0 }, V3.sub(e, mid)) <= 0) continue;
        const lit = 0.55 + 0.4 * Math.max(0, (-mid.x * 0.6 + mid.y * 0.8) / R); this.poly([bot[i], bot[j], top[j], top[i]], G3.dark('#5f7f9f', 1 - lit)); }
      const S = this.poly(top, null); this.surface(S, '#6f90b2', { alpha: e.z > zt ? 0.78 : 0.35, rim: 1.4, rimCol: 'rgba(200,220,240,0.7)' });
      for (let i = 0; i < 12; i++) { const q = this.P3(rot({ x: 0.9 * R * Math.cos(i * Math.PI / 6), y: 0.9 * R * Math.sin(i * Math.PI / 6), z: zt })); this.circle(q, 1.8, 'rgba(220,232,244,0.6)'); } }
    else if (P.shape === 'ring') { this.tubeD(top.map((p) => this.P3({ ...p, z: zt - T / 2 })), Math.max(5, 0.07 * R * this.P3({ x: R, y: 0, z: zt }).s), '#5b7fa0', { closed: true, R: this.R3 });
      for (let i = 0; i < 4; i++) this.seg({ x: 0, y: 0, z: zt - T / 2 }, rot({ x: R * Math.cos(Math.PI / 4 + i * Math.PI / 2), y: R * Math.sin(Math.PI / 4 + i * Math.PI / 2), z: zt - T / 2 }), 'rgba(200,220,240,0.6)', 1.2); }
    else { const a = this.P3(rot({ x: -R, y: 0, z: zt - T / 2 })), b = this.P3(rot({ x: R, y: 0, z: zt - T / 2 })); this.tube([a, b], Math.max(7, 0.12 * R * a.s), '#5b7fa0'); }
    { const free = [90, 45, 135, 0].find((a) => w.weights.every((p) => Math.abs(Angle.wrap(p.ang - a)) > 20 && Math.abs(Angle.wrap(p.ang - a - 180)) > 20)) || 90; const b = rot({ x: 0.95 * R * Math.cos(Angle.rad(free)), y: 0.95 * R * Math.sin(Angle.rad(free)), z: zt + 0.002 });
      if (P.shape !== 'rod') this.seg({ x: 0, y: 0, z: zt + 0.002 }, b, '#e8c766', 3); }
    const O = this.P3({ x: 0, y: 0, z: zt }); this.hit('scene', { x: O.x, y: O.y, r: R * O.s * 0.9, platform: true });
    // the weights: balls sitting on the platform, far ones first; tracks for those that slide
    for (const p of w.weights) if (Math.abs(p.to - p.r) > 1e-9) { const u = { x: Math.cos(Angle.rad(p.ang)), y: Math.sin(Angle.rad(p.ang)), z: 0 }; this.seg(rot({ ...V3.mul(u, Math.min(p.r, p.to)), z: zt + 0.003 }), rot({ ...V3.mul(u, Math.max(p.r, p.to)), z: zt + 0.003 }), 'rgba(232,220,192,0.7)', 2); }
    const balls = w.weights.map((p, i) => { const at = w.weightAt(p), rp = 0.03 + 0.022 * Math.cbrt(p.m), c = { x: at.r * Math.cos(at.ang), y: at.r * Math.sin(at.ang), z: zt + rp }; return { p, i, c, rp, S: this.P3(c) }; }).sort((a, b) => a.S.d - b.S.d);
    for (const b of balls) { const col = Renderer.colour(b.i), r = Math.max(5, b.rp * b.S.s); G3.sphere(g, b.S.x, b.S.y, r, col); if (lab.sel === b.p.id) this.circle(b.S, r + 3, null, Renderer.C.gold, 2);
      this.body({ x0: b.S.x - r, y0: b.S.y - r, x1: b.S.x + r, y1: b.S.y + r }); this.hit(b.p.id, { x: b.S.x, y: b.S.y, r: r + 4 });
      this.label([...Renderer.sym('m', L.get(b.p.id).sub, { roman: true }), ...(vals ? [Renderer.val(' = ' + Fmt.q(b.p.m, 'kg'))] : [])], Renderer.around(b.S, r + 12), { key: 'w' + b.p.id, color: Renderer.shade(col, 1.45), anchor: b.S, of: b.p.id, lite: Renderer.sym('m', L.get(b.p.id).sub, { roman: true }) }); }
    // the dropped ring: hovering above, with a shadow and drop lines, until it lands
    const d = w.drop; if (d) { const hz = w.dropped ? zt + 0.012 : zt + 0.45 * R, ring = this.circle3({ x: 0, y: 0, z: hz }, d.R, 'xy', 48), col = '#c9965a';
      if (!w.dropped) { this.poly(this.circle3({ x: 0, y: 0, z: zt + 0.002 }, d.R, 'xy', 40), 'rgba(0,0,0,0.25)'); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; this.seg({ x: d.R * Math.cos(a), y: d.R * Math.sin(a), z: hz }, { x: d.R * Math.cos(a), y: d.R * Math.sin(a), z: zt }, 'rgba(201,150,90,0.6)', 1, [3, 4]); } }
      if (d.shape === 'ring') this.tubeD(ring.map((p) => this.P3(p)), Math.max(4, 0.05 * this.P3({ x: d.R, y: 0, z: hz }).s), col, { closed: true, R: this.R3, dash: w.dropped ? null : [8, 5] });
      else this.surface(ring.map((p) => this.P3(p)), col, { alpha: w.dropped ? 0.55 : 0.25, rim: 1.6, dash: w.dropped ? null : [6, 4] });
      const lp = this.P3({ x: -d.R * 0.7, y: -d.R * 0.7, z: hz }); this.hit(d.id, { x: lp.x, y: lp.y, r: 12 });
      this.label(L.get(d.id).name + (vals ? ' ' + Fmt.q(d.m, 'kg') : '') + (w.dropped ? '' : ', lands at ' + Fmt.time(d.at)), Renderer.around(lp, 14), { key: 'drop', color: '#f0c79a', anchor: lp, of: d.id, lite: L.get(d.id).name }); }
    // the post's top, the turning arrow, and the vectors that point up
    this.tube([this.P3({ x: 0, y: 0, z: zt }), this.P3({ x: 0, y: 0, z: zt + 0.12 * R })], Math.max(4, 0.06 * R * O.s), '#aebdcb');
    const om = w.omega; if (lab.show.motion && Math.abs(om) > 1e-9 && this.vis3) this.spinCurl({ x: 0, y: 0, z: zt + 0.05 * R }, 0.26 * R, om > 0, C.omega);
    for (const f of w.forces) this.force3(f, zt);
    for (const a of axis) this.axisArrow(a);
    this.platformName3(); }
  // ω⃗, L⃗ (on one side of the axle) and τ⃗_net, α⃗ (on the other): parallel to it, each to its own fixed scale, all meeting one level
  // just above the hub: one pointing up starts there, one pointing down ends there (so none hides under the platform)
  axisVectors(z0) { const lab = this.lab, w = lab.world, k = lab.k3, C = Renderer3D.C3, R = lab.setup.platform.R, out = [], side = V3.unit({ x: this.cam.right.x, y: this.cam.right.y, z: 0 }), gap = 0.12 * R, show = this.vis3;
    const add = (key, val, kk, col, sym, sub, unit, slot, on) => { if (!on || Math.abs(val) < 1e-9) return; const off = V3.mul(side, slot * gap), down = val < 0, len = Math.abs(val) * kk, a = { x: off.x, y: off.y, z: down ? z0 + len : z0 };
      out.push({ key, a, b: { x: off.x, y: off.y, z: down ? z0 : z0 + len }, col, sym, sub, unit, val, down }); };
    if (show && lab.show.motion) { add('L', w.L, k.L, C.L, 'L', '', 'kg·m²/s', -2, lab.vis('L')); add('om', w.omega, k.w, C.omega, 'ω', '', 'rad/s', -1, lab.vis('omega')); }
    if (show && lab.show.forces) { add('tau', w.tauNet, k.t, C.tau, 'τ', 'net', 'N·m', 1, lab.vis('tau')); add('al', w.alpha, k.a, C.alpha, 'α', '', 'rad/s²', 2, lab.vis('alpha')); }
    return out; }
  axisArrow(a) { const r = this.vec(a.a, a.b, a.col, { lw: 3.4, head: 12, glow: a.key === 'al' ? 6 : 0 }); if (!r) return; const vals = this.values, B = r.B;
    // (L and α, the outer ones, label to their own side; ω and τ_net, the inner ones, above their tips, then outward: no label across a neighbour's arrow)
    const out = a.key === 'L' || a.key === 'om' ? -1 : 1, side = { x: B.x + out * 12, y: B.y, align: out < 0 ? 'right' : 'left' }, above = { x: B.x, y: B.y - (a.down ? -16 : 16) }, wide = { x: B.x + out * 30, y: B.y - 14, align: out < 0 ? 'right' : 'left' };
    const at = a.key === 'L' || a.key === 'al' ? [side, wide, above] : [above, wide, side];
    this.label([...Renderer.sym(a.sym, a.sub, { vec: this.vflag(vals), roman: true }), ...(vals ? [Renderer.val(' = ' + this.vt({ x: 0, y: 0, z: a.val }, a.unit))] : [])], at, { key: 'ax' + a.key, color: a.col, anchor: B, ...(a.key === 'L' || a.key === 'al' ? { of: 'scene', lite: Renderer.sym(a.sym, a.sub, { vec: true, roman: true }) } : {}) }); }
  // a curved arrow round the axle, in the platform's plane: the sense of the turning
  spinCurl(c, r, ccw, col) { const pts = []; for (let i = 0; i <= 28; i++) { const a = (ccw ? 1 : -1) * (i / 28) * 1.5 * Math.PI + 0.3; pts.push(this.P3({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a), z: c.z })); }
    this.tube(pts.slice(0, -2), 2.4, col, { flat: true }); G3.arrow(this.g, pts[pts.length - 4], pts[pts.length - 1], col, { lw: 2.4, head: 10, outline: false }); }
  // a force, where it pushes; with the cross-product layer on (for the picked force, or the first), r⃗, the parallelogram, the curl and τ⃗
  force3(f, zt) { const lab = this.lab, w = lab.world, C = Renderer3D.C3, k = lab.k3, on = w.on(f, w.t), done = w.t >= f.at + f.dur - 1e-12, lb = lab.labels.get(f.id), vals = this.values;
    const r = Turntable.rVec(f), F = Turntable.FVec(f), A = { ...r, z: zt }, tip = V3.at(A, F, k.F), Os = { x: 0, y: 0, z: zt };
    const picked = lab.sel === f.id || (!Setup.part(lab.setup, lab.sel) && w.forces[0] === f), cross = lab.show.cross && picked;
    if (!lab.show.forces || !lab.vis('vectors')) { const S = this.P3(A); this.hit(f.id, { x: S.x, y: S.y, r: 12 }); return; }
    if (Math.abs(F.z) > 1e-9) { const foot = { ...tip, z: zt }; this.seg(tip, foot, 'rgba(255,159,67,0.55)', 1.2, [3, 4]); this.seg(A, foot, 'rgba(255,159,67,0.45)', 1.2, [3, 4]); }
    if (cross) { const Fk = V3.mul(F, k.F), q = [Os, A, V3.add(A, Fk), V3.add(Os, Fk)].map((p) => this.P3(p));
      this.surface(q, C.plane, { alpha: 0.13, rim: 1, dash: [4, 3] });
      const rr = this.vec(Os, A, C.r, { lw: 2.4, head: 9 }); if (rr) this.vlabel('rv' + f.id, { x: (rr.A.x + rr.B.x) / 2, y: (rr.A.y + rr.B.y) / 2 }, [...Renderer.sym('r', lb.sub, { vec: this.vflag(vals), roman: true }), ...(vals ? [Renderer.val(' = ' + this.vt(r, 'm'))] : [])], C.r, { of: f.id, lite: Renderer.sym('r', lb.sub, { vec: true, roman: true }) });
      // θ between r⃗ and F⃗, at the point where it pushes
      const ur = V3.unit(r), uF = V3.unit(F), ang = Math.acos(Math.max(-1, Math.min(1, V3.dot(ur, uF)))); if (ang > 0.05 && ang < Math.PI - 0.05) { const n = V3.unit(V3.cross(ur, uF)), m = V3.cross(n, ur), rad = 0.16 * lab.setup.platform.R, arc = [];
        for (let i = 0; i <= 16; i++) { const t = ang * i / 16; arc.push(this.P3(V3.add(A, V3.add(V3.mul(ur, rad * Math.cos(t)), V3.mul(m, rad * Math.sin(t)))))); }
        this.tube(arc, 1.6, C.plane, { plain: true }); const mid = this.P3(V3.add(A, V3.add(V3.mul(ur, rad * 1.5 * Math.cos(ang / 2)), V3.mul(m, rad * 1.5 * Math.sin(ang / 2))))); this.vlabel('th' + f.id, mid, [...Renderer.sym('θ', '')], C.plane, { of: f.id, lite: null }); }
      // τ⃗ = r⃗ × F⃗ from the axle, with a curl round it from r⃗ toward F⃗ (the fingers) and τ⃗ the thumb
      const tv = Turntable.tauVec(f), tl = V3.len(tv); if (tl > 1e-9) { const ut = V3.unit(tv), base = { x: 0, y: 0, z: zt + 0.16 * lab.setup.platform.R }, end = V3.at(base, tv, k.t);
        const e1 = V3.unit(V3.sub(ur, V3.mul(ut, V3.dot(ur, ut)))), e2 = V3.cross(ut, e1), cr = 0.13 * lab.setup.platform.R, c0 = V3.at(base, ut, tl * k.t * 0.35), curl = [];
        for (let i = 0; i <= 22; i++) { const t = i / 22 * 1.6 * Math.PI; curl.push(this.P3(V3.add(c0, V3.add(V3.mul(e1, cr * Math.cos(t)), V3.mul(e2, cr * Math.sin(t)))))); }
        this.tube(curl.slice(0, -2), 2, C.plane, { flat: true }); G3.arrow(this.g, curl[curl.length - 4], curl[curl.length - 1], C.plane, { lw: 2, head: 8, outline: false });
        const tt = this.vec(base, end, C.tau, { lw: 3.2, head: 12, glow: 6 });
        if (tt) this.vlabel('tv' + f.id, tt.B, [...Renderer.sym('τ', lb.sub, { vec: this.vflag(vals), roman: true }), ...(vals ? [Renderer.val(' = ' + this.vt(tv, 'N·m'))] : [])], C.tau, { of: f.id, lite: Renderer.sym('τ', lb.sub, { vec: true, roman: true }) });
        if (Math.abs(tv.x) + Math.abs(tv.y) > 1e-6 * tl && Math.abs(tv.z) > 1e-9) { const zc = V3.at(base, V3.Z, tv.z * k.t); this.vec(base, zc, C.tau, { lw: 2, head: 9, dash: [5, 4], alpha: 0.8 }); this.seg(end, zc, 'rgba(255,179,92,0.5)', 1, [2, 3]);
          this.vlabel('tz' + f.id, this.P3(zc), [...Renderer.sym('τ', 'z', { roman: false }), ...(vals ? [Renderer.val(' = ' + Fmt.q(tv.z, 'N·m'))] : []), { t: ' along the axle', f: '500 11px ' + Renderer.SANS }], C.tau, { of: f.id, lite: null }); } } }
    const ff = this.vec(A, tip, C.F, { lw: 4, head: 13, alpha: on ? 1 : done ? 0.3 : 0.5 }); const S = this.P3(A); this.circle(S, 3.5, C.F, 'rgba(5,9,14,0.8)', 1);
    this.hit(f.id, { seg: [S, ff ? ff.B : S], r: 9 }); if (lab.sel === f.id) this.circle(S, 7, null, Renderer.C.gold, 2);
    const when = on ? '' : done ? ' (stopped)' : ' (from ' + Fmt.time(f.at) + ')', tipS = ff ? ff.B : S;
    this.vlabel('F' + f.id, tipS, [...Renderer.sym('F', lb.sub, { vec: !vals || (cross && this.vflag(vals)), roman: true }), ...(vals ? [Renderer.val(' = ' + (cross ? this.vt(F, 'N') : Fmt.q(f.F, 'N')))] : []), ...(when ? [{ t: when, f: '500 11px ' + Renderer.SANS }] : [])], '#ffc58a', { of: f.id, lite: Renderer.sym('F', lb.sub, { vec: true, roman: true }) }); }
  platformName3() { const s = this.lab.setup, P = s.platform, at = this.P3({ x: P.R * 0.7, y: -P.R * 0.7, z: 0.95 * P.R }), nm = { disk: 'Disk', ring: 'Ring', rod: 'Rod' }[P.shape];
    this.label(nm + (this.values ? ' ' + Fmt.q(P.M, 'kg') : ''), Renderer.around(at, 18), { key: 'plat', color: '#b9cde0', font: '600 12px ' + Renderer.MONO, anchor: at, of: 'scene', lite: null }); }

  // ================= the ramp, its lanes going back into the page =================
  ramp3() { const lab = this.lab, s = lab.setup, w = lab.world, g = this.g, W = Lab.LANE * SCENES.ramp.lanes, H = w.H, Lc = w.bottom.x, X0 = -0.3, Xw = w.wall, vals = this.values;
    G3.grid(g, (p) => this.cam.P(p), { ext: Math.ceil(Math.max(Xw, H) + 1), step: 0.5, up: 'z', at: 0, alpha: 0.14 });
    const p = (x, y, z) => ({ x, y, z }), F = (pts, n, col) => this.face(pts, n, col, 'rgba(5,9,14,0.55)');
    // the wedge (a prism): back-facing faces are not drawn
    F([p(X0, 0, 0), p(X0, H, 0), p(0, H, 0), p(Lc, 0, 0)], V3.Z, '#2c3e52'); F([p(X0, 0, -W), p(Lc, 0, -W), p(0, H, -W), p(X0, H, -W)], V3.mul(V3.Z, -1), '#2c3e52');
    F([p(0, H, 0), p(Lc, 0, 0), p(Lc, 0, -W), p(0, H, -W)], { x: w.n.x, y: w.n.y, z: 0 }, '#40576f'); F([p(X0, H, 0), p(0, H, 0), p(0, H, -W), p(X0, H, -W)], V3.Y, '#3a4f66');
    F([p(X0, 0, 0), p(X0, 0, -W), p(X0, H, -W), p(X0, H, 0)], V3.mul(V3.X, -1), '#25374a');
    const X1 = w.pit0; this.poly([p(Lc, 0.002, 0), p(X1, 0.002, 0), p(X1, 0.002, -W), p(Lc, 0.002, -W)], '#27384a', 'rgba(5,9,14,0.5)');
    // the sand pit that catches them at the end, with a low board along its far end
    this.poly([p(X1, 0.003, 0), p(Xw, 0.003, 0), p(Xw, 0.003, -W), p(X1, 0.003, -W)], Renderer.C.sand, 'rgba(5,9,14,0.45)');
    Renderer.speckle(g, (u, v) => this.P3(p(X1 + (Xw - X1) * u, 0.004, -W * v)), 160);
    const rim = 0.05; F([p(Xw, 0, 0), p(Xw, rim, 0), p(Xw, rim, -W), p(Xw, 0, -W)], V3.mul(V3.X, -1), '#7a6644'); F([p(Xw, rim, 0), p(Xw + 0.04, rim, 0), p(Xw + 0.04, rim, -W), p(Xw, rim, -W)], V3.Y, '#8f7a52');
    F([p(Xw, 0, 0), p(Xw + 0.04, 0, 0), p(Xw + 0.04, rim, 0), p(Xw, rim, 0)], V3.Z, '#6b5a3c'); F([p(Xw + 0.04, 0, 0), p(Xw + 0.04, 0, -W), p(Xw + 0.04, rim, -W), p(Xw + 0.04, rim, 0)], V3.X, '#6b5a3c');
    { const at = this.P3(p((X1 + Xw) / 2, 0, 0.02)); this.label('sand', Renderer.around({ x: at.x, y: at.y + 4 }, 10), { key: 'sand', color: '#d9c08a', font: '500 12px ' + Renderer.SANS, anchor: at }); }
    for (let k = 1; k < 4; k++) this.seg(p(0, H + 0.002, -k * Lab.LANE), p(Lc, 0.002, -k * Lab.LANE), 'rgba(255,255,255,0.18)', 1);
    for (let k = 0; k < 8; k++) this.seg(p(Lc, 0.004, -k * W / 8), p(Lc, 0.004, -(k + 1) * W / 8), k % 2 ? '#f4f4f4' : '#22272d', 4);
    const T = this.P3(p(0, H, -W / 2)); this.hit('scene', { x: T.x, y: T.y, r: 14, ramp: true });
    // the objects, far first; each one's ω⃗ along its axle (−z when it rolls to the right: clockwise, into the page)
    const list = w.bodies.map((b) => { const c = w.centre(b), C3 = p(c.x, c.y, -(b.lane + 0.5) * Lab.LANE); return { b, C3, S: this.P3(C3) }; }).sort((a, b) => a.S.d - b.S.d);
    for (const o of list) this.roller3(o.b, o.C3); }
  roller3(b, c) { const lab = this.lab, w = lab.world, g = this.g, C = Renderer3D.C3, col = Renderer.colour(b.lane), R = b.R, vals = this.values, lb = lab.labels.get(b.id), sel = lab.sel === b.id;
    // in the sand it sinks in a little as it ploughs to a stop (drawing only), with a heap of sand pushed up in front
    const k = w.sunk(b), sink = k * 0.22 * R; c = { ...c, y: c.y - sink }; const S = this.P3(c);
    // the spin: ω⃗ = −ω ẑ, drawn from the centre; the back half first (it goes behind the object), the shaft on top
    const wv = { x: 0, y: 0, z: -b.w }, showW = lab.show.motion && this.vis3 && b.w > 1e-6 && lab.vis('omega');
    const shade = (x, y) => this.P3({ x: c.x + x, y: c.y + y, z: c.z });
    if (b.kind === 'sphere' || b.kind === 'shell') G3.sphere(g, S.x, S.y, Math.max(4, R * S.s), b.kind === 'shell' ? Renderer.shade(col, 1.25) : col);
    else if (b.kind === 'block') { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const a = b.u < w.D - 1e-12 ? w.th : 0, cx = i * R, cy = j * R; return { x: c.x + cx * Math.cos(a) + cy * Math.sin(a), y: c.y - cx * Math.sin(a) + cy * Math.cos(a), z: c.z }; });
      this.poly(q, 'rgba(190,225,245,0.85)', '#e8f6ff'); }
    else { const ring = this.circle3(c, R, 'xy', 36).map((q) => this.P3(q)); if (b.kind === 'hoop') this.tubeD(ring, Math.max(3, 0.2 * R * S.s), col, { closed: true, R: this.R3 }); else this.surface(ring, col, { alpha: 0.85, rim: 1.4 }); }
    if (b.kind !== 'block') { const a = -b.phi + Math.PI / 2; this.tube([S, shade(R * 0.85 * Math.cos(a), R * 0.85 * Math.sin(a))], 2, '#fff3cf', { plain: true }); }
    if (b.sand) { const hx = R * (0.6 + 0.35 * k), hy = sink + 0.008 + 0.015 * k, x0 = c.x + 0.3 * R, heap = [];
      for (let i = 0; i <= 16; i++) { const t = Math.PI * i / 16; heap.push({ x: x0 + hx * Math.cos(t), y: hy * Math.sin(t), z: c.z + R * 0.6 }); }
      heap.push({ x: x0 - hx, y: -sink - 0.004, z: c.z + R * 0.6 }, { x: x0 + hx, y: -sink - 0.004, z: c.z + R * 0.6 });
      this.poly(heap, Renderer.C.sand, 'rgba(5,9,14,0.35)'); }
    if (sel) this.circle(S, Math.max(4, R * S.s) + 4, null, Renderer.C.gold, 2);
    this.body({ x0: S.x - R * S.s, y0: S.y - R * S.s, x1: S.x + R * S.s, y1: S.y + R * S.s }); this.hit(b.id, { x: S.x, y: S.y, r: Math.max(8, R * S.s + 4) });
    if (showW) { const r = this.vec(c, V3.at(c, wv, lab.k3.w), C.omega, { lw: 2.8, head: 10, glow: sel ? 5 : 0 }); if (r && (sel || w.bodies.length <= 2)) this.vlabel('om' + b.id, r.B, [...Renderer.sym('ω', '', { vec: this.vflag(vals) }), ...(vals ? [Renderer.val(' = ' + this.vt(wv, 'rad/s'))] : [])], C.omega, { of: b.id, lite: Renderer.sym('ω', '', { vec: true }) }); }
    const fin = b.tFinish != null && b.tFinish <= w.t + 1e-9 ? lab.place(b.id) : '';
    this.label(lb.name + (fin ? ' · ' + fin : ''), Renderer.around({ x: S.x, y: S.y - R * S.s - 4 }, 12), { key: 'n' + b.id, color: Renderer.shade(col, 1.5), font: '600 12px ' + Renderer.MONO, anchor: S }); }

  // ================= the beam, with its torques as vectors along the pivot's axis =================
  beam3() { const lab = this.lab, s = lab.setup, w = lab.world, g = this.g, C = Renderer3D.C3, Tk = 0.1, Wd = 0.3, vals = this.values, L = lab.labels, xp = s.pivot, showNow = this.vis3;
    G3.grid(g, (p) => this.cam.P(p), { ext: Math.ceil(w.L / 2 + 1.5), step: 0.5, up: 'z', at: 0, alpha: 0.14 });
    // a box from 8 corners given by its centre line a-b, up vector n and half sizes
    const box = (a, b, n, hu, hz, col) => { const u = V3.unit(V3.sub(b, a)), c = (p, i, j) => V3.add(V3.add(p, V3.mul(n, i * hu)), { x: 0, y: 0, z: j * hz });
      const f = (P0, P1, P2, P3, nrm, k) => this.face([P0, P1, P2, P3], nrm, G3.dark(col, k), 'rgba(5,9,14,0.6)');
      f(c(a, -1, 1), c(b, -1, 1), c(b, 1, 1), c(a, 1, 1), V3.Z, 0); f(c(a, -1, -1), c(a, 1, -1), c(b, 1, -1), c(b, -1, -1), V3.mul(V3.Z, -1), 0.4); f(c(a, 1, -1), c(a, 1, 1), c(b, 1, 1), c(b, 1, -1), n, 0.05);
      f(c(a, -1, -1), c(b, -1, -1), c(b, -1, 1), c(a, -1, 1), V3.mul(n, -1), 0.45); f(c(a, -1, -1), c(a, -1, 1), c(a, 1, 1), c(a, 1, -1), V3.mul(u, -1), 0.25); f(c(b, -1, -1), c(b, 1, -1), c(b, 1, 1), c(b, -1, 1), u, 0.25); };
    // supports: prisms; the beam; the loads
    w.supports.forEach((q) => { const hw = 0.16, top = { x: q.x, y: w.h - Tk / 2 }, pts = (z) => [{ x: q.x - hw, y: 0, z }, { x: q.x + hw, y: 0, z }, { x: top.x, y: top.y, z }];
      const a = pts(Wd / 2), b = pts(-Wd / 2); this.face(a, V3.Z, '#7d91a5', 'rgba(5,9,14,0.6)'); this.face([b[0], b[2], b[1]], V3.mul(V3.Z, -1), '#55687b', 'rgba(5,9,14,0.6)');
      this.face([a[0], a[2], b[2], b[0]], V3.unit({ x: -top.y, y: hw, z: 0 }), '#6a7e92', 'rgba(5,9,14,0.6)'); this.face([a[1], b[1], b[2], a[2]], V3.unit({ x: top.y, y: hw, z: 0 }), '#8fa3b6', 'rgba(5,9,14,0.6)');
      const S = this.P3({ x: q.x, y: w.h / 2, z: 0 }); this.hit(q.id, { x: S.x, y: S.y, r: 14 }); });
    const A = w.pos(0), B = w.pos(w.L), n = { ...V.left(V.unit(V.sub(B, A))), z: 0 }; box({ ...A, z: 0 }, { ...B, z: 0 }, n, Tk / 2, Wd / 2, '#b8935a');
    const mid = this.P3({ ...w.pos(w.L / 2), z: 0 }); this.hit('scene', { x: mid.x, y: mid.y, r: 16, beam: true });
    w.loads.forEach((p, i) => { const side = Math.max(0.16, 0.2 * Math.cbrt(p.m / 10)), base = V.add(w.pos(p.x), V.mul(n, Tk / 2)), u = V.unit(V.sub(B, A)), a = V.add(base, V.mul(u, -side / 2)), b = V.add(base, V.mul(u, side / 2)), col = Renderer.colour(i + 1);
      box({ ...V.add(a, V.mul(n, side / 2)), z: 0 }, { ...V.add(b, V.mul(n, side / 2)), z: 0 }, n, side / 2, Math.min(side, Wd) / 2, col);
      const S = this.P3({ ...V.add(base, V.mul(n, side)), z: 0 }); this.hit(p.id, { x: S.x, y: S.y, r: 14 });
      { const hz = Math.min(side, Wd) / 2, cs = []; for (const q of [a, b]) for (const k of [0, side]) for (const z of [-hz, hz]) cs.push(this.P3({ ...V.add(q, V.mul(n, k)), z }));
        this.body({ x0: Math.min(...cs.map((q) => q.x)), y0: Math.min(...cs.map((q) => q.y)), x1: Math.max(...cs.map((q) => q.x)), y1: Math.max(...cs.map((q) => q.y)) }); } this.label(L.get(p.id).sub + (vals ? ' ' + Fmt.q(p.m, 'kg') : ''), Renderer.around(S, 12), { key: 'm' + p.id, color: Renderer.shade(col, 1.5), font: '600 12px ' + Renderer.MONO, anchor: S }); });
    // P, and every force's torque about it as a vector along z, side by side along the beam; the picked one with the right-hand rule
    const Pp = { ...w.pos(xp), z: Wd / 2 + 0.02 }, PS = this.P3(Pp); this.circle(PS, 6.5, null, Renderer.C.halo, 4); this.circle(PS, 6.5, null, Renderer.C.gold, 2);
    this.label([{ t: 'P', f: 'italic 700 14px ' + Renderer.SERIF }], Renderer.around(PS, 12), { key: 'P', color: Renderer.C.gold, anchor: PS });
    if (!lab.show.forces || !lab.vis('vectors')) return;
    const T = w.torques(xp).filter((f) => V.len(f.F) > 1e-6 && (f.kind !== 'support' && f.kind !== 'floor' || (showNow && lab.vis('supports')))), k = lab.k3.t, ux = V.unit(V.sub(B, A));
    const pickF = T.find((f) => f.id === lab.sel) || null;
    // the forces themselves, on the beam's front face
    const kF = lab.k.F; for (const f of T) { const at = { ...w.pos(f.x), z: Wd / 2 }, d = { x: f.F.x * kF, y: f.F.y * kF, z: 0 }, col = f.kind === 'gravity' ? Renderer.C.gravity : f.kind === 'applied' ? C.F : Renderer.C.normal;
      const a = f.kind === 'support' || f.kind === 'floor' ? V3.sub(at, d) : at, b = f.kind === 'support' || f.kind === 'floor' ? at : V3.add(at, d); this.vec(a, b, col, { lw: 2.6, head: 10, alpha: pickF && pickF !== f ? 0.45 : 1 }); }
    const net = T.reduce((a, f) => a + f.tau, 0), list = lab.show.cross || pickF ? T.filter((f) => Math.abs(f.tau) > 1e-9 && (!pickF || f === pickF)) : [];
    list.forEach((f, i) => { const off = (i - (list.length - 1) / 2) * 0.09, base = { x: Pp.x + ux.x * off, y: Pp.y + ux.y * off, z: Pp.z }, end = V3.at(base, V3.Z, f.tau * k), col = f.kind === 'gravity' ? Renderer.C.gravity : f.kind === 'applied' ? C.F : Renderer.C.normal;
      const r = this.vec(base, end, col, { lw: 2.6, head: 10 }); const nm = w.sub(f, L);
      if (r) this.vlabel('tq' + f.id, r.B, [...Renderer.sym('τ', nm, { vec: this.vflag(vals), roman: true }), ...(vals ? [Renderer.val(' = ' + this.vt({ x: 0, y: 0, z: f.tau }, 'N·m'))] : [])], col);
      if (f === pickF) { // r⃗ from P to where it acts, the curl from r⃗ toward F⃗, the thumb along τ⃗
        const at = { ...w.pos(f.x), z: Wd / 2 + 0.02 }; this.vec(Pp, at, C.r, { lw: 2, head: 9 }); const cr = 0.12, c0 = V3.at(base, V3.Z, f.tau * k * 0.4), e1 = { x: ux.x * Math.sign(f.d || 1), y: ux.y * Math.sign(f.d || 1), z: 0 }, e2 = V3.cross(V3.mul(V3.Z, Math.sign(f.tau)), e1), curl = [];
        for (let j = 0; j <= 22; j++) { const t = j / 22 * 1.6 * Math.PI; curl.push(this.P3(V3.add(c0, V3.add(V3.mul(e1, cr * Math.cos(t)), V3.mul(e2, cr * Math.sin(t)))))); }
        this.tube(curl.slice(0, -2), 2, C.plane, { flat: true }); G3.arrow(this.g, curl[curl.length - 4], curl[curl.length - 1], C.plane, { lw: 2, head: 8, outline: false }); } });
    if (lab.show.cross && !pickF) { const end = V3.at(Pp, V3.Z, net * k), r = Math.abs(net) > 1e-6 ? this.vec({ ...Pp, z: Pp.z + 0.001 }, end, '#e8eef4', { lw: 3.4, head: 12, glow: 6 }) : null;
      this.vlabel('tnet', r ? r.B : { x: PS.x, y: PS.y - 26 }, [{ t: 'Σ', f: '600 14px ' + Renderer.SERIF }, ...Renderer.sym('τ', '', { vec: this.vflag(vals) }), ...(vals ? [Renderer.val(' = ' + this.vt({ x: 0, y: 0, z: Math.abs(net) < 1e-6 ? 0 : net }, 'N·m'))] : [])], '#e8eef4'); } }
}
