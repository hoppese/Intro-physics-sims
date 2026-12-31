// drills/engine/streak.js: the rules of a streak drill, with no page code (so the tests run it in Node).
//
// A drill is { id, title, levels: [...] }. Each level is
//   { id, title, need (default 5), intro, gen(rng, ctx) -> question, check(question, answer) -> { right, reason, reveal } }
// where ctx = { n: how many questions this level has asked so far, prevKey: the last question's key, best: the best run on
// it so far, streak: the run going on now (0 after a miss; in a sprint, the sprint's run) }.
// A question has a `key` (two questions with the same key are the same question) and everything the page needs to show it.
//
// Progress, saved after every answer:
//   { v: 1, cur: level index on screen, lv: [[streak, best, mastered 0/1, asked, lastKey, recent], ...], bd?: { t: token } }
// bd (only once the student has played a weekly sprint): the player token the sprint board gave (sprintui.js). It is
// not part of the score, and a fresh state has none, so progress of anyone who never plays is saved exactly as before.
// A level is mastered by `need` right in a row; a miss sets the streak back to 0 and never takes mastery away.
//
// Medals (Seth, 2026-11-30): credit comes from the BEST streak a learner has ever reached on a level, so it is never lost:
//   bronze = 3 in a row (80% of the level's credit), silver = 4 in a row (90%), gold = 5 in a row (100%).
// One counter, each medal a step beyond the last. A drill may set its own `medals` (same shape, lowest first), and
// `base`: credit a level is worth before any medal (0 by default; an optional, play-if-you-like drill can use it).
// The next level opens at the first medal, so nobody is stuck behind a gold.
import { seeded, dealer } from './rand.js';

export const NEED = 5;
export const MEDALS = [{ id: 'bronze', name: 'Bronze', streak: 3, credit: 0.8 }, { id: 'silver', name: 'Silver', streak: 4, credit: 0.9 }, { id: 'gold', name: 'Gold', streak: 5, credit: 1 }];
/** The same marks in words, for the practice levels of a Weekly Sprint's page: there bronze, silver and gold are the week's medals. */
export const WORD_MEDALS = MEDALS.map((m, i) => ({ ...m, name: ['Good start', 'Strong', 'Mastered'][i] }));
export const medalsOf = (drill) => (drill && drill.medals) || MEDALS;
/** The best medal reached on level i, or null. */
export const medal = (st, drill, i) => { const best = st.lv[i][1]; return [...medalsOf(drill)].reverse().find((m) => best >= m.streak) || null; };
/** The medal after the one held (null at the top). */
export const nextMedal = (st, drill, i) => { const best = st.lv[i][1]; return medalsOf(drill).find((m) => best < m.streak) || null; };
export const MAX = 100;
const needOf = (level, drill) => level.need || medalsOf(drill)[medalsOf(drill).length - 1].streak || NEED;

export function freshState(drill) {
  const st = { v: 1, cur: 0, lv: drill.levels.map(() => [0, 0, 0, 0, '']) };
  if (drill.stuck) st.sk = drill.levels.map(() => [0, 0]);
  return st;
}

// The stuck rule (Seth, 2026-12-16; off unless a drill sets `stuck`, on for the core-skill rounds in core/): after
// STUCK misses on a level without a medal, the page shows a worked example for that kind of question and says where to
// get help. Play goes on and the count is not reset; it shows once per level. Saved as st.sk = [[misses, shown 0/1], ...]
// only in drills that set `stuck` (true, or the number of misses), so every other drill saves exactly as before.
export const STUCK = 8;
export const stuckAfter = (drill) => (typeof drill?.stuck === 'number' ? drill.stuck : STUCK);

// The help rule (Seth, 2026-12-22; off unless a drill has `help`, which only a streak inside a Bridge gets, from its page:
// afterclass/engine/policy.js HELP_AFTER_MISSES and HELP_CREDIT): a level with `help.after` misses and no medal counts as
// done with help. It earns `help.credit` of the level's credit, the next level opens, and a medal later replaces it (a
// medal is always worth more). It is read from the misses the stuck rule already counts (st.sk), so nothing new is saved.
export const helpOf = (drill) => (drill?.help && drill.help.after >= 1 && drill.help.credit >= 0 ? drill.help : null);
/** Is level i done with help: enough misses, and no medal yet? */
export const helped = (st, drill, i) => { const H = helpOf(drill); return !!H && !medal(st, drill, i) && (st.sk?.[i]?.[0] || 0) >= H.after; };
/** The part of level i's credit earned so far (0 to 1): its medal's, or the help credit, or the drill's base. */
export const creditOf = (st, drill, i) => { const m = medal(st, drill, i); return m ? m.credit : helped(st, drill, i) ? helpOf(drill).credit : (drill?.base || 0); };
/** A part of the credit in words: 1/3 -> "one third". */
export const shareWords = (x) => ({ 33: 'one third', 50: 'half', 25: 'one quarter', 67: 'two thirds' }[Math.round(100 * x)] || `${Math.round(100 * x)}%`);

/** A sprint-board player token as saved, or '' when it is missing or not one (a short run of URL-safe characters). */
export const boardToken = (bd) => (bd && typeof bd.t === 'string' && /^[A-Za-z0-9._~-]{8,128}$/.test(bd.t) ? bd.t : '');

/** Rebuild progress from whatever was saved, ignoring anything that does not fit this drill. */
export function restore(saved, drill) {
  const st = freshState(drill);
  if (!saved || saved.v !== 1 || !Array.isArray(saved.lv)) return st;
  st.lv = st.lv.map((fresh, i) => {
    const r = saved.lv[i];
    if (!Array.isArray(r)) return fresh;
    const n = (x) => (Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);
    return [n(r[0]), n(r[1]), r[2] ? 1 : 0, n(r[3]), typeof r[4] === 'string' ? r[4].slice(0, 80) : '', ...(typeof r[5] === 'string' && /^([0-9a-z]{6}){1,6}$/.test(r[5]) ? [r[5]] : [])];
  });
  const t = boardToken(saved.bd);
  if (t) st.bd = { t };
  if (st.sk) st.sk = st.sk.map((fresh, i) => {
    const r = Array.isArray(saved.sk) ? saved.sk[i] : null;
    return Array.isArray(r) && Number.isFinite(r[0]) && r[0] >= 0 ? [Math.floor(r[0]), r[1] ? 1 : 0] : fresh;
  });
  st.cur = Number.isInteger(saved.cur) && saved.cur >= 0 && saved.cur < st.lv.length && isUnlocked(st, saved.cur, drill) ? saved.cur : firstOpen(st);
  return st;
}

/** Two copies of the same saved progress put together (two tabs or devices, or an old copy the browser's Back button put up): every level keeps
 *  its best run, its mastery and its counts; the run going on is that of the copy that has answered more there. b: the newer one (`n`). */
export function mergeSaved(one, two) {
  if (!one || !Array.isArray(one.lv)) return two; if (!two || !Array.isArray(two.lv)) return one;
  const [a, b] = (one.n || 0) > (two.n || 0) ? [two, one] : [one, two], top = (x, y) => Math.max(x || 0, y || 0);
  const each = (p, q, f) => Array.from({ length: Math.max(p.length, q.length) }, (_, i) => (!Array.isArray(p[i]) ? q[i] : !Array.isArray(q[i]) ? p[i] : f(p[i], q[i])));
  const out = { ...a, ...b, lv: each(a.lv, b.lv, (x, y) => { const r = [...((x[3] || 0) > (y[3] || 0) ? x : y)]; r[1] = top(x[1], y[1]); r[2] = x[2] || y[2] ? 1 : 0; return r; }) };
  if (Array.isArray(a.sk) && Array.isArray(b.sk)) out.sk = each(a.sk, b.sk, (x, y) => [top(x[0], y[0]), x[1] || y[1] ? 1 : 0]);
  return out;
}

export const level = (st, i) => { const [streak, best, mastered, asked, lastKey] = st.lv[i]; return { streak, best, mastered: !!mastered, asked, lastKey }; };
// (drill.open: ungraded practice, ui.js: every level is open from the start, so a page can send a student straight to
// the level it is about)
export const isUnlocked = (st, i, drill) => !!drill?.open || st.lv.slice(0, i).every((r, k) => r[2] || r[1] >= medalsOf(drill)[0].streak || helped(st, drill, k));
/** The first level not yet mastered (or the last level once all are). */
export const firstOpen = (st) => { const i = st.lv.findIndex((r) => !r[2]); return i < 0 ? st.lv.length - 1 : i; };
export const masteredCount = (st) => st.lv.filter((r) => r[2]).length;
export const allMastered = (st) => st.lv.every((r) => r[2]);

/** Required levels and extra credit (a drill's `required`, set by the core-skill rounds, core/rounds.js): only the first
 *  `required` levels earn the score; the levels after them are extra credit, which never change it. A level of extra
 *  credit is earned once it is finished (gold: mastered). With no `required`, every level is required, as before. */
export const requiredOf = (drill, n = drill?.levels?.length ?? 0) => { const r = drill?.required; return Number.isInteger(r) && r >= 1 && r < n ? r : n; };
/** For each extra-credit level, in order: is it earned (finished)? [] when there are none. */
export const extraEarned = (st, drill) => st.lv.slice(requiredOf(drill, st.lv.length)).map((r) => !!r[2]);

/** What Moodle gets: the medal credit of each required level, averaged and scaled to 100. Complete once every required
 *  level has a medal (or is done with help, above). extra: the extra-credit levels earned (they never change raw). */
export function score(st, drill) {
  const R = requiredOf(drill, st.lv.length);
  const credit = st.lv.slice(0, R).map((r, i) => creditOf(st, drill, i));
  const raw = Math.round((MAX * credit.reduce((x, y) => x + y, 0)) / R);
  const out = { raw, max: MAX, done: st.lv.slice(0, R).every((r, i) => !!medal(st, drill, i) || helped(st, drill, i)) };
  if (R < st.lv.length) out.extra = extraEarned(st, drill);   // (only a drill with extra credit: the others unchanged)
  return out;
}

/** Count one answer on level i. Returns { streak, masteredNow } (masteredNow is true only the moment mastery is reached);
 *  in a drill with the stuck rule also stuckNow (true only on the miss that reaches the count, once per level), and
 *  helpNow (true only on the miss that makes the level done with help). */
export function record(st, drill, i, right, key, subject) {
  const r = st.lv[i];
  r[3] += 1;
  r[4] = key ?? r[4];
  if (key != null) r[5] = ((typeof r[5] === 'string' ? r[5] : '') + mark(key, subject)).slice(-6 * keepOf(drill.levels[i]));
  const before = medal(st, drill, i), hadHelp = helped(st, drill, i);
  r[0] = right ? r[0] + 1 : 0;
  r[1] = Math.max(r[1], r[0]);
  const masteredNow = !r[2] && r[0] >= needOf(drill.levels[i], drill);
  if (masteredNow) r[2] = 1;
  const after = medal(st, drill, i);
  const out = { streak: r[0], masteredNow, medalNow: after && after !== before ? after : null };
  if (drill.stuck && st.sk) {
    const k = st.sk[i];
    if (!right && !before) k[0] += 1;
    out.stuckNow = !right && !before && !k[1] && k[0] >= stuckAfter(drill);
    if (out.stuckNow) k[1] = 1;
    if (helpOf(drill)) out.helpNow = !hadHelp && helped(st, drill, i);
  }
  return out;
}

// The last few questions of a level, so that none of them comes back within five (Seth: "deal, not draw"; a tester met the same
// crate and the same shopper twice in five). Each is six characters: three for the question's key, three for its subject (q.subject,
// if the level names one: the situation or the person it is about). Saved after the key, as r[5]; kept short because SCORM is small.
export const RECENT = 4;
const keepOf = (level) => Math.min(6, level?.recent || RECENT);   // (a level that takes turns between two kinds asks for a longer memory: recent: 6)
const h3 = (s) => { let a = 0x811c9dc5; for (let i = 0; i < s.length; i++) { a ^= s.charCodeAt(i); a = Math.imul(a, 0x01000193); } return ((a >>> 0) % 46656).toString(36).padStart(3, '0'); };
const mark = (key, subject) => h3(String(key ?? '')) + h3(String(subject || key || ''));
/** How long ago this question, or one on its subject, was asked: 1 for the last one, 0 for not lately. */
const ago = (recent, q) => { const m = mark(q.key, q.subject), L = Math.floor(recent.length / 6);
  for (let j = 1; j <= L; j++) { const r = recent.slice(6 * (L - j), 6 * (L - j) + 6); if (r.slice(0, 3) === m.slice(0, 3) || r.slice(3) === m.slice(3)) return j; }
  return 0; };

/** The question on screen for level i: always the same for the same learner and count, never the same as the last one, and not
 *  one of the last four (nor on the same subject) while the level has another; in a small level, the one asked longest ago. */
export function questionFor(drill, st, i, learnerId) {
  const lv = drill.levels[i], [, , , asked, prevKey] = st.lv[i];
  const base = `${drill.id}|${learnerId}|${lv.id}|${asked}`;
  const recent = typeof st.lv[i][5] === 'string' ? st.lv[i][5] : '';
  let q, best = null, bestAgo = 0;
  // (a level that deals its subjects from a deck gives the same one whatever the try: from the seventh try on, another deck)
  for (let tryNo = 0; tryNo < 50; tryNo++) {
    // seed: the same for every question of this learner's level (a level that deals from several sources keeps its own decks)
    q = lv.gen(seeded(base + '|' + tryNo), { n: asked, tryNo, prevKey, best: st.lv[i][1], streak: st.lv[i][0], deal: dealer(`${drill.id}|${learnerId}|${lv.id}${tryNo < 6 ? '' : `|again${tryNo}`}`, asked), seed: `${drill.id}|${learnerId}|${lv.id}` });
    if (q.key === prevKey) continue;
    const a = ago(recent, q); if (!a) return q;
    if (a > bestAgo) { best = q; bestAgo = a; }
  }
  return best || q;
}

export const needFor = needOf;
