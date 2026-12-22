// drills/separation/drill.js: "The separation vector", practiced with gravity (Seth, 2026-12-22: "the thing that's really
// important is what the separation vector is, because that comes up in electrostatics, once we've got Coulomb's law").
// Never on a test. One convention, the same words every time, to be reused for Coulomb's law next semester:
//   1. r⃗ is the position of the object feeling the force minus the position of the source.
//   2. its magnitude r    3. r̂ = r⃗ divided by r    4. F⃗ = (G m₁ m₂ / r²)(−r̂): gravity points back toward the source.
// Four levels, one per step. No page code here: the tests run it in Node. Every picture: two masses on a grid, 1 square = 1 m.
import { int, dirOf, angleDiff, offAxis, parseNumber } from '../engine/rand.js';
import { v, i, frac, hat, MINUS } from '../engine/math.js';
import { n, sf, gridScene } from '../engine/vecs.js';
import { dealOne, SYMBOL_FORMS, VECTOR_FORMS, MAG_FORMS, compsText, givenLines, vecText, magSym, fieldEquation, XH, YH } from '../engine/vform.js';

export const TITLE = 'The separation vector';
export const GN = 6.67e-11;
const VIEW = [-7.7, -7.7, 7.7, 7.7];
const PAIRS = ['A B', 'P Q', 'C D', 'S T'];
const rs = (k) => `${v('r')}<sub>${k}</sub>`;          // the position vector of mass k
const mass = (k) => `${i('m')}<sub>${k}</sub>`;
const paren = (t) => (t < 0 ? `(${n(t)})` : n(t));
const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k];

/** Which two masses, and which of them feels the force: dealt, so names and roles keep changing. */
function roles(ctx) {
  const k = ctx?.n ?? 0, [a, b] = dealOne(ctx, 'sep-names', PAIRS, k).split(' ');
  return dealOne(ctx, 'sep-role', ['first', 'second', 'first', 'second', 'second', 'first'], k) === 'first' ? { O: a, S: b } : { O: b, S: a };
}
/** Two grid points: never on a shared row or column, off the 45° lines, the source not at the origin, and no number
 *  (coordinate, component, magnitude) equal to another one it could be confused with. */
function places(rng, { min = 3.5, max = 11 } = {}) {
  for (;;) {
    const src = [int(rng, -6, 6), int(rng, -6, 6)], obj = [int(rng, -6, 6), int(rng, -6, 6)];
    const d = [obj[0] - src[0], obj[1] - src[1]], r = Math.hypot(...d);
    if (r < min || r > max || Math.abs(d[0]) < 2 || Math.abs(d[1]) < 2 || Math.abs(d[0]) === Math.abs(d[1]) || offAxis(dirOf(...d)) < 12) continue;
    if (src.some((t) => t === 0) || obj.some((t) => t === 0) || Math.hypot(...src) < 2 || Math.hypot(...obj) < 2) continue;
    if ([...src, ...obj].some((t) => Math.abs(Math.abs(t) - r) < 0.05)) continue;
    // the separation differs from the object's own position and from the two positions added
    if (Math.abs(d[0]) === Math.abs(obj[0]) || Math.abs(d[1]) === Math.abs(obj[1])) continue;
    return { src, obj, d, r };
  }
}
/** The picture: grid, axes and the two masses. Each name is beside its mass, square to the line between the masses: an
 *  arrow's own label sits just past its tip, or halfway along on the other side, so the two never overlap. */
function masses({ src, obj, d, r }, { O, S }) {
  const u = [d[0] / r, d[1] / r], ball = (at, k) => [{ t: 'circle', at, r: 0.32, c: 'ball' }, { t: 'label', at: add(at, [u[1], -u[0]], 0.85), s: `{i:${k}}` }];
  return [...gridScene(7), ...ball(src, S), ...ball(obj, O)];
}
const posLines = (P, R, fmt) => [[R.O, P.obj], [R.S, P.src]].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, p]) => `${rs(k)} = ${compsText(n(p[0]), n(p[1]), 'm', fmt)}`);
const SQUARE = { note: true, html: 'Each square is 1 m.' };
const minus = (P, R) => `${v('r')} = ${rs(R.O)} ${MINUS} ${rs(R.S)}`;
/** The subtraction written out: ⟨3 − (−2), 1 − 4⟩ m. */
const worked = (P, fmt) => { const [x, y] = [0, 1].map((k) => `${n(P.obj[k])} ${MINUS} ${paren(P.src[k])}`);
  return fmt === 'hat' ? `((${x}) ${XH} + (${y}) ${YH}) m` : `⟨${x}, ${y}⟩ m`; };
const arrowR = (P, label = '{v:r}') => ({ t: 'arrow', from: P.src, to: P.obj, c: 'ans', label, off: 0.62 });
const magText = (P, ms = 'plain') => `${magSym('r', ms)} = √((${n(P.d[0])})<sup>2</sup> + (${n(P.d[1])})<sup>2</sup>) m = ${sf(P.r)} m`;
const like = (a, b, tol) => Number.isFinite(a) && Math.abs(a - b) <= tol;
const typed = (a) => { const g = { x: parseNumber(a?.x), y: parseNumber(a?.y) }; return Number.isFinite(g.x) && Number.isFinite(g.y) ? g : null; };

// ------------------------------------------------------------------ level 1: r⃗ from two positions
const L1 = {
  id: 'r', title: 'The separation vector',
  intro: `The <b>separation vector</b> ${v('r')} is the position of the object feeling the force minus the position of the source. In a picture it starts at the source and ends at the object feeling the force.`,
  gen(rng, ctx = {}) {
    const k = ctx.n ?? 0, kind = k % 2 === 0 ? 'draw' : 'type', half = Math.floor(k / 2), R = roles(ctx), P = places(rng);
    const base = { kind, R, P, view: VIEW, scene: masses(P, R), key: `${kind}|${P.src}|${P.obj}|${R.O}` };
    if (kind === 'draw') {
      const slot = (id, at, name) => ({ id, at, grid: 1, maxLen: 13, keyLen: 2, name: '{v:r}', aria: `An arrow that starts at mass ${name}` });
      return { ...base, prompt: `You want the gravitational force <b>on mass ${i(R.O)}</b>, from mass ${i(R.S)}. Draw the separation vector ${v('r')}.`, given: [SQUARE],
        input: { type: 'arrows', exclusive: true, slots: [slot('o', P.obj, R.O), slot('s', P.src, R.S)], hint: 'Drag from the mass where the arrow starts to the place where it ends. The tip snaps to the grid.' } };
    }
    const fmt = dealOne(ctx, 'r-giv', VECTOR_FORMS, half), ans = dealOne(ctx, 'r-ans', VECTOR_FORMS, half + 1);
    return { ...base, fmt, ans, prompt: `You want the gravitational force <b>on mass ${i(R.O)}</b>, from mass ${i(R.S)}. Find the separation vector ${v('r')}.`, given: posLines(P, R, fmt),
      input: { type: 'numbers', ...fieldEquation('r', ans, 'm'), hint: 'Type each component with its sign; - is fine for minus.' } };
  },
  check(q, a) {
    const { P, R } = q, [dx, dy] = P.d, after = [arrowR(P)], fmt = q.ans || 'ang';
    const say = `${minus(P, R)}: from the source ${i(R.S)} to ${i(R.O)}, which feels the force. ${v('r')} = ${worked(P, fmt)} = ${compsText(n(dx), n(dy), 'm', fmt)}.`;
    if (q.kind === 'draw') {
      const s = a?.s, o = a?.o;
      if (!s && !o) return { incomplete: 'Draw the arrow first: drag from the mass where it starts.' };
      if (s && like(s.x, dx, 0.01) && like(s.y, dy, 0.01)) return { right: true, reason: say, after };
      let lead = '';
      if (o && like(o.x, -dx, 0.01) && like(o.y, -dy, 0.01)) lead = `Backward: that arrow points to the source. It must end at ${i(R.O)}, the mass that feels the force. `;
      else if (o) lead = `It starts at the source, ${i(R.S)}, not at the mass that feels the force. `;
      else lead = `It must end on ${i(R.O)}, the mass that feels the force. `;
      return { right: false, reason: lead + say, after };
    }
    const g = typed(a);
    if (!g) return { incomplete: 'Type a number in both boxes first.' };
    if (like(g.x, dx, 0.02) && like(g.y, dy, 0.02)) return { right: true, reason: say, after };
    let lead = '';
    if (like(g.x, -dx, 0.02) && like(g.y, -dy, 0.02)) lead = 'Backward: that is the source minus the object. ';
    else if (like(g.x, P.obj[0] + P.src[0], 0.02) && like(g.y, P.obj[1] + P.src[1], 0.02)) lead = 'Subtract the positions; do not add them. ';
    else if (like(g.x, dy, 0.02) && like(g.y, dx, 0.02)) lead = `Swapped: the ${i('x')}-component comes first. `;
    else if (like(Math.abs(g.x), Math.abs(dx), 0.02) && like(Math.abs(g.y), Math.abs(dy), 0.02)) lead = 'Check the signs. ';
    else if (like(g.x, dx, 0.02) || like(g.y, dy, 0.02)) lead = 'One component is right. Watch the minus signs in the other: subtracting a negative number adds. ';
    return { right: false, reason: lead + say, after };
  },
};

// ------------------------------------------------------------------ level 2: its magnitude
const L2 = {
  id: 'mag', title: 'Its magnitude',
  intro: `The magnitude ${i('r')} of the separation vector is the distance between the two masses: ${i('r')} = √(${i('r')}<sub>${i('x')}</sub><sup>2</sup> + ${i('r')}<sub>${i('y')}</sub><sup>2</sup>). It is never negative.`,
  gen(rng, ctx = {}) {
    const k = ctx.n ?? 0, kind = k % 2 === 0 ? 'pos' : 'sep', half = Math.floor(k / 2), R = roles(ctx), P = places(rng);
    const ms = dealOne(ctx, 'mag-sym', MAG_FORMS, half), fmt = kind === 'pos' ? dealOne(ctx, 'mag-giv', VECTOR_FORMS, half) : dealOne(ctx, 'mag-sep', SYMBOL_FORMS, half);
    return { kind, R, P, ms, fmt, key: `mag|${P.d.map(Math.abs).sort((x, y) => x - y)}`, view: VIEW, scene: masses(P, R),
      given: kind === 'pos' ? posLines(P, R, fmt) : [...givenLines('r', n(P.d[0]), n(P.d[1]), 'm', fmt), { note: true, html: `For the force on ${i(R.O)}, from ${i(R.S)}.` }],
      prompt: kind === 'pos' ? `For the gravitational force on mass ${i(R.O)}, from mass ${i(R.S)}: find ${magSym('r', ms)}, the magnitude of the separation vector.` : `Find ${magSym('r', ms)}, the magnitude of the separation vector.`,
      input: { type: 'numbers', fields: [{ id: 'r', label: `${magSym('r', ms)} =`, unit: 'm', aria: 'The magnitude of r' }], hint: 'Three significant figures. Within 1% counts.' } };
  },
  check(q, a) {
    const { P, ms } = q, [dx, dy] = P.d, g = parseNumber(a?.r), after = [arrowR(P, ms === 'bars' ? '|{v:r}|' : '{i:r}')];
    if (!Number.isFinite(g)) return { incomplete: 'Type a number first.' };
    const say = `${q.kind === 'pos' ? `${v('r')} = ${worked(P, q.fmt)} = ${compsText(n(dx), n(dy), 'm', q.fmt)}. ` : ''}${magText(P, ms)}.`;
    if (like(g, P.r, 0.01 * P.r)) return { right: true, reason: say, after };
    const sum = Math.hypot(P.obj[0] + P.src[0], P.obj[1] + P.src[1]); let lead = '';
    if (like(g, -P.r, 0.01 * P.r)) lead = 'A magnitude is never negative. ';
    else if (like(g, Math.abs(dx) + Math.abs(dy), 0.02)) lead = 'Use Pythagoras; do not add the components. ';
    else if (like(g, P.r ** 2, 0.5)) lead = 'Take the square root at the end. ';
    else if (like(g, Math.sqrt(Math.abs(dx * dx - dy * dy)), 0.02)) lead = `Add the squares: (${n(dx)})<sup>2</sup> and (${n(dy)})<sup>2</sup> are both positive. `;
    else if (q.kind === 'pos' && like(g, sum, 0.01 * sum)) lead = 'Subtract the positions first; do not add them. ';
    else if (q.kind === 'pos' && (like(g, Math.hypot(...P.obj), 0.03) || like(g, Math.hypot(...P.src), 0.03))) lead = 'That is the distance of one mass from the origin, not from the other mass. ';
    return { right: false, reason: lead + say, after };
  },
};

// ------------------------------------------------------------------ level 3: its unit vector
const U3 = 3; // squares for length 1 when r̂ is drawn
const L3 = {
  id: 'unit', title: 'Its unit vector',
  intro: `The unit vector is the separation vector divided by its magnitude: ${hat('r')} = ${frac(v('r'), i('r'))}. It points the same way as ${v('r')}, from the source toward the object. It has magnitude 1 and no unit.`,
  gen(rng, ctx = {}) {
    const k = ctx.n ?? 0, kind = k % 2 === 0 ? 'type' : 'draw', half = Math.floor(k / 2), R = roles(ctx);
    let P, ux, uy;
    do { P = places(rng, { min: kind === 'draw' ? 4.4 : 3.5 }); ux = Math.round((P.d[0] / P.r) * 100) / 100; uy = Math.round((P.d[1] / P.r) * 100) / 100; } while (Math.abs(Math.abs(ux) - Math.abs(uy)) < 0.08);
    const base = { kind, R, P, ux, uy, key: `${kind}|${P.src}|${P.obj}|${R.O}`, view: VIEW, scene: masses(P, R) };
    if (kind === 'draw') return { ...base, given: [{ note: true, html: `Draw ${hat('r')} with length 1 = ${U3} squares.` }],
      prompt: `For the gravitational force <b>on mass ${i(R.O)}</b>, from mass ${i(R.S)}: draw the unit vector ${hat('r')}, starting at the source.`,
      input: { type: 'arrows', exclusive: true, slots: [['o', P.obj, R.O], ['s', P.src, R.S]].map(([id, at, name]) => ({ id, at, step: 0.1, minLen: 0.5, maxLen: 13, keyLen: 2, name: '{h:r}', aria: `An arrow that starts at mass ${name}` })), hint: 'Drag from a mass to draw the arrow; directions snap to 5°. Drag the tip to change it.' } };
    const fmt = dealOne(ctx, 'unit-giv', VECTOR_FORMS, half), ans = dealOne(ctx, 'unit-ans', VECTOR_FORMS, half + 1), from = dealOne(ctx, 'unit-from', ['r', 'pos', 'pos', 'r', 'pos'], half);
    return { ...base, fmt, ans, from, given: from === 'pos' ? posLines(P, R, fmt) : [vecText('r', n(P.d[0]), n(P.d[1]), 'm', fmt), { note: true, html: `For the force on ${i(R.O)}, from ${i(R.S)}.` }],
      prompt: `${from === 'pos' ? `For the gravitational force on mass ${i(R.O)}, from mass ${i(R.S)}: calculate` : 'Calculate'} the unit vector ${hat('r')}. Within 0.01 counts.`,
      input: { type: 'numbers', ...fieldEquation('r', ans, '', ['x', 'y'], { unitless: true }), hint: 'Two decimal places, each with its sign.' } };
  },
  check(q, a) {
    const { P, R, ux, uy } = q, [dx, dy] = P.d, fm = q.ans || 'ang', u = [dx / P.r, dy / P.r];
    const top = (t) => `${t < 0 ? MINUS : ''}${frac(`${n(Math.abs(t))} m`, `${sf(P.r)} m`)}`;
    const calc = `${v('r')} = ${compsText(n(dx), n(dy), 'm', fm)} and ${magText(P)}, so ${hat('r')} = ${frac(v('r'), i('r'))} = ${compsText(top(dx), top(dy), '', fm)} = ${compsText(n(ux, 2), n(uy, 2), '', fm)}. No unit, magnitude 1.`;
    const after = [{ t: 'arrow', from: P.src, to: add(P.src, u, U3), c: 'ans', label: '{h:r}', off: 0.62 }];
    if (q.kind === 'draw') {
      if (!a?.s && !a?.o) return { incomplete: 'Draw the unit vector first: drag from a mass.' };
      const g = a.s || a.o, len = g.len / U3, dd = angleDiff(g.dir, dirOf(dx, dy)), okLen = Math.abs(len - 1) <= 0.1;
      const say = `${hat('r')} points from the source ${i(R.S)} toward ${i(R.O)}, with length 1 (${U3} squares), however far apart the masses are.`;
      if (a.s && dd <= 4 && okLen) return { right: true, reason: say, after };
      let lead = '';
      if (a.o && angleDiff(g.dir, dirOf(-dx, -dy)) <= 4) lead = `That points back to the source: it is ${MINUS}${hat('r')}, the direction of the gravitational force. `;
      else if (a.o) lead = `Start it at the source, ${i(R.S)}. `;
      else if (dd > 4) lead = `${hat('r')} must point exactly at ${i(R.O)}. `;
      else if (Math.abs(g.len - P.r) < 0.35) lead = `That is ${v('r')} itself. A unit vector has length 1. `;
      else lead = len > 1 ? 'Too long: a unit vector has magnitude 1. ' : 'Too short: a unit vector has magnitude 1. ';
      return { right: false, reason: lead + say, after };
    }
    const g = typed(a);
    if (!g) return { incomplete: 'Type a number in both boxes first.' };
    if (like(g.x, u[0], 0.0151) && like(g.y, u[1], 0.0151)) return { right: true, reason: calc, after };
    const sum = Math.abs(dx) + Math.abs(dy); let lead = '';
    if (like(g.x, dx, 0.02) && like(g.y, dy, 0.02)) lead = `That is ${v('r')}. Divide each component by the magnitude ${i('r')}. `;
    else if (like(g.x, -u[0], 0.0151) && like(g.y, -u[1], 0.0151)) lead = `Backward: ${hat('r')} points from the source toward the object that feels the force. `;
    else if (like(g.x, dx / sum, 0.012) && like(g.y, dy / sum, 0.012)) lead = 'Divide by the magnitude, not by the components added. ';
    else if (like(g.x, dx / P.r ** 2, 0.006) && like(g.y, dy / P.r ** 2, 0.006)) lead = `Divide by ${i('r')} once, not by ${i('r')}<sup>2</sup>. `;
    else if (like(g.x, u[1], 0.0151) && like(g.y, u[0], 0.0151)) lead = `Swapped: the ${i('x')} part comes first. `;
    else if (like(Math.abs(g.x), Math.abs(u[0]), 0.0151) && like(Math.abs(g.y), Math.abs(u[1]), 0.0151)) lead = `Check the signs: ${hat('r')} has the same signs as ${v('r')}. `;
    return { right: false, reason: lead + calc, after };
  },
};

// ------------------------------------------------------------------ level 4: the gravitational force, as a vector
const pow = (e) => `10<sup>${MINUS}${Math.abs(e)}</sup>`;
const sci = (x, e, dp = 2) => `${n(x / 10 ** e, dp)} × ${pow(e)}`;
const L4 = {
  id: 'force', title: 'The gravitational force, as a vector',
  intro: `The force is its magnitude times its direction: ${v('F')} = ${frac(`${i('G')} ${i('m')}<sub>1</sub> ${i('m')}<sub>2</sub>`, `${i('r')}<sup>2</sup>`)} (${MINUS}${hat('r')}). The minus sign is there because gravity pulls back toward the source, and ${hat('r')} points away from it.`,
  gen(rng, ctx = {}) {
    const k = ctx.n ?? 0, kind = k % 2 === 0 ? 'draw' : 'type', half = Math.floor(k / 2), R = roles(ctx);
    for (;;) {
      const P = places(rng, { min: 4.4 }), mO = int(rng, 12, 95) * 10, mS = int(rng, 12, 95) * 10;
      if (Math.max(mO, mS) / Math.min(mO, mS) < 1.25) continue;
      const base = { kind, R, P, mO, mS, view: VIEW, scene: masses(P, R), key: `${kind}|${P.src}|${P.obj}|${R.O}` };
      const ml = [[R.O, mO], [R.S, mS]].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([l, m]) => `${mass(l)} = ${m} kg`).join(', ');
      if (kind === 'draw') return { ...base, given: [ml], prompt: `Draw the gravitational force <b>on mass ${i(R.O)}</b>, from mass ${i(R.S)}. Any length will do.`,
        input: { type: 'arrows', exclusive: true, slots: [['o', P.obj, R.O], ['s', P.src, R.S]].map(([id, at, name]) => ({ id, at, minLen: 1, maxLen: 13, keyLen: 2, name: '{v:F}', aria: `An arrow that starts at mass ${name}` })), hint: 'Drag from the mass the force acts on; directions snap to 5°.' } };
      const F = (GN * mO * mS) / P.r ** 2, fx = (-F * P.d[0]) / P.r, fy = (-F * P.d[1]) / P.r, e = Math.floor(Math.log10(Math.max(Math.abs(fx), Math.abs(fy))));
      const mx = fx / 10 ** e, my = fy / 10 ** e;
      if (Math.max(Math.abs(mx), Math.abs(my)) > 9.8 || Math.max(Math.abs(mx), Math.abs(my)) < 1.15 || Math.min(Math.abs(mx), Math.abs(my)) < 0.4 || [mx, my, F / 10 ** e].some((t) => Math.abs(Math.abs(t) - 1) < 0.06)) continue;
      const fmt = dealOne(ctx, 'force-giv', VECTOR_FORMS, half), ans = dealOne(ctx, 'force-ans', VECTOR_FORMS, half + 1);
      const eq = ans === 'hat' ? `${v('F')} = ({{x}} ${XH} + {{y}} ${YH}) × ${pow(e)} N` : `${v('F')} = ⟨{{x}}, {{y}}⟩ × ${pow(e)} N`;
      return { ...base, F, fx, fy, e, mx, my, fmt, ans, given: [...posLines(P, R, fmt), ml, { note: true, html: `${i('G')} = 6.67 × 10<sup>${MINUS}11</sup> N·m²/kg²` }],
        prompt: `Calculate the gravitational force <b>on mass ${i(R.O)}</b>, from mass ${i(R.S)}, as a vector.`,
        input: { type: 'numbers', fields: ['x', 'y'].map((id) => ({ id, label: `${i('F')}<sub>${i(id)}</sub> =`, unit: 'N', aria: `F ${id}-component, in units of ten to the minus ${-e} newtons` })), equation: eq, hint: `The power of ten is already there: type only the numbers in front, each with its sign. Within 3% counts.` } };
    }
  },
  check(q, a) {
    const { P, R } = q, u = [P.d[0] / P.r, P.d[1] / P.r], L = Math.min(3.4, P.r * 0.55);
    const after = [{ t: 'arrow', from: P.obj, to: add(P.obj, u, -L), c: 'ans', label: '{v:F}', off: 0.62 }];
    if (q.kind === 'draw') {
      if (!a?.s && !a?.o) return { incomplete: 'Draw the force first: drag from the mass it acts on.' };
      const say = `The force acts on ${i(R.O)}, so it starts there. It points toward the source ${i(R.S)}, along ${MINUS}${hat('r')}: gravity always pulls.`;
      if (a.o && angleDiff(a.o.dir, dirOf(-u[0], -u[1])) <= 6) return { right: true, reason: say, after };
      let lead = `It must point straight at ${i(R.S)}. `;
      if (a.o && angleDiff(a.o.dir, dirOf(...u)) <= 6) lead = `That is the direction of ${hat('r')}, away from the source. Gravity pulls the other way. `;
      else if (a.s && angleDiff(a.s.dir, dirOf(...u)) <= 6) lead = `That is the force on ${i(R.S)}. `;
      else if (a.s) lead = `That arrow starts on ${i(R.S)}, the source. `;
      return { right: false, reason: lead + say, after };
    }
    const g = typed(a);
    if (!g) return { incomplete: 'Type a number in both boxes first.' };
    const { F, e, mx, my, ans } = q, fits = (x, y, t = 0.03) => like(g.x, x, t * Math.abs(x) + 0.006) && like(g.y, y, t * Math.abs(y) + 0.006), M = F / 10 ** e;
    const say = `${v('r')} = ${compsText(n(P.d[0]), n(P.d[1]), 'm', ans)}, ${i('r')} = ${sf(P.r)} m and ${hat('r')} = ${compsText(n(u[0], 2), n(u[1], 2), '', ans)}. `
      + `The magnitude is ${frac(`${i('G')} ${mass(R.O)} ${mass(R.S)}`, `${i('r')}<sup>2</sup>`)} = ${sci(F, e)} N. Times ${MINUS}${hat('r')}: ${v('F')} = ${compsText(n(mx, 2), n(my, 2), `× ${pow(e)} N`, ans)}.`;
    if (fits(mx, my)) return { right: true, reason: say, after };
    let lead = '';
    if (fits(-mx, -my)) lead = `Right numbers, but that force points away from the source. Gravity pulls: use ${MINUS}${hat('r')}. `;
    else if (fits(mx * P.r, my * P.r) || fits(-mx * P.r, -my * P.r)) lead = `Divide by ${i('r')}<sup>2</sup>, not by ${i('r')}. `;
    else if (fits(mx * P.r ** 2, my * P.r ** 2)) lead = `The magnitude is divided by ${i('r')}<sup>2</sup>. `;
    else if (like(Math.abs(g.x), M, 0.03 * M) && like(Math.abs(g.y), M, 0.03 * M)) lead = `That is the magnitude twice. Multiply it by each part of ${MINUS}${hat('r')}. `;
    else if (fits(my, mx)) lead = `Swapped: the ${i('x')} part comes first. `;
    else if (fits(Math.sign(g.x) * Math.abs(mx), Math.sign(g.y) * Math.abs(my))) lead = `Check the signs: the force points from ${i(R.O)} toward ${i(R.S)}. `;
    return { right: false, reason: lead + say, after };
  },
};

export default { id: 'separation', title: TITLE, levels: [L1, L2, L3, L4] };
