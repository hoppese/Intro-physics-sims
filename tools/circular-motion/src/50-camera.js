// =====================================================================
// Camera -- a perspective camera that orbits a target. Drag to orbit, Shift+drag
// (or two fingers) to pan, wheel or +/− to zoom; set views: 3D (from above and to
// the side), Top (looking straight down), Side (level, looking along +y, the plane
// of a vertical circle) and, on a curve, Follow (behind the car, as it goes round).
// P(world) gives {x, y, d, s}: screen px, depth (larger = nearer the viewer) and px
// per metre there, which is what the G3 kit expects.
// The camera also keeps where the cross-section inset has been dragged to (`inset`,
// its top-left corner in px, or null for its home): a set view puts both back.
// =====================================================================
class Camera {
  static FOV = 36;                                        // degrees, vertical
  static VIEWS = { '3d': [-58, 33], top: [-90, 89], side: [-90, 3], follow: [200, 26] };
  // a car on a curve: the 3D view is from behind the car where it starts ((0, −r), heading along +x) and a little above,
  // so the centre of the circle is on its left and it drives into the screen, the way the cross-section shows it. (Turned
  // 20° off straight behind, which brings the car nearer and lower: larger, its arrows clear of the ring's far side.)
  static HOME3D = { flat: [200, 26], banked: [200, 26] };
  constructor() { this.w = 640; this.h = 440; this.yaw = -58; this.pitch = 33; this.zoom = 1; this.view = '3d'; this.scene = null; this.base = { x: 0, y: 0, z: 0 }; this.pan = { x: 0, y: 0, z: 0 }; this.inset = null; this.size = 2; this.update(); }
  resize(w, h) { if (w === this.w && h === this.h) return false; this.w = w; this.h = h; this.update(); return true; }
  // show a scene `size` metres in radius about `target` (a pan is kept)
  frame(target, size) { this.base = { ...target }; this.size = size; this.update(); }
  // a set view: its angles, no zoom, no pan, the inset at home (Follow leaves the inset where it is: it is for watching)
  setView(k) { const v = (k === '3d' && Camera.HOME3D[this.scene]) || Camera.VIEWS[k]; if (!v) return false; this.view = k; [this.yaw, this.pitch] = v; this.zoom = 1; this.pan = { x: 0, y: 0, z: 0 }; if (k !== 'follow') this.inset = null; this.update(); return true; }
  orbit(dx, dy) { this.yaw -= dx * 0.4; this.pitch = Math.max(-4, Math.min(89, this.pitch + dy * 0.4)); this.view = null; this.update(); }
  zoomBy(k) { this.zoom = Math.max(0.4, Math.min(4, this.zoom * k)); this.update(); }
  // Follow: stay behind something at p going counter-clockwise round the z axis (the pan turns with the view)
  behind(p) { const yaw = Math.atan2(p.y, p.x) * 180 / Math.PI + Camera.VIEWS.follow[0] - 270, d = (yaw - this.yaw) * Math.PI / 180, c = Math.cos(d), s = Math.sin(d);
    if (Math.abs(d) < 1e-12) return; this.pan = { x: c * this.pan.x - s * this.pan.y, y: s * this.pan.x + c * this.pan.y, z: this.pan.z }; this.yaw = yaw; this.update(); }
  // how far in front of the eye the scene is at screen point (px, py): where that ray meets the ground through the
  // scene's centre, if it does so not too far off; otherwise the target's distance
  depthAt(px, py) { const f = this.focal, d = V3.add(this.fwd, V3.add(V3.mul(this.right, (px - this.w / 2) / f), V3.mul(this.up, -(py - this.h / 2) / f)));
    if (Math.abs(d.z) > 1e-6) { const t = (this.base.z - this.eye.z) / d.z; if (t > 0.25 * this.dist && t < 4 * this.dist) return t; }   // (d·fwd = 1, so t is the depth)
    return this.dist; }
  // pan: the pointer moved from (x0, y0) to (x1, y1); slide the target across the screen so that the scene under the
  // pointer moves with it (a sideways move of the camera shifts a point at depth zc by focal/zc px per metre)
  panBy(x0, y0, x1, y1) { const k = this.depthAt(x0, y0) / this.focal, dx = x1 - x0, dy = y1 - y0;
    let p = V3.add(this.pan, V3.add(V3.mul(this.right, -dx * k), V3.mul(this.up, dy * k))); const L = V3.len(p), most = 2.5 * this.size; if (L > most) p = V3.mul(p, most / L);
    this.pan = p; this.update(); }
  get target() { return V3.add(this.base, this.pan); }
  get focal() { return (this.h / 2) / Math.tan(Camera.FOV * Math.PI / 360); }
  update() { const y = this.yaw * Math.PI / 180, p = this.pitch * Math.PI / 180, f = this.focal;
    // far enough back that the scene's radius fills a little under half the smaller side
    this.dist = this.size * f / (0.5 * Math.min(this.w, this.h)) / this.zoom + this.size * 0.3;
    const back = { x: Math.cos(p) * Math.cos(y), y: Math.cos(p) * Math.sin(y), z: Math.sin(p) };
    this.eye = V3.add(this.target, V3.mul(back, this.dist)); this.fwd = V3.mul(back, -1);
    this.right = V3.unit(V3.cross(this.fwd, V3.Z)); this.up = V3.cross(this.right, this.fwd); }
  P = (w) => { const d = V3.sub(w, this.eye), zc = Math.max(1e-3, V3.dot(d, this.fwd)), k = this.focal / zc;
    return { x: this.w / 2 + V3.dot(d, this.right) * k, y: this.h / 2 - V3.dot(d, this.up) * k, d: this.dist - zc, s: k }; };
}
