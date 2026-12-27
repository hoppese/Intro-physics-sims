// =====================================================================
// Pointer -- what a press, a drag and a release on the canvas mean. It reads
// what the Renderer last drew (its hits and handles, in canvas pixels) and
// calls the Lab. A point is { x, y } in canvas pixels; `coarse` for touch.
//   press a gold handle and drag   aim a force (its tip), move where it pushes (its tail),
//                                  tilt the ramp, move the point torques are taken about
//   press a weight, load, support or force and drag    move it
//   press anything else            pick it (the platform, the ramp or the beam: its own settings)
//   press empty bench and drag     pan the view
// In the 3D view a press picks, and any drag orbits the camera (parts are moved in 2D or by typing); a Shift+drag
// slides the view across the screen instead (`shift` is read on every move, as Circular Motion does).
// Moving anything puts the clock back to zero; one drag is one undo step.
// =====================================================================
class Pointer {
  constructor(lab, renderer, renderer3) { this.lab = lab; this.r2 = renderer; this.r3 = renderer3 || renderer; this.drag = null; }
  get r() { return this.lab.is3d ? this.r3 : this.r2; }
  // the gold handle under p, then the topmost thing drawn under p
  find(p, coarse) { const R = this.r, tol = coarse ? 16 : 9;
    const h = (R.handles || []).slice().reverse().find((q) => Math.hypot(q.x - p.x, q.y - p.y) <= tol + 2); if (h) return { id: h.id, role: h.role, handle: true };
    const near = (q) => { if (q.seg) return V.toSeg(p, q.seg[0], q.seg[1]) <= q.r + (coarse ? 6 : 0); if (q.ring) return Math.abs(Math.hypot(q.x - p.x, q.y - p.y) - q.ring) <= 8 + (coarse ? 6 : 0); return Math.hypot(q.x - p.x, q.y - p.y) <= q.r + (coarse ? 6 : 0); };
    const hits = (R.hits || []).slice().reverse(), parts = hits.filter((q) => q.id !== 'scene'), it = parts.find(near) || hits.find(near); return it ? { id: it.id, role: it.id === 'pivot' ? 'pivot' : 'move' } : null; }
  // what dragging a thing (not by a handle) does
  roleOf(id) { const p = Setup.part(this.lab.setup, id); if (id === 'pivot') return 'pivot'; if (!p) return null;
    if (p.kind === 'weight' || p.kind === 'support') return 'move'; if (p.kind === 'force') return 'tail'; return null; }
  // is there something here that a drag moves? (08-touch-scroll.js: a finger anywhere else scrolls the page; in 3D it turns the view)
  grabs(p) { const lab = this.lab; if (lab.is3d) return lab.locks.has('view') ? false : lab.task ? 'side' : true; const f = this.find(p, true); return !!f && (!!f.handle || (!!this.roleOf(f.id) && lab.canDrag(f.id))); }
  // on a narrow canvas (a phone) labels show in full only for what is picked: a second tap on the picked thing puts them away again
  down(p, coarse) { const lab = this.lab, f = this.find(p, coarse), again = !!(f && !f.handle && this.r.compact && lab.sel && (f.id === lab.sel));
    if (lab.is3d) { if (again) lab.select(null); else if (f && f.id !== 'scene' && f.id !== 'pivot') lab.select(f.id); else if (f && f.id === 'scene') lab.select('scene'); else lab.select(null); this.drag = { orbit: true, start: p, last: p, moved: false }; return; }
    if (f && f.handle) { this.drag = { id: f.id, role: f.role, start: p, moved: false }; if (f.id !== 'pivot' && f.id !== 'scene') lab.select(f.id); return; }
    if (f && f.id !== 'scene') { const role = this.roleOf(f.id); if (f.id !== 'pivot') lab.select(f.id); this.drag = { id: f.id, role: role && lab.canDrag(f.id) ? role : null, start: p, moved: false, pan: !role, again }; if (this.drag.pan) this.drag.last = p; return; }
    if (f) lab.select('scene'); else lab.select(null);
    this.drag = { pan: true, start: p, last: p, moved: false, again }; }
  move(p, shift) { const d = this.drag, lab = this.lab; if (!d) return false; if (!d.moved && Math.hypot(p.x - d.start.x, p.y - d.start.y) < 3) return false;
    if (d.orbit) { if (lab.locks.has('view')) return false; d.moved = true; if (shift) lab.slide(d.last.x, d.last.y, p.x, p.y); else lab.cam.orbit(p.x - d.last.x, p.y - d.last.y); d.last = p; lab.bump(); return true; }
    if (d.pan) { if (lab.locks.has('view')) return false; d.moved = true; lab.view.pan(p.x - d.last.x, p.y - d.last.y); d.last = p; lab.bump(); return true; }
    if (!d.role) return false; if (!d.moved) lab.beginDrag(); d.moved = true; lab.dragTo(d.id, d.role, lab.view.toWorld(p.x, p.y)); return true; }
  up() { const d = this.drag; this.drag = null; if (d && d.moved && !d.pan) this.lab.endDrag(); if (d && d.again && !d.moved) this.lab.select(null); return !!d; }
  get busy() { return !!this.drag; }
  cursor(p) { if (this.drag) return 'grabbing'; const f = this.find(p); if (this.lab.is3d) return f ? 'pointer' : 'grab'; if (!f) return 'grab'; if (f.handle || (this.roleOf(f.id) && this.lab.canDrag(f.id))) return 'move'; return 'pointer'; }
}
