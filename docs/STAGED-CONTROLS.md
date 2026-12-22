# Staged controls

A bench does not need every knob the first time a student meets it. This page lists what each Bridge needs from each
Physics 1 bench, groups the controls into stages, and says which stage each Bridge should open.

**Built and tested (2026-12-22):** Forces Bench, Momentum Bench, Motion Bench, Energy Track, Circular Motion, Rotation Bench
and Fluids Bench. No page uses the option yet: the links to change are at the end.

## The link option

Add `stage=N` to a bench's link: `forces-lab/?preset=push&stage=2`.

- Only that stage's controls show. The rest are gone, not grayed out, and the layout closes up.
- One small button, **All controls**, shows the whole bench. It is lit while the whole bench shows; press it again to go back.
  What the student set up stays. Things a stage has no button for are switched off again.
- Without the option, or with the last stage or a number that makes no sense, the bench is exactly as before.
- Hidden stays hidden: All controls never shows what `hide=` or a task hides.
- In a task, `lock=`, `allow=`, `show=` and `hide=` win. A control the task names (`allow=push`, `show=graphs`, `show=cm`) is
  there at any stage.
- Reset at a stage goes back to the set-up the bench opened with.

"B12" means Bridge 12. A Bridge has a Practice part (on the last class) and a Prep part (on the next one).

---

## Forces Bench

| Stage | Bridges | Adds |
|---|---|---|
| 1 Forces on a block | B10, B11 | Run, back to start, clock; Show/Hide forces; click a block (mass, its forces, ΣF, a, v, r) or a push (magnitude, direction); Reset |
| 2 Graphs | B12 | Motion and Forces graphs, x and y, drag back in time, g to read |
| 3 Friction and ramps | B13 to B17, B20 | μs and μk, ramp angle, gravity (Earth, Moon, Mars, Jupiter), the preset menu (12, none with a spring or pendulum), View (Values, Components), the axis along the surface, "Grows by", zoom, step, slow motion |
| 4 Whole bench (no option) | B21, B22, B24, B25, B29, B32 | Energy graph, springs, Add, undo, rotate, copy, delete, tape and angle tools, sizes, starting velocity, summary, Share, free-body diagrams, grid, Add a wall, all 15 presets |

At stages 1 and 2 a floor or wall is labeled "rough" or "frictionless"; the numbers μs and μk appear from stage 3.

Walls: the preset `wallPush` ("Pushed against a wall", a block held up by friction) needs stage 3 for its μs. `wall` (B11)
works at stage 1.

| Bridge | Embed | What the student uses | Stage |
|---|---|---|---|
| B10 | task #slide | push magnitude, Run, Motion graph (the task asks for it) | 1 |
| B11 | try-it `wall` | Show forces, block, push magnitude, Run | 1 |
| B11 | task #accel | Add: push only (the task allows it), magnitude, Run | 1 |
| B12 | try-its `push`, `hanging` | push magnitude, block, drag along the graph, Forces graph | 2 |
| B12 | task #breakfree | push magnitude, Run | 2 |
| B13 | elevator try-it, tasks #elevator, #cart | Show forces, y axis, push magnitude | 3 |
| B14 | try-it `harder`, task #grip | Forces graph, preset menu, μs of a ramp | 3 |
| B15 | task #pair | push magnitude | 3 |
| B16 | two-block try-it, `atwood`, tasks #front, #hang | Show forces, mass | 3 |
| B17 | try-it `rampPulley`, task #steady | Show forces, mass | 3 |
| B20 | six try-its, task #hold | push magnitude, mass, Forces graph | 3 |
| B21 | `incline`, `push`, tasks #drag, #energy | tape, Motion and Energy graphs, push | whole bench |
| B22 | `push`, task #slant | Energy graph, push | whole bench |
| B24, B25, B29 | `spring`, `hanging`, task #spring | spring constant, Energy graph | whole bench |
| B32 | `atwood` | a_y on the Motion graph | whole bench (3 also works) |

Shown before it is taught, without stages: μs and μk (from B10; taught in B13's Prep), the Energy graph (from B10; B21's
Prep), springs (B24's Prep), the axis along the surface (B14's ramps).

## Momentum Bench

| Stage | Bridges | Adds |
|---|---|---|
| 1 Two carts | B25, B26 | Run, back to start, slow motion; Show/Hide values; bumper buttons; m and v₀ of a cart; Before → now with p and the total; Momentum and Force graphs; the spring's U in an explosion; Reset |
| 2 Kinds of collision | B27 | the track preset menu, the e slider and its number, kinetic energy (graph, row K), momentum bars |
| 3 Two dimensions | B28, B29 | Track and Table, the Show row (center of mass and the rest), positions, zoom, step, "Show every component", the velocity of the center of mass |
| 4 Whole bench (no option) | B33, B36, B38 | Space, Add and Delete, sizes |

| Bridge | Embed | What the student uses | Stage |
|---|---|---|---|
| B25 | try-it `chase`, task #bounce | Show values, Force graph, Before → now, bumpers | 1 |
| B26 | `lightHeavy`, `explosion`, task #recoil | the same, plus m of a cart | 1 |
| B27 | `sticky`, `equal`, tasks #stop, #sticky, #behind | Energy graph, Velcro, preset menu, v₀, spring U | 2 |
| B28 | `crossing`, tasks #elastic, #crossing, #cm | center of mass, m, positions, v₀ in x and y | 3 |
| B29 | `chase`, `explosion`, `split`, tasks #wall, #zero | slow motion, Force graph, Show row, every component | 3 |
| B33, B36, B38 | `satellite`, `moon`, `pluto`, tasks #orbit, #escape | Space, zoom, speeds | whole bench |

Shown before it is taught, without stages: the center of mass (on when the bench opens, from B25; taught in B28's Prep), e and
kinetic energy in a collision (B27's Prep), the Space tab (B35).

---

## Motion Bench

| Stage | Bridges | Shows |
|---|---|---|
| 1 Position and velocity | B1 and B2 Practice | the one activity in the link; Run, back; x–t and v–t; the throttle; the five x–t graphs to match; Sketch, Clear, Check; pieces of constant velocity. No word about acceleration |
| 2 Acceleration | B1 diagram, B2 Prep, B3, B4 | + a–t, the a arrow and read-outs, driving by position or acceleration, the v–t graphs to match, Slope & area, Motion diagram, v and a arrows, Values, slow motion |
| 3 Launches | B4 try-it, B5 to B7 | + Moon and Mars, for a toss and a launch |
| 4 Whole bench (no option) | B9, B10, B14, B15 | + the menu of activities, step |

| Bridge | Embed | Stage |
|---|---|---|
| B1 | Motion diagram try-it: the page talks about the magenta acceleration arrow | 2 |
| B1 | match (drive, velocity) try-it; task #drive | 1 |
| B2 | match (sketch v) try-it; task #home | 1 |
| B2 | match (drive, acceleration) try-it | 2 |
| B3 | two cars; shelf; task #shelf | 2 |
| B4 | meet in the air: the page asks for the Moon button | 3 |
| B4 | task #meet | 2 |
| B5, B6, B7 | cliff, race; tasks #toprange, #cliff, #target | 3 |

Changed from the proposal: the B1 diagram is stage 2, and B4's try-it is stage 3. A launch or the two cars in a link open at
any stage; the stage decides only what is around them. The Weekly Sprint has no stages.

## Energy Track

| Stage | Bridges | Shows |
|---|---|---|
| 1 K and U_g | B22, B23 | Run, back; start height, start speed, zero of U_g; dragging the track's white points; Velocity, Energy line, Height, Values; Energy vs time; previous and next event; Hide energies. The mass is shown but fixed |
| 2 Friction, forces and loops | B23 hill and #ramp, B24, B29 | + friction and thermal energy, the track menu, mass, loop radius, Forces (F_N, F_G), Trail, Energy vs position, Normal force, slow motion |
| 3 Whole bench (no option) | B30, B32, B33, B37 | + the other riders (Ball, Hollow ball), the loop to reshape, landings, step |

| Bridge | Embed | Stage |
|---|---|---|
| B22 | `valley`; tasks #zero, #valley | 1 |
| B23 | `hill`: step 4 turns friction on | 2 |
| B23 | `twoHills&graph=x`; tasks #zeroRamp, #hill (the link's own graph is kept) | 1 |
| B23 | task #ramp | 2 |
| B24 | `loop`; task #loop | 2 |
| B29 | `valley` with friction; `loop` | 2 |

Changed from the proposal: reshaping and the events are at stage 1, because B22 and B23 ask for them; the B23 `hill` try-it is
stage 2, because it asks for friction.

## Circular Motion

| Stage | Bridges | Shows |
|---|---|---|
| 1 Going around | B6 to B8 | the one situation in the link; Run, back; radius and speed; Velocity and Acceleration; Top and 3D; Cut the string. No word about forces |
| 2 Forces toward the center | B17 to B20 | + Forces, Hide forces, the force table, mass, road, bank angle, Values, Side view, zoom |
| 3 Whole bench (no option) | B30, B36, B37 | + the situation menu, Components, r t z axes, step, slow motion, Follow |

| Bridge | Embed | Stage |
|---|---|---|
| B6 | `s=puck&hide=1` | 1 |
| B7, B8 | tasks #puck, #string | 1 |
| B17 | `s=flat…`; task #flat | 2 |
| B18 | `s=ferris…`; tasks #bank-v, #cone | 2 |
| B19 | `s=vertical…`; task #string | 2 |
| B30, B36, B37 | `ferris`, `orbit`; task #wheel | whole bench |

Also changed, with or without a stage: "Hide forces" hides the forces only. The acceleration arrow has its own button.

## Rotation Bench

| Stage | Bridges | Shows |
|---|---|---|
| 1 Spin | B31 #spindown | platform M, R, ω₀, friction; Run, back; the clock; Motion; the θ, ω, α graph |
| 2 Torque and I | B31 #seesaw, B32 #store, #push, B33 #roll | + r × F, Forces, Lever arms, I and K, the other graphs, zoom, slow motion |
| 3 Angular momentum and balance | B33 #chair, B34 #ring, #rope, B35 #plank, B37 | + L and its graph, weights that slide, Add and Delete |
| 4 Whole bench (no option) | review, class | + scene tabs, presets, 2D and 3D, the platform's shape, g, a force out of the plane, undo, step |

In every task, with or without a stage, a fixed choice now shows only what it is (Disk, Earth), not the buttons beside it.

## Fluids Bench

Here a stage is a question of **read-out rows** more than of buttons, so it has more stages than the others.

| Stage | Bridges | Shows |
|---|---|---|
| 1 Pressure and depth | B38 #diver | liquids, vessels, probe, h, ρgh, p − p₀, p (once) |
| 2 Buoyancy | B39 #scale, #float | + blocks, F_G, F_B, the scale, V_sub/V |
| 3 Continuity | B39 #nozzle | + the pipe: Q, A and v = Q/A only |
| 4 Bernoulli | B39 #venturi, B40 #roof, #landing | + p, ½ρv², ρgy and their sum; the tank and the roof |
| 5 Molecules | B40 #rms | + the gas: T, v_rms and the kinetic energy of a molecule |
| 6 Whole bench (no option) | class | + scene tabs, presets, the kinds of flow, planets, Add, graphs, step, slow motion, the rest of the rows |

---

## What the Bridge pages would need

Nothing changes until a page uses the option.

**Try-its.** The link stands in two places that must stay identical: `physics1-book/pages/NN.html` (`<!--SIM:…-->`) and the
`tryit:` line in `intro-physics-i/afterclass/pages/NN.js`. Add to the end of the link:

| Page | Bench | Add |
|---|---|---|
| 11 | Forces, `preset=wall&hide=1` | `&stage=1` |
| 12 | Forces, `preset=push`; `preset=hanging` | `&stage=2` |
| 13, 14, 16, 17, 20 | Forces, every try-it | `&stage=3` |
| 25 | Momentum, `mode=track&preset=chase&hide=1` | `&stage=1` |
| 26 | Momentum, `lightHeavy`; `explosion` | `&stage=1` |
| 27 | Momentum, `sticky`; `equal` | `&stage=2` |
| 28 | Momentum, `mode=table&preset=crossing&hide=1` | `&stage=3` |
| 29 | Momentum, `chase`; `explosion`; `split` | `&stage=3` |
| 1 | Motion, `activity=diagram…` | `&stage=2` |
| 1 | Motion, `activity=match&task=drive…&drive=v` | `&stage=1` |
| 2 | Motion, sketch; drive by acceleration | `&stage=1`; `&stage=2` |
| 3 | Motion, two cars; `game=shelf` | `&stage=2` |
| 4, 6, 7 | Motion, `game=meet`; `game=cliff`; `game=race` | `&stage=3` |
| 6 | Circular, `s=puck&hide=1` | `&stage=1` |
| 17, 18, 19, 20 | Circular, `s=flat…`; `s=ferris…`; `s=vertical…`; `s=banked…` | `&stage=2` |
| 22 | Energy, `track=valley&hide=1` | `&stage=1` |
| 23 | Energy, `track=hill`; `track=twoHills&graph=x&hide=1` | `&stage=2`; `&stage=1` |
| 24 | Energy, `track=loop&hide=1` | `&stage=2` |
| 29 | Energy, `valley` with friction; `loop` | `&stage=2` |

Every other embed stays as it is. `FIT` in `physics1-book/build.py` is keyed by the exact link, so each new link needs its own
row there. The old
row's heights work: a stage opens inside them. Below 700 px wide some frames scroll a little (up to 144 px) once a block or
cart is clicked; the whole bench scrolls there too, by as much or more.

**Graded tasks.** The page engine (`intro-physics-i/afterclass/engine`) builds these links, so it needs two small changes:
`items.js` copies a task's `stage` along with `lock`, `show` and `hide`, and `benchUrl` in `bench.js` adds `stage=`. The stage of each task is in the tables above.

**Words on the pages.** B25 explains "the Collisions slider e" and says "not the Forces button in the row above". At stage 1
neither is on screen, so both remarks can go. B6 step 3 says to press Acceleration and then Forces to take the force arrows
away: at stage 1 there are no forces, so "press **Acceleration**" is enough, and "The forces are hidden: they come in a later
class" can go. B1's Dig deeper on the v–t graphs and the pedal needs "press **All controls** first".

## Tests

Each bench has `tools/<bench>/test/t-stage.js`: each stage keeps everything the one before had, no stage changes nothing, All
controls and back, hidden stays hidden, tasks. Where each control starts is one table in the bench's stage file
(`src/65-stage.js`; `67-stage.js` in Motion Bench and Energy Track); to move a control to another stage, change its number there.
