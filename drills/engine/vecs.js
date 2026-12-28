// drills/engine/vecs.js: helpers shared by the vector drills (vecmag, vecadd, vecunit): picking component values that
// make a fair question, the grid picture, and numbers in sentences. No page code here, so the tests run it in Node.
import { int, pick, seeded, dirOf, offAxis } from './rand.js';
import { MINUS } from './math.js';

/** What a vector stands for: its letter, unit and a word. */
export const KINDS = [
  { letter: 'd', unit: 'm', what: 'displacement' },
  { letter: 'F', unit: 'N', what: 'force' },
  { letter: 'v', unit: 'm/s', what: 'velocity' },
];

/** A fair pair of whole-number components: each lo..hi in magnitude, never equal in magnitude, never within `minOff`
 *  degrees of an axis, magnitude at most `maxMag`. */
/** The quadrant for question n: in every two questions one points left and one right, one up and one down, in an order of the
 *  learner's own, so a run of five never points mostly one way (deal, not draw). null (any) without a count. */
export function dealQuad(ctx, tag) {
  if (!Number.isInteger(ctx?.n)) return null;
  const r = seeded(`${ctx.seed ?? ''}|quad|${tag}|${Math.floor(ctx.n / 2)}`), first = 1 + Math.floor(r() * 4);
  return ctx.n % 2 === 0 ? first : (first + 1) % 4 + 1;
}
export function wholeComps(rng, { lo = 2, hi = 6, maxMag = 99, minOff = 10, quad = null } = {}) {
  for (;;) {
    const x = int(rng, lo, hi) * (quad ? (quad === 2 || quad === 3 ? -1 : 1) : pick(rng, [1, -1]));
    const y = int(rng, lo, hi) * (quad ? (quad === 3 || quad === 4 ? -1 : 1) : pick(rng, [1, -1]));
    if (Math.abs(x) === Math.abs(y) || Math.hypot(x, y) > maxMag || offAxis(dirOf(x, y)) <= minOff) continue;
    return [x, y];
  }
}

/** A fair pair of components with one decimal place (tenths), magnitudes lo..hi, the two magnitudes at least 15% apart. */
export function tenthComps(rng, { lo = 1.5, hi = 8.5, maxMag = 99, minOff = 10, quad = null, maxRatio = 99 } = {}) {
  for (;;) {
    const m = () => int(rng, Math.round(lo * 10), Math.round(hi * 10)) / 10;
    const sx = quad ? (quad === 2 || quad === 3 ? -1 : 1) : pick(rng, [1, -1]), sy = quad ? (quad === 3 || quad === 4 ? -1 : 1) : pick(rng, [1, -1]);
    const x = sx * m(), y = sy * m(), ax = Math.abs(x), ay = Math.abs(y);
    if (Math.max(ax, ay) / Math.min(ax, ay) < 1.15 || Math.max(ax, ay) / Math.min(ax, ay) > maxRatio || Math.hypot(x, y) > maxMag || offAxis(dirOf(x, y)) <= minOff) continue;
    if (Number.isInteger(ax) || Number.isInteger(ay)) continue; // keep the tenths honest: 3.0 reads as "3"
    return [x, y];
  }
}

/** A number in a sentence with a real minus sign and `dp` decimals (or as typed: whole numbers stay whole). */
export const n = (x, dp = 0) => (x < 0 ? MINUS : '') + Math.abs(x).toFixed(dp);
/** Significant figures, kept plain (no exponent), with a real minus sign. */
export function sf(x, k = 3) {
  if (x === 0) return '0';
  const dp = Math.max(0, k - 1 - Math.floor(Math.log10(Math.abs(x) * (1 + 1e-12))));
  return n(Number(x.toFixed(dp)), dp);
}
/** A component in tiny label markup: {i:F}{s:x}. */
export const lc = (L, s) => `{i:${L}}{s:${s}}`;
/** The grid and axes picture for the box [-R, R] in both directions. */
export const gridScene = (R = 7, axes = true) => [{ t: 'grid', x0: -R, x1: R, y0: -R, y1: R }, ...(axes ? [{ t: 'axes', len: R - 0.2 }] : [])];
/** The two component legs of a vector from `at` (x leg first, then y from its end), for after an answer. */
export function legs(at, x, y, c = 'ans', labels = {}, R = 7.6) {
  const mid = [at[0] + x, at[1]], tip = [at[0] + x, at[1] + y];
  // the y leg's label goes outside the triangle, unless it would run off the picture (then inside)
  const w = labels.y ? String(labels.y).replace(/\{[a-z]:([^}]*)\}/g, '$1').length * 0.27 + 0.6 : 0;
  const out1 = x > 0 ? mid[0] + w <= R : mid[0] - w >= -R;
  const ys = (x * y > 0 ? -1 : 1) * (out1 ? 1 : -1);
  const out = [
    { t: 'arrow', from: at, to: mid, c, dash: true, w: 2.4, label: labels.x, side: x * y > 0 ? -1 : 1, off: 0.55 },
    { t: 'arrow', from: mid, to: tip, c, dash: true, w: 2.4, label: labels.y, side: ys, off: 0.4, anchor: (x > 0) === out1 ? 'start' : 'end' },
  ];
  if (Math.abs(x) > 0.6 && Math.abs(y) > 0.6) out.push({ t: 'corner', at: mid, u: x > 0 ? 180 : 0, v: y > 0 ? 90 : 270, c });
  return out;
}
/** Is `got` within `tol` (relative) of `want`, sign included? */
export const near = (got, want, tol) => Number.isFinite(got) && Math.abs(got - want) <= tol * Math.abs(want) + 1e-9;
