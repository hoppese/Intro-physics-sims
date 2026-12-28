// drills/proportions/drill.js: Physics 1 concept drill, "Proportional reasoning". One or two quantities change by a
// factor; by what factor does the answer change? Only relations from the course: stopping distance v²/(2a), kinetic
// energy ½mv², free-fall distance ½gt², centripetal acceleration v²/r, Newton's law of gravity (1/r²), the period of
// a pendulum (√L), pressure with depth, area and volume, and a few straight proportions (F_G = mg, p = mv, W = Fd).
// Three levels: one change, direct; inverse, squares and roots; two changes at once.
// Nothing is typed. Half the questions: slide a marker along a factor ladder (1 in the middle, each step right B times
// as much, each step left 1/B as much). The other half: drag the "after" bar to its height beside the "before" bar
// (in quarters of the old bar), whenever the answer fits there; otherwise the ladder.
// No page code here: the tests run it in Node.
import { pick } from '../engine/rand.js';
import { i, frac } from '../engine/math.js';

export const TITLE = 'Streak drill: proportional reasoning';
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/** A positive number as [top, bottom] in lowest terms (small bottoms only), or null. */
export function rat(x) {
  for (let d = 1; d <= 10000; d++) { const n = Math.round(x * d); if (n > 0 && Math.abs(n / d - x) <= 1e-9 * Math.max(1, x)) { const g = gcd(n, d); return [n / g, d / g]; } }
  return null;
}
export const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
/** A factor for display: a whole number or a stacked fraction (never a slash, never ÷). */
export function show(x) { const r = rat(x); return !r ? String(+x.toPrecision(3)) : r[1] === 1 ? String(r[0]) : frac(r[0], r[1]); }
const PART = { 2: 'half', 3: 'one third', 4: 'one quarter', 8: 'one eighth', 9: 'one ninth', 16: 'one sixteenth' };
/** "3 times the speed", "half the speed", "1.5 times the speed", "three quarters of the speed". */
export function change(k, noun) {
  const r = rat(k);
  if (r[1] === 1) return `${r[0] === 2 ? 'twice' : r[0] + ' times'} ${noun}`;
  if (r[0] === 1 && PART[r[1]]) return `${PART[r[1]]} ${noun}`;
  if (r[0] === 3 && r[1] === 2) return `1.5 times ${noun}`;
  if (r[0] === 3 && r[1] === 4) return `three quarters of ${noun}`;
  if (r[0] === 9 && r[1] === 4) return `2.25 times ${noun}`;
  return `${show(k)} times ${noun}`;
}
/** "4 times as far", "one quarter as far", "the same". */
export const asMuch = (x, word) => {
  const r = rat(x);
  if (same(x, 1)) return 'the same';
  if (r && r[1] === 1) return `<b>${r[0]}</b> times as ${word}`;
  if (r && r[0] === 1 && PART[r[1]]) return `<b>${PART[r[1]]}</b> as ${word}`;
  return `<b>${show(x)}</b> times as ${word}`;
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const sup = (p) => (p === 1 ? '' : `<sup>${p}</sup>`);
const POW = { 1: '', 2: 'squared ', 3: 'cubed ' };

// the course's relations, written with stacked fractions
const F_G = `${i('F')}<sub>G</sub>`;
export const EQ = {
  K: `${i('K')} = ${frac(1, 2)}${i('mv')}<sup>2</sup>`,
  Ug: `${i('U')}<sub>g</sub> = ${i('mgh')}`,
  P: `${i('P')} = ${i('P')}<sub>0</sub> + ${i('ρgh')}`,
  FG: `${F_G} = ${i('mg')}`,
  p: `${i('p')} = ${i('mv')}`,
  W: `${i('W')} = ${i('Fd')}`,
  v: `${i('v')} = ${i('at')}`,
  stop: `${i('d')} = ${frac(`${i('v')}<sup>2</sup>`, `2${i('a')}`)}`,
  fall: `${i('d')} = ${frac(1, 2)}${i('gt')}<sup>2</sup>`,
  ac: `${i('a')}<sub>c</sub> = ${frac(`${i('v')}<sup>2</sup>`, i('r'))}`,
  grav: `${F_G} = ${frac(`${i('G')}${i('m')}<sub>1</sub>${i('m')}<sub>2</sub>`, `${i('r')}<sup>2</sup>`)}`,
  pend: `${i('T')} = 2π√<span style="text-decoration:overline">${frac(i('L'), i('g'))}</span>`,
  a: `${i('a')} = ${frac(`${i('F')}<sub>net</sub>`, i('m'))}`,
  area: `${i('A')} = ${i('s')}<sup>2</sup>`,
  vol: `${i('V')} = ${i('s')}<sup>3</sup>`,
};
// One change: p is the power of the changing quantity in the relation. sym: the answer's symbol; qty: what is asked;
// word: "as ___"; vName: what changes; ks: the factors used (ladder questions take whole-number powers of a base only).
const K1 = [2, 3, 4, 1 / 2, 1 / 3, 1 / 4, 3 / 2, 3 / 4];
export const LEVEL1 = [
  { id: 'Km', cmp: ['A', 'B'], p: 1, eq: EQ.K, sym: 'K', vName: 'mass', qty: 'kinetic energy', word: 'big', ks: K1,
    prompt: (k) => `Cart B has ${change(k, 'the mass')} of cart A, and they move at the same speed. By what factor is B's kinetic energy different from A's?` },
  { id: 'Ugh', p: 1, eq: EQ.Ug, sym: 'U', vName: 'height', qty: 'gravitational potential energy', word: 'big', ks: K1,
    prompt: (k) => `A box is moved to a shelf at ${change(k, 'the height')} above the floor (the zero of ${i('U')}<sub>g</sub> is the floor). By what factor does its gravitational potential energy change?` },
  { id: 'depth', p: 1, eq: EQ.P, sym: 'ΔP', vName: 'depth', qty: 'extra pressure from the water', word: 'big', ks: K1,
    prompt: (k) => `A diver goes down to ${change(k, 'her depth')}. By what factor does the extra pressure from the water (the pressure beyond the air's, ${i('ρgh')}) change?` },
  { id: 'FGm', cmp: ['A', 'B'], p: 1, eq: EQ.FG, sym: 'F', vName: 'mass', qty: 'force of gravity', word: 'strong', ks: K1,
    prompt: (k) => `Suitcase B has ${change(k, 'the mass')} of suitcase A. By what factor is the force of gravity on B different from that on A?` },
  { id: 'pv', p: 1, eq: EQ.p, sym: 'p', vName: 'speed', qty: 'momentum', word: 'big', ks: K1,
    prompt: (k) => `A puck slides at ${change(k, 'its old speed')}. By what factor does the magnitude of its momentum change?` },
  { id: 'Wd', p: 1, eq: EQ.W, sym: 'W', vName: 'distance', qty: 'work', word: 'big', ks: K1,
    prompt: (k) => `The same steady push moves a crate ${change(k, 'the distance')}. By what factor does the work done by the push change?` },
  { id: 'vt', p: 1, eq: EQ.v, sym: 'v', vName: 'time', qty: 'speed', word: 'fast', ks: K1,
    prompt: (k) => `A cart starts from rest with a steady acceleration. Its speed is ${i('v')}<sub>1</sub> after some time, and ${i('v')}<sub>2</sub> after ${change(k, 'that time')}: by what factor do you multiply ${i('v')}<sub>1</sub> to get ${i('v')}<sub>2</sub>?` },
];
export const LEVEL2 = [
  { id: 'stopv', p: 2, eq: EQ.stop, sym: 'd', vName: 'speed', qty: 'stopping distance', word: 'far', ks: [2, 3, 1 / 2, 3 / 2, 1 / 3],
    prompt: (k) => `A car brakes with the same acceleration but starts at ${change(k, 'the speed')}. By what factor does its stopping distance change?` },
  { id: 'stopa', p: -1, eq: EQ.stop, sym: 'd', vName: 'braking acceleration', qty: 'stopping distance', word: 'far', ks: [2, 3, 4, 1 / 2, 1 / 3, 1 / 4],
    prompt: (k) => `A car starts braking at the same speed, on a road where its braking acceleration has ${change(k, 'the magnitude')} it had before. By what factor does its stopping distance change?` },
  { id: 'Kv', p: 2, eq: EQ.K, sym: 'K', vName: 'speed', qty: 'kinetic energy', word: 'big', ks: [2, 3, 1 / 2, 3 / 2, 1 / 3],
    prompt: (k) => `A runner's speed changes to ${change(k, 'its old value')}. By what factor does her kinetic energy change?` },
  { id: 'fall', p: 2, eq: EQ.fall, sym: 'd', vName: 'time', qty: 'distance fallen', word: 'far', ks: [2, 3, 1 / 2, 3 / 2, 1 / 3],
    prompt: (k) => `A stone is dropped from rest (air resistance small enough to ignore). It falls ${i('d')}<sub>1</sub> in some time, and ${i('d')}<sub>2</sub> in ${change(k, 'that time')}: by what factor do you multiply ${i('d')}<sub>1</sub> to get ${i('d')}<sub>2</sub>?` },
  { id: 'acv', p: 2, eq: EQ.ac, sym: 'a', vName: 'speed', qty: 'centripetal acceleration', word: 'big', ks: [2, 3, 1 / 2, 3 / 2],
    prompt: (k) => `A car takes the same curve at ${change(k, 'the speed')}. By what factor does the magnitude of its centripetal acceleration change?` },
  { id: 'acr', p: -1, eq: EQ.ac, sym: 'a', vName: 'radius', qty: 'centripetal acceleration', word: 'big', ks: [2, 3, 4, 1 / 2, 1 / 3, 1 / 4],
    prompt: (k) => `A car keeps the same speed on a curve with ${change(k, 'the radius')}. By what factor does the magnitude of its centripetal acceleration change?` },
  { id: 'gravr', p: -2, eq: EQ.grav, sym: 'F', vName: 'distance', qty: 'force of gravity', word: 'strong', ks: [2, 3, 1 / 2, 1 / 3],
    prompt: (k) => `A satellite moves to ${change(k, 'its distance')} from the center of the Earth. By what factor does the Earth's force of gravity on it change?` },
  { id: 'pend', p: 1 / 2, eq: EQ.pend, sym: 'T', vName: 'length', qty: 'period', word: 'long', ks: [4, 9, 16, 1 / 4, 1 / 9, 9 / 4],
    prompt: (k) => `A pendulum's string is changed to ${change(k, 'its length')}. By what factor does its period (the time for one swing back and forth) change?` },
  { id: 'am', p: -1, eq: EQ.a, sym: 'a', vName: 'mass', qty: 'acceleration', word: 'big', ks: [2, 3, 4, 1 / 2, 1 / 3, 1 / 4],
    prompt: (k) => `The same net force acts on a cart loaded to ${change(k, 'the mass')}. By what factor does its acceleration change?` },
  { id: 'area', p: 2, eq: EQ.area, sym: 'A', vName: 'side length', qty: 'area', word: 'big', ks: [2, 3, 4, 1 / 2, 3 / 2],
    prompt: (k) => `A square tile is replaced by one with ${change(k, 'the side length')}. By what factor is its area different?` },
  { id: 'vol', p: 3, eq: EQ.vol, sym: 'V', vName: 'side length', qty: 'volume (and mass, for the same material)', word: 'big', ks: [2, 3, 1 / 2],
    prompt: (k) => `A solid steel cube is replaced by one with ${change(k, 'the side length')}. By what factor is its volume (and so its mass) different?` },
];
// two changes: parts [name, power]; prompt(ks)
export const LEVEL3 = [
  { id: 'stop2', eq: EQ.stop, sym: 'd', qty: 'stopping distance', word: 'far', parts: [['speed', 2], ['braking acceleration', -1]],
    prompt: ([v0, a0]) => `A car starts braking at ${change(v0, 'its old speed')}, on a road where its braking acceleration has ${change(a0, 'the magnitude')}. By what factor does its stopping distance change?` },
  { id: 'ac2', eq: EQ.ac, sym: 'a', qty: 'centripetal acceleration', word: 'big', parts: [['speed', 2], ['radius', -1]],
    prompt: ([v0, r0]) => `A car goes around a curve with ${change(r0, 'the radius')} at ${change(v0, 'the speed')}. By what factor does the magnitude of its centripetal acceleration change?` },
  { id: 'grav2', eq: EQ.grav, sym: 'F', qty: 'force of gravity', word: 'strong', parts: [['mass', 1], ['distance', -2]],
    prompt: ([m0, r0]) => `A moon with ${change(m0, 'the mass')} orbits at ${change(r0, 'the distance')} from the planet's center. By what factor is the planet's force of gravity on it different?` },
  { id: 'K2', cmp: ['A', 'B'], eq: EQ.K, sym: 'K', qty: 'kinetic energy', word: 'big', parts: [['mass', 1], ['speed', 2]],
    prompt: ([m0, v0]) => `Cart B has ${change(m0, 'the mass')} of cart A and moves at ${change(v0, 'the speed')}. By what factor is B's kinetic energy different from A's?` },
  { id: 'a2', eq: EQ.a, sym: 'a', qty: 'acceleration', word: 'big', parts: [['net force', 1], ['mass', -1]],
    prompt: ([f0, m0]) => `A cart is loaded to ${change(m0, 'the mass')} and pushed with ${change(f0, 'the net force')}. By what factor does its acceleration change?` },
  { id: 'box', eq: `${i('V')} = ${i('lwh')}`, sym: 'V', qty: 'volume', word: 'big', parts: [['length', 1], ['width', 1]],
    prompt: ([l0, w0]) => `A box is rebuilt with ${change(l0, 'the length')} and ${change(w0, 'the width')}, the same height. By what factor is its volume different?` },
];

// ------------------------------------------------------------------ the factor ladder
export const LADDER = { 1: 3, 2: 4, 3: 5 };
const WIDE = 12.4;
/** The ladder's step: the smallest B > 1 with every factor k = B^m and the answer = B^j (m, j whole). */
export function ladderBase(ks, ps) {
  const ans = ks.reduce((x, k, n) => x * k ** ps[n], 1);
  for (const B of [2, 3, 4, 3 / 2, 9 / 4, 9, 16]) {
    const ok = (x) => { const e = Math.log(x) / Math.log(B); return Math.abs(e - Math.round(e)) < 1e-9; };
    if (ks.every(ok) && ok(ans)) return B;
  }
  return null;
}
const bigLbl = (x) => { const r = rat(x); return r[1] === 1 ? String(r[0]) : null; };
export function ladderStops(B, J) {
  const dx = WIDE / (2 * J), out = [];
  for (let jj = -J; jj <= J; jj++) out.push({ j: jj, x: (jj + J) * dx, v: B ** jj });
  return out;
}
function ladderScene(B, J) {
  const st = ladderStops(B, J), x1 = st[st.length - 1].x, mid = st[J].x, sc = [];
  sc.push({ t: 'line', from: [-0.4, 0], to: [x1 + 0.4, 0], c: 'track' });
  for (const s of st) {
    sc.push({ t: 'line', from: [s.x, -0.22], to: [s.x, 0.22], c: s.j === 0 ? 'tick one' : 'tick' });
    const r = rat(s.v);
    if (s.j === 0) sc.push({ t: 'label', at: [s.x, -0.85], s: '1', c: 'axt' });
    else if (r[1] === 1) sc.push({ t: 'label', at: [s.x, -0.85], s: bigLbl(s.v), c: 'tickl' });
    else sc.push({ t: 'frac', at: [s.x, -0.95], top: String(r[0]), bot: String(r[1]), c: 'tickl' });
  }
  sc.push({ t: 'label', at: [mid, -1.75], s: 'no change', c: 'small' });
  sc.push({ t: 'label', at: [0, 1.55], s: '← smaller', c: 'small', anchor: 'start' });
  sc.push({ t: 'label', at: [x1, 1.55], s: 'bigger →', c: 'small', anchor: 'end' });
  const a = mid, b = st[J + 1].x, pts = [];
  for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push([a + (b - a) * t, 0.35 + 0.75 * Math.sin(Math.PI * t)]); }
  const rb = rat(B);
  sc.push({ t: 'curve', pts, c: 'hop' }, { t: 'arrow', from: pts[14], to: [b, 0.38], c: 'hop', w: 1.6 }, { t: 'label', at: [(a + b) / 2, 1.5], s: `× ${rb[1] === 1 ? rb[0] : String(+B.toFixed(2))}`, c: 'hopl' });
  return sc;
}

// ------------------------------------------------------------------ the bars: "before" (fixed) and "after" (dragged)
export const BAR = { step: 0.25, max: 4.5, unitH: 1.1 }; // the old bar is 1.1 units tall; the new one moves in quarters
export const barFits = (x) => x >= BAR.step - 1e-9 && x <= 4 + 1e-9 && Math.abs(x / BAR.step - Math.round(x / BAR.step)) < 1e-9;
// cmp ['A', 'B']: the question compares two things (cart A and cart B), not one thing before and after a change
function barScene(qty, cmp) {
  const ky = BAR.unitH, sc = [], x0 = 2.0, x1 = 6.6;
  for (let k = 0; k <= Math.round(BAR.max / BAR.step); k++) {
    const v = k * BAR.step, y = v * ky, whole = Math.abs(v - Math.round(v)) < 1e-9;
    sc.push({ t: 'line', from: [x0, y], to: [x1, y], c: whole ? (v === 1 ? 'gridone' : 'gridw') : 'gridq' });
    if (whole && v > 0) sc.push({ t: 'label', at: [x0 - 0.25, y - 0.12], s: `${v}`, c: 'tickl', anchor: 'end' });
  }
  sc.push({ t: 'line', from: [x0, 0], to: [x0, BAR.max * ky], c: 'axisv' });
  sc.push({ t: 'poly', pts: [[2.6, 0], [3.8, 0], [3.8, ky], [2.6, ky]], c: 'barOld' });
  sc.push({ t: 'label', at: [3.2, -0.5], s: cmp ? cmp[0] : 'before', c: 'coll' }, { t: 'label', at: [5.4, -0.5], s: cmp ? cmp[1] : 'after', c: 'coll' });
  // the quantity's name (wrapped to short lines) and what the thin lines mean, to the right of the bars
  const lines = []; for (const w of qty.split(' ')) { if (lines.length && (lines[lines.length - 1] + ' ' + w).length <= 16) lines[lines.length - 1] += ' ' + w; else lines.push(w); }
  [...lines, '', 'thin lines: quarters', cmp ? `of bar ${cmp[0]}` : 'of the bar before'].forEach((t, n) => { if (t) sc.push({ t: 'label', at: [7.0, 4.4 - n * 0.6], s: t, c: n < lines.length ? 'coll' : 'small', anchor: 'start' }); });
  return sc;
}

// ------------------------------------------------------------------ explanations
const sym2 = (s) => `${frac(`${i(s)}<sub>new</sub>`, `${i(s)}<sub>old</sub>`)}`;
const kpow = (k, p) => {
  const r = rat(k), base = r[1] === 1 ? String(r[0]) : Math.abs(p) === 1 ? frac(r[0], r[1]) : `(${frac(r[0], r[1])})`;
  if (p === 1 / 2) return `√${r[1] === 1 ? r[0] : `(${frac(r[0], r[1])})`}`;
  return base + sup(Math.abs(p));
};
function explain1(rel, k, ans) {
  const p = rel.p, a = Math.abs(p);
  const where = p === 1 / 2 ? `the period goes with the square root of ${rel.vName} in ${rel.eq}` : `${rel.vName} is ${POW[a] || ''}${p > 0 ? 'on top' : 'on the bottom'} in ${rel.eq}`;
  const math = p > 0 ? kpow(k, p) : frac(1, kpow(k, -p));
  return `${cap(change(k, 'the ' + rel.vName))}, and ${where}.<br><span class="ratio">${sym2(rel.sym)} = ${math} = ${show(ans)}</span>: the ${rel.qty} is ${asMuch(ans, rel.word)}.`;
}
function explain3(rel, ks, ans) {
  const words = rel.parts.map(([name, p], n) => `${change(ks[n], 'the ' + name)} (${POW[Math.abs(p)]}${p > 0 ? 'on top' : 'on the bottom'})`);
  const top = rel.parts.map(([, p], n) => (p > 0 ? kpow(ks[n], p) : null)).filter(Boolean);
  const bot = rel.parts.map(([, p], n) => (p < 0 ? kpow(ks[n], -p) : null)).filter(Boolean);
  const math = bot.length ? frac(top.join(' × ') || 1, bot.join(' × ')) : top.join(' × ');
  return `${cap(words.join(' and '))}, in ${rel.eq}.<br><span class="ratio">${sym2(rel.sym)} = ${math} = ${show(ans)}</span>: the ${rel.qty} is ${asMuch(ans, rel.word)}.`;
}

// ------------------------------------------------------------------ building questions
/** One question from a relation and its factors: a ladder or a bar (want: 'bar' when it fits). */
function makeQ(level, rel, ks, ps, kind, why) {
  const ans = ks.reduce((x, k, n) => x * k ** ps[n], 1);
  const base = { key: `${rel.id}|${ks.map((k) => rat(k).join('/')).join(',')}|${kind}`, id: rel.id, level, kind, ks, ps, ans, why,
    prompt: `${rel.prompt(ks.length === 1 ? ks[0] : ks)} <span class="hint">(${rel.eq})</span>`, right: `The ${rel.qty} is ${asMuch(ans, rel.word)}.` };
  if (kind === 'bar') {
    return { ...base, view: [0.6, -1.0, 12.4, BAR.max * BAR.unitH + 0.6], scene: barScene(cap(rel.qty), rel.cmp), want: { n: ans },
      input: { type: 'bars', bars: [{ id: 'n', x: 5.4, w: 1.2, name: rel.cmp ? `${rel.cmp[1]}'s ${rel.qty}` : `The ${rel.qty} after`, start: 1 }], lo: BAR.step, hi: BAR.max, step: BAR.step, ky: BAR.unitH, oy: 0, unit: rel.cmp ? ` times bar ${rel.cmp[0]}` : ' times the bar before', show: false,
        aria: rel.cmp ? `Bar ${rel.cmp[1]}` : 'The bar after', hint: rel.cmp ? `Drag bar ${rel.cmp[1]} to its height. Each thin line is a quarter of bar ${rel.cmp[0]}.` : `Drag the “after” bar to its height. Each thin line is a quarter of the “before” bar.` } };
  }
  const B = ladderBase(ks, ps), J = LADDER[level], st = ladderStops(B, J);
  return { ...base, B, J, view: [-0.9, -2.3, WIDE + 0.9, 2.1], scene: ladderScene(B, J),
    input: { type: 'track', start: J, stops: st.map((s) => ({ at: [s.x, 0], v: s.v, say: `The ${rel.qty} is ${asMuch(s.v, rel.word)}` })), aria: 'Factor marker',
      idle: rel.cmp ? `Slide the marker to ${rel.cmp[1]}'s ${rel.qty}, compared with ${rel.cmp[0]}'s.` : `Slide the marker to the new ${rel.qty}, compared with the old.`, hint: `Each step to the right multiplies by ${+B.toFixed(2)}; each step to the left divides by ${+B.toFixed(2)}.` } };
}
function onLadder(level, ks, ps) {
  const B = ladderBase(ks, ps); if (!B) return false;
  const ans = ks.reduce((x, k, n) => x * k ** ps[n], 1), e = Math.round(Math.log(ans) / Math.log(B));
  return e !== 0 && Math.abs(e) <= LADDER[level] && ks.every((k) => Math.abs(Math.round(Math.log(k) / Math.log(B))) <= LADDER[level]);
}
function gen12(level, rels) {
  return (rng, ctx) => {
    const want = ctx.n % 2 === 0 ? 'slide' : 'bar';
    for (let t = 0; t < 400; t++) {
      const rel = pick(rng, rels), k = pick(rng, rel.ks), ans = k ** rel.p;
      if (same(ans, 1)) continue;
      const kind = want === 'bar' && barFits(ans) ? 'bar' : (want === 'slide' || t > 200) && onLadder(level, [k], [rel.p]) ? 'slide' : null;
      if (!kind) continue;
      const q = makeQ(level, rel, [k], [rel.p], kind, explain1(rel, k, ans));
      if (q.key === ctx.prevKey) continue;
      return q;
    }
    throw new Error('no question found');
  };
}
function gen3(rng, ctx) {
  const want = ctx.n % 2 === 0 ? 'slide' : 'bar';
  const KS = [2, 3, 4, 1 / 2, 1 / 3, 1 / 4, 3 / 2, 9];
  for (let t = 0; t < 2000; t++) {
    const rel = pick(rng, LEVEL3), ps = rel.parts.map(([, p]) => p), ks = ps.map(() => pick(rng, KS));
    const ans = ks.reduce((x, k, n) => x * k ** ps[n], 1);
    if (same(ans, 1) || same(ks[0], ks[1]) && rel.id !== 'box') continue;
    // each change must matter: the answer is not what either change gives alone
    if (ks.some((k, n) => same(ans, k ** ps[n]))) continue;
    const kind = want === 'bar' && barFits(ans) ? 'bar' : (want === 'slide' || t > 1000) && onLadder(3, ks, ps) ? 'slide' : null;
    if (!kind) continue;
    const q = makeQ(3, rel, ks, ps, kind, explain3(rel, ks, ans));
    if (q.key === ctx.prevKey) continue;
    return q;
  }
  throw new Error('no question found');
}

/** The classic wrong answers, with their first words. */
export function lead(q, got) {
  if (same(got, 1)) return 'It does change. ';
  if (same(got, 1 / q.ans)) return 'That one is upside down. ';
  if (q.ks.length === 1) {
    const k = q.ks[0], p = q.ps[0];
    if (p === 1 / 2 && same(got, k)) return 'The period goes with the square root of the length, not the length itself. ';
    if (p === 1 / 2 && same(got, k * k)) return 'Take the square root of the change, not the square. ';
    if (Math.abs(p) !== 1 && (same(got, k) || same(got, 1 / k))) return 'Remember the power. ';
    return '';
  }
  // two changes: only one of them counted, or one put on the wrong side
  const [a, b] = q.ks, [pa, pb] = q.ps;
  if (same(got, a ** pa) || same(got, b ** pb)) return 'Both changes count: multiply their factors. ';
  if (same(got, a ** -pa * b ** pb) || same(got, a ** pa * b ** -pb)) return 'Check which quantity is on the bottom. ';
  if (same(got, a ** Math.sign(pa) * b ** Math.sign(pb))) return 'Remember the power. ';
  return '';
}
export function check(q, a) {
  let got;
  if (q.kind === 'bar') { if (!a) return { incomplete: 'Drag the second bar to its height first.' }; got = a.n; }
  else { if (a == null) return { incomplete: 'Slide the marker to your answer first.' }; got = a; }
  const right = same(got, q.ans);
  let after;
  if (q.kind === 'bar') {
    const y = q.ans * BAR.unitH;
    const r = rat(q.ans);
    after = [{ t: 'poly', pts: [[4.75, 0], [6.05, 0], [6.05, y], [4.75, y]], c: 'barAns' }, r[1] === 1 ? { t: 'label', at: [5.4, y + 0.3], s: `× ${r[0]}`, c: 'ans' } : { t: 'frac', at: [5.4, y + 0.55], top: String(r[0]), bot: String(r[1]), c: 'ans' }];
  } else {
    const at = ladderStops(q.B, q.J).find((s) => same(s.v, q.ans)).x;
    after = [{ t: 'line', from: [at, -0.3], to: [at, 0.95], c: 'ans thick' }, { t: 'circle', at: [at, 0], r: 0.24, c: 'dot ans' }];
  }
  if (right) return { right, reason: q.why.split('<br>')[1], after };
  return { right, reason: lead(q, got) + q.why, after, reveal: after };
}

const L1 = { id: 'one', title: 'One change, direct', intro: `In these relations the changing quantity is on top, to the first power: the answer changes by the same factor. Constants never matter. Sometimes you slide the marker on the factor ladder, sometimes you drag a bar.`, gen: gen12(1, LEVEL1), check };
const L2 = { id: 'powers', title: 'Inverse, squares and roots', intro: `If the quantity is <b>squared</b>, square the factor; if it is <b>on the bottom</b>, take 1 divided by the factor; under a <b>square root</b>, take the square root. Twice the speed: 4 times the stopping distance.`, gen: gen12(2, LEVEL2), check };
const L3 = { id: 'two', title: 'Two changes at once', intro: `Work out the factor from each change, then multiply them (a quantity on the bottom gives 1 divided by its factor). `, gen: gen3, check };

export default { id: 'proportions', title: TITLE, levels: [L1, L2, L3] };
