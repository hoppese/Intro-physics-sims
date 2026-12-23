# Magnetism Bench sources

`magnetism-lab/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files in
`src/` joined in filename order (the G3 3D kit is inlined by `tools/sim-script.py`). **Edit the files here, never the
bundle**, then from the repo root:

    sh tools/magnetism-lab/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/magnetism-lab/build.sh test   # tests only

A failing suite stops the build. Then open `magnetism-lab/?_cb=<new number>` (the browser caches hard).
Built like the Electrostatics Bench (same frame, label placement, undo, share link, 2D/3D switch, task protocol); the
physics is new.

| File | Classes | Job |
| --- | --- | --- |
| `10-math.js` | `PHYS`, `V`, `ellipKE`, `cel`, `GL8`, `Fmt` | μ₀ and friends, 3D vectors, elliptic integrals, Gauss–Legendre nodes, number formats (T / mT / µT, ×10ⁿ, true minus). |
| `20-parts.js` | `Part` → `Moving`, `Particle`, `Wire`, `Segment`, `Loop`, `Solenoid`, `Magnet`, `Uniform`, `EField`, `Probe`, `Amperian`; `ADD_MENU` | What can go on the bench, its settings and their ranges. |
| `30-scene.js` | `Scene` | The set-up: parts, layers, view, slice; ids and names; the JSON / base64url format. |
| `40-field.js` | `Src`, `Field` | B (and E) anywhere in 3D, each source's part; forces and torques on currents; flux through a loop. |
| `42-lines.js` | `FieldLines`, `Lines3D` | Field lines in the slice (2D) and sparse true lines in space (3D). |
| `44-ampere.js` | `Ampere` | Σ B∥Δl round an Amperian loop, and the current through it. |
| `45-presets.js` | `PRESETS` | Nineteen set-ups, each with one thing to notice. |
| `46-motion.js` | `Motion` | Particles under F = q(E + v × B) when Run is pressed (Boris). |
| `50-view-history.js` | `View`, `Cam`, `History` | Pan/zoom in metres, the 3D camera, undo (as the Electrostatics Bench). |
| `55-renderer.js` | `Renderer`, `RHR` | The 2D view (the slice), labels clear of each other; the right-hand-rule aid. |
| `56-renderer3d.js` | `Renderer3D` | The 3D view through the G3 kit. |
| `60-workbench.js` | `Workbench` | Every change, the selection, Values, the run, a task's locks, cached field / forces / Ampère. |
| `62-gestures.js` | `Handles`, `PointerTool` | Select, drag (0.5 cm / 15° snap), gold handles, ↕ z in 3D, pan, orbit, Shift+drag 3D pan (`pan3`, not in the set-up), pinch. |
| `64-share.js` | `ShareLink`, `Task`, `Summary`, `Bridge` | Links, the task protocol v1, the state summary, postMessage. |
| `70-panel.js` | `UI`, `Panel` | Toolbar, layer chips, the selected part's card and read-outs, overlays. |
| `80-component.js` | `Component` | Page controller (not covered by the node tests). |

## The model

Everything is in SI inside; the page shows cm, A, and B in T, mT or µT (whichever reads best). The 2D view is the
slice z = `sliceZ` (normally the page, z = 0) of a true 3D world; nothing is flattened.

| Source | How B is worked out |
| --- | --- |
| long wire | exact, μ₀I/(2πρ) round it; inside its 1.5 mm radius B falls linearly to 0 (uniform current) |
| segment A → B | Biot–Savart summed in closed form, μ₀I/(4πρ)(cos θ₁ − cos θ₂); checked against a 40 000-piece numerical sum |
| circular loop (N turns) | exact everywhere, off the axis too, with complete elliptic integrals K and E |
| square loop | four segments |
| solenoid | an ideal current sheet K = nI, exact everywhere (Derby & Olbert 2010, Bulirsch's `cel`); checked against 3000 exact rings |
| bar magnet | a uniformly magnetised cylinder: the same sheet with K = M = μ / volume (so inside it B runs from S to N) |
| point dipole | μ₀/(4π)(3(μ·r̂)r̂ − μ)/r³ outside a 4 mm ball, uniform inside (a magnetised sphere) |
| moving charge | μ₀/(4π) q v × r̂ / r² at the instant shown (softened inside 2 mm) |
| uniform B, uniform E | everywhere, or inside a rectangle of the page (through every z) |

Forces: a particle feels q(E + v × B) from everything; a segment ∫ I dl × B (8-point Gauss on 24 pieces); a long wire
shows the force per metre I l̂ × B at the point it was put through; a loop the net force and torque summed round it
(∮ I dl × B and ∮ r × (I dl × B); a square coil side by side); a magnet or solenoid μ × B and ∇(μ·B) at its centre (μ, the magnetic moment, is the key `m` in links and summaries).
Torques and forces under a billionth of their natural size are rounding and read 0. Flux through a loop:
Φ = ∫ B·n̂ dA of everything else's field (Gauss on rings × angles), for one turn.

**Particles** move by a time-symmetric Boris step (half drift, half E kick, exact turn about B, half E kick, half
drift), each step ≤ 1/200 of the local cyclotron period and ≤ 1.5 mm. Speed is kept exactly in a pure B field; a
proton's circle closes to 1 part in 10⁴ per turn. The run is slowed so the fastest particle crosses about 10 cm of bench
per second; the clock shows the real time (ns, µs). A particle's own field is left out. Before Run each particle shows a
dashed preview of its first ~40 cm of path. Run / Pause / Reset follow CONVENTIONS (loads still, "▶ Run", "❚❚ Pause");
any change to the set-up ends the run; switching layers or views does not.

**Ampère's law**: the circulation is 8-point Gauss–Legendre on 96 arcs (rectangle: 24 per side), each piece split
until its halves agree to 10⁻¹¹ of the whole (a loop through a solenoid's current sheet, where B jumps, comes out right
too). I_enc is where each current really crosses the flat surface the loop bounds: a line meeting a plane (wire,
segment), a circle meeting a plane N times (loop), and for a solenoid or bar magnet the sheet's current K times the
length of sheet that crosses, each change in the crossing count located to 10⁻¹² of the length. Checked: circulation =
μ₀I_enc to 10⁻⁹ or better (10⁻⁶ for a turned circle cutting a turned solenoid's sheet). A segment or a moving charge
inside makes the law fail; the card says so.

## Field lines (`42-lines.js`)

2D: lines of the part of B in the slice, traced with RK4 on its direction (steps shrink near wires and the rims of
loops, solenoids and magnets). Seeds: round every wire that crosses the slice, across the inside of every loop,
solenoid and magnet whose axis lies in the slice (from the middle outward, alternating sides, so symmetric set-ups give
symmetric pictures), across a uniform field, then a grid sorted from the centre out. A seed is used only if no line is
within the spacing it needs, which grows where B is weak (∝ 1/√|B|, clamped). A line is kept only whole: it must close
on itself (checked against its last step's segment), leave the view, or end where B turns out of the page (it ends
with ⊙ or ⊗ there). A candidate that would run squeezed against lines already drawn for long, or that never closes, is
dropped whole, never cut short, so no line starts or ends in empty space. In a meridian slice of a loop, solenoid or
magnet every outside line must thread the inside, which is why this rule (not plain density) keeps the picture clean.
Line spacing on a slice shows where B is stronger, not by how much (the Info panel says so); arrows and numbers give
values. "fewer / normal / more" scale the spacing.

3D ("3D lines"): a sparse set of true lines: round wires, segments and moving charges at two or three radii, and
through loops, solenoids and magnets from rings across their middle; followed until they close (most do) or leave the
box. Uniform fields get a 3 × 3 bundle.

## Setup format (presets, undo, share links, `?setup=`)

`?setup=` is base64url of UTF-8 JSON. Positions in m, angles in degrees (`ang`: in the page from +x; `tilt`: out of
the page, +90 = +z), currents in A, B in T, E in N/C, charges in C, speeds in m/s:

    { "v": 1, "layers": { "field":0|1, "tip", "grid", "lines", "marks", "forces", "rhr", "path", "axes", "lines3d" },
      "sliceZ": m, "density": 0.5|1|2, "rate": 0.25|0.5|1|2|4, "view": { "mode": "2d"|"3d", "az", "el", "zoom" },
      "parts": [ { "k": "wire", "id": "w1", "x", "y", "z", "ang", "tilt", "I" },
                 { "k": "seg", "id": "s1", "ax", "ay", "az", "bx", "by", "bz", "I" },            (current from A to B)
                 { "k": "loop", "id": "L1", "x", "y", "z", "ang", "tilt", "R", "shape": "circle"|"square", "N", "I", "v", "vang" },   (R: radius or half-side; v, vang: a moving loop, only written when v is not 0)
                 { "k": "sol", "id": "sol1", "x", "y", "z", "ang", "tilt", "R", "L", "N", "I" },
                 { "k": "magnet", "id": "mag1", "x", "y", "z", "ang", "tilt", "R", "L", "m", "shape": "bar"|"dipole" },  (axis: S → N)
                 { "k": "charge", "id": "q1", "x", "y", "z", "q", "v", "ang", "tilt" },         (a moving charge: a source)
                 { "k": "particle", "id": "p1", "x", "y", "z", "sp": "p"|"e"|"a"|"ion", "qe", "mu", "v", "ang", "tilt" },  (qe in e, mu in u)
                 { "k": "uniform", "B", "ang", "tilt", "region": 0|1, "x", "y", "w", "h" },
                 { "k": "efield", "E", "ang", "tilt", "region": 0|1, "x", "y", "w", "h" },
                 { "k": "probe", "x", "y", "z" },
                 { "k": "amp", "x", "y", "z", "ang", "tilt", "shape": "circle"|"rect", "R", "w", "h" } ] }     (ang/tilt: its normal n̂)

Values are clamped to the controls' ranges; unknown kinds and keys are dropped. Other parameters: `?preset=<key>`
(`&note=0`: without its note), `&stage=1…5` (docs/STAGED-CONTROLS.md), `&box=x0,y0,x1,y1` (cm: the part of the page the picture opens on,
and goes back to with Fit and Reset) or `&zoom=1.5` (the same as one number), `&values=0` (numbers hidden), `&view=2d|3d`, `&sel=<id>` (open with a part's card), `&t=<s>` (run the particles to
that moment and stop, e.g. `t=4.4e-7`), `&info=1|example` (open the Info panel or its worked example).

## Task protocol v1 (docs/BENCH-TASKS.md)

- `task=1` hides Presets and Share; New becomes Reset (back to the task's set-up). Messages only with `task=1` inside a frame.
- `allow=` kinds: `wire seg loop sol magnet uniform efield charge particle probe amp`; `allow=` empty or `allow=none`: nothing.
- `lock=` part ids (`w1`), one setting of one part (`w1.I`, `p1.x`), or words: `all` (every part as set up), `add`,
  `remove`, `view` (no 2D/3D switch, zoom, pan, turning or slice), `layers`, `values`, `run`, `current` (every I and N,
  a moving charge's q), `field` (the uniform B and E), `particle` (species, charge, mass, speed, direction), `layout`
  (every position, direction and size), `size`, `direction`. Locks hold for typing, chips, drags, handles, add,
  delete, and a catch-all compares the bench before and after any edit and takes back what breaks a lock ("That is
  fixed for this task.").
- `show=` / `hide=` layers (`field tip grid lines marks forces rhr path axes lines3d`); `hide=` also takes `values`
  (every number) or one kind: `B F tau m circ r T emf` (`emf`: the EMF of a moving loop and the way its current runs; `show=emf` lets a loop
  have a speed in a task); and `view=2d|3d`.
- Messages as in the doc: to the parent `ready`, `size {width,height}` (the `[data-bench-card]` card, on every resize),
  `state {state, setup}` (at most 5 a second, only when changed, at once when a run starts, pauses or ends), `event`
  (`run-start`, `pause`, `run-end {t, why}`, `left-the-bench {id, t}`); from `window.parent` only: `get`, `reset`,
  `run`, `pause`, `load {setup}` (Reset still returns to the task's own set-up; `changed` counts from it; a saved bench
  that breaks a lock or holds a part `allow=` forbids is refused and the bench stays as it is). Events go before the
  state that shows them; `get`, `reset` and `load` are always answered with one state. In a task the menu has no
  All sims (it offers the full bench, ungraded, in a new tab), the worked example has no "Set it up on the bench", and
  locked values show as plain text.

**State summary** (`Summary.state`, SI, 6 significant figures, ids stable, well under 50 kB):

    { lab: 'magnetism-lab', v: 1,
      parts: [ { kind, id, label, … } ]   wire {point, dir, I} · seg {A, B, L, I} · loop {centre, axis, shape, R, N, I, area, m}
                                          sol {centre, axis, R, L, N, I, n} · magnet {centre, axis, shape, m, L, R}
                                          charge {r, q, v} · particle {species, q, m, r0, v0} · uniform {B, region} · efield {E, region}
                                          probe {r} · amp {centre, normal, shape, R | w, h}          (vectors: {x, y, z, mag})
      derived: { P: { B, parts: [ { id, B } ] },
                 particles: { p1: { r, v, speed, F, Fmagnetic, Felectric, B, radius, period, pitch, gone } },
                 forces: { segs: { s1: { F } }, wires: { w1: { perL, B } }, loops: { L1: { F, tau, m, B, flux, emf } }, magnets: { mag1: { F, tau, m, B, U } } },
                 sources: { sol1: { n, mu0nI }, L1: { centreB, m } },
                 ampere: { circulation, mu0Ienc, Ienc, notes } },
      run: { running, t, ended, why }, changed: { ids, count, keys: ['w2.I', 'w3.added', …] }, view: { mode, sliceZ }, values }

`radius`, `period` and `pitch` are the textbook values for the field where the particle is now (r = mv⊥/(|q|B),
T = 2πm/(|q|B), pitch = v∥T); `r` and `v` are where it really is (mid-run, after Run).

**Worked goal tests** (both in `test/t-protocol.js`):

1. "Add a second wire so that the field at P is zero." Set-up: wire `w1`, 6.0 A out of the page at (−2, 0) cm; P at
   (1, 0) cm. `task=1&allow=wire&lock=w1,P&setup=…`. Checks, most important first:

        [ { test: s => s.parts.filter(p => p.kind === 'wire').length === 2, say: 'Add one more long wire.' },
          { test: s => s.derived.P.B.mag < 0.5e-6, say: 'B at P is not zero yet: which way does wire 1’s field point at P, and where must the second current be (and which way) to cancel it?' } ]

   6.0 A out of the page at (4, 0) cm meets it (each makes 40.0 µT at P), and so does 3.0 A at (2.5, 0) cm.

2. "Aim the proton so that it circles with radius 2.5 cm." Set-up: uniform B = 0.20 T into the page, a proton at
   (0, −2.5) cm moving +x at 3.00×10⁵ m/s. `task=1&allow=&lock=B0,p1.sp,p1.x,p1.y,p1.z&setup=…`. Checks:

        [ { test: s => Math.abs(s.derived.particles.p1.radius - 0.025) <= 0.0005, say: 'Its circle is not 2.5 cm across yet: r = mv/(|q|B). Should it go faster or slower?' },
          { test: s => s.derived.particles.p1.pitch < 1e-3, say: 'Keep v at right angles to B, or it will spiral (a helix).' } ]

   4.79×10⁵ m/s (typed 479 km/s) meets it.

## The 3D view

2D / 3D pills on the canvas switch views of the same scene; each preset picks one. In 3D the slice is a translucent
floor carrying the 2D field lines; wires are copper tubes with white current cones, loops and coils depth-cued rings
(far side dimmer and thinner), a solenoid its helix of turns, a bar magnet a shaded cylinder (S half blue, N half
red), and vectors are G3 cone arrows (B at P with dashed x, y, z legs). Things are painted far to near. Camera: drag
empty space to orbit, wheel / pinch to zoom, buttons Home, From above (the 2D picture), Along x, Along y. Drag
scheme: a part moves in its own level (parallel to the page); its gold ↕ handle, or Shift + drag, changes z. The
right-hand rule in 3D is drawn for real: a curled arrow from the first vector toward the second and the thumb along
their cross product; for a current, a curl round it and the thumb along I.

## Tests

`t-physics` (special functions; long wire, segment, loop on and off the axis, square loop, solenoid on and off the
axis against the finite formula and 3000 exact rings, magnets and dipoles, moving charge, superposition and the
zero-field point; q v × B, circle radius and period from the integrator, helix pitch, velocity selector; F/L between
wires, F = IL × B, torque on coils; Ampère for wires, tilted loops, solenoids, magnets, and the segment failure; flux
against Maxwell's mutual inductance), `t-lines` (every preset's lines close, leave the view or turn out of the page;
circles round a wire; symmetry; slice offset; density; 3D lines close), `t-presets` (each note's numbers against the
bench; no derived value exactly 1), `t-bench` (building by hand, typing, drags, handles, Run / Pause / Reset, panel and
canvas in every state, Values off hides every number, no label over another at five canvas sizes, drag frame time),
`t-protocol` (parameters, every lock path and the catch-all, the summary, the messages, both goal tests),
`t-3d` (camera, 2D ↔ 3D round trip, links, 3D drags and the ↕ handle, the right-hand aid is the cross product, every
preset in 3D with every layer, no label over another in 3D).

`t-marks` (no direction is drawn at 0 A, for wires, loops, solenoids and segments, in 2D and 3D; ⊙ and ⊗ stay clear of handles),
`t-angles` (any angle is taken as typed, more than a turn is wrapped and said, the physics follows), `t-stage` (stages, `note=`,
`box=`, `zoom=`, and a particle's circle fits the picture), `t-induction` (a loop leaving a field: ε against the change of its
flux, the current's direction against Lenz's law, links and tasks).

## Angles, and a current of zero

An angle stays as it is typed up to a full turn either way (190° is 190°, the same direction as −170°). More than a turn is wrapped
into −180° to 180°, and the bench says so. A current of 0 A has no direction: no arrows, no ⊙ or ⊗, no right hand; the label says 0 A.

## A moving loop

A loop can have a speed `v` (m/s in a link, cm/s in its box, up to 5 m/s) in the direction `vang` in the page. Then the bench gives
|ε| = N ΔΦ/Δt from the motion, ε = N ∮ (v × B)·dl, and the way the induced current runs (green arrows). `preset=leaving` is an example.

## Not done yet

- Induction by a field that changes in time, or by a moving magnet (`faraday-induction` and `faraday-flux-explorer` have those).
- A moving loop is shown at one instant: v, ε and the current's direction are right for that place, but the loop does not travel.
- Drawing a free-hand Amperian loop (circle and rectangle only, with handles).
- A moving coil or magnet under its torque (the motor turns only in the numbers: τ is shown, not run).

## Holding a stepper

`src/05-step-hold.js` is a copy of `tools/step-hold.js` (keep the two identical): a ± button marked `data-hold` keeps
stepping while it is held (docs/CONVENTIONS.md, "Holding a stepper keeps it going"). `test/t-hold.js` checks it with a
fake clock; `build.sh` runs it with the other tests.
