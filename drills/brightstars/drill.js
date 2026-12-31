// drills/brightstars/drill.js: PHYS 115 (astronomy) drill, "Sky quiz: bright stars". Three levels; each has a question
// maker (gen) and a checker (check). No page code here: the tests run it in Node.
//
// The same real sky as the constellations drill (skydata.js, engine/sky.js). Questions alternate:
//   tap   "Tap Betelgeuse": the tap means the nearest star brighter than magnitude 3.2 within about 35 screen pixels
//         (engine/sky.js tappedStar); right when that is the star asked for. A miss names the star tapped (or its
//         constellation) and where the right one is from it.
//   name  One or two stars are circled and lettered; the student drags the right name into each letter's box.
// On levels 1 and 2 the constellations' lines are drawn as signposts that fade as the streak grows, none from silver on
// (engine/sky.js lineHelp); on level 3 they are hidden. After any
// answer the lines, the asked star (circled in green) and the names are drawn.
import { pick, shuffle } from '../engine/rand.js';
import { camera } from '../engine/sky.js';
import { VIEW, WIDE, skyOf, starNamed, frame, starsIn, starsAround, figure, inView, tappedStar, dirWords, skyShapes, figShapes, placeNames, lineHelp, HELP_LINES } from '../engine/sky.js';
import * as DATA from './skydata.js';

export const TITLE = 'Sky quiz: bright stars';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
export const sky = skyOf(DATA);

// Each star: its constellation (for the signpost lines and the view) and how to know it.
export const STARS = {
  Sirius: { con: 'CMa', how: 'the brightest star of the night sky; Orion\'s belt points to it.' },
  Betelgeuse: { con: 'Ori', how: 'the reddish shoulder of Orion, on the other side of the belt from Rigel.' },
  Rigel: { con: 'Ori', how: 'the blue-white knee of Orion, on the other side of the belt from Betelgeuse.' },
  Aldebaran: { con: 'Tau', how: 'the orange eye of Taurus, at the tip of the V; Orion\'s belt points the other way to it.' },
  Capella: { con: 'Aur', how: 'the bright corner of Auriga\'s five-sided ring, north of Orion.' },
  Procyon: { con: 'CMi', how: 'the bright star of the little dog, Canis Minor; with Sirius and Betelgeuse it makes the Winter Triangle.' },
  Castor: { con: 'Gem', how: 'one of the Gemini twins; Pollux is the brighter twin, on the side nearer Procyon.' },
  Pollux: { con: 'Gem', how: 'the brighter of the Gemini twins, on the side nearer Procyon; Castor is the other.' },
  Regulus: { con: 'Leo', how: 'the heart of Leo, at the bottom of the backward question mark (the Sickle).' },
  Arcturus: { con: 'Boo', how: 'orange, at the point of Boötes\'s kite: follow the arc of the Big Dipper\'s handle to it.' },
  Spica: { con: 'Vir', how: 'the bright star of Virgo: from Arcturus, keep going ("arc to Arcturus, spike to Spica").' },
  Vega: { con: 'Lyr', how: 'the brightest corner of the Summer Triangle, beside the small parallelogram of Lyra.' },
  Deneb: { con: 'Cyg', how: 'the tail of Cygnus, at the end of the Northern Cross\'s long line; a corner of the Summer Triangle.' },
  Altair: { con: 'Aql', how: 'the corner of the Summer Triangle farthest from the other two, between two fainter stars in a short line.' },
  Polaris: { con: 'UMi', how: 'the end of the Little Dipper\'s handle; the Big Dipper\'s pointer stars point to it. It is not especially bright.' },
  // the stars added once a learner is going for gold (and the fall stars, on the last level only)
  Bellatrix: { con: 'Ori', how: 'Orion\'s other shoulder, across from Betelgeuse and fainter than it.' },
  Elnath: { con: 'Tau', how: 'the tip of one horn of Taurus, far out from Aldebaran; it also closes Auriga\'s ring.' },
  Alhena: { con: 'Gem', how: 'the foot of Gemini, at the end of the twins away from Castor and Pollux, toward Orion.' },
  Adhara: { con: 'CMa', how: 'the bright star at the bottom of Canis Major, well below Sirius.' },
  Denebola: { con: 'Leo', how: 'the tail of Leo, at the far end of the lion from Regulus and the Sickle.' },
  Antares: { con: 'Sco', how: 'the red heart of Scorpius, between the claws and the long curved tail.' },
  Dubhe: { con: 'UMa', how: 'the lip of the Big Dipper\'s bowl: the pointer star nearer Polaris.' },
  Alkaid: { con: 'UMa', how: 'the end of the Big Dipper\'s handle.' },
  Alphecca: { con: 'CrB', how: 'the one bright star in the small half-circle of Corona Borealis, beside Boötes.' },
  Albireo: { con: 'Cyg', how: 'the head of Cygnus, at the foot of the Northern Cross, the far end from Deneb.' },
  Fomalhaut: { con: 'PsA', how: 'the lonely bright star of the fall sky, low in the south, in Piscis Austrinus.' },
  Alpheratz: { con: 'And', how: 'the corner of the Great Square of Pegasus where Andromeda\'s line of stars begins.' },
  Hamal: { con: 'Ari', how: 'the brightest star of the small bent line of Aries.' },
  Schedar: { con: 'Cas', how: 'the brightest star in the W of Cassiopeia, at one of its lower points.' },
  Mirfak: { con: 'Per', how: 'the brightest star of Perseus, between Cassiopeia and Capella.' },
};
export const WINTER_MORE = ['Bellatrix', 'Elnath', 'Alhena', 'Adhara'];
export const SPRING_SUMMER_MORE = ['Denebola', 'Antares', 'Dubhe', 'Alkaid', 'Alphecca', 'Albireo'];
export const FALL = ['Fomalhaut', 'Alpheratz', 'Hamal', 'Schedar', 'Mirfak'];
export const GOING_FOR_GOLD = 4;   // a best streak of 4 (silver) adds the extra stars
export const WINTER = ['Sirius', 'Betelgeuse', 'Rigel', 'Aldebaran', 'Capella', 'Procyon', 'Castor', 'Pollux'];
export const SPRING_SUMMER = ['Regulus', 'Arcturus', 'Spica', 'Vega', 'Deneb', 'Altair', 'Polaris'];
const idx = (name) => starNamed(sky, name);

/** One question's view: the star and its constellation's stars in the picture, slid so the star is not in the middle. */
export function makeView(rng, name, rot) {
  const con = STARS[name].con, need = [...new Set([idx(name), ...sky.figStars[con]])];
  const cam0 = frame(sky, rng, need, { rot, maxSc: 10, minSc: 6.5, m: 1.2 });
  // The star must not sit in the middle (its place would give it away): put it at a spot drawn at random from the
  // whole picture, at least 2.4 units from the center, keeping as much of its constellation in the picture as can be.
  const raw = cam0.raw(sky.vecs[idx(name)]);
  let cam = cam0, best = -1;
  for (let k = 0; k < 16; k++) {
    const T = [(rng() * 2 - 1) * (VIEW[2] - 1.7), (rng() * 2 - 1) * (VIEW[3] - 1.5)];
    if (Math.hypot(T[0], T[1]) < 2.4) continue;
    const c = camera(cam0.c, rot, cam0.sc, [T[0] - raw[0] * cam0.sc, T[1] - raw[1] * cam0.sc]);
    const seen = need.filter((i) => { const p = c.proj(sky.vecs[i]); return p && inView(p, 0.3); }).length / need.length;
    if (seen > best) { best = seen; cam = c; }
    if (seen >= 0.8) break;
  }
  const stars = starsIn(sky, cam);
  const figs = sky.CONS.map((c) => figure(sky, cam, c.id)).filter((f) => f.pts.some((p) => inView(p, -1)));
  const at = (n) => cam.proj(sky.vecs[idx(n)]);
  // the named stars of all the levels that are in this picture (for the second circled star, and for naming taps)
  const named = Object.keys(STARS).map((n) => ({ n, xy: at(n) })).filter((s) => s.xy && inView(s.xy, 0.6));
  return { stars: stars.map((s) => ({ i: s.i, xy: s.xy, mag: s.mag })), figs, named, around: starsAround(sky, cam) };
}
const conOfStar = (i) => sky.CONS.find((c) => sky.figStars[c.id].includes(i));
/** A star in words: its name, or "a fainter star of Orion", or "a faint star". */
function starWords(i) {
  const name = Object.keys(sky.NAMES).find((n) => sky.NAMES[n] === i);
  const c = conOfStar(i);
  if (name && STARS[name]) return name;
  if (name && sky.STARS[i][2] < 2.6) return c ? `${name}, in ${c.name}` : name;
  return c ? `a fainter star of ${c.name}` : 'a faint star';
}

function makeLevel(id, title, intro, { pool: basePool, more = [], lines = true }) {
  return {
    id, title, intro,
    gen(rng, ctx) {
      const kind = ctx.n % 2 === 0 ? 'tap' : 'name';
      const pool = (ctx.best || 0) >= GOING_FOR_GOLD ? [...basePool, ...more] : basePool;
      const prevName = String(ctx.prevKey || '').split('|')[1];
      let name;
      if (ctx.deal) name = ctx.deal(pool);   // dealt like cards: every star once before any comes round again
      else for (let tryNo = 0; tryNo < 20; tryNo++) { name = pick(rng, pool); if (name !== prevName) break; }
      // the sky turns through the night: a pattern leans one way rising and the other way setting (any way at all near Polaris)
      const rot = Math.round((rng() * 2 - 1) * (name === 'Polaris' ? 180 : 80));
      const { around, ...v } = makeView(rng, name, rot); // (the stars outside the picture are only drawn)
      const xy = v.named.find((s) => s.n === name)?.xy;
      const help = lines ? lineHelp(ctx.streak, MEDALS) : 'none';   // the lines fade as the streak grows (engine/sky.js)
      const scene = [...skyShapes(v.stars, VIEW, { sky, around }), ...(help === 'none' ? [] : v.figs.flatMap((f) => figShapes(f, HELP_LINES[help])))];
      const base = { name, rot, lines, help, view: VIEW, zoom: WIDE, v, at: xy, alt: 'A piece of the night sky, with stars drawn bigger the brighter they are.' };
      if (kind === 'tap') {
        // a wrong tap for the tests: the brightest other star in the picture (prefer another named one)
        const other = v.named.find((s) => s.n !== name) || { xy: v.stars.find((s) => s.i !== idx(name) && s.mag < 3 && Math.hypot(s.xy[0] - xy[0], s.xy[1] - xy[1]) > 1.5)?.xy };
        return { ...base, kind, key: `tap|${name}|${rot}`, wrongAt: other?.xy || null, prompt: `Tap <b>${name}</b>.`, scene,
          input: { type: 'point', tapOnly: true, box: WIDE, step: 0.05, start: [VIEW[0] + 0.6, VIEW[1] + 0.6], aria: 'Your tap', hint: 'Tap the star. Tap again to change it.' } };
      }
      // name: the star circled, and four names to pick from (plain buttons: nothing to drag)
      const out = [name];
      const names = shuffle(rng, [name, ...shuffle(rng, pool.filter((n) => n !== name)).slice(0, 3)]);
      const ring = { t: 'circle', at: xy, r: 0.5, c: 'starring' };
      return { ...base, kind, key: `name|${name}|${names.join(',')}|${rot}`, out, names, answer: names.indexOf(name), ringsAt: [xy],
        prompt: 'Which star is circled?', scene: [...scene, ring],
        input: { type: 'choice', options: names } };
    },
    check(q, a) {
      const v = q.v;
      const ask = q.kind === 'tap' ? [q.name] : q.out;
      // after any answer: the constellations of the stars asked about in green, the stars circled in green and named
      const cons = [...new Set(ask.map((n) => STARS[n].con))].map((c) => v.figs.find((f) => f.id === c)).filter(Boolean);
      const after = (extra = []) => [
        ...v.figs.filter((f) => !cons.includes(f)).flatMap((f) => figShapes(f, 'conline faint')),
        ...cons.flatMap((f) => figShapes(f, 'conline ans')),
        ...ask.flatMap((n) => { const p = v.named.find((s) => s.n === n).xy; return [{ t: 'circle', at: p, r: 0.5, c: 'starring ans' }]; }),
        ...extra,
        ...placeNames(ask.map((n) => { const p = v.named.find((s) => s.n === n).xy; return { f: { pts: [[p[0] - 0.3, p[1] - 0.3], [p[0] + 0.3, p[1] + 0.3]] }, text: n, c: 'conname ans', size: 0.3, must: true }; }), VIEW, cons.flatMap((f) => f.segs), (q.tags || []).map(([x, y]) => [x - 0.4, y - 0.3, x + 0.4, y + 0.7])),
      ];
      if (q.kind === 'tap') {
        if (!a) return { incomplete: 'Tap a star first.' };
        const why = `${q.name}: ${STARS[q.name].how}`;
        const got = tappedStar(v.stars, a), want = idx(q.name);
        if ((got && got.i === want) || Math.hypot(a[0] - q.at[0], a[1] - q.at[1]) <= 0.4) return { right: true, reason: why, after: after() };
        const lead = got ? `You tapped ${starWords(got.i)}. ${q.name} is ${dirWords(got.xy, q.at)} it. ` : `You tapped empty sky. ${q.name} is ${dirWords(a, q.at)} your tap. `;
        const mark = got ? [{ t: 'circle', at: got.xy, r: 0.4, c: 'starring me' }] : [];
        return { right: false, reason: lead + why, reveal: [], after: after(mark) };
      }
      if (a == null) return { incomplete: 'Pick a name first.' };
      return { right: a === q.answer, reason: `${q.name}: ${STARS[q.name].how}`, after: after() };
    },
  };
}

const L1 = makeLevel('winter', 'Winter stars',
  'Sirius, Betelgeuse, Rigel, Aldebaran, Capella, Procyon, Castor and Pollux. The picture is turned a different way each time, as the sky turns through the night. Going for gold adds four more stars. The lines fade as your streak grows. A miss brings them back.', { pool: WINTER, more: WINTER_MORE });
const L2 = makeLevel('springsummer', 'Spring and summer stars',
  'Regulus, Arcturus, Spica, Vega, Deneb, Altair and Polaris, turned a different way each time. Going for gold adds six more stars. The lines fade as your streak grows. A miss brings them back.', { pool: SPRING_SUMMER, more: SPRING_SUMMER_MORE });
const L3 = makeLevel('all', 'All fifteen, no lines',
  'All fifteen, with the constellation lines hidden: find them from the star patterns alone. Going for gold brings in fifteen more, with the fall stars.', { pool: [...WINTER, ...SPRING_SUMMER], more: [...WINTER_MORE, ...SPRING_SUMMER_MORE, ...FALL], lines: false });

export default { id: 'brightstars', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
