// =====================================================================
// Parts -- what can be put on the bench, as set up. Every part is a plain
// object of SI numbers (metres, coulombs, volts) plus a kind. Positions
// lie in the page (z = 0); the page is a slice through a 3D world, so a
// point charge here has the real 1/r² field.
//
//   Charge     a point charge q
//   Probe      the field point P, carrying a test charge q₀ (F = q₀E)
//   Voltmeter  two leads A and B: ΔV = V_B − V_A and the work q₀ΔV
//   Rod        a thin uniformly charged rod lying in the page
//   Ring       a thin charged ring seen edge-on: its axis lies in the page
//   Plates     one or two long charged strips seen edge-on (σ = ±σ)
//   Uniform    a uniform field from far away (no visible source)
//   Conductor  a metal body; induced charge found by a boundary solve
//   Insulator  a body with its charge spread evenly through its volume
//   Gauss      a closed Gaussian surface (flux = Q_enc/ε₀)
//
// A body (conductor, insulator, Gaussian surface) is drawn as its outline
// in the page; in 3D it is that outline "inflated": each half-slice at
// angle θ is a quarter circle of radius r(θ), so a circle is a sphere.
// =====================================================================
const Shape = {
  // radius of the outline at angle th (radians) -- the potato is the one in the conductors-and-insulators sim
  r(b, th) { if (b.shape === 'square') return b.R / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th)));
    if (b.shape === 'potato') { const p = Shape.phases(b.seed || 1); return b.R * (1 + 0.17 * Math.sin(2 * th + p[0]) + 0.12 * Math.cos(3 * th + p[1]) + 0.05 * Math.sin(5 * th + p[2])); }
    return b.R; },
  phases(seed) { let s = (Math.floor(seed) * 2654435761) >>> 0; const nx = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 * 2 * Math.PI; }; return [nx(), nx(), nx()]; },
  rmax(b) { let m = 0; for (let i = 0; i < 72; i++) m = Math.max(m, Shape.r(b, i / 72 * 2 * Math.PI)); return m; },
  // 'outside' | 'material' | 'cavity'
  region(b, x, y) { const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy); const th = Math.atan2(dy, dx), r = Shape.r(b, th);
    if (d > r) return 'outside'; if (b.cav && d < b.cav * r) return 'cavity'; return 'material'; },
  outline(b, n, f) { const out = []; for (let i = 0; i < n; i++) { const th = i / n * 2 * Math.PI, r = Shape.r(b, th) * (f || 1); out.push({ x: b.x + r * Math.cos(th), y: b.y + r * Math.sin(th) }); } return out; },
};

const R6 = (x) => (typeof x === 'number' && isFinite(x) ? Number(x.toPrecision(6)) : x);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

class Part {
  static KINDS = {};
  static reg(C) { Part.KINDS[C.kind] = C; return C; }
  constructor(o) { Object.assign(this, this.constructor.defaults(), o || {}); this.tidy(); }
  get kind() { return this.constructor.kind; }
  get pos() { return { x: this.x, y: this.y, z: this.z || 0 }; }
  move(dx, dy, dz) { this.x += dx; this.y += dy; if (dz && this.z != null) this.z += dz; this.tidy(); }
  // keep every number inside the range its control allows (a bad link cannot open a state the controls could not reach)
  tidy() { for (const f of this.fieldSpecs('µC')) if (typeof this[f.key] === 'number') { const s = f.scale || 1; this[f.key] = clamp(this[f.key], f.min / s, f.max / s); }
    if (this.x != null) { this.x = clamp(+this.x || 0, -1, 1); this.y = clamp(+this.y || 0, -1, 1); } if (this.z != null) this.z = clamp(+this.z || 0, -1, 1); }
  toJSON() { const o = { k: this.kind, id: this.id }; for (const k of this.constructor.keys) o[k] = R6(this[k]); return o; }
  static from(o) { const C = o && Part.KINDS[o.k]; if (!C) return null; const clean = {}; for (const k of C.keys) if (o[k] != null) clean[k] = typeof C.defaults()[k] === 'number' ? Number(o[k]) : o[k];
    for (const k of Object.keys(clean)) if (typeof clean[k] === 'number' && !isFinite(clean[k])) delete clean[k];
    const p = new C(clean); if (typeof o.id === 'string' && /^[A-Za-z][\w-]{0,15}$/.test(o.id)) p.id = o.id; return p; }
  // the boxes on the selected-part card; values are shown in the page's units (cm; nC or µC)
  fieldSpecs() { return []; }
  choices() { return []; }
  static qScale(unit) { return unit === 'µC' ? 1e6 : 1e9; }
  // the position boxes; z (out of the page) only in the 3D view or when it is not 0
  static xyz(withZ) { const b = (k) => ({ key: k, label: k, unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }); return withZ ? [b('x'), b('y'), b('z')] : [b('x'), b('y')]; }
  get isBody() { return false; }
}

class Charge extends Part {
  static kind = 'charge'; static keys = ['x', 'y', 'z', 'q'];
  static defaults() { return { x: 0, y: 0, z: 0, q: 3e-9 }; }
  fieldSpecs(unit, d3) { const s = Part.qScale(unit); return [{ key: 'q', label: 'q', unit, scale: s, min: -50, max: 50, step: 0.5 }, ...Part.xyz(d3 || this.z)]; }
}
Part.reg(Charge);

class Probe extends Part {
  static kind = 'probe'; static keys = ['x', 'y', 'z', 'q0'];
  static defaults() { return { x: 0, y: 0.05, z: 0, q0: 1e-9 }; }
  fieldSpecs(unit, d3) { const s = Part.qScale(unit); return [{ key: 'q0', label: 'test charge q₀', unit, scale: s, min: -10, max: 10, step: 0.1 }, ...Part.xyz(d3 || this.z)]; }
}
Part.reg(Probe);

class Voltmeter extends Part {
  static kind = 'volt'; static keys = ['ax', 'ay', 'az', 'bx', 'by', 'bz'];
  static defaults() { return { ax: -0.04, ay: -0.06, az: 0, bx: 0.04, by: -0.06, bz: 0 }; }
  get pos() { return { x: (this.ax + this.bx) / 2, y: (this.ay + this.by) / 2, z: (this.az + this.bz) / 2 }; }
  get A() { return { x: this.ax, y: this.ay, z: this.az }; } get B() { return { x: this.bx, y: this.by, z: this.bz }; }
  move(dx, dy, dz) { this.ax += dx; this.ay += dy; this.bx += dx; this.by += dy; if (dz) { this.az += dz; this.bz += dz; } this.tidy(); }
  tidy() { for (const k of this.constructor.keys) this[k] = clamp(+this[k] || 0, -1, 1); }
  fieldSpecs(unit, d3) { const b = (k, l) => ({ key: k, label: l, unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }), z = d3 || this.az || this.bz;
    return z ? [b('ax', 'A: x'), b('ay', 'A: y'), b('az', 'A: z'), b('bx', 'B: x'), b('by', 'B: y'), b('bz', 'B: z')] : [b('ax', 'A: x'), b('ay', 'A: y'), b('bx', 'B: x'), b('by', 'B: y')]; }
}
Part.reg(Voltmeter);

class Rod extends Part {
  static kind = 'rod'; static keys = ['x', 'y', 'ang', 'L', 'Q'];
  static defaults() { return { x: 0, y: 0, ang: 0, L: 0.12, Q: 8e-9 }; }
  get ends() { const u = V.polar(this.ang, this.L / 2); return [{ x: this.x - u.x, y: this.y - u.y }, { x: this.x + u.x, y: this.y + u.y }]; }
  fieldSpecs(unit) { const s = Part.qScale(unit); return [{ key: 'Q', label: 'Q', unit, scale: s, min: -50, max: 50, step: 0.5 }, { key: 'L', label: 'length', unit: 'cm', scale: 100, min: 1, max: 60, step: 0.5 }, { key: 'ang', label: 'angle', unit: '°', scale: 1, min: -180, max: 180, step: 15 },
    { key: 'x', label: 'x (middle)', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }, { key: 'y', label: 'y (middle)', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }]; }
}
Part.reg(Rod);

class Ring extends Part {
  static kind = 'ring'; static keys = ['x', 'y', 'ang', 'R', 'Q'];
  static defaults() { return { x: 0, y: 0, ang: 0, R: 0.04, Q: 8e-9 }; }
  get axis() { return V.polar(this.ang); }
  // the two places where the ring passes through the page
  get pierce() { const b = V.polar(this.ang + 90, this.R); return [{ x: this.x + b.x, y: this.y + b.y }, { x: this.x - b.x, y: this.y - b.y }]; }
  fieldSpecs(unit) { const s = Part.qScale(unit); return [{ key: 'Q', label: 'Q', unit, scale: s, min: -50, max: 50, step: 0.5 }, { key: 'R', label: 'radius', unit: 'cm', scale: 100, min: 1, max: 20, step: 0.5 }, { key: 'ang', label: 'axis angle', unit: '°', scale: 1, min: -180, max: 180, step: 15 },
    { key: 'x', label: 'x (center)', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }, { key: 'y', label: 'y (center)', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }]; }
}
Part.reg(Ring);

class Plates extends Part {
  static kind = 'plates'; static keys = ['x', 'y', 'ang', 'L', 'd', 'sigma', 'n'];
  // ang: direction of the field between the plates (from the + plate to the − plate); n: 2 plates or 1 sheet
  static DEPTH = 4.0;      // how far the strips run into and out of the page (m): long enough to count as "large" in depth
  static defaults() { return { x: 0, y: 0, ang: 0, L: 0.16, d: 0.06, sigma: 4e-8, n: 2 }; }
  // each plate: centre, unit vector along it, surface charge density
  get plates() { const nrm = V.polar(this.ang), along = V.polar(this.ang + 90); if (this.n === 1) return [{ c: { x: this.x, y: this.y }, u: along, nrm, s: this.sigma }];
    return [{ c: { x: this.x - nrm.x * this.d / 2, y: this.y - nrm.y * this.d / 2 }, u: along, nrm, s: this.sigma }, { c: { x: this.x + nrm.x * this.d / 2, y: this.y + nrm.y * this.d / 2 }, u: along, nrm, s: -this.sigma }]; }
  tidy() { super.tidy(); this.n = this.n === 1 ? 1 : 2; }
  fieldSpecs(unit) { const s = Part.qScale(unit); const f = [{ key: 'sigma', label: 'σ', unit: unit + '/m²', scale: s, min: -2000, max: 2000, step: 5 }, { key: 'L', label: 'width', unit: 'cm', scale: 100, min: 2, max: 1000, step: 0.5 }];
    if (this.n !== 1) f.push({ key: 'd', label: 'gap d', unit: 'cm', scale: 100, min: 1, max: 40, step: 0.5 });
    f.push({ key: 'ang', label: 'field angle', unit: '°', scale: 1, min: -180, max: 180, step: 15 }, { key: 'x', label: 'x (middle)', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }, { key: 'y', label: 'y (middle)', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }); return f; }
  choices() { return [{ label: 'Plates', items: [{ label: 'Two plates (±σ)', on: this.n === 2, set: { n: 2 } }, { label: 'One sheet', on: this.n === 1, set: { n: 1 } }] }]; }
}
Part.reg(Plates);

class Uniform extends Part {
  static kind = 'uniform'; static keys = ['E', 'ang'];
  static defaults() { return { E: 3000, ang: 0 }; }
  get vec() { return V.polar(this.ang, this.E); }
  tidy() { super.tidy(); }
  fieldSpecs() { return [{ key: 'E', label: 'E₀', unit: 'N/C', scale: 1, min: 0, max: 5e6, step: 250 }, { key: 'ang', label: 'direction', unit: '°', scale: 1, min: -180, max: 180, step: 15 }]; }
}
Part.reg(Uniform);

class Body extends Part {
  get sizeName() { return this.shape === 'circle' ? 'radius' : 'size'; }
  get isBody() { return true; }
  static SHAPES = [['circle', 'Sphere'], ['potato', 'Potato'], ['square', 'Square']];
  tidy() { super.tidy(); if (!['circle', 'potato', 'square'].includes(this.shape)) this.shape = 'circle'; this.seed = Math.max(1, Math.round(+this.seed || 1)); }
  shapeChoice() { return { label: 'Shape', items: Body.SHAPES.map(([k, l]) => ({ label: l, on: this.shape === k, set: { shape: k } })) }; }
}
class Conductor extends Body {
  static kind = 'conductor'; static keys = ['x', 'y', 'R', 'shape', 'seed', 'cav', 'Q', 'ground'];
  static defaults() { return { x: 0, y: 0, R: 0.04, shape: 'circle', seed: 3, cav: 0, Q: 0, ground: 0 }; }
  tidy() { super.tidy(); this.cav = this.cav ? 0.5 : 0; this.ground = this.ground ? 1 : 0; }
  fieldSpecs(unit) { const s = Part.qScale(unit), f = [];
    if (!this.ground) f.push({ key: 'Q', label: 'net Q', unit, scale: s, min: -50, max: 50, step: 0.5 });
    f.push({ key: 'R', label: this.sizeName, unit: 'cm', scale: 100, min: 1, max: 20, step: 0.5 }, { key: 'x', label: 'x', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }, { key: 'y', label: 'y', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }); return f; }
  choices() { return [this.shapeChoice(), { label: 'Inside', items: [{ label: 'Solid', on: !this.cav, set: { cav: 0 } }, { label: 'Cavity', on: !!this.cav, set: { cav: 0.5 } }] },
    { label: 'Wired', items: [{ label: 'Isolated', on: !this.ground, set: { ground: 0 } }, { label: 'Grounded (V = 0)', on: !!this.ground, set: { ground: 1 } }] }]; }
}
Part.reg(Conductor);
class Insulator extends Body {
  static kind = 'insulator'; static keys = ['x', 'y', 'R', 'shape', 'seed', 'Q'];
  static defaults() { return { x: 0, y: 0, R: 0.04, shape: 'circle', seed: 5, Q: 4e-9 }; }
  get cav() { return 0; } set cav(v) {}
  fieldSpecs(unit) { const s = Part.qScale(unit); return [{ key: 'Q', label: 'Q (spread through it)', unit, scale: s, min: -50, max: 50, step: 0.5 }, { key: 'R', label: this.sizeName, unit: 'cm', scale: 100, min: 1, max: 20, step: 0.5 },
    { key: 'x', label: 'x', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }, { key: 'y', label: 'y', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }]; }
  choices() { return [this.shapeChoice()]; }
}
Part.reg(Insulator);
class Gauss extends Body {
  static kind = 'gauss'; static keys = ['x', 'y', 'R', 'shape', 'seed'];
  static defaults() { return { x: 0, y: 0, R: 0.05, shape: 'circle', seed: 7 }; }
  get cav() { return 0; } set cav(v) {}
  fieldSpecs() { return [{ key: 'R', label: this.sizeName, unit: 'cm', scale: 100, min: 0.5, max: 30, step: 0.5 }, { key: 'x', label: 'x', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }, { key: 'y', label: 'y', unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }]; }
  choices() { return [this.shapeChoice()]; }
}
Part.reg(Gauss);

// What the + Add menu offers, in groups. `key` is the word used in a task's allow= list.
const ADD_MENU = [
  { group: 'Charges', key: 'charge', label: 'Positive charge', make: { k: 'charge', q: 3e-9 }, hint: 'A point charge (drag it; its value is on its card)' },
  { group: 'Charges', key: 'charge', label: 'Negative charge', make: { k: 'charge', q: -3e-9 }, hint: 'A point charge with q < 0' },
  { group: 'Charges', key: 'probe', label: 'Field point P', make: { k: 'probe' }, hint: 'The point where the field is read, with a test charge q₀' },
  { group: 'Charges', key: 'volt', label: 'Voltmeter', make: { k: 'volt' }, hint: 'Two leads A and B: the potential difference between them, and the work to carry q₀ from A to B' },
  { group: 'Spread-out charge', key: 'rod', label: 'Charged rod', make: { k: 'rod' }, hint: 'A thin rod with its charge spread evenly along it' },
  { group: 'Spread-out charge', key: 'ring', label: 'Charged ring', make: { k: 'ring' }, hint: 'A thin ring seen edge-on: its axis lies in the page' },
  { group: 'Spread-out charge', key: 'plates', label: 'Parallel plates', make: { k: 'plates' }, hint: 'Two long charged strips seen edge-on, +σ and −σ (a capacitor)' },
  { group: 'Spread-out charge', key: 'plates', label: 'Charged sheet', make: { k: 'plates', n: 1, L: 0.2 }, hint: 'One long charged strip seen edge-on' },
  { group: 'Spread-out charge', key: 'uniform', label: 'Uniform field', make: { k: 'uniform' }, hint: 'A uniform field from sources far away' },
  { group: 'Matter', key: 'conductor', label: 'Conducting sphere', make: { k: 'conductor' }, hint: 'Metal: its charges move until the field inside is zero' },
  { group: 'Matter', key: 'conductor', label: 'Conducting potato', make: { k: 'conductor', shape: 'potato', R: 0.045 }, hint: 'An irregular metal body' },
  { group: 'Matter', key: 'conductor', label: 'Metal shell (cavity)', make: { k: 'conductor', R: 0.06, cav: 0.5 }, hint: 'A metal body with an empty cavity inside' },
  { group: 'Matter', key: 'insulator', label: 'Charged insulator', make: { k: 'insulator' }, hint: 'Its charge stays where it was put: spread evenly through it' },
  { group: 'Matter', key: 'gauss', label: 'Gaussian surface', make: { k: 'gauss' }, hint: 'A closed surface: the flux through it is Q_enc / ε₀' },
];
