# Rotation Bench sources

The Physics 1 bench for rotational motion: torque, moment of inertia, rotational kinematics, rotational kinetic
energy, **angular momentum and its conservation**, rolling without slipping, and static equilibrium. One bench,
three scenes that share one look and one set of controls:

| Scene | What is on it | What it is for |
| --- | --- | --- |
| **Turntable** | a platform (disk, ring or rod) on an axle, seen from above; weights on it that can slide in or out; a ring or disk dropped onto it; forces pushing at a point and an angle; axle friction | τ = r F sin θ, τ_net = I α, I of point masses and shapes and their sums, θ ω α graphs, ½ I ω², L = I ω kept when the weights slide (the spinning chair) and when the ring lands (a rotational "collision": L kept, K lost) |
| **Ramp** | up to four objects (solid disk, hoop, solid sphere, hollow sphere, an ice block that slides) let go together, one per lane; a sand pit at the end of the floor catches them | the race, a = g sin θ / (1 + c), v = R ω, energy split between moving and spinning; skidding when the ramp is too steep for its grip |
| **Beam** | a beam on one pivot or two supports (the left one a pin, its force F_pin; a right one a roller, its force a normal force F_N), loads on it, forces pulling it, and the point P that torques are taken about | ΣF = 0 and Στ = 0, support forces, torques about any point; out of balance it tips |

### 2D and 3D

A **2D / 3D** toggle (top right of the picture) shows the same bench either way; 2D is the default and is unchanged.
Students' coordinates are the same in both: x and y in the plane of the 2D picture, z out of its page (⊙ = +z,
⊗ = −z, x̂ × ŷ = ẑ). On the turntable z is the axle, pointing up; on the ramp and beam it points toward whoever looks
at the 2D picture. The 3D view is a perspective camera drawn through the shared G3 kit (`tools/g3-kit.js`, inlined
by `sim-script.py apply`): drag to orbit, Shift+drag to pan (the scene under the pointer stays under it; a set view or ⟲ takes the pan away), scroll (or − / +) to zoom, ⟲ to reset, and three set views per scene —
turntable: **Tilted**, **Above** (the 2D view), **Edge on**; ramp and beam: **Tilted**, **Front** (the 2D view),
**Along z**. Depth cues: a fading floor grid, soft shadows, drop lines (a tilted force, the hovering ring), far
things dimmer and thinner, cone heads that show whether an arrow points at you or away, an x y z triad.

- **Turntable**: the platform on a post. ω⃗ and L⃗ (on one side of the axle) and τ⃗_net and α⃗ (on the other) are drawn
  parallel to it, each to a scale fixed for the run, all meeting one level just above the hub: one pointing up
  starts there, one pointing down ends there, so none hides under the platform. τ⃗_net ∥ α⃗ always; L⃗ keeps its length
  while ω⃗ grows when the weights slide in or shrinks when the ring lands. The **r × F** switch draws, for the picked
  force (or the first): r⃗ from the axle, F⃗, the parallelogram they span, the angle θ, a curl from r⃗ toward F⃗ (the
  fingers) round τ⃗ = r⃗ × F⃗ (the thumb), and for a tilted force the part of τ⃗ along the axle (dashed), the only part
  a fixed axle lets act. A force can be tilted out of the platform's plane (`tilt`, −80° to 80°).
- **Ramp**: the lanes go back into the page; each object's ω⃗ = ⟨0, 0, −ω⟩ along its axle (into the page when it rolls
  to the right). Forces on a rolling object are drawn in 2D only. The sand pit is drawn in both views; an object in it
  sinks in a little and pushes up a small heap of sand (drawing only), and in 2D the sand's push on it is F_sand.
- **Beam**: a beam on its supports with its forces; with **r × F** on, each force's torque about P as a vector along z,
  side by side, and Στ⃗; a picked load or force gets r⃗ from P and the right-hand curl.
- In 3D a press on the canvas picks and any drag orbits (Shift+drag pans): parts are moved in 2D or by typing.
- **On a phone** (a canvas narrower than 480 px, 2D and 3D; Seth, 2026-12-07) only the essential labels show: ω and τ_net
  with their values, object and load names, the ramp's θ and the sand; forces, weights, L and α by their symbols alone;
  support names, the beam's name, lever arms, r × F's θ and τ_z not at all. A tap on a part (or on the platform, ramp or beam)
  shows its labels in full; a second tap on it, or a tap on empty bench, puts them away. A notice that would run into the
  buttons at the top goes under them and wraps. Wider canvases are as before. Each label says what it belongs to (`of`) and
  how it reads on a phone (`lite`); `Renderer.thin()` applies it.
- The panel adds ω⃗, L⃗, τ⃗_net, α⃗ as ⟨x, y, z⟩; a picked force's card gives r⃗, F⃗ and τ⃗ = r⃗ × F⃗; the beam's torque
  column becomes τ⃗ as ⟨0, 0, τ⟩; a picked ramp object gives ω⃗.

`rotation-lab/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files in
`src/` joined in filename order. **Edit the files here, never the bundle**, then from the repo root:

    sh tools/rotation-lab/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/rotation-lab/build.sh test   # tests only

A failing suite stops the build. The first build makes the bundle from Circuit Bench's (`markup.py --create`).

| File | Classes | Job |
| --- | --- | --- |
| `10-math.js` | `V`, `Angle`, `Fmt` | Vectors, degrees, number formatting (true minus, never e-notation, `r6` for the summary). |
| `20-setup.js` | `SHAPES`, `SCENES`, `Setup` | The one set-up format: fields and limits for every setting and part, `normalize` (clamps everything), share codes, labels ("Weight 1", "Load A"), `diff`. |
| `30-turntable.js` | `Turntable` | The platform in motion. |
| `32-ramp.js` | `RampRace` | The race, phase by phase. |
| `34-beam.js` | `Beam` | Statics, and tipping when out of balance. |
| `40-presets.js` | `PRESETS` | Nineteen presets, each with a one-line note; five open in 3D. |
| `50-view.js` | `View`, `History` | Metres to pixels; undo. |
| `52-camera.js` | `V3`, `Camera` | 3-vectors; the 3D view's orbit camera and its set views. |
| `55-renderer.js` | `Renderer` | The three scenes; labels placed clear of each other (Forces Bench's placer) and of lines: every arrow, axis and outline (circles, arcs, polygon edges, the kit's tubes and surfaces in 3D) is kept in `lines`, and a label crossing them costs `LINE_COST` per px; a label still left on a line gets a dark plate under it; ⊙/⊗ marks drawn, never typed. |
| `56-renderer3d.js` | `Renderer3D` | The same scenes in perspective (G3 kit), with the vectors of turning; reuses the label placer. |
| `57-graphs.js` | `Graphs` | θ ω α / I L K (turntable), speeds / energy (ramp), torque bars / tilt (beam). |
| `60-lab.js` | `Lab` | The page's state: set-up, world, clock, editing, drags, task rules, **the state summary**. |
| `62-pointer.js` | `Pointer` | What a press and a drag on the canvas mean. |
| `64-link.js` | `TaskLink`, `Protocol` | URL parameters (share links and tasks) and the postMessage protocol. |
| `70-panel.js` | `UI`, `Panel` | Scene tabs, presets, parts, the card, the read-outs, the Info overlay. |
| `80-component.js` | `Component` | The page controller (canvas, frame tick, events, messages). Not covered by the node tests. |

## The model

- **Turntable.** State: angle θ and angular momentum L about the axle; ω = L / I(t) at every instant, with
  I = I_platform + Σ m r² (+ the dropped ring once landed). I_platform = ½MR² (disk), MR² (ring), ML²/12 (rod, L = 2R).
  An applied force pushes at a spot fixed in space (a hand on the rim) at a fixed angle θ to the radius, so its torque
  r F sin θ is steady while it is on. Axle friction is a steady torque against the spin that holds the platform still
  at rest unless the applied torque is bigger. Weights slide along their radius on a smooth (cosine) curve; the
  forces that move them point at the axle, so L does not change and K = L²/2I rises. The ring lands at an instant
  without spinning: L just before = L just after, K drops. L changes only by ΔL = τ Δt, done exactly; θ is the area
  under ω(t) by Simpson's rule on 1/600 s steps (exact while I is steady); every event falls on a step boundary.
- **Ramp.** I = c m R² (c = ½, 1, ⅖, ⅔; the ice block slides with no friction). It rolls without slipping while
  μs ≥ c tan θ / (1 + c): a = g sin θ / (1 + c), α = a / R, static friction f_s = c m a. Otherwise it skids:
  a = g (sin θ − μk cos θ), α = μk g cos θ / (c R). Kinetic friction is never stronger than static (Seth, 2026-12-07): a μk
  typed bigger than μs is set to μs when it is committed (Enter or leaving the box, never while typing), lowering μs below μk
  brings μk down with it, and the canvas says so in a short note; a set-up (link, task, `load`) with μk > μs is read with μk = μs.
  The motion still never uses a μk above μs, as a backstop (otherwise it would push a skidding object back up the ramp). On the level floor a skidding
  object is dragged into rolling, then rolls on into a **sand pit** at the end of the floor (length max(0.6 m, 0.3 L),
  starting where the old end stop was). From where its centre reaches the sand it slows at a steady rate and stops after
  d = v² / (2 × 12 m/s²), at least 0.1 m and never further than the pit allows (it always ends inside the pit); v and ω
  reach zero together. Its kinetic energy there becomes heat in the sand; heat from skidding is kept apart, and
  U + K moving + K spinning + heat from skidding + heat in the sand = the energy it started with, exactly. The race
  is decided at the finish line (the foot of the ramp), before the sand; the run ends when every object is at rest.
  Every object's centre starts the same distance D up the slope from where it meets the
  floor, so one shape ties with itself whatever its mass or size. Each phase has steady accelerations, so the motion
  is exact, with phase ends solved from their quadratics.
- **Beam.** Positions x are measured along the beam from its left end. Loads are points on the beam's line; beam and
  loads are one rigid body. One support is a pin; with two, the left is a pin and the right a roller; supports only
  push. The pin's force is called **F_pin** everywhere (picture, table, torque bars, summary): it can push sideways as
  well as up, so it is not a normal force. A roller's force (straight up) and the floor's are normal forces, F_N. In balance the support forces come from ΣF = 0 and Στ = 0. Out of balance the beam turns about the support it
  still rests on (I_P α = τ, Runge-Kutta on 1/1200 s steps), the pivot's force is M_tot a_cm − ΣF, and it stops when an
  end reaches the floor (the floor then shares the load).
- Not modelled: air resistance, rolling resistance, bending, the loads' own height on the beam, a beam sliding off.

## URL parameters

| Parameter | Meaning |
| --- | --- |
| `preset=<key>` | a preset (its scene follows): `chair`, `ringDrop`, `spinUp`, `angled`, `spinDown`, `combo`, `whichWay`, `speedSlow`, `lStays`, `alongR`, `tilted` (these five open in 3D), `race`, `sizes`, `slideRoll`, `skid`, `seesaw`, `plank`, `walkOut`, `angledPull` |
| `scene=turntable\|ramp\|beam` | that scene's first preset |
| `lab=<code>` | a set-up someone built (share link), same format as `setup=` |
| `hide=1` | values hidden (predict first) · `values=0`: arrows without numbers |
| `t=<s>` | run straight to that time and stop there (0 to 60 s) |
| `graph=<tab>` | `rotation`, `spin` (turntable); `race`, `energy` (ramp); `torques`, `tilt` (beam); `off` |
| `sel=<id>` | open with that part picked (`scene`: the platform, ramp or beam) |
| `view=3d` | open in 3D (absent or `2d`: the 2D view, as before) · `cam=tilt\|flat\|edge` or `cam=yaw,pitch[,zoom]` (degrees) |

## Stages (`?stage=N`, `65-stage.js`)

`stage=N` in the address shows only what a class has reached: 1 spinning (θ, ω, α and the platform), 2 torque, moment of
inertia and rolling (r × F, Forces, Lever arms, I and K, the other graphs, zoom, slow motion), 3 angular momentum and
balance (L and its graph, sliding weights, Add and Delete), 4 or nothing the whole bench (also the scene tabs and presets,
2D and 3D, the platform's shape, g, undo, step). The **All controls** button shows the rest, and goes back.
`lab.has('word')` asks `Stage.FROM`; `lab.vis('L')` minds it too. Which Bridge opens which stage:
`docs/STAGED-CONTROLS.md`. Tests: `test/t-stage.js`.

In a task, with or without a stage, a choice that is fixed (Disk, Ring, Rod; Earth, Moon, Mars) shows only what it is.

## Task protocol, version 1 (docs/BENCH-TASKS.md)

- `task=1`: hides the scene tabs, the preset menu, the share link and "All sims"; adds **Start over** (back to the
  task's set-up). The scene is always locked in a task.
- `setup=<code>`: base64url of the set-up JSON below (`Setup.encode`).
- `allow=` kinds the student may add. Turntable: `weight`, `drop`, `force`. Ramp: `disk`, `hoop`, `sphere`, `shell`,
  `block`. Beam: `support`, `weight`, `force`. Absent: everything.
- `lock=` part ids, one setting of one part (`f1.F`, `w1.r`: that part can then not be deleted either), or words. Turntable: `platform` (shape, M, R), `omega0`, `friction`, `slide`. Ramp: `ramp` (all four),
  `angle`, `length`, `friction` (μs and μk). Beam: `beam` (L, M, h), `supports` (move, add or remove), `pivot` (P).
  Everywhere: `gravity`, `view` (no pan, zoom or orbit, and the camera stays put), `dimension` (no 2D/3D toggle; put `view=3d` in the link to fix it in 3D), `all`. A locked part cannot be dragged, typed into or deleted.
- `show=` / `hide=` words: switches `cross` (r × F), `forces`, `motion`, `arms` (lever arms), `values`; and `graphs`, `vectors` (arrows),
  `table` (turntable before/after table), `omega`, `L`, `I`, `K`, `tau`, `alpha`, `theta`, `supports` (support forces),
  `torques` (beam table), `balance` (the beam's "Balanced" / "Not balanced: it tips ..." line, which becomes "Will it balance? Press ▶ Run."), `times` (race times), `energy`, `pivot` (P), `mass`. A hidden word stays hidden (its switch goes too).
- Messages to `window.parent` (only with `task=1` and in a frame), each `{ source: 'bench', v: 1, lab: 'rotation-lab', ... }`:
  `{ type: 'ready' }` then `{ type: 'state', state, setup }` (`setup`: the bench now as a set-up code, for the page to save);
  `{ type: 'size', width, height }` (the card, `[data-bench-card]`, at the start and whenever it changes); states while something changes (at most five a second, and at
  once when a run starts, pauses or ends); events `run-start`, `paused`, `run-end`, `landed` (the ring; with
  `before` and `after`: I, omega, L, K), `stopped` (turntable stopped by friction, or a ramp object come to rest in the sand,
  with `id`), `finish` (ramp, with `id`), `tipped` and `settled` (beam). From the parent, `{ source: 'task', v: 1, type }`
  with `get`, `reset`, `run`, `pause`, and `{ type: 'load', setup }` (a student's saved work back on the bench; refused if it is
  another scene or breaks a lock; Start over and `changed` still go from the task's set-up).
- Every change, whatever makes it (typing, chips, drags, add, delete, undo, `load`), goes through one catch-all (`Lab.lawful`)
  that refuses what breaks a lock or adds a kind not allowed. With `hide=values` the graphs are hidden too (they carry
  numbers and the faint rest of the run) unless the link also says `show=graphs`.

### The set-up format (presets, share links, tasks)

    { "v": 1, "scene": "turntable", "g": 9.8,
      "platform": { "shape": "disk", "M": 4, "R": 0.5 }, "omega0": 2.5, "fric": 0, "slide": { "at": 1.5, "dur": 0.6 },
      "parts": [ { "kind": "weight", "id": "w1", "m": 2, "r": 0.55, "ang": 0, "to": 0.15 },
                 { "kind": "drop", "id": "drop", "shape": "ring", "m": 1.5, "R": 0.4, "at": 1 },
                 { "kind": "force", "id": "f1", "F": 6, "r": 0.5, "dir": 90, "pos": -90, "at": 0, "dur": 2.5 } ] }
    { "v": 1, "scene": "ramp", "g": 9.8, "ramp": { "angle": 15, "length": 2, "muS": 0.6, "muK": 0.5 },
      "parts": [ { "kind": "disk", "id": "r1", "m": 1.2, "R": 0.12 } ] }
    { "v": 1, "scene": "beam", "g": 9.8, "beam": { "L": 4, "M": 20, "h": 0.5 }, "pivot": 2,
      "parts": [ { "kind": "support", "id": "s1", "x": 2 }, { "kind": "weight", "id": "w1", "m": 30, "x": 0.4 },
                 { "kind": "force", "id": "f1", "F": 50, "x": 4, "dir": 90 } ] }

Angles in degrees, counter-clockwise positive. A weight's `ang` and a force's `pos` say where around the axle; a
force's `dir` is the angle θ from the radius to the force (τ = r F sin θ). A weight slides from `r` to `to` (same:
it stays). Everything is clamped to its field's range; unknown keys and kinds are dropped; given ids are kept.

### The state summary

    { v: 1, lab: 'rotation-lab', scene, preset (key or null), view: '2d' | '3d', camera? { view, yaw, pitch, zoom } (3D only), g,
      parts:    [ { kind, id, name, ...its quantities in SI } ],         // turntable: the platform first, with its I
      settings: { ... },                                                  // the scene's own settings
      derived:  { ... },                                                  // see below
      run:      { running, t, ended, order? },                            // order: ramp finishing order (ids)
      changed:  { count, ids } }                                          // setting groups and part ids changed since the set-up

- **turntable** `derived`: `I, omega, L, K, alpha, tau_net, theta (rad), turns`; `torques: [{ id, kind: applied|friction, tau, on }]`;
  `vectors: { omega, L, alpha, tau_net }` as [x, y, z] (along z);
  `start: { I, omega, L, K }` (t = 0); `drop: { at, done, before, after, K_lost }` and `slide: { at, until, done, before, after }`
  (null if none; worked out from the set-up, `done` says whether this run has reached it); `end` (when the run ends).
  Parts: platform `{ shape, M, R, I }`, weight `{ m, r, r_to, angle_deg, I }`, drop `{ shape, m, R, at, I }`,
  force `{ F, r, angle_deg, position_deg, tilt_deg, at, duration, torque, r_vec, F_vec, tau_vec }` (torque is τ_z, what turns it; tau_vec = r_vec × F_vec).
- **ramp** `derived.objects: [{ id, rolls, a, alpha, friction, friction_kind, mu_needed, t_bottom, v_bottom,
  now: { s, v, omega, omega_vec, K_trans, K_rot, U_g, heat_skid, heat_sand, in_sand, finished, t_finish } }]`, `predicted_order`. Parts `{ kind, lane, m, R, c, I }`.
- **beam** `derived`: `balanced`, `tips` (`{ about, way: cw|ccw }` or null), `lifts`, `supports: [{ id, type: pin|roller, sym, x, Fx, Fy }]`,
  `forces: [{ id, kind: gravity|support|applied|floor, sym, x, Fx, Fy, torque, tau_vec }]` (`sym`: the force's symbol as on the bench, `F_pin` for the pin, `F_N,2` for a roller, `F_N,floor`, `F_G,beam`, `F_G,A`, `F_1`; `kind` stays `support` for both supports) (torques about P; tau_vec = [0, 0, torque]), `pivot_x`, `net_torque`,
  `net_force`, `angle_deg`, `omega`, `alpha`. Parts: beam `{ L, M }`, support `{ x }`, weight `{ m, x }`, force `{ F, x, angle_deg }`.

Numbers are rounded to six significant figures; ids never change from one message to the next.

### A worked goal test: "make the turntable spin at 2.4 rad/s after the ring drops"

Open with the disk and the ring fixed and ω₀ = 2.5 rad/s (L = 1.25 kg·m²/s; the answer is ω₀ = 2.4 × 0.74 / 0.5 = 3.552 rad/s):

    ?task=1&lock=platform,drop&allow=&setup=eyJ2IjoxLCJzY2VuZSI6InR1cm50YWJsZSIsImciOjkuOCwicGxhdGZvcm0iOnsic2hhcGUiOiJkaXNrIiwiTSI6NCwiUiI6MC41fSwib21lZ2EwIjoyLjUsImZyaWMiOjAsInNsaWRlIjp7ImF0IjoxLjUsImR1ciI6MC42fSwicGFydHMiOlt7ImtpbmQiOiJkcm9wIiwiaWQiOiJkcm9wIiwic2hhcGUiOiJyaW5nIiwibSI6MS41LCJSIjowLjQsImF0IjoxfV19

The page's checks, most important first (the same function is run in `test/t-scenes.js`):

    const goal = (st) => { const d = st.derived.drop;
      if (!d) return { pass: false, say: 'The ring has gone: start over.' };
      if (!st.changed.ids.includes('omega0')) return { pass: false, say: 'Change how fast the platform spins at the start.' };
      if (Math.abs(d.after.omega - 2.4) > 0.05) return { pass: false, say: d.after.omega < 2.4 ? 'After the drop it spins too slowly.' : 'After the drop it spins too fast.' };
      if (!d.done) return { pass: false, say: 'Press ▶ Run and watch it land.' };
      return { pass: true }; };

(`allow=` empty allows nothing to be added; leave it out to allow everything.)

## Tests

| Suite | Covers |
| --- | --- |
| `t-physics.js` | τ⃗ = r⃗ × F⃗ against hand calculations (⟨0, 0, 4⟩, the sign flip when F reverses, zero for F along r, a 50° tilt) and 200 random forces (⊥ r, ⊥ F, size r F sin θ); a tilted push spins it up with τ_z / I; α⃗ along ω⃗ while speeding up, against it while slowing (sampled through a run that reverses); L⃗ the same vector through the slide and the drop while ω⃗ changes. I of each shape and of a combination; τ = r F sin θ, α = τ/I, θ ω under steady α, coasting, work = τΔθ; two forces' net torque; axle friction (stopping time and angle, holding still, beating it); L kept to 1e-12 through the slide, both ways, θ against a fine sum; L kept and K lost when a ring or disk lands; the goal example's numbers; the recording and rewinding; ramp a for each shape ((2/3) g sin θ for the disk), s = ½at², v = Rω, energy kept while rolling, K_rot/K_trans = c, race order and finish times, ties, the ice block, skidding (the μs needed, its a, rolling again on the floor, heat); beam support forces (seesaw, plank 633 N / 347 N, an angled pull), Στ = 0 about any point, ΣF = 0, a rod let go (α = 3g/2L, pivot force Mg/4), tipping (energy kept, stop angle, floor force).; the sand pit (the four presets and 160 random ramps on three planets: every object stops inside the pit, over at least 0.1 m and several frames, never before the finish line, the sand takes exactly the kinetic energy it came in with, no skidding heat made in the sand, the stop event at its time; finish times unchanged). |
| `t-scenes.js` | The set-up format (clamping, ids, bad codes); every preset loads, shares, runs to an end, has a small summary, no derived quantity of exactly 1, and gives the numbers its note promises; task parameters (allow, lock, show, hide, t, sel, scene, graph, share links); the message protocol (ready, get, reset, run, pause, events, at most five states a second, stable ids); the README's goal test; undo, redo, add, remove; μk never above μs (set-ups, links, tasks, `load`, typing μk or lowering μs, with the note; presets unchanged; undo). |
| `t-3d.js` | The 2D/3D toggle keeps the bench and the clock; share links and tasks carry the view and camera (old links open in 2D); `lock=dimension` and `lock=view`; every preset draws in 3D from every set view, picked, hidden, running, ended; no label over another in 3D for the vector presets and others at four sizes and zooms and three views, r × F on and off; on screen x right, y up, z at the viewer from the 2D direction; the axis vectors drawn the way their signs say and to scale; the pointer picks and orbits without moving anything; hidden values leave no number on the 3D canvas.; labels kept off lines: every preset in 2D, the three set views and two hand-turned views at 560×400 and 900×520, under 3% of labels left on a line or object, none across more than 45 px of lines, each of those on a plate; on a phone (360 × 257 and 440 × 320, every preset in 2D and the three set views) at most 9 labels, at most 3 with a value, none over another, under 4% on a line and each of those plated; a tap opens a part's labels, a second tap or empty bench closes them (only on a phone); the summary does not depend on the canvas size. |
| `t-bench.js` | The panel, canvas and graphs draw in every state of every preset; no canvas label over another or over the clock and zoom boxes, at 560×400, 900×520, 700×450 at 50% and 250%, picked or not, lever arms on, values off, running; dragging weights, force tips and tails, loads, supports, P and the ramp; locked parts stay put; hidden values leave no number on the canvas or in the read-outs; `hide=balance` turns the beam's balance line into "Will it balance?"; F_pin everywhere for the pin (summary `sym` and `type`, the 2D picture, 3D torques, torque bars, table, cards), F_N for a roller and the floor; the sand pit in the picture at three sizes, every object drawn inside it, the energy line puts all of a rolling disk's energy in the sand. |
| `t-view.js` | Shift+drag pans the 3D view: the point under the pointer moves exactly with it in every preset and set view; a set view, ⟲ and a new preset take the pan away (framing keeps it); a limit; turning after a pan turns about the panned spot; a plain drag turns; `lock=view` stops it; the summary, share link, set-up and `changed` are untouched, mid-run too. |

## Holding a stepper

`src/05-step-hold.js` is a copy of `tools/step-hold.js` (keep the two identical): a ± button marked `data-hold` keeps
stepping while it is held (docs/CONVENTIONS.md, "Holding a stepper keeps it going"). `test/t-hold.js` checks it with a
fake clock; `build.sh` runs it with the other tests.
