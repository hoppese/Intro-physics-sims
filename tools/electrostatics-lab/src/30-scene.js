// =====================================================================
// Scene -- the set-up: the parts, which layers are drawn, and the unit
// the page shows charges in. One format for everything that stores a
// bench: undo steps, share links, presets and a task's ?setup= are all
// Scene.toJSON(), as base64url-encoded JSON for a URL (see README).
// =====================================================================
class Scene {
  // the layers a student switches on and off, and their defaults
  static LAYERS = { forces: false, tip: false, vectors: false, field: true, grid: false, lines: true, vmap: false, equip: false, axes: true, lines3d: false };
  constructor() { this.parts = []; this.opts = { ...Scene.LAYERS, unit: 'nC', eqStep: 0, density: 1, mode: '2d', cam: { ...Cam.HOME } }; this.next = {}; }
  get isEmpty() { return this.parts.length === 0; }
  get(id) { return this.parts.find((p) => p.id === id) || null; }
  ofKind(k) { return this.parts.filter((p) => p.kind === k); }
  get charges() { return this.ofKind('charge'); }
  get probe() { return this.ofKind('probe')[0] || null; }
  get volt() { return this.ofKind('volt')[0] || null; }
  // a new id that has never been used on this bench (numbers are not reused after a delete; nor, in a task, are the ids of
  // the task's set-up -- `avoid` -- so a part the student adds never takes over a locked part's id)
  newId(kind) { const pre = { charge: 'q', probe: 'P', volt: 'V', rod: 'rod', ring: 'ring', plates: 'plates', uniform: 'E0', conductor: 'cond', insulator: 'ins', gauss: 'gauss' }[kind] || kind;
    if (kind === 'probe' || kind === 'uniform' || kind === 'volt') return pre;
    let n = this.next[pre] || 1; const used = new Set([...this.parts.map((p) => p.id), ...(this.avoid || [])]); while (used.has(pre + n)) n++; this.next[pre] = n + 1; return pre + n; }
  static ONE = { probe: 1, volt: 1, uniform: 1 };                 // kinds the bench holds at most one of
  static MAX = { charge: 8, rod: 3, ring: 2, plates: 2, conductor: 3, insulator: 3, gauss: 1 };
  canAdd(kind) { const n = this.ofKind(kind).length; return n < (Scene.ONE[kind] || Scene.MAX[kind] || 4); }
  add(part) { if (!part.id || this.get(part.id)) part.id = this.newId(part.kind); this.parts.push(part); return part; }
  remove(id) { this.parts = this.parts.filter((p) => p.id !== id); }
  // what a part is called on the page: q₁, q₂ … from the id's number; P; Rod 1; …
  label(p) { if (!p) return ''; const n = (p.id.match(/(\d+)$/) || [])[1];
    switch (p.kind) { case 'charge': return 'q' + Fmt.sub(n || ''); case 'probe': return 'P'; case 'volt': return 'Voltmeter'; case 'uniform': return 'Uniform field';
      case 'rod': return 'Rod' + (n ? ' ' + n : ''); case 'ring': return 'Ring' + (n ? ' ' + n : ''); case 'plates': return p.n === 1 ? 'Sheet' + (n && n !== '1' ? ' ' + n : '') : 'Plates' + (n && n !== '1' ? ' ' + n : '');
      case 'conductor': return 'Conductor' + (n ? ' ' + n : ''); case 'insulator': return 'Insulator' + (n ? ' ' + n : ''); case 'gauss': return 'Gaussian surface'; default: return p.id; } }
  toJSON() { const o = { v: 1, unit: this.opts.unit, layers: {}, parts: this.parts.map((p) => p.toJSON()) };
    for (const k of Object.keys(Scene.LAYERS)) o.layers[k] = this.opts[k] ? 1 : 0; if (this.opts.eqStep) o.eqStep = R6(this.opts.eqStep); if (this.opts.density !== 1) o.density = this.opts.density;
    const c = this.opts.cam; if (this.opts.mode === '3d' || c.az !== Cam.HOME.az || c.el !== Cam.HOME.el || c.zoom !== Cam.HOME.zoom) o.view = { mode: this.opts.mode, az: R6(c.az), el: R6(c.el), zoom: R6(c.zoom) }; return o; }
  static from(o) { const s = new Scene(); if (!o || typeof o !== 'object') return s; if (o.unit === 'µC' || o.unit === 'uC') s.opts.unit = 'µC';
    if (o.layers && typeof o.layers === 'object') for (const k of Object.keys(Scene.LAYERS)) if (k in o.layers) s.opts[k] = !!o.layers[k];
    if (+o.eqStep > 0) s.opts.eqStep = Math.min(1e7, +o.eqStep);
    if (o.view && typeof o.view === 'object') { s.opts.mode = o.view.mode === '3d' ? '3d' : '2d'; const c = s.opts.cam; if (isFinite(+o.view.az)) c.az = +o.view.az; if (isFinite(+o.view.el)) c.el = Math.max(-89, Math.min(90, +o.view.el)); if (+o.view.zoom > 0) c.zoom = Math.max(Cam.ZMIN, Math.min(Cam.ZMAX, +o.view.zoom)); } if ([0.5, 1, 2].includes(+o.density)) s.opts.density = +o.density;
    for (const po of Array.isArray(o.parts) ? o.parts.slice(0, 40) : []) { const p = Part.from(po); if (p && s.canAdd(p.kind)) s.add(p); }
    return s; }
  text() { return JSON.stringify(this.toJSON()); }
  clone() { return Scene.from(JSON.parse(this.text())); }
  // base64url of UTF-8 JSON (the share-link and ?setup= format)
  encode() { return Scene.b64(this.text()); }
  static decode(str) { try { return Scene.from(JSON.parse(Scene.unb64(str))); } catch (e) { return null; } }
  static b64(text) { const bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text) : Buffer.from(text, 'utf8'); let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
    const b = typeof btoa !== 'undefined' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64'); return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  static unb64(str) { const s = String(str).replace(/-/g, '+').replace(/_/g, '/'), pad = s + '==='.slice((s.length + 3) % 4);
    const bin = typeof atob !== 'undefined' ? atob(pad) : Buffer.from(pad, 'base64').toString('binary'); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return typeof TextDecoder !== 'undefined' ? new TextDecoder().decode(bytes) : Buffer.from(bytes).toString('utf8'); }
}
