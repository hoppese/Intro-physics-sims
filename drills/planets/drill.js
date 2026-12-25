// drills/planets/drill.js: PHYS 115 (astronomy) drill, "The planets". Three levels; each has a question maker (gen) and a
// checker (check). No page code here: the tests run it in Node.
//
// Flashcard facts only (book: The planets, The solar system): the order from the Sun; the four rocky (terrestrial) planets
// inside the asteroid belt and the four giants outside it; only Mercury and Venus, inside our orbit, can come between us
// and the Sun and show a crescent; Jupiter is the biggest, Mercury the smallest; the farther out, the longer the year
// (Mercury 88 days, Neptune 165 years). Widths compared with the Earth's: Mercury 0.38, Venus 0.95, Mars 0.53,
// Jupiter 11.2, Saturn 9.4, Uranus 4.0, Neptune 3.9.
//
// Every question is cards into places (engine/sort.js): planets into the numbered places in order from the Sun, or into
// the places of a kind, or labels onto the planets. Where two places of the same kind are interchangeable (two rocky
// places), any order counts: the checker then sets the marking's solution to the student's own right arrangement. After
// every answer the picture shows all eight planets in order, with their widths to scale, and the ones asked about circled.
import { pick, shuffle } from '../engine/rand.js';

export const TITLE = 'The planets';
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', streak: 3, credit: 0.5 },
  { id: 'silver', name: 'Silver', streak: 4, credit: 0.75 },
  { id: 'gold', name: 'Gold', streak: 5, credit: 1 },
];
export const PLANETS = [
  { id: 'mercury', name: 'Mercury', kind: 'rocky', width: 0.38, year: '88 days' },
  { id: 'venus', name: 'Venus', kind: 'rocky', width: 0.95, year: '225 days' },
  { id: 'earth', name: 'Earth', kind: 'rocky', width: 1, year: '1 year' },
  { id: 'mars', name: 'Mars', kind: 'rocky', width: 0.53, year: '1.9 years' },
  { id: 'jupiter', name: 'Jupiter', kind: 'giant', width: 11.2, year: '12 years' },
  { id: 'saturn', name: 'Saturn', kind: 'giant', width: 9.4, year: '29 years' },
  { id: 'uranus', name: 'Uranus', kind: 'giant', width: 4.0, year: '84 years' },
  { id: 'neptune', name: 'Neptune', kind: 'giant', width: 3.9, year: '165 years' },
];
export const byId = Object.fromEntries(PLANETS.map((p) => [p.id, p]));
export const order = (id) => PLANETS.findIndex((p) => p.id === id);
export const crescent = (id) => order(id) < 2; // inside the Earth's orbit
export const SIZE_CLASS = { mercury: 'small', mars: 'small', venus: 'same', earth: 'same', uranus: 'four', neptune: 'four', jupiter: 'ten', saturn: 'ten' };
export const SIZE_WORDS = { small: 'smaller than the Earth', same: 'about the Earth\'s width', four: 'about 4 times the Earth\'s width', ten: 'about 10 times the Earth\'s width' };
export const LABELS = {
  biggest: { text: 'the biggest', planet: 'jupiter' },
  smallest: { text: 'the smallest', planet: 'mercury' },
  shortest: { text: 'the shortest year', planet: 'mercury' },
  longest: { text: 'the longest year', planet: 'neptune' },
  hottest: { text: 'the hottest surface', planet: 'venus' },
  red: { text: 'red, rusty dust', planet: 'mars' },
  tipped: { text: 'tipped on its side', planet: 'uranus' },
  rings: { text: 'the brightest rings', planet: 'saturn' },
  home: { text: 'liquid water oceans', planet: 'earth' },
};

// ------------------------------------------------------------------ the picture: the planets in order, widths to scale
const EARTH_R = 0.1;   // picture squares; the Sun's edge is drawn to the same scale (109 Earth widths)
const XS = [-6.7, -5.0, -3.3, -1.6, 0.75, 3.35, 5.45, 7.25];
const VIEW = [-8.4, -2.4, 8.4, 1.75];
function row(asked = [], answered = false) {
  const sh = [{ t: 'circle', at: [-8.0 - 109 * EARTH_R, 0], r: 109 * EARTH_R, c: 'sunb' }, { t: 'label', at: [-7.75, 1.3], s: 'Sun', c: 'small', anchor: 'start' },
    { t: 'line', from: [-7.9, 0], to: [8.3, 0], c: 'orbitln' }];
  PLANETS.forEach((p, k) => {
    if (answered) {
      sh.push({ t: 'circle', at: [XS[k], 0], r: Math.max(0.045, p.width * EARTH_R), c: `pl ${p.id}` });
      sh.push({ t: 'label', at: [XS[k], k % 2 ? -2.05 : -1.5], s: p.name, c: asked.includes(p.id) ? 'ans' : 'small' });
      if (asked.includes(p.id)) sh.push({ t: 'circle', at: [XS[k], 0], r: Math.max(0.42, p.width * EARTH_R + 0.25), c: 'ansring' });
    } else {
      sh.push({ t: 'circle', at: [XS[k], 0], r: 0.18, c: 'slotdot' }, { t: 'label', at: [XS[k], -1.55], s: String(k + 1), c: 'tickl' });
    }
  });
  return sh;
}
const afterRow = (asked) => [{ t: 'poly', pts: [[-8.4, -2.4], [8.4, -2.4], [8.4, 1.75], [-8.4, 1.75]], c: 'cover' }, ...row(asked, true),
  { t: 'label', at: [8.25, 1.3], s: 'widths to scale, distances not', c: 'small', anchor: 'end' }];

// ------------------------------------------------------------------ question makers
const card = (id) => ({ id, html: byId[id].name, short: byId[id].name });
const slot = (id) => `<span class="slot">${id}</span>`;
/** Put n planets in order from the Sun. */
function orderQ(rng, ids, prevKey, title) {
  let pickIds, key;
  for (let t = 0; t < 20; t++) { pickIds = ids.slice(); key = `order|${pickIds.slice().sort().join(',')}`; if (key !== prevKey || t > 10) break; }
  const sorted = pickIds.slice().sort((a, b) => order(a) - order(b));
  const targets = sorted.map((_, k) => ({ id: String(k + 1), html: `Place ${k + 1} from the Sun` }));
  return {
    key, kind: 'order', ids: sorted,
    prompt: title,
    alt: 'The Sun and eight places for the planets, numbered from the Sun.',
    view: VIEW, scene: row(),
    input: { type: 'sort', cards: shuffle(rng, pickIds).map(card), targets, equation: `<span class="eqrow">Sun → ${targets.map((t) => slot(t.id)).join(' ')}</span>`,
      tray: 'Planets', solution: Object.fromEntries(sorted.map((id, k) => [String(k + 1), id])), hint: 'Place 1 is nearest the Sun. Drag, or tap a planet and then a place.' },
  };
}
/** Sort planets into groups whose places are interchangeable: groups = [{ label, ids }]. */
function groupQ(rng, kind, groups, prompt, alt) {
  const targets = [], solution = {}, parts = [];
  let n = 0;
  for (const g of groups) {
    const ids = g.ids.map(() => String.fromCharCode(65 + n++));
    ids.forEach((tid, k) => { targets.push({ id: tid, html: `${g.label}, place ${k + 1}` }); solution[tid] = g.ids[k]; });
    parts.push(`<span class="grp"><span class="grpl">${g.label}</span> ${ids.map(slot).join(' ')}</span>`);
  }
  const all = groups.flatMap((g) => g.ids);
  return {
    key: `${kind}|${all.slice().sort().join(',')}`, kind, groups: groups.map((g) => ({ label: g.label, ids: g.ids.slice() })),
    prompt, alt, view: VIEW, scene: row(),
    input: { type: 'sort', cards: shuffle(rng, all).map(card), targets, equation: parts.join(''), tray: 'Planets', solution,
      hint: 'Either place in a group is fine. Drag, or tap a planet and then a place.' },
  };
}
const ROCKY = PLANETS.filter((p) => p.kind === 'rocky').map((p) => p.id), GIANT = PLANETS.filter((p) => p.kind === 'giant').map((p) => p.id);
function kindQ(rng, prevKey) {
  let q;
  for (let t = 0; t < 20; t++) {
    const r = shuffle(rng, ROCKY).slice(0, 2), g = shuffle(rng, GIANT).slice(0, 2);
    q = groupQ(rng, 'kind', [{ label: 'Rocky, inner:', ids: r }, { label: 'Giant, outer:', ids: g }],
      'Which are the rocky planets and which the giants? Drag each planet into its group.', 'The Sun and eight places for the planets.');
    if (q.key !== prevKey) break;
  }
  return q;
}
function crescentQ(rng, prevKey) {
  let q;
  for (let t = 0; t < 20; t++) {
    const inner = pick(rng, ['mercury', 'venus']), outer = shuffle(rng, ['mars', 'jupiter', 'saturn', 'uranus', 'neptune']).slice(0, 2);
    q = groupQ(rng, 'crescent', [{ label: 'Can look like a crescent:', ids: [inner] }, { label: 'Never a crescent:', ids: outer }],
      'Seen from the Earth (through a telescope), which planet can look like a thin crescent, the way the Moon does? Drag each planet into its group.',
      'The Sun and eight places for the planets.');
    if (q.key !== prevKey) break;
  }
  return q;
}
function sizeQ(rng, prevKey) {
  let q;
  for (let t = 0; t < 20; t++) {
    const ids = ['small', 'same', 'four', 'ten'].map((c) => pick(rng, Object.keys(SIZE_CLASS).filter((id) => SIZE_CLASS[id] === c && id !== 'earth')));
    q = groupQ(rng, 'size', ids.map((id) => ({ label: `${SIZE_WORDS[SIZE_CLASS[id]][0].toUpperCase()}${SIZE_WORDS[SIZE_CLASS[id]].slice(1)}:`, ids: [id] })),
      'How wide is each planet, compared with the Earth? Drag each planet next to its width.', 'The Sun and eight places for the planets.');
    if (q.key !== prevKey) break;
  }
  return q;
}
function labelQ(rng, prevKey) {
  let labs, key;
  for (let t = 0; t < 30; t++) {
    labs = shuffle(rng, Object.keys(LABELS)).filter((l, k, arr) => arr.findIndex((m) => LABELS[m].planet === LABELS[l].planet) === k).slice(0, 3);
    key = `label|${labs.slice().sort().join(',')}`; if (key !== prevKey) break;
  }
  const targets = PLANETS.map((p) => ({ id: p.name, html: p.name }));
  return {
    key, kind: 'label', labs,
    prompt: 'Drag each label onto its planet. (Five planets get none.)',
    alt: 'The Sun and eight places for the planets.',
    view: VIEW, scene: row(),
    input: { type: 'sort', layout: 'bins', cards: labs.map((l) => ({ id: l, html: LABELS[l].text, short: LABELS[l].text })), targets, tray: 'Labels',
      solution: Object.fromEntries(labs.map((l) => [byId[LABELS[l].planet].name, l])), hint: 'Drag each label onto a planet, or tap a label, then a planet.' },
  };
}

// ------------------------------------------------------------------ checking
const list = (ids) => ids.map((id) => byId[id].name).join(', ');
const words = (ids) => { const n = ids.map((id) => byId[id].name); return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`; };
const MEMO = 'Mercury, Venus, Earth, Mars, then Jupiter, Saturn, Uranus, Neptune.';
export function check(q, a) {
  const tids = q.input.targets.map((t) => t.id), sol = q.input.solution;
  const need = q.kind === 'label' ? Object.keys(sol) : tids;
  if (!a || Object.keys(a).length < (q.kind === 'label' ? q.labs.length : tids.length)) return { incomplete: q.kind === 'label' ? 'Put every label on a planet first.' : 'Put a planet in every place first.' };
  if (q.kind === 'label') {
    const asked = q.labs.map((l) => LABELS[l].planet), after = afterRow(asked);
    const right = need.every((t) => a[t] === sol[t]);
    const why = q.labs.map((l) => `${byId[LABELS[l].planet].name}: ${LABELS[l].text}`).join('; ') + '.';
    return right ? { right, reason: why, after } : { right, reason: why, after, reveal: [] };
  }
  if (q.kind === 'order') {
    const right = tids.every((t) => a[t] === sol[t]), after = afterRow(q.ids);
    let lead = '';
    if (!right) {
      const got = tids.map((t) => a[t]), rev = got.slice().reverse();
      if (rev.every((id, k) => id === sol[tids[k]])) lead = 'Backward: place 1 is the nearest the Sun. ';
      else if (got.includes('earth') && got.includes('venus') && got.indexOf('venus') > got.indexOf('earth')) lead = 'Venus comes before the Earth. ';
      else if (got.includes('uranus') && got.includes('neptune') && got.indexOf('neptune') < got.indexOf('uranus')) lead = 'Uranus comes before Neptune. ';
    }
    return { right, reason: `${lead}In order: ${list(q.ids)}. All eight: ${MEMO}`, after, ...(right ? {} : { reveal: [] }) };
  }
  // groups: any arrangement within a group is right; the marking then shows the student's own right arrangement
  let k = 0; const fixed = {}; let right = true;
  for (const g of q.groups) {
    const gt = g.ids.map(() => tids[k++]), got = gt.map((t) => a[t]);
    const okSet = got.slice().sort().join() === g.ids.slice().sort().join();
    if (!okSet) right = false;
    // keep each right card where the student put it; fill the other places with the rest of the group's planets
    const rest = g.ids.filter((id) => !got.includes(id));
    gt.forEach((t, j) => { fixed[t] = g.ids.includes(got[j]) ? got[j] : rest.shift(); });
  }
  q.input.solution = fixed;
  const all = q.groups.flatMap((g) => g.ids), after = afterRow(all);
  let why;
  if (q.kind === 'kind') why = 'The four rocky planets are the inner ones: Mercury, Venus, Earth, Mars. The four giants are outside the asteroid belt: Jupiter, Saturn, Uranus, Neptune.';
  else if (q.kind === 'crescent') why = `Only Mercury and Venus are inside our orbit, so only they can come between us and the Sun and show us mostly their night side: a crescent. The others are always seen nearly fully lit.`;
  else why = q.groups.map((g) => `${byId[g.ids[0]].name}: ${SIZE_WORDS[SIZE_CLASS[g.ids[0]]]}`).join('; ') + '.';
  let lead = '';
  if (!right && q.kind === 'crescent' && a[tids[0]] === 'mars') lead = 'Mars is outside our orbit: at most it looks a little gibbous. ';
  if (!right && q.kind === 'size' && a[tids[0]] && SIZE_CLASS[a[tids[0]]] === 'same') lead = 'Venus is nearly the Earth\'s twin in size. ';
  return { right, reason: lead + why, after, ...(right ? {} : { reveal: [] }) };
}

// ------------------------------------------------------------------ the levels
const L1 = {
  id: 'kinds', title: 'Rocky or giant',
  intro: 'Four small rocky planets near the Sun, then the asteroid belt, then four giants.',
  gen(rng, ctx) {
    const p = ctx.prevKey || '';
    if (ctx.n % 2 === 0) return kindQ(rng, p);
    const four = pick(rng, [ROCKY, GIANT]);
    return orderQ(rng, four, p, `Put the ${four === ROCKY ? 'four rocky' : 'four giant'} planets in order from the Sun.`);
  },
  check,
};
const L2 = {
  id: 'order', title: 'In order from the Sun',
  intro: `In order: ${MEMO} Only the two inside our orbit can look like a crescent.`,
  gen(rng, ctx) {
    const p = ctx.prevKey || '';
    if (ctx.n % 2 === 1) return crescentQ(rng, p);
    const n = ctx.n % 4 === 0 ? 5 : 8;
    const ids = n === 8 ? PLANETS.map((x) => x.id) : shuffle(rng, PLANETS.map((x) => x.id)).slice(0, 5);
    return orderQ(rng, ids, p, n === 8 ? 'Put all eight planets in order from the Sun.' : 'Put these five planets in order from the Sun.');
  },
  check,
};
const L3 = {
  id: 'sizes', title: 'Big and small',
  intro: 'Jupiter is about 11 times the Earth\'s width, Saturn about 9; Uranus and Neptune about 4. Mercury and Mars are smaller than the Earth; Venus is nearly its twin.',
  gen(rng, ctx) { const p = ctx.prevKey || ''; return ctx.n % 2 === 0 ? sizeQ(rng, p) : labelQ(rng, p); },
  check,
};

export default { id: 'planets', title: TITLE, medals: MEDALS, base: 0, levels: [L1, L2, L3] };
