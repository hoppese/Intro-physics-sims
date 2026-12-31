// drills/engine/sprint.js: the rules of a weekly sprint, with no page code (the tests run it in Node).
//
// A sprint lasts `seconds` (180 normally, set by the board). Questions come at random from ALL of the drill's levels,
// never the same question key twice in a row. Levels answered by drawing come up more often than levels answered by
// choosing or typing (Seth, 2026-12-12: where possible the drills make students act on the picture, and a sprint is the
// place to push that): a level that is all drawn is three times as likely as one that is all chosen or typed, a level
// that alternates is twice as likely. A level may set its own `sprintWeight` instead. They use the levels' own gen() with a fresh
// random seed, not the learner-seeded sequence of the ordinary drill, so a sprint never touches the ordinary progress.
// The score is the longest run of right answers; right and asked are counted too (the board breaks ties with right).
// The clock is wall-clock time (Date.now), so a hidden tab or a computer that slept cannot stretch a sprint.
import { seeded, dealer } from './rand.js';

/** A random generator with a fresh seed (crypto when there is one). */
export function freshRng() {
  let s = '';
  try { const a = new Uint32Array(4); globalThis.crypto.getRandomValues(a); s = Array.from(a).join('.'); } catch { s = String(Math.random()) + Date.now(); }
  return seeded('sprint|' + s);
}

/** How long a sprint lasts, in words: 180 -> "3 minutes", 90 -> "1 minute 30 seconds", 20 -> "20 seconds". */
export function lengthWords(seconds) {
  const m = Math.floor(seconds / 60), s = Math.round(seconds % 60);
  const part = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return [m ? part(m, 'minute') : '', s ? part(s, 'second') : ''].filter(Boolean).join(' ') || part(0, 'second');
}

/** "m:ss" for the clock (rounded up, so it shows 0:00 only when the time is really up). */
export function clockText(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/** The week's bronze goal in words (a drill's score is the longest run of right answers in one sprint). */
export const goalWords = (n) => `${n} right in a row`;

/** When the Weekly Sprint closes (Friday 5 p.m. New York time), in words, with the time left:
 *  "Closes Friday 5 p.m. (2 days 4 h left)", "Closes today at 5 p.m. (3 h 20 min left)", or "Closed Friday 5 p.m." */
export function closeWords(closes, now = Date.now()) {
  const c = Date.parse(closes);
  if (!Number.isFinite(c)) return 'Closes Friday 5 p.m.';
  const ms = c - now;
  if (ms <= 0) return 'Closed Friday 5 p.m.';
  const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
  const left = d ? `${d} ${d === 1 ? 'day' : 'days'} ${h} h left` : h ? `${h} h ${mi} min left` : `${Math.max(1, mi)} min left`;
  let today = false;
  try { const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }); today = f.format(new Date(c)) === f.format(new Date(now)); } catch { today = ms < 8 * 3600000; }
  return `Closes ${today ? 'today at 5 p.m.' : 'Friday 5 p.m.'} (${left})`;
}

/** The seconds left at which the clock is read out to screen readers (not every second). */
export const ANNOUNCE = [60, 30, 10];

// answered by acting on the picture: drawing arrows or rays, shaping a graph, drawing a graph in pieces (plot), placing a dot,
// sliding a marker, dragging a card, doing the steps of a rearrangement, tapping a part of an equation (pick)
export const DRAWN = new Set(['arrows', 'rays', 'sketch', 'plot', 'point', 'track', 'sort', 'bars', 'steps', 'pick']);
/** How likely each level is in a sprint: 1 + 2 x (the share of its questions answered by drawing), or its own sprintWeight. */
export function levelWeights(drill) {
  return drill.levels.map((lv, i) => {
    if (Number.isFinite(lv.sprintWeight) && lv.sprintWeight >= 0) return lv.sprintWeight;
    const probe = seeded('sprint-weight|' + drill.id + '|' + i);
    let drawn = 0; const N = 12;
    for (let k = 0; k < N; k++) { try { if (DRAWN.has(lv.gen(probe, { n: k, prevKey: '' })?.input?.type)) drawn += 1; } catch { /* a level that cannot be probed counts as plain */ } }
    return 1 + 2 * (drawn / N);
  });
}

export function makeSprint(drill, { seconds = 180, rng = freshRng(), now = () => Date.now() } = {}) {
  const L = drill.levels.length;
  const W = levelWeights(drill), Wsum = W.reduce((x, y) => x + y, 0);
  const pickLevel = () => { let r = rng() * Wsum; for (let i = 0; i < L; i++) { r -= W[i]; if (r < 0) return i; } return L - 1; };
  // per level: how many it has asked (its gen alternates kinds with ctx.n; start anywhere) and its last key
  const n = drill.levels.map(() => Math.floor(rng() * 1000)), prev = drill.levels.map(() => '');
  const deckSeed = String(rng());   // this sprint's own shuffle of each level's subjects
  let lastKey = null, startAt = null, stoppedAt = null;
  const sp = {
    seconds, run: 0, longest: 0, right: 0, asked: 0,
    /** Start the clock (at the moment the board said go). */
    start(at = now()) { startAt = at; stoppedAt = null; return sp; },
    get started() { return startAt != null; },
    elapsed: () => (startAt == null ? 0 : (stoppedAt ?? now()) - startAt),
    remaining: () => Math.max(0, seconds * 1000 - sp.elapsed()),
    over: () => startAt != null && (stoppedAt != null || sp.remaining() <= 0),
    /** Stop the clock early (the student pressed Stop). */
    stop() { if (startAt != null && stoppedAt == null) stoppedAt = now(); },
    /** The next question: { level (index), q }. */
    next() {
      const i = pickLevel(), lv = drill.levels[i];
      let q = null;
      for (let tryNo = 0; tryNo < 50; tryNo++) {
        q = lv.gen(rng, { n: n[i], prevKey: prev[i], streak: sp.run, deal: dealer(`${deckSeed}|${lv.id}`, n[i]), seed: `${deckSeed}|${lv.id}` });
        if (q.key !== lastKey) break;
      }
      n[i] += 1; prev[i] = q.key; lastKey = q.key;
      return { level: i, q };
    },
    /** Count one answer. Returns false (and counts nothing) once the time is up. */
    answer(right) {
      if (!sp.started || sp.over()) return false;
      sp.asked += 1;
      if (right) { sp.right += 1; sp.run += 1; sp.longest = Math.max(sp.longest, sp.run); } else sp.run = 0;
      return true;
    },
    /** What is sent to the board: the board refuses asked > seconds / 1.5, so the counts are kept inside that. */
    result() {
      const asked = Math.min(sp.asked, Math.floor(seconds / 1.5)), right = Math.min(sp.right, asked), streak = Math.min(sp.longest, right);
      return { streak, right, asked };
    },
  };
  return sp;
}
