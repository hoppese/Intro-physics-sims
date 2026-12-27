// =====================================================================
// The set-up -- what is on the bench before the clock runs, in ONE plain
// JSON format shared by the presets, share links (?lab=) and tasks
// (?setup=). Three scenes:
//
//   turntable  a platform spinning about a vertical axle, seen from above:
//              weights on it (they can slide in or out), a ring or disk
//              dropped onto it, forces pushing it, friction at the axle
//   ramp       objects rolling (or sliding) down a ramp, side by side in lanes
//   beam       a beam on one pivot or two supports, with loads and forces
//
// Every number is clamped to its field's range when a set-up is read, so a
// bad link cannot build what the controls could not. Lengths m, masses kg,
// times s, forces N, angles a student types in degrees.
// =====================================================================

// I = c m R² for each shape about its own centre (a rod: about its middle, R = half its length)
const SHAPES = {
  disk: { c: 1 / 2, name: 'Solid disk', short: 'disk' },
  ring: { c: 1, name: 'Ring', short: 'ring' },
  hoop: { c: 1, name: 'Hoop', short: 'hoop' },
  rod: { c: 1 / 3, name: 'Rod', short: 'rod' },
  sphere: { c: 2 / 5, name: 'Solid sphere', short: 'sphere' },
  shell: { c: 2 / 3, name: 'Hollow sphere', short: 'hollow' },
  block: { c: 0, name: 'Ice block', short: 'block' },
};
// how I depends on the shape, as written in a book
const I_TEX = { disk: '\\tfrac12 MR^2', ring: 'MR^2', hoop: 'MR^2', rod: '\\tfrac1{12} ML^2', sphere: '\\tfrac25 MR^2', shell: '\\tfrac23 MR^2', block: '0' };

const G_CHOICES = [[9.8, 'Earth'], [1.62, 'Moon'], [3.71, 'Mars']];

// A field: { key (a path into the set-up or part), label, tex (its symbol), unit, min, max, step, opts (choices) }.
// `max` may be a function of the set-up (a weight cannot sit past the platform's edge).
const F = (key, label, tex, unit, min, max, step, more) => ({ key, label, tex, unit, min, max, step, ...(more || {}) });

const SCENES = {
  turntable: {
    label: 'Turntable', icon: '◎', what: 'A turntable spinning on an axle, seen from above: torque, moment of inertia, and angular momentum',
    settings: [F('platform.shape', 'Turntable', '', '', 0, 0, 0, { opts: [['disk', 'Disk'], ['ring', 'Ring'], ['rod', 'Rod']] }),
      F('platform.M', 'Mass of the turntable', 'M', 'kg', 0.1, 50, 0.1), F('platform.R', 'Radius (a rod: half its length)', 'R', 'm', 0.1, 1.2, 0.01),
      F('omega0', 'Starting angular velocity (+ is counterclockwise)', '\\omega_0', 'rad/s', -30, 30, 0.1), F('fric', 'Friction torque at the axle', '\\tau_{\\text{fr}}', 'N·m', 0, 20, 0.05),
      F('slide.at', 'Weights slide at this time', 't_{\\text{slide}}', 's', 0, 30, 0.1), F('slide.dur', 'Time the slide takes', '\\Delta t', 's', 0.1, 3, 0.05)],
    parts: {
      weight: { name: 'Weight', max: 6, fields: [F('m', 'Mass', 'm', 'kg', 0.05, 20, 0.05), F('r', 'Distance from the axle', 'r', 'm', 0, (s) => s.platform.R, 0.01),
        F('ang', 'Where around the turntable', '\\text{around}', '°', -180, 180, 1), F('to', 'Slides to this distance (same as r: it stays put)', 'r_{\\text{to}}', 'm', 0, (s) => s.platform.R, 0.01)],
        make: (s) => ({ m: 1, r: Math.round(s.platform.R * 60) / 100, ang: 0 }) },
      drop: { name: 'Dropped ring', max: 1, fields: [F('shape', 'Shape', '', '', 0, 0, 0, { opts: [['ring', 'Ring'], ['disk', 'Disk']] }), F('m', 'Mass', 'm', 'kg', 0.05, 20, 0.05),
        F('R', 'Radius', 'R', 'm', 0.05, 1.2, 0.01), F('at', 'Dropped at this time', 't_{\\text{drop}}', 's', 0, 30, 0.1)],
        make: (s) => ({ shape: 'ring', m: 1, R: Math.round(s.platform.R * 80) / 100, at: 2 }) },
      force: { name: 'Force', max: 3, fields: [F('F', 'Magnitude of the force', 'F', 'N', 0, 200, 0.5), F('r', 'Distance from the axle to where it pushes', 'r', 'm', 0, (s) => s.platform.R, 0.01),
        F('dir', 'Angle between r and F (90° pushes straight across)', '\\phi', '°', -180, 180, 1), F('pos', 'Where around the axle it pushes', '\\text{around}', '°', -180, 180, 1),
        F('at', 'Starts pushing at', 't_{\\text{on}}', 's', 0, 30, 0.1), F('dur', 'Pushes for', '\\Delta t', 's', 0.05, 60, 0.05),
        F('tilt', 'Tilt out of the turntable’s plane (+ is up, along +z); only the part in the plane turns it', '\\beta', '°', -80, 80, 1)],
        make: (s) => ({ F: 5, r: s.platform.R, dir: 90, pos: -90, at: 0, dur: 2, tilt: 0 }) },
    },
  },
  ramp: {
    label: 'Ramp', icon: '◢', what: 'Objects rolling down a ramp side by side: a race between shapes, v = Rω, and energy split between moving and spinning',
    settings: [F('ramp.angle', 'Ramp angle', '\\theta', '°', 5, 45, 1), F('ramp.length', 'Length along the slope', 'L', 'm', 0.5, 5, 0.1),
      F('ramp.muS', 'Static friction coefficient', '\\mu_s', '', 0, 1.5, 0.01), F('ramp.muK', 'Kinetic friction coefficient', '\\mu_k', '', 0, 1.5, 0.01)],
    parts: Object.fromEntries(['disk', 'hoop', 'sphere', 'shell', 'block'].map((k) => [k, { name: SHAPES[k].name, max: 4, lane: true,
      fields: [F('m', 'Mass', 'm', 'kg', 0.05, 20, 0.05), F('R', k === 'block' ? 'Half its height' : 'Radius', 'R', 'm', 0.02, 0.25, 0.01)], make: () => ({ m: 1, R: 0.1 }) }])),
    lanes: 4,
  },
  beam: {
    label: 'Beam', icon: '⊥', what: 'A beam on a pivot or two supports with loads on it: static equilibrium, ΣF = 0 and Στ = 0',
    settings: [F('beam.L', 'Length of the beam', 'L', 'm', 1, 8, 0.1), F('beam.M', 'Mass of the beam', 'M', 'kg', 0, 200, 0.5), F('beam.h', 'Height of the supports', 'h', 'm', 0.2, 1.5, 0.05),
      F('pivot', 'Point the torques are taken about (from the left end)', 'x_{\\text{p}}', 'm', 0, (s) => s.beam.L, 0.05)],
    parts: {
      support: { name: 'Support', max: 2, min: 1, fields: [F('x', 'Position from the left end', 'x', 'm', 0, (s) => s.beam.L, 0.05)], make: (s) => ({ x: Math.round(s.beam.L * 10) / 20 }) },
      weight: { name: 'Load', max: 6, fields: [F('m', 'Mass', 'm', 'kg', 0.1, 200, 0.5), F('x', 'Position from the left end', 'x', 'm', 0, (s) => s.beam.L, 0.05)], make: (s) => ({ m: 10, x: Math.round(s.beam.L * 15) / 20 }) },
      force: { name: 'Force', max: 2, fields: [F('F', 'Magnitude of the force', 'F', 'N', 0, 2000, 1), F('x', 'Position from the left end', 'x', 'm', 0, (s) => s.beam.L, 0.05),
        F('dir', 'Direction, counterclockwise from +x (90° is straight up)', '\\theta', '°', -180, 180, 1)], make: (s) => ({ F: 50, x: s.beam.L, dir: 90 }) },
    },
  },
};
const SCENE_KEYS = Object.keys(SCENES);
// the defaults every set-up starts from (a scene's own part of the set-up)
const BASE = {
  turntable: () => ({ platform: { shape: 'disk', M: 4, R: 0.5 }, omega0: 0, fric: 0, slide: { at: 1.5, dur: 0.6 } }),
  ramp: () => ({ ramp: { angle: 15, length: 2, muS: 0.6, muK: 0.5 } }),
  beam: () => ({ beam: { L: 4, M: 20, h: 0.5 }, pivot: 2 }),
};
// the words `lock=` understands in each scene (besides part ids); `scene` and `view` work everywhere
const LOCK_WORDS = { turntable: ['platform', 'omega0', 'friction', 'slide', 'gravity', 'dimension'], ramp: ['ramp', 'angle', 'length', 'friction', 'gravity', 'dimension'], beam: ['beam', 'supports', 'pivot', 'gravity', 'dimension'] };
// which setting each lock word covers
const LOCK_KEYS = { platform: ['platform.shape', 'platform.M', 'platform.R'], omega0: ['omega0'], friction: ['fric', 'ramp.muS', 'ramp.muK'], slide: ['slide.at', 'slide.dur'],
  ramp: ['ramp.angle', 'ramp.length', 'ramp.muS', 'ramp.muK'], angle: ['ramp.angle'], length: ['ramp.length'], beam: ['beam.L', 'beam.M', 'beam.h'], pivot: ['pivot'], gravity: ['g'] };

const Setup = {
  VERSION: 1,
  get(o, path) { return path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o); },
  put(o, path, v) { const ks = path.split('.'), last = ks.pop(); let x = o; for (const k of ks) { if (!x[k] || typeof x[k] !== 'object') x[k] = {}; x = x[k]; } x[last] = v; },
  limit(f, s) { return typeof f === 'function' ? f(s) : f; },
  // one value through its field's limits; undefined for nonsense
  clean(f, v, s) { if (f.opts) return f.opts.some(([k]) => k === v) ? v : undefined; v = Number(v); if (typeof v !== 'number' || !isFinite(v)) return undefined;
    v = Math.max(Setup.limit(f.min, s), Math.min(Setup.limit(f.max, s), v)); return Math.round(v * 1e6) / 1e6; },
  fields(scene, kind) { const S = SCENES[scene]; return kind ? (S.parts[kind] ? S.parts[kind].fields : []) : S.settings; },
  // Any object -> a complete, clamped set-up. Unknown kinds and keys are dropped; ids are kept (and made unique).
  normalize(o) { o = o && typeof o === 'object' ? o : {}; const scene = SCENES[o.scene] ? o.scene : 'turntable', S = SCENES[scene], s = { v: Setup.VERSION, scene, g: 9.8, ...BASE[scene](), parts: [] };
    if (isFinite(Number(o.g))) s.g = Math.max(0.5, Math.min(30, Math.round(Number(o.g) * 1e4) / 1e4));
    if (o.preset && typeof o.preset === 'string') s.preset = o.preset.slice(0, 40);
    // (the platform's size first: a weight's distance is limited by it)
    const order = S.settings.slice().sort((a, b) => (typeof a.max === 'function') - (typeof b.max === 'function'));
    for (const f of order) { const v = Setup.get(o, f.key); if (v === undefined) continue; const c = Setup.clean(f, v, s); if (c !== undefined) Setup.put(s, f.key, c); }
    // kinetic friction is never stronger than static (Seth, 2026-12-07): a set-up with μk > μs (a link, a task, a saved bench) gets μk = μs
    if (scene === 'ramp' && s.ramp.muK > s.ramp.muS) s.ramp.muK = s.ramp.muS;
    const seen = new Set(), count = {}, given = new Set((Array.isArray(o.parts) ? o.parts : []).map((p) => (p && (typeof p.id === 'string' || typeof p.id === 'number') ? String(p.id) : '')).filter(Boolean));
    for (const p of Array.isArray(o.parts) ? o.parts : []) { if (!p || typeof p !== 'object' || !S.parts[p.kind]) continue; const K = S.parts[p.kind];
      const lane = !!K.lane, n = lane ? s.parts.length : (count[p.kind] || 0); if (n >= (lane ? S.lanes : K.max)) continue; count[p.kind] = (count[p.kind] || 0) + 1;
      const q = { kind: p.kind, id: '', ...K.make(s) }; for (const f of K.fields) { const v = p[f.key]; if (v === undefined) continue; const c = Setup.clean(f, v, s); if (c !== undefined) q[f.key] = c; }
      for (const f of K.fields) if (!f.opts) q[f.key] = Setup.clean(f, q[f.key], s);
      // (rope: 1 on a beam's force draws the rope it is, from where it pulls to a hook above the beam's left end)
      if (scene === 'beam' && p.kind === 'force' && p.rope) q.rope = 1;
      let id = typeof p.id === 'string' || typeof p.id === 'number' ? String(p.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12) : '';
      if (!id || seen.has(id)) id = Setup.newId(s, p.kind, new Set([...seen, ...given])); seen.add(id); q.id = id;
      if (p.kind === 'weight' && scene === 'turntable' && q.to === undefined) q.to = q.r;
      s.parts.push(q); }
    if (scene === 'beam' && !s.parts.some((p) => p.kind === 'support')) s.parts.unshift({ kind: 'support', id: Setup.newId(s, 'support', seen), x: Math.round(s.beam.L * 10) / 20 });
    return s; },
  PREFIX: { weight: 'w', drop: 'drop', force: 'f', support: 's', disk: 'r', hoop: 'r', sphere: 'r', shell: 'r', block: 'r' },
  newId(s, kind, seen) { const pre = Setup.PREFIX[kind] || 'p'; for (let i = 1; ; i++) { const id = pre === 'drop' ? (i === 1 ? 'drop' : 'drop' + i) : pre + i; if (!s.parts.some((p) => p.id === id) && !(seen && seen.has(id))) return id; } },
  clone(s) { return JSON.parse(JSON.stringify(s)); },
  part(s, id) { return s.parts.find((p) => p.id === id) || null; },
  ofKind(s, kind) { return s.parts.filter((p) => p.kind === kind); },

  // what each part is called on the bench and in the panel: { name, sub } (sub: its symbol's subscript)
  labels(s) { const out = new Map(), n = {}; const pin = Setup.ofKind(s, 'support').slice().sort((a, b) => a.x - b.x)[0], many = (k) => s.parts.filter((p) => p.kind === k).length > 1;
    for (const p of s.parts) { const i = (n[p.kind] = (n[p.kind] || 0) + 1);
      if (s.scene === 'turntable') { if (p.kind === 'weight') out.set(p.id, { name: 'Weight ' + i, sub: String(i) }); else if (p.kind === 'drop') out.set(p.id, { name: p.shape === 'disk' ? 'Dropped disk' : 'Dropped ring', sub: p.shape === 'disk' ? 'disk' : 'ring' });
        else out.set(p.id, { name: many('force') ? 'Force ' + i : 'Force', sub: many('force') ? String(i) : '' }); }
      else if (s.scene === 'ramp') { const same = s.parts.filter((q) => q.kind === p.kind).length > 1; out.set(p.id, { name: SHAPES[p.kind].name + (same ? ' ' + i : ''), sub: SHAPES[p.kind].short + (same ? ' ' + i : '') }); }
      else { if (p.kind === 'weight') { const L = String.fromCharCode(64 + i); out.set(p.id, { name: 'Load ' + L, sub: L }); } else if (p.kind === 'support') out.set(p.id, { name: many('support') ? (p === pin ? 'Pin' : 'Roller') : 'Pivot', sub: many('support') ? (p === pin ? 'pin' : 'roller') : 'pivot' });
        else if (p.rope) out.set(p.id, { name: 'Rope', sub: 'T' }); else out.set(p.id, { name: many('force') ? 'Force ' + i : 'Force', sub: many('force') ? String(i) : '' }); } }
    return out; },

  // ---- share links and tasks: the same JSON, base64url ----
  encode(s) { const o = Setup.clone(s); delete o.preset; const txt = JSON.stringify(o), b = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(txt))) : Buffer.from(txt, 'utf8').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  decode(code) { try { if (typeof code !== 'string' || !code || code.length > 20000) return null; const b = code.replace(/-/g, '+').replace(/_/g, '/');
      const txt = typeof atob === 'function' ? decodeURIComponent(escape(atob(b))) : Buffer.from(b, 'base64').toString('utf8'), o = JSON.parse(txt);
      return o && typeof o === 'object' ? Setup.normalize(o) : null; } catch (e) { return null; } },

  // What differs between two set-ups of one scene: setting groups and part ids (added, removed or changed)
  diff(a, b) { const ids = []; if (!a || !b || a.scene !== b.scene) return { count: 1, ids: ['scene'] };
    const groups = new Set(); for (const f of SCENES[b.scene].settings) if (JSON.stringify(Setup.get(a, f.key)) !== JSON.stringify(Setup.get(b, f.key))) groups.add(f.key.split('.')[0]);
    if (a.g !== b.g) groups.add('g'); ids.push(...groups);
    const A = new Map(a.parts.map((p) => [p.id, JSON.stringify(p)])), B = new Map(b.parts.map((p) => [p.id, JSON.stringify(p)]));
    for (const [id, t] of B) if (A.get(id) !== t) ids.push(id); for (const id of A.keys()) if (!B.has(id)) ids.push(id);
    return { count: ids.length, ids }; },
};
