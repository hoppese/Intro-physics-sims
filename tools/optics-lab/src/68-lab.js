// =====================================================================
// Lab -- the whole page's state, over the three modes:
//   Rays          the ray bench, exactly as it was (a Workbench: 60-workbench.js)
//   Waves         one light source, one aperture, one screen (setup.waves)
//   Polarization  a beam through polarizers and wave plates, or a reflection (setup.pol)
// The ray bench keeps its own scene, undo and view. The other two modes share
// one setup (32-setup.js), their own undo, the Values switch, the screen
// cursors, the polarization clock and 3D camera, a task's rules, and the
// state summary the task protocol sends.
// =====================================================================
class Lab {
  static LAYERS = { waves: ['envelope', 'orders', 'minima', 'angles', 'waves'], pol: ['components'], film: [] };
  constructor() { this.mode = 'rays'; this.bench = new TaskBench(); this.setup = Setup.normalize({}); this.history = new History();
    this.presetKey = { rays: null, waves: null, pol: null, film: null }; this.values = true; this.hideKeys = new Set(); this.peeks = new Set();
    this.task = null; this.locks = new Set(); this.allow = null; this.rev = 0; this.dirty = true; this.notice = null; this.outbox = [];
    this.cursors = { on: true, A: null, B: null }; this.clock = { t: 0, playing: false }; this.cam = { yaw: -50, pitch: 26, zoom: 1 }; this.pan3 = { x: 0, y: 0, z: 0 }; this.sel = null;
    this._w = null; this._wk = ''; this._p = null; this._pk = '';
    this.cover = new Set(); this.home = null; this.start = { cover: new Set(), cursors: true }; this.note = true; this.stage = 0; this.allControls = false; this.asked = new Set();
    this.loadMode('waves', 'twoslit', true); this.loadMode('pol', 'three', true); this.loadMode('film', 'soap', true); }

  // ---- the models, made when the setup changes ----
  get waves() { const k = JSON.stringify(this.setup.waves); if (k !== this._wk) { this._wk = k; this._w = new WaveModel(this.setup.waves); } return this._w; }
  get film() { const k = JSON.stringify(this.setup.film); if (k !== this._fk) { this._fk = k; this._f = new FilmModel(this.setup.film); } return this._f; }
  get pol() { const k = JSON.stringify(this.setup.pol); if (k !== this._pk) { this._pk = k; this._p = new PolModel(this.setup.pol); } return this._p; }
  bump() { this.rev++; this.dirty = true; }
  say(text) { this.notice = { text, at: Date.now() }; this.dirty = true; }

  // ---- task words ----
  locked(word) { return !!word && (this.locks.has(word) || this.locks.has('all')); }
  hidden(word) { return !this.values || this.hideKeys.has(word); }
  shows(word) { return !this.hideKeys.has(word) && !this.cover.has(word); }
  // covered by the link until its "Show the …" button (or Show values) is pressed, or hidden for good
  secret(word) { return !this.shows(word); }
  uncover(word) { if (this.cover.delete(word)) this.bump(); }

  // ---- staged controls (67-stage.js, docs/STAGED-CONTROLS.md) ----
  get staged() { return this.stage > 0 && !this.allControls; }
  has(name) { if (!this.staged) return true; const f = Stage.FROM[name]; return (!!f && f <= this.stage) || this.asked.has(name); }
  // (last of all when the page opens: what the link or the task put there, or names, is there at any stage)
  setStage(n, k) { this.stage = n > 0 && n < Stage.LAST ? n : 0; this.allControls = false; const A = this.asked = new Set(); if (!this.stage) return; const o = this.bench.scene.opts, w = this.setup.waves, p = this.setup.pol;
    A.add('tab.' + this.mode); for (const x of ['extend', 'angles', 'partial']) if (o[x]) A.add('view.' + x); if (o.real || o.chroma) A.add('switches');
    if (this.mode === 'waves') { A.add('src.' + w.src.kind).add('ap.' + w.ap.kind); for (const x of Object.keys(w.show)) if (w.show[x]) A.add('layer.' + x); }
    if (this.mode === 'pol') { A.add('psrc.' + p.src.kind); for (const e of p.els) A.add('pel.' + e.kind); if (p.scene === 'reflect') A.add('reflect'); if (p.view === '3d') A.add('view3d'); }
    for (const x of (k && k.show) || []) A.add('view.' + x).add('layer.' + x).add('row.' + x).add(x); for (const x of (k && k.task && k.allow) || []) A.add('add.' + x).add('pel.' + x);
    this.bump(); }
  // All controls, and back: what the stage has no button for is switched off again; what is on the bench stays
  setAll(on) { on = !!on; if (!this.stage || on === this.allControls) return; this.allControls = on; if (!on) { const o = this.bench.scene.opts, w = this.setup.waves, p = this.setup.pol;
      if (!this.task && !this.has('tab.' + this.mode)) this.setMode([...this.asked].find((x) => /^tab\./.test(x)).slice(4));
      let ch = false; for (const x of ['extend', 'angles', 'partial']) if (o[x] && !this.has('view.' + x)) { o[x] = false; ch = true; } if (!this.has('switches')) for (const x of ['real', 'chroma']) if (o[x]) { o[x] = false; ch = true; } if (ch) this.bench.touch();
      for (const x of Object.keys(w.show)) if (w.show[x] && !this.has('layer.' + x)) w.show[x] = false; if (p.view === '3d' && !this.has('view3d')) p.view = '2d'; }
    this.bump(); }
  peek(word) { if (this.task) return; this.peeks.add(word); this.bump(); }

  // ---- modes ----
  setMode(m) { if (!MODES[m] || m === this.mode) return false; if (this.task || this.locked('mode')) { this.say('This task stays in ' + MODES[this.mode].label + '.'); return false; }
    this.mode = m; this.sel = null; this.peeks.clear(); this.bump(); return true; }
  // a preset of the Waves or Polarization mode, without switching to it (quiet: no undo step)
  loadMode(mode, key, quiet) { const p = MODE_PRESET(key); if (!p || p.mode !== mode) return false; const s = Setup.clone(this.setup);
    s[mode] = Setup.normalize({ mode, [mode]: Setup.clone(p[mode]) })[mode]; if (!quiet) this.history.record(JSON.stringify(this.snapState())); this.setup = s; this.presetKey[mode] = key;
    if (mode === 'waves') this.autoExposure(); if (mode === 'pol') { this.clock.t = 0; this.sel = null; this.pan3 = { x: 0, y: 0, z: 0 }; }
    // (a practice preset opens with its numbers hidden; the next preset shows them again)
    if (mode === 'film' && !quiet && !this.task) { if (p.values === false) { this.values = false; this.peeks.clear(); this.quiz = true; } else if (this.quiz) { this.values = true; this.quiz = false; } }
    this.cursorsHome(); this.bump(); return true; }
  // has the set-up of this mode changed since its preset was opened? (how it is looked at -- brightness, magnification -- does not count)
  get presetChanged() { const m = this.mode, p = m === 'rays' ? null : MODE_PRESET(this.presetKey[m]); if (!p) return false; const text = (s) => JSON.stringify(s, (k, v) => (k === 'view' ? undefined : v)); return text(Setup.normalize({ mode: m, [m]: Setup.clone(p[m]) })[m]) !== text(this.setup[m]); }
  // any preset by key: a ray preset as before, or a Waves / Polarization one (its mode follows)
  load(key) { if (PRESET(key)) { if (this.mode !== 'rays' && !this.setMode('rays')) return false; const ok = this.bench.loadPreset(key); this.presetKey.rays = key; this.home = null; this.bump(); return ok; }
    const p = MODE_PRESET(key); if (!p) return false; if (p.mode !== this.mode && !this.setMode(p.mode)) return false; this.home = null; return this.loadMode(p.mode, key); }
  presetsOf(mode) { return mode === 'rays' ? PRESETS : MODE_PRESETS.filter((p) => p.mode === mode); }

  // ---- edits in the Waves and Polarization modes: one undo step each, refused if they break a lock ----
  snapState() { return { waves: this.setup.waves, pol: this.setup.pol, film: this.setup.film }; }
  edit(fn, tag) { const before = JSON.stringify(this.snapState()), s = Setup.clone(this.setup); fn(s); s.waves = Setup.waves(s.waves); s.pol = Setup.pol(s.pol); s.film = Setup.film(s.film);
    if (JSON.stringify({ waves: s.waves, pol: s.pol, film: s.film }) === before) return false;
    const why = this.why(this.setup, s); if (why) { this.say(why); this.bump(); return false; }
    this.history.record(before, tag); this.setup = s; this.bump(); return true; }
  // the first lock that the change from a to b breaks, as a sentence ('' when none)
  why(a, b) { if (!this.locks.size) return ''; const L = (w) => this.locked(w);
    if (this.mode === 'waves') { const A = a.waves, B = b.waves;
      if (A.src.kind !== B.src.kind && (L('source') || L('source.kind'))) return 'The light source is fixed for this task.';
      if (A.ap.kind !== B.ap.kind && (L('aperture') || L('aperture.kind'))) return 'The aperture is fixed for this task.';
      if (A.lens !== B.lens && (L('aperture') || L('lens'))) return 'The lens is fixed for this task.';
      const grp = [['src', 'source', FIELDS.src], ['ap', 'aperture', [...FIELDS.double, ...FIELDS.multi, ...FIELDS.grating, ...FIELDS.hole, ...FIELDS.wire]]];
      for (const [g, id, fs] of grp) for (const f of fs) if (A[g][f.key] !== B[g][f.key] && (L(id) || L(id + '.' + f.key) || L(f.lock))) return 'That setting (' + f.label.toLowerCase() + ') is fixed for this task.';
      if (A.L !== B.L && (L('screen') || L('screen.L') || L('distance'))) return 'The screen distance is fixed for this task.';
      for (const k of ['range', 'center', 'exposure', 'ref']) if (A.view[k] !== B.view[k] && L('view')) return 'The view of the screen is fixed for this task.';
      for (const k of Object.keys(A.show)) if (A.show[k] !== B.show[k] && (L('layers') || L(k))) return 'What is drawn is fixed for this task.';
      return ''; }
    // (a part's id locks all of it: above = n1, film = n2 and t, below = n3, light = white/laser and λ, view = θ1, the look, the wedge)
    if (this.mode === 'film') { const A = a.film, B = b.film, idx = { n1: 'n1', n2: 'n2', n3: 'n3' }, part = { n1: 'above', n2: 'film', t: 'film', n3: 'below', nm: 'light', theta: 'view', span: 'view' };
      for (const f of FIELDS.film) if (A[f.key] !== B[f.key] && (L(f.lock) || L(part[f.key]) || L(part[f.key] + '.' + f.key) || (idx[f.key] && (L(idx[f.key]) || L('indices') || L('swap'))))) return 'That setting (' + f.label.toLowerCase() + ') is fixed for this task.';
      if (A.light !== B.light && L('light')) return 'The light is fixed for this task.';
      if (A.look !== B.look && (L('look') || L('view'))) return 'The view of the film is fixed for this task.';
      if (A.graph !== B.graph && L('graph')) return 'The graph is fixed for this task.';
      return ''; }
    const A = a.pol, B = b.pol;
    if (A.scene !== B.scene && L('scene')) return 'This task stays with this set-up.';
    if (JSON.stringify(A.src) !== JSON.stringify(B.src) && (L('source') || L('source.angle'))) return 'The light source is fixed for this task.';
    if (A.nm !== B.nm && L('wavelength')) return 'The color is fixed for this task.';
    if (A.view !== B.view && L('view')) return 'The view is fixed for this task.';
    const ia = A.els.map((e) => e.id).join(), ib = B.els.map((e) => e.id).join(); if (ia !== ib && L('add')) return 'Nothing can be added or taken away in this task.';
    if (ia !== ib && this.allow) for (const e of B.els) if (!A.els.some((x) => x.id === e.id) && !this.allow.includes(e.kind)) return 'That kind of element is not part of this task.';
    for (const e of A.els) { const f = B.els.find((x) => x.id === e.id); if (!f) { if (L(e.id)) return 'That element is part of the task.'; continue; } if (f.angle !== e.angle && (L(e.id) || L(e.id + '.angle') || L('angle'))) return 'That element’s angle is fixed for this task.'; }
    const ra = A.reflect, rb = B.reflect; if (ra.theta !== rb.theta && (L('incidence') || L('surface') || L('surface.theta'))) return 'The angle of incidence is fixed for this task.';
    if (ra.n2 !== rb.n2 && (L('material') || L('surface'))) return 'The material is fixed for this task.'; if (ra.src !== rb.src && L('source')) return 'The light is fixed for this task.';
    if (ra.glasses !== rb.glasses && L('glasses')) return 'The sunglasses are fixed for this task.';
    if (JSON.stringify(A.show) !== JSON.stringify(B.show) && L('layers')) return 'What is drawn is fixed for this task.';
    return ''; }
  // a number typed or slid, in the units shown (group: src, ap, screen, view, pol element id, psrc, reflect, beam)
  setField(group, key, shown) { const v = Number(shown); if (!isFinite(v)) return false; const m = this.mode;
    if (m === 'waves') { const fs = group === 'ap' ? FIELDS[this.setup.waves.ap.kind] : FIELDS[group]; const f = (fs || []).find((x) => x.key === key); if (!f) return false; const si = v / f.k;
      return this.edit((s) => { if (group === 'screen') s.waves.L = si; else if (group === 'view') s.waves.view[key] = si; else s.waves[group][key] = si; }, 'f.' + group + '.' + key); }
    if (group === 'film') { const f = FIELDS.film.find((x) => x.key === key); if (!f) return false; return this.edit((s) => { s.film[key] = v / f.k; }, 'f.film.' + key); }
    if (group === 'psrc') return this.edit((s) => { s.pol.src[key] = v; }, 'f.psrc.' + key);
    if (group === 'reflect') return this.edit((s) => { s.pol.reflect[key] = v; }, 'f.reflect.' + key);
    if (group === 'beam') return this.edit((s) => { s.pol.nm = v; }, 'f.beam');
    return this.edit((s) => { const e = s.pol.els.find((x) => x.id === group); if (e) e[key] = ((v % 180) + 180) % 180; }, 'f.' + group); }
  // a choice: (waves) source kind, a named laser, aperture kind, lens, a layer; (pol) source kind, turn, scene, material, light, glasses, view, a layer
  choose(what, value) { const m = this.mode;
    if (m === 'film') return this.edit((s) => { const f = s.film;
      if (what === 'material') { const [i, key] = String(value).split(':'), mt = Film.material(key); if (mt && ['1', '2', '3'].includes(i)) { f['n' + i] = mt[2]; f['m' + i] = mt[0]; } }
      else if (what === 'swap') { [f.n1, f.n3] = [f.n3, f.n1]; [f.m1, f.m3] = [f.m3, f.m1]; }
      else if (what === 'light') f.light = value === 'laser' ? 'laser' : 'white'; else if (what === 'look') f.look = value; else if (what === 'graph') f.graph = value;
      // a point picked on the iridescence picture, or the wedge: its thickness (nm) and angle
      else if (what === 'probe') { if (value.t != null) f.t = Num.clamp(value.t, 0, 3000) * 1e-9; if (value.theta != null) f.theta = Num.clamp(value.theta, 0, 75); } }, what === 'probe' ? 'probe' : undefined);
    return this.edit((s) => { const w = s.waves, p = s.pol;
      if (what === 'src') w.src.kind = value; else if (what === 'named') { const n = Light.NAMED.find((x) => x.key === value); if (n) { w.src.nm = n.nm; if (n.nm2) { w.src.kind = 'two'; w.src.nm2 = n.nm2; } else if (w.src.kind === 'white' || w.src.kind === 'two') w.src.kind = 'laser'; } }
      else if (what === 'ap') { if (value !== w.ap.kind) { w.ap.kind = value; this.showPattern(w); } } else if (what === 'lens') w.lens = !!value;
      else if (what === 'layer') { const o = m === 'waves' ? w.show : p.show; o[value] = !o[value]; }
      else if (what === 'psrc') p.src.kind = value; else if (what === 'turn') p.src.turn = value; else if (what === 'scene') p.scene = value;
      else if (what === 'material') { const mt = MATERIALS2.find((x) => x[0] === value); if (mt) p.reflect.n2 = mt[2]; } else if (what === 'light') p.reflect.src = value; else if (what === 'glasses') p.reflect.glasses = !p.reflect.glasses;
      else if (what === 'view') p.view = value; }); }
  // the piece of screen shown, when it would miss this aperture's pattern (or show it as a speck): one that fits. Not in a task that fixes the view.
  showPattern(w) { if (this.locked('view')) return; const v = w.view, r = Setup.autoRange(w), k = r / v.range; if (k > 1.25 || k < 0.3) { v.range = r; v.center = 0; } }
  // polarization elements
  addPol(kind) { if (this.setup.pol.els.length >= Setup.MAX_POL) { this.say('The beam holds ' + Setup.MAX_POL + ' elements.'); return null; } if (this.task && (this.locked('add') || (this.allow && !this.allow.includes(kind)))) { this.say('Nothing can be added in this task.'); return null; }
    let id = null; const ok = this.edit((s) => { const letter = kind === 'polarizer' ? 'p' : 'w', have = new Set(s.pol.els.map((e) => e.id)); for (let i = 1; !id; i++) if (!have.has(letter + i)) id = letter + i;
      const last = s.pol.els[s.pol.els.length - 1]; s.pol.els.push({ id, kind, angle: last ? (last.angle + 30) % 180 : 0 }); s.pol.scene = 'chain'; });
    if (ok) this.sel = id; return ok ? id : null; }
  removePol(id) { const ok = this.edit((s) => { s.pol.els = s.pol.els.filter((e) => e.id !== id); }); if (ok && this.sel === id) this.sel = null; return ok; }
  canRemove(id) { return !this.task || (!this.locked('add') && !this.locked(id)); }
  select(id) { if (id !== this.sel) { this.sel = id; this.bump(); } }
  undo() { if (this.mode === 'rays') return this.bench.undo(); const now = JSON.stringify(this.snapState()), back = this.history.undo(now); if (back == null) return false; const o = JSON.parse(back); this.setup = { ...this.setup, waves: o.waves, pol: o.pol, film: o.film || this.setup.film }; this.bump(); return true; }
  redo() { if (this.mode === 'rays') return this.bench.redo(); const now = JSON.stringify(this.snapState()), fw = this.history.redo(now); if (fw == null) return false; const o = JSON.parse(fw); this.setup = { ...this.setup, waves: o.waves, pol: o.pol, film: o.film || this.setup.film }; this.bump(); return true; }
  get canUndo() { return this.mode === 'rays' ? this.bench.history.canUndo : this.history.canUndo; }
  get canRedo() { return this.mode === 'rays' ? this.bench.history.canRedo : this.history.canRedo; }

  // ---- the Values switch (Waves, Polarization) and Hide rays (Rays) ----
  hide(on) { if (this.mode === 'rays') { this.bench.hide(on); this.bump(); return; } this.values = !on; this.peeks.clear(); const im = this.cover.has('images'); this.cover = new Set(on ? this.start.cover : []); this.cover.delete('images'); if (im) this.cover.add('images'); this.bump(); }
  get isHidden() { return this.mode === 'rays' ? this.bench.hidden : !this.values; }

  // ---- the screen's brightness and the cursors (Waves) ----
  // the brightness is set the way a camera's automatic exposure would: from the brightest pixel in view; then it stays put
  autoExposure() { const w = this.setup.waves, m = new WaveModel(w), v = w.view; v.ref = m.pixelPeak(v.center - v.range, v.center + v.range, 532); v.exposure = 0; this._wk = ''; }
  get exposureScale() { const v = this.setup.waves.view; if (!(v.ref > 0)) this.autoExposure(); return Math.pow(2, v.exposure) * 1.6 / this.setup.waves.view.ref; }
  cursorsHome() { const v = this.setup.waves.view; this.cursors.A = v.center - v.range * 0.43; this.cursors.B = v.center + v.range * 0.57; }
  moveCursor(which, y) { if (this.task && this.locked('tools')) return false; const v = this.setup.waves.view; this.cursors[which] = Num.clamp(y, v.center - v.range, v.center + v.range); this.bump(); return true; }
  toggleCursors() { if (this.task && this.locked('tools')) return; this.cursors.on = !this.cursors.on; if (this.cursors.on) this.cursorsHome(); this.bump(); }
  // zoom the screen about a height y0 (k > 1 shows less); pan by dy
  zoomScreen(k, y0) { const v = this.setup.waves.view, f = FIELDS.view[0], r = Num.clamp(v.range / k, f.min / f.k, f.max / f.k), c = y0 == null ? v.center : y0 - (y0 - v.center) * (r / v.range);
    return this.edit((s) => { s.waves.view.range = r; s.waves.view.center = c; }, 'zoom'); }
  panScreen(dy) { return this.edit((s) => { s.waves.view.center = s.waves.view.center - dy; }, 'pan'); }

  // ---- the polarization clock and camera ----
  play(on) { const was = this.clock.playing; this.clock.playing = on == null ? !was : !!on; if (this.clock.playing !== was) this.outbox.push({ name: this.clock.playing ? 'run-start' : 'pause' }); this.bump(); }
  tick(dt) { if (!this.clock.playing || this.mode !== 'pol') return false; this.clock.t += Math.min(dt, 0.1); this.dirty = true; return true; }
  setView(d) { return this.choose('view', d === '3d' ? '3d' : '2d'); }
  // Shift+drag in the 3D view: slide the beam with the pointer (d from PolRenderer.slideBy). Only pan3 moves: not the set-up,
  // the summary, the share link or what has changed; ⤡ and a new preset put it back. A task's lock=view stops it.
  slide(d) { if (!this.is3d || (this.task && this.locked('view'))) return false; const q = this.pan3; let p = { x: q.x + d.x, y: q.y + d.y, z: q.z + d.z };
    const L = Math.hypot(p.x, p.y, p.z), most = 2.5 * 14; if (L > most) p = { x: p.x * most / L, y: p.y * most / L, z: p.z * most / L }; this.pan3 = p; this.bump(); return true; }
  get is3d() { return this.mode === 'pol' && this.setup.pol.scene === 'chain' && this.setup.pol.view === '3d'; }

  // ---- opening the page: what the address asks for (TaskLink.read). Old ray links open exactly as before. ----
  open(k) { const b = this.bench;
    if (k.setup) this.applySetup(k.setup);
    else if (k.lab || (k.preset && PRESET(k.preset))) { const sc = TaskLink.rayScene(k); this.mode = 'rays'; if (sc) { b.replace(sc); if (!k.lab || !Scene.decode(k.lab)) this.presetKey.rays = PRESET(k.preset) ? k.preset : null; } else b.loadPreset('lens'); }
    else if (k.preset && MODE_PRESET(k.preset)) { const p = MODE_PRESET(k.preset); this.mode = p.mode; this.loadMode(p.mode, p.key, true); }
    else if (k.mode && k.mode !== 'rays') this.mode = k.mode;
    else { this.mode = 'rays'; b.loadPreset('lens'); this.presetKey.rays = 'lens'; }
    if (this.mode === 'rays' && b.scene.isEmpty && !k.setup) { b.loadPreset('lens'); this.presetKey.rays = 'lens'; }
    // hide=1 (or any other value, as the old links had it) hides the rays; in the other modes it hides the values
    if (k.task ? k.hidden : k.rayHide) { if (this.mode === 'rays') b.hide(true); else this.values = false; }
    if (!k.values) this.values = false;
    if (k.view === '3d' || k.view === '2d') { this.setup.pol.view = k.view; this._pk = ''; }
    if (k.preset && MODE_PRESET(k.preset) && MODE_PRESET(k.preset).values === false && !k.task) { this.values = false; this.quiz = true; }
    if (k.task) { this.task = { setup: this.setupNow() }; this.locks = new Set(['mode', ...k.lock]); this.allow = k.allow;
      b.locks = new Set(k.lock); b.allow = k.allow; b.settle(); }
    else if (k.lock.length) { this.locks = new Set(k.lock); b.locks = new Set(k.lock); b.settle(); }
    for (const w of k.hide) { this.hideKeys.add(w); if (w === 'values') this.values = false; for (const m of ['waves', 'pol']) if (w in this.setup[m].show) this.setup[m].show[w] = false; }
    for (const w of k.show) { this.hideKeys.delete(w); for (const m of ['waves', 'pol']) if (w in this.setup[m].show) this.setup[m].show[w] = true; }
    b.eye = k.show.includes('eye'); b.power = k.show.includes('power'); this.note = k.note; this.cover = new Set([...k.cover].filter((w) => !this.hideKeys.has(w))); if (k.cursors != null) this.cursors.on = k.cursors;
    this.start = { cover: new Set(this.cover), cursors: this.cursors.on };
    b.history.clear(); this.history.clear(); this.cursorsHome(); this.setStage(k.stage, k);
    // a set-up in the link (or a page's stage) is what Start over goes back to, rather than a preset
    if (!k.task && (k.setup || this.stage)) { this.home = { setup: Setup.clone(this.setupNow()), mode: this.mode, key: this.presetKey[this.mode], hidden: this.isHidden }; if (k.setup && !(Setup.normalize(k.setup).preset)) this.home.key = this.presetKey[this.mode] = null; }
    this.bump(); return this; }

  // ---- tasks: the setup the task started from, Start over, a saved setup ----
  get atHome() { return !this.task && this.home && this.home.mode === this.mode ? this.home : null; }
  get homeChanged() { const h = this.atHome; return !!h && Setup.diff(Setup.normalize(h.setup), Setup.normalize(this.setupNow())).count > 0; }
  // (a set-up from the link: as it opened, its covers and hidden numbers too; one undo step)
  goHome() { const h = this.home, s = Setup.normalize(h.setup), b = this.bench; if (h.mode === 'rays') { b.replace(Scene.from(s.rays)); b.hide(h.hidden); } else { this.history.record(JSON.stringify(this.snapState())); this.setup = { ...this.setup, [h.mode]: s[h.mode] }; this.values = !h.hidden; }
    this.presetKey[h.mode] = h.key; this.sel = null; this.peeks.clear(); this.clock.t = 0; this.cover = new Set(this.start.cover); this.cursors.on = this.start.cursors; this.cursorsHome(); }
  restart() { if (this.task) { this.applySetup(this.task.setup, true); this.cover = new Set(this.start.cover); this.cursors.on = this.start.cursors; } else if (this.atHome) this.goHome(); else if (this.mode === 'rays') { if (this.presetKey.rays) this.bench.loadPreset(this.presetKey.rays); else this.bench.clear(); }
    else { const k = this.presetKey[this.mode]; if (k) this.loadMode(this.mode, k); } this.bump(); }
  applySetup(o, quiet) { const s = Setup.normalize(o); this.mode = s.mode; this.setup = { ...this.setup, waves: s.waves, pol: s.pol, film: s.film };
    if (s.mode === 'rays' && s.rays) { const sc = Scene.from(s.rays); if (this.bench.ruled) this.bench.force(sc); else { this.bench.replace(sc); this.bench.history.clear(); } }
    if (s.mode === 'waves' && !(s.waves.view.ref > 0)) this.autoExposure(); if (s.preset) this.presetKey[s.mode] = s.preset;
    this.history.clear(); this.cursorsHome(); this.sel = null; this.clock.t = 0; this.bump(); }
  // (in a task, a saved setup that breaks the task's locks, or holds a part allow= forbids, is refused: the bench stays as it is)
  loadSaved(code) { const o = typeof code === 'string' ? Setup.decode(code) : code; if (!o) return false; const s = Setup.normalize(o);
    if (this.task) { if (s.mode !== this.task.setup.mode) return false; const t = Setup.normalize(this.task.setup);
      if (s.mode === 'rays') { if (this.bench.ruled && RayRules.check(Scene.from(t.rays || {}), Scene.from(s.rays || {}), this.bench.locks, this.bench.allow)) return false; }
      else if (this.why(t, s)) return false; }
    this.applySetup(s, true); return true; }
  // the bench as a setup (the share code of the mode in use)
  setupNow() { const s = { v: 1, mode: this.mode, waves: this.setup.waves, pol: this.setup.pol, film: this.setup.film }; if (this.mode === 'rays') s.rays = this.bench.scene.toJSON(); return s; }
  code() { return Setup.encode(this.setupNow()); }

  // ---- the state summary (docs/BENCH-TASKS.md; this bench's format is in the README) ----
  summary() { const s = this.setupNow(), r6 = Num.r6, base = { v: 1, lab: 'optics-lab', mode: this.mode, preset: this.presetKey[this.mode] || null };
    const changed = this.task ? Setup.diff(Setup.normalize(this.task.setup), Setup.normalize(s)) : { ids: [], count: 0 };
    if (this.mode === 'rays') { const b = this.bench, r = b.result, L = b.scene.labels(), cm = (x) => (x == null || !isFinite(x) ? null : r6(x / 100));
      const images = b.hidden ? [] : r.images.map((im) => { const obj = im.foot ? b.scene.get(im.src) : null, hp = obj ? V.dot(V.sub(im.p, im.foot), obj.across) : null;
        return { no: im.no, kind: im.kind, focus: !!im.focus, x: cm(im.p.x), y: cm(im.p.y), by: im.el != null ? String(im.el) : null, byLabel: L.get(im.el) || null, from: im.src != null ? String(im.src) : null, s: cm(im.s), sPrime: cm(im.sp), m: im.m == null ? null : r6(im.m), ...(obj ? { upright: hp >= 0, height: cm(Math.abs(hp)) } : {}) }; });
      return { ...base, hidden: b.hidden, opts: { ...b.scene.opts }, parts: b.scene.els.map((e) => ({ ...RayRules.si(e), label: L.get(e.id) })), derived: { images, rays: r.paths.length, tir: r.stats.tir || 0, spots: b.hidden ? [] : r.spots.slice(0, 40).map((p) => ({ on: String(p.el), x: cm(p.q.x), y: cm(p.q.y), lambda: p.nm ? r6(p.nm * 1e-9) : null })) },
        run: { running: false, t: 0, ended: false }, changed }; }
    const parts = Setup.parts(s).map((p) => { const o = {}; for (const [k, v] of Object.entries(p)) o[k] = typeof v === 'number' ? r6(v) : v; return o; }), round = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? r6(v) : v)));
    if (this.mode === 'waves') { const d = this.waves.derived(), c = this.cursors, v = this.setup.waves.view;
      const cur = c.on ? { A: r6(c.A), B: r6(c.B), dy: r6(c.B - c.A), thetaA: r6(Math.atan2(c.A, this.setup.waves.L) * 180 / Math.PI) } : null;
      return { ...base, values: this.values, parts, derived: round(d), view: { center: r6(v.center), range: r6(v.range), exposure: r6(v.exposure) }, run: { running: false, t: 0, ended: false }, changed, tools: { cursors: cur } }; }
    if (this.mode === 'film') { const d = this.film.derived(); return { ...base, values: this.values, parts, derived: d, view: { look: this.setup.film.look, graph: this.setup.film.graph }, run: { running: false, t: 0, ended: false }, changed }; }
    return { ...base, values: this.values, view: this.setup.pol.view, parts, derived: this.pol.derived(), run: { running: this.clock.playing, t: r6(this.clock.t), ended: false }, changed }; }
}
