// =====================================================================
// Presets for the Waves and Polarization modes (the ray bench's own are in
// 45-presets.js). Each is a partial setup for its mode (anything left out
// comes from Setup.DEFAULT) and one line on what to notice. Realistic
// numbers; nothing a student is meant to work out comes to exactly 1.
// A Waves preset's brightness is set when it loads (Lab.autoExposure) and
// then stays put, so narrowing a slit really does dim the screen.
// =====================================================================
const MODE_PRESETS = [
  // ---- Waves ----
  { key: 'twoslit', mode: 'waves', label: 'Double slit', note: 'Equally spaced bright fringes: Δy = λL/d. Measure Δy with the cursors and work out d.',
    waves: { src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'double', d: 2.5e-4, a: 4e-5 }, L: 1.2, view: { range: 0.022, center: 0 } } },
  { key: 'oneslit', mode: 'waves', label: 'Single slit', note: 'A wide central maximum, twice as wide as the others; dark where mλ = a sin θ. Narrow the slit: wider and dimmer.',
    waves: { src: { kind: 'laser', nm: 532 }, ap: { kind: 'single', a: 8e-5 }, L: 1.5, view: { range: 0.04, center: 0 }, show: { minima: true } } },
  { key: 'missing', mode: 'waves', label: 'Missing orders', note: 'd = 4a: the 4th bright fringe falls on the single slit’s first dark fringe and disappears.',
    waves: { src: { kind: 'laser', nm: 532 }, ap: { kind: 'double', d: 2e-4, a: 5e-5 }, L: 1.0, view: { range: 0.025, center: 0 }, show: { envelope: true, orders: true } } },
  { key: 'fiveslit', mode: 'waves', label: 'Five slits', note: 'The bright fringes stay at mλ = d sin θ but get sharper; N − 2 = 3 faint ones sit between them.',
    waves: { src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'multi', N: 5, d: 1.5e-4, a: 3e-5 }, L: 1.0, view: { range: 0.02, center: 0 } } },
  { key: 'grating', mode: 'waves', label: 'Diffraction grating', note: '600 lines per mm: sharp lines far apart. The angles are big, so use mλ = d sin θ and y = L tan θ, not Δy = λL/d.',
    waves: { src: { kind: 'laser', nm: 532 }, ap: { kind: 'grating', lpmm: 600, Ng: 1000 }, L: 0.8, view: { range: 0.75, center: 0 }, show: { orders: true } } },
  { key: 'twolasers', mode: 'waves', label: 'Grating: two colours', note: 'Each colour has its own angles: red, with the longer wavelength, is turned farther from the middle.',
    waves: { src: { kind: 'two', nm: 650, nm2: 532 }, ap: { kind: 'grating', lpmm: 300, Ng: 600 }, L: 1.0, view: { range: 0.45, center: 0 } } },
  { key: 'white', mode: 'waves', label: 'Grating: white light', note: 'White in the middle, a spectrum in each order, violet nearest the centre; the 2nd and 3rd orders overlap.',
    waves: { src: { kind: 'white' }, ap: { kind: 'grating', lpmm: 300, Ng: 600 }, L: 0.5, view: { range: 0.3, center: 0 } } },
  { key: 'sodium', mode: 'waves', label: 'Resolving two lines', note: 'The sodium lines 589.0 and 589.6 nm blur together in the 1st order but separate in the 2nd: resolving power R = mN.',
    waves: { src: { kind: 'two', nm: 589.0, nm2: 589.6 }, ap: { kind: 'grating', lpmm: 600, Ng: 800 }, L: 0.8, view: { range: 0.003, center: 0.302 } } },
  { key: 'hole', mode: 'waves', label: 'Round hole (Airy)', note: 'A bright disc and faint rings; the first dark ring is at sin θ = 1.22 λ/D.',
    waves: { src: { kind: 'laser', nm: 632.8 }, ap: { kind: 'hole', D: 1e-4 }, L: 1.5, view: { range: 0.03, center: 0 } } },
  { key: 'eye', mode: 'waves', label: 'Rayleigh: the eye', note: 'Two car headlights 1.4 m apart, 6.0 km away, through a 3.0 mm pupil onto the retina (L ≈ 17 mm): just resolved.',
    waves: { src: { kind: 'pair', nm: 550, sep: 2.333e-4 }, ap: { kind: 'hole', D: 3e-3 }, L: 0.017, lens: true, view: { range: 1.2e-5, center: 0 } } },
  { key: 'telescope', mode: 'waves', label: 'Rayleigh: a telescope', note: 'A double star 0.60″ apart, seen with a 20 cm telescope (focal length 2.0 m): not resolved. Would a bigger mirror do it?',
    waves: { src: { kind: 'pair', nm: 550, sep: 2.909e-6 }, ap: { kind: 'hole', D: 0.2 }, L: 2.0, lens: true, view: { range: 2e-5, center: 0 } } },
  { key: 'hair', mode: 'waves', label: 'A hair in the beam', note: 'A hair spreads light like a slit as wide as the hair (Babinet’s principle): measure the dark fringes to find its thickness.',
    waves: { src: { kind: 'laser', nm: 650 }, ap: { kind: 'wire', w: 7.5e-5 }, L: 2.0, view: { range: 0.06, center: 0 } } },
  // ---- Polarization ----
  { key: 'malus', mode: 'pol', label: 'Malus’s law', note: 'Vertically polarized light through a polarizer at 30°: I = I₀ cos²30°. Turn the polarizer and watch the meter.',
    pol: { scene: 'chain', src: { kind: 'linear', angle: 0 }, els: [{ id: 'p1', kind: 'polarizer', angle: 30 }] } },
  { key: 'unpol', mode: 'pol', label: 'Unpolarized light', note: 'The first polarizer passes half of unpolarized light, whatever its angle.',
    pol: { scene: 'chain', src: { kind: 'unpol' }, els: [{ id: 'p1', kind: 'polarizer', angle: 20 }] } },
  { key: 'crossed', mode: 'pol', label: 'Crossed polarizers', note: 'Axes 90° apart: no light gets through the second one.',
    pol: { scene: 'chain', src: { kind: 'unpol' }, els: [{ id: 'p1', kind: 'polarizer', angle: 0 }, { id: 'p2', kind: 'polarizer', angle: 90 }] } },
  { key: 'three', mode: 'pol', label: 'Three polarizers', note: 'Put a 45° polarizer between crossed ones and light comes through again: ½ · cos²45° · cos²45° = 1/8.',
    pol: { scene: 'chain', src: { kind: 'unpol' }, els: [{ id: 'p1', kind: 'polarizer', angle: 0 }, { id: 'p2', kind: 'polarizer', angle: 45 }, { id: 'p3', kind: 'polarizer', angle: 90 }] } },
  { key: 'twopol', mode: 'pol', label: 'Two polarizers', note: 'Half through the first, then cos²35° of that through the second.',
    pol: { scene: 'chain', src: { kind: 'unpol' }, els: [{ id: 'p1', kind: 'polarizer', angle: 0 }, { id: 'p2', kind: 'polarizer', angle: 35 }] } },
  { key: 'many', mode: 'pol', label: 'Many small turns', note: 'Seven polarizers 15° apart turn the light through 90° and lose only a third of what the first lets through.',
    pol: { scene: 'chain', src: { kind: 'unpol' }, els: [0, 15, 30, 45, 60, 75, 90].map((a, i) => ({ id: 'p' + (i + 1), kind: 'polarizer', angle: a })) } },
  { key: 'circular', mode: 'pol', label: 'Circular polarization', note: 'The field turns round as the wave goes by. A polarizer at any angle passes half of it.',
    pol: { scene: 'chain', src: { kind: 'circular', turn: 'cw' }, els: [{ id: 'p1', kind: 'polarizer', angle: 70 }], view: '3d' } },
  { key: 'quarter', mode: 'pol', label: 'Quarter-wave plate', note: 'Linear light at 45° to the plate’s axis comes out circular: one component is delayed a quarter of a cycle.',
    pol: { scene: 'chain', src: { kind: 'linear', angle: 45 }, els: [{ id: 'w1', kind: 'quarter', angle: 0 }, { id: 'p1', kind: 'polarizer', angle: 10 }], view: '3d' } },
  { key: 'halfwave', mode: 'pol', label: 'Half-wave plate', note: 'A half-wave plate mirrors the polarization about its axis: 20° comes out at 160° (−20°).',
    pol: { scene: 'chain', src: { kind: 'linear', angle: 20 }, els: [{ id: 'w1', kind: 'half', angle: 0 }, { id: 'p1', kind: 'polarizer', angle: 140 }] } },
  { key: 'ellipse', mode: 'pol', label: 'Elliptical light', note: 'Two perpendicular components a quarter cycle apart, one half the size of the other: the tip of E traces an ellipse.',
    pol: { scene: 'chain', src: { kind: 'elliptical', angle: 30, ratio: 0.5, turn: 'ccw' }, els: [{ id: 'p1', kind: 'polarizer', angle: 30 }], view: '3d' } },
  { key: 'brewster', mode: 'pol', label: 'Brewster’s angle', note: 'At Brewster’s angle, tan θ = n₂/n₁ (56.7° for glass), the reflected light is completely polarized parallel to the surface.',
    pol: { scene: 'reflect', reflect: { n2: 1.52, theta: 56.7, src: 'unpol', glasses: false } } },
  { key: 'glare', mode: 'pol', label: 'Glare and sunglasses', note: 'Sunlight off water near Brewster’s angle (53.1°) is polarized parallel to the surface; polarizing sunglasses with a vertical axis block it.',
    pol: { scene: 'reflect', reflect: { n2: 1.333, theta: 53.1, src: 'unpol', glasses: true } } },
  { key: 'reflect30', mode: 'pol', label: 'Reflection at 30°', note: 'Glass reflects the s component (E parallel to the surface) more than the p component at every angle between 0° and 90°.',
    pol: { scene: 'reflect', reflect: { n2: 1.52, theta: 30, src: 'unpol', glasses: false } } },
];
const MODE_PRESET = (key) => MODE_PRESETS.find((p) => p.key === key) || null;
