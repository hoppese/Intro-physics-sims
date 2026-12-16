// drills/astroratios/drill.js: PHYS 115 (astronomy) drill, "Ratios in the solar system" (the semester-1 drill that
// replaces `scaling`, which has stars-semester laws in it). Four levels; each has a question maker (gen) and a checker
// (check). No page code here: the tests run it in Node.
//
// Every question asks for a RATIO ("compared with before, by what factor?"), never a value, and only uses relations the
// semester-1 homework "Memorize me" lists ask for (angular size, parallax, the inverse square law for light and for
// gravity, Kepler's third law, M = a³ divided by P², weight, tides, the transit dip, kinetic energy). Nothing is typed:
// the student slides a marker along a FACTOR SCALE, a row of evenly spaced stops with 1 (no change) in the middle,
// smaller to the left and bigger to the right. Every stop on the right has its upside-down partner on the left, so the
// row gives nothing away, and the stops other than the answer are the usual mistakes (upside down, forgot the power,
// the power where there is none). As the marker moves, the "after" bar (or, for how big something looks, the "after"
// disk) beside the "before" one grows and shrinks with it (engine/shape.js: a stop's `draw`).
import { pick } from '../engine/rand.js';
import { frac } from '../engine/math.js';

export const TITLE = 'Ratios in the solar system';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];

// ------------------------------------------------------------------ exact ratios: [top, bottom], whole numbers
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const R = (n, d = 1) => { const g = gcd(Math.abs(n), Math.abs(d)); return [n / g, d / g]; };
export const mul = (a, b) => R(a[0] * b[0], a[1] * b[1]);
export const pw = (a, p) => (p >= 0 ? R(a[0] ** p, a[1] ** p) : R(a[1] ** -p, a[0] ** -p));
export const inv = (a) => [a[1], a[0]];
export const val = (a) => a[0] / a[1];
export const same = (a, b) => a[0] === b[0] && a[1] === b[1];
export const ONE = [1, 1];
const isOne = (a) => same(a, ONE);
/** A ratio for a sentence: 3, or a stacked fraction. */
export const show = (a) => (a[1] === 1 ? String(a[0]) : frac(a[0], a[1]));
const PART = { 2: 'half', 3: 'one third', 4: 'one quarter', 5: 'one fifth', 8: 'one eighth', 10: 'one tenth' };
/** "3 times as far", "half as far", "2/3 as far". */
export function times(a, adj) {
  if (a[1] === 1) return `${a[0] === 2 ? 'twice' : `${a[0]} times`} as ${adj}`;
  if (a[0] === 1 && PART[a[1]]) return `${PART[a[1]]} as ${adj}`;
  return `${show(a)} as ${adj}`;
}
/** "3 times the mass", "half the mass". */
export function timesThe(a, noun) {
  if (a[1] === 1) return `${a[0] === 2 ? 'twice' : `${a[0]} times`} ${noun}`;
  if (a[0] === 1 && PART[a[1]]) return `${PART[a[1]]} ${noun}`;
  return `${show(a)} ${noun}`;
}
/** The answer in words: "3 times as big", "1/3 as big" (stacked), "the same". */
export const asMuch = (a, adj) => (isOne(a) ? 'the same' : a[1] === 1 ? `<b>${a[0]}</b> times as ${adj}` : `<b>${show(a)}</b> as ${adj}`);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const sup = (p) => (p === 1 ? '' : `<sup>${p}</sup>`);
/** A ratio raised to a power, written out: 3², (1/2)². */
const kpow = (a, p) => (p === 1 ? show(a) : a[1] === 1 ? `${a[0]}${sup(p)}` : `(${show(a)})${sup(p)}`);
const H = (n, d = 1) => R(n, d);
const HALVES = [H(2), H(3), H(4), H(5), H(1, 2), H(1, 3)];

// ------------------------------------------------------------------ the relations
// Each changes one or two quantities. A part: { name (in the sentence), s: the bases used, e: the power of the base that
// the question states (default 1), p: the power of the base in the answer }. So the question says "the quantity is s^e
// times as much" and the answer is the product of s^p. law: [left side, top, bottom] as picture labels (bottom null:
// no fraction), eq: the same law for sentences. adj: "as ___" in the answer. look: the picture is two disks (how big
// it looks), not two bars. lab: the two things compared. why: the first line of the explanation.
const EQ = {
  ang: `angle = ${frac('size', 'distance')}`,
  par: `distance = ${frac('baseline', 'shift')}`,
  inv: `light on each square meter goes as ${frac(1, 'distance<sup>2</sup>')}`,
  grav: `gravity's pull goes as ${frac(1, 'distance<sup>2</sup>')}`,
  kep: `<i>P</i><sup>2</sup> = <i>a</i><sup>3</sup>`,
  mass: `<i>M</i> = ${frac('<i>a</i><sup>3</sup>', '<i>P</i><sup>2</sup>')}`,
  weight: `weight goes as ${frac('mass', 'radius<sup>2</sup>')}`,
  tide: `tide goes as ${frac('mass', 'distance<sup>3</sup>')}`,
  transit: `transit dip = (${frac("planet's radius", "star's radius")})<sup>2</sup>`,
  ke: 'kinetic energy goes as mass × speed<sup>2</sup>',
  lamp: `light on each square meter goes as ${frac('power', 'distance<sup>2</sup>')}`,
};
const LAW = {
  ang: ['angle =', 'size', 'distance'], par: ['shift =', 'baseline', 'distance'], parD: ['distance =', 'baseline', 'shift'],
  inv: ['light goes as', '1', 'distance{p:2}'], grav: ['pull goes as', '1', 'distance{p:2}'], kep: ['{i:P}{p:2} =', '{i:a}{p:3}', null],
  mass: ['{i:M} =', '{i:a}{p:3}', '{i:P}{p:2}'], weight: ['weight goes as', 'mass', 'radius{p:2}'], tide: ['tide goes as', 'mass', 'distance{p:3}'],
  transit: ['dip goes as', 'planet radius{p:2}', 'star radius{p:2}'], ke: ['energy goes as', 'mass × speed{p:2}', null], lamp: ['light goes as', 'power', 'distance{p:2}'],
};

export const RELATIONS = [
  // ---------------------------------------------------------------- level 1: angular size and parallax
  { id: 'angd', level: 1, law: 'ang', eq: EQ.ang, adj: 'big', look: true, lab: ['before', 'now'], parts: [{ name: 'distance', s: HALVES, p: -1 }],
    prompt: ([k]) => `You look at the same planet from ${times(k, 'far')} away as before. How big does it look now, compared with before?`,
    say: (w) => `It looks ${w}`, why: 'The distance is on the bottom of the small-angle rule: farther away, smaller in the sky.' },
  { id: 'angs', level: 1, law: 'ang', eq: EQ.ang, adj: 'big', look: true, lab: ['A', 'B'], parts: [{ name: 'size', s: HALVES, p: 1 }],
    prompt: ([k]) => `Two moons are the same distance from you. Moon B is ${times(k, 'wide')} as moon A. How big does B look in the sky, compared with A?`,
    say: (w) => `B looks ${w}`, why: 'The real size is on top of the small-angle rule: at the same distance, twice as wide looks twice as big.' },
  { id: 'dang', level: 1, law: 'ang', eq: `distance = ${frac('size', 'angle')}`, adj: 'far', lab: ['A', 'B'], parts: [{ name: 'angle', s: [H(2), H(3), H(4), H(1, 2), H(1, 3), H(1, 4)], p: -1 }],
    prompt: ([k]) => `Two moons are the same real size. Moon B looks ${times(k, 'big')} in the sky as moon A. How far away is B, compared with A?`,
    say: (w) => `B is ${w}`, why: 'For the same real size, a smaller angle means farther away: distance = size divided by angle.' },
  { id: 'parb', level: 1, law: 'par', eq: EQ.par, adj: 'big', lab: ['before', 'now'], parts: [{ name: 'baseline', s: [H(2), H(3), H(4), H(1, 2), H(1, 3)], p: 1 }],
    prompt: ([k]) => `Two observers measure the parallax shift of an asteroid. Then they move so that their baseline is ${times(k, 'long')} as before. The asteroid is just as far away. How big is its shift now, compared with before?`,
    say: (w) => `The shift is ${w}`, why: 'The baseline is on top: a longer baseline gives a bigger shift.' },
  { id: 'pard', level: 1, law: 'par', eq: EQ.par, adj: 'big', lab: ['A', 'B'], parts: [{ name: 'distance', s: [H(2), H(3), H(4), H(5), H(1, 2), H(1, 3)], p: -1 }],
    prompt: ([k]) => `With the same baseline, asteroid B is ${times(k, 'far')} from us as asteroid A. How big is B's parallax shift, compared with A's?`,
    say: (w) => `B's shift is ${w}`, why: 'Farther away, smaller shift: twice as far, half the shift.' },
  { id: 'pars', level: 1, law: 'parD', eq: EQ.par, adj: 'far', lab: ['A', 'B'], parts: [{ name: 'shift', s: [H(2), H(3), H(4), H(1, 2), H(1, 3), H(1, 4)], p: -1 }],
    prompt: ([k]) => `With the same baseline, asteroid B shifts ${times(k, 'much')} as asteroid A. How far away is B, compared with A?`,
    say: (w) => `B is ${w}`, why: 'The shift is on the bottom: a bigger shift means closer.' },
  // ---------------------------------------------------------------- level 2: inverse square, light and gravity
  { id: 'light', level: 2, law: 'inv', eq: EQ.inv, adj: 'much', lab: ['Earth', 'planet'], parts: [{ name: 'distance', s: [H(2), H(3), H(4), H(5), H(10), H(1, 2), H(1, 3)], p: -2 }],
    prompt: ([k]) => `A planet is ${times(k, 'far')} from the Sun as the Earth is. How much sunlight does each square meter of it get, compared with each square meter of the Earth?`,
    say: (w) => `It gets ${w}`, why: 'The same sunlight spreads out across a sphere whose area goes as the distance squared, so the light on each square meter goes as 1 divided by the distance squared.' },
  { id: 'lightd', level: 2, law: 'inv', eq: EQ.inv, adj: 'far', lab: ['Earth', 'planet'], parts: [{ name: 'light', s: [H(2), H(3), H(4), H(5), H(10), H(1, 2), H(1, 3)], e: -2, p: 1 }],
    prompt: ([k]) => `Each square meter of a planet gets ${times(pw(k, -2), 'much')} sunlight as each square meter of the Earth. How far from the Sun is the planet, compared with the Earth?`,
    say: (w) => `It is ${w}`, why: 'Less light means farther away, but only by the square root: a ninth of the light is 3 times as far.' },
  { id: 'grav', level: 2, law: 'grav', eq: EQ.grav, adj: 'strong', lab: ['before', 'now'], parts: [{ name: 'distance', s: [H(2), H(3), H(4), H(5), H(1, 2), H(1, 3)], p: -2 }],
    prompt: ([k]) => `A space probe moves to ${times(k, 'far')} from the center of a planet as before. How strong is the planet's pull of gravity on it now, compared with before?`,
    say: (w) => `The pull is ${w}`, why: 'Gravity, like light, goes as 1 divided by the distance squared, measured from the planet\'s center.' },
  { id: 'gravd', level: 2, law: 'grav', eq: EQ.grav, adj: 'far', lab: ['before', 'now'], parts: [{ name: 'pull', s: [H(2), H(3), H(4), H(1, 2), H(1, 3)], e: -2, p: 1 }],
    prompt: ([k]) => `A planet's pull of gravity on a space probe is now ${times(pw(k, -2), 'strong')} as before. How far is the probe from the planet's center now, compared with before?`,
    say: (w) => `It is ${w}`, why: 'Weaker means farther, by the square root: a quarter of the pull is twice as far.' },
  // ---------------------------------------------------------------- level 3: Kepler, mass, weight, tides, transits, energy
  { id: 'kepP', level: 3, law: 'kep', eq: EQ.kep, adj: 'long', lab: ['A', 'B'], parts: [{ name: 'orbit size', s: [H(2), H(3), H(4), H(1, 2)], e: 2, p: 3 }],
    prompt: ([k]) => `Two planets orbit the Sun. Planet B's orbit (its <i>a</i>) is ${times(pw(k, 2), 'big')} as planet A's. How long is B's year (its <i>P</i>), compared with A's?`,
    say: (w) => `B's year is ${w}`, why: 'Kepler\'s third law: the year squared goes as the orbit size cubed.',
    math: ([k]) => `<i>P</i><sup>2</sup> goes as ${kpow(pw(k, 2), 3)} = ${show(pw(k, 6))}, so <i>P</i> goes as the square root, ${show(pw(k, 3))}`,
    wrong: [{ e: 2, lead: 'That is how the orbit changes, not the year. ' }, { e: 6, lead: 'That is <i>P</i><sup>2</sup>: take the square root. ' }] },
  { id: 'kepA', level: 3, law: 'kep', eq: EQ.kep, adj: 'big', lab: ['A', 'B'], parts: [{ name: 'year', s: [H(2), H(3), H(1, 2)], e: 3, p: 2 }],
    prompt: ([k]) => `Two planets orbit the Sun. Planet B's year (its <i>P</i>) is ${times(pw(k, 3), 'long')} as planet A's. How big is B's orbit (its <i>a</i>), compared with A's?`,
    say: (w) => `B's orbit is ${w}`, why: 'Kepler\'s third law: the orbit size cubed goes as the year squared.',
    math: ([k]) => `<i>a</i><sup>3</sup> goes as ${kpow(pw(k, 3), 2)} = ${show(pw(k, 6))}, so <i>a</i> goes as the cube root, ${show(pw(k, 2))}`,
    wrong: [{ e: 3, lead: 'That is how the year changes, not the orbit. ' }, { e: 6, lead: 'That is <i>a</i><sup>3</sup>: take the cube root. ' }] },
  { id: 'massA', level: 3, law: 'mass', eq: EQ.mass, adj: 'massive', lab: ['A', 'B'], parts: [{ name: 'orbit size', s: [H(2), H(3), H(1, 2)], p: 3 }],
    prompt: ([k]) => `Moons go around planets A and B, each moon taking the same time to go around. Moon B's orbit is ${times(k, 'big')} as moon A's. How massive is planet B, compared with planet A?`,
    say: (w) => `B is ${w}`, why: 'The mass an orbit weighs goes as the orbit size cubed divided by the year squared; here only the orbit size changes, and it is cubed.' },
  { id: 'massP', level: 3, law: 'mass', eq: EQ.mass, adj: 'massive', lab: ['A', 'B'], parts: [{ name: 'time to go around', s: [H(2), H(3), H(1, 2)], p: -2 }],
    prompt: ([k]) => `Moons go around planets A and B at the same distance. Moon B takes ${times(k, 'long')} to go around as moon A. How massive is planet B, compared with planet A?`,
    say: (w) => `B is ${w}`, why: 'The time to go around is squared on the bottom: a slower moon means a lighter planet.' },
  { id: 'weightR', level: 3, law: 'weight', eq: EQ.weight, adj: 'heavy', lab: ['Earth', 'planet'], parts: [{ name: 'radius', s: [H(2), H(3), H(1, 2)], p: -2 }],
    prompt: ([k]) => `A planet has the same mass as the Earth but ${timesThe(k, 'the Earth\'s radius')}. How heavy would you feel standing on it, compared with on the Earth?`,
    say: (w) => `You feel ${w}`, why: 'Your weight goes as the planet\'s mass divided by its radius squared: standing farther from its center, you are pulled less.' },
  { id: 'weightM', level: 3, law: 'weight', eq: EQ.weight, adj: 'heavy', lab: ['Earth', 'planet'], parts: [{ name: 'mass', s: [H(2), H(3), H(5), H(1, 2)], p: 1 }],
    prompt: ([k]) => `A planet is the same size as the Earth but has ${timesThe(k, 'the Earth\'s mass')}. How heavy would you feel standing on it, compared with on the Earth?`,
    say: (w) => `You feel ${w}`, why: 'The mass is on top, with no power: twice the mass, twice your weight.' },
  { id: 'tide', level: 3, law: 'tide', eq: EQ.tide, adj: 'strong', lab: ['A', 'B'], parts: [{ name: 'distance', s: [H(2), H(3), H(1, 2)], p: -3 }],
    prompt: ([k]) => `Moon B has the same mass as moon A but is ${times(k, 'far')} from the planet. How strong are the tides moon B raises on the planet, compared with moon A's?`,
    say: (w) => `B's tides are ${w}`, why: 'Tides go as mass divided by distance <b>cubed</b>, one power more than gravity itself.' },
  { id: 'transit', level: 3, law: 'transit', eq: EQ.transit, adj: 'deep', lab: ['A', 'B'], parts: [{ name: 'radius', s: [H(2), H(3), H(4), H(1, 2), H(1, 3)], p: 2 }],
    prompt: ([k]) => `Planets A and B cross in front of the same star. Planet B is ${times(k, 'wide')} as planet A. How deep is B's transit dip (how much of the starlight it blocks), compared with A's?`,
    say: (w) => `B's dip is ${w}`, why: 'The dip is the planet\'s area divided by the star\'s area, and area goes as the radius squared.' },
  { id: 'ke', level: 3, law: 'ke', eq: EQ.ke, adj: 'much', lab: ['A', 'B'], parts: [{ name: 'speed', s: [H(2), H(3), H(4), H(1, 2)], p: 2 }],
    prompt: ([k]) => `Asteroids A and B have the same mass. B moves ${times(k, 'fast')} as A. How much kinetic energy does B have, compared with A?`,
    say: (w) => `B has ${w}`, why: 'Kinetic energy goes as the speed squared: twice as fast, four times the energy.' },
  // ---------------------------------------------------------------- level 4: two changes at once
  { id: 'weight2', level: 4, law: 'weight', eq: EQ.weight, adj: 'heavy', lab: ['Earth', 'planet'],
    parts: [{ name: 'mass', s: [H(2), H(4), H(8), H(9), H(1, 2)], p: 1 }, { name: 'radius', s: [H(2), H(3), H(1, 2)], p: -2 }],
    prompt: ([m, r]) => `A planet has ${timesThe(m, 'the Earth\'s mass')} and ${timesThe(r, 'the Earth\'s radius')}. How heavy would you feel standing on it, compared with on the Earth?`,
    say: (w) => `You feel ${w}`, why: 'Weight goes as the mass divided by the radius squared.' },
  { id: 'tide2', level: 4, law: 'tide', eq: EQ.tide, adj: 'strong', lab: ['A', 'B'],
    parts: [{ name: 'mass', s: [H(2), H(4), H(8), H(1, 2)], p: 1 }, { name: 'distance', s: [H(2), H(3), H(1, 2)], p: -3 }],
    prompt: ([m, d]) => `Moon B has ${timesThe(m, 'the mass')} of moon A and is ${times(d, 'far')} from the planet. How strong are B's tides on the planet, compared with A's?`,
    say: (w) => `B's tides are ${w}`, why: 'Tides go as the mass divided by the distance cubed.' },
  { id: 'mass2', level: 4, law: 'mass', eq: EQ.mass, adj: 'massive', lab: ['A', 'B'],
    parts: [{ name: 'orbit size', s: [H(2), H(4), H(1, 2)], p: 3 }, { name: 'time to go around', s: [H(2), H(3), H(1, 2)], p: -2 }],
    prompt: ([a, P]) => `Moon B's orbit is ${times(a, 'big')} as moon A's, and B takes ${times(P, 'long')} to go around. How massive is B's planet, compared with A's?`,
    say: (w) => `B's planet is ${w}`, why: 'The mass goes as the orbit size cubed divided by the time to go around squared.' },
  { id: 'ke2', level: 4, law: 'ke', eq: EQ.ke, adj: 'much', lab: ['A', 'B'],
    parts: [{ name: 'mass', s: [H(2), H(3), H(1, 2)], p: 1 }, { name: 'speed', s: [H(2), H(3), H(1, 2)], p: 2 }],
    prompt: ([m, v]) => `Asteroid B has ${timesThe(m, 'the mass')} of asteroid A and moves ${times(v, 'fast')}. How much kinetic energy does B have, compared with A?`,
    say: (w) => `B has ${w}`, why: 'Kinetic energy goes as the mass times the speed squared.' },
  { id: 'transit2', level: 4, law: 'transit', eq: EQ.transit, adj: 'deep', lab: ['A', 'B'],
    parts: [{ name: 'planet\'s radius', s: [H(2), H(3), H(1, 2)], p: 2 }, { name: 'star\'s radius', s: [H(2), H(3), H(1, 2)], p: -2 }],
    prompt: ([rp, rs]) => `Planet B is ${times(rp, 'wide')} as planet A, and B's star is ${times(rs, 'wide')} as A's star. How deep is B's transit dip, compared with A's?`,
    say: (w) => `B's dip is ${w}`, why: 'The dip is the planet\'s radius divided by the star\'s radius, squared.' },
  { id: 'lamp2', level: 4, law: 'lamp', eq: EQ.lamp, adj: 'much', lab: ['A', 'B'],
    parts: [{ name: 'power', s: [H(2), H(4), H(9), H(16)], p: 1 }, { name: 'distance', s: [H(2), H(3), H(1, 2)], p: -2 }],
    prompt: ([L, d]) => `Lamp B gives off ${times(L, 'much')} light as lamp A and is ${times(d, 'far')} from you. How much light does each square meter of your page get from B, compared with from A?`,
    say: (w) => `It gets ${w}`, why: 'The light on each square meter goes as the power divided by the distance squared.' },
];
export const byId = Object.fromEntries(RELATIONS.map((r) => [r.id, r]));

/** The answer for bases ks: the product of s^p over the parts. */
export const answerOf = (rel, ks) => rel.parts.reduce((x, part, j) => mul(x, pw(ks[j], part.p)), ONE);

/** The usual wrong answers, each with the words that name the mistake: [{ v, lead }]. */
export function mistakes(rel, ks) {
  const ans = answerOf(rel, ks), out = [];
  const add = (v, lead) => { if (!isOne(v) && !same(v, ans) && !out.some((o) => same(o.v, v))) out.push({ v, lead }); };
  add(inv(ans), 'Upside down: ');
  rel.parts.forEach((part, j) => {
    const k = ks[j], e = part.e || 1, wrong = part.wrong || rel.wrong, other = (x) => mul(ans, mul(pw(k, -part.p), x)); // the answer with part j's term replaced
    const of = rel.parts.length > 1 ? ` (the ${part.name})` : '';
    add(other(pw(k, -part.p)), `Upside down${of}: `);
    for (const w of wrong || []) add(other(pw(k, w.e)), w.lead);
    if (!wrong && Math.abs(part.p) !== Math.abs(e)) add(other(pw(k, Math.sign(part.p) * Math.abs(e))), `Remember the power${of}: `);
    if (!wrong && Math.abs(part.p) === 1 && Math.abs(e) === 1) add(other(pw(k, 2 * part.p)), 'No square here: ');
  });
  return out;
}

// ------------------------------------------------------------------ the factor scale
export const SIDE = { 1: 3, 2: 4, 3: 4, 4: 4 };   // stops on each side of 1
const FILL = [2, 3, 4, 5, 8, 9, 10, 16, 25, 27, 64, 100].map((n) => R(n));
const up = (a) => (val(a) >= 1 ? a : inv(a));
/** The stop values, smallest first: n values above 1 (the answer's, the mistakes', then the nearest fillers), their
 *  upside-down partners below 1, and 1 in the middle. */
export function scaleValues(ans, wrongs, n) {
  const ups = [];
  const add = (a) => { const u = up(a); if (!isOne(u) && !ups.some((x) => same(x, u)) && ups.length < n) ups.push(u); };
  add(ans); for (const w of wrongs) add(w);
  const L = Math.log(val(up(ans)));
  for (const f of FILL.slice().sort((a, b) => Math.abs(Math.log(val(a)) - L) - Math.abs(Math.log(val(b)) - L))) add(f);
  ups.sort((a, b) => val(a) - val(b));
  return [...ups.slice().reverse().map(inv), ONE, ...ups];
}
export const WIDE = 12.4;
const BEFORE_X = 8.4, AFTER_X = 11.3, BASE_Y = 1.95, H0 = 0.95, HMAX = 2.9, R0 = 0.62, RMAX = 1.45, DISK_Y = 3.4;
const lbl = (a) => (a[1] === 1 ? String(a[0]) : null);
const textLen = (s) => String(s).replace(/\{[a-z]:([^}]*)\}/g, '$1').length;

function barShapes(v, cls, x = AFTER_X) {
  const h = Math.min(H0 * val(v), HMAX), w = 0.8, out = [{ t: 'poly', pts: [[x - w, BASE_Y], [x + w, BASE_Y], [x + w, BASE_Y + h], [x - w, BASE_Y + h]], c: 'qbar ' + cls }];
  if (H0 * val(v) > HMAX && cls !== 'ans') out.push({ t: 'label', at: [x, BASE_Y + h - 0.45], s: 'taller', c: 'onfill' });
  return out;
}
function diskShapes(v, cls, x = AFTER_X) {
  const r = Math.min(R0 * val(v), RMAX), out = [{ t: 'circle', at: [x, DISK_Y], r: Math.max(r, 0.05), c: 'disk ' + cls }];
  if (R0 * val(v) > RMAX && cls !== 'ans') out.push({ t: 'label', at: [x, DISK_Y - 0.15], s: 'bigger', c: 'onfill' });
  return out;
}
const afterShapes = (rel, v, cls) => (rel.look ? diskShapes(v, cls) : barShapes(v, cls));
function lawShapes(rel) {
  const [lhs, top, bot] = LAW[rel.law], y = 3.5, x = 0.1, lw = textLen(lhs) * 0.27;
  if (!bot) return [{ t: 'label', at: [x, y], s: `${lhs} ${top}`, c: 'axt', anchor: 'start' }];
  const fw = Math.max(textLen(top), textLen(bot)) * 0.24 + 0.1;
  return [{ t: 'label', at: [x, y], s: lhs, c: 'axt', anchor: 'start' }, { t: 'frac', at: [x + lw + 0.35 + fw / 2, y - 0.1], top, bot, c: 'axt' }];
}
function scaleScene(rel, vals) {
  const n = (vals.length - 1) / 2, dx = WIDE / (2 * n), sc = [];
  sc.push(...lawShapes(rel));
  sc.push({ t: 'line', from: [-0.4, 0], to: [WIDE + 0.4, 0], c: 'track' });
  vals.forEach((v, j) => {
    const x = j * dx;
    sc.push({ t: 'line', from: [x, -0.22], to: [x, 0.22], c: j === n ? 'tick one' : 'tick' });
    if (lbl(v)) sc.push({ t: 'label', at: [x, -0.85], s: lbl(v), c: j === n ? 'axt' : 'tickl' });
    else sc.push({ t: 'frac', at: [x, -0.95], top: String(v[0]), bot: String(v[1]), c: 'tickl' });
  });
  sc.push({ t: 'label', at: [-0.3, -1.75], s: '← less', c: 'small', anchor: 'start' });
  sc.push({ t: 'label', at: [WIDE / 2, -1.75], s: 'no change', c: 'small' });
  sc.push({ t: 'label', at: [WIDE + 0.3, -1.75], s: 'more →', c: 'small', anchor: 'end' });
  // the "before" bar (or disk), the same in every question: the "after" one moves with the marker
  sc.push(...(rel.look ? diskShapes(ONE, 'old', BEFORE_X) : barShapes(ONE, 'old', BEFORE_X)));
  if (!rel.look) sc.push({ t: 'line', from: [BEFORE_X - 1.4, BASE_Y], to: [AFTER_X + 1.4, BASE_Y], c: 'ground' });
  sc.push({ t: 'label', at: [BEFORE_X, 1.5], s: rel.lab[0], c: 'small' }, { t: 'label', at: [AFTER_X, 1.5], s: rel.lab[1], c: 'small' });
  return sc;
}
export const stopX = (vals, j) => j * (WIDE / (vals.length - 1));

// ------------------------------------------------------------------ the explanation
function working(rel, ks, ans) {
  const top = [], bot = [];
  // a base below 1 goes to the other side, so every number written is a whole number: 1 divided by (1/3) is 3
  rel.parts.forEach((part, j) => { const k = ks[j], flip = val(k) < 1, t = kpow(flip ? inv(k) : k, Math.abs(part.p)); ((part.p > 0) !== flip ? top : bot).push(t); });
  const math = rel.parts[0].e && rel.math ? rel.math(ks) : bot.length ? `${frac(top.join(' × ') || 1, bot.join(' × '))} = ${show(ans)}` : `${top.join(' × ')}${top.length === 1 && top[0] === show(ans) ? '' : ` = ${show(ans)}`}`;
  return math;
}
function explain(rel, ks, ans) {
  const special = rel.parts.some((p) => p.e && p.e !== 1) && !rel.math;
  let line2;
  if (special) {
    // the inverse questions (light or pull given, distance asked): distance squared goes as 1 divided by the light
    const k = ks[0];
    line2 = `distance<sup>2</sup> goes as ${frac(1, show(pw(k, -2)))} = ${show(pw(k, 2))}, so the distance goes as the square root, ${show(k)}`;
  } else line2 = working(rel, ks, ans);
  return `${rel.why} <span class="ratio">${special || rel.math ? '' : `${frac(rel.lab[1], rel.lab[0])} = `}${line2}: ${rel.say(asMuch(ans, rel.adj)).replace(/^(It|The|You)\b/, (m) => m.toLowerCase())}.</span>`;
}

// ------------------------------------------------------------------ the levels
function gen(level) {
  const rels = RELATIONS.filter((r) => r.level === level);
  return (rng, ctx) => {
    let rel, ks, ans, key;
    for (let tryNo = 0; tryNo < 60; tryNo++) {
      rel = pick(rng, rels); ks = rel.parts.map((p) => pick(rng, p.s)); ans = answerOf(rel, ks);
      key = `${rel.id}|${ks.map((k) => k.join('/')).join(',')}`;
      if (!isOne(ans) && key !== ctx.prevKey) break;
    }
    const wrongs = mistakes(rel, ks);
    const vals = scaleValues(ans, wrongs.map((w) => w.v), SIDE[level]);
    const n = SIDE[level];
    return {
      key, rel: rel.id, ks, ans, vals,
      prompt: rel.prompt(ks),
      alt: `A factor scale: no change in the middle, smaller to the left, bigger to the right; above it the ${rel.look ? 'disks' : 'bars'} for ${rel.lab[0]} and ${rel.lab[1]}.`,
      view: [-0.8, -2.05, WIDE + 0.8, 4.95], scene: scaleScene(rel, vals),
      input: { type: 'track', start: n, aria: 'Factor marker',
        stops: vals.map((v, j) => ({ at: [stopX(vals, j), 0], v: v.join('/'), say: isOne(v) ? 'No change' : rel.say(asMuch(v, rel.adj)), draw: afterShapes(rel, v, 'me') })),
        idle: 'Slide the marker to the answer.', hint: 'Right of 1 is more, left of 1 is less.' },
    };
  };
}
const parse = (s) => (typeof s === 'string' && /^\d+\/\d+$/.test(s) ? s.split('/').map(Number) : null);
export function check(q, a) {
  const got = parse(a);
  if (!got) return { incomplete: 'Slide the marker to your answer first.' };
  const rel = byId[q.rel], ans = q.ans;
  const j = q.vals.findIndex((v) => same(v, ans)), x = stopX(q.vals, j);
  // after any answer: the right "after" bar (or disk) outlined in green, and the right stop marked
  const after = [...afterShapes(rel, ans, 'ans'), { t: 'line', from: [x, -0.3], to: [x, 0.95], c: 'ans thick' }, { t: 'circle', at: [x, 0], r: 0.24, c: 'dot ans' }];
  const why = explain(rel, q.ks, ans);
  if (same(got, ans)) return { right: true, reason: why, after };
  let lead = '';
  if (isOne(got)) lead = 'It does change. ';
  else { const m = mistakes(rel, q.ks).find((w) => same(w.v, got)); if (m) lead = m.lead; }
  return { right: false, reason: lead + why, reveal: [], after };
}

const L1 = { id: 'angles', title: 'How big it looks, and parallax',
  intro: 'Angle in the sky = size divided by distance. Parallax shift = baseline divided by distance.',
  gen: gen(1), check };
const L2 = { id: 'invsq', title: 'Inverse square',
  intro: 'Light and gravity both go as 1 divided by the distance <b>squared</b>: twice as far, a quarter as much.',
  gen: gen(2), check };
const L3 = { id: 'powers', title: 'Orbits, weight, tides, transits',
  intro: 'Raise the factor to the power in the law; on the bottom, divide. <i>P</i><sup>2</sup> = <i>a</i><sup>3</sup> has a power on both sides.',
  gen: gen(3), check };
const L4 = { id: 'two', title: 'Two changes at once',
  intro: 'Two things change: find the factor from each, then multiply (divide for one on the bottom).',
  gen: gen(4), check };

export default { id: 'astroratios', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3, L4] };
