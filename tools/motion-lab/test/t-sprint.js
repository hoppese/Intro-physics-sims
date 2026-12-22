// The weekly sprint (src/68-sprint.js): the generated graphs (deterministic, drivable, alternating, mixed difficulty,
// never steered by the graph's own quantity: x–t by the Throttle, v–t by the Pedal), the address, the board's rows, and
// a whole sprint against a stand-in board with a fake clock.
const L = require('./load.js'), { Sim, SprintGen, SprintParams, Sprint, Driver, Panel, customTarget, TRACK, ok, near, done } = L;

// ---- the generator ----
{ const a = SprintGen.list(12345, 16), b = SprintGen.list(12345, 16), c = SprintGen.list(54321, 16);
  ok(JSON.stringify(a) === JSON.stringify(b), 'the same seed gives the same graphs');
  ok(JSON.stringify(a) !== JSON.stringify(c), 'another seed gives other graphs');
  ok(JSON.stringify(SprintGen.make(12345, 7)) === JSON.stringify(a[7]), 'graph i depends only on (seed, i)'); }

{ let bad = 0, alt = 0, mix = 0, fall = 0, n = 0; const shapes = {}, kinds = { x: 0, v: 0 };
  for (let seed = 1; seed <= 400; seed++) { const G = SprintGen.list(seed * 7919, 18);
    G.forEach((g, i) => { n++; shapes[g.kind + ' ' + g.shape] = (shapes[g.kind + ' ' + g.shape] || 0) + 1; kinds[g.kind]++; if (g.shape === 'fallback') fall++;
      if (!SprintGen.drivable(g)) { bad++; if (bad < 4) console.log('not drivable', JSON.stringify(g)); }
      // and by the bench's own rules for a set-up's target, the track's real ends, the drive control's limits
      const C = customTarget(g); if (!C) bad++; else for (let k = 0; k <= 500; k++) { const q = C.motion.at(Math.min(10 * k / 500, 10 - 1e-9));
        if (q.x < TRACK.lo || q.x > TRACK.hi || Math.abs(q.v) > Driver.VMAX || Math.abs(q.a) > (g.kind === 'v' ? SprintGen.AMAX : Driver.PUSH) + 1e-9) { bad++; break; } }
      if (i && g.kind === G[i - 1].kind) alt++; });
    for (let k = 0; k + 3 <= G.length; k += 3) if (G.slice(k, k + 3).map((g) => g.stars).sort().join() !== '1,2,3') mix++; }
  ok(bad === 0, 'every generated graph is drivable: on the track, |v| ≤ 0.8 m/s, |a| ≤ ' + Driver.PUSH + ' m/s² (x–t) or ' + SprintGen.AMAX + ' m/s² on the pedal\'s steps (v–t), pieces ≥ 1 s (x–t) or 1.5 s (v–t), 10 s (' + bad + ' of ' + n + ' not)');
  ok(fall === 0, 'the generator never falls back to its stand-in graph');
  ok(alt === 0, 'x–t and v–t graphs alternate');
  ok(mix === 0, 'each block of three graphs has one of each difficulty');
  ok(Math.abs(kinds.x - kinds.v) < n * 0.05, 'as many x–t as v–t graphs');
  const want = ['x steady', 'x wait-walk-wait', 'x walk-stop', 'x out-wait-back', 'x two-speeds', 'x start-cruise-stop', 'x speeding-up', 'x turn-around', 'x speed-up-cruise',
    'v one-push', 'v push-then-coast', 'v brake-to-stop', 'v start-cruise-stop', 'v speed-up-ease-off', 'v turn-around', 'v out-and-back', 'v two-pushes'];
  ok(want.every((k) => shapes[k] > n / 60) && Object.keys(shapes).length === want.length, 'all nine x–t shapes and eight v–t shapes come up: ' + JSON.stringify(shapes)); }

// ---- never the same quantity: every sprint graph is steered by another one, and the bench does it that way ----
{ let same = 0, n = 0, drag = 0, noVjump = 0;
  for (let seed = 1; seed <= 200; seed++) for (const g of SprintGen.list(seed * 31337, 12)) { n++; const st = SprintGen.steer(g.kind), s = new Sim(); s.setTarget(g);
    if (st === g.kind || s.steer !== st || s.steer === g.kind) same++;
    if (s.canDrag) drag++;
    if (g.kind === 'v' && customTarget(g).motion.jumps.length) noVjump++; }
  ok(same === 0, 'no sprint graph pairs a control with its own graph: x–t by velocity (Throttle), v–t by acceleration (Pedal), never x by x or v by v (' + same + ' of ' + n + ' do)');
  ok(drag === 0, 'the cart can never be dragged on a sprint graph (' + drag + ' could)');
  ok(noVjump === 0, 'no v–t sprint graph has a jump in vₓ (a pedal cannot make one): ' + noVjump); }

// ---- reachable with the pedal: every v–t graph of 400 sprints (2,400 graphs) ----
// the pedal's range is ±1 m/s² in 0.05 steps; the track; the 10 s; the score's tolerance for the pedal (1.2 × 0.25 m/s).
//   ideal  a driver who pushes full (±1 m/s²) toward the target's vₓ and otherwise holds the target's slope: 100 %
//   late   a student who sees every change of slope 0.3 s late (0.5 s for the "slow" one), starts with the pedal released,
//          sets the slope seen and nudges by the gap in vₓ (1 m/s² per m/s), deciding again every quarter second
{ const runOut = (s, each) => { s.play(); for (let i = 0; i < 9000 && s.playing; i++) { if (each) each(s); s.tick(1 / 60); } };
  const ideal = (s, m) => runOut(s, (q) => { const want = m.at(Math.min(q.t + 1 / 60, m.T - 1e-9)).v, err = want - q.driver.v, slope = m.at(Math.min(q.t, m.T - 1e-9)).a; q.setPedal(Math.abs(err) > 0.02 ? Math.sign(err) : slope); });
  const late = (lag) => (s, m) => { let next = 0; runOut(s, (q) => { if (q.t < next) return; next = q.t + 0.25; const tl = q.t - lag, slope = tl < 0 ? 0 : m.at(Math.min(tl, m.T - 1e-9)).a, err = m.at(Math.min(q.t, m.T - 1e-9)).v - q.driver.v; q.setPedal(slope + err); }); };
  const W = { ideal: 100, l3: 100, l5: 100 }, sum = { l3: 0, l5: 0 }; let n = 0, off = 0, pedOk = 0, worst = null;
  for (let seed = 1; seed <= 400; seed++) for (const g of SprintGen.list(seed * 7919, 12)) { if (g.kind !== 'v') continue; n++;
    // every push the graph asks for is a pedal setting, and its vₓ stays within what the cart can do
    if (g.pieces.every((p) => Driver.pedalOf(p.a) === p.a && Math.abs(p.a) <= Driver.AMAX)) pedOk++;
    for (const [k, f] of [['ideal', ideal], ['l3', late(0.3)], ['l5', late(0.5)]]) { const s = new Sim(); s.setTarget(g); f(s, s.target.motion);
      if (s.rec.some((r) => r.x <= TRACK.lo || r.x >= TRACK.hi)) off++;
      const p = s.result.pct; if (p < W[k]) { W[k] = p; if (k === 'l3') worst = g; } if (sum[k] != null) sum[k] += p; } }
  ok(pedOk === n, 'every push in every v–t graph is a pedal setting (0.05 m/s² steps, within ±1 m/s²): ' + pedOk + ' of ' + n);
  ok(off === 0, 'driving them never runs the cart into an end of the track (' + off + ' runs did)');
  ok(W.ideal === 100, 'a careful pedal driver matches every one of the ' + n + ' v–t graphs 100 % (worst ' + W.ideal + ' %)');
  ok(W.l3 >= 80, 'a student 0.3 s late at every change still matches every v–t graph (worst ' + W.l3 + ' %, average ' + Math.round(sum.l3 / n) + ' %)' + (W.l3 < 80 ? ' ' + JSON.stringify(worst) : ''));
  ok(W.l5 >= 70 && sum.l5 / n >= 85, 'half a second late: worst ' + W.l5 + ' %, average ' + Math.round(sum.l5 / n) + ' % (fair, not free)'); }

// ---- drivable in practice: on an x–t graph a careful driver with only the throttle (its 0.05 m/s steps) scores 85 % or more. (Not 100:
// at a jump in a v–t graph the sample at the jump's moment compares the old velocity with the new one, so even a
// perfect driver loses a few per cent on a graph with two big jumps, as on the star targets.) ----
{ let worst = 100, worstG = null, count = 0;
  for (let seed = 1; seed <= 30; seed++) for (const g of SprintGen.list(seed * 104729, 6)) { if (g.kind !== 'x') continue; const s = new Sim(); s.setTarget(g); const T = s.target; if (s.steer !== 'v') { worst = -1; break; } s.throttle(T.motion.at(0).v); s.play(); count++;
    for (let i = 0; i < 2000 && s.playing; i++) { const v = T.motion.at(Math.min(s.t + 1 / 60 - 1e-6, T.T - 1e-9)).v; s.throttle(Math.round(v / 0.05) * 0.05); s.tick(1 / 60); }
    const pct = s.result ? s.result.pct : 0; if (pct < worst) { worst = pct; worstG = g; } }
  ok(worst >= 85, 'throttle-only driving scores at least 85 % on all ' + count + ' graphs tried (worst ' + worst + ' %' + (worst < 90 ? ' on ' + JSON.stringify(worstG) : '') + ')'); }

// ---- the address ----
{ const P = SprintParams;
  ok(P.read('?sprint=1', 'hoppese.github.io').on && !P.read('', 'hoppese.github.io').on && !P.read('?sprint=0', 'x').on, 'only ?sprint=1 turns the sprint on');
  ok(!P.read('?sprint=1&task=1', 'x').on, 'never inside a bench task');
  ok(P.read('?sprint=1&board=http://localhost:8793', 'hoppese.github.io').board === 'https://board.sethhopper.com', 'no ?board= override on the public site');
  ok(P.read('?sprint=1&board=http://localhost:8793/', 'localhost').board === 'http://localhost:8793', '?board= on localhost');
  ok(P.read('?sprint=1&board=https://evil.example', '127.0.0.1').board === 'https://board.sethhopper.com', 'the override may only point at this computer'); }

// ---- a whole sprint, against a stand-in board, with a fake clock ----
const EVT = { id: '2026-W51-motion-lab', drill: 'motion-lab', game: 'match', seconds: 40, target: 10, threshold: 200, closes: '2026-12-18T22:00:00.000Z' };
function fakeBoard(open, log, practice) { return {
  now: async (d) => { log.push('now ' + d); return open ? { ok: true, data: { open: true, event: { ...EVT, open: true } } } : practice ? { ok: true, data: { open: false, practice: true, event: { ...EVT, open: false } } } : { ok: true, data: { open: false } }; },
  join: async (e, t, l) => { log.push('join ' + (t || '-') + (l ? ' link' : '')); return { ok: true, data: l ? { token: 'L'.repeat(22), nick: 'Quiet Heron', code: 'K7Q-2MX', best: 0, runs: 0, linked: true, bronze: false, threshold: 200 } : { token: t || 'T'.repeat(22), nick: 'Quiet Heron', code: 'K7Q-2MX', best: 0, runs: 0, linked: false, bronze: false, threshold: 200 } }; },
  start: async () => { log.push('start'); return { ok: true, data: { run: 'signed.run', seconds: 40 } }; },
  finish: async (e, t, run, c) => { log.push('finish ' + JSON.stringify(c)); return { ok: true, data: { best: c.score, improved: true, runs: 1, total: c.right, bronze: c.score >= 200, threshold: 200, board: { top: [{ nick: 'Quiet Heron', best: c.score, medal: 'gold' }], improved: [], bronze: 1, threshold: 200, total: c.right, target: 10, reached: false, players: 1 } } }; },
}; }
const mem = () => { let v = null; return { get: () => v, set: (x) => { v = x; } }; };

(async () => {
  { const log = [], sp = new Sprint(new Sim(), fakeBoard(false, log), { store: mem() }); await sp.open();
    ok(sp.state === 'closed' && log.join() === 'now motion-lab', 'no sprint this week: closed, and nothing else is asked'); }
  { const sp = new Sprint(new Sim(), { now: async () => ({ ok: false, network: true, why: 'The board could not be reached.' }) }, { store: mem() }); await sp.open();
    ok(sp.state === 'closed', 'a board that cannot be reached: closed, the bench carries on'); }

  const log = [], sim = new Sim(), store = mem(); let now = 1e9;
  sim.setTarget('there-back'); sim.choose('cars');
  const sp = new Sprint(sim, fakeBoard(true, log), { store, clock: () => now, seed: () => 777 });
  await sp.open();
  ok(sp.state === 'ready' && sp.me.nick === 'Quiet Heron' && sp.me.code === 'K7Q-2MX' && store.get() === 'T'.repeat(22), 'open: joined, the token kept in this browser');
  await sp.start();
  ok(sp.live && sim.mode === 'match' && sim.driving && sim.targetKey === 'custom' && !sim.playing, 'start: the first graph is shown, its clock not yet running');
  const norm = (P) => JSON.stringify(P.map((p) => [p.d, p.v == null ? null : p.v, p.a || 0]));
  ok(norm(sim.target.spec.pieces) === norm(SprintGen.make(777, 0).pieces), 'the first graph is the seed\'s graph 0');
  // play: drive each graph as a careful student would, frame by frame: the throttle on an x–t graph, the pedal on a v–t one
  const graphs = new Set(), steers = []; let frames = 0, dragged = 0;
  while (sp.live && frames < 60 * 60) { frames++; now += 1000 / 60; const m = sim.target.motion, t1 = Math.min(sim.t + 1 / 60 - 1e-6, sim.target.T - 1e-9);
    if (sp.phase === 'look' && steers.length === sp.i) steers.push(sim.target.kind + sim.steer);
    if (sp.phase === 'look') { sim.dragTo(3); if (sim.driver.x === 3) dragged++; }                               // (a drag does nothing)
    if (sim.steer === 'v') { if (!sim.playing && sp.phase === 'look') sim.throttle(m.at(0).v); if (sim.playing) sim.throttle(Math.round(m.at(t1).v / 0.05) * 0.05); }
    else { const err = m.at(t1).v - sim.driver.v; if (!sim.playing && sp.phase === 'look') sim.setPedal(m.at(0).a); if (sim.playing) sim.setPedal(Math.abs(err) > 0.02 ? Math.sign(err) : m.at(Math.min(sim.t, sim.target.T - 1e-9)).a); }
    sim.tick(1 / 60); sp.tick(); if (sp.live) graphs.add(sp.i); }
  ok(steers.length === 4 && steers.every((k) => k === 'xv' || k === 'va') && dragged === 0, 'each graph is steered by another quantity (x–t by the Throttle, v–t by the Pedal) and the cart cannot be dragged: ' + steers.join());
  await new Promise((r) => setTimeout(r, 0));
  // 40 s: look 2.5 + 10, look 1.5 + 10, look 1.5 + 10 = 35.5 s, then the 4th graph is cut off at 40 s and dropped
  const c = sp.claim();
  ok(sp.state === 'done' && c.asked === 3 && graphs.size === 4, '40 s: three graphs driven, the fourth dropped when time ran out (' + JSON.stringify(c) + ', ' + graphs.size + ' shown)');
  ok(c.score >= 255 && c.score <= 300 && c.right === 3, 'careful driving scores 85 % or more a graph, each counted as matched');
  ok(c.asked <= Math.floor(40 / 8) && c.score <= 100 * c.asked && c.score >= 80 * c.right, 'the claim passes the board\'s checks');
  ok(log[log.length - 1] === 'finish ' + JSON.stringify(c), 'the score is sent once at the end: ' + log.join(' | '));
  ok(sp.out.best === c.score && sp.out.improved && sp.out.board.players === 1 && sp.out.bronze === true && sp.me.bronze, 'the end screen has the best this week, bronze and the board');
  ok(sim.mode === 'cars' && sim.targetKey === 'there-back' && !sim.sprintNote, 'after the sprint the bench is back as it was');
  // ---- the board's rows on the end screen: however many it sends (today two, `top`; soon `podium`, three, and `me`) ----
  { const app = (P) => ({ sim, sprint: P, bench: null, state: {}, run: (f) => f, refresh() {} }), view = (board, me) => { const P = { state: 'done', me: { nick: me || 'Quiet Heron' }, event: EVT, out: { score: 250, right: 3, asked: 3, best: 250, board }, clock: () => now };
      const pn = new Panel(app(P)); Object.defineProperty(pn, 'sp', { value: P }); return pn.sprint(); };
    const two = view({ top: [{ nick: 'Bold Otter', best: 280, medal: 'gold' }, { nick: 'Quiet Heron', best: 250, medal: 'silver' }], improved: [], bronze: 1, total: 3, target: 10, players: 4 });
    ok(two.spTop.length === 2 && two.spTop[1].you === 'you' && two.spTop.map((t) => t.place).join() === '1,2', 'today\'s board (top: two rows) still shows two rows');
    const pod = [{ nick: 'Bold Otter', best: 290, medal: 'gold' }, { nick: 'Swift Lark', best: 280, medal: 'silver' }, { nick: 'Calm Newt', best: 270, medal: 'bronze' }];
    const three = view({ podium: pod, top: pod.slice(0, 2), me: { place: 7, of: 12 }, improved: [], bronze: 2, total: 3, target: 10, players: 12 });
    ok(three.spTop.length === 4 && three.spTop.map((t) => t.place + ' ' + t.nick).join() === '1 Bold Otter,2 Swift Lark,3 Calm Newt,7 Quiet Heron' && three.spTop[3].you === 'you' && /dashed/.test(three.spTop[3].row), 'podium (three) plus the player\'s own row (7th) under them: ' + three.spTop.map((t) => t.place + ' ' + t.nick).join(' | '));
    ok(/\(7th of 12\)/.test(three.spBestTxt), 'and "Your best this week: … (7th of 12)": ' + three.spBestTxt);
    const onPod = view({ podium: pod, me: { place: 2, of: 12 }, improved: [] }, 'Swift Lark');
    ok(onPod.spTop.length === 3 && onPod.spTop[1].you === 'you' && !/of 12/.test(onPod.spBestTxt), 'on the podium: no extra row');
    ok(Panel.ordinal(1) === '1st' && Panel.ordinal(2) === '2nd' && Panel.ordinal(3) === '3rd' && Panel.ordinal(11) === '11th' && Panel.ordinal(22) === '22nd', 'ordinals'); }

  sp.close(); ok(sp.state === 'ready', 'Back to the bench: ready for another sprint');

  // ---- the link token from the grade page: sent with join; the board's linked token is kept from then on ----
  { const log2 = [], st2 = mem(); st2.set('A'.repeat(22));
    const p2 = new Sprint(new Sim(), fakeBoard(true, log2), { store: st2, link: 'eyJ2IjoxfQ.' + 'S'.repeat(43) }); await p2.open();
    ok(log2[1] === 'join ' + 'A'.repeat(22) + ' link' && p2.me.linked && st2.get() === 'L'.repeat(22) && p2.link === '', 'a link goes with join; the linked token replaces the kept one: ' + log2.join(' | '));
    const P = SprintParams, T = 'eyJ2IjoxfQ.' + 'S'.repeat(43);
    ok(P.read('?sprint=1&link=' + T, 'hoppese.github.io').link === T && P.read('?sprint=1&link=nope', 'x').link === '', '?link= is read only when it looks like a link token');
    const hs = [], parent = {}, win = { parent, location: { hostname: 'hoppese.github.io' }, addEventListener: (t, h) => hs.push(h), removeEventListener: (t, h) => hs.splice(hs.indexOf(h), 1) }, got = [];
    P.listen((t) => got.push(t), win);
    hs[0]({ source: parent, origin: 'https://evil.example', data: { type: 'init', boardLink: T } });
    hs[0]({ source: {}, origin: 'https://moodle.earlham.edu', data: { type: 'init', boardLink: T } });
    ok(got.length === 0, 'a link by message: not from another origin, not from a window other than the parent');
    hs[0]({ source: parent, origin: 'https://moodle.earlham.edu', data: { type: 'init', boardLink: T } });
    ok(got.join() === T && hs.length === 0, 'the shell\'s init message (Moodle, the parent) passes it, once'); }

  // ---- after the Friday 5 p.m. close: practice only; nothing is joined, started or sent ----
  { const log3 = [], sim3 = new Sim(); let t3 = 2e9;
    const p3 = new Sprint(sim3, fakeBoard(false, log3, true), { store: mem(), clock: () => t3, seed: () => 99 }); await p3.open();
    ok(p3.state === 'ready' && p3.practice && !p3.me && log3.join() === 'now motion-lab', 'practice: ready, no join');
    await p3.start(); ok(p3.live, 'practice runs the same sprint');
    t3 += 41000; p3.tick(); await new Promise((r) => setTimeout(r, 0));
    ok(p3.state === 'done' && p3.out.practice && p3.out.board === null && p3.out.goal === 200 && log3.join() === 'now motion-lab', 'practice: done, nothing sent: ' + log3.join(' | '));
    ok(Sprint.closeWords('2026-12-18T22:00:00Z', Date.parse('2026-12-16T15:30:00Z')) === 'Closes Friday 5 p.m. (2 days 6 h left)' && Sprint.closeWords('2026-12-18T22:00:00Z', Date.parse('2026-12-18T22:00:00Z')) === 'Closed Friday 5 p.m.', 'the close in words'); }
  done('t-sprint');
})();
