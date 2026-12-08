// =====================================================================
// The 3D view's camera, and 3-vectors.
//
// Students' coordinates are the same in both views: x and y in the plane of
// the 2D picture, z out of the page (so ⊙ is +z, ⊗ is −z, and x̂ × ŷ = ẑ).
// On the turntable z is the axle, pointing up; on the ramp and the beam it
// points toward the viewer of the 2D picture. The camera works in a frame
// with Z up (`toCam`), so the floor is always level.
//
// Camera -- perspective, orbiting a target (as in Circular Motion). Drag to
// orbit, Shift+drag to pan (slide the target across the screen), wheel or +/−
// to zoom, set views (a set view takes the pan away; framing keeps it). P(world) gives {x, y, d, s}: screen
// px, depth (larger = nearer the viewer) and px per metre, for the G3 kit.
// =====================================================================
const V3 = {
  X: { x: 1, y: 0, z: 0 }, Y: { x: 0, y: 1, z: 0 }, Z: { x: 0, y: 0, z: 1 }, O: { x: 0, y: 0, z: 0 },
  v: (x, y, z) => ({ x, y, z }),
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }),
  mul: (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k }),
  dot: (a, b) => a.x * b.x + a.y * b.y + a.z * b.z,
  cross: (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }),
  len: (a) => Math.hypot(a.x, a.y, a.z),
  unit: (a) => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; },
  at: (p, d, t) => ({ x: p.x + d.x * t, y: p.y + d.y * t, z: p.z + d.z * t }),
  arr: (a) => [Fmt.r6(a.x), Fmt.r6(a.y), Fmt.r6(a.z)],
};

class Camera {
  static FOV = 34;
  // the set views of each scene: [yaw, pitch] in degrees. 'flat' is the 2D picture's direction.
  static VIEWS = { turntable: { tilt: [-62, 30], flat: [-90, 89], edge: [-90, 1] }, side: { tilt: [-64, 22], flat: [-90, 1], edge: [-4, 8] } };
  static NAMES = { turntable: [['tilt', 'Tilted', 'From above and to the side'], ['flat', 'Above', 'Straight down the axle: the 2D view'], ['edge', 'Edge on', 'Level with the platform: the axle is upright']],
    side: [['tilt', 'Tilted', 'From above and to the side'], ['flat', 'Front', 'Straight at it: the 2D view'], ['edge', 'Along z', 'From the side: the out-of-page direction runs across']] };
  constructor() { this.w = 560; this.h = 400; this.yaw = -62; this.pitch = 30; this.zoom = 1; this.view = 'tilt'; this.kind = 'turntable'; this.base = { x: 0, y: 0, z: 0 }; this.pan = { x: 0, y: 0, z: 0 }; this.size = 1; this.update(); }
  resize(w, h) { if (w === this.w && h === this.h) return false; this.w = w; this.h = h; this.update(); return true; }
  // show a scene `size` metres in radius about `target` (a pan is kept)
  frame(target, size) { this.base = { ...target }; this.size = size; this.update(); }
  // a set view: its angles, no zoom, no pan
  setView(k) { const v = (Camera.VIEWS[this.kind] || {})[k]; if (!v) return false; this.view = k; [this.yaw, this.pitch] = v; this.zoom = 1; this.pan = { x: 0, y: 0, z: 0 }; this.update(); return true; }
  get target() { return V3.add(this.base, this.pan); }
  // the ray from the eye through screen point (px, py), scaled so that its depth (along fwd) is 1
  ray(px, py) { const f = this.focal; return V3.add(this.fwd, V3.add(V3.mul(this.right, (px - this.w / 2) / f), V3.mul(this.up, -(py - (this.h - 30) / 2) / f))); }
  // how far in front of the eye the scene is at (px, py): where that ray meets the level floor through the scene's
  // centre, if it does so not too far off; otherwise the target's distance
  depthAt(px, py) { const d = this.ray(px, py); if (Math.abs(d.z) > 1e-6) { const t = (this.base.z - this.eye.z) / d.z; if (t > 0.25 * this.dist && t < 4 * this.dist) return t; } return this.dist; }
  // pan (Shift+drag): the pointer moved from (x0, y0) to (x1, y1); slide the target across the screen so that the scene
  // under the pointer moves with it (a sideways move of the camera shifts a point at depth zc by focal/zc px per metre).
  // Never more than 2.5 scene radii from home, so the scene cannot be lost; the angles, the zoom and the view's name stay.
  panBy(x0, y0, x1, y1) { const k = this.depthAt(x0, y0) / this.focal, dx = x1 - x0, dy = y1 - y0;
    let p = V3.add(this.pan, V3.add(V3.mul(this.right, -dx * k), V3.mul(this.up, dy * k))); const L = V3.len(p), most = 2.5 * this.size; if (L > most) p = V3.mul(p, most / L);
    this.pan = p; this.update(); }
  orbit(dx, dy) { this.yaw = Angle.wrap(this.yaw - dx * 0.4); this.pitch = Math.max(-30, Math.min(89, this.pitch + dy * 0.4)); this.view = null; this.update(); }
  zoomBy(k) { this.zoom = Math.max(0.4, Math.min(4, this.zoom * k)); this.update(); }
  get focal() { return (this.h / 2) / Math.tan(Camera.FOV * Math.PI / 360); }
  update() { const y = this.yaw * Math.PI / 180, p = this.pitch * Math.PI / 180, f = this.focal;
    // (the scene's radius fills a little under half the room left between the top edge and the clock along the bottom)
    this.dist = this.size * f / (0.46 * Math.min(this.w, this.h - 70)) / this.zoom + this.size * 0.3;
    const back = { x: Math.cos(p) * Math.cos(y), y: Math.cos(p) * Math.sin(y), z: Math.sin(p) };
    this.eye = V3.add(this.target, V3.mul(back, this.dist)); this.fwd = V3.mul(back, -1);
    this.right = V3.unit(V3.cross(this.fwd, V3.Z)); this.up = V3.cross(this.right, this.fwd); }
  // camera-frame point (Z up) -> screen; the scene sits a little above the middle, clear of the clock
  P = (w) => { const d = V3.sub(w, this.eye), zc = Math.max(1e-3, V3.dot(d, this.fwd)), k = this.focal / zc;
    return { x: this.w / 2 + V3.dot(d, this.right) * k, y: (this.h - 30) / 2 - V3.dot(d, this.up) * k, d: this.dist - zc, s: k }; };
  get state() { return { view: this.view, yaw: Math.round(this.yaw * 10) / 10, pitch: Math.round(this.pitch * 10) / 10, zoom: Math.round(this.zoom * 100) / 100 }; }
}
