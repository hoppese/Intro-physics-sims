// =====================================================================
// Stage -- the bench opened with only what has been taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1 magnets and compasses, 2 the fields of wires, loops and solenoids, 3 the force on a moving charge,
//   4 forces on wires and the torque on a loop, 5 flux and a moving loop's EMF
//   no stage=, or 6    everything, exactly as without the option
// FROM says at which stage each control (or row: 'row.…', or kind of part: 'kind.…') first appears; a name not listed belongs
// to the whole bench. What a task hides stays hidden at every stage, and in "All controls" too; the parts a page opens the bench
// with, and what a task or a set-up names (show=lines, allow=probe, a layer that is on in setup=), are there at any stage.
// =====================================================================
const Stage = {
  LAST: 6,
  FROM: { field: 1, marks: 1, lines: 1, grid: 1, axes: 1, mode: 1, 'kind.magnet': 1, 'kind.probe': 1, 'kind.uniform': 1,
    tip: 2, rhr: 2, lines3d: 2, 'kind.wire': 2, 'kind.seg': 2, 'kind.loop': 2, 'kind.sol': 2, 'row.source': 2,
    forces: 3, path: 3, 'kind.particle': 3, 'kind.efield': 3, 'row.F': 3,
    'row.m': 4, 'row.tau': 4, 'row.wireF': 4, 'row.flux': 5, 'row.emf': 5,
    // the whole bench: kind.charge, kind.amp, dipole, presets, density, slice, row.U
  },
  // the first stage of each formula of the Info card, in the order Panel.info lists them
  INFO: [2, 6, 6, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 1],
  NOTE: ['', 'Magnets, and the fields around them', 'The fields of wires, loops and solenoids', 'The force on a moving charge', 'Forces on wires, and the torque on a loop', 'The flux through a loop'],
  // the stage the address asks for: 1 to 5, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let v; try { v = new URLSearchParams(search == null ? location.search : search).get('stage'); } catch (e) { return 0; }
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
