# Labs audit, 2026-12-22

Two naive students went through Physics 1 Bridges 1 to 40. This page covers only what they met *inside* the labs and
sims of this repo. Each finding was reproduced before anything was changed. "B21" means Bridge 21. No answers to graded
tasks are given here.

## Fixed

| Where | What a student met | Now |
|---|---|---|
| Universal Gravitation (B35, B37) | Show solution drew no arrows; the Forces button was lit when the arrows were hidden | Show solution draws the arrows; Forces is lit when they show; Random problem is always there while something is hidden |
| Kinetic Theory (B40) | Curve lit, no curve | Lit when the curve shows; Show solution draws it |
| Boat & River, Center of Mass | The same inverted button | Fixed. Center of Mass writes "center of mass", not "COM" |
| Circular Motion, Momentum Bench, Rotation Bench | Buttons stayed lit while hidden things were not drawn | Not lit while hidden; pressing one shows it |
| Forces Bench, Energy Track (B21 to B25, B29, B32, B33) | Run widened the buttons, wrapped the row, and pushed the graph out of the frame | Run and Pause have one width; the picture and graph fit the frame before and after Run |
| Forces Bench (B14 to B17, B20, B21) | Hidden values could be read in the panel, on the graph and in the summary | Hidden in every place |
| Forces Bench (B14, B13) | Only the ramp's thin top line could be clicked; 29.5° was shown as 30°; elevator graphs opened along x | The whole ramp can be clicked; the angle has a decimal; graphs open along the direction of the motion |
| Momentum Bench (B25 to B29, B36, B38) | "cm" next to a scale in meters; empty gray below the lab on a tablet; the satellite could not be tapped on a phone | "center of mass"; the picture uses the space; the satellite is clear of the buttons, with a 24 px touch radius |
| Motion Bench (B2, B9) | The graph to sketch on had only "0" on its axis; labels covered the checked sketch | Numbers up the side, the sketched graph is the tallest, labels stay above the curves |
| Motion Bench (B3, B4, B6, B7) | Runner and bus were "Car A" and "Car B"; no meeting time; wrong subtitle for a ball; the results table was cut after the race | All four fixed |
| Circular Motion (B8, B18 to B20, B30, B36) | With hide=1 the answers were on screen before Run; on a phone the buttons covered the puck; a typed 59.3 became 59; "along t" was not explained; British spellings | All fixed |
| Rotation Bench (B31, B34, B35, B37) | On a tablet, Run made the frame shrink until table rows were cut; on a phone the zoom buttons covered the clock; the force angle did not say from where | All fixed |
| Fluids Bench (B38 to B40) | Units cut or outside their card; an out-of-range number was changed in silence; an empty graph strip with one tab, "Off" | All fixed |

## Decisions

Seth decided 1, 4 and 5 on 2026-12-22; they are built. 2 and 3 are still open, at their defaults.

1. **Earth and Moon center of mass (B36, B38).** At the starting zoom the marker covers the whole Earth, so "is it inside
   the Earth, and where?" cannot be seen without about 12 presses of +. Options: (a) the page tells students to zoom in;
   (b) the preset opens with a small close-up of the Earth in a corner. **Decided: (b). Built:** the `moon` preset has a close-up of the
   Earth in a corner, with the center of mass in it.
2. **Beam held up by a rope (B34 Q8).** The question describes a wall with a pin; the lab draws a cone standing on the
   floor. Options: (a) reword the question to match the picture; (b) add a wall and a hanging sign to the Rotation Bench.
   *Default: (a). Still open.*
3. **Atwood machine with a massive pulley (B32).** After a while one block reaches the pulley, the rope jerks, and the
   numbers no longer match the calculation. Options: (a) the page says to pause early; (b) the clock stops by itself when
   a block reaches the pulley. *Default: (a), since (b) changes every pulley setup. Still open.*
4. **Which friction coefficient counts (B13).** The box and the cart each list one. The lab uses the one of the surface
   underneath, and now labels it "(its top)". Options: (a) leave it; (b) hide the unused one.
   **Decided: (b). Built:** a block's card shows only the coefficients that count for what it touches, always as μ_s and μ_k.
5. **Rows nobody has been taught (B38 to B40).** In graded tasks the Fluids Bench still lists hidden rows such as
   p + ½ρv² + ρgy. Options: (a) leave them; (b) list only the rows each task names. 
   **Decided: (b). Built** as stages (`stage=1` to `5`, see STAGED-CONTROLS.md); each task's link still has to ask for its stage.

Also decided and built on 2026-12-22:

- **A wall in the Forces Bench**: Add, then Wall; friction holds a pushed block up; preset "Pushed against a wall" (`wallPush`).
- **Circular Motion before forces** (B6 to B8): `stage=1` shows only velocity and acceleration. "Hide forces" no longer hides
  the acceleration arrow; "Acceleration" has its own button. After `hide=1` both are off until pressed.
- **Stages** in all seven Physics 1 benches: STAGED-CONTROLS.md.
- **Names**: the labs are called benches on screen (Forces Bench, Motion Bench, ...). Addresses did not change.

## For the pages helper

- **Center of mass** in Momentum Bench is already ON when it opens (as are Momentum, Total momentum, Forces, Paths and
  Numbers; Velocity is off). Do not tell students to turn it on.
- **Universal Gravitation** with `hide=1`: buttons "Random problem" and "Show solution"; the "Forces" button is off.
  After Show solution the arrows show and "Forces" is lit.
- **Kinetic Theory** with `hide=1`: "Curve" is off; pressing it, or Show solution, draws the curve.
- **Kepler's Laws** now reads `?mode=ellipse|areas|orbits&a=&e=&N=&M=&r=&hide=1`. Use `hide=1` where students predict first.
- **Circular Motion** with `hide=1`: before Run there is no note, no design speed, no period, no v_circ or v_esc; only v (and
  the height). Pressing "Show forces" brings them all back. Use it for the period (B30), the escape speed (B36) and "cut the
  string" (B6).
- **Reset**: Rotation Bench and Fluids Bench tasks now have a button "↺ Reset" (it was "Start over"). In Circular Motion the
  button is "↺ Reset", or only "↺" on the two car scenes on a laptop.
- **Momentum Bench** marker and rows say "center of mass", not "cm". The slider "Collisions e" needs one line on the page: e = 1
  bounces perfectly, e = 0 sticks.
- **Motion Bench**: "Just miss the bus" labels Runner A and Bus B; the police chase labels Police car A and Speeder B. The preset
  is "Turning around".
- **Frame heights**: between 600 and 759 px wide the labs already stand side by side, but the pages' `data-fit` heights there
  were measured stacked, so the frame is taller than needed. Add a row for that width. Enough height at 752 px: Motion 940,
  Forces 1065, Energy 955, Momentum 1065, Circular 785.
- **B14 ramp figure**: "mg cos θ" loses its θ in the page's own drawing (inline SVG), not in a sim here. The arrow should be
  F_G; its two parts can stay mg sin θ and mg cos θ, or F_G sin θ and F_G cos θ to match the symbol.

## Not fixed and why

- **"3.5 became 13.5, then 9" (B34, Center of Mass).** Typing over a selected number works; the auditor's triple-click did
  not select. The box still limits to its maximum without a message.
- **"Only Show solution on arrival" (B37).** Not reproduced; both buttons are now there whenever something is hidden.
- **Numbers in the panel trail the picture while running** in the Energy Track. They agree when paused.
- **Phones: a few Motion Bench frames are still too short**, so the lab scrolls a little inside its frame: 8 to 110 px for
  most, about 330 px for the two "Drive the cart" labs. The picture and graphs are in view; the panel below scrolls.
- **Drills** (`drills/`) are a published copy from another repo and were not touched.

## Could not verify

- A real phone or tablet: touch was tested in Chromium at 390 × 844 and 820 × 1180 only. Safari was not tested.
- The Bridge pages load the public site, so the fixes show there only after a push. They were tested here with the same
  links and frame sizes.
