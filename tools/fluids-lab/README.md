# Fluids Bench sources

`fluids-lab/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files
in `src/` joined in filename order. **Edit the files here, never the bundle**, then from the repo root:

    sh tools/fluids-lab/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/fluids-lab/build.sh test   # tests only

A failing suite stops the build. Then open `fluids-lab/?_cb=<new number>` (the browser caches hard).
The bundle was first made with `markup.py --create` (Circuit Bench's bundle as the donor, as Forces Bench was).

Fluids Bench is the Physics 1 bench for the fluids unit (one bench, many tasks: `docs/BENCH-TASKS.md`), with a
small thermal corner. Four scenes share one look and one set of controls:

| Scene | What is on it | Clock |
| --- | --- | --- |
| **Pressure** (`tank`) | Vessels of five shapes (straight, funnel, bottle, slanted, U-tube) filled to chosen heights, joined at the bottom or not; up to three pressure probes that go anywhere; a U-tube whose left arm can be closed onto gas (or a vacuum) and whose right arm can carry oil. | none (statics) |
| **Buoyancy** (`float`) | A tank and up to three blocks of a material (or a density) and size; free (floats, sinks, bobs) or on a spring scale. Forces drawn: F_G, F_B, F_N or F_T, and F_D while it moves. | the bobbing |
| **Flow** (`flow`) | Three set-ups: a **pipe** of 2–6 sections (drag each wider, narrower, higher, lower) with gauges and tracer dots; a **leaky tank** with up to four holes (kept full, or draining); a **roof** in the wind. | the flow, the draining, the wind |
| **Gas** (`gas`) | N molecules of helium, nitrogen or argon in a box a few nm across, coloured by speed; temperature slider and a piston. | the molecules (1 s on screen = 10 ps) |

| File | Classes | Job |
| --- | --- | --- |
| `10-math.js` | `Fmt`, `Data`, `Rand` | Number formatting (Pa/kPa/atm, N/kN, cm/m, L, ×10ⁿ; true minus), the liquids, materials, planets and gases, a seeded generator. |
| `20-tank.js` | `Tank` | Vessel shapes, levels, the U-tube's levels and ranges, the pressure anywhere (`at()`), what a vessel's bottom feels (`info()`). |
| `30-float.js` | `Float` | The level (solved exactly), where blocks rest (`place()`), forces, RK4 bobbing, the recording. |
| `35-flow.js` | `Flow` | Pipe shape, continuity and Bernoulli (`point()`), tracer dots; Torricelli and draining (RK4); the roof. |
| `38-gas.js` | `Gas` | Molecules, wall hits, the measured pressure, Maxwell–Boltzmann. |
| `40-bench.js` | `Bench` | The setup, clamping (`clean`/`fix`), edits, add/remove, drag handles, the clock, what changed, the **state summary**. |
| `45-presets.js` | `PRESETS` | Twenty ready-made setups, each with one line on what to notice (its numbers are tested). |
| `50-view.js`, `55-renderer.js`, `57-graphs.js` | `View`, `Renderer`, `Graphs` | Drawing; labels placed clear of each other (`Renderer.put`, as in Forces Bench); the graph strip. |
| `62-gestures.js` | `PointerTool` | Press, drag, release. |
| `64-share.js` | `B64`, `Link`, `Task`, `Protocol` | Share links, a task's limits, the postMessage protocol. |
| `70-panel.js` | `UI`, `Panel` | Everything the markup binds to. |
| `80-component.js` | `Component` | The page controller. Not covered by the node tests. |

## The model

- **Pressure.** `p = p₀ + ρ g h`, h the depth below the free surface of the liquid the point is in; the vessel's
  shape never enters. Under a U-tube's oil each layer adds its own: `p = p₀ + ρ_oil g h_oil + ρ g h_water`, shown that way. Every vessel is 10 cm deep into the page (bottom area = width × 10 cm, so the "only h
  matters" read-outs can compare the push on the bottom, (p − p₀)A, with the liquid's F_G). Joined vessels share
  the first one's level. A U-tube keeps its liquid's volume (y_left + y_right = 2 × fill) and balances pressure at
  equal depth: Δy = (ρ_oil g h_oil − p_gas,gauge)/(ρ g). Its sliders are limited so both levels stay in the straight
  arms. Planets: Earth (g = 9.8, p₀ = 101.3 kPa), Moon (1.62, 0), Mars (3.71, 610 Pa).
- **Buoyancy.** F_B = ρ_liquid V_sub g. The liquid's volume is fixed, so the level is solved from
  A_tank h − Σ V_sub(h) = V_liquid (bisection to machine precision). Resting places are found by iterating to
  F_B = F_G (free, can float), the floor (sinks, F_N = F_G − F_B) or the string (on a scale, F_T = F_G − F_B; a
  block on a scale that would float rises off the string, which goes slack). Motion: m a = F_B − F_G + F_D,
  F_D = −b v (sub/h), b = 2 ζ √(k m) with ζ = 0.15 and k = ρ g a/(1 − a/A_tank), RK4 at 1/600 s; the floor and
  the string stop a block dead. When everything has been still for 1 s the run ends and the blocks are set exactly
  at rest. Not modelled: the water's own motion, added mass, blocks touching each other (they cannot be dragged
  into each other), tipping.
- **Flow.** Ideal, steady, incompressible, one-dimensional: v = Q/A, p + ½ρv² + ρgy constant along the centre
  line (y above the floor), tapers between sections smooth (0.28 m long). The lowest pressure is flagged below
  2.3 kPa (water boils) and below zero (impossible). Torricelli: v = √(2 g h), range R = v √(2Y/g) = 2√(hY);
  draining dh/dt = −Σ a v / A_tank by RK4 at 1/240 s (tested against the exact single-hole √h(t)); a tank may have no
  holes yet (a task's start: "+ Hole"), and then keeps its level. Roof: lift ½ ρ_air v² A with ρ_air = 1.20 kg/m³; the
  roof is always on Earth (no planet chips; a set-up that names another planet opens on Earth), because its air is Earth's.
- **Gas.** Ideal gas in 3D (drawn face on), elastic walls, no collisions between molecules. Speeds drawn from
  Maxwell–Boltzmann and scaled so the sample's mean ½mv² is exactly (3/2)k_B T. The measured pressure is the
  wall impulse over the last 200 ps divided by time and wall area; over 2 ns it is within 5% of N k_B T/V.
  Temperature and the piston change things live (the speeds rescale; the piston keeps speeds = isothermal).

## The setup format (presets, share links and `?setup=` are the same)

Plain JSON, base64url-encoded in a link. Everything is SI. Missing parts come from the scene's first preset;
every number is clamped to its control's range; ids that are missing are made (`v1`, `p1`, `b1`, `s1`, `g1`, `h1`).

```js
{ v: 1, scene: 'tank' | 'float' | 'flow' | 'gas',
  liquid: 'water' | 'salt' | 'oil' | 'alcohol' | 'glycerin' | 'mercury' | 'custom', rho: 1100 /* custom only */,
  planet: 'earth' | 'moon' | 'mars',
  tank:  { connected: false, vessels: [{ id, shape: 'straight'|'funnel'|'bottle'|'slant'|'utube', x, w, H, fill, gas /* utube: Pa gauge, null = open */, oil /* utube: m */ }],
           probes: [{ id, x, y }] },
  float: { W, H, D, fill /* depth with no blocks */, blocks: [{ id, mat: 'cork'|'pine'|'oak'|'ice'|'brick'|'aluminum'|'steel'|'gold'|'custom', rho, w, h, d, x, y /* bottom; null = where it rests */, hang }] },
  flow:  { kind: 'pipe'|'leak'|'roof',
           pipe: { Q /* m³/s */, p1 /* Pa absolute */, L, sections: [{ id, d, y }], gauges: [{ id, x }] },
           leak: { W, D, H, stand, h, keep, holes: [{ id, y, d }] },
           roof: { v, A, m } },
  gas:   { gas: 'he'|'n2'|'ar', N, T /* K */, Lx /* m */, seed } }
```

Only the current scene's part needs to be there (a flow set-up's gaps are filled from the first preset of its own `kind`). `?preset=<key>` opens a preset by name (`depth`, `shapes`,
`connected`, `manometer`, `oilwater`, `barometer`, `deep`, `float`, `scale`, `bob`, `iceberg`, `mercury`, `venturi`,
`hill`, `hose`, `torricelli`, `drain`, `roof`, `gas`, `helium`). Also `&values=0` (numbers off) and `&graph=<tab>`.

## Task protocol, version 1

**URL.** `task=1` hides the scene tabs, the presets, the share link and "All sims"; "↺ Start over" (and the
parent's `reset`) go back to the task's own setup. `setup=` as above. Unknown parameters and words are ignored.

| parameter | words this bench knows |
| --- | --- |
| `allow` | kinds that may be added: `probe`, `straight`, `funnel`, `bottle`, `slant`, `utube` (or `vessel` for any of them), `block`, `gauge`, `section`, `hole` |
| `lock` | a part's id (`b1`, `v2`, `s3`, `g1`, `h1`, `p1`, …), one setting of one part (`b1.rho`: a block's density, mass and material go together; `b1.w`; such a part cannot be removed), or `liquid`, `gravity` (the planet), `scene` (also the flow set-up), `add` (no adding or removing), `move` (no dragging), `run`, `connected`; field words `density` (a block's ρ, mass, material; the roof's mass), `size` (widths, heights, depths, the stand, a hole's diameter, N), `fill` (liquid heights, the oil, keep-full), `flow` (Q), `pressure` (p₁, a U-tube's gas), `shape` (vessel shape, pipe sections, hole height), `temperature`, `volume` (the piston), `hang`, `wind`, `gas` (the kind of gas: the gas's part id is also `gas`, and the word means only this; lock `gas,temperature,volume,size` to freeze the whole gas) |
| `show` / `hide` | `values` (every number), `forces` (the arrows), `graph`, `readouts` (the panel's list), `pressure`, `speed`, `depth`, `buoyant` (F_B's number), `scale` (the scale's reading), `volume`, `level`, `range`, `fraction`, `theory`, `size`, `flow`, `lift` (the roof's F_lift, v_lift, the "torn off / held down" note and banner, the roof turning red and rising; its arrow goes with `forces`, its graph with `graph`) |

A hidden number reads `•••` in the panel and is left off the canvas (the symbol stays). `show` only matters for
something a `hide` also names. `hide=pressure` also takes the lowest pressure out of a pipe's note (in a level Venturi
it is the narrow part's) and the needles off the gauges' dials; on the Gas tab `hide=pressure` (or `theory`) also drops the
"walls / theory" note. In a task the hint under the canvas names only what the task leaves free (leaky tank, roof, gas). A number box shows at most six significant figures
(a density worked out from a typed mass reads 2304.53, not 2304.5267).

In a task the bench opens (and Start over returns) with the first part the task leaves free selected, so its card shows
the one control the task is about (a nozzle `s4` when `s1`–`s3` are locked). A drag handle that sets only one setting
is not offered when that setting is locked (`lock=s2.y` leaves `s2`'s width handle and removes its height one;
`lock=fill` removes the surface handles). Graded tasks that use this bench: `intro-physics-i/afterclass/tasks/fluids.js`.

**Messages** (only with `task=1` and inside a frame; messages are taken only from `window.parent`). To `window.parent`,
each with `{ source: 'bench', v: 1, lab: 'fluids-lab' }`: `ready` once, then `state` with `{ state, setup }` (`setup`:
the bench now as a set-up code, for the page to save; right after `ready`, after changes at most five a second, and at
the start, stop and end of a run), `size` with `{ width, height }` (the card, `[data-bench-card]`, whenever it changes), and
`event` with `name` = `run-start`, `run-stop`, `run-end`, `settled` (blocks at rest), `land` (a block hit the
bottom, `data.id`), `hole-dry`, `drained`. From the parent, with `{ source: 'task', v: 1 }`: `get`, `reset`, `run`,
`pause`, and `{ type: 'load', setup }` (a student's saved work back on the bench; refused if it is another scene or set-up
or breaks a lock (`Task.lawful`); Start over and `changed` still go from the task's setup).

## The state summary

```js
{ lab: 'fluids-lab', scene, setup /* flow only: pipe | leak | roof */, liquid: { name, key, rho }, g, p0, planet,
  parts:   [...],   // what is on the bench, by kind (below)
  derived: {...},   // what the bench computes (below)
  run:     { running, t, ended },   // t in s (the gas: physical seconds)
  changed: { ids: [...], count } }  // part ids, plus 'liquid', 'gravity', 'scene', 'connected'
```

| scene | `parts` | `derived` |
| --- | --- | --- |
| tank | `vessel` {id, shape, x, width, height, fill, gas?, oil?}; `probe` {id, x, y} | `vessels`: {id, level, bottomArea, volume, liquidMass, liquidWeight, bottomPressure, bottomGauge, bottomForce} or for a U-tube {levelLeft, levelRight, oil, levelDifference, gasPressure, gasGauge}; `probes`: {id, p, gauge, atm, where (liquid, oil, gas, air, vacuum), vessel, depth, depthBelowSurface, layers}; `connected` (see the probe's depth, below) |
| float | `block` {id, material, density, width, height, depth, volume, mass, x, y, hanging} | `blocks`: {id, state (floating, floating (under), on the bottom, hanging, moving, not in balance, held), y, vy, submergedVolume, submergedFraction, aboveFraction, FG, FB, FT, FN, scaleReading, Fnet, floatsInThisLiquid, forces: [{kind: gravity/buoyant/normal/tension/drag, F: [x, y]}]}; `level`, `levelNoBlocks`, `levelRise`, `tankArea` |
| flow, pipe | `pipe` {flowRate, inletPressure, sectionLength}; `section` {id, diameter, area, height}; `gauge` {id, x} | `sections` (at their middles) and `gauges`: {id, v, p, gauge, (height, diameter, bernoulli), Av}; `bernoulli`, `lowestPressure`, `lowestAt`, `boils`, `impossible` |
| flow, leak | `tank` {width, depth, height, stand, startLevel, keptFull}; `hole` {id, y, diameter} | `level`; `holes`: {id, depth, v, heightAboveGround, range, flow} |
| flow, roof | `roof` {windSpeed, area, mass} | `pressureDifference`, `lift`, `FG`, `lifts`, `speedToLift` |
| gas | `gas` {gas, N, T, width, height, depth, volume, moleculeMass} | `meanKE`, `meanKETheory`, `vrms`, `pressureTheory`, `pressureMeasured` (null before the run), `pressureTheoryAtm` |

SI throughout (Pa absolute unless the name says gauge, m, m³, kg, N, m/s, K, J). Numbers to six significant
figures. Ids stay the same from one message to the next.

**A probe's depth.** `depth` is the depth below the top of the liquid the probe is in (unchanged from before).
`layers` lists the liquids above the probe from the top down, each {liquid (key: water, oil, …), rho, depth}, and
`depthBelowSurface` is their sum (the depth below the free surface; null, with `layers` empty, in air, gas or a
vacuum). With one liquid there is one layer and all three depths agree. Under a U-tube's oil there are two:
`[{ liquid: 'oil', rho: 920, depth: h_oil }, { liquid: 'water', rho: 1000, depth: h_water }]`, h_oil being the whole oil
column and h_water (= `depth`) how far the probe is below the oil–water boundary. Then
p = p0 + g Σ rho × depth over the layers, while p0 + rho_water g × `depth` alone falls short by the oil's ρ g h: a goal
test about the pressure under the oil should use `layers`. The canvas and the panel show the same two depths as
h_oil and h_water (a bracket for each layer), with the rows ρ_oil g h_oil, ρ_water g h_water and their sum with p₀.

### Worked goal test: "make a block that floats with 40% of its volume above the water"

The page opens the bench with a steel block that sinks, the liquid and gravity locked, only blocks to add, and
the fraction read-outs hidden:

    fluids-lab/?task=1&lock=liquid,gravity&allow=block&hide=fraction&setup=eyJzY2VuZSI6ImZsb2F0IiwibGlxdWlkIjoid2F0ZXIiLCJmbG9hdCI6eyJXIjowLjgsIkgiOjAuNSwiRCI6MC4yLCJmaWxsIjowLjMsImJsb2NrcyI6W3siaWQiOiJiMSIsIm1hdCI6InN0ZWVsIiwicmhvIjo3ODUwLCJ3IjowLjEsImgiOjAuMSwiZCI6MC4xLCJ4IjowLjQsInkiOm51bGx9XX19

(the setup is `{ scene: 'float', liquid: 'water', float: { W: 0.8, H: 0.5, D: 0.2, fill: 0.3, blocks: [{ id: 'b1',
mat: 'steel', rho: 7850, w: 0.1, h: 0.1, d: 0.1, x: 0.4, y: null }] } }`). After the student sets the density to
600 kg/m³ the bench sends:

```json
{ "lab": "fluids-lab", "scene": "float", "liquid": { "name": "Water", "key": "water", "rho": 1000 }, "g": 9.8, "p0": 101300, "planet": "earth",
  "parts": [{ "kind": "block", "id": "b1", "material": "custom", "density": 600, "width": 0.1, "height": 0.1, "depth": 0.1, "volume": 0.001, "mass": 0.6, "x": 0.4, "y": null, "hanging": false }],
  "derived": { "blocks": [{ "id": "b1", "state": "floating", "y": 0.24375, "vy": 0, "submergedVolume": 0.0006, "submergedFraction": 0.6, "aboveFraction": 0.4,
      "FG": 5.88, "FB": 5.88, "FT": 0, "FN": 0, "scaleReading": null, "Fnet": 0, "floatsInThisLiquid": true,
      "forces": [{ "kind": "gravity", "F": [0, -5.88] }, { "kind": "buoyant", "F": [0, 5.88] }] }],
    "level": 0.30375, "levelNoBlocks": 0.3, "levelRise": 0.00375, "tankArea": 0.16 },
  "run": { "running": false, "t": 0, "ended": false }, "changed": { "ids": ["b1"], "count": 1 } }
```

The goal, checks in order, the first that fails gives the feedback (this exact function is run in
`test/t-protocol.js`):

```js
const goal40 = (s) => { const blocks = s.derived.blocks || [];
  if (s.scene !== 'float') return { pass: false, say: 'Open the Buoyancy scene.' };
  if (!blocks.length) return { pass: false, say: 'Put a block in the water.' };
  if (s.liquid.key !== 'water') return { pass: false, say: 'Use water for this one.' };
  const b = blocks.find((x) => x.state === 'floating') || blocks[0];
  if (b.state !== 'floating') return { pass: false, say: b.floatsInThisLiquid ? 'Let your block come to rest floating.' : 'Your block sinks: it is denser than water. What density would float?' };
  if (Math.abs(b.aboveFraction - 0.40) > 0.02) return { pass: false, say: b.aboveFraction < 0.40 ? 'It floats too low: less dense.' : 'It floats too high: denser.' };   // near, ±0.02
  return { pass: true, say: 'Yes: ρ_block/ρ_water = 0.60, so 60% under and 40% above.' }; };
```

## Stages (`65-stage.js`)
`stage=N` in the address shows only what a class has reached: 1 pressure and depth, 2 buoyancy, 3 continuity (Q, A and
v = Q/A), 4 Bernoulli (p, ½ρv², ρgy and their sum; the tank with holes; the roof), 5 molecules (v_rms and T), 6 or nothing
the whole bench. Mostly it is about the read-out rows: a row that comes later is left out, not shown as dots. Scenes,
presets, planets, Add, graphs, step and slow motion belong to the whole bench; what a task asks for by name
(`allow=block`, `show=graph`) is there at any stage, and what it hides stays hidden. An **All controls** button shows the
rest and goes back. `Stage.FROM` says from which stage each control or row is there, `has('word')` asks it.
Which Bridge opens which stage: `docs/STAGED-CONTROLS.md`. Tests: `test/t-stage.js`.

## Tests

| Suite | Covers |
| --- | --- |
| `t-physics.js` | p = p₀ + ρgh (water, salt water, the Moon); under a U-tube's oil, p = p₀ + ρ_oil g h_oil + ρ_water g h_water layer by layer (two oil columns, in the oil, just under it, deep); the same h in four shapes; the push on the bottom vs the liquid's F_G; the funnel's volume by hand; joined vessels; U-tube manometer, oil on water, barometer; floating fractions for six material/liquid pairs; level rise = V_sub/A; sinking F_N; scale readings in air, half and all under (8.53 N); slack string; three blocks' volume balance; RK4 settling, the undamped period 2π√(m/k), amplitude kept, dropping in, landing; continuity, Bernoulli along a pipe to 1e-8 Pa, the 6.84 kPa narrowing by hand, a raised section; tracer dots; Torricelli v and R; draining against the exact √h(t); a tank with no holes keeps its level; hole-dry, hole-dry, drained once each; the roof; the roof on Earth only; `{ kind: leak }` filled from its own preset; the gas clock (1 s = 10 ps); the gas's ⟨½mv²⟩, momentum, v_rms, wall pressure over 2 ns within 5%, heating, the piston, helium vs nitrogen. |
| `t-presets.js` | Every preset loads as written, is small, survives a share link, has a note with no quantity of exactly 1, runs; every number each note quotes, as the note writes it; share links and clamping. |
| `t-bench.js` | Building each scene by hand (add, drag, edit, clamp, remove, start over) through the PointerTool and Bench; the panel, the canvas and every graph in every preset, selection and values state; **no canvas label over another, or off the canvas, in every preset at 560 × 400, 900 × 520, 700 × 450 and 366 × 290 (phone)**, set up, with each part selected, values on and off, and running; Values off leaves no number on the canvas or in the panel; oil on water: the panel's h_oil, h_water and ρ g h rows reproduce the probe's p by hand, the canvas names both layers, no label overlap (two oil columns, three probe places, four sizes); two probes under the oil share one h_oil. |
| `t-protocol.js` | The worked goal test; a probe's `layers` and `depthBelowSurface` (oil on water, one liquid, air); task mode (no way out, locks, allow, hide); unknown words ignored; ready/state/event; five states a second at most; run-start, run-end, settled; get, reset, run, pause; ids stable, six figures; a task opens on the part it frees; no handle for a locked setting; `hide=pressure` hides the pipe's lowest pressure; the open bench unchanged by both; `hide=lift` (rows, note, canvas); `lock=gas` is the kind of gas only; a task on a leaky tank with no holes yet (panel, canvas, labels, Run, + Hole, locks); the hint names only what a task frees; no walls / theory note with the pressure hidden. |

## Holding a stepper

`src/05-step-hold.js` is a copy of `tools/step-hold.js` (keep the two identical): a ± button marked `data-hold` keeps
stepping while it is held (docs/CONVENTIONS.md, "Holding a stepper keeps it going"). `test/t-hold.js` checks it with a
fake clock; `build.sh` runs it with the other tests.

## The text view (`08-text-kit.js`, `09-text-pane.js`, `72-words.js`)

For a student who uses a keyboard or a screen reader: the bench in words above the picture, with a list of the parts and a
control for everything that is otherwise done on the picture (choosing a part, placing a block and letting go, filling,
moving a vessel, putting a probe in a vessel). It is closed until asked for: a **Text view** button in the header that
appears only when Tab reaches it, or the menu; remembered in the browser (`benches.textView`, shared by the benches);
`?text=1` or `0` in the address decides. The picture's own description (`Words.describe()`) comes from the same words.

- `08-text-kit.js` is the Forces Bench's `07-text-kit.js` plus `pressed` on a button; `09-text-pane.js` is the frame, the
  same file in the Fluids, Optics and Circuit Benches; `72-words.js` is this bench's own part.
- What a task hides or locks: `Words` asks the Panel for each part's card and numbers, so a locked setting is not
  offered and its value not said, and a hidden number is said as "hidden". `t-words` looks for every hidden number of every preset.
