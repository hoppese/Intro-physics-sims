// drills/calculus/drill.js: "Derivatives and antiderivatives", optional practice for the calculus students (Seth,
// 2026-12-23). Nothing graded in Physics 1 or 2 needs it. Seven levels, each complete on its own, so any of them can be
// offered alone (?levels=power,trig): power, trig, exp, antipower, antitrig, log, graphs.
//
// Each level takes its kinds of question in turn, and each kind deals its subjects over its own count (nothing repeats
// until all have come up):
//   tiles    build the answer: a number tile and a function tile into v_x = [ ][ ]
//   rows     one tile for each term (or each function)
//   slip     four finished lines, one of them wrong: tap it
//   tangent  work out the slope, then draw the tangent line with that slope on the graph
//   track    slide along x(t), a tangent line riding along, to where the velocity is zero or greatest
//   family   sort functions by "is this an antiderivative?" (this is where + C is practiced)
//   start    v_x and the starting position give x(t): the constant is the start
//   pick / sketch (level 7)  choose, or draw, the graph of the derivative or an antiderivative
//
// No page code here. The algebra is a small exact one (terms: a fraction, symbols, a power of the variable, and at most
// one sin, cos, exp or ln), and every built answer is judged by its VALUE, so tiles in the other order are right too.
// The tests compare every stated answer with a numeric derivative or integral.
import { dealer, int, pick, shuffle, seeded } from '../engine/rand.js';
import { frac, MINUS } from '../engine/math.js';

export const TITLE = 'Derivatives and antiderivatives';

// ================================================================== the algebra
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const R = (p, q = 1) => { if (q < 0) { p = -p; q = -q; } const g = gcd(p, q); return [p / g, q / g]; };
const rmul = (a, b) => R(a[0] * b[0], a[1] * b[1]);
const ymul = (a, b, s = 1) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) { o[k] = (o[k] || 0) + s * v; if (!o[k]) delete o[k]; } return o; };
/** A term: n (a whole number or [p, q]) times symbols y ({ A: 1, tau: -1 }) times variable^p times g ({ f, k: { n, y } }: f(k·variable)). */
export const T = (n, o = {}) => ({ n: Array.isArray(n) ? R(...n) : R(n), y: o.y || {}, p: o.p || 0, g: o.g || null });
const K = (n, y = {}) => ({ n: Array.isArray(n) ? R(...n) : R(n), y });
const kInv = (k) => ({ n: R(k.n[1], k.n[0]), y: ymul({}, k.y, -1) });
const scale = (t, k) => ({ ...t, n: rmul(t.n, k.n), y: ymul(t.y, k.y) });
const neg = (t) => ({ ...t, n: [-t.n[0], t.n[1]] });
const pow = (c, p) => T(c, { p });
const fn = (f, c, k) => T(c, { g: { f, k: typeof k === 'number' || Array.isArray(k) ? K(k) : k } });
const mul = (a, b) => (a.g && b.g ? null : { n: rmul(a.n, b.n), y: ymul(a.y, b.y), p: a.p + b.p, g: a.g || b.g });

/** The derivative of a term, or null when it is zero. */
export function D(t) {
  if (!t.g) return t.p ? { ...t, n: rmul(t.n, [t.p, 1]), p: t.p - 1 } : null;
  const { f, k } = t.g;
  if (t.p) throw new Error('calculus: no product rule here');
  if (f === 'ln') return { n: t.n, y: t.y, p: -1, g: null };
  const u = scale(t, k);
  return f === 'exp' ? u : f === 'sin' ? { ...u, g: { f: 'cos', k } } : { ...neg(u), g: { f: 'sin', k } };
}
/** An antiderivative of a term (constant 0). */
export function I(t) {
  if (!t.g) return t.p === -1 ? { n: t.n, y: t.y, p: 0, g: { f: 'ln', k: K(1) } } : { ...t, n: rmul(t.n, [1, t.p + 1]), p: t.p + 1 };
  const { f, k } = t.g;
  if (t.p || f === 'ln') throw new Error('calculus: no antiderivative for this one');
  const u = scale(t, kInv(k));
  return f === 'exp' ? u : f === 'sin' ? { ...neg(u), g: { f: 'cos', k } } : { ...u, g: { f: 'sin', k } };
}
const OP = { D, I };

/** Values for the symbols, used only to compare expressions (nothing nice, so nothing agrees by accident). */
export const VAL = { A: 2.37, w: 1.71, tau: 0.83, v0: 3.19, N0: 4.43, k: 0.57 };
const symv = (y, o) => Object.entries(y).reduce((a, [s, p]) => a * o[s] ** p, 1);
export function ev(t, x, o = VAL) {
  if (t == null) return 0;
  let r = (t.n[0] / t.n[1]) * symv(t.y, o) * (t.p ? x ** t.p : 1);
  if (t.g) { const u = (t.g.k.n[0] / t.g.k.n[1]) * symv(t.g.k.y, o) * x; r *= t.g.f === 'ln' ? Math.log(u) : Math[t.g.f](u); }
  return r;
}
export const evSum = (ts, x, o = VAL) => ts.reduce((a, t) => a + ev(t, x, o), 0);
const PTS = [0.31, 0.74, 1.13, 1.69];
/** Do two sums of terms have the same value everywhere? */
export const same = (a, b) => PTS.every((x) => { const p = evSum(a, x), q = evSum(b, x); return Math.abs(p - q) <= 1e-9 * Math.max(1, Math.abs(p), Math.abs(q)); });
const eq1 = (a, b) => !!a && !!b && same([a], [b]);

// ------------------------------------------------------------------ writing it out
const it = (s) => `<i>${s}</i>`;
const SYM = { A: [it('A'), 'A'], w: [it('ω'), 'omega'], tau: [it('τ'), 'tau'], v0: [`${it('v')}<sub>0</sub>`, 'v zero'], N0: [`${it('N')}<sub>0</sub>`, 'N zero'], k: [it('k'), 'k'] };
const ORDER = ['w', 'k', 'A', 'v0', 'N0', 'tau'];
const syms = (y, sign, j) => ORDER.filter((s) => (y[s] || 0) * sign > 0).map((s) => { const p = Math.abs(y[s]); return SYM[s][j] + (p > 1 ? (j ? ` to the ${p}` : `<sup>${p}</sup>`) : ''); }).join(j ? ' ' : '');
const vpow = (x, p) => (p ? it(x) + (p !== 1 ? `<sup>${p}</sup>` : '') : '');
const vsay = (x, p) => (p ? x + (p === 1 ? '' : p === 2 ? ' squared' : p === 3 ? ' cubed' : ` to the ${p}`) : '');
function argHtml(k, x) {
  const a = Math.abs(k.n[0]), top = (a !== 1 ? a : '') + syms(k.y, 1, 0) + it(x), bot = (k.n[1] !== 1 ? k.n[1] : '') + syms(k.y, -1, 0);
  return (k.n[0] < 0 ? MINUS : '') + top + (bot ? `/${bot}` : '');   // the one place a slash is used: inside an exponent, as in print
}
const argSay = (k, x) => [k.n[0] < 0 ? 'minus' : '', Math.abs(k.n[0]) !== 1 ? Math.abs(k.n[0]) : '', syms(k.y, 1, 1), x, k.n[1] !== 1 || syms(k.y, -1, 1) ? `divided by ${k.n[1] !== 1 ? k.n[1] : ''} ${syms(k.y, -1, 1)}` : ''].filter(Boolean).join(' ').trim();
const plainArg = (k) => k.n[0] === 1 && k.n[1] === 1 && !Object.keys(k.y).length;
function gHtml(g, x) {
  if (g.f === 'exp') return `${it('e')}<sup>${argHtml(g.k, x)}</sup>`;
  if (g.f === 'ln') return plainArg(g.k) ? `ln&thinsp;${it(x)}` : `ln(${argHtml(g.k, x)})`;
  return `${g.f}(${argHtml(g.k, x)})`;
}
const gSay = (g, x) => (g.f === 'exp' ? `e to the ${argSay(g.k, x)}` : g.f === 'ln' ? `natural log of ${argSay(g.k, x)}` : `${g.f === 'sin' ? 'sine' : 'cosine'} of ${argSay(g.k, x)}`);
/** A term without its sign. */
function absHtml(t, x) {
  const n = Math.abs(t.n[0]), below = (t.n[1] !== 1 ? String(t.n[1]) : '') + syms(t.y, -1, 0) + (t.p < 0 ? vpow(x, -t.p) : '');
  const above = syms(t.y, 1, 0), bare = !above && !(t.p > 0) && !t.g, word = t.g && t.g.f !== 'exp' && (n !== 1 || above || below);
  const after = (t.p > 0 ? vpow(x, t.p) : '') + (t.g ? (word ? '&thinsp;' : '') + gHtml(t.g, x) : '');   // 12 sin(3t): a thin space before the word
  if (below) return frac((n !== 1 || !above ? n : '') + above, below) + after;
  return (n !== 1 || bare ? n : '') + above + after;
}
export const html = (t, x = 't') => (t == null ? '0' : (t.n[0] < 0 ? MINUS : '') + absHtml(t, x));
export function say(t, x = 't') {
  if (t == null) return 'zero';
  const n = Math.abs(t.n[0]), above = syms(t.y, 1, 1), after = [t.p > 0 ? vsay(x, t.p) : '', t.g ? gSay(t.g, x) : ''].filter(Boolean).join(' ');
  const below = [t.n[1] !== 1 ? t.n[1] : '', syms(t.y, -1, 1), t.p < 0 ? vsay(x, -t.p) : ''].filter(Boolean).join(' ');
  const top = [n !== 1 || (!above && (below || !after)) ? n : '', above].filter((s) => s !== '').join(' ');
  return [t.n[0] < 0 ? 'minus' : '', top, below ? `divided by ${below}` : '', after ? (below ? `, times ${after}` : after) : ''].filter((s) => s !== '').join(' ').replace(' ,', ',');
}
export const sum = (ts, x = 't') => (ts.length ? ts.map((t, k) => (k ? (t.n[0] < 0 ? ` ${MINUS} ` : ' + ') + absHtml(t, x) : html(t, x))).join('') : '0');
const saySum = (ts, x) => ts.map((t, k) => (k && t.n[0] > 0 ? 'plus ' : '') + say(t, x)).join(' ');
const nw = (s) => `<span class="nw">${s}</span>`;
const dd = (top, x) => frac(`${it('d')}${top}`, `${it('d')}${it(x)}`);
const deriv = (ts, x) => `${dd('', x)}(${sum(ts, x)})`;
const integ = (ts, x) => `<span class="int">∫</span>${ts.length > 1 ? `(${sum(ts, x)})` : sum(ts, x)}&thinsp;${it('d')}${it(x)}`;
const opHtml = (op, ts, x) => (op === 'D' ? deriv(ts, x) : integ(ts, x));
const opSay = (op, ts, x) => (op === 'D' ? `the derivative of ${saySum(ts, x)}` : `the antiderivative of ${saySum(ts, x)}`);
const big = (s) => `<span class="cfn">${s}</span>`;

// ------------------------------------------------------------------ the usual slips, each with its reason
// the constant inside, on its own: 3, ω, 1/τ
const knHtml = (k) => { const b = (k.n[1] !== 1 ? k.n[1] : '') + syms(k.y, -1, 0), a = (Math.abs(k.n[0]) !== 1 ? Math.abs(k.n[0]) : '') + syms(k.y, 1, 0); return (k.n[0] < 0 ? MINUS : '') + (b ? frac(a || 1, b) : a || 1); };
const inside = (t, x) => argHtml(t.g.k, x);
/** Wrong derivatives (or antiderivatives) of a term, [{ e: term or null, why }], most tempting first. */
export function slips(op, t, x = 't') {
  const out = [], add = (e, why) => { if (!eq1(e, OP[op](t)) && !(e == null && OP[op](t) == null) && !out.some((o) => (o.e == null && e == null) || eq1(o.e, e))) out.push({ e, why }); };
  const right = OP[op](t), { p, g } = t;
  if (op === 'D') {
    if (!g && p === 0) { add(t, 'A constant does not change, so its derivative is 0.'); add({ ...t, p: 1 }, 'That is the antiderivative. A constant does not change, so its derivative is 0.'); }
    else if (!g && p === 1) { add(t, `The power of ${it(x)} drops from 1 to 0, so no ${it(x)} is left: a straight line has the same slope everywhere.`); add(null, `Only a constant alone has derivative 0. A straight line has a slope, and this one's slope is ${html(right, x)}.`); }
    else if (!g && p > 1) {
      add({ ...t, p: p - 1 }, `The old power, ${p}, has to come down in front and multiply.`);
      add({ ...right, p }, 'The power has to drop by 1.');
      add({ n: R(t.n[0] + p * t.n[1], t.n[1]), y: t.y, p: p - 1, g: null }, `The power that comes down multiplies the number in front; it is not added to it.`);
      add(I(t), 'That is the antiderivative: for a derivative the power goes down, not up.');
    } else if (!g && p === -1) { add(neg(right), `The power is −1, and it comes down with its sign: the graph of ${html(t, x)} falls, so its slope is negative.`); add(I(t), 'ln is the antiderivative. For the derivative, use the power −1.'); }
    else if (!g) { add(neg(right), 'The power is negative, and it comes down with its sign.'); }
    else if (g.f === 'ln') {
      if (!plainArg(g.k)) add(scale(right, g.k), `The ${knHtml(g.k)} inside cancels: ln(${inside(t, x)}) = ln&thinsp;${knHtml(g.k)} + ln&thinsp;${it(x)}, and ln&thinsp;${knHtml(g.k)} is a constant.`);
      add({ ...right, p: -2 }, `The derivative of ln&thinsp;${it(x)} is 1 divided by ${it(x)}, not by ${it(x)}<sup>2</sup>.`);
      add({ ...right, p: 1 }, `The slope of ln&thinsp;${it(x)} gets smaller as ${it(x)} grows: ${it(x)} belongs underneath.`);
    } else if (g.f === 'exp') {
      add(t, `The exponent is ${inside(t, x)}, not just ${it(x)}: its ${knHtml(g.k)} comes out in front.`);
      add(neg(right), 'Check the sign: the constant comes down from the exponent with its own sign.');
      if (!Object.keys(g.k.y).length && g.k.n[1] === 1 && g.k.n[0] !== 1) add({ ...right, g: { f: 'exp', k: K(g.k.n[0] - 1) } }, 'The exponent stays exactly as it is. Lowering a power by 1 is only for powers of the variable.');
      else add({ ...t, n: right.n, y: right.y, p: 1 }, `The exponent stays, and only the constant comes down, not the ${it(x)}.`);
      add(I(t), 'Multiply by the constant in the exponent; dividing by it is for the antiderivative.');
    } else {
      if (!plainArg(g.k)) add({ ...right, n: [Math.sign(right.n[0] * t.n[0]) * t.n[0], t.n[1]], y: t.y }, `The inside is ${inside(t, x)}, not just ${it(x)}: it brings out a factor of ${knHtml(g.k)}.`);
      add(neg(right), g.f === 'sin' ? 'The derivative of sin is +cos.' : 'The derivative of cos is −sin: just after its peak, cos is falling.');
      add({ ...right, g }, `The derivative of ${g.f} is ${g.f === 'sin' ? 'cos' : '−sin'}: where a graph is at its peak, its slope is zero.`);
      if (!plainArg(g.k)) add(neg(I(t)), 'Multiply by the constant inside; dividing by it is for the antiderivative.');
    }
  } else if (!g && p === 0) { add(null, `The antiderivative of a constant grows steadily: ${html(right, x)} has slope ${html(t, x)}.`); add(t, `${html(t, x)} has slope 0, not ${html(t, x)}. The antiderivative needs an ${it(x)}.`); }
  else if (!g && p > 0) {
    add({ ...t, p: p + 1 }, `Raise the power, then divide by the new power, ${p + 1}. Check: the derivative of ${html({ ...t, p: p + 1 }, x)} is ${html(D({ ...t, p: p + 1 }), x)}.`);
    add(D(t), 'That is the derivative. For the antiderivative the power goes up.');
    add({ ...t, n: rmul(t.n, [p + 1, 1]), p: p + 1 }, `Divide by the new power, ${p + 1}; do not multiply by it.`);
    add({ ...t, n: rmul(t.n, [1, p]), p: p + 1 }, `Divide by the new power, ${p + 1}, not the old one.`);
  } else if (!g && p === -1) { add(D(t), `That is the derivative. The antiderivative of 1 divided by ${it(x)} is ln&thinsp;${it(x)}.`); add({ ...t, p: 1 }, `Its slope would be the same everywhere. The function whose slope is 1 divided by ${it(x)} is ln&thinsp;${it(x)}.`); add({ ...t, p: -2 }, 'Raising the power −1 by 1 gives power 0, and dividing by 0 fails: this is the one power that needs ln.'); }
  else if (!g) { add(neg(right), `Dividing by the new power, ${p + 1}, brings in a minus sign.`); add({ n: t.n, y: t.y, p: 0, g: { f: 'ln', k: K(1) } }, `ln goes only with 1 divided by ${it(x)}. Here, raise the power and divide by the new power.`); }
  else if (g.f === 'exp') {
    add(scale(t, g.k), `Divide by the ${knHtml(g.k)} in the exponent; multiplying by it is for the derivative.`);
    add(t, `Divide by the ${knHtml(g.k)} in the exponent. Check: the derivative of ${html(t, x)} has an extra ${knHtml(g.k)}.`);
    add(neg(right), 'Check the sign: take the derivative of your answer and compare.');
    add({ ...right, n: rmul(right.n, [1, 1]), p: 1 }, 'The exponential keeps its form: no extra factor of the variable.');
  } else {
    add(neg(right), g.f === 'sin' ? 'The antiderivative of sin is −cos, because the derivative of cos is −sin.' : 'The antiderivative of cos is +sin, because the derivative of sin is +cos.');
    const s = Math.sign(right.n[0] * t.n[0]);
    add({ ...right, n: [s * t.n[0], t.n[1]], y: t.y }, `Divide by the ${knHtml(g.k)} inside. Check: the derivative of your answer would have an extra ${knHtml(g.k)}.`);
    const m = scale(t, g.k); add({ ...right, n: [s * m.n[0], m.n[1]], y: m.y }, `Divide by the ${knHtml(g.k)} inside; multiplying by it is for the derivative.`);
    add({ ...right, g }, `The antiderivative of ${g.f} is ${g.f === 'sin' ? '−cos' : 'sin'}. Check it by taking the derivative.`);
  }
  return out;
}
/** Why the right answer is right, in a sentence. */
function rule(op, t, x) {
  const { p, g } = t, r = OP[op](t);
  if (op === 'D') {
    if (!g && !p) return 'A constant does not change, so its derivative is 0.';
    if (!g && p === 1) return 'A straight line has the same slope everywhere: the number in front.';
    if (!g) return `Bring the power (${p < 0 ? MINUS + -p : p}) down in front to multiply, then lower the power by 1.`;
    if (g.f === 'ln') return plainArg(g.k) ? `The derivative of ln&thinsp;${it(x)} is 1 divided by ${it(x)}.` : `The derivative of ln(${inside(t, x)}) is 1 divided by ${it(x)}: the ${knHtml(g.k)} only adds a constant, ln&thinsp;${knHtml(g.k)}.`;
    if (g.f === 'exp') return `An exponential keeps its form, and the constant in the exponent, ${knHtml(g.k)}, comes out in front.`;
    return `The derivative of ${g.f} is ${g.f === 'sin' ? 'cos' : '−sin'}` + (plainArg(g.k) ? '.' : `, and the inside, ${inside(t, x)}, brings out a factor of ${knHtml(g.k)}.`);
  }
  const chk = ` Check: the derivative of ${nw(html(r, x))} is ${nw(html(t, x))}.`;
  if (!g && p === -1) return `The function whose slope is 1 divided by ${it(x)} is ln&thinsp;${it(x)}.${chk}`;
  if (!g && p === 0) return `A steady slope of ${html(t, x)} belongs to the straight line ${html(r, x)}.`;
  if (!g) return `Raise the power by 1, then divide by the new power (${p + 1 < 0 ? MINUS + -(p + 1) : p + 1}).${chk}`;
  if (g.f === 'exp') return `An exponential keeps its form; divide by the constant in the exponent, ${knHtml(g.k)}.${chk}`;
  return `The antiderivative of ${g.f} is ${g.f === 'sin' ? '−cos' : 'sin'}; divide by the constant inside, ${knHtml(g.k)}.${chk}`;
}

// ================================================================== the question kinds
const X = it('x'), VX = `${it('v')}<sub><i>x</i></sub>`, AX = `${it('a')}<sub><i>x</i></sub>`, PX = `${it('p')}<sub><i>x</i></sub>`, FX = `${it('F')}<sub>net,&thinsp;<i>x</i></sub>`;
const fr = (a) => `${it('d')}${a}`;
/** What the functions stand for. L: the given one, Rn: the one asked for, both as HTML. */
export const CTX = {
  xv: { op: 'D', x: 't', given: 'A cart moves along a line. Its position is', L: X, units: `(${X} in meters, ${it('t')} in seconds)`, ask: 'its velocity', Rn: VX, eq: `${VX} = ${frac(fr(X), fr(it('t')))}` },
  va: { op: 'D', x: 't', given: 'A cart moves along a line. Its velocity is', L: VX, units: `(${VX} in m/s, ${it('t')} in seconds)`, ask: 'its acceleration', Rn: AX, eq: `${AX} = ${frac(fr(VX), fr(it('t')))}` },
  pF: { op: 'D', x: 't', given: 'A ball is kicked. Its momentum is', L: PX, units: `(${PX} in kg·m/s, ${it('t')} in seconds)`, ask: 'the net force on it', Rn: FX, eq: `${FX} = ${frac(fr(PX), fr(it('t')))}` },
  Nr: { op: 'D', x: 't', given: 'The number of bacteria in a dish is', L: it('N'), units: '', ask: 'the rate at which it grows', Rn: frac(fr(it('N')), fr(it('t'))), eq: frac(fr(it('N')), fr(it('t'))) },
  fD: { op: 'D', x: 'x', given: 'A function of position:', L: `${it('f')}(${X})`, units: '', ask: 'its derivative', Rn: frac(fr(it('f')), fr(X)), eq: frac(fr(it('f')), fr(X)) },
  vx: { op: 'I', x: 't', given: 'A cart moves along a line. Its velocity is', L: VX, units: `(${VX} in m/s, ${it('t')} in seconds)`, ask: 'its position', Rn: X, eq: `${X} = <span class="int">∫</span>${VX}&thinsp;${fr(it('t'))}` },
  av: { op: 'I', x: 't', given: 'A cart moves along a line. Its acceleration is', L: AX, units: `(${AX} in m/s<sup>2</sup>, ${it('t')} in seconds)`, ask: 'its velocity', Rn: VX, eq: `${VX} = <span class="int">∫</span>${AX}&thinsp;${fr(it('t'))}` },
  Fp: { op: 'I', x: 't', given: 'The net force on a ball is', L: FX, units: `(${FX} in newtons, ${it('t')} in seconds)`, ask: 'its momentum', Rn: PX, eq: `${PX} = <span class="int">∫</span>${FX}&thinsp;${fr(it('t'))}` },
  fI: { op: 'I', x: 'x', given: 'A function of position:', L: `${it('f')}(${X})`, units: '', ask: 'its antiderivative', Rn: `<span class="int">∫</span>${it('f')}(${X})&thinsp;${fr(X)}`, eq: `<span class="int">∫</span>${it('f')}(${X})&thinsp;${fr(X)}` },
};
const plusC = (op) => (op === 'I' ? ` + ${it('C')}` : '');

/** A term as its number (with symbols) and its function of the variable. */
const split = (t) => [{ n: t.n, y: t.y, p: 0, g: null }, { n: [1, 1], y: {}, p: t.p, g: t.g }];
const isOne = (t) => !t.g && !t.p && t.n[0] === t.n[1] && !Object.keys(t.y).length;
function permutations(ids, k) { if (!k) return [[]]; return ids.flatMap((a) => permutations(ids.filter((b) => b !== a), k - 1).map((r) => [a, ...r])); }
/** What the filled boxes make: the product of the tiles, or their sum. */
export const built = (q, a) => { const es = q.slots.map((s) => q.cardE[a[s]]); return q.combine === 'sum' ? es.filter(Boolean) : [mul(es[0], es[1])]; };
/** Every way of filling the boxes that has the right value. */
export function solutions(q) {
  return permutations(Object.keys(q.cardE), q.slots.length).map((r) => Object.fromEntries(q.slots.map((s, k) => [s, r[k]])))
    .filter((a) => { const b = built(q, a); return b.every((t) => t) && same(b, q.ans); });
}
const TILEHINT = 'Drag a tile into a box, or tap the tile and then the box. Keyboard: Tab to a tile, then the arrow keys; Enter checks.';
const card = (e, id, x) => ({ id, html: html(e, x), short: html(e, x), say: say(e, x) });

function tilesQ(ctx, t, rng) {
  const { op, x } = ctx, right = OP[op](t), bad = slips(op, t, x).filter((s) => s.e);
  const [rc, rf] = split(right), coefs = [rc], fns = [rf];
  for (const s of bad) {
    const [c, f] = split(s.e);
    if (coefs.length < 4 && !coefs.some((o) => eq1(o, c))) coefs.push(c);
    if (fns.length < 3 && !isOne(f) && !fns.some((o) => eq1(o, f))) fns.push(f);
  }
  // still too few number tiles (a bare function): the other sign
  if (coefs.length < 3 && !coefs.some((o) => eq1(o, neg(rc)))) coefs.push(neg(rc));
  if (fns.length < 2) { const [, f] = split(t); if (!isOne(f) && !eq1(f, rf)) fns.push(f); }
  const cards = [...shuffle(rng, coefs.map((e, k) => [e, `n${k}`])), ...shuffle(rng, fns.map((e, k) => [e, `f${k}`]))];
  return {
    kind: 'tiles', op, x, f: [t], ans: [right], combine: 'product', slots: ['A', 'B'], cardE: Object.fromEntries(cards.map(([e, id]) => [id, e])),
    prompt: `${ctx.given} ${big(`${ctx.L} = ${html(t, x)}`)} ${ctx.units ? `<span class="hint">${ctx.units}</span> ` : ''}Build ${ctx.ask}: a number tile, then a function tile.`,
    full: `${ctx.Rn} = ${html(right, x)}${plusC(op)}`,
    input: { type: 'sort', cards: cards.map(([e, id]) => card(e, id, x)), equation: `<span class="nw">${ctx.eq} =</span> <span class="nw"><span class="slot">A</span><span class="slot">B</span>${plusC(op)}</span>`,
      targets: [{ id: 'A', html: 'the first box' }, { id: 'B', html: 'the second box' }], solution: { A: 'n0', B: 'f0' }, tray: 'Tiles',
      hint: TILEHINT },
  };
}
function startQ(t, c, rng) {
  const F = I(t), wrong = slips('I', t).filter((s) => s.e).slice(0, 2).map((s) => s.e);
  const cards = shuffle(rng, [[F, 'F'], [T(c), 'c'], [wrong[0], 'w0'], [wrong[1], 'w1'], [T(-c), 'nc'], [T(c, { p: 1 }), 'ct']]);
  const ctx = CTX.vx;
  return {
    kind: 'start', op: 'I', x: 't', f: [t], ans: [F, T(c)], c, combine: 'sum', slots: ['A', 'B'], cardE: Object.fromEntries(cards.map(([e, id]) => [id, e])),
    prompt: `${ctx.given} ${big(`${VX} = ${html(t)}`)} <span class="hint">${ctx.units}</span> At ${nw(`${it('t')} = 0`)} it is at ${nw(`${X} = ${html(T(c))} m`)}. Build its position, constant included.`,
    full: `${X} = ${sum([F, T(c)])}`,
    input: { type: 'sort', cards: cards.map(([e, id]) => card(e, id, 't')), equation: `<span class="nw">${X}(${it('t')}) =</span> <span class="nw"><span class="slot">A</span> + <span class="slot">B</span></span>`,
      targets: [{ id: 'A', html: 'the first box' }, { id: 'B', html: 'the second box' }], solution: { A: 'F', B: 'c' }, tray: 'Tiles',
      hint: TILEHINT },
  };
}
function checkBuild(q, a) {
  a = a || {};
  if (q.slots.some((s) => !a[s])) return { incomplete: 'Fill both boxes first.' };
  const sols = solutions(q), over = (s) => q.slots.filter((k) => s[k] === a[k]).length;
  const best = sols.reduce((b, s) => (over(s) > over(b) ? s : b), sols[0]), right = over(best) === q.slots.length;
  const t = q.f[0], line = big(q.full);
  if (right) return { right, solution: best, reason: line + (q.kind === 'start' ? `At ${nw(`${it('t')} = 0`)} the first part is 0, so the constant is the starting position.` : rule(q.op, t, q.x)) };
  let why;
  if (q.kind === 'start') {
    const ids = q.slots.map((s) => a[s]), w = ids.map((i) => slips('I', t).find((s) => eq1(s.e, q.cardE[i]))).find(Boolean);
    why = w ? w.why : ids.includes('nc') ? 'The constant is the starting position itself, with its own sign.' : ids.includes('ct') ? `The starting position is a constant: it is not multiplied by ${it('t')}.` : 'One part is the antiderivative, the other is the starting position.';
  } else {
    const b = built(q, a)[0], w = b && slips(q.op, t, q.x).find((s) => eq1(s.e, b)), n = q.slots.map((s) => a[s]);
    why = w ? w.why : n.includes('f0') ? 'The function is right; look again at the number in front.' : n.includes('n0') ? 'The number in front is right; look again at the function.' : '';
    if (!w) why += ' ' + rule(q.op, t, q.x);
  }
  return { right, solution: best, reason: why + line };
}

function rowsQ(op, x, terms, rng, prompt, total) {
  const rights = terms.map((t) => OP[op](t)), cards = rights.map((e, k) => [e, `r${k}`]);
  const has = (e) => cards.some(([c]) => (c == null && e == null) || eq1(c, e));
  // two spare tiles: usual slips on two different terms
  for (const k of shuffle(rng, terms.map((_, i) => i))) {
    if (cards.length >= terms.length + 2) break;
    const s = slips(op, terms[k], x).find((o) => o.e && !has(o.e));
    if (s) cards.push([s.e, `w${k}`]);
  }
  const order = shuffle(rng, cards);
  return {
    kind: 'rows', op, x, f: terms, ans: rights, total, cardE: Object.fromEntries(order.map(([e, id]) => [id, e])), prompt,
    input: { type: 'sort', layout: 'bins', hint: TILEHINT, cards: order.map(([e, id]) => card(e, id, x)), tray: 'Tiles (two are spare)',
      targets: terms.map((t, k) => ({ id: `t${k}`, html: `${opHtml(op, [t], x)} =`, say: opSay(op, [t], x) })), solution: Object.fromEntries(terms.map((_, k) => [`t${k}`, `r${k}`])) },
  };
}
function checkRows(q, a) {
  a = a || {};
  if (q.f.some((_, k) => !a[`t${k}`])) return { incomplete: 'Put a tile in every box first.' };
  const bad = q.f.findIndex((_, k) => a[`t${k}`] !== `r${k}`), tot = q.total ? big(q.total) : '';
  if (bad < 0) return { right: true, reason: (q.op === 'D' ? 'Every one is right.' : 'Every one is right (each could have its own constant added).') + tot };
  const t = q.f[bad], got = q.cardE[a[`t${bad}`]], w = slips(q.op, t, q.x).find((s) => (s.e == null && got == null) || eq1(s.e, got));
  return { right: false, reason: `${w ? w.why : rule(q.op, t, q.x)}${big(`${opHtml(q.op, [t], q.x)} = ${html(q.ans[bad], q.x)}${plusC(q.op)}`)}${tot}` };
}

function slipQ(op, x, terms, badTerm, rng) {
  const order = shuffle(rng, terms), bad = order.indexOf(badTerm), w = pick(rng, slips(op, badTerm, x).slice(0, 2));
  const said = order.map((t, k) => (k === bad ? w.e : OP[op](t)));
  const line = (t, e) => `${nw(opHtml(op, [t], x))} ${nw(`= ${html(e, x)}${plusC(op)}`)}`;   // on a phone a long line may break before the =
  return {
    kind: 'slip', op, x, f: order, ans: order.map((t) => OP[op](t)), said, bad, why: w.why,
    prompt: `A friend worked out four ${op === 'D' ? 'derivatives' : 'antiderivatives'}. Three are right. Tap the one that is <b>wrong</b>.`,
    input: { type: 'pick', rows: true, label: 'The four lines', answer: `L${bad}`,
      html: order.map((t, k) => `<div class="part" data-part="L${k}">${line(t, said[k])}</div>`).join(''),
      parts: order.map((t, k) => ({ id: `L${k}`, aria: `Line ${k + 1}: ${opSay(op, [t], x)} equals ${say(said[k], x)}` })) },
  };
}
function checkSlip(q, a) {
  if (a == null) return { incomplete: 'Tap one of the lines first.' };
  const fix = big(`${opHtml(q.op, [q.f[q.bad]], q.x)} = ${html(q.ans[q.bad], q.x)}${plusC(q.op)}`), right = a === `L${q.bad}`;
  if (right) return { right, reason: `${q.why} It should be:${fix}` };
  const k = +a.slice(1);
  return { right, reason: `That line is right. ${rule(q.op, q.f[k], q.x)} The slip is in line ${q.bad + 1}. ${q.why} It should be:${fix}` };
}

function familyQ(t, x, wrongs, consts, rng) {
  const F = I(t), yes = [[F], [F, T(consts[0])], [F, T(-consts[1])]];
  const list = shuffle(rng, [...yes.map((e, k) => [e, `y${k}`]), ...wrongs.map((e, k) => [e, `n${k}`])]);
  const cards = list.map(([e, id]) => ({ id, html: nw(sum(e, x)), short: sum(e, x), say: saySum(e, x) }));
  const ids = (c) => list.filter(([, id]) => id[0] === c).map(([, id]) => id);
  return {
    kind: 'family', op: 'I', x, f: [t], ans: [F], cardE: Object.fromEntries(list.map(([e, id]) => [id, e])),
    prompt: `Sort every tile. Which ones have this derivative? ${big(html(t, x))}`,
    input: { type: 'sort', multi: true, hint: TILEHINT, cards, tray: 'Tiles', targets: [{ id: 'Y', html: `Derivative is ${html(t, x)}`, say: 'derivative matches' }, { id: 'N', html: 'Derivative is something else', say: 'derivative is something else' }], solution: { Y: ids('y'), N: ids('n') } },
  };
}
function checkFamily(q, a) {
  a = a || {}; const Y = a.Y || [], N = a.N || [], n = Object.keys(q.cardE).length;
  if (Y.length + N.length < n) return { incomplete: 'Sort every tile first.' };
  const missed = N.find((id) => id[0] === 'y'), extra = Y.find((id) => id[0] === 'n'), F = q.ans[0], full = big(`${opHtml('I', q.f, q.x)} = ${html(F, q.x)} + ${it('C')}`);
  if (!missed && !extra) return { right: true, reason: `Adding a constant moves the graph up or down without changing its slope, so all of these are antiderivatives.${full}` };
  if (extra) { const e = q.cardE[extra]; return { right: false, reason: `The derivative of ${nw(sum(e, q.x))} is ${nw(sum(e.map(D).filter(Boolean), q.x))}, not ${nw(html(q.f[0], q.x))}.${full}` }; }
  return { right: false, reason: `The derivative of ${nw(sum(q.cardE[missed], q.x))} is ${nw(html(q.f[0], q.x))}: a constant has derivative 0, so adding one changes nothing.${full}` };
}

// ------------------------------------------------------------------ the tangent line
// sx, sy: how much one grid square is worth; the grid is W squares across and H up; at: where the tangent goes
export const G = { W: 10, H: 7, step: 0.25 };
const tick = (v) => String(Math.round(v * 100) / 100);
function tangentQ(s) {
  const e = s.f, x = s.x || 't', y0 = evSum(e, s.at), slope = evSum(e.map(D).filter(Boolean), s.at), from = [s.at / s.sx, y0 / s.sy], sq = (slope * s.sx) / s.sy;
  const pts = [];
  for (let k = 0; k <= 160; k++) { const u = (k / 160) * G.W, v = u * s.sx; if (v < (s.lo || 0) || v > (s.hi ?? Infinity)) continue; const h = evSum(e, v) / s.sy; if (h >= -0.001 && h <= G.H) pts.push([u, h]); }
  const scene = [
    { t: 'grid', x0: 0, y0: 0, x1: G.W, y1: G.H },
    { t: 'arrow', from: [0, 0], to: [G.W + 0.4, 0], c: 'axis', w: 1.8 }, { t: 'arrow', from: [0, 0], to: [0, G.H + 0.4], c: 'axis', w: 1.8 },
    ...Array.from({ length: G.W / 2 }, (_, k) => ({ t: 'label', at: [2 * k + 2, -0.5], s: tick((2 * k + 2) * s.sx), c: 'tickl' })),
    ...Array.from({ length: G.H }, (_, k) => ({ t: 'label', at: [-0.25, k + 1], s: tick((k + 1) * s.sy), c: 'tickl', anchor: 'end' })),
    { t: 'label', at: [0.35, G.H + 0.55], s: s.yl, c: 'axt', anchor: 'start' }, { t: 'label', at: [G.W, -1.15], s: s.xl, c: 'axt', anchor: 'end' },
    { t: 'curve', pts, c: 'gplot' }, { t: 'circle', at: from, r: 0.2, c: 'dot' },
  ];
  return {
    kind: 'tangent', op: 'D', x, xu: s.xu, f: e, ans: e.map(D).filter(Boolean), at: s.at, slope, from, sq, view: [-1.7, -1.65, G.W + 0.8, G.H + 1.1], scene,
    alt: `Graph of ${saySum(e, x)}, with a dot at ${x} = ${s.at}.`,
    full: `${s.Rn} = ${sum(e.map(D).filter(Boolean), x)}`, val: `${s.Rn} = ${tick(slope).replace('-', MINUS)}${s.un ? ` ${s.un}` : ''}`,
    prompt: `The graph shows ${big(`${s.L} = ${sum(e, x)}`)} Work out ${s.name} at ${nw(`${it(x)} = ${s.at}${s.at ? s.xu : ''}`)}, then draw the tangent line there: through the dot, with that slope.`,
    input: { type: 'point', box: [0, 0, G.W, G.H], step: G.step, start: [Math.min(G.W, Math.round(from[0]) + 3), Math.round(from[1])], from, aria: 'End of the tangent line',
      hint: 'Drag away from the dot on the curve: the line follows. Pull it long to set the slope well.' },
  };
}
function checkTangent(q, a) {
  if (!a) return { incomplete: 'Draw the line first: drag from the dot on the curve.' };
  const dx = a[0] - q.from[0], got = (a[1] - q.from[1]) / dx;
  if (Math.hypot(dx, a[1] - q.from[1]) < 1) return { incomplete: 'Pull the line longer, at least one square, so its slope is clear.' };
  const right = Math.abs(dx) > 1e-9 && Math.abs(got - q.sq) <= Math.max(0.06 * Math.abs(q.sq), 0.03);
  const end = (d) => { let k = 12; for (const [lim, pos, m] of [[G.W, q.from[0], d], [0, q.from[0], d], [G.H, q.from[1], d * q.sq], [0, q.from[1], d * q.sq]]) { const t = (lim - pos) / m; if (t > -1e-9) k = Math.min(k, Math.max(0, t)); } return [q.from[0] + d * k, q.from[1] + d * k * q.sq]; };
  const after = [{ t: 'line', from: end(-1), to: end(1), c: 'ans thick' }];
  const there = `At ${nw(`${it(q.x)} = ${q.at}${q.at ? q.xu : ''}`)}: ${nw(q.val)}.`;
  if (right) return { right, after, reason: `${big(q.full)}${there} The derivative is the slope of the tangent line, which touches the curve and runs along it.` };
  const lead = Math.sign(got) !== Math.sign(q.sq) ? `The curve ${q.sq < 0 ? 'falls' : 'rises'} there, so the slope is ${q.sq < 0 ? 'negative' : 'positive'}.` : Math.abs(got) > Math.abs(q.sq) ? 'Your line is too steep.' : 'Your line is not steep enough.';
  return { right, reveal: after, reason: `${lead} Read the scales on both axes: the slope is rise divided by run in their units.${big(q.full)}${there}` };
}

// ------------------------------------------------------------------ slide along a sinusoid (level 2)
const TR = { P: 8, amp: 2.6, mid: 3.4 };   // the period in squares, the height of the peak, the height of the axis
export const TRACKS = [
  { id: 'x-sin-zero', f: 'sin', top: 'x', ask: 'zero' }, { id: 'x-cos-max', f: 'cos', top: 'x', ask: 'max' }, { id: 'v-sin-min', f: 'sin', top: 'v', ask: 'min' },
  { id: 'x-cos-min', f: 'cos', top: 'x', ask: 'min' }, { id: 'v-cos-zero', f: 'cos', top: 'v', ask: 'zero' }, { id: 'x-sin-max', f: 'sin', top: 'x', ask: 'max' },
];
function trackQ(s) {
  const w = (2 * Math.PI) / TR.P, h = (u) => TR.mid + TR.amp * Math[s.f](w * u), d = (u) => (s.f === 'sin' ? Math.cos(w * u) : -Math.sin(w * u));
  const want = { zero: 0, max: 1, min: -1 }[s.ask], stops = [], good = [];
  for (let k = 0; k <= 20; k++) {
    const u = k / 2, m = d(u) * TR.amp * w, L = 1.5 / Math.hypot(1, m);
    if (Math.abs(d(u) - want) < 1e-9) good.push(u);
    stops.push({ at: [u, h(u)], v: u, say: `Slope here: ${Math.abs(d(u)) < 1e-9 ? 'zero' : d(u) > 0 ? 'positive' : 'negative'}.`, draw: [{ t: 'line', from: [u - L, h(u) - L * m], to: [u + L, h(u) + L * m], c: 'gplot2' }] });
  }
  const top = s.top === 'x' ? [X, VX, 'velocity', '{i:x}', '{i:v}{s:x}'] : [VX, AX, 'acceleration', '{i:v}{s:x}', '{i:a}{s:x}'];
  const curve = (F) => Array.from({ length: 101 }, (_, k) => [k / 10, F(k / 10)]);
  const arg = `${it('ω')}${it('t')}`, A = s.top === 'x' ? it('A') : `${it('v')}<sub>0</sub>`, cA = s.top === 'x' ? 'A' : 'v0';
  const f = fn(s.f, 1, K(1, { w: 1 })); f.y = { [cA]: 1 };
  return {
    kind: 'track', op: 'D', x: 't', f: [f], ans: [D(f)], good, want, P: TR.P, ask: s.ask, sub: s, rn: top[1], view: [-0.9, -0.2, 11, 7.2],
    alt: `Graph of ${top[0] === X ? 'position' : 'velocity'} against time, a ${s.f === 'sin' ? 'sine' : 'cosine'} curve, a little more than one period.`,
    scene: [
      ...[2, 4, 6, 8, 10].map((u) => ({ t: 'line', from: [u, 0.4], to: [u, 6.4], c: 'guide' })),
      { t: 'arrow', from: [0, TR.mid], to: [10.5, TR.mid], c: 'axis', w: 1.8 }, { t: 'arrow', from: [0, 0.2], to: [0, 6.7], c: 'axis', w: 1.8 },
      { t: 'label', at: [0.35, 6.75], s: top[3], c: 'axt', anchor: 'start' }, { t: 'label', at: [10.7, TR.mid], s: '{i:t}', c: 'axt' }, { t: 'label', at: [TR.P, 0.1], s: '{i:T}', c: 'tickl' },
      { t: 'curve', pts: curve(h), c: 'gplot' },
    ],
    dots: good.map((u) => [u, h(u)]), dcurve: curve((u) => TR.mid + 1.9 * d(u)), dlab: top[4],
    prompt: `An oscillating cart: ${big(`${top[0]} = ${A}&thinsp;${s.f}(${arg})`)} Slide along the graph to a time when the ${top[2]} ${top[1]} is ${{ zero: '<b>zero</b>', max: '<b>greatest in the +<i>x</i> direction</b>', min: '<b>greatest in the −<i>x</i> direction</b>' }[s.ask]}.`,
    full: `${top[1]} = ${html(D(f))}`,
    input: { type: 'track', stops, start: 2, aria: 'Marker on the curve', idle: 'Drag the marker along the curve; its tangent line comes with it.', hint: 'The orange line is the tangent: its slope is the derivative.' },
  };
}
function checkTrack(q, a) {
  if (a == null) return { incomplete: 'Slide the marker along the curve first.' };
  const right = q.good.includes(a), after = [{ t: 'curve', pts: q.dcurve, c: 'ans', dash: true }, { t: 'label', at: [9.5, TR.mid + (q.dcurve[95][1] > TR.mid ? 1 : -1) * 2.45], s: q.dlab, c: 'ans' }];
  const dots = q.dots.map((p) => ({ t: 'circle', at: p, r: 0.2, c: 'dot ans' }));
  const why = { zero: 'The derivative is zero where the graph is level: at its peaks and its lowest points.', max: 'The derivative is greatest where the graph climbs most steeply: on the way up, as it crosses the axis.', min: 'The derivative is most negative where the graph falls most steeply: on the way down, as it crosses the axis.' }[q.ask];
  const tail = `${big(q.full)}The green dashed curve is ${q.rn}.`;
  if (right) return { right, after: [...after, ...dots], reason: why + tail };
  return { right, reveal: [...after, ...dots], reason: `${why} The green dots mark every place that is right.${tail}` };
}

// ------------------------------------------------------------------ level 7: graphs of the derivative and the antiderivative
const w8 = Math.PI / 4;
/** Functions on 0 to 8: f, its derivative d and an antiderivative i; `lo`: where the graph starts (1/t and ln t). */
export const LIB = {
  up: { f: (t) => 0.5 * t, d: () => 0.5, i: (t) => 0.25 * t * t, dw: 'It rises at a steady rate: the same positive slope everywhere, so a flat line above zero.' },
  up2: { f: (t) => 0.5 * t - 1.5, d: () => 0.5, i: (t) => 0.25 * t * t - 1.5 * t, iw: 'Negative at first, so the antiderivative falls; it is lowest where the given graph crosses zero, then it climbs faster and faster.' },
  down: { f: (t) => 2.5 - 0.5 * t, d: () => -0.5, i: (t) => 2.5 * t - 0.25 * t * t, dw: 'It falls at a steady rate: the same negative slope everywhere, so a flat line below zero.', iw: 'Positive at first, so the antiderivative climbs; it is highest where the given graph crosses zero, then it falls.' },
  valley: { f: (t) => 0.25 * t * t - 1.5 * t + 1, d: (t) => 0.5 * t - 1.5, i: (t) => (t * t * t) / 12 - 0.75 * t * t + t, dw: 'It falls, is level at the lowest point, then climbs: the slope goes from negative through zero to positive, in a straight line.' },
  hill: { f: (t) => 2.5 * t - 0.25 * t * t, d: (t) => 2.5 - 0.5 * t, i: (t) => 1.25 * t * t - (t * t * t) / 12, dw: 'It climbs, is level at the top, then falls: the slope goes from positive through zero to negative, in a straight line.' },
  sin: { f: (t) => Math.sin(w8 * t), d: (t) => w8 * Math.cos(w8 * t), i: (t) => -Math.cos(w8 * t) / w8, dw: 'The slope of sin is cos: steepest at the start, zero at the first peak.', iw: 'The antiderivative of sin is −cos: it climbs while sin is positive and falls while sin is negative.' },
  cos: { f: (t) => Math.cos(w8 * t), d: (t) => -w8 * Math.sin(w8 * t), i: (t) => Math.sin(w8 * t) / w8, dw: 'The slope of cos is −sin: zero at the start, then negative as it falls.', iw: 'The antiderivative of cos is sin: it climbs while cos is positive and falls while cos is negative.' },
  decay: { f: (t) => Math.exp(-t / 2), d: (t) => -0.5 * Math.exp(-t / 2), i: (t) => -2 * Math.exp(-t / 2), dw: 'It falls steeply at first, then less and less: the slope starts most negative and creeps up to zero.', iw: 'Always positive, so the antiderivative always climbs; but less and less steeply, so it levels off.' },
  grow: { f: (t) => Math.exp((t - 8) / 2.2), d: (t) => Math.exp((t - 8) / 2.2) / 2.2, i: (t) => 2.2 * Math.exp((t - 8) / 2.2), dw: 'An exponential is steepest where it is highest: its slope is another exponential of the same shape.' },
  ln: { lo: 0.5, f: (t) => Math.log(t), d: (t) => 1 / t, i: (t) => t * Math.log(t) - t, dw: 'It always climbs, but less and less steeply: the slope stays positive and shrinks, 1 divided by the time.' },
  inv: { lo: 0.5, f: (t) => 1 / t, d: (t) => -1 / (t * t), i: (t) => Math.log(t), iw: 'Always positive but shrinking, so the antiderivative always climbs, less and less steeply: this is ln.' },
  flat: { f: () => 1, d: () => 0, i: (t) => t, iw: 'A steady positive value means a steady positive slope: a straight line going up.' },
  flatneg: { f: () => -1, d: () => 0, i: (t) => -t, iw: 'A steady negative value means a steady negative slope: a straight line going down.' },
};
const GX = Array.from({ length: 81 }, (_, k) => k / 10);
/** A curve scaled to a height of 1 (mode D: zero stays zero; mode I: also moved up or down, since any constant may be added). */
export function normal(F, mode, lo = 0) {
  const xs = GX.filter((x) => x >= lo), v = xs.map(F), a = Math.min(...v), b = Math.max(...v);
  const mid = mode === 'I' ? (a + b) / 2 : 0, s = mode === 'I' ? (b - a) / 2 : Math.max(Math.abs(a), Math.abs(b));
  return (x) => (s < 1e-9 ? 0 : (F(x) - mid) / s);
}
const apart = (a, b, lo) => Math.max(...GX.filter((x) => x >= lo).map((x) => Math.abs(a(x) - b(x))));
const tgt = (id, mode) => normal(mode === 'D' ? LIB[id].d : LIB[id].i, mode, LIB[id].lo || 0);
const GC = { xv: [X, VX, 'position', 'velocity', '{i:x}', '{i:v}{s:x}'], va: [VX, AX, 'velocity', 'acceleration', '{i:v}{s:x}', '{i:a}{s:x}'] };
const names = (mode, c) => { const [a, b, an, bn, as, bs] = GC[c]; return mode === 'D' ? { g: a, r: b, gn: an, rn: bn, gs: as, rs: bs } : { g: b, r: a, gn: bn, rn: an, gs: bs, rs: as }; };
const svgLab = (s) => s.replace(/\{i:(.)\}/, '<tspan font-style="italic">$1</tspan>').replace(/\{s:(.)\}/, '<tspan font-style="italic" font-size="10" dy="4">$1</tspan>');
const heights = (F, lo) => [lo || 0, 2, 4, 6, 8].map((x) => { const h = F(x); return Math.abs(h) < 0.05 ? 'zero' : `${h < 0 ? 'minus ' : ''}${Math.abs(h).toFixed(1)}`; }).join(', ');
function tile(F, lo, lab) {
  const ox = 26, w = 158, my = 66, h = 48;
  const pts = GX.filter((x) => x >= lo).map((x) => `${(ox + (x / 8) * w).toFixed(1)},${(my - h * F(x)).toFixed(1)}`).join(' ');
  return `<svg class="tile" viewBox="0 0 200 126" role="img" aria-label="Graph with heights ${heights(F, lo)} at five equally spaced times"><path class="tax" d="M${ox} ${my}H${ox + w + 4}M${ox} 120V8"/>`
    + `<polyline class="tcurve" points="${pts}"/><text class="tn" x="6" y="18">${svgLab(lab)}</text><text class="tn" x="${ox + w + 2}" y="${my + 16}"><tspan font-style="italic">t</tspan></text></svg>`;
}
const panel = (mid, half, lab, guides) => [
  ...(guides ? guides.map((x) => ({ t: 'line', from: [x, mid - half], to: [x, mid + half], c: 'guide' })) : []),
  { t: 'arrow', from: [0, mid], to: [8.5, mid], c: 'axis', w: 1.8 }, { t: 'arrow', from: [0, mid - half], to: [0, mid + half + 0.35], c: 'axis', w: 1.8 },
  { t: 'label', at: [-0.55, mid + half], s: lab, c: 'axt' }, { t: 'label', at: [8.75, mid], s: '{i:t}', c: 'axt' }, { t: 'label', at: [-0.4, mid], s: '0', c: 'tickl' },
];
const pts = (F, mid, amp, lo = 0) => GX.filter((x) => x >= lo).map((x) => [x, mid + amp * F(x)]);
const HOW = { D: 'The height of the derivative is the slope of the given graph.', I: 'The slope of the antiderivative is the height of the given graph.' };

function graphPickQ(mode, id, c, rng) {
  const L = LIB[id], lo = L.lo || 0, N = names(mode, c), right = tgt(id, mode);
  const n = (F) => normal(F, mode, lo), own = [[(x) => -right(x), 'neg'], [n(L.f), 'copy'], [n(mode === 'D' ? L.i : L.d), 'back']];
  const others = shuffle(rng, Object.keys(LIB).filter((k) => k !== id && (LIB[k].lo || 0) <= lo)).flatMap((k) => [[n(mode === 'D' ? LIB[k].d : LIB[k].i), 'other'], [n(LIB[k].f), 'other']]);
  const opts = [[right, 'right']];
  for (const [F, why] of [...shuffle(rng, own), ...others]) { if (opts.length === 4) break; if (apart(F, () => 0, lo) > 0.3 && opts.every(([o]) => apart(o, F, lo) >= 0.45)) opts.push([F, why]); }
  const order = shuffle(rng, opts);
  return {
    kind: 'pick', mode, lib: id, op: mode, view: [-1, -0.1, 9.1, 5.1], alt: `The given graph of ${N.gn} against time: heights ${heights(normal(L.f, 'D', lo), lo)} at five equally spaced times.`,
    scene: [...panel(2.4, 2.1, N.gs, [2, 4, 6, 8]), { t: 'curve', pts: pts(normal(L.f, 'D', lo), 2.4, 1.85, lo), c: 'gplot' }],
    opts: order.map(([F]) => F), tags: order.map(([, w]) => w), answer: order.findIndex(([, w]) => w === 'right'),
    prompt: `This is a cart's ${N.gn}, ${N.g}. Which graph can be its <b>${N.rn}</b>, ${N.r}?${mode === 'I' ? ' <span class="hint">(Any constant may be added, so look at the shape, not at how high it sits.)</span>' : ''}`,
    input: { type: 'choice', tiles: true, options: order.map(([F]) => tile(F, lo, N.rs)) },
  };
}
const LEAD = {
  D: { copy: 'That is the shape of the given graph itself. ', neg: 'That one is upside down: where the given graph climbs, its derivative is positive. ', back: 'That goes the other way: its derivative is the given graph. ' },
  I: { copy: 'That is the shape of the given graph itself. ', neg: 'That one is upside down: where the given graph is positive, the antiderivative climbs. ', back: 'That goes the other way: it is the derivative of the given graph. ' },
};
function checkGraphPick(q, a) {
  if (a == null || a < 0) return { incomplete: 'Choose one of the graphs first.' };
  const L = LIB[q.lib], why = `${HOW[q.mode]} ${q.mode === 'D' ? L.dw : L.iw}`;
  return a === q.answer ? { right: true, reason: why } : { right: false, reason: (LEAD[q.mode][q.tags[a]] || '') + why };
}
export const SKX = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const SKC = 2, SKA = 1.5;   // the lower panel: its zero line, and the height of the drawn answer
/** Fit a sketch (heights above the zero line) by the true curve times a positive factor (mode I: plus any constant):
 *  { k: the factor, a: the constant, err: the biggest miss as a part of the curve's own height }. */
export function fit(ys, F, mode) {
  const g = SKX.map(F), n = g.length, my = mode === 'I' ? ys.reduce((p, c) => p + c, 0) / n : 0, mg = mode === 'I' ? g.reduce((p, c) => p + c, 0) / n : 0;
  const gg = g.reduce((p, c) => p + (c - mg) ** 2, 0), k = gg ? g.reduce((p, c, j) => p + (c - mg) * (ys[j] - my), 0) / gg : 0, a = my - k * mg;
  return { k, a, err: k > 0 ? Math.max(...ys.map((y, j) => Math.abs((y - a) / k - g[j]))) : Infinity };
}
export const fits = (ys, F, mode) => { const r = fit(ys, F, mode); return r.k >= 0.4 && r.err <= 0.35; };
function graphSketchQ(mode, id, c) {
  const L = LIB[id], N = names(mode, c);
  return {
    kind: 'sketch', mode, lib: id, op: mode, view: [-1.1, -0.4, 9.2, 9.1], alt: `The given graph of ${N.gn} against time: heights ${heights(normal(L.f, 'D'), 0)} at five equally spaced times. Below it, an empty graph to draw on.`,
    scene: [...panel(6.7, 1.9, N.gs, SKX.slice(1)), { t: 'curve', pts: pts(normal(L.f, 'D'), 6.7, 1.6), c: 'gplot' }, ...panel(SKC, 2, N.rs, SKX.slice(1))],
    prompt: `The top graph is a cart's ${N.gn}, ${N.g}. Below it, sketch its <b>${N.rn}</b>, ${N.r}. <span class="hint">${mode === 'D' ? 'Only the shape counts: above, below or at zero, rising or falling.' : 'Only the shape counts. It may start at any height, because any constant may be added.'}</span>`,
    input: { type: 'sketch', xs: SKX, y0: SKC - 2, y1: SKC + 2, step: 0.25, start: SKC, aria: 'Graph dot' },
  };
}
function checkGraphSketch(q, ys0) {
  if (!ys0) return { incomplete: 'Drag across the lower graph to sketch it first.' };
  const ys = ys0.map((y) => y - SKC), F = tgt(q.lib, q.mode), L = LIB[q.lib], right = fits(ys, F, q.mode), why = `${HOW[q.mode]} ${q.mode === 'D' ? L.dw : L.iw}`;
  const base = Math.max(-0.45, Math.min(0.45, q.mode === 'I' ? fit(ys, F, 'I').a : 0)) || 0;
  const draw = [{ t: 'curve', pts: pts(F, SKC + (right ? base : 0), SKA), c: 'plot ans' }];
  if (right) return { right, after: draw, reason: why };
  if (ys.every((y) => Math.abs(y) < 0.3)) return { incomplete: 'Move the dots off the zero line to sketch the graph.' };
  const tag = fits(ys, normal(L.f, q.mode), q.mode) ? 'copy' : fits(ys, (x) => -F(x), q.mode) ? 'neg' : fits(ys, normal(q.mode === 'D' ? L.i : L.d, q.mode), q.mode) ? 'back' : '';
  return { right, reveal: draw, reason: (LEAD[q.mode][tag] || '') + why };
}

const CHECK = { tiles: checkBuild, start: checkBuild, rows: checkRows, slip: checkSlip, family: checkFamily, tangent: checkTangent, track: checkTrack, pick: checkGraphPick, sketch: checkGraphSketch };
const check = (q, a) => CHECK[q.kind](q, a);

// ================================================================== numbers without coincidences
const ne = (rng, lo, hi, bad) => { let v; do v = int(rng, lo, hi); while (bad.includes(v)); return v; };
/** c x^p for a derivative: c is never the power, the new power, or what makes the answer's number equal either. */
const dPow = (rng, p) => pow(ne(rng, 2, 9, [p, p - 1]), p);
/** c x^p for an antiderivative with a whole number in the answer (never the old or the new power). */
const iPow = (rng, p) => { const a = ne(rng, 2, 7, [p, p + 1]); return pow(a * (p + 1), p); };
const iPowFrac = (rng, p) => { let c; do c = ne(rng, 2, 9, [p, p + 1]); while (gcd(c, p + 1) !== 1); return pow(c, p); };
const sgn = (rng) => (rng() < 0.5 ? -1 : 1);
const dG = (rng, f, k = ne(rng, 2, 5, [])) => fn(f, ne(rng, 2, 9, [Math.abs(k), 1]), k);
const iG = (rng, f, k = ne(rng, 2, 5, [])) => { const a = ne(rng, 2, 7, [Math.abs(k), Math.abs(k) - 1]); return fn(f, a * Math.abs(k), k); };
const wt = K(1, { w: 1 }), tauK = K(-1, { tau: -1 }), growK = K(1, { k: 1 });
const symb = (f, y, k) => ({ ...fn(f, 1, k), y });
const ctxT = (c) => CTX[c];

/** A level whose kinds take turns; each kind deals its own list over its own count (engine/rand.js dealer). */
function level(id, title, intro, kinds) {
  return {
    id, title, intro, kinds: kinds.map((k) => k.id),
    gen(rng, ctx = {}) {
      const n = ctx.n || 0, k = kinds[n % kinds.length], s = dealer(`${ctx.seed ?? 'calculus'}|${id}|${k.id}`, Math.floor(n / kinds.length))(k.list);
      let q; for (let t = 0; t < 20; t++) {
        q = k.make(s, rng);
        q.key = `${k.id}|${s.id ?? s}|${q.f ? q.f.map((u) => `${u.n[0]}.${u.n[1]}.${u.p}.${u.g ? u.g.f[0] + u.g.k.n.join('.') : ''}`).join(',') : ''}`.slice(0, 80);
        if (q.key !== ctx.prevKey) break;
      }
      q.lv = id;
      q.subject = `${k.id}|${s.id ?? s}`;
      return q;
    },
    check,
  };
}
/** Four different terms for a slip or a set of rows, made by the listed makers. */
const distinct = (make) => { let ts; do ts = make(); while (ts.some((a, i) => ts.some((b, j) => j > i && (eq1(a, b) || eq1(D(a), D(b)))))); return ts; };
const slipKind = (op, x, makers) => ({ id: 'slip', list: makers.map((_, k) => `bad${k}`), make: (s, rng) => { const ts = distinct(() => makers.map((m) => m(rng))); return slipQ(op, x, ts, ts[+s.slice(3)], rng); } });

// ------------------------------------------------------------------ level 1: powers
const TAN1 = [
  { id: 'x-2t2', f: [pow(2, 2)], at: 3, sx: 0.5, sy: 5 }, { id: 'v-20-2t2', c: 'va', f: [T(20), pow(-2, 2)], at: 2, sx: 0.5, sy: 4, hi: 3.16 }, { id: 'x-half-t3', f: [pow([1, 2], 3)], at: 4, sx: 0.5, sy: 5 },
  { id: 'x-9t-t2', f: [pow(9, 1), pow(-1, 2)], at: 6, sx: 1, sy: 4 }, { id: 'v-3t2+4', c: 'va', f: [pow(3, 2), T(4)], at: 1.5, sx: 0.5, sy: 5 }, { id: 'x-9t-t2-early', f: [pow(9, 1), pow(-1, 2)], at: 3, sx: 1, sy: 4 },
];
const mech = (s) => (s.c === 'va' ? { L: VX, Rn: AX, name: `the acceleration ${AX}`, un: 'm/s<sup>2</sup>', yl: '{i:v}{s:x} (m/s)' } : { L: X, Rn: VX, name: `the velocity ${VX}`, un: 'm/s', yl: '{i:x} (m)' });
const tangentKind = (list) => ({ id: 'tangent', list, make: (s) => tangentQ({ ...mech(s), xl: '{i:t} (s)', xu: ' s', ...s }) });
const L1 = level('power', 'Derivative of a power', 'The derivative is the slope: how fast something changes. For a power, bring the power down in front, then lower it by 1. Take a sum term by term; a constant does not change, so its derivative is 0.', [
  { id: 'tiles', list: [['xv', 2], ['fD', 5], ['va', 3], ['xv', 4], ['pF', 2], ['fD', 3], ['va', 2], ['xv', 3]].map(([c, p]) => ({ id: `${c}${p}`, c, p })), make: (s, rng) => tilesQ(CTX[s.c], dPow(rng, s.p), rng) },
  tangentKind(TAN1),
  { id: 'rows', list: [{ id: 'x32', c: 'xv', p: [3, 2, 1, 0] }, { id: 'f42', c: 'fD', p: [4, 2, 1, 0] }, { id: 'v32', c: 'va', p: [3, 2, 1, 0] }, { id: 'x43', c: 'xv', p: [4, 3, 1, 0] }, { id: 'f53', c: 'fD', p: [5, 3, 1, 0] }],
    make(s, rng) {
      const c = CTX[s.c], ts = distinct(() => { const v = s.p.map((p, k) => { const t = p > 1 ? dPow(rng, p) : pow(ne(rng, 2, 9, []), p); return k && k < 3 && rng() < 0.4 ? neg(t) : t; }); return Math.abs(v[2].n[0]) === Math.abs(v[3].n[0]) ? [v[0], v[0]] : v; });
      const r = ts.map(D).filter(Boolean);
      return rowsQ('D', c.x, ts, rng, `${c.given} ${big(`${c.L} = ${sum(ts, c.x)}`)} ${c.units ? `<span class="hint">${c.units}</span> ` : ''}Find ${c.ask}, term by term.`, `${c.Rn} = ${sum(r, c.x)}`);
    } },
  slipKind('D', 't', [(g) => dPow(g, 4), (g) => dPow(g, 2), (g) => pow(ne(g, 2, 9, []), 1), (g) => T(ne(g, 2, 9, []))]),
]);

// ------------------------------------------------------------------ level 2: sin and cos
const symTiles = (id, list) => ({ id, list, make: (s, rng) => tilesQ(CTX[s.c], s.t, rng) });
const L2 = level('trig', 'Derivative of sin and cos', `The derivative of sin is cos; the derivative of cos is −sin. When there is a constant inside, as in sin(${it('ωt')}), it comes out in front as a factor: a faster oscillation has a steeper graph.`, [
  { id: 'tiles', list: [['xv', 'sin'], ['va', 'cos'], ['fD', 'sin'], ['xv', 'cos'], ['va', 'sin'], ['fD', 'cos']].map(([c, f]) => ({ id: c + f, c, f })), make: (s, rng) => tilesQ(CTX[s.c], dG(rng, s.f), rng) },
  { id: 'track', list: TRACKS, make: (s) => trackQ(s) },
  symTiles('symbols', [{ id: 'xAcos', c: 'xv', t: symb('cos', { A: 1 }, wt) }, { id: 'xAsin', c: 'xv', t: symb('sin', { A: 1 }, wt) }, { id: 'vcos', c: 'va', t: symb('cos', { v0: 1 }, wt) }, { id: 'vsin', c: 'va', t: symb('sin', { v0: 1 }, wt) }]),
  { id: 'rows', list: ['sin', 'cos'], make: (s, rng) => { const k = ne(rng, 2, 5, []), k2 = ne(rng, 2, 6, [k]); const o = s === 'sin' ? 'cos' : 'sin'; return rowsQ('D', 't', shuffle(rng, [fn(s, 1, 1), fn(s, 1, k), fn(o, 1, k), dG(rng, o, k2)]), rng, 'Match each one with its derivative.'); } },
  slipKind('D', 't', [(g) => dG(g, 'sin'), (g) => dG(g, 'cos'), (g) => fn('cos', 1, ne(g, 2, 5, [])), (g) => fn('sin', 1, ne(g, 2, 5, []))]),
]);

// ------------------------------------------------------------------ level 3: exponentials
const expN = (n, A, q) => ({ f: [fn('exp', A, [n, q])] });
const TAN3 = [
  { id: 'v24', c: 'va', ...expN(-1, 24, 3), at: 0, sx: 1, sy: 4 }, { id: 'v35', c: 'va', ...expN(-1, 35, 5), at: 0, sx: 1, sy: 5 }, { id: 'x10', ...expN(1, 10, 4), at: 0, sx: 1, sy: 10 }, { id: 'v12', c: 'va', ...expN(-1, 12, 4), at: 0, sx: 1, sy: 2 },
];
const L3 = level('exp', 'Derivative of an exponential', `An exponential keeps its form: its slope is proportional to its own height. The constant in the exponent comes out in front, so the derivative of ${nw(`${it('e')}<sup>${it('kt')}</sup>`)} is ${nw(`${it('k')}${it('e')}<sup>${it('kt')}</sup>`)}.`, [
  { id: 'tiles', list: [['xv', -1], ['Nr', 1], ['va', -1], ['fD', 1], ['fD', -1]].map(([c, s]) => ({ id: c + s, c, s })), make: (s, rng) => tilesQ(CTX[s.c], dG(rng, 'exp', s.s * ne(rng, 2, 5, [])), rng) },
  tangentKind(TAN3),
  symTiles('symbols', [{ id: 'vtau', c: 'va', t: symb('exp', { v0: 1 }, tauK) }, { id: 'Nk', c: 'Nr', t: symb('exp', { N0: 1 }, growK) }, { id: 'xtau', c: 'xv', t: symb('exp', { A: 1 }, tauK) }]),
  { id: 'rows', list: ['pos', 'neg'], make: (s, rng) => { const k = ne(rng, 2, 5, []), m = ne(rng, 2, 6, [k]), z = s === 'pos' ? 1 : -1; return rowsQ('D', 't', shuffle(rng, [fn('exp', 1, k), fn('exp', 1, -k), dG(rng, 'exp', z * m)]), rng, 'Match each one with its derivative.'); } },
  slipKind('D', 't', [(g) => dG(g, 'exp'), (g) => dG(g, 'exp', -ne(g, 2, 5, [])), (g) => fn('exp', 1, sgn(g) * ne(g, 2, 6, [])), (g) => dPow(g, 3)]),
]);

// ------------------------------------------------------------------ level 4: antiderivatives of powers
const constPair = (rng, bad) => { const a = ne(rng, 2, 9, bad), b = ne(rng, 2, 9, [...bad, a]); return [a, b]; };
const L4 = level('antipower', 'Antiderivative of a power', `An antiderivative goes backward: from the velocity to the position. Raise the power by 1, then divide by the new power. A constant ${it('C')} may always be added, because its derivative is 0; for a cart, it is where the cart started.`, [
  { id: 'tiles', list: [['vx', 2], ['fI', 3], ['av', 1], ['fI', 2, 1], ['vx', 3], ['Fp', 1], ['vx', 1], ['av', 2, 1]].map(([c, p, q]) => ({ id: `${c}${p}${q ? 'q' : ''}`, c, p, q })), make: (s, rng) => tilesQ(CTX[s.c], (s.q ? iPowFrac : iPow)(rng, s.p), rng) },
  { id: 'family', list: [1, 2, 3].map((p) => ({ id: `p${p}`, p })), make: (s, rng) => { const t = iPow(rng, s.p), F = I(t), [a, b] = constPair(rng, [Math.abs(F.n[0]), s.p]); return familyQ(t, 't', shuffle(rng, [[{ ...t, p: s.p + 1 }], [D(t)], [F, pow(a, 1)]].filter(([e]) => e)).slice(0, 2), [a, b], rng); } },
  { id: 'rows', list: [{ id: 'v21', c: 'vx', p: [2, 1, 0] }, { id: 'f31', c: 'fI', p: [3, 1, 0] }, { id: 'a32', c: 'av', p: [3, 2, 0] }, { id: 'f42', c: 'fI', p: [4, 2, 0] }],
    make(s, rng) {
      const c = CTX[s.c], ts = distinct(() => s.p.map((p, k) => { const t = p ? iPow(rng, p) : T(ne(rng, 2, 9, [])); return k && rng() < 0.4 ? neg(t) : t; }));
      return rowsQ('I', c.x, ts, rng, `${c.given} ${big(`${c.L} = ${sum(ts, c.x)}`)} ${c.units ? `<span class="hint">${c.units}</span> ` : ''}Find ${c.ask}, term by term. (One constant, + ${it('C')}, goes on at the end.)`, `${c.Rn} = ${sum(ts.map(I), c.x)} + ${it('C')}`);
    } },
  { id: 'start', list: [1, 2, 3].map((p) => ({ id: `p${p}`, p })), make: (s, rng) => { const t = iPow(rng, s.p), F = I(t); return startQ(t, ne(rng, 2, 9, [F.n[0], t.n[0], s.p, s.p + 1]) * sgn(rng), rng); } },
  slipKind('I', 't', [(g) => iPow(g, 3), (g) => iPow(g, 2), (g) => iPow(g, 1), (g) => T(ne(g, 2, 9, []))]),
]);

// ------------------------------------------------------------------ level 5: antiderivatives of sin, cos, exp
const L5 = level('antitrig', 'Antiderivative of sin, cos and exponentials', `Go backward: the antiderivative of cos is sin, and the antiderivative of sin is −cos. An exponential keeps its form. Now <b>divide</b> by the constant inside. Take the derivative of your answer to check it.`, [
  { id: 'tiles', list: [['vx', 'cos', 1], ['av', 'sin', 1], ['fI', 'exp', 1], ['vx', 'exp', -1], ['av', 'cos', 1], ['fI', 'sin', 1]].map(([c, f, s]) => ({ id: c + f + s, c, f, s })), make: (s, rng) => tilesQ(CTX[s.c], iG(rng, s.f, s.s * ne(rng, 2, 5, [])), rng) },
  { id: 'family', list: [['cos', 1], ['exp', -1], ['sin', 1], ['exp', 1]].map(([f, s]) => ({ id: f + s, f, s })), make: (s, rng) => { const t = iG(rng, s.f, s.s * ne(rng, 2, 4, [])), F = I(t), [a, b] = constPair(rng, [Math.abs(F.n[0])]); return familyQ(t, 't', shuffle(rng, slips('I', t).slice(0, 3).map((w) => [w.e])).slice(0, 2), [a, b], rng); } },
  symTiles('symbols', [{ id: 'vtau', c: 'vx', t: symb('exp', { v0: 1 }, tauK) }, { id: 'vcos', c: 'vx', t: symb('cos', { v0: 1 }, wt) }, { id: 'vsin', c: 'vx', t: symb('sin', { v0: 1 }, wt) }]),
  { id: 'rows', list: ['sin', 'cos', 'exp'], make: (s, rng) => { const k = ne(rng, 2, 5, []), k2 = ne(rng, 2, 6, [k]); const ts = { sin: () => [iG(rng, 'sin', k), fn('cos', 1, 1), iG(rng, 'exp', k2)], cos: () => [iG(rng, 'cos', k), fn('sin', 1, 1), iG(rng, 'exp', -k2)], exp: () => [fn('exp', 1, k), iG(rng, 'exp', -k2), iG(rng, 'sin', k)] }[s](); return rowsQ('I', 't', shuffle(rng, ts), rng, 'Match each one with an antiderivative.'); } },
  slipKind('I', 't', [(g) => iG(g, 'sin'), (g) => iG(g, 'cos'), (g) => iG(g, 'exp'), (g) => iG(g, 'exp', -ne(g, 2, 5, []))]),
]);

// ------------------------------------------------------------------ level 6: 1/x and ln x
const inv = (c) => pow(c, -1), lnx = (c, k = 1) => fn('ln', c, k);
const mathT = { L: `${it('f')}(${X})`, Rn: frac(fr(it('f')), fr(X)), name: 'the derivative', un: '', yl: '{i:f}({i:x})', xl: '{i:x}', xu: '', x: 'x', lo: 1 };
const TAN6 = [
  { id: 'ln6', f: [lnx(6)], at: 3, sx: 1, sy: 2 }, { id: 'ln8', f: [lnx(8)], at: 5, sx: 1, sy: 3 }, { id: 'inv12', f: [inv(12)], at: 4, sx: 1, sy: 1 }, { id: 'ln10', f: [lnx(10)], at: 4, sx: 1, sy: 4 }, { id: 'inv18', f: [inv(18)], at: 3, sx: 1, sy: 2 },
].map((s) => ({ ...mathT, ...s }));
const c29 = (g) => ne(g, 2, 9, []);
const L6 = level('log', `1 divided by <i>x</i>, and ln <i>x</i>`, `The derivative of ln&thinsp;${X} is 1 divided by ${X}. So the antiderivative of 1 divided by ${X} is ln&thinsp;${X}: the one power that “raise it and divide” cannot do. Here ${X} is always positive.`, [
  { id: 'tiles', list: [{ id: 'ln', k: 0 }, { id: 'lnk', k: 1 }], make: (s, rng) => { const c = c29(rng); return tilesQ(CTX.fD, lnx(c, s.k ? ne(rng, 2, 9, [c]) : 1), rng); } },
  tangentKind(TAN6),
  { id: 'back', list: [{ id: 'inv' }, { id: 'inv2' }, { id: 'invb' }], make: (s, rng) => tilesQ(CTX.fI, s.id === 'inv2' ? pow(c29(rng), -2) : inv(c29(rng)), rng) },
  { id: 'rows', list: ['I', 'D'], make: (s, rng) => { const c = c29(rng), d = ne(rng, 2, 9, [c, 2]); return s === 'I' ? rowsQ('I', 'x', shuffle(rng, [inv(c), pow(d, -2), iPow(rng, 1)]), rng, 'Match each one with an antiderivative.') : rowsQ('D', 'x', shuffle(rng, [lnx(c), inv(d), lnx(ne(rng, 2, 9, [c, d]), ne(rng, 2, 9, [c, d]))]), rng, 'Match each one with its derivative.'); } },
  slipKind('D', 'x', [(g) => lnx(c29(g)), (g) => { const c = c29(g); return lnx(c, ne(g, 2, 9, [c])); }, (g) => inv(c29(g)), (g) => dPow(g, 3)]),
]);
L6.title = '1/x and ln x';

// ------------------------------------------------------------------ level 7: graphs
const gl = (ids) => ids.map((id, k) => ({ id, c: k % 2 ? 'va' : 'xv' }));
const L7 = level('graphs', 'Which graph is it?', `Read slopes, not heights. ${HOW.D} Going backward, ${HOW.I.charAt(0).toLowerCase()}${HOW.I.slice(1)}`, [
  { id: 'pickD', list: gl(['valley', 'ln', 'decay', 'cos', 'up', 'grow', 'hill', 'sin', 'down']), make: (s, rng) => graphPickQ('D', s.id, s.c, rng) },
  { id: 'sketchI', list: gl(['down', 'flatneg', 'cos', 'decay', 'up2', 'flat', 'sin']), make: (s) => graphSketchQ('I', s.id, s.c) },
  { id: 'pickI', list: gl(['inv', 'up2', 'sin', 'flat', 'decay', 'down', 'cos', 'flatneg']), make: (s, rng) => graphPickQ('I', s.id, s.c, rng) },
  { id: 'sketchD', list: gl(['hill', 'sin', 'down', 'valley', 'decay', 'up', 'cos']), make: (s) => graphSketchQ('D', s.id, s.c) },
]);

// ================================================================== one worked example per level (the stuck rule)
const ol = (...s) => `<ol>${s.map((x) => `<li>${x}</li>`).join('')}</ol>`;
const ex = (set, ...s) => `<p><b>Example.</b> ${set}</p>${ol(...s)}`;
const line = (op, t, x = 't') => nw(`${opHtml(op, [t], x)} = ${html(OP[op](t), x)}${plusC(op)}`);
export const WORKED = {
  power: ex(`${nw(`${X} = ${sum([pow(5, 3), pow(-4, 1), T(7)])}`)}. What is ${VX}?`, `${line('D', pow(5, 3))}: the 3 comes down, 3 × 5 = 15, and the power drops to 2.`, `${line('D', pow(-4, 1))}: a straight line's slope.`, `${line('D', T(7))}: a constant does not change.`, `So ${nw(`${VX} = ${sum([pow(15, 2), T(-4)])}`)}.`),
  trig: ex(`${nw(`${X} = ${html(fn('cos', 6, 4))}`)}. What is ${VX}?`, 'The derivative of cos is −sin.', 'The inside, 4<i>t</i>, brings out a factor of 4: 6 × 4 = 24.', `So ${nw(`${VX} = ${html(fn('sin', -24, 4))}`)}. The inside stays 4<i>t</i>.`),
  exp: ex(`${nw(`${VX} = ${html(fn('exp', 7, -2))}`)}. What is ${AX}?`, 'An exponential keeps its form, exponent and all.', 'The constant in the exponent, −2, comes out in front with its sign: 7 × (−2) = −14.', `So ${nw(`${AX} = ${html(fn('exp', -14, -2))}`)}.`),
  antipower: ex(`${nw(`${VX} = ${html(pow(20, 3))}`)}, and the cart starts at ${nw(`${X} = 6 m`)}. What is ${X}?`, 'Raise the power by 1: 3 becomes 4.', 'Divide by the new power: 20 divided by 4 is 5.', `So ${nw(`${X} = ${html(pow(5, 4))} + ${it('C')}`)}. At ${nw(`${it('t')} = 0`)} that is ${it('C')}, so ${nw(`${it('C')} = 6`)} m.`, `Check: ${line('D', pow(5, 4))}.`),
  antitrig: ex(`${nw(`${VX} = ${html(fn('sin', 12, 4))}`)}. What is ${X}?`, 'The antiderivative of sin is −cos.', 'Divide by the constant inside: 12 divided by 4 is 3.', `So ${nw(`${X} = ${html(fn('cos', -3, 4))} + ${it('C')}`)}.`, `Check: ${line('D', fn('cos', -3, 4))}.`),
  log: ex(`${nw(`${it('f')}(${X}) = ${html(inv(6), 'x')}`)}. What is an antiderivative?`, `“Raise the power and divide” fails: the power −1 becomes 0, and nothing can be divided by 0.`, `The function whose slope is 1 divided by ${X} is ln&thinsp;${X}.`, `The 6 stays in front: ${line('I', inv(6), 'x')}.`),
  graphs: ex(`${X}(${it('t')}) climbs quickly, slows to a stop at a peak, then comes back down. What does ${VX}(${it('t')}) look like?`, `Climbing: the slope is positive, so ${VX} is above zero.`, `At the peak the graph is level: ${VX} is zero there.`, `Coming down: the slope is negative, so ${VX} is below zero.`, `So ${VX} starts high, crosses zero at the time of the peak, and goes on down.`),
};

const LEVELS = [L1, L2, L3, L4, L5, L6, L7];
export default {
  id: 'calculus', title: TITLE, levels: LEVELS, stuck: true, noSprint: true,   // (never a Weekly Sprint: its points must not depend on calculus)
  stuckHelp: 'Bring the question you are on to Seth or to the tutors. This drill is optional: nothing here costs you points.',
  worked: (i, q) => WORKED[q.lv],   // (by the question's own level: a page may show only some levels)
};
