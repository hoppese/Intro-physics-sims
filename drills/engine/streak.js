// drills/engine/streak.js: the rules of a streak drill, with no page code (so the tests run it in Node).
//
// A drill is { id, title, levels: [...] }. Each level is
//   { id, title, need (default 5), intro, gen(rng, ctx) -> question, check(question, answer) -> { right, reason, reveal } }
// where ctx = { n: how many questions this level has asked so far, prevKey: the last question's key }.
// A question has a `key` (two questions with the same key are the same question) and everything the page needs to show it.
//
// Progress, saved after every answer:
//   { v: 1, cur: level index on screen, lv: [[streak, best, mastered 0/1, asked, lastKey], ...] }
// A level is mastered by `need` right in a row; a miss sets the streak back to 0 and never takes mastery away.
import { seeded } from './rand.js';

export const NEED = 5;
export const MAX = 100;
const needOf = (level) => level.need || NEED;

export function freshState(drill) {
  return { v: 1, cur: 0, lv: drill.levels.map(() => [0, 0, 0, 0, '']) };
}

/** Rebuild progress from whatever was saved, ignoring anything that does not fit this drill. */
export function restore(saved, drill) {
  const st = freshState(drill);
  if (!saved || saved.v !== 1 || !Array.isArray(saved.lv)) return st;
  st.lv = st.lv.map((fresh, i) => {
    const r = saved.lv[i];
    if (!Array.isArray(r)) return fresh;
    const n = (x) => (Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);
    return [n(r[0]), n(r[1]), r[2] ? 1 : 0, n(r[3]), typeof r[4] === 'string' ? r[4].slice(0, 80) : ''];
  });
  st.cur = Number.isInteger(saved.cur) && saved.cur >= 0 && saved.cur < st.lv.length && isUnlocked(st, saved.cur) ? saved.cur : firstOpen(st);
  return st;
}

export const level = (st, i) => { const [streak, best, mastered, asked, lastKey] = st.lv[i]; return { streak, best, mastered: !!mastered, asked, lastKey }; };
export const isUnlocked = (st, i) => st.lv.slice(0, i).every((r) => r[2]);
/** The first level not yet mastered (or the last level once all are). */
export const firstOpen = (st) => { const i = st.lv.findIndex((r) => !r[2]); return i < 0 ? st.lv.length - 1 : i; };
export const masteredCount = (st) => st.lv.filter((r) => r[2]).length;
export const allMastered = (st) => st.lv.every((r) => r[2]);

/** What Moodle gets: levels mastered out of all levels, scaled to 100 (3 levels: 0, 33, 67, 100). */
export function score(st) {
  return { raw: Math.round((MAX * masteredCount(st)) / st.lv.length), max: MAX, done: allMastered(st) };
}

/** Count one answer on level i. Returns { streak, masteredNow } (masteredNow is true only the moment mastery is reached). */
export function record(st, drill, i, right, key) {
  const r = st.lv[i];
  r[3] += 1;
  r[4] = key ?? r[4];
  r[0] = right ? r[0] + 1 : 0;
  r[1] = Math.max(r[1], r[0]);
  const masteredNow = !r[2] && r[0] >= needOf(drill.levels[i]);
  if (masteredNow) r[2] = 1;
  return { streak: r[0], masteredNow };
}

/** The question on screen for level i: always the same for the same learner and count, never the same as the last one. */
export function questionFor(drill, st, i, learnerId) {
  const lv = drill.levels[i], [, , , asked, prevKey] = st.lv[i];
  const base = `${drill.id}|${learnerId}|${lv.id}|${asked}`;
  let q;
  for (let tryNo = 0; tryNo < 50; tryNo++) {
    q = lv.gen(seeded(base + '|' + tryNo), { n: asked, prevKey });
    if (q.key !== prevKey) return q;
  }
  return q;
}

export const needFor = needOf;
