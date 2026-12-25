# Circuit Bench sources

`circuit-lab/index.html` is a generated bundle. Its script is the files in
`src/` joined in filename order. **Edit the files here, never the bundle's
script**, then run:

    sh tools/circuit-lab/build.sh        # tests, then rebuild the bundle and the variants
    sh tools/circuit-lab/build.sh test   # tests only

If a test suite fails, nothing is rebuilt. The build replaces only the script. The page markup (toolbar, side panel,
Info and dialogs) lives in the bundle itself; change it there, following the
bundle-editing notes in `docs/CONVENTIONS.md`.

## What lives where

| File | Classes | Job |
| --- | --- | --- |
| `06-frame-fit.js` | `FrameFit` | The canvas height in a page's frame of fixed height (same file as in `forces-lab`). |
| `10-elements.js` | `P`, `Element` and one subclass per part (`Wire`, `Resistor`, `Capacitor`, `Inductor`, `Battery`, `AcSource`, `Switch`, `ThrowSwitch`, `Ground`, `Meter` → `Voltmeter`, `Ammeter`), `ELEMENTS`, `Trace` | A part owns its geometry, its move / rotate / flip, the branch it contributes to the solver, its live state and its share-link token. `Trace` is the run of samples a graph draws. |
| `20-circuit.js` | `Circuit` | The parts plus the wire network, and every edit: add, move, reshape, delete, wire routing, clean-up, encode / decode. |
| `30-solver.js` | `Solver`, `Solution` | Nodal analysis over a `Circuit`, and the answer it hands back (node voltages, branch currents). |
| `40-history-view.js` | `History`, `View`, `Fmt` | Undo / redo snapshots; pan-zoom window and coordinate conversions; number formatting. |
| `45-presets.js` | `PRESETS` | The preset circuits, as share-link strings. |
| `50-painters.js` | `Painter` and one subclass per part, `Draw`, `PAINTERS` | How each kind of part is drawn. |
| `55-renderer.js` | `Renderer`, `GraphPainter` | Lays out labels, paints the bench and the graph (docked under the circuit, or enlarged over it). |
| `60-workbench.js` | `Scope`, `Simulation`, `Workbench` | `Scope` records ΔV and I for every part, for the Probe variant (off in the main sim). The clock (backward-differentiation steps up to fourth order, restarted at first order after any jump: see *The clock* below) and what the user is doing to the circuit: selection, probe, notices, history, automatic view. |
| `62-gestures.js` | `Gesture` → `PanGesture`, `PinchGesture`, `WireGesture`, `MoveGesture`; `PointerTool` | Mouse and touch input. |
| `64-examples.js` | `WorkedExample`, `ShareLink` | Worked-example text built from the live circuit; share URLs, and `cover=readings` and `names=3:wires,5:person`. |
| `65-stage.js` | `Stage` | `?stage=1` to `3`: which control appears when (docs/STAGED-CONTROLS.md, with the link of every page). |
| `66-task.js` | `TaskParams`, `TaskSetup`, `TaskRules`, `TaskPhysics`, `BenchSummary` | Task mode (`?task=1`): the address, the setup code, what the student may change, the state summary. See *Task mode* below. |
| `70-panel.js` | `Panel` | Everything the side panel and menus show. |
| `80-component.js` | `Component` | The page controller: wires DOM events to the classes above. |

Nothing in files 10–45 touches the canvas or the DOM, which is what lets
`test/` run them under plain node.

## The clock

`Simulation.advance()` moves time in steps of `DT` (2 ms), each cut into
`cuts` equal steps so that the fastest swing the circuit can make (its AC
sources, or `sqrt(nL nC / (Lmin Cmin))`) gets `FINE` (150) steps a period, up
to `FINEST` (32) cuts. Capacitors and inductors discretise a step through
`Element.stepFormula(env, values)`: backward differentiation of order
`env.order` (absent: 2), or order 1 when `env.first` is set.

- `Simulation.since` counts steps since the last jump (`jolt()`, `reset()`,
  a change of `cuts`). The first `RESTART` (2) are first order and are taken
  by `Simulation.start()` as `START` (16) short backward-Euler steps, after
  which each part is told the step it has behind it is a whole one
  (`stepFrom(live)`). Then the order climbs 2, 3, `ORDER` (4).
- Order 4 is only stable for swings the step resolves, so when `pace()` had
  to cap the cuts (`resolved` false) the order stays at 2.
- Why not plain second order: it runs slow by (ω dt)²/3. That is 1 part in
  10⁴ at 300 steps a period — and a 13 % error in the current of a tank
  driven 0.1 % off resonance. Why not the trapezoidal rule: it rings on a
  decay faster than the step.
- `Solver.instant()` solves the present instant without moving time on (three
  solves at dt, 2dt, 4dt followed back to dt = 0); `Solver.commit()` hands a
  solution's values to the parts. `jolt()` uses both when the circuit changes
  under the clock.
- What the user sees is `shown = t - origin`; `t` itself only runs forward (an AC source's phase hangs on it).
  `mark()` sets the origin. `timed` (a clocked part, or a graph on) says whether the clock face is up at all, and
  `face()` — called after every edit and every graph toggle — marks t = 0 when the face comes up where there was
  none. `refresh(edited)` also marks when an edit brings a dead circuit to life. `reset()` is the ↻ t=0 button.
- A `Trace` keeps one break `[t, NaN]` wherever there was nothing to read; `GraphPainter` lifts the pen there and the
  axis range skips it.

## Turning and re-laying leads

`Circuit.rotate(el, dir)` turns a part a quarter turn about its middle and re-lays its leads; where the
turned part cannot be wired it turns end for end instead (`{swapped, reversed}`) and `el.turnEndForEnd()`
carries the charge, current or meter sign round with it. `Circuit.reshape` then calls `unjog(el, was)`:
each lead is replaced by the path with the fewest corners among `routes()` (one shortest path per direction
out of the terminal), of the same length -- or shorter where `was` (from `directLeads(el)`, taken before the
move) says the lead ran straight to the part.

A quarter turn about the middle is not its own inverse on the wires, so `Workbench.rotate` keeps a memory of
the run of turns: `spin = { circuit, id, par, seen, now }`. `seen` maps `Workbench.lies(el)` (the ordered
terminals) to the wire edges and auto-edge set of the first time the part lay that way, with the parity
`par` of end-for-end turns then; `now` is `Workbench.drawn(c)`, so any other layout change starts a new run.
Landing on a remembered position puts that wiring back, and if the parity differs turns the part end for end
(reported as a reversal for a directional part). Tests: F106.

## Wires and what is said about them

`WireGesture.drag` lays an elbow between the two ends of a drag. `Circuit.inLine(p, next)` is 1 when a wire
going from `p` to `next` leaves the end of a part straight out; the elbow with the higher `inLine` total at
its two ends is tried first, and the pointer's first direction settles a tie. `Circuit.checkPath(pts)` is the
judge of legality and its `why` names what is in the way through `nameOf(el)` / `nameIn(el)` ("R₁", "the
ground"), `through(k)` (a part's body on a grid point) and `along(e)` (a part's body on an edge). Tests: F107,
F108.

## Sources across each other

`Solver.solve` gathers, in each connected group, the ideal sources (`ri` ≤ 1 µΩ) by the pair of nodes they
join. One of each set goes into the equations; afterwards the set shares its current equally (a member that
faces the other way would be a clash, so it never gets that far). A set whose voltages differ marks the
solution `clash` and the group has no answer. A group with no answer -- a clash, or a singular matrix -- has
NaN node potentials AND NaN branch currents (`dead()`), so `Solution.current()` is NaN and the card shows "—";
`Solution.flow()` is 0, so nothing drifts along its wires; the parts keep their state (charge, current) until
the circuit can be solved again. `Solution.dead` holds the ids of such groups and `Solution.stuck(p)` asks
whether the circuit at `p` is one of them; `Ammeter.reading` uses it to answer `{ err }` (drawn "—") rather
than the 0 that `flow()` would give it. Tests: S15, F109.

## An ammeter in a short wire

`Circuit.moveOnto` tries, in order: lifting a wired ammeter out (`liftOnto`), the plain move, a quarter turn
into the wire the part was dropped across (`turnOnto`), and last, for an ammeter only, `squeezeOnto`: the
meter at two squares long about the middle of where it was dropped, along the wire or turned into it, one
step either way along the wire tried too. It is taken only if `plan` says it is spliced INTO a wire, and the
result carries `squeezed` (the gesture says "Shortened to fit this stretch of wire"). An ammeter never grows
back; a new one from the menu is four squares. Tests: F110 (and the corner case in F87).

## Parts side by side

`Circuit.crowdedBy(el, geom, all)` names the part that `el`, put at `geom`, would lie right beside: the same
way round, on the very next row (or column), and overlapping along their length -- where the two symbols and
their labels run into each other. `move` (so a drag and an arrow-key nudge), `turnOnto`, `squeezeOnto` and
`liftOnto` all refuse on it ("C₁ would be right beside it (leave a clear row between them)"). A part that
already lies beside another may slide along it or move away (only a NEW neighbour refuses; pass `all` to count
every neighbour, as the preset check does). Turning a part and loading a link are not held to it. Tests: F111.

## The page markup

The toolbar, side panel, Info and dialogs are a template inside
`circuit-lab/index.html`, not in `src/`. Change it in the bundle (print the
slice first, replace an exact string once), then run `build.sh`: the variants
are copies of the main bundle and only pick up markup changes at build time.
A full build takes about two minutes (the fuzz suite).

## Variants

`variants/<name>.js` makes `circuit-lab-<name>/`: the main bundle with that
file read in between files 10–79 and the page controller. A variant should be
a switch on a class that already exists (`probe.js` is `Scope.on = true`), with
the behaviour itself in `src/` where the tests can reach it. The page markup is
shared, so anything a variant shows is a binding the main sim leaves empty.
See `docs/circuit-lab-variants.md`.

## Adding a kind of part

1. Subclass `Element` in `10-elements.js`: give it a `type`, a share-link
   `code` and an `info` block (name, label prefix, value range, menu entry),
   override `branch()` / `shorts()` for what it does electrically, and add the
   class to `ELEMENT_CLASSES`. The Add menu, the selected-part card and the
   share link pick it up from there.
2. Subclass `Painter` in `50-painters.js` and add it to `PAINTERS`.
3. Add a test to `test/t-circuit.js` (geometry, encode / decode round trip)
   and, if it has electrical behaviour, `test/t-solver.js`.

No other file should need a `type ===` check.

## The text view (`08-text-kit.js`, `09-text-pane.js`, `76-words.js`)

For a student who uses a keyboard or a screen reader: the circuit in words above the picture, with a control for everything
that is otherwise done on the picture. It says what is joined to what (points A, B, C …), the way round from the battery,
the meters and whether current flows (the moving dots), and offers: choosing a part, every switch, joining two ends with
wire and taking wire off an end, the potential at a point, moving and turning, and the clock going forward by a chosen
time. It is closed until asked for: a **Text view** button in the header that appears only when Tab reaches it, or the
menu; remembered in the browser (`benches.textView`, shared by the benches); `?text=1` or `0` in the address decides. The
picture's own description (`Panel.scene()`) comes from the same words. The Probe variant has it too.

- `08-text-kit.js` and `09-text-pane.js` are the same files as in the Fluids and Optics Benches; `76-words.js` is this bench's part.
- Wire laid from the lists (`Words.path`, then `Workbench.drawWire`) touches no other wire or end on its way, so it joins the
  two ends asked for and nothing else; where there is no free way it says so. Taking wire off an end joins again whatever was
  joined only by way of that end. `t-words` tries this on random circuits.
- Readings come from the panel's values, so what a task or "Hide solution" hides is said as "hidden", and what a task fixes
  is not offered. Whether current flows, and which way, is said even then, as the dots show it, unless the task has `hide=current`.

## Tests

`test/load.js` loads files 06–79 into one scope and exports the classes.
`t-task` covers task mode (see *Task mode*), `t-stage` the staged controls. `t-circuit`, `t-solver`, `t-presets`, `t-bench` cover the model, the physics
(against closed-form RC / RL / RLC / AC answers), the presets and the
pointer tool. `t-fixes` holds one block per bug found by hand, so a fixed
bug stays fixed: add to it whenever a new one turns up.

`80-component.js` (the page controller: keyboard, mounting, the tab title) is not loaded by the tests. F127 in
`t-fixes` presses every handler the panel hands to the page on every preset, which catches a handler that names
something out of scope; anything else in that file has to be tried in a browser.

## Task mode (bench task protocol, version 1)

Circuit Bench follows `docs/BENCH-TASKS.md`. With `?task=1` it opens for one task; without it nothing below happens
and the bench is exactly the open bench. The bench never grades: it tells the page around it what is on the bench,
and the page's goal checks decide. The after-class tasks are in `intro-physics-i/afterclass/tasks/circuits.js`.

### The address

| parameter | Circuit Bench |
| --- | --- |
| `task=1` | Task mode. Gone: Presets, New (it becomes **Reset**: back to the task's circuit, undoable), Share link, Clear circuit, Worked example, All sims. The menu keeps Info, Reset the task, Clean up wires / circuit (unless the wiring is fixed or `hide=tidy`), Submit bug, and "Open the full bench (ungraded)" (a new tab). Presets, worked examples and clearing are refused even by code. |
| `setup=` | The circuit: a share-link string (what `?net=` takes: `b12.9-12.13@6_w12.8-12.9_...`), or base64url of JSON `{ "net": "<that string>", "ids": [..], "hide": true }`, or that JSON itself. The parts are numbered 1, 2, 3 ... in the order `net` lists them (wires are not parts), unless `ids` gives their ids in that order. A setup with a part on top of another is refused (the bench would drop it and every id after it would name the wrong part). Missing or unreadable: the circuit the bench opened with is the setup. `hide: true` starts with the readings hidden (the Hide-solution switch stays). |
| `allow=` | The kinds of part the student may add: `battery`, `ac`, `resistor`, `capacitor`, `inductor`, `switch`, `switch2` (the 2-position switch), `voltmeter`, `ammeter`, `ground`. `allow=` (empty) or `allow=none`: nothing may be added (the Add button goes). Absent: everything. Laying wire is not adding a part: see `wiring`. |
| `lock=` | Words: `values` (every typed setting of the setup's parts: R, C, L, EMF, internal resistance, amplitude, frequency), `layout` (where the setup's parts lie and which way round: no dragging, arrow keys, turning or flipping), `wiring` (what the setup's parts are wired to: no wire may be laid, moved or deleted, and no part spliced into the setup's wiring; a wire that leads nowhere may still take a part), `remove` (no setup part may be deleted), `switches` (no switch may be thrown), `view` (no pan or zoom), `all` (values, layout, wiring and remove; switches stay free, add `switches` to fix them too). Part ids (`3`: that part not at all, switch included) and one setting of one part: `3.value`, `3.ri`, `3.freq`, `3.layout`, `3.switch`. Parts the student adds are always free. A fixed setting shows as plain text, not a box; Delete, Rotate and Flip go for a part that cannot be deleted or moved; a fixed switch's button says "(fixed for this task)". Every edit is also checked as a whole against the locks (`TaskRules.lawful`, comparing the circuit with the setup) and taken back with "That is fixed for this task." if it breaks one, whatever made it (typing, keys, drags, drops, the menu, undo). |
| `show=` / `hide=` | `values` (hide: every reading on the canvas, in the card, the meter list, the graph and the probe shows "?", and the Hide-solution button and the per-meter "check" go; show: start with readings shown), `graphs` (hide: no meter graphs and no graph buttons; show: every meter graphing at the start), `undo` (the undo / redo buttons and keys), `clock` (Run / Pause and t = 0), `current` (the moving dots), `tidy` (the clean-up menu items). Hide wins over show. |

Unknown parameters and words are ignored.

### Messages

Only in task mode and only inside a frame. To `window.parent` (target `*`), each with
`{ source: 'bench', v: 1, lab: 'circuit-lab' }`:

- `ready`, once.
- `size { width, height }`: the bench card's size in CSS pixels (`[data-bench-card]`), whenever it changes.
- `state { state, setup }`: the summary below, plus `setup`, the circuit as it is now as a setup code that keeps the
  part ids (base64url JSON `{ net, ids }`), for the page to save and send back after a reload. Sent after `ready`,
  when anything changes (at most five a second, only if the summary changed), when the clock starts or stops, and in
  answer to `get`. (The open bench's old `sim-state` message is still sent as well; the page ignores it.)
- `event { name, data }`: `switch-closed` / `switch-opened` (`data.id`, `data.at`: the clock time it was thrown),
  `switch-thrown` (a 2-position switch: `data.position`), `clock-reset` (the t = 0 button), `reset` (the task reset),
  `run-start` (the clock starts: Run pressed, or something that changes with time is wired into a loop), `pause` (Pause pressed), `run-stop` (nothing left that changes with time).

From the parent (only `event.source === window.parent`, with `{ source: 'task', v: 1 }`): `get`, `reset`, `run`,
`pause`, and `load { setup }` (a saved circuit replaces the bench; Reset still goes back to the task's own circuit; one
the locks would not allow is refused).

### The state summary

Numbers are SI (ohms, farads, henries, volts, amperes, coulombs, joules, seconds), six significant figures; `null`
where there is no number (no path, no answer). Ids are the setup's and never change; a part the student adds gets a
new id. Nothing in it depends on where a part sits on the screen.

```
{ lab: 'circuit-lab', v: 1,
  parts: [ { id, kind, label: 'R₁', tex: 'R_{1}', value,          // kind: battery ac resistor capacitor inductor switch
             ri, freq, closed, position, graph,                    //   switch2 voltmeter ammeter ground; value in SI
             terminals: ['a','b'], nodes: ['n1','n3'], wired } ],  // a battery's a is its + end; switch2: a, b1, b2
  derived: {
    solved, short, clash,
    nodes: [ { id: 'n1', parts: [ids], ground, V } ],             // electrical nodes (see below); V: potential if grounded
    parts: [ { id, dV, i, V, I,                                     // dV = V(a) − V(b); i from a to b (a source: out of +)
               P,                                                  // resistor: I²R; battery: power delivered
               Rload,                                              // battery: the resistance of everything else
               Q, U, R, tau, Vfinal,                               // capacitor: charge, energy, the resistance it sees,
               U, R, tau, Ifinal,                                  //   R C, its voltage once settled; inductor: L / R ...
               reading } ],                                        // a meter: its reading (null: nothing to read)
    Req },                                                         // one battery: its Rload
  run: { running, timed, t, events: [ { k, t, name, id, ... } ] },
  changed: { count, ids: [...], keys: ['3.value', '4.added', '2.removed', '5.switch', '1.layout', 'wiring'] } }
```

- **Nodes.** Grid points joined by wire, by an ammeter (a piece of wire that reads) or by a closed switch are one
  node. Nodes are named `n1`, `n2`, ... in the order the parts (by id) and their terminals first reach them, so two
  circuits wired the same way have the same names however they are drawn. `derived.nodes[].parts` lists the parts that
  carry current into or out of the node: not a voltmeter or a ground, not an open switch, not a part with both ends on
  the one node (a shorted part, an ammeter, a closed switch). So two parts are **in series** when some node's `parts` is
  exactly those two, and **in parallel** when their `nodes` are the same pair.
- **R and tau.** `R` is the Thevenin resistance the rest of the circuit presents across a capacitor or inductor (the
  part taken out, every source turned to zero, other capacitors open and inductors as wire, switches as they are now),
  and `tau` is `R C` or `L / R`; `null` when there is no closed path (or, for a capacitor, no resistance at all). So a
  student's two resistors in series, or a resistor drawn on the other side of the capacitor, are graded on the physics.
  `Vfinal` / `Ifinal`: the capacitor's voltage / inductor's current once everything has settled, with the switches as
  they are now (`TaskPhysics.settled`).
- The live values (`dV`, `i`, `Q`, readings) are those at the clock's time `run.t`; a meter reading is the same number
  the meter shows (hidden or not).

### A worked goal test

"Make R₂ carry 1.50 mA" (`branchCurrent` in `afterclass/tasks/circuits.js`): a 9 V battery (id 1), R₁ (id 3, the only
thing the student may change) in series with R₂ = 2 kΩ (id 4) ∥ R₃ = 3 kΩ (id 5). In the page (afterclass
`engine/bench.js` rules), most important first:

```js
lock: ['layout', 'wiring', 'remove', 'switches', '1', '2', '4', '5', '6'], allow: [],
checks: [
  { id: 'unchanged', counts: false, rule: { above: 'changed.count', value: 0 }, msg: 'You have not changed anything yet. …' },
  { id: 'much',   rule: { fn: (s) => s.derived.parts.find((p) => p.id === 4).I <= 0.0015 * 1.02 },
    msg: ['Too much current flows through R₂.', 'More resistance in series … Make R₁ bigger.', '…'] },
  { id: 'little', rule: { fn: (s) => s.derived.parts.find((p) => p.id === 4).I >= 0.0015 * 0.98 }, msg: ['Too little current …', '…', '…'] },
]
```

With R₁ = 1.0 kΩ (the setup) the summary has `derived.parts[id=4].I = 0.00245455`, so `much` fails and the student
reads "Too much current flows through R₂." With R₁ typed as 2400, it is `0.0015` (and `derived.Req = 3600`,
`changed.keys = ['3.value']`) and every check passes. The same with a declarative rule:
`{ near: 'derived.parts[id=4].I', to: 0.0015, rel: 0.02 }`.

## Holding a stepper

`src/05-step-hold.js` is a copy of `tools/step-hold.js` (keep the two identical): a ± button marked `data-hold` keeps
stepping while it is held (docs/CONVENTIONS.md, "Holding a stepper keeps it going"). `test/t-hold.js` checks it with a
fake clock; `build.sh` runs it with the other tests.
