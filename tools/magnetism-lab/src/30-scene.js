// =====================================================================
// Scene -- the set-up: the parts, which layers are drawn, the 2D/3D view
// and its camera, the slice. One format for everything that stores a
// bench: undo steps, share links, presets and a task's ?setup= are all
// Scene.toJSON(), as base64url-encoded JSON for a URL (see README).
// =====================================================================
class Scene {
  // the layers a student switches on and off, and their defaults
  static LAYERS = { field: true, tip: false, grid: false, lines: true, marks: true, forces: true, rhr: false, path: true, axes: true, lines3d: false };
  static OPTS = { mode: '2d', sliceZ: 0, density: 1, rate: 1 };
  constructor() { this.parts = []; this.opts = { ...Scene.LAYERS, ...Scene.OPTS, cam: { ...Cam.HOME } }; this.next = {}; }
  get isEmpty() { return this.parts.length === 0; }
  get(id) { return this.parts.find((p) => p.id === id) || null; }
  ofKind(k) { return this.parts.filter((p) => p.kind === k); }
  get probe() { return this.ofKind('probe')[0] || null; }
  get amp() { return this.ofKind('amp')[0] || null; }
  get particles() { return this.ofKind('particle'); }
  get sources() { return this.parts.filter((p) => p.isSource); }
  static PRE = { charge: 'q', particle: 'p', wire: 'w', seg: 's', loop: 'L', sol: 'sol', magnet: 'mag', uniform: 'B0', efield: 'E0', probe: 'P', amp: 'amp' };
  static ONE = { probe: 1, uniform: 1, efield: 1, amp: 1 };
  static MAX = { charge: 4, particle: 4, wire: 6, seg: 4, loop: 3, sol: 2, magnet: 3 };
  newId(kind) { const pre = Scene.PRE[kind] || kind; if (Scene.ONE[kind]) return pre;
    let n = this.next[pre] || 1; const used = new Set(this.parts.map((p) => p.id)); while (used.has(pre + n)) n++; this.next[pre] = n + 1; return pre + n; }
  canAdd(kind) { return this.ofKind(kind).length < (Scene.ONE[kind] || Scene.MAX[kind] || 4); }
  add(part) { if (!part.id || this.get(part.id)) part.id = this.newId(part.kind); this.parts.push(part); return part; }
  remove(id) { this.parts = this.parts.filter((p) => p.id !== id); }
  static num(p) { return (p.id.match(/(\d+)$/) || [])[1] || ''; }
  // what a part is called on the page
  label(p) { if (!p) return ''; const n = Scene.num(p), many = (k) => this.ofKind(k).length > 1 || (n && n !== '1');
    switch (p.kind) { case 'charge': return 'q' + Fmt.sub(n); case 'particle': return p.name + (many('particle') ? ' ' + n : ''); case 'wire': return 'Wire ' + n;
      case 'seg': return 'Segment' + (many('seg') ? ' ' + n : ''); case 'loop': return (p.shape === 'square' ? 'Coil' : 'Loop') + (many('loop') ? ' ' + n : ''); case 'sol': return 'Solenoid' + (many('sol') ? ' ' + n : '');
      case 'magnet': return (p.shape === 'dipole' ? 'Dipole' : 'Magnet') + (many('magnet') ? ' ' + n : ''); case 'uniform': return 'Uniform B'; case 'efield': return 'Uniform E'; case 'probe': return 'P'; case 'amp': return 'Amperian loop'; default: return p.id; } }
  // the subscript a source's field carries: B₁ for wire 1, B_loop, B_q1 …
  sub(p) { const n = Scene.num(p), many = (k) => this.ofKind(k).length > 1;
    switch (p.kind) { case 'wire': return n; case 'charge': return 'q' + n; case 'seg': return 'seg' + (many('seg') ? n : ''); case 'loop': return (p.shape === 'square' ? 'coil' : 'loop') + (many('loop') ? n : '');
      case 'sol': return 'sol' + (many('sol') ? n : ''); case 'magnet': return 'mag' + (many('magnet') ? n : ''); case 'uniform': return '0'; default: return p.id; } }
  toJSON() { const o = { v: 1, layers: {}, parts: this.parts.map((p) => p.toJSON()) };
    for (const k of Object.keys(Scene.LAYERS)) o.layers[k] = this.opts[k] ? 1 : 0;
    if (this.opts.sliceZ) o.sliceZ = R6(this.opts.sliceZ); if (this.opts.density !== 1) o.density = this.opts.density; if (this.opts.rate !== 1) o.rate = this.opts.rate;
    const c = this.opts.cam; if (this.opts.mode === '3d' || c.az !== Cam.HOME.az || c.el !== Cam.HOME.el || c.zoom !== Cam.HOME.zoom) o.view = { mode: this.opts.mode, az: R6(c.az), el: R6(c.el), zoom: R6(c.zoom) }; return o; }
  static from(o) { const s = new Scene(); if (!o || typeof o !== 'object') return s;
    if (o.layers && typeof o.layers === 'object') for (const k of Object.keys(Scene.LAYERS)) if (k in o.layers) s.opts[k] = !!o.layers[k];
    if (isFinite(+o.sliceZ)) s.opts.sliceZ = clamp(+o.sliceZ, -0.5, 0.5); if ([0.5, 1, 2].includes(+o.density)) s.opts.density = +o.density; if ([0.25, 0.5, 1, 2, 4].includes(+o.rate)) s.opts.rate = +o.rate;
    if (o.view && typeof o.view === 'object') { s.opts.mode = o.view.mode === '3d' ? '3d' : '2d'; const c = s.opts.cam; if (isFinite(+o.view.az)) c.az = +o.view.az; if (isFinite(+o.view.el)) c.el = clamp(+o.view.el, -89, 90); if (+o.view.zoom > 0) c.zoom = clamp(+o.view.zoom, Cam.ZMIN, Cam.ZMAX); }
    for (const po of Array.isArray(o.parts) ? o.parts.slice(0, 40) : []) { const p = Part.from(po); if (p && s.canAdd(p.kind)) s.add(p); }
    return s; }
  text() { return JSON.stringify(this.toJSON()); }
  clone() { return Scene.from(JSON.parse(this.text())); }
  encode() { return Scene.b64(this.text()); }
  static decode(str) { if (typeof str !== 'string' || !str || str.length > 40000) return null; try { const t = Scene.unb64(str); return Scene.from(JSON.parse(t)); } catch (e) { return null; } }
  static b64(text) { const bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text) : Buffer.from(text, 'utf8'); let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
    const b = typeof btoa !== 'undefined' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64'); return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  static unb64(str) { const s = String(str).replace(/-/g, '+').replace(/_/g, '/'), pad = s + '==='.slice((s.length + 3) % 4);
    const bin = typeof atob !== 'undefined' ? atob(pad) : Buffer.from(pad, 'base64').toString('binary'); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return typeof TextDecoder !== 'undefined' ? new TextDecoder().decode(bytes) : Buffer.from(bytes).toString('utf8'); }
}
