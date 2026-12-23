// =====================================================================
// Setup -- the one format for the whole bench: presets, share links, ?setup=,
// undo in the Waves and Polarization modes, and the task protocol's setup
// and load messages. Plain JSON, SI units:
//
//   { v: 1, mode: 'rays' | 'waves' | 'pol',
//     rays:  { els: [...], opts: {...} }        (exactly what a ray Scene saves; see 30-scene.js)
//     waves: { src, ap, L, view, show }
//     pol:   { scene, nm, src, els, reflect, view, show } }
//
// The ray bench keeps its own share link (?lab=<packed scene>) exactly as
// before; a setup is only needed for the other two modes, or for a task.
// Setup.normalize fills in what is missing from the defaults and clamps every
// number to its control's range, so no link can open a state the controls
// could never reach.
// =====================================================================
const MODES = {
  rays: { label: 'Rays', note: 'An open bench for ray tracing', title: 'Ray optics: lenses, mirrors, prisms' },
  waves: { label: 'Waves', note: 'Interference and diffraction of light', title: 'Light as a wave: slits, gratings, holes' },
  pol: { label: 'Polarization', note: 'Polarizers, wave plates, Brewster’s angle', title: 'The direction of the electric field: polarizers, wave plates, reflection' },
  film: { label: 'Thin films', note: 'Soap films, oil slicks, coatings: two reflections', title: 'Light reflected from the top and the bottom of a thin film: in step or out of step' },
};
const MODE_KEYS = Object.keys(MODES);

// Every number a student can set: { key, label, tex, unit, k (shown = SI × k), min, max, step (shown units), lock (the task word that fixes it), log (a log slider) }
const FIELDS = {
  src: [{ key: 'nm', label: 'Wavelength', tex: '\\lambda', unit: 'nm', k: 1, min: 380, max: 750, step: 0.1, lock: 'wavelength' },
    { key: 'nm2', label: 'Second line', tex: '\\lambda_2', unit: 'nm', k: 1, min: 380, max: 750, step: 0.1, lock: 'wavelength' },
    { key: 'sep', label: 'Separation', tex: '\\alpha', unit: 'µrad', k: 1e6, min: 0.1, max: 5000, step: 0.01, lock: 'separation', log: true }],
  single: [{ key: 'a', label: 'Slit width', tex: 'a', unit: 'mm', k: 1e3, min: 0.005, max: 0.5, step: 0.001, lock: 'width', log: true }],
  double: [{ key: 'd', label: 'Slit spacing', tex: 'd', unit: 'mm', k: 1e3, min: 0.02, max: 2, step: 0.001, lock: 'spacing', log: true },
    { key: 'a', label: 'Slit width', tex: 'a', unit: 'mm', k: 1e3, min: 0.005, max: 0.5, step: 0.001, lock: 'width', log: true }],
  multi: [{ key: 'N', label: 'Slits', tex: 'N', unit: '', k: 1, min: 3, max: 20, step: 1, lock: 'count' },
    { key: 'd', label: 'Slit spacing', tex: 'd', unit: 'mm', k: 1e3, min: 0.02, max: 2, step: 0.001, lock: 'spacing', log: true },
    { key: 'a', label: 'Slit width', tex: 'a', unit: 'mm', k: 1e3, min: 0.005, max: 0.5, step: 0.001, lock: 'width', log: true }],
  grating: [{ key: 'lpmm', label: 'Lines per mm', tex: '1/d', unit: '/mm', k: 1, min: 50, max: 1200, step: 1, lock: 'spacing' },
    { key: 'Ng', label: 'Lines lit', tex: 'N', unit: '', k: 1, min: 10, max: 2000, step: 1, lock: 'count', log: true }],
  hole: [{ key: 'D', label: 'Diameter', tex: 'D', unit: 'mm', k: 1e3, min: 0.01, max: 500, step: 0.001, lock: 'diameter', log: true }],
  wire: [{ key: 'w', label: 'Thickness', tex: 'w', unit: 'mm', k: 1e3, min: 0.01, max: 0.5, step: 0.001, lock: 'width', log: true }],
  screen: [{ key: 'L', label: 'Screen distance', tex: 'L', unit: 'm', k: 1, min: 0.01, max: 5, step: 0.001, lock: 'distance', log: true }],
  view: [{ key: 'range', label: 'Screen shown', tex: '\\pm', unit: 'mm', k: 1e3, min: 0.002, max: 1500, step: 0.001, lock: 'view', log: true },
    { key: 'center', label: 'Centered on', tex: 'y_c', unit: 'mm', k: 1e3, min: -1500, max: 1500, step: 0.001, lock: 'view' },
    { key: 'exposure', label: 'Brightness', tex: '', unit: 'stops', k: 1, min: -8, max: 8, step: 0.1, lock: 'view' }],
  pol: [{ key: 'angle', label: 'Axis angle', tex: '\\phi', unit: '°', k: 1, min: 0, max: 180, step: 0.5, lock: 'angle', wrap: 180 }],      // (an axis at −52° is the axis at 128°: a typed number is turned round, not cut off at 0)
  psrc: [{ key: 'angle', label: 'Angle', tex: '\\phi_0', unit: '°', k: 1, min: 0, max: 180, step: 0.5, lock: 'source' },
    { key: 'ratio', label: 'Short / long axis', tex: 'b/a', unit: '', k: 1, min: 0, max: 1, step: 0.01, lock: 'source' }],
  reflect: [{ key: 'theta', label: 'Incidence', tex: '\\theta_1', unit: '°', k: 1, min: 0, max: 89.5, step: 0.1, lock: 'incidence' },
    { key: 'n2', label: 'Index', tex: 'n_2', unit: '', k: 1, min: 1.05, max: 2.6, step: 0.001, lock: 'material' }],
  beam: [{ key: 'nm', label: 'Color', tex: '\\lambda', unit: 'nm', k: 1, min: 400, max: 700, step: 1, lock: 'wavelength' }],
  // Thin films: the three indices, the thickness (stored in metres, shown in nm), the wavelength (nm), the viewing angle, the wedge
  film: [{ key: 'n1', label: 'Above', tex: 'n_1', unit: '', k: 1, min: 1, max: 2.5, step: 0.01, lock: 'above' },
    { key: 'n2', label: 'Film', tex: 'n_2', unit: '', k: 1, min: 1, max: 2.5, step: 0.01, lock: 'film' },
    { key: 'n3', label: 'Below', tex: 'n_3', unit: '', k: 1, min: 1, max: 2.5, step: 0.01, lock: 'below' },
    { key: 't', label: 'Thickness', tex: 't', unit: 'nm', k: 1e9, min: 0, max: 3000, step: 1, lock: 'thickness' },
    { key: 'nm', label: 'Wavelength', tex: '\\lambda', unit: 'nm', k: 1, min: 380, max: 750, step: 1, lock: 'wavelength' },
    { key: 'theta', label: 'Viewing angle', tex: '\\theta_1', unit: '°', k: 1, min: 0, max: 75, step: 1, lock: 'angle' },
    { key: 'span', label: 'Wedge: thickest', tex: 't_{max}', unit: 'nm', k: 1e9, min: 200, max: 5000, step: 10, lock: 'wedge' }],
};
const AP_KINDS = [['single', 'Single slit'], ['double', 'Double slit'], ['multi', 'N slits'], ['grating', 'Grating'], ['hole', 'Round hole'], ['wire', 'Wire / hair']];
const SRC_KINDS = [['laser', 'Laser'], ['two', 'Two lines'], ['white', 'White'], ['pair', 'Two point sources']];
const PSRC_KINDS = [['unpol', 'Unpolarized'], ['linear', 'Linear'], ['circular', 'Circular'], ['elliptical', 'Elliptical']];
const PEL_KINDS = [['polarizer', 'Polarizer'], ['quarter', 'Quarter-wave plate'], ['half', 'Half-wave plate']];
const MATERIALS2 = [['water', 'Water', 1.333], ['glass', 'Glass', 1.52], ['diamond', 'Diamond', 2.42]];

const Setup = {
  MAX_POL: 8,
  DEFAULT: {
    waves: { src: { kind: 'laser', nm: 632.8, nm2: 532, sep: 2.33e-4 }, ap: { kind: 'double', a: 4e-5, d: 2.5e-4, N: 5, lpmm: 600, Ng: 1000, D: 1e-4, w: 7.5e-5 }, L: 1.2, lens: false,
      view: { range: 0.022, center: 0, exposure: 0, ref: null }, show: { envelope: false, orders: false, minima: false, angles: false, waves: false } },
    pol: { scene: 'chain', nm: 532, src: { kind: 'unpol', angle: 0, ratio: 0.5, turn: 'cw' }, els: [{ id: 'p1', kind: 'polarizer', angle: 0 }, { id: 'p2', kind: 'polarizer', angle: 45 }, { id: 'p3', kind: 'polarizer', angle: 90 }],
      reflect: { n2: 1.52, theta: 56.7, src: 'unpol', glasses: false }, view: '2d', show: { components: true } },
    film: { n1: 1, n2: 1.33, n3: 1, m1: 'air', m2: 'soap', m3: 'air', t: 3.8e-7, nm: 550, light: 'white', theta: 0, look: 'one', graph: 'lambda', span: 9e-7 },
  },
  clone: (o) => JSON.parse(JSON.stringify(o)),
  field(group, key) { return (FIELDS[group] || []).find((f) => f.key === key) || null; },
  num(v, f, def) { const x = Number(v); if (v === null || v === '' || typeof v === 'boolean' || !isFinite(x)) return def; return Num.clamp(x, f.min / f.k, f.max / f.k); },
  fix(obj, group, def) { const out = {}; for (const f of FIELDS[group]) out[f.key] = Setup.num(obj && obj[f.key] != null ? obj[f.key] : def[f.key], f, def[f.key]); return out; },
  pick: (v, list, def) => (list.some((x) => x[0] === v) ? v : def),
  bool: (v, def) => (v == null ? def : !!v),

  // a full, clean setup (both new modes present; the ray scene only if one was given)
  normalize(s) { s = s && typeof s === 'object' ? s : {}; const D = Setup.DEFAULT, out = { v: 1, mode: MODES[s.mode] ? s.mode : (s.waves && !s.pol ? 'waves' : s.pol && !s.waves ? 'pol' : s.film && !s.waves && !s.pol ? 'film' : 'rays') };
    if (s.rays && typeof s.rays === 'object') out.rays = Scene.from(s.rays).toJSON();
    out.waves = Setup.waves(s.waves); out.pol = Setup.pol(s.pol); out.film = Setup.film(s.film);
    if (typeof s.preset === 'string' && s.preset.length < 40) out.preset = s.preset;
    return out; },
  waves(w) { const D = Setup.DEFAULT.waves; w = w && typeof w === 'object' ? w : {}; const src = w.src || {}, ap = w.ap || {}, view = w.view || {}, show = w.show || {};
    const out = { src: { kind: Setup.pick(src.kind, SRC_KINDS, D.src.kind), ...Setup.fix(src, 'src', D.src) },
      ap: { kind: Setup.pick(ap.kind, AP_KINDS, D.ap.kind), ...Setup.fix(ap, 'double', D.ap), ...Setup.fix(ap, 'multi', D.ap), ...Setup.fix(ap, 'grating', D.ap), ...Setup.fix(ap, 'hole', D.ap), ...Setup.fix(ap, 'wire', D.ap) },
      ...Setup.fix(w, 'screen', D), lens: !!w.lens, view: { ...Setup.fix(view, 'view', D.view), ref: Number(view.ref) > 0 && isFinite(Number(view.ref)) ? Number(view.ref) : null }, show: {} };
    out.ap.N = Math.round(out.ap.N); out.ap.Ng = Math.round(out.ap.Ng); out.ap.lpmm = Math.round(out.ap.lpmm);
    // two slits cannot overlap: the spacing is at least the width (and a whisker)
    if (out.ap.d < out.ap.a * 1.05) out.ap.d = Math.min(2e-3, out.ap.a * 1.05);
    for (const k of Object.keys(D.show)) out.show[k] = Setup.bool(show[k], D.show[k]);
    // (no piece of screen asked for: one that shows what this aperture does)
    if (!(Number(view.range) > 0)) out.view.range = Setup.autoRange(out);
    return out; },
  // half the height of screen that shows the pattern: past the first dark places of one slit, a hair or a hole, past the first
  // bright line of a grating; for a few slits the usual ±22 mm, unless their fringes would be too few or too fine in it
  autoRange(w) { const g = Setup.aperture(w), lam = w.src.nm * 1e-9, f = FIELDS.view[0], at = (s) => w.L * Math.tan(Math.asin(Math.min(0.9, s))), usual = Setup.DEFAULT.waves.view.range; let r;
    if (g.kind === 'single' || g.kind === 'wire') r = Math.max(usual, 1.7 * at(lam / (g.kind === 'wire' ? g.w : g.a))); else if (g.kind === 'hole') r = 2.5 * at(1.22 * lam / g.D) + (w.src.kind === 'pair' ? w.src.sep * w.L / 2 : 0); else if (g.grating) r = 1.35 * at(lam / g.d);
    else { const dy = lam * w.L / g.d; r = usual / dy < 2.2 || usual / dy > 14 ? 4.4 * dy : usual; }
    const p = Math.pow(10, Math.floor(Math.log10(r)) - 1); return Num.clamp(Math.round(r / p) * p, f.min / f.k, f.max / f.k); },
  pol(p) { const D = Setup.DEFAULT.pol; p = p && typeof p === 'object' ? p : {}; const src = p.src || {}, r = p.reflect || {}, ids = new Set();
    const out = { scene: p.scene === 'reflect' ? 'reflect' : 'chain', ...Setup.fix(p, 'beam', D), src: { kind: Setup.pick(src.kind, PSRC_KINDS, D.src.kind), ...Setup.fix(src, 'psrc', D.src), turn: src.turn === 'ccw' ? 'ccw' : 'cw' }, els: [],
      reflect: { ...Setup.fix(r, 'reflect', D.reflect), src: ['unpol', 's', 'p'].includes(r.src) ? r.src : 'unpol', glasses: !!r.glasses }, view: p.view === '3d' ? '3d' : '2d', show: { components: Setup.bool(p.show && p.show.components, true) } };
    for (const e of (Array.isArray(p.els) ? p.els : D.els).slice(0, Setup.MAX_POL)) { if (!e || typeof e !== 'object') continue; const kind = Setup.pick(e.kind, PEL_KINDS, 'polarizer'), letter = kind === 'polarizer' ? 'p' : 'w';
      let id = typeof e.id === 'string' && /^[pw]\d{1,2}$/.test(e.id) && !ids.has(e.id) ? e.id : null; for (let i = 1; !id; i++) if (!ids.has(letter + i)) id = letter + i; ids.add(id);
      out.els.push({ id, kind, angle: Setup.num(e.angle, FIELDS.pol[0], 0) }); }
    return out; },
  // Thin films: a material key is kept only while its index is the one set (type another n and the name goes)
  film(f) { const D = Setup.DEFAULT.film; f = f && typeof f === 'object' ? f : {}; const out = { ...Setup.fix(f, 'film', D) };
    // (no name given: the first material with that index, a film preferring soap to water)
    const guess = (i, n) => { const list = i === 2 ? ['soap', 'mgf2', 'oil', 'water', 'glass', 'air'] : ['air', 'water', 'glass', 'oil', 'mgf2', 'soap']; return list.find((k) => Math.abs(Film.material(k)[2] - n) < 5e-4) || null; };
    for (const i of [1, 2, 3]) { const n = out['n' + i], given = f['m' + i], m = Film.material(given !== undefined ? given : guess(i, n)); out['m' + i] = m && Math.abs(m[2] - n) < 5e-4 ? m[0] : null; }
    out.light = f.light === 'laser' ? 'laser' : f.light === 'white' ? 'white' : D.light; out.look = ['one', 'wedge', 'patch'].includes(f.look) ? f.look : D.look; out.graph = f.graph === 'thickness' ? 'thickness' : f.graph === 'lambda' ? 'lambda' : D.graph;
    return out; },
  // what goes into a link: only the mode in use
  pack(s) { const o = { v: 1, mode: s.mode }; o[s.mode] = s[s.mode]; if (s.preset) o.preset = s.preset; return o; },
  b64(str) { if (typeof btoa === 'function') return btoa(unescape(encodeURIComponent(str))); return Buffer.from(str, 'utf8').toString('base64'); },
  unb64(b) { if (typeof atob === 'function') return decodeURIComponent(escape(atob(b))); return Buffer.from(b, 'base64').toString('utf8'); },
  encode(s) { return Setup.b64(JSON.stringify(Setup.pack(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  // a setup code, or the ray bench's own share code (?lab=), or plain JSON: the object it stands for, or null
  decode(code) { if (typeof code !== 'string' || !code || code.length > 20000) return null; const t = code.trim();
    try { if (t[0] === '{') { const o = JSON.parse(t); return o && typeof o === 'object' ? o : null; } } catch (e) { return null; }
    try { let b = t.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; const o = JSON.parse(Setup.unb64(b)); if (!o || typeof o !== 'object') return null;
      if (Array.isArray(o.e)) { const sc = Scene.decode(t); return sc ? { v: 1, mode: 'rays', rays: sc.toJSON() } : null; }
      return o; } catch (e) { return null; } },

  // the aperture as geometry, in metres: { kind (single | double | multi | hole | wire), a, d, N, D, w }
  aperture(w) { const ap = w.ap;
    if (ap.kind === 'grating') { const d = 1e-3 / ap.lpmm; return { kind: 'multi', grating: true, d, a: d / 4.5, N: ap.Ng, lpmm: ap.lpmm }; }
    if (ap.kind === 'single') return { kind: 'single', a: ap.a, d: ap.a, N: 1 };
    if (ap.kind === 'double') return { kind: 'double', a: ap.a, d: ap.d, N: 2 };
    if (ap.kind === 'multi') return { kind: 'multi', a: ap.a, d: ap.d, N: ap.N };
    if (ap.kind === 'hole') return { kind: 'hole', D: ap.D };
    return { kind: 'wire', w: ap.w }; },
  // the fields the card shows for each part of the Waves bench
  apFields(kind) { return FIELDS[kind] || []; },

  // ---- parts, for the summary and "what changed" ----
  parts(s) { const out = [];
    if (s.mode === 'rays') { const sc = Scene.from(s.rays || {}); return sc.els.map((e) => ({ ...e.toJSON(), id: String(e.id), kind: e.type })); }
    if (s.mode === 'waves') { const w = s.waves, ap = w.ap, src = w.src;
      out.push({ id: 'source', kind: src.kind, lambda: src.nm * 1e-9, ...(src.kind === 'two' ? { lambda2: src.nm2 * 1e-9 } : {}), ...(src.kind === 'pair' ? { separation: src.sep } : {}) });
      const g = Setup.aperture(w), a = { id: 'aperture', kind: ap.kind };
      if (ap.kind === 'single') a.a = ap.a; else if (ap.kind === 'double') { a.d = ap.d; a.a = ap.a; } else if (ap.kind === 'multi') { a.N = ap.N; a.d = ap.d; a.a = ap.a; }
      else if (ap.kind === 'grating') { a.linesPerMm = ap.lpmm; a.N = ap.Ng; a.d = g.d; a.a = g.a; } else if (ap.kind === 'hole') a.D = ap.D; else a.w = ap.w;
      if (w.lens) a.lens = true; out.push(a); out.push({ id: 'screen', kind: 'screen', L: w.L }); return out; }
    if (s.mode === 'film') { const f = s.film, name = (k) => (Film.material(k) || [0, null])[1];
      out.push({ id: 'above', kind: 'medium', n: f.n1, material: name(f.m1) }, { id: 'film', kind: 'film', n: f.n2, t: f.t, material: name(f.m2) }, { id: 'below', kind: 'medium', n: f.n3, material: name(f.m3) },
        { id: 'light', kind: f.light, lambda: f.nm * 1e-9 }, { id: 'view', kind: 'view', theta: f.theta, look: f.look, ...(f.look === 'wedge' ? { span: f.span } : {}), graph: f.graph }); return out; }
    const p = s.pol; out.push({ id: 'source', kind: p.src.kind, ...(p.src.kind === 'linear' || p.src.kind === 'elliptical' ? { angle: p.src.angle } : {}), ...(p.src.kind === 'elliptical' ? { ratio: p.src.ratio } : {}), ...(p.src.kind === 'circular' || p.src.kind === 'elliptical' ? { turn: p.src.turn } : {}), lambda: p.nm * 1e-9 });
    if (p.scene === 'reflect') out.push({ id: 'surface', kind: 'surface', n1: 1, n2: p.reflect.n2, theta: p.reflect.theta, light: p.reflect.src, glasses: p.reflect.glasses });
    else for (const e of p.els) out.push({ ...e });
    return out; },
  diff(a, b) { const ids = []; if (!a || !b) return { ids, count: 0 }; if (a.mode !== b.mode) return { ids: ['mode'], count: 1 };
    const A = new Map(Setup.parts(a).map((p) => [p.id, JSON.stringify(p)])), B = new Map(Setup.parts(b).map((p) => [p.id, JSON.stringify(p)]));
    for (const [id, t] of A) if (B.get(id) !== t) ids.push(id); for (const id of B.keys()) if (!A.has(id)) ids.push(id);
    if (a.mode === 'pol' && a.pol.scene !== b.pol.scene) ids.push('scene');
    return { ids, count: ids.length }; },
};
