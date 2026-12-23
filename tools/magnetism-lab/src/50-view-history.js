// =====================================================================
// History -- undo / redo as a stack of scene snapshots (plain text).
// An edit is recorded by handing over the snapshot taken BEFORE it.
// =====================================================================
class History {
  static RUN_MS = 1500;
  constructor(limit) { this.limit = limit || 150; this.past = []; this.future = []; this.open = null; this.openAt = 0; }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  clear() { this.past = []; this.future = []; this.open = null; }
  // `tag` names a run of small edits (arrow-key nudges, steps of one stepper): edits with the same tag in quick succession are one step
  record(before, tag) { const now = Date.now(), same = !!tag && tag === this.open && now - this.openAt < History.RUN_MS;
    this.open = tag || null; this.openAt = now; this.future = []; if (same) return;
    this.past.push(before); if (this.past.length > this.limit) this.past.shift(); }
  undo(now) { this.open = null; if (!this.past.length) return null; this.future.push(now); return this.past.pop(); }
  redo(now) { this.open = null; if (!this.future.length) return null; this.past.push(now); return this.future.pop(); }
}

// =====================================================================
// View -- the pan / zoom window onto the bench, and the conversion between
// bench metres (y up) and canvas pixels (y down). At 100% the canvas is
// View.SPAN metres wide whatever its size, so the enlarged canvas shows
// the same piece of bench, bigger.
// =====================================================================
const BOARD = { x0: -1, y0: -1, x1: 1, y1: 1 };
class View {
  static SPAN = 0.30;                     // m across the canvas at 100%
  static ZMIN = 0.3; static ZMAX = 8; static FITMAX = 1.6;
  constructor() { this.w = 560; this.h = 400; this.zoom = 1; this.cx = 0; this.cy = 0; this.auto = true; }
  get scale() { return this.w / View.SPAN * this.zoom; }           // canvas px per m
  get px() { return 1 / this.scale; }                               // m per canvas px
  resize(w, h) { if (w === this.w && h === this.h) return false; this.w = w; this.h = h; return true; }
  toCanvas(p) { const s = this.scale; return { x: this.w / 2 + (p.x - this.cx) * s, y: this.h / 2 - (p.y - this.cy) * s }; }
  toWorld(sx, sy) { const s = this.scale; return { x: this.cx + (sx - this.w / 2) / s, y: this.cy - (sy - this.h / 2) / s }; }
  clamp() { this.cx = Math.max(BOARD.x0, Math.min(BOARD.x1, this.cx)); this.cy = Math.max(BOARD.y0, Math.min(BOARD.y1, this.cy)); }
  get percent() { return Math.round(this.zoom * 100) + '%'; }
  get visible() { const a = this.toWorld(0, this.h), b = this.toWorld(this.w, 0); return { x0: a.x, y0: a.y, x1: b.x, y1: b.y }; }
  get key() { return [this.w, this.h, this.zoom.toFixed(5), this.cx.toFixed(6), this.cy.toFixed(6)].join(','); }
  zoomAbout(sx, sy, k) { const p = this.toWorld(sx, sy); this.zoom = Math.max(View.ZMIN, Math.min(View.ZMAX, this.zoom * k)); const s = this.scale;
    this.cx = p.x - (sx - this.w / 2) / s; this.cy = p.y + (sy - this.h / 2) / s; this.auto = false; this.clamp(); }
  zoomBy(k) { this.zoomAbout(this.w / 2, this.h / 2, k); }
  panBy(dx, dy) { const s = this.scale; this.cx -= dx / s; this.cy += dy / s; this.auto = false; this.clamp(); }
  // exactly this box (a link's box=), as large as it fits
  frame(b) { this.auto = true; const bw = b.x1 - b.x0, bh = b.y1 - b.y0; this.zoom = Math.max(View.ZMIN, Math.min(View.ZMAX, View.SPAN / Math.max(1e-6, bw), bh > 0 ? View.SPAN * this.h / this.w / bh : Infinity)); this.cx = (b.x0 + b.x1) / 2; this.cy = (b.y0 + b.y1) / 2; this.clamp(); }
  // show a box of bench {x0, y0, x1, y1} with room round it; the zoom keeps to a few round steps so tick marks stay tidy
  fit(box) { this.auto = true; if (!box) { this.zoom = 1; this.cx = 0; this.cy = 0; return; }
    const pad = 0.035, bw = box.x1 - box.x0 + 2 * pad, bh = box.y1 - box.y0 + 2 * pad;
    let z = Math.max(View.ZMIN, Math.min(View.FITMAX, View.SPAN / bw, View.SPAN * this.h / this.w / bh)); const steps = [0.3, 0.4, 0.5, 0.6, 0.75, 1, 1.25, 1.6]; z = steps.filter((s) => s <= z + 1e-9).pop() || View.ZMIN;
    this.zoom = z; this.cx = Math.round((box.x0 + box.x1) / 2 * 200) / 200; this.cy = Math.round((box.y0 + box.y1) / 2 * 200) / 200; this.clamp(); }
}

// =====================================================================
// Cam -- the 3D view's camera: perspective, orbiting the middle of the 2D
// view. z is out of the page; the page (z = 0) is drawn as a floor. az is
// the compass direction the camera looks from (−90° = from −y, in front),
// el its height above the page (90° = straight down: the 2D picture).
// project(p) gives { x, y, d, s }: screen px, depth (larger = nearer) and px
// per metre there, as the G3 kit wants. o.pan (the bench's `pan3`, from a
// Shift+drag) moves the point it turns about across the screen; it is not
// part of the set-up.
// =====================================================================
class Cam {
  static HOME = { az: -62, el: 28, zoom: 1 };
  static PRESETS = { home: { az: -62, el: 28 }, above: { az: -90, el: 90 }, alongX: { az: 180, el: 0.01 }, alongY: { az: -90, el: 0.01 } };
  static ZMIN = 0.3; static ZMAX = 6; static DIST = 0.9;          // camera distance, m (perspective strength)
  // o: { az, el, zoom } (degrees); view: the 2D View (its centre and canvas size)
  constructor(o, view) { const a = o.az * Math.PI / 180, e = Math.max(-89.9, Math.min(90, o.el)) * Math.PI / 180; this.w = view.w; this.h = view.h;
    const pn = o.pan || {}; this.c = { x: view.cx + (pn.x || 0), y: view.cy + (pn.y || 0), z: (o.cz || 0) + (pn.z || 0) }; this.e = { x: Math.cos(e) * Math.cos(a), y: Math.cos(e) * Math.sin(a), z: Math.sin(e) };
    this.r = { x: -Math.sin(a), y: Math.cos(a), z: 0 }; this.u = V.cross(this.e, this.r); this.s0 = view.w / View.SPAN * (o.zoom || 1) * 1.25; this.D = Cam.DIST; }
  project(p) { const d = { x: p.x - this.c.x, y: p.y - this.c.y, z: (p.z || 0) - this.c.z }, dz = V.dot(d, this.e), f = this.D / Math.max(0.05, this.D - dz), s = this.s0 * f;
    return { x: this.w / 2 + V.dot(d, this.r) * s, y: this.h / 2 - V.dot(d, this.u) * s, d: dz, s }; }
  // Shift+drag: the pointer moved from (x0, y0) to (x1, y1). The sideways move of the point the camera turns about (in the
  // screen's own plane) that keeps what is under the pointer under it: the page under the pointer when it is in sight,
  // otherwise the depth of that point. (A sideways move leaves every depth, so every scale, as it was: exact.)
  slideBy(x0, y0, x1, y1) { const w = this.onPlane(x0, y0, 0), dz = w ? V.dot({ x: w.x - this.c.x, y: w.y - this.c.y, z: w.z - this.c.z }, this.e) : 0;
    let f = this.D / Math.max(0.05, this.D - dz); if (!(f > 0.25 && f < 4)) f = 1; const k = 1 / (this.s0 * f), dx = (x1 - x0) * k, dy = (y1 - y0) * k;
    return { x: -this.r.x * dx + this.u.x * dy, y: -this.r.y * dx + this.u.y * dy, z: -this.r.z * dx + this.u.z * dy }; }
  // the point on the plane z = z0 under a screen point (null when the plane is seen edge-on)
  onPlane(sx, sy, z0) { const a = (sx - this.w / 2) / this.s0, b = -(sy - this.h / 2) / this.s0, D = this.D, den = this.e.z - this.u.z * b / D; if (Math.abs(den) < 0.05) return null;
    const dz = (z0 - this.c.z - this.u.z * b) / den, k = (D - dz) / D; return { x: this.c.x + this.r.x * a * k + this.u.x * b * k + this.e.x * dz, y: this.c.y + this.r.y * a * k + this.u.y * b * k + this.e.y * dz, z: z0 }; }
}
