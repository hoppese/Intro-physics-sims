// =====================================================================
// View -- the window onto the bench: metres (y up) to canvas pixels (y down).
// fit(box) frames a piece of the bench in the space left between the top
// edge and the clock and zoom boxes along the bottom; zoom and pan move on
// from there.
// History -- undo / redo, as a stack of set-ups (JSON text).
// =====================================================================
class View {
  static TOP = 34; static BOTTOM = 58; static SIDE = 16;
  constructor() { this.w = 560; this.h = 400; this.base = 100; this.zoom = 1; this.cx = 0; this.cy = 0; this.box = null; }
  get scale() { return this.base * this.zoom; }
  get yc() { return (View.TOP + this.h - View.BOTTOM) / 2; }
  resize(w, h) { if (w === this.w && h === this.h) return false; this.w = w; this.h = h; if (this.box) this.fit(this.box); return true; }
  toCanvas(p) { const s = this.scale; return { x: this.w / 2 + (p.x - this.cx) * s, y: this.yc - (p.y - this.cy) * s }; }
  toWorld(sx, sy) { const s = this.scale; return { x: this.cx + (sx - this.w / 2) / s, y: this.cy - (sy - this.yc) / s }; }
  fit(box) { this.box = box; const aw = this.w - 2 * View.SIDE, ah = this.h - View.TOP - View.BOTTOM;
    this.base = Math.max(5, Math.min(aw / (box.x1 - box.x0), ah / (box.y1 - box.y0))); this.zoom = 1; this.cx = (box.x0 + box.x1) / 2; this.cy = (box.y0 + box.y1) / 2; }
  zoomAt(k, sx, sy) { const p = this.toWorld(sx, sy); this.zoom = Math.max(0.4, Math.min(5, this.zoom * k)); const s = this.scale; this.cx = p.x - (sx - this.w / 2) / s; this.cy = p.y + (sy - this.yc) / s; }
  pan(dx, dy) { const s = this.scale; this.cx -= dx / s; this.cy += dy / s; }
  get percent() { return Math.round(this.zoom * 100) + '%'; }
}

class History {
  constructor(limit) { this.limit = limit || 100; this.past = []; this.future = []; }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  clear() { this.past = []; this.future = []; }
  record(before) { this.future = []; this.past.push(before); if (this.past.length > this.limit) this.past.shift(); }
  undo(now) { if (!this.past.length) return null; this.future.push(now); return this.past.pop(); }
  redo(now) { if (!this.future.length) return null; this.past.push(now); return this.future.pop(); }
}
