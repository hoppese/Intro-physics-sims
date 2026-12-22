// =====================================================================
// Stage -- the bench opened with only what has been taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1 going around (velocity and acceleration, and no word about forces), 2 forces toward the center,
//   no stage=, or 3 everything, exactly as without the option
// FROM says at which stage each control first appears; a name not listed belongs to the whole bench.
// It works with every other option: what a link or a task hides stays hidden at every stage, and in "All controls" too.
// What a task asks for by name (show=components) is there at any stage.
// =====================================================================
const Stage = {
  LAST: 3,
  FROM: { forces: 2, mass: 2, road: 2, variant: 2, values: 2, zoom: 2, period: 2, keys: 2, circular: 2, 'view.side': 2,
    // the whole bench: situations, comps, axes, step, slow, view.follow
  },
  SHOW: { v: '', a: '', forces: 'forces', nums: 'values', comps: 'comps', axes: 'axes' },   // the word behind each Show button
  INFO: [1, 2, 2, 2, 2, 2, 3, 3, 1],                                                           // the first stage of each formula of the Info card
  // before forces are taught, the line under the picture says only what can be seen
  NOTES: { puck: 'The table is frictionless, and the string keeps the puck on the circle. Its speed is steady; watch what the velocity does. Cut the string and watch which way the puck goes.' },
  CUT: 'The string is cut: the puck goes straight on, the way it was moving.',
  // the stage the address asks for: 1 or 2, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let v; try { v = new URLSearchParams(search == null ? location.search : search).get('stage'); } catch (e) { return 0; }
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
