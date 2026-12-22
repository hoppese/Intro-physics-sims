// drills/vecadd/drill.js: "Vectors: adding". Five levels; each has a question maker (gen) and a checker (check). No page
// code here: the tests run it in Node. Pictures are lists of shapes (see engine/scene.js). Arrows drawn on the grid snap
// their tips to grid corners (slot option `grid` in engine/arrow.js), so a drawn answer is exact or it is not.
import { int, pick, shuffle } from '../engine/rand.js';
import { v, c, i, plain } from '../engine/math.js';
import { dealOne, SYMBOL_FORMS, ANSWER_FORMS, givenLines, vecText, slotEquation, cardText } from '../engine/vform.js';
import { wholeComps, tenthComps, n, lc, gridScene, legs } from '../engine/vecs.js';

export const TITLE = 'Vectors: adding';
const slot = (L) => `<span class="slot">${L}</span>`;
const card = (id, html) => ({ id, html, short: plain(html).replace(/−/g, 'minus ') });
/** The Given block for vectors drawn on the grid (nothing stated in symbols). */
const picGiven = (names, unit = 'm') => [{ note: true, html: `Read ${names} from the picture.` }, { note: true, html: `Each square is 1 ${unit}.` }];
/** The Given block for vectors stated in symbols, all in the same form; dp decimals. */
const symGiven = (vs, form, unit, dp) => vs.flatMap(([L, p]) => givenLines(L, n(p[0], dp), n(p[1], dp), unit, form));
/** "So R⃗ = ⟨…⟩ m" in the form the answer was asked in (nothing for separate boxes). */
const soVec = (L, p, unit, form, dp = 1) => (form && form !== 'plain' ? ` So ${vecText(L, n(p[0], dp), n(p[1], dp), unit, form)}.` : '');
const add = (...vs) => vs.reduce((s, p) => [s[0] + p[0], s[1] + p[1]], [0, 0]);
const neg = (p) => [-p[0], -p[1]];
const at = (T, p) => [T[0] + p[0], T[1] + p[1]];
const same = (a, p) => !!a && a.x === p[0] && a.y === p[1];
const inBox = (p, R = 6) => Math.abs(p[0]) <= R && Math.abs(p[1]) <= R;
const noOne = (p) => Math.abs(p[0]) !== 1 && Math.abs(p[1]) !== 1; // nothing computed comes out as exactly 1
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const ang = (a, b) => (Math.acos((a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b))) * 180) / Math.PI;
const vtxt = (L, p, unit = 'm', dp = 0) => `${c(L, 'x')} = ${n(p[0], dp)} ${unit}, ${c(L, 'y')} = ${n(p[1], dp)} ${unit}`;
const VIEW = [-7.6, -7.6, 7.6, 7.6];
const given = (T, p, name, cls = 'vec') => ({ t: 'arrow', from: T, to: at(T, p), c: cls, label: `{v:${name}}`, lpos: 0.6, side: p[0] * p[1] > 0 ? 1 : -1 });
const dot = (T) => ({ t: 'circle', at: T, r: 0.12, c: 'obj' });
const MINUS_B = `−${v('B')}`;
const gridHint = 'Drag from a dot: the tip snaps to the corners of the grid. Drag a tip to change it.';

/** Two whole-number vectors from a tail T that make a real triangle (not nearly in line), everything on the grid. */
function pairOnGrid(rng, ok = () => true) {
  for (;;) {
    const A = wholeComps(rng, { lo: 1, hi: 5 }), B = wholeComps(rng, { lo: 1, hi: 5 });
    const T = [int(rng, -3, 3), int(rng, -3, 3)];
    const R = add(A, B), D = add(A, neg(B));
    const a = ang(A, B);
    if (a < 30 || a > 150 || cross(A, B) === 0) continue;
    if (!R[0] || !R[1] || !D[0] || !D[1] || !noOne(R) || !noOne(D)) continue;
    if (![at(T, A), at(T, B), at(T, R), at(T, D), at(at(T, A), neg(B))].every((p) => inBox(p))) continue;
    if (!ok(A, B, T)) continue;
    return { A, B, T };
  }
}

// ------------------------------------------------------------------ level 1: tip to tail
const L1 = {
  id: 'tiptail', title: 'Tip to tail',
  intro: `To add ${v('A')} + ${v('B')}, slide ${v('B')} (without turning it) so its tail sits on the tip of ${v('A')}. The sum ${v('R')} runs from the tail of ${v('A')} to the tip of the moved ${v('B')}.`,
  gen(rng) {
    const { A, B, T } = pairOnGrid(rng);
    return {
      key: `${T}|${A}|${B}`, A, B, T, R: add(A, B), form: 'pic', given: picGiven(`${v('A')} and ${v('B')}`),
      prompt: `You walk ${v('A')}, then ${v('B')}. Draw a copy of ${v('B')} starting at the tip of ${v('A')}, then draw the sum ${v('R')} = ${v('A')} + ${v('B')} from the tail of ${v('A')}.`,
      view: VIEW,
      scene: [...gridScene(7, false), given(T, A, 'A'), given(T, B, 'B', 'mute')],
      input: { type: 'arrows', slots: [
        { id: 'b', at: at(T, A), grid: 1, maxLen: 13, name: '{v:B}', aria: 'The copy of B at the tip of A' },
        { id: 'r', at: T, grid: 1, maxLen: 13, name: '{v:R}', aria: 'The sum R from the tail of A' },
      ], hint: 'First drag from the dot at the tip of A to draw the copy of B there; then drag from the tail of A to draw R. Tips snap to the grid.' },
    };
  },
  check(q, a) {
    if (!a?.b || !a?.r) return { incomplete: `Draw both arrows first: the copy of ${v('B')} at the tip of ${v('A')}, and the sum ${v('R')}.` };
    const { A, B, T, R } = q, okB = same(a.b, B), okR = same(a.r, R);
    const reveal = [{ t: 'arrow', from: at(T, A), to: at(T, R), c: 'ans', label: '{v:B}', lpos: 0.55 }, { t: 'arrow', from: T, to: at(T, R), c: 'ans', label: '{v:R}', lpos: 0.45, side: -1 }];
    const after = [{ t: 'arrow', from: at(T, B), to: at(T, R), c: 'mute', dash: true, w: 2 }];
    const say = `${v('R')} goes from the tail of ${v('A')} to the tip of the moved ${v('B')}: ${vtxt('R', R)}. (Adding in the other order, dashed, ends at the same place.)`;
    if (okB && okR) return { right: true, reason: say, after };
    let lead = '';
    if (same(a.b, neg(B))) lead = `The copy of ${v('B')} must point the same way as ${v('B')}: moving a vector never turns it. `;
    else if (!okB) lead = `The copy of ${v('B')} must have the same components as ${v('B')}. `;
    else if (same(a.r, add(A, neg(B))) || same(a.r, add(B, neg(A)))) lead = 'That arrow is a difference, not the sum. ';
    else if (same(a.r, B)) lead = `${v('R')} ends at the tip of the moved ${v('B')}, not of the original. `;
    else lead = `The copy of ${v('B')} is right; ${v('R')} ends at its tip. `;
    return { right: false, reason: lead + say, reveal, after };
  },
};

// ------------------------------------------------------------------ level 2: add by components
/** A scale that fits every vector (from the origin, or chained tip to tail) inside ±5.4 squares. */
function fitScale(vs) {
  let m = 0, s = [0, 0];
  for (const p of vs) { m = Math.max(m, Math.abs(p[0]), Math.abs(p[1])); s = add(s, p); m = Math.max(m, Math.abs(s[0]), Math.abs(s[1])); }
  return 5.4 / m;
}
const sc = (p, k) => [p[0] * k, p[1] * k];
function chain(vs, names, k, cls = 'ans') {
  let s = [0, 0]; const out = [];
  vs.forEach((p, j) => { const e = add(s, p); out.push({ t: 'arrow', from: sc(s, k), to: sc(e, k), c: cls, dash: true, w: 2.2, label: `{v:${names[j]}}`, lpos: 0.5, side: -1 }); s = e; });
  return out;
}
const L2 = {
  id: 'bycomp', title: 'Add by components',
  intro: `Without a grid to count on, add the parts: ${c('R', 'x')} = ${c('A', 'x')} + ${c('B', 'x')} and ${c('R', 'y')} = ${c('A', 'y')} + ${c('B', 'y')}, signs and all. Never mix an ${i('x')} part with a ${i('y')} part.`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'draw' : 'cards';
    const form = dealOne(ctx, 'add-giv', SYMBOL_FORMS);
    if (kind === 'draw') {
      let A, B, R;
      do { A = wholeComps(rng, { lo: 1, hi: 6 }); B = wholeComps(rng, { lo: 1, hi: 6 }); R = add(A, B); }
      while (!R[0] || !R[1] || !noOne(R) || !inBox(R) || Math.abs(R[0]) === Math.abs(R[1]) || (Math.sign(A[0]) === Math.sign(B[0]) && Math.sign(A[1]) === Math.sign(B[1])) || [A[0], B[0]].includes(R[0]) || [A[1], B[1]].includes(R[1]));
      const T = [0, 0];
      return { key: `draw|${A}|${B}`, kind, A, B, R, T, form,
        given: [...symGiven([['A', A], ['B', B]], form, 'm', 0), { note: true, html: 'Each square is 1 m.' }],
        prompt: `Draw ${v('R')} = ${v('A')} + ${v('B')} from the dot.`,
        view: VIEW, scene: gridScene(7),
        input: { type: 'arrows', slots: [{ id: 'r', at: T, grid: 1, maxLen: 13, name: '{v:R}', aria: 'The sum R' }], hint: gridHint } };
    }
    let A, B, R, vals;
    for (;;) {
      A = tenthComps(rng, { lo: 0.8, hi: 6.5 }); B = tenthComps(rng, { lo: 0.8, hi: 6.5 });
      if (Math.sign(A[0]) === Math.sign(B[0]) && Math.sign(A[1]) === Math.sign(B[1])) continue;
      R = add(A, B).map((t) => Math.round(t * 10) / 10);
      vals = { x: R[0], y: R[1], dx: Math.round((A[0] - B[0]) * 10) / 10, dy: Math.round((A[1] - B[1]) * 10) / 10, mix: Math.round((A[0] + B[1]) * 10) / 10 };
      const all = Object.values(vals);
      if (all.some((t) => Math.abs(t) < 0.3 || Math.abs(t) === 1) || new Set(all.map((t) => t.toFixed(1))).size < all.length || Math.abs(Math.abs(R[0]) - Math.abs(R[1])) < 0.3) continue;
      break;
    }
    const kk = fitScale([A, B]), ans = dealOne(ctx, 'add-ans', ANSWER_FORMS, Math.floor(ctx.n / 2));
    const cards = shuffle(rng, Object.entries(vals).map(([id, t]) => card(id, cardText(n(t, 1), 'm', ans))));
    return { key: `cards|${A}|${B}`, kind, A, B, R, k: kk, form, ans,
      given: symGiven([['A', A], ['B', B]], form, 'm', 1),
      prompt: `Drag the components of ${v('R')} = ${v('A')} + ${v('B')} into the boxes.`,
      view: [-6.6, -6.6, 6.6, 6.6],
      scene: [{ t: 'axes', len: 5.8, both: true }, given([0, 0], sc(A, kk), 'A'), given([0, 0], sc(B, kk), 'B')],
      input: { type: 'sort', cards, equation: slotEquation('R', ans, 'm', 'P', 'Q'), targets: [{ id: 'P', html: 'R x-component' }, { id: 'Q', html: 'R y-component' }], solution: { P: 'x', Q: 'y' }, tray: 'Values (not all are used)' } };
  },
  check(q, a) {
    const { A, B, R } = q;
    if (q.kind === 'draw') {
      if (!a?.r) return { incomplete: 'Draw the sum first: drag from the dot.' };
      const say = `${c('R', 'x')} = ${n(A[0])} m + (${n(B[0])} m) = ${n(R[0])} m and ${c('R', 'y')} = ${n(A[1])} m + (${n(B[1])} m) = ${n(R[1])} m.`;
      const after = [given([0, 0], A, 'A', 'mute'), { t: 'arrow', from: A, to: R, c: 'mute', label: '{v:B}', lpos: 0.6 }];
      if (same(a.r, R)) return { right: true, reason: say, after };
      let lead = '';
      if (same(a.r, add(A, neg(B))) || same(a.r, add(B, neg(A)))) lead = `That is a difference. Add the parts with their signs: a negative part takes away. `;
      else if (same(a.r, [R[1], R[0]])) lead = 'Swapped: the x part goes sideways, the y part up or down. ';
      else if (a.r.x === R[0] || a.r.y === R[1]) lead = 'One component is right; check the signs of the other. ';
      return { right: false, reason: lead + say, reveal: [{ t: 'arrow', from: [0, 0], to: R, c: 'ans', label: '{v:R}', lpos: 'tip' }], after };
    }
    if (!a?.P || !a?.Q) return { incomplete: 'Put a card in both boxes first.' };
    const k = q.k;
    const after = [...chain([A, B], ['A', 'B'], k), { t: 'arrow', from: [0, 0], to: sc(R, k), c: 'ans', label: '{v:R}', lpos: 'tip' }];
    const say = `${c('R', 'x')} = ${n(A[0], 1)} m + (${n(B[0], 1)} m) = ${n(R[0], 1)} m; ${c('R', 'y')} = ${n(A[1], 1)} m + (${n(B[1], 1)} m) = ${n(R[1], 1)} m.${soVec('R', R, 'm', q.ans)}`;
    if (a.P === 'x' && a.Q === 'y') return { right: true, reason: say, after };
    let lead = '';
    if (a.P === 'dx' || a.Q === 'dy') lead = 'That card subtracts. Adding a negative number is what makes a part smaller. ';
    else if (a.P === 'mix' || a.Q === 'mix') lead = `That card adds an ${i('x')} part to a ${i('y')} part: they point in different directions and never mix. `;
    else if (a.P === 'y' && a.Q === 'x') lead = 'Swapped: x first. ';
    return { right: false, reason: lead + say, after };
  },
};

// ------------------------------------------------------------------ level 3: subtraction is adding the opposite
const L3 = {
  id: 'subtract', title: 'Subtract: add the opposite',
  intro: `${v('A')} − ${v('B')} = ${v('A')} + (−${v('B')}): turn ${v('B')} around, then add it tip to tail. When ${v('A')} and ${v('B')} share a tail, ${v('A')} − ${v('B')} runs from the tip of ${v('B')} to the tip of ${v('A')}.`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'tip' : 'direct';
    const { A, B, T } = pairOnGrid(rng);
    const D = add(A, neg(B));
    const base = { key: `${kind}|${T}|${A}|${B}`, kind, A, B, T, D, view: VIEW, form: 'pic', given: picGiven(`${v('A')} and ${v('B')}`), scene: [...gridScene(7, false), given(T, A, 'A'), given(T, B, 'B', 'mute')] };
    if (kind === 'tip') return { ...base,
      prompt: `Draw ${MINUS_B} starting at the tip of ${v('A')}, then draw ${v('D')} = ${v('A')} − ${v('B')} from the tail of ${v('A')}.`,
      input: { type: 'arrows', slots: [
        { id: 'nb', at: at(T, A), grid: 1, maxLen: 13, name: '−{v:B}', aria: 'Minus B at the tip of A' },
        { id: 'd', at: T, grid: 1, maxLen: 13, name: '{v:D}', aria: 'The difference D from the tail of A' },
      ], hint: 'First drag from the dot at the tip of A to draw −B; then drag from the tail of A to draw D. Tips snap to the grid.' } };
    return { ...base,
      prompt: `Draw ${v('D')} = ${v('A')} − ${v('B')} from the dot (the shared tail).`,
      input: { type: 'arrows', slots: [{ id: 'd', at: T, grid: 1, maxLen: 13, name: '{v:D}', aria: 'The difference D' }], hint: gridHint } };
  },
  check(q, a) {
    const { A, B, T, D } = q;
    if (q.kind === 'tip' ? !a?.nb || !a?.d : !a?.d) return { incomplete: q.kind === 'tip' ? `Draw both arrows first: −${v('B')} at the tip of ${v('A')}, and ${v('D')}.` : 'Draw the difference first: drag from the dot.' };
    const ok = same(a.d, D) && (q.kind !== 'tip' || same(a.nb, neg(B)));
    const after = [{ t: 'arrow', from: at(T, B), to: at(T, A), c: 'mute', dash: true, w: 2 }];
    const reveal = [{ t: 'arrow', from: at(T, A), to: at(T, D), c: 'ans', label: '−{v:B}', lpos: 0.55 }, { t: 'arrow', from: T, to: at(T, D), c: 'ans', label: '{v:D}', lpos: 0.5, side: -1 }];
    const say = `${v('D')} = ${v('A')} + (−${v('B')}): ${vtxt('D', D)}. The same arrow (dashed) runs from the tip of ${v('B')} to the tip of ${v('A')}.`;
    if (ok) return { right: true, reason: say, after };
    let lead = '';
    if (q.kind === 'tip' && same(a.nb, B)) lead = `That is ${v('B')} itself: to subtract, turn it around first. `;
    else if (same(a.d, add(A, B))) lead = `That is ${v('A')} + ${v('B')}, the sum. `;
    else if (same(a.d, neg(D))) lead = `That is ${v('B')} − ${v('A')}: the right length, the opposite way. `;
    return { right: false, reason: lead + say, reveal, after };
  },
};

// ------------------------------------------------------------------ level 4: three vectors
const L4 = {
  id: 'three', title: 'Three vectors',
  intro: `Three vectors add the same way: tip to tail, one after another, in any order; or add all the ${i('x')} parts, then all the ${i('y')} parts.`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'draw' : 'cards';
    if (kind === 'draw') {
      let A, B, C, R, T;
      for (;;) {
        A = wholeComps(rng, { lo: 1, hi: 4 }); B = wholeComps(rng, { lo: 1, hi: 4 }); C = wholeComps(rng, { lo: 1, hi: 4 }); R = add(A, B, C);
        T = [int(rng, -2, 2), int(rng, -2, 2)];
        if (!R[0] || !R[1] || !noOne(R) || Math.abs(R[0]) === Math.abs(R[1])) continue;
        const partial = [add(A, B), add(A, C), add(B, C)];
        if (partial.some((p) => p[0] === R[0] && p[1] === R[1]) || [A, B, C].some((p) => p[0] === R[0] && p[1] === R[1])) continue;
        if (![A, B, C, R, add(A, B)].every((p) => inBox(at(T, p)))) continue;
        if (ang(A, B) < 25 || ang(B, C) < 25 || ang(A, C) < 25) continue;
        break;
      }
      return { key: `draw|${T}|${A}|${B}|${C}`, kind, A, B, C, R, T, form: 'pic', given: picGiven(`${v('A')}, ${v('B')} and ${v('C')}`),
        prompt: `Draw ${v('R')} = ${v('A')} + ${v('B')} + ${v('C')} from the dot.`,
        view: VIEW, scene: [...gridScene(7, false), given(T, A, 'A'), given(T, B, 'B'), given(T, C, 'C')],
        input: { type: 'arrows', slots: [{ id: 'r', at: T, grid: 1, maxLen: 13, name: '{v:R}', aria: 'The sum R' }], hint: gridHint } };
    }
    let A, B, C, R, vals;
    for (;;) {
      A = tenthComps(rng, { lo: 0.8, hi: 5.5 }); B = tenthComps(rng, { lo: 0.8, hi: 5.5 }); C = tenthComps(rng, { lo: 0.8, hi: 5.5 });
      R = add(A, B, C).map((t) => Math.round(t * 10) / 10);
      const r1 = (t) => Math.round(t * 10) / 10;
      vals = { x: R[0], y: R[1], lx: r1(A[0] + B[0]), ly: r1(A[1] + B[1]), sx: r1(A[0] + B[0] - C[0]) };
      const all = Object.values(vals);
      if (all.some((t) => Math.abs(t) < 0.3 || Math.abs(t) === 1) || new Set(all.map((t) => t.toFixed(1))).size < all.length || Math.abs(Math.abs(R[0]) - Math.abs(R[1])) < 0.3) continue;
      if ([A, B, C].every((p) => Math.sign(p[0]) === Math.sign(R[0]))) continue; // some part must take away
      break;
    }
    const k = fitScale([A, B, C]), sub = Math.floor(ctx.n / 2);
    const form = dealOne(ctx, 'three-giv', SYMBOL_FORMS, sub), ans = dealOne(ctx, 'three-ans', ANSWER_FORMS, sub);
    const cards = shuffle(rng, Object.entries(vals).map(([id, t]) => card(id, cardText(n(t, 1), 'N', ans))));
    return { key: `cards|${A}|${B}|${C}`, kind, A, B, C, R, k, form, ans,
      given: symGiven([['A', A], ['B', B], ['C', C]], form, 'N', 1),
      prompt: `Three forces act on a crate. Drag the components of the net force ${v('R')} into the boxes.`,
      view: [-6.6, -6.6, 6.6, 6.6],
      scene: [{ t: 'axes', len: 5.8, both: true }, given([0, 0], sc(A, k), 'A'), given([0, 0], sc(B, k), 'B'), given([0, 0], sc(C, k), 'C')],
      input: { type: 'sort', cards, equation: slotEquation('R', ans, 'N', 'P', 'Q'), targets: [{ id: 'P', html: 'R x-component' }, { id: 'Q', html: 'R y-component' }], solution: { P: 'x', Q: 'y' }, tray: 'Values (not all are used)' } };
  },
  check(q, a) {
    const { A, B, C, R } = q;
    if (q.kind === 'draw') {
      if (!a?.r) return { incomplete: 'Draw the sum first: drag from the dot.' };
      const T = q.T, after = chain([A, B, C], ['A', 'B', 'C'], 1, 'mute').map((s) => ({ ...s, from: at(T, s.from), to: at(T, s.to) }));
      const say = `Tip to tail, ${v('A')} then ${v('B')} then ${v('C')} (dashed): ${vtxt('R', R)}.`;
      if (same(a.r, R)) return { right: true, reason: say, after };
      let lead = '';
      for (const [p, w] of [[add(A, B), v('C')], [add(A, C), v('B')], [add(B, C), v('A')]]) if (same(a.r, p)) lead = `That leaves out ${w}. `;
      if (!lead && [add(A, B, neg(C)), add(A, neg(B), C), add(neg(A), B, C)].some((p) => same(a.r, p))) lead = 'One of the three was turned around: add each one as it points. ';
      return { right: false, reason: lead + say, reveal: [{ t: 'arrow', from: q.T, to: at(q.T, R), c: 'ans', label: '{v:R}', lpos: 'tip' }], after };
    }
    if (!a?.P || !a?.Q) return { incomplete: 'Put a card in both boxes first.' };
    const k = q.k;
    const after = [...chain([A, B, C], ['A', 'B', 'C'], k), { t: 'arrow', from: [0, 0], to: sc(R, k), c: 'ans', label: '{v:R}', lpos: 'tip' }];
    const say = `${c('R', 'x')} = ${n(A[0], 1)} + (${n(B[0], 1)}) + (${n(C[0], 1)}) = ${n(R[0], 1)} N; ${c('R', 'y')} = ${n(A[1], 1)} + (${n(B[1], 1)}) + (${n(C[1], 1)}) = ${n(R[1], 1)} N.${soVec('R', R, 'N', q.ans)}`;
    if (a.P === 'x' && a.Q === 'y') return { right: true, reason: say, after };
    let lead = '';
    if (a.P === 'lx' || a.Q === 'ly') lead = `That card leaves out ${v('C')}. `;
    else if (a.P === 'sx') lead = `That card subtracts ${c('C', 'x')}; add it with its sign. `;
    else if (a.P === 'y' && a.Q === 'x') lead = 'Swapped: x first. ';
    return { right: false, reason: lead + say, after };
  },
};

// ------------------------------------------------------------------ level 5: make the sum zero (the balancing force)
const L5 = {
  id: 'zero', title: 'Make the sum zero',
  intro: `An object at rest (or at steady velocity) has net force zero. The force that balances the others is the <b>opposite</b> of their sum: same magnitude, pointing the other way. Tip to tail, all the forces close up into a loop.`,
  gen(rng, ctx) {
    const three = ctx.n % 2 === 1, P = [0, 0];
    let Fs, S, E;
    for (;;) {
      Fs = (three ? [0, 1, 2] : [0, 1]).map(() => wholeComps(rng, { lo: 1, hi: three ? 4 : 5 }));
      S = add(...Fs); E = neg(S);
      if (!E[0] || !E[1] || !noOne(E) || !inBox(E) || Math.abs(E[0]) === Math.abs(E[1])) continue;
      if (Fs.some((f) => (f[0] === E[0] && f[1] === E[1]) || (f[0] === -E[0] && f[1] === -E[1]))) continue;
      if (Fs.some((f, j) => Fs.some((g, k) => k > j && ang(f, g) < 30))) continue;
      if (!inBox(S, 7) || !inBox(add(Fs[0], Fs[1]), 7) || Fs.some((f) => ang(f, E) < 25)) continue;
      break;
    }
    const m = Fs.length + 1, names = Fs.map((_, j) => `{v:F}{s:${j + 1}}`);
    const nm = (j) => `${v('F')}<sub>${j}</sub>`;
    return {
      key: `${Fs.join('|')}`, Fs, S, E, P, m, form: 'pic', given: picGiven(Fs.map((_, j) => nm(j + 1)).join(' and ').replace(/ and (?=.* and )/g, ', '), 'N'),
      prompt: `A ring is held at rest by ${m} ropes. The forces ${Fs.map((_, j) => nm(j + 1)).join(' and ').replace(/ and (?=.* and )/g, ', ')} are drawn. Draw ${nm(m)}, the force of the last rope, so the net force is zero.`,
      view: VIEW,
      scene: [...gridScene(7, false), ...Fs.map((f, j) => ({ t: 'arrow', from: P, to: f, c: 'vec', label: names[j], lpos: 'tip' })), { t: 'circle', at: P, r: 0.42, c: 'ringc' }],
      input: { type: 'arrows', slots: [{ id: 'f', at: P, grid: 1, maxLen: 13, name: `{v:F}{s:${m}}`, aria: `The force F ${m}` }], hint: gridHint },
    };
  },
  check(q, a) {
    if (!a?.f) return { incomplete: 'Draw the force first: drag from the ring.' };
    const { Fs, S, E, m } = q;
    // the loop: the given forces tip to tail, then the answer back to the start
    let s = [0, 0]; const after = [];
    Fs.forEach((f, j) => { const e = add(s, f); after.push({ t: 'arrow', from: s, to: e, c: 'mute', dash: true, w: 2 }); s = e; });
    after.push({ t: 'arrow', from: s, to: [0, 0], c: 'ans', dash: true, w: 2.4 });
    const say = `The other forces add up to ${n(S[0])} N in ${i('x')} and ${n(S[1])} N in ${i('y')}, so ${v('F')}<sub>${m}</sub> is the opposite: ${n(E[0])} N in ${i('x')} and ${n(E[1])} N in ${i('y')}. Tip to tail (dashed), the forces make a closed loop.`;
    if (same(a.f, E)) return { right: true, reason: say, after };
    let lead = '';
    if (same(a.f, S)) lead = 'That is the sum of the other forces, which would double the pull, not cancel it. Turn it around. ';
    else if (Fs.some((f) => same(a.f, neg(f)))) lead = 'That balances only one of the forces. It has to cancel all of them together. ';
    return { right: false, reason: lead + say, reveal: [{ t: 'arrow', from: [0, 0], to: E, c: 'ans', label: `{v:F}{s:${m}}`, lpos: 'tip' }], after };
  },
};

export default { id: 'vecadd', title: TITLE, levels: [L1, L2, L3, L4, L5] };
