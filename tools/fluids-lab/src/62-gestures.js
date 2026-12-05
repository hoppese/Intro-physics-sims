// =====================================================================
// PointerTool -- what a press, a drag and a release do on the canvas.
// A pointer position is { sx, sy, coarse }: canvas pixels (coarse: a finger,
// so everything is easier to hit). A press on a handle (a probe, a block, a
// surface, a pipe section's diamonds, a gauge, a hole, the piston) drags it;
// a press anywhere else selects what is under it (or nothing).
// =====================================================================
class PointerTool {
  constructor(bench) { this.b = bench; this.drag = null; this.hover = null; this.off = { x: 0, y: 0 }; }
  get busy() { return !!this.drag; }
  get cursor() { const h = this.drag || this.hover; if (!h) return 'default'; if (this.drag) return h.axis === 'x' ? 'ew-resize' : h.axis === 'y' ? 'ns-resize' : 'grabbing'; return h.axis === 'x' ? 'ew-resize' : h.axis === 'y' ? 'ns-resize' : 'grab'; }
  // the handle under the pointer, nearest first
  pick(p) { const b = this.b, v = b.view, tol = p.coarse ? 18 : 10; let best = null, bd = Infinity;
    for (const h of b.handles()) { const c = v.toCanvas(h.at); let d = Math.hypot(c.x - p.sx, c.y - p.sy);
      if (h.kind === 'block') { const el = b.model.body(h.id).el, a = v.toCanvas({ x: el.x - el.w / 2, y: h.at.y + el.h / 2 }), z = v.toCanvas({ x: el.x + el.w / 2, y: h.at.y - el.h / 2 }); d = p.sx >= a.x - 3 && p.sx <= z.x + 3 && p.sy >= a.y - 3 && p.sy <= z.y + 3 ? 0 : Infinity; }
      if (h.kind === 'gauge') d = Math.min(d, Math.hypot(c.x - p.sx, c.y - 43 - p.sy) - 6);
      if (h.kind === 'probe') d -= 3;
      if (d <= tol && d < bd) { bd = d; best = h; } }
    return best; }
  // what part a press away from the handles selects
  partAt(p) { const b = this.b, w = b.view.toWorld(p.sx, p.sy), m = b.model, s = b.sub;
    if (b.scene === 'tank') { const v = s.vessels.find((x) => m.inside(x, w) || (x.shape === 'utube' && w.y > -0.05 && Math.abs(w.x - x.x) < 2 * x.w)); return v ? v.id : null; }
    if (b.scene === 'float') return w.x >= 0 && w.x <= s.W && w.y >= 0 && w.y <= s.H ? 'tank' : null;
    if (b.scene === 'flow' && s.kind === 'pipe') { if (w.x < 0 || w.x > m.length) return null; const sh = m.shape(w.x); return Math.abs(w.y - sh.y) <= sh.d / 2 + 8 / b.view.s ? s.pipe.sections[clamp(Math.floor(w.x / s.pipe.L), 0, s.pipe.sections.length - 1)].id : null; }
    if (b.scene === 'flow' && s.kind === 'leak') return w.x >= 0 && w.x <= s.leak.W && w.y >= s.leak.stand ? 'tank' : null;
    if (b.scene === 'flow') return 'roof'; return 'gas'; }
  down(p) { const h = this.pick(p); if (h) { const w = this.b.view.toWorld(p.sx, p.sy); this.drag = h; this.off = { x: w.x - h.at.x, y: w.y - h.at.y }; if (this.b.selId !== h.id) this.b.select(h.id); return true; }
    this.b.select(this.partAt(p)); return false; }
  move(p) { if (!this.drag) { const h = this.pick(p); if ((h && h.id + h.kind) !== (this.hover && this.hover.id + this.hover.kind)) { this.hover = h; this.b.dirty = true; } return; }
    const w = this.b.view.toWorld(p.sx, p.sy), h = this.drag, q = { x: h.axis === 'y' ? h.at.x : w.x - this.off.x, y: h.axis === 'x' ? h.at.y : w.y - this.off.y }; this.b.drag(h, q, false); }
  up(p) { const h = this.drag; if (!h) return; const w = this.b.view.toWorld(p.sx, p.sy), q = { x: h.axis === 'y' ? h.at.x : w.x - this.off.x, y: h.axis === 'x' ? h.at.y : w.y - this.off.y }; this.drag = null; this.b.drag(h, q, true); }
  cancel() { if (!this.drag) return false; const h = this.drag; this.drag = null; this.b.drag(h, h.at, true); return true; }
}
