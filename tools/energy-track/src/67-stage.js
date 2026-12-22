// =====================================================================
// Stage -- the bench opened with only what has been taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1 kinetic and potential energy on a track without friction, 2 friction, forces and loops,
//   no stage= (or 3) everything, exactly as without the option
// FROM says at which stage each control first appears; a name not listed belongs to the whole bench.
// It works with every other option: what a task hides stays hidden at every stage, and in "All controls" too. What a
// task leaves free (no lock= on it) or asks for by name (show=forces), and the graph a link opens with, are there at any stage.
// =====================================================================
const Stage = {
  LAST: 3,
  FROM: { friction: 2, forces: 2, mass: 2, radius: 2, tracks: 2, trail: 2, slow: 2, 'graph.x': 2, 'graph.normal': 2,
    // the whole bench: riders (the ones that roll, and the others), spline (the loop to reshape), landing, step
  },
  INFO: [1, 3, 1, 1, 1, 3, 2, 2, 2, 3],                     // the first stage of each formula of the Info card
  // the stage the address asks for: 1 or 2, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return 0; } const v = q.get('stage');
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
