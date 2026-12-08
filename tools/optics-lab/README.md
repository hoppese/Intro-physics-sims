# Optics Lab sources

The Physics 2 bench for the optics unit (one bench, many tasks: `docs/BENCH-TASKS.md`). Three modes share one look
and one page; the tabs in the title bar switch between them, and **Rays** is where the page opens.

| Mode | What is on it | What it is for |
| --- | --- | --- |
| **Rays** (`rays`) | The open ray-tracing bench, exactly as before: sources, lenses, mirrors, glass, screens; images; tape and angle tools. | reflection, refraction, TIR, dispersion, thin lenses and mirrors, aberrations |
| **Waves** (`waves`) | A source (a laser at any wavelength, five named lasers, the sodium D lines, two lines, white light, or two distant point sources), an aperture (single slit, double slit, N slits, a grating, a round hole, a wire or hair), a screen at L. The bench seen from above with a close-up of the aperture (d, a, D marked), the screen as a photograph would show it, the intensity graph, two cursors to measure with. Layers: orders m, dark fringes, the single-slit envelope, θ and the path difference at cursor A, the waves seen from above. | mλ = d sin θ, mλ = a sin θ, Δy = λL/d and when it fails, missing orders, N-slit sharpening, gratings and spectra, resolving two lines (R = mN), the Airy disc, Rayleigh's criterion (the eye, a telescope), Babinet (a hair) |
| **Polarization** (`pol`) | A beam through up to eight polarizers and quarter- or half-wave plates (2D: the beam from the side with the field seen end-on above each element, the component picture at each polarizer, a meter after each; 3D: the field along the beam in perspective), or **Reflection**: light meeting water, glass or diamond, s and p marked on each ray, R_s and R_p against the angle, Brewster's angle, polarizing sunglasses. | Malus's law, ½ for unpolarized light, crossed and three polarizers, circular and elliptical light, wave plates, Brewster's angle and glare |

`optics-lab/index.html` is a generated bundle. Its page markup is
`markup.html` and its script is the files in `src/` joined in filename order.
**Edit the files here, never the bundle**, then run from the repo root:

    tools/optics-lab/build.sh        # tests, then write the markup and the script into the bundle
    tools/optics-lab/build.sh test   # tests only

If a test suite fails, nothing is rebuilt. Afterwards open
`optics-lab/?v=<new number>` in a browser: the tests do not see pixels, and
the browser caches the bundle hard.

`markup.py --create` made the bundle in the first place by copying Circuit
Lab's (same fonts, React, KaTeX and runtime) and swapping in this page.

## What lives where

| File | Classes | Job |
| --- | --- | --- |
| `10-math.js` | `V`, `Angle`, `Spectrum`, `Glass`, `Fmt` | Vectors, degrees, wavelength → colour, the index of a glass at a wavelength, number formatting (true minus). |
| `20-elements.js` | `Element` → `Source` (`Laser`, `Beam`, `Lamp`, `Figure`), `Lens`, `Mirror`, `Solid` (`Prism`, `Block`, `HalfDisc`), `Screen`; `ELEMENTS`, `ADD_MENU`, `BOARD` | Everything that can stand on the bench: its settings (with limits), its outline, and what it does to a ray. |
| `30-scene.js` | `Scene` | The elements plus the View switches and the Real / Chromatic switches; names ("Lens 2"); snapshot / restore; encode / decode for share links. |
| `40-tracer.js` | `Tracer`, `Imager` | Follows every ray to the edge of the bench; finds where bundles cross or seem to come from. |
| `45-presets.js` | `PRESETS` | The fourteen ready-made benches. |
| `50-view-history.js` | `History`, `View` | Undo / redo snapshots; the pan-zoom window. |
| `52-measure.js` | `Measure` | The tape measure and the angle tool: not part of the scene (not saved, undone or shared); picked lines are let go when the bench changes. |
| `55-renderer.js` | `Renderer` | Paints the bench; places every label where it crosses the least light and no other label. |
| `60-workbench.js` | `Workbench` | Every change to the bench (add, copy, move, turn, type, preset, undo) and the traced result. |
| `62-gestures.js` | `PointerTool` | What a press, drag, pinch and release mean. |
| `64-share.js` | `ShareLink` | `?lab=…`, `?preset=…`, `&hide=1`. |
| `70-panel.js` | `UI`, `Panel` | Everything the toolbar, side panel and overlays show. |
| `12-wave-math.js` | `Num`, `Fraun`, `Light` | Fraunhofer intensities (slits, gratings, round hole, wire) on a flat screen, their exact averages over a pixel and over a band of wavelengths, the textbook conditions; colour (CIE 1931 for white light, the ray bench's colours for lasers) and the film-like tone curve. |
| `14-pol-math.js` | `Cx`, `Pol`, `Fresnel` | A beam's state as an unpolarized part plus a Jones vector; polarizers and wave plates; Stokes parameters and what kind of light it is; Fresnel reflectances, Brewster's angle. |
| `32-setup.js` | `MODES`, `FIELDS`, `Setup` | The one setup format for the whole lab (below): every setting's range and lock word, `normalize` (clamps), share codes, `parts`, `diff`. |
| `46-mode-presets.js` | `MODE_PRESETS` | 12 Waves and 13 Polarization presets, each with one line on what to notice. |
| `47-waves.js` | `WaveModel` | One Waves setup worked out: I(y), the photograph and graph strips, the derived numbers for the panel and the summary. |
| `48-pol.js` | `PolModel` | One Polarization setup worked out: the light after each element, the component picture, the reflection scene. |
| `58-mode-renderer.js` | `ModeRenderer`, `WaveRenderer` | The shared label placer; the Waves canvas. |
| `59-pol-renderer.js` | `PolRenderer` | The Polarization canvas, 2D and 3D (the shared G3 kit, `tools/g3-kit.js`, inlined by `sim-script.py apply`), and the reflection scene. |
| `66-task.js` | `TaskLink`, `RayRules`, `TaskBench`, `Bridge` | URL parameters, the ray bench's lock rules (a `Workbench` whose every change is checked), the postMessage protocol. |
| `68-lab.js` | `Lab` | The page's state over the three modes: the ray `Workbench`, the setup of the other two, undo, Values, cursors, clock, 3D camera, a task's rules, **the state summary**. |
| `72-mode-panel.js` | `ModePanel`, `ModePointer` | The tabs; the ray panel in a task; the Waves and Polarization panels; their canvas gestures. |
| `80-component.js` | `Component` | The page controller: DOM events in, renderers and panels out, the protocol in a frame. Not covered by the node tests. |

Nothing in files 10–50 touches the canvas or the DOM, which is what lets
`test/` run them under plain node.

## The model

- Lengths are centimetres, angles degrees counter-clockwise from +x,
  wavelengths nanometres. The bench is `BOARD` (320 × 220 cm).
- **Two switches for the whole bench** (`Scene.OPTS.real`, `.chroma`; the
  Real and Chromatic checkboxes beside New; both off to start). An element
  reads them through `el.scene`, which `Scene.add` sets; an element on no
  bench is ideal.
- **Lens**: ideal, a thin lens: every ray obeys 1/s + 1/s′ = 1/f however far
  it is from the axis. With *Real*, a symmetric biconvex / biconcave piece of
  glass refracting by Snell's law at both faces; the radius is found by
  bisection on the thick-lens formulas so that paraxial rays focus exactly f
  from the lens's middle (so F means the same in both modes), and the
  height is kept unless the faces would meet (half-height ≤ 0.9 R); a strong,
  tall lens is thick, and light near its rim is totally internally reflected. With *Chromatic*, the glass
  disperses: an ideal lens uses f(λ) = f (n − 1)/(n(λ) − 1), a real one n(λ)
  in Snell's law; f is quoted at 589 nm. The lens's Index n shows only when
  Real or Chromatic is on, its Dispersion only with Chromatic.
- **Mirror**: flat, or curved. A curved mirror is *ideal* (obeys the mirror
  equation everywhere) or, with *Real*, a true circular arc with spherical
  aberration. Mirrors have no chromatic aberration. The back absorbs.
- **Object** (`Figure`): an arrow, tree or dog standing on its foot (the
  element's position). Light leaves its tip: the three principal rays for the
  nearest lens or curved mirror it faces, or a fan if there is none (or by
  choice). Three unseen *ghost* rays from the foot (`result.ghosts`, never drawn
  or counted) let the Imager find the foot's image too; the image is drawn as
  the same picture from foot′ to tip′, turned for an even number of reflections
  and mirrored for an odd number.
- **Glass** (`Prism`, `Block`, `HalfDisc`): Snell's law at every face, total
  internal reflection past the critical angle. The index is
  n(λ) = n + B (1/λ² − 1/0.589²) with λ in micrometres; `n` is the "Index n"
  setting (its value at 589 nm), and the "Dispersion" setting is n(400 nm) − n(700 nm),
  so B = Dispersion / (1/0.4² − 1/0.7²) (`Glass.K`). Dispersion = 0 gives
  a glass with no dispersion (used by the `snell` and `tir` presets so a hand
  calculation matches whatever the colour).
- **White light** is traced as a handful of wavelengths; the angles shown are
  for yellow (589 nm).
- **Partial reflections** (View menu) use the Fresnel equations for
  unpolarised light and are dropped below `Tracer.I_MIN`.
- **Images** (`Imager`): for each point source, parallel beam or object (tip and foot), after each
  element its rays meet, the bundle is tested for a common point. Rays that
  really cross there give a real image; rays that only seem to come from there
  give a virtual one. If the bundle has no common point (aberration, a prism)
  no image is reported. s, s′ and m are measured along the element's axis in
  Knight's sign convention, from the middle of a real lens; the object of a
  real lens is what the light came from before its first face.
- Limits: 24 elements (`Scene.MAX`), 80 surfaces per ray, 12 000 segments.

## Waves: the model

- Fraunhofer (far-field) intensities, relative to the irradiance on the aperture I_in, on a flat screen at L:
  one slit I = I_in (a²/λL) sinc²β cos²θ, N slits times sin²(Nγ)/sin²γ, a round hole I = I_in (A/λL)² [2J₁(x)/x]² cos³θ
  (A = πD²/4), with β = πa sin θ/λ, γ = πd sin θ/λ, x = πD sin θ/λ; positions y = L tan θ. Energy is accounted for
  (∫ I dy = I_in a for a slit, N a for N slits, ∫ I dA = I_in πD²/4 for a hole: tested), so narrowing a slit dims it.
- A grating is N lines lit, d = 1/(lines per mm), each line a slit d/4.5 wide. A wire is Babinet: a Gaussian beam
  (half-width 1 mm) minus a slit as wide as the wire. Two point sources are two incoherent patterns α apart. "Lens at
  the aperture" puts the screen at the lens's focus (the far field at any L: the eye, a telescope).
- Each pixel of the photograph and the graph is the exact average of the light across it (the slit factor's integral
  in closed form), so a grating line 0.03 mm wide is never lost at any zoom; the graph draws a line narrower than a
  pixel at its full height. White light is 31 bands 10 nm wide, each averaged over its band (a smooth spectrum, not a
  comb of lines). Colours: lasers use the ray bench's colour for the wavelength; white light uses the CIE 1931 colour
  matching functions to sRGB, colours outside the screen's range made paler rather than clipped. Tone curve 1 − e^−v.
- Brightness works like a camera: set from the brightest pixel when a preset loads (or **Auto** on the canvas), then left alone; ☀− and ☀+ change it a stop at a time.
- Not to scale: the bench drawing (the close-up of the aperture is to scale with itself). The "Top view" layer draws
  the waves with λ hugely enlarged, and if the aperture would not fit, it says how much it was shrunk relative to λ
  (which exaggerates the angles).
- The far field needs a Fresnel number (a/2)²/(λL) well under 1; above 0.3 the canvas and the panel say the screen is
  too close for the formulas (the pattern drawn is still the far-field one). Not modelled: Fresnel (near-field)
  diffraction, an opaque edge, thin films (use the Thin-Film Interference sim).

## Polarization: the model

- A beam is an unpolarized part U plus a Jones vector J = (J_v, J_h) (vertical, horizontal; angles from the vertical,
  counter-clockwise looking toward the source). A polarizer at φ passes J·p̂ and half of U, both along p̂; a wave plate
  delays the slow component by 90° or 180°. Field E(t) = Re(J e^{iωt}); J = (1, i)/√2 turns clockwise looking toward
  the source. The 3D view draws the field along the beam with λ = 4.4 drawn units, slowed about 10¹⁵ times.
- Reflection: air (n₁ = 1) onto n₂; Fresnel amplitude coefficients (Hecht's signs), R_s, R_p, Brewster's
  tan θ_B = n₂/n₁; unpolarized light is half s and half p. Sunglasses: an ideal polarizer with its axis in the plane of
  incidence (vertical for light off a level surface), so they pass the p part of the reflection.
- Not modelled: polarization by scattering (the blue sky), real polarizers' leakage, optical activity.

## The setup format (presets, ?setup=, the task protocol's setup and load; Rays keeps its own ?lab= link)

Base64url of UTF-8 JSON (plain JSON also accepted, and `?setup=` also takes a ray share code). Only the mode in use
needs to be there; everything missing comes from the defaults; every number is clamped to its control's range.

```js
{ v: 1, mode: 'rays' | 'waves' | 'pol', preset?,
  rays:  { els: [ { t, id, x, y, angle, ... } ], opts: { real, chroma, images, extend, angles, partial, grid } },   // exactly a ray Scene (30-scene.js), cm
  waves: { src: { kind: 'laser' | 'two' | 'white' | 'pair', nm, nm2, sep /* rad */ },
           ap:  { kind: 'single' | 'double' | 'multi' | 'grating' | 'hole' | 'wire', a, d /* m */, N, lpmm, Ng, D, w /* m */ },
           L /* m */, lens: bool, view: { range, center /* m */, exposure /* stops */, ref }, show: { envelope, orders, minima, angles, waves } },
  pol:   { scene: 'chain' | 'reflect', nm, src: { kind: 'unpol' | 'linear' | 'circular' | 'elliptical', angle /* ° */, ratio, turn: 'cw' | 'ccw' },
           els: [ { id: 'p1' | 'w1' ..., kind: 'polarizer' | 'quarter' | 'half', angle /* °, 0–180 */ } ],   // up to 8
           reflect: { n2, theta /* ° */, src: 'unpol' | 's' | 'p', glasses: bool }, view: '2d' | '3d', show: { components } } }
```

Links: `?lab=<code>` (a ray bench, unchanged), `?preset=<key>` (any mode's preset: ray keys as before, Waves: twoslit,
oneslit, missing, fiveslit, grating, twolasers, white, sodium, hole, eye, telescope, hair; Polarization: malus, unpol,
crossed, three, twopol, many, circular, quarter, halfwave, ellipse, brewster, glare, reflect30), `?mode=waves|pol`,
`?setup=<code>`, `&hide=1` (Rays: rays hidden, as before; other modes: values hidden), `&values=0`, `&view=3d`,
`&info=1`. Share links: Rays writes `?lab=` exactly as before; the other modes write `?setup=`.

## Task protocol, version 1

**URL.** `task=1` hides the tabs, presets, Share, Clear and All sims; New (Rays) and ↺ Start over (and the parent's
`reset`) go back to the task's own setup. `setup=` as above. Unknown parameters and words are ignored. Without
`task=1` nothing is limited (a `lock=` without `task=1` still locks, for demonstrations).

| mode | `allow` (kinds that may be added) | `lock` words |
| --- | --- | --- |
| rays | Add-menu keys: `laser`, `white`, `beam`, `lamp`, `object`, `lens+` (or `converging`; an unescaped `lens+` arrives as `lens` and means the same), `lens-` (`diverging`), `flat`, `concave`, `convex`, `prism`, `block`, `half`, `screen` | an element's id (`2`), one setting (`2.f`, `2.x`, `1.height`, `3.n`, …), `move` (no x or y changes), `turn` (no angles), `add` (no adding, copying or removing), `real`, `chroma`, `view` (the View menu), `light` (colours), `all` |
| waves | (nothing to add) | `source` (kind and named lasers), `source.kind`, `wavelength`, `separation`, `aperture` (everything about it), `aperture.kind`, `aperture.<key>`, `width` (a, w), `spacing` (d, lines per mm), `count` (N), `diameter`, `lens`, `screen` / `distance` / `screen.L`, `view` (zoom, pan, brightness), `tools` (the cursors), `layers` or one layer (`envelope`, `orders`, `minima`, `angles`, `waves`), `all` |
| pol | `polarizer`, `quarter`, `half` | an element's id (`p2`), `p2.angle`, `angle` (every element), `add` (no adding or removing), `source`, `wavelength`, `scene`, `view` (2D/3D), `incidence`, `material`, `surface`, `glasses`, `layers`, `all` |

`show` / `hide`: `values` (every computed number), the layers above, `tools` (cursors), `meters` (Polarization), and
kinds of number: `angle`, `position`, `width`, `spacing`, `envelope`, `missing`, `orders`, `separation`, `resolved`,
`fresnel` (Waves); `angle`, `out`, `state`, `brewster`, `reflectance`, `polarization` (Polarization). A hidden number
reads `•••`; in the open bench a click shows that one number, in a task it cannot be peeked.

Locks are enforced at every path: in Rays the bench is a `TaskBench`, whose every change (typing, chips, keys, drags of
the body, the handle, the ends, F, undo/redo, add, copy, delete, the switches) is checked against the last lawful bench
and taken back if it breaks a lock (the student is told why); in the other modes every change goes through `Lab.edit`,
which does the same. Locked numbers show as plain text, locked buttons are not offered.

**Messages** (only with `task=1` inside a frame), each with `{ source: 'bench', v: 1, lab: 'optics-lab' }`: `ready`;
`size { width, height }` (the card, when it changes); `state { state, setup }` (after ready, then at most five a second
and only when the summary changed; `setup` is `Setup.encode` of the lab now); `event` `run-start` / `pause` (the
polarization field's clock). From `window.parent` only, with `{ source: 'task', v: 1 }`: `get`, `reset`, `run`,
`pause`, `load { setup }` (a saved setup of the task's mode; Reset still returns to the task's own, `changed` still
counts from it; a setup of another mode, one that breaks a lock compared with the task's own setup, or one holding a
part `allow=` forbids is refused and the bench stays as it is). Without a task, the page posts its old `sim-state` message as before.

## The state summary

```js
{ v: 1, lab: 'optics-lab', mode, preset, values?, view?,
  parts: [...], derived: {...}, run: { running, t, ended }, changed: { ids, count }, tools? }
```

| mode | `parts` (SI) | `derived` |
| --- | --- | --- |
| rays | each element `{ id: '2', kind (its Add-menu key), type, label: 'Lens 1', x, y (m), angle (°), f, height, width, … (m), lambda (m) or white: true, n, spread, … }`; also `hidden`, `opts` | `images: [{ no, kind: real/virtual, focus, x, y, s, sPrime (m), m, by (element id), byLabel, from (source id), upright, height (objects) }]`, `rays`, `tir`, `spots: [{ on, x, y, lambda }]` |
| waves | `source { kind, lambda, lambda2?, separation? }`, `aperture { kind, a, d, N, linesPerMm, D, w, lens? }`, `screen { L }` | `lambda, L, aperture, farField, fresnelNumber`; slits: `theta1 (°), y1, fringeSpacing (λL/d), smallAngleError, orders [{m, theta, y}], maxOrder, envelopeZero, missing [m…], betweenFringes`; grating: `linesPerMm, resolvingPower [{m, R}]`, two lines: `lines [{m, y1, y2, dy, R, needed, resolved}]`; one slit / wire: `theta1, firstDark, centralWidth, centralWidthSmall, minima [{m, theta, y}]`; hole: `airyAngle, airyRadius, rayleigh (rad)`, two sources: `separation, separationArcsec, ratio, resolved ('resolved', 'just resolved', 'not resolved'), centres`. Also `view { center, range, exposure }`, `tools.cursors { A, B, dy (m), thetaA (°) }` |
| pol | `source { kind, angle, ratio, turn, lambda }`, each element `{ id, kind, angle }`; reflection: `surface { n1, n2, theta, light, glasses }` | chain: `I0: 1, out` (fraction of the source), `stages [{ id, I, state: unpolarized/linear/circular/elliptical/partial/dark, angle, turn, dop, ratio }]`, `polarizers [{ id, theta (between the field and the axis), fraction }]`; reflection: `thetaBrewster, thetaRefracted, Rs, Rp, R, reflected { I, s, p, polarization: s/p/partial/unpolarized, dop }, refracted {…}, throughGlasses` |

Six significant figures; ids stay the same from one message to the next; a summary is under 5 kB.

### Worked goal tests (each runs in `test/t-protocol.js` exactly as written here)

**Rays: "place the lens so the image is real and twice the size".** Setup `{ mode: 'rays', rays: { els: [{ t: 'object',
id: 1, x: -45, y: 0, angle: 0, nm: 0, height: 8 }, { t: 'lens', id: 2, x: 0, y: 0, f: 20, height: 40 }] } }`, URL
`task=1&lock=1,2.f,2.y,2.height,turn,real,chroma&allow=&setup=…`.

```js
[ { test: (s) => s.changed.ids.includes('2'), say: 'Move the lens.' },
  { test: (s) => s.derived.images.length > 0, say: 'There is no image now: is the object more than one focal length from the lens?' },
  { test: (s) => s.derived.images[0].kind === 'real', say: 'That image is virtual: where must the object be for a real image?' },
  { test: (s) => Math.abs(s.derived.images[0].m + 2) <= 0.05, say: 'Real, but not twice the size: m = −s′/s, so how far from the lens must the object be?' } ]
```
(The lens at x = −15 cm, s = 30 cm, s′ = 60 cm, m = −2, passes.)

**Waves: "choose a slit spacing so the fringes are 3.2 mm apart on the screen".** Setup `{ mode: 'waves', waves: { src:
{ kind: 'laser', nm: 632.8 }, ap: { kind: 'double', d: 2e-4, a: 4e-5 }, L: 1.2 } }`, URL
`task=1&lock=wavelength,distance,width,aperture.kind,source&hide=spacing,position,angle&setup=…`.

```js
[ { test: (s) => s.parts.find((p) => p.id === 'aperture').kind === 'double', say: 'Use the double slit.' },
  { test: (s) => s.changed.ids.includes('aperture'), say: 'Change the slit spacing d.' },
  { test: (s) => Math.abs(s.derived.fringeSpacing - 3.2e-3) <= 0.05e-3, say: 'Not 3.2 mm yet. Measure Δy with the cursors: does a larger d push the fringes together or apart?' } ]
```
(d = 0.237 mm passes: Δy = 3.204 mm.)

**Polarization: "turn the middle polarizer so 12.5% of the unpolarized light gets through".** Setup `{ mode: 'pol', pol:
{ scene: 'chain', src: { kind: 'unpol' }, els: [{ id: 'p1', kind: 'polarizer', angle: 0 }, { id: 'p2', kind: 'polarizer',
angle: 20 }, { id: 'p3', kind: 'polarizer', angle: 90 }] } }`, URL `task=1&lock=p1,p3,add,source&hide=angle,out&setup=…`.

```js
[ { test: (s) => s.changed.ids.includes('p2'), say: 'Turn the middle polarizer, P2.' },
  { test: (s) => Math.abs(s.derived.out - 0.125) <= 0.003, say: 'Not 12.5% yet. Read the meter after each polarizer: at what angle between P1 and P2 does each of them pass half?' } ]
```
(45° and 135° both pass.)

## Tests

| Suite | Covers |
| --- | --- |
| `t-tracer.js` | Snell's law, the critical angle, the thin-lens and mirror equations, dispersion order, prism minimum deviation, energy in partial reflections, image finding, real lenses (shape, paraxial focus, aberration), chromatic focal shift, objects (principal rays, foot images, parity). |
| `t-scene.js` | Settings and their limits, naming, snapshot / restore, encode / decode round trips, bad share links. |
| `t-presets.js` | Every preset loads, traces, and gives the numbers its note promises. |
| `t-bench.js` | Add, copy, move, turn, type, undo / redo, the pointer tool, the view, label geometry, the Real / Chromatic switches, the tape measure and the angle tool. |
| `t-baseline.js` | **Rays is unchanged**: every preset and 42 old share links (`baseline-rays.json`, captured from the code before the Waves and Polarization work began) give the same scene, share code, traced light (every segment), images, simState, view and side panel (every selection, hidden or not); the lab opens each old link in Rays exactly as before, with no task limits. |
| `t-waves.js` | J₁ and its first zero; the slit factor's integrals and pixel / band averages against plain numerical integration; double-slit maxima and minima, Δy = λL/d; single-slit minima and the central width; energy (∫ I dy = a I_in, N a, πD²/4; narrowing a slit dims and widens); Airy's first zero and first ring; Rayleigh's 73.5% dip and the verdicts; missing orders; five slits (N − 1 minima between bright ones); grating maxima for two wavelengths and their separation; resolving power; pixels never lose a narrow line and conserve light; white light is a smooth spectrum; the hair; the Fresnel-number flag; colours; every preset's numbers (none exactly 1). |
| `t-pol.js` | Malus at many angles; unpolarized → ½; two, three (I₀/8 at 45°), many polarizers; circular and elliptical light (turning sense, a polarizer passes ½ / a²/(a²+b²)); wave plates (λ/4 makes circular, two make λ/2, λ/2 mirrors); Fresnel at normal incidence, at Brewster (R_p = 0, beams 90° apart), energy, R_s > R_p; the reflection scene and sunglasses; every preset. |
| `t-protocol.js` | Parameter parsing (allow=, allow=none, aliases, broken and plain-JSON setups, the ray share code as a setup, mode=, preset=, hide=1, values=0, view=); no task, no limits; task mode has no way out; every ray lock path (nudge, turn, remove, type, drag of the body, of F (also through the lens), of the turning dot and of the stretch squares, Real, add, copy, undo/redo) and allow; `load` refused when it breaks a lock or allow= (Rays, Waves, Polarization); Waves and Polarization locks, allow, hide words and peeking; the catch-all; messages (ready, size, state with a restoring setup, at most five a second, get, run, pause, reset, load, wrong messages ignored); summaries in SI, six figures, small, stable ids; the three worked goal tests above. |
| `t-render.js` | No canvas label on another, on the button box, or off the canvas, for every Waves and Polarization preset at 560 × 400, 900 × 520, 700 × 450 and 366 × 290, with layers, values off, 2D and 3D, an element picked; no text under 10.5 px; values off leaves no computed number on the canvas; the canvas names missing orders, Δy, the verdict, a close screen, θ, the meters; the 3D view's depth and camera; the 2D ↔ 3D round trip (undo, share link, lock=view); the panel reads cleanly. |

Add a check to the matching suite before fixing a bug found by hand.

## What the page tells its host

`window.simState` and `window.simAPI` (`get`, `preset(key)`, `hideValues(on)`,
`share()`, and now `mode(m)`, `summary()`, `setup()`), plus a `sim-state` `postMessage` to a parent frame, as in the
other sims (in Rays, exactly what it always sent; in the other modes the summary). `?big=1` enlarges the canvas.

## Where the new modes came from

From the older single-purpose sims (their bundles were read, not changed): `diffraction-pattern` (single / double /
grating with the single-slit envelope, the "screen" strip over the intensity graph, m = labels; its hidden L = 1 m and
mixed mrad/mm are what the audit flagged, so here L is a setting and everything is on the screen in mm),
`two-source-interference` and the Waves Lab ripple tank (path difference at a point, Δr = mλ, the far-field fold with
Δy = λL/d and how far off it is, the top view of the waves, Values off with one number peekable), `polarization-malus`
(the 3D beam with polarizer discs, transmission axes as double gold arrows, the unpolarized burst, a meter per
stage, 0/45/90 as the three-polarizer case), `radiation-wiggling-charge` (perspective and depth cues for a field
vector, so it cannot be read backwards). `thin-film-interference` stays as it is: thin films are not in this lab yet.
