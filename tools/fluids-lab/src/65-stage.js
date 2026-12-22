// =====================================================================
// Stage -- the bench opened with only what has been taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1 pressure and depth, 2 buoyancy, 3 continuity, 4 Bernoulli, 5 molecules
//   no stage=, or 6    everything, exactly as without the option
// Here a stage is mostly about the read-out rows: a row that is not there yet is left out, not shown as dots.
// FROM says at which stage each control (or row: 'row.…') first appears; a name not listed belongs to the whole bench.
// It works with every other option: what a task hides stays hidden at every stage, and in "All controls" too. What a task
// asks for by name (allow=block, show=graph) is there at any stage.
// =====================================================================
const Stage = {
  LAST: 6,
  FROM: { liquid: 1, 'row.probe': 1, 'row.utube': 1, 'row.vessel': 1, 'row.block': 2, 'row.flow': 3, 'row.bernoulli': 4, 'row.leak': 4, 'row.roof': 4, 'row.molecule': 5,
    // the whole bench: scenes, presets, flowKinds, gravity, add, graphs, step, slow, row.atm, row.push, row.tank, row.outflow, row.gaslaw
  },
  // the first stage of each formula of the Info card, in the order of Panel.FORMULAS
  INFO: [1, 1, 1, 1, 2, 2, 2, 3, 4, 4, 5, 6],
  // a setting that comes later than its card ('kind.key'), and the line under the title, which must not name what is not taught yet
  field(kind, key) { return kind === 'pipe' && key === 'p1' ? 'row.bernoulli' : ''; },
  note(b) { const k = b.scene === 'flow' ? b.sub.kind : b.scene; return { tank: 'Pressure and depth', float: 'Blocks that float, sink or hang from a scale', pipe: b.stage < 4 ? 'Water flowing through a pipe' : 'Continuity and Bernoulli in a pipe', leak: 'A tank with a hole', roof: 'Wind over a roof', gas: 'Molecules in a box' }[k]; },
  // the stage the address asks for: 1 to 5, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let v; try { v = new URLSearchParams(search == null ? location.search : search).get('stage'); } catch (e) { return 0; }
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
