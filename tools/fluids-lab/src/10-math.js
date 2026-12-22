// =====================================================================
// Small helpers every other file leans on: number formatting (Fmt), the
// liquids, materials, planets and gases the bench offers, and a seeded random
// number generator (so a gas, a set of tracer dots or a test comes out the
// same every time). Everything is SI: metres, kilograms, seconds, pascals.
// =====================================================================
const ATM = 101300;                 // Pa in one atmosphere, as the bench and the textbook show it: 1 atm = 101.3 kPa, so sums done by hand from the numbers on screen agree
const KB = 1.380649e-23;            // Boltzmann's constant, J/K
const AMU = 1.66054e-27;            // kg

// [key, name, density kg/m³, colour]
const LIQUIDS = [['water', 'Water', 1000, '#3f8fd8'], ['salt', 'Salt water', 1025, '#2f9fa6'], ['oil', 'Oil', 920, '#d6b24a'], ['alcohol', 'Alcohol', 789, '#9cc3e0'],
  ['glycerin', 'Glycerin', 1260, '#b89ad8'], ['mercury', 'Mercury', 13600, '#b9c2cb']];
// [key, name, density kg/m³, colour]
const MATERIALS = [['cork', 'Cork', 240, '#c89a5a'], ['pine', 'Pine', 500, '#ddb06c'], ['oak', 'Oak', 750, '#a8743f'], ['ice', 'Ice', 917, '#d6eef8'],
  ['brick', 'Brick', 1900, '#b65a3c'], ['aluminum', 'Aluminum', 2700, '#aab4be'], ['steel', 'Steel', 7850, '#7d8894'], ['gold', 'Gold', 19300, '#e2b93b']];
// [key, name, g m/s², p0 Pa at the surface]
const PLANETS = [['earth', 'Earth', 9.8, ATM], ['moon', 'Moon', 1.62, 0], ['mars', 'Mars', 3.71, 610]];
// [key, name, molar mass g/mol, colour]
const GASES = [['he', 'Helium', 4.0, '#ffd166'], ['n2', 'Nitrogen', 28.0, '#7fc8ff'], ['ar', 'Argon', 39.9, '#c99af0']];
const AIR = 1.20;                   // kg/m³, air at about 20 °C

const Data = {
  find: (list, key) => list.find((r) => r[0] === key) || null,
  liquid: (key) => Data.find(LIQUIDS, key),
  material: (key) => Data.find(MATERIALS, key),
  planet: (key) => Data.find(PLANETS, key) || PLANETS[0],
  gas: (key) => Data.find(GASES, key) || GASES[0],
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// to about six significant figures, for the state summary
const r6 = (x) => (typeof x === 'number' && isFinite(x) ? (x === 0 ? 0 : Number(x.toPrecision(6))) : x);

// mulberry32: a tiny seeded generator, uniform on [0, 1)
function Rand(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// a normal deviate from two uniforms (Box-Muller)
Rand.normal = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

const Fmt = {
  MINUS: '−',
  none: '– – –',
  num(x, d) { if (!isFinite(x)) return x > 0 ? '∞' : x < 0 ? Fmt.MINUS + '∞' : Fmt.none; const p = Math.pow(10, d == null ? 2 : d), r = Math.round(x * p) / p;
    return (r < 0 ? Fmt.MINUS : '') + String(Math.abs(r)); },
  fix(x, d) { if (!isFinite(x)) return Fmt.num(x); const s = Math.abs(x).toFixed(d == null ? 2 : d); return (x < 0 && Number(s) !== 0 ? Fmt.MINUS : '') + s; },
  // n significant figures (3 by default), never e-notation
  sig(x, n) { if (!isFinite(x)) return Fmt.num(x); if (x === 0) return '0'; n = n || 3; const d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x)) + 1e-12)); return Fmt.fix(x, Math.min(d, 7)); },
  unit(x, u, n) { return Fmt.sig(x, n) + ' ' + u; },
  // a×10ⁿ, for the very large and very small
  SUP: { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' },
  sci(x, u, n) { if (!isFinite(x) || x === 0) return Fmt.unit(x, u, n); const e = Math.floor(Math.log10(Math.abs(x)) + 1e-12);
    if (e >= -2 && e <= 4) return Fmt.unit(x, u, n); const m = x / Math.pow(10, e); return Fmt.fix(m, (n || 3) - 1) + ' × 10' + String(e).split('').map((c) => Fmt.SUP[c]).join('') + (u ? ' ' + u : ''); },
  // a pressure: kPa from 1 kPa up (four figures: 101.3 kPa), Pa below
  p(x) { if (Math.abs(x) < 0.05) return '0 Pa'; const a = Math.abs(x); return a >= 99950 ? Fmt.unit(x / 1000, 'kPa', 4) : a >= 999.5 ? Fmt.unit(x / 1000, 'kPa', 3) : Fmt.unit(x, 'Pa', 3); },
  atm(x) { return Math.abs(x) < 1e-4 * ATM ? '0 atm' : Fmt.unit(x / ATM, 'atm', 3); },
  N(x) { if (Math.abs(x) < 5e-4) return '0 N'; return Math.abs(x) >= 9995 ? Fmt.unit(x / 1000, 'kN', 3) : Fmt.unit(x, 'N'); },
  kg(x) { return Math.abs(x) < 5e-5 ? '0 kg' : Fmt.unit(x, 'kg'); },
  rho(x) { return Fmt.unit(x, 'kg/m³', 3); },
  m(x) { return Math.abs(x) < 5e-6 ? '0 m' : Fmt.unit(x, 'm'); },
  // a length a person would quote in cm (block sides, small depths, pipe widths)
  cm(x) { return Math.abs(x) < 5e-5 ? '0 cm' : Fmt.unit(x * 100, 'cm'); },
  len(x) { return Math.abs(x) < 0.995 ? Fmt.cm(x) : Fmt.m(x); },
  vel(x) { return Math.abs(x) < 5e-5 ? '0 m/s' : Fmt.unit(x, 'm/s'); },
  m3(x) { return Math.abs(x) < 1e-12 ? '0 m³' : Fmt.sci(x, 'm³'); },
  L(x) { return Math.abs(x) < 5e-7 ? '0 L' : Fmt.unit(x * 1000, 'L'); },
  Ls(x) { return Math.abs(x) < 5e-7 ? '0 L/s' : Fmt.unit(x * 1000, 'L/s'); },
  K(x) { return Fmt.fix(x, 0) + ' K'; },
  J(x) { return Fmt.sci(x, 'J'); },
  time(t) { return Fmt.fix(t, 2) + ' s'; },
  pct(x) { return Fmt.fix(x * 100, 1) + '%'; },
  HIDE: '•••',
};
