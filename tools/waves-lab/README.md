# Waves Bench sources

The Physics 2 bench for oscillations and waves (one bench, many tasks: `docs/BENCH-TASKS.md`). Four scenes share one
look and one set of controls:

| Scene | What is on it | What it is for |
| --- | --- | --- |
| **Oscillator** (`osc`) | Up to three oscillators side by side: a mass on a horizontal spring, a mass hanging from a spring, a pendulum. Drag a mass or bob out and let go. Reference circle (a point going round at ω, its shadow beside the motion), forces F⃗_sp, F⃗_G, F⃗_T (and the damping and driving forces), energy bars. Damping chips (none, light, critical, heavy), a driving force. Planet chips for g. | T = 2π√(m/k), T = 2π√(L/g) and its error at big angles, x = A cos(ωt + φ₀), x v a against time, energy against time and against position, damping, resonance |
| **String** (`string`) | A stretched string, its left end shaken by your hand, an oscillator or a pulse maker (or clamped); its right end fixed, free (a ring on a pole), absorbing (goes on for ever) or a second pulse maker. A pink dot whose y(t) is graphed beside the snapshot y(x). Optional second string (a junction), start in a harmonic, nodes N and antinodes A read off the string. | v = √(F_T/μ) (μ: mass per length), v = λf measured with the ruler and the stopwatch, reflections, superposition (each source's part drawn faintly), standing waves f_n = nv/2L and the fixed–free case |
| **Ripple tank** (`ripple`) | Water seen from above (or as a tilted relief: the 2D/3D switch), one to four point sources (position, phase, on/off) or a plane wave through a barrier with one or two slits; the detector P with its y(t) graph; the two paths S₁→P, S₂→P drawn as waves; nodal and bright lines; a screen line with the intensity along it. With one slit: its dark directions a sin θ = mλ as numbered lines (the "Minima" switch), the slit width a as a bracket, θ from straight through to P, minima marked on the screen graph; with two wide slits, one slit's envelope on the screen graph and the missing bright line. A **semicircular screen** (screen chips: No screen / Flat screen / Semicircle) round the middle of the sources or slits, −90° … +90°: every bright fringe marked and numbered on it, the count m ≤ d/λ, 2 m_max + 1, P dragged along it, R set by a handle; its graph is the intensity against θ with the "what you'd see" strip. | Δr = mλ and (m + ½)λ, nodal lines, two slits as two sources, single-slit diffraction (a sin θ = mλ, the central band widening as the slit narrows), missing orders; about water and sound: the optics sims take the same idea on with light |
| **Sound** (`sound`) | Three set-ups: **Tube** (air as dots in a tube: a travelling wave from a speaker, or the n-th harmonic of a pipe open at both ends, closed at one or both; s(x) and Δp(x) graphs), **Beats** (two tuning forks, a loudness meter, real sound behind a button that is off by default), **Doppler** (a moving source, its crests, two listeners who count them; supersonic gives the cone). | longitudinal waves, pressure vs displacement nodes, pipe harmonics, f_beat = \|f₁ − f₂\|, f′ = fv/(v ∓ v_s) |

`waves-lab/index.html` is a generated bundle. Its page markup is `markup.html` and its script is the files in `src/`
joined in filename order. **Edit the files here, never the bundle**, then from the repo root:

    sh tools/waves-lab/build.sh        # tests, then write the markup and the script into the bundle
    sh tools/waves-lab/build.sh test   # tests only

A failing suite stops the build. Then open `waves-lab/?_cb=<new number>` (the browser caches hard). The bundle was first
made with `markup.py --create` (Circuit Bench's bundle as the donor). The 3D view uses the shared G3 kit
(`tools/g3-kit.js`, inlined by `sim-script.py apply`).

| File | Classes | Job |
| --- | --- | --- |
| `10-math.js` | `V`, `Fmt`, `clamp`, `r6`, `agm` | 2D vectors, number formats (cm/mm/m, ms/s, Hz, J; true minus, ×10ⁿ, tick labels), the arithmetic-geometric mean. |
| `20-setup.js` | `SCENES`, `FIELDS`, `Setup` | The one set-up format: every setting's range and lock word, `normalize` (clamps), share codes, `parts`, `diff`. |
| `30-oscillator.js` | `Spring`, `Pendulum`, `Oscillators` | Exact springs (closed form, any damping, driven); the pendulum by RK4, exact period by the AGM. |
| `32-string.js` | `StringSim` | The string on a grid (leapfrog), ends, channels per source, snapshots for going back, the standing-wave reader. |
| `34-ripple.js` | `Ripple` | Phasor sums for the tank, slits as Huygens rows, path difference, nodal/bright lines, the screen, snapping P. |
| `36-sound.js` | `SoundSim` | Tube (travelling or standing), beats, Doppler crests and what each listener counts. |
| `40-presets.js` | `PRESETS` | 28 presets, each with one line on what to notice. |
| `50-view.js` | `View`, `History` | Metres to pixels (heights stretched on the string); undo. |
| `55-renderer.js` | `Renderer` | Every scene; labels placed clear of each other (Forces Bench's placer); the ruler. |
| `56-ripple3d.js` | `Ripple3D` | The tank as a lit relief (G3 spheres for the posts). |
| `57-graphs.js` | `Graphs` | The graph strip; drag back in time; hover read-outs. |
| `60-lab.js` | `Lab` | The page's state: set-up, world, clock, tools (ruler, stopwatch), edits and drags, a task's rules, **the state summary**. |
| `62-pointer.js` | `Pointer` | What a press and a drag on the canvas mean. |
| `64-link.js` | `TaskLink`, `Bridge` | URL parameters (share links and tasks) and the postMessage protocol. |
| `70-panel.js` | `UI`, `Panel` | Scene tabs, presets, the picked part's card, read-outs (click a hidden one to see it), the far-field fold, overlays, Random problem. |
| `80-component.js` | `Component` | The page controller (canvas, frame tick, events, WebAudio for beats, messages). Not covered by the node tests. |

## The model

- **Springs** are solved in closed form: m a = −kx − bv + F₀ cos(2πf_d t), x(0) = x₀, v(0) = 0. Under-damped
  (ω_d = √(ω₀² − (b/2m)²)), critical (b = 2√(km)) and over-damped, plus the steady driven response
  A = (F₀/m)/√((ω₀² − ω²)² + (bω/m)²). A **hanging** spring oscillates about its equilibrium mg/k below the natural
  length, x measured from there (up +); its energy is counted from the equilibrium: U_s + U_g = ½kx² + constant, so the
  bars and the graph show K, U = U_s + U_g = ½kx² and E (the spring's own ½k·stretch² is in the read-out's hover text and
  the summary).
- **Pendulum**: θ'' = −(g/L) sin θ − (b/m) θ', RK4 at 1/2400 s (energy kept to 1 part in 10⁹), looked up by cubic
  Hermite between steps. Exact period T₀/agm(1, cos(θ₀/2)); the reference circle turns at that true ω.
- **String**: μ y_tt = F_T y_xx − μβ y_t by leapfrog on N ≤ 400 cells with dt = dx/v_max (Courant number 1, where the
  scheme is exact for waves either way; tested: pulse speed, no dispersion). A second string (μ₂) has Courant number
  √(μ₁/μ₂) < 1: stable, a little dispersion (reflection coefficient within 5% of (√μ₁ − √μ₂)/(√μ₁ + √μ₂)). Free end: a
  ghost point; absorbing end: Mur's first-order condition; a driven end holds the string (reflects as fixed). Linear, so
  each source has its own channel (superposition exactly, parts drawn faintly). The hand drives the end 0.05 s behind
  the pointer so a replay is exact; snapshots every 0.25 s let the clock go back. The **standing-wave reader** keeps the
  largest |y| at each point over the last few periods and calls it a standing wave when every hump is within 60% of the
  biggest, every dip is under 20% (a node), and the driven or clamped left end is a node (off resonance the swing is no
  bigger than the driver's); n counts antinodes (fixed–free: 2·antinodes − 1).
- **Ripple tank**: steady state, beaches that reflect nothing, y = Σ a g(r) cos(kr − ωt + φ), g = 1 (ideal) or √(r₀/r)
  ("Spreading", r₀ = 2 cm). A plane wave cos(kx − ωt) is stopped by the barrier except at its slits, each a row of
  Huygens wavelets Δ cos(k(x_b + r) − ωt − π/4)(x − x_b)/r/√(λr) (a wide slit passes the plane wave on; tested). The
  barrier's own reflection is left out. **One slit**: the dark directions far off are a sin θ = mλ (m = ±1, ±2, …), θ from
  straight through, measured from the slit's centre; they are drawn from a²/2λ (and at least 2a) out, because nearer the
  slit the pattern is not yet the far one (the README's tests: 3 m out the Huygens sum's minima are within 0.05° of the
  lines; 35 cm out, in the tank, within 0.5°). For P beyond the barrier: θ, a sin θ and (a sin θ)/λ; dark when that is
  within 0.08 of a whole number other than 0, the central bright band inside ±(1 − 0.08), a side band otherwise. **Two
  wide slits**: the screen graph adds one slit's envelope (sin β/β)², β = π a sin θ/λ, θ from the middle of the slits; a
  bright order d sin θ = mλ that falls on a minimum of it is missing (when d/a is close to a whole number).
  **Semicircular screen**: an arc of radius R centred on M, the middle of the two sources (or the slit pair, the one slit,
  the one source), from −90° to +90° about straight ahead (perpendicular to S₁S₂, away from the barrier side). Its radius is never less than half the spacing plus 1 cm (it grows as the sources move apart): with the sources outside it, m ≤ d/λ would not count its fringes. In a task with `lock=screen` a spacing that would need a bigger screen is refused. Along it
  Δr runs one way from −d to +d, so the arc meets every line Δr = (m − Δφ)λ with |…| ≤ d exactly once: the count is
  exact at any R (2 m_max + 1 for sources in step, m_max = floor(d/λ)). The crossings are found by bisection and each
  fringe is then put where the computed field is brightest along the arc (the same point for two ideal sources; a
  little off for slits); the far-away angle asin((m − Δφ)λ/d) is reported beside it, and the two agree as R grows
  (0.3° apart at R = 0.4 m for d/λ = 3.6, under 0.02° at 5 m; tested). When d/λ is whole, the last pair sits exactly
  at ±90°, along the line of the sources ("90°: grazing"). The view is re-framed round the semicircle and the sources
  (the water is drawn wherever the picture shows it). In 3D the semicircle is not drawn (2D only). The tank card's
  **Source spacing d** moves the two sources apart about their middle (or sets the slit spacing), so the count changes
  live as d/λ passes a whole number. Crowded fringe labels are thinned: 0 and the outermost first, then from the middle
  out, each only where it has room. Colours behind a barrier are turned up (×gain, said on the canvas). The path
  difference uses two sources or the two slits' centres; q = Δr/λ + Δφ/360°; constructive when q is within 0.08 of a
  whole number, destructive within 0.08 of a half (the old two-source sim's tolerance). The 3D view draws heights ×12
  (÷ the number of sources).
- **Sound**: v = 343 m/s, B = ρv². Tube: s(x, t) shapes cos(nπx/L) (open–open), sin(nπx/L) (closed–closed),
  sin((2n − 1)πx/2L) (closed at x = 0), Δp = −B ∂s/∂x; 10 µm displacement. Beats: cos 2πf₁t + cos 2πf₂t, envelope
  2|cos(πΔf t)|. Doppler: crests every 1/f from where the source was; arrival times solved exactly; "heard" = crests
  counted over the last six.
- Time: the stopwatch reads the bench clock (true time also in slow motion). Speeds: oscillator 1, ½, ¼; string and
  tank 1 … 1/10; tube 1/500 … 1/2000; beats real time; Doppler 1/20 ….

## The setup format (presets, share links, `?setup=`, the task protocol's `setup` and `load` are the same)

Base64url of UTF-8 JSON. Only the scene in use needs to be there (anything missing comes from the defaults); every
number is clamped to its control's range; ids that are missing are made.

```js
{ v: 1, scene: 'osc' | 'string' | 'ripple' | 'sound',
  osc:    { g, parts: [ { id: 'o1', kind: 'spring' | 'hang', m, k, x0 /* m, let go at */, b /* kg/s */, F0 /* N */, fd /* Hz */ },
                        { id: 'o2', kind: 'pendulum', L, m, th0 /* degrees */, b } ] },          // up to three
  string: { L, FT, mu, mu2 /* 0: no second string */, xj /* join, fraction of L */, damp /* 1/s */,
            left:  { kind: 'hand' | 'sine' | 'pulse' | 'fixed', f, A, w /* pulse length, s */ },
            right: { kind: 'fixed' | 'free' | 'absorb' | 'pulse', A, w, delay },
            start: { n /* 0: flat, else the n-th standing wave's shape */, A }, marker /* m */ },
  ripple: { v /* m/s */, f, sources: [ { id: 's1', x, y, phase /* degrees */, on } ], plane, barrier: null | { x, w, d, n: 1 | 2 },
            P: { x, y }, screen /* x or null */, arc: null | { R /* m */, th /* P's angle on it, degrees */ } /* a semicircle in place of the flat screen; P is then set by th */, decay, snap },                                   // tank 0.60 × 0.44 m, y from −0.22 to 0.22
  sound:  { kind: 'tube' | 'beats' | 'doppler', tube: { L, ends: 'oo' | 'co' | 'cc', mode: 'standing' | 'travel', n, f },
            beats: { f1, f2 }, doppler: { f, vs } } }
```

Other parameters: `?preset=<key>` (spring, compare, hanging, bigswing, damping, resonance, energy, pulse, free, meet,
travel, standing, pluck, junction, twosrc, antiphase, semicircle, newfringe, twoslit, oneslit, missing, onesrc, openpipe, closedpipe, speaker, beats,
doppler, boom), `?scene=<osc|string|ripple|sound>`, `&values=0` (numbers off), `&hide=1` (the same, as a predict-first
link), `&t=<s>` (run to that time and stop: screenshots, "look at this moment"), `&graph=<tab>`, `&sel=<id>`,
`&view=3d`, `&speed=<x>`, `&ruler=1`, `&info=1` (open with the Info overlay).

## Task protocol, version 1

**URL.** `task=1` hides the scene tabs, the presets, Random problem, Share and All sims; "↺ Start over" (and the parent's
`reset`) go back to the task's own setup. `setup=` as above (the share form or plain JSON). Unknown parameters and
words are ignored.

| parameter | words this bench knows |
| --- | --- |
| `allow` | kinds that may be added: `spring`, `hang`, `pendulum` (oscillator), `source` (ripple tank). `allow=` or `allow=none`: nothing |
| `lock` | a part's id (`o1`, `s2`, `P`, `left`, `right`, `string`, `marker`, `screen`, `barrier`, `tank`, `tube`, `beats`, `doppler`), one setting of one part (`o1.x0`, `beats.f1`), or a word: `scene` (always on in a task; also the sound set-up), `add` (no adding or removing), `all`, `view` (2D/3D), `tools` (ruler and stopwatch), `run` (no clock buttons), `hand`, `gravity`; field words `mass`, `k`, `length`, `amplitude` (x₀, θ₀, A, pulses, the starting shape), `damping`, `drive`, `tension`, `density` (μ, μ₂, the join), `frequency`, `speed` (wave speed, Spreading, v_s), `sources` (positions, on/off), `phase`, `spacing`, `barrier` (barrier, slits, plane wave), `detector` (P), `screen` (shape, R, the flat screen's x), `ends` (end kinds, pipe ends and mode), `harmonic` |
| `show` / `hide` | `values` (every computed number), `graph`, `readouts`, `ruler`, `stopwatch`, layers (`phasor`, `forces`, `energy`, `parts`, `nodes`, `nodal`, `antinodal`, `paths`, `particles`, `crests`), and kinds of number: `period`, `frequency`, `wavelength`, `speed`, `position`, `energy`, `damping`, `amplitude`, `harmonic`, `reflection`, `pathdiff`, `spacing`, `angle` (θ of P from one slit), `phase`, `type` (constructive/destructive), `nodal-number`, `count` (d/λ, m_max, the number of fringes and their m labels), `pressure`, `beat`, `heard`, `resonance` (the theory curve), `envelope` |

Locks are enforced at every path (sliders, typing, chips, drags, add, remove, undo) and by one catch-all (`Lab.lawful`)
that compares the set-up before and after any change and refuses what breaks a lock. Oscillators and sources are added
and removed (`add`, `allow=`); the screen, the barrier and P are shown or hidden by a setting and answer to their own
words (`screen`, `barrier`, `detector`); sources hidden by the plane wave are not removed. Locks bind only the parts the task's set-up starts with: an oscillator or source the student adds
(as `allow=` lets them) is theirs to change, move and remove, and never takes a task part's id; words not about a part
(`gravity`, `view`, `scene`, `tools`, `run`) hold for everything. The catch-all and `load` use the same rule. In a task the
share links' old `hide=1` (all values hidden) is ignored: there `hide=` names words. A locked setting is not offered
as a box or chip: the picked part's card shows it as plain text (••• when `hide=` names its kind of number).
A hidden number reads `•••`; in the open bench a click shows that one number, in a task it cannot be peeked.

**Messages** (only with `task=1` inside a frame). To `window.parent`, each with `{ source: 'bench', v: 1, lab:
'waves-lab' }`: `ready` once; `size { width, height }` (the bench's card, at the start and when it changes);
`state { state, setup }` (right after ready, after changes at most five a second, and at once when a run starts,
pauses or ends; `setup` is the share code of the bench now); `event` with `name` = `run-start`, `pause`, `run-end`
(Doppler: the source has left). From the parent (`event.source === window.parent` only), with `{ source: 'task', v: 1 }`:
`get`, `reset`, `run`, `pause`, `load { setup }` (a saved set-up; Reset still returns to the task's own, and `changed` is
still counted from it; the clock starts at zero; a set-up that breaks the task's locks, judged from the task's own
set-up, adds a part `allow=` forbids or is for another scene is refused and the bench stays as it was). After a message
from the parent the bench answers at once: any event first (`run-start`, `pause`), then the `state`.

## The state summary

```js
{ v: 1, lab: 'waves-lab', scene, preset, view: '2d' | '3d', values,
  parts:   [...],                       // Setup.parts: the scene's parts with their settings (SI; angles and phases in degrees)
  derived: {...},                       // below
  run:     { running, t, ended },       // t: the bench clock, true seconds
  changed: { ids: [...], count },       // part ids changed since the task's setup ('gravity' too; on a semicircle P counts only when its angle changes)
  tools:   { ruler: null | { a: {x, y}, b: {x, y}, length }, stopwatch } }
```

| scene | `parts` | `derived` |
| --- | --- | --- |
| osc | `{ id, kind: spring/hang/pendulum, m, k, x0, b, F0, fd }` or `{ id, kind: pendulum, L, m, th0, b }` | `g`; `oscillators: [{ id, kind, omega0, f0, T0, T (null when it does not oscillate), regime (undamped, under, critical, over), x, v, a, K, U, Us, Ug, E, b_critical, zeta, equilibriumStretch, drive: { f, F0, steadyAmplitude, fPeak } \| null }]`; pendulums add `theta_deg`, `smallAngleError` ((T − T₀)/T) |
| string | `string` {L, FT, mu, mu2, xj, damp, start}, `left-end`, `right-end` {kind, …}, `marker` {x} | `v`, `v2`, `junction` {x, r, t}, `f`, `T`, `lambda` (oscillator only), `harmonics` [{n, f, lambda}], `standing`, `harmonic` (n read off the string), `nodes`, `antinodes`, `marker` {x, y}, `maxDisplacement` |
| ripple | `tank` {v, f, plane, decay}, `source` {id, x, y, phase, on}, `barrier` {x, w, d, n}, `detector` {id: P, x, y}, `screen` {x} | `lambda`, `k`, `d`, `P` {x, y, amplitude (mm), height}, `paths` {r1, r2, dr (r₂ − r₁), drAbs, drOverLambda, phaseDifference, q, type: constructive/destructive/between, nodalLine (1, 2, … counted out from the middle, when destructive), brightLine}, `nodalLines` (how many), `screenShape` (flat / semicircle / null), `arc` (null unless a semicircle) {R, center, d, dOverLambda, mMax (null when the two sources coincide), count, coincident (the two sources closer than 1 mm: no fringes), darkCount, fringes: [{m, thetaDeg, formulaDeg, grazing}], P: {thetaDeg, nearestM, fringeThetaDeg, formulaDeg}}, `slit` (null without a barrier) {slits: 1 \| 2, a, aOverLambda, d, minima: [{m, thetaDeg}], centralBandWidthDeg, missingOrders, P: {thetaDeg, aSinTheta, ratio, verdict: dark/central/side, minimum} \| null (one slit, P beyond the barrier)}, `screen` {x, peaks (y of each bright maximum along the flat screen, found to 0.1 µm, not the 2 mm sampling grid)}, `gainBehindBarrier` |
| sound | `tube` {L, ends, mode, n, f} \| `beats` {f1, f2} \| `doppler` {f, vs} | tube: `v`, `f`, `lambda`, `harmonic`, `harmonics`, `displacementNodes`, `pressureNodes`, `pressureAmplitude`; beats: `fBeat`, `fAverage`, `beatPeriod`; doppler: `mach`, `ahead`/`behind` {x, heard (counted), predicted}, `source` {x} |

SI throughout (m, kg, s, N, Hz, J; P's amplitude and height in mm). Six significant figures. Ids stay the same from one
message to the next. A summary is a few kB.

### Worked goal tests (one per scene, two in the tank; each is run in `test/t-protocol.js` exactly as written here)

A goal is a list of checks, most important first; the first that fails gives the feedback.

**Oscillator: "change the mass so the period is 1.4 s".** Setup `{ scene: 'osc', osc: { g: 9.8, parts: [{ id: 'o1',
kind: 'spring', m: 0.5, k: 25, x0: 0.1 }] } }`, URL `task=1&lock=k,damping,drive,add&hide=period,frequency&setup=…`.

```js
[ { test: (s) => s.scene === 'osc' && s.derived.oscillators.length === 1, say: 'Use the one spring on the bench.' },
  { test: (s) => s.changed.ids.includes('o1'), say: 'You have not changed anything yet: which setting changes the period?' },
  { test: (s) => Math.abs(s.derived.oscillators[0].T0 - 1.4) <= 0.02, say: 'Not 1.4 s yet. T = 2π√(m/k): does a bigger mass make the period longer or shorter?' } ]
```
(m = k(T/2π)² = 1.24 kg passes.)

**String: "make the third harmonic on this string".** Setup: the `standing` preset with the oscillator at 2 Hz (L = 2.5 m,
F_T = 12 N, μ = 0.30 kg/m, fixed far end), URL `task=1&lock=length,tension,density,ends,amplitude,damping&hide=harmonic&setup=…`.

```js
[ { test: (s) => s.parts.find((p) => p.id === 'left').kind === 'sine', say: 'Drive the left end with the oscillator.' },
  { test: (s) => s.run.t > 4, say: 'Run it and give the wave time to build up.' },
  { test: (s) => s.derived.standing, say: 'No standing wave yet: the frequency has to fit the string exactly. Which frequencies make standing waves?' },
  { test: (s) => s.derived.harmonic === 3, say: 'That is a standing wave, but not the third harmonic: count the loops.' } ]
```
(f₃ = 3v/2L = 3.79 Hz passes after about 10 s; f₂ is read as n = 2 and gets the last hint.)

**Ripple tank: "place the detector on the second nodal line".** Setup: the `twosrc` preset, URL
`task=1&lock=sources,spacing,frequency,speed,phase,add&hide=pathdiff,type&setup=…`.

```js
[ { test: (s) => s.changed.ids.includes('P'), say: 'Drag the detector P.' },
  { test: (s) => s.derived.paths && s.derived.paths.type === 'destructive', say: 'The water at P still moves: a nodal line is where it stays still.' },
  { test: (s) => s.derived.paths.nodalLine === 2, say: 'That is a nodal line, but not the second one out from the middle: Δr there is a different number of wavelengths.' } ]
```
(|Δr| = 1.5λ = 7.5 cm passes. The page can switch the nodal lines off with `hide=nodal` to make it harder, or turn Snap
off by the setup's `snap: false`.)

**Ripple tank, one slit: "narrow the slit until the first minimum is at 30°".** Setup `{ scene: 'ripple', ripple: { v: 0.28,
f: 16 /* λ = 1.75 cm */, plane: true, barrier: { x: 0.18, w: 0.06, n: 1 }, P: { x: 0.45, y: 0.1 }, screen: 0.55, snap: false } }`, URL
`task=1&lock=frequency,speed,barrier.x,barrier.n,add&hide=angle&setup=…`.

```js
[ { test: (s) => s.derived.slit && s.derived.slit.slits === 1, say: 'Use the barrier with one slit.' },
  { test: (s) => s.changed.ids.includes('barrier'), say: 'Change the width of the slit.' },
  { test: (s) => { const m = s.derived.slit.minima.find((q) => q.m === 1); return !!m && Math.abs(m.thetaDeg - 30) <= 1; },
    say: 'Not 30° yet. A narrower slit spreads the wave more: its first dark direction, a sin θ = λ, moves further out.' } ]
```
(a = 2λ = 3.5 cm passes; 5 cm gets the hint.)

**Ripple tank, semicircle: "set the source spacing so that exactly nine bright fringes land on the semicircular screen".**
Setup: the `semicircle` preset with the sources 12 cm apart (d/λ = 2.4, five fringes), URL
`task=1&lock=frequency,speed,phase,screen,detector,add&hide=count&setup=…`.

```js
[ { test: (s) => s.derived.screenShape === 'semicircle', say: 'Use the semicircular screen.' },
  { test: (s) => s.changed.ids.some((id) => id === 's1' || id === 's2'), say: 'Change the spacing of the sources.' },
  { test: (s) => s.derived.arc.count === 9, say: 'Not nine yet. mλ = d sin θ and sin θ ≤ 1: how large must d/λ be for m to reach 4, and not 5?' } ]
```
(4 ≤ d/λ < 5 passes, e.g. d = 21.5 cm; 27 cm gives eleven and the hint.)

**Sound: "make a beat frequency of 3 Hz".** Setup: the `beats` preset with f₂ = 440.5 Hz, URL `task=1&lock=beats.f1&hide=beat&setup=…`.

```js
[ { test: (s) => s.changed.ids.includes('beats'), say: 'Change the second fork’s frequency.' },
  { test: (s) => Math.abs(s.derived.fBeat - 3) < 0.05, say: 'Count the loud moments in a second: you need three.' } ]
```

## Tests

| Suite | Covers |
| --- | --- |
| `t-physics.js` | Spring T = 2π√(m/k), x, v, a = −(k/m)x, exact energy conservation, hanging spring (same T, mg/k, U_s + U_g = ½kx² + const); damped period, envelope e^{−bt/2m}, critical and heavy never pass the middle, critical returns first, the ODE holds (finite differences); driven steady amplitude, resonance peak (formula and scan); pendulum T₀, measured periods at 2°–120° against T₀/agm (and T₀(1 + θ₀²/16) at 2°), energy kept by RK4, the 70° preset numbers, ~10% error at 70°, under 0.2% at 10°; string speed timed from the simulation (10 m/s), pulse keeps its height, fixed end inverts, free end does not, absorbing end returns nothing, superposition exact (sum of runs alone, sum of drawn parts), standing-wave frequencies for fixed–fixed and fixed–free modes measured from zero crossings, nodes where they belong, the reader's n, driven resonance at f₃ (≥ 5× bigger than 12% off, read as n = 3), junction r and t (inverted into heavy, upright into light), hand-shaken stability, exact replay after going back, Courant number ≤ 1; ripple λ, the midline, every nodal line Δr = (m + ½)λ with no motion, bright lines 2A, nodal-line count and orders, snapping, the height as the sum, antiphase midline dark, two-slit maxima on the screen at Δr = mλ, a wide slit passes the plane wave, a narrow slit spreads more, 1/√r spreading; one slit: every minimum satisfies a sin θ = mλ, as many as a/λ allows, the Huygens sum 3 m out darkest within 0.05° of each line (and nearly still), within 0.5° in the tank, the central band 2 asin(λ/a) measured from the field, narrower slit wider band, lines start at least a²/2λ out, the verdict for P (dark at ratio 1 ± 0.08, central band inside, side band between); semicircle: the count 2·floor(d/λ) + 1 for d/λ from 0.6 to 12.3 (just under and over whole numbers, and whole: the last pair grazing at exactly ±90°), each fringe a true maximum of the field along the arc with Δr = mλ and amplitude 2A, darks still, the graph along the arc peaking at every fringe, the angles approaching asin(mλ/d) as R grows (count unchanged), out of phase (eight), centred on a slit pair; two wide slits: d = 3a loses orders 3 (and 6) at 3 m and on the tank's screen, d = 2a loses order 2, d/a = 2.6 keeps it at the envelope's height; open, closed and closed–closed pipes (f, λ, nodes, end conditions), the travelling wave, beat frequency counted from loud moments and the envelope, Doppler counted crests ahead/behind = fv/(v ∓ v_s), Mach number. |
| `t-presets.js` | Every preset loads, is clean, survives a share link, runs, its summary is small and finite, its graph tab exists; nothing a student computes is exactly 1; every number every note quotes; clamping of bad links. |
| `t-bench.js` | Panel, canvas and every graph in every preset, part picked or not, values on and off, every layer, ruler, 3D, running, rewound; **no canvas label over another, over a reserved corner or off the canvas, in every preset at 560 × 400, 900 × 520, 700 × 450 and 366 × 290 (phone)**, set up, each part picked, values off, every layer, ruler, running; the semicircle at d/λ = 5.5, 8.5 and 11.8 at all four sizes (fringe labels thinned, none overlapping); the λ label never on P along the semicircle; every number box shows its preset's exact value (3.795 Hz, not 3.8); Values off leaves no "= number" on the canvas and ••• in every read-out (a click shows one); gestures: drag and let go of a mass and a bob, shaking the hand, the pink dot, P with and without Snap, a source, the ruler (true metres, not an undo step), locked P and sources stay put; the stopwatch in slow motion; going back in time and forward again; the open bench's menu order; Random problem. |
| `t-protocol.js` | Parameter parsing (allow=, allow=none, broken setup, plain JSON setup, t=, sel=, graph=, view=, values=); task mode has no way out; every lock path and the catch-all; allow; hide words and no peeking in a task; no task, no limits; ready, size (once per change), state with a setup that restores, five a second at most, nothing when nothing changed, run/pause/get/reset/load, run-start and run-end events, wrong messages ignored; summary ids stable, six figures, small; the six worked goal tests above, P dragged along the arc, the R handle, old flat links unchanged, and the summary's `slit` block; `load` refused when it breaks a lock, adds what `allow=` forbids or changes the scene (the bench stays as it was), and a lawful one starting the clock at zero; reset after a run with nothing changed; run-start before its state; the catch-all with the screen, the barrier and hidden sources (No screen works in a task, lock=screen keeps it, lock=add refuses raw adds); locked settings shown as plain text; the flat screen's peaks true maxima (centred, symmetric). |
| `t-view.js` | Ripple tank 3D: Shift+drag pans (the water under the pointer moves exactly with it, from several angles and zooms); a plain drag turns; switching back to 3D and a new preset take the pan away; a limit; `lock=view` stops it; the summary, share link and set-up are untouched, mid-run too. |
| `t-note.js` | The prompt under a preset (`ASK`): no numbers, true or replaced; hidden energies stay out of the graphs; the pink dot moves without wiping the run; something can always be picked again; a closed pipe counts 1, 3, 5; dark lines numbered from the middle. |

## Where things came from

From the older single-purpose sims (their bundles were read, not changed): `oscillation-explorer` (x = A cos(ωt + φ₀),
the phasor picture, v_max = Aω), `pendulum` (T₀ = 2π√(L/g) and the growth of T with amplitude), `energy-in-shm`
(energy bars, E = ½kA²), `wave-explorer` (λ, f, T, v readouts, a travelling wave), `standing-waves` (strings and pipes,
fixed–fixed and fixed–free, f_n = nv/2L and nv/4L), `interference-explorer` (counter-moving waves summing to standing
waves), and above all **`two-source-interference`**, which the Ripple tank is built on: its teal field colour scale
(the same formula), the sine-wave "rays" from each source to P, gold source discs with halo labels and hollow when off,
the d bracket, P coloured green / pink / amber by interference type with the same 0.08 tolerance, snapping P onto a
bright or dark line (Newton's method on r₂ − r₁), r₁, r₂, Δr, Δr/λ and the type badge with its rule, in phase / out of
phase, the screen strip ("what you'd see") now under the intensity graph, the far-field fold (θ, d sin θ, Δy = λL/d and
how far off they are), Random problem, per-number peeking when values are hidden. `diffraction-pattern` and
`thin-film-interference` are where the unit hands over to optics; the tank's Info says so.
