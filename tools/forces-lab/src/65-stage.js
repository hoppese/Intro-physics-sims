// =====================================================================
// Stage -- the bench opened with only the controls taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1, 2 or 3   the first, second or third stage; every other control is left out, not grayed
//   no stage=, or 4    everything, exactly as without the option
// FROM says at which stage each control first appears. It works with every other option (task=, hide=, preset=...):
// what a page or a task hides stays hidden at every stage, and in "All controls" too. What a task asks for by name
// (allow=push, show=graphs) is there even at a stage that does not have it yet.
// =====================================================================
const Stage = {
  LAST: 4,
  FROM: { 'graph.motion': 2, 'graph.forces': 2, axes: 2, g: 2,
    presets: 3, friction: 3, gravity: 3, rate: 3, slope: 3, view: 3, 'view.values': 3, 'view.components': 3, 'axis.s': 3, zoom: 3, step: 3, slow: 3,
    'graph.energy': 4, build: 4, undo: 4, tools: 4, springs: 4, sizes: 4, start: 4, summary: 4, 'view.fbd': 4, 'view.grid': 4 },
  // the setting of an element -> the word it goes by above (null: there from stage 1)
  field(el, key) { if (key === 'mass' || key === 'F') return null; if (key === 'muS' || key === 'muK') return 'friction'; if (key === 'rate') return 'rate';
    if (key === 'angle') return el instanceof Push ? null : el instanceof Surface ? 'slope' : 'sizes';
    return key === 'k' || key === 'rest' ? 'springs' : ['x', 'y', 'vx', 'vy'].includes(key) ? 'start' : 'sizes'; },
  preset: (key) => (['spring', 'hanging', 'pendulum'].includes(key) ? 'springs' : 'presets'),
  // the stage the address asks for: 1 to 3, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let v; try { v = new URLSearchParams(search == null ? location.search : search).get('stage'); } catch (e) { return 0; }
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
