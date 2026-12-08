// =====================================================================
// Task mode -- Energy Track as the bench for a graded task (docs/BENCH-TASKS.md, protocol version 1).
// The bench never grades: it opens set up for the task, lets the student change only what the task
// allows, and tells the page around it what is on the bench. The page decides whether the goal is met.
//
//   ?task=1                 task mode (without it nothing in this file is used)
//   &setup=<code>           the starting set-up: base64url of JSON, the share link's fields as a plain object
//                           { track, rider, loop, radius, angle, mass, along | height, speed, zero, friction, landing, points,
//                           graph, values, hide } (see README "Task mode"); also the share link's own ?track=… text, base64url
//   &lock=a,b               words (track, shape, loop, radius, angle, rider, mass, start, speed, zero, friction, landing, all),
//                           part ids (1: the track, 2: the rider) or one setting of a part (2.mass, 1.radius)
//   &show=a,b / &hide=a,b   energies, values, forces, velocity, eline, height, trail, graphs, results, events, speed,
//                           normal, clock, info
//   &allow=                 read and ignored: nothing can be added to this bench
//
// TaskParams reads the address, TaskSetup reads a setup code, TaskRules says what may change (and takes back,
// whatever made it, any change that breaks a lock), BenchSummary writes the state summary the page's goal tests read.
// =====================================================================
const TaskParams = {
  read(search) { const none = { on: false, setup: null, allow: null, lock: [], show: [], hide: [] };
    let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return none; }
    const list = (k) => (q.has(k) ? String(q.get(k)).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) : null);
    return { on: /^(1|true|yes)$/i.test(q.get('task') || ''), setup: q.get('setup'), allow: list('allow'), lock: list('lock') || [], show: list('show') || [], hide: list('hide') || [] }; },
};

const TaskSetup = {
  // base64url <-> text (UTF-8), in plain JavaScript
  unb64(code) { const s = String(code).replace(/-/g, '+').replace(/_/g, '/'), bin = atob(s + '==='.slice((s.length + 3) % 4)); return decodeURIComponent(escape(bin)); },
  b64(text) { return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  // a setup code -> the share link's fields as a plain object, or null for nonsense (never an error)
  read(code) { if (typeof code !== 'string' || !code || code.length > 20000) return null; let txt;
    try { txt = TaskSetup.unb64(code); } catch (e) { return null; } txt = txt.trim();
    if (txt[0] === '{') { let o; try { o = JSON.parse(txt); } catch (e) { return null; } return o && typeof o === 'object' && !Array.isArray(o) && Object.prototype.hasOwnProperty.call(PRESETS, o.track) ? o : null; }
    // the share link's own address form, ?track=…&rider=…
    let q; try { q = new URLSearchParams(txt.replace(/^[^?]*\?/, '')); } catch (e) { return null; } if (!Object.prototype.hasOwnProperty.call(PRESETS, q.get('track') || '')) return null;
    const o = {}; for (const [k, v] of q) o[k] = v; return o; },
  encode(o) { return TaskSetup.b64(JSON.stringify(o)); },
};

class TaskRules {
  // what each lock word fixes. The settings: track (which ready-made track), shape (its points; the loop's kind), loop
  // (perfect circle or spline), radius (the circle loop's r), rider, mass, start (where it starts), speed (v0), zero
  // (the zero of U_g), friction (on or off, and μk), landing (lose or keep energy)
  // (angle: the Ramp's slope)
  static KEYS = ['track', 'shape', 'loop', 'radius', 'angle', 'rider', 'mass', 'start', 'speed', 'zero', 'friction', 'landing'];
  static WORDS = { track: ['track', 'shape', 'loop', 'radius', 'angle'], shape: ['shape', 'loop'], start: ['start'], height: ['start'], speed: ['speed'], v0: ['speed'], mu: ['friction'] };
  // the parts: 1 the track (with its friction), 2 the rider
  static PARTS = { 1: ['track', 'shape', 'loop', 'radius', 'angle', 'friction', 'landing'], 2: ['rider', 'mass', 'start', 'speed'] };
  // the share link's fields and the setting each belongs to (and its part, for `changed`)
  static FIELDS = { track: 'track', points: 'shape', loop: 'loop', radius: 'radius', angle: 'angle', rider: 'rider', mass: 'mass', along: 'start', speed: 'speed', zero: 'zero', friction: 'friction', landing: 'landing' };
  static PART_OF = { track: 1, shape: 1, loop: 1, radius: 1, angle: 1, friction: 1, landing: 1, rider: 2, mass: 2, start: 2, speed: 2 };
  static LOOKS = ['energies', 'values', 'forces', 'velocity', 'eline', 'height', 'trail', 'graphs', 'results', 'events', 'speed', 'normal', 'clock', 'info'];
  static NO = 'That is fixed for this task.';
  constructor(p) { p = p || {}; this.locked = new Set(); const add = (keys) => { for (const k of keys) this.locked.add(k); };
    for (const w of p.lock || []) { const m = /^(\d+)(?:\.(\w+))?$/.exec(w);
      if (m) { const part = TaskRules.PARTS[m[1]]; if (!part) continue; if (!m[2]) add(part); else { const k = (TaskRules.WORDS[m[2]] || [m[2]]).filter((x) => part.includes(x)); add(k); } }
      else if (w === 'all') add(TaskRules.KEYS); else if (TaskRules.WORDS[w]) add(TaskRules.WORDS[w]); else if (TaskRules.KEYS.includes(w)) this.locked.add(w); }
    const look = (w) => (w === 'v' ? 'velocity' : w === 'nums' ? 'values' : w === 'energy' ? 'energies' : w);
    this.hidden = new Set((p.hide || []).map(look).filter((k) => TaskRules.LOOKS.includes(k)));
    this.shown = new Set((p.show || []).map(look).filter((k) => TaskRules.LOOKS.includes(k) && !this.hidden.has(k))); }
  can(key) { return !this.locked.has(key); }
  hides(look) { return this.hidden.has(look); }
  shows(look) { return this.shown.has(look); }
  // Is the change from fields `a` to fields `b` (Link.fields) allowed? The catch-all behind every change, whatever made it.
  // (The start moves along with a reshaped track or a new loop radius: then only its own lock counts if the track kept its shape.)
  lawful(a, b) { const same = (k) => JSON.stringify(a[k]) === JSON.stringify(b[k]);
    for (const [f, key] of Object.entries(TaskRules.FIELDS)) { if (same(f) || this.can(key)) continue;
      if (f === 'along' && !['track', 'points', 'loop', 'radius', 'angle'].every(same)) continue; return false; }
    return true; }
  // what has changed since the set-up: "2.start", "1.shape", "zero"
  static changes(a, b) { const keys = [], ids = new Set();
    for (const [f, key] of Object.entries(TaskRules.FIELDS)) { if (JSON.stringify(a[f]) === JSON.stringify(b[f])) continue; const id = TaskRules.PART_OF[key]; keys.push(id ? id + '.' + key : key); if (id) ids.add(id); }
    return { count: keys.length, ids: [...ids], keys }; }
  // Every way the Sim can be changed goes through here: a change to a locked setting is refused before it is made (with a note),
  // and after any change the fields are compared with those before it and the whole change is taken back if it broke a lock.
  static METHODS = { choose: () => 'track', movePoint: () => 'shape', insertAt: () => 'shape', removePoint: () => 'shape', setPoints: () => 'shape', setLoopMode: () => 'loop',
    setRelease: () => 'start', setHeight: () => 'start', setRider: () => 'rider', setSoftLanding: () => 'landing', setFriction: () => 'friction',
    set: (k) => ({ m: 'mass', v0: 'speed', r: 'radius', th: 'angle', mu: 'friction', y0: 'zero' })[k] };
  guard(sim) { const R = this;
    for (const [name, keyOf] of Object.entries(TaskRules.METHODS)) { const f = sim[name].bind(sim);
      sim[name] = (...args) => { if (sim.trusted || sim.guarding) return f(...args); const key = keyOf(...args); if (key && !R.can(key)) { sim.say(TaskRules.NO); return false; }
        const before = Link.fields(sim, false, true); sim.guarding = true; let out; try { out = f(...args); } finally { sim.guarding = false; }
        if (!R.lawful(before, Link.fields(sim, false, true))) { sim.load(before); sim.say(TaskRules.NO); return false; } return out; }; } }
}

// ---- the state summary (plain JSON, for goal tests; see README "Task mode") ----
const BenchSummary = {
  // six significant figures, and no -0 or 1e-17 crumbs
  n(x) { return typeof x !== 'number' || !isFinite(x) ? null : Math.abs(x) < 1e-9 ? 0 : Number(x.toPrecision(6)); },
  v(p) { return { x: BenchSummary.n(p.x), y: BenchSummary.n(p.y) }; },
  SYM: { weight: 'F_G', normal: 'F_N', kinetic: 'f_k', static: 'f_s' },
  KIND: { weight: 'gravity', normal: 'normal', kinetic: 'kinetic', static: 'static' },
  EVENT: { leave: 'left-the-track', end: 'off-the-end', land: 'landed', ground: 'hit-the-ground', turn: 'turning-point', apex: 'top-of-flight', done: 'stopped', marker: 'end-of-ramp' },
  // the track's crests (right side up) and dips, from its sampling
  extremes(tr) { const S = tr.S, hills = [], dips = [];
    for (let j = 1; j + 1 < S.length; j++) { const a = S[j - 1], q = S[j], b = S[j + 1]; const up = tr.geo(q.u).N.y > 0.5; if (!up) continue;
      if (q.y >= a.y && q.y > b.y && q.y - Math.min(...S.slice(Math.max(0, j - 40), j + 41).map((x) => x.y)) > 0.05) hills.push({ x: q.x, y: q.y });
      if (q.y <= a.y && q.y < b.y) dips.push({ x: q.x, y: q.y }); }
    return { hills, dips }; },
  track(s) { const n = BenchSummary.n, v = BenchSummary.v, tr = s.track, S = tr.S, P = s.preset; let lo = S[0], hi = S[0]; for (const q of S) { if (q.y < lo.y) lo = q; if (q.y > hi.y) hi = q; }
    const ends = [0, tr.T].map((u) => { const g = tr.geo(u); return { x: n(g.p.x), y: n(g.p.y) }; }), ex = BenchSummary.extremes(tr), L = tr.loop;
    return { id: 1, kind: 'track', preset: s.key, name: P.name, custom: !!s.custom, shape: s.loopMode === 'circle' ? 'circle-loop' : s.ramp ? 'ramp' : 'spline', points: s.loopMode === 'circle' || s.ramp ? null : tr.pts.map(v),
      length: n(tr.len), lowest: { x: n(lo.x), y: n(lo.y) }, highest: { x: n(hi.x), y: n(hi.y) }, ends, hills: ex.hills.map(v), dips: ex.dips.map(v),
      loop: L ? { x: n(L.x), top: n(L.y), bottom: n(L.bottom), r: n(L.r), exact: !!L.exact } : null, ramp: BenchSummary.ramp(s),
      friction: !!(s.friction && !s.rolling), muK: s.friction && !s.rolling ? n(s.vals.mu) : 0, landing: s.softLanding ? 'keep' : 'lose' }; },
  // the straight ramp: its angle, its ends, the marker at the end of the straight, and from the rider's start to the marker
  // the distance along the slope, the drop h and the horizontal run dx (null if the start is past the marker); holds:
  // friction keeps the rider where it starts (tan θ ≤ μk, static friction taken equal to kinetic)
  ramp(s) { const R = s.ramp, n = BenchSummary.n; if (!R) return null; const F = R.fromStart(s.s0), mu = s.friction && !s.rolling ? s.vals.mu : 0;
    return { angle: n(R.angle), length: n(Ramp.L), top: BenchSummary.v(R.top), marker: BenchSummary.v(R.marker), bend: n(Ramp.BEND), flatY: n(R.flatY),
      slide: F ? n(F.d) : null, drop: F ? n(F.h) : null, run: F ? n(F.dx) : null, holds: s.vals.v0 === 0 && mu > 0 && Math.tan(R.rad) <= mu + 1e-12 && !!F && F.d > 0 }; },
  rider(s) { const n = BenchSummary.n, g = s.track.geo(s.track.uAt(s.s0)), R = Sim.riderOf(s.rider);
    return { id: 2, kind: 'rider', rider: s.rider, name: R ? R[2] : s.rider, rolls: s.rolling, beta: n(s.beta), clamped: s.rider === 'car', mass: n(s.vals.m),
      start: { along: n(s.s0), x: n(g.p.x), y: n(g.p.y), h: n(g.p.y - s.vals.y0), ...BenchSummary.atStart(s) }, v0: n(s.vals.v0) }; },
  // the energies at the start, with U_g from the zero as it is now (a task about the zero of U_g reads these; they do not
  // depend on the clock): K (with a rolling ball's spin), U_g = m g h, and E = K + U_g
  atStart(s) { const n = BenchSummary.n, K = 0.5 * s.vals.m * s.vals.v0 * s.vals.v0 * (1 + s.beta), U = s.vals.m * G * (s.h0 - s.vals.y0);
    return { K: n(K), Ug: n(U), E: n(K + U) }; },
  of(s, base) { const n = BenchSummary.n, v = BenchSummary.v, r = s.ride, now = r.now(), e = s.energy(now), m = s.vals.m, t = r.t;
    const past = r.rec.filter((x) => x.t <= t + 1e-9); let vmax = 0, ymax = -Infinity, ymin = Infinity; for (const x of past) { vmax = Math.max(vmax, Math.sqrt(2 * x.K / m)); ymax = Math.max(ymax, x.y); ymin = Math.min(ymin, x.y); }
    const evs = r.events.filter((x) => x.t <= t + 1e-7), first = (k) => { const x = evs.find((y) => y.kind === k); return x ? { t: n(x.t), x: n(x.r.x), y: n(x.r.y), v: n(x.d.v != null ? x.d.v : Math.sqrt(2 * x.r.K / m)) } : null; };
    const seen = r.seen || {}, mark = (k) => (seen[k] ? { n: n(seen[k].n), v: n(seen[k].v) } : null);
    return { lab: 'energy-track', v: 1, g: G, zero: n(s.vals.y0),
      parts: [BenchSummary.track(s), BenchSummary.rider(s)],
      derived: { mode: now.mode, r: v(now.p), h: n(now.p.y - s.vals.y0), v: v(now.v), speed: n(now.speed), FN: n(now.mode === 'air' ? 0 : now.n), onTrack: now.mode === 'track',
        forces: now.forces.map((f) => ({ kind: BenchSummary.KIND[f.kind] || f.kind, sym: BenchSummary.SYM[f.kind] || '?', F: v(f.F), mag: n(Math.hypot(f.F.x, f.F.y)) })),
        energy: { K: n(e.K), Krot: n(e.Kr), Ug: n(e.U), Eth: n(e.th), E: n(e.E), E0: n(s.E0), mech: n(e.K + e.Kr + e.U) }, eline: n(s.eline) },
      run: { running: !!s.playing, t: n(t), ended: !!r.done, why: r.done || null, left: first('leave'), turned: first('turn'), offEnd: first('end'),
        loop: s.loopMode === 'circle' ? { bottom: mark('bottom'), top: mark('top') } : null,
        marker: seen.marker ? { t: n(seen.marker.t), v: n(seen.marker.v), K: n(seen.marker.K), Eth: n(seen.marker.th), FN: n(seen.marker.n) } : null,   // the Ramp: as it passed the end of the straight
        vmax: n(vmax), ymax: n(isFinite(ymax) ? ymax : now.p.y), ymin: n(isFinite(ymin) ? ymin : now.p.y),
        events: evs.slice(-20).map((x) => ({ t: n(x.t), kind: BenchSummary.EVENT[x.kind] || x.kind, x: n(x.r.x), y: n(x.r.y) })) },
      changed: TaskRules.changes(base || Link.fields(s, false, true), Link.fields(s, false, true)) }; },
};
