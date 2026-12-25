// drills/ladder/drill.js: PHYS 115 (astronomy) drill, "The distance ladder". Three levels; each has a question maker
// (gen) and a checker (check). No page code here: the tests run it in Node.
//
// The semester-1 rungs (book: The Earth and the Moon, How far is the Sun?, Kepler's laws, The au): Eratosthenes's noon
// shadows give the size of the Earth; the Earth's shadow on the Moon in a lunar eclipse gives the Moon's size in Earth
// sizes, and the Moon's angle (about ½°) then its distance; Aristarchus's half-Moon angle gives how many times farther
// the Sun is than the Moon; Kepler's third law turns the planets' years into a map of the orbits in au, with no
// kilometers; radar and the parallax of a close asteroid (or Mars, or Venus) put the au in kilometers. Each rung rests
// on the ones below: an error in the Earth's size carries into everything measured in km from it, but not into Kepler's
// map (timing only) or radar (the speed of light).
//
// Every question is cards into places (engine/sort.js). Where places of one kind are interchangeable ("would come out
// wrong" twice), any order counts and the checker sets the marking to the student's own right arrangement. After every
// answer the picture shows the ladder with each rung named.
import { pick, shuffle } from '../engine/rand.js';

export const TITLE = 'The distance ladder';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
// the rungs, from the bottom (nearest) up
export const RUNGS = [
  { id: 'earth', method: 'Eratosthenes\'s noon shadows in two cities', short: 'Noon shadows in two cities', tag: 'Eratosthenes', gives: 'the size of the Earth', giv: 'Earth\'s size',
    rests: 'parallel sunlight and the distance between the cities' },
  { id: 'moon', method: 'The Earth\'s shadow on the Moon, then the Moon\'s angle', short: 'The Earth\'s shadow on the Moon', tag: 'Earth\'s shadow', gives: 'the size and distance of the Moon', giv: 'the Moon',
    rests: 'the size of the Earth' },
  { id: 'sun', method: 'Aristarchus\'s half-Moon angle', short: 'The half-Moon angle', tag: 'Aristarchus', gives: 'how many times farther the Sun is than the Moon', giv: 'Sun ratio',
    rests: 'the distance to the Moon (to get km)' },
  { id: 'kepler', method: 'Kepler\'s third law', short: 'Kepler\'s third law', tag: 'Kepler', gives: 'the sizes of the orbits in au (a map, no km)', giv: 'map in au',
    rests: 'timing the planets\' years, and no kilometers' },
  { id: 'au', method: 'Radar and asteroid parallax', short: 'Radar and asteroid parallax', tag: 'Radar, parallax', gives: 'the astronomical unit in km', giv: 'au in km',
    rests: 'the Earth\'s size or the speed of light, and Kepler\'s map' },
];
export const byId = Object.fromEntries(RUNGS.map((r) => [r.id, r]));
// what comes out wrong if a rung is wrong (results, and the rungs they come from)
export const RESULTS = {
  moonkm: { text: 'the Moon in km', needs: ['earth'] },
  sunratio: { text: 'the Sun in Moon distances', needs: [] },
  sunkm: { text: 'the Sun in km (Aristarchus)', needs: ['earth', 'moon'] },
  map: { text: 'the map in au', needs: [] },
  parallax: { text: 'the au, by parallax', needs: ['earth', 'kepler'] },
  radar: { text: 'the au, by radar', needs: ['kepler'] },
  earth: { text: 'the Earth\'s size', needs: [] },
};
export const BROKEN = { earth: 'Eratosthenes\'s size of the Earth', moon: 'the distance to the Moon', kepler: 'Kepler\'s map of the orbits' };
/** Would this result come out wrong if rung `broken` were wrong? */
export const fails = (res, broken) => res !== broken && (RESULTS[res].needs.includes(broken) || (broken === 'moon' && res === 'sunkm'));

// ------------------------------------------------------------------ the picture: a ladder lying on its side, nearest on the left
const VIEW = [-8.4, -2.3, 8.4, 2.1];
const XS = [-6.4, -3.2, 0, 3.2, 6.4];
function ladder(named = [], answered = false) {
  const sh = [{ t: 'line', from: [-8.1, 0.55], to: [8.1, 0.55], c: 'rail' }, { t: 'line', from: [-8.1, -0.55], to: [8.1, -0.55], c: 'rail' },
    { t: 'label', at: [-8.1, 1.4], s: 'near', c: 'small', anchor: 'start' }, { t: 'label', at: [8.1, 1.4], s: 'far →', c: 'small', anchor: 'end' }];
  RUNGS.forEach((r, k) => {
    sh.push({ t: 'line', from: [XS[k], -0.55], to: [XS[k], 0.55], c: 'rung' + (answered && named.includes(r.id) ? ' hit' : '') });
    if (answered) sh.push({ t: 'label', at: [XS[k], k % 2 ? 1.6 : -1.25], s: r.tag, c: named.includes(r.id) ? 'ans' : 'small' }, { t: 'label', at: [XS[k], k % 2 ? 1 : -1.85], s: `→ ${r.giv}`, c: 'small' }); // every other rung's names above, so they never touch
    else sh.push({ t: 'label', at: [XS[k], -1.25], s: `rung ${k + 1}`, c: 'tickl' });
  });
  return sh;
}
const afterLadder = (named) => [{ t: 'poly', pts: [[-8.4, -2.3], [8.4, -2.3], [8.4, 2.1], [-8.4, 2.1]], c: 'cover' }, ...ladder(named, true)];

// ------------------------------------------------------------------ question makers
const slot = (id) => `<span class="slot">${id}</span>`;
function matchQ(rng, prevKey, what) {
  let ids, key;
  for (let t = 0; t < 20; t++) { ids = shuffle(rng, RUNGS.map((r) => r.id)).slice(0, 3); key = `${what}|${ids.slice().sort().join(',')}`; if (key !== prevKey) break; }
  const spare = pick(rng, RUNGS.map((r) => r.id).filter((x) => !ids.includes(x)));
  // the places are what the rungs give (or rest on); the cards are the methods, one left over
  const targets = ids.map((id, k) => ({ id: 'T' + (k + 1), html: what === 'gives' ? `Gives ${byId[id].gives}` : `Needs ${byId[id].rests}` }));
  return {
    key, kind: what, ids,
    prompt: what === 'gives' ? 'What does each method give? Drag each method onto what it gives. One method is left over.'
      : 'What does each method rest on? Drag each method onto what it needs first. One method is left over.',
    alt: 'The distance ladder lying on its side: nearest rungs on the left.',
    view: VIEW, scene: ladder(),
    input: { type: 'sort', layout: 'bins', cards: shuffle(rng, [...ids, spare]).map((id) => ({ id, html: byId[id].method, short: byId[id].short })), targets,
      tray: 'Methods', solution: Object.fromEntries(ids.map((id, k) => ['T' + (k + 1), id])), hint: 'Drag, or tap a method and then a box.' },
  };
}
function orderQ(rng, prevKey, n) {
  let ids, key;
  for (let t = 0; t < 20; t++) { ids = n === 5 ? RUNGS.map((r) => r.id) : shuffle(rng, RUNGS.map((r) => r.id)).slice(0, n); key = `order|${ids.slice().sort().join(',')}`; if (key !== prevKey || n === 5) break; }
  const sorted = ids.slice().sort((a, b) => RUNGS.indexOf(byId[a]) - RUNGS.indexOf(byId[b]));
  const targets = sorted.map((_, k) => ({ id: String(k + 1), html: `Rung ${k + 1}` }));
  return {
    key, kind: 'order', ids: sorted,
    prompt: `Put ${n === 5 ? 'the five rungs' : `these ${n} rungs`} in order: the one everything else rests on first.`,
    alt: 'The distance ladder lying on its side: nearest rungs on the left.',
    view: VIEW, scene: ladder(),
    input: { type: 'sort', cards: shuffle(rng, ids).map((id) => ({ id, html: byId[id].tag, short: byId[id].tag })), targets,
      equation: `<span class="eqrow">${targets.map((t) => slot(t.id)).join(' → ')}</span>`, tray: 'Rungs', solution: Object.fromEntries(sorted.map((id, k) => [String(k + 1), id])),
      hint: 'Place 1 is the bottom rung. Drag, or tap a rung and then a place.' },
  };
}
function failQ(rng, prevKey) {
  let broken, picked, key;
  for (let t = 0; t < 40; t++) {
    broken = pick(rng, Object.keys(BROKEN));
    const pool = Object.keys(RESULTS).filter((r) => r !== broken && !(broken === 'moon' && r === 'moonkm'));
    picked = shuffle(rng, pool).slice(0, 3);
    const nf = picked.filter((r) => fails(r, broken)).length;
    key = `fail|${broken}|${picked.slice().sort().join(',')}`;
    if (nf >= 1 && nf <= 2 && key !== prevKey) break;
  }
  const bad = picked.filter((r) => fails(r, broken)), ok = picked.filter((r) => !fails(r, broken));
  const groups = [{ label: 'Would come out wrong:', ids: bad }, { label: 'Still right:', ids: ok }];
  const targets = [], solution = {}, parts = []; let n = 0;
  for (const g of groups) {
    const tids = g.ids.map(() => String.fromCharCode(65 + n++));
    tids.forEach((tid, k) => { targets.push({ id: tid, html: `${g.label} place ${k + 1}` }); solution[tid] = g.ids[k]; });
    parts.push(`<span class="grp"><span class="grpl">${g.label}</span> ${tids.map(slot).join(' ')}</span>`);
  }
  return {
    key, kind: 'fail', broken, groups,
    prompt: `Suppose ${BROKEN[broken]} were wrong. Which of these would come out wrong too? Drag each into its group.`,
    alt: 'The distance ladder lying on its side: nearest rungs on the left.',
    view: VIEW, scene: ladder(),
    input: { type: 'sort', cards: shuffle(rng, picked).map((r) => ({ id: r, html: RESULTS[r].text, short: RESULTS[r].text })), targets, equation: parts.join(''), tray: 'Results',
      solution, hint: 'Either place in a group is fine. Drag, or tap a card and then a place.' },
  };
}

// ------------------------------------------------------------------ checking
export function check(q, a) {
  const tids = q.input.targets.map((t) => t.id);
  if (!a || tids.some((t) => !a[t])) return { incomplete: 'Fill every place first.' };
  if (q.kind === 'fail') {
    let k = 0, right = true; const fixed = {};
    for (const g of q.groups) {
      const gt = g.ids.map(() => tids[k++]), got = gt.map((t) => a[t]);
      if (got.slice().sort().join() !== g.ids.slice().sort().join()) right = false;
      const rest = g.ids.filter((id) => !got.includes(id));
      gt.forEach((t, j) => { fixed[t] = g.ids.includes(got[j]) ? got[j] : rest.shift(); });
    }
    q.input.solution = fixed;
    const after = afterLadder([q.broken]);
    const why = {
      earth: 'Everything measured in kilometers from the Earth\'s size inherits its error: the Moon in km, the Sun in km from Aristarchus, and asteroid parallax (its baseline is a piece of the Earth). Ratios, Kepler\'s map (timing only) and radar (the speed of light) do not use it.',
      moon: 'Only what is built on the Moon\'s distance: Aristarchus gives the Sun\'s distance as so many Moon distances, so its km come out wrong. The ratio itself, Kepler\'s map and the au do not use the Moon.',
      kepler: 'Kepler\'s map is what turns one distance measured in km into the au: both radar and parallax measure a planet or asteroid in km, then divide by its distance in au from the map. The Earth, the Moon and the Sun from Aristarchus do not use it.',
    }[q.broken];
    let lead = '';
    if (!right && q.broken === 'earth' && tids.slice(0, q.groups[0].ids.length).some((t) => a[t] === 'map' || a[t] === 'radar')) lead = 'Kepler\'s map and radar never use the Earth\'s size. ';
    return { right, reason: lead + why, after, ...(right ? {} : { reveal: [] }) };
  }
  const sol = q.input.solution, right = tids.every((t) => a[t] === sol[t]);
  const after = afterLadder(q.ids);
  if (q.kind === 'order') {
    let lead = '';
    const got = tids.map((t) => a[t]);
    if (!right && got.slice().reverse().every((id, k) => id === sol[tids[k]])) lead = 'Backward: rung 1 is the bottom, the one the others rest on. ';
    else if (!right && got.includes('kepler') && got.includes('au') && got.indexOf('au') < got.indexOf('kepler')) lead = 'The au in km needs Kepler\'s map first: one measured distance sets the scale of the whole map. ';
    return { right, reason: `${lead}From the bottom: ${q.ids.map((id) => byId[id].tag).join(', then ')}. Each rung rests on the ones below it.`, after, ...(right ? {} : { reveal: [] }) };
  }
  const why = q.ids.map((id) => `${byId[id].short}: ${q.kind === 'gives' ? 'gives' : 'rests on'} ${q.kind === 'gives' ? byId[id].gives : byId[id].rests}`).join('. ') + '.';
  return { right, reason: why, after, ...(right ? {} : { reveal: [] }) };
}

// ------------------------------------------------------------------ the levels
const L1 = {
  id: 'gives', title: 'What each rung gives',
  intro: 'How do we know how far away things are? One rung at a time: the Earth, the Moon, the Sun, the map of the orbits, the au in kilometers.',
  gen(rng, ctx) { return matchQ(rng, ctx.prevKey || '', ctx.n % 2 === 0 ? 'gives' : 'rests'); },
  check,
};
const L2 = {
  id: 'order', title: 'In order',
  intro: 'Each rung needs the ones below it. Put them in order, the bottom rung first.',
  gen(rng, ctx) { return orderQ(rng, ctx.prevKey || '', ctx.n % 3 === 2 ? 5 : ctx.n % 3 === 1 ? 4 : 3); },
  check,
};
const L3 = {
  id: 'fail', title: 'If a rung were wrong',
  intro: 'A mistake low on the ladder carries up into everything that rests on it, but not into what is measured another way.',
  gen(rng, ctx) { return ctx.n % 3 === 2 ? matchQ(rng, ctx.prevKey || '', 'rests') : failQ(rng, ctx.prevKey || ''); },
  check,
};

export default { id: 'ladder', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
