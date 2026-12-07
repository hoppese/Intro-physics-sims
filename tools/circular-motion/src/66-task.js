// =====================================================================
// Task mode -- Circular Motion as the bench for a graded task (docs/BENCH-TASKS.md, protocol version 1).
// The bench never grades: it opens set up for the task, lets the student change only what the task allows,
// and tells the page around it what is on the bench. The page decides whether the goal is met.
//
//   ?task=1                 task mode (without it nothing in this file is used)
//   &setup=<code>           the starting set-up: base64url of the share link's settings, either as JSON
//                           { "s": "banked", "road": "icy", "mass": 1200, "radius": 60, "bank": 10, "speed": 18 }
//                           or as the share link's own query text ("s=banked&road=icy&mass=1200...") (see README)
//   &allow=                 nothing can be added to this bench, so allow= is read and ignored
//   &lock=a,b               settings by their share-link names (mass, radius, speed, bank, length, angle,
//                           bottomspeed, height), road, variant, view, settings (every setting), all
//   &show=a,b / &hide=a,b   forces, values, velocity, acceleration, components, axes, table, keys, clock, note
//
// TaskParams reads the address, TaskSetup reads a set-up code, TaskRules says what may change, BenchSummary
// writes the state summary the page's goal tests read. The situation itself never changes in a task.
// =====================================================================
const TaskParams = {
  read(search) { const none = { on: false, setup: null, allow: null, lock: [], show: [], hide: [] };
    let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return none; }
    const list = (k) => (q.has(k) ? String(q.get(k)).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) : null);
    return { on: /^(1|true|yes)$/i.test(q.get('task') || ''), setup: q.get('setup'), allow: list('allow'), lock: list('lock') || [], show: list('show') || [], hide: list('hide') || [] }; },
};

const TaskSetup = {
  VIEWS: ['3d', 'top', 'side'],
  b64(txt) { const B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', u = unescape(encodeURIComponent(txt)); let out = '';
    for (let i = 0; i < u.length; i += 3) { const n = (u.charCodeAt(i) << 16) | ((u.charCodeAt(i + 1) || 0) << 8) | (u.charCodeAt(i + 2) || 0);
      out += B[(n >> 18) & 63] + B[(n >> 12) & 63] + (i + 1 < u.length ? B[(n >> 6) & 63] : '') + (i + 2 < u.length ? B[n & 63] : ''); } return out; },
  unb64(code) { const B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; let bits = 0, n = 0, out = '';
    for (const ch of code.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')) { const k = B.indexOf(ch); if (k < 0) throw new Error('not base64'); n = (n << 6) | k; bits += 6; if (bits >= 8) { bits -= 8; out += String.fromCharCode((n >> bits) & 255); } }
    return decodeURIComponent(escape(out)); },
  // a set-up code -> { config: { key, variant, road, vals }, view, hidden, nums }, or null for nonsense (never an error)
  read(code) { if (typeof code !== 'string' || !code || code.length > 4000) return null; let txt, q;
    try { txt = TaskSetup.unb64(code).trim(); } catch (e) { return null; }
    try { if (txt[0] === '{') { const o = JSON.parse(txt); if (!o || typeof o !== 'object' || Array.isArray(o)) return null; q = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v != null && typeof v !== 'object') q.set(k, String(v)); }
      else q = new URLSearchParams(txt.replace(/^[^?]*\?/, '')); } catch (e) { return null; }
    const sim = new Sim(); if (!Link.apply(sim, '?' + q.toString())) return null;
    const view = TaskSetup.VIEWS.includes(q.get('view')) ? q.get('view') : null;
    return { config: sim.config(), view, hidden: q.get('hide') === '1' || q.get('hide') === 'true', nums: q.get('values') !== '0' }; },
  // the set-up now, as a code: the share link's settings as JSON (what a page saves and sends back with `load`)
  of(sim) { const c = sim.config(), o = { s: c.key }; if (c.variant) o.variant = c.variant; if (c.key === 'flat' || c.key === 'banked') o.road = c.road;
    for (const p of sim.sit.specs) o[Link.name(p.key)] = c.vals[p.key]; return TaskSetup.encode(o); },
  // the plain form, packed for a URL (what a page does to make setup=)
  encode(o) { return TaskSetup.b64(typeof o === 'string' ? o : JSON.stringify(o)); },
};

class TaskRules {
  // lock words for the settings: the share link's names, and the bench's own keys
  static KEYS = { mass: 'm', radius: 'r', speed: 'v', bank: 'bank', length: 'L', angle: 'angle', bottomspeed: 'vb', height: 'alt', m: 'm', r: 'r', v: 'v', l: 'L', vb: 'vb', alt: 'alt' };
  // what show= / hide= can name, and the Show chip each one is (if any)
  static LOOKS = { forces: 'forces', values: 'nums', velocity: 'v', acceleration: 'a', components: 'comps', axes: 'axes', table: null, keys: null, clock: null, note: null };
  static NO = 'That is fixed for this task.';
  constructor(p) { p = p || {}; this.words = new Set(); this.keys = new Set();
    for (const w of p.lock || []) { if (TaskRules.KEYS[w]) this.keys.add(TaskRules.KEYS[w]); else this.words.add(w); }
    this.hidden = new Set((p.hide || []).filter((k) => k in TaskRules.LOOKS));
    this.shown = new Set((p.show || []).filter((k) => k in TaskRules.LOOKS && !this.hidden.has(k))); }
  get all() { return this.words.has('all'); }
  get viewLocked() { return this.words.has('view'); }
  hides(look) { return this.hidden.has(look); }
  shows(look) { return this.shown.has(look); }
  // is the Show chip `k` (v, a, forces, comps, axes, nums) taken away?
  hidesShow(k) { return Object.entries(TaskRules.LOOKS).some(([w, c]) => c === k && this.hidden.has(w)); }
  // may `what` change? a setting's key (m, r, v, bank, L, angle, vb, alt), 'road' or 'variant'
  can(what) { if (this.all) return false; if (what === 'road' || what === 'variant') return !this.words.has(what);
    return !this.words.has('settings') && !this.keys.has(what); }
  // Is the change from config `a` to config `b` allowed? The catch-all behind every edit, whatever made it.
  lawful(a, b) { if (!a || !b || a.key !== b.key) return false; if (a.variant !== b.variant) return this.can('variant');
    if (a.road !== b.road && !this.can('road')) return false;
    for (const k of new Set([...Object.keys(a.vals), ...Object.keys(b.vals)])) if (a.vals[k] !== b.vals[k] && !this.can(k)) return false;
    return true; }
}

// ---- the task on the Sim: start, reset, load, the catch-all ----
const Task = {
  // start task mode on `sim` with the address `p` (TaskParams). The set-up is setup= or, if that is missing or
  // unreadable, the bench as it opened (a share link).
  start(sim, p, search) { const rules = new TaskRules(p), s = TaskSetup.read(p.setup);
    for (const k of Object.keys(sim.all)) sim.all[k].quiet = rules.hides('keys');      // (notes that would give a key speed away name none)
    if (s) sim.restore(s.config); else Link.apply(sim, search);
    const base = s || { config: sim.config(), view: null, hidden: sim.hidden, nums: sim.show.nums };
    sim.task = { rules, base, p, last: sim.config() }; Task.looks(sim); return sim.task; },
  // what is drawn at the start (and after Reset): the set-up's view and switches, then show= and hide=
  looks(sim) { const t = sim.task, r = t.rules, b = t.base; if (b.view) sim.cam.setView(b.view); else sim.cam.setView(sim.key === 'vertical' || sim.key === 'ferris' ? 'side' : sim.key === 'orbit' ? 'top' : '3d');
    sim.hidden = r.hides('forces') || (!r.shows('forces') && !!b.hidden); sim.show.nums = !r.hides('values') && (r.shows('values') || b.nums !== false);
    for (const [w, k] of Object.entries(TaskRules.LOOKS)) if (k && k !== 'nums') { if (r.hides(w)) sim.show[k] = false; else if (r.shows(w)) sim.show[k] = true; }
    sim.frame(); sim.bump(); },
  // a set-up code on the open bench (no task): its situation, settings, view and switches
  open(sim, su) { sim.restore(su.config); sim.cam.setView(su.view || (sim.key === 'vertical' || sim.key === 'ferris' ? 'side' : sim.key === 'orbit' ? 'top' : '3d')); sim.show.nums = su.nums !== false; sim.hide(!!su.hidden); sim.frame(); sim.bump(); },
  reset(sim) { if (!sim.task) return false; sim.restore(sim.task.base.config); sim.task.last = sim.config(); sim.notice = null; Task.looks(sim); return true; },
  // a saved set-up (the student's work) replaces the bench; it must keep the task's locks
  load(sim, code) { if (!sim.task) return false; const s = TaskSetup.read(code); if (!s || !sim.task.rules.lawful(sim.task.base.config, s.config)) return false;
    sim.restore(s.config); sim.task.last = sim.config(); return true; },
  // the catch-all: whatever changed the bench, a change that breaks a lock is taken back (with a note)
  guard(sim) { const t = sim.task; if (!t) return true; const now = sim.config();
    if (Task.same(now, t.last)) return true;
    if (t.rules.lawful(t.last, now)) { t.last = now; return true; }
    sim.restore(t.last); sim.refuse(); return false; },
  same(a, b) { return JSON.stringify(a) === JSON.stringify(b); },
};

// ---- the state summary (plain JSON, for goal tests; see README "Task mode") ----
const BenchSummary = {
  n(x) { return typeof x !== 'number' || !isFinite(x) ? null : Math.abs(x) < 1e-9 ? 0 : Number(x.toPrecision(6)); },
  v(p) { const n = BenchSummary.n; return p ? { x: n(p.x), y: n(p.y), z: n(p.z) } : null; },
  KIND: { weight: 'gravity', gravity: 'gravity', normal: 'normal', static: 'static', kinetic: 'kinetic', tension: 'tension' },
  SYM: { weight: 'F_G', gravity: 'F_G', normal: 'F_N', static: 'f_s', kinetic: 'f_k', tension: 'F_T' },
  OBJECT: { puck: 'puck', flat: 'car', banked: 'car', conical: 'ball', ferris: 'rider', orbit: 'satellite' },
  // a setting in SI (the orbit's height is set in km and its speed in km/s)
  si(sim, key, v) { return sim.key === 'orbit' && (key === 'alt' || key === 'v') ? v * 1000 : v; },
  part(sim) { const s = sim.sit, n = BenchSummary.n, o = { id: 1, kind: sim.key === 'vertical' ? (s.variant === 'loop' ? 'car' : 'ball') : BenchSummary.OBJECT[sim.key], situation: sim.key };
    if (s.variant) o.variant = s.variant; if (sim.key === 'flat' || sim.key === 'banked') Object.assign(o, { road: s.road, muS: s.mu.s, muK: s.mu.k });
    for (const p of s.specs) o[Link.name(p.key)] = n(BenchSummary.si(sim, p.key, s.vals[p.key])); return o; },
  // what has changed since the set-up: the share-link names of the settings, and road / variant
  changes(sim) { const a = sim.task ? sim.task.base.config : sim.config(), b = sim.config(), keys = [];
    if (a.variant !== b.variant) keys.push('variant'); if (a.road !== b.road) keys.push('road');
    for (const k of new Set([...Object.keys(a.vals), ...Object.keys(b.vals)])) if (a.vals[k] !== b.vals[k]) keys.push(Link.name(k));
    return { count: keys.length, ids: keys.length ? [1] : [], keys }; },
  // why the motion is not (or no longer) a steady circle, as one word: null while all is well
  why(sim) { const s = sim.sit, k = sim.key;
    if (k === 'puck') return s.done ? 'off-the-table' : s.cut ? 'cut' : null;
    if (k === 'flat') return s.done ? (/stop/.test(s.done) ? 'skid-stopped' : 'skid-off-road') : s.skid ? 'skid' : null;
    if (k === 'banked') return s.slip ? 'slides-' + s.slip : null;
    if (k === 'vertical') return s.free ? (s.variant === 'loop' ? 'left-the-track' : 'slack') : null;
    if (k === 'orbit') return s.crashed ? 'crash' : s.done ? (s.shape.bound ? 'off-the-view' : 'escape') : null;
    if (k === 'ferris') return s.event ? 'lap-bar' : null;
    return null; },
  of(sim) { const s = sim.sit, now = s.now(), N = BenchSummary.n, v = BenchSummary.v, key = sim.key, m = now.m, vert = key === 'vertical' || key === 'ferris';
    const along = (F, u) => (u ? V3.dot(F, u) : null), sp = V3.len(now.v), on = !!(now.onCircle && now.rhat);
    const forces = now.forces.map((f) => ({ kind: BenchSummary.KIND[f.kind] || f.kind, sym: BenchSummary.SYM[f.kind] || '?', by: f.by || null, F: v(f.F), mag: N(V3.len(f.F)),
      r: N(along(f.F, now.rhat)), [vert ? 't' : 'z']: N(along(f.F, vert ? now.that : now.zhat)) }));
    const sum = now.forces.reduce((a, f) => V3.add(a, f.F), V3.O);
    const d = { onCircle: on, center: v(now.c), R: N(now.R), r: v(now.p), v: v(now.v), speed: N(sp), a: v(now.a), forces, net: v(sum),
      sumFr: N(along(sum, now.rhat)), mv2r: on ? N(m * sp * sp / now.R) : null, ar: on ? N(sp * sp / now.R) : null };
    if (vert) d.sumFt = N(along(sum, now.that)); else d.sumFz = N(sum.z);
    const val = s.vals;
    if (key === 'puck') Object.assign(d, { T: N(m * val.v * val.v / val.r), cut: !!s.cut, period: N(2 * Math.PI * val.r / val.v) });
    if (key === 'flat') Object.assign(d, { fNeeded: N(s.need), fMax: N(s.most), skids: s.need > s.most + 1e-9, vmax: N(s.vmax), period: N(2 * Math.PI * val.r / val.v) });
    if (key === 'banked') { const q = s.needs; Object.assign(d, { N: N(q.n), fNeeded: N(q.f), fMax: N(s.mu.s * q.n), slides: s.slip || null, vDesign: N(s.design),
      thetaDesign: N(Math.atan(val.v * val.v / (G * val.r)) * 180 / Math.PI), period: N(2 * Math.PI * val.r / val.v) }); }
    if (key === 'conical') Object.assign(d, { radius: N(s.r), speedNeeded: N(s.speed), T: N(m * G / Math.cos(s.th)), period: N(2 * Math.PI * s.r / s.speed) });
    if (key === 'vertical') { const r = val.r, vb = val.vb, top2 = vb * vb - 4 * G * r;
      Object.assign(d, { vTopMin: N(s.vtop), vBottomMin: N(s.vbmin), makesIt: vb * vb >= 5 * G * r - 1e-9, vTop: top2 >= 0 ? N(Math.sqrt(top2)) : null,
        pullBottom: N(m * (vb * vb / r + G)), pullTop: top2 >= 0 ? N(m * (top2 / r - G)) : null }); }
    if (key === 'ferris') { const ac = val.v * val.v / val.r; Object.assign(d, { NTop: N(m * (G - ac)), NBottom: N(m * (G + ac)), vTopMax: N(s.vtop), period: N(2 * Math.PI * val.r / val.v) }); }
    if (key === 'orbit') { const c = Orbit.conic(s.p, s.vel); Object.assign(d, { height: N(now.R - Orbit.RE), vCirc: N(Math.sqrt(Orbit.GM / now.R)), vEsc: N(Math.sqrt(2 * Orbit.GM / now.R)),
      bound: c.bound, e: N(c.e), rp: N(c.rp), ra: c.bound ? N(c.ra) : null, period: c.bound ? N(c.T) : null, hitsEarth: c.rp < Orbit.RE }); }
    const why = BenchSummary.why(sim);
    return { lab: 'circular-motion', v: 1, g: G, parts: [BenchSummary.part(sim)], derived: d,
      run: { running: !!sim.playing, t: N(s.t), ended: !!s.done, why, status: s.done || s.event || null },
      changed: BenchSummary.changes(sim) }; },
};
