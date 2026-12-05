# Rotation Lab sources

The Physics 1 bench for rotational motion: torque, moment of inertia, rotational kinematics, rotational kinetic
energy, **angular momentum and its conservation**, rolling without slipping, and static equilibrium. One bench,
three scenes that share one look and one set of controls:

| Scene | What is on it | What it is for |
| --- | --- | --- |
| **Turntable** | a platform (disk, ring or rod) on an axle, seen from above; weights on it that can slide in or out; a ring or disk dropped onto it; forces pushing at a point and an angle; axle friction | τ = r F sin θ, τ_net = I α, I of point masses and shapes and their sums, θ ω α graphs, ½ I ω², L = I ω kept when the weights slide (the spinning chair) and when the ring lands (a rotational "collision": L kept, K lost) |
| **Ramp** | up to four objects (solid disk, hoop, solid sphere, hollow sphere, an ice block that slides) let go together, one per lane | the race, a = g sin θ / (1 + c), v = R ω, energy split between moving and spinning; skidding when the ramp is too steep for its grip |
| **Beam** | a beam on one pivot or two supports, loads on it, forces pulling it, and the point P that torques are taken about | ΣF = 0 and Στ = 0, support forces, torques about any point; out of balance it tips |

`rotation-lab/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files in
`src/` joined in filename order. **Edit the files here, never the bundle**, then from the repo root:

    sh tools/rotation-lab/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/rotation-lab/build.sh test   # tests only

A failing suite stops the build. The first build makes the bundle from Circuit Lab's (`markup.py --create`).

| File | Classes | Job |
| --- | --- | --- |
| `10-math.js` | `V`, `Angle`, `Fmt` | Vectors, degrees, number formatting (true minus, never e-notation, `r6` for the summary). |
| `20-setup.js` | `SHAPES`, `SCENES`, `Setup` | The one set-up format: fields and limits for every setting and part, `normalize` (clamps everything), share codes, labels ("Weight 1", "Load A"), `diff`. |
| `30-turntable.js` | `Turntable` | The platform in motion. |
| `32-ramp.js` | `RampRace` | The race, phase by phase. |
| `34-beam.js` | `Beam` | Statics, and tipping when out of balance. |
| `40-presets.js` | `PRESETS` | Fourteen presets, each with a one-line note. |
| `50-view.js` | `View`, `History` | Metres to pixels; undo. |
| `55-renderer.js` | `Renderer` | The three scenes; labels placed clear of each other (Forces Lab's placer); ⊙/⊗ marks drawn, never typed. |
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
  a = g (sin θ − μk cos θ), α = μk g cos θ / (c R). On the level floor a skidding object is dragged into rolling,
  then rolls on to an end stop. Every object's centre starts the same distance D up the slope from where it meets the
  floor, so one shape ties with itself whatever its mass or size. Each phase has steady accelerations, so the motion
  is exact, with phase ends solved from their quadratics.
- **Beam.** Positions x are measured along the beam from its left end. Loads are points on the beam's line; beam and
  loads are one rigid body. One support is a pin; with two, the left is a pin and the right a roller; supports only
  push. In balance the support forces come from ΣF = 0 and Στ = 0. Out of balance the beam turns about the support it
  still rests on (I_P α = τ, Runge-Kutta on 1/1200 s steps), the pivot's force is M_tot a_cm − ΣF, and it stops when an
  end reaches the floor (the floor then shares the load).
- Not modelled: air resistance, rolling resistance, bending, the loads' own height on the beam, a beam sliding off.

## URL parameters

| Parameter | Meaning |
| --- | --- |
| `preset=<key>` | a preset (its scene follows): `chair`, `ringDrop`, `spinUp`, `angled`, `spinDown`, `combo`, `race`, `sizes`, `slideRoll`, `skid`, `seesaw`, `plank`, `walkOut`, `angledPull` |
| `scene=turntable\|ramp\|beam` | that scene's first preset |
| `lab=<code>` | a set-up someone built (share link), same format as `setup=` |
| `hide=1` | values hidden (predict first) · `values=0`: arrows without numbers |
| `t=<s>` | run straight to that time and stop there (0 to 60 s) |
| `graph=<tab>` | `rotation`, `spin` (turntable); `race`, `energy` (ramp); `torques`, `tilt` (beam); `off` |
| `sel=<id>` | open with that part picked (`scene`: the platform, ramp or beam) |

## Task protocol, version 1 (docs/BENCH-TASKS.md)

- `task=1`: hides the scene tabs, the preset menu, the share link and "All sims"; adds **Start over** (back to the
  task's set-up). The scene is always locked in a task.
- `setup=<code>`: base64url of the set-up JSON below (`Setup.encode`).
- `allow=` kinds the student may add. Turntable: `weight`, `drop`, `force`. Ramp: `disk`, `hoop`, `sphere`, `shell`,
  `block`. Beam: `support`, `weight`, `force`. Absent: everything.
- `lock=` part ids, or words. Turntable: `platform` (shape, M, R), `omega0`, `friction`, `slide`. Ramp: `ramp` (all four),
  `angle`, `length`, `friction` (μs and μk). Beam: `beam` (L, M, h), `supports` (move, add or remove), `pivot` (P).
  Everywhere: `gravity`, `view` (no pan or zoom), `all`. A locked part cannot be dragged, typed into or deleted.
- `show=` / `hide=` words: switches `forces`, `motion`, `arms` (lever arms), `values`; and `graphs`, `vectors` (arrows),
  `table` (turntable before/after table), `omega`, `L`, `I`, `K`, `tau`, `alpha`, `theta`, `supports` (support forces),
  `torques` (beam table), `times` (race times), `energy`, `pivot` (P), `mass`. A hidden word stays hidden (its switch goes too).
- Messages to `window.parent` (only in a frame), each `{ source: 'bench', v: 1, lab: 'rotation-lab', ... }`:
  `{ type: 'ready' }` then `{ type: 'state', state }`; states while something changes (at most five a second, and at
  once when a run starts, pauses or ends); events `run-start`, `paused`, `run-end`, `landed` (the ring; with
  `before` and `after`: I, omega, L, K), `stopped` (turntable stopped by friction, or a ramp object at the end stop,
  with `id`), `finish` (ramp, with `id`), `tipped` and `settled` (beam). From the parent, `{ source: 'task', v: 1, type }`
  with `get`, `reset`, `run`, `pause`.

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

    { v: 1, lab: 'rotation-lab', scene, preset (key or null), g,
      parts:    [ { kind, id, name, ...its quantities in SI } ],         // turntable: the platform first, with its I
      settings: { ... },                                                  // the scene's own settings
      derived:  { ... },                                                  // see below
      run:      { running, t, ended, order? },                            // order: ramp finishing order (ids)
      changed:  { count, ids } }                                          // setting groups and part ids changed since the set-up

- **turntable** `derived`: `I, omega, L, K, alpha, tau_net, theta (rad), turns`; `torques: [{ id, kind: applied|friction, tau, on }]`;
  `start: { I, omega, L, K }` (t = 0); `drop: { at, done, before, after, K_lost }` and `slide: { at, until, done, before, after }`
  (null if none; worked out from the set-up, `done` says whether this run has reached it); `end` (when the run ends).
  Parts: platform `{ shape, M, R, I }`, weight `{ m, r, r_to, angle_deg, I }`, drop `{ shape, m, R, at, I }`,
  force `{ F, r, angle_deg, position_deg, at, duration, torque }`.
- **ramp** `derived.objects: [{ id, rolls, a, alpha, friction, friction_kind, mu_needed, t_bottom, v_bottom,
  now: { s, v, omega, K_trans, K_rot, U_g, finished, t_finish } }]`, `predicted_order`. Parts `{ kind, lane, m, R, c, I }`.
- **beam** `derived`: `balanced`, `tips` (`{ about, way: cw|ccw }` or null), `lifts`, `supports: [{ id, x, Fx, Fy }]`,
  `forces: [{ id, kind: gravity|support|applied|floor, x, Fx, Fy, torque }]` (torques about P), `pivot_x`, `net_torque`,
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
| `t-physics.js` | I of each shape and of a combination; τ = r F sin θ, α = τ/I, θ ω under steady α, coasting, work = τΔθ; two forces' net torque; axle friction (stopping time and angle, holding still, beating it); L kept to 1e-12 through the slide, both ways, θ against a fine sum; L kept and K lost when a ring or disk lands; the goal example's numbers; the recording and rewinding; ramp a for each shape ((2/3) g sin θ for the disk), s = ½at², v = Rω, energy kept while rolling, K_rot/K_trans = c, race order and finish times, ties, the ice block, skidding (the μs needed, its a, rolling again on the floor, heat); beam support forces (seesaw, plank 633 N / 347 N, an angled pull), Στ = 0 about any point, ΣF = 0, a rod let go (α = 3g/2L, pivot force Mg/4), tipping (energy kept, stop angle, floor force). |
| `t-scenes.js` | The set-up format (clamping, ids, bad codes); every preset loads, shares, runs to an end, has a small summary, no derived quantity of exactly 1, and gives the numbers its note promises; task parameters (allow, lock, show, hide, t, sel, scene, graph, share links); the message protocol (ready, get, reset, run, pause, events, at most five states a second, stable ids); the README's goal test; undo, redo, add, remove. |
| `t-bench.js` | The panel, canvas and graphs draw in every state of every preset; no canvas label over another or over the clock and zoom boxes, at 560×400, 900×520, 700×450 at 50% and 250%, picked or not, lever arms on, values off, running; dragging weights, force tips and tails, loads, supports, P and the ramp; locked parts stay put; hidden values leave no number on the canvas or in the read-outs. |
