// =====================================================================
// Pointer -- what a press, a drag and a release on the canvas mean. It reads
// what the Renderer last drew (its hits and handles, in canvas pixels) and
// calls the Lab. A point is { x, y } in canvas pixels; `coarse` for touch.
//   a mass or bob        drag it out and let go: it swings from there (the clock starts at 0)
//   the hand             shake the end of the string (the clock runs while you do)
//   the pink dot, P, a source, the barrier, the screen line, the ruler's ends or body   move it
//   anything else        pick it (its card opens in the panel)
// In the ripple tank's 3D view any drag turns the tank round.
// One drag is one undo step.
// =====================================================================
class Pointer {
  constructor(lab, renderer) { this.lab = lab; this.r = renderer; this.drag = null; }
  find(p, coarse) { const R = this.r, tol = coarse ? 10 : 3;
    const near = (q) => { if (q.seg) return V.len(V.sub(p, Pointer.foot(p, q.seg[0], q.seg[1]))) <= (q.r || 8) + tol; if (q.rect) return p.x >= Math.min(q.rect[0].x, q.rect[1].x) && p.x <= Math.max(q.rect[0].x, q.rect[1].x) && p.y >= Math.min(q.rect[0].y, q.rect[1].y) && p.y <= Math.max(q.rect[0].y, q.rect[1].y); return Math.hypot(q.x - p.x, q.y - p.y) <= (q.r || 8) + tol; };
    const hs = (R.handles || []).filter(near); if (hs.length) { hs.sort((a, b) => (a.seg ? 1 : 0) - (b.seg ? 1 : 0) || Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)); const h = hs[0]; return { id: h.id, role: h.role, handle: true }; }
    const it = (R.hits || []).slice().reverse().find(near); return it ? { id: it.id } : null; }
  static foot(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1) : 0; return { x: a.x + t * dx, y: a.y + t * dy }; }
  canDrag(f) { const lab = this.lab; if (!f || !f.handle) return false; const id = f.id, role = f.role;
    if (role.startsWith('ruler')) return !lab.locked('tools'); if (role === 'mass') return lab.canEdit(id, lab.setup.osc.parts.find((q) => q.id === id).kind === 'pendulum' ? 'th0' : 'x0') && !lab.locked('amplitude');
    if (role === 'hand') return !lab.locked('hand'); if (role === 'marker') return !lab.locks.has('marker') && !lab.locked('all'); if (role === 'detector') return lab.canEdit('P', lab.setup.ripple.arc ? 'th' : 'x'); if (role === 'arcR') return lab.canEdit('screen', 'R');
    if (role === 'source') return lab.canEdit(id, 'x'); if (role === 'barrier') return lab.canEdit('barrier', 'x'); if (role === 'screen') return !lab.locks.has('screen') && !lab.locked('all'); return false; }
  down(p, coarse) { const lab = this.lab, f = this.find(p, coarse);
    if (lab.is3d) { if (f && f.id !== 'tank') lab.select(f.id); this.drag = { orbit: true, last: p, start: p, moved: false }; return; }
    if (f && f.handle && this.canDrag(f)) { if (!f.role.startsWith('ruler')) lab.select(f.id); this.drag = { id: f.id, role: f.role, start: p, moved: false }; if (f.role === 'ruler') lab.dragGrab = lab.view.toWorld(p.x, p.y);
      if (f.role === 'hand') { lab.beginDrag(); this.drag.moved = true; lab.dragTo('left', 'hand', lab.view.toWorld(p.x, p.y)); } return; }
    if (f && !f.id.startsWith('ruler')) lab.select(f.id === 'tank' && lab.scene === 'ripple' ? 'tank' : f.id); else if (!f) lab.select(null); this.drag = { none: true, start: p }; }
  move(p, shift) { const d = this.drag, lab = this.lab; if (!d || d.none) return false; if (!d.moved && Math.hypot(p.x - d.start.x, p.y - d.start.y) < 3) return false;
    if (d.orbit && shift) { if (lab.locked('view')) return false; d.moved = true; lab.slide(new Ripple3D().slideBy(lab, d.last.x, d.last.y, p.x, p.y)); d.last = p; return true; }   // (Shift+drag pans)
    if (d.orbit) { if (lab.locked('view')) return false; d.moved = true; lab.cam.yaw += (p.x - d.last.x) * 0.4; lab.cam.pitch = clamp(lab.cam.pitch - (p.y - d.last.y) * 0.3, 8, 89); d.last = p; lab.bump(); return true; }
    if (!d.moved && !d.role.startsWith('ruler')) lab.beginDrag(); d.moved = true; lab.dragTo(d.id, d.role, lab.view.toWorld(p.x, p.y)); return true; }
  up() { const d = this.drag, lab = this.lab; this.drag = null; if (!d || d.none || d.orbit) return !!d;
    if (d.role === 'hand') { lab.releaseHand(); lab.endDrag(); return true; }
    if (d.moved && !d.role.startsWith('ruler')) lab.endDrag();
    // let go of a mass: it swings from there
    if (d.role === 'mass' && d.moved) { lab.reset(); lab.play(); } return true; }
  get busy() { return !!this.drag && !this.drag.none; }
  cursor(p) { if (this.drag && !this.drag.none) return 'grabbing'; const f = this.find(p); if (this.lab.is3d) return f ? 'pointer' : 'grab'; if (f && f.handle && this.canDrag(f)) return f.role === 'screen' || f.role === 'barrier' ? 'ew-resize' : f.role === 'arcR' ? 'nesw-resize' : 'grab'; return f ? 'pointer' : 'default'; }
}
