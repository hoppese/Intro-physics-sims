// =====================================================================
// Bench -- the bench as a whole: one setup (plain JSON, the same format as the
// presets, the share links and a task's ?setup=), the scene built from it,
// the clock, what is selected and shown, and the task's limits. Every change
// goes through edit() / add() / remove() / drag(), which keep values inside
// their ranges, note what the student changed and, unless the change is one
// that does not touch the physics, put the clock back to zero.
//
// Setup: { v: 1, scene: tank | float | flow | gas, liquid: <key> | custom, rho (custom only),
//          planet: earth | moon | mars, tank | float | flow | gas: <that scene's setup> }
// =====================================================================
const SCENES = [['tank', 'Pressure', 'Pressure at depth: vessels, probes, a U-tube'], ['float', 'Buoyancy', 'Blocks that float, sink or hang from a scale'],
  ['flow', 'Flow', 'Continuity and Bernoulli: a pipe, a leaky tank, a roof'], ['gas', 'Gas', 'Temperature is jiggling: molecules in a box']];
const MODELS = { tank: Tank, float: Float, flow: Flow, gas: Gas };

class Bench {
  static SPEEDS = [1, 0.5, 0.25, 4];
  constructor() { this.stage = 0; this.allControls = false; this.values = true; this.forces = true; this.speed = 1; this.task = Task.none(); this.events = []; this.rev = 0; this.dirty = true; this.selId = null; this.graph = null; this.view = new View(); this.loadPreset(DEFAULT_PRESET); }
  // fit the view to the scene (more room above for a pipe's gauges, a scale, the gas's captions)
  fit() { const k = this.scene === 'flow' ? this.sub.kind : this.scene, pad = { pipe: { t: 56, b: 40 }, float: { t: 40, b: 36 }, leak: { b: 26 + 21 * ((this.sub.leak && this.sub.leak.holes.length) || 1), r: 78, t: 30 }, gas: { t: 40, b: 46, r: 30 }, roof: { t: 26, b: 34 } }[k];
    this.view.fit(this.model.bounds(), pad);
    // (Buoyancy: room under the floor for the F_G arrow of a block that sits on the bottom, drawn down from its centre at the renderer's scale)
    if (k === 'float') { const S = this.sub, sc = this.view.s, g = this.env.g, fs = Math.max(1, ...S.blocks.map((b) => Float.mass(b) * g)), k0 = Math.min(95, 0.32 * S.H * sc) / fs;
      const need = Math.max(0, ...S.blocks.filter((b) => b.rho >= this.env.rho && !b.hang).map((b) => k0 * Float.mass(b) * g - b.h / 2 * sc + 24));
      if (need > pad.b) this.view.fit(this.model.bounds(), { ...pad, b: Math.min(need, 0.3 * this.view.h) }); } }

  // ---- loading ----
  load(setup, keepBase) { const s = Bench.clean(setup); this.setup = s; if (!keepBase) this.base = JSON.parse(JSON.stringify(s)); this.build(); this.selId = this.defaultSel(); if (!this.graphTabs().some((t) => t[0] === this.graph)) this.graph = (this.graphTabs()[0] || [null])[0]; this.bump(); return true; }
  loadPreset(key) { const p = PRESET(key); if (!p) return false; this.presetKey = key; this.load(p.setup); if (p.graph) this.graph = p.graph; return true; }
  // a setup from outside (a link, a task): fill in what is missing from the scene's first preset, keep every value in range
  static clean(raw) { let s = raw && typeof raw === 'object' ? JSON.parse(JSON.stringify(raw)) : {}; const scene = MODELS[s.scene] ? s.scene : 'tank', kind = scene === 'flow' && s.flow ? s.flow.kind : null,
      // (a flow set-up fills its gaps from the first preset of its own kind: { kind: 'leak' } alone had no tank and crashed)
      d = (PRESETS.find((p) => p.setup.scene === scene && (!kind || p.setup.flow.kind === kind)) || PRESETS.find((p) => p.setup.scene === scene)).setup;
    const out = { v: 1, scene, liquid: s.liquid === 'custom' || Data.liquid(s.liquid) ? s.liquid : d.liquid || 'water', planet: Data.find(PLANETS, s.planet) ? s.planet : 'earth' };
    if (out.liquid === 'custom') out.rho = clamp(Number(s.rho) || 1000, 500, 14000);
    out[scene] = Bench.merge(JSON.parse(JSON.stringify(d[scene])), s[scene]); Bench.fix(out);
    if (Bench.earthOnly(out)) out.planet = 'earth'; return out; }
  // the roof is on Earth: its air (1.20 kg/m³ at 101.3 kPa) is Earth's (on the Moon the air above would have been at −614 Pa)
  static earthOnly(s) { return s.scene === 'flow' && s.flow && s.flow.kind === 'roof'; }
  static merge(def, got) { if (got == null || typeof got !== 'object' || Array.isArray(def) !== Array.isArray(got)) return def; if (Array.isArray(def)) return got.filter((x) => x && typeof x === 'object');
    const o = { ...def }; for (const k of Object.keys(got)) o[k] = k in def && def[k] && typeof def[k] === 'object' && !Array.isArray(def[k]) ? Bench.merge(def[k], got[k]) : got[k]; return o; }
  // every number inside its range, every id present and unique
  static fix(s) { const num = (x, lo, hi, d) => clamp(isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : d, lo, hi), ids = (list, p) => { const seen = new Set(); list.forEach((x, i) => { let id = typeof x.id === 'string' && x.id ? x.id.slice(0, 12) : p + (i + 1); while (seen.has(id)) id += '′'; seen.add(id); x.id = id; }); };
    if (s.tank) { const T = s.tank, Lm = Tank.LIMITS; T.connected = !!T.connected; T.vessels = (T.vessels || []).slice(0, 5); T.probes = (T.probes || []).slice(0, 3); ids(T.vessels, 'v'); ids(T.probes, 'p');
      for (const v of T.vessels) { v.shape = Data.find(Tank.SHAPES, v.shape) ? v.shape : 'straight'; v.x = num(v.x, ...Lm.x, 0); v.w = num(v.w, ...Lm.w, 0.2); v.H = num(v.H, ...Lm.H, 0.5); v.fill = num(v.fill, Math.min(v.shape === 'utube' ? v.w + 0.02 : 0.01, v.H), v.H, v.H / 2);
        if (v.shape === 'utube') { v.gas = v.gas == null ? null : num(v.gas, -ATM, 60000, 0); v.oil = num(v.oil, 0, v.H, 0); } else { delete v.gas; delete v.oil; } }
      for (const q of T.probes) { q.x = num(q.x, -3, 9, 0); q.y = num(q.y, 0, 14, 0); } }
    if (s.float) { const F = s.float, Lm = Float.LIMITS; F.W = num(F.W, 0.4, 1.5, 0.9); F.H = num(F.H, 0.2, 0.8, 0.5); F.D = num(F.D, 0.1, 0.4, 0.2); F.fill = num(F.fill, 0.05, F.H, 0.3); F.blocks = (F.blocks || []).slice(0, 3); ids(F.blocks, 'b');
      for (const b of F.blocks) { const M = Data.material(b.mat); b.mat = M ? b.mat : 'custom'; b.rho = num(b.rho, ...Lm.rho, M ? M[2] : 600); if (M && Math.abs(b.rho - M[2]) > 1e-9) b.mat = 'custom';
        b.w = num(b.w, 0.02, Math.min(0.3, F.W / 3.5), 0.1); b.h = num(b.h, ...Lm.h, 0.1); b.d = num(b.d, 0.02, F.D - 0.01, 0.1); b.x = num(b.x, b.w / 2, F.W - b.w / 2, F.W / 2); b.y = b.y == null ? null : num(b.y, 0, F.H + 0.4, 0); b.hang = !!b.hang; if (b.hang && b.y == null) b.y = F.fill; } }
    if (s.flow) { const W = s.flow, Lm = Flow.LIMITS; W.kind = ['pipe', 'leak', 'roof'].includes(W.kind) ? W.kind : 'pipe'; const P = W.pipe;
      if (P) { P.Q = num(P.Q, ...Lm.Q, 0.02); P.p1 = num(P.p1, ...Lm.p1, 150000); P.L = num(P.L, 0.4, 1.5, 0.8); P.sections = (P.sections || []).slice(0, 6); if (P.sections.length < 2) P.sections = [{ d: 0.2, y: 0.5 }, { d: 0.2, y: 0.5 }]; ids(P.sections, 's');
        for (const c of P.sections) { c.d = num(c.d, ...Lm.d, 0.2); c.y = num(c.y, ...Lm.y, 0.5); } P.gauges = (P.gauges || []).slice(0, 4); ids(P.gauges, 'g'); for (const q of P.gauges) q.x = num(q.x, 0, P.sections.length * P.L, 0.1); }
      const K = W.leak; if (K) { K.W = num(K.W, 0.2, 1, 0.5); K.D = num(K.D, 0.1, 1, 0.4); K.H = num(K.H, ...Lm.H, 1.2); K.stand = num(K.stand, ...Lm.stand, 0.6); K.h = num(K.h, 0.02, K.H, 1); K.keep = !!K.keep; K.holes = (K.holes || []).slice(0, 4); ids(K.holes, 'h');
        for (const q of K.holes) { q.y = num(q.y, 0.01, K.H - 0.02, 0.2); q.d = num(q.d, ...Lm.hd, 0.012); } }
      const R = W.roof; if (R) { R.v = num(R.v, ...Lm.v, 30); R.A = num(R.A, ...Lm.A, 120); R.m = num(R.m, ...Lm.m, 4000); } }
    if (s.gas) { const G = s.gas, Lm = Gas.LIMITS; G.gas = Data.find(GASES, G.gas) ? G.gas : 'n2'; G.N = Math.round(num(G.N, ...Lm.N, 100)); G.T = num(G.T, ...Lm.T, 300); G.Lx = num(G.Lx, ...Lm.Lx, 20e-9); G.seed = Math.round(num(G.seed, 1, 1e9, 7)); }
    return s; }

  // ---- the world the setup describes ----
  get env() { const s = this.setup, P = Data.planet(s.planet), L = s.liquid === 'custom' ? ['custom', 'Liquid', s.rho, '#5aa3c8'] : Data.liquid(s.liquid);
    return { g: P[2], p0: P[3], planet: P[0], planetName: P[1], rho: L[2], liquid: L[0], liquidName: L[1], colour: L[3] }; }
  get scene() { return this.setup.scene; }
  get sub() { return this.setup[this.scene]; }
  build() { this.model = new MODELS[this.scene](this.sub, this.env); this.playing = false; this.ended = false; this.dirty = true; }
  bump() { this.rev++; this.dirty = true; }

  // ---- the clock ----
  get hasClock() { return this.scene !== 'tank'; }
  get time() { return this.model.t || 0; }
  play() { if (!this.hasClock || this.task.locked('run')) return; if (this.model.ended) this.reset(); this.playing = true; this.emit('run-start'); this.bump(); }
  pause() { if (!this.playing) return; this.playing = false; this.emit('run-stop', { t: r6(this.time) }); this.bump(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  // back to the setup (a task's own setup, in a task) at t = 0
  reset() { this.build(); this.bump(); }
  restart() { this.setup = JSON.parse(JSON.stringify(this.base)); this.build(); this.selId = this.defaultSel(); this.bump(); }
  tick(dt) { if (!this.playing) return; const m = this.model, k = this.scene === 'gas' ? Gas.SLOW : 1, n0 = (m.events || []).length; m.advance(dt * this.speed * k);
    for (const e of (m.events || []).slice(n0)) this.emit(e.name, { id: e.id || null, t: r6(e.t) });
    if (m.ended) { this.playing = false; this.ended = true; this.emit('run-end', { t: r6(this.time) }); this.bump(); } this.dirty = true; }
  step() { if (!this.hasClock) return; const m = this.model; this.playing = false; m.advance((this.scene === 'gas' ? Gas.SLOW : 1) / 30); this.bump(); }
  emit(name, data) { this.events.push({ name, data: data || {} }); if (this.events.length > 50) this.events.shift(); }

  // ---- the parts, and which one is selected ----
  parts() { return this.model.parts(); }
  defaultSel() { const d = this.firstSel(); if (!this.task.on || !this.model) return d;
    // (in a task: the first part the student may change, so its card opens with the one control the task is about)
    const free = (id) => { const f = this.find(id); return !!f && !this.task.partLocked(id) && this.fields(id).some((x) => !this.task.lockedField(f.kind, x.key, id)); };
    return d && free(d) ? d : this.model.parts().map((p) => p.id).find(free) || d; }
  firstSel() { const s = this.sub; if (this.scene === 'tank') return (s.probes[0] || s.vessels[0] || {}).id || null; if (this.scene === 'float') return (s.blocks[0] || {}).id || null;
    if (this.scene === 'flow') return s.kind === 'pipe' ? (s.pipe.gauges[0] || s.pipe.sections[0]).id : s.kind === 'leak' ? (s.leak.holes[0] || {}).id || 'tank' : 'roof'; return 'gas'; }
  find(id) { const s = this.sub; if (!id) return null; const look = (list, kind) => { const x = (list || []).find((e) => e.id === id); return x ? { kind, el: x } : null; };
    if (this.scene === 'tank') return look(s.vessels, 'vessel') || look(s.probes, 'probe');
    if (this.scene === 'float') return id === 'tank' ? { kind: 'tank', el: s } : look(s.blocks, 'block');
    if (this.scene === 'flow') { if (s.kind === 'pipe') return id === 'pipe' ? { kind: 'pipe', el: s.pipe } : look(s.pipe.sections, 'section') || look(s.pipe.gauges, 'gauge');
      if (s.kind === 'leak') return id === 'tank' ? { kind: 'leak', el: s.leak } : look(s.leak.holes, 'hole'); return { kind: 'roof', el: s.roof }; }
    return { kind: 'gas', el: s }; }
  get selected() { return this.find(this.selId); }
  select(id) { if (id && !this.find(id)) return; this.selId = id || null; this.bump(); }

  // ---- what can be edited, in the units a person types ----
  // { key, label, tex, unit, k (shown = SI × k), min, max, step } in shown units
  fields(id) { const f = this.find(id); if (!f) return []; const el = f.el, F = (key, label, tex, unit, k, min, max, step, extra) => ({ key, label, tex, unit, k, min, max, step, value: el[key] * k, ...(extra || {}) });
    switch (f.kind) {
      case 'vessel': { const out = [F('fill', 'Liquid height', 'h_{\\text{fill}}', 'm', 1, el.shape === 'utube' ? Math.round((el.w + 0.03) * 100) / 100 : 0.01, el.H, 0.01), F('w', el.shape === 'utube' ? 'Arm width' : 'Bottom width', 'w', 'cm', 100, 3, 60, 0.5), F('H', 'Height', 'H', 'm', 1, 0.1, 20, 0.01)];
        if (el.shape === 'utube') { const M = this.model; if (el.gas != null) { const r = M.utubeRange(el, 'gas'); out.push(F('gas', 'Gas (gauge)', 'p_{\\text{gas}} - p_0', 'kPa', 0.001, Math.ceil(Math.max(r[0], -this.env.p0) / 100) / 10, Math.floor(r[1] / 100) / 10, 0.01)); }
          if (M.oilOK()) { const r = M.utubeRange(el, 'oil'); out.push(F('oil', 'Oil column', 'h_{\\text{oil}}', 'cm', 100, 0, Math.floor(r[1] * 1000) / 10, 0.1)); } }
        return out; }
      case 'probe': return [F('x', 'Across', 'x', 'm', 1, -3, 9, 0.01), F('y', 'Height', 'y', 'm', 1, 0, 14, 0.01)];
      case 'block': { const s = this.sub, out = [F('rho', 'Density', '\\rho_{\\text{block}}', 'kg/m³', 1, 100, 22000, 10), F('w', 'Width', 'w', 'cm', 100, 2, Math.floor(Math.min(0.3, s.W / 3.5) * 1000) / 10, 0.5), F('h', 'Height', 'h', 'cm', 100, 2, 30, 0.5), F('d', 'Depth', 'd', 'cm', 100, 2, Math.round((s.D - 0.01) * 1000) / 10, 0.5)];
        out.push({ key: 'mass', label: 'Mass', tex: 'm', unit: 'kg', k: 1, min: 0.001, max: 300, step: 0.01, value: Float.mass(el) }); return out; }
      case 'tank': return [F('fill', 'Depth with no blocks', 'h_0', 'cm', 100, 5, Math.floor(this.maxFill() * 1000) / 10, 0.5)];
      case 'pipe': return [F('Q', 'Flow rate', 'Q', 'L/s', 1000, 0, 120, 0.5), F('p1', 'Pressure in', 'p_1', 'kPa', 0.001, 20, 400, 0.5)];
      case 'section': return [F('d', 'Diameter', 'd', 'cm', 100, 4, 40, 0.5), F('y', 'Height', 'y', 'm', 1, 0, 2.5, 0.01)];
      case 'gauge': return [F('x', 'Along the pipe', 'x', 'm', 1, 0, Math.round(this.model.length * 100) / 100, 0.01)];
      case 'leak': return [F('h', 'Water level', 'h_{\\text{level}}', 'm', 1, 0.05, el.H, 0.01), F('stand', 'Stand height', 'y_{\\text{stand}}', 'm', 1, 0, 2, 0.01)];
      case 'hole': return [F('y', 'Hole height', 'y_{\\text{hole}}', 'cm', 100, 1, Math.round((this.sub.leak.H - 0.02) * 1000) / 10, 0.5), F('d', 'Hole diameter', 'd', 'mm', 1000, 4, 40, 0.5)];
      case 'roof': return [F('v', 'Wind speed', 'v', 'm/s', 1, 0, 60, 0.5), F('A', 'Roof area', 'A', 'm²', 1, 10, 300, 1), F('m', 'Roof mass', 'm', 'kg', 1, 200, 20000, 50)];
      case 'gas': return [F('N', 'Molecules', 'N', '', 1, 10, 200, 1), F('T', 'Temperature', 'T', 'K', 1, 20, 1200, 5), F('Lx', 'Box width', 'L_x', 'nm', 1e9, 8, 40, 0.5)];
    } return []; }
  // the deepest the float tank can be filled before blocks pushed right under would spill it
  maxFill() { const s = this.sub; return Math.max(0.05, s.H - s.blocks.reduce((a, b) => a + Float.V(b), 0) / (s.W * s.D) - 0.005); }
  // which edits leave the clock (and the physics) alone
  static LIVE = { probe: ['x', 'y'], gauge: ['x'], gas: ['T', 'Lx'] };

  // set a field (in shown units, as typed or slid); returns false if the task forbids it
  // (snap: a drag, which lands on the control's step; typed and slid values are taken as they are)
  edit(id, key, shown, snap) { const f = this.find(id); if (!f || !isFinite(shown)) return false; if (this.task.partLocked(id) || this.task.lockedField(f.kind, key, id)) return false;
    const spec = this.fields(id).find((x) => x.key === key); if (!spec) return false; if (snap) shown = Number((Math.round(shown / spec.step) * spec.step).toFixed(6)); const v = clamp(Number(shown), spec.min, spec.max) / spec.k, el = f.el;
    if (key === 'mass') { el.rho = clamp(v / Float.V(el), 100, 22000); el.mat = Bench.matFor(el.rho); }
    else if (f.kind === 'gas' && key === 'T') this.model.setT(v);
    else if (f.kind === 'gas' && key === 'Lx') this.model.setLx(v);
    else { el[key] = key === 'N' ? Math.round(v) : v; if (key === 'rho') el.mat = Bench.matFor(v); }
    this.after(f, key); return true; }
  static matFor(rho) { const M = MATERIALS.find((m) => Math.abs(m[2] - rho) < 1e-9); return M ? M[0] : 'custom'; }
  // what an edit sets off: the joined vessels' shared level, the ranges that depend on each other, and (unless it is a live edit) a fresh start
  after(f, key) { const s = this.sub, el = f.el;
    if (f.kind === 'vessel' && key === 'fill' && this.scene === 'tank' && s.connected && el.shape !== 'utube') for (const v of s.vessels) if (v.shape !== 'utube') v.fill = Math.min(el.fill, v.H);
    if (f.kind === 'vessel') { if (el.fill > el.H) el.fill = el.H; if (el.shape === 'utube') { el.fill = Math.max(el.fill, el.w + 0.02); this.build(); const M = this.model; if (el.gas != null) { const r = M.utubeRange(el, 'gas'); el.gas = clamp(el.gas, Math.max(r[0], -this.env.p0), r[1]); } if (M.oilOK()) { const r = M.utubeRange(el, 'oil'); el.oil = clamp(el.oil || 0, r[0], r[1]); } } }
    if (this.scene === 'float') { s.fill = Math.min(s.fill, this.maxFill()); for (const b of s.blocks) { b.x = clamp(b.x, b.w / 2, s.W - b.w / 2); } }
    if (this.scene === 'flow' && s.kind === 'leak') { const K = s.leak; K.h = Math.min(K.h, K.H); for (const q of K.holes) q.y = Math.min(q.y, K.H - 0.02); }
    if (this.scene === 'flow' && s.kind === 'pipe') for (const q of s.pipe.gauges) q.x = Math.min(q.x, this.model.length);
    if (!(Bench.LIVE[f.kind] || []).includes(key)) this.build(); this.bump(); }

  // ---- the scene-wide settings ----
  setLiquid(key) { if (this.task.locked('liquid') || !(key === 'custom' || Data.liquid(key))) return false; this.setup.liquid = key; if (key === 'custom') this.setup.rho = this.setup.rho || this.env.rho; else delete this.setup.rho; this.refit(); return true; }
  setRho(rho) { if (this.task.locked('liquid') || !isFinite(rho)) return false; rho = clamp(rho, 500, 14000); const L = LIQUIDS.find((x) => Math.abs(x[2] - rho) < 1e-9); if (L) { this.setup.liquid = L[0]; delete this.setup.rho; } else { this.setup.liquid = 'custom'; this.setup.rho = rho; } this.refit(); return true; }
  setPlanet(key) { if (this.task.locked('gravity') || !Data.find(PLANETS, key) || Bench.earthOnly(this.setup)) return false; this.setup.planet = key; this.refit(); return true; }
  // after a change of liquid or planet the U-tubes' ranges move
  refit() { this.build(); if (this.scene === 'tank') for (const v of this.sub.vessels) if (v.shape === 'utube') this.after({ kind: 'vessel', el: v }, 'gas'); this.build(); this.bump(); }
  setChoice(id, key, value) { const f = this.find(id); if (!f || this.task.partLocked(id) || this.task.lockedField(f.kind, key, id)) return false; const el = f.el;
    if (f.kind === 'block' && key === 'mat') { const M = Data.material(value); if (!M) return false; el.mat = value; el.rho = M[2]; }
    else if (f.kind === 'block' && key === 'hang') { el.hang = !!value; if (el.hang) { const b = this.model.body(el.id), y = b ? b.y : el.y || 0; el.y = y > 0.005 ? y : clamp(this.model.h - el.h - 0.03, 0.02, this.sub.H); } else el.y = null; }
    else if (f.kind === 'vessel' && key === 'shape') { if (!Data.find(Tank.SHAPES, value) || (value === 'utube') !== (el.shape === 'utube')) return false; el.shape = value; }
    else if (f.kind === 'vessel' && key === 'closed') { el.gas = value ? 0 : null; }
    else if (f.kind === 'gas' && key === 'gas') { if (!Data.find(GASES, value)) return false; el.gas = value; }
    else if (f.kind === 'leak' && key === 'keep') el.keep = !!value;
    else return false; this.after(f, key); return true; }
  setFlowKind(kind) { if (this.task.locked('scene') || !['pipe', 'leak', 'roof'].includes(kind)) return false; const p = PRESETS.find((q) => q.setup.scene === 'flow' && q.setup.flow.kind === kind); this.presetKey = p.key; this.load(p.setup); return true; }
  setScene(scene) { if (this.task.locked('scene') || !MODELS[scene]) return false; const p = PRESETS.find((q) => q.setup.scene === scene); this.presetKey = p.key; this.load(p.setup); if (p.graph) this.graph = p.graph; return true; }

  // ---- adding and taking away ----
  addKinds() { if (this.task.locked('add') || !(this.has('add') || this.task.allow)) return []; const s = this.sub, all = { tank: s.vessels && s.vessels.length < 5 ? ['straight', 'funnel', 'bottle', 'slant', 'utube'] : [], probe: s.probes && s.probes.length < 3 ? ['probe'] : [] };
    let kinds = []; if (this.scene === 'tank') kinds = [...all.tank, ...all.probe]; if (this.scene === 'float' && s.blocks.length < 3) kinds = ['block'];
    if (this.scene === 'flow' && s.kind === 'pipe') kinds = [...(s.pipe.gauges.length < 4 ? ['gauge'] : []), ...(s.pipe.sections.length < 6 ? ['section'] : [])];
    if (this.scene === 'flow' && s.kind === 'leak' && s.leak.holes.length < 4) kinds = ['hole']; return kinds.filter((k) => this.task.allows(k)); }
  nextId(list, p) { let i = 1; while (list.some((x) => x.id === p + i)) i++; return p + i; }
  add(kind) { if (!this.addKinds().includes(kind)) return null; const s = this.sub; let el;
    if (this.scene === 'tank' && kind === 'probe') { const v = s.vessels[0], L = v ? this.model.level(v) : 0.3; el = { id: this.nextId(s.probes, 'p'), x: v ? (v.shape === 'utube' ? Tank.arms(v).L : v.x) : 0.3, y: Math.max(0.02, L / 2) }; s.probes.push(el); }
    else if (this.scene === 'tank') { const right = s.vessels.reduce((m, v) => Math.max(m, Tank.extent(v).x1), -0.3), w = kind === 'utube' ? 0.05 : 0.16, H = kind === 'utube' ? 0.8 : 0.5;
      el = { id: this.nextId(s.vessels, 'v'), shape: kind, x: right + (kind === 'utube' ? 0.25 : kind === 'funnel' ? 0.38 : 0.22), w, H, fill: kind === 'utube' ? 0.4 : s.connected && s.vessels.find((v) => v.shape !== 'utube') ? Math.min(H, s.vessels.find((v) => v.shape !== 'utube').fill) : 0.3 };
      if (kind === 'utube') { el.gas = null; el.oil = 0; } s.vessels.push(el); }
    else if (this.scene === 'float') { const xs = s.blocks.map((b) => b.x); let x = s.W / 2; for (const c of [0.2, 0.5, 0.8, 0.35, 0.65]) if (xs.every((q) => Math.abs(q - c * s.W) > 0.14)) { x = c * s.W; break; }
      el = { id: this.nextId(s.blocks, 'b'), mat: 'pine', rho: 500, w: 0.1, h: 0.1, d: 0.1, x, y: null, hang: false }; s.blocks.push(el); s.fill = Math.min(s.fill, this.maxFill()); }
    else if (kind === 'gauge') { el = { id: this.nextId(s.pipe.gauges, 'g'), x: Math.round(this.model.length * 0.5 * 100) / 100 }; s.pipe.gauges.push(el); }
    else if (kind === 'section') { const last = s.pipe.sections[s.pipe.sections.length - 1]; el = { id: this.nextId(s.pipe.sections, 's'), d: last.d, y: last.y }; s.pipe.sections.push(el); }
    else if (kind === 'hole') { const ys = s.leak.holes.map((q) => q.y); let y = 0.3; for (const c of [0.15, 0.4, 0.65, 0.9]) if (ys.every((q) => Math.abs(q - c * s.leak.H) > 0.08)) { y = c * s.leak.H; break; } el = { id: this.nextId(s.leak.holes, 'h'), y, d: 0.012 }; s.leak.holes.push(el); }
    if (!el) return null; Bench.fix(this.setup); this.build(); this.selId = el.id; this.bump(); return el.id; }
  canRemove(id) { const f = this.find(id); if (!f || this.task.partLocked(id) || this.task.locked('add') || this.task.fieldLocked(id)) return false; const s = this.sub;
    return { vessel: s.vessels && s.vessels.length > 1, probe: true, block: true, gauge: true, section: s.pipe && s.pipe.sections.length > 2, hole: s.leak && s.leak.holes.length > 1 }[f.kind] || false; }
  remove(id) { if (!this.canRemove(id)) return false; const s = this.sub, out = (list) => { const i = list.findIndex((x) => x.id === id); if (i >= 0) list.splice(i, 1); };
    const f = this.find(id); ({ vessel: () => out(s.vessels), probe: () => out(s.probes), block: () => out(s.blocks), gauge: () => out(s.pipe.gauges), section: () => out(s.pipe.sections), hole: () => out(s.leak.holes) })[f.kind]();
    if (f.kind === 'section') for (const q of s.pipe.gauges) q.x = Math.min(q.x, s.pipe.sections.length * s.pipe.L);
    this.build(); this.selId = this.defaultSel(); this.bump(); return true; }

  // ---- handles: the things on the canvas that can be dragged ----
  // (a handle that only sets one field is not offered when the task locks that field: lock=s2.y leaves s2's width handle, not its height one)
  static HANDLE_FIELD = { fill: ['vessel', 'fill'], surface: ['tank', 'fill'], raise: ['section', 'y'], widen: ['section', 'd'], gauge: ['gauge', 'x'], hole: ['hole', 'y'], level: ['leak', 'h'], piston: ['gas', 'Lx'] };
  // { id, kind, at: {x, y} (m), axis: x | y | xy, tip }
  handles() { const s = this.sub, M = this.model, out = [], H = (id, kind, at, axis, tip) => { const fk = Bench.HANDLE_FIELD[kind];
      if (!this.task.partLocked(id) && !this.task.locked('move') && !(fk && this.task.lockedField(fk[0], fk[1], id))) out.push({ id, kind, at, axis, tip }); };
    if (this.scene === 'tank') { for (const q of s.probes) H(q.id, 'probe', { x: q.x, y: q.y }, 'xy', 'Drag the probe anywhere');
      for (const v of s.vessels) { if (v.shape !== 'utube') { const L = M.level(v), e = Tank.edges(v, L); H(v.id, 'fill', { x: (e[0] + e[1]) / 2, y: L }, 'y', 'Drag the surface to fill or empty'); } H(v.id, 'move', { x: v.shape === 'utube' ? v.x : v.x, y: -0.035 }, 'x', 'Drag to move the vessel'); } }
    if (this.scene === 'float') { for (const b of M.bodies) H(b.id, 'block', { x: b.el.x, y: b.y + b.el.h / 2 }, 'xy', b.el.hang ? 'Drag to raise or lower the scale' : 'Drag the block and let go');
      H('tank', 'surface', { x: 0.035, y: M.h }, 'y', 'Drag the surface to add or take away liquid'); }
    if (this.scene === 'flow' && s.kind === 'pipe') { const P = s.pipe; P.sections.forEach((c, i) => { const x = (i + 0.5) * P.L; H(c.id, 'raise', { x, y: c.y }, 'y', 'Drag to raise or lower this section'); H(c.id, 'widen', { x, y: c.y + c.d / 2 }, 'y', 'Drag to widen or narrow this section'); });
      for (const q of P.gauges) { const sh = M.shape(q.x); H(q.id, 'gauge', { x: q.x, y: sh.y + sh.d / 2 }, 'x', 'Drag the gauge along the pipe'); } }
    if (this.scene === 'flow' && s.kind === 'leak') { const K = s.leak; for (const q of K.holes) H(q.id, 'hole', { x: K.W, y: K.stand + q.y }, 'y', 'Drag the hole up or down'); if (!this.playing && this.time === 0) H('tank', 'level', { x: K.W / 2, y: K.stand + K.h }, 'y', 'Drag the surface to fill or empty'); }
    if (this.scene === 'gas') H('gas', 'piston', { x: s.Lx, y: Gas.L / 2 }, 'x', 'Drag the piston in or out');
    return out; }
  // a handle dragged to p (m); done: the pointer let go
  drag(h, p, done) { const s = this.sub, f = this.find(h.id); let M = this.model; if (!f) return;
    switch (h.kind) {
      // (a probe stays near the vessels: flung off the canvas it could not be found again)
      case 'probe': { const bb = M.bounds(true), m = 0.12 * Math.max(0.3, bb.x1 - bb.x0); f.el.x = clamp(Math.round(p.x * 1000) / 1000, Math.max(-3, bb.x0 - m), Math.min(9, bb.x1 + m)); f.el.y = clamp(Math.round(p.y * 1000) / 1000, 0, Math.min(14, bb.y1 + 0.05)); this.bump(); return; }
      case 'fill': this.edit(h.id, 'fill', p.y, true); return;
      case 'move': f.el.x = clamp(Math.round(p.x * 100) / 100, -3, 6); this.build(); this.bump(); return;
      case 'surface': this.edit('tank', 'fill', (s.fill + (p.y - M.h)) * 100, true); return;
      case 'block': { const el = f.el, b = M.body(el.id), x = clamp(Math.round(p.x * 1000) / 1000, el.w / 2, s.W - el.w / 2), y = clamp(Math.round((p.y - el.h / 2) * 1000) / 1000, 0, s.H + 0.4);
        if (this.playing) this.playing = false; if (this.time > 0) { this.build(); M = this.model; }
        const B = M.body(el.id) || b, clash = s.blocks.some((o) => o !== el && Math.abs(o.x - x) < (o.w + el.w) / 2 + 0.004); if (!clash) el.x = x;
        if (el.hang) { el.y = y; M.place(); } else { el.y = y; B.y = y; B.v = 0; B.held = !done; M.h = M.level(M.bodies.map((q) => q.y)); }
        if (done) { this.build(); if (!el.hang && this.hasClock) this.play(); } this.bump(); return; }
      case 'raise': this.edit(h.id, 'y', p.y, true); return;
      case 'widen': this.edit(h.id, 'd', 2 * (p.y - f.el.y) * 100, true); return;
      case 'gauge': this.edit(h.id, 'x', p.x, true); return;
      case 'hole': this.edit(h.id, 'y', (p.y - s.leak.stand) * 100, true); return;
      case 'level': this.edit('tank', 'h', p.y - s.leak.stand, true); return;
      case 'piston': this.edit('gas', 'Lx', p.x * 1e9, true); return;
    } }

  // ---- what the student has changed since the setup ----
  changed() { const was = new Map(), now = new Map(), key = (s) => { const m = new Map(); for (const p of new MODELS[s.scene](JSON.parse(JSON.stringify(s[s.scene])), this.env).parts()) m.set(p.id, JSON.stringify(p)); return m; };
    let base; try { base = key(this.base.scene === this.scene ? this.base : this.setup); } catch (e) { base = new Map(); } for (const [k, v] of base) was.set(k, v); for (const [k, v] of key(this.setup)) now.set(k, v);
    const ids = []; for (const [k, v] of now) if (was.get(k) !== v) ids.push(k); for (const k of was.keys()) if (!now.has(k)) ids.push(k);
    if (this.setup.liquid !== this.base.liquid || this.setup.rho !== this.base.rho) ids.push('liquid'); if (this.setup.planet !== this.base.planet) ids.push('gravity'); if (this.scene !== this.base.scene) ids.push('scene'); else if (this.scene === 'tank' && !!this.sub.connected !== !!this.base.tank.connected) ids.push('connected');
    return { ids, count: ids.length }; }

  // ---- the state summary (docs: tools/fluids-lab/README.md) ----
  summary() { const e = this.env, m = this.model;
    return { lab: 'fluids-lab', scene: this.scene, ...(this.scene === 'flow' ? { setup: this.sub.kind } : {}), liquid: { name: e.liquidName, key: e.liquid, rho: r6(e.rho) }, g: r6(e.g), p0: r6(e.p0), planet: e.planet,
      parts: m.parts(), derived: m.derived(), run: { running: !!this.playing, t: r6(this.time), ended: !!m.ended, ...(this.scene === 'gas' ? { timeUnit: 's (physical: 1 s on screen = 10 ps)' } : {}) }, changed: this.changed() }; }

  // ---- staged controls (65-stage.js): which controls and which rows are there ----
  get staged() { return this.stage > 0 && !this.allControls; }
  has(word) { return !word || !this.staged || (Stage.FROM[word] || Stage.LAST) <= this.stage; }
  setStage(n) { this.stage = n; this.allControls = false; this.opened = { setup: JSON.parse(JSON.stringify(this.base)), key: this.presetKey }; this.toStage(); this.bump(); }
  setAll(on) { if (!this.stage) return; this.allControls = !!on; const O = this.opened;
    // (back from All controls with another scene on the bench, and no buttons to leave it: the one the page opened)
    if (!on && !this.has('scenes') && (this.scene !== O.setup.scene || (this.scene === 'flow' && this.sub.kind !== O.setup.flow.kind))) { this.presetKey = O.key; this.load(O.setup); } this.toStage(); this.bump(); }
  // put away whatever the stage has no control for, so that nothing is left on that cannot be turned off
  toStage() { if (!this.staged) return; if (!this.has('slow')) this.speed = 1; if (!this.graphTabs().some((t) => t[0] === this.graph)) this.graph = 'off'; }

  // ---- what is drawn and shown ----
  shows(word) { return this.task.shows(word) && (word === 'values' ? this.values : word === 'forces' ? this.forces : true); }
  // the number, or ••• when values are hidden (or the task hides that read-out)
  val(word, text) { return this.shows('values') && this.shows(word) ? text : Fmt.HIDE; }
  graphTabs() { const k = this.scene === 'flow' ? this.sub.kind : this.scene;
    return ({ tank: [['depth', 'Pressure vs depth']], float: [['motion', 'Height vs time'], ['forces', 'Forces vs time'], ['depthF', 'Forces vs depth']], pipe: [['along', 'Along the pipe']], leak: [['level', 'Level and speed']], roof: [['lift', 'Lift vs wind speed']], gas: [['pressure', 'Pressure vs time'], ['speeds', 'Speeds']] }[k] || []).concat([['off', 'Off']]).filter((t) => t[0] === 'off' || (this.task.shows('graph') && (this.has('graphs') || this.task.show.has('graph')))); }
}
