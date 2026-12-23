// =====================================================================
// FrameFit -- the bench inside a page's frame of a fixed height (a Bridge's ungraded lab): the picture takes the
// height the frame leaves, so nothing hangs below the edge and no gray space is left under it. Used only when the
// lab is framed, is not a graded task (there the page follows the bench's own height), and its panel stands beside
// the picture. It measures while the page settles and when the frame changes size, and never because of Run: a
// picture that jumps when the clock starts pushes the graph out of sight.
// On a phone, with the panel below, it only gives up a few pixels when the card just misses fitting.
// (The same file is in forces-lab, momentum-lab and circuit-lab: keep them alike.)
// =====================================================================
class FrameFit {
  static SETTLE = 2500;                  // ms after opening (or a change of the frame's size) in which it may still adjust
  constructor() { this.h = 0; this.g = 0; this.size = ''; this.until = 0; }
  // the controls around the picture have changed (All controls): measure again
  again() { this.size = ''; }
  // now: ms; frame: { w, h } the window; card: the card's height; pic, graph: the canvases' present heights; width:
  // the picture's width; g0: the graph's usual height; side: the panel is beside the picture. -> true if it changed
  step(now, o) { const key = Math.round(o.frame.w) + 'x' + Math.round(o.frame.h) + (o.side ? 's' : 'b');
    if (key !== this.size) { this.size = key; this.until = now + FrameFit.SETTLE; if (!o.side && (this.h || this.g)) { this.h = this.g = 0; return true; } }
    if (now > this.until || !(o.card > 0) || !(o.pic > 0)) return false;
    // (panel under the picture, on a phone: the frame scrolls or not by a few pixels, so give those up from the picture)
    if (!o.side) { const over = Math.ceil(o.card - o.frame.h), h = o.pic - over; if (over < 1 || over > 60 || h < 0.68 * o.width) return false; this.h = h; return true; }
    const spare = Math.floor(o.frame.h - o.card), total = o.pic + (o.graph || 0) + spare, lo = Math.round(o.width * 0.5), hi = Math.round(o.width * 1.1);
    // (first the picture, up to a little taller than wide; then the graph under it, up to twice its height; the rest stays free)
    let h = Math.max(lo, Math.min(hi, total - (o.graph ? o.g0 : 0))), g = o.graph ? Math.max(o.g0, Math.min(2 * o.g0, total - h)) : 0;
    if (Math.abs(h - o.pic) < 1 && Math.abs(g - (o.graph || 0)) < 1) return false;
    this.h = h; if (o.graph) this.g = g; return true; }
}
