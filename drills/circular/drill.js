// drills/circular/drill.js: Drill 2, "Directions in circular motion". Three levels; each has a question maker (gen)
// and a checker (check). No page code here: the tests run it in Node. Pictures are lists of shapes (engine/scene.js).
import { int, pick, shuffle, rad, angleDiff, norm360 } from '../engine/rand.js';


export const TITLE = 'Streak drill: directions in circular motion';
export const TOL = 10; // degrees either side that still count as right
const R = 4;
const dirv = (a) => [Math.cos(rad(a)), Math.sin(rad(a))];
const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
const SENSE = { 1: 'counterclockwise', [-1]: 'clockwise' };
/** Direction of travel at angle a on a circle turning with sense s (1 counterclockwise, -1 clockwise). */
export const tangent = (a, s) => norm360(a + 90 * s);
export const inward = (a) => norm360(a + 180);

// the curved arrow that shows which way around it goes: on the circle, well away from the object
function senseArrow(at, a, s, r = R + 0.75) {
  const mid = a + 180;
  return { t: 'arc', at, r, a0: mid - 22 * s, a1: mid + 22 * s, c: 'sense', head: true };
}
const slot = (at, aria) => ({ id: 'd', at, maxLen: 3.4, minLen: 1.2, keyLen: 2.6, aria });
const answerArrow = (at, dir, label, len = 2.3) => ({ t: 'arrow', from: at, to: add(at, dirv(dir), len), c: 'ans', label, lpos: 'tip' });
const drawn = (a) => a?.d ?? null;
function judgeDir(a, want) {
  const d = drawn(a);
  if (!d) return { incomplete: 'Draw an arrow first: drag from the dot.' };
  return { right: angleDiff(d.dir, want) <= TOL, off: angleDiff(d.dir, want), dir: d.dir };
}

// ------------------------------------------------------------------ level 1: velocity, acceleration or net force?
const ASK = {
  v: { name: 'velocity', sym: 'v' },
  a: { name: 'acceleration', sym: 'a' },
  F: { name: 'net force', sym: 'F' },
};
const whichWay = (asks) => ({
  id: 'which', title: 'Which way?',
  intro: `An object goes around a circle at a steady speed. Its speed does not change, but its direction does, all the time. The curved arrow shows which way it goes around. Draw arrows from the object; only their direction counts.`,
  gen(rng) {
    const a = int(rng, 0, 359), s = pick(rng, [1, -1]), ask = pick(rng, asks);
    const P = add([0, 0], dirv(a), R);
    return {
      key: `${a}|${s}|${ask}`, a, s, ask, P, want: ask === 'v' ? tangent(a, s) : inward(a),
      prompt: `Seen from above, a puck slides around this circle ${SENSE[s]}, at a steady speed. Draw the direction of its <b>${ASK[ask].name}</b> at the moment shown.`,
      view: [-6.4, -6.4, 6.4, 6.4],
      scene: [
        { t: 'circle', at: [0, 0], r: R, c: 'path', dash: true }, { t: 'circle', at: [0, 0], r: 0.12, c: 'center' },
        { t: 'label', at: [0, -0.7], s: 'center', c: 'mute' }, senseArrow([0, 0], a, s), { t: 'circle', at: P, r: 0.38, c: 'obj' },
      ],
      input: { type: 'arrows', slots: [slot(P, `The ${ASK[ask].name} arrow`)] },
    };
  },
  check(q, a) {
    const j = judgeDir(a, q.want);
    if (j.incomplete) return j;
    const label = `{v:${ASK[q.ask].sym}}`;
    if (j.right) return { right: true, reason: q.ask === 'v' ? `Along the circle, the way it is going.` : `Toward the center.` };
    let why;
    if (q.ask === 'v') {
      why = `The velocity points along the circle (along the tangent, square to the line to the center), the way the puck is going: ${SENSE[q.s]}.`;
      if (angleDiff(j.dir, norm360(q.want + 180)) <= TOL) why = `Right line, wrong way around. ` + why;
    } else {
      why = q.ask === 'a'
        ? `The speed stays the same, but the direction keeps turning toward the center, so the acceleration points straight at the center.`
        : `The net force points the same way as the acceleration (Newton's second law), and that is straight toward the center.`;
      if (angleDiff(j.dir, norm360(q.want + 180)) <= 30) why = `Not outward: nothing pushes the puck outward. ` + why;
      else if (angleDiff(j.dir, tangent(q.a, q.s)) <= 30) why = `That is the direction of the velocity, not the ${ASK[q.ask].name}. ` + why;
    }
    return { right: false, reason: why, reveal: [answerArrow(q.P, q.want, label), { t: 'line', from: q.P, to: [0, 0], c: 'ans', dash: true }] };
  },
});
const L1 = whichWay(['v', 'a', 'F']);

// ------------------------------------------------------------------ level 2: the string breaks
const L2 = {
  id: 'letgo', title: 'Let go',
  intro: `A ball on a string is whirled around in a flat (horizontal) circle above someone's head. The string pulls it toward the center. What happens the moment that pull stops?`,
  gen(rng) {
    const a = int(rng, 0, 359), s = pick(rng, [1, -1]);
    const P = add([0, 0], dirv(a), R), u = dirv(a);
    const cut = add([0, 0], u, R * 0.55);
    return {
      key: `${a}|${s}`, a, s, P, want: tangent(a, s),
      prompt: `Seen from above, the ball goes around ${SENSE[s]}. The string breaks with the ball where it is shown. Draw the direction the ball moves just after.`,
      view: [-6.4, -6.4, 6.4, 6.4],
      scene: [
        { t: 'circle', at: [0, 0], r: R, c: 'path', dash: true },
        { t: 'line', from: [0, 0], to: add(cut, u, -0.2), c: 'string' }, { t: 'line', from: add(cut, u, 0.2), to: P, c: 'string' },
        { t: 'label', at: add(cut, dirv(a + 90), 0.75), s: 'snap!', c: 'mute' },
        { t: 'circle', at: [0, 0], r: 0.22, c: 'hand' }, senseArrow([0, 0], a, s), { t: 'circle', at: P, r: 0.38, c: 'obj' },
      ],
      input: { type: 'arrows', slots: [slot(P, 'The direction the ball moves')] },
    };
  },
  check(q, a) {
    const j = judgeDir(a, q.want);
    if (j.incomplete) return j;
    if (j.right) return { right: true, reason: `It carries on in a straight line along the tangent.` };
    let lead = '';
    if (angleDiff(j.dir, q.a) <= 30) lead = `Not straight outward: nothing pushes the ball outward. `;
    else if (angleDiff(j.dir, norm360(q.want + 180)) <= TOL) lead = `Right line, wrong way around. `;
    else if (angleDiff(j.dir, q.want) <= 45) lead = `Close, but it does not keep curving. `;
    return {
      right: false,
      reason: `${lead}Once the string breaks, nothing pulls the ball toward the center, so it keeps the velocity it had: a straight line along the tangent, the way it was going (${SENSE[q.s]}).`,
      reveal: [{ t: 'line', from: q.P, to: add(q.P, dirv(q.want), 5), c: 'ans', dash: true }, answerArrow(q.P, q.want, '')],
    };
  },
};

// ------------------------------------------------------------------ level 3: what does the pushing?
// Each scenario: a picture, where the object is, which way the net force points, and a "which force" question.
const SCEN = {
  car: {
    what: 'a car going around a flat curve at a steady speed, seen from above',
    ask: 'What force supplies the net force that keeps the car on the curve?',
    right: 'Static friction from the road on the tires',
    wrong: ['The normal force from the road', 'Gravity', 'An outward force from going around the curve'],
    why: `On a flat road the only sideways force is friction between the tires and the road. The tires do not slide sideways, so it is static friction, and it points toward the center of the curve.`,
  },
  string: {
    what: 'a ball on a string going around in a circle on a smooth, level table, seen from above',
    ask: 'What force supplies the net force on the ball?',
    right: 'The tension in the string',
    wrong: ['Gravity', 'The normal force from the table', 'An outward force from going around'],
    why: `Gravity and the table's push are both vertical and cancel. The only sideways force is the string pulling the ball toward the center: the tension.`,
  },
  moon: {
    what: 'the Moon going around the Earth, seen from above',
    ask: 'What force supplies the net force on the Moon?',
    right: 'The gravitational pull of the Earth on the Moon',
    wrong: ['The Moon\'s own motion pushing it forward', 'Nothing: no force is needed to stay in orbit', 'An outward force from going around'],
    why: `In space there is no string and no road: the Earth's gravity pulls the Moon toward the Earth, the center of its circle.`,
  },
  wheel: {
    what: 'a rider at the bottom of a Ferris wheel turning at a steady speed, seen from the side',
    ask: 'At the bottom, the net force on the rider points up, toward the center. Why?',
    right: 'The seat pushes up harder than gravity pulls down',
    wrong: ['Gravity pulls down harder than the seat pushes up', 'The seat pushes up exactly as hard as gravity pulls down', 'Only gravity acts on the rider'],
    why: `At the bottom the center is straight up. For the net force to point up, the seat's push up must be bigger than the pull of gravity down.`,
  },
  hill: {
    what: 'a car driving over the top of a rounded hill at a steady speed, seen from the side',
    ask: 'At the top, the net force on the car points down, toward the center of the curve. Why?',
    right: 'Gravity pulls down harder than the road pushes up',
    wrong: ['The road pushes up harder than gravity pulls down', 'The road pushes up exactly as hard as gravity pulls down', 'Friction from the road'],
    why: `At the top of the hill the center of the curve is below the car. For the net force to point down, gravity's pull down must be bigger than the road's push up.`,
  },
};
export const SCENARIOS = Object.keys(SCEN);
function sceneFor(name, a, s) {
  const base = { view: [-6.4, -6.4, 6.4, 6.4] };
  if (name === 'car') {
    const P = add([0, 0], dirv(a), R), t = dirv(tangent(a, s)), n = dirv(a), hl = 0.75, hw = 0.42;
    const body = [add(add(P, t, hl), n, hw), add(add(P, t, hl), n, -hw), add(add(P, t, -hl), n, -hw), add(add(P, t, -hl), n, hw)];
    const nose = [add(add(P, t, hl), n, hw * 0.6), add(add(P, t, hl + 0.3), n, 0), add(add(P, t, hl), n, -hw * 0.6)];
    return { ...base, P, want: inward(a), scene: [
      { t: 'circle', at: [0, 0], r: R + 0.85, c: 'road' }, { t: 'circle', at: [0, 0], r: R - 0.85, c: 'inside' },
      { t: 'circle', at: [0, 0], r: 0.12, c: 'center' }, { t: 'label', at: [0, -0.7], s: 'center', c: 'mute' },
      senseArrow([0, 0], a, s, R + 1.3), { t: 'poly', pts: body, c: 'car' }, { t: 'poly', pts: nose, c: 'car' }] };
  }
  if (name === 'string') {
    const P = add([0, 0], dirv(a), R);
    return { ...base, P, want: inward(a), scene: [
      { t: 'circle', at: [0, 0], r: R, c: 'path', dash: true }, { t: 'line', from: [0, 0], to: P, c: 'string' },
      { t: 'circle', at: [0, 0], r: 0.22, c: 'hand' }, senseArrow([0, 0], a, s), { t: 'circle', at: P, r: 0.38, c: 'obj' }] };
  }
  if (name === 'moon') {
    const P = add([0, 0], dirv(a), R + 0.5);
    return { ...base, P, want: inward(a), scene: [
      { t: 'circle', at: [0, 0], r: R + 0.5, c: 'path', dash: true }, { t: 'circle', at: [0, 0], r: 1.1, c: 'earth' },
      { t: 'label', at: [0, 0], s: 'Earth', c: 'onfill' }, senseArrow([0, 0], a, s, R + 1.25), { t: 'circle', at: P, r: 0.42, c: 'moon' },
      { t: 'label', at: add(P, dirv(a), 0.95), s: 'Moon', c: 'mute' }] };
  }
  if (name === 'wheel') {
    const P = [0, -R], spokes = [0, 45, 90, 135].map((d) => ({ t: 'line', from: add([0, 0], dirv(d), -R), to: add([0, 0], dirv(d), R), c: 'spoke' }));
    return { view: [-6.4, -6.6, 6.4, 6.2], P, want: 90, scene: [
      { t: 'line', from: [-6.4, -5.2], to: [6.4, -5.2], c: 'ground' }, { t: 'poly', pts: [[0, 0], [-2.4, -5.2], [2.4, -5.2]], c: 'stand' },
      { t: 'circle', at: [0, 0], r: R, c: 'wheel' }, ...spokes, { t: 'circle', at: [0, 0], r: 0.15, c: 'center' },
      senseArrow([0, 0], 270, s, R + 0.6), { t: 'poly', pts: [[-0.5, -R + 0.25], [0.5, -R + 0.25], [0.5, -R - 0.45], [-0.5, -R - 0.45]], c: 'car' },
      { t: 'label', at: [1.45, -R - 0.15], s: 'rider', c: 'mute' }] };
  }
  // hill: the road is part of a big circle whose center is below the car
  const C = [0, -9], Rr = 9, road = [];
  for (let d = 50; d <= 130; d += 5) road.push(add(C, dirv(d), Rr));
  const ground = [...road, [road[road.length - 1][0], -6.4], [road[0][0], -6.4]];
  const P = [0, 0.55], go = s > 0 ? 1 : -1;
  return { view: [-6.4, -4.6, 6.4, 4.6], P, want: 270, scene: [
    { t: 'poly', pts: ground, c: 'hillfill' },
    { t: 'poly', pts: [[-0.95, 0.05], [0.95, 0.05], [0.95, 0.6], [0.5, 0.6], [0.25, 1.05], [-0.55, 1.05], [-0.8, 0.6], [-0.95, 0.6]].map(([x, y]) => [x * go, y]), c: 'car' },
    { t: 'arrow', from: [-1 * go, 2.2], to: [1.2 * go, 2.2], c: 'mute', w: 2, label: 'moving', side: go, off: 0.5 }] };
}
const L3 = {
  id: 'pushing', title: 'What does the pushing?',
  intro: `Going around a circle (or part of one) needs a net force toward the center. That is never a new kind of force: some ordinary force, like friction, tension, gravity or a push from a surface, has to supply it.`,
  gen(rng, ctx) {
    const kind = ctx.n % 2 === 0 ? 'draw' : 'choose';
    const prevName = (ctx.prevKey || '').split('|')[1];
    const name = pick(rng, SCENARIOS.filter((x) => x !== prevName));
    const a = int(rng, 0, 359), s = pick(rng, [1, -1]);
    const pic = sceneFor(name, a, s), sc = SCEN[name];
    const fixed = name === 'wheel' || name === 'hill';
    const key = `${kind}|${name}|${fixed ? 0 : a}|${s}`;
    if (kind === 'draw') {
      return { key, kind, name, a, s, ...pic, prompt: `This is ${sc.what}. Draw the direction of the <b>net force</b> on it at the moment shown.`,
        input: { type: 'arrows', slots: [slot(pic.P, 'The net force arrow')] } };
    }
    const options = shuffle(rng, [sc.right, ...sc.wrong]);
    return { key, kind, name, a, s, ...pic, options, answer: options.indexOf(sc.right), prompt: `This is ${sc.what}. ${sc.ask}`,
      input: { type: 'choice', options } };
  },
  check(q, a) {
    const sc = SCEN[q.name], reveal = [answerArrow(q.P, q.want, `net {v:F}`)];
    if (q.kind === 'draw') {
      const j = judgeDir(a, q.want);
      if (j.incomplete) return j;
      if (j.right) return { right: true, reason: `The net force points toward the center of the circle.` };
      const lead = angleDiff(j.dir, norm360(q.want + 180)) <= 30 ? `Not outward: the net force points toward the center. ` : '';
      return { right: false, reason: `${lead}${sc.why}`, reveal };
    }
    if (a == null || a < 0) return { incomplete: 'Choose one answer first.' };
    if (a === q.answer) return { right: true, reason: `${sc.right}.` };
    return { right: false, reason: `It is: ${sc.right.toLowerCase()}. ${sc.why}`, reveal };
  },
};

/** The first two levels without the net force. Its own id, so its medals are kept apart. */
export const kinematicsOnly = { id: 'circular-kinematics', title: TITLE, levels: [whichWay(['v', 'a']), L2] };
export default { id: 'circular', title: TITLE, levels: [L1, L2, L3] };
