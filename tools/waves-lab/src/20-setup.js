// =====================================================================
// The one set-up format (presets, share links, ?setup=, undo, a task's
// starting state). Plain JSON, SI units; see the README. Setup.normalize
// fills in anything missing from the scene's default and clamps every
// number to its control's range, so a bad link cannot open a state the
// controls could never reach.
// =====================================================================
const SCENES = {
  osc: { label: 'Oscillator', note: 'Springs and pendulums: period, phase, energy, damping, resonance' },
  string: { label: 'String', note: 'Waves on a string: speed, λ = v/f, reflection, superposition, standing waves' },
  ripple: { label: 'Ripple tank', note: 'Water waves from above: two sources, slits, path difference, nodal lines' },
  sound: { label: 'Sound', note: 'Sound in a tube, harmonics in pipes, beats, the Doppler effect' },
};
const SCENE_KEYS = Object.keys(SCENES);
const PLANETS = [['earth', 'Earth', 9.8], ['moon', 'Moon', 1.62], ['mars', 'Mars', 3.71]];
const V_SOUND = 343;          // m/s, air at 20 °C

// Every number a student can set: { key, label, tex, unit, k (display = SI × k), min, max, step (display units), lock (the task word that fixes it) }
const FIELDS = {
  spring: [{ key: 'm', label: 'Mass', tex: 'm', unit: 'kg', k: 1, min: 0.1, max: 5, step: 0.01, lock: 'mass' },
    { key: 'k', label: 'Spring constant', tex: 'k', unit: 'N/m', k: 1, min: 2, max: 200, step: 0.5, lock: 'k' },
    { key: 'x0', label: 'Let go at', tex: 'x_0', unit: 'cm', k: 100, min: -25, max: 25, step: 0.5, lock: 'amplitude' },
    { key: 'b', label: 'Damping', tex: 'b', unit: 'kg/s', k: 1, min: 0, max: 60, step: 0.01, lock: 'damping' },
    { key: 'F0', label: 'Driving force', tex: 'F_0', unit: 'N', k: 1, min: 0, max: 5, step: 0.05, lock: 'drive' },
    { key: 'fd', label: 'Driving freq.', tex: 'f_d', unit: 'Hz', k: 1, min: 0.05, max: 5, step: 0.01, lock: 'drive' }],
  pendulum: [{ key: 'L', label: 'Length', tex: 'L', unit: 'm', k: 1, min: 0.1, max: 3, step: 0.01, lock: 'length' },
    { key: 'm', label: 'Mass', tex: 'm', unit: 'kg', k: 1, min: 0.05, max: 5, step: 0.01, lock: 'mass' },
    { key: 'th0', label: 'Let go at', tex: '\\theta_0', unit: '°', k: 1, min: -160, max: 160, step: 1, lock: 'amplitude' },
    { key: 'b', label: 'Damping', tex: 'b', unit: 'kg/s', k: 1, min: 0, max: 20, step: 0.01, lock: 'damping' }],
  string: [{ key: 'L', label: 'Length', tex: 'L', unit: 'm', k: 1, min: 0.5, max: 8, step: 0.01, lock: 'length' },
    { key: 'FT', label: 'Tension', tex: 'F_T', unit: 'N', k: 1, min: 1, max: 200, step: 0.1, lock: 'tension' },
    { key: 'mu', label: 'Mass per length', tex: '\\mu', unit: 'kg/m', k: 1, min: 0.005, max: 1, step: 0.001, lock: 'density' },
    { key: 'mu2', label: 'Second string μ', tex: '\\mu_2', unit: 'kg/m', k: 1, min: 0, max: 2, step: 0.001, lock: 'density' },
    { key: 'damp', label: 'Damping', tex: '\\beta', unit: '1/s', k: 1, min: 0, max: 3, step: 0.01, lock: 'damping' }],
  left: [{ key: 'f', label: 'Frequency', tex: 'f', unit: 'Hz', k: 1, min: 0.1, max: 40, step: 0.01, lock: 'frequency' },
    { key: 'A', label: 'Amplitude', tex: 'A', unit: 'cm', k: 100, min: 0.2, max: 20, step: 0.1, lock: 'amplitude' },
    { key: 'w', label: 'Pulse length', tex: '\\Delta t', unit: 's', k: 1, min: 0.02, max: 2, step: 0.01, lock: 'amplitude' }],
  right: [{ key: 'A', label: 'Amplitude', tex: 'A', unit: 'cm', k: 100, min: -20, max: 20, step: 0.1, lock: 'amplitude' },
    { key: 'w', label: 'Pulse length', tex: '\\Delta t', unit: 's', k: 1, min: 0.02, max: 2, step: 0.01, lock: 'amplitude' },
    { key: 'delay', label: 'Sent at', tex: 't', unit: 's', k: 1, min: 0, max: 10, step: 0.01, lock: 'amplitude' }],
  ripple: [{ key: 'v', label: 'Wave speed', tex: 'v', unit: 'cm/s', k: 100, min: 10, max: 50, step: 0.5, lock: 'speed' },
    { key: 'f', label: 'Frequency', tex: 'f', unit: 'Hz', k: 1, min: 1, max: 20, step: 0.05, lock: 'frequency' }],
  source: [{ key: 'x', label: 'Position', tex: 'x', unit: 'cm', k: 100, min: 0, max: 60, step: 0.1, lock: 'sources' },
    { key: 'y', label: '', tex: 'y', unit: 'cm', k: 100, min: -22, max: 22, step: 0.1, lock: 'sources' },
    { key: 'phase', label: 'Phase', tex: '\\phi', unit: '°', k: 1, min: -180, max: 180, step: 1, lock: 'phase' }],
  detector: [{ key: 'x', label: 'Position', tex: 'x', unit: 'cm', k: 100, min: 0, max: 60, step: 0.1, lock: 'detector' },
    { key: 'y', label: '', tex: 'y', unit: 'cm', k: 100, min: -22, max: 22, step: 0.1, lock: 'detector' }],
  // the screen: a flat line (its x) or a semicircle of radius R round the middle of the sources, and P's angle on it
  screen: [{ key: 'screen', label: 'Screen at', tex: 'x', unit: 'cm', k: 100, min: 5, max: 60, step: 0.5, lock: 'screen' }],
  arc: [{ key: 'R', label: 'Screen radius', tex: 'R', unit: 'cm', k: 100, min: 5, max: 60, step: 0.5, lock: 'screen' }],
  arcP: [{ key: 'th', label: 'P on the screen', tex: '\\theta', unit: '°', k: 1, min: -90, max: 90, step: 0.1, lock: 'detector' }],
  spacing: [{ key: 'd', label: 'Source spacing', tex: 'd', unit: 'cm', k: 100, min: 1, max: 40, step: 0.05, lock: 'spacing' }],
  barrier: [{ key: 'x', label: 'Barrier at', tex: 'x', unit: 'cm', k: 100, min: 5, max: 40, step: 0.1, lock: 'barrier' },
    { key: 'w', label: 'Slit width', tex: 'a', unit: 'cm', k: 100, min: 0.2, max: 15, step: 0.1, lock: 'barrier' },
    { key: 'd', label: 'Slit spacing', tex: 'd', unit: 'cm', k: 100, min: 0, max: 30, step: 0.1, lock: 'spacing' }],
  tube: [{ key: 'L', label: 'Tube length', tex: 'L', unit: 'm', k: 1, min: 0.2, max: 3, step: 0.01, lock: 'length' },
    { key: 'n', label: 'Harmonic', tex: 'n', unit: '', k: 1, min: 1, max: 6, step: 1, lock: 'harmonic' },
    { key: 'f', label: 'Speaker freq.', tex: 'f', unit: 'Hz', k: 1, min: 20, max: 2000, step: 1, lock: 'frequency' }],
  beats: [{ key: 'f1', label: 'Fork 1', tex: 'f_1', unit: 'Hz', k: 1, min: 200, max: 1000, step: 0.1, lock: 'frequency' },
    { key: 'f2', label: 'Fork 2', tex: 'f_2', unit: 'Hz', k: 1, min: 200, max: 1000, step: 0.1, lock: 'frequency' }],
  doppler: [{ key: 'f', label: 'Source freq.', tex: 'f', unit: 'Hz', k: 1, min: 10, max: 200, step: 1, lock: 'frequency' },
    { key: 'vs', label: 'Source speed', tex: 'v_s', unit: 'm/s', k: 1, min: 0, max: 600, step: 1, lock: 'speed' }],
};

const Setup = {
  DEFAULT: {
    osc: { g: 9.8, parts: [{ id: 'o1', kind: 'spring', m: 0.5, k: 20, x0: 0.12, b: 0, F0: 0, fd: 1 }] },
    string: { L: 3, FT: 12, mu: 0.3, mu2: 0, xj: 0.5, damp: 0, left: { kind: 'sine', f: 2.5, A: 0.04, w: 0.3 }, right: { kind: 'absorb', A: 0.06, w: 0.3, delay: 0 }, start: { n: 0, A: 0.05 }, marker: 1.5 },
    ripple: { v: 0.3, f: 6, sources: [{ id: 's1', x: 0.06, y: 0.06, phase: 0, on: true }, { id: 's2', x: 0.06, y: -0.06, phase: 0, on: true }], plane: false, barrier: null, P: { x: 0.4, y: 0.1 }, screen: 0.52, decay: false, snap: true },
    sound: { kind: 'tube', tube: { L: 0.8, ends: 'oo', mode: 'standing', n: 1, f: 300 }, beats: { f1: 440, f2: 443 }, doppler: { f: 40, vs: 120 } },
  },
  W: 0.6, H: 0.44,        // the ripple tank, m (x from 0 to W, y from −H/2 to H/2)
  clone: (o) => JSON.parse(JSON.stringify(o)),
  num(v, f, def) { const x = Number(v); if (!isFinite(x)) return def; return clamp(x, f.min / f.k, f.max / f.k); },
  field(group, key) { return (FIELDS[group] || []).find((f) => f.key === key); },
  fix(obj, group, def) { const out = {}; for (const f of FIELDS[group]) out[f.key] = Setup.num(obj && obj[f.key] != null ? obj[f.key] : def[f.key], f, def[f.key]); return out; },
  // a full set-up: every scene's part present and clean
  normalize(s) { s = s && typeof s === 'object' ? s : {}; const D = Setup.DEFAULT, out = { v: 1, scene: SCENES[s.scene] ? s.scene : 'osc' };
    const o = s.osc || D.osc; out.osc = { g: clamp(Number(o.g) || 9.8, 0.5, 30), parts: [] };
    const ids = new Set();
    for (const p of (Array.isArray(o.parts) ? o.parts : D.osc.parts).slice(0, 3)) { const kind = ['spring', 'hang', 'pendulum'].includes(p && p.kind) ? p.kind : 'spring';
      const base = kind === 'pendulum' ? { L: 1, m: 0.5, th0: 12, b: 0 } : { m: 0.5, k: 20, x0: 0.1, b: 0, F0: 0, fd: 1 };
      let id = typeof p.id === 'string' && /^o\d$/.test(p.id) && !ids.has(p.id) ? p.id : null; for (let i = 1; !id; i++) if (!ids.has('o' + i)) id = 'o' + i; ids.add(id);
      out.osc.parts.push({ id, kind, ...Setup.fix(p, kind === 'pendulum' ? 'pendulum' : 'spring', base) }); }
    if (!out.osc.parts.length) out.osc.parts.push(Setup.clone(D.osc.parts[0]));
    const t = s.string || D.string, DS = D.string; out.string = { ...Setup.fix(t, 'string', DS), xj: clamp(Number(t.xj) || 0.5, 0.2, 0.8), marker: 0 };
    if (out.string.mu2 > 0 && out.string.mu2 < 0.005) out.string.mu2 = 0.005;
    const lk = t.left && ['hand', 'sine', 'pulse', 'fixed'].includes(t.left.kind) ? t.left.kind : DS.left.kind, rk = t.right && ['fixed', 'free', 'absorb', 'pulse'].includes(t.right.kind) ? t.right.kind : DS.right.kind;
    out.string.left = { kind: lk, ...Setup.fix(t.left || {}, 'left', DS.left) }; out.string.right = { kind: rk, ...Setup.fix(t.right || {}, 'right', DS.right) };
    const st = t.start || {}; out.string.start = { n: clamp(Math.round(Number(st.n) || 0), 0, 8), A: clamp(Number(st.A) || 0.05, 0.005, 0.15) };
    out.string.marker = clamp(Number(t.marker != null ? t.marker : out.string.L / 2), 0, out.string.L);
    const r = s.ripple || D.ripple, DR = D.ripple; out.ripple = { ...Setup.fix(r, 'ripple', DR), sources: [], plane: !!r.plane, barrier: null, P: Setup.fix(r.P || {}, 'detector', DR.P),
      screen: r.screen == null ? null : clamp(Number(r.screen) || 0.52, 0.05, Setup.W), decay: !!r.decay, snap: r.snap !== false };
    const sids = new Set();
    for (const q of (Array.isArray(r.sources) ? r.sources : DR.sources).slice(0, 4)) { let id = typeof q.id === 'string' && /^s\d$/.test(q.id) && !sids.has(q.id) ? q.id : null; for (let i = 1; !id; i++) if (!sids.has('s' + i)) id = 's' + i; sids.add(id);
      out.ripple.sources.push({ id, ...Setup.fix(q, 'source', { x: 0.06, y: 0, phase: 0 }), on: q.on !== false }); }
    if (r.barrier && typeof r.barrier === 'object') { const b = Setup.fix(r.barrier, 'barrier', { x: 0.18, w: 0.02, d: 0.1 }); out.ripple.barrier = { x: b.x, w: b.w, d: b.d, n: r.barrier.n === 1 ? 1 : 2 };
      if (out.ripple.barrier.n === 2 && out.ripple.barrier.d < out.ripple.barrier.w + 0.004) out.ripple.barrier.d = out.ripple.barrier.w + 0.004; }
    // a semicircular screen (absent in older links: a flat screen, as before); P sits on it at angle th
    out.ripple.arc = null; if (r.arc && typeof r.arc === 'object') { const a = { R: Setup.num(r.arc.R, FIELDS.arc[0], 0.4), th: Setup.num(r.arc.th, FIELDS.arcP[0], 20) }; out.ripple.arc = a;
      // the screen goes round the sources (or slits): a radius under half their spacing would put them outside it, where
      // m ≤ d/λ no longer counts the fringes (found 2026-12-07: R = 5 cm, d = 18 cm gave five fringes beside "m ≤ 3")
      a.R = Math.max(a.R, Setup.arcMin(out.ripple));
      const F = Ripple.frame(out.ripple), q = Ripple.onArc(F, a.R, a.th * Math.PI / 180); out.ripple.P = { x: q.x, y: q.y }; }
    const u = s.sound || D.sound, DU = D.sound; out.sound = { kind: ['tube', 'beats', 'doppler'].includes(u.kind) ? u.kind : 'tube' };
    const tb = u.tube || DU.tube; out.sound.tube = { ...Setup.fix(tb, 'tube', DU.tube), ends: ['oo', 'co', 'cc'].includes(tb.ends) ? tb.ends : 'oo', mode: tb.mode === 'travel' ? 'travel' : 'standing' };
    out.sound.tube.n = Math.round(out.sound.tube.n);
    out.sound.beats = Setup.fix(u.beats || DU.beats, 'beats', DU.beats); out.sound.doppler = Setup.fix(u.doppler || DU.doppler, 'doppler', DU.doppler);
    if (typeof s.preset === 'string') out.preset = s.preset;
    return out; },
  // only the scene in use goes into a link
  pack(s) { const o = { v: 1, scene: s.scene, [s.scene]: s[s.scene] }; if (s.preset) o.preset = s.preset; return o; },
  b64(str) { if (typeof btoa === 'function') return btoa(unescape(encodeURIComponent(str))); return Buffer.from(str, 'utf8').toString('base64'); },
  unb64(b) { if (typeof atob === 'function') return decodeURIComponent(escape(atob(b))); return Buffer.from(b, 'base64').toString('utf8'); },
  encode(s) { return Setup.b64(JSON.stringify(Setup.pack(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  decode(code) { if (typeof code !== 'string' || !code || code.length > 20000) return null; try { let b = code.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; const o = JSON.parse(Setup.unb64(b)); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } },
  // the parts of the current scene, for the summary and "what changed": [{ id, kind, ...settings }]
  parts(s) { const sc = s.scene, out = [];
    if (sc === 'osc') for (const p of s.osc.parts) out.push({ ...p });
    else if (sc === 'string') { const t = s.string; out.push({ id: 'string', kind: 'string', L: t.L, FT: t.FT, mu: t.mu, mu2: t.mu2, xj: t.xj, damp: t.damp, start: t.start }); out.push({ id: 'left', kind: 'left-end', ...t.left }); out.push({ id: 'right', kind: 'right-end', ...t.right }); out.push({ id: 'marker', kind: 'marker', x: t.marker }); }
    else if (sc === 'ripple') { const r = s.ripple; out.push({ id: 'tank', kind: 'tank', v: r.v, f: r.f, plane: r.plane, decay: r.decay });
      if (!r.plane) for (const q of r.sources) out.push({ kind: 'source', ...q }); if (r.barrier) out.push({ id: 'barrier', kind: 'barrier', ...r.barrier }); out.push({ id: 'P', kind: 'detector', ...r.P, ...(r.arc ? { th: r.arc.th } : {}) }); if (r.arc) out.push({ id: 'screen', kind: 'screen', shape: 'arc', R: r.arc.R }); else if (r.screen != null) out.push({ id: 'screen', kind: 'screen', shape: 'flat', x: r.screen }); }
    else { const u = s.sound; out.push({ id: u.kind, kind: u.kind, ...u[u.kind] }); }
    return out; },
  // what differs between two set-ups: ids of the parts (and scene words) that changed
  diff(a, b) { const ids = []; if (!a || !b) return { ids, count: 0 }; if (a.scene !== b.scene) return { ids: ['scene'], count: 1 };
    // on a semicircle P is set by its angle: when the sources move, P moves with the screen, but the student has not moved it
    const key = (s, p) => JSON.stringify(s.scene === 'ripple' && s.ripple.arc && p.id === 'P' ? { th: p.th } : p);
    const A = new Map(Setup.parts(a).map((p) => [p.id, key(a, p)])), B = new Map(Setup.parts(b).map((p) => [p.id, key(b, p)]));
    for (const [id, t] of A) if (B.get(id) !== t) ids.push(id); for (const id of B.keys()) if (!A.has(id)) ids.push(id);
    if (a.scene === 'osc' && a.osc.g !== b.osc.g) ids.push('gravity'); if (a.scene === 'ripple' && a.ripple.snap !== b.ripple.snap) {}
    return { ids, count: ids.length }; },
  // the smallest semicircle radius (m): half the spacing of the two sources (or slits) and 1 cm, to the half centimetre
  arcMin(r) { const on = r.sources.filter((q) => q.on), half = r.plane ? (r.barrier && r.barrier.n === 2 ? r.barrier.d / 2 : 0) : on.length >= 2 ? Math.hypot(on[0].x - on[1].x, on[0].y - on[1].y) / 2 : 0;
    return Math.max(FIELDS.arc[0].min / FIELDS.arc[0].k, Math.min(FIELDS.arc[0].max / FIELDS.arc[0].k, Math.ceil((half + 0.01) * 200 - 1e-9) / 200)); },
  newId(list, letter) { const have = new Set(list.map((p) => p.id)); for (let i = 1; ; i++) if (!have.has(letter + i)) return letter + i; },
};
