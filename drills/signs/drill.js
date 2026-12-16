// drills/signs/drill.js: Physics 1 concept drill, "Positive, negative or zero?". Four levels: the sign of a velocity
// component, of an acceleration component, of the work done by a named force, and of a torque about a marked pivot
// (counterclockwise positive). No page code here: the tests run it in Node. Pictures are lists of shapes (engine/scene.js).
//
// Two questions in three are answered by sliding a marker onto the negative, zero or positive part of a number line drawn
// under the picture (input 'track'); one in three by pressing one of three large buttons (input 'choice'). After any
// answer the picture shows the answer: the velocity or acceleration arrow, the part of the force along the motion, or a
// curved arrow for the way the object would turn. Each classic mistake has its own first sentence.
import { int, pick, rad, norm360, angleDiff, dirOf } from '../engine/rand.js';
import { v, c } from '../engine/math.js';

export const TITLE = 'Streak drill: positive, negative or zero?';
const dirv = (a) => [Math.cos(rad(a)), Math.sin(rad(a))];
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
const r2 = (x) => Math.round(x * 100) / 100;
export const WORD = { [-1]: 'negative', 0: 'zero', 1: 'positive' };
const SYM = { [-1]: '<', 0: '=', 1: '>' };

// ------------------------------------------------------------------ drawing helpers
const rect = (x0, y0, x1, y1, cl) => ({ t: 'poly', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c: cl });
const GY = -0.6; // the floor or track
const floor = (x0 = -6.6, x1 = 6.6) => [rect(x0, GY - 0.7, x1, GY, 'groundfill'), { t: 'line', from: [x0, GY], to: [x1, GY], c: 'surface' }];
/** A cart (or car) centered at x on the floor; its middle is returned too. */
function cart(x, y = GY, cl = 'car') {
  return { mid: [x, y + 0.75], shapes: [rect(x - 0.85, y + 0.3, x + 0.85, y + 1.15, cl), { t: 'circle', at: [x - 0.5, y + 0.22], r: 0.22, c: 'tire' }, { t: 'circle', at: [x + 0.5, y + 0.22], r: 0.22, c: 'tire' }] };
}
const ball = (at, r = 0.38) => ({ t: 'circle', at, r, c: 'ball' });
const note = (at, s, anchor) => ({ t: 'label', at, s, c: 'mute', anchor });
/** The stated + direction: an orange arrow along direction d (degrees) with "+x" (or the name given) at its tip. */
function plusAxis(at, d, name = 'x', len = 2.2) {
  const u = dirv(d), from = add(at, u, -len / 2), to = add(at, u, len / 2);
  const lab = Math.abs(u[0]) > 0.7 ? add(to, [u[0] > 0 ? 0.25 : -0.25, -0.05]) : add(to, [0.15, u[1] > 0 ? 0.4 : -0.7]);
  return [{ t: 'arrow', from, to, c: 'axis hi', w: 2.6 },
    { t: 'label', at: lab, s: `+{i:${name}}`, c: 'axl hi', anchor: Math.abs(u[0]) > 0.7 ? (u[0] > 0 ? 'start' : 'end') : 'middle' }];
}
/** Motion-diagram dots along direction d (0 or 180 horizontal, 90 or 270 vertical) from the start, with gaps; times under. */
function dots(start, d, gaps, timeStep = '1 s', labelSide = 'below') {
  const u = dirv(d), out = [];
  let p = start, t = 0;
  const pts = [p];
  for (const g of gaps) { p = add(p, u, g); pts.push(p); }
  const step = parseFloat(timeStep), unit = timeStep.replace(/^[\d.]+\s*/, '');
  pts.forEach((q, k) => {
    out.push({ t: 'circle', at: q, r: 0.13, c: 'mdot' });
    const lab = labelSide === 'below' ? add(q, [0, -0.6]) : add(q, [0.35, -0.02]);
    out.push({ t: 'label', at: lab, s: `${r2(t)} ${unit}`, c: 'small', anchor: labelSide === 'below' ? 'middle' : 'start' });
    t += step;
  });
  return { pts, shapes: out };
}
const gapsFor = (kind) => ({ steady: [1.8, 1.8, 1.8], up: [1.0, 1.85, 2.7], down: [2.7, 1.85, 1.0] }[kind]);
/** Centered start for a run of gaps along direction sign m (1 or -1) about x = 0. */
const startX = (gaps, m) => -m * gaps.reduce((a, b) => a + b, 0) / 2;
const ansArrow = (from, d, label, len = 1.9) => ({ t: 'arrow', from, to: add(from, dirv(d), len), c: 'ans', label, lpos: 'tip', w: 3.4 });
const ansNote = (at, s, anchor) => ({ t: 'label', at, s, c: 'ans', anchor });

// ------------------------------------------------------------------ the number line under the picture, and the answer
export const NL = -2.1; // height of the number line
export const STOPS = [-4, 0, 4];
function numberLine() {
  const sc = [{ t: 'line', from: [-5.8, NL], to: [5.8, NL], c: 'track' }];
  STOPS.forEach((x, k) => {
    sc.push({ t: 'line', from: [x, NL - 0.25], to: [x, NL + 0.25], c: k === 1 ? 'tick one' : 'tick' });
    sc.push({ t: 'label', at: [x, NL - 0.95], s: ['− negative', '0 zero', '+ positive'][k], c: 'axt' });
  });
  return sc;
}
const VIEW_TRACK = [-7.5, -3.3, 7.5, 4.25], VIEW_CHOICE = [-7.5, -1.45, 7.5, 4.25];
/** Turn a built case into a question: number line (two in three) or three buttons (one in three). */
function makeQ(lvId, id, b, n) {
  const kind = n % 3 === 2 ? 'choice' : 'track';
  const q = {
    key: `${lvId}|${id}|${b.k ?? ''}|${kind}`, id, kind, ans: b.ans, qty: b.qty, F: b.F,
    prompt: b.prompt, why: b.why, ok: b.ok, traps: b.traps || {}, after: b.after,
    view: kind === 'track' ? VIEW_TRACK : VIEW_CHOICE, scene: kind === 'track' ? [...b.scene, ...numberLine()] : b.scene,
    alt: b.alt,
  };
  if (kind === 'track') {
    q.input = { type: 'track', start: 1, aria: 'Sign marker', idle: 'Slide the marker to negative, zero or positive.',
      hint: 'Drag the marker onto the negative, zero or positive part of the line.',
      stops: STOPS.map((x, k) => ({ at: [x, NL], v: k - 1, say: `${b.qty} is ${WORD[k - 1]}` })) };
  } else {
    q.input = { type: 'choice', options: ['<b class="sgn">−</b> Negative', '<b class="sgn">0</b> Zero', '<b class="sgn">+</b> Positive'] };
    q.answer = b.ans + 1;
  }
  return q;
}
/** Check either kind: the answer is -1, 0 or 1 (a track value, or a button 0, 1, 2). */
export function checkSign(q, a) {
  if (a == null) return { incomplete: q.kind === 'track' ? 'Slide the marker to your answer first.' : 'Press one of the three answers first.' };
  const got = q.kind === 'choice' ? a - 1 : a;
  if (![-1, 0, 1].includes(got)) return { incomplete: 'Choose negative, zero or positive first.' };
  const right = got === q.ans;
  const after = q.after;
  if (right) return { right, reason: q.ok, after };
  const lead = q.traps[got] || '';
  const reveal = q.kind === 'track' ? [{ t: 'line', from: [STOPS[q.ans + 1], NL - 0.3], to: [STOPS[q.ans + 1], NL + 0.95], c: 'ans thick' }, { t: 'circle', at: [STOPS[q.ans + 1], NL], r: 0.24, c: 'dot ans' }] : null;
  return { right, reason: (lead ? lead + ' ' : '') + q.why, after, reveal, trap: lead || null };
}
function pickCase(cases, rng, ctx, weights) {
  const prevId = (ctx.prevKey || '').split('|')[1];
  const ids = Object.keys(cases).filter((k) => k !== prevId);
  if (!weights) return pick(rng, ids);
  const tot = ids.reduce((s, k) => s + (weights[k] || 1), 0);
  let r = rng() * tot;
  for (const k of ids) { r -= weights[k] || 1; if (r < 0) return k; }
  return ids[ids.length - 1];
}

// ------------------------------------------------------------------ level 1: velocity
const VX = c('v', 'x'), VY = c('v', 'y'), AX = c('a', 'x'), AY = c('a', 'y');
export const LEVEL1 = {
  // a cart on a level track: dots every second, + to the right or left
  'cart': { build(rng) {
    const m = pick(rng, [1, -1]), p = pick(rng, [1, -1]), kind = pick(rng, ['steady', 'up', 'down']), gaps = gapsFor(kind);
    const D = dots([startX(gaps, m), 1.9], m > 0 ? 0 : 180, gaps), last = D.pts[D.pts.length - 1], C = cart(last[0]);
    const ans = m * p;
    return { k: `${m}${p}${kind}`, ans, qty: 'The velocity component', scene: [...floor(), ...D.shapes, ...C.shapes, ...plusAxis([0, 3.7], p > 0 ? 0 : 180)],
      prompt: `The dots show where a cart was each second, at the times written under them. Is its velocity component ${VX} positive, negative or zero?`,
      ok: `It moves ${ans > 0 ? 'the same way as' : 'opposite to'} +${'<i>x</i>'}, so ${VX} is ${WORD[ans]}.`,
      why: `From 0 s to 3 s the cart moves ${ans > 0 ? 'the same way as' : 'opposite to'} the + arrow, so ${VX} is ${WORD[ans]}.`,
      traps: { 0: `It does move: the dots are at different places.`, [-ans]: ans < 0 ? `Check which way the + arrow points: it is not always to the right.` : `Follow the times: the cart goes from 0 s to 3 s.` },
      after: [ansArrow(add(C.mid, [0.95 * m, -0.1]), m > 0 ? 0 : 180, '{v:v}', 1.5), ansNote([0, 2.75], `{i:v}{s:x} ${SYM[ans]} 0`)] };
  } },
  'rest': { build(rng) {
    const p = pick(rng, [1, -1]), x = int(rng, -3, 3) * 0.5, C = cart(x), t = pick(rng, [3, 4, 5]);
    return { k: `${p}${x}${t}`, ans: 0, qty: 'The velocity component', scene: [...floor(), ...C.shapes, { t: 'circle', at: [x, 1.9], r: 0.13, c: 'mdot' }, note([x, 1.2], `0 s to ${t} s`), ...plusAxis([0, 3.7], p > 0 ? 0 : 180)],
      prompt: `A cart sits on a level track: its dot was at the same place at every time from 0 s to ${t} s. Is its velocity component ${VX} positive, negative or zero?`,
      ok: `It does not move, so ${VX} = 0.`, why: `The cart stays in one place, so it has no velocity: ${VX} = 0, whichever way + points.`,
      traps: { 1: `Which way + points does not matter when nothing moves.`, [-1]: `Which way + points does not matter when nothing moves.` },
      after: [ansNote([x, 3.0], '{i:v}{s:x} = 0')] };
  } },
  'elevator': { build(rng) {
    const m = pick(rng, [1, -1]), p = pick(rng, [1, -1]), kind = pick(rng, ['steady', 'up', 'down']), gaps = gapsFor(kind).map((g) => g * 0.72);
    const tot = gaps.reduce((a, b) => a + b, 0), y0 = 1.4 - m * tot / 2;
    const D = dots([1.6, y0], m > 0 ? 90 : 270, gaps, '1 s', 'right'), last = D.pts[D.pts.length - 1];
    const cab = rect(-1.2, last[1] - 0.8, 0.6, last[1] + 0.8, 'cab');
    const ans = m * p;
    return { k: `${m}${p}${kind}`, ans, qty: 'The velocity component', scene: [{ t: 'line', from: [-1.6, -1.4], to: [-1.6, 4.3], c: 'ground' }, { t: 'line', from: [1.0, -1.4], to: [1.0, 4.3], c: 'ground' }, cab, ...D.shapes, ...plusAxis([-4.4, 1.4], p > 0 ? 90 : 270, 'y')],
      prompt: `The dots show where the top of an elevator was each second. Is its velocity component ${VY} positive, negative or zero?`,
      ok: `It moves ${m > 0 ? 'up' : 'down'} and + is ${p > 0 ? 'up' : 'down'}, so ${VY} is ${WORD[ans]}.`,
      why: `The elevator moves ${m > 0 ? 'up' : 'down'} (follow the times) and +<i>y</i> points ${p > 0 ? 'up' : 'down'}, so ${VY} is ${WORD[ans]}.`,
      traps: { 0: `It does move: the dots are at different heights.`, [-ans]: `Check which way the + arrow points and which way the times go.` },
      after: [ansArrow([-0.3, last[1]], m > 0 ? 90 : 270, '{v:v}', 1.5), ansNote([4.9, 1.0], `{i:v}{s:y} ${SYM[ans]} 0`)] };
  } },
  'toss': { build(rng) {
    const p = pick(rng, [1, -1]), when = pick(rng, ['up', 'top', 'down']), h = when === 'top' ? 3.6 : pick(rng, [1.4, 1.9, 2.4]);
    const ans = when === 'top' ? 0 : (when === 'up' ? 1 : -1) * p;
    const words = { up: 'on its way up', top: 'at the very top of its flight', down: 'on its way back down' }[when], short = { up: 'going up', top: 'at the top', down: 'coming down' }[when];
    return { k: `${p}${when}${h}`, ans, qty: 'The velocity component', scene: [...floor(), { t: 'line', from: [0.9, GY + 0.4], to: [0.9, 3.9], c: 'tiltln' }, { t: 'line', from: [-0.9, GY + 0.4], to: [-0.9, 3.9], c: 'tiltln' },
      { t: 'arrow', from: [0.9, 0.6], to: [0.9, 2.8], c: 'mute', w: 1.6 }, { t: 'arrow', from: [-0.9, 2.8], to: [-0.9, 0.6], c: 'mute', w: 1.6 }, ball([0, h]), note([1.5, h], short, 'start'), ...plusAxis([-4.4, 1.6], p > 0 ? 90 : 270, 'y')],
      prompt: `A ball is tossed straight up and comes back down. It is shown ${words}. Is its velocity component ${VY} positive, negative or zero at that moment?`,
      ok: when === 'top' ? `At the top it stops for an instant, so ${VY} = 0 there.` : `It moves ${when} and + is ${p > 0 ? 'up' : 'down'}, so ${VY} is ${WORD[ans]}.`,
      why: when === 'top' ? `At the very top the ball stops for an instant before it comes back down, so ${VY} = 0 at that moment.`
        : `The ball moves ${when} and +<i>y</i> points ${p > 0 ? 'up' : 'down'}, so ${VY} is ${WORD[ans]}.`,
      traps: when === 'top' ? { 1: `At the top it is neither going up nor coming down.`, [-1]: `Gravity pulls it down, but that is about acceleration, not velocity.` }
        : { 0: `It is moving at this moment; only at the very top is it still.`, [-ans]: `Check which way the + arrow points.` },
      after: when === 'top' ? [ansNote([1.5, h - 0.85], '{i:v}{s:y} = 0', 'start')] : [ansArrow([0, h + (when === 'up' ? 0.45 : -0.45)], when === 'up' ? 90 : 270, '{v:v}', 1.4), ansNote([1.5, h - 0.85], `{i:v}{s:y} ${SYM[ans]} 0`, 'start')] };
  } },
};

// ------------------------------------------------------------------ level 2: acceleration
const SLOW_NEG = `Slowing down does not always mean a negative acceleration.`;
const FAST_POS = `Speeding up does not always mean a positive acceleration.`;
const ZERO_V = `Zero velocity does not mean zero acceleration: the velocity is still changing.`;
export const LEVEL2 = {
  'cart': { w: 3, build(rng) {
    const m = pick(rng, [1, -1]), p = pick(rng, [1, -1]), kind = pick(rng, ['up', 'down', 'up', 'down', 'steady']), gaps = gapsFor(kind);
    const D = dots([startX(gaps, m), 1.9], m > 0 ? 0 : 180, gaps), last = D.pts[D.pts.length - 1], C = cart(last[0]);
    const aDir = kind === 'steady' ? 0 : kind === 'up' ? m : -m, ans = aDir * p;
    const how = { steady: 'at a steady speed', up: 'speeding up', down: 'slowing down' }[kind];
    const traps = {};
    if (kind === 'steady') { traps[1] = traps[-1] = `Steady speed in a straight line means the velocity does not change, so there is no acceleration.`; }
    else {
      traps[0] = `The gaps change, so the speed changes.`;
      if (kind === 'down' && ans > 0) traps[-1] = SLOW_NEG;
      else if (kind === 'up' && ans < 0) traps[1] = FAST_POS;
      else traps[-ans] = `Check which way the + arrow points.`;
    }
    return { k: `${m}${p}${kind}`, ans, qty: 'The acceleration component', scene: [...floor(), ...D.shapes, ...C.shapes, ...plusAxis([0, 3.7], p > 0 ? 0 : 180)],
      prompt: `The dots show where a cart was each second. Is its acceleration component ${AX} positive, negative or zero?`,
      ok: kind === 'steady' ? `Equal gaps: steady speed, so ${AX} = 0.` : `It is ${how}, so the acceleration points ${aDir * m > 0 ? 'the way it moves' : 'against the way it moves'}: ${AX} is ${WORD[ans]}.`,
      why: kind === 'steady' ? `The gaps are equal, so the cart covers the same distance each second: its velocity does not change and ${AX} = 0.`
        : `The gaps get ${kind === 'up' ? 'bigger' : 'smaller'}: ${how}, so the acceleration points ${kind === 'up' ? 'with' : 'against'} the motion, which here is the ${ans > 0 ? '+' : '−'} direction. So ${AX} is ${WORD[ans]}.`,
      traps,
      after: [ansNote([0, 2.75], kind === 'steady' ? '{i:a}{s:x} = 0' : `{i:a}{s:x} ${SYM[ans]} 0`), ...(kind === 'steady' ? [] : [ansArrow(add(C.mid, [0.95 * aDir, -0.1]), aDir > 0 ? 0 : 180, '{v:a}', 1.5)])] };
  } },
  'toss': { w: 2, build(rng) {
    const p = pick(rng, [1, -1]), when = pick(rng, ['up', 'top', 'top', 'down']), h = when === 'top' ? 3.6 : pick(rng, [1.4, 1.9, 2.4]);
    const ans = -p;
    const words = { up: 'on its way up', top: 'at the very top of its flight', down: 'on its way back down' }[when], short = { up: 'going up', top: 'at the top', down: 'coming down' }[when];
    const traps = {};
    traps[0] = when === 'top' ? ZERO_V : `Gravity pulls the ball down the whole time, so it always has an acceleration.`;
    traps[-ans] = when === 'up' && p > 0 ? `Moving up does not mean the acceleration is up: the ball is slowing down.` : when === 'down' && p < 0 ? `Check which way the + arrow points.` : `Check which way the + arrow points: the acceleration is straight down.`;
    return { k: `${p}${when}${h}`, ans, qty: 'The acceleration component', scene: [...floor(), { t: 'line', from: [0.9, GY + 0.4], to: [0.9, 3.9], c: 'tiltln' }, { t: 'line', from: [-0.9, GY + 0.4], to: [-0.9, 3.9], c: 'tiltln' },
      { t: 'arrow', from: [0.9, 0.6], to: [0.9, 2.8], c: 'mute', w: 1.6 }, { t: 'arrow', from: [-0.9, 2.8], to: [-0.9, 0.6], c: 'mute', w: 1.6 }, ball([0, h]), note([1.5, h], short, 'start'), ...plusAxis([-4.4, 1.6], p > 0 ? 90 : 270, 'y')],
      prompt: `A ball is tossed straight up and comes back down (air resistance is small enough to ignore). It is shown ${words}. Is its acceleration component ${AY} positive, negative or zero?`,
      ok: `In free fall the acceleration is straight down the whole time, ${when === 'top' ? 'even at the top' : 'going up or coming down'}: with + ${p > 0 ? 'up' : 'down'}, ${AY} is ${WORD[ans]}.`,
      why: `Only gravity acts, so the acceleration is straight down (9.8 m/s²) the whole time: going up, at the top, coming down. With +<i>y</i> ${p > 0 ? 'up' : 'down'}, ${AY} is ${WORD[ans]}.`,
      traps, after: [ansArrow([0, h - 0.45], 270, '{v:a}', 1.4), ansNote([1.5, h - 0.85], `{i:a}{s:y} ${SYM[ans]} 0`, 'start')] };
  } },
  'ramp': { w: 2, build(rng) {
    // a cart rolls up a ramp rising to the right (or left), slows, turns around; + along the ramp, up or down it
    const s = pick(rng, [1, -1]), th = int(rng, 15, 30), p = pick(rng, [1, -1]), when = pick(rng, ['up', 'turn', 'turn', 'down']);
    const u = dirv(s > 0 ? th : 180 - th), base = [-5.4 * s, -0.9], top = add(base, u, 9.6);
    const at = add(base, u, when === 'turn' ? 7.6 : pick(rng, [3.6, 4.8])), mid = add(at, [-u[1] * s * 0.55 * s, Math.abs(u[0]) * 0.55]);
    const nrm = [-u[1], u[0]], nn = nrm[1] > 0 ? nrm : [-nrm[0], -nrm[1]], cm = add(at, nn, 0.55);
    const box = { t: 'poly', pts: [[-0.75, 0], [0.75, 0], [0.75, 0.8], [-0.75, 0.8]].map(([a, b]) => add(add(at, u, a), nn, b + 0.12)), c: 'car' };
    const ans = -p; // acceleration points down the ramp; + is up the ramp (p = 1) or down it (p = -1)
    const words = { up: 'rolling up the ramp, slowing down', turn: 'at the moment it turns around', down: 'rolling back down, speeding up' }[when];
    const upDir = dirOf(...u), plusDir = p > 0 ? upDir : norm360(upDir + 180);
    const traps = { 0: when === 'turn' ? ZERO_V : `The cart's speed is changing, so it has an acceleration.` };
    traps[-ans] = when === 'up' && p < 0 ? SLOW_NEG : when === 'down' && p < 0 ? `Check which way the + arrow points.` : `Check which way the + arrow points: the acceleration is down the ramp.`;
    return { k: `${s}${th}${p}${when}`, ans, qty: 'The acceleration component', scene: [{ t: 'poly', pts: [base, top, [top[0], base[1]]], c: 'ramp' }, { t: 'line', from: [-6.6, base[1]], to: [6.6, base[1]], c: 'surface' }, box,
      note([0, -1.15], `the cart is ${words}`), ...plusAxis(add(add(base, u, 7.6), nn, -1.25), plusDir, 'x', 2.0)],
      prompt: `A cart was given a push up a ramp (friction is small enough to ignore). It is shown ${words}. Is its acceleration component ${AX} along the ramp positive, negative or zero?`,
      ok: `Down the ramp the whole time${when === 'turn' ? ', even as it turns around' : ''}: with + ${p > 0 ? 'up' : 'down'} the ramp, ${AX} is ${WORD[ans]}.`,
      why: `Gravity pulls the cart down the slope the whole time, so the acceleration points down the ramp going up, turning around and coming back. + is ${p > 0 ? 'up' : 'down'} the ramp, so ${AX} is ${WORD[ans]}.`,
      traps, after: [ansArrow(add(cm, nn, 0.9), norm360(upDir + 180), '{v:a}', 1.5)] , alt: 'A cart on a ramp' };
  } },
  'elevator': { w: 2, build(rng) {
    const goUp = pick(rng, [true, false]), start = pick(rng, [true, false]), p = pick(rng, [1, -1]);
    const aUp = goUp === start ? 1 : -1, ans = aUp * p;
    const words = `${goUp ? 'going up' : 'going down'} and ${start ? 'speeding up as it leaves a floor' : 'slowing to a stop at a floor'}`;
    const traps = { 0: `Its speed is changing, so it has an acceleration.` };
    if (!start && ans > 0) traps[-1] = SLOW_NEG; else if (start && ans < 0) traps[1] = FAST_POS; else traps[-ans] = `Check which way the + arrow points.`;
    return { k: `${goUp}${start}${p}`, ans, qty: 'The acceleration component', scene: [{ t: 'line', from: [-1.6, -1.4], to: [-1.6, 4.3], c: 'ground' }, { t: 'line', from: [1.0, -1.4], to: [1.0, 4.3], c: 'ground' }, rect(-1.2, 0.6, 0.6, 2.2, 'cab'),
      { t: 'arrow', from: [1.8, goUp ? 0.6 : 2.2], to: [1.8, goUp ? 2.2 : 0.6], c: 'mute', w: 2, label: '{v:v}', side: -1 }, note([2.6, 3.5], start ? 'speeding up' : 'slowing down', 'start'), ...plusAxis([-4.4, 1.4], p > 0 ? 90 : 270, 'y')],
      prompt: `An elevator is ${words}. Is its acceleration component ${AY} positive, negative or zero?`,
      ok: `${start ? 'Speeding up: the acceleration points the way it moves' : 'Slowing down: the acceleration points against the way it moves'}, which is ${aUp > 0 ? 'up' : 'down'}. So ${AY} is ${WORD[ans]}.`,
      why: `${start ? 'Speeding up' : 'Slowing down'} while going ${goUp ? 'up' : 'down'}: the acceleration points ${aUp > 0 ? 'up' : 'down'} (${start ? 'the same way as' : 'opposite to'} the motion). With +<i>y</i> ${p > 0 ? 'up' : 'down'}, ${AY} is ${WORD[ans]}.`,
      traps, after: [ansArrow([-0.3, aUp > 0 ? 2.3 : 0.5], aUp > 0 ? 90 : 270, '{v:a}', 1.3), ansNote([4.9, 1.0], `{i:a}{s:y} ${SYM[ans]} 0`)] };
  } },
};

// ------------------------------------------------------------------ level 3: the work done by a named force
// Each case: the object, its motion (gray arrow "moves"), the named force (orange). W = F d cos θ: + when the force has a
// part along the motion, − when against it, 0 when the force is square to the motion.
const NFLOOR = `The normal force on a level floor is square to the motion, so it does no work, even though it is a real force.`;
const ALONG = (dirF, dirM) => Math.cos(rad(dirF - dirM));
function workAfter(at, dirF, dirM, ans, fLen) {
  const k = ALONG(dirF, dirM), out = [];
  if (Math.abs(k) > 1e-6 && Math.abs(k) < 0.99) out.push({ t: 'arrow', from: at, to: add(at, dirv(dirM), fLen * k), c: 'ans', w: 3.4, dash: true, label: 'part along the motion', lpos: 'tip', anchor: dirv(dirM)[0] * k >= 0 ? 'start' : 'end' });
  out.push(ansNote([7.2, 3.75], ans === 0 ? 'square to the motion: {i:W} = 0' : Math.abs(k) >= 0.99 ? `${k > 0 ? 'along' : 'against'} the motion: {i:W} ${SYM[ans]} 0` : `{i:W} ${SYM[ans]} 0`, 'end'));
  return out;
}
export const LEVEL3 = {
  'push': { build(rng) {
    const m = pick(rng, [1, -1]), along = pick(rng, [true, true, false]), th = along ? 0 : int(rng, 4, 7) * 5;
    const mid = [0, GY + 0.75], dirM = m > 0 ? 0 : 180, dirF = m > 0 ? -th : 180 + th;
    return { k: `${m}${th}`, ans: 1, qty: 'The work done by the push',
      scene: [...floor(), rect(-0.9, GY, 0.9, GY + 1.5, 'block'), { t: 'arrow', from: add(mid, dirv(dirF), -2.9), to: add(mid, dirv(dirF), -0.95), c: 'given', w: 3, label: '{v:F}{s:push}', side: m > 0 ? 1 : -1 },
        { t: 'arrow', from: [-1.4 * m, 2.4], to: [1.4 * m, 2.4], c: 'mute', w: 2, label: 'moves', side: 1 * m }],
      prompt: `Someone pushes a crate across a floor${th ? `, pushing down at ${th}° below horizontal` : ''}; it slides the way shown. Is the work done on the crate by the <b>push</b> positive, negative or zero?`,
      ok: `The push has a part along the motion, so its work is positive.`, why: `The push ${th ? 'has a part' : 'points'} along the way the crate moves, so it does positive work (it gives the crate energy).`,
      traps: { 0: `Work is zero only when the force is square to the motion; this push points mostly along it.`, [-1]: `The push is along the motion, not against it.` },
      after: workAfter(add(mid, dirv(dirF), -0.95), dirF, dirM, 1, 1.95) };
  } },
  'friction': { build(rng) {
    const m = pick(rng, [1, -1]), mid = [0, GY + 0.75], dirM = m > 0 ? 0 : 180, dirF = m > 0 ? 180 : 0;
    const at = [m * -0.9, GY + 0.05];
    return { k: `${m}`, ans: -1, qty: 'The work done by friction',
      scene: [...floor(), rect(-0.9, GY, 0.9, GY + 1.5, 'block'), { t: 'arrow', from: at, to: add(at, dirv(dirF), 1.8), c: 'given', w: 3, label: '{v:f}{s:k}', side: m > 0 ? -1 : 1 },
        { t: 'arrow', from: [-1.4 * m, 2.4], to: [1.4 * m, 2.4], c: 'mute', w: 2, label: 'slides', side: m }],
      prompt: `A crate slides across a floor and slows down. Is the work done on the crate by <b>kinetic friction</b> ${v('f')}<sub><i>k</i></sub> positive, negative or zero?`,
      ok: `Friction points against the sliding, so its work is negative.`, why: `Kinetic friction points opposite to the sliding, so it does negative work: it takes kinetic energy away (it becomes thermal energy).`,
      traps: { 1: `Friction acts against the sliding, so it cannot add to the motion here.`, 0: `Friction points along the line of motion (backward), not square to it, so it does work.` },
      after: workAfter(at, dirF, dirM, -1, 1.8) };
  } },
  'normal-floor': { build(rng) {
    const m = pick(rng, [1, -1]), what = pick(rng, ['normal', 'gravity']), mid = [0, GY + 0.75], dirM = m > 0 ? 0 : 180;
    const dirF = what === 'normal' ? 90 : 270, at = what === 'normal' ? [0, GY + 1.5] : mid;
    const name = what === 'normal' ? 'normal force' : 'force of gravity', sym = what === 'normal' ? '{v:F}{s:N}' : '{v:F}{s:G}';
    return { k: `${m}${what}`, ans: 0, qty: `The work done by the ${name}`,
      scene: [...floor(), rect(-0.9, GY, 0.9, GY + 1.5, 'block'), { t: 'arrow', from: at, to: add(at, dirv(dirF), 1.7), c: 'given', w: 3, label: sym, side: -1 },
        { t: 'arrow', from: [-1.4 * m + 3.2 * m, 2.8], to: [1.4 * m + 3.2 * m, 2.8], c: 'mute', w: 2, label: 'slides', side: m }],
      prompt: `A crate slides across a level floor. Is the work done on the crate by the <b>${name}</b> ${what === 'normal' ? `${v('F')}<sub>N</sub>` : `${v('F')}<sub>G</sub>`} positive, negative or zero?`,
      ok: `It is square to the motion, so it does no work.`, why: `The ${name} points straight ${what === 'normal' ? 'up' : 'down'}, square to the sideways motion, so it does zero work: it has no part along the motion.`,
      traps: what === 'normal' ? { 1: NFLOOR, [-1]: NFLOOR } : { 1: `Gravity is square to level motion, so it does no work here.`, [-1]: `Gravity is square to level motion, so it does no work here.` },
      after: workAfter(at, dirF, dirM, 0, 1.7) };
  } },
  'gravity-toss': { build(rng) {
    const up = pick(rng, [true, false]), h = pick(rng, [1.2, 1.8, 2.4]);
    return { k: `${up}${h}`, ans: up ? -1 : 1, qty: 'The work done by gravity',
      scene: [...floor(), ball([0, h]), { t: 'arrow', from: [0, h - 0.4], to: [0, h - 2.0], c: 'given', w: 3, label: '{v:F}{s:G}', side: 1 },
        { t: 'arrow', from: [1.8, up ? h - 0.9 : h + 0.9], to: [1.8, up ? h + 0.9 : h - 0.9], c: 'mute', w: 2, label: up ? 'rises' : 'falls', side: -1 }],
      prompt: `A ball is tossed straight up. While it ${up ? 'rises' : 'falls back down'}, is the work done on it by <b>gravity</b> positive, negative or zero?`,
      ok: up ? `Gravity points down while the ball goes up: negative work.` : `Gravity points down and the ball moves down: positive work.`,
      why: up ? `Gravity points down and the ball moves up, opposite ways, so gravity does negative work: the ball slows down.`
        : `Gravity points down and the ball moves down, the same way, so gravity does positive work (the ball speeds up).`,
      traps: { 0: `Gravity points along the line of motion here, so it does work.`, [up ? 1 : -1]: up ? `Gravity points down, against the rising ball.` : `Both point down: the force is along the motion.` },
      after: workAfter([0, h - 0.4], 270, up ? 90 : 270, up ? -1 : 1, 1.6) };
  } },
  'rope-lift': { build(rng) {
    const up = pick(rng, [true, false]);
    return { k: `${up}`, ans: up ? 1 : -1, qty: 'The work done by the tension',
      scene: [rect(-2.6, 3.9, 2.6, 4.4, 'wall'), { t: 'line', from: [0, 3.9], to: [0, 1.6], c: 'rope' }, rect(-0.8, 0.2, 0.8, 1.6, 'block'),
        { t: 'arrow', from: [0, 1.6], to: [0, 3.2], c: 'given', w: 3, label: '{v:F}{s:T}', side: 1 },
        { t: 'arrow', from: [2.4, up ? 0.2 : 2.2], to: [2.4, up ? 2.2 : 0.2], c: 'mute', w: 2, label: up ? 'moves up' : 'moves down', side: -1 }],
      prompt: `A crate hangs from a rope and is ${up ? 'raised' : 'lowered'} at a steady speed. Is the work done on the crate by the <b>tension</b> ${v('F')}<sub>T</sub> positive, negative or zero?`,
      ok: up ? `Tension up, motion up: positive work.` : `Tension up, motion down: negative work.`,
      why: up ? `The rope pulls up and the crate moves up, so the tension does positive work.` : `The rope still pulls up while the crate moves down, so the tension does negative work: the rope holds back the crate, taking energy from it.`,
      traps: { 0: `The steady speed does not make each force's work zero: the rope pulls along the line of motion.`, [up ? -1 : 1]: up ? `Tension and motion point the same way here.` : `A rope always pulls up on a hanging crate, even while it is lowered.` },
      after: workAfter([0, 1.6], 90, up ? 90 : 270, up ? 1 : -1, 1.6) };
  } },
  'ramp': { build(rng) {
    const s = pick(rng, [1, -1]), th = int(rng, 18, 28), what = pick(rng, ['normal', 'gravity', 'friction']);
    const u = dirv(s > 0 ? th : 180 - th), base = [-5.4 * s, -1.0], top = add(base, u, 9.6), nn = [-u[1] * s, u[0] * s];
    const nrm = nn[1] > 0 ? nn : [-nn[0], -nn[1]], at = add(base, u, 5.4), mid = add(at, nrm, 0.55);
    const box = { t: 'poly', pts: [[-0.75, 0], [0.75, 0], [0.75, 1.1], [-0.75, 1.1]].map(([a, b]) => add(add(at, u, a), nrm, b)), c: 'block' };
    const dirM = norm360(dirOf(...u) + 180); // slides down the ramp
    const dirF = what === 'normal' ? dirOf(...nrm) : what === 'gravity' ? 270 : dirOf(...u);
    const from = what === 'normal' ? add(at, nrm, 1.1) : what === 'gravity' ? mid : add(at, u, 0.75);
    const ans = Math.abs(ALONG(dirF, dirM)) < 1e-6 ? 0 : Math.sign(ALONG(dirF, dirM));
    const name = { normal: 'normal force', gravity: 'force of gravity', friction: 'kinetic friction' }[what], sym = { normal: '{v:F}{s:N}', gravity: '{v:F}{s:G}', friction: '{v:f}{s:k}' }[what];
    const traps = { normal: { 1: `The normal force is square to the ramp, and the block moves along the ramp: no work.`, [-1]: `The normal force is square to the ramp, and the block moves along the ramp: no work.` },
      gravity: { 0: `Gravity is not square to a ramp: it has a part down the slope, the way the block moves.`, [-1]: `Gravity has a part down the slope, the same way as the motion.` },
      friction: { 1: `Friction points up the ramp, against the sliding.`, 0: `Friction points along the ramp, the line of motion, so it does work.` } }[what];
    return { k: `${s}${th}${what}`, ans, qty: `The work done by the ${name}`,
      scene: [{ t: 'poly', pts: [base, top, [top[0], base[1]]], c: 'ramp' }, { t: 'line', from: [-6.6, base[1]], to: [6.6, base[1]], c: 'surface' }, box,
        { t: 'arrow', from, to: add(from, dirv(dirF), 1.6), c: 'given', w: 3, label: sym, side: s > 0 ? 1 : -1 },
        { t: 'arrow', from: add(add(at, nrm, -1.0), u, 1.2), to: add(add(at, nrm, -1.0), u, -1.2), c: 'mute', w: 2, label: 'slides', side: s > 0 ? 1 : -1 }],
      prompt: `A block slides down a ramp tilted ${th}°${what === 'friction' ? '' : ' (friction is small enough to ignore)'}. Is the work done on the block by the <b>${name}</b> positive, negative or zero?`,
      ok: { normal: `Square to the motion: no work.`, gravity: `Gravity has a part down the slope: positive work.`, friction: `Against the sliding: negative work.` }[what],
      why: { normal: `The normal force is square to the ramp's surface, and the block moves along the surface, so the normal force does zero work.`,
        gravity: `Gravity points straight down; part of it points down the slope, the way the block moves, so gravity does positive work (the block speeds up).`,
        friction: `Kinetic friction points up the ramp, against the sliding, so it does negative work.` }[what],
      traps, after: workAfter(from, dirF, dirM, ans, 1.6) };
  } },
  'circle': { build(rng) {
    const a = int(rng, 1, 7) * 45 + int(rng, -2, 2) * 5, s = pick(rng, [1, -1]), R = 2.0, ctr = [0, 1.55];
    const P = add(ctr, dirv(a), R), dirM = norm360(a + 90 * s), dirF = norm360(a + 180);
    return { k: `${a}${s}`, ans: 0, qty: 'The work done by the tension',
      scene: [{ t: 'circle', at: ctr, r: R, c: 'path', dash: true }, { t: 'circle', at: ctr, r: 0.12, c: 'center' }, { t: 'line', from: ctr, to: P, c: 'string' }, { t: 'circle', at: P, r: 0.32, c: 'puck' },
        { t: 'arrow', from: add(P, dirv(dirF), 0.35), to: add(P, dirv(dirF), 1.6), c: 'given', w: 3, label: '{v:F}{s:T}', side: 1 },
        { t: 'arrow', from: add(P, dirv(dirM), 0.4), to: add(P, dirv(dirM), 1.9), c: 'mute', w: 2, label: 'moves', side: -1 }, note([-7.2, 3.75], 'seen from above', 'start')],
      prompt: `A puck on a string goes around a circle at a steady speed on frictionless ice (seen from above). Is the work done on the puck by the <b>tension</b> positive, negative or zero?`,
      ok: `The string pulls toward the center, square to the motion: no work.`, why: `The string pulls toward the center, square to the motion, so it does zero work: that is why the speed stays the same.`,
      traps: { 1: `The tension changes the direction of the motion, not the speed.`, [-1]: `The tension pulls toward the center, square to the motion, not against it.` },
      after: workAfter(add(P, dirv(dirF), 0.35), dirF, dirM, 0, 1.25) };
  } },
  'truck': { build(rng) {
    const m = pick(rng, [1, -1]);
    const deck = GY + 1.2;
    return { k: `${m}`, ans: 1, qty: 'The work done by static friction',
      scene: [...floor(), rect(-3.2 * m, GY + 0.35, 2.2 * m, deck, 'truck'), rect(2.2 * m, GY + 0.35, 4.2 * m, GY + 2.6, 'truck'),
        { t: 'circle', at: [-2.2 * m, GY + 0.35], r: 0.45, c: 'tire' }, { t: 'circle', at: [3.2 * m, GY + 0.35], r: 0.45, c: 'tire' },
        rect(-1.9, deck, -0.3, deck + 1.3, 'block'), { t: 'arrow', from: [-1.1, deck + 0.02], to: [-1.1 + 1.6 * m, deck + 0.02], c: 'given', w: 3, label: '{v:f}{s:s}', side: -m },
        { t: 'arrow', from: [-1.3 * m - 2, 2.9], to: [1.3 * m - 2, 2.9], c: 'mute', w: 2, label: 'speeds up', side: m }],
      prompt: `A box rides on a truck's flat bed without slipping while the truck speeds up. Is the work done on the box by <b>static friction</b> ${v('f')}<sub><i>s</i></sub> positive, negative or zero?`,
      ok: `Static friction pushes the box forward, the way it moves: positive work.`,
      why: `Static friction from the bed is what speeds the box up, so it points forward, the way the box moves: positive work.`,
      traps: { [-1]: `Friction is not always against the motion: here it drags the box forward with the truck.`, 0: `The box moves, along the friction force, so static friction does work on it.` },
      after: workAfter([-1.1, deck + 0.02], m > 0 ? 0 : 180, m > 0 ? 0 : 180, 1, 1.6) };
  } },
};

// ------------------------------------------------------------------ level 4: torque about a marked pivot
// τ = r F sin θ with its sign: counterclockwise positive. r is from the pivot to where the force acts.
export const torqueSign = (r, F) => { const z = r[0] * F[1] - r[1] * F[0]; return Math.abs(z) < 1e-6 ? 0 : Math.sign(z); };
function turnAfter(pv, ans, R = 1.25) {
  if (ans === 0) return [ansNote(add(pv, [0, 0.75]), 'no turn: τ = 0')];
  return [{ t: 'arc', at: pv, r: R, a0: ans > 0 ? 20 : 160, a1: ans > 0 ? 160 : 20, c: 'ans sense', head: true },
    ansNote(add(pv, [0, R + 0.45]), ans > 0 ? 'τ > 0' : 'τ < 0')];
}
const DOWN_POS = `A force pointing down or left can still give a positive torque: what counts is which way it turns the object.`;
const UP_NEG = `A force pointing up or right can still give a negative torque: what counts is which way it turns the object.`;
const NO_ARM = `A force that points straight toward or away from the pivot has no lever arm, so it gives no torque.`;
function torqueTraps(F, ans) {
  const t = {};
  if (ans === 0) { t[1] = t[-1] = NO_ARM; return t; }
  t[0] = `This force does not point toward the pivot, so it has a lever arm and gives a torque.`;
  if (ans > 0 && (F[1] < -1e-6 || F[0] < -1e-6)) t[-1] = DOWN_POS;
  else if (ans < 0 && (F[1] > 1e-6 || F[0] > 1e-6)) t[1] = UP_NEG;
  else t[-ans] = `Imagine the force pushing on the object while the pivot holds it: which way would it start to turn?`;
  return t;
}
// the stated + way to turn: a small counterclockwise arrow in the top-left corner, away from the object
const plusNote = () => [{ t: 'arc', at: [-6.3, 3.3], r: 0.55, a0: -60, a1: 200, c: 'ang', head: true }, { t: 'label', at: [-5.5, 3.2], s: '+ counterclockwise', c: 'axl hi', anchor: 'start' }];
export const LEVEL4 = {
  'bar': { build(rng) {
    // a bar on a pivot (at its end or its middle), turned by phi; one force at a marked point
    const phi = int(rng, -4, 4) * 5, center = pick(rng, [true, false]), pv = center ? [0, 0.9] : [-3.6, 0.9], L = center ? 4.4 : 7.2;
    const u = dirv(phi), e0 = center ? add(pv, u, -L) : pv, e1 = add(pv, u, L);
    const zero = rng() < 0.2, along = center ? pick(rng, [-1, 1]) * pick(rng, [2.4, 3.2, 4.0]) : pick(rng, [3.2, 4.8, 6.4]);
    const at = add(pv, u, along);
    let fd = zero ? norm360(phi + (rng() < 0.5 ? 0 : 180)) : norm360(phi + pick(rng, [50, 70, 90, 110, 130, 230, 250, 270, 290, 310]));
    const F = dirv(fd), ans = torqueSign([at[0] - pv[0], at[1] - pv[1]], F);
    const nrm = [-u[1], u[0]], bar = { t: 'poly', pts: [add(e0, nrm, 0.2), add(e1, nrm, 0.2), add(e1, nrm, -0.2), add(e0, nrm, -0.2)], c: 'block' };
    const tail = add(at, F, -1.9);
    return { k: `${phi}${center}${along}${fd}`, ans, qty: 'The torque about the pivot', F,
      scene: [bar, { t: 'circle', at: pv, r: 0.2, c: 'center' }, { t: 'poly', pts: [add(pv, [0, -0.15]), add(pv, [-0.55, -0.95]), add(pv, [0.55, -0.95])], c: 'stand' }, ...plusNote(),
        { t: 'arrow', from: tail, to: at, c: 'given', w: 3, label: '{v:F}', side: 1 }, { t: 'circle', at, r: 0.1, c: 'center' }],
      prompt: `A bar can turn about the pivot (the dot on the stand); counterclockwise is positive. Is the torque about the pivot from the force ${v('F')} positive, negative or zero?`,
      ok: ans === 0 ? `It points along the bar, through the pivot: no torque.` : `It would turn the bar ${ans > 0 ? 'counterclockwise' : 'clockwise'}, so the torque is ${WORD[ans]}.`,
      why: ans === 0 ? `The force points along the bar, straight through the pivot, so its lever arm is zero and so is its torque.`
        : `Push the bar that way while the pivot holds it: it would turn ${ans > 0 ? 'counterclockwise' : 'clockwise'}, so the torque is ${WORD[ans]}.`,
      traps: torqueTraps(F, ans), after: turnAfter(pv, ans) };
  } },
  'wheel': { build(rng) {
    const pv = [1.2, 0.9], R = 1.8, a = int(rng, 0, 11) * 30 + 15, at = add(pv, dirv(a), R), zero = rng() < 0.2;
    const fd = zero ? norm360(a + pick(rng, [0, 180])) : norm360(a + pick(rng, [90, -90, 60, -60, 120, -120]));
    const F = dirv(fd), ans = torqueSign([at[0] - pv[0], at[1] - pv[1]], F);
    const tail = add(at, F, -1.5);
    return { k: `${a}${fd}`, ans, qty: 'The torque about the axle', F,
      scene: [{ t: 'circle', at: pv, r: R, c: 'wheel' }, { t: 'circle', at: pv, r: 0.2, c: 'center' }, { t: 'line', from: pv, to: at, c: 'spoke' }, ...plusNote(),
        { t: 'arrow', from: tail, to: at, c: 'given', w: 3, label: '{v:F}', side: 1 }],
      prompt: `A wheel can turn about its axle (the dot); counterclockwise is positive. Is the torque about the axle from the force ${v('F')} on the rim positive, negative or zero?`,
      ok: ans === 0 ? `It points along the spoke, through the axle: no torque.` : `It would turn the wheel ${ans > 0 ? 'counterclockwise' : 'clockwise'}: ${WORD[ans]} torque.`,
      why: ans === 0 ? `The force points straight ${fd === norm360(a + 180) ? 'toward' : 'away from'} the axle, so its lever arm is zero and so is its torque.`
        : `Pushed that way, the wheel would turn ${ans > 0 ? 'counterclockwise' : 'clockwise'} about its axle, so the torque is ${WORD[ans]}.`,
      traps: torqueTraps(F, ans), after: turnAfter(pv, ans, 0.9) };
  } },
  'door': { build(rng) {
    // a door seen from above, hinge on the left or right, pushed or pulled at the handle
    const side = pick(rng, [1, -1]), pv = [-3.8 * side, 1.0], th = int(rng, 0, 4) * 5 - 10, u = dirv(side > 0 ? th : 180 - th);
    const at = add(pv, u, 6.4), pushIn = pick(rng, [true, false]), slant = pick(rng, [0, 25, -25]);
    const nrm = [-u[1], u[0]], fd0 = dirOf(...(pushIn ? nrm : [-nrm[0], -nrm[1]]));
    const fd = norm360(fd0 + slant), F = dirv(fd), ans = torqueSign([at[0] - pv[0], at[1] - pv[1]], F);
    const door = { t: 'poly', pts: [add(pv, nrm, 0.15), add(at, nrm, 0.15), add(at, nrm, -0.15), add(pv, nrm, -0.15)], c: 'block' };
    return { k: `${side}${th}${pushIn}${slant}`, ans, qty: 'The torque about the hinge', F,
      scene: [rect(side > 0 ? -6.6 : 6.6, 0.82, pv[0] - 0.2 * side, 1.18, 'wall'), door, { t: 'circle', at: pv, r: 0.2, c: 'center' }, ...plusNote(),
        { t: 'arrow', from: add(at, F, -1.9), to: at, c: 'given', w: 3, label: '{v:F}', side: 1 }, note([0, -1.0], 'a door seen from above; the dot is the hinge')],
      prompt: `A door seen from above turns about its hinge (the dot); counterclockwise is positive. Is the torque about the hinge from the force ${v('F')} at the handle positive, negative or zero?`,
      ok: `It would swing the door ${ans > 0 ? 'counterclockwise' : 'clockwise'}: ${WORD[ans]} torque.`,
      why: `Pushed that way, the door would swing ${ans > 0 ? 'counterclockwise' : 'clockwise'} about the hinge, so the torque is ${WORD[ans]}.`,
      traps: torqueTraps(F, ans), after: turnAfter(pv, ans, 1.0) };
  } },
};

// ------------------------------------------------------------------ the levels
function level(id, title, intro, cases, weights) {
  const w = weights || Object.fromEntries(Object.entries(cases).map(([k, c0]) => [k, c0.w || 1]));
  return { id, title, intro,
    gen(rng, ctx) { const cid = pickCase(cases, rng, ctx, w); return makeQ(id, cid, cases[cid].build(rng), ctx.n); },
    check: checkSign };
}
const L1 = level('vel', 'Velocity', `The orange arrow shows which way is <b>+</b>. A velocity component is <b>positive</b> when the object moves the + way, <b>negative</b> when it moves the other way, and <b>zero</b> when it is not moving. Slide the marker onto the right part of the line, or press a button.`, LEVEL1, { cart: 3, rest: 1, elevator: 2, toss: 2 });
const L2 = level('acc', 'Acceleration', `The sign of an acceleration component is the way the <i>velocity is changing</i>, not the way the object moves. Speeding up: the acceleration points the way it moves. Slowing down: it points the other way. Then compare with +.`, LEVEL2);
const L3 = level('work', 'Work done by a force', `A force does <b>positive</b> work when it has a part along the motion, <b>negative</b> work when it has a part against the motion, and <b>zero</b> work when it is square to the motion (${'<i>W</i> = <i>Fd</i> cos θ'}). The gray arrow shows how the object moves; the orange arrow is the force.`, LEVEL3);
const L4 = level('torque', 'Torque about a pivot', `Counterclockwise is positive (the small orange arrow). Picture the force pushing while the pivot holds the object still: if it would start to turn counterclockwise, the torque is positive; clockwise, negative; a force pointing straight through the pivot gives no torque.`, LEVEL4);

export default { id: 'signs', title: TITLE, levels: [L1, L2, L3, L4] };
