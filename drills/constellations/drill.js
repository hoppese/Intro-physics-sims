// drills/constellations/drill.js: PHYS 115 (astronomy) drill, "Sky quiz: constellations". Three levels; each has a
// question maker (gen) and a checker (check). No page code here: the tests run it in Node.
//
// The sky is real: the stars to magnitude 5 and the stick figures of Seth's planetarium (skydata.js, see its header for
// the sources), drawn as a flat picture of a piece of sky about 60° across (engine/sky.js). No lines are drawn until
// the student answers. Questions alternate:
//   tap   "Move the circle so that it goes around Orion": a circle just bigger than the pattern, dragged (or tapped)
//         into place inside a dashed box that says roughly where to look; right when every star of the pattern is
//         inside it. A miss says which way the pattern is from the circle (and what the circle is on).
//   name  One pattern is outlined; the student picks its name from four (plain buttons: nothing to drag).
// The sky is dark with the stars in their own colors, as in the planetarium, and the student can zoom and slide it
// (Seth, 2026-12-16).
// After any answer every stick figure in the picture is drawn faintly with its name, the one asked about in green.
import { pick, shuffle } from '../engine/rand.js';
import { VIEW, WIDE, skyOf, frame, starsIn, starsAround, figure, figureInView, tappedFigures, dirWords, skyShapes, figShapes, placeNames, inView, lassoFor, lassoed, lineHelp } from '../engine/sky.js';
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
    const cam = frame(sky, rng, sky.figStars[id], { rot, maxSc: 8, minSc: 5.5, m: 1.7, slide: [2.2, 1.2] })   // room around the pattern: it is one of several in the picture;
    const stars = starsIn(sky, cam);
    const figs = sky.CONS.map((c) => figure(sky, cam, c.id)).filter((f) => f.pts.some((p) => p[0] > VIEW[0] - 1 && p[0] < VIEW[2] + 1 && p[1] > VIEW[1] - 1 && p[1] < VIEW[3] + 1));
    const target = figs.find((f) => f.id === id);
    if (figureInView(target, 0.25) || tryNo > 20) return { cam, stars, figs, target, around: starsAround(sky, cam) };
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
function makeLevel(id, title, intro, { pool, weightNew = null, turned = false }) {
  return {
    id, title, intro,
    gen(rng, ctx) {
      const kind = ctx.n % 2 === 0 ? 'tap' : 'name';
      const prevId = String(ctx.prevKey || '').split('|')[1];
      let cid;
      for (let tryNo = 0; tryNo < 20; tryNo++) {
        // a level that adds new patterns asks about the new ones two times in three
        cid = ctx.deal ? ctx.deal(weightNew ? [...pool, ...weightNew, ...weightNew] : pool) : weightNew && rng() < 2 / 3 ? pick(rng, weightNew) : pick(rng, pool);
        if (cid !== prevId) break;
      }
      const rot = tilt(rng, turned);
      const { stars, figs: allFigs, target, around } = makeView(rng, cid, rot);
      const v = { figs: allFigs, target }; // plain data only (no camera functions), so a question can be compared and kept
      const base = { cid, rot, view: VIEW, zoom: WIDE, alt: `A piece of the night sky${turned ? ', turned' : ''}, with stars drawn bigger the brighter they are.` };
      const scene = skyShapes(stars, VIEW, { sky, around });
      if (kind === 'tap') {
        const lasso = lassoFor(rng, target);
        return { ...base, kind, key: `tap|${cid}|${rot}`, v, lasso, prompt: `Move the circle so that it goes around <b>${sayOf(cid)}</b>. It is somewhere inside the dashed box.`,
          scene: [...scene, { t: 'box', box: lasso.box, c: 'hintbox', dash: true }],
          input: { type: 'point', tapOnly: true, lasso: lasso.r, box: WIDE, step: 0.05, start: lasso.start, aria: 'Your circle', hint: 'Drag the circle, or tap where its middle should go. All of the pattern\u2019s stars must be inside it.' } };
      }
      // name: the target outlined, and four names to pick from. The outline fades as the streak grows; from silver on its
      // stars are only circled (engine/sky.js lineHelp)
      const help = lineHelp(ctx.streak, MEDALS);
      const names = shuffle(rng, [cid, ...shuffle(rng, pool.filter((x) => x !== cid)).slice(0, 3)]);
      return { ...base, kind, key: `name|${cid}|${names.join(',')}|${rot}`, v, names, answer: names.indexOf(cid),
        help, prompt: help === 'none' ? 'Which constellation are the circled stars in?' : 'Which constellation is outlined?',
        scene: [...scene, ...(help === 'none' ? target.pts.map((p) => ({ t: 'circle', at: p, r: 0.24, c: 'starring few' })) : figShapes(target, 'conline ask' + (help === 'full' ? '' : ' ' + help)))],
        input: { type: 'choice', options: names.map((x) => sky.byId[x].name) } };
    },
    check(q, a) {
      const v = q.v;
      if (q.kind === 'tap') {
        if (!a) return { incomplete: 'Move the circle first.' };
        const tgt = v.target, R = q.lasso.r;
        const why = `${sayOf(q.cid)}: ${KNOW[q.cid].how}`;
        if (lassoed(tgt, a, R)) return { right: true, reason: why, after: afterShapes(v, [[tgt, 'ans']]) };
        // what the circle is around instead: another whole pattern, or else the pattern its middle is on
        const got = v.figs.find((f) => f.id !== q.cid && f.pts.length >= 3 && lassoed(f, a, R)) || v.figs.find((f) => f.id === tappedFigures(v.figs.filter((g) => g.id !== q.cid), a)[0]) || null;
        const inside = tgt.pts.filter((p) => Math.hypot(p[0] - a[0], p[1] - a[1]) <= R + 0.12).length;
        const lead = inside >= tgt.pts.length / 2
          ? `Close: part of ${sayOf(q.cid)} is outside your circle. Its middle is ${dirWords(a, tgt.center)} the middle of your circle. `
          : got ? `Your circle is on ${sayOf(got.id)}. ${sayOf(q.cid)} is ${dirWords(got.center, tgt.center)} it. `
            : `${sayOf(q.cid)} is ${dirWords(a, tgt.center)} your circle. `;
        // the green figure is the "right answer" of the color key; everything is drawn in `after`
        return { right: false, reason: lead + why, reveal: [], after: afterShapes(v, [[tgt, 'ans'], ...(got ? [[got, 'me']] : [])]) };
      }
      if (a == null) return { incomplete: 'Pick a name first.' };
      const why = `${sayOf(q.cid)}: ${KNOW[q.cid].how}`;
      return { right: a === q.answer, reason: why, after: afterShapes(v, [[v.target, 'ans']]) };
    },
  };
}

const L1 = makeLevel('winter', 'Eight to start',
  'Orion, the Big Dipper, Cassiopeia, Taurus, Gemini, Leo, Canis Major, Auriga. North is up. The outline fades as your streak grows. A miss brings it back.',
  { pool: LIST1 });
const L2 = makeLevel('eightmore', 'Eight more',
  'Add the Little Dipper, Boötes, Virgo, Cygnus, Lyra, Perseus, Andromeda, Pegasus. The outline fades as your streak grows.',
  { pool: [...LIST1, ...LIST2], weightNew: LIST2 });
const L3 = makeLevel('turned', 'All sixteen, any way up',
  'All sixteen, turned any way: as the night goes on, a pattern is not always upright. The outline fades as your streak grows.',
  { pool: [...LIST1, ...LIST2], turned: true });

export default { id: 'constellations', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
