// drills/units/drill.js: "Unit conversions". Five levels; each has a question maker (gen) and a checker (check). No page
// code here: the tests run it in Node. Nothing is typed: cards are dropped into the tops and bottoms of the stacked
// fractions of a chain (each fraction equal to 1), then onto the answer; level 5 is answered by tapping a fraction or a chain. A chain is marked by working with the units
// themselves (engine-free unit algebra below), so any order of the factors that cancels the units is right.
import { int, pick, shuffle } from '../engine/rand.js';
import { frac, MINUS } from '../engine/math.js';

export const TITLE = 'Unit conversions';
const slot = (L) => `<span class="slot">${L}</span>`;
const LETTERS = 'ABCDEFGH';

// ------------------------------------------------------------------ units: SI size and what kind of thing each measures
export const UNIT = {
  m: [1, { L: 1 }], km: [1e3, { L: 1 }], cm: [1e-2, { L: 1 }], mm: [1e-3, { L: 1 }], in: [0.0254, { L: 1 }], mi: [1609.344, { L: 1 }],
  s: [1, { T: 1 }], min: [60, { T: 1 }], h: [3600, { T: 1 }],
  g: [1e-3, { M: 1 }], kg: [1, { M: 1 }],
  mL: [1e-6, { L: 3 }], L: [1e-3, { L: 3 }],
};
/** Units as { symbol: power }; multiply two (k = -1 divides). Zero powers drop out. */
export function mulU(a, b, k = 1) {
  const out = { ...a };
  for (const [s, p] of Object.entries(b)) { out[s] = (out[s] || 0) + k * p; if (!out[s]) delete out[s]; }
  return out;
}
export const sameU = (a, b) => { const d = mulU(a, b, -1); return Object.keys(d).length === 0; };
export const siOf = (q) => Object.entries(q.u).reduce((x, [s, p]) => x * UNIT[s][0] ** p, q.num);
export const dimOf = (u) => Object.entries(u).reduce((d, [s, p]) => mulU(d, Object.fromEntries(Object.entries(UNIT[s][1]).map(([k, e]) => [k, e * p]))), {});
/** Is top/bottom a true "1": the same amount of the same kind of thing? (0.1% allowed: 1 mi = 1609 m) */
export const isOne = (top, bot) => sameU(dimOf(top.u), dimOf(bot.u)) && Math.abs(siOf(top) / siOf(bot) - 1) < 1e-3;

// ------------------------------------------------------------------ showing numbers and units
const SUP = (k) => `<sup>${k < 0 ? MINUS : ''}${Math.abs(k)}</sup>`;
const symHtml = (s, p) => `${s}${Math.abs(p) > 1 ? SUP(Math.abs(p)) : ''}`;
/** Units as HTML: a stacked fraction when anything is underneath (never a slash, never ÷). strike: symbols to cross out. */
export function unitHtml(u, strike = new Set()) {
  const w = (s, p) => (strike.has(s) ? `<s>${symHtml(s, p)}</s>` : symHtml(s, p));
  const top = Object.entries(u).filter(([, p]) => p > 0).map(([s, p]) => w(s, p)).join(' ');
  const bot = Object.entries(u).filter(([, p]) => p < 0).map(([s, p]) => w(s, p)).join(' ');
  return bot ? frac(top || '1', bot) : top;
}
/** A number for a card: plain from 0.001 to 99 999, otherwise a × 10^n; `sf` significant figures (exact numbers as given). */
export function numHtml(x, sf = 3) {
  if (x === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(x)) + 1e-9);
  if (e >= -3 && e <= 4) { const dp = Math.max(0, sf - 1 - e); return (x < 0 ? MINUS : '') + String(Number(Math.abs(x).toFixed(dp))); }
  const m = Number((Math.abs(x) / 10 ** e).toFixed(sf - 1));
  return `${x < 0 ? MINUS : ''}${m === 1 ? '' : `${m} × `}10${SUP(e)}`;
}
const Q = (num, u, html) => ({ num, u: typeof u === 'string' ? { [u]: 1 } : u, html });
const qHtml = (q, strike) => `${q.html || numHtml(q.num, 4)} ${unitHtml(q.u, strike)}`;
const cardOf = (id, q, kind = 'q') => ({ id, kind, q, html: qHtml(q), short: (q.html || numHtml(q.num, 4)).replace(/<sup>(.*?)<\/sup>/g, ' to the $1').replace(/<[^>]+>/g, '') + ' ' + Object.entries(q.u).sort((a, b) => (a[1] < 0) - (b[1] < 0)).map(([s, p]) => (p < 0 ? 'per ' : '') + s + (Math.abs(p) > 1 ? ` to the ${Math.abs(p)}` : '')).join(' ') });

// ------------------------------------------------------------------ the conversions: the "1"s each needs, and spare cards
// Each: from, to (units), ones: [top, bottom] pairs in the right order for this conversion, spares: wrong cards, start(rng).
const KM = [Q(1000, 'm'), Q(1, 'km')], HR = [Q(1, 'h'), Q(3600, 's')], CM = [Q(1, 'm'), Q(100, 'cm')];
const P10 = (e) => `10${SUP(e)}`;
export const CONVERSIONS = {
  // one factor
  cm_m: { level: 2, from: 'cm', to: 'm', ones: [CM], spares: [Q(10, 'cm')], start: (r) => int(r, 120, 980) / 10 },
  m_cm: { level: 2, from: 'm', to: 'cm', ones: [[Q(100, 'cm'), Q(1, 'm')]], spares: [Q(1000, 'cm')], start: (r) => int(r, 12, 98) / 100 },
  mm_m: { level: 2, from: 'mm', to: 'm', ones: [[Q(1, 'm'), Q(1000, 'mm')]], spares: [Q(100, 'mm')], start: (r) => int(r, 12, 98) * 10 + int(r, 1, 9) },
  g_kg: { level: 2, from: 'g', to: 'kg', ones: [[Q(1, 'kg'), Q(1000, 'g')]], spares: [Q(100, 'g')], start: (r) => int(r, 21, 95) * 10 + int(r, 1, 9) },
  min_s: { level: 2, from: 'min', to: 's', ones: [[Q(60, 's'), Q(1, 'min')]], spares: [Q(100, 's')], start: (r) => int(r, 22, 95) / 10 },
  h_min: { level: 2, from: 'h', to: 'min', ones: [[Q(60, 'min'), Q(1, 'h')]], spares: [Q(100, 'min')], start: (r) => int(r, 13, 48) / 10 },
  km_m: { level: 2, from: 'km', to: 'm', ones: [KM], spares: [Q(100, 'm')], start: (r) => int(r, 12, 95) / 10 },
  in_cm: { level: 2, from: 'in', to: 'cm', ones: [[Q(2.54, 'cm'), Q(1, 'in')]], spares: [Q(10, 'cm')], start: (r) => int(r, 3, 40) },
  // two factors: rates
  kmh_ms: { level: 3, from: { km: 1, h: -1 }, to: { m: 1, s: -1 }, ones: [KM, HR], spares: [Q(60, 's'), Q(100, 'm')], start: (r) => int(r, 3, 30) * 5 + pick(r, [0, 2]) },
  ms_kmh: { level: 3, from: { m: 1, s: -1 }, to: { km: 1, h: -1 }, ones: [[Q(1, 'km'), Q(1000, 'm')], [Q(3600, 's'), Q(1, 'h')]], spares: [Q(60, 's'), Q(100, 'm')], start: (r) => int(r, 22, 95) / 10 },
  kmmin_ms: { level: 3, from: { km: 1, min: -1 }, to: { m: 1, s: -1 }, ones: [KM, [Q(1, 'min'), Q(60, 's')]], spares: [Q(3600, 's'), Q(100, 'm')], start: (r) => int(r, 12, 95) / 10 },   // (metric: no miles in this course)
  cms_mmin: { level: 3, from: { cm: 1, s: -1 }, to: { m: 1, min: -1 }, ones: [CM, [Q(60, 's'), Q(1, 'min')]], spares: [Q(3600, 's'), Q(1000, 'cm')], start: (r) => int(r, 12, 95) / 10 },
  gs_kgmin: { level: 3, from: { g: 1, s: -1 }, to: { kg: 1, min: -1 }, ones: [[Q(1, 'kg'), Q(1000, 'g')], [Q(60, 's'), Q(1, 'min')]], spares: [Q(100, 'g'), Q(3600, 's')], start: (r) => int(r, 12, 95) / 10 },
  // areas and volumes (the same "1" used two or three times)
  cm2_m2: { level: 4, from: { cm: 2 }, to: { m: 2 }, ones: [CM, CM], spares: [Q(10, 'cm')], start: (r) => int(r, 120, 950) },
  mm2_m2: { level: 4, from: { mm: 2 }, to: { m: 2 }, ones: [[Q(1, 'm'), Q(1000, 'mm')], [Q(1, 'm'), Q(1000, 'mm')]], spares: [Q(100, 'mm')], start: (r) => int(r, 15, 95) },
  cm3_m3: { level: 4, from: { cm: 3 }, to: { m: 3 }, ones: [CM, CM, CM], spares: [Q(10, 'cm')], start: (r) => int(r, 120, 950) },
  mLmin_m3s: { level: 4, from: { mL: 1, min: -1 }, to: { m: 3, s: -1 }, ones: [[Q(1e-6, { m: 3 }, P10(-6)), Q(1, 'mL')], [Q(1, 'min'), Q(60, 's')]], spares: [Q(1e-3, { m: 3 }, P10(-3)), Q(100, 's')], start: (r) => int(r, 15, 95) * 10 },
  Lh_m3s: { level: 4, from: { L: 1, h: -1 }, to: { m: 3, s: -1 }, ones: [[Q(1e-3, { m: 3 }, P10(-3)), Q(1, 'L')], HR], spares: [Q(1e-6, { m: 3 }, P10(-6)), Q(60, 's')], start: (r) => int(r, 12, 95) },
};
const asU = (u) => (typeof u === 'string' ? { [u]: 1 } : u);

/** The value of a chain set up with these factors (in whatever units it ends with). */
const chainValue = (start, factors) => factors.reduce((x, [t, b]) => (x * t.num) / b.num, start);
/** A conversion made concrete: the start number, the right result, and wrong results from the classic slips. */
export function makeProblem(rng, id) {
  const C = CONVERSIONS[id];
  for (let tryNo = 0; ; tryNo++) {
    const start = C.start(rng), result = chainValue(start, C.ones);
    const lead = Number((result / 10 ** Math.floor(Math.log10(result) + 1e-9)).toFixed(2));
    if (lead === 1 && tryNo < 50) continue; // never exactly 1 (or a plain power of ten)
    // wrong results: one factor upside down, or a spare's number in place of the right one
    const wrong = [];
    C.ones.forEach((f, j) => wrong.push(chainValue(start, C.ones.map((g, k) => (k === j ? [g[1], g[0]] : g)))));
    if (C.ones.length > 1) wrong.push(chainValue(start, C.ones.map(([t, b]) => [b, t])));
    for (const sp of C.spares) {
      C.ones.forEach((f, j) => {
        const [t, b] = f;
        if (sameU(sp.u, t.u)) wrong.push(chainValue(start, C.ones.map((g, k) => (k === j ? [sp, b] : g))));
        if (sameU(sp.u, b.u)) wrong.push(chainValue(start, C.ones.map((g, k) => (k === j ? [t, sp] : g))));
      });
    }
    const distinct = [];
    for (const w of shuffle(rng, wrong)) if (Math.abs(Math.log10(w / result)) > 0.15 && distinct.every((d) => Math.abs(Math.log10(w / d)) > 0.15)) distinct.push(w);
    return { id, start, result, wrong: distinct.slice(0, 2), from: asU(C.from), to: asU(C.to) };
  }
}

/** The chain as HTML: start × factors (= result). factors: [[topQ, botQ]]; strike: cross out the units that cancel. */
// parts: each fraction is a part to tap (engine/pick.js, input `pick`), data-part = its place (0, 1, ...)
export function chainHtml(p, factors, { result = true, strike = true, marks = null, parts = false } = {}) {
  const tops = [p.from, ...factors.map((f) => f[0].u)], bots = factors.map((f) => f[1].u);
  const up = new Set(), dn = new Set();
  for (const u of tops) for (const [s, k] of Object.entries(u)) (k > 0 ? up : dn).add(s);
  for (const u of bots) for (const [s, k] of Object.entries(u)) (k > 0 ? dn : up).add(s);
  const gone = strike ? new Set([...up].filter((s) => dn.has(s) && !(s in p.to))) : new Set();
  const pieces = [`${numHtml(p.start, 3)} ${unitHtml(p.from, gone)}`];
  factors.forEach(([t, b], j) => {
    const f = frac(qHtml(t, gone), qHtml(b, gone));
    pieces.push(parts ? `<span class="part" data-part="${j}">${f}</span>` : `${f}${marks ? ' ' + slot(marks[j]) : ''}`);
  });
  // each piece keeps its × sign, and a long chain may break between pieces on a narrow phone
  if (result) pieces.push(`= <b>${numHtml(p.result, 3)} ${unitHtml(p.to)}</b>`);
  return pieces.map((x, j) => `<span class="nw">${j && !x.startsWith('=') ? '× ' : ''}${x}</span>`).join(' ');
}
/** A quantity in words for a screen reader: "1000 m", "3600 s", "10 to the -6 m to the 3". */
const qSay = (q) => cardOf('x', q).short.trim();
/** A chain in words: "36 km per h, times 1000 m over 1 km, times 1 h over 3600 s". */
export const chainSay = (p, factors) => [`${numHtml(p.start, 3).replace(/<sup>(.*?)<\/sup>/g, ' to the $1').replace(/<[^>]+>/g, '')} ${Object.entries(p.from).map(([s, k]) => (k < 0 ? 'per ' : '') + s + (Math.abs(k) > 1 ? ` to the ${Math.abs(k)}` : '')).join(' ')}`,
  ...factors.map(([t, b]) => `${qSay(t)} over ${qSay(b)}`)].join(', times ');

// ------------------------------------------------------------------ build-the-chain questions (levels 2 to 4)
function buildQuestion(rng, ids, prevKey) {
  const id = pick(rng, ids.length > 1 ? ids.filter((x) => !String(prevKey).startsWith(x + '|')) : ids), C = CONVERSIONS[id];
  const p = makeProblem(rng, id), N = C.ones.length;
  const cards = [];
  C.ones.forEach(([t, b], j) => { cards.push(cardOf(`t${j}`, t), cardOf(`b${j}`, b)); });
  C.spares.forEach((s, j) => cards.push(cardOf(`s${j}`, s)));
  cards.push(cardOf('res', Q(p.result, p.to, numHtml(p.result, 3)), 'r'));
  p.wrong.forEach((w, j) => cards.push(cardOf(`w${j}`, Q(w, p.to, numHtml(w, 3)), 'r')));
  const R = LETTERS[2 * N];
  const solution = Object.fromEntries(C.ones.flatMap((f, j) => [[LETTERS[2 * j], `t${j}`], [LETTERS[2 * j + 1], `b${j}`]]));
  solution[R] = 'res';
  const eq = `${numHtml(p.start, 3)} ${unitHtml(p.from)} × ${C.ones.map((f, j) => frac(slot(LETTERS[2 * j]), slot(LETTERS[2 * j + 1]))).join(' × ')} = ${slot(R)}`;
  return {
    key: `${id}|${p.start}`, subject: id, kind: 'build', conv: id, p, N, R,
    prompt: `Change ${numHtml(p.start, 3)} ${unitHtml(p.from)} to ${unitHtml(p.to)}. Make each fraction equal to 1 so the units cancel, then drag the answer after the = sign.`,
    input: { type: 'sort', cards: shuffle(rng, cards).map(({ id: cid, html, short }) => ({ id: cid, html, short })), equation: eq,
      targets: [...C.ones.flatMap((f, j) => [{ id: LETTERS[2 * j], html: `top of fraction ${j + 1}` }, { id: LETTERS[2 * j + 1], html: `bottom of fraction ${j + 1}` }]), { id: R, html: 'the answer' }],
      solution, tray: 'Cards (not all are used)', hint: 'Drag a card into a box, or tap the card and then the box. Keyboard: Tab to a card, then the arrow keys; Enter checks.' },
    cardQ: Object.fromEntries(cards.map((c) => [c.id, c])),
  };
}
function checkBuild(q, a) {
  const { p, N, R } = q, C = CONVERSIONS[q.conv];
  const boxes = [...Array(2 * N).keys()].map((k) => LETTERS[k]).concat(R);
  if (!a || boxes.some((b) => !a[b])) return { incomplete: 'Fill every box first: the top and bottom of each fraction, and the answer.' };
  const right = C.ones.map(([t, b]) => [t, b]);
  const say = `Set up right: ${chainHtml(p, right)}.`;
  const card = (id) => q.cardQ[id];
  if (boxes.slice(0, -1).some((b) => card(a[b]).kind !== 'q') || card(a[R]).kind !== 'r') return { right: false, reason: 'The fractions take the "1" cards (like 1 km and 1000 m); the answer card goes after the = sign. ' + say };
  const factors = [...Array(N).keys()].map((j) => [card(a[LETTERS[2 * j]]).q, card(a[LETTERS[2 * j + 1]]).q]);
  const notOne = factors.find(([t, b]) => !isOne(t, b));
  const left = factors.reduce((u, [t, b]) => mulU(mulU(u, t.u), b.u, -1), p.from);
  const unitsOK = sameU(left, p.to), resOK = a[R] === 'res';
  if (!notOne && unitsOK && resOK) {
    // any order of the factors is right: mark the boxes as the student filled them
    q.input.solution = { ...a };
    return { right: true, reason: `${chainHtml(p, factors)}. Every unit you do not want is crossed out.` };
  }
  let lead;
  if (notOne) lead = `${frac(qHtml(notOne[0]), qHtml(notOne[1]))} is not 1: those two are not the same amount. `;
  else if (!unitsOK) lead = `The units do not cancel: this chain ends in ${unitHtml(left) || 'no unit'}, not ${unitHtml(p.to)}. A fraction is upside down: the unit you want to get rid of goes on the bottom. `;
  else lead = 'The chain is right; now the arithmetic: multiply by each top and divide by each bottom. ';
  return { right: false, reason: lead + say };
}

// ------------------------------------------------------------------ level 1: prefixes as powers of ten
const PREFIX = { k: 3, c: -2, m: -3, 'μ': -6, n: -9 };
const BASES = { m: 'meter', g: 'gram', s: 'second' };
const L1 = {
  recent: 6, id: 'prefix', title: 'Prefixes: powers of ten',
  intro: `A prefix is a power of ten: k (kilo) = 10${SUP(3)}, c (centi) = 10${SUP(-2)}, m (milli) = 10${SUP(-3)}, μ (micro) = 10${SUP(-6)}, n (nano) = 10${SUP(-9)}. So 1 mm = 10${SUP(-3)} m, and the other way round 1 m = 10${SUP(3)} mm.`,
  gen(rng, ctx) {
    if (ctx.n % 5 === 0) {   // (the sorting question once in five: it asks the same thing each time)
      const ks = Object.keys(PREFIX), useP = shuffle(rng, ks).slice(0, 4);
      return {
        key: `match|${useP.join('')}`, kind: 'match',
        prompt: 'Drag each prefix onto its power of ten. One prefix is left over.',
        input: { type: 'sort', cards: shuffle(rng, ks).map((k) => ({ id: k, html: `<b>${k}</b> (${{ k: 'kilo', c: 'centi', m: 'milli', 'μ': 'micro', n: 'nano' }[k]})`, short: k })),
          targets: useP.map((k) => ({ id: 'p' + k, html: `× 10${SUP(PREFIX[k])}` })), solution: Object.fromEntries(useP.map((k) => ['p' + k, k])), tray: 'Prefixes' },
      };
    }
    let pre, base, val;
    // only the everyday ones: cm, mm, km, μm, nm; mg, kg, μg; ms, μs, ns
    do { pre = pick(rng, Object.keys(PREFIX)); base = pick(rng, Object.keys(BASES)); } while (!({ m: 'kcmμn', g: 'kmμ', s: 'mμn' }[base].includes(pre)));
    const toBase = pick(rng, [true, false]), e = toBase ? PREFIX[pre] : -PREFIX[pre];
    val = pick(rng, [int(rng, 12, 98) / 10, int(rng, 120, 950)]);
    const from = toBase ? pre + base : base, to = toBase ? base : pre + base;
    const others = shuffle(rng, [-9, -6, -3, -2, 2, 3, 6, 9].filter((k) => k !== e && k !== -e)).slice(0, 3);
    const cards = shuffle(rng, [e, -e, ...others].map((k) => ({ id: 'e' + k, html: `10${SUP(k)}`, short: `10 to the ${k}` })));
    return {
      key: `conv|${from}|${to}|${val}`, subject: pre + base, kind: 'conv', pre, base, e, toBase, val, from, to,
      prompt: `Fill in the power of ten.`,
      input: { type: 'sort', cards, equation: `${val} ${from} = ${val} × ${slot('A')} ${to}`, targets: [{ id: 'A', html: 'the power of ten' }], solution: { A: 'e' + e }, tray: 'Powers of ten' },
    };
  },
  check(q, a) {
    if (q.kind === 'match') {
      const sol = q.input.solution;
      if (!a || Object.keys(sol).some((t) => !a[t])) return { incomplete: 'Put a prefix on every power of ten first.' };
      const ok = Object.keys(sol).every((t) => a[t] === sol[t]);
      const list = Object.keys(sol).map((t) => `${sol[t]} = 10${SUP(PREFIX[sol[t]])}`).join(', ');
      return { right: ok, reason: (ok ? '' : 'Not all of them. ') + list + '.' };
    }
    if (!a?.A) return { incomplete: 'Drag a power of ten into the box first.' };
    const { pre, base, e, val, from, to, toBase } = q, ok = a.A === 'e' + e;
    const one = `1 ${pre}${base} = 10${SUP(PREFIX[pre])} ${base}, so 1 ${base} = 10${SUP(-PREFIX[pre])} ${pre}${base}`;
    const say = `${one}: ${val} ${from} = ${val} × 10${SUP(e)} ${to}.`;
    if (ok) return { right: true, reason: say };
    const lead = a.A === 'e' + -e ? `Upside down: ${toBase ? `a ${pre}${base} is ${PREFIX[pre] > 0 ? 'bigger' : 'smaller'} than a ${BASES[base]}, so there are ${PREFIX[pre] > 0 ? 'more' : 'fewer'} ${base}` : `a ${BASES[base]} holds ${PREFIX[pre] > 0 ? 'less than one' : 'many'} ${pre}${base}`}. ` : '';
    return { right: false, reason: lead + say };
  },
};

const ofLevel = (k) => Object.keys(CONVERSIONS).filter((id) => CONVERSIONS[id].level === k);
const L2 = {
  id: 'one', title: 'One step',
  intro: `To change units, multiply by a fraction equal to 1, like ${frac('1 m', '100 cm')}. Put the unit you want to get rid of on the <b>bottom</b>, so it cancels; the answer gets the unit on top.`,
  gen: (rng, ctx) => buildQuestion(rng, ofLevel(2), ctx.prevKey || ''), check: checkBuild,
};
const L3 = {
  id: 'two', title: 'Two steps: rates',
  intro: `A rate like ${frac('km', 'h')} needs two fractions: one for the top unit and one for the bottom unit. The hour is on the bottom, so in its fraction the hour goes on top.`,
  gen: (rng, ctx) => buildQuestion(rng, ofLevel(3), ctx.prevKey || ''), check: checkBuild,
};
const L4 = {
  id: 'area', title: 'Areas and volumes',
  intro: `cm${SUP(2)} is cm × cm, so it takes the same fraction twice (three times for cm${SUP(3)}). That is why 1 m${SUP(2)} = 10 000 cm${SUP(2)}, not 100. A milliliter is 1 cm${SUP(3)} = 10${SUP(-6)} m${SUP(3)}.`,
  gen: (rng, ctx) => buildQuestion(rng, ofLevel(4), ctx.prevKey || ''), check: checkBuild,
};

// ------------------------------------------------------------------ level 5: spot the mistake
const L5 = {
  id: 'spot', title: 'Spot the upside-down chain',
  intro: `A fraction set up upside down still equals 1, so nothing looks wrong until you follow the units: they pile up instead of canceling. Check every unit you want to get rid of: one on top, one on the bottom.`,
  gen(rng, ctx) {
    const ids = [...ofLevel(3), ...ofLevel(4).filter((x) => CONVERSIONS[x].ones.length === 2)];
    const id = pick(rng, ids.filter((x) => !String(ctx.prevKey).includes(`|${x}|`))), C = CONVERSIONS[id], p = makeProblem(rng, id);
    const right = C.ones.map(([t, b]) => [t, b]), N = right.length;
    // (both kinds are answered by tapping, input `pick` (engine/pick.js): Seth, 2026-12-19, found dragging a card into a
    // small box beside the fraction unintuitive)
    if (ctx.n % 2 === 0) {
      const bad = int(rng, 0, N - 1), chain = right.map((f, j) => (j === bad ? [f[1], f[0]] : f));
      return { key: `spot|${id}|${p.start}|${bad}`, subject: id, kind: 'spot', p, conv: id, bad, chain,
        prompt: 'One fraction in this chain is upside down. Tap it.',
        input: { type: 'pick', html: `<p class="chainline">${chainHtml(p, chain, { result: false, strike: false, parts: true })}</p>`,
          label: 'The fractions of the chain', answer: String(bad),
          parts: chain.map(([t, b], j) => ({ id: String(j), aria: `fraction ${j + 1} of ${N}: ${qSay(t)} over ${qSay(b)}` })),
          hint: 'Tap the fraction, then Check. Keyboard: Tab to the fractions, Left and Right to move, Space to choose; Enter checks.' } };
    }
    // three chains: one right, one with a fraction upside down, one with a fraction that is not 1
    const flipAt = int(rng, 0, N - 1), flipped = right.map((f, j) => (j === flipAt ? [f[1], f[0]] : f));
    let notOne = null;
    for (const sp of shuffle(rng, C.spares)) for (let j = 0; j < N && !notOne; j++) {
      const [t, b] = right[j];
      if (sameU(sp.u, t.u)) notOne = right.map((f, k) => (k === j ? [sp, b] : f));
      else if (sameU(sp.u, b.u)) notOne = right.map((f, k) => (k === j ? [t, sp] : f));
    }
    const chains = shuffle(rng, [['ok', right], ['flip', flipped], ['one', notOne]]);
    return { key: `pick|${id}|${p.start}|${chains.map((c) => c[0]).join('')}`, subject: id, kind: 'pick', p, conv: id, chains,
      prompt: `Which chain changes ${numHtml(p.start, 3)} ${unitHtml(p.from)} to ${unitHtml(p.to)} correctly? Tap it.`,
      // one line per chain; the whole line is what is tapped
      input: { type: 'pick', rows: true, label: 'The three chains', answer: String(chains.findIndex((c) => c[0] === 'ok')),
        html: chains.map(([, ch], j) => `<div class="part chainline" data-part="${j}">${chainHtml(p, ch, { result: false, strike: false })}</div>`).join(''),
        parts: chains.map(([, ch], j) => ({ id: String(j), aria: `chain ${j + 1} of 3: ${chainSay(p, ch)}` })),
        hint: 'Tap the chain, then Check. Keyboard: Tab to the chains, Up and Down to move, Space to choose; Enter checks.' } };
  },
  check(q, a) {
    const { p } = q, C = CONVERSIONS[q.conv], right = C.ones.map(([t, b]) => [t, b]);
    const say = `Set up right: ${chainHtml(p, right)}.`;
    if (q.kind === 'spot') {
      if (a == null || a === '') return { incomplete: 'Tap the fraction that is upside down first.' };
      const f = q.chain[q.bad];
      const left = q.chain.reduce((u, [t, b]) => mulU(mulU(u, t.u), b.u, -1), p.from);
      const why = `${frac(qHtml(f[0]), qHtml(f[1]))} is upside down: with it the chain ends in ${unitHtml(left)}, not ${unitHtml(p.to)}.`;
      if (String(a) === String(q.bad)) return { right: true, reason: `${why} ${say}` };
      return { right: false, reason: `That fraction is fine: its bottom unit cancels one on top. ${why} ${say}` };
    }
    if (a == null || a === '' || !q.chains[+a]) return { incomplete: 'Tap the chain that is set up right first.' };
    const put = q.chains[+a][0];
    // (the chain that is set up right is marked in place, so the words stay short and the question fits the screen)
    const res = `It gives ${numHtml(p.result, 3)} ${unitHtml(p.to)}.`;
    if (put === 'ok') return { right: true, reason: `Every fraction is 1 and every unit you do not want cancels. ${res}` };
    const lead = put === 'flip' ? 'In that chain a fraction is upside down: a unit piles up instead of canceling. ' : 'In that chain one fraction is not 1: the two amounts are not equal. ';
    return { right: false, reason: `${lead}The one set up right is marked. ${res}` };
  },
};

export default { id: 'units', title: TITLE, levels: [L1, L2, L3, L4, L5] };
