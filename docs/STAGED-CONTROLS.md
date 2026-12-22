# Staged controls

A lab does not need every knob the first time a student meets it. This page lists what each Bridge needs from each
Physics 1 lab, groups the controls into stages, and says which stage each Bridge should open.

**Built and tested:** Forces Bench and Momentum Bench. **Proposed only:** Motion Bench, Energy Track, Circular Motion,
Rotation Bench, Fluids Bench.

## The link option

Add `stage=N` to a lab's link: `forces-lab/?preset=push&stage=2`.

- Only that stage's controls show. The rest are gone, not grayed out, and the layout closes up.
- One small button, **All controls**, shows the whole lab. It is lit while the whole lab shows; press it again to go back.
  What the student set up stays. Things a stage has no button for are switched off again.
- Without the option, or with the last stage or a number that makes no sense, the lab is exactly as before.
- Hidden stays hidden: All controls never shows what `hide=` or a task hides.
- In a task, `lock=`, `allow=`, `show=` and `hide=` win. A control the task names (`allow=push`, `show=graphs`, `show=cm`) is
  there at any stage.
- Reset at a stage goes back to the set-up the lab opened with.

"B12" means Bridge 12. A Bridge has a Practice part (on the last class) and a Prep part (on the next one).

---

## Forces Bench (built)

| Stage | Bridges | Adds |
|---|---|---|
| 1 Forces on a block | B10, B11 | Run, back to start, clock; Show/Hide forces; click a block (mass, its forces, ΣF, a, v, r) or a push (magnitude, direction); Reset |
| 2 Graphs | B12 | Motion and Forces graphs, x and y, drag back in time, g to read |
| 3 Friction and ramps | B13 to B17, B20 | μs and μk, ramp angle, gravity (Earth, Moon, Mars, Jupiter), the preset menu (11, none with a spring or pendulum), View (Values, Components), the axis along the surface, "Grows by", zoom, step, slow motion |
| 4 Whole lab (no option) | B21, B22, B24, B25, B29, B32 | Energy graph, springs, Add, undo, rotate, copy, delete, tape and angle tools, sizes, starting velocity, summary, Share, free-body diagrams, grid, all 14 presets |

At stages 1 and 2 a floor is labeled "rough" or "frictionless"; the numbers μs and μk appear from stage 3.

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
| B21 | `incline`, `push`, tasks #drag, #energy | tape, Motion and Energy graphs, push | whole lab |
| B22 | `push`, task #slant | Energy graph, push | whole lab |
| B24, B25, B29 | `spring`, `hanging`, task #spring | spring constant, Energy graph | whole lab |
| B32 | `atwood` | a_y on the Motion graph | whole lab (3 also works) |

Shown before it is taught, without stages: μs and μk (from B10; taught in B13's Prep), the Energy graph (from B10; B21's
Prep), springs (B24's Prep), the axis along the surface (B14's ramps).

## Momentum Bench (built)

| Stage | Bridges | Adds |
|---|---|---|
| 1 Two carts | B25, B26 | Run, back to start, slow motion; Show/Hide values; bumper buttons; m and v₀ of a cart; Before → now with p and the total; Momentum and Force graphs; the spring's U in an explosion; Reset |
| 2 Kinds of collision | B27 | the track preset menu, the e slider and its number, kinetic energy (graph, row K), momentum bars |
| 3 Two dimensions | B28, B29 | Track and Table, the Show row (center of mass and the rest), positions, zoom, step, "Show every component", the velocity of the center of mass |
| 4 Whole lab (no option) | B33, B36, B38 | Space, Add and Delete, sizes |

| Bridge | Embed | What the student uses | Stage |
|---|---|---|---|
| B25 | try-it `chase`, task #bounce | Show values, Force graph, Before → now, bumpers | 1 |
| B26 | `lightHeavy`, `explosion`, task #recoil | the same, plus m of a cart | 1 |
| B27 | `sticky`, `equal`, tasks #stop, #sticky, #behind | Energy graph, Velcro, preset menu, v₀, spring U | 2 |
| B28 | `crossing`, tasks #elastic, #crossing, #cm | center of mass, m, positions, v₀ in x and y | 3 |
| B29 | `chase`, `explosion`, `split`, tasks #wall, #zero | slow motion, Force graph, Show row, every component | 3 |
| B33, B36, B38 | `satellite`, `moon`, `pluto`, tasks #orbit, #escape | Space, zoom, speeds | whole lab |

Shown before it is taught, without stages: the center of mass (on when the lab opens, from B25; taught in B28's Prep), e and
kinetic energy in a collision (B27's Prep), the Space tab (B35).

---

## Motion Bench (proposed)

Everything it has: six activities (Motion diagram, Match the graph, Two cars, Toss a ball with four games, Launch
a ball with four games, Program the motion); Run, back, step, slow motion; Slope & area, Motion diagram, v and a arrows,
Values (for a launch: x, y graphs, Strobe dots, Arrows, Values); presets; starting x, v, a; throttle and pedal; Position,
Velocity, Acceleration driving; sketch, Clear, Check; Earth, Moon, Mars, Mystery planet; New target; Show the working; scores.

The link already opens one activity, so the stage mostly has to hide the menu of activities and the switches.

| Stage | Bridges | Shows |
|---|---|---|
| 1 Position and velocity | B1, B2 Practice | the one activity in the link; Run, back; x–t and v–t; driving by velocity; Sketch, Clear, Check. No a–t graph, arrows, or slope and area |
| 2 Acceleration | B2 Prep, B3, B4 | + a–t, driving by acceleration, Slope & area, v and a arrows, two cars, toss games, Show the working, slow motion |
| 3 Launches | B5 to B7 | + launch games, x and y graphs, strobe dots |
| 4 Whole lab (no option) | B9, B10, B14, B15 | + the activity menu, all presets, planets, Program the motion |

| Bridge | Embed | Needs | Stage |
|---|---|---|---|
| B1 | Motion diagram; match (drive, velocity); task #drive | Run, start values, throttle | 1 |
| B2 | match (sketch v); task #home | Sketch, Check; pieces of a velocity program | 1 |
| B2 | match (drive, acceleration) | pedal, a–t | 2 |
| B3 | two cars; shelf; task #shelf | start values, toss speed | 2 |
| B4 | meet in the air; task #meet | toss speed, delay | 2 |
| B5, B6, B7 | cliff, race; tasks #toprange, #cliff, #target | launch speed and angle | 3 |
| B9, B10, B14, B15 | review try-its, free toss, programs; tasks #turn, #chase | several activities | whole lab |

Shown before it is taught: a_x in the read-out, the a–t graph and the "v and a arrows" switch in B1 (acceleration is B2's
Prep); Moon and Mars in B3.

## Energy Track (proposed)

Everything it has: tracks (valley, hill, two hills, ramp, loop, half-pipe and more) that can be reshaped; riders (ice cube,
crate, ball, hollow ball, coaster car); mass, start height, start speed, zero of U_g, loop radius, friction; "Landings lose
energy"; Run, back, step, slow motion; Forces, Velocity, Energy line, Height, Trail, Values; graphs of energy against time
or position, and the normal force; previous and next event; Hide energies; Share.

| Stage | Bridges | Shows |
|---|---|---|
| 1 K and U_g | B22, B23 | Run, back, height and speed; start height, start speed, zero of U_g; Energy line, Height, Values; Energy vs time; Hide energies |
| 2 Friction and loops | B23 #ramp, B24, B29 | + friction and thermal energy, Forces, normal-force graph, Energy vs position, loop radius, events, mass, slow motion, the track menu |
| 3 Whole lab (no option) | B30, B32, B33, B37 | + rolling riders, reshaping the track, landings |

| Bridge | Embed | Needs | Stage |
|---|---|---|---|
| B22 | `valley`; tasks #zero, #valley | start height, zero of U_g, Energy vs time | 1 |
| B23 | `hill`, `twoHills` (energy against position); tasks #zeroRamp, #hill | start speed, height, zero | 1 (the link's own graph is kept) |
| B23 | task #ramp | μk | 2 |
| B24 | `loop`; task #loop | radius, normal force | 2 |
| B29 | `valley` with friction, `loop` | friction, normal force | 2 |
| B30, B32, B33, B37 | `valley`, `halfPipe`, ball in a loop; tasks #zero, #rollvalley | rolling kinetic energy | whole lab |

Shown before it is taught: Ball and Hollow ball in B22 to B29 (rolling is B32's Prep); the friction switch and "Landings
lose energy" in B22.

## Circular Motion (proposed)

Everything it has: seven situations (puck, flat curve, banked curve, conical pendulum, vertical circle, Ferris wheel,
satellite); mass, radius, speed, bank angle, string length, angle, height, road (dry, wet, icy);
3D, Top, Side, Follow, zoom; Velocity, Acceleration, Forces, Components, r t z axes, Values; the force table with ΣF_r beside mv²/r;
Hide forces; Cut the string; Circular speed; Run, back, step, slow motion.

| Stage | Bridges | Shows |
|---|---|---|
| 1 Going around | B6 to B8 | the one situation in the link; Run, back; radius and speed; Velocity and Acceleration; Top and 3D; Cut the string. **No forces at all** |
| 2 Forces toward the center | B17 to B20 | + Forces, Hide forces, the force table, mass, road, bank angle, Values, Side view, zoom |
| 3 Whole lab (no option) | B30, B36, B37 | + the situation menu, Components, r t z axes, step, slow motion, Follow |

| Bridge | Embed | Needs | Stage |
|---|---|---|---|
| B6, B7, B8 | `puck`; tasks #puck, #string | speed or radius, Run, Cut the string | 1 |
| B17 | `flat`; task #flat | speed, forces | 2 |
| B18 | `ferris`; tasks #bank-v, #cone | speed, angle | 2 |
| B19 | `vertical`; task #string | bottom speed | 2 |
| B20 | `banked`; task #wheel | speed, road | 2 |
| B30, B36, B37 | `ferris`, `orbit`; task #wheel | speed, height | whole lab |

Shown before it is taught: in B6 to B8 the note above the controls says "the tension is the centripetal force", the panel
says "Why it goes around: the forces are hidden", and the B6 try-it has a Show forces button. Forces start in B10's Prep and
centripetal force in B17's Prep. Stage 1 should drop the note and the panel as well as the buttons.

## Rotation Bench (proposed)

Everything it has: Turntable, Ramp and Beam; presets; platform (disk, ring, rod: M, R, ω₀, friction, slide time),
weights, forces, a dropped ring; ramp (angle, length, μs, μk) with four rolling shapes; beam (length, mass, pivot, supports,
loads, forces, the point P); Add, undo, redo; gravity; 2D and 3D, zoom; r × F, Forces, Motion, Lever arms, Values; graphs of
θ ω α, of I L K, of torques, speeds, energy; the before → now and torque tables; Hide values; Run, back, step, slow motion.

It appears only in graded tasks, and every task already hides the preset menu, the scene tabs and most values.

| Stage | Bridges | Shows |
|---|---|---|
| 1 Spin | B31 #spindown | platform M, R, ω₀, friction; Run, back; the clock; Motion |
| 2 Torque and I | B31 #seesaw, B32 #store, #push, B33 #roll | + weights, forces, beam, ramp, Lever arms, Forces, r × F |
| 3 Angular momentum and balance | B33 #chair, B34, B35, B37 | + L, supports, Add, the dropped ring |
| 4 Whole lab (no option) | review, class | + scene tabs, presets, 3D, undo, gravity |

Shown before it is taught: the r × F switch and Lever arms in B31's #spindown (torque is B31's Prep). In tasks the
Disk / Ring / Rod and Earth / Moon / Mars buttons are listed although they are fixed.

## Fluids Bench (proposed)

Everything it has: four scenes (Pressure, Buoyancy, Flow, Gas) with presets; six liquids, density, gravity; five vessels, a
probe; blocks of eight materials, density, sides, mass, Hang on a scale; pipe, leaky tank, roof; gauges, sections, flow rate,
pressure in; helium, nitrogen, argon, number, temperature, box width; Run, back, step, slow motion; Forces; graphs; Hide values.

It appears only in graded tasks. Here a stage is a question of **read-out rows** more than of buttons.

| Stage | Bridges | Shows |
|---|---|---|
| 1 Pressure and depth | B38 #diver | probe, h, ρgh, p − p₀, p |
| 2 Buoyancy | B39 Practice: #scale, #float | + blocks, F_G, F_B, the scale, V_sub/V |
| 3 Flow | B39 Prep: #nozzle, #venturi; B40 #roof, #landing | + pipe, tank and roof. For #nozzle only Q, A and v = Q/A; from #venturi on also p, ½ρv², ρgy and their sum |
| 4 Whole lab (no option) | B40 #rms, class | + Gas, scene tabs, presets, graphs |

Shown before it is taught (item 5 of the audit of 2026-12-22, checked again in the browser):

- **B39 #nozzle** lists ½ρv², ρgy and p + ½ρv² + ρgy (as dots) while the task is about continuity only. Bernoulli comes later
  in the same Prep. This is the clearest case.
- **B39 #float** lists p at the bottom of the tank, which the task does not use.
- **B38 #diver** lists pressure twice (kPa and atm). It shows no Bernoulli rows.
- **B40 #rms** lists the mean kinetic energy, (3/2)k_BT, Nk_BT/V and the pressure on the walls. The task needs only v_rms and T.

---

## What the Bridge pages would need

Nothing changes until a page uses the option.

**Try-its.** The link stands in two places that must stay identical: `physics1-book/pages/NN.html` (`<!--SIM:…-->`) and the
`tryit:` line in `intro-physics-i/afterclass/pages/NN.js`. Add to the end of the link:

| Page | Lab | Add |
|---|---|---|
| 11 | Forces, `preset=wall&hide=1` | `&stage=1` |
| 12 | Forces, `preset=push`; `preset=hanging` | `&stage=2` |
| 13, 14, 16, 17, 20 | Forces, every try-it | `&stage=3` |
| 25 | Momentum, `mode=track&preset=chase&hide=1` | `&stage=1` |
| 26 | Momentum, `lightHeavy`; `explosion` | `&stage=1` |
| 27 | Momentum, `sticky`; `equal` | `&stage=2` |
| 28 | Momentum, `mode=table&preset=crossing&hide=1` | `&stage=3` |
| 29 | Momentum, `chase`; `explosion`; `split` | `&stage=3` |

Every other embed stays as it is. `FIT` in `physics1-book/build.py` is keyed by the exact link, so each new link needs its own
row there. The old
row's heights work: a stage opens inside them. Below 700 px wide some frames scroll a little (up to 144 px) once a block or
cart is clicked; the whole lab scrolls there too, by as much or more.

**Graded tasks.** The page engine (`intro-physics-i/afterclass/engine`) builds these links, so it needs two small changes:
`items.js` copies a task's `stage` along with `lock`, `show` and `hide`, and `benchUrl` in `bench.js` adds `stage=`.

**Words on the pages.** B25 explains "the Collisions slider e" and says "not the Forces button in the row above". At stage 1
neither is on screen, so both remarks can go.

## Tests

`tools/forces-lab/test/t-stage.js` and `tools/momentum-lab/test/t-stage.js`: each stage keeps everything the one before had,
no stage changes the whole lab, All controls and back, hidden stays hidden, tasks. Where each control starts is one table in
`tools/<lab>/src/65-stage.js`; to move a control to another stage, change its number there.
