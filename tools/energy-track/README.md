# Energy Track sources

`energy-track/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files in
`src/` joined in filename order. **Edit the files here, never the bundle**, then from the repo root:

    sh tools/energy-track/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/energy-track/build.sh test   # tests only

A failing suite stops the build. Then open `energy-track/?v=<new number>` (the browser caches hard).

| File | Classes | Job |
| --- | --- | --- |
| `10-math.js` | `V`, `Angle`, `V3`, `Fmt` | Vectors, degrees, number formatting (true minus, no "-0"). |
| `20-track.js` | `Track`, `PieceTrack`, `CircleLoop`, `Ramp`, `PRESETS` | The spline track, or one made of exact pieces (the circle loop, the straight ramp); its sampling; the seven ready-made tracks. |
| `30-ride.js` | `Ride` | The motion: on the track (RK4 in the curve's parameter), in the air, on the ground; friction, landings, rolling; the run's events. |
| `40-sim.js` | `Sim` | The page's state: track, rider, settings, clock, events in words, energies; task mode's `load`, `startTask`, `resetTask`. |
| `55-renderer.js`, `57-graphs.js` | `Renderer`, `Graphs` | The picture and the graph strip. |
| `66-task.js` | `TaskParams`, `TaskSetup`, `TaskRules`, `BenchSummary` | Task mode (below). |
| `70-panel.js` | `Panel`, `Link` | The panel's values; the share link (`Link.fields` is also the task set-up format). |
| `72-hold.js` | `Hold` | Holding a stepper keeps it going (docs/CONVENTIONS.md): ⏭ and the event stepper's ◀ ▶. |
| `80-component.js` | `Component` | Pointer, keys, frame tick, the task messages. |

Tests: `test/t-physics.js` (the motion and energy), `test/t-scene.js` (drawing, labels, panel, share link),
`test/t-task.js` (task mode).

## The Ramp

`Ramp` (in `20-track.js`) is built from exact pieces like the circle loop: a perfectly straight incline of length
`Ramp.L` = 14 m at the angle θ (a setting, 15° to 40°, 30° when chosen), a circular bend of radius 3 m, and a level
run-out to x = 31 m. The straight always ends at the same place, the **marker** (x = 15 m, 1.2 m above the ground),
drawn as a post with a chequered band, "end of ramp", and the angle θ is drawn at its foot. The ready-made Ramp opens with
the crate (a new rider: it slides, never rolls; offered only on this track), friction **on** at μk = 0.3, and a start 7.6 m
up (h = 6.4 m, Δx = 11.09 m, so v = 7.76 m/s at the marker; friction then stops the crate on the level).

On the straight the curvature is exactly zero, so F_N = m g cos θ, f_k = μk F_N, and the thermal energy is
μk m g cos θ × (distance along the slope) = μk m g Δx. The ride notes the moment it passes the marker exactly (the step
is shortened to land on it): v² = v₀² + 2 g (h − μk Δx) and E_th = μk m g Δx there agree with the hand formula to about
1e-9 (`test/t-physics.js`). Past the marker the bend pushes harder (F_N = m (g cos + v²/R)), so the hand formula is only
for the straight; that is why the marker is before the bend. Kinetic friction now also acts at the instant of rest (against
the way gravity starts it sliding, never more than gravity's pull), so the first step from rest is exact too.

Static friction is taken equal to kinetic: if tan θ ≤ μk the crate never starts. The canvas then says "Friction holds it
where it starts …" (instead of "brought to rest", which is kept for something that slid and stopped), the panel adds
"Friction holds the crate: tan θ = … is not more than μk = …", and the summary has `ramp.holds = true`.

In the open bench the panel shows the prediction `v_end = √(2 g (h − μk Δx))` and `E_th = μk m g Δx` for the present
start, each marked "✓ = the ride" once the run has passed the marker; the run's events include "End of the ramp", whose
card tells the energy story. Changing θ tilts the same ramp: the start keeps its distance up the slope from the marker.
The share link carries `angle=` (only for the Ramp).

## Stages (`?stage=N`, `67-stage.js`)

`stage=N` in the address shows only what a class has reached: 1 kinetic and potential energy (one rider, no friction and no
forces; the start, the speed, the zero of U_g, reshaping, the energies against time, the events), 2 friction, forces and
loops (the track menu, mass, loop radius, the other graphs, trail, slow motion), 3 or nothing the whole bench (also the other
riders, the loop to reshape, landings, step). The graph a link opens with is kept, and what a task leaves free is there at
any stage. The **All controls** button shows the rest, and goes back. `sim.has('word')` asks `Stage.FROM`. Which Bridge
opens which stage: `docs/STAGED-CONTROLS.md`. Tests: `test/t-stage.js`.

## Task mode (bench task protocol, version 1)

Energy Track follows `docs/BENCH-TASKS.md`. With `?task=1` it opens for one task; without it nothing below happens
and the bench is exactly the open bench. The bench never grades: it tells the page around it what is on the bench,
and the page's goal checks decide.

### The address

| parameter | Energy Track |
| --- | --- |
| `task=1` | Task mode. Gone: the track menu, ↺ Ready-made, Share link, All sims, and the ready-made track's note (it can hold an answer, such as "2.5 r"; the page gives the instructions). The menu keeps Info, **Reset the task** (back to the task's set-up), **Open the full bench (ungraded)** (a new tab) and Submit bug. The clock's ↺ still only puts the clock back to zero. |
| `setup=` | base64url of JSON (UTF-8): the share link's fields as a plain object, `{ "track": "loop", "rider": "ice", "loop": "circle", "radius": 4, "mass": 2.5, "height": 9, "speed": 0, "zero": 0, "friction": 0, "landing": "keep", "points": [{ "x", "y" }, …], "graph": "time" \| "x" \| "normal" \| "off", "values": false, "hide": true }`. `track` is one of `hill`, `twoHills`, `valley`, `loop`, `ski`, `halfPipe`, `ramp` and is required; `angle` is the Ramp's θ in degrees (ignored on other tracks); `rider` may also be `crate`; anything left out takes the bench's default (mass 40 kg, at rest, no friction, the track's own start; the Ramp alone comes with friction on at μk 0.3, so give `friction` explicitly). The start is either `along` (m along the track from its first end) or `height` (m above the ground: the place at that height nearest the track's own start). `friction` is μk, 0 for off. `points` reshapes the track (a spline through them, at least 3, 0.6 m apart). The share link's own text (`?track=…&rider=…`), base64url, is read too. Missing or unreadable: the bench as it opened is the set-up. |
| `allow=` | Read and ignored: nothing can be added to this bench. |
| `lock=` | Words: `track` (which track, its shape, the loop and its radius, the Ramp's angle), `angle` (the Ramp's θ alone), `shape` (dragging, adding and removing points; the loop's kind), `loop`, `radius`, `rider`, `mass`, `start` (where it starts: dragging it, the start-height box), `speed` (v₀), `zero` (the zero of U_g: its tag and box), `friction` (on or off, and μk), `landing`, `all`. Parts: `1` is the track (track, shape, loop, radius, angle, friction, landing), `2` the rider (rider, mass, start, speed); one setting of a part: `2.mass`, `1.radius`, `2.start`. A locked setting shows as a plain value, its chips and drags go, and the canvas says "That is fixed for this task." if it is tried. Every change is also compared as a whole with the fields before it (`TaskRules.lawful`, through `TaskRules.guard`, which wraps every setter of the Sim) and taken back if it breaks a lock, whatever made it (choosing a track, for example, would set v₀ to 0). A locked start still moves with the track if the track's shape is free. |
| `show=` / `hide=` | `energies` (the Hide-energies state; hidden also removes its button), `values` (numbers on the arrows, height and bars), `forces`, `velocity`, `eline` (the energy line), `height`, `trail` (the switches under the picture), `graphs` (the strip and its tabs), `results` (the "energy predicts" rows and the lines about the track ahead and the loop's lowest start), `events` (the event stepper, ← → and the event cards), `height` (also takes the panel's h, the height above the zero of U_g, so a run cannot be paused to read off where the zero belongs), `speed` (the v read-out), `normal` (the F_N read-out), `clock` (Run, ↺, step, speed and Space), `info` (the Info menu item). Hide removes the switch too; hide wins over show. |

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
  `left-the-track`, `top-of-flight`, `landed`, `hit-the-ground`, `off-the-end`, `turning-point`, `end-of-ramp` (`data`: `t`, `x`, `y`, `v`).

From the parent (only `event.source === window.parent`, with `{ source: 'task', v: 1 }`): `get`, `reset`, `run`,
`pause`, and `load { setup }` (a saved set-up replaces the bench; Reset still goes back to the task's own set-up).

### The state summary

SI units (m, kg, m/s, N, J), six significant figures. Heights are above the ground (y = 0) unless named `h`
(above the zero of U_g). The part ids never change.

```
{ lab: 'energy-track', v: 1, g: 9.8, zero,                                   // zero: the zero of U_g (m)
  parts: [
    { id: 1, kind: 'track', preset, name, custom, shape: 'spline'|'circle-loop'|'ramp', points: [{x,y}] | null, length,
      lowest: {x,y}, highest: {x,y}, ends: [{x,y}, {x,y}],
      hills: [{x,y}],  dips: [{x,y}],                                       // crests and dips, right side up
      loop: { x, top, bottom, r, exact } | null,  friction: bool, muK, landing: 'lose'|'keep',
      ramp: { angle, length, top: {x,y}, marker: {x,y}, bend, flatY,                // the Ramp (null on other tracks)
              slide, drop, run, holds } | null },                               // start -> marker: along the slope, h, Δx (null past the marker); holds: tan θ ≤ μk
    { id: 2, kind: 'rider', rider: 'ice'|'ball'|'hollow'|'car', name, rolls, beta, clamped, mass,
      start: { along, x, y, h, K, Ug, E }, v0 } ],                            // K, Ug = m g h and E = K + Ug at the start, from the zero as it is now
  derived: { mode: 'track'|'air'|'ground', r: {x,y}, h, v: {x,y}, speed, FN, onTrack,     // at the clock's time run.t
             forces: [ { kind: 'gravity'|'normal'|'kinetic'|'static', sym: 'F_G'|'F_N'|'f_k'|'f_s', F: {x,y}, mag } ],
             energy: { K, Krot, Ug, Eth, E, E0, mech }, eline },             // eline: the energy line's height
  run: { running, t, ended, why, left, turned, offEnd,                       // left/turned/offEnd: {t,x,y,v} of the first, or null
         loop: { bottom: {n,v}, top: {n,v} } | null,                         // the circle loop: F_N and v as it passed (null: not yet, or not on the track)
         marker: { t, v, K, Eth, FN } | null,                                // the Ramp: as it passed the end of the straight (exact; null: not yet)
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
`run.loop.top = { n: 9.8, v: 6.34 }` (9.8 N, small beside the force of gravity F_G = m g = 392 N for the default 40 kg). (At exactly 10.6 the normal force at the top is zero: the bench may show the cube
parting there, so the right answer's message says so.)

### A second worked goal test: friction on the Ramp

"Set μk so that the crate passes the end of the ramp at v" (afterclass `tasks/energy.js`, `rampFriction`). Opened with
`setup = { track: 'ramp', angle: 27, rider: 'crate', mass: 35, along: 4.5, speed: 0, zero: 1.2, friction: 0.05, graph: 'off', values: false }` and
`lock=track,rider,mass,start,speed,zero,landing&hide=energies,values,speed,eline,results,events,graphs`, the summary has
`parts[0].ramp = { angle: 27, slide: 9.5, drop: 4.31291, run: 8.46456, holds: false, … }` and `muK: 0.05`. The page's
answer is μk = (h − v²/2g)/Δx, checked against `parts[0].muK` (so a student who never presses Run is graded the same); a run
shows `run.marker.v`, which with that μk equals v to six figures. If the student types a μk ≥ tan θ, `ramp.holds` is true
and `run.why` says friction holds it.

### Tasks about the zero of U_g

The zero of U_g is a setting like any other (`zero` in the set-up, the lock word `zero`, the summary's top-level `zero`). Moving
it changes U_g and E everywhere by the same amount and never the motion, K or E_th (`test/t-physics.js`). For goal tests
about the zero, the rider's `start` carries `K`, `Ug` and `E` at the start, from the zero as it is now (they do not follow the
clock). The afterclass tasks `zeroPick` (put the zero so that U_g at the start is a given value, positive or negative),
`zeroTotal` (put the zero so that E = 0 for a cube that is already moving: it then turns back on the zero line) and `zeroRamp`
(the zero fixed somewhere unusual, U_g values quoted from it, set the start for a speed) read `zero`, `start.Ug`, `start.E`
and `start.y`. Example: `zeroTotal` opens with `setup = { track: 'valley', rider: 'ice', mass: 4.5, height: 5.3, speed: 6, zero: 0, friction: 0, graph: 'off' }`,
`lock=track,rider,mass,start,speed,friction,landing&hide=energies,eline,height,results,events,graphs`; the answer is the zero
at 5.3 + 6²/(2 × 9.8) = 7.137 m, where `start.E` is 0 and a run has `run.turned.y` = 7.137.

The U_g = 0 tag is drawn after the track and the rider, so a track that rises through the zero line never covers it.

### Symbols in words the student reads

The force of gravity is F_G everywhere (the arrow, the NOW table, the normal-force graph, the cards). Cards and status lines
on the canvas are typeset by `Renderer.rich` (F_N, F_G, f_k, μk, E_th, U_g, K_rot, v⊥: a label subscript upright, a variable's
italic); panel notes by `Panel.segs` (text and KaTeX pieces); hover titles, which cannot typeset, by `Panel.plain` (Unicode
subscripts, or words). `test/t-scene.js` runs every track and rider and checks that no underscore reaches the student.

### Holding a stepper

⏭ (the clock on 1/30 s) and the event stepper's ◀ ▶ keep going while held, with the mouse, a finger or the keyboard (Enter or
Space on the focused button): one step at once, the first repeat after 0.4 s, then 8 a second, about 11 a second after 1.5 s
of repeating; they stop on release, when the pointer leaves the button, when the window loses focus, and at the end of the run
or the last (first) event. A quick click is one step: the press steps, and the click that follows it does nothing (a click with
no press before it, `detail` 0, steps once). The buttons are found by their `data-hold` name, so the re-render after every step
does not end the hold. `Hold` takes an injectable clock; `test/t-scene.js` holds it on a fake one. The number boxes' native
arrows are hidden by the bundle's shared stylesheet (as in every bench built from it); their arrow keys step, and a held arrow
key repeats (the box is not rewritten while it is focused and being typed in).
