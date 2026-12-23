// =====================================================================
// Handles and PointerTool -- what is under the pointer, and dragging.
// Press on a part selects it; drag moves it (snapped to 0.5 cm with Snap
// on); the gold handles of the selected part resize or turn it (a
// particle's or moving charge's handle points its velocity); press on
// empty bench pans (2D) or turns the camera (3D). In 3D a part moves in
// its own level (parallel to the page) and its gold ↕ handle, or Shift +
// drag, changes its height z. Touch: one finger as the mouse (bigger
// targets), two fingers pinch-zoom and pan.
// =====================================================================
const Handles = {
  // a size handle stands this far (m) outside a coil's wall, so that it never covers the ⊙ or ⊗ of the wire there
  gap(p, b) { return b && !b.is3d && (p.kind === 'sol' || p.kind === 'loop') && Math.abs(p.axis.z) <= 0.98 ? 22 / b.view.scale : 0; },
  // the gold handles of a selected part in the 2D view, in metres: { key, at }
  of(p, b) { if (!p) return []; const c = b ? b.livePos(p) : p.pos, inPage = (u) => Math.hypot(u.x, u.y) > 0.3;
    switch (p.kind) {
      case 'particle': case 'charge': { if (b && b.motion) return []; const u = p.axis; return inPage(u) ? [{ key: 'dir', at: V.add(c, V.mul(V.unit({ x: u.x, y: u.y, z: 0 }), 0.03)) }] : []; }
      case 'seg': return [{ key: 'A', at: p.A }, { key: 'B', at: p.B }];
      case 'wire': return inPage(p.axis) ? [{ key: 'turn', at: V.add(c, V.mul(V.unit({ x: p.axis.x, y: p.axis.y, z: 0 }), 0.03)) }] : [];
      case 'loop': { const u = p.axis, hs = []; if (Math.abs(u.z) > 0.98) hs.push({ key: 'size', at: V.add(c, { x: p.R, y: 0, z: 0 }) }); else { const e = V.unit({ x: -u.y, y: u.x, z: 0 }); hs.push({ key: 'size', at: V.add(c, V.mul(e, p.R + Handles.gap(p, b))) }); if (inPage(u)) hs.push({ key: 'turn', at: V.add(c, V.mul(V.unit({ x: u.x, y: u.y, z: 0 }), p.R + 0.015)) }); } return hs; }
      case 'sol': case 'magnet': { const u = p.axis; if (p.kind === 'magnet' && p.shape === 'dipole') return inPage(u) ? [{ key: 'turn', at: V.add(c, V.mul(V.unit({ x: u.x, y: u.y, z: 0 }), 0.022)) }] : [];
        if (!inPage(u)) return [{ key: 'size', at: V.add(c, { x: p.R, y: 0, z: 0 }) }]; const a = V.unit({ x: u.x, y: u.y, z: 0 }), e = { x: -a.y, y: a.x, z: 0 }, hl = p.L / 2 * Math.hypot(u.x, u.y);
        return [{ key: 'len', at: V.add(c, V.mul(a, hl)) }, { key: 'size', at: V.add(V.add(c, V.mul(a, -hl * 0.5)), V.mul(e, p.R + Handles.gap(p, b))) }, { key: 'turn', at: V.add(c, V.mul(a, hl + 0.018)) }]; }
      case 'amp': { const F = Ampere.frame(p); if (Math.abs(F.n.z) < 0.98) return []; return p.shape === 'rect' ? [{ key: 'size', at: F.corners[1] }] : [{ key: 'size', at: V.add(c, V.mul(F.e1, p.R)) }]; }
      case 'uniform': case 'efield': return p.region ? [{ key: 'size', at: { x: p.x + p.w / 2, y: p.y + p.h / 2, z: 0 } }] : [];
      default: return []; } },
  // in the 3D view: one gold handle above a part on a short stem: it lifts the part out of the page (or lowers it)
  of3(p, b) { if (!p || !['probe', 'particle', 'charge', 'wire', 'loop', 'sol', 'magnet', 'amp', 'seg'].includes(p.kind) || (b && b.motion && p.kind === 'particle')) return []; const c = b ? b.livePos(p) : p.pos; return [{ key: 'z', at: { x: c.x, y: c.y, z: c.z + 0.016 }, stem: c }]; },
};

class PointerTool {
  constructor(bench) { this.b = bench; this.drag = null; this.touches = new Map(); this.pinch = null; }
  get busy() { return !!this.drag || !!this.pinch; }
  get cursor() { return this.drag ? 'grabbing' : this.hover ? 'grab' : 'default'; }
  // distance from screen point s to the polyline of world points pts, through the projector P
  static polyDist(P, pts, s) { let best = Infinity; for (let i = 0; i + 1 < pts.length; i++) { const a = P(pts[i]), c = P(pts[i + 1]); best = Math.min(best, V.toSeg2(s, a, c)); } return best; }
  // what is at screen point (sx, sy): { part, key }
  hit(sx, sy, coarse) { const b = this.b, sc = b.scene, is3 = b.is3d, cam = is3 ? b.cam : null, P = is3 ? (q) => cam.project(q) : (q) => b.view.toCanvas(q), tol = coarse ? 18 : 11, s = { x: sx, y: sy }, d = (q) => { const c = P(q); return Math.hypot(c.x - sx, c.y - sy); }, sel = b.selected;
    for (const k of b.badgeBoxes) if (sx >= k.x0 && sx <= k.x1 && sy >= k.y0 && sy <= k.y1 && sc.get(k.id)) return { part: sc.get(k.id), key: 'badge' };   // (a field's label in the corner)
    if (sel) for (const h of is3 ? Handles.of3(sel, b) : Handles.of(sel, b)) if (d(h.at) < tol) return { part: sel, key: h.key };
    // point things first (the nearest to the eye wins a tie in 3D)
    let best = null, bd = Infinity; for (const p of sc.parts) { if (!['probe', 'particle', 'charge'].includes(p.kind)) continue; const q = b.livePos(p), e = d(q); if (e < tol + 3) { const score = e - (is3 ? cam.project(q).d * 50 : 0); if (score < bd) { bd = score; best = p; } } } if (best) return { part: best };
    for (const p of sc.ofKind('seg')) { if (d(p.A) < tol) return { part: p, key: 'A' }; if (d(p.B) < tol) return { part: p, key: 'B' }; if (PointerTool.polyDist(P, [p.A, p.B], s) < tol * 0.8) return { part: p }; }
    for (const p of sc.ofKind('wire')) { const u = p.axis, R = 2; if (!is3 && Math.abs(u.z) > 0.98) { const t = ((b.scene.opts.sliceZ || 0) - p.z) / u.z; if (d(V.at(p.pos, u, t)) < tol + 2) return { part: p }; continue; }
      if (PointerTool.polyDist(P, [V.at(p.pos, u, -R), V.at(p.pos, u, R)], s) < tol * 0.8) return { part: p }; }
    for (const p of sc.ofKind('magnet')) { if (d(p.pos) < Math.max(tol, (p.shape === 'bar' ? p.L / 2 : 0.004) * (is3 ? cam.s0 : b.view.scale) * 0.8)) return { part: p };
      if (p.shape === 'bar' && !is3) { const w = b.view.toWorld(sx, sy), r = V.sub(w, p.pos), u = p.axis, al = r.x * u.x + r.y * u.y, pe = Math.abs(-r.x * u.y + r.y * u.x) / Math.max(0.05, Math.hypot(u.x, u.y)); if (Math.abs(al) < p.L / 2 * Math.hypot(u.x, u.y) + 0.003 && pe < p.R + 0.003) return { part: p }; } }
    for (const p of sc.ofKind('sol')) { if (!is3) { const w = b.view.toWorld(sx, sy), r = V.sub(w, p.pos), u = p.axis, h = Math.hypot(u.x, u.y); if (h > 0.3) { const a = { x: u.x / h, y: u.y / h }, al = r.x * a.x + r.y * a.y, pe = Math.abs(-r.x * a.y + r.y * a.x); if (Math.abs(al) < p.L / 2 * h && pe < p.R + 0.004) return { part: p }; } else if (V.len({ x: r.x, y: r.y }) < p.R + 0.004) return { part: p }; }
      else { const u = p.axis; if (PointerTool.polyDist(P, [V.at(p.pos, u, -p.L / 2), V.at(p.pos, u, p.L / 2)], s) < Math.max(tol, p.R * cam.s0)) return { part: p }; } }
    for (const p of sc.ofKind('loop')) { const pts = p.ring(64); pts.push(pts[0]); if (PointerTool.polyDist(P, pts, s) < tol || d(p.pos) < tol) return { part: p }; }
    const A = sc.amp; if (A) { const F = Ampere.frame(A), pts = []; for (let i = 0; i <= 64; i++) pts.push(F.at(i / 64).p); if (PointerTool.polyDist(P, pts, s) < tol * 0.8) return { part: A }; }
    for (const p of [...sc.ofKind('uniform'), ...sc.ofKind('efield')]) { if (!p.region) continue; const z = b.scene.opts.sliceZ || 0, k = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j]) => ({ x: p.x + i * p.w / 2, y: p.y + j * p.h / 2, z })); if (PointerTool.polyDist(P, k, s) < tol * 0.7) return { part: p }; }
    return null; }
  down(e) { const b = this.b, h = this.hit(e.sx, e.sy, e.coarse); this.moved = false; this.start = e; if (h && h.key === 'badge') { b.select(h.part.id); this.drag = { kind: 'none' }; b.dirty = true; return; }
    if (b.is3d) { const cam = (this.cam = b.cam);
      if (h) { b.select(h.part.id); const at = h.key === 'A' ? h.part.A : h.key === 'B' ? h.part.B : b.livePos(h.part), z0 = at.z || 0, w = cam.onPlane(e.sx, e.sy, z0);
        const zMode = h.key === 'z' || (e.shift && Handles.of3(h.part, b).length); if (h.part.kind === 'particle' && b.motion) { this.drag = { kind: 'none' }; return; }
        this.drag = { kind: zMode ? 'z' : 'part3', part: h.part, key: h.key === 'z' ? null : h.key, z0, sy0: e.sy, off: w ? V.sub(at, w) : V.zero() }; b.beginDrag(); }
      else { this.drag = b.task.lock.has('view') ? { kind: 'none' } : { kind: 'orbit', x: e.sx, y: e.sy }; this.deselect = true; }
      b.dirty = true; return; }
    if (h) { b.select(h.part.id); if (h.part.kind === 'particle' && b.motion) { this.drag = { kind: 'none' }; return; } const w = b.view.toWorld(e.sx, e.sy), isHandle = h.key && !['A', 'B'].includes(h.key), anchor = isHandle ? null : (h.key === 'A' ? h.part.A : h.key === 'B' ? h.part.B : h.part.kind === 'seg' ? h.part.pos : h.part.pos);
      this.drag = { kind: isHandle ? 'handle' : 'part', part: h.part, key: h.key, off: anchor ? V.sub(anchor, w) : V.zero() }; b.beginDrag(); }
    else { this.drag = b.task.lock.has('view') ? { kind: 'none' } : { kind: 'pan', x: e.sx, y: e.sy }; this.deselect = true; }
    b.dirty = true; }
  move(e) { const b = this.b, d = this.drag; if (!d) { const h = this.hit(e.sx, e.sy, e.coarse); const id = h ? h.part.id : null; if (id !== b.hoverId) { b.hoverId = id; b.dirty = true; } this.hover = !!h; return; }
    if (Math.hypot(e.sx - this.start.sx, e.sy - this.start.sy) > (e.coarse ? 9 : 3)) this.moved = true; if (!this.moved) return;
    if (d.kind === 'orbit' && e.shift) { b.slide(d.x, d.y, e.sx, e.sy); d.x = e.sx; d.y = e.sy; this.deselect = false; return; }   // (Shift+drag on empty space pans)
    if (d.kind === 'orbit') { const c = b.scene.opts.cam; c.az -= (e.sx - d.x) * 0.4; c.el = clamp(c.el + (e.sy - d.y) * 0.4, -89, 90); d.x = e.sx; d.y = e.sy; b.dirty = true; this.deselect = false; return; }
    // (in 3D a part stays under the canvas and over the floor that is drawn: near the horizon the pointer's point on the plane runs off to
    // metres away, and a part flung there was lost from the 3D view; found 2026-12-07)
    if (d.kind === 'part3') { const cm = this.cam, w = cm.onPlane(clamp(e.sx, 6, cm.w - 6), clamp(e.sy, 6, cm.h - 6), d.z0), v = b.view.visible; if (w) { const t = V.add(w, d.off); b.dragTo(d.part, { x: clamp(t.x, v.x0, v.x1), y: clamp(t.y, v.y0, v.y1), z: t.z }, d.key); } return; }
    if (d.kind === 'z') { const k = this.cam.s0 * (Math.abs(this.cam.u.z) < 0.25 ? 0.25 * Math.sign(this.cam.u.z || 1) : this.cam.u.z), v = b.view.visible, H = Math.max(v.x1 - v.x0, v.y1 - v.y0) / 2; b.dragZ(d.part, clamp(d.z0 - (e.sy - d.sy0) / k, -H, H)); return; }
    const w = b.view.toWorld(e.sx, e.sy);
    if (d.kind === 'pan') { b.view.panBy(e.sx - d.x, e.sy - d.y); d.x = e.sx; d.y = e.sy; b.dirty = true; this.deselect = false; }
    else if (d.kind === 'part') b.dragTo(d.part, V.add(w, d.off), d.key);
    else if (d.kind === 'handle') b.dragHandle(d.part, d.key, w); }
  up() { const b = this.b, d = this.drag; this.drag = null; if (!d) return; if (['part', 'handle', 'part3', 'z'].includes(d.kind)) b.endDrag(d.part.id); else if ((d.kind === 'pan' || d.kind === 'orbit') && this.deselect && !this.moved) b.select(null); this.deselect = false; b.dirty = true; }
  cancel() { if (!this.drag) return false; const d = this.drag; this.drag = null; if (['part', 'handle', 'part3', 'z'].includes(d.kind) && this.b.dragBefore) { this.b.load(this.b.dragBefore); this.b.dragging = false; this.b.dragBefore = null; } return true; }
  leave() { if (this.b.hoverId) { this.b.hoverId = null; this.b.dirty = true; } this.hover = false; }
  reset() { this.cancel(); this.touches.clear(); this.pinch = null; }
  touchDown(id, e) { this.touches.set(id, e); if (this.touches.size === 2) { this.cancel(); const [a, c] = [...this.touches.values()]; this.pinch = { d: Math.hypot(a.sx - c.sx, a.sy - c.sy), mx: (a.sx + c.sx) / 2, my: (a.sy + c.sy) / 2 }; return; } if (this.touches.size === 1) this.down(e); }
  touchMove(id, e) { if (!this.touches.has(id)) return; this.touches.set(id, e); if (this.pinch && this.touches.size >= 2) { if (this.b.task.lock.has('view')) return; const [a, c] = [...this.touches.values()], dd = Math.hypot(a.sx - c.sx, a.sy - c.sy), mx = (a.sx + c.sx) / 2, my = (a.sy + c.sy) / 2;
      if (this.b.is3d) { this.b.slide(this.pinch.mx, this.pinch.my, mx, my); const cc = this.b.scene.opts.cam; if (this.pinch.d > 10) cc.zoom = clamp(cc.zoom * dd / this.pinch.d, Cam.ZMIN, Cam.ZMAX); } else { this.b.view.panBy(mx - this.pinch.mx, my - this.pinch.my); if (this.pinch.d > 10) this.b.view.zoomAbout(mx, my, dd / this.pinch.d); } this.pinch = { d: dd, mx, my }; this.b.dirty = true; return; } this.move(e); }
  touchUp(id, e, cancelled) { this.touches.delete(id); if (this.pinch) { if (this.touches.size < 2) this.pinch = null; return; } if (cancelled) this.cancel(); else this.up(e); }
}
