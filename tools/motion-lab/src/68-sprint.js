// =====================================================================
// The Weekly Sprint (only with ?sprint=1 in the address; otherwise none of this runs and nothing is sent anywhere).
// When Seth makes Motion Bench "the event of the week" on the sprint board (intro-physics-i/board/, event id
// motion-lab, game 'match'), a sprint is a row of GENERATED graphs to drive, each once, in real time, for the
// event's seconds. Score: the total of the match percentages; a graph matched at 80 % or better counts as matched.
//
//   SprintGen     the generated targets: deterministic from a seed, alternating x–t and v–t, mixed difficulty, always on
//                 the track. Each is steered by a DIFFERENT quantity from its graph (Seth, 2026-12-21: "always moving one of
//                 the 3 and trying to match one of the other 3"): an x–t graph by velocity (the Throttle; the cart cannot
//                 be dragged), a v–t graph by acceleration (the Pedal). So the x–t graphs are the star targets' kinds
//                 (throttle steps, jumps in vₓ allowed), and the v–t graphs are made for the pedal: vₓ never jumps, every
//                 aₓ is on the pedal's 0.05 m/s² steps and gentle (≤ 0.3 m/s²), every piece at least 1.5 s
//   SprintParams  reading ?sprint=1, the ?board= override (only on localhost or 127.0.0.1) and a ?link= token
//   SprintBoard   the board's API (board/README.md): every call answers { ok, data } or { ok: false, why, network? };
//                 it never throws
//   SprintStore   the player's token, kept in this browser (localStorage, guarded; in memory if storage is blocked)
//   Sprint        the sprint itself: checking, closed, ready, running (look / drive), sending, done. Open Monday to
//                 Friday 5 p.m. (New York time); after the close, or for an earlier week, PRACTICE: the same sprint,
//                 nothing sent.
// No name, id or anything personal is sent: only the server-made token, the event and the score, and, when the grade
// page gave one (?link= or the thin shell's init message `boardLink`), its signed link token, so the badges reach the
// student's My grade page.
// =====================================================================
const SprintGen = {
  T: 10,                       // s: every graph lasts 10 s, as the star targets do
  LO: 0.4, HI: 4.6,            // m: the whole motion stays this far inside the track's ends (TRACK.lo 0.15, TRACK.hi 4.85)
  VMAX: 0.8,                   // m/s: |vₓ| never above this (the graphs show ±1 m/s; the throttle goes to 1.5)
  VSTEP: 0.05,                 // m/s: every velocity a multiple of the throttle's step, so the throttle can hit it exactly
  MIN_PIECE: 1,                // s: no piece shorter than this (time to react)
  // the v–t graphs, steered by the pedal
  ASTEP: 0.05,                 // m/s²: every aₓ a multiple of the pedal's step (Driver.ASTEP), so the pedal can hold it exactly
  AMIN: 0.05, AMAX: 0.3,       // m/s²: a push is at least one step and gentle: well inside the pedal's ±1 m/s²
  PED_PIECE: 1.5,              // s: no pedal piece shorter than this (the pedal needs a moment to change vₓ)
  // a graph: { kind: 'x' | 'v', x0, pieces: [{ d, v?, a }], stars, shape }, for target i of the sprint with this seed.
  // Its steering: SprintGen.steer(kind), never the graph's own quantity
  steer(kind) { return kind === 'v' ? 'a' : 'v'; },
  make(seed, i) { const r = Toss.rng((((seed >>> 0) ^ 0x9e3779b9) + Math.imul(i + 1, 0x85ebca6b)) >>> 0), G = SprintGen;
    const kind = (i + (seed & 1)) % 2 ? 'v' : 'x';
    // difficulty: in each block of three graphs, one of each (1, 2, 3 stars) in an order drawn from the seed
    const b = Toss.rng((((seed >>> 0) * 2654435761) + Math.floor(i / 3)) >>> 0), order = [1, 2, 3];
    for (let k = 2; k > 0; k--) { const j = Math.floor(b() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    const stars = order[i % 3];
    for (let tries = 0; tries < 200; tries++) { const g = kind === 'v' ? G.pedalShape(stars, r) : G.shape(stars, r); if (!g) continue;
      const spec = G.place({ kind, pieces: g.pieces }, r); if (spec && G.drivable(spec)) return { ...spec, stars, shape: g.shape }; }
    return { kind, x0: 1, pieces: [{ d: 10, v: 0.25, a: 0 }], stars: 1, shape: 'fallback' }; },     // (never reached: see the test)
  list(seed, n) { const out = []; for (let i = 0; i < n; i++) out.push(SprintGen.make(seed, i)); return out; },
  // an x–t graph (steered by the throttle): a random piecewise motion of the star targets' kinds (pieces as in TARGETS),
  // 10 s in all, starting at x = 0
  shape(stars, r) { const G = SprintGen, half = (lo, hi) => lo + 0.5 * Math.floor(r() * ((hi - lo) / 0.5 + 1)), sp = (lo, hi) => Math.round((lo + (hi - lo) * r()) / G.VSTEP) * G.VSTEP,
      sg = () => (r() < 0.5 ? -1 : 1), a2 = (lo, hi) => Math.round((lo + (hi - lo) * r()) * 100) / 100, P = (d, v, a) => (v == null ? { d, a: a || 0 } : { d, v: Math.round(v * 100) / 100, a: a || 0 });
    const pick = r();
    if (stars === 1) {
      if (pick < 0.34) return { shape: 'steady', pieces: [P(10, sg() * sp(0.15, 0.35))] };
      if (pick < 0.67) { const w = half(1.5, 3.5), d = half(4, 6); return { shape: 'wait-walk-wait', pieces: [P(w, 0), P(d, sg() * sp(0.2, 0.5)), P(10 - w - d, 0)] }; }
      const d = half(4, 7); return { shape: 'walk-stop', pieces: [P(d, sg() * sp(0.2, 0.45)), P(10 - d, 0)] }; }
    if (stars === 2) {
      if (pick < 0.34) { const s = sg(), d1 = half(2.5, 4), d2 = half(1.5, 3), d3 = 10 - d1 - d2; return { shape: 'out-wait-back', pieces: [P(d1, s * sp(0.3, 0.6)), P(d2, 0), P(d3, -s * sp(0.2, 0.5))] }; }
      if (pick < 0.67) { const s = sg(), d1 = half(3, 6), v1 = sp(0.15, 0.6); let v2 = sp(0.15, 0.6); if (Math.abs(v2 - v1) < 0.15) return null; return { shape: 'two-speeds', pieces: [P(d1, s * v1), P(10 - d1, s * v2)] }; }
      // (the cruising speed is on the throttle's steps, so the throttle can hold it exactly)
      const s = sg(), w = half(1, 2), ramp = half(1.5, 2.5), top = sp(0.25, 0.5), A = Math.round(top / ramp * 1e6) / 1e6, c = half(1.5, 3), rest = 10 - w - 2 * ramp - c;
      if (rest < G.MIN_PIECE || A > Driver.PUSH) return null; return { shape: 'start-cruise-stop', pieces: [P(w, 0), P(ramp, null, s * A), P(c, null, 0), P(ramp, null, -s * A), P(rest, null, 0)] }; }
    if (pick < 0.34) return { shape: 'speeding-up', pieces: [P(10, 0, sg() * a2(0.03, 0.08))] };
    if (pick < 0.67) { const s = sg(), v0 = sp(0.3, 0.75), A = a2(0.08, 0.2), turn = v0 / A; if (turn < 3 || turn > 8) return null; return { shape: 'turn-around', pieces: [P(10, s * v0, -s * A)] }; }
    const s = sg(), d1 = half(3, 5), A = Math.round(sp(0.2, 0.6) / d1 * 1e6) / 1e6; if (A > Driver.PUSH) return null; return { shape: 'speed-up-cruise', pieces: [P(d1, 0, s * A), P(10 - d1, null, 0)] }; },
  // a v–t graph (steered by the pedal): vₓ changes only by pushes, never jumps. 1 star, one change (a push from rolling, a
  // push then coast, brake to a stop); 2 stars, two or more (start-cruise-stop, speed up then ease off); 3 stars, vₓ
  // goes through zero (turn around, out and back) or pushes of different sizes one after another (two pushes)
  pedalShape(stars, r) { const G = SprintGen, half = (lo, hi) => lo + 0.5 * Math.floor(r() * ((hi - lo) / 0.5 + 1)), sp = (lo, hi) => Math.round((lo + (hi - lo) * r()) / G.VSTEP) * G.VSTEP,
      ac = (lo, hi) => Math.round((lo + (hi - lo) * r()) / G.ASTEP) * G.ASTEP, sg = () => (r() < 0.5 ? -1 : 1), q = (x) => Math.round(x * 1e6) / 1e6,
      P = (d, v, a) => (v == null ? { d, a: q(a || 0) } : { d, v: q(v), a: q(a || 0) });
    const kinds = {
      1: [() => { const s = sg(), A = ac(0.05, 0.1), v0 = sp(0, 0.2); return { shape: 'one-push', pieces: [P(10, s * v0, s * A)] }; },
        () => { const s = sg(), d1 = half(2, 5), A = ac(0.05, 0.15), v0 = sp(0, 0.3); return { shape: 'push-then-coast', pieces: [P(d1, s * v0, s * A), P(10 - d1, null, 0)] }; },
        () => { const s = sg(), w = half(1.5, 4), d1 = half(2, 5), A = ac(0.05, 0.15), v0 = q(A * d1); if (w + d1 > 10 - G.PED_PIECE) return null;
          return { shape: 'brake-to-stop', pieces: [P(w, s * v0, 0), P(d1, null, -s * A), P(10 - w - d1, null, 0)] }; }],
      2: [() => { const s = sg(), w = half(1.5, 2), A = ac(0.1, 0.25), up = half(1.5, 3), c = half(1.5, 3), B = ac(0.1, 0.25), dn = q(A * up / B);
          if (Math.abs(dn / 0.5 - Math.round(dn / 0.5)) > 1e-6 || w + up + c + dn > 10 - G.PED_PIECE + 1e-9) return null;
          return { shape: 'start-cruise-stop', pieces: [P(w, 0, 0), P(up, null, s * A), P(c, null, 0), P(dn, null, -s * B), P(10 - w - up - c - dn, null, 0)] }; },
        () => { const s = sg(), v0 = sp(0, 0.2), A = ac(0.1, 0.25), d1 = half(2, 3.5), B = ac(0.05, 0.2), d2 = half(2, 4), top = v0 + A * d1; if (top - B * d2 < 0.05 || 10 - d1 - d2 < G.PED_PIECE) return null;
          return { shape: 'speed-up-ease-off', pieces: [P(d1, s * v0, s * A), P(d2, null, -s * B), P(10 - d1 - d2, null, 0)] }; }],
      3: [() => { const s = sg(), v0 = sp(0.3, 0.6), A = ac(0.1, 0.2), turn = v0 / A; if (turn < 2.5 || turn > 7.5) return null; return { shape: 'turn-around', pieces: [P(10, s * v0, -s * A)] }; },
        () => { const s = sg(), A = ac(0.15, 0.3), d1 = half(1.5, 2.5), c = half(1.5, 2.5), B = ac(0.1, 0.25), d3 = 10 - d1 - c; if (d3 < 3) return null;
          if (A * d1 - B * d3 > -0.15) return null;                   // (it must come back: vₓ ends well past zero)
          return { shape: 'out-and-back', pieces: [P(d1, 0, s * A), P(c, null, 0), P(d3, null, -s * B)] }; },
        () => { const s = sg(), v0 = sp(0, 0.2), A = ac(0.1, 0.3), d1 = half(2, 3.5), B = sg() * ac(0.05, 0.3), d2 = half(2, 3.5), C = sg() * ac(0, 0.15);
          if (Math.abs(A - B) < 0.1 - 1e-9 || Math.abs(A - B) > 0.3 + 1e-9 || Math.abs(B - C) > 0.3 + 1e-9 || Math.abs(B) < 1e-9 || 10 - d1 - d2 < G.PED_PIECE) return null;   // (each change of push at most 0.3 m/s²)
          return { shape: 'two-pushes', pieces: [P(d1, s * v0, s * A), P(d2, null, s * B), P(10 - d1 - d2, null, s * C)] }; }] };
    // (the kind of motion is drawn once, then its numbers until they fit, so every kind comes up about equally often)
    const list = kinds[stars], make = list[Math.floor(r() * list.length)];
    for (let k = 0; k < 40; k++) { const g = make(), at = g && G.place({ kind: 'v', pieces: g.pieces }, () => 0.5); if (at && G.drivable(at)) return g; }
    return null; },
  // where it starts: anywhere (to 0.05 m) that keeps the whole motion between LO and HI; null if no such place
  place(g, r) { const G = SprintGen, m = new Motion(0, g.pieces[0].v || 0, g.pieces); let lo = 0, hi = 0;
    for (let k = 0; k <= 200; k++) { const x = m.at(Math.min(m.T * k / 200, m.T - 1e-9)).x; lo = Math.min(lo, x); hi = Math.max(hi, x); }
    const a = Math.ceil((G.LO - lo) / 0.05 - 1e-9) * 0.05, b = Math.floor((G.HI - hi) / 0.05 + 1e-9) * 0.05; if (a > b + 1e-9) return null;
    const x0 = Math.round((a + Math.floor(r() * (Math.round((b - a) / 0.05) + 1)) * 0.05) * 100) / 100;
    return { kind: g.kind, x0, pieces: g.pieces.map((p) => ({ ...p })) }; },
  // can a student drive it with its steering? The bench accepts it as a target (customTarget); 10 s; every velocity within
  // ±VMAX; the whole motion between LO and HI. An x–t graph (the throttle): no piece shorter than 1 s, every velocity on the
  // throttle's 0.05 m/s steps, every acceleration no more than holding an arrow key gives (Driver.PUSH). A v–t graph (the
  // pedal): no jump in vₓ (only the first piece gives one), its starting vₓ on the throttle's steps, every aₓ on the
  // pedal's steps and within AMAX, no piece shorter than 1.5 s.
  drivable(spec) { const G = SprintGen, C = customTarget(spec); if (!C || Math.abs(C.T - G.T) > 1e-9) return false;
    const onStep = (v, st) => Math.abs(v / st - Math.round(v / st)) < 1e-6, ped = spec.kind === 'v';
    for (let i = 0; i < spec.pieces.length; i++) { const p = spec.pieces[i], a = p.a || 0;
      if (ped) { if (p.d < G.PED_PIECE - 1e-9 || Math.abs(a) > G.AMAX + 1e-9 || !onStep(a, G.ASTEP) || (i > 0 && p.v != null) || (i === 0 && (Math.abs(p.v || 0) > G.VMAX + 1e-9 || !onStep(p.v || 0, G.VSTEP)))) return false; continue; }
      if (p.d < G.MIN_PIECE - 1e-9 || Math.abs(a) > Driver.PUSH + 1e-9 || (p.v != null && (Math.abs(p.v) > G.VMAX + 1e-9 || !onStep(p.v, G.VSTEP)))) return false; }
    const m = C.motion; for (let k = 0; k <= 400; k++) { const q = m.at(Math.min(m.T * k / 400, m.T - 1e-9)); if (q.x < G.LO - 1e-9 || q.x > G.HI + 1e-9 || Math.abs(q.v) > G.VMAX + 1e-9) return false; }
    return true; },
};

const SprintParams = {
  BOARD: 'https://board.sethhopper.com',
  LINK_RE: /^[A-Za-z0-9_-]{10,300}\.[A-Za-z0-9_-]{20,100}$/,          // a link token: <payload>.<signature> (the board checks it)
  LINK_ORIGINS: ['https://moodle.earlham.edu'],                         // the only parents that may pass one by message
  read(search, hostname) { let q; try { q = new URLSearchParams(search == null ? (typeof location !== 'undefined' ? location.search : '') : search); } catch (e) { q = new URLSearchParams(''); }
    let host = hostname; if (host == null) { try { host = location.hostname; } catch (e) { host = ''; } }
    const on = q.get('sprint') === '1' && q.get('task') !== '1';        // (never inside a bench task)
    let board = SprintParams.BOARD; const o = q.get('board');
    if (o && /^(localhost|127\.0\.0\.1)$/.test(host || '') && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?\/?$/.test(o)) board = o.replace(/\/$/, '');
    const l = q.get('link'), link = l && SprintParams.LINK_RE.test(l) ? l : '';
    return { on, board, link }; },
  // take ?link= out of the address (so it is not kept in the history or copied with the link)
  stripLink() { try { const u = new URL(location.href); if (!u.searchParams.has('link')) return; u.searchParams.delete('link'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) {} },
  // a link token from the thin shell's init message: from the parent window and a Moodle origin only; onLink once
  listen(onLink, win) { win = win || (typeof window !== 'undefined' ? window : null); if (!win || !win.addEventListener || win.parent === win) return;
    const local = /^(localhost|127\.0\.0\.1)$/.test((win.location && win.location.hostname) || '');
    const h = (e) => { if (!e || e.source !== win.parent) return;
      if (SprintParams.LINK_ORIGINS.indexOf(e.origin) < 0 && !(local && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(e.origin))) return;
      const d = e.data; if (!d || d.type !== 'init' || typeof d.boardLink !== 'string' || !SprintParams.LINK_RE.test(d.boardLink)) return;
      win.removeEventListener('message', h); onLink(d.boardLink); };
    win.addEventListener('message', h); },
};

class SprintBoard {
  constructor(base, fetchFn, timeout) { this.base = base; this.fetchFn = fetchFn || (typeof fetch === 'function' ? fetch.bind(globalThis) : null); this.timeout = timeout || 8000; }
  async call(method, path, body) { if (typeof this.fetchFn !== 'function') return { ok: false, network: true, why: 'The board could not be reached.' };
    const ctl = typeof AbortController === 'function' ? new AbortController() : null; let timedOut = false;
    const t = setTimeout(() => { timedOut = true; if (ctl) ctl.abort(); }, this.timeout);
    try { const init = { method, signal: ctl ? ctl.signal : undefined, credentials: 'omit', cache: 'no-store' };
      if (body) { init.headers = { 'Content-Type': 'application/json' }; init.body = JSON.stringify(body); }
      const res = await this.fetchFn(this.base + path, init); let data = null; try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok) { const why = data && typeof data.error === 'string' && data.error.trim() ? data.error.trim().slice(0, 300) : 'The board answered with an error (' + res.status + ').';
        return { ok: false, refused: res.status >= 400 && res.status < 500, network: !(res.status >= 400 && res.status < 500), status: res.status, why }; }
      if (!data || typeof data !== 'object') return { ok: false, network: true, why: 'The board sent an answer that could not be read.' };
      return { ok: true, data };
    } catch (e) { return { ok: false, network: true, why: timedOut ? 'The board did not answer in time.' : 'The board could not be reached.' }; }
    finally { clearTimeout(t); } }
  now(drill) { return this.call('GET', '/api/now?drill=' + encodeURIComponent(drill)); }
  join(event, token, link) { const b = { event }; if (token) b.token = token; if (link) b.link = link; return this.call('POST', '/api/join', b); }
  start(event, token) { return this.call('POST', '/api/start', { event, token }); }
  finish(event, token, run, c) { return this.call('POST', '/api/finish', { event, token, run, score: c.score, right: c.right, asked: c.asked }); }
}

// the token: in this browser's storage; if storage is blocked (a private window), in memory for this visit only
const SprintStore = {
  KEY: 'motionLabSprintToken', mem: null,
  get() { try { const v = localStorage.getItem(SprintStore.KEY); if (v && /^[A-Za-z0-9_-]{22}$/.test(v)) return v; } catch (e) {} return SprintStore.mem; },
  set(v) { SprintStore.mem = v; try { localStorage.setItem(SprintStore.KEY, v); } catch (e) {} },
};

class Sprint {
  static DRILL = 'motion-lab';
  static GOOD = 80;             // %: a graph matched at least this well counts as matched
  static LOOK_FIRST = 2.5;      // s: a look at the first graph before its clock starts
  static LOOK = 1.5;            // s: the last graph's score and a look at the next one
  // sim: the bench's Sim; board: a SprintBoard; opts: { clock () => ms, store, seed () => number, onChange (), link }
  constructor(sim, board, opts) { opts = opts || {}; this.sim = sim; this.board = board; this.clock = opts.clock || (() => Date.now()); this.store = opts.store || SprintStore;
    this.newSeed = opts.seed || (() => 1 + Math.floor(Math.random() * 2147483646)); this.onChange = opts.onChange || (() => {});
    this.link = opts.link || ''; this.practice = false;
    this.state = 'checking'; this.event = null; this.me = null; this.msg = ''; this.busy = false; this.run = null; this.out = null; }
  get live() { return this.state === 'running'; }
  // "Closes Friday 5 p.m. (2 days 4 h left)", "Closes today at 5 p.m. (3 h 20 min left)", "Closed Friday 5 p.m."
  static closeWords(closes, now) { const c = Date.parse(closes); if (!isFinite(c)) return 'Closes Friday 5 p.m.'; const ms = c - now; if (ms <= 0) return 'Closed Friday 5 p.m.';
    const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
    const left = d ? d + (d === 1 ? ' day ' : ' days ') + h + ' h left' : h ? h + ' h ' + mi + ' min left' : Math.max(1, mi) + ' min left';
    let today = false; try { const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }); today = f.format(new Date(c)) === f.format(new Date(now)); } catch (e) { today = ms < 8 * 3600000; }
    return 'Closes ' + (today ? 'today at 5 p.m.' : 'Friday 5 p.m.') + ' (' + left + ')'; }
  changed() { try { this.onChange(); } catch (e) {} }
  // the board says: open (counts), practice (closed: this week after Friday 5 p.m., or an earlier week), or nothing
  async open() { const r = await this.board.now(Sprint.DRILL), d = r.ok && r.data, ev = d && d.event;
    if (!ev || typeof ev.id !== 'string' || (d.open !== true && d.practice !== true)) { this.state = 'closed'; this.changed(); return; }
    this.event = ev; this.practice = d.open !== true;
    if (this.practice) { this.me = null; this.state = 'ready'; this.changed(); return; }
    if (!(await this.join())) { this.state = 'closed'; this.changed(); return; }
    this.state = 'ready'; this.changed(); }
  // join (again): with the kept token, and the grade page's link token when there is one
  async join() { const j = await this.board.join(this.event.id, this.store.get(), this.link || undefined);
    if (!j.ok || typeof j.data.token !== 'string') return false;
    this.store.set(j.data.token); if (j.data.linked) this.link = '';
    if (Number(j.data.seconds) > 0) this.event = { ...this.event, seconds: Number(j.data.seconds) };   // (this player's own length)
    this.me = { token: j.data.token, nick: String(j.data.nick || ''), code: String(j.data.code || ''), best: Number(j.data.best) || 0, runs: Number(j.data.runs) || 0, bronze: j.data.bronze === true, linked: j.data.linked === true };
    return true; }
  // a link token that arrives after opening (the shell's init message)
  async linkLater(t) { this.link = t; if (this.event && !this.practice && this.me && !this.live) { await this.join(); this.changed(); } }
  async start() { if (this.busy || this.live || this.state === 'sending' || !this.event || (!this.me && !this.practice)) return; this.busy = true; this.msg = ''; this.changed();
    let run = null, secs = Number(this.event.seconds) || 180;
    if (!this.practice) { const r = await this.board.start(this.event.id, this.me.token);
      if (!r.ok || typeof r.data.run !== 'string') { this.busy = false; this.msg = r.why || 'The sprint could not start. Please try again.'; this.changed(); return; }
      run = r.data.run; secs = Number(r.data.seconds) || secs; }
    this.busy = false;
    const s = this.sim; this.keep = { targetKey: s.targetKey, custom: s.custom, task: s.task, mode: s.mode, speed: s.speed, steer: s.steer };
    this.run = run; this.seconds = secs; this.seed = this.newSeed();
    this.t0 = this.clock(); this.i = -1; this.points = 0; this.matched = 0; this.driven = 0; this.last = null; this.state = 'running'; this.out = null;
    // (each graph picks its own steering, a different quantity from the graph: x–t by the Throttle, v–t by the Pedal)
    s.choose('match'); s.setTask('drive'); s.speed = 1; this.next(Sprint.LOOK_FIRST); this.changed(); }
  // the next graph: shown at once, its clock starts after `look` seconds. setTarget picks the steering (Sim.steerFor, the
  // same pairing as SprintGen.steer); the pedal starts each graph released
  next(look) { this.i++; const g = SprintGen.make(this.seed, this.i), s = this.sim; s.driver.pedal = 0; s.setTarget({ kind: g.kind, x0: g.x0, pieces: g.pieces });
    s.custom.name = 'Sprint graph ' + (this.i + 1); this.graph = g; this.phase = 'look'; this.goAt = this.clock() + look * 1000; this.note(); }
  get left() { return this.live ? Math.max(0, this.seconds - (this.clock() - this.t0) / 1000) : 0; }
  // called every frame by the page
  tick() { if (!this.live) return false; const s = this.sim, now = this.clock();
    if (now - this.t0 >= this.seconds * 1000) { this.end(); return true; }
    if (this.phase === 'look' && now >= this.goAt) { s.speed = 1; s.play(); this.phase = 'drive'; this.note(); return true; }
    if (this.phase === 'drive' && !s.playing) {
      if (s.result && isFinite(s.result.pct)) { const pct = Math.round(s.result.pct); this.points += pct; this.driven++; if (pct >= Sprint.GOOD) this.matched++; this.last = { n: this.i + 1, pct };
        this.next(Sprint.LOOK); return true; }
      s.play(); }                                  // (paused some other way: drive on)
    this.note(); return false; }
  // what the status line on the canvas says
  note() { const s = this.sim, k = this.graph && this.graph.kind === 'x' ? 'x–t' : 'v–t';
    if (!this.live) { s.sprintNote = null; return; }
    const left = Math.ceil(this.left), clock = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ' left · ';      // (on a phone the sprint panel is below the canvas)
    if (this.phase === 'look') { const w = Math.max(0, Math.ceil((this.goAt - this.clock()) / 1000)), L = this.last, how = s.steer === 'a' ? 'set the Pedal' : 'set the Throttle';
      s.sprintNote = { t: clock + (L ? 'Graph ' + L.n + ': ' + L.pct + ' %. ' : '') + 'Graph ' + (this.i + 1) + ' (' + k + ') starts in ' + w + ' s: ' + how + '.', col: L && L.pct >= Sprint.GOOD ? '#8fe0aa' : '#f0c860' }; }
    else { const L = s.liveScore; s.sprintNote = { t: clock + 'Graph ' + (this.i + 1) + ': ' + (s.steer === 'a' ? 'with the Pedal' : 'with the Throttle') + ', make your green ' + k + ' line follow the gold target' + (L ? ': ' + L.pct + ' % so far' : ''), col: '#f0c860' }; } }
  claim() { return { score: this.points, right: this.matched, asked: this.driven }; }
  // time is up: the graph being driven is dropped; the score goes to the board
  end() { const s = this.sim; s.pause(); s.sprintNote = null; this.state = 'sending'; this.phase = null; this.restore(); this.changed(); this.send(); }
  restore() { const s = this.sim, k = this.keep; if (!k) return; s.custom = k.custom; s.targetKey = k.targetKey === 'custom' && !k.custom ? TARGETS[0].key : k.targetKey; s.speed = k.speed; s.task = k.task; s.useSteer(k.steer || Sim.steerFor(s.target)); s.choose(k.mode); }
  async send() { this.state = 'sending'; this.msg = ''; this.changed(); const c = this.claim();
    if (this.practice) { const th = Number(this.event.threshold) || 0; this.out = { ...c, practice: true, goal: th, reached: th > 0 && c.score >= th, board: null }; this.state = 'done'; this.changed(); return; }
    const r = await this.board.finish(this.event.id, this.me.token, this.run, c);
    if (r.ok) { const d = r.data; this.me.best = Number(d.best) || 0; this.me.runs = Number(d.runs) || this.me.runs + 1; if (d.bronze === true) this.me.bronze = true; this.out = { ...c, best: this.me.best, improved: !!d.improved, bronze: !!this.me.bronze, board: d.board || null }; this.state = 'done'; }
    else { this.out = { ...c, best: this.me.best, improved: false, board: null, failed: true, retry: !!r.network }; this.msg = r.why || 'Your score could not be sent.'; this.state = 'done'; }
    this.changed(); }
  close() { if (this.live || this.state === 'sending') return; this.state = 'ready'; this.out = null; this.msg = ''; this.changed(); }
}
