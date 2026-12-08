// =====================================================================
// Ripple3D -- the ripple tank as a tilted surface: the height of the water
// is the third dimension, so a 2D/3D switch shows the same water as a
// relief (heights drawn far larger than real; the label says how much).
// A perspective camera (yaw, pitch, zoom; drag to orbit, Shift+drag to pan), the surface as
// quads painted far to near, lit from the upper left, nearer quads brighter.
// Sources and P are G3 spheres on posts; labels go through the 2D placer.
// =====================================================================
class Ripple3D {
  static NX = 84; static NY = 62; static ZK = 0.012;   // grid; drawn height per mm of water (m)
  // the camera: world {x, y, z} -> canvas {x, y, d} (d larger = nearer)
  // the camera: world {x, y, z} -> canvas {x, y, d} (d larger = nearer). It turns about the middle of the tank, moved by a
  // Shift+drag (lab.pan3, not part of the set-up). basis(): right / up / toward the viewer as world directions, and the scales.
  basis(lab) { const v = lab.view, c = lab.cam, yaw = c.yaw * Math.PI / 180, pit = clamp(c.pitch, 8, 89) * Math.PI / 180, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
    const D = Math.hypot(Setup.W, Setup.H), s = Math.min((v.w - 30) / D, (v.h - 60) / (D * sp + 0.06)) * c.zoom, F = 2.4, t = lab.pan3 || { x: 0, y: 0, z: 0 };
    return { R: { x: cy, y: -sy, z: 0 }, U: { x: sy * sp, y: cy * sp, z: cp }, E: { x: -sy * cp, y: -cy * cp, z: sp }, s, F, G: Setup.W / 0.9, w: v.w, h: v.h, t }; }
  cam(lab) { const { R, U, E, s, F, G, w, h, t } = this.basis(lab);
    return (p) => { const x = p.x - Setup.W / 2 - t.x, y = p.y - t.y, z = (p.z || 0) - t.z, xr = x * R.x + y * R.y, u = x * U.x + y * U.y + z * U.z, d = x * E.x + y * E.y + z * E.z, k = F / (F - d / G), X = w / 2 + xr * s * k, Y = h / 2 + 6 - u * s * k; return { x: X, y: Y, d, s: s * k }; }; }
  // Shift+drag: the pointer moved from (x0, y0) to (x1, y1). How far to move the middle (lab.pan3) across the screen so the
  // water under the pointer (the level z = 0) stays under it. A sideways move keeps every depth, so the scale there: exact.
  slideBy(lab, x0, y0, x1, y1) { const { R, U, E, s, F, G, h, t } = this.basis(lab), a = -(y0 - h / 2 - 6) / s, den = E.z - U.z * a / (F * G);
    let d = Math.abs(den) > 1e-4 ? -(t.z + U.z * a) / den : 0; if (!(d > -3 * F * G && d < 0.75 * F * G)) d = 0; const k = s * F / (F - d / G), dx = (x1 - x0) / k, dy = (y1 - y0) / k;
    return { x: -R.x * dx + U.x * dy, y: -R.y * dx + U.y * dy, z: -R.z * dx + U.z * dy }; }
  draw(R, lab) { const g = R.g, w = lab.world, P = this.cam(lab), NX = Ripple3D.NX, NY = Ripple3D.NY, key = NX + 'x' + NY;
    if (!w._g3 || w._g3.key !== key) { const A = new Float32Array((NX + 1) * (NY + 1)), B = new Float32Array((NX + 1) * (NY + 1)); for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const x = Setup.W * i / NX, y = -Setup.H / 2 + Setup.H * j / NY; let [p, q] = w.phasor(x, y); if (w.bar && x > w.bar.x) { p *= w.gain; q *= w.gain; } A[j * (NX + 1) + i] = p; B[j * (NX + 1) + i] = q; } w._g3 = { key, A, B }; }
    const G = w._g3, c = Math.cos(w.w * w.t), s = Math.sin(w.w * w.t), n = w.s.plane ? 1 : Math.max(1, w.src.length), zk = Ripple3D.ZK / n, Z = new Float32Array((NX + 1) * (NY + 1)), S = new Array((NX + 1) * (NY + 1));
    for (let k = 0; k < Z.length; k++) Z[k] = clamp((G.A[k] * c + G.B[k] * s), -n * 1.6, n * 1.6);
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i; S[k] = P({ x: Setup.W * i / NX, y: -Setup.H / 2 + Setup.H * j / NY, z: Z[k] * zk }); }
    // the quads, far to near
    const quads = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * (NX + 1) + i; quads.push([k, (S[k].d + S[k + 1].d + S[k + NX + 1].d + S[k + NX + 2].d) / 4]); } quads.sort((a, b) => a[1] - b[1]);
    const dx = Setup.W / NX, dy = Setup.H / NY, L = [-0.45, 0.5, 0.74], ln = Math.hypot(...L), dmin = -Setup.W * 0.8, dmax = Setup.W * 0.8;
    for (const [k] of quads) { const a = S[k], b = S[k + 1], d = S[k + NX + 2], e = S[k + NX + 1], h = (Z[k] + Z[k + 1] + Z[k + NX + 1] + Z[k + NX + 2]) / 4 / n;
      // the normal from the slopes (in drawn units), lit from the upper left
      const zx = ((Z[k + 1] - Z[k]) + (Z[k + NX + 2] - Z[k + NX + 1])) / 2 * zk / dx, zy = ((Z[k + NX + 1] - Z[k]) + (Z[k + NX + 2] - Z[k + 1])) / 2 * zk / dy, nl = Math.hypot(zx, zy, 1), lit = clamp((-zx * L[0] - zy * L[1] + L[2]) / (nl * ln), 0, 1);
      const lum = clamp(0.5 + h * 0.5, 0, 1), near = clamp(((a.d - dmin) / (dmax - dmin)), 0, 1), sh = 0.7 + 0.42 * lit, fog = 0.82 + 0.2 * near;
      g.fillStyle = 'rgb(' + Math.round((18 + lum * 110) * sh * fog) + ',' + Math.round((26 + lum * 185) * sh * fog) + ',' + Math.round((36 + lum * 195) * sh * fog) + ')';
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(d.x, d.y); g.lineTo(e.x, e.y); g.closePath(); g.fill(); g.strokeStyle = g.fillStyle; g.lineWidth = 0.6; g.stroke(); }
    // the rim of the tank
    const rim = [[0, -Setup.H / 2], [Setup.W, -Setup.H / 2], [Setup.W, Setup.H / 2], [0, Setup.H / 2]].map(([x, y]) => P({ x, y, z: 0 })); g.strokeStyle = 'rgba(200,214,228,0.45)'; g.lineWidth = 1.4; g.beginPath(); rim.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke();
    for (let i = 0; i < 4; i++) R.lines.push([rim[i].x, rim[i].y, rim[(i + 1) % 4].x, rim[(i + 1) % 4].y]);
    if (w.bar) { const b = w.bar, top = Setup.H / 2, segs = []; let y = top; for (const sl of w.slits.slice().sort((p, q) => q.y - p.y)) { segs.push([y, sl.y + sl.w / 2]); y = sl.y - sl.w / 2; } segs.push([y, -top]);
      for (const [y0, y1] of segs) { const p = [P({ x: b.x, y: y0, z: 0 }), P({ x: b.x, y: y1, z: 0 }), P({ x: b.x, y: y1, z: 0.045 }), P({ x: b.x, y: y0, z: 0.045 })]; g.fillStyle = 'rgba(90,107,124,0.92)'; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.fill(); g.strokeStyle = 'rgba(5,9,14,0.8)'; g.lineWidth = 1; g.stroke(); } }
    const post = (x, y, col, r, id) => { const base = P({ x, y, z: 0 }), top = P({ x, y, z: 0.05 }); g.strokeStyle = 'rgba(220,230,240,0.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(base.x, base.y); g.lineTo(top.x, top.y); g.stroke(); G3.sphere(g, top.x, top.y, r, col); R.hit(id, { x: top.x, y: top.y, r: r + 6 }); R.body({ x0: top.x - r, y0: top.y - r, x1: top.x + r, y1: top.y + r }); return top; };
    if (!lab.setup.ripple.plane) lab.setup.ripple.sources.forEach((q, i) => { if (!q.on) return; const tp = post(q.x, q.y, '#ffd66b', 6, q.id); R.label('S' + '₁₂₃₄'[i], Renderer.around(tp, 14), { anchor: tp, color: '#ffffff', key: '3S' + q.id }); });
    const Pd = lab.setup.ripple.P, tp = post(Pd.x, Pd.y, '#ff7a9a', 6, 'P'); R.label('P', Renderer.around(tp, 14), { anchor: tp, color: '#ffb3c2', key: '3P' });
    R.label('heights drawn about ' + Math.round(Ripple3D.ZK * 1000 / n) + '× larger', [{ x: R.w - 12, y: R.h - 14, align: 'right' }], { font: '500 11px ' + Renderer.SANS, color: Renderer.C.dim, key: '3h', optional: true });
    R.hint = 'Drag to turn the tank round, Shift+drag to slide it · the 2D view is the same water seen from straight above'; R.hit('tank', { rect: [{ x: 0, y: 0 }, { x: R.w, y: R.h }] }); }
}
