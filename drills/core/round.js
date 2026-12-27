// drills/core/round.js: turns a round of core/rounds.js into an ordinary streak drill for engine/ui.js, from the
// existing games' levels (their question makers, pictures, inputs and checkers are used as they are).
//   first-time round: the listed levels, each its own level
//   return round with `levels`: the same (fbd-14)
//   return round with `from`: ONE mixed level. Its question maker deals a source with the engine's dealer (ctx.deal), so every
//     source comes up once before any comes up again and never twice in a row; the source then makes the question
//     with its own count (how often it has been dealt), its own deck of subjects and its last key. The question keeps
//     everything the source made (picture, input, checker) and carries q.core = { game, title, intro } for the page.
// Every round has the stuck rule on (engine/streak.js) and its own saved progress: drill id 'core-<round id>'.
import { dealer } from '../engine/rand.js';
import { ROUND, ROUNDS, SKILLS } from './rounds.js';
import { WORKED } from './worked.js';
import components from '../components/drill.js';
import vecmag from '../vecmag/drill.js';
import vecadd from '../vecadd/drill.js';
import vecunit from '../vecunit/drill.js';
import motiongraphs from '../motiongraphs/drill.js';
import forces from '../forces/drill.js';
import circular from '../circular/drill.js';
import torque from '../torque/drill.js';
import units from '../units/drill.js';
import proportions from '../proportions/drill.js';
import rearrange from '../rearrange/drill.js';
import separation from '../separation/drill.js';

/** The games a round may draw on, with the name shown above a dealt question. */
export const GAMES = {
  components: { drill: components, name: 'Components of a vector' },
  vecmag: { drill: vecmag, name: 'Vectors: magnitude and direction' },
  vecadd: { drill: vecadd, name: 'Vectors: adding' },
  vecunit: { drill: vecunit, name: 'Vectors: unit vectors' },
  motiongraphs: { drill: motiongraphs, name: 'Motion graphs' },
  forces: { drill: forces, name: 'Which way does the force point?' },
  circular: { drill: circular, name: 'Directions in circular motion' },
  torque: { drill: torque, name: 'Torque: which way does it turn?' },
  units: { drill: units, name: 'Unit conversions' },
  proportions: { drill: proportions, name: 'Proportional reasoning' },
  rearrange: { drill: rearrange, name: 'Rearranging equations' },
  separation: { drill: separation, name: 'The separation vector' },
};

/** A source as written in rounds.js ('game.level' or { src, where, note }) -> { key, game, level, where, note }. */
export function source(spec) {
  const s = typeof spec === 'string' ? { src: spec } : spec;
  const [g, l] = s.src.split('.');
  const G = GAMES[g];
  if (!G) throw new Error(`core: no game called ${g}`);
  const level = G.drill.levels.find((x) => x.id === l);
  if (!level) throw new Error(`core: ${g} has no level ${l}`);
  return { key: s.src, game: g, gameName: G.name, level, where: s.where || null, note: s.note || s.where?.note || '' };
}

/** A question from one source that passes its `where`: the source is asked again (and, for a level that changes its
 *  kind of question with ctx.n, with the next counts) until one fits. Deterministic for the same rng and ctx. */
export function genFrom(src, rng, ctx) {
  if (!src.where) return src.level.gen(rng, ctx);
  for (let j = 0; j < 12; j++) {
    // (from the 7th pass on without the last key: a source that never repeats its last subject could otherwise never
    // reach the one subject the restriction allows)
    // (ctx.where: the restriction itself, for a level that can deal only the questions it accepts, as rearrange/ does;
    // the other games ignore it)
    const cj = j ? { ...ctx, where: src.where, n: ctx.n + (j % 6), ...(j >= 6 ? { prevKey: '' } : {}) } : { ...ctx, where: src.where };
    for (let t = 0; t < 40; t++) { const q = src.level.gen(rng, cj); if (src.where(q)) return q; }
  }
  throw new Error(`core: no question from ${src.key} fits its restriction`);
}

const SEP = '~';
/** The mixed level of a return round. */
export function mixedLevel(round) {
  const srcs = round.from.map(source), L = srcs.length, idx = srcs.map((_, k) => k);
  return {
    id: 'mixed', title: round.title, need: 5,
    intro: round.intro,
    sources: srcs,
    gen(rng, ctx) {
      const n = ctx.n || 0;
      const k = ctx.deal ? ctx.deal(idx) : idx[n % L];
      const S = srcs[k];
      // every source is dealt exactly once per deck of L, so before deck b each source has been dealt b times
      const subN = Math.floor(n / L);
      const [pk, ...rest] = String(ctx.prevKey || '').split(SEP);
      // prefer: a round's weighting of how vectors are written (round.prefer, e.g. { hat: 2 }; engine/vform.js)
      const sub = { n: subN, tryNo: ctx.tryNo || 0, prevKey: pk === String(k) ? rest.join(SEP) : '', best: ctx.best, prefer: round.prefer,
        deal: dealer(`${ctx.seed ?? round.id}|${S.key}`, subN), seed: `${ctx.seed ?? round.id}|${S.key}` };
      const q = genFrom(S, rng, sub);
      return { ...q, key: `${k}${SEP}${q.key}`, ...(q.subject ? { subject: `${S.game}${SEP}${q.subject}` } : {}), src: k,
        core: { game: S.gameName, title: S.level.title, intro: S.level.intro || '' } };
    },
    check(q, a) { return srcs[q.src].level.check(q, a); },
    extras(q, a) { const S = srcs[q.src]; return S.level.extras ? S.level.extras(q, a) : null; },
  };
}

/** A round's own level: the source level itself, under an id that names its game; or, with `mix`, one mixed level of its
 *  own ({ id, title, intro, mix: [sources] }, as a return round's: fbd-14). */
function ownLevel(spec) {
  if (spec.mix) return { ...mixedLevel({ ...spec, from: spec.mix }), id: spec.id };
  const S = source(spec);
  const own = typeof spec === 'string' ? {} : spec;   // a source may give its level another title and opening here
  const lv = { ...S.level, id: S.key, source: S, ...(own.title ? { title: own.title } : {}), ...(own.intro ? { intro: own.intro } : {}) };
  if (S.where) lv.gen = (rng, ctx) => genFrom(S, rng, ctx);
  return lv;
}

/** "levels 5 and 6", "level 4", "levels 4 to 6" for a list of level numbers. */
export function levelsSaid(ns) {
  return ns.length === 1 ? `level ${ns[0]}` : ns.length === 2 ? `levels ${ns[0]} and ${ns[1]}` : `levels ${ns[0]} to ${ns.at(-1)}`;
}

/** The extra-credit activity's name for round r (also the Moodle activity's name: moodle/make_course.py reads it here):
 *  "Extra credit: Bridge 5 streak, levels 5 and 6". */
export const extraName = (r) => `Extra credit: Bridge ${r.bridge} streak, ${levelsSaid(r.extraLevels)}`;

/** The streak drill for round `id` ('vec-7'), or null when there is no such round or it is not built yet.
 *  part (rounds with extra-credit levels, rounds.js):
 *    ''       every level: the required ones, then the extra ones under "Extra credit" (the stand-alone page)
 *    'bridge' inside its Bridge: only the required levels, with a line saying the extra-credit levels are opened from
 *             the schedule (the same drill id and levels, so the questions are the ones it always dealt)
 *    'extra'  the extra-credit activity: only the extra levels, numbered as in the whole streak (4 and 5), every one of
 *             them counting; null for a round with no extra levels */
export function roundDrill(id, part = '') {
  const r = ROUND[id];
  if (!r || !r.built) return null;
  const all = r.from ? [mixedLevel(r)] : r.levels.map(ownLevel);
  const R = r.required, N = all.length, extra = part === 'extra';
  if (extra && R >= N) return null;
  const levels = extra ? all.slice(R) : part === 'bridge' ? all.slice(0, R) : all;
  const drill = {
    id: 'core-' + r.id + (extra ? '-extra' : ''),
    title: extra ? extraName(r) : `${SKILLS[r.skill].name}, Bridge ${r.bridge}: ${r.title}`,
    round: r, levels, stuck: true, noSprint: true,
    // the levels that earn the streak's points; the rest are extra credit (rounds.js `required`; engine/streak.js)
    required: part ? levels.length : R,
    /** The games level i draws its questions from (the help rule names a Weekly Sprint that has them, engine/ui.js). */
    gamesOf(i) { const lv = levels[i]; return (lv.sources || [lv.source]).map((s) => s.game); },
    /** The worked example for the stuck rule: for the kind of question just missed. */
    worked(i, q) {
      const lv = levels[i];
      const key = lv.sources ? lv.sources[q?.src ?? 0]?.key : lv.source?.key;
      return WORKED[key] || lv.intro;
    },
  };
  // the extra levels keep their numbers in the whole streak (4 and 5, not 1 and 2): engine/ui.js levelOffset
  if (extra) Object.assign(drill, { levelOffset: R, extraOf: { bridge: r.bridge, required: R } });
  // inside the Bridge: the line about the extra-credit levels, played elsewhere (engine/ui.js extraElsewhere)
  if (part === 'bridge' && R < N) drill.extraElsewhere = { levels: r.extraLevels, bridge: r.bridge };
  return drill;
}

export { ROUNDS, ROUND };
