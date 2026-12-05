// =====================================================================
// View -- metres (y up) to canvas pixels (y down). fit(box) frames a piece
// of the bench, leaving room along the top for the caption and along the
// bottom for the clock read-outs. `ex` stretches heights (the string's
// displacement is a few cm on a string metres long: drawn 5× taller, and
// the ruler still measures true metres). History is undo / redo.
// =====================================================================
class View {
  static TOP = 34; static BOTTOM = 30; static SIDE = 14;
  constructor() { this.w = 560; this.h = 400; this.s = 100; this.ex = 1; this.cx = 0; this.cy = 0; this.box = null; this.right = 0; }
  get sy() { return this.s * this.ex; }
  resize(w, h) { if (w === this.w && h === this.h) return false; this.w = w; this.h = h; if (this.box) this.fit(this.box, this.ex, this.right, this.pad); return true; }
  // `right`: px kept free on the right (the oscillator's energy bars)
  // `pad`: { t, b, s } in place of the usual margins (the ripple tank fills its canvas, as the old two-source sim did)
  fit(box, ex, right, pad) { this.box = box; this.ex = ex || 1; this.right = right || 0; this.pad = pad || null; const P = this.P, aw = this.w - 2 * P.s - this.right, ah = this.h - P.t - P.b;
    this.s = Math.max(2, Math.min(aw / (box.x1 - box.x0), ah / ((box.y1 - box.y0) * this.ex))); this.cx = (box.x0 + box.x1) / 2; this.cy = (box.y0 + box.y1) / 2; }
  get P() { return this.pad || { t: View.TOP, b: View.BOTTOM, s: View.SIDE }; }
  get xc() { return this.P.s + (this.w - 2 * this.P.s - this.right) / 2; }
  get yc() { return (this.P.t + this.h - this.P.b) / 2; }
  toCanvas(p) { return { x: this.xc + (p.x - this.cx) * this.s, y: this.yc - (p.y - this.cy) * this.sy }; }
  toWorld(x, y) { return { x: this.cx + (x - this.xc) / this.s, y: this.cy - (y - this.yc) / this.sy }; }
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
