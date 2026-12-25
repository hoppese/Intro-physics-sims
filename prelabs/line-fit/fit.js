// prelabs/line-fit/fit.js: the page's arithmetic, with nothing on the screen (tested in test/line-fit.test.mjs).
// Tidy axis ticks, the ranges of the two sliders, reading a typed number, and putting units together (the slope's
// unit is the vertical unit over the horizontal one). Nothing here finds the best line: there is deliberately no
// least-squares fit anywhere on the page.

/** The smallest of 1, 2, 5 × 10ⁿ that is at least v (v > 0). */
export function nice125(v) {
  if (!(v > 0) || !isFinite(v)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const f of [1, 2, 5, 10]) if (f * p >= v * (1 - 1e-9)) return f * p;
  return 10 * p;
}
/** Move k places along …, 0.1, 0.2, 0.5, 1, 2, 5, … from a value already on it (k < 0 is smaller). */
export function shift125(v, k) {
  const e = Math.floor(Math.log10(v) + 1e-9), f = Math.round(v / 10 ** e);
  let i = 3 * e + [1, 2, 5].indexOf(f === 10 ? 1 : f) + (f === 10 ? 3 : 0) + k;
  const ee = Math.floor(i / 3), m = [1, 2, 5][((i % 3) + 3) % 3];
  return clean(m * 10 ** ee);
}
/** Round away floating-point dust (0.30000000000000004 → 0.3). */
export const clean = (v) => (v === 0 ? 0 : +v.toPrecision(12));
/** Decimal places needed to show multiples of a step (0.05 → 2, 10 → 0). */
export const decimalsFor = (step) => Math.max(0, -Math.floor(Math.log10(step) + 1e-9));

/** Ticks for an axis from lo to hi: about `target` intervals, each 1, 2 or 5 × 10ⁿ; the ends move out to ticks. */
export function niceTicks(lo, hi, target = 5) {
  if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 10; }
  if (hi < lo) [lo, hi] = [hi, lo];
  if (hi === lo) { const d = lo === 0 ? 1 : Math.abs(lo) / 2; lo -= d; hi += d; }
  const step = nice125((hi - lo) / target);
  const a = clean(Math.floor(lo / step + 1e-9) * step), z = clean(Math.ceil(hi / step - 1e-9) * step);
  const ticks = [];
  for (let i = 0; a + i * step <= z + step * 1e-6; i++) ticks.push(clean(a + i * step));
  return { lo: a, hi: z, step, ticks };
}

/** An axis for these values: a little room at each end, and zero included unless the data sit far from it
    (further than twice their own spread), so that the intercept can be seen whenever that makes sense. */
export function axisFor(values, target = 5) {
  if (!values.length) return niceTicks(0, 10, target);
  let lo = Math.min(...values), hi = Math.max(...values);
  const span = hi - lo || Math.abs(hi) || 1;
  if (lo > 0 && lo <= 2 * span) lo = 0;
  if (hi < 0 && -hi <= 2 * span) hi = 0;
  const pad = 0.04 * (hi - lo || span);
  return niceTicks(lo === 0 ? 0 : lo - pad, hi === 0 ? 0 : hi + pad, target);
}

/** Read what a student typed in a number box: "-2.5", "−2.5", "+3", ".5", "1e-3", "2,5". Anything else is null. */
export function parseNumber(text) {
  let s = String(text ?? '').trim().replace(/[−–—]/g, '-').replace(/\s+/g, '');
  if (!s.includes('.') && /^[+-]?\d*,\d+$/.test(s)) s = s.replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null;
  const v = Number(s);
  return isFinite(v) ? v : null;
}

/** The sum of the squared residuals (each y minus the line's prediction). */
export const sumSquares = (pts, m, b) => pts.reduce((s, [x, y]) => s + (y - (m * x + b)) ** 2, 0);

/** Snap a range outward to multiples of step. */
const snap = (lo, hi, step) => ({ lo: clean(Math.floor(lo / step + 1e-9) * step), hi: clean(Math.ceil(hi / step - 1e-9) * step) });
/** The slider step and the − / + step for a range: 1, 2 or 5 × 10ⁿ, a few hundred of them across. */
export const stepFor = (lo, hi) => 10 ** Math.floor(Math.log10((hi - lo) / 400));
/** A tidy step for a range's ends: about a tenth of it. */
const endStep = (lo, hi) => nice125((hi - lo) / 10);

/** The sliders' ranges, from the data alone. The slope's scale is the data's rise over their run (the vertical spread
    over the horizontal spread, not a fit); the range runs well past it on the side the points go, and a little the
    other way past zero. The intercept's range covers where lines through the middle of the data cross zero for the
    slopes up to one and a half times that scale, with room above and below. Zero is always inside both. */
export function sliderRanges(pts) {
  let mlo, mhi, blo, bhi;
  if (pts.length < 2) { mlo = -2; mhi = 10; blo = -10; bhi = 10; }
  else {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const xmean = xs.reduce((s, v) => s + v, 0) / xs.length, ymean = ys.reduce((s, v) => s + v, 0) / ys.length;
    const xspan = Math.max(...xs) - Math.min(...xs), yspan = Math.max(...ys) - Math.min(...ys);
    const ysize = yspan || Math.max(...ys.map(Math.abs)) || 1, xsize = xspan || Math.max(...xs.map(Math.abs)) || 1;
    const s0 = ysize / xsize;
    let rise = 0; for (let i = 0; i < xs.length; i++) rise += (xs[i] - xmean) * (ys[i] - ymean);
    const up = rise >= 0, S = 3 * s0;
    [mlo, mhi] = up ? [-0.2 * S, S] : [-S, 0.2 * S];
    const ma = 0, mb = (up ? 1.5 : -1.5) * s0;                   // slopes from 0 to 1.5 times the scale, that way
    const c1 = ymean - ma * xmean, c2 = ymean - mb * xmean;
    blo = Math.min(c1, c2, 0) - 0.5 * ysize; bhi = Math.max(c1, c2, 0) + 0.5 * ysize;
  }
  const m = snap(mlo, mhi, endStep(mlo, mhi)), b = snap(blo, bhi, endStep(blo, bhi));
  return { m: { ...m, step: stepFor(m.lo, m.hi) }, b: { ...b, step: stepFor(b.lo, b.hi) } };
}
/** Stretch a range so that it holds v (a value the student typed), with a little room, at tidy ends. */
export function widen(r, v) {
  if (!isFinite(v) || (v >= r.lo && v <= r.hi)) return r;
  const lo = Math.min(r.lo, v), hi = Math.max(r.hi, v), pad = 0.1 * (hi - lo);
  const s = snap(v < r.lo ? lo - pad : lo, v > r.hi ? hi + pad : hi, endStep(lo, hi));
  return { ...s, step: stepFor(s.lo, s.hi) };
}

// ------------------------------------------------------------------ units
const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
const UNSUP = Object.fromEntries(Object.entries(SUP).map(([k, v]) => [v, k]));
const sup = (n) => String(n).split('').map((c) => SUP[c]).join('');
/** A unit as typed, tidied: "s^2" → "s²", "m^-1" → "m⁻¹", spaces trimmed. */
export const tidyUnit = (u) => String(u ?? '').trim().replace(/\s*\^\s*([-−]?\d+)/g, (_, n) => sup(n.replace('−', '-')));
/** Read a unit into its factors, [[base, power], …], or null if it is not a plain product of units and powers
    (then it is used as it stands). "kg·m/s²" → [[kg, 1], [m, 1], [s, -2]]. */
export function parseUnit(u) {
  const t = tidyUnit(u);
  if (!t) return [];
  const parts = t.split('/'), out = [];
  for (let i = 0; i < parts.length; i++) {
    const toks = parts[i].split(/[\s·⋅*×.]+/).filter(Boolean);
    if (!toks.length) return null;
    for (const tok of toks) {
      if (tok === '1' && i === 0) continue;
      const m = /^([A-Za-zµμΩÅ°%]+)([⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)?$/u.exec(tok);
      if (!m) return null;
      const p = m[2] ? +m[2].split('').map((c) => UNSUP[c]).join('') : 1;
      out.push([m[1], i === 0 ? p : -p]);
    }
  }
  return out;
}
function combine(factors) {
  const order = [], pow = new Map();
  for (const [b, p] of factors) { if (!pow.has(b)) order.push(b); pow.set(b, (pow.get(b) || 0) + p); }
  const show = (b, p) => (p === 1 ? b : b + sup(p));
  return { num: order.filter((b) => pow.get(b) > 0).map((b) => show(b, pow.get(b))).join('·'), den: order.filter((b) => pow.get(b) < 0).map((b) => show(b, -pow.get(b))).join('·') };
}
/** The unit of top over bottom, as {num, den}: "s²" over "m" → {num: 's²', den: 'm'}; equal units cancel. */
export function unitRatio(top, bottom) {
  const a = parseUnit(top), b = parseUnit(bottom);
  if (a && b) return combine([...a, ...b.map(([x, p]) => [x, -p])]);
  const n = tidyUnit(top), d = tidyUnit(bottom);
  return n === d ? { num: '', den: '' } : { num: n, den: d };
}
/** A unit to a power, as {num, den}: "s²" squared → {num: 's⁴', den: ''}. */
export function unitPower(u, k) {
  const a = parseUnit(u);
  if (a) return combine(a.map(([x, p]) => [x, p * k]));
  const t = tidyUnit(u);
  return { num: t ? `(${t})${sup(k)}` : '', den: '' };
}
/** A {num, den} unit in words, for the spreadsheet and screen readers: "s² per m", "per s", "s⁴" or "". */
export const unitWords = ({ num, den }) => (den ? (num ? `${num} per ${den}` : `per ${den}`) : num);
