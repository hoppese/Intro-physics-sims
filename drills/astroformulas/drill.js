// drills/astroformulas/drill.js: PHYS 115 (astronomy) drill, "Know your equations". Three levels; each has a question
// maker (gen) and a checker (check). No page code here: the tests run it in Node.
//
// Only relations that the course's "Memorize me" lists ask students to know by heart (astro-labs planetarium guide,
// tools/guide/homework/s1-NN.html, the Fall/Spring semester-1 pages; `src` below names each one). Nothing is typed:
// the student drags quantity cards into the lettered boxes of a blank equation, or drags each equation's name onto it.
import { pick, shuffle } from '../engine/rand.js';
import { frac } from '../engine/math.js';

export const TITLE = 'Know your equations';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];

const it = (s) => `<i>${s}</i>`;
const sub = (s, b) => `${it(s)}<sub>${b}</sub>`;
const slot = (L) => `<span class="slot">${L}</span>`;
const sq = (s) => `${s}<sup>2</sup>`, cube = (s) => `${s}<sup>3</sup>`;

// Each relation: name (for "name it"), src (where the course asks for it), eq(s) the equation with s.A, s.B, s.C in the
// boxes, cards (id -> what the card says), want (box -> card id), tip (the Memorize-me words, shown after a miss), and
// swap: a pair of boxes whose swap is the classic "upside down" mistake.
export const RELATIONS = {
  // ---------------------------------------------------------------- level 1: angles, distances, brightness
  smallangle: {
    level: 1, name: 'Small-angle rule', src: 'homework s1-13 (and the book, Angles)',
    eq: (s) => `angle (in radians) = ${frac(s.A, s.B)}`,
    cards: { size: 'real size', dist: 'distance', time: 'time' }, want: { A: 'size', B: 'dist' }, swap: ['A', 'B'],
    tip: 'Twice as far, half the angle.',
  },
  smalldist: {
    level: 1, name: 'Small-angle rule, for the distance', src: 'homework s1-14',
    eq: (s) => `distance = ${frac(s.A, s.B)}`,
    cards: { size: 'real size', angle: 'angle (in radians)', base: 'baseline' }, want: { A: 'size', B: 'angle' }, swap: ['A', 'B'],
    tip: 'A smaller angle for the same size means farther away.',
  },
  parallax: {
    level: 1, name: 'Parallax', src: 'homework s1-14, s1-15 (and the book, Angles)',
    eq: (s) => `distance = ${frac(s.A, s.B)}`,
    cards: { base: 'baseline', shift: 'shift (in radians)', size: 'real size' }, want: { A: 'base', B: 'shift' }, swap: ['A', 'B'],
    tip: 'Closer means a bigger shift.',
  },
  eratosthenes: {
    level: 1, name: 'Eratosthenes\' rule', src: 'homework s1-11, s1-12',
    eq: (s) => `${frac(s.A, '360°')} = ${frac(s.B, s.C)}`,
    cards: { ang: 'angle between two cities', d: 'distance between them', circ: 'circumference of the Earth', rad: 'radius of the Earth' },
    want: { A: 'ang', B: 'd', C: 'circ' }, swap: ['B', 'C'],
    tip: 'The angle is the same fraction of 360° as the distance is of the whole way around.',
  },
  invsquare: {
    level: 1, name: 'Inverse square law', src: 'homework s1-05 (and the book, Scale and Brightness)',
    eq: (s) => `${sub('F', 'ratio')} = ${frac(1, s.A)}`,
    cards: { d2: sq(sub('d', 'ratio')), d1: sub('d', 'ratio'), d3: cube(sub('d', 'ratio')) }, want: { A: 'd2' },
    tip: 'Twice as far, a quarter as bright.',
  },
  // ---------------------------------------------------------------- level 2: orbits and gravity
  kepler: {
    level: 2, name: 'Kepler\'s third law', src: 'homework s1-22, s1-23, s1-37 (and the book, Kepler)',
    eq: (s) => `${sq(it('P'))} = ${s.A}`,
    cards: { a3: cube(it('a')), a2: sq(it('a')), a1: it('a') }, want: { A: 'a3' },
    note: `(${it('P')} in years, ${it('a')} in au)`,
    tip: `${it('P')} in years, ${it('a')} in au: four times as far out, 8 times as long a year.`,
  },
  orbitmass: {
    level: 2, name: 'An orbit weighs what it goes round', src: 'homework s1-25, s1-29, s1-30 (and the book, Gravity)',
    eq: (s) => `${it('M')} = ${frac(s.A, s.B)}`,
    cards: { a3: cube(it('a')), P2: sq(it('P')), a2: sq(it('a')), P3: cube(it('P')) }, want: { A: 'a3', B: 'P2' }, swap: ['A', 'B'],
    note: `(${it('M')} in Sun masses, ${it('P')} in years, ${it('a')} in au)`,
    tip: `From ${it('M')}${it('P')}<sup>2</sup> = ${it('a')}<sup>3</sup>; the orbiting body's own mass drops out.`,
  },
  gravity: {
    level: 2, name: 'Newton\'s law of gravity', src: 'homework s1-24 (and the book, Gravity)',
    eq: (s) => `${it('F')} = ${frac(`${it('G')} ${s.A}`, s.B)}`,
    cards: { mm: `${sub('m', 1)}${sub('m', 2)}`, r2: sq(it('r')), r1: it('r'), msum: `${sub('m', 1)} + ${sub('m', 2)}` }, want: { A: 'mm', B: 'r2' }, swap: ['A', 'B'],
    tip: 'Twice the distance, a quarter of the force; twice the mass, twice the force.',
  },
  elongation: {
    level: 2, name: 'Inner planet\'s orbit from its greatest elongation', src: 'homework s1-21, s1-22 (and the book, Copernicus)',
    eq: (s) => `orbit radius (au) = ${s.A}(greatest elongation)`,
    cards: { sin: 'sin', cos: 'cos', tan: 'tan' }, want: { A: 'sin' },
    tip: 'At greatest elongation the right angle is at the planet, and the Sun–Earth side (1 au) is the long side.',
  },
  synodic: {
    level: 2, name: 'Synodic period of an outer planet', src: 'homework s1-19',
    eq: (s) => `${frac(1, it('P'))} = ${frac(1, s.A)} − ${frac(1, s.B)}`,
    cards: { yr: '365.25 d', S: it('S'), mo: '29.5 d' }, want: { A: 'yr', B: 'S' }, swap: ['A', 'B'],
    note: `(${it('P')}: the planet's year; ${it('S')}: its synodic period)`,
    tip: 'The faster Earth laps the outer planet: the two rates subtract.',
  },
  // ---------------------------------------------------------------- level 3: more to know
  radar: {
    level: 3, name: 'Radar', src: 'homework s1-31 (and the book, The au)',
    eq: (s) => `distance = ${frac(`${it('c')} × ${s.A}`, s.B)}`,
    cards: { echo: 'echo time', two: '2', four: '4' }, want: { A: 'echo', B: 'two' },
    tip: 'The pulse goes there and back, so half the round trip.',
  },
  tides: {
    level: 3, name: 'Tides', src: 'homework s1-30, s1-31 (and the book, Tides)',
    eq: (s) => `tide goes as ${frac(s.A, s.B)}`,
    cards: { mass: 'mass', d3: cube('distance'), d2: sq('distance') }, want: { A: 'mass', B: 'd3' }, swap: ['A', 'B'],
    tip: 'Mass over distance cubed: the Moon\'s tide beats the Sun\'s.',
  },
  transit: {
    level: 3, name: 'Transit dip', src: 'homework s1-38, s1-39 (and the book, Exoplanets)',
    eq: (s) => `transit dip = (${frac(s.A, s.B)})<sup>2</sup>`,
    cards: { rp: 'planet\'s radius', rs: 'star\'s radius', dist: 'planet\'s distance from the star' }, want: { A: 'rp', B: 'rs' }, swap: ['A', 'B'],
    tip: 'A planet a tenth as wide as its star dims it by a hundredth.',
  },
  shadow: {
    level: 3, name: 'The Earth\'s shadow, timed', src: 'homework s1-13 (and the book, The Earth and the Moon)',
    eq: (s) => `${frac('shadow width', 'Moon width')} = ${frac(s.A, s.B)}`,
    cards: { cross: 'time to cross the shadow', one: 'time to move one Moon width', month: 'one month' }, want: { A: 'cross', B: 'one' }, swap: ['A', 'B'],
    tip: 'Times stand in for distances: the ratio of two times gives the shadow\'s width in Moon widths.',
  },
  weight: {
    level: 3, name: 'Your weight on a planet', src: 'homework s1-25',
    eq: (s) => `weight goes as ${frac(s.A, s.B)}`,
    cards: { mass: 'planet\'s mass', r2: sq('planet\'s radius'), r1: 'planet\'s radius' }, want: { A: 'mass', B: 'r2' }, swap: ['A', 'B'],
    tip: 'Its mass over its radius squared.',
  },
  kinetic: {
    level: 3, name: 'Kinetic energy', src: 'homework s1-38',
    eq: (s) => `kinetic energy goes as ${s.A}`,
    cards: { v2: sq('speed'), v1: 'speed', v3: cube('speed') }, want: { A: 'v2' },
    tip: 'Twice as fast, four times the energy.',
  },
};
export const BOXES = ['A', 'B', 'C'];
const boxesOf = (rel) => BOXES.filter((b) => b in rel.want);
const filled = (rel, map) => rel.eq(Object.fromEntries(boxesOf(rel).map((b) => [b, map[b] ? `<b>${rel.cards[map[b]]}</b>` : slot(b)])));
export const showEq = (rel) => filled(rel, rel.want);
export const blankEq = (rel) => rel.eq(Object.fromEntries(boxesOf(rel).map((b) => [b, slot(b)])));
const ofLevel = (n) => Object.keys(RELATIONS).filter((id) => RELATIONS[id].level === n);
const words = (html) => html.replace(/<sup>2<\/sup>/g, ' squared').replace(/<sup>3<\/sup>/g, ' cubed').replace(/<[^>]+>/g, '');

// ------------------------------------------------------------------ the two kinds of question
function fillQuestion(rng, ids, prevKey) {
  const id = pick(rng, ids.length > 1 ? ids.filter((x) => `fill|${x}` !== prevKey) : ids), rel = RELATIONS[id];
  const cards = shuffle(rng, Object.keys(rel.cards)).map((c) => ({ id: c, html: rel.cards[c], short: words(rel.cards[c]) }));
  return {
    key: `fill|${id}`, kind: 'fill', rel: id,
    // the cards are dropped onto the lettered places in the equation itself (Seth, 2026-12-15), not into boxes under it
    prompt: `${rel.name}: drag the quantities onto the letters in the equation.${rel.note ? `<span class="eqnote">${rel.note}</span>` : ''}`,
    input: { type: 'sort', cards, equation: blankEq(rel), targets: boxesOf(rel).map((b) => ({ id: b, html: `Box ${b}` })), solution: { ...rel.want }, tray: 'Quantities (not all of them are used)' },
  };
}
function nameQuestion(rng, ids, pool, prevKey) {
  // three equations from this level (or, if it has too few, from the pool), their names, and one more name that fits none
  let pickIds;
  for (let tryNo = 0; tryNo < 20; tryNo++) { pickIds = shuffle(rng, ids).slice(0, 3); if (`name|${pickIds.slice().sort().join(',')}` !== prevKey) break; }
  const extra = pick(rng, pool.filter((x) => !pickIds.includes(x)));
  const targets = pickIds.map((x, k) => ({ id: 'E' + (k + 1), html: showEq(RELATIONS[x]) }));
  const cards = shuffle(rng, [...pickIds, extra]).map((x) => ({ id: x, html: RELATIONS[x].name, short: RELATIONS[x].name }));
  return {
    key: `name|${pickIds.slice().sort().join(',')}`, kind: 'name', rels: pickIds,
    prompt: 'Drag each equation\'s name onto it. One name is left over.',
    input: { type: 'sort', layout: 'steps', cards, targets, solution: Object.fromEntries(pickIds.map((x, k) => ['E' + (k + 1), x])), tray: 'Names' },
  };
}
function checkFill(q, a) {
  const rel = RELATIONS[q.rel], boxes = boxesOf(rel);
  if (!a || boxes.some((b) => !a[b])) return { incomplete: boxes.length > 1 ? 'Put a card in every box first.' : 'Put a card in the box first.' };
  const right = boxes.every((b) => a[b] === rel.want[b]);
  const why = `<span class="eqline">${showEq(rel)}</span>${rel.tip}`;
  if (right) return { right: true, reason: why };
  let lead = '';
  const [x, y] = rel.swap || [];
  if (x && a[x] === rel.want[y] && a[y] === rel.want[x]) lead = 'Upside down (or swapped): ';
  else if (boxes.some((b) => a[b] !== rel.want[b] && /<sup>|squared|cubed/.test(rel.cards[a[b]] + rel.cards[rel.want[b]]))) lead = 'Check the power: ';
  return { right: false, reason: lead + why };
}
function checkName(q, a) {
  const sol = q.input.solution;
  if (!a || Object.keys(sol).some((t) => !a[t])) return { incomplete: 'Put a name on every equation first.' };
  if (Object.keys(sol).every((t) => a[t] === sol[t])) return { right: true, reason: 'All three named.' };
  const wrong = Object.keys(sol).filter((t) => a[t] !== sol[t]).map((t) => `<span class="eqline">${showEq(RELATIONS[sol[t]])} <span class="eqname">${RELATIONS[sol[t]].name}</span></span>`);
  return { right: false, reason: `Not all three. ${wrong.length === 1 ? 'This one is' : 'These are'}: ${wrong.join('')}` };
}

function makeLevel(id, title, intro, n) {
  // the name questions leave out the second small-angle form (its name differs only by "for the distance")
  const ids = ofLevel(n), named = ids.filter((x) => x !== 'smalldist'), pool = Object.keys(RELATIONS).filter((x) => RELATIONS[x].level <= n && x !== 'smalldist');
  return {
    id, title, intro,
    gen: (rng, ctx) => (ctx.n % 2 === 0 ? fillQuestion(rng, ids, ctx.prevKey || '') : nameQuestion(rng, named, pool, ctx.prevKey || '')),
    check: (q, a) => (q.kind === 'fill' ? checkFill(q, a) : checkName(q, a)),
  };
}
const L1 = makeLevel('angles', 'Angles, distances, brightness',
  'The equations from the first weeks: how big things look, how far away they are, and how bright. Drag the cards: nothing to type, nothing to work out, just what goes where.', 1);
const L2 = makeLevel('orbits', 'Orbits and gravity',
  'Kepler, Newton and the planets: the orbit equations from the middle of the semester.', 2);
const L3 = makeLevel('more', 'More to know',
  'Radar, tides, transits, shadows, weight and energy: the later equations.', 3);

export default { id: 'astroformulas', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
