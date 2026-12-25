// drills/powersoften/drill.js: PHYS 115 (astronomy) drill, "Powers of ten". Three levels; each has a question maker (gen)
// and a checker (check). No page code here: the tests run it in Node.
//
// Book: Scale (powers of ten, "to divide, subtract the exponents", the powers-of-ten ruler). Sizes and distances in
// meters, rounded: a person 1.7 m; Mount Everest 8.8 km high; Richmond to Indianapolis about 110 km; the Moon 3,470 km
// across; the Earth 12,740 km; Jupiter 140,000 km; the Earth to the Moon 384,000 km; the Sun 1.39 million km across; the
// Earth to the Sun (1 au) 150 million km; Neptune's orbit about 60 au across; a light-year 9.46 × 10¹⁵ m; the nearest
// star (Proxima Centauri) 4.2 light-years. Where a value sits between two powers of ten (the Moon's distance, 3.8 × 10⁸ m),
// both the power it starts with and the nearest one count.
//
// Answers: cards into places in order of size (engine/sort.js), and a marker slid along a powers-of-ten ruler
// (engine/shape.js track); after every answer the things asked about are drawn on the ruler where they really are.
import { pick, shuffle } from '../engine/rand.js';

export const TITLE = 'Powers of ten';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
export const THINGS = [
  { id: 'person', name: 'a person (height)', short: 'a person', m: 1.7 },
  { id: 'everest', name: 'Mount Everest (height)', short: 'Mount Everest', m: 8.8e3 },
  { id: 'indy', name: 'Richmond to Indianapolis', short: 'Richmond to Indy', m: 1.1e5 },
  { id: 'moon', name: 'the Moon (across)', short: 'the Moon', m: 3.47e6 },
  { id: 'earth', name: 'the Earth (across)', short: 'the Earth', m: 1.27e7 },
  { id: 'jupiter', name: 'Jupiter (across)', short: 'Jupiter', m: 1.4e8 },
  { id: 'earthmoon', name: 'the Earth to the Moon', short: 'Earth to Moon', m: 3.84e8 },
  { id: 'sun', name: 'the Sun (across)', short: 'the Sun', m: 1.39e9 },
  { id: 'au', name: 'the Earth to the Sun (1 au)', short: '1 au', m: 1.5e11 },
  { id: 'solar', name: 'the solar system out to Neptune (across)', short: 'Neptune\'s orbit', m: 9.0e12 },
  { id: 'ly', name: 'a light-year', short: 'a light-year', m: 9.46e15 },
  { id: 'star', name: 'the nearest star', short: 'the nearest star', m: 4.0e16 },
];
export const byId = Object.fromEntries(THINGS.map((t) => [t.id, t]));
export const lg = (id) => Math.log10(byId[id].m);
/** The powers of ten that count for a thing: the one its value starts with, and the nearest. */
export const okPowers = (id) => [...new Set([Math.floor(lg(id)), Math.round(lg(id))])];
const sci = (m) => { const p = Math.floor(Math.log10(m)), f = m / 10 ** p; return `${+f.toFixed(2)} × 10<sup>${p}</sup> m`; };

// ------------------------------------------------------------------ the ruler: 10⁰ to 10¹⁷ m, each mark ten times the last
const P0 = 0, P1 = 17, RX0 = -7.4, RX1 = 7.4;
const rx = (p) => RX0 + ((p - P0) * (RX1 - RX0)) / (P1 - P0);
const VIEW = [-8.2, -2.2, 8.2, 2.9];
function ruler(from = P0, to = P1, x = rx) {
  const sh = [{ t: 'line', from: [x(from) - 0.3, 0], to: [x(to) + 0.3, 0], c: 'track' }];
  for (let p = from; p <= to; p++) {
    sh.push({ t: 'line', from: [x(p), -0.2], to: [x(p), 0.2], c: 'tick' });
    if (p % 2 === 0 || to - from <= 12) sh.push({ t: 'label', at: [x(p), -0.8], s: `10{p:${p}}`, c: 'tickl' });
  }
  sh.push({ t: 'label', at: [x(from) - 0.2, -1.65], s: '← smaller', c: 'small', anchor: 'start' }, { t: 'label', at: [x(to) + 0.2, -1.65], s: 'meters; bigger →', c: 'small', anchor: 'end' });
  return sh;
}
/** A thing drawn where it really is on the ruler. */
const thingAt = (id, k = 0, cls = 'ans', anchor = rx(lg(id)) > 5 ? 'end' : rx(lg(id)) < -5 ? 'start' : 'middle') => [{ t: 'circle', at: [rx(lg(id)), 0], r: 0.2, c: 'dot ' + cls }, { t: 'line', from: [rx(lg(id)), 0.25], to: [rx(lg(id)), 0.75 + 0.55 * k], c: 'lead ' + cls },
  { t: 'label', at: [rx(lg(id)), 0.9 + 0.55 * k], s: byId[id].short, c: cls, anchor }];
/** Several things at once: each name gets the lowest row where it touches no other name and no other thing's line. */
export function thingsAt(ids) {
  const X = ids.map((id) => rx(lg(id))), W = ids.map((id) => byId[id].short.length * 0.3);
  const span = (n, a) => (a === 'middle' ? [X[n] - W[n] / 2, X[n] + W[n] / 2] : a === 'start' ? [X[n] - 0.1, X[n] + W[n]] : [X[n] - W[n], X[n] + 0.1]);
  const hits = (p, q) => (p.row === q.row && p.s[0] < q.s[1] + 0.2 && q.s[0] < p.s[1] + 0.2) || (p.row > q.row && p.x > q.s[0] - 0.1 && p.x < q.s[1] + 0.1) || (q.row > p.row && q.x > p.s[0] - 0.1 && q.x < p.s[1] + 0.1);
  const place = (done) => {
    const n = done.length; if (n === ids.length) return done;
    for (let row = 0; row < 4; row++) for (const a of ['middle', 'start', 'end']) {
      const c = { row, a, x: X[n], s: span(n, a) };
      if (c.s[0] < -8.1 || c.s[1] > 8.1 || done.some((d) => hits(c, d))) continue;
      const all = place([...done, c]); if (all) return all;
    }
    return null;
  };
  const at = place([]);
  return ids.flatMap((id, n) => (at ? thingAt(id, at[n].row, 'ans', at[n].a) : thingAt(id, n % 4)));
}

// ------------------------------------------------------------------ question makers
const slot = (id) => `<span class="slot">${id}</span>`;
/** n things, no two within `gap` powers of ten of each other, in order of size. */
function orderQ(rng, prevKey, n, gap, pool) {
  let ids, key;
  for (let t = 0; t < 200; t++) {
    ids = shuffle(rng, pool).slice(0, n);
    const ls = ids.map(lg).sort((a, b) => a - b);
    if (ls.some((v, k) => k && v - ls[k - 1] < gap)) continue;
    key = `order|${ids.slice().sort().join(',')}`; if (key !== prevKey) break;
  }
  const sorted = ids.slice().sort((a, b) => lg(a) - lg(b));
  const targets = sorted.map((_, k) => ({ id: String(k + 1), html: `Place ${k + 1}` }));
  return {
    key, kind: 'order', ids: sorted,
    prompt: 'Put these in order of size, smallest first.',
    alt: 'A powers-of-ten ruler in meters, from 1 m to 10 to the 17th.',
    view: VIEW, scene: ruler(),
    input: { type: 'sort', cards: shuffle(rng, ids).map((id) => ({ id, html: byId[id].name, short: byId[id].short })), targets,
      equation: `<span class="eqrow">smallest ${targets.map((t) => slot(t.id)).join(' ')} biggest</span>`, tray: 'Sizes and distances',
      solution: Object.fromEntries(sorted.map((id, k) => [String(k + 1), id])), hint: 'Drag, or tap a card and then a place.' },
  };
}
function powerQ(rng, prevKey, pool) {
  let id, key;
  for (let t = 0; t < 30; t++) { id = pick(rng, pool); key = `power|${id}`; if (key !== prevKey) break; }
  const stops = [];
  for (let p = P0; p <= P1; p++) stops.push({ at: [rx(p), 0], v: p, say: `About 10<sup>${p}</sup> m` });
  return {
    key, kind: 'power', id,
    prompt: `About how big is ${byId[id].name}, in meters? Slide the marker to its power of ten.`,
    alt: 'A powers-of-ten ruler in meters, from 1 m to 10 to the 17th.',
    view: VIEW, scene: ruler(),
    input: { type: 'track', stops, start: 0, aria: 'Power-of-ten marker', idle: 'Slide the marker along the ruler.', hint: 'Each mark is ten times the one before.' },
  };
}
// how many times bigger: the powers given, rounded
export const PAIRS = [['sun', 'earth'], ['au', 'sun'], ['ly', 'au'], ['earth', 'person'], ['jupiter', 'earth'], ['sun', 'jupiter'], ['au', 'earth'], ['earth', 'everest'], ['ly', 'earth'], ['earth', 'indy']];
export const P = (id) => Math.round(lg(id));
function timesQ(rng, prevKey) {
  let pr, key;
  for (let t = 0; t < 30; t++) { pr = pick(rng, PAIRS); key = `times|${pr.join(',')}`; if (key !== prevKey) break; }
  const [big, small] = pr, want = P(big) - P(small), x = (p) => -7 + (14 * p) / 12, stops = [];
  for (let p = 0; p <= 12; p++) stops.push({ at: [x(p), 0], v: p, say: p === 0 ? 'The same (1 time)' : `10<sup>${p}</sup> times as big` });
  const sh = [{ t: 'line', from: [-7.3, 0], to: [7.3, 0], c: 'track' }];
  for (let p = 0; p <= 12; p++) sh.push({ t: 'line', from: [x(p), -0.2], to: [x(p), 0.2], c: 'tick' }, { t: 'label', at: [x(p), -0.8], s: p ? `10{p:${p}}` : '1', c: 'tickl' });
  sh.push({ t: 'label', at: [0, 1.6], s: 'how many times as big', c: 'small' });
  const nm = (id) => byId[id].name.replace(/ \((across|height)\)/, '');
  const how = (id) => (/across/.test(byId[id].name) ? ' across' : /height/.test(byId[id].name) ? ' high' : '');
  return {
    key, kind: 'times', big, small, want,
    prompt: `${nm(big)[0].toUpperCase() + nm(big).slice(1)} is about 10<sup>${P(big)}</sup> m${how(big)}; ${nm(small)} is about 10<sup>${P(small)}</sup> m${how(small)}. About how many times bigger is the first? Slide the marker.`,
    alt: 'A ruler of factors: 1, 10, 100, and so on up to 10 to the 12th.',
    view: [-8.2, -1.4, 8.2, 2.1], scene: sh,
    input: { type: 'track', stops, start: 0, aria: 'Factor marker', idle: 'Slide the marker to the factor.', hint: 'To divide powers of ten, subtract the exponents.' },
  };
}

// ------------------------------------------------------------------ checking
export function check(q, a) {
  if (q.kind === 'order') {
    const tids = q.input.targets.map((t) => t.id);
    if (!a || tids.some((t) => !a[t])) return { incomplete: 'Put a card in every place first.' };
    const right = tids.every((t) => a[t] === q.input.solution[t]);
    const after = thingsAt(q.ids);
    let lead = '';
    if (!right && q.ids.includes('earthmoon') && q.ids.includes('sun') && tids.findIndex((t) => a[t] === 'sun') < tids.findIndex((t) => a[t] === 'earthmoon')) lead = 'Surprise: the Sun is wider than the whole Earth–Moon distance, more than three times over. ';
    else if (!right && tids.map((t) => a[t]).reverse().every((id, k) => id === q.ids[k])) lead = 'Backward: smallest first. ';
    return { right, after, reason: `${lead}Smallest first: ${q.ids.map((id) => `${byId[id].short} (${sci(byId[id].m)})`).join(', ')}.`, ...(right ? {} : { reveal: [] }) };
  }
  if (a == null) return { incomplete: 'Slide the marker first.' };
  if (q.kind === 'power') {
    const ok = okPowers(q.id), right = ok.includes(a), after = thingAt(q.id);
    const why = `${byId[q.id].name[0].toUpperCase() + byId[q.id].name.slice(1)} is about ${sci(byId[q.id].m)}${ok.length > 1 ? `, between 10<sup>${ok[0]}</sup> and 10<sup>${ok[0] + 1}</sup> m (either counts)` : ''}.`;
    return { right, after, reason: why, ...(right ? {} : { reveal: [] }) };
  }
  const x = (p) => -7 + (14 * p) / 12, right = a === q.want;
  const after = [{ t: 'line', from: [x(q.want), -0.3], to: [x(q.want), 0.95], c: 'ans thick' }, { t: 'circle', at: [x(q.want), 0], r: 0.24, c: 'dot ans' }];
  const why = `Divide by subtracting the exponents: ${P(q.big)} − ${P(q.small)} = ${q.want}, so about 10<sup>${q.want}</sup> times (more closely, about ${Number((byId[q.big].m / byId[q.small].m).toPrecision(2)).toLocaleString("en-US")} times).`;
  let lead = '';
  if (!right && a === P(q.big) + P(q.small)) lead = 'Added: to divide, subtract the exponents. ';
  else if (!right && (a === P(q.big) || a === P(q.small))) lead = 'Use both powers: subtract them. ';
  return { right, after, reason: lead + why, ...(right ? {} : { reveal: [] }) };
}

// ------------------------------------------------------------------ the levels
const ALL = THINGS.map((t) => t.id);
const EASY = ['person', 'indy', 'earth', 'sun', 'au', 'ly'];
const L1 = {
  id: 'order', title: 'Smallest to biggest',
  intro: 'From a person to the nearest star is about seventeen powers of ten. Each mark on the ruler is ten times the one before.',
  gen(rng, ctx) { return ctx.n % 2 === 0 ? orderQ(rng, ctx.prevKey || '', 4, 1.5, ALL) : powerQ(rng, ctx.prevKey || '', EASY); },
  check,
};
const L2 = {
  id: 'powers', title: 'Find the power of ten',
  intro: 'The power of ten says roughly how big a thing is: 1,000,000 m is 10<sup>6</sup> m.',
  gen(rng, ctx) { return ctx.n % 2 === 0 ? powerQ(rng, ctx.prevKey || '', ALL) : orderQ(rng, ctx.prevKey || '', 5, 0.4, ALL); },
  check,
};
const L3 = {
  id: 'times', title: 'How many times bigger?',
  intro: 'To divide powers of ten, subtract the exponents: 10<sup>9</sup> divided by 10<sup>7</sup> is 10<sup>2</sup>, a hundred times.',
  gen(rng, ctx) { return ctx.n % 3 === 2 ? powerQ(rng, ctx.prevKey || '', ALL) : timesQ(rng, ctx.prevKey || ''); },
  check,
};

export default { id: 'powersoften', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
