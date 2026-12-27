// =====================================================================
// Task mode -- Momentum Bench as the bench for a graded task (docs/BENCH-TASKS.md, protocol version 1).
// The bench never grades: it opens set up for the task, lets the student change only what the task
// allows, and tells the page around it what is on the bench. The page decides whether the goal is met.
//
//   ?task=1                 task mode (without it nothing in this file is used)
//   &setup=<code>           the starting set-up: base64url of either the plain JSON form
//                           { mode, e, bodies: [...], charges: [...], view, graph, axis } (see README) or the
//                           query string of a share link (mode=track&preset=equal&bodies=...)
//   &allow=body             the student may add bodies; allow= or allow=none: nothing may be added
//   &lock=a,b               words (mass, velocity, position, size, restitution, spring, rocket, remove, view, all),
//                           body ids (b: that body not at all) or one setting of one body (b.vx)
//   &show=a,b / &hide=a,b   momentum, total, cm, forces, velocity, paths, numbers, graphs, table, bars, values,
//                           clock, zoom, elastic (the line about bouncing); shown only when asked for: axes (the table's
//                           x and y axes, a cross at the origin, each puck's position), height (an orbit's speed and height)
//
// TaskParams reads the address, TaskSetup reads a setup code, TaskRules says what may change,
// BenchSummary writes the state summary the page's goal tests read.
// =====================================================================
const TaskParams = {
  read(search) { const none = { on: false, setup: null, allow: null, lock: [], show: [], hide: [] };
    let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return none; }
    const list = (k) => (q.has(k) ? String(q.get(k)).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) : null);
    return { on: /^(1|true|yes)$/i.test(q.get('task') || ''), setup: q.get('setup'), allow: list('allow'), lock: list('lock') || [], show: list('show') || [], hide: list('hide') || [] }; },
};

const TaskSetup = {
  GRAPHS: ['momentum', 'force', 'energy', 'off'],
  KINDS: ['body', 'planet', 'star', 'craft', 'rocket'],
  b64: (txt) => btoa(unescape(encodeURIComponent(txt))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  unb64: (code) => decodeURIComponent(escape(atob(code.replace(/-/g, '+').replace(/_/g, '/')))),
  // a setup code -> { setup, view, graph, axis }, or null for nonsense (never an error)
  read(code) { if (typeof code !== 'string' || !code || code.length > 20000) return null; let txt;
    try { txt = TaskSetup.unb64(code).trim(); } catch (e) { return null; }
    if (txt[0] === '{') { let o; try { o = JSON.parse(txt); } catch (e) { return null; } return TaskSetup.plain(o); }
    // (the share-link form: the query string of a share link, with or without the address in front)
    const lab = new Lab(); if (!/(^|[?&])mode=/.test(txt) || !Link.apply(lab, '?' + txt.replace(/^[^?]*\?/, ''))) return null;
    return { setup: lab.setup, view: null, graph: undefined, axis: undefined }; },
  // the plain form -> a setup (the plain data a World is built from), every value checked and kept in range
  plain(o) { if (!o || typeof o !== 'object' || Array.isArray(o) || !MODES[o.mode]) return null; const mode = o.mode, M = MODES[mode], sp = mode === 'space', oneD = M.oneD;
    const S = setupOf(mode, PRESET(mode, o.preset) ? o.preset : PRESETS[mode][0].key), fin = (x, lo, hi, d) => { if (x == null || x === '' || typeof x === 'boolean') return d; x = Number(x); return isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
    if (Array.isArray(o.bodies)) { const list = [];
      for (const r of o.bodies.slice(0, Lab.MAX)) { if (!r || typeof r !== 'object') continue; let id = String(r.id == null ? '' : r.id).toUpperCase(); if (!NAMES.includes(id) || list.some((b) => b.id === id)) id = NAMES.find((x) => !list.some((b) => b.id === x) && !o.bodies.some((q) => q && String(q.id).toUpperCase() === x));
        if (!id) continue; const big = sp ? 1e13 : 10, b = body(NAMES.indexOf(id), fin(r.m, sp ? 1 : 0.005, sp ? 1e32 : 50, sp ? 1000 : 0.5), fin(r.R, 0, sp ? 2e9 : 0.2, M.size), fin(r.x, -big, big, 0), oneD ? 0 : fin(r.y, -big, big, 0), fin(r.vx, -Lab.VMAX(mode), Lab.VMAX(mode), 0), oneD ? 0 : fin(r.vy, -Lab.VMAX(mode), Lab.VMAX(mode), 0));
        if (oneD && r.R == null) b.R = M.size; if (!sp) b.R = Math.max(0.012, b.R);
        if (typeof r.name === 'string' && r.name.trim()) b.name = r.name.trim().slice(0, 16); if (TaskSetup.KINDS.includes(r.kind)) b.kind = r.kind;
        if (typeof r.col === 'string' && /^#[0-9a-f]{6}$/i.test(r.col)) b.col = r.col;
        const k = r.rocket; if (k && typeof k === 'object') { b.kind = 'rocket'; b.rocket = { fuel: Math.min(fin(k.fuel, 0, 1e7, 0), 0.95 * b.m), rate: fin(k.rate, 0.01, 1e5, 10), u: fin(k.u, 1, 2e7, 2000), ang: fin(k.ang, -360, 360, 0), start: fin(k.start, 0, 600, 0) }; }
        list.push(b); }
      if (!list.length) return null; S.bodies = list; S.charges = []; S.edited = true; }
    if (Array.isArray(o.charges)) S.charges = o.charges.filter((c) => c && typeof c === 'object').map((c) => ({ a: String(c.a).toUpperCase(), b: String(c.b).toUpperCase(), E: fin(c.E, 0.001, 50, 0.1), at: fin(c.at, 0, 30, 0.5) }))
      .filter((c) => c.a !== c.b && S.bodies.some((b) => b.id === c.a) && S.bodies.some((b) => b.id === c.b)).slice(0, 1);
    if (!sp) S.e = Math.round(fin(o.e, 0, 1, S.e) * 100) / 100; else if (typeof o.gravity === 'boolean') S.gravity = o.gravity;
    if (sp) { const T = fin(o.warp, 1e-3, 1e10, null); if (T) S.warp = T; const h = fin(o.h, 1e-6, 1e8, null); if (h) S.h = h; }
    if (!sp) S.tMax = fin(o.tMax, 1, 600, S.tMax);
    const v = o.view, view = v && ['x', 'y', 'w'].every((k) => isFinite(Number(v[k]))) && v.w > 0 ? { x: +v.x, y: +v.y, w: +v.w, fit: !!v.fit } : null; if (view) S.view = view;
    Lab.tidy(S);
    return { setup: S, view, graph: TaskSetup.GRAPHS.includes(o.graph) ? o.graph : undefined, axis: ['x', 'y'].includes(o.axis) && !oneD ? o.axis : undefined }; },
  // the plain form of a setup (what the bench sends as `setup` with every state, and takes back in a load message)
  of(S, lab) { const r = (x) => Number(Number(x).toPrecision(10)), o = { mode: S.mode, preset: S.preset, e: S.e,
      bodies: S.bodies.map((b) => { const x = { id: b.id, name: b.name, kind: b.kind, m: r(b.m), R: r(b.R), x: r(b.x), y: r(b.y), vx: r(b.vx), vy: r(b.vy) }; if (b.rocket) x.rocket = { fuel: r(b.rocket.fuel), rate: r(b.rocket.rate), u: r(b.rocket.u), ang: r(b.rocket.ang), start: r(b.rocket.start) }; return x; }),
      charges: S.charges.map((c) => ({ a: c.a, b: c.b, E: r(c.E), at: r(c.at) })) };
    if (S.mode === 'space') { o.gravity = !!S.gravity; o.warp = S.warp; o.h = S.h; } else o.tMax = S.tMax;
    if (S.view) o.view = { ...S.view }; if (lab) { o.graph = lab.graph; if (!lab.oneD) o.axis = lab.axis; } return o; },
  // the plain form, packed for a URL (what a page does to make setup=)
  encode(o) { return TaskSetup.b64(JSON.stringify(o)); },
};

class TaskRules {
  // what each lock word fixes (the keys are a body's settings, as in the setup's JSON; 'e' and 'spring.*' are the bench's)
  static WORDS = { mass: ['m', 'fuel'], velocity: ['vx', 'vy'], position: ['x', 'y'], layout: ['x', 'y'], size: ['r'], rocket: ['fuel', 'rate', 'u', 'ang', 'start'] };
  static LOOKS = ['momentum', 'total', 'cm', 'forces', 'velocity', 'paths', 'numbers', 'graphs', 'table', 'bars', 'values', 'clock', 'zoom', 'elastic', 'axes', 'height'];
  // the canvas switches each look word stands for (Lab.show keys)
  static SWITCH = { momentum: 'p', total: 'P', cm: 'cm', forces: 'forces', velocity: 'v', paths: 'trails', numbers: 'nums' };
  static NO = 'That is fixed for this task.';
  constructor(p, setup) { p = p || {}; this.words = new Set(); this.ids = new Set(); this.fields = new Set();
    for (const w of p.lock || []) { const m = /^([a-f])(?:\.([\w.]+))?$/.exec(w); if (m) { if (m[2]) this.fields.add(m[1].toUpperCase() + '.' + m[2]); else this.ids.add(m[1].toUpperCase()); } else this.words.add(w); }
    // (allow= present but empty, or allow=none: nothing may be added)
    this.allow = p.allow == null ? null : new Set(p.allow.filter((k) => k === 'body'));
    this.setupIds = new Set(setup ? setup.bodies.map((b) => b.id) : []);
    this.hidden = new Set((p.hide || []).filter((k) => TaskRules.LOOKS.includes(k)));
    this.shown = new Set((p.show || []).filter((k) => TaskRules.LOOKS.includes(k) && !this.hidden.has(k))); }
  get all() { return this.words.has('all'); }
  get viewLocked() { return this.words.has('view') || this.hides('zoom'); }
  hides(look) { return this.hidden.has(look); }
  shows(look) { return this.shown.has(look); }
  // a body of the set-up that may not change at all
  whole(id) { return this.ids.has(id) || (this.all && this.setupIds.has(id)); }
  // key: a body's setting (m, R, x, y, vx, vy, fuel, rate, u, ang, start), or with id null: 'e', 'spring.E', 'spring.at'
  canEdit(id, key) { const k = String(key).toLowerCase();
    if (id == null) { if (this.all) return false; if (k === 'e') return !this.words.has('restitution'); if (k.indexOf('spring.') === 0) return !this.words.has('spring') && !this.words.has(k); return true; }
    if (this.whole(id) || this.fields.has(id + '.' + k) || (k === 'r' && this.fields.has(id + '.radius'))) return false;
    for (const w of this.words) { const list = TaskRules.WORDS[w]; if (list && list.includes(k)) return false; }
    return true; }
  canMove(id) { return this.canEdit(id, 'x') && this.canEdit(id, 'y'); }
  canV(id) { return this.canEdit(id, 'vx') || this.canEdit(id, 'vy'); }   // (with one part locked, the arrow moves only the other)
  canRemove(id) { return !this.whole(id) && !(this.words.has('remove') && this.setupIds.has(id)); }
  canAdd() { return !this.allow || this.allow.has('body'); }
  // Is the change from setup `a` to setup `b` allowed? The catch-all behind every edit, whatever made it.
  lawful(a, b) {
    if (a.mode !== b.mode) return false;
    if (Math.abs((a.e || 0) - (b.e || 0)) > 1e-12 && !this.canEdit(null, 'e')) return false;
    const ca = a.charges[0], cb = b.charges[0];
    if (ca && cb && ca.a === cb.a && ca.b === cb.b) { for (const k of ['E', 'at']) if (Math.abs(ca[k] - cb[k]) > 1e-12 && !this.canEdit(null, 'spring.' + k)) return false; }
    else if ((ca || cb) && (this.all || this.words.has('spring'))) return false;
    for (const x of a.bodies) { const y = b.bodies.find((q) => q.id === x.id); if (!y) { if (!this.canRemove(x.id)) return false; continue; }
      for (const k of ['m', 'R', 'x', 'y', 'vx', 'vy']) if (Math.abs(x[k] - y[k]) > 1e-12 * Math.max(1, Math.abs(x[k])) && !this.canEdit(x.id, k)) return false;
      if (!!x.rocket !== !!y.rocket) return false;
      if (x.rocket) for (const k of ['fuel', 'rate', 'u', 'ang', 'start']) if (Math.abs(x.rocket[k] - y.rocket[k]) > 1e-12 * Math.max(1, Math.abs(x.rocket[k])) && !this.canEdit(x.id, k)) return false; }
    for (const y of b.bodies) if (!a.bodies.some((q) => q.id === y.id) && !this.canAdd()) return false;
    return true; }
}

// ---- the state summary (plain JSON, for goal tests; see README "Task mode") ----
const BenchSummary = {
  // six significant figures, and no -0 or 1e-17 crumbs
  n(x) { return !isFinite(x) ? null : Math.abs(x) < 1e-12 ? 0 : Number(x.toPrecision(6)); },
  v(p) { return { x: BenchSummary.n(p.x), y: BenchSummary.n(p.y) }; },
  // (a speed or momentum that is round-off next to the biggest one of its kind is reported as 0)
  clean(p, big) { return { x: Math.abs(p.x) < 1e-9 * big ? 0 : p.x, y: Math.abs(p.y) < 1e-9 * big ? 0 : p.y }; },
  kind(lab, b) { return lab.mode === 'track' ? 'cart' : lab.mode === 'table' ? 'puck' : b.kind || 'body'; },
  part(lab, b) { const n = BenchSummary.n, v = BenchSummary.v, o = { id: b.id, kind: BenchSummary.kind(lab, b), label: b.name, m: n(b.m), R: n(b.R), r0: v(b), v0: v({ x: b.vx, y: b.vy }), p0: v({ x: b.m * b.vx, y: b.m * b.vy }), K0: n(0.5 * b.m * (b.vx * b.vx + b.vy * b.vy)) };
    if (b.rocket) o.rocket = { fuel: n(b.rocket.fuel), rate: n(b.rocket.rate), u: n(b.rocket.u), angle: n(b.rocket.ang), start: n(b.rocket.start) };
    return o; },
  // one moment: each body's velocity, momentum and kinetic energy, and the totals
  moment(bodies, P, K, pb, vb) { const n = BenchSummary.n, v = BenchSummary.v, c = BenchSummary.clean;
    return { P: v(c(P, pb)), K: n(K), bodies: bodies.map((x) => ({ id: x.id, m: n(x.m), v: v(c(x.v, vb)), p: v(c(V.mul(x.v, x.m), pb)), K: n(0.5 * x.m * V.dot(x.v, x.v)) })) }; },
  of(lab) { const S = lab.setup, w = lab.world, n = BenchSummary.n, v = BenchSummary.v, c = BenchSummary.clean, B = lab.before;
    const pb = Math.max(1e-30, V.len(B.P), ...B.bodies.map((b) => V.len(b.p)), ...w.main.map((b) => b.m * V.len(b.v))), vb = Math.max(1e-30, ...B.bodies.map((b) => V.len(b.v)), ...w.main.map((b) => V.len(b.v)));
    const mom = (bodies, P, K) => BenchSummary.moment(bodies, P, K, pb, vb), M = w.M, ex = w.hasRocket;
    const base = lab.task ? lab.task.base : S;
    return { lab: 'momentum-lab', v: 1, mode: lab.mode, e: lab.mode === 'space' ? 0 : n(S.e), gravity: !!S.gravity,
      parts: S.bodies.map((b) => BenchSummary.part(lab, b)),
      springs: S.charges.map((q) => ({ a: q.a, b: q.b, E: n(q.E), at: n(q.at) })),
      derived: {
        bodies: w.main.map((b) => ({ id: b.id, label: b.name, m: n(b.m), r: v(b.p), v: v(c(b.v, vb)), speed: n(V.len(b.v) < 1e-9 * vb ? 0 : V.len(b.v)), p: v(c(V.mul(b.v, b.m), pb)), K: n(0.5 * b.m * V.dot(b.v, b.v)),
          stuckTo: w.group(b).filter((x) => x !== b && x.main).map((x) => x.id) })),
        P: v(c(w.P, pb)), K: n(w.K), Kexhaust: ex ? n(w.Kex) : 0, Pexhaust: v(c(w.Pex, pb)), U: n(w.U), heat: n(w.th), M: n(M), vcm: v(c(V.mul(w.P, 1 / M), vb)),
        before: mom(B.bodies.map((b) => ({ id: b.id, m: b.m, v: b.v })), B.P, B.K),
        after: w.after ? { t: n(w.after.t), ...mom(w.after.bodies, w.after.P, w.after.K) } : null,
        collisions: w.log.slice(-10).map((r) => ({ kind: r.kind, a: r.a, b: r.b, t0: n(r.t0), t: n(r.t), sticky: r.kind === 'stick' || r.kind === 'crash',
          before: { P: v(c(r.before.P, pb)), K: n(r.before.K), v: { [r.a]: v(c(r.before.v[r.a], vb)), [r.b]: v(c(r.before.v[r.b], vb)) } },
          after: { P: v(c(r.after.P, pb)), K: n(r.after.K), v: { [r.a]: v(c(r.after.v[r.a], vb)), [r.b]: v(c(r.after.v[r.b], vb)) } } })),
        hits: w.log.filter((r) => r.kind !== 'explosion').length },
      run: { running: !!lab.playing, t: n(w.t), ended: !!w.done, why: w.why ? w.why.why : null, events: w.news.slice(-20).map((x) => ({ t: n(x.t), name: x.name, ...x.data })) },
      changed: BenchSummary.changes(base, S) }; },
  // what has changed since the set-up: ids, and "id.setting" keys ("B.vx", "C.added", "A.removed", "e", "spring.E")
  changes(a, b) { const keys = [], ids = new Set(), num = (x, y) => Math.abs(x - y) > 1e-12 * Math.max(1, Math.abs(x));
    for (const x of a.bodies) { const y = b.bodies.find((q) => q.id === x.id); if (!y) { keys.push(x.id + '.removed'); ids.add(x.id); continue; }
      for (const k of ['m', 'R', 'x', 'y', 'vx', 'vy']) if (num(x[k], y[k])) { keys.push(x.id + '.' + k); ids.add(x.id); }
      if (x.rocket && y.rocket) for (const k of ['fuel', 'rate', 'u', 'ang', 'start']) if (num(x.rocket[k], y.rocket[k])) { keys.push(x.id + '.' + k); ids.add(x.id); } }
    for (const y of b.bodies) if (!a.bodies.some((q) => q.id === y.id)) { keys.push(y.id + '.added'); ids.add(y.id); }
    let other = 0; if (num(a.e || 0, b.e || 0)) { keys.push('e'); other++; }
    const ca = a.charges[0], cb = b.charges[0]; if (ca && cb) { for (const k of ['E', 'at']) if (num(ca[k], cb[k])) { keys.push('spring.' + k); other++; } } else if (ca || cb) { keys.push('spring'); other++; }
    return { count: ids.size + other, ids: [...ids], keys }; },
};
