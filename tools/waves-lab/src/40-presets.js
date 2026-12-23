// =====================================================================
// PRESETS -- ready-made set-ups, each with one line on what to notice. Only
// the scene's own part is given; the rest comes from Setup.DEFAULT. Every
// number a note quotes is checked in test/t-presets.js, and no quantity a
// student computes from a preset is exactly 1.
//   graph: the graph tab it opens with · speed: slow motion · show: layers on
// =====================================================================
const PRESETS = [
  // ---- Oscillator ----
  { key: 'spring', scene: 'osc', label: 'Mass on a spring', graph: 'motion', note: 'Time ten swings with the stopwatch: T = 2π√(m/k) = 1.26 s, whatever x₀ you let go at.',
    setup: { g: 9.8, parts: [{ id: 'o1', kind: 'spring', m: 0.6, k: 15, x0: 0.12, b: 0, F0: 0, fd: 1 }] } },
  { key: 'compare', scene: 'osc', label: 'Spring and pendulum in step', graph: 'motion', note: 'm/k = L/g here, so both have T = 1.26 s and swing together; a pendulum’s mass does not matter.',
    setup: { g: 9.8, parts: [{ id: 'o1', kind: 'spring', m: 0.4, k: 10, x0: 0.1, b: 0, F0: 0, fd: 1 }, { id: 'o2', kind: 'pendulum', L: 0.392, m: 0.3, th0: 10, b: 0 }] } },
  { key: 'hanging', scene: 'osc', label: 'Hanging spring', graph: 'energy', note: 'Gravity only moves the middle down by mg/k = 20.4 cm: the period, 0.907 s, is the same as on its side.',
    setup: { g: 9.8, parts: [{ id: 'o1', kind: 'hang', m: 0.25, k: 12, x0: 0.08, b: 0, F0: 0, fd: 1 }, { id: 'o2', kind: 'spring', m: 0.25, k: 12, x0: 0.08, b: 0, F0: 0, fd: 1 }] } },
  { key: 'bigswing', scene: 'osc', label: 'Pendulum: small and big swings', graph: 'motion', note: 'Let go at 10° the period is 2.20 s; at 70° it is 2.42 s. T = 2π√(L/g) is only for small angles.',
    setup: { g: 9.8, parts: [{ id: 'o1', kind: 'pendulum', L: 1.2, m: 0.5, th0: 10, b: 0 }, { id: 'o2', kind: 'pendulum', L: 1.2, m: 0.5, th0: 70, b: 0 }] } },
  { key: 'damping', scene: 'osc', label: 'Light, critical, heavy damping', graph: 'motion', note: 'b = 0.9, 6 and 15 kg/s. Critical damping (b = 2√(km) = 6 kg/s) gets back to the middle fastest without passing it.',
    setup: { g: 9.8, parts: [{ id: 'o1', kind: 'spring', m: 0.5, k: 18, x0: 0.15, b: 0.9, F0: 0, fd: 1 }, { id: 'o2', kind: 'spring', m: 0.5, k: 18, x0: 0.15, b: 6, F0: 0, fd: 1 }, { id: 'o3', kind: 'spring', m: 0.5, k: 18, x0: 0.15, b: 15, F0: 0, fd: 1 }] } },
  { key: 'resonance', scene: 'osc', label: 'Driven: resonance', graph: 'resonance', note: 'Step the driving frequency toward f₀ = 0.955 Hz and wait: the swing grows biggest near it.',
    setup: { g: 9.8, parts: [{ id: 'o1', kind: 'spring', m: 0.5, k: 18, x0: 0, b: 0.6, F0: 0.5, fd: 0.6 }] } },
  { key: 'energy', scene: 'osc', label: 'Energy in SHM', graph: 'ux', note: 'E = ½kx₀² = 0.25 J stays the same; it moves between kinetic and spring energy twice each period.',
    setup: { g: 9.8, parts: [{ id: 'o1', kind: 'spring', m: 0.8, k: 50, x0: 0.1, b: 0, F0: 0, fd: 1 }] } },
  // ---- String ----
  { key: 'pulse', scene: 'string', label: 'A pulse and a fixed end', graph: 'both', speed: 0.5, note: 'v = √(tension/μ) = 10 m/s. At the fixed end the pulse comes back upside down.',
    setup: { L: 4, FT: 20, mu: 0.2, mu2: 0, damp: 0, left: { kind: 'pulse', f: 2, A: 0.06, w: 0.12 }, right: { kind: 'fixed', A: 0.05, w: 0.12, delay: 0 }, start: { n: 0, A: 0.05 }, marker: 2 } },
  { key: 'free', scene: 'string', label: 'A pulse and a free end', graph: 'both', speed: 0.5, note: 'The end is a ring on a smooth pole: the pulse comes back the right way up.',
    setup: { L: 4, FT: 20, mu: 0.2, mu2: 0, damp: 0, left: { kind: 'pulse', f: 2, A: 0.06, w: 0.12 }, right: { kind: 'free', A: 0.05, w: 0.12, delay: 0 }, start: { n: 0, A: 0.05 }, marker: 2 } },
  { key: 'meet', scene: 'string', label: 'Two pulses meet', graph: 'both', speed: 0.25, show: { parts: true }, note: 'Where they overlap the string is the sum of the two (faint lines); afterwards each goes on unchanged.',
    setup: { L: 4, FT: 20, mu: 0.2, mu2: 0, damp: 0, left: { kind: 'pulse', f: 2, A: 0.06, w: 0.12 }, right: { kind: 'pulse', A: -0.04, w: 0.12, delay: 0 }, start: { n: 0, A: 0.05 }, marker: 2 } },
  { key: 'travel', scene: 'string', label: 'Measure λ and T', graph: 'both', note: 'Measure λ with the ruler and T with the stopwatch or the y(t) graph; check that λ/T = √(tension/μ) = 6.32 m/s.',
    setup: { L: 4, FT: 12, mu: 0.3, mu2: 0, damp: 0, left: { kind: 'sine', f: 4, A: 0.03, w: 0.3 }, right: { kind: 'absorb', A: 0.05, w: 0.3, delay: 0 }, start: { n: 0, A: 0.05 }, marker: 2 } },
  { key: 'standing', scene: 'string', label: 'Standing wave', graph: 'both', note: 'Driven at f₃ = 3v/2L = 3.79 Hz the wave builds up: 3 loops, nodes N and antinodes A.',
    setup: { L: 2.5, FT: 12, mu: 0.3, mu2: 0, damp: 0.3, left: { kind: 'sine', f: 3.795, A: 0.004, w: 0.3 }, right: { kind: 'fixed', A: 0.05, w: 0.3, delay: 0 }, start: { n: 0, A: 0.05 }, marker: 0.42 } },
  { key: 'pluck', scene: 'string', label: 'Start in a harmonic', graph: 'both', note: 'Let go in the shape of the 2nd harmonic it stays that shape, at f₂ = v/L = 2.53 Hz.',
    setup: { L: 2.5, FT: 12, mu: 0.3, mu2: 0, damp: 0, left: { kind: 'fixed', f: 2, A: 0.03, w: 0.3 }, right: { kind: 'fixed', A: 0.05, w: 0.3, delay: 0 }, start: { n: 2, A: 0.06 }, marker: 0.625 } },
  { key: 'junction', scene: 'string', label: 'Light string into heavy', graph: 'both', speed: 0.5, note: 'At the join part goes on (slower, 3.54 m/s) and part comes back upside down (r = −0.478).',
    setup: { L: 4, FT: 10, mu: 0.1, mu2: 0.8, xj: 0.5, damp: 0, left: { kind: 'pulse', f: 2, A: 0.06, w: 0.1 }, right: { kind: 'absorb', A: 0.05, w: 0.3, delay: 0 }, start: { n: 0, A: 0.05 }, marker: 1 } },
  // ---- Ripple tank ----
  { key: 'twosrc', scene: 'ripple', label: 'Two sources in phase', graph: 'detector', speed: 0.25, show: { nodal: true, paths: true }, note: 'λ = v/f = 5.00 cm. Dark lines where Δr = (m + ½)λ: water there hardly moves. Drag P onto one.',
    setup: { v: 0.3, f: 6, sources: [{ id: 's1', x: 0.06, y: 0.06, phase: 0, on: true }, { id: 's2', x: 0.06, y: -0.06, phase: 0, on: true }], plane: false, barrier: null, P: { x: 0.42, y: 0.12 }, screen: 0.52, decay: false, snap: true } },
  { key: 'antiphase', scene: 'ripple', label: 'Sources out of phase', graph: 'screen', speed: 0.25, show: { nodal: true }, note: 'S₂ is half a cycle behind: the middle line is now dark, and every bright line moves to where a dark one was.',
    setup: { v: 0.3, f: 6, sources: [{ id: 's1', x: 0.06, y: 0.06, phase: 0, on: true }, { id: 's2', x: 0.06, y: -0.06, phase: 180, on: true }], plane: false, barrier: null, P: { x: 0.42, y: 0 }, screen: 0.52, decay: false, snap: true } },
  { key: 'semicircle', scene: 'ripple', label: 'Semicircular screen: how many bright fringes?', graph: 'screen', speed: 0.25, note: 'd/λ = 3.60. mλ = d sin θ and sin θ ≤ 1, so m ≤ 3: seven bright fringes, m = 0, ±1, ±2, ±3. Drag P along the screen.',
    setup: { v: 0.3, f: 6, sources: [{ id: 's1', x: 0.05, y: 0.09, phase: 0, on: true }, { id: 's2', x: 0.05, y: -0.09, phase: 0, on: true }], plane: false, barrier: null, P: { x: 0.4, y: 0.1 }, screen: null, arc: { R: 0.4, th: 25 }, decay: false, snap: false } },
  { key: 'newfringe', scene: 'ripple', label: 'A new fringe appears', graph: 'screen', speed: 0.25, note: 'd/λ = 3.95: seven fringes. Widen d slowly (pick the water: Source spacing); at d = 4λ = 20.0 cm a new pair enters at ±90°.',
    setup: { v: 0.3, f: 6, sources: [{ id: 's1', x: 0.05, y: 0.09875, phase: 0, on: true }, { id: 's2', x: 0.05, y: -0.09875, phase: 0, on: true }], plane: false, barrier: null, P: { x: 0.4, y: 0.1 }, screen: null, arc: { R: 0.4, th: 49 }, decay: false, snap: false } },
  { key: 'twoslit', scene: 'ripple', label: 'Plane wave through two slits', graph: 'screen', speed: 0.25, show: { nodal: true }, note: 'Each slit acts as a new source, in step with the other: the same pattern as two sources d = 12.0 cm apart.',
    setup: { v: 0.3, f: 10, sources: [], plane: true, barrier: { x: 0.16, w: 0.012, d: 0.12, n: 2 }, P: { x: 0.45, y: 0.08 }, screen: 0.55, decay: false, snap: true } },
  { key: 'oneslit', scene: 'ripple', label: 'One slit: dark directions', graph: 'screen', speed: 0.25, show: { nodal: true }, note: 'λ = 2.00 cm through a 6.4 cm slit: dark where a sin θ = mλ, at 18.2° and 38.7°. Narrow the slit: the central band widens.',
    setup: { v: 0.3, f: 15, sources: [], plane: true, barrier: { x: 0.18, w: 0.064, d: 0.12, n: 1 }, P: { x: 0.47, y: 0.06 }, screen: 0.55, decay: false, snap: false } },
  { key: 'missing', scene: 'ripple', label: 'Two wide slits: a missing bright line', graph: 'screen', speed: 0.25, show: { antinodal: true }, note: 'd = 3a: the 3rd bright line (3λ = d sin θ) falls on each slit’s first dark direction (a sin θ = λ), so it is missing.',
    setup: { v: 0.3, f: 20, sources: [], plane: true, barrier: { x: 0.16, w: 0.035, d: 0.105, n: 2 }, P: { x: 0.45, y: 0.1376 }, screen: 0.45, decay: false, snap: false } },
  { key: 'onesrc', scene: 'ripple', label: 'One source: measure λ', graph: 'detector', speed: 0.25, note: 'Lay the ruler across ten crests to find λ; with the stopwatch on P, check v = λf = 25.0 cm/s.',
    setup: { v: 0.25, f: 8, sources: [{ id: 's1', x: 0.12, y: 0, phase: 0, on: true }], plane: false, barrier: null, P: { x: 0.4, y: 0.05 }, screen: null, decay: true, snap: false } },
  // ---- Sound ----
  { key: 'openpipe', scene: 'sound', label: 'Open pipe, 2nd harmonic', graph: 'tube', note: 'Open ends: the air moves most there (displacement antinodes). f₂ = 2v/2L = 429 Hz.',
    setup: { kind: 'tube', tube: { L: 0.8, ends: 'oo', mode: 'standing', n: 2, f: 300 } } },
  { key: 'closedpipe', scene: 'sound', label: 'Closed pipe', graph: 'tube', note: 'Closed at one end: only odd harmonics. This is the 3rd: f₃ = 3v/4L = 515 Hz.',
    setup: { kind: 'tube', tube: { L: 0.5, ends: 'co', mode: 'standing', n: 2, f: 300 } } },
  { key: 'speaker', scene: 'sound', label: 'Sound traveling down a tube', graph: 'tube', note: 'Air bunches up (high pressure) and spreads out (low pressure); λ = v/f = 85.8 cm at 400 Hz.',
    setup: { kind: 'tube', tube: { L: 1.5, ends: 'oo', mode: 'travel', n: 1, f: 400 } } },
  { key: 'beats', scene: 'sound', label: 'Beats', graph: 'beats', note: '440 Hz and 443 Hz together: loud and soft 3 times a second. Count them with the stopwatch.',
    setup: { kind: 'beats', beats: { f1: 440, f2: 443 } } },
  { key: 'doppler', scene: 'sound', label: 'Doppler effect', graph: 'doppler', note: 'Ahead the crests bunch up: f′ = fv/(v − v_s) = 61.5 Hz; behind, 29.6 Hz.',
    setup: { kind: 'doppler', doppler: { f: 40, vs: 120 } } },
  { key: 'boom', scene: 'sound', label: 'Faster than sound', graph: 'doppler', note: 'v_s = 450 m/s, Mach 1.31: the source outruns its own crests and they pile up into a cone.',
    setup: { kind: 'doppler', doppler: { f: 40, vs: 450 } } },
];
const PRESET = (key) => PRESETS.find((p) => p.key === key) || null;
// the whole set-up a preset gives
const presetSetup = (p) => { const s = Setup.clone(Setup.DEFAULT); s.scene = p.scene; s[p.scene] = Setup.clone(p.setup); s.preset = p.key; return Setup.normalize(s); };

// What the bench says under a preset's name: something to do or to find out, true whatever the settings, never the answer
// (docs/CONVENTIONS.md). The telling note above is only the tooltip of the menu, and not there when the values are hidden.
const ASK = {
  spring: 'Time ten swings with the stopwatch. Then change one thing at a time: what changes the period, and what does not?',
  compare: 'Run them together. Which settings keep the two in step, and which do not?',
  hanging: 'The same block and spring, hanging and on its side. Compare where each one swings about, and how long a swing takes.',
  bigswing: 'Two pendulums, let go at different angles. Do they stay together?',
  damping: 'The same block and spring with three amounts of damping. Which one settles first?',
  resonance: 'Step the driving frequency, wait each time, and plot how big the swing gets.',
  energy: 'Watch the energies as it moves. Where is each one greatest, and what stays the same?',
  pulse: 'Send the pulse down the string. What does the fixed end do to it?',
  free: 'The right end is a ring on a smooth pole. How does the pulse come back?',
  meet: 'Two pulses run at each other. What does the string do where they overlap, and after?',
  travel: 'Measure the wavelength with the ruler, and the period with the stopwatch or the y(t) graph. What speed do they give?',
  standing: 'Run it and let the wave build up. Then count the loops, the nodes and the antinodes.',
  pluck: 'The string is let go from a bent shape. Does the shape travel, or stay where it is?',
  junction: 'Send the pulse at the join. What goes on, and what comes back?',
  twosrc: 'Drag P around the tank. Where does the water hardly move, and how do the two paths compare there?',
  antiphase: 'One source runs behind the other. What does that do to the middle line, and to the lines beside it?',
  semicircle: 'Drag P along the screen and count the bright fringes. What decides how many there are?',
  newfringe: 'Widen the source spacing slowly (pick the tank). When does a new pair of fringes appear, and where?',
  twoslit: 'A straight wave meets two slits. Compare the pattern beyond them with that of two sources.',
  oneslit: 'Find the dark directions. Then make the slit narrower: what happens to the bright band in the middle?',
  missing: 'Count the bright lines out from the middle. Is one missing? Why there?',
  onesrc: 'Lay the ruler across ten crests, and time the water at P. What speed do they give?',
  openpipe: 'Both ends are open. Where does the air move most, and where not at all?',
  closedpipe: 'Step through the harmonics this pipe can sound. Then change its ends: which harmonics are allowed now?',
  speaker: 'Where is the pressure high, and where low? Which way does the air itself move?',
  beats: 'Two forks close in pitch. Count how often the sound gets loud, then change one of them.',
  doppler: 'Run it and compare the crests ahead of the source with those behind it.',
  boom: 'This source is faster than sound. What do its crests do?',
};
