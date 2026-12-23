// =====================================================================
// Stage -- the bench opened with only what has been taught so far (docs/STAGED-CONTROLS.md).
//   ?stage=1 one loop, 2 series and parallel, 3 capacitors and the clock
//   no stage=, or 4    everything, exactly as without the option
// FROM says at which stage each control (or kind of part to add: 'part.…') first appears; a word not listed belongs to the
// whole bench. What a task hides stays hidden at every stage and in "All controls"; what a task or a link asks for by name
// (allow=capacitor, a meter whose graph is on in net=) is there at any stage.
// =====================================================================
const Stage = {
  LAST: 4,
  FROM: { 'part.battery': 2, 'part.resistor': 2, 'part.switch': 2, 'part.volt': 2, 'part.amm': 2, turn: 2, remove: 2, 'part.cap': 3, 'part.swdt': 3, graphs: 3,
    // the whole bench: presets, tidy, example, share, ri, part.ac, part.ind, part.ground
  },
  // the first stage of each formula of the Info card, in the order Panel.info lists them
  INFO: [1, 1, 2, 2, 3, 4, 4, 4, 4],
  NOTE: ['', 'One loop: a battery, a resistor and meters', 'Series, parallel and a switch', 'Capacitors, a switch and the clock'],
  // the stage the address asks for: 1 to 3, or 0 for the whole bench (none asked for, the last stage, or nonsense)
  read(search) { let v; try { v = new URLSearchParams(search == null ? location.search : search).get('stage'); } catch (e) { return 0; }
    return /^[1-9]$/.test(v || '') && +v < Stage.LAST ? +v : 0; },
};
