// =====================================================================
// Handles and PointerTool -- what is under the pointer, and dragging.
// Press on a part selects it; drag moves it (snapped to 0.5 cm with Snap
// on); the gold handles of the selected part resize or turn it; press on
// empty bench pans. Touch: one finger as the mouse (bigger targets), two
// fingers pinch-zoom and pan.
// =====================================================================
const Handles = {
  // the gold handles of a selected part, in metres: { key, at }
  of(p) { if (!p) return [];
    if (p.kind === 'rod') { const [a, b] = p.ends; return [{ key: 'a', at: a }, { key: 'b', at: b }]; }
    if (p.kind === 'ring') return [{ key: 'size', at: p.pierce[0] }, { key: 'axis', at: V.add(p.pos, V.polar(p.ang, p.R + 0.015)) }];
    if (p.kind === 'plates') { const q = p.plates[0], end = V.add(q.c, V.mul(q.u, p.L / 2)); const hs = [{ key: 'end', at: end }]; if (p.n === 2) hs.push({ key: 'gap', at: V.sub(p.plates[1].c, V.mul(q.u, p.L / 2)) });
      hs.push({ key: 'turn', at: V.add(p.pos, V.polar(p.ang, (p.n === 2 ? p.d / 2 : 0) + 0.02)) }); return hs; }
    if (p.isBody) { const th = 0, r = Shape.r(p, th); return [{ key: 'size', at: { x: p.x + r, y: p.y } }]; }
    return []; },
};

class PointerTool {
  constructor(bench) { this.b = bench; this.drag = null; this.touches = new Map(); this.pinch = null; }
  get busy() { return !!this.drag || !!this.pinch; }
  get cursor() { const d = this.drag; if (d) return d.kind === 'pan' ? 'grabbing' : 'grabbing'; return this.hover ? 'grab' : 'default'; }
  // what is at screen point (sx, sy): { part, key } (key: a handle, or 'A' / 'B' for the voltmeter's leads)
  hit(sx, sy, coarse) { const b = this.b, v = b.view, sc = b.scene, tol = coarse ? 18 : 11, P = (q) => v.toCanvas(q), d = (q) => { const c = P(q); return Math.hypot(c.x - sx, c.y - sy); };
    const sel = b.selected; if (sel) for (const h of Handles.of(sel)) if (d(h.at) < tol) return { part: sel, key: h.key };
    const vm = sc.volt; if (vm) { if (d(vm.A) < tol) return { part: vm, key: 'A' }; if (d(vm.B) < tol) return { part: vm, key: 'B' }; }
    if (sc.probe && d(sc.probe) < tol + 2) return { part: sc.probe };
    let best = null, bd = tol + 3; for (const c of sc.charges) { const e = d(c); if (e < bd) { bd = e; best = c; } } if (best) return { part: best };
    const w = v.toWorld(sx, sy), px = v.px;
    for (const r of sc.ofKind('rod')) { const [a, e] = r.ends; if (V.toSeg(w, a, e) < tol * px * 0.7) return { part: r }; }
    for (const g of sc.ofKind('ring')) { if (g.pierce.some((q) => d(q) < tol) || V.toSeg(w, g.pierce[0], g.pierce[1]) < 5 * px) return { part: g }; }
    for (const pl of sc.ofKind('plates')) for (const q of pl.plates) { const u = V.mul(q.u, pl.L / 2); if (V.toSeg(w, V.add(q.c, u), V.sub(q.c, u)) < tol * px * 0.7) return { part: pl }; }
    for (const g of sc.ofKind('gauss')) { const th = Math.atan2(w.y - g.y, w.x - g.x), r = Shape.r(g, th); if (Math.abs(V.dist(w, g) - r) < tol * px * 0.8) return { part: g }; }
    for (const kind of ['conductor', 'insulator']) for (const body of sc.ofKind(kind).slice().reverse()) if (Shape.region(body, w.x, w.y) === 'material') return { part: body };
    return null; }
  down(e) { const b = this.b, h = this.hit(e.sx, e.sy, e.coarse); this.moved = false; this.start = e;
    if (h) { b.select(h.part.id); if (b.locked(h.part)) { this.drag = { kind: 'none' }; return; } const w = b.view.toWorld(e.sx, e.sy), anchor = h.key && h.key.length > 1 ? null : (h.key === 'A' ? h.part.A : h.key === 'B' ? h.part.B : h.part.pos);
      this.drag = { kind: h.key && !['A', 'B'].includes(h.key) ? 'handle' : 'part', part: h.part, key: h.key, off: anchor ? V.sub(anchor, w) : { x: 0, y: 0 } }; b.beginDrag(); }
    else { if (!b.task.lock.has('view')) this.drag = { kind: 'pan', x: e.sx, y: e.sy }; else this.drag = { kind: 'none' }; this.deselect = true; }
    b.dirty = true; }
  move(e) { const b = this.b, d = this.drag; if (!d) { const h = this.hit(e.sx, e.sy, e.coarse); const id = h ? h.part.id : null; if (id !== b.hoverId) { b.hoverId = id; b.dirty = true; } this.hover = !!h; return; }
    if (Math.hypot(e.sx - this.start.sx, e.sy - this.start.sy) > (e.coarse ? 9 : 3)) this.moved = true; if (!this.moved) return;
    const w = b.view.toWorld(e.sx, e.sy);
    if (d.kind === 'pan') { b.view.panBy(e.sx - d.x, e.sy - d.y); d.x = e.sx; d.y = e.sy; b.dirty = true; this.deselect = false; }
    else if (d.kind === 'part') b.dragTo(d.part, V.add(w, d.off), d.key);
    else if (d.kind === 'handle') b.dragHandle(d.part, d.key, w); }
  up() { const b = this.b, d = this.drag; this.drag = null; if (!d) return; if (d.kind === 'part' || d.kind === 'handle') b.endDrag(d.part.id); else if (d.kind === 'pan' && this.deselect && !this.moved) b.select(null); this.deselect = false; b.dirty = true; }
  cancel() { if (!this.drag) return false; const d = this.drag; this.drag = null; if ((d.kind === 'part' || d.kind === 'handle') && this.b.dragBefore) { this.b.load(this.b.dragBefore); this.b.dragging = false; this.b.dragBefore = null; } return true; }
  leave() { if (this.b.hoverId) { this.b.hoverId = null; this.b.dirty = true; } this.hover = false; }
  reset() { this.cancel(); this.touches.clear(); this.pinch = null; }
  // ---- touch ----
  touchDown(id, e) { this.touches.set(id, e); if (this.touches.size === 2) { this.cancel(); const [a, c] = [...this.touches.values()]; this.pinch = { d: Math.hypot(a.sx - c.sx, a.sy - c.sy), mx: (a.sx + c.sx) / 2, my: (a.sy + c.sy) / 2 }; return; } if (this.touches.size === 1) this.down(e); }
  touchMove(id, e) { if (!this.touches.has(id)) return; this.touches.set(id, e); if (this.pinch && this.touches.size >= 2) { if (this.b.task.lock.has('view')) return; const [a, c] = [...this.touches.values()], dd = Math.hypot(a.sx - c.sx, a.sy - c.sy), mx = (a.sx + c.sx) / 2, my = (a.sy + c.sy) / 2;
      this.b.view.panBy(mx - this.pinch.mx, my - this.pinch.my); if (this.pinch.d > 10) this.b.view.zoomAbout(mx, my, dd / this.pinch.d); this.pinch = { d: dd, mx, my }; this.b.dirty = true; return; } this.move(e); }
  touchUp(id, e, cancelled) { this.touches.delete(id); if (this.pinch) { if (this.touches.size < 2) this.pinch = null; return; } if (cancelled) this.cancel(); else this.up(e); }
}
