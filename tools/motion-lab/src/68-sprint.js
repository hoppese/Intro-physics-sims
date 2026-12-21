// =====================================================================
// The Weekly Sprint (only with ?sprint=1 in the address; otherwise none of this runs and nothing is sent anywhere).
// When Seth makes Motion Lab "the event of the week" on the sprint board (intro-physics-i/board/, event id
// motion-lab, game 'match'), a sprint is a row of GENERATED graphs to drive, each once, in real time, for the
// event's seconds. Score: the total of the match percentages; a graph matched at 80 % or better counts as matched.
//
//   SprintGen     the generated targets: deterministic from a seed, of the same character as the star targets,
//                 alternating x–t and v–t, mixed difficulty, always on the track and drivable with the drive control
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
  // a graph: { kind: 'x' | 'v', x0, pieces: [{ d, v?, a }], stars, shape }, for target i of the sprint with this seed
  make(seed, i) { const r = Toss.rng((((seed >>> 0) ^ 0x9e3779b9) + Math.imul(i + 1, 0x85ebca6b)) >>> 0), G = SprintGen;
    const kind = (i + (seed & 1)) % 2 ? 'v' : 'x';
    // difficulty: in each block of three graphs, one of each (1, 2, 3 stars) in an order drawn from the seed
    const b = Toss.rng((((seed >>> 0) * 2654435761) + Math.floor(i / 3)) >>> 0), order = [1, 2, 3];
    for (let k = 2; k > 0; k--) { const j = Math.floor(b() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    const stars = order[i % 3];
    for (let tries = 0; tries < 200; tries++) { const g = G.shape(stars, r); if (!g) continue;
      const spec = G.place({ kind, pieces: g.pieces }, r); if (spec && G.drivable(spec)) return { ...spec, stars, shape: g.shape }; }
    return { kind, x0: 1, pieces: [{ d: 10, v: 0.25, a: 0 }], stars: 1, shape: 'fallback' }; },     // (never reached: see the test)
  list(seed, n) { const out = []; for (let i = 0; i < n; i++) out.push(SprintGen.make(seed, i)); return out; },
  // a random piecewise motion of the star targets' kinds (pieces as in TARGETS), 10 s in all, starting at x = 0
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
  // where it starts: anywhere (to 0.05 m) that keeps the whole motion between LO and HI; null if no such place
  place(g, r) { const G = SprintGen, m = new Motion(0, g.pieces[0].v || 0, g.pieces); let lo = 0, hi = 0;
    for (let k = 0; k <= 200; k++) { const x = m.at(Math.min(m.T * k / 200, m.T - 1e-9)).x; lo = Math.min(lo, x); hi = Math.max(hi, x); }
    const a = Math.ceil((G.LO - lo) / 0.05 - 1e-9) * 0.05, b = Math.floor((G.HI - hi) / 0.05 + 1e-9) * 0.05; if (a > b + 1e-9) return null;
    const x0 = Math.round((a + Math.floor(r() * (Math.round((b - a) / 0.05) + 1)) * 0.05) * 100) / 100;
    return { kind: g.kind, x0, pieces: g.pieces.map((p) => ({ ...p })) }; },
  // can a student drive it with the drive control? The lab accepts it as a target (customTarget); 10 s; no piece shorter
  // than 1 s; every velocity within ±VMAX and on the throttle's 0.05 m/s steps; every acceleration no more than holding
  // an arrow key gives (Driver.PUSH); the whole motion between LO and HI.
  drivable(spec) { const G = SprintGen, C = customTarget(spec); if (!C || Math.abs(C.T - G.T) > 1e-9) return false;
    const onStep = (v) => Math.abs(v / G.VSTEP - Math.round(v / G.VSTEP)) < 1e-6;
    for (const p of spec.pieces) { if (p.d < G.MIN_PIECE - 1e-9 || Math.abs(p.a || 0) > Driver.PUSH + 1e-9 || (p.v != null && (Math.abs(p.v) > G.VMAX + 1e-9 || !onStep(p.v)))) return false; }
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
  // sim: the lab's Sim; board: a SprintBoard; opts: { clock () => ms, store, seed () => number, onChange (), link }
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
    // (the sprint keeps its own drive control, as it always was: drag the cart, the throttle, the arrow keys)
    s.freeDrive = true; s.useSteer('v'); s.choose('match'); s.setTask('drive'); s.speed = 1; this.next(Sprint.LOOK_FIRST); this.changed(); }
  // the next graph: shown at once, its clock starts after `look` seconds
  next(look) { this.i++; const g = SprintGen.make(this.seed, this.i), s = this.sim; s.setTarget({ kind: g.kind, x0: g.x0, pieces: g.pieces });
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
    if (this.phase === 'look') { const w = Math.max(0, Math.ceil((this.goAt - this.clock()) / 1000)), L = this.last;
      s.sprintNote = { t: clock + (L ? 'Graph ' + L.n + ': ' + L.pct + ' %. ' : '') + 'Graph ' + (this.i + 1) + ' (' + k + ') starts in ' + w + ' s: get the cart ready.', col: L && L.pct >= Sprint.GOOD ? '#8fe0aa' : '#f0c860' }; }
    else { const L = s.liveScore; s.sprintNote = { t: clock + 'Graph ' + (this.i + 1) + ': make your green ' + k + ' line follow the gold target' + (L ? ': ' + L.pct + ' % so far' : ''), col: '#f0c860' }; } }
  claim() { return { score: this.points, right: this.matched, asked: this.driven }; }
  // time is up: the graph being driven is dropped; the score goes to the board
  end() { const s = this.sim; s.pause(); s.sprintNote = null; this.state = 'sending'; this.phase = null; this.restore(); this.changed(); this.send(); }
  restore() { const s = this.sim, k = this.keep; if (!k) return; s.custom = k.custom; s.targetKey = k.targetKey === 'custom' && !k.custom ? TARGETS[0].key : k.targetKey; s.speed = k.speed; s.task = k.task; s.freeDrive = false; s.useSteer(k.steer || Sim.steerFor(s.target)); s.choose(k.mode); }
  async send() { this.state = 'sending'; this.msg = ''; this.changed(); const c = this.claim();
    if (this.practice) { const th = Number(this.event.threshold) || 0; this.out = { ...c, practice: true, goal: th, reached: th > 0 && c.score >= th, board: null }; this.state = 'done'; this.changed(); return; }
    const r = await this.board.finish(this.event.id, this.me.token, this.run, c);
    if (r.ok) { const d = r.data; this.me.best = Number(d.best) || 0; this.me.runs = Number(d.runs) || this.me.runs + 1; if (d.bronze === true) this.me.bronze = true; this.out = { ...c, best: this.me.best, improved: !!d.improved, bronze: !!this.me.bronze, board: d.board || null }; this.state = 'done'; }
    else { this.out = { ...c, best: this.me.best, improved: false, board: null, failed: true, retry: !!r.network }; this.msg = r.why || 'Your score could not be sent.'; this.state = 'done'; }
    this.changed(); }
  close() { if (this.live || this.state === 'sending') return; this.state = 'ready'; this.out = null; this.msg = ''; this.changed(); }
}
