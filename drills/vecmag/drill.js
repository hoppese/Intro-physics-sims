// drills/vecmag/drill.js: "Vectors: magnitude and direction". Five levels, gentle to hard; each has a question maker
// (gen) and a checker (check). No page code here: the tests run it in Node. Pictures are lists of shapes (engine/scene.js).
// The existing `components` drill already covers splitting a vector into components from an angle measured from an
// axis (typed), so level 5 here only does the other convention: the angle counterclockwise from +x, with cards.
import { int, pick, shuffle, rad, deg, dirOf, angleDiff, norm360, offAxis, parseNumber } from '../engine/rand.js';
import { v, c, i, frac, MINUS } from '../engine/math.js';
import { KINDS, wholeComps, tenthComps, n, sf, lc, gridScene, legs, near } from '../engine/vecs.js';

export const TITLE = 'Vectors: magnitude and direction';
const TH = i('θ');
const slot = (L) => `<span class="slot">${L}</span>`;
const squares = (k) => `${k} square${k === 1 ? '' : 's'}`;
const way = { x: (s) => (s > 0 ? 'right' : 'left'), y: (s) => (s > 0 ? 'up' : 'down') };
const sgn = (x) => (x < 0 ? -1 : 1);
const card = (id, html) => ({ id, html, short: html.replace(/<[^>]+>/g, '').replace('−', 'minus ') });
const unitText = (K, x, dp = 0) => `${n(x, dp)} ${K.unit}`;
const scaleNote = (K) => `Each square is 1 ${K.unit}.`;

// ------------------------------------------------------------------ level 1: read the components off the grid
const L1 = {
  id: 'read', title: 'Read the components',
  intro: `A vector's <b>components</b> say how far it goes from its <b>tail</b> to its <b>tip</b>: sideways (${i('x')}) and up or down (${i('y')}). Count squares from the tail, not from the origin. Right and up are positive; left and down are negative.`,
  gen(rng) {
    const K = pick(rng, KINDS), L = K.letter;
    let cx, cy, tx, ty, tipVal;
    for (;;) {
      [cx, cy] = wholeComps(rng, { lo: 2, hi: 6 });
      tx = int(rng, -4, 4); ty = int(rng, -4, 4);
      if (!tx || !ty || Math.abs(tx + cx) > 6 || Math.abs(ty + cy) > 6) continue;
      if ([tx, ty].some((t) => Math.abs(t) === Math.abs(cx) || Math.abs(t) === Math.abs(cy))) continue; // no tail number equal to a component
      // one spare card is a coordinate of the tip (the classic slip: reading where the tip is, not how far it goes)
      const taken = [cx, cy, -cx, -cy];
      const tips = [tx + cx, ty + cy].filter((t) => t !== 0 && !taken.includes(t));
      if (!tips.length) continue;
      tipVal = pick(rng, tips);
      break;
    }
    const cards = shuffle(rng, [card('x', unitText(K, cx)), card('y', unitText(K, cy)), card('nx', unitText(K, -cx)), card('ny', unitText(K, -cy)), card('tip', unitText(K, tipVal))]);
    return {
      key: `${tx},${ty},${cx},${cy}`, K, cx, cy, tail: [tx, ty],
      prompt: `Drag the components of the ${K.what} ${v(L)} into the boxes. ${scaleNote(K)}`,
      view: [-7.6, -7.6, 7.6, 7.6],
      scene: [...gridScene(7), { t: 'arrow', from: [tx, ty], to: [tx + cx, ty + cy], c: 'vec', label: `{v:${L}}`, side: cx * cy > 0 ? 1 : -1 }, { t: 'circle', at: [tx, ty], r: 0.12, c: 'obj' }],
      input: { type: 'sort', cards, equation: `${c(L, 'x')} = ${slot('A')} &nbsp; ${c(L, 'y')} = ${slot('B')}`, targets: [{ id: 'A', html: `${L} x-component` }, { id: 'B', html: `${L} y-component` }], solution: { A: 'x', B: 'y' }, tray: 'Values (not all are used)' },
    };
  },
  check(q, a) {
    if (!a?.A || !a?.B) return { incomplete: 'Put a card in both boxes first.' };
    const { K, cx, cy, tail } = q, L = K.letter;
    const after = legs(tail, cx, cy, 'ans', { x: `${lc(L, 'x')} = ${n(cx)} ${K.unit}`, y: `${lc(L, 'y')} = ${n(cy)} ${K.unit}` });
    const say = `From the tail to the tip: ${squares(Math.abs(cx))} ${way.x(cx)} and ${squares(Math.abs(cy))} ${way.y(cy)}, so ${c(L, 'x')} = ${unitText(K, cx)} and ${c(L, 'y')} = ${unitText(K, cy)}.`;
    if (a.A === 'x' && a.B === 'y') return { right: true, reason: say, after };
    let lead = '';
    if (a.A === 'tip' || a.B === 'tip') lead = 'One of those is where the tip sits on the grid (a coordinate), not how far the vector goes. Count from the tail. ';
    else if (a.A === 'y' && a.B === 'x') lead = 'Swapped: the x-component is the sideways part, the y-component the up-or-down part. ';
    else if (['nx', 'ny'].includes(a.A) || ['nx', 'ny'].includes(a.B)) lead = 'Check the sign: going left or down makes a component negative. ';
    return { right: false, reason: lead + say, after };
  },
};

// ------------------------------------------------------------------ level 2: draw the vector from its components
const L2 = {
  id: 'draw', title: 'Draw it from its components',
  intro: `Now the other way round. Start at the tail, go ${i('x')} squares sideways and ${i('y')} squares up or down: that is where the tip goes.`,
  gen(rng) {
    const K = pick(rng, KINDS), L = K.letter;
    let cx, cy, tx, ty;
    do { [cx, cy] = wholeComps(rng, { lo: 2, hi: 6 }); tx = int(rng, -4, 4); ty = int(rng, -4, 4); }
    while ((!tx && !ty) || Math.abs(tx + cx) > 6 || Math.abs(ty + cy) > 6 || [tx, ty].some((t) => Math.abs(t) === Math.abs(cx) || Math.abs(t) === Math.abs(cy)));
    return {
      key: `${tx},${ty},${cx},${cy}`, K, cx, cy, tail: [tx, ty],
      prompt: `Draw the ${K.what} ${v(L)} with ${c(L, 'x')} = ${unitText(K, cx)} and ${c(L, 'y')} = ${unitText(K, cy)}, starting at the dot. ${scaleNote(K)}`,
      view: [-7.6, -7.6, 7.6, 7.6],
      scene: gridScene(7),
      input: { type: 'arrows', slots: [{ id: 'v', at: [tx, ty], grid: 1, maxLen: 13, name: `{v:${L}}`, aria: `The vector ${L}` }],
        hint: 'Drag from the dot: the tip snaps to the corners of the grid. Drag the tip to change it.' },
    };
  },
  check(q, a) {
    const got = a?.v;
    if (!got) return { incomplete: 'Draw the vector first: drag from the dot.' };
    const { K, cx, cy, tail } = q, L = K.letter, tip = [tail[0] + cx, tail[1] + cy];
    const after = legs(tail, cx, cy, 'ans', { x: lc(L, 'x'), y: lc(L, 'y') });
    const say = `${c(L, 'x')} = ${unitText(K, cx)} is ${squares(Math.abs(cx))} ${way.x(cx)}; ${c(L, 'y')} = ${unitText(K, cy)} is ${squares(Math.abs(cy))} ${way.y(cy)}.`;
    if (got.x === cx && got.y === cy) return { right: true, reason: say, after };
    let lead = '';
    if (got.x === cy && got.y === cx) lead = 'Swapped: the first component goes sideways, the second up or down. ';
    else if (got.x === -cx && got.y === -cy) lead = 'That points exactly the opposite way: check both signs. ';
    else if (got.x === -cx && got.y === cy) lead = `Check the sign of ${c(L, 'x')}: ${cx < 0 ? 'negative is to the left' : 'positive is to the right'}. `;
    else if (got.x === cx && got.y === -cy) lead = `Check the sign of ${c(L, 'y')}: ${cy < 0 ? 'negative is down' : 'positive is up'}. `;
    else if (got.x === cx || got.y === cy) lead = 'One component is right; count the squares of the other again. ';
    return { right: false, reason: lead + say, reveal: [{ t: 'arrow', from: tail, to: tip, c: 'ans', label: `{v:${L}}`, side: cx * cy > 0 ? 1 : -1 }], after };
  },
};

// ------------------------------------------------------------------ shared by levels 3 to 5: a vector drawn from the origin
/** The vector from the origin, scaled so its larger component is `big` squares; legs (muted) labeled with the values. */
function vecPicture(K, x, y, big = 4.6, R = 5.2, legLabels = false) {
  const s = big / Math.max(Math.abs(x), Math.abs(y)), L = K.letter;
  return {
    s, tip: [x * s, y * s],
    shapes: [
      { t: 'axes', len: R, both: true },
      ...legs([0, 0], x * s, y * s, 'mute', legLabels ? { x: `${lc(L, 'x')} = ${n(x, 1)} ${K.unit}`, y: `${lc(L, 'y')} = ${n(y, 1)} ${K.unit}` } : {}),
      { t: 'arrow', from: [0, 0], to: [x * s, y * s], c: 'vec', label: `{v:${L}}`, lpos: 'tip' },
    ],
  };
}

// ------------------------------------------------------------------ level 3: the magnitude (Pythagoras)
const RULER = { x0: -6.8, x1: 6.8, y: -6.6, max: 12, step: 0.2 };
const rx = (val) => RULER.x0 + ((RULER.x1 - RULER.x0) * val) / RULER.max;
function ruler() {
  const shapes = [{ t: 'line', from: [rx(0), RULER.y], to: [rx(RULER.max), RULER.y], c: 'track' }];
  for (let k = 0; k <= RULER.max; k++) {
    shapes.push({ t: 'line', from: [rx(k), RULER.y - 0.3], to: [rx(k), RULER.y + 0.3], c: 'tick' });
    shapes.push({ t: 'label', at: [rx(k), RULER.y - 0.95], s: String(k), c: 'tickl' });
  }
  for (let k = 0.5; k < RULER.max; k += 1) shapes.push({ t: 'line', from: [rx(k), RULER.y - 0.15], to: [rx(k), RULER.y + 0.15], c: 'tick' });
  const stops = [];
  for (let k = 0; k <= RULER.max / RULER.step + 1e-9; k++) { const val = Math.round(k * RULER.step * 10) / 10; stops.push({ at: [rx(val), RULER.y], v: val }); }
  return { shapes, stops };
}
const L3 = {
  id: 'mag', title: 'How long is it? The magnitude',
  intro: `The <b>magnitude</b> of a vector is its length. The two components are the sides of a right triangle and the vector is its long side, so (Pythagoras) the magnitude is the square root of (${i('x')}-component)<sup>2</sup> + (${i('y')}-component)<sup>2</sup>. It is never negative, and never just the two components added.`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'ruler' : 'type';
    const K = pick(rng, KINDS), L = K.letter;
    let x, y, M;
    do { [x, y] = tenthComps(rng, { lo: 1.5, hi: 8.5, maxMag: kind === 'ruler' ? 11.3 : 12, maxRatio: 3.2 }); M = Math.hypot(x, y); }
    // a whole-number magnitude would look like a trick; the larger component alone must be clearly wrong
    while (Math.abs(M - Math.round(M)) < 0.05 || M - Math.max(Math.abs(x), Math.abs(y)) < 0.6);
    const P = vecPicture(K, x, y, kind === 'ruler' ? 3.6 : 4.6, kind === 'ruler' ? 4.4 : 5.6);
    const base = { key: `${kind}|${x}|${y}|${K.unit}`, kind, K, x, y, M, s: P.s, tip: P.tip,
      prompt: `${v(L)} has ${c(L, 'x')} = ${unitText(K, x, 1)} and ${c(L, 'y')} = ${unitText(K, y, 1)}. What is its magnitude ${i(L)} = |${v(L)}|?` };
    if (kind === 'ruler') {
      const R = ruler();
      return { ...base, prompt: base.prompt + ' Slide the marker along the ruler to it (within 0.2 counts).',
        view: [-7.4, -8.1, 7.4, 5.2], scene: [...P.shapes, ...R.shapes, { t: 'label', at: [rx(RULER.max) + 0.1, RULER.y + 0.75], s: K.unit, c: 'tickl', anchor: 'end' }],
        input: { type: 'track', stops: R.stops.map((st) => ({ ...st, say: `${i(L)} = ${st.v.toFixed(1)} ${K.unit}` })), start: 0, aria: 'Magnitude marker', idle: 'Slide the marker to the magnitude.', hint: 'Slide the marker along the ruler.' } };
    }
    return { ...base, prompt: base.prompt + ' Within 2% counts as right.',
      view: [-6.6, -6.6, 6.6, 6.6], scene: P.shapes,
      input: { type: 'numbers', fields: [{ id: 'm', label: `${i(L)} =`, unit: K.unit, aria: 'magnitude' }], hint: 'Type the number; the unit is already there.' } };
  },
  check(q, a) {
    const { K, x, y, M, kind } = q, L = K.letter;
    const got = kind === 'ruler' ? a : parseNumber(a?.m);
    if (got == null || !Number.isFinite(got)) return { incomplete: kind === 'ruler' ? 'Slide the marker to your answer first.' : 'Type the magnitude first.' };
    const ok = kind === 'ruler' ? Math.abs(got - M) <= RULER.step + 1e-9 : near(got, M, 0.02);
    const work = `${i(L)} = √(${c(L, 'x')}<sup>2</sup> + ${c(L, 'y')}<sup>2</sup>) = √((${n(x, 1)})<sup>2</sup> + (${n(y, 1)})<sup>2</sup>) ${K.unit} = ${sf(M, 3)} ${K.unit}.`;
    const off = (k) => (kind === 'ruler' ? Math.abs(got - k) <= RULER.step + 1e-9 : near(got, k, 0.02));
    // the magnitude is written beside the vector, on the side away from the components, far enough off for its width
    const [tx, ty] = q.tip, Ln = Math.hypot(tx, ty), mid = [tx / 2, ty / 2];
    let nv = [-ty / Ln, tx / Ln];
    if (nv[0] * (tx - mid[0]) + nv[1] * (0 - mid[1]) > 0) nv = [-nv[0], -nv[1]];
    const text = `{i:${L}} = ${sf(M, 3)} ${K.unit}`, half = (sf(M, 3).length + K.unit.length + 4) * 0.135;
    const gap = 0.55 + half * Math.abs(nv[0]);
    const after = [{ t: 'arrow', from: [0, 0], to: q.tip, c: 'ans' }, { t: 'label', at: [mid[0] + nv[0] * gap, mid[1] + nv[1] * gap - 0.1], s: text, c: 'ans' }];
    if (kind === 'ruler') after.push({ t: 'poly', pts: [[rx(M - 0.2), RULER.y - 0.35], [rx(M + 0.2), RULER.y - 0.35], [rx(M + 0.2), RULER.y + 0.35], [rx(M - 0.2), RULER.y + 0.35]], c: 'area' }, { t: 'line', from: [rx(M), RULER.y - 0.55], to: [rx(M), RULER.y + 0.55], c: 'ans thick' });
    if (ok) return { right: true, reason: work, after };
    let lead = '';
    if (got < 0) lead = 'A magnitude is never negative: the squares make both parts positive. ';
    else if (off(Math.abs(x) + Math.abs(y))) lead = 'That is the two components added. They are at right angles, so the long side is shorter than that: use Pythagoras. ';
    else if (off(Math.abs(Math.abs(x) - Math.abs(y)))) lead = 'That is one component minus the other. The vector is the long side of a right triangle: use Pythagoras. ';
    else if (off(Math.max(Math.abs(x), Math.abs(y)))) lead = 'That is only the larger component. The vector is the long side, so it is longer than either component. ';
    else if (off(x * x + y * y)) lead = 'Take the square root at the end. ';
    return { right: false, reason: lead + work, after };
  },
};

// ------------------------------------------------------------------ level 4: the direction, as an angle from an axis
/** The right triangle along the y axis first (for an angle measured from ±y): up or down the axis, then across. */
function legsYX([x, y]) {
  return [
    { t: 'arrow', from: [0, 0], to: [0, y], c: 'ans', dash: true, w: 2.4, label: 'next to {i:θ}', side: x * y > 0 ? 1 : -1, off: 0.5, anchor: x > 0 ? 'end' : 'start' },
    { t: 'arrow', from: [0, y], to: [x, y], c: 'ans', dash: true, w: 2.4, label: 'across', side: x * y > 0 ? 1 : -1, off: 0.55 },
    { t: 'corner', at: [0, y], u: y > 0 ? 270 : 90, v: x > 0 ? 0 : 180, c: 'ans' },
  ];
}
const AX = { '+x': 0, '−x': 180, '+y': 90, '−y': 270 };
const axName = (ref) => `${ref[0] === '+' ? '+' : MINUS}${i(ref[1])}`;
const quadOf = (x, y) => (x > 0 ? (y > 0 ? 1 : 4) : (y > 0 ? 2 : 3));
function arcFrom(a0, phi) { const d = ((phi - a0 + 540) % 360) - 180; return { a0, a1: a0 + d }; }
const L4 = {
  id: 'dir', title: 'Which way? The direction',
  intro: `A direction is an angle measured <b>from a stated axis</b>. In the right triangle, tan ${TH} = (side across from ${TH}) divided by (side next to ${TH}), using the components' magnitudes. Then check the picture: which quadrant, and which axis?`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'eq' : 'ccw';
    const K = pick(rng, KINDS), L = K.letter;
    const quad = kind === 'ccw' ? pick(rng, [1, 2, 2, 3, 3, 4, 4]) : int(rng, 1, 4);
    let x, y, ref, alpha;
    for (;;) {
      [x, y] = tenthComps(rng, { lo: 1.5, hi: 8.5, quad, maxRatio: 3.2 });
      ref = pick(rng, [x > 0 ? '+x' : '−x', y > 0 ? '+y' : '−y']);
      const along = ref[1] === 'x' ? Math.abs(x) : Math.abs(y), perp = ref[1] === 'x' ? Math.abs(y) : Math.abs(x);
      alpha = deg(Math.atan(perp / along));
      if (alpha >= 12 && alpha <= 78 && Math.abs(alpha - 45) >= 8) break;
    }
    const phi = dirOf(x, y), P = vecPicture(K, x, y, 4.6, 5.6);
    const common = { K, x, y, phi, quad, s: P.s, tip: P.tip, view: [-6.8, -6.8, 6.8, 6.8] };
    if (kind === 'eq') {
      const along = ref[1] === 'x' ? Math.abs(x) : Math.abs(y), perp = ref[1] === 'x' ? Math.abs(y) : Math.abs(x);
      const al = Math.round(alpha), M = Math.hypot(x, y);
      const cards = shuffle(rng, [card('perp', unitText(K, perp, 1)), card('along', unitText(K, along, 1)), card('mag', `${sf(M, 3)} ${K.unit}`),
        card('a', `${al}°`), card('c', `${90 - al}°`), card('o', `${180 - al}°`)]);
      return { ...common, key: `eq|${x}|${y}|${ref}`, kind, ref, alpha, al,
        prompt: `${v(L)} has ${c(L, 'x')} = ${unitText(K, x, 1)} and ${c(L, 'y')} = ${unitText(K, y, 1)}. Its direction is the angle ${TH} from the ${axName(ref)} axis. Drag the cards to finish the equation and its answer.`,
        scene: [...P.shapes.map((s) => (s.t === 'axes' ? { ...s, hi: ref } : s)), { t: 'arc', at: [0, 0], r: 1.7, ...arcFrom(AX[ref], phi), c: 'ang', label: '{i:θ}', lr: 0.5 }],
        input: { type: 'sort', cards, equation: `${TH} = tan<sup>${MINUS}1</sup>(${frac(slot('A'), slot('B'))}) = ${slot('C')}`,
          targets: [{ id: 'A', html: 'top of the fraction' }, { id: 'B', html: 'bottom of the fraction' }, { id: 'C', html: 'the angle' }], solution: { A: 'perp', B: 'along', C: 'a' }, tray: 'Cards (not all are used)' } };
    }
    return { ...common, key: `ccw|${x}|${y}`, kind,
      prompt: `${v(L)} has ${c(L, 'x')} = ${unitText(K, x, 1)} and ${c(L, 'y')} = ${unitText(K, y, 1)}. What is its direction ${TH}, counterclockwise from the +${i('x')} axis (0° to 360°)? Within 1° counts.`,
      scene: [...P.shapes.map((s) => (s.t === 'axes' ? { ...s, hi: '+x' } : s)), { t: 'arc', at: [0, 0], r: 1.3, a0: 0, a1: phi, c: 'ang', label: '{i:θ}', lr: 0.45, head: true }],
      input: { type: 'numbers', fields: [{ id: 'th', label: `${TH} =`, unit: '°', aria: 'angle in degrees' }], hint: 'Type the angle in degrees.' } };
  },
  check(q, a) {
    const { K, x, y, phi } = q, L = K.letter;
    if (q.kind === 'eq') {
      if (!a?.A || !a?.B || !a?.C) return { incomplete: 'Put a card in all three places first.' };
      const along = q.ref[1] === 'x' ? 'x' : 'y', perp = along === 'x' ? 'y' : 'x';
      const after = [{ t: 'arc', at: [0, 0], r: 2.4, ...arcFrom(AX[q.ref], phi), c: 'ans', label: `{i:θ} = ${q.al}°`, lr: 0.9 },
        ...(along === 'x' ? legs([0, 0], q.tip[0], q.tip[1], 'ans', { x: 'next to {i:θ}', y: 'across' }) : legsYX(q.tip))];
      const say = `${TH} is measured from the ${axName(q.ref)} axis, so ${c(L, along)} is the side next to it and ${c(L, perp)} the side across: ${TH} = tan<sup>${MINUS}1</sup>(${frac(n(Math.abs(perp === 'x' ? x : y), 1), n(Math.abs(along === 'x' ? x : y), 1))}) = ${q.al}°.`;
      if (a.A === 'perp' && a.B === 'along' && a.C === 'a') return { right: true, reason: say, after };
      let lead = '';
      if (a.A === 'mag' || a.B === 'mag') lead = 'Tangent uses the two short sides (the components), not the long side. ';
      else if (a.A === 'along' && a.B === 'perp') lead = `Upside down: that gives the angle from the other axis. Across from ${TH} goes on top. `;
      else if (a.C === 'c') lead = `${90 - q.al}° is the angle from the other axis. `;
      else if (a.C === 'o') lead = `The angle from the ${axName(q.ref)} axis is less than 90° here: look at the picture. `;
      return { right: false, reason: lead + say, after };
    }
    const got = parseNumber(a?.th);
    if (!Number.isFinite(got)) return { incomplete: 'Type the angle first.' };
    const want = Math.round(phi * 10) / 10, refAng = deg(Math.atan(Math.abs(y) / Math.abs(x))), raw = deg(Math.atan(y / x));
    const fix = { 1: '', 2: ` Quadrant II: 180° − ${refAng.toFixed(1)}°.`, 3: ` Quadrant III: 180° + ${refAng.toFixed(1)}°.`, 4: ` Quadrant IV: 360° − ${refAng.toFixed(1)}°.` }[q.quad];
    const after = [{ t: 'arc', at: [0, 0], r: 1.9, a0: 0, a1: phi, c: 'ans', label: `${want.toFixed(1)}°`, lr: 1.1, head: true },
      ...legs([0, 0], q.tip[0], q.tip[1], 'ans')];
    const say = `tan<sup>${MINUS}1</sup>(${frac(n(Math.abs(y), 1), n(Math.abs(x), 1))}) = ${refAng.toFixed(1)}° is the angle from the nearest part of the ${i('x')} axis.${fix} So ${TH} = ${want.toFixed(1)}°.`;
    if (angleDiff(got, phi) <= 1) return { right: true, reason: (got < 0 || got >= 360 ? `The same direction as ${want.toFixed(1)}°. ` : '') + say, after };
    let lead = '';
    const is = (k) => angleDiff(got, k) <= 1;
    if (q.quad !== 1 && Math.abs(got - raw) <= 1) lead = 'That is what tan<sup>−1</sup> on a calculator gives, but the calculator cannot tell which quadrant the vector is in: look at the picture. ';
    else if (q.quad !== 1 && Math.abs(got - refAng) <= 1) lead = `That is the angle from the nearest part of the ${i('x')} axis, not counterclockwise from +${i('x')}. `;
    else if ([90 - refAng, 90 + refAng, 270 - refAng, 270 + refAng].some(is)) lead = `That angle is measured from the ${i('y')} axis: tan<sup>−1</sup> of (${i('y')} over ${i('x')}) gives the angle from the ${i('x')} axis. `;
    else if (is(phi + 180)) lead = 'That points exactly the opposite way. ';
    else if (is(-phi) || is(180 - phi)) lead = 'Right angle from the axis, wrong quadrant: look at which way each component points. ';
    return { right: false, reason: lead + say, after };
  },
};

// ------------------------------------------------------------------ level 5: back to components, the angle counterclockwise from +x
const L5 = {
  id: 'back', title: 'Back to components',
  intro: `With the angle ${TH} measured counterclockwise from +${i('x')} (0° to 360°), ${c('A', 'x')} = ${i('A')} cos ${TH} and ${c('A', 'y')} = ${i('A')} sin ${TH} in every quadrant: the calculator gives the signs. Check them against the picture.`,
  gen(rng) {
    const K = pick(rng, KINDS), L = K.letter;
    let th, M;
    do { th = int(rng, 0, 359); } while (offAxis(th) < 12 || Math.abs(offAxis(th) - 45) < 8 || th < 90);
    // (quadrants II to IV only, where the signs matter; quadrant I is covered by the components drill)
    M = int(rng, 25, 95) / 10;
    const x = M * Math.cos(rad(th)), y = M * Math.sin(rad(th)), X = sf(x, 3), Y = sf(y, 3), nX = sf(-x, 3), nY = sf(-y, 3);
    const cards = shuffle(rng, [card('x', `${X} ${K.unit}`), card('y', `${Y} ${K.unit}`), card('nx', `${nX} ${K.unit}`), card('ny', `${nY} ${K.unit}`)]);
    const sc = 4.8 / M, tip = [x * sc, y * sc];
    return {
      key: `${th}|${M}|${K.unit}`, K, th, M, x, y, tip,
      prompt: `${v(L)} has magnitude ${i(L)} = ${M.toFixed(1)} ${K.unit} at ${TH} = ${th}° counterclockwise from +${i('x')}. Drag its components into the boxes.`,
      view: [-6.6, -6.6, 6.6, 6.6],
      scene: [{ t: 'axes', len: 5.6, both: true, hi: '+x' }, { t: 'arc', at: [0, 0], r: 1.3, a0: 0, a1: th, c: 'ang', label: `${th}°`, lr: 0.75, head: true }, { t: 'arrow', from: [0, 0], to: tip, c: 'vec', label: `{v:${L}}`, lpos: 'tip' }],
      input: { type: 'sort', cards, equation: `${c(L, 'x')} = ${slot('A')} &nbsp; ${c(L, 'y')} = ${slot('B')}`, targets: [{ id: 'A', html: 'the x-component' }, { id: 'B', html: 'the y-component' }], solution: { A: 'x', B: 'y' }, tray: 'Values (not all are used)' },
    };
  },
  check(q, a) {
    if (!a?.A || !a?.B) return { incomplete: 'Put a card in both boxes first.' };
    const { K, x, y, th, M } = q, L = K.letter;
    const after = legs([0, 0], q.tip[0], q.tip[1], 'ans', { x: `${lc(L, 'x')} = ${sf(x, 3)} ${K.unit}`, y: `${lc(L, 'y')} = ${sf(y, 3)} ${K.unit}` });
    const say = `${c(L, 'x')} = (${M.toFixed(1)} ${K.unit}) cos ${th}° = ${sf(x, 3)} ${K.unit}; ${c(L, 'y')} = (${M.toFixed(1)} ${K.unit}) sin ${th}° = ${sf(y, 3)} ${K.unit}. The picture agrees: ${v(L)} points ${way.x(sgn(x))} and ${way.y(sgn(y))}.`;
    if (a.A === 'x' && a.B === 'y') return { right: true, reason: say, after };
    let lead = '';
    if ((a.A === 'y' || a.A === 'ny') && (a.B === 'x' || a.B === 'nx')) lead = 'Swapped: with the angle from +x, cos goes with the x-component and sin with the y-component. ';
    else lead = `Check the signs against the picture: ${v(L)} points ${way.x(sgn(x))} and ${way.y(sgn(y))}. `;
    return { right: false, reason: lead + say, after };
  },
};

export default { id: 'vecmag', title: TITLE, levels: [L1, L2, L3, L4, L5] };
