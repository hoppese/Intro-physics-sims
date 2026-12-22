# Circular Motion sources

`circular-motion/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files in
`src/` joined in filename order. **Edit the files here, never the bundle**, then from the repo root:

    sh tools/circular-motion/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/circular-motion/build.sh test   # tests only

A failing suite stops the build. Then open `circular-motion/?v=<new number>` (the browser caches hard).

| File | Classes | Job |
| --- | --- | --- |
| `10-math.js` | `V`, `V3`, `Angle`, `Fmt` | 2D and 3D vectors (z up), degrees, number formatting. |
| `20-scenes.js` | `Situation` → `Puck`, `FlatCurve`, `BankedCurve`, `Conical`, `Vertical`, `Ferris`, `Orbit` | The seven situations, each a small exact model with its own settings; `now()` gives the moment shown (position, velocity, acceleration, every force, the circle's r̂, t̂, ẑ). |
| `50-camera.js` | `Camera` | Perspective camera orbiting a target: drag turns, Shift+drag (two fingers) pans, wheel or −/+ zooms; set views 3D / Top / Side and, on a curve, Follow; where the cross-section inset has been dragged to. |
| `55-renderer.js` | `Renderer` | The scene through the G3 kit, the arrows, labels placed clear of each other, the cross-section on a curve, the note across the top. |
| `60-sim.js` | `Sim` | Which situation, its settings, the clock, what is drawn, the camera; `config()` / `restore()`. |
| `66-task.js` | `TaskParams`, `TaskSetup`, `TaskRules`, `Task`, `BenchSummary` | Task mode (`?task=1`): see "Task mode" below. |
| `70-panel.js` | `UI`, `Panel`, `Link` | The panel, the force table (ΣF_r beside m v²/r), the key speeds; the share link. |
| `80-component.js` | `Component` | The page controller: canvas, frame tick, pointer and keys, the task messages. Not covered by the node tests. |

## Stages (`65-stage.js`) and Hide forces
`stage=N` in the address shows only what a class has reached: 1 going around (one situation, velocity and acceleration,
no word about forces), 2 forces toward the center, 3 or nothing the whole bench. An **All controls** button shows the rest
and goes back. `Stage.FROM` says from which stage each control is there, `has('word')` asks it. Which Bridge opens which
stage: `docs/STAGED-CONTROLS.md`. Tests: `test/t-stage.js`.

**Hide forces** hides the forces and what follows from them, not the acceleration, which has its own button. A link with
`hide=1` opens with both off (predict first): Acceleration brings the arrow alone, Show forces brings both. Only a graded
task that hides the forces also hides the acceleration and its button (`show=acceleration` gives it back).

## Tests

| Suite | Covers |
| --- | --- |
| `t-physics.js` | Each situation's numbers against the closed forms. |
| `t-scene.js` | Every situation, variant, road, view and switch draws without error, labels never cover each other, the note keeps off the cross-section, the share link round-trips. |
| `t-view.js` | The view: a pan keeps the scene under the pointer, `lock=view` stops it, the view never touches the summary, the set-up or `changed`; the inset stays on the canvas and above the buttons wherever it is dragged, labels and the note keep out of it, it goes home on a set view; the car scenes' 3D view puts the centre on the car's left with the car heading in (and Follow keeps it so); at t = 0 no arrow ends off the canvas or under the buttons, in every situation. |
| `t-task.js` | Task mode: the address and set-up codes, every lock path (slider, typed box, road and variant chips, Circular speed, set views, code, the catch-all), show / hide, Reset, a saved set-up put back, the summary of the three after-class tasks, labels clear in those tasks, and that without `task=1` nothing changes. |

## Task mode (bench task protocol, version 1)

Circular Motion follows `docs/BENCH-TASKS.md`. With `?task=1` it opens for one task; without it nothing below happens.
The bench never grades: it tells the page what is on it, and the page's goal checks decide.

### The address

| parameter | Circular Motion |
| --- | --- |
| `task=1` | Task mode. The situation is fixed (the menu becomes a title). Gone from the ☰ menu: All sims, Share link. Added: **Reset the task** (back to the task's set-up) and **Open the full bench (ungraded)** (a new tab). ↺ by the clock still only puts the clock back to zero. |
| `setup=` | base64url (UTF-8) of the share link's settings, either as JSON `{ "s": "banked", "variant": "loop", "road": "dry" \| "wet" \| "icy", "mass": 1200, "radius": 45, "speed": 15, "bank": 20, "length": 1.2, "angle": 30, "bottomspeed": 6.6, "height": 400, "view": "3d" \| "top" \| "side", "hide": 1, "values": 0 }` or as the share link's own query text (`s=banked&road=icy&...`, a whole share link works too). `s` is one of `puck`, `flat`, `banked`, `conical`, `vertical`, `ferris`, `orbit`; each takes only its own settings (as on the panel), in the panel's units (the orbit's `height` in km and `speed` in km/s), clamped to the sliders' ranges. Missing or unreadable: the bench as the address opened it is the set-up. |
| `allow=` | Read and ignored: nothing can be added to this bench. |
| `lock=` | Settings by their share-link names: `mass`, `radius`, `speed`, `bank`, `length`, `angle`, `bottomspeed`, `height` (the bench's own keys `m`, `r`, `v`, `L`, `vb`, `alt` work too). Words: `road`, `variant`, `settings` (every setting), `view` (no turning, panning, zooming or set views; the cross-section can still be dragged out of the way), `all`. A locked setting shows as plain text; a locked road or variant shows as text beside the situation's name. Every change is also checked as a whole against the locks (`Task.guard`, run on every refresh) and taken back with "That is fixed for this task." if it breaks one, whatever made it. |
| `show=` / `hide=` | `forces` (the arrows, the force table, the Hide-forces button), `values` (numbers on the arrows), `velocity`, `acceleration`, `components`, `axes` (the Show chips; hidden ones lose their chip), `table` (the "Why it goes round" table), `keys` (the read-outs that would answer a task: v_max, v_design, r = L sinθ, F_N top and bottom, √(g r), √(5 g r), v_circ, v_esc, and the Circular speed button; the notes across the top then give no speed either), `clock` (Run, ↺, step, speed, and Space), `note` (the paragraph under the picture). Hide wins over show. |

Unknown parameters and words are ignored. Without `task=1`, `?setup=` (either form) opens the open bench on that set-up, with nothing locked.

### Messages

Only in task mode and only inside a frame. To `window.parent` (target `*`), each with
`{ source: 'bench', v: 1, lab: 'circular-motion' }`:

- `ready`, once; `size { width, height }`: the card (`[data-bench-card]`) whenever it changes.
- `state { state, setup }`: the summary below, and `setup` (the bench now, as a JSON set-up code), after `ready`, on any
  change (at most five a second, only if the summary changed), when a run starts, pauses or ends, and in answer to `get`.
- `event { name, data }`: `run-start`, `pause`, `run-end` (`data.why`), and the moment the motion leaves its circle
  during a run, named as `run.why` below (`cut`, `skid`, `slack`, `left-the-track`, `crash`, ...; `data.what` is the note).

From the parent (only `event.source === window.parent`, with `{ source: 'task', v: 1 }`): `get`, `reset`, `run`,
`pause`, and `load { setup }` (a saved set-up replaces the bench if it keeps the task's locks; Reset still goes back to
the task's own set-up).

### The state summary

SI units throughout (the orbit's height in m and speed in m/s), six significant figures. There is one part, id 1.

```
{ lab: 'circular-motion', v: 1, g: 9.8,
  parts: [ { id: 1, kind: 'puck'|'car'|'ball'|'rider'|'satellite', situation, variant?, road?, muS?, muK?,
             mass, radius, speed, bank, length, angle, bottomspeed, height } ],      // the situation's own settings
  derived: {
    onCircle, center: {x,y,z}, R, r: {x,y,z}, v: {x,y,z}, speed, a: {x,y,z},     // z up; the object now
    forces: [ { kind, sym, by, F: {x,y,z}, mag, r, z | t } ],                    // r: part toward the centre; z (up), or t
    net: {x,y,z}, sumFr, mv2r, ar, sumFz | sumFt,                                //  (along the path) on a vertical circle
    // and per situation (from the settings, whatever the clock says):
    puck:     T, cut, period            flat:    fNeeded, fMax, skids, vmax, period
    banked:   N, fNeeded (+ down the bank, toward the centre), fMax, slides: 'up'|'down'|null, vDesign, thetaDesign, period
    conical:  radius, speedNeeded, T, period
    vertical: vTopMin, vBottomMin, makesIt, vTop, pullBottom, pullTop          // pull: the string's or track's push, inward
    ferris:   NTop, NBottom, vTopMax, period
    orbit:    height, vCirc, vEsc, bound, e, rp, ra, period, hitsEarth },
  run: { running, t, ended, why, status },
  changed: { count, ids: [1] or [], keys: ['speed', 'bank', 'road', 'variant', ...] } }   // since the task's set-up
```

Force kinds and symbols: `gravity` F_G, `normal` F_N, `static` f_s, `kinetic` f_k, `tension` F_T; `by` names what
exerts it ("the road", "the string", "the seat", ...; gravity: null). `run.why` is null while all is well, or one of
`cut`, `off-the-table`, `skid`, `skid-off-road`, `skid-stopped`, `slides-up`, `slides-down`, `slack`, `left-the-track`,
`lap-bar`, `crash`, `escape`, `off-the-view`. Note: on a banked curve that cannot hold the car, `forces` still lists the
friction it would need (as the panel does); use `fNeeded`, `fMax` and `slides` for goal tests.

### A worked goal test

"Set the bank so the car needs no friction" (`bankedNoFriction` in afterclass `tasks/circular.js`): a car at 18 m/s on
an icy curve of radius 60 m, bank 4°, everything but the bank locked. Most important first:

```js
checks: [
  { id: 'unchanged', counts: false, rule: { above: 'changed.count', value: 0 }, msg: 'You have not changed anything yet. …' },
  { id: 'shallow', rule: { fn: (s) => s.parts[0].bank >= s.derived.thetaDesign - 1 },
    msg: ['The road still has to grip the car: look at the friction f_s in the table. Which way does it point …', '…', '…'] },
  { id: 'steep', rule: { fn: (s) => s.parts[0].bank <= s.derived.thetaDesign + 1 }, msg: [ … ] },
]
```

At 4° the summary has `parts[0].bank` 4, `derived.thetaDesign` 28.8557 (tan θ = v²/(g r) = 324 / 588), `fNeeded`
positive (down the bank) and `slides: 'up'`, so `shallow` fails and the student reads the first message. At 29° the
bank is within 1° of 28.86°, `fNeeded` is −34 N (0.3% of m g, up the bank), and every check passes.

## Holding a stepper

`src/05-step-hold.js` is a copy of `tools/step-hold.js` (keep the two identical): a ± button marked `data-hold` keeps
stepping while it is held (docs/CONVENTIONS.md, "Holding a stepper keeps it going"). `test/t-hold.js` checks it with a
fake clock; `build.sh` runs it with the other tests.

## The view

Drag on the picture turns the view, Shift+drag (or two fingers) slides it with the pointer, the wheel (in a frame,
a pinch or Ctrl+wheel) zooms. A set view (3D, Top, Side) takes away the turn, the zoom and the pan. None of this is part of
the set-up, the summary or `changed`: only the name of a set view can come in a set-up code (`view=3d|top|side`), and a
pan never does.

On the two car scenes the 3D view is from behind the car where it starts, a little above and 20° off straight
behind, so the centre of the circle is on its left and it drives into the screen: the way the cross-section shows it.
**Follow** (a button on a curve, off by default, not on a phone) keeps the camera there as the car goes round, so the
two pictures always agree. The cross-section (home: top left, since the car starts on the right) can be dragged
anywhere on the canvas; it stays above the buttons, the labels and the note keep out of its way, it keeps its place
through changes, runs and resizes, and a set view or a new situation puts it home (Follow leaves it where it is).
