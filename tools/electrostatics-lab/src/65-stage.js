// =====================================================================
// Stage -- the bench opened with only what has been taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1 charges and forces, 2 vectors, 3 fields, 4 energy and Gauss's law
//   no stage=, or 5    everything, exactly as without the option
// FROM says at which stage each control (or row: 'row.…', or kind of part: 'kind.…') first appears; a name not listed belongs
// to the whole bench. What a task hides stays hidden at every stage, and in "All controls" too; what a task or a set-up link
// asks for by name (show=lines, allow=probe, a layer that is on in setup=) is there at any stage.
// =====================================================================
const Stage = {
  LAST: 5,
  FROM: { forces: 1, axes: 1, vectors: 2, tip: 2, field: 3, grid: 3, lines: 3, lines3d: 3, 'kind.charge': 1, 'kind.conductor': 1, ground: 1,
    'kind.probe': 3, 'kind.rod': 3, 'kind.ring': 3, 'kind.plates': 3, 'kind.uniform': 3, 'kind.insulator': 3, shape: 3, unit: 3, mode: 3, 'row.inside': 3,
    energy: 4, 'kind.gauss': 4,
    // the whole bench: vmap, equip, kind.volt, row.V, presets
  },
  // the first stage of each formula of the Info card, in the order Panel.info lists them
  INFO: [1, 2, 3, 3, 5, 5, 4, 5, 5, 4, 1],
  NOTE: ['', 'Charges, and the forces between them', 'Forces between charges, as vectors', 'Charges, forces and the electric field', 'Charges, fields, flux and energy'],
  // the stage the address asks for: 1 to 4, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let v; try { v = new URLSearchParams(search == null ? location.search : search).get('stage'); } catch (e) { return 0; }
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
