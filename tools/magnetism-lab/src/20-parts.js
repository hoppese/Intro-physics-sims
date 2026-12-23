// =====================================================================
// Parts -- what can be put on the bench, as set up. Every part is a plain
// object of SI numbers (metres, amperes, tesla, coulombs) plus a kind.
// Directions are an angle in the page from +x (`ang`, degrees) and a tilt
// out of the page (`tilt`, degrees; +90 = straight out of the page, +z).
//
//   Moving     a moving point charge q with velocity v (a source of B, frozen at one instant)
//   Particle   a charged particle (proton, electron, alpha, an ion) that feels F = q(E + v × B)
//              and moves when Run is pressed; its own field is left out
//   Wire       a long straight wire through (x, y, z), current I along its direction
//   Segment    a straight piece of wire from A to B, current I from A to B
//   Loop       a circular (or square) loop of N turns, current I counter-clockwise seen from the tip of its axis
//   Solenoid   N turns wound evenly over a length L (an ideal current sheet, n = N/L)
//   Magnet     a bar magnet (a uniformly magnetised cylinder: the same field as a solenoid) or a point dipole, moment m
//   Uniform    a uniform B, everywhere or inside a rectangle of the page (running through all z)
//   EField     a uniform E (for crossed fields), everywhere or in a rectangle
//   Probe      the field point P
//   Amperian   a closed loop (circle or rectangle) for Ampère's law
// =====================================================================
class Part {
  static KINDS = {};
  static reg(C) { Part.KINDS[C.kind] = C; return C; }
  constructor(o) { Object.assign(this, this.constructor.defaults(), o || {}); this.tidy(); }
  get kind() { return this.constructor.kind; }
  get pos() { return { x: this.x, y: this.y, z: this.z || 0 }; }
  get axis() { return V.dir(this.ang || 0, this.tilt || 0); }
  move(dx, dy, dz) { this.x += dx; this.y += dy; if (dz) this.z = (this.z || 0) + dz; this.tidy(); }
  // keep every number inside the range its control allows (a bad link cannot open a state the controls could not reach)
  tidy() { for (const f of this.fieldSpecs(true)) if (typeof this[f.key] === 'number' && !f.turn) { const s = f.scale || 1; this[f.key] = clamp(+this[f.key] || 0, f.min / s, f.max / s); }
    for (const k of ['x', 'y', 'z']) if (k in this && typeof this[k] === 'number') this[k] = clamp(+this[k] || 0, -1, 1);
    for (const k of ['ang', 'tilt', 'vang']) if (typeof this[k] === 'number') this[k] = Part.turn(this[k]); }
  // any angle is a direction. One turn or less stays as it was given (190° is 190°, not 180°); more turns than that come back to −180° … 180°
  static turn(a) { a = +a || 0; if (!isFinite(a)) return 0; if (Math.abs(a) <= 360) return a; a = ((a + 180) % 360 + 360) % 360 - 180; return a === -180 ? 180 : a; }
  toJSON() { const o = { k: this.kind, id: this.id }; for (const k of this.constructor.keys) if (this[k] != null) o[k] = R6(this[k]); return o; }
  static from(o) { const C = o && Part.KINDS[o.k]; if (!C) return null; const d = C.defaults(), clean = {}; for (const k of C.keys) if (o[k] != null) clean[k] = typeof d[k] === 'number' || C.numbers && C.numbers.includes(k) ? Number(o[k]) : String(o[k]);
    for (const k of Object.keys(clean)) if (typeof clean[k] === 'number' && !isFinite(clean[k])) delete clean[k];
    const p = new C(clean); if (typeof o.id === 'string' && /^[A-Za-z][\w-]{0,15}$/.test(o.id)) p.id = o.id; return p; }
  fieldSpecs() { return []; }
  choices() { return []; }
  static xyz(withZ, lab) { const b = (k) => ({ key: k, label: (lab || '') + k, unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }); return withZ ? [b('x'), b('y'), b('z')] : [b('x'), b('y')]; }
  static dirSpecs(name) { return [{ key: 'ang', label: (name ? name + ' ' : '') + 'angle in page', unit: '°', scale: 1, min: -360, max: 360, step: 15, turn: true }, { key: 'tilt', label: 'tilt out of page', unit: '°', scale: 1, min: -360, max: 360, step: 15, turn: true }]; }
  // the six directions along the axes, as chips
  static DIRS = [['+x', 0, 0], ['−x', 180, 0], ['+y', 90, 0], ['−y', -90, 0], ['out (+z)', 0, 90], ['in (−z)', 0, -90]];
  dirChoice(label) { const d = this.axis; return { label: label || 'Direction', items: Part.DIRS.map(([l, a, t]) => { const u = V.dir(a, t); return { label: l, on: V.dot(u, d) > 0.9999, set: { ang: a, tilt: t } }; }) }; }
  get isCurrent() { return false; }
  get isSource() { return false; }
}

class Moving extends Part {
  static kind = 'charge'; static keys = ['x', 'y', 'z', 'q', 'v', 'ang', 'tilt'];
  static defaults() { return { x: 0, y: 0, z: 0, q: 2e-6, v: 3e5, ang: 0, tilt: 0 }; }
  get vel() { return V.mul(this.axis, this.v); }
  get isSource() { return true; }
  fieldSpecs(d3) { return [{ key: 'q', label: 'q', unit: 'µC', scale: 1e6, min: -50, max: 50, step: 0.5 }, { key: 'v', label: 'speed v', unit: 'km/s', scale: 1e-3, min: 0, max: 30000, step: 50 }, ...Part.dirSpecs('v'), ...Part.xyz(d3 || this.z)]; }
  choices() { return [this.dirChoice('v along')]; }
}
Part.reg(Moving);

class Particle extends Part {
  static kind = 'particle'; static keys = ['x', 'y', 'z', 'sp', 'qe', 'mu', 'v', 'ang', 'tilt'];
  static SPECIES = { p: ['Proton', 1, PHYS.MP / PHYS.U], e: ['Electron', -1, PHYS.ME / PHYS.U], a: ['Alpha', 2, PHYS.MA / PHYS.U] };
  static defaults() { return { x: 0, y: 0, z: 0, sp: 'p', qe: 1, mu: PHYS.MP / PHYS.U, v: 4e5, ang: 0, tilt: 0 }; }
  tidy() { super.tidy(); if (!['p', 'e', 'a', 'ion'].includes(this.sp)) this.sp = 'ion'; const s = Particle.SPECIES[this.sp]; if (s) { this.qe = s[1]; this.mu = s[2]; } this.qe = Math.round(this.qe); }
  get q() { return this.qe * PHYS.E; }
  get m() { return this.mu * PHYS.U; }
  get vel() { return V.mul(this.axis, this.v); }
  get name() { const s = Particle.SPECIES[this.sp]; return s ? s[0] : 'Ion'; }
  fieldSpecs(d3) { const f = [{ key: 'v', label: 'speed v', unit: 'km/s', scale: 1e-3, min: 0, max: 30000, step: 50 }, ...Part.dirSpecs('v')];
    if (this.sp === 'ion') f.unshift({ key: 'qe', label: 'q', unit: 'e', scale: 1, min: -3, max: 3, step: 1 }, { key: 'mu', label: 'm', unit: 'u', scale: 1, min: 0.0005, max: 300, step: 1 }); return [...f, ...Part.xyz(d3 || this.z)]; }
  choices() { return [{ label: 'Particle', items: [['p', 'Proton'], ['e', 'Electron'], ['a', 'Alpha'], ['ion', 'Ion']].map(([k, l]) => ({ label: l, on: this.sp === k, set: k === 'ion' ? { sp: 'ion', qe: this.qe || 1, mu: this.mu } : { sp: k } })) }, this.dirChoice('v along')]; }
}
Part.reg(Particle);

class Wire extends Part {
  static kind = 'wire'; static keys = ['x', 'y', 'z', 'ang', 'tilt', 'I'];
  static A = 0.0015;               // the wire's radius (m): inside it the field falls to zero at the middle
  static defaults() { return { x: 0, y: 0, z: 0, ang: 0, tilt: 90, I: 5 }; }
  get isCurrent() { return true; } get isSource() { return true; }
  fieldSpecs(d3) { return [{ key: 'I', label: 'current I', unit: 'A', scale: 1, min: -50, max: 50, step: 0.5 }, ...Part.dirSpecs('I'), ...Part.xyz(d3 || this.z, 'through ')]; }
  choices() { return [this.dirChoice('I along')]; }
}
Part.reg(Wire);

class Segment extends Part {
  static kind = 'seg'; static keys = ['ax', 'ay', 'az', 'bx', 'by', 'bz', 'I'];
  static defaults() { return { ax: -0.05, ay: 0, az: 0, bx: 0.05, by: 0, bz: 0, I: 5 }; }
  get A() { return { x: this.ax, y: this.ay, z: this.az }; } get B() { return { x: this.bx, y: this.by, z: this.bz }; }
  get pos() { return { x: (this.ax + this.bx) / 2, y: (this.ay + this.by) / 2, z: (this.az + this.bz) / 2 }; }
  get axis() { return V.unit(V.sub(this.B, this.A)); }
  get L() { return V.dist(this.A, this.B); }
  get isCurrent() { return true; } get isSource() { return true; }
  move(dx, dy, dz) { this.ax += dx; this.ay += dy; this.bx += dx; this.by += dy; if (dz) { this.az += dz; this.bz += dz; } this.tidy(); }
  tidy() { super.tidy(); for (const k of ['ax', 'ay', 'az', 'bx', 'by', 'bz']) this[k] = clamp(+this[k] || 0, -1, 1); if (V.dist(this.A, this.B) < 0.005) { this.bx = this.ax + 0.005; } }
  fieldSpecs(d3) { const b = (k, l) => ({ key: k, label: l, unit: 'cm', scale: 100, min: -100, max: 100, step: 0.5 }), z = d3 || this.az || this.bz;
    return [{ key: 'I', label: 'current I (A → B)', unit: 'A', scale: 1, min: -50, max: 50, step: 0.5 }, b('ax', 'A: x'), b('ay', 'A: y'), ...(z ? [b('az', 'A: z')] : []), b('bx', 'B: x'), b('by', 'B: y'), ...(z ? [b('bz', 'B: z')] : [])]; }
}
Part.reg(Segment);

class Loop extends Part {
  // (v, vang: a loop that is moving at this instant, for its induced EMF; there only when someone gives it a speed)
  static kind = 'loop'; static keys = ['x', 'y', 'z', 'ang', 'tilt', 'R', 'shape', 'N', 'I', 'v', 'vang']; static numbers = ['v', 'vang'];
  static VMAX = 5;
  get vel() { return V.mul(V.dir(this.vang || 0, 0), this.v || 0); }
  static moveSpecs() { return [{ key: 'v', label: 'speed v', unit: 'cm/s', scale: 100, min: 0, max: 100 * Loop.VMAX, step: 5 }, { key: 'vang', label: 'v angle in page', unit: '°', scale: 1, min: -360, max: 360, step: 15, turn: true }]; }
  static defaults() { return { x: 0, y: 0, z: 0, ang: 0, tilt: 0, R: 0.04, shape: 'circle', N: 1, I: 3 }; }
  tidy() { super.tidy(); if (this.shape !== 'square') this.shape = 'circle'; this.N = Math.max(1, Math.round(this.N)); if (this.v != null) this.v = clamp(+this.v || 0, 0, Loop.VMAX); }
  get isCurrent() { return true; } get isSource() { return true; }
  get area() { return this.shape === 'square' ? 4 * this.R * this.R : Math.PI * this.R * this.R; }
  // the magnetic moment m = N I A along the axis (right-hand rule: fingers with the current, thumb along m)
  get moment() { return V.mul(this.axis, this.N * this.I * this.area); }
  get basis() { return V.basis(this.axis); }
  // the corners of a square loop, in the order the current (I > 0) runs round them
  get corners() { const [e1, e2] = this.basis, c = this.pos, R = this.R; return [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j]) => V.add(c, V.add(V.mul(e1, R * i), V.mul(e2, R * j)))); }
  ring(n) { const [e1, e2] = this.basis, c = this.pos, out = []; if (this.shape === 'square') { const k = this.corners; for (let s = 0; s < 4; s++) for (let i = 0; i < n / 4; i++) out.push(V.add(k[s], V.mul(V.sub(k[(s + 1) % 4], k[s]), i / (n / 4)))); return out; }
    for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI; out.push(V.add(c, V.add(V.mul(e1, this.R * Math.cos(t)), V.mul(e2, this.R * Math.sin(t))))); } return out; }
  fieldSpecs(d3) { return [{ key: 'I', label: 'current I', unit: 'A', scale: 1, min: -50, max: 50, step: 0.5 }, { key: 'N', label: 'turns N', unit: '', scale: 1, min: 1, max: 500, step: 1 },
    { key: 'R', label: this.shape === 'square' ? 'half-side' : 'radius R', unit: 'cm', scale: 100, min: 0.5, max: 30, step: 0.5 }, ...Part.dirSpecs('axis'), ...Part.xyz(d3 || this.z, 'center ')]; }
  choices() { return [{ label: 'Shape', items: [{ label: 'Circle', on: this.shape === 'circle', set: { shape: 'circle' } }, { label: 'Square', on: this.shape === 'square', set: { shape: 'square' } }] }, this.dirChoice('Axis')]; }
}
Part.reg(Loop);

class Solenoid extends Part {
  static kind = 'sol'; static keys = ['x', 'y', 'z', 'ang', 'tilt', 'R', 'L', 'N', 'I'];
  static defaults() { return { x: 0, y: 0, z: 0, ang: 0, tilt: 0, R: 0.02, L: 0.2, N: 200, I: 1.5 }; }
  tidy() { super.tidy(); this.N = Math.max(1, Math.round(this.N)); }
  get isCurrent() { return true; } get isSource() { return true; }
  get n() { return this.N / this.L; }
  get K() { return this.n * this.I; }                 // current per unit length (A/m)
  get moment() { return V.mul(this.axis, this.N * this.I * Math.PI * this.R * this.R); }
  fieldSpecs(d3) { return [{ key: 'I', label: 'current I', unit: 'A', scale: 1, min: -20, max: 20, step: 0.1 }, { key: 'N', label: 'turns N', unit: '', scale: 1, min: 1, max: 3000, step: 10 },
    { key: 'L', label: 'length L', unit: 'cm', scale: 100, min: 1, max: 60, step: 0.5 }, { key: 'R', label: 'radius R', unit: 'cm', scale: 100, min: 0.5, max: 15, step: 0.5 }, ...Part.dirSpecs('axis'), ...Part.xyz(d3 || this.z, 'center ')]; }
  choices() { return [this.dirChoice('Axis')]; }
}
Part.reg(Solenoid);

class Magnet extends Part {
  static kind = 'magnet'; static keys = ['x', 'y', 'z', 'ang', 'tilt', 'R', 'L', 'm', 'shape'];
  static CORE = 0.004;             // a point dipole is drawn (and computed) as a small magnetised ball of this radius
  static defaults() { return { x: 0, y: 0, z: 0, ang: 0, tilt: 0, R: 0.008, L: 0.06, m: 2.4, shape: 'bar' }; }
  tidy() { super.tidy(); if (this.shape !== 'dipole') this.shape = 'bar'; }
  get isSource() { return true; }
  get moment() { return V.mul(this.axis, this.m); }
  // magnetisation M = m / volume; the surface current of the equivalent solenoid is K = M
  get M() { return this.m / (Math.PI * this.R * this.R * this.L); }
  fieldSpecs(d3) { const f = [{ key: 'm', label: 'moment μ', unit: 'A·m²', scale: 1, min: 0, max: 50, step: 0.1 }];
    if (this.shape === 'bar') f.push({ key: 'L', label: 'length', unit: 'cm', scale: 100, min: 1, max: 30, step: 0.5 }, { key: 'R', label: 'radius', unit: 'cm', scale: 100, min: 0.3, max: 5, step: 0.1 });
    return [...f, ...Part.dirSpecs('S → N'), ...Part.xyz(d3 || this.z, 'center ')]; }
  choices() { return [{ label: 'Kind', items: [{ label: 'Bar magnet', on: this.shape === 'bar', set: { shape: 'bar' } }, { label: 'Point dipole', on: this.shape === 'dipole', set: { shape: 'dipole' } }] }, this.dirChoice('N end toward')]; }
}
Part.reg(Magnet);

class Region extends Part {
  // everywhere, or inside the rectangle |x − x₀| < w/2, |y − y₀| < h/2 (and every z)
  inside(p) { return !this.region || (Math.abs(p.x - this.x) <= this.w / 2 && Math.abs(p.y - this.y) <= this.h / 2); }
  tidy() { super.tidy(); this.region = this.region ? 1 : 0; }
  regionSpecs() { const b = (k, l, lo) => ({ key: k, label: l, unit: 'cm', scale: 100, min: lo, max: lo > 0 ? 200 : 100, step: 0.5 }); return this.region ? [b('w', 'width', 1), b('h', 'height', 1), b('x', 'x (middle)', -100), b('y', 'y (middle)', -100)] : []; }
  regionChoice() { return { label: 'Where', items: [{ label: 'Everywhere', on: !this.region, set: { region: 0 } }, { label: 'In a box', on: !!this.region, set: { region: 1 } }] }; }
}
class Uniform extends Region {
  static kind = 'uniform'; static keys = ['B', 'ang', 'tilt', 'region', 'x', 'y', 'w', 'h'];
  static defaults() { return { B: 0.05, ang: 0, tilt: -90, region: 0, x: 0, y: 0, w: 0.2, h: 0.2 }; }
  get isSource() { return true; }
  get vec() { return V.mul(this.axis, this.B); }
  fieldSpecs() { return [{ key: 'B', label: 'B₀', unit: 'mT', scale: 1e3, min: 0, max: 2000, step: 1 }, ...Part.dirSpecs('B'), ...this.regionSpecs()]; }
  choices() { return [this.dirChoice('B along'), this.regionChoice()]; }
}
Part.reg(Uniform);
class EField extends Region {
  static kind = 'efield'; static keys = ['E', 'ang', 'tilt', 'region', 'x', 'y', 'w', 'h'];
  static defaults() { return { E: 2e4, ang: -90, tilt: 0, region: 0, x: 0, y: 0, w: 0.2, h: 0.1 }; }
  get vec() { return V.mul(this.axis, this.E); }
  fieldSpecs() { return [{ key: 'E', label: 'E', unit: 'N/C', scale: 1, min: 0, max: 1e6, step: 500 }, ...Part.dirSpecs('E'), ...this.regionSpecs()]; }
  choices() { return [this.dirChoice('E along'), this.regionChoice()]; }
}
Part.reg(EField);

class Probe extends Part {
  static kind = 'probe'; static keys = ['x', 'y', 'z'];
  static defaults() { return { x: 0.03, y: 0.03, z: 0 }; }
  fieldSpecs(d3) { return Part.xyz(d3 || this.z); }
}
Part.reg(Probe);

class Amperian extends Part {
  static kind = 'amp'; static keys = ['x', 'y', 'z', 'ang', 'tilt', 'shape', 'R', 'w', 'h'];
  static defaults() { return { x: 0, y: 0, z: 0, ang: 0, tilt: 90, shape: 'circle', R: 0.04, w: 0.08, h: 0.06 }; }
  tidy() { super.tidy(); if (this.shape !== 'rect') this.shape = 'circle'; }
  get normal() { return this.axis; }
  // in-plane directions: with the normal out of the page, u = +x and v = +y
  get basis() { const n = this.normal; if (n.z > 0.999) return [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }]; if (n.z < -0.999) return [{ x: 1, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }]; return V.basis(n); }
  fieldSpecs(d3) { const f = this.shape === 'rect' ? [{ key: 'w', label: 'width', unit: 'cm', scale: 100, min: 0.5, max: 60, step: 0.5 }, { key: 'h', label: 'height', unit: 'cm', scale: 100, min: 0.5, max: 60, step: 0.5 }]
    : [{ key: 'R', label: 'radius', unit: 'cm', scale: 100, min: 0.5, max: 40, step: 0.5 }]; return [...f, ...Part.dirSpecs('normal n̂'), ...Part.xyz(d3 || this.z, 'center ')]; }
  choices() { return [{ label: 'Shape', items: [{ label: 'Circle', on: this.shape === 'circle', set: { shape: 'circle' } }, { label: 'Rectangle', on: this.shape === 'rect', set: { shape: 'rect' } }] }, this.dirChoice('Normal n̂')]; }
}
Part.reg(Amperian);

// What the + Add menu offers, in groups. `key` is the word used in a task's allow= list.
const ADD_MENU = [
  { group: 'Currents', key: 'wire', label: 'Long wire (out of page)', make: { k: 'wire', tilt: 90 }, hint: 'A long straight wire; I flows along it (here out of the page)' },
  { group: 'Currents', key: 'wire', label: 'Long wire (in the page)', make: { k: 'wire', tilt: 0, ang: 90 }, hint: 'A long straight wire lying in the page' },
  { group: 'Currents', key: 'seg', label: 'Wire segment', make: { k: 'seg' }, hint: 'A straight piece of wire, current from A to B (the rest of its circuit is far away)' },
  { group: 'Currents', key: 'loop', label: 'Current loop', make: { k: 'loop' }, hint: 'A circular loop of wire (N turns); turn it with its axis' },
  { group: 'Currents', key: 'loop', label: 'Square coil', make: { k: 'loop', shape: 'square', R: 0.025, N: 20, I: 1.5 }, hint: 'A square coil of N turns (as in a motor)' },
  { group: 'Currents', key: 'sol', label: 'Solenoid', make: { k: 'sol' }, hint: 'N turns wound evenly along a length L' },
  { group: 'Magnets and fields', key: 'magnet', label: 'Bar magnet', make: { k: 'magnet' }, hint: 'A bar magnet: the same field as a short solenoid' },
  { group: 'Magnets and fields', key: 'magnet', label: 'Point dipole', make: { k: 'magnet', shape: 'dipole', m: 0.6 }, hint: 'A tiny magnet (or tiny loop) of moment μ' },
  { group: 'Magnets and fields', key: 'uniform', label: 'Uniform B', make: { k: 'uniform' }, hint: 'A uniform magnetic field, everywhere or in a box' },
  { group: 'Magnets and fields', key: 'uniform', label: 'Earth’s field', make: { k: 'uniform', B: PHYS.EARTH, ang: 90, tilt: -60 }, hint: 'About 50 µT, pointing north and steeply down (mid-latitudes)' },
  { group: 'Magnets and fields', key: 'efield', label: 'Uniform E', make: { k: 'efield' }, hint: 'A uniform electric field (for crossed E and B)' },
  { group: 'Charges and tools', key: 'charge', label: 'Moving charge', make: { k: 'charge' }, hint: 'A point charge moving with velocity v: its field at one instant' },
  { group: 'Charges and tools', key: 'particle', label: 'Proton', make: { k: 'particle', sp: 'p' }, hint: 'A proton: feels F = q v × B and moves when you press Run' },
  { group: 'Charges and tools', key: 'particle', label: 'Electron', make: { k: 'particle', sp: 'e', v: 2e6 }, hint: 'An electron: q = −e' },
  { group: 'Charges and tools', key: 'probe', label: 'Field point P', make: { k: 'probe' }, hint: 'The point where B is read, with each source’s part' },
  { group: 'Charges and tools', key: 'amp', label: 'Amperian loop', make: { k: 'amp' }, hint: 'A closed loop: compare Σ B∥ Δl round it with μ₀ I_enc' },
];
