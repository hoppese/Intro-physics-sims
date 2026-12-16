// drills/scaling/drill.js: PHYS 115 (astronomy) drill A, "Scaling: by what factor?". Four levels; each has a question
// maker (gen) and a checker (check). No page code here: the tests run it in Node.
// Only laws from Seth's "Equations to know" sheet are used, and every question asks for the RATIO ("by what factor does
// it change?"), never the new value. Optional extra credit: gentler medals (3/4/5 in a row = 50/75/100%) and base 0.
import { pick, shuffle, parseNumber } from '../engine/rand.js';
import { i, frac } from '../engine/math.js';

export const TITLE = 'Scaling: by what factor?';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
export const TOL = 0.02; // typed answers in level 4: within 2%

// ------------------------------------------------------------------ ratios as exact fractions, written stacked
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/** A positive number as [top, bottom] in lowest terms (small bottoms only), or null. */
export function rat(x) {
  for (let d = 1; d <= 100000; d++) { const n = Math.round(x * d); if (n > 0 && Math.abs(n / d - x) <= 1e-9 * Math.max(1, x)) { const g = gcd(n, d); return [n / g, d / g]; } }
  return null;
}
export const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
/** A ratio for display: a whole number, or a stacked fraction. */
export function show(x) { const r = rat(x); return !r ? String(+x.toPrecision(3)) : r[1] === 1 ? String(r[0]) : frac(r[0], r[1]); }
/** "9 times as strong", "1/9 as strong", "the same". */
export const asMuch = (x, word) => (same(x, 1) ? 'the same' : x > 1 ? `<b>${show(x)}</b> times as ${word}` : `<b>${show(x)}</b> as ${word}`);
const PART = { 2: 'half', 3: 'one third', 4: 'one quarter', 5: 'one fifth', 8: 'one eighth', 10: 'one tenth' };
/** "3 times the distance", "half the distance". */
export function change(k, noun) {
  const r = rat(k);
  if (r[1] === 1) return `${r[0]} times ${noun}`;
  if (r[0] === 1 && PART[r[1]]) return `${PART[r[1]]} ${noun}`;
  return `${show(k)} times ${noun}`;
}
/** "3 times as far", "half as far". */
export function times(k, adj) {
  const r = rat(k);
  if (r[1] === 1) return `${r[0]} times as ${adj}`;
  if (r[0] === 1 && PART[r[1]]) return `${PART[r[1]]} as ${adj}`;
  return `${show(k)} times as ${adj}`;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const sub = (sym, s = 'ratio') => `${i(sym)}<sub>${s}</sub>`;
const POW = { 1: '', 2: 'squared ', 3: 'cubed ', 4: 'to the 4th power ' };
const sup = (p) => (p === 1 ? '' : `<sup>${p}</sup>`);
/** k raised to a whole power, written out: 3², (1/2)², 2⁴. */
const kpow = (k, p) => { const r = rat(k), b = r[1] === 1 ? String(r[0]) : p === 1 ? frac(r[0], r[1]) : `(${frac(r[0], r[1])})`; return b + sup(p); };

// the usual explanation: one line in words, one line with the ratio
function explain(rel, k, ans) {
  const p = rel.p, a = Math.abs(p);
  const where = `${rel.vName} is ${POW[a]}${p > 0 ? 'on top' : 'on the bottom'} in ${rel.eq}`;
  let math = p > 0 ? kpow(k, a) : frac(1, kpow(k, a));
  if (p < 0 && a !== 1 && rat(k)[1] !== 1) math += ` = ${frac(1, show(k ** a))}`;
  const line1 = `${cap(change(k, 'the ' + rel.vName))}, and ${where}.`;
  const line2 = `<span class="ratio">${sub(rel.sym)} = ${math}${math === show(ans) ? '' : ` = ${show(ans)}`}</span>: the ${rel.qty} is ${asMuch(ans, rel.word)}.`;
  return `${line1}<br>${line2}`;
}

// the laws (from the "Equations to know" sheet), written with stacked fractions
const EQ = {
  ang: `${i('θ')} = ${frac('size', 'distance')}`,
  parallax: `${i('p')} = ${frac(1, i('d'))}, from ${i('d')} = ${frac(1, i('p'))}`,
  photon: `${i('E')} = ${i('hf')}`,
  wave: `${i('λ')} = ${frac(i('c'), i('f'))}, from ${i('c')} = ${i('fλ')}`,
  wien: `${i('λ')}<sub>max</sub> = ${frac(i('b'), i('T'))}`,
  hubble: `${i('v')} = ${i('H')}<sub>0</sub>${i('d')}`,
  grav: `${i('F')} = ${frac(`${i('G')}${i('m')}<sub>1</sub>${i('m')}<sub>2</sub>`, `${i('r')}<sup>2</sup>`)}`,
  gas: `${i('P')} = ${frac(i('NkT'), i('V'))}`,
  flux: `${i('F')} = ${frac(i('L'), `4π${i('r')}<sup>2</sup>`)}`,
  sb: `${i('F')} = ${i('σT')}<sup>4</sup>`,
  lum: `${i('L')} = ${i('A')}${i('F')}, with ${i('A')} = 4π${i('R')}<sup>2</sup>`,
  area: `${i('A')} = 4π${i('r')}<sup>2</sup>`,
  vol: `${i('V')} = ${frac(4, 3)}π${i('r')}<sup>3</sup>`,
  kepler: `${i('P')}<sup>2</sup> = ${i('a')}<sup>3</sup>`,
  lumRT: `${i('L')} = 4π${i('R')}<sup>2</sup>${i('σT')}<sup>4</sup>`,
};

// ------------------------------------------------------------------ the relationships, one changing quantity each
// p: the power of the changing quantity; sym: the symbol of the answer; vName: what changes; qty: what is asked about;
// word: "as ___" in the answers; ks: the factors used.
const H = [2, 3, 4, 5, 10, 1 / 2, 1 / 3, 1 / 4];
export const LEVEL1 = [
  { id: 'angd', p: -1, eq: EQ.ang, sym: 'θ', vName: 'distance', qty: 'angular size', word: 'big', ks: H,
    prompt: (k) => `You look at the same planet from ${change(k, 'the distance')}. By what factor does its angular size (how big it looks in the sky) change?` },
  { id: 'angs', p: 1, eq: EQ.ang, sym: 'θ', vName: 'size', qty: 'angular size', word: 'big', ks: H,
    prompt: (k) => `Two moons are the same distance from you. Moon B is ${change(k, 'the size')} of moon A. By what factor is B's angular size different from A's?` },
  { id: 'parallax', p: -1, eq: EQ.parallax, sym: 'p', vName: 'distance', qty: 'parallax angle', word: 'big', ks: H,
    prompt: (k) => `Star B is ${times(k, 'far')} from us as star A. By what factor is B's parallax angle different from A's?` },
  { id: 'photon', p: 1, eq: EQ.photon, sym: 'E', vName: 'frequency', qty: 'energy of each photon', word: 'big', ks: H,
    prompt: (k) => `Light B has ${change(k, 'the frequency')} of light A. By what factor is the energy of one photon of B different from one photon of A?` },
  { id: 'wave', p: -1, eq: EQ.wave, sym: 'λ', vName: 'frequency', qty: 'wavelength', word: 'long', ks: H,
    prompt: (k) => `A radio station moves to ${change(k, 'the frequency')}. All light travels at the same speed ${i('c')}. By what factor does the wavelength change?` },
  { id: 'wien', p: -1, eq: EQ.wien, sym: 'λ', vName: 'temperature', qty: 'peak wavelength', word: 'long', ks: [2, 3, 4, 1 / 2, 1 / 3],
    prompt: (k) => `Star B has ${change(k, 'the surface temperature')} of star A. By what factor is B's peak wavelength different from A's?` },
  { id: 'hubble', p: 1, eq: EQ.hubble, sym: 'v', vName: 'distance', qty: 'speed away from us', word: 'fast', ks: H,
    prompt: (k) => `Galaxy B is ${times(k, 'far')} from us as galaxy A. By what factor is B's speed away from us different from A's?` },
  { id: 'gravm', p: 1, eq: EQ.grav, sym: 'F', vName: 'mass', qty: 'force of gravity', word: 'strong', ks: H,
    prompt: (k) => `The same moon orbits at the same distance around a planet with ${change(k, 'the mass')} of Jupiter. By what factor is the force of gravity on the moon different?` },
  { id: 'gasT', p: 1, eq: EQ.gas, sym: 'P', vName: 'temperature', qty: 'pressure', word: 'big', ks: [2, 3, 4, 1 / 2, 1 / 3],
    prompt: (k) => `The gas in a sealed tank (same amount of gas, same volume) is brought to ${change(k, 'the temperature')}, measured in kelvin. By what factor does its pressure change?` },
  { id: 'gasV', p: -1, eq: EQ.gas, sym: 'P', vName: 'volume', qty: 'pressure', word: 'big', ks: [2, 3, 4, 1 / 2, 1 / 3, 1 / 4],
    prompt: (k) => `The same gas, at the same temperature, is moved into a tank with ${change(k, 'the volume')}. By what factor does its pressure change?` },
];
export const LEVEL2 = [
  { id: 'gravr', p: -2, eq: EQ.grav, sym: 'F', vName: 'distance', qty: 'force of gravity', word: 'strong', ks: H,
    prompt: (k) => `A space probe moves ${k > 1 ? 'out' : 'in'} to ${change(k, 'its old distance')} from the center of a planet. By what factor does the planet's force of gravity on it change?` },
  { id: 'fluxr', p: -2, eq: EQ.flux, sym: 'F', vName: 'distance', qty: 'brightness (flux)', word: 'big', ks: H,
    prompt: (k) => `Two stars give off the same amount of light (the same luminosity). Star B is ${times(k, 'far')} from us as star A. By what factor is B's brightness (flux) different from A's?` },
];
export const LEVEL3 = [
  { id: 'sb', p: 4, eq: EQ.sb, sym: 'F', vName: 'temperature', qty: 'flux', word: 'big', ks: [2, 3, 4, 1 / 2, 1 / 3],
    prompt: (k) => `Star B has ${change(k, 'the surface temperature')} of star A. By what factor is B's flux (the light given off by each square meter of its surface) different?` },
  { id: 'lum', p: 2, eq: EQ.lum, sym: 'L', vName: 'radius', qty: 'luminosity', word: 'big', ks: [2, 3, 4, 5, 10, 1 / 2],
    prompt: (k) => `Two stars have the same surface temperature, so each square meter gives off the same flux. Star B has ${change(k, 'the radius')} of star A. By what factor is B's luminosity (total light) different?` },
  { id: 'area', p: 2, eq: EQ.area, sym: 'A', vName: 'radius', qty: 'surface area', word: 'big', ks: [2, 3, 4, 5, 10, 1 / 2, 1 / 3],
    prompt: (k) => `Planet B has ${change(k, 'the radius')} of planet A. By what factor is B's surface area different from A's?` },
  { id: 'vol', p: 3, eq: EQ.vol, sym: 'V', vName: 'radius', qty: 'volume', word: 'big', ks: [2, 3, 4, 5, 10, 1 / 2, 1 / 3],
    prompt: (k) => `Planet B has ${change(k, 'the radius')} of planet A. By what factor is B's volume different from A's?` },
  { id: 'kepler', p: 1.5, eq: EQ.kepler, sym: 'P', vName: 'orbit size', qty: 'orbital period (the length of its year)', word: 'long', ks: [4, 9, 16, 1 / 4],
    prompt: (k) => `Two planets orbit the same star. Planet B's orbit (its semi-major axis ${i('a')}) is ${times(k, 'big')} as planet A's. By what factor is B's year (its orbital period ${i('P')}) different from A's?` },
  { id: 'keplerInv', p: 2 / 3, eq: EQ.kepler, sym: 'a', vName: 'orbital period', qty: 'orbit size', word: 'big', ks: [8, 27, 1 / 8],
    prompt: (k) => `Two planets orbit the same star. Planet B's year (its orbital period ${i('P')}) is ${times(k, 'long')} as planet A's. By what factor is B's orbit size (its semi-major axis ${i('a')}) different from A's?` },
];

function explainKepler(rel, k, ans) {
  if (rel.id === 'kepler') {
    return `${cap(change(k, 'the orbit size'))}, and ${EQ.kepler}: the period is squared, the orbit size is cubed.<br>`
      + `<span class="ratio">${sub('P')}<sup>2</sup> = ${kpow(k, 3)} = ${show(k ** 3)}</span>, so <span class="ratio">${sub('P')} = √${show(k ** 3)} = ${show(ans)}</span>: the year is ${asMuch(ans, 'long')}.`;
  }
  return `${cap(change(k, 'the orbital period'))}, and ${EQ.kepler}: the period is squared, the orbit size is cubed.<br>`
    + `<span class="ratio">${sub('a')}<sup>3</sup> = ${kpow(k, 2)} = ${show(k ** 2)}</span>, so <span class="ratio">${sub('a')} = ∛${show(k ** 2)} = ${show(ans)}</span>: the orbit is ${asMuch(ans, 'big')}.`;
}
const whyOf = (rel, k, ans) => (rel.id.startsWith('kepler') ? explainKepler(rel, k, ans) : explain(rel, k, ans));

/** The wrong answers students really give, for each level, in order of how common they are. */
export function candidates(level, p, k) {
  if (level === 1) return [k ** p, k ** -p, k ** (2 * p), 1];               // right, upside down, squared, unchanged
  if (level === 2) return [k ** p, k ** (p / 2), k ** -p, k ** (-p / 2)];    // right, forgot the square, upside down, both
  const c = [k ** p, k ** -p, k];                                             // right, upside down, forgot the power
  if (Number.isInteger(p)) c.push(p * k);                                     // multiplied by the power instead
  c.push(k ** (2 * p));
  return c;
}
function choiceQuestion(rng, ctx, rels, level, intro) {
  let rel, k;
  do { rel = pick(rng, rels); k = pick(rng, rel.ks); } while (`${rel.id}|${k}` === ctx.prevKey);
  const ans = k ** rel.p;
  const opts = [];
  for (const x of candidates(level, rel.p, k)) if (!opts.some((y) => same(x, y)) && rat(x) && opts.length < 4) opts.push(x);
  const order = shuffle(rng, opts);
  return {
    key: `${rel.id}|${k}`, rel: rel.id, k, ans, values: order, answer: order.findIndex((x) => same(x, ans)),
    prompt: `${rel.prompt(k)} <span class="hint">(${rel.eq})</span>`,
    input: { type: 'choice', options: order.map((x) => `The ${rel.qty} is ${asMuch(x, rel.word)}`) },
    why: whyOf(rel, k, ans), right: `The ${rel.qty} is ${asMuch(ans, rel.word)}.`,
  };
}
function checkChoice(q, a) {
  if (a == null || a < 0) return { incomplete: 'Choose one of the answers first.' };
  const right = a === q.answer;
  if (right) return { right, reason: q.right };
  const got = q.values[a];
  let lead = '';
  if (same(got, 1)) lead = 'It does change. ';
  else if (same(got, 1 / q.ans)) lead = 'That one is upside down. ';
  else if (same(got, q.k)) lead = 'Remember the power. ';
  return { right, reason: lead + q.why };
}

// ------------------------------------------------------------------ the factor ladder (levels 1–3, every other question)
// A row of evenly spaced stops: 1 (no change) in the middle, each step to the right B times as much, each step to the left
// 1/B as much, where B is the changing factor (or its square or cube root for Kepler's law, so every answer sits on a
// stop). The student slides a marker to the answer (engine/shape.js, input 'track'). The row is the same length whatever
// the answer, so its ends give nothing away: LADDER[level] stops on each side.
export const LADDER = { 1: 3, 2: 4, 3: 5 };
/** The step of the ladder for factor k and power p: the smallest B > 1 with k = B^m and k^p = B^j, m and j whole. */
export function ladderBase(k, p) {
  const K = Math.max(k, 1 / k);
  for (const m of [1, 2, 3]) if (Number.isInteger(Math.round(p * m * 1e9) / 1e9)) return Math.round(K ** (1 / m) * 1e9) / 1e9;
  return null;
}
const WIDE = 11; // squares from one end of the ladder to the other
/** A number for a picture label: plain up to 9999, then as a power (10{p:5}). */
const big = (B, j) => (B ** j <= 9999 ? String(Math.round(B ** j)) : `${B}{p:${j}}`);
export function ladderStops(B, J) {
  const dx = WIDE / (2 * J), out = [];
  for (let j = -J; j <= J; j++) out.push({ j, x: (j + J) * dx, v: B ** j });
  return out;
}
function ladderScene(B, J) {
  const st = ladderStops(B, J), x1 = st[st.length - 1].x, mid = st[J].x, sc = [];
  sc.push({ t: 'line', from: [-0.4, 0], to: [x1 + 0.4, 0], c: 'track' });
  for (const s of st) {
    sc.push({ t: 'line', from: [s.x, -0.22], to: [s.x, 0.22], c: s.j === 0 ? 'tick one' : 'tick' });
    if (s.j === 0) sc.push({ t: 'label', at: [s.x, -0.85], s: '1', c: 'axt' });
    else if (s.j > 0) sc.push({ t: 'label', at: [s.x, -0.85], s: big(B, s.j), c: 'tickl' });
    else sc.push({ t: 'frac', at: [s.x, -0.95], top: '1', bot: big(B, -s.j), c: 'tickl' });
  }
  sc.push({ t: 'label', at: [mid, -1.75], s: 'no change', c: 'small' });
  sc.push({ t: 'label', at: [0, 1.55], s: '← smaller', c: 'small', anchor: 'start' });
  sc.push({ t: 'label', at: [x1, 1.55], s: 'bigger →', c: 'small', anchor: 'end' });
  // one hop drawn, so the size of a step is plain: from 1 to B, "× B"
  const a = mid, b = st[J + 1].x, pts = [];
  for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push([a + (b - a) * t, 0.35 + 0.75 * Math.sin(Math.PI * t)]); }
  sc.push({ t: 'curve', pts, c: 'hop' }, { t: 'arrow', from: pts[14], to: [b, 0.38], c: 'hop', w: 1.6 }, { t: 'label', at: [(a + b) / 2, 1.5], s: `× ${B}`, c: 'hopl' });
  return sc;
}
function ladderQuestion(rng, ctx, rels, level) {
  let rel, k;
  do { rel = pick(rng, rels); k = pick(rng, rel.ks); } while (`${rel.id}|${k}|slide` === ctx.prevKey);
  const ans = k ** rel.p, B = ladderBase(k, rel.p), J = LADDER[level];
  const st = ladderStops(B, J);
  return {
    key: `${rel.id}|${k}|slide`, kind: 'slide', rel: rel.id, k, ans, B, J,
    prompt: `${rel.prompt(k)} <span class="hint">(${rel.eq})</span>`,
    view: [-0.9, -2.3, WIDE + 0.9, 2.1], scene: ladderScene(B, J),
    input: { type: 'track', start: J, stops: st.map((s) => ({ at: [s.x, 0], v: s.v, say: `The ${rel.qty} is ${asMuch(s.v, rel.word)}` })),
      aria: 'Factor marker', idle: `Slide the marker to the new ${rel.qty}, compared with the old.`,
      hint: `Each step to the right is ${B} times as much; each step to the left is ${PART[B] || frac(1, B)} as much.` },
    why: whyOf(rel, k, ans), right: `The ${rel.qty} is ${asMuch(ans, rel.word)}.`,
  };
}
function checkLadder(q, a) {
  if (a == null) return { incomplete: 'Slide the marker to your answer first.' };
  const right = same(a, q.ans);
  if (right) return { right, reason: q.right };
  let lead = '';
  if (same(a, 1)) lead = 'It does change. ';
  else if (same(a, 1 / q.ans)) lead = 'That one is upside down. ';
  else if (same(a, q.k) || same(a, 1 / q.k)) lead = 'Remember the power. ';
  const at = ladderStops(q.B, q.J).find((s) => same(s.v, q.ans)).x;
  const reveal = [{ t: 'line', from: [at, -0.3], to: [at, 0.95], c: 'ans thick' }, { t: 'circle', at: [at, 0], r: 0.24, c: 'dot ans' }];
  return { right, reveal, reason: lead + q.why };
}
const both = (rels, level) => ({
  gen: (rng, ctx) => (ctx.n % 2 === 0 ? ladderQuestion(rng, ctx, rels, level) : choiceQuestion(rng, ctx, rels, level)),
  check: (q, a) => (q.kind === 'slide' ? checkLadder(q, a) : checkChoice(q, a)),
});

const L1 = {
  id: 'direct', title: 'Times as much, or a fraction?',
  intro: `When one thing in a law is multiplied by a factor, how does the answer change? You never need the constants: if the quantity is <b>on top</b>, the answer changes by the same factor; if it is <b>on the bottom</b>, the answer changes by 1 over that factor. The law is given in brackets. Sometimes you pick the answer, sometimes you slide a marker to it.`,
  ...both(LEVEL1, 1),
};
const L2 = {
  id: 'invsq', title: 'Inverse square',
  intro: `Gravity and brightness both have the distance <b>squared on the bottom</b>. So 2 times the distance gives ${frac(1, '2<sup>2</sup>')} = ${frac(1, 4)} as much, and half the distance gives 4 times as much.`,
  ...both(LEVEL2, 2),
};
const L3 = {
  id: 'powers', title: 'Squared, cubed, and more',
  intro: `Some laws have a power: area goes with radius squared, volume with radius cubed, a star's flux with temperature to the 4th power. Raise the factor to the same power. Kepler's third law, ${EQ.kepler}, has a power on both sides.`,
  ...both(LEVEL3, 3),
};

// ------------------------------------------------------------------ level 4: two things change at once, typed answer
// parts: [name, power, factors]; the answer is the product of factor^power.
export const LEVEL4 = [
  { id: 'gravMR', eq: EQ.grav, sym: 'F', qty: 'force of gravity', word: 'strong', parts: [['mass', 1, [2, 3, 4, 8, 9]], ['distance', -2, [2, 3, 1 / 2]]],
    prompt: ([m, k]) => `Planet B has ${change(m, 'the mass')} of planet A. A moon orbits B ${times(k, 'far')} from its center as an identical moon orbits A. By what factor is the force of gravity on B's moon different from that on A's moon?` },
  { id: 'gravMM', eq: EQ.grav, sym: 'F', qty: 'force of gravity', word: 'strong', parts: [['mass of asteroid 1', 1, [2, 3, 4, 5, 1 / 2]], ['mass of asteroid 2', 1, [2, 3, 4, 5, 1 / 2]]],
    prompt: ([a, b]) => `Two asteroids pull on each other by gravity. Asteroid 1 is swapped for one with ${change(a, 'the mass')}, and asteroid 2 for one with ${change(b, 'the mass')}. The distance between them stays the same. By what factor does the force of gravity change?` },
  { id: 'lumRT', eq: EQ.lumRT, sym: 'L', qty: 'luminosity', word: 'big', parts: [['radius', 2, [2, 3, 4, 10, 1 / 2]], ['temperature', 4, [2, 1 / 2]]],
    prompt: ([r, t]) => `Star B has ${change(r, 'the radius')} and ${change(t, 'the surface temperature')} of star A. By what factor is B's luminosity (total light) different from A's?` },
  { id: 'fluxLd', eq: EQ.flux, sym: 'F', qty: 'brightness (flux)', word: 'big', parts: [['luminosity', 1, [4, 9, 16, 25, 100]], ['distance', -2, [2, 3, 4, 5, 10]]],
    prompt: ([l, d]) => `Star B gives off ${change(l, 'the luminosity')} (total light) of star A, and is ${times(d, 'far')} from us. By what factor is B's brightness (flux) different from A's?` },
  { id: 'gasTV', eq: EQ.gas, sym: 'P', qty: 'pressure', word: 'big', parts: [['temperature', 1, [2, 3, 4, 1 / 2]], ['volume', -1, [2, 3, 4, 1 / 2]]],
    prompt: ([t, v]) => `The same amount of gas is moved into a tank with ${change(v, 'the volume')} and brought to ${change(t, 'the temperature')} (in kelvin). By what factor does its pressure change?` },
];
export const ratioOf = (rel, ks) => rel.parts.reduce((x, [, p], j) => x * ks[j] ** p, 1);
/** Read a typed ratio: a whole number, a decimal, or a fraction such as 1/4 or 9/16. */
export function parseRatio(s) {
  const m = String(s ?? '').trim().replace(/\s+/g, '').match(/^(\d+(?:\.\d*)?|\.\d+)\/(\d+(?:\.\d*)?|\.\d+)$/);
  if (m) { const b = Number(m[2]); return b ? Number(m[1]) / b : NaN; }
  return parseNumber(s);
}
function explain4(q) {
  const rel = LEVEL4.find((r) => r.id === q.rel);
  const words = rel.parts.map(([name, p], j) => `${change(q.ks[j], 'the ' + name)} (${POW[Math.abs(p)]}${p > 0 ? 'on top' : 'on the bottom'})`);
  const top = rel.parts.map(([, p], j) => (p > 0 ? kpow(q.ks[j], p) : null)).filter(Boolean);
  const bot = rel.parts.map(([, p], j) => (p < 0 ? kpow(q.ks[j], -p) : null)).filter(Boolean);
  const math = bot.length ? frac(top.join(' × ') || 1, bot.join(' × ')) : top.join(' × ');
  return `${cap(words.join(' and '))}, in ${rel.eq}.<br><span class="ratio">${sub(rel.sym)} = ${math} = ${show(q.ans)}</span>: the ${rel.qty} is ${asMuch(q.ans, rel.word)}.`;
}
const L4 = {
  id: 'two', title: 'Two changes at once',
  intro: `Now two things change. Work out the factor from each one, then multiply them (or divide, for one on the bottom). Type the answer as a whole number, a decimal, or a fraction such as 1/4. Within 2% counts as right.`,
  gen(rng, ctx) {
    let rel, ks, ans;
    do { rel = pick(rng, LEVEL4); ks = rel.parts.map(([, , list]) => pick(rng, list)); ans = ratioOf(rel, ks); }
    while (same(ans, 1) || `${rel.id}|${ks.join(',')}` === ctx.prevKey);
    return {
      key: `${rel.id}|${ks.join(',')}`, rel: rel.id, ks, ans,
      prompt: `${rel.prompt(ks)} <span class="hint">(${rel.eq})</span>`,
      input: { type: 'numbers', fields: [{ id: 'r', label: `${sub(rel.sym)} =`, unit: '', aria: 'The factor' }], hint: 'Type a whole number, a decimal, or a fraction such as 1/4.' },
    };
  },
  check(q, a) {
    const got = parseRatio(a?.r);
    if (!Number.isFinite(got) || got <= 0) return { incomplete: 'Type the factor first: a number such as 4, 0.25 or 1/4.' };
    const right = Math.abs(got - q.ans) <= TOL * q.ans;
    if (right) return { right, reason: `The factor is ${show(q.ans)}.` };
    const lead = Math.abs(got - 1 / q.ans) <= TOL / q.ans ? 'That one is upside down. ' : '';
    return { right, reason: lead + explain4(q) };
  },
};

export default { id: 'scaling', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3, L4] };
