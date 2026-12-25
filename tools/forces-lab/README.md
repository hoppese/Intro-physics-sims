# Forces Bench sources

`forces-lab/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files
in `src/` joined in filename order. **Edit the files here, never the bundle**, then from the repo root:

    sh tools/forces-lab/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/forces-lab/build.sh test   # tests only

A failing suite stops the build. Then open `forces-lab/?v=<new number>` (the browser caches hard).
The frame (toolbar, panel, undo, share links, tape and angle tools) follows Optics Bench's.

| File | Classes | Job |
| --- | --- | --- |
| `05-step-hold.js` | `StepHold` | Holding a stepper keeps it going (copy of `tools/step-hold.js`): the zoom ± buttons, ⏭ and the ↺ ↻ turn buttons carry `data-hold="free"`. The number boxes' own arrows are hidden by the shared page CSS; their arrow keys repeat as the keyboard does (the applied force steps by 0.1 N). |
| `07-text-kit.js` | `TextKit`, `Access` | The bench-independent half of the text view: headings, lists, tables, labeled fields drawn from plain data without losing the focus; and the page's language, focus ring, live region and focus keeper. Knows nothing about forces. |
| `10-math.js` | `V`, `Angle`, `Fmt` | Vectors, degrees, number formatting (N, m/s², true minus). |
| `20-elements.js` | `Element` → `Block`, `Surface`, `Pulley`, `Anchor`; `Link` → `Rope`, `Spring`, `Push` | What can be put on the bench, as set up; rope routing over pulleys (`Rope.route`). |
| `30-scene.js` | `Scene` | The set-up; names ("Ramp 1"); links dropped with what they join; snapshot / share link. |
| `40-engine.js` | `World` | The bench in motion: contacts, the constrained solve, time steps, read-outs. |
| `45-presets.js` | `PRESETS`, `Build` | Fifteen classic problems. |
| `50-view-history.js`, `52-measure.js`, `64-share.js` | `View`, `History`, `Measure`, `ShareLink` | As in Optics Bench, in metres. |
| `55-renderer.js` | `Renderer` | The bench, free-body arrows (the course's symbols: F_G, F_N, F_T, f_s, f_k), labels placed clear of lines and blocks. |
| `60-workbench.js` | `Workbench`, `ADD_MENU` | Every change, the clock, joining things with ropes and springs, snapping blocks onto supports. |
| `62-gestures.js` | `PointerTool` | Drag, handles, joining clicks, tape. |
| `66-task.js` | `TaskParams`, `TaskSetup`, `TaskRules`, `BenchSummary` | Task mode (`?task=1`): the address, the set-up code, what the student may change, the state summary. See "Task mode" below. |
| `70-panel.js` | `UI`, `Panel` | Toolbar, clock, the selected element's card with its free-body table, block list, gravity. |
| `72-text-bench.js` | `TextBench` | The bench in words and numbers: parts, forces, motion, a run in sentences, values against time, placing things by name, typed values. Hides what the picture hides. |
| `74-text-panel.js` | `TextPanel` | The text view's page as a list of TextKit nodes, wired to the workbench. |
| `80-component.js` | `Component` | The page controller; runs the clock from the frame tick. Not covered by the node tests. |

## The model (`40-engine.js`)

- **Blocks** are particles with a size: forces act at the centre; they do not spin freely. A block takes the
  tilt of whatever it rests on, and its tilt follows two kinds of edge (set by geometry, not by torque): it **tips over** a
  table's edge or a ramp's top (once its centre is past the corner it turns about it, the corner at the middle of its
  bottom face, with no friction there; slow it tips and falls, fast it flies off nose down, and in the air it keeps its
  bottom face clear of that corner), and it **rocks over** from a ramp to the floor at the ramp's foot (`World.lean`:
  turned only as far as it can be without going into the ramp). **Surfaces** are one-sided straight faces (the side to the left of their
  direction pushes). **Pulleys** are ideal and fixed; **ropes** massless and unstretchable; **springs** obey
  Hooke's law both ways; an **applied force** is steady.
- At each instant `World.solve()` solves m a = ΣF for every block together, with the active constraints
  (contacts, sticking friction, taut ropes) as a linear system, then checks every rule (n ≥ 0, |f_s| ≤ μs n,
  T ≥ 0, a slack rope or open gap that would be violated) and fixes the worst until all hold. Static friction
  is never bigger than needed (`needless()`): where the equations allow any value (blocks side by side) it is
  zero. Answers match the closed forms to 1e-9.
- Time steps are velocity Verlet at 1/600 s (exact for steady forces; springs keep their energy). A block that reaches
  a pulley stops the clock.
- **Jolts** (`World.impacts`) are perfectly inelastic and done as impulses. A block that lands on (or hits) a surface or
  a block loses its approach speed (normal impulse J_n) and, on a rough face, also gets a friction impulse against its
  sliding, up to μk J_n and never more than stops the slide: Δv_t = −sign(v_t) min(|v_t|, μk |Δv_n|) on a fixed surface,
  shared by mass between two blocks. A rope that **jerks taut** (a slack rope pulled tight, or starting velocities a taut
  rope cannot allow, such as a table block typed moving away from its pulley) gives both ends the same impulse along the
  rope, so they leave with one speed along it (momentum along the rope is kept). Starting velocities are put right this
  way at t = 0, so no impulsive tension or normal force is ever shown. What a jolt takes from the kinetic energy is
  thermal energy (`E0 + W − E`: the energy graph and `derived.energy.Eth`). A rope that jerks taut faster than 0.05 m/s
  is noted (`World.notes`) and the bench says so under the canvas, without numbers.
- **Nothing is put inside a solid** (`Workbench.tidy`). A ramp's solid is the wedge drawn under it; any other surface has
  a 0.1 m slab behind its face; blocks are solid. A block that a drag (Shift or not), a typed x, y, size or tilt, an
  arrow key, a surface moved or turned into it, a share link, a task's `setup=` or a `load` would leave inside one is
  pushed out (a dragged or typed block by the side it came from, so it slides along the face; otherwise the shortest
  way), and onto the face, tilted with it, if that face holds things up. So a run never starts with something to pop
  out. If that would move a part the task fixes, the change is refused. (Pulleys and anchors are not solid.)
- **Nothing passes through a solid while the clock runs** (2026-12-07). The engine meets every solid whole
  (`World.solidOf`, `meet`, `meetBlock`): every face of a ramp's wedge (slope, back, bottom), every face of a slab (top,
  ends, underside), every block's whole box, tilted or not. A block meets a face while its centre is over that face (past
  an end where the face runs on into another solid, also while its lowest corner is over it), or a corner on its own
  face; the contact is real only when that is where the two shapes overlap least. Corners where one solid runs into
  another (a ramp's foot on a floor, a wall standing on one) are not corners (`World.bury`), and two solids flush where
  the block touches hold it once. Each contact is an ordinary one: a jolt on arrival (inelastic, impact friction), then a
  normal force and static or kinetic friction on that face, shown as F_N, f_s, f_k by that surface. A tick in which any
  block would move more than 3 cm is cut into smaller steps (`World.steps`), so nothing steps past a solid.
- **A wall** is a surface at 90° (facing left) or 270° (facing right), with the same contact rules as a floor: pushed into it, a
  block gets a horizontal F_N equal to the push's part into the wall, and on a rough wall static friction holds it up while
  μs F_N ≥ m g; otherwise it slides at g − μk F_N / m. Add puts a wall on the floor just past the blocks, facing them, and a level
  block dragged close is set flush against it (Shift: not). Presets `wall` (rough, held up) and `wallPush` (no friction: two
  normal forces, so it can be opened at stage 1).
- Static friction is never weaker than kinetic: a μk typed bigger than μs is also used as μs (otherwise a block would
  break free, feel more friction sliding, stop, and chatter for ever). What sticks together stops together: a slide that
  ends stops every block stuck to it by static friction (a stack on a rough floor stops as one).
- On the bench as set up, what rests on a surface or a block goes with it when that is moved, turned (handle, r, the
  turn buttons, a typed angle), stretched or resized (`Workbench.carry`); a block the task fixes in place stays.
- Not modelled: rolling, spinning by torque (tipping over an edge is geometry only), massive pulleys or ropes, speed-dependent friction, air resistance.

## Tests

| Suite | Covers |
| --- | --- |
| `t-engine.js` | Nothing through a solid while running (the back of a wedge, with and without a push; a wall from both sides at 20 m/s; 2000 N on 50 g; landing on a slope; under a table, thrown and pushed; off a table's edge at three speeds; down a ramp onto the floor; a block down a ramp into another; two tilts colliding; every preset for 6 s), each against a hand calculation. Inclines (with and without friction), stopping, Atwood, table + hanging, incline + pulley, pushed pair (third law), stacked blocks sticking and slipping, block on a wall, springs (period, energy), hanging spring, projectile, landing, pendulum, slack rope, a rope jerking taut (at the start and after going slack, against hand calculations), impact friction (fixed surface and block on block), random benches. |
| `t-presets.js` | Every preset loads exactly, runs, shares, and gives the numbers its note promises. |
| `t-task.js` | Task mode: reading the address and set-up codes, locks (words, ids, `id.setting`) on every path (typing, chips, keys, drags, handles, the catch-all), locks binding only the task's own parts (added parts free, ids never reused), allow, show / hide, Reset, a saved set-up put back, a set-up or saved set-up with a block inside a ramp put right, the state summary of both after-class tasks (forces, kinds, agents, net force, contacts, changed), labels clear of each other and of every other force's arrow in both tasks and in task 5's set-up (the f_k label once sat on the push arrow), and that without `task=1` nothing changes. |
| `t-bench.js` | Building by hand (snap, rope by clicks, springs, applied force, delete/undo), the surface handle, nothing put inside a solid on every path, the panel and renderer in every state of every preset, and no label over another label or over any force's arrow but its own (free-body arrows and the fat applied-force arrows). |
| `t-text.js` | The text view: every part described, tables against the engine, runs in sentences, building with words only, every placement clear of solids, typed values, a name on every control in every preset and stage, and that no hidden value (forces, values, motion, graphs, stages) appears in any word of it, before or after a run. |
| `t-hold.js` | Holding a stepper (a fake page and a fake clock): one click one step, a 1.5 s hold about ten, stops on release, leaving, blur, the end of the range. (Same file as the other benches'.) |

## Friction in the panel

A coefficient belongs to what is underneath: a surface, or the lower of two blocks. The card of a block lists one row for each
thing it touches ("Friction with: Floor 1, μ_s = 0.4, μ_k = 0.3"), read from the contact the engine is using (`Panel.friction`).
Its own coefficients appear only while something rests on it ("Block 2 on top"), and then they can be typed. The symbols look the
same everywhere: μ with a subscript s or k.

## Stages (`65-stage.js`)

`stage=N` in the address shows only the controls a class has reached (stage 1 forces on a block, 2 graphs, 3 friction, ramps and presets, 4 or nothing the whole bench).
An **All controls** button shows the rest and goes back. The table `Stage.FROM` says from which stage each control is there;
`has('word')` asks it. Which Bridge opens which stage: `docs/STAGED-CONTROLS.md`. Tests: `test/t-stage.js`.

## Text view (for a student who uses a screen reader)

The bench in words and tables, on the same engine (`TextBench`, `TextPanel`, `TextKit`). It is turned on by the **Text view**
button, the first stop of the Tab key (not seen until it has the focus), by the ☰ or View menu, or by `?text=1`; the choice is
remembered in the browser (`localStorage` key `benches.textView`; `?text=0` overrides it). The picture stays beside it, for
someone working along, and is hidden from the screen reader. Run gives its result at once: a sentence, then the tables.

- **It hides what the picture hides**: `bench.hidden`, `bench.noValues`, `hides('motion')`, `hides('graphs')`, and each stage's
  missing controls. Where only the numbers are hidden it says what can be seen (which way a block went, not how far). A new
  read-out needs a line in the hiding checks of `t-text.js`.
- One live region speaks for both views, only after a finished change or when a run ends (`Component.say`, `hear`), never per frame.
- In the text view the bench's single-key shortcuts (arrows, R, D, Delete, Space) are off; undo and Escape stay.
- In a task the frame follows the text view's height (the page accepts up to 4000 px).

## Task mode (bench task protocol, version 1)

Forces Bench is the first bench to follow `docs/BENCH-TASKS.md`. With `?task=1` it opens for one task; without it
nothing below happens and the bench is exactly the open bench. The bench never grades: it tells the page around it
what is on the bench, and the page's goal checks decide.

### The address

| parameter | Forces Bench |
| --- | --- |
| `task=1` | Task mode. Gone: Presets, New (it becomes **Reset**: back to the task's set-up, undoable), Share link, Clear bench, All sims. The menu keeps Info, Reset the task, Submit bug, and "Open the full bench (ungraded)" (a new tab). Presets and clearing are refused even by code. |
| `setup=` | base64url of JSON (UTF-8), either the share-link form (`Scene.encode()`, what `?lab=` takes) or the plain form `{ "els": [...], "opts": { "g": 9.8 }, "view": { "x0", "y0", "x1", "y1" }, "graph": "motion" \| "forces" \| "energy" \| null, "axis": "x" \| "y" \| "s" }`. Each element is what `Element.toJSON()` gives: `{ "t": "block", "id": 2, "x", "y", "mass", "w", "h", "vx", "vy", "muS", "muK" }`, `{ "t": "surface", "id", "x", "y", "angle", "length", "muS", "muK" }`, `{ "t": "push", "id", "on", "F", "angle", "rate" }`, `rope { from, to, via, slack }`, `spring { from, to, k, rest }`, `pulley { x, y, r }`, `anchor { x, y }`. Give every part an id: the checks name them. Missing or unreadable: the bench as it opened (a preset, a share link) is the set-up. |
| `allow=` | Add-menu keys: `block`, `floor`, `ramp`, `wall`, `ceiling`, `pulley`, `anchor`, `rope`, `spring`, `push`. `allow=` (empty) or `allow=none`: nothing may be added (the Add button goes). Absent: everything. |
| `lock=` | Words: `gravity` (g), `mass`, `friction` (μs, μk of surfaces and blocks), `velocity` (starting vx, vy), `size` (block w, h; surface length; pulley r), `layout` (x, y of everything; a surface's angle and length: no dragging, nudging or handles), `remove` (nothing in the set-up can be deleted), `view` (no pan or zoom), `all` (nothing in the set-up may change). Part ids (`3`: that part not at all) and one setting of one part (`3.angle`, `3.rate`, `2.mass`, `1.muK`; the setting names are the JSON keys above, matched without regard to case). **Locks bind only the parts the task's set-up starts with**: a part the student adds (as `allow=` lets them) is theirs to change, move and remove, whatever the words say; `gravity` and `view`, which are not about a part, hold for everything. A part the student adds never takes the id of a set-up part, even one they deleted. A locked setting shows as a plain value, not a box; its chips, handle, Delete, Copy and turn buttons go. Every change is also checked as a whole against the locks (`TaskRules.lawful`, the same rule) and taken back with "That is fixed for this task." if it breaks one, whatever made it. |
| `show=` / `hide=` | `forces` (the arrows and force table; hidden also removes the Show-forces button), `values` (numbers on the arrows), `graphs` (the strip under the bench), `fbd`, `grid`, `components`, `trails` (View-menu switches), `tools` (tape and angle), `undo`, `clock` (Run, reset, step, speed), `motion` (a, v, net-force read-outs, and the summary's "Everything is in equilibrium"). Hide removes the switch too; hide wins over show. In task mode `hide=` is only this list: the share link's `hide=1` ("open with the forces hidden") does not apply, so a task that hides the graphs does not also hide its forces. |

Unknown parameters and words are ignored.

### Messages

Only in task mode and only inside a frame. To `window.parent` (target `*`: nothing in them is secret), each with
`{ source: 'bench', v: 1, lab: 'forces-lab' }`:

- `ready`, once.
- `size { width, height }`: the bench card's size in CSS pixels, whenever it changes (the page sizes its frame to it).
- `state { state, setup }`: the summary below, plus `setup`, the bench as it is now in share-link form (what a page
  saves, to put back after a reload). Sent after `ready`, when anything changes (at most five a second, only if the
  summary changed), when a run starts, pauses or ends, and in answer to `get`.
- `event { name, data }`: `run-start`, `pause`, `run-end` (`data.why`: `pulley` or `gone`), `left-the-bench`
  (`data.id`, `data.what`).

From the parent (only `event.source === window.parent`, with `{ source: 'task', v: 1 }`): `get`, `reset`, `run`,
`pause`, and `load { setup }` (a saved set-up replaces the bench, with the clock at zero; Reset still goes back to the task's own
set-up; a saved set-up the task's locks would not have allowed from its own set-up is refused and the bench stays as it is).

### The state summary

Numbers are SI, rounded to six significant figures; ids are the set-up's and never change.

```
{ lab: 'forces-lab', v: 1, g: 9.8,
  parts: [ { id, kind: 'block', label: 'Block 1', mass, r0: {x,y}, v0: {x,y}, w, h, tilt, muS, muK },
           { id, kind: 'surface', label, sort: 'floor'|'ramp'|'wall'|'ceiling'|'surface', a, b, angle, slope, length, muS, muK },
           { id, kind: 'push', label, on, F, angle, rate, vec: {x,y} },  rope { from, to, via, slack },
           spring { from, to, k, rest },  pulley { r0, radius },  anchor { r0 } ],
  derived: {
    bodies: [ { id, label, mass, gone, r: {x,y}, v: {x,y}, speed, a: {x,y}, net: {x,y},        // net = m a
                forces: [ { kind, sym, by, F: {x,y}, mag, angle } ],                           // one per kind and agent
                contacts: [ { with: id, sliding: bool, slip: m/s } ] } ],                     // what it touches now
    ropes: [ { id, T, taut } ], springs: [ { id, stretch, F } ], energy: { K, Ug, Us, Eth, W } },
  run: { running, t, ended, why, events: [ { t, id, what } ] },
  changed: { count, ids: [...], keys: ['3.F', '4.added', '2.removed', 'g'] } }               // since the task's set-up
```

Force kinds and symbols: `gravity` F_G (by: null, the Earth), `normal` F_N, `static` f_s, `kinetic` f_k, `tension`
F_T, `spring` F_sp, `applied` F. `by` is the id of what exerts it (a surface, another block, a rope, a spring, the
push). The values are those at the bench's clock time `run.t` (at the set-up, t = 0).

### A worked goal test

"The crate (block 2) slides at constant velocity": the push must equal kinetic friction while the crate moves. In the
page (afterclass `engine/bench.js` rules), most important first:

```js
checks: [
  { id: 'unchanged', counts: false, rule: { above: 'changed.count', value: 0 }, msg: 'You have not changed anything yet. …' },
  { id: 'still', rule: { above: 'derived.bodies[id=2].speed', value: 0.02 },
    msg: ['Nothing is moving yet: constant velocity is not the same as at rest.', '…', '…'] },
  { id: 'speeding', rule: { fn: (s, V) => { const b = body(s, 2); return vec.along(b.net, b.v) <= 0.02 * 0.3 * V.m * 9.8; } },
    msg: ['The crate is still speeding up: which way is the net force?', '…', '…'] },
]
```

With the push 20 N on a 4.5 kg crate on μk = 0.3: `derived.bodies[id=2].forces` has `kinetic` with F = ⟨−13.23, 0⟩
and `applied` ⟨20, 0⟩, `net` = ⟨6.77, 0⟩ along `v` = ⟨1.4, 0⟩, so `speeding` fails and the student reads "The crate
is still speeding up: which way is the net force?". With the push 13.23 N, `net` is ⟨0, 0⟩ and every check passes.
