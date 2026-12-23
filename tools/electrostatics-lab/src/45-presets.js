// =====================================================================
// PRESETS -- classic set-ups, each with the one thing to notice. Numbers
// are realistic (nC and cm); no derived quantity a student would compute
// comes out at exactly 1. Each is a Scene in the share-link format.
// =====================================================================
const cm = (x) => x / 100, nC = (q) => q * 1e-9;
const PRESETS = [
  { key: 'coulomb', label: 'Coulomb’s law: two charges', note: 'The forces on q₁ and q₂ are equal in magnitude and opposite in direction, even though the charges are not equal.', ask: 'Compare the forces on q₁ and q₂. Then click a charge to see the force on it as a vector.',
    layers: { forces: 1, vectors: 1, lines: 0, field: 0 }, parts: [{ k: 'charge', id: 'q1', x: cm(-3), y: cm(-2), q: nC(3) }, { k: 'charge', id: 'q2', x: cm(5), y: cm(2), q: nC(-5) }], sel: 'q2' },
  { key: 'superpose', label: 'Field at P from two charges', note: 'The field at P is the vector sum of each charge’s field: switch on Tip to tail to see the sum (the Info panel’s worked example).',
    layers: { field: 1, tip: 1, vectors: 1, lines: 0 }, parts: [{ k: 'charge', id: 'q1', x: 0, y: 0, q: nC(3) }, { k: 'charge', id: 'q2', x: cm(8), y: 0, q: nC(-5) }, { k: 'probe', id: 'P', x: 0, y: cm(6), q0: nC(1) }], sel: 'q2' },
  { key: 'dipole', label: 'Dipole', note: 'Lines leave + and end on −. Far from the pair the field falls off as 1/r³, faster than one charge’s 1/r².',
    layers: { lines: 1, equip: 1, field: 1 }, parts: [{ k: 'charge', id: 'q1', x: cm(-3), y: 0, q: nC(4) }, { k: 'charge', id: 'q2', x: cm(3), y: 0, q: nC(-4) }, { k: 'probe', id: 'P', x: 0, y: cm(5), q0: nC(1) }] },
  { key: 'like', label: 'Two like charges', note: 'Midway between equal like charges the field is zero, but the potential is not.',
    layers: { lines: 1, vmap: 1, field: 1 }, parts: [{ k: 'charge', id: 'q1', x: cm(-4), y: 0, q: nC(4) }, { k: 'charge', id: 'q2', x: cm(4), y: 0, q: nC(4) }, { k: 'probe', id: 'P', x: 0, y: cm(3), q0: nC(1) }] },
  { key: 'null', label: 'Where is the field zero?', note: 'E = 0 at P, where the two pushes balance: nearer the smaller charge (4 cm from q₁ and 8 cm from q₂, since 8 nC / 2 nC = (8 cm / 4 cm)²).',
    layers: { lines: 1, field: 1 }, parts: [{ k: 'charge', id: 'q1', x: cm(-6), y: 0, q: nC(2) }, { k: 'charge', id: 'q2', x: cm(6), y: 0, q: nC(8) }, { k: 'probe', id: 'P', x: cm(-2), y: 0, q0: nC(1) }] },
  { key: 'square', label: 'A square of charges', note: 'Each charge is pushed straight out along the diagonal, and the field at the center is zero.',
    layers: { forces: 1, lines: 1, field: 0 }, parts: [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([x, y], i) => ({ k: 'charge', id: 'q' + (i + 1), x: cm(x), y: cm(y), q: nC(3) })) },
  { key: 'rod', label: 'Charged rod', note: 'Close to its middle the field of a rod falls off slowly (like a long line of charge); far away it looks like a point charge’s.',
    layers: { lines: 1, field: 1, equip: 1 }, parts: [{ k: 'rod', id: 'rod1', x: 0, y: 0, ang: 0, L: cm(12), Q: nC(8) }, { k: 'probe', id: 'P', x: 0, y: cm(3), q0: nC(1) }] },
  { key: 'ring', label: 'Ring on its axis', note: 'Seen edge-on. On its axis the field is zero at the center and strongest at x = R/√2 (2.8 cm for this ring).',
    layers: { lines: 1, field: 1 }, parts: [{ k: 'ring', id: 'ring1', x: 0, y: 0, ang: 0, R: cm(4), Q: nC(8) }, { k: 'probe', id: 'P', x: cm(3), y: 0, q0: nC(1) }] },
  { key: 'plates', label: 'Parallel plates (capacitor)', note: 'Between the plates the field is nearly uniform, a little under σ/ε₀ (these plates are not infinitely wide), and outside it is weak; the potential falls steadily from + to −, so ΔV = Ed.',
    layers: { lines: 1, equip: 1, field: 1 }, parts: [{ k: 'plates', id: 'plates1', x: 0, y: 0, ang: -90, L: cm(20), d: cm(4), sigma: 3e-8, n: 2 }, { k: 'probe', id: 'P', x: cm(2.5), y: cm(0.5), q0: nC(1) }, { k: 'volt', id: 'V', ax: cm(-4), ay: cm(1.5), bx: cm(-4), by: cm(-1.5) }], sel: 'V' },
  { key: 'sphere', label: 'Charge near a conducting sphere', note: 'Lines meet the metal at right angles; its near side becomes −, its far side +, and inside the field is zero.', ask: 'The sphere is neutral. Which side of it turned negative, and which way is q₁ pushed or pulled?',
    layers: { lines: 1, equip: 1, field: 1, forces: 1 }, parts: [{ k: 'conductor', id: 'cond1', x: 0, y: 0, R: cm(4), shape: 'circle', Q: 0 }, { k: 'charge', id: 'q1', x: cm(9), y: 0, q: nC(5) }, { k: 'probe', id: 'P', x: cm(-1.5), y: cm(1), q0: nC(1) }] },
  { key: 'potato', label: 'Metal in a uniform field', note: 'The metal’s charges move until the field inside is zero; outside, the field is strongest at the sharpest bumps.',
    layers: { lines: 1, equip: 1, field: 1 }, parts: [{ k: 'uniform', id: 'E0', E: 3000, ang: 0 }, { k: 'conductor', id: 'cond1', x: 0, y: 0, R: cm(4.5), shape: 'potato', seed: 3, Q: 0 }, { k: 'probe', id: 'P', x: cm(0.5), y: cm(0.5), q0: nC(1) }] },
  { key: 'cage', label: 'Shielding (a Faraday cage)', note: 'No field gets into the empty cavity, however strong the field outside.',
    layers: { lines: 1, field: 1 }, parts: [{ k: 'conductor', id: 'cond1', x: 0, y: 0, R: cm(6), shape: 'circle', cav: 0.5, Q: 0 }, { k: 'charge', id: 'q1', x: cm(11), y: cm(2), q: nC(6) }, { k: 'probe', id: 'P', x: cm(-0.5), y: cm(1), q0: nC(1) }] },
  { key: 'condins', label: 'Conductor and insulator', note: 'The same charge on each: inside the metal E = 0; inside the insulator the field grows from zero at its center.',
    layers: { lines: 1, field: 1, equip: 1 }, parts: [{ k: 'conductor', id: 'cond1', x: cm(-6), y: 0, R: cm(3.5), Q: nC(6) }, { k: 'insulator', id: 'ins1', x: cm(6), y: 0, R: cm(3.5), Q: nC(6) }, { k: 'probe', id: 'P', x: cm(7.5), y: cm(1), q0: nC(1) }] },
  { key: 'gauss', label: 'Gauss’s law', note: 'The flux through the closed surface is Q_enc/ε₀: drag the outside charge anywhere and the flux does not change.',
    layers: { lines: 1, field: 0 }, parts: [{ k: 'gauss', id: 'gauss1', x: 0, y: 0, R: cm(5) }, { k: 'charge', id: 'q1', x: cm(-1.5), y: cm(1), q: nC(3) }, { k: 'charge', id: 'q2', x: cm(1.5), y: cm(-1.5), q: nC(-1.5) }, { k: 'charge', id: 'q3', x: cm(9), y: cm(2), q: nC(4) }], sel: 'gauss1' },
  { key: 'work', label: 'Potential difference and work', note: 'Carrying q₀ from A to B takes W = q₀ΔV; ΔV depends only on where A and B are, not on the path.',
    layers: { equip: 1, lines: 0, field: 0 }, parts: [{ k: 'charge', id: 'q1', x: 0, y: 0, q: nC(5) }, { k: 'volt', id: 'V', ax: cm(3), ay: 0, bx: cm(7.5), by: cm(2) }, { k: 'probe', id: 'P', x: cm(-6), y: cm(-4), q0: nC(2) }], sel: 'V' },
  { key: 'energy', label: 'Energy of three charges', note: 'U is the sum over the three pairs of qᵢqⱼ/(4πε₀rᵢⱼ): the work it took to bring them together from far apart.',
    layers: { forces: 0, lines: 1, field: 0 }, parts: [{ k: 'charge', id: 'q1', x: cm(-4), y: cm(-2), q: nC(2) }, { k: 'charge', id: 'q2', x: cm(4), y: cm(-2), q: nC(3) }, { k: 'charge', id: 'q3', x: 0, y: cm(4), q: nC(-4) }] },
  // ---- three that only make sense in 3D (they open in the 3D view) ----
  { key: 'offpage', label: '3D: three charges, P above the page', note: 'The field at P points partly out of the page: each part points along its own separation vector from its charge (toward a − one), and they add in 3D.',
    view: { mode: '3d', az: -62, el: 24, zoom: 1.15 }, layers: { field: 1, tip: 0, lines: 1, vectors: 1 }, sel: 'q3',
    parts: [{ k: 'charge', id: 'q1', x: cm(-4), y: cm(-2), z: 0, q: nC(3) }, { k: 'charge', id: 'q2', x: cm(4), y: cm(-2), z: 0, q: nC(-4) }, { k: 'charge', id: 'q3', x: 0, y: cm(3), z: cm(3), q: nC(2) }, { k: 'probe', id: 'P', x: 0, y: 0, z: cm(4), q0: nC(1) }] },
  { key: 'dipole3d', label: '3D: a dipole and a point off the page', note: 'P is off the axis and off the page, yet E there lies in the flat plane through P and the dipole’s axis; turn the view to see it edge-on.',
    view: { mode: '3d', az: -40, el: 22, zoom: 1.15 }, layers: { field: 1, tip: 1, lines: 1, lines3d: 1 },
    parts: [{ k: 'charge', id: 'q1', x: cm(-2.5), y: 0, z: 0, q: nC(4) }, { k: 'charge', id: 'q2', x: cm(2.5), y: 0, z: 0, q: nC(-4) }, { k: 'probe', id: 'P', x: cm(2), y: cm(3), z: cm(4), q0: nC(1) }] },
  { key: 'square3d', label: '3D: P above a square of charges', note: 'Above the center the sideways parts cancel in pairs: E points straight up the axis, out of the page, and is 4 × (the up part of one).',
    view: { mode: '3d', az: -58, el: 18, zoom: 0.9 }, layers: { field: 1, tip: 1, lines: 1 },
    parts: [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([x, y], i) => ({ k: 'charge', id: 'q' + (i + 1), x: cm(x), y: cm(y), z: 0, q: nC(3) })).concat([{ k: 'probe', id: 'P', x: 0, y: 0, z: cm(5), q0: nC(1) }]) },
];
const PRESET = (key) => PRESETS.find((p) => p.key === key) || null;
// a preset as a Scene (the default layers, with the preset's own on top)
function presetScene(p) { const layers = { ...Scene.LAYERS, field: 0 }; for (const k of Object.keys(p.layers || {})) layers[k] = p.layers[k]; return Scene.from({ v: 1, unit: 'nC', layers, parts: p.parts, view: p.view }); }
