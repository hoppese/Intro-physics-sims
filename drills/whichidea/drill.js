// drills/whichidea/drill.js: "Which idea?", choosing the tool. Three levels of short situations; the student picks the idea
// that answers the question most directly. No calculation anywhere. No page code here: the tests run it in Node.
//
// Each situation is a template: make(rng) -> { v: variant key, text, why }. The idea it needs is fixed per template, so a
// template can never have two right answers; situations where two ideas are equally direct were left out on purpose.
import { int, pick, shuffle } from '../engine/rand.js';

export const TITLE = 'Streak drill: which idea?';
export const IDEAS = {
  F: 'Force (Newton\'s second law)',
  E: 'Energy',
  P: 'Momentum',
  T: 'Torque',
  L: 'Angular momentum',
};
const mass = (rng, lo, hi, step = 1) => int(rng, lo / step, hi / step) * step;

// ------------------------------------------------------------------ force, energy, momentum
export const FORCE = [
  { id: 'push-accel', make(rng) {
    const thing = pick(rng, ['crate', 'refrigerator box', 'sled', 'cart']), m = mass(rng, 20, 80, 5), F = mass(rng, 60, 300, 10);
    return { v: `${thing}${m}${F}`, text: `A ${m} kg ${thing} is pushed across a floor with a steady ${F} N push, and friction on it is known. What is its acceleration?`,
      why: `An acceleration from known forces is Newton's second law: the net force divided by the mass.` };
  } },
  { id: 'hang-tension', make(rng) {
    const thing = pick(rng, ['lamp', 'flower pot', 'sign', 'punching bag']), m = mass(rng, 2, 40);
    return { v: `${thing}${m}`, text: `A ${m} kg ${thing} hangs at rest from a single rope. How hard does the rope pull on it?`,
      why: `It is at rest, so the forces balance (Newton's second law with zero acceleration): the rope pulls up as hard as gravity pulls down.` };
  } },
  { id: 'elevator-scale', make(rng) {
    const m = mass(rng, 50, 95, 5), a = pick(rng, [0.5, 1.2, 1.5, 2]), dir = pick(rng, ['speeding up on its way up', 'slowing down on its way down', 'speeding up on its way down']);
    return { v: `${m}${a}${dir}`, text: `A ${m} kg person stands on a bathroom scale in an elevator that is ${dir} at ${a} m/s². What does the scale read?`,
      why: `The scale reading is a force at one moment, and the acceleration is given: Newton's second law connects them.` };
  } },
  { id: 'ramp-friction', make(rng) {
    const th = int(rng, 12, 35), thing = pick(rng, ['box', 'book', 'phone', 'brick']);
    return { v: `${thing}${th}`, text: `A ${thing} sits at rest on a board tilted ${th}°. How large is the friction force holding it there?`,
      why: `Nothing moves, so the forces on it balance: Newton's second law with zero acceleration.` };
  } },
  { id: 'pulley-accel', make(rng) {
    const m1 = mass(rng, 1, 6), m2 = mass(rng, 1, 4), what = pick(rng, ['cart', 'block']);
    return { v: `${m1}${m2}${what}`, text: `A ${m1} kg ${what} on a smooth, level table is tied by a string over a pulley to a ${m2} kg weight hanging off the edge. What is the ${what}'s acceleration?`,
      why: `An acceleration, with the forces known: Newton's second law for each object.` };
  } },
  { id: 'rope-angle', make(rng) {
    const al = int(rng, 20, 45), F = mass(rng, 40, 120, 10);
    return { v: `${al}${F}`, text: `A child pulls a sled with a rope at ${al}° above horizontal with a ${F} N pull. How hard does the snow push up on the sled (the normal force) while it is being pulled?`,
      why: `A force at one moment, from the other forces: Newton's second law (the vertical forces balance).` };
  } },
  { id: 'braking-force', make(rng) {
    const m = mass(rng, 900, 2000, 100), a = pick(rng, [3, 4.5, 5, 6]);
    return { v: `${m}${a}`, text: `A ${m} kg car brakes, slowing down at ${a} m/s². How large a friction force does the road put on the car?`,
      why: `Mass and acceleration are given, and you want the force that causes it: Newton's second law.` };
  } },
];
export const ENERGY = [
  { id: 'ramp-speed', make(rng) {
    const who = pick(rng, ['skateboarder', 'cyclist coasting', 'child on a sled']), h = int(rng, 2, 9);
    return { v: `${who}${h}`, text: `A ${who} starts from rest at the top of a curved, smooth hill ${h} m high. How fast is the ${who.split(' ')[0]} going at the bottom?`,
      why: `A speed at one place from a height at another, and the curvy path does not matter: energy (stored energy becomes motion energy).` };
  } },
  { id: 'coaster-height', make(rng) {
    const v = int(rng, 8, 20);
    return { v: `${v}`, text: `A roller-coaster car rolls along a frictionless, twisting track at ${v} m/s at its lowest point. How high can it coast?`,
      why: `A height from a speed, and the twisting path does not matter: energy.` };
  } },
  { id: 'cliff-throw', make(rng) {
    const v = int(rng, 5, 15), h = int(rng, 10, 40), dir = pick(rng, ['at an angle upward', 'straight out sideways', 'at an angle downward']);
    return { v: `${v}${h}${dir}`, text: `A stone is thrown at ${v} m/s ${dir} from the top of a ${h} m cliff (ignore air resistance). How fast is it going when it reaches the water below?`,
      why: `Speed at the bottom from speed and height at the top, whatever the direction it was thrown: energy.` };
  } },
  { id: 'spring-launch', make(rng) {
    const x = int(rng, 4, 15), thing = pick(rng, ['toy car', 'block', 'pinball']);
    return { v: `${x}${thing}`, text: `A spring squeezed by ${x} cm launches a ${thing} along a smooth, level track. How fast is the ${thing} moving when it leaves the spring?`,
      why: `The spring's stored energy becomes motion energy; how the push varies along the way does not matter: energy.` };
  } },
  { id: 'pendulum-speed', make(rng) {
    const who = pick(rng, ['a pendulum bob', 'a child on a swing', 'a wrecking ball']), h = who === 'a wrecking ball' ? `${pick(rng, [1.5, 2, 3])} m` : `${pick(rng, [10, 15, 20, 30, 40])} cm`;
    return { v: `${h}${who}`, text: `${who[0].toUpperCase() + who.slice(1)} is let go from ${h} above its lowest point. How fast is it moving at the bottom?`,
      why: `A speed at one point from a height at another, along a curved path: energy.` };
  } },
  { id: 'slide-speed', make(rng) {
    const h = int(rng, 3, 12), shape = pick(rng, ['curvy', 'spiral', 'steep then gentle']);
    return { v: `${h}${shape}`, text: `A child goes down a ${shape} water slide (friction is small enough to ignore) that drops ${h} m. How fast is she going at the bottom?`,
      why: `Height at the top to speed at the bottom, and the shape of the slide does not matter: energy.` };
  } },
];
export const MOMENTUM = [
  { id: 'skaters-push', make(rng) {
    const m1 = mass(rng, 40, 60, 5), m2 = mass(rng, 65, 95, 5), v1 = pick(rng, [1.5, 2, 2.5, 3]);
    return { v: `${m1}${m2}${v1}`, text: `Two skaters, ${m1} kg and ${m2} kg, stand together at rest on ice and push each other apart. The lighter one moves off at ${v1} m/s. How fast does the other one move?`,
      why: `A short push between the two with nothing outside involved: the total momentum stays zero.` };
  } },
  { id: 'carts-stick', make(rng) {
    const v = pick(rng, [0.6, 0.8, 1.2, 1.5]), what = pick(rng, ['lab cart', 'railroad car', 'bumper car']);
    return { v: `${v}${what}`, text: `A ${what} moving at ${v} m/s runs into an identical ${what} at rest, and they couple together. How fast do they move just after?`,
      why: `A collision whose forces you cannot know: momentum is shared, and the total stays the same.` };
  } },
  { id: 'cannon-recoil', make(rng) {
    const what = pick(rng, ['compressed-air launcher on wheels', 'capsule launcher on rails', 'probe launcher on a cart']), v = int(rng, 50, 400);
    return { v: `${what}${v}`, text: `A ${what} at rest launches a small test capsule forward at ${v} m/s. How fast does the launcher move backward (recoil)?`,
      why: `An explosion: the forces are huge and brief, but the total momentum stays zero.` };
  } },
  { id: 'catch-ice', make(rng) {
    const thing = pick(rng, ['medicine ball', 'heavy backpack', 'sack of flour']), m = int(rng, 3, 9);
    return { v: `${thing}${m}`, text: `A person standing still on smooth ice catches a ${m} kg ${thing} thrown to her. How fast does she slide just after the catch?`,
      why: `A catch is a short, sharp interaction: momentum before equals momentum after.` };
  } },
  { id: 'firework', make(rng) {
    const what = pick(rng, ['firework', 'firecracker', 'model rocket stage']), n = pick(rng, ['two', 'two unequal']);
    return { v: `${what}${n}`, text: `A ${what} at rest explodes into ${n} pieces. One flies off to the east at a known speed. Which way, and how fast, does the other piece go?`,
      why: `An explosion: you cannot know the forces, but the total momentum stays zero.` };
  } },
  { id: 'bullet-block', make(rng) {
    const v = int(rng, 200, 500), thing = pick(rng, ['wooden block', 'sandbag', 'clay brick']);
    return { v: `${v}${thing}`, text: `In a lab test, a small steel ball going ${v} m/s lodges in a ${thing} resting on a smooth table. How fast does the ${thing.split(' ').pop()} move just after?`,
      why: `A short, violent collision: momentum is the same just before and just after.` };
  } },
  { id: 'astronaut-throw', make(rng) {
    const thing = pick(rng, ['wrench', 'camera', 'oxygen tank']), m = int(rng, 1, 8);
    return { v: `${thing}${m}`, text: `An astronaut floating at rest in space throws a ${m} kg ${thing} away from her ship. How fast does she drift back toward the ship?`,
      why: `A throw with nothing else involved: the total momentum stays zero.` };
  } },
  { id: 'cars-tangle', make(rng) {
    const a = pick(rng, ['north', 'east']), b = a === 'north' ? 'east' : 'south';
    return { v: `${a}`, text: `Two cars, one heading ${a} and one heading ${b}, collide at an icy intersection and lock together. In which direction do they slide just after?`,
      why: `A collision with unknown forces: the total momentum, direction included, is the same just before and just after.` };
  } },
];
// ------------------------------------------------------------------ torque and angular momentum
export const TORQUE = [
  { id: 'wrench', make(rng) {
    const L = int(rng, 15, 40), tq = int(rng, 30, 120);
    return { v: `${L}${tq}`, text: `A stuck bolt needs a twist of ${tq} N·m to start turning. How hard must you push on the end of a ${L} cm wrench?`,
      why: `Getting something to start turning is about torque: force times the distance from the pivot.` };
  } },
  { id: 'seesaw', make(rng) {
    const m1 = mass(rng, 20, 35), m2 = mass(rng, 36, 60), d = pick(rng, [1, 1.2, 1.5, 2]);
    return { v: `${m1}${m2}${d}`, text: `A ${m1} kg child sits ${d} m from the middle of a seesaw. Where must a ${m2} kg child sit to balance it?`,
      why: `Balancing something that could turn: the torques on the two sides must match.` };
  } },
  { id: 'plank-tip', make(rng) {
    const out = pick(rng, [0.5, 1, 1.5]), who = pick(rng, ['cat', 'painter', 'child']);
    return { v: `${out}${who}`, text: `A plank sticks out ${out} m past the edge of a roof. How far out can a ${who} walk on it before it tips?`,
      why: `Tipping is turning about the edge: compare the torques on the two sides of it.` };
  } },
  { id: 'biceps', make(rng) {
    const m = int(rng, 2, 9), thing = pick(rng, ['dumbbell', 'bag of groceries', 'bowling ball']);
    return { v: `${m}${thing}`, text: `You hold a ${m} kg ${thing} in your hand with your forearm level. The biceps attaches about 4 cm from the elbow. How hard must the biceps pull?`,
      why: `The forearm turns about the elbow, and it must not turn: the torques balance.` };
  } },
  { id: 'door', make(rng) {
    const d = pick(rng, [10, 20, 25]), W = pick(rng, [80, 90]);
    return { v: `${d}${W}`, text: `A ${W} cm wide door is pushed ${d} cm from its hinges instead of at the handle. How much harder must you push to swing it open just as quickly?`,
      why: `Starting something turning depends on torque, and pushing closer to the hinges means a shorter lever arm.` };
  } },
  { id: 'wheelbarrow', make(rng) {
    const m = mass(rng, 40, 120, 10), what = pick(rng, ['bricks', 'soil', 'firewood']);
    return { v: `${m}${what}`, text: `A wheelbarrow holds ${m} kg of ${what}, sitting closer to the wheel than to the handles. How hard must you lift on the handles to hold them up?`,
      why: `The wheelbarrow could turn about the wheel's axle: balance the torques about it.` };
  } },
  { id: 'crane', make(rng) {
    const m = mass(rng, 200, 900, 50);
    return { v: `${m}`, text: `A small crane lifts a ${m} kg load at the end of its long arm. How heavy a counterweight must it carry so it does not tip over?`,
      why: `Not tipping means not turning about the edge of its base: the torques must balance.` };
  } },
  { id: 'sign-beam', make(rng) {
    const m = mass(rng, 10, 40, 5), a = int(rng, 25, 50);
    return { v: `${m}${a}`, text: `A ${m} kg shop sign hangs from the end of a level beam hinged to a wall and held up by a cable at ${a}°. How hard does the cable pull?`,
      why: `The beam could swing about its hinge: balancing the torques about the hinge gives the cable's pull directly.` };
  } },
];
export const ANGMOM = [
  { id: 'skater', make(rng) {
    const r = pick(rng, [1, 1.5, 2, 2.5]);
    return { v: `${r}`, text: `A figure skater spins at ${r} turns per second with her arms out, then pulls them in tight. How fast does she spin now?`,
      why: `Spinning and changing shape, with nothing twisting her from outside: angular momentum stays the same.` };
  } },
  { id: 'diver', make(rng) {
    const how = pick(rng, ['tucks into a tight ball', 'pulls her knees to her chest', 'goes from straight to a tight pike']);
    return { v: how, text: `A diver leaves the board slowly turning, then ${how}. How fast does she turn now?`,
      why: `In the air nothing twists her from outside, so changing shape changes her spin rate: angular momentum.` };
  } },
  { id: 'star', make(rng) {
    const what = pick(rng, ['a neutron star', 'a white dwarf']), d = pick(rng, [25, 30]);
    return { v: what + d, text: `A star that turns once every ${d} days collapses into ${what} a few kilometers across. How fast does it spin now?`,
      why: `A spinning object shrinking with nothing twisting it: angular momentum stays the same, so it spins much faster.` };
  } },
  { id: 'stool', make(rng) {
    const m = int(rng, 2, 6);
    return { v: `${m}`, text: `A student sits on a freely turning stool, spinning slowly while holding a ${m} kg dumbbell in each outstretched hand. She pulls the dumbbells in to her chest. How fast does she turn now?`,
      why: `Spinning and changing shape on a free stool: angular momentum stays the same.` };
  } },
  { id: 'merry', make(rng) {
    const who = pick(rng, ['child', 'teenager', 'parent']);
    return { v: who, text: `A playground merry-go-round spins freely. A ${who} standing at the rim walks in to the middle. How fast does it turn now?`,
      why: `The spinning system changes shape with nothing twisting it from outside: angular momentum stays the same.` };
  } },
  { id: 'clay-turntable', make(rng) {
    const what = pick(rng, ['lump of clay', 'bean bag', 'small sandbag']);
    return { v: what, text: `A ${what} is dropped straight down onto the edge of a turntable that is spinning freely, and it sticks. How fast does the turntable spin now?`,
      why: `A short "collision" while spinning, with no twist from outside: angular momentum before equals angular momentum after.` };
  } },
];

const BANKS = { F: FORCE, E: ENERGY, P: MOMENTUM, T: TORQUE, L: ANGMOM };
const all = (ids) => ids.flatMap((k) => BANKS[k].map((t) => ({ ...t, ans: k })));
export const LEVEL1 = all(['F', 'E', 'P']);
export const LEVEL2_NEW = all(['T', 'L']);
export const LEVEL2 = [...LEVEL2_NEW, ...LEVEL1];

// The classic mix-ups, by [right idea][picked idea]: each gets its own first sentence.
export const MIXUP = {
  P: { E: `Not energy: in a collision, explosion or catch some motion energy becomes heat, sound or bent metal (or comes from stored chemical energy), so you cannot balance it.`,
    F: `Not force: the forces during the impact are huge, brief and unknown, so Newton's second law cannot be used directly.` },
  E: { F: `Not force: with forces you would have to follow the whole path, where the force or the direction of motion keeps changing; energy only needs the start and the end.`,
    P: `Not momentum: gravity (or the spring) keeps pushing the whole time, so momentum does not stay the same.` },
  F: { E: `Not energy: energy links speeds and heights at two places, but it does not give an acceleration or a force at one moment.`,
    P: `Not momentum: there is no sudden collision or explosion here.` },
  T: { F: `Not force alone: whether something turns or tips depends on where the forces act, which is torque.`,
    L: `Not angular momentum: nothing is spinning freely here; the question is about the twist needed to turn something or keep it from turning.` },
  L: { E: `Not energy: spinning energy is not kept when the shape changes (muscles do work, or the stuck object loses some), so energy does not give the new spin rate.`,
    T: `Not torque: nothing outside twists it, and that is exactly why its angular momentum stays the same.` },
};

/** A situation split into its setup and its question (the last sentence): ['A crate ... known.', 'What is its acceleration?']. */
export function splitQuestion(text) {
  const m = String(text).match(/^(.*[.!?)])\s+([A-Z][^]*\?)$/s);
  return m ? [m[1], m[2]] : ['', text];
}

function choiceLevel(bank, ids, opts) {
  return {
    ...opts,
    gen(rng, ctx) {
      const prevId = (ctx.prevKey || '').split('|')[0];
      const pool = opts.favor ? (rng() < opts.favor ? opts.favorBank : bank) : bank;
      const t = pick(rng, pool.filter((x) => x.id !== prevId));
      const s = t.make(rng);
      const base = { tid: t.id, idea: t.ans, ids, text: s.text, why: s.why, answer: ids.indexOf(t.ans) };
      if (ctx.n % 2 === 0) {
        // tap the idea (engine/pick.js, Seth 2026-12-19: dragging the question card into a box was unintuitive): the
        // setup, then the question itself set apart, then the ideas as big rows to tap, one of them chosen, then Check
        const [setup, ask] = splitQuestion(s.text);
        return { ...base, key: `${t.id}|${s.v}|tap`, kind: 'tap', prompt: `${setup}<span class="wq">${ask}</span><b>Tap the idea that answers it most directly.</b>`,
          input: { type: 'pick', rows: true, label: 'The ideas', answer: t.ans,
            html: ids.map((k) => `<div class="part" data-part="${k}">${IDEAS[k]}</div>`).join(''),
            parts: ids.map((k, j) => ({ id: k, aria: `idea ${j + 1} of ${ids.length}: ${IDEAS[k].replace(/[()]/g, '')}` })),
            hint: 'Tap an idea, then Check. Keyboard: Tab to the ideas, Up and Down to move, Space to choose; Enter checks.' } };
      }
      return { ...base, key: `${t.id}|${s.v}`, kind: 'pick', prompt: `${s.text}<br><b>Which idea answers this most directly?</b>`,
        input: { type: 'choice', options: ids.map((k) => IDEAS[k]) } };
    },
    check(q, a) {
      if (q.kind === 'tap') a = a == null ? null : q.ids.indexOf(a);   // (pick gives the idea's letter)
      if (a == null || a < 0) return { incomplete: q.kind === 'tap' ? 'Tap one of the ideas first.' : 'Choose one idea first.' };
      if (a === q.answer) return { right: true, reason: q.why };
      const picked = q.ids[a], lead = MIXUP[q.idea]?.[picked] || '';
      return { right: false, reason: `${lead ? lead + ' ' : ''}Use <b>${IDEAS[q.idea].toLowerCase().replace("newton's", "Newton's")}</b>. ${q.why}`, mixup: lead || null };
    },
  };
}

const L1 = choiceLevel(LEVEL1, ['F', 'E', 'P'], {
  id: 'fep', title: 'Force, energy or momentum?',
  intro: `<b>Force</b> (Newton's second law): you need an acceleration, or a force at one moment, or things are balanced. <b>Energy</b>: you want a speed or a height at one place, given another, and the path and the time do not matter. <b>Momentum</b>: a short, violent interaction (a collision, explosion or catch) whose forces you cannot know. Nothing to calculate: just pick the idea.`,
});
const L2 = choiceLevel(LEVEL2, ['F', 'E', 'P', 'T', 'L'], {
  id: 'turning', title: 'Add torque and angular momentum',
  intro: `Two more. <b>Torque</b>: something starts or stops turning, or must not turn or tip (a wrench, a seesaw, a ladder); where the force acts matters. <b>Angular momentum</b>: something spinning changes shape with nothing twisting it from outside (a skater pulling in her arms, a diver tucking, a collapsing star). The first three ideas still come up too.`,
  favor: 2 / 3, favorBank: LEVEL2_NEW,
});

// ------------------------------------------------------------------ level 3: two ideas, in order
const SHORT = { F: 'Force', E: 'Energy', P: 'Momentum' };
export const ORDERS = { PE: ['P', 'E'], EP: ['E', 'P'], EF: ['E', 'F'], FE: ['F', 'E'], PF: ['P', 'F'], FP: ['F', 'P'] };
const orderText = (o) => { const [a, b] = ORDERS[o]; return `${IDEAS[a].replace(/ \(.*\)/, '')}, then ${IDEAS[b].replace(/ \(.*\)/, '').toLowerCase()}`; };
export const TWOSTEP = [
  { id: 'ballistic', ans: 'PE', make(rng) {
    const thing = pick(rng, ['wooden block', 'sandbag']), what = pick(rng, ['small steel ball', 'dart']);
    return { v: thing + what, text: `A ${what} lodges in a ${thing} hanging from strings, and the ${thing.split(' ').pop()} swings up. How high does it swing?`,
      steps: [`the ${what} lodges in the ${thing.split(' ').pop()}`, `the ${thing.split(' ').pop()} swings up`],
      why: `First the short collision (momentum gives the speed just after), then the swing up (energy turns that speed into height).` };
  } },
  { id: 'ramp-stick', ans: 'EP', make(rng) {
    const h = pick(rng, [0.5, 0.8, 1.2, 2]);
    return { v: `${h}`, text: `A block slides from rest down a smooth ramp ${h} m high, then runs into an identical block at the bottom and sticks to it. How fast do they move together?`,
      steps: ['the block slides down the ramp', 'it hits the other block and sticks'],
      why: `First the slide down (energy gives the speed at the bottom), then the sticky collision (momentum gives the shared speed).` };
  } },
  { id: 'pendulum-hit', ans: 'EP', make(rng) {
    const ball = pick(rng, ['steel ball', 'clay ball', 'putty ball']), target = pick(rng, ['cart', 'toy truck']);
    return { v: ball + target, text: `A ${ball} on a string is let go from a height, swings down and sticks to a ${target} at the lowest point. How fast does the ${target.split(' ').pop()} move just after?`,
      steps: [`the ${ball} swings down`, `it sticks to the ${target.split(' ').pop()}`],
      why: `First the swing down (energy gives the speed at the bottom), then the sticky collision (momentum).` };
  } },
  { id: 'stick-hill', ans: 'PE', make(rng) {
    const what = pick(rng, ['two carts', 'two bumper cars', 'two railroad cars']);
    return { v: what, text: `${what[0].toUpperCase() + what.slice(1)} collide and stick together, then roll up a smooth hill. How high do they get?`,
      steps: ['they collide and stick', 'they roll up the hill'],
      why: `First the collision (momentum gives the speed just after), then the roll up the hill (energy turns speed into height).` };
  } },
  { id: 'catch-ramp', ans: 'PE', make(rng) {
    const who = pick(rng, ['skateboarder', 'skater on ice']), thing = pick(rng, ['medicine ball', 'heavy bag']);
    return { v: who + thing, text: `A ${who} at rest catches a ${thing}, then rolls up a smooth ramp. How high up the ramp does she get?`,
      steps: [`she catches the ${thing}`, 'she rolls up the ramp'],
      why: `First the catch (momentum gives her speed just after), then the ramp (energy turns that speed into height).` };
  } },
  { id: 'spring-stick', ans: 'EP', make(rng) {
    const x = pick(rng, [3, 5, 8]);
    return { v: `${x}`, text: `A spring squeezed ${x} cm launches a cart along a smooth track; the cart then runs into a second cart and they lock together. How fast do they move together?`,
      steps: ['the spring launches the cart', 'the two carts lock together'],
      why: `First the spring (energy gives the launch speed), then the collision (momentum gives the shared speed).` };
  } },
  { id: 'loop', ans: 'EF', make(rng) {
    const h = pick(rng, [20, 30, 40]);
    return { v: `${h}`, text: `A roller-coaster car rolls from rest down a smooth ${h} m hill and then around a vertical loop. How hard does the track push on the car at the top of the loop?`,
      steps: ['the car rolls down the hill and up the loop', 'the car is at the top of the loop'],
      why: `First the hill and loop (energy gives the speed at the top), then that one moment (Newton's second law gives the force for moving in a circle).` };
  } },
  { id: 'pendulum-tension', ans: 'EF', make(rng) {
    const ang = pick(rng, [30, 45, 60]), who = pick(rng, ['A ball on a string', 'A child on a swing']);
    return { v: who + ang, text: `${who} is let go from ${ang}° out to the side. How hard does the ${who.includes('swing') ? 'chain' : 'string'} pull at the lowest point?`,
      steps: [`the ${who.includes('swing') ? 'child' : 'ball'} swings down`, 'the lowest point of the swing'],
      why: `First the swing down (energy gives the speed at the bottom), then that moment (Newton's second law gives the pull needed to move in a circle).` };
  } },
  { id: 'tarzan', ans: 'EP', make(rng) {
    const who = pick(rng, ['stunt performer', 'acrobat']);
    return { v: who, text: `A ${who} swings down on a rope from a high ledge and grabs a partner standing on a platform at the bottom. How fast do the two move just after the grab?`,
      steps: [`the ${who} swings down`, 'the grab'],
      why: `First the swing down (energy gives the speed at the bottom), then the grab, a catch (momentum gives the shared speed).` };
  } },
  { id: 'pile-driver', ans: 'EP', make(rng) {
    const h = pick(rng, [2, 3, 5]);
    return { v: `${h}`, text: `A heavy hammer falls ${h} m onto a fence post and they move together into the ground. How fast do they move just after the hit?`,
      steps: ['the hammer falls', 'the hammer hits the post'],
      why: `First the fall (energy gives the speed just before), then the hit (momentum gives the shared speed).` };
  } },
  { id: 'bullet-spring', ans: 'PE', make(rng) {
    const what = pick(rng, ['small steel ball', 'clay ball']);
    return { v: what, text: `A ${what} lodges in a block resting on a smooth table and attached to a spring. How far does the spring squeeze?`,
      steps: [`the ${what} lodges in the block`, 'the block squeezes the spring'],
      why: `First the collision (momentum gives the speed just after), then the squeeze (energy turns motion energy into spring energy).` };
  } },
  { id: 'hilltop', ans: 'EF', make(rng) {
    const h = pick(rng, [5, 8, 12]);
    return { v: `${h}`, text: `A cart rolls from rest down a smooth track and then over a rounded hump ${h} m lower than where it started. How hard does the track push on the cart at the top of the hump?`,
      steps: ['the cart rolls down the track', 'the cart is at the top of the hump'],
      why: `First the track (energy gives the speed at the hump), then that one moment (Newton's second law for moving along a curve).` };
  } },
  { id: 'push-apart-ramp', ans: 'PE', make(rng) {
    const who = pick(rng, ['two skaters', 'two carts with a spring between them']);
    return { v: who, text: `${who[0].toUpperCase() + who.slice(1)} at rest push apart; the lighter one then rolls up a smooth ramp. How high does it get?`,
      steps: ['they push apart', 'the lighter one rolls up the ramp'],
      why: `First the push apart (momentum gives each speed), then the ramp (energy turns that speed into height).` };
  } },
  { id: 'dip-force', ans: 'EF', make(rng) {
    const h = pick(rng, [4, 6, 10]);
    return { v: `${h}`, text: `A rider goes down a smooth water slide ${h} m high that ends in a curved dip. How hard does the slide push on her at the bottom of the dip?`,
      steps: ['she goes down the slide', 'she is at the bottom of the dip'],
      why: `First the slide (energy gives the speed at the dip), then that moment (Newton's second law for moving along a curve).` };
  } },
];
const L3 = {
  id: 'order', title: 'Two steps: which order?',
  intro: `Some problems need two ideas, one after the other. Take the events in the order they happen and pick the idea for each: a collision or catch is <b>momentum</b>; a slide, swing or climb is <b>energy</b>; a force at one moment is <b>Newton's second law</b>.`,
  gen(rng, ctx) {
    const prevId = (ctx.prevKey || '').split('|')[0];
    const t = pick(rng, TWOSTEP.filter((x) => x.id !== prevId)), s = t.make(rng);
    if (ctx.n % 2 === 0) {
      // drag an idea onto each of the two steps, in the order they happen
      return { key: `${t.id}|${s.v}|sort`, kind: 'sort', tid: t.id, ans: t.ans, text: s.text, why: s.why,
        prompt: `${s.text}<br><b>Drag the idea for each step into its box.</b>`,
        input: { type: 'sort', layout: 'steps', tray: 'Ideas', cards: ['F', 'E', 'P'].map((k) => ({ id: k, html: SHORT[k], short: SHORT[k] })),
          targets: [{ id: 's1', html: `<b>First:</b> ${s.steps[0]}` }, { id: 's2', html: `<b>Then:</b> ${s.steps[1]}` }],
          solution: { s1: t.ans[0], s2: t.ans[1] } } };
    }
    const rev = t.ans[1] + t.ans[0], others = shuffle(rng, Object.keys(ORDERS).filter((o) => o !== t.ans && o !== rev)).slice(0, 2);
    const order = shuffle(rng, [t.ans, rev, ...others]);
    return { key: `${t.id}|${s.v}|${order.join('')}`, kind: 'pick', tid: t.id, ans: t.ans, order, text: s.text, why: s.why,
      prompt: `${s.text}<br><b>Which two ideas, in which order?</b>`, answer: order.indexOf(t.ans), input: { type: 'choice', options: order.map(orderText) } };
  },
  check(q, a) {
    if (q.kind === 'sort') {
      if (!a || !a.s1 || !a.s2) return { incomplete: 'Drag an idea into each step first.' };
      if (a.s1 === q.ans[0] && a.s2 === q.ans[1]) return { right: true, reason: q.why };
      const reversed = a.s1 === q.ans[1] && a.s2 === q.ans[0];
      return { right: false, reason: `${reversed ? 'Right ideas, wrong order: take the events in the order they happen. ' : ''}${q.why}`, mixup: reversed ? 'reversed' : null };
    }
    if (a == null || a < 0) return { incomplete: 'Choose one order first.' };
    if (a === q.answer) return { right: true, reason: q.why };
    const picked = q.order[a], reversed = picked === q.ans[1] + q.ans[0];
    const lead = reversed ? `Right ideas, wrong order: take the events in the order they happen.` : '';
    return { right: false, reason: `${lead ? lead + ' ' : ''}${q.why}`, mixup: reversed ? 'reversed' : null };
  },
};

export default { id: 'whichidea', title: TITLE, levels: [L1, L2, L3] };
