// drills/starhop/drill.js: PHYS 115 (astronomy) drill, "Sky quiz: finding your way". Three levels; each has a
// question maker (gen) and a checker (check). No page code here: the tests run it in Node.
//
// Star hopping, answered by drawing: a familiar pattern is drawn (the Big Dipper, Cassiopeia, Orion) in the real sky
// (skydata.js, engine/sky.js), and the student drags an arrow from its marked star to the star the classic signpost
// leads to, ending the arrow on that star. Right when the arrow points within TOL degrees of the star AND its tip lands
// on it (the bright star nearest the tip, within about 35 screen pixels, is the right one; engine/sky.js tappedStar).
// After any answer the signpost path is drawn (dashed), the star circled and named.
// The pattern's lines fade as the streak grows (engine/sky.js lineHelp): all of them, then fainter, then barely there, and
// none from silver on. The pattern's name goes with the last lines; the starting star stays circled. The answer has both.
// The signposts were checked against the real positions (test/starhop.test.mjs): each guide line, carried on, passes
// within 15° of its star (arcs are curves, so for those only the target's direction is judged).
import { pick, angleDiff, dirOf } from '../engine/rand.js';
import { VIEW, skyOf, starNamed, frame, starsIn, inView, tappedStar, skyShapes, placeNames, lineHelp, HELP_LINES } from '../engine/sky.js';
import * as DATA from './skydata.js';

export const TITLE = 'Sky quiz: finding your way';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
export const TOL = 15; // degrees either side of the target's direction
export const sky = skyOf(DATA);

// gamma Cassiopeiae, the middle star of the W, has no proper name in the data: found by its place (J2000)
const GCAS = sky.STARS.findIndex(([ra, dec]) => Math.abs(ra - 14.177) < 0.05 && Math.abs(dec - 60.717) < 0.05);
const id = (n) => (typeof n === 'number' ? n : starNamed(sky, n));
const DIPPER = [['Alkaid', 'Mizar', 'Alioth', 'Megrez', 'Dubhe', 'Merak', 'Phecda', 'Megrez']];
const W = [['Caph', 'Schedar', GCAS, 'Ruchbah', 'Segin']];
const lines = (con) => sky.byId[con].lines;

// pattern: [{ name, strokes }] drawn before the answer; guide: the dashed path drawn after it (ends at the target)
export const HOPS = {
  pointers: { target: 'Polaris', start: 'Dubhe', patterns: [{ name: 'Big Dipper', strokes: DIPPER }], guide: ['Merak', 'Dubhe', 'Polaris'],
    ask: 'The Big Dipper\'s <b>pointer stars</b> point to <b>Polaris</b>. Drag from the marked star to Polaris.',
    how: 'From Merak through Dubhe and on, about five times as far as the two pointers are apart, to Polaris, the North Star (not especially bright, but alone).' },
  cas: { target: 'Polaris', start: GCAS, patterns: [{ name: 'Cassiopeia', strokes: W }, { name: 'Big Dipper', strokes: DIPPER }], guide: [GCAS, 'Polaris', 'Megrez'],
    ask: 'Polaris is about halfway from <b>Cassiopeia</b> to the Big Dipper. Drag from the marked star to <b>Polaris</b>.',
    how: 'Polaris is roughly halfway along the line from the middle of Cassiopeia\'s W to the Big Dipper: the two patterns are on opposite sides of it and circle it through the night.' },
  sirius: { target: 'Sirius', start: 'Alnitak', patterns: [{ name: 'Orion', strokes: 'Ori' }], guide: ['Mintaka', 'Alnilam', 'Alnitak', 'Sirius'],
    ask: 'Follow <b>Orion\'s belt</b> to <b>Sirius</b>. Drag from the marked star to Sirius.',
    how: 'Carry the line of the three belt stars on, about eight belt-lengths, away from Aldebaran: the brilliant star there is Sirius.' },
  aldebaran: { target: 'Aldebaran', start: 'Mintaka', patterns: [{ name: 'Orion', strokes: 'Ori' }], guide: ['Alnitak', 'Alnilam', 'Mintaka', 'Aldebaran'],
    ask: 'Follow <b>Orion\'s belt</b> the other way, to <b>Aldebaran</b>. Drag from the marked star to it.',
    how: 'The belt, carried on away from Sirius, leads to orange Aldebaran, the eye of Taurus at the tip of its V.' },
  twins: { target: ['Castor', 'Pollux'], start: 'Betelgeuse', patterns: [{ name: 'Orion', strokes: 'Ori' }], guide: ['Rigel', 'Betelgeuse', 'Castor'],
    ask: 'From Rigel through <b>Betelgeuse</b> on to the twins, <b>Castor and Pollux</b>. Drag from Betelgeuse to a twin.',
    how: 'Rigel to Betelgeuse, then on about twice as far again: the two bright stars side by side are Castor and Pollux.' },
  arc: { target: 'Arcturus', start: 'Alkaid', patterns: [{ name: 'Big Dipper', strokes: DIPPER }], guide: ['Alioth', 'Mizar', 'Alkaid', 'Arcturus'], curve: true,
    ask: '<b>Arc to Arcturus</b>: follow the curve of the Big Dipper\'s handle. Drag from the marked star to Arcturus.',
    how: 'The handle curves; keep curving the same way, about four handle-lengths, to orange Arcturus, the brightest star in that part of the sky.' },
  spike: { target: 'Spica', start: 'Arcturus', patterns: [{ name: 'Big Dipper', strokes: DIPPER }], labels: ['Arcturus'], guide: ['Alioth', 'Mizar', 'Alkaid', 'Arcturus', 'Spica'], curve: true,
    ask: '<b>Spike to Spica</b>: keep the curve going past Arcturus. Drag from Arcturus to Spica.',
    how: 'Arc from the Big Dipper\'s handle to Arcturus, then carry the curve on about as far again to Spica, the bright star of Virgo.' },
  regulus: { target: 'Regulus', start: 'Phecda', patterns: [{ name: 'Big Dipper', strokes: DIPPER }], guide: ['Megrez', 'Phecda', 'Regulus'],
    ask: 'The back of the Big Dipper\'s bowl points away from Polaris to <b>Regulus</b>. Drag from the marked star to it.',
    how: 'From Megrez through Phecda (the back of the bowl, away from the pointers\' side), on about ten times their spacing, to Regulus at the foot of Leo\'s Sickle.' },
};
const targets = (h) => [].concat(h.target);
const tname = (h) => targets(h).join(' or ');

/** One question's view: the pattern, the guide and the target in the picture. */
export function makeView(rng, hopId, rot) {
  const h = HOPS[hopId];
  const strokes = h.patterns.flatMap((p) => (typeof p.strokes === 'string' ? lines(p.strokes) : p.strokes.map((s) => s.map(id))));
  const need = [...new Set([...strokes.flat(), ...h.guide.map(id), ...targets(h).map(id)])];
  const cam = frame(sky, rng, need, { rot, maxSc: 11, minSc: 5.5, m: 1.25, slide: [1.6, 1] });
  const P = (i) => cam.proj(sky.vecs[id(i)]);
  const pats = h.patterns.map((p) => {
    const st = typeof p.strokes === 'string' ? lines(p.strokes) : p.strokes.map((s) => s.map(id));
    const segs = st.flatMap((s) => s.slice(1).map((x, k) => [P(s[k]), P(x)]));
    return { name: p.name, segs, pts: [...new Set(st.flat())].map(P) };
  });
  return { stars: starsIn(sky, cam).map((s) => ({ i: s.i, xy: s.xy, mag: s.mag })), pats, start: P(h.start), goal: targets(h).map((n) => ({ n, i: id(n), xy: P(n) })),
    guide: h.guide.map(P), labels: (h.labels || []).map((n) => ({ n, xy: P(n) })) };
}

const patLines = (v, c) => v.pats.flatMap((p) => p.segs.map(([a, b]) => ({ t: 'line', from: a, to: b, c })));
const patNames = (v) => [...v.pats.map((p) => ({ f: p, text: p.name, c: 'conname', size: 0.26, must: true })),
  ...v.labels.map((l) => ({ f: { pts: [[l.xy[0] - 0.25, l.xy[1] - 0.25], [l.xy[0] + 0.25, l.xy[1] + 0.25]] }, text: l.n, c: 'conname', size: 0.26, must: true }))];

function makeLevel(lvId, title, intro, { hops, weightNew = null, turned = false }) {
  return {
    id: lvId, title, intro,
    gen(rng, ctx) {
      const prev = String(ctx.prevKey || '').split('|')[0];
      let hop;
      for (let tryNo = 0; tryNo < 20; tryNo++) { hop = ctx.deal ? ctx.deal(weightNew ? [...hops, ...weightNew, ...weightNew] : hops) : weightNew && rng() < 2 / 3 ? pick(rng, weightNew) : pick(rng, hops); if (hop !== prev) break; }
      // the Polaris hops turn at random even on level 1: the Big Dipper and Cassiopeia circle Polaris every night
      const any = turned || HOPS[hop].target === 'Polaris';
      const rot = any ? Math.round(rng() * 360) : Math.round((rng() * 2 - 1) * 15);
      const v = makeView(rng, hop, rot), h = HOPS[hop];
      const T = v.goal[0].xy, help = lineHelp(ctx.streak, MEDALS);
      const scene = [...skyShapes(v.stars, VIEW, { sky }),
        ...(help === 'none' ? [] : [...patLines(v, HELP_LINES[help]), ...placeNames(patNames(v), VIEW, v.pats.flatMap((p) => p.segs))]),
        { t: 'circle', at: v.start, r: 0.45, c: 'starring' }];
      const len = Math.hypot(T[0] - v.start[0], T[1] - v.start[1]);
      return { hop, rot, help, view: VIEW, v, key: `${hop}|${rot}`, to: T, wantDir: dirOf(T[0] - v.start[0], T[1] - v.start[1]), wantLen: len,
        alt: `A piece of the night sky${any ? ', turned' : ''} with ${v.pats.map((p) => p.name).join(' and ')} ${help === 'none' ? 'in it, not drawn' : 'drawn'}.`,
        prompt: h.ask, scene,
        input: { type: 'arrows', slots: [{ id: 'd', at: v.start, maxLen: 17, minLen: 0.5, keyLen: 3, aria: 'Your arrow toward the star' }],
          hint: 'Drag from the marked star and let go on the star you are looking for. Drag again to change it.' } };
    },
    check(q, a) {
      const d = a?.d, h = HOPS[q.hop], v = q.v;
      if (!d) return { incomplete: 'Draw an arrow first: drag from the marked star.' };
      const S0 = v.start, tip = [S0[0] + d.len * Math.cos((d.dir * Math.PI) / 180), S0[1] + d.len * Math.sin((d.dir * Math.PI) / 180)];
      const at = tappedStar(v.stars, tip);
      const hit = v.goal.find((g) => (at && at.i === g.i) || Math.hypot(tip[0] - g.xy[0], tip[1] - g.xy[1]) <= 0.6);
      const aimed = v.goal.find((g) => angleDiff(d.dir, dirOf(g.xy[0] - S0[0], g.xy[1] - S0[1])) <= TOL);
      const G = hit || aimed || v.goal[0];
      const after = [
        ...(q.help === 'full' ? [] : patLines(v, 'conline')),
        ...(h.curve ? [{ t: 'curve', pts: v.guide, c: 'hop' }] : v.guide.slice(1).map((p, k) => ({ t: 'line', from: v.guide[k], to: p, c: 'hop' }))),
        ...v.goal.map((g) => ({ t: 'circle', at: g.xy, r: 0.5, c: 'starring ans' })),
        ...placeNames(v.goal.map((g) => ({ f: { pts: [[g.xy[0] - 0.35, g.xy[1] - 0.35], [g.xy[0] + 0.35, g.xy[1] + 0.35]] }, text: g.n, c: 'conname ans', size: 0.3, must: true })).concat(q.help === 'none' ? patNames(v) : []), VIEW, [...v.guide.slice(1).map((p, k) => [v.guide[k], p]), ...(q.help === 'none' ? v.pats.flatMap((p) => p.segs) : [])]),
      ];
      if (hit && aimed) return { right: true, reason: h.how, after };
      let lead;
      if (aimed && !hit) lead = d.len < Math.hypot(G.xy[0] - S0[0], G.xy[1] - S0[1]) ? `The right way, but not far enough: let go on ${tname(h)} itself. ` : `The right way, but too far: let go on ${tname(h)} itself. `;
      else {
        const off = Math.round(angleDiff(d.dir, dirOf(G.xy[0] - S0[0], G.xy[1] - S0[1])));
        lead = off > 150 ? `The opposite way: ${tname(h)} is behind your arrow. ` : `Not that way: your arrow is ${off}° off from ${tname(h)}. `;
      }
      return { right: false, reason: lead + h.how, reveal: [{ t: 'arrow', from: S0, to: [G.xy[0] - 0.45 * Math.cos(Math.atan2(G.xy[1] - S0[1], G.xy[0] - S0[0])), G.xy[1] - 0.45 * Math.sin(Math.atan2(G.xy[1] - S0[1], G.xy[0] - S0[0]))], c: 'ans' }], after };
    },
  };
}

const L1 = makeLevel('polaris', 'Finding Polaris',
  'The Big Dipper and Cassiopeia circle Polaris, so they come any way up. The lines fade as your streak grows. A miss brings them back.',
  { hops: ['pointers', 'cas'] });
const L2 = makeLevel('orion', 'Orion\'s signposts',
  'Orion\'s belt to Sirius and to Aldebaran; Rigel through Betelgeuse to the twins. The lines fade as your streak grows. A miss brings them back.',
  { hops: ['sirius', 'aldebaran', 'twins'] });
const L3 = makeLevel('arcs', 'Arc to Arcturus, and all the rest',
  'Arc to Arcturus, spike to Spica, the bowl to Regulus, and all the rest, any way up. The lines fade as your streak grows. A miss brings them back.',
  { hops: Object.keys(HOPS), weightNew: ['arc', 'spike', 'regulus'], turned: true });

export default { id: 'starhop', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
