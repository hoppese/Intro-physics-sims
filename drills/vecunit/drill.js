// drills/vecunit/drill.js: "Vectors: unit vectors". Four levels; each has a question maker (gen) and a checker (check).
// No page code here: the tests run it in Node. Pictures are lists of shapes (see engine/scene.js).
// A unit vector has no unit and magnitude exactly 1; it carries only a direction. Unit vectors get a hat (Â, û, and x̂, ŷ
// for the axes; never i, j with hats), not an arrow. In these pictures the length 1 is drawn as a stated number of squares.
import { int, pick, shuffle, rad, deg, dirOf, angleDiff, offAxis, parseNumber } from '../engine/rand.js';
import { v, c, i, frac, MINUS, hat as hatOf, plain } from '../engine/math.js';
import { n, sf, gridScene, wholeComps, tenthComps, KINDS } from '../engine/vecs.js';
import { dealOne, GIVEN_FORMS, SYMBOL_FORMS, VECTOR_FORMS, MAG_FORMS, XH, YH, givenLines, compsText, vecText, magSym, fieldEquation } from '../engine/vform.js';

export const TITLE = 'Vectors: unit vectors';
const slot = (L) => `<span class="slot">${L}</span>`;
const card = (id, html) => ({ id, html, short: plain(html).replace(/−/g, 'minus ') });
const hat = hatOf;
const ang3 = (x, y) => `⟨${x}, ${y}⟩`;
/** A stacked fraction with its sign in front: −(8 over 10). */
const sfrac = (top, bot, dp = 0, bdp = dp) => `${top < 0 ? MINUS : ''}${frac(n(Math.abs(top), dp), n(bot, bdp))}`;
/** The two parts of a unit vector (or anything without a unit) in form 'ang' ⟨a, b⟩ or 'hat' a x̂ + b ŷ. */
const parts = (a, b, form) => compsText(a, b, '', form);
const r2 = (t) => Math.round(t * 100) / 100;
const fairAngle = (rng, min = 12) => { let a; do a = int(rng, 0, 359); while (offAxis(a) < min || Math.abs(offAxis(a) - 45) < 6); return a; };
const UNITS = ['m', 'N', 'm/s'];

// ------------------------------------------------------------------ level 1: which one has magnitude 1?
const U1 = 5; // squares per unit in level 1's picture
const L1 = {
  id: 'which', title: 'Which has magnitude 1?',
  intro: `A <b>unit vector</b> has magnitude exactly 1 (and no unit): √(${i('x')}<sup>2</sup> + ${i('y')}<sup>2</sup>) = 1. Its components add to 1 only by accident, and a component of 1 does not make the magnitude 1.`,
  gen(rng, ctx = {}) {
    const fmt = dealOne(ctx, 'which-fmt', VECTOR_FORMS);
    for (;;) {
      const a0 = fairAngle(rng);
      const right = [r2(Math.cos(rad(a0))), r2(Math.sin(rad(a0)))];
      if (Math.abs(Math.hypot(...right) - 1) > 0.005) continue;
      // the sum-to-1 trap, the has-a-1 trap, and one that is simply too long or too short
      const p = int(rng, 22, 78) / 100, sumOne = [p, r2(1 - p)].map((t, k) => t * pick(rng, [1, -1]));
      const q = int(rng, 35, 60) / 100, hasOne = shuffle(rng, [1, q]).map((t) => t * pick(rng, [1, -1]));
      const m = pick(rng, [int(rng, 78, 90), int(rng, 112, 126)]) / 100, a3 = fairAngle(rng);
      const off = [r2(m * Math.cos(rad(a3))), r2(m * Math.sin(rad(a3)))];
      const vs = { right, sum: sumOne, one: hasOne, off };
      const mags = Object.values(vs).map((p2) => Math.hypot(...p2)), dirs = Object.values(vs).map((p2) => dirOf(...p2));
      if (mags.slice(1).some((M) => Math.abs(M - 1) < 0.07)) continue;
      if (dirs.some((d, j) => dirs.some((e, k) => k > j && angleDiff(d, e) < 28))) continue;
      if (Object.values(vs).flat().some((t) => t === 0)) continue;
      const names = shuffle(rng, ['a', 'b', 'c', 'd']), ids = Object.keys(vs);
      const byName = Object.fromEntries(ids.map((id, k) => [id, names[k]]));
      const f2 = (t) => n(t, 2);
      const cards = shuffle(rng, ids.map((id) => card(id, vecText(byName[id], f2(vs[id][0]), f2(vs[id][1]), '', fmt))));
      return {
        key: ids.map((id) => vs[id].join(',')).join('|'), vs, byName, fmt,
        prompt: 'Drag the vector with magnitude 1 into the box.',
        given: [{ note: true, html: 'Components to two decimal places, no unit.' }, { note: true, html: `In the picture, length 1 is ${U1} squares.` }],
        view: [-7.4, -7.4, 7.4, 7.4],
        scene: [...gridScene(7, false), { t: 'axes', len: 6.5 }, ...ids.map((id) => ({ t: 'arrow', from: [0, 0], to: [vs[id][0] * U1, vs[id][1] * U1], c: 'vec', label: `{v:${byName[id]}}`, lpos: 'tip' }))],
        input: { type: 'sort', cards, targets: [{ id: 'M', html: 'Magnitude 1' }], solution: { M: 'right' }, tray: 'Vectors' },
      };
    }
  },
  check(q, a) {
    if (!a?.M) return { incomplete: 'Drag one vector into the box first.' };
    const { vs, byName } = q;
    const mag = (id) => `|${v(byName[id])}| = √((${n(vs[id][0], 2)})<sup>2</sup> + (${n(vs[id][1], 2)})<sup>2</sup>) = ${Math.hypot(...vs[id]).toFixed(2)}`;
    const after = [{ t: 'circle', at: [0, 0], r: U1, c: 'ans unitc', dash: true }, { t: 'arrow', from: [0, 0], to: vs.right.map((t) => t * U1), c: 'ans', label: `{v:${byName.right}}`, lpos: 'tip' }];
    const say = `${mag('right')}: its tip is on the circle of radius 1 (dashed).`;
    if (a.M === 'right') return { right: true, reason: say, after };
    const lead = { sum: 'Its components add to 1, but that is not its magnitude: ', one: 'A component of 1 does not make the magnitude 1: ', off: 'Close, but work it out: ' }[a.M];
    return { right: false, reason: `${lead}${mag(a.M)}. The one with magnitude 1: ${say}`, after };
  },
};

// ------------------------------------------------------------------ level 2: the unit vector along A
const TRIPLES = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [7, 24, 25], [12, 16, 20], [20, 21, 29]];
const U2 = 4; // squares per unit when a unit vector is drawn
function tripleVec(rng) {
  const [p, q, m] = pick(rng, TRIPLES), [a, b] = pick(rng, [[p, q], [q, p]]);
  return { x: a * pick(rng, [1, -1]), y: b * pick(rng, [1, -1]), m };
}
const L2 = {
  id: 'build', title: 'Build the unit vector',
  intro: `The unit vector along ${v('A')} is ${hat('A')} = ${frac(v('A'), `|${v('A')}|`)}: divide each component by the magnitude of ${v('A')}. It points the same way as ${v('A')} and has magnitude 1, with no unit.`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'frac' : 'draw', unit = pick(rng, UNITS);
    const form = dealOne(ctx, 'build-giv', SYMBOL_FORMS);
    const { x, y, m } = tripleVec(rng), phi = dirOf(x, y), sc = 6.4 / m;
    const scene = [{ t: 'axes', len: 6.8, both: true },
      ...[-1, 1].flatMap((s) => [{ t: 'line', from: [s * U2, -0.25], to: [s * U2, 0.25], c: 'tick' }, { t: 'line', from: [-0.25, s * U2], to: [0.25, s * U2], c: 'tick' }]),
      { t: 'label', at: [U2, -0.75], s: '1', c: 'tickl' }, { t: 'label', at: [-0.6, U2], s: '1', c: 'tickl' },
      { t: 'arrow', from: [0, 0], to: [x * sc, y * sc], c: 'vec', label: '{v:A}', lpos: 'tip' }];
    const base = { kind, unit, x, y, m, phi, view: [-7.6, -7.6, 7.6, 7.6], scene, form, given: givenLines('A', n(x), n(y), unit, form) };
    if (kind === 'frac') {
      const ans = dealOne(ctx, 'build-ans', VECTOR_FORMS, Math.floor(ctx.n / 2));
      const cards = shuffle(rng, [card('x', `${n(x)} ${unit}`), card('y', `${n(y)} ${unit}`), card('m1', `${m} ${unit}`), card('m2', `${m} ${unit}`), card('s', `${Math.abs(x) + Math.abs(y)} ${unit}`)]);
      return { ...base, key: `frac|${x}|${y}|${unit}`, ans,
        prompt: `Drag cards to build the unit vector ${hat('A')} along ${v('A')}.`,
        given: [...base.given, { note: true, html: `The picture is only for the direction: ${v('A')} is drawn shorter than its real magnitude.` }],
        input: { type: 'sort', cards, equation: ans === 'hat' ? `${hat('A')} = ${frac(slot('P'), slot('Q'))} ${XH} + ${frac(slot('R'), slot('S'))} ${YH}` : `${hat('A')} = ⟨${frac(slot('P'), slot('Q'))}, ${frac(slot('R'), slot('S'))}⟩`,
          targets: [{ id: 'P', html: 'top of the x part' }, { id: 'Q', html: 'bottom of the x part' }, { id: 'R', html: 'top of the y part' }, { id: 'S', html: 'bottom of the y part' }],
          solution: { P: 'x', Q: 'm1', R: 'y', S: 'm2' }, tray: 'Cards (not all are used)' } };
    }
    return { ...base, key: `draw|${x}|${y}`,
      prompt: `Draw the unit vector ${hat('A')} along ${v('A')}, from the dot. (${v('A')} is drawn shorter than its real magnitude, ${m} ${unit}.)`,
      given: [...base.given, { note: true, html: `Length 1 is ${U2} squares (marked on the axes).` }],
      input: { type: 'arrows', slots: [{ id: 'u', at: [0, 0], step: 0.1, minLen: 0.5, maxLen: 7, keyLen: 2, name: '{h:A}', aria: 'The unit vector' }], hint: 'Drag from the dot to draw the arrow; directions snap to 5°. Drag the tip to change it.' } };
  },
  check(q, a) {
    const { x, y, m, unit, phi } = q;
    const ux = x / m, uy = y / m, fm = q.ans || (q.form === 'hat' ? 'hat' : 'ang');
    const after = [{ t: 'circle', at: [0, 0], r: U2, c: 'ans unitc', dash: true }, { t: 'arrow', from: [0, 0], to: [ux * U2, uy * U2], c: 'ans', label: '{h:A}', lpos: 'tip' }];
    const say = `${hat('A')} = ${parts(sfrac(x, m), sfrac(y, m), fm)} = ${parts(n(ux, 2), n(uy, 2), fm)}, and (${n(ux, 2)})<sup>2</sup> + (${n(uy, 2)})<sup>2</sup> = 1.`;
    if (q.kind === 'frac') {
      if (!a || ['P', 'Q', 'R', 'S'].some((k) => !a[k])) return { incomplete: 'Put a card in all four places first.' };
      const mm = (k) => a[k] === 'm1' || a[k] === 'm2';
      const right = a.P === 'x' && a.R === 'y' && mm('Q') && mm('S');
      // the two magnitude cards are alike, so mark whichever way round they went
      if (right) q.input.solution = { P: 'x', Q: a.Q, R: 'y', S: a.S };
      if (right) return { right, reason: say, after };
      let lead = '';
      if (a.Q === 's' || a.S === 's') lead = `Divide by the magnitude, not by the components added: ${Math.abs(x) + Math.abs(y)} ${unit} is longer than ${v('A')}. `;
      else if (mm('P') || mm('R')) lead = 'Upside down: the component goes on top, the magnitude underneath. ';
      else if (a.P === 'y' && a.R === 'x') lead = 'Swapped: the x part uses the x-component. ';
      return { right: false, reason: lead + say, after };
    }
    if (!a?.u) return { incomplete: 'Draw the unit vector first: drag from the dot.' };
    const len = a.u.len / U2, dd = angleDiff(a.u.dir, phi);
    const okDir = dd <= 4, okLen = Math.abs(len - 1) <= 0.1;
    const sayD = `${hat('A')} points along ${v('A')} with length 1 (${U2} squares): it ends on the dashed circle.`;
    if (okDir && okLen) return { right: true, reason: sayD, after };
    let lead = '';
    if (angleDiff(a.u.dir, phi + 180) <= 4) lead = `That points the opposite way: ${hat('A')} points the same way as ${v('A')}. `;
    else if (!okDir) lead = `${hat('A')} must point exactly along ${v('A')}. `;
    else if (len > 1.1) lead = `Too long: a unit vector has magnitude 1, whatever the magnitude of ${v('A')}. `;
    else lead = 'Too short: a unit vector has magnitude 1. ';
    return { right: false, reason: lead + sayD, after };
  },
};

// ------------------------------------------------------------------ level 3: magnitude times unit vector
const L3 = {
  id: 'times', title: 'Magnitude times unit vector',
  intro: `Every vector is its magnitude times its unit vector: ${v('A')} = |${v('A')}| ${hat('A')}. The magnitude (with the unit) says how much; ${hat('A')} says which way.`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'cards' : 'draw', unit = pick(rng, UNITS), sub = Math.floor(ctx.n / 2);
    if (kind === 'cards') {
      const form = dealOne(ctx, 'times-giv', SYMBOL_FORMS, sub), ans = dealOne(ctx, 'times-ans', VECTOR_FORMS, sub);
      let t, s, x, y, M;
      do { const [p, q2, m] = pick(rng, TRIPLES.slice(0, 5)), sw = pick(rng, [0, 1]); s = int(rng, 2, 12) / 10;
        x = (sw ? q2 : p) * s * pick(rng, [1, -1]); y = (sw ? p : q2) * s * pick(rng, [1, -1]); M = m * s; t = [p, q2, m]; x = Math.round(x * 10) / 10; y = Math.round(y * 10) / 10; M = Math.round(M * 10) / 10; }
      while (M < 2 || M > 8);
      const ux = r2(x / M), uy = r2(y / M);
      const cards = shuffle(rng, [card('m', `${M.toFixed(1)} ${unit}`), card('ux', n(ux, 2)), card('uy', n(uy, 2)), card('nux', n(-ux, 2)), card('nuy', n(-uy, 2)), card('s', `${(Math.abs(x) + Math.abs(y)).toFixed(1)} ${unit}`)]);
      const sc = 6 / M;
      return { key: `cards|${x}|${y}|${unit}`, kind, unit, x, y, M, ux, uy, form, ans,
        given: givenLines('A', n(x, 1), n(y, 1), unit, form),
        prompt: `Write ${v('A')} as its magnitude times its unit vector: drag the cards into place.`,
        view: [-7.9, -7.9, 7.9, 7.9],
        scene: [{ t: 'axes', len: 6.6, both: true }, { t: 'arrow', from: [0, 0], to: [x * sc, y * sc], c: 'vec', label: '{v:A}', lpos: 'tip' }], sc,
        input: { type: 'sort', cards, equation: ans === 'hat' ? `${v('A')} = ${slot('P')} (${slot('Q')} ${XH} + ${slot('R')} ${YH})` : `${v('A')} = ${slot('P')} ⟨${slot('Q')}, ${slot('R')}⟩`, targets: [{ id: 'P', html: 'the magnitude' }, { id: 'Q', html: 'the x part of the unit vector' }, { id: 'R', html: 'the y part of the unit vector' }], solution: { P: 'm', Q: 'ux', R: 'uy' }, tray: 'Cards (not all are used)' } };
    }
    let a0, M, ux, uy, tip;
    do { a0 = fairAngle(rng); M = int(rng, 30, 68) / 10; ux = r2(Math.cos(rad(a0))); uy = r2(Math.sin(rad(a0))); tip = [M * ux, M * uy]; }
    while (Math.abs(Math.hypot(ux, uy) - 1) > 0.006 || Math.abs(tip[0]) > 6.6 || Math.abs(tip[1]) > 6.6 || Math.abs(tip[0]) < 1.2 || Math.abs(tip[1]) < 1.2);
    const ms = dealOne(ctx, 'times-sym', MAG_FORMS, sub), uf = dealOne(ctx, 'times-uf', VECTOR_FORMS, sub);
    return { key: `draw|${a0}|${M}|${unit}`, kind, unit, M, ux, uy, tip, ms, uf,
      given: [`${v('A')} = ${magSym('A', ms)} ${hat('A')}`, `${magSym('A', ms)} = ${M.toFixed(1)} ${unit}`, `${hat('A')} = ${parts(n(ux, 2), n(uy, 2), uf)}`, { note: true, html: `Each square is 1 ${unit}.` }],
      prompt: `Draw ${v('A')} from the dot. Within half a square counts.`,
      view: [-7.6, -7.6, 7.6, 7.6], scene: gridScene(7),
      input: { type: 'arrows', slots: [{ id: 'a', at: [0, 0], grid: 0.5, maxLen: 7, name: '{v:A}', aria: 'The vector A' }], hint: 'Drag from the dot: the tip snaps to half squares. Drag the tip to change it.' } };
  },
  check(q, a) {
    const { unit, M, ux, uy } = q;
    if (q.kind === 'cards') {
      if (!a?.P || !a?.Q || !a?.R) return { incomplete: 'Put a card in all three places first.' };
      // Â drawn to the same scale as A: 1/|A| of its length, the same way
      const after = [{ t: 'arrow', from: [0, 0], to: [ux * q.sc, uy * q.sc], c: 'ans', w: 3, label: '{h:A}', lpos: 'tip' }];
      const fm = q.ans || 'ang';
      const say = `|${v('A')}| = √((${n(q.x, 1)})<sup>2</sup> + (${n(q.y, 1)})<sup>2</sup>) = ${M.toFixed(1)} ${unit}, and ${hat('A')} = ${parts(sfrac(q.x, M, 1), sfrac(q.y, M, 1), fm)} = ${parts(n(ux, 2), n(uy, 2), fm)}. The unit goes with the magnitude; ${hat('A')} has none.`;
      if (a.P === 'm' && a.Q === 'ux' && a.R === 'uy') return { right: true, reason: say, after };
      let lead = '';
      if (a.P === 's') lead = 'The magnitude is not the components added: use Pythagoras. ';
      else if (a.P !== 'm') lead = 'The first box is the magnitude, with its unit. ';
      else if ((a.Q === 'uy' || a.Q === 'nuy') && (a.R === 'ux' || a.R === 'nux')) lead = 'Swapped: the x part comes first. ';
      else lead = `Check the signs: ${hat('A')} points the same way as ${v('A')}, so its parts have the same signs as ${v('A')}'s components. `;
      return { right: false, reason: lead + say, after };
    }
    if (!a?.a) return { incomplete: 'Draw the vector first: drag from the dot.' };
    const tip = q.tip, d = Math.hypot(a.a.x - tip[0], a.a.y - tip[1]);
    const fm = q.uf || 'ang';
    const say = `${v('A')} = ${magSym('A', q.ms)} ${hat('A')} = ${compsText(`${M.toFixed(1)} × ${n(ux, 2)}`, `${M.toFixed(1)} × ${n(uy, 2)}`, unit, fm)} = ${compsText(n(tip[0], 1), n(tip[1], 1), unit, fm)}: ${M.toFixed(1)} times as long as ${hat('A')}, the same way.`;
    const after = [{ t: 'arrow', from: [0, 0], to: [ux, uy], c: 'ans', w: 3, label: '{h:A}', lpos: 'tip' }];
    if (d <= 0.5) return { right: true, reason: say, after };
    let lead = '';
    if (Math.hypot(a.a.x - ux, a.a.y - uy) <= 0.6) lead = `That is ${hat('A')} itself. Multiply by the magnitude, ${M.toFixed(1)} ${unit}. `;
    else if (Math.hypot(a.a.x + tip[0], a.a.y + tip[1]) <= 0.5) lead = 'Right length, opposite way: keep the signs of the unit vector. ';
    else if (Math.hypot(a.a.x - tip[1], a.a.y - tip[0]) <= 0.5) lead = 'Swapped: the first number is the x part. ';
    else if (Math.hypot(a.a.x + tip[0], a.a.y - tip[1]) <= 0.5 || Math.hypot(a.a.x - tip[0], a.a.y + tip[1]) <= 0.5) lead = 'One sign is lost. ';
    return { right: false, reason: lead + say, reveal: [{ t: 'arrow', from: [0, 0], to: tip, c: 'ans', label: '{v:A}', lpos: 'tip' }], after };
  },
};

// ------------------------------------------------------------------ level 4: unit vectors along tilted axes (a ramp)
const U4 = 3; // squares per unit on the ramp picture
const DIRS = {
  down: { words: 'down the slope', short: 'down' },
  up: { words: 'up the slope', short: 'up' },
  out: { words: 'square to the slope, away from it', short: 'away' },
  into: { words: 'square to the slope, into it', short: 'into' },
};
export function rampUnits(th, rise) {
  const c0 = Math.cos(rad(th)), s0 = Math.sin(rad(th));
  const up = rise > 0 ? [c0, s0] : [-c0, s0];
  const out = rise > 0 ? [-s0, c0] : [s0, c0];
  return { up, down: [-up[0], -up[1]], out, into: [-out[0], -out[1]] };
}
// each component as an expression in θ: which of cos/sin and its sign
export function exprOf(th, comp) {
  const c0 = Math.cos(rad(th)), s0 = Math.sin(rad(th));
  const f = Math.abs(Math.abs(comp) - c0) < 1e-9 ? 'cos' : Math.abs(Math.abs(comp) - s0) < 1e-9 ? 'sin' : null;
  return (comp < 0 ? 'n' : '') + f;
}
const EXPR = { cos: `cos ${i('θ')}`, sin: `sin ${i('θ')}`, ncos: `${MINUS}cos ${i('θ')}`, nsin: `${MINUS}sin ${i('θ')}` };
function rampPicture(th, rise) {
  const U = rampUnits(th, rise), L = 12;
  const T = [U.up[0] * L, U.up[1] * L], P = [U.up[0] * 7 + U.out[0] * 0.9, U.up[1] * 7 + U.out[1] * 0.9], h = 0.9;
  const corner = (a, b) => [P[0] + U.up[0] * a + U.out[0] * b, P[1] + U.up[1] * a + U.out[1] * b];
  const xs = [0, T[0]], lo = Math.min(...xs) - 1.6, hi = Math.max(...xs) + 1.6;
  const top = T[1] + 2.2;
  // small x-y axes in the empty corner above the low end of the ramp
  const ax = rise > 0 ? [lo + 0.6, top - 2.6] : [hi - 2.8, top - 2.6];
  return {
    P, U, view: [lo, -1.2, hi, top + 0.6], bar: [rise > 0 ? lo + 0.6 : hi - 3.4, top - 4],
    scene: [
      { t: 'line', from: [lo, 0], to: [hi, 0], c: 'ground' },
      { t: 'poly', pts: [[0, 0], T, [T[0], 0]], c: 'ramp' },
      { t: 'arc', at: [0, 0], r: 2.4, a0: rise > 0 ? 0 : 180, a1: rise > 0 ? th : 180 - th, c: 'ang', label: '{i:θ}', lr: 0.6 },
      { t: 'poly', pts: [corner(-h, -h), corner(h, -h), corner(h, h), corner(-h, h)], c: 'block' },
      { t: 'arrow', from: ax, to: [ax[0] + 1.8, ax[1]], c: 'axis', w: 1.6 }, { t: 'label', at: [ax[0] + 2.3, ax[1]], s: '+{i:x}', c: 'axl' },
      { t: 'arrow', from: ax, to: [ax[0], ax[1] + 1.8], c: 'axis', w: 1.6 }, { t: 'label', at: [ax[0], ax[1] + 2.3], s: '+{i:y}', c: 'axl' },
    ],
  };
}
const L4 = {
  id: 'ramp', title: 'Unit vectors on a ramp',
  intro: `On a ramp at angle ${i('θ')}, the unit vector along the slope and the one square to it still have magnitude 1. In the usual ${i('x')}–${i('y')} axes their components are ±cos ${i('θ')} and ±sin ${i('θ')}: the side next to ${i('θ')} gets cos.`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'cards' : 'draw';
    let th; do th = int(rng, 15, 40); while (th === 30);
    const rise = pick(rng, [1, -1]), which = pick(rng, Object.keys(DIRS)), Pic = rampPicture(th, rise), u = Pic.U[which];
    const base = { kind, th, rise, which, u, P: Pic.P, view: Pic.view, scene: Pic.scene,
      given: [`ramp angle ${i('θ')} <span class="gsmall">(marked)</span>`, `+${i('x')}: <span class="gsmall">right</span>`, `+${i('y')}: <span class="gsmall">up</span>`] };
    if (kind === 'cards') {
      const ans = dealOne(ctx, 'ramp-ans', VECTOR_FORMS, Math.floor(ctx.n / 2));
      const cards = shuffle(rng, Object.keys(EXPR).map((k) => card(k, EXPR[k])));
      return { ...base, key: `cards|${th}|${rise}|${which}`, ans,
        prompt: `Build the unit vector ${hat('u')} that points <b>${DIRS[which].words}</b>, in the usual ${i('x')} (right) and ${i('y')} (up) components.`,
        input: { type: 'sort', cards, equation: ans === 'hat' ? `${hat('u')} = (${slot('P')}) ${XH} + (${slot('Q')}) ${YH}` : `${hat('u')} = ⟨${slot('P')}, ${slot('Q')}⟩`, targets: [{ id: 'P', html: 'x part' }, { id: 'Q', html: 'y part' }], solution: { P: exprOf(th, u[0]), Q: exprOf(th, u[1]) }, tray: 'Cards' } };
    }
    return { ...base, key: `draw|${th}|${rise}|${which}`,
      prompt: `Draw the unit vector ${hat('u')} that points <b>${DIRS[which].words}</b>, from the center of the block.`,
      given: [base.given[0], { note: true, html: `Length 1 is ${U4} squares (the bar in the picture).` }],
      // the scale bar sits under the small x-y axes, above the low end of the ramp
      scene: [...Pic.scene, { t: 'line', from: [Pic.bar[0], Pic.bar[1]], to: [Pic.bar[0] + U4, Pic.bar[1]], c: 'track' }, { t: 'label', at: [Pic.bar[0] + U4 / 2, Pic.bar[1] + 0.45], s: 'length 1', c: 'tickl' }],
      input: { type: 'arrows', slots: [{ id: 'u', at: Pic.P, step: 0.1, minLen: 0.5, maxLen: 6, keyLen: 3, name: '{h:u}', aria: 'The unit vector' }], hint: 'Drag from the dot to draw the arrow; directions snap to 5°. Drag the tip to change it.' } };
  },
  check(q, a) {
    const { th, u, which, P } = q, dir = dirOf(...u), U = rampUnits(th, q.rise);
    const after = [{ t: 'arrow', from: P, to: [P[0] + u[0] * U4, P[1] + u[1] * U4], c: 'ans', label: '{h:u}', lpos: 'tip' }];
    const fm = q.ans || 'ang';
    const sayE = `${hat('u')} (${DIRS[which].words}) = ${fm === 'hat' ? `(${EXPR[exprOf(th, u[0])]}) ${XH} + (${EXPR[exprOf(th, u[1])]}) ${YH}` : ang3(EXPR[exprOf(th, u[0])], EXPR[exprOf(th, u[1])])} = ${parts(n(u[0], 2), n(u[1], 2), fm)} for ${i('θ')} = ${th}°.`;
    if (q.kind === 'cards') {
      if (!a?.P || !a?.Q) return { incomplete: 'Put a card in both places first.' };
      const sol = q.input.solution;
      if (a.P === sol.P && a.Q === sol.Q) return { right: true, reason: sayE, after };
      const bare = (k) => k.replace(/^n/, '');
      let lead = '';
      if (bare(a.P) === bare(sol.Q) && bare(a.Q) === bare(sol.P)) lead = `Sine and cosine are swapped: ${which === 'up' || which === 'down' ? 'along the slope, the x part is next to θ (cos)' : 'square to the slope, the y part is the one next to θ (cos)'}. `;
      else lead = `Check the signs: ${DIRS[which].words} goes ${u[0] > 0 ? 'right' : 'left'} and ${u[1] > 0 ? 'up' : 'down'}. `;
      return { right: false, reason: lead + sayE, after };
    }
    if (!a?.u) return { incomplete: 'Draw the unit vector first: drag from the dot.' };
    const len = a.u.len / U4, dd = angleDiff(a.u.dir, dir), okDir = dd <= 4, okLen = Math.abs(len - 1) <= 0.15;
    const sayD = `${hat('u')} points ${DIRS[which].words}, with length 1 (${U4} squares).`;
    if (okDir && okLen) return { right: true, reason: sayD + ' ' + sayE, after };
    let lead = '';
    const near = (w) => angleDiff(a.u.dir, dirOf(...U[w])) <= 6;
    if (!okDir && (which === 'out' && angleDiff(a.u.dir, 90) <= 6 || which === 'into' && angleDiff(a.u.dir, 270) <= 6)) lead = `Square to the slope is tilted by ${i('θ')} from straight ${which === 'out' ? 'up' : 'down'}. `;
    else if (!okDir && (which === 'up' || which === 'down') && (near('out') || near('into'))) lead = 'That is square to the slope; this one runs along it. ';
    else if (!okDir && (which === 'out' || which === 'into') && (near('up') || near('down'))) lead = 'That runs along the slope; this one is square to it. ';
    else if (!okDir && near({ up: 'down', down: 'up', out: 'into', into: 'out' }[which])) lead = 'The opposite way. ';
    else if (okDir) lead = `Right direction; a unit vector's length is 1 (${U4} squares here). `;
    return { right: false, reason: lead + sayD, after };
  },
};

// ------------------------------------------------------------------ level 5: calculate the unit vector (added 2026-12-16)
// From F⃗ given in any form (the picture, separate components, brackets, x̂ and ŷ): F̂ = F⃗ divided by F, written as the
// question asks (brackets or x̂ and ŷ). Alternates: type the two parts, or drag the two right numbers into place.
const near2 = (a, b) => Number.isFinite(a) && Math.abs(a - b) <= 0.012;
const L5 = {
  id: 'calc', title: 'Calculate the unit vector',
  intro: `To find the unit vector along ${v('F')}: first its magnitude ${i('F')} = √(${c('F', 'x')}<sup>2</sup> + ${c('F', 'y')}<sup>2</sup>), then divide each component by it: ${hat('F')} = ${frac(v('F'), i('F'))}. The units cancel, so ${hat('F')} has no unit, and its magnitude is 1.`,
  gen(rng, ctx = {}) {
    const kind = (ctx.n ?? 0) % 2 === 0 ? 'type' : 'cards';
    // (a choice of two strictly takes turns; dealt over each kind's own count, so each kind gets both)
    const half = Math.floor((ctx.n ?? 0) / 2);
    const form = dealOne(ctx, 'calc-giv', GIVEN_FORMS), ans = dealOne(ctx, 'calc-ans', VECTOR_FORMS, half), ms = dealOne(ctx, 'calc-sym', MAG_FORMS, half);
    const pic = form === 'pic', dp = pic ? 0 : 1;
    const K = pick(rng, KINDS), L = K.letter, u = K.unit;
    for (;;) {
      const [x, y] = pic ? wholeComps(rng, { lo: 2, hi: 6 }) : tenthComps(rng, { lo: 1.5, hi: 8.5, maxRatio: 3.2 });
      const M = Math.hypot(x, y), ux = Math.round((x / M) * 100) / 100, uy = Math.round((y / M) * 100) / 100;
      if (Math.abs(Math.abs(ux) - Math.abs(uy)) < 0.08) continue;
      // the mistakes the cards offer, all different from the answer and each other
      const sx = Math.round((x / (Math.abs(x) + Math.abs(y))) * 100) / 100, inv = Math.round((M / x) * 100) / 100;
      const vals = { ux: n(ux, 2), uy: n(uy, 2), sx: n(sx, 2), nuy: n(-uy, 2), inv: n(inv, 2), rx: `${n(x, dp)} ${u}` };
      if (new Set(Object.values(vals)).size < 6 || Math.abs(ux - sx) < 0.05) continue;
      const sc = pic ? 1 : 6 / Math.max(Math.abs(x), Math.abs(y));
      const arrow = { t: 'arrow', from: [0, 0], to: [x * sc, y * sc], c: 'vec', label: `{v:${L}}`, lpos: 'tip' };
      const scene = pic ? [...gridScene(7), arrow] : [{ t: 'axes', len: 6.8, both: true }, arrow];
      const base = { key: `${kind}|${x}|${y}|${u}`, kind, K, x, y, M, ux, uy, sc, form, ans, ms, dp,
        given: [...givenLines(L, n(x, dp), n(y, dp), u, form), ...(pic ? [{ note: true, html: `Each square is 1 ${u}.` }] : [])],
        view: [-7.6, -7.6, 7.6, 7.6], scene };
      if (kind === 'type') {
        return { ...base, prompt: `Calculate the unit vector ${hat(L)} along ${v(L)}. Within 0.01 counts.`,
          input: { type: 'numbers', ...fieldEquation(L, ans, '', ['x', 'y'], { unitless: true }), hint: 'Type each part as a decimal, with its sign; - is fine for minus.' } };
      }
      const cards = shuffle(rng, Object.entries(vals).map(([id, t]) => card(id, t)));
      return { ...base, prompt: `Calculate the unit vector ${hat(L)} along ${v(L)}, then drag its two parts into place.`,
        input: { type: 'sort', cards, equation: ans === 'hat' ? `${hat(L)} = ${slot('P')} ${XH} + ${slot('Q')} ${YH}` : `${hat(L)} = ⟨${slot('P')}, ${slot('Q')}⟩`,
          targets: [{ id: 'P', html: `the ${'x'} part` }, { id: 'Q', html: `the ${'y'} part` }], solution: { P: 'ux', Q: 'uy' }, tray: 'Numbers (not all are used)' } };
    }
  },
  check(q, a) {
    const { K, x, y, M, ux, uy, dp } = q, L = K.letter, u = K.unit, MS = magSym(L, q.ms), fm = q.ans;
    const top = (t) => `${t < 0 ? MINUS : ''}${frac(`${n(Math.abs(t), dp)} ${u}`, `${sf(M, 3)} ${u}`)}`;
    const sq = (Math.round(ux * 100) / 100) ** 2 + (Math.round(uy * 100) / 100) ** 2;
    const say = `${MS} = √((${n(x, dp)})<sup>2</sup> + (${n(y, dp)})<sup>2</sup>) ${u} = ${sf(M, 3)} ${u}, so ${hat(L)} = ${frac(v(L), i(L))} = ${parts(top(x), top(y), fm)} = ${parts(n(ux, 2), n(uy, 2), fm)}. `
      + `Check: (${n(ux, 2)})<sup>2</sup> + (${n(uy, 2)})<sup>2</sup> ${sq.toFixed(2) === '1.00' ? '=' : '≈'} 1, so its magnitude is 1; the units cancel, so it has none.`;
    // F̂ drawn after any answer: one square long on the grid (magnitude 1); without a grid, 3 squares long along F⃗
    const len = q.form === 'pic' ? 1 : 3;
    const after = [{ t: 'arrow', from: [0, 0], to: [ux * len, uy * len], c: 'ans', w: 3.4, label: `{h:${L}}`, lpos: 'tip' }];
    if (q.form === 'pic') after.push({ t: 'label', at: [0, -7.2], s: `{h:${L}} is 1 square long: magnitude 1`, c: 'tickl' });
    if (q.kind === 'type') {
      const raw = { x: String(a?.x ?? ''), y: String(a?.y ?? '') }, gx = parseNumber(raw.x), gy = parseNumber(raw.y);
      if (!Number.isFinite(gx) || !Number.isFinite(gy)) return { incomplete: 'Type a number in both boxes first.' };
      const unitTyped = /\d\s*[a-zA-Z]/.test(raw.x + ' ' + raw.y);
      const okv = near2(gx, ux) && near2(gy, uy);
      if (okv && !unitTyped) return { right: true, reason: say, after };
      let lead = '';
      const sum = Math.abs(x) + Math.abs(y);
      if (okv && unitTyped) lead = `Right numbers, but ${hat(L)} has no unit: the units cancel when ${v(L)} is divided by ${i(L)}. `;
      else if (Math.abs(gx - x) < 0.06 && Math.abs(gy - y) < 0.06) lead = `Those are the components of ${v(L)}. Divide each by the magnitude ${i(L)}. `;
      else if (near2(gx, x / sum) && near2(gy, y / sum)) lead = `Divide by the magnitude ${i(L)}, not by the components added: they are at right angles. `;
      else if (Math.abs(gx - M / x) < 0.03 && Math.abs(gy - M / y) < 0.03) lead = `Upside down: the component goes on top, ${i(L)} underneath. `;
      else if (near2(gx, uy) && near2(gy, ux)) lead = `Swapped: the ${i('x')} part uses ${c(L, 'x')}. `;
      else if (near2(Math.abs(gx), Math.abs(ux)) && near2(Math.abs(gy), Math.abs(uy))) lead = `Check the signs: ${hat(L)} points the same way as ${v(L)}, so its parts have the signs of ${v(L)}'s components. `;
      const m2 = Math.hypot(gx, gy);
      const magNote = Math.abs(m2 - 1) > 0.03 ? `Your answer has magnitude √((${n(gx, 2)})<sup>2</sup> + (${n(gy, 2)})<sup>2</sup>) = ${m2.toFixed(2)}, not 1. ` : '';
      return { right: false, reason: lead + magNote + say, after };
    }
    if (!a?.P || !a?.Q) return { incomplete: 'Put a card in both places first.' };
    if (a.P === 'ux' && a.Q === 'uy') return { right: true, reason: say, after };
    let lead = '';
    if (a.P === 'rx' || a.Q === 'rx') lead = `${c(L, 'x')}, with its unit, is a component of ${v(L)}. Divide it by ${i(L)}: the unit cancels. `;
    else if (a.P === 'sx' || a.Q === 'sx') lead = `Divide by the magnitude ${i(L)}, not by the components added. `;
    else if (a.P === 'inv' || a.Q === 'inv') lead = `Upside down: the component goes on top, ${i(L)} underneath. A part of a unit vector is never more than 1. `;
    else if (a.P === 'uy' && a.Q === 'ux') lead = `Swapped: the ${i('x')} part uses ${c(L, 'x')}. `;
    else if (a.P === 'nuy' || a.Q === 'nuy') lead = `Check the signs: ${hat(L)} points the same way as ${v(L)}. `;
    return { right: false, reason: lead + say, after };
  },
};

export default { id: 'vecunit', title: TITLE, levels: [L1, L2, L3, L4, L5] };
