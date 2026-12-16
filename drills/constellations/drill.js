// drills/constellations/drill.js: PHYS 115 (astronomy) drill, "Sky quiz: constellations". Three levels; each has a
// question maker (gen) and a checker (check). No page code here: the tests run it in Node.
//
// The sky is real: the stars to magnitude 5 and the stick figures of Seth's planetarium (skydata.js, see its header for
// the sources), drawn as a flat picture of a piece of sky about 60° across (engine/sky.js). No lines are drawn until
// the student answers. Questions alternate:
//   tap   "Tap the stars of Orion": a tap anywhere inside the pattern (its outline, grown by about 25 screen pixels)
//         counts. A miss names what was tapped and where the right one is from it.
//   name  One or two patterns are outlined and lettered; the student drags the right name card into each letter's box
//         (one or two cards are spare).
// After any answer every stick figure in the picture is drawn faintly with its name, the one asked about in green.
import { pick, shuffle } from '../engine/rand.js';
import { VIEW, skyOf, frame, starsIn, figure, figureInView, tappedFigures, dirWords, skyShapes, figShapes, placeNames, inView, tagAt } from '../engine/sky.js';
import * as DATA from './skydata.js';

export const TITLE = 'Sky quiz: constellations';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
export const sky = skyOf(DATA);

// How to know each one (the reason shown after an answer). Names as students say them.
export const KNOW = {
  Ori: { say: 'Orion', how: 'three stars in a row make his belt, between red Betelgeuse (a shoulder) and blue-white Rigel (a knee).' },
  UMa: { say: 'Ursa Major (the Big Dipper)', how: 'the Big Dipper is the bear\'s back and tail: four stars make the bowl and three the bent handle.' },
  Cas: { say: 'Cassiopeia', how: 'five bright stars in a W (or an M), on the other side of Polaris from the Big Dipper.' },
  Tau: { say: 'Taurus', how: 'a V of stars (the bull\'s face) with orange Aldebaran at one tip, and two long horns; the Pleiades cluster rides on its back.' },
  Gem: { say: 'Gemini', how: 'the twins: two long lines of stars side by side, with their heads Castor and Pollux, northeast of Orion.' },
  Leo: { say: 'Leo', how: 'a backward question mark (the Sickle, the lion\'s head) ending in Regulus, and a triangle for the hindquarters.' },
  CMa: { say: 'Canis Major', how: 'the big dog, with Sirius, the brightest star of the night sky, in its chest; the line of Orion\'s belt points to it.' },
  Aur: { say: 'Auriga', how: 'a big five-sided ring of stars with bright Capella at one corner, north of Orion.' },
  UMi: { say: 'Ursa Minor (the Little Dipper)', how: 'the Little Dipper: Polaris is the end of its handle, and the Big Dipper\'s pointer stars point to it.' },
  Boo: { say: 'Boötes', how: 'a kite (or an ice-cream cone) with orange Arcturus at its point; follow the arc of the Big Dipper\'s handle to it.' },
  Vir: { say: 'Virgo', how: 'a big, sprawling Y of fainter stars with bright Spica at the bottom; "arc to Arcturus, spike to Spica".' },
  Cyg: { say: 'Cygnus', how: 'the swan, or the Northern Cross: a long line and a crossbar, with Deneb at the end of the long line (the swan\'s tail).' },
  Lyr: { say: 'Lyra', how: 'a small parallelogram of stars hanging from Vega, one of the brightest stars of summer.' },
  Per: { say: 'Perseus', how: 'curving lines of stars between Cassiopeia and the Pleiades, with Mirfak in the middle and Algol on one leg.' },
  And: { say: 'Andromeda', how: 'two lines of stars fanning out from a corner of the Great Square of Pegasus, toward Perseus.' },
  Peg: { say: 'Pegasus', how: 'the Great Square: four stars making a big, nearly empty square (one corner, Alpheratz, belongs to Andromeda).' },
};
export const LIST1 = ['Ori', 'UMa', 'Cas', 'Tau', 'Gem', 'Leo', 'CMa', 'Aur'];
export const LIST2 = ['UMi', 'Boo', 'Vir', 'Cyg', 'Lyr', 'Per', 'And', 'Peg'];
const sayOf = (id) => KNOW[id]?.say || sky.byId[id].name;

/** One question's sky: a camera that holds the target's whole figure, slid so it is not in the middle, and the
 *  figures in the picture. rot: degrees the sky is turned. */
export function makeView(rng, id, rot) {
  for (let tryNo = 0; ; tryNo++) {
    const cam = frame(sky, rng, sky.figStars[id], { rot, maxSc: 11, minSc: 6.5, m: 0.8 });
    const stars = starsIn(sky, cam);
    const figs = sky.CONS.map((c) => figure(sky, cam, c.id)).filter((f) => f.pts.some((p) => p[0] > VIEW[0] - 1 && p[0] < VIEW[2] + 1 && p[1] > VIEW[1] - 1 && p[1] < VIEW[3] + 1));
    const target = figs.find((f) => f.id === id);
    if (figureInView(target, 0.25) || tryNo > 20) return { cam, stars, figs, target };
  }
}

const tilt = (rng, turned) => (turned ? Math.round(rng() * 360) : Math.round((rng() * 2 - 1) * 15));
// After an answer: every stick figure in the picture faintly, the highlighted ones (hi: [[figure, 'ans' | 'me']]) on
// top, and names that do not overlap: the highlighted ones first, then the faint ones that fit.
const afterShapes = (v, hi = [], tags = []) => {
  const lit = new Set(hi.map(([f]) => f.id));
  return [
    ...v.figs.filter((f) => !lit.has(f.id)).flatMap((f) => figShapes(f, 'conline faint')),
    ...hi.flatMap(([f, cls]) => figShapes(f, 'conline ' + cls)),
    ...placeNames([...hi.map(([f, cls]) => ({ f, text: sayOf(f.id), c: 'conname ' + cls, size: 0.3, own: true })),
      ...v.figs.filter((f) => !lit.has(f.id) && f.pts.length >= 3 && f.pts.filter((p) => inView(p)).length >= f.pts.length * 0.6).map((f) => ({ f, text: f.name, c: 'conname faint', size: 0.23 }))], VIEW, hi.flatMap(([f]) => f.segs), tags.map(([x, y]) => [x - 0.4, y - 0.3, x + 0.4, y + 0.7])),
  ];
};
const LETTERS = ['A', 'B', 'C'];

function makeLevel(id, title, intro, { pool, weightNew = null, turned = false, outlined = 1, spare = 2 }) {
  return {
    id, title, intro,
    gen(rng, ctx) {
      const kind = ctx.n % 2 === 0 ? 'tap' : 'name';
      const prevId = String(ctx.prevKey || '').split('|')[1];
      let cid;
      for (let tryNo = 0; tryNo < 20; tryNo++) {
        // a level that adds new patterns asks about the new ones two times in three
        cid = weightNew && rng() < 2 / 3 ? pick(rng, weightNew) : pick(rng, pool);
        if (cid !== prevId) break;
      }
      const rot = tilt(rng, turned);
      const { stars, figs: allFigs, target } = makeView(rng, cid, rot);
      const v = { figs: allFigs, target }; // plain data only (no camera functions), so a question can be compared and kept
      const base = { cid, rot, view: VIEW, alt: `A piece of the night sky${turned ? ', turned' : ''}, with stars drawn bigger the brighter they are.` };
      const scene = skyShapes(stars);
      if (kind === 'tap') {
        return { ...base, kind, key: `tap|${cid}|${rot}`, v, prompt: `Tap the stars of <b>${sayOf(cid)}</b>.`, scene,
          input: { type: 'point', box: VIEW, step: 0.05, start: [VIEW[0] + 0.6, VIEW[1] + 0.6], aria: 'Your tap', hint: 'Tap anywhere in the pattern. Tap again to change it.' } };
      }
      // name: the target outlined (A), and on levels 2 and 3 a second pattern of the level in the picture (B)
      const others = shuffle(rng, pool.filter((x) => x !== cid && v.figs.some((f) => f.id === x && figureInView(f, 0.3) && Math.hypot(f.center[0] - v.target.center[0], f.center[1] - v.target.center[1]) > 2.5)));
      const out = shuffle(rng, [cid, ...others.slice(0, outlined - 1)]);
      const figs = out.map((x) => v.figs.find((f) => f.id === x));
      const spares = shuffle(rng, pool.filter((x) => !out.includes(x))).slice(0, spare + (outlined - out.length));
      const cards = shuffle(rng, [...out, ...spares]).map((x) => ({ id: x, html: sky.byId[x].name, short: sky.byId[x].name })); // the plain names: short cards
      const targets = out.map((x, k) => ({ id: LETTERS[k], html: LETTERS[k] }));
      const solution = Object.fromEntries(out.map((x, k) => [LETTERS[k], x]));
      const tags = figs.map((f, k) => ({ t: 'label', at: tagAt(f, figs), s: LETTERS[k], c: 'tag' }));
      return { ...base, kind, key: `name|${cid}|${out.join(',')}|${rot}`, v, out, figs: out, tags: tags.map((t) => t.at),
        prompt: out.length > 1 ? 'Which constellations are outlined? Drag each name into its letter\'s box.' : 'Which constellation is outlined? Drag its name into the box.',
        scene: [...scene, ...figs.flatMap((f) => figShapes(f, 'conline ask')), ...tags],
        input: { type: 'sort', cards, targets, solution, layout: 'bins', hint: 'Or tap a name, then the box. Keyboard: Tab, then the arrow keys.' } };
    },
    check(q, a) {
      const v = q.v;
      if (q.kind === 'tap') {
        if (!a) return { incomplete: 'Tap the picture first: anywhere in the pattern.' };
        const hits = tappedFigures(v.figs, a), tgt = v.target;
        const why = `${sayOf(q.cid)}: ${KNOW[q.cid].how}`;
        if (hits.includes(q.cid)) return { right: true, reason: why, after: afterShapes(v, [[tgt, 'ans']]) };
        const got = hits.length ? v.figs.find((f) => f.id === hits[0]) : null;
        const lead = got
          ? `You tapped ${sayOf(got.id)}. ${sayOf(q.cid)} is ${dirWords(got.center, tgt.center)} it. `
          : `You tapped empty sky. ${sayOf(q.cid)} is ${dirWords(a, tgt.center)} your tap. `;
        // the green figure is the "right answer" of the color key; everything is drawn in `after`
        return { right: false, reason: lead + why, reveal: [], after: afterShapes(v, [[tgt, 'ans'], ...(got ? [[got, 'me']] : [])]) };
      }
      const got = a || {};
      if (q.out.some((x, k) => !got[LETTERS[k]])) return { incomplete: q.out.length > 1 ? 'Put a name in every box first.' : 'Drag a name into the box first.' };
      const right = q.out.every((x, k) => got[LETTERS[k]] === x);
      const figs = q.out.map((x) => v.figs.find((f) => f.id === x));
      // kept short (the page must fit a laptop screen): how to know the first one missed (or A)
      const miss = q.out.find((x, k) => got[LETTERS[k]] !== x) || q.out[0];
      const why = `${sayOf(miss)}: ${KNOW[miss].how}`; // (the boxes and the picture already show which is which)
      return { right, reason: why, after: afterShapes(v, figs.map((f) => [f, 'ans']), q.tags) };
    },
  };
}

const L1 = makeLevel('winter', 'Eight to start',
  'Orion, the Big Dipper, Cassiopeia, Taurus, Gemini, Leo, Canis Major, Auriga. North is up.',
  { pool: LIST1 });
const L2 = makeLevel('eightmore', 'Eight more',
  'Add the Little Dipper, Boötes, Virgo, Cygnus, Lyra, Perseus, Andromeda, Pegasus.',
  { pool: [...LIST1, ...LIST2], weightNew: LIST2, outlined: 2, spare: 1 });
const L3 = makeLevel('turned', 'All sixteen, any way up',
  'All sixteen, turned any way: as the night goes on, a pattern is not always upright.',
  { pool: [...LIST1, ...LIST2], turned: true, outlined: 2, spare: 1 });

export default { id: 'constellations', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
