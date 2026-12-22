// =====================================================================
// Stage -- the bench opened with only what has been taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1 spinning (angle, angular velocity, angular acceleration), 2 torque and moment of inertia, rolling,
//   3 angular momentum and balance, no stage= (or 4) everything, exactly as without the option
// FROM says at which stage each control, read-out or graph first appears; a name not listed belongs to the whole bench.
// It works with every other option: what a task hides stays hidden at every stage, and in "All controls" too. What a
// task names (allow=force, show=cross), and the graph or the 3D view a link opens with, are there at any stage.
// =====================================================================
const Stage = {
  LAST: 4,
  FROM: { cross: 2, forces: 2, arms: 2, zoom: 2, slow: 2, tau: 2, I: 2, K: 2, 'graph.race': 2, 'graph.energy': 2, 'graph.torques': 2, 'graph.tilt': 2,
    L: 3, slide: 3, add: 3, 'graph.spin': 3,
    // the whole bench: scenes (the scene tabs and the presets), shape (disk, ring, rod), gravity, dim (2D and 3D), tilt (a
    // force out of the plane), undo, step
  },
  INFO: [2, 3, 2, 2, 2, 2, 1, 2, 3, 2, 3],                  // the first stage of each formula of the Info card
  SUBTITLE: { 1: 'Spinning about an axle', 2: 'Torque, spin and rolling' },
  // the stage the address asks for: 1 to 3, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let q; try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return 0; } const v = q.get('stage');
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
