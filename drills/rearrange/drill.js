// drills/rearrange/drill.js: "Rearranging equations". The student solves a Physics 1 equation for a named symbol, in
// symbols, by doing the steps: pick what to do to both sides (add, subtract, multiply by, divide by, take the square
// root, swap the sides) and what to do it with (a tile: a term, a factor, a number). The equation updates after each
// move. Right when the symbol stands alone; one move that does not help is forgiven, and swapping the sides is free.
// A classic mistake ends the question at once with its own reason: subtracting something that is multiplied, dividing
// by something that is added, dropping a sign, dividing only one term, multiplying where it should divide (and the
// reverse), a square root too early or term by term, and (pressing Check with t² alone) forgetting the square root.
// After any answer the full chain of a shortest solution is shown.
//
// No page code here: the algebra (rationals, monomials, sums, a square root over a whole side) runs in Node, so the
// tests replay every move. Levels deal their equation/target pairs with the engine's dealer (ctx.deal), so every pair
// comes round before any repeats. A core-skill round may pass ctx.where (core/round.js): only pairs it accepts are dealt.
import { dealer, shuffle, seeded } from '../engine/rand.js';
import { frac, MINUS } from '../engine/math.js';

export const TITLE = 'Rearranging equations';
export const MAX_MOVES = 10;

// ------------------------------------------------------------------ symbols (the course's own)
const I = (s) => `<i>${s}</i>`;
const SYM = {
  v: [I('v'), 'v'], v0: [I('v'), 'v zero', '0'], a: [I('a'), 'a'], t: [I('t'), 't'], x: [I('x'), 'x'], x0: [I('x'), 'x zero', '0'],
  Dx: [`Δ${I('x')}`, 'delta x'], Dt: [`Δ${I('t')}`, 'delta t'], Dv: [`Δ${I('v')}`, 'delta v'], Dy: [`Δ${I('y')}`, 'delta y'],
  Fnet: [I('F'), 'F net', 'net'], m: [I('m'), 'm'], rho: [I('ρ'), 'rho'], V: [I('V'), 'V'], FT: [I('F'), 'F T', I('T')],
  FG: [I('F'), 'F G', I('G')], FN: [I('F'), 'F N', I('N')], fk: [I('f'), 'f k', I('k')], muk: [I('μ'), 'mu k', I('k')],
  g: [I('g'), 'g'], K: [I('K'), 'K'], h: [I('h'), 'h'], d: [I('d'), 'd'], k: [I('k'), 'k'], W: [I('W'), 'W'], F: [I('F'), 'F'],
  p: [I('p'), 'p'], r: [I('r'), 'r'], Pw: [I('P'), 'P'], Us: [I('U'), 'U s', I('s')], ac: [I('a'), 'a c', I('c')],
};
/** A symbol to a power, as HTML (a subscript and a power stack over each other). */
export function symHtml(s, pow = 1) {
  const [base, , sub] = SYM[s];
  const P = Math.abs(pow);
  if (sub && P !== 1) return `${base}<span class="ss"><sup>${P}</sup><sub>${sub}</sub></span>`;
  return base + (sub ? `<sub>${sub}</sub>` : '') + (P !== 1 ? `<sup>${P}</sup>` : '');
}
const symSay = (s, pow = 1) => SYM[s][1] + (Math.abs(pow) === 2 ? ' squared' : '');

// ------------------------------------------------------------------ rationals [p, q], q > 0
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const R = (p, q = 1) => { if (q < 0) { p = -p; q = -q; } const g = gcd(p, q); return [p / g, q / g]; };
const rmul = (a, b) => R(a[0] * b[0], a[1] * b[1]);
const rdiv = (a, b) => R(a[0] * b[1], a[1] * b[0]);
const radd = (a, b) => R(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);

// ------------------------------------------------------------------ monomials { c: [p, q], f: { sym: power } } and sides
// A side is { t: [monomial, ...] (a sum), root: true when the whole side is under a square root }; an equation is [L, R].
const sig = (f) => Object.entries(f).filter(([, p]) => p).sort(([a], [b]) => (a < b ? -1 : 1)).map(([s, p]) => `${s}^${p}`).join(' ');
export const monoKey = (m) => `${m.c[0]}/${m.c[1]}|${sig(m.f)}`;
const mono = (c, f) => ({ c, f: { ...f } });
const unsigned = (m) => mono([Math.abs(m.c[0]), m.c[1]], m.f);
const sameMono = (a, b) => monoKey(a) === monoKey(b);
const has = (m, s) => !!m.f[s];

/** Parse "1/2 m v^2", "Dx Dt^-1", "FT - m g" into a side. */
export function parseSide(str) {
  const t = [];
  for (const raw of str.replace(/\s+-\s+/g, ' + -').split(/\s+\+\s+/)) {
    let s = raw.trim(), sign = 1;
    if (s.startsWith('-')) { sign = -1; s = s.slice(1).trim(); }
    let c = R(sign), f = {};
    for (const tok of s.split(/\s+/)) {
      if (/^\d+(\/\d+)?$/.test(tok)) { const [p, q] = tok.split('/').map(Number); c = rmul(c, R(p, q || 1)); continue; }
      const [sym, pw] = tok.split('^');
      if (!SYM[sym]) throw new Error('rearrange: no symbol ' + sym);
      f[sym] = (f[sym] || 0) + (pw ? Number(pw) : 1);
    }
    t.push(mono(c, f));
  }
  return { t, root: false };
}
export const parseEq = (s) => s.split('=').map(parseSide);

function mulSide(side, X, k) {
  return { root: side.root, t: side.t.map((m) => {
    const f = { ...m.f };
    for (const [s, p] of Object.entries(X.f)) { f[s] = (f[s] || 0) + k * p; if (!f[s]) delete f[s]; }
    return mono(k > 0 ? rmul(m.c, X.c) : rdiv(m.c, X.c), f);
  }) };
}
function addSide(side, X, k) {
  const t = side.t.map((m) => mono(m.c, m.f));
  const j = t.findIndex((m) => sig(m.f) === sig(X.f));
  const c = k > 0 ? X.c : [-X.c[0], X.c[1]];
  if (j >= 0) { t[j].c = radd(t[j].c, c); if (!t[j].c[0]) t.splice(j, 1); } else t.push(mono(c, X.f));
  return { root: side.root, t };
}
function sqrtSide(side) {
  if (side.t.length === 1) {
    const m = side.t[0], [p, q] = m.c, rp = Math.round(Math.sqrt(p)), rq = Math.round(Math.sqrt(q));
    if (p > 0 && rp * rp === p && rq * rq === q && Object.values(m.f).every((x) => x % 2 === 0))
      return { root: false, t: [mono([rp, rq], Object.fromEntries(Object.entries(m.f).map(([s, x]) => [s, x / 2])))] };
  }
  return { root: true, t: side.t.map((m) => mono(m.c, m.f)) };
}

/** Apply one move to an equation (no judging). Move: { op: add|sub|mul|div|sqrt|swap, x: monomial }. */
export function apply(eq, mv) {
  switch (mv.op) {
    case 'swap': return [eq[1], eq[0]];
    case 'sqrt': return eq.map(sqrtSide);
    case 'add': return eq.map((s) => addSide(s, mv.x, 1));
    case 'sub': return eq.map((s) => addSide(s, mv.x, -1));
    case 'mul': return eq.map((s) => mulSide(s, mv.x, 1));
    case 'div': return eq.map((s) => mulSide(s, mv.x, -1));
    default: throw new Error('rearrange: no move ' + mv.op);
  }
}

// ------------------------------------------------------------------ numbers in, for the tests (and nothing else)
const monoVal = (m, vals) => (m.c[0] / m.c[1]) * Object.entries(m.f).reduce((x, [s, p]) => x * vals[s] ** p, 1);
export const sideVal = (side, vals) => { const v = side.t.reduce((x, m) => x + monoVal(m, vals), 0); return side.root ? Math.sqrt(v) : v; };

// ------------------------------------------------------------------ showing it
const SP = ' ';
const numStr = (n) => String(n);
/** The numerator and denominator pieces of a monomial, ignoring its sign. */
function pieces(m) {
  const num = [], den = [];
  if (Math.abs(m.c[0]) !== 1) num.push(numStr(Math.abs(m.c[0])));
  if (m.c[1] !== 1) den.push(numStr(m.c[1]));
  for (const [s, p] of Object.entries(m.f)) (p > 0 ? num : den).push(symHtml(s, p));
  return { num, den, symNum: Object.values(m.f).some((p) => p > 0), symDen: Object.values(m.f).some((p) => p < 0) };
}
/** One term, without its sign: ½ m v² (a number-only denominator goes in front), v² over 2g, 1 over Δt. */
export function termHtml(m) {
  const P = pieces(m);
  if (!P.den.length) return P.num.join(SP) || '1';
  if (!P.symDen && P.symNum) {
    const n = Math.abs(m.c[0]);
    return `${frac(n, m.c[1])}${SP}${Object.entries(m.f).map(([s, p]) => symHtml(s, p)).join(SP)}`;
  }
  return frac(P.num.join(SP) || '1', P.den.join(SP));
}
const denKey = (m) => `${m.c[1]}|${sig(Object.fromEntries(Object.entries(m.f).filter(([, p]) => p < 0)))}`;
/** A side: a sum (positive terms first), one stacked fraction when every term has the same denominator, √ over it all. */
export function sideHtml(side) {
  let t = side.t.slice();
  if (!t.length) return side.root ? '0' : '0';
  if (t[0].c[0] < 0 && t.some((m) => m.c[0] > 0)) t = [...t.filter((m) => m.c[0] > 0), ...t.filter((m) => m.c[0] < 0)];
  const join = (parts) => parts.map((x, k) => (k === 0 ? (t[k].c[0] < 0 ? MINUS : '') + x : ` ${t[k].c[0] < 0 ? MINUS : '+'} ${x}`)).join('');
  let inner;
  const common = t.length > 1 && t.every((m) => denKey(m) === denKey(t[0])) && pieces(t[0]).den.length && pieces(t[0]).symDen;
  if (common) {
    const tops = t.map((m) => { const n = mono([m.c[0], 1], Object.fromEntries(Object.entries(m.f).filter(([, p]) => p > 0))); return termHtml(n); });
    inner = frac(join(tops), pieces(t[0]).den.join(SP));
  } else inner = join(t.map(termHtml));
  return side.root ? `<span class="sqrt"><span class="rad">${inner}</span></span>` : inner;
}
export const eqHtml = (eq) => `<span class="eqn">${sideHtml(eq[0])} = ${sideHtml(eq[1])}</span>`;
/** A tile (or a move's operand), without a sign: −1 keeps its minus. */
export const tileHtml = (X) => (X.c[0] < 0 && !Object.keys(X.f).length ? `${MINUS}1` : termHtml(X));
const tileSay = (X) => {
  if (X.c[0] < 0) return 'minus 1';
  const n = Math.abs(X.c[0]), q = X.c[1];
  const sy = Object.entries(X.f).map(([s, p]) => (p < 0 ? 'over ' : '') + symSay(s, p)).join(' ');
  return [n !== 1 || !sy ? String(n) + (q !== 1 ? ` over ${q}` : '') : q !== 1 ? `1 over ${q}` : '', sy].filter(Boolean).join(' ');
};
const OPWORD = { add: (x) => `Add ${x} to both sides`, sub: (x) => `Subtract ${x} from both sides`, mul: (x) => `Multiply both sides by ${x}`,
  div: (x) => `Divide both sides by ${x}`, sqrt: () => 'Take the square root of both sides', swap: () => 'Swap the two sides' };
export const moveWords = (mv) => OPWORD[mv.op](mv.x ? tileHtml(mv.x) : '');

// ------------------------------------------------------------------ where the symbol is, and how far from alone
/** { si: the side it is on, S, O, T: its term, R: the other terms on that side, n: its power }, or null when it is in
 *  more than one term (or nowhere). */
export function info(eq, tgt) {
  const at = [];
  eq.forEach((side, si) => side.t.forEach((m, ti) => { if (has(m, tgt)) at.push([si, ti]); }));
  if (at.length !== 1) return null;
  const [si, ti] = at[0], S = eq[si], T = S.t[ti];
  return { si, S, O: eq[1 - si], T, R: S.t.filter((_, k) => k !== ti), n: T.f[tgt], root: S.root };
}
export function isAlone(eq, tgt) {
  return eq.some((s) => !s.root && s.t.length === 1 && s.t[0].c[0] === 1 && s.t[0].c[1] === 1 && sig(s.t[0].f) === `${tgt}^1`) && !!info(eq, tgt);
}
/** The squared symbol alone (t² = ...): one square root from done. */
export function squareAlone(eq, tgt) {
  const I0 = info(eq, tgt);
  return !!I0 && !I0.root && !I0.R.length && I0.n === 2 && I0.T.c[0] === 1 && I0.T.c[1] === 1 && Object.keys(I0.T.f).length === 1;
}
/** How much is still in the way: each other term on its side, a minus sign, a number on top and one underneath, each
 *  power of another symbol in its term, being underneath, being squared. A helpful move always makes this smaller. */
export function far(eq, tgt) {
  const I0 = info(eq, tgt);
  if (!I0 || I0.root) return Infinity;
  const { T, R: rest, n } = I0;
  let k = rest.length + (T.c[0] < 0 ? 1 : 0) + (Math.abs(T.c[0]) !== 1 ? 1 : 0) + (T.c[1] !== 1 ? 1 : 0) + (n < 0 ? 1 : 0) + (Math.abs(n) === 2 ? 1 : 0);
  for (const [s, p] of Object.entries(T.f)) if (s !== tgt) k += Math.abs(p);
  return k;
}

// ------------------------------------------------------------------ the tiles: what a move can be done with
/** The pieces on screen: each term (no sign), each symbol, the numbers in the coefficients, the product of what
 *  multiplies (or divides) the symbol's term when that is more than one piece, and −1. In order of appearance. */
export function tiles(eq, tgt) {
  const out = new Map();
  const put = (m) => { if (!out.has(monoKey(m))) out.set(monoKey(m), m); };
  const nums = [];
  for (const side of eq) for (const m of side.t) {
    put(unsigned(m));
    for (const [s, p] of Object.entries(m.f)) put(mono([1, 1], { [s]: Math.abs(p) }));
    if (Math.abs(m.c[0]) !== 1) nums.push(Math.abs(m.c[0]));
    if (m.c[1] !== 1) nums.push(m.c[1]);
  }
  const I0 = info(eq, tgt);
  if (I0 && !I0.root) {
    const up = Object.entries(I0.T.f).filter(([s, p]) => s !== tgt && p > 0), dn = Object.entries(I0.T.f).filter(([s, p]) => s !== tgt && p < 0);
    const P = Math.abs(I0.T.c[0]), Q = I0.T.c[1];
    if (up.length + (P !== 1 ? 1 : 0) >= 2) put(mono([P, 1], Object.fromEntries(up)));
    if (dn.length + (Q !== 1 ? 1 : 0) >= 2) put(mono([Q, 1], Object.fromEntries(dn.map(([s, p]) => [s, -p]))));
  }
  for (const n of nums) put(mono([n, 1], {}));
  put(mono([-1, 1], {}));
  return [...out.values()];
}

// ------------------------------------------------------------------ judging one move
const termIn = (side, X) => side.t.find((m) => sameMono(unsigned(m), X));
/** X divides into m on top (its symbols with at least those powers on top, its number a factor of m's top number). */
function topFactor(m, X) {
  if (X.c[1] !== 1 || X.c[0] < 0 || Math.abs(m.c[0]) % X.c[0]) return false;
  return Object.entries(X.f).every(([s, p]) => p > 0 && (m.f[s] || 0) >= p);
}
/** X is (part of) what divides m: its symbols underneath, its number a factor of m's bottom number. */
function bottomFactor(m, X) {
  if (X.c[1] !== 1 || X.c[0] < 0 || m.c[1] % X.c[0]) return false;
  if (X.c[0] === 1 && !Object.keys(X.f).length) return false;
  return Object.entries(X.f).every(([s, p]) => p > 0 && (m.f[s] || 0) <= -p);
}
const isWhole = (m, X) => sameMono(unsigned(m), X);

/**
 * Judge move mv at equation eq (solving for tgt). spare: whether the one forgiven move is already used.
 * Returns { kind: 'free' | 'ok' | 'spare' | 'miss', eq (after the move, unless a miss), why (a miss's reason, HTML) }.
 */
export function judge(eq, tgt, mv, spare = false) {
  const T0 = symHtml(tgt), I0 = info(eq, tgt);
  if (mv.op === 'swap') return { kind: 'free', eq: apply(eq, mv) };
  if (!I0) return { kind: 'miss', why: `${T0} is in more than one place.` };
  if (eq.some((side) => side.root)) return { kind: 'miss', why: `${T0} already stands alone: there is nothing left to undo.` };
  const { S, T, R: rest, n } = I0, X = mv.x, Xh = X ? tileHtml(X) : '', Th = termHtml(unsigned(T));
  const miss = (why) => ({ kind: 'miss', why });
  const sign = (m) => (m.c[0] < 0 ? -1 : 1);

  if (mv.op === 'sqrt') {
    if (Math.abs(n) !== 2) return miss(`Square root, but nothing about ${T0} is squared: the square root undoes a square, and there is none here.`);
    if (rest.length) return miss(`Square root term by term: the square root of a sum is not the sum of the square roots: √(${sideHtml({ t: S.t, root: false })}) is not ${S.t.map((m) => (isWhole(m, unsigned(T)) ? T0 : `√(${termHtml(unsigned(m))})`)).join(' + ')}. Get ${symHtml(tgt, 2)} alone first, then take the square root.`);
    if (!squareAlone(eq, tgt)) return miss(`Square root too early: get ${symHtml(tgt, 2)} alone first (undo what multiplies or divides it), then take the square root of both sides.`);
    return judged(eq, tgt, mv, spare);
  }

  if (mv.op === 'add' || mv.op === 'sub') {
    const onS = termIn(S, X);
    if (onS) {
      const s = sign(onS);
      if ((mv.op === 'add' && s > 0) || (mv.op === 'sub' && s < 0)) {
        return miss(`Watch the sign: ${s > 0 ? `${Xh} is added` : `${Xh} is subtracted`} on that side, so ${mv.op === 'add' ? 'adding' : 'subtracting'} it ${s > 0 ? 'gives 2' : `gives ${MINUS}2`}${SP}${Xh} instead of 0. To cancel it, ${s > 0 ? 'subtract' : 'add'} it.`);
      }
      return judged(eq, tgt, mv, spare);
    }
    if (has(X, tgt) && !eq.some((side) => termIn(side, X))) return miss(`${Xh} is not added to anything: ${T0} is multiplied in ${Th}. ${mv.op === 'add' ? 'Adding' : 'Subtracting'} it does not take it out of the term. Undo the other terms first, then what multiplies.`);
    const inTerm = [...eq[0].t, ...eq[1].t].find((m) => !isWhole(m, X) && (topFactor(m, X) || bottomFactor(m, X)));
    if (inTerm && !eq.some((side) => termIn(side, X))) {
      const under = bottomFactor(inTerm, X);
      return miss(`${Xh} ${under ? 'divides' : 'multiplies'}: it is part of the term ${termHtml(unsigned(inTerm))}, not added to it. ${mv.op === 'add' ? 'Adding' : 'Subtracting'} ${Xh} does not remove it; to undo ${under ? 'a division, multiply' : 'a product, divide'} both sides by it.`);
    }
    return judged(eq, tgt, mv, spare);
  }

  // multiply or divide
  if (has(X, tgt)) {
    if (mv.op === 'div' && n > 0) return miss(`You want ${T0} alone, not gone: dividing by ${T0} only moves it underneath on the other side.`);
    if (mv.op === 'mul' && n > 0) return miss(`Multiplying by ${T0} puts ${T0} in more places (and makes ${symHtml(tgt, 2)}): it never gets it alone.`);
    if (mv.op === 'div' && n < 0) return miss(`${T0} is already underneath: dividing by it puts ${symHtml(tgt, 2)} underneath. Multiply both sides by ${T0} to get it out from underneath.`);
    return judged(eq, tgt, mv, spare);
  }
  if (X.c[0] < 0) return judged(eq, tgt, mv, spare);
  const added = S.t.length > 1 && S.t.find((m) => isWhole(m, X) && m !== T);
  if (added) return miss(`${Xh} is added, not multiplied: ${mv.op === 'div' ? 'dividing' : 'multiplying'} both sides by it does not remove it. ${sign(added) > 0 ? 'Subtract' : 'Add'} it on both sides instead.`);
  if (topFactor(T, X)) {
    if (mv.op === 'mul') return miss(`${Xh} already multiplies ${T0}: multiplying by it again makes it bigger, not gone. To undo a product, divide both sides by ${Xh}.`);
    if (rest.length && !S.t.every((m) => topFactor(m, X))) {
      return miss(`Dividing only one term: ${Xh} multiplies only ${Th}, and ${rest.map((m) => termHtml(unsigned(m))).join(' and ')} ${rest.length > 1 ? 'are' : 'is'} added on that side. Dividing both sides divides every term, so first move the added ${rest.length > 1 ? 'terms' : 'term'} to the other side, then divide.`);
    }
    return judged(eq, tgt, mv, spare);
  }
  if (bottomFactor(T, X)) {
    if (mv.op === 'div') return miss(`${Xh} already divides here: dividing by it again puts more of it underneath. To undo a division, multiply both sides by ${Xh}.`);
    return judged(eq, tgt, mv, spare);
  }
  return judged(eq, tgt, mv, spare);
}
// a legal move: helpful if it brings the symbol closer to alone; one that does not is forgiven once
function judged(eq, tgt, mv, spare) {
  const next = apply(eq, mv), before = far(eq, tgt), after = far(next, tgt), T0 = symHtml(tgt);
  if (!info(next, tgt)) return { kind: 'miss', why: `That puts ${T0} in more than one place, so it can never stand alone.` };
  if (after < before || isAlone(next, tgt)) return { kind: 'ok', eq: next };
  if (spare) return { kind: 'miss', why: `A second move that does not bring ${T0} any closer to standing alone. Every move should undo something done to ${T0}.` };
  return { kind: 'spare', eq: next, note: `True, but it does not bring ${T0} any closer to standing alone. One such move is forgiven.` };
}

/** Play a list of moves from the start: { eqs (after each move that counted), lines, status: going|solved|miss, why, spare }. */
export function play(eq0, tgt, moves) {
  let eq = eq0, spare = false, status = 'going', why = '', note = '';
  const lines = [{ html: eqHtml(eq0), say: 'Start' }];
  for (const mv of moves) {
    if (status !== 'going') break;
    if (lines.length > MAX_MOVES) { status = 'miss'; why = 'Too many moves: start from the plan below.'; break; }
    const r = judge(eq, tgt, mv, spare);
    note = '';
    if (r.kind === 'miss') { status = 'miss'; why = r.why; lines.push({ html: '', say: moveWords(mv), bad: true }); break; }
    if (r.kind === 'spare') { spare = true; note = r.note; }
    eq = r.eq;
    lines.push({ html: eqHtml(eq), say: moveWords(mv), spare: r.kind === 'spare' });
    if (isAlone(eq, tgt)) status = 'solved';
  }
  return { eq, lines, status, why, spare, note };
}

/** A shortest chain of moves (the plan shown after any answer): the other terms off, a minus sign, out from underneath,
 *  the numbers and symbols that divide and then those that multiply, then the square root. */
export function solve(eq0, tgt) {
  const moves = [];
  let eq = eq0;
  for (let k = 0; k < 10 && !isAlone(eq, tgt); k++) {
    const I0 = info(eq, tgt), { T, R: rest, n } = I0;
    let mv;
    if (rest.length) { const m = rest[0]; mv = { op: m.c[0] > 0 ? 'sub' : 'add', x: unsigned(m) }; }
    else if (n < 0) mv = { op: 'mul', x: mono([1, 1], { [tgt]: -n }) };
    else if (T.c[0] < 0) mv = { op: 'mul', x: mono([-1, 1], {}) };
    else if (T.c[1] !== 1 || Object.entries(T.f).some(([s, p]) => s !== tgt && p < 0)) mv = { op: 'mul', x: mono([T.c[1], 1], Object.fromEntries(Object.entries(T.f).filter(([s, p]) => s !== tgt && p < 0).map(([s, p]) => [s, -p]))) };
    else if (T.c[0] !== 1 || Object.entries(T.f).some(([s, p]) => s !== tgt && p > 0)) mv = { op: 'div', x: mono([T.c[0], 1], Object.fromEntries(Object.entries(T.f).filter(([s, p]) => s !== tgt && p > 0))) };
    else mv = { op: 'sqrt' };
    moves.push(mv);
    eq = apply(eq, mv);
  }
  return moves;
}
/** The target written first: t = ... */
export function answerHtml(eq, tgt) {
  const k = eq.findIndex((s) => !s.root && s.t.length === 1 && sig(s.t[0].f) === `${tgt}^1`);
  return `<span class="eqn">${symHtml(tgt)} = ${sideHtml(eq[1 - k])}</span>`;
}
export function chainHtml(eq0, tgt) {
  const moves = solve(eq0, tgt);
  let eq = eq0;
  const li = moves.map((mv) => { eq = apply(eq, mv); return `<li>${moveWords(mv)}: ${eqHtml(eq)}</li>`; });
  return `<div class="chain"><p><b>One way, in ${moves.length} ${moves.length === 1 ? 'move' : 'moves'}:</b> ${eqHtml(eq0)}</p><ol>${li.join('')}</ol><p>So ${answerHtml(eq, tgt)}.</p></div>`;
}

// ------------------------------------------------------------------ the equations (Physics 1, the course's symbols)
// Each: the equation, its topic (kin: motion, energy, other), and how to make true numbers for the tests (dep: the symbol
// computed from the others).
export const EQS = {
  vdx: { eq: 'v = Dx Dt^-1', topic: 'kin', dep: 'v', f: (o) => o.Dx / o.Dt },
  adv: { eq: 'a = Dv Dt^-1', topic: 'kin', dep: 'a', f: (o) => o.Dv / o.Dt },
  dva: { eq: 'Dv = a Dt', topic: 'kin', dep: 'Dv', f: (o) => o.a * o.Dt },
  fma: { eq: 'Fnet = m a', topic: 'other', dep: 'Fnet', f: (o) => o.m * o.a },
  rho: { eq: 'rho = m V^-1', topic: 'other', dep: 'rho', f: (o) => o.m / o.V },
  fg: { eq: 'FG = m g', topic: 'other', dep: 'FG', f: (o) => o.m * o.g },
  fk: { eq: 'fk = muk FN', topic: 'other', dep: 'fk', f: (o) => o.muk * o.FN },
  wfd: { eq: 'W = F d', topic: 'energy', dep: 'W', f: (o) => o.F * o.d },
  pmv: { eq: 'p = m v', topic: 'other', dep: 'p', f: (o) => o.m * o.v },
  pow: { eq: 'Pw = W Dt^-1', topic: 'energy', dep: 'Pw', f: (o) => o.W / o.Dt },
  elev: { eq: 'FN - m g = m a', topic: 'other', dep: 'FN', f: (o) => o.m * o.a + o.m * o.g },
  usp: { eq: 'Us = 1/2 k x^2', topic: 'energy', dep: 'Us', f: (o) => 0.5 * o.k * o.x ** 2 },
  acc: { eq: 'ac = v^2 r^-1', topic: 'kin', dep: 'ac', f: (o) => o.v ** 2 / o.r },
  ramp: { eq: 'm g h = 1/2 m v^2 + fk d', topic: 'energy', dep: 'h', f: (o) => (0.5 * o.m * o.v ** 2 + o.fk * o.d) / (o.m * o.g) },
  pop: { eq: '1/2 k x^2 = m g h + 1/2 m v^2', topic: 'energy', dep: 'x', f: (o) => Math.sqrt((2 * o.m * o.g * o.h + o.m * o.v ** 2) / o.k) },
  vat: { eq: 'v = v0 + a t', topic: 'kin', dep: 'v', f: (o) => o.v0 + o.a * o.t },
  xvt: { eq: 'x = x0 + v t', topic: 'kin', dep: 'x', f: (o) => o.x0 + o.v * o.t },
  vgt: { eq: 'v = v0 - g t', topic: 'kin', dep: 'v', f: (o) => o.v0 - o.g * o.t },
  dxa: { eq: 'Dx = v0 t + 1/2 a t^2', topic: 'kin', dep: 'Dx', f: (o) => o.v0 * o.t + 0.5 * o.a * o.t ** 2 },
  ftup: { eq: 'FT - m g = m a', topic: 'other', dep: 'FT', f: (o) => o.m * o.a + o.m * o.g },
  ftdn: { eq: 'm g - FT = m a', topic: 'other', dep: 'FT', f: (o) => o.m * o.g - o.m * o.a },
  ffk: { eq: 'F - fk = m a', topic: 'other', dep: 'F', f: (o) => o.m * o.a + o.fk },
  fall: { eq: 'Dy = 1/2 g t^2', topic: 'kin', dep: 'Dy', f: (o) => 0.5 * o.g * o.t ** 2 },
  rest: { eq: 'Dx = 1/2 a t^2', topic: 'kin', dep: 'Dx', f: (o) => 0.5 * o.a * o.t ** 2 },
  vsq: { eq: 'v^2 = v0^2 + 2 a Dx', topic: 'kin', dep: 'v', f: (o) => Math.sqrt(o.v0 ** 2 + 2 * o.a * o.Dx) },
  ke: { eq: 'K = 1/2 m v^2', topic: 'energy', dep: 'K', f: (o) => 0.5 * o.m * o.v ** 2 },
  circ: { eq: 'Fnet = m v^2 r^-1', topic: 'other', dep: 'Fnet', f: (o) => (o.m * o.v ** 2) / o.r },
  drop: { eq: 'm g h = 1/2 m v^2', topic: 'energy', dep: 'h', f: (o) => (0.5 * o.v ** 2) / o.g },
  slide: { eq: 'muk m g d = 1/2 m v^2', topic: 'energy', dep: 'd', f: (o) => (0.5 * o.v ** 2) / (o.muk * o.g) },
  spring: { eq: '1/2 k x^2 = 1/2 m v^2', topic: 'energy', dep: 'v', f: (o) => Math.sqrt((o.k * o.x ** 2) / o.m) },
  launch: { eq: 'm g h = 1/2 k x^2', topic: 'energy', dep: 'h', f: (o) => (0.5 * o.k * o.x ** 2) / (o.m * o.g) },
  hill: { eq: '1/2 m v0^2 = m g h + 1/2 m v^2', topic: 'energy', dep: 'v0', f: (o) => Math.sqrt(o.v ** 2 + 2 * o.g * o.h) },
};
const P = (e, t) => ({ id: `${e}:${t}`, e, t, topic: EQS[e].topic });
export const PAIRS = {
  one: [P('vdx', 'Dx'), P('vdx', 'Dt'), P('adv', 'Dv'), P('adv', 'Dt'), P('dva', 'a'), P('dva', 'Dt'), P('fma', 'a'), P('fma', 'm'),
    P('rho', 'm'), P('rho', 'V'), P('fg', 'm'), P('fg', 'g'), P('fk', 'muk'), P('fk', 'FN'), P('wfd', 'd'), P('wfd', 'F'), P('pmv', 'v'), P('pmv', 'm'),
    P('pow', 'W'), P('pow', 'Dt')],
  two: [P('vat', 'a'), P('vat', 't'), P('vat', 'v0'), P('xvt', 't'), P('xvt', 'v'), P('xvt', 'x0'), P('vgt', 't'), P('vgt', 'v0'), P('dxa', 'a'), P('dxa', 'v0'),
    P('ftup', 'FT'), P('ftup', 'a'), P('ftdn', 'FT'), P('ffk', 'fk'), P('ffk', 'a'), P('elev', 'FN'), P('elev', 'a')],
  roots: [P('fall', 't'), P('fall', 'g'), P('rest', 't'), P('rest', 'a'), P('vsq', 'a'), P('vsq', 'Dx'), P('vsq', 'v0'), P('vsq', 'v'),
    P('ke', 'v'), P('ke', 'm'), P('circ', 'v'), P('circ', 'r'), P('usp', 'x'), P('usp', 'k'), P('acc', 'v'), P('acc', 'r')],
  energy: [P('drop', 'v'), P('drop', 'h'), P('slide', 'd'), P('slide', 'v'), P('slide', 'muk'), P('spring', 'x'), P('spring', 'v'),
    P('spring', 'k'), P('launch', 'x'), P('launch', 'h'), P('hill', 'v'), P('hill', 'h'), P('ramp', 'fk'), P('ramp', 'd'), P('pop', 'x'), P('pop', 'k')],
};

// ------------------------------------------------------------------ one question
export function makeQuestion(pair) {
  const eq0 = parseEq(EQS[pair.e].eq), tgt = pair.t;
  const T0 = symHtml(tgt);
  return {
    key: pair.id, id: pair.id, eqId: pair.e, topic: pair.topic, tgt,
    prompt: `Solve for ${T0}: get ${T0} alone on one side.`,
    alt: 'An equation to rearrange',
    input: {
      type: 'steps', start: eqHtml(eq0), target: T0, targetSay: symSay(tgt),
      /** the page asks this after every move: the lines so far, the tiles for the next move, and how it stands */
      play: (moves) => {
        const r = play(eq0, tgt, moves);
        return { lines: r.lines, status: r.status, note: r.note,
          tiles: r.status === 'going' ? tiles(r.eq, tgt).map((x) => ({ id: monoKey(x), html: tileHtml(x), say: tileSay(x), x })) : [],
          canRoot: true };
      },
    },
    eq0,
  };
}

function check(q, a) {
  const moves = a && Array.isArray(a.moves) ? a.moves : [];
  if (!moves.length) return { incomplete: `Pick a move first: what to do to both sides, then what to do it with.` };
  const r = play(q.eq0, q.tgt, moves), T0 = symHtml(q.tgt), plan = chainHtml(q.eq0, q.tgt);
  if (r.status === 'solved') {
    const n = r.lines.length - 1 - r.lines.filter((l) => /^Swap/.test(l.say)).length;
    return { right: true, reason: `${T0} stands alone in ${n} ${n === 1 ? 'move' : 'moves'}${r.spare ? ' (one of them did not help, and was forgiven)' : ''}. ${plan}` };
  }
  if (r.status === 'miss') return { right: false, reason: `${r.why} ${plan}` };
  if (squareAlone(r.eq, q.tgt)) return { right: false, reason: `Forgetting the square root: ${symHtml(q.tgt, 2)} stands alone, but the question asks for ${T0}. Take the square root of both sides. ${plan}` };
  return { right: false, reason: `Not finished: ${T0} does not stand alone yet. ${plan}` };
}

/**
 * Dealing so that the same equation never comes twice in a row. Each deck holds every pair once; within a deck, and where
 * one deck meets the next, neighbors are different equations and (when it can be had) ask for different symbols.
 */
const deckMemo = new Map();
function deck(seed, use, b) {
  const key = `${seed}|${use.map((p) => p.id).join(',')}|${b}`;
  if (deckMemo.has(key)) return deckMemo.get(key);
  const prev = b > 0 ? deck(seed, use, b - 1).at(-1) : null;
  const left = shuffle(seeded(`rearrange-deck|${seed}|${use.length}|${b}`), use), out = [];
  let last = prev;
  while (left.length) {
    const count = (e) => left.filter((p) => p.e === e).length;
    const ok = left.filter((p) => !last || p.e !== last.e);
    const pool = ok.length ? ok : left;
    const most = Math.max(...pool.map((p) => count(p.e)));   // the equation with the most pairs left goes first: no dead end
    const cands = pool.filter((p) => count(p.e) === most);
    const pick = cands.find((p) => !last || p.t !== last.t) || cands[0];
    out.push(pick); left.splice(left.indexOf(pick), 1); last = pick;
  }
  if (deckMemo.size > 400) deckMemo.clear();
  deckMemo.set(key, out);
  return out;
}
export const dealPair = (seed, use, n) => deck(seed, use, Math.floor(n / use.length))[n % use.length];

/** A level: deal its pairs (only those ctx.where accepts, in a core-skill round). */
function level(id, title, intro, list) {
  return {
    id, title, intro, pairs: list,
    gen(rng, ctx = {}) {
      const ok = ctx.where ? list.filter((p) => ctx.where({ id: p.id, key: p.id, topic: p.topic, eqId: p.e })) : list;
      const use = ok.length ? ok : list;
      const deal = ctx.deal || dealer(`rearrange|${id}|${ctx.seed ?? ''}`, ctx.n || 0);
      let pair = ctx.seed != null && use.length > 2 ? dealPair(`${ctx.seed}|${id}`, use, ctx.n || 0) : deal(use);
      if (pair.id === ctx.prevKey && use.length > 1) pair = use[(use.indexOf(pair) + 1) % use.length];
      return makeQuestion(pair);
    },
    check,
  };
}

const L1 = level('one', 'Multiply or divide',
  'Undo what is done to the symbol: if it is multiplied, divide both sides; if it is divided, multiply both sides. Always do the same to both whole sides.', PAIRS.one);
const L2 = level('two', 'Add or subtract first',
  'Undo the adding and subtracting first, then the multiplying and dividing. Watch the signs.', PAIRS.two);
const L3 = level('roots', 'Squares and roots',
  'Get the squared symbol alone first; then take the square root of both sides.', PAIRS.roots);
const L4 = level('energy', 'Energy equations',
  'Energy equations: a symbol on both sides, like the mass, cancels when you divide both sides by it.', PAIRS.energy);

export default { id: 'rearrange', title: TITLE, levels: [L1, L2, L3, L4] };
