// drills/components/drill.js: Drill 1, "Components of a vector". Four levels; each has a question maker (gen) and a
// checker (check). No page code here: the tests run it in Node. Pictures are lists of shapes (see engine/scene.js).
import { int, pick, rad, dirOf, offAxis, parseNumber } from '../engine/rand.js';
import { v, c, i, num, sig, MINUS } from '../engine/math.js';
import { dealOne, MAG_FORMS, ANSWER_FORMS, magSym, fieldEquation, vecText } from '../engine/vform.js';
const FG = v('F') + '<sub><i>G</i></sub>'; // the force of gravity (Seth, 2026-12-04: F_G, not w)

export const TITLE = 'Streak drill: components of a vector';
const TH = i('θ');
const dirv = (a) => [Math.cos(rad(a)), Math.sin(rad(a))];
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
const r3 = (x) => Math.round(x * 1000) / 1000;
const sgn = (x) => (x < 0 ? -1 : 1);
const lenOK = (got, want, tol) => got != null && sgn(got) === sgn(want) && Math.abs(got - want) <= tol * Math.abs(want) + 1e-9;
const way = { x: (s) => (s > 0 ? 'right' : 'left'), y: (s) => (s > 0 ? 'up' : 'down') };
const squares = (n) => `${n} square${n === 1 ? '' : 's'}`;

// ------------------------------------------------------------------ level 1: draw the components on a grid
const L1 = {
  id: 'draw', title: 'The pieces along x and y',
  intro: `A vector is the sum of two pieces, one along the ${i('x')} axis and one along the ${i('y')} axis. Its <b>components</b> ${c('A', 'x')} and ${c('A', 'y')} are the lengths of those pieces, with signs: right and up are positive. To find them, go from the tail of the arrow to its tip moving only sideways, then only up or down.`,
  gen(rng) {
    let cx, cy;
    do { cx = int(rng, 2, 6) * pick(rng, [1, -1]); cy = int(rng, 2, 6) * pick(rng, [1, -1]); }
    while (offAxis(dirOf(cx, cy)) <= 10 || Math.hypot(cx, cy) > 7.3);
    return {
      key: `${cx},${cy}`, cx, cy,
      prompt: `Draw the two pieces of ${v('A')} along the axes, so that their lengths and directions show the components ${c('A', 'x')} and ${c('A', 'y')}. Start both at the tail of ${v('A')} (the dot).`,
      form: 'pic', given: [{ note: true, html: `Read ${v('A')} from the picture.` }],
      view: [-8, -8, 8, 8],
      scene: [{ t: 'grid', x0: -7, x1: 7, y0: -7, y1: 7 }, { t: 'axes', len: 7.2 }, { t: 'arrow', from: [0, 0], to: [cx, cy], c: 'vec', label: '{v:A}', side: cx * cy > 0 ? 1 : -1 }],
      input: { type: 'arrows', slots: [
        { id: 'x', at: [0, 0], axis: 0, step: 0.5, maxLen: 7.5, name: '{i:A}{s:x}', aria: 'The piece along x', ly: 0.45 },
        { id: 'y', at: [0, 0], axis: 90, step: 0.5, maxLen: 7.5, name: '{i:A}{s:y}', aria: 'The piece along y', lx: 0.5 },
      ] },
    };
  },
  check(q, a) {
    if (!a?.x || !a?.y) return { incomplete: 'Draw both arrows first: one along the x axis and one along the y axis.' };
    const okx = lenOK(a.x.along, q.cx, 0.1), oky = lenOK(a.y.along, q.cy, 0.1);
    const right = okx && oky;
    const reveal = [
      { t: 'arrow', from: [0, 0], to: [q.cx, 0], c: 'ans', label: '{i:A}{s:x}', side: -sgn(q.cx) * sgn(q.cy) },
      { t: 'arrow', from: [q.cx, 0], to: [q.cx, q.cy], c: 'ans', label: '{i:A}{s:y}', side: q.cx * q.cy > 0 ? -1 : 1, dash: true },
      { t: 'corner', at: [q.cx, 0], u: q.cx > 0 ? 180 : 0, v: q.cy > 0 ? 90 : 270, c: 'ans' },
    ];
    if (right) return { right, reason: `${c('A', 'x')} is ${squares(Math.abs(q.cx))} ${way.x(q.cx)} and ${c('A', 'y')} is ${squares(Math.abs(q.cy))} ${way.y(q.cy)}.` };
    let why = `To get from the tail to the tip of ${v('A')}, go ${squares(Math.abs(q.cx))} ${way.x(q.cx)} (that is ${c('A', 'x')}), then ${squares(Math.abs(q.cy))} ${way.y(q.cy)} (that is ${c('A', 'y')}). Together they make a right triangle with ${v('A')} as its long side.`;
    const flipped = (got, want) => got != null && sgn(got) !== sgn(want);
    if (flipped(a.x.along, q.cx) || flipped(a.y.along, q.cy)) why = `Check the directions: the tip of ${v('A')} is ${way.x(q.cx)} of and ${q.cy > 0 ? 'above' : 'below'} its tail. ` + why;
    return { right, reason: why, reveal };
  },
};

// ------------------------------------------------------------------ shared by levels 2 and 3: an angle from a chosen axis
const REFS = { '+x': 0, '−x': 180, '+y': 90, '−y': 270 };
function angleGeometry(rng) {
  const ref = pick(rng, Object.keys(REFS)), side = pick(rng, [1, -1]);
  let th; do th = int(rng, 11, 79); while (th === 45);
  const phi = REFS[ref] + side * th;
  const onX = ref.endsWith('x'); // θ is next to the x axis when measured from ±x
  const sx = sgn(Math.round(Math.cos(rad(phi)) * 1e9)), sy = sgn(Math.round(Math.sin(rad(phi)) * 1e9));
  return { ref, side, th, phi, trig: { x: onX ? 'cos' : 'sin', y: onX ? 'sin' : 'cos' }, sign: { x: sx, y: sy } };
}
function geometryScene(g, len, thLabel) {
  const tip = dirv(g.phi).map((k) => k * len);
  return [
    { t: 'axes', len: 6, both: true, hi: g.ref },
    { t: 'arc', at: [0, 0], r: 1.6, a0: REFS[g.ref], a1: REFS[g.ref] + g.side * g.th, c: 'ang', label: thLabel, lr: thLabel.length > 8 ? 1.3 : 0.55 },
    { t: 'arrow', from: [0, 0], to: tip, c: 'vec', label: '{v:A}', lpos: 'tip' },
  ];
}
function triangleReveal(g, len, labels) {
  const tip = dirv(g.phi).map((k) => k * len), ax = tip[0], ay = tip[1];
  return [
    { t: 'arrow', from: [0, 0], to: [ax, 0], c: 'ans', label: labels.x, side: -sgn(ax) * sgn(ay), off: 0.7 },
    { t: 'arrow', from: [ax, 0], to: [ax, ay], c: 'ans', label: labels.y, side: ax * ay > 0 ? -1 : 1, off: 0.3, anchor: ax > 0 ? 'start' : 'end' },
    { t: 'corner', at: [ax, 0], u: ax > 0 ? 180 : 0, v: ay > 0 ? 90 : 270, c: 'ans' },
  ];
}
const AXNAME = (ref) => `${ref[0] === '+' ? '+' : MINUS}${i(ref[1])}`;
const expr = (sign, trig, mag = i('A')) => `${sign < 0 ? MINUS : ''}${mag} ${trig} ${TH}`;
function whyTrig(g, ask, vec = 'A') {
  const near = g.ref[1], far = near === 'x' ? 'y' : 'x';
  const dirWord = ask === 'x' ? way.x(g.sign.x) : way.y(g.sign.y);
  const pos = (ask === 'x' ? g.sign.x : g.sign.y) > 0;
  return `${TH} is measured from the ${AXNAME(g.ref)} axis, so the side along the ${i(near)} axis is next to ${TH} (adjacent: cos ${TH}) and the side along the ${i(far)} axis is across from it (opposite: sin ${TH}). ${v(vec)} points ${dirWord}, so ${c(vec, ask)} is ${pos ? 'positive' : 'negative'}:`;
}

// ------------------------------------------------------------------ level 2: sine or cosine?
export const CHOICES = [[1, 'cos'], [1, 'sin'], [-1, 'cos'], [-1, 'sin']];
const L2 = {
  id: 'trig', title: 'Sine or cosine?',
  intro: `In a right triangle, the side <b>next to</b> an angle (the adjacent side) is the long side times cos ${TH}; the side <b>across from</b> the angle (the opposite side) is the long side times sin ${TH}. Which one a component gets depends on which axis ${TH} is measured from.`,
  gen(rng, ctx = {}) {
    const g = angleGeometry(rng), ask = pick(rng, ['x', 'y']), ms = dealOne(ctx, 'trig-sym', MAG_FORMS);
    const answer = CHOICES.findIndex(([s, t]) => s === g.sign[ask] && t === g.trig[ask]);
    return {
      key: `${g.ref}|${g.side}|${g.th}|${ask}`, g, ask, answer, ms,
      prompt: `Which expression gives ${c('A', ask)}?`,
      given: [`magnitude ${magSym('A', ms)}`, `${TH} from the ${AXNAME(g.ref)} axis <span class="gsmall">(marked)</span>`],
      view: [-7.3, -7.3, 7.3, 7.3],
      scene: geometryScene(g, 5, '{i:θ}'),
      input: { type: 'choice', options: CHOICES.map(([s, t]) => expr(s, t, magSym('A', ms))) },
    };
  },
  check(q, a) {
    if (a == null || a < 0) return { incomplete: 'Choose one of the expressions first.' };
    const right = a === q.answer;
    const ans = expr(q.g.sign[q.ask], q.g.trig[q.ask], magSym('A', q.ms));
    const reveal = triangleReveal(q.g, 5, { x: `{i:A}{s:x}${q.g.trig.x === 'cos' ? ': adjacent' : ': opposite'}`, y: `{i:A}{s:y}${q.g.trig.y === 'cos' ? ': adjacent' : ': opposite'}` });
    if (right) return { right, reason: `${c('A', q.ask)} = ${ans}.` };
    return { right, reason: `${whyTrig(q.g, q.ask)} ${c('A', q.ask)} = ${ans}.`, reveal };
  },
};

// ------------------------------------------------------------------ level 3: find the components with numbers
const UNITS = ['m', 'm/s', 'N'];
function magnitude(rng) {
  switch (int(rng, 0, 3)) {
    case 0: return { val: int(rng, 12, 99) / 10, sf: 2 };
    case 1: return { val: int(rng, 12, 99), sf: 2 };
    case 2: return { val: int(rng, 100, 999) / 10, sf: 3 };
    default: return { val: int(rng, 100, 999) / 100, sf: 3 };
  }
}
const L3 = {
  id: 'numbers', title: 'Find the components',
  intro: `Now with numbers. Work out each component on your calculator (in degree mode) and type it with its sign: a component that points left or down is negative. You may type - for minus.`,
  gen(rng, ctx = {}) {
    const ms = dealOne(ctx, 'num-sym', MAG_FORMS), ans = dealOne(ctx, 'num-ans', ANSWER_FORMS);
    let g, m, unit, comp;
    do {
      g = angleGeometry(rng); m = magnitude(rng); unit = pick(rng, UNITS);
      comp = { x: g.sign.x * m.val * Math[g.trig.x](rad(g.th)), y: g.sign.y * m.val * Math[g.trig.y](rad(g.th)) };
    } while (Math.abs(Math.abs(comp.x) - 1) < 0.005 || Math.abs(Math.abs(comp.y) - 1) < 0.005);
    const A = sig(m.val, m.sf);
    return {
      key: `${g.ref}|${g.side}|${g.th}|${m.val}|${unit}`, g, mag: m.val, magText: A, unit, comp: { x: r3(comp.x), y: r3(comp.y) }, ms, ans,
      prompt: `Find the components of ${v('A')}, with their signs. Within 2% counts as right.`,
      given: [`${magSym('A', ms)} = ${A} ${unit}`, `${TH} = ${g.th}° <span class="gsmall">from the ${AXNAME(g.ref)} axis</span>`],
      view: [-7.3, -7.3, 7.3, 7.3],
      scene: geometryScene(g, 5, `{i:θ} = ${g.th}°`),
      input: { type: 'numbers', ...fieldEquation('A', ans, unit) },
    };
  },
  check(q, a) {
    const got = { x: parseNumber(a?.x), y: parseNumber(a?.y) };
    if (!Number.isFinite(got.x) || !Number.isFinite(got.y)) return { incomplete: 'Type a number in both boxes first.' };
    const ok = { x: lenOK(got.x, q.comp.x, 0.02), y: lenOK(got.y, q.comp.y, 0.02) };
    const right = ok.x && ok.y;
    const line = (k) => `${c('A', k)} = ${expr(q.g.sign[k], q.g.trig[k], magSym('A', q.ms))} = ${q.g.sign[k] < 0 ? MINUS : ''}(${q.magText} ${q.unit}) ${q.g.trig[k]} ${q.g.th}° = ${sig(q.comp[k], 3)} ${q.unit}`;
    const so = q.ans && q.ans !== 'plain' ? ` So ${vecText('A', sig(q.comp.x, 3), sig(q.comp.y, 3), q.unit, q.ans)}.` : '';
    if (right) return { right, reason: `${c('A', 'x')} = ${sig(q.comp.x, 3)} ${q.unit} and ${c('A', 'y')} = ${sig(q.comp.y, 3)} ${q.unit}.${so}` };
    const signSlip = ['x', 'y'].some((k) => !ok[k] && Math.abs(Math.abs(got[k]) - Math.abs(q.comp[k])) <= 0.02 * Math.abs(q.comp[k]));
    const swapped = !ok.x && !ok.y && Math.abs(Math.abs(got.x) - Math.abs(q.comp.y)) <= 0.02 * Math.abs(q.comp.y) && Math.abs(Math.abs(got.y) - Math.abs(q.comp.x)) <= 0.02 * Math.abs(q.comp.x);
    const lead = signSlip ? 'The magnitude is right but the sign is not. ' : swapped ? 'Those are swapped: sine and cosine went to the wrong components. ' : '';
    return {
      right, reason: `${lead}${line('x')}; ${line('y')}. (${TH} is next to the ${i(q.g.ref[1])} axis, so that component uses cos.)${so}`,
      reveal: triangleReveal(q.g, 5, { x: `{i:A}{s:x} = ${sig(q.comp.x, 3)} ${q.unit}`, y: `{i:A}{s:y} = ${sig(q.comp.y, 3)} ${q.unit}` }),
    };
  },
};

// ------------------------------------------------------------------ level 4: tilted axes on a ramp
const W = 5; // length of the weight arrow in grid squares
export function rampGeometry(th, rise, xUp, yOut) {
  const u = dirv(rise > 0 ? th : 180 - th);                     // up the ramp
  const nrm = rise > 0 ? [-u[1], u[0]] : [u[1], -u[0]];          // away from the ramp surface
  const T = add([0, 0], u, 13), C = add([0, 0], u, 8), P = add(C, nrm, 0.9);
  const xh = xUp ? u : u.map((k) => -k), yh = yOut ? nrm : nrm.map((k) => -k);
  const wv = [0, -W];
  const wx = r3(wv[0] * xh[0] + wv[1] * xh[1]), wy = r3(wv[0] * yh[0] + wv[1] * yh[1]);
  return { th, rise, xUp, yOut, u, nrm, T, P, xh, yh, wx, wy, xAngle: dirOf(...xh), yAngle: dirOf(...yh) };
}
function rampScene(R) {
  const { u, nrm, T, P } = R, h = 0.9;
  const block = [add(add(P, u, -h), nrm, -h), add(add(P, u, h), nrm, -h), add(add(P, u, h), nrm, h), add(add(P, u, -h), nrm, h)];
  const pts = [[0, 0], T, [T[0], 0], add(P, [0, -W]), ...[R.xh, R.yh].flatMap((d) => [add(P, d, 6.6), add(P, d, -6.2)])];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const view = [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
  const a0 = R.rise > 0 ? 0 : 180, a1 = R.rise > 0 ? R.th : 180 - R.th;
  return {
    view,
    scene: [
      { t: 'line', from: [Math.min(0, T[0]) - 2, 0], to: [Math.max(0, T[0]) + 2, 0], c: 'ground' },
      { t: 'poly', pts: [[0, 0], T, [T[0], 0]], c: 'ramp' },
      { t: 'arc', at: [0, 0], r: 2.6, a0, a1, c: 'ang', label: '{i:θ}', lr: 0.6 },
      ...[[R.xh, 'x'], [R.yh, 'y']].flatMap(([d, n]) => [
        { t: 'line', from: add(P, d, -5.6), to: P, c: 'tiltln' }, { t: 'arrow', from: P, to: add(P, d, 5.6), c: 'axis', w: 1.6 },
        { t: 'label', at: add(P, d, 6.15), s: `+{i:${n}}`, c: 'axl' }]),
      { t: 'poly', pts: block, c: 'block' },
      { t: 'arrow', from: P, to: add(P, [0, -W]), c: 'vec', label: '{v:F}{s:G}', side: R.rise > 0 ? -1 : 1 },
    ],
  };
}
const L4 = {
  id: 'ramp', title: 'Tilt the axes',
  intro: `On a ramp it is easiest to turn the axes: ${i('x')} along the ramp and ${i('y')} square to it (at 90°). The force of gravity ${FG} (magnitude ${i('mg')}) still points straight down, so it has a part along the ramp and a part into the ramp. The angle between ${FG} and the ${i('y')} axis is the ramp's angle ${TH}.`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'draw' : 'choose';
    const th = int(rng, 15, 40), rise = pick(rng, [1, -1]), xUp = pick(rng, [true, false]), yOut = pick(rng, [true, false]);
    const R = rampGeometry(th, rise, xUp, yOut), { view, scene } = rampScene(R);
    const given = [`+${i('x')}: <span class="gsmall">${xUp ? 'up' : 'down'} the ramp</span>`, `+${i('y')}: <span class="gsmall">${yOut ? 'away from' : 'into'} the ramp</span>`,
      `${FG}: <span class="gsmall">magnitude ${i('mg')}, straight down</span>`];
    if (kind === 'draw') {
      return {
        key: `draw|${th}|${rise}|${xUp}|${yOut}`, kind, R, view, scene, given,
        prompt: `Draw the two pieces of the force of gravity ${FG}, one along the ramp and one square to it, so that their lengths and directions show ${c('F', 'G,x')} and ${c('F', 'G,y')}. Start both at the center of the block (together they add up to ${FG}).`,
        input: { type: 'arrows', slots: [
          { id: 'x', at: R.P, axis: R.xAngle, step: 0.25, maxLen: 6, name: '{i:F}{s:G,x}', aria: 'The piece along the ramp' },
          { id: 'y', at: R.P, axis: R.yAngle, step: 0.25, maxLen: 6, name: '{i:F}{s:G,y}', aria: 'The piece square to the ramp' },
        ] },
      };
    }
    const ask = pick(rng, ['x', 'y']);
    const sign = ask === 'x' ? sgn(R.wx) : sgn(R.wy), trig = ask === 'x' ? 'sin' : 'cos';
    return {
      key: `choose|${th}|${rise}|${xUp}|${yOut}|${ask}`, kind, R, view, scene, ask, given,
      answer: CHOICES.findIndex(([s, t]) => s === sign && t === trig),
      prompt: `The force of gravity on the block is ${FG}. With the axes as given, which expression gives ${c('F', 'G,' + ask)}?`,
      input: { type: 'choice', options: CHOICES.map(([s, t]) => expr(s, t, i('mg'))) },
    };
  },
  check(q, a) {
    const R = q.R;
    const yAxisDown = sgn(R.wy) > 0 ? R.yAngle : (R.yAngle + 180) % 360; // the half of the y axis that F_G leans toward
    const reveal = [
      { t: 'arrow', from: R.P, to: add(R.P, R.xh, R.wx), c: 'ans', label: '{i:F}{s:G,x}', side: 1 },
      { t: 'arrow', from: R.P, to: add(R.P, R.yh, R.wy), c: 'ans', label: '{i:F}{s:G,y}', side: -1, lpos: 0.7 },
      { t: 'line', from: add(R.P, R.xh, R.wx), to: add(R.P, [0, -W]), c: 'ans', dash: true },
      { t: 'line', from: add(R.P, R.yh, R.wy), to: add(R.P, [0, -W]), c: 'ans', dash: true },
      { t: 'arc', at: R.P, r: 2.2, a0: 270, a1: 270 + (((yAxisDown - 270 + 540) % 360) - 180), c: 'ang ans', label: '{i:θ}', lr: 0.5 },
    ];
    const words = `The part of ${FG} along the ramp is ${i('mg')} sin ${TH} (across from ${TH}), pointing down the ramp; the part square to the ramp is ${i('mg')} cos ${TH} (next to ${TH}), pointing into the ramp.`;
    if (q.kind === 'draw') {
      if (!a?.x || !a?.y) return { incomplete: 'Draw both arrows first: one along the ramp and one square to it.' };
      const right = lenOK(a.x.along, R.wx, 0.1) && lenOK(a.y.along, R.wy, 0.1);
      if (right) return { right, reason: `${c('F', 'G,x')} points down the ramp and ${c('F', 'G,y')} points into it.` };
      return { right, reason: `${words} Each dashed line from the tip of ${FG} meets an axis square-on.`, reveal };
    }
    if (a == null || a < 0) return { incomplete: 'Choose one of the expressions first.' };
    const right = a === q.answer, [s, t] = CHOICES[q.answer], ans = expr(s, t, i('mg'));
    if (right) return { right, reason: `${c('F', 'G,' + q.ask)} = ${ans}.` };
    const posWord = q.ask === 'x' ? (R.xUp ? 'up the ramp' : 'down the ramp') : (R.yOut ? 'away from the ramp' : 'into the ramp');
    return { right, reason: `${words} Positive ${i(q.ask)} is ${posWord}, so ${c('F', 'G,' + q.ask)} = ${ans}.`, reveal };
  },
};

export default { id: 'components', title: TITLE, levels: [L1, L2, L3, L4] };
