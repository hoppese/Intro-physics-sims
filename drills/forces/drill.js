// drills/forces/drill.js: "Which way does it point?", free-body directions. Five levels; each has a question maker (gen)
// and a checker (check). No page code here: the tests run it in Node. Pictures are lists of shapes (engine/scene.js).
//
// Every picture is built facing right (the object moves or leans to the right, a ramp rises to the right) and then,
// half the time, mirrored. Each case lists its "traps": the classic wrong directions, each with its own message.
import { int, pick, rad, angleDiff, norm360, dirOf } from '../engine/rand.js';
import { v, i } from '../engine/math.js';
import { dealOne } from '../engine/vform.js';

export const TITLE = 'Streak drill: which way does the force point?';
export const TOL = 10;      // degrees either side that still count as right
export const TRAP = 20;     // a wrong arrow this close to a classic mistake gets that mistake's message
export const LEN_TOL = 0.15; // level 4: lengths equal within 15%

const dirv = (a) => [Math.cos(rad(a)), Math.sin(rad(a))];
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
const sub = (x) => `<sub><i>${x}</i></sub>`;
const VEC = { w: v('F') + sub('G'), n: v('F') + sub('N'), T: v('F') + sub('T'), fk: v('f') + sub('k'), fs: v('f') + sub('s'), net: v('F') + sub('net') };
const LBL = { w: '{v:F}{s:G}', n: '{v:F}{s:N}', T: '{v:F}{s:T}', fk: '{v:f}{s:k}', fs: '{v:f}{s:s}', net: '{v:F}{s:net}' };

// ------------------------------------------------------------------ mirroring and small drawing helpers
/** A direction in the right-facing picture, as it is in the picture actually shown (s = 1 as built, -1 mirrored). */
export const mdir = (d, s) => (s > 0 ? norm360(d) : norm360(180 - d));
const mpt = (p, s) => [s * p[0], p[1]];
function mirror(shapes, s) {
  if (s > 0) return shapes;
  return shapes.map((sh) => {
    const o = { ...sh };
    for (const k of ['from', 'to', 'at']) if (o[k]) o[k] = mpt(o[k], s);
    if (o.pts) o.pts = o.pts.map((p) => mpt(p, s));
    if (o.t === 'arc') { o.a0 = 180 - sh.a0; o.a1 = 180 - sh.a1; }
    if (o.t === 'arrow' && o.label) o.side = -(sh.side ?? 1);
    if (o.anchor === 'start') o.anchor = 'end'; else if (o.anchor === 'end') o.anchor = 'start';
    return o;
  });
}
const rect = (x0, y0, x1, y1, c) => ({ t: 'poly', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c });
/** A rectangle w by h centered at c, turned by a degrees. */
function tiltBox(c, w, h, a, cls = 'block') {
  const u = dirv(a), n = dirv(a + 90);
  return { t: 'poly', pts: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => add(add(c, u, (p * w) / 2), n, (q * h) / 2)), c: cls };
}
const GY = -3; // the floor
function floor(y = GY, x0 = -9, x1 = 9) { return [rect(x0, y - 4, x1, y, 'groundfill'), { t: 'line', from: [x0, y], to: [x1, y], c: 'surface' }]; }
function ceiling(y, x0 = -3, x1 = 3) {
  const out = [rect(x0, y, x1, y + 2, 'wall'), { t: 'line', from: [x0, y], to: [x1, y], c: 'surface' }];
  for (let x = x0 + 0.2; x < x1; x += 0.6) out.push({ t: 'line', from: [x, y], to: [x + 0.45, y + 0.45], c: 'hatch' });
  return out;
}
/** A wall whose face is the line x = x0, filling to the right. */
function wallRight(x0, y0 = GY, y1 = 6) {
  const out = [rect(x0, y0, x0 + 3, y1, 'wall'), { t: 'line', from: [x0, y0], to: [x0, y1], c: 'surface' }];
  for (let y = y0 + 0.3; y < y1; y += 0.6) out.push({ t: 'line', from: [x0, y], to: [x0 + 0.45, y + 0.45], c: 'hatch' });
  return out;
}
const mute = (from, to, label, side = 1) => ({ t: 'arrow', from, to, c: 'mute', w: 2, label, side, off: 0.5 });
const note = (at, s, anchor) => ({ t: 'label', at, s, c: 'mute', anchor });
/** A velocity arrow (gray, labeled v) with words just past its tip, such as "speeding up". */
function vNote(at, d, len, text, side = 1) {
  const tip = add(at, dirv(d), len), u = dirv(d), horiz = Math.abs(u[0]) > 0.7;
  const words = horiz ? note(add(tip, [u[0] > 0 ? 0.45 : -0.45, -0.05]), text, u[0] > 0 ? 'start' : 'end') : note(add(tip, [0, u[1] > 0 ? 0.55 : -0.75]), text);
  return [mute(at, tip, '{v:v}', side), ...(text ? [words] : [])];
}
/** A ramp rising to the right at th degrees from (x0, GY), length L; returns the shapes and its directions. */
function ramp(th, x0 = -6.2, L = 12.4) {
  const u = dirv(th), top = add([x0, GY], u, L);
  return { u, nrm: dirv(th + 90), base: [x0, GY], top,
    shapes: [...floor(), { t: 'poly', pts: [[x0, GY], top, [top[0], GY]], c: 'ramp' }, { t: 'arc', at: [x0, GY], r: 2.2, a0: 0, a1: th, c: 'ang', label: `${th}°`, lr: 0.8 }] };
}
const onRamp = (R, along, h = 1.5, w = 1.8) => { const c = add(add(R.base, R.u, along), R.nrm, h / 2); return { c, box: tiltBox(c, w, h, R.th ?? dirOf(...R.u)) }; };

/** A stick figure facing right. pose: 'run' leans forward with the back foot pushing on the ground at `foot`;
 *  'walk' is more upright; 'push' leans into something at hand height. Returns shapes, the contact point and the hands. */
function person(foot, pose = 'run') {
  const lean = pose === 'run' ? 1 : pose === 'push' ? 1.25 : 0.45;
  const hip = add(foot, [1.1 + 0.4 * lean, 1.95]), sh = add(hip, [0.75 * lean, 1.7]), head = add(sh, [0.32 * lean, 0.75]);
  const knee = add(hip, [0.75, -0.55]), ffoot = add(knee, [pose === 'push' ? 0.1 : -0.35, -1.05 + (pose === 'push' ? -0.35 : 0)]);
  const arm = { run: [[0.65, -0.55], [1.15, -0.05]], walk: [[0.35, -0.8], [0.75, -1.35]], push: [[0.8, -0.5], [1.5, -0.55]] }[pose];
  const elbow = add(sh, arm[0]), hand = add(sh, arm[1]);
  const back = pose === 'walk' ? [add(sh, [-0.3, -0.8]), add(sh, [-0.55, -1.35])] : [add(sh, [-0.55, -0.55]), add(sh, [-0.95, -1.0])];
  const ln = (a, b) => ({ t: 'line', from: a, to: b, c: 'person' });
  const pts = (list) => list.slice(1).map((p, k) => ln(list[k], p));
  return { foot, hand, shapes: [
    ...pts([foot, add(hip, [-0.25, -1.0]), hip]), ...pts([hip, knee, ffoot]), ln(hip, sh), ...pts([sh, elbow, hand]), ...pts([sh, ...back]),
    ln(foot, add(foot, [0.55, 0])), { t: 'circle', at: head, r: 0.5, c: 'head' }] };
}
/** A car facing right with its bottom on the floor, centered at x. Wheel contact points come back too. */
function car(x, y = GY) {
  const body = { t: 'poly', pts: [[-2.3, 0.45], [2.4, 0.45], [2.4, 1.25], [1.3, 1.4], [0.7, 2.15], [-1.2, 2.15], [-1.9, 1.4], [-2.3, 1.3]].map(([p, q]) => [x + p, y + q]), c: 'car' };
  const win = { t: 'poly', pts: [[0.55, 1.45], [0.8, 1.95], [-0.15, 1.95], [-0.15, 1.45]].map(([p, q]) => [x + p, y + q]), c: 'glass' };
  const rear = [x - 1.35, y], front = [x + 1.45, y];
  return { rear, front, shapes: [body, win, { t: 'circle', at: add(rear, [0, 0.55]), r: 0.55, c: 'tire' }, { t: 'circle', at: add(front, [0, 0.55]), r: 0.55, c: 'tire' }] };
}
/** A pickup-style truck facing right; its flat bed runs from x - 4 to x + 0.6 at height y + 1.6. */
function truck(x, y = GY) {
  const bedTop = y + 1.6;
  return { bedTop, bed: [x - 4, x + 0.6], shapes: [
    rect(x - 4.2, y + 0.6, x + 0.6, bedTop, 'truck'),
    { t: 'poly', pts: [[0.6, 0.6], [3.3, 0.6], [3.3, 2.2], [2.6, 3.4], [0.6, 3.4]].map(([p, q]) => [x + p, y + q]), c: 'truck' },
    { t: 'poly', pts: [[1.3, 2.3], [2.65, 2.3], [2.15, 3.05], [1.3, 3.05]].map(([p, q]) => [x + p, y + q]), c: 'glass' },
    { t: 'circle', at: [x - 2.9, y + 0.6], r: 0.6, c: 'tire' }, { t: 'circle', at: [x + 2.1, y + 0.6], r: 0.6, c: 'tire' }] };
}
function elevator() {
  return [{ t: 'line', from: [-2, -4.6], to: [-2, 4.6], c: 'ground' }, { t: 'line', from: [2, -4.6], to: [2, 4.6], c: 'ground' },
    { t: 'line', from: [0, 1.6], to: [0, 4.6], c: 'rope' }, rect(-1.5, -1.6, 1.5, 1.6, 'cab'), note([0, -2.25], 'elevator')];
}
const ball = (at, r = 0.42) => ({ t: 'circle', at, r, c: 'ball' });
function parabola(x0, x1, peak, top, y0) { // through (x0, y0) and (x1, y0), highest at (peak, top)
  const pts = [], k = (y0 - top) / Math.max((x0 - peak) ** 2, (x1 - peak) ** 2);
  for (let x = x0; x <= x1 + 1e-9; x += 0.25) pts.push([x, top + k * (x - peak) ** 2]);
  return { pts, y: (x) => top + k * (x - peak) ** 2, slope: (x) => 2 * k * (x - peak) };
}

// ------------------------------------------------------------------ shared checking
const slot = (at, name, aria) => ({ id: 'f', at, name, aria, maxLen: 3.6, minLen: 1.2, keyLen: 2.6 });
const answerArrow = (at, dir, label, len = 2.6) => ({ t: 'arrow', from: at, to: add(at, dirv(dir), len), c: 'ans', label, lpos: 'tip' });

/** Build a question from a case: pick a mirror, build the right-facing picture, then mirror it. */
function fromCase(cases, rng, ctx, extraKey = '') {
  const prevId = (ctx.prevKey || '').split('|')[0];
  const id = pick(rng, Object.keys(cases).filter((k) => k !== prevId));
  const C = cases[id], s = C.sym ? 1 : pick(rng, [1, -1]);
  const b = C.build(rng, s);
  return {
    key: `${id}|${s}|${b.k ?? ''}${extraKey}`, subject: id, id, s,
    want: b.want == null ? null : mdir(b.want, s),
    traps: (b.traps || []).map(([d, msg]) => [typeof d === 'string' ? d : mdir(d, s), msg]),
    moveDir: b.moveDir == null ? null : mdir(b.moveDir, s),
    P: mpt(b.P, s), zl: b.zl && mpt(b.zl, s), prompt: b.prompt, why: b.why, ok: b.ok, label: b.label, zeroWhy: b.zeroWhy,
    view: b.view || [-7, -4.6, 7, 4.6], scene: mirror(b.scene, s),
    input: { type: 'arrows', slots: [slot(mpt(b.P, s), b.name ?? b.label, b.aria || 'The force arrow')], ...(b.zero ? { zero: b.zero } : {}) },
  };
}
/** Check a direction-only answer against q.want (null means the answer is zero). */
function judge(q, a) {
  const d = a?.f, zero = !!a?.zero;
  if (!d && !zero) return { incomplete: q.input.zero ? `Draw an arrow from the dot, or press “${q.input.zero}”.` : 'Draw an arrow first: drag from the dot.' };
  const reveal = q.want == null
    ? [{ t: 'label', at: add(q.P, q.zl || [0, 1.35]), s: 'net {v:F} = 0', c: 'ans' }]
    : [answerArrow(q.P, q.want, q.label)];
  if (zero ? q.want == null : q.want != null && angleDiff(d.dir, q.want) <= TOL) return { right: true, reason: q.ok };
  const named = (k) => (q.traps.find(([t]) => t === k) || [])[1] || '';
  let lead = '';
  if (zero) lead = named('zero');
  else if (q.want == null) lead = q.moveDir != null && angleDiff(d.dir, q.moveDir) <= 45 ? named('move') : '';
  else {
    const hit = q.traps.filter(([t]) => typeof t === 'number').map(([t, msg]) => [angleDiff(d.dir, t), msg]).filter(([x]) => x <= TRAP).sort((x, y) => x[0] - y[0])[0];
    if (hit) lead = hit[1];
  }
  return { right: false, reason: `${lead ? lead + ' ' : ''}${q.why}`, reveal, trap: lead || null };
}

// ------------------------------------------------------------------ level 1: name it and aim it
const W_MSG = `The force of gravity always points straight down, toward the center of the Earth, whatever the object is doing and whatever it sits on.`;
const N_UP = `Not straight up: a normal force points straight out of the surface, perpendicular to it.`;
const N_IN = `Surfaces push and never pull, so the normal force points out of the surface, not into it.`;
const T_IN = `A rope can only pull, never push: tension points along the rope, away from the object.`;
const FK_WITH = `Kinetic friction never helps the sliding: it points against the way the object slides.`;
export const LEVEL1 = {
  'w-ball': { build(rng) {
    const P = parabola(-6.5, 5.5, 0, 2.6, GY), x = int(rng, -4, -2) - 0.5, at = [x, P.y(x)], d = dirOf(1, P.slope(x));
    return { k: x, P: at, want: 270, label: LBL.w, ok: `The force of gravity points straight down, even in flight.`,
      prompt: `A ball has been thrown and is flying through the air (air resistance is small enough to ignore). Draw the <b>force of gravity</b> ${VEC.w} on the ball.`,
      why: `The force of gravity always points straight down, even while the ball moves up and sideways: nothing pushes it along once it leaves the hand.`,
      traps: [[d, `That is the direction it is moving, not a force on it.`]],
      scene: [...floor(), { t: 'curve', pts: P.pts, c: 'path', dash: true }, ball(at), mute(at, add(at, dirv(d), 2.8), '{v:v}', 1)] };
  } },
  'w-ramp': { build(rng) {
    const th = int(rng, 15, 40), R = ramp(th), B = onRamp(R, 6.6);
    return { k: th, P: B.c, want: 270, label: LBL.w, ok: `Straight down, even on a ramp.`,
      prompt: `A block sits on a ramp tilted ${th}°. Draw the <b>force of gravity</b> ${VEC.w} on the block.`, why: W_MSG,
      traps: [[th + 270, `Not square to the ramp: tilting the ramp does not tilt gravity.`]], scene: [...R.shapes, B.box] };
  } },
  'w-bob': { build(rng) {
    const phi = int(rng, 4, 8) * 5, piv = [-1.5, 4], bob = add(piv, dirv(270 + phi), 5.2);
    return { k: phi, P: bob, want: 270, label: LBL.w, ok: `Straight down, wherever the swing is.`,
      prompt: `A ball on a string swings back and forth like a pendulum. Draw the <b>force of gravity</b> ${VEC.w} on the ball at the moment shown.`, why: W_MSG,
      traps: [[90 + phi, `That is along the string: the string's pull (the tension), not the weight.`], [270 + phi, `Not along the string: weight points straight down.`]],
      scene: [...ceiling(4, -3.5, 0.5), { t: 'line', from: piv, to: bob, c: 'rope' }, { t: 'line', from: piv, to: add(piv, [0, -5.6]), c: 'tiltln' }, ball(bob, 0.5)] };
  } },
  'n-floor': { build(rng) {
    const push = pick(rng, [false, true]), P = [0.6, GY + 0.95];
    return { k: push, P, want: 90, label: LBL.n, ok: `Straight up, out of the level floor.`,
      prompt: push ? `Someone pushes a box across a level floor with a sideways push. Draw the <b>normal force</b> ${VEC.n} on the box from the floor.`
        : `A box rests on a level floor. Draw the <b>normal force</b> ${VEC.n} on the box from the floor.`,
      why: `The floor pushes straight out of its surface, and a level floor faces straight up, so the normal force points up${push ? ', whatever the sideways push does' : ''}.`,
      traps: [[270, N_IN], ...(push ? [[0, `Not along the push: the floor can only push straight out of its surface.`]] : [])],
      scene: [...floor(), rect(-0.4, GY, 1.6, GY + 1.9, 'block'), ...(push ? [mute([-3.4, GY + 0.95], [-0.6, GY + 0.95], 'push')] : [])] };
  } },
  'n-ramp': { build(rng) {
    const th = int(rng, 15, 40), R = ramp(th), B = onRamp(R, 6.6);
    return { k: th, P: B.c, want: 90 + th, label: LBL.n, ok: `Perpendicular to the ramp, out of its surface.`,
      prompt: `A block sits on a ramp tilted ${th}°. Draw the <b>normal force</b> ${VEC.n} on the block from the ramp.`,
      why: `The ramp pushes straight out of its surface, so the normal force is perpendicular to the ramp, tilted ${th}° from vertical.`,
      traps: [[90, N_UP], [270 + th, N_IN]], scene: [...R.shapes, B.box] };
  } },
  'n-wall': { build(rng) {
    const y = int(rng, -1, 1) * 0.5, P = [1.7, y];
    return { k: y, P, want: 180, label: LBL.n, ok: `Out of the wall, sideways.`,
      prompt: `A hand pushes a book flat against a wall and holds it still. Draw the <b>normal force</b> ${VEC.n} on the book from the wall.`,
      why: `The wall pushes straight out of its surface, and a wall faces sideways, so the normal force on the book is sideways, away from the wall.`,
      traps: [[90, `Not up: “normal” means perpendicular to the surface, and this surface is a wall.`], [0, N_IN]],
      scene: [...floor(), ...wallRight(2), rect(1.4, y - 1.1, 2, y + 1.1, 'block'), { t: 'line', from: [-3.5, y - 2.4], to: [1.4, y - 0.6], c: 'person' }, note([-3.6, y - 3], 'hand pushing', 'start')] };
  } },
  'n-ladder': { build(rng) {
    const b = int(rng, 11, 14) * 5, L = 7.2, bot = [2 - L * Math.cos(rad(b)), GY], top = add(bot, dirv(b), L), P = add(top, [-0.15, 0]);
    return { k: b, P, want: 180, label: LBL.n, ok: `Out of the wall: sideways, not along the ladder.`,
      prompt: `A ladder leans against a smooth wall. Draw the <b>normal force</b> ${VEC.n} on the top of the ladder from the wall.`,
      why: `The wall pushes straight out of its vertical surface, so its push on the ladder is horizontal, away from the wall, whatever angle the ladder leans at.`,
      traps: [[b + 180, `Not along the ladder: the wall pushes perpendicular to the wall's surface.`], [b, `Not along the ladder: the wall pushes perpendicular to the wall's surface.`], [90, `Not up: “normal” means perpendicular to the surface, and this surface is a wall.`], [0, N_IN]],
      scene: [...floor(), ...wallRight(2), { t: 'line', from: bot, to: top, c: 'person' }],
      view: [-7, -4.6, 7, 5] };
  } },
  't-lamp': { sym: true, build(rng) {
    const len = int(rng, 4, 6) * 0.5, P = [0, 4 - len - 0.6];
    return { k: len, P, want: 90, label: LBL.T, ok: `Up the cord, away from the lamp.`,
      prompt: `A lamp hangs at rest from a cord fixed to the ceiling. Draw the <b>tension</b> ${VEC.T} on the lamp from the cord.`,
      why: `Tension pulls along the cord, away from the lamp, and the cord goes straight up.`, traps: [[270, T_IN]],
      scene: [...ceiling(4), { t: 'line', from: [0, 4], to: [0, P[1] + 0.3], c: 'rope' },
        { t: 'poly', pts: [[-0.4, P[1] + 0.35], [0.4, P[1] + 0.35], [1.1, P[1] - 0.6], [-1.1, P[1] - 0.6]], c: 'lamp' }] };
  } },
  't-sled': { build(rng) {
    const al = int(rng, 4, 8) * 5, P = [-0.6, GY + 0.8], end = add(P, dirv(al), 5.5);
    return { k: al, P, want: al, label: LBL.T, ok: `Along the rope, away from the sled.`,
      prompt: `A child pulls a sled along level snow with a rope held ${al}° above horizontal. Draw the <b>tension</b> ${VEC.T} on the sled from the rope.`,
      why: `Tension pulls along the rope, away from the sled: ${al}° above horizontal.`,
      traps: [[al + 180, T_IN], [0, `Not level: the rope is tilted, and tension points along the rope.`]],
      scene: [...floor(), rect(-3.2, GY + 0.2, -0.6, GY + 1.4, 'block'), { t: 'line', from: [-3.4, GY + 0.15], to: [-0.4, GY + 0.15], c: 'person' },
        { t: 'line', from: P, to: end, c: 'rope' }, note(add(end, [0.2, 0.5]), 'to the child', 'middle')] };
  } },
  't-frame': { build(rng) {
    const w = int(rng, 4, 6) * 0.5, hgt = int(rng, 3, 6) * 0.5, nail = [0, hgt], R = [w, 0], d = dirOf(-w, hgt);
    return { k: `${w},${hgt}`, P: R, want: d, label: LBL.T, ok: `Along the wire, toward the nail.`,
      prompt: (s) => `A picture hangs from a nail by a wire tied to its two top corners. Draw the <b>tension</b> ${VEC.T} on the picture from the wire at its top <b>${s > 0 ? 'right' : 'left'}</b> corner.`,
      why: `Tension pulls along the wire, away from the picture: from the corner toward the nail.`,
      traps: [[90, `Not straight up: tension points along the wire, and the wire is slanted.`], [d + 180, T_IN]],
      scene: [{ t: 'line', from: [-w, 0], to: nail, c: 'rope' }, { t: 'line', from: R, to: nail, c: 'rope' },
        { t: 'circle', at: nail, r: 0.15, c: 'center' }, rect(-w - 0.3, -3.6, w + 0.3, 0, 'block'), rect(-w + 0.3, -3, w - 0.3, -0.6, 'glass'), note(add(nail, [0, 0.55]), 'nail')] };
  } },
  'fk-floor': { build(rng) {
    const P = [0, GY + 0.95], kind = pick(rng, ['box', 'crate']);
    return { k: kind, P, want: 180, label: LBL.fk, ok: `Against the sliding.`,
      prompt: `A ${kind} slides across a rough floor after a push and is slowing down. Draw the <b>kinetic friction</b> ${VEC.fk} on the ${kind} from the floor.`,
      why: `Kinetic friction points against the way the object slides along the surface.`, traps: [[0, FK_WITH]],
      scene: [...floor(), rect(-1.1, GY, 1.1, GY + 1.9, 'block'), ...vNote([-2, GY + 2.8], 0, 2.6, 'sliding')] };
  } },
  'fk-down': { build(rng) {
    const th = int(rng, 25, 40), R = ramp(th), B = onRamp(R, 6.6), back = add(B.c, R.nrm, 2.1);
    return { k: th, P: B.c, want: th, label: LBL.fk, ok: `Up the ramp, against the sliding.`,
      prompt: `A block slides down a rough ramp tilted ${th}°. Draw the <b>kinetic friction</b> ${VEC.fk} on the block from the ramp.`,
      why: `The block slides down the ramp, so kinetic friction, which opposes sliding, points up the ramp along its surface.`,
      traps: [[th + 180, FK_WITH], [90 + th, `That is perpendicular to the ramp, the normal force's direction; friction runs along the surface.`]],
      scene: [...R.shapes, B.box, mute(add(back, R.u, 1.2), add(back, R.u, -1.4), '{v:v}', 1)] };
  } },
  'fk-up': { build(rng) {
    const th = int(rng, 15, 35), R = ramp(th), B = onRamp(R, 6.6), back = add(B.c, R.nrm, 2.1);
    return { k: th, P: B.c, want: th + 180, label: LBL.fk, ok: `Down the ramp: it slides up, so friction points down.`,
      prompt: `A block was given a shove and is still sliding <b>up</b> a rough ramp tilted ${th}°. Draw the <b>kinetic friction</b> ${VEC.fk} on the block from the ramp.`,
      why: `The block is still sliding up the ramp, so kinetic friction, which opposes sliding, points down the ramp.`,
      traps: [[th, `Friction does not always point up a ramp: it opposes whichever way the block is sliding.`]],
      scene: [...R.shapes, B.box, mute(add(back, R.u, -1.4), add(back, R.u, 1.2), '{v:v}', -1)] };
  } },
};

function caseLevel(cases, extra = {}) {
  return {
    ...extra,
    gen(rng, ctx) {
      // (balance: a level where many situations have the answer zero deals zero one time in three, not four in five)
      const list = extra.balance ? extra.balance(ctx) : cases;
      const q = fromCase(list, rng, ctx);
      if (typeof q.prompt === 'function') q.prompt = q.prompt(q.s);
      return q;
    },
    check: judge,
  };
}
const L1 = caseLevel(LEVEL1, {
  id: 'aim', title: 'Name it and aim it',
  intro: `Each force has a rule for its direction. ${i('Force of gravity')} (the weight): straight down. ${i('Normal force')}: straight out of the surface, perpendicular to it. ${i('Tension')}: along the rope, away from the object. ${i('Kinetic friction')}: along the surface, against the sliding. Draw the one force asked for, starting at the dot; only its direction counts.`,
});

// ------------------------------------------------------------------ level 2: static friction, the surprising cases
const FS_FWD = `Friction does not always point backward: it opposes slipping between the surfaces, not the motion.`;
export const LEVEL2 = {
  runner: { build(rng) {
    const pose = pick(rng, ['run', 'walk']), Pp = person([-1.6, GY], pose);
    return { k: pose, P: Pp.foot, want: 0, label: LBL.fs, ok: `Forward: the ground pushes the foot forward.`,
      prompt: pose === 'run' ? `A sprinter pushes off from the starting line. Draw the <b>static friction</b> ${VEC.fs} on her back foot from the ground.`
        : `A person starts to walk from standing still, pushing off with the back foot. Draw the <b>static friction</b> ${VEC.fs} on that foot from the ground.`,
      why: `The foot pushes back on the ground and would slip backward on ice, so friction pushes the foot forward, and that push is what speeds the person up.`,
      traps: [[180, FS_FWD]],
      scene: [...floor(), ...Pp.shapes, mute([-2.4, 3.5], [0.2, 3.5], 'starting to move', 1)] };
  } },
  'car-go': { build(rng) {
    const C = car(0), vehicle = pick(rng, ['car', 'van']);
    return { k: vehicle, P: C.rear, want: 0, label: LBL.fs, ok: `Forward: the road pushes the drive wheels forward.`,
      prompt: `A ${vehicle} speeds up from a stop light. Its back wheels are the drive wheels (the engine turns them). Draw the <b>static friction</b> ${VEC.fs} on a back tire from the road.`,
      why: `The engine turns the tire so its bottom pushes back on the road (on ice it would just spin), so friction from the road pushes the tire forward, and that is what speeds the ${vehicle} up.`,
      traps: [[180, FS_FWD]],
      scene: [...floor(), ...C.shapes, mute([-1.6, 3.1], [1.6, 3.1], 'speeding up'), note(add(C.rear, [-0.2, -0.75]), 'drive wheel')] };
  } },
  'car-brake': { build(rng) {
    const C = car(0), vehicle = pick(rng, ['car', 'van']);
    return { k: vehicle, P: C.rear, want: 180, label: LBL.fs, ok: `Backward: that is what slows it down.`,
      prompt: `A ${vehicle} brakes gently to a stop. Its tires keep rolling and do not skid. Draw the <b>static friction</b> ${VEC.fs} on a back tire from the road.`,
      why: `The braked tire would skid forward along the road, so friction on it points backward, and that is the force that slows the ${vehicle}.`,
      traps: [[0, `A forward push from the road would speed the ${vehicle} up, not slow it down.`]],
      scene: [...floor(), ...C.shapes, mute([-1.6, 3.1], [1.6, 3.1], 'braking'), note(add(C.rear, [-0.2, -0.75]), 'back wheel')] };
  } },
  'truck-go': { build(rng) {
    const T = truck(1), load = pick(rng, ['box', 'crate', 'cooler']), P = [-1.3, T.bedTop + 0.8];
    return { k: load, P, want: 0, label: LBL.fs, ok: `Forward: friction is what speeds the ${load} up with the truck.`,
      prompt: `A ${load} rides on the flat bed of a pickup truck. The truck speeds up, and the ${load} does not slide. Draw the <b>static friction</b> ${VEC.fs} on the ${load} from the truck bed.`,
      why: `The ${load} speeds up with the truck (without friction it would slide toward the back), and only friction from the bed can push it forward.`,
      traps: [[180, FS_FWD]],
      scene: [...floor(), ...T.shapes, rect(-2.2, T.bedTop, -0.4, T.bedTop + 1.6, 'block'), mute([-1.6, 3.8], [1.4, 3.8], 'truck speeding up')], view: [-7, -4.6, 7, 4.8] };
  } },
  'truck-brake': { build(rng) {
    const T = truck(1), load = pick(rng, ['box', 'crate', 'cooler']), P = [-1.3, T.bedTop + 0.8];
    return { k: load, P, want: 180, label: LBL.fs, ok: `Backward: friction slows the ${load} down with the truck.`,
      prompt: `A ${load} rides on the flat bed of a pickup truck. The truck brakes, and the ${load} does not slide. Draw the <b>static friction</b> ${VEC.fs} on the ${load} from the truck bed.`,
      why: `The ${load} slows down with the truck (without friction it would slide toward the front), and only friction from the bed can push it backward.`,
      traps: [[0, `A forward force would speed the ${load} up, but it is slowing down.`]],
      scene: [...floor(), ...T.shapes, rect(-2.2, T.bedTop, -0.4, T.bedTop + 1.6, 'block'), mute([-1.6, 3.8], [1.4, 3.8], 'truck braking')], view: [-7, -4.6, 7, 4.8] };
  } },
  'ramp-rest': { build(rng) {
    const th = int(rng, 15, 35), R = ramp(th), B = onRamp(R, 6.6);
    return { k: th, P: B.c, want: th, label: LBL.fs, ok: `Up the ramp: it holds the block in place.`,
      prompt: `A block sits at rest on a rough ramp tilted ${th}°. Draw the <b>static friction</b> ${VEC.fs} on the block from the ramp.`,
      why: `Without friction the block would slide down the ramp, so static friction points up the ramp, along the surface.`,
      traps: [[th + 180, `Static friction opposes the slipping that would happen without it, and that slipping would be down the ramp.`], [90 + th, `That is perpendicular to the ramp, the normal force's direction; friction runs along the surface.`]],
      scene: [...R.shapes, B.box, note(add(B.c, R.nrm, 1.6), 'at rest')] };
  } },
  'pull-rest': { build(rng) {
    const how = pick(rng, ['rope', 'push']);
    let P, scene;
    if (how === 'rope') {
      P = [0.2, GY + 1];
      scene = [...floor(), rect(-1, GY, 1.4, GY + 2, 'block'), note([0.2, GY + 2.6], 'not moving'), { t: 'line', from: [1.4, GY + 1], to: [5.2, GY + 1], c: 'rope' }, mute([3.6, GY + 1.7], [5.8, GY + 1.7], 'pull')];
    } else {
      const Pp = person([-4.4, GY], 'push'), x0 = Pp.hand[0];
      P = [x0 + 1.4, GY + 1.6];
      scene = [...floor(), ...Pp.shapes, rect(x0, GY, x0 + 2.8, GY + 3.2, 'block'), note([x0 + 1.4, GY + 3.8], 'not moving')];
    }
    return { k: how, P, want: 180, label: LBL.fs, ok: `Opposite the ${how === 'rope' ? 'pull' : 'push'}: friction balances it.`,
      prompt: how === 'rope' ? `Someone pulls gently on a rope tied to a heavy crate, but the crate does not move. Draw the <b>static friction</b> ${VEC.fs} on the crate from the floor.`
        : `Someone pushes on a heavy crate, but it does not move. Draw the <b>static friction</b> ${VEC.fs} on the crate from the floor.`,
      why: `The crate stays at rest, so the forces on it balance: friction from the floor points opposite the ${how === 'rope' ? 'pull' : 'push'} and is just as strong.`,
      traps: [[0, `Friction is not on the ${how === 'rope' ? 'pull' : 'push'}er's side: it opposes the slipping the ${how === 'rope' ? 'pull' : 'push'} would cause, so it points the other way.`]],
      scene };
  } },
};
const L2 = caseLevel(LEVEL2, {
  id: 'static', title: 'Static friction: the surprising cases',
  intro: `Static friction acts when two surfaces do <b>not</b> slip, and it points whichever way stops them slipping. That is often <b>forward</b>: it is how you walk and how cars speed up. Ask: which way would this slip if the surfaces were ice?`,
});

// ------------------------------------------------------------------ level 3: the net force (or zero)
const ZERO = 'The net force is zero';
const Z_MOVE = `Moving does not need a net force.`;
const STEADY = `Its velocity does not change (steady speed in a straight line), so its acceleration is zero and the forces on it balance: the net force is zero.`;
const NZ = (what) => `It is not zero: ${what}, so its velocity is changing, and a changing velocity needs a net force.`;
const SLOW = `It is slowing down, so the net force points against the motion (a net force along the motion would speed it up).`;
const vArrow = (at, d, len = 2.4, label = '{v:v}', side = 1) => mute(at, add(at, dirv(d), len), label, side);
export const LEVEL3 = {
  'car-steady': { build(rng) {
    const C = car(0), P = [0, GY + 1.2], spd = int(rng, 4, 12) * 5;
    return { k: spd, P, want: null, moveDir: 0, ok: `Zero: steady speed in a straight line.`, label: LBL.net, zero: ZERO,
      prompt: `A car drives along a straight, level road at a steady ${spd} km/h. Draw the <b>net force</b> ${VEC.net} on the car, or say it is zero.`,
      why: STEADY, traps: [['move', Z_MOVE]],
      scene: [...floor(), ...C.shapes, ...vNote([-2.2, 3.1], 0, 2.6, 'steady speed')] };
  } },
  'car-change': { build(rng) {
    const go = pick(rng, [true, false]), C = car(0), P = [0, GY + 1.2];
    return { k: go, P, want: go ? 0 : 180, ok: go ? `Along the motion: it is speeding up.` : `Against the motion: it is slowing down.`, label: LBL.net, zero: ZERO,
      prompt: `A car on a straight, level road is ${go ? '<b>speeding up</b>' : '<b>braking</b>'}. Draw the <b>net force</b> ${VEC.net} on the car, or say it is zero.`,
      why: go ? `The car's velocity grows forward, so its acceleration, and the net force, point forward, along the motion.` : SLOW,
      traps: [['zero', NZ(go ? 'it is speeding up' : 'it is slowing down')], ...(go ? [] : [[0, `Not the way it moves.`]])],
      scene: [...floor(), ...C.shapes, ...vNote([-2.2, 3.1], 0, 2.6, go ? 'speeding up' : 'braking')] };
  } },
  'puck': { build(rng) {
    const P = [0, GY + 0.35], spd = int(rng, 2, 8);
    return { k: spd, P, want: null, moveDir: 0, ok: `Zero: nothing changes its velocity.`, label: LBL.net, zero: ZERO,
      prompt: `A hockey puck glides across smooth, level ice at a steady ${spd} m/s (friction is too small to matter). Draw the <b>net force</b> ${VEC.net} on the puck, or say it is zero.`,
      why: STEADY, traps: [['move', `Nothing needs to push the puck along: it keeps going on its own.`]],
      scene: [rect(-9, GY - 4, 9, GY, 'ice'), { t: 'poly', pts: [[-0.9, GY], [0.9, GY], [0.9, GY + 0.6], [-0.9, GY + 0.6]], c: 'puck' }, ...vNote([-2.2, GY + 2.9], 0, 2.6, 'steady speed')] };
  } },
  'crate-push': { build(rng) {
    const Pp = person([-3.6, GY], 'push'), x0 = Pp.hand[0], P = [x0 + 1.4, GY + 1.6];
    return { k: 'p', P, want: null, moveDir: 0, ok: `Zero: the push and friction balance.`, label: LBL.net, zero: ZERO,
      prompt: `A worker pushes a crate across a rough floor at a <b>steady</b> speed in a straight line. Draw the <b>net force</b> ${VEC.net} on the crate, or say it is zero.`,
      why: STEADY, traps: [['move', `The push is real, but friction is just as strong the other way.`]],
      scene: [...floor(), ...Pp.shapes, rect(x0, GY, x0 + 2.8, GY + 3.2, 'block'), ...vNote([x0 - 0.6, 2.8], 0, 2.4, 'steady speed')] };
  } },
  'sky': { sym: true, build(rng) {
    const spd = int(rng, 4, 7), P = [0, -1.4];
    return { k: spd, P, zl: [-2.8, 0], want: null, moveDir: 270, ok: `Zero: steady speed, so the drag balances the weight.`, label: LBL.net, zero: ZERO,
      prompt: `A skydiver with an open parachute falls straight down at a steady ${spd} m/s. Draw the <b>net force</b> ${VEC.net} on the skydiver, or say it is zero.`,
      why: STEADY, traps: [['move', `Gravity still pulls, but the air's drag up is just as strong.`]],
      scene: [{ t: 'arc', at: [0, 1.2], r: 2.6, a0: 15, a1: 165, c: 'chute' }, { t: 'line', from: add([0, 1.2], dirv(15), 2.6), to: [0.3, -0.6], c: 'rope' },
        { t: 'line', from: add([0, 1.2], dirv(165), 2.6), to: [-0.3, -0.6], c: 'rope' }, { t: 'circle', at: [0, -0.9], r: 0.32, c: 'head' },
        { t: 'line', from: [0, -1.2], to: [0, -2.4], c: 'person' }, { t: 'line', from: [0, -2.4], to: [-0.4, -3.4], c: 'person' }, { t: 'line', from: [0, -2.4], to: [0.4, -3.4], c: 'person' },
        ...vNote([3.2, 0.6], 270, 2.6, 'steady speed', -1)] };
  } },
  'elevator': { sym: true, build(rng) {
    const kind = pick(rng, ['upSteady', 'upFaster', 'upSlower', 'downSlower', 'downSteady']), up = kind.startsWith('up');
    const words = { upSteady: 'moving up at a steady speed', upFaster: 'moving up and <b>speeding up</b>', upSlower: 'moving up and <b>slowing down</b> as it nears a floor', downSlower: 'moving down and <b>slowing down</b> as it nears a floor', downSteady: 'moving down at a steady speed' }[kind];
    const want = { upSteady: null, downSteady: null, upFaster: 90, upSlower: 270, downSlower: 90 }[kind];
    const tag = { upSteady: 'steady speed', downSteady: 'steady speed', upFaster: 'speeding up', upSlower: 'slowing down', downSlower: 'slowing down' }[kind];
    const traps = want == null ? [['move', Z_MOVE]] : [['zero', NZ(kind.endsWith('Faster') ? 'it is speeding up' : 'it is slowing down')]];
    if (kind === 'downSlower') traps.push([270, `It moves down, but it is slowing down: the net force points against the motion, up.`]);
    if (kind === 'upSlower') traps.push([90, `It moves up, but it is slowing down: the net force points against the motion, down.`]);
    return { k: kind, P: [0, 0], zl: [0, 0.8], want, moveDir: up ? 90 : 270, label: LBL.net, zero: ZERO,
      ok: want == null ? `Zero: steady speed in a straight line.` : want === 90 ? `Up: its velocity is changing upward.` : `Down: its velocity is changing downward.`,
      prompt: `An elevator is ${words}. Draw the <b>net force</b> ${VEC.net} on the elevator, or say it is zero.`,
      why: want == null ? STEADY : kind === 'upFaster' ? `It speeds up while going up, so the net force points along the motion: up.` : SLOW,
      traps, scene: [...elevator(), ...vNote(up ? [4.4, -1.3] : [4.4, 1.3], up ? 90 : 270, 2.6, tag, up ? -1 : 1)] };
  } },
  'toss': { sym: true, build(rng) {
    const kind = pick(rng, ['up', 'top', 'down']), y = { up: 0, top: 2.6, down: 0.4 }[kind], P = [0, y];
    const sc = [...floor(), { t: 'line', from: [0, GY], to: [0, 3.2], c: 'tiltln' }, ball(P)];
    if (kind === 'up') sc.push(vArrow([1.6, -1], 90, 2.2, '{v:v}', -1));
    if (kind === 'down') sc.push(vArrow([1.6, 1], 270, 2.2, '{v:v}', 1));
    if (kind === 'top') sc.push(note([0.8, 3.1], 'at rest for an instant', 'start'));
    const traps = [['zero', kind === 'top' ? `At the top the ball is at rest for an instant, but its velocity is still changing (from up to down), so the net force is not zero.` : NZ('gravity keeps pulling it')]];
    if (kind === 'up') traps.push([90, `Nothing pushes the ball up once it leaves the hand: only gravity acts, so the net force is down even while it rises.`]);
    return { k: kind, P, want: 270, label: LBL.net, zero: ZERO, ok: `Down: only gravity acts once it leaves the hand.`,
      prompt: `A ball is tossed straight up (ignore air resistance). It is ${{ up: '<b>on the way up</b>', top: 'at the <b>very top</b> of its flight', down: '<b>on the way down</b>' }[kind]}. Draw the <b>net force</b> ${VEC.net} on the ball, or say it is zero.`,
      why: `Once the ball leaves the hand, the only force on it is its weight, so the net force points straight down the whole time: going up, at the top, and coming down.`, traps,
      scene: sc };
  } },
  'arc-top': { build(rng) {
    const Pb = parabola(-6.5, 6.5, 0, 2.4, GY), x = 0, P = [x, Pb.y(x)];
    const what = pick(rng, ['ball', 'stone']);
    return { k: what, P, want: 270, label: LBL.net, zero: ZERO, ok: `Down: gravity is the only force.`,
      prompt: `A ${what} is thrown across a field (ignore air resistance). It is at the highest point of its path, moving sideways. Draw the <b>net force</b> ${VEC.net} on the ${what}, or say it is zero.`,
      why: `In flight the only force is the weight, so the net force points straight down everywhere on the path, including at the top.`,
      traps: [[0, `That is the way it moves, not the net force: nothing pushes it along in flight.`], ['zero', NZ('gravity still pulls it down')]],
      scene: [...floor(), { t: 'curve', pts: Pb.pts, c: 'path', dash: true }, vArrow(add(P, [0.2, 0.9]), 0, 2.2, '{v:v}', 1), ball(P)] };
  } },
  'circle': { sym: true, build(rng, s) {
    const a = int(rng, 0, 35) * 10 + 5, sense = pick(rng, [1, -1]), Rr = 3.4, P = add([0, 0], dirv(a), Rr), what = pick(rng, ['string', 'car']);
    const mid = a + 180, arc = { t: 'arc', at: [0, 0], r: Rr + 0.7, a0: mid - 22 * sense, a1: mid + 22 * sense, c: 'sense', head: true };
    const scene = what === 'string'
      ? [{ t: 'circle', at: [0, 0], r: Rr, c: 'path', dash: true }, { t: 'line', from: [0, 0], to: P, c: 'string' }, { t: 'circle', at: [0, 0], r: 0.18, c: 'hand' }, arc, ball(P)]
      : [{ t: 'circle', at: [0, 0], r: Rr + 0.75, c: 'road' }, { t: 'circle', at: [0, 0], r: Rr - 0.75, c: 'inside' }, { t: 'circle', at: [0, 0], r: 0.12, c: 'center' }, note(add([0, -0.15], dirv(a + 90), 0.9), 'center'), arc, { t: 'circle', at: P, r: 0.42, c: 'car' }];
    return { k: `${what},${a},${sense}`, P, want: a + 180, label: LBL.net, zero: ZERO, ok: `Toward the center of the circle.`,
      prompt: what === 'string' ? `Seen from above, a ball on a string goes around in a circle on a smooth table at a <b>steady speed</b>. Draw the <b>net force</b> ${VEC.net} on the ball, or say it is zero.`
        : `Seen from above, a car drives around a flat, circular track at a <b>steady speed</b>. Draw the <b>net force</b> ${VEC.net} on the car, or say it is zero.`,
      why: `The speed is steady, but the direction keeps turning toward the center, so the net force points toward the center.`,
      traps: [['zero', `Steady speed is not steady velocity: the direction keeps changing, so the net force is not zero.`], [a, `Not outward: nothing pushes it outward.`], [a + 90, `That is along the circle, the direction of motion, not toward the center.`], [a - 90, `That is along the circle, not toward the center.`]],
      view: [-5.2, -5.2, 5.2, 5.2], scene };
  } },
};
// Two questions in every five come from the cases whose answer is always zero, three from the others (a tester met "zero" four
// times in five and stopped thinking).
const ZERO_CASES = ['car-steady', 'puck', 'crate-push', 'sky'];
const netCases = (ctx) => {
  if (!ctx?.deal || ctx.where) return LEVEL3;   // (a mixed level asks for the ones it wants itself)
  const zero = ctx.deal(['z1', 'z2', 'n1', 'n2', 'n3'])[0] === 'z';
  return Object.fromEntries(Object.entries(LEVEL3).filter(([k]) => ZERO_CASES.includes(k) === zero));
};
const L3 = caseLevel(LEVEL3, {
  balance: netCases,
  id: 'net', title: 'The net force',
  intro: `The net force points the same way as the acceleration: the way the <b>velocity changes</b>, not the way the object moves. Steady speed in a straight line: zero. Speeding up: along the motion. Slowing down: against it. Turning: toward the inside of the turn. If it is zero, press the zero button instead of drawing.`,
});

// ------------------------------------------------------------------ level 4: Newton's third law pairs
// Each case: two objects, A (the given force acts on it) and B; dots on both; the given force on A by B is drawn.
export const PAIRS = {
  wall: {
    names: ['hand', 'wall'], why: `The hand pushes on the wall, and the wall pushes back on the hand just as hard.`,
    build() {
      const Pp = person([-4.3, GY], 'push'), c = Pp.hand;
      const wx = c[0] + 0.05;
      return { dots: { hand: add(c, [-0.35, 0.5]), wall: add(c, [0.95, 0.5]) }, dirs: { hand: 180, wall: 0 },
        scene: [...floor(), ...wallRight(wx), ...Pp.shapes], view: [-7, -4.6, 7, 4.6] };
    },
  },
  foot: {
    names: ['foot', 'ground'], why: `The foot pushes back and down on the ground; the ground pushes forward and up on the foot just as hard.`,
    build(rng) {
      const Pp = person([-1.4, -1.2], 'run'), a = int(rng, 12, 15) * 5;
      return { k: a, dots: { foot: add(Pp.foot, [0.15, 0.55]), ground: add(Pp.foot, [0.15, -0.8]) }, dirs: { foot: a, ground: a + 180 },
        scene: [rect(-9, -6, 9, -1.2, 'groundfill'), { t: 'line', from: [-9, -1.2], to: [9, -1.2], c: 'surface' }, ...Pp.shapes, mute([-0.6, 5.2], [2.2, 5.2], 'starting to run')],
        view: [-7, -5.6, 7, 6] };
    },
  },
  apple: {
    names: ['apple', 'Earth'], why: `Gravity pulls each toward the other with a force of the same magnitude; the Earth barely moves only because its mass is enormous.`,
    build(rng) {
      const moon = pick(rng, [false, true]), E = [-3.6, -1.3], A = [3.4, 2.4], d = dirOf(E[0] - A[0], E[1] - A[1]);
      return { k: moon, names: moon ? ['Moon', 'Earth'] : ['apple', 'Earth'], dots: { [moon ? 'Moon' : 'apple']: A, Earth: E }, dirs: { [moon ? 'Moon' : 'apple']: d, Earth: d + 180 },
        scene: [{ t: 'circle', at: E, r: 2, c: 'earth' }, moon ? { t: 'circle', at: A, r: 0.75, c: 'moon' } : { t: 'circle', at: A, r: 0.55, c: 'apple' },
          { t: 'label', at: add(E, [0, -2.6]), s: 'Earth', c: 'mute' }, { t: 'label', at: add(A, [0, moon ? 1.2 : 1]), s: moon ? 'Moon' : 'apple', c: 'mute' },
          note([4.2, -3.9], 'not to scale')], view: [-7, -4.6, 7, 4.6] };
    },
  },
  crash: {
    names: ['car', 'truck'], why: `The truck pushes on the car exactly as hard as the car pushes on the truck; the car's speed changes more only because its mass is smaller.`,
    build(rng) {
      const mover = pick(rng, ['truck', 'car']), T = truck(-2.6), C = car(3.1);
      return { k: mover, mover, dots: { truck: [-0.9, GY + 2.6], car: [3.2, GY + 1.6] }, dirs: { car: 0, truck: 180 },
        scene: [...floor(), ...T.shapes, ...mirror(C.shapes, -1).map((sh) => shift(sh, [6.2, 0])),
          mute(mover === 'truck' ? [-4.6, 3.2] : [4.6, 3.2], mover === 'truck' ? [-2.2, 3.2] : [2.2, 3.2], mover === 'truck' ? 'truck moving' : 'car moving')], view: [-7.4, -4.6, 7.4, 4.6] };
    },
  },
  book: {
    names: ['book', 'table'], why: `The book pushes down on the table as hard as the table pushes up on the book (the book's weight is a different force, from the Earth).`,
    build() {
      return { dots: { book: [0, -0.1], table: [0, -1.1] }, dirs: { book: 90, table: 270 },
        scene: [...floor(), rect(-4, -1.4, 4, -0.8, 'wall'), { t: 'line', from: [-4, -0.8], to: [4, -0.8], c: 'surface' }, rect(-3.6, GY, -3.1, -1.4, 'wall'), rect(3.1, GY, 3.6, -1.4, 'wall'),
          rect(-1.5, -0.8, 1.5, 0.4, 'block'), note([2.4, 0.9], 'book', 'start'), note([4.4, -1.1], 'table', 'start')], view: [-7, -4.6, 7, 4.6] };
    },
  },
};
function shift(sh, d) {
  const o = { ...sh };
  for (const k of ['from', 'to', 'at']) if (o[k]) o[k] = add(o[k], d);
  if (o.pts) o.pts = o.pts.map((p) => add(p, d));
  return o;
}
const fon = (on, by) => `${v('F')}<sub>${by} on ${on}</sub>`;
const flbl = (on, by) => `{v:F}{s:${by} on ${on}}`;
const L4 = {
  id: 'pairs', title: 'Pairs: Newton\'s third law',
  intro: `When A pushes or pulls on B, B pushes or pulls back on A: the same magnitude, the opposite direction, and on the <b>other</b> object. There is a dot on each object. Draw the partner force from the dot on the object it acts on; this time its <b>length</b> matters too.`,
  gen(rng, ctx) {
    const prevId = (ctx.prevKey || '').split('|')[0];
    const id = pick(rng, Object.keys(PAIRS).filter((k) => k !== prevId)), C = PAIRS[id];
    const b = C.build(rng), names = b.names || C.names, s = pick(rng, [1, -1]);
    const flip = pick(rng, [0, 1]), A = names[flip], B = names[1 - flip]; // the given force is on A by B
    const L = pick(rng, [2, 2.5, 3]);
    const dots = Object.fromEntries(names.map((n) => [n, mpt(b.dots[n], s)]));
    const given = mdir(b.dirs[A], s), want = mdir(b.dirs[B], s);
    const scene = [...mirror(b.scene, s), { t: 'arrow', from: dots[A], to: add(dots[A], dirv(given), L), c: 'given halo', w: 3.2, label: flbl(A, B), lpos: 0.5, off: 0.65 }];
    return {
      key: `${id}|${s}|${b.k ?? ''}|${A}|${L}`, id, s, A, B, L, given, want, dots, why: C.why, mover: b.mover,
      prompt: `The orange arrow is the force on the <b>${A}</b> by the <b>${B}</b>, ${fon(A, B)}. Draw its third-law partner, the force on the <b>${B}</b> by the <b>${A}</b>, ${fon(B, A)}: right object, right direction, right length.`,
      view: b.view, scene,
      input: { type: 'arrows', exclusive: true, hint: 'Drag from the dot on the object the force acts on. Drawing from the other dot moves your arrow there. Drag the tip to change it.',
        slots: names.map((n) => ({ id: n, at: dots[n], name: flbl(B, A), aria: `An arrow starting on the ${n}`, maxLen: 4.5, minLen: 0.5, step: 0.25, keyLen: 2 })) },
    };
  },
  check(q, a) {
    const onB = a?.[q.B], onA = a?.[q.A];
    if (!onB && !onA) return { incomplete: 'Draw an arrow first: drag from the dot on the object the force acts on.' };
    const reveal = [{ t: 'arrow', from: q.dots[q.B], to: add(q.dots[q.B], dirv(q.want), q.L), c: 'ans halo', label: flbl(q.B, q.A), lpos: 0.5, off: 0.65 }];
    const dirOK = onB && angleDiff(onB.dir, q.want) <= TOL, lenOK = onB && Math.abs(onB.len - q.L) <= LEN_TOL * q.L + 1e-9;
    if (dirOK && lenOK) return { right: true, reason: `Same magnitude, opposite direction, on the ${q.B}.` };
    let lead;
    if (onA) lead = angleDiff(onA.dir, q.want) <= 45
      ? `That arrow is on the ${q.A}, but a third-law partner never acts on the same object as its pair: it acts on the ${q.B}.`
      : `That arrow is on the ${q.A}, but the partner force acts on the OTHER object, the ${q.B}.`;
    else if (!dirOK && angleDiff(onB.dir, q.given) <= 45) lead = `Right object, but the partner points the opposite way to the given force.`;
    else if (!dirOK) lead = `Right object, but the partner points exactly opposite the given force.`;
    else lead = onB.len < q.L
      ? `Right object and direction, but too short: the two forces are exactly the same magnitude${q.id === 'apple' || q.id === 'crash' ? ', even though one object is much bigger' : ''}.`
      : `Right object and direction, but too long: the two forces are exactly the same magnitude.`;
    return { right: false, reason: `${lead} ${q.why}`, reveal, trap: onA ? 'same-object' : !dirOK ? 'direction' : 'length' };
  },
};

// ------------------------------------------------------------------ level 5: from the motion to the net force
// (Seth, 2026-12-22: "All accelerations are caused by net forces. You don't even have to know where the force comes from.")
// Mostly things with no push or pull to see: a rider, a box on a cart, the top of a stack, a walker, a coin on a turntable.
// The question is only the DIRECTION of the net force; what supplies it is said after the answer. (Its place is last, not
// next to level 3, because saved medals go by a level's place.)
const HOW_GO = { go: 'speeding up', brake: 'slowing down', steady: 'steady speed', rest: 'at rest' };
/** Someone standing upright, facing right, about 3.9 tall. */
const standing = (foot) => { const hip = add(foot, [0, 1.6]), sh = add(foot, [0, 2.9]), ln = (a, b) => ({ t: 'line', from: a, to: b, c: 'person' });
  return { mid: add(foot, [0, 2.1]), shapes: [ln(add(foot, [-0.3, 0]), hip), ln(add(foot, [0.3, 0]), hip), ln(hip, sh), ln(sh, add(sh, [0.35, -1.2])), ln(sh, add(sh, [-0.35, -1.2])), { t: 'circle', at: add(sh, [0, 0.55]), r: 0.45, c: 'head' }] }; };
const wheel = (x) => ({ t: 'circle', at: [x, GY + 0.5], r: 0.5, c: 'tire' });
/** A bus from the side, its floor at the returned height. */
function bus() {
  const y = GY + 0.75, line = (a, b) => ({ t: 'line', from: a, to: b, c: 'ground' });
  return { y, shapes: [rect(-4.6, GY + 0.45, 4.6, y, 'truck'), line([-4.6, y], [-4.6, 3]), line([-4.6, 3], [4.6, 3]), line([4.6, 3], [4.6, y]), wheel(-3), wheel(3)] };
}
function lowCart(w = 2.6) { return { y: GY + 1.3, shapes: [rect(-w, GY + 0.8, w, GY + 1.3, 'truck'), wheel(-w + 0.8), wheel(w - 0.8)] }; }
/** want, reason and traps for something moving in a straight line. who: "the box"; it: "it" / "she". */
function straight(state, who, it, supply = '') {
  const S = it[0].toUpperCase() + it.slice(1), be = { go: 'speeding up', brake: 'slowing down' }[state];
  if (state === 'steady' || state === 'rest') return { want: null, moveDir: 0,
    ok: state === 'rest' ? 'Zero: it is at rest and stays at rest.' : `Zero: steady speed in a straight line, so ${it} has no acceleration.`,
    why: state === 'rest' ? `The velocity stays zero, so the acceleration is zero, and so is the net force.` : STEADY, traps: [['move', Z_MOVE]] };
  const go = state === 'go';
  return { want: go ? 0 : 180, ok: `${go ? 'Forward' : 'Backward'}: ${it} is ${be}.${supply}`,
    why: `${S} is ${be}, so the acceleration points ${go ? 'forward' : 'backward'}. The net force points the same way.${supply}`,
    traps: [['zero', `${S} is ${be}, so there is a net force, even if you cannot see what pushes.`],
      go ? [180, `It can feel like being thrown back, but ${who} gains forward speed: the net force points forward.`] : [0, `That is the way ${it} moves. ${S} is slowing down.`]] };
}
const NETQ = (who) => `Which way does the <b>net force</b> ${VEC.net} on ${who} point? Draw it, or say it is zero.`;
const BUS = { go: 'pulls away from a stop, <b>speeding up</b>', brake: 'is <b>braking</b> for a stop', steady: 'drives along a straight road at a <b>steady speed</b>' };
const seen = (state, at = [-1.3, 4]) => (state === 'rest' ? [] : vNote(at, 0, 2.6, HOW_GO[state]));
const TALL = [-7, -4.6, 7, 5.2];
export const LEVEL5 = {
  bus: { states: ['go', 'steady', 'brake'], build(rng, s, st) {
    const B = bus(), M = standing([-0.6, B.y]);
    return { P: M.mid, prompt: `A bus ${BUS[st]}. A passenger stands in the aisle and moves along with it. ${NETQ('the passenger')}`, ...straight(st, 'the passenger', 'she', ' The floor supplies it, through static friction on her shoes.'),
      scene: [...floor(), ...B.shapes, ...M.shapes, ...seen(st)], view: TALL };
  } },
  cart: { states: ['go', 'steady'], build(rng, s, st) {
    const C = lowCart(), load = pick(rng, ['box', 'suitcase', 'crate']), P = [-0.4, C.y + 0.8];
    return { k: load, P, prompt: `A ${load} rides on a cart. A rope pulls the cart along, ${st === 'go' ? '<b>speeding up</b>' : 'at a <b>steady speed</b>'}, and the ${load} does not slide on it. ${NETQ(`the ${load}`)}`,
      ...straight(st, `the ${load}`, 'it', ' The cart supplies it, through static friction.'),
      scene: [...floor(), ...C.shapes, rect(-1.4, C.y, 0.6, C.y + 1.6, 'block'), { t: 'line', from: [2.6, GY + 1.05], to: [6, GY + 1.05], c: 'rope' }, ...seen(st, [-1.3, 2.9])] };
  } },
  stack: { states: ['go', 'brake'], build(rng, s, st) {
    const P = [-0.4, GY + 2.4], top = pick(rng, ['book', 'brick']);
    return { k: top, P, prompt: `A ${top} lies on top of a box. The box is pulled across the floor and is <b>${HOW_GO[st]}</b>. The ${top} moves along with it and does not slip. ${NETQ(`the ${top}`)}`,
      ...straight(st, `the ${top}`, 'it', ' The box below supplies it, through static friction.'),
      scene: [...floor(), rect(-2, GY, 1.6, GY + 1.8, 'block'), rect(-1.5, GY + 1.8, 0.7, GY + 3, 'truck'), { t: 'line', from: [1.6, GY + 0.9], to: [5.4, GY + 0.9], c: 'rope' }, note([-2, GY + 2.3], top, 'end'), ...seen(st, [-1.3, 2.9])] };
  } },
  walk: { states: ['go', 'steady', 'brake'], build(rng, s, st) {
    const Pp = person([-1.6, GY], 'walk');
    return { P: add(Pp.foot, [1.35, 2.7]), prompt: `A person walks across a level floor. ${{ go: 'He has just started and is <b>speeding up</b>', steady: 'He goes straight, at a <b>steady speed</b>', brake: 'He is <b>slowing down</b> to a stop' }[st]}. ${NETQ('him')}`,
      ...straight(st, 'he', 'he', ' The ground supplies it, through static friction on his shoes.'), scene: [...floor(), ...Pp.shapes, ...seen(st, [-1.3, 3.4])] };
  } },
  car: { states: ['go', 'brake'], build(rng, s, st) {
    const C = car(0), what = pick(rng, ['car', 'taxi']);
    return { k: what, P: [0, GY + 1.2], prompt: `A ${what} on a straight, level road is <b>${st === 'go' ? 'speeding up' : 'slowing down'}</b>. ${NETQ(`the ${what}`)}`,
      ...straight(st, `the ${what}`, 'it', ' The road supplies it, through static friction on the tires.'), scene: [...floor(), ...C.shapes, ...seen(st, [-1.6, 3.1])] };
  } },
  parked: { states: ['rest'], build(rng) {
    const T = truck(1), load = pick(rng, ['box', 'cooler', 'crate']), P = [-1.3, T.bedTop + 0.8];
    return { k: load, P, prompt: `A ${load} sits on the bed of a <b>parked</b> truck. ${NETQ(`the ${load}`)}`, ...straight('rest', `the ${load}`, 'it'),
      scene: [...floor(), ...T.shapes, rect(-2.2, T.bedTop, -0.4, T.bedTop + 1.6, 'block'), note([-1.3, 3.2], 'parked')] };
  } },
  top: { sym: true, states: ['top'], build(rng) {
    const what = pick(rng, ['key ring', 'coin', 'apple']), y = pick(rng, [2, 2.4]);
    return { k: `${what},${y}`, P: [0, y], want: 270, prompt: `${/^a/.test(what) ? 'An' : 'A'} ${what} is tossed straight up. It is at the <b>very top</b>, at rest for an instant (ignore air resistance). ${NETQ(`the ${what}`)}`,
      ok: 'Down: its velocity is changing from up to down.', why: 'Its velocity is changing, from up to down, so the acceleration and the net force point down. Gravity supplies it.',
      traps: [['zero', 'At rest for an instant is not the same as staying at rest: a moment later it moves down.'], [90, 'That is the way it was moving. Now its velocity is changing downward.']],
      scene: [...floor(), { t: 'line', from: [0, GY], to: [0, y + 0.6], c: 'tiltln' }, ball([0, y]), note([0.9, y + 0.5], 'the top', 'start')] };
  } },
  turn: { sym: true, states: ['coin', 'rider', 'skater'], build(rng, s, st) {
    const a = int(rng, 0, 35) * 10 + 5, sense = pick(rng, [1, -1]), Rr = 3.2, P = dirv(a).map((t) => t * Rr);
    const arc = { t: 'arc', at: [0, 0], r: Rr + 1.1, a0: a + 180 - 22 * sense, a1: a + 180 + 22 * sense, c: 'sense', head: true };
    const T = { coin: ['the coin', 'A coin rides on a turning record player, at a <b>steady speed</b>, without slipping.', 'The turntable supplies it, through static friction.', { t: 'circle', at: [0, 0], r: Rr + 0.75, c: 'road' }],
      rider: ['the passenger', 'A car goes around a flat, circular curve at a <b>steady speed</b>. The dot is a passenger in it.', 'The seat supplies it.', { t: 'circle', at: [0, 0], r: Rr, c: 'path', dash: true }],
      skater: ['the skater', 'A skater glides around a circle on level ice at a <b>steady speed</b>.', 'The ice supplies it, pushing sideways on the blades.', { t: 'circle', at: [0, 0], r: Rr, c: 'path', dash: true }] }[st];
    return { k: `${a},${sense}`, P, want: a + 180, prompt: `Seen from above: ${T[1][0].toLowerCase() + T[1].slice(1)} ${NETQ(T[0])}`, ok: `Toward the center. ${T[2]}`,
      why: `The direction of motion keeps turning toward the center, so the acceleration points to the center, and so does the net force. ${T[2]}`,
      traps: [['zero', 'The speed is steady, but the direction keeps changing, so the velocity is changing.'], [a, 'It can feel like being thrown outward, but the velocity turns inward.'], [a + 90, 'That is along the circle. At a steady speed there is no acceleration that way.'], [a - 90, 'That is along the circle. At a steady speed there is no acceleration that way.']],
      view: [-5.2, -5.2, 5.2, 5.2], scene: [T[3], { t: 'circle', at: [0, 0], r: 0.18, c: 'hand' }, note(add([0, -0.15], dirv(a + 90), 0.95), 'center'), arc, ball(P, 0.36)] };
  } },
};
// every situation and state once per deck; the same situation is never dealt twice in a row
const MOTIONS = Object.entries(LEVEL5).flatMap(([id, C]) => C.states.map((st) => `${id} ${st}`));
const L5 = {
  id: 'motion', title: 'From the motion to the net force',
  intro: `All accelerations are caused by net forces. If you can see the <b>acceleration</b>, you know which way ${VEC.net} points, even when you cannot see what pushes. Speeding up: along the motion. Slowing down: against it. Turning: toward the inside. Constant velocity, or at rest: zero.`,
  gen(rng, ctx = {}) {
    const prev = String(ctx.prevKey || '').split('|')[0], n = ctx.n ?? 0;
    let pickd = dealOne(ctx, 'motion', MOTIONS, n);
    for (let j = 1; pickd.split(' ')[0] === prev; j++) pickd = MOTIONS[(MOTIONS.indexOf(pickd) + 5 * j) % MOTIONS.length];
    const [id, st] = pickd.split(' ');
    const C = LEVEL5[id], one = { [id]: { sym: C.sym, build: (r, s) => { const b = C.build(r, s, st); return { label: LBL.net, zero: ZERO, ...b, k: `${st},${b.k ?? ''}` }; } } };
    return { ...fromCase(one, rng, {}), state: st };
  },
  check: judge,
};

export default { id: 'forces', title: TITLE, levels: [L1, L2, L3, L4, L5] };
