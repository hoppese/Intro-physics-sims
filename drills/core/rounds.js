// drills/core/rounds.js: the core-skill rounds (Seth, 2026-12-16; the plan is schedule/core-skills/build.py). Each round
// is a required, graded streak round inside one Bridge, made from levels of the existing games (nothing is copied).
//
//   id       skill + Bridge number: 'vec-7' is the vectors round on Bridge 7 (done after class 7). Address: core/?round=vec-7
//   kind     'first': the listed levels, each its own level, as the games already work
//            'return': ONE mixed level that deals its questions from all of `from` (5 in a row is gold); or, with
//            `levels` in place of `from`, those levels, as in a first round (fbd-14); a level may itself be a mix of
//            sources: { id, title, intro, mix: [sources] }. Worth half of a first round either way.
//   levels   (first) / from (return): sources, each 'game.level' or { src: 'game.level', where(q), note }
//            where: keep only questions it accepts (the source's own question maker is asked again until one fits)
//   prefer   how often each way of writing a vector comes up in the vector games (engine/vform.js): { hat: 2 } deals
//            the x̂, ŷ form twice as often as each other form wherever that still never gives the same form twice in a row
//   built    false: defined but not playable yet (the page says what it waits for)
//   required (first-time rounds) how many of the levels, from the first, earn the streak's points. Normally left out:
//            the rule below sets it. Finishing the required levels earns the streak's FULL share, exactly as all its
//            levels did before (Seth, 2026-12-19); the levels after them are EXTRA CREDIT.
// The levels rule (Seth, 2026-12-19, extraCount below): 3 levels or fewer: all required; 4 levels: 3 required + 1 extra
// credit; 5: 3 + 2; 6: 4 + 2 (and so on: never more than 2 levels of extra credit). Return rounds (one level) have none.
// Extra-credit levels are not played inside the Bridge: they are a small activity of their own in Moodle ("Extra
// credit: Bridge 5 streak, levels 5 and 6", core/round.js part 'extra'), opened from the schedule's Bridge panel, with
// its own grade item (moodle/README.md). Inside the Bridge the streak shows only its required levels (part 'bridge').
// The games: components, vecmag, vecadd, vecunit, motiongraphs, forces, circular, torque, units, proportions, rearrange, separation (core/round.js).

const unitIs = (u) => Object.assign((q) => (q.unit ?? q.K?.unit) === u, { note: u === 'm/s' ? 'velocities only' : u === 'N' ? 'forces only' : `in ${u} only` });
// Bridges 5 and 6 come before class 11, where forces are taught: lengths and velocities only.
const noForces = Object.assign((q) => !/\bforces?\b/i.test(q.prompt) && !/\|N(\||$)/.test(q.key) && (q.unit ?? q.u) !== 'N' && !/\bN\b/.test(JSON.stringify(q.given ?? '')), { note: 'no forces yet' });
const idIn = (...ids) => (q) => ids.some((x) => (x.endsWith('*') ? String(q.id).startsWith(x.slice(0, -1)) : q.id === x));
const kindIs = (...ks) => (q) => ks.includes(q.kind);
// rearrange/: the motion equations (kinematics) or the energy equations only
const topicIs = (t) => Object.assign((q) => q.topic === t, { note: t === 'kin' ? 'motion equations only' : 'energy equations only' });

export const SKILLS = {
  vec: { name: 'Vectors', color: '#2f5d8a' },
  gra: { name: 'Reading graphs', color: '#3f7a55' },
  fbd: { name: 'Free-body diagrams', color: '#a23b2f' },
  alg: { name: 'Algebra and units', color: '#8a6410' },
};

/** How many of a first-time round's n levels are extra credit (Seth, 2026-12-19): none up to 3 levels, then 1 for 4,
 *  2 for 5, 2 for 6 (at most 2). */
export const extraCount = (n) => (n <= 3 ? 0 : Math.min(2, n - 3));

export const ROUNDS = [
  // ------------------------------------------------------------------ vectors
  { id: 'vec-5', kind: 'first', title: 'Components, magnitude and direction',
    asks: 'Read and draw components; magnitude and direction from components; components from magnitude and angle',
    levels: ['vecmag.read', 'vecmag.draw', 'vecmag.mag', 'vecmag.dir', 'vecmag.back', 'vecmag.vecnum'].map((src) => ({ src, where: noForces })) },
  { id: 'vec-6', kind: 'first', title: 'Unit vectors',
    asks: 'Unit vectors: which has magnitude 1, building and calculating one, magnitude times unit vector; adding by components',
    levels: ['vecunit.which', 'vecunit.build', 'vecunit.calc', 'vecunit.times', 'vecadd.bycomp'].map((src) => ({ src, where: noForces })) },
  { id: 'vec-7', kind: 'return', title: 'Components of a velocity, with signs',
    asks: 'Components of a launch velocity, with signs',
    intro: 'A launch velocity splits into a sideways part and an up-or-down part. Every question here is about their components: which way each piece points, sine or cosine, and the sign.',
    from: ['components.draw', 'components.trig', { src: 'components.numbers', where: unitIs('m/s') }, { src: 'vecmag.back', where: unitIs('m/s') }] },
  // (not ramps: tilted axes are first taught on Bridge 14, and vec-22 deals them; audit of 2026-12-22)
  { id: 'vec-13', kind: 'return', title: 'Components of a force, with signs',
    asks: 'Components of a force, with signs: which way each piece points, sine or cosine, and the numbers',
    intro: 'A force splits into two pieces just as a velocity does: which way does each point, sine or cosine, and what sign does its component have? The unit vector along a force says which way it points.',
    from: ['components.draw', 'components.trig', { src: 'components.numbers', where: unitIs('N') }, { src: 'vecmag.back', where: unitIs('N') }, 'vecunit.calc'] },
  { id: 'vec-22', kind: 'return', title: 'Components of a force, ramps included',
    asks: 'Components of a force, tilted axes on a ramp included (ready for work)',
    intro: 'Work needs the part of a force along the motion. Here: the part of the weight along a ramp, sine or cosine, and the components of forces with their signs.',
    from: ['components.ramp', 'components.trig', { src: 'components.numbers', where: unitIs('N') }, { src: 'vecmag.back', where: unitIs('N') }] },
  { id: 'vec-28', kind: 'return', title: 'Vectors in unit-vector notation', prefer: { hat: 2 },
    asks: 'Momentum as a vector: components before two-dimensional collisions',
    intro: `Before two-dimensional collisions: vectors come in every form here, most often in unit-vector notation, <span class="v">A</span> = <i>A</i><sub><i>x</i></sub> <span class="hv lo">x</span> + <i>A</i><sub><i>y</i></sub> <span class="hv lo">y</span>. The number in front of <span class="hv lo">x</span> is the <i>x</i>-component, the one in front of <span class="hv lo">y</span> the <i>y</i>-component: the same two numbers as in ⟨<i>A</i><sub><i>x</i></sub>, <i>A</i><sub><i>y</i></sub>⟩.`,
    from: ['vecadd.bycomp', { src: 'components.numbers', where: unitIs('m/s') }, 'vecmag.mag', 'vecmag.back', 'vecunit.times', 'vecunit.calc'] },
  { id: 'vec-35', kind: 'return', title: 'Components once more, ramps included',
    asks: 'Components (level and tilted axes), magnitude, direction, unit vectors',
    intro: 'Components both ways, tilted axes on a ramp included, and unit vectors, mixed. The words matter: a component is a signed number along an axis; the magnitude is the length, never negative.',
    from: ['components.numbers', 'vecmag.mag', 'components.ramp', 'vecunit.calc', 'vecmag.back', 'vecmag.dir', 'vecunit.times'] },

  // (Seth, 2026-12-22: the separation vector, practiced with gravity so that Coulomb's law next semester is a repeat.
  // Never on a test. All four levels are required: they are the four steps of one recipe. It took the place of alg-36,
  // inverse squares, which leaned on formulas the book does not cover.)
  { id: 'vec-36', kind: 'first', required: 4, title: 'The separation vector, with gravity',
    asks: 'The separation vector between two masses: draw and calculate it, its magnitude, its unit vector, and the gravitational force as a vector',
    levels: ['separation.r', 'separation.mag', 'separation.unit', 'separation.force'] },
  // ------------------------------------------------------------------ reading graphs
  { id: 'gra-2', kind: 'first', title: 'Position–time and velocity–time graphs',
    asks: 'Slope of a position–time graph is the velocity; sketch one from the other',
    // (area under v–t is first taught in Bridge 2's Prep, after this streak: gra-3 is the first to ask for it)
    levels: ['motiongraphs.story', { src: 'motiongraphs.slope', where: kindIs('xv'), note: 'from position to velocity only' }] },
  { id: 'gra-3', kind: 'first', title: 'Acceleration, and area under velocity–time',
    asks: 'Slope of a velocity–time graph is the acceleration; area is the displacement',
    levels: ['motiongraphs.accel', 'motiongraphs.numbers'] },
  { id: 'gra-8', kind: 'return', title: 'Motion graphs, mixed (before Test 1)',
    asks: 'Mixed, before Test 1',
    intro: 'All of the motion graphs, mixed: stories to graphs, slope is velocity, speeding up and slowing down, and reading numbers off the graphs.',
    from: ['motiongraphs.story', 'motiongraphs.slope', 'motiongraphs.accel', 'motiongraphs.numbers'] },
  { id: 'gra-26', kind: 'return', title: 'Area under a velocity graph',
    asks: 'Area under a graph: displacement here, impulse by the same rule',
    intro: 'Impulse is the area under a force–time graph, just as the displacement is the area under a velocity–time graph. Practice the area here on velocity–time graphs: area below the axis counts as negative.',
    from: [{ src: 'motiongraphs.numbers', where: kindIs('area'), note: 'area questions only' }, { src: 'motiongraphs.slope', where: kindIs('vx'), note: 'from velocity steps to position' }] },
  { id: 'gra-31', kind: 'return', title: 'Slope and area: the rules rotation graphs share',
    asks: 'The same graphs for angle and angular velocity',
    intro: 'Angle, angular velocity and angular acceleration against time follow exactly the same rules as position, velocity and acceleration: slope gives the next graph down, area the one above. Practice the rules here.',
    from: ['motiongraphs.slope', 'motiongraphs.accel', 'motiongraphs.numbers'] },

  // ------------------------------------------------------------------ free-body diagrams
  { id: 'fbd-11', kind: 'first', title: 'Which forces act, and which way',
    asks: 'Pick the forces that act; draw the net force',
    // (not static friction: it is taught in class 14, so its level is in fbd-14; Seth, 2026-12-22)
    levels: ['forces.aim', 'forces.net'] },
  // (three short levels: friction, kinetic and static mixed; the net force from the motion; and vectors on a ramp, back
  // when tilted axes are first taught. The last two are Seth's of 2026-12-22.)
  { id: 'fbd-14', kind: 'return', title: 'Friction, the net force, and a ramp’s axes',
    asks: 'Which way friction points; the net force from the motion; components and unit vectors along a ramp',
    levels: [
      { id: 'friction', title: 'Friction: which way does it point?', intro: 'Friction opposes slipping between the surfaces: kinetic friction when they slip, static friction when they do not.',
        mix: [{ src: 'forces.aim', where: idIn('fk-*'), note: 'kinetic friction only' }, 'forces.static'] },
      'forces.motion',
      { id: 'ramp', title: 'Components on a ramp', intro: 'On a ramp, tilt the axes: one along the slope, one perpendicular to it.', mix: ['components.ramp', 'vecunit.ramp'] }] },
  { id: 'fbd-17', kind: 'return', title: 'Ropes, pairs and the net force',
    asks: 'Two connected objects, one diagram each',
    intro: 'Two connected objects get one diagram each: a rope pulls each object along the rope, away from it, and the force on one object by the other has a partner on the other object.',
    from: [{ src: 'forces.aim', where: idIn('t-*', 'n-*'), note: 'tension and normal forces only' }, 'forces.pairs', 'forces.motion'] },
  { id: 'fbd-19', kind: 'return', title: 'Going around a circle',
    asks: 'Going around a circle: no "centripetal force" arrow',
    intro: 'In a circle the net force points toward the center, and something real supplies it: friction, tension, gravity, a normal force. There is no extra "centripetal force" to draw.',
    from: ['circular.which', 'circular.pushing', { src: 'forces.net', where: idIn('circle'), note: 'circular motion only' }, 'forces.motion'] },
  { id: 'fbd-34', kind: 'return', title: 'Forces, and where they act',
    asks: 'Before static equilibrium: forces and where they act',
    intro: 'Before balancing torques: each force has a direction and a place where it acts. Draw each one from the right point, on the right object.',
    from: ['forces.aim', 'forces.static', 'forces.pairs', 'torque.one'] },

  // ------------------------------------------------------------------ algebra and units
  { id: 'alg-1', kind: 'first', title: 'Unit conversions and prefixes',
    asks: 'Unit conversions and prefixes',
    levels: ['units.prefix', 'units.one', 'units.two', 'units.area', 'units.spot'] },
  { id: 'alg-4', kind: 'first', title: 'Rearranging an equation for a named symbol',
    asks: 'Rearranging an equation for a named symbol',
    levels: [{ src: 'rearrange.one', where: topicIs('kin') }, { src: 'rearrange.two', where: topicIs('kin') }, { src: 'rearrange.roots', where: topicIs('kin') }] },
  { id: 'alg-15', kind: 'return', title: 'If this doubles, what happens to that?',
    asks: 'If this doubles, what happens to that?',
    intro: 'One or two quantities change; by what factor does the answer change? Find the power of each changing quantity in the equation, and whether it is on top or on the bottom.',
    // (only relations met by class 15: no work, energy, momentum, pressure, pendulum or 1/r² gravity; audit of 2026-12-22)
    from: [{ src: 'proportions.one', where: idIn('FGm', 'vt'), note: 'force of gravity, speed after a time' }, { src: 'proportions.powers', where: idIn('stopv', 'stopa', 'fall', 'acv', 'acr', 'am', 'area', 'vol'), note: 'motion, Newton’s second law, areas and volumes' },
      { src: 'proportions.two', where: idIn('stop2', 'ac2', 'a2', 'box'), note: 'motion, Newton’s second law, volumes' }] },
  { id: 'alg-24', kind: 'return', title: 'Energy equations and their units',
    asks: 'Rearranging energy equations; units of the answer',
    intro: 'Kinetic energy, gravitational potential energy and work: how each answer scales, and units carried through to the answer.',
    from: [{ src: 'proportions.one', where: idIn('Km', 'Ugh', 'Wd'), note: 'energy and work only' }, { src: 'proportions.powers', where: idIn('Kv'), note: 'kinetic energy only' },
      { src: 'proportions.two', where: idIn('K2'), note: 'kinetic energy only' }, 'units.two',
      { src: 'rearrange.roots', where: topicIs('energy') }, { src: 'rearrange.energy', where: topicIs('energy') }] },
];

for (const r of ROUNDS) {
  r.skill = r.id.split('-')[0]; r.bridge = +r.id.split('-')[1]; if (r.built == null) r.built = true;
  // how many levels the round plays, and how many of them earn its points (the rest are extra credit)
  r.levelCount = r.from ? 1 : r.levels.length;
  if (r.required != null && !(Number.isInteger(r.required) && r.required >= 1 && r.required <= r.levelCount)) throw new Error(`${r.id}: required must be 1 to ${r.levelCount}`);
  r.required = r.required ?? (r.kind === 'first' ? r.levelCount - extraCount(r.levelCount) : r.levelCount);
  // the extra-credit levels' numbers, e.g. [4, 5] ([] when there are none)
  r.extraLevels = Array.from({ length: r.levelCount - r.required }, (_, k) => r.required + k + 1);
}
export const ROUND = Object.fromEntries(ROUNDS.map((r) => [r.id, r]));
