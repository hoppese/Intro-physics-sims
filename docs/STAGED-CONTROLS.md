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

## Electrostatics Bench (Physics 2)

| Stage | Physics 2 Bridges | Shows |
|---|---|---|
| 1 Charges and forces | B8 Practice | charges and conductors, + Add, undo, Reset, Forces, Grid, Snap, zoom, Values; for a charge: q, x, y and F_net |
| 2 Vectors | B8 Prep, B9 (forces) | + Vectors (the separation vector and its unit vector, source to the charge that feels the force), each pair's force, Tip to tail |
| 3 Fields | B9 (P), B10, B11, B12 | + the point P, E at P, field arrows and lines, rods, rings, plates, uniform field, insulators, nC and µC, 2D and 3D |
| 4 Flux and energy | B13 Prep, B14 Practice | + the Gauss surface, the energy U of the point charges |
| 5 Whole bench (no option) | B14 Prep on, class | + potential, equipotentials, voltmeter, presets, New |

| Page | Link now | Link to use |
|---|---|---|
| 8, step 3 | `electrostatics-lab?preset=sphere` | `electrostatics-lab?preset=sphere&stage=1` |
| 8, step 6 | `electrostatics-lab?preset=coulomb` | `electrostatics-lab?preset=coulomb&stage=2` |
| 9, 10, 12 | `electrostatics-lab?setup=…` | add `&stage=2` (forces only) or `&stage=3` (a point P, a field) |
| 11, charges on a line | `discrete-charge-builder-3d` | `discrete-charge-builder-3d?N=3&Q=5.4&size=9&x=4&hide=0` |
| 11, dipole | `electric-dipole-in-field` | `electric-dipole-in-field?hide=energy,turn` |
| 13, two charges and their energy | `electrostatics-lab?setup=…` | add `&stage=4` |
| 14, let it roll | `pe-landscape` | `pe-landscape?unit=nC` |
| 14 Prep, 15 | `electrostatics-lab?setup=…` | no stage; `&snap=0.1` where a place must be hit closely |
| 16, flux | `electrostatics-lab?setup=…` | add `&cover=flux` |

Tasks: `stage: 2` for Bridge 9 Practice, `stage: 3` for Bridge 9 Prep to Bridge 13 (the Gauss surface in the set-up shows at stage 3
too, without the energy), `stage: 4` for Bridge 14 Practice, none after that.

Two more link options of the Electrostatics Bench: `cover=` (any of `E V F U dV W flux Q`) shows "?" until the student presses
"Show the …", where `hide=` hides for good; `snap=` sets the step of a drag in cm (0.5 without it, 0.1 in a task, 0 for none).

A layer the preset turns on that belongs to a later stage is off at an early one. The page links stand in
`physics2-book/pages/NN.html` and `intro-physics-ii/afterclass/pages/NN.js`, with a `FIT` row in `physics2-book/build.py`.

## Circuit Bench (Physics 2)

| Stage | Physics 2 Bridges | Shows |
|---|---|---|
| 1 One loop | B17 | click a part: its value, ΔV, I and P; the switch; the meters; Reset, undo, zoom, Symbols, Show/Hide readings |
| 2 Series and parallel | B18, B19 Practice, B21 (ground wire), study bench 1 | + Add (battery, resistor, switch, voltmeter, ammeter), laying wire, Rotate, Flip, Delete |
| 3 Capacitors and the clock | B19 Prep, B20, B21, study benches 2 and 3 | + capacitor, two-way switch, a graph for each meter |
| 4 Whole bench (no option) | class | + presets, New, inductor, AC source, ground, internal resistance, clean-up, worked example, Share |

Run, Pause and t = 0 are there whenever the circuit has a capacitor. Reset brings back the circuit the page opened. **Symbols**
(at every stage, in tasks, and in the menu of the whole bench) is the key to the circuit symbols.

Three more link options: `cover=readings` opens with every reading as "?" until the student presses **Show readings** (Reset covers them
again; `hide=1` does the same with the words "Show solution"). `names=3:wires,5:person` writes a name on a part; parts count 1, 2,
3 … in the order `net=` lists them, without the wires.

| Page | Link to use (whole) |
|---|---|
| 17, "Turn up the volts" | `circuit-lab?net=b12.9-12.13@6_g12.14-12.16_r15.8-19.8@1800_a21.8-25.8_w12.8-12.9_w12.13-12.14_w12.8-15.8_w19.8-21.8_w25.8-27.8_w27.8-27.14_w12.14-27.14&stage=1&cover=readings` |
| 18, three ammeters | `circuit-lab?net=b12.9-12.13@9_g12.14-12.16_a13.8-17.8_r18.8-22.8@1200_a23.8-27.8_r29.9-29.13@2200_a27.14-23.14_w12.8-12.9_w12.13-12.14_w12.8-13.8_w17.8-18.8_w22.8-23.8_w27.8-29.8_w29.8-29.9_w29.13-29.14_w29.14-27.14_w23.14-12.14&stage=2&cover=readings` |
| 18, "How they share the volts" | `circuit-lab?net=b12.9-12.13@9_g12.14-12.16_r15.8-19.8@1500_r22.8-26.8@3900_v15.5-19.5_v22.5-26.5_w12.8-12.9_w12.13-12.14_w12.8-15.8_w19.8-22.8_w26.8-28.8_w28.8-28.14_w12.14-28.14_w15.5-15.8_w19.5-19.8_w22.5-22.8_w26.5-26.8&stage=2&cover=readings` |
| 19, open a branch | `circuit-lab?net=b12.8-12.12@9_g12.14-12.16_r21.7-21.11@2200_r28.7-28.11@3300_s22.4-26.4@0_a14.4-18.4_v18.7-18.11_w12.4-12.8_w12.12-12.14_w12.4-14.4_w18.4-22.4_w26.4-28.4_w21.4-21.7_w28.4-28.7_w21.11-21.14_w28.11-28.14_w12.14-28.14_w18.4-18.7_w18.11-18.14&stage=2&cover=readings` |
| 19, "Watch it charge" | `circuit-lab?net=b10.11-10.15@9_g10.16-10.18_s10.10-14.10@0_r15.10-19.10@4700_c23.11-23.15@0.47_v27.11-27.15_w10.10-10.11_w14.10-15.10_w19.10-27.10_w23.10-23.11_w23.15-23.16_w27.10-27.11_w27.15-27.16_w10.15-10.16_w10.16-27.16&stage=3&cover=readings` |
| 20, a way around the capacitor | `circuit-lab?net=b10.11-10.15@9_g10.16-10.18_s10.10-14.10@0_r15.10-19.10@2700_r22.11-22.15@6800_c27.11-27.15@1.5_v31.11-31.15_w10.10-10.11_w14.10-15.10_w19.10-31.10_w22.10-22.11_w27.10-27.11_w31.10-31.11_w22.15-22.16_w27.15-27.16_w31.15-31.16_w10.15-10.16_w10.16-31.16&stage=3&cover=readings` |
| 20, "Charge it, then let it out" | `circuit-lab?net=b10.11-10.15@9_g10.16-10.18_x15.10-12.9-12.11@0_r16.10-20.10@6800_c24.11-24.15@0.47_v28.11-28.15_w10.9-10.11_w10.9-12.9_w10.15-10.16_w15.10-16.10_w20.10-28.10_w24.10-24.11_w24.15-24.16_w28.10-28.11_w28.15-28.16_w12.11-12.16_w10.16-28.16&stage=3` |
| 21, two starts, one half-life | `circuit-lab?net=b10.11-10.15@6_g10.16-10.18_x15.10-12.9-12.11@0_r16.10-20.10@8200_c24.11-24.15@0.33_v28.11-28.15_w10.9-10.11_w10.9-12.9_w10.15-10.16_w15.10-16.10_w20.10-28.10_w24.10-24.11_w24.15-24.16_w28.10-28.11_w28.15-28.16_w12.11-12.16_w10.16-28.16&stage=3` |
| 21, the ground wire | `circuit-lab?net=b12.8-12.12@120_g12.14-12.16_r14.4-18.4@0.6_a20.4-24.4_r28.7-28.11@40000_s32.6-32.10@0_r32.10-32.13@0.8_w12.4-12.8_w12.12-12.14_w12.4-14.4_w18.4-20.4_w24.4-32.4_w28.4-28.7_w28.11-28.14_w32.4-32.6_w32.13-32.14_w12.14-32.14&stage=2&cover=readings&names=3:wires,5:person,7:ground%20wire` |
| 22, bench 1 | `circuit-lab?net=b10.8-10.12@12_g10.14-10.16_r14.4-18.4@1800_r23.7-23.11@3300_r30.7-30.11@4700_w10.4-10.8_w10.12-10.14_w10.4-14.4_w18.4-30.4_w23.4-23.7_w30.4-30.7_w23.11-23.14_w30.11-30.14_w10.14-30.14&stage=2&cover=readings` |
| 22, bench 2 | `circuit-lab?net=b10.11-10.15@9_g10.16-10.18_s10.10-14.10@0_r15.10-19.10@3900_c22.11-22.15@0.68_r27.11-27.15@5600_v31.11-31.15_a20.16-16.16_w10.10-10.11_w14.10-15.10_w19.10-31.10_w22.10-22.11_w27.10-27.11_w31.10-31.11_w22.15-22.16_w27.15-27.16_w31.15-31.16_w10.15-10.16_w10.16-16.16_w20.16-31.16&stage=3&cover=readings` |
| 22, bench 3 | `circuit-lab?net=b10.11-10.15@9_g10.16-10.18_x15.10-12.9-12.11@0_r16.10-20.10@5600_c24.11-24.15@0.68_v28.11-28.15_w10.9-10.11_w10.9-12.9_w10.15-10.16_w15.10-16.10_w20.10-28.10_w24.10-24.11_w24.15-24.16_w28.10-28.11_w28.15-28.16_w12.11-12.16_w10.16-28.16&stage=3` |

Four of these also change numbers, to avoid coincidences: 18 "share the volts" (3900 Ω, not 3000), 20 "way around" (2700 and 6800 Ω), 21 ground wire
(120 V, 0.6 and 0.8 Ω), 22 bench 2 (3900 and 5600 Ω, and an ammeter). The page text has to change with them.

Tasks: `stage: 1` for Bridge 17, `stage: 2` for 18 and 19, `stage: 3` for 20 and 21. They allow no parts to be added, so there is no
All controls button in them.

Waves Bench has no stages: its four tabs already keep the scenes apart. To take one layer away in a try-it, name it:
`waves-lab?preset=spring&hide=1,phasor` hides the numbers and the reference circle (the angle ωt + φ₀).

## Magnetism Bench (Physics 2)

| Stage | Physics 2 Bridges | Shows |
|---|---|---|
| 1 Magnets and compasses | B23 | + Add (bar magnet, uniform field, P), field lines, arrows, ⊙ ⊗, B at P, 2D and 3D, zoom, Values |
| 2 Fields of currents | B24, B25 Practice | + long wire, wire segment, loop, solenoid, right hand, tip to tail |
| 3 Force on a moving charge | B25 Prep, B26, B27 Practice | + particle, electric field, Run, Paths, Forces |
| 4 Forces on wires, torque | B27 Prep, B28, B29 | + the force on wires, μ and the torque on a loop |
| 5 Flux | B30 to B33 | + the flux through a loop, a moving loop with its EMF and current |
| 6 Whole bench (no option) | class | + presets, New, Ampère loop, moving charge as a source, point dipole, line spacing, slice |

| Page (its benches in order) | Add to the link |
|---|---|
| 23 | `&stage=1` |
| 24, both | `&stage=2` |
| 25 | `&stage=2`; `&stage=3` |
| 26 | `&stage=3`; `&stage=3&box=-9,-7,9,9` (the whole circle in the picture) |
| 27 | `&stage=3`; `&stage=4` |
| 28, both; 29 | `&stage=4` |
| 30 | `&stage=5` |
| 33, bench 1 | `&stage=3` |

Tasks: `stage: 1` for `compass`; 2 for `around`, `amps`, `cancel`; 3 for `aimV`, `setB`, `circle`, `straight`; 4 for `pushWire`, `twoWires`,
`moment`, `twistLoop`; 5 for `catchFlux`, `tiltFlux`. Three more link options: `note=0` (a preset without its note), `box=x0,y0,x1,y1`
(cm) and `zoom=1.5`. Try-its worth linking: `magnetism-lab?preset=helix&stage=3&note=0` (a helix in 3D), `magnetism-lab?preset=leaving&stage=5`
(a loop leaving a field).

### The three small induction sims

They have few controls and no stages. `rail-flux-bar`: `B` (negative: out of the page), `L`, `R`, `v`, `dir=left`, `hide=1` (each result
waits for "tap to check", and the current, the force and the induced field are not drawn before it). `faraday-induction?mode=rotor`: `N`,
`B` (mT), `f` (turns per second), `angle` (degrees) with `paused=1`, `hide=1`. `faraday-flux-explorer`: `mode=area|field|angle`, `hide=1`.
Their checks: `node tools/induction-sims-test.js`.

---

## Optics Bench (Physics 2)

| Stage | Physics 2 Bridges | Shows |
|---|---|---|
| 1 Reflection and refraction | B34, B35 Practice | Rays only: laser, flat mirror, block, half-disc, screen; angles at surfaces, grid, tape, angle tool, Hide rays. No images, no lens |
| 2 Lenses and ray tracing | B35 Prep, B36 Practice | + object, lamp, parallel beam, converging lens; extended rays; the images, named real or virtual, without d_o, d_i or m |
| 3 Mirrors and the lens equation | B36 Prep | + concave and convex mirror, diverging lens, d_o and d_i |
| 4 Magnification, instruments | B37, B38 Practice | + m |
| 5 Waves: slits | B38 Prep, B39 Practice | + the Waves tab: laser, single and double slit, grating, hair, bright orders, dark fringes, angles, cursors |
| 6 Polarization | B39 Prep, 40 | + the Polarization tab: unpolarized and linear light, polarizers, the component picture |
| 7 Whole bench (no option) | class | + Thin films, presets, Real and Chromatic, prism, white light, dispersion, partial reflections, N slits, round hole, envelope, wave plates, Reflection, 3D |

| Page (its benches in order) | Add to the link |
|---|---|
| 34 | `&stage=1` |
| 35 | `&stage=1`; `&stage=2` |
| 36 | `&cover=images&stage=2`; `&stage=3` |
| 37, both | `&stage=4` |
| 38 | `&show=eye,power&stage=4`; `&cover=wavelength&cursors=0&stage=5` |
| 39 | `&cursors=0&stage=5`; `&cover=meters&stage=6` |
| 40 | `&stage=4`; `&cursors=0&stage=5` (its text gives the wavelength); `&cover=meters&stage=6` |

Where a link has `hide=1`, the image numbers are hidden with the rays, so `cover=images` is not needed as well.

Tasks: `stage: 1` for `setIndex`; 2 for `setFocus`, `setLarger`; 3 for `setBeam`; 4 for `setLens`, `setScope`; 5 for `setSlits`, `setHair`;
6 for `setPolar`. `hide: ['images']` takes the image numbers out of a task, and `hide: ['wavelength']` the wavelength.
All nine were answered right and wrong with these options (2026-12-23).

More link options, in `tools/optics-lab/README.md`: `cover=wavelength,meters,images` (under a "Show the …" button), the same words in
`hide=` (gone for good), `note=0`, `cursors=0`, `show=eye,power`.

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
(`src/65-stage.js`; `67-stage.js` in Motion Bench, Energy Track and Optics Bench); to move a control to another stage, change its number there.
