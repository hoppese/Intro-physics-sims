// =====================================================================
// Stage -- the bench opened with only what has been taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1 position and velocity, 2 acceleration, 3 launches and other planets, no stage= (or 4) everything,
//   exactly as without the option
// FROM says at which stage each control first appears; a name not listed belongs to the whole bench.
// It works with every other option: what a task hides stays hidden at every stage, and in "All controls" too. What a
// task asks for by name (show=arrows) is there at any stage. (Not used in a Weekly Sprint.)
// =====================================================================
const Stage = {
  LAST: 4,
  FROM: { acc: 2, steer: 2, looks: 2, slow: 2, planets: 3,
    // acc: the a–t graph, the acceleration's arrow, read-outs, setting and signs; steer: position (drag) and the pedal,
    // and the v–t targets; looks: Slope & area, Motion diagram, v and a arrows, Values
    // the whole bench: activities, step
  },
  INFO: [1, 2, 2, 2, 2, 2],                                 // the first stage of each formula of the Info card (motion along a line)
  // before acceleration is taught, the words that would name it
  SUBTITLE: 'Position and velocity along a line',
  NOTE: { program: 'Build the motion from pieces of constant velocity (in each, x changes by vₓ Δt).', diagram: 'A dot every 0.5 s: dots far apart mean fast.' },
  // the stage the address asks for: 1 to 3, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return 0; } const v = q.get('stage');
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
