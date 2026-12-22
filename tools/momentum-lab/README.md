# Momentum Bench sources

`momentum-lab/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files in
`src/` joined in filename order. **Edit the files here, never the bundle**, then from the repo root:

    sh tools/momentum-lab/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/momentum-lab/build.sh test   # tests only

A failing suite stops the build. Then open `momentum-lab/?v=<new number>` (the browser caches hard).

| File | Job |
| --- | --- |
| `10-math.js` | `V` (2D vectors), `Fmt` (numbers, true minus, a × 10ⁿ). |
| `20-world.js` | `World`: the bodies in motion. Collisions are stiff contact springs (loading at k₁, unloading at k₁/e²), latched springs (explosions), gravity in Space, rockets. Every force is one of an equal and opposite pair, so total momentum is kept to round-off. Logs each collision with the two bodies' velocities before and after. |
| `30-presets.js` | The three worlds (`MODES`) and 18 presets; `setupOf(mode, key)`. |
| `50-view.js` | `View`: centre and scale, zoom, pan. |
| `55-renderer.js` | The canvas: track, table, space, arrows (p, P, v, F), labels placed clear of each other. |
| `57-graphs.js` | Momentum, force and energy graphs against time. |
| `60-lab.js` | `Lab`: the setup the panel and canvas edit, the World built from it, the clock, task-mode locks. |
| `66-task.js` | `TaskParams`, `TaskSetup`, `TaskRules`, `BenchSummary`: task mode (see below). |
| `70-panel.js` | `Panel` (everything beside the canvas) and `Link` (share links). |
| `80-component.js` | The page controller: pointer, wheel, keys, the frame tick, the task messages. Not covered by the node tests. |

Numerical care in the model (`20-world.js`, `60-lab.js`):

- During a collision, and just before one, each step is cut into pieces short enough for the contact spring
  (`World.fine`), so an elastic collision keeps K to about a millionth and no hit is missed between steps.
- A hit faster than the bumpers can take meets stiffer bumpers: bodies squash at most 30% of the way to their centres,
  so nothing passes through anything. Speeds are set at most 100 m/s on the track and table (1000 km/s in space).
- In space a body of radius 0 still has a core (density 20 t/m³) at which it crashes, and close passes are stepped
  finely, so two point masses never fling each other off with energy from nowhere.
- Bodies set down overlapping (typed, dragged, in a link or a task's set-up, a latched pair made bigger) are moved
  apart first; a body dragged or typed past the end of the track or the edge of the table stops at it.

Tests: `t-physics.js` (the World against closed forms, and the reliability cases above), `t-scene.js` (every preset draws, labels clear, editing,
share links), `t-task.js` (task mode, below).

## Stages (`65-stage.js`)

`stage=N` in the address shows only the controls a class has reached (stage 1 two carts, 2 kinds of collision, 3 two dimensions and the center of mass, 4 or nothing the whole bench).
An **All controls** button shows the rest and goes back. The table `Stage.FROM` says from which stage each control is there;
`has('word')` asks it. Which Bridge opens which stage: `docs/STAGED-CONTROLS.md`. Tests: `test/t-stage.js`.

## Task mode (bench task protocol, version 1)

Momentum Bench follows `docs/BENCH-TASKS.md`. With `?task=1` it opens for one task; without it nothing below happens and
the bench is exactly the open bench. The bench never grades: it tells the page around it what is on the bench, and the
page's goal checks decide.

### The address

| parameter | Momentum Bench |
| --- | --- |
| `task=1` | Task mode. Gone: the world tabs (Track, Table, Space), Presets, Share link, All sims. The menu keeps Info and Submit bug and adds **Start the task again** (back to the task's set-up) and **Open the full bench (ungraded)** (a new tab). The clock's ↺ still only puts the clock back to t = 0. Presets and worlds are refused even by code. |
| `setup=` | base64url of UTF-8, either the plain JSON form below or the query string of a share link (`mode=track&preset=equal&bodies=...`, with or without the address in front). Missing or unreadable: the bench as it opened (a preset, a share link) is the set-up. Bodies set up overlapping are set down clear of each other. |
| `allow=` | `body` (the **+ Add** button). `allow=` (empty) or `allow=none`: nothing may be added. Absent: anything. |
| `lock=` | Words: `mass` (m, and a rocket's fuel), `velocity` (v₀x, v₀y), `position` or `layout` (r₀: no typing, no dragging), `size` (R), `restitution` (e: the slider and its chips), `spring` (a latched spring's energy and release time), `rocket` (fuel, burn rate, exhaust speed, direction, firing time), `remove` (nothing in the set-up can be deleted), `view` (no pan or zoom), `all` (nothing in the set-up may change). Body ids (`b`: that body not at all) and one setting of one body (`b.vx`; settings are the JSON keys below: `m`, `R`, `x`, `y`, `vx`, `vy`, `fuel`, `rate`, `u`, `ang`, `start`). Case does not matter. A locked value shows as plain text in a dashed box, not a box you can type in; a body whose position is locked cannot be dragged, and its arrow tip is not offered when its velocity is locked. Every change is also checked as a whole against the locks (`TaskRules.lawful`) and taken back with "That is fixed for this task." if it breaks one, whatever made it. |
| `show=` / `hide=` | The canvas switches `momentum`, `total`, `cm`, `forces`, `velocity`, `paths`, `numbers` (the numbers on the arrows); `graphs` (the strip under the bench and its tabs), `table` (before → now), `bars` (the momentum bars), `values` (hide: the numbers after the start are hidden, as with Hide values, and the Hide/Show values button goes; show: shown, and the button goes), `clock` (Run, ↺, step, speed, and the space bar), `zoom` (the zoom buttons; also fixes the view). Hide removes the switch too; hide wins over show. |

Unknown parameters and words are ignored. A share link's own `hide=1` still means "values hidden" outside task mode.
Outside task mode the switch words also work, `hide=forces` or `hide=forces,numbers`: the bench opens with those **Show**
buttons off, and the student can turn them on (Bridge 36: predict which pull is bigger, then press **Forces**).

"Values hidden" (the Hide values button, a share link's `hide=1`, task `hide=values`) keeps the givens: each body's mass, v₀ and p₀, with their arrows and numbers before the start. It hides whatever gives the outcome away, from the start: the total momentum (table, bar and the P_total arrow) and the center-of-mass velocity, since momentum is kept and a stuck pair moves at v_CoM. After the start it also hides every "now" value, the momentum and force arrows, the velocity arrows' numbers and the graphs. Show values brings them all back.

The plain form (SI units; ids are the letters A to F the bench draws on each body):

```
{ "mode": "track" | "table" | "space", "preset": "equal",                 // preset: where anything not given comes from
  "e": 0.6,                                                               // track and table: 0 sticky … 1 bouncy
  "bodies": [ { "id": "A", "m": 0.5, "R": 0.05, "x": -0.8, "y": 0, "vx": 0.6, "vy": 0,
                "name": "A", "kind": "body", "rocket": { "fuel", "rate", "u", "ang", "start" } } ],
  "charges": [ { "a": "A", "b": "B", "E": 0.12, "at": 0.4 } ],            // a latched spring (an explosion), at most one
  "gravity": true, "warp": 3600, "h": 1,                                  // space only
  "tMax": 60, "view": { "x": 0, "y": 0, "w": 3.3 }, "graph": "momentum" | "force" | "energy" | "off", "axis": "x" | "y" }
```

On the track `y`, `vy` are 0 and `R` is the cart's half-length (0.09 m). Values out of range are brought into range,
nonsense gets the default, at most six bodies.

### Messages

Only in task mode and only inside a frame. To `window.parent` (target `*`), each with
`{ source: 'bench', v: 1, lab: 'momentum-lab' }`:

- `ready`, once.
- `size { width, height }`: the bench card in CSS pixels, whenever it changes.
- `state { state, setup }`: the summary below, plus `setup`, the bench as it is now in the plain form (base64url): what
  a page saves and sends back with `load`. Sent after `ready`, when anything changes (at most five a second, only if
  the summary changed), when a run starts, pauses or ends, and in answer to `get`.
- `event { name, data }`: `run-start`, `pause`, `run-end` (`data.why`: `time` or `edge`, `data.id`), `collision`
  (`data.a`, `data.b`, `data.kind`: `bounce`, `stick`, or `crash` in space; sent when the collision is over),
  `explosion` (a latched spring has finished pushing), `fuel-out` (`data.id`), `left-the-track`, `left-the-table`,
  `left-the-picture` (`data.id`). Every event also has `data.t`.

From the parent (only `event.source === window.parent`, with `{ source: 'task', v: 1 }`): `get`, `reset` (back to the
task's set-up), `run`, `pause`, and `load { setup }` (a saved set-up replaces the bench if it is in the same world and
breaks no lock; Reset still goes back to the task's own set-up, and `changed` is still counted from it).

### The state summary

Numbers are SI, rounded to six significant figures; values that are round-off next to the biggest of their kind are
0; ids are the set-up's letters and never change. Vectors are `{ x, y }` (on the track `y` is 0).

```
{ lab: 'momentum-lab', v: 1, mode: 'track', e: 0, gravity: false,
  parts: [ { id: 'A', kind: 'cart' | 'puck' | 'body' | 'planet' | 'star' | 'craft' | 'rocket', label, m, R,
             r0: {x,y}, v0: {x,y}, p0: {x,y}, K0, rocket?: { fuel, rate, u, angle, start } } ],     // as set up (t = 0)
  springs: [ { a, b, E, at } ],
  derived: {
    bodies: [ { id, label, m, r: {x,y}, v: {x,y}, speed, p: {x,y}, K, stuckTo: [ids] } ],          // now (run.t)
    P: {x,y}, K, U, heat, M, vcm: {x,y}, Pexhaust: {x,y}, Kexhaust,                                 // totals now
    before: { P, K, bodies: [ { id, m, v, p, K } ] },                                                // at t = 0
    after:  null | { t, P, K, bodies: [ { id, m, v, p, K } ] },          // once the last collision (or push) is over
    collisions: [ { kind, a, b, t0, t, sticky, before: { P, K, v: { A: {x,y}, B: {x,y} } }, after: { … } } ],  // last 10
    hits },                                                              // collisions so far in this run
  run: { running, t, ended, why: null | 'time' | 'edge', events: [ { t, name, … } ] },
  changed: { count, ids: ['B'], keys: ['B.vx', 'C.added', 'A.removed', 'e', 'spring.E'] } }        // since the task's set-up
```

`before` and `vcm` depend only on the set-up, so a goal about momentum can be checked without the student running
the bench; `after`, `collisions` and `hits` need a run. `heat` is the kinetic energy lost to squashing.

### A worked goal test

"Stop them both" (afterclass `tasks/momentum.js`): cart A (0.65 kg) moves right at 0.5 m/s; cart B (0.45 kg) comes
toward it; they stick (e = 0). Only `B.vx` is free (`lock=mass,size,restitution,remove,position,a`, `allow=`). The goal
is a total momentum of zero, so the stuck pair stops. In the page (afterclass `engine/bench.js` rules), most important
first:

```js
checks: [
  { id: 'unchanged', counts: false, rule: { above: 'changed.count', value: 0 }, msg: 'You have not changed anything yet. …' },
  { id: 'toward', rule: { below: 'parts[id=B].v0.x', value: 0 }, msg: ['Cart B is not moving toward cart A. …', '…', '…'] },
  { id: 'drifts-right', rule: { fn: (s, V) => s.derived.before.P.x <= 0.02 * V.mA * V.vA }, msg: ['After they stick, the pair still moves off to the right. …', '…', '…'] },
  { id: 'drifts-left', rule: { fn: (s, V) => s.derived.before.P.x >= -0.02 * V.mA * V.vA }, msg: ['… moves off to the left. …', '…', '…'] },
]
```

With B at −0.4 m/s: `derived.before.P.x` = 0.65 × 0.5 − 0.45 × 0.4 = 0.145 kg·m/s, more than 2% of A's 0.325, so
`drifts-right` fails and the student reads "After they stick, the pair still moves off to the right. What must the
total momentum be for the stuck carts to end up at rest?". With B at −0.72 m/s, `before.P.x` = 0.001 kg·m/s and
every check passes; after a run `derived.after.bodies[*].v.x` is 0.0009 m/s and `derived.collisions[0].kind` is
`stick`.

## Holding a stepper

`src/05-step-hold.js` is a copy of `tools/step-hold.js` (keep the two identical): a ± button marked `data-hold` keeps
stepping while it is held (docs/CONVENTIONS.md, "Holding a stepper keeps it going"). `test/t-hold.js` checks it with a
fake clock; `build.sh` runs it with the other tests.
