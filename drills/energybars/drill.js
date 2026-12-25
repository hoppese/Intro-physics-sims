// drills/energybars/drill.js: Physics 1 concept drill, "Energy bar charts". A situation with two marked moments, A and
// B; the bars at A are given (gray) and the student drags the bars at B (blue): kinetic energy K, gravitational
// potential energy U_g, spring potential energy U_s (only where there is a spring) and thermal energy E_th.
// The total is conserved, thermal energy never goes down, and the zero of U_g is stated (and in level 3 placed so that
// U_g is negative). Three levels: no friction; with friction; a chosen zero that makes U_g negative.
// No page code here: the tests run it in Node. Input 'bars' (engine/bars.js): every bar snaps to 10 J.
import { int, pick } from '../engine/rand.js';
import { i } from '../engine/math.js';

export const TITLE = 'Streak drill: energy bar charts';
export const STEP = 10; // J: every bar snaps to this
const r6 = (n) => Math.round(n * 1e6) / 1e6;
const j = (x) => `${x < 0 ? '−' : ''}${Math.abs(x)} J`;
const m = (x) => `${Number.isInteger(x) ? x.toFixed(1) : String(+x.toFixed(2))} m`;
const KEYS = ['K', 'Ug', 'Us', 'Eth'];
export const NAMES = { K: 'kinetic energy', Ug: 'gravitational potential energy', Us: 'spring potential energy', Eth: 'thermal energy' };
const SYMH = { K: i('K'), Ug: `${i('U')}<sub>g</sub>`, Us: `${i('U')}<sub>s</sub>`, Eth: `${i('E')}<sub>th</sub>` };
const SYML = { K: '{i:K}', Ug: '{i:U}{s:g}', Us: '{i:U}{s:s}', Eth: '{i:E}{s:th}' };
export const total = (E) => KEYS.reduce((s, k) => s + (E[k] || 0), 0);

// the weights used, each with the height step that makes U_g = F_G h a whole number of 10 J steps
const WEIGHTS = [{ FG: 20, dh: 0.5 }, { FG: 25, dh: 0.4 }, { FG: 50, dh: 0.2 }];

// ------------------------------------------------------------------ the picture (left) and the bar chart (right)
// The picture: x from 0 to 7.6; heights in meters drawn at S units per meter above the zero line at picture height Z.
const rect = (x0, y0, x1, y1, c) => ({ t: 'poly', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c });
const note = (at, s, anchor) => ({ t: 'label', at, s, c: 'mute', anchor });
const cosInterp = (pts, x) => { for (let k = 0; k + 1 < pts.length; k++) { const [a, ya] = pts[k], [b, yb] = pts[k + 1]; if (x >= a - 1e-9 && x <= b + 1e-9) { const t = (1 - Math.cos(Math.PI * (x - a) / (b - a))) / 2; return ya + (yb - ya) * t; } } return pts[pts.length - 1][1]; };
/** The stated zero of U_g: a dashed orange line, labeled at one end (where: 'below' or 'above' the line, at the 'right' or 'left' end). */
function zeroLine(y, x0 = 0, x1 = 7.6, where = 'below right') {
  const left = /left/.test(where), dy = /above/.test(where) ? 0.28 : -0.5;
  return [{ t: 'line', from: [x0, y], to: [x1, y], c: 'zeroU', dash: true }, { t: 'label', at: [left ? x0 + 0.05 : x1 - 0.05, y + dy], s: '{i:U}{s:g} = 0', c: 'zerol', anchor: left ? 'start' : 'end' }];
}
/** A height mark: a thin vertical line from the zero line to height y at x, labeled with the distance. */
function heightMark(x, yz, y, h, side = 1) {
  if (Math.abs(y - yz) < 0.05) return [];
  return [{ t: 'line', from: [x, yz], to: [x, y], c: 'dim' }, { t: 'line', from: [x - 0.12, y], to: [x + 0.12, y], c: 'dim' },
    { t: 'label', at: [x + 0.18 * side, (y + yz) / 2 - 0.1], s: m(Math.abs(h)), c: 'diml', anchor: side > 0 ? 'start' : 'end' }];
}
const pointLabel = (at, s, dy = 0.55) => ({ t: 'label', at: [at[0], at[1] + dy], s, c: 'ptl' });
const thing = (at, r = 0.3, ghost = false) => ({ t: 'circle', at, r, c: ghost ? 'ghostb' : 'ball' });

/** The bar chart: columns for each energy, the A bar (gray, given) beside the B bar (blue, dragged). */
export function chart(cols, A, range) {
  const { lo, hi, x0, bottom, top } = range, ky = (top - bottom) / (hi - lo), oy = bottom - lo * ky;
  const sc = [], xs = {};
  sc.push({ t: 'line', from: [x0, bottom], to: [x0, top], c: 'axisv' });
  for (let v = lo; v <= hi + 1e-9; v += STEP) {
    const y = oy + v * ky;
    sc.push({ t: 'line', from: [x0, y], to: [range.x1, y], c: v === 0 ? 'zerobar' : 'gridb' });
    if (v % 20 === 0) sc.push({ t: 'label', at: [x0 - 0.15, y - 0.12], s: v < 0 ? `−${-v}` : String(v), c: 'tickj', anchor: 'end' });
  }
  sc.push({ t: 'label', at: [x0 - 0.15, top + 0.45], s: 'J', c: 'tickj', anchor: 'end' });
  const gap = (range.x1 - x0 - 0.3) / cols.length;
  cols.forEach((k, n) => {
    const cx = x0 + 0.15 + gap * (n + 0.5); xs[k] = cx + 0.3;
    const a = A[k] || 0, ya = oy + a * ky;
    if (a !== 0) sc.push(rect(cx - 0.75, oy, cx - 0.2, ya, 'barA'));
    else sc.push({ t: 'line', from: [cx - 0.8, oy], to: [cx - 0.15, oy], c: 'barA0' });
    sc.push({ t: 'label', at: [cx - 0.47, a >= 0 ? ya + 0.2 : ya - 0.5], s: a < 0 ? `−${-a}` : String(a), c: 'barAv' });
    sc.push({ t: 'label', at: [cx, bottom - 0.6], s: SYML[k], c: 'coll' });
  });
  sc.push({ t: 'poly', pts: [[x0 + 0.2, top + 0.42], [x0 + 0.5, top + 0.42], [x0 + 0.5, top + 0.72], [x0 + 0.2, top + 0.72]], c: 'barA' },
    { t: 'label', at: [x0 + 0.65, top + 0.45], s: 'at A', c: 'legl', anchor: 'start' },
    { t: 'poly', pts: [[x0 + 2.4, top + 0.42], [x0 + 2.7, top + 0.42], [x0 + 2.7, top + 0.72], [x0 + 2.4, top + 0.72]], c: 'barBkey' },
    { t: 'label', at: [x0 + 2.85, top + 0.45], s: 'at B: drag these', c: 'legl', anchor: 'start' });
  return { sc, xs, ky, oy };
}

// ------------------------------------------------------------------ the situations
// Each returns { k, cols, A, B, prompt (the story), pic (shapes), FG, hA, hB (heights above the zero, m), dEth (thermal
// energy made between A and B), spring, how (the working, one or two sentences) }. All energies are whole 10 J steps.
const pickW = (rng) => pick(rng, WEIGHTS);
// levels 1 and 2: the zero line near the bottom of the picture; one 10 J step of height is drawn 0.5 units tall
// (so the picture's scale depends on the weight; the heights are written in meters)
const Z1 = 0.6, SC = (W) => 0.5 / W.dh;

export const LEVEL1 = {
  'hill': (rng) => {
    const W = pickW(rng), a = int(rng, 2, 7), b = int(rng, 0, 6), c = int(rng, 1, 4);
    if (a === b || 10 * (a + c) > 100 || c === a || a + c - b === b || a + c - b < 1) return null;
    const UA = 10 * a, KA = 10 * c, UB = 10 * b, KB = UA + KA - UB;
    const hA = r6(a * W.dh), hB = r6(b * W.dh), yA = Z1 + hA * SC(W), yB = Z1 + hB * SC(W);
    const yM = Z1 + Math.max(0, Math.min(hA, hB) - 2 * W.dh) * SC(W);
    const track = [[0.2, yA + 0.6], [1.5, yA], [3.8, yM], [6.1, yB], [7.5, yB + 0.5]];
    const pts = []; for (let x = 0.2; x <= 7.5 + 1e-9; x += 0.15) pts.push([x, cosInterp(track, x)]);
    return { k: `${W.FG}${a}${b}${c}`, cols: ['K', 'Ug', 'Eth'], A: { K: KA, Ug: UA, Eth: 0 }, B: { K: KB, Ug: UB, Eth: 0 }, FG: W.FG, hA, hB, dEth: 0,
      prompt: `A cart (${i('F')}<sub>G</sub> = ${W.FG} N) rolls along a smooth track; friction is small enough to ignore. ${i('U')}<sub>g</sub> = 0 at the floor.`,
      pic: [{ t: 'line', from: [0, Z1], to: [7.6, Z1], c: 'surface' }, { t: 'curve', pts, c: 'trackln' }, ...zeroLine(Z1), thing([1.5, yA + 0.3]), thing([6.1, yB + 0.3], 0.3, true),
        pointLabel([1.5, yA + 0.3], 'A'), pointLabel([6.1, yB + 0.3], 'B'), ...heightMark(1.0, Z1, yA, hA, -1), ...heightMark(6.6, Z1, yB, hB, 1)] };
  },
  'drop': (rng) => {
    const W = pickW(rng), a = int(rng, 4, 9), b = int(rng, 0, a - 2);
    if (b * 2 === a) return null; // B halfway down would make K = U at B
    const UA = 10 * a, UB = 10 * b, KB = UA - UB, hA = r6(a * W.dh), hB = r6(b * W.dh), yA = Z1 + hA * SC(W) * 0.9, yB = Z1 + hB * SC(W) * 0.9;
    return { k: `${W.FG}${a}${b}`, cols: ['K', 'Ug', 'Eth'], A: { K: 0, Ug: UA, Eth: 0 }, B: { K: KB, Ug: UB, Eth: 0 }, FG: W.FG, hA, hB, dEth: 0,
      prompt: `A ball (${i('F')}<sub>G</sub> = ${W.FG} N) is let go from rest at A and falls; air resistance is small enough to ignore. ${i('U')}<sub>g</sub> = 0 at the floor.${b === 0 ? ' B is just before it reaches the floor.' : ''}`,
      pic: [rect(0, Z1 - 0.5, 7.6, Z1, 'groundfill'), { t: 'line', from: [0, Z1], to: [7.6, Z1], c: 'surface' }, ...zeroLine(Z1), { t: 'line', from: [3.6, yA], to: [3.6, yB], c: 'tiltln' },
        thing([3.6, yA]), thing([3.6, yB + (b === 0 ? 0.3 : 0)], 0.3, true), pointLabel([3.6, yA], 'A  (at rest)', 0.5), { t: 'label', at: [4.15, yB + (b === 0 ? 0.25 : -0.1)], s: 'B', c: 'ptl', anchor: 'start' },
        ...heightMark(2.6, Z1, yA, hA, -1), ...heightMark(5.0, Z1, yB, hB, 1)] };
  },
  'pendulum': (rng) => {
    const W = pickW(rng), a = int(rng, 3, 6), b = pick(rng, [0, 0, int(rng, 1, a - 1)]);
    if (b * 2 === a) return null;
    const UA = 10 * a, UB = 10 * b, KB = UA - UB, hA = r6(a * W.dh), hB = r6(b * W.dh);
    const piv = [3.8, 4.4], L = 3.2, low = [3.8, piv[1] - L];
    const at = (h, side) => { const y = low[1] + h * SC(W) * 0.5, dx = Math.sqrt(Math.max(0, L * L - (piv[1] - y) ** 2)); return [piv[0] + side * dx, y]; };
    const PA = at(hA, -1), PB = at(hB, 1);
    return { k: `${W.FG}${a}${b}`, cols: ['K', 'Ug', 'Eth'], A: { K: 0, Ug: UA, Eth: 0 }, B: { K: KB, Ug: UB, Eth: 0 }, FG: W.FG, hA, hB, dEth: 0,
      prompt: `A pendulum bob (${i('F')}<sub>G</sub> = ${W.FG} N) is let go from rest at A; air resistance is small enough to ignore. ${i('U')}<sub>g</sub> = 0 at the lowest point of the swing.`,
      pic: [rect(2.6, piv[1], 5.0, piv[1] + 0.3, 'wall'), { t: 'line', from: piv, to: PA, c: 'string' }, { t: 'line', from: piv, to: PB, c: 'tiltln' }, ...zeroLine(low[1], 0.4, 7.6),
        thing(PA), thing(PB, 0.3, true), { t: 'label', at: [PA[0] - 0.25, PA[1] + 0.35], s: 'A', c: 'ptl', anchor: 'end' }, { t: 'label', at: [PB[0] + 0.3, PB[1] + 0.3], s: 'B', c: 'ptl', anchor: 'start' },
        ...heightMark(PA[0] - 0.45, low[1], PA[1], hA, 1), ...heightMark(PB[0] + 0.5, low[1], PB[1], hB, 1)] };
  },
  'spring': (rng) => {
    const W = pickW(rng), s = int(rng, 4, 9), b = int(rng, 1, s - 1);
    if (b * 2 === s) return null;
    const UsA = 10 * s, UB = 10 * b, KB = UsA - UB, hB = r6(b * W.dh), yB = Z1 + hB * SC(W) * 0.8;
    const rampX0 = 3.6, rise = (yB - Z1) + 0.9, th = Math.atan2(rise, 3.4);
    const xB = rampX0 + (yB - Z1) / Math.tan(th);
    const coil = []; for (let k = 0; k <= 12; k++) coil.push([0.3 + k * 0.1, Z1 + 0.35 + (k % 2 ? 0.25 : -0.25) * (k > 0 && k < 12 ? 1 : 0)]);
    return { k: `${W.FG}${s}${b}`, cols: ['K', 'Ug', 'Us', 'Eth'], A: { K: 0, Ug: 0, Us: UsA, Eth: 0 }, B: { K: KB, Ug: UB, Us: 0, Eth: 0 }, FG: W.FG, hA: 0, hB, dEth: 0, spring: true,
      prompt: `A block (${i('F')}<sub>G</sub> = ${W.FG} N) is pushed against a spring and held at rest (A). Let go, it leaves the spring and slides up a smooth ramp; at B it is still moving up. Friction is small enough to ignore. ${i('U')}<sub>g</sub> = 0 at the floor.`,
      pic: [rect(0, Z1 - 0.5, 7.6, Z1, 'groundfill'), { t: 'line', from: [0, Z1], to: [7.6, Z1], c: 'surface' }, rect(0, Z1, 0.3, Z1 + 1.2, 'wall'),
        { t: 'curve', pts: coil, c: 'coil' }, rect(1.5, Z1, 2.3, Z1 + 0.7, 'block'), { t: 'poly', pts: [[rampX0, Z1], [7.0, Z1 + rise * (7.0 - rampX0) / 3.4], [7.0, Z1]], c: 'ramp' },
        ...zeroLine(Z1, 0, 3.4), thing([xB, yB + 0.32], 0.3, true), pointLabel([1.9, Z1 + 0.7], 'A', 0.4), { t: 'label', at: [xB - 0.4, yB + 0.55], s: 'B', c: 'ptl', anchor: 'end' },
        ...heightMark(xB + 0.55, Z1, yB, hB, xB > 5.2 ? -1 : 1)] };
  },
};

export const LEVEL2 = {
  'slide': (rng) => {
    // a block slides across a level tabletop and stops; U_g = 0 at the floor, so U_g is the same nonzero value at A and B
    const W = pickW(rng), t = int(rng, 2, 4), c = int(rng, 2, 5), e = pick(rng, [0, 0, 1]);
    if (t === c || t + c + e > 10 || c + e === t) return null;
    const U = 10 * t, KA = 10 * c, EA = 10 * e, ht = r6(t * W.dh), yT = Z1 + ht * SC(W) * 0.9;
    return { k: `${W.FG}${t}${c}${e}`, cols: ['K', 'Ug', 'Eth'], A: { K: KA, Ug: U, Eth: EA }, B: { K: 0, Ug: U, Eth: EA + KA }, FG: W.FG, hA: ht, hB: ht, dEth: KA,
      prompt: `A block (${i('F')}<sub>G</sub> = ${W.FG} N) slides across a level tabletop and comes to a stop at B. Friction acts. ${i('U')}<sub>g</sub> = 0 at the floor.${e ? ` Its thermal energy at A is counted from earlier sliding.` : ''}`,
      pic: [rect(0, Z1 - 0.5, 7.6, Z1, 'groundfill'), { t: 'line', from: [0, Z1], to: [7.6, Z1], c: 'surface' }, ...zeroLine(Z1), rect(0.6, yT - 0.25, 7.0, yT, 'block'), rect(0.9, Z1, 1.2, yT - 0.25, 'block'), rect(6.4, Z1, 6.7, yT - 0.25, 'block'),
        rect(1.3, yT, 2.1, yT + 0.6, 'crate'), rect(4.9, yT, 5.7, yT + 0.6, 'ghostr'), { t: 'arrow', from: [2.3, yT + 0.3], to: [3.5, yT + 0.3], c: 'mute', w: 2 },
        pointLabel([1.7, yT + 0.6], 'A', 0.4), pointLabel([5.3, yT + 0.6], 'B (stopped)', 0.4), ...heightMark(0.35, Z1, yT, ht, 1)] };
  },
  'hill': (rng) => {
    const base = LEVEL1.hill(rng); if (!base) return null;
    const D = 10 * int(rng, 1, 3), KB = base.B.K - D;
    if (KB < 10 || KB === base.B.Ug || KB === D) return null;
    return { ...base, k: base.k + 'f' + D, B: { ...base.B, K: KB, Eth: D }, dEth: D,
      prompt: base.prompt.replace('rolls along a smooth track; friction is small enough to ignore.', 'rolls along a track.') + ` Between A and B, friction turns ${D} J into thermal energy.` };
  },
  'sled': (rng) => {
    const W = pickW(rng), a = int(rng, 5, 9), b = int(rng, 0, 2), D = 10 * int(rng, 1, 3);
    const UA = 10 * a, UB = 10 * b, KB = UA - UB - D;
    if (KB < 10 || KB === UB || KB === D || UB === D) return null;
    const hA = r6(a * W.dh), hB = r6(b * W.dh), yA = Z1 + hA * SC(W) * 0.85, yB = Z1 + hB * SC(W) * 0.85;
    return { k: `${W.FG}${a}${b}${D}`, cols: ['K', 'Ug', 'Eth'], A: { K: 0, Ug: UA, Eth: 0 }, B: { K: KB, Ug: UB, Eth: D }, FG: W.FG, hA, hB, dEth: D,
      prompt: `A sled (${i('F')}<sub>G</sub> = ${W.FG} N) starts from rest at A and slides down a snowy slope. Between A and B, friction turns ${D} J into thermal energy. ${i('U')}<sub>g</sub> = 0 at the floor of the valley.`,
      pic: [{ t: 'poly', pts: [[0, Z1], [0, yA], [1.2, yA], [6.0, yB], [7.6, yB], [7.6, Z1]], c: 'ramp' }, ...zeroLine(Z1), rect(0.5, yA, 1.2, yA + 0.4, 'crate'),
        { t: 'circle', at: [6.6, yB + 0.3], r: 0.3, c: 'ghostb' }, pointLabel([0.85, yA + 0.4], 'A', 0.4), pointLabel([6.6, yB + 0.3], 'B', 0.55), ...heightMark(1.8, Z1, yA, hA, 1), ...heightMark(7.2, Z1, yB, hB, -1)] };
  },
  'spring': (rng) => {
    const s = int(rng, 5, 9), D = 10 * int(rng, 1, 3), KB = 10 * s - D, W = pickW(rng);
    if (KB === D) return null;
    const coil = []; for (let k = 0; k <= 12; k++) coil.push([0.3 + k * 0.1, Z1 + 0.35 + (k % 2 ? 0.25 : -0.25) * (k > 0 && k < 12 ? 1 : 0)]);
    return { k: `${s}${D}`, cols: ['K', 'Ug', 'Us', 'Eth'], A: { K: 0, Ug: 0, Us: 10 * s, Eth: 0 }, B: { K: KB, Ug: 0, Us: 0, Eth: D }, FG: W.FG, hA: 0, hB: 0, dEth: D, spring: true,
      prompt: `A block is pushed against a spring and held at rest (A) on a level floor. Let go, it leaves the spring and slides across the floor; at B it is still moving. Between A and B, friction turns ${D} J into thermal energy. ${i('U')}<sub>g</sub> = 0 at the floor.`,
      pic: [rect(0, Z1 - 0.5, 7.6, Z1, 'groundfill'), { t: 'line', from: [0, Z1], to: [7.6, Z1], c: 'surface' }, rect(0, Z1, 0.3, Z1 + 1.2, 'wall'), { t: 'curve', pts: coil, c: 'coil' },
        rect(1.5, Z1, 2.3, Z1 + 0.7, 'block'), rect(5.4, Z1, 6.2, Z1 + 0.7, 'ghostr'), { t: 'arrow', from: [6.4, Z1 + 0.35], to: [7.3, Z1 + 0.35], c: 'mute', w: 2 },
        ...zeroLine(Z1, 2.6, 7.6), pointLabel([1.9, Z1 + 0.7], 'A', 0.4), pointLabel([5.8, Z1 + 0.7], 'B', 0.4)] };
  },
};

// level 3: the zero is above the lowest place, so U_g is negative somewhere. Heights are measured from the zero line,
// up positive, down negative.
const Z3 = 4.6, SC3 = (W) => 0.42 / W.dh;
export const LEVEL3 = {
  'balcony': (rng) => {
    const W = pickW(rng), c = pick(rng, [0, 0, 1, 2]), b = int(rng, 2, 6);
    const KA = 10 * c, UB = -10 * b, KB = KA - UB;
    if (KA === 10 * b) return null;
    const dB = r6(b * W.dh), yB = Z3 - dB * SC3(W);
    return { k: `${W.FG}${c}${b}`, cols: ['K', 'Ug', 'Eth'], A: { K: KA, Ug: 0, Eth: 0 }, B: { K: KB, Ug: UB, Eth: 0 }, FG: W.FG, hA: 0, hB: -dB, dEth: 0,
      prompt: `A ball (${i('F')}<sub>G</sub> = ${W.FG} N) ${c ? 'is thrown straight down' : 'is let go from rest'} at A, at the edge of a balcony. Air resistance is small enough to ignore. Here ${i('U')}<sub>g</sub> = 0 at the balcony, not at the ground.`,
      pic: [rect(0, Z3 - 0.35, 3.0, Z3, 'block'), { t: 'line', from: [0, Z3], to: [3.0, Z3], c: 'surface' }, ...zeroLine(Z3, 0, 7.6, 'above right'), thing([3.5, Z3]), { t: 'line', from: [3.5, Z3], to: [3.5, yB], c: 'tiltln' },
        thing([3.5, yB], 0.3, true), pointLabel([3.5, Z3], 'A', 0.5), { t: 'label', at: [4.0, yB - 0.1], s: 'B', c: 'ptl', anchor: 'start' }, ...heightMark(5.2, Z3, yB, -dB, 1)] };
  },
  'hilltop': (rng) => {
    // a cart on a track that runs below a platform; the zero is at the platform (the top), so U_g is negative at A and B
    const W = pickW(rng), a = int(rng, 1, 4), b = int(rng, 2, 6), c = int(rng, 1, 3), D = pick(rng, [0, 0, 10]);
    const UA = -10 * a, UB = -10 * b, KA = 10 * c, KB = KA + UA - UB - D;
    if (a === b || KB < 10 || KB === -UB || KA === -UA || KB === KA) return null;
    const dA = r6(a * W.dh), dB = r6(b * W.dh), yA = Z3 - dA * SC3(W), yB = Z3 - dB * SC3(W);
    const track = [[0.2, yA + 0.3], [1.8, yA], [3.9, Math.min(yA, yB) - 0.3], [6.1, yB], [7.5, yB + 0.3]];
    const pts = []; for (let x = 0.2; x <= 7.5 + 1e-9; x += 0.15) pts.push([x, cosInterp(track, x)]);
    return { k: `${W.FG}${a}${b}${c}${D}`, cols: ['K', 'Ug', 'Eth'], A: { K: KA, Ug: UA, Eth: 0 }, B: { K: KB, Ug: UB, Eth: D }, FG: W.FG, hA: -dA, hB: -dB, dEth: D,
      prompt: `A cart (${i('F')}<sub>G</sub> = ${W.FG} N) rolls along a track below a platform. ${D ? `Between A and B, friction turns ${D} J into thermal energy.` : 'Friction is small enough to ignore.'} Here ${i('U')}<sub>g</sub> = 0 at the platform.`,
      pic: [rect(0, Z3, 1.1, Z3 + 0.35, 'block'), ...zeroLine(Z3, 0, 7.6, 'above right'), { t: 'curve', pts, c: 'trackln' }, thing([1.8, yA + 0.3]), thing([6.1, yB + 0.3], 0.3, true),
        pointLabel([1.8, yA + 0.3], 'A', 0.5), pointLabel([6.1, yB + 0.3], 'B', 0.5), ...heightMark(0.45, Z3, yA, -dA, 1), ...heightMark(6.9, Z3, yB, -dB, 1)] };
  },
  'pit': (rng) => {
    // a ball thrown straight up from the bottom of a pit; the zero is at ground level, above the pit's floor
    const W = pickW(rng), a = int(rng, 2, 5), b = int(rng, -2, a - 1) , c = int(rng, a + 1, 8);
    const UA = -10 * a, UB = -10 * b, KA = 10 * c, KB = KA + UA - UB;
    if (b === 0 || KB < 10 || KB === Math.abs(UB) || KA === -UA * 2) return null;
    const dA = r6(a * W.dh), hB = r6(-b * W.dh), yA = Z3 - 0.4 - dA * SC3(W), yB = Z3 - 0.4 + hB * SC3(W);
    const zl = Z3 - 0.4;
    return { k: `${W.FG}${a}${b}${c}`, cols: ['K', 'Ug', 'Eth'], A: { K: KA, Ug: UA, Eth: 0 }, B: { K: KB, Ug: UB, Eth: 0 }, FG: W.FG, hA: -dA, hB, dEth: 0,
      prompt: `A ball (${i('F')}<sub>G</sub> = ${W.FG} N) is thrown straight up from A, near the bottom of a pit; at B it is still going up. Air resistance is small enough to ignore. Here ${i('U')}<sub>g</sub> = 0 at ground level, above A.`,
      pic: [rect(0, zl - 0.5, 2.6, zl, 'groundfill'), rect(5.95, zl - 0.5, 7.6, zl, 'groundfill'), { t: 'line', from: [2.6, zl], to: [2.6, yA - 0.6], c: 'surface' }, { t: 'line', from: [5.95, zl], to: [5.95, yA - 0.6], c: 'surface' },
        { t: 'line', from: [2.6, yA - 0.6], to: [5.95, yA - 0.6], c: 'surface' }, ...zeroLine(zl, 0, 7.6, 'above left'), thing([3.8, yA]), { t: 'line', from: [3.8, yA], to: [3.8, yB], c: 'tiltln' }, thing([3.8, yB], 0.3, true),
        { t: 'label', at: [3.3, yA - 0.1], s: 'A', c: 'ptl', anchor: 'end' }, { t: 'label', at: [3.3, yB - 0.1], s: 'B', c: 'ptl', anchor: 'end' }, ...heightMark(4.5, zl, yA, -dA, 1), ...heightMark(6.35, zl, yB, hB, 1)] };
  },
  'pendulum': (rng) => {
    // the zero at the pivot: the bob is always below it, so U_g is negative at A and B
    const W = pickW(rng), Ls = int(rng, 4, 6), a = int(rng, 2, Ls - 1), b = pick(rng, [0, 0, int(rng, 1, a - 1)]);
    const UA = -10 * (Ls - a), UB = -10 * (Ls - b), KB = UA - UB; // a, b: steps of height above the lowest point; Ls: the length
    if (KB < 10 || KB === -UB || a === b) return null;
    const dA = r6((Ls - a) * W.dh), dB = r6((Ls - b) * W.dh), piv = [3.8, Z3], L = Ls * W.dh * SC3(W) * 0.95;
    const at = (d, side) => { const y = piv[1] - d * SC3(W) * 0.95, dx = Math.sqrt(Math.max(0, L * L - (piv[1] - y) ** 2)); return [piv[0] + side * dx, y]; };
    const PA = at(dA, -1), PB = at(dB, 1);
    return { k: `${W.FG}${Ls}${a}${b}`, cols: ['K', 'Ug', 'Eth'], A: { K: 0, Ug: UA, Eth: 0 }, B: { K: KB, Ug: UB, Eth: 0 }, FG: W.FG, hA: -dA, hB: -dB, dEth: 0,
      prompt: `A pendulum bob (${i('F')}<sub>G</sub> = ${W.FG} N) is let go from rest at A; air resistance is small enough to ignore. Here ${i('U')}<sub>g</sub> = 0 at the height of the pivot.`,
      pic: [rect(2.6, Z3, 5.0, Z3 + 0.3, 'wall'), ...zeroLine(Z3, 0.2, 7.6, 'above right'), { t: 'line', from: piv, to: PA, c: 'string' }, { t: 'line', from: piv, to: PB, c: 'tiltln' }, thing(PA), thing(PB, 0.3, true),
        { t: 'label', at: [PA[0], PA[1] - 0.85], s: 'A', c: 'ptl' }, { t: 'label', at: [PB[0] + 0.3, PB[1] + 0.3], s: 'B', c: 'ptl', anchor: 'start' },
        ...heightMark(PA[0] - 0.55, Z3, PA[1], -dA, -1), ...heightMark(Math.max(PB[0] + 0.9, 6.3), Z3, PB[1], -dB, 1)] };
  },
};

// ------------------------------------------------------------------ building a question, and the checker
const RANGES = { 1: { lo: 0, hi: 100, bottom: -0.2, top: 5.2 }, 2: { lo: 0, hi: 100, bottom: -0.2, top: 5.2 }, 3: { lo: -70, hi: 80, bottom: -0.6, top: 6.2 } };
/** A shape moved up by dy. */
const raised = (s, dy) => { const up = (p) => [p[0], p[1] + dy], o = { ...s }; for (const k of ['at', 'from', 'to']) if (s[k]) o[k] = up(s[k]); if (s.pts) o.pts = s.pts.map(up); return o; };
/** Two energies that are equal by accident (both nonzero) would read as a relationship: rejected. */
export function coincident(E) { const v = Object.values(E).filter((x) => x); return new Set(v).size !== v.length; }
function build(level, cases, rng, ctx) {
  const prevId = (ctx.prevKey || '').split('|')[1];
  for (let t = 0; t < 400; t++) {
    const id = pick(rng, Object.keys(cases).filter((k) => k !== prevId)), s = cases[id](rng);
    if (!s) continue;
    const A = Object.fromEntries(s.cols.map((k) => [k, s.A[k] || 0])), B = Object.fromEntries(s.cols.map((k) => [k, s.B[k] || 0]));
    if (coincident(A) || coincident(B) || Object.values(B).some((x) => x % STEP) || total(A) !== total(B)) continue;
    const R = { ...RANGES[level], x0: 9.1, x1: 17.6 };
    if (Object.values({ ...A, ...B }).some((x) => x < Math.max(R.lo, -60) || x > R.hi)) continue;
    const C = chart(s.cols, A, R);
    const barsOf = (c) => s.cols.map((k) => ({ id: k, x: c.xs[k], w: 0.8, name: `${NAMES[k]} at B`, start: 0 }));
    // on a phone the situation stands above the chart instead of beside it, so both are twice as big
    const phone = () => {
      const c = chart(s.cols, A, { ...R, x0: 0.9, x1: 7.9 }), up = R.top + 1.2;
      return { up, view: [-0.3, R.bottom - 1.05, 8.1, up + R.top + 0.95], scene: [...s.pic.map((x) => raised(x, up)), ...c.sc], chartGeo: { xs: c.xs, ky: c.ky, oy: c.oy }, input: { bars: barsOf(c), ky: c.ky, oy: c.oy } };
    };
    const q = {
      key: `${level}|${id}|${s.k}`, id, level, cols: s.cols, A, want: B, FG: s.FG, hA: s.hA, hB: s.hB, dEth: s.dEth, spring: !!s.spring, chartGeo: { xs: C.xs, ky: C.ky, oy: C.oy },
      prompt: `${s.prompt} The gray bars show the energy at A. <b>Drag the blue bars to show the energy at B.</b>`,
      alt: 'The situation with moments A and B, and an energy bar chart',
      view: [-0.3, R.bottom - 1.05, 18.0, R.top + 1.05], scene: [...s.pic, ...C.sc],
      input: { type: 'bars', bars: barsOf(C), lo: R.lo, hi: R.hi, step: STEP, ky: C.ky, oy: C.oy, unit: ' J', show: true, aria: 'Energy bars at B',
        hint: 'Drag each blue bar up or down (each step is 10 J). A bar left at zero counts as zero.' },
    };
    return Object.defineProperty(q, 'phone', { value: phone, writable: true }); // not listed among the question's data (two draws compare equal)
  }
  throw new Error('no situation found');
}
/** The working, in one or two short sentences. */
function working(q) {
  const T = total(q.A), B = q.want, parts = [];
  parts.push(`The total stays ${j(T)}.`);
  const hB = q.hB;
  parts.push(`At B, ${hB === 0 ? `${SYMH.Ug} = 0 (B is at the zero)` : `${SYMH.Ug} = ${i('F')}<sub>G</sub>${i('h')} = ${q.FG} N × ${hB < 0 ? '(−' + m(-hB) + ')' : m(hB)} = ${j(B.Ug)}`}`
    + (q.spring ? `, ${SYMH.Us} = 0 (the block has left the spring)` : '')
    + `, ${SYMH.Eth} = ${j(B.Eth)}${q.dEth ? ` (${j(q.A.Eth)} + ${j(q.dEth)})` : ''}, so ${SYMH.K} = ${j(B.K)}.`);
  return parts.join(' ');
}
export function checkBars(q, a) {
  if (!a) return { incomplete: 'Drag the blue bars first (a bar left at zero counts as zero).' };
  const got = Object.fromEntries(q.cols.map((k) => [k, a[k] ?? 0])), want = q.want;
  const after = afterShapes(q);
  if (q.cols.every((k) => got[k] === want[k])) return { right: true, reason: `${working(q)}`, after };
  const T = total(q.A), Tg = total(got);
  let lead = '';
  if (got.Eth < q.A.Eth) lead = `Thermal energy never goes down: friction only turns other energy into thermal energy, never back.`;
  else if (!q.dEth && got.Eth !== q.A.Eth) lead = `With no friction, no energy turns into thermal energy: ${SYMH.Eth} stays ${j(q.A.Eth)}.`;
  else if (q.dEth && got.Eth === q.A.Eth) lead = `Friction turned ${j(q.dEth)} into thermal energy between A and B, so ${SYMH.Eth} goes up by that much.`;
  else if (q.spring && got.Us !== 0) lead = `Once the block has left the spring, the spring stores no energy: ${SYMH.Us} = 0 at B.`;
  else if (got.Ug !== want.Ug && got.Ug === -want.Ug && want.Ug < 0) lead = `Below the zero, ${SYMH.Ug} is negative: ${SYMH.Ug} = ${i('F')}<sub>G</sub>${i('h')} with ${i('h')} measured up from the zero.`;
  else if (got.Ug !== want.Ug && q.level === 3) lead = `${SYMH.Ug} depends on the height measured from the stated zero, not from the ground.`;
  else if (got.Ug !== want.Ug) lead = `${SYMH.Ug} depends only on the height above the zero.`;
  else if (Tg !== T) lead = `The total at B must equal the total at A, ${j(T)}; yours adds up to ${j(Tg)}.`;
  const reveal = q.cols.map((k) => {
    const x = q.chartGeo.xs[k], y = q.chartGeo.oy + want[k] * q.chartGeo.ky;
    return [{ t: 'poly', pts: [[x - 0.45, q.chartGeo.oy], [x + 0.45, q.chartGeo.oy], [x + 0.45, y], [x - 0.45, y]], c: 'barAns' },
      { t: 'label', at: [x + 0.62, y + (want[k] >= 0 ? -0.05 : -0.35)], s: want[k] < 0 ? `−${-want[k]}` : String(want[k]), c: 'ans', anchor: 'start' }];
  }).flat();
  return { right: false, reason: `${lead ? lead + ' ' : ''}${working(q)}`, reveal, after, trap: lead || null };
}
/** Shown after any answer: the total, the same at A and at B, over the picture. */
function afterShapes(q) {
  const T = total(q.A), top = RANGES[q.level].top;
  return [{ t: 'label', at: [0.05, top + 0.5 + (q.up || 0)], s: `total at A = total at B = ${T < 0 ? '−' : ''}${Math.abs(T)} J`, c: 'ans', anchor: 'start' }];
}

const L1 = { id: 'nofric', title: 'No friction', intro: `Energy is conserved: the total at B equals the total at A. ${SYMH.Ug} = ${i('F')}<sub>G</sub>${i('h')}, with ${i('h')} the height above the stated zero. Drag each blue bar to its value at B (every step is 10 J).`,
  gen: (rng, ctx) => build(1, LEVEL1, rng, ctx), check: checkBars };
const L2 = { id: 'fric', title: 'With friction', intro: `Friction turns some energy into thermal energy ${SYMH.Eth}. The total (with ${SYMH.Eth}) is still conserved, and ${SYMH.Eth} never goes down.`,
  gen: (rng, ctx) => build(2, LEVEL2, rng, ctx), check: checkBars };
const L3 = { id: 'zero', title: 'Choose the zero', intro: `The zero of ${SYMH.Ug} is a choice. Here it is above the lowest place, so ${SYMH.Ug} = ${i('F')}<sub>G</sub>${i('h')} is <b>negative</b> below it (and the total can be negative too). Only changes in ${SYMH.Ug} matter for the motion.`,
  gen: (rng, ctx) => build(3, LEVEL3, rng, ctx), check: checkBars };

export default { id: 'energybars', title: TITLE, levels: [L1, L2, L3] };
