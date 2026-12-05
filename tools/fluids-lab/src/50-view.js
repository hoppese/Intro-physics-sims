// =====================================================================
// View -- metres (y up) to canvas pixels (y down). The view fits the scene's
// box into the canvas with room round the edge for labels, the same scale
// both ways; it is refitted when the setup changes, not while something is
// being dragged (so the picture does not slide under the pointer).
// =====================================================================
class View {
  static PAD = { l: 34, r: 34, t: 42, b: 40 };
  constructor() { this.w = 560; this.h = 400; this.s = 100; this.ox = 0; this.oy = 0; this.key = ''; }
  resize(w, h) { if (w === this.w && h === this.h) return false; this.w = w; this.h = h; this.key = ''; return true; }
  fit(b, pad) { const P = { ...View.PAD, ...(pad || {}) }, bw = Math.max(1e-12, b.x1 - b.x0), bh = Math.max(1e-12, b.y1 - b.y0);
    this.s = Math.min((this.w - P.l - P.r) / bw, (this.h - P.t - P.b) / bh);
    this.ox = P.l + (this.w - P.l - P.r - bw * this.s) / 2 - b.x0 * this.s; this.oy = this.h - P.b - (this.h - P.t - P.b - bh * this.s) * 0.2 + b.y0 * this.s; }
  toCanvas(p) { return { x: this.ox + p.x * this.s, y: this.oy - p.y * this.s }; }
  toWorld(x, y) { return { x: (x - this.ox) / this.s, y: (this.oy - y) / this.s }; }
}
