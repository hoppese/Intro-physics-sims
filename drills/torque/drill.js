// drills/torque/drill.js: Physics 1 concept drill, "Torque: which way does it turn?". Three levels:
//   1. One force: which way does the object start to turn? Draw the direction a marked point starts to move (or press
//      "It does not turn"), or slide a marker to clockwise / does not turn / counterclockwise.
//   2. Lever arm and angle: tap the force (of three) that gives the largest torque about the pivot.
//   3. Balance: slide a weight along a seesaw (or a meter stick, or a plank) to where it balances.
// No page code here: the tests run it in Node. Pictures are lists of shapes (engine/scene.js).
import { int, pick, shuffle, rad, norm360, angleDiff, dirOf } from '../engine/rand.js';
import { v, i } from '../engine/math.js';

export const TITLE = 'Streak drill: torque, which way does it turn?';
export const TOL = 30; // level 1: degrees either side of the right direction for the marked point
const dirv = (a) => [Math.cos(rad(a)), Math.sin(rad(a))];
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const cross = (r, F) => r[0] * F[1] - r[1] * F[0];
const r2 = (x) => Math.round(x * 100) / 100;
const fmt = (x, dp = 1) => x.toFixed(dp);
export const torqueZ = (O, P, F) => cross(sub(P, O), F);
const SENSE = { 1: 'counterclockwise', [-1]: 'clockwise', 0: 'does not turn' };
const rect = (x0, y0, x1, y1, c) => ({ t: 'poly', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c });
const note = (at, s, anchor) => ({ t: 'label', at, s, c: 'mute', anchor });
const plank = (a, b, w = 0.36, c = 'block') => { const u = sub(b, a), L = Math.hypot(...u), n = [-u[1] / L * w / 2, u[0] / L * w / 2]; return { t: 'poly', pts: [add(a, n), add(b, n), add(b, n, -1), add(a, n, -1)], c }; };
const pivotStand = (O) => [{ t: 'poly', pts: [add(O, [0, -0.12]), add(O, [-0.6, -1.0]), add(O, [0.6, -1.0])], c: 'stand' }, { t: 'circle', at: O, r: 0.2, c: 'center' }];
const forceArrow = (P, d, len, label, c = 'given') => ({ t: 'arrow', from: add(P, dirv(d), -len), to: P, c, w: 3, label, side: 1 });
function turnArc(O, s, R = 1.3, cls = 'ans sense') { return { t: 'arc', at: O, r: R, a0: s > 0 ? 20 : 160, a1: s > 0 ? 160 : 20, c: cls, head: true }; }

// ------------------------------------------------------------------ level 1: one force
// Each object: pivot O, the point where the force acts P, the force direction fd, a marked point M (where the student
// draws), and the picture.
function obj1(rng) {
  const kind = pick(rng, ['bar', 'bar', 'wheel', 'door', 'wrench']);
  const zero = rng() < 0.17;
  if (kind === 'bar') {
    const phi = int(rng, -3, 3) * 5, center = pick(rng, [true, false]), O = center ? [0, 1.0] : [-4.2, 1.0], L = center ? 4.6 : 8.4, u = dirv(phi);
    const e0 = center ? add(O, u, -L) : O, e1 = add(O, u, L);
    const along = center ? pick(rng, [-1, 1]) * pick(rng, [2.0, 2.8, 3.6]) : pick(rng, [3.0, 4.2, 5.4]);
    const P = add(O, u, along), M = center ? add(O, u, -Math.sign(along) * 4.3) : add(O, u, 8.1);
    const fd = zero ? norm360(phi + (along > 0 ? pick(rng, [0, 180]) : pick(rng, [0, 180]))) : norm360(phi + pick(rng, [55, 75, 90, 105, 125, 235, 255, 270, 285, 305]));
    return { kind, k: `${phi}${center}${along}${fd}`, O, P, M, fd, words: 'a bar that can turn about the pivot (the dot on the stand)',
      scene: [plank(e0, e1), ...pivotStand(O)] };
  }
  if (kind === 'wheel') {
    const O = [0.5, 1.2], R = 1.9, a = int(rng, 0, 11) * 30 + 15, P = add(O, dirv(a), R), M = add(O, dirv(a + pick(rng, [120, 180, 240])), R);
    const fd = zero ? norm360(a + pick(rng, [0, 180])) : norm360(a + pick(rng, [90, -90, 60, -60, 120, -120]));
    return { kind, k: `${a}${fd}${M.map(r2)}`, O, P, M, fd, words: 'a wheel that can turn about its axle (the dot)', flen: 1.6,
      scene: [{ t: 'circle', at: O, r: R, c: 'wheel' }, { t: 'circle', at: O, r: 0.2, c: 'center' }, { t: 'line', from: O, to: P, c: 'spoke' }, { t: 'line', from: O, to: M, c: 'spoke' }] };
  }
  if (kind === 'door') {
    const side = pick(rng, [1, -1]), O = [-4.4 * side, 1.0], th = int(rng, -2, 2) * 5, u = dirv(side > 0 ? th : 180 - th);
    const P = add(O, u, pick(rng, [4.6, 6.4])), M = add(O, u, 8.0), nrm = [-u[1], u[0]];
    const fd = zero ? dirOf(...(rng() < 0.5 ? u : [-u[0], -u[1]])) : norm360(dirOf(...(pick(rng, [true, false]) ? nrm : [-nrm[0], -nrm[1]])) + pick(rng, [0, 20, -20]));
    return { kind, k: `${side}${th}${r2(P[0])}${fd}`, O, P, M, fd, words: 'a door seen from above that turns about its hinge (the dot)',
      scene: [rect(side > 0 ? -7.4 : 7.4, 0.82, O[0] - 0.2 * side, 1.18, 'wall'), plank(O, add(O, u, 8.0), 0.3), { t: 'circle', at: O, r: 0.2, c: 'center' }, note([-7.3, 3.9], 'a door seen from above', 'start')] };
  }
  // a wrench on a bolt
  const O = [-2.6, 1.0], phi = int(rng, -4, 4) * 5 + pick(rng, [0, 180]), u = dirv(phi), P = add(O, u, 5.2), M = add(O, u, 5.8);
  const fd = zero ? norm360(phi + pick(rng, [0, 180])) : norm360(phi + pick(rng, [60, 90, 120, 240, 270, 300]));
  const hexPts = []; for (let k = 0; k < 6; k++) hexPts.push(add(O, dirv(k * 60 + 30), 0.55));
  return { kind, k: `${phi}${fd}`, O, P, M, fd, words: 'a wrench that turns a bolt (the dot)',
    scene: [plank(add(O, u, 0.5), add(O, u, 6.0), 0.5), { t: 'circle', at: O, r: 0.85, c: 'wrenchhead' }, { t: 'poly', pts: hexPts, c: 'bolt' }, { t: 'circle', at: O, r: 0.12, c: 'center' }] };
}
const STRIP_Y = -2.2, STRIP = [-5, 0, 5];
function strip() {
  const sc = [{ t: 'line', from: [-6.4, STRIP_Y], to: [6.4, STRIP_Y], c: 'track' }];
  STRIP.forEach((x, k) => {
    sc.push({ t: 'line', from: [x, STRIP_Y - 0.25], to: [x, STRIP_Y + 0.25], c: k === 1 ? 'tick one' : 'tick' });
    sc.push({ t: 'label', at: [x, STRIP_Y - 0.85], s: ['clockwise', 'does not turn', 'counterclockwise'][k], c: 'axt' });
  });
  return sc;
}
export const VIEW1 = [-7.5, -1.6, 7.5, 4.3], VIEW1S = [-7.5, -3.4, 7.5, 4.3];
function gen1(rng, ctx) {
  const kind = ctx.n % 3 === 2 ? 'slide' : 'draw';
  let o;
  do { o = obj1(rng); } while (`${o.kind}|${o.k}|${kind}` === ctx.prevKey);
  const F = dirv(o.fd), s = Math.sign(Math.round(torqueZ(o.O, o.P, F) * 1e6)), flen = o.flen || 2.0;
  const mdir = s === 0 ? null : norm360(dirOf(...sub(o.M, o.O)) + 90 * s);
  const scene = [...o.scene, forceArrow(o.P, o.fd, flen, '{v:F}'), { t: 'circle', at: o.P, r: 0.09, c: 'center' }];
  const q = { key: `${o.kind}|${o.k}|${kind}`, id: o.kind, kind, s, O: o.O, P: o.P, M: o.M, fd: o.fd, drawDir: mdir, ans: s };
  if (kind === 'draw') {
    scene.push({ t: 'circle', at: o.M, r: 0.42, c: 'markring' });
    Object.assign(q, { view: VIEW1, scene,
      prompt: `This is ${o.words}. The force ${v('F')} pushes on it. <b>Draw the direction the marked point starts to move</b>, or press “It does not turn”.`,
      input: { type: 'arrows', slots: [{ id: 'd', at: o.M, aria: 'The way the marked point moves', maxLen: 3, minLen: 1, keyLen: 2 }], zero: 'It does not turn',
        hint: 'Drag from the marked point the way it would start to move.' } });
  } else {
    Object.assign(q, { view: VIEW1S, scene: [...scene, ...strip()],
      prompt: `This is ${o.words}. The force ${v('F')} pushes on it. Which way does it start to turn? <b>Slide the marker.</b>`,
      input: { type: 'track', start: 1, aria: 'Which way it turns', idle: 'Slide the marker: clockwise, does not turn, or counterclockwise.', hint: 'Drag the marker along the line.',
        stops: STRIP.map((x, k) => ({ at: [x, STRIP_Y], v: k - 1, say: ['It turns clockwise', 'It does not turn', 'It turns counterclockwise'][k] })) } });
  }
  return q;
}
const NO_ARM1 = `The force points straight through the pivot, so it has no lever arm: it cannot turn the object (the pivot just pushes back).`;
function check1(q, a) {
  let got;
  if (q.kind === 'draw') {
    if (!a || (!a.d && !a.zero)) return { incomplete: 'Draw an arrow from the marked point, or press “It does not turn”.' };
    got = a.zero ? 0 : q.s !== 0 && angleDiff(a.d.dir, q.drawDir) <= TOL ? q.s : 'wrong';
  } else {
    if (a == null) return { incomplete: 'Slide the marker to your answer first.' };
    got = a;
  }
  const after = q.s === 0 ? [{ t: 'label', at: add(q.O, [0, 0.8]), s: 'no turn', c: 'ans' }] : [turnArc(q.O, q.s, 1.2)];
  const mark = q.kind !== 'draw' ? [] : q.s === 0 ? [{ t: 'label', at: add(q.M, [0, 0.7]), s: 'does not move', c: 'ans' }] : [{ t: 'arrow', from: q.M, to: add(q.M, dirv(q.drawDir), 1.8), c: 'ans', w: 3 }];
  const why = q.s === 0 ? NO_ARM1 : `Hold the pivot still and push along ${v('F')}: the object turns ${SENSE[q.s]}${q.kind === 'draw' ? `, and the marked point moves around the pivot, square to the line from the pivot to it` : ''}.`;
  if (got === q.s) return { right: true, reason: why, after: [...after, ...mark] };
  let lead = '';
  if (got === 0) lead = `This force does not point through the pivot, so it has a lever arm and turns the object.`;
  else if (q.s === 0) lead = '';
  else if (q.kind === 'draw' && angleDiff(a.d.dir, q.fd) <= 25) lead = `That is the direction of the force. The marked point is elsewhere on the object and moves around the pivot.`;
  else if (q.kind === 'draw' && angleDiff(a.d.dir, q.drawDir) < 90) lead = `Right way round, but a point on a turning object moves square to the line from the pivot to it.`;
  else lead = `That turns it the other way. Picture the pivot held still while ${v('F')} pushes.`;
  const reveal = q.kind === 'draw' ? mark
    : [{ t: 'line', from: [STRIP[q.s + 1], STRIP_Y - 0.3], to: [STRIP[q.s + 1], STRIP_Y + 0.95], c: 'ans thick' }, { t: 'circle', at: [STRIP[q.s + 1], STRIP_Y], r: 0.24, c: 'dot ans' }];
  return { right: false, reason: `${lead ? lead + ' ' : ''}${why}`, reveal, after, trap: lead || null };
}

// ------------------------------------------------------------------ level 2: which force gives the largest torque?
// Three forces on one object; torque = r F sin θ (r from the pivot, θ between r and F). The largest is clear: at least
// 25% more than the next, and never two the same.
const LBL = ['A', 'B', 'C'];
function forcesQ(rng, kind) {
  const O = [-5.6, -0.6], u = [1, 0];
  let fs; // { r (m), ang (degrees between bar and force, measured from +bar direction), F (N) }
  if (kind === 'door' || kind === 'wrench') {
    // the same force at three places, each square to the bar or slanted (the slant marked); the largest is not always
    // the one farthest out
    const rs = shuffle(rng, kind === 'door' ? [0.3, 0.5, 0.7, 0.9] : [0.1, 0.2, 0.3]).slice(0, 3);
    fs = rs.map((r) => ({ r, ang: pick(rng, [90, 90, 30, 40, 50, 60, 120, 140, 150]), F: kind === 'door' ? 40 : 50 }));
  } else {
    // different forces at different places, all square to the bar: F × r decides
    const rsx = shuffle(rng, [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]).slice(0, 3), Fs = shuffle(rng, [20, 25, 30, 40, 50, 60]).slice(0, 3);
    const opts = rsx.map((r, k) => [Fs[k], r]);
    fs = opts.map(([F, r]) => ({ r, ang: 90, F }));
    const rs = fs.map((f) => f.r).sort((a, c) => a - c);
    if (rs[1] - rs[0] < 0.19 || rs[2] - rs[1] < 0.19) return null;
  }
  fs.forEach((f) => { f.tau = r2(f.F * f.r * Math.abs(Math.sin(rad(f.ang)))); });
  const sorted = fs.map((f) => f.tau).sort((a, b) => b - a);
  if (sorted[0] < 1.25 * sorted[1] || new Set(sorted).size < 3) return null;
  return { kind, fs, O, u };
}
export const SCALE2 = { door: 12, wrench: 30, mixed: 11 }; // picture units per meter
function gen2(rng, ctx) {
  let Q; const kind0 = pick(rng, ['door', 'wrench', 'mixed']);
  do { Q = forcesQ(rng, kind0); } while (!Q || `${Q.kind}|${Q.fs.map((f) => f.r + ':' + f.ang + ':' + f.F).join(',')}` === ctx.prevKey);
  const { kind, fs, O } = Q, sc = SCALE2[kind];
  const len = kind === 'wrench' ? 0.34 * sc : 1.0 * sc;
  const scene = [];
  if (kind === 'door') scene.push(rect(-7.4, O[1] - 0.18, O[0] - 0.2, O[1] + 0.18, 'wall'), plank(O, [O[0] + len, O[1]], 0.3), { t: 'circle', at: O, r: 0.2, c: 'center' }, note([-7.3, 3.0], 'a door seen from above', 'start'));
  else if (kind === 'wrench') {
    const hexPts = []; for (let k = 0; k < 6; k++) hexPts.push(add(O, dirv(k * 60 + 30), 0.55));
    scene.push(plank(add(O, [0.5, 0]), [O[0] + len, O[1]], 0.55), { t: 'circle', at: O, r: 0.85, c: 'wrenchhead' }, { t: 'poly', pts: hexPts, c: 'bolt' }, { t: 'circle', at: O, r: 0.12, c: 'center' });
  } else scene.push(plank(O, [O[0] + len, O[1]], 0.36), ...pivotStand(O));
  // a ruler of distances under the bar
  const step = kind === 'wrench' ? 0.05 : 0.1;
  for (let d = 0; d <= (kind === 'wrench' ? 0.3 : 1.0) + 1e-9; d += step) {
    const x = O[0] + d * sc, big = Math.round(d / step) % 2 === 0;
    scene.push({ t: 'line', from: [x, O[1] - 1.25], to: [x, O[1] - (big ? 1.55 : 1.42)], c: 'tick' });
    if (big) scene.push({ t: 'label', at: [x, O[1] - 2.05], s: `${+d.toFixed(2)} m`.replace(/^0 m$/, '0'), c: 'tickl' });
  }
  scene.push({ t: 'line', from: [O[0], O[1] - 1.25], to: [O[0] + len, O[1] - 1.25], c: 'tick' });
  // each force pulls on the bar from where it acts, away from the bar (the arrows start on the bar and point up)
  const items = fs.map((f, k) => {
    const P = [O[0] + f.r * sc, O[1]], d = f.ang, L = kind === 'mixed' ? 0.8 + f.F / 40 : 2.2, to = add(P, dirv(d), L);
    return { P, d, L, to, mid: add(P, dirv(d), L * 0.6), f, name: LBL[k] };
  });
  items.forEach((it) => {
    scene.push({ t: 'arrow', from: it.P, to: it.to, c: 'given', w: 3 }, { t: 'circle', at: it.P, r: 0.09, c: 'center' });
    // the name: at the tip for the upright forces of different sizes; beside the foot, away from a slanted arrow, otherwise
    const cx = Math.cos(rad(it.d)), foot = cx < -0.1 ? 'start' : 'end';
    if (kind === 'mixed') scene.push({ t: 'label', at: add(it.to, dirv(it.d), 0.5), s: `${it.name}: ${it.f.F} N`, c: 'flab' });
    else scene.push({ t: 'label', at: add(it.P, [foot === 'end' ? -0.3 : 0.3, 0.45]), s: it.name, c: 'flab', anchor: foot });
    const acute = it.d > 90 ? 180 - it.d : it.d;
    if (acute !== 90) scene.push({ t: 'arc', at: it.P, r: 0.8, a0: it.d > 90 ? it.d : 0, a1: it.d > 90 ? 180 : it.d, c: 'ang' }, { t: 'label', at: add(it.P, dirv(it.d > 90 ? (it.d + 180) / 2 : it.d / 2), 1.35), s: `${acute}°`, c: 'ang' });
  });
  const best = fs.reduce((b, f, k) => (f.tau > fs[b].tau ? k : b), 0);
  const word = { door: `The same ${fs[0].F} N pull is applied at three places on a door (seen from above).`, wrench: `The same ${fs[0].F} N pull is applied at three places on a wrench.`, mixed: 'Three forces push on a bar that can turn about the pivot; each is square to the bar.' }[kind];
  return { key: `${kind}|${fs.map((f) => f.r + ':' + f.ang + ':' + f.F).join(',')}`, id: kind, kind, fs, best, items: items.map((it) => ({ P: it.P, to: it.to, name: it.name })), O,
    tap: items[best].mid, tapWrong: items[(best + 1) % 3].mid,
    prompt: `${word} <b>Tap the force that gives the largest torque</b> about the ${kind === 'door' ? 'hinge' : kind === 'wrench' ? 'bolt' : 'pivot'}.`,
    view: [-7.5, -2.9, 7.5, 3.4], scene,
    input: { type: 'point', box: [-7.5, -2.9, 7.5, 3.4], step: 0.25, start: [0, 2.5], aria: 'Pointer: put it on a force', hint: 'Tap the force arrow you choose.' } };
}
/** Distance from point p to the segment a–b. */
export function segDist(p, a, b) {
  const d = sub(b, a), L2 = d[0] ** 2 + d[1] ** 2, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / L2));
  return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1]);
}
export function tapped(q, p) {
  let k = -1, bd = 1.3;
  q.items.forEach((it, j) => { const dd = segDist(p, it.P, it.to); if (dd < bd) { bd = dd; k = j; } });
  return k;
}
function check2(q, a) {
  if (!a) return { incomplete: 'Tap one of the force arrows first.' };
  const k = tapped(q, a);
  if (k < 0) return { incomplete: 'Tap on one of the force arrows (A, B or C).' };
  const f = q.fs, b = f[q.best];
  const tauWords = f.map((x, j) => `${q.items[j].name}: ${x.F} N × ${fmt(x.r, 2)} m${Math.abs(Math.abs(x.ang) - 90) > 1 ? ` × sin ${Math.abs(x.ang) > 90 ? 180 - Math.abs(x.ang) : Math.abs(x.ang)}°` : ''} = ${fmt(x.tau, 1)} N·m`).join('; ');
  const bp = q.items[q.best].P, after = [{ t: 'label', at: add(bp, [bp[0] > 2 ? 0.4 : bp[0] < -3 ? -0.4 : 0, -0.75]), s: `largest: {i:τ} = ${fmt(b.tau, 1)} N·m`, c: 'ans', anchor: bp[0] > 2 ? 'end' : bp[0] < -3 ? 'start' : 'middle' }];
  after.push({ t: 'circle', at: q.items[q.best].P, r: 0.35, c: 'ringans' });
  const why = `τ = ${i('rF')} sin θ: ${tauWords}.`;
  if (k === q.best) return { right: true, reason: `${q.items[k].name} gives the largest torque. ${why}`, after };
  const g = f[k];
  let lead = '';
  if (Math.abs(Math.sin(rad(g.ang))) < 0.95 && g.r >= b.r) lead = `Distance alone is not enough: a slanted force turns the object less, because only its part square to the bar counts.`;
  else if (g.F > b.F && g.r < b.r) lead = `A bigger force close to the pivot can give less torque: torque is force times distance.`;
  else if (g.r > b.r && g.F < b.F) lead = `Farther out helps, but a smaller force can still give less torque: multiply force by distance.`;
  else if (g.r < b.r) lead = `Closer to the ${q.kind === 'door' ? 'hinge' : 'pivot'} means a shorter lever arm and less torque.`;
  return { right: false, reason: `${lead ? lead + ' ' : ''}${why}`, after, reveal: [{ t: 'circle', at: q.items[q.best].P, r: 0.5, c: 'ringans' }], trap: lead || null };
}

// ------------------------------------------------------------------ level 3: balance
// The marker slides along the beam (stops every 0.1 m on both sides, or 5 cm on a meter stick). Right within one stop.
export const BAL = {
  seesaw: { unit: 'm', stop: 0.1, half: 2.0, sc: 3.2, masses: [18, 20, 24, 25, 28, 30, 32, 35, 36, 40, 42, 45], mu: 'kg' },
  stick: { unit: 'cm', stop: 5, half: 50, sc: 0.13, masses: [50, 100, 150, 200, 250, 300], mu: 'g' },
};
function balanceQ(rng, kind) {
  if (kind === 'plank') {
    // a uniform plank of weight Wp on a pivot off its middle; the center is c from the pivot (on the long side); put a
    // block of weight w on the short side so that w × d = Wp × c
    const Wp = pick(rng, [120, 150, 180, 200, 240]), c = pick(rng, [0.3, 0.4, 0.5, 0.6]), w = pick(rng, [60, 80, 100, 120, 160, 300]);
    const d = Wp * c / w;
    return { kind, side: pick(rng, [1, -1]), Wp, c, w, d: Math.round(d * 1000) / 1000, half: 1.8 - c, long: 1.8 + c, stop: 0.1, unit: 'm', sc: 3.2 };
  }
  const B = BAL[kind], m1 = pick(rng, B.masses), m2 = pick(rng, B.masses.filter((x) => x !== m1));
  const d1 = kind === 'seesaw' ? int(rng, 6, 19) / 10 : int(rng, 2, 9) * 5;
  const d2 = m1 * d1 / m2;
  return { kind, side: pick(rng, [1, -1]), m1, m2, d1, d: Math.round(d2 * 1000) / 1000, half: B.half, stop: B.stop, unit: B.unit, sc: B.sc, mu: B.mu };
}
const near = (a, b) => Math.abs(a - b) < 1e-6;
function okBalance(Q) {
  const onGrid = near(Math.round(Q.d / Q.stop) * Q.stop, Q.d);
  if (!onGrid || Q.d < 2 * Q.stop || Q.d > Q.half - Q.stop) return false;
  if (Q.kind === 'plank') return Math.abs(Q.d - Q.c) >= 3 * Q.stop && !near(Q.d, 1) && Q.w !== Q.Wp;
  const inv = Q.m2 * Q.d1 / Q.m1;
  return Math.abs(Q.d - Q.d1) >= 3 * Q.stop && Math.abs(Q.d - inv) >= 3 * Q.stop && !near(Q.m1 / Q.m2, 2) && !near(Q.m2 / Q.m1, 2) && !near(Q.d, 1);
}
const dstr = (Q, x) => (Q.unit === 'cm' ? `${Math.round(x)} cm` : `${(Math.round(x * 100) / 100).toFixed(2).replace(/0$/, '')} m`);
function gen3(rng, ctx) {
  let Q; const kind0 = pick(rng, ['seesaw', 'seesaw', 'stick', 'plank']);
  do { Q = balanceQ(rng, kind0); } while (!okBalance(Q) || `${Q.kind}|${Q.m1 ?? Q.Wp}|${Q.m2 ?? Q.w}|${Q.d1 ?? Q.c}|${Q.side}` === ctx.prevKey);
  const s = Q.side, sc = Q.sc, O = [0, 0.6], scene = [], n = Math.round(Q.half / Q.stop), nLong = Q.kind === 'plank' ? Math.round(Q.long / Q.stop) : n;
  const kLo = s > 0 ? -nLong : -n, kHi = s > 0 ? n : nLong; // marks from one end of the beam to the other
  const X = (d) => O[0] + d * sc; // d signed, + to the right
  if (Q.kind === 'plank') {
    // a plank 3.6 m long: its center is c from the pivot on side -s (the long side); the short side reaches 1.8 - c
    const cx = -s * Q.c, x0 = cx - 1.8, x1 = cx + 1.8;
    scene.push(plank([X(x0), O[1] + 0.18], [X(x1), O[1] + 0.18], 0.36), ...pivotStand(O),
      { t: 'arrow', from: [X(cx), O[1] + 0.18], to: [X(cx), O[1] - 1.3], c: 'given', w: 3 }, { t: 'label', at: [X(cx) - 0.25 * s, O[1] - 1.05], s: `plank ${Q.Wp} N`, c: 'flab', anchor: s > 0 ? 'end' : 'start' },
      { t: 'circle', at: [X(cx), O[1] + 0.18], r: 0.1, c: 'center' });
  } else {
    scene.push(plank([X(-Q.half), O[1] + 0.18], [X(Q.half), O[1] + 0.18], Q.kind === 'stick' ? 0.3 : 0.36), ...pivotStand(O));
    const x1 = X(-s * Q.d1);
    if (Q.kind === 'seesaw') scene.push(rect(x1 - 0.5, O[1] + 0.36, x1 + 0.5, O[1] + 1.36, 'crate'), { t: 'label', at: [x1, O[1] + 1.75], s: `${Q.m1} kg`, c: 'flab' });
    else scene.push({ t: 'line', from: [x1, O[1]], to: [x1, O[1] - 0.9], c: 'string' }, rect(x1 - 0.35, O[1] - 1.6, x1 + 0.35, O[1] - 0.9, 'crate'), { t: 'label', at: [x1, O[1] - 2.05], s: `${Q.m1} g`, c: 'flab' });
  }
  // the ruler: marks every stop, numbers every 5 stops (distance from the pivot)
  for (let k = kLo; k <= kHi; k++) {
    const x = X(k * Q.stop), big = k % 5 === 0;
    const up = Q.kind === 'stick', y0 = up ? O[1] + 0.36 : O[1], dy = up ? 1 : -1;
    scene.push({ t: 'line', from: [x, y0], to: [x, y0 + dy * (big ? 0.26 : 0.14)], c: 'tick' });
    if (big && k !== 0 && Math.abs(x) > 1.0) scene.push({ t: 'label', at: [x, up ? O[1] + 0.95 : O[1] - 0.6], s: dstr(Q, Math.abs(k * Q.stop)), c: 'tickl' });
  }
  const what = Q.kind === 'seesaw' ? `a ${Q.m2} kg child` : Q.kind === 'stick' ? `a ${Q.m2} g mass` : `a ${Q.w} N block`;
  const stops = []; for (let k = kLo; k <= kHi; k++) if (k !== 0) stops.push({ at: [X(k * Q.stop), O[1] + 0.18], v: r2(k * Q.stop), say: `${what[0].toUpperCase() + what.slice(1)} ${dstr(Q, Math.abs(k * Q.stop))} ${k > 0 ? 'right' : 'left'} of the pivot` });
  const story = Q.kind === 'seesaw' ? `A ${Q.m1} kg child sits ${dstr(Q, Q.d1)} from the pivot of a seesaw. Where must ${what} sit so the seesaw balances?`
    : Q.kind === 'stick' ? `A meter stick balances on its middle. A ${Q.m1} g mass hangs ${dstr(Q, Q.d1)} from the middle. Where must ${what} hang so it balances again?`
      : `A uniform plank (weight ${Q.Wp} N) rests on a pivot that is not at its middle: its center is ${dstr(Q, Q.c)} from the pivot. Where must ${what} sit so it balances?`;
  return { key: `${Q.kind}|${Q.m1 ?? Q.Wp}|${Q.m2 ?? Q.w}|${Q.d1 ?? Q.c}|${Q.side}`, id: Q.kind, Q, ans: r2(s * Q.d), O, sc,
    wrongStop: stops.findIndex((x) => Math.abs(x.v + r2(s * Q.d)) < 1e-6), // for testing: the same distance on the wrong side
    prompt: `${story} <b>Slide the marker</b> to the place. (The beam's own weight acts at its middle${Q.kind === 'plank' ? ', drawn as an arrow' : ', at the pivot'}.)`,
    view: [-7.5, Q.kind === 'stick' ? -2.4 : -0.9, 7.5, 3.4], scene,
    input: { type: 'track', start: stops.findIndex((x) => x.v > 0) - 1, stops, aria: 'Where the weight goes', idle: 'Slide the marker along the beam.', hint: `Drag the marker along the beam (stops every ${Q.unit === 'cm' ? Q.stop + ' cm' : Q.stop + ' m'}).` } };
}
function check3(q, a) {
  if (a == null) return { incomplete: 'Slide the marker to your answer first.' };
  const Q = q.Q, tol = Q.stop * 1.01, s = Q.side;
  const right = Math.abs(a - q.ans) <= tol;
  const x = q.O[0] + q.ans * q.sc;
  const eq = Q.kind === 'plank' ? `${Q.w} N × ${dstr(Q, Q.d)} = ${Q.Wp} N × ${dstr(Q, Q.c)}` : `${Q.m1} ${Q.mu} × ${dstr(Q, Q.d1)} = ${Q.m2} ${Q.mu} × ${dstr(Q, Q.d)}`;
  const after = [{ t: 'line', from: [x, q.O[1] + 0.4], to: [x, q.O[1] + 2.2], c: 'ans thick' }, { t: 'label', at: [x, q.O[1] + 2.6], s: dstr(Q, Q.d), c: 'ans' }];
  const why = `Balanced when the torques match: ${eq}${Q.kind === 'seesaw' || Q.kind === 'stick' ? ` (each weight is mass × ${i('g')}, and ${i('g')} cancels)` : ''}.`;
  if (right) return { right, reason: why, after };
  let lead = '';
  if (Math.sign(a) === Math.sign(q.ans) * -1 && Q.kind !== 'plank') lead = `On the same side as the first ${Q.kind === 'stick' ? 'mass' : 'child'}, both weights turn it the same way: it must go on the other side.`;
  else if (Math.sign(a) !== Math.sign(q.ans)) lead = `On the plank's long side it adds to the plank's own turning: it must go on the short side.`;
  else if (Q.kind !== 'plank' && Math.abs(Math.abs(a) - Q.d1) <= tol) lead = `The same distance only balances equal weights; the ${Q.m2 > Q.m1 ? 'heavier one goes closer in' : 'lighter one goes farther out'}.`;
  else if (Q.kind !== 'plank' && Math.abs(Math.abs(a) - Q.m2 * Q.d1 / Q.m1) <= tol) lead = `That ratio is upside down: the heavier weight goes closer to the pivot.`;
  else lead = Math.abs(a) > Math.abs(q.ans) ? `Too far out: there it would turn the beam its way.` : `Too close in: there it would not turn the beam enough.`;
  return { right: false, reason: `${lead} ${why}`, after, reveal: after, trap: lead };
}

const L1 = { id: 'one', title: 'One force: which way?', intro: `Hold the pivot still in your mind and let the force push: the object starts to turn clockwise or counterclockwise, or not at all if the force points straight through the pivot. Usually you draw the way a marked point starts to move; sometimes you slide a marker.`, gen: gen1, check: check1 };
const L2 = { id: 'arm', title: 'Lever arm and angle', intro: `Torque = force × distance from the pivot × sin θ (θ between the bar and the force). Farther out, more square to the bar and bigger forces give more torque. Tap the force with the largest torque.`, gen: gen2, check: check2 };
const L3 = { id: 'balance', title: 'Balance', intro: `A beam balances when the torques on the two sides match: weight × distance on one side equals weight × distance on the other. Slide the marker to where the new weight goes. Within one mark counts.`, gen: gen3, check: check3 };

export default { id: 'torque', title: TITLE, levels: [L1, L2, L3] };
