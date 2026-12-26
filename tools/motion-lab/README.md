# Motion Bench

One-dimensional kinematics, plus free fall and projectiles: match a graph (drive the cart or sketch the graph), two cars
on one road, program the motion piece by piece, the motion diagram, toss a ball, launch a ball.

- `src/*.js` the bench (10 numbers, 20 the motion itself, 30 the Sim state, 50/55 drawing, 66 bench tasks, 68 the weekly sprint, 70 the panel and
  the share link, 80 the component); `markup.html` the page around the canvas.
- `build.sh` runs `test/t-kin.js`, `test/t-scene.js`, `test/t-task.js`, `test/t-hold.js`, `test/t-sprint.js`, `test/t-steer.js`, `test/t-lever.js` and `test/t-stage.js`, then writes the bundle `motion-lab/index.html`
  (never edit the bundle by hand). `build.sh test` runs the tests only.
- Share links: `?activity=…` with full-word keys (see the comment above `Link` in `src/70-panel.js`).

## Steering the cart (Match the graph, Drive the cart)

Seth, 2026-12-20: in graph matching the student steers **one** quantity and matches a graph of a **different** one
(setting vₓ to trace a v–t target is only tracing). "Steer with" in the panel picks one control at a time (`Sim.steer`):

- **Position (drag)**: drag the cart (let go and it stops). The only way the cart can be dragged.
- **Velocity**: the Throttle lever, ±1.5 m/s in 0.05 steps.
- **Acceleration**: the Pedal lever, −1 to +1 m/s² in 0.05 steps. vₓ and x come from adding up aₓ exactly. The cart starts
  rolling at the target's first velocity (a pedal cannot jump to it), and a held pedal keeps its setting through ↺, so a
  student can set it before ▶ Run. At an end of the track the cart stops (vₓ = 0, aₓ reads 0) until pushed away; never faster
  than 1.5 m/s. The score's tolerance is 1.2 times the usual for the pedal (`SCORE_LOOSE`): a half-second late start on "Slow
  down and come back", then a steady −0.1 m/s², scores 83 %.

### The lever (Seth, 2026-12-26)

Throttle and Pedal are one control: a lever centered on zero, with ▶ Run, the way back to zero (■ Stop or Release) and Hold
beside it. Right is positive, left negative; turning around is one motion through zero. Let go and it **springs back**: the
throttle in 0.1 s (`Driver.RETURN`, a smooth fall of vₓ), the pedal at once (vₓ has no jump).
Asked for zero (■ Stop, ↓, 0, a click on 0), the throttle is at zero at once, as ■ Stop always was.

- **Holding a value**: click the scale (or click the track quickly); Shift as the lever is let go; the Hold button (a second
  finger on it works too); → and ←, one 0.05 step a press, about 8 a second held down; − and +. The panel then says
  "holding +0.50 m/s". A new push, 0, ↓, ■ Stop, a click on 0, the end of the track or the end of the run ends the hold.
  A throttle held before ▶ Run, also after a finished run, is kept for the run.
- **Lever: Stays** (`?lever=stay`, read in every mode, tasks too) is the behavior before that day: the lever stays where it is
  put, and holding → or ← changes vₓ at 0.2 m/s² (the pedal steps by 0.05). A student may switch; it is never a change to a task.
- The rules are in `Sim` ("the lever"), the pointer and keys in `80-component.js`, the tests in `test/t-lever.js`.

Choosing a target picks its pairing: an x–t target is steered by velocity, a v–t target by acceleration (the menu says so
under each name). Any other pairing can still be chosen in the open bench; a same-quantity one says it is "just tracing".
`?drive=x|v|a` (or `position`, `velocity`, `acceleration`) in the address chooses the steering after the target; the
share link writes it. The weekly sprint uses the same pairing for every graph (x–t by the Throttle, v–t by the Pedal; the
cart cannot be dragged) and shows no switch.

## Bench tasks (bench task protocol, version 1)

Motion Bench follows `docs/BENCH-TASKS.md`. With `?task=1` it opens for one graded task; without it nothing below happens
and the bench is exactly the open bench. The bench never grades: it tells the page around it what the student has done, and
the page's goal checks decide.

Two things are called "task" here and they are kept apart: `Sim.task` is the Match activity's choice of **drive** or
**sketch** (part of the bench); a **bench task** is a graded question from the page (`src/66-task.js`, where everything
is named `Bench…`).

### The address

| parameter | Motion Bench |
| --- | --- |
| `task=1` | Bench-task mode. Gone: the activity menu and every preset menu (graph to match, cars setups, motion-diagram cases), the drive/sketch and sketch-x/v switches, the acceleration/velocity-pieces switch, the toss and launch game chips, the target kind chips, ↻ New target, All sims and Share link. The menu keeps Info, **Reset the task** (back to the task's set-up), Open the full bench (ungraded, a new tab) and Submit bug. `simAPI.preset` refuses. |
| `setup=` | base64url of JSON (UTF-8). Either the plain form below, or the share link's query (`activity=cars&preset=bus`, with or without the address in front). Missing or unreadable: the bench as it opened is the set-up. Without `task=1`, `?setup=` alone opens the open bench on that set-up. |
| `allow=` | `piece` (a program piece) is the only thing that can be added. `allow=` (empty) or `allow=none`: nothing (the + Add a piece button goes). Absent: anything. |
| `lock=` | Words: `all` (nothing in the set-up may change), `gravity` (g), `time` (the cars' Time shown), `pieces` (no piece added or removed), `remove` (no piece of the set-up removed; one the student added may go), `position` (every x0, y0, launch height H), `velocity` (every v0, piece v, launch speed and angle), `acceleration` (every a), `duration` (every piece's Δt). Part ids, any case: `A`, `B` (the cars), `start` (a program's start), a piece's number (`3`), `cart` (the motion-diagram cart), `ball` (a free toss or launch). One setting of a part: `B.a`, `3.d`, `start.x0`, `ball.speed`. A fixed setting shows as a plain value (dashed, grey), with no box or slider; the launch's vₓ and v_y boxes are fixed unless both speed and angle are free. What defines the task itself (the activity, the target to match, drive or sketch, the game and its target, acceleration or velocity pieces) never changes in a task. |
| `drive=` | Match only: how the cart is steered, `x` (drag), `v` (throttle) or `a` (pedal), or the words `position`, `velocity`, `acceleration`. Overrides the set-up's `drive`; without either, the target's own pairing (x–t: velocity, v–t: acceleration). Fixed for the task: the Steer with switch is not shown and another steering is taken back. |
| `show=` / `hide=` | `meet` (the cars' worked meeting, its "When and where they meet" heading, and the status line's "they meet at…"), `facts` (each piece's Δvₓ, Δx, vₓ after), `totals` (t_total, Δx, v_end), `signs` (the motion diagram's signs and turning note), `now` (the "At t =" read-outs), `score` (the Match score box), `clock` (Run, ↺, step, speed), and the picture switches `hints` (Slope & area), `dots`, `arrows`, `values`. Hide removes a switch and turns it off; show turns it on; hide wins. |

Unknown parameters and words are ignored. Every change, whatever made it (a box, a slider, a chip, a key, a share link
applied by code, `Sim` methods), passes one catch-all (`BenchTask.guard`, run on every refresh): the set-up is compared
with the last lawful one by `BenchRules.lawful`, and a change that breaks a lock is taken back with "That is fixed for
this task." in the note under the canvas. Driving, sketching, tossing, launching and the clock are the student's work,
not changes to the set-up.

### The plain set-up form

```
{ "activity": "cars",    "cars":    { "A": { "x0", "v0", "a" }, "B": { "x0", "v0", "a" }, "time" } }    (or { "preset": "bus" })
{ "activity": "program", "program": { "build": "a" | "v", "x0", "v0", "pieces": [ { "id": 1, "a", "d" } … ] } }
                                                                    (velocity pieces: { "id", "v", "d" }; at most 6)
{ "activity": "diagram", "diagram": { "x0", "v0", "a" } }            (or { "case": "turn" })
{ "activity": "match",   "match":   { "task": "drive" | "sketch", "target": "there-back" | { own target }, "sketch": "x" | "v", "drive": "x" | "v" | "a" } }
{ "activity": "toss",    "toss":    { "game": "free" | "shelf" | "meet" | "planet", "g", "seed", "y0", "v0", "h", "H" } }
{ "activity": "launch",  "launch":  { "game": "free" | "cliff" | "target" | "race", "g", "seed", "entry", "H", "speed", "angle", "D", "h" } }
```

A match `target` is a name from the target menu, or the task's own graph: `{ "kind": "x" | "v", "x0", "pieces": [ { "d", "v",
"a" } … ] }`, built as the menu's targets are (`v` sets the velocity at a piece's start, optional after the first; `a`
optional, 0). It is refused (the bench keeps its target) unless it has 1–6 pieces, each at least 0.5 s, 2–20 s in all, |vₓ| ≤
1 m/s, |aₓ| ≤ 0.6 m/s², and the whole motion stays on the track: the match graphs' axes are fixed (x 0–5 m, vₓ ±1 m/s). The
summary then says `target: 'custom'`; the plain form gives the graph back. The menu (and a task's fixed label) shows it as "Your
target"; the share link leaves it out. "Drive the graph" (afterclass `tasks/motion.js`) gives every student their own.

Any of these may also carry `"values": false` (numbers off the track). Sections may be partial: what is missing stays
as the bench has it. Numbers are clamped to each box's range. Give program pieces ids (1, 2, 3 …): the checks and the
locks name them, and removing a piece does not renumber the others. Toss and launch keys are the share link's own
(`h` is the shelf or the meeting height, `H` the roof, cliff, tower or launch height); their targets are made exactly
as a share link makes them.

### Messages

Only in a bench task and only inside a frame. To `window.parent` (target `*`: nothing in them is secret), each with
`{ source: 'bench', v: 1, lab: 'motion-lab' }`:

- `ready`, once.
- `size { width, height }`: the bench's card (`[data-bench-card]`) in CSS pixels, whenever it changes.
- `state { state, setup }`: the summary below, and `setup`, the bench as it is now in the plain form (base64url), for the
  page to save and send back with `load`. Sent after `ready`, when anything changes (at most five a second, only when
  the summary changed), at once when a run starts, pauses or ends, and in answer to `get`.
- `event { name, data }`: `run-start`, `pause`, `run-end` (`data.t`), `scored` (a drive run finished or a sketch
  checked: `data.pct`), `try` (a scored or practice toss or launch: `data.tries`).

From the parent (only `event.source === window.parent`, with `{ source: 'task', v: 1 }`): `get`, `reset`, `run`,
`pause`, and `load { setup }` (a saved set-up; refused if it breaks a lock; Reset still goes to the task's own set-up).

### The state summary

SI units, six significant figures, ids as in the set-up. The values in `derived.now` are at the clock's time `run.t`.

```
{ lab: 'motion-lab', v: 1, activity: 'cars' | 'program' | 'diagram' | 'match' | 'toss' | 'launch',
  options: cars { time } | program { build } | match { task, target, kind: 'x'|'v', sketch, drive: 'x'|'v'|'a' (driving) | null, T }
           | toss { game, g, target } | launch { game, g, target, entry },
  parts: cars [ { id: 'A'|'B', kind: 'car', x0, v0, a } ]
         program [ { id: 'start', kind: 'start', x0, v0 }, { id: 1, kind: 'piece', a, d } … ]     (or v, d)
         diagram [ { id: 'cart', kind: 'cart', x0, v0, a } ]   match [ { id: 'cart', kind: 'cart', x0 } ]
         toss [ { id: 'ball'|'A'|'B', kind: 'ball', y0, v0 } ]   launch [ { id, kind: 'ball', x0, y0, vx, vy } ],
  derived: {
    now: [ { id, x, v, a } ]                    (toss: { id, y, v, a }; launch: { id, x, y, vx, vy, ax, ay })
    cars:    meet { times: [...], xs: [...], inside, tangent, always, closest: { t, gap } | null },
             stops { A: t | null, B: t | null }, end: [ { id, x, v } ]        (at the end of the time shown)
    program: T, end { x, v }, dx, jumps, turn { t, x } | null,
             pieces: [ { id, t0, t1, v0, v1, a, dv, dx, x1 } ]
    diagram: signs { v: '+'|'-'|'0', a }, how: 'speeding up'|'slowing down'|'steady'|'turning'|'at rest', turn
    match:   match { result: { pct, rms, coverage } | null, live, short, recorded, sketched, checked,
                     pieces: [ { n, t0, t1, rms, bias, samples } ] }     (each piece of the target; bias = yours − target)
    toss / launch: game { scored, last, tries, hits } (scored/last: { hit, pct, err, seen, v0, guess, pick }),
             top, tAir (free), range (free launch), pick (race) },
  run: { running, t, T, ended, reached, speed },
  changed: { count, ids: [...], keys: ['B.a', '3.d', '4.added', '2.removed', 'time', 'g'] } }     (since the task's set-up)
```

A Match result exists only for a finished run (drive) or a checked sketch; driving is not a change to the set-up.

### A worked goal test

"Catch the bus" (afterclass `tasks/motion.js`): a runner at 6.5 m/s (car A at x = 0) and a bus 30 m ahead pulling away
at 0.45 m/s² (car B). The student sets Time shown to the moment the runner first reaches the bus; only the time can
change (`lock=A,B`), and the bench's own answer is hidden (`hide=meet`). The page's checks, most important first:

```js
checks: [
  { id: 'unchanged', counts: false, rule: { above: 'changed.count', value: 0 }, msg: 'You have not changed anything yet. …' },
  { id: 'early', rule: { fn: (s, V) => get(s, 'options.time') >= busMeet(V) - busTol(V) },
    msg: ['Watch the end of your run: has the runner reached the bus yet when the clock stops?', '…', '…'] },
  { id: 'late', rule: { fn: (s, V) => get(s, 'options.time') <= busMeet(V) + busTol(V) },
    msg: ['Your run goes on past the moment the runner first reaches the bus. …', '…', '…'] },
]
```

By hand: 6.5 t = 30 + 0.225 t², so t = (6.5 − √(6.5² − 2 · 0.45 · 30)) / 0.45 = 5.77 s (the bench's `derived.meet.times`
says 5.76639 and 23.1225). With Time shown at 7 s, `options.time` is 7, `late` fails, and the student reads "Your run goes on
past the moment the runner first reaches the bus. Watch the x–t graph: where do the two lines first cross?". At 5.77
s every check passes.

## The Weekly Sprint (`?sprint=1`)

`src/68-sprint.js`. Only with `?sprint=1` in the address does the bench call the sprint board
(`https://board.sethhopper.com`, the course repo's `intro-physics-i/board/`); without it nothing changes and nothing is
sent. It asks `GET /api/now?drill=motion-lab`; if the board cannot be reached or Motion Bench never was a Weekly Sprint,
one quiet line says "No graph-matching sprint this week" and the bench is as usual. Otherwise a Weekly Sprint panel
shows when it closes (Friday 5 p.m. New York time, with the time left), this week's nickname (made by the board, new
each week, cannot be changed), the claim code, the bronze goal (or "Bronze earned this week") and Start.

- **Practice only**: after the Friday 5 p.m. close (until Monday), or when Motion Bench was an earlier week's sprint,
  the panel says so; the sprint runs the same way and nothing is joined, started or sent.
- **Link to My grade**: a signed link token from the grade service (`?link=` in the address, taken out of the address
  at once; or the thin shell's `init` message field `boardLink`, from a Moodle parent only) is sent with join; the
  board then hands back the student's linked token, which is kept instead. Without one the sprint is anonymous.

- A sprint lasts the event's seconds. Its graphs are generated (`SprintGen`, deterministic from a seed drawn at Start):
  10 s each, x–t and v–t in turn, one of each difficulty in every three, on the track with 0.4 m to spare,
  |vₓ| ≤ 0.8 m/s. Every graph is steered by a different quantity from the one it shows (Seth, 2026-12-21: "always
  moving one of the 3 and trying to match one of the other 3"; never velocity on a v–t graph, and the cart is never
  dragged):
  - **x–t graphs, steered by velocity (the Throttle)**: the star targets' kinds of motion (steady, wait-walk-wait,
    out-wait-back, two speeds, start-cruise-stop, speeding up, turn around …), every vₓ on the throttle's 0.05 m/s
    steps, |aₓ| ≤ what holding an arrow key gives (0.2 m/s²), no piece shorter than 1 s.
  - **v–t graphs, steered by acceleration (the Pedal)**: made for the pedal: vₓ never jumps; every aₓ on the pedal's
    0.05 m/s² steps and gentle (≤ 0.3 m/s², a change of push ≤ 0.3 m/s²); no piece shorter than 1.5 s. 1 star: one push,
    push then coast, brake to a stop; 2 stars: start-cruise-stop, speed up then ease off; 3 stars: turn around, out and
    back, two pushes. The cart starts rolling at the graph's first vₓ, and the pedal is released at each new graph.
  `test/t-sprint.js` checks 7,200 graphs; drives 2,400 v–t graphs with the pedal (a careful driver: 100 % on every
  one; a student 0.3 s late at every change of slope: at least 80 %; half a second late: worst about 70 %, average
  about 87 %) and the x–t ones with the throttle (at least 85 %); and checks that no graph is steered by its own quantity.
- Each graph is shown for a moment (2.5 s for the first, 1.5 s after each, with the last one's %), then its clock runs
  and the student drives it once with its control (the Throttle or the Pedal, or the arrow keys). Run,
  Pause, ↺, slow motion, Space and every menu choice are off until the sprint ends; the graph being driven when time
  runs out is dropped.
- Score: the total of the match percentages; matched = 80 % or better. The end shows the score, graphs matched, best
  this week, bronze, and the board (Top score: as many rows as the board sends, today `top` with gold and silver, soon
  `podium` with three, and then the player's own row from `board.me` { place, of } when they are not on it; Most
  improved gold and silver, how many earned bronze, class total, players; never anyone else's place).
- The player's token is kept in this browser (`localStorage`, key `motionLabSprintToken`; in memory if storage is
  blocked). `?board=http://localhost:PORT` points at a local board, only when the page itself is on localhost or
  127.0.0.1. Never inside a bench task (`?task=1`).

## Stages (`?stage=N`, `67-stage.js`)

`stage=N` in the address shows only what a class has reached: 1 position and velocity (no word about acceleration: two
graphs, the x–t targets, the throttle), 2 acceleration (the a–t graph, the pedal, Slope & area and the other switches,
slow motion), 3 launches and other planets, 4 or nothing the whole bench (also the menu of activities, and step). The
**All controls** button shows the rest, and goes back. `Stage.FROM` says from which stage each control is there;
`sim.has('word')` asks it. A Weekly Sprint has no stages. Which Bridge opens which stage: `docs/STAGED-CONTROLS.md`.
Tests: `test/t-stage.js`.

## Holding a stepper

`src/05-step-hold.js` is a copy of `tools/step-hold.js` (keep the two identical): a ± button marked `data-hold` keeps
stepping while it is held (docs/CONVENTIONS.md, "Holding a stepper keeps it going"). `test/t-hold.js` checks it with a
fake clock; `build.sh` runs it with the other tests.
