# Electrostatics Lab sources

`electrostatics-lab/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files in
`src/` joined in filename order. **Edit the files here, never the bundle**, then from the repo root:

    sh tools/electrostatics-lab/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/electrostatics-lab/build.sh test   # tests only

A failing suite stops the build. Then open `electrostatics-lab/?_cb=<new number>` (the browser caches hard).
Built like Forces Lab (same frame, label placement, undo, share link); the physics is new.

| File | Classes | Job |
| --- | --- | --- |
| `10-math.js` | `PHYS`, `V`, `ellipKE`, `Fmt` | Constants (1/(4πε₀), ε₀), 2D vectors, elliptic integrals, number formats (×10ⁿ, true minus). |
| `20-parts.js` | `Shape`, `Part` → `Charge`, `Probe`, `Voltmeter`, `Rod`, `Ring`, `Plates`, `Uniform`, `Conductor`, `Insulator`, `Gauss`; `ADD_MENU` | What can go on the bench, its fields and value ranges. |
| `30-scene.js` | `Scene` | The set-up: parts, layers, unit; ids and names (q₁, q₂ …); the JSON / base64url format. |
| `40-field.js` | `Field` | E and V anywhere in 3D; the conductor solve; forces, energy, flux, enclosed charge. |
| `42-lines.js` | `FieldLines` | Field lines (equal flux per line; see below). |
| `44-potential.js` | `Potential` | V on a grid: colour map, equipotentials (marching squares, thinned where they crowd). |
| `45-presets.js` | `PRESETS` | Sixteen set-ups, each with one thing to notice. |
| `50-view-history.js` | `View`, `History` | Pan/zoom in metres (30 cm across at 100%); undo. |
| `55-renderer.js` | `Renderer` | The canvas; labels placed clear of each other and of the corner controls. |
| `60-workbench.js` | `Workbench` | Every change, the selection, Values, a task's limits, the cached `Field`. |
| `62-gestures.js` | `Handles`, `PointerTool` | Select, drag (0.5 cm snap), gold handles, pan, pinch. |
| `64-share.js` | `ShareLink`, `Task`, `Summary`, `Bridge` | Links, the task protocol v1, the state summary, postMessage. |
| `70-panel.js` | `UI`, `Panel` | Toolbar, layer switches, the selected part's card and read-outs, overlays. |
| `80-component.js` | `Component` | Page controller (not covered by the node tests). |

## The model

- **The page is the plane z = 0 of a 3D world.** Point charges have the real 1/r² field. A rod lies in the page; a
  ring stands across it (axis in the page; exact field by elliptic integrals); plates are uniformly charged
  rectangles `Plates.DEPTH` = 4 m deep (exact corner formulas), so "large plates" give σ/ε₀. A uniform field is E₀
  with V = −E₀·r.
- **Bodies** (conductor, insulator, Gaussian surface) are an outline in the page, inflated to a closed 3D body: each
  half-slice at angle θ is a quarter circle of radius r(θ), so a circle is a sphere and a cavity is closed all round.
  Shapes: circle, the conductors-and-insulators sim's potato, square.
- **Conductors**: boundary-element solve as in the conductors-and-insulators sim (one potential per conductor, net
  charge fixed, or V = 0 when grounded; coarse mesh while dragging), but on the 3D surface with the 1/r kernel.
  Upper-half panels only (mirror symmetry); near panels use the exact potential/field of a flat rectangle.
  Checked: isolated sphere V within 0.3%, image-charge force within 1%, grounded induced charge −qR/d within 1%,
  cavity wall −q within 1%, interior field < 0.2% of the outside field. A charge let go in the metal joins the
  conductor. A total field under 0.3% of its largest part (a closed cavity, a null point) reads exactly 0.
- **Insulators**: charge spread evenly through the 3D body (a few hundred small charges); no polarization.
- **Gauss**: flux summed over the inflated closed surface (96 × 16 panels), enclosed charge counted by sampling.

## Field lines (`42-lines.js`)

After the conductors-and-insulators sim: equal flux per line, seeded where the flux is created. Lines start on +
charge and end on − charge, `FieldLines.PER` = 8 per nC (or per µC), spaced round each charge by equal outward flux,
starting from the direction of the other sources' field (so every symmetry of the bench is kept). Plates and a uniform
field get the line density a point charge has at `R0` = 6 cm. A conductor surface sends out the lines that arrived
on it plus 8 × its own charge, spread by its surface charge density; sinks short of lines get the missing ones traced
backwards from the gaps. Within 3 px of metal the direction is turned onto the surface normal (the panel model's
leftover tangential field is numerical); lines stop at null points. A sparse picture gets 2×, 4× … lines per nC;
over 420 lines, fewer. In a flat slice of a 3D field, lines from one charge spread as 1/r while E falls as 1/r², so
line density follows |E| only roughly (said in the Info panel); the arrows and colours are exact.

## Setup format (presets, undo, share links, `?setup=`)

`?setup=` is base64url of UTF-8 JSON:

    { "v": 1, "unit": "nC" | "µC", "layers": { "forces":0|1, "tip", "vectors", "field", "grid", "lines", "vmap", "equip", "axes" },
      "eqStep": <ΔV in V, optional>, "density": 0.5|1|2,
      "parts": [ { "k": "charge", "id": "q1", "x": m, "y": m, "q": C },
                 { "k": "probe", "id": "P", "x", "y", "q0": C },
                 { "k": "volt", "id": "V", "ax", "ay", "bx", "by" },
                 { "k": "rod", "x", "y", "ang": deg, "L": m, "Q": C },
                 { "k": "ring", "x", "y", "ang": axis deg, "R": m, "Q": C },
                 { "k": "plates", "x", "y", "ang": field deg (+ to −), "L": m, "d": m, "sigma": C/m², "n": 1|2 },
                 { "k": "uniform", "E": N/C, "ang": deg },
                 { "k": "conductor", "x", "y", "R": m, "shape": "circle"|"potato"|"square", "seed", "cav": 0|0.5, "Q": C, "ground": 0|1 },
                 { "k": "insulator", "x", "y", "R", "shape", "seed", "Q" }, { "k": "gauss", "x", "y", "R", "shape", "seed" } ] }

Values are clamped to the controls' ranges; unknown kinds and words are dropped. Other parameters: `?preset=<key>`,
`&values=0` (numbers hidden).

## Task protocol v1 (docs/BENCH-TASKS.md)

- `task=1` hides Presets and Share; New becomes Reset (back to the task's set-up).
- `allow=` kinds: `charge probe volt rod ring plates uniform conductor insulator gauss`.
- `lock=` part ids, or `all` (every part as set up), `add`, `view`, `layers`, `values`, `unit`.
- `show=` / `hide=` layers (`forces tip vectors field grid lines vmap equip axes`); `hide=` also takes `values` (every
  number), or one kind of number: `E V F U dV W flux Q`.
- Messages as in the doc: `ready`, `state` (debounced, at most 5/s), parent → `get`, `reset`. No `run` (nothing runs).

**State summary** (`Summary.state`, SI, 6 significant figures, ids stable):

    { parts: [ { kind, id, label, x, y, q | q0 | Q | sigma | L | R …, shape, cavity, grounded } ],
      derived: { P: { E: {x,y,mag,angle}, V, F: {…}, inMetal, parts: [ { id, E } ] },
                 forces: { q1: { net: {x,y,mag,angle}, parts: [ { from, F } ] } },
                 energy: { pairs, withSpreadCharge, note }, voltmeter: { VA, VB, dV, W },
                 conductors: { cond1: { V, Q, Qouter, Qcavity } }, gauss: { id, flux, Qenc, QencOverEps0 } },
      run: { running: false, t: 0, ended: false }, changed: { ids, count }, unit, values }

**Worked goal test** ("place a third charge so that the field at P is zero"; in `test/t-protocol.js`):
set-up q₁ = q₂ = +4 nC at (∓4, 0) cm, P at (0, 3) cm; `task=1&allow=charge&lock=q1,q2,P&setup=…`. Checks, most
important first:

    [ { test: s => s.parts.filter(p => p.kind === 'charge').length === 3, say: 'Add one more charge (you need three).' },
      { test: s => s.derived.P.E.mag < 50,  say: 'The field at P is not zero yet: which way does it point, and where must the new charge go to cancel it?' } ]

(+1.73 nC at (0, 6) cm meets it: E₀d²·4πε₀ with E₀ = 1.73×10⁴ N/C, d = 3 cm.)

## Tests

`t-physics` (hand calculations: Coulomb, three charges, the worked example, zero-field point, dipole 1/r³, plates σ/ε₀
and σ/2ε₀, rod and ring against brute-force sums, energy, E = −∇V, conductors against image charges, cavity, shielding,
insulator, Gauss), `t-lines` (counts, mirror and rotation symmetry, density, no lines through metal or into an empty
cavity, right angles at metal, plates, uniform field, cap), `t-presets` (every preset and what its note promises; no
derived value exactly 1), `t-bench` (building by hand, drags and handles, absorption into metal, panel and renderer in
every state, Values off hides every number, no label over another at five canvas sizes, drag frame time),
`t-protocol` (parameters, the goal test, summary, messages, links).

## The 3D view (`56-renderer3d.js`, `Cam` in `50-view-history.js`)

2D / 3D pills on the canvas switch views of the same scene (2D is the default and unchanged). In 3D the page (z = 0) is
a translucent floor carrying the slice's field lines, equipotentials and colours; charges, P and the voltmeter's leads
can sit off the page (`z`, typed in their card or dragged) with dashed drop lines to the page; rods are tubes, rings
3D rings, plates translucent walls (a 12 cm piece of their 4 m depth), conductors and insulators their rounded bodies,
the Gaussian surface a wire sphere. Vectors (positions, separation and unit vector, forces with parts and tip to tail,
E at P with parts) are G3 cone arrows; the selected point and the net E / F at the selected thing get dashed x, y, z
legs. "3D lines" adds true field lines in space (`Lines3D`: 2 per nC, seeded on a Fibonacci sphere, so their density
follows |E|). Camera: drag empty space to orbit, wheel / pinch to zoom, buttons Home, From above (the 2D picture),
Along x, Along y. Drag scheme: a charge, P or lead moves in its own plane (parallel to the page through its z);
its gold ↕ handle, or Shift + drag, changes z. Links carry `z` (charges, P), `az`/`bz` (leads) and
`view: { mode, az, el, zoom }`; links without them load on the page in 2D. The state summary adds `z`, `view.mode`,
and each vector's `z` and `elevation`. `test/t-3d.js` checks it.
