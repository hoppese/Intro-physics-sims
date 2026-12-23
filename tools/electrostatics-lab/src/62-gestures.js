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
  // in the 3D view: one gold handle above a charge or P, on a short stem, that lifts it out of the page (or lowers it)
  of3(p) { if (!p || (p.kind !== 'charge' && p.kind !== 'probe')) return []; return [{ key: 'z', at: { x: p.x, y: p.y, z: (p.z || 0) + 0.014 }, stem: p.pos }]; },
};

class PointerTool {
  constructor(bench) { this.b = bench; this.drag = null; this.touches = new Map(); this.pinch = null; }
  get busy() { return !!this.drag || !!this.pinch; }
  get cursor() { const d = this.drag; if (d) return d.kind === 'pan' ? 'grabbing' : 'grabbing'; return this.hover ? 'grab' : 'default'; }
  // what is at screen point (sx, sy): { part, key } (key: a handle, or 'A' / 'B' for the voltmeter's leads)
  // in 3D: the handle, the leads, P and the charges by their projected place (the nearest to the eye wins a tie); anything else by its middle
  hit3(sx, sy, coarse) { const b = this.b, cam = b.cam, sc = b.scene, tol = coarse ? 18 : 11, d = (q) => { const c = cam.project(q); return Math.hypot(c.x - sx, c.y - sy); }, sel = b.selected;
    if (sel) for (const h of Handles.of3(sel)) if (d(h.at) < tol) return { part: sel, key: 'z' };
    const cands = []; const vm = sc.volt; if (vm) { cands.push({ part: vm, key: 'A', q: vm.A }, { part: vm, key: 'B', q: vm.B }); } if (sc.probe) cands.push({ part: sc.probe, q: sc.probe.pos }); for (const c of sc.charges) cands.push({ part: c, q: c.pos });
    let best = null, bd = Infinity; for (const c of cands) { const e = d(c.q); if (e < tol + 3) { const score = e - cam.project(c.q).d * 50; if (score < bd) { bd = score; best = c; } } } if (best) return { part: best.part, key: best.key };
    for (const p of sc.parts) if (!['charge', 'probe', 'volt', 'uniform'].includes(p.kind) && d(p.pos) < (p.isBody ? Math.max(tol * 2, Shape.rmax(p) * cam.s0 * 0.7) : tol * 2)) return { part: p };
    return null; }
  hit(sx, sy, coarse) { if (this.b.is3d) return this.hit3(sx, sy, coarse); const b = this.b, v = b.view, sc = b.scene, tol = coarse ? 18 : 11, P = (q) => v.toCanvas(q), d = (q) => { const c = P(q); return Math.hypot(c.x - sx, c.y - sy); };
    const sel = b.selected; if (sel) for (const h of Handles.of(sel)) if (b.canHandle(sel, h.key) && d(h.at) < tol) return { part: sel, key: h.key };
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
    if (b.is3d) { const cam = (this.cam = b.cam);
      if (h) { b.select(h.part.id); if (b.locked(h.part)) { this.drag = { kind: 'none' }; return; } const at = h.key === 'A' ? h.part.A : h.key === 'B' ? h.part.B : h.part.pos, z0 = at.z || 0, w = cam.onPlane(e.sx, e.sy, z0);
        this.drag = { kind: h.key === 'z' || (e.shift && (h.part.kind === 'charge' || h.part.kind === 'probe' || h.part.kind === 'volt')) ? 'z' : 'part3', part: h.part, key: h.key === 'z' ? null : h.key, z0, sy0: e.sy, off: w ? V.sub(at, w) : { x: 0, y: 0, z: 0 } }; b.beginDrag(); }
      else { this.drag = b.task.lock.has('view') ? { kind: 'none' } : { kind: 'orbit', x: e.sx, y: e.sy }; this.deselect = true; }
      b.dirty = true; return; }
    if (h) { b.select(h.part.id); if (b.locked(h.part)) { this.drag = { kind: 'none' }; return; } const w = b.view.toWorld(e.sx, e.sy), anchor = h.key && h.key.length > 1 ? null : (h.key === 'A' ? h.part.A : h.key === 'B' ? h.part.B : h.part.pos);
      this.drag = { kind: h.key && !['A', 'B'].includes(h.key) ? 'handle' : 'part', part: h.part, key: h.key, off: anchor ? V.sub(anchor, w) : { x: 0, y: 0 } }; b.beginDrag(); }
    else { if (!b.task.lock.has('view')) this.drag = { kind: 'pan', x: e.sx, y: e.sy, was: { cx: b.view.cx, cy: b.view.cy, auto: b.view.auto } }; else this.drag = { kind: 'none' }; this.deselect = true; }
    b.dirty = true; }
  move(e) { const b = this.b, d = this.drag; if (!d) { const h = this.hit(e.sx, e.sy, e.coarse); const id = h ? h.part.id : null; if (id !== b.hoverId) { b.hoverId = id; b.dirty = true; } this.hover = !!h; return; }
    if (Math.hypot(e.sx - this.start.sx, e.sy - this.start.sy) > (e.coarse ? 9 : 3)) this.moved = true; if (!this.moved) return;
    if (d.kind === 'orbit' && e.shift) { b.slide(d.x, d.y, e.sx, e.sy); d.x = e.sx; d.y = e.sy; this.deselect = false; return; }   // (Shift+drag on empty space pans)
    if (d.kind === 'orbit') { const c = b.scene.opts.cam; c.az -= (e.sx - d.x) * 0.4; c.el = Math.max(-89, Math.min(90, c.el + (e.sy - d.y) * 0.4)); d.x = e.sx; d.y = e.sy; b.dirty = true; this.deselect = false; return; }
    if (d.kind === 'part3') { const w = this.cam.onPlane(e.sx, e.sy, d.z0); if (w) b.dragTo(d.part, V.add(w, d.off), d.key); return; }
    if (d.kind === 'z') { const k = this.cam.s0 * (Math.abs(this.cam.u.z) < 0.25 ? 0.25 * Math.sign(this.cam.u.z || 1) : this.cam.u.z), z = b.snapM(d.z0 - (e.sy - d.sy0) / k); b.dragZ(d.part, z, d.key); return; }
    const w = b.view.toWorld(e.sx, e.sy);
    if (d.kind === 'pan') { b.view.panBy(e.sx - d.x, e.sy - d.y); d.x = e.sx; d.y = e.sy; b.dirty = true; this.deselect = false; }
    else if (d.kind === 'part') b.dragTo(d.part, V.add(w, d.off), d.key);
    else if (d.kind === 'handle') b.dragHandle(d.part, d.key, w); }
  up() { const b = this.b, d = this.drag; this.drag = null; if (!d) return; if (['part', 'handle', 'part3', 'z'].includes(d.kind)) b.endDrag(d.part.id); else if ((d.kind === 'pan' || d.kind === 'orbit') && this.deselect && !this.moved) b.select(null); this.deselect = false; b.dirty = true; }
  cancel() { if (!this.drag) return false; const d = this.drag; this.drag = null; if (d.kind === 'pan' && d.was) { Object.assign(this.b.view, d.was); this.b.dirty = true; } if (['part', 'handle', 'part3', 'z'].includes(d.kind) && this.b.dragBefore) { this.b.load(this.b.dragBefore); this.b.dragging = false; this.b.dragBefore = null; this.b.dragAt = null; } return true; }
  leave() { if (this.b.hoverId) { this.b.hoverId = null; this.b.dirty = true; } this.hover = false; }
  reset() { this.cancel(); this.touches.clear(); this.pinch = null; }
  // ---- touch ----
  touchDown(id, e) { this.touches.set(id, e); if (this.touches.size === 2) { this.cancel(); const [a, c] = [...this.touches.values()]; this.pinch = { d: Math.hypot(a.sx - c.sx, a.sy - c.sy), mx: (a.sx + c.sx) / 2, my: (a.sy + c.sy) / 2 }; return; } if (this.touches.size === 1) this.down(e); }
  touchMove(id, e) { if (!this.touches.has(id)) return; this.touches.set(id, e); if (this.pinch && this.touches.size >= 2) { if (this.b.task.lock.has('view')) return; const [a, c] = [...this.touches.values()], dd = Math.hypot(a.sx - c.sx, a.sy - c.sy), mx = (a.sx + c.sx) / 2, my = (a.sy + c.sy) / 2;
      if (this.b.is3d) { this.b.slide(this.pinch.mx, this.pinch.my, mx, my); const c = this.b.scene.opts.cam; if (this.pinch.d > 10) c.zoom = Math.max(Cam.ZMIN, Math.min(Cam.ZMAX, c.zoom * dd / this.pinch.d)); } else { this.b.view.panBy(mx - this.pinch.mx, my - this.pinch.my); if (this.pinch.d > 10) this.b.view.zoomAbout(mx, my, dd / this.pinch.d); } this.pinch = { d: dd, mx, my }; this.b.dirty = true; return; } this.move(e); }
  touchUp(id, e, cancelled) { this.touches.delete(id); if (this.pinch) { if (this.touches.size < 2) this.pinch = null; return; } if (cancelled) this.cancel(); else this.up(e); }
}
