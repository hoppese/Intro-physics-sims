// The weekly sprint (src/68-sprint.js): the generated graphs (deterministic, drivable, alternating, mixed difficulty),
// the address, and a whole sprint against a stand-in board with a fake clock.
const L = require('./load.js'), { Sim, SprintGen, SprintParams, Sprint, Driver, customTarget, TRACK, ok, near, done } = L;

// ---- the generator ----
{ const a = SprintGen.list(12345, 16), b = SprintGen.list(12345, 16), c = SprintGen.list(54321, 16);
  ok(JSON.stringify(a) === JSON.stringify(b), 'the same seed gives the same graphs');
  ok(JSON.stringify(a) !== JSON.stringify(c), 'another seed gives other graphs');
  ok(JSON.stringify(SprintGen.make(12345, 7)) === JSON.stringify(a[7]), 'graph i depends only on (seed, i)'); }

{ let bad = 0, alt = 0, mix = 0, fall = 0, n = 0; const shapes = {}, kinds = { x: 0, v: 0 };
  for (let seed = 1; seed <= 400; seed++) { const G = SprintGen.list(seed * 7919, 18);
    G.forEach((g, i) => { n++; shapes[g.shape] = (shapes[g.shape] || 0) + 1; kinds[g.kind]++; if (g.shape === 'fallback') fall++;
      if (!SprintGen.drivable(g)) { bad++; if (bad < 4) console.log('not drivable', JSON.stringify(g)); }
      // and by the lab's own rules for a set-up's target, the track's real ends, the drive control's limits
      const C = customTarget(g); if (!C) bad++; else for (let k = 0; k <= 500; k++) { const q = C.motion.at(Math.min(10 * k / 500, 10 - 1e-9));
        if (q.x < TRACK.lo || q.x > TRACK.hi || Math.abs(q.v) > Driver.VMAX || Math.abs(q.a) > Driver.PUSH + 1e-9) { bad++; break; } }
      if (i && g.kind === G[i - 1].kind) alt++; });
    for (let k = 0; k + 3 <= G.length; k += 3) if (G.slice(k, k + 3).map((g) => g.stars).sort().join() !== '1,2,3') mix++; }
  ok(bad === 0, 'every generated graph is drivable: on the track, |v| ≤ 0.8 m/s, |a| ≤ ' + Driver.PUSH + ' m/s², pieces ≥ 1 s, 10 s (' + bad + ' of ' + n + ' not)');
  ok(fall === 0, 'the generator never falls back to its stand-in graph');
  ok(alt === 0, 'x–t and v–t graphs alternate');
  ok(mix === 0, 'each block of three graphs has one of each difficulty');
  ok(Math.abs(kinds.x - kinds.v) < n * 0.05, 'as many x–t as v–t graphs');
  const want = ['steady', 'wait-walk-wait', 'walk-stop', 'out-wait-back', 'two-speeds', 'start-cruise-stop', 'speeding-up', 'turn-around', 'speed-up-cruise'];
  ok(want.every((k) => shapes[k] > n / 40), 'all nine shapes come up: ' + JSON.stringify(shapes)); }

// ---- drivable in practice: a careful driver with only the throttle (its 0.05 m/s steps) scores 85 % or more. (Not 100:
// at a jump in a v–t graph the sample at the jump's moment compares the old velocity with the new one, so even a
// perfect driver loses a few per cent on a graph with two big jumps, as on the star targets.) ----
{ let worst = 100, worstG = null, count = 0;
  for (let seed = 1; seed <= 30; seed++) for (const g of SprintGen.list(seed * 104729, 6)) { const s = new Sim(); s.setTarget(g); const T = s.target; s.throttle(T.motion.at(0).v); s.play(); count++;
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
function fakeBoard(open, log) { return {
  now: async (d) => { log.push('now ' + d); return open ? { ok: true, data: { open: true, event: { id: '2026-W51-motion-lab', drill: 'motion-lab', game: 'match', seconds: 40, target: 10 } } } : { ok: true, data: { open: false } }; },
  join: async (e, t) => { log.push('join ' + (t || '-')); return { ok: true, data: { token: t || 'T'.repeat(22), nick: 'Quiet Heron', code: 'K7Q-2MX', best: 0, runs: 0 } }; },
  reroll: async () => { log.push('reroll'); return { ok: true, data: { nick: 'Calm Otter' } }; },
  start: async () => { log.push('start'); return { ok: true, data: { run: 'signed.run', seconds: 40 } }; },
  finish: async (e, t, run, c) => { log.push('finish ' + JSON.stringify(c)); return { ok: true, data: { best: c.score, improved: true, runs: 1, total: c.right, board: { top: [{ nick: 'Quiet Heron', best: c.score }], jump: null, total: c.right, target: 10, reached: false, players: 1 } } }; },
}; }
const mem = () => { let v = null; return { get: () => v, set: (x) => { v = x; } }; };

(async () => {
  { const log = [], sp = new Sprint(new Sim(), fakeBoard(false, log), { store: mem() }); await sp.open();
    ok(sp.state === 'closed' && log.join() === 'now motion-lab', 'no sprint this week: closed, and nothing else is asked'); }
  { const sp = new Sprint(new Sim(), { now: async () => ({ ok: false, network: true, why: 'The board could not be reached.' }) }, { store: mem() }); await sp.open();
    ok(sp.state === 'closed', 'a board that cannot be reached: closed, the lab carries on'); }

  const log = [], sim = new Sim(), store = mem(); let now = 1e9;
  sim.setTarget('there-back'); sim.choose('cars');
  const sp = new Sprint(sim, fakeBoard(true, log), { store, clock: () => now, seed: () => 777 });
  await sp.open();
  ok(sp.state === 'ready' && sp.me.nick === 'Quiet Heron' && sp.me.code === 'K7Q-2MX' && store.get() === 'T'.repeat(22), 'open: joined, the token kept in this browser');
  await sp.reroll(); ok(sp.me.nick === 'Calm Otter', 're-roll gives a new nickname');
  await sp.start();
  ok(sp.live && sim.mode === 'match' && sim.driving && sim.targetKey === 'custom' && !sim.playing, 'start: the first graph is shown, its clock not yet running');
  const norm = (P) => JSON.stringify(P.map((p) => [p.d, p.v == null ? null : p.v, p.a || 0]));
  ok(norm(sim.target.spec.pieces) === norm(SprintGen.make(777, 0).pieces), 'the first graph is the seed\'s graph 0');
  // play: drive each graph with the throttle, as a careful student would, frame by frame
  const graphs = new Set(); let frames = 0;
  while (sp.live && frames < 60 * 60) { frames++; now += 1000 / 60;
    if (!sim.playing && sp.phase === 'look') sim.throttle(sim.target.motion.at(0).v);      // (set the throttle while looking)
    if (sim.playing) { const v = sim.target.motion.at(Math.min(sim.t + 1 / 60 - 1e-6, sim.target.T - 1e-9)).v; sim.throttle(Math.round(v / 0.05) * 0.05); }
    sim.tick(1 / 60); sp.tick(); if (sp.live) graphs.add(sp.i); }
  await new Promise((r) => setTimeout(r, 0));
  // 40 s: look 2.5 + 10, look 1.5 + 10, look 1.5 + 10 = 35.5 s, then the 4th graph is cut off at 40 s and dropped
  const c = sp.claim();
  ok(sp.state === 'done' && c.asked === 3 && graphs.size === 4, '40 s: three graphs driven, the fourth dropped when time ran out (' + JSON.stringify(c) + ', ' + graphs.size + ' shown)');
  ok(c.score >= 255 && c.score <= 300 && c.right === 3, 'careful driving scores 85 % or more a graph, each counted as matched');
  ok(c.asked <= Math.floor(40 / 8) && c.score <= 100 * c.asked && c.score >= 80 * c.right, 'the claim passes the board\'s checks');
  ok(log[log.length - 1] === 'finish ' + JSON.stringify(c), 'the score is sent once at the end: ' + log.join(' | '));
  ok(sp.out.best === c.score && sp.out.improved && sp.out.board.players === 1, 'the end screen has the best this week and the board');
  ok(sim.mode === 'cars' && sim.targetKey === 'there-back' && !sim.sprintNote, 'after the sprint the lab is back as it was');
  sp.close(); ok(sp.state === 'ready', 'Back to the lab: ready for another sprint');
  done('t-sprint');
})();
