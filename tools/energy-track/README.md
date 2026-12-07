# Energy Track sources

`energy-track/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files in
`src/` joined in filename order. **Edit the files here, never the bundle**, then from the repo root:

    sh tools/energy-track/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/energy-track/build.sh test   # tests only

A failing suite stops the build. Then open `energy-track/?v=<new number>` (the browser caches hard).

| File | Classes | Job |
| --- | --- | --- |
| `10-math.js` | `V`, `Angle`, `V3`, `Fmt` | Vectors, degrees, number formatting (true minus, no "-0"). |
| `20-track.js` | `Track`, `CircleLoop`, `PRESETS` | The spline track (or the exact circle loop), its sampling, the six ready-made tracks. |
| `30-ride.js` | `Ride` | The motion: on the track (RK4 in the curve's parameter), in the air, on the ground; friction, landings, rolling; the run's events. |
| `40-sim.js` | `Sim` | The page's state: track, rider, settings, clock, events in words, energies; task mode's `load`, `startTask`, `resetTask`. |
| `55-renderer.js`, `57-graphs.js` | `Renderer`, `Graphs` | The picture and the graph strip. |
| `66-task.js` | `TaskParams`, `TaskSetup`, `TaskRules`, `BenchSummary` | Task mode (below). |
| `70-panel.js` | `Panel`, `Link` | The panel's values; the share link (`Link.fields` is also the task set-up format). |
| `80-component.js` | `Component` | Pointer, keys, frame tick, the task messages. |

Tests: `test/t-physics.js` (the motion and energy), `test/t-scene.js` (drawing, labels, panel, share link),
`test/t-task.js` (task mode).

## Task mode (bench task protocol, version 1)

Energy Track follows `docs/BENCH-TASKS.md`. With `?task=1` it opens for one task; without it nothing below happens
and the bench is exactly the open bench. The bench never grades: it tells the page around it what is on the bench,
and the page's goal checks decide.

### The address

| parameter | Energy Track |
| --- | --- |
| `task=1` | Task mode. Gone: the track menu, ↺ Ready-made, Share link, All sims, and the ready-made track's note (it can hold an answer, such as "2.5 r"; the page gives the instructions). The menu keeps Info, **Reset the task** (back to the task's set-up), **Open the full bench (ungraded)** (a new tab) and Submit bug. The clock's ↺ still only puts the clock back to zero. |
| `setup=` | base64url of JSON (UTF-8): the share link's fields as a plain object, `{ "track": "loop", "rider": "ice", "loop": "circle", "radius": 4, "mass": 2.5, "height": 9, "speed": 0, "zero": 0, "friction": 0, "landing": "keep", "points": [{ "x", "y" }, …], "graph": "time" \| "x" \| "normal" \| "off", "values": false, "hide": true }`. `track` is one of `hill`, `twoHills`, `valley`, `loop`, `ski`, `halfPipe` and is required; anything left out takes the bench's default (mass 40 kg, at rest, no friction, the track's own start). The start is either `along` (m along the track from its first end) or `height` (m above the ground: the place at that height nearest the track's own start). `friction` is μk, 0 for off. `points` reshapes the track (a spline through them, at least 3, 0.6 m apart). The share link's own text (`?track=…&rider=…`), base64url, is read too. Missing or unreadable: the bench as it opened is the set-up. |
| `allow=` | Read and ignored: nothing can be added to this bench. |
| `lock=` | Words: `track` (which track, its shape, the loop and its radius), `shape` (dragging, adding and removing points; the loop's kind), `loop`, `radius`, `rider`, `mass`, `start` (where it starts: dragging it, the start-height box), `speed` (v₀), `zero` (the zero of U_g: its tag and box), `friction` (on or off, and μk), `landing`, `all`. Parts: `1` is the track (track, shape, loop, radius, friction, landing), `2` the rider (rider, mass, start, speed); one setting of a part: `2.mass`, `1.radius`, `2.start`. A locked setting shows as a plain value, its chips and drags go, and the canvas says "That is fixed for this task." if it is tried. Every change is also compared as a whole with the fields before it (`TaskRules.lawful`, through `TaskRules.guard`, which wraps every setter of the Sim) and taken back if it breaks a lock, whatever made it (choosing a track, for example, would set v₀ to 0). A locked start still moves with the track if the track's shape is free. |
| `show=` / `hide=` | `energies` (the Hide-energies state; hidden also removes its button), `values` (numbers on the arrows, height and bars), `forces`, `velocity`, `eline` (the energy line), `height`, `trail` (the switches under the picture), `graphs` (the strip and its tabs), `results` (the "energy predicts" rows and the lines about the track ahead and the loop's lowest start), `events` (the event stepper, ← → and the event cards), `speed` (the v read-out), `normal` (the F_N read-out), `clock` (Run, ↺, step, speed and Space), `info` (the Info menu item). Hide removes the switch too; hide wins over show. |

Unknown parameters and words are ignored. Inside a task's frame the picture keeps its natural 600 : 440 and the graph
strip 160 px (outside a frame they follow the window's height): the page sizes its frame to the bench.

### Messages

Only in task mode and only inside a frame. To `window.parent` (target `*`), each with
`{ source: 'bench', v: 1, lab: 'energy-track' }`:

- `ready`, once.
- `size { width, height }`: the card's size in CSS pixels, whenever it changes.
- `state { state, setup }`: the summary below, plus `setup` (the bench now, as a setup code, the start to a
  micrometre) for the page to save. Sent after `ready`, on any change (at most five a second, only if the summary
  changed), when a run starts, pauses or ends, and in answer to `get`.
- `event { name, data }`: `run-start`, `pause`, `run-end` (`data.why`: the end in words), and from the run
  `left-the-track`, `top-of-flight`, `landed`, `hit-the-ground`, `off-the-end`, `turning-point` (`data`: `t`, `x`, `y`, `v`).

From the parent (only `event.source === window.parent`, with `{ source: 'task', v: 1 }`): `get`, `reset`, `run`,
`pause`, and `load { setup }` (a saved set-up replaces the bench; Reset still goes back to the task's own set-up).

### The state summary

SI units (m, kg, m/s, N, J), six significant figures. Heights are above the ground (y = 0) unless named `h`
(above the zero of U_g). The part ids never change.

```
{ lab: 'energy-track', v: 1, g: 9.8, zero,                                   // zero: the zero of U_g (m)
  parts: [
    { id: 1, kind: 'track', preset, name, custom, shape: 'spline'|'circle-loop', points: [{x,y}] | null, length,
      lowest: {x,y}, highest: {x,y}, ends: [{x,y}, {x,y}],
      hills: [{x,y}],  dips: [{x,y}],                                       // crests and dips, right side up
      loop: { x, top, bottom, r, exact } | null,  friction: bool, muK, landing: 'lose'|'keep' },
    { id: 2, kind: 'rider', rider: 'ice'|'ball'|'hollow'|'car', name, rolls, beta, clamped, mass,
      start: { along, x, y, h }, v0 } ],
  derived: { mode: 'track'|'air'|'ground', r: {x,y}, h, v: {x,y}, speed, FN, onTrack,     // at the clock's time run.t
             forces: [ { kind: 'gravity'|'normal'|'kinetic'|'static', sym: 'F_G'|'F_N'|'f_k'|'f_s', F: {x,y}, mag } ],
             energy: { K, Krot, Ug, Eth, E, E0, mech }, eline },             // eline: the energy line's height
  run: { running, t, ended, why, left, turned, offEnd,                       // left/turned/offEnd: {t,x,y,v} of the first, or null
         loop: { bottom: {n,v}, top: {n,v} } | null,                         // the circle loop: F_N and v as it passed (null: not yet, or not on the track)
         vmax, ymax, ymin, events: [ { t, kind, x, y } ] },                  // so far in this run
  changed: { count, ids: [1, 2], keys: ['2.start', '2.speed', '1.shape', 'zero', …] } }   // since the task's set-up
```

The energies are in the summary even while the panel hides them (the summary is for the page, not the student).

### A worked goal test

"Start the ice cube from the lowest height that gets it round the loop" (radius r = 4 m, bottom 0.6 m above the
ground, so the answer is 0.6 + 2.5 × 4 = 10.6 m). In the page (afterclass `engine/bench.js` rules, from
`tasks/energy.js`), most important first:

```js
const startY = (s) => s.parts.find((p) => p.id === 2).start.y, hmin = (V) => 0.6 + 2.5 * V.r;
checks: [
  { id: 'unchanged', counts: false, rule: { above: 'changed.count', value: 0 }, msg: 'You have not changed anything yet. …' },
  { id: 'low',  rule: { fn: (s, V) => startY(s) >= hmin(V) - 0.005 }, msg: (V) => ['The ice cube still leaves the track before it gets round. …', '…', '…'] },
  { id: 'high', rule: { fn: (s, V) => startY(s) <= hmin(V) + 0.3 },   msg: ['It gets round, but it starts higher than it needs to. …', '…', '…'] },
]
```

Opened with `setup = { track: 'loop', loop: 'circle', radius: 4, rider: 'ice', height: 9 }` and
`lock=track,rider,mass,friction,landing,zero,speed&hide=results,info`, the summary has `parts[1].start.y = 9` and
`changed.count = 0`: "You have not changed anything yet". The student types 9.8: `changed.keys = ['2.start']`,
`start.y = 9.8 < 10.595`, so `low` fails ("The ice cube still leaves the track …"); a run shows it, with
`run.left = { t: 3.04, y: 8.07, … }` and `run.loop.top = null`. At 10.65 every check passes; a run has `run.left = null` and
`run.loop.top = { n: 9.8, v: 6.34 }` (9.8 N, small beside m g = 392 N for the default 40 kg). (At exactly 10.6 the normal force at the top is zero: the bench may show the cube
parting there, so the right answer's message says so.)
