// =====================================================================
// Stage -- the bench opened with only the controls taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1, 2 or 3   the first, second or third stage; every other control is left out, not grayed
//   no stage=, or 4    everything, exactly as without the option
// FROM says at which stage each control first appears. It works with every other option (task=, hide=, preset=...):
// what a page or a task hides stays hidden at every stage, and in "All controls" too.
// =====================================================================
const Stage = {
  LAST: 4,
  FROM: { presets: 2, e: 2, 'graph.energy': 2, energy: 2, bars: 2,
    worlds: 3, show: 3, zoom: 3, step: 3, position: 3, detail: 3,
    space: 4, add: 4, size: 4 },
  // the stage the address asks for: 1 to 3, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let v; try { v = new URLSearchParams(search == null ? location.search : search).get('stage'); } catch (e) { return 0; }
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
